// Combustion in the oil-fired auxiliary boiler: fuel, air, flue gas and the heat that reaches the water.
//
// The burner control moves the fuel valve and, linked to it, the air damper. What burns is decided
// by the air ratio  lambda = m_air / (A_st * m_fuel),  A_st the air a kilogram of the fuel needs:
//   A_st = 11.5 C + 34.3 H + 4.3 S   [kg/kg]   (13.8 for residual fuel, 14.5 for distillate).
// From the air ratio follow the gases measured in the uptake (dry volume):
//   O2  = 21 (lambda - 1) / (lambda - 0.06) %,   CO2 = CO2max * 0.94 / (lambda - 0.06) %,
// and, when air is short or the oil is not atomised, CO, smoke and unburnt fuel.
// The furnace and the tube bank are one heat exchanger between the flue gas and the boiling water:
//   T_ad    = T_air + (1 - u) LHV / ((1 + lambda A_st) cp)        adiabatic flame temperature
//   Q       = eps * m_gas cp (T_ad - T_sat),  eps = 1 - exp(-UA / (m_gas cp)),  UA ~ m_gas^0.6
//   T_stack = T_ad - Q / (m_gas cp)
// so the efficiency is not a figure: too much air carries heat up the funnel, too little leaves fuel
// unburnt, soot on the tubes raises the uptake temperature. Dimensions and coefficients are the
// simulator's own, for a boiler of 2.2 MW fuel heat.
import { clamp, lag, lerp, sat01 } from '../core/util.js';
import { fuelVisc } from '../core/props.js';

export const BLR = {
  qFuel: 2.2e6,                                   // fuel heat at full firing rate [W]
  hfo: { name: 'HFO', aSt: 13.8, co2: 15.9, lhv: 40.4e6, smoke: 1.5, soot: 1 },
  mdo: { name: 'MDO', aSt: 14.5, co2: 15.4, lhv: 42.7e6, smoke: 0.5, soot: 0.3 },
  cp: 1150, ua: 2765, mGas0: 0.957,               // flue gas heat capacity [J/kgK], UA at the gas flow mGas0 [W/K, kg/s]
  lam25: 1.35, lam100: 1.18,                      // air ratio the linkage gives at 25 % and at 100 % firing rate
  trimMin: -0.2, trimMax: 0.3,                    // setting of the air against the fuel
  lamOut: 0.68, lamBlow: 3.2,                     // the flame does not hold below / above
  viscOk: 22, viscSpan: 40, viscNo: 80,           // atomising: good below [cSt], no flame above (pressure-jet burner, usual figures)
  tFoSp: 125, tauHtr: 20, tauLine: 30,            // fuel heater at the burner: set point [°C], time constant [s]; change of the fuel in the line [s]
  sootRate: 2.5e-7,                               // soot index per second of firing with a clean flame on residual fuel
  o2Lo: 1.5, smokeHi: 5, stackHi: 420, tFoLo: 105, // alarm limits: O2 [%], smoke number, uptake temperature, fuel at the burner [°C]
};

export const fuelOf = (sel) => (sel ? BLR.hfo : BLR.mdo);
/** Air ratio the fuel/air linkage is set to give at a firing rate (more excess air at low fire). */
export const lamSet = (load) => lerp(BLR.lam25, BLR.lam100, sat01((load - 0.25) / 0.75));
/** Oxygen in the dry flue gas [% by volume]. */
export const o2Dry = (lam) => (lam > 1 ? (21 * (lam - 1)) / (lam - 0.06) : 0);
/** Carbon dioxide in the dry flue gas [%]: the maximum of the fuel diluted by the excess air; with a shortage of air part of the carbon leaves as CO. */
export const co2Dry = (lam, max) => (lam >= 1 ? (max * 0.94) / (lam - 0.06) : max * Math.max(0.3, 1 - 1.6 * (1 - lam)));
/** Carbon monoxide [ppm]: next to nothing with enough air, steeply more as the air ratio comes down to 1, and with oil that is not atomised. */
export const coPpm = (lam, poor = 0) => Math.min(60000, 30 + 4000 * Math.exp(-(lam - 1) / 0.035) + (lam < 1 ? 1.2e5 * (1 - lam) : 0)) * (1 + 3 * poor);
/** Smoke number (0 clean to 9 black). */
export const smokeNo = (lam, poor = 0, fuel = BLR.hfo) => clamp(fuel.smoke + 8 * sat01((1.16 - lam) / 0.2) + 6 * poor, 0, 9);
/** Part of the fuel heat that is not released: missing air, CO, carbon in the smoke, oil not atomised. */
export const unburnt = (lam, poor = 0) => clamp(Math.max(0, 1 - lam) * 0.9 + 0.012 * Math.exp(-(lam - 1) / 0.035) + 0.04 * poor, 0, 0.6);
/** Atomising: 0 good, 1 none, from the viscosity of the oil at the burner [cSt] and the state of the atomiser. */
export const atomPoor = (visc, wear = 0) => clamp(sat01((visc - BLR.viscOk) / BLR.viscSpan) + 0.8 * wear, 0, 1);

/**
 * Furnace and tube bank. mF fuel [kg/s], lam air ratio, fuel one of BLR.hfo / BLR.mdo, tAir, tSat [°C],
 * foul fouling index of the heating surfaces (gas side soot + water side scale), poor atomising 0..1.
 * Returns heat to the water [W], uptake temperature, flame temperature, gas flow and the losses as parts of the fuel heat.
 */
