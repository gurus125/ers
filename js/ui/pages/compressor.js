// Starting air compressors: the two stages of each machine with intercooler, aftercooler,
// separators and drains, their readings and the indicator diagrams of both cylinders.
import { Mimic } from '../svg.js';
import { CMP, xAmb, xSat } from '../../models/compressor.js';
import { clamp, fmt } from '../../core/util.js';

export function compressor(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui);
  m.title('Starting Air Compressors', 'Two stages with intercooler and aftercooler on the LT cooling water · unloaded start · automatic drains · relief valves');

  const AL = [['AIR-C1-T', 'AIR-C1-LO', 'AIR-C1-TRIP', 'AIR-C1-RUN'], ['AIR-C2-T', 'AIR-C2-LO', 'AIR-C2-TRIP', 'AIR-C2-RUN']];
  for (let i = 0; i < 2; i++) {
    const k = i + 1, x = 20, y = 80 + i * 300, c = (s) => s.air.c[i], mot = (s) => s.m['mac' + k];
    const run = (s) => c(s).ld && c(s).n > 0.5, del = (s) => c(s).q > 0.005, pA = (s) => s.env.pAmb || 1.013;
    m.box(x, y, 1015, 288, `MAIN AIR COMPRESSOR No.${k}`);
    // ---- the way of the air
    const ly = y + 92;
    m.pipe([[x + 30, ly], [x + 150, ly]], 'air', run); m.pipe([[x + 230, ly], [x + 300, ly]], 'air', run); m.pipe([[x + 380, ly], [x + 500, ly]], 'air', run);
    m.pipe([[x + 580, ly], [x + 650, ly]], 'air', run); m.pipe([[x + 730, ly], [x + 990, ly]], 'air', del);
    m.el('rect', { x: x + 52, y: ly - 16, width: 40, height: 32, rx: 4, class: 'barbg' }); m.text(x + 72, ly + 34, 'FILTER', { cls: 'devlabel', anchor: 'middle' });
    for (const [cx, t, w] of [[x + 150, '1st STAGE', 80], [x + 500, '2nd STAGE', 80]]) { m.el('rect', { x: cx, y: ly - 26, width: w, height: 52, rx: 5, fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 }); m.text(cx + w / 2, ly + 5, t, { cls: 'devlabel', anchor: 'middle' }); }
    m.hx(x + 300, ly - 18, 80, 36, ''); m.text(x + 340, ly + 36, 'INTERCOOLER', { cls: 'devlabel', anchor: 'middle' });
    m.hx(x + 650, ly - 18, 80, 36, ''); m.text(x + 690, ly + 36, 'AFTERCOOLER', { cls: 'devlabel', anchor: 'middle' });
    // separators with their drains
    for (const [sx, id] of [[x + 440, 'wI'], [x + 790, 'wA']]) {
      m.el('circle', { cx: sx, cy: ly, r: 11, fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 });
      m.pipe([[sx, ly + 11], [sx, ly + 40]], 'sw', (s) => !!c(s).dr && (c(s)[id] > 0 || c(s).n > 0.3), { thin: true });
      m.text(sx + 8, ly + 40, 'drain', { cls: 'devlabel' });
    }
    m.text(x + 870, ly - 10, 'non-return valve', { cls: 'devlabel', anchor: 'middle' }); m.el('path', { d: `M${x + 860},${ly - 7} L${x + 874},${ly} L${x + 860},${ly + 7} Z M${x + 876},${ly - 8} L${x + 876},${ly + 8}`, fill: '#6f8194', stroke: '#6f8194', 'stroke-width': 2 });
    m.text(x + 990, ly - 10, 'to the receivers', { cls: 'devlabel', anchor: 'end' });
    // ---- motor and control
    m.pump(x + 60, y + 52, 'mac' + k, { sym: 'M', r: 17 });
    m.button(x + 100, y + 36, 64, 28, 'AUTO', () => sim.set('air.auto' + k, sim.s.air['auto' + k] ? 0 : 1, `No.${k} air compressor AUTO`), { active: (s) => !!s.air['auto' + k] });
    m.button(x + 172, y + 36, 64, 28, 'LEAD', () => sim.set('air.lead', k, 'Lead compressor'), { active: (s) => s.air.lead === k });
    m.lamp(x + 270, y + 50, { label: 'Loaded', fn: (s) => c(s).ld, color: 'green' });
    m.lamp(x + 370, y + 50, { label: 'Drains open', fn: (s) => c(s).dr && mot(s).on, color: 'amber' });
    m.lamp(x + 500, y + 50, { label: 'Relief 1st stage', fn: (s) => c(s).rv, color: 'red' });
    m.lamp(x + 650, y + 50, { label: 'Relief 2nd stage', fn: (s) => c(s).rvH, color: 'red' });
    m.dyn(x + 800, y + 55, (s) => (c(s).trip ? 'TRIP: ' + c(s).trip : mot(s).trip ? 'TRIP: motor protection' : ''), { cls: 'state-bad' });
    m.button(x + 930, y + 12, 70, 26, 'RESET', () => sim.motor('mac' + k, 'reset'), { active: (s) => !!mot(s).trip, color: 'red' });
    // ---- readings
    const X = (j) => x + 18 + j * 142, w = 128;
    m.val(X(0), y + 170, { label: 'After the filter', fn: (s) => (run(s) ? (c(s).pS - pA(s)) * 1000 : 0), unit: 'mbar', dec: 0, w });
    m.val(X(1), y + 170, { label: '1st stage pressure', fn: (s) => c(s).pI, unit: 'bar', dec: 2, w });
    m.val(X(2), y + 170, { label: 'Air after 1st stage', fn: (s) => c(s).tLp, unit: '°C', dec: 0, w });
    m.val(X(3), y + 170, { label: 'After intercooler', fn: (s) => c(s).tIc, unit: '°C', dec: 0, w });
    m.val(X(4), y + 170, { label: '2nd stage pressure', fn: (s) => c(s).pD, unit: 'bar', dec: 1, w });
    m.val(X(5), y + 170, { label: 'Air after 2nd stage', fn: (s) => c(s).tHp, unit: '°C', dec: 0, w, alarm: AL[i][0] });
    m.val(X(6), y + 170, { label: 'After aftercooler', fn: (s) => c(s).tAc, unit: '°C', dec: 0, w });
    m.val(X(0), y + 226, { label: 'Free air delivered', fn: (s) => c(s).fad, unit: 'm³/h', dec: 0, w, alarm: AL[i][3] });
    m.val(X(1), y + 226, { label: 'Volumetric efficiency', fn: (s) => c(s).ev * 100, unit: '%', dec: 0, w });
    m.val(X(2), y + 226, { label: 'Shaft power', fn: (s) => c(s).kW, unit: 'kW', w });
    m.val(X(3), y + 226, { label: 'Motor load', fn: (s) => (mot(s).lf || 0) * 100, unit: '%', dec: 0, w, alarm: AL[i][2] });
    m.val(X(4), y + 226, { label: 'Lubricating oil', fn: (s) => c(s).pLo, unit: 'bar', dec: 2, w, alarm: AL[i][1] });
    m.val(X(5), y + 226, { label: 'Cooling water out', fn: (s) => c(s).tWo, unit: '°C', w });
    m.val(X(6), y + 226, { label: 'Condensate drained', fn: (s) => c(s).wOut, unit: 'l', w });
  }

  // ============================ indicator diagrams ============================
  m.box(1050, 80, 530, 500, 'INDICATOR DIAGRAMS OF THE TWO CYLINDERS');
  let sel = -1;                                                   // -1: the machine that is loaded
  const cur = (s) => (sel >= 0 ? sel : s.air.c[1].ld && !s.air.c[0].ld ? 1 : 0);
  m.button(1436, 108, 64, 24, 'No.1', () => { sel = 0; }, { active: (s) => cur(s) === 0 }); m.button(1506, 108, 64, 24, 'No.2', () => { sel = 1; }, { active: (s) => cur(s) === 1 });
  const cx = 1105, cy = 145, CW = 450, CH = 320, VM = CMP.vLp * (1 + CMP.cLp) * 1000 * 1.04, PM = 36;
  const PX = (v) => cx + (clamp(v, 0, VM) / VM) * CW, PY = (p) => cy + CH - (clamp(p, 0, PM) / PM) * CH;
  m.el('rect', { x: cx, y: cy, width: CW, height: CH, class: 'barbg' });
  for (let p = 0; p <= PM; p += 5) { m.el('line', { x1: cx, x2: cx + CW, y1: PY(p), y2: PY(p), stroke: '#1f2b37' }); m.text(cx - 6, PY(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  for (let v = 0; v <= VM; v += 2) { m.el('line', { x1: PX(v), x2: PX(v), y1: cy, y2: cy + CH, stroke: '#1f2b37' }); m.text(PX(v), cy + CH + 16, String(v), { cls: 'gnum', anchor: 'middle' }); }
  m.text(cx - 46, cy - 12, 'bar abs', { cls: 'note' }); m.text(cx + CW, cy + CH + 34, 'volume in the cylinder, litres', { cls: 'note', anchor: 'end' });
  const one = m.el('polyline', { fill: 'none', stroke: '#8a97a6', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' });
  const lp = m.el('polygon', { fill: '#ffd166', 'fill-opacity': 0.18, stroke: '#ffd166', 'stroke-width': 2 }), hp = m.el('polygon', { fill: '#35b8ff', 'fill-opacity': 0.18, stroke: '#35b8ff', 'stroke-width': 2 });
  /** Corner points of one cylinder's diagram: compression, delivery, re-expansion of the clearance volume, suction. */
  const loop = (vs, cl, p1, p2) => {
    const n = CMP.n, vc = vs * cl, v1 = vs + vc, pts = [];
    for (let j = 0; j <= 24; j++) { const p = p1 * (p2 / p1) ** (j / 24); pts.push([v1 * (p1 / p) ** (1 / n), p]); }
    for (let j = 0; j <= 24; j++) { const p = p2 * (p1 / p2) ** (j / 24); pts.push([vc * (p2 / p) ** (1 / n), p]); }
    return pts.map(([v, p]) => `${PX(v * 1000).toFixed(1)},${PY(p).toFixed(1)}`).join(' ');
  };
  let key = '';
  m.on((s) => {
    const i = cur(s), c = s.air.c[i], pA = s.env.pAmb || 1.013, on = c.ld && c.n > 0.5, pI = c.pI + pA, pD = c.pD + pA, kk = `${i}|${on}|${c.pS.toFixed(2)}|${pI.toFixed(2)}|${pD.toFixed(1)}`;
    if (kk === key) return; key = kk;
    if (!on || pI <= c.pS + 0.05 || pD <= pI) { lp.setAttribute('points', ''); hp.setAttribute('points', ''); one.setAttribute('points', ''); return; }
    lp.setAttribute('points', loop(CMP.vLp, CMP.cLp, c.pS, pI)); hp.setAttribute('points', loop(CMP.vHp, CMP.cHp, pI, pD));
    const v1 = CMP.vLp * (1 + CMP.cLp), pts = []; for (let j = 0; j <= 30; j++) { const p = c.pS * (pD / c.pS) ** (j / 30); pts.push(`${PX(v1 * (c.pS / p) ** (1 / CMP.n) * 1000).toFixed(1)},${PY(p).toFixed(1)}`); }
    one.setAttribute('points', pts.join(' '));
  });
  m.dyn(cx + CW / 2, cy + CH / 2, (s) => { const i = cur(s); return s.air.c[i].ld && s.air.c[i].n > 0.5 ? '' : s.m['mac' + (i + 1)].on ? 'running unloaded' : 'stopped'; }, { cls: 'note', anchor: 'middle' });
  m.el('line', { x1: 1070, x2: 1094, y1: 512, y2: 512, stroke: '#ffd166', 'stroke-width': 3 }); m.text(1100, 516, '1st stage', { cls: 'note' });
  m.el('line', { x1: 1190, x2: 1214, y1: 512, y2: 512, stroke: '#35b8ff', 'stroke-width': 3 }); m.text(1220, 516, '2nd stage', { cls: 'note' });
  m.el('line', { x1: 1310, x2: 1334, y1: 512, y2: 512, stroke: '#8a97a6', 'stroke-width': 2, 'stroke-dasharray': '5 4' }); m.text(1340, 516, 'compression in one stage', { cls: 'note' });
  ['The area of each loop is the work of that cylinder for one revolution. The air cooled between',
    'the stages takes less room: the second loop lies left of the dashed line, and the area between',
    'them is the work saved. The air left in the clearance volume expands first, then air is drawn in.'].forEach((t, j) => m.text(1070, 538 + j * 16, t, { cls: 'note' }));

  // ============================ receivers, water and control air ============================
  m.box(1050, 592, 530, 288, 'RECEIVERS · WATER · CONTROL AIR');
  m.val(1070, 648, { label: 'Receiver 1', fn: (s) => s.air.p1, unit: 'bar', w: 105, alarm: 'AIR-ST-L' });
  m.val(1190, 648, { label: 'Receiver 2', fn: (s) => s.air.p2, unit: 'bar', w: 105 });
  m.valve(1345, 640, 'airRec1Drn', { label: 'Drain receiver 1', ly: 26, name: 'No.1 air receiver drain valve' });
  m.valve(1490, 640, 'airRec2Drn', { label: 'Drain receiver 2', ly: 26, name: 'No.2 air receiver drain valve' });
  const DR = ['', 'WATER is coming', 'air only'];
  m.dyn(1345, 690, (s) => DR[s.air.drn[0]], { cls: 'note', anchor: 'middle' }); m.dyn(1490, 690, (s) => DR[s.air.drn[1]], { cls: 'note', anchor: 'middle' });
  m.val(1070, 720, { label: 'LT water to coolers', fn: (s) => s.lt.tSup, unit: '°C', w: 105 });
  m.val(1190, 720, { label: 'Engine room', fn: (s) => s.env.tER, unit: '°C', w: 105 });
  m.val(1310, 720, { label: 'Water in intake air', fn: (s) => xAmb(s.env) * 1000, unit: 'g/kg', w: 120 });
  m.val(1445, 720, { label: 'Control air dew point', fn: (s) => s.air.dew, unit: '°C', w: 120, alarm: 'AIR-CTL-DEW' });
  m.dyn(1070, 790, (s) => { const pA = s.env.pAmb || 1.013, x = xAmb(s.env), xr = xSat(Math.min(s.air.T1 || 308.15, s.air.T2 || 308.15) - 273.15, Math.max(s.air.p1, s.air.p2, 1) + pA); return `Of ${fmt(x * 1000, 1)} g of water in each kg of air drawn in, the air in the receivers can hold ${fmt(Math.min(x, xr) * 1000, 1)} g.`; }, { cls: 'note' });
  ['The rest has to come out: at the separators after each cooler (automatic drains, every 15 min',
    'and at each stop) and, for what condenses when the air cools down in the receivers, by the',
    'drain valves above. Open them until only air comes. Cut-in 25 bar (lead) and 22 bar (lag),',
    'stop 30 bar. Without cooling water a compressor trips on air temperature within two minutes.'].forEach((t, j) => m.text(1070, 808 + j * 16, t, { cls: 'note' }));
  return m;
}
