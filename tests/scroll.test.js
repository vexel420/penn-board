// Scrolling (owner, Nov 26-30: the iPhone/iPad jumping). The board must never
// move the page by itself while the reader is still, must undo jumps the
// browser makes during a redraw, and must never pull against the reader.
const QUICK = !!process.env.QUICK;

module.exports = [
  {
    name: 'Still while redraws happen (Times Square and Penn subway)',
    async run(h, t) {
      await Promise.all(['tsq.html', 'index.html'].map(async (page) => {
        const p = await h.open(page, { settle: 3000 });
        if (page === 'index.html') { await p.tap('.seg button[data-view="subway"]'); await p.waitForTimeout(800); }
        // Watch the row at the top of the screen while nobody touches the page.
        await p.evaluate(() => { window.__moves = []; let k = null, top = 0, y = scrollY;
          setInterval(() => { if (gate.touching || performance.now() - gate.lastScroll < 400) { k = null; y = scrollY; return; }
            if (k) { const el = document.querySelector(`[data-k="${CSS.escape(k)}"]`); if (el) { const nt = el.getBoundingClientRect().top; if (Math.abs(nt - top) >= 2 || Math.abs(scrollY - y) >= 2) window.__moves.push(`${Math.round(nt - top)}px row / ${Math.round(scrollY - y)}px scroll`); top = nt; y = scrollY; return; } }
            for (const x of document.querySelectorAll('[data-k]')) { const r = x.getBoundingClientRect(); if (r.height > 0 && r.top >= 0 && r.top < innerHeight) { k = x.dataset.k; top = r.top; y = scrollY; break; } } }, 100); });
        const rounds = QUICK ? 6 : 14;
        for (let i = 0; i < rounds; i++) {
          for (let j = 0; j < 10; j++) { await p.mouse.wheel(0, (i % 3 === 2 ? -1 : 1) * 60); await p.waitForTimeout(30); }
          await p.waitForTimeout(4000);
        }
        const moves = await p.evaluate(() => window.__moves);
        t.check(!moves.length, `${page}: no movement while still${moves.length ? ` (${moves.slice(0, 4).join(', ')})` : ''}`);
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
        await p.close2();
      }));
    },
  },
  {
    name: 'A jump the browser makes after a redraw is undone; the reader\'s own scroll is kept',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 4000 });
      await h.touch(p);
      await p.evaluate(() => { document.querySelector('#sub-toggles button')?.focus({ preventScroll: true }); window.scrollTo(0, 600); });
      await p.waitForTimeout(1500);
      const jumped = await p.evaluate(() => new Promise((res) => { renderSubway(); setTimeout(() => { window.scrollTo(0, 2300); setTimeout(() => res(scrollY), 300); }, 200); }));
      t.check(Math.abs(jumped - 600) < 60, `browser jump undone (at ${Math.round(jumped)}, wanted about 600)`);
      await p.waitForTimeout(1500);
      const own = await p.evaluate(() => new Promise((res) => { renderSubway(); setTimeout(() => { dispatchEvent(new Event('touchstart')); dispatchEvent(new Event('touchend')); window.scrollTo(0, 1500); setTimeout(() => res(scrollY), 300); }, 200); }));
      t.check(Math.abs(own - 1500) < 5, `the reader's scroll is kept (at ${Math.round(own)})`);
      await p.close2();
    },
  },
  {
    name: 'Taps keep the reader\'s place (pills and the display toggles)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 4000 });
      // A pill: open then close, the page doesn't move.
      const pill = await p.evaluate(() => { const el = document.querySelector('#subway [data-drop]'); if (!el) return null; dispatchEvent(new Event('touchstart')); dispatchEvent(new Event('touchend')); el.scrollIntoView({ block: 'center' }); window.__k = el.dataset.drop; return true; });
      if (pill) {
        for (const act of ['open', 'close']) {
          await p.waitForTimeout(600);
          const y0 = await p.evaluate(() => scrollY);
          const box = await p.evaluate(() => { const r = document.querySelector(`#subway [data-drop="${CSS.escape(window.__k)}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
          await p.touchscreen.tap(box[0], box[1]); await p.waitForTimeout(300);
          const y1 = await p.evaluate(() => scrollY);
          t.check(Math.abs(y1 - y0) <= 1, `pill ${act}: page stays put (${Math.round(y0)} → ${Math.round(y1)})`);
        }
      } else console.log('  (no pills on the board right now: skipped)');
      // The toggles under the subway: tapping keeps them under the finger.
      await p.evaluate(() => { dispatchEvent(new Event('touchstart')); dispatchEvent(new Event('touchend')); document.getElementById('sub-toggles').scrollIntoView({ block: 'center' }); });
      await p.waitForTimeout(800);
      for (const v of ['b', 'turns']) {
        const top0 = await p.evaluate(() => document.getElementById('sub-toggles').getBoundingClientRect().top);
        await p.tap(`#sub-toggles [data-sstyle="${v}"]`); await p.waitForTimeout(400);
        const top1 = await p.evaluate(() => document.getElementById('sub-toggles').getBoundingClientRect().top);
        const pressed = await p.evaluate((v) => document.querySelector(`#sub-toggles [data-sstyle="${v}"]`).getAttribute('aria-pressed'), v);
        t.check(pressed === 'true' && Math.abs(top1 - top0) <= 2, `toggle "${v}": switches and stays put (${Math.round(top0)} → ${Math.round(top1)})`);
      }
      t.check(!p.errors.length, 'no errors');
      await p.close2();
    },
  },
  {
    // Owner, Dec 4: scrolling to the bottom went "way too far under the fine
    // print … to a fully green screen" (a short tab kept a long tab's height).
    name: 'No empty page under the fine print (tab switches, content getting shorter)',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 4000 });
      const gap = () => p.evaluate(() => Math.round(document.documentElement.scrollHeight - (document.querySelector('footer.foot').getBoundingClientRect().bottom + scrollY)));
      const bar = await gap(); // (room for the phone's board switcher, the dock)
      for (const v of ['alerts', 'buses', 'departures']) {
        await p.tap(`.seg button[data-view="${v}"]`); await p.waitForTimeout(1500);
        // Room left by something that got shorter after the switch goes on the
        // page's once-a-second check (subway.js), so give it a few seconds: CI
        // once read 9px at 1.5 s, on its slower machine (Dec 15).
        let g = await gap();
        for (let i = 0; i < 10 && g > bar + 4; i += 1) { await p.waitForTimeout(250); g = await gap(); }
        t.check(g <= bar + 4, `${v} tab: ${g}px under the fine print (the dock's ${bar})`);
      }
      // A long stretch of the page goes away while the reader is at the bottom:
      // a little is kept (no Safari pull), a big empty gap isn't.
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'tall'; d.style.height = '1500px'; document.querySelector('main.wrap').appendChild(d); });
      await p.waitForTimeout(1500);
      await p.evaluate(() => { scrollTo(0, 1e6); document.getElementById('tall').remove(); });
      await p.waitForTimeout(2000);
      const g = await gap();
      t.check(g <= bar + 4, `after 1500px of content went: ${g}px under the fine print`);
      await p.close2();
    },
  },
];
