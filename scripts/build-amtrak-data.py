#!/usr/bin/env python3
"""Build docs/amtrak-data.json: Amtrak's lines and stations from Washington to
Boston, Albany and Harrisburg, and the key to the places its notices name, for
the map of an Amtrak notice on the Penn Station board.

Owner, Dec 29: "What about Amtrak? Perhaps we can add that to the queue of work
too?", after the keys for PATH and NJ Transit. Amtrak has no public alert feed;
its notices come one train at a time (the community Amtraker feed), e.g. "Train
171 is delayed due to police activity near Newark". The same form as
docs/njt-data.json, so the board reads both the same way (maps.js railKeyModel).

    python3 scripts/build-amtrak-data.py

From docs/amtrak-timetable.json (scripts/build-amtrak-timetable.py, Amtrak's own
GTFS), so it is rebuilt right after it. Lines are drawn station to station: the
timetable has no track shapes worth the size.
"""
import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
SRC, OUT = DOCS / 'amtrak-timetable.json', DOCS / 'amtrak-data.json'


def canon(x):
    """A name as the key writes it (maps.js njtCanon does the same)."""
    x = x.lower().replace('&', ' & ')
    x = re.sub(r'[-/.,]', lambda m: '' if m.group() == '.' else ' ', x)
    x = re.sub(r'\bst\b', 'street', x)
    x = re.sub(r'\bave?\b', 'avenue', x)
    x = re.sub(r'\bjct\b|\bjunc\b', 'junction', x)
    x = re.sub(r'\bmt\b', 'mount', x)
    return ' '.join(x.split())


# Other names riders and Amtrak use for its stations. ("Newark" alone is left
# out: Newark Penn, Newark Airport and Newark, Delaware are all stations.)
NAMES = {
    'NYP': ['new york', 'new york penn', 'penn station', 'penn station new york', 'nyp', 'moynihan', 'moynihan train hall', 'new york penn station'],
    'NWK': ['newark penn', 'newark penn station', 'newark nj'],
    'EWR': ['newark airport', 'newark liberty airport', 'newark liberty international airport'],
    'NRK': ['newark delaware', 'newark de'],
    'PHL': ['philadelphia', '30th street', '30th street station', 'philadelphia 30th street station', 'william h gray iii 30th street station'],
    'PHN': ['north philadelphia'],
    'WAS': ['washington', 'washington dc', 'washington union station', 'union station washington', 'dc'],
    'BAL': ['baltimore', 'baltimore penn', 'baltimore penn station'],
    'BWI': ['bwi', 'bwi airport', 'bwi thurgood marshall airport'],
    'BOS': ['boston', 'south station', 'boston south station'],
    'BBY': ['back bay', 'boston back bay'],
    'NHV': ['new haven', 'new haven union station'],
    'STS': ['state street', 'new haven state street'],
    'ALB': ['albany', 'rensselaer', 'albany rensselaer'],
    'TRE': ['trenton', 'trenton transit center'],
    'PJC': ['princeton junction'],
    'MET': ['metropark', 'iselin'],
    'NBK': ['new brunswick'],
    'WIL': ['wilmington', 'joseph r biden jr railroad station', 'wilmington de'],
    'PVD': ['providence'],
    'RTE': ['route 128', 'westwood'],
    'CRT': ['croton harmon', 'croton'],
    'HAR': ['harrisburg'],
    'SPG': ['springfield', 'springfield union station'],
    'WOR': ['worcester'],
    'KIN': ['kingston', 'kingston ri'],
    'MID': ['middletown pa'],
}
# The NEC, as riders call it, and Amtrak's line names.
NEC = ['Acela', 'Northeast Regional', 'Keystone Service', 'Crescent', 'Silver Meteor', 'Silver Star', 'Capitol Limited', 'Cardinal', 'Carolinian', 'Palmetto', 'Floridian', 'Pennsylvanian', 'Vermonter']
LINE_NAMES = {'nec': NEC, 'northeast corridor': NEC, 'acela express': ['Acela'], 'regional': ['Northeast Regional'],
              'keystone': ['Keystone Service'], 'keystone corridor': ['Keystone Service', 'Pennsylvanian'],
              'empire': ['Empire Service', 'Lake Shore Limited', 'Maple Leaf', 'Adirondack', 'Ethan Allen Express'],
              'empire corridor': ['Empire Service', 'Lake Shore Limited', 'Maple Leaf', 'Adirondack', 'Ethan Allen Express'],
              'hartford line': ['Amtrak Hartford Line'], 'springfield shuttle': ['Amtrak Hartford Line']}
