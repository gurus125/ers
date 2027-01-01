// Voyage and energy efficiency: the fuel, energy and carbon account of the whole ship.
//
//  Fuel is counted where it is burned: main engine (the blend at the engine), diesel generators,
//  auxiliary boiler, inert gas generator, incinerator and emergency generator. Carbon dioxide
//  follows from the fuel mass with the conversion factors of the IMO guidelines:
//      heavy fuel oil 3.114, marine diesel / gas oil 3.206 t CO2 per t of fuel.
//  Indicators of MARPOL Annex VI (regulation 28) and of the ship energy efficiency management plan:
//      EEOI = CO2 / (cargo carried x distance)       g CO2 / (t nm)     operational indicator
//      AER  = CO2 / (deadweight x distance)          g CO2 / (dwt nm)   attained CII of a tanker
//      required CII = (1 - Z / 100) x a x DWT^-c     a = 5247, c = 0.610 for tankers,
//                                                    Z = reduction factor of the calendar year
//      rating A ... E from attained / required with the boundaries 0.82, 0.93, 1.08 and 1.28.
//  The rating of a ship is given for a whole calendar year with its ballast passages, port stays and
//  anchorages. The value shown here is the same calculation for the passage under way.
//  Hull and propeller: the reference is the clean ship in calm water at the present draught and at
//  the best trim (steady state of the hull and propeller equations of ship.js). The speed loss is
//  the difference between the speed made good and the reference speed at the same propeller power,
//  the way a hull performance report is evaluated.
import { interp, lag } from '../core/util.js';
import { rhoHFO, rhoMDO } from '../core/props.js';
import { SHIP, hullFactors, speedAt, powerAt, trimOpt } from './ship.js';
import { BAL } from './hull.js';
import { msRef, shopRef } from '../core/perf.js';
import { powerFor, ratioOf } from './cpp.js';
import { MS } from './msengine.js';

export const VOY = {
  dwt: 50000,                         // deadweight at summer draught [t]
  cfH: 3.114, cfD: 3.206, cfG: 2.750, // t CO2 per t of fuel (LNG: the IMO carbon factor)
  ciiA: 5247, ciiC: 0.61,             // reference line of tankers
  ciiZ: { 2023: 5, 2024: 7, 2025: 9, 2026: 11, 2027: 13.625, 2028: 16.25, 2029: 18.875, 2030: 21.5 },
  ciiD: [0.82, 0.93, 1.08, 1.28],     // rating boundaries of tankers: attained / required
  reports: 60,                        // voyage reports kept
};
const KN = 0.514444;
/** Counters of the passage: fuel burned [kg] by consumer and grade, carbon dioxide [kg], energy [kWh]. */
const TOTALS = ['run', 'dist', 'rev', 'meH', 'meD', 'dgH', 'dgD', 'blH', 'blD', 'igD', 'inD', 'edD', 'co2', 'eSh', 'eEl', 'eSg', 'eTg'];
/** The second ship also counts the way her propeller makes in solid water [nm]: its pitch changes. */
const totalsOf = (s) => (s.ms ? [...TOTALS, 'adv'] : TOTALS);
/** Shaft speed [rev/s] of the second ship for a speed [m/s]: along the combinator curve, or the constant one. */
const shaftFor = (s, v) => (s.ms.c.mode === 'const' ? 120 : interp([0, 4.5, 6.4, 8.3, 10.9, 15.2], [80, 80, 84, 92, 104, 120], v / KN)) / 60;
/** Power of the clean ship [W] at the speed v [m/s]. */
const cleanPower = (s, v, rf) => (s.ms ? powerFor(v, shaftFor(s, v), SHIP.kR * rf, SHIP.t) : powerAt(v, rf));
/** Fuel of the main engines at the trial [g/kWh] for a power [kW]. The second ship runs on one or on two engines; her trial is that of distillate fuel. */
const trialSfoc = (s, kW) => (s.ms ? (msRef('sfoc', kW / Math.max(s.ms.g.cl.filter((c) => c.lock).length, 1)) * MS.lhvR) / s.fo.eng.lhv : shopRef('sfoc', kW));
export const REPORT_KINDS = { dep: 'Departure (full away on passage)', noon: 'Noon', arr: 'Arrival (end of sea passage)' };

