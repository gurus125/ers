// Control air: reducing station, receiver, filter, drier, water in the lines, and what the
// consumers do when the pressure goes.
//
//  Supply      from the starting air main through two reducing valves in parallel, the stand-by one set
//              half a bar lower so that it only opens when the duty valve fails; an emergency supply from
//              the emergency air receiver through a third valve. A common filter after the valves.
//  Receiver    mass balance of a small receiver: what the valves give less consumption, leakage and what
//              the safety valve blows.
//  Drier       refrigeration drier (in air.js): dew point 3 degC; without it the air is only as dry as the
//              expansion from receiver pressure and temperature leaves it. Where a line is colder than the dew
//              point, water collects in its low points; so does liquid water carried over from a starting air
//              receiver that has not been drained, which the separator of the drier would catch. Dry air takes
//              it out again slowly, draining at once.
//  Consumers   pneumatic actuators follow their controllers while there is pressure and the lines are dry.
//              With water in the lines they stick and move slowly; without pressure a spring takes them to their
//              safe position (coolers: full cooling; fuel oil heater: steam shut) or an air lock holds them
//              where they are (boiler feed valve). The exhaust valves of the main engine close on an air
//              spring fed from the control air through a non-return valve.
//
// Settings, volumes, flows and limits are the simulator's own, chosen to be plausible.
import { clamp, lag, sat01 } from '../core/util.js';
import { xSat } from './compressor.js';

export const CA = {
  V: 0.65, T: 308, R: 287,        // receiver [m3], air temperature [K]
  set1: 7.0, set2: 6.5, setEm: 6.0, // reducing valves: duty, stand-by, emergency supply [bar]
  k: 0.1,                         // flow of a reducing valve per bar below its setting [kg/s per bar]
  kChoke: 0.985,                  // share of that taken by a choked filter
  base: 0.003,                    // consumption of the plant [kg/s]
  leak: 0.04,                     // leakage at full severity [kg/s]
  sv: 8.5, svFlow: 0.05,          // safety valve [bar], flow per bar above it [kg/s per bar]
  creep: 0.006,                   // a reducing valve that does not shut passes this at full severity [kg/s]
  pFull: 3.5, pDead: 2.0,         // actuators: full stroke above, spring position below [bar]
  tStroke: 8, tSpring: 15,        // stroke time with air, by the spring [s]
  kSlug: 10,                      // stroke time multiplied by 1 + this with the lines full of water
  stick: 0.25,                    // ... and the valve only moves when it is this far from where it should be
  tMin: 5,                        // the coldest line is kept above this by the heating of its space [degC]
  pStart: 5.5,                    // main engine start blocked below [bar]
  pSpring: 4.5,                   // exhaust valve air spring: slow-down below [bar]
  tauSpring: 90,                  // the air spring holds its pressure for a while behind its non-return valve [s]
  wetFull: 0.05,                  // water in the low points that makes the actuators as slow as they get [kg]
  dry: 1 / 7200,                  // dry air takes the water out again [1/s]
  drain: 0.85,                    // share removed by draining the low points
  filtRate: 5e-9,                 // loading of the filter per second in service
  rFilt: 10,                      // pressure loss of the clean filter per flow [bar per kg/s]
  dpAl: 0.6, hiAl: 8.0,           // alarms: filter pressure loss, pressure high [bar]
};

const mOf = (p) => ((p + 1.013) * 1e5 * CA.V) / (CA.R * CA.T);
const pOf = (m) => (m * CA.R * CA.T) / CA.V / 1e5 - 1.013;

/** Steady pressure [bar] of the receiver for a consumption [kg/s], a supply pressure and a valve setting. */
export const steadyPressure = (q, pSrc, set, filt = 0) => Math.min(set, pSrc) - q / (CA.k * (1 - CA.kChoke * filt));
/** Temperature of the coldest control air line [degC]: heated spaces between the engine room and the weather. */
export const lineTemp = (env) => Math.max(CA.tMin, (env.tAir + env.tER) / 2);
/** Stroke time [s] of an actuator at a pressure and a share of water in the lines; Infinity without stroke. */
export function strokeTime(p, slug) {
  if (p < CA.pDead) return Infinity;
  return (CA.tStroke * (1 + CA.kSlug * slug)) / (sat01((p - CA.pDead) / (CA.pFull - CA.pDead)) + 0.05);
}

export function newCtlAir(p = 0) {
  return { m: mOf(p), q: 0, qIn: 0, rv: 0, filt: 0.1, dpF: 0, wet: 0, slug: 0, sv: 0, tLine: 30, spring: p, pos: {}, dem: {}, q1: 0, q2: 0, q3: 0, lost: 0, drainReq: 0, drainN: 0, sb: 0, em: 0 };
}

export function initCtlAir(s) {
  s.air.ca = newCtlAir(s.air.pCtl || 0);
  Object.assign(s.v, { caRv1: 1, caRv2: 1, caEm: 0 });
}

