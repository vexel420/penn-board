#!/usr/bin/env python3
"""Build docs/path-schedule.json: PATH's timetable for trains leaving 33 St.
And docs/path-timetable.json: every PATH train, with its time at each station
(Where to, route me step 4: docs/board/where.js).

The board shows these scheduled times when live PATH times aren't available
(always on the GitHub Pages version, which can't read PATH's live feed).

The timetables come straight from PATH's own schedule pages, which are kept
up to date (PATH's GTFS file stopped being updated in 2025):
  weekday  https://www.panynj.gov/path/en/schedules-maps/weekday-schedules.html
  weekend  https://www.panynj.gov/path/en/schedules-maps/weekend-schedules.html
  (the pages' data is read from their ".model.json" versions)

Run it again whenever PATH changes its timetable:

    python3 scripts/build-path-schedule.py

Only the regular weekday, Saturday and Sunday timetables are used. The weekend
page also carries old special-weekend pages (for construction), which are skipped.
"""
import html, json, re, sys, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'path-schedule.json'
OUT_TT = Path(__file__).resolve().parent.parent / 'docs' / 'path-timetable.json'
BASE = 'https://www.panynj.gov/content/path/en/schedules-maps/'
# PATH's accessibility page: "PATH's elevator-accessible stations are ...".
ACCESS = 'https://www.panynj.gov/content/path/en/accessibility.model.json'
COLORS = {'Journal Square': '#ff9900', 'Hoboken': '#4d92fb', 'Journal Square via Hoboken': '#ff9900'}
TIME = re.compile(r'^(\d{1,2}):(\d{2})\s*([AP])\.?M\.?$', re.I)


