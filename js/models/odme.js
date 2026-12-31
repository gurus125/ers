// The slop tank after crude oil washing and the oil discharge monitoring and control system: the settled water
// decanted overboard through the monitor, the oil content as the interface comes down to the suction, the
// instantaneous rate in litres per nautical mile and the total against the previous cargo, the starting interlock,
// the automatic stop, the recorder and the Oil Record Book.
//
//  Published (paraphrased, cited in the reference data): MARPOL Annex I regulation 34 (discharge of oil from the
//  cargo area of an oil tanker, outside special areas): more than 50 nautical miles from the nearest land, the
//  tanker proceeding en route, the instantaneous rate not exceeding 30 litres per nautical mile, the total not
//  exceeding 1/30 000 of the previous cargo (1/15 000 for tankers delivered before 1979), the monitoring and
//  control system and the slop tank arrangements in operation - and regulation 31 (the ODME) and 32 (the
//  oil/water interface detector): not reproduced. IMO resolution MEPC.108(49), revised guidelines and
//  specifications for oil discharge monitoring and control systems: 2.1 the record of litres per nautical mile and
//  of the total quantity, identifiable by time and date and kept three years; 3.3 the overboard discharge control
//  stops the discharge in alarm conditions; 3.4 the starting interlock prevents the opening of the discharge valve
//  before the system is fully operational; 3.5.1 the control unit receives ppm, flow m³/h, speed, position, GMT
//  and the status of the discharge control; 6.1.4 the parts of the system; 6.2.2 the meter within 10 ppm or
//  10 %, 6.2.5 its response time not exceeding 20 s, 6.2.6 the scale not less than 1 000 ppm; 6.4.4 the flow
//  meter within 10 %; 6.7.1 the control fail-safe - the discharge stops when the system is not in operation, in
//  alarm or failed; 6.8.1 the processor computes the rate and the total from signals at intervals not exceeding
//  five seconds; 6.8.4 the total retained through a power failure; 6.9.2 the data recorded (rate, ppm, total, GMT,
//  speed, position, flow, status, oil type, alarm, failure, override); 6.9.3 recorded at start, stop, every 10 min,
//  on alarm, on restoration, on every change of 10 l/nm, on zero/calibration, on command; 6.10.1 the display;
//  6.11.1 the manual alternatives on failure; 6.12 the alarms stopping the discharge - above 30 l/nm, the total at
//  1/30 000, a failure (power, loss of sample, measuring or recording, a sensor beyond its capacity).
//  The simulator's own: the slop tank, its settling, the entrainment of the oil layer near the suction, the pump,
//  the flushing and zero sequence, the distances.
import { clamp, lag, sat01 } from '../core/util.js';
import { CH } from './cargohyd.js';

export const OD = {
  tank: { cap: 800, area: 40, hSuc: 0.15 },              // the slop tank [m³, m²], the suction height above the bottom [m]
  settle: { tau: 2 * 3600, c0: 180, cInf: 12 },          // dispersed oil in the water phase: from c0 toward cInf with the settling time [ppm]
  entrain: { h: 0.8, ppm: 6000 },                        // the oil layer drawn in when the water above the suction is thinner than h [m]
  pump: { rates: [100, 200, 300], qMax: 300 },           // the stripping/decanting pump [m³/h]
  meter: { tau: 20, scale: 2000, acc: 10 },              // the oil content meter: response 20 s, a 2 000 ppm scale (not less than 1 000), the accuracy 10 ppm or 10 %
  rateLimit: 30, totalFrac: 1 / 30000,                   // litres per nautical mile; of the previous cargo
  landMin: 50, speedMin: 4,                              // nautical miles from the nearest land; "en route" in this plant
  flush: 60, zero: 30,                                   // the start sequence [s]
  rec: { every: 600, step: 10, keep: 200 },              // the recorder: 10 min, every 10 l/nm, entries kept in the state (the ship keeps three years)
  flow: { acc: 0.1 },
};
export const prevCargoOf = () => CH.tanks.reduce((a, t) => a + t.cap, 0);

