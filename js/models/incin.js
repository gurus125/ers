// Incinerator with its waste oil tank (shipboard incineration: MARPOL Annex VI; the sludge itself: Annex I).
//
//  Waste oil tank  Sludge is pumped from the sludge tank into a small service tank and heated there by a
//                  steam coil. Warm, the water separates from the oil and collects at the bottom, from
//                  where it is drained to the bilge holding tank. What stays is kept uniform by the mill
//                  pump and fed to the sludge burner by the dosing pump. Water lying at the bottom with the
//                  mill pump stopped reaches the burner in one piece and puts the flame out.
//  Furnace         Primary burner on marine diesel oil, sludge burner with atomising air, solid waste through
//                  a sluice. The temperature follows from a heat balance of the gas in the chamber: heat of
//                  the fuels, evaporation of the water, the air that has to be heated, loss through the wall.
//  Air             The flue gas fan draws the combustion air through a damper and dilution air through the
//                  double wall. Too little combustion air: no oxygen left, soot, a furnace that runs away.
//                  Too much, or a leaking door: a cold furnace. No dilution air: hot flue gas.
//  Sequence        Pre-purge, primary burner, sludge released above 650 °C, cut back at 1150 °C, cooling
//                  down on the fan. Trips: flame, fan, fuel, draught, furnace and flue gas temperature.
//
// All figures are the simulator's own, of the size usual for an incinerator of about 500 kW.

import { clamp, lag, sat01 } from '../core/util.js';
import { tSat } from '../core/props.js';

export const INC = {
  // ---- waste oil tank
  woCap: 1.0,          // capacity [m3]
  woMin: 0.06,         // suction of the dosing pump uncovered below [m3]
  slRate: 2.0,         // sludge pump into the tank [m3/h]
  slMin: 0.15,         // the sludge pump loses suction below this content of the sludge tank [m3]
  wSl: 0.30,           // water in the sludge as it is pumped over [-]
  wStable: 0.05,       // water that stays in the oil however long it stands [- of the oil]
  tSet: 90,            // thermostat of the heating coil [°C]
  uaCoil: 400,         // heating coil [W/K]
  kTherm: 4000,        // thermostatic valve: heat per degree below the set point [W/K]
  uaTank: 12,          // loss to the engine room [W/K]
  rho: 950,            // density of the waste oil [kg/m3]
  tauSet: 600,         // time constant of the separation of water at 90 °C [s]
  drain: 0.3,          // drain valve [m3/h]
  millT: 120,          // the mill pump takes up a water layer within [s]
  coil: 60,            // leaking coil: condensate into the tank [l/h at full severity]
  tAtom: 80,           // good atomisation from [°C]
  tAtomMin: 45,        // hardly any atomisation below [°C]
  // ---- burners and feed
  mdo: 14,             // primary burner at full flame [kg/h]
  modMin: 0.25,        // smallest flame of the primary burner [-]
  hDo: 42700, hOil: 40000, hSol: 18000,      // heat of combustion: diesel oil, oil in the sludge, solid waste [kJ/kg]
  dose0: 40, doseMin: 10, doseMax: 60,       // sludge dosing pump [l/h]
  pAtom: 4.0,          // atomising air needed [bar]
  wSlug: 0.7,          // a feed with more water than this puts the flame out ...
  tSlug: 20,           // ... after this time [s]
  // ---- solid waste
  bag: 4, solMax: 8,   // one charge, most in the chamber [kg]
  solT: 180,           // time constant of burning [s]
  tSolMin: 400, tSolMax: 1050,               // sluice released between these furnace temperatures [°C]
  // ---- air and gas
  air0: 0.06, airD: 0.34,                    // combustion air: damper shut, added by the open damper [kg/s]
  airDoor: 0.30,       // false air through a leaking door [kg/s at full severity]
  airDil: 1.1,         // dilution air [kg/s]
  airSt: 14.0, airStSol: 6.0,                // air needed per kg of oil, of solid waste [kg/kg]
  cpG: 1.15, cpV: 2.0, hEv: 2257,            // gas and vapour [kJ/kg K], evaporation of water [kJ/kg]
  uaWall: 0.08,        // loss through the wall [kW/K]
  tauFire: 240, tauFan: 500, tauStill: 2400, // furnace: firing, cooling on the fan, standing [s]
  kFlue: 0.9, kStill: 0.62,                  // flue gas: share of the furnace heat left before mixing, without the fan
  pF0: 25,             // draught in the furnace with the fan running [mm water column]
  // ---- sequence and limits
  purge: 30, ign: 4,   // pre-purge, ignition [s]
  tRel: 650,           // sludge released above [°C]
  tCut: 1150, tCutIn: 1050,                  // sludge cut back above, released again below [°C]
  tLow: 850, tTrip: 1200,                    // lower end of the working range, high temperature trip [°C]
  tFlueAl: 350, tFlueTrip: 380,              // flue gas [°C]
  tOff: 180,           // the fan stops when the furnace is below [°C]
  pFAl: -8, pFTrip: -3, tPf: 5,              // draught: alarm, trip [mm water column], delay [s]
  o2Lo: 6, o2Hi: 12,   // range of oxygen in the chamber usually asked for [% dry]
};

