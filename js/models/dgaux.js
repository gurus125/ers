// Auxiliaries of the generator engines: lubricating oil, cooling water, charge air, fuel leakage and crankcase.
//
// Each of the three sets has
//  - a wet sump (1.1 m3) drawn down by the oil consumption of the engine (0.7 g/kWh, a typical value for a medium-
//    speed engine of this size) and topped up by gravity from the generator LO storage tank; the engine-driven gear
//    pump (16 m3/h at 3-5 bar, published) through the LO cooler with its wax thermostatic valve (set point 66 C, published)
//    and the duplex filter into the engine; the pressure at the engine inlet follows the flow and the viscosity of
//    the SAE 40 oil (Walther equation), limited by the pressure regulating valve (5 bar) with the oil cold, less the
//    pressure loss of the filter, which grows with the dirt it collects; the electric pre-lubricating pump (0.5 bar)
//    runs in AUTO while the engine is stopped;
//  - the jacket cooling water: engine-driven pump (36 m3/h, published), wax thermostatic valve (set point 82 C,
//    published) to the HT/LT cooler on the LT system, expansion tank with make-up from the technical fresh water, and
//    the electric preheater built into the HT circuit (thermosiphon circulation, on/off thermostat at the published
//    set point of 70 C, automatic: on with the engine stopped, off when it runs) so that a stand-by engine can take
//    load at once;
//  - the charge air cooler and the turbocharger air filter, whose fouling raises charge air and exhaust temperatures;
//  - the leak-off tank of the fuel injection pipes with its level switch, and the oil mist of the crankcase.
// Heat balances: the heat the fuel leaves to the coolers (electrical.js, qCool) is split between jacket (35 %),
// charge air (53 %) and lubricating oil (12 %) after the published cooler capacities (302, 505 and 94 kW at 994 kW);
// jacket water with the metal it washes 1.5 MJ/K, the oil in the sump and the engine 2.4 MJ/K. The published figures are the
// set points of the thermostats and the normal bands of the readings; sizes, times and the rest are typical values
// or the simulator's own.
import { clamp, lag, sat01, nth } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';
import { DGE } from './electrical.js';

export const DGA = {
  sump: 1.1, sumpMin: 0.25, sumpLo: 0.5, sumpHi: 0.95,      // m3; below sumpMin the pump draws air
  cons: 0.7,                                              // g/kWh of engine power (typical)
  fill: 30, store: 6, storeInit: 0.7,                     // l/min through the filling valve; generator LO storage tank m3, level
  pump: { q0: 16, pReg: 5.0, pRef: 4.6 },                 // m3/h at rated speed (published); regulating valve [bar]; pressure before the filter at rated flow, oil at the set point
  visc: { t1: 40, v1: 150, t2: 100, v2: 15 },             // SAE 40: cSt at 40 and 100 C (typical)
  filt: { dp0: 0.5, dpAl: 1.5, hours: 2000 },             // bar at rated flow clean (published normal 0.5-1); alarm 1.5 (published); running hours to a dirty element
  lo: { t: 66, open: 64, band: 6, C: 2.4e6, ua: 9e3, cond: 300, loss: 150, fric: 12e3 },   // thermostat; J/K; cooler W/K; metal to oil W/K; to the room W/K; friction W
  share: { lo: 0.12, jw: 0.35, ca: 0.53 },
  pl: { p: 0.5 },
  ht: { t: 82, open: 80, band: 8, C: 1.5e6, q0: 36, ua: 20e3, loss: 250, preheat: 15e3, phOn: 65, phOff: 70, cold: 45, stbyLow: 50, warm: 3e-4 },   // pump m3/h and thermostat 70 C published; heater 15 kW typical; warm: K/s above which the preheater is seen to be warming the set
  exp: { vol: 0.3, lo: 0.3, fill: 20, leak: 2 },          // m3; low alarm; make-up l/min; leak l/min at full severity
  ca: { foulHours: 6000, filtHours: 3000, dT: 25, dp: 0.1, dExh: 30 },
  leak: { full: 300, al: 0.5 },                           // s to fill the leak-off tank at full severity; level switch
  mist: { base: 0.05, al: 0.7, tau: 180 },
};
/** Published normal bands of the readings (sources in docs/reference-data.md). */
export const DGE_NORM = { pLo: '3.1–4.5', tLo: '50–72', tHt: '70–85' };
export const DGA_MOTORS = ['dgpl1', 'dgpl2', 'dgpl3', 'dgph1', 'dgph2', 'dgph3'];
const VALVES = (k) => [`dgLoFill${k}`, `dgExpFill${k}`];

