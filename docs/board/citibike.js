// Part of the board engine: Citi Bike.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.
//
// Owner, Dec 14 ("Mockups to decide", item 2: build with changes): "I want
// this redesigned to incorporate a map of citi bikes. Like the pills I want
// you to click on the alert under the train and it pull up a map. I want to
// map to be very detailed but clean."
//   - Under an arriving train, below its way out (Penn, Grand Central): the
//     Citi Bike dock by that way out, with its bikes and open docks. Tap it:
//     the map.
//   - At the top of the buses (the Buses tab on a phone, the bus column on a
//     computer): the docks within about 1,000 ft, nearest first. Tap one: the
//     map, at that dock.
//   - The map: the streets at block level (turned to Manhattan's grid like the
//     board's other maps), the station and its subway entrances, a ring at
//     1,000 ft, each dock with its bikes, e-bikes and open docks; the list of
//     docks under it; a dock tapped gets "Walk there".
// From Citi Bike's public feed (GBFS: where each dock is, and its bikes and
// open docks, refreshed every minute), read by the browser. Counts as Citi
// Bike publishes them, with their time; distances straight-line from the
// station. Plain line drawings for the bike and the dock, not Citi Bike's
// marks. A board with no dock within about 1,000 ft shows none of it.
// On for everyone since the owner's OK on the feed's terms (Dec 15):
// window.CITIBIKE_GBFS in config.js (empty turns it off). A board's address
// with ?citibike=0 turns it off in that browser, ?citibike=1 back on (and on,
// even with config.js empty, to see it first).
const CB_FEED = 'https://gbfs.citibikenyc.com/gbfs/en/';
const CB_BASE = (() => {
  try {
    const q = /[?&]citibike=([01])\b/.exec(location.search);
    if (q) localStorage.setItem('citibike', q[1]);
    const mine = localStorage.getItem('citibike');
    if (mine === '0') return '';
    return window.CITIBIKE_GBFS || (mine === '1' ? CB_FEED : '');
  } catch { return window.CITIBIKE_GBFS || ''; }
})();
const CB_NEAR_M = 305; // about 1,000 ft
const CB_STRIP = 4; // docks in the strip above the buses
const CB_BIKE = '<svg class="cb-ic" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 9l2 7.5H5.5M9 9h7M11 16.5 16 9l2.5 7.5M16 9l-1-3h2.5M7.5 9h3"/></g></svg>';
const CB_DOCK = '<svg class="cb-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M7 20V10a5 5 0 0 1 10 0v10M4 20h16"/></svg>';
const CB_BOLT = '<svg class="cb-bolt" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
let cbDocks = null; // the docks within CB_NEAR_M: { id, name, ll, cap, d (m) }, nearest first
let cbInfoLoading = null;
let cbSt = null; // id → { bikes, ebikes, docks, renting, returning, installed }
let cbAt = 0; // the feed's time for those counts (s)
let cbGot = 0; // when they were fetched (ms)
let cbStLoading = null;
let cbDown = false;
const cbMeters = (a, b) => { const R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const cbFt = (m) => `${Math.max(10, Math.round((m * 3.28084) / 10) * 10).toLocaleString('en-US')} ft`;

// Where the docks are: once a day per board (kept in this browser), only the
// ones near it.
function cbLoadInfo() {
  if (cbDocks) return Promise.resolve(cbDocks);
  if (cbInfoLoading) return cbInfoLoading;
  const key = `cbNear:${HUB.id}`;
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c && c.base === CB_BASE && Date.now() - c.at < 864e5 && Array.isArray(c.docks)) { cbDocks = c.docks; return Promise.resolve(cbDocks); }
  } catch {}
  cbInfoLoading = fetch(`${CB_BASE}station_information.json`).then((r) => { if (!r.ok) throw new Error(`Citi Bike docks: ${r.status}`); return r.json(); }).then((j) => {
    cbDocks = ((j && j.data && j.data.stations) || [])
      .map((s) => ({ id: String(s.station_id), name: String(s.name || '').trim(), ll: [+s.lat, +s.lon], cap: +s.capacity || 0 }))
      .filter((s) => s.name && Number.isFinite(s.ll[0]) && Number.isFinite(s.ll[1]))
      .map((s) => ({ ...s, d: Math.round(cbMeters(HUB.ll, s.ll)) }))
      .filter((s) => s.d <= CB_NEAR_M).sort((a, b) => a.d - b.d).slice(0, 12);
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), base: CB_BASE, docks: cbDocks })); } catch {}
    return cbDocks;
  }).finally(() => { cbInfoLoading = null; });
  return cbInfoLoading;
}
// Bikes and open docks: at most once a minute, and only while something
// shows them (cbTick).
function cbLoadStatus(force = false) {
  if (!cbDocks || !cbDocks.length) return Promise.resolve(null);
  if (cbStLoading) return cbStLoading;
  if (!force && cbSt && Date.now() - cbGot < 55000) return Promise.resolve(cbSt);
  cbStLoading = fetch(`${CB_BASE}station_status.json`).then((r) => { if (!r.ok) throw new Error(`Citi Bike counts: ${r.status}`); return r.json(); }).then((j) => {
    const want = new Set(cbDocks.map((d) => d.id)), m = new Map();
    const on = (v) => v !== 0 && v !== false && v !== '0';
    for (const s of (j && j.data && j.data.stations) || []) {
      const id = String(s.station_id);
      if (!want.has(id)) continue;
      const ebikes = Number.isFinite(+s.num_ebikes_available) ? +s.num_ebikes_available : 0;
      m.set(id, { bikes: Math.max(0, +s.num_bikes_available || 0), ebikes: Math.max(0, ebikes), docks: Math.max(0, +s.num_docks_available || 0), renting: on(s.is_renting), returning: on(s.is_returning), installed: on(s.is_installed ?? 1) });
    }
    cbSt = m; cbAt = +j.last_updated || Math.round(Date.now() / 1000); cbGot = Date.now(); cbDown = false;
    return m;
  }).catch(() => { cbDown = true; return cbSt; }).finally(() => { cbStLoading = null; cbRender(); });
  return cbStLoading;
}
// A dock's state: closed, no bikes, full (nowhere to leave one), or fine.
function cbState(d) {
  const s = cbSt && cbSt.get(d.id);
  if (!s) return { k: 'unknown', bikes: 0, ebikes: 0, docks: 0 };
  if (!s.installed || (!s.renting && !s.returning)) return { ...s, k: 'closed' };
  const bikes = s.renting ? s.bikes : 0, docks = s.returning ? s.docks : 0;
  return { ...s, bikes, ebikes: s.renting ? Math.min(s.ebikes, s.bikes) : 0, docks, k: !bikes ? 'nobikes' : !docks ? 'full' : 'ok' };
}
const cbBikes = (s) => (s.k === 'closed' ? 'closed' : s.bikes ? `${s.bikes} bike${s.bikes === 1 ? '' : 's'}${s.ebikes ? ` (${s.ebikes} e-bike${s.ebikes === 1 ? '' : 's'})` : ''}` : 'no bikes now');
const cbDocksText = (s) => (s.k === 'closed' ? 'not renting or taking bikes right now' : s.docks ? `${s.docks} open dock${s.docks === 1 ? '' : 's'}` : 'full now: no open docks');
const cbTime = () => (cbAt ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(new Date(cbAt * 1000)) : '');
const cbOld = () => cbAt && Date.now() / 1000 - cbAt > 5 * 60;

