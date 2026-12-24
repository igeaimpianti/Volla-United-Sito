"""Refresh a single youth league per scheduled run. Keep last verified rounds on outages."""
from datetime import datetime, date
from zoneinfo import ZoneInfo
import json
import re
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from time import sleep

from sync_volla_result import MONTHS, ORIGIN, elements, find, text

# IDs are the club selected in each category's official standings widget.
CLUBS = {'juniores': '1330088', '2010-regionali': '1286271', '2010-provinciali': '1332374',
         '2011-regionali': '1301794', '2012-regionali': '1327504',
         '2012-provinciali': '1333543', '2013-regionali': '1174295'}
ROOT = Path(__file__).resolve().parents[1]
SEASON = '2026-27'

def widget(slug):
    html = (ROOT / ('' if slug == 'juniores' else 'categorie') / (slug + '.html')).read_text()
    return re.search(r'WidgetV2/Risultati/([a-f0-9-]{36})', html)[1]

def download(url):
    sleep(1)
    with urlopen(Request(url, headers={'User-Agent':'Volla United Academy calendar sync'}),timeout=14) as r:
        return r.read().decode('utf-8')

def parse(page, slug, num):
    club = CLUBS[slug]
    if f"currentMatchDay='{num}'" not in page or f'/{SEASON}/Squadra/' not in page:
        raise ValueError('Stagione o giornata non confermata')
    day = ''
    found = []
    for attr, row in elements(page,'tr'):
        classes = attr.get('class','').split()
        if 'date' in classes:
            day = text(row).lower()
        if 'match' not in classes:
            continue
        teams = find(row,'a','team-name')
        own = [i for i,(tag,_) in enumerate(teams) if tag.get('href','').split('?')[0] == f'{ORIGIN}/{SEASON}/Squadra/{club}']
        if not own:
            continue
        if len(teams)!=2 or len(own)!=1:
            raise ValueError('Squadre ambigue')
        states = {tag.get('title','').strip() for tag,_ in find(row,'span','goal')}
        if states != {'Partita da giocare'}:
            if states & {'Squadra ritirata','Risultato a tavolino','Partita terminata','Partita rinviata','Partita annullata','Partita sospesa'}:
                return None
            raise ValueError('Stato non confermato')
        match = re.search(r'\b(\d{1,2})\s+('+'|'.join(MONTHS)+r')\b',day)
        if not match:
            raise ValueError('Data non confermata')
        month = MONTHS.index(match[2])+1
        when = date(int(SEASON[:4])+(month<7), month, int(match[1]))
        hours = [text(v) for _,v in find(row,'span','hour')]
        hour = hours[0] if hours and re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d',hours[0]) else None
        name = re.sub(r'\s+U(?:14|15|16|17|19)$','',text(teams[1-own[0]][1]),flags=re.I)
        if not name or 'riposa' in name.lower():
            return None
        found.append(dict(team=slug.replace('-',' ').upper(),day=when.isoformat(),time=hour,
                          side='away' if own[0] else 'home',opponent=name,round=num,
                          kind=f'Campionato · {num}ª giornata',source='tuttocampo'))
    if len(found)==1:
        return found[0]
    if not found and any(f'/Squadra/{club}?' in v for _,v in find(page,'tr','repose')):
        return None
    raise ValueError('Gara non identificata')

def league(slug, before, today, fetch=download):
    url = f'{ORIGIN}/WidgetV2/Risultati/{widget(slug)}'
    page = fetch(url+'?y='+SEASON)
    cur,total = map(int,re.search(r"currentMatchDay='(\d+)';var matchesNumber='(\d+)'",page).groups())
    if not 1<=cur<=total<=50:
        raise ValueError('Numero giornate non valido')
    rows = {r['round']:r for r in before if r['day']>=today}
    for num in sorted(set(range(cur,total+1))|set(rows)):
        try:
            body = page if num==cur else fetch(f'{url}/{num}?y={SEASON}')
            game = parse(body,slug,num)
        except HTTPError as e:
            if e.code in (403,429):
                raise
            print(slug,num,e)
            continue
        except (ValueError,OSError) as exc:
            print(slug,num,exc)
            continue
        if game and game['day']>=today:
            rows[num]=game
        else:
            rows.pop(num,None)
    return list(rows.values())

def refresh(path, initial=False, fetch=download):
    now = datetime.now(ZoneInfo('Europe/Rome'))
    today = now.date().isoformat()
    if not '2026-07-01'<=today<'2027-07-01':
        return
    data = json.loads(path.read_text())
    old = data.get('youthCalendar',[])
    slugs = list(CLUBS)
    if not initial:
        slugs = [slugs[(now.hour*2+now.minute//30)%len(slugs)]]
    rows = [r for r in old if r['day']>=today]
    for slug in slugs:
        team = slug.replace('-',' ').upper()
        updated = league(slug,[r for r in rows if r['team']==team],today,fetch)
        rows = [r for r in rows if r['team']!=team]+updated
    rows.sort(key=lambda r:(r['day'],r['time'] or '99',r['team']))
    if old!=rows:
        data['youthCalendar']=rows
        path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
