// Propulsion pages: plant overview (both ships), ECR manoeuvring console, cylinder monitoring, air & exhaust of the two-stroke engine.
import { Mimic } from '../svg.js';
import { SUBTEL } from './bridge.js';
import { TELEGRAPH } from '../../core/plant.js';
import { SHIPS, shipOf } from '../../core/ships.js';
import { exhDev } from '../../models/msalarms.js';
import { fmt, clamp } from '../../core/util.js';
import { indicatorDiagram } from '../indicator.js';

const tog = (m, x, y, w, h, label, path, o = {}) =>
  m.button(x, y, w, h, label, () => m.sim.set(path, m.sim.get(path) ? 0 : 1, o.name || label.replace('\n', ' ')), { active: (s) => m.sim.get(path), color: o.color });

// ============================================================ overview
export function overview(host, ui) {
  const m = new Mimic(host, ui), SH = SHIPS[shipOf(ui.sim.s)], two = SH.id === 'ms';
  m.title('Plant Overview', `${SH.name} · ${SH.type} · ${SH.me}`);
  const card = (x, y, w, h, t, page) => { const r = m.box(x, y, w, h, t); r.classList.add('click'); r.addEventListener('click', () => ui.go(page)); };
  // navigation
  card(30, 90, 370, 250, 'NAVIGATION', 'ecr');
  m.val(50, 140, { label: 'Ship speed', fn: (s) => s.ship.kn, unit: 'kn', w: 100 });
  m.val(170, 140, { label: 'Heading', fn: (s) => s.ship.heading, unit: '°', dec: 0, w: 90 });
  m.val(280, 140, { label: 'Rudder', fn: (s) => s.sg.rudder, unit: '°', w: 90, alarm: 'SG-DEV' });
  m.val(50, 195, { label: 'Distance run', fn: (s) => s.ship.dist, unit: 'nm', w: 100 });
  m.val(170, 195, { label: 'Propeller slip', fn: (s) => s.ship.slip, unit: '%', dec: 0, w: 90 });
  m.val(280, 195, { label: 'Thrust', fn: (s) => s.ship.thrust / 1000, unit: 'kN', dec: 0, w: 90 });
  m.dyn(50, 262, (s) => 'Bridge order: ' + TELEGRAPH[s.mec.bridgeOrder].name, { cls: 'mid' });
  m.dyn(50, 286, (s) => `Control: ${s.mec.loc.toUpperCase()}   ·   ${s.env.inPort ? 'In port / harbour' : 'At sea'}   ·   Sea ${fmt(s.env.tSea, 0)} °C  Air ${fmt(s.env.tAir, 0)} °C`, { cls: 'note' });
  m.dyn(50, 310, (s) => `Weather: ${['calm', 'moderate', 'rough', 'heavy'][Math.round(s.env.weather * 3)]}${s.env.weather > 0.02 ? `, pitching ±${fmt(4.5 * s.env.weather, 1)}°${(s.ship.emer || 0) > 0.25 ? ' – PROPELLER RACING' : ''}` : ''}   ·   ER temperature ${fmt(s.env.tER, 0)} °C${s.env.ice ? `   ·   ICE ${Math.round(s.env.ice * 10)}/10, pressure on bow plating ${fmt(s.ship.pIce || 0, 2)} MPa` : ''}`, { cls: 'note' });
  // main engine, or the two engines with their clutches and the pitch
  if (two) {
    card(420, 90, 560, 250, 'TWO ENGINES, ONE SHAFT, CONTROLLABLE PITCH', 'ecr');
    m.gauge(502, 200, 64, { label: 'SHAFT', unit: 'r/min', min: 0, max: 140, ticks: 14, fn: (s) => s.me.rpm, zones: [[122, 140, 'r']] });
    m.gauge(652, 200, 64, { label: 'PITCH', unit: '%', min: -80, max: 120, ticks: 10, labelEvery: 2, fn: (s) => s.ms.cpp.pct, zones: [[-80, -62, 'r'], [106, 120, 'r']] });
    [0, 1].forEach((i) => {
      const x = 738 + i * 120, k = i + 1;
      m.text(x, 134, `ENGINE ${k}`, { cls: 'eqlabel' });
      m.lamp(x + 74, 130, { fn: (s) => s.ms.c.e[i].ph === 'run', r: 6 }); m.lamp(x + 94, 130, { fn: (s) => s.ms.g.cl[i].lock, color: 'blue', r: 6 });
      m.val(x, 158, { label: 'Speed', fn: (s) => s.ms.e[i].rpm, unit: 'rpm', dec: 0, w: 108, alarm: [`M${k}-OVSP`, `M${k}-OVSP-H`] });
      m.val(x, 204, { label: 'Load', fn: (s) => s.ms.e[i].load, unit: '%', dec: 0, w: 108, alarm: 'PC-SHARE' });
      m.val(x, 250, { label: 'Exhaust after TC', fn: (s) => s.ms.e[i].tto, unit: '°C', dec: 0, w: 108 });
    });
    m.val(440, 302, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 110 });
    m.val(562, 302, { label: 'Fuel, both engines', fn: (s) => s.me.mFuel * 3.6, unit: 't/h', dec: 2, w: 110 });
    m.val(684, 302, { label: 'SFOC', fn: (s) => s.me.sfoc, unit: 'g/kWh', dec: 0, w: 114 });
    m.text(806, 318, 'lamps: running, clutched in', { cls: 'note' });
  } else {
    card(420, 90, 560, 250, 'MAIN ENGINE', 'ecr');
    m.gauge(510, 215, 70, { label: 'RPM', min: -100, max: 140, ticks: 12, fn: (s) => s.me.rpm, zones: [[52, 60, 'r'], [122, 140, 'r']] });
    m.gauge(680, 215, 70, { label: 'LOAD %', min: 0, max: 120, ticks: 12, fn: (s) => s.me.load, zones: [[100, 120, 'r'], [85, 100, 'y']] });
    m.val(790, 130, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 110 });
    m.val(790, 180, { label: 'Fuel index', fn: (s) => s.me.idx, unit: '%', w: 110 });
    m.val(790, 230, { label: 'Fuel consumption', fn: (s) => s.me.mFuel * 3.6, unit: 't/h', dec: 2, w: 110 });
    m.val(790, 280, { label: 'SFOC', fn: (s) => s.me.sfoc, unit: 'g/kWh', dec: 0, w: 114 });
    m.lamp(915, 140, { label: 'RUN', fn: (s) => s.mec.state === 'run' });
    m.lamp(915, 170, { label: 'SLD', fn: (s) => s.mec.sld, color: 'amber' });
    m.lamp(915, 200, { label: 'SHD', fn: (s) => s.mec.sd, color: 'red' });
  }
  // electrical
  card(1000, 90, 570, 250, 'ELECTRIC POWER', 'power');
  m.val(1020, 140, { label: 'Bus voltage', fn: (s) => s.el.bus.v * 450, unit: 'V', dec: 0, w: 100, alarm: ['EL-VL', 'EL-VH'] });
  m.val(1135, 140, { label: 'Frequency', fn: (s) => s.el.bus.f, unit: 'Hz', dec: 2, w: 100, alarm: ['EL-FL', 'EL-FH'] });
  m.val(1250, 140, { label: 'Total load', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 100, alarm: 'EL-LOAD' });
  m.val(1365, 140, { label: 'Available', fn: (s) => s.el.bus.cap - s.el.bus.p, unit: 'kW', dec: 0, w: 100 });
  for (let i = 0; i < 3; i++) {
    const x = 1020 + i * 140;
    m.text(x, 200, `DG ${i + 1}`, { cls: 'eqlabel' });
    m.lamp(x + 60, 196, { fn: (s) => s.el.gen[i].n > 0.9 }); m.lamp(x + 85, 196, { fn: (s) => s.el.gen[i].cb, color: 'blue' }); m.lamp(x + 110, 196, { fn: (s) => s.el.gen[i].trip, color: 'red' });
    m.val(x, 225, { fn: (s) => s.el.gen[i].p, unit: 'kW', dec: 0, w: 118, alarm: `DG${i + 1}-TRIP` });
    m.bar(x, 255, 118, 12, { horiz: true, min: 0, max: 900, fn: (s) => s.el.gen[i].p, warn: (s) => s.el.gen[i].p > 810 });
  }
  m.text(1440, 200, 'EM. GEN', { cls: 'eqlabel' }); m.lamp(1520, 196, { fn: (s) => s.el.edg.phase === 'run' }); m.lamp(1545, 196, { fn: (s) => s.el.edg.cb, color: 'blue' });
  m.val(1440, 225, { fn: (s) => s.el.edg.p, unit: 'kW', dec: 0, w: 110 });
  m.dyn(1020, 305, (s) => `PMS ${s.el.pms.auto ? 'AUTO' : 'MANUAL'} · min. generators ${s.el.pms.minGens} · emergency switchboard fed from ${s.el.esb.src.toUpperCase()}`, { cls: 'note' });
  // systems row
  const sys = [
    ['COOLING', 'cooling', [['SW press', (s) => s.sw.p, 'bar', 'SW-PL'], ['LT temp', (s) => s.lt.tSup, '°C', 'LT-TH'],
      ...(two ? [0, 1].map((i) => [`ME${i + 1} HT out`, (s) => s.ms.a[i].tHt, '°C', [`M${i + 1}-HT-TH`, `M${i + 1}-HT-TL`]]) : [['JCW out', (s) => s.ht.tOut, '°C', ['ME-JW-TH', 'ME-JW-TL']], ['JCW press', (s) => s.ht.p, 'bar', 'ME-JW-PL']])]],
    two ? ['OIL OF ENGINES, GEAR, PROPELLER', 'msoil', [['ME1 LO', (s) => s.ms.a[0].p, 'bar', ['M1-LO-PL', 'M1-LO-PLL']], ['ME2 LO', (s) => s.ms.a[1].p, 'bar', ['M2-LO-PL', 'M2-LO-PLL']], ['Gear LO', (s) => s.ms.g.p, 'bar', ['RG-LO-PL', 'RG-LO-PLL']], ['Pitch oil', (s) => s.ms.cpp.p, 'bar', ['CP-PL', 'CP-PH']]]]
      : ['LUBRICATING OIL', 'lube', [['LO press', (s) => s.lo.pIn, 'bar', ['ME-LO-PL', 'ME-LO-PLL']], ['LO temp', (s) => s.lo.tIn, '°C', 'ME-LO-TH'], ['Thrust brg', (s) => s.lo.tThrust, '°C', 'ME-THR-TH'], ['Oil mist', (s) => s.lo.mist, 'mg/l', 'ME-OMD']]],
    ['FUEL OIL', 'fuel', [['FO press', (s) => s.fo.eng.p, 'bar', two ? 'PC-FO-PL' : 'ME-FO-PL'], ['Viscosity', (s) => s.fo.viscMeas, 'cSt', two ? ['PC-FO-VH', 'PC-FO-VL'] : ['ME-FO-VH', 'ME-FO-VL']], ['FO temp', (s) => s.fo.eng.temp, '°C', two ? 'PC-FO-DT' : 'ME-FO-DT'], ['HFO serv.', (s) => s.fo.serv.vol, 'm³', 'FO-SERV-L']]],
    two ? ['AIR & EXHAUST', 'mseng', [['ME1 ch. air', (s) => s.ms.e[0].pr - 1.013, 'bar'], ['ME2 ch. air', (s) => s.ms.e[1].pr - 1.013, 'bar'], ['Exh. deviation', (s) => Math.max(exhDev(s.ms.e[0]), exhDev(s.ms.e[1])), 'K', ['M1-EXH-DEV', 'M2-EXH-DEV', 'M1-EXH-DEVH', 'M2-EXH-DEVH']], ['Start air', (s) => s.air.pMain, 'bar', 'AIR-ST-L']]]
      : ['AIR & EXHAUST', 'turbo', [['Scav. air', (s) => s.me.pScav - 1.013, 'bar'], ['Exh. TC in', (s) => s.me.tExh, '°C', 'ME-TC-TIN'], ['TC speed', (s) => s.me.tcRpm, 'rpm'], ['Start air', (s) => s.air.pMain, 'bar', 'AIR-ST-L']]],
    ['STEAM', 'steam', [['Pressure', (s) => s.stm.p, 'bar', ['BLR-PL', 'BLR-PH']], ['Drum level', (s) => s.stm.level, '%', ['BLR-LL', 'BLR-LH']], ['Steam flow', (s) => s.stm.steam, 'kg/h'], ['EGE heat', (s) => s.stm.egeQ / 1000, 'kW']]],
    ['AUXILIARIES', 'bilge', [['FWG prod.', (s) => s.fwg.prod, 't/d'], ['FW tank', (s) => s.fw.tank, 'm³'], ['Bilge hold', (s) => s.blg.hold, 'm³', 'BLG-HOLD'], ['Ctrl air', (s) => s.air.pCtl, 'bar', 'AIR-CTL-L']]],
  ];
  sys.forEach(([t, page, vals], i) => {
    const x = 30 + (i % 3) * 517, y = 360 + Math.floor(i / 3) * 165;
    card(x, y, 505, 150, t, page);
    vals.forEach(([l, fn, u, al], k) => m.val(x + 18 + k * 120, y + 62, { label: l, fn, unit: u, dec: u === 'rpm' || u === 'kg/h' || u === 'kW' || u === 'K' ? 0 : u === 'mg/l' ? 2 : 1, w: 108, alarm: al }));
    m.text(x + 18, y + 128, 'Click to open the system mimic', { cls: 'note' });
  });
  // safety strip
  m.box(30, 700, 1540, 170, 'ALARM GROUPS / SAFETY STATUS');
  const lamps = [...(two ? [['ME1 shut-down', (s) => s.ms.c.e[0].sd, 'red'], ['ME2 shut-down', (s) => s.ms.c.e[1].sd, 'red'], ['Load reduction', (s) => s.ms.c.e[0].lr || s.ms.c.e[1].lr, 'amber']] : [['ME shut-down', (s) => s.mec.sd, 'red'], ['ME slow-down', (s) => s.mec.sld, 'amber'], ['Start blocked', (s) => s.mec.blocked.length > 0, 'amber']]), ['Black-out', (s) => !s.el.bus.live, 'red'],
    ['Emerg. gen. on', (s) => s.el.edg.phase === 'run', 'amber'], ['Pref. trip', (s) => !s.el.ne1 || !s.el.ne2, 'amber'], ['Boiler lock-out', (s) => s.stm.brn.state === 'lockout', 'red'], ['Steering fail', (s) => !s.m.sgp1.on && !s.m.sgp2.on, 'red'],
    ['Fire alarm', (s) => s.fire.detect, 'red'], ['Bilge high', (s) => s.blg.wAftS > 1.2 || s.blg.wAftP > 1.2 || s.blg.wFwd > 1.2, 'amber'], two ? ['Pitch held back', (s) => s.ms.c.lcOn, 'amber'] : ['Fuel limiter', (s) => s.mec.limScav || s.mec.limTq, 'amber'], ['Load programme', (s) => s.mec.loadProg, 'blue']];
  lamps.forEach(([l, fn, c], i) => m.lamp(70 + (i % 6) * 250, 750 + Math.floor(i / 6) * 45, { label: l, fn, color: c, r: 10 }));
  if (two) [0, 1].forEach((i) => m.dyn(70, 842 + i * 17, (s) => { const u = s.ms.c.e[i]; return `ME${i + 1}: ${u.ph !== 'stop' ? 'running' : u.block.length ? 'start blocked - ' + u.block.join(' · ') : 'no start interlocks'}`; }, { cls: 'note' }));
  else m.dyn(70, 850, (s) => (s.mec.blocked.length ? 'Start interlocks: ' + s.mec.blocked.join(' · ') : 'Main engine: no start interlocks'), { cls: 'note' });
  return m;
}