export function initVoyage(s) {
  const y = { year: 2026, req: '', t0: s.t, rep: [], p0: {}, toGo: 0, eta: 0, priceH: 480, priceD: 760 };   // passage plan: miles to go, required time of arrival; bunker prices [USD/t]
  for (const k of TOTALS) { y[k] = 0; y.p0[k] = 0; }
  y.p0.t = s.t;
  // present values (smoothed over half a minute)
  Object.assign(y, { fH: 0, fD: 0, fG: 0, co2h: 0, perNm: 0, aer: 0, eeoi: 0, pProp: 0, vF: 0, vP: 0, acc: 0, steady: 0, sLoss: 0, pEx: 0, kW: 0 });
  s.voy = y;
}

/** New passage: counters to zero, reports cleared (the present values stay). */
export function resetVoyage(s) {
  const y = s.voy;
  for (const k of totalsOf(s)) y[k] = 0;
  y.t0 = s.t; y.rep = []; y.req = ''; y.p0 = { t: s.t };
  for (const k of totalsOf(s)) y.p0[k] = 0;
}

/** Required annual operational carbon intensity [g CO2 / (dwt nm)] of the ship for a calendar year. */
export function ciiRequired(year) {
  const z = VOY.ciiZ[year] ?? VOY.ciiZ[2030];
  return (1 - z / 100) * VOY.ciiA * VOY.dwt ** -VOY.ciiC;
}
/** Rating letter for an attained value against the required value of the year. */
export function ciiRating(attained, year) {
  const r = attained / ciiRequired(year);
  return r < VOY.ciiD[0] ? 'A' : r < VOY.ciiD[1] ? 'B' : r < VOY.ciiD[2] ? 'C' : r < VOY.ciiD[3] ? 'D' : 'E';
}
/** Cargo on board [t]. */
export const cargoMass = (s) => s.bal.cargo * BAL.cargo;
/** Fuel remaining on board [t]: heavy fuel oil and marine diesel oil. */
export function fuelOnBoard(s) {
  const fo = s.fo;
  return {
    hfo: ((fo.bunkP.vol * rhoHFO(fo.bunkP.t, fo.bunkP.rho) + fo.bunkS.vol * rhoHFO(fo.bunkS.t, fo.bunkS.rho) + fo.sett.vol * rhoHFO(fo.sett.t, fo.sett.rho) + fo.serv.vol * rhoHFO(fo.serv.t, fo.serv.rho)) / 1000),
    mdo: ((fo.doStor.vol + fo.doServ.vol) * rhoMDO(30)) / 1000,          // unheated tanks at engine room temperature
  };
}
/** Fuel flows now [kg/s] by consumer: heavy fuel oil and marine diesel oil. */
export function fuelFlows(s) {
  const fo = s.fo, x = fo.eng.x, e = s.el.edg;                         // x: diesel oil fraction of the blend in the circulation loop
  const dg = s.el.dgFuel || 0, bl = s.stm.mFuel || 0, onLoop = fo.dgSel === 1;
  return {
    meH: s.me.mFuel * (1 - x), meD: s.me.mFuel * x, meG: s.me.mGasF || 0,
    dgH: onLoop ? dg * (1 - x) : 0, dgD: onLoop ? dg * x : dg,
    blH: fo.blrSel === 1 ? bl : 0, blD: fo.blrSel === 1 ? 0 : bl,
    igD: s.igg.mf || 0, inD: s.wst.inc.mf || 0,
    edD: e.phase === 'run' ? (e.p * 0.24 + 6) / 3600 : 0,
  };
}
/** Sums of a set of counters (present flows, passage totals or one report): fuel by grade and by consumer, carbon dioxide. */
export function fuelSums(q) {
  const hfo = q.meH + q.dgH + q.blH, mdo = q.meD + q.dgD + q.blD + q.igD + q.inD + q.edD, gas = q.meG || 0;
  return { hfo, mdo, gas, all: hfo + mdo + gas, me: q.meH + q.meD + gas, dg: q.dgH + q.dgD, bl: q.blH + q.blD, other: q.igD + q.inD + q.edD, co2: hfo * VOY.cfH + mdo * VOY.cfD + gas * VOY.cfG };
}
/** Indicators of a set of counters: fuel per mile [kg/nm], AER [g/(dwt nm)], EEOI [g/(t nm)], mean speed and slip. */
export function indicators(q, cargo) {
  const f = fuelSums(q), ok = q.dist > 0.05;
  const eng = q.adv > 0 ? q.adv : (q.rev * SHIP.pitch * SHIP.D) / 1852;  // distance by the engine [nm]
  return {
    ...f,
    perNm: ok ? f.all / q.dist : 0,
    aer: ok ? (f.co2 * 1000) / (VOY.dwt * q.dist) : 0,
    eeoi: ok && cargo > 100 ? (f.co2 * 1000) / (cargo * q.dist) : 0,
    kn: q.run > 0.01 ? q.dist / q.run : 0,
    rpm: q.run > 0.01 ? q.rev / (q.run * 60) : 0,
    slip: eng > 0.05 ? (1 - q.dist / eng) * 100 : 0,
    sfoc: q.eSh > 1 ? (f.me * 1000) / q.eSh : 0,                       // g/kWh of the main engine over the period
  };
}

