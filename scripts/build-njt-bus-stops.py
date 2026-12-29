#!/usr/bin/env python3
"""Build docs/njt-bus-stops.json: each NJ Transit bus route's stops, in order, for
the map of an NJ Transit bus alert.

Owner, Dec 29: a key to the places alerts name for NJ Transit too (step 3, its
buses), then "Go ahead with the plan". NJ Transit's bus alerts (the relay's
/njt-bus-alerts) give the route but not the stops; the place is in the words:
"detour on Scotland Rd between Tremont St and Laurel St in Orange". NJ Transit
names its stops by their corner ("Scotland Rd at Tremont Ave"), so the board
finds the stops of that route at those streets (maps.js njtBusModel).

    python3 scripts/build-njt-bus-stops.py njt-bus.zip

Run daily by .github/workflows/light-rail.yml, which fetches the file through
the relay. Light rail (HBLR, NLR, RVLN) is left out: it has its own data.
"""
import csv
import io
import json
import sys
import zipfile
from collections import Counter
from datetime import date
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'njt-bus-stops.json'
LIGHT_RAIL = {'HBLR', 'NLR', 'RVLN'}


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def tidy(s):
    """NJ Transit's stop names, some in capitals: as riders read them."""
    s = ' '.join(s.split())
    if s.isupper():
        s = ' '.join(w if w in ('NJ', 'NY', 'PABT', 'US', 'II') or any(c.isdigit() for c in w) else w.capitalize() for w in s.split())
        s = s.replace(' At ', ' at ')
    return s


def main(path):
    z = zipfile.ZipFile(path)
    routes = {}
    for r in rows(z, 'routes.txt'):
        short = (r.get('route_short_name') or r['route_id']).strip()
        if short and short not in LIGHT_RAIL:
            routes[r['route_id']] = (short, ' '.join((r.get('route_long_name') or '').split()))
    trips = {}
    for t in rows(z, 'trips.txt'):
        if t['route_id'] in routes:
            trips[t['trip_id']] = (routes[t['route_id']][0], t.get('direction_id') or '0')
    # The longest trip each way, for its stops in order.
    count = Counter(st['trip_id'] for st in rows(z, 'stop_times.txt') if st['trip_id'] in trips)
    best = {}
    for tid, n in count.items():
        k = trips[tid]
        if n > best.get(k, ('', 0))[1]:
            best[k] = (tid, n)
    keep = {tid: k for k, (tid, _) in best.items()}
    seq = {tid: [] for tid in keep}
    for st in rows(z, 'stop_times.txt'):
        if st['trip_id'] in seq:
            seq[st['trip_id']].append((int(st['stop_sequence']), st['stop_id']))
    out_routes, used = {}, set()
    names = {short: name for short, name in routes.values()}
    for tid, (short, d) in sorted(keep.items(), key=lambda x: x[1]):
        ids = [s for _, s in sorted(seq[tid])]
        used.update(ids)
        out_routes.setdefault(short, {'name': names.get(short, ''), 'dirs': []})['dirs'].append(ids)
    stops = {}
    for s in rows(z, 'stops.txt'):
        if s['stop_id'] in used and s.get('stop_lat'):
            stops[s['stop_id']] = [tidy(s['stop_name']), round(float(s['stop_lat']), 5), round(float(s['stop_lon']), 5)]
    doc = {'built': date.today().isoformat(), 'routes': dict(sorted(out_routes.items())), 'stops': stops}
    OUT.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
    print(f'Wrote {OUT}: {len(out_routes)} routes, {len(stops)} stops, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
