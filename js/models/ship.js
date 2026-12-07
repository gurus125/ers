// Hull, propeller and manoeuvring model.
//  Propeller: open-water characteristics KT(J), KQ(J) linear in advance ratio, written in the
//  four-quadrant bilinear form  T = rho D^4 (a0 n|n| - a1 |n| Va / D),  Q = rho D^5 (b0 n|n| - b1 |n| Va / D)
//  Hull: surge equation (m + m_added) dV/dt = T (1 - t) - R(V),   R = kR V|V| (1 + weather + fouling)
//  Heading: first-order Nomoto model  Tn r' + r = K delta.
//  Sea state: the propeller works in the orbital motion of the waves and comes near the surface when
//  the ship pitches. Torque and thrust fluctuate with the period of encounter; in heavy weather, and
//  earlier at a light draught, the propeller partly emerges in the deep troughs and the engine races.
import { clamp, lag } from '../core/util.js';

export const SHIP = {
  mass: 60000e3 * 1.08,   // displacement + added mass in surge [kg]
  D: 5.8,                 // propeller diameter [m]
  rho: 1025,
  w: 0.30,                // wake fraction
  t: 0.20,                // thrust deduction
  a0: 0.38, a1: 0.40,     // KT = a0 - a1 J
  b0: 0.044, b1: 0.0392,  // KQ = b0 - b1 J
  kR: 10400,              // hull resistance coefficient, clean hull calm water [N/(m/s)^2]
  etaShaft: 0.99,
  nomotoK: 0.065, nomotoT: 28,
};
const KN = 0.514444;

export function initShip() {
  return { v: 0, kn: 0, heading: 90, rot: 0, dist: 0, thrust: 0, qProp: 0, J: 0, slip: 0 };
}

/** Propeller thrust [N] and torque [Nm] at shaft speed n [rev/s] and ship speed v [m/s]. */
export function propLoad(n, v, f) {
  const P = SHIP, va = v * (1 - P.w), an = Math.abs(n);
  const foul = 1 + 0.25 * ((f && f.prop_foul) || 0);
  let T = P.rho * P.D ** 4 * (P.a0 * n * an - (P.a1 * an * va) / P.D);
  const Q = P.rho * P.D ** 5 * (P.b0 * n * an - (P.b1 * an * va) / P.D) * foul;
  if (n < 0) T *= 0.72; // lower efficiency running astern
  return { T, Q };
}

/** Wave factor on propeller torque and thrust (1 in calm water) and the pitch angle [deg]. */
export function seaState(s) {
  const w = s.env.weather || 0;
  if (w < 0.02) return { q: 1, pitch: 0, emer: 0 };
  const ph = (s.t * 2 * Math.PI) / (7 + 4 * w);                              // period of encounter 7 ... 11 s
  const a = 0.62 * Math.sin(ph) + 0.38 * Math.sin(ph * 0.618 + 1.3);         // irregular sea: two components
  const light = s.bal ? clamp((10.7 - s.bal.draft) / 5, 0, 1) : 0;           // ballast draught: propeller nearer to the surface
  const emer = clamp((w - 0.55 + 0.45 * light) / 0.45, 0, 1) * clamp((-a - 0.4) / 0.5, 0, 1);
  return { q: (1 + 0.08 * w * a) * (1 - 0.42 * emer), pitch: 4.5 * w * a, emer };
}

export function stepShip(s, dt) {
  const sh = s.ship, P = SHIP, env = s.env;
  const n = s.me.rpm / 60;
  const sea = seaState(s);
  sh.qWave = sea.q; sh.pitch = sea.pitch; sh.emer = sea.emer;
  let { T, Q } = propLoad(n, sh.v, s.f);
  T *= sea.q; Q *= sea.q;
  const rf = (1 + env.weather * 0.35 + (s.f.hull_foul || 0) * 0.3) * (s.bal ? 0.78 + 0.22 * Math.min(s.bal.draft / 10.7, 1.1) : 1);
  const rud = (s.sg.rudder * Math.PI) / 180;
  const R = P.kR * rf * sh.v * Math.abs(sh.v) * (1 + 1.5 * rud * rud);
  // ice: resistance from breaking and clearing floes (partly speed dependent) and the local ice
  // pressure on the bow shell plating shown to the engineer [MPa] (Polar Code operation)
  const ice = env.ice || 0;
  const rIce = ice * 0.6 * P.kR * 56 * (0.5 + Math.abs(sh.v) / 7.5) * Math.sign(sh.v);
  sh.pIce = lag(sh.pIce || 0, ice > 0 ? ice * (0.5 + 0.22 * Math.abs(sh.v)) : 0, 20, dt);
  sh.v += ((T * (1 - P.t) - R - rIce) / P.mass) * dt;
  sh.thrust = T; sh.qProp = Q;
  sh.kn = sh.v / KN;
  // heading
  const k = P.nomotoK * clamp(sh.v / 7.5, -1, 1.2);
  sh.rot += ((k * s.sg.rudder - sh.rot) / P.nomotoT) * dt;        // deg/s
  sh.heading = (sh.heading + sh.rot * dt + 360) % 360;
  sh.dist += (Math.abs(sh.v) * dt) / 1852;
  const va = sh.v * (1 - P.w);
  sh.J = Math.abs(n) > 0.05 ? va / (Math.abs(n) * P.D) : 0;
  // apparent slip relative to a pitch ratio of 0.78
  sh.slip = Math.abs(n) > 0.05 ? (1 - sh.v / (Math.abs(n) * 0.78 * P.D)) * 100 : 0;
}
