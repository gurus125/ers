// Fixed fire detection and fire alarm system: an addressable system of six sections with smoke, heat and flame detectors
// and manual call points, the control panel (fire and fault signals, acknowledge, silence, reset, the general alarm two
// minutes after an unacknowledged fire signal), the loop faults a section survives and the ones that lose detectors,
// the two power supplies and the battery, the disconnection of detectors for hot work with the timed restoration and the
// fire patrol, the periodic test of each detector, the nuisance sources (cooking, welding, steam) and the dirty detector,
// the event log. The engine room detectors see the engine room fire model (erfire.js), which takes its zone states from here.
//
//  Published (paraphrased, cited in the reference data): FSS Code chapter 9 as replaced by MSC.311(88) - 2.1.1: the
//  system capable of immediate operation at all times; particular spaces may be disconnected (workshops during hot work)
//  by means that restore the system automatically after a predetermined time, the space manned or patrolled meanwhile,
//  the other detectors operational; 2.1.2: the system controls and monitors the detectors and call points (.1), signals
//  fire and fault conditions to the bridge or the central control station (.2), monitors its power supplies and circuits
//  (.3), may give outputs to fan stops, fire doors, dampers, local application systems and others (.4); 2.1.6: with
//  individually identifiable detectors a fault in a section (power break, short circuit, earth) does not prevent the
//  continued identification of the remaining detectors (.1), the first alarm does not prevent further alarms (.3); 2.2.1:
//  two sources of power with an automatic change-over switch, 2.2.2: enough power for all detectors activated (not
//  more than 100); 2.3.1.2: smoke detectors operate before the smoke density exceeds 12.5 % obscuration per metre and
//  not until it exceeds 2 %; 2.3.1.3: heat detectors operate before 78 °C and not until 54 °C at a rate of rise under
//  1 °C/min; 2.3.1.6: every detector testable and restored without renewing a component; 2.4.1: detectors and call
//  points grouped into sections; 2.4.2.2 table 9.1: 37 m² and 9 m for heat detectors, 74 m² and 11 m for smoke
//  detectors; 2.4.2.4: heat detectors where smoke is normally produced (galleys, drying rooms); 2.5.1.1: a detector or
//  call point gives a visual and audible fire signal at the panel and the indicating units, and an audible fire alarm
//  sounds throughout the crew spaces, control stations and machinery spaces if not acknowledged within 2 min; 2.5.1.2:
//  in cargo ships the panel on the bridge or in the fire control station, 2.5.1.3: an indicating unit on the bridge;
//  2.5.1.5: a single open circuit, a single earth fault and a single wire-to-wire fault give a fault signal distinct
//  from a fire signal; 2.5.1.6: acknowledgement at the panel, the sounders may be silenced, the panel distinguishes
//  normal, alarm, acknowledged, fault and silenced; 2.5.1.7: automatic reset to normal when the conditions clear;
//  2.5.2: detectors periodically tested with suitable equipment. The simulator's own: the sections and their
//  detectors, the thresholds within the certified bands, the nuisance sources, the battery, the isolation timer.
import { clamp, sat01 } from '../core/util.js';
import { ERF, ZONES, SEAT, SPREAD } from './erfire.js';

