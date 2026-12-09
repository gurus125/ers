// Domestic fresh water: hydrophore, steriliser, hot water calorifier.
//
// Hydrophore: a pressure vessel that is partly filled with water under a cushion of compressed air.
// The air is followed as the product of its absolute pressure and its volume (constant temperature,
// Boyle's law), so the pressure follows from the water volume: p = pV / (V - Vwater). Two centrifugal
// pumps fill it from the fresh water tank; the pressure switch starts the duty pump at the cut-in and
// stops it at the cut-out pressure, a second switch starts the stand-by pump when the pressure keeps
// falling. The water between the two pressures is what the cushion delivers without a pump: when the
// air is lost, that volume shrinks and the pump starts every few seconds.
//
// Consumption follows the time of the day (morning, noon, evening) and the pressure at the taps.
// Hot water: calorifier with a steam coil behind a thermostatic valve and an electric heater for the
// time without steam; a circulating pump keeps the hot water main warm.
// Steriliser: ultraviolet lamp in the cold water main; its intensity falls with the burning hours.
//
// Sizes are the simulator's own, typical of a ship with about 25 persons.
import { clamp, lag, sat01 } from '../core/util.js';

export const DW = {
  V: 1.0,                      // hydrophore vessel [m3]
  pIn: 4.0, pOut: 5.5,         // pressure switch of the duty pump: cut-in / cut-out [bar]
  pStby: 3.2,                  // stand-by pump starts [bar]
  pRelief: 7.5,                // safety valve [bar]
  pV: 1.95,                    // correct air charge [bar m3]: vessel 70 % full at the cut-out pressure
  q0: 6.0, pShut: 8.0,         // pump: delivery without back pressure [m3/h], shut-off pressure [bar]
  pAir: 6.0,                   // working air behind the reducing valve of the charging connection [bar]
  kAir: 0.004,                 // charging / venting valve [bar m3 per s and bar]
  use: 0.085,                  // mean consumption [kg/s] (about 7.3 t/day)
  pNom: 4.75,                  // pressure at which the taps give that consumption [bar]
  hot: 0.35,                   // part of the consumption drawn as hot water
  mCal: 600,                   // water in the calorifier [kg]
  qStm: 45e3,                  // steam coil with the valve fully open [W]
  qEl: 12e3,                   // electric heater [W]
  sp: 65,                      // thermostatic valve [degC]
  uaLoop: 170, uaCal: 15,      // heat loss of the circulating main / of the calorifier [W/K]
  uvLife: 9000,                // burning hours of the lamp to 65 % of its intensity
  uvMin: 60,                   // alarm: intensity [%]
  minT: 4000,                  // distillate hardened by one filling of the mineraliser [t]
  cycAl: 15, cycTrip: 40,      // starts per hour: alarm / thermal overload of the motor
  runAl: 600,                  // duty pump running without reaching the cut-out pressure [s]
  hwLo: 55, hwHi: 80, retLo: 45, tankLo: 15,
};

/** Consumption relative to the mean over the day (peaks 06:30, 12:00, 18:30 and 21:00). */
export function dayProfile(clock) {
  const h = (clock / 3600) % 24, g = (c, a) => a * Math.exp(-0.5 * (Math.min(Math.abs(h - c), 24 - Math.abs(h - c)) ** 2));
  return 0.45 + g(6.5, 1.6) + g(12, 1.0) + g(18.5, 1.8) + g(21, 0.8);
}
/** Delivery of one pump against the gauge pressure p [m3/s]. */
export function pumpFlow(p, wear = 0) {
  return (DW.q0 / 3600) * Math.sqrt(Math.max(0, 1 - p / (DW.pShut * (1 - 0.4 * wear))));
}
/** Water level in the vessel at the cut-out pressure for an air charge pV. */
export const levelAtCutOut = (pV) => clamp(1 - pV / ((DW.pOut + 1.013) * DW.V), 0, 1);

export function initDomestic(s) {
  s.dw = {
    sel: 0,                    // 0 = pumps by hand, 1 / 2 = pump 1 / 2 is the duty pump
    vw: 0.3, pV: DW.pV,        // water in the vessel [m3], air charge [bar m3]
    level: 0.3, run: 0, sb: 0, tLow: 0, tRun: 0, sph: 0, was: 0, starts: 0,
    q: 0, qIn: 0, day: 0,      // consumption, pump delivery [kg/s], consumption since midnight [t]
    tCal: 25, tLoop: 22, vStm: 0, qStm: 0, sp: DW.sp, elh: 0, elOn: 0,
    uv: 0, uvI: 0, uvH: 1500, min: 0.8,
  };
  s.fw.ph = 7.8;
  Object.assign(s.v, { dwAir: 0, dwVent: 0, dwStm: 1 });
}

