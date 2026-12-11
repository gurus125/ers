// Bilge system: three bilge wells with their suction valves and strainers (mud boxes), the bilge pump - a
// piston pump of 5 m3/h - to the bilge holding tank, the emergency bilge suction through a main sea water
// pump, and water above the tank top. A piston pump delivers its stroke volume as long as the suction holds:
// the vacuum it needs grows with the flow through the strainers; above the vacuum it can hold, the pump
// cavitates and delivers less; an open suction to a well that has run dry lets air in and the pump loses
// its suction for all wells. The fill rate of each well, taken while it is not pumped, shows a leak.
// All figures are the simulator's own, of the usual size for an engine room of this ship.
import { clamp, lag } from '../core/util.js';

export const BLG = {
  wells: [['wFwd', 'blgFwd', 'forward'], ['wAftP', 'blgAftP', 'aft port'], ['wAftS', 'blgAftS', 'aft starboard']],
  cap: 2.5,                  // a well up to the tank top [m3]
  dry: 0.05,                 // below this the suction draws air [m3]
  reprime: 0.05,             // water needed above that before the suction lifts water again [m3]
  q: 5,                      // stroke volume of the bilge pump [m3/h]
  hStat: 0.15,               // suction lift [bar]
  r0: 0.01, rClog: 10,       // loss of a clean suction line with its strainer [bar per (m3/h)^2]; rise with clogging (x1+10·clog)
  vacMax: 0.8,               // vacuum the pump holds before it cavitates [bar]
  vacAir: 0.05,              // vacuum with air in the suction
  airWater: 0.1,             // share of water still lifted while air comes in
  clogRate: 0.15 / 1000,     // strainer clogging per hour of pumping
  leak: 0.03,                // drain into each well in normal service [m3/h]
  gland: 0.6,                // No.1 main sea water pump gland leaking heavily while the pump runs [m3/h], a tenth at rest
  hold: 25,                  // bilge holding tank [m3]
  emerg: 250,                // emergency bilge suction through a main sea water pump [m3/h]
};
/** Loss coefficient of the suction from a well [bar per (m3/h)^2]. */
export const lineR = (clog) => BLG.r0 * (1 + BLG.rClog * clamp(clog, 0, 1));
/** Delivery of the piston pump [m3/h] and its suction vacuum [bar] for the open suctions: list of loss coefficients of
 *  wells with water, and the number of open wells that have run dry. */
export function pumpSuction(rs, dryOpen) {
  if (!rs.length && !dryOpen) return { q: 0, vac: BLG.vacMax + 0.05, share: [] };
  if (dryOpen) {
    const q = rs.length ? BLG.q * BLG.airWater : 0, g = rs.map((r) => 1 / Math.sqrt(r)), sg = g.reduce((a, x) => a + x, 0);
    return { q, vac: BLG.vacAir, share: g.map((x) => x / sg), air: 1 };
  }
  const g = rs.map((r) => 1 / Math.sqrt(r)), sg = g.reduce((a, x) => a + x, 0), rEq = 1 / (sg * sg);   // parallel lines: same vacuum
  let q = BLG.q, vac = BLG.hStat + rEq * q * q;
  if (vac > BLG.vacMax) { q = Math.sqrt((BLG.vacMax - BLG.hStat) / rEq); vac = BLG.vacMax; }
  return { q, vac, share: g.map((x) => x / sg), cav: q < BLG.q - 1e-9 ? 1 : 0 };
}

export function initBilge(s) {
  Object.assign(s.blg, { str: [0.05, 0.05, 0.05], q: 0, vac: 0, air: 0, cav: 0, rate: [BLG.leak, BLG.leak, BLG.leak], prev: [s.blg.wFwd, s.blg.wAftP, s.blg.wAftS] });
}
export function upgradeBilge(s) { if (s.blg && !s.blg.str) initBilge(s); }
export function cleanStrainer(s, k) { s.blg.str[k] = 0; }

export function stepBilge(s, dt) {
  const b = s.blg, f = s.f, m = s.m, v = s.v;
  // what runs into the wells
  b.wFwd += (BLG.leak / 3600) * dt; b.wAftP += (BLG.leak / 3600) * dt;
  b.wAftS += ((BLG.leak + (f.bilge_flood || 0) * 25 + (f.blg_gland ? BLG.gland * (m.swp1.on ? 1 : 0.1) : 0)) / 3600) * dt;
  // the bilge pump
  b.qIn = 0; b.q = 0; b.air = 0; b.cav = 0;
  if (m.blgp.on) {
    const open = BLG.wells.map(([k, vk], i) => ({ k, i, open: !!v[vk] && !(i === 0 && f.blg_valve) }));
    // a well that has run dry keeps drawing air until the water is back a little above the suction
    const dw = b.dw || (b.dw = [0, 0, 0]);
    for (const w of open) dw[w.i] = b[w.k] <= BLG.dry ? 1 : b[w.k] > BLG.dry + BLG.reprime ? 0 : dw[w.i];
    const wet = open.filter((w) => w.open && !dw[w.i]), dry = open.filter((w) => w.open && dw[w.i]).length;
    const r = pumpSuction(wet.map((w) => lineR(Math.max(b.str[w.i], f['blg_str' + (w.i + 1)] || 0))), dry);
    b.vac = r.vac; b.air = r.air || 0; b.cav = r.cav || 0;
    const room = Math.max(BLG.hold - b.hold, 0);
    let q = Math.min(r.q, (room * 3600) / dt);
    wet.forEach((w, j) => { const d = Math.min((q * r.share[j] * dt) / 3600, b[w.k]); b[w.k] -= d; b.hold += d; b.toHold = (b.toHold || 0) + d; b.qIn += (d / dt) * 3600; b.str[w.i] = Math.min(1, b.str[w.i] + (BLG.clogRate / 3600) * dt * (q * r.share[j] / BLG.q)); });
    b.q = b.qIn;
    m.blgp.lf = wet.length && !b.air ? 1 : 0.3;
  } else b.vac = 0;
  // emergency bilge suction through a main sea water pump: direct overboard
  if (v.blgEmerg && (m.swp1.on || m.swp2.on) && b.wAftS > BLG.dry) { const d = Math.min((BLG.emerg / 3600) * dt, b.wAftS); b.wAftS -= d; b.ovbEmerg = (b.ovbEmerg || 0) + d; }
  // water above the tank top
  if (b.wAftS > BLG.cap) { b.flood += b.wAftS - BLG.cap; b.wAftS = BLG.cap; }
  if (b.flood > 0 && b.wAftS < BLG.cap - 0.1) { const d = Math.min(b.flood, BLG.cap - 0.1 - b.wAftS); b.flood -= d; b.wAftS += d; }
  for (const [k] of BLG.wells) b[k] = clamp(b[k], 0, BLG.cap);
  b.hold = Math.min(b.hold, BLG.hold);
  // fill rate of each well while it is not pumped [m3/h]
  BLG.wells.forEach(([k], i) => {
    const d = b[k] - b.prev[i]; b.prev[i] = b[k];
    if (d >= 0 && d < 0.002 && b.flood === 0) b.rate[i] = lag(b.rate[i], (d / dt) * 3600, 1800, dt);   // larger steps are levels set by hand
  });
}
