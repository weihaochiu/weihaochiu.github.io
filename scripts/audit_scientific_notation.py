"""Inventory every site HTML and report notation candidates without changing it."""
from __future__ import annotations

import argparse
import html
import json
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

try:
    from scientific_notation import PROTECTED
except ImportError:
    from scripts.scientific_notation import PROTECTED

ROOT = Path(__file__).resolve().parents[1]
TOKEN = re.compile(r'(?<![A-Za-z0-9_])(?:(?:[A-Z][a-z]?)+\d+(?:\.\d+)?(?:[A-Z][a-z]?(?:\d+(?:\.\d+)?)?)*[+−-]?|(?:[A-Z][a-z]?|OH|TBA)[+−-](?=$|[\s/,.、，。)（）])|(?:cm|mm|m|s)(?:[−-]\d+|\(-?\d+\)|[23]|\^[-−+]?\d+)|Rct|RCT|Jsc|JSC|Voc|VOC|V-OC|R-CT|tau\(eff\)|MAPbI\(3\)|I\(-\)|I\(3\)\(-\)|T\(3\)|TiO 2|Delta V3)')
# Reviewed non-scientific identifiers: never convert their digits or signs.
PRESERVED = re.compile(r'^(?:NR\d+|X[12]|N3|N719|D149|P25|B4Br|D1|AM1(?:\.5G?)?|PP?\d+|MC17|ISOS|A\d+|[BDFH]\d+|Q[1-4]|E3S|GA4|L1|MA2013|PMC\d+|(?:TW|US|CN)\d{5,}[A-Z0-9]*|[IM]\d{6,}[A-Z0-9]*|(?:Y02|H01|H10|B82|C25)[A-Z0-9]*|(?:LLA|LinLi)\d+)$')


class Surface(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.chunks, self.attributes, self.links, self.navigation_links, self.science = [], [], [], [], []
        self.redirect = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'meta' and values.get('http-equiv', '').lower() == 'refresh':
            self.redirect = True
        if tag not in ('area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'):
            self.stack.append((tag, values))
        if tag == 'a' and values.get('href'):
            self.links.append(values['href'])
            if any(t == 'nav' for t, _ in self.stack):
                self.navigation_links.append(values['href'])
        if not any(t in ('head', 'script', 'style') for t, _ in self.stack):
            for key in ('alt', 'aria-label', 'title'):
                if values.get(key):
                    self.attributes.append({'attribute': key, 'text': values[key]})

    def handle_endtag(self, tag):
        for index in range(len(self.stack)-1, -1, -1):
            if self.stack[index][0] == tag:
                self.stack = self.stack[:index]
                break

    def handle_data(self, text):
        if any(t in ('head', 'script', 'style') for t, _ in self.stack):
            return
        scientific = next(((t, a) for t, a in reversed(self.stack) if t in ('sub', 'sup')), None)
        if scientific:
            if 'scientific-' in scientific[1].get('class', ''):
                self.science.append({'tag': scientific[0], 'text': text})
        elif text.strip():
            self.chunks.append(text)


def candidates(chunks):
    output = []
    for chunk in chunks:
        protected = [m.span() for m in PROTECTED.finditer(chunk)]
        for match in TOKEN.finditer(chunk):
            if any(start <= match.start() < end for start, end in protected):
                continue
            token = match[0]
            identifier = re.fullmatch(r'\s*(?:(?:NSTC|MOST)\d+[A-Z0-9-]*|EP\d+[A-Z0-9]*)\s*', chunk)
            material_name = token.rstrip('-−') == 'CF3' and re.search(r'\bCF3[-‐](?:H|mF|oF)\b|\bCF3 series HTMs', chunk)
            scaffold_name = token in ('D-', 'A-') and re.search(r'[AD](?:[-–][AD]){1,}[-–]?\s+(?:and|or)', chunk)
            output.append({'original': token, 'context': chunk[max(0, match.start()-45):match.end()+60].strip(),
                           'status': 'preserved-identifier' if identifier or material_name or scaffold_name or PRESERVED.fullmatch(token.rstrip('-')) else 'review'})
    return output


def site_files(root=ROOT):
    return sorted([*root.glob('*.html'), *(p for name in ('publications', 'news', 'patents') for p in (root / name).rglob('*.html'))])


def inventory(baseline=None):
    sitemap = {urlsplit(node.text or '').path for node in ET.parse(ROOT / 'sitemap.xml').iter() if node.tag.endswith('}loc')}
    generated = json.loads((ROOT / 'data/publications.json').read_text(encoding='utf-8'))
    ids = {'publications/' + re.sub('[^a-z0-9]+', '-', (r.get('id') or r.get('doi') or r['title']).lower()).strip('-') + '.html': r['id'] for r in generated}
    rows, links, nav_links = [], {}, {}
    for path in site_files():
        name = path.relative_to(ROOT).as_posix()
        current = Surface(); current.feed(path.read_text(encoding='utf-8'))
        previous = Surface()
        if baseline and (baseline / name).is_file():
            previous.feed((baseline / name).read_text(encoding='utf-8'))
        url = '/' if name == 'index.html' else '/' + name.removesuffix('index.html') if name.endswith('/index.html') else '/' + name
        for target_list, mapping in [(current.links, links), (current.navigation_links, nav_links)]:
            for target in target_list:
                absolute = urlsplit(urljoin('https://weihaochiu.github.io/' + name, target))
                if absolute.netloc == 'weihaochiu.github.io':
                    mapping.setdefault(unquote(absolute.path), set()).add(name)
        rows.append({'path': name, 'url': url, 'sitemap': url in sitemap, 'publicationId': ids.get(name, ''),
                     'redirect': current.redirect, 'staticScientificNodes': current.science,
                     'previousScientificNodes': previous.science,
                     'notationChanged': current.science != previous.science or current.attributes != previous.attributes,
                     'candidates': candidates(current.chunks), 'attributes': current.attributes})
    # Inventory combines sitemap, every on-site link and all generator-owned files.
    known = {row['url'] for row in rows} | {'/index.html', '/llms.txt'}
    missing = sorted(sitemap - known)
    for row in rows:
        row['discoveredBy'] = ['sitemap'] if row['sitemap'] else []
        if row['url'] in nav_links:
            row['discoveredBy'].append('navigation')
        row['linkedFrom'] = sorted(links.get(row['url'], set()))
        if row['publicationId'] or row['path'].startswith(('news/', 'patents/')):
            row['discoveredBy'].append('generator')
        row['discoveredBy'].append('workspace HTML')
    return {'pages': rows, 'sitemapPathsWithoutFile': missing}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'tmp/scientific-notation-audit')
    args = parser.parse_args()
    result = inventory(args.baseline)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'static-audit.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Scanned {len(result['pages'])} HTML files; {sum(r['notationChanged'] for r in result['pages'])} have changed scientific markup or accessible labels.")
    if result['sitemapPathsWithoutFile']:
        raise SystemExit('Sitemap routes missing files: ' + ', '.join(result['sitemapPathsWithoutFile']))


if __name__ == '__main__':
    main()
