// Numerical helpers shared by all plant models. No DOM access here: this file runs in Node and the browser.

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const sign = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
export const sq = (x) => x * x;

/** Name of the k-th of several like malfunctions ('inj', 3 -> 'inj3'), kept so that no string is built in the time step. */
const NAMES = new Map();
export const nth = (p, k) => { let a = NAMES.get(p); if (!a) NAMES.set(p, (a = Array.from({ length: 16 }, (_, i) => p + i))); return a[k]; };

/** A table with more than 128 entries (the valves) is kept by the JavaScript engine as a slow hash table. Read once through
 *  an object that inherits from it, it is laid out for fast access again; its contents do not change. */
export function fastLayout(o) {
  function View() {}
  View.prototype = o;
  const x = new View(); let n = 0;
  for (let i = 0; i < 20; i++) if (x.nothing === undefined) n++;
  return n ? o : null;
}

/** Exact first-order lag: y -> target with time constant tau [s]. */
export function lag(y, target, tau, dt) {
  if (tau <= 0) return target;
  return target + (y - target) * Math.exp(-dt / tau);
}

/** Move y toward target at a limited rate [units/s]. */
export function ramp(y, target, rate, dt) {
  const d = target - y, m = rate * dt;
  return Math.abs(d) <= m ? target : y + Math.sign(d) * m;
}

/** Piecewise-linear table lookup. xs ascending. */
export function interp(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 1;
  while (xs[i] < x) i++;
  const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[i - 1] + t * (ys[i] - ys[i - 1]);
}

/**
 * PI(D) controller with anti-windup and bumpless auto/manual transfer.
 * c: persistent state {sp, auto, out, i}  (out and manual output are 0..1)
 * k: {kp, ti, rev}   kp in output-fraction per PV unit, ti in seconds.
 * rev=true  -> output rises when PV is above SP (cooling valve)
 * rev=false -> output rises when PV is below SP (heating valve)
 */
export function pid(c, pv, dt, k) {
  if (!c.auto) { c.i = c.out; return c.out; }
  const e = (k.rev ? pv - c.sp : c.sp - pv);
  // tuning factors set on the faceplate: gain x gk, integral time x gt (1 = commissioned setting)
  const kp = k.kp * (c.gk || 1), ti = k.ti * (c.gt || 1);
  const p = kp * e;
  c.i = clamp(c.i + (kp * e * dt) / ti, -0.2, 1.2);
  // conditional anti-windup
  const u = p + c.i;
  if (u > 1) c.i = Math.max(Math.min(c.i, 1 - p), 0);
  if (u < 0) c.i = Math.min(Math.max(c.i, -p), 1);
  c.out = clamp(p + c.i, 0, 1);
  return c.out;
}
export const newCtl = (sp, out = 0) => ({ sp, auto: 1, out, i: out });

/**
 * Operating point of n identical centrifugal pumps in parallel against a quadratic system curve.
 * Pump:   dp = p0 * (1 - (Q/(n*qmax))^2)      System: dp = pStatic + K * Q^2
 * Returns {q [m3/h], dp [bar]}.
 */
export function pumpSys(n, p0, qmax, K, pStatic = 0) {
  if (n <= 0 || p0 <= pStatic) return { q: 0, dp: 0 };
  const a = p0 / sq(n * qmax);
  const q = Math.sqrt((p0 - pStatic) / (a + K));
  return { q, dp: pStatic + K * q * q };
}

/** Counter-flow heat exchanger effectiveness (epsilon-NTU). C in W/K, UA in W/K. */
export function hxEff(UA, Ch, Cc) {
  const cmin = Math.min(Ch, Cc), cmax = Math.max(Ch, Cc);
  if (cmin <= 1e-6) return { eps: 0, cmin: 0 };
  const cr = cmin / cmax, ntu = UA / cmin;
  let eps;
  if (cr > 0.999) eps = ntu / (1 + ntu);
  else { const x = Math.exp(-ntu * (1 - cr)); eps = (1 - x) / (1 - cr * x); }
  return { eps, cmin };
}

/** Deterministic pseudo-random generator; seed is kept in the state so snapshots replay exactly. */
export function rnd(s) {
  let t = (s.seed = (s.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Compressible nozzle flow function psi(pr) for pressure ratio pr = p_down/p_up, ratio of specific heats g. */
export function psi(pr, g) {
  const crit = Math.pow(2 / (g + 1), g / (g - 1));
  if (pr >= 1) return 0;
  if (pr < crit) pr = crit;
  return Math.sqrt(((2 * g) / (g - 1)) * (Math.pow(pr, 2 / g) - Math.pow(pr, (g + 1) / g)));
}

export const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '---');
export function hms(t) {
  t = Math.floor(t);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