export const FD = {
  sections: [
    { id: 'S1', name: 'Engine room, lower', det: [['01', 'S', 'Purifier room', 0], ['02', 'H', 'Purifier room', 0], ['03', 'S', 'Generator flat (P)', 1], ['04', 'S', 'Generator flat (S)', 1], ['05', 'H', 'Generator flat', 1], ['06', 'M', 'Call point, ER lower', 0]] },
    { id: 'S2', name: 'Engine room, upper', det: [['01', 'S', 'Main engine cylinder tops', 2], ['02', 'F', 'Main engine cylinder tops', 2], ['03', 'S', 'Boiler flat', 3], ['04', 'H', 'Boiler flat', 3], ['05', 'S', 'Workshop', 4], ['06', 'H', 'Workshop', 4], ['07', 'S', 'Engine casing', 5], ['08', 'H', 'Engine casing', 5], ['09', 'M', 'Call point, ECR', 5]] },
    { id: 'S3', name: 'Accommodation', det: [['01', 'S', 'A deck corridor'], ['02', 'S', 'A deck cabin 12'], ['03', 'S', 'B deck corridor'], ['04', 'S', 'Stairway'], ['05', 'H', 'Drying room'], ['06', 'M', 'Call point, A deck']] },
    { id: 'S4', name: 'Galley, mess, stores', det: [['01', 'H', 'Galley'], ['02', 'S', 'Galley lobby'], ['03', 'S', 'Mess room'], ['04', 'S', 'Provision store'], ['05', 'M', 'Call point, galley']] },
    { id: 'S5', name: 'Control stations', det: [['01', 'S', 'Wheelhouse'], ['02', 'S', 'Engine control room'], ['03', 'S', 'Switchboard room'], ['04', 'S', 'Engine control system room'], ['05', 'M', 'Call point, bridge']] },
    { id: 'S6', name: 'Deck, pump room, stores', det: [['01', 'S', 'Cargo pump room (Ex)'], ['02', 'H', 'Paint locker'], ['03', 'S', 'Deck store'], ['04', 'S', 'Steering gear room'], ['05', 'M', 'Call point, poop deck']] },
  ],
  smoke: { thr: 6, band: [2, 12.5], ambient: 0.5, dirtyRate: 1 / 600, dirtyThr: 0.9, dust: 1.2 },    // obscuration % per metre; the certified band; a dirty detector's threshold falls toward the ambient
  heat: { thr: 64, band: [54, 78], ambient: 28 },                         // degrees
  ga: 120,                                                                // s until the general alarm sounds of itself (2.5.1.1)
  iso: { hours: [1, 2, 4], patrolGrace: 600 },                            // the timed disconnection; the grace before "no patrol" is alarmed
  batt: { standby: 2 / 3600, alarm: 12 / 3600, charge: 15 / 3600, low: 30 }, // % per second
  test: { dur: 20, interval: 720, cycle: 7 },                             // s in alarm under test; hours before a detector's test is overdue; days of the test round
  lost: { S2: ['04', '05', '06'] },                                       // the detectors a wire-to-wire fault isolates in S2
  log: 40,
};
const key = (sec, n) => `${sec}-${n}`;
export const DETS = FD.sections.flatMap((sec) => sec.det.map(([n, type, space, zone]) => ({ id: key(sec.id, n), sec: sec.id, n, type, space, zone: zone === undefined ? -1 : zone })));
export const DET = Object.fromEntries(DETS.map((d) => [d.id, d]));
const OF_SECTION = Object.fromEntries(FD.sections.map((x) => [x.id, DETS.filter((d) => d.sec === x.id)]));
const OF_ZONE = ZONES.map((_, k) => DETS.filter((d) => d.zone === k && d.type !== 'M'));
const TYPE = { S: 'smoke', H: 'heat', F: 'flame', M: 'call point' };
export const typeName = (d) => TYPE[d.type];

