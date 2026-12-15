// Part of the board engine. Leave-by option B, leave for one train (owner,
// Dec 15: "Can you build B and C for me to test?"; the mockups are the
// Mockups doc's item 8). Option C is on My usual trip (board/trip.js); which
// one shows is core.js leaveStyle, chosen at the foot of the board.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- Leave for one train (option B) ----------
// A tap on a train in the Departures list (or on the clock under its status)
// opens "When do I leave?": how long the rider takes to reach the platform
// (I'm here, 5 to 30 min), the leave-by time that gives, an optional reminder
// (a watched train's leave-by notification: board/push.js and the relay), and
// Start. A countdown for that one train then sits at the top of the board,
// whichever tab is open: "Leave in 11 min", following the train's expected
// time when it runs late (and saying so), with its track once it's posted;
// gold "Leave now" from the leave-by time; "Too late" 90 s after it, with the
// next train on the same line the rider can still make (Switch to it, or
// Stop). The countdown ends when the train leaves. The other trains don't
// change: the chosen one says "leave 5:42" under its status. One countdown per
// board, kept on this device (localStorage "leaveFor": {board: {...}}); the
// minutes picked last are offered first next time ("leaveForMin").
const LF_KEY = 'leaveFor';
let lfAll = (() => { try { const x = JSON.parse(localStorage.getItem(LF_KEY) || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } })();
let lfMin = (() => { try { const v = localStorage.getItem('leaveForMin'); return v === null ? 10 : Math.max(0, +v || 0); } catch { return 10; } })();
let lfPick = null; // the sheet's choices: {rid, min, remind, msg}
let lfErr = '';    // a reminder that couldn't be turned on, said on the card
let lfShown = '', lfState = '';
const lfGet = () => { const x = lfAll[HUB.id]; return x && x.id ? x : null; };
function lfSet(x) {
  if (x) lfAll[HUB.id] = x; else delete lfAll[HUB.id];
  try { localStorage.setItem(LF_KEY, JSON.stringify(lfAll)); } catch {}
}
const lfDeps = () => (typeof board !== 'undefined' && board && board.departures) || [];
const lfDep = (r) => r.leaves ?? r.time;
// The countdown's train on the board: by its id, or its railroad's train number.
const lfIsRow = (x, r) => String(r.id) === x.id || (!!x.train && r.carrier === x.carrier && String(r.train || '') === x.train && Math.abs((r.sched || r.time) - x.sched) < 3 * 3600);
const lfFind = (x) => lfDeps().find((r) => String(r.id) === x.id) || lfDeps().find((r) => lfIsRow(x, r)) || null;
// A train the rider can still pick: not gone or cancelled, a minute or more away.
const lfCan = (r) => !!r && r.tone !== 'departed' && r.tone !== 'stop' && lfDep(r) > Date.now() / 1000 + 60;
const lfHm = (s) => { const c = clock(s); return `${c.hm} ${c.ap}`; };
const lfWhere = (r) => (r.track ? `${r.bus ? 'Gate' : 'Track'} ${r.track}` : '');
// "The 5:48 PM to Long Branch · running 4 min late, now 5:52 · Track 7"
function lfTrainText(r) {
  const late = r.sched && isDelayed(r) ? `running ${r.lateMin} min late, now ${clock(lfDep(r)).hm}` : '';
  return [`The ${lfHm(r.sched || r.time)} to ${r.place}`, late, lfWhere(r)].filter(Boolean).join(' · ');
}
const lfName = (r, x) => `the ${clock(r ? r.sched || r.time : x.sched).hm} to ${r ? r.place : x.place}`;
const lfCap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Under a train's status (core.js leaveByHtml): the clock that opens the
// sheet, or on the countdown's own train, its leave-by time.
function leaveForRowHtml(r) {
  if (typeof view !== 'undefined' && view !== 'departures') return '';
  const x = lfGet();
  if (x && lfIsRow(x, r) && r.tone !== 'departed' && r.tone !== 'stop') {
    const at = lfDep(r) - x.min * 60;
    return `<button type="button" class="lf-tag" data-leavefor="${esc(String(r.id))}" aria-label="${x.min ? `Your countdown: leave by ${lfHm(at)}` : 'Your countdown: you’re here'}. Change it">${CLOCK_IC}${x.min ? `leave ${clock(at).hm}` : 'your train'}</button>`;
  }
  if (!lfCan(r)) return '';
  return `<button type="button" class="lf-b" data-leavefor="${esc(String(r.id))}" aria-label="When do I leave for this train?" title="When do I leave?">${CLOCK_IC}</button>`;
}

// ---------- The sheet: "When do I leave?" ----------
function lfOpen(r) {
  const x = lfGet(), mine = !!x && lfIsRow(x, r);
  const left = (lfDep(r) - Date.now() / 1000) / 60;
  let min = mine ? x.min : lfMin;
  if (min && min >= left) min = 0; // (too far to make this one: start from "I'm here")
  lfPick = { rid: String(r.id), min, remind: mine ? !!x.remind : !!(typeof pushPrefs !== 'undefined' && pushPrefs.on), msg: '' };
  changeOpen = { id: 'leavefor', rid: String(r.id) };
  lfSheet();
  openSheet();
  const f = $('chg-below').querySelector('[data-lf-min][aria-pressed="true"]');
  if (f) f.focus();
}
const lfCanRemind = (r, min) => min > 0 && typeof pushWatchable === 'function' && (PUSH_OK || PUSH_IOS) && !!pushWatchable(r);
function lfSheet() {
  const p = lfPick, r = p && lfDeps().find((o) => String(o.id) === p.rid);
  $('chg-kind').textContent = `Leave-by time · ${HUB.short || HUB.name}`;
  $('chg-h').textContent = 'When do I leave?';
  $('chg-map').hidden = true;
  if (!lfCan(r)) {
    $('chg-top').innerHTML = '<p class="cm-sum">This train has left, or isn’t on the board any more.</p>';
    $('chg-below').innerHTML = '';
    return;
  }
  const nowS = Date.now() / 1000, dep = lfDep(r), left = (dep - nowS) / 60, at = dep - p.min * 60;
  $('chg-top').innerHTML = `<p class="cm-sum">${esc(lfTrainText(r))}</p>`;
  const res = p.min
    ? `<div class="lf-res"><b>Leave by ${lfHm(at)}</b><small>${at <= nowS || countdown(at) === 'now' ? 'now' : countdown(at)} · moves if the train runs later</small></div>`
    : `<div class="lf-res"><b>You’re here</b><small>It leaves ${countdown(dep) === 'now' ? 'now' : countdown(dep)}. The countdown shows its ${r.bus ? 'gate' : 'track'} once it’s posted.</small></div>`;
  $('chg-below').innerHTML = `<h3 class="cm-h">How long to the platform from where you are?</h3>
    <div class="nt-chips lf-chips" role="group" aria-label="How long to the platform">${AWAY_CHOICES.map((m) => `<button type="button" data-lf-min="${m}" aria-pressed="${m === p.min}"${m && m >= left ? ' disabled' : ''}>${m ? `${m} min` : 'I’m here'}</button>`).join('')}</div>
    ${res}
    ${lfCanRemind(r, p.min) ? `<label class="lf-remind"><input type="checkbox" data-lf-remind${p.remind ? ' checked' : ''}><span>Tell me when it’s time<small>A notification, even with the board closed.</small></span></label>` : ''}
    <div class="nt-act"><button type="button" class="nt-main" data-lf-start>Start</button></div>
    ${p.msg ? `<p class="nt-msg" role="status">${esc(p.msg)}</p>` : ''}
    <p class="cm-live">Your own minutes, kept on this device. The board doesn’t guess walking times.</p>`;
}

// ---------- The reminder (a watched train's leave-by notification) ----------
async function lfWatch(w, min) {
  const had = typeof pushWatched === 'function' && !!pushWatched(w.k);
  try {
    pushPrefs.watches = [...(pushPrefs.watches || []).filter((y) => y.k !== w.k), { ...w, leave: min }].slice(-8);
    // (Turning notifications on asks the browser first: this runs straight from the tap.)
    if (pushPrefs.on && typeof Notification !== 'undefined' && Notification.permission === 'granted') await pushSave(); else await pushEnable();
    return { ok: true, mine: !had };
  } catch (e) {
    if (!had) { pushPrefs.watches = (pushPrefs.watches || []).filter((y) => y.k !== w.k); pushStore(); }
    return { ok: false, msg: pushErrText(e) };
  }
}
// Off: a watch the countdown started goes; one the rider had already (the
// train's bell) stays, without its leave-by reminder.
function lfUnwatch(x) {
  if (!x || !x.k || typeof pushPrefs === 'undefined') return;
  const w = pushWatched(x.k);
  if (!w) return;
  if (x.mine) pushPrefs.watches = (pushPrefs.watches || []).filter((y) => y.k !== x.k);
  else w.leave = 0;
  pushSaveSoon();
}
// Start (or Switch): the countdown for train r from `min` minutes away.
async function lfBegin(r, min, remind) {
  const old = lfGet();
  const same = !!old && lfIsRow(old, r);
  const x = { id: String(r.id), carrier: r.carrier, train: String(r.train || ''), sched: Math.round(r.sched || r.time), place: String(r.place || ''),
    line: String(r.line || ''), plate: String(r.plate || ''), bound: String(r.bound || ''), bus: !!r.bus, min, remind: false, mine: false, k: '' };
  lfMin = min;
  try { localStorage.setItem('leaveForMin', String(min)); } catch {}
  lfErr = '';
  // (The old countdown's reminder goes, unless this one keeps it: the same
  // train, still with a reminder. I'm here has none.)
  const want = !!remind && lfCanRemind(r, min);
  if (old && (!same || !want)) lfUnwatch(old);
  lfSet(x);
  if (want) {
    const w = pushWatchable(r);
    const got = await lfWatch(w, min);
    const now = lfGet();
    if (now && now.id === x.id) {
      if (got.ok) { now.k = w.k; now.remind = true; now.mine = same && old.mine ? true : got.mine; lfSet(now); }
      else lfErr = `The reminder isn’t on: ${got.msg}`;
    }
  }
  renderLeaveFor();
  if (typeof renderRail === 'function') renderRail(); // (the tags under each status)
}
function lfStop() {
  const x = lfGet();
  lfUnwatch(x);
  lfSet(null); lfErr = '';
  renderLeaveFor();
  if (typeof renderRail === 'function') renderRail();
}

// ---------- The countdown, at the top of the board ----------
// The next train on the same line (and the same way, at a station trains pass
// through both ways) the rider can still make: one to the same place first.
function lfNext(x, r) {
  const nowS = Date.now() / 1000;
  const same = (o) => o.carrier === x.carrier && (x.bus ? String(o.plate || '') === x.plate : String(o.line || '') === x.line) && (!HUB.through || String(o.bound || '') === x.bound);
  const ok = (o) => o !== r && String(o.id) !== x.id && lfCan(o) && lfDep(o) - x.min * 60 > nowS + 30;
  const list = lfDeps().filter((o) => same(o) && ok(o)).sort((a, b) => lfDep(a) - lfDep(b));
  return list.find((o) => o.place === x.place) || list[0] || null;
}
function lfCardHtml(x) {
  const nowS = Date.now() / 1000;
  if (typeof board === 'undefined' || !board) return ''; // (until the times are in)
  const r = lfFind(x);
  const kick = `${CLOCK_IC}Your ${x.bus ? 'bus' : 'train'} · ${x.min ? `${x.min} min away` : 'you’re here'}`;
  const card = (cls, body, acts) => `<div class="lf-in ${cls}"><div class="lf-head"><span class="lf-k">${kick}</span><button type="button" class="lf-x" data-lf-stop aria-label="Stop the countdown">✕</button></div>${body}${acts ? `<div class="lf-acts">${acts}</div>` : ''}${lfErr ? `<p class="lf-err" role="status">${esc(lfErr)}</p>` : ''}</div>`;
  const missed = (why) => {
    if (!x.missedAt) { x.missedAt = Math.round(nowS); lfSet(x); }
    const n = lfNext(x, r);
    const body = `<p class="lf-big">${esc(why)}</p>`
      + (n ? `<p class="lf-note">The next you can make: ${esc(lfName(n))}${isDelayed(n) ? ` (now ${clock(lfDep(n)).hm})` : ''}${x.min ? `, leave by ${esc(lfHm(lfDep(n) - x.min * 60))}` : ''}.</p>` : `<p class="lf-note">No later ${x.bus ? 'bus' : 'train'} on this line you can make is listed yet.</p>`);
    return ['miss', card('lf-miss', body, `${n ? `<button type="button" data-lf-switch="${esc(String(n.id))}">Switch to the ${esc(clock(n.sched || n.time).hm)}</button>` : ''}<button type="button" data-lf-stop>Stop</button>`)];
  };
  // Gone: the countdown ends, unless it had already said "Too late" (that
  // stays, with the next one, until Switch or Stop, or for 30 minutes). (A
  // train still listed well past its time, a feed that stopped, ends it too.)
  const gone = !r || r.tone === 'departed' || lfDep(r) < nowS - 20 * 60;
  if (gone) {
    if (x.missedAt && nowS < x.missedAt + 30 * 60) return missed(`Too late for ${lfName(r, x)}`);
    if (!r && nowS < x.sched - 60) return ['gone', card('lf-miss', `<p class="lf-big">${esc(lfCap(lfName(null, x)))} isn’t on the board right now</p><p class="lf-note">It may have been taken off the list. The board below has any changes.</p>`, '<button type="button" data-lf-stop>Stop</button>')];
    lfSet(null);
    return ['', ''];
  }
  if (r.tone === 'stop') return missed(`${lfCap(lfName(r))} is cancelled`);
  const dep = lfDep(r), at = dep - x.min * 60, secs = at - nowS;
  const where = lfWhere(r);
  const lateNote = r.sched && isDelayed(r) ? `<b class="lf-late">${r.lateMin} min late</b>, now ${esc(clock(dep).hm)}${x.min ? `, so your time moved ${r.lateMin} min later` : ''}. ` : '';
  const trackNote = where ? `${esc(where)}${LEVEL_COLUMN && r.where ? `, ${esc(r.where)}` : ''}.` : `The ${r.bus ? 'gate' : 'track'} shows here once it’s posted.`;
  const remind = lfCanRemind(r, x.min) ? `<button type="button" data-lf-remind-toggle aria-pressed="${!!x.remind}">${x.remind ? '🔔 Reminder on' : '🔔 Remind me'}</button>` : '';
  const acts = `${remind}<button type="button" data-lf-change="${esc(String(r.id))}">Change minutes</button>`;
  const leaves = countdown(dep) === 'now' ? 'now' : countdown(dep);
  if (!x.min) {
    return ['here', card('lf-here', `<p class="lf-big">Leaves ${esc(leaves)}</p><p class="lf-for">${esc(lfName(r))}${where ? ` · ${esc(where)}` : ''}</p><p class="lf-note">${lateNote}${where ? '' : trackNote} The countdown ends when it leaves.</p>`, acts)];
  }
  if (secs <= -90) return missed(`Too late for ${lfName(r)}`);
  if (secs <= 0 || countdown(at) === 'now') {
    return ['go', card('lf-go', `<p class="lf-big">Leave now</p><p class="lf-for">for ${esc(lfName(r))}${where ? ` · ${esc(where)}` : ''}</p><p class="lf-note">${lateNote}It leaves ${esc(leaves)}. The countdown ends when the ${r.bus ? 'bus' : 'train'} leaves.</p>`, acts)];
  }
  return ['count', card('lf-count', `<p class="lf-big">Leave ${esc(countdown(at))}</p><p class="lf-for">by ${esc(lfHm(at))}, for ${esc(lfName(r))}</p><p class="lf-note">${lateNote}${trackNote}</p>`, acts)];
}
function renderLeaveFor() {
  const box = document.getElementById('leave-for');
  if (!box) return;
  const x = leaveStyle === 'b' ? lfGet() : null;
  const [state, html] = x ? lfCardHtml(x) || ['', ''] : ['', ''];
  document.body.classList.toggle('has-leave-for', !!html);
  // (Said once to a screen reader when it's time to go, or too late.)
  if (state !== lfState) {
    const say = document.getElementById('lf-say');
    if (say && (state === 'go' || state === 'miss')) { const t = document.createElement('div'); t.innerHTML = html; say.textContent = [...t.querySelectorAll('.lf-big, .lf-for, .lf-note')].map((e) => e.textContent).join(' '); }
    lfState = state;
  }
  if (!html) { box.hidden = true; if (lfShown) { box.innerHTML = ''; lfShown = ''; } return; }
  box.hidden = false;
  if (html === lfShown) return;
  // (Keep the keyboard where it was: the card is redrawn whole.)
  const had = box.contains(document.activeElement) ? [...document.activeElement.attributes].find((a) => /^data-lf/.test(a.name)) : null;
  lfShown = html;
  box.innerHTML = html;
  if (had) { const f = box.querySelector(`[${had.name}]`); if (f) f.focus(); }
}

// ---------- Taps ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-leavefor],[data-lf-min],[data-lf-start],[data-lf-stop],[data-lf-change],[data-lf-switch],[data-lf-remind-toggle]');
  if (!t) {
    // (Option B: a tap anywhere on a train in the Departures list, away from its own buttons and links.)
    if (leaveStyle !== 'b' || typeof view === 'undefined' || view !== 'departures') return;
    const row = e.target.closest('#rows li.row');
    if (!row || e.target.closest('a, button, summary, details, input, label, select, textarea, [role="button"]')) return;
    const id = String(row.dataset.k || '').replace(/^rail\|/, '');
    const r = lfDeps().find((o) => String(o.id) === id), x = lfGet();
    if (r && (lfCan(r) || (x && lfIsRow(x, r)))) lfOpen(r);
    return;
  }
  e.preventDefault(); e.stopPropagation();
  const find = (id) => lfDeps().find((o) => String(o.id) === id);
  if (t.hasAttribute('data-leavefor') || t.hasAttribute('data-lf-change')) {
    const r = find(t.dataset.leavefor || t.dataset.lfChange);
    if (r && lfCan(r)) lfOpen(r);
    return;
  }
  if (t.hasAttribute('data-lf-min')) {
    if (!lfPick) return;
    lfPick.min = +t.dataset.lfMin; lfPick.msg = '';
    lfSheet();
    const f = $('chg-below').querySelector(`[data-lf-min="${lfPick.min}"]`);
    if (f) f.focus();
    return;
  }
  if (t.hasAttribute('data-lf-start')) {
    const p = lfPick, r = p && find(p.rid);
    if (!lfCan(r)) { lfSheet(); return; }
    closeChange();
    lfBegin(r, p.min, p.remind).then(() => {
      const box = document.getElementById('leave-for');
      if (box && !box.hidden && box.getBoundingClientRect().top < 0) progScroll(() => box.scrollIntoView({ block: 'start' }));
    });
    return;
  }
  if (t.hasAttribute('data-lf-switch')) {
    const x = lfGet(), r = find(t.dataset.lfSwitch);
    if (x && lfCan(r)) lfBegin(r, x.min, !!x.remind);
    return;
  }
  if (t.hasAttribute('data-lf-remind-toggle')) {
    const x = lfGet(), r = x && lfFind(x);
    if (!x || !r) return;
    if (x.remind) { lfUnwatch(x); x.remind = false; x.k = ''; x.mine = false; lfSet(x); lfErr = ''; renderLeaveFor(); return; }
    lfBegin(r, x.min, true);
    return;
  }
  if (t.hasAttribute('data-lf-stop')) lfStop();
}, true);
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-lf-remind]') && lfPick) lfPick.remind = e.target.checked;
});

// The card, under the tabs (above My usual trip), whichever tab is open.
(function () {
  const controls = document.querySelector('.controls');
  if (!controls || document.getElementById('leave-for')) return;
  const box = document.createElement('section');
  box.id = 'leave-for'; box.className = 'leave-for'; box.hidden = true;
  box.setAttribute('aria-label', 'Your train: when to leave');
  controls.after(box);
  const say = document.createElement('p');
  say.id = 'lf-say'; say.className = 'sr'; say.setAttribute('aria-live', 'polite');
  box.after(say);
  // (Each second while there's a card to show or to take away: the minute it
  // turns to "Leave now" shows at once. The card is only redrawn when its
  // text changes. No card, no redraw: each one waits on the scroll gate,
  // which lets go of a tapped button first, board/scroll.js.)
  setInterval(() => { if (lfShown || (leaveStyle === 'b' && lfGet())) renderLeaveFor(); }, 1000);
})();
