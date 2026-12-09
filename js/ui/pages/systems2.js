// System mimics: compressed air, steam plant, bilge & OWS, steering gear, fire & refrigeration.
import { Mimic } from '../svg.js';
import { fmt, clamp } from '../../core/util.js';
import { tSat } from '../../core/props.js';
import { WASTE } from '../../models/aux.js';

const tog = (m, x, y, w, h, label, path, o = {}) =>
  m.button(x, y, w, h, label, () => m.sim.set(path, m.sim.get(path) ? 0 : 1, o.name || label.replace('\n', ' ')), { active: (s) => m.sim.get(path), color: o.color || 'green' });

// ============================================================ compressed air
export function air(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Compressed Air System', 'Starting air 30 bar · control air 7 bar · emergency air');
  const c1 = (s) => s.m.mac1.on, c2 = (s) => s.m.mac2.on, any = (s) => c1(s) || c2(s);
  m.pump(150, 200, 'mac1', { sym: 'M', symText: 'C', r: 26, label: 'MAIN AIR COMPRESSOR 1', ly: 44 });
  m.pump(150, 360, 'mac2', { sym: 'M', symText: 'C', r: 26, label: 'MAIN AIR COMPRESSOR 2', ly: 44 });
  tog(m, 60, 250, 70, 28, 'AUTO', 'air.auto1', { name: 'No.1 air compressor AUTO' }); tog(m, 60, 410, 70, 28, 'AUTO', 'air.auto2', { name: 'No.2 air compressor AUTO' });
  m.button(140, 250, 80, 28, 'LEAD', () => sim.set('air.lead', 1, 'Lead compressor'), { active: (s) => s.air.lead === 1 });
  m.button(140, 410, 80, 28, 'LEAD', () => sim.set('air.lead', 2, 'Lead compressor'), { active: (s) => s.air.lead === 2 });
  m.pipe([[176, 200], [300, 200]], 'air', c1); m.pipe([[176, 360], [300, 360]], 'air', c2); m.pipe([[300, 200], [300, 360]], 'air', any);
  m.pipe([[300, 200], [480, 200]], 'air', (s) => any(s) && s.v.airRec1In); m.pipe([[300, 360], [480, 360]], 'air', (s) => any(s) && s.v.airRec2In);
  m.valve(400, 200, 'airRec1In', { label: 'Filling', name: 'No.1 air receiver filling valve' }); m.valve(400, 360, 'airRec2In', { label: 'Filling', name: 'No.2 air receiver filling valve' });
  m.tank(480, 140, 220, 120, { label: 'STARTING AIR RECEIVER 1', level: (s) => s.air.p1 / 32, text: (s) => fmt(s.air.p1, 1) + ' bar', kind: 'air' });
  m.tank(480, 300, 220, 120, { label: 'STARTING AIR RECEIVER 2', level: (s) => s.air.p2 / 32, text: (s) => fmt(s.air.p2, 1) + ' bar', kind: 'air' });
  const main = (s) => s.air.pMain > 1;
  // drains of the receivers
  const DR = ['', 'WATER is coming', 'air only'];
  for (const [k, y] of [[1, 250], [2, 410]]) {
    m.pipe([[700, y], [746, y]], 'sw', (s) => s.air.drn[k - 1] > 0, { thin: true });
    m.valve(760, y, `airRec${k}Drn`, { label: 'Drain', ly: 24, name: `No.${k} air receiver drain valve` });
    m.dyn(760, y + 40, (s) => DR[s.air.drn[k - 1]], { cls: 'note', anchor: 'middle' });
  }
  m.button(60, 120, 330, 30, 'OPEN THE PAGE STARTING AIR COMPRESSORS', () => ui.go('compressor'));
  m.pipe([[700, 200], [860, 200]], 'air', (s) => s.v.airRec1Out && s.me.airFlow > 0); m.pipe([[700, 360], [860, 360]], 'air', (s) => s.v.airRec2Out && s.me.airFlow > 0);
  m.valve(780, 200, 'airRec1Out', { label: 'Outlet', name: 'No.1 air receiver outlet valve' }); m.valve(780, 360, 'airRec2Out', { label: 'Outlet', name: 'No.2 air receiver outlet valve' });
  m.pipe([[860, 140], [860, 620]], 'air', null);
  m.val(880, 250, { label: 'STARTING AIR MAIN', fn: (s) => s.air.pMain, unit: 'bar', w: 110, alarm: 'AIR-ST-L' });
  m.lamp(900, 310, { label: 'Safety valve lifting', fn: (s) => s.air.sv, color: 'red' });
  // consumers
  m.pipe([[860, 140], [1200, 140]], 'air', (s) => s.me.airFlow > 0); m.valve(1010, 140, 'meStartV', { label: 'Main starting valve', name: 'ME main starting air valve' });
  m.box(1200, 100, 360, 90, 'MAIN ENGINE STARTING AIR');
  m.val(1220, 140, { label: 'At engine', fn: (s) => s.air.pMe, unit: 'bar', w: 100 }); m.val(1335, 140, { label: 'Air flow', fn: (s) => s.me.airFlow, unit: 'kg/s', w: 95 });
  m.lamp(1460, 150, { label: 'START AIR', fn: (s) => s.me.startAir, color: 'amber' });
  m.pipe([[860, 440], [1200, 440]], 'air', null); m.valve(1010, 440, 'airDg', { label: 'To generators', name: 'Starting air to diesel generators' });
  m.box(1200, 400, 360, 90, 'DIESEL GENERATORS STARTING AIR');
  m.val(1220, 440, { label: 'Pressure', fn: (s) => s.air.pDg, unit: 'bar', w: 100 });
  m.pipe([[860, 620], [1200, 620]], 'air', null); m.valve(1010, 620, 'airCtl', { label: 'Reducing station 30 / 7 bar', name: 'Control air reducing station inlet' });
  m.box(1200, 580, 360, 190, 'CONTROL AIR');
  m.val(1220, 620, { label: 'Control air', fn: (s) => s.air.pCtl, unit: 'bar', dec: 2, w: 100, alarm: 'AIR-CTL-L' });
  m.valve(1400, 640, 'meCtlAir', { label: 'To ME manoeuvring system', name: 'Control air to manoeuvring system' });
  m.val(1220, 700, { label: 'Dew point after drier', fn: (s) => s.air.dew, unit: '°C', w: 120, alarm: 'AIR-CTL-DEW' });
  m.text(1220, 756, 'Pneumatic valves, governor, safety system', { cls: 'note' });
  // emergency
  m.box(60, 520, 720, 220, 'EMERGENCY AIR (for dead-ship start)');
  m.pump(150, 630, 'eac', { sym: 'M', symText: 'C', r: 22, label: 'Emergency compressor (ESB)', ly: 40 });
  m.pipe([[172, 630], [320, 630]], 'air', (s) => s.m.eac.on);
  m.tank(320, 575, 180, 110, { label: 'EMERGENCY RECEIVER', level: (s) => s.air.pEm / 32, text: (s) => fmt(s.air.pEm, 1) + ' bar', kind: 'air' });
  m.pipe([[500, 630], [1100, 630], [1100, 440]], 'air', null, { thin: true }); m.valve(620, 630, 'airEmOut', { label: 'To generators start line', name: 'Emergency receiver to generator start line' });
  m.text(60, 800, 'Compressors need LT cooling water: without it they trip on high temperature. In AUTO the lead compressor cuts in at 25 bar, the lag at 22 bar; both stop at 30 bar.', { cls: 'note' });
  m.text(60, 822, 'Each main engine start uses roughly 1 bar from one receiver. A generator start needs at least 9 bar on its starting line.', { cls: 'note' });
  return m;
}

