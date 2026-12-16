// Airport helper, shared by every hub's board (owner, Nov 25: "the airport tab
// will be a feature at all hubs"). Loaded after the hub's own script, which
// provides HUB_AIR (where the trip starts, its bus plans file, how to reach
// Port Authority and Grand Central), hubAirportOptions(code, nowS) (its own
// trains), hubAirportLoad(), railTo(), lirrArrivalAt(), subwayFromTo(),
// lineName(), loadMtaBusStop()/mtaBusLive, openSheet() and changeOpen.
//
// ---------- airport helper (owner, Nov 24) ----------
// "To the airport": pick JFK, LaGuardia or Newark and see the fastest and
// cheapest ways from Penn right now. The first train is live (the board's
// own LIRR, NJ Transit, Amtrak and subway times); connections are the usual
// times below. Fares only from the official pages, as of Nov 2026: subway and
// local bus $3.00 (MTA, from Jan 4, 2026); LIRR CityTicket $5.25 off-peak,
// $7.25 peak, Penn to Jamaica or Woodside (laguardiaairport.com); AirTrain
// JFK $8.75 (jfkairport.com); Q70 LaGuardia Link free (laguardiaairport.com);
// NJ Transit New York Penn to Newark Airport $17.50 with the AirTrain, and
// Newark Penn to Newark Airport $12.40 with the AirTrain (NJ Transit's rail
// rider guides, fares effective July 1, 2026: below, NJT_FARES); PATH $3.00; NJ Transit local bus one zone $1.90
// (NJ Transit Northern Intrastate fare chart). Update here when fares change.
// Newark Airport Express $23.50 one way (newarkairport.com, Nov 2026).
// MTA express bus $7.25; from the subway or a local bus to an express bus,
// the difference (MTA Passenger Tariff, effective Jan 4, 2026, sections II
// and V; mta.info/document/195636).
const FARES = { subway: 3.00, expressBus: 7.25, cityOff: 5.25, cityPeak: 7.25, airtrainJfk: 8.75, njtEwr: 17.50, njtNewarkEwr: 12.40, path: 3.00, njtBus1: 1.90, ewrExpress: 23.50 };
// NJ Transit's one-way rail fares, effective July 1, 2026, from its rail
// rider guides (content.njtransit.com, sent by the owner, Dec 16: Pascack
// Valley R0010, Main/Bergen County/Port Jervis, Montclair-Boonton R0030,
// Morris & Essex R0040, Raritan Valley R0060, Northeast Corridor R0070,
// North Jersey Coast R0080). The guides price a station to New York (NY),
// Hoboken (HB), Newark (Newark Penn, NP; on the Montclair-Boonton and Morris &
// Essex lines, Newark Broad St, ND) and Newark Airport (NA, its $8.50 access
// fee and the AirTrain included); their "Newark/Hoboken" column is both.
// Bought before boarding; $5 more on the train. Other pairs aren't priced.
// Each row: station codes, then NY HB NP ND NA (- where not given).
const NJT_FARE_ROWS = `
WR 6.60 5.05 - - -|TE 8.15 6.05 - - -|EX,AS 8.75 6.60 - - -|NH,RG 9.40 7.85 - - -|OD 10.30 9.10 - - -|EN 11.20 9.70 - - -
WW,HD 11.55 9.75 - - -|WL,PV,ZM,PQ,NN,SV 11.55 9.75 - - -
RF 6.60 5.05 - - -|WM,GD 8.15 6.05 - - -|PL 8.75 6.60 - - -|BF,FZ 9.40 7.85 - - -|GK 11.20 9.70 - - -
SE 5.05 3.65 5.05 - 17.50|LN 6.30 4.20 - - -|DL 6.60 5.05 - - -|PS 8.15 6.05 - - -|IF 8.75 6.60 - - -|RN 9.40 7.85 - - -
HW 10.30 9.10 - - -|RS 11.20 9.70 - - -|RW 11.80 10.95 - - -|UF,WK 13.05 11.00 - - -|AZ 14.30 11.00 - - -|RY,17 14.80 11.00 - - -
MZ,SF,XG,TC 14.80 11.00 - - -|RM 16.30 12.50 - - -|CW 17.80 14.00 - - -|CB 19.30 15.50 - - -|MD 20.30 16.50 - - -|OS 21.80 18.00 - - -|PO 24.05 20.25 - - -
WT,BM,GG 8.15 6.05 - 2.65 -|MC,WA,WG,UM 8.75 6.60 - 2.65 -|MS,HS,UV 9.40 7.85 - 3.65 -|FA 11.20 9.70 - 5.05 -|23,MV 11.80 10.95 - 6.05 -
LP 13.05 11.80 - 6.60 -|TO 14.30 12.75 - 8.15 -|BN,ML 17.00 13.35 - 10.95 -|DV,TB 18.25 14.30 - 11.20 -|DO 18.50 14.30 - 11.80 -|HV,HP,NT,OL,HQ 19.50 14.60 - 11.80 -
ND 6.30 4.20 - - -|EO,BU,OG 8.15 6.05 - 2.65 -|HI,MT,SO 8.75 6.60 - 2.65 -|MW 9.40 7.85 - 3.65 -|MB,RT 10.30 9.10 - 4.50 -|ST 11.80 10.95 - 6.05 -
CM 13.05 11.80 - 6.60 -|MA 14.30 12.75 - 8.15 -|CN 14.85 13.05 - 9.10 -|MR,MX 17.00 13.35 - 10.95 -
NV 11.80 10.95 - 6.05 -|MH 13.05 11.80 - 6.60 -|BY 14.30 12.75 - 8.15 -|GI 14.85 13.05 - 9.10 -|SG,GO,LY 17.00 13.35 - 10.95 -|BI,BV 18.25 14.30 - 11.20 -|FH 18.50 14.30 - 11.80 -|PC,GL 19.50 14.60 - 11.80 -
US 8.75 3.65 3.65 - -|RL 9.40 4.20 4.20 - -|XC 10.30 5.05 5.05 - -|GW,WF 11.20 6.05 6.05 - -|FW 11.80 6.60 6.60 - -|NE 13.05 7.85 7.85 - -|PF 14.30 9.10 9.10 - -
DN 14.85 9.70 9.70 - -|BK 17.00 11.80 11.80 - -|BW 17.95 12.75 12.75 - -|SM,RA 18.50 13.35 13.35 - -|OR,WH 19.50 14.30 14.30 - -|ON,AN,HG 19.75 14.60 14.60 - -
NY - 6.30 6.30 - 17.50|NP 6.30 4.20 - - 12.40|NA 17.50 12.40 12.40 - -|NZ,EZ 8.75 3.65 3.65 - 12.40|LI 10.30 5.05 5.05 - 13.80|RH 11.20 6.05 6.05 - 14.80|MP 13.05 7.85 7.85 - 16.60
MU 14.30 9.10 9.10 - 17.85|ED 16.10 10.95 10.95 - 19.70|NB,JA 17.00 11.80 11.80 - 20.55|PJ 19.50 14.30 14.30 - 23.05|PR 21.60 16.40 16.40 - 25.15|HL 19.75 14.60 14.60 - 23.35|TR 20.35 15.15 15.15 - 23.90
AV 11.80 6.60 6.60 - 15.35|WB 13.05 7.85 7.85 - 16.60|PE 14.85 9.70 9.70 - 18.45|CH 16.10 10.95 10.95 - 19.70|AM 17.95 12.75 12.75 - 21.50|HZ 18.25 13.05 13.05 - 21.80
MI 18.50 13.35 13.35 - 22.10|RB,LS 19.50 14.30 14.30 - 23.05|LB,EL,AH,AP,BB 19.75 14.60 14.60 - 23.35|BS,LA,SQ,PP,BH 20.35 15.15 15.15 - 23.90`;
const NJT_FARES = (() => {
  const m = new Map(), cols = ['NY', 'HB', 'NP', 'ND', 'NA'];
  for (const row of NJT_FARE_ROWS.trim().split(/[|\n]/)) {
    const [codes, ...v] = row.trim().split(/\s+/);
    for (const c of codes.split(',')) cols.forEach((t, i) => { if (v[i] !== '-') m.set(`${c}|${t}`, Number(v[i])); });
  }
  return m;
})();
// The one-way fare between two NJ Transit stations (codes), or null.
const njtFare = (a, b) => NJT_FARES.get(`${a}|${b}`) ?? NJT_FARES.get(`${b}|${a}`) ?? null;
// When TrainTime doesn't answer: the MTA's own fare charts (sent by the
// owner, Dec 16): the LIRR's station fares (mta.info/document/194866, from
// Jan 4, 2026), Metro-North's to and from Grand Central and Harlem-125 St
// (194931; the New Haven Line's, 194941, its Connecticut stations from July 1,
// 2026) and between two other stations (194936; the New Haven Line's, 194946,
// from July 1, 2026). A station's zone (by TrainTime's code), then the
// one-way adult fare between the two zones, peak and off-peak. Within the LIRR's
// zones 4-14 one fare at any time (the chart's note); Metro-North's fares
// between two stations outside zone 1 are one fare at any time, and only along
// one line (the Hudson, the Harlem, the New Haven and its branches); other
// pairs aren't priced. The charts have no CityTicket.
const RAIL_ZONE_ROWS = {
  lirr: '1:NYK,GCT,ATL,NAV,ENY,HPA,LIC,WDD,FHL,KGN,SSM 3:JAM,LMR,LTN,ROS,HOL,QVG,SAB,FLS,MHL,BDY,ADL,BSD,DGL,LNK 4:GBN,HWT,WMR,CHT,LCE,IWD,FRY,LYN,VSM,WWD,MVN,LVW,HGN,WHD,SMR,NBD,GCY,CLP,HEM,EMT,BRS,FPK,NHP,MAV,MIN,EWN,GNK,MHT,PDM,PWS 7:CAV,ERY,ODE,IPK,LBH,RVC,BWN,FPT,MRK,BMR,WGH,SFD,MQA,MPK,CPL,WBY,HVL,BPG,FMD,SYT,ABT,RSN,GVL,GHD,SCF,GST,GCV,LVL,OBY 9:AVL,CPG,LHT,BTA,PLN,WYD,DPK,CSH,HUN,GWN,NPT 10:BSR,ISP,GRV,ODL,SVL,PGE,BWD,CI,RON,MFD,KPK,STN,SJM,BK,PJN 12:BPT,MSY,SPK,YPK 14:WHN,HBY,SHN,BHN,EHN,AGT,MTK,RHD,MAK,SHD,GPT',
  mnr: '1:0NY,0HL 2:0YS,0MH,0UH,0MB,0DV,0RV,1ML,1TR,1FO,1BG,1WG,1WN,1WF 3:0LU,0YK,0GD,0GY,1MW,1FW,1BX,1TK,1CW 4:0HS,0DF,0AR,0IV,1SC,1HA,1WP,1NW 5:0TT,0PM,0SB,0OS,0HM,1VA,1MP,1HN,1PV,1CQ 6:0CT,0PE,1MK,1BH,1KA,1GO 7:0MN,0GA,0CS,1PY,1CF,1BW,1BR 8:0BC,0NM,1PA,1PW,1AT 9:0PO,1WI,1DO 10:1TM,1WA 11:1FO 12:2ME,2PH,2NR 13:2LA,2MA,2HS 14:2RY,2PC 15:2GN,2CC,2RS,2OG 16:2SM,2NO,2DA,2RO 17:2SN,2EN 18:2WP,2GF,2SP,2FF,2FM 19:2BP 20:2SR,2MI 21:2WH,2NH,2SS 31:3GB,3SD,3TH,3NC 41:4M7,4WI,4CA 42:4BV,4RD,4BE,4DN 51:5DB,5AN,5SY,5BF,5NG,5WB',
};
// LIRR: zone -> peak, then off-peak, to zones 1 3 4 7 9 10 12 14.
const LIRR_ZONE_FARE_ROWS = `
1 7.25 7.25 13.50 15.25 18.25 21.50 25.50 33.00 / 5.25 5.25 10.00 11.25 13.50 16.00 18.75 24.50
3 7.25 6.00 9.00 10.75 13.25 16.50 22.00 28.25 / 5.25 4.50 6.75 8.00 9.75 12.25 16.25 21.00
4 13.50 9.00 3.75 3.75 6.50 8.25 12.25 19.50 / 10.00 6.75 3.75 3.75 6.50 8.25 12.25 19.50
7 15.25 10.75 3.75 3.75 3.75 6.50 10.75 18.00 / 11.25 8.00 3.75 3.75 3.75 6.50 10.75 18.00
9 18.25 13.25 6.50 3.75 3.75 3.75 8.25 14.75 / 13.50 9.75 6.50 3.75 3.75 3.75 8.25 14.75
10 21.50 16.50 8.25 6.50 3.75 3.75 3.75 10.50 / 16.00 12.25 8.25 6.50 3.75 3.75 3.75 10.50
12 25.50 22.00 12.25 10.75 8.25 3.75 3.75 7.25 / 18.75 16.25 12.25 10.75 8.25 3.75 3.75 7.25
14 33.00 28.25 19.50 18.00 14.75 10.50 7.25 3.75 / 24.50 21.00 19.50 18.00 14.75 10.50 7.25 3.75`;
// Metro-North: zone -> peak/off-peak to and from zone 1 (Grand Central, Harlem-125 St).
const MNR_GCT_FARES = '1:7.25/5.25 2:7.25/5.25 3:12.50/9.25 4:13.75/10.25 5:16.00/11.75 6:19.00/14.00 7:21.75/16.00 8:25.00/18.50 9:28.25/21.00 10:29.75/22.00 '
  + '11:7.25/5.25 12:12.25/9.00 13:13.75/10.25 14:15.00/11.00 15:16.00/11.75 16:17.75/13.25 17:19.00/14.00 18:20.75/15.25 19:22.75/16.75 20:24.25/18.00 21:27.25/20.25 31:17.75/13.25 41:19.75/14.50 42:20.75/15.25 51:24.25/18.00';
