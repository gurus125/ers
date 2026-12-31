// Fire detection and fire alarm system: the control panel with its sections and detectors, the fire and fault signals,
// acknowledge, silence, reset, the general alarm, test mode and the detector tests, the disconnection for hot work with
// the timer and the patrol, the power supplies, the event log.
import { Mimic } from '../svg.js';
import { FD, DETS, DET, fireDetAction, typeName, overdueTests, anyIsolated } from '../../models/firedet.js';
import { fmt } from '../../core/util.js';

export function firedet(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.fd, P = (s) => s.fd.panel, D = (s) => s.fd.det[s.fd.sel];
  const go = (op, arg, label) => { const why = fireDetAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  const ST = ['normal', 'FIRE', 'fault', 'isolated', 'NOT MONITORED'];
  m.title('Fire Detection and Fire Alarm System: the Control Panel, the Sections and their Detectors, the Signals, the Tests, the Disconnections', 'FSS Code chapter 9 (MSC.311(88)) paraphrased \u00b7 addressable detectors in six sections \u00b7 fire and fault signals, acknowledge, silence, reset \u00b7 the general alarm two minutes after an unacknowledged fire signal \u00b7 two power supplies \u00b7 disconnection for hot work restored by a timer');
  // ---------------------------------------------------------------- the panel
  m.box(20, 90, 560, 250, 'THE CONTROL PANEL (BRIDGE) \u00b7 INDICATING UNIT IN THE ENGINE CONTROL ROOM');
  m.lamp(44, 126, { label: 'FIRE', color: 'red', fn: (s) => !!P(s).fire && !P(s).testMode }); m.lamp(44, 150, { label: 'GENERAL ALARM sounding', color: 'red', fn: (s) => !!P(s).general }); m.lamp(44, 174, { label: 'FAULT', color: 'amber', fn: (s) => !!P(s).fault }); m.lamp(44, 198, { label: 'detectors disconnected', color: 'amber', fn: (s) => anyIsolated(s) }); m.lamp(44, 222, { label: 'TEST mode', color: 'amber', fn: (s) => !!P(s).testMode }); m.lamp(44, 246, { label: 'silenced', color: 'amber', fn: (s) => !!P(s).silenced }); m.lamp(44, 270, { label: 'on battery (mains lost)', color: 'amber', fn: (s) => !P(s).mains });
  m.dyn(230, 122, (s) => { const p = P(s); return p.fire ? (p.newAlarm ? `FIRE SIGNAL unacknowledged ${fmt(p.tNew, 0)} s (general alarm at ${FD.ga} s)` : 'fire signal acknowledged') : 'no fire signal'; }, { cls: 'note' });
  m.dyn(230, 140, (s) => { const faults = Object.entries(X(s).sec).filter(([, z]) => z.fault).map(([k, z]) => `${k}: ${z.fault}`); return faults.length ? faults.join(' \u00b7 ').slice(0, 52) : 'no section fault'; }, { cls: 'note' });
  m.dyn(230, 158, (s) => `supply ${P(s).src}, battery ${fmt(P(s).batt, 0)} % \u00b7 fan stop ${P(s).out.fans ? 'ON' : 'off'}, dampers ${P(s).out.dampers ? 'ON' : 'off'}`, { cls: 'note' });
  m.button(230, 176, 90, 26, 'ACK', () => go('ack', null, 'Fire detection: alarms acknowledged'), { color: 'green' }); m.button(326, 176, 90, 26, 'SILENCE', () => go('silence', null, 'Fire detection: sounders silenced'), {}); m.button(422, 176, 90, 26, 'RESET', () => go('reset', null, 'Fire detection: reset'), {});
  m.button(518, 176, 56, 60, 'GEN.\nALARM', () => go('ga', null, 'GENERAL ALARM raised at the panel'), { color: 'red' });
  m.button(230, 210, 110, 26, 'TEST MODE', () => go('testmode', P(sim.s).testMode ? 0 : 1, 'Fire detection: test mode'), { active: (s) => !!P(s).testMode }); m.button(346, 210, 90, 26, 'LAMP TEST', () => go('lamptest', null, 'Fire detection: lamp test'), {}); m.button(442, 210, 70, 26, 'MAINS', () => go('mains', null, 'Fire detection panel: mains breaker closed'), {});
  m.dyn(230, 262, (s) => `tests overdue (> ${FD.test.interval / 24} d): ${overdueTests(s).length}${overdueTests(s).length ? ' - ' + overdueTests(s).slice(0, 4).join(', ') : ''}`.slice(0, 54), { cls: 'note' });
  m.dyn(230, 280, (s) => `nuisance alarms ${X(s).nuisance} \u00b7 disconnections ${X(s).nIso} \u00b7 acks ${P(s).nAck} \u00b7 general alarms ${P(s).nGa}`, { cls: 'note' });
  m.dyn(40, 312, (s) => (X(s).log.length ? `${clock(X(s).log[X(s).log.length - 1].clock)} ${X(s).log[X(s).log.length - 1].text.slice(0, 80)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- the sections and detectors
  m.box(20, 360, 560, 380, 'THE SECTIONS AND THEIR DETECTORS \u00b7 S smoke \u00b7 H heat \u00b7 F flame \u00b7 M call point \u00b7 click to select');
  let y = 392;
  for (const sec of FD.sections) {
    const sy = y; m.text(40, sy, sec.id, { cls: 'gnum' }); m.dyn(70, sy, (s) => { const z = X(s).sec[sec.id]; return `${sec.name}${z.fault ? ' \u00b7 FAULT' : ''}${z.patrol ? ' \u00b7 patrol' : ''}`; }, { cls: 'note' });
    m.button(430, sy - 12, 120, 18, 'FIRE PATROL', () => go('patrol', sec.id, `${sec.id}: fire patrol`), { active: (s) => !!X(s).sec[sec.id].patrol });
    sec.det.forEach(([n, type], j) => { const bx = 40 + j * 58, by = sy + 6; const id = `${sec.id}-${n}`; m.button(bx, by, 54, 20, `${n}${type}`, () => go('select', id, null), { active: (s) => s.fd.sel === id }); const lamp = m.lamp(bx + 46, by + 10, { label: '', color: 'red', fn: (s) => X(s).det[id].st === 1 }); void lamp; const dot = m.el('circle', { cx: bx + 46, cy: by + 10, r: 3, fill: '#2a3a4a' }); m.on((s) => { const st = X(s).det[id].st; dot.setAttribute('fill', st === 1 ? '#ff5c5c' : st === 3 ? '#ffb347' : st === 4 ? '#8a5cff' : st === 2 ? '#ffb347' : '#2a3a4a'); }); });
    y += 56;
  }
  // ---------------------------------------------------------------- the selected detector
  m.box(600, 90, 980, 266, 'THE SELECTED DETECTOR \u00b7 WHAT IT SEES \u00b7 TEST \u00b7 DISCONNECTION FOR HOT WORK (restored by the timer, 2.1.1)');
  m.dyn(620, 122, (s) => { const d = DET[s.fd.sel], q = D(s); return `${d.id} ${d.space} \u00b7 ${typeName(d)} \u00b7 state ${ST[q.st]}${q.st === 1 && q.ack ? ' (acknowledged)' : ''}${q.test ? ' (under test)' : ''} \u00b7 alarms ${q.nAl}`; }, { cls: 'mid' });
  m.val(620, 146, { label: 'SMOKE', fn: (s) => D(s).smoke, unit: '%/m', dec: 1, w: 100 }); m.val(730, 146, { label: 'SMOKE THRESHOLD', fn: (s) => (DET[s.fd.sel].type === 'S' ? D(s).thr : 0), unit: '%/m', dec: 1, w: 130 }); m.val(870, 146, { label: 'TEMPERATURE', fn: (s) => D(s).temp, unit: '\u00b0C', dec: 0, w: 110 }); m.val(990, 146, { label: 'HEAT THRESHOLD', fn: (s) => FD.heat.thr, unit: '\u00b0C', dec: 0, w: 120 }); m.val(1120, 146, { label: 'FLAME', fn: (s) => D(s).flame, unit: '', dec: 0, w: 70 }); m.val(1200, 146, { label: 'LAST TEST', fn: (s) => (s.mt.h.cal - D(s).lastTest) / 24, unit: 'd ago', dec: 0, w: 100 }); m.val(1310, 146, { label: 'ISOLATION LEFT', fn: (s) => (D(s).iso ? (D(s).isoMax - D(s).isoT) / 60 : 0), unit: 'min', dec: 0, w: 120 });
  m.text(620, 206, 'TEST', { cls: 'gnum' }); m.button(680, 194, 130, 24, 'TEST DETECTOR', () => go('test', sim.s.fd.sel, `${sim.s.fd.sel} tested`), {});
  m.text(830, 206, 'DISCONNECT', { cls: 'gnum' }); FD.iso.hours.forEach((h, j) => m.button(920 + j * 60, 194, 54, 24, `${h} h`, () => go('iso', { id: sim.s.fd.sel, hours: h }, `${sim.s.fd.sel} disconnected ${h} h`), {})); m.button(1110, 194, 90, 24, 'RESTORE', () => go('iso', { id: sim.s.fd.sel, hours: 1 }, `${sim.s.fd.sel} restored`), { active: (s) => !!D(s).iso });
  m.text(1220, 206, 'CALL POINT', { cls: 'gnum' }); m.button(1300, 194, 70, 24, 'PRESS', () => go('mcp', sim.s.fd.sel, `${sim.s.fd.sel} operated`), {}); m.button(1376, 194, 70, 24, 'RESET', () => go('mcpreset', sim.s.fd.sel, `${sim.s.fd.sel} call point reset`), {});
  m.text(620, 236, 'the smoke detector operates between 2 and 12.5 % obscuration per metre (2.3.1.2), the heat detector between 54 and 78 \u00b0C (2.3.1.3); a dirty smoke', { cls: 'note' });
  m.text(620, 252, 'detector grows more sensitive until it alarms on nothing \u00b7 a disconnected detector is restored by the timer (2.1.1), the space manned or patrolled', { cls: 'note' });
  m.text(620, 268, 'meanwhile (FIRE PATROL on the section) \u00b7 detectors under test are shown, not sounded (TEST MODE)', { cls: 'note' });
  m.dyn(620, 284, (s) => { const lost = DETS.filter((d) => X(s).det[d.id].st === 4).map((d) => d.id); const iso = DETS.filter((d) => X(s).det[d.id].iso).map((d) => d.id); return `not monitored: ${lost.length ? lost.join(', ') : 'none'} \u00b7 disconnected: ${iso.length ? iso.join(', ') : 'none'} \u00b7 engine room zones: ${X(s).zone.map((z) => ['ok', 'FIRE', 'n/m', 'iso'][z]).join(' ')}`.slice(0, 150); }, { cls: 'note' });
  m.text(620, 304, 'FSS Code chapter 9 (paraphrased): 2.1.1 immediate operation at all times, particular spaces disconnected for hot work and restored automatically after a set', { cls: 'note' });
  m.text(620, 318, 'time with the space manned or patrolled; 2.1.6.1 a fault in a section leaves the other detectors identified; 2.2.1 two power supplies with an automatic', { cls: 'note' });
  m.text(620, 332, 'change-over; 2.5.1.1 the general alarm throughout if a fire signal is not acknowledged within two minutes; 2.5.1.5 open, earth and wire-to-wire faults give', { cls: 'note' });
  m.text(620, 346, 'a fault signal distinct from fire; 2.5.1.6 acknowledge and silence at the panel; 2.5.1.7 automatic reset when cleared; 2.5.2 periodic tests. Thresholds and sources: own.', { cls: 'note' });
  // ---------------------------------------------------------------- the event log
  m.box(600, 370, 980, 370, 'THE EVENT LOG (alarms, faults, acknowledgements, tests, disconnections)');
  for (let r = 0; r < 18; r++) { const yy = 396 + r * 18; m.dyn(620, yy, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no event' : ''; return `${clock(L[k].clock)}  ${L[k].text.slice(0, 150)}`; }, { cls: 'note' }); }
  return m;
}
