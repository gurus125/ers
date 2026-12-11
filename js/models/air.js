// Compressed air: two 30 bar starting air receivers and the emergency receiver, main and emergency
// compressors with pressure-switch automation, control air reducing station with drier. The main
// compressors themselves are in compressor.js.
//
// Each receiver is an open system with an energy balance of its air and of its steel shell:
//   d(m cv T)/dt = m_in cp T_in - m_out cp T + hA_i (T_w - T)      p = m R T / V
//   C_w dT_w/dt  = hA_i (T - T_w) + hA_o (T_room - T_w)
// Air drawn quickly (an engine start) expands nearly adiabatically: the air left in the receiver
// cools and its pressure falls further than its mass; the pressure then recovers as the shell warms
// it again. Charging compresses the air already in the receiver: it warms, and after the compressor
// stops the pressure falls a little as it cools, without any leak. Inner heat transfer by natural
// convection, stronger at high pressure and stirred by the air coming in; dimensions and coefficients are the simulator's own.
import { clamp, lag } from '../core/util.js';
import { CMP, newCmp, stepCompressor, xSat, dewAfterReducing } from './compressor.js';
import { initCtlAir, stepCtlAir } from './ctlair.js';

export const AIR = {
  V: 6.0, Vem: 0.5, T: 308, R: 287, cv: 718, cp: 1005,
  A: 22, Aem: 3.6,                   // inner surface of a main and of the emergency receiver [m2]
  hI0: 2, hIp: 0.4,                  // inner heat transfer h = hI0 + hIp * p [W/m2K, p in bar abs]
  hJet: 3000,                        // stirring by the air coming in while charging [W/K per kg/s]
  hO: 8,                             // outer surface to the engine room, convection and radiation [W/m2K]
  Cw: 2.0e6, CwEm: 0.25e6,           // heat capacity of the steel shells [J/K]
  wOut: 8, kCarry: 2e-4,             // water in a receiver [kg] above which some is carried over with the air; kg per kg of air and kg above
};
const pOf = (mass, V, T = AIR.T) => (mass * AIR.R * T) / V / 1e5;         // bar abs
const mOf = (p, V, T = AIR.T) => (p * 1e5 * V) / (AIR.R * T);
/** Temperature after an adiabatic expansion (or compression) of an ideal gas from p0 to p1 [same units]. */
export const tAdiabatic = (T0, p0, p1) => T0 * (p1 / p0) ** (AIR.R / AIR.cp);
/** Heat transfer coefficient times area between the air in a receiver and its shell [W/K]. */
export const hAin = (pAbs, A = AIR.A) => A * (AIR.hI0 + AIR.hIp * Math.max(pAbs, 1));

/** Receiver temperatures for states saved before 1.46.0: the air as it was assumed then, the shells at room temperature. */
export function upgradeAirTemp(s) {
  const a = s.air; if (a.T1 !== undefined) return;
  const tR = (s.env && s.env.tER !== undefined ? s.env.tER : 35) + 273.15;
  Object.assign(a, { T1: AIR.T, T2: AIR.T, TEm: AIR.T, Tw1: tR, Tw2: tR, TwEm: tR });
}

export function initAir(s) {
  s.air = {
    m1: mOf(7, AIR.V), m2: mOf(7, AIR.V), mEm: mOf(5, AIR.Vem),
    p1: 6, p2: 6, pEm: 4, pMain: 0, pMe: 0, pDg: 0, pCtl: 0, auto1: 0, auto2: 0, lead: 1, sv: 0,
    c: [newCmp(), newCmp()],          // the two main compressors
    w1: 0.6, w2: 0.4, drn: [0, 0],   // kg of water in the receivers; what leaves an open drain: 0 nothing, 1 water, 2 air
    dew: CMP.dew,                    // pressure dew point of the control air, degC
    T1: AIR.T, T2: AIR.T, TEm: AIR.T, Tw1: AIR.T, Tw2: AIR.T, TwEm: AIR.T,   // air and shell temperatures of the receivers [K]
  };
  Object.assign(s.v, { airRec1In: 1, airRec2In: 1, airRec1Out: 1, airRec2Out: 0, meStartV: 0, meCtlAir: 0, airDg: 1, airCtl: 1, airEmOut: 0, airRec1Drn: 0, airRec2Drn: 0 });
  initCtlAir(s);
}

