// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Holding still while the reader scrolls, the scroll debug, keeping the place on reload.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- Hold still while the reader scrolls (owner, Nov 30) ----------
// iPhone and iPad Safari jump or stutter when a page replaces its content
// while a finger is on it or it's still gliding after one. Timed redraws (new
// data, Take turns, countdowns) wait until the page is still, then run
// together, and the reader's place is kept by the row at the top of the
// screen. Anything the reader taps or picks redraws at once, as before.
const gate = { touching: false, lastInput: 0, lastScroll: 0, lastLift: 0, lastUser: 0, progAt: 0, userEvt: 0, pending: new Map(), timer: 0, queued: false, running: false, held: 0 };
const scrollBusy = () => gate.touching || performance.now() - gate.lastScroll < 350;
// The reader moved the page (a touch, a wheel, a scroll the board didn't make)
// since time t: the board's own place-keeping then never pulls against them.
const userMovedSince = (t) => gate.touching || gate.lastUser > t;
// The board's own scrolls, told apart from the reader's.
function progScroll(f) { gate.progAt = performance.now(); f(); }
addEventListener('touchstart', () => { gate.touching = true; gate.lastUser = gate.lastInput = performance.now(); }, { passive: true, capture: true });
// (Input the reader gives that can scroll: a finger, a wheel, a key, a mouse on the scroll bar.)
['wheel', 'keydown', 'mousedown', 'click'].forEach((t) => addEventListener(t, () => { gate.lastInput = performance.now(); }, { passive: true, capture: true }));
const liftFinger = () => { gate.touching = false; gate.lastScroll = gate.lastLift = performance.now(); };
addEventListener('touchend', liftFinger, { passive: true, capture: true });
addEventListener('touchcancel', liftFinger, { passive: true, capture: true });
addEventListener('scroll', () => { const n = performance.now(); gate.lastScroll = n; if (n - gate.progAt > 150) gate.lastUser = n; }, { passive: true, capture: true });
addEventListener('wheel', () => { gate.lastScroll = gate.lastLift = gate.lastUser = performance.now(); }, { passive: true, capture: true });
// (On window, in the capture phase: before any of the page's own handlers.)
['click', 'change', 'input', 'keydown', 'submit'].forEach((t) => addEventListener(t, () => { gate.userEvt = performance.now(); }, true));
function gated(name, fn) {
  return function (...args) {
    // (Inside a run already, or straight from something the reader did: now.)
    if (gate.running || performance.now() - gate.userEvt < 100) return fn.apply(this, args);
    gate.pending.set(name, () => fn.apply(this, args));
    if (!gate.queued) { gate.queued = true; queueMicrotask(flushGate); }
  };
}
function flushGate() {
  gate.queued = false;
  if (!gate.pending.size) return;
  if (scrollBusy()) { gate.held += 1; clearTimeout(gate.timer); gate.timer = setTimeout(flushGate, 200); return; }
  const jobs = [...gate.pending.entries()]; gate.pending.clear();
  quietRun(jobs);
}
// Run redraws and keep the reader where they were: by the first keyed row
// (a train, a direction) at the top of the screen; failing that, the same
// scroll position. Never a move of more than a screen.
const TAP_FOCUS = matchMedia('(hover: none)');
function quietRun(jobs) {
  const y0 = window.scrollY;
  // The anchor row's place on the page (not the screen): a browser that
  // scrolls on its own during the redraw can't fool it (owner, Nov 30: two
  // jumps to the very bottom of the page inside a redraw, before the next frame).
  let key = null, top0 = 0;
  if (y0 > 2) {
    for (const el of document.querySelectorAll('[data-k]')) {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.top >= 0 && r.top < innerHeight) { key = el.dataset.k; top0 = r.top + y0; break; }
    }
  }
  const before = document.documentElement.scrollHeight;
  // A button left focused by a tap (Take turns, All late trains): iPhone
  // Safari can scroll the page back to it when the board redraws (owner,
  // Nov 30: a 1,762 px jump to the toggles, no touch). Timed redraws let go of
  // it first. (Not text boxes or menus someone is using; only on a touch
  // screen, where a tap leaves it there: on a computer the focus is where the
  // keyboard is, and the boards' rail and Find a board aren't redrawn.)
  const f = document.activeElement;
  if (f && f !== document.body && TAP_FOCUS.matches && f.matches('button, a, summary') && !f.closest('dialog, #sw-rail, #sw-pal')) f.blur();
  gate.running = true;
  try { for (const [, j] of jobs) { try { j(); } catch (e) { setTimeout(() => { throw e; }); } } } finally { gate.running = false; }
  gate.lastRun = { at: performance.now(), names: jobs.map(([n]) => n), y0, key, h0: before, h1: document.documentElement.scrollHeight, focus: f && f !== document.body ? `${f.tagName.toLowerCase()} ${(f.textContent || '').trim().slice(0, 20)}` : '' };
  const runAt = performance.now();
  // Where the reader should be: as far down as their row moved on the page
  // (content above it grew or shrank), never more than a screen from before.
  let want = null;
  const target = () => {
    const el = key && document.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (el && el.getBoundingClientRect().height > 0) {
      const shift = el.getBoundingClientRect().top + window.scrollY - top0;
      return Math.abs(shift) < innerHeight ? y0 + shift : null;
    }
    return y0 > 2 ? y0 : null;
  };
  const settle = () => {
    if (userMovedSince(runAt)) return;
    const t = target();
    if (t == null) return;
    want = t;
    const d = t - window.scrollY;
    if (Math.abs(d) < 1) return;
    if (Math.abs(d) > 40 && Math.abs(window.scrollY - y0) > 40) gate.undone = { at: performance.now(), from: Math.round(window.scrollY), to: Math.round(t), focus: gate.lastRun.focus };
    else gate.comp = { at: performance.now(), d: Math.round(d) };
    progScroll(() => window.scrollTo(0, t));
  };
  settle(); requestAnimationFrame(settle);
  // And for a second after, any move the reader didn't make is undone: the
  // browser on its own (Safari bringing something into view, or anchoring)
  // mustn't carry them off. A move bigger than 40 px is put back.
  if (want == null) want = window.scrollY;
  const guard = () => {
    if (performance.now() - runAt > 1000 || gate.touching || gate.lastInput > runAt) { removeEventListener('scroll', guard, true); return; }
    if (performance.now() - gate.progAt < 150) return;
    if (Math.abs(window.scrollY - want) > 40) {
      gate.undone = { at: performance.now(), from: Math.round(window.scrollY), to: Math.round(want), focus: gate.lastRun.focus };
      progScroll(() => window.scrollTo(0, want));
    }
  };
  addEventListener('scroll', guard, { passive: true, capture: true });
}
(function scrollDebug() {
  if (!/debug=scroll/.test(location.search)) return;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:9999;max-width:min(30rem,90vw);max-height:40vh;overflow:auto;background:rgba(0,0,0,.85);color:#9f9;font:12px/1.35 monospace;padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre-wrap';
  box.textContent = 'scroll debug v3 on (your own scrolling and its glide are not logged)';
  document.body.appendChild(box);
  const log = (msg) => { const t = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York' }); box.textContent = `${t} ${msg}\n` + box.textContent.split('\n').slice(0, 14).join('\n'); };
  // (The reader's own: a finger down, or still gliding after one: scroll events
  // keep coming less than 250 ms apart since the finger or wheel.)
  let prevEvt = 0, gliding = false;
  addEventListener('touchstart', () => { gliding = true; }, { passive: true, capture: true });
  addEventListener('wheel', () => { gliding = true; }, { passive: true, capture: true });
  let lastY = scrollY, lastH = document.documentElement.scrollHeight;
  addEventListener('scroll', () => {
    const now = performance.now(), y = scrollY, h = document.documentElement.scrollHeight;
    if (!gate.touching && now - prevEvt > 250 && now - gate.lastLift > 250) gliding = false;
    prevEvt = now;
    if (gate.comp && now - gate.comp.at < 120) { log(`kept your place (content above changed ${gate.comp.d}px)`); gate.comp = null; lastY = y; lastH = h; return; }
    if (gate.undone && now - gate.undone.at < 120) { log(`UNDID a jump y${gate.undone.to}→${gate.undone.from} the browser made${gate.undone.focus ? ` (focus was ${gate.undone.focus})` : ''}`); gate.undone = null; lastY = y; lastH = h; return; }
    if (!gliding && !gate.touching && Math.abs(y - lastY) >= 4) {
      const r = gate.lastRun && now - gate.lastRun.at < 600 ? ` after redraw [${gate.lastRun.names.join(', ')}] anchor ${gate.lastRun.key || 'none'}` : ' no redraw';
      const fe = document.activeElement, fo = fe && fe !== document.body ? ` focus ${fe.tagName.toLowerCase()} ${(fe.textContent || '').trim().slice(0, 16)}` : '';
      log(`JUMP y${Math.round(lastY)}→${Math.round(y)} page h${lastH}→${h}${r}${fo}`);
    }
    lastY = y; lastH = h;
  }, { passive: true });
  // Content moving with no scroll at all (something above it changed height).
  let refKey = null, refTop = 0;
  setInterval(() => {
    if (gate.touching || gliding) { refKey = null; return; }
    const el = refKey && document.querySelector(`[data-k="${CSS.escape(refKey)}"]`);
    if (el) {
      const t = el.getBoundingClientRect().top;
      if (Math.abs(t - refTop) >= 4) {
        const r = gate.lastRun && performance.now() - gate.lastRun.at < 600 ? `redraw [${gate.lastRun.names.join(', ')}]` : 'no redraw';
        log(`MOVED ${Math.round(t - refTop)}px, scroll y${Math.round(scrollY)} (${refKey.slice(0, 24)}) ${r}`);
      }
      refTop = t; return;
    }
    for (const x of document.querySelectorAll('[data-k]')) { const r = x.getBoundingClientRect(); if (r.height > 0 && r.top >= 0 && r.top < innerHeight) { refKey = x.dataset.k; refTop = r.top; break; } }
  }, 200);
  let held = 0;
  setInterval(() => { if (gate.held > held) { log(`held ${gate.held - held} redraw(s) while you scrolled`); held = gate.held; } }, 1000);
})();
// A reload (tapping the station name, or the browser's refresh) comes back to
// the same tab and the same place on the page (owner, Nov 26: "jumping back to
// the top on each refresh"). The board fills in after the page loads, so the
// browser's own scroll restore finds a short page and gives up; this waits
// for the content, puts the reader back, and stops as soon as they scroll.
(function keepPlace() {
  const KEY = `place:${HUB.id}`;
  try { history.scrollRestoration = 'manual'; } catch {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ y: Math.round(scrollY), view, side, t: Date.now() })); } catch {} };
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch {}
  const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  // (Also after side by side's Reload, which opens the board afresh with ?fresh=.)
  if (!saved || (nav.type !== 'reload' && !/[?&]fresh=/.test(location.search)) || Date.now() - saved.t > 30 * 60000) return;
  // (After the rest of this script has run: the tabs' code is set up further down.)
  setTimeout(() => {
  // The same tab (phones) and side panel (computers).
  const tab = saved.view && document.querySelector(`.seg button[data-view="${saved.view}"]`);
  if (tab && saved.view !== view && getComputedStyle(tab).display !== 'none') tab.click();
  if (saved.side && saved.side !== side && typeof setSide === 'function') setSide(saved.side);
  if (!(saved.y > 0)) return;
  // Put the reader back once, as soon as the page is tall enough, then let go:
  // never pull against them (owner, Nov 26: on the iPad it kept "trying to go
  // back up" while they scrolled). Any scroll of theirs before that cancels it.
  let stop = false, ours = false;
  const quit = () => { stop = true; };
  ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown', 'mousedown'].forEach((t) => addEventListener(t, quit, { once: true, passive: true, capture: true }));
  addEventListener('scroll', () => { if (!ours) stop = true; }, { passive: true });
  const started = Date.now();
  (function again() {
    if (stop || Date.now() - started > 8000) return;
    if (document.documentElement.scrollHeight >= saved.y + innerHeight - 4) {
      ours = true; progScroll(() => scrollTo(0, saved.y)); setTimeout(() => { ours = false; }, 50);
      return; // once
    }
    setTimeout(again, 150);
  })();
  }, 0);
})();
