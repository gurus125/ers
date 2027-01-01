// The propulsion plant of the second ship put together: two medium-speed engines with their own systems, clutches, gear and controllable-pitch
// propeller (msengine.js, msaux.js, gearbox.js, cpp.js, msctl.js), and the connection to the rest of the program.
//
// Both ships have the same hull and the same auxiliary machinery. The models of fuel, air, cooling water, steam, exhaust gas, ship and
// voyage ask for the values of "the main engine" (s.me), the lubricating oil (s.lo) and the jacket water (s.ht). On this ship they get the
// sums and averages of the two engines; the parts of the first ship's engine stay at rest in the state and are neither worked out nor shown.
import { lag, clamp } from '../core/util.js';
import { CP_W } from '../core/props.js';
import { MOTORS, newMotor } from '../core/plant.js';
import { MS, newEngine, stepEngine } from './msengine.js';
import { MA, newMsAux, stepMsAux, crossHeat } from './msaux.js';
import { newGear, stepGear } from './gearbox.js';
import { newCpp, stepCpp } from './cpp.js';
import { newMsCtl } from './msctl.js';
import { ERV } from './ervent.js';
import { alarmShip } from '../core/ships.js';

export const MS_VALVES = { msFo1: 1, msFo2: 1, msLoFill1: 0, msLoFill2: 0, msExp1: 0, msExp2: 0, msPre1: 1, msPre2: 1, msCross: 0, msPur: 0, shBrake: 0, cpFill: 0, gbFill: 0 };
export const MP = { sbLo: 2.9, sbHt: 1.75, sbT: 3, kEgw: 1 };

export function newMs(t = 30) {
  return { e: [newEngine(t), newEngine(t)], a: [newMsAux(t), newMsAux(t)], g: newGear(t), cpp: newCpp(), c: newMsCtl(), store: 0.7, plA: [1, 1], sbT: [0, 0, 0, 0], ld: 0 };
}
/** Makes the state of the first ship one of the second: the same hull and auxiliary machinery, another propulsion plant. */
export function fitMs(s, t = 30) {
  s.plant = 'ms'; s.ms = newMs(t);
  for (const id in MOTORS) if (MOTORS[id].ship) s.m[id] = newMotor();                      // the pumps of the other propulsion plant stay in the state, at rest: nothing starts them
  for (const k in MS_VALVES) if (s.v[k] === undefined) s.v[k] = MS_VALVES[k];
  const gone = (t) => alarmShip(t) === 'ls' || (t.startsWith('TRIP-') && (MOTORS[t.slice(5).toLowerCase()] || {}).ship === 'ls'); if (s.al) for (const t in s.al.st) if (gone(t)) delete s.al.st[t];      // no alarm of an engine that is not there
  if (s.egc) s.egc.noxSet = 2.1;                                                            // below the limit of these engines (emission.js)
}
/** Parts added to the plant after a state was saved. */
export function upgradeMs(s) {
  if (s.plant !== 'ms') return;
  const d = newMs(s.env.tER), fill = (o, n) => { for (const k in n) { if (o[k] === undefined) o[k] = n[k]; else if (n[k] && typeof n[k] === 'object' && !Array.isArray(n[k])) fill(o[k], n[k]); else if (Array.isArray(n[k]) && n[k][0] && typeof n[k][0] === 'object') n[k].forEach((q, i) => { if (o[k][i]) fill(o[k][i], q); else o[k][i] = q; }); } };
  fill(s.ms, d); for (const id in MOTORS) if (MOTORS[id].ship === 'ms' && !s.m[id]) s.m[id] = newMotor();
  for (const k in MS_VALVES) if (s.v[k] === undefined) s.v[k] = MS_VALVES[k];
}

/** Pumps that start by themselves: pre-lubrication of a stopped engine, stand-by pumps of a running one. */
function automation(s, dt, log) {
  const x = s.ms, m = s.m;
  for (let i = 0; i < 2; i++) {
    const k = i + 1, run = x.c.e[i].ph === 'run' && x.c.e[i].t > 8; if (x.plA[i]) m['mpl' + k].cmd = x.e[i].rpm < 150 ? 1 : 0;
    [['mls' + k, x.a[i].p < MP.sbLo, 'LO'], ['mht' + k, x.a[i].pHt < MP.sbHt, 'HT']].forEach(([id, low], j) => {
      const q = m[id], n = i * 2 + j; x.sbT[n] = q.stby && !q.cmd && !q.trip && !q.iso && run && low ? x.sbT[n] + dt : 0;
      if (x.sbT[n] > MP.sbT) { q.cmd = 1; q.stby = 0; x.sbT[n] = 0; log(`AUTO   Stand-by start: ${MOTORS[id].name}`, 'event'); }
    });
  }
}

