// Engine power limitation for the EEXI: the overridable limit on the main engine's power, the fuel index limiter in the
// engine control system that holds it, the shaft power from the torque meter beside the engine's own power, the override
// by the master or the officer of the watch with the PIN for the safety of the ship, the power reserve used and recorded
// (position, reason, weather, the power log), the reset and its confirmation, the notification of the Administration and
// the port, the indication when the power exceeds the limit while limited (a malfunction), the defect report.
//
//  Published (paraphrased, cited in the reference data): IMO resolution MEPC.335(76), the 2021 Guidelines on the shaft /
//  engine power limitation system to comply with the EEXI requirements and use of a power reserve - 1.3 / 1.4: an
//  overridable system limiting the shaft or engine power by technical means, overridden only by the master or the
//  officer in charge of the navigational watch for the safety of the ship or saving life at sea; 1.5: the power reserve
//  is the power above the limit, not for normal operation; 2.1.2.2: for an electronically controlled engine a fuel index
//  limiter or a direct limitation of the power in the engine control system that the crew cannot release without the
//  master's or OICNW's permission; 2.1.3: controlled from the bridge where feasible; 2.2.1: non-permanent, released
//  by a deliberate action, the PIN always available; 2.2.2: the control unit informs the master or OICNW clearly when the
//  power exceeds the limit or the system malfunctions; 2.2.4: tamper-proof; 2.2.5: the use of the unlimited mode
//  indicated and recorded (for a shaft system: speed, torque and power recorded constantly in the unlimited mode);
//  3.1: the reserve only for the safety of the ship or saving life (adverse weather, ice, search and rescue, pirates,
//  engine maintenance), without harm to the propeller and shaft; 3.2: every use recorded on the record page of the
//  onboard management manual, signed by the master - the limited and the unlimited power, position and time of the
//  use, the reason, the Beaufort number and wave height or the ice, the evidence, the system's records, position and
//  time of the reactivation; 3.3: an override without use of the reserve recorded in the bridge and engine room logbooks
//  with the power used, and reset as soon as possible; 3.4: the Administration or RO and the port of destination
//  notified without delay; 3.5: the limit reactivated immediately after the risk is past and the reactivation confirmed
//  by the Administration or RO at the earliest opportunity; 3.6: any defect reported; 4.3.2: the manual's contents -
//  the MCR and its speed, the limited power and speed, the method of locking and monitoring, the release procedure,
//  the time to unlimit, the report procedure, the administrator. The simulator's own: the limit at 70 % of MCR, fitted
//  by the instructor (the ship is delivered without it so that the other exercises keep their service power), the
//  limiter's dynamics, the 15 s to unlimit, the PIN, the recorder's minute.
import { clamp, sat01 } from '../core/util.js';
import { ME } from './mainengine.js';

export const EP = {
  limShare: 0.70,                    // the limited power as a share of MCR (own; the EEXI calculation of this ship is not made here)
  mcrKw: 9000, nMcr: 115,            // the rated power [kW] and speed of this engine (the simulator's ship)
  tUnlimit: 15, tRelimit: 60,        // s to release the limiter; s for the limiter to take the power back down
  k: 0.25,                           // index per second per per cent of power over the limit (the limiter's gain)
  over: 2, tOver: 30,                // % above the limit and seconds before the "exceeds the limited power" indication
  rec: 60, recKeep: 240,             // the recorder's interval [s] while unlimited; entries kept
  notifyWithin: 3600,                // s after a reset to notify (3.4 "without delay")
  reasons: ['adverse weather', 'search and rescue', 'avoidance of pirates', 'ice', 'engine maintenance'],
  pin: '2468',                       // the override PIN of this ship (own)
  torqueMeterErr: 0.03,
};
export const pLimKw = () => EP.limShare * EP.mcrKw;

