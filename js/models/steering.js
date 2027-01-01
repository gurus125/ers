// Steering gear: four-ram electro-hydraulic gear with two power units.
//
//  Rudder. The water gives a normal force on the rudder blade, N = ½ ρ cN sin δ · A · u², where u is
//  the speed of the water at the rudder: the wake speed of the ship and, added to it, a part of the
//  propeller race (u² = va² + k · 2T / (ρ Ap)). The force acts behind the rudder stock: going ahead
//  its lever grows with the angle, so the torque on the stock rises about with sin² δ and turns the
//  rudder back to midships. Going astern the water meets the trailing edge first, the lever is long
//  and the torque drives the rudder further over.
//
//  Gear. Four rams act on the tiller through a Rapson slide: a pair of rams with the oil pressure
//  difference Δp gives the torque Δp · A · R / cos² δ, more at large angles where the rudder needs
//  it. A variable delivery pump is brought on stroke by the difference between order and rudder
//  angle; the rudder moves as fast as the oil delivered fills the rams, dδ/dt = Q cos² δ / (n A R).
//  The pressure is whatever the torque on the stock asks for; relief valves limit it. With the pump
//  off stroke the oil is shut in and holds the rudder.
//
//  Two systems. In normal service all four rams lie on common pipes and one or both pumps feed them.
//  When the oil level of a running unit falls to low-low the isolating valves divide the gear in two
//  systems of one pump and two rams each; the system that goes on losing oil stops on its level
//  switch and its rams are by-passed. The other one steers with half the torque.
//
//  Areas, deliveries, pressures and settings are the simulator's own, for a ship of this size; the
//  times and tests asked for are those of SOLAS II-1/29 and V/26.
import { clamp, lag } from '../core/util.js';
import { SHIP } from './ship.js';

export const SG = {
  aRud: 37, chord: 4.5,           // rudder area [m2] and mean chord [m]
  cN: 1.92,                       // normal force coefficient per sin(angle)
  lev: 0.23, levAst: 0.44,        // lever of the force behind the stock per chord: ahead × sin(angle); astern
  kRace: 0.5,                     // part of the propeller race the rudder feels
  aRam: 0.02688, rT: 0.55,        // ram area [m2] (185 mm) and tiller radius [m]
  qPump: 1.5e-3,                  // delivery of one pump at full stroke [m3/s] (90 l/min)
  slip: 0.03,                     // internal leakage of a pump at the working pressure, of its delivery
  pWork: 160, pRelief: 200,       // maximum working pressure and relief valve setting [bar]
  pBoost: 6,                      // replenishing pressure with a pump running [bar]
  tFric: 25e3,                    // friction of stock, bearings and rams [Nm]
  band: 1.2, dead: 0.12,          // angle difference for full pump stroke and dead band [deg]
  max: 35, stop: 37,              // largest order and mechanical stops [deg]
  tank: 150, stor: 400,           // oil in a full tank of a power unit and in the storage tank [l]
  fill: 0.5,                      // hand pump from the storage tank [l/s]
  lvlLow: 0.4, lvlLL: 0.2, lvlDry: 0.05,
  leak: 0.09,                     // oil lost through a leak at working pressure [l/s] at full severity
  idle: 1500, cOil: 1.2e6, hOil: 150, tHigh: 70,   // idle loss of a running unit [W], heat capacity [J/K], heat to the room [W/K]
  fltDp: 0.3, fltHigh: 2.0, fltByp: 2.6,           // return filter: clean pressure drop, alarm and by-pass [bar]
  fbErr: 6,                       // error of a drifted feedback transmitter at full severity [deg]
  dYield: 2.5e6, dFree: 1.2e6,    // damping when oil passes the relief valves / when the rams are by-passed [Nm s/rad]
};
const RAD = Math.PI / 180;

