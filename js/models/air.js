// Compressed air: two 30 bar starting air receivers (ideal gas mass balance), main and emergency
// compressors with pressure-switch automation, control air reducing station with drier. The main
// compressors themselves are in compressor.js.
import { clamp, lag } from '../core/util.js';
import { CMP, newCmp, stepCompressor, xSat, dewAfterReducing } from './compressor.js';

export const AIR = { V: 6.0, Vem: 0.5, T: 308, R: 287 };
const pOf = (mass, V) => (mass * AIR.R * AIR.T) / V / 1e5;         // bar abs
const mOf = (p, V) => (p * 1e5 * V) / (AIR.R * AIR.T);

export function initAir(s) {
  s.air = {
    m1: mOf(7, AIR.V), m2: mOf(7, AIR.V), mEm: mOf(5, AIR.Vem),
    p1: 6, p2: 6, pEm: 4, pMain: 0, pMe: 0, pDg: 0, pCtl: 0, auto1: 0, auto2: 0, lead: 1, sv: 0,
    c: [newCmp(), newCmp()],          // the two main compressors
    w1: 0.6, w2: 0.4, drn: [0, 0],   // kg of water in the receivers; what leaves an open drain: 0 nothing, 1 water, 2 air
    dew: CMP.dew,                    // pressure dew point of the control air, degC
  };
  Object.assign(s.v, { airRec1In: 1, airRec2In: 1, airRec1Out: 1, airRec2Out: 0, meStartV: 0, meCtlAir: 0, airDg: 1, airCtl: 1, airEmOut: 0, airRec1Drn: 0, airRec2Drn: 0 });
}

export function stepAir(s, dt) {
  const a = s.air, v = s.v, m = s.m, f = s.f;

  // ---- compressor automation (pressure switches, lead / lag) ----
  const pRef = Math.max(v.airRec1In ? a.p1 : 0, v.airRec2In ? a.p2 : 0, 0);
  const pMinIn = Math.min(v.airRec1In ? a.p1 : 99, v.airRec2In ? a.p2 : 99);
  const pSw = pMinIn > 90 ? 99 : pMinIn;
  const ctl = (auto, mot, lead) => {
    if (!auto) return;
    const on = lead ? 25 : 22;
    if (pSw < on) mot.cmd = 1; else if (pSw >= 30) mot.cmd = 0;
  };
  ctl(a.auto1, m.mac1, a.lead === 1); ctl(a.auto2, m.mac2, a.lead === 2);

  // ---- delivery ----
  const nIn = v.airRec1In + v.airRec2In;
  let mIn = 0, wIn = 0;
  for (const k of [1, 2]) {
    const r = stepCompressor(s, a.c[k - 1], k, m['mac' + k], dt, nIn ? pRef : -1);
    // the air cools down in the receiver: what it can no longer hold there collects at the bottom
    mIn += r.q; wIn += r.q * Math.max(0, r.x - xSat(AIR.T - 273.15, pRef + 1.013)) + r.w;
  }
  if (nIn) {
    if (v.airRec1In) { a.m1 += (mIn / nIn) * dt; a.w1 += (wIn / nIn) * dt; }
    if (v.airRec2In) { a.m2 += (mIn / nIn) * dt; a.w2 += (wIn / nIn) * dt; }
  }
  a.sv = 0;
  // drain valves of the receivers: first the water, then air
  for (const k of [1, 2]) {
    let d = 0;
    if (v['airRec' + k + 'Drn'] && a['p' + k] > 0.2) {
      const w = Math.min(a['w' + k], 0.2 * dt), part = w / (0.2 * dt);          // what is not water is air
      a['w' + k] -= w; a['m' + k] -= (1 - part) * 0.012 * (a['p' + k] / 30) * dt; d = part > 0.5 ? 1 : 2;
    }
    a.drn[k - 1] = d;
  }
  // emergency compressor fills the emergency receiver
  if (m.eac.on) a.mEm += 0.03 * (1 - 0.3 * a.pEm / 30) * dt;

  // ---- consumers ----
  const nOut = v.airRec1Out + v.airRec2Out;
  a.p1 = pOf(a.m1, AIR.V) - 1.013; a.p2 = pOf(a.m2, AIR.V) - 1.013; a.pEm = pOf(a.mEm, AIR.Vem) - 1.013;
  const pMain = nOut ? Math.max(v.airRec1Out ? a.p1 : 0, v.airRec2Out ? a.p2 : 0) : 0;
  a.pMain = pMain;
  a.pMe = lag(a.pMe, v.meStartV ? pMain : 0, 0.5, dt);
  const pDgSrc = Math.max(v.airDg ? pMain : 0, v.airEmOut ? a.pEm : 0);
  a.pDg = lag(a.pDg, pDgSrc, 0.5, dt);
  // control air through reducing valve (7 bar), small receiver
  const pCtlSrc = v.airCtl ? Math.min(7.0, pMain) : 0;
  // drier (refrigeration type, needs power); without it the air is only as dry as the expansion from receiver pressure makes it
  const drier = s.el.bus.live && !f.ctl_drier;
  a.dew = lag(a.dew, drier ? CMP.dew : dewAfterReducing(AIR.T - 273.15, Math.max(pMain, 0) + 1.013, Math.min(7, Math.max(pMain, 0)) + 1.013), 240, dt);
  a.pCtl = pCtlSrc > a.pCtl ? lag(a.pCtl, pCtlSrc, 6, dt) : Math.max(pCtlSrc, a.pCtl - (0.004 + 0.05 * (f.ctl_air_leak || 0)) * dt);

  let draw = s.me.airFlow * dt + (v.airCtl && pMain > 1 ? (0.003 + 0.04 * (f.ctl_air_leak || 0)) * dt : 0) + (f.air_leak || 0) * 0.06 * (pMain / 30) * dt;
  let dgDraw = s.el.dgAir; s.el.dgAir = 0;
  if (dgDraw > 0) {
    if (v.airDg && pMain >= (v.airEmOut ? a.pEm : 0)) draw += dgDraw;
    else if (v.airEmOut) a.mEm -= dgDraw;
  }
  // draw from the receiver(s) in service, the fuller one first; open receivers equalise
  if (nOut === 2) {
    const k = Math.min(1, 0.5 * dt), d = a.m1 - a.m2;
    a.m1 -= draw / 2 + (d * k) / 2; a.m2 -= draw / 2 - (d * k) / 2;
  } else if (v.airRec1Out) a.m1 -= draw; else if (v.airRec2Out) a.m2 -= draw;

  // safety valves at 32 bar
  const mMax = mOf(33, AIR.V), mMin = mOf(1.013, AIR.V);
  if (a.m1 > mMax) { a.m1 = mMax; a.sv = 1; } if (a.m2 > mMax) { a.m2 = mMax; a.sv = 1; }
  a.m1 = Math.max(a.m1, mMin); a.m2 = Math.max(a.m2, mMin);
  a.mEm = clamp(a.mEm, mOf(1.013, AIR.Vem), mOf(33, AIR.Vem));
}
