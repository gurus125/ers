// Fuel separators: the two heavy fuel purifiers with their bowl (interface between oil and water,
// sludge space), control unit, feed heater and the choice of the gravity disc.
import { Mimic } from '../svg.js';
import { SEP, interfaceR, discFor, discOf, phaseText } from '../../models/separator.js';
import { clamp, fmt } from '../../core/util.js';

export function separator(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui);
  m.title('Fuel Separators', 'Two purifiers between settling and service tank · bowl with gravity disc and water seal · sludge discharge by the control unit');

  const AL = [['FO-PUR1-N', 'FO-PUR1-VIB', 'FO-PUR1-TL', 'FO-PUR1'], ['FO-PUR2-N', 'FO-PUR2-VIB', 'FO-PUR2-TL', 'FO-PUR2']];
  for (let i = 0; i < 2; i++) {
    const k = i + 1, x = 20 + i * 515, p = (s) => s.fo.pur[i], mot = (s) => s.m['hpur' + k];
    m.box(x, 80, 500, 805, `HFO PURIFIER No.${k}`);
    // ---- drive and feed
    m.pipe([[x + 30, 150], [x + 190, 150]], 'fo', (s) => !!mot(s).on && !!s.v.qcSett); m.pipe([[x + 190, 150], [x + 300, 150]], 'fo', (s) => p(s).ph === 'sep');
    m.pipe([[x + 190, 150], [x + 190, 112], [x + 60, 112]], 'fo', (s) => !!mot(s).on && !!s.v.qcSett && p(s).ph !== 'sep', { thin: true });
    m.text(x + 62, 106, 'back to the settling tank', { cls: 'devlabel' });
    m.hx(x + 60, 132, 70, 36, ''); m.text(x + 95, 188, 'HEATER', { cls: 'devlabel', anchor: 'middle' });
    m.valve(x + 190, 150, `hpur${k}Feed`, { label: 'Feed', ly: 26, name: `No.${k} HFO purifier feed valve` });
    m.pump(x + 335, 150, `hpur${k}`, { sym: 'M', r: 30, label: 'Separator', lx: -40, ly: 48 });
    m.pipe([[x + 370, 150], [x + 470, 150]], 'fo', (s) => p(s).ok === 1); m.text(x + 470, 138, 'to the service tank', { cls: 'devlabel', anchor: 'end' });
    m.pipe([[x + 335, 185], [x + 335, 215], [x + 470, 215]], 'sw', (s) => p(s).ok === 2 || p(s).ph === 'shoot', { thin: true }); m.text(x + 470, 232, 'to the sludge tank', { cls: 'devlabel', anchor: 'end' });
    m.dyn(x + 20, 250, (s) => phaseText(p(s)), { cls: 'mid' });
    m.lamp(x + 32, 278, { label: 'Bowl closed', fn: (s) => p(s).closed, color: 'green' });
    m.lamp(x + 172, 278, { label: 'Water seal', fn: (s) => p(s).seal, color: 'green' });
    m.lamp(x + 302, 278, { label: 'Oil to the bowl', fn: (s) => p(s).ph === 'sep', color: 'green' });
    m.lamp(x + 432, 278, { label: 'ALARM', fn: (s) => p(s).ok === 2, color: 'red' });

    // ---- the bowl along its radius
    const x0 = x + 40, W = 420, y0 = 344, H = 60, R0 = 50, R1 = 150, X = (r) => x0 + ((clamp(r, R0, R1) - R0) / (R1 - R0)) * W;
    m.text(x + 20, 312, 'THE BOWL FROM THE AXIS (LEFT) TO THE WALL (RIGHT), RADIUS IN mm', { cls: 'vlabel' });
    m.el('rect', { x: x0, y: y0, width: W, height: H, class: 'barbg' });
    m.el('rect', { x: X(SEP.rStack * 1000), y: y0 - 6, width: X(SEP.rTop * 1000) - X(SEP.rStack * 1000), height: 5, fill: '#34d17a', opacity: 0.8 });
    const oil = m.el('rect', { x: X(60), y: y0, width: 0, height: H, fill: '#9a6a2f' }), wat = m.el('rect', { x: X(60), y: y0, width: 0, height: H, fill: '#2b6f9e' }), slu = m.el('rect', { x: X(150), y: y0, width: 0, height: H, fill: '#59544c' });
    for (const [r, t] of [[SEP.rOil * 1000, 'oil outlet'], [SEP.rStack * 1000, 'disc stack'], [SEP.rTop * 1000, 'top disc'], [SEP.rBowl * 1000, 'wall']]) {
      m.el('line', { x1: X(r), x2: X(r), y1: y0 - 8, y2: y0 + H + 6, stroke: '#c8d2dc', 'stroke-width': 1, 'stroke-dasharray': '3 3' });
      m.text(X(r), y0 + H + 20, `${t} ${fmt(r, 0)}`, { cls: 'gnum', anchor: r > 140 ? 'end' : 'middle' });
    }
    const gd = m.el('path', { d: '', fill: '#ffd166' }), iface = m.el('line', { x1: 0, x2: 0, y1: y0 - 4, y2: y0 + H + 4, stroke: '#ffffff', 'stroke-width': 2.5 });
    m.on((s) => {
      const P = p(s), full = P.closed && (P.ph === 'sep' || P.ph === 'seal' || P.ph === 'displ'), ri = P.ph === 'sep' && P.seal ? P.ri * 1000 : 0;
      const ts = full ? Math.min(40, 40 * (P.sl / (2.5 * SEP.vSl))) : 0, rs = R1 - ts;
      oil.setAttribute('width', ri ? X(ri) - X(60) : P.ph === 'sep' ? X(rs) - X(60) : 0);
      wat.setAttribute('x', ri ? X(ri) : X(60)); wat.setAttribute('width', ri ? Math.max(0, X(rs) - X(ri)) : full && P.ph !== 'sep' ? X(rs) - X(60) : 0);
      slu.setAttribute('x', X(rs)); slu.setAttribute('width', X(R1) - X(rs));
      iface.setAttribute('x1', X(ri || 60)); iface.setAttribute('x2', X(ri || 60)); iface.setAttribute('opacity', ri ? 1 : 0);
      const g = X(discOf(s, i) / 2); gd.setAttribute('d', `M${g - 6},${y0 - 20} L${g + 6},${y0 - 20} L${g},${y0 - 9} Z`);
    });
    m.dyn(x0 + W, y0 - 14, (s) => `▼ gravity disc Ø ${discOf(s, i)} mm`, { cls: 'gnum', anchor: 'end' });
    m.text(x + 20, 446, 'The interface (white line) has to lie under the green band.', { cls: 'note' });
    m.dyn(x + 20, 464, (s) => { const P = p(s); return P.ph !== 'sep' ? 'Brown: oil · blue: water · grey: sludge' : !P.seal ? 'No water seal: the oil leaves with the water' : P.ri < SEP.rStack ? 'Interface inside the disc stack: water is carried over with the oil' : P.ri > SEP.rTop - 0.004 ? 'Interface at the edge of the top disc: the seal is about to break' : 'Interface correct'; }, { cls: 'note' });

    // ---- readings
    const col = [x + 20, x + 180, x + 340];
    m.val(col[0], 500, { label: 'Bowl speed', fn: (s) => p(s).n * SEP.rpm, unit: 'r/min', dec: 0, w: 130, alarm: AL[i][0] });
    m.val(col[1], 500, { label: 'Motor load', fn: (s) => (mot(s).lf || 0) * 100, unit: '%', dec: 0, w: 130 });
    m.val(col[2], 500, { label: 'Vibration', fn: (s) => p(s).vib, unit: 'mm/s', w: 130, alarm: AL[i][1] });
    m.val(col[0], 552, { label: 'Feed temperature', fn: (s) => p(s).tFeed, unit: '°C', w: 130, alarm: AL[i][2] });
    m.val(col[1], 552, { label: 'Throughput', fn: (s) => p(s).flow, unit: 'm³/h', w: 130 });
    m.val(col[2], 552, { label: 'Clean oil pressure', fn: (s) => p(s).pOut, unit: 'bar', w: 130, alarm: AL[i][3] });
    m.val(col[0], 604, { label: 'Interface radius', fn: (s) => (p(s).ph === 'sep' && p(s).seal ? p(s).ri * 1000 : 0), unit: 'mm', w: 130 });
    m.val(col[1], 604, { label: 'Cat fines after', fn: (s) => (p(s).ok === 1 ? p(s).cat : 0), unit: 'mg/kg', w: 130 });
    m.val(col[2], 604, { label: 'Water after', fn: (s) => (p(s).ok === 1 ? p(s).wat * 100 : 0), unit: '%', dec: 2, w: 130 });
    m.val(col[0], 656, { label: 'Cat fines caught', fn: (s) => (p(s).ok === 1 ? p(s).eC * 100 : 0), unit: '%', dec: 0, w: 130 });
    m.val(col[1], 656, { label: 'Sludge space filled', fn: (s) => (p(s).sl / SEP.vSl) * 100, unit: '%', dec: 0, w: 130 });
    m.val(col[2], 656, { label: 'Next discharge in', fn: (s) => (p(s).ph === 'sep' ? Math.max(0, s.fo.purInt - p(s).tc / 60) : 0), unit: 'min', dec: 0, w: 130 });

    // ---- control unit
    m.button(col[0], 716, 150, 34, 'DISCHARGE NOW', () => sim.set(`fo.pur.${i}.req`, 'shoot', `No.${k} HFO purifier: sludge discharge started by hand`), {});
    m.button(col[1] + 10, 716, 150, 34, 'RESET ALARM', () => sim.set(`fo.pur.${i}.req`, 'reset', `No.${k} HFO purifier: alarm reset`), { active: (s) => !!p(s).al, color: 'red' });
    m.dyn(col[2] + 20, 738, (s) => `${p(s).shots} discharges`, { cls: 'note' });
    m.text(col[0], 786, 'GRAVITY DISC', { cls: 'vlabel' });
    m.dyn(col[0], 808, (s) => `fitted: Ø ${discOf(s, i)} mm`, { cls: 'mid' });
    m.button(col[1] + 10, 790, 34, 28, '◄', () => sim.set(`fo.pur.${i}.discSel`, clamp(p(sim.s).discSel - 1, 0, SEP.discs.length - 1), `No.${k} HFO purifier: gravity disc selected`), {});
    m.dyn(col[1] + 106, 810, (s) => `Ø ${SEP.discs[p(s).discSel]} mm`, { cls: 'mid', anchor: 'middle' });
    m.button(col[1] + 168, 790, 34, 28, '►', () => sim.set(`fo.pur.${i}.discSel`, clamp(p(sim.s).discSel + 1, 0, SEP.discs.length - 1), `No.${k} HFO purifier: gravity disc selected`), {});
    m.text(col[0], 846, 'The disc selected with the arrows is fitted by the job "fit the gravity disc"', { cls: 'note' });
    m.text(col[0], 864, '(Maintenance page): purifier stopped, bowl at rest, locked off, feed shut.', { cls: 'note' });
  }

  // ============================ fuel and settings ============================
  m.box(1050, 80, 530, 300, 'FUEL AND SETTINGS');
  m.val(1070, 136, { label: 'Settling tank', fn: (s) => s.fo.sett.t, unit: '°C', w: 110 });
  m.val(1200, 136, { label: 'Density at 15 °C', fn: (s) => s.fo.sett.rho, unit: 'kg/m³', dec: 0, w: 120 });
  m.val(1340, 136, { label: 'Water', fn: (s) => s.fo.sett.water * 100, unit: '%', dec: 2, w: 100 });
  m.val(1460, 136, { label: 'Cat fines', fn: (s) => s.fo.sett.cat, unit: 'mg/kg', dec: 0, w: 100 });
  m.val(1070, 196, { label: 'Throughput, each', fn: (s) => s.fo.purSet, unit: 'm³/h', w: 110, set: () => ui.numPopup('Purifier throughput (feed pump setting)', 'fo.purSet', { min: 0.6, max: SEP.qMax, step: 0.1, unit: 'm³/h' }) });
  m.val(1200, 196, { label: 'Feed temperature', fn: (s) => s.fo.purT, unit: '°C', dec: 0, w: 120, set: () => ui.numPopup('Feed temperature of the purifiers', 'fo.purT', { min: 60, max: 98, step: 1, unit: '°C' }) });
  m.val(1340, 196, { label: 'Discharge every', fn: (s) => s.fo.purInt, unit: 'min', dec: 0, w: 100, set: () => ui.numPopup('Interval of the sludge discharge', 'fo.purInt', { min: 10, max: 120, step: 5, unit: 'min' }) });
  m.val(1460, 196, { label: 'Operating water', fn: (s) => s.fw.p, unit: 'bar', w: 100 });
  m.valve(1130, 276, 'stmPur', { label: 'Steam to the heaters', ly: 26, name: 'Purifier feed heaters steam valve' });
  m.valve(1290, 276, 'qcSett', { label: 'Settling tank outlet', ly: 26, name: 'Settling tank quick-closing valve' });
  m.dyn(1070, 346, (s) => `Gravity disc for this fuel: Ø ${SEP.discs[discFor(s.fo.sett.rho)]} mm`, { cls: 'mid' });
  m.text(1070, 366, 'the largest disc that keeps the water seal at the rated throughput', { cls: 'note' });
  m.val(1460, 256, { label: 'Sludge tank', fn: (s) => s.fo.sludge, unit: 'm³', dec: 2, w: 100 });

  // ============================ chart: interface against temperature ============================
  m.box(1050, 395, 530, 490, 'WHERE THE INTERFACE LIES');
  const cx = 1110, cy = 440, CW = 440, CH = 300, T0 = 55, T1 = 100, RA = 70, RB = 130;
  const CX = (t) => cx + ((clamp(t, T0, T1) - T0) / (T1 - T0)) * CW, CY = (r) => cy + CH - ((clamp(r, RA, RB) - RA) / (RB - RA)) * CH;
  m.el('rect', { x: cx, y: cy, width: CW, height: CH, class: 'barbg' });
  m.el('rect', { x: cx, y: CY(SEP.rTop * 1000), width: CW, height: CY(SEP.rStack * 1000) - CY(SEP.rTop * 1000), fill: '#34d17a', opacity: 0.13 });
  for (let r = RA; r <= RB; r += 10) { m.el('line', { x1: cx, x2: cx + CW, y1: CY(r), y2: CY(r), stroke: '#1f2b37' }); m.text(cx - 6, CY(r) + 4, String(r), { cls: 'gnum', anchor: 'end' }); }
  for (let t = 60; t <= T1; t += 10) { m.el('line', { x1: CX(t), x2: CX(t), y1: cy, y2: cy + CH, stroke: '#1f2b37' }); m.text(CX(t), cy + CH + 16, String(t), { cls: 'gnum', anchor: 'middle' }); }
  m.text(cx - 44, cy - 8, 'mm', { cls: 'note' }); m.text(cx + CW, cy + CH + 34, 'feed temperature °C', { cls: 'note', anchor: 'end' });
  m.text(cx + 8, CY(SEP.rTop * 1000) - 5, 'edge of the top disc: beyond it the seal breaks', { cls: 'gnum' }); m.text(cx + 8, CY(SEP.rStack * 1000) + 14, 'disc stack: inside it water is carried over', { cls: 'gnum' });
  const COL = ['#ffd166', '#35b8ff'];
  const L = COL.map((c) => m.el('polyline', { fill: 'none', stroke: c, 'stroke-width': 2 })), D = COL.map((c) => m.el('circle', { r: 5, fill: c, stroke: '#0b1118', 'stroke-width': 1.5 }));
  const key = ['', ''];
  m.on((s) => {
    for (let i = 0; i < 2; i++) {
      const P = s.fo.pur[i], q = clamp(s.fo.purSet, 0.6, SEP.qMax), d = discOf(s, i), n = P.n > 0.9 ? P.n : 1, kk = `${d}|${q.toFixed(2)}|${s.fo.sett.rho.toFixed(1)}|${n.toFixed(2)}`;
      if (kk !== key[i]) { key[i] = kk; const pts = []; for (let t = T0; t <= T1; t += 1) pts.push(`${CX(t).toFixed(1)},${CY(interfaceR(s.fo.sett.rho, t, d, q, n) * 1000).toFixed(1)}`); L[i].setAttribute('points', pts.join(' ')); }
      D[i].setAttribute('cx', CX(P.tFeed)); D[i].setAttribute('cy', CY(interfaceR(s.fo.sett.rho, P.tFeed, d, q, n) * 1000)); D[i].setAttribute('opacity', P.ph === 'sep' ? 1 : 0.35);
    }
  });
  COL.forEach((c, i) => { m.el('line', { x1: 1070 + i * 250, x2: 1094 + i * 250, y1: 790, y2: 790, stroke: c, 'stroke-width': 3 }); m.dyn(1100 + i * 250, 794, (s) => `No.${i + 1}: disc Ø ${discOf(s, i)} mm`, { cls: 'note' }); });
  const note = ['Interface of each purifier with its disc at the throughput set, for the fuel in the',
    'settling tank. Colder oil is thicker: it needs more pressure to pass the disc stack and',
    'pushes the interface outwards. So does a higher throughput. A lighter fuel pulls it',
    'inwards: it needs a larger gravity disc.'];
  note.forEach((t, j) => m.text(1070, 818 + j * 17, t, { cls: 'note' }));
  return m;
}
