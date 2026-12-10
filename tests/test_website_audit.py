import copy
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from update_unpaywall import make_record, valid_external_url
from update_publication_authorships import evaluate_international_collaboration


class WebsiteAuditTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which('node'), 'Node.js is required for author identity tests')
    def test_author_identity(self):
        result = subprocess.run(
            [shutil.which('node'), '--test', 'tests/publication_author_identity.test.js'],
            cwd=ROOT, capture_output=True, text=True, encoding='utf-8', timeout=60,
        )
        self.assertEqual(0, result.returncode, result.stdout + result.stderr)

    def test_mdpi_pdf_version_parameter_cannot_return_on_refresh(self):
        for path in ('2073-4360/13/23/4246', '2079-4991/11/6/1607', '2079-4991/11/8/2125', '2079-4991/12/15/2651'):
            url = f'https://www.mdpi.com/{path}/pdf'
            with self.subTest(path=path):
                record = make_record({'is_oa': True, 'best_oa_location': {
                    'url_for_pdf': url + '?version=123', 'url': url + '?version=123',
                }}, '2026-12-10T00:00:00Z')
                self.assertEqual(url, record['urlForPdf'])
                self.assertEqual(url, record['landingPageUrl'])
        self.assertEqual(
            'https://www.mdpi.com/2079-4991/11/6/1607/pdf?download=1#page=2',
            valid_external_url('https://www.mdpi.com/2079-4991/11/6/1607/pdf?version=123&download=1#page=2'),
        )
        for url in ('https://example.org/pdf?version=123', 'https://www.mdpi.com/other/pdf?version=123'):
            self.assertEqual(url, valid_external_url(url))

    def test_publisher_verified_domestic_decisions_resist_wrong_openalex_data(self):
        publications = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
        for doi in ('10.1021/jp805239k', '10.1002/advs.77623'):
            with self.subTest(doi=doi):
                publication = copy.deepcopy(next(row for row in publications if row.get('doi') == doi))
                original = copy.deepcopy(publication['internationalCollaboration'])
                publication['affiliations'] = [{'id': 'wrong', 'countryCode': 'US'}]
                publication['authorships'] = [{'name': 'Wrong OpenAlex match', 'affiliationIds': ['wrong']}]
                self.assertEqual('domestic', original['status'])
                self.assertTrue(original['manualOverride'])
                self.assertEqual(original, evaluate_international_collaboration(publication))


if __name__ == '__main__':
    unittest.main()