// ---- The dock by the way out (under an arriving train) ----
// The streets in a way out ("8th Av & 31st or 33rd St by Moynihan") and in a
// dock's name ("W 31 St & 8 Ave"): a dock on the corner of one of the way
// out's own streets is "by the way out".
function cbStreets(text) {
  const t = ` ${String(text).toLowerCase().replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\bavenue\b|\bave\b/g, 'av').replace(/\bstreet\b/g, 'st')} `;
  const avs = new Set(), sts = new Set(), pairs = [];
  for (const m of t.matchAll(/\b(\d+|[a-z]+) av\b/g)) avs.add(m[1]);
  if (/\bbroadway\b/.test(t)) avs.add('broadway');
  for (const m of t.matchAll(/\b(\d+) st\b/g)) sts.add(m[1]);
  for (const m of t.matchAll(/\b(\d+|[a-z]+) av (?:&|and|at) (?:[ew] )?(\d+)(?: or (\d+))? st\b/g)) { pairs.push([m[1], m[2]]); if (m[3]) pairs.push([m[1], m[3]]); }
  for (const m of t.matchAll(/\b(?:[ew] )?(\d+) st (?:&|and|at) (\d+|[a-z]+) av\b/g)) pairs.push([m[2], m[1]]);
  return { avs, sts, pairs };
}
const cbExitPick = new Map();
function cbForExit(text) {
  if (!cbDocks || !cbDocks.length) return null;
  if (!cbExitPick.has(text)) {
    const x = cbStreets(text);
    cbExitPick.set(text, cbDocks.map((d) => {
      const n = cbStreets(d.name);
      const score = x.pairs.some(([a, s]) => n.avs.has(a) && n.sts.has(s)) ? 3 : [...n.avs].some((a) => x.avs.has(a)) && [...n.sts].some((s) => x.sts.has(s)) ? 2 : [...n.avs].some((a) => x.avs.has(a)) || [...n.sts].some((s) => x.sts.has(s)) ? 1 : 0;
      return { d, score };
    }));
  }
  const list = cbExitPick.get(text);
  // (A dock with bikes first: one by the way out, then one near it, then the nearest.)
  const has = (x) => cbState(x.d).bikes > 0;
  const best = [...list].sort((a, b) => (has(b) - has(a)) || (Math.min(b.score, 2) - Math.min(a.score, 2)) || (a.d.d - b.d.d))[0];
  return best || null;
}
function cbLineHtml(r) {
  if (!CB_BASE || !cbSt || typeof exitToText !== 'function') return '';
  const text = exitToText(r);
  const pick = text && cbForExit(text);
  if (!pick) return '';
  const s = cbState(pick.d);
  if (s.k === 'unknown') return '';
  // A pill, like the board's others ("Like the pills"): the dock's name too
  // where the row has room (style.css); the rest in its label and on the map.
  const where = pick.score >= 2 ? 'by the way out' : pick.score === 1 ? 'near the way out' : 'near the station';
  const said = s.bikes ? `${s.bikes} Citi Bike${s.bikes === 1 ? '' : 's'} ${where}` : `No Citi Bikes ${where} right now`;
  const label = `${said}: ${pick.d.name}, ${cbBikes(s)}, ${cbDocksText(s)}. Opens the map of the docks.`;
  return `<span class="pills cb-pills"><button type="button" class="late-pill cb-pill${s.bikes ? '' : ' none'}" data-cb-dock="${esc(pick.d.id)}" aria-label="${esc(label)}" title="${esc(`${pick.d.name}: ${cbBikes(s)}, ${cbDocksText(s)}`)}">${CB_BIKE}<span>${esc(said)}<span class="cb-at"> · ${esc(pick.d.name)}</span></span><span class="chev" aria-hidden="true">▸</span></button></span>`;
}

