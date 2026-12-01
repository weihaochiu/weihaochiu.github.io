"""Shared public navigation and the publication category routes."""
import re
from html import escape

ASSET_VERSION = 'collection-pages-20261201'
PUBLICATION_SECTIONS = {
    'international-journal': ('international-journals', 'International Journal Publications'),
    'chinese-journal': ('chinese-journals', 'Chinese Journal Publications'),
    'conference': ('conferences', 'Conference Publications'),
    'thesis': ('theses', 'Theses & Dissertations'),
    'other': ('other', 'Other Scholarly Outputs'),
    'unclassified': ('unclassified', 'Unclassified Outputs'),
}


def sections_for(publications):
    present = {row.get('publicationType') for row in publications}
    return [key for key in PUBLICATION_SECTIONS if key not in ('other', 'unclassified') or key in present]


def section_path(key):
    return 'publications/' + PUBLICATION_SECTIONS[key][0] + '/'


def navigation(page, prefix, sections):
    """Apply the same keyboard- and touch-accessible header to all generated depths."""
    pattern = r'<nav\b[^>]*\bclass="site-nav"[^>]*>.*?</nav>'
    if not re.search(pattern, page, re.S):
        return page
    menu = ''.join(
        f'<a href="{prefix}{section_path(key)}">{escape(PUBLICATION_SECTIONS[key][1])}</a>'
        for key in sections
    )
    links = []
    for label in ('About', 'News', 'Research', 'Publications', 'Patents', 'Projects'):
        if label == 'Publications':
            links.append('<details class="publication-menu"><summary>Publications</summary>'
                         f'<div class="publication-menu-links">{menu}</div></details>')
        else:
            links.append(f'<a href="{prefix}{label.lower()}.html">{label}</a>')
    nav = '<nav aria-label="Main navigation" class="site-nav" id="main-navigation">' + ''.join(links) + '</nav>'
    if 'class="nav-toggle"' not in page:
        nav = ('<button class="nav-toggle" type="button" aria-label="Open navigation" '
               'aria-controls="main-navigation" aria-expanded="false">Menu</button>' + nav)
    page = re.sub(pattern, lambda _: nav, page, count=1, flags=re.S)
    return re.sub(r'(assets/(?:js/app\.js|css/styles\.css))(?:\?[^"\s]*)?(?=")',
                  lambda m: m[1] + '?v=' + ASSET_VERSION, page)
