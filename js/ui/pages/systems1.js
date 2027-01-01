// System mimics: cooling water, jacket water & fresh water generator, lubricating oil, fuel oil.
import { Mimic } from '../svg.js';
import { fmt } from '../../core/util.js';
import { FO } from '../../models/fuel.js';
import { CYL } from '../../models/lube.js';
import { EGC } from '../../models/emission.js';
import { fuelVisc } from '../../core/props.js';

const pair = (s, a, b) => s.m[a].on || s.m[b].on;

// ============================================================ sea water + LT cooling
export function cooling(host, ui) {
  const m = new Mimic(host, ui);
  m.title('Sea Water & Central (LT) Fresh Water Cooling', 'Central coolers reject all plant heat to the sea · LT temperature controlled by three-way valve');
  const swF = (s) => s.sw.flow > 20, ltF = (s) => s.lt.flow > 20;
  // ---- sea water ----
  m.box(40, 500, 90, 60, 'HIGH', { labelY: 525 }); m.text(85, 545, 'sea chest', { cls: 'devlabel', anchor: 'middle' });
  m.box(40, 600, 90, 60, 'LOW', { labelY: 625 }); m.text(85, 645, 'sea chest', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[130, 530], [240, 530]], 'sw', (s) => swF(s) && s.v.swHigh); m.pipe([[130, 630], [240, 630]], 'sw', (s) => swF(s) && s.v.swLow);
  m.valve(180, 530, 'swHigh', { label: 'High suction', ly: -18 }); m.valve(180, 630, 'swLow', { label: 'Low suction' });
  m.pipe([[240, 530], [240, 630]], 'sw', swF);
  m.pipe([[240, 550], [370, 550]], 'sw', (s) => s.m.swp1.on); m.pipe([[240, 620], [370, 620]], 'sw', (s) => s.m.swp2.on);
  m.pump(305, 550, 'swp1', { label: 'SW pump 1', ly: -24 }); m.pump(305, 620, 'swp2', { label: 'SW pump 2' });
  m.pipe([[370, 620], [370, 470], [680, 470]], 'sw', swF);
  m.pipe([[510, 470], [510, 360]], 'sw', (s) => swF(s) && s.v.swCc1); m.pipe([[680, 470], [680, 360]], 'sw', (s) => swF(s) && s.v.swCc2);
  m.valve(510, 420, 'swCc1', { rot: 90, label: 'SW in', lx: -36, ly: 4 }); m.valve(680, 420, 'swCc2', { rot: 90, label: 'SW in', lx: -36, ly: 4 });
  m.pipe([[570, 360], [570, 520], [900, 520]], 'sw', (s) => swF(s) && s.v.swCc1); m.pipe([[740, 360], [740, 520]], 'sw', (s) => swF(s) && s.v.swCc2);
  m.pipe([[900, 520], [900, 760]], 'sw', swF); m.valve(900, 640, 'swOvb', { rot: 90, label: 'Overboard', lx: 50, ly: 4 });
  m.arrow(900, 770, 90, 'sw'); m.text(900, 795, 'OVERBOARD', { cls: 'note', anchor: 'middle' });
  m.hx(480, 300, 120, 60, ''); m.text(474, 322, 'CENTRAL', { cls: 'devlabel', anchor: 'end' }); m.text(474, 336, 'COOLER 1', { cls: 'devlabel', anchor: 'end' });
  m.hx(650, 300, 120, 60, ''); m.text(776, 322, 'CENTRAL', { cls: 'devlabel' }); m.text(776, 336, 'COOLER 2', { cls: 'devlabel' });
  m.val(60, 700, { label: 'Sea temperature', fn: (s) => s.env.tSea, unit: '°C', w: 95 });
  m.val(170, 700, { label: 'Strainer Δp', fn: (s) => s.sw.dpStr, unit: 'bar', dec: 2, w: 95, alarm: 'SW-STR' });
  m.val(390, 560, { label: 'SW pressure', fn: (s) => s.sw.p, unit: 'bar', dec: 2, w: 95, alarm: 'SW-PL' });
  m.val(500, 560, { label: 'SW flow', fn: (s) => s.sw.flow, unit: 'm³/h', dec: 0, w: 100 });
  m.val(930, 545, { label: 'SW outlet temp', fn: (s) => s.sw.tOut, unit: '°C', w: 95 });
  m.val(930, 595, { label: 'Heat to sea', fn: (s) => s.sw.qCc / 1000, unit: 'kW', dec: 0, w: 95 });
  // ---- LT circuit ----
  m.tank(50, 100, 90, 100, { label: 'LT EXP. TK', level: (s) => s.lt.exp, kind: 'fw' });
  m.pipe([[95, 200], [95, 400], [230, 400]], 'lt', null, { thin: true });
  m.valve(95, 240, 'ltMake', { rot: 90, label: 'Make-up', lx: 46, ly: 4, name: 'LT expansion tank make-up' });
  m.pipe([[1480, 400], [230, 400], [230, 260]], 'lt', ltF);
  m.pipe([[230, 260], [370, 260]], 'lt', (s) => s.m.ltp1.on); m.pipe([[230, 330], [370, 330]], 'lt', (s) => s.m.ltp2.on);
  m.pump(300, 260, 'ltp1', { label: 'LT pump 1', ly: -24 }); m.pump(300, 330, 'ltp2', { label: 'LT pump 2' });
  m.pipe([[370, 330], [370, 200], [830, 200]], 'lt', ltF);
  m.pipe([[510, 200], [510, 300]], 'lt', (s) => ltF(s) && s.sw.c[0].qf > 1, { thin: true }); m.pipe([[680, 200], [680, 300]], 'lt', (s) => ltF(s) && s.sw.c[1].qf > 1, { thin: true });
  m.valve(510, 250, 'ltCc1', { rot: 90, label: 'LT in', lx: 36, ly: 4, name: 'LT water to No.1 central cooler' }); m.valve(680, 250, 'ltCc2', { rot: 90, label: 'LT in', lx: -36, ly: 4, name: 'LT water to No.2 central cooler' });
  m.pipe([[570, 300], [570, 150], [810, 150]], 'lt', (s) => ltF(s) && s.sw.c[0].qf > 1); m.pipe([[740, 300], [740, 150]], 'lt', (s) => ltF(s) && s.sw.c[1].qf > 1);
  m.pipe([[830, 200], [830, 165]], 'lt', (s) => ltF(s) && s.lt.x < 0.98);
  m.cvalve(830, 150, 'ltT', { label: 'TCV', ty: -38 });
  m.pipe([[850, 150], [1480, 150]], 'lt', ltF);
  m.val(390, 232, { label: 'LT pressure', fn: (s) => s.lt.p, unit: 'bar', dec: 2, w: 95, alarm: 'LT-PL' });
  m.val(390, 100, { label: 'LT flow', fn: (s) => s.lt.flow, unit: 'm³/h', dec: 0, w: 100 });
  m.val(600, 100, { label: 'After coolers', fn: (s) => s.lt.tCcOut, unit: '°C', w: 95 });
  m.val(1120, 100, { label: 'Valve to coolers', fn: (s) => 100 * s.lt.x, unit: '%', dec: 0, w: 100, alarm: 'LT-TCV' });
  m.val(880, 100, { label: 'LT SUPPLY TEMP', fn: (s) => s.lt.tSup, unit: '°C', w: 110, alarm: 'LT-TH' });
  m.val(1010, 100, { label: 'Set-point', fn: (s) => s.ctl.ltT.sp, unit: '°C', w: 90, set: () => ui.ctlPopup('ltT') });
  m.val(770, 432, { label: 'LT return temp', fn: (s) => s.lt.tRet, unit: '°C', w: 95 });
  m.val(880, 432, { label: 'Total heat load', fn: (s) => s.lt.q / 1000, unit: 'kW', dec: 0, w: 100 });
  const two = !!ui.sim.s.ms, cons = [[two ? 'CHARGE AIR\nCOOLERS, LT' : 'ME SCAV AIR\nCOOLER', 'ltSac', (s) => s.me.qSac], [two ? 'LO COOLERS\nME 1, 2, GEAR' : 'ME LO\nCOOLER', 'ltLoc', (s) => s.lo.qCool], [two ? 'HT WATER\nCOOLERS' : 'JACKET WATER\nCOOLER', 'ltJwc', (s) => s.ht.qJwc],
    ['DIESEL\nGENERATORS', 'ltDg', (s) => s.el.gen.reduce((a, g) => a + (g.n > 0.3 ? (Math.max(g.p, 0) * 0.62 + 55) * 1000 : 0), 0)], ['COMPRESSORS\nAC · REF · MISC', 'ltAux', (s) => s.lt.qAux]];
  cons.forEach(([name, v, q], i) => {
    const x = 920 + i * 125;
    m.pipe([[x, 150], [x, 230]], 'lt', (s) => ltF(s) && s.v[v], { thin: true }); m.pipe([[x, 330], [x, 400]], 'lt', (s) => ltF(s) && s.v[v], { thin: true });
    m.valve(x, 190, v, { rot: 90, name: name.replace('\n', ' ') + ' LT inlet valve' });
    m.box(x - 52, 230, 104, 100, '', { cls: 'dark' });
    name.split('\n').forEach((ln, k) => m.text(x, 250 + k * 14, ln, { cls: 'devlabel', anchor: 'middle' }));
    m.val(x - 44, 292, { fn: (s) => (s.v[v] ? q(s) / 1000 : 0), unit: 'kW', dec: 0, w: 88 });
  });
  m.text(40, 850, 'Click pumps for START / STOP / STAND-BY. Click valves to open or close. Click the TCV or set-point for the controller faceplate.', { cls: 'note' });
  return m;
}

