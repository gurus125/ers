// Engine room ventilation and heat balance: two supply fans with two speeds working on their fan curve
// against the filter and the pressure of the space, the air the engines and the boiler draw, the excess
// leaving through the casing, the pressure of the space from this balance, the heat given off by the
// machinery and the temperature of the engine room air from the energy balance with the mass of the
// structure. All figures are the simulator's own, of the size usual for a ship of this power; the design
// basis follows the usual method (combustion air plus the air that carries the heat away at a rise of
// about 12.5 K over the outside air).
import { clamp, lag } from '../core/util.js';
import { DGE } from './electrical.js';

export const ERV = {
  qHi: 13,                 // delivery of one fan at high speed and no back pressure [m3/s]
  low: 0.5,                // speed at LOW
  dpMax: 450,              // shut-off pressure at high speed [Pa]
  dpFilt: 60, filtFoul: 10, // filter pressure loss at full delivery when clean [Pa]; rise when fouled (x1+10·foul)
  foulRate: 0.5 / 2000,    // filter fouling per running hour of the fan
  dpFiltAl: 150,           // filter differential pressure alarm [Pa]
  kCasing: 2.2, kShut: 0.35, // casing outlet [kg/s per √Pa] with the funnel flaps open and shut
  kIn: 0.7,                // air drawn back down the casing against the rising warm air and through the louvres [kg/s per √Pa]
  dampShare: 0.1,          // what passes closed fire dampers
  casingRise: 8,           // air drawn back in through the casing passes the hot exhaust uptakes [K]
  nat: 0.5, natK: 1.5,     // natural draught through the casing with the fans stopped [kg/s], its rise per √(10 K)
  cp: 1.006,               // [kJ/kg K]
  C: 20000,                // heat capacity of air, steel and machinery in the space [kJ/K]
  ua: 4,                   // heat lost through hull and casing to the outside [kW/K]
  kMe: 0.9,                // heat from the main engine block [kW/K over the room]
  meRad: 0.006,            // exhaust manifold, turbochargers and exhaust pipes: share of the engine power
  steam: 45,               // steam and condensate pipes, heated tanks with the boiler in service [kW]
  elec: 0.03,              // electrical losses in switchboards, transformers and motors: share of the load
  misc: 20,                // purifiers, pumps and other machinery, lighting [kW]
  fire: 0.15,              // share of the heat of a fire that stays in the air of the space
  tHi: 9, tLo: 4, tCold: 10, // AUTO: both fans HIGH above outside air + 9 K; slower below + 4 K or below 10 °C,
  margin: 3,               // but never slower than keeps this excess of air over what the engines draw [kg/s]
  dpLow: -10,              // under-pressure alarm [Pa]
  qHtr: 250, tHtr: 15,     // steam air heaters in the fan rooms: heat at most [kW], warm the supply air up to [°C]
};
export const rhoAir = (t, p = 1.013) => (p * 1e5) / (287 * (t + 273.15));
/** Delivery of one fan [m3/s] at speed spd (1 HIGH, 0.5 LOW) against the pressure dp [Pa] (filter included). */
export const fanFlow = (spd, dp) => (spd > 0 ? ERV.qHi * spd * Math.sqrt(clamp(1 - Math.max(dp, 0) / (ERV.dpMax * spd * spd), 0, 1)) : 0);
/** Pressure loss of a filter [Pa] at a delivery q [m3/s] with fouling foul (0..1). */
export const filterLoss = (q, foul) => ERV.dpFilt * (1 + ERV.filtFoul * foul) * (q / ERV.qHi) ** 2;
/** Delivery of one fan through its filter against the room pressure: a few fixed-point steps on the fan curve. */
export function fanThroughFilter(spd, foul, dpRoom) {
  let q = fanFlow(spd, dpRoom);
  for (let k = 0; k < 8; k++) q = 0.5 * q + 0.5 * fanFlow(spd, dpRoom + filterLoss(q, foul));
  return q;
}
/** Room pressure [Pa] from the excess of air e [kg/s] leaving (or entering, e < 0) through the casing. */
export const roomPressure = (e, k) => Math.sign(e) * (e / k) ** 2;

export function initErVent(s) {
  s.erv = { htr: 0, qHtr: 0, spd: [1, 1], auto: 1, foul: [0.15, 0.2], q: [0, 0], dpF: [0, 0], dp: 40, mSup: 0, mDraw: 0, mIn: 0, mOut: 0, tSup: s.env.tAir, heat: {}, qHeat: 0, qPwr: 0 };
}
export function upgradeErVent(s) { if (!s.erv) initErVent(s); }

/** Commands from the page: 'spd1', 'spd2' toggle HIGH/LOW, 'auto' toggles the automatic speed control. */
export function ventCmd(s, op) {
  const v = s.erv;
  if (op === 'auto') { v.auto = v.auto ? 0 : 1; return ''; }
  if (op === 'htr') { v.htr = v.htr ? 0 : 1; return ''; }
  if (op === 'spd1' || op === 'spd2') { if (v.auto) return 'speed is set by AUTO'; const k = op === 'spd1' ? 0 : 1; v.spd[k] = v.spd[k] === 1 ? ERV.low : 1; return ''; }
  return 'unknown operation';
}
export function cleanFilter(s, k) { s.erv.foul[k] = 0; }

