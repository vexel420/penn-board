#!/usr/bin/env python3
"""Build docs/amtrak-timetable.json: Amtrak's trains for Where to (the
owner's plan, Dec 25: Amtrak in Where to), in the same compact form as
docs/njt-timetable.json.

From Amtrak's own published timetable (GTFS, content.amtrak.com, fetched by
the weekly rebuild). Amtrak's trains only (not the Thruway buses, nor MARC's,
Shore Line East's or VIA Rail's trains in the same file), and only their
stops from Washington to Boston, Albany and Harrisburg (the box below), so
the file stays small and Where to's search sticks to the region.

Each trip may carry a seventh field: its stops where you can't get on (1) or
off (2), as [call index, 1 or 2] (GTFS pickup_type / drop_off_type 1: a
long-distance train between New York and Washington only lets riders off
going south, and on going north), so Where to never boards or leaves a
train there.

    python3 scripts/build-amtrak-timetable.py GTFS.zip
"""
import csv, datetime, io, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'amtrak-timetable.json'
PENN = 'NYP'
# Washington to Boston, Albany and Harrisburg.
BOX = (38.7, 43.0, -77.3, -70.9)

# Names as riders know them (the file's are plain city names for some, and
# "Boston" for three stations).
NAME_FIX = {
    'NYP': 'New York Penn Station', 'NWK': 'Newark Penn Station', 'NRK': 'Newark, DE', 'EWR': 'Newark Airport',
    'BOS': 'Boston South Station', 'BBY': 'Boston Back Bay', 'BON': 'Boston North Station',
    'NHV': 'New Haven Union Station', 'STS': 'New Haven State Street', 'BWI': 'BWI Airport',
    'WAS': 'Washington Union Station', 'BAL': 'Baltimore Penn Station', 'PHL': 'Philadelphia 30th Street',
    'PHN': 'North Philadelphia', 'ALB': 'Albany-Rensselaer', 'WIL': 'Wilmington', 'WOR': 'Worcester Union Station',
    'MID': 'Middletown, PA', 'KIN': 'Kingston, RI', 'MDN': 'Meriden', 'WND': 'Windsor', 'SPG': 'Springfield',
    'RTE': 'Route 128', 'CRT': 'Croton-Harmon', 'YNY': 'Yonkers', 'NRO': 'New Rochelle',
}


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, _ = map(int, t.split(':'))
    return h * 60 + m


def name_of(s):
    if s['stop_id'] in NAME_FIX:
        return NAME_FIX[s['stop_id']]
    n = re.sub(r'\s+Amtrak(\s+Station)?$|\s+Station$', '', s['stop_name'].strip())
    return ' '.join(w if w.isupper() and len(w) <= 3 else w[:1].upper() + w[1:] for w in n.split())


def main(path):
    z = zipfile.ZipFile(path)
    names = set(z.namelist())
    days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    dates = defaultdict(set)
    for c in rows(z, 'calendar.txt'):
        d = datetime.datetime.strptime(c['start_date'], '%Y%m%d').date()
        end = datetime.datetime.strptime(c['end_date'], '%Y%m%d').date()
        while d <= end:
            if c[days[d.weekday()]] == '1':
                dates[d.strftime('%Y%m%d')].add(c['service_id'])
            d += datetime.timedelta(days=1)
    if 'calendar_dates.txt' in names:
        for c in rows(z, 'calendar_dates.txt'):
            (dates[c['date']].add if c['exception_type'] == '1' else dates[c['date']].discard)(c['service_id'])
    agency = {a['agency_id']: a['agency_name'] for a in rows(z, 'agency.txt')}
    routes = {r['route_id']: r['route_long_name'] or r['route_short_name'] for r in rows(z, 'routes.txt')
              if r['route_type'] == '2' and agency.get(r['agency_id']) == 'Amtrak'}
    stops = {}
    for s in rows(z, 'stops.txt'):
        la, lo = float(s['stop_lat']), float(s['stop_lon'])
        if BOX[0] < la < BOX[1] and BOX[2] < lo < BOX[3]:
            stops[s['stop_id']] = {'name': name_of(s), 'll': [round(la, 5), round(lo, 5)]}
    trips = {t['trip_id']: t for t in rows(z, 'trips.txt') if t['route_id'] in routes}
    calls = defaultdict(list)
    for st in rows(z, 'stop_times.txt'):
        if st['trip_id'] in trips and st['stop_id'] in stops:
            rule = (1 if st.get('pickup_type') == '1' else 0) or (2 if st.get('drop_off_type') == '1' else 0)
            calls[st['trip_id']].append((int(st['stop_sequence']), st['stop_id'], st['departure_time'] or st['arrival_time'], st['arrival_time'] or st['departure_time'], rule))
    stop_ix, svc_ix, out = {}, {}, []
    for tid, cs in calls.items():
        cs.sort()
        if len(cs) < 2:
            continue
        t = trips[tid]
        flat, rules = [], []
        for i, (_, c, dep, arr, rule) in enumerate(cs):
            # (Getting off: the arrival; the last stop's is its time. Getting on: the departure.)
            flat += [stop_ix.setdefault(c, len(stop_ix)), mins(arr if i == len(cs) - 1 else dep)]
            if rule:
                rules.append([i, rule])
        head = (t.get('trip_headsign') or '').strip()
        last = cs[-1][1]
        trip = [routes[t['route_id']], name_of({'stop_id': head, 'stop_name': head}) if head else stops[last]['name'],
                t.get('trip_short_name', ''), svc_ix.setdefault(t['service_id'], len(svc_ix)), flat]
        if rules:
            trip += [None, rules]
        out.append(trip)
    out.sort(key=lambda x: x[4][1])
    doc = {'penn': PENN, 'stops': sorted(stop_ix, key=stop_ix.get), 'names': {c: stops[c]['name'] for c in stop_ix},
           'll': {c: stops[c]['ll'] for c in stop_ix},
           'svc': sorted(svc_ix, key=svc_ix.get),
           'dates': {d: sorted(svc_ix[x] for x in v if x in svc_ix) for d, v in sorted(dates.items()) if v & set(svc_ix)},
           'trips': out}
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    from_penn = sum(1 for x in out if stop_ix.get(PENN) in x[4][0:-2:2])
    print(f'Wrote {OUT} ({OUT.stat().st_size // 1024} KB): {len(out)} trains ({from_penn} leave Penn), {len(stop_ix)} stations, {len(doc["dates"])} dates')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