// ============================================================ jacket water + FWG
export function jacket(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Jacket Cooling Water (HT) & Fresh Water Generator', 'Engine outlet temperature controlled by three-way valve · waste heat evaporator under vacuum');
  const F = (s) => s.ht.flow > 2;
  m.tank(50, 100, 90, 100, { label: 'JCW EXP. TK', level: (s) => s.ht.exp, kind: 'ht' });
  m.pipe([[95, 200], [95, 330], [300, 330]], 'ht', null, { thin: true });
  m.valve(95, 250, 'htMake', { rot: 90, label: 'Make-up', lx: 46, ly: 4, name: 'JCW expansion tank make-up' });
  // pumps
  m.pipe([[300, 560], [300, 160], [380, 160]], 'ht', F); m.pipe([[300, 240], [380, 240]], 'ht', F); m.pipe([[300, 320], [380, 320]], 'ht', (s) => s.m.php.on, { thin: true });
  m.pipe([[380, 160], [500, 160]], 'ht', (s) => s.m.jwp1.on); m.pipe([[380, 240], [500, 240]], 'ht', (s) => s.m.jwp2.on); m.pipe([[380, 320], [500, 320]], 'ht', (s) => s.m.php.on, { thin: true });
  m.pump(440, 160, 'jwp1', { label: 'JCW pump 1', ly: -24 }); m.pump(440, 240, 'jwp2', { label: 'JCW pump 2' }); m.pump(440, 320, 'php', { label: 'Preheating pump', r: 14 });
  m.pipe([[500, 160], [500, 320]], 'ht', F); m.pipe([[500, 200], [620, 200]], 'ht', F);
  // engine
  m.box(620, 130, 430, 190, 'MAIN ENGINE CYLINDER JACKETS');
  for (let i = 0; i < 6; i++) { m.text(655 + i * 68, 175, 'C' + (i + 1), { cls: 'devlabel', anchor: 'middle' }); m.val(626 + i * 68, 182, { fn: (s) => s.me.cyl[i].tJw, dec: 1, w: 60 }); }
  m.val(640, 250, { label: 'Heat to JCW', fn: (s) => s.me.qJw / 1000, unit: 'kW', dec: 0, w: 100 });
  m.val(760, 250, { label: 'Mean liner temp', fn: (s) => s.me.cyl.reduce((a, c) => a + c.tLiner, 0) / 6, unit: '°C', dec: 0, w: 100, alarm: 'ME-LINER-TH' });
  m.val(880, 250, { label: 'Jacket metal', fn: (s) => s.me.tMetal, unit: '°C', dec: 0, w: 100 });
  m.val(510, 100, { label: 'INLET temp', fn: (s) => s.ht.tIn, unit: '°C', w: 95 });
  m.val(510, 232, { label: 'Inlet press.', fn: (s) => s.ht.p, unit: 'bar', dec: 2, w: 95, alarm: 'ME-JW-PL' });
  m.val(1070, 130, { label: 'OUTLET temp', fn: (s) => s.ht.tOut, unit: '°C', w: 100, alarm: ['ME-JW-TH', 'ME-JW-THH', 'ME-JW-TL'] });
  m.val(1070, 240, { label: 'Flow', fn: (s) => s.ht.q, unit: 'm³/h', dec: 0, w: 100 });
  // outlet main
  m.pipe([[1050, 200], [1190, 200], [1190, 560], [980, 560]], 'ht', F);
  m.pipe([[980, 560], [880, 560]], 'ht', (s) => F(s) && s.ctl.htT.out < 0.98);
  m.cvalve(860, 560, 'htT', { label: 'TCV', ty: -38 });
  m.pipe([[980, 560], [980, 660], [920, 660]], 'ht', (s) => F(s) && s.ctl.htT.out > 0.02); m.pipe([[800, 660], [740, 660], [740, 560]], 'ht', (s) => F(s) && s.ctl.htT.out > 0.02);
  m.hx(800, 630, 120, 60, ''); m.text(792, 702, 'JACKET WATER COOLER', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[830, 760], [830, 690]], 'lt', (s) => s.lt.flow > 20 && s.v.ltJwc, { thin: true }); m.pipe([[890, 690], [890, 760]], 'lt', (s) => s.lt.flow > 20 && s.v.ltJwc, { thin: true });
  m.valve(830, 775, 'ltJwc', { rot: 90, label: 'LT water', ly: 34 });
  m.val(940, 700, { label: 'Cooler duty', fn: (s) => s.ht.qJwc / 1000, unit: 'kW', dec: 0, w: 95 });
  m.val(900, 480, { label: 'Set-point', fn: (s) => s.ctl.htT.sp, unit: '°C', w: 90, set: () => ui.ctlPopup('htT') });
  m.pipe([[840, 560], [620, 560]], 'ht', F); m.pipe([[520, 560], [300, 560]], 'ht', F);
  m.hx(520, 530, 100, 60, ''); m.text(512, 548, 'PREHEATER', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[570, 440], [570, 530]], 'stm', (s) => s.v.stmPre && s.stm.pHdr > 1, { thin: true });
  m.valve(570, 470, 'stmPre', { rot: 90, label: 'Steam', lx: -36, ly: 4, name: 'JCW preheater steam valve' });
  m.val(400, 610, { label: 'Preheater duty', fn: (s) => s.ht.qPre / 1000, unit: 'kW', dec: 0, w: 100 });
  m.val(510, 610, { label: 'Preheat set-point', fn: (s) => s.ht.preSp, unit: '°C', dec: 0, w: 100, set: () => ui.numPopup('JCW preheating set-point', 'ht.preSp', { min: 40, max: 80, unit: '°C' }) });
  // ---- fresh water generator ----
  m.box(1240, 90, 330, 790, 'FRESH WATER GENERATOR', { cls: 'frame' });
  m.pipe([[1190, 300], [1330, 300]], 'ht', (s) => F(s) && s.v.fwgJw > 0.02); m.pipe([[1330, 380], [1190, 380]], 'ht', (s) => F(s) && s.v.fwgJw > 0.02);
  m.box(1330, 240, 200, 330, '', { cls: 'dark', rx: 40 });
  m.text(1430, 268, 'CONDENSER', { cls: 'devlabel', anchor: 'middle' }); m.text(1430, 545, 'EVAPORATOR', { cls: 'devlabel', anchor: 'middle' });
  m.el('line', { x1: 1340, x2: 1520, y1: 400, y2: 400, stroke: '#3a4c5f', 'stroke-dasharray': '4 4' });
  m.text(1260, 130, 'JCW through evaporator:', { cls: 'note' });
  [0, 0.25, 0.5, 0.75, 1].forEach((v, i) => m.button(1260 + i * 60, 140, 54, 28, v * 100 + '%', () => sim.valve('fwgJw', v, 'FWG jacket water inlet'), { active: (s) => Math.abs(s.v.fwgJw - v) < 0.01, color: 'green' }));
  m.val(1350, 290, { label: 'Shell pressure', fn: (s) => s.fwg.pShell, unit: 'bar a', dec: 3, w: 100 });
  m.val(1350, 345, { label: 'Vacuum', fn: (s) => (1 - s.fwg.pShell / 1.013) * 100, unit: '%', dec: 0, w: 80 });
  m.val(1440, 345, { label: 'Shell temp', fn: (s) => s.fwg.tB, unit: '°C', w: 80 });
  m.val(1350, 430, { label: 'Production', fn: (s) => s.fwg.prod, unit: 't/day', w: 100 });
  m.val(1350, 485, { label: 'Heat input', fn: (s) => s.fwg.q / 1000, unit: 'kW', dec: 0, w: 80 });
  m.val(1440, 485, { label: 'Salinity', fn: (s) => s.fwg.sal, unit: 'ppm', w: 80, alarm: 'FWG-SAL' });
  m.pump(1290, 640, 'fwej', { label: 'Ejector / SW pump', ly: -25 });
  m.pipe([[1260, 720], [1260, 640], [1273, 640]], 'sw', (s) => s.m.fwej.on, { thin: true }); m.pipe([[1307, 640], [1380, 640], [1380, 570]], 'sw', (s) => s.m.fwej.on, { thin: true });
  m.valve(1380, 605, 'fwgFeed', { rot: 90, label: 'Feed', lx: 34, ly: 4, name: 'FWG feed water valve' });
  m.valve(1500, 215, 'fwgVac', { label: 'Vacuum breaker', ly: -18, name: 'FWG vacuum breaker (open = vented)' });
  m.pipe([[1480, 570], [1480, 700]], 'fw', (s) => s.m.fwdp.on && s.fwg.prod > 0.5, { thin: true });
  m.pump(1480, 720, 'fwdp', { label: 'Distillate pump', lx: -70, ly: 4, r: 14, rot: 90 });
  m.pipe([[1480, 734], [1480, 800]], 'fw', (s) => s.m.fwdp.on && s.v.fwgToTank && !s.fwg.dumping && s.fwg.prod > 0.5, { thin: true });
  m.valve(1480, 770, 'fwgToTank', { rot: 90, label: 'To FW tank', lx: -52, ly: 4 });
  m.tank(1420, 800, 120, 70, { label: 'FW TANK', level: (s) => s.fw.tank / 200, text: (s) => fmt(s.fw.tank, 1) + ' m³', kind: 'fw' });
  m.lamp(1265, 800, { label: 'Salinity dump', fn: (s) => s.fwg.dumping, color: 'red' });
  m.button(1255, 836, 150, 30, 'FWG PAGE', () => ui.go('fwg'));
  m.val(1260, 745, { label: 'Hydrophore', fn: (s) => s.fw.p, unit: 'bar', w: 85 });
  m.text(40, 850, 'FWG start: ejector pump → close vacuum breaker → feed valve → wait for vacuum → admit jacket water gradually → distillate pump → to tank when salinity < 10 ppm.', { cls: 'note' });
  return m;
}

