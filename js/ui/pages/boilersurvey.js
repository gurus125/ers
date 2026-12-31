// The survey of the auxiliary boiler: the boiler with its safety valves, gags, gauges, hose, test pump and drain; the
// hydrostatic test, the safety valves under steam and the accumulation of pressure, the low-water cut-off, the gauge glass
// and the steam gauge; the calendar, the plates and the allowable pressure; the pressure of the tests and the record.
import { Mimic } from '../svg.js';
import { BV, ITEMS, POINTS, boilerGauge, boilerPressure, boilerSurveyAction, dueIn, hydroTarget, rhoCold } from '../../models/boilersurvey.js';
import { clamp, fmt } from '../../core/util.js';

export function boilersurvey(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, X = (s) => s.bv, H = (s) => s.bv.hy, B = (s) => s.stm.brn;
  const go = (op, arg) => () => { const why = boilerSurveyAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) ui.toast(why, 'bad'); };
  const job = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text), doing = (id) => (s) => s.mt.jobs.some((j) => j.id === id);
  const hot = (s) => s.stm.p > 0.3, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  m.title('Boiler Survey: Opening, Hydrostatic Test, Safety Valves under Steam, Safety Devices, Allowable Pressure', `allowable working pressure ${fmt(BV.mawp, 1)} bar \u00b7 the pressure of the full boiler follows from its water, its air and its temperature \u00b7 each safety valve has its own spring, lift and gag \u00b7 the items of the calendar are credited when the surveyor attends`);

  // ================================================================ the boiler
  m.box(20, 84, 600, 520, 'THE BOILER, ITS VALVES AND GAUGES');
  m.gauge(82, 172, 44, { min: 0, max: 16, ticks: 8, labelEvery: 4, label: '', dec: 1, fn: boilerGauge, zones: [[0, 9, 'g'], [9, 16, 'r']] });
  m.gauge(196, 172, 44, { min: 0, max: 16, ticks: 8, labelEvery: 4, label: '', dec: 1, fn: (s) => (X(s).tg ? boilerPressure(s) : 0), zones: [[0, 9, 'g'], [9, 16, 'r']] });
  m.dyn(196, 238, (s) => (X(s).tg ? `test gauge ${fmt(boilerPressure(s), 2)}` : 'test gauge: none'), { cls: 'note', anchor: 'middle' }); m.text(82, 238, 'steam gauge, bar', { cls: 'note', anchor: 'middle' });
  m.val(268, 128, { label: 'Water in the boiler', fn: (s) => s.stm.mw, unit: 'kg', dec: 0, w: 108 }); m.val(386, 128, { label: 'Water temperature', fn: (s) => s.stm.t, unit: '\u00b0C', dec: 1, w: 108 }); m.val(504, 128, { label: 'Level in the glass', fn: (s) => s.stm.gg.lvl, unit: '%', dec: 0, w: 100, alarm: ['BLR-LL', 'BLR-LLL', 'BLR-LH'] });
  m.val(268, 176, { label: 'Allowable pressure', fn: (s) => X(s).mawp, unit: 'bar', dec: 1, w: 108, alarm: ['BV-SET', 'BV-OVER'] }); m.val(386, 176, { label: 'Test pressure', fn: hydroTarget, unit: 'bar', dec: 2, w: 108 }); m.val(504, 176, { label: 'Firing', fn: (s) => (B(s).state === 'fire' ? B(s).load * 100 : 0), unit: '%', dec: 0, w: 100, alarm: 'BLR-TRIP' });
  // shell, water, furnace and smoke tubes
  const SX = 150, SY = 330, SW = 320, SH = 190, clip = m.el('clipPath', { id: 'bvShell' }); m.el('rect', { x: SX, y: SY, width: SW, height: SH, rx: 52 }, clip);
  const shell = m.el('rect', { x: SX, y: SY, width: SW, height: SH, rx: 52, fill: '#17222d', stroke: '#6f8194', 'stroke-width': 3 }), water = m.el('rect', { x: SX, y: SY + SH, width: SW, height: 0, fill: '#2f7fb8', 'fill-opacity': 0.75, 'clip-path': 'url(#bvShell)' });
  const furnace = m.el('rect', { x: SX + 16, y: SY + SH - 74, width: 168, height: 44, rx: 22, fill: '#0b1118', stroke: '#8fa3b8', 'stroke-width': 2 });
  for (let i = 0; i < 4; i++) m.el('line', { x1: SX + 58, x2: SX + SW - 26, y1: SY + 78 + i * 9, y2: SY + 78 + i * 9, stroke: '#8fa3b8', 'stroke-width': 3 });
  m.on((s) => {
    const T = s.stm.t, rho = T < 60 ? rhoCold(T) : 995 - (T - 40) * 0.72, y = SH * clamp(s.stm.mw / (BV.V * rho), 0, 1);
    water.setAttribute('y', SY + SH - y); water.setAttribute('height', y); shell.setAttribute('stroke', X(s).open ? '#ffd23f' : '#6f8194'); furnace.setAttribute('fill', B(s).state === 'fire' ? '#ff8a3d' : '#0b1118');
  });
  m.text(SX + 100, SY + SH - 48, 'FURNACE', { cls: 'devlabel', anchor: 'middle' }); m.text(SX + 232, SY + 70, 'smoke tubes', { cls: 'note' });
  m.dyn(SX + 160, SY + 40, (s) => (X(s).open ? 'OPEN FOR SURVEY' : H(s).on ? (H(s).full ? 'FULL OF WATER' : 'BEING FILLED OR DRAINED') : hot(s) ? 'STEAM' : 'COLD'), { cls: 'mid', anchor: 'middle' });
  // the two safety valves
  const SV = [250, 372];
  SV.forEach((x, i) => {
    m.el('line', { x1: x, x2: x, y1: SY, y2: SY - 22, stroke: '#9fb0c2', 'stroke-width': 5 }); const body = m.el('path', { d: `M${x - 13} ${SY - 22} L${x + 13} ${SY - 22} L${x + 7} ${SY - 48} L${x - 7} ${SY - 48} Z`, stroke: '#cfd8e3', 'stroke-width': 1.6, fill: '#1b2733' });
    const gag = m.el('path', { d: `M${x - 18} ${SY - 20} L${x - 18} ${SY - 56} L${x + 18} ${SY - 56} L${x + 18} ${SY - 20}`, fill: 'none', stroke: '#ff5d5d', 'stroke-width': 4 }), plume = m.el('path', { d: `M${x + 10} ${SY - 36} L${x + 48} ${SY - 52} M${x + 10} ${SY - 32} L${x + 52} ${SY - 32} M${x + 10} ${SY - 28} L${x + 48} ${SY - 14}`, stroke: '#dfe8f2', 'stroke-width': 3 });
    m.on((s) => { const v = X(s).sv[i], w = H(s).lifted === i + 1; gag.style.display = v.gag ? '' : 'none'; plume.style.display = v.lift > 0 || w ? '' : 'none'; plume.setAttribute('stroke-opacity', w ? 0.9 : 0.3 + 0.7 * v.lift); body.setAttribute('fill', v.lift > 0 || w ? '#3ddc84' : '#1b2733'); });
    m.text(x, SY - 80, `SAFETY VALVE No.${i + 1}`, { cls: 'devlabel', anchor: 'middle' }); m.dyn(x, SY - 64, (s) => { const v = X(s).sv[i]; return v.gag ? 'GAGGED' : v.lift > 0 ? `lift ${(v.lift * 100).toFixed(0)} %` : v.sealed ? 'sealed' : 'seal broken'; }, { cls: 'note', anchor: 'middle' });
  });
  // pipes and valves round the boiler
  m.pipe([[200, SY + 8], [200, SY - 26]], 'stm', (s) => s.v.stmVent > 0 && hot(s), { thin: true }); m.valve(200, SY - 34, 'stmVent', { rot: 90, name: 'Boiler vent' }); m.text(178, SY - 30, 'VENT', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[SX + SW, SY + 40], [600, SY + 40]], 'stm', (s) => s.v.stmMain > 0 && s.stm.steam > 20); m.valve(536, SY + 40, 'stmMain', { label: 'MAIN STOP VALVE', name: 'Boiler main steam stop valve' });
  m.pipe([[36, SY + 90], [SX, SY + 90]], 'fw', (s) => s.v.blrFeedV > 0 && s.stm.feed > 10); m.valve(92, SY + 90, 'blrFeedV', { label: 'FEED VALVE', name: 'Boiler feed valve' });
  m.pipe([[420, SY + SH - 6], [420, 586]], 'fw', (s) => s.v.blrBlow > 0 && hot(s), { thin: true }); m.valve(420, 556, 'blrBlow', { rot: 90, name: 'Boiler blow-down' }); m.text(442, 560, 'BLOW-DOWN', { cls: 'devlabel' });
  m.pipe([[36, SY + 160], [SX + 14, SY + 160]], 'fw', (s) => !!H(s).fill || !!H(s).pump, { thin: true }); m.dyn(36, SY + 150, (s) => (H(s).pump ? 'TEST PUMP RUNS' : H(s).fill ? 'HOSE FILLS' : 'hose, test pump'), { cls: 'note' });
  m.pipe([[250, SY + SH], [250, 586]], 'fw', (s) => !!H(s).drain || !!X(s).stop, { thin: true }); m.dyn(262, 578, (s) => (H(s).drain || X(s).stop ? 'BOTTOM DRAIN OPEN' : 'bottom drain'), { cls: 'note' });
  const door = m.el('rect', { x: SX + SW - 8, y: SY + 84, width: 16, height: 46, rx: 4, stroke: '#cfd8e3', 'stroke-width': 1.6, fill: '#3a4a5a' }), drops = m.el('path', { d: `M${SX + SW + 14} ${SY + 128} l0 12 M${SX + SW + 20} ${SY + 134} l0 12`, stroke: '#35b8ff', 'stroke-width': 3 });
  m.on((s) => { door.setAttribute('fill', X(s).open ? '#0b1118' : '#3a4a5a'); drops.style.display = /DOOR/.test(H(s).seen) && H(s).p > 1 ? '' : 'none'; }); m.text(SX + SW + 30, SY + 112, 'MANHOLE DOOR', { cls: 'devlabel' });

  // ================================================================ the tests
  m.box(640, 84, 480, 520, 'THE TESTS'); const bx = (k, n = 4) => 656 + k * (450 / n), bw = (n) => 450 / n - 6;
  m.text(656, 122, 'EMPTYING \u00b7 HYDROSTATIC TEST (boiler cold, full of water, both valves gagged)', { cls: 'devlabel' });
  m.button(bx(0), 130, bw(4), 24, 'SURVEYOR', go('attend'), { active: (s) => !!X(s).att, color: 'green' }); m.button(bx(1), 130, bw(4), 24, 'EMPTY', go('empty'), { active: (s) => !!X(s).stop, color: 'amber' }); m.button(bx(2), 130, bw(4), 24, `FILL ${BV.hy.tFw} \u00b0C`, go('fill', 'cold'), { active: (s) => H(s).fill === 1, color: 'green' }); m.button(bx(3), 130, bw(4), 24, `FILL ${BV.hy.tHw} \u00b0C`, go('fill', 'warm'), { active: (s) => H(s).fill === 2, color: 'amber' });
  m.button(bx(0), 160, bw(4), 24, 'GAG No.1', go('gag', 0), { active: (s) => !!X(s).sv[0].gag, color: 'red' }); m.button(bx(1), 160, bw(4), 24, 'GAG No.2', go('gag', 1), { active: (s) => !!X(s).sv[1].gag, color: 'red' }); m.button(bx(2), 160, bw(4), 24, 'TEST PUMP', go('pump'), { active: (s) => !!H(s).pump, color: 'green' }); m.button(bx(3), 160, bw(4), 24, 'RELEASE', go('release'), { active: (s) => !!H(s).rel, color: 'amber' });
  m.button(bx(0, 3), 190, bw(3), 24, 'EXAMINE', go('examine'), { active: (s) => !!H(s).exam, color: 'green' }); m.button(bx(1, 3), 190, bw(3), 24, 'ACCEPT', go('accept'), {}); m.button(bx(2, 3), 190, bw(3), 24, 'DRAIN TO LEVEL', go('drain'), { active: (s) => !!H(s).drain, color: 'amber' });
  m.dyn(656, 230, (s) => { const h = H(s); return !h.on ? 'no hydrostatic test in progress' : `${fmt(h.p, 2)} of ${fmt(hydroTarget(s), 2)} bar \u00b7 held ${mmss(h.tHold)} of ${BV.hy.hold / 60} min`; }, { cls: 'mid' });
  m.dyn(656, 245, (s) => { const h = H(s); return !h.on ? 'stop and feed valves shut, vent open, fill, gag both, vent shut, pump, examine, accept' : h.exam ? `being examined, ${fmt(BV.hy.exam - h.examT, 0)} s more` : h.seen ? `examined: ${h.seen}` : 'not yet examined at the test pressure'; }, { cls: 'note' });
  m.text(656, 264, 'SAFETY VALVES UNDER STEAM (one at a time, the other gagged; stop valve shut)', { cls: 'devlabel' });
  m.button(bx(0, 6), 270, bw(6), 24, 'BURNER', () => sim.set('stm.brn.sw', B(sim.s).sw ? 0 : 1, B(sim.s).sw ? 'Boiler burner OFF' : 'Boiler burner ON'), { active: (s) => !!B(s).sw, color: 'green' }); m.button(bx(1, 6), 270, bw(6), 24, 'AUTO', () => sim.set('stm.brn.auto', B(sim.s).auto ? 0 : 1, B(sim.s).auto ? 'Boiler burner MANUAL' : 'Boiler burner AUTO'), { active: (s) => !!B(s).auto, color: 'green' });
  [0.3, 0.5, 0.75, 1].forEach((v, i) => m.button(bx(2 + i, 6), 270, bw(6), 24, `${v * 100} %`, () => sim.set('stm.brn.manLoad', v, 'Boiler manual firing rate'), { active: (s) => !B(s).auto && Math.abs(B(s).manLoad - v) < 0.01, color: 'green' }));
  m.button(bx(0, 3), 300, bw(3), 24, 'TEST GAUGE', go('tgauge'), { active: (s) => !!X(s).tg, color: 'green' }); m.button(bx(1, 3), 300, bw(3), 24, 'BY-PASS HIGH TRIP', go('bypass'), { active: (s) => !!X(s).byp, color: 'red' }); m.button(bx(2, 3), 300, bw(3), 24, 'ISOLATE DUMP', go('dump'), { active: (s) => !!X(s).dumpIso, color: 'red' });
  for (let i = 0; i < 2; i++) {
    const y = 332 + i * 46; m.text(656, y + 16, `No.${i + 1}`, { cls: 'devlabel' });
    [[-1, '\u22121'], [-0.25, '\u2212\u00bc'], [0.25, '+\u00bc'], [1, '+1']].forEach(([n, t], k) => m.button(692 + k * 50, y, 45, 24, t, go('adjust', { i, turns: n }), {})); m.button(896, y, 64, 24, 'EASE', go('ease', i), { active: (s) => X(s).sv[i].ease > 0, color: 'green' });
    m.dyn(692, y + 39, (s) => { const v = X(s).sv[i]; return `turns of the screw, ${fmt(BV.sv.turn, 1)} bar each \u00b7 ${v.pop ? `lifts at ${fmt(v.pop, 2)} bar, reseats ${v.reseat ? `at ${fmt(v.reseat, 2)} bar` : '-'}` : `not lifted since it was set (ordered ${fmt(Math.min(BV.sv.set[i], X(s).mawp), 1)} bar)`}`; }, { cls: 'note' });
  }
  m.button(bx(0, 2), 428, bw(2), 24, 'ACCUMULATION TEST', go('accum'), { active: (s) => !!X(s).acc.on, color: 'amber' }); m.button(bx(1, 2), 428, bw(2), 24, 'SEAL THE VALVES', go('seal'), {});
  m.dyn(656, 470, (s) => { const a = X(s).acc; return a.on ? `${mmss(a.t)} of ${BV.acc.t / 60} min at full firing, highest ${fmt(a.pMax, 2)} bar, limit ${fmt((1 + BV.acc.rise) * X(s).mawp, 1)} bar` : a.res ? `accumulation: ${a.res}` : 'accumulation test not made'; }, { cls: 'mid' });
  m.text(656, 500, 'LOW-WATER CUT-OFF \u00b7 GAUGE GLASS \u00b7 STEAM GAUGE', { cls: 'devlabel' });
  m.button(bx(0, 3), 508, bw(3), 24, 'LOW-WATER TEST', go('lwltest'), { active: (s) => !!X(s).lw.on, color: 'amber' }); m.button(bx(1, 3), 508, bw(3), 24, 'GLASS BLOWN', go('glass'), {}); m.button(bx(2, 3), 508, bw(3), 24, 'COMPARE GAUGES', go('gauge'), {});
  m.dyn(656, 550, (s) => (X(s).lw.on ? 'low water: feed valve shut, blow-down open - watch the glass and the burner' : X(s).lw.res ? `low-water cut-off ${X(s).lw.res}` : 'low-water cut-off not tested'), { cls: 'note' });
  m.dyn(656, 567, (s) => `gauge glass: ${X(s).gg || 'not blown through at this survey'}`, { cls: 'note' }); m.dyn(656, 584, (s) => `steam gauge: ${X(s).sg || 'not compared with the test gauge'}`, { cls: 'note' });

  // ================================================================ calendar, plates, work
  m.box(1140, 84, 440, 520, 'THE CALENDAR \u00b7 THE PLATES \u00b7 THE WORK'); const YR = BV.hYear, ago = (h) => (h >= YR * 0.95 ? `${fmt(h / YR, 1)} years` : h >= 800 ? `${fmt(h / (YR / 12), 0)} months` : `${fmt(Math.max(h, 0) / 24, 0)} days`);
  [[1156, 'item'], [1330, 'every'], [1396, 'done before'], [1490, 'due in']].forEach(([x, t]) => m.text(x, 122, t, { cls: 'gnum' }));
  ITEMS.forEach((k, r) => {
    const y = 142 + r * 19; m.text(1156, y, k.name, { cls: 'note' }); m.text(1330, y, k.y === 1 ? '1 year' : `${k.y} years`, { cls: 'note' });
    m.dyn(1396, y, (s) => ago(k.y * YR - dueIn(s, k.id)), { cls: 'note' }); const d = m.dyn(1490, y, (s) => { const h = dueIn(s, k.id); return h < 0 ? `OVERDUE ${ago(-h)}` : ago(h); }, { cls: 'note' });
    m.on((s) => { const h = dueIn(s, k.id); d.setAttribute('style', h < 0 ? 'fill:#ff8080' : h < YR / 4 ? 'fill:#ffd23f' : ''); });
  });
  m.text(1156, 292, `PLATES: thickness gauged, mm (new ${fmt(BV.shell.t, 1)}, for corrosion ${fmt(BV.shell.c, 2)})`, { cls: 'devlabel' });
  POINTS.forEach(([n], i) => { const x = 1156 + (i % 2) * 212, y = 312 + Math.floor(i / 2) * 17; m.text(x, y, n, { cls: 'note' }); m.dyn(x + 126, y, (s) => (X(s).th.length ? fmt(X(s).th[i], 1) : '-'), { cls: 'note' }); });
  m.dyn(1156, 386, (s) => (X(s).th.length ? `thinnest ${fmt(X(s).tMin, 1)} mm \u2192 allowable pressure ${fmt(X(s).mawp, 1)} bar${X(s).repair ? ' \u00b7 after the repair test at 1.5 times' : ''}` : X(s).repair ? 'plates renewed by welding: test at 1.5 times the allowable pressure' : 'not gauged at this survey'), { cls: 'mid' });
  const JB = [['bvopen', 'OPEN AND CLEAN'], ['bvinsp', 'INSPECT INSIDE'], ['bvgaug', 'GAUGE PLATES'], ['blrtube', 'PLUG A TUBE'], ['bvweld', 'WELD THE SHELL'], ['bvclose', 'CLOSE UP'], ['bvjoint', 'DOOR JOINT'], ['bvsv', 'SAFETY VALVES'], ['bvlwl', 'LOW-WATER SWITCH'], ['bvgauge', 'STEAM GAUGE'], ['bvvalves', 'VALVES EXAMINED'], ['bvmount', 'MOUNTINGS']];
  JB.forEach(([id, t], k) => m.button(1156 + (k % 3) * 138, 404 + Math.floor(k / 3) * 30, 132, 24, t, job(id, 'boiler, ' + t.toLowerCase()), { active: doing(id), color: 'amber' }));
  m.dyn(1156, 544, (s) => { const j = s.mt.jobs.find((q) => JB.some((b) => b[0] === q.id)); return j ? `at work: ${JB.find((b) => b[0] === j.id)[1].toLowerCase()} \u00b7 see the maintenance page` : 'no work on the boiler'; }, { cls: 'mid' });
  m.text(1156, 566, 'each job is a permit of the maintenance page: burner off, no pressure, below', { cls: 'note' }); m.text(1156, 582, '60 \u00b0C, stop and feed valves shut, emptied by the bottom drain with the vent open', { cls: 'note' });

  // ================================================================ the pressure of the tests
  m.box(20, 616, 780, 274, 'PRESSURE READ DURING THE TESTS, LAST 30 MINUTES'); const x0 = 70, x1 = 660, y0 = 866, y1 = 652, PM = 14, SPAN = BV.trN * BV.trDt, px = (i, n) => x1 - ((n - 1 - i) * BV.trDt * (x1 - x0)) / SPAN, py = (p) => y0 - ((y0 - y1) * clamp(p, 0, PM)) / PM;
  for (let p = 0; p <= PM; p += 2) { m.el('line', { x1: x0, x2: x1, y1: py(p), y2: py(p), stroke: '#1f2b37' }); m.text(x0 - 8, py(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  for (let k = 0; k <= 30; k += 5) m.text(x1 - (k / 30) * (x1 - x0), y0 + 15, k ? `\u2212${k}` : 'now', { cls: 'gnum', anchor: 'middle' });
  m.text(x0, y1 - 8, 'bar', { cls: 'gnum' }); m.text(x1 + 30, y0 + 15, 'minutes', { cls: 'gnum' });
  const ref = (fn, text, dash) => { const l = m.el('line', { x1: x0, x2: x1, stroke: '#8fa3b8', 'stroke-width': 1.4, 'stroke-dasharray': dash }), t = m.dyn(x1 + 8, 0, (s) => { const p = fn(s); return p ? `${text} ${fmt(p, 2)}` : ''; }, { cls: 'note' }); m.on((s) => { const p = fn(s); l.style.display = p ? '' : 'none'; if (p) { l.setAttribute('y1', py(p)); l.setAttribute('y2', py(p)); t.setAttribute('y', py(p) + 4); } }); };
  ref((s) => (H(s).on ? hydroTarget(s) : 0), 'test pressure', '6 4'); ref((s) => (H(s).on ? 0 : (1 + BV.acc.rise) * X(s).mawp), 'at most', '6 4'); ref((s) => X(s).mawp, 'allowable', '2 3');
  const line = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2, 'stroke-linejoin': 'round' }), end = m.el('circle', { r: 4, fill: '#35b8ff', stroke: '#0b1118', 'stroke-width': 2 }), none = m.text((x0 + x1) / 2, (y0 + y1) / 2, 'recorded while a test is in progress or the surveyor is on board', { cls: 'note', anchor: 'middle' });
  m.on((s) => { const T = X(s).tr, n = T.length; none.style.display = n > 1 ? 'none' : ''; end.style.display = n > 1 ? '' : 'none'; line.setAttribute('points', T.map((p, i) => `${px(i, n).toFixed(1)},${py(p).toFixed(1)}`).join(' ')); if (n > 1) { end.setAttribute('cx', x1); end.setAttribute('cy', py(T[n - 1])); } });
  // reading under the pointer
  const cross = m.el('line', { y1, y2: y0, stroke: '#cfd8e3', 'stroke-width': 1, 'pointer-events': 'none' }), tip = m.text(0, y1 - 8, '', { cls: 'gnum', anchor: 'middle' }), pad = m.el('rect', { x: x0, y: y1, width: x1 - x0, height: y0 - y1, fill: 'transparent' }); cross.style.display = 'none';
  const hide = () => { cross.style.display = 'none'; tip.textContent = ''; };
  pad.addEventListener('pointermove', (e) => { const T = X(sim.s).tr, n = T.length; if (n < 2) return hide(); const q = m.svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const x = q.matrixTransform(m.svg.getScreenCTM().inverse()).x, i = Math.round(n - 1 - ((x1 - x) * SPAN) / ((x1 - x0) * BV.trDt)); if (i < 0 || i >= n) return hide(); cross.style.display = ''; cross.setAttribute('x1', px(i, n)); cross.setAttribute('x2', px(i, n)); tip.setAttribute('x', clamp(px(i, n), x0 + 90, x1 - 60)); tip.textContent = `${fmt(T[i], 2)} bar, ${fmt(((n - 1 - i) * BV.trDt) / 60, 1)} min ago`; });
  pad.addEventListener('pointerleave', hide);

  // ================================================================ the record
  m.box(820, 616, 760, 274, 'THE RECORD OF THE SURVEY'); const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  for (let r = 0; r < 7; r++) m.dyn(838, 654 + r * 17, (s) => { const L = X(s).rec, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'nothing recorded yet' : ''; return `${clock(L[k].clock)}  ${L[k].text}${L[k].item && !L[k].att ? ' (own test, not credited)' : ''}`; }, { cls: 'note' });
  m.dyn(838, 776, (s) => { const L = X(s).ev; return L.length ? `last: ${L[L.length - 1].text}` : ''; }, { cls: 'note' });
  ['46 CFR 61.05 and 52.01-120, paraphrased: the hydrostatic test at 1.25 times the allowable pressure, 1.5 times after extensive repairs; the water',
    'of a fire-tube boiler not above 38 \u00b0C; the valves gagged or taken off, the gags on board; no stop valve with the test pressure on one side and',
    'steam on the other; the allowable pressure worked out again from the thinnest plate, never raised; valves set and sealed under steam. Lloyd\u2019s',
    'Register Pt 5 Ch 10 s.15: lift at up to 103 %, accumulation of 15 minutes at full firing with the stop valve shut, at most 10 % above the design',
    'pressure. The simulator\u2019s own: the holding time, the water flows, the boiler\u2019s dimensions, the lift and blow-down of the valves.'].forEach((t, j) => m.text(838, 802 + j * 16, t, { cls: 'note' }));
  return m;
}