// ---- The docks above the buses ----
function cbBar(d, s) {
  const cap = Math.max(d.cap, s.bikes + s.docks, 1), pct = (n) => `${Math.round((n / cap) * 1000) / 10}%`;
  return `<span class="cb-bar" aria-hidden="true"><i class="c" style="width:${pct(s.bikes - s.ebikes)}"></i><i class="e" style="width:${pct(s.ebikes)}"></i><i class="o" style="width:${pct(s.docks)}"></i></span>`;
}
function cbCardHtml(d) {
  const s = cbState(d);
  if (s.k === 'closed') return `<button type="button" class="cb-card closed" data-cb-dock="${esc(d.id)}"><span class="cb-cn"><b>${esc(d.name)}</b><small>${cbFt(d.d)} away</small></span><span class="cb-closed">Closed: not renting or taking bikes right now</span></button>`;
  return `<button type="button" class="cb-card ${s.k}" data-cb-dock="${esc(d.id)}"><span class="cb-cn"><b>${esc(d.name)}</b><small>${cbFt(d.d)} away</small></span>
    <span class="cb-nums"><span class="cb-bk">${CB_BIKE}<b>${s.bikes}</b><small>${s.bikes ? `bike${s.bikes === 1 ? '' : 's'}` : 'none now'}${s.ebikes ? `<em>${CB_BOLT}${s.ebikes} e-bike${s.ebikes === 1 ? '' : 's'}</em>` : ''}</small></span><span class="cb-dk">${CB_DOCK}<b>${s.docks}</b><small>${s.docks ? 'open docks' : 'full now'}</small></span></span>
    ${cbBar(d, s)}</button>`;
}
function cbPanelHtml() {
  const head = `<h2 class="path-h bus-h cb-h">Citi Bike <span>docks by ${esc(HUB.name)}, from Citi Bike’s public feed</span></h2>`;
  if (!cbSt) return cbDown ? `${head}<p class="cb-down">Citi Bike counts aren’t available right now.</p>` : `${head}<p class="cb-down">Loading the docks…</p>`;
  const strip = cbDocks.slice(0, CB_STRIP).map(cbCardHtml).join('');
  return `${head}<div class="cb-strip">${strip}</div>
    <div class="cb-foot"><button type="button" class="cb-mapbtn" data-cb-dock="">${CB_BIKE}Map of the docks${cbDocks.length > CB_STRIP ? ` (${cbDocks.length})` : ''}</button><small class="cb-asof${cbOld() ? ' old' : ''}">${cbDown ? 'Citi Bike counts aren’t updating right now: ' : ''}as of ${esc(cbTime())} · tap a dock for the map</small></div>`;
}
let cbPanel = null;
function cbRender() {
  if (!CB_BASE || !cbDocks || !cbDocks.length) return;
  const bp = $('bus-panel');
  if (bp && !cbPanel) { cbPanel = document.createElement('div'); cbPanel.className = 'cb-part'; cbPanel.id = 'cb-panel'; bp.prepend(cbPanel); }
  if (cbPanel) cbPanel.innerHTML = cbPanelHtml();
  // (The lines under the arriving trains.)
  if (view === 'arrivals' && HUB.exitTo) renderRail();
  const dlg = document.getElementById('cb-map');
  if (dlg && dlg.open) cbFill();
}

