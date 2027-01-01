// Propulsion control of the second ship: starting and stopping the two engines, clutches, combinator, load control, safety system.
//
//  Order        one lever (telegraph) for the thrust. The combinator turns it into a pitch and a shaft speed; in the constant speed mode
//               the shaft stays at 120 r/min (for the shaft generator) and the pitch alone follows the lever.
//  Governors    one for each engine, PI on the speed with limits by starting, by the charge air pressure and by the safety system. Two
//               engines on one gear have one speed: the load is shared by comparing their racks.
//  Load control the permitted load of an engine depends on its speed (load diagram). Above it, or above what the load programme has
//               released so far, the pitch is taken back. That also carries one engine through when the other one is lost.
//  Clutching    speed of the engine brought to that of the shaft, pitch at zero if the shaft is at rest or slower than an idling engine, then the clutch is filled.
//  Safety       load reduction to 50 %, or shut-down with the clutch opened; a shut-down stays until it has been reset by hand.
//  Loss of the remote control (24 V, electronics): pitch and speed stay as they are, the engines can be worked at their own panels and the
//  pitch at the power pack (46 CFR 62.35-5). Programmes, rates and curves are the simulator's own.
import { clamp, ramp, sat01 } from '../core/util.js';
import { TELEGRAPH } from '../core/plant.js';
import { MS } from './msengine.js';
import { GB } from './gearbox.js';
import { CP } from './cpp.js';

export const MC = {
  comb: [[-55, 114], [-49, 102], [-41, 90], [-32, 80], [0, 80], [39, 80], [54, 84], [65, 92], [77, 104], [97, 120]],       // pitch [%] and shaft speed [r/min] for the steps of the telegraph: speeds of the ship as with the first ship's steps
  cons: [[-52, 120], [-40, 120], [-30, 120], [-20, 120], [0, 120], [26, 120], [37, 120], [49, 120], [65, 120], [97, 120]],
  kp: 0.55, ki: 0.42, share: 0.30, rated: 120,
  pre: 0.25, preT: 20, slowAfter: 4 * 3600, warm: 50, warmOil: 40, airMin: 12, tries: 3, cool: 60,
  fire0: 87, syncBand: 14, zero: 4, inT: 40, lrTo: 50, lrPre: 12, lrOut: 66, free: 60, slow: 0.11, fast: 2.5, take: 7, give: 0.9,
};
const newUnit = () => ({ ph: 'stop', t: 0, tr: 0, tries: 0, sd: 0, sdR: '', lr: 0, lrR: '', lrT: 0, lrC: 0, es: 0, loc: 0, lsp: 480, tg: 0, gi: 0, sp: 0, fail: '', block: [], cin: [], seq: 0, seqT: 0, out: 0, want: 0, lim: 0, ready: 0, turn: 0, drop: 0 });
export const newMsCtl = () => ({ mode: 'comb', pOrd: 0, nOrd: 80, n: 80, red: 0, prog: 60, cancel: 0, share: 1, over: 0, lcOn: 0, e: [newUnit(), newUnit()] });

/** Load permitted [%] at an engine speed [r/min]: the load diagram of the engine with a controllable-pitch propeller. */
export const loadLimit = (rpm) => 100 * clamp(rpm / MS.rpmR, 0.3, 1.05) * clamp(0.52 + (0.48 * (rpm - 480)) / 240, 0.3, 1);
/** Pitch [%] and shaft speed [r/min] for an order of the telegraph. */
export const combinator = (mode, i, fine = 0) => { const [p, n] = (mode === 'const' ? MC.cons : MC.comb)[i]; return [p === 0 ? 0 : clamp(p + fine * Math.sign(p), CP.min, CP.max), n]; };
const clutched = (s, i) => s.ms.g.cl[i].lock;

