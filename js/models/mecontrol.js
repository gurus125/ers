// Main engine remote control, governor and safety system.
//  - control locations: bridge / engine control room / local (engine side)
//  - automatic start sequence: interlocks -> reversing -> starting air -> fuel -> governor
//  - electronic governor (PI) with scavenge-air and torque fuel limiters, load-up programme,
//    barred speed range, automatic slow-down and shut-down
import { clamp, ramp } from '../core/util.js';
import { TELEGRAPH, TG_STOP } from '../core/plant.js';
import { ME } from './mainengine.js';
import { HPS } from './hps.js';
import { SA } from './startair.js';
import { acuOk, ecsBlock } from './ecs.js';

export const MEC = {
  fireRpm: 14, startIdx: 32, kp: 2.2, ki: 0.9,
  barLo: 52, barHi: 60, manRpm: 85, sldRpm: 45,
  overspeed: 131,
};

export function initMEC() {
  return {
    loc: 'ecr', bridgeOrder: TG_STOP, ecrTg: TG_STOP, fine: 0,
    state: 'stop', dir: 1, t: 0, attempts: 0, sp: 0, gi: 0, tStop: 999,
    sd: 0, sdReason: '', sld: 0, sldReason: '', sldT: 0, sldCancel: 0, emStop: 0,
    limScav: 0, limTq: 0, loadProg: 0, cancelLim: 0, startFail: 0, blocked: [],
    tgEngaged: 1, tgDir: 1, localIdx: 0, localDir: 1, localStart: 0, blwAuto: 1, blwLatch: 0,
    tgMismatch: 0, starts: 0, stallT: 0, slowFail: 0, slowOff: 0, slowA: 0, slowN: 0,
    req: '', sub: '', wrongWay: 0, ordT: 99, ans: 0, pOrd: TG_STOP, pTg: TG_STOP, pLd: 1, rcDead: 0, pLoc: 'ecr',
  };
}
/** Parts added to the remote control after a snapshot was saved. */
export function upgradeMEC(mec) {
  if (mec.req === undefined) { mec.req = ''; mec.sub = ''; mec.wrongWay = 0; }
  if (mec.ordT === undefined) { mec.ordT = 99; mec.ans = 0; mec.pOrd = mec.bridgeOrder; mec.pTg = mec.ecrTg; mec.pLd = mec.localDir; mec.rcDead = mec.rcFail ? 1 : 0; mec.pLoc = mec.loc; }
}

/** List of conditions that currently block a start from the control position in use. */
function startBlocks(s) {
  const b = [], mec = s.mec;
  if (mec.tgEngaged) b.push('Turning gear engaged');
  if (s.v.meStartV < 0.5) b.push('Main starting valve closed');
  if (s.air.pMe < 12) mec.lowAir = 1; else if (s.air.pMe > 14.5) mec.lowAir = 0;
  if (mec.lowAir) b.push('Starting air pressure low');
  if (s.hps.p < HPS.pReady - 10) mec.lowHyd = 1; else if (s.hps.p >= HPS.pReady) mec.lowHyd = 0;
  if (mec.lowHyd) b.push('Hydraulic oil pressure low (start-up pump)');
  if (mec.sd) b.push('Shut-down active: ' + mec.sdReason);
  if (mec.emStop) b.push('Emergency stop activated');
  { const x = ecsBlock(s); if (x) b.push(x); }        // the local panel is part of the control system as well
  if (s.dock && s.dock.in) b.push('Ship in dry dock');
  if (mec.loc === 'local') return b;                 // the local stand works without control air, control voltage and remote control
  if (s.air.pCtl < 5.5) b.push('Control air pressure low');
  if (!s.v.meCtlAir) b.push('Control air to manoeuvring system shut');
  if (s.lo.pIn < 1.6) b.push('Main LO pressure low');
  if (mec.startFail) b.push('Start failure - set lever to STOP to reset');
  if (mec.slowFail) b.push('Slow turning failure - set lever to STOP to reset');
  if (!s.el.ctl24) b.push('Control voltage 24 V DC lost');
  if (s.f.me_rc_fail) b.push('Remote control system failure');
  return b;
}