const sev = (x) => +x || 0;

/** Water in the liquid above the free water layer [-]. */
export const waterInOil = (wo) => { const mix = wo.vol - wo.fw; return mix > 1e-6 ? clamp(wo.em / mix, 0, 1) : 0; };
/** Time constant of the separation of water at tank temperature t [s]. */
export const settleTime = (t) => INC.tauSet * (1 + (Math.max(0, INC.tSet - t) / 12) ** 2);
/** Quality of atomisation of the sludge at tank temperature t, nozzle fouling n [0..1]. */
export const atomisation = (t, n = 0) => sat01((t - INC.tAtomMin) / (INC.tAtom - INC.tAtomMin)) * (1 - 0.5 * n);
/** Combustion air through the damper [kg/s]: damper opening 0..1, fan factor, door leak. */
export const combustionAir = (damp, ff = 1, door = 0) => (INC.air0 + INC.airD * damp + INC.airDoor * door) * ff;
/** Damper opening the automatic gives for a sludge feed [l/h] and solid waste burning [kg/s]. */
export const damperFor = (rate, mSol = 0) => clamp(0.1 + 0.7 * (rate / INC.dose0) + 12 * mSol, 0.1, 1);
/** Oxygen in the dry gas for an air ratio [%]. */
export const oxygenAt = (lam) => (lam > 1 ? (21 * (lam - 1)) / lam : 0);
/**
 * Furnace temperature in steady state [°C] for fuel flows [kg/s] and air [kg/s]:
 * do = diesel oil, oil = oil of the sludge that burns, w = water, sol = solid waste, tER = air temperature.
 */
export function furnaceTemp({ mDo = 0, mOil = 0, mW = 0, mSol = 0, ma, tER = 40 }) {
  const need = INC.airSt * (mDo + mOil) + INC.airStSol * mSol;
  const lam = need > 0 ? ma / need : 9, burn = need > 0 ? Math.min(1, lam / 1.02) : 0;
  const q = burn * (mDo * INC.hDo + mOil * INC.hOil + mSol * INC.hSol);
  const mg = ma + mDo + mOil + mSol;
  const t = (q - mW * INC.hEv + (mg * INC.cpG + INC.uaWall) * tER + mW * INC.cpV * 100) / (mg * INC.cpG + mW * INC.cpV + INC.uaWall);
  return { t: Math.max(t, tER), lam, q, mg };
}

export function initIncin(s) {
  Object.assign(s.wst.inc, {
    wo: { vol: 0.5, em: 0.024, fw: 0, t: 35 },          // waste oil tank: content, water in the oil, free water [m3], temperature
    trIn: 0, drained: 0, drOil: 0, atDrain: 0,          // counters [m3]; at the drain: 0 nothing, 1 water, 2 oil
    dose: INC.dose0, airAuto: 1, dampSet: 0.1, damp: 0.1,
    rel: 0, cut: 0, wf: 0, slugT: 0, pfT: 0,
    o2: 21, lam: 9, pF: 0, smoke: 0, q: 0, qSt: 0,
    sol: 0, solBurned: 0, nCharge: 0, sluice: 0,
    boil: 0, hot: 0, mf: 0,
  });
  Object.assign(s.v, { slInc: 0, incHeat: 0, incDrain: 0 });
}

