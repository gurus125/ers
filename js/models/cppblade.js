// Forces of a controllable-pitch propeller in every state of working: ahead, at rest, astern, braking.
//
// A fixed propeller has one line for the thrust and one for the torque. A controllable one has a pair for each position
// of its blades, and the series tests cover only blades made for that pitch, not blades turned away from it. So the
// blade is divided into strips (blade element and momentum theory):
//  - each strip has its chord and its own pitch angle. The blade is made for a constant pitch P over the radius,
//    tan(theta) = P / (2 pi r). Turned about its spindle every strip moves by the same angle: the blade is then twisted
//    wrongly for the new pitch. In the neutral position the inner part still drives ahead and the outer part astern;
//    there is no thrust, but the water is churned;
//  - lift of a strip with the angle of attack a to the water:  cl = (k / 2) sin 2a   drag:  cd = cd0 + cdn sin^2 a
//    (the form used for thrusters in all four quadrants, e.g. Healey et al. 1995), with a loss of lift near the tip;
//  - the water is drawn in by the thrust itself: T = 2 A rho u (Va + u) as for an actuator disc. The induced speed u is
//    a state of the model, it follows the thrust within a fraction of a second.
// The five constants were fitted to the thrust and torque polynomials of the Wageningen B-series (Oosterveld and van
// Oossanen 1975) for four blades, a blade area ratio of 0.55 and pitch ratios of 0.5 to 1.0; cdn to the power a
// propeller takes in the neutral position at full speed, about 20 % of the full power as handbooks and papers on
// dynamic positioning give it. tools/ms.mjs compares the model with both.
export const BL = {
  Z: 4, ae: 0.55, pd: 0.78,                                         // blades, blade area ratio, pitch ratio the blades are made for
  x: [0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 0.975],             // radius of the strips, share of the tip radius
  k: [1.882, 2.050, 2.152, 2.187, 2.144, 1.970, 1.582, 0.85],       // chord: K = c Z / (D AE/A0)
  w: [0.075, 0.10, 0.10, 0.10, 0.10, 0.10, 0.0875, 0.0375],         // width of the strips
  cl: 6.202, a0: 0.02419, cd0: 0.01316, cdn: 0.7016, tip: 0.6378, ki: 1.32,
};
const A0 = Math.PI / 4;
/** Blade angle at 0.7 of the radius [rad] for a pitch ratio, and back. */
export const angleOf = (p) => Math.atan(p / (0.7 * Math.PI));
export const pitchOf = (a) => 0.7 * Math.PI * Math.tan(a);
const STRIPS = (p) => p.x.map((x, i) => ({ r: x / 2, th: Math.atan(p.pd / (Math.PI * x)), c: (p.k[i] * p.ae) / p.Z, w: p.w[i] / 2, tip: (-p.tip * (1 - x) * p.Z) / 2 }));
let strips = STRIPS(BL);
/** For the fit only: other constants. */
export const refit = (o) => { Object.assign(BL, o); strips = STRIPS(BL); };

/**
 * Thrust and torque for a propeller of 1 m diameter in water of density 1, as [T, Q].
 * va: speed of advance [diameters/s], n: [rev/s], turn: blades turned from the position they are made for [rad], ua: induced speed [diameters/s].
 */
export function strip(va, n, turn, ua) {
  let T = 0, Q = 0; const u = va + ua;
  for (const s of strips) {
    const v = 2 * Math.PI * n * s.r, w2 = u * u + v * v; if (w2 < 1e-9) continue;
    const b = Math.atan2(u, v), w = Math.sqrt(w2), sb = u / w, cb = v / w, a = s.th + turn - b + BL.a0;
    const F = 1 - Math.exp(s.tip / Math.max(Math.abs(sb), 0.12)), sa = Math.sin(a - BL.a0);
    const cl = 0.5 * BL.cl * F * Math.sin(2 * a), cd = BL.cd0 + BL.cdn * sa * sa, k = 0.5 * w2 * s.c * BL.Z * s.w;
    T += k * (cl * cb - cd * sb); Q += k * s.r * (cl * sb + cd * cb);
  }
  return [T, Q];
}
/** Induced speed [diameters/s] that belongs to a thrust at a speed of advance. */
export function induced(T, va) {
  const x = T / (2 * A0);
  return BL.ki * (x * va >= 0 ? Math.sign(x) * (-Math.abs(va) / 2 + Math.sqrt((va * va) / 4 + Math.abs(x))) : x / Math.sqrt(va * va + Math.abs(x)));
}
/** Steady thrust and torque: the induced speed that fits the thrust it comes with. Returns [T, Q, ua]. */
export function steady(va, n, turn) {
  let lo = -4 * (Math.abs(va) + Math.abs(n)) - 0.01, hi = -lo;
  for (let i = 0; i < 36; i++) { const m = (lo + hi) / 2; if (induced(strip(va, n, turn, m)[0], va) > m) lo = m; else hi = m; }
  const ua = (lo + hi) / 2, r = strip(va, n, turn, ua); return [r[0], r[1], ua];
}
/** Coefficients KT and KQ at the advance ratio J and the pitch ratio p (blades turned from the position they are made for). */
export const coefficients = (J, p) => { const r = steady(J, 1, angleOf(p) - angleOf(BL.pd)); return { kt: r[0], kq: r[1] }; };
