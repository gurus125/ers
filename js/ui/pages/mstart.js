// Motor starting and heavy consumers: the large motors with their starters and what each is doing, the record
// of the last start (busbar voltage and frequency, current and speed of the motor), and the heavy consumer
// start request of the power management.
import { Mimic } from '../svg.js';
import { MOTORS } from '../../core/plant.js';
import { fits } from '../../core/ships.js';
import { MS, motorKva } from '../../models/motorstart.js';
import { EL } from '../../models/electrical.js';
import { fmt } from '../../core/util.js';

const ROWS = ['bt', 'chp1', 'chp2', 'bap1', 'bap2', 'lop1', 'lop2', 'mls1', 'mls2', 'dhp1', 'dhp2', 'firep', 'swp1', 'swp2'];

export function mstart(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Motor Starting and Heavy Consumers', 'Starting current and run-up of the induction motors · voltage dip on the main switchboard · heavy consumer start request of the power management');

  // ------------------------------------------------------------------ motors
  m.box(20, 90, 770, 420, 'LARGE MOTORS · STARTERS');
  const X = [40, 290, 420, 590, 690];
  ['Motor', 'kW · starter', 'State', 'Speed', 'Current'].forEach((h, i) => m.text(X[i], 128, h, { cls: 'gnum' }));
  const state = (s, id) => {
    const q = s.m[id];
    if (q.trip) return 'TRIPPED';
    if (q.hcw) return 'WAITING FOR POWER';
    if (!q.on) return q.cmd ? 'starting…' : 'stopped';
    if (q.ru) return q.ys ? (q.sm === 2 ? 'AUTOTRANSF.' : 'STAR') : q.tRu > 3 ? 'NOT AT SPEED' : 'running up';
    return 'running';
  };
  ROWS.filter((id) => fits(MOTORS[id], sim.s)).forEach((id, k) => {
    const y = 156 + k * 28, D = MOTORS[id];
    m.pump(X[0] + 10, y - 5, id, { sym: 'M', r: 10 });
    m.text(X[0] + 28, y, D.name.replace('Main ', '').replace('Cargo Hydraulic Power Pack', 'cargo hydraulic pack'), { cls: 'devlabel' });
    m.text(X[1], y, `${D.kW} · ${MS.starter[id] === 'yd' ? 'star-delta' : MS.starter[id] === 'at' ? 'autotransf.' : 'direct'}${MS.heavy[id] ? ' · HC' : ''}`, { cls: 'gnum' });
    m.dyn(X[2], y, (s) => state(s, id), { cls: 'gnum' });
    m.bar(X[3], y - 10, 80, 10, { horiz: true, min: 0, max: 1, fn: (s) => s.m[id].n || 0 });
    m.dyn(X[4], y, (s) => (s.m[id].on ? `${fmt(s.m[id].ist || 0, 1)} × In` : ''), { cls: 'gnum' });
  });
  m.text(40, 496, 'Click a motor to start or stop it. In = rated current; a running motor shows its load. HC = heavy consumer.', { cls: 'note' });

  // ------------------------------------------------------------------ start record
  m.box(810, 90, 770, 420, 'LAST START · main switchboard');
  const RX0 = 860, RX1 = 1550, RY0 = 420, RY1 = 140;
  const px = (t) => RX0 + ((RX1 - RX0) * t) / MS.rec;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#2a3947' });
  for (let k = 0; k <= 5; k++) { const y = RY0 - ((RY0 - RY1) * k) / 5; m.el('line', { x1: RX0, x2: RX1, y1: y, y2: y, stroke: '#1d2a36' }); m.text(RX0 - 6, y + 4, `${50 + 12 * k}`, { cls: 'gnum', anchor: 'end' }); m.text(RX1 + 6, y + 4, `${(k * 1.4).toFixed(1)}`, { cls: 'gnum' }); }
  for (let t = 0; t <= MS.rec; t += 3) m.text(px(t), RY0 + 16, `${t} s`, { cls: 'gnum', anchor: 'middle' });
  const yV = (v) => RY0 - ((RY0 - RY1) * (Math.min(Math.max(v * 100, 50), 110) - 50)) / 60;           // % of 450 V
  const yF = (f) => RY0 - ((RY0 - RY1) * (Math.min(Math.max(f, 54), 62) - 54)) / 8;                    // Hz, 54..62
  const yI = (i) => RY0 - ((RY0 - RY1) * Math.min(Math.max(i, 0), 7)) / 7;                            // × In
  const lV = m.el('polyline', { fill: 'none', stroke: '#4aa3df', 'stroke-width': 1.8 }), lF = m.el('polyline', { fill: 'none', stroke: '#7ad07a', 'stroke-width': 1.4 }), lI = m.el('polyline', { fill: 'none', stroke: '#ff9d3b', 'stroke-width': 1.8 }), lN = m.el('polyline', { fill: 'none', stroke: '#c9a7ff', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
  m.el('line', { x1: RX0, x2: RX1, y1: yV(MS.drop), y2: yV(MS.drop), stroke: '#7a3b34', 'stroke-dasharray': '4 4' });
  m.text(RX0, 452, 'blue: busbar voltage % (left, 50–110) · green: frequency 54–62 Hz · orange: motor current × In (right, 0–7) · violet: speed', { cls: 'gnum' });
  m.text(RX0, 468, 'dashed red: contactors drop out', { cls: 'gnum' });
  m.dyn(RX0, 492, (s) => { const L = s.el.ms && s.el.ms.last; if (!L) return 'No start recorded yet.'; return `${MOTORS[L.id].name}, ${L.method}: peak ${fmt(L.iMax, 1)} × In, voltage down to ${fmt(L.vMin * 100, 0)} %, frequency to ${fmt(L.fMin * 60, 2)} Hz, ${L.tripped ? 'TRIPPED by its overload relay' : L.tRu > 0 ? `at speed after ${fmt(L.tRu, 1)} s` : 'not at speed'}`; }, { cls: 'gnum' });
  let lastLen = -1, lastId = '';
  m.on((s) => {
    const ms = s.el.ms; if (!ms) return;
    const r = ms.rec || [];
    if (r.length === lastLen && ms.recId === lastId) return;
    lastLen = r.length; lastId = ms.recId;
    const pts = (f) => r.map((q) => `${px(q[0]).toFixed(1)},${f(q).toFixed(1)}`).join(' ');
    lV.setAttribute('points', pts((q) => yV(q[1]))); lF.setAttribute('points', pts((q) => yF(q[2]))); lI.setAttribute('points', pts((q) => yI(q[3]))); lN.setAttribute('points', pts((q) => RY0 - (RY0 - RY1) * q[4]));
  });

  // ------------------------------------------------------------------ heavy consumers
  m.box(20, 530, 770, 350, 'HEAVY CONSUMER START REQUEST · power management');
  const cap = (s) => (s.el.shore.cb ? EL.shorePr : s.el.gen.filter((g) => g.cb).length * EL.Pr + (s.el.sg.cb ? s.el.sg.cap : 0));
  m.val(40, 580, { label: 'Generators on line', fn: (s) => s.el.gen.filter((g) => g.cb).length, dec: 0, w: 140 });
  m.val(200, 580, { label: 'Capacity', fn: cap, unit: 'kW', dec: 0, w: 120 });
  m.val(340, 580, { label: 'Load', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 120 });
  m.val(480, 580, { label: 'Available (90 %)', fn: (s) => cap(s) * 0.9 - s.el.bus.p, unit: 'kW', dec: 0, w: 150 });
  ['chp1', 'chp2', 'bt'].forEach((id, k) => {
    const y = 640 + k * 28;
    m.text(40, y, `${MOTORS[id].name}: needs ${fmt((MOTORS[id].kW / 0.9) * MS.margin, 0)} kW`, { cls: 'devlabel' });
    m.dyn(420, y, (s) => { const q = s.m[id]; return q.hcw ? `waiting ${fmt(q.hcT || 0, 0)} s for power` : q.on ? 'running' : q.trip ? 'tripped' : 'stopped'; }, { cls: 'gnum' });
    m.lamp(640, y - 4, { label: 'REQUEST', color: 'amber', fn: (s) => !!s.m[id].hcw });
  });
  [
    'A heavy consumer asks the power management before it starts. If the generators on line',
    'cannot spare its full-load power, the stand-by generator is started, synchronised and',
    'loaded first; then the start is released. Starting two at once, or by hand on a weak',
    'switchboard, gives the full starting dip on one generator.',
  ].forEach((t, j) => m.text(40, 740 + j * 18, t, { cls: 'note' }));
  m.val(40, 840, { label: 'Busbar voltage', fn: (s) => s.el.bus.v * EL.Vn, unit: 'V', dec: 0, w: 130, alarm: 'EL-VL' });
  m.val(190, 840, { label: 'Frequency', fn: (s) => s.el.bus.f, unit: 'Hz', dec: 2, w: 120, alarm: 'EL-FL' });
  m.val(330, 840, { label: 'Starting kvar', fn: (s) => (s.el.ms ? s.el.ms.qx : 0), unit: 'kvar', dec: 0, w: 130 });

  // ------------------------------------------------------------------ notes
  m.box(810, 530, 770, 350, 'NOTES');
  [
    'An induction motor at standstill draws about six times its rated current at a power factor',
    'near 0.4: mostly reactive current, which pulls the generator voltage down through its',
    'transient reactance. The voltage regulators bring most of it back within half a second.',
    `The dip is about ${MS.xd} × starting kvar / kVA on line, a little less as the voltage falls: a ${MOTORS.firep.kW} kW`,
    `pump direct on line takes a few per cent from one generator, a ${MOTORS.chp1.kW} kW pack about a fifth.`,
    'Star-delta: in star each winding sees 1/√3 of the voltage, so current and torque are a',
    'third. The change-over to delta should come near full speed: too early, and the current',
    'jumps again almost as for a direct start.',
    'A motor that cannot reach its speed (stalled, overloaded, too low a voltage) draws many',
    'times its rated current: the thermal overload relay trips it in seconds to minutes.',
    `Below about ${MS.drop * 100} % voltage the contactors of running motors drop out; motors with a restart`,
    `sequence come back by themselves. Motor rated kVA = kW / (η · cos φ): ${fmt(motorKva('chp1'), 0)} kVA for a pack.`,
  ].forEach((t, j) => m.text(830, 570 + j * 22, t, { cls: 'note' }));
  return m;
}
