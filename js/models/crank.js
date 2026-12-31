// Crankshaft alignment: the crank web deflections, the main bearings' wear and clearances, and the bedplate,
// the hull and the shaft line behind the readings.
//
//  Published (paraphrased, cited in the reference data): the engine maker's project guide - the cylinder
//  distance 875 mm, the semi-built crankshaft, the thrust bearing integrated at the aft end, the axial
//  vibration damper at the fore end. A class society's guidance notes on shafting alignment (2006):
//  deflections are an indirect verification of the crankshaft's stress level, measured between the webs
//  of every cylinder with a dial indicator at a predefined place, the shaft turned and read at prescribed
//  angles, the limits those of the engine designer (3/11.1, 5/5); the crankshaft is rigidly joined to the
//  shafting, so a changed line shaft bearing offset changes the deflections, most at the two aftmost
//  engine bearings, an unloaded aftmost bearing overloading the next one; the usual correction is the
//  offset of the foremost intermediate shaft bearing (3/11.1). A marine surveyors' institute article
//  (2015): the gauge between adjacent webs in centre-punch marks, the same marks every time; five
//  readings per unit - near the bottom on one side (the connecting rod is in the way of the bottom),
//  90 degrees, top, 270 degrees, near the bottom on the other side, the last returning to zero; the
//  vessel afloat with the draughts recorded; the vertical deflection top minus bottom, plotted as a
//  curve against the maker's limits; the causes - uneven main bearing wear, an excessive clearance that
//  puts the load on another bearing, misalignment with the driven unit, overload and poor oil; the
//  remedies - correct the bearings and measure again. An engine maker's encyclopedia entry: deflections
//  taken on an engine at ambient temperature and compared with the baseline.
//  The simulator's own: the crankshaft as a beam on its seven main bearings (Euler-Bernoulli finite
//  elements, four per span, the throw a tenth as stiff in bending as the journal), the weights of shaft,
//  running gear and flywheel, the gauge radius, the limits for this stroke, the clearances, the wear
//  rates, the thermal bow of the bedplate, the hull's curvature at the engine seating, the foundation
//  and shaft line faults, the temperature of a worn shell.
//
//  The beam: nodes (v, theta); element stiffness EI/l^3 [12 6l -12 6l; 6l 4l^2 -6l 2l^2; -12 -6l 12
//  -6l; 6l 2l^2 -6l 4l^2]; the bearings prescribe v at their nodes (the shell's height: wear, foundation,
//  hull and thermal bow); the free degrees of freedom are solved for; a bearing whose reaction would
//  pull the shaft down is released - the journal floats above its worn shell - and the beam is solved
//  again. The web opening of a throw is the change of slope across it; the gauge at radius r_g opposite
//  the pin, turned with the shaft, finds the fibre at the top shortened by r_g theta and the one at the
//  bottom lengthened by it: top minus bottom = -2 r_g theta, so a sagging throw (a low bearing beside
//  it) reads negative, a hogging one (the flywheel overhang, a high bearing) positive. With the two
//  near-bottom readings 30 degrees either side of the bottom, the vertical deflection T - (B1 + B2)/2
//  is -1.866 r_g theta. The horizontal plane the same way: P - S = 2 r_g theta_h.
import { clamp, sat01 } from '../core/util.js';
import { DK } from './dock.js';

export const CK = {
  L: 0.875, nSpan: 6, nE: 4,                           // cylinder distance [m] (published), spans, elements per span
  dJ: 0.5, E: 206e9, throwF: 0.1,                      // journal diameter [m], steel, the throw's bending stiffness as a share of the journal's
  rG: 0.9, offB: 30,                                   // gauge radius from the axis [m]; the near-bottom readings 30 deg from the bottom
  wShaft: 45e3, pRun: 53e3,                            // crankshaft weight [N/m], running gear of a unit at its pin [N]
  fore: { len: 0.5, p: 20e3 }, aft: { lenT: 1.0, lenF: 1.6, p: 78e3, yT: -0.04 },   // fore overhang: damper, chain drive; the thrust bearing 1.0 m aft of bearing 7 (set 0.04 mm low at the works), the flywheel at 1.6 m
  sl: { d: 0.45, len: 6.0, off: -4 },                  // intermediate shaft to its bearing [m]; the bearing settled 4 mm low at full severity
  lim: { normal: 0.1, realign: 0.22, max: 0.36, aftRealign: 0.3, aftMax: 0.45 },   // mm (the simulator's own for this stroke)
  clr: { c0: 0.42, max: 0.55 },                        // top clearance new, the limit [mm]
  wear: { base: 3e-6, dry: 0.05, hot: 0.12, fault: 0.1, water: 2 },   // mm/h: running, without oil, a hot shell, the wear fault; x per % water over 0.3
  hull: { kappa: 2.5e-5, dock: -3e-5 },                // curvature of the seating [1/m]: loaded + (sagging) / ballast -; on the blocks hogging
  thermal: { bow: 0.08, tCold: 25, tHot: 80 },         // bow of the bedplate [mm] hot against cold (jacket outlet)
  chocks: { sag: 0.8 },                                // mm the aft seating has gone down at the thrust bearing with the holding-down bolts slack, full severity
  gauge: { noise: 0.003, bad: 0.05 },                  // mm scatter of a reading, a defective gauge
  dtWear: 10, wearRef: 0.25, devLim: 5,                // K a shell worn 0.25 mm runs hotter at speed; the deviation alarm
  maxHist: 10,
};

