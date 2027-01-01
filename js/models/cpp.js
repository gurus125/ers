// Controllable-pitch propeller of the second ship: the position of the blades, the hydraulics that move them, the forces.
//
//  Blades      forces by blade element theory (cppblade.js). The pitch is shown in per cent: 0 % is the neutral position, in which the
//              ship at rest stays at rest, 100 % the pitch ratio 0.80, -62 % the end of the stroke astern.
//  Hub         a servo piston turns the blades. The pressure it needs grows with the thrust and with the centrifugal moment of
//              the blades; what the pump can give above it decides how fast they move.
//  Power pack  two electric pumps, one on duty and one on stand-by, tank, duplex filter, cooler, relief valve. With the
//              valve centred the pumps are unloaded. A follow-up control compares order and feedback and opens the
//              proportional valve. Without pressure, or without control, the pitch stays where it is (locking valve in the hub line).
//  By hand     the control lever of the valve at the power pack (local control); hand pump; mechanical lock in an ahead position
//              with the shaft stopped, to take the ship home after the loss of the hydraulics.
// Pressures and arrangement follow a public navy training manual on controllable-pitch propellers and 46 CFR 62.35 (sources in
// docs/reference-data.md): oil to the hub 14 to 41 bar in service, relief at 69 bar; sizes, times and the rest are the simulator's own.
import { clamp, lag } from '../core/util.js';
import { angleOf, induced, steady, strip, BL } from './cppblade.js';

export const CP = {
  D: 5.8, rho: 1025, w: 0.30, p0: -0.105, pr: 0.80,           // diameter [m], sea water, wake fraction (as the hull of ship.js), pitch ratio at 0 and at 100 %
  max: 106, min: -62, lock: 62,                              // ends of the stroke and position of the mechanical lock [%]
  rate: 6.0, band: 4, dead: 0.2,                             // full stroke in about 28 s; the valve is fully open at this deviation [%]; dead band [%]
  pUn: 18, pRel: 69, pLow: 12, tqN: 90e3, thN: 1.0e6,        // unloaded, relief, low limit [bar]; thrust that needs the full force [N]
  V: 0.6, C: 1.3e6, ua: 900, kw: 11,                         // tank [m3]; heat content [J/K]; cooler [W/K]; power of a pump at relief pressure [kW]
  lowLvl: 0.35, hub: 15, leak: 900, dpAl: 3.0,               // tank level limit; hub seal l/h and pipe l/h at full severity; filter alarm [bar]
};
const A7 = angleOf(BL.pd);
/** Blades turned from the position they are made for [rad] at a pitch in per cent. */
export const turnOf = (pct) => angleOf(CP.p0 + (pct / 100) * (CP.pr - CP.p0)) - A7;
/** Pitch ratio at a pitch in per cent. */
export const ratioOf = (pct) => CP.p0 + (pct / 100) * (CP.pr - CP.p0);
/** Steady speed of the ship [m/s] with the shaft speed n [rev/s] and the pitch [%]. kR: resistance [N/(m/s)2], t: thrust deduction. */
export function freeSpeed(n, pct, kR, t) {
  let lo = -12, hi = 12;
  for (let i = 0; i < 48; i++) { const v = (lo + hi) / 2, T = steady((v * (1 - CP.w)) / CP.D, n, turnOf(pct))[0] * CP.rho * CP.D ** 4; if (T * (1 - t) > kR * v * Math.abs(v)) lo = v; else hi = v; }
  return (lo + hi) / 2;
}
/** Power at the propeller [W] that holds the ship at the speed v [m/s] with the shaft speed n [rev/s], at the pitch this needs. */
export function powerFor(v, n, kR, t) {
  const va = (v * (1 - CP.w)) / CP.D, need = (kR * v * Math.abs(v)) / (1 - t) / (CP.rho * CP.D ** 4); let lo = 0, hi = CP.max, r = [0, 0];
  for (let i = 0; i < 22; i++) { const p = (lo + hi) / 2; r = steady(va, n, turnOf(p)); if (r[0] < need) lo = p; else hi = p; }
  return 2 * Math.PI * n * r[1] * CP.rho * CP.D ** 5;
}

export const newCpp = () => ({ pct: 0, fb: 0, ord: 0, set: 0, u: 0, rate: 0, p: 0, need: 0, lvl: 0.75, t: 35, dirt: [0.1, 0], side: 0, dp: 0, loc: 0, hand: 0, hp: 0, lock: 0, dev: 0, sea: 0,
  ua: 0, T: 0, Q: 0, J: 0, kt: 0, kq: 0, eta: 0, n0: 0 });

