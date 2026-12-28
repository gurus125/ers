// Main operating panel of the electronically controlled main engine: the engine adjustments an operator makes on
// the control system, the online cylinder pressure measurement and the auto-tuning.
//
// Published (project guide of the engine maker): the engine control system controls injection and exhaust valve
// timing from the measured crankshaft position; the operator's interface to it is the operating panel; the engine
// has running modes chosen by the operator or automatically, the basic one the fuel economy mode that complies with
// the NOx limit; the engine management PC runs the PMI auto-tuning, which measures the cylinder pressures with
// online sensors on each cylinder cover, compares them with a reference and lets the control system adjust the
// injection and valve timing to reduce the deviation, so that the engine runs at the wanted maximum pressure.
// Modelled: per cylinder an injection timing offset (earlier: a larger share of the heat at constant volume, the
// firing pressure up to its limit and the efficiency up; later: the opposite and a hotter exhaust), a fuel index
// offset and an exhaust valve closing offset (the compression pressure); the firing pressure limit set down for the
// emission mode, which also retards the injection of all cylinders; a measurement of all cylinders that takes a
// minute and reads the sensors with their noise and their faults; the auto-tuning, which every five minutes at steady
// load above 50 % moves the timing of each cylinder by half a degree towards the mean firing pressure - trusting its
// sensors, as the real system does. The gains and limits are the simulator's own.
import { clamp } from '../core/util.js';

export const MOP = {
  z: 6, timMax: 3, idxMax: 5, evMax: 3,              // cylinders; offsets: timing [deg], index [%], exhaust valve closing [deg]
  kTim: 0.08, kEv: 0.025,                            // share of constant-volume heat per degree; compression pressure per degree
  pmaxOffMin: -15, measure: 60, noise: 0.6,          // firing pressure limit offset [bar]; measurement [s]; sensor noise [bar]
  devAl: 8, pmaxHi: 5, loadMin: 40,                  // deviation alarm [bar from the mean]; high alarm above the limit [bar]; load for the alarms [%]
  tune: { every: 300, band: 1.5, step: 0.5, load: 50 },
  modes: { economy: { tim: 0, lim: 0 }, emission: { tim: -1.2, lim: -8 } },
  sensorFault: { cyl: 1, bar: 12 },                  // pmi_sens: the sensor of this cylinder reads this much high
};
const zeros = () => MOP.z === 6 ? [0, 0, 0, 0, 0, 0] : Array.from({ length: MOP.z }, () => 0);

