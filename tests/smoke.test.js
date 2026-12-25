// Every board loads, draws its main parts, and nothing throws.
const { geoRoute } = require('./geosearch-fake');
const BOARDS = [
  { page: 'index.html', name: 'Penn', main: '#rows' },
  { page: 'gct.html', name: 'Grand Central', main: '#rows' },
  { page: 'pabt.html', name: 'Port Authority', main: '#rows' },
  { page: 'tsq.html', name: 'Times Square', main: '#subway' },
  { page: 'hsq.html', name: 'Herald Square', main: '#subway' },
  { page: 'col.html', name: 'Columbus Circle', main: '#subway' },
  { page: 'usq.html', name: 'Union Square', main: '#subway' },
  { page: 'jh.html', name: 'Jackson Heights', main: '#subway' },
  { page: 'atl.html', name: 'Atlantic Terminal', main: '#rows' },
  { page: 'jam.html', name: 'Jamaica', main: '#rows' },
  { page: 'hlm.html', name: 'Harlem', main: '#rows' },
  { page: 'fdm.html', name: 'Fordham', main: '#rows' },
  { page: 'wds.html', name: 'Woodside', main: '#rows' },
  { page: 'stg.html', name: 'St. George', main: '#subway' },
  { page: 'se.html', name: 'Secaucus', main: '#rows' },
  { page: 'np.html', name: 'Newark Penn', main: '#rows' },
  { page: 'hb.html', name: 'Hoboken', main: '#rows' },
  { page: 'can.html', name: 'Canal St', main: '#subway' },
  { page: 'w4.html', name: 'W 4 St', main: '#subway' },
  { page: 'av8.html', name: '14 St–8 Av', main: '#subway' },
  { page: 'av6.html', name: '14 St–6 Av', main: '#subway' },
  { page: 'st23.html', name: '23 St', main: '#subway' },
  { page: 'fl.html', name: 'Flushing', main: '#rows' },
  { page: 'wtc.html', name: 'World Trade Center', main: '#subway' },
  { page: 'rock.html', name: '47–50 Sts–Rockefeller Ctr', main: '#subway' },
  { page: 'lex53.html', name: 'Lexington Av–53 St', main: '#subway' },
  { page: 'lex59.html', name: 'Lexington Av–59 St', main: '#subway' },
  { page: 'e86.html', name: '86 St', main: '#subway' },
  { page: 'jay.html', name: 'Jay St–MetroTech', main: '#subway' },
  { page: 'bwj.html', name: 'Broadway Junction', main: '#subway' },
  { page: 'jav.html', name: 'Javits Center', main: '#subway' },
  { page: 'ci.html', name: 'Coney Island', main: '#subway' },
  { page: 'yst.html', name: 'Yankee Stadium', main: '#rows' },
  { page: 'cf.html', name: 'Citi Field', main: '#rows' },
  { page: 'fhs.html', name: 'Forest Hills', main: '#rows' },
  { page: 'ubs.html', name: 'UBS Arena', main: '#rows' },
  { page: 'mls.html', name: 'MetLife Stadium', main: '#rows' },
  { page: 'sis.html', name: 'Harrison', main: '#path' },
  { page: 'csq.html', name: 'Court Sq', main: '#subway' },
  { page: 'hub149.html', name: '3 Av–149 St', main: '#subway' },
  { page: 'bhl.html', name: 'Borough Hall', main: '#subway' },
  { page: 'bed.html', name: 'Bedford Av', main: '#subway' },
  { page: 'fbc.html', name: 'Flatbush Av–Brooklyn College', main: '#subway' },
  { page: 'kew.html', name: 'Kew Gardens–Union Tpke', main: '#subway' },
  { page: 'pkc.html', name: 'Parkchester', main: '#subway' },
];
// Timed redraws must go through the scroll gate (app.js "Hold still"): if a
// file split or a rename leaves one unwrapped, the page jumps on iPhones again.
const GATED = ['renderRail', 'renderSubway', 'renderPath', 'renderNotices', 'renderServiceNotices', 'renderBuses', 'renderHubBuses', 'renderEvents', 'renderElevators', 'renderAlertsTab', 'renderUsualTrip'];

