#!/usr/bin/env python3
"""Build docs/mnr-data.json from the MTA's Metro-North timetable (GTFS).

What the service-change map needs to draw a Metro-North line, as
lirr-data.json holds for the LIRR (scripts/build-lirr-data.py):
  - each line's name and colour (the board's own plates: the Hudson's and
    the New Haven's a shade under the official, for white type on them),
  - each station's name and location (ids match the stop_id values in the
    MTA's Metro-North service notices),
  - the stations each line serves, in running order from Grand Central (or
    the line's end nearest it: the Waterbury branch starts at Bridgeport),
    for notices that name only a stretch ("Buses replace trains between
    Bridgeport and Waterbury"),
  - its track paths (simplified).

Rebuild when the MTA publishes a new Metro-North timetable:

    curl -o gtfsmnr.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip
    python3 scripts/build-mnr-data.py gtfsmnr.zip
"""
import csv, io, json, math, sys, zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'mnr-data.json'
SIMPLIFY = 0.00006  # degrees, about 6 m
# The board's plates (style.css .plate.hu, .ha, .nh).
COLOURS = {'009B3A': '#008733', '0039A6': '#0039A6', 'EE0034': '#E00030'}


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def simplify(p, eps):
    if len(p) < 3:
        return p
    (y1, x1), (y2, x2) = p[0], p[-1]
    dx, dy = x2 - x1, y2 - y1
    length = (dx * dx + dy * dy) ** .5 or 1e-12
    i, far = 0, 0
    for k in range(1, len(p) - 1):
        d = abs(dy * (p[k][1] - x1) - dx * (p[k][0] - y1)) / length
        if d > far:
            i, far = k, d
    if far > eps:
        return simplify(p[:i + 1], eps)[:-1] + simplify(p[i:], eps)
    return [p[0], p[-1]]


def along(path, pt):
    """(distance along the path to the point nearest pt, how far pt is from it), in degrees."""
    best, run = (0, math.inf), 0
    for (ay, ax), (by, bx) in zip(path, path[1:]):
        dy, dx = by - ay, bx - ax
        seg = math.hypot(dy, dx * 0.75)
        t = max(0, min(1, ((pt[0] - ay) * dy + (pt[1] - ax) * dx * 0.5625) / (seg * seg or 1e-12)))
        d = math.hypot(ay + t * dy - pt[0], (ax + t * dx - pt[1]) * 0.75)
        if d < best[1]:
            best = (run + t * seg, d)
        run += seg
    return best


def main(zip_path):
    z = zipfile.ZipFile(zip_path)
    routes = {}
    for r in rows(z, 'routes.txt'):
        c = (r['route_color'] or 'EE0034').upper()
        routes[r['route_id']] = {'name': f"{r['route_long_name'].strip()} Line", 'color': COLOURS.get(c, '#' + c),
                                 'text': '#' + (r['route_text_color'] or 'FFFFFF').upper()}
    stops = {s['stop_id']: [s['stop_name'].strip(), round(float(s['stop_lat']), 6), round(float(s['stop_lon']), 6)] for s in rows(z, 'stops.txt')}
    trips = {t['trip_id']: t for t in rows(z, 'trips.txt')}
    serves = defaultdict(set)
    for st in rows(z, 'stop_times.txt'):
        t = trips.get(st['trip_id'])
        # (Not a yard trains only pass: Highbridge Yard, Springdale MW Facility.)
        if t and (st['pickup_type'] != '1' or st['drop_off_type'] != '1'):
            serves[t['route_id']].add(st['stop_id'])
    shape_route = {}
    for t in trips.values():
        shape_route.setdefault(t['shape_id'], t['route_id'])
    pts = defaultdict(list)
    for r in rows(z, 'shapes.txt'):
        if r['shape_id'] in shape_route:
            pts[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))
    by_route, full = defaultdict(list), defaultdict(list)
    for sid, p in pts.items():
        p = [(a, b) for _, a, b in sorted(p)]
        full[shape_route[sid]].append(p)
        by_route[shape_route[sid]].append([[round(a, 5), round(b, 5)] for a, b in simplify(p, SIMPLIFY)])
    shapes = {}
    for route, paths in by_route.items():
        paths.sort(key=len, reverse=True)
        keep, seen = [], set()
        for path in paths:
            cells = {(round(a, 3), round(b, 3)) for a, b in path}
            if keep and len(cells - seen) <= 3:
                continue
            keep.append(path)
            seen |= cells
        shapes[route] = keep
    home = next((k for k, v in stops.items() if v[0].lower() == 'grand central'), '')
    for rid, r in routes.items():
        ids = sorted(serves[rid])
        r['stops'] = ids
        # Running order: along the path that passes the most of the line's
        # stations, from the end nearest Grand Central.
        best = max(full[rid], key=lambda p: sum(along(p, stops[i][1:])[1] < 0.004 for i in ids), default=None)
        if not best:
            continue
        pos = {i: along(best, stops[i][1:]) for i in ids}
        order = sorted((i for i in ids if pos[i][1] < 0.01), key=lambda i: pos[i][0])
        if home and order and math.dist(stops[order[-1]][1:], stops[home][1:]) < math.dist(stops[order[0]][1:], stops[home][1:]):
            order.reverse()
        r['order'] = order
    info = next(rows(z, 'feed_info.txt'), {}) if 'feed_info.txt' in z.namelist() else {}
    doc = {'version': info.get('feed_version', ''), 'home': home, 'routes': routes, 'stops': stops, 'shapes': shapes}
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    print(f'Wrote {OUT}: {len(routes)} lines, {len(stops)} stations, {sum(len(v) for v in shapes.values())} paths, {OUT.stat().st_size // 1024} KB; Grand Central = {home}')
    for rid, r in sorted(routes.items()):
        missing = sorted(set(r['stops']) - set(r.get('order', [])))
        print(f"  {r['name']}: {' > '.join(stops[i][0] for i in r.get('order', []))}" + (f"  (off its path: {', '.join(stops[i][0] for i in missing)})" if missing else ''))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
