// Navigation bridge: propulsion control panel, steering stand and the engine room alarm panel.
// It is the station of the bridge member of a watch team (or of the instructor): telegraph orders,
// helm and the orders to the engine room are given here instead of from the instructor page.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { engineState } from '../msstate.js';
import { TELEGRAPH, TG_STOP } from '../../core/plant.js';
import { shipOf } from '../../core/ships.js';
import { combinator } from '../../models/msctl.js';
import { fmt } from '../../core/util.js';

const alarm = (s, tag) => { const st = s.al.st[tag]; return !!(st && st.a); };
const SUB = { sby: 'STAND BY ENGINES', sea: 'FULL AWAY · RUNG OFF', fwe: 'FINISHED WITH ENGINES' };
export const SUBTEL = SUB;

export function bridge(host, ui) {
  const m = new Mimic(host, ui, 1600, 1100), sim = ui.sim, two = shipOf(sim.s) === 'ms', go = operate(ui, 'propulsion');      // two: twin engines on one shaft with a controllable-pitch propeller
  m.title('Navigation Bridge', 'Propulsion control panel · steering stand · engine room alarm panel · bow thruster');

  // ---------------- engine telegraph (bridge handle) ----------------
  m.box(30, 85, 250, 790, 'ENGINE TELEGRAPH');
  m.text(48, 128, 'BRIDGE HANDLE', { cls: 'note' }); m.text(262, 128, 'ECR REPLY', { cls: 'note', anchor: 'end' });
  const cells = [], says = [];
  for (let i = 9; i >= 0; i--) {
    const y = 140 + (9 - i) * 60;
    const g = m.el('g', { transform: `translate(48 ${y})`, class: 'click' });
    const r = m.el('rect', { x: 0, y: 0, width: 214, height: 52, rx: 5, class: 'tgcell' }, g);
    const t = m.el('text', { x: 107, y: 24, class: 't mid', 'text-anchor': 'middle' }, g); t.textContent = TELEGRAPH[i].name;
    const t2 = says[i] = m.el('text', { x: 107, y: 42, class: 't note', 'text-anchor': 'middle' }, g); t2.textContent = two || i === TG_STOP ? '' : TELEGRAPH[i].rpm + ' rpm';
    g.addEventListener('click', () => sim.bridge(i));
    cells[i] = r;
  }
  m.on((s) => cells.forEach((r, i) => r.setAttribute('class', 'tgcell' + (s.mec.bridgeOrder === i ? ' order' : '') + (s.mec.loc !== 'bridge' && s.mec.ecrTg === i ? ' sel' : ''))));
  if (two) { let was = ''; m.on((s) => { if (s.ms.c.mode !== was) { was = s.ms.c.mode; says.forEach((t, i) => { const [p, n] = combinator(was, i); t.textContent = `pitch ${fmt(p, 0)} % · ${n} r/min`; }); } }); }
  m.dyn(155, 768, (s) => (s.mec.loc === 'bridge' ? 'BRIDGE CONTROL' : s.mec.loc === 'ecr' ? 'CONTROL ROOM CONTROL' : 'LOCAL CONTROL'), { anchor: 'middle', cls: 'mid' });
  m.dyn(155, 792, (s) => (s.mec.loc === 'bridge' ? (two ? 'pitch and speed follow this handle' : 'the engine follows this handle') : s.mec.loc === 'ecr' ? 'the order is repeated by the engineers' : 'engineers at the engine: allow time'), { anchor: 'middle', cls: 'note' });
  m.dyn(155, 824, (s) => (s.mec.rcFail ? '▲ REMOTE CONTROL DEAD ▲' : s.mec.wrongWay ? '▲ WRONG WAY ▲' : s.mec.tgMismatch ? '▲ NOT ACKNOWLEDGED ▲' : ''), { anchor: 'middle', cls: 'state-warn mid' });
  m.text(155, 860, 'amber = order · green frame = ECR reply', { anchor: 'middle', cls: 'note' });

  // ---------------- propulsion ----------------
  m.box(300, 85, 650, 385, 'PROPULSION');
  if (two) propellerPart(m); else enginePart(m);

  // ---------------- remote control panel ----------------
  m.box(970, 85, 600, 385, two ? 'PROPULSION REMOTE CONTROL · BRIDGE PANEL' : 'MAIN ENGINE REMOTE CONTROL · BRIDGE PANEL');
  m.text(990, 126, 'Control position', { cls: 'note' });
  [['bridge', 'BRIDGE'], ['ecr', 'CONTROL ROOM'], ['local', 'LOCAL']].forEach(([l, n], i) => m.lamp(1000 + i * 150, 146, { label: n, fn: (s) => s.mec.loc === l, color: l === 'bridge' ? 'green' : 'amber', r: 8 }));
  m.button(1410, 124, 140, 44, 'REQUEST\nBRIDGE CONTROL', () => {
    const s = sim.s; if (s.mec.loc === 'bridge') return ui.toast('The bridge has the control already');
    const on = !s.mec.req;
    sim.set('mec.req', on ? 'bridge' : '', null); sim.log(on ? 'BRIDGE The bridge requests control of the main engine' + (two ? 's' : '') : 'BRIDGE Request for bridge control withdrawn', 'bridge');
    return undefined;
  }, { active: (s) => s.mec.req === 'bridge', color: 'amber' });
  if (two) twinPanel(m, go); else enginePanel(m, sim);

  // ---------------- steering stand ----------------
  m.box(300, 490, 650, 385, 'STEERING STAND');
  m.gauge(420, 640, 95, { label: 'RUDDER ANGLE', unit: '°', min: -40, max: 40, ticks: 8, labelEvery: 1, fn: (s) => s.sg.rudder, dec: 0, zones: [[-40, -35, 'r'], [35, 40, 'r']] });
  m.text(420, 772, 'port −   ·   starboard +', { anchor: 'middle', cls: 'note' });
  m.text(560, 548, 'Heading', { cls: 'note' }); m.dyn(560, 580, (s) => String(Math.round(s.ship.heading) % 360).padStart(3, '0') + '°', { cls: 'big' });
  m.text(680, 548, 'Rate of turn', { cls: 'note' }); m.dyn(680, 580, (s) => `${s.ship.rot >= 0 ? '+' : '−'}${fmt(Math.abs(s.ship.rot) * 60, 0)} °/min`, { cls: 'mid' });
  m.text(820, 548, 'Rudder order', { cls: 'note' }); m.dyn(820, 580, (s) => `${fmt(s.sg.cmd, 0)}°`, { cls: 'mid' });
  m.text(560, 618, 'Steering mode', { cls: 'note' });
  m.button(560, 626, 110, 36, 'HAND', () => sim.set('sg.src', 'hand', 'Steering mode HAND'), { active: (s) => s.sg.src !== 'auto', color: 'green' });
  m.button(680, 626, 130, 36, 'AUTOPILOT', () => { sim.set('sg.course', Math.round(sim.s.ship.heading) % 360, null); sim.set('sg.src', 'auto', 'Steering mode AUTOPILOT'); }, { active: (s) => s.sg.src === 'auto', color: 'green' });
  m.dyn(825, 650, (s) => (s.sg.local ? 'LOCAL STEERING' : ''), { cls: 'state-warn' });
  m.text(560, 692, 'Helm (hand steering)', { cls: 'note' });
  [-35, -20, -10, -5, 0, 5, 10, 20, 35].forEach((a, i) => m.button(560 + i * 42, 700, 38, 34, a === 0 ? 'MID' : String(Math.abs(a)), () => { sim.set('sg.helm', a, null); sim.log(`BRIDGE Helm ${a === 0 ? 'midships' : Math.abs(a) + '° ' + (a > 0 ? 'starboard' : 'port')}`, 'action'); }, { active: (s) => s.sg.src !== 'auto' && s.sg.helm === a, color: a < 0 ? 'red' : 'green' }));
  m.text(560, 752, 'port', { cls: 'note' }); m.text(934, 752, 'starboard', { cls: 'note', anchor: 'end' });
  m.text(560, 786, 'Autopilot course', { cls: 'note' });
  [-10, -1, 1, 10].forEach((dv, i) => m.button(560 + i * 62 + (i > 1 ? 96 : 0), 794, 56, 34, (dv > 0 ? '+' : '−') + Math.abs(dv) + '°', () => sim.set('sg.course', (((sim.s.sg.course + dv) % 360) + 360) % 360, 'Autopilot course')));
  m.dyn(732, 818, (s) => String(Math.round(s.sg.course) % 360).padStart(3, '0') + '°', { cls: 'mid', anchor: 'middle' });
  m.lamp(330, 800, { label: 'Steering gear pump 1', fn: (s) => s.m.sgp1.on, color: 'green', r: 7 });
  m.lamp(330, 826, { label: 'Steering gear pump 2', fn: (s) => s.m.sgp2.on, color: 'green', r: 7 });
  m.lamp(330, 852, { label: 'STEERING GEAR FAILURE', fn: (s) => alarm(s, 'SG-FAIL') || alarm(s, 'SG-DEV') || alarm(s, 'SG-OIL'), color: 'red', r: 7 });

  // ---------------- engine room: orders and alarm panel ----------------
  m.box(970, 490, 600, 385, 'ENGINE ROOM · ORDERS AND ALARM PANEL');
  m.text(990, 532, 'Orders to the engine room', { cls: 'note' });
  Object.entries(SUB).forEach(([k, n], i) => m.button(990 + i * 190, 540, 180, 40, n.replace(' · ', '\n'), () => { sim.set('mec.sub', k, null); sim.log('BRIDGE ' + n.replace(' · ', ' - '), 'bridge'); }, { active: (s) => s.mec.sub === k, color: k === 'sby' ? 'amber' : 'green' }));
  m.button(990, 592, 180, 36, 'CALL ENGINE ROOM', () => sim.log('BRIDGE The bridge calls the engine control room', 'bridge'));
  m.button(1180, 592, 180, 36, 'REQUEST MORE SPEED', () => sim.log('BRIDGE The bridge asks: is more speed available?', 'bridge'));
  m.button(1370, 592, 180, 36, 'PILOT ON BOARD', () => sim.log('BRIDGE Pilot on board - engines on stand-by for manoeuvring', 'bridge'));
  m.text(990, 662, 'Engine room alarm panel (group alarms)', { cls: 'note' });
  const G = [[two ? 'PROPULSION LOST' : 'MAIN ENGINE SHUT-DOWN', (s) => s.mec.sd, 'red'], [two ? 'ENGINE LOST OR REDUCED' : 'MAIN ENGINE SLOW-DOWN', (s) => s.mec.sld || s.mec.sldT > 0, 'amber'], ['FIRE IN THE ENGINE ROOM', (s) => alarm(s, 'FIRE-ER'), 'red'],
    ['BLACK-OUT', (s) => !s.el.bus.live, 'red'], ['BILGE LEVEL HIGH / FLOODING', (s) => alarm(s, 'BLG-FLOOD') || alarm(s, 'BLG-AFTP') || alarm(s, 'BLG-AFTS') || alarm(s, 'BLG-FWD'), 'red'], ['STEERING GEAR', (s) => alarm(s, 'SG-FAIL') || alarm(s, 'SG-DEV') || alarm(s, 'SG-OIL'), 'red'],
    ['MACHINERY ALARM', (s) => s.al.n > 0, 'amber'], ['ALARM NOT ACKNOWLEDGED', (s) => s.al.unack > 0, 'amber'], ['ENGINEER CALL', (s) => s.watch && s.watch.call, 'red']];
  G.forEach(([l, fn, c], i) => m.lamp(1000 + (i % 2) * 290, 686 + Math.floor(i / 2) * 27, { label: l, fn, color: c, r: 7 }));
  m.lamp(1290, 794, { label: 'ENGINE ROOM UNATTENDED (UMS)', fn: (s) => s.watch && s.watch.ums, color: 'blue', r: 7 });
  m.val(990, 842, { label: 'Active alarms', fn: (s) => s.al.n, dec: 0, w: 80 });
  m.val(1085, 842, { label: 'Sea state', fn: (s) => (s.env.weather < 0.2 ? 'calm' : s.env.weather < 0.5 ? 'moderate' : s.env.weather < 0.8 ? 'rough' : 'heavy'), w: 100 });
  m.val(1200, 842, { label: 'Draught aft', fn: (s) => s.bal.dA, unit: 'm', dec: 1, w: 90 });
  m.val(1305, 842, { label: 'Trim', fn: (s) => s.bal.trim, unit: 'm', dec: 1, w: 80 });
  m.val(1400, 842, { label: 'Heel', fn: (s) => s.bal.heel, unit: '°', dec: 1, w: 80 });
  m.val(1495, 842, { label: 'Sea', fn: (s) => s.env.tSea, unit: '°C', dec: 0, w: 70 });

  // ---------------- bow thruster ----------------
  m.box(30, 895, 1540, 190, 'BOW THRUSTER · BRIDGE PANEL');
  const BL = [['THRUSTER READY', (s) => s.bt && s.bt.ready, 'green'], ['MOTOR RUNNING', (s) => s.m.bt.on, 'green'],
    ['WAITING FOR POWER', (s) => !!s.m.bt.hcw, 'amber'], ['LOAD LIMIT ACTIVE', (s) => s.bt && s.bt.limOn, 'amber'],
    ['HYDRAULIC PRESSURE LOW', (s) => alarm(s, 'BT-HYD'), 'red'], ['THRUSTER TRIPPED', (s) => s.m.bt.trip || s.m.btp.trip, 'red']];
  BL.forEach(([l, fn, c], i) => m.lamp(60 + (i % 2) * 230, 945 + Math.floor(i / 2) * 27, { label: l, fn, color: c, r: 7 }));
  m.button(50, 1030, 100, 36, 'START', () => { const r = sim.motor('bt', 'start'); if (r) ui.toast('Bow thruster: ' + r); });
  m.button(160, 1030, 100, 36, 'STOP', () => sim.motor('bt', 'stop'));
  m.button(270, 1030, 230, 36, 'REQUEST FROM ENGINE ROOM', () => sim.log('BRIDGE The bridge asks for the bow thruster to be made ready', 'bridge'));
  const BX = 560, BW = 568, bx = (x) => BX + (BW * (Math.max(-1, Math.min(1, x)) + 1)) / 2;
  m.el('rect', { x: BX, y: 940, width: BW, height: 18, fill: '#0b1118', stroke: '#2a3947' });
  const bFill = m.el('rect', { y: 942, height: 14, fill: '#4aa3df' }), bOrd = m.el('path', { fill: '#ffd166' });
  [-1, -0.5, 0, 0.5, 1].forEach((x) => m.text(bx(x), 974, `${Math.abs(x * 100)}`, { cls: 'gnum', anchor: 'middle' }));
  m.text(BX - 8, 953, 'PORT', { cls: 'note', anchor: 'end' }); m.text(BX + BW + 8, 953, 'STBD', { cls: 'note' });
  m.text(BX + BW / 2, 990, 'bar: pitch indicated · ▼ order', { cls: 'note', anchor: 'middle' });
  m.on((s) => {
    const b = s.bt; if (!b) return;
    const x0 = bx(0), x1 = bx(b.ind); bFill.setAttribute('x', Math.min(x0, x1).toFixed(1)); bFill.setAttribute('width', Math.abs(x1 - x0).toFixed(1));
    const xo = bx(b.cmd); bOrd.setAttribute('d', `M${xo - 7} 928 L${xo + 7} 928 L${xo} 938 Z`);
  });
  [[-1, 'PORT 100'], [-0.5, 'PORT 50'], [-0.2, 'PORT 20'], [0, 'ZERO'], [0.2, 'STBD 20'], [0.5, 'STBD 50'], [1, 'STBD 100']].forEach(([x, l], i) =>
    m.button(BX + i * 82, 1000, 76, 40, l.replace(' ', '\n'), () => { sim.set('bt.cmd', x, null); sim.log(`BRIDGE Bow thruster ${x === 0 ? 'pitch to zero' : l.toLowerCase()}`, 'bridge'); }, { active: (s) => s.bt && Math.abs(s.bt.cmd - x) < 0.001, color: x < 0 ? 'red' : x > 0 ? 'green' : '' }));
  m.text(BX, 1066, 'The lever orders the blade pitch; the motor runs at constant speed. Start with the lever at zero.', { cls: 'note' });
  m.val(1180, 960, { label: 'Pitch indicated', fn: (s) => (s.bt ? s.bt.ind * 100 : 0), unit: '%', dec: 0, w: 120 });
  m.val(1320, 960, { label: 'Motor load', fn: (s) => (s.bt ? (s.bt.p / (1000 / 0.9)) * 100 : 0), unit: '%', dec: 0, w: 110 });
  m.val(1450, 960, { label: 'Limit', fn: (s) => (s.bt ? s.bt.lim * 100 : 0), unit: '%', dec: 0, w: 100 });
  m.val(1180, 1030, { label: 'Rate of turn', fn: (s) => s.ship.rot * 60, unit: '°/min', dec: 1, w: 130 });
  m.val(1330, 1030, { label: 'Speed', fn: (s) => s.ship.kn, unit: 'kn', dec: 1, w: 100 });
  m.dyn(1450, 1048, (s) => (Math.abs(s.ship.kn) > 6 ? 'little effect above 6 kn' : ''), { cls: 'note' });
  return m;
}

