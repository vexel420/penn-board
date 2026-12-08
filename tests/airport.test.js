// "To the airport" on every board (owner, Nov 30: built in for every hub).
const BOARDS = ['index.html', 'gct.html', 'pabt.html', 'tsq.html', 'hsq.html', 'col.html', 'usq.html', 'jh.html', 'atl.html', 'can.html', 'w4.html', 'av8.html', 'av6.html', 'st23.html', 'fl.html', 'wtc.html', 'rock.html', 'lex53.html', 'lex59.html', 'e86.html', 'jay.html', 'bwj.html', 'jam.html', 'hlm.html', 'se.html', 'np.html', 'hb.html', 'jav.html', 'ci.html', 'yst.html', 'cf.html', 'fhs.html', 'ubs.html', 'mls.html', 'pru.html', 'sis.html'];

module.exports = [
  ...BOARDS.map((page) => ({
    name: `${page}: options to JFK, LaGuardia and Newark`,
    async run(h, t) {
      const p = await h.open(page, { settle: 5000 });
      await p.evaluate(() => openAirport());
      for (const code of ['JFK', 'LGA', 'EWR', 'ISP', 'SWF']) {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 2500);
        const n = await p.evaluate(() => document.querySelectorAll('#chg-below .opt-card').length);
        // Islip and Stewart can have nothing in the next day; the big three always have something.
        // (Dec 8, owner: the New Jersey boards too, by NJ Transit or PATH into
        // New York first. Secaucus has no PATH: in the small hours, with no
        // NJ Transit train listed yet, it can have none. MetLife Stadium has
        // trains only for events, so it usually has none.)
        const nyHour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
        const quiet = (page === 'se.html' && nyHour >= 1 && nyHour < 5) || page === 'mls.html';
        if (['JFK', 'LGA', 'EWR'].includes(code) && !quiet) t.check(n >= 1, `${code}: ${n} option(s)`);
        else console.log(`  (${code}: ${n} option(s))`);
      }
      // Every subway bullet in the cards is in its line's colour (Dec 1: grey 1 2 3).
      const grey = await p.evaluate(() => [...document.querySelectorAll('#chg-below .bullet')].filter((b) => /107, 122, 112/.test(b.style.background)).map((b) => b.textContent));
      t.check(!grey.length, `line bullets coloured${grey.length ? ` (grey: ${grey.join(' ')})` : ''}`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  })),
  {
    // (Owner, Dec 4: the boards away from Midtown. No ride back through
    // Manhattan: the Q70 from outside at Jackson Hts, the LIRR from Atlantic
    // Terminal itself.)
    name: 'Away from Midtown: the Q70 at Jackson Hts, the LIRR from Atlantic Terminal',
    async run(h, t) {
      const cards = async (p, code) => {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 3000);
        return p.evaluate(() => [...document.querySelectorAll('#chg-below .opt-card')].map((c) => c.innerText.replace(/\s+/g, ' ')));
      };
      const jh = await h.open('jh.html', { settle: 5000 });
      await jh.evaluate(() => openAirport());
      const lga = await cards(jh, 'LGA');
      t.check(lga.some((c) => /Q70/.test(c) && /Free \(the Q70/.test(c) && !/Jackson Hts-Roosevelt Av\b.*Q70/.test(c)), `LaGuardia: the Q70 from right here, free (${(lga[0] || '').slice(0, 90)})`);
      t.check(!lga.some((c) => /LIRR/.test(c)), 'no LIRR back through Penn to Woodside');
      const jfk = await cards(jh, 'JFK');
      t.check(jfk.some((c) => /E to Sutphin Blvd/.test(c)), 'JFK: the E to Sutphin Blvd');
      t.check(!jfk.some((c) => /LIRR/.test(c)), 'JFK: no LIRR from Penn');
      await jh.close2();
      const atl = await h.open('atl.html', { settle: 5000 });
      await atl.evaluate(() => openAirport());
      const a = await cards(atl, 'JFK');
      const lirr = a.filter((c) => /LIRR/.test(c));
      t.check(lirr.every((c) => /from Atlantic Terminal/.test(c) && !/Penn Station/.test(c)), `JFK: the LIRR from Atlantic Terminal, no subway to Penn (${lirr.length} card(s))`);
      const l2 = await cards(atl, 'LGA');
      t.check(!l2.some((c) => /Woodside/.test(c)), 'LaGuardia: not by the LIRR to Woodside');
      t.check(!jh.errors.length && !atl.errors.length, 'no errors');
      await atl.close2();
    },
  },
  {
    name: 'Newark Airport Express: where to board',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 4000 });
      await p.evaluate(() => openEwrMap('days'));
      await p.waitForTimeout(4000);
      const r = await p.evaluate(() => ({ stops: document.querySelectorAll('#chg-below [data-ewrstop]').length, pins: document.querySelectorAll('#chg-map .ewr-dot').length, side: document.querySelector('#chg-below [data-ewrstop="days"]')?.textContent || '' }));
      t.check(r.stops >= 3, `${r.stops} pickups listed`);
      t.check(r.pins >= 3, `${r.pins} pins on the map`);
      t.check(/W 41 St/.test(r.side), 'Port Authority pickup says the W 41 St side');
      const rows = await p.evaluate(() => document.querySelectorAll('#hub-buses .ewr-line').length);
      t.check(rows >= 1, `bus panel lists the express (${rows} row(s))`);
      t.check(!p.errors.length, 'no errors');
      await p.close2();
    },
  },
];