// ============================================================ steam
export function steam(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Steam Plant', 'Oil-fired auxiliary boiler · exhaust gas economiser · feed water and condensate');
  // boiler
  m.box(520, 150, 260, 420, '', { rx: 30 }); m.text(650, 178, 'AUXILIARY BOILER', { cls: 'eqlabel', anchor: 'middle' });
  const wl = m.el('rect', { x: 524, y: 400, width: 252, height: 166, class: 'tfill f-fw' });
  m.on((s) => { const h = clamp(s.stm.level / 100, 0, 1) * 330 + 30; wl.setAttribute('y', 566 - h); wl.setAttribute('height', h); });
  const flame = m.el('path', { d: 'M620 560 Q600 520 630 490 Q640 520 650 480 Q680 520 665 560 Z', fill: '#ff8a2a' });
  m.on((s) => { const b = s.stm.brn; flame.style.display = b.state === 'fire' || b.state === 'ign' ? '' : 'none'; flame.setAttribute('opacity', 0.4 + 0.6 * b.load); });
  m.val(550, 200, { label: 'STEAM PRESSURE', fn: (s) => s.stm.p, unit: 'bar', dec: 2, w: 110, alarm: ['BLR-PL', 'BLR-PH'] });
  m.val(670, 200, { label: 'Sat. temp', fn: (s) => s.stm.t, unit: '°C', w: 90 });
  m.val(550, 260, { label: 'DRUM LEVEL', fn: (s) => s.stm.level, unit: '%', w: 110, alarm: ['BLR-LL', 'BLR-LLL', 'BLR-LH'] });
  m.val(670, 260, { label: 'Level SP', fn: (s) => s.ctl.blrLvl.sp, unit: '%', dec: 0, w: 90, set: () => ui.ctlPopup('blrLvl') });
  m.bar(790, 240, 14, 330, { min: 0, max: 100, fn: (s) => s.stm.level, mark: 50 });
  // burner
  m.box(520, 600, 420, 270, 'BURNER MANAGEMENT');
  tog(m, 540, 635, 90, 36, 'BURNER ON', 'stm.brn.sw', { name: 'Boiler burner switch' });
  tog(m, 640, 635, 90, 36, 'AUTO', 'stm.brn.auto', { name: 'Boiler burner automatic mode' });
  m.button(740, 635, 90, 36, 'RESET', () => sim.burnerReset());
  m.pump(880, 653, 'bfd', { sym: 'fan', label: 'FD fan', r: 15 });
  m.pump(880, 730, 'bfp', { label: 'FO pump', r: 15 });
  m.dyn(540, 700, (s) => 'State: ' + { off: 'STOPPED / STAND-BY', purge: 'PRE-PURGE', ign: 'IGNITION', fire: 'FIRING', post: 'POST-PURGE', lockout: 'LOCK-OUT' }[s.stm.brn.state], { cls: 'mid' });
  m.dyn(540, 722, (s) => (s.stm.brn.trip ? 'Trip: ' + s.stm.brn.trip : ''), { cls: 'state-bad' });
  m.val(540, 760, { label: 'Firing rate', fn: (s) => s.stm.brn.load * 100, unit: '%', dec: 0, w: 90 });
  m.val(640, 760, { label: 'Fuel', fn: (s) => s.stm.mFuel * 3600, unit: 'kg/h', dec: 0, w: 90 });
  m.val(740, 760, { label: 'Pressure SP', fn: (s) => s.ctl.blrP.sp, unit: 'bar', w: 90, set: () => ui.ctlPopup('blrP') });
  m.text(540, 815, 'Manual firing rate:', { cls: 'note' });
  [0.3, 0.5, 0.75, 1].forEach((v, i) => m.button(650 + i * 60, 798, 54, 28, v * 100 + '%', () => sim.set('stm.brn.manLoad', v, 'Boiler manual firing rate'), { active: (s) => !s.stm.brn.auto && Math.abs(s.stm.brn.manLoad - v) < 0.01 }));
  m.dyn(540, 852, (s) => `Fuel: ${s.fo.blrSel ? 'HFO' : 'MDO'} (select on the Fuel service page) · cut-in 6.0 bar / cut-out 7.5 bar`, { cls: 'note' });
  m.button(838, 762, 96, 28, 'COMBUSTION', () => ui.go('boiler'));
  // steam out
  const st = (s) => s.stm.pHdr > 0.5;
  m.pipe([[650, 150], [650, 100], [1000, 100]], 'stm', (s) => s.stm.steam > 20);
  m.valve(580, 125, 'stmVent', { label: 'Drum vent', ly: -18, name: 'Boiler drum air vent' }); m.pipe([[620, 150], [620, 125], [540, 125]], 'stm', (s) => s.v.stmVent && s.stm.p > 0.05, { thin: true });
  m.valve(860, 100, 'stmMain', { label: 'Main steam stop valve', ly: -18 });
  m.pipe([[1000, 100], [1560, 100]], 'stm', st);
  m.val(1010, 115, { label: '', fn: (s) => s.stm.pHdr, unit: 'bar', dec: 2, w: 90 });
  m.val(900, 160, { label: 'Steam flow', fn: (s) => s.stm.steam, unit: 'kg/h', dec: 0, w: 110 });
  m.lamp(920, 225, { label: 'Safety valve', fn: (s) => s.stm.sv, color: 'red' }); m.lamp(920, 255, { label: 'Dump valve open', fn: (s) => s.stm.dump > 0.01, color: 'amber' });
  // blow-down
  m.pipe([[808, 430], [1010, 430], [1010, 460]], 'cond', (s) => s.stm.bd > 0.001, { thin: true });
  m.valve(870, 430, 'blrBlow', { label: 'Blow-down valve', ly: -18, name: 'Boiler blow-down valve' });
  m.val(830, 470, { label: 'Blow-down flow', fn: (s) => (s.stm.bd || 0) * 3600, unit: 'kg/h', dec: 0, w: 100 });
  m.text(1010, 476, 'to the blow-down tank', { cls: 'note', anchor: 'middle' });
  // consumers
  const cons = [['FO heaters', 'foh'], ['Service tank', 'serv'], ['Settling tank', 'sett'], ['Bunker tanks', 'bunk'], ['Purifier heaters', 'pur'], ['LO purifier', 'lopur'], ['JCW preheater', 'pre'], ['Trace heating', 'trace']];
  m.box(1110, 150, 460, 300, 'STEAM CONSUMERS (kW)');
  cons.forEach(([l, k], i) => m.val(1130 + (i % 4) * 110, 200 + Math.floor(i / 4) * 60, { label: l, fn: (s) => (s.stm.dem[k] || 0) / 1000, dec: 0, w: 96 }));
  m.val(1130, 330, { label: 'Accommodation', fn: (s) => (s.stm.pHdr > 1 ? 45 * s.env.accHeat : 0), dec: 0, w: 96 });
  m.val(1240, 330, { label: 'Total demand', fn: (s) => s.stm.demand, unit: 'kg/h', dec: 0, w: 120 });
  m.text(1130, 400, 'Steam valves for each consumer are on the system pages', { cls: 'note' }); m.text(1130, 418, '(fuel transfer, fuel service, lubricating oil, jacket water).', { cls: 'note' });
  // EGE
  m.box(200, 150, 220, 260, 'EXHAUST GAS ECONOMISER');
  m.pipe([[310, 470], [310, 410]], 'gas', (s) => s.me.mGas > 1); m.pipe([[310, 150], [310, 100]], 'gas', (s) => s.me.mGas > 1); m.text(310, 490, 'from turbocharger', { cls: 'note', anchor: 'middle' });
  m.val(215, 200, { label: 'Gas in', fn: (s) => s.me.tTcOut, unit: '°C', dec: 0, w: 90 }); m.val(315, 200, { label: 'Gas out', fn: (s) => s.stm.tEgeOut, unit: '°C', dec: 0, w: 90, alarm: 'EGE-TH' });
  m.val(215, 260, { label: 'Heat recovered', fn: (s) => s.stm.egeQ / 1000, unit: 'kW', dec: 0, w: 90 }); m.val(315, 260, { label: 'Soot', fn: (s) => s.stm.egeSoot * 100, unit: '%', dec: 0, w: 90 });
  m.button(250, 320, 120, 34, 'SOOT BLOW', () => sim.set('stm.sootBlow', 60, 'EGE soot blowing started'), { active: (s) => s.stm.sootBlow > 0, color: 'amber' });
  const circ = (s) => s.m.egc1.on || s.m.egc2.on;
  m.pipe([[520, 520], [470, 520], [470, 380], [420, 380]], 'cond', circ, { thin: true }); m.pipe([[420, 230], [470, 230], [470, 300], [520, 300]], 'stm', circ, { thin: true });
  m.pump(470, 440, 'egc1', { label: 'EGE circ. 1', lx: -52, ly: 4, r: 14, rot: -90 }); m.pump(470, 500, 'egc2', { label: 'EGE circ. 2', lx: -52, ly: 4, r: 14, rot: -90 });
  // feed water
  m.box(40, 575, 440, 295, 'FEED WATER & CONDENSATE');
  m.tank(60, 610, 150, 130, { label: 'HOTWELL', level: (s) => s.stm.hw.level, text: (s) => `${fmt(s.stm.hw.level * 100, 0)} % · ${fmt(s.stm.hw.t, 0)} °C`, kind: 'fw' });
  m.pipe([[210, 700], [290, 700]], 'cond', (s) => s.stm.feed > 5); m.pipe([[290, 660], [290, 740]], 'cond', (s) => s.stm.feed > 5);
  m.pipe([[290, 660], [400, 660]], 'cond', (s) => s.m.bfw1.on && s.stm.feed > 5); m.pipe([[290, 740], [400, 740]], 'cond', (s) => s.m.bfw2.on && s.stm.feed > 5);
  m.pump(345, 660, 'bfw1', { label: 'Feed pump 1', ly: -22, r: 15 }); m.pump(345, 740, 'bfw2', { label: 'Feed pump 2', r: 15 });
  m.pipe([[400, 660], [400, 740]], 'cond', (s) => s.stm.feed > 5); m.pipe([[400, 700], [500, 700], [500, 540], [520, 540]], 'cond', (s) => s.stm.feed > 5);
  m.cvalve(450, 700, 'blrLvl', { ty: 30 });
  m.val(240, 790, { label: 'Feed flow', fn: (s) => s.stm.feed, unit: 'kg/h', dec: 0, w: 100 });
  m.valve(100, 790, 'hwMake', { label: 'Make-up from FW', name: 'Hotwell make-up valve' });
  m.valve(185, 790, 'hwDrain', { label: 'Drain', name: 'Hotwell drain valve' });
  m.val(350, 790, { label: 'Oil in condensate', fn: (s) => s.stm.oilCont, unit: 'ppm', w: 110, alarm: 'BLR-OIL' });
  m.val(240, 842, { label: 'Condensate salinity', fn: (s) => s.chem.hw.cl, unit: 'ppm', dec: 0, w: 100, alarm: 'BLR-SAL' });
  m.text(60, 600, 'condensate returns', { cls: 'note' });
  m.text(980, 500, 'Raising steam from cold: check level → feed pump → burner AUTO + ON → close the vent at about 1 bar →', { cls: 'note' });
  m.text(980, 518, 'open the main stop valve slowly above 4 bar → open consumers one at a time. At sea the economiser carries the', { cls: 'note' });
  m.text(980, 536, 'load and the burner stays in stand-by; surplus steam goes to the dump condenser.', { cls: 'note' });
  return m;
}

