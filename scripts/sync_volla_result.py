"""Archive only confirmed first-team finals from the league round widget."""
import json
import re
import time
from datetime import date, datetime
from html import unescape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

ORIGIN = "https://www.tuttocampo.it"
WIDGET = "94e9e03a-43ad-4573-ab6d-0829547ca206"
CLUB = "1243493"
MONTHS = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split()


def read(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "Volla United Academy results sync"}), timeout=12) as res:
                return res.read().decode("utf-8")
        except HTTPError as exc:
            if exc.code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError, ConnectionError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def attrs(value):
    return {k.lower(): unescape(v) for k, _, v in re.findall(r"""([\w-]+)\s*=\s*(["'])(.*?)\2""", value)}


def elements(body, tag):
    for a, contents in re.findall(fr"<{tag}\b([^>]*)>(.*?)</{tag}>", body, re.I | re.S):
        yield attrs(a), contents


def find(body, tag, *classes):
    return [(a, inner) for a, inner in elements(body, tag) if set(classes).issubset(a.get("class", "").split())]


def text(body):
    return unescape(re.sub("<[^>]+>", "", body)).strip()


def final_for(page, game, planned, season, side):
    day_label = ""
    found = []
    for a, row in elements(page, "tr"):
        classes = a.get("class", "").split()
        if "date" in classes:
            day_label = text(row).lower()
        if "match" not in classes:
            continue
        def links(s):
            return [link.get("href", "") for _, cell in find(row, "td", "team", s)
                    for link, _ in find(cell, "a", "team-name")]
        sides = [s for s in ("home", "away") if any(
            re.fullmatch(fr"{ORIGIN}/{season}/Squadra/{CLUB}(?:[?#].*)?", url) for url in links(s))]
        if sides:
            found.append((sides, day_label, row))
    if len(found) != 1 or found[0][0] != [side]:
        return None
    _, label, row = found[0]
    detail = [link.get("href", "") for _, cell in find(row, "td", "details")
              for link, _ in find(cell, "a", "info")]
    if len(detail) != 1 or not re.fullmatch(
            fr"{ORIGIN}/{season}/Partita/{game['round']}\.\d+_CP\.P\.B(?:[?#].*)?", detail[0]):
        return None
    goals = []
    for s in ("home", "away"):
        scores = [item for _, cell in find(row, "td", "team", s) for item in find(cell, "span", "goal")]
        if len(scores) != 1:
            return None
        a, raw = scores[0]
        if a.get("title", "").strip().lower() != "partita terminata" or not re.fullmatch(r"[0-9]{1,2}", text(raw)):
            return None
        goals.append(int(text(raw)))
    day = re.search(r"\b(\d{1,2})\s+(" + "|".join(MONTHS) + r")\b", label)
    hours = [text(inner) for a, inner in find(row, "span", "hour")]
    if not day or len(hours) != 1 or not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", hours[0]):
        raise ValueError("Finale senza data e orario validi")
    month = MONTHS.index(day[2]) + 1
    actual = date(int(season[:4]) + (month < 7), month, int(day[1]))
    if abs((actual - planned).days) > 2:
        raise ValueError("Data del finale incompatibile con il calendario")
    return dict(date=actual.isoformat(), dateLabel=actual.strftime("%d/%m/%Y"),
                time=hours[0], score=f"{goals[0]} - {goals[1]}")


def sync(path, today=None, fetch=read):
    today = today or datetime.now(ZoneInfo("Europe/Rome")).date()
    data = json.loads(path.read_text())
    fixtures = []
    for game in data["firstTeam"]["fullCalendar"]:
        sides = [s for s in ("home", "away")
                 if re.sub("[^A-Z0-9]", "", game[s + "Team"].upper()) in ("VOLLAUNITED", "VOLLAUNITED2024")]
        if len(sides) != 1:
            continue
        planned = date.fromisoformat(game["date"])
        if not 0 <= (today - planned).days <= 10 or type(game.get("round")) is not int:
            continue
        year = planned.year - (planned.month < 7)
        fixtures.append((f"{year}-{(year+1)%100:02d}", planned, sides[0], game))
    changed = False
    for season, planned, side, game in fixtures:
        if sum(s == season and g["round"] == game["round"] for s, _, _, g in fixtures) != 1:
            raise ValueError("Più gare Volla nella stessa giornata")
        if game.get("score") not in (None, "", "-", "—"):
            continue
        url = f"{ORIGIN}/WidgetV2/Risultati/{WIDGET}/{game['round']}?y={season}"
        update = final_for(fetch(url), game, planned, season, side)
        if update and date.fromisoformat(update["date"]) <= today:
            game.update(update)
            changed = True
    if changed:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return changed


if __name__ == "__main__":
    try:
        sync(Path("site-data.json"))
    except (OSError, ValueError) as exc:
        print(f"::warning::Prima squadra invariata: {exc}")
    # Keep a widget outage independent of the first team update.
    try:
        from youth_calendar import refresh
        refresh(Path("site-data.json"))
    except Exception as error:
        print(f"::warning::Calendario giovanile invariato: {error}")
