// Fixed deck foam system of the tanker and a fire on the cargo deck.
//
// The foam concentrate (3 % AFFF, 2.5 m3 in its tank) is pumped by the foam pump into the deck main at the
// proportioner, where it is mixed into the water from the fire pumps in the set ratio as long as the pump
// stands above the pressure of the main; the solution reaches the two monitors (midships over the manifold,
// forecastle) and the hydrants of the deck with their applicators. Monitor and hydrant flows come from the
// fire main network (firemain.js). The rule usually quoted from the Fire Safety Systems Code: foam solution
// for the greatest of 0.6 l/min per m2 of cargo deck, 6 l/min per m2 of the largest tank and 3 l/min per m2
// under the largest monitor, here 200 m3/h, concentrate for 20 minutes of it; each monitor at least half.
// Fire on deck: a spill at the manifold of the area set by the instructor, growing a little, detected by the
// flame detector at the manifold; it is put out when the foam solution reaching it covers it at 6.5 l/min per
// m2 for a minute and a half (twice that with degraded concentrate, no extinction with the foam too lean),
// and the foam blanket keeps it out while it lasts; the spill stays hot for a quarter of an hour and
// re-ignites when the blanket has gone. The cargo emergency shut-down stops the cargo pumps.
// Sizes and rates are typical of a tanker of this size; the rest is the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';

export const FOAM = {
  tank: 2.5, ratio: 0.03, qSol: 200, minutes: 20,     // concentrate tank [m3], mixing ratio, solution rate the deck needs [m3/h], endurance
  pump: { p0: 12, q0: 12, kW: 11 },                   // foam pump: shut-off pressure [bar], flow at no pressure [m3/h]
  pMargin: 1.5,                                       // bar the pump needs above the deck main to inject
  mon: { q: 102, h: 70, spread: 150 },                // a monitor: [m3/h] at [m]; its stream spreads over at least [m2]
  app: { cover: 60 },                                 // a hose with an applicator covers [m2]
  rate: 6.5, hold: 90, blanket: 600, hot: 900,        // extinction [l/min per m2] held for [s]; blanket lasts [s]; the spill stays hot [s]
  grow: 0.0003, areaMax: 120,                         // growth of the spill fire [1/s]; largest fire [m2]
  flush: 120,                                         // fresh water through the foam line after use [s]
};
export const FOAM_MOTORS = ['foamp'];

