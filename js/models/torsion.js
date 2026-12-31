// Torsional vibrations of the shaft line: the one-node system of engine and propeller, the barred speed range
// and its passage, the torsional vibration damper, the torsiograph and the fatigue of the shaft.
//
//  Published (the engine maker's project guide ch. 17.06, paraphrased): six-cylinder engines have a heavy
//  excitation, so the one-node natural frequency is placed away from the service speed - undercritical
//  (resonance of the main order 35-45 % above the MCR speed, stiff shafting, no barred range) or overcritical
//  (resonance at 30-60 % of the MCR speed, elastic shafting, a barred range of about +-10 % about the critical
//  speed, in special cases a torsional vibration damper); the quickest passage of a barred range: set the speed
//  just below it, let the ship's speed build up, then set it above; a quick-passage function in the governor;
//  a barred range not above 60 % speed, or a power margin of 10 % at the range. IACS UR M68 (paraphrased, cited
//  by clause): the vibratory stress amplitude; the calculation to include one cylinder misfiring (M68.5); the
//  permissible stress for continuous operation tau_C = (sigma_B + 160) / 18 x c_K x c_D x (3 - 2 lambda^2)
//  below lambda 0.9 and x 1.38 from 0.9 to 1.05, lambda the speed ratio to the rated speed, c_D = 0.35 +
//  0.93 d^-0.2 (M68.5); a barred range where tau_C is exceeded, to be passed rapidly, not above lambda 0.8,
//  the tachometer tolerance added and the engine stable at its ends, and the general band 16 n_c / (18 -
//  lambda_c) to (18 - lambda_c) n_c / 16 (M68.5 a, b); the transient limit tau_T = 1.7 tau_C / c_K for the
//  passage (M68.5). A class society's note (DNV, 2018, paraphrased): the longest passing time follows from
//  the stress ratio with a fatigue budget by Miner's rule over the life (an example of 26 s at a ratio of
//  0.85), a 10 % power margin at the top of the range, slow passages from acceleration, weather and fouling,
//  trial passages accelerating and decelerating, ahead and astern.
//  The simulator's own: the inertias and stiffness that place the one-node frequency at 5.6 Hz (the 6th order
//  resonating at 56 rpm, the centre of this plant's approved range 52-60), the damping of propeller and
//  damper, the excitation coefficients, the shaft (450 mm, 600 N/mm2 steel, integral flanges c_K = 1), the
//  damper temperature, the fatigue budget's scale.
//
//  Two masses J1 (engine, flywheel, tuning wheel) and J2 (propeller with its water, the shaft), stiffness k:
//      f1 = (1 / 2 pi) sqrt(k (J1 + J2) / (J1 J2))
//  Excitation of order q: T_q = c_q T_mean + T_q0; the response T_vib = T_q / sqrt((1 - r^2)^2 + (2 zeta r)^2),
//  r = q n / (60 f1); zeta = propeller damping + damper damping x condition. The orders add as the root of the
//  sum of squares. Stress in the intermediate shaft tau = 16 T_vib / (pi d^3). With a cylinder cut out the
//  3rd order grows, and its resonance near 112 rpm becomes a second range to keep out of.
//  Fatigue: above tau_C the budget is used at (tau / tau_T)^4 per second over 1.76e5 s - a 26 s passage at
//  the ratio 0.85 ten times a week for 25 years uses it up (the simulator's scale of the published example).
import { clamp, lag } from '../core/util.js';

export const TV = {
  J1: 68000, J2: 28000, k: 2.49e7,                       // kg m2, kg m2, N m/rad -> f1 = 5.6 Hz
  orders: [{ q: 6, c: 0.9, t0: 50e3, cCut: 0.9 }, { q: 3, c: 0.05, t0: 5e3, cCut: 0.25 }],
  zetaProp: 0.012, zetaDamper: 0.048,
  d: 450, sigmaB: 600, cK: 1.0, rpmR: 120, pwrR: 9000e3,
  barLo: 52, barHi: 60, passMax: 60, tachoTol: 1,
  damper: { tau: 300, k: 12, tHi: 90, degraded: 0.45 },
  axial: { amp0: 0.3, ampFail: 2.5, lim: 1.5 },
  fatigue: { m: 4, scale: 1.76e5, alarm: 0.5 },
};

