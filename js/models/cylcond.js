// Cylinder condition of the main engine: the liner wear of each unit and its rate, the piston rings, the deposits, the
// scavenge port inspection with the calliper readings and the grades, the drain oil analysis per unit, the overhaul and
// the liner renewal, the running-in programme that follows them and the scuffing when it is not kept, the hours to the
// wear limit. Built on the cylinder lubrication model (lube.js: the wear factor from the residual base number, the oil
// film, the cat fines and the water) and the per-cylinder liner and ring malfunctions.
//
//  Published figures are the engine makers' service guidance, which is not reproduced; the values here are typical or
//  the simulator's own: a new liner wears about 0.03 to 0.05 mm per 1 000 h in good condition at the top ring's turning
//  point, several times that under cold corrosion or cat fines, and is renewed at a wear of some 0.6 to 0.8 % of the bore;
//  rings are renewed at the piston overhaul every 12 000 to 16 000 h; after new rings or a new liner the engine is run in
//  on a load programme over about a day with the cylinder oil feed raised, and a liner loaded too early scuffs; the
//  scavenge port inspection grades the rings (free, tight, broken), the liner surface (polished, corroded, scuffed) and
//  the deposits; the drain oil's iron and residual base number trend each unit's condition between inspections.
import { clamp, sat01, nth } from '../core/util.js';
import { ME as P } from './mainengine.js';
import { CYL } from './lube.js';
import { TELEGRAPH } from '../core/plant.js';

export const CC = {
  rate0: 0.04,                               // mm per 1 000 h in good condition (typical)
  limitShare: 0.007,                         // the wear limit as a share of the bore (own: 3.5 mm for this bore)
  unit: [0.95, 1.1, 0.9, 1.25, 1.0, 1.05],   // the units' own factors (the simulator's own scatter)
  ringLife: 16000, ringMin: 0.15,            // hours over which the rings lose most of their condition; below this they break
  inspEvery: 2500,                           // hours between scavenge port inspections (own)
  runIn: { hours: 24, load0: 0.25, feed: 125, wearHigh: 3, scuffAfter: 2 },   // the programme: a day from 25 % to full load with the feed at 125 %; load above it wears three times faster and scuffs after two hours
  feLimit: 200, rateHigh: 0.2,               // mg/kg of iron in a unit's drain oil; mm per 1 000 h
  calliperNoise: 0.03, calliperFault: -0.3,  // reading scatter; the zero error of the faulty calliper
  grades: { ring: [0.7, 0.4], liner: { corr: 40, scuff: 0.15 } },
  log: 24,
};
export const wearLimit = () => CC.limitShare * P.bore * 1000;
const newUnit = (k) => ({ wear: [0.9, 1.3, 0.7, 2.6, 1.1, 1.0][k], rate: CC.rate0, ring: [0.55, 0.5, 0.6, 0.2, 0.55, 0.5][k], dep: 0.3, fe: CYL.fe0, bn: 43, lastOh: -12000 + k * 300, runIn: 1, runInViol: 0, insp: null, lastInsp: -1800, hToLimit: 0, scuffed: 0 });

export function initCylCond(s) {
  const h = s.mt && s.mt.h ? s.mt.h.me : 0;
  s.cc = { u: Array.from({ length: P.z }, (_, k) => newUnit(k)), scale: 1, log: [], events: [], samples: 0, inspections: 0, calZero: 0, calliperZeroed: 0, trend: [], plan: 0 };
  for (const u of s.cc.u) { u.lastOh = h + u.lastOh; u.lastInsp = h + u.lastInsp; }
}
export function upgradeCylCond(s) { if (!s.cc) initCylCond(s); }
const logIt = (s, text, kind, log) => { const x = s.cc; x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), text }); if (x.log.length > CC.log) x.log.shift(); if (log && kind) log(`Cylinder condition: ${text}`, kind); };
export const runInLoadMax = (runIn) => CC.runIn.load0 + (1 - CC.runIn.load0) * sat01(runIn);
export const ringGrade = (u) => (u.ring >= CC.grades.ring[0] ? 'A' : u.ring >= CC.grades.ring[1] ? 'B' : 'C');
export const linerGrade = (s, k) => (s.f[nth('liner', k + 1)] > CC.grades.liner.scuff || s.cc.u[k].scuffed ? 'scuffed' : s.lo.cylCorr > CC.grades.liner.corr ? 'corroded' : 'polished');