// Metro-North between two stations outside zone 1: zone -> one-way to each zone
// of its chart (the Hudson and Harlem lines' 2-10; the New Haven Line's 11-21,
// 31, 41, 42, 51; - where the chart has none).
const MNR_INTER_ROWS = `
2 3.50 3.50 4.50 6.25 8.75 12.50 15.75 18.25 19.50
3 3.50 3.50 3.50 5.50 8.00 9.75 14.25 16.75 17.25
4 4.50 3.50 3.50 3.50 6.50 8.50 12.50 15.00 15.75
5 6.25 5.50 3.50 3.50 3.50 7.25 9.00 13.00 14.00
6 8.75 8.00 6.50 3.50 3.50 3.50 7.25 9.00 10.75
7 12.50 9.75 8.50 7.25 3.50 3.50 4.50 7.00 8.00
8 15.75 14.25 12.50 9.00 7.25 4.50 3.50 4.50 5.00
9 18.25 16.75 15.00 13.00 9.00 7.00 4.50 3.50 3.50
10 19.50 17.25 15.75 14.00 10.75 8.00 5.00 3.50 3.50
11 - 3.50 4.50 5.75 6.00 7.25 8.50 10.25 12.00 13.50 16.50 7.25 9.00 11.75 14.50
12 3.50 3.50 3.50 4.25 5.75 7.25 8.50 10.25 12.00 13.50 16.50 7.25 9.00 10.25 13.75
13 4.50 3.50 3.50 4.25 4.50 6.00 7.25 8.75 10.50 12.00 15.00 6.00 7.50 9.00 13.00
14 5.75 4.25 4.25 3.50 4.25 5.75 7.00 8.50 10.00 11.50 14.50 5.75 7.25 8.50 12.25
15 6.00 5.75 4.50 4.25 3.50 3.50 4.25 5.50 7.25 8.75 11.75 3.50 4.75 7.00 9.25
16 7.25 7.25 6.00 5.75 3.50 3.50 3.50 3.50 5.50 7.00 9.50 3.50 4.25 5.75 7.75
17 8.50 8.50 7.25 7.00 4.25 3.50 3.50 3.50 4.50 5.50 8.50 4.25 3.50 4.25 7.25
18 10.25 10.25 8.75 8.50 5.50 3.50 3.50 3.50 3.50 4.25 6.50 5.50 4.25 6.00 6.00
19 12.00 12.00 10.50 10.00 7.25 5.50 4.50 3.50 - 3.50 4.50 7.00 5.50 7.25 3.50
20 13.50 13.50 12.00 11.50 8.75 7.00 5.50 4.25 3.50 3.50 4.25 7.50 6.00 7.50 3.50
21 16.50 16.50 15.00 14.50 11.75 9.50 8.50 6.50 4.50 4.25 3.50 10.25 8.50 10.50 7.25
31 7.25 7.25 6.00 5.75 3.50 3.50 4.25 5.50 7.00 7.50 10.25 3.50 5.50 7.00 9.25
41 9.00 9.00 7.50 7.25 4.75 4.25 3.50 4.25 5.50 6.00 8.50 5.50 3.25 3.25 8.50
42 11.75 10.25 9.00 8.50 7.00 5.75 4.25 6.00 7.25 7.50 10.50 7.00 3.25 3.25 10.50
51 14.50 13.75 13.00 12.25 9.25 7.75 7.25 6.00 3.50 3.50 7.25 9.25 8.50 10.50 3.25`;
const RAIL_CHART = (() => {
  const zones = {};
  for (const [rr, rows] of Object.entries(RAIL_ZONE_ROWS)) {
    const m = (zones[rr] = new Map());
    for (const part of rows.split(' ')) {
      const [z, codes] = part.split(':');
      for (const c of codes.split(',')) m.set(c, [...(m.get(c) || []), Number(z)]);
    }
  }
  const fares = new Map(); // "rr|zone|zone" -> { peak, off }
  const LIRR_COLS = [1, 3, 4, 7, 9, 10, 12, 14];
  for (const row of LIRR_ZONE_FARE_ROWS.trim().split('\n')) {
    const [a, b] = row.split(' / '), [z, ...pk] = a.trim().split(/\s+/), off = b.trim().split(/\s+/);
    LIRR_COLS.forEach((c, i) => fares.set(`lirr|${z}|${c}`, { peak: Number(pk[i]), off: Number(off[i]) }));
  }
  for (const part of MNR_GCT_FARES.split(' ')) {
    const [z, v] = part.split(':'), [peak, off] = v.split('/').map(Number);
    fares.set(`mnr|1|${z}`, { peak, off });
    fares.set(`mnr|${z}|1`, { peak, off });
  }
  const HH = [2, 3, 4, 5, 6, 7, 8, 9, 10], NH = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 31, 41, 42, 51];
  for (const row of MNR_INTER_ROWS.trim().split('\n')) {
    const [z, ...v] = row.trim().split(/\s+/);
    (Number(z) < 11 ? HH : NH).forEach((c, i) => { if (v[i] !== '-') fares.set(`mnr|${z}|${c}`, { peak: Number(v[i]), off: Number(v[i]) }); });
  }
  return { zones, fares };
})();
// A Metro-North station's line, for the fares between two stations outside
// zone 1: TrainTime's codes start 0 on the Hudson, 1 on the Harlem, 2-5 on the
// New Haven Line and its branches (Fordham, in both, is zone 11 on the New Haven).
const mnrLineOf = (code, z) => (z >= 11 ? 'nh' : code[0]);
// The chart's one-way fare between two stations (TrainTime's codes): { peak,
// off, city: false, chart: true }, or null.
function railChartFare(a, b) {
  for (const rr of ['lirr', 'mnr']) {
    const Z = RAIL_CHART.zones[rr], za = Z.get(a), zb = Z.get(b);
    if (!za || !zb) continue;
    for (const x of za) for (const y of zb) {
      if (rr === 'mnr' && x !== 1 && y !== 1 && mnrLineOf(a, x) !== mnrLineOf(b, y)) continue;
      const f = RAIL_CHART.fares.get(`${rr}|${x}|${y}`);
      if (f) return { ...f, city: false, chart: true };
    }
  }
  return null;
}
// LIRR and Metro-North fares: the railroads' own, from the MTA's TrainTime
// (the same source as the board's trains), one-way adult, CityTicket where it
// applies (within the city); else the MTA's fare charts (railChartFare, above).
// Cached for the visit. null while loading.
const railFares = new Map(); // "from|to" -> { peak, off, city } | 'loading' | null
function railFare(from, to) {
  if (!from || !to) return null;
  const k = `${from}|${to}`;
  const c = railFares.get(k);
  if (c !== undefined) return c === 'loading' ? null : c;
  railFares.set(k, 'loading');
  fetch(`https://backend-unified.mylirr.org/fares?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&time=${Math.floor(Date.now() / 1000)}`, { headers: { 'accept-version': '3.0' } })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
      const f = ((d && d.fares) || []).filter((x) => x.ticket_type === 'ONE_WAY' && x.rider_category !== 'REDUCED');
      const pick = (re) => f.find((x) => re.test(x.ticket_name));
      const peak = pick(/^CityTicket Peak$/i) || pick(/^Peak$/i), off = pick(/^CityTicket Off-Peak$/i) || pick(/^Off-Peak$/i);
      // (No fare from TrainTime: the MTA's fare charts, railChartFare.)
      railFares.set(k, peak || off ? { peak: (peak || off).cost / 100, off: (off || peak).cost / 100, city: /City/i.test((peak || off).ticket_name) } : railChartFare(from, to));
      if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport();
      // (Where to's railroad ways too: board/where.js.)
      if (typeof whereShown === 'function' && whereShown()) renderWhere();
    });
  return null;
}
// Outbound peak (leaving the city 4-8 PM on weekdays), when a train's own flag isn't known.
const peakOut = (t) => { const d = nyDayAt(t); return d.day === 'weekday' && d.mins >= 16 * 60 && d.mins < 20 * 60; };
const railCost = (f, peak) => (f ? (peak ? f.peak : f.off) : null);
const railFareText = (f, peak, rr, to) => (f ? `${money(railCost(f, peak))} ${rr}${f.city ? ' CityTicket' : ''}${peak ? ' (peak)' : ''}` : `${rr} fare to ${to}`);

