#!/usr/bin/env python3
"""Build readable links to canonical category pages (no app data)."""
from html import escape, unescape
from pathlib import Path
import re
from generate_sitemap import BASE, HeadInfo

ROOT = Path(__file__).resolve().parents[1]
START, END = '<!-- teams:directory -->', '<!-- /teams:directory -->'

def main():
    cards = []
    for path in sorted((ROOT / 'categorie').glob('*.html')):
        relative = '/' + path.relative_to(ROOT).as_posix()
        if not re.fullmatch(r'/categorie/\d{4}(?:-[a-z0-9]+)?\.html', relative):
            continue
        page = path.read_text(encoding='utf-8')
        head = HeadInfo()
        head.feed(page.split('</head>', 1)[0])
        if head.noindex or head.canonicals != {BASE + relative}:
            continue
        heading = re.search(r'<h1(?:\s[^>]*)?>([^<]+)</h1>', page, re.I)
        if heading is None:
            raise ValueError(f'Titolo categoria mancante: {relative}')
        label = unescape(heading[1]).strip().upper()
        year, _, group = label.partition(' ')
        title = escape(year) + ('<br>' + escape(group) if group else '')
        youth = int(year[:4]) <= 2013
        type_ = 'giovanili' if youth else 'base'
        desc = 'SETTORE GIOVANILE' if youth else 'SCUOLA CALCIO'
        cards.append((label, f'<a class="team-card" href="{relative}" data-team-type="{type_}" '
                     f'data-team-name="{escape(label)}" aria-label="Scopri il gruppo {escape(label)}">'
                     f'<span class="year" aria-hidden="true">{escape(year)}</span>'
                     '<img src="/assets/logo.webp" alt="" width="88" height="125" loading="lazy">'
                     f'<span class="kicker">{desc}</span><span class="name">{title}</span>'
                     '<span class="card-arrow" aria-hidden="true">→</span></a>'))
    if not cards:
        raise ValueError('Nessuna categoria pubblica canonica trovata')
    target = ROOT / 'squadre.html'
    page = target.read_text(encoding='utf-8')
    before, marker, tail = page.partition(START)
    _, end, after = tail.partition(END)
    if not marker or not end:
        raise ValueError('Segnaposto squadre mancante')
    target.write_text(before + marker + '\n' +
                      '\n'.join(card for _, card in sorted(cards)) + '\n' +
                      end + after, encoding='utf-8')
    print(f'{len(cards)} categorie collegate nella pagina Squadre')

if __name__ == '__main__':
    main()