/** One voyage report: the period since the last report and the condition of the ship. */
function report(s, kind) {
  const y = s.voy, d = { t: s.t - y.p0.t };
  for (const k of totalsOf(s)) d[k] = (y[k] || 0) - (y.p0[k] || 0);
  const i = indicators(d, cargoMass(s)), rob = fuelOnBoard(s), r1 = (v, n = 1) => +v.toFixed(n);
  return {
    k: kind, t: s.t, c: s.clock, h: r1(d.t / 3600, 2), run: r1(d.run, 2), dist: r1(d.dist, 2), kn: r1(i.kn, 2), rpm: r1(i.rpm), slip: r1(i.slip),
    me: r1(i.me), dg: r1(i.dg), bl: r1(i.bl), ot: r1(i.other), hfo: r1(i.hfo), mdo: r1(i.mdo), co2: r1(i.co2, 0), sfoc: r1(i.sfoc),
    perNm: r1(i.perNm), aer: r1(i.aer, 2), eeoi: r1(i.eeoi, 2), rate: i.aer > 0 ? ciiRating(i.aer, y.year) : '',
    eSh: r1(d.eSh, 0), eEl: r1(d.eEl, 0), eSg: r1(d.eSg, 0), eTg: r1(d.eTg, 0),
    robH: r1(rob.hfo), robD: r1(rob.mdo), draft: r1(s.bal.draft, 2), trim: r1(s.bal.trim, 2), sea: r1(s.env.weather || 0, 2), cargo: r1(cargoMass(s), 0),
  };
}

export function stepVoyage(s, dt, log) {
  const y = s.voy, sh = s.ship, me = s.me, el = s.el;
  // ---------------- counters ----------------
  const q = fuelFlows(s);
  if (!Number.isFinite(y.meG)) y.meG = 0;                              // counter added with the gas fuel (older states)
  for (const k in q) y[k] += q[k] * dt;
  const f = fuelSums(q);
  y.co2 += f.co2 * dt;
  const under = Math.abs(me.rpm) > 5;
  if (under) y.run += dt / 3600;                                       // hours under way on the engine
  const dd = (Math.abs(sh.v) * dt) / 1852;
  y.dist += dd;
  if (y.toGo > 0) { y.toGo = Math.max(0, y.toGo - dd); if (!y.toGo && log) log('VOYAGE End of the passage: distance to go is zero', 'event'); }
  y.rev += (Math.abs(me.rpm) / 60) * dt;
  if (s.ms) y.adv = (y.adv || 0) + ((me.rpm / 60) * Math.max(ratioOf(s.ms.cpp.pct), 0) * SHIP.D * dt) / 1852;
  const h = dt / 3600;
  y.eSh += (me.power / 1000) * h; y.eEl += el.bus.p * h; y.eSg += el.sg.p * h; y.eTg += el.tg.p * h;

  // ---------------- present values ----------------
  y.fH = lag(y.fH, f.hfo * 3600, 30, dt); y.fD = lag(y.fD, f.mdo * 3600, 30, dt); y.fG = lag(y.fG || 0, f.gas * 3600, 30, dt);     // kg/h
  y.co2h = lag(y.co2h, f.co2 * 3600, 30, dt);
  y.vF = lag(y.vF, sh.v, 30, dt);
  const kn = y.vF / KN, way = kn > 3;
  y.perNm = way ? (y.fH + y.fD + y.fG) / kn : 0;
  y.aer = way ? (y.co2h * 1000) / (VOY.dwt * kn) : 0;
  const cargo = cargoMass(s);
  y.eeoi = way && cargo > 100 ? (y.co2h * 1000) / (cargo * kn) : 0;

  // ---------------- hull and propeller against the clean ship ----------------
  const n = Math.abs(me.rpm) / 60;
  y.pProp = lag(y.pProp, (2 * Math.PI * n * Math.abs(sh.qProp)) / 1000, 30, dt);      // kW at the propeller
  y.acc = lag(y.acc, (sh.v - y.vP) / dt, 60, dt); y.vP = sh.v;                         // mean acceleration: the waves average out
  y.steady = me.rpm > 40 && y.vF > 2 && Math.abs(y.acc) < 0.0001 && Math.abs(s.sg.rudder) < 6 && !(s.env.ice > 0) ? 1 : 0;   // less than 0.01 kn per minute
  if (y.steady) {
    const rf = hullFactors(s).draft;
    let vRef, pRef;
    if (s.ms) {                                                        // the blades are worked out every ten seconds, at this speed and a little above it
      y.tRef = (y.tRef || 0) - dt; if (y.tRef <= 0) { y.tRef = 10; y.pRef = powerFor(y.vF, n, SHIP.kR * rf, SHIP.t); y.xRef = Math.log(powerFor(y.vF * 1.03, n, SHIP.kR * rf, SHIP.t) / y.pRef) / Math.log(1.03); }
      pRef = y.pRef; vRef = y.vF * ((y.pProp * 1000) / pRef) ** (1 / Math.max(y.xRef, 1));
    } else { vRef = speedAt(y.pProp * 1000, rf); pRef = powerAt(y.vF, rf); }
    y.sLoss = lag(y.sLoss, (100 * (y.vF - vRef)) / vRef, 20, dt);                      // % (negative: slower than the clean ship)
    y.pEx = lag(y.pEx, 100 * ((y.pProp * 1000) / pRef - 1), 20, dt);      // % more power than the clean ship at this speed
    y.kW = lag(y.kW, pRef / 1000, 20, dt);                               // reference power at this speed
  }

  // ---------------- voyage reports ----------------
  const noon = s.clock >= 43200 && s.clock - dt < 43200 && y.dist - y.p0.dist > 1;    // automatic at noon on passage
  if (y.req || noon) {
    const kind = REPORT_KINDS[y.req] ? y.req : 'noon';
    y.req = '';
    if (kind === 'dep') { const keep = y.rep; resetVoyage(s); y.rep = keep; }
    const r = report(s, kind);
    y.rep.push(r); if (y.rep.length > VOY.reports) y.rep.shift();
    y.p0 = { t: s.t }; for (const k of totalsOf(s)) y.p0[k] = y[k] || 0;
    if (log) log(kind === 'dep' ? 'REPORT Departure report: passage counters set to zero' : `REPORT ${kind === 'arr' ? 'Arrival' : 'Noon'} report: ${r.dist} nm in ${r.h} h, ${r.kn} kn, fuel ${(r.hfo / 1000).toFixed(2)} t HFO + ${(r.mdo / 1000).toFixed(2)} t MDO`, 'event');
  }
}