// ============================================================ bilge & OWS
export function bilge(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Bilge System & Oily Water Separator', 'MARPOL Annex I: discharge only through the 15 ppm separator, en route, outside special areas');
  const wells = [['BILGE WELL FWD', 'wFwd', 'blgFwd', 'BLG-FWD', 120], ['BILGE WELL AFT (P)', 'wAftP', 'blgAftP', 'BLG-AFTP', 330], ['BILGE WELL AFT (S)', 'wAftS', 'blgAftS', 'BLG-AFTS', 540]];
  wells.forEach(([l, k, v, al, y]) => {
    m.tank(60, y, 170, 130, { label: l, level: (s) => s.blg[k] / 2.5, text: (s) => fmt(s.blg[k], 2) + ' m³', kind: 'blg' });
    m.pipe([[230, y + 90], [400, y + 90]], 'blg', (s) => s.m.blgp.on && s.v[v] && s.blg[k] > 0.05); m.valve(310, y + 90, v, { label: 'Suction', name: l + ' suction valve' });
    m.val(250, y + 20, { label: 'Level alarm', fn: (s) => (s.al.st[al] && s.al.st[al].a ? 'HIGH' : 'normal'), w: 80, alarm: al });
  });
  m.pipe([[400, 210], [400, 630]], 'blg', (s) => s.m.blgp.on); m.pipe([[400, 420], [560, 420]], 'blg', (s) => s.m.blgp.on);
  m.pump(480, 420, 'blgp', { label: 'Bilge pump' });
  m.tank(560, 340, 220, 160, { label: 'BILGE HOLDING TANK', level: (s) => s.blg.hold / 25, text: (s) => fmt(s.blg.hold, 1) + ' m³', kind: 'blg' });
  const ows = (s) => s.m.owsp.on && s.blg.hold > 0.3;
  m.pipe([[780, 420], [960, 420]], 'blg', ows); m.pump(860, 420, 'owsp', { label: 'OWS pump' });
  m.box(960, 340, 200, 160, 'OILY WATER SEPARATOR'); m.text(1060, 390, '15 ppm', { cls: 'mid', anchor: 'middle' });
  m.val(990, 420, { label: 'Oil content', fn: (s) => s.blg.ppm, unit: 'ppm', w: 110, alarm: 'OWS-15' });
  m.pipe([[1160, 420], [1300, 420]], 'blg', ows);
  m.box(1300, 395, 70, 50, '3-WAY', { cls: 'dark', labelY: 425 });
  m.pipe([[1370, 420], [1520, 420]], 'sw', (s) => ows(s) && s.v.owsOvb && s.blg.ppm < 15); m.valve(1440, 420, 'owsOvb', { label: 'Overboard', name: 'OWS overboard discharge valve' });
  m.arrow(1528, 420, 0, 'sw'); m.text(1500, 395, 'OVERBOARD', { cls: 'note' });
  m.pipe([[1335, 395], [1335, 290], [670, 290], [670, 340]], 'blg', (s) => ows(s) && (!s.v.owsOvb || s.blg.ppm >= 15), { thin: true }); m.text(1000, 282, 'recirculation above 15 ppm', { cls: 'note', anchor: 'middle' });
  m.pipe([[1060, 500], [1060, 600]], 'fo', ows, { thin: true });
  m.tank(970, 600, 180, 110, { label: 'SLUDGE TANK', level: (s) => s.fo.sludge / 10, text: (s) => fmt(s.fo.sludge, 2) + ' m³', kind: 'blg' });
  m.val(1200, 600, { label: 'Discharged overboard', fn: (s) => s.blg.ovb, unit: 'm³', dec: 2, w: 140 });
  m.lamp(1215, 665, { label: 'Discharge in port waters - VIOLATION', fn: (s) => s.blg.illegal, color: 'red' });
  // emergency
  m.box(60, 720, 720, 150, 'EMERGENCY BILGE SUCTION');
  m.valve(140, 790, 'blgEmerg', { label: 'Emergency suction', name: 'Emergency bilge suction valve (main SW pump)' });
  m.text(220, 775, 'Direct suction from the engine room bilge by a main sea water cooling pump, discharging overboard.', { cls: 'note' });
  m.text(220, 795, 'For use ONLY to save the ship. Capacity about 250 m³/h. Entry in the Oil Record Book is mandatory.', { cls: 'note' });
  m.val(220, 820, { label: 'Water above tank top', fn: (s) => s.blg.flood, unit: 'm³', w: 130, alarm: 'BLG-FLOOD' });
  m.val(370, 820, { label: 'Emergency discharge', fn: (s) => s.blg.ovbEmerg || 0, unit: 'm³', w: 130 });
  m.lamp(560, 832, { label: 'SW pump running', fn: (s) => s.m.swp1.on || s.m.swp2.on });
  return m;
}

