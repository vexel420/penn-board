// Board summaries (owner, Dec 14: Home's card per saved board, "build with
// changes", and on a computer the rail of boards, each with "its next
// departure or alert"). For any board, from that board's own live feeds
// (feeds.js, PennFeeds.forHub): its next departures (railroads and bus
// terminals) or its next trains by station and direction (subway boards), and
// the service notices in effect now. Loaded by home.html and every board.
(function () {
  const HUBS = window.HUBS || {};
  // The subway's colours, as in docs/subway-data.json (the MTA's timetable).
  const LINE = {
    A: '#0062CF', C: '#0062CF', E: '#0062CF', B: '#EB6800', D: '#EB6800', F: '#EB6800', M: '#EB6800', G: '#799534',
    J: '#8E5C33', Z: '#8E5C33', L: '#7C858C', N: '#F6BC26', Q: '#F6BC26', R: '#F6BC26', W: '#F6BC26', GS: '#7C858C',
    FS: '#7C858C', H: '#7C858C', 1: '#D82233', 2: '#D82233', 3: '#D82233', 4: '#009952', 5: '#009952', 6: '#009952',
    7: '#9A38A1', SI: '#08179C',
  };
  const DARK_TEXT = new Set(['N', 'Q', 'R', 'W']);
  const LABEL = { GS: 'S', FS: 'S', H: 'S', SI: 'SIR' };
  const CARRIER = { lirr: 'LIRR', njt: 'NJ Transit', amtrak: 'Amtrak', path: 'PATH', mnr: 'Metro-North', njtbus: 'NJ Transit', bus: 'Bus' };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const route0 = (r) => String(r || '').replace(/X$/, '');
  const bullet = (r, cls = '') => {
    r = route0(r);
    const lab = LABEL[r] || r;
    return `<span class="bullet ${cls}${lab.length > 2 ? ' wide' : ''}" style="background:${LINE[r] || '#6b7a70'};color:${DARK_TEXT.has(r) ? '#111' : '#fff'}" aria-label="${esc(lab)} train">${esc(lab)}</span>`;
  };
  // A notice's words, with the MTA's [A] line codes drawn as bullets.
  // (The MTA writes a shuttle [S]: drawn as the shuttles' grey S.)
  const noticeHtml = (text) => esc(text).replace(/\[([A-Z0-9]{1,3})\]/g, (m, r) => (r === 'S' ? bullet('GS', 'inl') : LINE[route0(r)] ? bullet(r, 'inl') : m));
  // (NJ Transit's "Click HERE": the link to its advisory, feeds.js clickHere.)
  const noteHtml = (text, url) => (url && window.PennFeeds ? PennFeeds.clickHere(noticeHtml(text), url) : noticeHtml(text));
  const plainNotice = (text) => String(text || '').replace(/\[([A-Z0-9]{1,3})\]/g, '$1');
  const clockText = (t) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(t * 1000));
    const g = (k) => (p.find((x) => x.type === k) || {}).value || '';
    return { hm: `${g('hour')}:${g('minute')}`, ap: g('dayPeriod').toUpperCase() };
  };
  const minsTo = (t, nowS) => Math.max(0, Math.round((t - nowS) / 60));
  const inText = (t, nowS) => { const m = minsTo(t, nowS); return m <= 0 ? 'now' : `${m} min`; };

  // Railroads and buses: the next departures that haven't left or been cancelled.
  function nextDepartures(b, nowS, n) {
    return (b.departures || []).filter((r) => (r.leaves ?? r.time) >= nowS - 30 && r.tone !== 'departed' && r.tone !== 'stop')
      .slice(0, n).map((r) => {
        const at = r.leaves ?? r.time;
        const late = r.time && at - r.time >= 120 ? Math.round((at - r.time) / 60) : 0;
        return { id: r.id, at, place: r.place, line: r.line || r.meta || '', carrier: r.carrier, plate: r.plate || CARRIER[r.carrier] || '',
          plateClass: r.plateClass || r.carrier, track: r.track || '', late, bus: !!r.bus, train: r.train || '' };
      });
  }
  // Subway boards: the next trains at each of the board's stations, each way,
  // soonest first: "1 2 3 · Uptown and the Bronx · 1 in 2 min, 2 in 5".
  function nextByLine(h, b, nowS, n) {
    const rows = new Map();
    for (const g of b.subway || []) {
      for (const t of g.trains || []) {
        if (!t.time || t.time < nowS - 30) continue;
        const stn = (t.stops || [])[0] || '';
        // (A change on a board made from a route: its lines, its way, only.)
        const cfg = (h.stations || []).find((x) => x.id === stn);
        if (cfg && cfg.change && (!cfg.lines.includes(route0(g.route)) || (cfg.only && cfg.only.dir && cfg.only.dir !== g.dir))) continue;
        const k = `${stn}|${g.dir}`;
        if (!rows.has(k)) rows.set(k, { stn, dir: g.dir, label: ((h.dirs || {})[stn] || {})[g.dir] || (g.dir === 'N' ? 'Uptown' : 'Downtown'), trains: [] });
        rows.get(k).trains.push({ route: route0(g.route), time: t.time });
      }
    }
    return [...rows.values()].map((r) => {
      r.trains.sort((a, b2) => a.time - b2.time);
      r.trains = r.trains.slice(0, 3);
      r.routes = [...new Set(((h.stations || []).find((s) => s.id === r.stn) || {}).lines || r.trains.map((t) => t.route))].filter((x) => LINE[route0(x)]);
      return r;
    }).sort((a, b2) => a.trains[0].time - b2.trains[0].time).slice(0, n);
  }
  // Notices in effect now (not just shown ahead of their start), the most
  // pressing first: suspensions and delays before planned work.
  function noticesNow(b) {
    const all = [...((b.notices || {}).rail || []), ...((b.notices || {}).subway || []), ...((b.notices || {}).path || [])];
    return all.filter((n) => n.activeNow !== false && n.text).sort((a, b2) => (b2.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  }
  function summarize(h, b, nowS) {
    const rail = (h.rails || []).length > 0 || !!h.busTerminal;
    const notices = noticesNow(b);
    const out = { id: h.id, at: b.at || nowS, rail, deps: rail ? nextDepartures(b, nowS, 3) : [], lines: [],
      alerts: notices.length, alert: notices[0] ? notices[0].text : '', alertUrl: (notices[0] && notices[0].url) || '', alertUrgent: !!(notices[0] && notices[0].urgent),
      // (Every notice in effect, for Home's list of the alerts on your boards.)
      notes: notices.slice(0, 40).map((n) => ({ text: n.text, url: n.url || '', urgent: !!n.urgent })) };
    // Subway boards, and rail boards with no departures in the next while (late at night): their subway.
    if (!rail || !out.deps.length) out.lines = nextByLine(h, b, nowS, 3);
    const src = b.sources || {};
    out.down = Object.values(src).filter((s) => !s.hidden).every((s) => !s.ok);
    return out;
  }

  // (A board for any station, starred: boards.js knows it, as it knows them all.)
  const hubOf = (id) => HUBS[id] || (typeof swHub === 'function' ? swHub(id) : null) || null;
  const state = new Map(); // id -> { data, at, pending }
  const subs = new Set();
  const changed = (id) => subs.forEach((f) => { try { f(id); } catch (e) { setTimeout(() => { throw e; }); } });
  // A board's summary, refreshed when older than maxAge seconds.
  function load(id, maxAge = 45) {
    const h = hubOf(id);
    if (!h || !window.PennFeeds || !PennFeeds.forHub) return Promise.resolve(null);
    const s = state.get(id) || {};
    state.set(id, s);
    const nowS = Date.now() / 1000;
    if (s.pending || (s.data && nowS - s.at < maxAge)) return s.pending || Promise.resolve(s.data);
    s.pending = (async () => {
      const F = PennFeeds.forHub(h);
      // (PATH's times come through the relay, as on the board itself.)
      let path = null;
      if (h.path && window.PENN_RELAY && F.relayPath) path = await F.relayPath().catch(() => null);
      const b = await F.board({ path: path || undefined });
      return summarize(h, b, Date.now() / 1000);
    })().then((d) => { s.data = d; s.at = Date.now() / 1000; s.failed = false; return d; }, () => { s.at = Date.now() / 1000; s.failed = true; return s.data || null; })
      .finally(() => { s.pending = null; changed(id); });
    return s.pending;
  }
  // The current board passes its own data in, so it isn't read twice.
  function put(id, b) {
    const h = hubOf(id);
    if (!h || !b) return;
    state.set(id, { data: summarize(h, b, Date.now() / 1000), at: Date.now() / 1000, pending: null });
    changed(id);
  }

  // ---- the words and HTML shared by Home's cards and the rail ----
  // One line for the rail: the next departure, or the next train, and the
  // alerts ({ text, main, alerts, alert }: main and alerts drawn apart, the
  // alerts in amber).
  function line(id) {
    const d = (state.get(id) || {}).data;
    if (!d) return { text: '', main: '', alerts: '', alert: false };
    const nowS = Date.now() / 1000;
    const al = d.alerts ? `${d.alerts} alert${d.alerts === 1 ? '' : 's'}` : '';
    let main = '';
    if (d.deps.length) {
      const r = d.deps[0], c = clockText(r.at);
      main = r.bus ? `${r.plate} ${c.hm}${r.track ? ` · gate ${r.track}` : ''}` : `${r.plate} ${c.hm}${r.track ? ` · track ${r.track}` : ''}`;
    } else if (d.lines.length) {
      const t = d.lines[0].trains[0], m = minsTo(t.time, nowS);
      main = `${LABEL[t.route] || t.route} train ${m <= 0 ? 'now' : `in ${m} min`}`;
    } else if (!al) main = d.down ? 'No live times right now' : 'No departures soon';
    return { text: [main, al].filter(Boolean).join(' · '), main, alerts: al, alert: !!al };
  }
  function depRowHtml(r, nowS) {
    const c = clockText(r.at), m = minsTo(r.at, nowS);
    return `<div class="hc-dep"><div class="hc-t"><b>${esc(c.hm)}</b><small>${m <= 0 ? 'now' : `in ${m} min`}</small></div>
      <div class="hc-d"><span class="plate ${esc(r.plateClass)}">${esc(r.plate)}</span><b>${esc(r.place)}</b><small>${esc(r.line)}${r.late ? ` · <em class="hc-late">${r.late} min late</em>` : ''}</small></div>
      <div class="hc-trk${r.track ? '' : ' wait'}" aria-label="${r.track ? `${r.bus ? 'Gate' : 'Track'} ${esc(r.track)}` : `${r.bus ? 'Gate' : 'Track'} not posted yet`}">${r.track ? esc(r.track) : '–'}</div></div>`;
  }
  // "Uptown and the Bronx" over "1 in 2 min · 2 in 5 · 3 now" (the line's
  // letter only when more than one line runs that way).
  function lineRowHtml(r, nowS) {
    const many = new Set(r.trains.map((t) => t.route)).size > 1;
    const times = r.trains.map((t, i) => {
      const m = minsTo(t.time, nowS), lab = many ? `${esc(LABEL[t.route] || t.route)} ` : '';
      return m <= 0 ? `${lab}now` : `${lab}${many ? 'in ' : ''}${m}${i === 0 || !many ? ' min' : ''}`;
    }).join(' · ');
    return `<div class="hc-line"><span class="hc-bul">${r.routes.map((x) => bullet(x, 'small')).join('')}</span><span class="hc-lt"><b>${esc(r.label)}</b><span class="hc-times">${times}</span></span></div>`;
  }
  // A card's body: next departures or lines, and the first notice in effect.
  function bodyHtml(id) {
    const st = state.get(id) || {}, d = st.data;
    if (!d) return st.failed ? '<p class="hc-wait">No live times right now. Open the board for its timetable.</p>' : '<p class="hc-wait">Loading the next departures…</p>';
    const nowS = Date.now() / 1000;
    const rows = d.deps.map((r) => depRowHtml(r, nowS)).join('') + d.lines.map((r) => lineRowHtml(r, nowS)).join('');
    const none = rows ? '' : `<p class="hc-wait">${d.down ? 'No live times right now: open the board for its timetable.' : 'No departures in the next while.'}</p>`;
    const al = d.alert ? `<p class="hc-al${d.alertUrgent ? ' urgent' : ''}"><span aria-hidden="true">⚠</span> ${noteHtml(d.alert, d.alertUrl)}${d.alerts > 1 ? ` <small>+${d.alerts - 1} more</small>` : ''}</p>` : '';
    return rows + none + al;
  }

  window.BoardSummary = { load, put, get: (id) => (state.get(id) || {}).data || null, line, bodyHtml, bullet, noticeHtml, noteHtml, plainNotice, clockText, on: (f) => subs.add(f), off: (f) => subs.delete(f) };
})();
