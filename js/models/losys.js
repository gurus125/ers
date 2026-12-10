// Main lubricating oil system in detail: automatic back-flushing filter, screw pumps with
// internal leakage, oil in circulation and oil mist in the crankcase compartments.
//
//  Automatic filter. The oil passes filter candles from the inside to the outside. Dirt collects
//  on the candles and the differential pressure rises. A flushing arm, turned by a small motor and
//  worked with control air, connects one group of candles after the other to the sludge outlet:
//  filtered oil flows backwards through them and takes the dirt away. A cycle starts at a set
//  differential pressure or, at the latest, when the timer has run out. What flushing cannot
//  remove (lacquer, fibres) stays on the candles until they are cleaned by hand; the plant then
//  runs on the by-pass filter. A filter that flushes all the time tells of dirty oil or of
//  candles that need cleaning.
//
//  Pumps. A screw pump delivers its swept volume less the oil that leaks back through the
//  clearances; the leakage grows with the pressure and with thin (hot) oil, and with wear.
//
//  Sump. The level gauge shows the oil in the tank, not the oil charge: with a pump running part
//  of the charge is in the engine and in the pipes, and warm oil takes more room.
//
//  Oil mist. Each crankcase compartment is sampled; a hot bearing shows in the compartments next
//  to it long before the other compartments follow.
//
//  All figures are the simulator's own (chosen to be plausible), not those of a maker.
import { clamp, lag } from '../core/util.js';

export const LS = {
  // automatic filter
  dp0: 0.22,          // differential pressure of the clean filter at rated flow and viscosity [bar]
  kDp: 14,            // rise of the differential pressure with the fouling
  dpStart: 0.5,       // a cycle starts at this differential pressure [bar] ...
  tDp: 5,             // ... held for [s]
  tTimer: 3600,       // or after this time [s]
  tCyc: 30,           // length of a cycle [s]
  left: 0.1,          // part of the removable dirt left after a cycle
  dirt: 4e-6,         // fouling per second with oil of normal condition
  insol0: 0.4,        // insolubles of that oil [%]
  stick: 0.02,        // part of the dirt that flushing does not remove
  dirtF: 0.004,       // extra fouling per second with the malfunction at full severity ...
  stickF: 0.3,        // ... and the part of it that sticks
  pAir: 4.0,          // control air needed for a cycle [bar]
  qFlush: 0.03,       // part of the oil flow used for flushing during a cycle
  rateHi: 6,          // alarm: cycles in an hour
  // by-pass filter
  dpByp0: 0.3,        // differential pressure of the clean by-pass filter [bar]
  bypFoul: 3,         // it fouls so many times faster (small area)
  // pumps
  qSwept: 216.5,      // swept flow of one pump [m3/h]
  slip: 0.03,         // internal leakage of a pump in good order at the reference point
  slipWear: 1.17,     // added leakage of a worn pump at full severity
  pRef: 3.17, vRef: 78,   // reference point: discharge pressure [bar], viscosity [cSt]
  two: 0.8,           // two pumps in parallel: delivery per pump against the higher resistance
  pRelief: 5.6,
  // oil charge
  vCirc: 1.2,         // oil in the engine and the pipes with a pump running [m3]
  tFill: 25, tDrain: 240,   // filling the system / draining back to the tank [s]
  beta: 0.0007,       // thermal expansion [1/K]
  tRef: 40,           // temperature the charge is reckoned at [deg C]
  // oil mist
  mist0: 0.05, mistRun: 0.1,   // background, and with the engine at rated speed [mg/l]
  mistBrg: 1.6,       // hot main bearing at full severity and rated speed
  mistLiner: 1.2,     // blow-by past a worn liner
  mistDry: 0.56,      // bearings running without oil
  mistXhd: 1.4,       // hot crosshead bearing at full severity and rated speed (no temperature sensor there)
  xhdGrow: 3.5e-4,    // such a bearing gets worse while the engine turns: severity per second at rated speed
  mistX: 1.3, tX: 10, // mist that a hot spot ignites [mg/l], after [s]: the crankcase relief valves lift
  cross: 0.15,        // part of a rise that reaches the other compartments
  tauMist: 20,
};

export const newFilter = () => ({ auto: 1, req: 0, ph: 0, n: 0, tSince: 0, rate: 0, perm: 0.03, byp: 0, ind: 0.02, tDp: 0, why: '', qFl: 0, stuck: 0, reqFail: 0, clk: 0, ts: [] });