// ============================================================ steering gear
export function steering(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Steering Gear', 'Electro-hydraulic, two independent pump units (No.2 fed from the emergency switchboard)');
  // rudder indicator
  m.box(60, 110, 520, 420, 'RUDDER ANGLE');
  const cx = 320, cy = 200, R = 260;
  for (let a = -35; a <= 35; a += 5) {
    const r = ((a + 90) * Math.PI) / 180, x1 = cx - Math.cos(r) * R * (a ? -1 : -1), big = a % 10 === 0;
    const xx = cx + Math.sin((a * Math.PI) / 180) * R * -1, yy = cy + Math.cos((a * Math.PI) / 180) * R;
    const x2 = cx + Math.sin((a * Math.PI) / 180) * (R - (big ? 22 : 12)) * -1, y2 = cy + Math.cos((a * Math.PI) / 180) * (R - (big ? 22 : 12));
    m.el('line', { x1: xx, y1: yy, x2, y2, class: 'gtick' });
    if (big) m.text(cx - Math.sin((a * Math.PI) / 180) * (R + 16), cy + Math.cos((a * Math.PI) / 180) * (R + 16) + 4, Math.abs(a), { cls: 'gnum', anchor: 'middle' });
  }
  m.text(110, 420, 'PORT', { cls: 'state-bad mid' }); m.text(490, 420, 'STBD', { cls: 'state-ok mid' });
  const act = m.el('path', { d: `M-9 0 L0 ${R - 26} L9 0 Z`, fill: '#ff7b3a' }), ord = m.el('path', { d: `M-4 ${R - 60} L0 ${R - 30} L4 ${R - 60} Z`, fill: '#35b6ff' });
  m.el('circle', { cx, cy, r: 10, class: 'ghub' });
  m.on((s) => { act.setAttribute('transform', `translate(${cx} ${cy}) rotate(${-s.sg.rudder})`); ord.setAttribute('transform', `translate(${cx} ${cy}) rotate(${-s.sg.cmd})`); });
  m.val(90, 135, { label: 'ACTUAL', fn: (s) => (s.sg.rudder > 0.05 ? 'S ' : s.sg.rudder < -0.05 ? 'P ' : '') + fmt(Math.abs(s.sg.rudder), 1) + '°', w: 100, alarm: 'SG-DEV' });
  m.val(450, 135, { label: 'ORDERED', fn: (s) => (s.sg.cmd > 0.05 ? 'S ' : s.sg.cmd < -0.05 ? 'P ' : '') + fmt(Math.abs(s.sg.cmd), 1) + '°', w: 100 });
  m.text(90, 505, 'orange: rudder · blue: bridge order', { cls: 'note' });
  // hydraulics
  m.box(620, 110, 480, 420, 'HYDRAULIC POWER UNITS');
  m.tank(650, 160, 130, 130, { label: 'OIL TANK', level: (s) => s.sg.tank, kind: 'lo' });
  m.pump(880, 200, 'sgp1', { label: 'Pump unit 1 (MSB)', ly: -26, r: 22 }); m.pump(880, 310, 'sgp2', { label: 'Pump unit 2 (ESB)', ly: 40, r: 22 });
  m.pipe([[780, 250], [830, 250], [830, 200], [858, 200]], 'lo', (s) => s.m.sgp1.on, { thin: true }); m.pipe([[830, 250], [830, 310], [858, 310]], 'lo', (s) => s.m.sgp2.on, { thin: true });
  m.pipe([[902, 200], [980, 200], [980, 400]], 'lo', (s) => s.m.sgp1.on, { thin: true }); m.pipe([[902, 310], [980, 310]], 'lo', (s) => s.m.sgp2.on, { thin: true });
  m.box(880, 400, 200, 70, 'RAM / ROTARY VANE ACTUATOR', { cls: 'dark' });
  m.val(650, 330, { label: 'System pressure', fn: (s) => s.sg.pOil, unit: 'bar', dec: 0, w: 110 });
  m.val(650, 390, { label: 'Rudder rate', fn: (s) => Math.abs(s.sg.rate), unit: '°/s', w: 110 });
  m.val(650, 450, { label: 'Tank level', fn: (s) => s.sg.tank * 100, unit: '%', dec: 0, w: 110, alarm: 'SG-OIL' });
  m.button(780, 440, 80, 32, 'TOP UP', () => { sim.set('sg.tank', 0.85, null); sim.log('ACTION Steering gear oil tank topped up', 'action'); });
  // control
  m.box(1140, 110, 430, 420, 'CONTROL');
  m.dyn(1160, 160, (s) => `Bridge steering mode: ${s.sg.src === 'auto' ? 'AUTOPILOT, course ' + fmt(s.sg.course, 0) + '°' : 'HAND STEERING'}`, { cls: 'mid' });
  m.dyn(1160, 185, (s) => `Heading ${fmt(s.ship.heading, 1)}° · rate of turn ${fmt(s.ship.rot * 60, 1)} °/min`, { cls: 'note' });
  m.button(1160, 210, 190, 40, 'REMOTE (BRIDGE)', () => sim.set('sg.local', 0, 'Steering control REMOTE'), { active: (s) => !s.sg.local, color: 'green' });
  m.button(1360, 210, 190, 40, 'LOCAL (STEERING ROOM)', () => sim.set('sg.local', 1, 'Steering control LOCAL'), { active: (s) => s.sg.local, color: 'amber' });
  m.text(1160, 290, 'Local non-follow-up push buttons (hold to move):', { cls: 'note' });
  const hold = (x, label, dir) => {
    const b = m.button(x, 305, 190, 70, label, () => {}, { active: (s) => s.sg.local && s.sg.localCmd === dir, color: 'amber' });
    const on = (e) => { e.preventDefault(); if (sim.s.sg.local) { sim.set('sg.localCmd', dir, null); sim.log(`ACTION Local steering: ${label.replace('\n', ' ')}`, 'action'); } };
    const off = () => { if (sim.s.sg.localCmd) sim.set('sg.localCmd', 0, null); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off);
  };
  hold(1160, '◀ PORT', -1); hold(1360, 'STARBOARD ▶', 1);
  m.lamp(1175, 410, { label: 'Follow-up control failure', fn: (s) => s.f.sg_ctl_fail, color: 'red' });
  m.lamp(1175, 440, { label: 'No pump running', fn: (s) => !s.m.sgp1.on && !s.m.sgp2.on, color: 'red' });
  m.lamp(1175, 470, { label: 'Rudder deviation', fn: (s) => s.sg.devT > 10, color: 'red' });
  m.text(1160, 510, 'Emergency steering: follow helm orders given by telephone.', { cls: 'note' });
  m.box(60, 560, 1510, 300, 'SOLAS REQUIREMENTS & TESTS');
  ['Main steering gear: hard-over 35° one side to 30° the other in not more than 28 s at maximum service speed.', 'Within 12 hours before departure: test both pump units, the remote control systems, the emergency power supply and the rudder angle indicators.',
    'One pump unit is supplied from the emergency switchboard and restarts automatically after a black-out.', 'In confined waters both pump units shall run. Emergency steering drills at least every three months.',
    'With follow-up control failed the rudder does not follow the bridge: select LOCAL here and steer with the push buttons.'].forEach((t, i) => m.text(85, 605 + i * 30, '• ' + t, {}));
  m.val(85, 780, { label: 'Ship speed', fn: (s) => s.ship.kn, unit: 'kn', w: 100 }); m.val(200, 780, { label: 'ME rpm', fn: (s) => s.me.rpm, unit: 'rpm', w: 100 });
  return m;
}