def fetch(page):
    req = urllib.request.Request(BASE + page + '.model.json', headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def clean(cell):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', cell))).strip()


def tables_in(node):
    """Every timetable table (as HTML) in a page's component tree, in order."""
    out = []
    if isinstance(node, dict):
        text = node.get('text')
        if isinstance(text, str):
            out += re.findall(r'<table.*?</table>', text, flags=re.S)
        for v in node.values():
            if isinstance(v, (dict, list)):
                out += tables_in(v)
    elif isinstance(node, list):
        for v in node:
            out += tables_in(v)
    return out


def find(node, test):
    """Components in the tree matching test()."""
    out = []
    if isinstance(node, dict):
        if test(node):
            out.append(node)
        for v in node.values():
            if isinstance(v, (dict, list)):
                out += find(v, test)
    elif isinstance(node, list):
        for v in node:
            out += find(v, test)
    return out


def from_33st(tables):
    """Departures from 33 St in these tables, as (minutes after midnight, destination)."""
    trips = []
    for t in tables:
        heads = [clean(h).lower() for h in re.findall(r'<b>(.*?)</b>', t, flags=re.S)]
        if not heads or not heads[0].startswith('33 st'):
            continue
        if any(h.startswith('hoboken') for h in heads[1:]) and not any('arrival at hoboken' in h for h in heads):
            dest = 'Journal Square via Hoboken'
        elif any('arrival at hoboken' in h for h in heads):
            dest = 'Hoboken'
        elif any('jsq' in h or 'journal' in h or 'grove' in h for h in heads):
            dest = 'Journal Square'
        else:
            continue
        for row in re.findall(r'<tr.*?</tr>', t, flags=re.S):
            cells = re.findall(r'<td.*?>(.*?)</td>', row, flags=re.S)
            if not cells:
                continue
            m = TIME.match(clean(cells[0]))
            if not m:
                continue
            h, mi, ap = int(m.group(1)) % 12, int(m.group(2)), m.group(3).upper()
            trips.append((h * 60 + mi + (720 if ap == 'P' else 0), dest))
    return sorted(set(trips))


# ---------- every train (path-timetable.json) ----------
# PATH's stations: the codes the boards use (docs/board/maps.js PATH_STATIONS),
# with the same names and places.
STATIONS = {
    'NWK': ('Newark Penn Station', 40.7347, -74.1640), 'HAR': ('Harrison', 40.7390, -74.1558),
    'JSQ': ('Journal Square', 40.7331, -74.0628), 'GRV': ('Grove St', 40.7197, -74.0430),
    'EXP': ('Exchange Place', 40.7164, -74.0329), 'WTC': ('World Trade Center', 40.7118, -74.0110),
    'NEW': ('Newport', 40.7268, -74.0340), 'HOB': ('Hoboken', 40.7352, -74.0291),
    'CHR': ('Christopher St', 40.7330, -74.0071), '09S': ('9 St', 40.7342, -73.9989),
    '14S': ('14 St', 40.7374, -73.9969), '23S': ('23 St', 40.7429, -73.9929), '33S': ('33 St', 40.7489, -73.9883),
}
# The tables' column heads ("Grove St. Departure", "Arrival at WTC"), and the
# accessibility page's names ("Grove Street", "33 Street").
COLUMN = {
    'newark': 'NWK', 'harrison': 'HAR', 'jsq': 'JSQ', 'journal square': 'JSQ', 'grove st': 'GRV', 'grove street': 'GRV',
    'exchange': 'EXP', 'exchange place': 'EXP', 'exchange pl': 'EXP', 'wtc': 'WTC', 'world trade center': 'WTC',
    'newport': 'NEW', 'hoboken': 'HOB', 'chris st': 'CHR', 'christopher st': 'CHR', 'christopher street': 'CHR',
    '9 st': '09S', '9 street': '09S', '14 st': '14S', '14 street': '14S', '23 st': '23S', '23 street': '23S',
    '33 st': '33S', '33 street': '33S',
}
# PATH's lines, as its map draws them (maps.js PATH_LINES); the Journal
# Square-33 St trains by way of Hoboken (nights and weekends) are their own.
ROUTES = {
    'NWK-WTC': {'name': 'Newark–World Trade Center', 'color': '#D93A30'},
    'HOB-WTC': {'name': 'Hoboken–World Trade Center', 'color': '#65C100'},
    'JSQ-33': {'name': 'Journal Square–33 St', 'color': '#FF9900'},
    'HOB-33': {'name': 'Hoboken–33 St', 'color': '#4D92FB'},
    'JSQ-33H': {'name': 'Journal Square–33 St (via Hoboken)', 'color': '#FF9900'},
}
SVC = ['weekday', 'saturday', 'sunday']


def column(head):
    h = re.sub(r'\b(departure|arrival at)\b', ' ', clean(head).lower().replace('.', ''))
    return COLUMN.get(re.sub(r'\s+', ' ', h).strip())


def route_of(codes):
    s = set(codes)
    if 'WTC' in s:
        return 'NWK-WTC' if s & {'NWK', 'HAR', 'JSQ'} else 'HOB-WTC' if 'HOB' in s else None
    if '33S' in s or '23S' in s or '14S' in s:
        if 'JSQ' in s or 'GRV' in s:
            return 'JSQ-33H' if 'HOB' in s else 'JSQ-33'
        return 'HOB-33' if 'HOB' in s else None
    return None


def trains_in(tables, sv):
    """Each train in these tables: (route, head, service, [(station, minutes after midnight), ...])."""
    out = []
    for t in tables:
        rows = re.findall(r'<tr.*?</tr>', t, flags=re.S)
        head_row = next((r for r in rows if re.search(r'departure', clean(r), re.I)), None)
        if not head_row:
            continue
        cols = [column(c) for c in re.findall(r'<td.*?>(.*?)</td>', head_row, flags=re.S)]
        if len(cols) < 2 or not all(cols):
            continue  # (a table of something else, or a station this build doesn't know: skipped)
        for row in rows[rows.index(head_row) + 1:]:
            cells = [clean(c) for c in re.findall(r'<td.*?>(.*?)</td>', row, flags=re.S)]
            if len(cells) != len(cols):
                continue
            calls, last = [], -1
            for code, cell in zip(cols, cells):
                m = TIME.match(cell)
                if not m:
                    continue  # ("---": the train doesn't stop there)
                h, mi, ap = int(m.group(1)) % 12, int(m.group(2)), m.group(3).upper()
                t_ = h * 60 + mi + (720 if ap == 'P' else 0)
                while t_ < last:  # (past midnight)
                    t_ += 1440
                calls.append((code, t_))
                last = t_
            if len(calls) < 2:
                continue
            codes = [c for c, _ in calls]
            route = route_of(codes)
            if not route:
                continue
            end = STATIONS[codes[-1]][0]
            out.append((route, f'{end} via Hoboken' if route == 'JSQ-33H' else end, sv, tuple(calls)))
    return out


def step_free():
    """PATH's elevator-accessible stations, from its accessibility page; None if it can't be read."""
    try:
        req = urllib.request.Request(ACCESS, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=60) as r:
            page = json.load(r)
    except Exception as e:  # (kept from the last build instead)
        print(f'PATH accessibility page: {e}', file=sys.stderr)
        return None
    text = ' '.join(clean(n['text']) for n in find(page, lambda n: isinstance(n.get('text'), str)))
    m = re.search(r'elevator-accessible stations are (.+?)\.', text)
    if not m:
        print('PATH accessibility page: the list of elevator-accessible stations was not found', file=sys.stderr)
        return None
    names = [x.strip() for x in re.split(r',\s*(?:and\s+)?|\s+and\s+', m.group(1)) if x.strip()]
    codes = [COLUMN.get(re.sub(r'\s+', ' ', n.lower().replace('.', ''))) for n in names]
    for n, c in zip(names, codes):
        if not c:
            print(f'PATH accessibility page: unknown station "{n}"', file=sys.stderr)
    return sorted({c for c in codes if c})


def write_timetable(weekday_page, weekend_lists, published):
    trains = trains_in(tables_in(weekday_page), 0)
    for i, lst in enumerate(weekend_lists):
        trains += trains_in(tables_in(lst), i + 1)
    trains = sorted(set(trains), key=lambda x: (x[2], x[0], x[3][0][1], x[3][0][0]))
    for sv in range(3):
        if not any(x[2] == sv for x in trains):
            sys.exit(f'No {SVC[sv]} PATH trains found: PATH may have changed its pages.')
    stops = sorted({c for x in trains for c, _ in x[3]}, key=list(STATIONS).index)
    ix = {c: i for i, c in enumerate(stops)}
    ada = step_free()
    if ada is None and OUT_TT.exists():
        ada = json.loads(OUT_TT.read_text()).get('ada', [])
    doc = {
        'source': 'PATH schedule pages, panynj.gov',
        'published': published,
        'adaSource': 'PATH’s accessibility page, panynj.gov: its elevator-accessible stations',
        'stops': stops,
        'svc': SVC,
        'names': {c: STATIONS[c][0] for c in stops},
        'll': {c: [STATIONS[c][1], STATIONS[c][2]] for c in stops},
        'ada': ada or [],
        'routes': ROUTES,
        # [route, head, train (PATH's have no numbers), service, [stop, minutes after midnight, ...]]
        'trips': [[route, head, '', sv, [v for c, t in calls for v in (ix[c], t)]] for route, head, sv, calls in trains],
    }
    OUT_TT.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False))
    n = {SVC[sv]: sum(1 for x in trains if x[2] == sv) for sv in range(3)}
    print(f'Wrote {OUT_TT}: {n} trains; step-free {doc["ada"]}.')