export const f1 = () => Math.sqrt((TV.k * (TV.J1 + TV.J2)) / (TV.J1 * TV.J2)) / (2 * Math.PI);
export const cD = () => 0.35 + 0.93 * TV.d ** -0.2;
/** Permissible continuous stress amplitude [N/mm2] at speed n [rpm] (M68.5). */
export const tauC = (n) => { const l = Math.abs(n) / TV.rpmR, base = ((TV.sigmaB + 160) / 18) * TV.cK * cD(); return l < 0.9 ? base * (3 - 2 * l * l) : base * 1.38; };
/** Permissible transient stress amplitude [N/mm2] for the passage of a barred range (M68.5). */
export const tauT = (n) => (1.7 * tauC(n)) / TV.cK;
/** The general band of a barred range about the critical speed nc (M68.5 b). */
export const bandM68 = (nc) => { const lc = nc / TV.rpmR; return [(16 * nc) / (18 - lc), ((18 - lc) * nc) / 16]; };
const tMeanOf = (n) => (n > 1 ? ((n / TV.rpmR) ** 3 * TV.pwrR) / ((2 * Math.PI * n) / 60) : 0);   // propeller-curve torque [N m]
/** Vibratory torque [N m] at speed n for a given damping and cut-out state (steady state). */
export function vibTorque(n, zeta, cut, tMean = tMeanOf(n)) {
  const fn = f1(); let sum = 0;
  for (const o of TV.orders) {
    const r = (o.q * Math.abs(n)) / (60 * fn), c = cut ? o.cCut : o.c, T = c * tMean + o.t0;
    const M = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
    sum += (T * M) ** 2;
  }
  return Math.sqrt(sum);
}
export const stressOf = (T) => (16 * T) / (Math.PI * (TV.d / 1000) ** 3) / 1e6;     // N/mm2
/** The stress curve for the page: n, tau, tauC, tauT at the propeller-curve load. */
export function torsionCurve(s) {
  const zeta = s.tv ? s.tv.zeta : TV.zetaProp + TV.zetaDamper, cut = s.tv ? s.tv.cut : 0, out = [];
  for (let n = 20; n <= 130; n += 1) out.push({ n, tau: stressOf(vibTorque(n, zeta, cut)), tauC: tauC(n), tauT: tauT(n) });
  return out;
}

export function initTorsion(s) {
  s.tv = { tVib: 0, tau: 0, zeta: TV.zetaProp + TV.zetaDamper, r: 0, cut: 0, tMean: 0, inBar: 0, tIn: 0, tLast: 0, passes: 0, slow: 0, slowNow: 0, damage: 0, over: 0, tOver: 0,
    damper: { cond: 1, t: 30 }, axial: { amp: 0, ok: 1 }, tors: { ok: 1, reading: 0 }, hist: [] };
}
export function upgradeTorsion(s) { if (!s.tv) initTorsion(s); }

export function stepTorsion(s, dt, log) {
  const v = s.tv; if (!v) return;
  const f = s.f, me = s.me, L = (t, k) => { if (log) log(t, k); };
  const sev = (id) => f[id] || 0;
  const n = Math.abs(me.rpm);
  // the damper: silicone degraded or seized loses its damping; a working damper warms with the vibration
  v.damper.cond = sev('tv_damper_seized') > 0 ? 0 : clamp(1 - TV.damper.degraded * sev('tv_damper') - (1 - TV.damper.degraded) * sev('tv_damper') ** 3, 0, 1);
  v.zeta = TV.zetaProp + TV.zetaDamper * v.damper.cond;
  v.cut = me.cyl ? me.cyl.filter((c) => c.cut).length : 0;
  v.tMean = n > 1 ? Math.max(me.power, 0) / ((2 * Math.PI * n) / 60) : 0;
  const tMean = Math.max(v.tMean, 0.3 * tMeanOf(n));                       // compression torque harmonics do not vanish at no load
  v.tVib = n > 3 ? vibTorque(n, v.zeta, v.cut, tMean) : 0;
  v.tau = stressOf(v.tVib);
  v.r = (6 * n) / (60 * f1());
  const tC = tauC(n), tT = tauT(n);
  v.over = v.tau > tT ? 2 : v.tau > tC ? 1 : 0;
  v.tOver = v.over === 2 ? v.tOver + dt : 0;
  // the barred range: time inside, the passages and the slow ones
  const inBar = n > TV.barLo && n < TV.barHi ? 1 : 0;
  if (inBar) { v.tIn += dt; if (!v.inBar) v.slowNow = 0; if (v.tIn > TV.passMax && !v.slowNow) { v.slowNow = 1; v.slow++; L(`TORS   Barred speed range not passed within ${TV.passMax} s: the shaft takes fatigue - pass it now, up or down`, 'alarm'); } }
  else if (v.inBar) { v.passes++; v.tLast = v.tIn; v.hist.push({ t: s.t, dur: Math.round(v.tIn), tau: Math.round(v.tau) }); if (v.hist.length > 12) v.hist.shift(); L(`TORS   Barred speed range passed in ${Math.round(v.tIn)} s`, v.tIn > TV.passMax ? 'alarm' : 'event'); v.tIn = 0; v.slowNow = 0; }
  v.inBar = inBar;
  // fatigue budget (Miner): used above the continuous limit
  if (v.tau > tC) v.damage += ((v.tau / tT) ** TV.fatigue.m * dt) / TV.fatigue.scale;
  // damper temperature, axial vibration, torsiograph
  const tOil = s.lo ? s.lo.tIn : 45;
  v.damper.t = lag(v.damper.t, tOil + TV.damper.k * Math.min((v.tVib / 1e6) ** 2, 6) * (0.5 + 0.5 * v.damper.cond) * (sev('tv_damper_seized') ? 2 : 1), TV.damper.tau, dt);
  v.axial.ok = sev('tv_axial') > 0 ? 0 : 1;
  v.axial.amp = lag(v.axial.amp, n > 3 ? TV.axial.amp0 * (1 + 2 * clamp(me.load / 100, 0, 1.2)) + TV.axial.ampFail * sev('tv_axial') * clamp(n / TV.rpmR, 0.3, 1) : 0, 20, dt);
  v.tors.ok = sev('tv_tors') > 0 ? 0 : 1;
  v.tors.reading = v.tors.ok ? v.tVib / 1000 : 0;                          // kNm
}
