#!/usr/bin/env python3
"""Starter for a new subway board (owner, Dec 5: priority 6).

Does the copy-and-edit part of adding a subway-only board, the way Canal St,
W 4 St and the others were added on Dec 4:

  1. docs/<id>.html     copied from docs/can.html with the new id, name and
                        kicker (and a plain theme until one is designed)
  2. docs/hub.js        a new hub entry at the end of the list: stations,
                        lines, live-data feeds and notice filter worked out
                        from the lines; directions and buses left as TODOs
  3. docs/style.css     a theme stub (body.hub-<id> colours, masthead, flip tiles)
  4. lists of boards    tests/smoke.test.js (board list, side-by-side list and
                        frame regex), tests/airport.test.js, docs/board/README.md,
                        and the cache-stamp command in HANDOFF.md

It doesn't guess what it can't know: each direction's words ("Uptown and the
Bronx"), buses, entrances or the design. Those are marked TODO in hub.js and
printed at the end, with the data rebuilds to run.

Usage:
  scripts/new-subway-board.py ID "Name" --code ABC --ll 40.7,-73.9 \\
      --station 'A27=A,C,E:8 Av line' --station '127=1,2,3:7 Av line' \\
      [--kicker "Manhattan · Neighborhood"] [--walk 4] [--dry-run]

ID: a few lowercase letters (the page name). --station: a GTFS parent stop
id (stops.txt in the MTA's gtfs_subway.zip), its lines, and optionally the
platform's name. --code: the three-letter tab code. --ll: where the station is.
"""
import argparse, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
TEMPLATE = 'can'  # a plain subway board: no PATH, no railroads

# Which MTA live feed carries each line (nyct%2F<feed>).
FEED = {**{x: 'gtfs' for x in ['1', '2', '3', '4', '5', '6', '7', 'GS', 'S']},
        **{x: 'gtfs-ace' for x in ['A', 'C', 'E', 'H', 'FS']},
        **{x: 'gtfs-bdfm' for x in ['B', 'D', 'F', 'M']},
        'G': 'gtfs-g', 'J': 'gtfs-jz', 'Z': 'gtfs-jz', 'L': 'gtfs-l',
        **{x: 'gtfs-nqrw' for x in ['N', 'Q', 'R', 'W']}, 'SI': 'gtfs-si'}
FEED_ORDER = ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-l', 'gtfs-nqrw', 'gtfs-si']


def die(msg):
    sys.exit(f'new-subway-board: {msg}')