// Usual minutes for the parts that aren't live (connections, rail rides).
const AIR_MIN = {
  lirrJamaica: 20, lirrWoodside: 11, njtEwr: 24, amtrakEwr: 18,
  airtrainJfkWait: 4, airtrainJfkRide: 8, airtrainEwrWait: 3, airtrainEwrRide: 10,
  q70FromJacksonHts: 12, q70FromWoodside: 16, change: 3, // (the Q70's wait: board/airport-hubs.js legBus)
  // PATH: Penn to the 33 St station, 33 St to Journal Square (direct / via
  // Hoboken at night and weekends), Journal Square to Newark; then a NJ
  // Transit train (one stop) or the 62 bus from Newark Penn.
  walkToPath: 5, pathJsq: 17, pathJsqViaHob: 26, pathNewark: 11, pathNewarkWait: 5, pathNewarkWaitNight: 15,
  njtNewarkWait: 8, njtNewarkWaitNight: 20, njtNewarkEwr: 6, bus62Wait: 8, bus62Ride: 20,
  // Grand Central to Harlem-125 St by Metro-North (timetable: 10-11 min), the
  // walk from its Park Av station to the M60 at Lexington Av, and the 4/5 to 125 St.
  mnrHarlem: 11, walkHarlemLex: 3, lexTo125: 9,
};
const AIRPORTS = [['JFK', 'Queens'], ['LGA', 'LaGuardia'], ['EWR', 'Newark'], ['ISP', 'Islip'], ['SWF', 'Stewart']];
let airportPick = 'JFK';
try { airportPick = localStorage.getItem('airport') || 'JFK'; } catch {}
if (!AIRPORTS.some(([c]) => c === airportPick)) airportPick = 'JFK';
const money = (x) => `$${x.toFixed(2)}`;
const hm = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`; };
const minsText = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);
const airPl = (txt, cls) => `<span class="pl ${cls}">${txt}</span>`;
// Live NJ Transit departures at one bus stop (relay /njt-bus-stop), 30 s fresh.
const NEWARK_PENN_62_STOP = '18835'; // Raymond Blvd bus lanes, gates 2A and 3A
const njtStopLive = new Map(); // stop -> { at, trips }
const njtStopLoading = new Set();
function loadNjtStop(stop) {
  const cur = njtStopLive.get(stop);
  if (njtStopLoading.has(stop) || (cur && Date.now() - cur.at < 30000) || !window.PENN_RELAY) return;
  njtStopLoading.add(stop);
  fetch(`${window.PENN_RELAY}/njt-bus-stop?stop=${stop}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => { njtStopLive.set(stop, { at: Date.now(), trips: (d && d.DVTrip) || [] }); })
    .catch(() => { njtStopLive.set(stop, { at: Date.now(), trips: (cur && cur.trips) || [] }); })
    .finally(() => { njtStopLoading.delete(stop); if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); });
}
// As [{ route, sign, at (epoch s), late, gate, live }], soonest first.
function njtStopBuses(stop) {
  loadNjtStop(stop);
  const cur = njtStopLive.get(stop);
  if (!cur) return [];
  const nowS = Date.now() / 1000, now = nyNow().mins;
  const clockMin = (re, x) => { const c = re.exec(x || ''); return c ? (+c[1] % 12) * 60 + +c[2] + (/pm/i.test(c[3]) ? 720 : 0) : null; };
  return cur.trips.map((x) => {
    const t = clockMin(/(\d+):(\d+)\s*(AM|PM)/i, x.departuretime);
    const st = clockMin(/(\d+):(\d+):\d+\s*(AM|PM)/i, x.sched_dep_time);
    if (t == null) return null;
    let inMin = (t - now + 1440) % 1440;
    if (inMin > 1200) return null; // just left
    let late = st != null ? (t - st + 1440) % 1440 : 0;
    if (late > 720) late = 0;
    return { route: String(x.public_route || ''), sign: String(x.header || ''), at: nowS - (nowS % 60) + inMin * 60, late, gate: String(x.lanegate || '').split('_')[0], live: !!x.vehicle_id && x.vehicle_id !== 'EMPTY' };
  }).filter(Boolean).sort((a, b) => a.at - b.at);
}
// From Newark Penn, once PATH gets you there: one stop on NJ Transit to the
// airport (with the AirTrain), or the 62 bus (live from NJ Transit at its
// stop). Shared by every hub (owner, Nov 25: no hub gets better information).
// `before`: the legs up to Newark Penn; `paid`: fare so far; `paidText`: what for.
// `live`: false when the PATH train is estimated rather than live.
function newarkPennOptions(before, atNewark, night, paid, paidText, live) {
  const out = [];
  const tr = atNewark + (AIR_MIN.change + (night ? AIR_MIN.njtNewarkWaitNight : AIR_MIN.njtNewarkWait)) * 60;
  out.push({ at: tr + (AIR_MIN.njtNewarkEwr + AIR_MIN.change + AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60, fare: paid == null ? null : paid + FARES.njtNewarkEwr, live,
    fareText: paidText === 'PATH' ? undefined : paid == null ? `${paidText} fares, plus ${money(FARES.njtNewarkEwr)} NJ Transit with the AirTrain` : `${money(paid + FARES.njtNewarkEwr)} one way (${paidText} + NJ Transit with the AirTrain)`,
    legs: [...before, [tr, `${airPl('NJ Transit', 'p-njt')} at Newark Penn, one stop to Newark Airport`], [tr + (AIR_MIN.njtNewarkEwr + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] });
  // The 62: NJ Transit's own departures at Newark Penn (stop 18835) when in.
  const ready62 = atNewark + AIR_MIN.change * 60;
  const b62 = njtStopBuses(NEWARK_PENN_62_STOP).find((x) => x.route === '62' && /AIRPORT/i.test(x.sign) && x.at >= ready62);
  const bus = b62 ? b62.at : ready62 + AIR_MIN.bus62Wait * 60;
  const gate = b62 && b62.gate ? b62.gate : night ? '2A' : '3A';
  out.push({ at: bus + AIR_MIN.bus62Ride * 60, fare: paid == null ? null : paid + FARES.njtBus1, live, fareText: paid == null ? `${paidText} fares, plus ${money(FARES.njtBus1)} for the bus (one zone)` : `${money(paid + FARES.njtBus1)} one way (${paidText} + one-zone bus fare)`,
    legs: [...before, [bus, `${airPl('62 bus', 'p-njt')} at Newark Penn (Raymond Blvd, gate ${esc(gate)}) to your terminal${b62 ? (b62.live ? ` · <span class="sb-live">live</span>${b62.late >= 2 ? ` <span class="bus-late">${b62.late} min late</span>` : ''}` : ' (scheduled)') : ', about every 20 min'}`]] });
  return out;
}

// ---------- buses to JFK and LaGuardia (owner, Nov 25) ----------
// docs/airport-buses.json (scripts/build-airport-buses.py): for each MTA bus
// route to the airport, the subway ride from Penn to a stop of that bus, and
// the bus to the airport (JFK: Lefferts Blvd AirTrain, free from there to every
// terminal, or Terminal 8; LaGuardia: Terminals B and C). Subway and bus are a
// free transfer: $3.00 in all (the Q70 LaGuardia Link is free anyway). The
// first train is live when the board lists it; the bus is live (MTA Bus Time).
let airportBuses;          // undefined: not loaded; null: couldn't load
let airportBusesLoading = null;
const loadAirportBuses = () => airportBusesLoading || (airportBusesLoading = fetch(HUB_AIR.buses).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { airportBuses = d; if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }));
const titleCase = (x) => String(x).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bAv\b/g, 'Av').replace(/\bRd\b/g, 'Rd');
// At night (9 PM to 6 AM, by when you reach the stop) the bus's timetable
// (plan.late, scripts/build-airport-buses.py): its next departure at or after
// `t` (epoch s), or null when none leaves within the hour. Buses run less often
// at night, or not at all, and the live data doesn't look far enough ahead for
// a long ride to the stop (Dec 15: Flatbush Av at 11:20 PM, 80 min from the
// bus, had no way to LaGuardia). By day, or with no timetable: undefined (the
// usual wait, half the bus's daytime gap).
function lateBusAt(p, t) {
  if (!p.late || typeof nyDayAt !== 'function' || typeof subSched !== 'function') return undefined;
  const at = nyDayAt(t);
  if (at.mins >= 360 && at.mins < 1260) return undefined;
  const mid = t - (t % 60) - at.mins * 60; // that day's midnight
  let best = Infinity;
  // Yesterday's buses after midnight, today's, and tomorrow's early ones.
  for (let off = -1; off <= 1; off++) {
    const day = mid + off * 86400;
    for (const m of p.late[subSched(nyDayAt(day + 43200))] || []) {
      const e = day + m * 60;
      if (e >= t && e < best) best = e;
    }
  }
  return best - t <= 3600 ? best : null;
}
function airportBusOptions(code, nowS) {
  if (code !== 'JFK' && code !== 'LGA') return [];
  loadAirportBuses();
  if (!airportBuses) return [];
  const names = airportBuses.names || {};
  const term = code === 'LGA' && lgaTerminal !== 'any' ? `Terminal ${lgaTerminal}` : null;
  const out = [];
  for (const p of airportBuses.plans.filter((x) => x.airport === code)) {
    // Where it drops you, and the ride there (LaGuardia: your terminal, if picked).
    const stops = Object.entries(p.to);
    const pick = term ? stops.find(([k]) => k === term) : stops.sort((a, b) => a[1] - b[1])[0];
    if (!pick) continue;
    const [alight, ride] = pick;
    const legs = [];
    let t = nowS;
    let live = false;
    // A line that isn't running now, by the timetable (unless a live train
    // says otherwise: the 5 from 3 Av-149 St late at night): the plan's
    // late-night way instead (2 and 4 for the 5). (Dec 12.) The bus then
    // comes from the timetable at night (lateBusAt); a file from before it
    // had one: only with a live bus to meet.
    const off = (sub) => typeof lineOffNow === 'function' && sub.some((l, i) => !(i === 0 && subwayFromTo(l.route, l.from, l.to, nowS)) && lineOffNow(l.route, l.from, l.to));
    let sub = p.subway, nightWay = false;
    if (off(sub)) {
      if (!p.night || off(p.night.subway)) continue;
      sub = p.night.subway; nightWay = true;
    }
    sub.forEach((l, i) => {
      const tr = i === 0 ? subwayFromTo(l.route, l.from, l.to, nowS) : null;
      if (i === 0 && tr) { t = tr.time; live = true; } else t += (i === 0 ? 4 : 3 + 4) * 60;
      // (Step-free mode: a station on the way that isn't step-free says so.)
      legs.push([t, `${lineName(l.route)} to ${esc(names[l.to] || l.to)}${typeof stepFreeLegHtml === 'function' ? stepFreeLegHtml(l.route, l.from, l.to, (x) => names[x] || stationName(x) || x) : ''}`]);
      t += l.mins * 60;
    });
    t += p.walk * 60;
    // The bus: live from MTA Bus Time when it's in, else the usual wait (at
    // night, the timetable's next bus).
    loadMtaBusStop(p.board);
    const lb = mtaBusLive.get(p.board);
    const want = String(p.route).toUpperCase();
    const next = lb && lb.buses ? lb.buses.filter((b) => String(b.line).toUpperCase() === want && b.at && Date.parse(b.at) / 1000 >= t)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] : null;
    const sched = next ? undefined : lateBusAt(p, t);
    if (sched === null || (nightWay && !next && !p.late)) continue; // (no bus within the hour, by the timetable)
    const busAt = next ? Date.parse(next.at) / 1000 : sched || t + (p.gap / 2) * 60;
    const late = next && next.aimed ? Math.round((Date.parse(next.at) - Date.parse(next.aimed)) / 60000) : 0;
    // LaGuardia with no terminal picked: the bus serves both B and C.
    const both = code === 'LGA' && !term && stops.length > 1 ? `LaGuardia, Terminals ${stops.map(([k]) => k.replace('Terminal ', '')).sort().join(' and ')}` : '';
    const where = both || (alight === 'Lefferts Blvd AirTrain' ? 'Lefferts Blvd AirTrain station' : `${code === 'JFK' ? 'JFK ' : ''}${alight}`);
    legs.push([busAt, `${airPl(esc(p.route), 'p-mtabus')} from ${esc(titleCase(p.boardName))} to ${esc(where)}${next ? ` · <span class="sb-live">live</span>${late >= 2 ? ` <span class="bus-late">${late} min late</span>` : ''}` : sched ? ', by the timetable' : `, about every ${p.gap} min`}`]);
    let at = busAt + ride * 60;
    if (p.airtrain) { legs.push([at, `${airPl('AirTrain', 'p-air')} to your terminal (free from here)`]); at += p.airtrain * 60; }
    // (No subway first: the bus from right here, Jackson Hts' Q70. The Q70 is free.)
    const free = /^Q70/i.test(p.route), bare = !p.subway.length;
    const fare = free && bare ? 0 : FARES.subway;
    const fareText = bare ? (free ? 'Free (the Q70 LaGuardia Link)' : `${money(FARES.subway)} one way (the bus)`) : `${money(FARES.subway)} one way (subway, free transfer to the bus)`;
    out.push({ at, fare, fareText, legs, live: live || (bare && !!next), term: both ? null : alight.startsWith('Terminal') ? alight : null,
      only: code === 'JFK' && alight === 'Terminal 8' ? 'Terminal 8 only' : '' });
  }
  // The quickest two (a third if it's a different kind of trip).
  return out.sort((a, b) => a.at - b.at).slice(0, 2);
}

