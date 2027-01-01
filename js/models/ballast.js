// Ballast system and ballast water treatment in detail.
//
// Tanks. The two pairs of wing tanks are L-shaped: a double bottom 2 m high across the half-breadth, then
// the wing up to 18 m; the peaks widen upwards, A(z) = a + k z. The sounding follows from the volume through
// that shape. The water in a tank stands e = z0 + h - T(x) above the sea outside, T(x) = T - trim x / L the
// draught at the tank (x from midships, + forward; trim + by the stern).
// Pumps and pipes. Two centrifugal pumps, H = h0 - a (Q/n)^2, in parallel, the curve falling steeply beyond
// the rated flow (run-out); pipes, valves, filter and UV reactor lose k Q^2; a stopped pump lets water through
// by gravity. All heads are taken from the surface of
// the sea. The head p at the ballast main is found by bisection so that what comes from the sea (or goes to
// it) is what the open tanks take or give, each by q = sign(p - e) sqrt(|p - e| / k_t). Tanks open on the
// main with no way to the sea level each other out.
// Suction. The bellmouth sits at the aft end of each tank. Trimmed by the stern, the water runs aft to it:
// with the bottom covered the water over the bellmouth is h + s l/2 (s = trim / L), with less a wedge,
// sqrt(2 V s / b). Below the submergence the flow needs, 0.35 m at 500 m3/h, a pump draws air; with the air
// share past 30 % its head is gone: the pump is air-bound and gives nothing until it is stopped (and the water
// has risen over the bellmouth: a trim by the stern, another tank). The stripping eductor, driven by the fire and general
// service pump, draws on down to a few cm.
// Treatment. Filter (removes nine in ten of the organisms of 50 um and more on the uptake, back-flushed at
// 0.5 bar) and UV reactor. The dose is the UV intensity in the water times the time the water spends in the
// reactor. Relative to the type-approved dose: D = I g(tau) / g(tau_ref) x Q_ta / Q, with I the output of the
// lamps (warm-up, age, failed lamp) through the quartz sleeves (fouling, kept off by wipers) and
// g(tau) = (1 - tau^d) / (-d ln tau) the mean intensity over a water layer of d cm of transmittance tau per cm.
// The controller throttles the flow so that the dose its sensor sees stays at the type-approved one, and
// keeps the flow control valve shut while the lamps are not ready. Organisms surviving: 10^(-2 D) (dose
// capped at 1.5). Uptake: filter + UV; discharge: UV again, filter by-passed.
// Reactor. A heat capacity of 2.1 MJ/K, heated by the lamps (60 kW) and cooled by the water through it: with
// the lamps on and no flow it reaches its 60 deg C trip in about twenty minutes. A lamp switched off needs
// two minutes to cool before it strikes again. A flush with fresh water cools the reactor and leaves it
// clean; sea water left standing in it fouls the sleeves.
// Organisms of 50 um and more per m3 are carried in each tank (dying off in the dark, time constant five days);
// at discharge regulation D-2 allows less than 10. Exchange (regulation D-1): the share of water taken in the
// open ocean, mixed in each tank: three volumes pumped through leave e^-3 = 5 % of the old water; emptied
// and refilled, what is left below the bellmouth stays.
// Tank shapes, pump curve, losses and the treatment figures are typical; the others are the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';
import { posAt, posText } from './orb.js';
import { chestWet } from './dock.js';

