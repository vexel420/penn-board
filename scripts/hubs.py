"""The hubs the boards cover, read from docs/hub.js (the one place they're
listed), so every data build covers every hub without its own list.

    hubs() -> {'nyp': {'stations': {'128': ['1', '2', '3'], 'A28': [...]}, 'walk': 8,
               'busStops': {'401819': ['M34-SBS', 'M34A-SBS'], ...}}, 'gct': {...}}
"""
import re
from pathlib import Path

HUB_JS = Path(__file__).resolve().parent.parent / 'docs' / 'hub.js'


def hubs():
    text = HUB_JS.read_text()
    # (Only the HUBS object: the code after it, which builds the groups, says
    # "kind: 'rail'", and the last hub's block would take it as its own.)
    text = text[:text.index('\n  };\n')]
    out = {}
    # Each hub starts with "    <id>: {" at four spaces' indent.
    starts = [(m.start(), m.group(1)) for m in re.finditer(r"^ {4}(\w+): \{\s*$", text, re.M)]
    for i, (pos, hid) in enumerate(starts):
        block = text[pos:starts[i + 1][0] if i + 1 < len(starts) else len(text)]
        # (The list may span lines, and a station may carry more than its id and
        # lines, such as a heading for a platform in another station of the complex.)
        seg = re.search(r"stations: \[(.*?)\],\s*\n\s*\w+:", block, re.S)
        stations = {m.group(1): re.findall(r"'([^']+)'", m.group(2)) for m in re.finditer(r"\{ id: '(\w+)', lines: \[([^\]]*)\]", seg.group(1))} if seg else {}
        walk = re.search(r"subwayWalk: (\d+)", block)
        elev = re.search(r"elevatorStations: \[([^\]]*)\]", block)
        # The MTA bus stops on the board: stop code -> its routes. (A stop can be
        # listed twice: local and express buses, or express buses each way.)
        bus = {}
        for m in re.finditer(r"\{ stop: '(\d+)',[^{}]*?lines: \[([^\]]*)\]", block):
            ls = bus.setdefault(m.group(1), [])
            ls += [x for x in re.findall(r"'([^']+)'", m.group(2)) if x not in ls]
        # (A hub's own kind, at the start of one of its lines: not one named in
        # the comment over the next hub, as over the stadium boards.)
        kind = re.search(r"^ {6}kind: '(\w+)'", block, re.M)
        out[hid] = {'stations': stations, 'walk': int(walk.group(1)) if walk else 5, 'kind': kind.group(1) if kind else '',
                    'elevatorStations': re.findall(r"'([^']+)'", elev.group(1)) if elev else [],
                    'busStops': bus}
    return out


def venue_stations():
    """The subway stations of the venue boards (kind 'venue': Yankee Stadium,
    Citi Field, ...) -> their lines."""
    return {s: ls for h in hubs().values() if h['kind'] == 'venue' for s, ls in h['stations'].items()}


def hub_stations():
    """Every hub subway station id -> its lines."""
    return {s: ls for h in hubs().values() for s, ls in h['stations'].items()}


if __name__ == '__main__':
    print(hubs())
