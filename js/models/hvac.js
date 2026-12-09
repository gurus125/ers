// Air conditioning of the accommodation.
//
// Air side: fresh and return air are mixed, pass the filter, the direct-expansion cooling coil, the
// steam heating coil and the steam humidifier and are delivered by the supply fan. Humid air is
// followed by its temperature t [degC] and water content x [kg per kg of dry air]; its enthalpy is
// h = 1.006 t + x (2501 + 1.86 t) kJ/kg. The cooling coil is a surface at the evaporating temperature
// plus a few degrees which a part of the air (the bypass factor) passes untouched: the air leaves on
// the straight line between its inlet state and the saturated state at the surface, and gives up
// water when the surface is below its dew point.
//
// Refrigerant side (R134a): compressor with four capacity steps, condenser on the LT cooling water,
// receiver, thermostatic expansion valve, evaporator = the cooling coil. Evaporating and condensing
// temperature follow from the heat balances of the two heat exchangers; the compressor capacity
// rises with the evaporating and falls with the condensing temperature.
//
// The accommodation is one room with heat through its boundaries, internal heat and moisture.
// Sizes are the simulator's own, typical of the accommodation of a tanker with about 25 persons.
import { clamp, lag, sat01 } from '../core/util.js';
import { pSat } from '../core/props.js';

export const AC = {
  mAir: 3.6,                   // supply air with a clean filter [kg/s] (about 10 800 m3/h)
  fanKW: 5.5,                  // shaft power of the supply fan, given to the air as heat [kW]
  freshMin: 0.15,              // stop of the fresh air damper
  bf: 0.22,                    // bypass factor of the cooling coil
  dTs: 4,                      // coil surface above the evaporating temperature [K]
  q0: 150e3,                   // refrigerating capacity on four steps at +5 / +40 degC [W]
  kEv: 0.034, kCd: 0.011,      // change of capacity per K of evaporating / condensing temperature
  eta: 0.47,                   // coefficient of performance as a part of the Carnot value
  pFric: 1.5e3,                // friction of the running compressor [W]
  cEv: 150e3, cCd: 400e3,      // heat capacity on the evaporating and the condensing side [J/K]
  uaCd: 26e3,                  // condenser with full cooling water flow [W/K]
  shN: 6,                      // superheat held by the expansion valve [K]
  lpOut: 2.4, lpIn: 3.4,       // low-pressure switch: cut-out / cut-in [bar abs] (-5 / +5 degC)
  hp: 17,                      // high-pressure switch, manual reset [bar abs] (60 degC)
  tRecycle: 180,               // shortest stop of the compressor before a restart [s]
  tStep: 45,                   // capacity control: one step at a time, this far apart [s]
  band: 0.4,                   // capacity control: dead band either side of the set point [K]
  frost: -0.5,                 // coil surface temperature below which the condensate freezes [degC]
  qHeat: 160e3,                // steam heating coil fully open [W]
  hum: 0.0012,                 // steam humidifier: water added to the supply air [kg/kg]
  ua: 3.5e3, sol: 3,           // accommodation: heat through decks and bulkheads [W/K], sun on them [K]
  qInt: 16e3, wInt: 0.0016,    // people, lighting, equipment [W]; people, galley, showers [kg/s of water]
  cRoom: 30e6, mRoom: 7200,    // heat capacity [J/K] and air content [kg] of the accommodation
  inf: 0.25,                   // air change with the fan stopped [kg/s]
  dpF: 110, dpFAl: 300,        // air filter: pressure drop clean, alarm [Pa]
  tHi: 29, tLo: 17, rhHi: 75,  // alarm limits of the accommodation
};

/** Saturation pressure of R134a [bar abs] at t [degC] and its inverse. */
export const pR134 = (t) => Math.exp(10.954 - 2704 / (t + 273.15));
export const tR134 = (p) => 2704 / (10.954 - Math.log(Math.max(p, 0.05))) - 273.15;
/** Water content of saturated air [kg/kg] at t [degC] and total pressure p [bar]. */
export const xSat = (t, p = 1.013) => { const ps = Math.min(pSat(t), 0.9 * p); return (0.622 * ps) / (p - ps); };
/** Enthalpy of humid air [J per kg of dry air]. */
export const hAir = (t, x) => 1006 * t + x * (2501e3 + 1860 * t);
/** Relative humidity [%] of air at t [degC] with water content x [kg/kg]. */
export const rhOf = (t, x, p = 1.013) => (100 * ((x * p) / (0.622 + x))) / pSat(t);
/** Dew point [degC] of air with water content x [kg/kg] (bisection on the saturation curve). */
export function dewPoint(x, p = 1.013) {
  let a = -40, b = 60;
  for (let i = 0; i < 30; i++) { const c = (a + b) / 2; if (xSat(c, p) > x) b = c; else a = c; }
  return (a + b) / 2;
}
/**
 * Air leaving a cooling coil with surface temperature ts and bypass factor bf.
 * Returns the state and the heat taken out per kg of dry air [J/kg].
 */