// ============================================================ ECR console
export function ecr(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Engine Manoeuvring Console', 'Engine control room · remote control, governor and safety system');
  // telegraph
  m.box(30, 85, 250, 790, 'ENGINE TELEGRAPH');
  m.text(48, 128, 'BRIDGE', { cls: 'note' }); m.text(262, 128, 'ECR LEVER', { cls: 'note', anchor: 'end' });
  const cells = [];
  for (let i = 9; i >= 0; i--) {
    const y = 140 + (9 - i) * 60;
    const g = m.el('g', { transform: `translate(48 ${y})`, class: 'click' });
    const r = m.el('rect', { x: 0, y: 0, width: 214, height: 52, rx: 5, class: 'tgcell' }, g);
    const t = m.el('text', { x: 107, y: 24, class: 't mid', 'text-anchor': 'middle' }, g); t.textContent = TELEGRAPH[i].name;
    const t2 = m.el('text', { x: 107, y: 42, class: 't note', 'text-anchor': 'middle' }, g); t2.textContent = i === 4 ? '' : TELEGRAPH[i].rpm + ' rpm';
    g.addEventListener('click', () => sim.telegraph(i));
    cells[i] = r;
  }
  m.on((s) => cells.forEach((r, i) => r.setAttribute('class', 'tgcell' + (s.mec.bridgeOrder === i ? ' order' : '') + (s.mec.ecrTg === i ? ' sel' : ''))));
  m.button(48, 748, 60, 34, '− rpm', () => sim.set('mec.fine', clamp(sim.s.mec.fine - 1, -15, 10), 'Speed fine setting'));
  m.button(202, 748, 60, 34, '+ rpm', () => sim.set('mec.fine', clamp(sim.s.mec.fine + 1, -15, 10), 'Speed fine setting'));
  m.dyn(155, 770, (s) => `fine ${s.mec.fine >= 0 ? '+' : ''}${s.mec.fine}`, { anchor: 'middle', cls: 'mid' });
  m.dyn(155, 812, (s) => `Set-point ${fmt(s.mec.sp * s.mec.dir, 1)} rpm`, { anchor: 'middle' });
  m.dyn(155, 836, (s) => (s.mec.rcFail ? '▲ REMOTE CONTROL DEAD ▲' : s.mec.wrongWay ? '▲ WRONG WAY ▲' : s.mec.tgMismatch ? '▲ ACKNOWLEDGE BRIDGE ORDER ▲' : s.mec.req === 'bridge' ? '▲ BRIDGE REQUESTS CONTROL ▲' : s.mec.sub ? SUBTEL[s.mec.sub] : ''), { anchor: 'middle', cls: 'state-warn mid' });
  m.text(155, 853, 'amber = bridge order', { anchor: 'middle', cls: 'note' }); m.text(155, 867, 'green frame = lever / reply', { anchor: 'middle', cls: 'note' });

  // gauges
  m.box(300, 85, 800, 430, 'ENGINE');
  m.gauge(420, 225, 95, { label: 'ENGINE RPM', min: -100, max: 140, ticks: 12, labelEvery: 2, fn: (s) => s.me.rpm, dec: 1, zones: [[52, 60, 'r'], [-60, -52, 'r'], [122, 140, 'r']] });
  m.gauge(660, 225, 95, { label: 'FUEL INDEX %', min: 0, max: 110, ticks: 11, fn: (s) => s.me.idx, dec: 1, zones: [[100, 110, 'r']] });
  m.gauge(880, 185, 62, { label: 'START AIR', unit: 'bar', min: 0, max: 35, ticks: 7, labelEvery: 1, fn: (s) => s.air.pMe, dec: 1, zones: [[0, 12, 'r'], [12, 15, 'y'], [15, 32, 'g']] });
  m.gauge(1025, 185, 62, { label: 'SCAV AIR', unit: 'bar', min: 0, max: 3.5, ticks: 7, labelEvery: 1, fn: (s) => s.me.pScav - 1.013, dec: 2 });
  m.gauge(880, 340, 62, { label: 'T/C rpm', unit: '×1000', min: 0, max: 18, ticks: 9, labelEvery: 1, fn: (s) => s.me.tcRpm / 1000, dec: 1, zones: [[16.3, 18, 'r']] });
  m.gauge(1025, 340, 62, { label: 'CTRL AIR', unit: 'bar', min: 0, max: 10, ticks: 10, fn: (s) => s.air.pCtl, dec: 1, zones: [[0, 5.5, 'r'], [5.5, 8, 'g']] });
  m.val(330, 365, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 110 });
  m.val(455, 365, { label: 'Load', fn: (s) => s.me.load, unit: '%', w: 90 });
  m.val(560, 365, { label: 'Torque', fn: (s) => s.me.torque / 1000, unit: 'kNm', dec: 0, w: 100 });
  m.val(675, 365, { label: 'Ship speed', fn: (s) => s.ship.kn, unit: 'kn', w: 90 });
  m.val(330, 420, { label: 'Fuel flow', fn: (s) => s.me.mFuel * 3600, unit: 'kg/h', dec: 0, w: 110 });
  m.val(455, 420, { label: 'SFOC', fn: (s) => s.me.sfoc, unit: 'g/kWh', dec: 0, w: 90 });
  m.val(560, 420, { label: 'Mean Pmax', fn: (s) => s.me.cyl.reduce((a, c) => a + c.pmax, 0) / 6, unit: 'bar', dec: 0, w: 100 });
  m.val(675, 420, { label: 'Exh. TC inlet', fn: (s) => s.me.tExh, unit: '°C', dec: 0, w: 90, alarm: 'ME-TC-TIN' });
  m.dyn(330, 492, (s) => `Sequence: ${{ stop: 'STOPPED', air: 'STARTING AIR', fire: 'FUEL ON - FIRING', run: 'RUNNING', pause: 'START REPEAT' }[s.mec.state]}  ${s.mec.dir > 0 ? '(AHEAD cam)' : '(ASTERN cam)'}   ·   starts ${s.mec.starts}   ·   running hours ${fmt(s.me.hours, 1)}`, { cls: 'mid' });

  // control location, modes
  m.box(1120, 85, 450, 430, 'CONTROL & SAFETY');
  m.text(1140, 128, 'Control location', { cls: 'note' });
  ['bridge', 'ecr', 'local'].forEach((l, i) => m.button(1140 + i * 140, 136, 130, 36, l === 'ecr' ? 'ECR' : l.toUpperCase(), () => {
    if (l !== 'local' && sim.s.mec.rcDead && sim.s.mec.loc === 'local') return ui.toast('Remote control failed: the engine stays at the local stand until it is repaired', 'bad');
    return sim.set('mec.loc', l, 'ME control location');
  }, { active: (s) => s.mec.loc === l, color: 'green' }));
  m.button(1140, 190, 130, 44, 'EMERGENCY\nSTOP', () => sim.set('mec.emStop', sim.s.mec.emStop ? 0 : 1, 'ME emergency stop'), { active: (s) => s.mec.emStop, color: 'red', cls: 'danger' });
  tog(m, 1280, 190, 130, 44, 'SLOW-DOWN\nCANCEL', 'mec.sldCancel', { color: 'amber' });
  tog(m, 1420, 190, 130, 44, 'CANCEL\nLIMITERS', 'mec.cancelLim', { color: 'amber' });
  tog(m, 1140, 244, 130, 36, 'AUX BLOWERS AUTO', 'mec.blwAuto', { color: 'green' });
  m.pump(1310, 262, 'blw1', { sym: 'fan', label: 'Blower 1', ly: 32 }); m.pump(1390, 262, 'blw2', { sym: 'fan', label: 'Blower 2', ly: 32 });
  const L = [['READY TO START', (s) => s.mec.blocked.length === 0 && s.mec.state === 'stop', 'green'], ['RUNNING', (s) => s.mec.state === 'run', 'green'], ['START BLOCKED', (s) => s.mec.blocked.length > 0, 'amber'], ['START FAILURE', (s) => s.mec.startFail, 'red'],
    ['SLOW-DOWN PRE-WARNING', (s) => s.mec.sldT > 0 && !s.mec.sld, 'amber'], ['SLOW-DOWN', (s) => s.mec.sld, 'amber'], ['SHUT-DOWN', (s) => s.mec.sd, 'red'], ['LOAD PROGRAMME', (s) => s.mec.loadProg, 'blue'],
    ['SCAV. AIR LIMITER', (s) => s.mec.limScav, 'amber'], ['TORQUE LIMITER', (s) => s.mec.limTq, 'amber'], ['BARRED RANGE 52-60', (s) => Math.abs(s.me.rpm) > 52 && Math.abs(s.me.rpm) < 60, 'red'], ['TURNING GEAR ENGAGED', (s) => s.mec.tgEngaged, 'amber']];
  L.forEach(([l, fn, c], i) => m.lamp(1150 + (i % 2) * 215, 320 + Math.floor(i / 2) * 27, { label: l, fn, color: c, r: 7 }));
  m.dyn(1140, 492, (s) => (s.mec.sd ? 'SHD: ' + s.mec.sdReason : s.mec.sldReason ? 'SLD: ' + s.mec.sldReason : s.mec.rcDead ? 'REMOTE CONTROL FAILED · local stand only' : ''), { cls: 'state-bad' });

  // interlocks and preparation
  m.box(300, 535, 520, 340, 'START INTERLOCKS & ENGINE PREPARATION');
  tog(m, 320, 575, 150, 40, 'TURNING GEAR\nENGAGED', 'mec.tgEngaged', { color: 'amber' });
  m.pump(510, 595, 'tg', { sym: 'M', label: 'Turning gear motor', ly: 34 });
  m.valve(640, 595, 'meStartV', { label: 'Main starting valve', name: 'ME main starting air valve' });
  m.valve(760, 595, 'meCtlAir', { label: 'Control air', name: 'Control air to manoeuvring system' });
  const blk = [];
  for (let i = 0; i < 8; i++) blk.push(m.text(325, 668 + i * 24, '', { cls: 'state-warn' }));
  m.on((s) => { const b = s.mec.blocked; blk.forEach((t, i) => { t.textContent = b[i] ? '⛔ ' + b[i] : i === 0 ? '✔ No start interlocks - engine ready' : ''; t.setAttribute('class', 't ' + (b[i] ? 'state-warn' : 'state-ok')); }); });

  // local control
  m.box(840, 535, 730, 340, 'LOCAL (EMERGENCY) CONTROL STAND · active when control location = LOCAL');
  m.button(860, 580, 110, 40, 'AHEAD', () => sim.set('mec.localDir', 1, 'Local reversing lever AHEAD'), { active: (s) => s.mec.localDir === 1, color: 'green' });
  m.button(980, 580, 110, 40, 'ASTERN', () => sim.set('mec.localDir', -1, 'Local reversing lever ASTERN'), { active: (s) => s.mec.localDir === -1, color: 'green' });
  m.button(1110, 580, 130, 40, 'START AIR', () => sim.set('mec.localStart', 4, 'Local start air'), { active: (s) => s.mec.localStart > 0 && s.mec.loc === 'local', color: 'amber' });
  m.button(1260, 580, 130, 40, 'FUEL STOP', () => sim.set('mec.localIdx', 0, 'Local fuel lever'), { cls: 'danger' });
  // emergency telegraph of the local stand: repeats the order of the bridge, answered with the telegraph on the left
  m.text(1405, 578, 'BRIDGE ORDER', { cls: 'note' });
  m.dyn(1405, 600, (s) => TELEGRAPH[s.mec.bridgeOrder].name, { cls: 'mid' });
  m.dyn(1405, 620, (s) => (s.mec.wrongWay ? '▲ WRONG WAY ▲' : s.mec.tgMismatch ? 'answer the telegraph' : TELEGRAPH[s.mec.bridgeOrder].rpm ? TELEGRAPH[s.mec.bridgeOrder].rpm + ' rpm' : ''), { cls: 'state-warn' });
  m.val(1405, 668, { label: 'Engine speed', fn: (s) => s.me.rpm, unit: 'rpm', dec: 1, w: 150 });
  m.text(860, 660, 'Fuel lever (index %)', { cls: 'note' });
  [-10, -2, +2, +10].forEach((d, i) => m.button(860 + i * 78, 670, 70, 36, (d > 0 ? '+' : '') + d, () => sim.set('mec.localIdx', clamp(sim.s.mec.localIdx + d, 0, 100), 'Local fuel lever')));
  m.dyn(1195, 695, (s) => fmt(s.mec.localIdx, 0) + ' %', { cls: 'big' });
  m.bar(860, 725, 520, 16, { horiz: true, min: 0, max: 100, fn: (s) => s.mec.localIdx, cls: 'o' });
  m.text(860, 775, 'Start: reversing lever to the direction ordered → START AIR → at ~15 rpm give 25-30 % fuel → adjust by hand.', { cls: 'note' });
  m.text(860, 795, 'No governor in local control: watch the rpm, pass 52-60 rpm quickly. Overspeed and LO shut-downs remain active.', { cls: 'note' });
  m.text(860, 835, 'Fuel cut-out per cylinder (lift fuel pump roller):', { cls: 'note' });
  for (let i = 0; i < 6; i++) m.button(1150 + i * 68, 815, 60, 32, 'CYL ' + (i + 1), () => sim.set(`me.cyl.${i}.cut`, sim.s.me.cyl[i].cut ? 0 : 1, `Cylinder ${i + 1} fuel cut-out`), { active: (s) => s.me.cyl[i].cut, color: 'red' });
  return m;
}