/** Speed of the water at the rudder squared [m2/s2]; negative when it comes from astern. */
export function raceSq(s) {
  const v = s.ship.v, T = s.ship.thrust || 0, ap = (Math.PI * SHIP.D * SHIP.D) / 4;
  const race = (SG.kRace * 2 * Math.max(0, T)) / (SHIP.rho * ap);
  if (v >= 0) { const va = v * (1 - SHIP.w); return va * va + race; }
  return race - v * v;
}
/** Torque of the water on the rudder stock [Nm] at the angle [deg]: positive towards larger angles to starboard. */
export function waterTorque(deg, u2) {
  const sn = Math.sin(Math.abs(deg) * RAD), n = 0.5 * SHIP.rho * SG.cN * sn * SG.aRud * Math.abs(u2);
  return u2 >= 0 ? -Math.sign(deg) * n * SG.chord * SG.lev * sn : Math.sign(deg) * n * SG.chord * SG.levAst;
}
/** Torque of the gear per pascal of pressure difference [Nm/Pa] with so many pairs of rams. */
export const gearK = (deg, pairs) => (pairs * SG.aRam * SG.rT) / Math.cos(deg * RAD) ** 2;
/** Rudder speed [deg/s] with the delivery q [m3/s] into so many pairs of rams. */
export const rudderRate = (deg, q, pairs) => (pairs > 0 ? (q * Math.cos(deg * RAD) ** 2) / (pairs * SG.aRam * SG.rT) / RAD : 0);
/** Oil that moves the rudder from one angle to the other [l], four rams. */
export const sweptOil = (a, b) => 2 * SG.aRam * SG.rT * Math.abs(Math.tan(b * RAD) - Math.tan(a * RAD)) * 1000;

export const newSteering = () => ({
  rudder: 0, cmd: 0, helm: 0, src: 'auto', course: 90, local: 0, localCmd: 0, pOil: 0, tank: 0.8, devT: 0, rate: 0,
  t1: 0.8, t2: 0.8, stor: SG.stor, fill: 0, iso: 0, pA: 0, pB: 0, dp: 0, u: 0, pairs: 2, torque: 0, tqMax: 0, ovl: 0, ovlT: 0,
  tOil: 25, flt: 0, air: 0, vent: 0, q: 0, u2: 0, free: 0, sw0: 0, swSide: 0, swT: 0, swP: 0,
});
/** States saved before this model: the one tank becomes two. */
export function upgradeSteering(s) {
  const g = s.sg, n = newSteering();
  if (g.t1 === undefined) { g.t1 = g.t2 = g.tank; }
  for (const k of Object.keys(n)) if (g[k] === undefined) g[k] = n[k];
}

