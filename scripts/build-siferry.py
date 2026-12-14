#!/usr/bin/env python3
"""The Staten Island Ferry's timetable: docs/siferry-data.json.

Source: NYC DOT's Staten Island Ferry GTFS (feed_info: "New York City
Department of Transportation"), the file nyc.gov publishes as
siferry-gtfs.zip. nyc.gov refuses automated downloads, so the weekly rebuild
takes the same file from the Mobility Database's mirror of it (feed mdb-518,
https://files.mobilitydatabase.org/mdb-518/latest.zip). Owner, Dec 14: "Get
the Staten Island ferry data needed".

Usage: build-siferry.py siferry.zip

Writes each service's departures from each terminal (minutes after midnight),
the service calendar and its exceptions (holidays), and the crossing time, so
the board can work out any day the feed covers without a weekly rebuild. The
boats are scheduled times: NYC DOT publishes no live ferry feed.
"""
import csv, io, json, sys, zipfile, datetime as dt
from collections import defaultdict

OUT = 'docs/siferry-data.json'
TERMINALS = {'stgeorge': 'St. George Ferry Terminal', 'whitehall': 'Whitehall Ferry Terminal'}


def read(z, name):
    # The file keeps its tables in a folder (siferry-gtfs_2026.1/...).
    hits = [n for n in z.namelist() if n == name or n.endswith('/' + name)]
    if not hits:
        return []
    with z.open(hits[0]) as f:
        return list(csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig')))


def tmin(s):
    h, m, *_ = s.strip().split(':')
    return int(h) * 60 + int(m)


def iso(d):
    return f'{d[:4]}-{d[4:6]}-{d[6:]}' if d else ''


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    z = zipfile.ZipFile(sys.argv[1])
    stops = {s['stop_id'] for s in read(z, 'stops.txt')}
    if not set(TERMINALS) <= stops:
        raise SystemExit(f'terminals not found: {sorted(stops)}')
    trips = {t['trip_id']: t for t in read(z, 'trips.txt')}
    st = defaultdict(list)
    for r in read(z, 'stop_times.txt'):
        st[r['trip_id']].append(r)
    deps = defaultdict(lambda: defaultdict(set))
    rides = defaultdict(int)
    for tid, rows in st.items():
        t = trips.get(tid)
        if not t:
            continue
        rows.sort(key=lambda r: int(r['stop_sequence']))
        a, b = rows[0], rows[-1]
        # Only crossings (a trip that starts and ends at the same terminal isn't one).
        if a['stop_id'] not in TERMINALS or b['stop_id'] not in TERMINALS or a['stop_id'] == b['stop_id']:
            continue
        dep = tmin(a['departure_time'] or a['arrival_time'])
        deps[t['service_id']][a['stop_id']].add(dep)
        rides[tmin(b['arrival_time'] or b['departure_time']) - dep] += 1
    cal = {}
    for c in read(z, 'calendar.txt'):
        days = ''.join(c[k] for k in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'))
        cal[c['service_id']] = {'days': days, 'start': iso(c['start_date']), 'end': iso(c['end_date'])}
    exc = defaultdict(dict)
    for c in read(z, 'calendar_dates.txt'):
        exc[iso(c['date'])][c['service_id']] = int(c['exception_type'])
    # A service that never runs (no weekdays, no added dates: "threeboat") is left out.
    added = {s for d in exc.values() for s, k in d.items() if k == 1}
    services = {s: {k: sorted(v) for k, v in by.items()} for s, by in deps.items()
                if s in added or (s in cal and '1' in cal[s]['days'])}
    fi = (read(z, 'feed_info.txt') or [{}])[0]
    ride = max(rides, key=rides.get) if rides else 25
    import zoneinfo
    out = {
        'built': dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date().isoformat(),
        'source': {
            'name': 'Staten Island Ferry (NYC DOT)',
            'version': fi.get('feed_version', ''),
            'validFrom': iso(fi.get('feed_start_date', '')),
            'validUntil': iso(fi.get('feed_end_date', '')) or max((c['end'] for c in cal.values()), default=''),
        },
        'terminals': TERMINALS,
        'ride': ride,
        'services': services,
        'calendar': {s: c for s, c in cal.items() if s in services},
        'exceptions': {d: {s: k for s, k in v.items() if s in services} for d, v in sorted(exc.items())},
    }
    with open(OUT, 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    n = sum(len(v) for by in services.values() for v in by.values())
    print(f'wrote {OUT}: {len(services)} services ({", ".join(sorted(services))}), {n} departures, '
          f'{ride} min across, valid {out["source"]["validFrom"]} to {out["source"]["validUntil"]}')


if __name__ == '__main__':
    main()