/** What keeps an engine from starting. */
export function startBlock(s, i) {
  const x = s.ms, u = x.c.e[i], a = x.a[i], b = [], k = i + 1;
  if (u.tg) b.push('Turning gear engaged');
  if (u.sd) b.push('Shut-down not reset: ' + u.sdR);
  if (u.es) b.push('Emergency stop pressed');
  if (x.g.cl[i].cmd || x.g.cl[i].p > 1) b.push('Clutch not open');
  if (s.v.meStartV < 0.5) b.push('Main starting air valve shut');
  if (s.air.pMe < MC.airMin) b.push('Starting air pressure low');
  if (a.p < MC.pre) b.push('No pre-lubrication');
  if (a.tHt < 40) b.push('Engine cold: cooling water below 40 °C');
  if (!s.v['msFo' + k]) b.push('Fuel valve of the engine shut');
  if (s.fo.eng.p < 2) b.push('No fuel pressure');
  if (s.dock && s.dock.in) b.push('Ship in dry dock');
  if (!u.loc) { if (s.air.pCtl < 5.5) b.push('Control air pressure low'); if (!s.v.meCtlAir) b.push('Control air to the engines shut'); if (!s.el.ctl24) b.push('Control voltage 24 V DC lost'); if (s.mec.rcDead) b.push('Remote control failed'); }
  return b;
}
/** The shaft stands, or windmills slower than an engine can idle: the clutch then closes with slip against the engine at idling speed. */
const slowShaft = (g) => Math.abs(g.n) * 60 * GB.i < MS.idle - MC.syncBand;
/** What keeps its clutch from closing. */
export function clutchBlock(s, i) {
  const x = s.ms, e = x.e[i], g = x.g, b = [], rest = slowShaft(g);
  if (x.c.e[i].ph !== 'run') b.push('Engine not running');
  if (x.c.e[i].sd) b.push('Shut-down active');
  if (g.pCl < 18) b.push('Clutch oil pressure low');
  if (g.p < GB.pAl) b.push('Gear oil pressure low');
  if (s.v.shBrake) b.push('Shaft brake on');
  if (rest && Math.abs(x.cpp.fb) > MC.zero && !x.cpp.lock) b.push('Pitch not at zero');
  if (rest && e.rpm > 540) b.push('Engine speed above 540 r/min');
  if (x.a[i].tIn < 35) b.push('Oil of the engine below 35 °C');
  return b;
}

