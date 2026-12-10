// Jacket cooling water system in detail: the water in the system and the level in the expansion
// tank, static pressure, gas and air in the water, boiling in the cylinder covers.
//
//  Level. The expansion tank holds what the closed system cannot: the water as it expands with
//  temperature, the water pushed out by gas, air or steam in the system. The level therefore
//  rises when the engine warms up and falls when it cools; it rises and swings when gas is in the
//  water; it falls steadily when water is lost.
//
//  Pressure. The tank stands above the engine and gives the system its static pressure. With a
//  pump running the pressure at the cylinder covers is well above that, and the water there boils
//  far above 100 C; with the pumps stopped only the static pressure is left.
//
//  Gas. Combustion gas from a cracked cover or liner enters while that cylinder fires. The
//  bubbles travel with the water, make the pump pressure swing, are separated in the deaerating
//  tank (which gives an alarm) and leave through the expansion tank. Air left in the covers after
//  the system has been opened stays where it is until it is let out at the vent cocks.
//
//  Boiling. Water hotter than the boiling point at the pressure of the covers turns to steam:
//  the steam pushes water out through the overflow of the tank, the covers are no longer wetted
//  and the engine heats up further.
//
//  The density of the water is that of the feed water model (fitted to steam table values); all
//  sizes, heights and rates are the simulator's own, chosen to be plausible.
import { clamp, lag, sat01 } from '../core/util.js';
import { tSat, hfg } from '../core/props.js';
import { rhoF } from './feedwater.js';

export const JW = {
  vEng: 2.5, vPipe: 1.5,     // water in the engine jackets and covers / in pipes, coolers and pumps [m3]
  vTank: 1.0,                // expansion tank between empty and overflow [m3]
  hTank: 5.5, hLvl: 1.0,     // bottom of the tank above the pumps, height of the tank [m]
  hCover: 4.0,               // cylinder covers above the pumps [m]
  fDrop: 0.2,                // part of the pump pressure lost before the covers
  leak: 1000 / 3600,         // malfunction at full severity [kg/s]
  make: 4.0,                 // make-up valve open [kg/s]
  gasIn: 0.5e-3,             // cracked cover at full severity and full load [m3/s at the pressure of the system]
  gasCyl: 5,                 // the cylinder that is cracked unless the exercise says otherwise
  tauDe: 90,                 // bubbles are separated in the deaerating tank with this time constant [s]
  gasAl: 0.05e-3,            // gas leaving the deaerating tank that gives the alarm [m3/s]
  gasSwing: 0.25, gasRef: 0.03,   // swing of the pump pressure with this much gas in the water [m3]
  airWork: 0.35,             // air left in the covers after the system was drained for work [m3]
  tauAir: 3600, tauVent: 120,     // it leaves by itself / through the open vent cocks [s]
  ventLoss: 0.05,            // water lost at the open vent cocks [kg/s]
  airWet: 0.4,               // air in the covers that halves the wetted surface [m3]
  vapMax: 1.5,               // most steam the jackets hold [m3]
  tauBoil: 10,               // heat above the boiling point turns to steam within [s]
  steamRef: 0.4,             // steam flow that fills the jackets with steam [kg/s]
  tTank: 40,                 // water in the tank [deg C]
};

const G = 9.81;
/** Static pressure at the pumps [bar gauge] for a tank level (0..1). */
export const staticP = (exp) => (rhoF(JW.tTank) * G * (JW.hTank + JW.hLvl * clamp(exp, 0, 1))) / 1e5;
/** Pressure at the cylinder covers [bar gauge] for the pressure at the engine inlet and the pressure the pumps add. */
export const coverP = (pIn, dpPump) => pIn - JW.fDrop * dpPump - (rhoF(80) * G * JW.hCover) / 1e5;
/** Mean density of the water in the system [kg/m3]. */
export const sysRho = (tIn, tOut) => (JW.vEng * rhoF(tOut) + JW.vPipe * rhoF(tIn)) / (JW.vEng + JW.vPipe);
/** Water in the expansion tank [m3] for the mass in the system, its temperatures and the volume taken by gas, air and steam. */
export function tankVolume(m, tIn, tOut, voids = 0) {
  const vSys = Math.max(JW.vEng + JW.vPipe - voids, 0);
  return (m - sysRho(tIn, tOut) * vSys) / rhoF(JW.tTank);
}
/** Mass of water [kg] that gives a tank level at these temperatures. */
export const massAtLevel = (exp, tIn, tOut, voids = 0) => sysRho(tIn, tOut) * Math.max(JW.vEng + JW.vPipe - voids, 0) + exp * JW.vTank * rhoF(JW.tTank);

