// Insulation of the electrical systems and the 24 V DC control supply.
//
//  The 450 V and 220 V systems are unearthed (insulated neutral), as usual on tankers: one earth fault
//  does not trip anything, but it must be found before a second one makes a short circuit. Each system
//  has an insulation monitor (megohm meter with alarm) and three earth lamps.
//
//    insulation of a circuit      R(T) = R40 * 0.5 ^ ((T - 40) / 10)      (halves for every 10 K)
//    earth fault                  R_f in parallel, 4 MOhm (beginning) ... 1 kOhm (dead earth)
//    system reading               1 / R_sys = sum of 1 / R of everything connected to the live bars
//
//  A motor is connected only while its contactor is closed, so a fault in a standing motor does not
//  show on the monitor: it appears when the motor starts. Faults are traced by taking circuits off one
//  at a time and confirmed with the portable insulation tester (500 V DC) on the isolated circuit.
//
//  24 V DC: battery sized for half an hour of the control load, charger fed from the emergency
//  switchboard, earth fault monitoring of both poles.
import { clamp, lag } from '../core/util.js';
import { MOTORS, FEEDERS, LIGHTING, motorIds } from '../core/plant.js';
import { fits } from '../core/ships.js';
import { faultedCircuit } from './shortcircuit.js';

export const INS = {
  alarm: 0.5,                    // MOhm, alarm setting of the 450 V and 220 V insulation monitors
  alarm24: 0.05,                 // MOhm, 24 V DC earth fault monitor
  cables450: 60, cables220: 40,  // MOhm, bars, cables and control gear always connected
  r24: 5,                        // MOhm, healthy 24 V DC distribution
  megMax: 2000,                  // MOhm, end of scale of the insulation tester
  tTest: 60,                     // s, duration of a test (one-minute reading)
  minOk: 1,                      // MOhm, customary minimum for 450 V equipment at working temperature
  iLoad: 38,                     // A, 24 V DC load of consoles, alarm and safety systems
  vLow: 23.5,                    // V, battery voltage low alarm
  tBatt: 120,                    // s, shortest discharge that counts as a test of the battery supply
};

const hash = (id) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
const phase = (id) => Math.floor(hash(id + '~ph') * 3);

/**
 * Every circuit that can be taken off, isolated and tested.
 * sys 450 / 220: system whose monitor sees it; kind: motor, feeder, light, stator, rotor.
 */
export const CIRCUITS = {};
for (const id in MOTORS) { CIRCUITS[id] = { name: MOTORS[id].name, sys: 450, kind: 'motor', r40: 2000 + 8000 * hash(id), ph: phase(id) }; if (MOTORS[id].ship) CIRCUITS[id].ship = MOTORS[id].ship; }
for (const [id, r] of [['light', 100], ['galley', 20], ['deck', 15], ['nav', 40], ['emlt', 40]]) CIRCUITS[id] = { name: FEEDERS[id].name, sys: 450, kind: 'feeder', r40: r, ph: phase(id) };
for (const id in LIGHTING) CIRCUITS[id] = { name: LIGHTING[id].name, sys: 220, kind: 'light', r40: LIGHTING[id].r, ph: phase(id) };
for (let k = 1; k <= 3; k++) {
  CIRCUITS['dg' + k] = { name: `DG${k} stator winding`, sys: 450, kind: 'stator', gen: k - 1, r40: 500 + 400 * hash('dg' + k), ph: phase('dg' + k) };
  CIRCUITS['dg' + k + 'r'] = { name: `DG${k} rotor and exciter`, sys: 0, kind: 'rotor', gen: k - 1, r40: 200 + 200 * hash('dgr' + k), ph: 0 };
}

export function initInsul(s) {
  s.ins = {
    r450: 3, r220: 3, r24: INS.r24, ph450: -1, ph220: -1, lamp450: 1, lamp220: 1, pol24: 0, acc: 1,
    tw: {},                                          // winding temperatures of the motors
    mg: { sel: '', cmd: '', on: 0, t: 0, r: 0, r15: 0, r60: 0, msg: '' },      // insulation tester
    tested: {},                                      // last one-minute reading per circuit
    unsafe: 0,                                       // tests attempted on circuits that were not isolated
  };
  for (const id of motorIds(s)) s.ins.tw[id] = s.env.tER + (s.m[id] && s.m[id].on ? 40 : 5);
}

