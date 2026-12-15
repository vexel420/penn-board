// Part of the board engine. My usual trip (owner, Dec 4: "I like all 10 ideas",
// built Dec 14: "do all of the ready to build tasks").
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- My usual trip ----------
// Pin a line and direction on a board (the uptown Q at Herald Sq, the Q70 at
// Jackson Hts, NJ Transit's Northeast Corridor at Secaucus): its next times
// stay at the top of the board, under the tabs, whichever tab is open. One per
// board, kept on this device only (localStorage "usualTrip": {board: {k, label}}).
// Every row that can be pinned carries data-pin (core.js pinAttr), so the card
// shows those rows as the board draws them, notes and pills included. Trains
// and the bus terminal's departures are drawn from the board's data instead,
// since the departures list only redraws while its own tab is open.
const TRIP_KEY = 'usualTrip';
const TRIP_GROUPS = ['Subway', 'PATH', 'Trains', 'Ferries', 'Light rail', 'Buses'];
const PIN_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 2.3l6.1 6.1-1.9.6-3.3 3.3.4 4.4-1.7 1.7-4.2-4.2-5.6 5.6H4.2v-1.2l5.6-5.6-4.2-4.2 1.7-1.7 4.4.4 3.3-3.3z" fill="currentColor"/></svg>';
function tripAll() {
  try { const x = JSON.parse(localStorage.getItem(TRIP_KEY) || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; }
}
function tripGet() {
  const x = tripAll()[HUB.id];
  return x && typeof x.k === 'string' && x.k ? { k: x.k, label: String(x.label || '') } : null;
}
function tripSet(pin) {
  const all = tripAll();
  if (pin) all[HUB.id] = { k: pin.k, label: pin.label }; else delete all[HUB.id];
  try { localStorage.setItem(TRIP_KEY, JSON.stringify(all)); } catch {}
}
// The rows on the board for a pin (not the card's own copies).
const tripBoardRows = (k) => [...document.querySelectorAll('[data-pin]')].filter((el) => el.dataset.pin === k && !el.closest('#usual-trip, #trip-pick'));
// Trains (or the bus terminal's buses): the railroad's line, and at a station
// trains pass through both ways, which way ("To New York", as the chips say).
// (Away from the city: the chip's own words where it has them, "To Long
// Island"; where it says "Elsewhere" or has none, "Away from New York".)
function tripBoundText(b) {
  if (!b) return '';
  const chip = (x) => String((document.querySelector(`.chips [data-carrier="${x}"]`) || {}).textContent || '').trim();
  const w = chip('W');
  if (b === 'W') return w || 'Inbound';
  const e = chip('E');
  return e && !/^elsewhere$/i.test(e) ? e : w ? `Away from ${w.replace(/^to\s+/i, '')}` : 'Outbound';
}
// (The bus terminal's buses: by route, or by company where there's no route number.)
const tripRailKey = (r) => `rail|${r.carrier}|${r.bus ? r.plate : r.line}|${HUB.through ? r.bound || '' : ''}`;
function tripRailLabel(r) {
  if (r.bus) {
    const who = r.carrier === 'njtbus' ? 'NJ Transit' : String(r.meta || '').split(/,| · /)[0];
    return [/^\d/.test(r.plate) ? `Route ${r.plate}` : r.plate, who !== r.plate ? who : ''].filter(Boolean).join(' · ');
  }
  return [r.line || CARRIERS[r.carrier], tripBoundText(HUB.through ? r.bound : '')].filter(Boolean).join(' · ');
}
const tripPlate = (r) => `<span class="plate ${esc(r.plateClass || r.carrier)}">${esc(r.plate || CARRIERS[r.carrier])}</span>`;
const tripDeps = () => (board && board.departures ? visibleRows(board.departures, 'departures') : []);
// The badge beside the pin's name: the line's bullet, the railroad's plate, or the row's own mark.
function tripBadge(k) {
  const [kind, a, b] = k.split('|');
  if (kind === 'sub') return bulletHtml(b, 'small');
  if (kind === 'rail') { const r = tripDeps().find((x) => tripRailKey(x) === k); return r ? tripPlate(r) : `<span class="plate ${esc(a)}">${esc(CARRIERS[a] || a)}</span>`; }
  const row = tripBoardRows(k)[0], mark = row && row.firstElementChild;
  if (!mark || mark.matches('.sdest')) return '';
  // (A bus's badge is a link to its route page on the board; here it's text,
  // as it sits in the picker's buttons: a link in a button is two controls in one.)
  if (mark.matches('a')) { const s = document.createElement('span'); s.className = mark.className; s.innerHTML = mark.innerHTML; return tripClean(s); }
  return tripClean(mark);
}
// A copy of a board row for the card: plain text for flip tiles, and without
// the keys the board finds its own rows by.
function tripClean(el, svc, away) {
  const c = el.cloneNode(true);
  if (svc) { const d = c.querySelector('.sdest, .b-wrap'); if (d) d.insertAdjacentHTML('afterbegin', `<small class="ut-svc">${esc(svc)}</small>`); }
  // (Option C: times sooner than the rider can get here, dimmed on the card only.)
  if (away) c.querySelectorAll('.lt[data-m]').forEach((x) => { if (+x.dataset.m < away) { x.classList.add('cant'); x.title = `Sooner than you can get here (${away} min away)`; } });
  c.querySelectorAll('.fl').forEach((x) => x.replaceWith(document.createTextNode(x.getAttribute('aria-label') || '')));
  c.querySelectorAll('.dname.changing').forEach((x) => { const i = x.querySelector('.in'); x.classList.remove('changing'); x.innerHTML = i ? i.innerHTML : x.innerHTML; });
  for (const x of [c, ...c.querySelectorAll('*')]) ['id', 'data-k', 'data-pin', 'data-pin-label', 'data-pin-group'].forEach((a) => x.removeAttribute(a));
  return c.outerHTML;
}
// ---------- Option C: leave-by on My usual trip (owner, Dec 15) ----------
// With the board's leave-by set to C (core.js leaveStyle), the card has a
// "⏱ N min away" button: how long the rider takes to reach this station's
// platform, set once on the card and kept on this device for each board
// (localStorage "tripAway": {board: minutes}). Its trains then say "Leave now"
// or "Leave by 5:57" (following a late train's expected time, as the reminder
// does), and trains the rider can't make aren't listed. On a subway, bus,
// PATH or ferry pin the card's times sooner than that are dimmed, and a line
// under them says when to leave for the first one the rider can make. The
// rest of the board doesn't change. Your own minutes: nothing is guessed.
const TRIP_AWAY_KEY = 'tripAway';
let tripAways = (() => { try { const x = JSON.parse(localStorage.getItem(TRIP_AWAY_KEY) || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } })();
const tripAway = () => (leaveStyle === 'c' ? Math.max(0, +tripAways[HUB.id] || 0) : 0);
function tripAwaySet(m) {
  if (m) tripAways[HUB.id] = m; else delete tripAways[HUB.id];
  try { localStorage.setItem(TRIP_AWAY_KEY, JSON.stringify(tripAways)); } catch {}
}
let tripAwayOpen = false;
// "Leave now" from the leave-by time (until it's 90 s past, as on the rows),
// otherwise "Leave by 5:57".
function tripLeaveHtml(at) {
  if (at - Date.now() / 1000 <= 0 || countdown(at) === 'now') return '<b class="ut-go">Leave now</b>';
  const c = clock(at);
  return `<span class="ut-by">Leave by <b>${c.hm}</b>${c.ap !== clock(Date.now() / 1000).ap ? `<small>${c.ap}</small>` : ''}</span>`;
}
// The next three trains (or buses) on a pinned railroad line, from the board's data.
function tripRailHtml(k) {
  const nowS = Date.now() / 1000, away = tripAway();
  let rows = tripDeps().filter((r) => tripRailKey(r) === k && r.tone !== 'departed' && (r.leaves ?? r.time) > nowS - 60);
  // (Option C: only the trains the rider can still make from N min away.)
  if (away) rows = rows.filter((r) => (r.leaves ?? r.time) - away * 60 > nowS - 90);
  return rows.slice(0, 3).map((r) => {
    const shown = shownStatus(r, 'departures');
    const at = r.leaves ?? r.time, t = clock(at), m = Math.max(0, Math.round((at - nowS) / 60));
    const where = r.track ? `${r.bus ? 'Gate' : 'Track'} ${r.track}` : r.trackLikely ? `usually ${r.bus ? 'gate' : 'track'} ${r.trackLikely}` : `${r.bus ? 'Gate' : 'Track'} not posted yet`;
    const level = LEVEL_COLUMN && r.where ? ` · ${r.where}` : '';
    // (With the leave-by on, the right column says when to leave, and the
    // countdown to the train moves under its name.)
    const lb = away && shown.tone !== 'stop' && r.tone !== 'final';
    const mins = shown.tone === 'stop' ? '' : lb ? tripLeaveHtml(at - away * 60) : awayDim(m, m < 1 ? '<b class="now">now</b>' : m < 60 ? `<b>${m}</b> min` : `<b>${t.hm}</b> ${t.ap}`);
    const left = lb ? ` · ${countdown(at) === 'now' ? 'leaves now' : countdown(at)}` : '';
    // (The railroad's plate is in the card's heading: each train leads with its time.)
    return `<div class="sline ut-rail"><span class="ut-time"><b>${t.hm}</b><small>${t.ap}</small></span>`
      + `<span class="sdest"><span class="dname">${esc(r.place)}</span><small>${esc(where)}${esc(level)}${esc(left)} · <span class="ut-st ${esc(shown.tone || '')}">${esc(shown.status || '')}</span></small></span>`
      + `<span class="smins${lb ? ' ut-lb' : ''}">${mins}</span></div>`;
  }).join('');
}
// Under a subway, bus, PATH or ferry pin's rows (option C): when to leave for
// the first time on the card the rider can make (the card's copies carry each
// time's minutes, core.js awayDim).
function tripAwayNote(box, away) {
  const ms = [...box.querySelectorAll('.lt[data-m]')].map((x) => +x.dataset.m).filter((m) => m >= away).sort((a, b) => a - b);
  if (!ms.length) return `<p class="ut-note">${CLOCK_IC}<span>From ${away} min away you can’t make any of these.</span></p>`;
  const go = ms[0] - away;
  return `<p class="ut-note">${CLOCK_IC}<span>From ${away} min away: <b>${go < 1 ? 'leave now' : `leave in ${go} min`}</b>, for the one in ${ms[0]} min.</span></p>`;
}
function tripNoneText(k) {
  const kind = k.split('|')[0];
  if (kind === 'rail') return 'None listed in the next few hours. The board below has any changes.';
  if (kind === 'sub') return 'No trains listed right now. The board below has any changes.';
  return 'Nothing listed right now. The board below has any changes.';
}
// The card at the top (a timed redraw: boot.js wraps it in the scroll gate).
let tripShown = '';
function renderUsualTrip() {
  const box = document.getElementById('usual-trip');
  if (!box) return;
  const pin = tripGet();
  document.body.classList.toggle('has-trip', !!pin);
  if (!pin) { box.hidden = true; if (tripShown) { box.innerHTML = ''; tripShown = ''; } return; }
  let rows = '', note = '';
  const away = tripAway(), rail = pin.k.startsWith('rail|');
  if (rail) {
    rows = tripRailHtml(pin.k);
    if (away && rows) note = `<p class="ut-note">${CLOCK_IC}<span>Trains you can’t make from ${away} min away aren’t listed.</span></p>`;
  } else {
    const els = tripBoardRows(pin.k).slice(0, 3);
    // (The subway's Express and Local sections: named on each copy when both are there.)
    const svcOf = (el) => { const h = el.closest('.svc') && el.closest('.svc').querySelector('h4'); return h ? h.textContent.trim() : ''; };
    const both = new Set(els.map(svcOf)).size > 1;
    rows = els.map((el) => tripClean(el, both ? svcOf(el) : '', away)).join('');
    if (away && els.length) { const t = document.createElement('div'); t.innerHTML = rows; note = tripAwayNote(t, away); }
  }
  // (Option C: how far away the rider is, set here; the choices open under the heading.)
  const awayBtn = leaveStyle === 'c' ? `<button type="button" class="ut-away-b${away ? ' on' : ''}" data-trip-away aria-expanded="${tripAwayOpen}" aria-controls="ut-away">${CLOCK_IC}${away ? `${away} min away` : 'Leave-by'}</button>` : '';
  const chooser = leaveStyle === 'c' && tripAwayOpen
    ? `<div class="ut-away" id="ut-away" role="group" aria-label="How long it takes you to reach the platform"><p>How long to the platform from where you are?</p>${AWAY_CHOICES.map((m) => `<button type="button" data-trip-away-m="${m}" aria-pressed="${m === away}">${m ? `${m} min` : 'Off'}</button>`).join('')}<small>Your own minutes, kept on this device for this board. The board doesn’t guess walking times.</small></div>`
    : '';
  const html = `<div class="ut-head"><span class="ut-k">${PIN_IC}My usual trip</span>`
    + `<span class="ut-name">${tripBadge(pin.k)}<b>${esc(pin.label)}</b></span>`
    + `<span class="ut-acts">${awayBtn}<button type="button" data-trip-open aria-haspopup="dialog">Change</button><button type="button" class="ut-x" data-trip-unpin aria-label="Unpin my usual trip">✕</button></span></div>`
    + chooser
    + `<div class="ut-rows ut-${esc(pin.k.split('|')[0])}">${rows || `<p class="ut-none">${esc(away && rail ? `None you can make from ${away} min away in the next few hours.` : tripNoneText(pin.k))}</p>`}</div>${note}`;
  box.hidden = false;
  if (html === tripShown) return;
  tripShown = html;
  box.innerHTML = html;
}
// What can be pinned here: each subway line both ways (hub.js, running now or
// not), then PATH, trains, ferries, light rail and buses as the board lists them.
function tripOptions() {
  const out = [], seen = new Set();
  const add = (o) => { if (!o.k || seen.has(o.k)) return; seen.add(o.k); out.push(o); };
  for (const stn of HUB.stations || []) {
    for (const line of stn.lines) {
      const names = new Set();
      for (const dir of ['N', 'S']) {
        const d = ((HUB.dirs || {})[stn.id] || {})[dir];
        if (!d || names.has(d)) continue; // (the shuttle: one name both ways)
        names.add(d);
        add({ group: 'Subway', head: HUB.stations.length > 1 && stn.platform ? `Subway · ${stn.platform}` : 'Subway', k: `sub|${stn.id}|${line}|${dir}`, label: d });
      }
    }
  }
  for (const el of document.querySelectorAll('[data-pin]')) {
    if (el.closest('#usual-trip, #trip-pick') || el.dataset.pin.startsWith('sub|')) continue;
    add({ group: el.dataset.pinGroup || 'Buses', k: el.dataset.pin, label: el.dataset.pinLabel || '' });
  }
  // (Trains by railroad and line, toward the city first.)
  const deps = [...tripDeps()].sort((a, b) => String(a.carrier).localeCompare(b.carrier) || String(a.bus ? a.plate : a.line).localeCompare(String(b.bus ? b.plate : b.line), 'en', { numeric: true }) || String(b.bound || '').localeCompare(String(a.bound || '')));
  for (const r of deps) add({ group: r.bus ? 'Buses' : 'Trains', k: tripRailKey(r), label: tripRailLabel(r), rail: r });
  return out;
}
function tripPickHtml() {
  const pin = tripGet(), opts = tripOptions();
  // (In TRIP_GROUPS order; the subway by platform.)
  const groups = [];
  for (const g of TRIP_GROUPS) {
    for (const o of opts.filter((x) => x.group === g)) {
      const h = o.head || g, last = groups[groups.length - 1];
      if (last && last[0] === h) last[1].push(o); else groups.push([h, [o]]);
    }
  }
  const btn = (o) => {
    const mark = o.rail ? tripPlate(o.rail) : tripBadge(o.k);
    const on = !!pin && pin.k === o.k;
    return `<button type="button" class="tp-opt${on ? ' on' : ''}" data-trip-k="${esc(o.k)}" data-trip-label="${esc(o.label)}" aria-pressed="${on}">${mark}<span>${esc(o.label)}</span></button>`;
  };
  return `<div class="tp-head"><h2 id="tp-h">${PIN_IC}Pin your usual trip</h2><button type="button" class="tp-close" data-trip-close>Close</button></div>`
    + '<p class="tp-sub">Its next times stay at the top of this board, whichever tab is open. One for each board, kept on this device.</p>'
    + `<div class="tp-list">${groups.map(([g, os]) => `<h3>${esc(g)}</h3><div class="tp-grid${g.startsWith('Subway') ? ' tp-two' : ''}">${os.map(btn).join('')}</div>`).join('') || '<p class="ut-none">Nothing to pin until the times load.</p>'}</div>`
    + (pin ? '<button type="button" class="tp-unpin" data-trip-unpin>Unpin my usual trip</button>' : '');
}
function tripOpen() {
  let d = document.getElementById('trip-pick');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'trip-pick'; d.className = 'trip-pick'; d.setAttribute('aria-labelledby', 'tp-h');
    document.body.appendChild(d);
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // (a tap outside the sheet)
  }
  d.innerHTML = tripPickHtml();
  if (!d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
  const on = d.querySelector('.tp-opt.on');
  if (on) on.focus();
}
const tripClose = () => { const d = document.getElementById('trip-pick'); if (d && d.open) d.close(); };
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-trip-open]')) { e.preventDefault(); tripOpen(); return; }
  // (Option C: the minutes, on the card.)
  if (e.target.closest('[data-trip-away]')) {
    tripAwayOpen = !tripAwayOpen; renderUsualTrip();
    const f = document.querySelector(tripAwayOpen ? '#ut-away [aria-pressed="true"]' : '#usual-trip [data-trip-away]');
    if (f) f.focus();
    return;
  }
  const am = e.target.closest('[data-trip-away-m]');
  if (am) {
    tripAwaySet(+am.dataset.tripAwayM); tripAwayOpen = false; renderUsualTrip();
    const f = document.querySelector('#usual-trip [data-trip-away]');
    if (f) f.focus();
    return;
  }
  const opt = e.target.closest('[data-trip-k]');
  if (opt) {
    tripSet({ k: opt.dataset.tripK, label: opt.dataset.tripLabel });
    tripClose(); renderUsualTrip();
    const box = document.getElementById('usual-trip');
    if (box && box.getBoundingClientRect().top < 0) progScroll(() => box.scrollIntoView({ block: 'start' }));
    return;
  }
  if (e.target.closest('[data-trip-unpin]')) { tripSet(null); tripClose(); renderUsualTrip(); return; }
  if (e.target.closest('[data-trip-close]')) tripClose();
});
// The card, under the tabs; "My usual trip" beside "To the airport" and "Notify me".
(function () {
  const controls = document.querySelector('.controls');
  if (!controls || document.getElementById('usual-trip')) return;
  const box = document.createElement('section');
  box.id = 'usual-trip'; box.className = 'usual-trip'; box.hidden = true;
  box.setAttribute('aria-label', 'My usual trip');
  controls.after(box);
  const bar = document.querySelector('.trip-bar');
  if (bar) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'trip-btn'; b.dataset.tripOpen = ''; b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML = `${PIN_IC}My usual trip`;
    bar.appendChild(b);
  }
  // Fresh with the board: whenever a list the pin can come from is redrawn,
  // and each 15 s for trains (their list only redraws on its own tab).
  // (Not for flip tiles turning over: the card shows their text, not the tiles.)
  const watch = new MutationObserver((ms) => { if (tripGet() && !ms.every((m) => m.target.closest && m.target.closest('.fl'))) renderUsualTrip(); });
  for (const id of ['subway', 'path', 'hub-buses', 'rows', 'ferries', 'si-ferry', 'lightrail']) {
    const el = document.getElementById(id);
    if (el) watch.observe(el, { childList: true, subtree: true });
  }
  setInterval(() => { const p = tripGet(); if (p && p.k.startsWith('rail|')) renderUsualTrip(); }, 15000);
})();