def parse_args(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('id')
    ap.add_argument('name')
    ap.add_argument('--code', required=True, help='three-letter tab code, e.g. JAY')
    ap.add_argument('--ll', required=True, help='lat,lon of the station')
    ap.add_argument('--station', action='append', required=True, help="'STOPID=L1,L2[:platform name]'")
    ap.add_argument('--kicker', default='', help='small line above the name, e.g. "Brooklyn · Downtown"')
    ap.add_argument('--walk', type=int, default=4, help='minutes between the platforms furthest apart (shown as is; check it)')
    ap.add_argument('--dry-run', action='store_true', help='print what would change, write nothing')
    a = ap.parse_args(argv)
    if not re.fullmatch(r'[a-z][a-z0-9]{1,7}', a.id):
        die('ID must be 2-8 lowercase letters or digits, starting with a letter')
    if not re.fullmatch(r'[A-Z0-9]{2,4}', a.code):
        die('--code must be 2-4 capital letters or digits')
    try:
        a.lat, a.lon = (float(x) for x in a.ll.split(','))
    except ValueError:
        die('--ll must be "lat,lon"')
    a.stations = []
    for s in a.station:
        m = re.fullmatch(r'([A-Z0-9]+)=([A-Z0-9,]+)(?::(.+))?', s.strip())
        if not m:
            die(f'--station {s!r}: want STOPID=L1,L2[:platform name]')
        lines = m.group(2).split(',')
        bad = [x for x in lines if x not in FEED]
        if bad:
            die(f'--station {s!r}: unknown line(s) {bad}')
        a.stations.append((m.group(1), lines, (m.group(3) or '').strip()))
    return a


def js(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def hub_entry(a):
    lines = [x for _, ls, _ in a.stations for x in ls]
    feeds = sorted({FEED[x] for x in lines}, key=FEED_ORDER.index)
    ids = [sid for sid, _, _ in a.stations]
    q = a.name.replace(' ', '+')
    st = ',\n'.join(f"        {{ id: {js(sid)}, lines: [{', '.join(js(x) for x in ls)}]{f', platform: {js(pl)}' if pl else ''} }}" for sid, ls, pl in a.stations)
    dirs = ', '.join(f"{js(sid) if not sid.isdigit() else sid}: {{ N: 'TODO uptown words', S: 'TODO downtown words' }}" for sid in ids)
    return f"""    // {a.name} (made by scripts/new-subway-board.py; fill in the TODOs).
    {a.id}: {{
      tab: {{ code: {js(a.code)}, serves: {js('Subway ' + ' '.join(dict.fromkeys(lines)))}, label: {js(a.name)}, bg: '#1d2430', ink: '#f2f4f7', stripe: '#8a94a6' }},
      platCols: [[{', '.join(js(x) for x in ids)}]],
      id: {js(a.id)}, page: {js(a.id + '.html')}, name: {js(a.name)}, short: {js(a.name)}, kicker: {js(a.kicker)}, title: {js(a.name)}, subwayTab: 'subway',
      ll: [{a.lat}, {a.lon}],
      directions: {{ google: 'https://www.google.com/maps/dir/?api=1&origin={q}+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr={q}+Station+New+York&dirflg=r' }},
      layout: 'subway', mainLabel: 'subway',
      stations: [
{st}],
      subwayName: {js(a.name)}, subwayWalk: {a.walk},
      dirs: {{ {dirs} }},
      subwayFeeds: [{', '.join(js(f) for f in feeds)}], subwayAlerts: {js('subway-lines?lines=' + ','.join(dict.fromkeys(lines)) + '&stops=' + ','.join(ids))},
      rails: [], path: false, buses: true,
      elevatorStations: [{js(a.name)}], // TODO: the MTA's name(s) for it in the elevator feed (penn-elevators build)
      eventVenues: /^$/,
      busStops: [
        // TODO: nearby MTA Bus Time stops, in the same form as the other hubs' busStops (stop code, ll, lines, label, where)
      ],
    }},
"""


def theme(a):
    i = a.id
    return f"""/* {a.name}: plain starter theme (scripts/new-subway-board.py). TODO: design. */
body.hub-{i} {{ --enamel: #11151c; --enamel-2: #181d26; --enamel-3: #202733; --line: #303949; --gold: #f2c879; --dim: #b4bbc8; }}
.hub-{i} .mast {{ background: linear-gradient(180deg, #2a3242, #1d2430); border-bottom: 0; overflow: hidden; }}
.hub-{i} .mast h1 {{ font-family: "Archivo", sans-serif; font-weight: 800; color: #f2f4f7; }}
.hub-{i} .mast-kicker {{ font-family: "Archivo", sans-serif; font-weight: 700; color: #c9d0dc; letter-spacing: .2em; }}
.hub-{i} .mast .clock {{ color: #f2f4f7; }}
.hub-{i} .mast-flip .f, .hub-{i}.flipboard .clock .f {{ --tile: #1d2430; --tile-top: #283142; --seam: #0b0e14; color: #f2f4f7; }}
.hub-{i} .mast-flip {{ font-family: "Archivo", sans-serif; }}
"""


def page(a):
    src = (DOCS / f'{TEMPLATE}.html').read_text()
    t = TEMPLATE
    out = src
    # Theme-specific bits of the template: fonts, colour, comment.
    out = re.sub(r'<meta name="theme-color" content="[^"]*">', '<meta name="theme-color" content="#1d2430">', out)
    out = re.sub(r'&family=Noto\+Serif:[^&"]*', '', out)
    out = re.sub(r'<!-- Canal St[^>]*-->', f'<!-- {a.name}: starter theme (scripts/new-subway-board.py). -->', out)
    out = out.replace('Canal Board', f'{a.name} Board')
    out = out.replace('Manhattan · Chinatown', a.kicker)
    out = out.replace('Canal St', a.name)
    out = re.sub(rf'\bhub-{t}\b', f'hub-{a.id}', out)
    out = re.sub(rf"(HUB_ID\s*=\s*['\"]){t}(['\"])", rf'\g<1>{a.id}\2', out)
    out = re.sub(rf'\b{t}\.html\b', f'{a.id}.html', out)
    left = [m for m in re.findall(r'.{0,40}(?:Canal|Chinatown|\bcan\b).{0,40}', out) if 'canonical' not in m]
    return out, left


def edit(path, fn, changes, dry):
    p = ROOT / path
    old = p.read_text()
    new = fn(old)
    if new == old:
        die(f'{path}: nothing changed (has the format moved?)')
    changes.append(path)
    if not dry:
        p.write_text(new)


def add_to_list(text, pattern, add, path):
    m = re.search(pattern, text)
    if not m:
        die(f'{path}: list not found ({pattern})')
    return text[:m.end()] + add + text[m.end():]


def main(argv):
    a = parse_args(argv)
    if (DOCS / f'{a.id}.html').exists():
        die(f'docs/{a.id}.html already exists')
    hub = (DOCS / 'hub.js').read_text()
    if re.search(rf'^ {{4}}{a.id}: \{{', hub, re.M):
        die(f'hub.js already has a hub "{a.id}"')
    for sid, _, _ in a.stations:
        if re.search(rf"\{{ id: '{sid}', lines:", hub):
            print(f'note: station {sid} is on another board too (fine for a shared complex)')
    changes = []

    html, left = page(a)
    changes.append(f'docs/{a.id}.html (new)')
    if not a.dry_run:
        (DOCS / f'{a.id}.html').write_text(html)

    # hub.js: before the closing "  };" of the HUBS object.
    edit('docs/hub.js', lambda s: re.sub(r'\n  \};\n(  const id = )', '\n' + hub_entry(a).rstrip('\n') + r'\n  };\n\1', s, count=1), changes, a.dry_run)
    # style.css: after the last per-hub flip-tile line, so it sits with the themes.
    edit('docs/style.css', lambda s: re.sub(r'(\.hub-wtc \.mast-flip, [^\n]*\n)', lambda m: m.group(1) + theme(a), s, count=1), changes, a.dry_run)
    # tests/smoke.test.js: board list, side-by-side page list, frame regex.
    # (Each after the list's last board, whichever it is, so the script can be
    # run for several boards in a row: Dec 7, it had looked for "wtc".)
    page_ = f"'{a.id}.html'"
    def smoke(s):
        last = list(re.finditer(r"\{ page: '\w+\.html', name: [^\n]*?, main: '[^']*' \},\n", s))
        if not last:
            die('tests/smoke.test.js: board list not found')
        s = s[:last[-1].end()] + f"  {{ page: '{a.id}.html', name: {js(a.name)}, main: '#subway' }},\n" + s[last[-1].end():]
        s = re.sub(r"(for \(const page of \['index\.html'[^\]]*)\]", lambda m: m.group(1) + f', {page_}]', s, count=1)
        return re.sub(r"(\(index\|[a-z0-9|]+)\)\\\.html/", lambda m: m.group(1) + f'|{a.id})\\.html/', s, count=1)
    edit('tests/smoke.test.js', smoke, changes, a.dry_run)
    edit('tests/airport.test.js', lambda s: re.sub(r"(const BOARDS = \[[^\]]*)\];", lambda m: m.group(1) + f', {page_}];', s, count=1), changes, a.dry_run)
    edit('docs/board/README.md', lambda s: re.sub(r"(Every board page \(index, [a-z0-9, ]+)\)", lambda m: m.group(1) + f', {a.id})', s, count=1), changes, a.dry_run)
    edit('HANDOFF.md', lambda s: re.sub(r"(docs/wtc\.html(?: docs/[a-z0-9]+\.html)*)`", lambda m: m.group(1) + f' docs/{a.id}.html`', s, count=1), changes, a.dry_run)

    print(('Would change' if a.dry_run else 'Changed') + ':\n  ' + '\n  '.join(changes))
    if left:
        print('\nCheck these leftovers from the template page:\n  ' + '\n  '.join(left[:10]))
    print(f"""
Still to do by hand (not guessed):
  - docs/hub.js "{a.id}": each direction's words (dirs, now "TODO ..."), the
    tab colours, nearby MTA bus stops, the elevator station name(s); check
    subwayWalk ({a.walk} min) and the platform names.
  - A design for the theme in docs/style.css (body.hub-{a.id}) and docs/{a.id}.html.
  - Add {a.id}.html to the cache-stamp command you use (HANDOFF.md has it now).
Then rebuild the data that covers every hub (scripts/hubs.py reads hub.js):
  python3 scripts/build-subway-data.py gtfs_subway.zip
  python3 scripts/build-subway-guide.py gtfs_subway.zip
  python3 scripts/build-airport-buses.py gtfs_subway.zip gtfs_q.zip gtfs_b.zip gtfs_busco.zip gtfs_m.zip
  python3 scripts/build-subway-bus-links.py gtfs_subway.zip gtfs_bx.zip gtfs_m.zip gtfs_q.zip gtfs_b.zip gtfs_si.zip gtfs_busco.zip
  python3 scripts/build-bus-hours.py gtfs_m.zip gtfs_bx.zip gtfs_q.zip gtfs_b.zip gtfs_busco.zip gtfs_si.zip
  python3 scripts/build-penn-elevators.py
and run the tests (QUICK=1 node tests/run.js).""")


if __name__ == '__main__':
    main(sys.argv[1:])
