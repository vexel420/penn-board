#!/usr/bin/env python3
"""Build docs/alert-key.json: how the MTA's subway alerts name places.

Owner, Dec 29: "go through them all to compile as much data as possible and
then try to send over a master key of sorts to the website", so advisories
worded in ways the board hasn't seen still get a map.

It reads every subway alert the MTA has published (NY Open Data: "MTA Service
Alerts: 2012 - 2020", 3h5b-5ktz, and "Beginning April 2020", 7kct-peq7), finds
the places they name the way the board does (docs/board/maps.js placeNames:
"near 135 St", "between X and Y"), and keeps what the board's own matching
(keyStation: word by word, each word spelled one way) can't place:
  - names: an old or misspelled name -> its station (one for any line, "*",
    or one for each line), from the renames below and, for a spelling a
    letter or two off, the one station on the alert's own lines it's closest
    to (only when it's clearly that one, and every time the same one);
  - places: the bridges and tunnels alerts name, as the stations at their
    ends on each line.

Rebuild now and then (a few minutes; about 200 MB is downloaded and kept in
the cache folder, not in the repository):

    python3 scripts/build-alert-key.py [cache folder]
"""
import difflib, json, re, sys, urllib.parse, urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'alert-key.json'
DATA = json.loads((ROOT / 'docs' / 'subway-data.json').read_text())
STOPS, ROUTES = DATA['stops'], DATA['routes']
SETS = [('3h5b-5ktz', "agency='Subway'"), ('7kct-peq7', "agency='NYCT Subway'")]