export function newFoamState() {
  return { lvl: 1, qCon: 0, qSol: 0, ratio: 0, pPump: 0, inj: 0, cover: 0, need: 0, held: 0, flush: 0, flushed: 1, foamT: 0, used: 0, test: 0,
    fire: { area: 0, q: 0, det: 0, out: 0, blanket: 0, hot: 0, t: 0, re: 0, done: 0 }, esd: 0 };
}
export function initFoam(s) {
  s.foam = newFoamState();
  for (const id of FOAM_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  for (const id of ['foamProp', 'foamMonM', 'foamMonF', 'foamTest']) if (s.v[id] === undefined) s.v[id] = 0;
  if (s.cargo && s.cargo.esd === undefined) s.cargo.esd = 0;
}
export function upgradeFoam(s) {
  if (!s.foam) { initFoam(s); return; }
  const n = newFoamState(), x = s.foam;
  for (const k of Object.keys(n)) if (x[k] === undefined) x[k] = n[k];
  for (const k of Object.keys(n.fire)) if (x.fire[k] === undefined) x.fire[k] = n.fire[k];
  for (const id of FOAM_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  for (const id of ['foamProp', 'foamMonM', 'foamMonF', 'foamTest']) if (s.v[id] === undefined) s.v[id] = 0;
  if (s.cargo && s.cargo.esd === undefined) s.cargo.esd = 0;
}
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

export function stepFoam(s, dt, log = () => {}) {
  const x = s.foam, fm = s.fm, m = s.m, v = s.v, f = s.f, F = FOAM, fire = x.fire;
  // ---- the fire on deck ----
  const sev = f.fire_deck || 0;
  if (sev > 0 && fire.area === 0 && !fire.out && !fire.done) { fire.area = sev * F.areaMax; fire.t = 0; fire.hot = 0; fire.re = 0; }
  if (!sev) { fire.done = 0; if (fire.area > 0 && !fire.out) { fire.area = 0; fire.q = 0; } }   // taken away by the instructor
  if (fire.area > 0 && !fire.out) { fire.area = Math.min(fire.area * (1 + F.grow * dt), F.areaMax); fire.t += dt; }
  fire.det = fire.area > 0 && !fire.out && fire.t > 10 ? 1 : 0;
  // ---- foam pump and proportioner ----
  const pDeck = fm ? Math.max((fm.hA - 17.5) * 0.1006, 0) : 0;                              // bar at the proportioner, on the deck main
  const pumpOn = m.foamp.on && x.lvl > 0.02;
  const qPumpMax = pumpOn ? F.pump.q0 * (1 - 0.3 * (f.foam_pump || 0)) : 0;
  x.pPump = snap(lag(x.pPump, pumpOn ? F.pump.p0 * (1 - 0.3 * (f.foam_pump || 0)) : 0, 2, dt), 1e-4);
  const inService = pumpOn && v.foamProp > 0 && x.pPump > pDeck + F.pMargin;
  // what the deck takes in solution: monitors and hoses on the deck sections
  const qMon = fm ? (fm.qMonM || 0) + (fm.qMonF || 0) : 0;
  const qHose = fm ? fm.st.slice(2).reduce((a, st) => a + st.q, 0) : 0;
  const qSol = v.foamTest ? Math.min(30, qPumpMax * 10) : inService ? qMon + qHose : 0;         // the test line proportions a small flow back to the tank
  const ratioSet = F.ratio * (f.foam_prop ? 0.33 : 1) * (1 + 0.2 * (f.foam_prop_hi || 0));
  const qCon = inService || v.foamTest ? Math.min(ratioSet * qSol, qPumpMax) : 0;
  x.qSol = snap(qSol, 1e-3); x.qCon = snap(qCon, 1e-4); x.ratio = qSol > 1 ? qCon / qSol : 0; x.inj = inService ? 1 : 0;
  if (!v.foamTest) { x.lvl = clamp(x.lvl - (qCon / F.tank / 3600) * dt - (f.foam_tank || 0) * 2e-5 * dt, 0, 1); x.used += (qCon / 3600) * dt; }
  if (qCon > 0 && !v.foamTest) { x.foamT += dt; x.flushed = 0; }
  // ---- foam on the fire: the midships monitor and the applicators cover the manifold ----
  const qOnFire = x.inj ? (fm.qMonM || 0) + (fm.st[4] ? fm.st[4].q : 0) : 0;               // m3/h of solution over the manifold: the midships monitor and the hoses there
  const cover = fire.area > 0 ? (qOnFire * 1000) / 60 / Math.max(fire.area, F.mon.spread) : 0;   // l/min per m2: the stream spreads over more than a small fire
  const need = x.ratio < 0.02 ? Infinity : F.rate * (f.foam_conc ? 2 : 1) * (x.ratio < 0.025 ? 1.6 : 1);   // foam too lean puts nothing out
  x.cover = snap(cover, 1e-3); x.need = Number.isFinite(need) ? need : 0;
  if (fire.area > 0 && !fire.out) {
    x.held = cover >= need ? x.held + dt : 0;
    if (x.held >= F.hold) { fire.out = 1; fire.blanket = F.blanket; fire.hot = F.hot; x.held = 0; log('EVENT  Deck fire: put out by the foam', 'event'); }
  } else x.held = 0;
  if (fire.out) {
    fire.blanket = Math.max(fire.blanket - dt + (cover >= need ? dt : 0), 0); fire.hot = Math.max(fire.hot - dt, 0);
    if (fire.blanket === 0 && fire.hot > 0 && sev > 0) { fire.out = 0; fire.re = 1; fire.t = 20; log('EVENT  Deck fire: re-ignited, the foam blanket gone', 'alarm'); }
    if (fire.hot === 0) { fire.area = 0; fire.out = 0; fire.blanket = 0; fire.done = sev ? 1 : 0; }   // cold: the spill is finished (no new fire until the malfunction is taken away and set again)
  }
  fire.q = snap(fire.area > 0 && !fire.out ? fire.area * 1.5e3 : 0, 1);                       // kW, 1.5 MW per m2 of a pool fire
  // ---- flushing the foam line with water ----
  if (x.flush > 0) { x.flush = Math.max(x.flush - dt, 0); if (x.flush === 0) { x.flushed = 1; log('EVENT  Deck foam system: foam line flushed', 'event'); } }
  // ---- cargo emergency shut-down ----
  if (s.cargo) s.cargo.esd = x.esd;
  // ---- motor load ----
  m.foamp.lf = m.foamp.on ? 0.4 + 0.6 * clamp(qCon / F.pump.q0, 0, 1) : 0;
}
