#!/usr/bin/env python3
"""Each board's own icon, home-screen manifest and link preview (owner, Dec 12:
"icon and link preview"; the app has no name yet).

Every board's home-screen and tab icon is the app's one icon, icons/icon-*.png
(owner, Dec 14). From each board's switcher tile in docs/hub.js (its code,
colours and stripe), for every board but Penn, its notification icons:

  docs/icons/<page>/icon-32.png, icon-192.png, icon-512.png,
      icon-maskable-512.png (Android's mask), apple-touch-icon.png (180)
  docs/manifest-<page>.webmanifest   (installing a board opens that board)

and for every board, Penn included:

  docs/og/<page>.png                 (1200x630, the card a shared link shows)
  docs/icons/<page>/badge-96.png     (notifications; Penn's: icons/badge-96.png)

and writes the tags into each page's head, between the markers below:
manifest, icons, description, Open Graph and Twitter card. The page's own
<title> is the card's title. Link previews need full addresses: SITE.

When the app has a name, set APP_NAME and run this again: the cards, the
manifests' names and the home-screen titles take it ("Court Sq · Name").

Fonts: Inter (SIL Open Font License; Debian/Ubuntu package fonts-inter).

    python3 scripts/build-board-icons.py
"""
import json, re, subprocess
from html import unescape
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
SITE = 'https://vexel420.github.io/penn-board/'   # (the relay's PUSH_SUB too: worker/worker.js)
APP_NAME = ''   # not chosen yet (owner, Dec 12)
FONTS = Path('/usr/share/fonts/opentype/inter')
BLACK, BOLD, SEMI, MED = (str(FONTS / f) for f in ('InterDisplay-Black.otf', 'InterDisplay-Bold.otf', 'Inter-SemiBold.otf', 'Inter-Medium.otf'))
MARK_A = '<!-- board icon and link preview: scripts/build-board-icons.py -->'
MARK_B = '<!-- /board icon -->'


def hubs():
    js = "global.window = {}; require(process.argv[1]); console.log(JSON.stringify(Object.values(window.HUBS).map((h) => ({ id: h.id, page: h.page, name: h.name, title: h.title, short: h.short, kicker: h.kicker, tab: h.tab, kind: h.kind }))))"
    return json.loads(subprocess.check_output(['node', '-e', js, str(DOCS / 'hub.js')]))


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(path, size):
    return ImageFont.truetype(path, size)


def fit(text, path, max_w, max_h, start):
    """The largest size (from start down) at which text fits max_w x max_h."""
    for size in range(start, 6, -1):
        f = font(path, size)
        l, t, r, b = f.getbbox(text)
        if r - l <= max_w and b - t <= max_h:
            return f
    return font(path, 7)


def centred(draw, box, text, f, fill):
    x0, y0, x1, y1 = box
    l, t, r, b = f.getbbox(text)
    draw.text(((x0 + x1) / 2 - (l + r) / 2, (y0 + y1) / 2 - (t + b) / 2), text, font=f, fill=fill)


def tile(size, tab, radius=0.0, safe=0.78, stripe_h=0.11):
    """The switcher tile at one size: the code on the board's colour, its stripe
    along the bottom. radius 0 = full square (Apple and Android round it)."""
    S = size * 4  # drawn large, then scaled down smoothly
    bg, ink = rgb(tab['bg']), rgb(tab['ink'])
    face = Image.new('RGB', (S, S), bg)
    d = ImageDraw.Draw(face)
    band = int(S * stripe_h) if tab.get('stripe') else 0
    if band:
        d.rectangle([0, S - band, S, S], fill=rgb(tab['stripe']))
    f = fit(tab['code'], BLACK, int(S * safe), int(S * safe * 0.62), int(S * 0.6))
    centred(d, (0, 0, S, S - band), tab['code'], f, ink)
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius), fill=255)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.paste(face, mask=mask)
    return out.resize((size, size), Image.LANCZOS)


def badge(size, code):
    """The notification badge: the code alone, white on clear. Android shows
    only a badge's shape, in the status bar, so a full tile would be a white
    square there."""
    S = size * 4
    out = Image.new('RGBA', (S, S), (255, 255, 255, 0))
    f = fit(code, BLACK, int(S * 0.94), int(S * 0.6), int(S * 0.7))
    centred(ImageDraw.Draw(out), (0, 0, S, S), code, f, (255, 255, 255, 255))
    return out.resize((size, size), Image.LANCZOS)