function layout() {
  const L = CK.L, EIj = (CK.E * Math.PI * CK.dJ ** 4) / 64, EIt = CK.throwF * EIj;
  const x = [-CK.fore.len, 0], EI = [EIj];
  for (let j = 0; j < CK.nSpan; j++) for (let e = 1; e <= CK.nE; e++) { x.push(j * L + (e / CK.nE) * L); EI.push(e === 2 || e === 3 ? EIt : EIj); }
  x.push(CK.nSpan * L + CK.aft.lenT); EI.push(EIj);                   // the thrust bearing
  x.push(CK.nSpan * L + CK.aft.lenF); EI.push(EIj);                   // the flywheel and the coupling flange
  return { x, EI, EIj, EIt, thrust: x.length - 2 };
}
export const LAYOUT = layout();
export const NB = CK.nSpan + 1;                                       // main bearings; the thrust bearing is the eighth support
export const xThrust = CK.nSpan * CK.L + CK.aft.lenT;
const supportNode = (k) => 1 + CK.nE * k;
const midNode = (j) => 1 + CK.nE * j + CK.nE / 2;
const xBrg = (k) => k * CK.L;
const xC = (CK.nSpan * CK.L) / 2;
export const X_BRG = [0, 1, 2, 3, 4, 5, 6].map(xBrg);

/**
 * Euler-Bernoulli beam: nodes x [m], EI per element [N m2], a uniform load w [N/m, + up], point loads {node, f, m}
 * and supports {node, v} prescribing the vertical position. Returns the nodal (v, theta) and the reactions of
 * the supports [N, + up on the beam].
 */
export function beamSolve(x, EI, w, loads, supports) {
  const n = x.length, N = 2 * n, K = new Float64Array(N * N), F = new Float64Array(N);
  for (let e = 0; e < n - 1; e++) {
    const l = x[e + 1] - x[e], l2 = l * l, c = EI[e] / (l2 * l);
    const ke = [[12, 6 * l, -12, 6 * l], [6 * l, 4 * l2, -6 * l, 2 * l2], [-12, -6 * l, 12, -6 * l], [6 * l, 2 * l2, -6 * l, 4 * l2]];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) K[(2 * e + a) * N + 2 * e + b] += c * ke[a][b];
    F[2 * e] += (w * l) / 2; F[2 * e + 1] += (w * l2) / 12; F[2 * e + 2] += (w * l) / 2; F[2 * e + 3] -= (w * l2) / 12;
  }
  for (const p of loads) { F[2 * p.node] += p.f || 0; F[2 * p.node + 1] += p.m || 0; }
  const K0 = K.slice(), F0 = F.slice();
  for (const sp of supports) {
    const d = 2 * sp.node, val = sp.v;
    for (let i = 0; i < N; i++) { F[i] -= K[i * N + d] * val; K[i * N + d] = 0; K[d * N + i] = 0; }
    K[d * N + d] = 1; F[d] = val;
  }
  for (let c = 0; c < N; c++) {                                       // Gaussian elimination, partial pivoting
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(K[r * N + c]) > Math.abs(K[p * N + c])) p = r;
    if (p !== c) { for (let j = 0; j < N; j++) { const t = K[c * N + j]; K[c * N + j] = K[p * N + j]; K[p * N + j] = t; } const t = F[c]; F[c] = F[p]; F[p] = t; }
    const piv = K[c * N + c]; if (Math.abs(piv) < 1e-300) continue;
    for (let r = c + 1; r < N; r++) { const m = K[r * N + c] / piv; if (!m) continue; for (let j = c; j < N; j++) K[r * N + j] -= m * K[c * N + j]; F[r] -= m * F[c]; }
  }
  const u = new Float64Array(N);
  for (let r = N - 1; r >= 0; r--) { let sum = F[r]; for (let j = r + 1; j < N; j++) sum -= K[r * N + j] * u[j]; u[r] = sum / K[r * N + r]; }
  const R = supports.map((sp) => { const d = 2 * sp.node; let r = -F0[d]; for (let i = 0; i < N; i++) r += K0[d * N + i] * u[i]; return r; });
  return { u, R };
}

