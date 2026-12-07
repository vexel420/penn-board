#!/usr/bin/env python3
"""Ferries at World Trade Center (owner, Dec 5: priority 5): docs/ferry-data.json.

Two operators leave from the Hudson River side of Brookfield Place:
  NYC Ferry   stop 136 "Battery Park City/Vesey St." (St. George route), from
              its own GTFS (ferry.nyc/developer-tools; terms checked Dec 7).
              The board adds live times from its GTFS-realtime feed (relay
              /nycferry).
  NY Waterway stop "Brookfield Place/Battery Park City", from its GTFS as
              published by Trillium (timetable only: no live feed found).

Usage: build-ferries.py nycferry.zip nywaterway.zip

Writes, for the next 28 days, each day's departures from those stops (minutes
after midnight, past 1440 for after-midnight boats), grouped by where the boat
goes. Boats that end here, or don't pick up here, are left out. For NYC Ferry
it also keeps each trip's scheduled times at the stops before this one, so a
live time reported upstream can be carried forward (the feed lists only a
boat's next stop or two).
"""
import csv, io, json, sys, zipfile, datetime as dt
from collections import defaultdict

DAYS = 28
OUT = 'docs/ferry-data.json'
WANT = {
    'nycf': {'name': 'NYC Ferry', 'stops': {'136'}},
    'nyw': {'name': 'NY Waterway', 'stops': None},  # found by name below
}
NYW_STOP_NAME = 'brookfield place'


def read(z, name):
    try:
        with z.open(name) as f:
            return list(csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig')))
    except KeyError:
        return []


def tmin(s):
    h, m, *_ = s.strip().split(':')
    return int(h) * 60 + int(m)


def active_dates(z, start):
    """service_id -> set of ISO dates (within the window) it runs."""
    out = defaultdict(set)
    days = [start + dt.timedelta(d) for d in range(DAYS)]
    names = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    for c in read(z, 'calendar.txt'):
        a, b = c['start_date'], c['end_date']
        for d in days:
            k = d.strftime('%Y%m%d')
            if a <= k <= b and c[names[d.weekday()]] == '1':
                out[c['service_id']].add(d.isoformat())
    for c in read(z, 'calendar_dates.txt'):
        d = dt.datetime.strptime(c['date'], '%Y%m%d').date()
        if d not in days:
            continue
        if c['exception_type'] == '1':
            out[c['service_id']].add(d.isoformat())
        elif c['exception_type'] == '2':
            out[c['service_id']].discard(d.isoformat())
    return out


def feed_end(z):
    ends = [c['end_date'] for c in read(z, 'calendar.txt')]
    fi = read(z, 'feed_info.txt')
    if fi and fi[0].get('feed_end_date'):
        ends.append(fi[0]['feed_end_date'])
    e = max(ends) if ends else ''
    return f'{e[:4]}-{e[4:6]}-{e[6:]}' if e else ''


def build(op, path, start, routes_out, days_out, pre_out):
    z = zipfile.ZipFile(path)
    stops = {s['stop_id']: s['stop_name'].strip() for s in read(z, 'stops.txt')}
    here = WANT[op]['stops'] or {k for k, v in stops.items() if NYW_STOP_NAME in v.lower()}
    if not here:
        raise SystemExit(f'{op}: stop not found')
    routes = {r['route_id']: r for r in read(z, 'routes.txt')}
    trips = {t['trip_id']: t for t in read(z, 'trips.txt')}
    dates = active_dates(z, start)
    st = defaultdict(list)
    for r in read(z, 'stop_times.txt'):
        st[r['trip_id']].append(r)
    group_ix = {}
    n = 0
    for tid, rows in st.items():
        t = trips.get(tid)
        if not t:
            continue
        rt = routes.get(t['route_id'], {})
        if rt.get('route_type') not in ('4', '1200'):  # ferries only (NY Waterway's buses are in the same file)
            continue
        rows.sort(key=lambda r: int(r['stop_sequence']))
        for i, r in enumerate(rows):
            if r['stop_id'] not in here or i == len(rows) - 1 or r.get('pickup_type') == '1':
                continue
            after = [stops.get(x['stop_id'], x['stop_id']) for x in rows[i + 1:] if x.get('drop_off_type') != '1']
            if not after:
                continue
            key = (op, after[-1], tuple(after[:-1]))
            if key not in group_ix:
                group_ix[key] = len(routes_out)
                routes_out.append({
                    'o': op, 'to': after[-1], 'via': after[:-1],
                    'route': (rt.get('route_long_name') or rt.get('route_short_name') or '').strip(),
                    'color': (rt.get('route_color') or '').strip() or '2065B5',
                })
            dep = tmin(r['departure_time'] or r['arrival_time'])
            for d in dates.get(t['service_id'], ()):
                days_out[d].append([dep, group_ix[key]] + ([tid] if op == 'nycf' else []))
                n += 1
            if op == 'nycf':
                pre_out[tid] = {x['stop_id']: tmin(x['departure_time'] or x['arrival_time']) for x in rows[:i + 1]}
            break  # a trip calls here once
    print(f'{op}: {len(here)} stop(s), {n} departures over {DAYS} days, {len([k for k in group_ix])} destinations')
    return feed_end(z)


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    import zoneinfo
    start = dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
    routes, days, pre = [], defaultdict(list), {}
    until = {}
    for op, path in (('nycf', sys.argv[1]), ('nyw', sys.argv[2])):
        until[op] = build(op, path, start, routes, days, pre)
    for d in days:
        days[d].sort()
    out = {
        'built': start.isoformat(),
        'sources': {op: {'name': WANT[op]['name'], 'validUntil': until[op]} for op in WANT},
        'routes': routes,
        'days': dict(sorted(days.items())),
        'pre': pre,
    }
    with open(OUT, 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print(f'wrote {OUT}: {len(routes)} destinations, {sum(len(v) for v in days.values())} departures')


if __name__ == '__main__':
    main()
