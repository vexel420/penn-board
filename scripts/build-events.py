#!/usr/bin/env python3
"""Build docs/events.json: big events that crowd the stations (owner, Nov 25:
"event warnings is a good idea, we should incorporate that now").

  - Rangers home games at Madison Square Garden (right above Penn) and
    Islanders home games at UBS Arena (LIRR to Elmont-UBS Arena), from the
    NHL's own published schedule (api-web.nhle.com).
  - Anything the owner lists in docs/events-extra.json (concerts, the Knicks,
    MetLife Stadium, parades): [{"venue": "...", "title": "...", "start":
    "2026-12-05T19:30:00-05:00", "kind": "show"}]. Times with their UTC offset.

  - Games from the same public sources the owner's Diamond Weather site reads
    (owner, Dec 4: "can we use that until I get a Ticketmaster key"): the
    MLB's own schedule (statsapi.mlb.com) for the Mets at Citi Field and the
    Yankees at Yankee Stadium, and ESPN's public schedules
    (site.api.espn.com; unofficial, no key) for the Knicks and St. John's at
    Madison Square Garden, the Nets and Liberty at Barclays Center, and the
    Giants and Jets at MetLife Stadium. Only games at those venues.

Concerts and shows still need Ticketmaster through the relay (/events) once
its key is set; the NBA blocks automated access to its own files.

Runs daily (GitHub Actions) so a rescheduled game is caught within a day.

    python3 scripts/build-events.py
"""
import datetime, gzip, json, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'events.json'
EXTRA = ROOT / 'docs' / 'events-extra.json'
TEAMS = [('NYR', 'Madison Square Garden'), ('NYI', 'UBS Arena'), ('NJD', 'Prudential Center')]
# (MLB team id, its ballpark, the MLB's sport id: 1 the majors, 13 High-A)
MLB = [(121, 'Citi Field', 1), (147, 'Yankee Stadium', 1), (453, 'Maimonides Park', 13)]
# (ESPN league path, team, kind, venues counted)
ESPN = [('basketball/nba', 'ny', 'basketball', {'Madison Square Garden'}),
        ('basketball/nba', 'bkn', 'basketball', {'Barclays Center'}),
        ('basketball/wnba', 'ny', 'basketball', {'Barclays Center'}),
        ('basketball/mens-college-basketball', '2599', 'basketball', {'Madison Square Garden'}),
        ('football/nfl', 'nyg', 'football', {'MetLife Stadium'}),
        ('football/nfl', 'nyj', 'football', {'MetLife Stadium'}),
        # (Dec 8, the venue boards: soccer, the Devils' building's college games)
        ('soccer/usa.1', '17606', 'soccer', {'Yankee Stadium', 'Citi Field'}),
        ('soccer/usa.1', '190', 'soccer', {'Sports Illustrated Stadium', 'Red Bull Arena'}),
        ('soccer/usa.nwsl', '15364', 'soccer', {'Sports Illustrated Stadium', 'Red Bull Arena'}),
        ('basketball/mens-college-basketball', '2550', 'basketball', {'Prudential Center'})]


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'penn-board events builder (github.com/vexel420/penn-board)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
        return json.loads(gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b)


def iso(t):
    return datetime.datetime.fromisoformat(t.replace('Z', '+00:00')).astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def mlb_games(now):
    out = []
    a, z = now.date(), (now + datetime.timedelta(days=21)).date()
    for team, park, sport in MLB:
        d = get(f'https://statsapi.mlb.com/api/v1/schedule?sportId={sport}&teamId={team}&startDate={a}&endDate={z}')
        for day in d.get('dates', []):
            for g in day.get('games', []):
                if g.get('venue', {}).get('name') != park or re.search(r'postpon|cancel|suspend', g.get('status', {}).get('detailedState', ''), re.I):
                    continue
                t = g['teams']
                out.append({'id': f'mlb-{g["gamePk"]}', 'team': str(team), 'kind': 'baseball', 'venue': park, 'start': iso(g['gameDate']),
                            'title': f'{t["home"]["team"]["name"]} vs. {t["away"]["team"]["name"]}'})
    return out