export function stepSteering(s, dt) {
  const sg = s.sg, m = s.m, f = s.f, env = s.env;
  // ---- the order: autopilot (course keeping) or helm
  if (sg.src === 'auto') {
    let e = sg.course - s.ship.heading; e = ((e + 540) % 360) - 180;
    sg.cmd = clamp(1.6 * e - 22 * s.ship.rot + 2.0 * env.weather * Math.sin(s.t / 9) * Math.sin(s.t / 3.7), -SG.max, SG.max);
  } else sg.cmd = clamp(sg.helm, -SG.max, SG.max);

  // ---- oil: tanks, leaks, the isolating system
  const lvl = [sg.t1, sg.t2], mot = [m.sgp1, m.sgp2];
  for (let i = 0; i < 2; i++) if (mot[i].on && lvl[i] < SG.lvlDry) { mot[i].trip = 1; mot[i].on = 0; }   // level switch: the pump must not run dry
  const run = [mot[0].on ? 1 : 0, mot[1].on ? 1 : 0], nRun = run[0] + run[1];
  if (!sg.iso && ((run[0] && lvl[0] < SG.lvlLL) || (run[1] && lvl[1] < SG.lvlLL))) {
    sg.iso = 1;                                                           // divide the gear, start the other unit
    for (let i = 0; i < 2; i++) if (!mot[i].cmd && !mot[i].trip && !mot[i].iso && lvl[i] > SG.lvlDry) { mot[i].cmd = 1; mot[i].stby = 0; }
  }
  const pLk = 0.4 + 0.6 * Math.min(1, Math.max(sg.pA, sg.pB) / 60);
  const lk = [(f.sg_leak || 0) * SG.leak * pLk, (f.sg_leak2 || 0) * SG.leak * pLk];
  if (sg.iso) { for (let i = 0; i < 2; i++) if (run[i]) lvl[i] -= (lk[i] * dt) / SG.tank; }
  else if (nRun) { const each = ((lk[0] + lk[1]) * dt) / SG.tank / nRun; for (let i = 0; i < 2; i++) if (run[i]) lvl[i] -= each; }
  if (sg.fill && sg.stor > 0 && lvl[sg.fill - 1] < 0.9) { const d = Math.min(SG.fill * dt, sg.stor); sg.stor -= d; lvl[sg.fill - 1] += d / SG.tank; }
  else if (sg.fill && (sg.stor <= 0 || lvl[sg.fill - 1] >= 0.9)) sg.fill = 0;
  sg.t1 = clamp(lvl[0], 0, 1); sg.t2 = clamp(lvl[1], 0, 1); sg.tank = Math.min(sg.t1, sg.t2);

  // ---- which rams work
  const act = [run[0] && sg.t1 >= SG.lvlDry ? 1 : 0, run[1] && sg.t2 >= SG.lvlDry ? 1 : 0];
  const pairs = sg.iso ? act[0] + act[1] : 2;                             // divided: the rams of a stopped system are by-passed
  const nPump = act[0] + act[1];
  sg.pairs = pairs; sg.free = pairs === 0 ? 1 : 0;

  // ---- air in the oil
  if ((f.sg_air || 0) > 0) sg.air = Math.max(sg.air, 0.8 * f.sg_air);
  if (sg.vent && nPump && !f.sg_air) sg.air = Math.max(0, sg.air - (Math.abs(sg.rate) * dt) / 140);   // two sweeps from side to side with the vents open

  // ---- torque on the stock
  const u2 = raceSq(s); sg.u2 = u2;
  const sea = env.weather * 60e3 * Math.sin(s.t / 3.1) * Math.sin(s.t / 7.3) * Math.min(1.5, Math.abs(u2) / 55);
  const mw = waterTorque(sg.rudder, u2) + sea;                            // on the rudder, positive to starboard
  const pCap = SG.pRelief * 1e5 * (1 - 0.55 * (f.sg_relief || 0));
  sg.torque = -mw; sg.tqMax = pCap * gearK(sg.rudder, Math.max(pairs, 0));

  // ---- pump stroke: follow-up control from the bridge, or the push buttons at the gear
  let u = 0;
  if (!sg.local) sg.localCmd = 0;                       // nobody holds a push button at the gear any more
  if (sg.local) u = sg.localCmd;
  else if (!f.sg_ctl_fail) {
    const seen = sg.rudder + SG.fbErr * (f.sg_fb || 0), e = sg.cmd - seen, dead = SG.dead * (1 + 6 * sg.air);
    u = Math.abs(e) < dead ? 0 : clamp(e / SG.band, -1, 1);
  }
  sg.u = sg.air > 0.02 ? lag(sg.u, u, 2.5 * sg.air, dt) : u;              // air makes the oil a spring: the gear answers late and overshoots
  u = Math.abs(sg.u) < 0.02 ? 0 : sg.u;
  if ((u > 0 && sg.rudder >= SG.max && !sg.local) || (u > 0 && sg.rudder >= SG.stop)) u = 0;
  if ((u < 0 && sg.rudder <= -SG.max && !sg.local) || (u < 0 && sg.rudder <= -SG.stop)) u = 0;

  // ---- movement
  let w = 0, dp = 0, ovl = 0, qRelief = 0, qUse = 0;
  if (pairs === 0) {                                                      // no oil behind the rams: the water moves the rudder
    const ex = Math.abs(mw) - SG.tFric; if (ex > 0) w = (Math.sign(mw) * ex) / SG.dFree / RAD;
    w = clamp(w, -8, 8);
  } else {
    const k = gearK(sg.rudder, pairs), d = Math.sign(u);
    const hold = Math.max(0, Math.abs(mw) - SG.tFric);                    // friction helps to hold
    if (d !== 0 && nPump) {
      const need = (-mw + d * SG.tFric) / k;                              // pressure difference to move that way [Pa]
      if (d * need > pCap) { ovl = 1; dp = d * pCap; qRelief = Math.abs(u) * SG.qPump * nPump; }
      else {
        const load = Math.max(0, d * need) / (SG.pWork * 1e5);
        const q = Math.abs(u) * SG.qPump * nPump * (1 - 0.7 * (f.sg_slow || 0)) * Math.max(0, 1 - (SG.slip + 0.25 * (f.sg_slow || 0)) * load) * (1 - 0.4 * sg.air);
        w = d * rudderRate(sg.rudder, q, pairs); dp = need; qUse = q;
      }
    } else dp = (-Math.sign(mw) * hold) / k;
    if (hold / k > pCap) {                                                // the rudder is pushed back through the relief valves
      ovl = 1; dp = -Math.sign(mw) * pCap; w = clamp((Math.sign(mw) * (hold - pCap * k)) / SG.dYield / RAD, -6, 6);
    }
  }
  const before = sg.rudder;
  sg.rudder = clamp(sg.rudder + w * dt, -SG.stop, SG.stop); sg.rate = (sg.rudder - before) / dt;
  const pump = nPump ? SG.pBoost : 0, bar = dp / 1e5, jit = sg.air > 0.02 && Math.abs(sg.rate) > 0.05 ? 1 + 0.25 * sg.air * Math.sin(s.t * 5.3) : 1;
  sg.dp = lag(sg.dp, bar * jit, 0.3, dt);
  sg.pA = Math.max(pump, sg.dp); sg.pB = Math.max(pump, -sg.dp);          // A: the side that turns to starboard
  sg.pOil = nPump ? Math.max(sg.pA, sg.pB) : 0;
  sg.q = lag(sg.q, qUse * 60000, 0.3, dt);                                // l/min into the rams
  sg.ovl = ovl; sg.ovlT = ovl ? sg.ovlT + dt : Math.max(0, sg.ovlT - 2 * dt);

  // ---- oil temperature, filter, motor load
  const tRoom = env.tER - 5;
  const work = Math.max(0, Math.sign(u) * dp);                            // the pump works only against the load; a load that drives is held back by throttling
  const heat = nRun * SG.idle + qRelief * Math.abs(dp) + qUse * (work > 0 ? 0.15 * work : Math.abs(dp));
  sg.tOil += ((heat - SG.hOil * (sg.tOil - tRoom)) / SG.cOil) * dt;
  const visc = clamp(50 / Math.max(10, sg.tOil), 0.7, 3);
  sg.flt = lag(sg.flt, nRun ? Math.min(SG.fltByp, SG.fltDp * visc * (0.6 + 0.4 * Math.abs(u)) * (1 + 11 * (f.sg_filter || 0))) : 0, 2, dt);
  const shaft = ((qUse + qRelief) * work) / 0.85 / Math.max(1, nPump);
  for (let i = 0; i < 2; i++) mot[i].lf = clamp((act[i] ? 3000 + shaft : 2000) / 30000, 0.05, 1.15);

  // ---- the clock of the test: from 35° on one side to 30° on the other
  if (Math.abs(sg.rudder) >= 34.5) { sg.sw0 = s.t; sg.swSide = Math.sign(sg.rudder); }
  else if (sg.sw0 && Math.sign(sg.rudder) === -sg.swSide && Math.abs(sg.rudder) >= 30) { sg.swT = s.t - sg.sw0; sg.swP = run[0] + 2 * run[1]; sg.sw0 = 0; }
  else if (sg.sw0 && s.t - sg.sw0 > 300) sg.sw0 = 0;

  // deviation alarm: the rudder is away from the order and not on its way to it
  const coming = Math.sign(sg.cmd - sg.rudder) === Math.sign(sg.rate) && Math.abs(sg.rate) >= 1;
  const dev = Math.abs(sg.cmd - sg.rudder) > 5 && !sg.local && !coming;
  sg.devT = dev ? sg.devT + dt : 0;
}
