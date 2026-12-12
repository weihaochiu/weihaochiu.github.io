import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('build_news', ROOT / 'scripts/build_news.py')
news = importlib.util.module_from_spec(spec)
spec.loader.exec_module(news)


class NewsTests(unittest.TestCase):
    def test_latest_three_and_safe_text(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        items = [{**item, 'id': f'entry-{i}', 'sortDate': f'2026-10-{i:02}', 'title': '<script>test</script>'} for i in range(1, 5)]
        result = news.render(items)
        self.assertEqual(result.count('<article '), 3)
        self.assertNotIn('id="entry-1"', result)
        self.assertLess(result.index('id="entry-4"'), result.index('id="entry-3"'))
        self.assertNotIn('<script>', result)

    def test_build_preserves_home_and_is_repeatable(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'data').mkdir()
            for name in ('index.html', 'about.html', 'data/news.json', 'data/awards.json', 'data/publications.json'):
                (root / name).write_bytes((ROOT / name).read_bytes())
            with patch.object(news, 'ROOT', root):
                news.main()
                before = [(root / name).read_bytes() for name in ('index.html', 'news.html')]
                news.main()
            self.assertEqual(before, [(root / name).read_bytes() for name in ('index.html', 'news.html')])
            home = (root / 'index.html').read_text(encoding='utf-8')
            self.assertEqual(home.count(news.START), 1)
            self.assertIn('id="combinedYearChart"', home)
            award_count = len(json.loads((ROOT / 'data/awards.json').read_text(encoding='utf-8')))
            self.assertIn(f'data-output-count="awards">{award_count}', home)
            self.assertIn(news.STYLE_URL, home)
            story = (root / 'news/sdse-2026-poster-award.html').read_text(encoding='utf-8')
            self.assertIn('../' + news.STYLE_URL, story)

    def test_photo_assets_and_award_identity(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        for key in ('src', 'full', 'thumbnail'):
            self.assertTrue((ROOT / item['image'][key]).is_file())
        self.assertIn('Conference dates', item['dateLabel'])
        archive = news.render([item], full=True)
        self.assertIn('loading="lazy"', archive)
        self.assertIn('about.html#awards', archive)
        self.assertNotIn('<figure', news.render([item]))

    def test_previews_only_load_thumbnail_and_no_image_fallback(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        preview = news.render([item])
        self.assertIn(item['image']['thumbnail'], preview)
        self.assertNotIn(item['image']['src'] + '"', preview)
        self.assertNotIn(item['image']['full'], preview)
        self.assertIn('news/' + item['id'] + '.html', preview)
        plain = {key: value for key, value in item.items() if key != 'image'}
        self.assertNotIn('<img', news.render([plain]))
        self.assertNotIn('has-thumbnail', news.render([plain]))

    def test_multiyear_pagination_stories_and_cleanup(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        items = [{**item, 'id': f'entry-{i}', 'sortDate': f'2026-10-{i:02}'} for i in range(1, 24)]
        items.append({**item, 'id': 'older-story', 'sortDate': '2025-12-01'})
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'data').mkdir()
            (root / 'news').mkdir()
            for name in ('index.html', 'about.html', 'data/awards.json', 'data/publications.json'):
                (root / name).write_bytes((ROOT / name).read_bytes())
            source = root / 'data/news.json'
            source.write_text(json.dumps(items), encoding='utf-8')
            (root / 'news/manual.html').write_text('user-maintained page', encoding='utf-8')
            with patch.object(news, 'ROOT', root):
                paths = news.main()
                for name, count in [('news.html', 10), ('news/page-2.html', 10), ('news/page-3.html', 4), ('news/2026-page-3.html', 3), ('news/2025.html', 1)]:
                    self.assertEqual((root / name).read_text(encoding='utf-8').count('<article '), count)
                    self.assertIn(name, paths)
                story = (root / 'news/older-story.html').read_text(encoding='utf-8')
                self.assertIn('../assets/css/styles.css', story)
                self.assertIn('../assets/images/news/', story)
                self.assertIn('https://weihaochiu.github.io/news/older-story.html', story)
                page2 = (root / 'news/page-2.html').read_text(encoding='utf-8')
                self.assertIn('href="../news.html" rel="prev"', page2)
                self.assertIn('href="../news/page-3.html" rel="next"', page2)
                self.assertNotIn('poster-full.jpg', page2)
                self.assertNotIn('fetch(', page2)
                for name in paths:
                    markup = (root / name).read_text(encoding='utf-8')
                    self.assertEqual(len(re.findall(r'<link[^>]*rel="canonical"', markup)), 1)
                source.write_text(json.dumps([item]), encoding='utf-8')
                news.main()
            self.assertFalse((root / 'news/page-3.html').exists())
            self.assertFalse((root / 'news/older-story.html').exists())
            self.assertTrue((root / 'news/manual.html').exists())
            self.assertIn("location.replace('news/'+newsId+'.html')", (root / 'news.html').read_text(encoding='utf-8'))

    def test_rejects_reserved_story_ids(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'data').mkdir()
            (root / 'data/news.json').write_text(json.dumps([{**item, 'id': 'page-2'}]), encoding='utf-8')
            with patch.object(news, 'ROOT', root), self.assertRaises(ValueError):
                news.main()

    def test_additional_photos_stay_out_of_list_payload(self):
        items = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))
        item = next(row for row in items if row['id'] == 'twiche-2025-masterpiece-award')
        story = news.render([item], full=True, prefix='../')
        self.assertEqual(story.count('<figure'), 2)
        preview = news.render([item])
        self.assertIn(item['image']['thumbnail'], preview)
        for photo in item['additionalImages']:
            self.assertNotIn(photo['src'], preview)
            for key in ('src', 'full'):
                self.assertTrue((ROOT / photo[key]).is_file())
        self.assertIn('彥璋', story)

    def test_related_publications_link_titles_to_individual_pages(self):
        items = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))
        publications = news.publication_records()
        for identity in ('sdse-2026-poster-award', 'wcpec-9-2026-poster-presentations'):
            with self.subTest(news=identity):
                item = next(row for row in items if row['id'] == identity)
                story = news.render([item], full=True, prefix='../', publications=publications)
                for key in item['relatedPublications']:
                    publication = publications[key]
                    target = 'publications/' + news.publication_slug(publication) + '.html'
                    self.assertTrue((ROOT / target).is_file())
                    self.assertIn(f'<a href="../{target}">{news.scientific_html(publication["title"], publication)}</a>', story)
                self.assertNotIn('Related publication:', story)
                self.assertNotIn('../publications/', news.render([item], prefix='../'))

    def test_related_publication_missing_from_prose_gets_explicit_link(self):
        items = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))
        item = next(row for row in items if row['id'] == 'twiche-2025-masterpiece-award')
        publication = news.publication_records()[item['relatedPublications'][0]]
        target = 'publications/' + news.publication_slug(publication) + '.html'
        story = news.render([item], full=True, prefix='../')
        self.assertTrue((ROOT / target).is_file())
        self.assertIn('Related publication:', story)
        self.assertIn(f'<a href="../{target}">{news.esc(publication["title"])}</a>', story)
        self.assertIn('../about.html#awards', story)

    def test_related_publications_preserve_escaped_text(self):
        publication = {'id': 'safe-publication', 'title': '<script>alert("x")</script> & study'}
        item = {'id': 'safe-news', 'sortDate': '2026-12-01', 'dateLabel': '1 December 2026',
                'title': 'Safe news', 'summary': 'Summary',
                'paragraphs': ['Read ' + publication['title'] + '.'],
                'relatedPublications': [publication['id']]}
        story = news.render([item], full=True, prefix='../', publications={publication['id']: publication})
        self.assertNotIn('<script>', story)
        self.assertIn('&lt;script&gt;', story)
        self.assertIn('href="../publications/safe-publication.html"', story)

    def test_rejects_invalid_publication_references_before_writing(self):
        item = json.loads((ROOT / 'data/news.json').read_text(encoding='utf-8'))[0]
        key = item['relatedPublications'][0]
        for references in ('not-a-list', [None], ['missing-publication'], [key, key]):
            with self.subTest(references=references), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                (root / 'data').mkdir()
                (root / 'data/publications.json').write_bytes((ROOT / 'data/publications.json').read_bytes())
                (root / 'data/news.json').write_text(json.dumps([{**item, 'relatedPublications': references}]), encoding='utf-8')
                with patch.object(news, 'ROOT', root), self.assertRaises(ValueError):
                    news.main()
                self.assertFalse((root / 'index.html').exists())

    def test_shared_or_overlapping_titles_keep_every_paper_link(self):
        publications = {
            'first': {'id': 'first', 'title': 'Solar cells'},
            'second': {'id': 'second', 'title': 'Solar cells'},
            'third': {'id': 'third', 'title': 'Stable solar cells'},
            'fourth': {'id': 'fourth', 'title': 'Stable solar cells under stress'},
        }
        item = {'id': 'shared-title-news', 'sortDate': '2026-12-01', 'dateLabel': '1 December 2026',
                'title': 'Research update', 'summary': 'Summary',
                'paragraphs': ['Solar cells and Stable solar cells under stress.'],
                'relatedPublications': list(publications)}
        story = news.render([item], full=True, prefix='../', publications=publications)
        for key in publications:
            self.assertEqual(story.count(f'href="../publications/{key}.html"'), 1)
