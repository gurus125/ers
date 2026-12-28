// Fixed hydrocarbon gas detection of the ballast tanks and void spaces beside the cargo tanks: a sampling
// system that draws from each space in turn, analyses the sample for flammable vapour and alarms.
//
//  Published (IMO resolution MSC.292(87), FSS Code chapter 16, and SOLAS II-2/4.5.7.3; paraphrased, paragraph
//  numbers of chapter 16): oil tankers of 20 000 dwt and more built from 2012 carry it unless those spaces are
//  kept inerted; a central unit for measurement and analysis with sampling pipes in all ballast tanks and void
//  spaces of the double hull and double bottom beside the cargo tanks, the fore peak included (2.1.2); no
//  common sampling lines (2.2.1.1); at least two sampling points per space, one in the upper part not lower
//  than 1 m from the tank top and one in the lower part at least 0.5 m above the bottom with means to close it
//  when clogged, one location per tank allowed below 50 000 dwt, the upper point not needed in double-bottom
//  tanks and voids (2.2.1.3-5); means against clogging when the tanks were ballasted: flushing with compressed
//  air after the change from ballast to loaded, and an alarm for a clogged line (2.2.1.6); the analysing unit
//  in a safe space, with flame arresters, a manual isolating valve per line at the bulkhead, and in a gas-tight
//  cabinet with its own sampling point that shuts the unit down above 30 % of the lower flammable limit inside
//  (2.2.2.1); each line sampled in turn at intervals not exceeding 30 minutes (2.2.3.1); portable instruments
//  when the system is out of order or for calibration, with procedures to go on monitoring and record (2.2.3.2);
//  audible and visual alarms in the cargo control room, on the bridge and at the unit at a pre-set value not
//  above 30 % of the lower flammable limit (2.2.3.3); readily tested and calibrated (2.2.3.4).
//
//  The simulator's own design: this ship of 50 000 dwt samples one point per space (the wing ballast tanks with
//  their double-bottom part, the fore peak, the two cofferdams, the cabinet): 75 s per line, a cycle of ten
//  minutes; vapour that leaks through a cracked bulkhead from a cargo tank raises the space's concentration by
//  up to 2 % of the lower flammable limit a minute at full severity, the tank's vent exchanging its air in about
//  six hours; a line of a tank pressed up full in LOADED mode fills with water and clogs in an hour unless the
//  unit stands in BALLAST mode (that point closed) and the lines are flushed with air when the mode goes back;
//  a sensor drifting low is found by the calibration; a portable reading takes three minutes.
import { clamp, sat01 } from '../core/util.js';
import { TANK } from './ballast.js';

export const GD = {
  points: [
    { id: 'w1p', name: 'No.1 WBT (P)', tank: 'w1p', cot: ['1p', '2p'], leak: 'gd_leak_w1p', clog: 'gd_clog_w1p' },
    { id: 'w1s', name: 'No.1 WBT (S)', tank: 'w1s', cot: ['1s', '2s'], leak: 'gd_leak_w1s' },
    { id: 'w2p', name: 'No.2 WBT (P)', tank: 'w2p', cot: ['2p', '3p'], leak: 'gd_leak_w2p', clog: 'gd_clog_w2p' },
    { id: 'w2s', name: 'No.2 WBT (S)', tank: 'w2s', cot: ['2s', '3s'], leak: 'gd_leak_w2s' },
    { id: 'fpt', name: 'FORE PEAK', tank: 'fpt', cot: ['1p', '1s'], leak: 'gd_leak_fpt' },
    { id: 'vf', name: 'FWD COFFERDAM', vol: 300, cot: ['1p', '1s'] },
    { id: 'va', name: 'AFT COFFERDAM', vol: 300, cot: ['3p', '3s'] },
    { id: 'cab', name: 'ANALYSER CABINET', vol: 2, cab: 1 },
  ],
  purge: 15, sample: 60, setMax: 30, setDef: 30, clear: 5,
  leak: 1 / 30, vent: 1 / (6 * 3600), cabTrip: 30,
  clogT: 3600, flushT: 30, flushAir: 5.5, portableT: 180, offAlarm: 1800,
  drift: 0.5,
};
export const POINT = Object.fromEntries(GD.points.map((p) => [p.id, p]));

export function initGasDet(s) {
  s.gd = {
    on: 1, mode: 'loaded', cur: 0, t: 0, cycles: 0, cycleT: 0, lastCycle: 0, set: GD.setDef, shutdown: 0, offT: 0, flushing: 0, flushT: 0, flushed: 0, lastFlush: -1,
    lel: Object.fromEntries(GD.points.map((p) => [p.id, 0])),
    clog: Object.fromEntries(GD.points.map((p) => [p.id, 0])),
    rd: Object.fromEntries(GD.points.map((p) => [p.id, { lel: 0, at: -1, st: 'none' }])),
    portable: { id: '', t: 0, res: 0, n: 0 },
    deckVent: '',
  };
}
export function upgradeGasDet(s) { if (!s.gd) initGasDet(s); if (s.gd.portable.res === null) s.gd.portable.res = 0; }

/** Ullage volume of a monitored space [m3]. */
const ullage = (s, p) => (p.tank ? Math.max(TANK[p.tank].cap - (s.bal ? s.bal.t[p.tank] : 0), 20) : p.vol);
/** A tank pressed up full: its sampling point under water. */
const pressedUp = (s, p) => !!(p.tank && s.bal && s.bal.t[p.tank] >= TANK[p.tank].cap - 0.01);

