#!/usr/bin/env python3
"""Build docs/njt-data.json: NJ Transit rail for the service-change map, and the
key to the places its advisories name.

Owner, Dec 29: "let's try to work out how we can do the same for path and NJT"
(as the subway's key, docs/alert-key.json), then "Go ahead with the plan". NJ
Transit keeps no past advisories for anyone to read, so this key starts from
NJ Transit's own timetable (docs/njt-timetable.json, scripts/build-njt-timetable.py,
rebuilt weekly) and the names its advisories use; the relay keeps advisories
from now on (worker.js logAlerts, /alert-log?src=njt) and
scripts/check-alert-log.py njt lists what they name that this misses.

In the same form as docs/mnr-data.json, so the LIRR and Metro-North map draws it:
  - each line's name (the board's NJ Transit colour for all: no line colours
    of NJ Transit's own), its stations and their order (the line's longest run),
  - each station's name and place (NJ Transit's two-letter codes, as the live
    board's),
  - paths: each run of stations a line's trains make, station to station (the
    timetable has no track shapes, so a path is drawn straight between stations).
And the key ("key"):
  - names: other names advisories use for a station ("NY Penn", "Secaucus",
    "Frank R. Lautenberg"), and every station's own name,
  - lines: the names advisories use for a line ("NEC", "Morris & Essex",
    "Coast Line"),
  - places: bridges, tunnels and junctions, as the stations either side.

    python3 scripts/build-njt-data.py
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
SRC, OUT = DOCS / 'njt-timetable.json', DOCS / 'njt-data.json'
COLOUR, TEXT = '#9A45C4', '#FFFFFF'   # style.css --njt

# NJ Transit's route ids (route_short_name) -> the line riders know.
LINES = {
    'NEC': 'Northeast Corridor', 'NJCL': 'North Jersey Coast Line', 'NJCLL': 'North Jersey Coast Line',
    'MNE': 'Morristown Line', 'MNEG': 'Gladstone Branch', 'RARV': 'Raritan Valley Line',
    'BNTN': 'Montclair-Boonton Line', 'BNTNM': 'Montclair-Boonton Line', 'MNBN': 'Main/Bergen County Line',
    'MNBNP': 'Port Jervis Line', 'PASC': 'Pascack Valley Line', 'ATLC': 'Atlantic City Rail Line',
    'PRIN': 'Princeton Branch', 'MRL': 'Meadowlands Rail Line',
}
# How advisories name a line (lower case, matched as words) -> route ids.
LINE_NAMES = {
    'northeast corridor': ['NEC'], 'nec': ['NEC'],
    'north jersey coast': ['NJCL', 'NJCLL'], 'njcl': ['NJCL', 'NJCLL'], 'coast line': ['NJCL', 'NJCLL'],
    'morris & essex': ['MNE', 'MNEG'], 'morris and essex': ['MNE', 'MNEG'], 'm&e': ['MNE', 'MNEG'], 'morristown line': ['MNE'],
    'gladstone': ['MNEG'], 'gladstone branch': ['MNEG'],
    'raritan valley': ['RARV'], 'rvl': ['RARV'],
    'montclair-boonton': ['BNTN', 'BNTNM'], 'montclair boonton': ['BNTN', 'BNTNM'], 'mobo': ['BNTN', 'BNTNM'], 'boonton line': ['BNTN'],
    'main line': ['MNBN', 'MNBNP'], 'main/bergen': ['MNBN', 'MNBNP'], 'main-bergen': ['MNBN', 'MNBNP'], 'bergen county line': ['MNBN', 'MNBNP'], 'bergen line': ['MNBN', 'MNBNP'],
    'mbpj': ['MNBN', 'MNBNP'], 'mobo': ['BNTN', 'BNTNM'],
    'port jervis': ['MNBNP'], 'pascack valley': ['PASC'], 'pvl': ['PASC'],
    'atlantic city': ['ATLC'], 'acrl': ['ATLC'], 'princeton branch': ['PRIN'], 'dinky': ['PRIN'],
    'meadowlands rail': ['MRL'],
}
# Other names for a station -> its code.
NAMES = {
    'ny penn': 'NY', 'new york penn': 'NY', 'psny': 'NY', 'penn station': 'NY', 'penn station new york': 'NY', 'penn station ny': 'NY', 'nyp': 'NY',
    'new york': 'NY', 'secaucus': 'SE', 'secaucus junction': 'SE', 'frank r lautenberg': 'SE', 'lautenberg': 'SE',
    'newark penn station': 'NP', 'newark penn': 'NP', 'newark broad street': 'ND', 'broad street': 'ND',
    'newark liberty international airport': 'NA', 'newark airport': 'NA', 'ewr': 'NA', 'metropark': 'MP',
    'hoboken terminal': 'HB', 'hoboken': 'HB', 'trenton transit center': 'TR', 'trenton': 'TR',
    'princeton jct': 'PJ', 'philadelphia': 'PH', '30th street': 'PH', '30th st': 'PH',
    'aberdeen matawan': 'AM', 'matawan': 'AM', 'long branch': 'LB', 'bay head': 'BH',
    'edison': 'ED', 'mountain station': 'MT', 'atlantic city': 'AC', 'meadowlands': 'XU', 'meadowlands station': 'XU',
}
# Bridges, tunnels, interlockings and yards advisories name, as the stations
# either side (on the lines given; all lines through both when none). Only
# those whose place is sure; more as the kept advisories name them.
PLACES = [
    (r'north river tunnels?|hudson (?:river )?tunnels?|tunnels? (?:under the hudson|into new york)', ['NY', 'SE'], []),
    (r'portal bridge', ['SE', 'NP'], ['NEC', 'NJCL', 'NJCLL', 'RARV']),
    (r'portal bridge', ['SE', 'ND'], ['MNE', 'MNEG', 'BNTN', 'BNTNM']),
    (r'dock bridge', ['NP', 'SE'], []),
    (r'kearny connection|kearny junction', ['SE', 'ND'], []),
    (r'raritan river (?:draw)?bridge|river draw', ['PE', 'CH'], []),
    (r'morgan (?:draw)?bridge', ['CH', 'AM'], []),
    (r'county interlocking', ['NB', 'JA'], []),
    (r'(?:hoboken )?long slip', ['HB', 'SE'], []),
    (r'meadows maintenance complex|mmc', ['SE', 'NP'], []),
]


def canon(s):
    s = s.lower().replace('&', ' & ').replace('-', ' ').replace('/', ' ').replace('.', '')
    s = re.sub(r'\bst\b', 'street', s)
    s = re.sub(r'\bave?\b', 'avenue', s)
    s = re.sub(r'\bjct\b|\bjunc\b', 'junction', s)
    s = re.sub(r'\bmt\b', 'mount', s)
    return re.sub(r'\s+', ' ', s).strip()


def main():
    tt = json.loads(SRC.read_text())
    codes, names, ll = tt['stops'], tt['names'], tt['ll']
    runs = {}
    for r, _, _, _, flat in tt['trips']:
        runs.setdefault(r, Counter())[tuple(codes[i] for i in flat[0::2])] += 1
    routes, shapes = {}, {}
    for r, seqs in sorted(runs.items()):
        stops = sorted({c for s in seqs for c in s if c in ll})
        longest = max(seqs, key=len)
        # (Each distinct run once: a run inside a longer one adds nothing.)
        keep = []
        for s in sorted(seqs, key=len, reverse=True):
            s = [c for c in s if c in ll]
            pairs = set(zip(s, s[1:]))
            if keep and pairs <= set().union(*(set(zip(k, k[1:])) | set(zip(k[1:], k)) for k in keep)):
                continue
            keep.append(s)
        order = [c for c in longest if c in ll]
        if order and order[-1] == tt['penn'] or order and order[-1] == 'HB':
            order.reverse()
        routes[r] = {'name': LINES.get(r, r), 'color': COLOUR, 'text': TEXT, 'stops': stops, 'order': order}
        shapes[r] = [[ll[c] for c in s] for s in keep if len(s) > 1]
    stops = {c: [names.get(c, c), *ll[c]] for c in codes if c in ll}
    key_names = {canon(v[0]): c for c, v in stops.items()}
    for k, c in NAMES.items():
        if c in stops:
            key_names[canon(k)] = c
        else:
            print(f'name {k!r}: no station {c}', file=sys.stderr)
    places = []
    for rx, at, lines in PLACES:
        if not all(c in stops for c in at):
            print(f'place {rx}: no station in {at}', file=sys.stderr)
            continue
        on = lines or [r for r, x in routes.items() if all(c in x['stops'] for c in at)]
        places.append({'re': rx, 'at': at, 'lines': [r for r in on if r in routes]})
    doc = {'version': tt.get('version', ''), 'home': tt['penn'], 'routes': routes, 'stops': stops, 'shapes': shapes,
           'key': {'names': dict(sorted(key_names.items())), 'lines': {canon(k): v for k, v in LINE_NAMES.items()}, 'places': places}}
    OUT.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
    print(f'Wrote {OUT}: {len(routes)} lines, {len(stops)} stations, {sum(map(len, shapes.values()))} paths, '
          f'{len(key_names)} names, {len(LINE_NAMES)} line names, {len(places)} places, {OUT.stat().st_size // 1024} KB')
    for r, x in routes.items():
        print(f"  {r} {x['name']}: {' > '.join(stops[c][0] for c in x['order'])}")


if __name__ == '__main__':
    main()