// ---------------- operator commands ----------------
/** op: start, stop, estop, unstop, reset, in, out, drop, loc, lup, ldn, tg, lrc, pla, lof (a: engine 1 or 2); mode, share, cancel, ploc, pv, php, lock, gla, gbf, cpf. Returns why not. */
export function msCmd(s, op, a) {
  const x = s.ms; if (!x) return 'not fitted on this ship';
  const c = x.c, i = a === 2 ? 1 : 0, u = c.e[i], e = x.e[i], cl = x.g.cl[i];
  if (['start', 'stop', 'estop', 'unstop', 'reset', 'in', 'out', 'drop', 'loc', 'tg', 'lrc', 'lup', 'ldn', 'pla', 'lof'].includes(op) && a !== 1 && a !== 2) return 'no such engine';
  switch (op) {
    case 'start': { if (u.ph !== 'stop') return 'already running'; const b = startBlock(s, i); if (b.length) return b[0]; u.ph = 'prime'; u.t = 0; u.tries = 0; u.fail = ''; return ''; }
    case 'stop': if (u.ph === 'stop') return 'not running'; u.want = 1; if (u.ph !== 'run') { u.ph = 'stop'; u.want = 0; } return '';
    case 'estop': u.es = 1; u.sd = 1; u.sdR = 'Emergency stop'; return '';
    case 'unstop': u.es = 0; return '';
    case 'reset': if (u.es) return 'pull the emergency stop out first'; if (s.al.ms && s.al.ms.sd[i]) return 'the cause is still there'; if (e.rpm > 20) return 'wait until the engine stands'; u.sd = 0; u.sdR = ''; u.fail = ''; u.drop = 0; return '';
    case 'in': { if (cl.cmd) return 'already ordered'; const b = clutchBlock(s, i); if (b.length) return b[0]; u.seq = 1; u.seqT = 0; u.out = 0; u.fail = ''; u.drop = 0; return ''; }
    case 'out': if (!cl.cmd && !u.seq) return 'clutch is open'; if (u.seq) { u.seq = 0; cl.cmd = 0; return ''; } u.out = 1; return '';
    case 'drop': u.seq = 0; u.out = 0; cl.cmd = 0; return '';
    case 'loc': u.loc = u.loc ? 0 : 1; u.lsp = clamp(Math.round(e.rpm), 480, 720); return '';
    case 'lup': case 'ldn': if (!u.loc) return 'engine under remote control'; u.lsp = clamp(u.lsp + (op === 'lup' ? 10 : -10), 440, 740); return '';
    case 'tg': if (!u.tg && e.rpm > 0.5) return 'the engine turns'; if (!u.tg && cl.p > 0.5) return 'clutch not open'; u.tg = u.tg ? 0 : 1; if (!u.tg) s.m['mtg' + a].cmd = 0; return '';
    case 'lrc': if (!u.lr && !u.lrT) return 'no load reduction'; u.lrC = 1; u.lr = 0; return '';
    case 'mode': if (a !== 'comb' && a !== 'const') return 'no such mode'; if (a === 'comb' && s.el.sg.cb) return 'shaft generator connected'; c.mode = a; return '';
    case 'share': c.share = c.share ? 0 : 1; return '';
    case 'cancel': c.cancel = c.cancel ? 0 : 1; return '';
    case 'ploc': x.cpp.loc = x.cpp.loc ? 0 : 1; x.cpp.hand = 0; return '';
    case 'pv': if (!x.cpp.loc) return 'pitch under remote control'; x.cpp.hand = a > 0 ? 1 : a < 0 ? -1 : 0; return '';
    case 'php': if (a && Math.abs(x.g.n) > 0.05) return 'the shaft turns'; if (a && !x.cpp.loc) return 'set the valves to hand first'; x.cpp.hp = a > 0 ? 1 : a < 0 ? -1 : 0; return '';
    case 'lock': if (!x.cpp.lock && Math.abs(x.g.n) > 0.02) return 'the shaft turns'; if (!x.cpp.lock && Math.abs(x.cpp.pct - CP.lock) > 2) return `pitch not at ${CP.lock} %`; x.cpp.lock = x.cpp.lock ? 0 : 1; x.cpp.hp = 0; return '';
    case 'pla': x.plA[i] = x.plA[i] ? 0 : 1; if (!x.plA[i]) s.m['mpl' + a].cmd = 0; return '';                         // pre-lubrication automatic or off
    case 'lof': x.a[i].side = 1 - x.a[i].side; return '';                                                          // duplex filters: the other side into service
    case 'gbf': x.g.side = 1 - x.g.side; return '';
    case 'cpf': x.cpp.side = 1 - x.cpp.side; return '';
    case 'gla': x.g.auto = x.g.auto ? 0 : 1; if (!x.g.auto) s.m.glp.cmd = 0; return '';
    default: return 'unknown operation';
  }
}

