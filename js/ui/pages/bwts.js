// Ballast water treatment plant: the filter with its back-flush, the UV reactor with its lamps, sleeves,
// wipers and intensity sensor, the flow control valve and the by-pass; the control panel (lamps, fresh
// water flush, reference sensor check); the water at the sea chest; the organisms and the exchange state
// of every tank; the plant's log of operations for the Ballast Water Record Book.
import { Mimic } from '../svg.js';
import { BAL, waterOf } from '../../models/ballast.js';
import { orbClock } from '../../models/orb.js';
import { fmt } from '../../core/util.js';

export function bwts(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Ballast Water Treatment Plant', `Filter 50 µm and UV reactor · type-approved for ${BAL.qTa} m³/h at a UV transmittance of ${fmt(100 * BAL.uvtRef, 0)} % per cm · regulations D-1 (exchange) and D-2 (organisms) of the BWM Convention`);
  const flowing = (s) => s.bal.flow > 5;
  const ms = (s) => 1 + 0.5 * (s.f.bwts_sensor || 0);

  // ------------------------------------------------------------------ the plant
  m.box(20, 90, 980, 400, 'FILTER · UV REACTOR · FLOW CONTROL VALVE');
  m.pipe([[40, 300], [150, 300]], 'sw', flowing); m.arrow(52, 300, 0, 'sw'); m.text(40, 322, 'from the', { cls: 'devlabel' }); m.text(40, 336, 'ballast pumps', { cls: 'devlabel' });
  m.pipe([[80, 300], [80, 170], [900, 170], [900, 300]], 'sw', (s) => flowing(s) && s.v.balByp);
  m.valve(490, 170, 'balByp', { label: 'BY-PASS (emergency only: every m³ is recorded as NOT treated)', ly: -18, name: 'Treatment plant by-pass valve' });
  // filter
  m.box(150, 250, 150, 100, 'FILTER 50 µm', { labelY: 268 });
  m.bar(165, 280, 120, 14, { fn: (s) => s.bal.clog, min: 0, max: 3, horiz: true, warn: (s) => s.bal.clog > 1.5 });
  m.dyn(225, 318, (s) => `clogging ${fmt((100 * s.bal.clog) / 3, 0)} % · Δp ${fmt(s.bal.dpF, 2)} bar`, { cls: 'devlabel', anchor: 'middle' });
  m.lamp(165, 338, { label: 'Back-flush (30 s at 0.5 bar)', fn: (s) => s.bal.bw > 0, color: 'amber', r: 6 });
  m.pipe([[225, 350], [225, 400]], 'sw', (s) => s.bal.bw > 0); m.arrow(225, 408, 90, 'sw'); m.text(225, 430, 'back-flush water overboard', { cls: 'note', anchor: 'middle' });
  m.pipe([[300, 300], [370, 300]], 'sw', (s) => flowing(s) && !s.v.balByp);
  // UV reactor
  m.box(370, 220, 300, 160, 'UV REACTOR', { labelY: 238 });
  for (let i = 0; i < BAL.lamps; i++) {
    const x = 410 + i * 60;
    m.el('rect', { x: x - 6, y: 250, width: 12, height: 60, rx: 4, class: 'eq' });
    m.lamp(x, 325, { fn: (s) => s.bal.uv > 0.05 && !(s.f.bwts_lamp && i === BAL.lamps - 1), color: 'blue', r: 7 });
    m.text(x, 348, `L${i + 1}`, { cls: 'devlabel', anchor: 'middle' });
  }
  m.lamp(645, 280, { fn: (s) => s.bal.uvi > 5, color: 'blue', r: 6 }); m.text(645, 300, 'sensor', { cls: 'devlabel', anchor: 'middle' });
  m.lamp(645, 325, { fn: (s) => s.m.bwts.on && !s.f.bwts_wiper, color: 'green', r: 6 }); m.text(645, 348, 'wipers', { cls: 'devlabel', anchor: 'middle' });
  m.dyn(520, 370, (s) => `sleeves ${fmt(100 * s.bal.slv, 0)} % fouled · reactor ${fmt(s.bal.tR, 0)} °C`, { cls: 'devlabel', anchor: 'middle' });
  // flow control valve
  m.pipe([[670, 300], [960, 300]], 'sw', flowing); m.arrow(960, 300, 0, 'sw'); m.text(960, 280, 'to the tanks or overboard', { cls: 'devlabel', anchor: 'end' });
  m.el('path', { d: 'M747 291 L773 309 L773 291 L747 309 Z', class: 'vbody open' }); m.el('line', { x1: 760, y1: 300, x2: 760, y2: 278, class: 'vstem' }); m.el('rect', { x: 750, y: 264, width: 20, height: 14, rx: 2, class: 'eq' });
  m.dyn(760, 328, (s) => `FCV ${fmt(100 * s.bal.fcv, 0)} % open`, { cls: 'devlabel', anchor: 'middle' });
  m.val(340, 410, { label: 'Reactor temperature', fn: (s) => s.bal.tR, unit: '°C', dec: 0, w: 110, alarm: 'BWTS-TEMP' });
  m.val(465, 410, { label: 'UV intensity (sensor)', fn: (s) => s.bal.uvi, unit: '%', dec: 0, w: 110, alarm: ['BWTS-UV', 'BWTS-LAMP'] });
  m.val(590, 410, { label: 'UV dose (sensor)', fn: (s) => s.bal.doseM, unit: '', dec: 2, w: 110, alarm: 'BWTS-DOSE' });
  m.val(715, 410, { label: 'Flow the dose allows', fn: (s) => s.bal.qLim, unit: 'm³/h', dec: 0, w: 110 });
  m.val(840, 410, { label: 'Flow through the plant', fn: (s) => (s.v.balByp ? 0 : s.bal.flow), unit: 'm³/h', dec: 0, w: 110 });
  m.text(40, 462, 'Dose = intensity in the water × time in the reactor, relative to the type approval. The controller throttles the flow so that the dose its sensor sees', { cls: 'note' });
  m.text(40, 478, 'stays at the approved one; with the lamps not ready, or the intensity below its minimum, the flow control valve stays shut. Survivors of the dose: 10^(−2 D).', { cls: 'note' });

  // ------------------------------------------------------------------ control panel
  m.box(20, 510, 980, 170, 'CONTROL PANEL');
  m.button(40, 540, 130, 34, 'UV LAMPS ON', () => sim.motor('bwts', 'start'), { active: (s) => s.m.bwts.on, color: 'green' });
  m.button(180, 540, 130, 34, 'UV LAMPS OFF', () => sim.motor('bwts', 'stop'), { active: (s) => !s.m.bwts.on && !s.m.bwts.cmd });
  m.button(320, 540, 190, 34, 'FLUSH WITH FRESH WATER', () => { if (sim.s.m.bwts.on) return ui.toast('Switch the lamps off before the flush.', 'bad'); sim.set('bal.flush', 300, 'UV reactor: fresh water flush started (5 min)'); }, { active: (s) => s.bal.flush > 0 });
  m.button(520, 540, 190, 34, 'REFERENCE SENSOR CHECK', () => sim.set('bal.ref', 60, 'UV intensity: reference sensor in the reactor'), { active: (s) => s.bal.ref > 0 });
  m.button(720, 540, 130, 34, 'RESET TRIP', () => sim.motor('bwts', 'reset'), { active: (s) => s.m.bwts.trip, color: 'red' });
  m.lamp(50, 600, { label: 'READY', fn: (s) => s.bal.ready, color: 'green' });
  m.lamp(150, 600, { label: 'LAMPS WARMING UP', fn: (s) => s.m.bwts.on && !s.bal.ready, color: 'amber' });
  m.lamp(320, 600, { label: 'COOLING BEFORE RESTART', fn: (s) => s.bal.cool > 0, color: 'amber' });
  m.lamp(520, 600, { label: 'TRIP: REACTOR TEMPERATURE', fn: (s) => s.m.bwts.trip, color: 'red' });
  m.lamp(740, 600, { label: 'LAMP FAILURE', fn: (s) => !!(s.al.st['BWTS-LAMP'] && s.al.st['BWTS-LAMP'].a), color: 'red' });
  m.lamp(870, 600, { label: 'WIPERS STOPPED', fn: (s) => !!(s.al.st['BWTS-WIPE'] && s.al.st['BWTS-WIPE'].a), color: 'red' });
  m.val(40, 645, { label: 'Lamp hours (renewal)', fn: (s) => (s.mt && s.mt.h ? (s.mt.h.bwts || 0) - (s.mt.last.uv || 0) : 0), unit: 'h', dec: 0, w: 120 });
  m.val(180, 645, { label: 'Sleeve fouling', fn: (s) => 100 * s.bal.slv, unit: '%', dec: 0, w: 110, alarm: 'BWTS-WIPE' });
  m.val(305, 645, { label: 'Restart in', fn: (s) => s.bal.cool, unit: 's', dec: 0, w: 110 });
  m.val(430, 645, { label: 'Reference sensor', fn: (s) => (s.bal.ref > 0 ? fmt(s.bal.uvi / ms(s), 0) : '—'), unit: '%', w: 110 });
  m.val(555, 645, { label: 'Installed sensor', fn: (s) => s.bal.uvi, unit: '%', dec: 0, w: 110 });
  m.dyn(685, 661, (s) => (s.bal.ref > 0 ? (ms(s) > 1.01 ? `the installed sensor reads ${fmt(100 * (ms(s) - 1), 0)} % high: the dose is less than it shows` : 'the two sensors agree') : 'reference sensor: put it in the reactor for a minute'), { cls: 'note' });

  // ------------------------------------------------------------------ water and record
  m.box(20, 700, 980, 180, 'WATER AT THE SEA CHEST · THE PLANT\'S RECORD');
  m.dyn(40, 736, (s) => { const W = waterOf(s); return `${W.name} · UVT ${fmt(100 * W.uvt, 0)} % per cm · solids ${fmt(W.tss, 0)} mg/l · ${fmt(W.org, 0)} organisms of 50 µm and more per m³ · ${W.d1 ? 'exchange water (D-1)' : 'not exchange water (D-1)'}`; }, { cls: 'mid' });
  m.val(40, 775, { label: 'Treated', fn: (s) => s.bal.treated, unit: 'm³', dec: 0, w: 110 });
  m.val(165, 775, { label: 'NOT treated', fn: (s) => s.bal.untreated, unit: 'm³', dec: 0, w: 110, alarm: 'BWTS-BYP' });
  m.val(290, 775, { label: 'Discharged', fn: (s) => s.bal.dis.vol, unit: 'm³', dec: 0, w: 110 });
  m.val(415, 775, { label: 'Discharged NOT treated', fn: (s) => s.bal.ovbBad, unit: 'm³', dec: 0, w: 130 });
  m.val(560, 775, { label: 'Organisms discharged', fn: (s) => s.bal.cDis, unit: '/m³', dec: 1, w: 120 });
  m.val(695, 775, { label: 'D-2 limit (50 µm and more)', fn: () => BAL.d2, unit: '/m³', dec: 0, w: 140 });
  m.text(40, 826, 'Uptake: the filter takes nine in ten of the organisms, the dose the rest. Discharge: through the reactor again, the filter by-passed; what the eductor strips goes over the side', { cls: 'note' });
  m.text(40, 842, 'as it is in the tank. The record counts every m³ that passed with the plant not ready, the dose below 95 % or the by-pass open as NOT treated.', { cls: 'note' });
  m.text(40, 858, 'Fresh water flush after use: cools the reactor (the lamps strike again below 45 °C) and keeps the sleeves clean; sea water left in the reactor fouls them.', { cls: 'note' });

  // ------------------------------------------------------------------ tanks
  m.box(1020, 90, 560, 300, 'TANKS: ORGANISMS AND EXCHANGE');
  const cols = [[1035, 'Tank', 'start'], [1210, 'm³', 'end'], [1320, 'organisms/m³', 'end'], [1410, 'after UV', 'end'], [1450, 'D-2', 'end'], [1515, 'exchanged', 'end'], [1565, 'UVT %', 'end']];
  const afterUv = (s, id) => s.bal.c[id] * 10 ** -BAL.lr;
  for (const [x, h, a] of cols) m.text(x, 122, h, { cls: 'devlabel', anchor: a });
  BAL.tanks.forEach((t, i) => {
    const y = 152 + i * 38;
    m.text(1035, y, t.name, { cls: 'mid' });
    m.dyn(1210, y, (s) => fmt(s.bal.t[t.id], 0), { cls: 'mid', anchor: 'end' });
    m.dyn(1320, y, (s) => fmt(s.bal.c[t.id], s.bal.c[t.id] < 100 ? 1 : 0), { cls: 'mid', anchor: 'end' });
    m.dyn(1410, y, (s) => fmt(afterUv(s, t.id), afterUv(s, t.id) < 100 ? 1 : 0), { cls: 'mid', anchor: 'end' });
    m.dyn(1450, y, (s) => (s.bal.t[t.id] < 1 ? '–' : afterUv(s, t.id) < BAL.d2 ? '✓' : '✗'), { cls: 'mid', anchor: 'end' });
    m.dyn(1515, y, (s) => `${fmt(100 * s.bal.ex[t.id], 0)} %`, { cls: 'mid', anchor: 'end' });
    m.dyn(1565, y, (s) => fmt(100 * s.bal.u[t.id], 0), { cls: 'mid', anchor: 'end' });
  });

  // ------------------------------------------------------------------ operations
  m.box(1020, 410, 560, 470, 'OPERATIONS OF THE PLANT (for the Ballast Water Record Book)');
  const opLines = (o, now) => {
    const vol = Math.round(o.vol), rec = Math.round(o.rec), tanks = o.tanks.map((id) => id.toUpperCase()).join('+') || '–';
    const c = o.k === 'Discharge' && o.vol > 0 ? ` · ${fmt(o.c >= 0 ? o.c : o.org / o.vol, 1)} organisms/m³` : '';
    return [`${o.k} ${orbClock(o.c0)}–${now ? 'now' : orbClock(o.c1)} · ${o.pos} · ${o.w} water`, `${tanks} · ${vol} m³ · ${o.via || '–'} · not treated ${rec} m³${c}`];
  };
  for (let i = 0; i < 11; i++) {
    const y = 442 + i * 38;
    m.dyn(1035, y, (s) => { const list = s.bal.op ? [[s.bal.op, 1]] : []; for (let j = s.bal.ops.length - 1; j >= 0; j--) list.push([s.bal.ops[j], 0]); const e = list[i]; return e ? opLines(e[0], e[1])[0] : i === 0 ? 'No operation yet' : ''; }, { cls: 'mid' });
    m.dyn(1035, y + 15, (s) => { const list = s.bal.op ? [[s.bal.op, 1]] : []; for (let j = s.bal.ops.length - 1; j >= 0; j--) list.push([s.bal.ops[j], 0]); const e = list[i]; return e ? opLines(e[0], e[1])[1] : ''; }, { cls: 'note' });
  }
  return m;
}
