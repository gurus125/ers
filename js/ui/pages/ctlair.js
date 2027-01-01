// Control air in detail: reducing station with duty, stand-by and emergency supply, filter, drier and
// dew point against the coldest line, receiver with safety valve, water in the low points of the lines,
// the pneumatic control valves with what their controllers ask and what they really do, and what the
// plant loses as the pressure goes.
import { Mimic } from '../svg.js';
import { CA, strokeTime } from '../../models/ctlair.js';
import { clamp, fmt } from '../../core/util.js';

export function ctlair(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, a = (s) => s.air, c = (s) => s.air.ca;
  m.title('Control Air', 'Reducing station: duty, stand-by and emergency supply · filter · drier and dew point · receiver · water in the lines · what every pneumatic valve does without air');

  // ------------------------------------------------------------------ supply
  m.box(20, 80, 560, 330, 'REDUCING STATION');
  m.val(40, 160, { label: 'Starting air main', fn: (s) => a(s).pMain, unit: 'bar', w: 110 });
  m.pipe([[150, 180], [250, 180]], 'air', (s) => c(s).q1 + c(s).q2 > 0); m.valve(200, 180, 'airCtl', { label: 'Inlet', name: 'Control air reducing station inlet' });
  m.pipe([[250, 130], [250, 230]], 'air', (s) => c(s).q1 + c(s).q2 > 0);
  m.pipe([[250, 130], [520, 130], [520, 180]], 'air', (s) => c(s).q1 > 0); m.valve(310, 130, 'caRv1', { label: 'No.1 isolating', name: 'Isolating valve of No.1 control air reducing valve' });
  m.box(382, 114, 76, 32, '7.0 bar', { cls: 'dark', labelY: 135 }); m.text(420, 106, 'No.1 DUTY', { cls: 'gnum', anchor: 'middle' });
  m.pipe([[250, 230], [520, 230], [520, 180]], 'air', (s) => c(s).q2 > 0); m.valve(310, 230, 'caRv2', { label: 'No.2 isolating', name: 'Isolating valve of No.2 control air reducing valve' });
  m.box(382, 214, 76, 32, '6.5 bar', { cls: 'dark', labelY: 235 }); m.text(420, 206, 'No.2 STAND-BY', { cls: 'gnum', anchor: 'middle' });
  m.val(40, 310, { label: 'Emergency air receiver', fn: (s) => a(s).pEm, unit: 'bar', w: 110 });
  m.pipe([[150, 330], [520, 330], [520, 230]], 'air', (s) => c(s).q3 > 0); m.valve(310, 330, 'caEm', { label: 'Emergency supply', name: 'Control air emergency supply valve' });
  m.box(382, 314, 76, 32, '6.0 bar', { cls: 'dark', labelY: 335 }); m.text(420, 306, 'EMERGENCY', { cls: 'gnum', anchor: 'middle' });
  m.lamp(476, 112, { label: '', color: 'green', fn: (s) => c(s).rv === 1 });
  m.lamp(476, 212, { label: '', color: 'amber', fn: (s) => c(s).q2 > 0 });
  m.lamp(476, 312, { label: '', color: 'amber', fn: (s) => c(s).q3 > 0 });
  m.dyn(40, 384, (s) => (c(s).rv === 1 ? (c(s).q2 > 0 ? 'Supplied by both reducing valves: large consumption' : 'Supplied by No.1 reducing valve') : c(s).rv === 2 ? 'Supplied by the STAND-BY reducing valve' : c(s).rv === 3 ? 'Supplied from the EMERGENCY air receiver' : 'NO SUPPLY: the receiver is being emptied'), { cls: 'mid' });

  // ------------------------------------------------------------------ filter, drier, receiver
  m.box(600, 80, 640, 330, 'FILTER · DRIER · RECEIVER');
  m.pipe([[520, 180], [625, 180]], 'air', (s) => c(s).qIn > 0);
  m.box(625, 150, 110, 60, 'FILTER', { cls: 'dark', labelY: 185 });
  m.val(628, 240, { label: 'Pressure loss', fn: (s) => c(s).dpF, unit: 'bar', dec: 2, w: 104, alarm: 'AIR-CTL-DP' });
  m.val(628, 296, { label: 'Element loaded', fn: (s) => Math.max(c(s).filt, s.f.ca_filter || 0) * 100, unit: '%', dec: 0, w: 104 });
  m.pipe([[735, 180], [790, 180]], 'air', (s) => c(s).qIn > 0);
  m.box(790, 150, 120, 60, 'DRIER', { cls: 'dark', labelY: 185 });
  m.lamp(800, 132, { label: 'RUNNING', color: 'green', fn: (s) => s.el.bus.live && !s.f.ctl_drier });
  m.val(793, 240, { label: 'Dew point', fn: (s) => a(s).dew, unit: '°C', w: 114, alarm: 'AIR-CTL-DEW' });
  m.val(793, 296, { label: 'Coldest line', fn: (s) => c(s).tLine, unit: '°C', w: 114 });
  m.pipe([[910, 180], [970, 180]], 'air', (s) => c(s).qIn > 0);
  m.tank(970, 120, 100, 190, { label: 'RECEIVER', level: (s) => clamp(a(s).pCtl / CA.sv, 0, 1), text: (s) => fmt(a(s).pCtl, 2) + ' bar', kind: 'air' });
  m.val(1095, 130, { label: 'Control air', fn: (s) => a(s).pCtl, unit: 'bar', dec: 2, w: 120, alarm: 'AIR-CTL-L' });
  m.val(1095, 186, { label: 'Supply', fn: (s) => c(s).qIn * 3600, unit: 'kg/h', w: 120 });
  m.val(1095, 242, { label: 'Consumption', fn: (s) => c(s).q * 3600, unit: 'kg/h', w: 120 });
  m.lamp(1101, 312, { label: 'SAFETY VALVE', color: 'red', fn: (s) => !!c(s).sv });
  m.dyn(625, 384, (s) => (a(s).pCtl > CA.set1 + 0.3 ? 'Pressure above the setting: a reducing valve is not shutting tight' : c(s).dpF > CA.dpAl ? 'Filter choked: the valves are open and the air does not get through' : c(s).qIn < c(s).q - 1e-4 ? 'More is taken than supplied: the pressure is falling' : c(s).q > 2 * CA.base ? 'Consumption far above normal: a leak' : 'Pressure steady'), { cls: 'gnum' });

  // ------------------------------------------------------------------ what the plant loses
  m.box(1260, 80, 320, 330, 'MAIN ENGINE AND PLANT');
  const two = !!m.sim.s.ms;
  if (two) { m.text(1280, 140, 'The clutches and the pitch are worked by oil, not by air:', { cls: 'gnum' }); m.text(1280, 156, 'an engine that runs goes on running without control air.', { cls: 'gnum' }); m.text(1280, 172, 'Remote starting needs it, local starting does not.', { cls: 'gnum' }); }
  else { m.val(1280, 130, { label: 'Exhaust valve air spring', fn: (s) => c(s).spring, unit: 'bar', dec: 2, w: 140, alarm: 'ME-ASPR' }); m.text(1436, 150, 'slow-down', { cls: 'gnum' }); m.text(1436, 166, `below ${fmt(CA.pSpring, 1)} bar`, { cls: 'gnum' }); }
  m.lamp(1286, 212, { label: 'MAIN ENGINE START BLOCKED', color: 'amber', fn: (s) => a(s).pCtl < CA.pStart });
  m.lamp(1286, 240, { label: 'INERT GAS VALVES SHUT', color: 'amber', fn: (s) => a(s).pCtl <= 4.5 });
  m.lamp(1286, 268, { label: 'CONTROL VALVES SLUGGISH', color: 'amber', fn: (s) => a(s).pCtl < CA.pFull || c(s).slug >= 0.02 });
  m.lamp(1286, 296, { label: 'CONTROL AIR LOST', color: 'red', fn: (s) => !!c(s).lost });
  m.text(1280, 340, two ? 'Below 5.5 bar no start from the bridge or the control' : 'Below 5.5 bar no start, below 4.5 bar at the air spring', { cls: 'gnum' });
  m.text(1280, 356, two ? 'room, below 3.5 bar the valves get slow, below' : 'a slow-down, below 3.5 bar the valves get slow, below', { cls: 'gnum' });
  m.text(1280, 372, '2 bar their springs take them to the safe position.', { cls: 'gnum' });

  // ------------------------------------------------------------------ record
  m.box(20, 430, 560, 450, two ? 'CONTROL AIR, LAST TWENTY MINUTES' : 'CONTROL AIR AND AIR SPRING, LAST TWENTY MINUTES');
  const RX0 = 70, RX1 = 560, RS = 1200, RY0 = 840, RY1 = 470, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 9)) / 9;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 9; v += 1) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  for (const v of two ? [CA.pStart, CA.pDead] : [CA.pStart, CA.pSpring, CA.pDead]) m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#a33', 'stroke-dasharray': '6 5' });
  m.text(RX0, RY0 + 18, two ? 'green: control air, bar · red: remote start blocked 5.5, valves lost 2' : 'green: control air, bar · blue: air spring · red: start block 5.5, slow-down 4.5, valves lost 2', { cls: 'gnum' });
  const lP = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lS = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.2 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 2) return;
    H.push({ t: s.t, a: a(s).pCtl, b: c(s).spring }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lP.setAttribute('points', pts('a')); if (!two) lS.setAttribute('points', pts('b'));
  });

  // ------------------------------------------------------------------ water in the lines
  m.box(600, 430, 360, 220, 'WATER IN THE LINES');
  m.val(620, 480, { label: 'In the low points', fn: (s) => c(s).wet * 1000, unit: 'g', dec: 0, w: 130 });
  m.val(790, 480, { label: 'Stroke of a valve', fn: (s) => Math.min(999, strokeTime(a(s).pCtl, c(s).slug >= 0.02 ? c(s).slug : 0)), unit: 's', dec: 0, w: 130 });
  m.button(620, 546, 200, 32, 'DRAIN THE LOW POINTS', () => sim.set('air.ca.drainReq', 1, 'Control air: low points of the lines drained'));
  m.dyn(840, 568, (s) => (c(s).drainN ? `drained ${c(s).drainN}×` : ''), { cls: 'gnum' });
  m.dyn(620, 610, (s) => (a(s).dew > c(s).tLine && a(s).pCtl > 1 ? 'Dew point above the coldest line: water is collecting' : c(s).slug >= 0.02 ? 'Water in the low points: the valves stick and are slow' : 'Lines dry'), { cls: 'gnum' });
  m.dyn(620, 630, (s) => (c(s).slug >= 0.02 && a(s).dew <= c(s).tLine ? 'Dry air takes it out within hours, draining at once' : ''), { cls: 'gnum' });

  // ------------------------------------------------------------------ notes
  [['Pressure falling with the starting air receivers full: look at the', 'reducing station first. Which valve supplies, is the stand-by', 'valve open, what does the filter lose?'],
    ['The stand-by valve is set half a bar lower. It takes over by', 'itself, but only if its isolating valve is open.'],
    ['Emergency supply: from the emergency air receiver, which is', 'small. Top it up, and find the fault meanwhile.'],
    ['Never shut a valve on a reducing valve that is in service', 'without knowing what supplies the plant instead.']].reduce((y, p) => { p.forEach((l, i) => m.text(612, y + i * 16, l, { cls: 'gnum' })); return y + p.length * 16 + 9; }, 684);

  // ------------------------------------------------------------------ the pneumatic control valves
  m.box(980, 430, 600, 450, 'PNEUMATIC CONTROL VALVES');
  m.text(1000, 474, 'Valve', { cls: 'note' }); m.text(1300, 474, 'asked', { cls: 'note', anchor: 'end' }); m.text(1380, 474, 'is', { cls: 'note', anchor: 'end' }); m.text(1410, 474, 'without air', { cls: 'note' });
  const rows = [['lt', 'LT cooling water temperature', 'full cooling'], ['ht', 'Jacket water temperature', 'full cooling'], ['lo', 'Lubricating oil temperature', 'full cooling'], ['visc', 'Fuel oil heater steam (viscosity)', 'steam shut'], ['fw', 'Boiler feed water', 'stays as it is']].filter(([k]) => !two || (k !== 'ht' && k !== 'lo'));
  rows.forEach(([k, name, fail], i) => {
    const y = 510 + i * 40;
    m.text(1000, y, name, { cls: 'gnum' });
    m.dyn(1300, y, (s) => (c(s).dem[k] === undefined ? '' : fmt(c(s).dem[k] * 100, 0) + ' %'), { cls: 'gnum', anchor: 'end' });
    m.dyn(1380, y, (s) => (c(s).pos[k] === undefined ? '' : fmt(c(s).pos[k] * 100, 0) + ' %'), { cls: 'gnum', anchor: 'end' });
    m.text(1410, y, fail, { cls: 'gnum' });
    m.lamp(1552, y - 5, { label: '', color: 'amber', fn: (s) => c(s).dem[k] !== undefined && Math.abs(c(s).dem[k] - c(s).pos[k]) > 0.03 });
  });
  m.text(1000, 724, 'A lamp shows a valve that is not where its controller wants it.', { cls: 'gnum' });
  m.val(1000, 760, { label: 'LT water to the coolers', fn: (s) => s.lt.tSup, unit: '°C', w: 130 });
  if (two) { m.val(1150, 760, { label: 'Boiler level', fn: (s) => s.stm.level, unit: '%', dec: 0, w: 130 }); m.text(1000, 660, 'The thermostats of the main engines (HT water, lubricating oil) and of the gear are', { cls: 'gnum' }); m.text(1000, 676, 'self-acting: wax elements, no air.', { cls: 'gnum' }); }
  else { m.val(1150, 760, { label: 'Jacket water outlet', fn: (s) => s.ht.tOut, unit: '°C', w: 130 }); m.val(1300, 760, { label: 'Lubricating oil inlet', fn: (s) => s.lo.tIn, unit: '°C', w: 130 }); }
  m.val(two ? 1300 : 1450, 760, { label: 'Fuel viscosity', fn: (s) => s.fo.viscMeas, unit: 'cSt', w: 110 });
  m.text(1000, 846, two ? 'The remote start of the main engine and the inert gas plant also work on this air.' : 'The main engine start, the inert gas plant and the back-flushing lubricating oil', { cls: 'gnum' }); if (!two) m.text(1000, 862, 'filter also work on this air.', { cls: 'gnum' });
  return m;
}