export function stepGasDet(s, dt, log) {
  const g = s.gd, f = s.f, cal = f.gd_drift ? GD.drift : 1;
  // ---- the vapour in the spaces: a leak from a cargo tank beside it, the vent exchanging the air ----
  for (const p of GD.points) {
    let leak = 0;
    if (p.cab) leak = (f.gd_cab || 0) * GD.leak * 4;
    else { const sev = (p.leak && f[p.leak]) || 0; const cargo = s.chy ? p.cot.some((c) => (s.chy.v[c] || 0) > 200) : 1; leak = cargo ? sev * GD.leak : 0; }
    const vent = GD.vent * (g.deckVent === p.id ? 18 : 1) * (p.cab ? (g.shutdown ? 360 : 20) : 1);   // the cabinet opened for the repair clears in minutes
    const scale = p.tank ? Math.min(TANK[p.tank].cap / ullage(s, p), 6) : 1;                     // a small ullage fills faster
    g.lel[p.id] = clamp(g.lel[p.id] + (leak * scale - vent * g.lel[p.id]) * dt, 0, 100);
    // a line under water in LOADED mode fills and clogs; the instructor's clog stays until the line is cleaned
    const under = pressedUp(s, p) && g.mode === 'loaded' && !p.cab;
    g.clog[p.id] = p.clog && f[p.clog] ? 1 : clamp(g.clog[p.id] + (under ? dt / GD.clogT : 0), 0, 1);
  }
  // ---- the unit: power, shutdown on gas in its cabinet, the sampling cycle ----
  const power = s.el.esb.live && !f.gd_unit;
  if (g.lel.cab >= GD.cabTrip && !g.shutdown) { g.shutdown = 1; log('GAS DETECTION: vapour in the analyser cabinet above 30 % LEL - unit shut down automatically', 'alarm'); }
  const running = g.on && power && !g.shutdown && !g.flushing;
  g.offT = !g.on || !power || g.shutdown ? g.offT + dt : 0;
  if (g.flushing) {
    if (!(s.air.pCtl > GD.flushAir)) { g.flushing = 0; log('GAS DETECTION: line flushing stopped - no compressed air', 'warn'); }
    else { g.flushT += dt; const k = Math.floor(g.flushT / GD.flushT); if (k >= GD.points.length) { g.flushing = 0; g.flushed = 1; g.lastFlush = s.t; for (const p of GD.points) if (!(p.clog && f[p.clog])) g.clog[p.id] = 0; log('GAS DETECTION: all sampling lines flushed with air', 'info'); } }
  }
  if (running) {
    const p = GD.points[g.cur];
    const closed = pressedUp(s, p) && g.mode === 'ballast';                                        // that point is shut while the tank is full
    g.t += dt;
    if (closed) { g.rd[p.id] = { lel: 0, at: s.t, st: 'closed' }; g.t = 0; g.cur = (g.cur + 1) % GD.points.length; }
    else if (g.t >= GD.purge + GD.sample) {
      g.rd[p.id] = g.clog[p.id] > 0.5 ? { lel: 0, at: s.t, st: 'lowflow' } : { lel: +(g.lel[p.id] * cal).toFixed(1), at: s.t, st: 'ok' };
      g.t = 0; g.cur = (g.cur + 1) % GD.points.length;
      if (g.cur === 0) { g.cycles++; g.cycleT = s.t - g.lastCycle; g.lastCycle = s.t; }
    }
  } else g.t = 0;
  // ---- a reading with the portable instrument: three minutes to walk there and back ----
  if (g.portable.id) { g.portable.t += dt; if (g.portable.t >= GD.portableT) { const id = g.portable.id; g.portable = { id: '', t: 0, res: { id, lel: +(g.lel[id]).toFixed(1), at: s.t }, n: g.portable.n + 1 }; log(`GAS DETECTION: portable instrument reading ${POINT[id].name}: ${g.portable.res.lel} % LEL`, 'info'); } }
}

/** Operator actions on the unit; '' when done, else why not. */
export function gasDetAction(s, op, arg) {
  const g = s.gd;
  if (op === 'on') { if (g.shutdown && s.f.gd_cab) return 'the cabinet still holds vapour: find and seal the leak first'; if (g.lel.cab >= GD.cabTrip) return 'the cabinet still holds vapour'; g.shutdown = 0; g.on = 1; return ''; }
  if (op === 'off') { g.on = 0; return ''; }
  if (op === 'mode') { g.mode = arg === 'ballast' ? 'ballast' : 'loaded'; return ''; }
  if (op === 'set') { g.set = clamp(Math.round(arg), 5, GD.setMax); return ''; }
  if (op === 'flush') { if (!(s.air.pCtl > GD.flushAir)) return 'no compressed air for the flushing'; if (g.flushing) return 'flushing already running'; g.flushing = 1; g.flushT = 0; return ''; }
  if (op === 'portable') { if (!POINT[arg] || POINT[arg].cab) return 'no such space'; if (g.portable.id) return 'the instrument is out already'; g.portable.id = arg; g.portable.t = 0; return ''; }
  if (op === 'deckvent') { if (!POINT[arg] || !POINT[arg].tank) return 'no such tank'; g.deckVent = g.deckVent === arg ? '' : arg; return ''; }
  return 'unknown action';
}
/** Highest valid reading [% LEL] and the space it belongs to. */
export function gasDetMax(s) { let m = 0, id = ''; for (const p of GD.points) { const r = s.gd.rd[p.id]; if (r.st === 'ok' && r.lel > m) { m = r.lel; id = p.id; } } return { lel: m, id }; }
