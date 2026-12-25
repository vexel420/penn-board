// Part of the board engine. Leave-by option B, leave for one train (owner,
// Dec 15: "Can you build B and C for me to test?"; the mockups are the
// Mockups doc's item 8). Option C is on My usual trip (board/trip.js); which
// one shows is core.js leaveStyle, chosen at the foot of the board.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- Where you're leaving from ----------
// Owner, Dec 25: "To use the leave by feature you should need to input an
// address for where you are." One address for this device (localStorage
// "leaveFrom"), used by all three kinds of leave-by. It's a New York City
// address (NYC GeoSearch, as Where to's: where.js wtGeo), or "Where I am now",
// one reading of the phone's location, let go after two hours. From it, how
// long it takes to this station: a walk (about, from the distance) or Where
// to's fastest way (subway, buses, railroads, PATH), whichever is quicker.
const LV_KEY = 'leaveFrom';
const LV_WALK = 45;     // minutes: the longest walk taken as a way there
const LV_HERE = 'Where you are';
const LV_NONE = 'Leave-by can’t find a way here from there. Try a New York City address.';
let lvSaved = (() => { try { const x = JSON.parse(localStorage.getItem(LV_KEY) || 'null'); return x && typeof x.key === 'string' ? x : null; } catch { return null; } })();
const lvParse = (key) => {
  const m = /^a:(\d{2}\.\d{1,7}),(-\d{2}\.\d{1,7}):([A-Za-z ]{0,20}):([^:]{1,80})$/.exec(key || '');
  return m ? { key, ll: [+m[1], +m[2]], boro: m[3], name: m[4], city: wtInCity([+m[1], +m[2]]) } : null;
};
function lvFrom() {
  const p = lvSaved && lvParse(lvSaved.key);
  return p && !(p.name === LV_HERE && Date.now() - lvSaved.at > 2 * 3600e3) ? p : null;
}
function lvSetFrom(key) {
  lvSaved = key ? { key, at: Date.now() } : null;
  try { if (key) localStorage.setItem(LV_KEY, JSON.stringify(lvSaved)); else localStorage.removeItem(LV_KEY); } catch {}
  lvMins.clear();
  lvAwaySync();
  if (typeof renderUsualTrip === 'function') renderUsualTrip();
}
const lvName = (p) => (p.name === LV_HERE ? 'where you are' : p.name);

