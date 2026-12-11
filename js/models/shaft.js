// Shaft line: thrust bearing, intermediate shaft bearing, stern tube with its bearings, seals and
// gravity tanks, shaft earthing device and torsion meter.
//
//  The arrangement is the usual one of a single-screw ship with an oil-lubricated stern tube; all
//  dimensions and constants are the simulator's own, chosen to be typical for a shaft of this size.
//
//  Journal bearings   Petroff's relation for a full oil film:  mu = 2 pi^2 (eta n / p) (r / c)
//                     eta oil viscosity [Pa s], n speed [1/s], p = W / (L D) mean pressure [Pa],
//                     r / c ratio of radius to radial clearance. Below a certain value of the
//                     bearing number eta n / p the film breaks down and boundary friction is added
//                     (Stribeck curve). The friction power  P = mu W pi D n  heats the bearing;
//                     warm oil is thinner, so a healthy bearing settles by itself.
//  Thrust bearing     tilting pads:  mu = 3 sqrt(eta U / (p B)), U mean sliding speed, B pad length.
//                     The thrust comes from the propeller model, the oil from the main system.
//  Viscosity          eta(t) = eta40 exp(-0.045 (t - 40))
//  Heat balance       C dT/dt = P - sum UA (T - T_sink): to the sea through stern tube, shaft and
//                     propeller, to the circulating oil, to the cooling water coil (intermediate
//                     bearing) and to the engine room air.
//  Stern tube oil     pressure at the aft seal = rho_oil g (h_tank - h_shaft): the gravity tank in
//                     use sets it. The sea presses with rho_sea g (draught aft - h_shaft). The HIGH
//                     tank suits the loaded draught, the LOW tank the ballast draught; the oil must
//                     stay a little above the sea (0.3 to 0.5 bar).
//  Aft seal           the flow through the lip rings follows the pressure difference: oil to the sea
//                     while the oil pressure is higher, sea water into the oil while it is lower.
//                     A damaged lip also lets a little oil and water change places at equal pressure.
//                     Water raises the level of the gravity tank, emulsifies while the shaft turns,
//                     settles at the drain when it stands, and weakens the oil film.
//                     A pressure difference that is much too high wears the lips of a turning seal.
//  Earthing device    slip ring and brushes short the shaft to the hull; with poor contact the
//                     potential rises and the current passes through the bearings of the engine.
//  The friction of the shaft line is shown as power and efficiency; the propeller model of the ship
//  is not changed by it (its shaft efficiency is a constant of that model).
import { clamp, lag, sat01 } from '../core/util.js';
import { ME } from './mainengine.js';

const G = 9.81;
export const SFT = {
  hShaft: 3.4,                      // shaft centre line above the base line [m]
  hHigh: 15.4, hLow: 10.6,          // oil surface of the full gravity tanks above the base line [m]
  hTank: 0.5, vTank: 100,           // height [m] and contents [l] of each gravity tank
  rhoOil: 900, rhoSea: 1025,
  vSys: 1500,                       // oil in stern tube and pipes [l]
  dpRef: 0.3,                       // pressure of the oil above the sea the system is laid out for [bar]
  dpLow: 0.08, dpHigh: 0.60,        // alarm limits [bar]
  qNormal: 2 / 86400,               // consumption of a sound aft seal at dpRef [l/s] (two litres a day)
  kSeal: 0.012,                     // flow through a destroyed aft seal at dpRef [l/s]
  kMix: 0.08,                       // share of it that passes both ways without any pressure difference
  kVisc: 0.045, muB: 0.12, he0: 6e-9, cr: 1000,
  aft: { d: 0.50, l: 1.00, w: 300e3, eta40: 0.088, C: 150 },   // aft stern tube bearing: carries the propeller
  fwd: { d: 0.50, l: 0.40, w: 60e3, eta40: 0.088, C: 60 },     // forward stern tube bearing
  ib: { d: 0.42, l: 0.42, w: 90e3, eta40: 0.060, C: 40 },      // intermediate shaft bearing, own oil sump
  thr: { dm: 0.95, area: 0.36, b: 0.20, eta40: 0.095 },        // thrust collar: mean diameter, pad area, pad length
  thrustR: 9.3e5,                   // thrust at rated power [N]
  uaSea: 0.15, uaCirc: 0.05,        // aft bearing: to the sea; to the circulating oil [kW/K]
  uaFwd: 0.06, uaIbCw: 0.05, uaIbAir: 0.012,
  vFwd: 15, vIb: 40,                // forward seal tank, sump of the intermediate bearing [l]
  mvNormal: 30, mvAlarm: 80,
};