// ============================================================ fire & refrigeration
export function safety(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Fire Fighting, Emergency Shut-offs & Provision Refrigeration', '');
  m.box(40, 90, 760, 500, 'FIRE DETECTION & FIXED FIRE FIGHTING');
  m.lamp(80, 140, { label: 'FIRE ALARM - ENGINE ROOM', fn: (s) => s.fire.detect, color: 'red', r: 12 });
  m.dyn(80, 180, (s) => (s.fire.detect ? `Zone: ${s.fire.zone} · intensity ${fmt(s.fire.er * 100, 0)} %` : s.fire.out ? 'Fire extinguished' : 'All zones normal'), { cls: 'mid' });
  m.bar(80, 200, 400, 18, { horiz: true, min: 0, max: 1, fn: (s) => s.fire.er, cls: 'o', warn: (s) => s.fire.er > 0.45 });
  m.pump(110, 290, 'firep', { label: 'Fire & GS pump', r: 22, ly: 40 }); m.pump(260, 290, 'efp', { label: 'Emergency fire pump (ESB)', r: 22, ly: 40 });
  m.val(380, 275, { label: 'Fire main pressure', fn: (s) => s.fire.fmP, unit: 'bar', w: 120 });
  tog(m, 80, 380, 200, 44, 'LOCAL WATER MIST\npurifier room', 'fire.mist', { color: 'blue', name: 'Local water mist release' });
  m.button(300, 380, 200, 44, 'QUICK-CLOSING VALVES\nTRIP', () => ui.confirm('Trip all fuel tank quick-closing valves?', () => sim.set('fire.qcv', 1, 'Quick-closing valves tripped')), { active: (s) => s.fire.qcv, color: 'red', cls: 'danger' });
  m.button(520, 380, 200, 44, 'RESET QUICK-CLOSING\nVALVES', () => { sim.set('fire.qcv', 0, 'Quick-closing valves reset'); ['qcSett', 'qcServ', 'qcDo'].forEach((v) => sim.set('v.' + v, 1, null)); });
  m.button(80, 440, 200, 44, 'STOP ER VENTILATION', () => { sim.motor('erf1', 'stop'); sim.motor('erf2', 'stop'); }, { active: (s) => !s.m.erf1.on && !s.m.erf2.on, color: 'amber' });
  m.button(300, 440, 200, 44, 'EMERGENCY STOP\nFO PUMPS & PURIFIERS', () => ['fsp1', 'fsp2', 'fcp1', 'fcp2', 'ftp', 'hpur1', 'hpur2', 'dpur', 'lopur', 'bfp'].forEach((id) => { sim.set(`m.${id}.cmd`, 0, null); sim.set(`m.${id}.stby`, 0, null); }) || sim.log('ACTION Emergency stop of FO pumps and purifiers', 'action'), { cls: 'danger' });
  m.button(520, 440, 200, 44, 'RELEASE CO₂\nengine room', () => ui.confirm('Release CO2 into the engine room? All personnel must be evacuated and counted.', () => sim.set('fire.co2', 1, 'CO2 released to engine room')), { active: (s) => s.fire.co2, color: 'red', cls: 'danger' });
  m.pump(110, 540, 'erf1', { sym: 'fan', label: 'ER fan 1', lx: 60, ly: 4, r: 15 }); m.pump(300, 540, 'erf2', { sym: 'fan', label: 'ER fan 2', lx: 60, ly: 4, r: 15 });
  m.val(480, 525, { label: 'Engine room temp', fn: (s) => s.env.tER, unit: '°C', w: 120, alarm: 'ER-TH' });
  m.text(60, 620, 'CO₂ is effective only with ventilation stopped and fuel shut off. Tripping the quick-closing valves will stop the generators:', { cls: 'note' });
  m.text(60, 638, 'the emergency generator then supplies the emergency fire pump and steering gear.', { cls: 'note' });
  // refrigeration
  m.box(840, 90, 730, 500, 'PROVISION REFRIGERATION PLANT (R134a)');
  [['MEAT ROOM', 'tMeat', 'REF-TH'], ['FISH ROOM', 'tFish', 'REF-FISH-TH'], ['VEGETABLE ROOM', 'tVeg', ['REF-VEG-TH', 'REF-VEG-TL']]].forEach(([l, k, a], i) => { m.box(870 + i * 230, 130, 200, 110, l, { cls: 'dark' }); m.val(915 + i * 230, 180, { fn: (s) => s.ref[k], unit: '°C', w: 110, alarm: a }); m.lamp(890 + i * 230, 222, { label: 'cooling', fn: (s) => s.ref.sol[i], color: 'green' }); });
  m.lamp(900, 300, { label: 'Compressor 1 running', fn: (s) => s.m.refc1.on, color: 'green' }); m.lamp(900, 330, { label: 'Compressor 2 running', fn: (s) => s.m.refc2.on, color: 'green' });
  m.lamp(900, 360, { label: 'High pressure trip', fn: (s) => s.ref.hpTrip, color: 'red' }); m.lamp(900, 390, { label: 'Defrosting', fn: (s) => s.ref.def[0] || s.ref.def[1], color: 'amber' });
  m.val(1330, 300, { label: 'Suction pressure', fn: (s) => s.ref.pSuc - 1.013, unit: 'bar', dec: 2, w: 110 }); m.val(1450, 300, { label: 'Discharge pressure', fn: (s) => s.ref.pDis - 1.013, unit: 'bar', dec: 2, w: 110 });
  m.val(1330, 360, { label: 'Refrigerating capacity', fn: (s) => s.ref.qC / 1000, unit: 'kW', w: 110 }); m.val(1450, 360, { label: 'Condenser heat', fn: (s) => s.ref.qCond / 1000, unit: 'kW', w: 110 });
  m.button(870, 440, 300, 36, 'OPEN THE PAGE PROVISION REFRIGERATION', () => ui.go('provision'), {});
  m.text(870, 510, 'Rooms, set points, defrosting, compressors and pressure switches are operated on the page Provision refrigeration.', { cls: 'note' });
  m.text(870, 528, 'The condenser is cooled by the LT fresh water system. Air conditioning: see its own page.', { cls: 'note' });
  return m;
}