export function initEpl(s) {
  s.ep = { active: 0, override: 0, overrideT: 0, by: '', reason: '', limIdx: 100, binding: 0, pNow: 0, pShaft: 0, torque: 0, rpm: 0, reserveUsed: 0, reserveMax: 0, over: 0, overT: 0, rec: [], recT: 0, log: [], events: [], notified: 1, pendingNotify: 0, confirmed: 1, defectReported: 0, nOverride: 0, pos: '', recorded: 0 };
}
export function upgradeEpl(s) { if (!s.ep) initEpl(s); }
const note = (s, text, kind, log) => { const x = s.ep; x.events.push({ t: s.t, text }); if (x.events.length > 12) x.events.shift(); if (log && kind) log(`Power limitation: ${text}`, kind); };
const posOf = (s) => (s.voy && s.voy.dist !== undefined ? `${s.voy.dist.toFixed(1)} nm run on the passage` : `${(s.t / 3600).toFixed(2)} h into the session`);
/** The Beaufort number that goes with a significant wave height (the usual correspondence, the simulator's own table). */
export const beaufortOf = (hs) => (hs < 0.6 ? 2 : hs < 1.25 ? 3 : hs < 2 ? 4 : hs < 3 ? 5 : hs < 4 ? 6 : hs < 5.5 ? 7 : hs < 7.5 ? 8 : hs < 10 ? 9 : 10);
const weatherOf = (s) => { const hs = s.env && s.env.hs !== undefined ? +s.env.hs.toFixed(1) : 0; return { bf: beaufortOf(hs), hs }; };

export function stepEpl(s, dt, log) {
  const x = s.ep; if (!x || !s.me || !s.mec) return; const f = s.f, me = s.me;
  x.pNow = +(me.power / 1000).toFixed(0); x.rpm = +Math.abs(me.rpm).toFixed(1);
  const sh = s.sft; x.pShaft = sh ? +((sh.power || 0) * (1 - 0.15 * (f.epl_torque || 0))).toFixed(0) : x.pNow; x.torque = sh ? +((sh.torque || 0) * (1 - 0.15 * (f.epl_torque || 0))).toFixed(0) : 0;   // kN·m (the shaft model works in kW)
  const pLim = pLimKw(), overPct = ((x.pNow - pLim) / pLim) * 100;
  // ---- the limiter in the engine control system: the fuel index cap that holds the power at the limit
  if (x.active && !x.override && !(f.epl_limiter > 0)) {
    if (overPct > 0.3) x.limIdx = Math.max(25, x.limIdx - EP.k * overPct * dt);
    else if (overPct < -1.5) x.limIdx = Math.min(100, x.limIdx + EP.k * 0.6 * dt);
  } else x.limIdx = Math.min(100, x.limIdx + (100 / EP.tUnlimit) * dt);
  x.binding = x.active && !x.override && s.mec.limEpl ? 1 : 0;
  // ---- the override: its clock, the reserve used, the recorder (2.2.5)
  if (x.override) {
    x.overrideT += dt;
    if (x.pNow > pLim) { x.reserveUsed += dt; x.reserveMax = Math.max(x.reserveMax, x.pNow); }
    x.recT += dt; if (x.recT >= EP.rec) { x.recT = 0; x.rec.push({ t: Math.round(s.t), rpm: x.rpm, tq: x.torque, p: x.pNow }); if (x.rec.length > EP.recKeep) x.rec.shift(); }
  }
  // ---- the indication: the power above the limit while limited (a malfunction or a tampered limiter, 2.2.2)
  if (x.active && !x.override && overPct > EP.over) { x.overT += dt; if (x.overT >= EP.tOver && !x.over) { x.over = 1; note(s, `POWER EXCEEDS THE LIMITED POWER while limited (${x.pNow} kW against ${pLim} kW): a malfunction of the limiter`, 'alarm', log); } } else { x.overT = 0; if (x.over && !(overPct > EP.over)) x.over = 0; }
  // ---- the notification due after a use of the reserve (3.4)
  if (x.pendingNotify) { x.pendingT = (x.pendingT || 0) + dt; }
}