export function stepCylCond(s, dt, log) {
  const x = s.cc; if (!x || !s.lo || !s.me) return; const f = s.f, lo = s.lo, me = s.me;
  const run = Math.abs(me.rpm) > 20, loadF = clamp((me.load || 0) / 100, 0, 1.2), dh = (dt / 3600) * x.scale;       // me.load is in per cent       // engine hours at the training scale
  const feedOk = lo.ri >= CC.runIn.feed - 5;
  const tg = TELEGRAPH[s.mec ? s.mec.ecrTg : 0], nMax = Math.max(...TELEGRAPH.map((e) => Math.abs(e.rpm))), ordered = tg ? Math.pow(Math.abs(tg.rpm) / nMax, 3) : 0;      // the load the order will settle at: a transient above the programme is no breach
  let meanRate = 0;
  for (let k = 0; k < P.z; k++) {
    const u = x.u[k], liner = f[nth('liner', k + 1)] || 0, ring = f[nth('ring', k + 1)] || 0;
    // the rings lose their condition with the hours and with blow-by; below the minimum one breaks
    if (run) u.ring = Math.max(0, u.ring - (dh / CC.ringLife) * (1 + 2 * ring + 2 * liner) * (1 + 0.5 * u.dep));
    if (u.ring < CC.ringMin && !(f[nth('ring', k + 1)] > 0.4)) { f['ring' + (k + 1)] = 0.6; logIt(s, `unit ${k + 1}: a piston ring has broken (blow-by)`, 'alarm', log); }
    // the running-in programme after an overhaul
    let rateF = 1;
    if (u.runIn < 1 && run) {
      const lmax = runInLoadMax(u.runIn);
      if (loadF > lmax + 0.08 && ordered > lmax + 0.08) { u.runInViol += dh; rateF *= CC.runIn.wearHigh; if (u.runInViol > CC.runIn.scuffAfter && !u.scuffed) { u.scuffed = 1; f['liner' + (k + 1)] = Math.max(f[nth('liner', k + 1)] || 0, 0.5); logIt(s, `unit ${k + 1}: liner SCUFFED - loaded above the running-in programme for two hours`, 'alarm', log); } }
      else { u.runIn = Math.min(1, u.runIn + dh / CC.runIn.hours); if (u.runIn >= 1) logIt(s, `unit ${k + 1}: running-in complete, the load free`, 'event', log); }
      if (!feedOk) rateF *= 1.5;
    }
    // the wear: the lubrication model's factor (base number, oil film, cat fines, water, damage), the rings, the quill
    const quill = f.cc_quill && k === 3 ? 2 : 1;
    if (run) u.rate = +(CC.rate0 * CC.unit[k] * lo.cylW * rateF * quill * (1 + 0.6 * (1 - u.ring)) * (1 + 0.5 * ring) + 2 * liner).toFixed(4);    // mm per 1 000 h; nothing wears on an engine at rest: the last value stays
    if (run) u.wear += (u.rate / 1000) * dh;
    u.dep = clamp(u.dep + (run ? ((sat01((lo.drBn - CYL.bnHigh) / 30) * 0.02 - 0.004) * dh) / 100 : 0), 0, 1);
    meanRate += u.rate / P.z;
    u.hToLimit = u.rate > 0 ? Math.max(0, (wearLimit() - u.wear) / u.rate) * 1000 : 1e6;
  }
  if (run) for (let k = 0; k < P.z; k++) { const u = x.u[k]; const r = meanRate > 0 ? u.rate / meanRate : 1; u.fe = +(lo.drFe * r * (1 + 0.5 * (f[nth('ring', k + 1)] || 0))).toFixed(0); u.bn = +(lo.drBn * (1 - 0.05 * (r - 1))).toFixed(0); }
  // the trend record (engine hours, the wear of each unit) every 50 scaled hours
  if (run) { x.trendAcc = (x.trendAcc || 0) + dh; if (x.trendAcc >= 20) { x.trendAcc = 0; x.trend.push({ h: Math.round(s.mt.h.me), w: x.u.map((u) => +u.wear.toFixed(3)) }); if (x.trend.length > 150) x.trend.shift(); } }
}
export const inspectionDue = (s) => s.cc.u.map((u, k) => ({ k, due: s.mt.h.me - u.lastInsp > CC.inspEvery })).filter((e) => e.due).map((e) => e.k + 1);
export const overhaulDone = (s, k) => { const x = s.cc; if (!x) return; const u = x.u[k]; u.ring = 1; u.dep = 0; u.runIn = 0; u.runInViol = 0; u.scuffed = 0; u.lastOh = s.mt.h.me; u.wear = +(u.wear + 0.02).toFixed(2); logIt(s, `unit ${k + 1}: piston overhauled, new rings, liner calibrated at ${u.wear.toFixed(2)} mm - the running-in programme begins`, 'event'); };
export const linerRenewed = (s, k) => { const x = s.cc; if (!x) return; const u = x.u[k]; u.wear = 0; u.ring = 1; u.dep = 0; u.runIn = 0; u.runInViol = 0; u.scuffed = 0; u.lastOh = s.mt.h.me; s.f['liner' + (k + 1)] = 0; logIt(s, `unit ${k + 1}: liner renewed - the running-in programme begins`, 'event'); };