// ---------- LaGuardia terminals and airlines ----------
// From LaGuardia Airport's own website (Nov 25, 2026): Terminal B serves Air
// Canada, American, Frontier, JetBlue, Porter, Southwest and United; Terminal C
// is Delta's. Terminal A has no passenger flights (private aviation only; Spirit
// has ceased operations). Every LaGuardia bus serves Terminals B and C.
const LGA_AIRLINES = [['Air Canada', 'B'], ['American Airlines', 'B'], ['Delta', 'C'], ['Frontier Airlines', 'B'], ['JetBlue', 'B'], ['Porter Airlines', 'B'], ['Southwest Airlines', 'B'], ['United Airlines', 'B']];
let lgaTerminal = 'any', lgaAirline = '';
try { lgaTerminal = localStorage.getItem('lgaTerminal') || 'any'; lgaAirline = localStorage.getItem('lgaAirline') || ''; } catch {}
let lgaPicking = false;
function lgaPickerHtml() {
  if (lgaPicking) {
    return `<p class="am-label">Which airline?</p><ul class="am-list">${LGA_AIRLINES.map(([a, t]) => `<li><button type="button" data-lga-airline="${esc(a)}" data-lga-term="${t}">${esc(a)}<b>Terminal ${t}</b></button></li>`).join('')}</ul>
      <p class="am-note">From LaGuardia Airport's website. Not listed? Check your boarding pass. Terminal A has no passenger flights.</p>`;
  }
  const saved = lgaAirline && lgaTerminal !== 'any' ? `<div class="am-saved"><span>Flying <b>${esc(lgaAirline)}</b> · Terminal ${esc(lgaTerminal)}</span><button type="button" data-lga-change>Change</button></div>` : '';
  return saved || `<p class="am-label">Terminal</p><div class="am-row">${['any', 'B', 'C'].map((t) => `<button type="button" class="am-chip" data-lga-term="${t}" aria-pressed="${lgaTerminal === t}">${t === 'any' ? 'Any' : t}</button>`).join('')}<button type="button" class="am-link" data-lga-change>Not sure?</button></div>`;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-lga-airline]');
  const t = e.target.closest('[data-lga-term]');
  const c = e.target.closest('[data-lga-change]');
  if (!a && !t && !c) return;
  if (c) lgaPicking = true; // "Not sure?" or "Change": the airline list
  else { lgaTerminal = t.dataset.lgaTerm; lgaAirline = a ? a.dataset.lgaAirline : ''; lgaPicking = false; }
  try { localStorage.setItem('lgaTerminal', lgaTerminal); localStorage.setItem('lgaAirline', lgaAirline); } catch {}
  renderAirport();
});