export function upgradeLoSys(s) {
  const lo = s.lo;
  if (!lo.af) lo.af = { ...newFilter(), perm: Math.min(lo.filt ?? 0.05, 0.03) };
  if (!lo.af.ts) { lo.af.ts = []; lo.af.clk = 0; }
  if (!lo.om) lo.om = Array(6).fill(lo.mist ?? LS.mist0);
  if (lo.omOk === undefined) lo.omOk = 1;
  if (lo.ccx === undefined) lo.ccx = 0;
  if (lo.circ === undefined) {
    lo.circ = s.m && s.m.lop1 && (s.m.lop1.on || s.m.lop2.on) ? LS.vCirc : 0;
    lo.charge = (lo.sump + lo.circ) / (1 + LS.beta * ((lo.tSump ?? 30) - LS.tRef));       // the level of an older state is kept
    lo.slip = 0;
  }
}

/** Oil in the sump tank [m3] for a charge, the oil in circulation and the oil temperature. */
export const sumpVolume = (charge, circ, t) => Math.max(charge * (1 + LS.beta * (t - LS.tRef)) - circ, 0);

/** Internal leakage of one pump as a part of its swept flow. */
export const pumpSlip = (p, visc, wear = 0) => clamp((LS.slip + LS.slipWear * wear) * (p / LS.pRef) * Math.sqrt(LS.vRef / Math.max(visc, 5)), 0, 0.97);

/** Differential pressure of the main filter [bar] at a flow [m3/h], viscosity ratio and fouling. */
export const filterDp = (q, vr, filt) => LS.dp0 * (q / 210) ** 2 * Math.sqrt(vr) * (1 + LS.kDp * filt);

/**
 * Working point of the pumps against the system. on1/on2: pumps running, wear1: wear of pump 1,
 * res(q): pressure the system needs at the pump discharge for a flow q [bar].
 * Returns the flow to the system [m3/h], the discharge pressure and the leakage of pump 1.
 */
export function pumpPoint(on1, on2, wear1, visc, suction, res) {
  const n = on1 + on2;
  if (!n || suction <= 0) return { q: 0, p: 0, slip: 0, spill: 0 };
  const cap = LS.qSwept * suction * (n > 1 ? LS.two : 1);
  const del = (p) => cap * (on1 * (1 - pumpSlip(p, visc, wear1)) + on2 * (1 - pumpSlip(p, visc, 0)));
  let a = 0, b = cap * n;
  for (let i = 0; i < 24; i++) { const q = 0.5 * (a + b); if (del(res(q)) > q) a = q; else b = q; }
  let q = 0.5 * (a + b), p = res(q), spill = 0;
  if (p > LS.pRelief) {                                             // relief valve: the rest spills back to the sump
    let lo = 0, hi = q;
    for (let i = 0; i < 24; i++) { const x = 0.5 * (lo + hi); if (res(x) > LS.pRelief) hi = x; else lo = x; }
    spill = Math.max(del(LS.pRelief) - lo, 0); q = lo; p = LS.pRelief;
  }
  return { q, p, slip: pumpSlip(p, visc, wear1), spill };
}

