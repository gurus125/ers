// Jacket cooling water system in detail: the expansion tank with the record of its level beside
// the water temperature, the pressures from the tank down to the pumps and up to the cylinder
// covers with the boiling point there, the deaerating tank with gas alarm and vent cocks, and the
// outlet temperature of each cylinder with its fuel cut-out.
import { Mimic } from '../svg.js';
import { JW, staticP } from '../../models/jacket.js';
import { clamp, fmt } from '../../core/util.js';

export function jwsys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, ht = (s) => s.ht;
  m.title('Jacket Water: Expansion Tank, Pressure & Gas', 'Level against temperature · static pressure and boiling point at the covers · gas and air in the water · vent cocks');
  const pumping = (s) => s.m.jwp1.on || s.m.jwp2.on || s.m.php.on;
  const tMean = (s) => (JW.vEng * ht(s).tOut + JW.vPipe * ht(s).tIn) / (JW.vEng + JW.vPipe);

  // ------------------------------------------------------------------ expansion tank
  m.box(20, 80, 500, 800, 'EXPANSION TANK AND WATER IN THE SYSTEM');
  m.tank(50, 130, 150, 170, { label: 'JCW EXPANSION TANK', level: (s) => ht(s).exp, text: (s) => `${fmt(ht(s).exp * 100, 0)} %`, kind: 'ht' });
  for (const [p, t, c] of [[0.95, 'high', '#7a5a1e'], [0.3, 'low', '#7a5a1e']]) { const y = 130 + 170 * (1 - p); m.el('line', { x1: 200, x2: 214, y1: y, y2: y, stroke: c, 'stroke-width': 1.6 }); m.text(218, y + 4, t, { cls: 'gnum' }); }
  m.text(218, 134, 'overflow', { cls: 'gnum' });
  m.pipe([[125, 300], [125, 345]], 'ht', null, { thin: true }); m.text(135, 338, 'to the pump suction', { cls: 'gnum' });
  m.valve(330, 190, 'htMake', { label: 'Make-up', ly: -18, name: 'JCW expansion tank make-up' }); m.pipe([[200, 190], [300, 190]], 'ht', (s) => s.v.htMake && s.fw.p > 2, { thin: true }); m.pipe([[360, 190], [430, 190]], 'ht', (s) => s.v.htMake && s.fw.p > 2, { thin: true });
  m.text(430, 176, 'fresh water', { cls: 'gnum', anchor: 'end' });
  m.val(300, 250, { label: 'Level', fn: (s) => ht(s).exp * 100, unit: '%', dec: 1, w: 95, alarm: ['ME-JW-EXP', 'ME-JW-EXPH'] });
  m.val(405, 250, { label: 'Water, mean', fn: tMean, unit: '°C', dec: 1, w: 95 });
  m.val(300, 312, { label: 'Engine inlet', fn: (s) => ht(s).tIn, unit: '°C', dec: 1, w: 95 });
  m.val(405, 312, { label: 'Engine outlet', fn: (s) => ht(s).tOut, unit: '°C', dec: 1, w: 95, alarm: ['ME-JW-TH', 'ME-JW-THH', 'ME-JW-TL'] });
  m.lamp(58, 380, { label: 'WATER AT THE OVERFLOW', color: 'amber', fn: (s) => ht(s).exp > 0.995 });
  // record: level and mean temperature
  const X0 = 70, X1 = 500, SPAN = 1800, tx = (age) => X1 - (X1 - X0) * clamp(age / SPAN, 0, 1);
  const chart = (y0, y1, lo, hi, step, unit) => {
    const py = (v) => y0 - (y0 - y1) * (clamp(v, lo, hi) - lo) / (hi - lo);
    m.el('rect', { x: X0, y: y1, width: X1 - X0, height: y0 - y1, fill: '#0b1118', stroke: '#3a4857' });
    for (let v = lo; v <= hi + 1e-9; v += step) { m.el('line', { x1: X0, x2: X1, y1: py(v), y2: py(v), stroke: '#1d2a36' }); m.text(X0 - 6, py(v) + 4, v.toFixed(0), { cls: 'gnum', anchor: 'end' }); }
    for (let a = 0; a <= SPAN; a += 600) m.el('line', { x1: tx(a), x2: tx(a), y1: y1, y2: y0, stroke: '#1d2a36' });
    m.text(X0 + 6, y1 + 14, unit, { cls: 'gnum' });
    return py;
  };
  const pyL = chart(590, 430, 0, 100, 20, '% level'), pyT = chart(770, 620, 20, 100, 20, '°C water, mean');
  for (let a = 0; a <= SPAN; a += 600) m.text(tx(a), 786, a ? `−${a / 60} min` : 'now', { cls: 'gnum', anchor: a ? 'middle' : 'end' });
  for (const v of [30, 95]) m.el('line', { x1: X0, x2: X1, y1: pyL(v), y2: pyL(v), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' });
  const line = (color) => m.el('polyline', { points: '', fill: 'none', stroke: color, 'stroke-width': 1.8 });
  const lL = line('#35b8ff'), lT = line('#ffb347');
  m.text(40, 816, 'The level follows the temperature: about a tenth of the tank from cold to working', { cls: 'gnum' });
  m.text(40, 832, 'temperature. Falling at steady temperature: water is being lost. Rising or swinging at', { cls: 'gnum' });
  m.text(40, 848, 'steady temperature: gas, air or steam is taking the place of water in the system.', { cls: 'gnum' });

  // ------------------------------------------------------------------ pressures and boiling
  m.box(530, 80, 520, 800, 'PRESSURE AND BOILING POINT AT THE COVERS');
  // elevation sketch
  const EX = 600, yPump = 400, sc = 36, yAt = (h) => yPump - h * sc;
  m.el('line', { x1: EX, x2: EX, y1: yAt(JW.hTank + JW.hLvl), y2: yPump, stroke: '#6f8194', 'stroke-width': 3 });
  m.el('rect', { x: EX - 30, y: yAt(JW.hTank + JW.hLvl), width: 60, height: JW.hLvl * sc, fill: '#232f3c', stroke: '#6f8194', 'stroke-width': 1.6 }); m.text(EX + 40, yAt(JW.hTank + 0.4), `tank, ${JW.hTank} m above the pumps`, { cls: 'gnum' });
  m.el('rect', { x: EX - 44, y: yAt(JW.hCover) - 10, width: 88, height: 20, fill: '#3a2f2f', stroke: '#9f6b6b', 'stroke-width': 1.6 }); m.text(EX + 54, yAt(JW.hCover) + 4, `cylinder covers, ${JW.hCover} m`, { cls: 'gnum' });
  m.el('circle', { cx: EX, cy: yPump, r: 13, fill: '#232f3c', stroke: '#6f8194', 'stroke-width': 1.6 }); m.text(EX + 24, yPump + 4, 'pumps', { cls: 'gnum' });
  m.val(820, 120, { label: 'Static, at the pumps', fn: (s) => staticP(ht(s).exp), unit: 'bar', dec: 2, w: 150 });
  m.val(820, 180, { label: 'Added by the pumps', fn: (s) => ht(s).dp, unit: 'bar', dec: 2, w: 150 });
  m.val(820, 240, { label: 'Engine inlet', fn: (s) => ht(s).p, unit: 'bar', dec: 2, w: 150, alarm: 'ME-JW-PL' });
  m.val(820, 300, { label: 'At the covers', fn: (s) => ht(s).pCov, unit: 'bar', dec: 2, w: 150 });
  m.val(820, 360, { label: 'Boiling point there', fn: (s) => ht(s).tBoil, unit: '°C', dec: 0, w: 150 });
  m.val(550, 470, { label: 'Outlet temperature', fn: (s) => ht(s).tOut, unit: '°C', dec: 1, w: 140 });
  m.val(700, 470, { label: 'Margin to boiling', fn: (s) => ht(s).tBoil - ht(s).tOut, unit: 'K', dec: 0, w: 130 });
  m.val(840, 470, { label: 'Flow', fn: (s) => ht(s).q, unit: 'm³/h', dec: 0, w: 100 });
  m.val(950, 470, { label: 'Wetted', fn: (s) => ht(s).wet * 100, unit: '%', dec: 0, w: 85 });
  m.bar(550, 530, 480, 16, { horiz: true, min: 0, max: 60, fn: (s) => ht(s).tBoil - ht(s).tOut, warn: (s) => ht(s).tBoil - ht(s).tOut < 10 });
  m.text(550, 566, '0 K', { cls: 'gnum' }); m.text(1030, 566, '60 K margin', { cls: 'gnum', anchor: 'end' });
  m.lamp(558, 596, { label: 'STEAM IN THE COVERS', color: 'red', fn: (s) => ht(s).vap > 0.01 });
  m.lamp(800, 596, { label: 'AIR IN THE COVERS', color: 'amber', fn: (s) => ht(s).air > 0.02 });
  m.text(550, 640, 'Cylinder outlet temperatures, °C · fuel cut-out', { cls: 'gnum' });
  for (let i = 0; i < 6; i++) {
    m.text(590 + i * 80, 668, 'C' + (i + 1), { cls: 'devlabel', anchor: 'middle' });
    m.val(556 + i * 80, 676, { fn: (s) => s.me.cyl[i].tJw, dec: 1, w: 68 });
    m.button(556 + i * 80, 724, 68, 28, `CUT ${i + 1}`, () => sim.set(`me.cyl.${i}.cut`, sim.s.me.cyl[i].cut ? 0 : 1, `Cylinder ${i + 1} fuel cut-out`), { active: (s) => s.me.cyl[i].cut, color: 'red' });
  }
  m.text(550, 790, 'With a pump running the covers stand under the pump pressure and the water boils far', { cls: 'gnum' });
  m.text(550, 806, 'above 100 °C. Pumps stopped: only the height of the tank is left. Steam pushes water', { cls: 'gnum' });
  m.text(550, 822, 'out at the overflow and leaves the covers dry. A hot engine is cooled down slowly,', { cls: 'gnum' });
  m.text(550, 838, 'with the pump running and the engine turning at low load; never with cold water.', { cls: 'gnum' });

  // ------------------------------------------------------------------ gas and air
  m.box(1060, 80, 520, 800, 'DEAERATING TANK, GAS AND AIR');
  m.pipe([[1080, 250], [1180, 250]], 'ht', (s) => ht(s).flow > 2); m.pipe([[1300, 250], [1400, 250]], 'ht', (s) => ht(s).flow > 2);
  m.text(1080, 236, 'from the engine', { cls: 'gnum' }); m.text(1400, 236, 'to the cooler', { cls: 'gnum', anchor: 'end' });
  m.el('rect', { x: 1180, y: 170, width: 120, height: 130, rx: 10, fill: '#17222e', stroke: '#6f8194', 'stroke-width': 2 });
  m.text(1240, 318, 'DEAERATING TANK', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1240, 170], [1240, 130], [1400, 130]], 'air', (s) => ht(s).gasOut > 2e-6, { thin: true }); m.text(1410, 134, 'vent to the expansion tank', { cls: 'gnum' });
  const bub = []; for (let i = 0; i < 14; i++) bub.push(m.el('circle', { cx: 1195 + (i * 37) % 92, cy: 280, r: 3 + (i % 3), fill: 'none', stroke: '#cfe8ff', 'stroke-width': 1.3, visibility: 'hidden' }));
  m.on((s) => { const n = Math.round(14 * clamp(ht(s).gasOut / (6 * JW.gasAl), 0, 1)); bub.forEach((b, i) => { b.setAttribute('visibility', i < n ? 'visible' : 'hidden'); if (i < n) b.setAttribute('cy', 290 - ((s.t * (22 + 5 * (i % 4)) + i * 31) % 110)); }); });
  m.lamp(1088, 350, { label: 'GAS IN THE COOLING WATER', color: 'red', fn: (s) => ht(s).gasOut > JW.gasAl, alarm: 'ME-JW-GAS' });
  m.val(1080, 400, { label: 'Gas leaving the tank', fn: (s) => ht(s).gasOut * 60000, unit: 'l/min', dec: 1, w: 160 });
  m.val(1260, 400, { label: 'Engine inlet pressure', fn: (s) => ht(s).p, unit: 'bar', dec: 2, w: 160, alarm: 'ME-JW-PL' });
  // record of the pressure, five minutes
  const PX0 = 1110, PX1 = 1560, PS = 300, PY0 = 590, PY1 = 470, ptx = (age) => PX1 - (PX1 - PX0) * clamp(age / PS, 0, 1), ppy = (v) => PY0 - (PY0 - PY1) * clamp(v, 0, 4) / 4;
  m.el('rect', { x: PX0, y: PY1, width: PX1 - PX0, height: PY0 - PY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 4; v += 1) { m.el('line', { x1: PX0, x2: PX1, y1: ppy(v), y2: ppy(v), stroke: '#1d2a36' }); m.text(PX0 - 6, ppy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  m.text(PX0 + 6, PY1 + 14, 'bar, engine inlet, last five minutes', { cls: 'gnum' });
  m.el('line', { x1: PX0, x2: PX1, y1: ppy(1.8), y2: ppy(1.8), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' });
  const lPr = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 });
  const H = [], HP = [];
  m.on((s) => {
    if (HP.length && s.t < HP[HP.length - 1].t) { H.length = 0; HP.length = 0; }
    if (!HP.length || s.t - HP[HP.length - 1].t >= 0.5) { HP.push({ t: s.t, p: ht(s).p }); while (HP.length && s.t - HP[0].t > PS) HP.shift(); lPr.setAttribute('points', HP.map((h) => `${ptx(s.t - h.t).toFixed(1)},${ppy(h.p).toFixed(1)}`).join(' ')); }
    if (H.length && s.t - H[H.length - 1].t < 3) return;
    H.push({ t: s.t, a: ht(s).exp * 100, b: tMean(s) });
    while (H.length && s.t - H[0].t > SPAN) H.shift();
    const pts = (k, py) => H.map((h) => `${tx(s.t - h.t).toFixed(1)},${py(h[k]).toFixed(1)}`).join(' ');
    lL.setAttribute('points', pts('a', pyL)); lT.setAttribute('points', pts('b', pyT));
  });
  m.button(1080, 630, 170, 32, 'VENT COCKS', () => sim.valve('htVent', sim.s.v.htVent ? 0 : 1, 'Vent cocks of the cylinder covers'), { active: (s) => !!s.v.htVent, color: 'amber' });
  m.dyn(1270, 652, (s) => (!s.v.htVent ? 'Vent cocks shut' : !pumping(s) ? 'Open, no pump running: nothing comes' : ht(s).air > 0.01 ? 'From the vent cocks: air and water' : 'From the vent cocks: solid water'), { cls: 'mid' });
  m.text(1080, 700, 'Gas while the engine runs, gone when one cylinder is cut out: that cover or liner is', { cls: 'gnum' });
  m.text(1080, 716, 'cracked. Reduce the load before cutting out, one cylinder at a time, and give the', { cls: 'gnum' });
  m.text(1080, 732, 'deaerating tank two or three minutes to clear.', { cls: 'gnum' });
  m.text(1080, 760, 'After work on covers, liners or pipes the system is filled to the normal level with', { cls: 'gnum' });
  m.text(1080, 776, 'air still in the covers. Pump running, vent cocks open until solid water comes; the', { cls: 'gnum' });
  m.text(1080, 792, 'level falls as the air leaves: make up, then shut the cocks.', { cls: 'gnum' });
  m.text(1080, 820, 'Gas in the water also uses up the corrosion inhibitor and makes the water acid: test', { cls: 'gnum' });
  m.text(1080, 836, 'it (Water treatment & laboratory) and dose.', { cls: 'gnum' });
  return m;
}
