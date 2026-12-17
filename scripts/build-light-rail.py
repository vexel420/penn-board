#!/usr/bin/env python3
"""NJ Transit light rail times (owner, Dec 12: "resolve data issues if
possible"): the Hudson-Bergen Light Rail from Hoboken Terminal and the Newark
Light Rail from Newark Penn, for the Hoboken and Newark Penn boards.

NJ Transit publishes no live light rail data (checked Dec 17, HANDOFF.md: its
GTFS-realtime lists the trips with no times); its schedules are in
its bus timetable (GTFS, developer portal: GTFSG2/getGTFS), routes HBLR and NLR.
The relay downloads that file with the owner's login (/njt-bus-gtfs, locked to
this repository's workflows), and .github/workflows/light-rail.yml runs this
daily: NJ Transit replaces the file every week or two, only a few days ahead.

    python3 scripts/build-light-rail.py bus.zip

Writes docs/lightrail-data.json:

  { "source", "from", "to",                    (dates the file covers, YYYYMMDD)
    "stations": { "<hub id>": {
        "route": "HBLR", "name": "Hudson-Bergen Light Rail", "at": "Hoboken Terminal",
        "dests": ["8th Street", ...],          (where each train ends)
        "svc": [[[mins, dest], ...], ...],     (departures by service pattern;
                                                mins after the service day's
                                                midnight, 1440+ after midnight)
        "dates": {"YYYYMMDD": [svc, ...]} } } }

A date not in "dates" has no timetable: the board then shows no times rather
than guess. Destinations are NJ Transit's own stop names for the last stop,
with "LIGHT RAIL STATION" dropped and set in ordinary capitals.
"""
import csv, datetime, io, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'lightrail-data.json'
# Hub id: (route, the line's name, where on the board, the station's stop names)
STATIONS = {
    'hb': ('HBLR', 'Hudson-Bergen Light Rail', 'Hoboken Terminal', ['HOBOKEN TERMINAL LIGHT RAIL STATION']),
    # Newark Penn has two stops in the file at the same platform address: the
    # one trains arrive at and the one they leave from. A train's last call at
    # either is its departure, unless it ends there.
    'np': ('NLR', 'Newark Light Rail', 'Newark Penn Station', ['PENN STATION LIGHT RAIL DEPARTURE', 'PENN STATION LIGHT RAIL ARRIVAL']),
}
NAME_FIX = {'MLK DRIVE': 'MLK Drive', 'NJPAC/CENTRE STREET': 'NJPAC/Center Street', 'LIBERTY STATE PARK-RIDE': 'Liberty State Park'}


def nice(stop_name):
    """'8TH STREET LIGHT RAIL STATION' -> '8th Street'."""
    s = re.sub(r'\s+(LIGHT RAIL|HBLR)\s+(STATION|STA)\b.*$', '', stop_name.strip(), flags=re.I)
    s = re.sub(r'\s+LIGHT RAIL\s+(ARRIVAL|DEPARTURE)$', '', s, flags=re.I)
    if s.upper() in NAME_FIX:
        return NAME_FIX[s.upper()]
    return ' '.join(w[:1].upper() + w[1:].lower() if w[:1].isalpha() else w.lower() for w in s.split())


def mins(hms):
    h, m, *_ = (int(x) for x in hms.split(':'))
    return h * 60 + m


def main(path):
    z = zipfile.ZipFile(path)
    rd = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
    routes = {r for r, *_ in STATIONS.values()}
    stop_name = {s['stop_id']: s['stop_name'] for s in rd('stops.txt')}
    trips = {t['trip_id']: t for t in rd('trips.txt') if t['route_id'] in routes}
    calls = defaultdict(list)
    for x in rd('stop_times.txt'):
        if x['trip_id'] in trips:
            calls[x['trip_id']].append((int(x['stop_sequence']), x['stop_id'], x['departure_time'] or x['arrival_time'], x.get('pickup_type') or '0'))

    # Which service ids run on which dates (calendar.txt, then calendar_dates.txt).
    on = defaultdict(set)
    days = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
    if 'calendar.txt' in z.namelist():
        for c in rd('calendar.txt'):
            d = datetime.date(int(c['start_date'][:4]), int(c['start_date'][4:6]), int(c['start_date'][6:]))
            end = datetime.date(int(c['end_date'][:4]), int(c['end_date'][4:6]), int(c['end_date'][6:]))
            while d <= end:
                if c[days[d.weekday()]] == '1':
                    on[d.strftime('%Y%m%d')].add(c['service_id'])
                d += datetime.timedelta(days=1)
    if 'calendar_dates.txt' in z.namelist():
        for c in rd('calendar_dates.txt'):
            (on[c['date']].add if c['exception_type'] == '1' else on[c['date']].discard)(c['service_id'])

    out = {'source': 'NJ Transit bus timetable (GTFS), routes HBLR and NLR', 'stations': {}}
    all_dates = set()
    for hub, (route, line, at, names) in STATIONS.items():
        here = {sid for sid, n in stop_name.items() if n.strip().upper() in names}
        if not here:
            raise SystemExit(f'{hub}: none of {names} in stops.txt')
        by_svc = defaultdict(list)
        dests = []
        for tid, cs in calls.items():
            t = trips[tid]
            if t['route_id'] != route:
                continue
            cs.sort()
            idx = [i for i, c in enumerate(cs) if c[1] in here]
            if not idx or idx[-1] == len(cs) - 1 or cs[idx[-1]][3] == '1':
                continue  # doesn't call here, ends here, or no boarding here
            to = nice(stop_name[cs[-1][1]])
            if to not in dests:
                dests.append(to)
            by_svc[t['service_id']].append((mins(cs[idx[-1]][2]), dests.index(to)))
        # One list per distinct set of departures (Saturday and Sunday are often the same).
        svc, slot = [], {}
        for s in sorted(by_svc):
            deps = sorted(set(by_svc[s]))
            key = json.dumps(deps)
            if key not in slot:
                slot[key] = len(svc)
                svc.append(deps)
            slot[s] = slot[key]
        st = {'route': route, 'name': line, 'at': at, 'dests': dests, 'svc': svc, 'dates': {}}
        for date in sorted(on):
            ix = sorted({slot[s] for s in on[date] if s in by_svc})
            if ix:
                st['dates'][date] = ix
                all_dates.add(date)
        if not st['dates']:
            raise SystemExit(f'{hub}: no dates with light rail service')
        out['stations'][hub] = st
        print(f'{hub}: {sum(len(x) for x in svc)} departures in {len(svc)} service patterns, '
              f'{min(st["dates"])}-{max(st["dates"])}, to {", ".join(dests)}')
    out['from'], out['to'] = min(all_dates), max(all_dates)
    OUT.write_text(json.dumps(out, separators=(',', ':')) + '\n')
    print(f'{OUT.name}: {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
