// Engine power limitation: the load diagram with the limit, the engine's power and the shaft power, the limiter's state,
// the override by the master or the officer of the watch with the PIN and the reason, the reset, the record page, the
// notification and the confirmation, the recorder, the defect report.
import { Mimic } from '../svg.js';
import { EP, eplAction, pLimKw, beaufortOf } from '../../models/epl.js';
import { fmt, hms } from '../../core/util.js';

export function epl(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.ep;
  const go = (op, arg, label) => { const why = eplAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  const sel = { by: 'master', reason: EP.reasons[0], pin: '' };
  m.title('Engine Power Limitation (EEXI): the Limit, the Power Reserve, the Override by the Master, the Record and the Notification', 'MEPC.335(76) paraphrased \u00b7 the fuel index limiter of the engine control system holds the limited power \u00b7 released only by the master or the OICNW with the PIN, for the safety of the ship \u00b7 every use recorded, notified without delay, the reactivation confirmed');
  // ---------------------------------------------------------------- the status
  m.box(20, 90, 760, 300, 'THE LIMIT AND THE POWER \u00b7 THE LIMITER \u00b7 THE SHAFT TORQUE METER');
  m.val(40, 122, { label: 'ENGINE POWER', fn: (s) => X(s).pNow, unit: 'kW', dec: 0, w: 120 }); m.val(170, 122, { label: 'LIMITED POWER', fn: () => pLimKw(), unit: 'kW', dec: 0, w: 120 }); m.val(300, 122, { label: 'MCR', fn: () => EP.mcrKw, unit: 'kW', dec: 0, w: 100 }); m.val(410, 122, { label: 'SHAFT POWER', fn: (s) => X(s).pShaft, unit: 'kW', dec: 0, w: 120, alarm: 'EPL-TQM' }); m.val(540, 122, { label: 'SHAFT TORQUE', fn: (s) => X(s).torque, unit: 'kN\u00b7m', dec: 0, w: 110 }); m.val(660, 122, { label: 'SPEED', fn: (s) => X(s).rpm, unit: 'rpm', dec: 0, w: 90 });
  m.lamp(44, 176, { label: 'LIMIT IN FORCE', color: 'green', fn: (s) => X(s).active && !X(s).override }); m.lamp(44, 200, { label: 'limiter holding the fuel index', color: 'amber', fn: (s) => !!X(s).binding }); m.lamp(44, 224, { label: 'UNLIMITED MODE (power reserve available)', color: 'red', fn: (s) => !!X(s).override }); m.lamp(44, 248, { label: 'POWER EXCEEDS THE LIMIT while limited: malfunction (2.2.2)', color: 'red', fn: (s) => !!X(s).over });
  m.dyn(40, 272, (s) => `fuel index cap ${fmt(X(s).limIdx, 1)} (engine index ${fmt(s.mec.gi, 1)}) \u00b7 the limiter frees the index in ${EP.tUnlimit} s when released`, { cls: 'note' });
  m.dyn(40, 288, (s) => (!X(s).active ? 'no power limitation fitted (FIT THE LIMIT: instructor)' : X(s).override ? `released by the ${X(s).by} for ${X(s).reason}, ${fmt(X(s).overrideT / 60, 0)} min ago \u00b7 reserve used ${fmt(X(s).reserveUsed / 60, 0)} min, up to ${X(s).reserveMax} kW` : `limit in force \u00b7 overrides so far ${X(s).nOverride}`), { cls: 'note' });
  m.dyn(40, 304, (s) => `recorder (unlimited mode): ${X(s).rec.length} entries${X(s).rec.length ? ` \u00b7 last ${hms(X(s).rec[X(s).rec.length - 1].t)} ${X(s).rec[X(s).rec.length - 1].rpm} rpm, ${X(s).rec[X(s).rec.length - 1].tq} kN\u00b7m, ${X(s).rec[X(s).rec.length - 1].p} kW` : ''}`, { cls: 'note' });
  m.dyn(40, 320, (s) => `after a use of the reserve: notified ${X(s).notified ? 'yes' : 'NO (3.4: without delay)'} \u00b7 reactivation confirmed by the RO ${X(s).confirmed ? 'yes' : 'NO (3.5)'} \u00b7 record signed ${X(s).recorded ? 'yes' : 'no'}`, { cls: 'note' });
  m.dyn(40, 336, (s) => `weather now: Beaufort ${beaufortOf(s.env.hs || 0)}, significant wave height ${fmt(s.env.hs || 0, 1)} m \u00b7 defect ${s.f.epl_limiter > 0 || s.f.epl_torque > 0 ? (X(s).defectReported ? 'reported' : 'PRESENT, not reported (3.6)') : 'none'}`, { cls: 'note' });
  m.dyn(40, 354, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 118)}` : 'no event'), { cls: 'note' });
  m.text(40, 372, 'the limit is a fuel index cap in the engine control system (2.1.2.2); the reserve above it is for the safety of the ship or saving life only (3.1)', { cls: 'note' });
  // ---------------------------------------------------------------- the override
  m.box(800, 90, 780, 300, 'THE OVERRIDE (2.2.1): BY WHOM \u00b7 THE REASON \u00b7 THE PIN \u00b7 THE RESET \u00b7 THE RECORD, THE NOTIFICATION, THE CONFIRMATION');
  m.text(820, 122, 'BY', { cls: 'gnum' }); m.button(860, 110, 90, 22, 'MASTER', () => { sel.by = 'master'; }, { active: () => sel.by === 'master' }); m.button(956, 110, 90, 22, 'OICNW', () => { sel.by = 'OICNW'; }, { active: () => sel.by === 'OICNW' }); m.button(1052, 110, 110, 22, 'ENGINEER', () => { sel.by = 'engineer'; }, { active: () => sel.by === 'engineer' });
  m.text(820, 154, 'REASON', { cls: 'gnum' }); EP.reasons.forEach((r, j) => m.button(880 + (j % 3) * 150, 142 + Math.floor(j / 3) * 26, 144, 22, r.toUpperCase(), () => { sel.reason = r; }, { active: () => sel.reason === r }));
  m.text(820, 206, 'PIN', { cls: 'gnum' }); m.button(860, 194, 90, 22, 'ENTER PIN', () => ui.numPopup('Override PIN (onboard management manual)', 0, (v) => { sel.pin = String(Math.round(v)); }), {}); m.dyn(960, 206, () => (sel.pin ? `PIN entered (${sel.pin.length} digits)` : 'no PIN entered'), { cls: 'note' });
  m.button(820, 226, 170, 30, 'RELEASE THE LIMIT', () => go('override', { by: sel.by, reason: sel.reason, pin: sel.pin }, `Engine power limit released by the ${sel.by}: ${sel.reason}`), { color: 'red' }); m.button(1000, 226, 150, 30, 'RESET THE LIMIT', () => go('reset', null, 'Engine power limit reactivated'), { color: 'green' });
  m.button(1300, 110, 140, 22, 'FIT THE LIMIT', () => go('engage', X(sim.s).active ? 0 : 1, 'Engine power limitation fitted / removed (instructor)'), { active: (s) => !!X(s).active });
  m.button(820, 266, 170, 26, 'RECORD PAGE SIGNED', () => go('record', null, 'Power reserve record page signed'), {}); m.button(1000, 266, 200, 26, 'NOTIFY ADMIN. AND PORT', () => go('notify', null, 'Use of the power reserve notified'), {}); m.button(1210, 266, 150, 26, 'RO CONFIRMATION', () => go('confirm', null, 'Reactivation confirmed by the RO'), {}); m.button(1370, 266, 150, 26, 'REPORT DEFECT', () => go('defect', null, 'Defect of the power limitation reported'), {});
  m.text(820, 306, '3.1: adverse weather, ice, search and rescue, pirates, engine maintenance \u00b7 3.2: the record - limited and unlimited power, position and time,', { cls: 'note' });
  m.text(820, 320, 'reason, Beaufort and wave height, the system\u2019s records, the reactivation \u00b7 3.3: an override without use of the reserve goes in the logbooks', { cls: 'note' });
  m.text(820, 334, '3.4: notify without delay \u00b7 3.5: reset at once, the reactivation confirmed by the RO \u00b7 3.6: defects reported \u00b7 2.2.5: the unlimited running recorded', { cls: 'note' });
  // ---------------------------------------------------------------- the load diagram
  m.box(20, 410, 760, 330, 'THE LOAD DIAGRAM \u00b7 POWER AGAINST SPEED \u00b7 MCR \u00b7 THE LIMITED POWER \u00b7 THE PROPELLER CURVE \u00b7 NOW');
  const x0 = 80, y0 = 696, w = 660, h = 240, nMax = EP.nMcr * 1.08, pMax = EP.mcrKw * 1.12, Xn = (n) => x0 + (n / nMax) * w, Yp = (p) => y0 - (Math.min(p, pMax) / pMax) * h;
  m.el('rect', { x: x0, y: y0 - h, width: w, height: h, fill: '#0b1620', stroke: '#2a3a4a' });
  for (let g = 0; g <= 5; g++) { const yy = y0 - (g / 5) * h; m.el('line', { x1: x0, y1: yy, x2: x0 + w, y2: yy, stroke: '#1d2b38' }); m.text(x0 - 44, yy + 4, fmt((pMax * g) / 5, 0), { cls: 'note' }); }
  for (let n = 0; n <= nMax; n += 20) { m.el('line', { x1: Xn(n), y1: y0, x2: Xn(n), y2: y0 - h, stroke: '#1d2b38' }); m.text(Xn(n) - 8, y0 + 14, `${n}`, { cls: 'note' }); }
  m.text(x0 + w / 2 - 30, y0 + 30, 'rpm', { cls: 'gnum' }); m.text(x0 - 56, y0 - h - 8, 'kW', { cls: 'gnum' });
  { let d = ''; for (let n = 0; n <= nMax; n += 2) d += (d ? 'L' : 'M') + Xn(n).toFixed(1) + ' ' + Yp(EP.mcrKw * Math.pow(n / EP.nMcr, 3)).toFixed(1); m.el('path', { d, fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.5 }); }
  m.el('line', { x1: x0, y1: Yp(EP.mcrKw), x2: Xn(EP.nMcr), y2: Yp(EP.mcrKw), stroke: '#ff5c5c', 'stroke-width': 1.5 }); m.el('line', { x1: Xn(EP.nMcr), y1: Yp(EP.mcrKw), x2: Xn(EP.nMcr), y2: y0, stroke: '#ff5c5c', 'stroke-width': 1.5 }); m.text(x0 + 8, Yp(EP.mcrKw) - 6, 'MCR', { cls: 'note' });
  m.el('line', { x1: x0, y1: Yp(pLimKw()), x2: x0 + w, y2: Yp(pLimKw()), stroke: '#9bd64a', 'stroke-dasharray': '6 4', 'stroke-width': 1.5 }); m.text(x0 + 8, Yp(pLimKw()) - 6, `limited power ${fmt(pLimKw(), 0)} kW (${fmt(EP.limShare * 100, 0)} % of MCR)`, { cls: 'note' });
  m.el('rect', { x: x0, y: Yp(EP.mcrKw), width: w, height: Yp(pLimKw()) - Yp(EP.mcrKw), fill: 'rgba(255,179,71,0.12)' }); m.text(x0 + w - 200, Yp(EP.mcrKw) + 18, 'the power reserve (1.5)', { cls: 'note' });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 7, fill: '#ffffff', stroke: '#000' }); const sdot = m.el('circle', { cx: 0, cy: 0, r: 4, fill: '#ffb347' });
  m.on((s) => { dot.setAttribute('cx', Xn(Math.min(X(s).rpm, nMax))); dot.setAttribute('cy', Yp(X(s).pNow)); sdot.setAttribute('cx', Xn(Math.min(X(s).rpm, nMax))); sdot.setAttribute('cy', Yp(X(s).pShaft)); });
  m.text(x0, y0 + 40, 'white: the engine\u2019s power \u00b7 orange: the shaft torque meter\u2019s \u00b7 blue: the propeller curve', { cls: 'note' });
  // ---------------------------------------------------------------- the record page
  m.box(800, 410, 780, 330, 'THE RECORD PAGE (3.2) AND THE LOGBOOK ENTRIES (3.3) \u00b7 THE EVENTS');
  for (let r = 0; r < 7; r++) { const yy = 436 + r * 20; m.dyn(820, yy, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no entry' : ''; const e = L[k]; return `${clock(e.clock)} ${e.kind.toUpperCase()} by the ${e.by}, ${e.reason} \u00b7 ${e.pos} \u00b7 Bf ${e.bf}, Hs ${e.hs} m \u00b7 limit ${e.pLim} kW, max ${e.pMax} kW${e.used !== undefined ? ` \u00b7 reserve ${e.used} min` : ''}${e.signed ? ' \u00b7 signed' : ''}`.slice(0, 150); }, { cls: 'note' }); }
  for (let r = 0; r < 7; r++) { const yy = 586 + r * 18; m.dyn(820, yy, (s) => { const L = X(s).events, k = L.length - 1 - r; if (k < 0) return ''; return `${hms(L[k].t)} ${L[k].text.slice(0, 140)}`; }, { cls: 'note' }); }
  m.text(820, 722, 'MCR 9 000 kW at 115 rpm \u00b7 limited power 6 300 kW \u00b7 release in 15 s \u00b7 the PIN in the manual \u00b7 administrator: the chief engineer (4.3.2)', { cls: 'note' });
  return m;
}
