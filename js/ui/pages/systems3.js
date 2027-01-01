// Shaft / turbo generator switchboard section, ballast system with water treatment, bunker station
// and deck machinery hydraulics.
import { Mimic } from '../svg.js';
import { fmt } from '../../core/util.js';
import { EL } from '../../models/electrical.js';
import { PTO } from '../../models/pto.js';
import { BAL } from '../../models/hull.js';
import { FO } from '../../models/fuel.js';

const say = (ui, what, r) => { if (r) ui.toast(`${what}: ${r}`, 'bad'); };

// ============================================================ shaft & turbo generator
export function sgtg(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Switchboard · Shaft & Turbo Generator Section', `Shaft generator ${PTO.sgPr} kW with frequency converter · steam turbo generator ${PTO.tgPr} kW`);
  const bar = m.el('path', { d: 'M40 110 L1570 110', class: 'pipe p-el' });
  m.on((s) => bar.setAttribute('class', 'pipe ' + (s.el.bus.live ? 'p-el' : 'p-eldead')));
  m.dyn(1570, 96, (s) => `450 V BUS  ·  ${s.el.bus.live ? fmt(s.el.bus.f, 2) + ' Hz · ' + fmt(s.el.bus.p, 0) + ' kW total · diesel generators ' + fmt(s.el.pDg || 0, 0) + ' kW' : 'DEAD'}`, { anchor: 'end', cls: 'mid' });
  const breaker = (cx, get) => {
    const l1 = m.el('path', { d: `M${cx} 110 L${cx} 138`, class: 'pipe p-el' }), l2 = m.el('path', { d: `M${cx} 182 L${cx} 210`, class: 'pipe p-el' });
    const r = m.el('rect', { x: cx - 30, y: 138, width: 60, height: 44, rx: 4, class: 'btnbody' }), t = m.text(cx, 165, '', { anchor: 'middle', cls: 'btnlabel' });
    m.on((s) => { const g = get(s); l1.setAttribute('class', 'pipe ' + (s.el.bus.live ? 'p-el' : 'p-eldead')); l2.setAttribute('class', 'pipe ' + (g.live ? 'p-el' : 'p-eldead')); r.setAttribute('class', 'btnbody active ' + (g.cb ? 'red' : 'green')); t.textContent = g.cb ? 'CLOSED' : 'OPEN'; });
  };

  // ---------------- shaft generator ----------------
  const sg = (s) => s.el.sg;
  m.box(40, 210, 740, 660, '');
  m.text(56, 236, 'SHAFT GENERATOR', { cls: 'mid' });
  breaker(410, (s) => ({ cb: sg(s).cb, live: sg(s).on && s.me.rpm > PTO.sgMin }));
  m.dyn(764, 236, (s) => (sg(s).cb ? 'ON LINE' : sg(s).closing ? 'SYNCHRONISING' : sg(s).on ? (s.me.rpm >= 80 ? 'READY' : 'SHAFT SPEED LOW') : 'CONVERTER OFF'), { anchor: 'end', cls: 'note' });
  m.dyn(56, 256, (s) => (sg(s).trip ? 'TRIP: ' + sg(s).trip : ''), { cls: 'state-bad' });
  m.gauge(130, 340, 58, { min: 0, max: 1000, ticks: 10, label: 'kW', fn: (s) => sg(s).p, zones: [[0, 680, 'g'], [680, 800, 'y'], [800, 1000, 'r']] });
  m.gauge(290, 340, 58, { min: 0, max: 130, ticks: 13, labelEvery: 2, label: 'SHAFT', unit: 'rpm', fn: (s) => Math.abs(s.me.rpm), zones: [[80, 122, 'g'], [72, 80, 'y']] });
  m.gauge(450, 340, 58, { min: 55, max: 65, ticks: 10, label: 'Hz', dec: 2, fn: (s) => (sg(s).on && s.me.rpm > PTO.sgMin ? (sg(s).cb ? s.el.bus.f : 60) : 55), zones: [[59.5, 60.5, 'g']] });
  m.gauge(610, 340, 58, { min: 0, max: 500, ticks: 10, label: 'V', fn: (s) => (sg(s).on && s.me.rpm > PTO.sgMin ? (sg(s).cb ? s.el.bus.v : 1) * EL.Vn : 0), zones: [[430, 470, 'g']] });
  m.val(60, 440, { label: 'Converter capacity', fn: (s) => sg(s).cap, unit: 'kW', dec: 0, w: 120, alarm: 'SG-OVL' });
  m.val(200, 440, { label: 'Power from shaft', fn: (s) => sg(s).pShaft, unit: 'kW', dec: 0, w: 120 });
  m.val(340, 440, { label: 'Current', fn: (s) => (sg(s).p * 1000) / (1.732 * EL.Vn * 0.82), unit: 'A', dec: 0, w: 120 });
  m.val(480, 440, { label: 'ME load', fn: (s) => s.me.load, unit: '%', dec: 0, w: 120 });
  m.val(620, 440, { label: 'ME fuel index', fn: (s) => s.me.idx, unit: '%', dec: 0, w: 120 });
  m.text(60, 506, 'CONVERTER / EXCITATION', { cls: 'vlabel' });
  m.button(60, 512, 90, 36, 'ON', () => say(ui, 'Shaft generator', sim.sgen('on')), { active: (s) => sg(s).on, color: 'green' });
  m.button(156, 512, 90, 36, 'OFF', () => sim.sgen('off'), { active: (s) => !sg(s).on, color: 'amber' });
  m.button(252, 512, 90, 36, 'RESET', () => sim.sgen('reset'), { active: (s) => !!sg(s).trip, color: 'red' });
  m.text(400, 506, 'CIRCUIT BREAKER', { cls: 'vlabel' });
  m.button(400, 512, 110, 36, 'SYNC & CLOSE', () => say(ui, 'Shaft generator', sim.sgen('close')), { active: (s) => sg(s).cb || sg(s).closing, color: 'red' });
  m.button(516, 512, 90, 36, 'OPEN', () => sim.sgen('open'), { active: (s) => !sg(s).cb, color: 'green' });
  m.text(60, 586, 'LOAD CONTROL (in parallel with diesel generators)', { cls: 'vlabel' });
  m.button(60, 592, 140, 34, 'FULL TAKE-OVER', () => { if (sim.s.el.sg.mode !== 'full') sim.sgen('mode'); }, { active: (s) => sg(s).mode === 'full', color: 'green' });
  m.button(206, 592, 140, 34, 'LOAD SET-POINT', () => { if (sim.s.el.sg.mode !== 'set') sim.sgen('mode'); }, { active: (s) => sg(s).mode === 'set', color: 'green' });
  m.val(366, 598, { fn: (s) => sg(s).sp, unit: 'kW', dec: 0, w: 110, set: () => ui.numPopup('Shaft generator load set-point', 'el.sg.sp', { min: 0, max: PTO.sgPr, step: 50, unit: 'kW' }) });
  m.text(486, 614, '← click to change', { cls: 'note' });
  (sim.s.ms ? ['Available from 80 rpm (full capacity above 86 rpm). The converter synchronises by itself: SYNC & CLOSE, the load is',
    'then taken over from the diesel generators. Use the constant speed mode of the propulsion control with it: on the',
    'combinator the shaft turns only 80 to 84 rpm up to HALF, and below 82 rpm the PMS starts the stand-by set and takes',
    'the shaft generator off. In the constant speed mode the lever moves the pitch and the shaft keeps its 120 rpm. If one',
    'engine shuts down the other keeps the shaft turning; with both lost and no diesel generator connected the board is',
    'dead. The shaft generator adds up to 10 % to the load of the engines.'] : ['Available from 80 rpm ahead (full capacity above 86 rpm). The converter synchronises by itself: SYNC & CLOSE,',
    'the load is then taken over from the diesel generators, which the power management stops down to one set.',
    'Stop the last diesel generator by hand to run on the shaft generator alone – the cheapest way to make power at sea.',
    'Before manoeuvring or a slow-down the diesel generators must be back on the board: below 82 rpm the PMS starts',
    'the stand-by set, below 76 rpm the shaft generator breaker trips. An engine shut-down with no diesel generator',
    'connected means a black-out. The shaft generator adds up to 10 % to the main engine load.']).forEach((t, i) => m.text(60, 680 + i * 18, t, { cls: 'note' }));
  m.lamp(70, 820, { label: 'Shaft speed low', fn: (s) => s.al.st['SG-RPM'] && s.al.st['SG-RPM'].a, color: 'amber' });
  m.lamp(240, 820, { label: 'Overload', fn: (s) => s.al.st['SG-OVL'] && s.al.st['SG-OVL'].a, color: 'red' });
  m.lamp(370, 820, { label: 'Alone on the bus', fn: (s) => sg(s).cb && !s.el.gen.some((g) => g.cb), color: 'amber' });

  // ---------------- turbo generator ----------------
  const tg = (s) => s.el.tg, x0 = 820;
  m.box(x0, 210, 750, 660, '');
  m.text(x0 + 16, 236, 'TURBO GENERATOR', { cls: 'mid' });
  breaker(x0 + 600, (s) => ({ cb: tg(s).cb, live: tg(s).phase === 'run' }));
  const TP = { stop: 'STOPPED', roll: 'RUNNING UP', run: 'AT SPEED', trip: 'TRIPPED' };
  m.dyn(x0 + 734, 236, (s) => (tg(s).cb ? 'ON LINE' : tg(s).closing ? 'SYNCHRONISING' : TP[tg(s).phase]), { anchor: 'end', cls: 'note' });
  m.dyn(x0 + 16, 256, (s) => (tg(s).trip ? 'TRIP: ' + tg(s).trip : ''), { cls: 'state-bad' });
  // steam path
  m.text(x0 + 16, 300, 'from steam header', { cls: 'note' });
  m.pipe([[x0 + 16, 320], [x0 + 250, 320]], 'stm', (s) => s.v.tgStm && s.stm.pHdr > 1);
  m.valve(x0 + 150, 320, 'tgStm', { label: 'Stop valve', name: 'Turbo generator steam stop valve' });
  const tb = m.el('path', { d: `M${x0 + 250} 290 L${x0 + 350} 262 L${x0 + 350} 378 L${x0 + 250} 350 Z`, class: 'eq' });
  m.on((s) => tb.setAttribute('class', 'eq ' + (tg(s).n > 0.05 ? 'hx' : '')));
  m.text(x0 + 300, 324, 'TURBINE', { anchor: 'middle', cls: 'eqlabel' });
  m.el('line', { x1: x0 + 350, y1: 320, x2: x0 + 410, y2: 320, class: 'pipe p-lo' });
  m.el('circle', { cx: x0 + 450, cy: 320, r: 40, class: 'eq' }); m.text(x0 + 450, 325, 'G', { anchor: 'middle', cls: 'mid' });
  m.el('path', { d: `M${x0 + 490} 320 L${x0 + 600} 320 L${x0 + 600} 210`, class: 'pipe p-el' });
  m.pipe([[x0 + 320, 372], [x0 + 320, 420]], 'stm', (s) => tg(s).steam > 50);
  m.hx(x0 + 240, 420, 160, 50, 'CONDENSER (sea water cooled)');
  m.pipe([[x0 + 400, 445], [x0 + 520, 445]], 'cond', (s) => s.m.tgvp.on); m.pump(x0 + 470, 445, 'tgvp', { label: 'Vacuum / condensate' });
  m.text(x0 + 530, 449, 'to hotwell', { cls: 'note' });
  m.pipe([[x0 + 270, 350], [x0 + 270, 392], [x0 + 180, 392]], 'cond', (s) => s.v.tgDrain && s.v.tgStm && s.stm.pHdr > 1, { thin: true });
  m.valve(x0 + 210, 392, 'tgDrain', { label: 'Casing drains', name: 'Turbo generator casing drain valves', ly: 28 });
  m.pump(x0 + 80, 445, 'tglo', { label: 'Aux LO pump' });
  m.val(x0 + 16, 520, { label: 'Steam header', fn: (s) => s.stm.pHdr, unit: 'bar', w: 112, alarm: 'BLR-PL' });
  m.val(x0 + 138, 520, { label: 'Casing temp', fn: (s) => tg(s).tCas, unit: '°C', dec: 0, w: 112 });
  m.val(x0 + 260, 520, { label: 'Condenser', fn: (s) => tg(s).vac, unit: 'bar a', dec: 2, w: 112, alarm: 'TG-VAC' });
  m.val(x0 + 382, 520, { label: 'Turbine speed', fn: (s) => tg(s).n * 100, unit: '%', dec: 0, w: 112 });
  m.val(x0 + 504, 520, { label: 'Steam flow', fn: (s) => tg(s).steam, unit: 'kg/h', dec: 0, w: 112 });
  m.val(x0 + 626, 520, { label: 'Output', fn: (s) => tg(s).p, unit: 'kW', dec: 0, w: 108 });
  m.text(x0 + 16, 576, 'TURBINE', { cls: 'vlabel' });
  m.button(x0 + 16, 582, 84, 36, 'START', () => say(ui, 'Turbo generator', sim.tgen('start')), { active: (s) => tg(s).phase === 'roll' || tg(s).phase === 'run', color: 'green' });
  m.button(x0 + 106, 582, 84, 36, 'STOP', () => sim.tgen('stop'), { active: (s) => tg(s).phase === 'stop', color: 'amber' });
  m.button(x0 + 196, 582, 84, 36, 'RESET', () => sim.tgen('reset'), { active: (s) => tg(s).phase === 'trip', color: 'red' });
  m.text(x0 + 330, 576, 'CIRCUIT BREAKER', { cls: 'vlabel' });
  m.button(x0 + 330, 582, 110, 36, 'SYNC & CLOSE', () => say(ui, 'Turbo generator', sim.tgen('close')), { active: (s) => tg(s).cb || tg(s).closing, color: 'red' });
  m.button(x0 + 446, 582, 84, 36, 'OPEN', () => sim.tgen('open'), { active: (s) => !tg(s).cb, color: 'green' });
  m.text(x0 + 16, 652, 'GOVERNOR MODE', { cls: 'vlabel' });
  m.button(x0 + 16, 658, 150, 34, 'PRESSURE CONTROL', () => { if (sim.s.el.tg.mode !== 'press') sim.tgen('mode'); }, { active: (s) => tg(s).mode === 'press', color: 'green' });
  m.val(x0 + 176, 664, { fn: (s) => tg(s).pSet, unit: 'bar', w: 96, set: () => ui.numPopup('Turbo generator steam pressure set-point', 'el.tg.pSet', { min: 5.5, max: 7.4, step: 0.1, unit: 'bar' }) });
  m.button(x0 + 300, 658, 130, 34, 'LOAD SET-POINT', () => { if (sim.s.el.tg.mode !== 'set') sim.tgen('mode'); }, { active: (s) => tg(s).mode === 'set', color: 'green' });
  m.val(x0 + 440, 664, { fn: (s) => tg(s).sp, unit: 'kW', dec: 0, w: 96, set: () => ui.numPopup('Turbo generator load set-point', 'el.tg.sp', { min: 0, max: PTO.tgPr, step: 25, unit: 'kW' }) });
  ['Start-up: sea water cooling on, vacuum pump and aux LO pump running, open the stop valve with the casing drains',
    'open and warm through (casing above 110 °C), START, close the drains at speed, SYNC & CLOSE.',
    'PRESSURE CONTROL: the turbine takes the steam that is surplus above the set-point – at sea this is the',
    'exhaust gas economiser output, free energy. Keep the set-point above the burner cut-in pressure (6.0 bar)',
    'or the oil-fired boiler will fire to feed the turbine. Trips: vacuum low, LO pressure low, steam pressure low,',
    'vibration. The turbo generator cannot feed the switchboard alone (no island operation).'].forEach((t, i) => m.text(x0 + 16, 730 + i * 18, t, { cls: 'note' }));
  m.dyn(x0 + 16, 850, (s) => `Economiser ${fmt(s.stm.egeQ / 1000, 0)} kW · burner ${s.stm.brn.state === 'fire' ? 'FIRING ' + fmt(s.stm.brn.load * 100, 0) + ' %' : 'off'} · steam consumers ${fmt(s.stm.demand, 0)} kg/h`, { cls: 'note' });
  return m;
}