export function initOdme(s) {
  s.od = { tank: { vW: 520, vO: 48, tSettle: 6 * 3600 }, pump: { on: 0, q: 200 }, ovb: 0, mode: 'off', seq: 0, oilType: 'crude', ppm: 0, ppmTrue: 0, flow: 0, speed: 0, rate: 0, total: 0, limitTotal: prevCargoOf() * (1 / 30000) * 1000,
    alarm: '', fail: '', stopped: 0, override: 0, interface: 0, distLand: 120, special: 0, enRoute: 0, legal: 1, illegal: 0, discharging: 0, dischargedW: 0,
    rec: [], recT: 0, lastRate: 0, orb: [], events: [], prevCargo: prevCargoOf() };
}
export function upgradeOdme(s) { if (!s.od) initOdme(s); }
const note = (s, text, kind, log) => { const x = s.od; x.events.push({ t: s.t, text }); if (x.events.length > 10) x.events.shift(); if (log) log(`ODME ${text}`, kind); };
const record = (s, why) => { const x = s.od; x.rec.push({ clock: Math.round(s.clock), why, rate: +x.rate.toFixed(1), ppm: Math.round(x.ppm), total: Math.round(x.total), speed: +x.speed.toFixed(1), pos: Math.round((s.ship && s.ship.dist) || 0), flow: Math.round(x.flow), status: x.ovb ? 'open' : 'shut', oil: x.oilType, alarm: x.alarm, fail: x.fail, override: x.override ? 'manual' : '' }); if (x.rec.length > OD.rec.keep) x.rec.shift(); x.lastRate = x.rate; };
/** The water above the suction [m] and the interface (oil layer thickness) [m]. */
export const waterHead = (tk) => tk.vW / OD.tank.area - OD.tank.hSuc;
export const oilLayer = (tk) => tk.vO / OD.tank.area;

export function stepOdme(s, dt, log) {
  const x = s.od, f = s.f; if (!x) return;
  const tk = x.tank;
  // ---- the slop tank: the dispersed oil settles out of the water with time
  tk.tSettle += dt; const cDisp = OD.settle.cInf + (OD.settle.c0 - OD.settle.cInf) * Math.exp(-tk.tSettle / OD.settle.tau);
  x.interface = oilLayer(tk);
  // ---- the start sequence of the monitoring system: flushing, zero check, then operational
  if (x.mode === 'flush') { x.seq += dt; if (x.seq >= OD.flush) { x.mode = 'zero'; x.seq = 0; record(s, 'zero'); } }
  else if (x.mode === 'zero') { x.seq += dt; if (x.seq >= OD.zero) { x.mode = 'on'; x.seq = 0; note(s, 'monitoring system operational', 'event', log); } }
  const operational = x.mode === 'on' && !f.od_power;
  // ---- the inputs the control unit receives: speed, position, flow; their failures
  x.speed = f.od_speed ? 0 : s.ship.kn;
  x.enRoute = s.ship.kn > OD.speedMin ? 1 : 0;
  // ---- the discharge: the pump draws from the bottom of the slop tank; overboard only through the open valve
  const qPump = x.pump.on ? x.pump.q : 0;
  const hw = waterHead(tk);
  const ppmTrue = qPump > 0 ? cDisp + OD.entrain.ppm * sat01((OD.entrain.h - hw) / OD.entrain.h) ** 2 : 0;
  x.ppmTrue = ppmTrue;
  const sampleOk = operational && !f.od_sample && qPump > 0;
  x.ppm = lag(x.ppm, sampleOk ? Math.min(OD.meter.scale * 1.2, ppmTrue * (1 - 0.6 * (f.od_meter || 0))) : 0, OD.meter.tau, dt);
  x.flow = f.od_flow ? 0 : qPump;
  x.discharging = x.ovb && qPump > 0 ? 1 : 0;
  // the processor: rate and total (6.8.1), every step is within five seconds
  x.rate = x.discharging && x.speed > 0.1 ? (x.ppm * 1e-6 * x.flow * 1000) / x.speed : x.discharging ? 999 : 0;
  if (x.discharging) {
    const dv = (qPump / 3600) * dt; tk.vW = Math.max(0, tk.vW - dv); x.dischargedW += dv;
    const oilL = ppmTrue * 1e-6 * dv * 1000; x.total += oilL; tk.vO = Math.max(0, tk.vO - oilL / 1000);
  } else if (qPump > 0) { /* recirculated to the slop tank */ }
  // ---- the conditions of the regulation
  x.legal = x.enRoute && x.distLand > OD.landMin && !x.special && operational ? 1 : 0;
  if (x.discharging && !x.legal) x.illegal += dt;
  // ---- failures (6.12.3) and alarms (6.12.1, 6.12.2): the overboard discharge control stops the discharge
  const fail = f.od_power ? 'power failure' : f.od_sample && x.pump.on ? 'loss of sample' : f.od_flow && x.pump.on ? 'flow meter failure' : f.od_speed ? 'speed input lost' : x.ppm > OD.meter.scale ? 'oil content beyond the scale' : '';
  x.fail = x.mode === 'on' ? fail : '';
  let alarm = '';
  if (x.discharging && x.rate > OD.rateLimit && !f.od_power) alarm = `rate ${x.rate.toFixed(0)} l/nm above 30`;
  else if (x.total >= x.limitTotal) alarm = 'total quantity at 1/30 000 of the previous cargo';
  else if (x.fail && x.discharging) alarm = x.fail;
  // the alarm latches (the discharge is prevented throughout the alarm condition, 3.3) until the operator resets it with the condition gone
  if (alarm && !x.alarm) { x.alarm = alarm; note(s, `ALARM ${alarm}`, 'alarm', log); record(s, 'alarm'); if (x.ovb && !x.override) { x.ovb = 0; x.stopped++; note(s, 'overboard discharge stopped by the monitoring system', 'alarm', log); record(s, 'stop'); } }
  x.alarmNow = alarm;
  // fail-safe (6.7.1): the valve does not stay open with the system out of operation
  if (x.ovb && !operational && !x.override) { x.ovb = 0; note(s, 'overboard valve closed: the monitoring system is not in operation', 'alarm', log); record(s, 'stop'); }
  // ---- the recorder (6.9.3): every 10 minutes while discharging, every 10 l/nm of change
  if (x.discharging) { x.recT += dt; if (x.recT >= OD.rec.every) { x.recT = 0; record(s, '10 min'); } else if (Math.abs(x.rate - x.lastRate) >= OD.rec.step) record(s, 'rate change'); }
  if (hw < 0.3 && x.pump.on) { if (!x.ifNoted) { x.ifNoted = 1; note(s, `interface near the suction: ${hw.toFixed(2)} m of water left above it`, 'alarm', log); } } else x.ifNoted = 0;
}

