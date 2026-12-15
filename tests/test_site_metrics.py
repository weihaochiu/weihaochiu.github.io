"""Check the saved HTML before any build can repair a stale fallback."""
from collections import Counter
from datetime import date, datetime, timedelta, timezone
import json
from pathlib import Path
import re
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))

from build_site_metrics import crossref_metrics, sync_site_metrics


def read(name):
    return (ROOT / name).read_text(encoding='utf-8')


def data(name):
    return json.loads(read(f'data/{name}.json'))


def values(page, attribute):
    return re.findall(rf'\s{re.escape(attribute)}(?:="")?>([^<]*)<', page)


def written_date(day):
    return f'{day.day} {day:%B %Y}'


class SiteMetricsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.home = read('index.html')
        cls.publications = data('publications')
        cls.core = [row for row in cls.publications if row['analytics']['coreJournalCount'] is True]

    def test_output_counts_including_both_award_links(self):
        totals = {
            'publications': len(self.core),
            'scholarly-outputs': sum(row['analytics'].get('excludeFromResearchAnalytics') is not True
                                     for row in self.publications),
            'projects': len(data('projects')),
            'patents': len(data('patents')),
            'awards': len(data('awards')),
        }
        for name, total in totals.items():
            with self.subTest(name=name):
                expected = [f'{total:,}'] * (2 if name == 'awards' else 1)
                self.assertEqual(expected, values(self.home, f'data-output-count="{name}"'))
        self.assertEqual([f"{len(data('patent_families')):,}"], values(self.home, 'data-patent-family-count'))
        self.assertEqual([str(totals['awards'])], values(read('about.html'), 'id="resultCount"'))

    def test_accessible_table_includes_empty_years_and_only_core_records(self):
        counts = Counter(int(row['year']) for row in self.core)
        table = re.search(r'<table class="sr-only" id="core-publications-by-year">(.*?)</table>', self.home, re.S)
        self.assertIsNotNone(table)
        rows = re.findall(r'<tr><th scope="row">(\d+)</th><td>(\d+)</td></tr>', table[1])
        years = range(min(counts), max(counts) + 1) if counts else []
        expected = [(str(year), str(counts[year])) for year in years]
        self.assertEqual(expected, rows)

    def test_build_watches_metric_inputs_and_allows_openalex_dispatch(self):
        workflow = read('.github/workflows/build-seo.yml')
        paths = set(re.findall(r'^\s+- "(data/[^"]+\.json)"$', workflow, re.M))
        required = {'publications', 'awards', 'projects', 'patents', 'patent_families', 'patent_metadata',
                    'site_meta', 'industry_experience', 'scholar_metrics', 'openalex_metrics',
                    'crossref_publication_metrics', 'mendeley_metrics'}
        self.assertFalse({f'data/{key}.json' for key in required} - paths)
        self.assertIn('workflow_dispatch:', workflow)
        self.assertIn("github.event_name != 'push' || github.actor != 'github-actions[bot]'", workflow)
        self.assertIn('gh workflow run build-seo.yml', read('.github/workflows/update-openalex-stats.yml'))

    def test_impact_metrics_use_their_own_sources(self):
        verified = [row['citationCount'] for row in data('crossref_publication_metrics')['records'].values()
                    if row['status'] == 'verified' and type(row.get('citationCount')) is int and row['citationCount'] >= 0]
        h = max(i for i in range(len(verified) + 1) if sum(c >= i for c in verified) >= i)
        expected = {
            'crossref': {'citations': sum(verified), 'hIndex': h, 'i10Index': sum(c >= 10 for c in verified)},
            'scholar': data('scholar_metrics'),
            'openalex': data('openalex_metrics'),
        }
        for source, metrics in expected.items():
            with self.subTest(source=source):
                self.assertEqual([f"{metrics['citations']:,}"], values(self.home, f'data-{source}-citations'))
                self.assertEqual([str(metrics['hIndex'])], values(self.home, f'data-{source}-h'))
                self.assertEqual([str(metrics['i10Index'])], values(self.home, f'data-{source}-i10'))
        self.assertEqual([f"{data('mendeley_metrics')['totalReaders']:,}"], values(self.home, 'data-mendeley-readers'))

    def test_crossref_zero_is_valid_but_stale_data_is_excluded(self):
        self.assertEqual({'citations': 0, 'hIndex': 0, 'i10Index': 0}, crossref_metrics({
            'a': {'status': 'verified', 'citationCount': 0},
            'b': {'status': 'stale', 'citationCount': 99},
        }))
        with self.assertRaises(ValueError):
            crossref_metrics({'a': {'status': 'error'}})

    def test_every_update_block_uses_the_saved_success_time_in_taipei(self):
        meta = data('site_meta')
        stamp = datetime.fromisoformat(data('scholar_metrics')['lastSuccessfulUpdate'].replace('Z', '+00:00'))
        success = stamp.astimezone(timezone(timedelta(hours=8)))
        required = {'index.html', 'publications.html', 'about.html', 'patents.html', 'projects.html',
                    'research.html', 'news.html', '404.html', 'awards.html', 'education.html',
                    'experience.html', 'publication-insights-4d8c7a.html'}
        pages = [*ROOT.glob('*.html'), *ROOT.glob('news/*.html'), *ROOT.glob('publications/*/index.html')]
        for path in pages:
            page = path.read_text(encoding='utf-8')
            if path.parent == ROOT and path.name not in required and 'class="update-block"' not in page:
                continue
            with self.subTest(path=path.relative_to(ROOT)):
                self.assertEqual([meta['version']], values(page, 'data-site-version'))
                self.assertEqual([written_date(date.fromisoformat(meta['lastUpdated']))], values(page, 'data-site-updated'))
                self.assertEqual([written_date(success)], values(page, 'data-scholar-updated'))
            required.discard(path.name)
        self.assertFalse(required)

    def test_publication_categories_and_patent_totals(self):
        directory = read('publications.html')
        counts = re.findall(r'id="publication-section-([^"]+)"[^>]*><span>[^<]+</span><span class="category-count">(\d+)', directory)
        self.assertEqual(Counter(p['publicationType'] for p in self.publications), {k: int(v) for k, v in counts})
        page = read('patents.html')
        patents = data('patents')
        families = len({row['familyId'] or row['canonicalId'] or row['number'] for row in patents})
        totals = {'patentDocumentTotal': len(patents), 'patentFamilyTotal': families, 'resultCount': families,
                  'patentGrantedTotal': sum(row['documentStage'] == 'Granted' for row in patents),
                  'patentApplicationTotal': sum(row['documentStage'] == 'Published application' for row in patents)}
        for key, total in totals.items():
            self.assertEqual([str(total)], values(page, f'id="{key}"'), key)

    def test_only_the_two_industry_employers_contribute_to_years(self):
        period = data('industry_experience')
        first, last = (date.fromisoformat(period[k] + '-01') for k in ('startMonth', 'endMonth'))
        months = (last.year - first.year) * 12 + last.month - first.month
        self.assertEqual([f'{months // 12}+'], values(self.home, 'data-industry-years'))
        self.assertEqual([f'{first:%b %Y} – {last:%b %Y}'], values(self.home, 'data-industry-period'))
        self.assertEqual([f'{first:%b. %Y}–{last:%b. %Y}'], values(read('about.html'), 'data-industry-period'))

    def test_rebuild_extends_years_and_uses_success_instead_of_last_attempt(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'data').mkdir()
            for name in ('index.html', 'about.html'):
                shutil.copyfile(ROOT / name, root / name)
            for name in ('projects', 'awards', 'patents', 'patent_families', 'industry_experience',
                         'openalex_metrics', 'crossref_publication_metrics', 'mendeley_metrics'):
                shutil.copyfile(ROOT / f'data/{name}.json', root / f'data/{name}.json')
            rows = [{'year': year, 'analytics': {'coreJournalCount': core}}
                    for year, core in [(1999, True), (2000, False), (2030, True), (2030, True)]]
            (root / 'data/publications.json').write_text(json.dumps(rows), encoding='utf-8')
            (root / 'data/site_meta.json').write_text('{"version":"v99","lastUpdated":"2024-01-01"}', encoding='utf-8')
            snapshot = dict(data('scholar_metrics'), status='update skipped; previous valid values retained',
                            citations=12345, lastSuccessfulUpdate='2023-12-31T18:00:00Z', lastAttempt='2024-03-01T12:00:00Z')
            (root / 'data/scholar_metrics.json').write_text(json.dumps(snapshot), encoding='utf-8')
            sync_site_metrics(root)
            page = (root / 'index.html').read_text(encoding='utf-8')
            self.assertEqual(['v99'], values(page, 'data-site-version'))
            self.assertEqual(['1 January 2024'], values(page, 'data-scholar-updated'))
            self.assertEqual(['12,345'], values(page, 'data-scholar-citations'))
            self.assertEqual(['3'], values(page, 'data-output-count="publications"'))
            self.assertIn('<th scope="row">1999</th><td>1</td>', page)
            self.assertIn('<th scope="row">2000</th><td>0</td>', page)
            self.assertIn('<th scope="row">2030</th><td>2</td>', page)
            sync_site_metrics(root)
            self.assertEqual(page, (root / 'index.html').read_text(encoding='utf-8'))


if __name__ == '__main__':
    unittest.main()