// ---------------- first ship: one two-stroke engine, fixed propeller ----------------
function enginePart(m) {
  m.gauge(420, 235, 95, { label: 'SHAFT RPM', min: -100, max: 140, ticks: 12, labelEvery: 2, fn: (s) => s.me.rpm, dec: 0, zones: [[52, 60, 'r'], [-60, -52, 'r'], [122, 140, 'r']] });
  m.gauge(650, 235, 95, { label: 'SPEED LOG', unit: 'kn', min: 0, max: 18, ticks: 9, labelEvery: 1, fn: (s) => Math.max(0, s.ship.kn), dec: 1 });
  m.gauge(850, 180, 62, { label: 'START AIR', unit: 'bar', min: 0, max: 35, ticks: 7, labelEvery: 1, fn: (s) => s.air.pMe, dec: 1, zones: [[0, 12, 'r'], [12, 15, 'y'], [15, 32, 'g']] });
  m.gauge(850, 335, 62, { label: 'LOAD', unit: '%', min: 0, max: 110, ticks: 11, fn: (s) => s.me.load, dec: 0, zones: [[100, 110, 'r']] });
  m.val(325, 385, { label: 'Speed set-point', fn: (s) => s.mec.sp * s.mec.dir, unit: 'rpm', dec: 0, w: 110 });
  m.val(450, 385, { label: 'Distance run', fn: (s) => s.ship.dist, unit: 'nm', dec: 1, w: 110 });
  m.val(575, 385, { label: 'Propeller slip', fn: (s) => s.ship.slip, unit: '%', dec: 0, w: 100 });
  m.val(690, 385, { label: 'Astern speed', fn: (s) => Math.max(0, -s.ship.kn), unit: 'kn', dec: 1, w: 90 });
  m.dyn(325, 448, (s) => `Engine: ${{ stop: 'STOPPED', air: 'STARTING', fire: 'STARTING', run: 'RUNNING', pause: 'START REPEATED' }[s.mec.state]}${s.mec.state === 'run' ? (s.mec.dir > 0 ? ' AHEAD' : ' ASTERN') : ''}${s.mec.loadProg ? '  ·  load programme: speed changes slowly' : ''}`, { cls: 'mid' });
}
function enginePanel(m, sim) {
  m.button(990, 186, 130, 46, 'EMERGENCY\nSTOP', () => sim.set('mec.emStop', sim.s.mec.emStop ? 0 : 1, 'ME emergency stop (bridge)'), { active: (s) => s.mec.emStop, color: 'red', cls: 'danger' });
  m.button(1130, 186, 130, 46, 'SLOW-DOWN\nCANCEL', () => sim.set('mec.sldCancel', sim.s.mec.sldCancel ? 0 : 1, 'Slow-down cancel (bridge)'), { active: (s) => s.mec.sldCancel, color: 'amber' });
  m.button(1270, 186, 130, 46, 'CANCEL\nLIMITERS', () => sim.set('mec.cancelLim', sim.s.mec.cancelLim ? 0 : 1, 'Cancel limiters and load programme (bridge)'), { active: (s) => s.mec.cancelLim, color: 'amber' });
  m.dyn(1410, 204, (s) => (s.mec.sldT > 0 && !s.mec.sld ? `slow-down in ${Math.max(0, 20 - s.mec.sldT).toFixed(0)} s` : ''), { cls: 'state-warn' });
  m.dyn(1410, 222, (s) => (s.mec.sldT > 0 && !s.mec.sld ? (s.al.sldCancellable ? 'can be cancelled' : 'cannot be cancelled') : ''), { cls: 'note' });
  const L = [['READY TO START', (s) => s.mec.blocked.length === 0 && s.mec.state === 'stop', 'green'], ['ENGINE RUNNING', (s) => s.mec.state === 'run', 'green'],
    ['START BLOCKED', (s) => s.mec.blocked.length > 0, 'amber'], ['START FAILURE', (s) => s.mec.startFail, 'red'],
    ['SLOW-DOWN PRE-WARNING', (s) => s.mec.sldT > 0 && !s.mec.sld, 'amber'], ['SLOW-DOWN', (s) => s.mec.sld, 'amber'],
    ['SHUT-DOWN', (s) => s.mec.sd, 'red'], ['LOAD PROGRAMME', (s) => s.mec.loadProg, 'blue'],
    ['BARRED SPEED RANGE', (s) => Math.abs(s.me.rpm) > 52 && Math.abs(s.me.rpm) < 60, 'red'], ['WRONG WAY', (s) => s.mec.wrongWay, 'red'],
    ['REMOTE CONTROL FAILURE', (s) => s.mec.rcDead, 'red'], ['FUEL LIMITER ACTIVE', (s) => s.mec.limScav || s.mec.limTq, 'amber']];
  L.forEach(([l, fn, c], i) => m.lamp(1000 + (i % 2) * 290, 268 + Math.floor(i / 2) * 27, { label: l, fn, color: c, r: 7 }));
  m.dyn(990, 448, (s) => (s.mec.sd ? 'Shut-down: ' + s.mec.sdReason : s.mec.sldReason ? 'Slow-down: ' + s.mec.sldReason : s.mec.blocked.length && s.mec.state === 'stop' ? 'Start blocked: ' + s.mec.blocked[0] : ''), { cls: 'state-bad' });
}

