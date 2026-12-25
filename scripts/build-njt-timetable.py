#!/usr/bin/env python3
"""Build docs/njt-timetable.json: NJ Transit's rail timetable in the same
compact form as docs/lirr-timetable.json, for "Other options" on a delayed
NJ Transit train (owner, Nov 24): direct or one-change trips from Penn,
live once the train is on the board (matched by train number).

Stations are NJ Transit's two-letter codes (the live board's STATION_2CHAR),
so a delayed train's stops match exactly. Secaucus's upper and lower levels
are one station ("SE"). Light rail is left out. Each station's name and where
it is ("ll": [lat, lng]) are for Where to (route me, step 4).

The file comes from NJ Transit's developer API with the owner's login, through
the relay's locked /njt-rail-gtfs route (the weekly rebuild proves it's this
repository's workflow with a GitHub-signed token).

    python3 scripts/build-njt-timetable.py rail.zip
"""
import csv, datetime, io, json, sys, zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'njt-timetable.json'
PENN = 'NY'
SAME = {'TS': 'SE'}                 # Secaucus lower level -> Secaucus
LIGHT_RAIL = {'HBLR', 'NLR', 'RVLN'}


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, _ = map(int, t.split(':'))
    return h * 60 + m


# Names as riders know them (NJ Transit's file abbreviates some).
NAME_FIX = {'NA': 'Newark Airport', 'JA': 'Jersey Avenue', 'PJ': 'Princeton Junction', 'TR': 'Trenton',
            'UV': 'Montclair State University', '23': 'Wayne/Route 23', 'UF': 'Ho-Ho-Kus', '17': 'Ramsey Route 17',
            'SE': 'Secaucus Junction', 'NY': 'New York Penn Station', 'ND': 'Newark Broad St', 'NP': 'Newark Penn'}


def title(s):
    import re
    t = ' '.join(w if w in ('NJ', 'NY') else w.capitalize() for w in s.split())
    return re.sub(r'([-/])([a-z])', lambda m: m.group(1) + m.group(2).upper(), t).replace(' St.', ' St')


def fix_nights(doc):
    """Trains after midnight that NJ Transit's file dates a day late.

    A train at 1:22 AM on Saturday is Friday's, at 25:22. The file has the 3805
    (Penn to Trenton, 25:22) that way, on Sunday to Thursday nights but not
    before a holiday, and the 7805, the same train on the other nights, by the
    day it runs: Saturdays, Sundays and holidays. So on Sunday nights both leave
    at 1:22, and on Friday nights and the night into a holiday there's none
    (Dec 25, 2026, 1:22 AM: NJ Transit's live list had the 7805). Where two
    trains of a line leave one station for the same end at the same minute of
    the same night, and moving one of them a day earlier clears every such
    night, it's moved. Returns what it moved.
    """
    day = lambda d, k: (datetime.datetime.strptime(d, '%Y%m%d') + datetime.timedelta(days=k)).strftime('%Y%m%d')
    runs = defaultdict(set)
    for d, v in doc['dates'].items():
        for s in v:
            runs[s].add(d)
    same = defaultdict(list)
    for t in doc['trips']:
        if t[4][1] >= 24 * 60:
            same[(t[0], t[4][0], t[4][-2], t[4][1])].append(t)
    moved = []
    for ts in same.values():
        for a in ts:
            others = [b for b in ts if b is not a and b[2] != a[2]]
            clash = [b for b in others if runs[a[3]] & runs[b[3]]]
            early = {day(d, -1) for d in runs[a[3]]}
            if not clash or any(early & runs[b[3]] for b in others):
                continue
            # (Not both: the other would clear it too, and nothing tells which is wrong.)
            if any(not ({day(d, -1) for d in runs[b[3]]} & runs[a[3]]) for b in clash):
                continue
            name = f"{doc['svc'][a[3]]} a day earlier"
            if name not in doc['svc']:
                doc['svc'].append(name)
            a[3] = doc['svc'].index(name)
            runs[a[3]] = early
            for d in early:
                if d in doc['dates'] and a[3] not in doc['dates'][d]:
                    doc['dates'][d].append(a[3])
            moved.append(a[2])
    return moved


def main(path):
    z = zipfile.ZipFile(path)
    names = set(z.namelist())
    dates = defaultdict(set)
    if 'calendar.txt' in names:
        days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
        for c in rows(z, 'calendar.txt'):
            d = datetime.datetime.strptime(c['start_date'], '%Y%m%d').date()
            end = datetime.datetime.strptime(c['end_date'], '%Y%m%d').date()
            while d <= end:
                if c[days[d.weekday()]] == '1':
                    dates[d.strftime('%Y%m%d')].add(c['service_id'])
                d += datetime.timedelta(days=1)
    for c in rows(z, 'calendar_dates.txt'):
        (dates[c['date']].add if c['exception_type'] == '1' else dates[c['date']].discard)(c['service_id'])
    code = {}
    stop_names = {}
    where = {}
    for s in rows(z, 'stops.txt'):
        c = SAME.get(s['stop_code'], s['stop_code'])
        code[s['stop_id']] = c
        stop_names.setdefault(c, NAME_FIX.get(c) or title(s['stop_name']))
        # (Where it is, for Where to's walks and map: a station's own row over a level's.)
        if s.get('stop_lat') and s.get('stop_lon') and (c not in where or s['stop_code'] == c):
            where[c] = [round(float(s['stop_lat']), 5), round(float(s['stop_lon']), 5)]
    routes = {r['route_id']: r['route_short_name'] for r in rows(z, 'routes.txt')}
    trips = {t['trip_id']: t for t in rows(z, 'trips.txt') if routes.get(t['route_id']) not in LIGHT_RAIL}
    calls = defaultdict(list)
    for st in rows(z, 'stop_times.txt'):
        if st['trip_id'] in trips:
            calls[st['trip_id']].append((int(st['stop_sequence']), code[st['stop_id']], st['departure_time'] or st['arrival_time']))
    stop_ix, svc_ix, out = {}, {}, []
    for tid, cs in calls.items():
        cs.sort()
        t = trips[tid]
        flat = []
        for _, c, tm in cs:
            flat += [stop_ix.setdefault(c, len(stop_ix)), mins(tm)]
        last = cs[-1][1]
        out.append([routes[t['route_id']], NAME_FIX.get(last) or title(t.get('trip_headsign', '')), t.get('trip_short_name', ''), svc_ix.setdefault(t['service_id'], len(svc_ix)), flat])
    out.sort(key=lambda x: x[4][1])
    doc = {'penn': PENN, 'stops': sorted(stop_ix, key=stop_ix.get), 'names': {c: stop_names.get(c, c) for c in stop_ix},
           'll': {c: where[c] for c in stop_ix if c in where},
           'svc': sorted(svc_ix, key=svc_ix.get),
           'dates': {d: sorted(svc_ix[x] for x in v if x in svc_ix) for d, v in sorted(dates.items()) if v & set(svc_ix)},
           'trips': out}
    moved = fix_nights(doc)
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    if moved:
        print('Moved to the night before (fix_nights):', ', '.join(moved))
    from_penn = sum(1 for x in out if stop_ix[PENN] in x[4][0:-2:2])
    print(f'Wrote {OUT} ({OUT.stat().st_size // 1024} KB): {len(out)} trains ({from_penn} leave Penn), {len(doc["dates"])} dates')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