export function stepAir(s, dt, log = () => {}) {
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
  if (a.T1 === undefined) upgradeAirTemp(s);
  const m0 = [a.m1, a.m2, a.mEm], inM = [0, 0, 0], inH = [0, 0, 0];   // mass and enthalpy brought in this step
  const nIn = v.airRec1In + v.airRec2In;
  let mIn = 0, wIn = 0, hIn = 0;
  const tRecIn = nIn ? ((v.airRec1In ? a.T1 : 0) + (v.airRec2In ? a.T2 : 0)) / nIn : AIR.T;
  for (const k of [1, 2]) {
    const r = stepCompressor(s, a.c[k - 1], k, m['mac' + k], dt, nIn ? pRef : -1);
    // the air cools down in the receiver: what it can no longer hold there collects at the bottom
    mIn += r.q; hIn += r.q * AIR.cp * (r.t + 273.15); wIn += r.q * Math.max(0, r.x - xSat(Math.min(tRecIn, r.t + 273.15) - 273.15, pRef + 1.013)) + r.w;
  }
  if (nIn) {
    if (v.airRec1In) { a.m1 += (mIn / nIn) * dt; a.w1 += (wIn / nIn) * dt; inM[0] += (mIn / nIn) * dt; inH[0] += (hIn / nIn) * dt; }
    if (v.airRec2In) { a.m2 += (mIn / nIn) * dt; a.w2 += (wIn / nIn) * dt; inM[1] += (mIn / nIn) * dt; inH[1] += (hIn / nIn) * dt; }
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
  if (m.eac.on) { const d = 0.03 * (1 - 0.3 * a.pEm / 30) * dt; a.mEm += d; inM[2] += d; inH[2] += d * AIR.cp * (s.env.tER + 273.15 + 15); }

  // ---- consumers ----
  const nOut = v.airRec1Out + v.airRec2Out;
  a.p1 = pOf(a.m1, AIR.V, a.T1) - 1.013; a.p2 = pOf(a.m2, AIR.V, a.T2) - 1.013; a.pEm = pOf(a.mEm, AIR.Vem, a.TEm) - 1.013;
  const pMain = nOut ? Math.max(v.airRec1Out ? a.p1 : 0, v.airRec2Out ? a.p2 : 0) : 0;
  a.pMain = pMain;
  a.pMe = lag(a.pMe, v.meStartV ? pMain : 0, 0.5, dt);
  const pDgSrc = Math.max(v.airDg ? pMain : 0, v.airEmOut ? a.pEm : 0);
  a.pDg = lag(a.pDg, pDgSrc, 0.5, dt);
  // control air: drier (refrigeration type, needs power); without it the air is only as dry as the expansion
  // from receiver pressure makes it. Reducing station, receiver and consumers: see ctlair.js
  const drier = s.el.bus.live && !f.ctl_drier;
  a.dew = lag(a.dew, drier ? CMP.dew : dewAfterReducing((v.airRec1Out || !v.airRec2Out ? a.T1 : a.T2) - 273.15, Math.max(pMain, 0) + 1.013, Math.min(7, Math.max(pMain, 0)) + 1.013), 240, dt);
  const qCa = stepCtlAir(s, dt, pMain, log);
  // liquid water carried over with the control air from a receiver that has not been drained: the separator of the
  // drier catches it, without the drier it goes on into the lines
  const src = v.airRec1Out || !v.airRec2Out ? 'w1' : 'w2', carry = Math.max(0, a[src] - AIR.wOut) * AIR.kCarry * qCa;
  a[src] -= carry * dt; a.wCarry = drier ? 0 : carry;

  let draw = s.me.airFlow * dt + qCa * dt + (f.air_leak || 0) * 0.06 * (pMain / 30) * dt;
  let dgDraw = s.el.dgAir; s.el.dgAir = 0;
  if (dgDraw > 0) {
    if (v.airDg && pMain >= (v.airEmOut ? a.pEm : 0)) draw += dgDraw;
    else if (v.airEmOut) a.mEm -= dgDraw;
  }
  // draw from the receiver(s) in service, the fuller one first; open receivers equalise
  if (nOut === 2) {
    // open receivers equalise: the flow follows the pressure difference and carries the enthalpy of the fuller one
    const k = Math.min(1, 0.5 * dt), d = ((a.p1 - a.p2) * 1e5 * AIR.V) / (AIR.R * (a.T1 + a.T2) / 2), x = (d * k) / 2;
    a.m1 -= draw / 2 + x; a.m2 -= draw / 2 - x;
    if (x > 0) { inM[1] += x; inH[1] += x * AIR.cp * a.T1; } else { inM[0] -= x; inH[0] -= x * AIR.cp * a.T2; }
  } else if (v.airRec1Out) a.m1 -= draw; else if (v.airRec2Out) a.m2 -= draw;

  // safety valves at 32 bar
  const mMax1 = mOf(33, AIR.V, a.T1), mMax2 = mOf(33, AIR.V, a.T2);
  if (a.m1 > mMax1) { a.m1 = mMax1; a.sv = 1; } if (a.m2 > mMax2) { a.m2 = mMax2; a.sv = 1; }
  a.mEm = Math.min(a.mEm, mOf(33, AIR.Vem, a.TEm));

  // energy balance of the air and of the shell of each receiver
  const tRoom = s.env.tER + 273.15;
  [['m1', 'T1', 'Tw1', AIR.V, AIR.A, AIR.Cw], ['m2', 'T2', 'Tw2', AIR.V, AIR.A, AIR.Cw], ['mEm', 'TEm', 'TwEm', AIR.Vem, AIR.Aem, AIR.CwEm]].forEach(([km, kT, kW, V, A, Cw], i) => {
    const mMin = mOf(1.013, V, tRoom);
    if (a[km] < mMin) { inM[i] += mMin - a[km]; inH[i] += (mMin - a[km]) * AIR.cp * tRoom; a[km] = mMin; }   // drawn in from outside
    const T = a[kT], out = Math.max(0, m0[i] + inM[i] - a[km]), hA = hAin(pOf(m0[i], V, T), A) + (AIR.hJet * Math.max(inM[i], 0)) / dt, q = hA * (a[kW] - T) * dt;
    const U = m0[i] * AIR.cv * T + inH[i] - out * AIR.cp * T + q;
    a[kT] = clamp(U / (a[km] * AIR.cv), 150, 500);
    a[kW] += ((hA * (T - a[kW]) + AIR.hO * A * (tRoom - a[kW])) / Cw) * dt;
  });
}