# Stations the MTA has renamed, as older alerts write them -> today's name.
RENAMES = {
    '149 St-Grand Concourse': '149 St-Hostos',
    'Christopher St-Sheridan Sq': 'Christopher St-Stonewall',
    'Central Park North (110 St)': '110 St-Malcolm X Plaza',
    'Central Park North-110 St': '110 St-Malcolm X Plaza',
    'Jamaica Center-Parsons/Archer': 'Jamaica Center-York College',
    'Jamaica Center-Parsons Archer': 'Jamaica Center-York College',
    'Parsons/Archer': 'Jamaica Center-York College',
    'Jamaica Ctr': 'Jamaica Center-York College',
    'Jamaica Center': 'Jamaica Center-York College',
    'Cathedral Pkwy-110 St': 'Cathedral Pkwy (110 St)',
    '110 St-Cathedral Pkwy': 'Cathedral Pkwy (110 St)',
    'Bedford Park Blvd-Lehman College': 'Bedford Park Blvd-Lehman College',
    'Willets Point': 'Mets-Willets Point',
    'Flushing Main St': 'Flushing-Main St',
    'Kosciusko St': 'Kosciuszko St',
    'Delancy St-Essex St': 'Delancey St-Essex St',
    'Delancy St': 'Delancey St-Essex St',
    'Broadway Junction': 'Broadway Junction',
    'World Trade Ctr': 'World Trade Center',
    'WTC': 'World Trade Center',
    'Hudson Yards': '34 St-Hudson Yards',
    'Penn Station': '34 St-Penn Station',
    'Penn': '34 St-Penn Station',
    'Times Square': 'Times Sq-42 St',
    'Grand Central': 'Grand Central-42 St',
    'Port Authority': '42 St-Port Authority Bus Terminal',
    'Port Authority Bus Terminal': '42 St-Port Authority Bus Terminal',
    'Union Sq': '14 St-Union Sq',
    'Herald Sq': '34 St-Herald Sq',
    'Columbus Circle': '59 St-Columbus Circle',
    'Barclays Ctr': 'Atlantic Av-Barclays Ctr',
    'Atlantic Terminal': 'Atlantic Av-Barclays Ctr',
    'Stillwell Av': 'Coney Island-Stillwell Av',
    'Coney Island': 'Coney Island-Stillwell Av',
    'Dyre Av': 'Eastchester-Dyre Av',
    'Rockaway Park': 'Rockaway Park-Beach 116 St',
    'Mott Av': 'Far Rockaway-Mott Av',
    'Lefferts Blvd': 'Ozone Park-Lefferts Blvd',
    'Howard Beach': 'Howard Beach-JFK Airport',
    'Sutphin Blvd-Archer Av': 'Sutphin Blvd-Archer Av-JFK Airport',
    'Forest Hills': 'Forest Hills-71 Av',
    'Kew Gardens': 'Kew Gardens-Union Tpke',
    'Union Turnpike': 'Kew Gardens-Union Tpke',
    'Roosevelt Av': 'Jackson Hts-Roosevelt Av',
    'Rego Park': '63 Dr-Rego Park',
    'Middle Village': 'Middle Village-Metropolitan Av',
    'Ditmars Blvd': 'Astoria-Ditmars Blvd',
    'Rockaway Pkwy': 'Canarsie-Rockaway Pkwy',
    'Wakefield': 'Wakefield-241 St',
    'Van Cortlandt Park': 'Van Cortlandt Park-242 St',
    'Pelham Bay': 'Pelham Bay Park',
    'Bay Ridge': 'Bay Ridge-95 St',
    'Brooklyn College': 'Flatbush Av-Brooklyn College',
    'Brooklyn College-Flatbush Av': 'Flatbush Av-Brooklyn College',
    'New Lots': 'New Lots Av',
    'Inwood': 'Inwood-207 St',
    'Main St': 'Flushing-Main St',
    'Lexington Av-63 St': 'Lexington Av/63 St',
    'Lexington Av-59 St': 'Lexington Av/59 St',
    'Lexington Av-53 St': 'Lexington Av/53 St',
    'Lexington-53 St': 'Lexington Av/53 St',
    'Lexington-59 St': 'Lexington Av/59 St',
    'Lexington-63 St': 'Lexington Av/63 St',
    '242 St': 'Van Cortlandt Park-242 St',
    '241 St': 'Wakefield-241 St',
    '116 St-Columbia': '116 St-Columbia University',
    'Newkirk Av': 'Newkirk Av-Little Haiti',
    'Newkirk Plaza': 'Newkirk Plaza',
    'Brooklyn Bridge': 'Brooklyn Bridge-City Hall',
    'Chambers St-WTC': 'Chambers St',
    '21 St-Queens Bridge': '21 St-Queensbridge',
    'Franklin Av-Medgar Evers': 'Franklin Av-Medgar Evers College',
    'President St': 'President St-Medgar Evers College',
    'Eastern Pkwy': 'Eastern Pkwy-Brooklyn Museum',
    '96 St-2 Av': '96 St',
    '86 St-2 Av': '86 St',
    '72 St-2 Av': '72 St',
    '103 St-Central Park W': '103 St',
    '14 St-8 Av': ('14 St', '8 Av'),
    '14 St-6 Av': ('14 St', '6 Av'),
    '5 Av-Bryant Park': ('5 Av', '42 St-Bryant Pk'),
    'Hunterspoint Av': 'Hunters Point Av',
    'Times Sq': 'Times Sq-42 St',
    'Time Sq-42 St': 'Times Sq-42 St',
    '149 St-GC': '149 St-Hostos',
    'Briarwood-Van Wyck Blvd': 'Briarwood',
    '59 St-4 Av': '59 St',
    '59 St-Lexington Av': 'Lexington Av/59 St',
    'Bklyn Bridge': 'Brooklyn Bridge-City Hall',
    'Brooklyn Br': 'Brooklyn Bridge-City Hall',
    '137 St': '137 St-City College',
    'Cortlandt St': {'1': 'WTC Cortlandt', 'R': 'Cortlandt St', 'W': 'Cortlandt St', 'N': 'Cortlandt St'},
    'Jamaica': {'E': 'Jamaica Center-York College', 'J': 'Jamaica Center-York College', 'Z': 'Jamaica Center-York College', 'F': 'Jamaica-179 St'},
    'Astoria': 'Astoria-Ditmars Blvd',
    'Parsons/Archer': 'Jamaica Center-York College',
    'Parsons/Archer Av': 'Jamaica Center-York College',
    'Parsons-Archer/Jamaica Ctr': 'Jamaica Center-York College',
    '7 Av-53 St': {'B': '7 Av', 'D': '7 Av', 'E': '7 Av'},
}
# Bridges and tunnels -> {lines: (station, station)} at its two ends.
# Train yards (owner, Dec 29: "Add yards and splits"). A yard isn't a station,
# so its pin goes on the station its tracks join, on the line named.
YARDS = {
    ('Jamaica Yard',): ('E', 'Briarwood'),
    ('Coney Island Yard', 'Coney Island Yards'): ('F', 'Coney Island-Stillwell Av'),
    ('239 St Yard', '239th St Yard'): ('2', 'Nereid Av'),
    ('240 St Yard', '240 Yard'): ('1', 'Van Cortlandt Park-242 St'),
    ('Westchester Yard', 'Westchester Train Yard', 'Westchester Train Yards', 'Westchester Av Train Yard'): ('6', 'Westchester Sq-E Tremont Av'),
    ('Concourse Yard', 'Concourse Yard storage facility'): ('D', 'Bedford Park Blvd'),
    ('Canarsie Yard',): ('L', 'Canarsie-Rockaway Pkwy'),
    ('Culver Yard', 'Av X Yard'): ('F', 'Avenue X'),
    ('Livonia Yard',): ('3', 'New Lots Av'),
    ('207 St Yard', '207th St Yard', '207 Street Yard'): ('A', 'Inwood-207 St'),
}