/** States saved by earlier releases. */
export function upgradeCtlAir(s) {
  if (s.air.ca) return;
  s.air.ca = newCtlAir(s.air.pCtl || 0);
  for (const [k, x] of [['caRv1', 1], ['caRv2', 1], ['caEm', 0]]) if (s.v[k] === undefined) s.v[k] = x;
}

/**
 * Position an actuator really takes for the output x of its controller. `fail` is its position without
 * air (null: an air lock holds it where it is).
 */
export function actuate(s, key, x, fail, dt) {
  const c = s.air.ca; if (!c) return x;
  c.dem[key] = x;
  const p = s.air.pCtl;
  if (p >= CA.pFull && c.slug < 0.02) { c.pos[key] = x; return x; }          // healthy: the valve follows its controller
  let y = c.pos[key]; if (y === undefined) y = x;
  if (p < CA.pDead) { if (fail !== null) y += clamp(fail - y, -dt / CA.tSpring, dt / CA.tSpring); } else { const r = dt / strokeTime(p, c.slug); if (Math.abs(x - y) > CA.stick * c.slug) y += clamp(x - y, -r, r); }
  c.pos[key] = y; return y;
}

/** One step; returns what is drawn from the starting air main [kg/s]. */
export function stepCtlAir(s, dt, pMain, log = () => {}) {
  const a = s.air, c = a.ca, v = s.v, f = s.f, env = s.env;
  const p = pOf(c.m), pSrc = v.airCtl ? Math.max(pMain, 0) : 0;
  c.filt = Math.min(1, c.filt + (c.qIn > 0 ? CA.filtRate * dt : 0));
  const filt = Math.max(c.filt, f.ca_filter || 0), kF = CA.k * (1 - CA.kChoke * filt);
  const q1 = v.caRv1 && !f.ca_rv1 ? kF * Math.max(0, Math.min(CA.set1, pSrc) - p) : 0;
  const q2 = v.caRv2 ? kF * Math.max(0, Math.min(CA.set2, pSrc) - p) : 0;
  const qc = v.caRv1 && !f.ca_rv1 && pSrc > p + 0.2 ? CA.creep * (f.ca_rv_creep || 0) : 0;
  const q3 = v.caEm ? kF * Math.max(0, Math.min(CA.setEm, a.pEm) - p) : 0;
  const svq = p > CA.sv ? CA.svFlow * (p - CA.sv) : 0;
  const use = (CA.base + CA.leak * (f.ctl_air_leak || 0)) * sat01(p / 0.5);
  c.q = use; c.qIn = q1 + q2 + qc + q3; c.sv = svq > 0 ? 1 : 0; c.q1 = q1 + qc; c.q2 = q2; c.q3 = q3;
  c.rv = q1 + qc > 1e-5 && q1 + qc >= q2 ? 1 : q2 > 1e-5 ? 2 : q3 > 1e-5 ? 3 : 0;
  if (c.rv === 2) c.sb += dt; else if (c.rv === 3) c.em += dt;       // seconds the stand-by valve and the emergency supply have carried the plant
  c.dpF = lag(c.dpF, Math.min((c.qIn * CA.rFilt) / (1 - CA.kChoke * filt), Math.max(0, CA.set1 - p)), 3, dt);
  c.m = Math.max(mOf(0), c.m + (c.qIn - use - svq) * dt);
  if (q3 > 0) a.mEm -= q3 * dt;
  a.pCtl = pOf(c.m);

  // water in the lines
  c.tLine = lineTemp(env);
  const pa = a.pCtl + 1.013;
  if (a.dew > c.tLine && a.pCtl > 1) c.wet += use * Math.max(0, xSat(a.dew, pa) - xSat(c.tLine, pa)) * dt;
  else c.wet = Math.max(0, c.wet - c.wet * CA.dry * sat01((c.tLine - a.dew) / 5) * dt);
  c.wet += (a.wCarry || 0) * dt;                                            // liquid carried over from a receiver not drained (air.js)
  if (c.drainReq) { c.drainReq = 0; c.drainN += 1; if (c.wet > 0.001) log(`Control air: ${(c.wet * CA.drain * 1000).toFixed(0)} g of water drained from the low points`); c.wet *= 1 - CA.drain; }
  c.slug = sat01(c.wet / CA.wetFull);

  // air spring of the exhaust valves: fed through a non-return valve
  c.spring = a.pCtl >= c.spring ? lag(c.spring, a.pCtl, 3, dt) : lag(c.spring, a.pCtl, CA.tauSpring, dt);

  const lost = a.pCtl < CA.pDead ? 1 : 0;
  if (lost && !c.lost) log('Control air lost: pneumatic valves go to their spring positions', 'bad');
  c.lost = lost;
  return q1 + q2 + qc;
}