// What a way there needs: the subway's stations and timetable, the bus
// routes, the railroads' and PATH's timetables (only once there's an address).
let lvLoading = null;
const lvPause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function lvReady() {
  if (lvLoading) return lvLoading;
  loadSubwayData(); wtLoadNotes();
  lvLoading = Promise.all([loadSubwayNet(), wtLoadBus(), wtLoadPath(), ...['lirr', 'mnr', 'njt'].map((c) => loadTT(c)), wtNotesLoading])
    .then(async () => { for (let i = 0; i < 100 && !wtStationList(); i++) await lvPause(100); })
    .catch(() => {}).then(() => { if (!wtStationList()) lvLoading = null; }); // (asked again next time)
  return lvLoading;
}
// Where the trip ends: this board's own station of the train's railroad, or
// PATH, or its subway station (`sid`: one of them), as Where to takes one.
function lvTarget(kind, sid) {
  const here = wtRailHere(), id = here.find((x) => x.startsWith(`${kind}:`)) || (['lirr', 'mnr', 'njt', 'amtrak'].includes(kind) && here[0]);
  const e = id && wtRailList().find((x) => x.ids.includes(id));
  if (e) return e;
  const ids = sid ? [sid] : (HUB.startIds || (HUB.stations || []).map((x) => x.id));
  const st = subwayNet && subwayNet.st[ids[0]];
  if (st) return { key: 'lv', name: HUB.short || HUB.name, names: [], ids, boro: st[0] };
  return here.length ? wtRailList().find((x) => x.ids.includes(here[0])) || null : null;
}
// Time to spare on top: to find the track or gate, or to get down to the platform.
const lvPad = (kind) => (['sub', 'path'].includes(kind) ? 2 : 5);
function lvWalk(from, target) {
  const w = target ? Math.min(...target.ids.map((id) => { const ll = wtStopLL(id); return ll ? walkMin(from.ll, ll) : Infinity; })) : Infinity;
  return w <= LV_WALK ? w : Infinity;
}
// Where to's functions start from `whereFrom`: set for one call, then put back.
function lvWith(key, f) {
  const was = whereFrom;
  whereFrom = key;
  try { return f(); } finally { whereFrom = was; }
}
const lvCtx = (from) => lvWith(from.key, () => ({ ...wtCtx(Date.now() / 1000, true), quick: true, noAmtrak: true, noCoach: true }));
// The fastest way there setting out at T, or null. (A turn for the page first: each takes a moment.)
async function lvWay(from, target, T, ctx) {
  await lvPause();
  return lvWith(from.key, () => wtTrips(target, T, ctx))[0] || null;
}
// How long it takes from there, setting out now: minutes with the time to spare, or null.
async function lvNowMin(from, kind, sid) {
  await lvReady();
  const target = lvTarget(kind, sid);
  let m = lvWalk(from, target);
  if (from.city && target && wtStationList() && m > 8) { const now = Date.now() / 1000, x = await lvWay(from, target, now, lvCtx(from)); if (x) m = Math.min(m, (x.at - now) / 60); }
  return isFinite(m) ? Math.ceil(m) + lvPad(kind) : null;
}
// When to set out for the train leaving at `dep`: the latest time whose way
// still gets there, with the time to spare, tried to within two minutes.
// { at, min (before it leaves), walk or trip }, { late, need } when leaving now
// is too late, or { none }.
async function lvPlan(from, kind, dep) {
  await lvReady();
  const target = lvTarget(kind), pad = lvPad(kind), limit = dep - pad * 60, now = Date.now() / 1000, walk = lvWalk(from, target);
  let best = isFinite(walk) ? { at: limit - walk * 60, walk } : null, soonest = isFinite(walk) ? walk : Infinity;
  if (from.city && target && wtStationList() && walk > 8) {
    const ctx = lvCtx(from), start = best && best.at > now ? best.at : now;
    let x = await lvWay(from, target, start, ctx);
    if (x && start === now) soonest = Math.min(soonest, (x.at - now) / 60);
    if (x && x.at <= limit) {
      let ok = start, hi = limit;
      for (let n = 0; n < 8 && hi - ok > 120 && limit - x.at > 60; n++) {
        const T = hi === limit ? ok + (limit - x.at) : (ok + hi) / 2, y = await lvWay(from, target, T, ctx);
        if (y && y.at <= limit) { ok = T; x = y; } else hi = T;
      }
      // (A train or bus with a time of its own: no need to wait for it at the station.)
      const c = x.chain[0], exact = c.dep && (c.live || c.kind === 'rail') ? c.dep - (x.startWalk + (c.walk ? c.walk.min : 0)) * 60 - 60 : 0;
      best = { at: Math.max(ok, exact), trip: x };
    }
  }
  if (best && best.at > now - 60) return { ...best, min: Math.ceil((dep - best.at) / 60), pad, target };
  return isFinite(soonest) ? { late: true, need: Math.ceil(soonest) + pad } : { none: true };
}
// The way in a line, "Walk 15 min › N › walk 8 min", and its steps.
function lvWayHtml(p) {
  if (!p.trip) return `Walk about ${p.walk} min`;
  const t = p.trip, out = t.startWalk ? [`Walk ${t.startWalk} min`] : [];
  for (const c of t.chain) out.push(c.kind === 'walk' ? `walk ${Math.max(1, Math.round(c.min))} min` : c.kind === 'ferry' ? 'Staten Island Ferry' : wtBul(c));
  return out.join(' <span aria-hidden="true">›</span><span class="sr">, then </span> ');
}

// Minutes away right now, for "Under every train" and My usual trip: kept
// five minutes for each place on the board a trip can end. Null with no address.
const lvMins = new Map(); // "lirr|" or "sub|A28" -> { at, min, none, busy }
function lvAwayState(kind, sid = '') {
  const from = lvFrom();
  if (!from) return null;
  const k = `${kind}|${sid}`, got = lvMins.get(k) || {};
  if (!got.busy && !(got.at && Date.now() - got.at < 5 * 60000)) {
    const e = { ...got, busy: true };
    lvMins.set(k, e);
    lvNowMin(from, kind, sid).catch(() => null).then((min) => {
      if (lvMins.get(k) !== e) return; // (another address since)
      lvMins.set(k, { at: Date.now(), min: min || 0, none: !min });
      lvAwaySync();
      if (typeof renderUsualTrip === 'function') renderUsualTrip();
    });
  }
  return lvMins.get(k);
}
// "Under every train": the minutes for the whole board, and the foot's button.
function lvAwaySync() {
  const from = lvFrom(), on = leaveStyle === 'today', was = awayMin;
  const st = on && from ? lvAwayState((HUB.rails || [])[0] || (HUB.busTerminal ? 'bus' : 'sub')) : null;
  if (on) awayMin = (st && st.min) || 0;
  const b = document.querySelector('[data-away-set] [data-lv-edit]');
  if (b) {
    b.textContent = !from ? 'Add your address' : `${from.name}${awayMin ? ` · about ${awayMin} min` : st && st.busy ? ' · working it out…' : ''}`;
    const s = b.parentElement.querySelector('small');
    if (s) s.textContent = st && st.none ? LV_NONE : 'The time to this station is worked out from your address. Each train then says when to leave, and times you can’t make are dimmed. Kept on this device.';
  }
  if (awayMin !== was && typeof board !== 'undefined' && board) render();
}

