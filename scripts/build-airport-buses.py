#!/usr/bin/env python3
"""Build docs/airport-buses.json: subway + bus trips from Penn to JFK and
LaGuardia (owner, Nov 25: buses in the airport helper; JFK by bus is the
cheapest, $3.00, since AirTrain is free from Lefferts Blvd).

For each MTA bus route that reaches an airport stop (AIRPORT_STOPS), the
fastest way from Penn: a subway ride (from 34 St-Penn Station, either one,
at most one change) to a station near a stop of that bus, a short walk, the
bus, and (JFK, Lefferts Blvd) the free AirTrain to the terminals. Times are
timetable medians, half the bus's daytime gap for the wait. The board shows
the bus's live arrivals (MTA Bus Time, stop code `board`).

    python3 scripts/build-airport-buses.py [--from <hub>] gtfs_subway.zip gtfs_q.zip gtfs_b.zip gtfs_busco.zip gtfs_m.zip

Every hub in docs/hub.js (scripts/hubs.py) unless --from names one: Penn writes
docs/airport-buses.json, every other hub docs/airport-buses-<hub id>.json, so a
new hub gets its airport buses with no change here (owner, Nov 30).
"""
import csv, importlib.util, io, json, math, statistics, sys, zipfile
from collections import defaultdict
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
OUT = DOCS / 'airport-buses.json'
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hubs import hubs as _hubs  # noqa: E402
HUBS = {hid: ({st: tuple(ls) for st, ls in h['stations'].items()}, DOCS / ('airport-buses.json' if hid == 'nyp' else f'airport-buses-{hid}.json'))
        for hid, h in _hubs().items() if h['stations']}  # (a hub with no subway, the New Jersey ones: no bus plans)
PENN, OUT = HUBS['nyp']
WALK_PENN = 8            # minutes between the two Penn subway stations
NEAR_M = 250             # a bus stop this close to a subway station
WALK_M_PER_MIN = 75
CHANGE_MIN = 3
# Airport stops by name (as in the MTA's bus files) -> airport, what it reaches.
AIRPORT_STOPS = [
    ('JFK', 'LEFFERTS BLVD/AIRTRAIN STATION', 'Lefferts Blvd AirTrain', 'all terminals by the free AirTrain'),
    ('JFK', 'JFK AIRPORT/TERMINAL 8', 'Terminal 8', 'Terminal 8'),
    ('LGA', 'LAGUARDIA/TERMINAL B', 'Terminal B', 'Terminal B'),
    ('LGA', 'LAGUARDIA AIRPORT/TERMINAL B', 'Terminal B', 'Terminal B'),
    ('LGA', 'LGA/TERMINAL B', 'Terminal B', 'Terminal B'),
    ('LGA', 'LAGUARDIA/TERMINAL C', 'Terminal C', 'Terminal C'),
    ('LGA', 'LAGUARDIA AIRPORT/TERMINAL C', 'Terminal C', 'Terminal C'),
]
AIRTRAIN_LEFFERTS_MIN = 10  # Lefferts Blvd to the terminals, with the wait
# The bus's departures before 7 AM and from 8 PM ('late': minutes after that
# day's midnight, past 1440 after midnight, as in the MTA's files) for a
# weekday, a Saturday and a Sunday. At night (9 PM to 6 AM) the board takes the
# next bus from the timetable, as buses run less often then or not at all, and
# the live data doesn't look far enough ahead for a long ride to the stop
# (Dec 15: Flatbush Av at 11:20 PM, the bus 80 min away, showed no way to
# LaGuardia). The hour either side covers the edges of the night.
LATE = (7 * 60, 20 * 60)
_BUS = {}
# The Q70 and the M60 where the boards' rail-and-bus ways to LaGuardia meet
# them (docs/board/airport-hubs.js): the LIRR to Woodside, the 7 or the E to
# 74 St-Broadway, Metro-North or the 4 and 5 to 125 St. These said "about every
# 10 min" at any hour (Dec 15); by the timetable the Q70 runs about every 7 min
# by day and every 20 at night, the M60 every 5 by day and every 30 between 1
# and 3 AM.
# docs/airport-bus-legs.json, for every board: each stop's daytime gap, its
# late departures (LATE, as for the plans) and the ride to each terminal.
LEG_STOPS = [('Q70-SBS', '553332'), ('Q70-SBS', '551576'), ('M60-SBS', '405421')]
LEGS_OUT = DOCS / 'airport-bus-legs.json'
# The sample days and the services running on them, as for the boards' buses.
_spec = importlib.util.spec_from_file_location('build_bus_hours', Path(__file__).resolve().parent / 'build-bus-hours.py')
_bus_hours = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_bus_hours)


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, s = map(int, t.strip().split(':'))
    return h * 60 + m + s / 60