// ============================================================ sewage treatment plant & incinerator
export function waste(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Sewage Treatment Plant & Incinerator', 'MARPOL Annex IV (sewage) and Annex VI (shipboard incineration)');
  // ---------------- sewage ----------------
  m.box(40, 100, 740, 500, 'SEWAGE TREATMENT PLANT · extended aeration, settling and chlorination');
  m.pipe([[52, 240], [170, 240]], 'blg', () => true, { thin: true }); m.text(52, 226, 'from accommodation', { cls: 'note' });
  m.tank(170, 160, 260, 240, { label: 'AERATION / SETTLING TANK', level: (s) => s.wst.sew / WASTE.sewCap, text: (s) => `${fmt(s.wst.sew, 2)} m³ · ${fmt((100 * s.wst.sew) / WASTE.sewCap, 0)} %`, kind: 'blg' });
  m.pump(110, 450, 'sewb', { sym: 'fan', label: 'Aeration blower' }); m.pipe([[127, 450], [240, 450], [240, 400]], 'air', (s) => s.m.sewb.on, { thin: true });
  m.pipe([[430, 360], [640, 360]], 'blg', (s) => s.m.sewp.on && s.v.sewOvbV && !s.f.sew_block && s.wst.sew > 0.4);
  m.pump(500, 360, 'sewp', { label: 'Discharge pump' });
  m.valve(590, 360, 'sewOvbV', { label: 'Overboard', name: 'Sewage plant overboard discharge valve' });
  m.pipe([[640, 360], [730, 360]], 'sw', (s) => s.m.sewp.on && s.v.sewOvbV && !s.f.sew_block && s.wst.sew > 0.4); m.arrow(738, 360, 0, 'sw'); m.text(690, 338, 'OVERBOARD', { cls: 'note' });
  m.button(455, 420, 110, 30, 'PUMP AUTO', () => sim.set('wst.sewAuto', sim.s.wst.sewAuto ? 0 : 1, 'Sewage discharge pump AUTO'), { active: (s) => s.wst.sewAuto, color: 'green' });
  m.text(455, 470, 'AUTO: start at 70 %, stop at 30 %', { cls: 'note' });
  m.val(470, 170, { label: 'Biological activity', fn: (s) => s.wst.bio * 100, unit: '%', dec: 0, w: 110 });
  m.val(610, 170, { label: 'Effluent solids', fn: (s) => s.wst.tss, unit: 'mg/l', dec: 0, w: 110, warn: (s) => s.wst.tss > 35 });
  m.val(470, 235, { label: 'Discharged', fn: (s) => s.wst.sewOvb, unit: 'm³', dec: 2, w: 110 });
  m.val(610, 235, { label: 'Above standard', fn: (s) => s.wst.sewBad, unit: 'm³', dec: 2, w: 110, warn: (s) => s.wst.sewBad > 0.01 });
  m.lamp(70, 530, { label: 'Level high', fn: (s) => s.al.st['SEW-LH'] && s.al.st['SEW-LH'].a, color: 'red' });
  m.lamp(230, 530, { label: 'Aeration failure', fn: (s) => s.al.st['SEW-AIR'] && s.al.st['SEW-AIR'].a, color: 'red' });
  m.text(60, 570, 'The bacteria need continuous aeration: after a stop the effluent takes hours to meet the 35 mg/l standard again.', { cls: 'note' });
  m.text(60, 588, 'Keep the overboard valve shut in port and where local rules forbid any discharge – the tank then holds about a day.', { cls: 'note' });
  // ---------------- incinerator ----------------
  m.box(820, 100, 750, 500, 'INCINERATOR · sludge oil and solid waste');
  m.tank(850, 180, 170, 150, { label: 'SLUDGE TANK', level: (s) => s.fo.sludge / 10, text: (s) => fmt(s.fo.sludge, 2) + ' m³', kind: 'blg' });
  m.pipe([[1020, 290], [1200, 290]], 'fo', (s) => s.wst.inc.rate > 0, { thin: true }); m.pump(1100, 290, 'incp', { label: 'Sludge dosing pump' });
  m.box(1200, 170, 170, 210, 'FURNACE', { cls: 'dark' });
  m.bar(1220, 205, 26, 150, { min: 0, max: 1300, fn: (s) => s.wst.inc.tFur, cls: 'o', mark: 850 });
  m.val(1262, 230, { label: 'Furnace', fn: (s) => s.wst.inc.tFur, unit: '°C', dec: 0, w: 92 });
  m.lamp(1275, 300, { label: 'FLAME', fn: (s) => s.wst.inc.flame, color: 'amber' });
  m.lamp(1275, 335, { label: 'FEED ON', fn: (s) => s.wst.inc.rate > 0, color: 'green' });
  m.pipe([[1370, 230], [1440, 230], [1440, 150], [1540, 150]], 'gas', (s) => s.m.incf.on); m.pump(1440, 200, 'incf', { sym: 'fan', label: 'Flue gas fan', lx: 62, ly: 4 });
  m.text(1500, 138, 'Funnel', { cls: 'note' });
  m.val(1400, 290, { label: 'Flue gas', fn: (s) => s.wst.inc.tFlue, unit: '°C', dec: 0, w: 100, alarm: 'INC-FLUE-TH' });
  m.val(1400, 345, { label: 'Feed rate', fn: (s) => s.wst.inc.rate, unit: 'l/h', dec: 0, w: 100 });
  m.val(850, 365, { label: 'Sludge burned', fn: (s) => s.wst.inc.burned * 1000, unit: 'l', dec: 0, w: 110 });
  const PH = { off: 'STOPPED', purge: 'PRE-PURGE', fire: 'FIRING', cool: 'COOLING DOWN', trip: 'TRIPPED' };
  m.dyn(850, 440, (s) => { const i = s.wst.inc; return `State: ${PH[i.ph] || i.ph}${i.ph === 'fire' && i.tFur < 650 ? ' · heating up' : ''}${i.trip ? ' – ' + i.trip : ''}`; }, { cls: 'mid' });
  m.button(850, 460, 110, 36, 'START', () => { const r = sim.incin('start'); if (r) ui.toast('Incinerator: ' + r, 'bad'); }, { active: (s) => s.wst.inc.ph === 'purge' || s.wst.inc.ph === 'fire', color: 'green' });
  m.button(970, 460, 110, 36, 'STOP', () => sim.incin('stop'), { active: (s) => s.wst.inc.ph === 'cool', color: 'amber' });
  m.button(1090, 460, 110, 36, 'RESET', () => sim.incin('reset'), { active: (s) => !!s.wst.inc.trip, color: 'red' });
  m.text(850, 530, 'START: fan, 30 s pre-purge, MDO burner. Dose sludge only above 650 °C; keep the furnace at 850–1150 °C.', { cls: 'note' });
  m.text(850, 548, 'STOP: the fan keeps running until the furnace is below 180 °C. Never stop the fan on a hot furnace.', { cls: 'note' });
  m.text(850, 566, 'Trips: flame failure, fan failure, furnace above 1200 °C, flue gas above 380 °C. Enter every operation in the', { cls: 'note' });
  m.text(850, 584, 'Oil Record Book (sludge) or Garbage Record Book. Many ports do not allow incineration alongside.', { cls: 'note' });
  // ---------------- record ----------------
  m.box(40, 630, 1530, 230, 'DISCHARGE AND DISPOSAL RECORD');
  m.val(70, 690, { label: 'Bilge water via 15 ppm separator', fn: (s) => s.blg.ovb, unit: 'm³', dec: 2, w: 150 });
  m.val(290, 690, { label: 'Emergency bilge discharge', fn: (s) => s.blg.ovbEmerg || 0, unit: 'm³', dec: 1, w: 150, warn: (s) => (s.blg.ovbEmerg || 0) > 0 });
  m.val(510, 690, { label: 'Treated sewage overboard', fn: (s) => s.wst.sewOvb, unit: 'm³', dec: 2, w: 150 });
  m.val(730, 690, { label: 'Sludge incinerated', fn: (s) => s.wst.inc.burned, unit: 'm³', dec: 3, w: 150 });
  m.val(950, 690, { label: 'Sludge tank', fn: (s) => s.fo.sludge, unit: 'm³', dec: 2, w: 150, alarm: 'FO-SLUDGE' });
  m.val(1170, 690, { label: 'Bilge holding tank', fn: (s) => s.blg.hold, unit: 'm³', dec: 1, w: 150 });
  m.lamp(80, 770, { label: 'Oily water discharged in port waters – VIOLATION', fn: (s) => s.blg.illegal, color: 'red' });
  m.lamp(520, 770, { label: 'Sewage effluent above standard discharged', fn: (s) => s.wst.sewBad > 0.01, color: 'red' });
  m.dyn(70, 830, (s) => `Position: ${s.env.inPort ? 'in port / coastal waters' : 'at sea, en route'} · ship speed ${fmt(s.ship.kn, 1)} kn`, { cls: 'note' });
  return m;
}