// The address box: in "When do I leave?", and in a sheet of its own.
let lvLocating = false, lvSay = '';
const lvBoxHtml = () => `<h3 class="cm-h">Where are you leaving from?</h3>
  <div class="wt-search"><input id="lv-q" class="wt-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="Your address" aria-label="Your address: where you’re leaving from"></div>
  <div id="lv-results"></div>`;
function lvBoxOn() {
  lvSay = '';
  const q = $('lv-q');
  if (!q) return;
  q.addEventListener('input', () => { lvSay = ''; lvResults(); });
  q.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const b = document.querySelector('#lv-results [data-lv-from]'); if (b) b.click(); });
  lvResults();
  setTimeout(() => { const el = $('lv-q'); if (el) el.focus(); }, 60);
}
function lvResults() {
  const el = $('lv-results'), q = ($('lv-q') || {}).value || '';
  if (!el) return;
  if (!q.trim()) {
    el.innerHTML = (navigator.geolocation ? `<ul class="wt-list"><li><button type="button" class="wt-res wt-place" data-lv-locate${lvLocating ? ' aria-busy="true"' : ''}><span class="wt-nm"><b>${WT_PIN}Where I am now</b><small>${lvLocating ? 'Finding where you are…' : 'Instead of an address; it stays on this device'}</small></span></button></li></ul>` : '')
      + (lvSay ? `<p class="cm-live" role="status">${esc(lvSay)}</p>` : '<p class="cm-live">A New York City address. It’s kept on this device; what you type is looked up with NYC GeoSearch.</p>');
    return;
  }
  const got = wtGeo(q), places = got || [];
  el.innerHTML = places.length ? `<ul class="wt-list wt-places">${places.map((p) => `<li><button type="button" class="wt-res wt-place" data-lv-from="${esc(p.key)}"><span class="wt-nm"><b>${WT_PIN}${esc(p.name)}</b></span><small class="wt-boro">${esc(p.boro)}</small></button></li>`).join('')}</ul>`
    : `<p class="cm-live">${got === null ? 'Looking for that address…' : wtGeoFailed(q) ? 'Addresses can’t be looked up right now (NYC GeoSearch didn’t answer).' : 'No New York City address by that name. Try a number and a street (“350 5th Ave”).'}</p>`;
}
function lvLocate() {
  if (lvLocating) return;
  lvLocating = true; lvSay = ''; lvResults();
  navigator.geolocation.getCurrentPosition((pos) => {
    lvLocating = false;
    if ($('lv-q')) lvPicked(wtPlaceKey([pos.coords.latitude, pos.coords.longitude], '', LV_HERE));
  }, (err) => {
    lvLocating = false;
    lvSay = err && err.code === 1 ? 'Location is off for this site. Type your address instead.' : 'Couldn’t find where you are. Type your address instead.';
    lvResults();
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function lvPicked(key) {
  lvSetFrom(key);
  if (changeOpen && changeOpen.id === 'leavefor' && lfPick) { lfPick.edit = false; lfWork(); return; }
  closeChange();
}
// Its own sheet: from the foot, and My usual trip's card.
function lvOpen() {
  const from = lvFrom();
  changeOpen = { id: 'leavefrom' };
  $('chg-kind').textContent = `Leave-by times · ${HUB.short || HUB.name}`;
  $('chg-h').textContent = 'Your address';
  $('chg-map').hidden = true;
  $('chg-top').innerHTML = from ? `<p class="cm-sum">Now: ${esc(from.name)}${from.boro ? `, ${esc(from.boro)}` : ''} <button type="button" class="cm-back" data-lv-forget>Forget it</button></p>` : '';
  $('chg-below').innerHTML = lvBoxHtml();
  openSheet();
  lvBoxOn();
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-lv-edit],[data-lv-from],[data-lv-locate],[data-lv-forget],[data-lf-from-edit]');
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (t.hasAttribute('data-lv-edit')) lvOpen();
  else if (t.hasAttribute('data-lv-from')) lvPicked(t.dataset.lvFrom);
  else if (t.hasAttribute('data-lv-locate')) lvLocate();
  else if (t.hasAttribute('data-lv-forget')) { lvSetFrom(null); closeChange(); }
  else if (lfPick) { lfPick.edit = true; lfSheet(); }
}, true);

// ---------- Leave for one train (option B) ----------
// A tap on a train in the Departures list (or on the clock under its status)
// opens "When do I leave?": the rider's address (above), the latest time to
// set out from it and still make the train, with the way, an optional reminder
// (a watched train's leave-by notification: board/push.js and the relay), and
// Start. A countdown for that one train then sits at the top of the board,
// whichever tab is open: "Leave in 11 min", following the train's expected
// time when it runs late (and saying so), with its track once it's posted;
// gold "Leave now" from the leave-by time; "Too late" 90 s after it, with the
// next train on the same line the rider can still make (Switch to it, or
// Stop). The countdown ends when the train leaves. The other trains don't
// change: the chosen one says "leave 5:42" under its status. One countdown per
// board, kept on this device (localStorage "leaveFor": {board: {...}}), with
// its address and `min`, how long before the train leaves to set out: worked
// out again every three minutes until the last five.
const LF_KEY = 'leaveFor';
let lfAll = (() => { try { const x = JSON.parse(localStorage.getItem(LF_KEY) || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } })();
let lfPick = null; // the sheet's: {rid, plan (lvPlan's, null while it's worked out), remind, edit (the address)}
let lfPlanAt = 0;  // when the countdown's minutes were last worked out
let lfErr = '';    // a reminder that couldn't be turned on, said on the card
let lfShown = '', lfState = '';
const lfGet = () => { const x = lfAll[HUB.id]; return x && x.id && x.from ? x : null; }; // (one from before addresses isn't shown)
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
    return `<button type="button" class="lf-tag" data-leavefor="${esc(String(r.id))}" aria-label="Your countdown: leave by ${lfHm(at)}. Change it">${CLOCK_IC}leave ${clock(at).hm}</button>`;
  }
  if (!lfCan(r)) return '';
  return `<button type="button" class="lf-b" data-leavefor="${esc(String(r.id))}" aria-label="When do I leave for this train?" title="When do I leave?">${CLOCK_IC}</button>`;
}