def metres(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    return 6371000 * math.hypot((lo2 - lo1) * math.cos((la1 + la2) / 2), la2 - la1)


def weekday_trips(z):
    wed = {c['service_id'] for c in rows(z, 'calendar.txt') if c['wednesday'] == '1'}
    return wed


# The subway network by time of day, read once for every hub: 'day' (6 AM to
# 9 PM) and 'night' (midnight to 5 AM, for the late-night way when a day
# line has stopped: Dec 12, The Hub's 5).
WINDOWS = {'day': (6 * 60, 21 * 60), 'night': (0, 5 * 60)}
_NETS = {}


def network(zpath, window):
    if (zpath, window) in _NETS:
        return _NETS[(zpath, window)]
    if (zpath, 'calls') not in _NETS:
        z = zipfile.ZipFile(zpath)
        wed = weekday_trips(z)
        trips = {t['trip_id']: t['route_id'] for t in rows(z, 'trips.txt') if t['service_id'] in wed}
        calls = defaultdict(list)
        for st in rows(z, 'stop_times.txt'):
            if st['trip_id'] in trips:
                sid = st['stop_id']
                calls[st['trip_id']].append((int(st['stop_sequence']), sid[:-1] if sid[-1] in 'NS' else sid, mins(st['departure_time'])))
        xfer = defaultdict(dict)
        for t in rows(z, 'transfers.txt'):
            if t['from_stop_id'] != t['to_stop_id']:
                xfer[t['from_stop_id']][t['to_stop_id']] = int(t['min_transfer_time'] or 0) / 60
        stations = {s['stop_id']: (s['stop_name'], float(s['stop_lat']), float(s['stop_lon'])) for s in rows(z, 'stops.txt') if s.get('location_type') == '1'}
        _NETS[(zpath, 'calls')] = (trips, calls, xfer, stations)
    trips, calls, xfer, stations = _NETS[(zpath, 'calls')]
    lo, hi = WINDOWS[window]
    ride, deps = defaultdict(list), defaultdict(list)
    for tid, cs in calls.items():
        cs.sort()
        r = trips[tid]
        r = r[:-1] if len(r) == 2 and r.endswith('X') else r
        for i, (_, a, ta) in enumerate(cs):
            if not lo <= ta % 1440 < hi:
                continue
            deps[(r, a)].append(ta)
            for _, b, tb in cs[i + 1:]:
                ride[(r, a, b)].append(tb - ta)
    net = defaultdict(list)
    for (r, a, b), v in ride.items():
        net[a].append((r, b, statistics.median(v)))
    gap = {}
    for k, v in deps.items():
        v.sort()
        g = [y - x for x, y in zip(v, v[1:]) if y > x]
        gap[k] = statistics.median(g) if g else 30
    _NETS[(zpath, window)] = (net, gap, xfer, stations)
    return _NETS[(zpath, window)]


def subway_times(zpath, window='day'):
    """Fastest minutes from the hub to every station by day (or late at night):
    {station: (minutes, legs)}, at most one change."""
    net, gap, xfer, stations = network(zpath, window)
    best = {}

    def offer(sid, t, legs):
        if sid not in best or t < best[sid][0]:
            best[sid] = (t, legs)
    for start, lines in PENN.items():
        extra = 0  # either station of the hub; the board shows which
        for r, b, m in net[start]:
            if r.replace('X', '') not in lines and r not in lines:
                continue
            t1 = extra + gap.get((r, start), 10) / 2 + m
            offer(b, t1, [(r, start, b, round(m))])
            for b2, tx in [(b, 0)] + list(xfer.get(b, {}).items()):
                for r2, c, m2 in net.get(b2, []):
                    if r2 == r:
                        continue
                    offer(c, t1 + max(tx, CHANGE_MIN) + gap.get((r2, b2), 10) / 2 + m2, [(r, start, b, round(m)), (r2, b2, c, round(m2))])
    return best, stations


def bus_zip(path, stations):
    """One bus timetable, read once for every hub (none of this depends on
    the hub): its stops, the airport stops among them, the stops near a
    subway station, the rides from those to the airport, and the late
    departures (LATE)."""
    if path in _BUS:
        return _BUS[path]
    z = zipfile.ZipFile(path)
    stops = {s['stop_id']: (s['stop_name'], float(s['stop_lat']), float(s['stop_lon'])) for s in rows(z, 'stops.txt')}
    targets = {sid: next(a for a in AIRPORT_STOPS if a[1] == n) for sid, (n, *_) in stops.items() if any(a[1] == n for a in AIRPORT_STOPS)}
    if not targets:
        _BUS[path] = None
        return None
    near = defaultdict(list)  # bus stop -> [(station, metres)]
    for sid, (n, la, lo) in stops.items():
        for st, (sn, sla, slo) in stations.items():
            if abs(sla - la) < 0.003 and abs(slo - lo) < 0.004:
                d = metres((la, lo), (sla, slo))
                if d <= NEAR_M:
                    near[sid].append((st, d))
    wed = weekday_trips(z)
    on = _bus_hours.active(z, _bus_hours.sample_days())  # service -> {'weekday', 'saturday', 'sunday'}
    routes = {r['route_id']: r['route_short_name'] for r in rows(z, 'routes.txt')}
    trips = {t['trip_id']: (routes[t['route_id']], t['service_id'] in wed, on.get(t['service_id'], ())) for t in rows(z, 'trips.txt')}
    calls = defaultdict(list)
    for st in rows(z, 'stop_times.txt'):
        if st['stop_id'] in near or st['stop_id'] in targets:
            calls[st['trip_id']].append((int(st['stop_sequence']), st['stop_id'], mins(st['departure_time'])))
    acc = defaultdict(lambda: {'ride': [], 'deps': []})
    late = defaultdict(lambda: defaultdict(set))  # (route, stop, airport) -> day -> {minutes}
    for tid, cs in calls.items():
        if tid not in trips:
            continue
        route, wk, days = trips[tid]
        cs.sort()
        for i, (_, a, ta) in enumerate(cs):
            if a not in near:
                continue
            reach = set()
            for _, b, tb in cs[i + 1:]:
                if b in targets:
                    e = acc[(route, a, b)]
                    e['ride'].append(tb - ta)
                    if wk:
                        e['deps'].append(ta % 1440)
                    reach.add(targets[b][0])
            m = round(ta)
            if not LATE[0] <= m < LATE[1]:
                for airport in reach:
                    for d in days:
                        late[(route, a, airport)][d].add(m)
    _BUS[path] = (stops, targets, near, acc, late)
    return _BUS[path]


def main(subway_zip, bus_zips):
    best, stations = subway_times(subway_zip)
    night_best, _ = subway_times(subway_zip, 'night')
    out = defaultdict(list)
    for path in bus_zips:
        got = bus_zip(path, stations)
        if not got:
            continue
        stops, targets, near, acc, late = got
        for (route, a, b), e in acc.items():
            airport, _, place, reaches = targets[b]
            day = sorted(d for d in e['deps'] if 6 * 60 <= d < 21 * 60)
            g = [y - x for x, y in zip(day, day[1:]) if y > x]
            gap = statistics.median(g) if g else None
            if not gap or gap > 40:
                continue  # hardly runs by day
            ride = statistics.median(e['ride'])
            for st, d in near[a]:
                if st not in best and st not in PENN:
                    continue
                # (At one of the hub's own stations, no subway: not a ride
                # out and back, Jackson Hts' Q70, owner Dec 4.)
                sub_t, legs = (0, []) if st in PENN else best[st]
                walk = d / WALK_M_PER_MIN
                total = sub_t + walk + CHANGE_MIN + gap / 2 + ride + (AIRTRAIN_LEFFERTS_MIN if 'AirTrain' in place else 0)
                out[(airport, route, place)].append({
                    'airport': airport, 'route': route, 'board': a, 'boardName': stops[a][0], 'alight': place, 'reaches': reaches,
                    'subway': [{'route': l[0], 'from': l[1], 'to': l[2], 'mins': l[3]} for l in legs],
                    'subwayMins': round(sub_t), 'walk': max(1, round(walk)), 'busMins': round(ride), 'gap': round(gap),
                    'airtrain': AIRTRAIN_LEFFERTS_MIN if 'AirTrain' in place else 0, 'total': round(total),
                    'station': stations.get(st, (st,))[0], '_st': st,
                    'late': {d: sorted(late[(route, a, airport)].get(d, ())) for d in ('weekday', 'saturday', 'sunday')},
                })
    # One plan per route and airport: the boarding stop with the quickest trip,
    # and the ride from it to each airport stop it serves (Terminal B and C).
    # (Dec 10, Woodside: the Q70 starts outside; riding the 7 one stop to catch
    # the same bus 3 min later looked a minute quicker and cost a fare. A bus
    # from the hub's own stop wins unless the subway way is 10 min quicker.)
    byroute = {}
    rank = lambda p: p['total'] - (0 if p['subway'] else 10)
    for (airport, route, place), v in out.items():
        for p in v:
            k = (airport, route)
            if k not in byroute or rank(p) < rank(byroute[k]):
                byroute[k] = dict(p)
    for k, p in byroute.items():
        # The late-night way to the same bus stop, when it takes other trains
        # (the board uses it when a line of the day way has stopped; the bus
        # then comes from its timetable at night, 'late').
        st = p.pop('_st')
        nb = night_best.get(st)
        if p['subway'] and nb and [l[:3] for l in nb[1]] != [(l['route'], l['from'], l['to']) for l in p['subway']]:
            p['night'] = {'subway': [{'route': l[0], 'from': l[1], 'to': l[2], 'mins': l[3]} for l in nb[1]], 'subwayMins': round(nb[0])}
        p['to'] = {}
        for (airport, route, place), v in out.items():
            if (airport, route) != k:
                continue
            same = [x for x in v if x['board'] == p['board']]
            if same:
                p['to'][place] = min(x['busMins'] for x in same)
    doc = {'plans': sorted(byroute.values(), key=lambda p: (p['airport'], p['total'])),
           'names': {sid: n for sid, (n, *_) in stations.items()}}
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    print(f'Wrote {OUT}')
    for p in doc['plans']:
        sub = ' then '.join(f"{l['route']} {doc['names'].get(l['from'], l['from'])}->{doc['names'].get(l['to'], l['to'])} {l['mins']}m" for l in p['subway']) or 'walk'
        print(f"{p['airport']} {p['route']:>8}: {sub} | walk {p['walk']} | bus from {p['boardName']} ({p['board']}) every {p['gap']} to {p['to']} | total {p['total']} min")


def write_legs():
    """docs/airport-bus-legs.json (LEG_STOPS), from the bus timetables read
    for the hubs; left as it was unless every stop is found."""
    out = {}
    for got in _BUS.values():
        if not got:
            continue
        stops, targets, near, acc, late = got
        for route, a in LEG_STOPS:
            gaps, to = [], {}
            for (r, x, b), e in acc.items():
                if (r, x) != (route, a) or targets[b][0] != 'LGA':
                    continue
                day = sorted(d for d in e['deps'] if 6 * 60 <= d < 21 * 60)
                g = [q - p for p, q in zip(day, day[1:]) if q > p]
                if g:
                    gaps.append(statistics.median(g))
                place, ride = targets[b][2], round(statistics.median(e['ride']))
                to[place] = min(to.get(place, ride), ride)
            if gaps:
                out[f'{route}|{a}'] = {'stop': stops[a][0], 'gap': round(min(gaps)), 'to': to,
                                       'late': {d: sorted(late[(route, a, 'LGA')].get(d, ())) for d in ('weekday', 'saturday', 'sunday')}}
    missing = [f'{r}|{a}' for r, a in LEG_STOPS if f'{r}|{a}' not in out]
    if missing:
        print(f'Not writing {LEGS_OUT}: no timetable for {", ".join(missing)}')
        return
    LEGS_OUT.write_text(json.dumps(out, separators=(',', ':')))
    print(f'Wrote {LEGS_OUT}')
    for k, v in out.items():
        print(f"{k} {v['stop']}: every {v['gap']} min by day, to {v['to']}, late {', '.join(f'{d} {len(m)}' for d, m in v['late'].items())}")


if __name__ == '__main__':
    args = sys.argv[1:]
    only = None
    if args[:1] == ['--from']:
        only = {'penn': 'nyp'}.get(args[1], args[1])
        args = args[2:]
    if len(args) < 2:
        sys.exit(__doc__)
    for hid, (PENN, OUT) in HUBS.items():
        if only and hid != only:
            continue
        print(f'== {hid}')
        main(args[0], args[1:])
    write_legs()