/**
 * The crankshaft at rest on its bearings: heights y and sideways offsets z of the seven main shells and the
 * thrust bearing [mm], the intermediate shaft bearing high by slOff [mm]. Returns per unit the vertical
 * deflection v as the gauge reads it (T - mean of the near-bottom readings) and the top-bottom value vTB,
 * the horizontal h, per support (seven main bearings, then the thrust bearing) the reaction R [kN] and
 * whether the journal floats above the shell (unl).
 */
export function crankStatics(y, z, slOff = 0) {
  const loads = [{ node: 0, f: -CK.fore.p }];
  for (let j = 0; j < CK.nSpan; j++) loads.push({ node: midNode(j), f: -CK.pRun });
  const EIs = (CK.E * Math.PI * CK.sl.d ** 4) / 64, ls = CK.sl.len, d = slOff / 1000;
  loads.push({ node: LAYOUT.x.length - 1, f: -CK.aft.p + (3 * EIs * d) / (ls * ls * ls), m: (3 * EIs * d) / (ls * ls) });
  const NS = NB + 1, node = (k) => (k < NB ? supportNode(k) : LAYOUT.thrust), active = y.map(() => true);
  let res, sup;
  for (let it = 0; it < NS; it++) {
    sup = []; for (let k = 0; k < NS; k++) if (active[k]) sup.push({ node: node(k), v: y[k] / 1000, k });
    res = beamSolve(LAYOUT.x, LAYOUT.EI, -CK.wShaft, loads, sup);
    let worst = -1, rMin = -20; sup.forEach((sp, i) => { if (res.R[i] < rMin) { rMin = res.R[i]; worst = sp.k; } });
    if (worst < 0 || sup.length <= 2) break;
    active[worst] = false;
  }
  const R = y.map(() => 0); sup.forEach((sp, i) => { R[sp.k] = res.R[i] / 1000; });
  const slope = (u, j) => u[2 * (1 + CK.nE * j + 3) + 1] - u[2 * (1 + CK.nE * j + 1) + 1];
  const th = [], thH = [];
  for (let j = 0; j < CK.nSpan; j++) th.push(slope(res.u, j));
  const rh = beamSolve(LAYOUT.x, LAYOUT.EI, 0, [], y.map((_, k) => ({ node: node(k), v: z[k] / 1000 })));
  for (let j = 0; j < CK.nSpan; j++) thH.push(slope(rh.u, j));
  const cB = Math.cos((CK.offB * Math.PI) / 180);
  return { th, thH, v: th.map((t) => -(1 + cB) * CK.rG * t * 1000), vTB: th.map((t) => -2 * CK.rG * t * 1000), h: thH.map((t) => 2 * CK.rG * t * 1000), R, unl: active.map((a) => (a ? 0 : 1)) };
}

/** The class of a vertical reading of unit j (0..5): 0 normal, 1 above normal, 2 realignment recommended, 3 beyond the maximum. */
export function deflClass(v, j) {
  const a = Math.abs(v), aft = j === CK.nSpan - 1;
  return a > (aft ? CK.lim.aftMax : CK.lim.max) ? 3 : a > (aft ? CK.lim.aftRealign : CK.lim.realign) ? 2 : a > CK.lim.normal ? 1 : 0;
}

const rand = (ck) => { ck.seed = (ck.seed * 1664525 + 1013904223) % 4294967296; return ck.seed / 4294967296; };
const engineTemp = (s) => (s.ht ? s.ht.tOut : 30);
export const thermalState = (s) => sat01((engineTemp(s) - CK.thermal.tCold) / (CK.thermal.tHot - CK.thermal.tCold));
const inDock = (s) => !!(s.dock && s.dock.in && s.dock.level < DK.afloat);
export const loadState = (s) => (!s.bal ? 'loaded' : s.bal.cargo > 0.8 ? 'loaded' : s.bal.cargo < 0.2 ? 'ballast' : 'part loaded');
/** The curvature of the engine seating [1/m]: the hull's hog or sag, the blocks in dock. */
export const seatingCurvature = (s) => (inDock(s) ? CK.hull.dock : CK.hull.kappa * 2 * ((s.bal ? s.bal.cargo : 1) - 0.5));

