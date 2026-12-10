// Starting air system of the main engine in detail.
//
//  Crank angle. The position of the crankshaft is followed, so that it is known which pistons
//  stand where when the engine has stopped.
//
//  Starting valves. Each cylinder has a starting valve, opened by control air through a
//  solenoid valve that the engine control system times: air is admitted while the piston is on
//  its way down from the top dead centre. With six cylinders the admission periods overlap, so
//  there is always one cylinder that can turn the engine. The torque follows the crank
//  geometry: none at the dead centre, most at about 75 degrees. With a starting valve that does
//  not open there are crank positions from which the engine cannot start.
//
//  Leaking starting valve. With the engine running, combustion gas passes a starting valve that
//  does not close tightly and heats the branch pipe of that cylinder. Starting air admitted
//  into a pipe that hot blows the bursting disc of the branch.
//
//  Slow turning. After a standstill of half an hour the control system first turns the engine
//  once with little air. Liquid in a cylinder stops the engine there and the start is refused,
//  instead of the piston being driven against it by full starting air.
//
//  Water in a cylinder comes, in this plant, from a cracked cover or liner while the jacket
//  water is under pressure and the engine stands (see jacket.js). It leaves through the open
//  indicator cock when the piston comes up.
//
//  The firing order is that of a six cylinder two-stroke engine; that the starting valves are
//  opened by control air through one solenoid valve per cylinder and that the control system
//  turns the engine slowly before a start is the maker's published description. Admission
//  angles, torque shares, times, temperatures and volumes are the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';

export const SA = {
  order: [1, 5, 3, 4, 2, 6],     // firing order
  open: 5, close: 110,           // starting air admitted between these crank angles after the top dead centre [deg]
  lam: 0.25,                     // crank radius / connecting rod length
  slowAfter: 1800,               // standstill after which the engine is turned slowly before a start [s]
  slowRpm: 7,                    // the bore of the slow turning valve lets the engine turn at about this speed [r/min]
  slowFlow: 0.12,                // air through the slow turning valve, share of that of a start
  slowTime: 45,                  // time allowed for one revolution [s]
  vClear: 0.02,                  // compression space of a cylinder [m3]
  vSwept: 0.393,                 // swept volume of a cylinder [m3]
  crack: 0.02e-3,                // water through a cracked cover at full severity with the cooling water pump running, engine stopped [m3/s]
  pRef: 2.5,                     // jacket water pressure at which that much enters [bar]
  ports: [140, 220],             // scavenge ports uncovered between these crank angles: water runs off into the scavenge air box
  lockRpm: 12,                   // above this speed the piston is driven against the water: damage
  tPipeHot: 260,                 // branch pipe of a badly leaking starting valve at full load [deg C]
  tBurst: 120,                   // starting air into a branch pipe hotter than this blows its bursting disc [deg C]
  tauPipe: 300,                  // the pipe warms up and cools down with this time constant [s]
  burstFlow: 2.0,                // air lost through a blown bursting disc while starting air is on, as a share of the flow of a start
};

/** Crank angle of a cylinder [deg after its top dead centre, 0..360) for the angle of cylinder 1. */
export const thetaOf = (phi, cyl) => (((phi - 60 * SA.order.indexOf(cyl)) % 360) + 360) % 360;
/** Torque arm of the gas force for a crank angle [share of the crank radius]. */
export const arm = (th) => { const r = (th * Math.PI) / 180; return Math.sin(r) + (SA.lam / 2) * Math.sin(2 * r); };
/** Is the starting valve of this cylinder open at this crank position, for a start in direction dir (1 ahead, -1 astern)? */
export const valveOpen = (phi, cyl, dir) => { const th = dir >= 0 ? thetaOf(phi, cyl) : 360 - thetaOf(phi, cyl); return th >= SA.open && th <= SA.close; };
/** Sum of the torque arms of the cylinders that admit air; ok[i] false = that valve does not open. */
export function torqueSum(phi, dir, ok) {
  let sum = 0;
  for (let c = 1; c <= 6; c++) if ((!ok || ok[c - 1]) && valveOpen(phi, c, dir)) sum += Math.abs(arm(dir >= 0 ? thetaOf(phi, c) : 360 - thetaOf(phi, c)));
  return sum;
}
/** Mean of that sum over a revolution with all valves working. */
export const TORQUE_MEAN = (() => { let s = 0; for (let a = 0; a < 360; a++) s += torqueSum(a + 0.5, 1, null); return s / 360; })();
/** Volume above the piston [m3] at a crank angle. */
export const cylVolume = (th) => { const r = (th * Math.PI) / 180; return SA.vClear + (SA.vSwept / 2) * (1 - Math.cos(r) + (SA.lam / 2) * Math.sin(r) ** 2); };
/** Crank angle before the top dead centre at which a piston meets this much water [deg], 0 if it passes. */
export function lockAngle(water) {
  if (water <= SA.vClear) return 0;
  let a = 0, b = 180; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (cylVolume(m) < water) a = m; else b = m; }
  return (a + b) / 2;
}

export const newStartAir = () => ({ phi: 37, tStill: 0, water: [0, 0, 0, 0, 0, 0], tPipe: [30, 30, 30, 30, 30, 30], cocks: 0, flame: 0, burst: 0, dmg: 0, lock: 0, out: 0, outTot: 0, f: 0, n: 0, last: 0, m0: 0, on: 0 });