export function odmeAction(s, op, arg) {
  const x = s.od; if (!x) return 'no model';
  if (op === 'start') { if (x.mode !== 'off') return 'the system is already started'; if (s.f.od_power) return 'no power to the monitoring system'; x.mode = 'flush'; x.seq = 0; x.alarm = ''; record(s, 'start-up: flushing'); return ''; }
  if (op === 'stop') { if (x.mode === 'off') return 'the system is off'; x.mode = 'off'; x.seq = 0; if (x.ovb) { x.ovb = 0; record(s, 'stop'); } return ''; }
  if (op === 'ovb') { const open = +arg ? 1 : 0; if (open && x.mode !== 'on' && !x.override) return 'starting interlock: the monitoring system is not fully operational'; if (open && x.alarm && !x.override) return `alarm condition: ${x.alarm}`; if (open && !x.pump.on) return 'start the decanting pump first'; if (x.ovb === open) return ''; x.ovb = open; record(s, open ? 'start' : 'stop'); return ''; }
  if (op === 'pump') { const on = +arg.on ? 1 : 0; const q = +arg.q || x.pump.q; if (!OD.pump.rates.includes(q)) return 'rates 100, 200 or 300 m³/h'; if (on && x.tank.vW < 1) return 'slop tank: no water to decant'; x.pump.on = on; x.pump.q = q; if (!on && x.ovb) { x.ovb = 0; record(s, 'stop'); } return ''; }
  if (op === 'override') { x.override = +arg ? 1 : 0; record(s, x.override ? 'manual override' : 'override ended'); x.orb.push({ clock: Math.round(s.clock), text: x.override ? 'ODME manual override engaged (equipment malfunction): manual observation, calculation and recording in force' : 'ODME manual override ended' }); return ''; }
  if (op === 'oiltype') { if (arg !== 'crude' && arg !== 'product') return 'crude or product'; x.oilType = arg; record(s, 'oil type'); return ''; }
  if (op === 'reset') { if (!x.alarm) return 'no alarm to reset'; if (x.alarmNow) return `the condition persists: ${x.alarmNow}`; if (x.total >= x.limitTotal) return 'the total quantity is at its limit for this voyage'; x.alarm = ''; record(s, 'restored'); x.events.push({ t: s.t, text: 'alarm reset: normal conditions restored' }); return ''; }
  if (op === 'land') { x.distLand = clamp(+arg, 0, 2000); return ''; }
  if (op === 'special') { x.special = +arg ? 1 : 0; return ''; }
  if (op === 'orb') { const text = `Discharge of slop tank water overboard through the ODME: ${x.dischargedW.toFixed(0)} m³ of water, ${x.total.toFixed(0)} litres of oil in total this voyage, ${x.distLand} nm from the nearest land, speed ${x.speed.toFixed(1)} kn, ${x.alarm ? 'stopped by the system (' + x.alarm + ')' : 'no alarm'}`; x.orb.push({ clock: Math.round(s.clock), text }); if (x.orb.length > 12) x.orb.shift(); return ''; }
  if (op === 'record') { record(s, 'manual'); return ''; }
  return 'no such action';
}