// ---------- Newark Airport Express (Coach USA) ----------
// docs/ewr-express.json (scripts/build-ewr-express.py, from Coach USA's
// timetable): departures from Port Authority Bus Terminal to Terminals B, C, A.
// Scheduled times (Coach USA publishes no live data).
let ewrExpress;
let ewrExpressLoading = null;
const loadEwrExpress = () => ewrExpressLoading || (ewrExpressLoading = fetch('ewr-express.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { ewrExpress = d; if (typeof renderHubBuses === 'function') renderHubBuses(); if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }));
if (HUB.buses) setTimeout(loadEwrExpress, 1500); // the bus panel's Newark Airport Express rows
// Departures from one pickup ('days' Port Authority, 'gct' Grand Central,
// 'bp' Bryant Park) from minute `from` (minutes since today's midnight):
// [{ m, term: { A, B, C } }], soonest first.
function ewrTimes(key, from, n = 1) {
  if (!ewrExpress || !ewrExpress[key]) return [];
  const k = { weekday: 'wk', saturday: 'sa', sunday: 'su' };
  const times = ewrExpress[key];
  const today = nyNow(), yest = nyNow(-1), tom = nyNow(1);
  // (Times past midnight belong to the day before's schedule.)
  const list = [
    ...(times[k[yest.day]] || []).filter(([m]) => m >= 1440).map(([m, t]) => [m - 1440, t]),
    ...(times[k[today.day]] || []),
    ...(times[k[tom.day]] || []).map(([m, t]) => [m + 1440, Object.fromEntries(Object.entries(t).map(([x, v]) => [x, v + 1440]))]),
  ];
  return list.filter(([m]) => m >= from).sort((a, b) => a[0] - b[0]).slice(0, n).map(([m, term]) => ({ m, term }));
}
// The pickups this hub can walk to, with the minutes: the hub's own setting
// (Penn: Port Authority; Grand Central: 41 St), or every pickup within about
// 15 minutes' walk ('near': Times Square has Port Authority and Bryant Park).
const EWR_NEAR_M = 900; // about a 15-minute walk
function ewrPickups() {
  const st = (ewrExpress && ewrExpress.stops) || {};
  if (HUB_AIR.ewrFrom !== 'near') return [{ key: HUB_AIR.ewrFrom, walk: HUB_AIR.ewrWalk, text: HUB_AIR.ewrWalkText, name: HUB_AIR.ewrStop }];
  return Object.entries(st).filter(([, x]) => distM(HUB.ll, x.ll) <= EWR_NEAR_M).map(([key, x]) => {
    const walk = walkMin(HUB.ll, x.ll);
    const here = distM(HUB.ll, x.ll) < 250;
    return { key, walk, name: x.name, text: `${here ? 'Go to' : 'Walk to'} the Newark Airport Express stop at ${x.name}${x.side ? ` (${x.side} side)` : ''}${here ? '' : `, about ${walk} min`}` };
  });
}
const ewrWhereBtn = (key) => ` <button type="button" class="al-map" data-ewrmap="${esc(key)}">Where to board</button>`;
function ewrExpressOptions(nowS) {
  loadEwrExpress();
  if (!ewrExpress) return [];
  const midnight = nowS - nyNow().mins * 60 - (nowS % 60);
  const out = [];
  for (const pk of ewrPickups()) {
    const next = ewrTimes(pk.key, (nowS - midnight) / 60 + pk.walk)[0];
    if (!next) continue;
    const { m, term } = next;
    const first = Math.min(...Object.values(term));
    const order = Object.entries(term).sort((a, b) => a[1] - b[1]).map(([k]) => k).join(', ');
    out.push({ at: midnight + first * 60, fare: FARES.ewrExpress, live: false, tag: 'Scheduled', legs: [
      [midnight + (m - pk.walk) * 60, pk.text],
      [midnight + m * 60, `${airPl('Newark Airport Express', 'p-partner')} from ${esc(pk.name)} to Terminals ${esc(order)}${ewrWhereBtn(pk.key)}`]] });
  }
  // Two pickups in reach: only the one that gets there first.
  return out.sort((a, b) => a.at - b.at).slice(0, 1);
}

// ---------- "Where to board" the Newark Airport Express (owner, Nov 30) ----------
// The pickups on a map, from Coach USA's own timetable file (where each stop
// is, and the curb when it says: Port Authority's is on W 41 St), with the
// next departures from each and walking directions. Opened from the airport
// helper, the Port Authority departures and the bus panel.
let ewrMarkers = {};
async function openEwrMap(key, back) {
  await loadEwrExpress();
  const st = (ewrExpress && ewrExpress.stops) || {};
  if (!st[key]) return;
  changeOpen = { id: 'ewrmap', view: 1, back };
  const nowS = Date.now() / 1000, midnight = nowS - nyNow().mins * 60 - (nowS % 60);
  const order = [key, ...Object.keys(st).filter((k) => k !== key)];
  $('chg-kind').textContent = 'Newark Airport Express';
  $('chg-h').textContent = 'Where to board';
  $('chg-top').innerHTML = `${back ? '<button type="button" class="cm-back" data-ewrback>← To the airport</button>' : ''}<p class="cm-sum">Coach USA’s bus to Newark Airport (Terminals A, B and C), ${money(FARES.ewrExpress)} one way. Where each stop is comes from Coach USA’s timetable. Tap a stop to see it on the map.</p>`;
  $('chg-below').innerHTML = `<ul class="cm-stns">${order.map((k) => {
    const x = st[k];
    const times = ewrTimes(k, nyNow().mins, 3).map(({ m }) => hm(midnight + m * 60)).join(', ');
    const walk = walkMin(HUB.ll, x.ll);
    const g = `https://www.google.com/maps/dir/?api=1&destination=${x.ll[0]},${x.ll[1]}&travelmode=walking`;
    const a = `https://maps.apple.com/?daddr=${x.ll[0]},${x.ll[1]}&q=${encodeURIComponent(`Newark Airport Express, ${x.name}`)}&dirflg=w`;
    return `<li class="cm-stn bus-stop-li${k === key ? ' on' : ''}" data-ewrstop="${esc(k)}" tabindex="0" role="button"><div class="opt-h"><b>${esc(x.name)}</b>${x.side ? ` <span class="sb-dim">${esc(x.side)} side</span>` : ''}</div>
      <span class="cm-dir">${times ? `Next: ${times} (scheduled)` : 'No more buses today'} · about ${walk} min walk from ${esc(HUB.short)}</span>
      <span class="cm-dir">Walking directions: <a href="${esc(g)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(a)}" target="_blank" rel="noopener">Apple Maps</a></span></li>`;
  }).join('')}</ul><p class="cm-live">Times are Coach USA’s schedule. Check newarkairportexpress.com before you travel.</p>`;
  openSheet();
  const box = $('chg-map');
  box.hidden = false;
  try {
    const Lf = await loadLeaflet();
    if (!changeOpen || changeOpen.id !== 'ewrmap') return;
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'cm-tiles', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Stops: Coach USA' }).addTo(changeMap);
    Lf.marker(HUB.ll, { interactive: false, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hub-star" aria-label="This station">★</div>' }) }).addTo(changeMap);
    ewrMarkers = {};
    for (const k of order) {
      const x = st[k];
      ewrMarkers[k] = Lf.marker(x.ll, { title: `Newark Airport Express: ${x.name}`, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: `<div class="bus-dot ewr-dot${k === key ? ' on' : ''}" data-ewrdot="${esc(k)}">✈</div>` }) })
        .bindPopup(`<b>Newark Airport Express</b><br>${esc(x.name)}${x.side ? `, ${esc(x.side)} side` : ''}`).addTo(changeMap);
      ewrMarkers[k].on('click', () => markEwr(k));
    }
    changeMap.setView(st[key].ll, 17);
    setTimeout(() => { if (changeMap && changeOpen && changeOpen.id === 'ewrmap') { changeMap.invalidateSize(); ewrMarkers[key].openPopup(); } }, 80);
  } catch { box.hidden = true; }
}
function markEwr(k) {
  document.querySelectorAll('#chg-below [data-ewrstop]').forEach((li) => li.classList.toggle('on', li.dataset.ewrstop === k));
  document.querySelectorAll('#chg-map [data-ewrdot]').forEach((d) => d.classList.toggle('on', d.dataset.ewrdot === k));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ewrmap]');
  if (b) { e.preventDefault(); e.stopPropagation(); openEwrMap(b.dataset.ewrmap, !!(changeOpen && changeOpen.id === 'airport' && $('change').open)); return; }
  if (e.target.closest('[data-ewrback]')) { openAirport(); return; }
  const li = e.target.closest('[data-ewrstop]');
  if (li && !e.target.closest('a') && changeMap && ewrMarkers[li.dataset.ewrstop]) {
    const k = li.dataset.ewrstop;
    markEwr(k);
    $('chg-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    changeMap.flyTo(ewrMarkers[k].getLatLng(), 17.5, { duration: 0.6 });
    changeMap.once('moveend', () => ewrMarkers[k].openPopup());
  }
}, true);
// The pickups near this hub, for the bus panel and the bus map.
const ewrNearHub = () => Object.entries((ewrExpress && ewrExpress.stops) || {}).filter(([, x]) => distM(HUB.ll, x.ll) <= EWR_NEAR_M).sort((a, b) => distM(HUB.ll, a[1].ll) - distM(HUB.ll, b[1].ll));

// ---------- Islip (Long Island MacArthur) ----------
// LIRR to Ronkonkoma (live), then a taxi or ride-hail, about 5 minutes, per
// MacArthur Airport's and the MTA's own pages (no scheduled shuttle to
// Ronkonkoma); or LIRR to Central Islip or Patchogue and Suffolk County
// Transit's route 6 bus, the one bus that serves the terminal.
// Suffolk County Transit route 6 to the terminal (docs/isp-bus.json,
// scripts/build-isp-bus.py): from the LIRR's Central Islip or Patchogue station.
let ispBus;
let ispBusLoading = null;
const loadIspBus = () => ispBusLoading || (ispBusLoading = fetch('isp-bus.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { ispBus = d; if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }));
function ispBusAfter(station, t) {
  if (!ispBus || !ispBus.from[station]) return null;
  const key = { weekday: 'wk', saturday: 'sa', sunday: 'su' };
  const nowS = Date.now() / 1000;
  const midnight = nowS - nyNow().mins * 60 - (nowS % 60);
  const list = [...(ispBus.from[station][key[nyNow().day]] || []), ...(ispBus.from[station][key[nyNow(1).day]] || []).map(([a, b]) => [a + 1440, b + 1440])];
  const x = list.find(([dep]) => midnight + dep * 60 >= t);
  return x ? { leave: midnight + x[0] * 60, arrive: midnight + x[1] * 60 } : null;
}
const ISP_CODES = { Ronkonkoma: 'RON', 'Central Islip': 'CI', Patchogue: 'PGE' }; // TrainTime's station codes
function ispOptions(nowS) {
  loadIspBus();
  const out = [];
  // LIRR to Ronkonkoma, then a taxi or ride-hail (about 5 min).
  const l = railTo(['lirr'], 'Ronkonkoma', nowS)[0];
  if (l) {
    const dep = l.leaves ?? l.time;
    const arr = lirrArrivalAt(l, 'Ronkonkoma') || dep + 80 * 60;
    const f = railFare(HUB.lirrCode || 'NYK', 'RON'), pk = l.fare ? l.fare === 'peak' : peakOut(dep);
    out.push({ at: arr + 8 * 60, fare: null, fareText: `${railFareText(f, pk, 'LIRR', 'Ronkonkoma')}, plus the taxi`, live: true,
      legs: [[dep, `${airPl('LIRR', 'p-lirr')} to Ronkonkoma${HUB_AIR.lirrFrom || ''}${l.track ? `, track ${esc(l.track)}` : ''}`], [arr + 3 * 60, 'Taxi or ride-hail to the terminal, about 5 min']] });
  }
  // LIRR to Central Islip or Patchogue, then Suffolk County Transit's route 6 to the terminal.
  for (const station of ['Central Islip', 'Patchogue']) {
    const t = railTo(['lirr'], station, nowS)[0];
    if (!t) continue;
    const dep = t.leaves ?? t.time;
    const arr = lirrArrivalAt(t, station);
    const bus = arr && ispBusAfter(station, arr + 3 * 60);
    if (!bus || bus.leave - arr > 50 * 60) continue; // no bus soon enough after the train
    const f = railFare(HUB.lirrCode || 'NYK', ISP_CODES[station]), pk = t.fare ? t.fare === 'peak' : peakOut(dep);
    const busFare = ispBus.fare || 2.25;
    out.push({ at: bus.arrive, fare: f ? railCost(f, pk) + busFare : null, fareText: `${railFareText(f, pk, 'LIRR', station)}, plus ${money(busFare)} for the bus`, live: true,
      legs: [[dep, `${airPl('LIRR', 'p-lirr')} to ${station}${HUB_AIR.lirrFrom || ''}${t.track ? `, track ${esc(t.track)}` : ''}`], [bus.leave, `${airPl('Suffolk 6', 'p-partner')} bus from ${station} station to the terminal (scheduled)`]] });
  }
  // Nothing on the live board (late at night, or the board's list is short):
  // the next trains from the LIRR timetable, tonight or tomorrow, direct or
  // with a change (owner, Nov 26: "if there is nothing today, work out the next
  // available time").
  if (!out.length) out.push(...ispScheduled(nowS));
  return out;
}
let ispTTAsked = false;
function ispScheduled(nowS) {
  if (typeof lirrTT === 'undefined' || !lirrTT || !lirrData) {
    if (!ispTTAsked && typeof loadLirrTT === 'function') { ispTTAsked = true; loadLirrTT().then(() => { if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }); }
    return [];
  }
  const idOf = (name) => Object.keys(lirrData.stops).find((k) => normName2(lirrData.stops[k][0]) === normName2(name));
  const ids = { Ronkonkoma: idOf('Ronkonkoma'), 'Central Islip': idOf('Central Islip'), Patchogue: idOf('Patchogue') };
  // (A hub without the LIRR: its trains from Penn, after the subway there.)
  // (A New Jersey hub: the train or PATH into Penn first, HUB_AIR.lead.)
  const lead = HUB_AIR.lead ? HUB_AIR.lead(nowS) : null;
  if (HUB_AIR.lead && !lead) return [];
  const toPenn = lead ? 0 : HUB.lirrStop ? 0 : (HUB_AIR.toPenn || 0) + 3;
  const plans = ttPlans(lirrTT, TT.lirr.change, new Set(Object.values(ids).filter(Boolean)), null, lead ? lead.at + 3 * 60 : nowS + 60 + toPenn * 60, 30);
  const leadText = lead ? `, plus ${lead.words}` : '';
  const today = nyNow().date;
  const out = [];
  for (const [station, id] of Object.entries(ids)) {
    const p = id && plans.get(id);
    if (!p) continue;
    // The first train on the live board, on time: its live time and track.
    const r = ((board && board.departures) || []).find((x) => x.carrier === 'lirr' && trainNo(x.train) === p.first.train && x.tone !== 'stop');
    const onTime = r && Math.abs((r.leaves ?? r.time) - p.leave) < 120;
    const ride = [...(lead ? HUB_AIR.leadLegs(lead, p.leave) : toPenn ? [[p.leave - toPenn * 60, HUB_AIR.toPennText]] : []), [p.leave, `${airPl('LIRR', 'p-lirr')} train ${esc(p.first.train)} to ${esc(p.change ? ttStopName('lirr', p.change.at) : station)}${HUB_AIR.lirrFrom || ''}${onTime && r.track ? `, track ${esc(r.track)}` : ''}`]];
    if (p.change) ride.push([p.change.time, `Change at ${esc(ttStopName('lirr', p.change.at))} for train ${esc(p.change.second.train)} to ${esc(station)}`]);
    const only = nyDayAt(p.leave).date !== today ? 'Tomorrow' : '';
    const f = railFare(HUB.lirrCode || 'NYK', ISP_CODES[station]), pk = onTime && r.fare ? r.fare === 'peak' : peakOut(p.leave);
    if (station === 'Ronkonkoma') {
      out.push({ at: p.arrive + 8 * 60, fare: null, fareText: `${railFareText(f, pk, 'LIRR', 'Ronkonkoma')}, plus the taxi${leadText}`, live: !!onTime, tag: 'Scheduled', only,
        legs: [...ride, [p.arrive + 3 * 60, 'Taxi or ride-hail to the terminal, about 5 min']] });
    } else {
      const bus = ispBusAfter(station, p.arrive + 3 * 60);
      if (!bus || bus.leave - p.arrive > 50 * 60) continue;
      const busFare = (ispBus && ispBus.fare) || 2.25;
      out.push({ at: bus.arrive, fare: f && !lead ? railCost(f, pk) + busFare : f && lead.fare != null ? railCost(f, pk) + busFare + lead.fare : null, fareText: `${railFareText(f, pk, 'LIRR', station)}, plus ${money(busFare)} for the bus${leadText}`, live: !!onTime, tag: 'Scheduled', only,
        legs: [...ride, [bus.leave, `${airPl('Suffolk 6', 'p-partner')} bus from ${station} station to the terminal (scheduled)`]] });
    }
  }
  return out;
}
// ---------- New York Stewart (SWF) (owner, Nov 25) ----------
// No direct bus from the city any more (Stewart Airport's own page, Nov 2026).
// Two ways, both ending on Leprechaun Lines' Newburgh Beacon Bridge Shuttle,
// free in 2026, on the runs that stop at the terminal:
//   Metro-North Hudson Line, Grand Central to Beacon (live: TrainTime's Grand
//   Central departures, the same source as the board's LIRR), then the shuttle;
//   Coach USA (ShortLine) from Port Authority to the Route 17K Park & Ride in
//   Newburgh, then the shuttle.
// docs/swf.json (scripts/build-swf.py): the Metro-North and Coach USA
// timetables, and the shuttle's westbound runs that stop at Stewart.
let swfData;
let swfLoading = null;
const loadSwf = () => swfLoading || (swfLoading = fetch('swf.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { swfData = d; if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }));
let mnrLive = null, mnrLiveAt = 0, mnrLiveLoading = null;
function loadMnrLive() {
  if (mnrLiveLoading || Date.now() - mnrLiveAt < 60000) return;
  mnrLiveLoading = fetch('https://backend-unified.mylirr.org/arrivals/0NY', { headers: { 'accept-version': '3.0' }, cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => { mnrLive = ((d && d.arrivals) || []).filter((a) => a.railroad === 'MNR' && (a.stops || []).includes('0BC')); })
    .catch(() => {})
    .finally(() => { mnrLiveAt = Date.now(); mnrLiveLoading = null; if (changeOpen && changeOpen.id === 'airport' && $('change').open && airportPick === 'SWF') renderAirport(); });
}
// Days from today (0, 1) with their midnight, timetable date and shuttle schedule.
function swfDays(nowS) {
  return [0, 1].map((k) => {
    const n = nyNow(k);
    const ymd = n.date.replace(/-/g, '');
    const weekend = n.day !== 'weekday' || (swfData.weekendDates || []).includes(ymd);
    return { ymd, weekend, midnight: nowS + k * 86400 - nyNow().mins * 60 - (nowS % 60) };
  });
}
// The first shuttle run to the terminal leaving a stop (0 Beacon, 1 Park & Ride) at or after t.
function swfShuttleAfter(stop, t, nowS) {
  for (const d of swfDays(nowS)) {
    const run = (swfData.shuttle[d.weekend ? 'we' : 'wk'] || []).find((r) => d.midnight + r[stop] * 60 >= t);
    if (run) return { leave: d.midnight + run[stop] * 60, arrive: d.midnight + run[2] * 60 };
  }
  return null;
}
function swfOptions(nowS) {
  loadSwf();
  if (!swfData) return [];
  const out = [];
  const MAX_WAIT = 75 * 60; // don't offer a shuttle more than this long after you get there
  // Metro-North: the first train you can reach from here whose shuttle works out
  // (from Penn, the subway to Grand Central first: HUB_AIR.toGct minutes).
  if (swfData.mnr) {
    loadMnrLive();
    const live = new Map((mnrLive || []).map((a) => [String(a.train_num), a]));
    // (A New Jersey hub: the train or PATH into Penn, then the subway to Grand Central.)
    const gLead = HUB_AIR.lead ? HUB_AIR.lead(nowS, 'gct') : null;
    const reach = gLead ? gLead.at + 2 * 60 : HUB_AIR.lead ? Infinity : nowS + ((HUB_AIR.toGct || 0) + (HUB_AIR.toGct ? 2 : 4)) * 60;
    const trains = [];
    for (const d of swfDays(nowS)) {
      const svc = new Set(swfData.mnr.dates[d.ymd] || []);
      for (const [s, num, dep, arr] of swfData.mnr.trips) {
        if (!svc.has(s)) continue;
        const a = live.get(String(num));
        if (a && a.status && a.status.canceled) continue;
        const shift = a ? a.time - (d.midnight + dep * 60) : 0;
        if (Math.abs(shift) > 3 * 3600) continue; // another day's train with the same number
        trains.push({ num, dep: d.midnight + dep * 60 + shift, arr: d.midnight + arr * 60 + shift, live: !!a, track: a && a.track, late: Math.round(shift / 60) });
      }
    }
    trains.sort((x, y) => x.dep - y.dep);
    for (const tr of trains.filter((x) => x.dep >= reach).slice(0, 12)) {
      const sh = swfShuttleAfter(0, tr.arr + 3 * 60, nowS);
      if (!sh || sh.leave - tr.arr > MAX_WAIT) continue;
      const subAt = tr.dep - ((HUB_AIR.toGct || 0) + 2) * 60; // leave for Grand Central by
      const f = railFare('0NY', '0BC'), lv = live.get(String(tr.num)), pk = lv && lv.peak_code ? lv.peak_code === 'P' : peakOut(tr.dep);
      const sub = gLead ? 0 : HUB_AIR.toGct ? FARES.subway : 0;
      // (UBS Arena: the LIRR to Penn before the subway; its fare null until it loads.)
      const gp = !gLead && HUB_AIR.toGct ? HUB_AIR.toGctPaid : null, pre = gp ? gp.fare : 0;
      const gText = gLead ? `, plus ${gLead.words}` : gp ? `, plus ${gp.fare == null ? `the ${gp.paid} fare to Penn Station` : `${money(gp.fare)} ${gp.paid}`}` : '';
      out.push({ at: sh.arrive, fare: f && !gLead ? (pre == null ? null : railCost(f, pk) + sub + pre) : f && gLead.fare != null ? railCost(f, pk) + gLead.fare : null, live: tr.live, tag: 'Scheduled',
        fareText: `${railFareText(f, pk, 'Metro-North', 'Beacon')}${sub ? `, plus ${money(sub)} for the subway` : ''}${gText}; the shuttle is free in 2026`,
        note: 'The shuttle stops at the terminal only on some runs; these times are for those. Check Leprechaun Lines’ schedule before you travel, especially on holidays.',
        legs: [...(gLead ? HUB_AIR.leadLegs(gLead, tr.dep - 2 * 60) : HUB_AIR.toGct ? [[subAt, HUB_AIR.toGctText()]] : []),
          [tr.dep, `${airPl('Metro-North', 'p-mnr')} Hudson Line to Beacon, train ${esc(tr.num)}${tr.track ? `, track ${esc(tr.track)}` : ''}${tr.live ? ` · <span class="sb-live">live</span>${tr.late >= 2 ? ` <span class="bus-late">${tr.late} min late</span>` : ''}` : ' (scheduled)'}`],
          [sh.leave, `${airPl('Newburgh Beacon Bridge Shuttle', 'p-partner')} (free) from Beacon station to the terminal (scheduled)`]] });
      break;
    }
  }
  // Coach USA to Newburgh, then the shuttle from the Park & Ride.
  if (swfData.coach) {
    const pLead = HUB_AIR.lead ? HUB_AIR.lead(nowS, 'pabt') : null;
    const ready = pLead ? pLead.at : HUB_AIR.lead ? Infinity : nowS + HUB_AIR.toPabt * 60;
    const buses = [];
    for (const d of swfDays(nowS)) {
      const svc = new Set(swfData.coach.dates[d.ymd] || []);
      for (const [s, route, dep, arr] of swfData.coach.toNewburgh) if (svc.has(s)) buses.push({ route, dep: d.midnight + dep * 60, arr: d.midnight + arr * 60 });
    }
    for (const b of buses.filter((x) => x.dep >= ready).sort((x, y) => x.dep - y.dep).slice(0, 10)) {
      const sh = swfShuttleAfter(1, b.arr + 5 * 60, nowS);
      if (!sh || sh.leave - b.arr > MAX_WAIT) continue;
      out.push({ at: sh.arrive, fare: null, live: false, tag: 'Scheduled',
        fareText: `Coach USA fare to Newburgh (buy at Port Authority or online)${pLead ? `, plus ${pLead.words}` : ''}; the shuttle is free in 2026`,
        note: 'Get off at the Newburgh ShortLine Transportation Center (Route 17K Park & Ride). The shuttle stops at the terminal only on some runs; check Coach USA’s and Leprechaun Lines’ schedules before you travel.',
        legs: [...(pLead ? HUB_AIR.leadLegs(pLead, b.dep) : [[b.dep - HUB_AIR.toPabt * 60, HUB_AIR.toPabtText]]),
          [b.dep, `${airPl(`Coach USA ${esc(b.route)}`, 'p-partner')} from Port Authority Bus Terminal to Newburgh (Route 17K Park & Ride)`],
          [sh.leave, `${airPl('Newburgh Beacon Bridge Shuttle', 'p-partner')} (free) from the Park & Ride to the terminal`]] });
      break;
    }
  }
  return out;
}
// Every option to an airport from this hub: its own trains, then the shared ones.
function airportOptions(code, nowS) {
  if (HUB_AIR.guide) return []; // (St. George: the way, with no times, renderAirport)
  const o = hubAirportOptions(code, nowS);
  // (A New Jersey hub: Islip and Stewart after the ride into New York; the
  // airport buses and the Newark Airport Express start in Manhattan.)
  if (NJ_HUB) {
    if (code === 'ISP') o.push(...ispScheduled(nowS));
    if (code === 'SWF') o.push(...swfOptions(nowS));
    return o;
  }
  if (code === 'EWR') o.push(...ewrExpressOptions(nowS));
  if (code === 'ISP') o.push(...ispOptions(nowS));
  if (code === 'SWF') o.push(...swfOptions(nowS));
  o.push(...airportBusOptions(code, nowS));
  return o;
}
// Sort by fastest (earliest arrival) or cheapest (owner, Nov 26); remembered.
let airportSort = 'fast';
try { airportSort = localStorage.getItem('airportSort') === 'cheap' ? 'cheap' : 'fast'; } catch {}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-airsort]');
  if (!b) return;
  airportSort = b.dataset.airsort;
  try { localStorage.setItem('airportSort', airportSort); } catch {}
  renderAirport();
});
function renderAirport() {
  const nowS = Date.now() / 1000;
  const opts = airportOptions(airportPick, nowS).sort((a, b) => a.at - b.at);
  // Cheapest first: by fare (unknown fares last), then by arrival.
  if (airportSort === 'cheap') opts.sort((a, b) => (a.fare ?? Infinity) - (b.fare ?? Infinity) || a.at - b.at);
  const fastest = opts.reduce((a, b) => (!a || b.at < a.at ? b : a), null);
  const priced = opts.filter((x) => x.fare != null);
  const cheapest = priced.length ? priced.reduce((a, b) => (b.fare < a.fare || (b.fare === a.fare && b.at < a.at) ? b : a)) : null;
  $('chg-top').innerHTML = `<div class="sheet-air five">${AIRPORTS.map(([c, s]) => `<button type="button" data-airport="${c}" aria-pressed="${c === airportPick}">${c}<small>${s}</small></button>`).join('')}</div>${airportPick === 'LGA' ? lgaPickerHtml() : ''}<div class="air-sort" role="group" aria-label="Sort"><span>Sort by</span><button type="button" data-airsort="fast" aria-pressed="${airportSort === 'fast'}">Fastest</button><button type="button" data-airsort="cheap" aria-pressed="${airportSort === 'cheap'}">Cheapest</button></div>`;
  // St. George (Dec 10): the way, step by step. The ferry's next boats come from
  // NYC DOT's timetable (Dec 14, rail-help.js siFerryNext); the trains after it aren't timed.
  const guide = HUB_AIR.guide && HUB_AIR.guide(airportPick);
  if (guide) {
    $('chg-top').querySelector('.air-sort').hidden = true;
    $('chg-below').innerHTML = `<div class="opt-card guide-card"><div class="top"><span><span class="tagx tag-sched">The way to go</span></span></div>
    <ul class="legs">${guide.steps.map((txt, i) => `<li><span>${i + 1}</span><span>${txt}</span></li>`).join('')}<li><span>✓</span><span>Arrive at ${airportPick === 'LGA' && lgaTerminal !== 'any' ? `Terminal ${lgaTerminal}` : 'the airport'}</span></li></ul>
    <div class="air-fare">${guide.fare}</div></div>`
      + `<p class="cm-live">${sifNextText()}The trains after the ferry aren’t timed here: check them when you land at Whitehall. <a href="https://www.nyc.gov/html/dot/html/ferrybus/siferryschedule.shtml" rel="noopener">The ferry’s schedule (NYC DOT) →</a> Subway lines from the MTA’s subway data; fares from the MTA. Check before you travel.</p>`;
    return;
  }
  const lgaT = airportPick === 'LGA' && lgaTerminal !== 'any' ? `Terminal ${lgaTerminal}` : '';
  $('chg-below').innerHTML = (opts.length ? opts.map((x) => `<div class="opt-card"><div class="top"><span>${x === fastest ? '<span class="tagx tag-fast">Fastest</span>' : ''}${x === cheapest ? '<span class="tagx tag-cheap">Cheapest</span>' : ''}${x.live === false ? `<span class="tagx tag-sched">${x.tag || 'Estimated'}</span>` : '<span class="tagx tag-live">Live</span>'}${x.only ? `<span class="am-tag">${esc(x.only)}</span>` : ''}</span><span class="t">${minsText(Math.round((x.at - nowS) / 60))}</span></div>
    <ul class="legs">${x.legs.map(([t, txt]) => `<li><span>${hm(t)}</span><span>${txt}</span></li>`).join('')}<li><span>${hm(x.at)}</span><span>Arrive at ${lgaT || x.term || 'the airport'} (estimated)</span></li></ul>
    <div class="air-fare">${x.fareText || (x.fare != null ? `${money(x.fare)} one way` : '')}</div>${x.note ? `<div class="air-note">${x.note}</div>` : ''}</div>`).join('')
    : `<p class="cm-live">${airportPick === 'SWF' ? 'No connection to Stewart in the next day: the shuttle to the terminal runs only at certain times.' : (airportPick === 'ISP' && (typeof lirrTT === 'undefined' || lirrTT === undefined) ? 'Looking up the next trains in the LIRR timetable…' : (HUB.venue && HUB.venue.eventOnly ? `No trains from ${esc(HUB_AIR.from)} right now: NJ Transit runs trains here only for events.` : `No trains to there are listed from ${HUB_AIR.from} right now.`))}</p>`)
    + '<p class="cm-live">First train: live times from the board. Buses: live from MTA Bus Time when marked live. Connections use usual times. Fares from the MTA (LIRR and Metro-North from TrainTime, or the MTA’s fare charts when it doesn’t answer), the Port Authority, PATH and NJ Transit; Newark Airport Express and Coach USA times are Coach USA’s schedule; Metro-North is live from TrainTime; the Stewart shuttle is Leprechaun Lines’ schedule; the Islip bus is Suffolk County Transit’s. Check before you travel.</p>';
}
function openAirport() {
  changeOpen = { id: 'airport', view: 1 };
  loadAirportBuses(); loadEwrExpress(); loadSwf(); loadIspBus(); hubAirportLoad();
  $('chg-map').hidden = true;
  $('chg-kind').textContent = `From ${HUB_AIR.from}`;
  $('chg-h').textContent = 'To the airport';
  renderAirport();
  openSheet();
}
$('to-airport').addEventListener('click', openAirport);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-airport]');
  if (!b) return;
  airportPick = b.dataset.airport;
  try { localStorage.setItem('airport', airportPick); } catch {}
  renderAirport();
});
// Keep it current while open.
setInterval(() => { if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }, 30000);

// The Staten Island Ferry's next boats from St. George, for the airport guide
// ("Next boats: 1:30, 2:00 and 2:30 AM, about 25 min across. "), or nothing.
function sifNextText() {
  if (typeof siFerryNext !== 'function') return '';
  const next = siFerryNext('stgeorge', 3);
  if (!next.length) return '';
  const cs = next.map((x) => clock(x.at)), ap = cs[cs.length - 1].ap;
  const list = cs.map((c, i) => (i < cs.length - 1 && c.ap !== ap ? `${c.hm} ${c.ap}` : c.hm));
  const words = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  return `Next boats from St. George: ${words} ${ap} (NYC DOT’s timetable), about 25 min across. `;
}
