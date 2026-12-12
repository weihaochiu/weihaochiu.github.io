import copy
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_seo import publication_page, static_card
from scientific_notation import scientific_html, scientific_text, validate_rule


class ScientificNotationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.publications = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
        cls.cej = next(r for r in cls.publications if r['id'] == '10.1016/j.cej.2026.183177')

    def test_cej_title_abstract_highlights_and_keywords(self):
        original = copy.deepcopy(self.cej)
        page = publication_page(self.cej, {})
        self.assertIn('TiO<sub class="scientific-sub">2</sub>', page)
        self.assertIn('NR400-TiO<sub class="scientific-sub">2</sub>/GF', page)
        self.assertIn('Ti<sup class="scientific-sup">3+</sup>', page)
        self.assertIn('R<sub class="scientific-sub">ct</sub> = 1.89', page)
        abstract = re.search(r'<p itemprop="abstract">(.*?)</p>', page).group(1)
        self.assertEqual(2, abstract.count('cm<sup class="scientific-sup">−2</sup>'))
        self.assertIn('80 mA cm', abstract)
        self.assertIn('100 mA cm', abstract)
        self.assertIn('300–600 °C', abstract)
        self.assertNotIn('NR<sub', page)
        self.assertIn('NR400-TiO', page)
        self.assertEqual(original, self.cej)

    def test_metadata_share_citation_and_identity_stay_plain(self):
        page = publication_page(self.cej, {})
        self.assertIn('<title>' + self.cej['title'] + ' | Wei-Hao Chiu</title>', page)
        self.assertIn('name="citation_doi" content="' + self.cej['doi'] + '"', page)
        self.assertIn('data-share-title="' + self.cej['title'] + '"', page)
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page).group(1))
        article = next(r for r in graph['@graph'] if r['@type'] == 'ScholarlyArticle')
        self.assertEqual(self.cej['title'], article['headline'])
        self.assertEqual(self.cej['abstract'], article['abstract'])
        self.assertNotIn('<sub', json.dumps(article))
        self.assertIn('10-1016-j-cej-2026-183177.html', page)

    def test_static_card_uses_same_title_markup(self):
        title = scientific_html(self.cej['title'], self.cej)
        self.assertIn(title, static_card(self.cej))
        self.assertIn('<h1 itemprop="headline">' + title + '</h1>', publication_page(self.cej, {}))
        from site_navigation import navigation
        standalone = '<html><head></head><body><script>window.ScientificNotation.html("TiO2")</script></body></html>'
        bootstrapped = navigation(standalone, '', [])
        self.assertIn('href="assets/css/scientific-notation.css?v=', bootstrapped)
        self.assertIn('src="assets/js/scientific-notation.js?v=', bootstrapped)
        self.assertLess(bootstrapped.index('src="assets/js/scientific-notation.js'), bootstrapped.index('</head>'))
        self.assertEqual(bootstrapped, navigation(bootstrapped, '', []))

    def test_scoped_ambiguous_ions_follow_matching_original(self):
        row = next(r for r in self.publications if r['id'] == '10.1016/j.jpowsour.2025.239216')
        self.assertEqual('VO<sup class="scientific-sup">2+</sup>/VO<sub class="scientific-sub">2</sub><sup class="scientific-sup">+</sup>', scientific_html('VO2+/VO2+', row))
        self.assertEqual('VO2+/VO2+', scientific_html('VO2+/VO2+'))
        electrolyte = next(r for r in self.publications if r['id'] == '10.1016/j.jpowsour.2011.06.049')
        self.assertEqual('TBA<sup class="scientific-sup">+</sup>', scientific_html('TBA+', electrolyte))

    def test_publisher_xml_extraction_is_recovered_without_rewriting_prose(self):
        row = next(r for r in self.publications if r['id'] == '10.3390/nano11061607')
        markup = scientific_html('MAPbI(3), KI/I-2; 100 mW/cm(2).', row)
        self.assertIn('MAPbI<sub class="scientific-sub">3</sub>', markup)
        self.assertIn('KI/I<sub class="scientific-sub">2</sub>', markup)
        self.assertIn('100 mW/cm<sup class="scientific-sup">2</sup>', markup)
        self.assertEqual('mA/cm<sup class="scientific-sup">2</sup>', scientific_html('mA/cm2'))
        self.assertEqual('MAPbI3−xClx', scientific_html('MAPbI3−xClx'))
        for unknown in ['TiO2+', 'I2−', 'I2-']:
            self.assertEqual(unknown, scientific_html(unknown))
        composition = scientific_html('MAPbI3−xClx', {'doi':'10.1007/s10854-023-11670-6'})
        self.assertEqual('MAPbI<sub class="scientific-sub">3−x</sub>Cl<sub class="scientific-sub">x</sub>', composition)

    def test_unicode_notation_is_semantic_and_repeated_builds_do_not_nest(self):
        text = 'SnO₂, VO²⁺/VO₂⁺; 5.21 × 10¹⁵ cm⁻³'
        markup = scientific_html(text)
        self.assertEqual(text, scientific_text(text))
        self.assertEqual(markup, scientific_html(text))
        self.assertNotIn('<sub class="scientific-sub"><sub', markup)
        self.assertIn('10<sup class="scientific-sup">15</sup>', markup)

    def test_non_formula_numbers_and_paths_are_protected(self):
        text = 'NR400, X1, X2, N3, N719, D149, P25, B4Br, CF3-H, CF3-mF, CF3-oF, AM1.5G; 400 °C; 2026; PMID: 42711861 PMC13554398; TiO2.png data/TiO2.json; TiO2圖.png; https://example.org/TiO2/400; 10.5555/TiO2.2026'
        self.assertEqual(text, scientific_html(text))
        self.assertEqual(text, scientific_text(text))

    def test_c60_requires_evidence_in_its_record(self):
        self.assertEqual('C60 sample', scientific_html('C60 sample'))
        row = {'scientificNotation': {'expressions': [{'text': 'C60', 'nodes': ['C', {'sub': '60'}]}]}}
        self.assertEqual('C<sub class="scientific-sub">60</sub>', scientific_html('C60', row))

    def test_source_html_and_node_values_are_always_escaped(self):
        row = {'scientificNotation': {'expressions': [{'text': 'X', 'nodes': ['<&', {'sub': '<img onerror="x">'}]}]}}
        self.assertEqual('&lt;script&gt;x&lt;/script&gt;', scientific_html('<script>x</script>'))
        markup = scientific_html('X', row)
        self.assertNotIn('<img', markup)
        self.assertIn('&lt;img onerror=&quot;x&quot;&gt;', markup)
        for node in [{'html': '<sub>2</sub>'}, {'sub': {'html': '2'}}, {'sub': '2', 'onclick': 'x'}]:
            with self.subTest(node=node), self.assertRaises(ValueError):
                validate_rule({'text': 'X', 'nodes': [node]})

    def test_new_doi_less_import_and_offline_update_survive_two_full_builds(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for directory in ['scripts', 'data']:
                shutil.copytree(ROOT / directory, root / directory, ignore=shutil.ignore_patterns('__pycache__'))
            (root / 'assets/js').mkdir(parents=True)
            shutil.copy2(ROOT / 'assets/js/scientific-notation.js', root / 'assets/js/scientific-notation.js')
            for file in ROOT.glob('*.html'):
                shutil.copy2(file, root / file.name)
            records = copy.deepcopy(self.publications)
            fixture = {'id': 'notation-import-fixture', 'title': 'TiO2 on graphite felt', 'abstract': 'NR400-TiO2/GF at 400 °C and 80 mA cm−2.', 'authors': ['Wei-Hao Chiu'], 'publicationType': 'conference', 'year': 2026}
            records.append(fixture)
            source = root / 'data/publications.json'
            source.write_text(json.dumps(records, ensure_ascii=False), encoding='utf-8')
            for count in [0, 1]:
                if count:
                    records[-1]['citationCount'] = 2  # An unrelated updater's saved metric.
                    source.write_text(json.dumps(records, ensure_ascii=False), encoding='utf-8')
                subprocess.run([sys.executable, str(root / 'scripts/build_seo.py')], check=True, capture_output=True)
                page = (root / 'publications/notation-import-fixture.html').read_text(encoding='utf-8')
                self.assertIn('TiO<sub class="scientific-sub">2</sub>', page)
                self.assertIn('cm<sup class="scientific-sup">−2</sup>', page)
                self.assertNotIn('<sub class="scientific-sub"><sub', page)
                saved = json.loads(source.read_text(encoding='utf-8'))
                self.assertEqual(fixture['title'], saved[-1]['title'])
                self.assertEqual(self.cej['scientificNotation'], saved[0]['scientificNotation'])

    def test_browser_formatter_matches_python_for_every_saved_content_field(self):
        samples = []
        for row in self.publications:
            for field in ['title', 'titleZh', 'abstract', 'abstractZh', 'highlights', 'keywords', 'keywordsZh', 'graphicalAbstractAlt']:
                value = row.get(field, '')
                for text in value if isinstance(value, list) else [value]:
                    if text:
                        samples.append([text, row])
        code = "const s=require('./assets/js/scientific-notation.js');let t='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>t+=c);process.stdin.on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(t).map(([v,r])=>[s.html(v,r),s.text(v,r)]))));"
        result = subprocess.run(['node', '-e', code], cwd=ROOT, input=json.dumps(samples, ensure_ascii=False), text=True, encoding='utf-8', capture_output=True, check=True)
        expected = [[scientific_html(text, row), scientific_text(text, row)] for text, row in samples]
        self.assertEqual(expected, json.loads(result.stdout))

    def test_patent_head_is_stable_with_scientific_assets_across_full_rebuilds(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for directory in ['scripts', 'data']:
                shutil.copytree(ROOT / directory, root / directory, ignore=shutil.ignore_patterns('__pycache__'))
            (root / 'assets/js').mkdir(parents=True)
            shutil.copy2(ROOT / 'assets/js/scientific-notation.js', root / 'assets/js/scientific-notation.js')
            for file in ROOT.glob('*.html'):
                shutil.copy2(file, root / file.name)
            previous = None
            for _ in range(3):
                for script in ['build_seo.py', 'build_patent_pages.py']:
                    subprocess.run([sys.executable, str(root / 'scripts' / script)], check=True, capture_output=True)
                page = (root / 'patents.html').read_text(encoding='utf-8')
                self.assertEqual(1, page.count('</head>'))
                self.assertEqual(1, page.count('src="assets/js/scientific-notation.js?'))
                self.assertEqual(1, page.count('href="assets/css/scientific-notation.css?'))
                if previous is not None:
                    self.assertEqual(previous, page)
                previous = page

    def test_automatic_authorship_merge_preserves_reviewed_notation(self):
        from update_publication_authorships import merge_publication, SourceResult, AuthorCandidate
        fixture = {'id': 'notation-update-fixture', 'authors': ['Wei-Hao Chiu'],
                   'scientificNotation': copy.deepcopy(self.cej['scientificNotation'])}
        source = SourceResult(source='openalex', source_url='https://example.test/fixture',
                              authors=[AuthorCandidate(name='Wei-Hao Chiu', author_order=1)])
        output, _ = merge_publication(fixture, [source])
        self.assertEqual(fixture['scientificNotation'], output['scientificNotation'])


if __name__ == '__main__':
    unittest.main()