/** Thrust [N] and torque [Nm] now; the induced speed of the water follows the thrust. n: [rev/s], v: speed of the ship [m/s]. */
export function propForces(c, n, v, foul, dt) {
  const va = (v * (1 - CP.w)) / CP.D, r = strip(va, n, turnOf(c.pct), c.ua), a4 = CP.rho * CP.D ** 4;
  c.ua += clamp(dt / 0.4, 0, 1) * (induced(r[0], va) - c.ua);
  const T = r[0] * a4, Q = r[1] * a4 * CP.D * (1 + 0.25 * foul);
  c.J = Math.abs(n) > 0.05 ? va / Math.abs(n) : 0; c.kt = Math.abs(n) > 0.05 ? r[0] / (n * n) : 0; c.kq = Math.abs(n) > 0.05 ? r[1] / (n * n) : 0;
  c.eta = c.kq > 1e-4 && c.J > 0.01 ? (c.J * c.kt) / (2 * Math.PI * c.kq) : 0;
  return { T, Q };
}

/** The hydraulics and the blades, one step. s.ms.cpp.ord: pitch ordered by the propulsion control [%]. n: shaft speed [rev/s]. */
export function stepCpp(s, n, dt) {
  const c = s.ms.cpp, f = s.f, m = s.m, v = s.v, P = CP, tER = s.env.tER;
  const on = (m.cph1.on ? 1 - 0.75 * (f.cp_wear || 0) : 0) + (m.cph2.on ? 1 : 0), suck = c.lvl > 0.08 ? 1 : 0.1;
  const pMax = P.pRel * Math.min(on * suck, 1) * (1 - 0.35 * (f.cp_int || 0));
  // ---- feedback, order, valve ----
  c.fb = c.pct + 14 * (f.cp_fb || 0);
  const ctl = s.el.ctl24 && !s.mec.rcDead, local = c.loc > 0;
  c.set = clamp(c.ord, P.min, P.max);
  const e = c.set - c.fb; let u = 0;
  if (local) u = clamp(c.hand, -1, 1); else if (ctl) u = Math.abs(e) > P.dead ? clamp(e / P.band, -1, 1) : 0;
  if (f.cp_valve && !local) u *= 1 - f.cp_valve;                                                     // the spool sticks: by hand it still moves
  if (c.lock) u = 0;
  c.u = u; c.dev = local ? 0 : e;
  // ---- pressure needed in the hub, speed of the blades ----
  const nr = n / 2, dir = Math.sign(u), th = c.T / P.thN;
  c.need = 9 + 20 * Math.abs(th) * (dir * th > 0 ? 1 : 0.55) + 9 * nr * nr;
  const give = Math.max(pMax - c.need, 0);
  c.rate = u ? u * P.rate * Math.min(on, 1.6) * suck * Math.min(Math.sqrt(give / 32), 1) : 0;
  if (c.hp && !c.lock) { c.rate = Math.abs(n) < 0.05 ? c.hp * 0.45 : 0; }                         // hand pump: only with the shaft at rest
  const creep = (f.cp_int || 0) * 0.06 * (c.pct > 0 ? -1 : 1) * (on ? 0.3 : 1) * (c.lock ? 0 : 1);      // oil past the seals of the piston
  const x = c.pct + (c.rate + creep) * dt; c.pct = clamp(x, P.min, P.max);
  const p = on > 0 ? (Math.abs(u) > 0.02 || f.cp_int > 0.5 ? Math.min(c.need + 6 + 24 * Math.abs(u), pMax) : Math.min(P.pUn, pMax)) : 0;                                  // a worn pump still holds the idling pressure; it fails when the blades have to move
  c.p = lag(c.p, p, 0.5, dt); if (c.p < 0.01) c.p = 0;
  // ---- tank, filter, temperature ----
  const lost = (P.leak * (f.cp_leak || 0) * (c.p > 2 ? 1 : 0.1) + P.hub * (f.cp_hub || 0)) / 3.6e6;
  c.sea += (P.hub * (f.cp_hub || 0) * dt) / 3600;
  c.lvl = clamp(c.lvl - (lost * dt) / P.V + (v.cpFill ? (0.02 / 60 / P.V) * dt * 1 : 0), 0, 1);
  c.dirt[c.side] = clamp(c.dirt[c.side] + (on ? 1 / 1.1e7 + (f.cp_filt || 0) / 1200 : 0) * dt, 0, 1.5);
  c.dp = lag(c.dp, on ? (0.5 + 3.4 * c.dirt[c.side]) * (0.75 + 0.25 * Math.abs(u)) * Math.min(on, 1.4) : 0, 1, dt);
  const heat = on ? P.kw * 1000 * (0.16 + 0.84 * (c.p / P.pRel)) * (1 + 1.5 * (f.cp_int || 0)) : 0, cool = v.ltAux && s.lt.flow > 20 ? P.ua * (1 - 0.95 * (f.cp_cool || 0)) * (c.t - s.lt.tSup) : 0;
  c.qC = Math.max(cool, 0); c.t += ((heat - cool - 35 * (c.t - tER)) / P.C) * dt;
}
