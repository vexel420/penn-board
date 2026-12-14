// Every board loads, draws its main parts, and nothing throws.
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
  { page: 'pru.html', name: 'Prudential Center', main: '#rows' },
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
      for (const page of ['index.html', 'tsq.html', 'hsq.html', 'col.html', 'usq.html', 'jh.html', 'atl.html', 'can.html', 'w4.html', 'av8.html', 'av6.html', 'st23.html', 'fl.html', 'wtc.html', 'rock.html', 'lex53.html', 'lex59.html', 'e86.html', 'jay.html', 'bwj.html', 'jam.html', 'hlm.html', 'fdm.html', 'wds.html', 'stg.html', 'se.html', 'np.html', 'hb.html', 'jav.html', 'ci.html', 'yst.html', 'cf.html', 'fhs.html', 'ubs.html', 'mls.html', 'pru.html', 'sis.html', 'csq.html', 'hub149.html', 'bhl.html', 'bed.html', 'fbc.html', 'kew.html', 'pkc.html']) {
        const p = await h.open(page, { desktop: true, settle: 5000 });
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
        await p.close2();
      }
    },
  },
  {
    // The dock (owner, Dec 13: "I want option c", of the Dec 7 beta of four
    // switchers; the others and the chooser under each board are gone).
    name: 'Board switcher on a phone: your boards, this one, and All boards',
    async run(h, t) {
      const p = await h.open('jay.html', { settle: 800 });
      // A phone that tried the beta: its old choice and "Recent" are cleared,
      // and an old ?switcher= link gets the dock too.
      await p.evaluate(() => { try { localStorage.setItem('switcher', 'a'); localStorage.setItem('recentBoards', '["tsq"]'); } catch {} });
      await p.goto(p.url().replace(/\?.*$/, '') + '?switcher=classic'); await p.waitForTimeout(1200);
      const dock = () => p.evaluate(() => [...document.querySelectorAll('.sw-dock .sw-t[data-hub]')].map((x) => x.dataset.hub).join());
      t.check(await dock() === 'nyp,gct,tsq,jay', `the dock: Penn, Grand Central, Times Sq and this board (${await dock()})`);
      const left = await p.evaluate(() => ({ nav: document.querySelectorAll('nav[data-sw]').length, chooser: !!document.querySelector('[data-sw-chooser], [data-swmode], .sw-beta'), switcher: localStorage.getItem('switcher'), recent: localStorage.getItem('recentBoards'), pad: document.body.classList.contains('has-dock') }));
      t.check(left.nav === 1 && !left.chooser && left.switcher === null && left.recent === null && left.pad, `one switcher, no chooser under the board, the beta's settings cleared (${JSON.stringify(left)})`);
      await p.tap('.sw-all'); await p.waitForTimeout(400);
      // (Every board once, plus Penn and Atlantic Terminal again under
      // Stadiums and arenas as Madison Square Garden and Barclays Center.)
      const sheet = await p.evaluate(() => {
        const tiles = [...document.querySelectorAll('#sw-sheet .sw-list .sw-sec:not([data-top]) .sw-t')];
        return { open: !document.getElementById('sw-sheet').hidden, boards: new Set(tiles.filter((x) => !x.classList.contains('sw-alias')).map((x) => x.dataset.hub)).size, alias: tiles.filter((x) => x.classList.contains('sw-alias')).length, all: SWITCH_HUBS.length, mine: document.querySelectorAll('#sw-sheet [data-top] .sw-t').length };
      });
      t.check(sheet.open && sheet.boards === sheet.all && sheet.alias === 2 && sheet.mine === 3, `All boards: your boards, then every board (${JSON.stringify(sheet)})`);
      await p.fill('#sw-sheet .sw-search', 'L'); await p.waitForTimeout(200);
      const l = await p.evaluate(() => [...document.querySelectorAll('#sw-sheet .sw-t')].filter((x) => x.offsetParent).map((x) => x.dataset.hub).sort().join());
      t.check(l === 'av6,av8,bed,bwj,usq', `searching "L": the boards with the L (${l})`);
      await p.fill('#sw-sheet .sw-search', ''); await p.waitForTimeout(200);
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="tsq"] .sw-star'); await p.waitForTimeout(300);
      t.check(await dock() === 'nyp,gct,jay', 'unstarring Times Sq takes it off the dock');
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="cf"] .sw-star'); await p.waitForTimeout(300);
      t.check(await dock() === 'nyp,gct,cf,jay', 'starring Citi Field puts it on the dock');
      await p.tap('#sw-sheet .sw-done'); await p.waitForTimeout(200);
      t.check(await p.evaluate(() => document.getElementById('sw-sheet').hidden), 'Done closes it');
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('myBoards'); } catch {} });
      await p.close2();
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
      await p.tap('.sw-all'); await p.waitForTimeout(300);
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
      t.check(/OpenStreetMap/.test(about.text) && /Jason Gibbs/.test(about.text) && /Moynihan Train Hall/.test(about.text), 'credits: OpenStreetMap, Moynihan Train Hall’s map, Jason Gibbs’s guides');
      t.check(/\/stg\.html$/.test(about.back || ''), `"Back to the boards" goes back to St. George (${about.back})`);
      t.check(about.wide, 'no sideways scrolling on a phone');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      const d = await h.open('gct.html', { desktop: true, settle: 800 });
      await d.click('.hub-dd'); await d.waitForTimeout(300);
      const menu = await d.evaluate(() => { const a = document.querySelector('#hub-menu a.hub-about'); return a && { href: a.getAttribute('href'), role: a.getAttribute('role'), last: a === [...document.querySelectorAll('#hub-menu a')].pop() }; });
      t.check(!!menu && menu.href === 'about.html' && menu.role === 'menuitem' && menu.last, `on a computer, the board menu ends with About (${JSON.stringify(menu)})`);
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
      // A computer's ▾ menu (no search box): MetLife stays, today's game first.
      const d = await h.open('gct.html', { settle: 1500, desktop: true });
      await d.evaluate(() => { allEvents = [{ venue: 'Barclays Center', kind: 'basketball', title: 'Brooklyn Nets vs. Boston Celtics', start: new Date(Date.now() - 1800000).toISOString() }]; eventTrains = {}; });
      await d.click('.hub-dd'); await d.waitForTimeout(200);
      const menu = await d.evaluate(() => { const items = [...document.querySelectorAll('#hub-menu > *')]; const i = items.findIndex((x) => /Stadiums/.test(x.textContent) && x.classList.contains('hub-menu-head')); const after = items.slice(i + 1); return { first: after[0].innerText.replace(/\s+/g, ' '), mls: after.some((x) => /mls\.html$/.test(x.getAttribute('href') || '')) }; });
      t.check(/^ATL Barclays Center Atlantic Terminal board On now · Brooklyn Nets/.test(menu.first) && menu.mls, `the menu: today's game first, MetLife listed (${JSON.stringify(menu)})`);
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
      const frames = p.frames().filter((f) => /\/(index|gct|pabt|tsq|hsq|col|usq|jh|atl|can|w4|av8|av6|st23|fl|wtc|rock|lex53|lex59|e86|jay|bwj|jam|hlm|fdm|wds|stg|se|np|hb|jav|ci|yst|cf|fhs|ubs|mls|pru|sis|csq|hub149|bhl|bed|fbc|kew|pkc)\.html/.test(f.url()));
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
        }
        if (!penn) {
          let m = null;
          try { m = JSON.parse(fs.readFileSync(path.join(DOCS, manifest), 'utf8')); } catch (e) { bad.push(`${base}: manifest unreadable`); continue; }
          if (m.start_url !== `./${hub.page}?app=1` || m.id !== `./${hub.page}`) bad.push(`${base}: manifest opens ${m.start_url}`);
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
      const cases = [['csq.html', 'icons/csq/icon-192.png'], ['hub149.html', 'icons/hub149/icon-192.png'], ['cf', 'icons/cf/icon-192.png'], ['lex53.html?app=1', 'icons/lex53/icon-192.png'], ['index.html', 'icons/nyp/icon-192.png'], ['./', 'icons/nyp/icon-192.png'], [undefined, 'icons/nyp/icon-192.png']];
      const wrong = cases.filter(([u, want]) => icons(u).icon !== want || icons(u).badge !== 'icons/badge-96.png').map(([u]) => `${u} → ${icons(u).icon} ${icons(u).badge}`);
      // (The badge is the app's mark, the D-arrow, on every board: owner Dec 14.)
      t.check(!wrong.length && size(path.join(DOCS, 'icons/badge-96.png')) === '96x96', `notifications: the board's tile, and the app's badge${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
      for (const u of ['csq.html', 'index.html']) { const r = icons(u); if (!fs.existsSync(path.join(DOCS, r.icon)) || !fs.existsSync(path.join(DOCS, r.badge))) t.check(false, `${u}: ${r.icon} or ${r.badge} missing`); }
    },
  },
];