/** The heights [mm] of the seven shells as they are now: wear, foundation, hull and thermal bow. */
export function bearingHeights(s) {
  const ck = s.ck, f = s.f, kap = seatingCurvature(s), tau = thermalState(s), sev = f.ck_chocks || 0;
  const y = [], z = [];
  for (let k = 0; k <= NB; k++) {                                     // the seven main bearings, then the thrust bearing
    const dx = (k < NB ? xBrg(k) : xThrust) - xC, wear = k < NB ? ck.wear[k] : 0, found = k < NB ? ck.found[k] : ck.found[NB - 1] + CK.aft.yT;
    y.push(-wear + found - CK.chocks.sag * sev * Math.max(0, dx / CK.L / 3.5) + 0.5 * kap * dx * dx * 1000 + CK.thermal.bow * tau * (1 - (dx / (3 * CK.L)) ** 2));
    z.push((k < NB ? ck.zBase[k] : 0) + 0.15 * wear);
  }
  return { y, z, kap, tau };
}

/** The deflections as they are now, without the gauge: for the instructor and the checks. */
export function deflectionsNow(s) {
  const { y, z, kap, tau } = bearingHeights(s);
  const st = crankStatics(y, z, CK.sl.off * (s.f.ck_shaftline || 0));
  return { ...st, y, z, kap, tau };
}

export function initCrank(s) {
  s.ck = {
    wear: [0.004, 0.006, 0.003, 0.005, 0.006, 0.004, 0.008], found: [0, 0, 0, 0, 0, 0, 0], zBase: [0, 0.01, -0.01, 0, 0.01, 0, -0.01],
    clr: [-1, -1, -1, -1, -1, -1, -1], clrT: -1, hist: [], n: 0, seed: 12345, dev: 0, devK: 0, tDev: 0, base: [],
  };
  const w = s.ck.wear; s.ck.wear = [0, 0, 0, 0, 0, 0, 0];
  const tau0 = s.ht ? s.ht.tOut : 0;                                   // the baseline: new shells, cold, even keel, afloat
  if (s.ht) s.ht.tOut = CK.thermal.tCold;
  const cargo = s.bal ? s.bal.cargo : 1; if (s.bal) s.bal.cargo = 0.5;
  s.ck.base = deflectionsNow(s).v.map((x) => Math.round(x * 100) / 100);
  if (s.ht) s.ht.tOut = tau0; if (s.bal) s.bal.cargo = cargo;
  s.ck.wear = w;
}
export function upgradeCrank(s) { if (!s.ck) initCrank(s); }

/** The five gauge readings of every unit [1/100 mm], zeroed near the bottom on one side, and the record. */
export function takeDeflections(s, log) {
  const ck = s.ck, now = deflectionsNow(s), bad = s.f.ck_gauge || 0, scat = CK.gauge.noise + CK.gauge.bad * bad;
  const cB = Math.cos((CK.offB * Math.PI) / 180), sB = Math.sin((CK.offB * Math.PI) / 180);
  const gap = (tv, thh, phi) => CK.rG * (tv * Math.cos(phi) - thh * Math.sin(phi)) * 1000;   // mm, phi from the bottom, + towards port
  const r = [], v = [], h = [], cls = [];
  for (let j = 0; j < CK.nSpan; j++) {
    const tv = now.th[j], thh = now.thH[j], phi0 = (-CK.offB * Math.PI) / 180;
    const read = (phi) => Math.round((gap(tv, thh, phi) - gap(tv, thh, phi0) + (rand(ck) - 0.5) * 2 * scat) * 100);
    const B1 = 0, P = read(-Math.PI / 2), T = read(Math.PI), S = read(Math.PI / 2), B2 = read(-phi0);
    r.push([B1, P, T, S, B2]);
    v.push((T - (B1 + B2) / 2) / 100); h.push((P - S) / 100); cls.push(deflClass((T - (B1 + B2) / 2) / 100, j));
  }
  void cB; void sB;
  const rec = { t: s.t, r, v, h, cls, max: Math.max(...v.map(Math.abs)), cond: now.tau > 0.5 ? 'warm' : 'cold', tEng: Math.round(engineTemp(s)), load: loadState(s),
    dF: s.bal ? +s.bal.dF.toFixed(2) : 0, dA: s.bal ? +s.bal.dA.toFixed(2) : 0, afloat: inDock(s) ? 0 : 1, unl: now.unl.slice(), R: now.R.map((x) => Math.round(x)) };
  ck.hist.push(rec); if (ck.hist.length > CK.maxHist) ck.hist.shift(); ck.n++;
  const worst = Math.max(...cls);
  if (log) log(`MAINT  Crankshaft deflections taken (${rec.cond}, ${rec.load}, ${rec.afloat ? 'afloat' : 'in dock'}): ${v.map((x) => (x >= 0 ? '+' : '') + x.toFixed(2)).join(' / ')} mm - ${worst >= 3 ? 'BEYOND THE MAXIMUM' : worst === 2 ? 'realignment recommended' : worst === 1 ? 'above normal' : 'all normal'}`, worst >= 2 ? 'alarm' : 'event');
  return rec;
}

