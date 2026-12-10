// Boiler water level and feed system.
//  Level in the drum, from the volume below the surface:
//    V = M_w / rho_f(T)  +  m_b / rho_g(p)
//  M_w  mass of water, rho_f density of saturated water: a boiler filled cold shows a level
//       that rises by about a tenth of the water volume while steam is raised;
//  m_b  mass of the steam bubbles on their way to the surface,
//         d m_b / dt = g - m_b / tau
//       g is the steam formed below the surface: on the heating surfaces, by flashing of
//       the water when the pressure falls, less what the colder feed water condenses.
//       A sudden steam demand makes more and larger bubbles: the level swells although
//       water is being lost. Cold feed and a burner stop let them collapse: it shrinks.
//  Feed: centrifugal pump  p = p0 (1 - (q/qmax)^2)  against the drum pressure through the
//  feed regulating valve  q = Kv u sqrt(p - p_drum); net positive suction head from the
//  hotwell level and the vapour pressure of the feed water at the hotwell temperature.
// Sizes and settings are the simulator's own, of the usual order for a small auxiliary boiler.
import { clamp, lag, sat01 } from '../core/util.js';
import { pSat } from '../core/props.js';

export const FW = {
  rhoRef: 897.5,        // kg/m3  water at the working temperature (170 degC): the level scale is laid out for it
  m0: 3000, mSpan: 20,  // kg of water at 0 % of the level range at working temperature; kg per %
  mFill: 4100,          // kg in the boiler laid up cold: lower part of the glass
  tauB: 1.2,            // s    time a bubble takes to the surface
  wFlash: 0.5,          // flashing happens all through the water: half the way on average
  sigma: 0.5,           // share of the feed heating that is done by condensing bubbles at once
  tauTx: 2,             // s    level transmitter
  txDrift: 40,          // %    error of the transmitter with its reference leg empty
  llTrip: 15,           // %    independent low-low level switch
  p0: 12, qMax: 4.0,    // bar, kg/s  feed pump: shut-off pressure, flow at no pressure
  kv: 0.673, qNom: 1.3, // kg/s per sqrt(bar) of the open valve; flow with the valve open at working pressure
  wear: 0.5,            // loss of shut-off pressure of a worn pump
  pLow: 8.0,            // bar  feed pressure low: alarm and stand-by start
  zHw: 1.8, zLvl: 0.6,  // m    hotwell bottom above the pump suction; depth of water in the full hotwell
  hSuc: 0.3,            // m    loss in the suction pipe at qNom
  npshr0: 2.5, npshrQ: 2.0, // m  required by the pump: at no flow, added at qNom
  kp: 0.08, ti: 240,    // level controller: valve travel per % of level, integral time [s]
  tauFf: 600,           // s    wash-out of the steam flow signal of the two-element control
  mHw: 3000,            // kg   hotwell full
  tCond: 96, tDump: 90, // degC condensate from the consumers, from the dump condenser
  hwUA: 80,             // W/K  heat loss of the hotwell
  tBoil: 99.5, hwTH: 95,
  trap: 0.05,           // kg/s live steam through leaking traps (severity 1)
  ggFill: 1.5, ggCreep: 0.04, // %/s  glass filling with the steam cock shut; creeping up with the water cock shut
};

/** Density of saturated water [kg/m3] at T [degC]: parabola through the steam table values at 30, 100 and 170 degC. */
export const rhoF = (T) => 1004.46 - 0.2198 * T - 0.002408 * T * T;
/** Density of saturated steam [kg/m3] at p [bar abs], T [degC]: ideal gas with a compressibility fitted at 1 and 8 bar. */
export const rhoG = (p, T) => (p * 1e5) / (461.5 * (T + 273.15) * (0.991 - 0.0065 * p));

/** Level [%] from the water mass [kg], the bubble mass [kg], the temperature and the pressure [bar gauge]. */
export function drumLevel(mw, mb, T, p) {
  return ((mw * FW.rhoRef) / rhoF(T) + (mb * FW.rhoRef) / rhoG(p + 1.013, Math.max(T, 100)) - FW.m0) / FW.mSpan;
}
/** Water mass [kg] that shows the level lvl [%] at T, without bubbles. */
export const massAtLevel = (lvl, T) => ((FW.m0 + FW.mSpan * lvl) * rhoF(T)) / FW.rhoRef;

