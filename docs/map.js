// The map of the boards (map.html). Owner, Dec 14 ("Mockups to decide", item
// 5: "Build as shown"): every board on a map, gathered into a number where
// they crowd together until you zoom in, each board a chip in its own colours.
// Tap one for what it serves and its next departures (summary.js, read from
// that board's own feeds), with Open board and Save to Home. Near me lists the
// nearest boards by straight-line distance (no made-up walk times); where you
// are stays in the browser: it sorts the list and puts the dot on the map, and
// is neither saved nor sent anywhere by the site. The filters are the menus'
// three groups; Stadiums lists the venues with something on today first.
// Opened from Home, the rail on a computer (map.html?from=<board>), "Change
// board" on a phone (the same), and Find a board (map.html?q=<what was typed>).
(function () {
  const $ = (id) => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const FROM = swHub(P.get('from') || '') || null;
  const DESK = matchMedia('(min-width: 961px)');
  const sheet = $('mp-sheet'), sh = $('mp-sh'), qIn = $('mp-q'), locBtn = $('mp-loc');

  // ---- Where each board is: the names on the map's numbers, and for search ----
  const AREAS = {
    Midtown: 'nyp gct pabt tsq hsq rock lex53 lex59 col jav', '14 St and the Village': 'usq av6 av8 st23 w4', 'Lower Manhattan': 'wtc can',
    Harlem: 'hlm', 'Upper East Side': 'e86', 'South Bronx': 'hub149 yst', Fordham: 'fdm', Parkchester: 'pkc',
    'Downtown Brooklyn': 'atl jay bhl', Williamsburg: 'bed', 'East New York': 'bwj', Flatbush: 'fbc', 'Coney Island': 'ci',
    'Long Island City': 'csq', 'Jackson Hts and Woodside': 'jh wds', Flushing: 'fl cf', 'Forest Hills and Kew Gardens': 'fhs kew', Jamaica: 'jam', Elmont: 'ubs',
    Meadowlands: 'se mls', 'Newark and Harrison': 'np pru sis', Hoboken: 'hb', 'St. George': 'stg',
  };
  const BOROS = {
    Manhattan: 'nyp gct pabt tsq hsq rock lex53 lex59 col jav usq av6 av8 st23 w4 wtc can hlm e86', 'the Bronx': 'hub149 yst fdm pkc',
    Brooklyn: 'atl jay bhl bed bwj fbc ci', Queens: 'csq jh wds fl cf fhs kew jam', 'Long Island': 'ubs', 'New Jersey': 'se mls np pru sis hb', 'Staten Island': 'stg',
  };
  const invert = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => v.split(' ').map((id) => [id, k])));
  const AREA = invert(AREAS), BORO = invert(BOROS);
  // (A board added later without a line above: its borough from its kicker.)
  const boroOf = (h) => BORO[h.id] || ((/Brooklyn|Queens|Bronx|Staten Island|New Jersey|Long Island/.exec(String(h.kicker || '')) || ['Manhattan'])[0]);
  const areaOf = (h) => AREA[h.id] || boroOf(h);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // "Midtown"; "Manhattan" for a crowd from all over it; "Manhattan and the Bronx".
  function groupName(hs) {
    const a = new Set(hs.map(areaOf)), b = new Set(hs.map(boroOf));
    if (a.size === 1) return cap([...a][0]);
    if (b.size === 1) return cap([...b][0]);
    // (Mostly one borough: its name. Court Sq in a crowd of Manhattan boards.)
    const n = {}; for (const h of hs) n[boroOf(h)] = (n[boroOf(h)] || 0) + 1;
    const [top, k] = Object.entries(n).sort((x, y) => y[1] - x[1])[0];
    if (k / hs.length >= 0.75) return cap(top);
    return b.size === 2 ? cap([...b].join(' and ')) : '';
  }

  // ---- What's on the map ----
  const COUNT = { all: SWITCH_HUBS.length };
  for (const g of SWITCH_GROUPS) COUNT[g.kind] = g.kind === 'venue' ? swAll(g).length : g.hubs.length;
  // (Starred boards for any station, and ones made from a route, are subway stations too.)
  const kindOf = (h) => (h.kind === 'station' ? 'subway' : h.kind);
  COUNT.subway = (COUNT.subway || 0) + SWITCH_HUBS.filter((h) => h.kind === 'station').length;
  const TITLE = { all: 'All boards', rail: 'Rail and bus terminals', subway: 'Subway stations', venue: 'Stadiums and arenas' };
  let filter = 'all';
  let query = (P.get('q') || '').trim();
  let sel = null; // the board in the card (its key)
  let you = null; // [lat, lng] while Near me is on
  // The map's first view is set in the frame after it's made (the sheet laid
  // out first). Until then nothing is drawn: Leaflet can't place a pin on a
  // map with no view, and today's games or Near me's location can arrive first.
  let mapReady = false;
  let say = '';
  // The places in a filter: each board once; under Stadiums the venues, Madison
  // Square Garden and Barclays Center included (at Penn's and Atlantic Terminal's).
  function entriesFor(f) {
    if (f === 'venue') return swVenues().map((v) => ({ key: v.alias ? `${v.h.id}-venue` : v.h.id, h: v.h, alias: v.alias || '', on: v.on }));
    return SWITCH_HUBS.filter((h) => f === 'all' || kindOf(h) === f).map((h) => ({ key: h.id, h, alias: '', on: h.kind === 'venue' ? swOn(h) : null }));
  }
  const kindRank = (h) => ({ rail: 0, subway: 1, venue: 2 }[h.kind] ?? 1);
  // Find a board's order (boards.js swRank), then the area's name ("Midtown", "Queens").
  function rankOf(e, q) {
    const r = swRank(e.h, q);
    if (r >= 0) return r;
    const ql = q.toLowerCase();
    if (e.alias && e.alias.toLowerCase().includes(ql)) return 2;
    return ql.length > 2 && `${areaOf(e.h)} ${boroOf(e.h)}`.toLowerCase().includes(ql) ? 5 : -1;
  }
  function shown(f = filter) {
    const list = entriesFor(f);
    if (!query) return list;
    return list.map((e) => ({ e, r: rankOf(e, query) })).filter((x) => x.r >= 0)
      .sort((a, b) => a.r - b.r || kindRank(a.e.h) - kindRank(b.e.h) || swName(a.e.h).localeCompare(swName(b.e.h))).map((x) => x.e);
  }
  const byKey = (k) => entriesFor(filter).find((e) => e.key === k) || entriesFor('venue').find((e) => e.key === k) || entriesFor('all').find((e) => e.key === k);
  // Straight-line miles (haversine).
  const miles = (a, b) => { const R = 3958.8, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const miText = (d) => (d < 10 ? `${d.toFixed(1)} mi` : `${Math.round(d)} mi`);
  // The list's own order: the menus' (rail and bus, Manhattan, the boroughs, stadiums).
  const ORDER = new Map(SW_SECTIONS.flatMap(([, hs]) => hs).map((h, i) => [h.id, i]));

  // ---- The sheet: the list, or the board tapped ----
  const evRight = (on) => (on.when.startsWith('Today ') ? on.when.slice(6) : on.when.startsWith('Event trains') ? 'Event trains' : on.when);
  function rowHtml(e, ds, dsCls = '') {
    const h = e.h, venueList = filter === 'venue';
    const name = venueList ? e.alias || (h.venue && h.venue.name) || swName(h) : swName(h);
    let sub = h.tab.serves || '';
    if (venueList) sub = e.on && e.on.today ? `${e.on.title ? `${e.on.title} · ` : ''}${e.alias ? `${h.tab.label} board` : sub}` : e.on && e.on.soon ? `${e.on.when}${e.on.title ? ` · ${e.on.title}` : ''}` : `No event today · ${e.alias ? `${h.tab.label} board` : sub}`;
    return `<li><button type="button" class="mp-row" data-key="${e.key}"${sel === e.key ? ' aria-current="true"' : ''}>${hubTile(h)}<span class="mp-rt"><b>${swEsc(name)}</b><small>${swEsc(sub)}</small></span><span class="mp-ds${dsCls}">${swEsc(ds)}</span></button></li>`;
  }
  function listHtml() {
    let list = shown(), head, note = '';
    if (filter === 'venue' && !query) {
      const n = list.filter((e) => e.on && e.on.today).length;
      head = ['Today at the venues', n ? `${n} with something on` : 'Nothing on today'];
      return { head, rows: list.map((e) => rowHtml(e, e.on && e.on.today ? evRight(e.on) : '›', e.on && e.on.today ? ' ev' : '')) };
    }
    if (you) {
      if (!query) list = [...list].sort((a, b) => miles(you, a.h.ll) - miles(you, b.h.ll));
      head = [query ? `Boards matching “${query}”` : 'Near you', 'straight-line distance'];
      return { head, rows: list.map((e) => rowHtml(e, miText(miles(you, e.h.ll)))) };
    }
    if (query) head = [`Boards matching “${query}”`, `${list.length}`];
    else {
      list = [...list].sort((a, b) => (ORDER.get(a.h.id) ?? 99) - (ORDER.get(b.h.id) ?? 99));
      head = [TITLE[filter], `${list.length} boards`];
      note = `<p class="mp-near"><button type="button" class="mp-near-b" data-near>◎ List the boards nearest you</button><small>Where you are only sorts this list. It isn’t saved or sent anywhere.</small></p>`;
    }
    return { head, note, rows: list.map((e) => rowHtml(e, '›')) };
  }
  function cardHtml(e) {
    const h = e.h, on = e.on, mine = swFavs().includes(h.id);
    const name = e.alias || (filter === 'venue' && h.venue && h.venue.name) || swName(h);
    const sub = e.alias ? `The ${h.tab.label} board · ${h.tab.serves}` : `${h.tab.serves}${you ? ` · ${miText(miles(you, h.ll))} away` : ''}`;
    return `<div class="mp-card"><div class="mp-card-h">${hubTile(h)}<span class="mp-ct"><h2 id="mp-sh-t" tabindex="-1">${swEsc(name)}</h2><small>${swEsc(sub)}</small></span><button type="button" class="mp-x" data-close aria-label="Back to the list">×</button></div>
      ${on && (on.today || on.soon) ? `<p class="mp-on">${swEsc(on.when)}${on.title ? ` · ${swEsc(on.title)}` : ''}</p>` : ''}
      <div class="mp-card-b" data-body="${h.id}" tabindex="0" role="region" aria-label="${swEsc(`Next at ${swName(h)}`)}">${BoardSummary.bodyHtml(h.id)}</div>
      <div class="mp-btns"><a class="mp-btn pri" href="${h.page}">Open board</a><button type="button" class="mp-btn" data-map-star="${h.id}" aria-pressed="${mine}">${mine ? '★ On Home' : '☆ Save to Home'}</button></div>
      <p class="mp-msg" role="status"></p>
      <p class="mp-fine">Times may not be real-time. Confirm on the station screens.</p></div>`;
  }
  function renderSheet() {
    const e = sel && byKey(sel);
    sheet.classList.toggle('carded', !!e);
    if (e) { sh.innerHTML = cardHtml(e); return; }
    sel = null;
    const { head, note, rows } = listHtml();
    sh.innerHTML = `<div class="mp-sh-h"><h2 id="mp-sh-t">${swEsc(head[0])}</h2><span>${swEsc(head[1])}</span></div>
      ${say ? `<p class="mp-say" role="status">${swEsc(say)}</p>` : ''}${note || ''}
      ${rows.length ? `<ul class="mp-list">${rows.join('')}</ul>` : `<p class="mp-none">No board matches “${swEsc(query)}”. Try a station, a line (L, 7, PATH) or an area (Midtown, Queens).</p>`}`;
    $('mp-live').textContent = rows.length ? `${rows.length} board${rows.length === 1 ? '' : 's'}` : 'No board matches';
  }

  // ---- The map ----
  let map = null, layer = null, youMk = null, clusters = [], hintDone = false;
  const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  const bottomPad = () => (DESK.matches ? 30 : sheet.offsetHeight + 24);
  const pads = () => ({ paddingTopLeft: [50, 40], paddingBottomRight: [50, bottomPad()] });
  function chipHtml(e) {
    const h = e.h, t = h.tab, today = !!(e.on && e.on.today), here = FROM && h.id === FROM.id && !e.alias;
    const label = `${e.alias ? `${e.alias}: the ${t.label} board` : swName(h)}. ${t.serves}${today ? `. ${e.on.when}${e.on.title ? `: ${e.on.title}` : ''}` : ''}${here ? '. The board you came from' : ''}`;
    return `<button type="button" class="mp-chip${sel === e.key ? ' sel' : ''}${here ? ' here' : ''}" data-key="${e.key}" style="background:${t.bg};color:${t.ink}${t.stripe ? `;border-bottom:3px solid ${t.stripe}` : ''}" aria-label="${swEsc(label)}"${sel === e.key ? ' aria-current="true"' : ''}>${swEsc(t.code)}${today ? '<span class="mp-ev" aria-hidden="true">★</span>' : ''}</button>`;
  }
  function put(ll, html, z) {
    const m = L.marker(ll, { icon: L.divIcon({ className: 'mp-mk', html, iconSize: null }), interactive: false, keyboard: false, zIndexOffset: z || 0 }).addTo(layer);
    const el = m.getElement();
    if (el) L.DomEvent.disableClickPropagation(el);
    return m;
  }
  function draw() {
    if (!map || !mapReady) return;
    layer.clearLayers();
    clusters = [];
    const list = shown();
    // Boards at the same spot (Newark Penn's and the Prudential Center's): side by side.
    const sites = [];
    for (const e of list) {
      const s = sites.find((x) => miles(x.ll, e.h.ll) < 0.03);
      if (s) s.items.push(e); else sites.push({ ll: e.h.ll, items: [e] });
    }
    const big = map.getZoom() >= 13, PX = big ? 54 : 42;
    const pt = (ll) => map.latLngToLayerPoint(ll);
    // (The board in the card is never folded into a number.)
    const selSite = sel && sites.find((s) => s.items.some((e) => e.key === sel));
    const left = new Set(sites.filter((s) => s !== selSite).map((s) => ({ s, p: pt(s.ll) })));
    const near = (a) => [...left].filter((b) => a.p.distanceTo(b.p) < PX);
    const groups = [];
    while (left.size) {
      let seed = null, most = -1;
      for (const a of left) { const n = near(a).length; if (n > most) { most = n; seed = a; } }
      const g = near(seed);
      g.forEach((x) => left.delete(x));
      groups.push(g);
    }
    if (selSite) groups.push([{ s: selSite, p: pt(selSite.ll) }]);
    const youP = you && pt(you);
    let youIn = false;
    // (North to south, west to east: the order a keyboard reaches them in.)
    const at = (g) => [g.reduce((s, x) => s + x.s.ll[0], 0) / g.length, g.reduce((s, x) => s + x.s.ll[1], 0) / g.length];
    groups.sort((a, b) => at(b)[0] - at(a)[0] || at(a)[1] - at(b)[1]);
    for (const g of groups) {
      if (g.length === 1) {
        const s = g[0].s, isSel = s === selSite;
        put(s.ll, `<div class="mp-site${big || isSel ? ' big' : ''}">${s.items.map(chipHtml).join('')}</div>`, isSel ? 1000 : 0);
        continue;
      }
      const items = g.flatMap((x) => x.s.items), n = items.length, c = at(g);
      const name = groupName(items.map((e) => e.h));
      const mine = !!youP && pt(c).distanceTo(youP) < PX;
      if (mine) youIn = true;
      clusters.push(L.latLngBounds(items.map((e) => e.h.ll)));
      const tag = mine ? `${name ? `${name} · ` : ''}you’re here` : n >= 3 ? name : '';
      put(c, `<button type="button" class="mp-clu${mine ? ' mine' : ''}" data-clu="${clusters.length - 1}" aria-label="${n} boards${name ? ` around ${swEsc(name)}` : ''}${mine ? ', where you are' : ''}: zoom in">${n}${tag ? `<small aria-hidden="true">${swEsc(tag)}</small>` : ''}</button>`, 500);
    }
    if (youMk) { youMk.remove(); youMk = null; }
    if (you && !youIn) youMk = L.marker(you, { icon: L.divIcon({ className: 'mp-mk', html: '<span class="mp-you" role="img" aria-label="You are here"></span>', iconSize: null }), interactive: false, keyboard: false, zIndexOffset: 800 }).addTo(map);
    const hint = $('mp-hint');
    hint.textContent = `${DESK.matches ? 'Click' : 'Tap'} a number to zoom in`;
    hint.hidden = hintDone || !clusters.length;
  }
  // A place into view, clear of the sheet on a phone.
  function showAt(ll, z) {
    if (!map) return;
    z = Math.max(map.getZoom() || 0, z);
    const off = DESK.matches ? 0 : Math.min(sheet.offsetHeight, map.getSize().y * 0.6) / 2;
    map.setView(map.unproject(map.project(ll, z).add([0, off]), z), z, { animate: true });
  }
  function fitTo(list) {
    if (!map || !list.length) return;
    if (list.length === 1) { showAt(list[0].h.ll, 15); return; }
    map.fitBounds(L.latLngBounds(list.map((e) => e.h.ll)), { ...pads(), maxZoom: 15 });
  }
  // With Near me on: you and the three boards nearest you.
  function fitNear() {
    if (!map || !mapReady || !you) return;
    const near = [...shown()].sort((a, b) => miles(you, a.h.ll) - miles(you, b.h.ll)).slice(0, 3);
    map.fitBounds(L.latLngBounds([you, ...near.map((e) => e.h.ll)]), { ...pads(), maxZoom: 15 });
  }
  function initMap() {
    if (!window.L) throw new Error('no Leaflet');
    map = L.map('mp-map', { zoomControl: false, attributionControl: false, minZoom: 9, maxZoom: 18, zoomSnap: 0.25, maxBounds: [[40.2, -74.8], [41.3, -73.2]], maxBoundsViscosity: 0.7 });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTR }).addTo(map);
    L.control.attribution({ position: 'topright', prefix: false }).addTo(map);
    if (DESK.matches) L.control.zoom({ position: 'bottomright' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.getContainer().setAttribute('aria-label', 'Map of the boards. Every board is in the list too.');
    map.on('zoomend', () => { if (map.getZoom() >= 14) hintDone = true; draw(); });
  }

  // ---- Choosing ----
  let backTo = null;
  function select(key, opts = {}) {
    const e = byKey(key);
    if (!e) return;
    if (!sel) backTo = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key || null : null;
    sel = key;
    sheet.classList.remove('min'); $('mp-grab').setAttribute('aria-expanded', 'true');
    renderSheet();
    draw();
    if (opts.move !== false) showAt(e.h.ll, 14);
    BoardSummary.load(e.h.id, 25);
    // (Focus to the card: a chip or a row is redrawn when chosen.)
    const t = $('mp-sh-t'); if (t) t.focus({ preventScroll: true });
  }
  function unselect() {
    if (!sel) return;
    const was = sel;
    sel = null;
    renderSheet();
    draw();
    const back = sh.querySelector(`.mp-row[data-key="${backTo || was}"]`) || qIn;
    back.focus({ preventScroll: true });
  }
  function setFilter(f, move = true) {
    filter = f;
    document.querySelectorAll('.mp-chips [data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
    sel = null; say = '';
    renderSheet();
    draw();
    if (move) { if (you && !query) fitNear(); else fitTo(shown()); }
  }
  let qTimer = 0;
  function setQuery(q) {
    query = q.trim();
    sel = null;
    // (Typing searches every board: All.)
    if (query && filter !== 'all') { setFilter('all'); return; }
    renderSheet();
    draw();
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { if (query) fitTo(shown()); else if (you) fitNear(); else fitTo(shown()); }, 250);
  }
  function setLoc() {
    locBtn.setAttribute('aria-pressed', String(!!you));
    locBtn.textContent = you ? '◉ Near me' : '◎ Near me';
  }
  function locate(auto) {
    if (!navigator.geolocation) { say = 'This browser doesn’t share where you are.'; renderSheet(); return; }
    locBtn.textContent = '◎ Finding you…';
    navigator.geolocation.getCurrentPosition((pos) => {
      you = [pos.coords.latitude, pos.coords.longitude];
      say = '';
      swSet('mapNear', '1');
      setLoc();
      sel = null;
      renderSheet();
      draw();
      fitNear();
    }, (err) => {
      you = null;
      setLoc();
      if (auto) return;
      say = err && err.code === 1 ? 'Location is off for this site. Allow it in your browser’s settings to list the boards nearest you.' : 'Couldn’t find where you are just now. Try again in a moment.';
      renderSheet();
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 });
  }
  function nearOff() {
    you = null;
    swSet('mapNear', '');
    setLoc();
    renderSheet();
    draw();
  }

  // ---- Wiring ----
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    const chip = t.closest('.mp-chip[data-key], .mp-row[data-key]');
    if (chip) { select(chip.dataset.key); return; }
    const clu = t.closest('.mp-clu[data-clu]');
    if (clu) {
      const b = clusters[+clu.dataset.clu];
      hintDone = true;
      if (b) map.fitBounds(b, { ...pads(), maxZoom: 16 });
      return;
    }
    if (t.closest('[data-close]')) { unselect(); return; }
    const f = t.closest('.mp-chips [data-f]');
    if (f) { setFilter(f.dataset.f); return; }
    if (t.closest('#mp-loc')) { if (you) nearOff(); else locate(false); return; }
    if (t.closest('[data-near]')) { locate(false); return; }
    if (t.closest('#mp-grab')) {
      const min = sheet.classList.toggle('min');
      $('mp-grab').setAttribute('aria-expanded', String(!min));
      $('mp-grab').setAttribute('aria-label', min ? 'Show the list' : 'Make the list smaller');
      return;
    }
    const st = t.closest('[data-map-star]');
    if (st) {
      const id = st.dataset.mapStar;
      if (!swStar(id)) { const m = sh.querySelector('.mp-msg'); if (m) m.textContent = `You have ${SW_MAX === 6 ? 'six' : SW_MAX} boards on Home. Remove one there to add ${swHub(id).tab.label}.`; }
    }
  });
  qIn.addEventListener('input', () => setQuery(qIn.value));
  qIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const first = shown()[0]; if (first) select(first.key); }
  });
  document.addEventListener('keydown', (e) => {
    const pal = $('sw-pal');
    if (e.key === 'Escape' && sel && !(pal && !pal.hidden)) { e.preventDefault(); unselect(); }
  });
  // Starred here or in another tab: the card's button.
  window.addEventListener('sw-boards', () => {
    const b = sh.querySelector('[data-map-star]');
    if (!b) return;
    const on = swFavs().includes(b.dataset.mapStar);
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? '★ On Home' : '☆ Save to Home';
  });
  // The card's departures as they come in, and every half minute while it's open.
  BoardSummary.on((id) => { const b = sh.querySelector(`[data-body="${id}"]`); if (b) b.innerHTML = BoardSummary.bodyHtml(id); });
  setInterval(() => { const e = sel && byKey(sel); if (e && !document.hidden) BoardSummary.load(e.h.id, 25); }, 30000);

  // ---- Start ----
  for (const b of document.querySelectorAll('.mp-chips [data-f]')) { const i = b.querySelector('i'); if (i) i.textContent = COUNT[b.dataset.f] ?? ''; }
  if (FROM) { const a = $('mp-back'); a.href = FROM.page; a.textContent = `‹ ${FROM.short || FROM.tab.label}`; }
  if (query) qIn.value = query;
  setLoc();
  renderSheet();
  try {
    initMap();
    // (Laid out first: the sheet's height sets the padding.)
    requestAnimationFrame(() => {
      map.invalidateSize();
      mapReady = true;
      // (A search with no boards on arrival: every board, so the map has a view.)
      if (FROM && !query) { map.setView(FROM.ll, 13, { animate: false }); showAt(FROM.ll, 14); }
      else if (you && !query) fitNear();
      else fitTo(shown().length ? shown() : entriesFor('all'));
      draw();
    });
  } catch (err) {
    map = null;
    document.body.classList.add('mp-listonly');
    $('mp-nomap').hidden = false;
  }
  addEventListener('resize', () => { if (map) map.invalidateSize(); });
  // Today's games and events: the stars on the stadiums, and their list.
  swLoadEvents().then(() => { if (!sel) renderSheet(); draw(); });
  // Near me on last time, and the browser still allows it: on again, without asking.
  if (swGet('mapNear', '') === '1' && navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') locate(true); }).catch(() => {});
  }
})();