export function stepErVent(s, dt) {
  const v = s.erv, f = s.f, m = s.m, env = s.env, me = s.me, fire = s.fire || {};
  // speed control
  if (v.auto) {
    const dT = env.tER - env.tAir;
    const rho0 = rhoAir(env.tAir, env.pAmb), steps = [[ERV.low, ERV.low], [1, ERV.low], [1, 1]];
    const enough = steps.findIndex((p) => (fanFlow(p[0], 40) + fanFlow(p[1], 40)) * rho0 >= (v.mDraw || 0) + ERV.margin);
    const min = enough < 0 ? 2 : enough, cur = Math.max(steps.findIndex((p) => p[0] === v.spd[0] && p[1] === v.spd[1]), 0);
    let want = cur;
    if (dT > ERV.tHi && env.tER > ERV.tCold + 2) want = 2;
    else if (dT < ERV.tLo || env.tER < ERV.tCold) want = Math.min(cur, min) === cur && cur > min ? cur - 1 : min;
    v.spd = steps[Math.max(want, min)].slice();
  }
  if (f.erv_spd) v.spd[1] = ERV.low;                               // speed switch of No.2 fan stuck at LOW
  // fans and filters
  const rho = rhoAir(env.tAir, env.pAmb), damp = fire.damp ? ERV.dampShare : 1;
  let qAll = 0, qFree = 0;
  ['erf1', 'erf2'].forEach((id, k) => {
    const on = m[id].on ? 1 : 0, foul = Math.max(v.foul[k], f['erv_filt' + (k + 1)] || 0);
    if (on) v.foul[k] = Math.min(1, v.foul[k] + (ERV.foulRate / 3600) * dt * v.spd[k]);
    const q = on ? fanThroughFilter(v.spd[k], foul, v.dp) : 0;
    v.q[k] = q * damp; v.dpF[k] = on ? filterLoss(q, foul) : 0; qFree += q; qAll += q * damp;
    m[id].lf = v.spd[k] ** 3;                                       // fan power with the cube of the speed
  });
  v.qFree = qFree;
  // air drawn from the space
  const dgAir = s.el.gen.reduce((a, g) => a + (g.n > 0.3 ? DGE.air * (0.3 + 0.7 * clamp(Math.max(g.p, 0) / DGE.etaGen / DGE.pR, 0, 1.25)) * Math.min(g.n, 1) : 0), 0);
  const blrAir = s.stm.cmb ? Math.max(0, (s.stm.cmb.mGas || 0) - (s.stm.mFuel || 0)) : 0;
  v.mMe = Math.abs(me.rpm) > 5 ? me.mAir : 0; v.mDg = dgAir; v.mBlr = blrAir;
  v.mSup = qAll * rho; v.mDraw = v.mMe + dgAir + blrAir;
  const natural = qAll < 0.5 ? ERV.nat + ERV.natK * Math.sqrt(Math.max(env.tER - env.tAir, 0) / 10) : 0;
  const kC = f.erv_flap || fire.flap ? ERV.kShut : ERV.kCasing;
  const e = v.mSup - v.mDraw;
  v.dp = lag(v.dp, clamp(roomPressure(e, e >= 0 ? kC : Math.min(kC, ERV.kIn)), -400, ERV.dpMax), 3, dt);
  v.mOut = Math.max(e, 0) + natural; v.mIn = Math.max(-e, 0) + natural;
  // heat given off in the space [kW]
  const pEl = s.el.gen.reduce((a, g) => a + (g.n > 0.3 ? Math.max(g.p, 0) : 0), 0);
  const live = s.el.bus.live ? 1 : 0;
  const h = v.heat;
  h.me = Math.max(0, ERV.kMe * (me.tMetal - env.tER));
  v.qPwr = lag(v.qPwr || 0, Math.abs(me.rpm) > 5 ? Math.max(me.power, 0) / 1000 : 0, 1200, dt);
  h.exh = ERV.meRad * v.qPwr;
  h.dg = s.el.gen.reduce((a, g) => a + (g.n > 0.3 ? (DGE.rad / 1000) * (0.5 + 0.5 * clamp(Math.max(g.p, 0) / DGE.etaGen / DGE.pR, 0, 1.25)) : 0), 0);
  h.el = ERV.elec * pEl;
  h.steam = (s.stm.pHdr || 0) > 3 ? ERV.steam : 0;
  h.misc = ERV.misc * live;
  h.fire = (fire.er || 0) * 8000 * ERV.fire;
  v.qHeat = h.me + h.exh + h.dg + h.el + h.steam + h.misc + h.fire;
  // supply air warmed by the fans; air coming in through the casing at the outside temperature
  const fanKw = (m.erf1.on ? 22 * v.spd[0] ** 3 : 0) + (m.erf2.on ? 22 * v.spd[1] ** 3 : 0);
  const steam = !!s.v.stmMain && (s.stm.pHdr || 0) > 3;
  v.qHtr = v.htr && steam && v.mSup > 0.5 ? clamp(v.mSup * ERV.cp * (ERV.tHtr - env.tAir), 0, ERV.qHtr) : 0;
  s.stm.dem.erHtr = v.qHtr * 1000;                                  // taken from the steam system [W]
  v.tSup = env.tAir + (v.mSup > 0.5 ? (fanKw + v.qHtr) / (v.mSup * ERV.cp) : 0);
  const out = v.mSup * ERV.cp * (env.tER - v.tSup) + (v.mIn - natural) * ERV.cp * (env.tER - env.tAir - ERV.casingRise) + natural * ERV.cp * (env.tER - env.tAir) + ERV.ua * (env.tER - env.tAir);
  env.tER = clamp(env.tER + ((v.qHeat - out) / ERV.C) * dt, Math.min(env.tAir, env.tER), 150);
}
