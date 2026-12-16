#!/usr/bin/env python3
"""Build docs/bus-routes.json: the MTA's local, Select Bus Service and express
routes, for Where to (route me, step 4: buses for the first or last part of a
way to or from an address, and between two stations; docs/board/where.js).

    python3 scripts/build-bus-routes.py gtfs_m.zip gtfs_bx.zip gtfs_b.zip gtfs_q.zip gtfs_si.zip gtfs_busco.zip

From the MTA's bus timetables (GTFS), for a weekday, a Saturday and a Sunday
(the next of each from today, as scripts/build-bus-hours.py):

- stops: every stop a route in the file serves: its stop code (the one MTA
  Bus Time answers for), where it is and its name.
- routes: each route's colour and name, as the MTA's files give them.
- pats: each pattern a route's buses run (the stops in order, one way):
  - the minutes from its first stop to each stop, by the middle trip of the
    weekday middle of the day (10 AM to 3 PM), else of all its trips;
  - how many of its buses leave its first stop in each hour of each kind of
    day (hours 24 to 27: that day's buses after midnight), as one character
    an hour: chr(48 + n);
  - how long its trips take in each hour, against those minutes, as one
    character an hour: chr(48 + round(20 * ratio)), '0' with no buses.

- pats[i][7]: where its buses don't let people on or off, one character a
  stop (1: no getting off, 2: no getting on, 3: neither; GTFS pickup_type
  and drop_off_type 1), or '' when they do everywhere. Express buses (SIM,
  BxM, QM, BM, X) mostly only pick up on one side of the river and only drop
  off on the other.
- express: the express routes (owner, Dec 16: build them in). Their fare
  isn't in the app's fare table (no official source reachable), so Where to
  names it without a price.
"""
import csv, io, json, re, statistics, sys, zipfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'bus-routes.json'
SVC = ['weekday', 'saturday', 'sunday']
EXPRESS = re.compile(r'^(SIM|BXM|QM|BM|X)\d', re.I)
HOURS = 28


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, s = map(int, t.strip().split(':'))
    return h * 60 + m + s / 60


def sample_days():
    """The next Wednesday, Saturday and Sunday (New York, roughly), as YYYYMMDD."""
    today = (datetime.now(timezone.utc) - timedelta(hours=5)).date()
    out = {}
    for name, wd in (('weekday', 2), ('saturday', 5), ('sunday', 6)):
        d = today + timedelta(days=1)
        while d.weekday() != wd:
            d += timedelta(days=1)
        out[name] = d.strftime('%Y%m%d')
    return out


def active(z, days):
    """service_id -> the kinds of day (of `days`) it runs on."""
    wd = {'weekday': 'wednesday', 'saturday': 'saturday', 'sunday': 'sunday'}
    on = defaultdict(set)
    for c in rows(z, 'calendar.txt'):
        for name, date in days.items():
            if c[wd[name]] == '1' and c['start_date'] <= date <= c['end_date']:
                on[c['service_id']].add(name)
    if 'calendar_dates.txt' in z.namelist():
        for c in rows(z, 'calendar_dates.txt'):
            for name, date in days.items():
                if c['date'] == date:
                    (on[c['service_id']].add if c['exception_type'] == '1' else on[c['service_id']].discard)(name)
    return on


