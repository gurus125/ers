// Condition monitoring by vibration: the handheld meter's round over the pumps, fans and motors, the overall
// velocity against the evaluation zones, the spectrum that names the defect (unbalance at 1x, misalignment
// at 2x, looseness in the harmonics, a bearing at its defect frequency), the trend over the running hours,
// defects that grow with the hours and the bearing that fails when nothing is done, and the repairs.
//
//  Published (paraphrased, cited): ISO 10816-3, now ISO 20816-3, evaluates machine vibration by the overall
//  velocity (rms, 10 to 1000 Hz) measured on bearing housings, in four zones - A for new machines, B for
//  unrestricted long-term operation, C for restricted operation until a repair, D with vibration severe
//  enough to cause damage - with boundaries by machine group and support; the boundaries commonly quoted
//  for medium machines (15 to 300 kW) on rigid foundations are 1.4, 2.8 and 4.5 mm/s (large machines on
//  rigid foundations 2.3, 4.5 and 7.1), the standard itself being the reference. The simulator's own: each
//  machine's baseline, the amplitudes a defect adds at its orders, the growth of a defect with the running
//  hours, the bearing's life and its failure, the meter's noise, the round's interval.
import { clamp } from '../core/util.js';
import { MOTORS } from '../core/plant.js';
import { fits } from '../core/ships.js';

export const VM = {
  list: { swp1: 1780, swp2: 1780, ltp1: 1780, ltp2: 1780, lop1: 1780, lop2: 1780, bap1: 1780, bap2: 1780, firep: 3560, jwp1: 3560, erf1: 1180, erf2: 1180, mls1: 1780, mls2: 1780, cph1: 1780, cph2: 1780 },   // the monitored machines and their speeds [rpm]
  zones: [1.4, 2.8, 4.5],                                 // A/B, B/C, C/D for group 2 on rigid foundations [mm/s rms], as commonly quoted
  amp: { unb: 7, mis: 6, bear: 7, loose: 5 },             // the velocity a full defect adds at its orders [mm/s]
  bpfo: 3.52, vanes: 5,                                   // the outer-race defect order of the usual bearing; the impeller's vanes
  grow: { bear: 0.0006, mis: 0.0001, unb: 0.0001, loose: 0.00015 },  // a defect's growth per running hour once it is there [1/h]
  bearAccel: 0.5,                                         // above this severity the bearing damage runs away (twice the rate)
  life: 20000,                                            // the bearing's life [running hours], scattered by the machine
  noise: 0.06,                                            // the meter's scatter
  round: 720,                                             // the round's interval [running hours]
  // the model keeps its own calendar of running hours, `s.vm.hours`, advanced at `s.vm.scale` hours per hour of simulation (1 = real time;
  // an exercise compresses the weeks between rounds into its hour): the defects grow and the bearings age on that calendar
  points: { de: 1.0, nde: 0.8, motor: 0.7 },               // the measuring points' share of the drive end's level
};
export const FAULTS = { swp1: { kind: 'bear', key: 'vib_bear_swp1' }, lop1: { kind: 'mis', key: 'vib_mis_lop1' }, erf1: { kind: 'unb', key: 'vib_unb_erf1' }, bap1: { kind: 'loose', key: 'vib_loose_bap1' } };
/** The monitored machines of a ship. */
export const machinesOn = (s) => Object.keys(VM.list).filter((id) => fits(MOTORS[id], s));
const hash = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 1000; return h / 1000; };
export const baseOf = (id) => 0.9 + 0.9 * hash(id);
export const lifeOf = (id) => VM.life * (0.7 + 0.6 * hash(id + 'L'));

const newMachine = (id) => ({ unb: 0, mis: 0, bear: 0, loose: 0, bh: 2000 + 12000 * hash(id + 'H'), last: -1, v: 0, hist: [], failed: 0, done: 0 });
export function initVibration(s) {
  const m = {};
  for (const id of machinesOn(s)) m[id] = newMachine(id);
  s.vm = { m, sel: 'swp1', point: 'de', hours: 0, scale: 1, roundH: -500, rounds: 0, roundsDone: 0, measured: 0, measuredIds: {}, roundOpen: 0, events: [], spectrum: null };
}
export function upgradeVibration(s) { if (!s.vm) initVibration(s); if (s.ms) for (const id of machinesOn(s)) if (!s.vm.m[id]) s.vm.m[id] = newMachine(id); }