def espn_games(now):
    out = []
    for league, team, kind, venues in ESPN:
        for st in (2, 3):  # regular season, postseason
            try:
                d = get(f'https://site.api.espn.com/apis/site/v2/sports/{league}/teams/{team}/schedule?seasontype={st}')
            except Exception as e:
                if st == 2:
                    raise
                continue
            for e in d.get('events', []):
                c = (e.get('competitions') or [{}])[0]
                venue = (c.get('venue') or {}).get('fullName', '')
                state = ((c.get('status') or {}).get('type') or {}).get('name', '')
                if venue not in venues or c.get('timeValid') is False or re.search('POSTPONED|CANCELED|SUSPENDED', state):
                    continue
                if iso(e['date']) < (now - datetime.timedelta(hours=8)).strftime('%Y-%m-%dT%H:%M:%SZ'):
                    continue
                teams = {x.get('homeAway'): x['team'].get('displayName', '') for x in c.get('competitors', [])}
                title = f'{teams["home"]} vs. {teams["away"]}' if teams.get('home') and teams.get('away') else e.get('name', '')
                out.append({'id': f'espn-{e["id"]}', 'team': team, 'kind': kind, 'venue': venue, 'start': iso(e['date']), 'title': title})
    return out


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    old = json.loads(OUT.read_text()) if OUT.exists() else {'events': []}
    events, failed = [], []
    for team, venue in TEAMS:
        try:
            d = get(f'https://api-web.nhle.com/v1/club-schedule-season/{team}/now')
        except Exception as e:  # keep last week's copy of this team
            print(f'{team}: {e}', file=sys.stderr)
            failed.append(team)
            events += [x for x in old['events'] if x.get('team') == team]
            continue
        name = lambda x: ' '.join(v['default'] for v in (x.get('placeName'), x.get('commonName')) if v)
        for g in d.get('games', []):
            if g['homeTeam']['abbrev'] != team or g.get('gameScheduleState', 'OK') != 'OK':
                continue
            start = datetime.datetime.fromisoformat(g['startTimeUTC'].replace('Z', '+00:00'))
            if start < now - datetime.timedelta(hours=8):
                continue
            events.append({'id': f'nhl-{g["id"]}', 'team': team, 'kind': 'hockey',
                           'venue': (g.get('venue') or {}).get('default', venue), 'start': g['startTimeUTC'],
                           'title': f'{name(g["homeTeam"]) or team} vs. {name(g["awayTeam"]) or g["awayTeam"]["abbrev"]}'})
    # Baseball, basketball and football: keep the last copy of a source that fails.
    for src, fn in (('mlb', mlb_games), ('espn', espn_games)):
        try:
            events += fn(now)
        except Exception as e:
            print(f'{src}: {e}', file=sys.stderr)
            failed.append(src)
            events += [x for x in old['events'] if x.get('id', '').startswith(src + '-')]
    # One game listed once (a game on two teams' schedules).
    seen = set()
    events = [x for x in events if not (x['id'] in seen or seen.add(x['id']))]
    if EXTRA.exists():
        for i, x in enumerate(json.loads(EXTRA.read_text())):
            start = datetime.datetime.fromisoformat(x['start'])
            if start >= now - datetime.timedelta(hours=8):
                events.append({'id': f'extra-{i}', 'kind': x.get('kind', 'show'), 'venue': x['venue'], 'title': x['title'],
                               'start': start.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')})
    events.sort(key=lambda x: x['start'])
    if events == old.get('events'):
        print('No changes.')
        return
    OUT.write_text(json.dumps({'events': events, 'built': now.strftime('%Y-%m-%dT%H:%M:%SZ')}, separators=(',', ':')))
    print(f'Wrote {OUT}: {len(events)} events' + (f' (kept old copy for {failed})' if failed else ''))
    for x in events[:6]:
        print(' ', x['start'], x['venue'], '|', x['title'])


if __name__ == '__main__':
    main()
