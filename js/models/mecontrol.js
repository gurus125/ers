// Main engine remote control, governor and safety system.
//  - control locations: bridge / engine control room / local (engine side)
//  - automatic start sequence: interlocks -> reversing -> starting air -> fuel -> governor
//  - electronic governor (PI) with scavenge-air and torque fuel limiters, load-up programme,
//    barred speed range, automatic slow-down and shut-down
import { clamp, ramp } from '../core/util.js';
import { TELEGRAPH, TG_STOP } from '../core/plant.js';
import { ME } from './mainengine.js';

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
    tgMismatch: 0, starts: 0, stallT: 0,
  };
}

/** List of conditions that currently block a start. */
function startBlocks(s) {
  const b = [], mec = s.mec;
  if (mec.tgEngaged) b.push('Turning gear engaged');
  if (s.v.meStartV < 0.5) b.push('Main starting valve closed');
  if (s.air.pMe < 12) mec.lowAir = 1; else if (s.air.pMe > 14.5) mec.lowAir = 0;
  if (mec.lowAir) b.push('Starting air pressure low');
  if (s.air.pCtl < 5.5) b.push('Control air pressure low');
  if (!s.v.meCtlAir) b.push('Control air to manoeuvring system shut');
  if (mec.sd) b.push('Shut-down active: ' + mec.sdReason);
  if (mec.emStop) b.push('Emergency stop activated');
  if (s.lo.pIn < 1.6) b.push('Main LO pressure low');
  if (mec.startFail) b.push('Start failure - set lever to STOP to reset');
  if (!s.el.ctl24) b.push('Control voltage 24 V DC lost');
  return b;
}

export function stepMEC(s, dt) {
  const mec = s.mec, me = s.me, C = MEC, al = s.al;
  const rpmAbs = Math.abs(me.rpm);

  // ---- order ----
  let order = mec.loc === 'bridge' ? mec.bridgeOrder : mec.ecrTg;
  // The remote control system is fed from the 24 V DC supply. Without it the levers on the bridge and in
  // the control room are dead: the governor keeps its last speed setting, and the engine can be
  // controlled only from the local stand.
  mec.rcFail = !s.el.ctl24 && mec.loc !== 'local' ? 1 : 0;
  if (mec.rcFail && mec.held !== undefined) order = mec.held; else mec.held = order;
  mec.tgMismatch = mec.loc === 'ecr' && mec.ecrTg !== mec.bridgeOrder ? 1 : 0;
  let target = TELEGRAPH[order].rpm;
  if (target !== 0) target += mec.fine * Math.sign(target);
  if (target > 0) target = clamp(target, 25, 122); else if (target < 0) target = clamp(target, -90, -25);
  let wantDir = Math.sign(target), tAbs = Math.abs(target);
  if (tAbs > C.barLo && tAbs < C.barHi) tAbs = tAbs < 56 ? C.barLo : C.barHi;

  // ---- safety system ----
  if (rpmAbs > C.overspeed && !mec.sd) { mec.sd = 1; mec.sdReason = 'Overspeed'; }
  if (al.sdReq && !mec.sd && mec.state !== 'stop') { mec.sd = 1; mec.sdReason = al.sdReq; }
  if (mec.emStop && !mec.sd) { mec.sd = 1; mec.sdReason = 'Emergency stop'; }
  // shut-down resets with lever in STOP once the cause is gone
  if (mec.sd && order === TG_STOP && !mec.emStop && !al.sdReq && rpmAbs < C.overspeed) { mec.sd = 0; mec.sdReason = ''; }
  if (order === TG_STOP) { mec.startFail = 0; mec.attempts = 0; }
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
  me.startAir = 0;
  let idxCmd = 0;

  // ---- auxiliary blowers ----
  mec.tStop = mec.state === 'stop' ? mec.tStop + dt : 0;
  if (mec.blwAuto) {
    const need = (mec.state !== 'stop' || mec.tStop < 40 || wantDir !== 0) && !mec.sd;
    if (me.pScav < 1.55) mec.blwLatch = 1; else if (me.pScav > 1.72) mec.blwLatch = 0;
    const run = need && mec.blwLatch ? 1 : 0;
    s.m.blw1.cmd = run; s.m.blw2.cmd = run;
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
    mec.limScav = mec.limTq = 0;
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
            if (blOk || mec.t > 8) { mec.dir = wantDir; mec.state = 'air'; mec.t = 0; mec.starts++; }
          }
        } else mec.t = 0;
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
        lim = Math.min(limS, limT);
        mec.gi = clamp(mec.gi + C.ki * err * dt, 0, lim);
        const u = C.kp * err + mec.gi;
        idxCmd = clamp(u, 0, lim);
        mec.limScav = u > limS && limS <= limT ? 1 : 0;
        mec.limTq = u > limT && limT < limS ? 1 : 0;
        // stall detection
        if (rd < 9) { mec.stallT += dt; if (mec.stallT > 5) { mec.state = 'pause'; mec.attempts++; mec.t = 0; mec.stallT = 0; } }
        else mec.stallT = 0;
        break;
      }
    }
  }
  if (mec.sd) idxCmd = 0;
  if (mec.state !== 'run') { mec.limScav = 0; mec.limTq = 0; mec.loadProg = 0; }
  me.idxCmd = idxCmd;
}