export function upgradeJacket(s) {
  const ht = s.ht;
  if (ht.m !== undefined) return;
  Object.assign(ht, { gas: 0, air: 0, vap: 0, wet: 1, gasOut: 0, pCov: 0, tBoil: 100, steam: 0, ovf: 0, lost: 0, dp: 0, gasCyl: JW.gasCyl });
  ht.m = massAtLevel(ht.exp ?? 0.7, ht.tIn ?? 25, ht.tOut ?? 25);       // the level of an older state is kept
  if (s.v.htVent === undefined) s.v.htVent = 0;
}

/**
 * One step. dpPump: pressure the running pumps add [bar], already reduced for wear;
 * returns the factor on that pressure for gas in the water and an emptied tank.
 */
export function stepJacket(s, dt, pumping) {
  const ht = s.ht, f = s.f, v = s.v, me = s.me;
  // ---- water ----
  const leak = (f.jw_leak || 0) * JW.leak * (ht.exp > 0 || ht.m > 3000 ? 1 : 0);
  const make = v.htMake && s.fw.p > 2 && ht.exp < 1 ? JW.make : 0;
  const vent = v.htVent ? JW.ventLoss : 0;
  ht.m = Math.max(ht.m + (make - leak - vent - ht.steam) * dt, 0);
  ht.lost += (leak + vent + ht.steam) * dt;

  // ---- gas from a cracked cover: only while that cylinder fires ----
  const cyl = me.cyl[clamp(ht.gasCyl, 1, 6) - 1], firing = Math.abs(me.rpm) > 20 && !cyl.cut ? 1 : 0;
  const gIn = (f.jw_gas || 0) * JW.gasIn * firing * (0.3 + 0.7 * sat01(me.load / 100));
  const out = pumping ? ht.gas / JW.tauDe : ht.gas / (10 * JW.tauDe);                    // without flow the bubbles rise slowly by themselves
  ht.gas = clamp(ht.gas + (gIn - out) * dt, 0, 1);
  ht.gasOut = lag(ht.gasOut, out, 5, dt);
  // ---- air in the covers ----
  const aOut = ht.air * (v.htVent && pumping ? 1 / JW.tauVent : 1 / JW.tauAir);
  ht.air = clamp(ht.air - aOut * dt, 0, 2);

  // ---- level in the expansion tank ----
  let vt = tankVolume(ht.m, ht.tIn, ht.tOut, ht.gas + ht.air + ht.vap);
  if (vt > JW.vTank) { const over = (vt - JW.vTank) * rhoF(JW.tTank); ht.m -= over; ht.ovf += over; ht.lost += over; vt = JW.vTank; }   // overflow
  if (vt < 0) { ht.air = clamp(ht.air - vt, 0, 2); vt = 0; }                               // tank empty: the pipes draw air
  ht.exp = vt / JW.vTank;

  // ---- wetted surface of the covers ----
  ht.wet = clamp(1 - 0.5 * sat01(ht.air / JW.airWet) - 0.8 * sat01(ht.vap / JW.vapMax), 0.1, 1);
  // effect on the pumps: swing with bubbles, loss of head with air at the suction
  const swing = JW.gasSwing * sat01(ht.gas / JW.gasRef) * Math.sin(s.t * 1.7);
  return { loss: ht.exp > 0.02 || ht.air < 0.05 ? 1 : 0.35, swing, pStat: staticP(ht.exp) * (ht.exp > 0 ? 1 : sat01(1 - ht.air / 0.6)) };
}

/** Boiling at the covers, after pressures and temperatures of the step are known. */
export function stepBoiling(s, dt, dpPump) {
  const ht = s.ht;
  ht.dp = dpPump;
  ht.pCov = coverP(ht.p, dpPump);
  ht.tBoil = tSat(Math.max(ht.pCov, -0.5) + 1.013);
  let steam = 0;
  if (ht.tOut > ht.tBoil) {
    const cw = 4190 * JW.vEng * 1000, q = ((ht.tOut - ht.tBoil) * cw) / JW.tauBoil;      // W turned into steam
    steam = q / hfg(ht.tBoil);
    ht.tOut -= ((ht.tOut - ht.tBoil) / JW.tauBoil) * dt;
  }
  ht.steam = lag(ht.steam, steam, 3, dt);
  ht.vap = lag(ht.vap, JW.vapMax * sat01(ht.steam / JW.steamRef), ht.steam > 0.001 ? 8 : 4, dt);
  if (ht.vap < 1e-5) ht.vap = 0;
}