PLACES = {
    's(?:outh)? channel bridge': {'A': ('Broad Channel', 'Beach 67 St'), 'H': ('Broad Channel', 'Beach 90 St')},
    'n(?:orth)? channel bridge': {'A': ('Howard Beach-JFK Airport', 'Broad Channel')},
    'manhattan bridge': {'B': ('Grand St', 'DeKalb Av'), 'D': ('Grand St', 'DeKalb Av'), 'N': ('Canal St', 'DeKalb Av'), 'Q': ('Canal St', 'DeKalb Av')},
    'williamsburg bridge': {'J': ('Delancey St-Essex St', 'Marcy Av'), 'M': ('Delancey St-Essex St', 'Marcy Av'), 'Z': ('Delancey St-Essex St', 'Marcy Av')},
    'broadway bridge|harlem river bridge': {'1': ('215 St', 'Marble Hill-225 St')},
    'canarsie (?:tube|tunnel)|14 st (?:tube|tunnel)': {'L': ('1 Av', 'Bedford Av')},
    '60(?:th)? st(?:reet)? (?:tube|tunnel)': {'N': ('Lexington Av/59 St', 'Queensboro Plaza'), 'W': ('Lexington Av/59 St', 'Queensboro Plaza'), 'R': ('Lexington Av/59 St', 'Queens Plaza')},
    '53(?:rd)? st(?:reet)? (?:tube|tunnel)': {'E': ('Lexington Av/53 St', 'Court Sq-23 St'), 'M': ('Lexington Av/53 St', 'Court Sq-23 St')},
    '63(?:rd)? st(?:reet)? (?:tube|tunnel)': {'F': ('Roosevelt Island', '21 St-Queensbridge'), 'M': ('Roosevelt Island', '21 St-Queensbridge'), 'N': ('Lexington Av/63 St', '72 St'), 'Q': ('Lexington Av/63 St', '72 St')},
    'steinway (?:tube|tunnel)': {'7': ('Grand Central-42 St', 'Vernon Blvd-Jackson Av')},
    'cranberry (?:st(?:reet)? )?(?:tube|tunnel)': {'A': ('High St', 'Fulton St'), 'C': ('High St', 'Fulton St')},
    'clark st(?:reet)? (?:tube|tunnel)': {'2': ('Wall St', 'Clark St'), '3': ('Wall St', 'Clark St')},
    'joralemon (?:st(?:reet)? )?(?:tube|tunnel)': {'4': ('Bowling Green', 'Borough Hall'), '5': ('Bowling Green', 'Borough Hall')},
    'montague (?:st(?:reet)? )?(?:tube|tunnel)': {'R': ('Whitehall St-South Ferry', 'Court St'), 'W': ('Whitehall St-South Ferry', 'Court St'), 'N': ('Whitehall St-South Ferry', 'Court St')},
    'rutgers (?:st(?:reet)? )?(?:tube|tunnel)': {'F': ('East Broadway', 'York St')},
    'greenpoint (?:tube|tunnel)': {'G': ('Greenpoint Av', '21 St')},
}