// ============================================================ lubricating oil
export function lube(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Engine Lubricating Oil System', 'Circulating oil, bearings, piston cooling, cylinder lubrication and stern tube');
  const F = (s) => s.lo.q > 5;
  m.box(520, 110, 620, 260, 'MAIN ENGINE CRANKCASE');
  for (let i = 0; i < 7; i++) { m.text(570 + i * 78, 160, 'MB ' + (i + 1), { cls: 'devlabel', anchor: 'middle' }); m.val(538 + i * 78, 168, { fn: (s) => s.lo.brg[i], dec: 1, w: 66, alarm: 'ME-BRG-TH' }); }
  m.text(540, 215, 'Piston cooling oil outlet °C', { cls: 'note' });
  for (let i = 0; i < 6; i++) m.val(538 + i * 78, 225, { fn: (s) => s.me.cyl[i].tPco, dec: 1, w: 66, alarm: ['ME-PCO-TH', 'ME-PCO-NF'] });
  m.val(538, 300, { label: 'Thrust bearing', fn: (s) => s.lo.tThrust, unit: '°C', w: 95, alarm: ['ME-THR-TH', 'ME-THR-THH'] });
  m.val(650, 300, { label: 'Oil mist', fn: (s) => s.lo.mist, unit: 'mg/l', dec: 2, w: 100, alarm: 'ME-OMD' });
  m.val(765, 300, { label: 'TC LO outlet', fn: (s) => s.lo.tTc, unit: '°C', w: 90, alarm: 'ME-TC-LO' });
  m.val(870, 300, { label: 'TC LO press.', fn: (s) => s.lo.pTc, unit: 'bar', dec: 2, w: 90 });
  m.val(975, 300, { label: 'Heat to oil', fn: (s) => s.me.qLo / 1000, unit: 'kW', dec: 0, w: 95 });
  m.tank(600, 440, 460, 110, { label: 'LO SUMP TANK', level: (s) => s.lo.sump / 20, text: (s) => `${fmt(s.lo.sump, 1)} m³ · ${fmt(s.lo.tSump, 1)} °C · water ${fmt(s.lo.water, 2)} %`, kind: 'lo' });
  m.pipe([[830, 370], [830, 440]], 'lo', F);
  m.valve(1100, 520, 'loFill', { label: 'Fill from storage', lx: 30, ly: 30, name: 'LO sump filling valve' }); m.pipe([[1060, 520], [1180, 520]], 'lo', (s) => s.v.loFill, { thin: true });
  // pumps -> cooler -> filter -> engine
  m.pipe([[600, 520], [470, 520], [470, 660]], 'lo', F); m.pipe([[470, 620], [330, 620]], 'lo', (s) => s.m.lop1.on); m.pipe([[470, 700], [330, 700]], 'lo', (s) => s.m.lop2.on); m.pipe([[470, 660], [470, 700]], 'lo', F);
  m.pump(400, 620, 'lop1', { label: 'Main LO pump 1', ly: -24, rot: 180 }); m.pump(400, 700, 'lop2', { label: 'Main LO pump 2', rot: 180 });
  m.pipe([[330, 700], [330, 430], [250, 430]], 'lo', F);
  m.val(345, 540, { label: 'Pump discharge', fn: (s) => s.lo.pDis, unit: 'bar', dec: 2, w: 95 });
  m.pipe([[330, 430], [330, 260]], 'lo', (s) => F(s) && s.ctl.loT.out < 0.98);
  m.cvalve(330, 240, 'loT', { label: 'TCV', tx: 52, ty: 4, rot: 90 });
  m.pipe([[250, 430], [180, 430], [180, 360]], 'lo', (s) => F(s) && s.ctl.loT.out > 0.02); m.pipe([[180, 300], [180, 220], [330, 220]], 'lo', (s) => F(s) && s.ctl.loT.out > 0.02);
  m.hx(120, 300, 120, 60, ''); m.text(112, 292, 'LO COOLER', { cls: 'devlabel' });
  m.valve(70, 330, 'ltLoc', { label: 'LT water', name: 'LO cooler LT water valve' }); m.pipe([[40, 330], [120, 330]], 'lt', (s) => s.lt.flow > 20 && s.v.ltLoc, { thin: true });
  m.val(60, 390, { label: 'Cooler duty', fn: (s) => s.lo.qCool / 1000, unit: 'kW', dec: 0, w: 95 });
  m.pipe([[330, 220], [330, 150], [400, 150]], 'lo', F); m.pipe([[460, 150], [520, 150]], 'lo', F);
  m.box(400, 125, 60, 50, 'Filter', { labelY: 118 });
  m.val(380, 190, { label: 'Filter Δp', fn: (s) => s.lo.dpFilt, unit: 'bar', dec: 2, w: 90, alarm: 'ME-LO-FDP' });
  m.button(424, 232, 92, 28, 'BACK-FLUSH', () => sim.set('lo.af.req', 1, 'LO automatic filter: back-flushing cycle started by hand'));
  m.val(180, 100, { label: 'LO INLET PRESS.', fn: (s) => s.lo.pIn, unit: 'bar', dec: 2, w: 110, alarm: ['ME-LO-PL', 'ME-LO-PLL'] });
  m.val(300, 100, { label: 'LO INLET TEMP', fn: (s) => s.lo.tIn, unit: '°C', w: 100, alarm: ['ME-LO-TH', 'ME-LO-THH'] });
  m.val(60, 100, { label: 'Set-point', fn: (s) => s.ctl.loT.sp, unit: '°C', w: 90, set: () => ui.ctlPopup('loT') });
  m.val(60, 160, { label: 'Viscosity', fn: (s) => s.lo.visc, unit: 'cSt', dec: 0, w: 90 });
  m.val(60, 220, { label: 'Flow', fn: (s) => s.lo.q, unit: 'm³/h', dec: 0, w: 90 });
  // purifier
  m.box(560, 610, 330, 250, ''); m.text(795, 632, 'LO PURIFIER', { cls: 'eqlabel', anchor: 'middle' });
  m.pump(650, 700, 'lopur', { sym: 'M', label: 'Purifier', r: 22, ly: 40 });
  m.pipe([[700, 550], [700, 640], [672, 690]], 'lo', (s) => s.lo.purOk, { thin: true }); m.pipe([[628, 690], [610, 640], [610, 550]], 'lo', (s) => s.lo.purOk, { thin: true });
  m.valve(700, 600, 'loPurFeed', { rot: 90, label: 'Feed', lx: 34, ly: 4, name: 'LO purifier feed valve' });
  m.valve(780, 700, 'stmLoPur', { label: 'Heater steam', name: 'LO purifier heater steam valve' });
  m.val(740, 760, { label: 'Feed temperature', fn: (s) => s.lo.purT, unit: '°C', w: 100 });
  m.val(740, 815, { label: 'Water in oil', fn: (s) => s.lo.water, unit: '%', dec: 2, w: 100, alarm: 'ME-LO-WAT' });
  // cylinder oil: two grades, one in service
  m.box(940, 610, 280, 250, 'CYLINDER OIL SERVICE TANKS');
  for (const [i, x, bn, tk] of [[1, 962, 100, 'cylTank'], [2, 1092, 40, 'cylTank2']]) {
    m.tank(x, 650, 86, 104, { label: 'BN ' + bn, level: (s) => s.lo[tk] / 1.2, text: (s) => fmt(s.lo[tk] * 1000, 0) + ' l', kind: 'lo' });
    m.valve(x + 22, 800, i === 1 ? 'cylFill' : 'cylFill2', { label: 'Fill', ly: 24, name: `Cylinder oil service tank ${i} (BN ${bn}) filling` });
    m.valve(x + 66, 800, 'cylOut' + i, { rot: 90, label: 'Outlet', lx: 4, ly: 24, name: `Cylinder oil service tank ${i} (BN ${bn}) outlet to the lubricators` });
    m.pipe([[x + 66, 754], [x + 66, 788]], 'lo', (s) => s.v['cylOut' + i] && s.lo.cylFlow > 0, { thin: true });
  }
  m.dyn(1080, 850, (s) => (s.v.cylOut1 || s.v.cylOut2 ? '' : 'NO TANK OPEN TO THE LUBRICATORS'), { cls: 'note', anchor: 'middle' });
  // lubricator control: sulphur- and load-dependent dosage
  m.box(30, 560, 292, 300, 'CYLINDER LUBRICATOR CONTROL');
  m.val(46, 600, { label: 'Feed rate factor', fn: (s) => s.lo.frf, unit: 'per % S', dec: 2, w: 122, set: () => ui.numPopup('Cylinder oil feed rate factor', 'lo.frf', { min: CYL.frfMin, max: CYL.frfMax, step: 0.01, unit: 'g/kWh per % sulphur' }) });
  m.val(184, 600, { label: 'Fuel sulphur entered', fn: (s) => s.lo.sSet, unit: '% S', dec: 2, w: 120, set: () => ui.numPopup('Fuel sulphur content (from the bunker delivery note)', 'lo.sSet', { min: 0, max: 4.5, step: 0.05, unit: '% S' }) });
  m.val(46, 660, { label: 'Running-in setting', fn: (s) => s.lo.ri, unit: '%', dec: 0, w: 122, set: () => ui.numPopup('Cylinder lubrication running-in setting', 'lo.ri', { min: 100, max: 200, step: 5, unit: '%' }) });
  m.val(184, 660, { label: 'Ordered feed rate', fn: (s) => s.lo.cylOrd, unit: 'g/kWh', dec: 2, w: 120 });
  m.val(46, 720, { label: 'Flow meter', fn: (s) => s.lo.cylFlow * 3600, unit: 'kg/h', dec: 2, w: 122, alarm: 'ME-CYL-LO' });
  m.val(184, 720, { label: 'At this rate', fn: (s) => (s.lo.cylFlow * 86400) / CYL.rho * 1000, unit: 'l/day', dec: 0, w: 120 });
  m.val(46, 780, { label: 'Oil at the lubricators', fn: (s) => s.lo.cylBn, unit: 'BN', dec: 0, w: 122 });
  m.val(184, 780, { label: 'Used since the start', fn: (s) => s.lo.cylUsed / CYL.rho * 1000, unit: 'l', dec: 0, w: 120 });
  m.text(40, 826, `Feed = factor × sulphur, at least ${CYL.feedMin} g/kWh`, { cls: 'note' });
  m.text(40, 840, `Bunker notes: HFO ${EGC.sHfo.toFixed(2)} % S · MDO ${EGC.sMdo.toFixed(2)} % S`, { cls: 'note' });
  m.text(40, 854, 'Cylinder condition: scavenge drain oil sample', { cls: 'note' });
  // stern tube
  m.box(1260, 110, 310, 750, 'STERN TUBE & SHAFTING');
  m.tank(1290, 160, 100, 110, { label: 'GRAVITY TK', level: (s) => s.lo.stTank, kind: 'lo' });
  m.pipe([[1340, 270], [1340, 420]], 'lo', (s) => s.m.stlo.on, { thin: true });
  m.pump(1340, 350, 'stlo', { label: 'Stern tube LO pump', lx: 100, ly: 4, r: 14, rot: 90 });
  m.box(1290, 420, 250, 70, 'STERN TUBE BEARING', { cls: 'dark' });
  m.val(1300, 520, { label: 'Bearing temp', fn: (s) => s.lo.tStern, unit: '°C', w: 100, alarm: 'ME-STERN-TH' });
  m.val(1420, 520, { label: 'Shaft speed', fn: (s) => s.me.rpm, unit: 'rpm', w: 100 });
  m.val(1300, 580, { label: 'Thrust', fn: (s) => s.ship.thrust / 1000, unit: 'kN', dec: 0, w: 100 });
  m.val(1420, 580, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 100 });
  m.val(1300, 640, { label: 'Shaft torque', fn: (s) => s.me.torque / 1000, unit: 'kNm', dec: 0, w: 100 });
  m.val(1420, 640, { label: 'Advance ratio J', fn: (s) => s.ship.J, dec: 3, w: 100 });
  return m;
}