export const viscOil = (eta40, t) => eta40 * Math.exp(-SFT.kVisc * (t - 40));
/** Friction coefficient of a journal bearing: full film (Petroff) plus boundary friction at a low bearing number. */
export function muJournal(eta, n, p) {
  const he = eta * Math.abs(n) / p;
  return 2 * Math.PI * Math.PI * he * SFT.cr + SFT.muB * Math.exp(-he / SFT.he0);
}
/** Friction power [kW] of a journal bearing b at oil temperature t and shaft speed rpm; extra: added friction coefficient. */
export function journalPower(b, t, rpm, extra = 0) {
  const n = Math.abs(rpm) / 60;
  if (n < 1e-4) return 0;
  return (muJournal(viscOil(b.eta40, t), n, b.w / (b.d * b.l)) + extra) * b.w * Math.PI * b.d * n / 1000;
}
/** Friction power [kW] of the thrust bearing at a thrust [N], shaft speed and oil temperature. */
export function thrustPower(thrust, rpm, tOil) {
  const T = Math.abs(thrust), u = Math.PI * SFT.thr.dm * Math.abs(rpm) / 60;
  if (T < 1 || u < 1e-4) return 0;
  const mu = 3 * Math.sqrt(viscOil(SFT.thr.eta40, tOil) * u / ((T / SFT.thr.area) * SFT.thr.b));
  return mu * T * u / 1000;
}
const P_THR_R = thrustPower(SFT.thrustR, ME.rpmR, 45);
/** Sea pressure at the shaft centre line [bar gauge] at a draught aft [m]. */
export const seaPressure = (dA) => SFT.rhoSea * G * Math.max(dA - SFT.hShaft, 0) / 1e5;
/** Oil pressure at the shaft centre line [bar gauge] from a gravity tank ('high' | 'low') at a level 0..1. */
export const oilPressure = (tank, level = 1) => SFT.rhoOil * G * ((tank === 'high' ? SFT.hHigh : SFT.hLow) - SFT.hTank * (1 - level) - SFT.hShaft) / 1e5;
/** Appearance of an oil sample with a water content w [%]. */
export const oilLook = (w) => (w < 0.2 ? 'clear' : w < 1 ? 'hazy' : 'milky');

export const newShaft = () => ({
  tAft: 30, tFwd: 30, tIb: 30, pAft: 0, pFwd: 0, pIb: 0, pThr: 0, dtThr: 0, pLoss: 0, eta: 1,
  tkH: 0.7, tkL: 0.7, fwdTk: 0.8, ibLvl: 0.8, short: 0,
  pOil: 1.05, pSea: 0.75, dp: 0.3, qOil: 0, qWat: 0, lost: 0, used: 0, toEr: 0,
  water: 0, wFree: 0, w: 0, sW: 0, sT: -1, sLook: 'clear',
  mV: 5, ero: 0, torque: 0, power: 0, thrust: 0, req: '', drains: 0, tDrain: -1,
});

export function initShaft(s) {
  s.sft = newShaft();
  Object.assign(s.v, { stHigh: 1, stLow: 0, ibCw: 1 });
}

/** States saved by an earlier release: the single gravity tank becomes the HIGH tank. */
export function upgradeShaft(s) {
  if (s.sft) { const d = newShaft(); for (const k in d) if (s.sft[k] === undefined) s.sft[k] = d[k]; return; }
  s.sft = newShaft();
  const x = s.sft, lo = s.lo;
  if (lo && Number.isFinite(lo.stTank)) x.tkH = lo.stTank;
  if (lo && Number.isFinite(lo.tStern)) { x.tAft = lo.tStern; x.tFwd = Math.max(lo.tStern - 3, 20); x.tIb = Math.abs(s.me.rpm) > 20 ? 46 : 32; }
  if (s.v.stHigh === undefined) Object.assign(s.v, { stHigh: 1, stLow: 0, ibCw: 1 });
  x.pSea = seaPressure(s.bal ? s.bal.dA : 11); x.pOil = oilPressure('high', x.tkH); x.dp = x.pOil - x.pSea;
}