# ---- The board's own reading, in Python (docs/board/maps.js) ----
CANON = [(r'\b(?:avenues?|aves?|avs)\b', 'av'), (r'\b(?:streets?|sts)\b', 'st'), (r'\bsquare\b', 'sq'), (r'\bparkway\b', 'pkwy'), (r'\bpk\b', 'park'),
         (r'\b(?:plz|plaza)\b', 'plaza'), (r'\bboulevard\b', 'blvd'), (r'\broad\b', 'rd'), (r'\bhighway\b', 'hwy'), (r'\bheights\b', 'hts'), (r'\b(?:center|centre)\b', 'ctr'),
         (r'\b(?:junction|jct)\b', 'jct'), (r'\bplace\b', 'pl'), (r'\beast\b', 'e'), (r'\bwest\b', 'w'), (r'\bnorth\b', 'n'), (r'\bsouth\b', 's'), (r'\bfort\b', 'ft'),
         (r'\bmount\b', 'mt'), (r'\blex\b', 'lexington'), (r'\bb ?way\b', 'broadway'), (r'\bwashington\b', 'wash'), (r'\bturnpike\b', 'tpke'), (r'\bdrive\b', 'dr'),
         (r'\bpoint\b', 'pt'), (r'\bmetro tech\b', 'metrotech'), (r'\b(?:yds|yards)\b', 'yards'), (r'\bterminal\b', 'term'), (r'\bcollege\b', 'coll'), (r'\buniversity\b', 'univ'),
         (r'\b(?:station|stn|sta)\b', ' ')]


def canon(s):
    t = ' ' + re.sub(r"[‐-―/\-(),]", ' ', re.sub(r"['’`.]", '', str(s).lower().replace('&', ' and '))) + ' '
    t = re.sub(r'\b(\d+)(?:st|nd|rd|th)\b', r'\1', t)
    t = re.sub(r'\b([nsew])(\d)', r'\1 \2', t)
    for a, b in CANON:
        t = re.sub(a, b, t)
    return re.sub(r'\s+', ' ', t).strip()


NOT_A_PLACE = re.compile(r'^(?:the )?(?:(?:upper|lower|midtown|downtown|n|s|e|w|central|northern|southern)\s+)?(?:manhattan|brooklyn|queens|bronx|staten island|rockaways?|jamaica bay|harlem|midtown|downtown|uptown)(?:\s+and\s+.*)?$')


BORO = r'(?:bklyn|brooklyn|qns|queens|bx|bronx|manh?|manhattan)'


def trim(x):
    x = re.sub(r'\s+[-–—]\s+.*$', '', x)
    x = re.sub(r"(?:\s+(?!(?:st|sts|av|ave|avs|rd|blvd|sq|pl|pkwy)\b)[a-z][\w']*)+$", '', x)
    x = re.sub(r'\s+(?:in|on) (?:both|either) directions?$', '', x, flags=re.I)
    x = re.sub(r'\s+(?:in|on) (?:the )?(?:manhattan|brooklyn|queens|bronx|staten island)$', '', x, flags=re.I)
    x = re.sub(r'\(\s*' + BORO + r'\s*\)', ' ', x, flags=re.I)
    return re.sub(r'(?<=\S)[\s-]+(?:bklyn|bkyln|bkln|qns|bx)$', '', x, flags=re.I).strip()