export function initFireDet(s) {
  const cal = s.mt && s.mt.h ? s.mt.h.cal : 0;
  s.fd = {
    det: Object.fromEntries(DETS.map((d, i) => [d.id, { st: 0, ack: 0, test: 0, testT: 0, pressed: 0, thr: d.type === 'S' ? FD.smoke.thr : FD.heat.thr, smoke: FD.smoke.ambient, temp: FD.heat.ambient, flame: 0, lastTest: cal - 24 * ((i * 11) % 40), iso: 0, isoT: 0, isoMax: 4 * 3600, nAl: 0 }])),
    sec: Object.fromEntries(FD.sections.map((x) => [x.id, { fault: '', patrol: 0, lostIds: [] }])),
    panel: { fire: 0, newAlarm: 0, tNew: 0, general: 0, silenced: 0, fault: 0, faultAck: 0, testMode: 0, mains: 1, batt: 100, src: 'mains', dead: 0, out: { fans: 0, dampers: 0 }, nGa: 0, nAck: 0 },
    zone: [0, 0, 0, 0, 0, 0], sel: 'S1-01', log: [], events: [], nuisance: 0, nIso: 0,
  };
}
export function upgradeFireDet(s) { if (!s.fd) initFireDet(s); }
const logIt = (s, text, kind, log) => { const x = s.fd; x.log.push({ t: Math.round(s.t), clock: Math.round(s.clock), text }); if (x.log.length > FD.log) x.log.shift(); if (log && kind) log(`Fire detection: ${text}`, kind); };

/** The stimuli a detector sees: the engine room fire model for its zones, the nuisance sources, the ambient. */
function stimulus(s, d) {
  const f = s.f, x = s.fire; let smoke = FD.smoke.ambient, temp = FD.heat.ambient, flame = 0;
  if (d.zone >= 0 && x && x.er > 0 && x.seat) {
    const seatZone = SEAT[x.seat];
    if (d.zone === seatZone) { smoke = FD.smoke.ambient + Math.min(14, (FD.smoke.thr - FD.smoke.ambient) * (x.tFire / ERF.tDet)); temp = 28 + 110 * sat01(x.tFire / 90); flame = x.tFire > 10 ? 1 : 0; }
    else { const thr = SPREAD[x.seat][d.zone]; smoke = 0.5 + 14 * sat01((x.smoke - thr + 0.08) / 0.16); temp = 28 + 20 * sat01(x.smoke / 0.8); }
  }
  if (d.id === 'S4-02' && f.fd_galley) smoke = Math.max(smoke, (s.t % 900) < 600 ? 8 : 1.5);       // cooking smoke that comes and goes
  if (d.id === 'S4-01' && f.fd_galley) temp = Math.max(temp, 45);
  if (d.id === 'S3-05' && f.fd_laundry) temp = Math.max(temp, 72);                                  // a jammed dryer
  if ((d.id === 'S2-05' || d.id === 'S2-06') && f.fd_hotwork) { if (d.id === 'S2-05') smoke = Math.max(smoke, 9); else temp = Math.max(temp, 40); }   // welding in the workshop
  if (d.id === 'S2-05' && f.fd_false) smoke = Math.max(smoke, FD.smoke.ambient + FD.smoke.dust * Math.max(0, Math.sin((2 * Math.PI * (s.t % 240)) / 240)));   // the workshop's dust: nothing to a clean detector
  if (d.id === 'S6-01' && f.fd_prgas) smoke = Math.max(smoke, 7);                                   // an oil mist in the pump room
  return { smoke, temp, flame };
}
const dirtyOf = (s, id) => (id === 'S3-02' && s.f.fd_dirty) || (id === 'S2-05' && s.f.fd_false) ? 1 : 0;

