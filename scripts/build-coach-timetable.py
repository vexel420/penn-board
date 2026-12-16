#!/usr/bin/env python3
"""Build docs/coach-timetable.json: the commuter bus companies' timetables in
the railroads' compact form (docs/njt-timetable.json), for Where to (owner,
Dec 16: "Ideally we want to incorporate any options we have in the where to.
For example sloatsburg would make sense to include coach USA").

Inputs are the companies' own timetable files (GTFS), the same the Port
Authority board's scheduled departures use (scripts/build-pabt-departures.py):

    coachusa=megabus-us.zip   Coach USA (data.trilliumtransit.com/gtfs/megabus-us):
                              ShortLine, Rockland Coaches, Suburban Transit,
                              Community Coach, Orange Westchester Link
    academy=Academy_bus_data.zip, lakeland=LakelandBusLines_bus_data.zip,
    transbridge=Trans-Bridge_bus_data.zip   (njtransit.com, developer resources)

Only trips with a stop in the New York area (AREA) are kept, and of them only
their stops in the wider region (REGION); stops of one name within MERGE_M of
each other are one stop (Port Authority's gates). Each trip keeps its company
("co", an index into "cos"). A stop's code is a short base-36 number.
Dates: the next DAYS days. No fares: the files don't give them.

    python3 scripts/build-coach-timetable.py coachusa=... academy=... lakeland=... transbridge=...

NJ Transit's buses and light rail (owner, Dec 16: "So yes incorporate the 62"):
its bus timetable file (which holds the light rail too) comes only through
the relay in GitHub Actions (.github/workflows/light-rail.yml), so the same
script makes docs/njbus-timetable.json there:

    python3 scripts/build-coach-timetable.py --out docs/njbus-timetable.json --patterns njt=njt-bus.zip

Of NJ Transit's, only the trips that stop at one of its hubs (NJT_HUBS, within
HUB_M) or run on its light rail lines are kept: the whole system is too big
for a phone. Its buses are boarded in Where to only at those hubs and the
light rail's stations ("board"), or where the trip starts. With --patterns, the
stops and minutes many trips share are written once ("pats"): about 40,000
trips are some 18 MB written out whole, about 5 MB this way.
"""
import csv, datetime, io, json, math, re, sys, zipfile
from collections import defaultdict
from pathlib import Path
from zoneinfo import ZoneInfo

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'coach-timetable.json'
AREA = (40.49, 41.0, -74.3, -73.68)      # lat min/max, lng min/max: New York City and its edge
REGION = (39.9, 42.3, -75.7, -73.3)
MERGE_M = 300
DAYS = 60
NY = ZoneInfo('America/New_York')
# Coach USA's file covers the whole country: its New York area companies.
COACH_USA = {'ShortLine Hudson': 'ShortLine', 'Suburban Transit': 'Suburban Transit', 'Community Coach': 'Community Coach',
             'Rockland Coaches': 'Rockland Coaches', 'Orange Westchester Link': 'Orange Westchester Link'}
NAMES = {'academy': 'Academy', 'lakeland': 'Lakeland', 'transbridge': 'Trans-Bridge Lines', 'nycferry': 'NYC Ferry', 'nyw': 'NY Waterway'}
LONG_NAMES = {'coachusa', 'nycferry', 'nyw'}  # (their route's name is its long name)
BOATS = {'nycferry', 'nyw'}  # (their files' boats only: not their shuttle buses)
NJT_LINES = {'HBLR': 'Hudson-Bergen Light Rail', 'NLR': 'Newark Light Rail'}
NJT_SKIP = {'RVLN'}  # the River Line, Camden to Trenton
HUB_M = 400
# The ferries the same way (docs/boat-timetable.json, the weekly rebuild's ferry step):
#     python3 scripts/build-coach-timetable.py --out docs/boat-timetable.json nycferry=nycferry.zip nyw=nywaterway.zip
NJT_HUBS = [  # where riders change: the terminals and the stations by them
    (40.7568, -73.9919),   # Port Authority Bus Terminal
    (40.8490, -73.9389),   # George Washington Bridge Bus Station
    (40.7347, -74.1644),   # Newark Penn Station
    (40.7475, -74.1717),   # Newark Broad St
    (40.6895, -74.1745),   # Newark Airport (its terminals' bus stops)
    (40.7350, -74.0275),   # Hoboken Terminal
    (40.7327, -74.0629),   # Journal Square
    (40.7612, -74.0758),   # Secaucus Junction
    (40.7163, -74.0331),   # Exchange Place
    (40.7765, -74.0107),   # Port Imperial
    (40.7400, -74.1560),   # Harrison
]