export const BAL = {
  tanks: [
    { id: 'fpt', name: 'FORE PEAK', cap: 1500, x: 84, y: 0, l: 12, H: 18, a: 30 },
    { id: 'w1p', name: 'No.1 WBT (P)', cap: 2500, x: 45, y: -10, l: 40, H: 18, hDb: 2, aDb: 605 },
    { id: 'w1s', name: 'No.1 WBT (S)', cap: 2500, x: 45, y: 10, l: 40, H: 18, hDb: 2, aDb: 605 },
    { id: 'w2p', name: 'No.2 WBT (P)', cap: 3000, x: -20, y: -10, l: 48, H: 18, hDb: 2, aDb: 726 },
    { id: 'w2s', name: 'No.2 WBT (S)', cap: 3000, x: -20, y: 10, l: 48, H: 18, hDb: 2, aDb: 726 },
    { id: 'apt', name: 'AFT PEAK', cap: 800, x: -82, y: 0, l: 12, H: 12, a: 30, z0: 2.5 },
  ],
  qPump: 500, tpc: 52, mct: 650, light: 12000, cargo: 46000, t0: 1.77, uvMin: 60,
  L: 175, xPump: -76, zPump: 1.2,                     // length for the draught at a tank; the pumps in the engine room [m]
  h0: 40, a: 3.2e-5, a2: 2e-3, kW: 90, p0: 23, pq: 34,   // pump: H = h0 - a q^2 [m, m3/h], 32 m at 500 m3/h, less a2 (q - 500)^2 beyond the rated flow (run-out about 620); shaft power p0 + pq q/500 [kW]
  kLine: 3e-6, kTank: 1.6e-5, kStop: 2e-5, kUv: 2.5e-6, kByp: 1e-6, kF0: 0.8e-6, kF1: 1e-5,   // losses [m per (m3/h)^2]
  qTa: 1000, uvtRef: 0.85, dLayer: 5, lr: 2, filt: 0.9, lamps: 4,   // type-approved flow at the reference transmittance, water layer [cm], log reduction at the dose, filter removal
  cR: 2.1e6, pLamp: 60e3, uaR: 300, tTrip: 60, tWarn: 55, tRestart: 45, restrike: 120, qFlush: 20,   // reactor heat [J/K, W, W/K, deg C, s, m3/h]
  hSub: 0.35, qSub: 500, airBound: 0.3,               // submergence the bellmouth needs at full flow [m]; share of air that binds a pump
  edr: { qs: 120, qd: 90, pd: 8, hmax: 0.22 },        // eductor: suction and driving water [m3/h] at the driving pressure [bar]; head as a share of the driving pressure
  d2: 10, tauOrg: 432000,                             // D-2 limit [organisms >= 50 um per m3]; their dying off in the tank [s]
};
export const TANK = Object.fromEntries(BAL.tanks.map((t) => [t.id, t]));

/** Water the ship takes in: transmittance for UV [per cm], suspended solids [mg/l], organisms of 50 um and more [per m3]. */
export const WATER = [
  { id: 'harbour', name: 'Harbour water', uvt: 0.7, tss: 40, org: 2e4, d1: 0 },
  { id: 'coastal', name: 'Coastal water', uvt: 0.86, tss: 8, org: 5e3, d1: 0 },
  { id: 'ocean', name: 'Open ocean, 200 nm from land, 200 m deep', uvt: 0.94, tss: 1, org: 300, d1: 1 },
];
export const waterOf = (s) => WATER[s.env.water >= 0 ? s.env.water : s.env.inPort ? 0 : 2] || WATER[0];

const GEO = Object.fromEntries(BAL.tanks.map((t) => [t.id, t.aDb
  ? { vDb: t.aDb * t.hDb, aW: (t.cap - t.aDb * t.hDb) / (t.H - t.hDb), b0: t.aDb / t.l }
  : { k: (2 * (t.cap - t.a * t.H)) / (t.H * t.H), b0: t.a / t.l }]));
/** Sounding [m above the tank bottom] for a volume [m3]. */
export function levelOf(t, v) {
  const g = GEO[t.id]; v = Math.max(v, 0);
  if (t.aDb) return v <= g.vDb ? v / t.aDb : t.hDb + (v - g.vDb) / g.aW;
  return g.k > 1e-9 ? (Math.sqrt(t.a * t.a + 2 * g.k * v) - t.a) / g.k : v / t.a;
}
/** Area of the free surface [m2] at a sounding. */
export const areaAt = (t, h) => (t.aDb ? (h < t.hDb ? t.aDb : GEO[t.id].aW) : t.a + GEO[t.id].k * h);
/** Water over the bellmouth at the aft end of the tank [m] for a volume and a trim (+ by the stern). */
export function suctionDepth(t, v, trim) {
  const h = levelOf(t, v), sl = trim / BAL.L, half = (Math.abs(sl) * t.l) / 2;
  if (sl >= 0) return h >= half ? h + half : Math.sqrt((2 * Math.max(v, 0) * sl) / GEO[t.id].b0);
  return Math.max(h - half, 0);
}
/** Mean intensity over a layer of d cm of water of transmittance tau per cm, relative to the surface. */
export const gMean = (tau, d = BAL.dLayer) => (tau >= 0.9999 ? 1 : (1 - tau ** d) / (-d * Math.log(tau)));
/** Pump head [m] at a flow per pump [m3/h]. */
export const pumpHead = (q, h0 = BAL.h0) => h0 - BAL.a * q * q - BAL.a2 * Math.max(q - BAL.qPump, 0) ** 2;
/** Flow [m3/h] through n running pumps (none: the stopped pumps by gravity) and the line losses kR for a head difference D [m]. */
export function lineFlow(D, n, kR, h0 = BAL.h0) {
  const B = BAL, kP = n ? B.a / (n * n) : B.kStop;
  if (D <= 0) return -Math.sqrt(-D / (kP + kR));
  const q1 = Math.sqrt(D / (kP + kR));
  if (!n || q1 / n <= B.qPump) return q1;
  const A = B.a + B.a2 + kR * n * n, Bq = -2 * B.a2 * B.qPump, C = B.a2 * B.qPump * B.qPump - D;   // beyond the rated flow, per pump u = Q/n
  return n * ((-Bq + Math.sqrt(Math.max(Bq * Bq - 4 * A * C, 0))) / (2 * A));
}
const ssq = (d, k) => Math.sign(d) * Math.sqrt(Math.abs(d) / k);
function bisect(f, lo, hi) {
  let flo = f(lo);
  for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi), fm = f(mid); if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid; }
  return 0.5 * (lo + hi);
}
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