/** Engines, their systems, gear and propeller, one step. Runs where the first ship has its main engine. */
export function stepMs(s, dt, log = () => {}) {
  const x = s.ms, fo = s.fo.eng, lt = s.lt, fSac = s.v.ltSac ? clamp(lt.fSac, 0, 1.2) : 0;
  automation(s, dt, log);
  const qT = x.a[0].qHt + x.a[1].qHt, cross = crossHeat(s, x.a, x.e); x.qCross = cross;
  x.e.forEach((e, i) => {
    const a = x.a[i], k = i + 1;
    stepEngine(s, e, k, { p: fo.p, lhv: fo.lhv, visc: fo.visc, open: e.open }, { tOil: a.tIn, tHt: a.tHin, tLt: lt.tSup, fHt: a.qHt / MA.ht.q0, fLt: fSac, tSet: MA.air.set, tJw: a.tHt }, dt);
    stepMsAux(s, e, a, k, 0.5 * lt.cLoc, 0.5 * lt.cJwc, qT > 1 ? (s.ht.qFwg * a.qHt) / qT : 0, dt);
    const lk = s.f['ms' + k + '_fleak'] || 0; e.lk = clamp(e.lk + (e.rpm > 100 ? (lk * dt) / 400 : 0), 0, 1);
  });
  stepGear(s, dt, log); stepCpp(s, x.g.n, dt);
  // ---- what the other models read ----
  const me = s.me, E = x.e, sum = (f) => f(E[0]) + f(E[1]), ma = sum((e) => e.ma), mg = sum((e) => e.mg), avg = (f, w, d) => { const q = w(E[0]) + w(E[1]); return q > 1e-6 ? (f(E[0]) * w(E[0]) + f(E[1]) * w(E[1])) / q : d; }, gas = (e) => e.mg, tER = s.env.tER;
  me.rpm = x.g.n * 60; me.power = Math.max(sum((e) => Math.max(e.pe, 0)), 0); me.load = (100 * me.power) / (2 * MS.pR); me.torque = Math.abs(x.g.n) > 0.02 ? me.power / (2 * Math.PI * Math.abs(x.g.n)) : 0;
  me.mFuel = sum((e) => e.mf); me.mGasF = 0; me.mAir = ma; me.mGas = mg; me.sfoc = me.power > 100e3 ? (me.mFuel * 3.6e9) / me.power : 0; me.smoke = avg((e) => e.smoke, gas, 0); me.fuelTotal = (me.fuelTotal || 0) + me.mFuel * dt;
  me.tTcOut = avg((e) => e.tto, gas, lag(me.tTcOut, tER, 1800, dt)); me.tExh = avg((e) => e.ter, gas, me.tTcOut); me.tScav = avg((e) => e.tr, gas, tER); me.pScav = avg((e) => e.pr, gas, 1.013); me.tComp = avg((e) => e.tc, gas, tER); me.lam = avg((e) => Math.min(e.lam, 20), gas, 0);
  x.ld = avg((e) => e.load, gas, 0);
  me.idx = avg((e) => e.rack, (e) => (e.rpm > 200 ? 1 : 0), 0); me.idxCmd = me.idx; me.ntc = Math.max(E[0].x, E[1].x); me.tcRpm = me.ntc * MS.tcR; me.bmep = avg((e) => e.bmep, gas, 0); me.pExh = avg((e) => e.per, gas, 1.013);
  me.airFlow = sum((e) => e.air || 0); me.startAir = E[0].startAir || E[1].startAir ? 1 : 0; me.hours += E[0].rpm > 200 || E[1].rpm > 200 ? dt / 3600 : 0;
  me.qSac = sum((e) => e.qCl); me.qSacS = me.qSac; me.qJw = sum((e) => e.qJw + e.qCh); me.qLo = sum((e) => e.qLo); me.tMetal = tER + sum((e) => e.qRad) / 1000 / ERV.kMe; me.surge = E[0].surge || E[1].surge ? 1 : 0;
  const A = x.a, h = s.ht, q = (A[0].qHt + A[1].qHt) / 3600 * 968, wT = (f) => (q > 0.5 ? (f(A[0]) * A[0].qHt + f(A[1]) * A[1].qHt) / (A[0].qHt + A[1].qHt) : Math.max(f(A[0]), f(A[1])));
  h.q = A[0].qHt + A[1].qHt; h.flow = q; h.p = Math.max(A[0].pHt, A[1].pHt); h.tOut = wT((a) => a.tHt); h.tIn = wT((a) => a.tHin); h.tAfterFwg = q > 1 ? h.tOut - h.qFwg / (q * CP_W) : h.tOut; h.exp = Math.min(A[0].exp, A[1].exp);
  h.qJwc = A[0].qHc + A[1].qHc; h.qPre = A[0].qPre + A[1].qPre; s.stm.dem.pre = h.qPre;
  s.lo.qCool = A[0].qC + A[1].qC + x.g.qC + (x.cpp.qC || 0); s.lo.tIn = x.g.tIn; s.lo.tThrust = x.g.tThr; s.lo.pIn = x.g.p;
}