def rows(z, name):
    if name not in z.namelist():
        return
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, _ = map(int, t.split(':'))
    return h * 60 + m


def dist(a, b):
    k = math.cos(math.radians(a[0]))
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * k)


def inside(p, box):
    return box[0] <= p[0] <= box[1] and box[2] <= p[1] <= box[3]


def tidy(s):
    """A stop's name as riders read it: no shouting, "Port Authority Bus Terminal" whole."""
    s = re.sub(r'\s*\(gate [^)]*\)', '', re.sub(r'\s+', ' ', s), flags=re.I).strip()  # Port Authority's gates: one stop
    if s.isupper():
        s = ' '.join(w if len(w) <= 2 and w in ('NJ', 'NY', 'US', 'PA') else w.capitalize() for w in s.split())
    s = s.rstrip('#').strip()  # (NJ Transit's "Harrison Ave At 6th St#")
    s = re.sub(r'\((\w)', lambda m: '(' + m.group(1).upper(), s)  # "(raymond Blvd Side)"
    s = re.sub(r'\bUs-(\d)', r'US-\1', s)
    return s.replace(' St.', ' St')


EWR = (40.6895, -74.1745)


def place(name, p):
    """A stop's name with its place where it says too little: Newark Airport's "Terminal A"."""
    if re.fullmatch(r'Terminal [A-Z]', name) and dist(p, EWR) <= 2500:
        return 'Newark Airport ' + name
    return name


