"""Render reviewed scientific expressions without changing bibliographic text.

Only text and sub/sup leaves are accepted. This module never parses source HTML.
The browser reads the same reviewed rules from its generated JSON block.
"""
from __future__ import annotations

import html
import json
import re
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUB = dict(zip('0123456789+-=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ'))
SUP = dict(zip('0123456789+-=()in', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿ'))
SUB['−'] = '₋'
SUP['−'] = '⁻'
INVERSE_SUB = {v: k for k, v in SUB.items()}
INVERSE_SUP = {v: k for k, v in SUP.items()}
INVERSE_SUB['₋'] = INVERSE_SUP['⁻'] = '−'
PROTECTED = re.compile(r'https?://[^\s<>"\']+|\b10\.\d{4,9}/[^\s<>"\']+|\b(?:PMC\d+|PMID\s*:?\s*\d+)\b|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|[^\s<>"\']+\.(?:html?|json|xml|pdf|docx?|xlsx?|png|jpe?g|webp|svg|js|css|zip)\b|<[^>]*>', re.I)


def validate_rule(rule):
    if not isinstance(rule, dict) or not isinstance(rule.get('text'), str) or not rule['text']:
        raise ValueError('Scientific expression requires nonempty text')
    nodes = rule.get('nodes')
    if not isinstance(nodes, list) or not nodes:
        raise ValueError('Scientific expression requires text/sub/sup nodes')
    for node in nodes:
        if isinstance(node, str):
            continue
        if (not isinstance(node, dict) or len(node) != 1 or
                next(iter(node)) not in ('sub', 'sup') or
                not isinstance(next(iter(node.values())), str)):
            raise ValueError('Only text and sub/sup leaves are allowed')
    return rule


@lru_cache(maxsize=1)
def registry():
    data = json.loads((ROOT / 'data/scientific_notation.json').read_text(encoding='utf-8'))
    for rule in data['expressions']:
        validate_rule(rule)
    for rules in data.get('records', {}).values():
        for rule in rules:
            validate_rule(rule)
    return data


def rules_for(record=None):
    local = (record or {}).get('scientificNotation', {}).get('expressions', []) if isinstance(record, dict) else []
    rules = {r['text']: validate_rule(r) for r in registry()['expressions']}
    key = str((record or {}).get('doi') or (record or {}).get('id') or '').lower() if isinstance(record, dict) else ''
    rules.update({r['text']: validate_rule(r) for r in registry().get('records', {}).get(key, [])})
    rules.update({r['text']: validate_rule(r) for r in local})
    return rules


def _text_parts(value, rules):
    pattern = re.compile('|'.join(re.escape(k) for k in sorted(rules, key=lambda x: (-len(x), x))) + '|[' + ''.join(INVERSE_SUB) + ']+|[' + ''.join(INVERSE_SUP) + ']+')
    offset = 0
    for match in pattern.finditer(value):
        text = match[0]
        if text in rules:
            # ASCII identifiers stay intact; Chinese prose may adjoin a formula.
            before = value[match.start()-1:match.start()] if match.start() else ''
            after = value[match.end():match.end()+1]
            if (before and re.match(r'[A-Za-z0-9_]', before)) or (after and re.match(r'[A-Za-z0-9_]', after)):
                continue
            if after in ('+', '−') or re.match(r'-(?:$|[\s/,.])', value[match.end():]):
                continue
            if re.match(r'[-−][xyznδ](?:$|[^a-z])', value[match.end():]):
                # A reviewed parent formula does not establish an unknown
                # variable-composition suffix (e.g. MAPbI3−xClx).
                continue
            nodes = rules[text]['nodes']
        elif text[0] in INVERSE_SUB:
            nodes = [{'sub': ''.join(INVERSE_SUB[c] for c in text)}]
        else:
            nodes = [{'sup': ''.join(INVERSE_SUP[c] for c in text)}]
        if match.start() > offset:
            yield value[offset:match.start()]
        yield from nodes
        offset = match.end()
    if offset < len(value):
        yield value[offset:]


def parts(value, record=None):
    value = str(value or '')
    rules = rules_for(record)
    offset = 0
    for match in PROTECTED.finditer(value):
        yield from _text_parts(value[offset:match.start()], rules)
        yield match[0]
        offset = match.end()
    yield from _text_parts(value[offset:], rules)


def scientific_html(value, record=None):
    output = []
    for node in parts(value, record):
        if isinstance(node, str):
            output.append(html.escape(node, quote=True))
        else:
            kind, text = next(iter(node.items()))
            output.append(f'<{kind} class="scientific-{kind}">{html.escape(text, quote=True)}</{kind}>')
    return ''.join(output)


def scientific_text(value, record=None):
    """Unicode for alt, SVG/canvas labels and other text-only display surfaces."""
    output = []
    for node in parts(value, record):
        if isinstance(node, str):
            output.append(node)
        else:
            kind, text = next(iter(node.items()))
            alphabet = SUB if kind == 'sub' else SUP
            # Some indices (ct, OC) have no complete Unicode alphabet.
            output.append(''.join(alphabet[c] for c in text) if all(c in alphabet for c in text) else text)
    return ''.join(output)


def update_browser_registry():
    path = ROOT / 'assets/js/scientific-notation.js'
    source = path.read_text(encoding='utf-8')
    data = json.dumps({k: registry().get(k, {} if k == 'records' else []) for k in ('expressions', 'records')}, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    source = re.sub(r'(/\* SCIENTIFIC_RULES_START \*/).*?(/\* SCIENTIFIC_RULES_END \*/)',
                    lambda m: m[1] + data + m[2], source, flags=re.S)
    path.write_text(source, encoding='utf-8')