// ============================================================ cylinders
export function cylinders(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Engine Cylinder Monitoring', 'Per-unit pressures and temperatures · calculated indicator diagram');
  const rows = [
    ['Exhaust gas temp', (c) => c.texh, '°C', 0, 0, 550, 'o', 470], ['Pmax', (c) => c.pmax, 'bar', 0, 0, 170, '', null], ['Pcomp', (c) => c.pcomp, 'bar', 0, 0, 170, 'g', null],
    ['IMEP', (c) => c.imep, 'bar', 1, 0, 24, 'y', null], ['Liner temp', (c) => c.tLiner, '°C', 0, 0, 260, 'o', 215], ['Piston cooling oil out', (c) => c.tPco, '°C', 1, 0, 90, 'y', 70],
    ['Jacket water out', (c) => c.tJw, '°C', 1, 0, 110, '', 90], ['Scavenge box temp', (c) => c.tScav, '°C', 0, 0, 200, 'o', 110],
  ];
  m.box(30, 85, 1000, 790, '');
  for (let i = 0; i < 6; i++) m.text(300 + i * 118, 112, 'CYL ' + (i + 1), { cls: 'eqlabel', anchor: 'middle' });
  rows.forEach(([name, fn, unit, dec, mn, mx, cls, mark], r) => {
    const y = 128 + r * 92;
    m.text(48, y + 40, name, { cls: 'mid' }); m.text(48, y + 58, unit, { cls: 'note' });
    for (let i = 0; i < 6; i++) {
      const x = 250 + i * 118;
      m.bar(x, y + 2, 26, 72, { min: mn, max: mx, fn: (s) => fn(s.me.cyl[i]), cls, mark: mark ?? undefined, warn: mark ? (s) => fn(s.me.cyl[i]) > mark : null });
      m.val(x + 32, y + 28, { fn: (s) => fn(s.me.cyl[i]), dec, w: 62 });
    }
  });
  m.dyn(48, 862, (s) => { const t = s.me.cyl.map((c) => c.texh), a = t.reduce((x, y) => x + y, 0) / 6; return `Mean exhaust temperature ${fmt(a, 0)} °C · max deviation ${fmt(Math.max(...t.map((x) => Math.abs(x - a))), 0)} °C · trapped air excess ratio λ ${fmt(Math.min(s.me.lam, 9.9), 2)}`; }, { cls: 'note' });

  // indicator diagram
  m.box(1050, 85, 520, 790, 'INDICATOR DIAGRAM');
  let sel = 0, mode = 'pv';
  for (let i = 0; i < 6; i++) m.button(1070 + i * 58, 112, 52, 28, 'CYL ' + (i + 1), () => { sel = i; draw(); }, { active: () => sel === i, color: 'green' });
  m.button(1440, 112, 52, 28, 'p-V', () => { mode = 'pv'; draw(); }, { active: () => mode === 'pv' });
  m.button(1498, 112, 52, 28, 'p-θ', () => { mode = 'pt'; draw(); }, { active: () => mode === 'pt' });
  const gx = 1100, gy = 170, gw = 440, gh = 440;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  const grid = m.el('g', {}), curve = m.el('path', { class: 'pipe thin p-do', d: '' }), comp = m.el('path', { class: 'pipe thin p-lt', d: '', 'stroke-dasharray': '5 4' });
  const info = [0, 1, 2, 3, 4, 5].map((k) => m.text(1075, 654 + k * 24, '', { cls: k < 3 ? 'mid' : 'note' }));
  const axisL = m.text(gx + gw / 2, gy + gh + 16, '', { anchor: 'middle', cls: 'note' });
  m.text(gx + 6, gy + 14, 'bar', { cls: 'note' });
  let lastDraw = 0;
  function draw() {
    const s = sim.s, c = s.me.cyl[sel];
    const d = indicatorDiagram(s, sel);
    const pmaxAxis = 180;
    grid.innerHTML = '';
    for (let p = 0; p <= pmaxAxis; p += 20) {
      const y = gy + gh - (p / pmaxAxis) * gh;
      m.el('line', { x1: gx, x2: gx + gw, y1: y, y2: y, stroke: '#1f2b37' }, grid);
      const t = m.el('text', { x: gx - 6, y: y + 4, class: 't gnum', 'text-anchor': 'end' }, grid); t.textContent = p;
    }
    const X = (i) => (mode === 'pv' ? gx + ((d.V[i] - d.Vc) / (d.Vmax - d.Vc)) * gw * 0.96 + gw * 0.02 : gx + ((d.th[i] + 180) / 360) * gw);
    const Y = (p) => gy + gh - (clamp(p, 0, pmaxAxis) / pmaxAxis) * gh;
    let path = '', pc = '';
    for (let i = 0; i < d.p.length; i++) { path += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(d.p[i]).toFixed(1); pc += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(d.pMot[i]).toFixed(1); }
    curve.setAttribute('d', path); comp.setAttribute('d', pc);
    axisL.textContent = mode === 'pv' ? 'cylinder volume (TDC → BDC)' : 'crank angle −180° … TDC … +180°';
    info[0].textContent = `Pmax ${fmt(d.pmax, 1)} bar at ${fmt(d.thPmax, 0)}° ATDC`;
    info[1].textContent = `Pcomp ${fmt(d.pcomp, 1)} bar   ·   Pmax − Pcomp ${fmt(d.pmax - d.pcomp, 1)} bar`;
    info[2].textContent = `IMEP ${fmt(d.imep, 2)} bar   ·   indicated power ${fmt(d.pi, 0)} kW`;
    info[3].textContent = `Fuel ${fmt(c.mf * 1000, 1)} g/injection · λ ${fmt(Math.min(c.lam, 9.9), 2)} · scav ${fmt(s.me.pScav - 1.013, 2)} bar g · ${fmt(Math.abs(s.me.rpm), 1)} rpm`;
    info[4].textContent = 'Orange: firing cycle (Wiebe heat release). Blue: motored (no fuel).';
    info[5].textContent = 'Low Pcomp → rings / exhaust valve. Low Pmax only → injection.';
  }
  m.on((s) => { if (s.t - lastDraw > 2 || s.t < lastDraw) { lastDraw = s.t; draw(); } });
  for (let i = 0; i < 6; i++) m.button(1070 + i * 82, 815, 76, 34, `CUT ${i + 1}`, () => sim.set(`me.cyl.${i}.cut`, sim.s.me.cyl[i].cut ? 0 : 1, `Cylinder ${i + 1} fuel cut-out`), { active: (s) => s.me.cyl[i].cut, color: 'red' });
  m.text(1070, 805, 'Fuel pump cut-out:', { cls: 'note' });
  return m;
}