/** Kinematic viscosity [cSt] of the SAE 40 oil at t [C] (Walther, ASTM D341). */
export function oilVisc(t) {
  const V = DGA.visc, f = (v) => Math.log10(Math.log10(v + 0.7)), T = (c) => Math.log10(c + 273.15);
  const B = (f(V.v1) - f(V.v2)) / (T(V.t2) - T(V.t1)), A = f(V.v1) + B * T(V.t1);
  return Math.max(10 ** (10 ** (A - B * T(t))) - 0.7, 2);
}
const visc66 = oilVisc(DGA.lo.t);

export function newDgAux(g) {
  const run = g && g.n > 0.3, tHt = g ? g.tHt : 30, tLo = g ? g.tLo : 30;
  return {
    sump: 0.8, oilH: 0, cons: 0, qPump: 0, pPump: 0, dp: 0, side: 0, dirt: [0.1, 0], tv: 0, qLo: 0, dil: 0, tLo, qEng: 0,
    ht: { tHt, tv: 0, q: 0, exp: 0.7, ph: 1, heating: 0, qPh: 0, slope: 0, tLast: tHt, warming: 0 },
    ca: { foul: 0, filt: 0, tCa: g ? g.tCa || 30 : 30 },
    leak: 0, mist: DGA.mist.base, coldStarts: 0, last: g ? g.phase : 'stop', running: run ? 1 : 0,
  };
}
export function initDgAux(s) {
  s.dga = { store: DGA.storeInit, g: s.el.gen.map((g) => newDgAux(g)) };
  for (const id of DGA_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  for (let k = 1; k <= 3; k++) for (const id of VALVES(k)) if (s.v[id] === undefined) s.v[id] = 0;
}
export function upgradeDgAux(s) {
  if (!s.dga) { initDgAux(s); return; }
  if (s.dga.store === undefined) s.dga.store = DGA.storeInit;
  for (let i = 0; i < 3; i++) {
    if (!s.dga.g[i]) s.dga.g[i] = newDgAux(s.el.gen[i]);
    const n = newDgAux(s.el.gen[i]), x = s.dga.g[i];
    for (const k of Object.keys(n)) if (x[k] === undefined) x[k] = n[k];
    for (const b of ['ht', 'ca']) for (const k of Object.keys(n[b])) if (x[b][k] === undefined) x[b][k] = n[b][k];
  }
  for (const id of DGA_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  for (let k = 1; k <= 3; k++) for (const id of VALVES(k)) if (s.v[id] === undefined) s.v[id] = 0;
}
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

/** Thermostatic (wax) valve: opening 0..1 from the temperature, fully open at open + band. */
const wax = (t, open, band) => sat01((t - open) / band);

export function stepDgAux(s, dt, log = () => {}) {
  const D = DGA, f = s.f, v = s.v, m = s.m, el = s.el, bus = el.bus, tER = s.env.tER;
  const ltOk = s.lt.flow > 20 && v.ltDg ? 1 : 0, tLt = s.lt.tSup;
  for (let i = 0; i < 3; i++) {
    const g = el.gen[i], x = s.dga.g[i], k = i + 1, sev = (id) => f[nth(id, k)] || 0;
    const n = clamp(g.n, 0, 1.3), running = n > 0.3, stopped = g.phase === 'stop' || g.phase === 'trip';
    const eLoad = clamp(Math.max(g.p, 0) / DGE.etaGen / DGE.pR, 0, 1.25), pEng = eLoad * DGE.pR;     // engine load, kW
    const qFuel = running ? g.qCool || 0 : 0;                                                     // heat the fuel leaves to the coolers, W
    x.qEng = qFuel;
    // ---- starts: a cold engine ----
    if (g.phase === 'start' && x.last !== 'start' && x.ht.tHt < D.ht.cold) { x.coldStarts += 1; log(`DG${k} started cold: cooling water ${x.ht.tHt.toFixed(0)} °C`, 'event'); }
    x.last = g.phase; x.running = running ? 1 : 0;
    // ---- sump: consumption, dilution, filling ----
    x.cons = running ? (D.cons * pEng) / 3.6e6 : 0;                                              // kg/s
    const dilIn = sev('dg_dilut');
    x.dil = clamp(x.dil + (running ? dilIn / (4 * 3600) : 0) * dt, 0, 1);                        // the fuel in the oil reaches its full effect in four hours
    x.sump -= ((x.cons / 900) * dt) / D.sump;
    if (running && dilIn) x.sump += ((dilIn * 10) / 1000 / 3600) * dt / D.sump;                  // 10 l/h of fuel into the sump at full severity
    const fillV = v[`dgLoFill${k}`] || 0;
    if (fillV > 0 && s.dga.store > 0 && x.sump < 1.05) { const dv = (D.fill / 60000) * fillV * dt; x.sump += dv / D.sump; s.dga.store = Math.max(s.dga.store - dv / D.store, 0); }
    x.sump = clamp(x.sump, 0, 1.05);
    if (running) x.oilH += dt / 3600;
    // ---- lubricating oil pressure ----
    const suction = x.sump - (s.sk ? s.sk.dgDrop : 0) > D.sumpMin ? 1 : 0.3;   // the roll moves the oil away from the suction (seakeeping.js)
    x.qPump = D.pump.q0 * n * (1 - 0.8 * sev('dg_lo')) * suction;                                 // m3/h
    const nu = oilVisc(x.tLo) * (1 - 0.6 * x.dil), vr = nu / visc66;
    const pFlow = D.pump.pRef * (x.qPump / D.pump.q0) * vr ** 0.35;
    x.pPump = running ? Math.min(pFlow, D.pump.pReg) : 0;
    const dirtRate = (running ? 1 / (D.filt.hours * 3600) : 0) + sev('dg_lofilt') / 1500;
    x.dirt[x.side] = clamp(x.dirt[x.side] + dirtRate * dt, 0, 1.5);
    x.dp = running ? D.filt.dp0 * (x.qPump / D.pump.q0) * vr ** 0.3 * (1 + 4 * x.dirt[x.side]) : 0;
    const plOn = m[`dgpl${k}`] && m[`dgpl${k}`].on;
    const pl = plOn && stopped && n < 0.3 ? D.pl.p * (1 - sev('dg_pl')) * suction : 0;
    g.pLo = snap(lag(g.pLo, running ? Math.max(x.pPump - x.dp, 0) : pl, 1, dt), 1e-4);
    // pre-lubricating pump in AUTO runs while the engine is stopped; preheater in AUTO on below 65 C, off above the 70 C set point
    if (m[`dgpl${k}`]) m[`dgpl${k}`].cmd = g.pl && stopped && n < 0.3 ? 1 : 0;
    if (x.ht.heating && x.ht.tHt > D.ht.phOff) x.ht.heating = 0;
    else if (!x.ht.heating && x.ht.tHt < D.ht.phOn) x.ht.heating = 1;
    if (m[`dgph${k}`]) m[`dgph${k}`].cmd = x.ht.ph && stopped && n < 0.3 && x.ht.heating ? 1 : 0;
    // ---- lubricating oil temperature ----
    x.tv = wax(x.tLo, D.lo.open, D.lo.band) * (1 - sev('dg_lostat'));
    x.qLo = x.tv * D.lo.ua * (x.tLo - tLt) * (x.qPump / D.pump.q0) ** 0.8 * ltOk;
    const qLoIn = running ? D.share.lo * qFuel + D.lo.fric * n + 3e3 * sev('dg_mist') : 0;
    const qCond = D.lo.cond * (x.ht.tHt - x.tLo), qLoss = D.lo.loss * (x.tLo - tER);
    x.tLo += ((qLoIn + qCond - x.qLo - qLoss) / D.lo.C) * dt;
    g.tLo = x.tLo;
    // ---- jacket cooling water ----
    const h = x.ht;
    h.exp = clamp(h.exp - ((D.exp.leak * sev('dg_htleak')) / 60000 / D.exp.vol) * dt, 0, 1);
    const expV = v[`dgExpFill${k}`] || 0;
    if (expV > 0 && h.exp < 1 && s.fw && s.fw.tank > 0.05) { const dv = (D.exp.fill / 60000) * expV * dt; h.exp = Math.min(h.exp + dv / D.exp.vol, 1); s.fw.tank = Math.max(s.fw.tank - dv, 0); }
    const water = h.exp > 0.02 ? 1 : 0.1;                                                       // the pump draws air with the tank empty
    h.tv = wax(h.tHt, D.ht.open, D.ht.band) * (1 - sev('dg_htstat'));
    h.q = h.tv * D.ht.ua * (1 - sev('dg_ht')) * (h.tHt - tLt) * (n > 0.3 ? n ** 0.8 : 0) * ltOk * water;   // dg_ht: cooler fouled to the point of no cooling at full severity (the temperature rises at any load)
    const phOn = m[`dgph${k}`] && m[`dgph${k}`].on;
    h.qPh = phOn ? D.ht.preheat * (1 - sev('dg_preheat')) : 0;
    const qJw = running ? D.share.jw * qFuel * (1 + 0.2 * (1 - water)) : 0;
    h.tHt += ((qJw + h.qPh - h.q - qCond - D.ht.loss * (h.tHt - tER)) / D.ht.C) * dt;
    if (running && water < 1) h.tHt += (0.4 * eLoad) * dt / 60;                                  // steam pockets: the outlet temperature runs away
    h.slope = lag(h.slope, (h.tHt - (h.tLast ?? h.tHt)) / dt, 600, dt); h.tLast = h.tHt;         // K/s over the last ten minutes
    h.warming = phOn && h.slope > D.ht.warm ? 1 : 0;                                              // the preheater is doing its work: no stand-by alarm yet
    g.tHt = h.tHt;
    // ---- charge air cooler and air filter ----
    const c = x.ca;
    c.foul = clamp(c.foul + (running ? dt / (D.ca.foulHours * 3600) : 0), 0, 1);
    c.filt = clamp(c.filt + (running ? dt / (D.ca.filtHours * 3600) : 0), 0, 1);
    const fe = sat01(c.foul + sev('dg_caf'));
    c.tCa = lag(c.tCa, running ? (ltOk ? tLt + 5 + 11 * eLoad + D.ca.dT * fe : 60 + 50 * eLoad) : tER, running ? 60 : 1800, dt);
    g.tCa = c.tCa;
    x.caLoss = D.ca.dp * fe + 0.05 * c.filt;                                                    // charge air pressure lost
    x.exhAdd = running ? (D.ca.dExh * fe + 15 * c.filt) * eLoad : 0;                           // exhaust temperature gained
    const qCa = running ? D.share.ca * qFuel * ltOk : 0;
    g.qCool = x.qLo + h.q + qCa;                                                                // what reaches the LT system
    // ---- fuel leakage and oil mist ----
    x.leak = clamp(x.leak + (running ? sev('dg_fleak') / D.leak.full : 0) * dt, 0, 1);
    x.mist = lag(x.mist, D.mist.base + 0.9 * sev('dg_mist') * (running ? 1 : 0.1), D.mist.tau, dt);         // a stopped engine cools, the mist settles
    if (running && x.mist > D.mist.al && g.phase !== 'trip' && !g.trip) g.trip = 'Oil mist high';
  }
}

/** What keeps a stopped set from being a ready stand-by, for the readiness check and the page. */
export function dgStandbyBlock(s, i) {
  const g = s.el.gen[i], x = s.dga && s.dga.g[i];
  if (!x) return '';
  if (g.phase !== 'stop') return '';
  if (x.ht.tHt < DGA.ht.stbyLow) return `not preheated (${x.ht.tHt.toFixed(0)} °C)`;
  if (g.pLo < 0.3) return 'no pre-lubrication pressure';
  if (x.sump < DGA.sumpLo) return 'sump level low';
  if (x.ht.exp < DGA.exp.lo) return 'expansion tank level low';
  return '';
}