// ============================================================ ballast system & water treatment
export function ballast(host, ui) {
  const m = new Mimic(host, ui);
  m.title('Ballast System & Ballast Water Treatment', 'Two ballast pumps 500 m³/h · stripping eductor on the fire main · filter + UV treatment plant · BWM Convention regulations D-1 and D-2');
  const T = Object.fromEntries(BAL.tanks.map((t) => [t.id, t]));
  const tk = (id, x, y, w, h) => m.tank(x, y, w, h, { label: T[id].name, kind: 'sw', level: (s) => s.bal.t[id] / T[id].cap, text: (s) => `${fmt(s.bal.t[id], 0)} m³ · ${fmt((100 * s.bal.t[id]) / T[id].cap, 0)} %`, text2: (s) => `sounding ${fmt(s.bal.h[id], 2)} m` });
  const live = (s) => s.bal.flow > 5 || s.bal.edr > 1;
  const moving = (id) => (s) => live(s) && s.v['bal_' + id];
  m.text(60, 100, 'AFT', { cls: 'note' }); m.text(1060, 100, 'FORWARD', { cls: 'note', anchor: 'end' });
  tk('apt', 60, 150, 130, 230); tk('w2p', 250, 110, 300, 110); tk('w2s', 250, 310, 300, 110); tk('w1p', 600, 110, 300, 110); tk('w1s', 600, 310, 300, 110); tk('fpt', 960, 150, 130, 230);
  m.pipe([[190, 265], [960, 265]], 'sw', live);
  m.valve(222, 265, 'bal_apt', { name: 'Aft peak tank valve' }); m.valve(930, 265, 'bal_fpt', { name: 'Fore peak tank valve' });
  for (const [id, x, up] of [['w2p', 400, 1], ['w2s', 400, 0], ['w1p', 750, 1], ['w1s', 750, 0]]) {
    m.pipe([[x, 265], [x, up ? 220 : 310]], 'sw', moving(id));
    m.valve(x, up ? 243 : 288, 'bal_' + id, { rot: 90, name: T[id].name + ' valve' });
  }
  m.text(575, 258, 'BALLAST MAIN', { cls: 'note', anchor: 'middle' });
  // pump room: the header from the ballast main, the two branches, the sea chest, the eductor
  m.box(40, 450, 1090, 420, '', { cls: 'dark' }); m.text(56, 468, 'BALLAST PUMPS · STRIPPING EDUCTOR · TREATMENT PLANT', { cls: 'eqlabel' });
  m.pipe([[575, 265], [575, 480]], 'sw', live);
  m.pipe([[200, 480], [1000, 480]], 'sw', live);
  m.pipe([[300, 480], [300, 620]], 'sw', (s) => s.bal.flow > 5 && s.bal.dir < 0); m.valve(300, 550, 'balSuc', { rot: 90, label: 'Tank suction', lx: 62, ly: 4, name: 'Ballast main to pump suction' });
  m.pipe([[1000, 480], [1000, 620]], 'sw', (s) => s.bal.flow > 5 && s.bal.dir > 0); m.valve(1000, 550, 'balDis', { rot: 90, label: 'To tanks', lx: -52, ly: 4, name: 'Pump discharge to ballast main' });
  m.box(60, 690, 90, 60, 'SEA CHEST'); m.pipe([[150, 720], [260, 720], [260, 620]], 'sw', (s) => s.bal.flow > 5 && s.bal.dir > 0); m.valve(205, 720, 'balSea', { label: 'Sea suction', name: 'Ballast sea suction valve' });
  // stripping eductor: suction from the ballast main, driving water from the fire main, its own overboard
  m.pipe([[200, 480], [200, 562]], 'sw', (s) => s.bal.edr > 1); m.valve(200, 515, 'balEsu', { rot: 90, label: 'Eductor suction', lx: -62, ly: 4, name: 'Ballast main to the stripping eductor' });
  m.pipe([[60, 580], [172, 580]], 'sw', (s) => s.v.balEdr && s.bal.pEdr > 1); m.valve(110, 580, 'balEdr', { label: 'Fire main', ly: -16, name: 'Driving water to the stripping eductor (fire main)' });
  m.el('path', { d: 'M172 562 L228 562 L228 598 L172 598 Z M172 572 L200 580 L172 588', class: 'eq' }); m.text(240, 584, 'EDUCTOR', { cls: 'devlabel' });
  m.pipe([[200, 598], [200, 640], [100, 640]], 'sw', (s) => s.bal.edr > 1); m.arrow(92, 640, 180, 'sw'); m.text(100, 662, 'OVERBOARD', { cls: 'note', anchor: 'middle' });
  // pumps, treatment plant, overboard
  m.pipe([[260, 620], [380, 620]], 'sw', (s) => s.bal.flow > 5);
  m.pipe([[380, 620], [380, 585], [500, 585], [500, 620]], 'sw', (s) => s.m.bap1.on && s.bal.flow > 5); m.pump(440, 585, 'bap1', { label: 'No.1', ly: -24 });
  m.pipe([[380, 620], [380, 665], [500, 665], [500, 620]], 'sw', (s) => s.m.bap2.on && s.bal.flow > 5); m.pump(440, 665, 'bap2', { label: 'No.2', ly: 34 });
  m.pipe([[500, 620], [600, 620]], 'sw', (s) => s.bal.flow > 5);
  m.pipe([[600, 620], [860, 620]], 'sw', (s) => s.bal.flow > 5 && !s.v.balByp);
  m.box(600, 580, 260, 80, 'FILTER  +  UV REACTOR  +  FLOW CONTROL', { labelY: 600 });
  m.pump(640, 635, 'bwts', { sym: 'M', symText: 'UV', r: 15 });
  m.lamp(690, 636, { label: 'READY', fn: (s) => s.bal.ready, color: 'green' }); m.lamp(770, 636, { label: 'Backflush', fn: (s) => s.bal.bw > 0, color: 'amber' });
  m.pipe([[560, 620], [560, 540], [900, 540], [900, 620]], 'sw', (s) => s.bal.flow > 5 && s.v.balByp); m.valve(730, 540, 'balByp', { label: 'BY-PASS (emergency only)', ly: -18, name: 'Treatment plant by-pass valve' });
  m.pipe([[860, 620], [1000, 620]], 'sw', (s) => s.bal.flow > 5);
  m.pipe([[1000, 620], [1000, 720], [1100, 720]], 'sw', (s) => s.bal.flow > 5 && s.bal.dir < 0); m.valve(1000, 680, 'balOvb', { rot: 90, label: 'Overboard', lx: -54, ly: 4, name: 'Ballast overboard discharge valve' });
  m.arrow(1108, 720, 0, 'sw'); m.text(1060, 745, 'OVERBOARD', { cls: 'note', anchor: 'middle' });
  // gauges
  const row = (y, items) => items.forEach((o, i) => m.val(300 + i * 125, y, { w: 110, ...o }));
  row(770, [
    { label: 'Flow', fn: (s) => s.bal.flow, unit: 'm³/h', dec: 0 },
    { label: 'Pump discharge', fn: (s) => s.bal.pDis, unit: 'bar', dec: 2 },
    { label: 'Pump suction', fn: (s) => s.bal.pSuc, unit: 'bar', dec: 2, alarm: 'BAL-SUC' },
    { label: 'Flow control valve', fn: (s) => 100 * s.bal.fcv, unit: '%', dec: 0 },
    { label: 'UV intensity', fn: (s) => s.bal.uvi, unit: '%', dec: 0, alarm: ['BWTS-UV', 'BWTS-RDY'] },
    { label: 'UV dose (of type approval)', fn: (s) => s.bal.doseM, unit: '', dec: 2, alarm: 'BWTS-DOSE' },
  ]);
  row(825, [
    { label: 'Eductor suction', fn: (s) => s.bal.edr, unit: 'm³/h', dec: 0 },
    { label: 'Driving pressure', fn: (s) => s.bal.pEdr, unit: 'bar', dec: 1 },
    { label: 'Filter Δp', fn: (s) => s.bal.dpF, unit: 'bar', dec: 2, alarm: 'BWTS-FDP' },
    { label: 'Treated', fn: (s) => s.bal.treated, unit: 'm³', dec: 0 },
    { label: 'NOT treated', fn: (s) => s.bal.untreated, unit: 'm³', dec: 0, alarm: 'BWTS-BYP' },
    { label: 'Overflow (air pipes)', fn: (s) => s.bal.ovf, unit: 'm³', dec: 0, alarm: 'BAL-OVF' },
  ]);
  m.lamp(70, 790, { label: 'Air at the pump suction', fn: (s) => s.bal.air > 0.3, color: 'red' });
  m.button(60, 815, 200, 34, 'TREATMENT PLANT ▸', () => ui.go('bwts'));
  m.dyn(300, 862, (s) => (s.bal.dir > 0 ? 'BALLASTING: sea → pumps → filter + UV → tanks' : s.bal.dir < 0 ? 'DE-BALLASTING: tanks → pumps → UV → overboard' : s.bal.edr > 1 ? 'STRIPPING: tanks → eductor → overboard (not through the plant)' : s.bal.flow > 5 ? 'GRAVITY: no pump running' : 'No valid line-up / pumps stopped'), { cls: 'mid' });
  // hydrostatics
  m.box(1160, 90, 410, 780, 'DRAUGHT · TRIM · LIST');
  m.val(1180, 150, { label: 'Draught forward', fn: (s) => s.bal.dF, unit: 'm', dec: 2, w: 115 });
  m.val(1305, 150, { label: 'Draught mean', fn: (s) => s.bal.draft, unit: 'm', dec: 2, w: 115 });
  m.val(1430, 150, { label: 'Draught aft', fn: (s) => s.bal.dA, unit: 'm', dec: 2, w: 115 });
  m.val(1180, 210, { label: 'Trim (+ by stern)', fn: (s) => s.bal.trim, unit: 'm', dec: 2, w: 115 });
  m.val(1305, 210, { label: 'List (+ starboard)', fn: (s) => s.bal.heel, unit: '°', dec: 1, w: 115, alarm: 'BAL-HEEL' });
  m.val(1430, 210, { label: 'Ballast on board', fn: (s) => BAL.tanks.reduce((a, t) => a + s.bal.t[t.id], 0) * 1.025, unit: 't', dec: 0, w: 115 });
  // inclinometer
  const cx = 1365, cy = 400;
  m.el('path', { d: `M${cx - 150} ${cy} A150 150 0 0 0 ${cx + 150} ${cy}`, class: 'gzone z-g', fill: 'none' });
  for (let a = -20; a <= 20; a += 5) { const r = (a * 4 * Math.PI) / 180; m.el('line', { x1: cx + Math.sin(r) * 140, y1: cy + Math.cos(r) * 140, x2: cx + Math.sin(r) * 152, y2: cy + Math.cos(r) * 152, class: 'gtick' }); m.text(cx + Math.sin(r) * 168, cy + Math.cos(r) * 168 + 4, String(Math.abs(a)), { cls: 'gnum', anchor: 'middle' }); }
  const hull = m.el('path', { d: 'M-110 -40 L110 -40 L110 20 Q110 50 80 50 L-80 50 Q-110 50 -110 20 Z', class: 'eq' });
  const ball = m.el('circle', { r: 9, class: 'lamp l-amber' });
  m.on((s) => { const h = Math.max(-20, Math.min(20, s.bal.heel)); hull.setAttribute('transform', `translate(${cx} ${cy - 40}) rotate(${h})`); const r = (-h * 4 * Math.PI) / 180; ball.setAttribute('cx', cx - Math.sin(r) * 128); ball.setAttribute('cy', cy + Math.cos(r) * 128); });
  m.text(cx - 175, cy - 10, 'PORT', { cls: 'note', anchor: 'middle' }); m.text(cx + 175, cy - 10, 'STBD', { cls: 'note', anchor: 'middle' });
  // trim profile
  const py = 680, pl = m.el('path', { d: 'M-170 -22 L150 -22 L175 0 L150 22 L-170 22 Z', class: 'eq' });
  m.el('line', { x1: 1180, y1: py, x2: 1550, y2: py, class: 'pipe p-sw thin' });
  m.on((s) => { const t = Math.max(-4, Math.min(4, s.bal.trim)); pl.setAttribute('transform', `translate(1365 ${py - 14 + (11 - s.bal.draft) * 2.2}) rotate(${-t * 2})`); });
  m.text(1180, py + 50, 'stern', { cls: 'note' }); m.text(1550, py + 50, 'bow', { cls: 'note', anchor: 'end' });
  m.val(1180, 780, { label: 'Cargo on board', fn: (s) => s.bal.cargo * 100, unit: '%', dec: 0, w: 115 });
  m.dyn(1180, 840, (s) => `Speed ${fmt(s.ship.kn, 1)} kn · the hull resistance follows the draught`, { cls: 'note' });
  m.text(1180, 858, 'A trim by the stern brings the water to the bellmouths at the aft end of the tanks.', { cls: 'note' });
  return m;
}