# Bridges and tunnels its notices name, by the stations either side (each pair
# that a line stops at; a line uses the first pair it has both of). Well known
# and sure only.
EMPIRE = LINE_NAMES['empire']
PLACES = [
    ('north river tunnels?|hudson river tunnels?|hudson tunnels?', ['NYP', 'NWK'], NEC),
    ('north river tunnels?|hudson river tunnels?|hudson tunnels?', ['NYP', 'EWR'], NEC),
    ('portal bridge', ['NYP', 'NWK'], NEC),
    ('east river tunnels?|hell gate bridge|hell gate', ['NYP', 'NRO'], NEC),
    ('east river tunnels?|hell gate bridge|hell gate', ['NYP', 'STM'], NEC),
    ('spuyten duyvil(?: bridge)?|empire connection', ['NYP', 'YNY'], EMPIRE),
    ('spuyten duyvil(?: bridge)?|empire connection', ['NYP', 'CRT'], EMPIRE),
    ('susquehanna river bridge|susquehanna bridge', ['ABE', 'NRK'], NEC),
    ('susquehanna river bridge|susquehanna bridge', ['BAL', 'WIL'], NEC),
    ('connecticut river bridge', ['OSB', 'NLC'], NEC),
    ('connecticut river bridge', ['NHV', 'NLC'], NEC),
    ('b ?& ?p tunnel|baltimore (?:and|&) potomac tunnel|frederick douglass tunnel', ['BAL', 'BWI'], NEC),
    ('b ?& ?p tunnel|baltimore (?:and|&) potomac tunnel|frederick douglass tunnel', ['BAL', 'WAS'], NEC),
]


def main():
    T = json.loads(SRC.read_text())
    stops, names, ll = T['stops'], T['names'], T['ll']
    # Each line's longest run of stations, in order, as its order; all it calls at.
    lines = {}
    for trip in T['trips']:
        name, calls = trip[0], trip[4]
        order = [stops[calls[i]] for i in range(0, len(calls), 2)]
        cur = lines.setdefault(name, {'order': [], 'all': set()})
        cur['all'].update(order)
        if len(order) > len(cur['order']):
            cur['order'] = order
    routes, shapes = {}, {}
    for name, v in sorted(lines.items()):
        # (A long-distance train's stops in the region; one in each direction is enough.)
        order = [s for s in v['order'] if s in ll]
        if len(order) < 2:
            continue
        routes[name] = {'name': name, 'color': '#1c7a8c', 'text': '#FFFFFF', 'stops': sorted(v['all']), 'order': order}
        shapes[name] = [[ll[s] for s in order]]
    used = {s for r in routes.values() for s in r['stops']}
    key_names = {}
    for code in used:
        key_names[canon(names[code])] = code
        key_names[canon(re.sub(r'\s+(?:station|union station|penn station)$', '', names[code], flags=re.I))] = code
    for code, extra in NAMES.items():
        if code in used:
            for x in extra:
                key_names[canon(x)] = code
    key_names.pop('newark', None)
    key_lines = {canon(n): [n] for n in routes}
    for k, v in LINE_NAMES.items():
        key_lines[canon(k)] = [r for r in v if r in routes]
    places = [{'re': re_, 'at': at, 'lines': [r for r in lns if r in routes and all(s in routes[r]['stops'] for s in at)]} for re_, at, lns in PLACES]
    doc = {
        'version': T.get('version', ''), 'home': 'NYP', 'routes': routes,
        'stops': {s: [names[s], ll[s][0], ll[s][1]] for s in sorted(used) if s in ll},
        'shapes': shapes,
        'key': {'names': dict(sorted(key_names.items())), 'lines': dict(sorted(key_lines.items())), 'places': [p for p in places if p['lines']]},
    }
    OUT.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
    print(f'Wrote {OUT}: {len(routes)} lines, {len(doc["stops"])} stations, {len(key_names)} names, {len(doc["key"]["places"])} places, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
