// Hull, propeller and manoeuvring model.
//  Propeller: open-water characteristics KT(J), KQ(J) linear in advance ratio, written in the
//  four-quadrant bilinear form  T = rho D^4 (a0 n|n| - a1 |n| Va / D),  Q = rho D^5 (b0 n|n| - b1 |n| Va / D)
//  Hull: surge equation (m + m_added) dV/dt = T (1 - t) - R(V),   R = kR V|V| (1 + weather + fouling)
//  Draught and trim: the wetted hull grows with the draught; every draught has a trim at which the
//  bulbous bow and the transom work best, and the resistance rises with the square of the distance
//  from it (about 2 % at one metre, as in trim trials of tankers and bulk carriers).
//  Heading: first-order Nomoto model  Tn r' + r = K delta.
//  Sea state: the propeller works in the orbital motion of the waves and comes near the surface when
//  the ship pitches. Torque and thrust fluctuate with the period of encounter; in heavy weather, and
//  earlier at a light draught, the propeller partly emerges in the deep troughs and the engine races.
import { clamp, lag } from '../core/util.js';
import { freeSpeed, ratioOf } from './cpp.js';

export const SHIP = {
  mass: 60000e3 * 1.08,   // displacement + added mass in surge [kg]
  D: 5.8,                 // propeller diameter [m]
  rho: 1025,
  w: 0.30,                // wake fraction
  t: 0.20,                // thrust deduction
  // Open-water lines of the propeller. The pitch is chosen so that the propeller runs "light": with a
  // clean hull at the loaded draught in calm water it absorbs 86 % of the rated power at the rated
  // 120 r/min and would reach the rated power only at 126 r/min - a light running margin of 5 %, inside
  // the 4 to 7 % the engine maker recommends. The margin is what is left for fouling and weather before
  // the engine becomes heavily loaded at its rated speed.
  a0: 0.3611, a1: 0.3899,   // KT = a0 - a1 J
  b0: 0.04076, b1: 0.03725, // KQ = b0 - b1 J
  kR: 10400,              // hull resistance coefficient, clean hull calm water [N/(m/s)^2]
  etaShaft: 0.99,
  nomotoK: 0.065, nomotoT: 28,
  trimK: 0.02, trimMax: 0.15,   // added resistance per m2 of trim away from the best trim, and its upper limit
  pitch: 0.76,            // pitch ratio used for the apparent slip
};
const KN = 0.514444;

export function initShip() {
  return { v: 0, kn: 0, heading: 90, rot: 0, dist: 0, thrust: 0, qProp: 0, J: 0, slip: 0 };
}

/** Trim of least resistance [m, + by the stern] at a mean draught [m]: slightly by the head when loaded, by the stern in ballast. */
export const trimOpt = (draft) => -0.1 + clamp((10.5 - draft) / 3.5, 0, 1);
/** Parts of the hull resistance relative to the clean, loaded ship in calm water. */
export function hullFactors(s) {
  const b = s.bal;
  return {
    draft: b ? 0.78 + 0.22 * Math.min(b.draft / 10.7, 1.1) : 1,                                  // wetted surface and displacement
    trim: b ? Math.min(SHIP.trimMax, SHIP.trimK * (b.trim - trimOpt(b.draft)) ** 2) : 0,        // trim away from the best trim
    sea: (s.env.weather || 0) * 0.35,                                                           // wind and waves
    foul: (s.f.hull_foul || 0) * 0.3,                                                           // marine growth
  };
}
/** Advance ratio and torque coefficient at which hull and propeller are in balance on a straight course (resistance factor rf). */
export function balance(rf, propFoul = 0) {
  const P = SHIP, A = (P.kR * rf * P.D * P.D) / (1 - P.w) ** 2, B = (1 - P.t) * P.rho * P.D ** 4 * P.a1, C = (1 - P.t) * P.rho * P.D ** 4 * P.a0;
  const J = (-B + Math.sqrt(B * B + 4 * A * C)) / (2 * A);
  return { J, kq: (P.b0 - P.b1 * J) * (1 + 0.25 * propFoul) };
}
/** Steady ship speed [m/s] with the power pw [W] at the propeller. */
export function speedAt(pw, rf, propFoul = 0) {
  const { J, kq } = balance(rf, propFoul);
  return (J * Math.cbrt(Math.max(pw, 0) / (2 * Math.PI * SHIP.rho * SHIP.D ** 5 * kq)) * SHIP.D) / (1 - SHIP.w);
}
/** Power at the propeller [W] for the steady ship speed v [m/s]. */
export function powerAt(v, rf, propFoul = 0) {
  const { J, kq } = balance(rf, propFoul);
  return 2 * Math.PI * SHIP.rho * SHIP.D ** 5 * kq * ((v * (1 - SHIP.w)) / (J * SHIP.D)) ** 3;
}

/**
 * Put the ship at the speed that belongs to the present revolutions, draught, trim, weather and hull
 * condition (ahead). An exercise that starts with another hull condition than the initial condition
 * uses it, so that the passage begins steady instead of with a quarter of an hour of slowing down.
 */
export function settle(s) {
  const hf = hullFactors(s), n = s.me.rpm / 60, rf = (1 + hf.sea + hf.foul) * hf.draft * (1 + hf.trim);
  if (n <= 0) return;
  s.ship.v = s.ms ? freeSpeed(n, s.ms.cpp.pct, SHIP.kR * rf, SHIP.t) : (balance(rf).J * n * SHIP.D) / (1 - SHIP.w);
  s.ship.kn = s.ship.v / KN;
  if (s.voy) { s.voy.vF = s.ship.v; s.voy.vP = s.ship.v; s.voy.acc = 0; }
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
  if (s.sk && (w >= 0.02 || (s.env.hs || 0) > 0.2)) {                                     // the motions solved in seakeeping.js
    const k = s.sk, hs = k.hs || 0, a = k.pitch > 0 ? k.pitchNow / k.pitch : 0;
    return { q: (1 + 0.015 * hs * a) * (1 - 0.5 * k.emerNow), pitch: k.pitchNow, emer: k.emerNow };
  }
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
  let { T, Q } = s.ms ? s.ms.cpp : propLoad(n, sh.v, s.f);                                // second ship: forces of the controllable-pitch propeller (cpp.js)
  T *= sea.q; Q *= sea.q;
  const hf = hullFactors(s);
  const rf = (1 + hf.sea + hf.foul) * hf.draft * (1 + hf.trim);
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
  sh.rot += ((k * s.sg.rudder + (s.bt ? s.bt.yaw : 0) - sh.rot) / P.nomotoT) * dt;        // deg/s; the bow thruster turns her (thruster.js)
  sh.heading = (sh.heading + sh.rot * dt + 360) % 360;
  sh.dist += (Math.abs(sh.v) * dt) / 1852;
  const va = sh.v * (1 - P.w);
  sh.J = Math.abs(n) > 0.05 ? va / (Math.abs(n) * P.D) : 0;
  // apparent slip relative to the pitch ratio
  const pr = s.ms ? ratioOf(s.ms.cpp.pct) : P.pitch;
  sh.slip = Math.abs(n) > 0.05 && Math.abs(pr) > 0.15 ? (1 - sh.v / (Math.abs(n) * pr * P.D)) * 100 : 0;
}