const tankVals = (val) => Object.fromEntries(BAL.tanks.map((t) => [t.id, val]));
export function newBallastState() {
  return {
    h: tankVals(0), hs: tankVals(0), q: tankVals(0), c: tankVals(5), u: tankVals(0.9), ex: tankVals(0),
    pM: 0, qP: 0, air: 0, cav: 0, npsh: 0, pSuc: 0, fcv: 0, qLim: 0, dose: 0, doseM: 0, uvt: 0.85, ready: 0,
    clog: 0, slv: 0.05, tR: 25, cool: 0, wasOn: 0, flush: 0, flushed: 1, ref: 0, edr: 0, pEdr: 0, ovf: 0, ovfQ: 0, lr: 0, tDec: 0, airT: 0, bound: 0,
    dis: { vol: 0, org: 0 }, cDis: 0, op: 0, ops: [],
  };
}
/** States saved by earlier releases: the new ballast state with the tank contents they had. */
export function upgradeBallast(s) {
  const b = s.bal; if (!b) return;
  const n = newBallastState();
  for (const k of Object.keys(n)) if (b[k] === undefined) b[k] = n[k];
  for (const k of ['h', 'hs', 'q', 'c', 'u', 'ex']) for (const t of BAL.tanks) if (!Number.isFinite(b[k][t.id])) b[k][t.id] = n[k][t.id];
  if (s.env.water === undefined) s.env.water = -1;
  for (const id of ['balEdr', 'balEsu']) if (s.v[id] === undefined) s.v[id] = 0;
  if (b.op === null) b.op = 0;
  if (b.op && !b.op.ways) b.op.ways = b.op.via ? b.op.via.split(' + ') : [];
  for (const o of b.ops) if (o.c === null || o.c === undefined) o.c = -1;
  if (s.mt && s.mt.last && !Number.isFinite(s.mt.last.uv) && s.mt.h) s.mt.last.uv = s.mt.h.bwts || 0;
}

/** Start interlock of the UV lamps. */
export function bwtsBlock(s) {
  const b = s.bal;
  if (b.tR > BAL.tRestart) return `UV reactor at ${b.tR.toFixed(0)} °C: flush it with fresh water, the lamps start below ${BAL.tRestart} °C`;
  if (b.cool > 0) return `UV lamps cooling after switch-off: restart in ${Math.ceil(b.cool)} s`;
  return '';
}

