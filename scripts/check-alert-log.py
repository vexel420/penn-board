#!/usr/bin/env python3
"""What the alerts the relay has kept name that the board can't place yet.

Owner, Dec 29: "let's try to work out how we can do the same for path and NJT".
Neither PATH nor NJ Transit keeps past alerts for anyone to read (PATH's own
feed reaches back a day), so the relay keeps them as they come (worker.js
logAlerts, /alert-log?src=path&month=YYYY-MM). This reads every month kept so
far and lists the places alerts name ("at X", "between X and Y") that none of
the board's PATH names match (maps.js PATH_NAMES, copied below), most often
first. Add those to PATH_NAMES (and here), then run it again.

    python3 scripts/check-alert-log.py                # PATH, every month since Dec 2026
    python3 scripts/check-alert-log.py path 2027-01   # one month
    python3 scripts/check-alert-log.py njt            # NJ Transit rail: the names
    python3 scripts/check-alert-log.py amtrak         # (Amtrak: docs/amtrak-data.json)
                                                      # docs/njt-data.json's key misses
"""
import json
import re
import sys
import urllib.request
from collections import Counter
from datetime import date

RELAY = 'https://penn-board-relay.pennstationboard.workers.dev'
DOCS = __import__('pathlib').Path(__file__).resolve().parent.parent / 'docs'

# maps.js PATH_NAMES, in Python.
PATH_NAMES = {
    '33S': r'\b33(rd)? St', '23S': r'\b23(rd)? St', '14S': r'\b14(th)? St', '09S': r'\b9(th)? St',
    'CHR': r'Christopher|\bCHRS?\b', 'HOB': r'Hoboken|\bHOB\b', 'NEW': r'Newport|Pavonia|\bNWPT\b',
    'EXP': r'Exchange P|\bEX\.? ?PL\b|\bEXP\b', 'GRV': r'Grove|\bGRV\b', 'JSQ': r'Journal Sq|\bJSQ\b',
    'HAR': r'Harrison|\bHAR\b', 'NWK': r'Newark(?! Av)|\bNWK\b', 'WTC': r'World Trade|Oculus|\bWTC\b',
}
PAIR = re.compile(r'\b(NWK|JSQ|HOB|33|WTC)\s*-\s*(NWK|JSQ|HOB|33|WTC)\b')
# A place: what follows "at", "near", "between ... and", up to the end of the phrase.
SAID = re.compile(r'\b(?:at|near|outside|approaching|between)\s+([A-Z0-9][\w.\'/& -]{1,40}?)(?=[.,;:(]|\s+(?:and|due|for|in|on|while|with|is|are|was|were|station|stn)\b|$)')
NOT_PLACE = re.compile(r'^(?:this time|the moment|least|times|night|all|a |an |the earlier|approximately|about|\d{1,2}:\d{2})', re.I)


def months(arg):
    if arg:
        return [arg]
    y, m, out = 2026, 12, []
    today = date.today()
    while (y, m) <= (today.year, today.month):
        out.append(f'{y}-{m:02d}')
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def njt_canon(s):
    """scripts/build-njt-data.py canon."""
    s = s.lower().replace('&', ' & ').replace('-', ' ').replace('/', ' ').replace('.', '')
    s = re.sub(r'\bst\b', 'street', s)
    s = re.sub(r'\bave?\b', 'avenue', s)
    s = re.sub(r'\bjct\b|\bjunc\b', 'junction', s)
    s = re.sub(r'\bmt\b', 'mount', s)
    return re.sub(r'\s+', ' ', s).strip()


def main():
    args = sys.argv[1:]
    src = args.pop(0) if args and args[0] in ('path', 'njt', 'amtrak') else 'path'
    known = None
    if src in ('njt', 'amtrak'):
        key = json.loads((DOCS / f'{src}-data.json').read_text())['key']
        known = set(key['names'])
    alerts = {}
    for mo in months(args[0] if args else ''):
        req = urllib.request.Request(f'{RELAY}/alert-log?src={src}&month={mo}', headers={'user-agent': 'penn-board alert-log check'})
        with urllib.request.urlopen(req, timeout=60) as r:
            alerts.update(json.load(r))
    print(f'{len(alerts)} {src.upper()} alerts kept')
    missed, placed, said = Counter(), 0, 0
    for a in alerts.values():
        text = PAIR.sub(' ', f"{a.get('text', '')}")
        for m in SAID.finditer(text):
            for name in re.split(r',\s*|\s+and\s+|\s*&\s*', m.group(1)):
                name = name.strip(" .'")
                if len(name) < 2 or NOT_PLACE.match(name):
                    continue
                said += 1
                if (njt_canon(name) in known or njt_canon(re.sub(r'\s+(?:station|stn)$', '', name.replace(',', ' '), flags=re.I)) in known) if known is not None else any(re.search(rx, name, re.I) for rx in PATH_NAMES.values()):
                    placed += 1
                else:
                    missed[name] += 1
    print(f'{said} places named, {placed} placed by the board')
    for name, n in missed.most_common(60):
        print(f'  {n:4d}  {name}')


if __name__ == '__main__':
    main()