def save_png(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    # (Few colours: a palette keeps the files small.)
    if img.mode == 'RGBA':
        img.quantize(colors=96, method=Image.FASTOCTREE, dither=Image.NONE).save(path, optimize=True)
    else:
        img.quantize(colors=96, method=Image.MEDIANCUT, dither=Image.NONE).save(path, optimize=True)


def wrap(text, path, max_w, sizes, max_lines=2):
    """The largest size whose greedy wrap fits in max_lines: (font, lines)."""
    for size in sizes:
        f = font(path, size)
        words, lines = text.split(' '), ['']
        for w in words:
            trial = (lines[-1] + ' ' + w).strip()
            if f.getlength(trial) <= max_w or not lines[-1]:
                lines[-1] = trial
            else:
                lines.append(w)
        if len(lines) <= max_lines and all(f.getlength(x) <= max_w for x in lines):
            return f, lines
    f = font(path, sizes[-1])
    return f, [text]


def card(h):
    """The 1200x630 link preview: the board's name, where it is and what it
    serves, beside its tile (drawn the other way round: ink ground, so it shows
    on the board's own colour)."""
    W, H = 1200, 630
    tab = h['tab']
    bg, ink = rgb(tab['bg']), rgb(tab['ink'])
    img = Image.new('RGBA', (W, H), bg + (255,))
    over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    if tab.get('stripe'):
        d.rectangle([0, H - 24, W, H], fill=rgb(tab['stripe']) + (255,))
    # The tile, right.
    tw, th = 330, 248
    tx, ty = W - 84 - tw, (H - 24 - th) // 2
    d.rounded_rectangle([tx, ty, tx + tw, ty + th], radius=34, fill=ink + (255,))
    if tab.get('stripe'):
        strip = Image.new('L', (W, H), 0)
        ImageDraw.Draw(strip).rounded_rectangle([tx, ty, tx + tw, ty + th], radius=34, fill=255)
        band = Image.new('L', (W, H), 0)
        ImageDraw.Draw(band).rectangle([tx, ty + th - 28, tx + tw, ty + th], fill=255)
        from PIL import ImageChops
        over.paste(rgb(tab['stripe']) + (255,), mask=ImageChops.multiply(strip, band))
    centred(d, (tx, ty, tx + tw, ty + th - (28 if tab.get('stripe') else 0)), tab['code'], fit(tab['code'], BLACK, tw - 60, th - 90, 150), bg + (255,))
    # The words, left.
    x, maxw = 84, tx - 84 - 56
    label = (APP_NAME or 'Live board').upper()
    lf = font(SEMI, 26)
    lx = x
    for ch in label:  # letter-spaced
        d.text((lx, 118), ch, font=lf, fill=ink + (190,))
        lx += lf.getlength(ch) + 5
    nf, lines = wrap(h['name'], BLACK, maxw, list(range(100, 54, -2)))
    y = 166
    lh = int(nf.size * 1.08)
    for ln in lines:
        d.text((x, y), ln, font=nf, fill=ink + (255,))
        y += lh
    y += 18
    kf, klines = wrap(h.get('kicker') or '', MED, maxw, list(range(36, 25, -1)))
    for ln in klines:
        d.text((x, y), ln, font=kf, fill=ink + (215,))
        y += int(kf.size * 1.3)
    y += 10
    sf, slines = wrap(tab.get('serves') or '', SEMI, maxw, list(range(34, 23, -1)))
    for ln in slines:
        d.text((x, y), ln, font=sf, fill=ink + (255,))
        y += int(sf.size * 1.3)
    return Image.alpha_composite(img, over).convert('RGB')


def head_block(h, base, title, app_title, penn):
    page_url = SITE if penn else f'{SITE}{h["page"]}'
    desc = f'Live trains and buses at {h["name"]}: {h["tab"].get("serves", "")}.'.replace('..', '.')
    # One app icon on every board's home screen and tab (owner, Dec 14: "every
    # board saved to the Home Screen uses that icon"): icons/, not the board's.
    icon = 'icons'
    manifest = 'manifest.webmanifest' if penn else f'manifest-{base}.webmanifest'
    og_title = f'{title} · {APP_NAME}' if APP_NAME else title
    e = lambda s: s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')
    return '\n'.join([
        MARK_A,
        f'<link rel="manifest" href="{manifest}">',
        f'<link rel="icon" type="image/png" sizes="32x32" href="{icon}/icon-32.png">',
        f'<link rel="apple-touch-icon" href="{icon}/apple-touch-icon.png">',
        f'<meta name="description" content="{e(desc)}">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:title" content="{e(og_title)}">',
        f'<meta property="og:description" content="{e(desc)}">',
        f'<meta property="og:url" content="{page_url}">',
        f'<meta property="og:image" content="{SITE}og/{base}.png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{e(h["name"])}: {e(h["tab"]["code"])}">',
        '<meta name="twitter:card" content="summary_large_image">',
        MARK_B,
    ]), desc


def main():
    done = []
    for h in hubs():
        base = h['page'].rsplit('.', 1)[0]
        penn = h['id'] == 'nyp'
        page = DOCS / h['page']
        html = page.read_text()
        title = unescape(re.search(r'<title>(.*?)</title>', html, re.S).group(1).strip())
        # The home-screen name: "<board> Board" (Grand Central had said "NYP Board").
        app_title = 'NYP Board' if penn else f'{h.get("title") or h.get("short") or h["name"]} Board'
        if APP_NAME and not penn:
            app_title = f'{h.get("title") or h.get("short") or h["name"]} · {APP_NAME}'
        if not penn:
            for size, name, kw in ((32, 'icon-32.png', dict(radius=0.16, safe=0.92, stripe_h=0.14)),
                                   (192, 'icon-192.png', dict(radius=0.18)), (512, 'icon-512.png', dict(radius=0.18)),
                                   (512, 'icon-maskable-512.png', dict(safe=0.58, stripe_h=0.14)),
                                   (180, 'apple-touch-icon.png', dict(safe=0.74))):
                img = tile(size, h['tab'], **kw)
                if name in ('icon-maskable-512.png', 'apple-touch-icon.png'):
                    img = img.convert('RGB')  # (full squares: no transparency)
                save_png(img, DOCS / 'icons' / base / name)
            man = {
                'name': app_title, 'short_name': app_title,
                'description': f'Live trains and buses at {h["name"]}.',
                'start_url': f'./{h["page"]}?app=1', 'scope': './', 'id': f'./{h["page"]}',
                'display': 'standalone', 'background_color': h['tab']['bg'], 'theme_color': h['tab']['bg'], 'orientation': 'any',
                # (The app's icon; the board's own tiles are for its notifications, sw.js.)
                'icons': [
                    {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                    {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                    {'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
                ],
            }
            (DOCS / f'manifest-{base}.webmanifest').write_text(json.dumps(man, indent=2, ensure_ascii=False) + '\n')
        # The notification badge (docs/sw.js picks the board's by the page a message is about).
        save_png(badge(96, h['tab']['code']), DOCS / 'icons' / ('badge-96.png' if penn else f'{base}/badge-96.png'))
        save_png(card(h), DOCS / 'og' / f'{base}.png')
        block, _ = head_block(h, base, title, app_title, penn)
        # Out with the old tags (shared manifest and icons, or an earlier block), in with the board's.
        html = re.sub(re.escape(MARK_A) + r'.*?' + re.escape(MARK_B) + r'\n?', '', html, flags=re.S)
        html = re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n', '', html)
        html = re.sub(r'<link rel="icon"[^>]*>\n', '', html)
        html, n = re.subn(r'(<meta name="theme-color"[^>]*>\n)', lambda m: m.group(1) + block + '\n', html, count=1)
        if not n:
            raise SystemExit(f'{h["page"]}: no theme-color tag to put the block after')
        html = re.sub(r'<meta name="apple-mobile-web-app-title" content="[^"]*">', f'<meta name="apple-mobile-web-app-title" content="{app_title}">', html)
        page.write_text(html)
        done.append(base)
    print(f'{len(done)} boards: icons, manifests, link previews ({", ".join(done)})')


if __name__ == '__main__':
    main()
