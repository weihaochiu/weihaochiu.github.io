import json
import re
import unittest
from pathlib import Path

from scripts.validate_publications import publication_slug
from scripts.site_navigation import ASSET_VERSION

ROOT = Path(__file__).resolve().parents[1]
IDENTIFIERS = (
    'sdse-2025-sn-o2-mesoporous-ti-o2', 'sdse-2026-preheating-lma',
    'sdse-2026-c3n4-graphite-felt', 'pesi-2026-pvdf-hfp-space-reliability',
    'twiche-2025-tin-lead-quasi-2d', 'twiche-2023-tio2-graphite-felt',
    'fpg-2023-laser-crystallization', 'sdse-2023-cesium-halides',
    'sdse-2023-pentafulvalene-htm', 'twiche-2023-blade-slot-die',
    'twiche-2023-csi-two-step', 'iedms-2023-csi-two-step',
    'iedms-2023-blade-slot-die',
    'iedms-2021-dopant-free-blade-coating', 'iedms-2021-csi-two-step',
    'twiche-2021-dopant-free-blade-coating', 'twiche-2021-csi-two-step',
    'acoe-2023-cesium-halides', 'acoe-2023-pentafulvalene-htm',
    'pvsec-35-2024-sn-o2-mesoporous-ti-o2', 'pvsec-35-2024-pentafulvalene-htm',
    'fpg-2024-tio2-nanorods-graphite-felt', 'fpg-2025-tin-lead-quasi-2d',
    'fpg-2025-c3n4-graphite-felt', 'wcpec-9-2026-green-solvents',
    'wcpec-9-2026-pvdf-hfp-space-reliability',
)


class ConferencePublicationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
        cls.records = {row['id']: row for row in cls.rows}

    def test_jsap_2025_poster_authors_sources_and_citation_metadata(self):
        row = self.records['jsap-2025-autumn-8p-p01-38']
        names = ['Yu-Xian Lee', 'Shih-Hsuan Chen', 'Wei-Hao Chiu', 'Ting-Han Lin', 'Kun-Mu Lee']
        self.assertEqual(row['authors'], names)
        self.assertEqual([a['name'] for a in row['authorships']], names)
        self.assertEqual([a['affiliationIds'] for a in row['authorships']],
                         [['aff-1'], ['aff-1'], ['aff-2'], ['aff-2'], ['aff-1', 'aff-2']])
        self.assertEqual([a['name'] for a in row['authorships'] if a['isCorresponding']], ['Kun-Mu Lee'])
        self.assertFalse(any(a['isEqualContributor'] for a in row['authorships']))
        self.assertEqual(row['conference']['presentingAuthor'], 'Yu-Xian Lee')
        self.assertFalse(any(row['analytics'].values()))
        self.assertIsNone(row.get('citationCount'))
        page = (ROOT / 'publications' / (row['id'] + '.html')).read_text(encoding='utf-8')
        self.assertEqual(re.findall(r'<meta name="citation_author" content="([^"]+)"', page), names)
        self.assertIn('name="citation_conference_title" content="' + row['conference']['name'] + '"', page)
        self.assertNotIn('name="citation_journal_title"', page)
        self.assertIn('name="citation_publication_date" content="2025-08-26"', page)
        self.assertIn('name="citation_firstpage" content="01-054"', page)
        self.assertIn('<strong>Presentation date:</strong> 2025-09-08', page)
        links = row['authorshipMetadata']['sourceUrls']
        self.assertEqual(page.count('href="' + links['abstractPdf'] + '"'), 1)
        self.assertIn('>Official abstract PDF</a>', page)
        self.assertIn('href="' + links['presentingAuthor'] + '"', page)

    def test_bilingual_fpg_names_and_event_identity(self):
        for identity, ordinal in [('fpg-2023-laser-crystallization', 18),
                                  ('fpg-2024-tio2-nanorods-graphite-felt', 19),
                                  ('fpg-2025-tin-lead-quasi-2d', 20),
                                  ('fpg-2025-c3n4-graphite-felt', 20)]:
            row = self.records[identity]
            self.assertEqual(row['conference']['nameEn'], f'{ordinal}th Formosa Plastics Group Applied Technology Seminar')
            for path in [ROOT / 'publications/conferences/index.html', ROOT / 'publications' / (identity + '.html')]:
                html = path.read_text(encoding='utf-8')
                self.assertIn(row['conference']['nameEn'], html)
                self.assertIn(row['conference']['nameZh'], html)
                self.assertIn('lang="zh-Hant"', html)
        self.assertEqual(self.records['twiche-2021-csi-two-step']['date'], '2022-01-06')
        self.assertEqual(len(self.records['acoe-2023-cesium-halides']['authors']), 3)
        self.assertEqual(len(self.records['sdse-2023-cesium-halides']['authors']), 4)

    def test_manuscripts_preserve_identity_and_avoid_inferred_bibliometrics(self):
        for identity in IDENTIFIERS:
            with self.subTest(identity=identity):
                self.assertEqual(sum(row['id'] == identity for row in self.rows), 1)
                row = self.records[identity]
                self.assertEqual(row['publicationType'], 'conference')
                self.assertTrue(row['automationProtection']['protected'])
                self.assertFalse(any(row['analytics'].values()))
                self.assertEqual(row['doi'], '')
                self.assertNotIn('citationCount', row)
                self.assertGreater(len(row['abstract']), 100)
                self.assertEqual(row['authors'], [a['name'] for a in row['authorships']])
                self.assertNotIn('/', row['sourceDocument'])
                self.assertNotIn('\\', row['sourceDocument'])
                page = (ROOT / 'publications' / (identity + '.html')).read_text(encoding='utf-8')
                self.assertIn('Conference information', page)
                self.assertIn(row['conference']['startDate'], page)
                self.assertNotIn('Google Scholar citation', page)
                self.assertNotIn('圖二的scale bar', page)
                for aff in row['affiliations']:
                    self.assertNotIn(aff['department'] + ', ' + aff['institution'] + ', ' + aff['raw'], page) if aff['department'] else None
                for image in re.findall(r'<img[^>]+src="([^"]+)"', page):
                    self.assertTrue((ROOT / 'publications' / image).is_file(), image)

    def test_acceptance_and_event_specific_authorship(self):
        lma = self.records['sdse-2026-preheating-lma']['conference']
        self.assertEqual((lma['acceptanceStatus'], lma['presentationType'], lma['abstractNumber']),
                         ('Accepted', 'Poster', '00145'))
        self.assertEqual(lma['presentingAuthor'], 'Wei-Hao Chiu')
        known_statuses = {'sdse-2026-preheating-lma': 'Accepted',
                          'wcpec-9-2026-green-solvents': 'Accepted',
                          'wcpec-9-2026-pvdf-hfp-space-reliability': 'Presented'}
        for identity in IDENTIFIERS:
            self.assertEqual(self.records[identity]['conference']['acceptanceStatus'],
                             known_statuses.get(identity, ''))
        first = self.records['twiche-2023-csi-two-step']
        second = self.records['iedms-2023-csi-two-step']
        self.assertEqual(first['title'], second['title'])
        self.assertEqual(len(first['authors']), 3)
        self.assertEqual(len(second['authors']), 4)
        self.assertNotEqual(first['conference']['startDate'], second['conference']['startDate'])
        self.assertEqual(self.records['fpg-2023-laser-crystallization']['authors'][0], '陳思羽')
        chinese_page = (ROOT / 'publications/fpg-2023-laser-crystallization.html').read_text(encoding='utf-8')
        self.assertIn('長庚大學化工與材料學系', chinese_page)
        self.assertEqual(self.records['sdse-2023-pentafulvalene-htm']['authors'][-1], 'Yan-Duo Lin')

    def test_wcpec_posters_keep_event_dates_separate_and_render_verified_details(self):
        from datetime import date
        from html import unescape
        expected = {'wcpec-9-2026-green-solvents': ('2026-11-16', '3-1-AP-02'),
                    'wcpec-9-2026-pvdf-hfp-space-reliability': ('2026-11-17', '3-2-BP-02')}
        wcpec = [row for row in self.rows if (row.get('conference') or {}).get('acronym') == 'WCPEC-9']
        self.assertEqual({row['id'] for row in wcpec}, set(expected))
        for row in wcpec:
            with self.subTest(identity=row['id']):
                conference = row['conference']
                presentation_date, code = expected[row['id']]
                self.assertEqual(conference['presentationType'], 'Poster')
                self.assertEqual(conference['presentationDate'], presentation_date)
                self.assertEqual(conference['presentationCode'], code)
                self.assertLessEqual(date.fromisoformat(conference['startDate']), date.fromisoformat(presentation_date))
                self.assertLessEqual(date.fromisoformat(presentation_date), date.fromisoformat(conference['endDate']))
                self.assertEqual(row['date'], '2026-11-15')
                self.assertEqual(conference['urlType'], 'official-program')
                for path in [ROOT / 'publications/conferences/index.html', ROOT / 'publications' / (row['id'] + '.html')]:
                    markup = unescape(path.read_text(encoding='utf-8'))
                    self.assertIn('<strong>Presentation date:</strong> ' + presentation_date, markup)
                    self.assertIn('<strong>Presentation code:</strong> ' + code, markup)
                    self.assertIn('href="' + conference['url'] + '"', markup)
                    self.assertIn('app.js?v=' + ASSET_VERSION, markup)
        self.assertEqual(self.records['wcpec-9-2026-green-solvents']['conference']['abstractNumber'], '')
        own_poster = self.records['wcpec-9-2026-pvdf-hfp-space-reliability']['conference']
        self.assertEqual(own_poster['abstractNumber'], 'PP0017')
        self.assertEqual(own_poster['presentingAuthor'], 'Wei-Hao Chiu')


    def test_audited_conference_links_use_official_destinations_and_honest_labels(self):
        from html import unescape
        labels = {'conference-site': 'Conference website',
                  'organizer-page': 'Official organizer page',
                  'official-program': 'Official conference program (PDF)'}
        for row in self.rows:
            conference = row.get('conference')
            if row.get('publicationType') != 'conference' or not conference:
                continue
            with self.subTest(identity=row['id']):
                page = (ROOT / 'publications' / (publication_slug(row) + '.html')).read_text(encoding='utf-8')
                block = re.search(r'<div class="conference-meta">(.*?)</div>', page).group(1)
                url = conference.get('url', '')
                self.assertNotIn('pure.lib.cgu.edu.tw', url)
                self.assertNotIn('electrochem.org/ecsnews', url)
                if conference['urlType'] == 'unavailable':
                    self.assertEqual(url, '')
                    self.assertIn(conference['websiteNote'], block)
                    self.assertNotIn('<a ', block)
                else:
                    self.assertTrue(url.startswith('https://'))
                    self.assertIn('href="' + url + '"', unescape(block))
                    self.assertIn(labels[conference['urlType']], block)
        self.assertEqual(self.records['iedms-2021-csi-two-step']['conference']['url'], '')
        self.assertIn('helmholtz-berlin.de/events/isos-15/',
                      self.records['isos-15-2024-pvdf-hfp-space-reliability']['conference']['url'])