/** Automatic filter: fouling, back-flushing cycles, by-pass. q: flow through the filter [m3/h]. */
export function stepFilter(lo, f, pAir, q, vr, dt) {
  const af = lo.af, flowing = q > 10;
  const dirt = LS.dirt * clamp((lo.insol ?? LS.insol0) / LS.insol0, 0.5, 6), bad = LS.dirtF * (f.lo_filter || 0);
  if (flowing && !af.byp) {
    const add = (dirt + bad) * dt, st = (dirt * LS.stick + bad * LS.stickF) * dt;
    lo.filt = clamp(lo.filt + add, 0, 1); af.perm = clamp(af.perm + st, 0, lo.filt);
  }
  if (flowing && af.byp) af.ind = clamp(af.ind + LS.bypFoul * dirt * dt, 0, 1);
  af.perm = Math.min(af.perm, lo.filt);
  // differential pressure of the element in service
  lo.dpFilt = af.byp ? LS.dpByp0 * (q / 210) ** 2 * Math.sqrt(vr) * (1 + LS.kDp * af.ind) : filterDp(q, vr, lo.filt);
  // control: start a cycle
  af.tSince += flowing ? dt : 0;
  af.clk += dt;                                                    // cycles in the last hour: their starting times are kept
  while (af.ts.length && af.clk - af.ts[0] > 3600) af.ts.shift();
  af.rate = af.ts.length;
  af.tDp = flowing && !af.byp && lo.dpFilt > LS.dpStart ? af.tDp + dt : 0;
  const can = flowing && !af.byp && pAir >= LS.pAir && !f.lo_af_fail;
  if (can || af.byp || !flowing) af.reqFail = 0; else if (af.req) af.reqFail = 1;
  af.stuck = flowing && !af.byp && !can && ((af.auto && (af.tDp > LS.tDp || af.tSince > LS.tTimer)) || af.reqFail) ? 1 : 0;
  if (af.ph <= 0 && can) {
    let why = '';
    if (af.req) why = 'by hand';
    else if (af.auto && af.tDp > LS.tDp) why = 'differential pressure';
    else if (af.auto && af.tSince > LS.tTimer) why = 'timer';
    if (why) { af.ph = LS.tCyc; af.why = why; af.n += 1; af.ts.push(af.clk); if (af.ts.length > 150) af.ts.shift(); af.tSince = 0; af.tDp = 0; af.req = 0; }
  }
  if (!can) af.req = 0;                                             // a request waits for the cycle in progress, no longer
  // a cycle in progress
  if (af.ph > 0) {
    if (!can) af.ph = 0;                                            // air lost or filter by-passed: the arm stops
    else {
      const rem = Math.max(lo.filt - af.perm, 0);
      lo.filt = af.perm + rem * Math.exp((Math.log(LS.left) / LS.tCyc) * dt);
      af.ph = Math.max(af.ph - dt, 0);
    }
  }
  af.qFl = af.ph > 0 ? LS.qFlush * q : 0;                            // m3/h to the sludge outlet (back to the sump)
  return af.qFl;
}

/** Oil mist in the six crankcase compartments [mg/l]; lo.mist is what the detector reports. */
export function stepMist(lo, f, rpmF, noOil, dt) {
  const src = Array(6).fill(0);
  for (let i = 1; i <= 7; i++) {                                     // main bearing i lies between units i-1 and i
    const x = LS.mistBrg * (f['brg' + i] || 0) * rpmF;
    if (i >= 2) src[i - 2] = Math.max(src[i - 2], x);
    if (i <= 6) src[i - 1] = Math.max(src[i - 1], x);
  }
  let hot = 0;
  for (let i = 1; i <= 7; i++) hot = Math.max(hot, f['brg' + i] || 0);
  for (let k = 1; k <= 6; k++) {
    const x = f['xhd' + k] || 0;
    src[k - 1] += LS.mistLiner * (f['liner' + k] || 0) * rpmF + LS.mistXhd * x * rpmF;
    if (x > 0 && rpmF > 0.05) f['xhd' + k] = Math.min(1, x + LS.xhdGrow * rpmF * rpmF * dt);      // training time scale
    hot = Math.max(hot, x);
  }
  const sum = src.reduce((a, b) => a + b, 0), base = LS.mist0 + LS.mistRun * rpmF + LS.mistDry * noOil;
  let hi = 0;
  for (let k = 0; k < 6; k++) {
    lo.om[k] = lag(lo.om[k], base + src[k] + LS.cross * (sum - src[k]) / 5, LS.tauMist, dt);
    hi = Math.max(hi, lo.om[k]);
  }
  lo.omOk = f.omd_fail ? 0 : 1;
  lo.mistTrue = hi;
  lo.mist = lo.omOk ? hi : 0;                                        // a failed detector reports nothing
  // mist above the ignition limit with a hot spot: explosion, the relief valves lift
  lo.ccxT = hi > LS.mistX && hot > 0.5 && !lo.ccx ? (lo.ccxT || 0) + dt : 0;
  if (lo.ccxT > LS.tX) { lo.ccx = 1; lo.ccxT = 0; for (let k = 1; k <= 6; k++) if (f['xhd' + k]) f['xhd' + k] = 1; }
}

/** Oil charge: oil up in the engine and pipes with a pump running, level in the sump tank. */
export function stepCharge(lo, pumping, leak, fill, dt) {
  lo.circ = lag(lo.circ, pumping ? LS.vCirc : 0, pumping ? LS.tFill : LS.tDrain, dt);
  lo.charge = clamp(lo.charge + (fill - leak) * dt, 0, 22);
  lo.sump = Math.min(sumpVolume(lo.charge, Math.min(lo.circ, lo.charge), lo.tSump), 20);
}