def effective(page):
    text = ' '.join(clean(n['text']) for n in find(page, lambda n: isinstance(n.get('text'), str)))
    m = re.search(r'Effective\s+([A-Z][a-z]+ \d{1,2}, \d{4})', text)
    return m.group(1) if m else ''


def main():
    weekday_page = fetch('weekday-schedules')
    weekend_page = fetch('weekend-schedules')
    days = {'weekday': from_33st(tables_in(weekday_page))}
    # The regular weekend timetables are the accordion lists titled "Saturday
    # Schedule" and "Sunday Schedule"; dated lists belong to old special weekends.
    weekend_lists = []
    for day in ('saturday', 'sunday'):
        lists = find(weekend_page, lambda n: str(n.get('title', '')).lower().startswith(day + ' schedule'))
        days[day] = from_33st(tables_in(lists[0])) if lists else []
        weekend_lists.append(lists[0] if lists else {})
    for day, trips in days.items():
        if not trips:
            sys.exit(f'No {day} departures from 33 St found: PATH may have changed its pages.')
    doc = {
        'station': '33 St',
        'source': 'PATH schedule pages, panynj.gov',
        'published': f"Weekday timetable effective {effective(weekday_page)}" if effective(weekday_page) else '',
        'validUntil': '',  # PATH's pages give no end date
        'days': {day: [{'t': t, 'to': dest, 'color': COLORS[dest]} for t, dest in trips] for day, trips in days.items()},
    }
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    summary = ', '.join(f"{day} {len(t)}" for day, t in days.items())
    print(f'Wrote {OUT}: {summary} departures from 33 St. {doc["published"]}')
    write_timetable(weekday_page, weekend_lists, doc['published'])


if __name__ == '__main__':
    main()