export function stepFireDet(s, dt, log) {
  const x = s.fd; if (!x) return; const f = s.f, p = x.panel, cal = s.mt && s.mt.h ? s.mt.h.cal : 0;
  // ---- the power supplies (2.2.1): the mains, the change-over to the battery, the charger
  const mainsOk = s.el && ((s.el.bus && s.el.bus.live) || (s.el.esb && s.el.esb.live)) && !f.fd_power ? 1 : 0;   // fed from the emergency switchboard (2.2.1)
  p.mains = mainsOk; p.src = mainsOk ? 'mains' : 'battery';
  const inAlarm = p.fire || p.general;
  if (mainsOk) { if (!f.fd_charger) p.batt = Math.min(100, p.batt + FD.batt.charge * dt); } else p.batt = Math.max(0, p.batt - (inAlarm ? FD.batt.alarm : FD.batt.standby) * dt);
  const dead = !mainsOk && p.batt <= 0 ? 1 : 0; if (dead && !p.dead) logIt(s, 'PANEL DEAD: no mains, battery exhausted - no detection anywhere', 'alarm', log); p.dead = dead;
  // ---- the sections' faults (2.5.1.5): what survives and what is lost
  const faults = {
    S1: f.fd_loop ? 'open circuit on the loop: the purifier room detectors not monitored' : '',
    S2: f.fd_short ? 'wire-to-wire fault: detectors 04 to 06 cut off by the short-circuit isolators' : f.fd_open ? 'open circuit (a broken wire): the loop fed from both ends, every detector still identified' : f.fd_loop ? 'open circuit on the loop: the boiler flat detectors not monitored' : '',
    S3: f.fd_earth ? 'earth fault on the section (a conductor touching the structure)' : '',
    S4: '', S5: f.fd_sounder ? 'sounder circuit fault (bridge indicating unit)' : '', S6: '',
  };
  for (const sec of FD.sections) {
    const z = x.sec[sec.id]; const was = z.fault; z.fault = faults[sec.id] || (f.fd_charger && sec.id === 'S5' ? 'battery charger fault: the battery is not being charged' : '');
    if (z.fault && z.fault !== was) { logIt(s, `FAULT ${sec.id} ${sec.name}: ${z.fault}`, 'alarm', log); p.faultAck = 0; }
    z.lostIds = f.fd_short && sec.id === 'S2' ? FD.lost.S2.map((n) => key('S2', n)) : f.fd_loop ? DETS.filter((d) => d.sec === sec.id && (d.zone === 0 || d.zone === 3)).map((d) => d.id) : [];
  }
  p.fault = Object.values(x.sec).some((z) => z.fault) || !mainsOk ? 1 : 0;
  // ---- the detectors
  let anyNew = 0, anyFire = 0, anyEr = 0;
  for (const d of DETS) {
    const q = x.det[d.id], lost = x.sec[d.sec].lostIds.includes(d.id) || dead;
    const st = stimulus(s, d); q.smoke = +st.smoke.toFixed(2); q.temp = +st.temp.toFixed(1); q.flame = st.flame;
    // a dirty smoke detector grows more sensitive until it alarms on the ambient; cleaning (the job) restores it
    if (d.type === 'S') q.thr = d.id === 'S2-05' && f.fd_false ? FD.smoke.dirtyThr : dirtyOf(s, d.id) ? Math.max(FD.smoke.ambient - 0.2, q.thr - FD.smoke.dirtyRate * dt) : FD.smoke.thr;
    // the timed disconnection (2.1.1)
    if (q.iso) { q.isoT += dt; if (q.isoT >= q.isoMax) { q.iso = 0; q.isoT = 0; logIt(s, `${d.id} ${d.space}: detector restored to surveillance by the timer`, 'event', log); } }
    if (q.test) { q.testT += dt; if (q.testT >= FD.test.dur) { q.test = 0; q.testT = 0; q.st = 0; } }
    if (lost) { q.st = 4; continue; }
    if (q.iso) { q.st = 3; continue; }
    const alarm = d.type === 'S' ? st.smoke >= q.thr : d.type === 'H' ? st.temp >= q.thr : d.type === 'F' ? st.flame : q.pressed;
    if (q.test) { q.st = 1; continue; }                                                   // under test: shown, not sounded (test mode)
    if (alarm && q.st !== 1) { q.st = 1; q.ack = 0; q.nAl++; anyNew = 1; p.silenced = 0; logIt(s, `FIRE ${d.id} ${d.space} (${typeName(d)})`, 'alarm', log); if (dirtyOf(s, d.id) || (d.id === 'S4-02' && f.fd_galley) || (d.id === 'S2-05' && f.fd_hotwork)) x.nuisance++; }
    else if (q.st === 4 || q.st === 3) q.st = alarm ? 1 : 0;
    if (q.st === 1) { anyFire = 1; if (d.zone >= 0) anyEr = 1; }
  }
  p.fire = anyFire; p.newAlarm = DETS.some((d) => x.det[d.id].st === 1 && !x.det[d.id].ack && !x.det[d.id].test) ? 1 : 0;
  // the two minutes run from the oldest signal nobody has acknowledged; further detectors of a growing fire do not start them again
  if (p.newAlarm) { p.tNew += dt; if (p.tNew >= FD.ga && !p.general) { p.general = 1; p.nGa++; logIt(s, 'GENERAL ALARM sounded of itself: fire signal not acknowledged within two minutes (2.5.1.1)', 'alarm', log); } } else p.tNew = 0;
  if (!anyFire && p.general) { p.general = 0; logIt(s, 'general alarm stopped: no fire signal remains', 'event', log); }
  p.out.fans = anyEr && !p.testMode ? 1 : 0; p.out.dampers = p.out.fans;
  // ---- the zones for the engine room fire model (erfire.js reads them): 0 normal, 1 fire, 2 not monitored, 3 isolated
  for (let k = 0; k < ZONES.length; k++) {
    const dz = OF_ZONE[k];
    x.zone[k] = dz.some((d) => x.det[d.id].st === 1 && !x.det[d.id].test) ? 1 : dz.every((d) => x.det[d.id].st === 3) ? 3 : dz.some((d) => x.det[d.id].st === 4) || dead ? 2 : 0;
    if (s.fire && s.fire.iso) s.fire.iso[k] = dz.every((d) => x.det[d.id].iso) ? 1 : 0;       // the lamp of the zone switch at the fire control station follows the panel
  }
  // ---- the isolations without a patrol
  for (const sec of FD.sections) { const z = x.sec[sec.id]; let isoT = 0; for (const d of OF_SECTION[sec.id]) if (x.det[d.id].iso) isoT = Math.max(isoT, x.det[d.id].isoT); z.isoNoPatrol = isoT > FD.iso.patrolGrace && !z.patrol ? 1 : 0; if (!OF_SECTION[sec.id].some((d) => x.det[d.id].iso)) z.patrol = 0; }
}
export const overdueTests = (s) => { const cal = s.mt && s.mt.h ? s.mt.h.cal : 0; return DETS.filter((d) => d.type !== 'M' && cal - s.fd.det[d.id].lastTest > FD.test.interval).map((d) => d.id); };
/** The zone switch at the fire control station: every detector of the zone disconnected at the panel for the longest period, or restored. */
export function zoneSwitch(s, k, on, log) {
  const x = s.fd, dz = OF_ZONE[k]; if (!x || !dz) return 'no such zone';
  for (const d of dz) { const q = x.det[d.id]; if (on && !q.iso) { q.iso = 1; q.isoT = 0; q.isoMax = Math.max(...FD.iso.hours) * 3600; q.st = 3; x.nIso++; } else if (!on && q.iso) { q.iso = 0; q.isoT = 0; } }
  logIt(s, on ? `zone "${ZONES[k]}" disconnected from the fire control station for ${Math.max(...FD.iso.hours)} h - the space to be manned or patrolled` : `zone "${ZONES[k]}" restored to surveillance from the fire control station`, 'action', log); return '';
}
export const anyIsolated = (s) => DETS.some((d) => s.fd.det[d.id].iso);