// ---- The map ----
let cbMap = null, cbPins = null, cbSel = null;
const cbIsApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent || '');
const cbWalk = (d) => (cbIsApple ? `https://maps.apple.com/?daddr=${d.ll[0]},${d.ll[1]}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${d.ll[0]},${d.ll[1]}&travelmode=walking`);
function cbDialog() {
  let dlg = document.getElementById('cb-map');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'cb-map'; dlg.className = 'cbm';
  dlg.setAttribute('aria-labelledby', 'cbm-h');
  dlg.innerHTML = `<div class="rr-head"><h2 id="cbm-h">${CB_BIKE}<span>Citi Bike by ${esc(HUB.name)}</span></h2><button type="button" class="rr-close" data-cbm-close>Close</button></div>
    <p class="rr-note cbm-note" id="cbm-note"></p>
    <div class="cbm-map" id="cbm-box" role="region" aria-label="Map of the Citi Bike docks near ${esc(HUB.name)} (they’re listed under it)"></div>
    <div class="cbm-key" aria-hidden="true"><span><i class="c"></i>classic bike</span><span><i class="e"></i>e-bike</span><span><i class="o"></i>open dock</span><span><i class="ring"></i>1,000 ft from the station</span></div>
    <div class="cbm-sel" id="cbm-sel" aria-live="polite"></div>
    <h3 class="rr-list-h">Docks within about 1,000 ft</h3>
    <ul class="cbm-list" id="cbm-list"></ul>
    <p class="rr-small">Bikes and open docks from Citi Bike’s public feed, refreshed every minute; they can change before you get there. Distances are straight-line from the station. Rides are unlocked and paid for in Citi Bike’s own app. Not affiliated with Citi Bike.</p>`;
  document.body.append(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-cbm-close]')) { dlg.close(); return; }
    const row = e.target.closest('[data-cbm-dock]');
    if (row) cbSelect(row.dataset.cbmDock, true);
  });
  return dlg;
}
function cbPinHtml(d, s, sel, mini) {
  const cap = Math.max(d.cap, s.bikes + s.docks, 1), w = (n) => Math.round((n / cap) * 100);
  const n = s.k === 'closed' ? '×' : s.k === 'unknown' ? '–' : s.bikes;
  // (Zoomed out: a dot with the bikes, so the docks don't cover each other.)
  if (mini) return `<div class="cbm-pin mini ${s.k}"><b>${n}</b></div>`;
  return `<div class="cbm-pin ${s.k}${sel ? ' sel' : ''}"><span class="cbm-n">${CB_BIKE}<b>${n}</b>${s.ebikes ? `<em>${CB_BOLT}${s.ebikes}</em>` : ''}</span>${s.k === 'closed' || s.k === 'unknown' ? '' : `<span class="cbm-bar"><i class="c" style="width:${w(s.bikes - s.ebikes)}%"></i><i class="e" style="width:${w(s.ebikes)}%"></i><i class="o" style="width:${w(s.docks)}%"></i></span>`}${sel ? `<span class="cbm-nm">${esc(d.name)}</span>` : ''}</div>`;
}
const CB_NEAR_ZOOM = 17; // from here in: each dock's full pin, the station's name
function cbDrawPins() {
  if (!cbMap || !cbPins) return;
  cbPins.clearLayers();
  const mini = cbMap.getZoom() < CB_NEAR_ZOOM;
  // (Their own pane, above the subway entrances: the rotated map leaves
  // markers without a z-index, so the one chosen is drawn last, on top.)
  for (const d of [...cbDocks].sort((a, b) => (a.id === cbSel) - (b.id === cbSel))) {
    const s = cbState(d), sel = d.id === cbSel;
    L.marker(d.ll, { pane: 'cbmDocks', keyboard: false, title: `${d.name}: ${cbBikes(s)}, ${cbDocksText(s)}`, icon: L.divIcon({ className: 'cbm-mk', iconSize: [0, 0], html: cbPinHtml(d, s, sel, mini && !sel) }) })
      .on('click', () => cbSelect(d.id, false)).addTo(cbPins);
  }
  if (cbStn) cbStn.setIcon(cbStnIcon(!mini));
}
// The station: its tile, and its name once zoomed in. Under the docks, over
// the subway entrances (its own pane).
let cbStn = null;
function cbStnIcon(named) {
  const t = HUB.tab || { code: HUB.id.toUpperCase(), bg: '#7d2f26', ink: '#e6b751' };
  return L.divIcon({ className: 'cbm-mk', iconSize: [0, 0], html: `<div class="cbm-stn"><i style="background:${t.bg};color:${t.ink}">${esc(t.code)}</i>${named ? `<span>${esc(HUB.name)}</span>` : ''}</div>` });
}
function cbFill() {
  const note = $('cbm-note');
  if (note) {
    note.textContent = !cbSt ? (cbDown ? 'Citi Bike counts aren’t available right now.' : 'Loading the docks…')
      : `${cbDocks.length} dock${cbDocks.length === 1 ? '' : 's'} within about 1,000 ft. Bikes and open docks as of ${cbTime()}${cbOld() ? ': Citi Bike’s feed is behind' : ''}${cbDown ? ' (not updating right now)' : ''}.`;
    note.classList.toggle('old', !!(cbOld() || cbDown));
  }
  $('cbm-list').innerHTML = cbDocks.map((d) => {
    const s = cbState(d);
    return `<li><button type="button" class="cbm-row ${s.k}${d.id === cbSel ? ' on' : ''}" data-cbm-dock="${esc(d.id)}"${d.id === cbSel ? ' aria-current="true"' : ''}><span class="cbm-rn"><b>${esc(d.name)}</b><small>${cbFt(d.d)} away${d.cap ? ` · ${d.cap} docks` : ''}</small></span><span class="cbm-rc">${s.k === 'closed' ? '<span class="cbm-x">Closed</span>' : `<span class="cbm-b">${CB_BIKE}<b>${s.bikes}</b>${s.ebikes ? `<em>${CB_BOLT}${s.ebikes}</em>` : ''}</span><span class="cbm-o">${CB_DOCK}<b>${s.docks}</b></span>`}</span><span class="sr">: ${esc(cbBikes(s))}, ${esc(cbDocksText(s))}</span></button></li>`;
  }).join('');
  const d = cbSel && cbDocks.find((x) => x.id === cbSel);
  const s = d && cbState(d);
  $('cbm-sel').innerHTML = d ? `<div class="cbm-d ${s.k}"><span class="cbm-dn"><b>${esc(d.name)}</b><small>${cbFt(d.d)} from the station${d.cap ? ` · ${d.cap} docks` : ''}</small></span><span class="cbm-dc">${esc(cbBikes(s))} · ${esc(cbDocksText(s))}</span><a class="cbm-walk" href="${cbWalk(d)}" target="_blank" rel="noopener">Walk there ↗</a></div>` : '';
  cbDrawPins();
}
function cbSelect(id, move) {
  cbSel = id || null;
  cbFill();
  const d = cbSel && cbDocks.find((x) => x.id === cbSel);
  if (d && cbMap && move) {
    cbMap.flyTo(d.ll, Math.max(cbMap.getZoom(), 17.5), { duration: 0.5 });
    $('cbm-box').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}
async function cbOpen(id) {
  if (!cbDocks || !cbDocks.length) return;
  const dlg = cbDialog();
  cbSel = id || null;
  cbFill();
  if (!dlg.open) dlg.showModal();
  cbLoadStatus();
  const box = $('cbm-box');
  try {
    const L = await loadLeaflet();
    box.classList.remove('unavailable');
    if (!cbMap) {
      cbMap = L.map(box, nycMap({ scrollWheelZoom: false, attributionControl: true, maxZoom: 19 }));
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, className: 'rr-tiles',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Docks: Citi Bike',
      }).addTo(cbMap);
      L.circle(HUB.ll, { radius: CB_NEAR_M, color: '#e6b751', weight: 1.5, opacity: .7, dashArray: '4 6', fill: false, interactive: false }).addTo(cbMap);
      // (Beside the marker pane, so they stay upright on the turned map as markers do.)
      const host = cbMap.getPane('markerPane').parentElement;
      cbMap.createPane('cbmStn', host).style.zIndex = 620; // (the entrances: the marker pane, 600)
      cbMap.createPane('cbmDocks', host).style.zIndex = 640;
      cbStn = L.marker(HUB.ll, { pane: 'cbmStn', interactive: false, keyboard: false, icon: cbStnIcon(false) }).addTo(cbMap);
      // (The station's subway entrances, once zoomed in: maps.js.)
      if (typeof stationEntrances === 'function') stationEntrances(cbMap, (HUB.stations || []).map((x) => x.id));
      cbPins = L.layerGroup().addTo(cbMap);
      cbMap.on('zoomend', cbDrawPins);
    }
    cbDrawPins();
    const d = cbSel && cbDocks.find((x) => x.id === cbSel);
    setTimeout(() => {
      if (!cbMap) return;
      cbMap.invalidateSize();
      // (A dock: it and the station together, so the way between them shows.)
      if (d) cbMap.fitBounds(L.latLngBounds([HUB.ll, d.ll]), { padding: [56, 56], maxZoom: 17.5, animate: false });
      else cbMap.fitBounds(L.latLngBounds([HUB.ll, ...cbDocks.map((x) => x.ll)]), { padding: [36, 36], maxZoom: 17.5 });
    }, 60);
  } catch {
    box.classList.add('unavailable'); // (the list still shows)
  }
}

// ---- Wiring ----
if (CB_BASE) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cb-dock]');
    if (!b || b.closest('#cb-map')) return;
    e.preventDefault(); e.stopPropagation();
    cbOpen(b.dataset.cbDock);
  }, true);
  // Every minute while something shows the counts: the docks above the buses,
  // a line under a train, or the map.
  const shows = () => {
    const dlg = document.getElementById('cb-map');
    if (dlg && dlg.open) return true;
    if (cbPanel && cbPanel.offsetParent) return true;
    return !!document.querySelector('#rows .cb-pill');
  };
  setInterval(() => { if (!document.hidden && shows()) cbLoadStatus(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shows()) cbLoadStatus(); });
  cbLoadInfo().then(() => { cbRender(); return cbLoadStatus(true); }).catch(() => { cbDown = true; });
}