/** The best trim at the present draught and what the present trim costs [% of resistance]. */
export const trimNow = (s) => ({ opt: trimOpt(s.bal.draft), cost: hullFactors(s).trim * 100 });

/**
 * Fuel of the whole ship [kg/h] at a steady speed [kn], estimated the way it is done on board: the
 * clean-ship curve for the present draught, raised by the power excess measured now; the consumption
 * curve of the shop trial corrected with the present deviation; the other consumers as they run now.
 */
export function fuelAtSpeed(s, kn) {
  const y = s.voy, rf = hullFactors(s).draft;
  const pProp = (cleanPower(s, kn * KN, rf) / 1000) * (1 + y.pEx / 100);
  const pEng = pProp + (s.el.sg.pShaft || 0), now = s.me.power / 1000;
  const k = now > 1300 && s.me.sfoc > 0 ? s.me.sfoc / trialSfoc(s, now) : 1;
  const f = fuelSums(fuelFlows(s));
  const me = (pEng * trialSfoc(s, pEng) * k) / 1000, other = (f.all - f.me) * 3600;
  return { pProp, pEng, me, other, all: me + other };
}
/** Just-in-time arrival: required speed, margin at the present speed and the fuel for the rest of the passage. */
export function passagePlan(s) {
  const y = s.voy, kn = y.vF / KN, left = (y.eta - s.t) / 3600;
  if (!(y.toGo > 0) || !(left > 0)) return null;
  const req = y.toGo / left, way = kn > 3;
  const fReq = fuelAtSpeed(s, req);
  return {
    left, req, rpm: way && s.me.rpm > 20 ? (s.me.rpm * req) / kn : 0,
    late: way ? y.toGo / kn - left : null,                             // hours late (+) or early (-) at the present speed
    fuelNow: way ? ((y.fH + y.fD + y.fG) * y.toGo) / kn / 1000 : null,        // t for the rest of the passage at the present speed
    fuelReq: (fReq.all * left) / 1000, pReq: fReq.pEng,
  };
}
