#!/usr/bin/env python3
"""Build docs/ewr-express.json: Newark Airport Express (Coach USA) departures
from Port Authority Bus Terminal and Grand Central to Newark Airport's terminals, from the Coach
USA timetable file (the owner's NJ Transit developer portal download, "Coach
USA", gtfs.zip). Fare $23.50 one way (newarkairport.com, Nov 2026).

{"days": {"wk": [[minutes at Port Authority, {"A": m, "B": m, "C": m}], ...], "sa": [...], "su": [...]},
 "gct": {the same, minutes at Grand Central},
 "bp": {the same, minutes at Bryant Park},
 "stops": {"days" | "gct" | "bp": {"name", "ll": [lat, lon], "side": the curb Coach USA gives, or ""}},
 "until": "YYYYMMDD"}

Where each pickup is comes from the same file (stops.txt): Coach USA's own
location for the stop it sells, for the map and "Where to board" (owner,
Nov 30). Nothing is guessed: no street is named that the file doesn't name.

The file isn't public, so this is rebuilt by hand when Coach USA's schedule
changes (its file runs to `until`).

    python3 scripts/build-ewr-express.py gtfs.zip
"""
import csv, io, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'ewr-express.json'


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, _ = map(int, t.split(':'))
    return h * 60 + m


def main(path):
    z = zipfile.ZipFile(path)
    agency = {a['agency_id'] for a in rows(z, 'agency.txt') if a['agency_name'] == 'Newark Airport Express'}
    routes = {r['route_id'] for r in rows(z, 'routes.txt') if r['agency_id'] in agency}
    cal = {c['service_id']: c for c in rows(z, 'calendar.txt')}
    trips = {t['trip_id']: t['service_id'] for t in rows(z, 'trips.txt') if t['route_id'] in routes}
    stop_rows = {s['stop_id']: s for s in rows(z, 'stops.txt')}
    stops = {k: v['stop_name'] for k, v in stop_rows.items()}
    calls = defaultdict(list)
    for st in rows(z, 'stop_times.txt'):
        if st['trip_id'] in trips:
            calls[st['trip_id']].append((int(st['stop_sequence']), stops[st['stop_id']], st['departure_time'] or st['arrival_time'], st['stop_id'], st.get('pickup_type', '0')))
    # Departures toward the airport from each pickup: Port Authority ("days",
    # the Penn board) and Grand Central (41 St between Park and Lexington Avs,
    # "gct", the Grand Central board; owner, Nov 25).
    days = {'wk': [], 'sa': [], 'su': []}
    gct = {'wk': [], 'sa': [], 'su': []}
    bp = {'wk': [], 'sa': [], 'su': []}
    where = {}
    until = '0'
    for tid, cs in calls.items():
        cs.sort()
        c = cal.get(trips[tid])
        if not c:
            continue
        for key, stop, out in (('days', 'Port Authority Bus Terminal', days), ('gct', 'Grand Central', gct), ('bp', 'Bryant Park (to EWR)', bp)):
            pa = next((x for x in cs if x[1] == stop and x[4] != '1'), None)
            if not pa:
                continue
            term = {x[1][-1]: mins(x[2]) for x in cs if x[1].startswith('Terminal ') and x[0] > pa[0]}
            if not term:
                continue  # toward the city
            until = max(until, c['end_date'])
            r = stop_rows[pa[3]]
            side = (r.get('platform_code') or '').strip()
            side = re.sub(r'^W(\d+)(?:st|nd|rd|th)\s+Street$', r'W \1 St', side)
            where[key] = {'name': stop.replace(' (to EWR)', ''), 'll': [round(float(r['stop_lat']), 6), round(float(r['stop_lon']), 6)], 'side': side}
            for k, d in (('wk', 'wednesday'), ('sa', 'saturday'), ('su', 'sunday')):
                if c[d] == '1':
                    out[k].append([mins(pa[2]), term])
    for v in [*days.values(), *gct.values(), *bp.values()]:
        v.sort()
    OUT.write_text(json.dumps({'days': days, 'gct': gct, 'bp': bp, 'stops': where, 'until': until}, separators=(',', ':')))
    print('Grand Central: ' + ', '.join(f'{k} {len(v)} trips' for k, v in gct.items()))
    print(f'Wrote {OUT}: ' + ', '.join(f'{k} {len(v)} trips' for k, v in days.items()) + f', until {until}')
    print('weekday first/last:', days['wk'][0], days['wk'][-1])


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
