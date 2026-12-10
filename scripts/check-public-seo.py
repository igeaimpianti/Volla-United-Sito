#!/usr/bin/env python3
"""Check that each public sitemap URL has one canonical and real HTML links."""
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET
from generate_sitemap import BASE, HeadInfo, SKIP_DIRS, SKIP_NAMES, public_url_path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = {'news-admin.html', 'gruppo.html', 'scheda.html'}

class Page(HeadInfo):
    def __init__(self):
        super().__init__()
        self.links = []
        self.canonical_count = 0

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        values = dict(attrs)
        if self.in_head and tag == 'link' and 'canonical' in (values.get('rel') or '').lower().split():
            self.canonical_count += 1
        if tag == 'a' and (href := values.get('href')):
            self.links.append(href)

def read_page(path):
    parsed = Page()
    parsed.feed(path.read_text(encoding='utf-8'))
    return parsed

def main():
    xml = ET.parse(ROOT / 'sitemap.xml')
    sitemap = [tag.text for tag in xml.findall('.//{*}url/{*}loc')]
    urls = set(sitemap)
    home = BASE + '/'
    errors = [f'URL ripetuto: {item}' for item, count in Counter(sitemap).items() if count > 1]
    if home not in urls:
        errors.append('Home assente dalla sitemap')
    for rel in PRIVATE:
        if BASE + '/' + rel in urls or not read_page(ROOT / rel).noindex:
            errors.append(f'Pagina riservata o legacy non esclusa: {rel}')
    documents = {}
    for url in urls:
        parts = urlsplit(url)
        relative = unquote(parts.path).lstrip('/')
        path = ROOT / (relative + 'index.html' if parts.path.endswith('/') else relative)
        if (parts.scheme, parts.netloc) != ('https', urlsplit(BASE).netloc) or parts.query or parts.fragment or not path.is_file():
            errors.append(f'URL non canonico o senza pagina: {url}')
            continue
        page = documents[url] = read_page(path)
        if page.noindex or page.canonical_count != 1 or page.canonicals != {url.rstrip('/')}:
            errors.append(f'Direttive di indicizzazione incoerenti: {url}')
    for path in ROOT.rglob('*.html'):
        rel = path.relative_to(ROOT)
        if path.name in SKIP_NAMES or any(p.startswith('.') or p in SKIP_DIRS for p in rel.parts[:-1]):
            continue
        url = BASE + public_url_path(rel, path.read_text(encoding='utf-8'))
        if url not in urls:
            page = read_page(path)
            if not page.noindex and (not page.canonicals or not page.canonicals <= {u.rstrip('/') for u in urls}):
                errors.append(f'Pagina pubblica assente dalla sitemap: {rel}')
    seen, pending = set(), [home]
    while pending:
        url = pending.pop()
        if url in seen or url not in documents:
            continue
        seen.add(url)
        for link in documents[url].links:
            dst = urlsplit(urljoin(url, link))
            if not dst.query:
                pending.append(dst.scheme + '://' + dst.netloc + dst.path)
    errors.extend(f'Nessun percorso di link HTML dalla home: {url}' for url in sorted(urls - seen))
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'{len(seen)} URL pubblici raggiungibili dalla home, con canonica univoca e senza noindex.')

if __name__ == '__main__':
    main()