/** The components of a machine's vibration [mm/s rms] at the drive end. */
export function components(s, id) {
  const x = s.vm.m[id], b = baseOf(id), f = s.f, F = FAULTS[id];
  const unb = x.unb + (F && F.kind === 'unb' ? f[F.key] || 0 : 0), mis = x.mis + (F && F.kind === 'mis' ? f[F.key] || 0 : 0), loose = x.loose + (F && F.kind === 'loose' ? f[F.key] || 0 : 0), bear = x.bear + (F && F.kind === 'bear' ? f[F.key] || 0 : 0);
  const c = { '1x': 0.6 * b + VM.amp.unb * unb + 0.6 * VM.amp.loose * loose, '2x': 0.2 * b + VM.amp.mis * mis + 0.5 * VM.amp.loose * loose, '3x': 0.1 * b + 0.5 * VM.amp.loose * loose, bpfo: 0.1 * b + VM.amp.bear * bear, bpfo2: 0.05 * b + 0.5 * VM.amp.bear * bear, vane: 0.4 * b, hf: 0.2 * b + 3 * bear };
  const overall = Math.sqrt(Object.values(c).reduce((a, v) => a + v * v, 0));
  return { c, overall, sev: { unb, mis, loose, bear } };
}
export const zoneOf = (v) => (v < VM.zones[0] ? 'A' : v < VM.zones[1] ? 'B' : v < VM.zones[2] ? 'C' : 'D');
const note = (s, text, kind, log) => { const x = s.vm; x.events.push({ t: s.t, text }); if (x.events.length > 8) x.events.shift(); if (log) log(`VIBRATION ${text}`, kind); };

export function stepVibration(s, dt, log) {
  const x = s.vm; if (!x || !s.mt) return;
  const hours = (dt / 3600) * (x.scale || 1), list = machinesOn(s); x.hours += hours;
  for (const id of list) {
    const m = x.m[id], on = !!(s.m[id] && s.m[id].on);
    // the overhaul resets the bearing and the defects of the machine
    const n = s.mt.hist.filter((r) => r.id === 'm_' + id && r.res === 'done').length;
    if (n > m.done) { m.done = n; m.bh = 0; m.bear = 0; m.unb = 0; m.mis = 0; m.loose = 0; m.failed = 0; m.last = -1; m.v = 0; m.hist = []; const F = FAULTS[id]; if (F && F.kind === 'bear') delete s.f[F.key]; s.m[id].trip = 0; }
    if (!on) continue;
    m.bh += hours;
    // the defects grow with the running hours: the instructor's as set, the bearing by its life
    const F = FAULTS[id];
    if (F && s.f[F.key] > 0) { const k = F.kind, rate = VM.grow[k] * (k === 'bear' && s.f[F.key] > VM.bearAccel ? 2 : 1); s.f[F.key] = clamp(s.f[F.key] + rate * hours, 0, 1); }
    if (m.bh > lifeOf(id)) m.bear = clamp(m.bear + VM.grow.bear * 0.3 * hours * (m.bear > VM.bearAccel ? 2 : 1), 0, 1);
    // a bearing at full severity fails: the motor trips, the stand-by takes over
    const sev = components(s, id).sev;
    if (sev.bear >= 0.999 && !m.failed) { m.failed = 1; s.m[id].trip = 1; note(s, `${MOTORS[id].name}: bearing FAILED - motor tripped, overhaul needed`, 'alarm', log); }
    if (m.failed) s.m[id].trip = 1;
  }
  if (x.measured >= list.length && x.roundOpen) { x.roundOpen = 0; x.rounds++; x.roundH = x.hours; x.measured = 0; note(s, `vibration round complete: ${list.length} machines measured`, 'event', log); }
}

/** The meter on a machine at a point: the reading recorded, the spectrum kept for the page. */
export function measure(s, id, point = 'de') {
  const x = s.vm; if (!x || !x.m[id] || !VM.list[id]) return 'no such machine';
  if (!s.m[id].on) return `${MOTORS[id].name} is not running - nothing to measure`;
  const k = VM.points[point] ?? 1, r = components(s, id), noise = 1 + VM.noise * (Math.sin(s.t * 7.3 + id.length) * 0.7 + Math.sin(s.t * 1.9) * 0.3);
  const v = r.overall * k * noise;
  const m = x.m[id];
  if (!x.roundOpen) { x.roundOpen = 1; x.measured = 0; x.measuredIds = {}; }
  if (!x.measuredIds) x.measuredIds = {};
  if (!x.measuredIds[id]) { x.measuredIds[id] = 1; x.measured++; }
  m.v = v; m.last = s.t; m.hist.push({ t: s.t, h: Math.round(x.hours), v: +v.toFixed(2), z: zoneOf(v) }); if (m.hist.length > 12) m.hist.shift();
  x.sel = id; x.point = point;
  x.spectrum = { id, point, orders: { '1x': r.c['1x'] * k * noise, '2x': r.c['2x'] * k * noise, '3x': r.c['3x'] * k * noise, bpfo: r.c.bpfo * k * noise, bpfo2: r.c.bpfo2 * k * noise, vane: r.c.vane * k * noise, hf: r.c.hf * k * noise }, overall: v };
  return '';
}
/** Readings for the page: the worst zone, the machines in C and D. */
export function worst(s) { const x = s.vm; let out = []; for (const id of machinesOn(s)) { const m = x.m[id]; if (m.last >= 0) out.push({ id, v: m.v, z: zoneOf(m.v) }); } return out; }
export function vibrationAction(s, op, arg) {
  const x = s.vm; if (!x) return 'no model';
  if (op === 'measure') return measure(s, arg.id, arg.point || 'de');
  if (op === 'select') { if (!VM.list[arg] || !x.m[arg]) return 'no such machine'; x.sel = arg; return ''; }
  if (op === 'scale') { x.scale = clamp(+arg || 1, 1, 1000); return ''; }
  return 'no such action';
}