def main(args):
    global OUT
    if args and args[0] == '--out':
        OUT = Path(args[1]).resolve()
        args = args[2:]
    patterns = bool(args and args[0] == '--patterns')
    if patterns:
        args = args[1:]
    board = set()  # (NJ Transit: the stops its buses are boarded at in Where to)
    today = datetime.datetime.now(NY).date()
    horizon = {(today + datetime.timedelta(days=k)).strftime('%Y%m%d') for k in range(-1, DAYS)}
    cos, stops, stop_names, svc_ix, out = [], [], [], {}, []
    dates = defaultdict(set)
    report = {}

    by_name = defaultdict(list)

    def stop_of(name, p):
        for i in by_name[name]:
            if dist(p, stops[i]) <= MERGE_M:
                return i
        stops.append(p)
        stop_names.append(name)
        by_name[name].append(len(stops) - 1)
        return len(stops) - 1

    for arg in args:
        key, path = arg.split('=', 1)
        z = zipfile.ZipFile(path)
        agency = {a.get('agency_id', ''): a['agency_name'].strip() for a in rows(z, 'agency.txt')}
        routes = {}
        for r in rows(z, 'routes.txt'):
            an = agency.get(r.get('agency_id', ''), next(iter(agency.values()), ''))
            sn = (r.get('route_short_name') or '').strip()
            co = COACH_USA.get(an) if key == 'coachusa' else (None if sn in NJT_SKIP else NJT_LINES.get(sn, 'NJ Transit')) if key == 'njt' else NAMES.get(key, an)
            if co and not (key in BOATS and r.get('route_type') not in ('4', '1200')):
                # (Coach USA's short name is the company's; its long name the route: "300 - NYC - Middletown".)
                nm = r.get('route_long_name') if key in LONG_NAMES else r.get('route_short_name') or r.get('route_long_name')
                routes[r['route_id']] = (co, (nm or '').strip())
        days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
        sdates = defaultdict(set)
        for c in rows(z, 'calendar.txt'):
            d = datetime.datetime.strptime(c['start_date'], '%Y%m%d').date()
            end = min(datetime.datetime.strptime(c['end_date'], '%Y%m%d').date(), today + datetime.timedelta(days=DAYS))
            d = max(d, today - datetime.timedelta(days=1))
            while d <= end:
                if c[days[d.weekday()]] == '1':
                    sdates[c['service_id']].add(d.strftime('%Y%m%d'))
                d += datetime.timedelta(days=1)
        for c in rows(z, 'calendar_dates.txt'):
            if c['date'] in horizon:
                (sdates[c['service_id']].add if c['exception_type'] == '1' else sdates[c['service_id']].discard)(c['date'])
        where = {}
        for s in rows(z, 'stops.txt'):
            if s.get('stop_lat') and s.get('stop_lon'):
                p = (round(float(s['stop_lat']), 5), round(float(s['stop_lon']), 5))
                where[s['stop_id']] = (p, place(tidy(s['stop_name']), p))
        trips = {t['trip_id']: t for t in rows(z, 'trips.txt') if t['route_id'] in routes and sdates.get(t['service_id'])}
        at_hub = {sid for sid, (p, _) in where.items() if any(dist(p, h) <= HUB_M for h in NJT_HUBS)} if key == 'njt' else set()
        calls = defaultdict(list)
        for st in rows(z, 'stop_times.txt'):
            if st['trip_id'] in trips and st['stop_id'] in where and (st['departure_time'] or st['arrival_time']):
                calls[st['trip_id']].append((int(st['stop_sequence']), st['stop_id'], st['departure_time'] or st['arrival_time']))
        n = 0
        for tid, cs in calls.items():
            cs.sort()
            if not any(inside(where[s][0], AREA) for _, s, _ in cs):
                continue
            t = trips[tid]
            co, route = routes[t['route_id']]
            if key == 'njt' and co == 'NJ Transit' and not any(s in at_hub for _, s, _ in cs):
                continue
            if co in NJT_LINES.values():
                route = co  # (the light rail's line is its name)
            if co not in cos:
                cos.append(co)
            flat, last = [], None
            for _, s, tm in cs:
                p, name = where[s]
                if not inside(p, REGION):
                    continue
                i = stop_of(name, p)
                if i == last:
                    continue
                if key == 'njt' and (s in at_hub or co != 'NJ Transit' or name.startswith('Newark Airport Terminal')):
                    board.add(i)  # (a hub, Newark Airport's terminals, or the light rail's station)
                flat += [i, mins(tm)]
                last = i
            if len(flat) < 4:
                continue
            sv = f'{key}:{t["service_id"]}'
            if sv not in svc_ix:
                svc_ix[sv] = len(svc_ix)
                for d in sdates[t['service_id']]:
                    dates[d].add(svc_ix[sv])
            head = tidy(t.get('trip_headsign') or stop_names[flat[-2]])
            if route and head.startswith(route + ' '):
                head = head[len(route) + 1:]  # (NJ Transit's "62 Newark Airport")
            out.append([route, head, '', svc_ix[sv], flat, cos.index(co)])
            n += 1
        report[key] = n
    used = sorted({x for t in out for x in t[4][0::2]})
    code = {i: format(k, 'x') for k, i in enumerate(used)}  # short codes, in the order of the list
    for t in out:
        t[4] = [code[v] if j % 2 == 0 else v for j, v in enumerate(t[4])]
    stops_list = [code[i] for i in used]
    ix = {c: k for k, c in enumerate(stops_list)}
    for t in out:
        t[4] = [ix[v] if j % 2 == 0 else v for j, v in enumerate(t[4])]
    out.sort(key=lambda x: (x[5], x[4][1]))
    doc = {'built': datetime.datetime.now(NY).strftime('%Y-%m-%dT%H:%M%z'), 'cos': cos, 'stops': stops_list,
           'names': {code[i]: stop_names[i] for i in used}, 'll': {code[i]: list(stops[i]) for i in used},
           'svc': sorted(svc_ix, key=svc_ix.get), 'dates': {d: sorted(v) for d, v in sorted(dates.items())}, 'trips': out}
    if board:
        doc['board'] = sorted(code[i] for i in board if i in code)
    if patterns:
        # (NJ Transit's: the stops and the minutes after the first stop, shared by
        # many trips, once in "pats"; a trip [pattern, its first minute]. Where to
        # makes them whole again when the file comes in: board/where.js wtUnpack.)
        pats, pix = [], {}
        for t in out:
            f = t[4]
            k = (tuple(f[0::2]), tuple(x - f[1] for x in f[1::2]))
            if k not in pix:
                pix[k] = len(pats)
                pats.append([list(k[0]), list(k[1])])
            t[4] = [pix[k], f[1]]
        doc['pats'] = pats
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    print(f'Wrote {OUT} ({OUT.stat().st_size // 1024} KB): {len(out)} trips, {len(used)} stops, {len(doc["dates"])} dates; {report}; {cos}')


if __name__ == '__main__':
    main(sys.argv[1:])