export function bunker(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Bunker Station & Deck Machinery', 'Fuel oil bunkering from barge / shore · deck machinery hydraulic power pack');
  const bk = (s) => s.bk, flow = (s) => s.bk.rate > 1;
  m.box(40, 90, 920, 780, 'BUNKER STATION');
  m.box(60, 150, 150, 110, 'BUNKER BARGE', { cls: 'dark' });
  m.dyn(135, 200, (s) => (bk(s).grade === 'hfo' ? 'HFO (2.7 % S, for scrubber)' : 'MDO / MGO'), { anchor: 'middle', cls: 'note' });
  m.dyn(135, 225, (s) => (bk(s).conn ? 'HOSE CONNECTED' : 'not connected'), { anchor: 'middle', cls: 'note' });
  m.pipe([[210, 205], [420, 205]], 'fo', flow);
  m.valve(310, 205, 'bkMan', { label: 'Manifold valve', name: 'Bunker manifold valve' });
  m.val(360, 150, { label: 'Manifold pressure', fn: (s) => bk(s).pLine, unit: 'bar', w: 120, alarm: 'BK-PH' });
  m.pipe([[420, 205], [420, 620]], 'fo', (s) => flow(s) && s.v.bkMan);
  const dest = [['bkP', 320, 'HFO BUNKER TANK (P)', (s) => s.fo.bunkP, FO.capBunk, 'fo', 'hfo'], ['bkS', 470, 'HFO BUNKER TANK (S)', (s) => s.fo.bunkS, FO.capBunk, 'fo', 'hfo'], ['bkDo', 620, 'MDO STORAGE TANK', (s) => s.fo.doStor, FO.capDoStor, 'do', 'mdo']];
  for (const [vid, y, name, tk, cap, kind, gr] of dest) {
    m.pipe([[420, y], [620, y]], kind, (s) => flow(s) && s.v.bkMan && s.v[vid] && bk(s).grade === gr);
    m.valve(520, y, vid, { label: 'Filling valve', name: name + ' filling valve' });
    m.tank(620, y - 60, 300, 120, { label: name, kind, level: (s) => tk(s).vol / cap, text: (s) => `${fmt(tk(s).vol, 1)} m³ · ${fmt((100 * tk(s).vol) / cap, 0)} %`, text2: (s) => (tk(s).t !== undefined ? fmt(tk(s).t, 0) + ' °C' : '') });
  }
  m.tank(620, 720, 300, 80, { label: 'OVERFLOW TANK', kind: 'fo', level: (s) => s.fo.ovf / FO.capOvf, text: (s) => `${fmt(s.fo.ovf, 1)} / ${FO.capOvf} m³` });
  m.text(60, 300, 'DELIVERY', { cls: 'vlabel' });
  m.button(60, 308, 130, 34, 'CONNECT HOSE', () => say(ui, 'Bunker station', sim.bunker('connect')), { active: (s) => bk(s).conn, color: 'green' });
  m.button(196, 308, 130, 34, 'DISCONNECT', () => say(ui, 'Bunker station', sim.bunker('disconnect')), { active: (s) => !bk(s).conn, color: 'amber' });
  m.button(60, 350, 266, 30, 'GRADE: HFO ⇄ MDO', () => say(ui, 'Bunker station', sim.bunker('grade')));
  m.text(60, 410, 'RATE ORDERED FROM THE BARGE (m³/h)', { cls: 'vlabel' });
  [0, 50, 100, 200, 300].forEach((r, i) => m.button(60 + i * 54, 418, 50, 34, r ? String(r) : 'STOP', () => say(ui, 'Bunker station', sim.bunker('rate', r)), { active: (s) => bk(s).conn && bk(s).req === r, color: r ? 'green' : 'red' }));
  m.val(60, 490, { label: 'Delivery rate', fn: (s) => bk(s).rate, unit: 'm³/h', dec: 0, w: 125 });
  m.val(200, 490, { label: 'Received', fn: (s) => bk(s).recv, unit: 'm³', dec: 1, w: 125 });
  m.lamp(70, 560, { label: 'Tank level high 90 %', fn: (s) => (s.al.st['BK-TKH'] && s.al.st['BK-TKH'].a) || (s.al.st['BK-DOH'] && s.al.st['BK-DOH'].a), color: 'amber' });
  m.lamp(70, 590, { label: 'Tank level high-high 95 %', fn: (s) => s.al.st['BK-TKHH'] && s.al.st['BK-TKHH'].a, color: 'red' });
  m.lamp(70, 620, { label: 'OIL SPILL ON DECK', fn: (s) => bk(s).spill > 0.001, color: 'red' });
  m.val(60, 670, { label: 'Spilled', fn: (s) => bk(s).spill, unit: 'm³', dec: 2, w: 125, alarm: 'BK-SPILL' });
  m.val(200, 670, { label: 'HFO density (delivery note)', fn: (s) => bk(s).rho ?? 991, unit: 'kg/m³', dec: 0, w: 125, set: () => ui.numPopup('Density at 15 °C of the heavy fuel to be delivered (bunker delivery note)', 'bk.rho', { min: 920, max: 991, step: 1, unit: 'kg/m³' }) });
  ['Agree the quantity and the rates with the barge, line up the', 'filling valves BEFORE the delivery starts, begin at a low rate,', 'check for leaks, then go to full rate. Top off at a low rate and',
    'stop at 90 %. A closed line against the barge pump lifts the', 'relief valve into the overflow tank; when that is full, oil', 'comes out on deck. The barge pump follows an order with', 'about half a minute delay – order STOP in good time.'].forEach((t, i) => m.text(60, 730 + i * 18, t, { cls: 'note' }));

  // ---------------- deck machinery ----------------
  const d = (s) => s.deck, x0 = 1000;
  m.box(x0, 90, 570, 780, 'DECK MACHINERY · HYDRAULIC POWER PACK');
  m.tank(x0 + 30, 160, 130, 150, { label: 'OIL TANK', kind: 'lo', level: (s) => d(s).tank });
  m.pipe([[x0 + 160, 200], [x0 + 400, 200]], 'lo', (s) => s.m.dhp1.on); m.pump(x0 + 250, 200, 'dhp1', { label: 'No.1 pump', ly: -24 });
  m.pipe([[x0 + 160, 280], [x0 + 400, 280]], 'lo', (s) => s.m.dhp2.on); m.pump(x0 + 250, 280, 'dhp2', { label: 'No.2 pump', ly: 34 });
  m.pipe([[x0 + 400, 200], [x0 + 400, 280]], 'lo', (s) => s.m.dhp1.on || s.m.dhp2.on); m.pipe([[x0 + 400, 240], [x0 + 530, 240]], 'lo', (s) => d(s).p > 50);
  m.text(x0 + 530, 226, 'to deck', { cls: 'note', anchor: 'end' });
  m.gauge(x0 + 130, 430, 62, { min: 0, max: 320, ticks: 8, label: 'bar', fn: (s) => d(s).p, zones: [[180, 270, 'g'], [270, 320, 'r']] });
  m.val(x0 + 240, 390, { label: 'Oil temperature', fn: (s) => d(s).tOil, unit: '°C', dec: 0, w: 120, alarm: 'DECK-HYD-TH' });
  m.val(x0 + 380, 390, { label: 'Tank level', fn: (s) => d(s).tank * 100, unit: '%', dec: 0, w: 120, alarm: 'DECK-HYD-L' });
  m.val(x0 + 240, 450, { label: 'Pump load', fn: (s) => (s.m.dhp1.on || s.m.dhp2.on ? (s.m.dhp1.lf || 0) * 100 : 0), unit: '%', dec: 0, w: 120 });
  m.lamp(x0 + 390, 461, { label: 'Pressure low', fn: (s) => d(s).low, color: 'red' });
  m.text(x0 + 30, 546, 'OPERATION ON DECK (ordered by the bridge / instructor)', { cls: 'vlabel' });
  [['idle', 'NO OPERATION'], ['moor', 'MOORING WINCHES'], ['anchor', 'WINDLASS · ANCHOR']].forEach(([k, n], i) => m.button(x0 + 30 + i * 172, 554, 166, 36, n, () => sim.set('deck.op', k, 'Deck operation'), { active: (s) => d(s).op === k, color: 'green' }));
  ['Start one pump for the mooring winches and both pumps for', 'heaving the anchor: with one pump the pressure collapses under', 'the windlass load. Each pump takes 75 kW – check the generator',
    'reserve before starting (the pumps are non-essential consumers', 'and trip first on overload). The oil is cooled by the LT fresh', 'water system; stop the pumps when the deck has finished.'].forEach((t, i) => m.text(x0 + 30, 640 + i * 18, t, { cls: 'note' }));
  m.dyn(x0 + 30, 780, (s) => `Generator reserve: ${fmt(Math.max(0, s.el.bus.cap - s.el.bus.p), 0)} kW · ${s.env.inPort ? 'in port' : 'at sea'}`, { cls: 'mid' });
  return m;
}
