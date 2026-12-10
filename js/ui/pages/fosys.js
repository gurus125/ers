// Fuel oil supply and circulation module in detail: the supply pumps with the pressure control
// valve, automatic filter and flow meter with its by-pass, the venting box with its gas and the
// deaerating valve, the circulating pumps, the two heaters, the viscosity meter, the cooler for
// distillate, the duplex fine filter and the overflow valve on the engine; the pressures around
// the module as a profile beside the pressure below which gas forms, the flows, and a record
// of the pressures in the venting box and at the engine.
import { Mimic } from '../svg.js';
import { FS } from '../../models/fosys.js';
import { clamp, fmt } from '../../core/util.js';

export function fosys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, fo = (s) => s.fo, y = (s) => s.fo.sys;
  m.title('Fuel Oil Module: Pressures, Venting Box & Circulation', 'Supply pumps and pressure control valve · flow meter · venting box and gas · circulating pumps · heaters · cooler · fine filter · overflow valve');
  const sup = (s) => s.m.fsp1.on || s.m.fsp2.on, circ = (s) => (s.m.fcp1.on || s.m.fcp2.on) && y(s).qCirc > 0.2, cons = (s) => fo(s).mCons > 0.01;
  const kind = (s) => (fo(s).loop.x > 0.5 ? 'do' : 'fo');
  void kind;

  // ------------------------------------------------------------------ the module
  m.box(20, 80, 1560, 470, 'SUPPLY AND CIRCULATION MODULE');
  // source and supply pumps
  m.dyn(28, 288, (s) => (fo(s).sel > 0.99 ? 'MDO tank' : fo(s).sel < 0.01 ? 'HFO tank' : `${Math.round(fo(s).sel * 100)} % MDO`), { cls: 'gnum' });
  m.pipe([[40, 300], [130, 300]], 'fo', (s) => sup(s) && cons(s));
  m.pipe([[130, 250], [130, 350]], 'fo', (s) => sup(s) && cons(s)); m.pipe([[130, 250], [250, 250]], 'fo', (s) => s.m.fsp1.on); m.pipe([[130, 350], [250, 350]], 'fo', (s) => s.m.fsp2.on);
  m.pump(190, 250, 'fsp1', { label: 'Supply pump 1', ly: -26 }); m.pump(190, 350, 'fsp2', { label: 'Supply pump 2' });
  m.pipe([[250, 250], [250, 350]], 'fo', sup); m.pipe([[250, 300], [330, 300]], 'fo', (s) => sup(s) && cons(s));
  // pressure control valve back to the suction
  m.pipe([[280, 300], [280, 170], [90, 170], [90, 300]], 'fo', (s) => y(s).qPcv > 0.05, { thin: true });
  m.el('path', { d: 'M172 161 L198 179 L198 161 L172 179 Z', fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
  m.text(185, 150, `Pressure control valve, ${FS.pPcv} bar`, { cls: 'devlabel', anchor: 'middle' });
  m.val(100, 108, { label: 'Back to the suction', fn: (s) => y(s).qPcv, unit: 'm³/h', dec: 2, w: 120 });
  m.val(100, 430, { label: 'Pump discharge', fn: (s) => y(s).pDis, unit: 'bar', dec: 2, w: 120 });
  m.val(100, 490, { label: 'Pump delivery', fn: (s) => y(s).qSup, unit: 'm³/h', dec: 2, w: 120 });
  // automatic filter
  m.box(330, 275, 56, 50, 'Auto filter', { labelY: 268 });
  m.pipe([[386, 300], [440, 300]], 'fo', (s) => sup(s) && cons(s));
  m.val(310, 340, { label: 'Filter Δp', fn: (s) => fo(s).dpFilt, unit: 'bar', dec: 2, w: 95, alarm: 'FO-FILT' });
  // flow meter with by-pass
  m.pipe([[440, 300], [540, 300]], 'fo', (s) => sup(s) && cons(s) && !s.v.foFmByp);
  m.el('circle', { cx: 490, cy: 300, r: 15, fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.6 }); m.text(490, 305, 'FM', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[440, 300], [440, 235], [540, 235], [540, 300]], 'fo', (s) => sup(s) && cons(s) && !!s.v.foFmByp, { thin: true });
  m.valve(490, 235, 'foFmByp', { label: 'By-pass', ly: -18, name: 'By-pass of the FO flow meter' });
  m.val(425, 340, { label: 'Flow meter', fn: (s) => (s.v.foFmByp ? 0 : fo(s).flowME), unit: 'kg/h', dec: 0, w: 110 });
  m.val(425, 400, { label: 'Flow meter Δp', fn: (s) => y(s).dpFm, unit: 'bar', dec: 2, w: 110 });
  m.pipe([[540, 300], [600, 300]], 'fo', (s) => sup(s) && cons(s));
  // venting box
  const BX = 600, BY = 200, BW = 70, BH = 200;
  m.el('rect', { x: BX, y: BY, width: BW, height: BH, rx: 22, fill: '#2c2418', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  const gasCap = m.el('rect', { x: BX + 3, y: BY + 3, width: BW - 6, height: 0, rx: 19, fill: '#0b1118' });
  m.text(BX + BW / 2, BY + BH - 34, 'VENTING', { cls: 'devlabel', anchor: 'middle' }); m.text(BX + BW / 2, BY + BH - 20, 'BOX', { cls: 'devlabel', anchor: 'middle' });
  m.on((s) => { gasCap.setAttribute('height', (Math.max(0, (BH - 6) * clamp(y(s).gas / FS.vBox, 0, 1))).toFixed(1)); });
  m.pipe([[BX + BW / 2, BY], [BX + BW / 2, 125], [760, 125]], 'air', (s) => y(s).vent > 1e-6, { thin: true }); m.arrow(768, 125, 0, 'air');
  m.text(780, 129, 'gas to the service tank', { cls: 'gnum' });
  m.el('path', { d: 'M622 150 L648 150 L635 172 Z', fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
  m.dyn(655, 166, (s) => (s.f.fo_vent && y(s).gas > 0.004 ? 'deaerating valve: shut' : y(s).vent > 2e-5 ? 'deaerating valve: blowing' : 'deaerating valve'), { cls: 'gnum' });
  m.valve(560, 150, 'foVent', { label: 'Vent cock', ly: -18, name: 'Vent cock of the FO venting box' }); m.pipe([[576, 150], [622, 150]], 'air', (s) => !!s.v.foVent && y(s).gas > 0.001, { thin: true });
  m.val(690, 190, { label: 'Venting box', fn: (s) => y(s).pBox, unit: 'bar', dec: 2, w: 105, alarm: 'FO-SUP-PL' });
  m.val(805, 190, { label: 'Gas forms below', fn: (s) => y(s).pGas - 1.013, unit: 'bar', dec: 2, w: 105 });
  m.val(690, 250, { label: 'Gas in the box', fn: (s) => (y(s).gas / FS.vBox) * 100, unit: '%', dec: 0, w: 105, alarm: 'FO-MIX-GAS' });
  m.val(805, 250, { label: 'Box temperature', fn: (s) => y(s).tBox, unit: '°C', dec: 0, w: 105 });
  // circulating pumps
  m.pipe([[BX + BW / 2, BY + BH], [BX + BW / 2, 440], [700, 440]], 'fo', circ);
  m.pipe([[700, 395], [700, 485]], 'fo', circ); m.pipe([[700, 395], [820, 395]], 'fo', (s) => s.m.fcp1.on); m.pipe([[700, 485], [820, 485]], 'fo', (s) => s.m.fcp2.on);
  m.pump(760, 395, 'fcp1', { label: 'Circulating pump 1', ly: -26 }); m.pump(760, 485, 'fcp2', { label: 'Circulating pump 2' });
  m.pipe([[820, 395], [820, 485]], 'fo', circ); m.pipe([[820, 440], [880, 440]], 'fo', circ);
  m.val(830, 330, { label: 'Pump discharge', fn: (s) => y(s).pCirc, unit: 'bar', dec: 2, w: 110 });
  // heaters
  m.pipe([[880, 395], [880, 485]], 'fo', circ);
  m.pipe([[880, 395], [1010, 395]], 'fo', (s) => circ(s) && y(s).htr !== 2); m.pipe([[880, 485], [1010, 485]], 'fo', (s) => circ(s) && y(s).htr === 2);
  m.hx(910, 375, 70, 40, ''); m.hx(910, 465, 70, 40, ''); m.text(945, 368, 'HEATER 1', { cls: 'devlabel', anchor: 'middle' }); m.text(945, 458, 'HEATER 2', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1010, 395], [1010, 485]], 'fo', circ); m.pipe([[1010, 440], [1060, 440]], 'fo', circ);
  m.button(890, 515, 56, 24, 'No.1', () => sim.set('fo.sys.htr', 1, 'FO heater No.1 in service'), { active: (s) => y(s).htr !== 2 });
  m.button(950, 515, 56, 24, 'No.2', () => sim.set('fo.sys.htr', 2, 'FO heater No.2 in service'), { active: (s) => y(s).htr === 2 });
  m.val(955, 250, { label: 'Steam valve', fn: (s) => s.ctl.visc.out * 100, unit: '%', dec: 0, w: 95 });
  m.val(955, 310, { label: 'Heater outlet', fn: (s) => y(s).tHtr, unit: '°C', dec: 0, w: 95 });
  // viscosity meter
  m.el('circle', { cx: 1075, cy: 440, r: 15, fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.6 }); m.text(1075, 445, 'V', { cls: 'devlabel', anchor: 'middle' });
  m.val(1060, 310, { label: 'Viscosity', fn: (s) => fo(s).viscMeas, unit: 'cSt', dec: 1, w: 95, alarm: ['ME-FO-VH', 'ME-FO-VL'] });
  // cooler with by-pass
  m.pipe([[1090, 440], [1120, 440]], 'fo', circ);
  m.pipe([[1120, 440], [1230, 440]], 'fo', (s) => circ(s) && !y(s).cool);
  m.pipe([[1120, 440], [1120, 495], [1230, 495], [1230, 440]], 'fo', (s) => circ(s) && !!y(s).cool, { thin: true });
  m.hx(1140, 475, 70, 40, 'COOLER');
  m.button(1125, 395, 100, 24, 'COOLER', () => sim.set('fo.sys.cool', sim.s.fo.sys.cool ? 0 : 1, sim.s.fo.sys.cool ? 'FO cooler by-passed' : 'FO cooler in line'), { active: (s) => !!y(s).cool, color: 'amber' });
  m.dyn(1175, 384, (s) => (y(s).cool ? `in line, ${fmt(y(s).qCool / 1000, 0)} kW to the LT water` : 'by-passed'), { cls: 'gnum', anchor: 'middle' });
  // duplex fine filter
  m.pipe([[1230, 440], [1270, 440]], 'fo', circ); m.pipe([[1270, 400], [1270, 480]], 'fo', circ);
  m.pipe([[1270, 400], [1370, 400]], 'fo', (s) => circ(s) && y(s).fine !== 2); m.pipe([[1270, 480], [1370, 480]], 'fo', (s) => circ(s) && y(s).fine === 2);
  m.box(1295, 384, 50, 32, '', { cls: 'dark' }); m.box(1295, 464, 50, 32, '', { cls: 'dark' }); m.text(1320, 405, '1', { cls: 'devlabel', anchor: 'middle' }); m.text(1320, 485, '2', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1370, 400], [1370, 480]], 'fo', circ); m.pipe([[1370, 440], [1420, 440]], 'fo', circ);
  m.text(1320, 372, 'Fine filter', { cls: 'devlabel', anchor: 'middle' });
  m.button(1262, 515, 56, 24, 'No.1', () => sim.set('fo.sys.fine', 1, 'FO fine filter: chamber No.1 in service'), { active: (s) => y(s).fine !== 2 });
  m.button(1322, 515, 56, 24, 'No.2', () => sim.set('fo.sys.fine', 2, 'FO fine filter: chamber No.2 in service'), { active: (s) => y(s).fine === 2 });
  m.val(1272, 310, { label: 'Fine filter Δp', fn: (s) => y(s).dpFine, unit: 'bar', dec: 2, w: 100, alarm: 'FO-FINE-DP' });
  // engine, overflow valve and return
  m.box(1420, 380, 140, 120, 'MAIN ENGINE', { cls: 'dark' });
  m.val(1432, 428, { label: 'Fuel at the engine', fn: (s) => fo(s).eng.p, unit: 'bar', dec: 2, w: 116, alarm: 'ME-FO-PL' });
  m.dyn(1490, 488, (s) => `${fmt(fo(s).eng.temp, 0)} °C · ${fmt(fo(s).loop.x * 100, 0)} % MDO`, { cls: 'gnum', anchor: 'middle' });
  m.pipe([[1490, 380], [1490, 225], [BX + BW, 225]], 'fo', (s) => circ(s) && y(s).qRet > 0.05, { thin: true });
  m.el('path', { d: 'M1477 262 L1503 262 L1490 284 Z', fill: '#232f3c', stroke: '#8fa3b8', 'stroke-width': 1.4 });
  m.text(1476, 250, 'overflow valve', { cls: 'gnum', anchor: 'end' });
  m.val(1150, 190, { label: 'Return to the box', fn: (s) => y(s).qRet, unit: 'm³/h', dec: 2, w: 120 });
  m.val(1285, 190, { label: 'Held by the valve', fn: (s) => y(s).dpOv, unit: 'bar', dec: 2, w: 120 });

  // ------------------------------------------------------------------ pressure profile
  m.box(20, 560, 700, 320, 'PRESSURES AROUND THE MODULE');
  const ST = ['tank', 'supply pump', 'after filter', 'venting box', 'circ. pump', 'after heater', 'engine', 'return'];
  const X0 = 80, X1 = 690, Y0 = 820, Y1 = 600, px = (i) => X0 + ((X1 - X0) * i) / (ST.length - 1), py = (v) => Y0 - ((Y0 - Y1) * clamp(v, 0, 12)) / 12;
  m.el('rect', { x: X0 - 20, y: Y1, width: X1 - X0 + 30, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 12; v += 2) { m.el('line', { x1: X0 - 20, x2: X1 + 10, y1: py(v), y2: py(v), stroke: '#1d2a36' }); m.text(X0 - 26, py(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  ST.forEach((t, i) => { m.el('line', { x1: px(i), x2: px(i), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(px(i), Y0 + 16, t, { cls: 'gnum', anchor: 'middle' }); });
  m.text(X0 - 14, Y1 + 14, 'bar', { cls: 'gnum' });
  const prof = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 2.2 });
  const gasLine = m.el('line', { x1: px(3) - 30, x2: px(7) + 10, y1: Y0, y2: Y0, stroke: '#ff5a5a', 'stroke-width': 1.4, 'stroke-dasharray': '6 5' });
  const dots = ST.map(() => m.el('circle', { r: 3.5, fill: '#3ddc84' }));
  m.text(px(7) + 10, Y1 + 14, 'green: pressure · red: gas forms below', { cls: 'gnum', anchor: 'end' });
  m.text(40, 860, 'The pressure in the venting box must stay above the red line: there the hot return oil meets the lowest pressure.', { cls: 'gnum' });
  m.on((s) => {
    const q = y(s), f = fo(s), p = [f.sel > 0.5 ? 0.25 : 0.1, q.pDis, Math.max(q.pDis - f.dpFilt, 0), q.pBox, q.pCirc, Math.max(q.pCirc - q.dpHtr, 0), f.eng.p, q.qRet > 0.05 ? q.pBox + FS.dpRet : q.pBox];
    prof.setAttribute('points', p.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' '));
    dots.forEach((d, i) => { d.setAttribute('cx', px(i)); d.setAttribute('cy', py(p[i])); });
    const g = py(Math.max(q.pGas - 1.013, 0)); gasLine.setAttribute('y1', g); gasLine.setAttribute('y2', g);
  });

  // ------------------------------------------------------------------ flows
  m.box(730, 560, 400, 320, 'FLOWS');
  m.val(750, 600, { label: 'Consumption', fn: (s) => (y(s).circF > 0 ? y(s).qCirc / y(s).circF : 0), unit: 'm³/h', dec: 2, w: 110 });
  m.val(875, 600, { label: 'Circulation', fn: (s) => y(s).qCirc, unit: 'm³/h', dec: 2, w: 110 });
  m.val(1000, 600, { label: 'Circulation factor', fn: (s) => y(s).circF, unit: '', dec: 1, w: 110 });
  m.val(750, 660, { label: 'Leakage, supply pump', fn: (s) => y(s).slipS * 100, unit: '%', dec: 0, w: 170 });
  m.val(940, 660, { label: 'Leakage, circulating pump', fn: (s) => y(s).slipC * 100, unit: '%', dec: 0, w: 170 });
  m.val(750, 720, { label: 'Heater Δp', fn: (s) => y(s).dpHtr, unit: 'bar', dec: 2, w: 110 });
  m.val(875, 720, { label: 'Across the pump', fn: (s) => y(s).dpC, unit: 'bar', dec: 2, w: 110 });
  m.val(1000, 720, { label: 'Heater', fn: (s) => fo(s).heatQ / 1000, unit: 'kW', dec: 0, w: 110 });
  m.lamp(758, 792, { label: 'RELIEF VALVE OF THE CIRCULATING PUMP OPEN', color: 'red', fn: (s) => !!y(s).relief });
  m.lamp(758, 820, { label: 'GAS AT THE SUCTION OF THE CIRCULATING PUMP', color: 'red', fn: (s) => y(s).carry > 0.02 || y(s).gas / FS.vBox > 0.1 });
  m.lamp(758, 848, { label: 'DEAERATING VALVE BLOWING', color: 'amber', fn: (s) => y(s).vent > 2e-5 });

  // ------------------------------------------------------------------ record and notes
  m.box(1140, 560, 440, 320, 'VENTING BOX AND ENGINE, LAST FIVE MINUTES');
  const RX0 = 1180, RX1 = 1560, RS = 300, RY0 = 740, RY1 = 600, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 10)) / 10;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 10; v += 2) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  m.el('line', { x1: RX0, x2: RX1, y1: rpy(5.5), y2: rpy(5.5), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' }); m.el('line', { x1: RX0, x2: RX1, y1: rpy(3), y2: rpy(3), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' });
  m.text(RX0 + 6, RY1 + 14, 'bar · green: at the engine · blue: venting box', { cls: 'gnum' });
  const lE = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lB = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.6 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 0.5) return;
    H.push({ t: s.t, a: fo(s).eng.p, b: y(s).pBox }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lE.setAttribute('points', pts('a')); lB.setAttribute('points', pts('b'));
  });
  m.text(1160, 772, 'Supply pressure low with the pump delivering: control valve passing, or', { cls: 'gnum' });
  m.text(1160, 788, 'the filter or flow meter holding it back (open the by-pass). Pressure at the', { cls: 'gnum' });
  m.text(1160, 804, 'engine low with good supply pressure: too little surplus from the', { cls: 'gnum' });
  m.text(1160, 820, 'circulating pump (wear, thin oil, gas) or its relief valve open (fine filter).', { cls: 'gnum' });
  m.text(1160, 842, 'Gas in the box and a swinging pressure: vent by hand, find where the gas', { cls: 'gnum' });
  m.text(1160, 858, 'comes from. Distillate: heater steam off, cooler in line.', { cls: 'gnum' });
  return m;
}