export function upgradeStartAir(s) {
  if (s.sa) return;
  s.sa = newStartAir();
  s.sa.tStill = Math.abs(s.me.rpm) > 2 ? 0 : 600;
  for (let k = 0; k < 6; k++) s.sa.tPipe[k] = s.env.tER;
  const mec = s.mec;
  if (mec.slowFail === undefined) Object.assign(mec, { slowFail: 0, slowOff: 0, slowA: 0, slowN: 0 });
  if (s.me.slow === undefined) s.me.slow = 0;
}

const okList = (f) => [1, 2, 3, 4, 5, 6].map((k) => !f['sav_stuck' + k]);

/**
 * Share of the mean starting air torque at the present crank position (1 on average with all valves
 * working), and of the air flow. Called by the engine model while starting air is admitted.
 */
export function startAirFactor(s, dir) {
  const sa = s.sa, f = s.f, me = s.me;
  // an engine that does not turn takes air only to fill the cylinders that are open, and for what leaks past
  let tq = torqueSum(sa.phi, dir, okList(f)) / TORQUE_MEAN, flow = clamp(Math.abs(me.rpm) / 7.2, 0.2, 1);
  if (me.slow) {                                             // full pressure on the piston at rest, the small bore limits the speed
    const open = f.me_slow_valve ? 0 : 1;
    tq *= open * clamp(1.15 - Math.abs(me.rpm) / SA.slowRpm, 0, 1); flow *= open * SA.slowFlow;
  }
  if (sa.burst) { tq *= 0.3; flow += SA.burstFlow; }
  if (sa.dmg) tq = 0;
  sa.f = tq;
  return { tq, flow };
}

/** One step, after the engine speed of the step is known. */
export function stepStartAir(s, dt, log) {
  const sa = s.sa, me = s.me, f = s.f, ht = s.ht;
  const d = me.rpm * 6 * dt, turning = Math.abs(me.rpm) > 2;
  sa.tStill = turning ? 0 : sa.tStill + dt;

  // ---- water: a cracked cover lets jacket water into the cylinder while the engine stands ----
  const kc = clamp(ht.gasCyl || 5, 1, 6) - 1;
  const leak = f.jw_gas && !turning ? SA.crack * f.jw_gas * sat01(ht.p / SA.pRef) : 0;
  sa.out = 0; sa.lock = 0;
  let stop = false;
  for (let c = 1; c <= 6; c++) {
    let w = sa.water[c - 1] + (c - 1 === kc ? leak * dt : 0);
    if (w > 0) {
      const th = thetaOf(sa.phi, c), v1 = cylVolume(th), v2 = cylVolume(thetaOf(sa.phi + d, c));
      if (th > SA.ports[0] && th < SA.ports[1]) w = Math.max(0, w - 0.001 * dt);
      else if (v2 < v1) {                                    // the piston comes up
        if (sa.cocks) {                                      // what stands on the piston leaves through the open indicator cock
          const out = Math.min(w, Math.max(w - v2, 0) + 0.0005 * Math.abs(d));
          if (out > 0) { w -= out; sa.out = c; sa.outTot += out; }
        } else if (v2 < w) {
          stop = true;
          if (Math.abs(me.rpm) > SA.lockRpm) { if (!sa.dmg) { sa.dmg = c; log(`ME     Heavy knock and the engine stops dead: the piston of cylinder ${c} was driven against liquid`, 'alarm'); } }
          else sa.lock = c;
        }
      }
      if (!stop && Math.abs(me.rpm) > 20) w = Math.max(0, w - 0.002 * dt);      // a running engine blows small amounts out with the exhaust
      if (w < 1e-6 && !(leak > 0 && c - 1 === kc)) w = 0;
    }
    sa.water[c - 1] = Math.min(w, 0.3);
  }
  if (stop || sa.dmg) me.rpm = 0;
  else sa.phi = (((sa.phi + d) % 360) + 360) % 360;

  // ---- branch pipes of the starting air ----
  const firing = Math.abs(me.rpm) > 20 && me.idx > 2;
  for (let c = 1; c <= 6; c++) {
    const lk = f['sav_leak' + c] || 0, cut = me.cyl[c - 1].cut;
    const hot = lk > 0 && firing ? s.env.tER + (SA.tPipeHot - s.env.tER) * Math.sqrt(lk) * (cut ? 0.15 : 0.35 + 0.65 * sat01(me.load / 100)) : s.env.tER;
    sa.tPipe[c - 1] = lag(sa.tPipe[c - 1], hot, SA.tauPipe, dt);
    if (me.startAir && !me.slow && s.air.pMe > 5 && sa.tPipe[c - 1] > SA.tBurst && !sa.burst) { sa.burst = c; log(`ME     Loud report at the engine: bursting disc of the starting air branch pipe of cylinder ${c} blown`, 'alarm'); }
  }

  if (sa.cocks && firing && !sa.flame) { sa.flame = 1; log('ME     Flames and gas from the open indicator cocks: the engine was started on fuel with the cocks open', 'alarm'); }

  // ---- air used by the last start ----
  const mNow = s.air.m1 + s.air.m2;
  if (me.startAir && !sa.on) { sa.on = 1; sa.m0 = mNow; sa.n++; }
  else if (!me.startAir && sa.on) { sa.on = 0; sa.last = Math.max(0, sa.m0 - mNow) / 1.293; }
}