GENERIC = {'st', 'av', 'rd', 'blvd', 'sq', 'pl', 'pkwy', 'plaza', 'and'}
CW = {i: canon(s[0]).split() for i, s in STOPS.items()}


def line_ids(l):
    return [i for i in ROUTES[l]['normal'] if i in STOPS]


def matched(c, lines):
    """What the board's word-by-word matching finds, or None."""
    words = c.split()
    if any(sorted(CW[i]) == sorted(words) for l in lines for i in line_ids(l)):
        return True
    if not re.match(r'^av [a-z]$', c) and not any(re.search(r'[a-z]{3,}|\d', w) and w not in GENERIC for w in words):
        return None
    for l in lines:
        best = [i for i in line_ids(l) if all(w in CW[i] for w in words)]
        if best:
            return min(best, key=lambda i: len(CW[i]))
    exact = [i for i in STOPS if CW[i] == words]
    return exact[0] if exact else None


BETWEEN = re.compile(r'\bbetween\s+([A-Z0-9][^.,;\n]*?)\s+and\s+([A-Z0-9][^.,;\n]*?)(?=[.,;\n]|$)')
AT = re.compile(r'\b(?:near|at|approaching|outside|by)\s+(?:the\s+)?([A-Z0-9][^.,;\n]*?)(?=\s+(?:station|stop|in|on|and|due|because|while|after)\b|[.,;\n]|$)')
NOT_AFTER = re.compile(r'\b(?:end|ends|ending|terminate|terminates|terminating|turn|turns|platform)\s+$')


def place_names(text):
    t = re.sub(r'\[[^\]]*\]', ' ', text)
    names = [x for m in BETWEEN.finditer(t) for x in m.groups()]
    names += [m.group(1) for m in AT.finditer(t) if not NOT_AFTER.search(t[:m.start()])]
    out = []
    for x in names:
        x = re.sub(r'\s+station$', '', x, flags=re.I).strip()
        if x and not re.search(r'\d:\d\d|\b(am|pm)\b', x, re.I) and len(x) <= 40:
            out.append(x)
    return out


def fetch(cache):
    cache.mkdir(parents=True, exist_ok=True)
    for ds, where in SETS:
        off = 0
        while True:
            f = cache / f'{ds}-{off}.json'
            if not f.exists():
                q = urllib.parse.urlencode({'$select': 'date,status_label,affected,header,description', '$where': where, '$order': 'date', '$limit': 50000, '$offset': off})
                print('downloading', f.name, file=sys.stderr)
                with urllib.request.urlopen(f'https://data.ny.gov/resource/{ds}.json?{q}', timeout=300) as r:
                    f.write_bytes(r.read())
            n = len(json.loads(f.read_text()))
            if n < 50000:
                break
            off += 50000
    for f in sorted(cache.glob('*.json')):
        if re.match(r'^(3h5b-5ktz|7kct-peq7)-\d+\.json$', f.name):
            yield from json.loads(f.read_text())