export function newMop() {
  return { tim: zeros(), idx: zeros(), ev: zeros(), pmaxOff: 0, mode: 'economy', auto: 0, tuneT: 0, tunes: 0, lastTune: '',
    pmi: { req: 0, t: 0, done: 0, at: -1, load: 0, pmax: zeros(), pcomp: zeros(), texh: zeros(), mean: 0, meanC: 0, dev: zeros(), prop: zeros() } };
}
export function initMop(s) { s.mop = newMop(); }
export function upgradeMop(s) {
  if (!s.mop) { initMop(s); return; }
  const n = newMop(), m = s.mop;
  for (const k of Object.keys(n)) if (m[k] === undefined) m[k] = n[k];
  for (const k of Object.keys(n.pmi)) if (m.pmi[k] === undefined) m.pmi[k] = n.pmi[k];
}
/** What the online sensor of cylinder i adds to the true firing pressure [bar] (the measuring fault). */
export const sensorOffset = (s, i) => (s.f.pmi_sens && i === MOP.sensorFault.cyl ? MOP.sensorFault.bar * s.f.pmi_sens : 0);
const noise = (t, i) => { const x = Math.sin(t * 12.9898 + i * 78.233) * 43758.5453; return (x - Math.floor(x) - 0.5) * 2 * MOP.noise; };
/** The adjustments the engine control system applies to cylinder i: timing [deg], index factor, compression factor, firing pressure limit offset. */
export function mopAdj(s, i) {
  const m = s.mop; if (!m) return { tim: 0, idx: 1, pc: 0, lim: 0 };
  const md = MOP.modes[m.mode] || MOP.modes.economy;
  return { tim: clamp(m.tim[i] || 0, -MOP.timMax, MOP.timMax) + md.tim, idx: 1 + clamp(m.idx[i] || 0, -MOP.idxMax, MOP.idxMax) / 100, pc: MOP.kEv * clamp(m.ev[i] || 0, -MOP.evMax, MOP.evMax), lim: clamp(m.pmaxOff || 0, MOP.pmaxOffMin, 0) + md.lim };
}
export function stepMop(s, dt, log = () => {}) {
  const m = s.mop, me = s.me, cyl = me.cyl, z = cyl.length;
  // ---- cylinder pressure measurement: a minute over all cylinders, with the engine on load ----
  const p = m.pmi;
  if (p.req && !p.t) { if (me.load < 20 || Math.abs(me.rpm) < 30) { p.req = 0; log('PMI    Measurement refused: the engine must run on load (above 20 %)', 'event'); } else { p.t = 1e-6; log('PMI    Cylinder pressure measurement started', 'event'); } }
  if (p.t > 0) {
    p.t += dt;
    if (p.t >= MOP.measure) {
      let sum = 0, sumC = 0, n = 0;                      // a cylinder cut out is measured but left out of the mean: no deviation, no proposal
      for (let i = 0; i < z; i++) { p.pmax[i] = +(cyl[i].pmax + noise(s.t, i) + sensorOffset(s, i)).toFixed(1); p.pcomp[i] = +(cyl[i].pcomp + 0.5 * noise(s.t + 7, i)).toFixed(1); p.texh[i] = +cyl[i].texh.toFixed(0); if (!cyl[i].cut) { sum += p.pmax[i]; sumC += p.pcomp[i]; n++; } }
      p.mean = +(sum / Math.max(n, 1)).toFixed(1); p.meanC = +(sumC / Math.max(n, 1)).toFixed(1);
      for (let i = 0; i < z; i++) { p.dev[i] = cyl[i].cut ? 0 : +(p.pmax[i] - p.mean).toFixed(1); p.prop[i] = +clamp(-p.dev[i] / 4, -MOP.timMax, MOP.timMax).toFixed(1); }
      p.done = 1; p.at = s.t; p.load = +me.load.toFixed(0); p.t = 0; p.req = 0;
      log(`PMI    Measurement completed at ${p.load} % load: pmax mean ${p.mean} bar (${p.pmax.join(' / ')}), pcomp mean ${p.meanC} bar`, 'event');
    }
  }
  // ---- auto-tuning: at steady load above 50 %, every five minutes, the timing of each cylinder towards the mean ----
  if (m.auto && me.load > MOP.tune.load && Math.abs(me.rpm) > 30) {
    m.tuneT += dt;
    if (m.tuneT >= MOP.tune.every) {
      m.tuneT = 0;
      const on = cyl.map((c) => !c.cut), v = cyl.map((c, i) => c.pmax + sensorOffset(s, i)), mean = v.reduce((a, b, i) => a + (on[i] ? b : 0), 0) / Math.max(on.filter(Boolean).length, 1);
      const moved = [];
      for (let i = 0; i < z; i++) { const d = v[i] - mean; if (on[i] && Math.abs(d) > MOP.tune.band) { const was = m.tim[i]; m.tim[i] = +clamp(m.tim[i] - Math.sign(d) * MOP.tune.step, -MOP.timMax, MOP.timMax).toFixed(1); if (m.tim[i] !== was) moved.push(`${i + 1}: ${m.tim[i] > 0 ? '+' : ''}${m.tim[i].toFixed(1)}°`); } }
      if (moved.length) { m.tunes += 1; m.lastTune = `t ${(s.t / 60).toFixed(0)} min, mean ${mean.toFixed(1)} bar: ${moved.join(', ')}`; log(`PMI    Auto-tuning: injection timing adjusted on cylinder ${moved.join(', ')} (mean firing pressure ${mean.toFixed(1)} bar)`, 'event'); }
    }
  } else m.tuneT = 0;
}
/** Largest deviation of a firing pressure from the mean [bar], as the online sensors see it; 0 below the load of the alarm. */
export function pmaxDeviation(s) {
  const me = s.me; if (me.load < MOP.loadMin) return 0;
  const on = me.cyl.filter((c) => !c.cut); if (on.length < 2) return 0;                     // a cylinder cut out is not a deviation
  const v = on.map((c) => c.pmax + sensorOffset(s, me.cyl.indexOf(c))), mean = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.max(...v.map((x) => Math.abs(x - mean)));
}