export function stepDomestic(s, dt) {
  const d = s.dw, fw = s.fw, m = s.m, v = s.v, f = s.f, env = s.env;
  const p1 = m.fwhp, p2 = m.fwhp2;

  // ---------------- hydrophore vessel ----------------
  const vAir = Math.max(DW.V - d.vw, 0.0005);
  let p = Math.max(0, d.pV / vAir - 1.013);

  // pressure switches
  if (p < DW.pIn) d.run = 1; else if (p > DW.pOut && !(f.dw_psw && d.sel === 1)) d.run = 0;   // each pump has its own switch
  d.tLow = p < DW.pStby ? d.tLow + dt : 0;
  if (d.tLow > 5) d.sb = 1; else if (p > DW.pOut) d.sb = 0;
  if (d.sel) {
    const duty = d.sel === 2 ? p2 : p1, stby = d.sel === 2 ? p1 : p2;
    duty.cmd = d.run; stby.cmd = d.sb;
  }

  // pumps
  const suction = fw.tank > 1 ? 1 : 0;
  let qIn = 0;
  if (p1.on) qIn += pumpFlow(p, f.dw_pump || 0) * suction;
  if (p2.on) qIn += pumpFlow(p) * suction;
  const on = p1.on || p2.on ? 1 : 0;
  if (on && !d.was) { d.sph += 3; d.starts += 1; }
  d.was = on;
  d.sph = Math.max(0, d.sph - (d.sph / 1200) * dt);            // starts per hour, from about the last twenty minutes
  if (d.sph > DW.cycTrip) { if (p1.on) p1.trip = 1; if (p2.on) p2.trip = 1; d.sph = DW.cycAl; }   // motor overheated by the starts
  d.tRun = on ? d.tRun + dt : 0;

  // consumers
  const tap = p > 0.2 ? Math.min(1.2, Math.sqrt(p / DW.pNom)) : 0;
  const dom = DW.use * dayProfile(s.clock) * tap;                // accommodation and galley [kg/s]
  const leak = (f.dw_leak || 0) * 1.6 * tap;                     // burst pipe, to the bilge
  let out = (dom + leak) * dt + fw.use;                          // + what the machinery took in this step [kg]
  fw.use = 0;
  const relief = p > DW.pRelief ? (p - DW.pRelief) * 0.004 : 0;  // safety valve, back to the tank [m3/s]
  let outV = Math.min(out / 1000, d.vw);                         // the vessel cannot give more than it holds
  d.vw = clamp(d.vw + (qIn - relief) * dt - outV, 0, DW.V - 0.0005);
  fw.tank = Math.max(0, fw.tank - (qIn - relief) * dt);
  if (leak > 0) s.blg.wAftS += (leak * dt) / 1000;
  d.q = lag(d.q, outV / dt * 1000, 3, dt);
  d.qIn = qIn * 1000;
  d.day = s.clock < dt ? 0 : d.day + outV;                        // m3 = t

  // air cushion
  const pSrc = Math.min(DW.pAir, s.air.pMain);
  if (v.dwAir && pSrc > p) d.pV += DW.kAir * (pSrc - p) * dt;
  if (v.dwVent) d.pV -= DW.kAir * 2 * p * dt;
  d.pV -= ((f.dw_air || 0) * 0.0015 * (p / 5) + 3e-8 * d.pV) * dt;   // leaking fitting; air going into solution
  if (d.vw < 0.002 && out > 0) d.pV -= (out / 1000) * (p + 1.013) * 0.5;   // empty vessel: air blows into the main
  d.pV = Math.max(d.pV, 0.005);
  p = Math.max(0, d.pV / Math.max(DW.V - d.vw, 0.0005) - 1.013);
  fw.p = Math.min(p, 12);
  d.level = d.vw / DW.V;

  // ---------------- steriliser ----------------
  if (d.uv && s.el.bus.live) d.uvH += dt / 3600;
  d.uvI = d.uv && s.el.bus.live && !f.dw_uv ? 100 * Math.max(0.3, 1 - 0.35 * (d.uvH / DW.uvLife)) : 0;

  // ---------------- hot water ----------------
  const tCold = 0.5 * (env.tSea + env.tER);
  const mHot = DW.hot * dom;
  const stm = sat01(s.stm.pHdr / 3);
  const want = f.dw_stm ? Math.max(f.dw_stm, clamp((d.sp - d.tCal) / 4, 0, 1)) : clamp((d.sp - d.tCal) / 4, 0, 1);
  d.vStm = lag(d.vStm, want, 20, dt);
  d.qStm = DW.qStm * d.vStm * stm * (v.dwStm ? 1 : 0);
  if (d.tCal < d.sp - 7) d.elOn = 1; else if (d.tCal > d.sp - 3) d.elOn = 0;   // below the steam valve: steam has the priority
  m.hwh.cmd = d.elh && d.elOn ? 1 : 0;
  const qEl = m.hwh.on ? DW.qEl : 0;
  const circ = m.hwcp.on ? 1 : 0;
  d.tLoop = lag(d.tLoop, circ ? d.tCal - 4 : 22, circ ? 300 : 2400, dt);
  const qLoss = DW.uaCal * (d.tCal - env.tER) + (circ ? DW.uaLoop * (d.tLoop - 22) : 0);
  d.tCal += ((d.qStm + qEl - qLoss - mHot * 4186 * (d.tCal - tCold)) / (DW.mCal * 4186)) * dt;
  if (d.tCal > 98) { d.tCal = 98; }                               // safety valve of the calorifier lifts
}
