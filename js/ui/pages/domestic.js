// Domestic fresh water: hydrophore with its air cushion, steriliser, hot water calorifier.
import { Mimic } from '../svg.js';
import { DW, dayProfile, levelAtCutOut } from '../../models/domestic.js';
import { clamp, fmt } from '../../core/util.js';

export function domestic(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui), d = (s) => s.dw;
  const tog = (x, y, w, h, label, path, v, name, color = 'green') => m.button(x, y, w, h, label, () => sim.set(path, v, name), { active: (s) => sim.get(path) === v, color });
  m.title('Domestic Fresh Water', 'Hydrophore with air cushion and two pumps · ultraviolet steriliser · hot water calorifier with steam coil and electric heater');

  // ============================ hydrophore ============================
  m.box(20, 80, 800, 440, 'HYDROPHORE');
  const flow1 = (s) => s.m.fwhp.on && s.fw.tank > 1, flow2 = (s) => s.m.fwhp2.on && s.fw.tank > 1, use = (s) => d(s).q > 0.005;
  m.tank(40, 300, 130, 110, { label: 'FW TANK', level: (s) => s.fw.tank / 200, text: (s) => fmt(s.fw.tank, 1) + ' m³', kind: 'fw' });
  m.val(40, 450, { label: 'pH of the tank water', fn: (s) => s.fw.ph, dec: 1, w: 110 });
  m.pipe([[170, 360], [230, 360]], 'fw', (s) => flow1(s) || flow2(s));
  m.pipe([[230, 360], [230, 290], [283, 290]], 'fw', flow1); m.pipe([[317, 290], [400, 290], [400, 360]], 'fw', flow1);
  m.pipe([[230, 360], [230, 430], [283, 430]], 'fw', flow2); m.pipe([[317, 430], [400, 430], [400, 360]], 'fw', flow2);
  m.pipe([[400, 360], [470, 360]], 'fw', (s) => flow1(s) || flow2(s));
  m.pump(300, 290, 'fwhp', { label: 'Pump No.1', ly: -26 });
  m.pump(300, 430, 'fwhp2', { label: 'Pump No.2', ly: 36 });
  m.tank(470, 190, 120, 270, { label: 'HYDROPHORE', level: (s) => d(s).level, text: (s) => fmt(d(s).level * 100, 0) + ' % water', kind: 'fw' });
  m.text(530, 228, 'air', { cls: 'devlabel', anchor: 'middle' });
  // air cushion: charging and venting
  m.pipe([[500, 112], [500, 190]], 'air', (s) => s.v.dwAir && s.air.pMain > s.fw.p, { thin: true });
  m.valve(500, 150, 'dwAir', { rot: 90, label: 'Air charging', lx: -92, ly: 4, name: 'Hydrophore air charging valve' });
  m.text(512, 120, `WORKING AIR ${DW.pAir} bar`, { cls: 'devlabel' });
  m.pipe([[560, 190], [560, 150], [690, 150]], 'air', (s) => s.v.dwVent && s.fw.p > 0.1, { thin: true });
  m.valve(650, 150, 'dwVent', { label: 'Vent', ly: -18, name: 'Hydrophore air vent valve' });
  m.gauge(700, 250, 50, { min: 0, max: 10, unit: 'bar', label: 'PRESSURE', fn: (s) => s.fw.p, zones: [[DW.pIn, DW.pOut, 'green'], [DW.pRelief, 10, 'red']] });
  m.val(645, 350, { label: 'Pressure', fn: (s) => s.fw.p, unit: 'bar', dec: 2, w: 110, alarm: ['FW-HYD-PL', 'FW-HYD-PH'] });
  m.val(645, 400, { label: 'Pump starts per hour', fn: (s) => d(s).sph, dec: 0, w: 110, alarm: 'FW-HYD-CYC' });
  m.val(645, 450, { label: 'Pump delivery', fn: (s) => d(s).qIn * 60, unit: 'l/min', dec: 0, w: 110, alarm: 'FW-HYD-RUN' });
  m.pipe([[590, 440], [620, 440], [620, 490], [800, 490], [800, 180], [900, 180]], 'fw', use);
  // control
  m.text(40, 118, 'DUTY PUMP', { cls: 'vlabel' });
  tog(40, 124, 84, 32, 'MANUAL', 'dw.sel', 0, 'Hydrophore pumps: MANUAL', 'amber');
  tog(128, 124, 70, 32, 'No.1', 'dw.sel', 1, 'Hydrophore: pump 1 duty, pump 2 stand-by'); tog(202, 124, 70, 32, 'No.2', 'dw.sel', 2, 'Hydrophore: pump 2 duty, pump 1 stand-by');
  m.lamp(52, 184, { label: 'Pressure switch: duty pump called', fn: (s) => d(s).sel && d(s).run, color: 'green' });
  m.lamp(52, 212, { label: 'Stand-by pump called', fn: (s) => d(s).sel && d(s).sb, color: 'amber' });
  m.text(40, 244, `Cut-in ${DW.pIn} bar · cut-out ${DW.pOut} bar · stand-by ${DW.pStby} bar`, { cls: 'note' });
  m.text(40, 262, `Safety valve ${DW.pRelief} bar`, { cls: 'note' });

  // ============================ cold water, steriliser ============================
  m.box(840, 80, 740, 200, 'COLD WATER');
  m.box(900, 160, 150, 40, '', { cls: 'dark' }); m.text(975, 185, 'UV STERILISER', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1050, 180], [1540, 180]], 'fw', use);
  m.text(1540, 166, 'ACCOMMODATION · GALLEY · ENGINE ROOM', { cls: 'devlabel', anchor: 'end' });
  tog(900, 212, 60, 28, 'ON', 'dw.uv', 1, 'Fresh water steriliser ON'); tog(964, 212, 60, 28, 'OFF', 'dw.uv', 0, 'Fresh water steriliser OFF', 'amber');
  m.val(1080, 220, { label: 'UV intensity', fn: (s) => d(s).uvI, unit: '%', dec: 0, w: 100, alarm: 'FW-UV' });
  m.val(1195, 220, { label: 'Lamp hours', fn: (s) => d(s).uvH, unit: 'h', dec: 0, w: 100 });
  m.val(1330, 220, { label: 'Consumption', fn: (s) => d(s).q * 60, unit: 'l/min', dec: 1, w: 110 });
  m.val(1455, 220, { label: 'Since midnight', fn: (s) => d(s).day, unit: 'm³', dec: 2, w: 110 });
  m.dyn(1080, 118, (s) => `Ship's time ${String(Math.floor(s.clock / 3600)).padStart(2, '0')}:${String(Math.floor((s.clock % 3600) / 60)).padStart(2, '0')} · demand ${fmt(dayProfile(s.clock) * 100, 0)} % of the daily mean`, { cls: 'note' });

  // ============================ hot water ============================
  m.box(840, 295, 740, 225, 'HOT WATER');
  const circ = (s) => !!s.m.hwcp.on;
  m.pipe([[860, 180], [860, 480], [900, 480]], 'fw', (s) => use(s) && s.fw.p > 0.2, { thin: true });
  m.tank(900, 350, 100, 150, { label: 'CALORIFIER', level: () => 1, text: (s) => fmt(d(s).tCal, 1) + ' °C', kind: 'ht' });
  m.pipe([[950, 350], [950, 325], [1330, 325], [1330, 400]], 'ht', (s) => circ(s) || use(s));
  m.text(1090, 317, 'HOT WATER MAIN', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1330, 400], [1330, 470], [1187, 470]], 'ht', circ, { thin: true }); m.pipe([[1153, 470], [1000, 470]], 'ht', circ, { thin: true });
  m.pump(1170, 470, 'hwcp', { label: 'Circulating pump', ly: 36, r: 15, rot: 180 });
  m.val(1030, 352, { label: 'Calorifier', fn: (s) => d(s).tCal, unit: '°C', w: 100, alarm: ['HW-TL', 'HW-TH'] });
  m.val(1030, 402, { label: 'Set point', fn: (s) => d(s).sp, unit: '°C', dec: 0, w: 100, set: () => ui.numPopup('Hot water set point', 'dw.sp', { min: 45, max: 75, unit: '°C' }) });
  m.valve(1290, 416, 'dwStm', { label: 'Steam', ly: -18, name: 'Steam to the calorifier' });
  m.val(1150, 352, { label: 'Steam valve', fn: (s) => d(s).vStm * 100, unit: '%', dec: 0, w: 100 });
  m.val(1150, 402, { label: 'Heat from steam', fn: (s) => d(s).qStm / 1000, unit: 'kW', w: 100 });
  m.val(1355, 352, { label: 'Return', fn: (s) => d(s).tLoop, unit: '°C', w: 100, alarm: 'HW-RET-TL' });
  m.text(1470, 346, 'ELECTRIC HEATER', { cls: 'vlabel' });
  tog(1470, 352, 50, 28, 'AUTO', 'dw.elh', 1, 'Calorifier electric heater AUTO'); tog(1524, 352, 46, 28, 'OFF', 'dw.elh', 0, 'Calorifier electric heater OFF', 'amber');
  m.lamp(1482, 402, { label: 'Heater on', fn: (s) => s.m.hwh.on, color: 'green' });
  m.text(1355, 440, 'The electric heater cuts in 7 K below the', { cls: 'note' }); m.text(1355, 458, 'set point: steam has the priority.', { cls: 'note' });
  m.text(1355, 490, 'Usual practice: store at 60 °C or more.', { cls: 'note' });

  // ============================ air cushion ============================
  m.box(20, 535, 1560, 350, 'AIR CUSHION OF THE HYDROPHORE');
  const x0 = 90, y0 = 575, W = 640, H = 250, PM = 9;
  const X = (lv) => x0 + clamp(lv, 0, 1) * W, Y = (p) => y0 + H - (clamp(p, 0, PM) / PM) * H;
  m.el('rect', { x: x0, y: y0, width: W, height: H, class: 'barbg' });
  for (let l = 0; l <= 10; l++) { m.el('line', { x1: X(l / 10), x2: X(l / 10), y1: y0, y2: y0 + H, stroke: '#1f2b37' }); if (l % 2 === 0) m.text(X(l / 10), y0 + H + 16, String(l * 10), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 0; p <= PM; p++) { m.el('line', { x1: x0, x2: x0 + W, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(x0 - 6, Y(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  m.text(x0 + W / 2, y0 + H + 34, 'water in the vessel %', { cls: 'note', anchor: 'middle' }); m.text(x0 - 44, y0 - 8, 'bar', { cls: 'note' });
  for (const [p, name, col] of [[DW.pIn, 'cut-in', '#34d17a'], [DW.pOut, 'cut-out', '#34d17a'], [DW.pStby, 'stand-by', '#ffb347'], [DW.pRelief, 'safety valve', '#ff7a6b']]) {
    m.el('line', { x1: x0, x2: x0 + W, y1: Y(p), y2: Y(p), stroke: col, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: 0.8 });
    m.text(x0 + 6, Y(p) - 4, name, { cls: 'gnum' });
  }
  const boyle = (pV) => { let s = ''; for (let i = 0; i <= 199; i++) { const lv = i / 200, p = pV / (DW.V * (1 - lv)) - 1.013; if (p > PM) break; if (p >= 0) s += `${X(lv)},${Y(p)} `; } return s; };
  m.el('polyline', { points: boyle(DW.pV), fill: 'none', stroke: '#8fa3b8', 'stroke-width': 1.2, 'stroke-dasharray': '5 4' });
  const cur = m.el('polyline', { fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 });
  const band = m.el('rect', { y: Y(DW.pOut), height: Y(DW.pIn) - Y(DW.pOut), fill: '#34d17a', opacity: 0.22 });
  const dot = m.el('circle', { r: 6, fill: '#ffb347', stroke: '#0c131b' });
  const lvAt = (pV, p) => clamp(1 - pV / ((p + 1.013) * DW.V), 0, 1);
  let lastPV = -1;
  m.on((s) => {
    const D = d(s);
    if (Math.abs(D.pV - lastPV) > 0.004) { cur.setAttribute('points', boyle(D.pV)); lastPV = D.pV; const a = X(lvAt(D.pV, DW.pIn)), b = X(lvAt(D.pV, DW.pOut)); band.setAttribute('x', a); band.setAttribute('width', Math.max(0, b - a)); }
    dot.setAttribute('cx', X(D.level)); dot.setAttribute('cy', Y(s.fw.p));
  });
  m.text(x0 + W + 30, y0 + 6, 'Dashed curve: correct air charge. Blue curve: the air in the vessel now (Boyle: pressure × air volume constant).', { cls: 'note' });
  m.text(x0 + W + 30, y0 + 24, 'Green band: the water the cushion delivers between two pump starts.', { cls: 'note' });
  const usable = (s) => (lvAt(d(s).pV, DW.pOut) - lvAt(d(s).pV, DW.pIn)) * DW.V * 1000;
  m.val(x0 + W + 30, y0 + 66, { label: 'Air charge', fn: (s) => (d(s).pV / DW.pV) * 100, unit: '%', dec: 0, w: 120 });
  m.val(x0 + W + 170, y0 + 66, { label: 'Level at the cut-out', fn: (s) => levelAtCutOut(d(s).pV) * 100, unit: '%', dec: 0, w: 120 });
  m.val(x0 + W + 310, y0 + 66, { label: 'Water per cycle', fn: usable, unit: 'l', dec: 0, w: 120 });
  m.val(x0 + W + 450, y0 + 66, { label: 'Time between starts', fn: (s) => (d(s).q > 0.004 ? clamp(usable(s) / d(s).q / 60, 0, 999) : 999), unit: 'min', dec: 1, w: 120 });
  const note = ['Correct charge: the vessel is 65–75 % full when the duty pump stops at the cut-out pressure.',
    'Air lost (vessel nearly full of water): the pump starts every few seconds; the motor overheats and trips.',
    'To restore: open the air charging valve; the air pushes the water down while the consumers draw it off.',
    'Close the valve when the level at the cut-out is right. Too much air: the vessel runs empty before the',
    'pump is called and air blows into the main; release the surplus through the vent.'];
  note.forEach((t, i) => m.text(x0 + W + 30, y0 + 130 + i * 20, t, { cls: 'note' }));
  m.dyn(x0 + W + 30, y0 + 250, (s) => { const D = d(s), l = levelAtCutOut(D.pV); return s.m.fwhp.trip || s.m.fwhp2.trip ? 'A pump motor has tripped: reset its starter after finding the cause' : l > 0.82 ? 'Air cushion too small' : l < 0.5 ? 'Too much air in the vessel' : 'Air cushion correct'; }, { cls: 'mid' });
  return m;
}