export function furnace(mF, lam, fuel, tAir, tSat, foul = 0, poor = 0) {
  if (!(mF > 0)) return { q: 0, tStack: tSat, tAd: tAir, mGas: 0, eff: 0, lossStack: 0, lossUnb: 0 };
  const u = unburnt(lam, poor), mGas = mF * (1 + lam * fuel.aSt), c = mGas * BLR.cp;
  const tAd = tAir + ((1 - u) * fuel.lhv * mF) / c;
  const ua = (BLR.ua * (mGas / BLR.mGas0) ** 0.6) / (1 + 0.3 * foul);
  const eps = 1 - Math.exp(-ua / c), q = Math.max(0, eps * c * (tAd - tSat)), tStack = tAd - q / c, qf = mF * fuel.lhv;
  return { q, tStack, tAd, mGas, eff: q / qf, lossStack: (c * (tStack - tAir)) / qf, lossUnb: u };
}

export const newCmb = () => ({ lam: 0, o2: 21, co2: 0, co: 0, smoke: 0, tStack: 40, eff: 0, air: 0, mGas: 0, soot: 0.05, trim: 0, htr: 1, tFoSp: BLR.tFoSp, tFuel: 40, x: 1, visc: 0, poor: 0, lossS: 0, lossU: 0, tBad: 0, q: 0 });
export function upgradeBoiler(s) { if (!s.stm.cmb) s.stm.cmb = newCmb(); }

/**
 * One step of the combustion. `firing`: fuel is admitted (ignition or firing); `load` position of the fuel valve 0..1.
 * Sets s.stm.cmb and s.stm.mFuel; returns { q: heat to the water [W], out: reason if the flame does not hold }.
 */
export function stepCombustion(s, dt, firing, load) {
  const st = s.stm, c = st.cmb, f = s.f, fuel = fuelOf(s.fo.blrSel), env = s.env, fan = !!s.m.bfd.on, pump = !!s.m.bfp.on;
  // fuel at the burner: residual fuel through the heater, distillate as it comes
  const tSrc = s.fo.blrSel ? s.fo.serv.t : Math.max(env.tER, 25);
  const tHot = s.fo.blrSel && c.htr && !f.blr_fo_htr && s.el.bus.live ? Math.max(tSrc, clamp(c.tFoSp, 60, 150)) : tSrc;
  c.tFuel = lag(c.tFuel, pump ? tHot : Math.max(env.tER, c.tFuel - 0.01), pump ? BLR.tauHtr : 600, dt);
  if (pump) c.x = lag(c.x ?? (s.fo.blrSel ? 0 : 1), s.fo.blrSel ? 0 : 1, BLR.tauLine, dt);   // diesel oil part of what is in the line to the burner
  c.visc = fuelVisc(c.tFuel, c.x ?? (s.fo.blrSel ? 0 : 1));
  c.poor = atomPoor(c.visc, f.blr_atom || 0);
  // air: fan, damper linked to the fuel valve, trim; thinner in a hot engine room
  const mF = firing ? (load * (1 - 0.4 * (f.blr_burner_foul || 0)) * BLR.qFuel) / fuel.lhv : 0;
  const mFset = (load * BLR.qFuel) / BLR.hfo.lhv;                            // what the linkage assumes the valve position to deliver
  const damper = firing ? lamSet(load) * BLR.hfo.aSt * mFset * (1 + clamp(c.trim, BLR.trimMin, BLR.trimMax)) * (1 - 0.3 * (f.blr_damper || 0)) : st.brn.state === 'purge' || st.brn.state === 'post' || (s.bm && (s.bm.postMan || (st.brn.state === 'lockout' && s.bm.needPurge && !s.bm.emergency))) ? 1.0 : 0;
  c.air = lag(c.air, fan ? damper * (313 / (273 + env.tER)) : 0, 1, dt);
  st.mFuel = mF;
  let out = '';
  if (mF > 0) {
    const lam = c.air / (fuel.aSt * mF), foul = c.soot + (f.blr_tube_foul || 0) + (s.chem ? s.chem.blr.scale : 0);
    const r = furnace(mF, lam, fuel, env.tER, st.t, foul, c.poor);
    c.lam = lam; c.mGas = r.mGas; c.q = r.q; c.eff = r.eff; c.lossS = r.lossStack; c.lossU = r.lossUnb;
    c.o2 = lag(c.o2, o2Dry(lam), 12, dt); c.co2 = lag(c.co2, co2Dry(lam, fuel.co2), 12, dt); c.co = lag(c.co, coPpm(lam, c.poor), 12, dt);
    c.smoke = lag(c.smoke, smokeNo(lam, c.poor, fuel), 6, dt);
    c.tStack = lag(c.tStack, r.tStack, 40, dt);
    c.soot = Math.min(1.5, c.soot + BLR.sootRate * fuel.soot * (1 + 4 * Math.max(0, c.smoke - fuel.smoke)) * load * dt);
    // the flame does not hold without air, with far too much of it, or with oil that is not atomised
    const bad = lam < BLR.lamOut || lam > BLR.lamBlow || c.visc > BLR.viscNo;
    c.tBad = bad ? c.tBad + dt : 0;
    if (c.tBad > 3) out = c.visc > BLR.viscNo ? 'Flame failure - fuel too cold to atomise' : lam < BLR.lamOut ? 'Flame failure - no air' : 'Flame failure - flame blown off';
  } else {
    c.lam = 0; c.mGas = c.air; c.q = 0; c.eff = 0; c.lossS = 0; c.lossU = 0; c.tBad = 0;
    c.o2 = lag(c.o2, 21, 12, dt); c.co2 = lag(c.co2, 0, 12, dt); c.co = lag(c.co, 0, 12, dt); c.smoke = lag(c.smoke, 0, 6, dt);
    c.tStack = lag(c.tStack, c.air > 0.05 ? Math.max(env.tER, st.t - 20) : Math.max(env.tER, st.t - 40), c.air > 0.05 ? 60 : 900, dt);
  }
  return { q: c.q, out };
}