export function coil(t, x, ts, bf, p = 1.013) {
  if (t <= ts) return { t, x, q: 0 };
  const xs = xSat(ts, p), t2 = ts + bf * (t - ts), x2 = x > xs ? xs + bf * (x - xs) : x;
  return { t: t2, x: x2, q: hAir(t, x) - hAir(t2, x2) };
}

export function initHvac(s) {
  s.ac = {
    sw: 0, auto: 1, step: 0, sp: 23, fresh: 0.35, htg: 1, hum: 1,
    tRoom: 26, xRoom: 0.011, rh: 52, tMix: 26, xMix: 0.011, tCoil: 26, xCoil: 0.011, tSup: 26, xSup: 0.011, mAir: 0, dpF: 0,
    tEv: 26, tCd: 30, pSuc: pR134(26), pDis: pR134(30), sh: 0, gas: 1, q: 0, qC: 0, pw: 0, qCd: 0, cop: 0, cond: 0,
    heat: 0, qHeat: 0, humOn: 0, ice: 0, lp: 0, hpTrip: 0, tSt: 0, tOff: 999, tLp: 0,
  };
}

export function stepHvac(s, dt) {
  const a = s.ac, m = s.m, f = s.f, env = s.env, p = env.pAmb || 1.013;
  const fan = m.acf.on ? 1 : 0, comp = m.accp.on ? 1 : 0;
  const filt = sat01(f.ac_filter || 0);

  // ---------------- air flow ----------------
  a.mAir = lag(a.mAir, fan * AC.mAir * (1 - 0.55 * filt) * (1 - 0.6 * a.ice), 4, dt);
  const r = a.mAir / AC.mAir;
  a.dpF = fan ? AC.dpF + 390 * filt : 0;
  const pv = Math.min(((env.rh === undefined ? 60 : env.rh) / 100) * pSat(env.tAir), 0.9 * p), xOut = (0.622 * pv) / (p - pv);
  const fr = clamp(a.fresh, AC.freshMin, 1);
  a.tMix = fr * env.tAir + (1 - fr) * a.tRoom;
  a.xMix = fr * xOut + (1 - fr) * a.xRoom;

  // ---------------- cooling coil = evaporator ----------------
  // a starved evaporator (short of refrigerant, expansion valve not feeding) is wet over a part of its surface only
  const wet = clamp(a.gas / 0.8, 0.12, 1) * (1 - 0.8 * sat01(f.ac_txv || 0));
  const ts = a.tEv + AC.dTs, bf = 1 - wet * (1 - AC.bf);
  const c = comp && a.mAir > 0.05 ? coil(a.tMix, a.xMix, ts, bf, p) : { t: a.tMix, x: a.xMix, q: 0 };
  const qCoil = a.mAir * c.q;
  a.tCoil = c.t; a.xCoil = c.x; a.q = qCoil; a.cond = a.mAir * Math.max(a.xMix - c.x, 0) * 3600;
  // frost: condensate freezes on a surface below zero and shuts the air passages; it melts when the surface is warm again
  if (comp && ts < AC.frost && a.xMix > xSat(ts, p)) a.ice = Math.min(1, a.ice + dt / 900);
  else if (!comp || ts > 1) a.ice = Math.max(0, a.ice - dt / 300);

  // ---------------- compressor ----------------
  const qC = comp ? Math.max(0, AC.q0 * (a.step / 4) * (1 + AC.kEv * (a.tEv - 5)) * (1 - AC.kCd * (a.tCd - 40))) : 0;
  a.qC = qC;
  if (comp) a.tEv = clamp(a.tEv + ((qCoil - qC) / AC.cEv) * dt, -35, 40);
  else a.tEv = lag(a.tEv, fan ? a.tMix : a.tRoom, 150, dt);
  a.cop = comp ? AC.eta * (a.tEv + 273.15) / Math.max(a.tCd - a.tEv, 8) : 0;
  a.pw = comp ? qC / Math.max(a.cop, 0.5) + AC.pFric : 0;
  m.accp.lf = clamp(a.pw / 60e3, 0.1, 1.5);

  // ---------------- condenser on the LT cooling water ----------------
  const ua = AC.uaCd * (1 - 0.85 * sat01(f.ac_cond || 0)) * (0.08 + 0.92 * sat01(s.lt.flow / 20));
  const qCd = comp ? Math.max(0, ua * (a.tCd - s.lt.tSup)) : 0;
  if (comp) a.tCd = clamp(a.tCd + ((qC + a.pw - qCd) / AC.cCd) * dt, -10, 90);
  else a.tCd = lag(a.tCd, env.tER, 900, dt);
  a.qCd = qCd;
  // stopped and short of refrigerant: no liquid left in the evaporator, the pressure stays below saturation
  a.pSuc = lag(a.pSuc, pR134(a.tEv) * (comp ? 1 : sat01(a.gas / 0.12)), 3, dt);
  a.pDis = lag(a.pDis, pR134(Math.max(a.tCd, a.tEv)), 3, dt);
  a.sh = lag(a.sh, comp ? AC.shN + 30 * (1 - wet) : 0, 20, dt);
  a.gas = clamp(a.gas - (f.ac_leak || 0) * 0.0003 * dt, 0.05, 1);

  // ---------------- protection and capacity control ----------------
  if (comp && a.pDis > AC.hp) a.hpTrip = 1;
  if (comp && a.pSuc < AC.lpOut) { a.lp = 1; a.tLp = 0; }
  if (a.lp) { a.tLp += dt; if (a.pSuc > AC.lpIn && a.tLp > 60) a.lp = 0; }
  a.tOff = comp ? 0 : a.tOff + dt;
  const tMeas = a.tRoom - 4 * (f.ac_stat || 0);                 // room thermostat (return air)
  if (a.auto && a.sw) {
    a.tSt += dt;
    if (a.tSt >= AC.tStep) {
      a.tSt = 0;
      if (comp && a.tEv < 0.5 && a.step > 1) a.step--;          // unloading against a freezing coil
      else if (tMeas > a.sp + AC.band && a.step < 4) a.step++;
      else if (tMeas < a.sp - AC.band && a.step > 0) a.step--;
    }
  }
  a.step = clamp(Math.round(a.step), 0, 4);
  const allow = a.sw && a.step > 0 && !a.lp && !a.hpTrip && fan && a.mAir > 0.3 * AC.mAir;
  if (!allow) m.accp.cmd = 0; else if (a.tOff > AC.tRecycle || comp) m.accp.cmd = 1;

  // ---------------- heating coil and humidifier ----------------
  const steam = s.v.stmMain && s.stm.pHdr > 1 ? sat01(s.stm.pHdr / 4) : 0;
  const want = a.htg && fan && !(a.sw && a.step > 0) ? clamp((a.sp - 0.3 - tMeas) * 0.6, 0, 1) : 0;
  a.heat = Math.max(lag(a.heat, want, 60, dt), sat01(f.ac_stm || 0));
  const qH = a.heat * AC.qHeat * steam * Math.pow(Math.max(r, 0), 0.6);
  if (a.hum && fan && steam > 0.5 && !comp && a.heat > 0.02) { if (a.rh < 33) a.humOn = 1; else if (a.rh > 40) a.humOn = 0; } else a.humOn = 0;
  const xH = a.humOn ? AC.hum : 0;
  a.qHeat = qH + a.mAir * xH * 2.7e6;                           // steam taken from the plant [W]
  const cp = 1006 + 1860 * a.xCoil;
  a.xSup = a.xCoil + xH;
  a.tSup = a.mAir > 0.05 ? a.tCoil + (qH + fan * AC.fanKW * 1000) / (a.mAir * cp) : a.tRoom;

  // ---------------- accommodation ----------------
  const qTr = AC.ua * (env.tAir + AC.sol - a.tRoom), qInt = s.el.bus.live ? AC.qInt : AC.qInt * 0.3;
  const mv = a.mAir > AC.inf ? a.mAir : AC.inf, tIn = a.mAir > AC.inf ? a.tSup : env.tAir, xIn = a.mAir > AC.inf ? a.xSup : xOut;
  a.tRoom += ((mv * 1020 * (tIn - a.tRoom) + qTr + qInt) / AC.cRoom) * dt;
  a.xRoom = Math.min(a.xRoom + ((mv * (xIn - a.xRoom) + AC.wInt) / AC.mRoom) * dt, xSat(a.tRoom, p));
  a.rh = rhOf(a.tRoom, a.xRoom, p);
}
