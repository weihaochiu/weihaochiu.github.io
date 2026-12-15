import html
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))

from build_seo import replace_review_activity


class ReviewActivityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads((ROOT / 'data/review_activity.json').read_text(encoding='utf-8'))
        cls.page = (ROOT / 'about.html').read_text(encoding='utf-8')

    def test_about_only_shows_local_logos_after_guest_editors(self):
        self.assertEqual(self.page, replace_review_activity(self.page, self.rows))
        before, rest = self.page.split('<!-- REVIEW_ACTIVITY_START -->')
        block, after = rest.split('<!-- REVIEW_ACTIVITY_END -->')
        self.assertEqual(before.count('<h3>Guest Editor</h3>'), 2)
        self.assertIn('id="education"', after)
        self.assertEqual(re.sub(r'<[^>]*>', '', block).strip(), 'Review Activity')
        self.assertNotIn('<a ', block)
        self.assertNotIn('orcid.org', block)
        expected = sorted(self.rows, key=lambda row: row['journal'].casefold())
        titles = [html.unescape(title) for title in re.findall(r'alt="([^"]+)"', block)]
        self.assertEqual(titles, [r['journal'] for r in expected])
        self.assertEqual(re.findall(r'src="([^"]+)"', block), [r['logo'] for r in expected])
        for row in self.rows:
            self.assertTrue((ROOT / row['logo']).is_file(), row['logo'])
        for page in ('index.html', 'publications.html'):
            self.assertNotIn('id="review-activity"', (ROOT / page).read_text(encoding='utf-8'))

    def test_repeat_reviews_collapse_without_losing_manual_records(self):
        journals = {row['issn']: row['journal'] for row in self.rows}
        self.assertEqual(len(journals), len(self.rows))
        self.assertEqual(journals['2410-3896'], 'Condensed Matter')
        self.assertEqual(journals['2050-7534'], 'Journal of Materials Chemistry C')
        repeat = {**self.rows[0], 'source': 'Web of Science'}
        self.assertEqual(replace_review_activity(self.page, [repeat, *reversed(self.rows)]), self.page)

    def test_invalid_or_conflicting_entries_and_missing_markers_fail(self):
        row = self.rows[0]
        for change in ({'issn': ''}, {'logo': 'https://example.org/logo.png'}, {'logoTrimRight': 100}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                replace_review_activity(self.page, [{**row, **change}])
        with self.assertRaisesRegex(ValueError, 'Conflicting'):
            replace_review_activity(self.page, [row, {**row, 'journal': 'Conflicting title'}])
        with self.assertRaises(ValueError):
            replace_review_activity('<main></main>', self.rows)


if __name__ == '__main__':
    unittest.main()