module.exports = [
  ...BOARDS.map((b) => ({
    name: `${b.name} loads on a phone`,
    async run(h, t) {
      const p = await h.open(b.page, { settle: 6000 });
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      t.check(await p.evaluate((s) => !!document.querySelector(s) && document.querySelector(s).children.length > 0, b.main), `${b.main} has content`);
      t.check(await p.evaluate(() => /\d/.test(document.querySelector('.mast .clock')?.textContent || '')), 'clock shows the time');
      t.check(await p.evaluate(() => { const x = document.getElementById('to-airport'); return !!x && !x.hidden && getComputedStyle(x).display !== 'none'; }), '"To the airport" button shows');
      const unwrapped = await p.evaluate((names) => names.filter((n) => typeof window[n] === 'function' && !/gate\.running/.test(String(window[n]))), GATED);
      t.check(!unwrapped.length, `timed redraws go through the scroll gate${unwrapped.length ? ` (not: ${unwrapped.join(', ')})` : ''}`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      await p.close2();
    },
  })),
  {
    name: 'Penn and the subway boards load on a computer',
    async run(h, t) {
      for (const page of ['index.html', 'tsq.html', 'hsq.html', 'col.html', 'usq.html', 'jh.html', 'atl.html', 'can.html', 'w4.html', 'av8.html', 'av6.html', 'st23.html', 'fl.html', 'wtc.html', 'rock.html', 'lex53.html', 'lex59.html', 'e86.html', 'jay.html', 'bwj.html', 'jam.html', 'hlm.html', 'fdm.html', 'wds.html', 'stg.html', 'se.html', 'np.html', 'hb.html', 'jav.html', 'ci.html', 'yst.html', 'cf.html', 'fhs.html', 'ubs.html', 'mls.html', 'sis.html', 'csq.html', 'hub149.html', 'bhl.html', 'bed.html', 'fbc.html', 'kew.html', 'pkc.html']) {
        const p = await h.open(page, { desktop: true, settle: 5000 });
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
        await p.close2();
      }
    },
  },
  {
    // No dock (owner, Dec 14: "I want the bottom selector to be removed and
    // replaced with the card design"): on a phone the D-arrow by the board's
    // name goes Home, and the ▾ after it opens "Change board", the full list
    // with search and stars (option C's list, Dec 13).
    name: 'Changing boards on a phone: Home by the name, the ▾ opens the full list',
    async run(h, t) {
      const p = await h.open('jay.html', { settle: 800 });
      // A phone that tried the Dec 7 beta: its old choice and "Recent" are cleared.
      await p.evaluate(() => { try { localStorage.setItem('switcher', 'a'); localStorage.setItem('recentBoards', '["tsq"]'); } catch {} });
      await p.goto(p.url().replace(/\?.*$/, '') + '?switcher=classic'); await p.waitForTimeout(1200);
      const left = await p.evaluate(() => ({ dock: !!document.querySelector('.sw-dock, nav[data-sw], .sw-all'), pad: document.body.classList.contains('has-dock'), switcher: localStorage.getItem('switcher'), recent: localStorage.getItem('recentBoards'), bottom: getComputedStyle(document.body).paddingBottom }));
      t.check(!left.dock && !left.pad && left.switcher === null && left.recent === null, `no dock at the bottom, and the beta's settings cleared (${JSON.stringify(left)})`);
      const home = await p.evaluate(() => { const a = document.querySelector('.mast-in > a.mast-home'); const r = a && a.getBoundingClientRect(); const dd = document.querySelector('.mast h1 .hub-dd'); return a && { href: a.getAttribute('href'), label: a.getAttribute('aria-label'), shown: r.width > 30 && r.height > 30, mark: !!a.querySelector('svg.app-mark'), dd: !!dd && dd.getBoundingClientRect().width > 10, ddLabel: dd && dd.getAttribute('aria-label') }; });
      t.check(!!home && home.href === 'home.html' && home.shown && home.mark && /Home/.test(home.label), `the D-arrow by the name goes Home (${JSON.stringify(home)})`);
      t.check(!!home && home.dd && home.ddLabel === 'Change board', 'the ▾ after the name: "Change board"');
      await p.tap('.mast h1 .hub-dd'); await p.waitForTimeout(400);
      // (Every board once, plus Penn and Atlantic Terminal again under
      // Stadiums and arenas as Madison Square Garden, Barclays Center and Prudential Center.)
      const sheet = await p.evaluate(() => {
        const tiles = [...document.querySelectorAll('#sw-sheet .sw-list .sw-sec:not([data-top]) .sw-t')];
        return { open: !document.getElementById('sw-sheet').hidden, title: document.getElementById('sw-sheet-t').textContent, boards: new Set(tiles.filter((x) => !x.classList.contains('sw-alias')).map((x) => x.dataset.hub)).size, alias: tiles.filter((x) => x.classList.contains('sw-alias')).length, all: SWITCH_HUBS.length, mine: document.querySelectorAll('#sw-sheet [data-top] .sw-t').length, here: (document.querySelector('#sw-sheet .sw-t.on[aria-current="page"]') || {}).dataset?.hub, reload: false };
      });
      t.check(sheet.open && sheet.title === 'Change board' && sheet.boards === sheet.all && sheet.alias === 3 && sheet.mine === 3 && sheet.here === 'jay', `"Change board": your boards, then every board, this one marked (${JSON.stringify(sheet)})`);
      await p.fill('#sw-sheet .sw-search', 'L'); await p.waitForTimeout(200);
      const l = await p.evaluate(() => [...document.querySelectorAll('#sw-sheet .sw-t')].filter((x) => x.offsetParent).map((x) => x.dataset.hub).sort().join());
      t.check(l === 'av6,av8,bed,bwj,usq', `searching "L": the boards with the L (${l})`);
      await p.fill('#sw-sheet .sw-search', ''); await p.waitForTimeout(200);
      const mine = () => p.evaluate(() => JSON.parse(localStorage.getItem('myBoards') || 'null'));
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="tsq"] .sw-star'); await p.waitForTimeout(300);
      t.check(String(await mine()) === 'nyp,gct', 'unstarring Times Sq takes it off your boards (and Home)');
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="cf"] .sw-star'); await p.waitForTimeout(300);
      t.check(String(await mine()) === 'nyp,gct,cf' && await p.evaluate(() => document.querySelectorAll('#sw-sheet [data-top] .sw-t').length === 3), 'starring Citi Field adds it, at the top of the list too');
      // Up to six: a seventh is refused, with a note.
      for (const id of ['tsq', 'hsq', 'usq']) { await p.tap(`#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="${id}"] .sw-star`); await p.waitForTimeout(250); }
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="col"] .sw-star'); await p.waitForTimeout(300);
      const full = await p.evaluate(() => { const f = document.querySelector('#sw-sheet .sw-full'); return { n: JSON.parse(localStorage.getItem('myBoards')).length, note: f && !f.hidden ? f.textContent : '' }; });
      t.check(full.n === 6 && /six boards/.test(full.note), `six at most: a seventh star says so (${JSON.stringify(full)})`);
      await p.tap('#sw-sheet .sw-done'); await p.waitForTimeout(200);
      t.check(await p.evaluate(() => document.getElementById('sw-sheet').hidden), 'Done closes it');
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); } catch {} });
      await p.close2();
    },
  },
  {
    // Home (owner, Dec 14, "Mockups to decide": "I want the bottom selector to
    // be removed and replaced with the card design"): a card per starred board,
    // in its own colours, live from that board's feeds (summary.js).
    name: 'Home: a card per saved board, live; edit, remove, undo, add',
    async run(h, t) {
      const p = await h.open('stg.html', { settle: 300 });
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); } catch {} });
      await p.goto(p.url().replace(/[^/]*$/, 'home.html'));
      const live = () => p.evaluate(() => [...document.querySelectorAll('.hc')].map((c) => c.dataset.hub + ':' + (c.querySelector('.hc-dep, .hc-line') ? 'live' : (c.querySelector('.hc-wait') || {}).textContent || '')).join(' | '));
      await p.waitForFunction(() => document.querySelectorAll('.hc').length === 3 && [...document.querySelectorAll('.hc-b')].every((b) => b.querySelector('.hc-dep, .hc-line')), null, { timeout: 90000 }).catch(() => {});
      const c = await p.evaluate(() => [...document.querySelectorAll('.hc')].map((x) => ({ id: x.dataset.hub, href: x.querySelector('a.hc-h').getAttribute('href'), bg: x.style.getPropertyValue('--hc-bg'), name: x.querySelector('.hc-name b').textContent })));
      t.check(c.map((x) => x.id).join() === 'nyp,gct,tsq' && c.map((x) => x.href).join() === 'index.html,gct.html,tsq.html' && c.every((x) => /^#[0-9a-f]{6}$/i.test(x.bg)), `the cards: Penn, Grand Central, Times Sq, each in its colours, opening its board (${JSON.stringify(c)})`);
      t.check(/^nyp:live \| gct:live \| tsq:live$/.test(await live()), `each card live from its board's feeds (${await live()})`);
      const pennRow = await p.evaluate(() => { const r = document.querySelector('.hc[data-hub="nyp"] .hc-dep'); return r && { plate: !!r.querySelector('.plate'), time: /\d:\d\d/.test(r.querySelector('.hc-t b').textContent), trk: !!r.querySelector('.hc-trk') }; });
      t.check(!!pennRow && pennRow.plate && pennRow.time && pennRow.trk, `Penn: departures with the railroad, time and track (${JSON.stringify(pennRow)})`);
      const tsqRow = await p.evaluate(() => { const r = document.querySelector('.hc[data-hub="tsq"] .hc-line'); return r && { bullets: r.querySelectorAll('.bullet').length, label: r.querySelector('.hc-lt b').textContent, times: r.querySelector('.hc-times').textContent }; });
      t.check(!!tsqRow && tsqRow.bullets > 0 && tsqRow.label.length > 3 && /now|min/.test(tsqRow.times) && !/in now/.test(tsqRow.times), `Times Sq: its lines each way, with the next trains (${JSON.stringify(tsqRow)})`);
      t.check(await p.evaluate(() => !document.querySelector('.sw-dock, .sw-rail') || getComputedStyle(document.querySelector('.sw-rail')).display === 'none'), 'no dock, and no rail on a phone');
      // Edit: ≡ and its arrow keys reorder; × removes, with Undo; a swipe left removes.
      const order = () => p.evaluate(() => JSON.parse(localStorage.getItem('myBoards') || 'null'));
      await p.tap('#home-edit'); await p.waitForTimeout(300);
      const ed = await p.evaluate(() => ({ editing: document.body.classList.contains('editing'), bodies: document.querySelectorAll('.hc-b').length, grips: document.querySelectorAll('.hc-grip').length, focus: document.activeElement && document.activeElement.dataset.grip, title: !document.getElementById('home-title').hidden }));
      t.check(ed.editing && !ed.bodies && ed.grips === 3 && ed.focus === 'nyp' && ed.title, `Edit: the cards as a list, ≡ on each, "Your boards" (${JSON.stringify(ed)})`);
      await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200);
      t.check(String(await order()) === 'gct,nyp,tsq' && await p.evaluate(() => document.activeElement.dataset.grip === 'nyp'), `≡ and the down arrow move Penn down one (${await order()})`);
      await p.tap('[data-remove="tsq"]'); await p.waitForTimeout(300);
      const un = await p.evaluate(() => { const u = document.getElementById('home-undo'); return { shown: !u.hidden, text: u.textContent }; });
      t.check(String(await order()) === 'gct,nyp' && un.shown && /Removed Times Square/.test(un.text), `× removes Times Sq, with Undo (${JSON.stringify(un)})`);
      await p.tap('#home-undo-btn'); await p.waitForTimeout(300);
      t.check(String(await order()) === 'gct,nyp,tsq', 'Undo puts it back');
      const box = await p.evaluate(() => { const r = document.querySelector('.hc[data-hub="gct"] .hc-name').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; });
      await p.mouse.move(box.x + 150, box.y); await p.mouse.down(); await p.mouse.move(box.x + 60, box.y, { steps: 4 }); await p.mouse.move(box.x - 60, box.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
      t.check(String(await order()) === 'nyp,tsq', `a swipe left removes Grand Central (${await order()})`);
      await p.tap('#home-undo-btn'); await p.waitForTimeout(300);
      await p.tap('#home-done'); await p.waitForTimeout(400);
      t.check(await p.evaluate(() => !document.body.classList.contains('editing') && document.querySelectorAll('.hc-b').length === 3 && [...document.querySelectorAll('.hc')].map((x) => x.dataset.hub).join() === 'gct,nyp,tsq'), 'Done: the cards again, in the new order');
      // Hold a card to edit.
      const hb = await p.evaluate(() => { const b = document.querySelector('.hc[data-hub="tsq"] .hc-b'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 20 }; });
      await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => document.body.classList.contains('editing') && /home\.html/.test(location.href)), 'holding a card starts Edit (and doesn’t open the board)');
      await p.tap('#home-done'); await p.waitForTimeout(300);
      // "+ Add a board": a board tapped is added.
      await p.tap('[data-sw-open]'); await p.waitForTimeout(400);
      const sh = await p.evaluate(() => ({ title: document.getElementById('sw-sheet-t').textContent, open: !document.getElementById('sw-sheet').hidden }));
      t.check(sh.open && sh.title === 'Add a board', `"+ Add a board" opens the full list (${JSON.stringify(sh)})`);
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="hsq"]'); await p.waitForTimeout(600);
      t.check(String(await order()) === 'gct,nyp,tsq,hsq' && await p.evaluate(() => document.getElementById('sw-sheet').hidden && !!document.querySelector('.hc[data-hub="hsq"]') && /home\.html/.test(location.href)), `tapping Herald Sq adds its card (${await order()})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      // No boards: says how to add one.
      await p.evaluate(() => localStorage.setItem('myBoards', '[]')); await p.reload(); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => !document.querySelector('.hc') && /No boards yet/.test(document.querySelector('.home-empty').textContent)), 'no boards: how to add one');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); } catch {} });
      await p.close2();
    },
  },
  {
    // Owner, Dec 16: "add the new custom boards based on navigation to the
    // desktop home page" and "click on the 'alerts on your boards' to see the
    // alerts". A board made from a route, once opened, is listed on Home under
    // Your routes with "+ Add to Home"; the alerts chip opens every alert on
    // your boards, each once, with the boards it's on (sample alerts put in).
    name: 'Home: your routes, added with a tap; the alerts on your boards, opened from the chip',
    async run(h, t) {
      const p = await h.open('stg.html', { settle: 300 });
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('myRoutes'); localStorage.removeItem('myStations'); } catch {} });
      await p.goto(p.url().replace(/[^/]*$/, 'station.html?s=127&to=c120'));
      await p.waitForTimeout(1500);
      const kept = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('myRoutes') || '{}')).join());
      t.check(kept === 'r-127-c120', `the route board, opened, is remembered on this device (${kept})`);
      await p.goto(p.url().replace(/[^/]*$/, 'home.html'));
      await p.waitForFunction(() => !document.getElementById('home-routes').hidden, null, { timeout: 15000 }).catch(() => {});
      const r = await p.evaluate(() => ({ h: (document.getElementById('home-routes-h') || {}).textContent, rows: [...document.querySelectorAll('.hr')].map((x) => ({ name: x.querySelector('.hc-name b').textContent, href: x.querySelector('a.hr-a').getAttribute('href'), add: x.querySelector('.hr-add').textContent, label: x.querySelector('.hr-add').getAttribute('aria-label') })) }));
      t.check(r.h === 'Your routes' && r.rows.length === 1 && r.rows[0].name === 'Times Sq–42 St to Bedford Av' && /^station\.html\?s=127&to=c120/.test(r.rows[0].href) && r.rows[0].add === '+ Add to Home' && r.rows[0].label === 'Add Times Sq–42 St to Bedford Av to Home', `Your routes: the board, its link, "+ Add to Home" (${JSON.stringify(r)})`);
      await p.tap('.hr-add'); await p.waitForTimeout(800);
      const a = await p.evaluate(() => ({ favs: JSON.parse(localStorage.getItem('myBoards') || '[]').join(), card: !!document.querySelector('.hc[data-hub="r-127-c120"] a.hc-h'), routes: document.getElementById('home-routes').hidden }));
      t.check(a.favs === 'nyp,gct,tsq,r-127-c120' && a.card && a.routes, `added: its card on Home, and no longer under Your routes (${JSON.stringify(a)})`);
      await p.reload(); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => !!document.querySelector('.hc[data-hub="r-127-c120"]')), 'still there after a reload');
      // Taken off Home: listed again; × forgets it.
      await p.evaluate(() => swStar('r-127-c120')); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => document.querySelectorAll('.hr').length === 1), 'taken off Home: under Your routes again');
      await p.tap('.hr-x'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => document.getElementById('home-routes').hidden && localStorage.getItem('myRoutes') === '{}'), '× forgets it');
      // The alerts: sample ones on Penn and Grand Central (one on both).
      await p.evaluate(() => {
        const get = BoardSummary.get;
        const notes = { nyp: [{ text: 'No [2] between Chambers St and Atlantic Av', urgent: true }, { text: 'Elevators out at 34 St', urgent: false }], gct: [{ text: 'Elevators out at 34 St', urgent: false }, { text: '[S] runs overnight', urgent: false }] };
        BoardSummary.get = (id) => { const d = get(id) || { deps: [], lines: [] }; return { ...d, deps: d.deps || [], notes: notes[id] || [] }; };
        window.dispatchEvent(new Event('sw-boards'));
      });
      await p.waitForTimeout(400);
      const chip = await p.evaluate(() => { const c = document.getElementById('home-al'); return c && { tag: c.tagName, text: c.textContent.trim(), exp: c.getAttribute('aria-expanded'), ctl: c.getAttribute('aria-controls'), list: document.getElementById('home-alerts').hidden }; });
      t.check(chip && chip.tag === 'BUTTON' && /^⚠ 3 alerts on your boards/.test(chip.text) && chip.exp === 'false' && chip.ctl === 'home-alerts' && chip.list, `the chip: a button, 3 alerts (each once), closed (${JSON.stringify(chip)})`);
      // (No "track posted" chip beside it: owner, Dec 17, "it serves no real purpose".)
      t.check(await p.evaluate(() => document.querySelectorAll('#home-sum .home-chip').length === 1 && !/posted/.test(document.getElementById('home-sum').textContent)), 'only the alerts chip at the top, no "track posted" chip');
      await p.tap('#home-al'); await p.waitForTimeout(300);
      const l = await p.evaluate(() => ({ exp: document.getElementById('home-al').getAttribute('aria-expanded'), shown: !document.getElementById('home-alerts').hidden,
        items: [...document.querySelectorAll('#home-alerts .ha')].map((x) => ({ urgent: x.classList.contains('urgent'), bullets: [...x.querySelectorAll('.bullet')].map((b) => b.textContent).join(), text: x.querySelector('.ha-t').textContent.trim(), on: [...x.querySelectorAll('.ha-on a')].map((a) => `${a.textContent}>${a.getAttribute('href')}`).join() })) }));
      t.check(l.exp === 'true' && l.shown && l.items.length === 3 && l.items[0].urgent && l.items[0].bullets === '2', `opened: the alerts, the most pressing first, the [2] as its bullet (${JSON.stringify(l.items[0])})`);
      const both = l.items.find((x) => /Elevators/.test(x.text)), sh = l.items.find((x) => /overnight/.test(x.text));
      t.check(both && both.on === 'Penn Station>index.html,Grand Central>gct.html' && sh && sh.bullets === 'S', `one alert on two boards: once, with both, each a link; the MTA's [S] as the shuttle's S (${JSON.stringify(l.items.slice(1))})`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      t.check(await p.evaluate(() => document.getElementById('home-alerts').hidden && document.getElementById('home-al').getAttribute('aria-expanded') === 'false'), 'Escape closes it');
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('myRoutes'); localStorage.removeItem('myStations'); } catch {} });
      await p.close2();
    },
  },
  {
    // Owner, Dec 25, on Secaucus's card on Home: "Click here should open to a
    // link to the advisory". NJ Transit's message, in its own form (MSG_URL).
    name: 'NJ Transit\'s "Click HERE" opens its advisory: on Home\'s card (not the board), in the alerts list, on the board; no other site\'s link',
    async run(h, t) {
      const url = 'https://www.njtransit.com/node/1', msg = (id, text, u) => ({ MSG_TYPE: 'banner', MSG_TEXT: text, MSG_ID: id, MSG_LINE_SCOPE: '', MSG_STATION_SCOPE: '', MSG_URL: u });
      const body = JSON.stringify({ STATION: 'SE', ITEMS: [], ARRIVALS: [], MESSAGES: [msg('1', 'NJ TRANSIT monitoring sample weather, delays possible. Click HERE for more information.', url), msg('2', 'Click here for a prize', 'https://example.com/x'), msg('3', 'Elevator out', url)] });
      const p = await h.open('stg.html', { settle: 300 });
      await p.context().route(/\/njt\?station=SE/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
      await p.context().route(/njtransit\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'the advisory' }));
      await p.evaluate(() => localStorage.setItem('myBoards', '["se"]'));
      await p.goto(p.url().replace(/[^/]*$/, 'home.html'));
      await p.waitForSelector('.hc-al a.note-here', { timeout: 30000 }).catch(() => {});
      const c = await p.evaluate(() => { const a = document.querySelector('.hc-al a.note-here'); return a && { href: a.href, target: a.target, words: a.firstChild.textContent }; });
      t.check(c && c.href === url && c.target === '_blank' && c.words === 'Click HERE', `Home's card: "Click HERE" is a link to the advisory (${JSON.stringify(c)})`);
      if (c) {
        const [tab] = await Promise.all([p.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), p.tap('.hc-al a.note-here')]);
        await p.waitForTimeout(500);
        t.check(tab && tab.url() === url && /home\.html/.test(p.url()), `a tap opens the advisory, Home stays (${tab && tab.url()}; ${p.url().split('/').pop()})`);
        if (tab) await tab.close();
      }
      await p.tap('#home-al'); await p.waitForTimeout(300);
      const l = await p.evaluate(() => [...document.querySelectorAll('#home-alerts .ha-t')].filter((x) => /sample weather|prize|Elevator out$/.test(x.textContent)).map((x) => `${/sample/.test(x.textContent) ? 'weather' : /prize/.test(x.textContent) ? 'prize' : 'elevator'}:${(x.querySelector('a') || {}).href || ''}`).sort().join());
      t.check(l === `elevator:,prize:,weather:${url}`, `the alerts list: linked there too; not to another site, nor where the words aren't (${l})`);
      await p.goto(p.url().replace(/[^/]*$/, 'se.html'));
      await p.waitForFunction(() => typeof board !== 'undefined' && board && document.querySelector('a.note-here'), null, { timeout: 30000 }).catch(() => {});
      const b = await p.evaluate(() => [...new Set([...document.querySelectorAll('a.note-here')].map((a) => a.href))].join());
      t.check(b.split(',').includes(url) && !/example/.test(b), `Secaucus's own board: linked (${b})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => localStorage.removeItem('myBoards'));
      await p.close2();
    },
  },
  {
    // Route me, step 3 (owner, Dec 15: "non hub boards can exist if you are seeking
    // directions"): a board for any subway station, station.html?s=<stop id>, made from
    // the MTA's list of stations (subway-stations.js) and that station's own timetable
    // tables (docs/stations/<stop>.json). Kings Hwy (B Q): the B express, the Q local.
    name: 'A board for any station: Kings Hwy from its own tables; starred, on Home; a stop with no board goes Home, a hub’s stop to its board',
    async run(h, t) {
      const p = await h.open('station.html?s=D35', { settle: 6000 });
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      const s = await p.evaluate(() => ({
        title: document.title, h1: document.querySelector('.mast h1').textContent, kicker: (document.querySelector('.mast-kicker') || {}).textContent,
        id: HUB.id, kind: HUB.kind, code: HUB.tab.code, serves: HUB.tab.serves, dirs: JSON.stringify(HUB.dirs.D35), stations: HUB.stations.map((x) => `${x.id}:${x.lines.join('')}`).join(),
        cards: [...document.querySelectorAll('#subway section.stn')].map((c) => c.getAttribute('aria-label')),
        heads: [...document.querySelectorAll('#subway section.stn .dir h3')].map((x) => x.textContent.trim()),
        files: [...new Set(performance.getEntriesByType('resource').map((e) => e.name.split('/').pop().split('?')[0]).filter((n) => /^(D35|subway-(times|rules|data))\.json$/.test(n)))].sort().join(),
        stripe: getComputedStyle(document.documentElement).getPropertyValue('--stn-stripe'),
        airport: getComputedStyle(document.getElementById('to-airport')).display, buses: !!document.querySelector('.seg [data-view="buses"]'),
      }));
      t.check(s.title === 'Kings Hwy subway' && /Kings Hwy/.test(s.h1) && /^Brooklyn · Broadway–Brighton line$/.test(s.kicker) && s.id === 's-D35' && s.kind === 'station' && s.code === 'KH' && s.serves === 'Subway B Q', `Kings Hwy, Brooklyn, the B and Q (${JSON.stringify(s)})`);
      t.check(s.stations === 'D35:BQ' && s.dirs === '{"N":"Manhattan","S":"Southbound"}' && s.cards.join() === 'B, Q trains' && s.heads.join() === 'Manhattan,Southbound', `one card, each way in the MTA’s words (${s.heads.join(', ')})`);
      t.check(s.files === 'D35.json,subway-data.json,subway-rules.json', `its own tables, not the hubs’ times file (${s.files})`);
      t.check(/gradient/.test(s.stripe) && s.airport === 'none' && !s.buses, `the lines’ colours under the name; no airport or buses yet (${s.stripe.slice(0, 60)})`);
      // Its own tables: the B express here, the Q local (the hubs' rules don't know Kings Hwy).
      const svc = await p.evaluate(() => { const R = PennFeeds.subwayRules(); return R && { ln: JSON.stringify(R.localNext['D35|S']), b: PennFeeds.serviceAt('D35', 'S', 'B', ['D35', 'D39', 'D40']), q: PennFeeds.serviceAt('D35', 'S', 'Q', ['D35', 'D37', 'D38']), end: PennFeeds.serviceAt('D35', 'N', 'B', ['D35']), days: JSON.stringify(subwayData.runDays.D35) }; });
      t.check(!!svc && svc.ln === '["D37","D38"]' && svc.b === 'express' && svc.q === 'local' && svc.end === 'express' && svc.days === '{"B":{"S":["weekday"],"N":["weekday"]}}', `the B express and weekdays only, the Q local (${JSON.stringify(svc)})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      // Starred from Change board (its borough's list): kept on this device, a card on Home.
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('myStations'); } catch {} swOpenSheet('Change board'); });
      await p.waitForTimeout(300);
      await p.tap('#sw-sheet .sw-sec:not([data-top]) [data-star="s-D35"]');
      await p.waitForTimeout(300);
      const kept = await p.evaluate(() => ({ favs: JSON.parse(localStorage.getItem('myBoards') || '[]').join(), st: JSON.parse(localStorage.getItem('myStations') || '{}')['s-D35'] }));
      t.check(kept.favs === 'nyp,gct,tsq,s-D35' && kept.st && kept.st.name === 'Kings Hwy' && kept.st.page === 'station.html?s=D35' && !('stationTables' in kept.st), `★ keeps it on this device (${kept.favs}; ${kept.st && kept.st.name})`);
      const base = p.url().replace(/[^/]*$/, '');
      await p.goto(`${base}home.html`);
      await p.waitForFunction(() => document.querySelector('.hc[data-hub="s-D35"] .hc-line, .hc[data-hub="s-D35"] .hc-wait:not(:empty)'), null, { timeout: 60000 }).catch(() => {});
      await p.waitForFunction(() => document.querySelector('.hc[data-hub="s-D35"] .hc-line'), null, { timeout: 60000 }).catch(() => {});
      const card = await p.evaluate(() => { const c = document.querySelector('.hc[data-hub="s-D35"]'); return c && { href: c.querySelector('a.hc-h').getAttribute('href'), name: c.querySelector('.hc-name b').textContent, lines: [...c.querySelectorAll('.hc-line .hc-bul .bullet')].map((b) => b.textContent).join('') }; });
      t.check(!!card && card.href === 'station.html?s=D35' && card.name === 'Kings Hwy' && /^(BQ)+$/.test(card.lines), `Home: its card, live, opening its board (${JSON.stringify(card)})`);
      // Side by side and the map, opened from it: back to it.
      await p.goto(`${base}split.html?from=s-D35`);
      const back = await p.evaluate(() => { const b = document.getElementById('back'); return `${b.getAttribute('href')} ${b.textContent}`; });
      t.check(back === 'station.html?s=D35 ← Kings Hwy', `Side by side: back to it (${back})`);
      await p.goto(`${base}map.html?from=s-D35`);
      await p.waitForTimeout(1500);
      const mb = await p.evaluate(() => { const b = document.getElementById('mp-back'); return `${b.getAttribute('href')} ${b.textContent}`; });
      t.check(mb === 'station.html?s=D35 ‹ Kings Hwy', `the map: back to it (${mb})`);
      // A stop the MTA doesn't list: Home. A stop on a hub's board: that board. (Any case.)
      await p.goto(`${base}station.html?s=ZZ9`);
      await p.waitForURL(/home\.html$/, { timeout: 15000 }).catch(() => {});
      t.check(/\/home\.html$/.test(p.url()), `an unknown stop opens Home (${p.url()})`);
      await p.goto(`${base}station.html?s=r16`);
      await p.waitForURL(/tsq\.html$/, { timeout: 15000 }).catch(() => {});
      t.check(/\/tsq\.html$/.test(p.url()), `Times Sq’s N Q R W platform opens the Times Sq board (${p.url()})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('myStations'); } catch {} });
      await p.close2();
    },
  },
  {
    // Route me, step 3 (owner, Dec 15: "custom boards based on your route. Like you
    // start at kings highway BQ and include the BQ boards then whatever station you
    // transfer to those relevant train lines would be included in the 'custom board'.
    // Each custom board could show multiple routings like the to the airport
    // feature"): Where to's "Make this a board", and the board it makes.
    name: 'A board made from a route: Make this a board in Where to; Kings Hwy to Grand Central, each change’s line the way it goes, the ways on top, Show on map; starred, on Home',
    async run(h, t) {
      const p = await h.open('station.html?s=D35', { settle: 3000 });
      const base = p.url().replace(/[^/]*$/, '');
      await p.evaluate(() => { try { for (const k of ['myBoards', 'myStations', 'whereRecent']) localStorage.removeItem(k); } catch {} openWhere(); });
      await p.waitForFunction(() => typeof wtStationList === 'function' && wtStationList() && document.getElementById('wt-q'), null, { timeout: 60000 });
      // (The subway's: once Metro-North's timetable is in, its Grand Central is listed too.)
      const gc = await p.evaluate(() => (wtSearch('grand central').find((e) => /^Grand Central/.test(e.name) && !e.rail) || {}).key);
      await p.fill('#wt-q', 'grand central');
      await p.waitForTimeout(200);
      await p.tap(`#wt-results [data-wt="${gc}"]`);
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-card'), null, { timeout: 30000 }).catch(() => {});
      const mk = await p.evaluate(() => {
        const a = document.querySelector('.wt-make-a');
        // Where each way listed changes: the stop, the way, a line boarded there.
        const ch = [...new Set(whereTrips.flatMap((x) => x.chain.filter((c) => c.kind === 'ride').slice(1).flatMap((c) => [c.route, ...(c.alts || [])].map((l) => `${c.s}.${c.dir}.${l}`))))];
        return { href: a && a.getAttribute('href'), text: (document.querySelector('.wt-make small') || {}).textContent, ch, ways: whereTrips.length };
      });
      const m = /^station\.html\?s=D35&to=(c\d+)(?:&via=(.+))?$/.exec(mk.href || '');
      const via = m && m[2] ? m[2].split(',') : [];
      t.check(!!m && m[1] === gc && mk.ways >= 1 && /^Kings Hwy to Grand Central/.test(mk.text || ''), `Make this a board: Kings Hwy to Grand Central (${mk.href}; ${mk.text})`);
      t.check(via.length <= 4 && (via.length > 0) === (mk.ch.length > 0) && via.every((v) => { const [s, d, ls] = v.split('.'); return ls.split('_').every((l) => mk.ch.includes(`${s}.${d}.${l}`)); }), `its changes: where the ways change, the way they go and the lines boarded there (${via.join(' ')})`);
      // The board, from a route that doesn't change with the hour: the B or the Q
      // here, then the 6 Uptown at Bleecker St or the 5 Uptown at Union Sq.
      const page = `station.html?s=D35&to=${gc}&via=637.N.6,635.N.5`;
      await p.goto(`${base}${page}`);
      await p.waitForFunction(() => document.querySelector('#route .route-way') || /No subway trip|didn’t load/.test((document.getElementById('route') || {}).textContent || ''), null, { timeout: 60000 }).catch(() => {});
      const r = await p.evaluate(() => ({
        title: document.title, h1: document.querySelector('.mast h1').textContent, kicker: (document.querySelector('.mast-kicker') || {}).textContent, id: HUB.id, boro: HUB.boro,
        stations: HUB.stations.map((x) => `${x.id}:${x.lines.join('')}${x.change ? `:${x.only.dir}` : ''}`).join(),
        cards: [...document.querySelectorAll('#subway section.stn')].map((c) => `${c.getAttribute('aria-label')} [${[...c.querySelectorAll('.dir h3')].map((x) => x.textContent.trim()).join('/')}]`),
        cardsX: [...document.querySelectorAll('#subway section.stn')].map((c) => ({ label: c.getAttribute('aria-label'), heads: [...c.querySelectorAll('.dir h3')].map((x) => x.textContent.trim()), empty: !!c.querySelector('.empty') })),
        lines: [...document.querySelectorAll('#subway section.stn')].slice(1).map((c) => [...new Set([...c.querySelectorAll('.bullet')].map((b) => b.textContent))].join('')),
        head: (document.querySelector('#route .route-h') || {}).textContent, hidden: document.getElementById('route').hidden,
        ways: [...document.querySelectorAll('#route .route-way')].map((c) => ({ t: (c.querySelector('.t') || {}).textContent, sig: (c.querySelector('[data-route-map]') || { dataset: {} }).dataset.routeMap, first: (c.querySelector('.legs li') || {}).textContent })),
      }));
      // Its notifications open this board (Dec 24: the relay keeps the whole address, worker.js pushPage).
      const pp = await p.evaluate(() => ({ push: PUSH_PAGE, page: HUB.page }));
      t.check(pp.push === pp.page && /^station\.html\?s=D35&to=c\d+&via=/.test(pp.push), `notifications from it open it, its whole address (${pp.push})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      t.check(r.title === 'Kings Hwy to Grand Central–42 St · your route' && /Kings Hwy/.test(r.h1) && r.kicker === 'Your route · Brooklyn to Grand Central–42 St' && r.id === `r-D35-${gc}` && r.boro === 'Brooklyn', `its name: Kings Hwy, your route to Grand Central (${JSON.stringify([r.title, r.kicker, r.id])})`);
      // (Each card shows only its own way. A way with no train reported and no
      // notice has no column, and a card with none says "No trains reported
      // right now.": full run AM, near midnight on Dec 15, met that for the 6 at
      // Bleecker St for a moment, the 6 running and live a minute later.)
      const want = [['B, Q trains', ['Manhattan', 'Southbound']], ['Change at Bleecker St: the 6, Uptown', ['Uptown']], ['Change at 14 St–Union Sq: the 5, Uptown', ['Uptown']]];
      const shapeOk = r.cardsX.length === want.length && want.every(([label, ways], i) => {
        const c = r.cardsX[i];
        return c.label === label && c.heads.every((x, j) => ways.includes(x) && (j === 0 || ways.indexOf(c.heads[j - 1]) < ways.indexOf(x))) && (c.heads.length > 0 || c.empty);
      });
      t.check(r.stations === 'D35:BQ,637:6:N,635:5:N' && shapeOk && r.cardsX.some((c) => c.heads.length), `Kings Hwy both ways, then each change: the line boarded there, the way it goes (${r.cards.join(' | ')})`);
      t.check(r.lines.join() === '6,5', `at Union Sq the 5 only, not the 4 or 6 (${r.lines.join()})`);
      t.check(!r.hidden && /^Your route\s*to Grand Central–42 St$/.test(r.head || '') && r.ways.length >= 1 && r.ways.length <= 3 && r.ways.every((w) => /^\d+ min$|^\d+ h \d\d$/.test(w.t || '') && w.sig && /^\d{1,2}:\d\d [AP]M/.test(w.first || '')), `on top, the ways there now (${r.ways.map((w) => `${w.t}: ${w.first}`).join(' / ')})`);
      // Show on map: Where to, from Kings Hwy, that way on the map.
      if (r.ways.length) {
        await p.tap('#route [data-route-map]');
        await p.waitForFunction((sig) => whereMapSig === `${whereKey}|${sig}` || (whereTrips.length && !whereTrips.some((x) => wtTripSig(x) === sig) && whereMapSig), r.ways[0].sig, { timeout: 30000 }).catch(() => {});
        const w = await p.evaluate((sig) => ({ open: document.getElementById('change').open, from: (document.querySelector('.wt-from b') || {}).textContent, to: (document.querySelector('.wt-to b') || {}).textContent, sel: whereSel === sig, listed: whereTrips.some((x) => wtTripSig(x) === sig), map: whereMapSig === `${whereKey}|${sig}` }), r.ways[0].sig);
        t.check(w.open && w.from === 'Kings Hwy' && /^Grand Central/.test(w.to || '') && w.sel && (w.map || !w.listed), `Show on map: Where to, Kings Hwy to Grand Central, that way on the map (${JSON.stringify(w)})`);
        await p.tap('#chg-close');
        await p.waitForTimeout(300);
      }
      // Starred (Change board, its borough's list): kept on this device with its changes; a card on Home.
      await p.evaluate(() => swOpenSheet('Change board'));
      await p.waitForTimeout(300);
      await p.tap(`#sw-sheet .sw-sec:not([data-top]) [data-star="r-D35-${gc}"]`);
      await p.waitForTimeout(300);
      const kept = await p.evaluate((id) => ({ favs: JSON.parse(localStorage.getItem('myBoards') || '[]').join(), st: JSON.parse(localStorage.getItem('myStations') || '{}')[id] }), `r-D35-${gc}`);
      const keptVia = kept.st && kept.st.route ? kept.st.route.via.map((v) => `${v.stop}.${v.dir}.${v.lines.join('_')}`).join() : '';
      t.check(kept.favs === `nyp,gct,tsq,r-D35-${gc}` && kept.st && kept.st.route.to === gc && keptVia === '637.N.6,635.N.5', `★ keeps it, its changes too (${kept.favs}; ${keptVia})`);
      await p.goto(`${base}home.html`);
      await p.waitForFunction((id) => document.querySelector(`.hc[data-hub="${id}"] .hc-line`), `r-D35-${gc}`, { timeout: 60000 }).catch(() => {});
      const card = await p.evaluate((id) => { const c = document.querySelector(`.hc[data-hub="${id}"]`); return c && { href: c.querySelector('a.hc-h').getAttribute('href'), name: c.querySelector('.hc-name b').textContent, lines: [...new Set([...c.querySelectorAll('.hc-line .hc-bul .bullet')].map((b) => b.textContent))].join('') }; }, `r-D35-${gc}`);
      t.check(!!card && card.href === page && card.name === 'Kings Hwy to Grand Central–42 St' && /^[BQ56]+$/.test(card.lines), `Home: its card, live, its lines only (B, Q, the 6 and the 5), opening it (${JSON.stringify(card)})`);
      // A route that's no route: to where it starts is Kings Hwy's own board; a change
      // it can't read is left out.
      await p.goto(`${base}station.html?s=D35&to=c99999&via=XX.N.6,637.Q.6`);
      await p.waitForFunction(() => window.HUB && HUB.id, null, { timeout: 20000 }).catch(() => {});
      const plain = await p.evaluate(() => ({ id: HUB.id, route: HUB.route, n: HUB.stations.length, hidden: document.getElementById('route').hidden }));
      t.check(plain.id === 's-D35' && !plain.route && plain.n === 1 && plain.hidden, `an unknown place: Kings Hwy's own board (${JSON.stringify(plain)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.evaluate(() => { try { for (const k of ['myBoards', 'myStations', 'whereRecent']) localStorage.removeItem(k); } catch {} });
      await p.close2();
    },
  },
  {
    // Home is the start page (owner, Dec 15: "yes open home for the start page"):
    // the site's own address and every installed app open Home; the board an app
    // was installed from goes on it the first time. index.html stays Penn's board.
    name: 'Home is the start page: the site and the installed apps open it; the board an app came from, added once',
    async run(h, t) {
      const p = await h.open('stg.html', { settle: 300 });
      const root = p.url().replace(/[^/]*$/, '');
      const reset = () => p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (k === 'myBoards' || k.startsWith('homeFrom:')) localStorage.removeItem(k); } catch {} });
      await reset();
      const cards = () => p.waitForFunction(() => document.querySelectorAll('.hc').length, null, { timeout: 20000 }).then(() => p.evaluate(() => [...document.querySelectorAll('.hc')].map((c) => c.dataset.hub).join()), () => 'no cards');
      await p.goto(root).catch(() => {}); await p.waitForURL(/\/home\.html$/, { timeout: 15000 }).catch(() => {});
      t.check(/\/home\.html$/.test(p.url()) && (await cards()) === 'nyp,gct,tsq', `the site's own address opens Home (${p.url()})`);
      await p.goto(`${root}?app=1`).catch(() => {}); await p.waitForURL(/\/home\.html\?app=1&from=index$/, { timeout: 15000 }).catch(() => {});
      t.check(/\/home\.html\?app=1&from=index$/.test(p.url()) && (await cards()) === 'nyp,gct,tsq', `an app installed from Penn before today opens Home too, Penn already on it (${p.url()})`);
      await p.goto(`${root}index.html`);
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 }).catch(() => {});
      t.check(/\/index\.html$/.test(p.url()) && (await p.evaluate(() => window.HUB && window.HUB.id)) === 'nyp', `index.html is still Penn's board (${p.url()})`);
      await p.goto(`${root}home.html?app=1&from=atl`);
      t.check((await cards()) === 'atl,nyp,gct,tsq', `an app installed from Atlantic Terminal opens Home with it first, the first time (${await cards()})`);
      await p.evaluate(() => swSetFavs(['nyp', 'gct', 'tsq']));
      await p.goto(`${root}home.html?app=1&from=atl`);
      t.check((await cards()) === 'nyp,gct,tsq', `taken off Home, it stays off: only the first time (${await cards()})`);
      await p.evaluate(() => swSetFavs(['nyp', 'gct', 'tsq', 'hsq', 'col', 'jam']));
      await p.goto(`${root}home.html?app=1&from=bed`);
      t.check((await cards()) === 'nyp,gct,tsq,hsq,col,jam', `six boards on Home (the most): none added (${await cards()})`);
      await p.goto(`${root}home.html?app=1&from=zzz`);
      t.check((await cards()) === 'nyp,gct,tsq,hsq,col,jam' && !p.errors.length, `a board that isn't one: nothing added, no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await reset();
      await p.close2();
    },
  },
  {
    // The split-flap (owner, Dec 15: "I like C"; docs/switch.js): a board opened
    // from Home, the list or the rail turns over in strips, top to bottom; back
    // to Home bottom to top; Reduce Motion a quick cross-fade; the rail stays.
    name: 'Changing boards: the split-flap forward, back in reverse, a cross-fade with Reduce Motion, the rail still',
    async run(h, t) {
      const p = await h.open('stg.html', { settle: 300 });
      const root = p.url().replace(/[^/]*$/, '');
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); } catch {} });
      await p.goto(`${root}home.html`);
      await p.waitForFunction(() => document.querySelector('.hc[data-hub="gct"] a.hc-h'), null, { timeout: 20000 });
      const flap = (url) => p.waitForURL(url, { timeout: 20000 }).then(() => p.waitForFunction(() => window.flapLast && (window.flapLast.done || window.flapLast.dir !== 'forward' && window.flapLast.dir !== 'back'), null, { timeout: 10000 })).then(() => p.evaluate(() => window.flapLast), () => p.evaluate(() => window.flapLast || null));
      await p.evaluate(() => document.querySelector('.hc[data-hub="gct"] a.hc-h').click());
      const fwd = await flap(/\/gct\.html$/);
      t.check(fwd && fwd.dir === 'forward' && fwd.from === '/home.html' && fwd.played && fwd.done && fwd.ms <= 650, `a Home card: the strips turn over, top to bottom, in about 0.6 s (${JSON.stringify(fwd)})`);
      await p.goBack();
      const back = await flap(/\/home\.html$/);
      t.check(back && back.dir === 'back' && back.type === 'traverse' && back.played, `the back button: bottom to top (${JSON.stringify(back)})`);
      await p.evaluate(() => document.querySelector('.hc[data-hub="tsq"] a.hc-h').click());
      await flap(/\/tsq\.html$/);
      await p.evaluate(() => { location.href = 'tsq.html?x=1'; });
      const same = await flap(/\/tsq\.html\?x=1$/);
      t.check(same && same.dir === 'none', `the same board again: no flip (${JSON.stringify(same)})`);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.evaluate(() => { location.href = 'gct.html'; });
      const calm = await flap(/\/gct\.html$/);
      t.check(calm && calm.dir === 'fade', `Reduce Motion: a quick cross-fade, no strips (${JSON.stringify(calm)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // A computer: the rail of boards stays put; its link opens the board with the strips.
      const d = await h.open('gct.html', { desktop: true, settle: 500 });
      const vtn = await d.evaluate(() => getComputedStyle(document.querySelector('.sw-rail')).viewTransitionName);
      t.check(vtn === 'sw-rail', `the rail is its own part of the change, so it stays still (${vtn})`);
      const link = await d.evaluate(() => { const a = [...document.querySelectorAll('.sw-rail a[href]')].find((x) => /tsq\.html$/.test(x.getAttribute('href'))); if (a) a.click(); return !!a; });
      const rail = link ? await d.waitForURL(/\/tsq\.html$/, { timeout: 20000 }).then(() => d.waitForFunction(() => window.flapLast && window.flapLast.done, null, { timeout: 10000 })).then(() => d.evaluate(() => window.flapLast), () => d.evaluate(() => window.flapLast || null)) : null;
      t.check(rail && rail.dir === 'forward' && rail.played && rail.done, `a board from the rail: the strips (${JSON.stringify(rail)})`);
      t.check(!d.errors.length, `computer: no errors${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
    },
  },
  {
    // The service worker (docs/sw.js), run here with a fake cache and no signal.
    name: 'The installed app with no signal: Home if saved, else the board it was installed from; Penn from either address',
    async run(h, t) {
      const fs = require('fs'), path = require('path'), vm = require('vm');
      const src = fs.readFileSync(path.resolve(__dirname, '..', 'docs', 'sw.js'), 'utf8');
      const S = 'https://x.test/penn-board/';
      const open = async (saved, url) => {
        const store = new Map(saved.map((u) => [S + u, { body: u.startsWith('?') ? '(root)' : u }]));
        const bare = (u) => u.split('?')[0];
        const cache = {
          match: async (r, o = {}) => { const u = typeof r === 'string' ? r : r.url; if (store.has(u)) return store.get(u); if (o.ignoreSearch) for (const [k, v] of store) if (bare(k) === bare(u)) return v; return undefined; },
          put: async () => {}, keys: async () => [], delete: async () => true,
        };
        const on = {};
        const ctx = { self: { addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://x.test' }, registration: { scope: S } }, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetch: () => Promise.reject(new TypeError('Failed to fetch')), Response: { redirect: (u, status) => ({ redirect: u, status }) }, URL, setTimeout, Promise };
        vm.runInNewContext(src, ctx);
        let out;
        on.fetch({ request: { url: S + url, method: 'GET', mode: 'navigate' }, respondWith: (x) => { out = x; }, waitUntil: () => {} });
        try { const r = await out; return r.redirect ? `${r.status} to ${r.redirect.replace(S, '')}` : r.body; } catch { return 'no page'; }
      };
      const cases = [
        [['home.html', 'atl.html'], 'home.html?app=1&from=atl', 'home.html', 'Home saved: Home'],
        [['atl.html'], 'home.html?app=1&from=atl', '302 to atl.html', 'Home not saved yet: the board the app came from'],
        [['atl.html'], 'atl.html', 'atl.html', 'which then opens from its saved copy'],
        [['gct.html'], 'home.html?app=1&from=atl', 'no page', 'not another board'],
        [[], 'home.html?app=1&from=atl', 'no page', 'nothing saved: no page (as before)'],
        [['?app=1'], 'home.html?app=1&from=index', '302 to index.html', 'Penn installed before today: its board'],
        [['?app=1'], 'index.html', '(root)', 'index.html: the copy saved at the site’s own address'],
        [['index.html', '?app=1'], 'index.html', 'index.html', 'index.html: its own copy first'],
      ];
      for (const [saved, url, want, what] of cases) {
        const got = await open(saved, url);
        t.check(got === want, `${what}: ${url} with [${saved.join(', ')}] saved → ${got}`);
      }
    },
  },
  {
    // Owner, Dec 14 ("Mockups to decide", item 5: "Build as shown"): every
    // board on a map, crowds as numbers until you zoom in, a board tapped shows
    // its next departures with Open board and Save to Home; Near me lists the
    // nearest by straight-line distance; Stadiums lists today's games first.
    name: 'Map of the boards: by place, a board tapped, the filters, search, Near me',
    async run(h, t) {
      // Today's game in New York: an hour from now, or after 11 PM on since half
      // an hour ago (an hour on was tomorrow's: "Nothing on today", Dec 14, 11:20 PM).
      const nyDay = (ms) => new Date(ms).toLocaleDateString('en-US', { timeZone: 'America/New_York' });
      const soon = new Date(nyDay(Date.now() + 3600e3) === nyDay(Date.now()) ? Date.now() + 3600e3 : Date.now() - 1800e3).toISOString();
      const evs = { events: [{ venue: 'Barclays Center', kind: 'basketball', title: 'Brooklyn Nets vs. Boston Celtics', start: soon }], trains: {} };
      const p = await h.open('stg.html', { settle: 300, routes: [[/events\.json/, (r) => r.fulfill({ json: evs })], [/\/events(\?|$)/, (r) => r.fulfill({ json: { events: [] } })]] });
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('mapNear'); } catch {} });
      // "Change board" on a phone has the map, from this board.
      const link = await p.evaluate(() => { swOpenSheet('Change board'); const a = document.querySelector('#sw-sheet .sw-maplink'); const r = a && a.getAttribute('href'); swCloseSheet(); return r; });
      t.check(link === 'map.html?from=stg', `"Change board" links to the map, from St. George (${link})`);
      const base = p.url().replace(/[^/]*$/, '');
      await p.goto(base + 'map.html');
      await p.waitForFunction(() => document.querySelectorAll('.mp-chip, .mp-clu').length > 3, null, { timeout: 60000 });
      await p.waitForTimeout(1000);
      const onMap = () => p.evaluate(() => document.querySelectorAll('.mp-chip').length + [...document.querySelectorAll('.mp-clu')].reduce((s, c) => s + parseInt(c.textContent, 10), 0));
      const keys = () => p.evaluate(() => [...document.querySelectorAll('.mp-row')].map((r) => r.dataset.key).join());
      const top = await p.evaluate(() => {
        const g = (k) => SWITCH_GROUPS.find((x) => x.kind === k);
        return {
          chips: [...document.querySelectorAll('.mp-chips [data-f]')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
          want: `All ${SWITCH_HUBS.length} | Rail & bus ${g('rail').hubs.length} | Subway ${g('subway').hubs.length} | Stadiums ${g('venue').hubs.length + g('venue').also.length}`,
          all: SWITCH_HUBS.length, clusters: document.querySelectorAll('.mp-clu').length, hint: !document.getElementById('mp-hint').hidden && document.getElementById('mp-hint').textContent,
          rows: document.querySelectorAll('.mp-row').length, head: document.getElementById('mp-sh-t').textContent,
          back: `${document.getElementById('mp-back').getAttribute('href')} ${document.getElementById('mp-back').textContent}`,
          osm: /OpenStreetMap/.test((document.querySelector('.leaflet-control-attribution') || {}).textContent || ''),
          sheet: (() => { const r = document.getElementById('mp-sheet').getBoundingClientRect(); return Math.round(r.bottom) === innerHeight && r.top > innerHeight * 0.4; })(),
        };
      });
      t.check(top.chips === top.want, `the filters, with their counts (${top.chips})`);
      t.check(await onMap() === top.all && top.clusters > 0 && top.hint === 'Tap a number to zoom in', `every board on the map, crowds as numbers (${await onMap()} of ${top.all}, ${top.clusters} numbers; hint: ${top.hint})`);
      t.check(top.rows === top.all && top.head === 'All boards' && top.sheet, `the list in a sheet over the bottom of the map (${top.rows} rows, "${top.head}")`);
      t.check(top.back === 'home.html ‹ Home' && top.osm, `back to Home; OpenStreetMap credited (${top.back})`);
      // A number tapped: zoomed in to its boards.
      const before = await p.evaluate(() => document.querySelectorAll('.mp-chip').length);
      await p.evaluate(() => [...document.querySelectorAll('.mp-clu')].sort((a, b) => parseInt(b.textContent, 10) - parseInt(a.textContent, 10))[0].click());
      await p.waitForTimeout(1500);
      const after = await p.evaluate(() => document.querySelectorAll('.mp-chip').length);
      t.check(after > before && await onMap() === top.all, `a number tapped zooms in: more boards as their own chips (${before} → ${after})`);
      // A board on the map tapped: its card.
      const k1 = await p.evaluate(() => { const c = document.querySelector('.mp-chip'); c.click(); return c.dataset.key; });
      await p.waitForTimeout(600);
      t.check(await p.evaluate((k) => !!document.querySelector('.mp-card') && !!document.querySelector(`.mp-chip.sel[data-key="${k}"]`) && document.getElementById('mp-sh-t').textContent === swName(swHub(k)), k1), `a chip tapped: its card, the chip marked (${k1})`);
      await p.tap('[data-close]'); await p.waitForTimeout(400);
      // Grand Central from the list: its next departures, Open board, Save to Home.
      await p.tap('.mp-row[data-key="gct"]');
      await p.waitForFunction(() => document.querySelector('.mp-card .hc-dep, .mp-card .hc-line'), null, { timeout: 60000 }).catch(() => {});
      const card = await p.evaluate(() => { const s = document.querySelector('[data-map-star]'); return { name: document.getElementById('mp-sh-t').textContent, focus: document.activeElement && document.activeElement.id, open: document.querySelector('.mp-card .mp-btn.pri').getAttribute('href'), star: `${s.getAttribute('aria-pressed')} ${s.textContent}`, live: !!document.querySelector('.mp-card .hc-dep'), sel: !!document.querySelector('.mp-chip.sel[data-key="gct"]'), fine: /may not be real-time/.test(document.querySelector('.mp-fine').textContent) }; });
      t.check(card.name === 'Grand Central' && card.focus === 'mp-sh-t' && card.open === 'gct.html' && card.sel && card.live && card.fine, `Grand Central from the list: its card, live, with Open board (${JSON.stringify(card)})`);
      const favs = () => p.evaluate(() => swFavs().join());
      t.check(card.star === 'true ★ On Home', `it's on Home already: "★ On Home" (${card.star})`);
      await p.tap('[data-map-star]'); await p.waitForTimeout(200);
      t.check(await favs() === 'nyp,tsq' && await p.evaluate(() => document.querySelector('[data-map-star]').textContent === '☆ Save to Home'), `tapped: off Home (${await favs()})`);
      await p.tap('[data-map-star]'); await p.waitForTimeout(200);
      t.check(await favs() === 'nyp,tsq,gct', `tapped again: on Home, last (${await favs()})`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => !document.querySelector('.mp-card') && !!document.activeElement && document.activeElement.dataset.key === 'gct'), 'Escape: back to the list, at Grand Central');
      // The filters.
      await p.tap('[data-f="subway"]'); await p.waitForTimeout(700);
      const sub = await p.evaluate(() => ({ n: SWITCH_GROUPS.find((x) => x.kind === 'subway').hubs.length, rows: document.querySelectorAll('.mp-row').length, head: document.getElementById('mp-sh-t').textContent, on: document.querySelector('[data-f="subway"]').getAttribute('aria-pressed') }));
      t.check(sub.rows === sub.n && await onMap() === sub.n && sub.head === 'Subway stations' && sub.on === 'true', `Subway: the ${sub.n} subway boards, on the map and listed (${sub.rows}, "${sub.head}")`);
      await p.tap('[data-f="venue"]'); await p.waitForTimeout(700);
      const ven = await p.evaluate(() => ({ head: document.querySelector('.mp-sh-h').innerText.replace(/\s+/g, ' '), first: document.querySelector('.mp-row').innerText.replace(/\s+/g, ' '), key: document.querySelector('.mp-row').dataset.key, star: !!document.querySelector('.mp-chip[data-key="atl-venue"] .mp-ev'), msg: !!document.querySelector('.mp-row[data-key="nyp-venue"]') }));
      t.check(ven.head === 'Today at the venues 1 with something on' && ven.key === 'atl-venue' && /^ATL Barclays Center Brooklyn Nets vs\. Boston Celtics · Atlantic Terminal board (\d|On now)/.test(ven.first) && ven.star && ven.msg, `Stadiums: today's game first, starred on the map, Madison Square Garden listed (${JSON.stringify(ven)})`);
      // Search: every board, best first.
      await p.tap('#mp-q'); await p.keyboard.type('34'); await p.waitForTimeout(700);
      t.check(await keys() === 'hsq,nyp,jav' && await p.evaluate(() => document.querySelector('[data-f="all"]').getAttribute('aria-pressed') === 'true') && await onMap() === 3, `"34": Herald Sq, Penn, Hudson Yards, from every board (${await keys()})`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(500);
      t.check(await p.evaluate(() => document.getElementById('mp-sh-t').textContent === '34 St–Herald Sq'), '↵ opens the first one’s card');
      await p.keyboard.press('Escape');
      await p.fill('#mp-q', ''); await p.waitForTimeout(500);
      // Near me (a spot on W 28 St): the nearest boards, by straight-line distance.
      await p.context().grantPermissions(['geolocation']);
      await p.context().setGeolocation({ latitude: 40.7465, longitude: -73.9941 });
      await p.tap('#mp-loc');
      await p.waitForFunction(() => document.getElementById('mp-sh-t').textContent === 'Near you', null, { timeout: 15000 }).catch(() => {});
      const near = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.mp-row')].slice(0, 3).map((r) => `${r.dataset.key} ${r.querySelector('.mp-ds').textContent}`).join(', '), you: !!document.querySelector('.mp-you, .mp-clu.mine'), on: document.getElementById('mp-loc').getAttribute('aria-pressed'), kept: localStorage.getItem('mapNear') }));
      t.check(near.rows === 'st23 0.3 mi, nyp 0.3 mi, hsq 0.4 mi' && near.you && near.on === 'true' && near.kept === '1', `Near me: 23 St, Penn, Herald Sq nearest, you on the map (${JSON.stringify(near)})`);
      await p.reload(); await p.waitForTimeout(3000);
      t.check(await p.evaluate(() => document.getElementById('mp-loc').getAttribute('aria-pressed') === 'true' && document.getElementById('mp-sh-t').textContent === 'Near you'), 'next time: Near me on again by itself (the browser still allows it)');
      await p.tap('#mp-loc'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => document.getElementById('mp-loc').getAttribute('aria-pressed') === 'false' && !document.querySelector('.mp-you') && localStorage.getItem('mapNear') === ''), 'tapped again: off');
      // From a board (the rail's link) and from Find a board (?q=).
      await p.goto(base + 'map.html?from=hsq&q=34'); await p.waitForTimeout(2500);
      const fr = await p.evaluate(() => ({ back: `${document.getElementById('mp-back').getAttribute('href')} ${document.getElementById('mp-back').textContent}`, q: document.getElementById('mp-q').value, rows: document.querySelectorAll('.mp-row').length, here: !!document.querySelector('.mp-chip.here[data-key="hsq"]') }));
      t.check(fr.back === 'hsq.html ‹ Herald Sq' && fr.q === '34' && fr.rows === 3 && fr.here, `from Herald Sq with "34": back to Herald Sq, the search kept, Herald Sq marked (${JSON.stringify(fr)})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // A computer: the list on the left, the map beside it; from the rail.
      const d = await h.open('hsq.html', { desktop: true, settle: 300 });
      await d.click('#sw-rail .sw-rail-foot a[href^="map.html"]');
      await d.waitForFunction(() => document.querySelectorAll('.mp-chip, .mp-clu').length > 3, null, { timeout: 60000 });
      await d.waitForTimeout(800);
      const dl = await d.evaluate(() => { const s = document.getElementById('mp-sheet').getBoundingClientRect(), m = document.getElementById('mp-map').getBoundingClientRect(); return { url: location.search, sheet: [Math.round(s.left), Math.round(s.width)], map: Math.round(m.left), zoom: !!document.querySelector('.leaflet-control-zoom'), here: !!document.querySelector('.mp-chip.here[data-key="hsq"]'), grab: getComputedStyle(document.getElementById('mp-grab')).display }; });
      t.check(dl.url === '?from=hsq' && dl.sheet[0] === 0 && dl.sheet[1] === 416 && dl.map === 416 && dl.zoom && dl.here && dl.grab === 'none', `computer: the list on the left, the map beside it, Herald Sq marked (${JSON.stringify(dl)})`);
      t.check(!d.errors.length, `computer: no errors${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
    },
  },
  {
    name: 'Map of the boards: nothing drawn before the map has its first view (games and Near me first), a search with no boards or one',
    async run(h, t) {
      // Live, the first view waits for a frame; on a busy phone today's games or
      // Near me's location can come in first, and drawing then threw "Set map
      // center and zoom first". Frames held back here so they always come first.
      const evs = { events: [{ venue: 'Barclays Center', kind: 'basketball', title: 'Brooklyn Nets vs. Boston Celtics', start: new Date(Date.now() + 3600e3).toISOString() }], trains: {} };
      const p = await h.open('stg.html', { settle: 300, routes: [[/events\.json/, (r) => r.fulfill({ json: evs })], [/\/events(\?|$)/, (r) => r.fulfill({ json: { events: [] } })]] });
      const base = p.url().replace(/[^/]*$/, '');
      await p.context().grantPermissions(['geolocation']);
      await p.context().setGeolocation({ latitude: 40.7465, longitude: -73.9941 });
      await p.evaluate(() => { try { localStorage.setItem('mapNear', '1'); } catch {} });
      await p.context().addInitScript(() => {
        if (!/map\.html/.test(location.pathname)) return;
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb) => setTimeout(() => raf(cb), 1500);
      });
      const look = () => p.evaluate(() => {
        const m = document.getElementById('mp-map').getBoundingClientRect();
        const you = document.querySelector('.mp-you');
        const r = you && you.getBoundingClientRect();
        return {
          pins: document.querySelectorAll('.mp-chip, .mp-clu').length,
          tiles: document.querySelectorAll('img.leaflet-tile').length,
          rows: document.querySelectorAll('.mp-row').length,
          z: Math.max(0, ...[...document.querySelectorAll('img.leaflet-tile')].map((i) => +((/\/(\d+)\/\d+\/\d+\.png/.exec(i.src) || [])[1] || 0))),
          youIn: !!(r && r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom),
        };
      });
      p.errors.length = 0;
      await p.goto(base + 'map.html');
      await p.waitForTimeout(4500);
      let s = await look();
      t.check(!p.errors.length, `games and Near me in before the first view: no errors${p.errors.length ? ` (${p.errors[0]})` : ''}`);
      t.check(s.pins > 0 && s.tiles > 0 && s.youIn, `then the boards drawn, around where you are (${JSON.stringify(s)})`);
      p.errors.length = 0;
      await p.goto(base + 'map.html?q=zzzz');
      await p.waitForTimeout(3500);
      s = await look();
      t.check(!p.errors.length && s.tiles > 0 && s.rows === 0, `a search with no boards: the map still has a view, no errors (${JSON.stringify(s)}${p.errors.length ? `, ${p.errors[0]}` : ''})`);
      p.errors.length = 0;
      await p.goto(base + 'map.html?q=Parkchester');
      await p.waitForTimeout(3500);
      s = await look();
      t.check(!p.errors.length && s.tiles > 0 && s.rows === 1 && s.pins >= 1 && s.z >= 14, `a search with one board: shown at street level, no errors (${JSON.stringify(s)}${p.errors.length ? `, ${p.errors[0]}` : ''})`);
      await p.close2();
    },
  },
  {
    // Dec 22 (owner: "It's very confusing this is listed as 2 boards i think it
    // would make more sense to merge them and when there is an event board
    // Raymond plaza should be changed to prudential center"): one board.
    name: 'Newark Penn and Prudential Center: one board; Prudential Center in the heading on a day with something on; pru.html and saved stars go to it',
    async run(h, t) {
      const nyDay = (ms) => new Date(ms).toLocaleDateString('en-US', { timeZone: 'America/New_York' });
      const soon = new Date(nyDay(Date.now() + 3600e3) === nyDay(Date.now()) ? Date.now() + 3600e3 : Date.now() - 1800e3).toISOString();
      const later = new Date(Date.now() + 5 * 86400e3).toISOString();
      const withEv = { events: [{ venue: 'Prudential Center', kind: 'concert', title: 'Jonas Brothers', start: soon }], trains: {} };
      const noEv = { events: [{ venue: 'Prudential Center', kind: 'hockey', title: 'New Jersey Devils vs. Boston Bruins', start: later }], trains: {} };
      const ev = (d) => [[/events\.json/, (r) => r.fulfill({ json: d })], [/\/events(\?|$)/, (r) => r.fulfill({ json: { events: [] } })]];
      const look = (p) => p.evaluate(() => ({ kicker: document.querySelector('.mast-kicker').textContent, name: document.querySelector('h1').textContent, sched: (document.querySelector('#venue-sched .vs-h') || {}).textContent || '', rows: document.querySelectorAll('#venue-sched .vs-list li').length, pru: !!(window.HUBS || {}).pru, alias: HUB.venueAlias }));
      const p = await h.open('np.html', { settle: 2500, routes: ev(withEv) });
      await p.waitForFunction(() => document.querySelector('#venue-sched .vs-h'), null, { timeout: 20000 }).catch(() => {});
      const a = await look(p);
      t.check(a.kicker === 'New Jersey · Prudential Center' && /^New Jersey · Prudential CenterNewark Penn Station/.test(a.name) && a.sched === 'Coming up at Prudential Center' && a.rows === 1 && !a.pru && a.alias === 'Prudential Center',
        `an event today: "Prudential Center" over the name, its schedule here; no separate board (${JSON.stringify(a)})`);
      const banner = await p.evaluate(() => (document.getElementById('events-note') || {}).textContent || '');
      t.check(/Jonas Brothers/.test(banner) && /Expect crowds at Newark Penn Station/.test(banner), `the crowd note on this board (${banner.slice(0, 160)})`);
      // Stadiums lists it under the venue's name; a saved Prudential Center star is Newark Penn's.
      const lists = await p.evaluate(() => {
        try { localStorage.setItem('myBoards', JSON.stringify(['pru', 'nyp', 'np'])); } catch {}
        const g = SWITCH_GROUPS.find((x) => x.kind === 'venue');
        return { favs: swFavs().join(), venue: swAll(g).filter((v) => v.alias === 'Prudential Center').map((v) => v.h.id).join(), hub: swHub('pru') && swHub('pru').id, inAll: SWITCH_HUBS.filter((x) => /Newark Penn/.test(x.name)).map((x) => x.id).join() };
      });
      t.check(lists.favs === 'np,nyp' && lists.venue === 'np' && lists.hub === 'np' && lists.inAll === 'np', `Stadiums: Prudential Center, Newark Penn's board; the old star is Newark Penn's, once (${JSON.stringify(lists)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // No event today: Raymond Plaza; the schedule still lists what's coming.
      const q = await h.open('np.html', { settle: 2500, routes: ev(noEv) });
      await q.waitForFunction(() => document.querySelector('#venue-sched .vs-h'), null, { timeout: 20000 }).catch(() => {});
      const b = await look(q);
      t.check(b.kicker === 'New Jersey · Raymond Plaza' && b.rows === 1, `nothing today: "Raymond Plaza"; the Devils' game coming up listed (${JSON.stringify(b)})`);
      // The old address (saved links, installed apps): Newark Penn's board.
      const base = q.url().replace(/[^/]*$/, '');
      await q.goto(base + 'pru.html?x=1');
      await q.waitForFunction(() => /np\.html/.test(location.pathname), null, { timeout: 15000 }).catch(() => {});
      t.check(await q.evaluate(() => location.pathname.endsWith('/np.html') && location.search === '?x=1'), `pru.html goes to np.html (${await q.evaluate(() => location.href)})`);
      // An app installed from the old board opens Home with Newark Penn on it.
      await q.evaluate(() => { try { localStorage.setItem('myBoards', JSON.stringify(['nyp'])); localStorage.removeItem('homeFrom:np'); } catch {} });
      await q.goto(base + 'home.html?app=1&from=pru'); await q.waitForTimeout(1500);
      t.check(await q.evaluate(() => swFavs().join() === 'np,nyp'), `Home from the old app: Newark Penn added (${await q.evaluate(() => swFavs().join())})`);
      t.check(!q.errors.length, `no errors${q.errors.length ? `: ${q.errors[0]}` : ''}`);
      await q.close2();
    },
  },
  {
    // Dec 22 ("Searching the map by address"): the map's search finds a New
    // York City address too (NYC GeoSearch, faked: tests/geosearch-fake.js);
    // picked, the boards nearest it and a pin, as Near me.
    name: 'Map of the boards: an address in the search (NYC GeoSearch), the boards nearest it, cleared again; GeoSearch down',
    async run(h, t) {
      const asked = [];
      const p = await h.open('stg.html', { settle: 300, routes: [geoRoute(asked)] });
      await p.evaluate(() => { try { localStorage.removeItem('mapNear'); } catch {} });
      const base = p.url().replace(/[^/]*$/, '');
      await p.goto(base + 'map.html');
      await p.waitForFunction(() => document.querySelectorAll('.mp-chip, .mp-clu').length > 3, null, { timeout: 60000 });
      await p.tap('#mp-q'); await p.keyboard.type('350 5 av');
      await p.waitForFunction(() => document.querySelector('.mp-addr'), null, { timeout: 15000 }).catch(() => {});
      const found = await p.evaluate(() => ({ addr: [...document.querySelectorAll('.mp-addr')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()), head: (document.querySelector('.mp-geo-h') || {}).innerText, none: !!document.querySelector('.mp-none'), live: document.getElementById('mp-live').textContent }));
      t.check(found.addr.length === 1 && /^350 5 Avenue Manhattan · nearest board .+, \d\.\d mi ›$/.test(found.addr[0]) && /Addresses and places/.test(found.head || '') && found.none && /1 address$/.test(found.live) && asked.some((x) => /^350 5/.test(x)),
        `"350 5 av": no board, the address found, with the board nearest it (${JSON.stringify(found)})`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(800);
      const near = await p.evaluate(() => {
        const ll = [40.748441, -73.985664], R = 3958.8, r = Math.PI / 180;
        const mi = (b) => { const dLa = (b[0] - ll[0]) * r, dLo = (b[1] - ll[1]) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(ll[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
        const want = [...SWITCH_HUBS].sort((a, b) => mi(a.ll) - mi(b.ll)).slice(0, 3).map((x) => x.id).join();
        return { head: document.getElementById('mp-sh-t').textContent, rows: [...document.querySelectorAll('.mp-row[data-key]')].slice(0, 3).map((x) => x.dataset.key).join(), want, ds: (document.querySelector('.mp-row[data-key] .mp-ds') || {}).textContent, pin: !!document.querySelector('.mp-place'), q: document.getElementById('mp-q').value, clear: (document.querySelector('[data-unplace]') || {}).textContent, loc: document.getElementById('mp-loc').getAttribute('aria-pressed') };
      });
      t.check(near.head === 'Nearest to 350 5 Avenue' && near.rows === near.want && /^\d\.\d mi$/.test(near.ds || '') && near.pin && near.q === '' && near.clear === '× Clear 350 5 Avenue' && near.loc === 'false',
        `↵: the boards nearest it by straight-line distance, a pin on the map (${JSON.stringify(near)})`);
      // A board tapped: how far from the address.
      await p.tap('.mp-row[data-key]'); await p.waitForTimeout(500);
      t.check(await p.evaluate(() => / mi from 350 5 Avenue$/.test(document.querySelector('.mp-card-h small').textContent)), 'its card: how far from the address');
      await p.tap('[data-close]'); await p.waitForTimeout(300);
      await p.tap('[data-unplace]'); await p.waitForTimeout(500);
      t.check(await p.evaluate(() => document.getElementById('mp-sh-t').textContent === 'All boards' && !document.querySelector('.mp-place') && !document.querySelector('[data-unplace]')), 'cleared: every board again, no pin');
      // GeoSearch down: said, the boards still searched.
      await p.fill('#mp-q', 'fail st'); await p.waitForTimeout(1500);
      t.check(await p.evaluate(() => /Addresses can’t be looked up right now/.test(document.getElementById('mp-sh').textContent) && !document.querySelector('.mp-addr')), 'GeoSearch down: said so');
      // Two letters: nothing asked.
      const n = asked.length;
      await p.fill('#mp-q', 'L'); await p.waitForTimeout(800);
      t.check(asked.length === n, 'a line ("L"): GeoSearch not asked');
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // On a computer (owner, Dec 14: "Build as shown"): the boards in a rail on
    // the left, your boards with their next departure or alert, every board in
    // three groups that fold open in place; Find a board (⌘K); the ▾ menu gone.
    name: 'Computer: the rail of boards, and Find a board (Ctrl K)',
    async run(h, t) {
      const d = await h.open('hsq.html', { desktop: true, settle: 1500 });
      await d.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('railOff'); } catch {} });
      await d.reload(); await d.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 }); await d.waitForTimeout(1500);
      const r = await d.evaluate(() => {
        const rail = document.getElementById('sw-rail'), rr = rail.getBoundingClientRect(), dd = document.querySelector('.hub-dd'), mh = document.querySelector('.mast-home');
        return { left: rr.left, w: Math.round(rr.width), pad: parseFloat(getComputedStyle(document.body).paddingLeft), dd: !dd || !dd.getClientRects().length, mh: !mh || !mh.getClientRects().length, menu: !!document.getElementById('hub-menu'),
          here: (rail.querySelector('.sw-rail-here .sw-rb[aria-current="page"]') || {}).dataset?.hub, mine: [...rail.querySelectorAll('.sw-rail-scroll > .sw-rail-mine > li')].map((x) => x.dataset.hub).join(), groups: [...rail.querySelectorAll('details.sw-rail-grp')].map((x) => x.dataset.grp).sort().join() };
      });
      t.check(r.left === 0 && r.w > 250 && r.pad >= r.w - 2 && r.dd && r.mh && !r.menu, `the rail on the left, the board beside it; no ▾ menu (${JSON.stringify(r)})`);
      t.check(r.here === 'hsq' && r.mine === 'nyp,gct,tsq' && r.groups === 'rail,subway,venue', `This board (not starred), your boards, and the three groups (${JSON.stringify(r)})`);
      await d.waitForFunction(() => ['nyp', 'gct', 'tsq'].every((id) => /\d/.test((document.querySelector(`#sw-rail [data-sub="${id}"]`) || {}).textContent || '')), null, { timeout: 90000 }).catch(() => {});
      const lines = await d.evaluate(() => ['nyp', 'gct', 'tsq', 'hsq'].map((id) => `${id}: ${(document.querySelector(`#sw-rail [data-sub="${id}"]`) || {}).textContent}`));
      // (A train due this minute reads "now": live too.)
      t.check(lines.every((x) => /\d|\bnow\b/.test(x)), `each board's next departure or train, live (${lines.join(' | ')})`);
      await d.click('#sw-rail details[data-grp="subway"] summary'); await d.waitForTimeout(200);
      const sub = await d.evaluate(() => { const g = document.querySelector('#sw-rail details[data-grp="subway"]'); return { open: g.open, n: g.querySelectorAll('.sw-rb').length, count: +g.querySelector('em').textContent, kept: localStorage.getItem('railGroup:subway') }; });
      t.check(sub.open && sub.n === sub.count && sub.n >= 20 && sub.kept === '1', `Subway stations folds open in place, every one listed (${JSON.stringify(sub)})`);
      await d.click('#sw-rail details[data-grp="subway"] summary'); await d.waitForTimeout(100);
      // Edit: ↑ ↓ ×.
      const order = () => d.evaluate(() => JSON.parse(localStorage.getItem('myBoards') || 'null'));
      await d.click('#sw-rail [data-rail-edit]'); await d.waitForTimeout(200);
      await d.click('#sw-rail li[data-hub="nyp"] [data-rail-move="1"]'); await d.waitForTimeout(200);
      t.check(String(await order()) === 'gct,nyp,tsq', `Edit: ↓ moves Penn down (${await order()})`);
      await d.click('#sw-rail li[data-hub="tsq"] .sw-rb-x'); await d.waitForTimeout(200);
      t.check(String(await order()) === 'gct,nyp', 'and × takes Times Sq off');
      await d.click('#sw-rail [data-rail-edit]'); await d.waitForTimeout(200);
      await d.click('#sw-rail .sw-rail-here .sw-star'); await d.waitForTimeout(300);
      t.check(String(await order()) === 'gct,nyp,hsq' && await d.evaluate(() => !document.querySelector('#sw-rail .sw-rail-here') && !!document.querySelector('#sw-rail .sw-rail-mine li[data-hub="hsq"] .sw-rb.on')), 'starring This board moves it into your boards');
      // Folding away, kept after a reload.
      await d.click('#sw-rail [data-rail-fold]'); await d.waitForTimeout(300);
      const slim = await d.evaluate(() => ({ off: document.body.classList.contains('sw-rail-off'), w: Math.round(document.getElementById('sw-rail').getBoundingClientRect().width), tiles: [...document.querySelectorAll('#sw-rail .sw-rail-tiles a')].map((a) => (a.getAttribute('href'))).join() }));
      t.check(slim.off && slim.w < 90 && slim.tiles === 'gct.html,index.html,hsq.html', `« folds it to a strip: Home, Find and your boards' tiles (${JSON.stringify(slim)})`);
      await d.reload(); await d.waitForTimeout(1500);
      t.check(await d.evaluate(() => document.body.classList.contains('sw-rail-off')), 'kept folded after a reload');
      await d.click('#sw-rail [data-rail-fold]'); await d.waitForTimeout(300);
      t.check(await d.evaluate(() => !document.body.classList.contains('sw-rail-off') && localStorage.getItem('railOff') === ''), '» shows it again');
      // Find a board.
      await d.keyboard.press('Control+k'); await d.waitForTimeout(300);
      const f0 = await d.evaluate(() => ({ open: !document.getElementById('sw-pal').hidden, focus: document.activeElement && document.activeElement.classList.contains('sw-pal-q'), mine: [...document.querySelectorAll('#sw-pal .sw-pr[data-hub]')].map((x) => x.dataset.hub).join() }));
      t.check(f0.open && f0.focus && f0.mine === 'gct,nyp,hsq', `Ctrl K opens Find a board, your boards first (${JSON.stringify(f0)})`);
      await d.keyboard.type('34'); await d.waitForTimeout(300);
      const f1 = await d.evaluate(() => ({ res: [...document.querySelectorAll('#sw-pal .sw-pr[data-hub]')].map((x) => x.dataset.hub), on: (document.querySelector('#sw-pal .sw-pr.on') || {}).dataset?.hub, map: (document.querySelector('#sw-pal .sw-pr-map a') || {}).getAttribute?.('href'), beside: (document.querySelector('#sw-pal .sw-pr[data-hub="nyp"] .sw-pr-beside') || {}).getAttribute?.('href') }));
      t.check(f1.res.slice(0, 3).join() === 'hsq,nyp,jav' && f1.on === 'hsq', `"34": Herald Sq first, then Penn (34 St–Penn Station) and Javits (${JSON.stringify(f1)})`);
      t.check(f1.map === 'map.html?q=34' && f1.beside === 'split.html?from=hsq&with=nyp', `"Show 34 on the map", and Beside Herald Sq (${JSON.stringify(f1)})`);
      await d.click('#sw-pal .sw-pr[data-hub="jav"] .sw-star'); await d.waitForTimeout(300);
      t.check(String(await order()) === 'gct,nyp,hsq,jav', 'its ☆ stars Javits');
      await d.keyboard.press('Escape'); await d.waitForTimeout(200);
      t.check(await d.evaluate(() => document.getElementById('sw-pal').hidden), 'Escape closes it');
      // ↓ then Alt ↵: Penn beside this board.
      await d.keyboard.press('Control+k'); await d.keyboard.type('34'); await d.waitForTimeout(200);
      await d.keyboard.press('ArrowDown'); await d.waitForTimeout(100);
      t.check(await d.evaluate(() => document.querySelector('#sw-pal .sw-pr.on').dataset.hub === 'nyp'), '↓ chooses the next one');
      t.check(!d.errors.length, `no errors${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await Promise.all([d.waitForNavigation(), d.keyboard.press('Alt+Enter')]); await d.waitForTimeout(1500);
      const sp = await d.evaluate(() => ({ url: location.pathname.split('/').pop() + location.search, panes: [...document.querySelectorAll('#panes .pane')].map((x) => x.dataset.hub).join() }));
      t.check(sp.url === 'split.html?from=hsq&with=nyp' && sp.panes === 'hsq,nyp', `Alt ↵: side by side, Herald Sq and Penn (${JSON.stringify(sp)})`);
      await d.goto(d.url().replace(/split\.html.*$/, 'split.html?from=hsq&n=3')); await d.waitForTimeout(1500);
      t.check(await d.evaluate(() => document.querySelectorAll('#panes .pane').length === 3 && document.body.classList.contains('four')), 'side by side with three boards (the rail’s 3)');
      await d.evaluate(() => { try { localStorage.removeItem('myBoards'); localStorage.removeItem('splitCount'); localStorage.removeItem('splitPair'); localStorage.removeItem('railGroup:subway'); } catch {} });
      await d.close2();
      // A 1366 px laptop: no room for the whole rail beside a board's columns.
      // It starts folded; opened, it lies over the board, which keeps its
      // columns; Escape, or a click on the board, folds it back.
      const n = await h.open('index.html', { viewport: { width: 1366, height: 800 }, settle: 1500 });
      const geo = () => n.evaluate(() => ({ off: document.body.classList.contains('sw-rail-off'), over: document.body.classList.contains('sw-rail-over'), w: Math.round(document.getElementById('sw-rail').getBoundingClientRect().width),
        left: Math.round(document.querySelector('.layout').getBoundingClientRect().left), cols: getComputedStyle(document.querySelector('.cols')).display !== 'none', kept: localStorage.getItem('railOff'), focus: document.activeElement && document.activeElement.matches('[data-rail-fold]') }));
      const n0 = await geo();
      t.check(n0.off && !n0.over && n0.w < 80 && n0.cols, `1366 px: the rail starts folded, the board keeps its columns (${JSON.stringify(n0)})`);
      await n.click('#sw-rail [data-rail-fold]'); await n.waitForTimeout(300);
      const n1 = await geo();
      t.check(!n1.off && n1.over && n1.w > 250 && n1.left === n0.left && n1.cols && n1.focus && n1.kept === null, `» opens it over the board: the board doesn’t move or stack, nothing kept (${JSON.stringify(n1)})`);
      t.check(await n.evaluate(() => document.querySelectorAll('#sw-rail .sw-rail-mine .sw-rb').length >= 3 && !!document.querySelector('#sw-rail .sw-maplink, #sw-rail a[href^="map.html"]')), 'opened: your boards and the map');
      await n.keyboard.press('Escape'); await n.waitForTimeout(300);
      const n2 = await geo();
      t.check(n2.off && !n2.over && n2.focus, `Escape folds it back, to » (${JSON.stringify(n2)})`);
      await n.click('#sw-rail [data-rail-fold]'); await n.waitForTimeout(300);
      await n.mouse.click(1000, 120); await n.waitForTimeout(300);
      const n3 = await geo();
      t.check(n3.off && !n3.over && n3.kept === null, `a click on the board folds it back (${JSON.stringify(n3)})`);
      t.check(!n.errors.length, `no errors at 1366 px${n.errors.length ? `: ${n.errors[0]}` : ''}`);
      await n.close2();
    },
  },
  {
    // Owner, Dec 14: "do all of the ready to build tasks" (the plan's item
    // 17, About and data sources) and "transition to the new logo": one page
    // for every board, linked from each footer, the foot of "Change board"
    // (with the app's name and mark) and the computer's board menu.
    name: 'About and data sources: one page, linked from every board',
    async run(h, t) {
      const fs = require('fs');
      const path = require('path');
      const vm = require('vm');
      const DOCS = path.resolve(__dirname, '..', 'docs');
      const ctx = { window: {} };
      vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'hub.js'), 'utf8'), ctx);
      const pages = Object.values(ctx.window.HUBS).map((x) => x.page);
      const missing = pages.filter((pg) => !/<footer class="foot">[\s\S]*<a href="about\.html">[\s\S]*<\/footer>/.test(fs.readFileSync(path.join(DOCS, pg), 'utf8')));
      t.check(pages.length >= 42 && !missing.length, `every board's footer links the About page (${pages.length} boards${missing.length ? `; not: ${missing.join(', ')}` : ''})`);
      const p = await h.open('stg.html', { settle: 800 });
      await p.tap('.mast h1 .hub-dd'); await p.waitForTimeout(300);
      const sheet = await p.evaluate(() => { const a = document.querySelector('#sw-sheet .sw-list a.sw-about'); return a && { href: a.getAttribute('href'), text: a.textContent, mark: !!a.querySelector('svg.app-mark'), last: a === document.querySelector('#sw-sheet .sw-list').lastElementChild }; });
      t.check(!!sheet && sheet.href === 'about.html' && /Departures NYC/.test(sheet.text) && /About and data sources/.test(sheet.text) && sheet.mark && sheet.last, `the "Change board" sheet ends with the app's name, its mark and About (${JSON.stringify(sheet)})`);
      await p.tap('#sw-sheet .sw-done'); await p.waitForTimeout(200);
      await Promise.all([p.waitForNavigation(), p.tap('.foot-about a')]);
      await p.waitForTimeout(500);
      const about = await p.evaluate(() => ({
        h1: (document.querySelector('h1') || {}).textContent,
        logo: !!document.querySelector('.brand svg path[fill-rule="evenodd"]'),
        rows: [...document.querySelectorAll('tbody th')].map((x) => x.textContent),
        text: document.body.innerText,
        back: (document.getElementById('back') || {}).href,
        wide: document.documentElement.scrollWidth <= innerWidth + 1,
      }));
      const ops = ['MTA subway', 'LIRR and Metro-North', 'MTA buses', 'NJ Transit', 'PATH', 'Amtrak', 'NYC Ferry', 'NY Waterway', 'Staten Island Ferry'];
      t.check(about.h1 === 'About and data sources' && about.logo, 'the About page: its heading and the D-arrow');
      t.check(ops.every((o) => about.rows.includes(o)), `a source for every operator on the boards (${about.rows.join(', ')})`);
      t.check(/may not be real-time data/.test(about.text) && /Confirm on the station screens/.test(about.text) && /not affiliated with or licensed by/.test(about.text), 'the disclaimer: may not be real-time, confirm on the screens, not affiliated');
      t.check(/No accounts, no ads and no analytics/.test(about.text) && /Turning notifications off deletes them/.test(about.text), 'privacy: no accounts, and notifications deleted when turned off');
      // (Route me, step 2: addresses in Where to, found by NYC GeoSearch.)
      t.check(about.rows.includes('Addresses') && /NYC GeoSearch, from the NYC Department of City Planning/.test(about.text) && /What you type in Where to, and in the map of the boards’ search, is also sent from your browser to NYC GeoSearch/.test(about.text), 'addresses: NYC GeoSearch named as the source, and what\'s sent to it');
      t.check(/OpenStreetMap/.test(about.text) && /Jason Gibbs/.test(about.text) && /Moynihan Train Hall/.test(about.text), 'credits: OpenStreetMap, Moynihan Train Hall’s map, Jason Gibbs’s guides');
      t.check(/\/stg\.html$/.test(about.back || ''), `"Back to the boards" goes back to St. George (${about.back})`);
      t.check(about.wide, 'no sideways scrolling on a phone');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      const d = await h.open('gct.html', { desktop: true, settle: 800 });
      const menu = await d.evaluate(() => { const a = document.querySelector('#sw-rail a.sw-rail-about'); const r = a && a.getBoundingClientRect(); return a && { href: a.getAttribute('href'), text: a.textContent, shown: r.width > 0 && r.bottom <= innerHeight, last: a === [...document.querySelectorAll('#sw-rail a')].pop() }; });
      t.check(!!menu && menu.href === 'about.html' && /About and data sources/.test(menu.text) && menu.shown && menu.last, `on a computer, the rail of boards ends with About (${JSON.stringify(menu)})`);
      t.check(!d.errors.length, `no errors on a computer${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
    },
  },
  {
    // The plan's item 6 (owner, Dec 4: "I like all 10 ideas"; built Dec 14:
    // "do all of the ready to build tasks"): pin a line and direction on a
    // board; its next times stay at the top, whichever tab is open, kept on
    // this device until unpinned.
    name: 'My usual trip: pin a line, kept at the top until unpinned',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 6000 });
      await p.evaluate(() => { try { localStorage.removeItem('usualTrip'); } catch {} });
      t.check(await p.evaluate(() => { const b = document.getElementById('trip-btn'); return !!b && !!b.offsetParent && document.getElementById('usual-trip').hidden; }), '"My usual trip" beside "To the airport", and no card until a pin');
      await p.tap('#trip-btn'); await p.waitForTimeout(300);
      const pick = await p.evaluate(() => {
        const d = document.getElementById('trip-pick');
        return { open: !!d && d.open, heads: [...d.querySelectorAll('h3')].map((x) => x.textContent), q: !!d.querySelector('[data-trip-k="sub|R17|Q|N"]'), path: d.querySelectorAll('[data-trip-k^="path|"]').length, wide: d.scrollWidth <= d.clientWidth + 1 };
      });
      t.check(pick.open && pick.q && pick.heads.some((x) => /^Subway · /.test(x)) && pick.heads.includes('PATH') && pick.path > 0 && pick.wide, `the picker: the subway by platform, then PATH (${JSON.stringify(pick)})`);
      await p.tap('#trip-pick [data-trip-k="sub|R17|Q|N"]'); await p.waitForTimeout(400);
      const card = () => p.evaluate(() => {
        const box = document.getElementById('usual-trip');
        return { shown: !box.hidden && !!box.offsetParent, label: (box.querySelector('.ut-name b') || {}).textContent, bullet: !!box.querySelector('.ut-name .bullet, .ut-name [class*="bullet"]'), rows: box.querySelectorAll('.ut-rows > *').length, keys: box.querySelectorAll('[data-k], [data-pin], [id]').length, btn: !!document.getElementById('trip-btn').offsetParent, kept: JSON.parse(localStorage.getItem('usualTrip') || '{}').hsq, picker: !!(document.getElementById('trip-pick') || {}).open };
      });
      const c = await card();
      t.check(c.shown && !c.picker && /uptown|queens|astoria/i.test(c.label || '') && c.bullet && c.rows > 0 && !c.keys, `pinned: the card shows the uptown Q, its bullet and its next trains (${JSON.stringify(c)})`);
      t.check(c.kept && c.kept.k === 'sub|R17|Q|N' && !c.btn, 'kept on this device, and the card’s Change replaces the button');
      await p.tap('[data-view="alerts"]'); await p.waitForTimeout(300);
      t.check((await card()).shown, 'still at the top with Alerts open');
      await p.reload(); await p.waitForTimeout(6000);
      const again = await card();
      t.check(again.shown && again.label === c.label && again.rows > 0, `still pinned after a reload (${JSON.stringify(again)})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      await p.tap('#usual-trip [data-trip-unpin]'); await p.waitForTimeout(300);
      const off = await card();
      t.check(!off.shown && !off.kept && off.btn, `unpinned: the card goes and the button comes back (${JSON.stringify(off)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
      // Trains: from the board's data, each with its time, track and status
      // (at Secaucus, its level too).
      const s = await h.open('se.html', { settle: 6000 });
      await s.tap('#trip-btn'); await s.waitForTimeout(300);
      const rail = await s.evaluate(() => { const o = document.querySelector('#trip-pick [data-trip-k^="rail|njt|"]'); return o && { k: o.dataset.tripK, label: o.dataset.tripLabel }; });
      t.check(!!rail && /·/.test(rail.label), `Secaucus: NJ Transit's lines, each way, to pin (${JSON.stringify(rail)})`);
      if (rail) {
        await s.tap(`#trip-pick [data-trip-k="${rail.k}"]`); await s.waitForTimeout(400);
        const sc = await s.evaluate(() => { const box = document.getElementById('usual-trip'); const r = box.querySelector('.ut-rail'); return { shown: !box.hidden, plate: !!box.querySelector('.ut-name .plate'), rows: box.querySelectorAll('.ut-rail').length, none: !!box.querySelector('.ut-none'), first: r ? r.textContent : '' }; });
        t.check(sc.shown && sc.plate && (sc.rows > 0 ? /\d:\d\d/.test(sc.first) && /(Track|track)/.test(sc.first) && /(Upper|Lower) level|Track not posted/.test(sc.first) : sc.none), `the card: NJ Transit's next trains, with time, track and level (${JSON.stringify(sc)})`);
        t.check(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling at Secaucus');
      }
      t.check(!s.errors.length, `no errors at Secaucus${s.errors.length ? `: ${s.errors.slice(0, 3).join(' | ')}` : ''}`);
      await s.evaluate(() => { try { localStorage.removeItem('usualTrip'); } catch {} });
      await s.close2();
    },
  },
  {
    // The plan's item 15 (Dec 14): "Install as an app: opens instantly and
    // shows the last times with no signal". A good load is kept on the phone;
    // with no signal the board opens with it, says when it's from, and goes
    // live again when the signal's back. (Here every feed fails while the page
    // itself loads, as it does from the installed app's saved copy.)
    name: 'No signal: the board opens with its last times, saying when they’re from',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 3000 });
      const saved = await p.evaluate(() => { try { const d = JSON.parse(localStorage.getItem('lastBoard:hsq')); return { age: Date.now() - d.at, subway: d.board.subway.length, list: JSON.parse(localStorage.getItem('lastBoards')) }; } catch (e) { return { err: String(e) }; } });
      t.check(saved.subway > 0 && saved.age < 120000 && (saved.list || [])[0] === 'hsq', `a good load is kept on the phone (${JSON.stringify(saved)})`);
      const base = new URL(p.url()).origin;
      await p.context().route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort('internetdisconnected')));
      await p.reload();
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 20000 });
      const first = await p.evaluate(() => ({ restored: restoredAt > 0, times: hasTimes(board) }));
      t.check(first.restored && first.times, `it opens at once with the saved times (${JSON.stringify(first)})`);
      const off = await p.waitForFunction(() => failed === true, null, { timeout: 45000 }).then(() => true, () => false);
      const shown = await p.evaluate(() => ({ note: document.getElementById('notices').textContent, stamp: document.getElementById('updated').textContent, times: hasTimes(board) }));
      t.check(off && /No connection\. Showing the times from \d{1,2}:\d{2} [AP]M/.test(shown.note), `no signal: says so, with the time the times are from (${shown.note.slice(0, 110)})`);
      t.check(shown.times && /Last updated/.test(shown.stamp), `the saved times stay, marked as old (${shown.stamp})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      await p.context().unroute('**/*');
      await p.evaluate(() => dispatchEvent(new Event('online')));
      const back = await p.waitForFunction(() => failed === false && restoredAt === 0, null, { timeout: 60000 }).then(() => true, () => false);
      const note = await p.evaluate(() => document.getElementById('notices').textContent);
      t.check(back && !/No connection/.test(note), 'the signal back: live times, and the note goes');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 13: "Can't we enable MetLife with our weekly schedule
    // checks?" MetLife is listed around its games and NJ Transit's event
    // trains (the weekly timetable, in events.json's "trains"); today's games
    // and events go first in Stadiums and arenas.
    name: 'All boards: MetLife on event days, today’s games first',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 1500 });
      const on = await p.evaluate(() => {
        allEvents = [{ venue: 'MetLife Stadium', kind: 'football', title: 'New York Jets vs. Denver Broncos', start: '2026-12-13T18:00:00Z' }];
        eventTrains = { 'MetLife Stadium': [['20261212', 686, 1230], ['20261213', 594, 1095]] };
        const at = (s) => Date.parse(s) / 1000, m = swHub('mls'), w = (x) => x && `${x.today ? 'today' : x.soon ? 'soon' : ''}|${x.when}|${x.title || ''}`;
        return {
          sunNoon: w(swOn(m, null, at('2026-12-13T17:00:00Z'))),
          sunGame: w(swOn(m, null, at('2026-12-13T19:00:00Z'))),
          satNight: w(swOn(m, null, at('2026-12-13T03:30:00Z'))),
          satMorning: w(swOn(m, null, at('2026-12-12T14:00:00Z'))),
          tue: w(swOn(m, null, at('2026-12-15T17:00:00Z'))),
          yst: w(swOn(swHub('yst'), null, at('2026-12-13T17:00:00Z'))),
          quietTue: swQuiet(m, null), quietStarred: (() => { localStorage.setItem('myBoards', '["mls"]'); const q = swQuiet(m, null); localStorage.removeItem('myBoards'); return q; })(),
        };
      });
      t.check(on.sunNoon === 'today|Today 1 PM|New York Jets vs. Denver Broncos' && on.sunGame === 'today|On now|New York Jets vs. Denver Broncos', `a game today: its time, then "On now" (${on.sunNoon}; ${on.sunGame})`);
      t.check(on.satNight === 'soon|Tomorrow 1 PM|New York Jets vs. Denver Broncos', `the night before: listed, with tomorrow's game (${on.satNight})`);
      t.check(on.satMorning === 'today|Event trains from 11:26 AM|', `event trains with no game listed (Army–Navy, Dec 12): from the first train (${on.satMorning})`);
      t.check(on.tue === null && on.yst === null && on.quietTue && !on.quietStarred, `nothing on: MetLife is left out unless starred (${JSON.stringify(on)})`);
      // The list on a day with nothing at MetLife and a game on at the Garden.
      await p.evaluate(() => { allEvents = [{ venue: 'Madison Square Garden', kind: 'hockey', title: 'New York Rangers vs. Columbus Blue Jackets', start: new Date(Date.now() - 1800000).toISOString() }]; eventTrains = {}; });
      await p.evaluate(() => swOpenSheet()); await p.waitForTimeout(200);
      const venues = () => p.evaluate(() => { const s = [...document.querySelectorAll('#sw-sheet .sw-sec')].find((x) => /Stadiums/.test(x.querySelector('h3').textContent)); return { h: s.querySelector('h3').textContent, shown: [...s.querySelectorAll('.sw-t')].filter((x) => !x.hidden).map((x) => x.dataset.hub), first: s.querySelector('.sw-t').innerText.replace(/\s+/g, ' '), note: !!s.querySelector('[data-quiet-note]:not([hidden])') }; });
      const v = await venues();
      t.check(!v.shown.includes('mls') && v.note && /· 10$/.test(v.h), `MetLife left out between events, with a note; the count leaves it out (${JSON.stringify(v)})`);
      t.check(/^NYP Madison Square Garden Penn board On now New York Rangers/.test(v.first), `the game on now first (${v.first})`);
      await p.fill('#sw-sheet .sw-search', 'metlife'); await p.waitForTimeout(200);
      const found = await p.evaluate(() => [...document.querySelectorAll('#sw-sheet .sw-sec:not([data-top]) .sw-t')].filter((x) => x.offsetParent).map((x) => x.dataset.hub).join());
      t.check(found === 'mls', `search finds it any day (${found})`);
      await p.fill('#sw-sheet .sw-search', ''); await p.waitForTimeout(200);
      t.check(!(await venues()).shown.includes('mls'), 'and clearing the search leaves it out again');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // A computer's rail (no search box there): the stadiums on top with
      // today's game, which is first when they fold open; MetLife listed.
      const d = await h.open('gct.html', { settle: 1500, desktop: true });
      await d.evaluate(() => { allEvents = [{ venue: 'Barclays Center', kind: 'basketball', title: 'Brooklyn Nets vs. Boston Celtics', start: new Date(Date.now() - 1800000).toISOString() }]; eventTrains = {}; });
      await d.waitForTimeout(3500);
      const grp = () => d.evaluate(() => { const g = [...document.querySelectorAll('#sw-rail details.sw-rail-grp')]; const v = g.find((x) => x.dataset.grp === 'venue'); return { firstGrp: g[0] && g[0].dataset.grp, ev: (v.querySelector('.sw-grp-ev') || {}).textContent || '', first: v.querySelector('.sw-rail-list li') ? v.querySelector('.sw-rail-list li').innerText.replace(/\s+/g, ' ') : '', mls: !!v.querySelector('a[href="mls.html"]') }; });
      const g1 = await grp();
      t.check(g1.firstGrp === 'venue' && /^On now: Nets at Barclays Center/.test(g1.ev), `the stadiums on top of All boards, with the game on now (${JSON.stringify(g1)})`);
      await d.click('#sw-rail details[data-grp="venue"] summary'); await d.waitForTimeout(200);
      const g2 = await grp();
      t.check(/^ATL Barclays Center On now · Brooklyn Nets/.test(g2.first) && g2.mls, `folded open: today's game first, MetLife listed (${JSON.stringify(g2)})`);
      await d.evaluate(() => { try { localStorage.removeItem('railGroup:venue'); } catch {} });
      t.check(!d.errors.length, `no errors on a computer${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
    },
  },
  {
    // PATH's 33 St station is in the Herald Square complex (owner, Dec 4).
    name: 'Herald Square shows PATH',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 6000 });
      // (Phones: PATH has its own tab, the buses another: owner, Dec 7.)
      t.check(await p.evaluate(() => /PATH/.test(document.querySelector('.seg button[data-view="path"]').textContent)), 'a PATH tab');
      await p.tap('.seg button[data-view="path"]'); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => document.getElementById('bus-panel')?.offsetParent === null), 'no buses on the PATH tab');
      t.check(await p.evaluate(() => { const x = document.getElementById('path-h'); return !!x && x.offsetParent !== null && /33 St/.test(x.textContent); }), 'PATH heading shows, naming 33 St');
      t.check(await p.evaluate(() => (document.getElementById('path')?.children.length || 0) > 0), 'PATH times (live or timetable) show');
      t.check(await p.evaluate(() => !document.getElementById('sub-h')?.textContent.includes('Times Sq')), 'subway heading names Herald Sq');
      await p.tap('.seg button[data-view="buses"]'); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => document.getElementById('path-h')?.offsetParent === null && document.getElementById('bus-panel')?.offsetParent !== null), 'the Buses tab: buses, no PATH');
      await p.close2();
    },
  },
  {
    name: 'Side by side loads two boards',
    async run(h, t) {
      // (A computer page: on a phone it shows the board alone.)
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html?from=tsq'));
      await p.waitForTimeout(8000);
      const frames = p.frames().filter((f) => /\/(index|gct|pabt|tsq|hsq|col|usq|jh|atl|can|w4|av8|av6|st23|fl|wtc|rock|lex53|lex59|e86|jay|bwj|jam|hlm|fdm|wds|stg|se|np|hb|jav|ci|yst|cf|fhs|ubs|mls|sis|csq|hub149|bhl|bed|fbc|kew|pkc)\.html/.test(f.url()));
      t.check(frames.length >= 2, `${frames.length} boards in frames`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Side by side: the four boards are chosen and kept',
    async run(h, t) {
      // (Owner, Dec 4: "I need to be able to customize the 4 boards layout.")
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html'));
      await p.click('[data-count="4"]');
      await p.waitForTimeout(500);
      const shownIds = () => p.evaluate(() => [...document.querySelectorAll('#panes .pane')].map((x) => x.dataset.hub));
      const before = await shownIds();
      t.check(before.length === 4, `4 boards shown (${before.join(', ')})`);
      const pickersShown = await p.evaluate(() => [0, 1, 2, 3].every((i) => document.getElementById(`four${i}`).offsetParent !== null));
      t.check(pickersShown, 'a picker for each of the four');
      // A board not shown yet into the third place; then the first board's
      // into the fourth place, which swaps the two.
      const spare = await p.evaluate((ids) => Object.values(HUBS).filter((x) => x.page && !ids.includes(x.id))[0].id, before);
      await p.selectOption('#four2', spare);
      await p.waitForTimeout(300);
      const mid = await shownIds();
      t.check(mid[2] === spare && mid.filter((x) => x === spare).length === 1, `third board is now ${spare} (${mid.join(', ')})`);
      await p.selectOption('#four3', mid[0]);
      await p.waitForTimeout(300);
      const swapped = await shownIds();
      t.check(swapped[3] === mid[0] && swapped[0] === mid[3] && new Set(swapped).size === 4, `picking a board already shown swaps them (${swapped.join(', ')})`);
      await p.reload();
      await p.waitForTimeout(800);
      const kept = await shownIds();
      t.check(kept.join() === swapped.join(), `kept after a reload (${kept.join(', ')})`);
      await p.click('[data-count="2"]');
      await p.waitForTimeout(300);
      t.check((await shownIds()).length === 2, 'back to two boards');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
  {
    // Each board's home-screen manifest (the app's one icon, owner Dec 14: "make
    // sure every board saved to the Home Screen uses that icon") and link
    // preview (Dec 12; scripts/build-board-icons.py), and the notification icons.
    // The app is Departures NYC (owner, Dec 14): the previews' site name and the
    // manifests' long names; home-screen labels stay "<board> Board".
    name: 'Board icons, manifests and link previews',
    async run(h, t) {
      const fs = require('fs');
      const path = require('path');
      const vm = require('vm');
      const DOCS = path.resolve(__dirname, '..', 'docs');
      const ctx = { window: {} };
      vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'hub.js'), 'utf8'), ctx);
      const hubs = Object.values(ctx.window.HUBS);
      // Width and height from a PNG's header.
      const size = (f) => { const b = fs.readFileSync(f); return b.toString('ascii', 1, 4) === 'PNG' ? `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` : 'not a PNG'; };
      const bad = [];
      for (const hub of hubs) {
        const base = hub.page.replace(/\.html$/, '');
        const penn = hub.id === 'nyp';
        const html = fs.readFileSync(path.join(DOCS, hub.page), 'utf8');
        const block = (/<!-- board icon and link preview: scripts\/build-board-icons\.py -->([\s\S]*?)<!-- \/board icon -->/.exec(html) || [])[1];
        if (!block) { bad.push(`${base}: no icon block`); continue; }
        const attr = (re) => (re.exec(block) || [])[1];
        const manifest = attr(/<link rel="manifest" href="([^"]+)"/);
        const icon = attr(/<link rel="icon"[^>]*href="([^"]+)"/);
        const apple = attr(/<link rel="apple-touch-icon" href="([^"]+)"/);
        const og = attr(/<meta property="og:image" content="([^"]+)"/);
        const ogTitle = attr(/<meta property="og:title" content="([^"]+)"/);
        const title = (/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1];
        // (Every board's home-screen and tab icon is the app's one icon, Dec 14.)
        const want = 'icons';
        if (manifest !== (penn ? 'manifest.webmanifest' : `manifest-${base}.webmanifest`)) bad.push(`${base}: manifest ${manifest}`);
        if (icon !== `${want}/icon-32.png` || size(path.join(DOCS, icon)) !== '32x32') bad.push(`${base}: icon ${icon}`);
        if (apple !== `${want}/apple-touch-icon.png` || size(path.join(DOCS, apple)) !== '180x180') bad.push(`${base}: apple-touch-icon ${apple}`);
        if (size(path.join(DOCS, `icons/${penn ? 'nyp' : base}`, 'icon-192.png')) !== '192x192') bad.push(`${base}: no tile for its notifications`);
        if (fs.existsSync(path.join(DOCS, `icons/${base}`, 'badge-96.png'))) bad.push(`${base}: an old per-board badge`);
        if (!og || !og.endsWith(`/og/${base}.png`) || !/^https:\/\//.test(og) || size(path.join(DOCS, 'og', `${base}.png`)) !== '1200x630') bad.push(`${base}: og:image ${og}`);
        const plain = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
        if (!title || plain(ogTitle) !== plain(title)) bad.push(`${base}: og:title "${ogTitle}" vs <title> "${title}"`);
        if (attr(/<meta property="og:site_name" content="([^"]+)"/) !== 'Departures NYC') bad.push(`${base}: og:site_name`);
        if ((html.match(/<link rel="manifest"/g) || []).length !== 1 || (html.match(/<link rel="icon"/g) || []).length !== 1) bad.push(`${base}: more than one manifest or icon tag`);
        if (!penn && !html.includes(`<meta name="apple-mobile-web-app-title" content="${hub.title || hub.short || hub.name} Board">`)) bad.push(`${base}: home-screen title`);
        if (penn) {
          const m = JSON.parse(fs.readFileSync(path.join(DOCS, 'manifest.webmanifest'), 'utf8'));
          if (!/ · Departures NYC$/.test(m.name) || m.short_name !== 'NYP Board') bad.push(`penn: manifest names ${m.name} / ${m.short_name}`);
          // (Its id stays the old start address, so an app installed from it stays the same app.)
          if (m.start_url !== './home.html?app=1&from=index' || m.id !== './?app=1') bad.push(`penn: manifest opens ${m.start_url} (${m.id})`);
        }
        if (!penn) {
          let m = null;
          try { m = JSON.parse(fs.readFileSync(path.join(DOCS, manifest), 'utf8')); } catch (e) { bad.push(`${base}: manifest unreadable`); continue; }
          // (The app opens Home, with this board on it the first time: owner, Dec 15.)
          if (m.start_url !== `./home.html?app=1&from=${base}` || m.id !== `./${hub.page}`) bad.push(`${base}: manifest opens ${m.start_url} (${m.id})`);
          if (m.theme_color !== hub.tab.bg) bad.push(`${base}: manifest colour ${m.theme_color}`);
          const label = hub.title || hub.short || hub.name;
          if (m.name !== `${label} · Departures NYC` || m.short_name !== `${label} Board`) bad.push(`${base}: manifest names ${m.name} / ${m.short_name}`);
          for (const i of m.icons) if (size(path.join(DOCS, i.src)) !== i.sizes || !/^icons\/icon-/.test(i.src)) bad.push(`${base}: ${i.src} is not the app's ${i.sizes} icon`);
          if (!m.icons.some((i) => i.purpose === 'maskable')) bad.push(`${base}: no maskable icon`);
        }
      }
      t.check(hubs.length >= 42 && !bad.length, `${hubs.length} boards: icon, home-screen manifest, link preview and badge${bad.length ? `: ${bad.slice(0, 8).join('; ')}` : ''}`);
      // Notifications show the board's own icon: the relay's url is the page.
      const sw = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8');
      const fn = (/function boardIcons[\s\S]*?\n}\n/.exec(sw) || [''])[0];
      const icons = vm.runInNewContext(`${fn}; boardIcons`, {});
      const cases = [['csq.html', 'icons/csq/icon-192.png'], ['hub149.html', 'icons/hub149/icon-192.png'], ['cf', 'icons/cf/icon-192.png'], ['lex53.html?app=1', 'icons/lex53/icon-192.png'], ['index.html', 'icons/nyp/icon-192.png'], ['./', 'icons/nyp/icon-192.png'], [undefined, 'icons/nyp/icon-192.png'], ['station.html?s=D35', 'icons/icon-192.png']];
      const wrong = cases.filter(([u, want]) => icons(u).icon !== want || icons(u).badge !== 'icons/badge-96.png').map(([u]) => `${u} → ${icons(u).icon} ${icons(u).badge}`);
      // (The badge is the app's mark, the D-arrow, on every board: owner Dec 14.)
      t.check(!wrong.length && size(path.join(DOCS, 'icons/badge-96.png')) === '96x96', `notifications: the board's tile, and the app's badge${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
      // (A board for any station: the app's own picture.)
      for (const u of ['csq.html', 'index.html', 'station.html?s=D35']) { const r = icons(u); if (!fs.existsSync(path.join(DOCS, r.icon)) || !fs.existsSync(path.join(DOCS, r.badge))) t.check(false, `${u}: ${r.icon} or ${r.badge} missing`); }
    },
  },
  {
    name: 'Citi Bike (sample feed): on for everyone, ?citibike=0 off in one browser; the docks above the buses; a pill under an arriving train; the map',
    async run(h, t) {
      const { citiBikeRoute } = require('./citibike-fake');
      // On for everyone (owner, Dec 15: "im ok with the terms add citi bike"): config.js.
      const seen = [];
      const p = await h.open('index.html', { settle: 1500, routes: [citiBikeRoute({ seen })] });
      t.check(await p.evaluate(() => CB_BASE === window.CITIBIKE_GBFS && /^https:\/\/gbfs\.citibikenyc\.com\//.test(CB_BASE)), 'on for everyone: config.js has the feed');
      await p.waitForFunction(() => typeof cbSt !== 'undefined' && cbSt && document.querySelectorAll('#cb-panel .cb-card').length, null, { timeout: 20000 });
      // (The ways out by day: from 1 to 5 AM Moynihan is closed and they change, Dec 15.)
      await p.evaluate(() => { HUB.boardFromClosed.from = HUB.boardFromClosed.to = 0; });
      const a = await p.evaluate(() => {
        const pick = (track) => { const x = cbForExit(exitToText({ track, carrier: 'njt' })); return x ? `${x.d.id}/${x.score}` : ''; };
        const row = (o) => rowHtml({ carrier: 'njt', train: '3867', place: 'Trenton', time: Date.now() / 1000 + 300, status: 'On time', tone: 'ok', ...o });
        const v = view; view = 'arrivals';
        const r = { t7: pick('7'), t20: pick('20'), t3: pick('3'), arr: row({ id: 'x1', track: '7' }), noTrack: row({ id: 'x2', track: '' }) };
        view = 'departures'; r.dep = row({ id: 'x3', track: '7' }); view = v;
        return {
          docks: cbDocks.map((d) => d.id).join(), inBus: !!document.querySelector('#bus-panel > #cb-panel'),
          cards: [...document.querySelectorAll('#cb-panel .cb-card')].map((c) => `${c.querySelector('b').textContent}:${c.className.replace('cb-card ', '')}`),
          mapBtn: (document.querySelector('#cb-panel .cb-mapbtn') || {}).textContent, asof: (document.querySelector('#cb-panel .cb-asof') || {}).textContent,
          t7: r.t7, t20: r.t20, t3: r.t3,
          pill: (/<button type="button" class="late-pill cb-pill[^"]*"[^>]*>/.exec(r.arr) || [''])[0], said: (/class="late-pill cb-pill[\s\S]*?<\/svg><span>([^<]*)/.exec(r.arr) || [])[1],
          noTrack: /cb-pill/.test(r.noTrack), dep: /cb-pill/.test(r.dep),
        };
      });
      t.check(seen.includes('station_information.json') && seen.includes('station_status.json'), `on: where the docks are, and their counts (${[...new Set(seen)].join(', ')})`);
      t.check(a.docks === 'a2,a1,a3,a4,a6,a5,a7', `the docks within about 1,000 ft, nearest first; the one 500 m off left out (${a.docks})`);
      t.check(a.inBus && a.cards.join('|') === '8 Ave & W 33 St:nobikes|8 Ave & W 31 St:ok|W 33 St & 7 Ave:ok|W 31 St & 7 Ave:full', `above the buses: the four nearest, no bikes and full marked (${a.cards.join(' | ')})`);
      t.check(/Map of the docks \(7\)/.test(a.mapBtn) && /^as of \d{1,2}:\d\d [AP]M/.test(a.asof), `"Map of the docks (7)", and the counts' time (${a.asof})`);
      t.check(a.t7 === 'a1/3' && a.t20 === 'a1/3' && a.t3 === 'a1/1', `the dock for each way out: tracks 5–8 and 17–21 "8th Av & 31st", the closed one at 7th Av & 34th passed over; tracks 1–4 the nearest with bikes on 7th or 8th Av (${a.t7}, ${a.t20}, ${a.t3})`);
      t.check(a.said === '12 Citi Bikes by the way out' && /data-cb-dock="a1"/.test(a.pill) && /aria-label="12 Citi Bikes by the way out: 8 Ave &amp; W 31 St, 12 bikes \(3 e-bikes\), 26 open docks\. Opens the map/.test(a.pill), `the pill under an arriving train (${a.said}; ${a.pill.slice(0, 160)})`);
      t.check(!a.noTrack && !a.dep, 'no pill before the track is posted, nor under a departure');
      // The pill: the map, at its dock.
      await p.click('.seg button[data-view="arrivals"]'); await p.waitForTimeout(400);
      await p.evaluate(() => { document.getElementById('rows').innerHTML = rowHtml({ id: 'x1', carrier: 'njt', train: '3867', place: 'Trenton', time: Date.now() / 1000 + 300, track: '7', status: 'On time', tone: 'ok' }); document.querySelector('#rows .cb-pill').click(); });
      await p.waitForFunction(() => document.getElementById('cb-map')?.open && document.querySelectorAll('#cb-map .cbm-pin').length === 7, null, { timeout: 30000 }); await p.waitForTimeout(500);
      const m = await p.evaluate(() => ({ sel: (document.querySelector('#cbm-sel b') || {}).textContent, walk: (document.querySelector('#cbm-sel .cbm-walk') || {}).href || '', on: (document.querySelector('.cbm-row.on') || {}).dataset?.cbmDock, cur: document.querySelectorAll('.cbm-row[aria-current="true"]').length,
        rows: document.querySelectorAll('#cbm-list .cbm-row').length, pinSel: (document.querySelector('#cb-map .cbm-pin.sel .cbm-nm') || {}).textContent, stn: !!document.querySelector('#cb-map .cbm-stn'), note: document.getElementById('cbm-note').textContent }));
      t.check(m.sel === '8 Ave & W 31 St' && m.on === 'a1' && m.cur === 1 && m.pinSel === '8 Ave & W 31 St', `the pill opens the map at its dock (${JSON.stringify(m).slice(0, 200)})`);
      t.check(/40\.7497,-73\.995/.test(m.walk) && /travelmode=walking|dirflg=w/.test(m.walk), `"Walk there": walking directions to it, in Apple Maps on an iPhone (${m.walk})`);
      t.check(m.rows === 7 && m.stn && /^7 docks within about 1,000 ft\. Bikes and open docks as of \d/.test(m.note), `every dock on the map and in its list; the station (${m.note})`);
      await p.click('#cbm-list .cbm-row[data-cbm-dock="a3"]'); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => document.querySelector('#cbm-sel b').textContent === 'W 33 St & 7 Ave' && document.querySelectorAll('#cb-map .cbm-pin.sel').length === 1), 'a dock from the list: chosen on the map');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => !document.getElementById('cb-map').open), 'Escape closes it');
      // A dock above the buses: the map at that dock.
      await p.click('.seg button[data-view="buses"]'); await p.waitForTimeout(500);
      await p.click('#cb-panel .cb-card[data-cb-dock="a4"]'); await p.waitForTimeout(1200);
      t.check(await p.evaluate(() => document.getElementById('cb-map').open && /W 31 St & 7 Ave/.test(document.querySelector('#cbm-sel').textContent) && /full now: no open docks/.test(document.querySelector('#cbm-sel').textContent)), 'a dock above the buses opens the map at it (full: no open docks)');
      await p.click('#cb-map [data-cbm-close]'); await p.waitForTimeout(300);
      // "Map of the docks": all of them, none chosen; zoomed out, a dot each.
      await p.click('#cb-panel .cb-mapbtn'); await p.waitForTimeout(1500);
      const all = await p.evaluate(() => ({ open: document.getElementById('cb-map').open, sel: document.getElementById('cbm-sel').innerHTML, pins: document.querySelectorAll('#cb-map .cbm-pin').length, z: cbMap.getZoom(), mini: document.querySelectorAll('#cb-map .cbm-pin.mini').length }));
      t.check(all.open && !all.sel && all.pins === 7 && (all.z >= 17 || all.mini === 7), `"Map of the docks": every dock, none chosen (${JSON.stringify(all)})`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing runs off the side');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      // ?citibike=0: off again in this browser.
      await p.goto(p.url().replace(/index\.html.*$/, 'index.html?citibike=0'));
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 }); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => !CB_BASE && !document.getElementById('cb-panel') && !document.querySelector('.cb-pill') && localStorage.getItem('citibike') === '0'), '?citibike=0 turns it off in this browser');
      await p.goto(p.url().replace(/index\.html.*$/, 'gct.html'));
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 }); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => !CB_BASE && !document.getElementById('cb-panel')), 'and stays off on its other boards');
      await p.goto(p.url().replace(/gct\.html.*$/, 'index.html?citibike=1'));
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 });
      t.check(await p.evaluate(() => !!CB_BASE && localStorage.getItem('citibike') === '1'), '?citibike=1 turns it back on');
      await p.close2();
      // The counts can't be had: said so; no pill.
      const d = await h.open('index.html?citibike=1', { settle: 1500, routes: [citiBikeRoute({ down: true })] });
      await d.waitForFunction(() => document.querySelector('#cb-panel .cb-down'), null, { timeout: 20000 });
      const dn = await d.evaluate(() => { const v = view; view = 'arrivals'; const r = rowHtml({ id: 'x1', carrier: 'njt', train: '3867', place: 'Trenton', time: Date.now() / 1000 + 300, track: '7', status: 'On time', tone: 'ok' }); view = v; return { text: document.querySelector('#cb-panel').textContent, pill: /cb-pill/.test(r) }; });
      t.check(/Citi Bike counts aren’t available right now\./.test(dn.text) && !dn.pill, `the feed down: said so, and no pill (${dn.text.replace(/\s+/g, ' ').slice(0, 120)})`);
      t.check(!d.errors.length, `no errors with the feed down${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
    },
  },
];