def main(zips):
    days = sample_days()
    stops = {}                        # code -> (lat, lon, name)
    routes = {}                       # short name -> [colour, long name]
    pats = {}                         # (route, dir, stops) -> data
    for path in zips:
        z = zipfile.ZipFile(path)
        on = active(z, days)
        rinfo = {}
        for r in rows(z, 'routes.txt'):
            rinfo[r['route_id']] = (r['route_short_name'].strip(), (r.get('route_color') or '').strip().upper(), r['route_long_name'].strip())
        trips = {}
        for t in rows(z, 'trips.txt'):
            r = rinfo.get(t['route_id'])
            if not r or not on.get(t['service_id']):
                continue
            trips[t['trip_id']] = (r, t.get('direction_id') or '0', (t.get('trip_headsign') or '').strip(), on[t['service_id']])
        for s in rows(z, 'stops.txt'):
            stops.setdefault(s['stop_id'], (float(s['stop_lat']), float(s['stop_lon']), s['stop_name'].strip()))

        def done(tid, calls):
            tr = trips.get(tid)
            if not tr or len(calls) < 2:
                return
            calls.sort()
            (short, colour, long), d, head, kinds = tr
            routes.setdefault(short, [colour, long])
            flags = ''.join(str(c[3]) for c in calls)
            key = (short, d, tuple(c[1] for c in calls), flags if flags.strip('0') else '')
            p = pats.get(key)
            if not p:
                p = pats[key] = {'heads': defaultdict(int), 'counts': {k: [0] * HOURS for k in SVC}, 'dur': {k: defaultdict(list) for k in SVC}, 'mid': [], 'any': []}
            first = calls[0][2]
            offs = [c[2] - first for c in calls]
            h = min(HOURS - 1, int(first // 60))
            for k in kinds:
                p['counts'][k][h] += 1
                p['dur'][k][h].append(offs[-1])
            p['heads'][head] += len(kinds)
            if 'weekday' in kinds and 600 <= first < 900:
                p['mid'].append(offs)
            elif len(p['any']) < 40:
                p['any'].append(offs)

        cur, calls, seen = None, [], set()
        for st in rows(z, 'stop_times.txt'):
            tid = st['trip_id']
            if tid != cur:
                if cur is not None:
                    done(cur, calls)
                    seen.add(cur)
                if tid in seen:
                    sys.exit(f'{path}: stop_times.txt is not grouped by trip ({tid})')
                cur, calls = tid, []
            if tid in trips:
                # (1: no getting off here, 2: no getting on, 3: neither.)
                fl = (1 if (st.get('drop_off_type') or '0').strip() == '1' else 0) + (2 if (st.get('pickup_type') or '0').strip() == '1' else 0)
                calls.append((int(st['stop_sequence']), st['stop_id'], mins(st['departure_time'] or st['arrival_time']), fl))
        if cur is not None:
            done(cur, calls)
        print(f'{path}: {len(trips)} trips on the days used', file=sys.stderr)

    used = sorted({s for (_, _, ss, _) in pats for s in ss}, key=lambda s: (stops[s][0], stops[s][1]))
    idx = {s: i for i, s in enumerate(used)}
    out_pats = []
    for (short, d, ss, flags), p in sorted(pats.items()):
        sample = p['mid'] or p['any']
        cum = [round(statistics.median(o[i] for o in sample)) for i in range(len(ss))]
        for i in range(1, len(cum)):
            cum[i] = max(cum[i], cum[i - 1])
        base = cum[-1] or 1
        deltas = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, len(cum))]
        counts = [''.join(chr(48 + min(74, n)) for n in p['counts'][k]) for k in SVC]
        factors = []
        for k in SVC:
            f = ''
            for h in range(HOURS):
                ds = p['dur'][k].get(h)
                f += chr(48 + max(1, min(74, round(20 * statistics.median(ds) / base)))) if ds else '0'
            factors.append(f)
        head = max(p['heads'].items(), key=lambda x: x[1])[0]
        out_pats.append([short, int(d), head, [idx[s] for s in ss], deltas, counts, factors, flags])
    doc = {
        'source': 'The MTA’s bus timetables (GTFS)',
        'built': datetime.now(timezone.utc).strftime('%Y-%m-%d'),
        'days': days,
        'svc': SVC,
        'stops': {
            'code': [int(s) if s.isdigit() else s for s in used],
            'lat': [round(stops[s][0] * 1e5) for s in used],
            'lon': [round(stops[s][1] * 1e5) for s in used],
            'name': [stops[s][2] for s in used],
        },
        'routes': dict(sorted(routes.items())),
        'express': sorted(r for r in routes if EXPRESS.match(r)),
        'pats': out_pats,
    }
    OUT.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False))
    print(f'Wrote {OUT}: {len(used)} stops, {len(routes)} routes, {len(out_pats)} patterns, {OUT.stat().st_size // 1024 + 1} KB')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