// ============================================================ turbocharger / air / exhaust
export function turbo(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Scavenge Air, Turbocharger & Exhaust Gas', 'Air path from engine room to funnel');
  const run = (s) => s.me.mAir > 0.5;
  // air path
  m.pipe([[80, 300], [250, 300]], 'air', run); m.text(70, 288, 'Air intake', { cls: 'note' });
  m.box(150, 270, 60, 60, 'Filter', { labelY: 262 });
  m.val(140, 345, { label: 'Filter Δp', fn: (s) => 12 * (1 + 8 * (s.f.tc_filter || 0)) * (s.me.mAir / 20) ** 2, unit: 'mbar', dec: 0, w: 90 });
  // turbocharger
  m.el('path', { d: 'M250 260 L330 285 L330 315 L250 340 Z', class: 'eq' }); m.text(290, 250, 'Compressor', { cls: 'devlabel', anchor: 'middle' });
  m.el('path', { d: 'M470 285 L550 260 L550 340 L470 315 Z', class: 'eq' }); m.text(500, 252, 'Turbine', { cls: 'devlabel', anchor: 'end' });
  // exhaust gas bypass round the turbine (low-load tuning): opened by the engine control system above about 80 % load
  m.pipe([[600, 178], [600, 380]], 'gas', (s) => run(s) && (s.me.egb || 0) > 0.03, { thin: true });
  m.el('path', { d: 'M592 262 L608 262 L592 286 L608 286 Z', class: 'eq' });
  m.val(505, 105, { label: 'Bypass valve (EGB)', fn: (s) => (s.me.egb || 0) * 100, unit: '%', dec: 0, w: 110, alarm: 'ME-EGB' });
  m.val(60, 545, { label: 'Intake air humidity', fn: (s) => (s.me.xAir || 0) * 1000, unit: 'g/kg', dec: 1, w: 105 });
  m.val(180, 545, { label: 'Cooler condensate', fn: (s) => (s.me.wCond || 0) * 86.4, unit: 't/24h', dec: 1, w: 105 });
  m.val(300, 545, { label: 'Mist catcher level', fn: (s) => (s.me.wmc || 0) * 100, unit: '%', dec: 0, w: 100, alarm: 'ME-WMC' });
  m.el('rect', { x: 330, y: 295, width: 140, height: 10, class: 'eq' });
  m.val(350, 318, { label: '', fn: (s) => s.me.tcRpm, unit: 'rpm', dec: 0, w: 100, alarm: 'ME-TC-OVS' });
  m.val(350, 372, { label: 'TC LO outlet', fn: (s) => s.lo.tTc, unit: '°C', w: 100, alarm: 'ME-TC-LO' });
  m.lamp(365, 425, { label: 'SURGE', fn: (s) => s.me.surge, color: 'red' });
  m.pipe([[290, 340], [290, 470], [380, 470]], 'air', run);
  m.val(205, 395, { label: 'Compressor out', fn: (s) => s.me.tComp, unit: '°C', dec: 0, w: 80 });
  m.hx(380, 440, 110, 60, ''); m.text(372, 516, 'Scavenge air cooler · aux. blowers →', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[435, 560], [435, 500]], 'lt', (s) => s.lt.fSac > 0.1, { thin: true }); m.pipe([[460, 500], [460, 560]], 'lt', (s) => s.lt.fSac > 0.1, { thin: true });
  m.valve(435, 575, 'ltSac', { rot: 90, label: 'LT water', ly: 34 });
  m.pipe([[490, 470], [640, 470]], 'air', run);
  m.pump(565, 420, 'blw1', { sym: 'fan', label: 'Blower 1', ly: 34 }); m.pump(565, 520, 'blw2', { sym: 'fan', label: 'Blower 2', ly: -24 });
  m.pipe([[520, 470], [520, 420], [548, 420]], 'air', (s) => s.m.blw1.on, { thin: true }); m.pipe([[582, 420], [610, 420], [610, 470]], 'air', (s) => s.m.blw1.on, { thin: true });
  m.pipe([[520, 470], [520, 520], [548, 520]], 'air', (s) => s.m.blw2.on, { thin: true }); m.pipe([[582, 520], [610, 520], [610, 470]], 'air', (s) => s.m.blw2.on, { thin: true });
  // receivers & cylinders
  m.box(640, 440, 620, 60, 'SCAVENGE AIR RECEIVER');
  m.box(640, 150, 620, 56, 'EXHAUST GAS RECEIVER');
  for (let i = 0; i < 6; i++) {
    const x = 665 + i * 100;
    m.box(x, 250, 70, 150, 'CYL ' + (i + 1), { cls: 'dark' });
    m.pipe([[x + 35, 440], [x + 35, 400]], 'air', run, { thin: true }); m.pipe([[x + 35, 250], [x + 35, 206]], 'gas', run, { thin: true });
    m.val(x + 2, 300, { fn: (s) => s.me.cyl[i].texh, dec: 0, w: 66, alarm: 'ME-EXH-TH' });
    m.val(x + 2, 350, { fn: (s) => s.me.cyl[i].tScav, dec: 0, w: 66, alarm: 'ME-SCAV-FIRE' });
  }
  m.text(1242, 318, 'exhaust °C', { cls: 'note' }); m.text(1242, 368, 'scav. box °C', { cls: 'note' });
  m.val(660, 520, { label: 'Scav. pressure', fn: (s) => s.me.pScav - 1.013, unit: 'bar', dec: 2, w: 100 });
  m.val(775, 520, { label: 'Scav. temp', fn: (s) => s.me.tScav, unit: '°C', w: 90, alarm: 'ME-SCAV-TH' });
  m.val(880, 520, { label: 'Air flow', fn: (s) => s.me.mAir, unit: 'kg/s', w: 95 });
  m.val(990, 520, { label: 'Excess air λ', fn: (s) => Math.min(s.me.lam, 9.99), dec: 2, w: 80 });
  m.val(1085, 520, { label: 'SAC heat', fn: (s) => s.me.qSac / 1000, unit: 'kW', dec: 0, w: 95 });
  m.val(660, 105, { label: 'Exh. receiver press.', fn: (s) => s.me.pExh - 1.013, unit: 'bar', dec: 2, w: 105 });
  m.val(780, 105, { label: 'Temp before TC', fn: (s) => s.me.tExh, unit: '°C', dec: 0, w: 95, alarm: 'ME-TC-TIN' });
  m.val(890, 105, { label: 'Smoke', fn: (s) => s.me.smoke, unit: '%', dec: 0, w: 80, alarm: 'ME-SMOKE' });
  // exhaust to turbine and funnel
  m.pipe([[640, 178], [510, 178], [510, 260]], 'gas', run);
  m.pipe([[510, 340], [510, 380], [600, 380], [600, 640], [1330, 640], [1330, 560]], 'gas', run, { thin: false });
  m.val(520, 590, { label: 'After TC', fn: (s) => s.me.tTcOut, unit: '°C', dec: 0, w: 85 });
  m.box(1290, 420, 80, 140, 'EGE', { cls: 'dark' });
  m.pipe([[1330, 420], [1330, 110], [1440, 110]], 'gas', run);
  m.text(1450, 114, 'Funnel', { cls: 'note' });
  m.val(1385, 440, { label: 'EGE gas outlet', fn: (s) => s.stm.tEgeOut, unit: '°C', dec: 0, w: 95, alarm: 'EGE-TH' });
  m.val(1385, 495, { label: 'EGE heat recovery', fn: (s) => s.stm.egeQ / 1000, unit: 'kW', dec: 0, w: 95 });
  m.val(1385, 550, { label: 'Soot fouling', fn: (s) => s.stm.egeSoot * 100, unit: '%', dec: 0, w: 95 });
  m.button(1385, 590, 110, 34, 'SOOT BLOW', () => { sim.set('stm.sootBlow', 60, 'EGE soot blowing started'); }, { active: (s) => s.stm.sootBlow > 0, color: 'amber' });
  // performance table
  m.box(30, 690, 1540, 185, 'TURBOCHARGER & ENGINE PERFORMANCE');
  const P = [['Compressor pressure ratio', (s) => (s.me.pScav + 0.035 * (s.me.mAir / 20) ** 2) / s.env.pAmb, '', 2], ['Turbine expansion ratio', (s) => s.me.pExh / s.env.pAmb, '', 2], ['Scav − exhaust Δp', (s) => (s.me.pScav - s.me.pExh) * 1000, 'mbar', 0],
    ['Specific air consumption', (s) => (s.me.power > 5e4 ? (s.me.mAir * 3600) / (s.me.power / 1000) : 0), 'kg/kWh', 2], ['Indicated MEP', (s) => s.me.imep, 'bar', 2], ['Brake MEP', (s) => s.me.bmep, 'bar', 2],
    ['Friction power', (s) => s.me.pFric / 1000, 'kW', 0], ['Heat to jacket water', (s) => s.me.qJw / 1000, 'kW', 0], ['Heat to lub. oil', (s) => s.me.qLo / 1000, 'kW', 0], ['Fuel heat input', (s) => (s.me.mFuel * s.fo.eng.lhv) / 1000, 'kW', 0],
    ['Brake thermal efficiency', (s) => (s.me.mFuel > 0.01 ? (s.me.power / (s.me.mFuel * s.fo.eng.lhv)) * 100 : 0), '%', 1], ['Engine room temp', (s) => s.env.tER, '°C', 1]];
  P.forEach(([l, fn, u, d], i) => m.val(55 + (i % 6) * 252, 745 + Math.floor(i / 6) * 62, { label: l, fn, unit: u, dec: d, w: 130 }));
  return m;
}