/** Temperature of the insulation of a circuit [C]. */
export function circuitTemp(s, id) {
  const C = CIRCUITS[id];
  if (C.kind === 'motor') return s.ins.tw[id];
  if (C.kind === 'stator' || C.kind === 'rotor') return s.el.gen[C.gen].tW;
  return s.env.tER;
}
/** Insulation resistance to earth of one circuit [MOhm], with its earth fault if any. */
export function circuitR(s, id) {
  const C = CIRCUITS[id];
  const healthy = C.r40 * Math.pow(0.5, (circuitTemp(s, id) - 40) / 10);
  if (faultedCircuit(s) === id) return 0.001;                                                     // burnt out by a short circuit (shortcircuit.js)
  const sev = s.f['ef_' + id] || 0;
  if (!sev) return healthy;
  const rf = 4 * (1 - sev) ** 3 + 0.001;
  return 1 / (1 / healthy + 1 / rf);
}
/** True while the circuit is connected to live bars (seen by the insulation monitor). */
export function connected(s, id) {
  const C = CIRCUITS[id], el = s.el;
  if (C.kind === 'motor') return !!s.m[id].on;
  if (C.kind === 'stator') return !!el.gen[C.gen].cb;
  if (C.kind === 'rotor') return false;
  if (C.kind === 'light') return !!(el.bus.live && el.fb.light !== 0 && el.fb[id] !== 0);
  const D = FEEDERS[id];
  if (el.fb[id] === 0) return false;
  if (D.bus === 'esb') return !!(el.esb.live && el.esb.src === 'msb');     // the monitor is on the main switchboard
  if (D.ne === 1 && !el.ne1) return false;
  if (D.ne === 2 && !el.ne2) return false;
  return !!el.bus.live;
}
/** Why a circuit may not be tested ('' = isolated, locked off and safe to test). */
export function notIsolated(s, id) {
  const C = CIRCUITS[id], el = s.el;
  if (!C) return 'no circuit selected';
  if (C.kind === 'motor') {
    const m = s.m[id];
    if (m.on) return 'the motor is running - the circuit is live';
    if (!m.iso) return 'the starter is not isolated and locked off (the motor can start)';
    return '';
  }
  if (C.kind === 'stator' || C.kind === 'rotor') {
    const g = el.gen[C.gen];
    if (g.phase !== 'stop' || g.n > 0.02) return 'the generator is running';
    if (g.cb) return 'the generator breaker is closed';
    if (!g.iso) return 'the generator is not isolated and locked off (it can be started)';
    return '';
  }
  if (C.kind === 'light') return el.fb[id] !== 0 && el.fb.light !== 0 ? 'the circuit breaker is closed - the circuit is live' : '';
  return el.fb[id] !== 0 ? 'the feeder breaker is closed - the circuit is live' : '';
}

function monitors(s) {
  const ins = s.ins, el = s.el;
  let g450 = 1 / INS.cables450, g220 = 1 / INS.cables220, low450 = 1e9, low220 = 1e9, ph450 = -1, ph220 = -1;
  for (const id in CIRCUITS) {
    const C = CIRCUITS[id]; if (!fits(C, s)) continue;
    if (!C.sys || !connected(s, id)) continue;
    const r = circuitR(s, id);
    if (C.sys === 450) { g450 += 1 / r; if (r < low450) { low450 = r; ph450 = C.ph; } }
    else { g220 += 1 / r; if (r < low220) { low220 = r; ph220 = C.ph; } }
  }
  const live220 = el.bus.live && el.fb.light !== 0;
  ins.r450 = el.bus.live ? 1 / g450 : 0;
  ins.r220 = live220 ? 1 / g220 : 0;
  // earth lamps: the lamp of the faulty phase goes dim with a low-resistance fault, the other two brighten
  ins.ph450 = el.bus.live && low450 < 1 ? ph450 : -1; ins.lamp450 = ins.ph450 >= 0 ? low450 / (low450 + 0.02) : 1;
  ins.ph220 = live220 && low220 < 1 ? ph220 : -1; ins.lamp220 = ins.ph220 >= 0 ? low220 / (low220 + 0.02) : 1;
  const sev = s.f.ef_24v || 0;
  ins.r24 = sev ? 1 / (1 / INS.r24 + 1 / (4 * (1 - sev) ** 3 + 0.001)) : INS.r24;
  ins.pol24 = sev && ins.r24 < 1 ? 1 : 0;                         // the fault is on the positive pole
}

