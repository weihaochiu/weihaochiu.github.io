"""Fill the site's existing HTML metrics from local data, without network access."""
from __future__ import annotations

from collections import Counter
from datetime import date, datetime
from html import escape
import json
from pathlib import Path
import re
from typing import NamedTuple
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

from publication_scope import is_research_publication


def replace_value(page, attribute, value, expected=1):
    """Replace text only, including empty placeholders, and detect lost template fields."""
    pattern = rf'(\s{re.escape(attribute)}(?:="")?(?=[\s>])[^<>]*>)[^<]*'
    page, count = re.subn(pattern, lambda m: m[1] + escape(str(value)), page)
    if count != expected:
        raise ValueError(f"Expected {expected} occurrence(s) of {attribute}, found {count}")
    return page


def publication_years(publications):
    counts = Counter()
    for row in publications:
        if row.get('analytics', {}).get('coreJournalCount') is True:
            year = row.get('year') or str(row.get('sortDate') or row.get('date') or '')[:4]
            if not re.fullmatch(r'[1-9]\d{3}', str(year)):
                raise ValueError(f"Missing publication year for {row.get('id')}")
            counts[int(year)] += 1
    return counts


def year_rows(counts):
    if not counts:
        return ''
    return ''.join(
        f'<tr><th scope="row">{year}</th><td>{counts[year]}</td></tr>'
        for year in range(min(counts), max(counts) + 1)
    )


def crossref_metrics(records):
    # Match initMeta. Stale records can still carry a citationCount.
    counts = sorted((
        row['citationCount'] for row in records.values()
        if row.get('status') == 'verified'
        and type(row.get('citationCount')) is int and row['citationCount'] >= 0
    ), reverse=True)
    if not counts:
        raise ValueError('No verified Crossref citation counts')
    return {
        'citations': sum(counts),
        'hIndex': sum(count >= rank for rank, count in enumerate(counts, 1)),
        'i10Index': sum(count >= 10 for count in counts),
    }


def scholar_date(snapshot):
    # A skipped attempt can still carry a complete, previously successful snapshot.
    url = urlsplit(snapshot['profileUrl'])
    author = 'ZYbNQb8AAAAJ'
    if (snapshot.get('source') not in ('Google Scholar', 'Google Scholar via SerpAPI')
            or snapshot.get('profileId', author) != author
            or (url.scheme, url.hostname, url.path) != ('https', 'scholar.google.com', '/citations')
            or parse_qs(url.query).get('user') != [author]):
        raise ValueError('Unexpected Google Scholar profile')
    timestamp = datetime.fromisoformat(snapshot['lastSuccessfulUpdate'].replace('Z', '+00:00'))
    if timestamp.utcoffset() is None:
        raise ValueError('Scholar lastSuccessfulUpdate must include a timezone')
    return timestamp.astimezone(ZoneInfo('Asia/Taipei')).date()


def display_date(day):
    return f'{day.day} {day:%B %Y}'


class IndustryPeriod(NamedTuple):
    years: str
    home: str
    about: str


def industry_period(period):
    start, end = (date.fromisoformat(period[key] + '-01') for key in ('startMonth', 'endMonth'))
    if end < start:
        raise ValueError('Industry employment ends before it starts')
    years = end.year - start.year - (end.month < start.month)
    return IndustryPeriod(f'{years}+', f'{start:%b %Y} – {end:%b %Y}', f'{start:%b. %Y}–{end:%b. %Y}')


def render_home(page, counts, years, profiles, readers, experience):
    for name, value in counts.items():
        page = replace_value(page, f'data-output-count="{name}"', f'{value:,}', 2 if name == 'awards' else 1)
    for source, metrics in profiles.items():
        for key, suffix in [('citations', 'citations'), ('hIndex', 'h'), ('i10Index', 'i10')]:
            value = metrics[key]
            if type(value) is not int or value < 0:
                raise ValueError(f'Invalid {source} {key}')
            page = replace_value(page, f'data-{source}-{suffix}', f'{value:,}' if key == 'citations' else value)
    if type(readers) is not int or readers < 0:
        raise ValueError('Invalid Mendeley totalReaders')
    page = replace_value(page, 'data-mendeley-readers', f'{readers:,}')
    page = replace_value(page, 'data-industry-years', experience.years)
    page = replace_value(page, 'data-industry-period', experience.home)
    page, matches = re.subn(
        r'(<table\b[^>]*id="core-publications-by-year"[^>]*>.*?<tbody>).*?(</tbody>)',
        lambda match: match[1] + year_rows(years) + match[2], page, flags=re.S,
    )
    if matches != 1:
        raise ValueError('Expected one core publication year table')
    return page


def sync_site_metrics(root):
    def load(name):
        return json.loads((root / 'data' / f'{name}.json').read_text(encoding='utf-8'))

    meta = load('site_meta')
    scholar = load('scholar_metrics')
    footer = {
        'data-site-version': meta['version'],
        'data-site-updated': display_date(date.fromisoformat(meta['lastUpdated'])),
        'data-scholar-updated': display_date(scholar_date(scholar)),
    }
    publications = load('publications')
    years = publication_years(publications)
    counts = {
        'publications': sum(years.values()),
        'scholarly-outputs': sum(map(is_research_publication, publications)),
        'patents': len(load('patents')),
        'projects': len(load('projects')),
        'awards': len(load('awards')),
    }
    profiles = {
        'scholar': scholar,
        'openalex': load('openalex_metrics'),
        'crossref': crossref_metrics(load('crossref_publication_metrics')['records']),
    }
    if profiles['openalex'].get('status') != 'success':
        raise ValueError('OpenAlex author metrics are unavailable')
    experience = industry_period(load('industry_experience'))
    home, about = root / 'index.html', root / 'about.html'
    pages = [*root.glob('*.html'), *root.glob('news/*.html'), *root.glob('publications/*/index.html')]
    changes = {}
    for path in pages:
        original = page = path.read_text(encoding='utf-8')
        if path == home:
            page = render_home(page, counts, years, profiles, load('mendeley_metrics')['totalReaders'], experience)
            page = replace_value(page, 'data-patent-family-count', f"{len(load('patent_families')):,}")
        elif path == about:
            page = replace_value(page, 'data-industry-period', experience.about)
            page = replace_value(page, 'id="resultCount"', counts['awards'])
        if 'class="update-block"' in page:
            for attribute, value in footer.items():
                page = replace_value(page, attribute, value)
        if page != original:
            changes[path] = page
    for path, page in changes.items():
        path.write_text(page, encoding='utf-8')


if __name__ == '__main__':
    sync_site_metrics(Path(__file__).resolve().parents[1])