// ============================================================ fuel service
export function fuel(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Fuel Oil Service System', 'Supply and circulation module · steam heaters under viscosity control · HFO / MDO change-over');
  const sup = (s) => s.fo.mCons > 0.005 && s.fo.pSup > 0.2, circ = (s) => pair(s, 'fcp1', 'fcp2');
  m.tank(50, 110, 140, 150, { label: 'HFO SERVICE', level: (s) => s.fo.serv.vol / FO.capServ, text: (s) => `${fmt(s.fo.serv.vol, 1)} m³`, text2: (s) => `${fmt(s.fo.serv.t, 0)} °C`, kind: 'fo' });
  m.tank(50, 330, 140, 130, { label: 'MDO SERVICE', level: (s) => s.fo.doServ.vol / FO.capDoServ, text: (s) => `${fmt(s.fo.doServ.vol, 1)} m³`, text2: (s) => `${fmt(s.fo.doServ.t, 0)} °C`, kind: 'do' });
  m.pipe([[190, 230], [330, 230], [330, 290]], 'fo', (s) => sup(s) && s.fo.sel < 0.99); m.pipe([[190, 420], [330, 420], [330, 330]], 'do', (s) => sup(s) && s.fo.sel > 0.01);
  m.valve(250, 230, 'qcServ', { label: 'Quick-closing', name: 'HFO service tank quick-closing valve' }); m.valve(250, 420, 'qcDo', { label: 'Quick-closing', name: 'MDO service tank quick-closing valve' });
  // change-over valve
  m.box(290, 290, 80, 40, '', { cls: 'dark' });
  m.dyn(330, 315, (s) => (s.fo.sel > 0.99 ? 'MDO' : s.fo.sel < 0.01 ? 'HFO' : Math.round(s.fo.sel * 100) + '% DO'), { anchor: 'middle', cls: 'mid' });
  const step = (d) => sim.set('fo.sel', Math.round(Math.min(1, Math.max(0, sim.s.fo.sel + d)) * 100) / 100, 'FO change-over valve position (MDO fraction)');
  m.button(236, 345, 46, 28, 'HFO', () => sim.set('fo.sel', 0, 'FO change-over valve to HFO'), { active: (s) => s.fo.sel < 0.01, color: 'amber' });
  m.button(286, 345, 40, 28, '◀ 5%', () => step(-0.05)); m.button(330, 345, 40, 28, '5% ▶', () => step(0.05));
  m.button(374, 345, 46, 28, 'MDO', () => sim.set('fo.sel', 1, 'FO change-over valve to MDO'), { active: (s) => s.fo.sel > 0.99, color: 'amber' });
  m.text(322, 282, '3-way change-over', { cls: 'devlabel', anchor: 'end' });
  m.pipe([[370, 310], [430, 310], [430, 260]], 'fo', sup); m.pipe([[430, 360], [430, 260]], 'fo', sup);
  m.pipe([[430, 260], [560, 260]], 'fo', (s) => s.m.fsp1.on); m.pipe([[430, 360], [560, 360]], 'fo', (s) => s.m.fsp2.on);
  m.pump(495, 260, 'fsp1', { label: 'Supply pump 1', ly: -24 }); m.pump(495, 360, 'fsp2', { label: 'Supply pump 2' });
  m.pipe([[560, 360], [560, 260]], 'fo', sup); m.pipe([[560, 310], [620, 310]], 'fo', sup); m.pipe([[680, 310], [800, 310]], 'fo', sup);
  m.box(620, 285, 60, 50, 'Filter', { labelY: 278 });
  m.val(600, 350, { label: 'Filter Δp', fn: (s) => s.fo.dpFilt, unit: 'bar', dec: 2, w: 90, alarm: 'FO-FILT' });
  m.button(600, 388, 100, 28, 'CLEAN FILTER', () => { sim.set('fo.filt', 0.04, null); sim.log('ACTION FO automatic filter cleaned', 'action'); });
  m.val(700, 245, { label: 'Supply press.', fn: (s) => s.fo.pSup, unit: 'bar', dec: 2, w: 90 });
  m.val(700, 190, { label: 'Flow meter', fn: (s) => s.fo.flowME, unit: 'kg/h', dec: 0, w: 100 });
  // mixing tank & circulation
  m.box(800, 240, 70, 140, '', { cls: 'dark', rx: 30 }); m.text(844, 232, 'Mixing tank', { cls: 'devlabel' });
  m.dyn(835, 300, (s) => `${fmt(s.fo.loop.x * 100, 0)}%`, { anchor: 'middle', cls: 'mid' }); m.text(835, 318, 'MDO', { anchor: 'middle', cls: 'note' });
  m.pipe([[835, 380], [835, 480], [920, 480]], 'fo', circ); m.pipe([[920, 440], [920, 520]], 'fo', circ);
  m.pipe([[920, 440], [1050, 440]], 'fo', (s) => s.m.fcp1.on); m.pipe([[920, 520], [1050, 520]], 'fo', (s) => s.m.fcp2.on);
  m.pump(985, 440, 'fcp1', { label: 'Circulating pump 1', ly: -24 }); m.pump(985, 520, 'fcp2', { label: 'Circulating pump 2' });
  m.pipe([[1050, 440], [1050, 520]], 'fo', circ); m.pipe([[1050, 480], [1120, 480]], 'fo', circ);
  m.hx(1120, 450, 130, 60, 'FO HEATERS');
  m.pipe([[1185, 340], [1185, 450]], 'stm', (s) => s.v.stmFoH && s.stm.pHdr > 1 && s.ctl.visc.out > 0.02, { thin: true });
  m.valve(1185, 365, 'stmFoH', { rot: 90, label: 'Steam stop', lx: -46, ly: 4, name: 'FO heater steam stop valve' });
  m.cvalve(1185, 415, 'visc', { rot: 90, tx: 50, ty: 4 });
  m.pipe([[1250, 480], [1330, 480], [1330, 200], [1400, 200]], 'fo', circ);
  m.box(1295, 380, 70, 44, 'VISC', { cls: 'dark', labelY: 407 });
  m.val(1375, 345, { label: 'VISCOSITY', fn: (s) => s.fo.viscMeas, unit: 'cSt', w: 100, alarm: ['ME-FO-VH', 'ME-FO-VL'] });
  m.val(1375, 385, { label: 'Set-point', fn: (s) => s.ctl.visc.sp, unit: 'cSt', w: 100, set: () => ui.ctlPopup('visc') });
  m.val(1375, 440, { label: 'Heater duty', fn: (s) => s.fo.heatQ / 1000, unit: 'kW', w: 100 });
  // engine
  m.box(1400, 120, 170, 196, 'MAIN ENGINE');
  m.val(1415, 160, { label: 'Inlet pressure', fn: (s) => s.fo.eng.p, unit: 'bar', w: 100, alarm: 'ME-FO-PL' });
  m.val(1415, 215, { label: 'Inlet temp', fn: (s) => s.fo.eng.temp, unit: '°C', w: 100, alarm: 'ME-FO-DT' });
  m.val(1415, 270, { label: 'Temp gradient', fn: (s) => s.fo.dTdt, unit: '°C/min', dec: 2, w: 120, alarm: 'ME-FO-DT' });
  m.pipe([[1485, 120], [1485, 90], [835, 90], [835, 240]], 'fo', circ, { thin: true }); m.text(1100, 82, 'return to mixing tank', { cls: 'note' });
  // generators and boiler branch
  m.box(900, 600, 670, 260, 'OTHER CONSUMERS');
  m.text(920, 650, 'Diesel generators fuel:', { cls: 'mid' });
  m.button(1110, 630, 150, 32, 'MDO (gravity)', () => sim.set('fo.dgSel', 0, 'Generator fuel selector MDO'), { active: (s) => s.fo.dgSel === 0, color: 'green' });
  m.button(1270, 630, 150, 32, 'HFO (circ. loop)', () => sim.set('fo.dgSel', 1, 'Generator fuel selector HFO'), { active: (s) => s.fo.dgSel === 1, color: 'green' });
  m.lamp(1450, 646, { label: 'Fuel OK', fn: (s) => s.fo.dgOk });
  m.val(1110, 690, { label: 'DG consumption', fn: (s) => s.el.dgFuel * 3600, unit: 'kg/h', dec: 0, w: 110 });
  m.text(920, 770, 'Boiler burner fuel:', { cls: 'mid' });
  m.button(1110, 750, 150, 32, 'MDO', () => sim.set('fo.blrSel', 0, 'Boiler fuel selector MDO'), { active: (s) => s.fo.blrSel === 0, color: 'green' });
  m.button(1270, 750, 150, 32, 'HFO', () => sim.set('fo.blrSel', 1, 'Boiler fuel selector HFO'), { active: (s) => s.fo.blrSel === 1, color: 'green' });
  m.val(1110, 810, { label: 'Boiler consumption', fn: (s) => s.stm.mFuel * 3600, unit: 'kg/h', dec: 0, w: 110 });
  // info
  m.box(50, 520, 800, 340, 'FUEL CONDITION');
  m.valve(118, 580, 'stmTrace', { label: 'Trace heating steam' });
  m.val(200, 568, { label: 'Fuel in loop', fn: (s) => (s.fo.loop.x > 0.95 ? 'MDO' : s.fo.loop.x < 0.05 ? 'HFO' : 'BLEND'), w: 90 });
  m.val(310, 568, { label: 'Loop temperature', fn: (s) => s.fo.loop.t, unit: '°C', w: 100 });
  m.val(430, 568, { label: 'True viscosity', fn: (s) => Math.min(s.fo.eng.visc, 9999), unit: 'cSt', w: 110 });
  m.val(560, 568, { label: 'Water content', fn: (s) => s.fo.eng.water * 100, unit: '%', dec: 2, w: 100, alarm: 'FO-WATER' });
  m.val(680, 568, { label: 'LHV', fn: (s) => s.fo.eng.lhv / 1e6, unit: 'MJ/kg', w: 110 });
  m.text(75, 640, 'Viscosity – temperature (Walther / ASTM D341):', { cls: 'note' });
  const gx = 90, gy = 660, gw = 720, gh = 170, X = (t) => gx + ((t - 20) / 140) * gw, Y = (v) => gy + gh - (Math.log10(Math.min(Math.max(v, 1), 5000)) / Math.log10(5000)) * gh;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (const v of [2, 13, 100, 1000]) { m.el('line', { x1: gx, x2: gx + gw, y1: Y(v), y2: Y(v), stroke: v === 13 ? '#2fd67b' : '#1f2b37' }); m.text(gx - 5, Y(v) + 4, v, { cls: 'gnum', anchor: 'end' }); }
  for (let t = 20; t <= 160; t += 20) m.text(X(t), gy + gh + 14, t + '°', { cls: 'gnum', anchor: 'middle' });
  const curve = (x) => { let d = ''; for (let t = 20; t <= 160; t += 4) d += (t === 20 ? 'M' : 'L') + X(t) + ' ' + Y(fuelVisc(t, x)); return d; };
  m.el('path', { d: curve(0), class: 'pipe thin p-fo' }); m.el('path', { d: curve(1), class: 'pipe thin p-do' });
  const blend = m.el('path', { d: '', class: 'pipe thin p-air', 'stroke-dasharray': '4 3' }), dot = m.el('circle', { r: 6, fill: '#fff' });
  m.on((s) => { blend.setAttribute('d', curve(s.fo.loop.x)); dot.setAttribute('cx', X(Math.min(Math.max(s.fo.loop.t, 20), 160))); dot.setAttribute('cy', Y(s.fo.eng.visc)); });
  m.text(gx + gw - 8, gy + 16, 'brown: HFO 380 · orange: MDO · dashed: fuel in loop · green line: 13 cSt', { cls: 'note', anchor: 'end' });
  return m;
}

