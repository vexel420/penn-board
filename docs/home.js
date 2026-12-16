// Home (home.html): a card per saved board (owner, Dec 14, "Mockups to
// decide": "I want the bottom selector to be removed and replaced with the
// card design"). Your starred boards (boards.js, swFavs), each in its own
// colours with its next departures, tracks as they post and the alerts in
// effect, read live from that board's own feeds (summary.js). Edit: drag ≡ to
// reorder (or its arrow keys), swipe left or × to remove; hold a card to start.
// "+ Add a board" opens the full list with its stars (boards.js).
(function () {
  const $ = (id) => document.getElementById(id);
  const cardsEl = $('home-cards');
  let editing = false;
  let suppressClick = false;
  let hold = null;
  const sixWord = SW_MAX === 6 ? 'six' : String(SW_MAX);

  // ---- Opened by a board's installed app (owner, Dec 15: Home is the start
  // page): ?from=<that board's page>. The first time, that board goes on Home,
  // first, if there's room, so an app installed from a board still shows it.
  try {
    const from = /[?&]from=([a-z0-9-]+)/.exec(location.search);
    const h = from && SWITCH_HUBS.find((x) => x.page === `${from[1]}.html`);
    if (h && !swGet(`homeFrom:${h.id}`, null)) {
      swSet(`homeFrom:${h.id}`, '1');
      const f = swFavs();
      if (!f.includes(h.id) && f.length < SW_MAX) swSetFavs([h.id, ...f]);
    }
  } catch {}

  // ---- The time in New York ----
  function tick() {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date());
    const g = (k) => (p.find((x) => x.type === k) || {}).value || '';
    $('home-clk').textContent = `${g('hour')}:${g('minute')} ${g('dayPeriod').toUpperCase()}`;
  }

  // ---- The cards ----
  const head = (h) => `<span class="hc-tile" aria-hidden="true">${swEsc(h.tab.code)}</span><span class="hc-name"><b>${swEsc(swName(h))}</b><small>${swEsc(h.kicker || '')}</small></span>`;
  const cardStyle = (h) => `--hc-bg:${h.tab.bg};--hc-ink:${h.tab.ink}${h.tab.stripe ? `;--hc-stripe:${h.tab.stripe}` : ''}`;
  function cardHtml(h, i, n) {
    if (editing) {
      return `<article class="hc" data-hub="${h.id}" style="${cardStyle(h)}"><div class="hc-h">${head(h)}
        <button type="button" class="hc-x" data-remove="${h.id}" aria-label="Remove ${swEsc(swName(h))} from Home">×</button>
        <button type="button" class="hc-grip" data-grip="${h.id}" aria-label="Move ${swEsc(swName(h))}, ${i + 1} of ${n}: drag, or use the up and down arrow keys" aria-describedby="home-note">≡</button></div></article>`;
    }
    return `<article class="hc" data-hub="${h.id}" style="${cardStyle(h)}"><a class="hc-h" href="${h.page}">${head(h)}<span class="hc-go" aria-hidden="true">›</span></a>
      <div class="hc-b" data-body="${h.id}">${BoardSummary.bodyHtml(h.id)}</div></article>`;
  }
  function render() {
    const f = swFavs().map(swHub).filter(Boolean);
    document.body.classList.toggle('editing', editing);
    $('home-title').hidden = !editing;
    $('home-done').hidden = !editing;
    $('home-clk').hidden = editing;
    document.querySelector('.home-logo .sw-wm').hidden = editing;
    $('home-acts').hidden = editing;
    cardsEl.innerHTML = f.length ? f.map((h, i) => cardHtml(h, i, f.length)).join('')
      : `<div class="home-empty"><p><b>No boards yet.</b> Add the stations you use: each one shows here as a card with its next departures, tracks as they post, and alerts.</p></div>`;
    $('home-note').innerHTML = editing
      ? 'Drag ≡ to reorder, or use its arrow keys. Swipe a card left, or tap ×, to remove it.'
      : f.length ? `Cards follow your starred boards, up to ${sixWord}. Tap a card to open its board; hold one, or <button type="button" class="home-edit" id="home-edit">Edit</button>, to reorder.` : '';
    updateSum();
    drawRoutes();
  }
  // Only a card's body (its departures), as its data comes in.
  function updateBody(id) {
    if (editing) return;
    const b = cardsEl.querySelector(`[data-body="${id}"]`);
    if (b) b.innerHTML = BoardSummary.bodyHtml(id);
  }
  function updateBodies() { swFavs().forEach(updateBody); updateSum(); }

  // ---- At the top: the alerts on your boards, and a track just posted ----
  function updateSum() {
    const el = $('home-sum'), nowS = Date.now() / 1000;
    if (editing) { el.innerHTML = ''; el.dataset.html = ''; drawAlerts([]); return; }
    let alerts = 0, track = null;
    for (const id of swFavs()) {
      const d = BoardSummary.get(id);
      if (!d) continue;
      alerts += d.alerts || 0;
      const r = d.deps.find((x) => x.track && x.at >= nowS - 60);
      if (r && r.at - nowS < 30 * 60 && (!track || r.at < track.at)) track = { ...r, h: swHub(id) };
    }
    const list = alertList();
    alerts = list.length;
    if (!alerts && alertsOpen) alertsOpen = false;
    const chips = [];
    if (alerts) chips.push(`<button type="button" class="home-chip al" id="home-al" aria-expanded="${alertsOpen}" aria-controls="home-alerts"><span aria-hidden="true">⚠</span> ${alerts} alert${alerts === 1 ? '' : 's'} on your boards <span class="home-chev" aria-hidden="true">${alertsOpen ? '▴' : '▾'}</span></button>`);
    if (track) chips.push(`<span class="home-chip ok">${swEsc(track.h.short || track.h.tab.label)} · ${track.bus ? 'gate' : 'track'} ${swEsc(track.track)} posted</span>`);
    // (Drawn again only when it changes, so the chip keeps its focus.)
    const html = chips.join('');
    if (el.dataset.html !== html) { const had = document.activeElement && document.activeElement.id === 'home-al'; el.innerHTML = html; el.dataset.html = html; if (had && $('home-al')) $('home-al').focus({ preventScroll: true }); }
    drawAlerts(list);
  }
  // ---- The alerts on your boards (owner, Dec 16: "click on the alerts on
  // your boards to see the alerts"): every notice in effect on your starred
  // boards, each once, the boards it's on beside it, the most pressing first.
  let alertsOpen = false;
  function alertList() {
    const by = new Map();
    for (const id of swFavs()) {
      const d = BoardSummary.get(id), h = swHub(id);
      if (!d || !h) continue;
      for (const n of d.notes || (d.alert ? [{ text: d.alert, urgent: d.alertUrgent }] : [])) {
        const k = String(n.text).replace(/\s+/g, ' ').trim();
        if (!k) continue;
        if (!by.has(k)) by.set(k, { text: n.text, urgent: false, hubs: [] });
        const a = by.get(k);
        a.urgent = a.urgent || n.urgent;
        if (!a.hubs.includes(h)) a.hubs.push(h);
      }
    }
    return [...by.values()].sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  }
  function drawAlerts(list) {
    const box = $('home-alerts');
    if (editing || !alertsOpen || !list.length) { box.hidden = true; box.innerHTML = ''; box.dataset.html = ''; return; }
    const html = `<ul class="ha-list">${list.map((a) => `<li class="ha${a.urgent ? ' urgent' : ''}"><p class="ha-t"><span aria-hidden="true">⚠</span> ${BoardSummary.noticeHtml(a.text)}</p>`
      + `<p class="ha-on">On ${a.hubs.map((h) => `<a href="${swEsc(h.page)}">${swEsc(swName(h))}</a>`).join(', ')}</p></li>`).join('')}</ul>`;
    box.hidden = false;
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
  }

  // ---- Your routes: boards made from a route, opened on this device, not on Home yet ----
  function drawRoutes() {
    const box = $('home-routes'), favs = swFavs();
    const rs = editing ? [] : swRoutesRead().filter((h) => !favs.includes(h.id));
    if (!rs.length) { box.hidden = true; box.innerHTML = ''; return; }
    const full = favs.length >= SW_MAX;
    box.hidden = false;
    box.innerHTML = `<h2 class="hr-h" id="home-routes-h">Your routes</h2><p class="hr-note">Boards you made from a route in Where to, on this device.${full ? ` Home has ${sixWord} boards: remove one to add a route.` : ''}</p>`
      + `<ul class="hr-list">${rs.map((h) => `<li class="hr" style="${cardStyle(h)}"><a class="hr-a" href="${swEsc(h.page)}">${head(h)}</a>`
        + `<button type="button" class="hr-add" data-route-add="${swEsc(h.id)}"${full ? ' disabled' : ''} aria-label="Add ${swEsc(swName(h))} to Home">+ Add to Home</button>`
        + `<button type="button" class="hr-x" data-route-forget="${swEsc(h.id)}" aria-label="Forget ${swEsc(swName(h))}">×</button></li>`).join('')}</ul>`;
  }

  // ---- Live data: every board, every 30 seconds while Home is in sight ----
  let timer = 0;
  function loadAll() {
    clearTimeout(timer);
    if (document.hidden) return;
    for (const id of swFavs()) BoardSummary.load(id, 25);
    timer = setTimeout(loadAll, 30000);
  }
  BoardSummary.on((id) => { updateBody(id); updateSum(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadAll(); updateBodies(); } });
  // (The events, for the stadiums in "+ Add a board".)
  swLoadEvents().catch(() => {});

  // ---- Edit: reorder, remove, and undo ----
  function setEditing(on) {
    editing = on;
    render();
    if (on) { const g = cardsEl.querySelector('.hc-grip'); if (g) g.focus({ preventScroll: true }); }
    else { loadAll(); const e = $('home-edit'); if (e) e.focus({ preventScroll: true }); }
  }
  let undoTimer = 0;
  function removeBoard(id) {
    const before = swFavs(), h = swHub(id);
    swSetFavs(before.filter((x) => x !== id));
    const u = $('home-undo');
    u.innerHTML = `Removed ${swEsc(swName(h))}. <button type="button" id="home-undo-btn">Undo</button>`;
    u.hidden = false;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { u.hidden = true; }, 7000);
    $('home-undo-btn').addEventListener('click', () => { swSetFavs(before); u.hidden = true; });
  }
  const say = (msg) => { const n = $('home-live'); if (n) n.textContent = msg; };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#home-edit')) { setEditing(true); return; }
    if (e.target.closest('#home-al')) { alertsOpen = !alertsOpen; updateSum(); if (alertsOpen) say(`${alertList().length} alerts shown below`); return; }
    const ra = e.target.closest('[data-route-add]');
    if (ra) {
      const id = ra.dataset.routeAdd, h = swRoutesRead().find((x) => x.id === id);
      if (swStarRoute(id)) { say(`${h ? swName(h) : 'The route'} added to Home`); window.dispatchEvent(new CustomEvent('sw-added', { detail: id })); }
      return;
    }
    const rf = e.target.closest('[data-route-forget]');
    if (rf) { const h = swRoutesRead().find((x) => x.id === rf.dataset.routeForget); if (h) swRouteKeep(h, false); drawRoutes(); return; }
    if (e.target.closest('#home-done')) { setEditing(false); return; }
    const x = e.target.closest('[data-remove]');
    if (x) { removeBoard(x.dataset.remove); return; }
    // (Anywhere on a card opens its board, as its name does.)
    if (suppressClick) { e.preventDefault(); suppressClick = false; return; }
    const body = !editing && e.target.closest('.hc-b');
    if (body) { const a = body.parentElement.querySelector('a.hc-h'); if (a) location.href = a.href; }
  }, true);
  // Arrow keys on ≡: move the card.
  cardsEl.addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-grip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.dataset.grip, f = swFavs(), i = f.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1);
    if (i < 0 || i >= f.length) return;
    swMove(id, i);
    const g2 = cardsEl.querySelector(`[data-grip="${id}"]`);
    if (g2) g2.focus();
    say(`${swName(swHub(id))}: ${i + 1} of ${f.length}`);
  });

  // Pointer: hold a card to edit; drag ≡ to reorder; swipe left to remove.
  cardsEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const card = e.target.closest('.hc');
    if (!card) return;
    if (!editing) {
      // Hold (half a second, without moving) to start editing.
      const x0 = e.clientX, y0 = e.clientY;
      hold = { x0, y0, t: setTimeout(() => {
        hold = null;
        // (The click that ends the hold doesn't open the board.)
        suppressClick = true;
        document.addEventListener('pointerup', () => setTimeout(() => { suppressClick = false; }, 60), { once: true });
        if (navigator.vibrate) navigator.vibrate(10);
        setEditing(true);
      }, 550) };
      return;
    }
    const grip = e.target.closest('[data-grip]');
    if (grip) { startDrag(card, grip, e); return; }
    if (!e.target.closest('button')) startSwipe(card, e);
  });
  const cancelHold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
  cardsEl.addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) > 8) cancelHold(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => cardsEl.addEventListener(t, cancelHold));
  cardsEl.addEventListener('contextmenu', (e) => { if (e.target.closest('.hc') && (hold || editing)) e.preventDefault(); });

  function startDrag(card, grip, e) {
    e.preventDefault();
    const startY = e.clientY, gap = parseFloat(getComputedStyle(cardsEl).rowGap) || 10;
    let shift = 0;
    grip.setPointerCapture(e.pointerId);
    card.classList.add('dragging');
    const move = (ev) => {
      const dy = ev.clientY - startY;
      card.style.transform = `translateY(${dy - shift}px)`;
      const r = card.getBoundingClientRect(), mid = r.top + r.height / 2;
      const next = card.nextElementSibling, prev = card.previousElementSibling;
      if (next && mid > next.getBoundingClientRect().top + next.offsetHeight / 2) {
        shift += next.offsetHeight + gap; cardsEl.insertBefore(next, card);
      } else if (prev && mid < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
        shift -= prev.offsetHeight + gap; cardsEl.insertBefore(card, prev);
      }
      card.style.transform = `translateY(${dy - shift}px)`;
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      card.classList.remove('dragging');
      card.style.transform = '';
      const order = [...cardsEl.querySelectorAll('.hc')].map((c) => c.dataset.hub);
      if (order.join() !== swFavs().join()) swSetFavs(order);
      const g2 = cardsEl.querySelector(`[data-grip="${card.dataset.hub}"]`);
      if (g2) g2.focus({ preventScroll: true });
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  }
  function startSwipe(card, e) {
    const x0 = e.clientX, y0 = e.clientY, el = card.querySelector('.hc-h');
    let dx = 0, sideways = null;
    const move = (ev) => {
      const mx = ev.clientX - x0, my = ev.clientY - y0;
      if (sideways == null && Math.hypot(mx, my) > 8) { sideways = Math.abs(mx) > Math.abs(my); if (sideways) card.setPointerCapture(ev.pointerId); }
      if (!sideways) return;
      dx = Math.min(0, mx);
      el.style.transform = `translateX(${dx}px)`;
      card.classList.toggle('going', dx < -90);
    };
    const up = () => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', up);
      if (dx < -90) { el.style.transform = 'translateX(-110%)'; setTimeout(() => removeBoard(card.dataset.hub), 160); return; }
      el.style.transform = '';
      card.classList.remove('going');
    };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', up);
  }

  // Starred or unstarred here, in "+ Add a board" or in another tab: the cards follow.
  window.addEventListener('sw-boards', () => { render(); loadAll(); });
  // (A board just added from "+ Add a board": scrolled to.)
  window.addEventListener('sw-added', (e) => { const c = cardsEl.querySelector(`.hc[data-hub="${e.detail}"]`); if (c) { c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const a = c.querySelector('a.hc-h'); if (a) a.focus({ preventScroll: true }); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && alertsOpen && !editing) { alertsOpen = false; updateSum(); const c = $('home-al'); if (c) c.focus(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing && !document.querySelector('#sw-sheet:not([hidden]), #sw-pal:not([hidden])')) setEditing(false); });

  document.body.insertAdjacentHTML('beforeend', '<p class="home-vh" id="home-live" aria-live="polite"></p>');
  tick(); setInterval(tick, 5000);
  render(); loadAll();
  setInterval(() => { if (!document.hidden) updateBodies(); }, 20000);
})();