export function stepBallast(s, dt, log = () => {}) {
  const b = s.bal, m = s.m, v = s.v, f = s.f, B = BAL, W = waterOf(s);
  const Tx = (x) => b.draft - (b.trim * x) / B.L;
  const z0 = (t) => t.z0 || 0;
  const valve = (t) => Math.max(v['bal_' + t.id] || 0, t.id === 'w2s' ? 0.04 * (f.bal_vlv || 0) : 0);   // No.2 WBT (S) valve passing
  // ---- soundings and heads ----
  const e = {};
  for (const t of B.tanks) {
    const vol = b.t[t.id]; b.h[t.id] = levelOf(t, vol); b.hs[t.id] = suctionDepth(t, vol, b.trim);
    e[t.id] = z0(t) + b.h[t.id] - Tx(t.x) + (vol >= t.cap - 0.01 ? 2.5 : 0);   // pressed up: the water stands in the air pipe
  }
  const ePump = B.zPump - Tx(B.xPump);

  // ---- treatment plant: lamps, sleeves, intensity ----
  const nLamp = f.bwts_lamp ? (B.lamps - 1) / B.lamps : 1;
  b.uv = snap(lag(b.uv, m.bwts.on ? nLamp : 0, m.bwts.on ? (nLamp < b.uv ? 2 : 45) : 8, dt), 1e-5);   // warm-up 45 s; a lamp fails at once
  const life = s.mt && s.mt.h ? sat01(((s.mt.h.bwts || 0) - (s.mt.last.uv || 0)) / 3000) : 0.3;
  const out = b.uv * (1 - 0.25 * life) * (1 - 0.7 * (f.bwts_uv || 0)) * (1 - 0.6 * b.slv);   // UV reaching the water, new lamps and clean sleeves = 1
  // dry: the sea chests of a ship in a dry dock
  const wet = chestWet(s), dry = !!(v.balSea && !v.balSuc && !wet), fill = !!(v.balSea && v.balDis && !v.balSuc && wet), empty = !!(v.balSuc && v.balOvb && !v.balSea), byp = !!v.balByp;
  const open = B.tanks.filter((t) => valve(t) > 0.001);
  const volOpen = open.reduce((a, t) => a + b.t[t.id], 0);
  const uvtIn = clamp(W.uvt - 0.05 * (f.bwts_filter || 0), 0.3, 0.99);
  const uvtTank = volOpen > 1 ? open.reduce((a, t) => a + b.u[t.id] * b.t[t.id], 0) / volOpen : uvtIn;
  b.uvt = fill || !empty ? uvtIn : uvtTank;
  const ms = 1 + 0.5 * (f.bwts_sensor || 0);                                 // the intensity sensor reads high
  const iTrue = (out * gMean(b.uvt)) / gMean(B.uvtRef);                    // intensity relative to the type approval
  b.uvi = 100 * iTrue * ms;
  b.ready = m.bwts.on && b.uv > 0.9 * nLamp && b.cool <= 0 ? 1 : 0;
  const lim = byp || f.bwts_fcv ? Infinity : b.ready ? Math.min(B.qTa, (B.qTa * b.uvi) / 100 / 1.02) : 0;
  b.qLim = snap(lag(Number.isFinite(b.qLim) ? b.qLim : 0, Number.isFinite(lim) ? lim : 2 * B.qTa, 3, dt), 1e-3);

  // ---- pumps, lines and tanks ----
  const n = (m.bap1.on ? 1 : 0) + (m.bap2.on ? 1 : 0);
  if (!n) b.bound = 0; else if (dry) b.bound = 1; else if (b.air > B.airBound || (b.air > 0.1 && b.flow < 0.1 * n * B.qPump)) b.bound = 1;   // air-bound (or air drawn and the head gone): stop the pump, bring the water over the bellmouth, start again
  const hp = n && !b.bound ? B.h0 * sat01(1 - b.air / 0.35) * (1 - 0.6 * b.cav) : 0;
  const nP = b.bound ? 0 : n, kS = B.kLine * (1 + 30 * (f.bal_strainer || 0));
  const kF = B.kF0 + B.kF1 * b.clog;
  const kT = (t) => B.kTank / valve(t) ** 2;
  const qOf = (t, p) => { const d = p - e[t.id]; if (d >= 0) return ssq(d, kT(t)); return b.hs[t.id] > 0.02 && b.t[t.id] > 0.05 ? ssq(d, kT(t)) * sat01(b.hs[t.id] / 0.05) : 0; };   // + into the tank; out only while water covers the bellmouth
  const sumQ = (p) => open.reduce((a, t) => a + qOf(t, p), 0);
  let Q = 0, p = 0, qFree = 0;
  const es = open.map((t) => e[t.id]), lo = Math.min(0, -hp, ...es) - 20, hi = Math.max(0, hp, ...es) + 20;
  if (fill || empty) {
    const kR = kS + (byp ? B.kByp : fill ? B.kUv + kF : B.kUv);
    const src = fill ? (x) => lineFlow(hp - x, nP, kR) : (x) => Math.max(lineFlow(x + hp, nP, kR), 0);   // from the sea into the main (uptake, both ways by gravity) / from the main over the side (non-return valve)
    const fn = fill ? (x) => src(x) - sumQ(x) : (x) => -sumQ(x) - src(x);
    p = open.length ? bisect(fn, lo, hi) : fill ? hp : -hp;
    Q = open.length ? src(p) : 0; qFree = Q;
    if (Math.abs(Q) > b.qLim) {                                              // the flow control valve holds the flow the dose allows
      const qq = Math.sign(Q) * b.qLim;
      p = bisect(fill ? (x) => qq - sumQ(x) : (x) => -sumQ(x) - qq, lo, hi); Q = qq;
    }
  } else if (open.length > 1) p = bisect((x) => -sumQ(x), lo, hi);         // tanks open on the main only: they level out
  b.pM = p; b.fcv = byp || !(fill || empty) ? 1 : Math.abs(qFree) > 1 ? clamp(Math.abs(Q) / Math.abs(qFree), 0, 1) : b.qLim > 1 ? 1 : 0;
  const qi = {}; for (const t of B.tanks) qi[t.id] = open.includes(t) ? qOf(t, p) : 0;
  if (!(fill || empty) && open.length <= 1) for (const t of B.tanks) qi[t.id] = 0;

  // ---- suction: air at the bellmouths, cavitation ----
  let eps = 0;
  if (empty && n && !b.bound) for (const t of open) { const qq = Math.max((n * B.qPump) / open.length, -qi[t.id], 50), hc = B.hSub * Math.sqrt(qq / B.qSub); eps = Math.max(eps, sat01((hc - b.hs[t.id]) / (0.3 * hc))); }   // at the flow the pumps would draw
  b.air = snap(lag(b.air, eps, 2, dt), 1e-5); const air = b.air > 0.3 || !!b.bound;
  const hSuc = empty ? p - kS * Q * Q : -kS * Q * Q;                         // head at the pump suction, from the sea surface
  b.npsh = 10.08 + hSuc - ePump - 0.3;
  const qP = n ? Math.max(Q, 0) / n : 0, npshR = 2.5 + 3 * (qP / B.qPump) ** 2;
  b.cav = snap(lag(b.cav, n && Q > 1 ? sat01((2 * (npshR - b.npsh)) / npshR) : 0, 1, dt), 1e-5);
  b.qP = qP;
  b.pSuc = snap(lag(b.pSuc, n && !dry ? (hSuc - ePump) * 0.1006 : 0, 2, dt), 1e-4);
  b.pDis = snap(lag(b.pDis, n && !dry ? Math.max(hSuc + pumpHead(qP, hp) - ePump, 0) * 0.1006 : 0, 2, dt), 1e-4);
  m.bap1.lf = m.bap2.lf = n ? (air ? 0.25 : (B.p0 + (B.pq * qP) / B.qPump) / B.kW) : 0.26;

  // ---- stripping eductor ----
  const pd = s.fm ? s.fm.pFp || 0 : 0; b.pEdr = snap(pd, 1e-4);
  const qe = {}; let qE = 0;
  if (v.balEdr && v.balEsu && pd > 1) {                                     // its own overboard with a non-return valve
    const cand = open.filter((t) => b.t[t.id] > 0.05 && b.hs[t.id] > 0.03);
    for (const t of cand) {
      const lift = -e[t.id], cap = (B.edr.qs / cand.length) * Math.sqrt(pd / B.edr.pd) * (1 - 0.5 * (f.bal_edr || 0));
      qe[t.id] = cap * sat01(1 - lift / (B.edr.hmax * pd * 10.2)) * sat01((b.hs[t.id] - 0.03) / 0.07); qE += qe[t.id];
    }
  }
  b.edr = snap(qE, 1e-3);

  // ---- dose, treatment, organisms ----
  const qR = fill || empty ? Math.abs(Q) : 0;                              // through the reactor (none on the by-pass)
  const thru = byp ? 0 : qR;
  b.dose = thru > 1 ? (iTrue * B.qTa) / thru : 0; b.doseM = b.dose * ms;
  const treat = !byp && out > 0.02, LR = treat ? B.lr * Math.min(thru > 1 ? b.dose : 3, 1.5) : 0; b.lr = LR;
  const recOk = !byp && b.ready && b.doseM >= 0.95;
  const intake = (fill && Q > 0) || (empty && Q < 0), discharge = (fill && Q < 0) || (empty && Q > 0);
  const cIn = W.org * (fill && Q > 0 && !byp ? 1 - B.filt : 1) * 10 ** -LR;
  const vol = (Math.abs(Q) / 3600) * dt;
  // concentration of the water leaving the tanks into the main (for discharges and transfers)
  let outQ = 0, outC = 0, outU = 0, outX = 0;
  for (const t of B.tanks) { const qq = -Math.min(qi[t.id], 0); if (qq > 0) { outQ += qq; outC += qq * b.c[t.id]; outU += qq * b.u[t.id]; outX += qq * b.ex[t.id]; } }
  const mainC = outQ > 0 ? outC / outQ : 0, mainU = outQ > 0 ? outU / outQ : b.uvt, mainX = outQ > 0 ? outX / outQ : 0;
  const srcC = intake ? cIn : mainC, srcU = intake ? uvtIn : mainU, srcX = intake ? W.d1 : mainX;
  let ovfQ = 0;
  for (const t of B.tanks) {
    const id = t.id, dq = ((qi[id] - (qe[id] || 0)) / 3600) * dt;           // m3 this step, + into the tank
    if (dq > 0) {
      const v0 = b.t[id], v1 = v0 + dq;
      b.c[id] = (b.c[id] * v0 + srcC * dq) / v1; b.u[id] = (b.u[id] * v0 + srcU * dq) / v1; b.ex[id] = (b.ex[id] * v0 + srcX * dq) / v1;
      if (v1 > t.cap) { ovfQ += ((v1 - t.cap) / dt) * 3600; b.ovf += v1 - t.cap; b.t[id] = t.cap; } else b.t[id] = v1;   // pressed up: out of the air pipe
    } else b.t[id] = Math.max(b.t[id] + dq, 0);
    b.q[id] = qi[id] - (qe[id] || 0);
  }
  if (s.t - b.tDec >= 60 || s.t < b.tDec) {                                 // organisms dying off in the dark, counted once a minute
    const k = Math.exp(-Math.max(s.t - b.tDec, 0) / B.tauOrg); for (const t of B.tanks) b.c[t.id] = snap(b.c[t.id] * k, 1e-9); b.tDec = s.t;
  }
  if (air && n) b.airT += dt; else if (!n) b.airT = 0;                       // pumps run with air at the suction: they are to be stopped
  b.ovfQ = ovfQ;
  // what goes over the side: through the reactor (a second dose) and from the eductor (as it is in the tank)
  let dVol = 0, dOrg = 0;
  if (discharge) { dVol += vol; dOrg += vol * mainC * 10 ** -LR; }
  for (const t of B.tanks) if (qe[t.id]) { const ve = (qe[t.id] / 3600) * dt; dVol += ve; dOrg += ve * b.c[t.id]; }
  if (dVol > 0) { b.dis.vol += dVol; b.dis.org += dOrg; b.cDis = b.dis.org / b.dis.vol; }
  // the plant's record
  if (vol > 0) { if (recOk) b.treated += vol; else { b.untreated += vol; if (discharge) b.ovbBad += vol; } }

  // ---- filter: clogging by the solids of the water, back-flush at 0.5 bar ----
  if (fill && Q > 0 && !byp) b.clog += (Q / 3600) * dt * W.tss * (1 + 9 * (f.bwts_filter || 0)) * 4.3e-5;
  b.dpF = fill && Q > 0 && !byp ? kF * Q * Q * 0.1006 : 0;
  if (b.bw > 0) { b.bw = Math.max(b.bw - dt, 0); b.clog *= Math.exp(-dt / 8); }
  else if (b.dpF > 0.5 && m.bwts.on) b.bw = 30;
  b.clog = snap(Math.min(b.clog, 3), 1e-6);

  // ---- sleeves: wipers keep them clean; sea water standing in the reactor fouls them ----
  const wiping = m.bwts.on && !f.bwts_wiper;
  if (qR > 1 && !byp) { b.slv += (wiping ? 0.02 : 1) * (1 + W.tss / 20) * 2.3e-5 * dt; b.flushed = 0; }
  else if (!m.bwts.on && !b.flushed) b.slv += 5.8e-7 * dt;
  b.slv = clamp(b.slv, 0, 1);

  // ---- reactor temperature, fresh water flush, restrike ----
  if (b.flush > 0) { b.flush = Math.max(b.flush - dt, 0); if (s.fw) s.fw.tank = Math.max((s.fw.tank || 0) - (B.qFlush / 3600) * dt, 0); if (b.flush === 0) { b.flushed = 1; log('EVENT  Ballast water treatment: UV reactor flushed with fresh water', 'event'); } }
  const qCool = (byp ? 0 : qR) + (b.flush > 0 ? B.qFlush : 0), tw = s.env.tSea;
  const gain = (B.pLamp * b.uv - (b.tR - tw) * (B.uaR + (1025 * 4000 * qCool) / 3600)) / B.cR;
  b.tR = Math.abs(b.tR - tw) < 0.005 && b.uv === 0 ? tw : b.tR + gain * dt;
  if (m.bwts.on && b.tR > B.tTrip) { m.bwts.trip = 1; m.bwts.on = 0; m.bwts.cmd = 0; log('EVENT  Ballast water treatment: UV reactor temperature high, lamps switched off', 'alarm'); }
  if (b.wasOn && !m.bwts.on) b.cool = B.restrike;
  b.wasOn = m.bwts.on ? 1 : 0;
  if (b.cool > 0) b.cool = Math.max(b.cool - dt, 0);
  if (b.ref > 0) b.ref = Math.max(b.ref - dt, 0);
  m.bwts.lf = m.bwts.on ? 0.12 + 0.88 * b.uv : 0;

  // ---- flow shown, direction, operations for the Ballast Water Record Book ----
  const flowNow = Math.abs(Q) + b.edr + (fill || empty ? 0 : open.reduce((a, t) => a + Math.max(qi[t.id], 0), 0));
  b.flow = snap(lag(b.flow, Math.abs(Q), 4, dt), 1e-3);
  b.dir = Q > 1 ? (fill ? 1 : -1) : Q < -1 ? (fill ? -1 : 1) : 0;
  const kind = intake && Math.abs(Q) > 5 ? 'Uptake' : (discharge && Math.abs(Q) > 5) || b.edr > 2 ? 'Discharge' : flowNow > 5 ? 'Transfer' : '';
  if (kind) {
    if (!b.op || b.op.k !== kind) {
      if (b.op) closeOp(b);
      b.op = { k: kind, t0: s.t, c0: s.clock, pos: s.env.inPort ? 'in port' : s.orb && s.orb.trk ? posText(posAt(s, s.t)) : 'at sea', w: W.id, tanks: [], vol: 0, rec: 0, org: 0, via: '', ways: [], idle: 0 };
    }
    const o = b.op; o.t1 = s.t; o.c1 = s.clock; o.idle = 0;
    for (const t of B.tanks) if (Math.abs(b.q[t.id]) > 1 && !o.tanks.includes(t.id)) o.tanks.push(t.id);
    o.vol += (flowNow / 3600) * dt; if (vol > 0 && !recOk) o.rec += vol; o.org += dOrg;
    for (const w of [n && Math.abs(Q) > 5 ? 'pumps' : Math.abs(Q) > 5 ? 'gravity' : '', b.edr > 2 ? 'eductor' : '', byp && Math.abs(Q) > 5 ? 'BY-PASS' : '']) if (w && !o.ways.includes(w)) o.ways.push(w);
    o.via = o.ways.join(' + ');
  } else if (b.op) { b.op.idle += dt; if (b.op.idle > 30) { closeOp(b); b.op = 0; } }
}

function closeOp(b) {
  const o = b.op; if (!o || o.vol < 1) return;
  b.ops.push({ k: o.k, c0: o.c0, c1: o.c1, t0: o.t0, t1: o.t1, pos: o.pos, w: o.w, tanks: o.tanks.slice(), vol: Math.round(o.vol), rec: Math.round(o.rec), c: o.k === 'Discharge' && o.vol > 0 ? o.org / o.vol : -1, via: o.via });   // c: organisms per m3 discharged, -1 when not a discharge
  if (b.ops.length > 12) b.ops.splice(0, b.ops.length - 12);
}

/** Volume [m3] still in a tank when a pump at full flow becomes air-bound with the trim [m]: what is left for the eductor. */
export function residualFor(t, trim) {
  let lo = 0, hi = t.cap;
  for (let i = 0; i < 50; i++) { const mid = 0.5 * (lo + hi); if (suctionDepth(t, mid, trim) < (1 - 0.3 * BAL.airBound) * BAL.hSub) lo = mid; else hi = mid; }
  return 0.5 * (lo + hi);
}
