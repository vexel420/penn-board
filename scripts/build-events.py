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

Also the days NJ Transit runs trains to an event-only station (owner, Dec 13:
"Can't we enable MetLife with our weekly schedule checks?"): read from
docs/njt-timetable.json, which the weekly rebuild refreshes. Meadowlands trains
run for concerts too, which the sports schedules above miss. The boards list
MetLife Stadium among All boards only around those days and its games.

Runs daily (GitHub Actions) so a rescheduled game is caught within a day.

    python3 scripts/build-events.py
"""
import datetime, gzip, json, re, sys, urllib.request, zoneinfo
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'events.json'
EXTRA = ROOT / 'docs' / 'events-extra.json'
NJT_TT = ROOT / 'docs' / 'njt-timetable.json'
# NJ Transit stations with trains only for events: station code, venue.
EVENT_TRAINS = {'XU': 'MetLife Stadium'}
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


def event_train_days(today):
    """{venue: [[yyyymmdd, first, last], ...]}, today on: the days NJ Transit's
    timetable has trains at an event-only station, with the first and last
    train there (minutes after midnight; past 1440 runs after midnight)."""
    tt = json.loads(NJT_TT.read_text())
    out = {}
    for code, venue in EVENT_TRAINS.items():
        if code not in tt['stops']:
            continue
        i = tt['stops'].index(code)
        span = {}  # service id: (first, last) at the station
        for t in tt['trips']:
            s = t[4]
            for k in range(0, len(s), 2):
                if s[k] == i:
                    lo, hi = span.get(t[3], (s[k + 1], s[k + 1]))
                    span[t[3]] = (min(lo, s[k + 1]), max(hi, s[k + 1]))
        days = []
        for d, svcs in sorted(tt['dates'].items()):
            got = [span[x] for x in svcs if x in span]
            if d >= today and got:
                days.append([d, min(a for a, _ in got), max(b for _, b in got)])
        if days:
            out[venue] = days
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
    try:
        trains = event_train_days(now.astimezone(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y%m%d'))
    except Exception as e:  # keep the last copy
        print(f'event trains: {e}', file=sys.stderr)
        failed.append('event trains')
        trains = old.get('trains', {})
    if events == old.get('events') and trains == old.get('trains'):
        print('No changes.')
        return
    OUT.write_text(json.dumps({'events': events, 'trains': trains, 'built': now.strftime('%Y-%m-%dT%H:%M:%SZ')}, separators=(',', ':')))
    print(f'Wrote {OUT}: {len(events)} events' + (f' (kept old copy for {failed})' if failed else ''))
    for x in events[:6]:
        print(' ', x['start'], x['venue'], '|', x['title'])
    for v, days in trains.items():
        print(f'  {v}: event trains on {", ".join(d for d, _, _ in days)}')


if __name__ == '__main__':
    main()