def main():
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / '.cache' / 'mta-alerts'
    by_name = {s[0]: i for i, s in sorted(STOPS.items())}
    ids_named = defaultdict(list)
    for i, s in STOPS.items():
        ids_named[s[0]].append(i)
    seen, rows = set(), 0
    misses = Counter()                 # (canon name, lines) -> alerts
    for r in fetch(cache):
        text = f"{r.get('header') or ''}\n{r.get('description') or ''}"
        k = text, r.get('affected') or ''
        rows += 1
        if k in seen:
            continue
        seen.add(k)
        lines = [l for l in dict.fromkeys(re.findall(r'\[([A-Z0-9]{1,2})\]', text) + [x.strip() for x in (r.get('affected') or '').split('|')]) if l in ROUTES]
        if not lines:
            continue
        for nm in set(place_names(text)):
            c = canon(trim(nm))
            if not c or NOT_A_PLACE.match(c) or matched(c, lines):
                continue
            misses[(c, tuple(lines))] += 1

    names = {}
    # The renames: on any line.
    # (A name several stations share, 96 St: the one on each line.)
    for old, new in RENAMES.items():
        if isinstance(new, dict):
            e = {l: hit[0] for l, nm in new.items() for hit in [[i for i in line_ids(l) if STOPS[i][0] == nm]] if hit}
            if e:
                names[canon(old)] = e
            continue
        want = new if isinstance(new, tuple) else (new,)
        e = {}
        for nm in want:
            ids = ids_named.get(nm)
            if not ids:
                print(f'rename: no station named {nm!r}', file=sys.stderr)
            elif len(ids) == 1 and len(want) == 1:
                e['*'] = ids[0]
            else:
                for l in ROUTES:
                    hit = [i for i in line_ids(l) if STOPS[i][0] == nm]
                    if hit and l not in e:
                        e[l] = hit[0]
                # (One station complex, its platforms a few steps apart: on any line too.)
                if len(want) == 1 and all(abs(STOPS[i][1] - STOPS[ids[0]][1]) * 111 + abs(STOPS[i][2] - STOPS[ids[0]][2]) * 84 < 0.4 for i in ids):
                    e['*'] = ids[0]
        if e:
            names[canon(old)] = e
    for olds, (l, nm) in YARDS.items():
        hit = [i for i in line_ids(l) if STOPS[i][0] == nm]
        if not hit:
            print(f'yard: no {nm!r} on the {l}', file=sys.stderr)
            continue
        for old in olds:
            names[canon(old)] = {'*': hit[0]}
    # A spelling a letter or two off a station on the alert's own lines.
    votes = defaultdict(Counter)
    for (c, lines), n in misses.items():
        if c in names:
            continue
        for l in lines:
            # (Numbers as written: "7 Av-53 St" isn't 5 Av/53 St.)
            num = sorted(re.findall(r'\d+', c))
            cands = [(difflib.SequenceMatcher(None, c, ' '.join(CW[i])).ratio(), i) for i in line_ids(l) if sorted(re.findall(r'\d+', ' '.join(CW[i]))) == num]
            cands.sort(reverse=True)
            if cands and cands[0][0] >= 0.9 and (len(cands) < 2 or cands[1][0] < cands[0][0] - 0.08):
                votes[c][(l, cands[0][1])] += n
    for c, v in votes.items():
        if len({STOPS[i][0] for (_, i) in v}) == 1:
            names[c] = {l: i for (l, i) in v}
    places = []
    for pat, at in PLACES.items():
        got = {}
        for l, ends in at.items():
            ids = []
            for e in ends:
                hit = [i for i in line_ids(l) if STOPS[i][0] == e]
                if not hit:
                    print(f'place {pat}: no {e!r} on the {l}', file=sys.stderr)
                ids += hit[:1]
            if len(ids) == 2:
                got[l] = ids
        places.append({'re': pat, 'at': got})
    OUT.write_text(json.dumps({'built': 'MTA subway alerts on NY Open Data, 2012 on', 'names': dict(sorted(names.items())), 'places': places}, separators=(',', ':')) + '\n')
    left = Counter()
    for (c, lines), n in misses.items():
        if c not in names:
            left[c] += n
    print(f'{rows} alerts, {len(seen)} different; {sum(misses.values())} names the board\'s matching misses, {sum(n for (c, _), n in misses.items() if c in names)} now in the key', file=sys.stderr)
    print(f'{len(names)} names and {len(places)} bridges and tunnels -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)', file=sys.stderr)
    print('Still not placed, most often:', ', '.join(f'{c} ({n})' for c, n in left.most_common(40)), file=sys.stderr)


if __name__ == '__main__':
    main()