/** Feed flow [kg/s]: pump curve p0, qm against the drum pressure p through a valve of conductance kv. */
export function feedFlow(p0, qm, kv, p) {
  if (kv <= 0 || qm <= 0 || p0 <= p) return 0;
  return kv * Math.sqrt((p0 - p) / (1 + (kv * kv * p0) / (qm * qm)));
}
/** Net positive suction head available [m] with the hotwell at t [degC], level 0…1 and the flow q [kg/s]. */
export function npshAvail(t, level, q) {
  return ((1.013 - pSat(t)) * 1e5) / (rhoF(t) * 9.81) + FW.zHw + FW.zLvl * level - FW.hSuc * (q / FW.qNom) ** 2;
}
/** Net positive suction head required [m] by one pump at the flow q [kg/s]. */
export const npshReq = (q) => FW.npshr0 + FW.npshrQ * (q / FW.qNom) ** 2;

export const newFeed = () => ({
  lvl: 35, mb: 0, lc2: 1, msSlow: 0, pFw: 0, fv: 0, cav: 1, npsha: 8, npshr: 2.5, dTdt: 0, cDrum: 2e7,
  gg: { s: 1, w: 1, d: 0, lvl: 35, blow: '', seen: 0 },
});

/** States saved before 1.32.0: the same level as before with the new scale. */
export function upgradeFeed(s) {
  const st = s.stm;
  if (st.gg) return;
  const lv = st.level;
  Object.assign(st, newFeed());
  st.mw = clamp(massAtLevel(lv, st.t), 0, 5600);
  st.lvl = lv; st.gg.lvl = lv; st.msSlow = (st.steam || 0) / 3600;
  if (st.hw.vap === undefined) st.hw.vap = 0;
}

/**
 * The running feed pumps as one: shut-off pressure and flow at no pressure. A worn pump beside a
 * sound one is held shut by its non-return valve.
 */
export function feedPumps(s) {
  const m = s.m, f = s.f;
  const p1 = m.bfw1.on ? FW.p0 * (1 - FW.wear * (f.bfw1_worn || 0)) : 0, p2 = m.bfw2.on ? FW.p0 : 0;
  const p0 = Math.max(p1, p2);
  const n = (p1 > 0.9 * p0 && p1 > 0 ? 1 : 0) + (p2 > 0.9 * p0 && p2 > 0 ? 1 : 0);
  return { n, p0, qm: n * FW.qMax };
}

/**
 * Gauge glass with steam cock, water cock and drain cock.
 *  both cocks open: the glass shows the level in the drum;
 *  steam side shut or choked: steam in the glass condenses, the glass fills to the top;
 *  water side shut or choked: the level stands still and creeps up with the condensate;
 *  drain open: the glass is empty; what blows out of the drain shows which passage is clear.
 */
export function stepGlass(st, f, dt) {
  const g = st.gg, hot = st.p > 0.3;
  const sOk = g.s && !f.gg_steam_blocked, wOk = g.w && !f.gg_water_blocked;
  if (g.d) {
    g.blow = !hot ? '' : sOk && wOk ? 'steam and water' : sOk ? 'steam' : wOk ? 'water' : 'nothing';
    g.lvl = lag(g.lvl, 0, 0.5, dt);
    // blowing through one passage at a time proves it: remembered for the record of the test
    if (hot && g.s && !g.w) g.seen |= sOk ? 1 : 4;
    if (hot && g.w && !g.s) g.seen |= wOk ? 2 : 8;
  } else {
    g.blow = '';
    if (sOk && wOk) g.lvl = lag(g.lvl, clamp(st.lvl, 0, 100), 1.5, dt);
    else if (wOk) g.lvl = Math.min(100, g.lvl + (hot ? FW.ggFill : 0) * dt + (hot ? 0 : (clamp(st.lvl, 0, 100) - g.lvl) * dt / 20));
    else if (sOk) g.lvl = Math.min(100, g.lvl + (hot ? FW.ggCreep : 0) * dt);
  }
}
