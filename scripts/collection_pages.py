"""Render the public publication indexes and the controls shared by collection pages."""
from html import escape
import json
import re

from site_navigation import ASSET_VERSION, PUBLICATION_SECTIONS, navigation, section_path


def select_field(label, control, options=(), accessible=None):
    choices = ''.join(f'<option value="{escape(value)}">{escape(text)}</option>' for value, text in options)
    return (f'<label class="select-field"><span>{escape(label)}</span>'
            f'<select id="{control}" aria-label="{escape(accessible or label)}">{choices}</select></label>')


def year_field(label):
    return f'''<div class="select-field">
<span id="yearLabel">{label}</span>
<details class="publication-years" id="yearFilter">
  <summary id="yearSummary" aria-labelledby="yearLabel yearSummary">All years</summary>
  <div class="year-filter-panel" role="group" aria-labelledby="yearLabel">
    <button class="year-filter-all" type="button">Show all years</button><div class="year-filter-options"></div>
  </div>
</details></div>'''


def filter_bar(kind):
    if kind == 'thesis':
        return ''
    search = {'conference': 'Search titles, conferences or locations', 'patents': 'Search patents',
              'projects': 'Search projects, numbers or keywords'}.get(kind, 'Search titles, authors, journals or DOI')
    fields = [f'<div class="search-field"><input type="search" id="searchInput" aria-label="{search}" placeholder="{search}"/></div>',
              year_field({'conference': 'Conference year', 'projects': 'Active year'}.get(kind, 'Year'))]
    sort = [('date-desc', 'Newest first'), ('date-asc', 'Oldest first'), ('title-asc', 'Title A–Z'), ('title-desc', 'Title Z–A')]
    if kind in ('international-journal', 'chinese-journal'):
        fields.extend([select_field('Journal name', 'journalFilter'), select_field('Theme', 'topicFilter', accessible='Filter by research theme')])
    if kind == 'conference':
        fields.extend([select_field('Conference series', 'seriesFilter'),
                       select_field('Presentation type', 'presentationFilter'),
                       select_field('Document type', 'documentFilter')])
    if kind == 'patents':
        fields.extend([select_field('View', 'patentViewFilter', [('families', 'Patent families'), ('documents', 'All documents')]),
                       select_field('Jurisdiction', 'jurisdictionFilter'), select_field('Patent type', 'patentTypeFilter'),
                       select_field('Document stage', 'statusFilter'), select_field('Assignee', 'assigneeFilter')])
    elif kind == 'projects':
        fields.extend([select_field('Funding agency', 'agencyFilter'), select_field('Project status', 'statusFilter'),
                       select_field('Project role', 'roleFilter')])
        sort.append(('funding-desc', 'Highest reported funding (NT$)'))
    else:
        sort.extend([('citations-desc', 'Most cited (Google Scholar)'), ('openalex-citations-desc', 'Most cited (OpenAlex)'),
                     ('crossref-citations-desc', 'Most cited (Crossref)'), ('fwci-desc', 'Highest FWCI (OpenAlex)'),
                     ('mendeley-readers-desc', 'Most Mendeley readers')])
    fields.append(select_field('Sort', 'sortFilter', sort, 'Sort ' + (kind if kind in ('projects','patents') else 'publications')))
    fields.append('<button class="clear-filters" id="clearFilters" type="button">Reset</button>')
    return '<div class="filter-bar collection-filters">\n' + '\n'.join(fields) + '\n</div>'


def update_filter_bar(page, kind):
    pattern = r'<div class="filter-bar\b[^"]*">.*?id="clearFilters"[^>]*>.*?</button>\s*</div>'
    result, count = re.subn(pattern, lambda _: filter_bar(kind), page, count=1, flags=re.S)
    if not count:
        raise ValueError(f'Missing filter bar for {kind}')
    if kind == 'projects':
        result = re.sub(r'(assets/js/app\.js)(?:\?[^"\s]*)?(?=")',
                        lambda match: match[1] + '?v=project-funding-20261211', result)
    return result


def list_body(key, records, cards):
    chart = ''
    if key == 'international-journal':
        chart = ('<div class="chart-card collection-chart"><h2>Core journal publications by year</h2>'
                 '<div id="collectionYearChart" class="single-year-chart publication-stacked-chart" '
                 'aria-label="Annual core journal publications by theme"></div><div class="chart-legend publication-chart-legend" '
                 'id="publicationChartLegend"></div><p class="chart-note">Select a chart segment to filter by year and theme.</p></div>')
    return (f'<section data-collection="publications" data-publication-type="{key}">{chart}{filter_bar(key)}'
            f'<p class="collection-summary" aria-live="polite"><strong id="resultCount">{len(records)}</strong> shown</p>'
            '<div class="empty-state" id="emptyState" hidden>No matching records.</div>'
            f'<div id="collectionContainer" data-static-publications="{len(records)}">'
            f'<!-- SEO_STATIC_PUBLICATIONS_START -->\n{cards}\n<!-- SEO_STATIC_PUBLICATIONS_END --></div></section>')


def landing_body(groups, slug):
    links = []
    anchors = {}
    for key, records in groups.items():
        path = section_path(key)
        links.append(f'<a id="publication-section-{key}" href="{path}"><span>{escape(PUBLICATION_SECTIONS[key][1])}</span>'
                     f'<span class="category-count">{len(records)}</span></a>')
        for record in records:
            anchors['pub-' + slug(record)] = key
    return ('<nav class="publication-directory" aria-label="Publication categories">' + ''.join(links) + '</nav>'
            '<script type="application/json" id="publication-bookmarks">' +
            json.dumps(anchors, separators=(',', ':')).replace('<', r'\u003c') + '</script>')


def index_page(title, path, description, body, head_metadata, shell, ga, site, sections):
    prefix = '../../' if path.endswith('/') else ''
    url = site + '/' + path
    header = re.search(r'<header\b.*?</header>', shell, re.S)[0].replace('href="index.html"', f'href="{prefix}index.html"')
    footer = re.search(r'<footer\b.*?</footer>', shell, re.S)[0]
    title, description = escape(title), escape(description)
    page = f'''<!DOCTYPE html>
<!-- Generated publication collection index -->
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{title} | Wei-Hao Chiu</title><meta name="description" content="{description}"/>
<link rel="canonical" href="{url}"/><meta property="og:url" content="{url}"/><meta property="og:type" content="website"/>
<meta property="og:title" content="{title} | Wei-Hao Chiu"/><meta property="og:description" content="{description}"/>
<meta property="og:image" content="{site}/assets/images/og-profile.jpg"/><meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="{title} | Wei-Hao Chiu"/><meta name="twitter:description" content="{description}"/>
<meta name="twitter:image" content="{site}/assets/images/og-profile.jpg"/><meta name="theme-color" content="#234a70"/>
<link rel="icon" href="{prefix}assets/images/favicon.svg"/><link rel="apple-touch-icon" href="{prefix}assets/images/apple-touch-icon.png"/>
<link rel="manifest" href="{prefix}site.webmanifest"/>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@600;700&amp;family=Inter:wght@400;500;600;700&amp;family=Noto+Sans+TC:wght@400;500;700&amp;display=swap"/>
<link rel="stylesheet" href="{prefix}assets/css/styles.css?v={ASSET_VERSION}"/>{ga}
{head_metadata}
</head><body>{header}<section class="page-header"><div class="shell"><h1>{title}</h1></div></section>
<main class="content shell">{body}</main>{footer}<script src="{prefix}assets/js/app.js?v={ASSET_VERSION}"></script></body></html>
'''
    return navigation(page, prefix, sections)
