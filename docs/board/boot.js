// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Start-up, last: wrap the timed redraws in the scroll gate (every render function exists by now), then the page setup and the first refresh.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// (Timed redraws wait while the reader scrolls: see "Hold still" above.)
for (const name of ['renderRail', 'renderSubway', 'renderPath', 'renderNotices', 'renderServiceNotices', 'renderBuses', 'renderHubBuses', 'renderEvents', 'renderElevators', 'renderAlertsTab', 'renderUsualTrip']) {
  if (typeof window[name] === 'function') window[name] = gated(name, window[name]);
}

// Tapping "Penn Station" reloads the page (fresh data and the newest version).
const mastTitle = document.querySelector('.mast h1');
mastTitle.setAttribute('role', 'button');
mastTitle.tabIndex = 0;
mastTitle.title = 'Reload the board';
mastTitle.addEventListener('click', (e) => { if (!e.target.closest('.hub-dd')) location.reload(); });
mastTitle.addEventListener('keydown', (e) => { if (e.target.closest('.hub-dd')) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.reload(); } });
// The side-by-side page opens with this board on the left, and its Back link returns here.
document.querySelectorAll('.split-btn').forEach((a) => { a.href = `split.html?from=${HUB.id}`; });
// Inside the side-by-side view (split.html) the page knows it's framed.
if (window.self !== window.top) document.body.classList.add('in-split');
document.querySelector('.style-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-style]');
  if (b) setBoardStyle(b.dataset.style === 'flip');
});
document.body.classList.toggle('flipboard', flipMode);
document.querySelectorAll('.style-seg button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.style === 'flip') === flipMode)));
renderMastFlip();
tick(); everySecond();
// Opens at once with the times this board had last, marked with their time,
// while the live ones load (refresh.js, the plan's item 15).
if (restoreLastBoard()) { render(); tick(); }
refresh(true); setInterval(() => refresh(), REFRESH_MS); everyMinute();
// The signal's back: live times now, not at the next refresh.
addEventListener('online', () => refresh(true));
setInterval(() => { renderRail(); renderSubway(); renderPath(); renderFerries(); renderLightRail(); }, 10000);
// Rows taking turns between ends of the line move on every few seconds.
// (Timed to the turn itself, so each end shows for the same few seconds.)
(function nextTurn() {
  setTimeout(() => { if (subwayTurning) renderSubway(); nextTurn(); }, ROTATE_MS - (Date.now() % ROTATE_MS) + 20);
})(); // keep countdowns moving between refreshes
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(true); });