/** States saved before 1.41.0: a plant in service gets a warm tank with the heating on. */
export function upgradeIncin(s) {
  if (!s.wst || !s.wst.inc || s.wst.inc.wo) return;
  const hot = s.wst.inc.flame || s.wst.inc.ph !== 'off';
  initIncin(s);
  if (s.stm && s.stm.pHdr > 2) { s.v.incHeat = 1; s.wst.inc.wo.t = INC.tSet; }
  if (hot) { s.wst.inc.damp = s.wst.inc.dampSet = damperFor(INC.dose0); }
}

/** Sluice: one bag of solid waste. Returns '' or the reason why the sluice stays locked. */
export function chargeSolid(s) {
  const inc = s.wst.inc;
  if (inc.ph !== 'fire' || !inc.flame) return 'the incinerator is not firing';
  if (inc.tFur < INC.tSolMin) return `furnace below ${INC.tSolMin} °C`;
  if (inc.tFur > INC.tSolMax) return `furnace above ${INC.tSolMax} °C`;
  if (inc.sol + INC.bag > INC.solMax) return 'the last charge has not burned down';
  inc.sol += INC.bag; inc.nCharge += 1; inc.sluice = 6;
  return '';
}

export function stepIncin(s, dt) {
  const f = s.f, m = s.m, v = s.v, env = s.env, fo = s.fo, inc = s.wst.inc, wo = inc.wo;

  // ================= waste oil tank =================
  // sludge pump from the sludge tank
  if (m.slp.on && v.slInc && fo.sludge > INC.slMin && wo.vol < INC.woCap) {
    const d = Math.min((INC.slRate / 3600) * dt, fo.sludge - INC.slMin, INC.woCap - wo.vol);
    wo.t = (wo.t * wo.vol + (env.tER + 10) * d) / (wo.vol + d);
    fo.sludge -= d; wo.vol += d; wo.em += d * INC.wSl; inc.trIn += d;
  }
  // steam coil with thermostatic valve; a leaking coil lets condensate into the tank
  const pStm = s.stm.pHdr, tStm = tSat(pStm + 1.013), steam = v.incHeat && pStm > 1;
  const wAll = clamp((wo.em + wo.fw) / Math.max(wo.vol, 1e-6), 0, 1);
  const cap = Math.max(wo.vol, 0.02) * INC.rho * (2000 + 2190 * wAll);                     // J/K
  let q = 0;
  if (steam && wo.vol > 0.03 && (f.inc_heat || wo.t < INC.tSet + 0.5)) q = Math.max(0, Math.min(INC.uaCoil * (tStm - wo.t), f.inc_heat ? 1e9 : INC.kTherm * (INC.tSet - wo.t + 0.5)));
  wo.t += ((q - INC.uaTank * (wo.t - env.tER)) / cap) * dt;
  inc.qSt = q; s.stm.dem.inc = q;
  inc.boil = 0;
  if (wo.t > 100 && wo.em + wo.fw > 1e-5) {                                                // the water boils: the oil froths up
    const dv = Math.min(((wo.t - 100) * cap) / 2.257e6 / 1000, wo.em + wo.fw);
    const a = Math.min(dv, wo.fw); wo.fw -= a; wo.em = Math.max(0, wo.em - (dv - a)); wo.vol -= dv;
    wo.t = 100; inc.boil = 1;
  }
  if (sev(f.inc_water) > 0 && steam) {
    const d = ((INC.coil * sev(f.inc_water)) / 1000 / 3600) * dt;
    wo.vol += d; wo.fw += d;
    if (wo.vol > INC.woCap) { const o = wo.vol - INC.woCap, k = o / wo.vol; wo.vol -= o; wo.em -= wo.em * k; wo.fw -= wo.fw * k; fo.sludge += o; }   // overflow back to the sludge tank
  }
  // water: taken up by the mill pump, separating while the tank stands
  const oil = Math.max(wo.vol - wo.em - wo.fw, 0);
  if (m.incm.on && wo.vol > INC.woMin) { const d = wo.fw * Math.min(1, dt / INC.millT); wo.fw -= d; wo.em += d; m.incm.lf = 0.8; }
  else {
    const ex = wo.em - INC.wStable * oil;
    if (ex > 0) { const d = ex * Math.min(1, dt / settleTime(wo.t)); wo.em -= d; wo.fw += d; }
    m.incm.lf = 0.3;
  }
  // drain at the bottom: first the free water, then oil
  inc.atDrain = 0;
  if (v.incDrain && wo.vol > 0.005) {
    const d = Math.min((INC.drain / 3600) * dt, wo.vol), e = waterInOil(wo);
    const w = Math.min(d, wo.fw), r = d - w;
    wo.fw -= w; wo.em = Math.max(0, wo.em - r * e); wo.vol -= d;
    inc.drained += d; inc.drOil += r * (1 - e); inc.atDrain = r > 0 ? 2 : 1;
    s.blg.hold = Math.min(25, s.blg.hold + d);
    if (s.ows && r > 0) s.ows.oilH += r * (1 - e);
  }

  // ================= sequence =================
  const trip = (why) => { inc.ph = 'trip'; inc.trip = why; inc.flame = 0; inc.rel = 0; m.incp.cmd = 0; };
  inc.t += dt;
  const fuelOk = v.qcDo && fo.doServ.vol > 0.4;
  const ff = m.incf.on ? 1 - 0.55 * sev(f.inc_fan) : 0.08;
  if (inc.sluice > 0) inc.sluice = Math.max(0, inc.sluice - dt);
  const door = Math.max(sev(f.inc_door), inc.sluice > 0 ? 0.3 : 0);
  inc.pF = lag(inc.pF, -INC.pF0 * ff * ff * (1 - 0.75 * door), 3, dt);
  if (inc.ph === 'purge') {
    if (!m.incf.on && inc.t > 8) trip('Flue gas fan not running');
    else if (inc.t > INC.purge) { if (inc.pF > INC.pFTrip) trip('No draught in the furnace'); else { inc.ph = 'fire'; inc.t = 0; } }
  } else if (inc.ph === 'fire') {
    if (!m.incf.on) trip('Flue gas fan stopped');
    else if (!fuelOk) trip('Flame failure - no fuel');
    else if (f.inc_flame && inc.t > INC.ign) trip('Flame failure');
    else inc.flame = inc.t > INC.ign ? 1 : 0;
  } else if (inc.ph === 'cool') {
    inc.flame = 0; m.incp.cmd = 0;
    if (inc.tFur < INC.tOff) { inc.ph = 'off'; m.incf.cmd = 0; }
  } else inc.flame = 0;
  if (inc.ph === 'fire' && inc.pF > INC.pFTrip) { inc.pfT += dt; if (inc.pfT > INC.tPf) trip('Furnace pressure high'); } else inc.pfT = 0;

  // ================= fuels =================
  // sludge: released by the furnace temperature, cut back when it is too hot, needs atomising air
  if (inc.cut) { if (inc.tFur < INC.tCutIn) inc.cut = 0; } else if (inc.tFur > INC.tCut && inc.flame) inc.cut = 1;
  if (!inc.flame) inc.cut = 0;
  inc.rel = inc.flame && inc.tFur > INC.tRel && !inc.cut && s.air.pCtl >= INC.pAtom ? 1 : 0;
  const noz = sev(f.inc_nozzle), atom = atomisation(wo.t, noz);
  let mOil = 0, mW = 0; inc.rate = 0; inc.wf = 0;
  if (inc.rel && m.incp.on && wo.vol > INC.woMin) {
    const rate = clamp(inc.dose, INC.doseMin, INC.doseMax) * (1 - 0.7 * noz);              // l/h
    const d = (rate / 1000 / 3600) * dt, e = waterInOil(wo);
    let wf = e;
    if (wo.fw > 0.002 && !m.incm.on) {                                                     // the suction is in the water layer
      wf = 0.95; const w = Math.min(d * wf, wo.fw); wo.fw -= w; wo.em = Math.max(0, wo.em - (d - w) * e);
    } else wo.em = Math.max(0, wo.em - d * e);
    wo.vol -= d; inc.burned += d; inc.rate = rate; inc.wf = wf;
    const kg = (d * INC.rho) / dt; mW = kg * wf; mOil = kg * (1 - wf);
  }
  m.incp.lf = inc.rate ? 1 : 0.4;
  if (inc.rate && inc.wf > INC.wSlug) { inc.slugT += dt; if (inc.slugT > INC.tSlug && inc.ph === 'fire') trip('Flame failure - water in the waste oil'); }
  else if (inc.rate || !inc.flame) inc.slugT = Math.max(0, inc.slugT - dt);
  // primary burner: full flame while heating up, small flame once the sludge carries the furnace
  let mDo = 0;
  if (inc.flame) {
    mDo = (INC.mdo * clamp((980 - inc.tFur) / 130, INC.modMin, 1)) / 3600;
    fo.doServ.vol = Math.max(0, fo.doServ.vol - (mDo / 870) * dt);
  }
  inc.mf = mDo;
  // solid waste in the chamber
  let mSol = 0;
  if (inc.sol > 0 && inc.tFur > 300) { mSol = Math.min(inc.sol / INC.solT, inc.sol / dt); inc.sol -= mSol * dt; inc.solBurned += mSol * dt; if (inc.sol < 0.01) inc.sol = 0; }

  // ================= air, heat balance, flue gas =================
  if (inc.airAuto) inc.dampSet = damperFor(inc.rate, mSol);
  inc.dampSet = clamp(inc.dampSet, 0.1, 1);
  inc.damp += clamp(inc.dampSet - inc.damp, -dt / 20, dt / 20);
  const ma = combustionAir(inc.damp, ff, sev(f.inc_door)) + (inc.sluice > 0 ? 0.05 * ff : 0);
  const eta = 0.7 + 0.3 * atom;                                                            // share of the oil that burns in the chamber
  const fb = inc.flame || mSol > 0 ? furnaceTemp({ mDo, mOil: mOil * eta, mW, mSol, ma, tER: env.tER }) : { t: env.tER, lam: 9, q: 0, mg: ma };
  const burning = fb.q > 1;
  inc.q = fb.q;
  inc.lam = lag(inc.lam, burning ? Math.min(fb.lam, 9) : 9, 5, dt);
  inc.o2 = lag(inc.o2, burning ? oxygenAt(fb.lam) : 21, 8, dt);
  const soot = burning ? clamp(9 * sat01((1.25 - fb.lam) / 0.4) + (mOil > 0 ? 1 + 5 * (1 - atom) + 4 * sat01((800 - inc.tFur) / 200) : 0), 0, 9) : 0;
  inc.smoke = lag(inc.smoke, soot, 10, dt);
  inc.tFur = lag(inc.tFur, fb.t, burning ? INC.tauFire : m.incf.on ? INC.tauFan : INC.tauStill, dt);
  const md = INC.airDil * ff * (1 - 0.8 * sev(f.inc_dil));
  const share = m.incf.on ? (INC.kFlue * fb.mg) / (fb.mg + md) : INC.kStill;
  inc.tFlue = lag(inc.tFlue, env.tER + (inc.tFur - env.tER) * share, 40, dt);
  if (inc.ph === 'fire' && inc.tFur > INC.tTrip) trip('Furnace temperature high');
  if (inc.ph === 'fire' && inc.tFlue > INC.tFlueTrip) trip('Flue gas temperature high');
  if (inc.ph === 'trip' && !m.incf.on && inc.tFur > 400) inc.hot = 1;                      // no cooling air on a hot furnace: the lining suffers
}