/** Tank in use: 'high', 'low' or '' (both valves shut or the open tank empty). */
export function tankInUse(s) {
  const x = s.sft, v = s.v;
  return v.stHigh && x.tkH > 0.01 ? 'high' : v.stLow && x.tkL > 0.01 ? 'low' : '';
}

export function stepShaft(s, dt) {
  const x = s.sft, lo = s.lo, f = s.f, v = s.v, m = s.m, env = s.env;
  const rpm = s.me.rpm, n = Math.abs(rpm) / 60, rpmF = Math.abs(rpm) / ME.rpmR, turns = rpmF > 0.02;

  // ---- work done by hand at the shaft line ----
  if (x.req) {
    const r = x.req; x.req = '';
    const fill = (key, vol) => { const add = Math.max(0.8 - x[key], 0); x[key] += add; x.used += add * vol; };
    if (r === 'tkH') fill('tkH', SFT.vTank);
    else if (r === 'tkL') fill('tkL', SFT.vTank);
    else if (r === 'fwd') fill('fwdTk', SFT.vFwd);
    else if (r === 'ib') fill('ibLvl', SFT.vIb);
    else if (r === 'drain') {                       // drain cock at the lowest point: the settled water first, then some oil
      const tk = tankInUse(s), out = 0.9 * x.wFree;
      x.drains++; x.tDrain = s.t;
      x.water -= out; x.wFree -= out;
      if (tk) { const key = tk === 'high' ? 'tkH' : 'tkL'; x[key] = Math.max(x[key] - (out + 3) / SFT.vTank, 0); }
    } else if (r === 'sample') { x.sW = x.w; x.sT = s.t; x.sLook = oilLook(x.w); }
  }

  // ---- pressures at the aft seal ----
  x.pSea = seaPressure(s.bal ? s.bal.dA : 11);
  const tk = tankInUse(s), key = tk === 'high' ? 'tkH' : 'tkL';
  // both tanks open: the oil of the HIGH tank runs down into the LOW tank until that overflows
  if (v.stHigh && v.stLow && x.tkH > 0.01) { const q = Math.min(0.5 * dt, x.tkH * SFT.vTank); x.tkH -= q / SFT.vTank; x.tkL = Math.min(x.tkL + q / SFT.vTank, 1); }
  if (tk && x.short > 0) { const q = Math.min(x.short, 0.5 * dt, x[key] * SFT.vTank); x.short -= q; x[key] -= q / SFT.vTank; }   // an open tank fills the stern tube again
  const tkNow = tankInUse(s);
  x.pOil = tkNow && x.short < 1 ? lag(x.pOil, oilPressure(tkNow, tkNow === 'high' ? x.tkH : x.tkL), 5, dt) : lag(x.pOil, x.pSea * (1 - sat01(x.short / 20)), 240, dt);   // shut in: the seals let it settle at the sea pressure; oil missing: no pressure
  x.dp = x.pOil - x.pSea;

  // ---- aft seal ----
  const seal = f.st_seal || 0, pump = 0.3 + 0.7 * sat01(rpmF * 3);     // a turning shaft carries more past a damaged lip
  const mix = SFT.kMix * SFT.kSeal * seal * pump;                         // a damaged lip also lets oil and water change places, whatever the pressures
  x.qOil = mix + (x.dp > 0 ? (SFT.qNormal + SFT.kSeal * seal) * (x.dp / SFT.dpRef) * pump : 0);
  x.qWat = mix + (x.dp < 0 ? (0.5 * SFT.qNormal + SFT.kSeal * seal) * (-x.dp / SFT.dpRef) * pump : 0);
  // ---- forward seal: its own small tank; when that is empty the lips run dry and stern tube oil follows into the engine room ----
  const fs = f.st_fwdseal || 0;
  x.fwdTk = clamp(x.fwdTk - fs * 0.004 * pump * dt / SFT.vFwd, 0, 1);
  const fwdDry = x.fwdTk < 0.03 ? 1 : 0, qEr = fwdDry * fs * 0.003 * pump;
  x.toEr += (fs * 0.004 * pump * (x.fwdTk > 0 ? 1 : 0) + qEr) * dt;
  if (s.blg) s.blg.wAftP = Math.min(s.blg.wAftP + (fs * 0.004 * pump * (x.fwdTk > 0 ? 1 : 0) + qEr) * dt / 4000, 2.5);   // up to the tank top (bilge.js)
  // ---- contents ----
  const out = (x.qOil + qEr) * dt;
  if (tkNow) {
    const k2 = tkNow === 'high' ? 'tkH' : 'tkL';
    x[k2] = clamp(x[k2] + (x.qWat * dt - out) / SFT.vTank, 0, 1);       // water coming in pushes the oil up into the tank
  } else x.short = clamp(x.short + out - x.qWat * dt, 0, 400);
  x.lost += x.qOil * dt;
  x.water = clamp(x.water + x.qWat * dt, 0, SFT.vSys * 0.5);
  x.wFree = lag(x.wFree, x.water * (turns ? 0.3 : 0.9), turns ? 900 : 1800, dt);
  x.w = 100 * (x.water - x.wFree) / SFT.vSys;                            // water carried in the oil [%]

  // ---- stern tube bearings ----
  const wet = 0.010 * sat01((x.w - 1.5) / 8), dry = 0.03 * sat01((x.short - 20) / 60);
  x.pAft = journalPower(SFT.aft, x.tAft, rpm, 0.012 * (f.st_brg || 0) + wet + dry);
  const circ = m.stlo.on ? SFT.uaCirc : 0, tEr = env.tER;
  x.tAft += (x.pAft - SFT.uaSea * (x.tAft - env.tSea) - circ * (x.tAft - tEr)) / SFT.aft.C * dt; x.tAft = Math.min(x.tAft, 160);
  x.pFwd = journalPower(SFT.fwd, x.tFwd, rpm, wet + dry) + 2 * fwdDry * rpmF;
  x.tFwd += (x.pFwd - SFT.uaFwd * (x.tFwd - 0.5 * (env.tSea + tEr)) - circ * (x.tFwd - tEr)) / SFT.fwd.C * dt; x.tFwd = Math.min(x.tFwd, 160);

  // ---- intermediate shaft bearing: oil ring in its own sump, cooling coil on the central cooling water ----
  x.ibLvl = clamp(x.ibLvl - (f.ib_oil || 0) * 0.016 * dt / SFT.vIb, 0, 1);
  const cw = v.ibCw && v.ltAux && s.lt.flow > 20 ? 1 - 0.97 * (f.ib_cool || 0) : 0;
  x.pIb = journalPower(SFT.ib, x.tIb, rpm, 0.04 * sat01((0.35 - x.ibLvl) / 0.2));
  x.tIb += (x.pIb - SFT.uaIbCw * cw * (x.tIb - s.lt.tSup) - SFT.uaIbAir * (x.tIb - tEr)) / SFT.ib.C * dt; x.tIb = Math.min(x.tIb, 160);

  // ---- thrust bearing: friction of the pads; the temperature rise is used by the lubricating oil model ----
  x.pThr = thrustPower(s.ship.thrust, rpm, lo.tIn);
  x.dtThr = turns ? 3 + 18 * x.pThr / P_THR_R : 0;

  // ---- torsion meter on the intermediate shaft, losses of the shaft line ----
  const pProp = 2 * Math.PI * n * Math.abs(s.ship.qProp) / 1000;
  x.thrust = s.ship.thrust / 1000;
  x.power = pProp + x.pIb + x.pAft + x.pFwd;                             // the meter sits forward of the intermediate bearing
  x.torque = n > 0.01 ? x.power / (2 * Math.PI * n) : 0;
  x.pLoss = x.pThr + x.pIb + x.pAft + x.pFwd;
  x.eta = pProp > 50 ? pProp / (pProp + x.pLoss) : 1;

  // ---- shaft earthing device ----
  x.mV = lag(x.mV, turns ? 18 + 12 * rpmF + 320 * (f.sh_earth || 0) : 5, 20, dt);
  if (x.mV > SFT.mvAlarm) x.ero += (x.mV - SFT.mvAlarm) / 100 * dt / 3600;

  // ---- a pressure difference much above the lay-out wears the lips of the turning aft seal ----
  if (x.dp > SFT.dpHigh && rpmF > 0.1) f.st_seal = Math.min(1, (f.st_seal || 0) + 1.5e-5 * ((x.dp - SFT.dpHigh) / 0.2) * rpmF * dt);

  // ---- values the lubricating oil pages and older states use ----
  lo.stTank = tkNow === 'low' ? x.tkL : x.tkH;
  lo.tStern = x.tAft;
  if (!m.stlo.lf) m.stlo.lf = 1;
}
