// Bow thruster: the controllable pitch tunnel thruster with its hydraulic pitch system, the motor and its
// autotransformer starter, the start interlocks, and the load limitation and reserve of the power management.
import { Mimic } from '../svg.js';
import { BT, BT_IN, pitchForPower } from '../../models/thruster.js';
import { MS, motorKva } from '../../models/motorstart.js';
import { EL } from '../../models/electrical.js';
import { fmt } from '../../core/util.js';

const IN_BT = (motorKva('bt') * 1000) / (Math.sqrt(3) * EL.Vn);           // rated current of the thruster motor [A]
const side = (x) => (Math.abs(x) < 0.005 ? '0' : `${fmt(Math.abs(x) * 100, 0)} ${x > 0 ? 'STBD' : 'PORT'}`);

export function thruster(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Bow Thruster', `Controllable pitch tunnel thruster, ${BT.kW} kW at constant speed · autotransformer start · hydraulic pitch control · load limitation by the power management`);

  // ------------------------------------------------------------------ thruster and pitch
  m.box(20, 90, 760, 420, 'THRUSTER · PITCH CONTROL');
  // tunnel across the bow with the propeller; the arrow shows the side the indicated pitch pushes the bow to
  m.el('rect', { x: 70, y: 196, width: 380, height: 64, rx: 4, fill: '#0b1118', stroke: '#4b5d6e', 'stroke-width': 2 });
  m.text(80, 188, 'PORT', { cls: 'gnum' }); m.text(440, 188, 'STBD', { cls: 'gnum', anchor: 'end' });
  m.el('line', { x1: 260, y1: 228, x2: 260, y2: 318, stroke: '#8aa0b3', 'stroke-width': 5 });       // shaft to the motor above the tunnel
  m.el('circle', { cx: 260, cy: 228, r: 11, fill: '#2b3a48', stroke: '#8aa0b3' });
  const blade = [m.el('line', { stroke: '#c8d4df', 'stroke-width': 5, 'stroke-linecap': 'round' }), m.el('line', { stroke: '#c8d4df', 'stroke-width': 5, 'stroke-linecap': 'round' })];
  const arr = m.el('path', { fill: '#4aa3df', opacity: 0.85 });
  m.pump(260, 340, 'bt', { sym: 'M', r: 20, label: 'Thruster motor', ly: 40 });
  m.pump(120, 340, 'btp', { r: 14, label: 'Hydraulic pump', ly: 32 });
  m.el('line', { x1: 134, y1: 340, x2: 200, y2: 340, stroke: '#b08a3c', 'stroke-width': 2 });
  m.el('line', { x1: 200, y1: 340, x2: 200, y2: 262, stroke: '#b08a3c', 'stroke-width': 2 });
  m.on((s) => {
    const b = s.bt; if (!b) return;
    const a = (b.pitch * 35 * Math.PI) / 180, L = 26;                    // blade angle grows with the pitch
    blade[0].setAttribute('x1', 260); blade[0].setAttribute('y1', 228); blade[0].setAttribute('x2', (260 + L * Math.sin(a)).toFixed(1)); blade[0].setAttribute('y2', (228 - L * Math.cos(a)).toFixed(1));
    blade[1].setAttribute('x1', 260); blade[1].setAttribute('y1', 228); blade[1].setAttribute('x2', (260 - L * Math.sin(a)).toFixed(1)); blade[1].setAttribute('y2', (228 + L * Math.cos(a)).toFixed(1));
    const k = s.m.bt.on ? b.ind : 0, len = 150 * Math.abs(k), dir = k >= 0 ? 1 : -1, x0 = 260 + dir * 30;
    arr.setAttribute('d', len < 4 ? '' : `M${x0} 222 L${x0 + dir * len} 222 L${x0 + dir * len} 214 L${x0 + dir * (len + 16)} 228 L${x0 + dir * len} 242 L${x0 + dir * len} 234 L${x0} 234 Z`);
  });
  m.text(70, 140, 'Arrow: thrust to the side the indicated pitch gives', { cls: 'note' });

  // pitch indicator, −100 … +100 %, with the order and the limit of the power management
  const PX = 500, PW = 250, PY = 150, pc = (x) => PX + (PW * (Math.max(-1, Math.min(1, x)) + 1)) / 2;
  m.text(PX, PY - 14, 'Pitch indicated (bar) · order (▼) · limit (|)', { cls: 'gnum' });
  m.el('rect', { x: PX, y: PY, width: PW, height: 22, fill: '#0b1118', stroke: '#2a3947' });
  const pFill = m.el('rect', { y: PY + 2, height: 18, fill: '#4aa3df' });
  const ordMark = m.el('path', { fill: '#ffd166' });
  const limL = m.el('line', { y1: PY - 3, y2: PY + 25, stroke: '#ff9d3b', 'stroke-width': 2 }), limR = m.el('line', { y1: PY - 3, y2: PY + 25, stroke: '#ff9d3b', 'stroke-width': 2 });
  [-1, -0.5, 0, 0.5, 1].forEach((x) => { m.el('line', { x1: pc(x), x2: pc(x), y1: PY + 22, y2: PY + 28, stroke: '#6b7d8e' }); m.text(pc(x), PY + 42, `${Math.abs(x * 100)}`, { cls: 'gnum', anchor: 'middle' }); });
  m.text(PX, PY + 58, 'PORT', { cls: 'gnum' }); m.text(PX + PW, PY + 58, 'STBD', { cls: 'gnum', anchor: 'end' });
  m.on((s) => {
    const b = s.bt; if (!b) return;
    const x0 = pc(0), x1 = pc(b.ind);
    pFill.setAttribute('x', Math.min(x0, x1).toFixed(1)); pFill.setAttribute('width', Math.abs(x1 - x0).toFixed(1));
    const xo = pc(b.cmd); ordMark.setAttribute('d', `M${xo - 7} ${PY - 12} L${xo + 7} ${PY - 12} L${xo} ${PY - 2} Z`);
    const on = b.limOn || b.lim < 0.995;
    for (const [l, x] of [[limL, -b.lim], [limR, b.lim]]) { l.setAttribute('x1', pc(x)); l.setAttribute('x2', pc(x)); l.setAttribute('opacity', on ? 1 : 0); }
  });
  // the lever: order buttons
  const ORD = [[-1, 'PORT\n100'], [-0.5, 'PORT\n50'], [0, 'ZERO'], [0.5, 'STBD\n50'], [1, 'STBD\n100']];
  ORD.forEach(([x, lab], i) => m.button(PX - 10 + i * 54, 236, 48, 40, lab, () => sim.set('bt.cmd', x, 'Bow thruster pitch order'), { active: (s) => s.bt && Math.abs(s.bt.cmd - x) < 0.001 }));
  m.button(PX - 10, 286, 75, 26, '◀ 10 %', () => sim.set('bt.cmd', Math.max(-1, Math.round((sim.s.bt.cmd - 0.1) * 10) / 10), 'Bow thruster pitch order'));
  m.button(PX + 190, 286, 75, 26, '10 % ▶', () => sim.set('bt.cmd', Math.min(1, Math.round((sim.s.bt.cmd + 0.1) * 10) / 10), 'Bow thruster pitch order'));
  m.val(PX, 350, { label: 'Order', fn: (s) => (s.bt ? side(s.bt.cmd) : '—'), w: 110 });
  m.val(PX + 130, 350, { label: 'Pitch indicated', fn: (s) => (s.bt ? side(s.bt.ind) : '—'), w: 120 });
  m.val(PX, 410, { label: 'Limit (PMS)', fn: (s) => (s.bt ? fmt(s.bt.lim * 100, 0) : 0), unit: '%', w: 110, alarm: 'BT-LIM' });
  m.val(PX + 130, 410, { label: 'Hydraulic pressure', fn: (s) => (s.bt ? s.bt.hyd : 0), unit: 'bar', dec: 0, w: 120, alarm: 'BT-HYD' });
  m.text(40, 440, `Pitch moves at ${fmt(BT.rate * 100, 0)} %/s on an order and is taken back at ${fmt(BT.rateLim * 100, 0)} %/s by the load limitation;`, { cls: 'note' });
  m.text(40, 458, 'without hydraulic pressure the blades stay where they are. The control holds the indicated pitch.', { cls: 'note' });
  m.text(40, 476, `Start: pitch at zero (±${fmt(BT.zero * 100, 0)} %), hydraulic pressure above ${BT.pHydLow} bar, power released by the PMS.`, { cls: 'note' });

  // ------------------------------------------------------------------ motor and supply
  m.box(800, 90, 780, 420, 'MOTOR · STARTER · SHIP');
  const state = (s) => {
    const q = s.m.bt;
    if (q.trip) return 'TRIPPED';
    if (q.hcw) return 'WAITING FOR POWER (PMS)';
    if (!q.on) return q.cmd ? 'starting…' : 'stopped';
    if (q.ru) return q.ys ? `AUTOTRANSFORMER ${fmt(MS.tap * 100, 0)} %` : 'running up';
    return 'running';
  };
  m.text(830, 136, 'State', { cls: 'gnum' });
  m.dyn(900, 136, state, { cls: 'devlabel' });
  m.val(830, 180, { label: 'Current', fn: (s) => (s.m.bt.on ? (s.m.bt.ist || 0) * IN_BT : 0), unit: 'A', dec: 0, w: 120 });
  m.val(970, 180, { label: 'Power', fn: (s) => (s.bt ? s.bt.p : 0), unit: 'kW', dec: 0, w: 120 });
  m.val(1110, 180, { label: 'Speed', fn: (s) => (s.m.bt.n || 0) * 100, unit: '%', dec: 0, w: 110 });
  m.val(1240, 180, { label: 'Winding temp.', fn: (s) => (s.bt ? s.bt.tw : 0), unit: '°C', dec: 0, w: 120, alarm: 'BT-TW' });
  m.bar(1400, 150, 18, 120, { min: 20, max: 180, mark: BT.twTrip, fn: (s) => (s.bt ? s.bt.tw : 0), warn: (s) => s.bt && s.bt.tw > BT.twAl });
  m.text(1428, 160, `trip ${BT.twTrip} °C`, { cls: 'gnum' });
  m.text(1428, 178, `alarm ${BT.twAl} °C`, { cls: 'gnum' });
  m.text(830, 236, `Rated ${BT.kW} kW, ${fmt(motorKva('bt'), 0)} kVA, ${fmt(IN_BT, 0)} A at ${EL.Vn} V. Autotransformer on the ${fmt(MS.tap * 100, 0)} % tap: ${fmt(MS.tap * MS.tap * 100, 0)} % of the`, { cls: 'note' });
  m.text(830, 254, `direct-on-line current and torque; change-over to full voltage after ${MS.tAT} s.`, { cls: 'note' });

  m.text(830, 296, 'START INTERLOCKS', { cls: 'gnum' });
  m.lamp(840, 320, { label: 'Hydraulic pump running with pressure', fn: (s) => s.m.btp.on && s.bt && s.bt.hyd >= BT.pHydLow });
  m.lamp(840, 346, { label: 'Pitch indicated at zero', fn: (s) => s.bt && Math.abs(s.bt.ind) <= BT.zero });
  m.lamp(840, 372, { label: 'Power released by the PMS (or running)', fn: (s) => s.m.bt.on || !!s.m.bt.hcOk });
  m.lamp(840, 398, { label: 'READY (at speed, pitch control in service)', fn: (s) => s.bt && s.bt.ready });

  m.text(1200, 296, 'SHIP', { cls: 'gnum' });
  m.val(1200, 330, { label: 'Speed', fn: (s) => s.ship.kn, unit: 'kn', dec: 1, w: 110 });
  m.val(1330, 330, { label: 'Heading', fn: (s) => s.ship.heading, unit: '°', dec: 0, w: 110 });
  m.val(1200, 390, { label: 'Rate of turn', fn: (s) => s.ship.rot * 60, unit: '°/min', dec: 1, w: 130 });
  m.val(1350, 390, { label: 'Thrust (calc.)', fn: (s) => (s.bt ? Math.abs(s.bt.f) : 0), unit: 'kN', dec: 0, w: 120 });
  m.text(830, 440, `A tunnel thruster turns the ship well when she is stopped; its effect falls quickly as she gathers way: half at about`, { cls: 'note' });
  m.text(830, 458, `${BT.vHalf} knots. Alongside, the mooring lines hold her. Power at zero pitch is about ${fmt(BT.p0 * 100, 0)} % of the rating: a motor`, { cls: 'note' });
  m.text(830, 476, 'taking much more with the lever at zero has blades that are not at zero.', { cls: 'note' });

  // ------------------------------------------------------------------ power management
  m.box(20, 530, 760, 350, 'POWER MANAGEMENT · LOAD LIMITATION AND RESERVE');
  const nOn = (s) => s.el.gen.filter((g) => g.cb).length;
  const cap = (s) => (s.el.shore.cb ? EL.shorePr : nOn(s) * EL.Pr + (s.el.sg.cb ? s.el.sg.cap : 0));
  const avail = (s) => BT.limK * cap(s) - (s.el.bus.p - (s.bt ? s.bt.p : 0));
  m.val(40, 580, { label: 'Generators on line', fn: nOn, dec: 0, w: 140 });
  m.val(200, 580, { label: 'Capacity', fn: cap, unit: 'kW', dec: 0, w: 120 });
  m.val(340, 580, { label: 'Load', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 120 });
  m.val(480, 580, { label: 'Thruster', fn: (s) => (s.bt ? s.bt.p : 0), unit: 'kW', dec: 0, w: 120 });
  m.val(40, 640, { label: `For the thruster (${fmt(BT.limK * 100, 0)} %)`, fn: avail, unit: 'kW', dec: 0, w: 170 });
  m.val(230, 640, { label: 'Pitch it allows', fn: (s) => pitchForPower(avail(s) / BT_IN) * 100, unit: '%', dec: 0, w: 130 });
  m.val(380, 640, { label: 'Reserve kept', fn: (s) => (s.bt ? s.bt.reserve : 0), unit: 'kW', dec: 0, w: 130 });
  m.lamp(560, 616, { label: 'LIMITATION IN SERVICE', fn: (s) => s.bt && s.bt.pmsOk });
  m.lamp(560, 642, { label: 'LIMIT ACTIVE', color: 'amber', fn: (s) => s.bt && s.bt.limOn });
  m.lamp(560, 668, { label: 'START REQUEST', color: 'amber', fn: (s) => !!s.m.bt.hcw });
  [
    `The thruster is a heavy consumer: it may start only when the sets on line can spare its full power (${fmt(BT_IN, 0)} kW).`,
    `While it runs, the power management keeps that power in reserve: no set is stopped that the thruster may need.`,
    `It limits the pitch so that the sets on line carry at most ${fmt(BT.limK * 100, 0)} % of their rating, and takes it back at`,
    'once when a set is lost, faster than the preferential trip and the generator protection act.',
    'Without the limitation, one set lost at full pitch overloads the others: the frequency falls',
    'and the remaining sets trip — a black-out while manoeuvring. Good practice: on arrival and',
    'departure, enough sets on line to carry the thruster at full power with one set lost.',
  ].forEach((t, j) => m.text(40, 712 + j * 22, t, { cls: 'note' }));

  // ------------------------------------------------------------------ notes
  m.box(800, 530, 780, 350, 'NOTES');
  [
    'A controllable pitch thruster runs at constant speed; the bridge lever orders the blade pitch,',
    'the hydraulic servo moves the blades until the feedback transmitter reads the order.',
    `Power ≈ P_r (${BT.p0} + ${fmt(1 - BT.p0, 2)} |pitch|^1.5): the zero-pitch power is the losses of the propeller`,
    'turning in the water; thrust is proportional to the pitch (to the square of the speed).',
    'At the start the blades are at zero, so the motor runs up on the autotransformer against',
    'a small torque. The starting current is still more than twice the rated current: the',
    'voltage dip it causes is the reason for the heavy consumer start request.',
    'The winding temperature rises towards the room temperature plus about 85 K at rated',
    'current, with a time constant of a quarter of an hour; a failed cooling fan makes it',
    'two and a half times as much and the motor trips on its winding temperature.',
    'Thrust per kW, zero-pitch power and turning rate are typical of the size; other figures',
    "are the simulator's own.",
  ].forEach((t, j) => m.text(820, 570 + j * 24, t, { cls: 'note' }));
  return m;
}