// ---------------- second ship: two engines on one shaft, controllable pitch. Pitch and speed stand side by side (46 CFR 113.37-5) ----------------
function propellerPart(m) {
  m.gauge(388, 210, 76, { label: 'SHAFT', unit: 'r/min', min: 0, max: 140, ticks: 14, fn: (s) => s.me.rpm, dec: 0, zones: [[122, 140, 'r']] });
  m.gauge(556, 210, 76, { label: 'PITCH', unit: '%', min: -80, max: 120, ticks: 10, labelEvery: 1, fn: (s) => s.ms.cpp.pct, zones: [[-80, -62, 'r'], [106, 120, 'r']] });
  m.gauge(724, 210, 76, { label: 'SPEED LOG', unit: 'kn', min: 0, max: 18, ticks: 9, labelEvery: 1, fn: (s) => Math.max(0, s.ship.kn), dec: 1 });
  [0, 1].forEach((i) => m.gauge(878, 166 + i * 122, 54, { label: `LOAD ${i + 1}`, unit: '%', min: 0, max: 120, ticks: 12, labelEvery: 2, fn: (s) => s.ms.e[i].load, dec: 0, zones: [[100, 110, 'y'], [110, 120, 'r']] }));
  m.val(325, 345, { label: 'Pitch ordered', fn: (s) => s.ms.cpp.ord, unit: '%', dec: 0, w: 96, alarm: 'CP-DEV' });
  m.val(432, 345, { label: 'Distance run', fn: (s) => s.ship.dist, unit: 'nm', dec: 1, w: 96 });
  m.val(539, 345, { label: 'Propeller slip', fn: (s) => s.ship.slip, unit: '%', dec: 0, w: 96 });
  m.val(646, 345, { label: 'Astern speed', fn: (s) => Math.max(0, -s.ship.kn), unit: 'kn', dec: 1, w: 96 });
  m.val(753, 345, { label: 'Starting air', fn: (s) => s.air.pMain, unit: 'bar', dec: 1, w: 96, alarm: 'AIR-ST-L' });
  [0, 1].forEach((i) => m.dyn(325, 404 + i * 22, (s) => `Engine ${i + 1}: ${engineState(s, i)}`, { cls: 'mid' }));
  m.dyn(325, 450, (s) => (s.ms.c.mode === 'const' ? 'Constant speed mode: the thrust is set by the pitch alone' : 'Combinator: pitch and speed change together') + (s.mec.loadProg ? '  ·  load programme: the thrust builds up slowly' : ''), { cls: 'note' });
}
function twinPanel(m, go) {
  const u = (s, i) => s.ms.c.e[i];
  [0, 1].forEach((i) => m.button(990 + i * 128, 186, 120, 46, `EMERGENCY\nSTOP ENGINE ${i + 1}`, () => { const es = u(m.ui.sim.s, i).es; go(es ? 'unstop' : 'estop', i + 1, es ? `ME${i + 1}: emergency stop pulled out (bridge)` : `ME${i + 1}: EMERGENCY STOP (bridge)`); }, { active: (s) => u(s, i).es, color: 'red', cls: 'danger' }));
  m.button(1246, 186, 140, 46, 'CANCEL LOAD\nREDUCTION', () => {
    const s = m.ui.sim.s, hit = [0, 1].filter((i) => u(s, i).lr || u(s, i).lrT > 0); if (!hit.length) return m.ui.toast('No load reduction is active');
    hit.forEach((i) => go('lrc', i + 1, `ME${i + 1}: load reduction cancelled (bridge)`)); return undefined;
  }, { active: (s) => u(s, 0).lrC || u(s, 1).lrC, color: 'amber' });
  m.button(1394, 186, 156, 46, 'CANCEL LOAD\nPROGRAMME', () => go('cancel', 0, m.ui.sim.s.ms.c.cancel ? 'Load programme in force again (bridge)' : 'Load programme cancelled (bridge)'), { active: (s) => s.ms.c.cancel, color: 'amber' });
  const both = (label, fn, c) => [0, 1].map((i) => [`ENGINE ${i + 1} ${label}`, (s) => fn(s, i), c]);
  const L = [...both('READY TO START', (s, i) => u(s, i).ready, 'green'), ...both('DRIVES THE SHAFT', (s, i) => s.ms.g.cl[i].lock, 'green'), ...both('SHUT DOWN', (s, i) => u(s, i).sd, 'red'),
    ['LOAD REDUCTION PRE-WARNING', (s) => s.mec.sldT > 0 && !u(s, 0).lr && !u(s, 1).lr, 'amber'], ['LOAD REDUCTION', (s) => u(s, 0).lr || u(s, 1).lr, 'amber'], ['LOAD PROGRAMME', (s) => s.mec.loadProg, 'blue'], ['PITCH HELD BACK', (s) => s.ms.c.lcOn, 'amber'],
    ['PITCH DOES NOT FOLLOW', (s) => alarm(s, 'CP-DEV'), 'red'], ['REMOTE CONTROL FAILURE', (s) => s.mec.rcDead, 'red']];
  L.forEach(([l, fn, c], i) => m.lamp(1000 + (i % 2) * 290, 268 + Math.floor(i / 2) * 27, { label: l, fn, color: c, r: 7 }));
  m.dyn(990, 448, (s) => (s.mec.sd ? 'Propulsion lost: ' + s.mec.sdReason : s.mec.sldReason || (s.mec.sldT > 0 ? 'Load reduction in a moment: ' + (u(s, 0).lrR || u(s, 1).lrR) : '')), { cls: 'state-bad' });
}