// ---------- The sheet: "When do I leave?" ----------
function lfOpen(r) {
  const x = lfGet(), mine = !!x && lfIsRow(x, r);
  lfPick = { rid: String(r.id), plan: null, remind: mine ? !!x.remind : !!(typeof pushPrefs !== 'undefined' && pushPrefs.on), edit: false };
  changeOpen = { id: 'leavefor', rid: String(r.id) };
  if (lvFrom()) lfWork(); else lfSheet();
  openSheet();
}
// When to leave for the sheet's train, from the address: worked out, then shown.
async function lfWork() {
  const p = lfPick, from = lvFrom(), r = p && lfDeps().find((o) => String(o.id) === p.rid);
  if (!p) return;
  p.plan = null;
  lfSheet();
  if (!from || !lfCan(r)) return;
  const got = await lvPlan(from, r.carrier, lfDep(r)).catch((e) => { console.warn('Leave-by:', e); return { none: true }; });
  const now = lvFrom();
  if (lfPick !== p || !now || now.key !== from.key) return; // (another train or address since)
  p.plan = got;
  if (changeOpen && changeOpen.id === 'leavefor' && !p.edit) lfSheet();
}
// (The relay keeps a reminder of up to 90 minutes: worker.js.)
const lfCanRemind = (r, min) => min > 0 && min <= 90 && typeof pushWatchable === 'function' && (PUSH_OK || PUSH_IOS) && !!pushWatchable(r);
function lfSheet() {
  const p = lfPick, r = p && lfDeps().find((o) => String(o.id) === p.rid), from = lvFrom();
  $('chg-kind').textContent = `Leave-by time · ${HUB.short || HUB.name}`;
  $('chg-h').textContent = 'When do I leave?';
  $('chg-map').hidden = true;
  if (!lfCan(r)) {
    $('chg-top').innerHTML = '<p class="cm-sum">This train has left, or isn’t on the board any more.</p>';
    $('chg-below').innerHTML = '';
    return;
  }
  $('chg-top').innerHTML = `<p class="cm-sum">${esc(lfTrainText(r))}</p>`;
  // The address first: nothing to work out without one.
  if (!from || p.edit) { $('chg-below').innerHTML = lvBoxHtml(); lvBoxOn(); return; }
  const g = p.plan, dep = lfDep(r), nowS = Date.now() / 1000, what = r.bus ? 'bus' : 'train';
  let res;
  if (!g) res = '<b class="lf-wait">Working out the way…</b>';
  else if (g.none) res = `<b class="lf-wait">${esc(LV_NONE)}</b>`;
  else if (g.late) {
    const n = lfNext({ id: String(r.id), carrier: r.carrier, line: String(r.line || ''), plate: String(r.plate || ''), bound: String(r.bound || ''), bus: !!r.bus, place: r.place, min: g.need }, r);
    res = `<b class="lf-wait">Too far to make this one</b><small>It’s about ${g.need} min from there, and it leaves ${esc(countdown(dep) === 'now' ? 'now' : countdown(dep))}.</small>${n ? `<div class="nt-act"><button type="button" class="nt-main" data-leavefor="${esc(String(n.id))}">Try the ${esc(lfHm(n.sched || n.time))} to ${esc(n.place)}</button></div>` : ''}`;
  } else {
    const at = dep - g.min * 60;
    res = `<b>Leave by ${lfHm(at)}</b><small>${at <= nowS || countdown(at) === 'now' ? 'now' : countdown(at)} · moves if the ${what} runs later</small><p class="lf-way">${lvWayHtml(g)}</p><small>About, with ${g.pad} min to spare to find your ${r.bus ? 'gate' : 'track'}.</small>`
      + (g.trip ? `<details class="lf-steps"><summary>Steps</summary>${lvWith(from.key, () => wtLegsHtml(g.trip))}</details>` : '');
  }
  const ok = g && g.min;
  $('chg-below').innerHTML = `<p class="lf-from"><span>From <b>${esc(lvName(from))}</b></span><button type="button" class="wt-change" data-lf-from-edit>Change<span class="sr"> where you’re leaving from</span></button></p>
    <div class="lf-res" role="status">${res}</div>
    ${ok && lfCanRemind(r, g.min) ? `<label class="lf-remind"><input type="checkbox" data-lf-remind${p.remind ? ' checked' : ''}><span>Tell me when it’s time<small>A notification, even with the board closed.</small></span></label>` : ''}
    ${ok ? '<div class="nt-act"><button type="button" class="nt-main" data-lf-start>Start</button></div>' : ''}
    <p class="cm-live">Walks are worked out from the distance; trains and buses from their timetables, live where they’re listed. Your address stays on this device.</p>`;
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
// Start (or Switch): the countdown for train r, setting out `min` minutes
// before it leaves from the address `from` (its key).
async function lfBegin(r, min, remind, from) {
  const old = lfGet();
  const same = !!old && lfIsRow(old, r);
  const x = { id: String(r.id), carrier: r.carrier, train: String(r.train || ''), sched: Math.round(r.sched || r.time), place: String(r.place || ''),
    line: String(r.line || ''), plate: String(r.plate || ''), bound: String(r.bound || ''), bus: !!r.bus, from: from || (lvFrom() || {}).key || '', min, remind: false, mine: false, k: '' };
  if (!x.from) return;
  lfPlanAt = Date.now();
  lfErr = '';
  // (The old countdown's reminder goes, unless this one keeps it: the same
  // train, still with a reminder.)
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

// The countdown's minutes worked out again: the buses and trains there run
// differently later on. Not in the last five minutes before leaving, unless
// it's a train just switched to: "Leave now" shouldn't move.
let lfBusy = false;
async function lfAgain(force) {
  const x = lfGet(), r = x && lfFind(x), from = x && lvParse(x.from);
  if (!x || !from || lfBusy || !lfCan(r) || x.missedAt || (!force && (Date.now() - lfPlanAt < 3 * 60000 || lfDep(r) - x.min * 60 - Date.now() / 1000 < 5 * 60))) return;
  lfBusy = true; lfPlanAt = Date.now();
  const g = await lvPlan(from, r.carrier, lfDep(r)).catch(() => null);
  lfBusy = false;
  const now = lfGet(), min = g && (g.min || g.need);
  if (!now || now.id !== x.id || now.from !== x.from || !min || min === now.min) return;
  now.min = min; lfSet(now);
  // (The reminder too.)
  const w = now.remind && now.k && pushWatched(now.k);
  if (w) { w.leave = Math.min(90, min); pushSaveSoon(); }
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
  const kick = `${CLOCK_IC}Your ${x.bus ? 'bus' : 'train'} · from ${esc(lvName(lvParse(x.from) || { name: LV_HERE }))}`;
  const card = (cls, body, acts) => `<div class="lf-in ${cls}"><div class="lf-head"><span class="lf-k">${kick}</span><button type="button" class="lf-x" data-lf-stop aria-label="Stop the countdown">✕</button></div>${body}${acts ? `<div class="lf-acts">${acts}</div>` : ''}${lfErr ? `<p class="lf-err" role="status">${esc(lfErr)}</p>` : ''}</div>`;
  const missed = (why) => {
    if (!x.missedAt) { x.missedAt = Math.round(nowS); lfSet(x); }
    const n = lfNext(x, r);
    const body = `<p class="lf-big">${esc(why)}</p>`
      + (n ? `<p class="lf-note">The next you can make: ${esc(lfName(n))}${isDelayed(n) ? ` (now ${clock(lfDep(n)).hm})` : ''}, leave by about ${esc(lfHm(lfDep(n) - x.min * 60))}.</p>` : `<p class="lf-note">No later ${x.bus ? 'bus' : 'train'} on this line you can make is listed yet.</p>`);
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
  const lateNote = r.sched && isDelayed(r) ? `<b class="lf-late">${r.lateMin} min late</b>, now ${esc(clock(dep).hm)}, so your time moved ${r.lateMin} min later. ` : '';
  const trackNote = where ? `${esc(where)}${LEVEL_COLUMN && r.where ? `, ${esc(r.where)}` : ''}.` : `The ${r.bus ? 'gate' : 'track'} shows here once it’s posted.`;
  const remind = lfCanRemind(r, x.min) ? `<button type="button" data-lf-remind-toggle aria-pressed="${!!x.remind}">${x.remind ? '🔔 Reminder on' : '🔔 Remind me'}</button>` : '';
  const acts = `${remind}<button type="button" data-lf-change="${esc(String(r.id))}">Change</button>`;
  const leaves = countdown(dep) === 'now' ? 'now' : countdown(dep);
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
  const t = e.target.closest('[data-leavefor],[data-lf-start],[data-lf-stop],[data-lf-change],[data-lf-switch],[data-lf-remind-toggle]');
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
  if (t.hasAttribute('data-lf-start')) {
    const p = lfPick, r = p && find(p.rid);
    if (!lfCan(r) || !p.plan || !p.plan.min) { lfSheet(); return; }
    closeChange();
    lfBegin(r, p.plan.min, p.remind).then(() => {
      const box = document.getElementById('leave-for');
      if (box && !box.hidden && box.getBoundingClientRect().top < 0) progScroll(() => box.scrollIntoView({ block: 'start' }));
    });
    return;
  }
  if (t.hasAttribute('data-lf-switch')) {
    const x = lfGet(), r = find(t.dataset.lfSwitch);
    if (x && lfCan(r)) lfBegin(r, x.min, !!x.remind, x.from).then(() => lfAgain(true));
    return;
  }
  if (t.hasAttribute('data-lf-remind-toggle')) {
    const x = lfGet(), r = x && lfFind(x);
    if (!x || !r) return;
    if (x.remind) { lfUnwatch(x); x.remind = false; x.k = ''; x.mine = false; lfSet(x); lfErr = ''; renderLeaveFor(); return; }
    lfBegin(r, x.min, true, x.from);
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
  setInterval(() => { if (lfShown || (leaveStyle === 'b' && lfGet())) { renderLeaveFor(); if (leaveStyle === 'b' && !document.hidden) lfAgain(); } }, 1000);
  // ("Under every train": the minutes from the address, now and every so often.)
  setTimeout(lvAwaySync, 2500);
  setInterval(() => { if (leaveStyle === 'today' && lvFrom() && !document.hidden) lvAwaySync(); }, 30000);
})();