export function cylCondAction(s, op, arg, log) {
  const x = s.cc; if (!x) return 'no model';
  if (op === 'scale') { const v = +arg; if (![1, 10, 50].includes(v)) return '1, 10 or 50'; x.scale = v; return ''; }
  if (op === 'calzero') { x.calliperZeroed = s.f.cc_calliper ? 0 : 1; x.calZero = s.t; logIt(s, s.f.cc_calliper ? 'calliper checked on the setting ring: reads 0.30 mm LOW - zero error, not to be used' : 'calliper checked on the setting ring: zero correct', 'event', log); return ''; }
  if (op === 'inspect') {
    if (Math.abs(s.me.rpm) > 0.5) return 'the engine must be stopped (and on the turning gear) for the scavenge port inspection';
    if (!s.mec.tgEngaged) return 'turning gear engaged first - each unit is turned to bottom dead centre';
    const err = s.f.cc_calliper ? CC.calliperFault : 0;
    x.inspZeroed = x.calliperZeroed ? 1 : 0;
    for (let k = 0; k < P.z; k++) { const u = x.u[k]; const r = +(u.wear + err + CC.calliperNoise * (Math.sin(s.t * 0.37 + k) * 0.8)).toFixed(2); u.insp = { h: Math.round(s.mt.h.me), wear: r, ring: ringGrade(u), liner: linerGrade(s, k), dep: u.dep > 0.6 ? 'heavy' : u.dep > 0.3 ? 'moderate' : 'light', broken: s.f[nth('ring', k + 1)] > 0.4 ? 1 : 0 }; u.lastInsp = s.mt.h.me; }
    x.inspections++; logIt(s, `scavenge port inspection: wear ${x.u.map((u) => u.insp.wear.toFixed(2)).join(' / ')} mm, rings ${x.u.map((u) => u.insp.ring + (u.insp.broken ? '!' : '')).join(' ')}`, 'event', log); return '';
  }
  if (op === 'sample') { if (Math.abs(s.me.rpm) < 20 || (s.me.load || 0) < 25) return 'drain oil samples are drawn with the engine running above a quarter load'; x.samples++; x.lastSample = { h: Math.round(s.mt.h.me), fe: x.u.map((u) => u.fe), bn: x.u.map((u) => u.bn) }; logIt(s, `drain oil samples: iron ${x.u.map((u) => u.fe).join(' / ')} mg/kg, base number ${x.u.map((u) => u.bn).join(' / ')}`, 'event', log); return ''; }
  if (op === 'plan') { const k = +arg; if (!(k >= 1 && k <= P.z)) return 'unit 1 to 6'; x.plan = k; logIt(s, `unit ${k} planned for the piston overhaul`, 'action', log); return ''; }
  return 'no such action';
}