export function stepMEC(s, dt) {
  const mec = s.mec, me = s.me, C = MEC, al = s.al;
  const rpmAbs = Math.abs(me.rpm);

  // ---- order ----
  // The remote control system needs the 24 V DC supply and its own electronics. Without either the levers on
  // the bridge and in the control room are dead: the governor keeps its last speed setting, and the engine
  // can be controlled only from the local stand.
  // The turning gear pinion can only be brought into mesh with the shaft at rest.
  if (mec.tgEngaged && !mec.pTgE && Math.abs(s.me.rpm) > 1.5) { mec.tgEngaged = 0; mec.note = 'ME     Turning gear NOT engaged: the shaft is turning (wait until it has stopped)'; }
  mec.pTgE = mec.tgEngaged;
  // A failed remote control cannot take the engine back from the local stand either: the change-over is refused.
  mec.rcDead = !s.el.ctl24 || s.f.me_rc_fail ? 1 : 0;
  if (mec.rcDead && mec.loc !== 'local' && mec.pLoc === 'local') mec.loc = 'local';
  mec.pLoc = mec.loc;
  mec.rcFail = mec.rcDead && mec.loc !== 'local' ? 1 : 0;
  let order = mec.loc === 'bridge' ? mec.bridgeOrder : mec.ecrTg;
  let fine = mec.fine;
  if (mec.rcFail && mec.held !== undefined) { order = mec.held; fine = mec.heldF || 0; } else { mec.held = order; mec.heldF = fine; }
  // The telegraph is answered with the lever of the control room, at the local stand with its reply handle.
  mec.tgMismatch = mec.loc !== 'bridge' && mec.ecrTg !== mec.bridgeOrder ? 1 : 0;
  if (mec.req && mec.req === mec.loc) mec.req = '';                 // the control position asked for by the bridge has been given
  // Wrong way: the engine is run, or its levers are set, opposite to the telegraph order of the bridge.
  // The alarm comes at once when the engineers move a lever or start the engine the wrong way, and after
  // 10 s if an order to reverse has simply not been followed.
  if (mec.bridgeOrder !== mec.pOrd) { mec.pOrd = mec.bridgeOrder; mec.ordT = 0; mec.ans = 0; } else if (mec.ordT < 99) mec.ordT += dt;
  if (mec.loc === 'local' ? mec.localDir !== mec.pLd || mec.localStart > 0 : mec.ecrTg !== mec.pTg) mec.ans = 1;
  mec.pTg = mec.ecrTg; mec.pLd = mec.localDir;
  const bDir = Math.sign(TELEGRAPH[mec.bridgeOrder].rpm);
  const lDir = mec.loc === 'local' ? (mec.localIdx > 0 || mec.localStart > 0 ? mec.localDir : 0) : mec.loc === 'ecr' && !mec.rcFail ? Math.sign(TELEGRAPH[mec.ecrTg].rpm) : 0;
  const firing = rpmAbs > 8 && me.idx > 3 ? Math.sign(me.rpm) : 0;
  mec.wrongWay = bDir !== 0 && ((lDir !== 0 && lDir !== bDir) || (firing !== 0 && firing !== bDir)) && (mec.ans || mec.ordT > 10) ? 1 : 0;
  let target = TELEGRAPH[order].rpm;
  if (target !== 0) target += fine * Math.sign(target);
  if (target > 0) target = clamp(target, 25, 122); else if (target < 0) target = clamp(target, -90, -25);
  let wantDir = Math.sign(target), tAbs = Math.abs(target);
  if (tAbs > C.barLo && tAbs < C.barHi) tAbs = tAbs < 56 ? C.barLo : C.barHi;

  // ---- safety system ----
  if (rpmAbs > C.overspeed && !mec.sd) { mec.sd = 1; mec.sdReason = 'Overspeed'; }
  if (al.sdReq && !mec.sd && mec.state !== 'stop') { mec.sd = 1; mec.sdReason = al.sdReq; }
  if (mec.emStop && !mec.sd) { mec.sd = 1; mec.sdReason = 'Emergency stop'; }
  // shut-down resets with lever in STOP once the cause is gone
  if (mec.sd && order === TG_STOP && !mec.emStop && !al.sdReq && rpmAbs < C.overspeed) { mec.sd = 0; mec.sdReason = ''; }
  if (order === TG_STOP) { mec.startFail = 0; mec.attempts = 0; mec.slowFail = 0; }
  // slow-down: pre-warning period, then automatic speed reduction unless cancelled
  if (al.sldReq && mec.state === 'run') {
    mec.sldT += dt; mec.sldReason = al.sldReq;
    if (mec.sldT > 20 && !(mec.sldCancel && al.sldCancellable)) mec.sld = 1;
  } else {
    mec.sldT = 0;
    if (!al.sldReq) { if (mec.sld && tAbs <= C.sldRpm + 1) mec.sld = 0; if (!mec.sld) mec.sldReason = ''; mec.sldCancel = 0; }
  }
  if (mec.sld) tAbs = Math.min(tAbs, C.sldRpm);

  mec.blocked = startBlocks(s);
  me.startAir = 0; me.slow = 0;
  let idxCmd = 0;

  // ---- auxiliary blowers ----
  mec.tStop = mec.state === 'stop' ? mec.tStop + dt : 0;
  if (mec.blwAuto) {
    const need = (mec.state !== 'stop' || mec.tStop < 40 || wantDir !== 0) && !mec.sd;
    if (me.pScav < 1.55) mec.blwLatch = 1; else if (me.pScav > 1.72) mec.blwLatch = 0;
    const run = need && mec.blwLatch ? 1 : 0;
    s.m.blw1.cmd = run && acuOk(s, 0) ? 1 : 0; s.m.blw2.cmd = run && acuOk(s, 1) ? 1 : 0;   // each blower started by its auxiliary control unit
  }

  if (mec.loc === 'local') {
    // ---- emergency control from engine side: direct fuel rack, manual air start ----
    mec.dir = mec.localDir;
    if (mec.localStart > 0) {
      mec.localStart -= dt;
      if (!mec.tgEngaged && s.v.meStartV > 0.5 && !mec.sd) me.startAir = mec.dir;
    }
    idxCmd = mec.sd ? 0 : mec.localIdx;
    if (me.rpm * mec.dir < 8 && !me.startAir) idxCmd = Math.min(idxCmd, me.rpm * mec.dir > 3 ? idxCmd : 0);
    mec.state = idxCmd > 0 && rpmAbs > 8 ? 'run' : 'stop';
    mec.sp = rpmAbs; mec.gi = me.idx;
    mec.limScav = mec.limTq = mec.limHyd = 0;
  } else {
    const rd = me.rpm * mec.dir;          // speed in the commanded direction
    switch (mec.state) {
      case 'stop':
        mec.sp = 0; mec.gi = 0;
        if (wantDir !== 0 && mec.blocked.length === 0) {
          // wait for the shaft to slow down before reversing (braking level)
          if (me.rpm * wantDir > -38) {
            const blOk = s.m.blw1.on || s.m.blw2.on || !mec.blwAuto || me.pScav > 1.5;
            mec.t += dt;
            if (blOk || mec.t > 8) {                          // after a long standstill the engine is first turned once with little air
              mec.dir = wantDir; mec.state = s.sa.tStill > SA.slowAfter && !mec.slowOff ? 'slow' : 'air'; mec.t = 0; mec.slowA = 0; mec.starts++;
            }
          }
        } else mec.t = 0;
        break;
      case 'slow':
        me.startAir = mec.dir; me.slow = 1; mec.t += dt; mec.slowA += Math.abs(me.rpm) * 6 * dt;
        if (wantDir !== mec.dir || mec.sd || mec.blocked.length) { mec.state = 'stop'; mec.t = 0; break; }
        if (mec.slowA >= 360) { mec.state = 'air'; mec.t = 0; }
        else if (mec.t > SA.slowTime) { mec.slowFail = 1; mec.slowN = (mec.slowN || 0) + 1; mec.state = 'stop'; mec.t = 0; }
        break;
      case 'air':
        me.startAir = mec.dir; mec.t += dt;
        if (wantDir !== mec.dir || mec.sd || mec.blocked.length) { mec.state = 'stop'; mec.t = 0; break; }
        if (rd >= C.fireRpm) { mec.state = 'fire'; mec.t = 0; }
        else if (mec.t > 10) { mec.state = 'pause'; mec.t = 0; mec.attempts++; }
        break;
      case 'fire':
        mec.t += dt;
        if (rd < 22 && mec.t < 2.5) me.startAir = mec.dir;
        idxCmd = C.startIdx;
        if (wantDir !== mec.dir || mec.sd) { mec.state = 'stop'; mec.t = 0; break; }
        if (mec.t > 4 && rd > 20) { mec.state = 'run'; mec.sp = Math.max(rd, 25); mec.gi = me.idx; mec.attempts = 0; mec.t = 0; }
        else if (mec.t > 7) { mec.state = 'pause'; mec.t = 0; mec.attempts++; }
        break;
      case 'pause':
        mec.t += dt;
        if (mec.attempts >= 3) { mec.startFail = 1; mec.state = 'stop'; mec.t = 0; }
        else if (mec.t > 4) { mec.state = wantDir === mec.dir ? 'air' : 'stop'; mec.t = 0; }
        break;
      case 'run': {
        if (wantDir !== mec.dir || mec.sd) { mec.state = 'stop'; mec.t = 0; break; }
        // speed set-point ramp with load-up programme above manoeuvring full
        let rate = 1.6; mec.loadProg = 0;
        if (!mec.cancelLim) {
          if (tAbs > mec.sp && mec.sp >= C.manRpm) { rate = 0.06; mec.loadProg = 1; }
          else if (tAbs < mec.sp && mec.sp > C.manRpm && !mec.sld) { rate = 0.12; mec.loadProg = 1; }
        }
        if (mec.sp > C.barLo && mec.sp < C.barHi) rate = 6;       // pass the barred range quickly
        mec.sp = ramp(mec.sp, tAbs, rate, dt);
        // PI governor
        const err = mec.sp - rd;
        let lim = 100;
        const limS = mec.cancelLim ? 100 : 38 + 62 * clamp((me.pScav - 1.0) / 2.0, 0, 1);
        const limT = mec.cancelLim ? 100 : 42 + 58 * clamp(rd / 112, 0, 1);
        const limH = s.hps.lim;                                   // hydraulic power supply: cannot be cancelled
        const limE = s.ep && s.ep.active && !s.ep.override ? s.ep.limIdx : 100;   // the engine power limitation for the EEXI (epl.js): released only by the master or the OICNW
        lim = Math.min(limS, limT, limH, limE);
        mec.gi = clamp(mec.gi + C.ki * err * dt, 0, lim);
        const u = C.kp * err + mec.gi;
        // governor hunting: worn actuator linkage, the fuel rack swings around the position asked for
        const hunt = s.f.me_gov_hunt ? s.f.me_gov_hunt * 11 * Math.sin(s.t * 1.05) : 0;
        idxCmd = clamp(u + hunt, 0, lim);
        mec.limScav = u > limS && limS <= limT ? 1 : 0;
        mec.limEpl = limE < 100 && u > limE - 0.5 && limE <= Math.min(limS, limT, limH) ? 1 : 0;
        mec.limTq = u > limT && limT < limS ? 1 : 0;
        mec.limHyd = u > limH && limH < Math.min(limS, limT) ? 1 : 0;
        // stall detection
        if (rd < 9) { mec.stallT += dt; if (mec.stallT > 5) { mec.state = 'pause'; mec.attempts++; mec.t = 0; mec.stallT = 0; } }
        else mec.stallT = 0;
        break;
      }
    }
  }
  if (mec.sd) idxCmd = 0;
  if (mec.state !== 'run') { mec.limScav = 0; mec.limTq = 0; mec.limHyd = 0; mec.loadProg = 0; mec.limEpl = 0; }
  me.idxCmd = idxCmd;
}