// ============================================================ fuel transfer & purification
export function transfer(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Fuel Oil Transfer & Purification', 'Bunker → settling → purifiers → service · tank heating by steam coils');
  const tk = (x, y, w, h, label, o, cap, kind = 'fo') => m.tank(x, y, w, h, { label, level: (s) => o(s).vol / cap, text: (s) => `${fmt(o(s).vol, 1)} m³`, text2: o(sim.s).t !== undefined ? (s) => `${fmt(o(s).t, 0)} °C` : undefined, kind });
  tk(50, 120, 150, 190, 'HFO BUNKER (P)', (s) => s.fo.bunkP, FO.capBunk); tk(50, 360, 150, 190, 'HFO BUNKER (S)', (s) => s.fo.bunkS, FO.capBunk);
  const tr = (s) => s.m.ftp.on;
  m.pipe([[200, 260], [300, 260], [300, 330]], 'fo', (s) => tr(s) && s.v.foBunkP); m.pipe([[200, 500], [300, 500], [300, 330]], 'fo', (s) => tr(s) && s.v.foBunkS);
  m.valve(250, 260, 'foBunkP', { label: 'Suction P', name: 'HFO bunker tank (P) suction' }); m.valve(250, 500, 'foBunkS', { label: 'Suction S', name: 'HFO bunker tank (S) suction' });
  m.pipe([[300, 330], [470, 330], [470, 200], [520, 200]], 'fo', tr);
  m.pump(385, 330, 'ftp', { label: 'HFO transfer pump' });
  m.button(335, 380, 100, 28, 'AUTO FILL', () => sim.set('fo.ftpAuto', sim.s.fo.ftpAuto ? 0 : 1, 'HFO transfer pump automatic'), { active: (s) => s.fo.ftpAuto, color: 'green' });
  tk(520, 120, 170, 210, 'HFO SETTLING', (s) => s.fo.sett, FO.capSett);
  m.val(530, 345, { label: 'Water', fn: (s) => s.fo.sett.water * 100, unit: '%', dec: 2, w: 80 });
  m.valve(650, 362, 'foSettDrain', { label: 'Drain', ly: 24, name: 'Settling tank water drain' });
  m.pipe([[690, 290], [760, 290]], 'fo', (s) => s.fo.pur.some((p) => p.ok)); m.valve(725, 290, 'qcSett', { label: 'Quick-closing', ly: -18, name: 'Settling tank quick-closing valve' });
  m.pipe([[760, 200], [760, 400]], 'fo', (s) => s.fo.pur.some((p) => p.ok));
  for (let i = 0; i < 2; i++) {
    const y = 200 + i * 200, p = (s) => s.fo.pur[i];
    m.pipe([[760, y], [900, y]], 'fo', (s) => p(s).ok); m.pipe([[960, y], [1060, y]], 'fo', (s) => p(s).ok === 1);
    m.valve(810, y, `hpur${i + 1}Feed`, { label: 'Feed', name: `No.${i + 1} HFO purifier feed valve` });
    m.pump(930, y, `hpur${i + 1}`, { sym: 'M', r: 26, label: `HFO PURIFIER ${i + 1}`, ly: 44 });
    m.val(880, y - 78, { label: 'Feed temp', fn: (s) => p(s).tFeed, unit: '°C', w: 86 });
    m.val(975, y - 78, { label: 'Flow', fn: (s) => p(s).flow, unit: 'm³/h', w: 90 });
    m.lamp(985, y + 30, { label: 'ALARM', fn: (s) => p(s).ok === 2, color: 'red', r: 6 });
  }
  m.pipe([[1060, 200], [1060, 400]], 'fo', (s) => s.fo.pur.some((p) => p.ok === 1)); m.pipe([[1060, 290], [1140, 290]], 'fo', (s) => s.fo.pur.some((p) => p.ok === 1));
  m.val(870, 510, { label: 'Throughput setting, each purifier', fn: (s) => s.fo.purSet, unit: 'm³/h', dec: 1, w: 120, set: () => ui.numPopup('Purifier throughput (feed pump setting)', 'fo.purSet', { min: 0.6, max: 2.3, step: 0.1, unit: 'm³/h' }) });
  m.text(870, 562, 'A lower throughput cleans better (water, cat fines).', { cls: 'note' });
  m.button(1065, 498, 245, 34, 'OPEN THE PAGE FUEL SEPARATORS', () => ui.go('separator'), {});
  m.valve(826, 300, 'stmPur', { label: 'Heaters steam', name: 'Purifier feed heaters steam valve' });
  tk(1140, 120, 170, 210, 'HFO SERVICE', (s) => s.fo.serv, FO.capServ);
  m.val(1150, 345, { label: 'Water', fn: (s) => s.fo.serv.water * 100, unit: '%', dec: 2, w: 80 });
  m.valve(1270, 362, 'foServDrain', { label: 'Drain', ly: 24, name: 'Service tank water drain' });
  m.pipe([[1225, 120], [1225, 95], [605, 95], [605, 120]], 'fo', (s) => s.fo.serv.vol > 0.98 * FO.capServ, { thin: true }); m.text(900, 88, 'overflow service → settling', { cls: 'note', anchor: 'middle' });
  m.pipe([[1310, 290], [1400, 290]], 'fo', (s) => s.fo.mCons > 0.01 && s.fo.sel < 0.5); m.arrow(1408, 290, 0, 'fo'); m.text(1420, 294, 'to FO service system', { cls: 'note' });
  // heating
  m.box(520, 600, 790, 120, 'TANK HEATING (steam coils, thermostatic)');
  const heat = [['Bunker tanks', 'stmBunk', 'fo.spBunk', 30, 60], ['Settling tank', 'stmSett', 'fo.spSett', 50, 85], ['Service tank', 'stmServ', 'fo.spServ', 70, 98]];
  heat.forEach(([l, v, sp, mn, mx], i) => {
    const x = 585 + i * 260;
    m.valve(x, 665, v, { label: l + ' steam', name: l + ' heating steam valve' });
    m.val(x + 50, 652, { label: 'Set-point', fn: (s) => sim.get(sp), unit: '°C', dec: 0, w: 90, set: () => ui.numPopup(l + ' temperature set-point', sp, { min: mn, max: mx, unit: '°C' }) });
  });
  // MDO
  m.box(50, 600, 440, 260, 'MARINE DIESEL OIL');
  m.tank(70, 640, 130, 150, { label: 'MDO STORAGE', level: (s) => s.fo.doStor.vol / FO.capDoStor, text: (s) => fmt(s.fo.doStor.vol, 1) + ' m³', kind: 'do' });
  m.tank(340, 640, 130, 150, { label: 'MDO SERVICE', level: (s) => s.fo.doServ.vol / FO.capDoServ, text: (s) => fmt(s.fo.doServ.vol, 1) + ' m³', kind: 'do' });
  m.pipe([[200, 680], [340, 680]], 'do', (s) => s.m.dpur.on); m.pipe([[200, 750], [340, 750]], 'do', (s) => s.m.dtp.on);
  m.pump(270, 680, 'dpur', { sym: 'M', label: 'MDO purifier', ly: -24 }); m.pump(270, 750, 'dtp', { label: 'MDO transfer pump' });
  m.valve(405, 825, 'qcDo', { label: 'Quick-closing outlet', name: 'MDO service tank quick-closing valve' });
  // overflow / sludge
  m.box(1340, 380, 230, 480, 'DRAINS');
  m.tank(1365, 420, 180, 110, { label: 'FO OVERFLOW TK', level: (s) => s.fo.ovf / FO.capOvf, text: (s) => fmt(s.fo.ovf, 1) + ' m³', kind: 'fo' });
  m.tank(1365, 570, 180, 110, { label: 'SLUDGE TANK', level: (s) => s.fo.sludge / FO.capSludge, text: (s) => fmt(s.fo.sludge, 2) + ' m³', kind: 'blg' });
  m.pump(1400, 740, 'slp', { label: 'Sludge pump' }); m.valve(1500, 740, 'slShore', { label: 'Shore conn.', name: 'Sludge discharge to shore connection' });
  m.text(1365, 810, 'Sludge may only be landed', { cls: 'note' }); m.text(1365, 826, 'ashore (in port).', { cls: 'note' });
  m.val(540, 760, { label: 'Bunker (P) visc.', fn: (s) => Math.min(fuelVisc(s.fo.bunkP.t, 0), 99999), unit: 'cSt', dec: 0, w: 110 });
  m.val(670, 760, { label: 'Settling visc.', fn: (s) => Math.min(fuelVisc(s.fo.sett.t, 0), 99999), unit: 'cSt', dec: 0, w: 110 });
  m.val(800, 760, { label: 'Total HFO on board', fn: (s) => s.fo.bunkP.vol + s.fo.bunkS.vol + s.fo.sett.vol + s.fo.serv.vol, unit: 'm³', dec: 0, w: 120 });
  m.val(940, 760, { label: 'Steam for fuel heating', fn: (s) => ((s.stm.dem.bunk || 0) + (s.stm.dem.sett || 0) + (s.stm.dem.serv || 0) + (s.stm.dem.pur || 0)) / 1000, unit: 'kW', dec: 0, w: 130 });
  m.text(540, 830, 'HFO below about 40 °C is too viscous to pump: heat the bunker tank before transferring. Purifiers need sealing water (hydrophore) and ~98 °C feed.', { cls: 'note' });
  return m;
}
