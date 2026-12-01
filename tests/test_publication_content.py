import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))

from build_seo import publication_page, publication_slug


def record(**fields):
    result = {
        'id': 'content-example',
        'publicationType': 'conference',
        'authors': ['Wei-Hao Chiu'],
        'title': 'Example publication',
        'year': 2010,
        'abstract': 'Original source text.',
    }
    result.update(fields)
    return result


class PublicationContentTests(unittest.TestCase):
    def test_program_synopsis_is_explicitly_labelled_without_changing_source_text(self):
        page = publication_page(record(abstractLabel='Official program summary'), {})
        self.assertIn('<h2>Official program summary</h2>', page)
        self.assertNotIn('<h2>Abstract</h2>', page)
        self.assertIn('<p itemprop="abstract">Original source text.</p>', page)
        self.assertIn('"abstract":"Original source text."', page)

    def test_ordinary_abstract_and_empty_optional_label_keep_default_heading(self):
        for label in (None, '', '  '):
            with self.subTest(label=label):
                page = publication_page(record(abstractLabel=label), {})
                self.assertIn('<h2>Abstract</h2>', page)

    def test_source_labels_are_escaped(self):
        page = publication_page(record(abstractLabel='<script>unsafe</script>'), {})
        self.assertIn('<h2>&lt;script&gt;unsafe&lt;/script&gt;</h2>', page)
        self.assertNotIn('<h2><script>', page)

    def test_graphical_abstract_retains_local_image_and_public_source_credit(self):
        page = publication_page(record(
            graphicalAbstract='GA/example.jpg',
            graphicalAbstractSource='https://example.org/paper?a=1&b=2',
        ), {})
        self.assertIn('src="../GA/example.jpg"', page)
        self.assertIn('"image":"https://weihaochiu.github.io/GA/example.jpg"', page)
        self.assertIn('href="https://example.org/paper?a=1&amp;b=2"', page)
        self.assertIn('rel="noopener noreferrer">Source</a>', page)

    def test_missing_or_unsafe_image_credit_does_not_create_an_active_link(self):
        for source in (None, '', 'javascript:alert(1)', 'data:text/html,unsafe'):
            with self.subTest(source=source):
                page = publication_page(record(
                    graphicalAbstract='GA/example.jpg', graphicalAbstractSource=source,
                ), {})
                self.assertIn('<figcaption>Graphical abstract</figcaption>', page)
                self.assertNotIn('>Source</a>', page)

    def test_enriched_images_and_summary_labels_reach_generated_pages(self):
        publications = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
        for publication in publications:
            if not publication.get('graphicalAbstractSource') and not publication.get('abstractLabel'):
                continue
            with self.subTest(identity=publication['id']):
                page = (ROOT / 'publications' / (publication_slug(publication) + '.html')).read_text(encoding='utf-8')
                if publication.get('abstractLabel'):
                    self.assertIn('<h2>' + publication['abstractLabel'] + '</h2>', page)
                if publication.get('graphicalAbstractSource'):
                    self.assertTrue((ROOT / publication['graphicalAbstract']).is_file())
                    self.assertIn('>Source</a>', page)
                    self.assertEqual('available', publication['contentStatus']['graphicalAbstract'])


if __name__ == '__main__':
    unittest.main()