export function eplAction(s, op, arg, log) {
  const x = s.ep; if (!x) return 'no model';
  if (op === 'override') {
    const { by, reason, pin } = arg || {};
    if (by !== 'master' && by !== 'OICNW') return 'only the master or the officer in charge of the navigational watch may release the limit (1.3)';
    if (!EP.reasons.includes(reason)) return `a reason for the safety of the ship: ${EP.reasons.join(', ')} (3.1)`;
    if (String(pin) !== EP.pin) return 'wrong PIN - the PIN is in the onboard management manual (2.2.1)';
    if (x.override) return 'already unlimited';
    x.override = 1; x.overrideT = 0; x.by = by; x.reason = reason; x.reserveUsed = 0; x.reserveMax = x.pNow; x.rec = []; x.recT = 0; x.nOverride++; x.recorded = 0; x.confirmed = 0; x.notified = 0;
    const w = weatherOf(s); x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), kind: 'override', by, reason, pos: posOf(s), bf: w.bf, hs: w.hs, pLim: pLimKw(), pMax: EP.mcrKw, note: `limit released by the ${by}` }); if (x.log.length > 20) x.log.shift();
    note(s, `limit RELEASED by the ${by} - ${reason}; the power reserve available in ${EP.tUnlimit} s`, 'action', log); return '';
  }
  if (op === 'reset') {
    if (!x.override) return 'the limit is in force';
    const used = x.reserveUsed > 0; x.override = 0; x.overrideT = 0; x.pendingNotify = used ? 1 : 0; x.pendingT = 0; x.notified = used ? 0 : 1; x.confirmed = 0;
    const w = weatherOf(s); x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), kind: 'reset', by: x.by, reason: x.reason, pos: posOf(s), bf: w.bf, hs: w.hs, pLim: pLimKw(), pMax: x.reserveMax, used: Math.round(x.reserveUsed / 60), note: used ? `power reserve used for ${Math.round(x.reserveUsed / 60)} min, up to ${x.reserveMax} kW` : 'override without use of the reserve (3.3): logbooks' }); if (x.log.length > 20) x.log.shift();
    note(s, used ? `limit REACTIVATED after ${Math.round(x.reserveUsed / 60)} min of power reserve (up to ${x.reserveMax} kW): record, notify the Administration/RO and the port, have the reactivation confirmed` : 'limit REACTIVATED - the reserve was not used: the logbooks record the override and the power', 'action', log); return '';
  }
  if (op === 'record') { if (!x.log.length) return 'nothing to record'; x.recorded = 1; x.log[x.log.length - 1].signed = 1; note(s, 'record page of the onboard management manual completed and signed by the master (3.2)', 'action', log); return ''; }
  if (op === 'notify') { if (!x.pendingNotify && x.notified) return 'no use of the reserve to notify'; x.notified = 1; x.pendingNotify = 0; note(s, `Administration/RO and the port of destination notified of the use of the power reserve after ${Math.round((x.pendingT || 0) / 60)} min (3.4)`, 'action', log); return ''; }
  if (op === 'confirm') { if (x.override) return 'the limit is not in force'; if (!x.nOverride) return 'nothing to confirm: the limit has not been released'; x.confirmed = 1; note(s, 'reactivation of the limit confirmed by the RO with the engine power log (3.5)', 'action', log); return ''; }
  if (op === 'defect') { if (!(s.f.epl_limiter > 0 || s.f.epl_torque > 0)) return 'no defect to report'; x.defectReported = 1; note(s, 'defect of the power limitation system reported to the Administration/RO (3.6)', 'action', log); return ''; }
  if (op === 'engage') { x.active = +arg ? 1 : 0; x.override = 0; note(s, x.active ? `engine power limitation FITTED and in force: ${pLimKw()} kW (instructor)` : 'engine power limitation removed (instructor)', 'action', log); return ''; }
  if (op === 'reason') { x.reasonSel = arg; return ''; }
  if (op === 'by') { x.bySel = arg; return ''; }
  return 'no such action';
}