function megger(s, dt, log) {
  const ins = s.ins, mg = ins.mg, C = CIRCUITS[mg.sel];
  if (mg.cmd) {
    if (mg.cmd === 'test') {
      const why = notIsolated(s, mg.sel);
      if (!C) mg.msg = 'Select a circuit';
      else if (why) {
        mg.on = 0; mg.msg = 'TEST REFUSED - ' + why; ins.unsafe++;
        log(`UNSAFE Insulation test attempted on ${C.name}: ${why}`, 'event');
      } else {
        mg.on = 1; mg.t = 0; mg.r = 0; mg.r15 = 0; mg.r60 = 0; mg.msg = '';
        // electronics left connected do not survive 500 V DC
        const g = C.gen !== undefined ? s.el.gen[C.gen] : null;
        if (g && !g.avrOut && !g.avrDmg) {
          g.avrDmg = 1; ins.unsafe++;
          mg.msg = 'AVR DAMAGED: the test voltage was applied with the AVR connected and the rotating diodes not short-circuited';
          log(`UNSAFE DG${C.gen + 1}: insulation test with the AVR connected - AVR and rotating diodes damaged`, 'event');
        }
      }
    } else if (mg.cmd === 'stop') { mg.on = 0; }
    mg.cmd = '';
  }
  if (!mg.on) return;
  const why = notIsolated(s, mg.sel);
  if (why) { mg.on = 0; mg.msg = 'TEST ABORTED - ' + why; ins.unsafe++; log(`UNSAFE Insulation test on ${C.name} interrupted: ${why}`, 'event'); return; }
  mg.t += dt;
  const r = circuitR(s, mg.sel);
  // sound insulation absorbs charge: the reading rises during the first minute; wet or dirty insulation does not
  mg.r = r * (r > 5 ? 1 - 0.45 * Math.exp(-mg.t / 18) : 1);
  if (mg.t >= 15 && !mg.r15) mg.r15 = mg.r;
  if (mg.t >= INS.tTest) {
    mg.r60 = mg.r; mg.on = 0;
    ins.tested[mg.sel] = { r: +mg.r60.toPrecision(4), tw: Math.round(circuitTemp(s, mg.sel)), t: Math.round(s.t) };
    mg.msg = (mg.msg ? mg.msg + ' · ' : '') + 'Test complete, circuit discharged';
    log(`TEST   Insulation of ${C.name}: ${mg.r60 > INS.megMax ? '> ' + INS.megMax : mg.r60 < 10 ? mg.r60.toFixed(2) : mg.r60.toFixed(0)} MOhm at ${Math.round(circuitTemp(s, mg.sel))} C`, 'event');
  }
}

function dc24(s, dt, log) {
  const el = s.el;
  const charging = el.esb.live && el.chg && !s.f.chg_fail;
  if (charging) {
    if (el.dis >= INS.tBatt) {                                    // the battery has carried the load: this is the supply test
      el.btest = { t: Math.round(el.dis), v: +el.vMin.toFixed(1), at: Math.round(s.t) };
      log(`TEST   24 V DC supply: battery carried the load for ${Math.floor(el.dis / 60)} min ${Math.round(el.dis % 60)} s, lowest voltage ${el.vMin.toFixed(1)} V`, 'event');
    }
    el.dis = 0; el.vMin = 99;
    el.batt = clamp(el.batt + 0.002 * dt, 0, 1);
    el.iChg = INS.iLoad + 60 * (1 - el.batt) ** 0.6;             // boost charge after a discharge, then float
    el.v24 = lag(el.v24, 25.4 + 1.8 * el.batt, 4, dt);
  } else {
    if (el.batt > 0) { el.dis += dt; el.vMin = Math.min(el.vMin, el.v24); }
    el.batt = clamp(el.batt - dt / 1800, 0, 1);
    el.iChg = 0;
    el.v24 = lag(el.v24, el.batt > 0 ? 20.6 + 4.9 * Math.sqrt(el.batt) : 0, 4, dt);
  }
  el.iBatt = el.iChg - (el.batt > 0 || charging ? INS.iLoad : 0);
  el.ctl24 = el.batt > 0.05 || charging ? 1 : 0;
}

export function stepInsul(s, dt, log) {
  const ins = s.ins;
  dc24(s, dt, log);
  // winding temperatures and monitor readings change slowly: once per second is enough
  ins.acc += dt;
  if (ins.acc >= 1) {
    const d = ins.acc; ins.acc = 0;
    for (const id of motorIds(s)) {
      const m = s.m[id], lf = m.lf === undefined ? 1 : m.lf;
      if (ins.tw[id] === undefined) ins.tw[id] = s.env.tER;
      const live = MOTORS[id].bus === 'msb' ? s.el.bus.live : s.el.esb.live;
      ins.tw[id] = lag(ins.tw[id], s.env.tER + (m.on ? 22 + 38 * lf * lf : live ? 5 : 0), m.on ? 900 : 2400, d);   // space heater in a standing motor
    }
    monitors(s);
  }
  megger(s, dt, log);
}