/** Orders, sequences, governors, load control and safety of both engines, one step. */
export function stepMsCtl(s, dt, log = () => {}) {
  const x = s.ms, c = x.c, g = x.g, p = x.cpp, mec = s.mec, al = s.al.ms || { sd: ['', ''], lr: ['', ''] }, K = MC;
  // ---- who orders, and what ----
  mec.rcDead = !s.el.ctl24 || s.f.me_rc_fail ? 1 : 0; mec.rcFail = mec.rcDead;
  let order = mec.loc === 'bridge' ? mec.bridgeOrder : mec.ecrTg, fine = mec.fine;
  if (mec.rcDead && mec.held !== undefined) { order = mec.held; fine = mec.heldF || 0; } else { mec.held = order; mec.heldF = fine; }
  mec.tgMismatch = mec.loc !== 'bridge' && mec.ecrTg !== mec.bridgeOrder ? 1 : 0; if (mec.req && mec.req === mec.loc) mec.req = '';
  if (mec.bridgeOrder !== mec.pOrd) { mec.pOrd = mec.bridgeOrder; mec.ordT = 0; mec.ans = 0; } else if (mec.ordT < 99) mec.ordT += dt;
  if (mec.ecrTg !== mec.pTg) mec.ans = 1; mec.pTg = mec.ecrTg;
  const on = [0, 1].filter((i) => clutched(s, i)), drive = on.length && g.n * 60 > 20 ? Math.sign(Math.abs(p.pct) > 6 ? p.pct : 0) : 0, bDir = Math.sign(TELEGRAPH[mec.bridgeOrder].rpm), lDir = mec.loc !== 'bridge' ? Math.sign(TELEGRAPH[mec.ecrTg].rpm) : 0;
  mec.wrongWay = bDir !== 0 && ((lDir !== 0 && lDir !== bDir) || (drive !== 0 && drive !== bDir && mec.ordT > 45)) && (mec.ans || mec.ordT > 10) ? 1 : 0;
  const [pw, nw] = combinator(c.mode, order, fine);
  c.pOrd = pw; c.nOrd = nw;
  if (!mec.rcDead) c.n = on.length ? ramp(c.n, nw, on.length && x.e[on[0]].load > 70 && nw > c.n ? 0.5 : 2.2, dt) : ramp(c.n, c.mode === 'const' ? K.rated : 80, 3, dt);

  // ---- each engine ----
  let over = -99; const mean = on.length ? on.reduce((a, i) => a + x.e[i].rack, 0) / on.length : 0;
  for (let i = 0; i < 2; i++) {
    const u = c.e[i], e = x.e[i], a = x.a[i], cl = g.cl[i], k = i + 1, n = e.rpm, F = (id) => s.f['ms' + k + '_' + id] || 0;
    u.t += dt; e.startAir = 0;
    // safety system
    if (n > MS.rpmSd && !u.sd) { u.sd = 1; u.sdR = 'Overspeed'; log(`ME${k}    Shut-down: overspeed`, 'event'); }
    if (al.sd[i] && !u.sd && u.ph !== 'stop') { u.sd = 1; u.sdR = al.sd[i]; log(`ME${k}    Shut-down: ${u.sdR}`, 'event'); }
    if (u.sd) { if (cl.cmd) { cl.cmd = 0; log(`ME${k}    Clutch opened by the shut-down`, 'event'); } u.seq = 0; u.out = 0; u.want = 0; if (u.ph !== 'stop') { u.ph = 'stop'; u.t = 0; } }
    if (al.lr[i] && u.ph === 'run') { u.lrT += dt; u.lrR = al.lr[i]; if (u.lrT > K.lrPre && !u.lrC && !u.lr) { u.lr = 1; log(`ME${k}    Load reduction to ${K.lrTo} %: ${u.lrR}`, 'event'); } }
    else { u.lrT = 0; if (!al.lr[i]) { u.lrC = 0; if (u.lr && (Math.abs(pw) <= K.lrOut || u.ph !== 'run')) { u.lr = 0; log(`ME${k}    Load reduction ended`, 'event'); } if (!u.lr) u.lrR = ''; } }      // it stays until the cause has gone and the order is at HALF or below, or until it is cancelled
    u.block = u.ph === 'stop' ? startBlock(s, i) : []; u.cin = cl.cmd ? [] : clutchBlock(s, i);
    u.ready = u.ph === 'stop' && !u.block.length && a.tHt >= K.warm && a.tIn >= K.warmOil ? 1 : 0;
    // starting
    let fuelOn = 0;
    if (u.ph === 'prime') { if (startBlock(s, i).length) { u.fail = startBlock(s, i)[0]; u.ph = 'stop'; } else if (u.t > 3) { u.ph = e.still > K.slowAfter ? 'slow' : 'air'; u.t = 0; u.turn = 0; } }
    if (u.ph === 'slow') { e.startAir = n < 12 ? 1 : 0; u.turn += (n / 60) * dt; if (u.turn > 2) { u.ph = 'air'; u.t = 0; } else if (u.t > 20) { u.ph = 'stop'; u.fail = 'Slow turning failed'; log(`ME${k}    Slow turning failed`, 'event'); } }
    if (u.ph === 'air') { e.startAir = 1; if (n > K.fire0) { u.ph = 'fire'; u.t = 0; } else if (u.t > 6) { u.tries++; u.t = 0; u.ph = u.tries < K.tries ? 'wait' : 'stop'; if (u.ph === 'stop') { u.fail = 'Start failure'; log(`ME${k}    Start failure after ${u.tries} attempts`, 'event'); } } }
    if (u.ph === 'wait' && u.t > 5) { u.ph = 'air'; u.t = 0; }
    if (u.ph === 'fire') { fuelOn = 1; u.sp = MS.idle; e.startAir = n < MS.airCut && u.t < 4 ? 1 : 0; if (n > 420) { u.ph = 'run'; u.t = 0; u.sp = n; u.gi = e.rack; e.starts++; log(`ME${k}    Engine started`, 'event'); } else if (u.t > 12) { u.tries++; u.t = 0; u.ph = u.tries < K.tries ? 'wait' : 'stop'; if (u.ph === 'stop') { u.fail = 'Start failure'; log(`ME${k}    Start failure after ${u.tries} attempts`, 'event'); } } }
    if (u.ph === 'run') { fuelOn = 1; if (n < 200 && u.t > 5) { u.ph = 'stop'; u.fail = 'Engine stalled'; cl.cmd = 0; u.seq = 0; log(`ME${k}    Engine stalled`, 'event'); fuelOn = 0; } }
    // stopping: unload, open the clutch, run without load, stop
    if (u.want && u.ph === 'run') { if (cl.cmd) { u.out = 1; u.t = 0; } else if (u.t > K.cool) { u.ph = 'stop'; u.t = 0; u.want = 0; log(`ME${k}    Engine stopped`, 'event'); } }
    // clutch
    const shaft = g.n * 60 * GB.i, rest = slowShaft(g);
    if (u.seq === 1) { u.seqT += dt; const b = clutchBlock(s, i); if (b.length && u.seqT > 2) { u.seq = 0; u.fail = 'Clutching in stopped: ' + b[0]; log(`ME${k}    Clutching in stopped: ${b[0]}`, 'event'); } else if (rest ? n < 530 : Math.abs(n - shaft) < K.syncBand) { u.seq = 2; cl.cmd = 1; u.seqT = 0; } else if (u.seqT > K.inT) { u.seq = 0; u.fail = 'Not synchronised in time'; log(`ME${k}    Clutching in stopped: speeds not equal in time`, 'event'); } }
    if (u.seq === 2) { u.seqT += dt; if (cl.lock) { u.seq = 0; log(`ME${k}    Clutched in`, 'event'); } else if (u.seqT > 25) { u.seq = 0; cl.cmd = 0; u.fail = 'Clutch did not take'; log(`ME${k}    Clutch did not take: opened again`, 'event'); } }
    if (u.out) { const alone = on.length < 2; if (!cl.cmd) u.out = 0; else if (e.load < 8 || (alone && Math.abs(p.pct) < 6) || (u.out += dt) > 45) { cl.cmd = 0; u.out = 0; log(`ME${k}    Clutched out`, 'event'); } }
    if (cl.cmd && !u.seq && (cl.slipT > GB.slipT || cl.t > GB.tMax)) { cl.cmd = 0; u.drop = 1; u.fail = 'Clutch slipping: opened'; log(`ME${k}    Clutch slipping: opened by the safety system`, 'event'); }
    if (cl.cmd && g.pCl < GB.pMin && g.pCl > 0 && !u.seq && g.n > 0.2) { cl.lowT = (cl.lowT || 0) + dt; if (cl.lowT > 3) { cl.cmd = 0; u.drop = 1; u.fail = 'Clutch oil pressure lost: opened'; log(`ME${k}    Clutch opened: clutch oil pressure lost`, 'event'); } } else cl.lowT = 0;
    // governor
    const sync = cl.cmd || u.seq ? 1 : 0, want = cl.lock && sync ? c.n * GB.i : u.loc ? u.lsp : !rest && (sync || c.mode === 'const') ? Math.max(shaft, MS.idle) : MS.idle;
    if (!mec.rcDead || u.loc || !cl.lock) u.sp = ramp(u.sp, want, u.seq ? 26 : 16, dt);
    if (fuelOn) {
      const boost = 40 + 72 * sat01((e.pi - 1) / 2.5), cap = u.ph === 'fire' ? MS.rackStart : Math.min(boost, MS.rackMax), lr = u.lr ? K.lrTo * 1.05 * (MS.rpmR / Math.max(n, 300)) * (MS.lhvR / s.fo.eng.lhv) * (n / MS.rpmR) : 999;
      u.lim = Math.min(cap, lr); const both = on.length === 2 && cl.lock;
      let tr = both && !u.out && !c.e[1 - i].out ? K.share * (mean - e.rack + (i ? -1 : 1) * (25 * (s.f.mc_share || 0) + (c.share ? 0 : 8))) : 0;
      if (u.out && both) tr = -7;                                                   // unloading before the clutch opens
      const err = u.sp - n; u.gi = clamp(u.gi + K.ki * (err + tr) * dt, 0, u.lim);
      e.cmd = clamp(K.kp * err + u.gi + (F('gov') ? F('gov') * 9 * Math.sin(s.t * 1.3 + i) : 0), 0, u.lim); u.atLim = e.cmd > u.lim - 0.3 ? 1 : 0;
    } else { e.cmd = 0; u.gi = 0; u.atLim = 0; if (u.ph === 'stop') u.sp = 0; }
    e.open = fuelOn && s.v['msFo' + k] ? 1 : 0;
    if (cl.lock) over = Math.max(over, e.load - Math.min(loadLimit(n), u.lr ? K.lrTo : 101, c.prog), u.atLim && n < u.sp - 6 ? 4 : -99);
  }
  // ---- load programme and load control: the pitch gives way ----
  const top = on.length ? Math.max(...on.map((i) => x.e[i].load)) : 0;
  c.prog = on.length ? clamp(Math.max(ramp(c.prog, 101, c.prog < K.free ? K.fast : c.cancel ? K.fast : top > c.prog - 3 ? K.slow : 0, dt), Math.min(K.free, 101), Math.min(c.prog, top + 4)), 0, 101) : K.free; c.over = over;
  if (on.length && top < c.prog - 12 && c.prog > K.free) c.prog = Math.max(c.prog - 0.5 * dt, K.free);
  const mag = Math.abs(c.pOrd); c.red = on.length ? clamp(over > 0 ? c.red + K.take * clamp(over / 8, 0.05, 2) * dt : over < -1.5 ? c.red - K.give * clamp(-over / 8, 0.1, 1) * dt : c.red, 0, mag) : 0; c.lcOn = c.red > 1.5 ? 1 : 0;
  let pSet = Math.sign(c.pOrd) * Math.max(mag - c.red, 0);
  const closing = c.e.some((u) => u.seq) && Math.abs(g.n) * 60 < 70; if (!on.length || closing) pSet = 0;                          // nothing on the shaft: pitch at zero
  if (c.e.some((u) => u.out && u.out < 40) && on.length === 1) pSet = 0;                                                                 // the last engine is unloaded by the pitch
  if (on.length && g.n * 60 > c.n * 1.05) pSet = p.pct;                                                                                  // the water drives the propeller: wait for the speed to come down
  if (!mec.rcDead) p.ord = pSet;
  // ---- the picture the other parts of the program have of the propulsion ----
  mec.state = on.length ? 'run' : 'stop'; mec.dir = p.pct < -2 ? -1 : 1; mec.sp = on.length ? c.n : 0; mec.sd = 0; mec.sdReason = ''; mec.sld = 0; mec.sldReason = ''; mec.sldT = Math.max(c.e[0].lrT, c.e[1].lrT);
  // shut down: an engine has been stopped and no other one drives. Slowed down: one engine is reduced, or lost while the other one drives
  c.e.forEach((u, i) => {
    const t = u.sd ? `ME${i + 1} shut down: ${u.sdR}` : u.drop ? `ME${i + 1} ${u.fail.charAt(0).toLowerCase()}${u.fail.slice(1)}` : ''; if (t && !on.length && u.sd) { mec.sd = 1; mec.sdReason = mec.sdReason || t; }
    if ((t && on.length) || u.lr) { mec.sld = 1; mec.sldReason = mec.sldReason || t || `ME${i + 1} load reduction: ${u.lrR}`; }
  });
  mec.sldCancel = 0; mec.startFail = c.e.some((u) => u.fail === 'Start failure') ? 1 : 0; mec.tgEngaged = c.e[0].tg && c.e[1].tg ? 1 : 0; mec.blocked = [];
  mec.tStop = c.e.every((u) => u.ph === 'stop') && x.e[0].rpm < 1 && x.e[1].rpm < 1 ? (mec.tStop || 0) + dt : 0;
  mec.loadProg = c.prog < 100 && top > K.free - 2 ? 1 : 0; mec.limScav = mec.limTq = mec.limHyd = 0;
}