export function fireDetAction(s, op, arg, log) {
  const x = s.fd; if (!x) return 'no model'; const p = x.panel;
  if (op === 'select') { if (!DET[arg]) return 'no such detector'; x.sel = arg; return ''; }
  if (op === 'ack') { for (const d of DETS) if (x.det[d.id].st === 1) x.det[d.id].ack = 1; p.faultAck = 1; p.nAck++; logIt(s, 'alarms and faults acknowledged at the panel', 'action', log); return ''; }
  if (op === 'silence') { if (!p.fire && !p.fault) return 'nothing to silence'; p.silenced = 1; logIt(s, 'sounders silenced at the panel (the signals stay)', 'action', log); return ''; }
  if (op === 'reset') {
    let kept = 0; for (const d of DETS) { const q = x.det[d.id]; if (q.st === 1 && !q.test) { const st = stimulus(s, d); const still = d.type === 'S' ? st.smoke >= q.thr : d.type === 'H' ? st.temp >= q.thr : d.type === 'F' ? st.flame : q.pressed; if (still) kept++; else { q.st = 0; q.ack = 0; } } }
    p.silenced = 0; logIt(s, kept ? `reset: ${kept} detector(s) still in alarm, the rest cleared` : 'reset: the panel back to normal', 'action', log); return kept ? `${kept} detector(s) still in alarm - reset refused for them` : '';
  }
  if (op === 'mcpreset') { if (!DET[arg] || DET[arg].type !== 'M') return 'no such call point'; x.det[arg].pressed = 0; return ''; }
  if (op === 'mcp') { if (!DET[arg] || DET[arg].type !== 'M') return 'no such call point'; x.det[arg].pressed = 1; return ''; }
  if (op === 'testmode') { p.testMode = +arg ? 1 : 0; logIt(s, p.testMode ? 'panel in TEST mode: detectors under test are shown, not sounded' : 'panel back in normal surveillance', 'action', log); return ''; }
  if (op === 'test') {
    const d = DET[arg]; if (!d) return 'no such detector'; if (d.type === 'M') return 'a call point is tested by operating it'; if (!p.testMode) return 'put the panel in TEST mode first (the alarm would sound throughout)';
    const q = x.det[d.id]; if (q.iso) return 'the detector is isolated'; if (q.st === 4) return 'the detector is not monitored (section fault)';
    const ok = !dirtyOf(s, d.id) || d.type !== 'S'; q.test = 1; q.testT = 0; q.lastTest = s.mt && s.mt.h ? s.mt.h.cal : 0; logIt(s, `${d.id} ${d.space} tested with ${d.type === 'S' ? 'test smoke' : d.type === 'H' ? 'the heat gun' : 'the flame lamp'}: ${ok ? 'responds, restored' : 'RESPONDS TO THE TEST but has been alarming on nothing - dirty, to be cleaned'}`, 'event', log); return '';
  }
  if (op === 'iso') {
    const d = DET[arg.id || arg]; if (!d) return 'no such detector'; const q = x.det[d.id]; const hours = +(arg.hours || 4); if (!FD.iso.hours.includes(hours)) return `isolation for ${FD.iso.hours.join(', ')} hours`;
    if (q.iso) { q.iso = 0; q.isoT = 0; logIt(s, `${d.id} ${d.space} restored to surveillance by hand`, 'action', log); return ''; }
    if (d.type === 'M') return 'call points are not disconnected';
    q.iso = 1; q.isoT = 0; q.isoMax = hours * 3600; q.st = 3; x.nIso++; logIt(s, `${d.id} ${d.space} disconnected for ${hours} h (restored by the timer, 2.1.1) - the space to be manned or patrolled`, 'action', log); return '';
  }
  if (op === 'patrol') { const z = x.sec[arg]; if (!z) return 'no such section'; z.patrol = z.patrol ? 0 : 1; logIt(s, `${arg}: fire patrol ${z.patrol ? 'posted' : 'withdrawn'}`, 'action', log); return ''; }
  if (op === 'mains') { s.f.fd_power = 0; logIt(s, 'panel mains supply breaker closed', 'action', log); return ''; }
  if (op === 'ga') { if (!p.fire) return 'no fire signal to raise the general alarm on (use a call point for a fire seen without a detector)'; if (!p.general) { p.general = 1; p.nGa++; logIt(s, 'GENERAL ALARM raised by hand at the panel', 'alarm', log); } return ''; }
  if (op === 'lamptest') { logIt(s, 'lamp test: all indicators lit', 'action', log); return ''; }
  return 'no such action';
}