/** The top clearances with the feeler gauge [mm]. */
export function measureClearances(s, log) {
  const ck = s.ck;
  for (let k = 0; k < NB; k++) ck.clr[k] = Math.round((CK.clr.c0 + ck.wear[k] + (rand(ck) - 0.5) * 0.02) * 100) / 100;
  ck.clrT = s.t;
  const over = ck.clr.map((c, k) => (c > CK.clr.max ? k + 1 : 0)).filter((k) => k);
  if (log) log(`MAINT  Main bearing clearances measured: ${ck.clr.map((c) => c.toFixed(2)).join(' / ')} mm${over.length ? ` - bearing ${over.join(', ')} above the limit ${CK.clr.max.toFixed(2)}` : ' - all within the limit'}`, over.length ? 'alarm' : 'event');
}

/** New shells in bearing k (1..7): the wear gone, the clearance as fitted. */
export function renewBearing(s, k) {
  const ck = s.ck; ck.wear[k - 1] = 0; ck.clr[k - 1] = Math.round((CK.clr.c0 + (rand(ck) - 0.5) * 0.02) * 100) / 100; ck.clrT = s.t;
}
/** The crankcase inspection: shells found damaged are renewed, the clearances recorded. */
export function crankInspection(s, log) {
  for (let k = 1; k <= NB; k++) if (s.ck.wear[k - 1] > 0.1) renewBearing(s, k);
  measureClearances(s, log);
}

export function stepCrank(s, dt, log) {
  const ck = s.ck; if (!ck) return;
  const f = s.f, me = s.me, lo = s.lo, rpmF = clamp(Math.abs(me.rpm) / 120, 0, 1.2), run = Math.abs(me.rpm) > 5 ? 1 : 0;
  const noOil = lo.pIn < 0.6 && rpmF > 0.05 ? 1 : 0, waterF = 1 + CK.wear.water * Math.max(0, (lo.water || 0) - 0.3), load = clamp(me.load / 100, 0, 1.2);
  for (let k = 0; k < NB; k++) {
    const rate = (CK.wear.base * (0.3 + 0.7 * load) * run + CK.wear.dry * noOil + (CK.wear.hot * (f['brg' + (k + 1)] || 0) + CK.wear.fault * (f['ckwear' + (k + 1)] || 0)) * (0.3 + rpmF)) * waterF;
    ck.wear[k] = Math.min(ck.wear[k] + (rate * dt) / 3600, 1.5);
  }
  // the deviation of one bearing's temperature from the mean of the others (the monitoring system's cue)
  let dev = 0, devK = 0;
  if (rpmF > 0.1 && lo.brg) {
    for (let k = 0; k < NB; k++) { let m = 0; for (let i = 0; i < NB; i++) if (i !== k) m += lo.brg[i]; m /= NB - 1; const d = lo.brg[k] - m; if (d > dev) { dev = d; devK = k + 1; } }
  }
  ck.dev = dev; ck.devK = devK; ck.tDev = dev > CK.devLim ? ck.tDev + dt : 0;
  if (ck.tDev > 300 && ck.tDev - dt <= 300 && log) log(`ME     Main bearing ${devK} temperature ${dev.toFixed(1)} K above the mean of the others - a worn or damaged shell: deflections and clearances at the next stop`, 'alarm');
}
