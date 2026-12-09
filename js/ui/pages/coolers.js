// Central coolers and sea water system: the sea chests at their heights against the draught, the
// sea water pumps on their curve, each plate cooler with the four temperatures, flows and pressure
// drops of its two sides and its heat transfer set against the clean value, the temperatures along
// the plates, and the three-way valve of the LT temperature with its handwheel.
import { Mimic } from '../svg.js';
import { CC, chestNeed } from '../../models/cooling.js';
import { CP_W, CP_SW } from '../../core/props.js';
import { clamp, fmt } from '../../core/util.js';

export function coolers(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Central Coolers & Sea Water System', 'Two plate coolers in parallel · sea chests, strainers and pumps · back-flushing · heat transfer against the clean value');

  // ------------------------------------------------------------------ sea chests and pumps
  m.box(20, 80, 470, 395, 'SEA CHESTS AND PUMPS (HEIGHTS TO SCALE)');
  const KY = 438, PX = 25, zy = (z) => KY - z * PX, HX = 120;
  const sea = m.el('rect', { x: 30, y: 0, width: HX - 30, height: 0, fill: '#1c6fb5', 'fill-opacity': 0.28 });
  const wline = m.el('line', { x1: 30, x2: HX, y1: 0, y2: 0, stroke: '#35b8ff', 'stroke-width': 1.4, 'stroke-dasharray': '8 5' });
  m.el('path', { d: `M${HX} 112 L${HX} ${KY} L250 ${KY}`, fill: 'none', stroke: '#6f8194', 'stroke-width': 2 });
  m.text(HX + 8, 126, 'ship side', { cls: 'gnum' });
  const yH = zy(CC.zHigh), yL = zy(CC.zLow), yP1 = 300, yP2 = 372;
  m.el('rect', { x: HX, y: yH - 12, width: 24, height: 24, fill: '#141d27', stroke: '#6f8194' }); m.text(HX - 6, yH + 4, 'HIGH', { cls: 'devlabel', anchor: 'end' });
  m.el('rect', { x: HX, y: yL - 12, width: 24, height: 24, fill: '#141d27', stroke: '#6f8194' }); m.text(HX - 6, yL + 4, 'LOW', { cls: 'devlabel', anchor: 'end' });
  const swF = (s) => s.sw.flow > 20;
  m.pipe([[HX + 24, yH], [250, yH]], 'sw', (s) => swF(s) && s.v.swHigh > 0); m.pipe([[HX + 24, yL], [250, yL]], 'sw', (s) => swF(s) && s.v.swLow > 0);
  m.valve(195, yH, 'swHigh', { label: 'High suction', ly: -18 }); m.valve(195, yL, 'swLow', { label: 'Low suction', ly: -18 });
  m.pipe([[250, yL], [250, yP1]], 'sw', swF);
  m.pipe([[250, yP1], [400, yP1]], 'sw', (s) => s.m.swp1.on); m.pipe([[250, yP2], [400, yP2]], 'sw', (s) => s.m.swp2.on);
  m.pump(325, yP1, 'swp1', { label: 'SW pump 1', ly: -26 }); m.pump(325, yP2, 'swp2', { label: 'SW pump 2', ly: 38 });
  m.pipe([[400, yP2], [400, 150], [470, 150]], 'sw', swF); m.arrow(478, 150, 0, 'sw'); m.text(466, 138, 'to the coolers', { cls: 'gnum', anchor: 'end' });
  m.on((s) => { const y = clamp(zy(s.bal.dA), 112, KY); sea.setAttribute('y', y); sea.setAttribute('height', KY - y); wline.setAttribute('y1', y); wline.setAttribute('y2', y); });
  m.dyn(34, KY + 20, (s) => `draught aft ${fmt(s.bal.dA, 1)} m`, { cls: 'gnum' });
  m.val(150, 150, { label: 'Sea temperature', fn: (s) => s.env.tSea, unit: '°C', w: 100 });
  m.val(265, 150, { label: 'SW pressure', fn: (s) => s.sw.p, unit: 'bar', dec: 2, w: 95, alarm: 'SW-PL' });
  m.val(150, 205, { label: 'Strainer Δp', fn: (s) => s.sw.dpStr, unit: 'bar', dec: 2, w: 100, alarm: 'SW-STR' });
  m.val(265, 205, { label: 'SW flow', fn: (s) => s.sw.flow, unit: 'm³/h', dec: 0, w: 95 });
  m.dyn(150, 252, (s) => `Water above the high chest ${fmt(s.sw.cover, 1)} m,`, { cls: 'gnum' });
  m.dyn(150, 268, (s) => `needed in this weather ${fmt(chestNeed(s), 1)} m`, { cls: 'gnum' });
  m.lamp(300, 458, { label: 'DRAWING AIR', color: 'red', fn: (s) => s.sw.air > 0.05 && s.v.swHigh > 0 && (s.m.swp1.on || s.m.swp2.on) });

  // ------------------------------------------------------------------ pump curve
  m.box(20, 485, 470, 395, 'SEA WATER PUMPS: CURVE AND SYSTEM');
  const X0 = 75, X1 = 465, Y0 = 835, Y1 = 525, QM = 1200, PM = 3.5, px = (q) => X0 + (X1 - X0) * q / QM, py = (p) => Y0 - (Y0 - Y1) * p / PM;
  m.el('rect', { x: X0, y: Y1, width: X1 - X0, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  for (let q = 0; q <= QM; q += 200) { m.el('line', { x1: px(q), x2: px(q), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(px(q), Y0 + 16, String(q), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 0; p <= PM; p += 0.5) { m.el('line', { x1: X0, x2: X1, y1: py(p), y2: py(p), stroke: '#1d2a36' }); m.text(X0 - 6, py(p) + 4, p.toFixed(1), { cls: 'gnum', anchor: 'end' }); }
  m.text(X0 + 6, Y1 + 14, 'bar', { cls: 'gnum' });
  const pumpP = (n, q) => CC.p0 * (1 - (q / (n * CC.qMax)) ** 2);
  for (const n of [1, 2]) { const pts = []; for (let q = 0; q <= Math.min(n * CC.qMax, QM); q += 20) pts.push(`${px(q).toFixed(1)},${py(Math.max(pumpP(n, q), 0)).toFixed(1)}`); m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#35b8ff', 'stroke-width': n === 1 ? 2 : 1.4, 'stroke-dasharray': n === 1 ? '' : '6 4' }); }
  m.text(px(700), py(0.95), 'one pump', { cls: 'gnum' }); m.text(px(900), py(2.35), 'two pumps', { cls: 'gnum' });
  const sysLine = m.el('polyline', { points: '', fill: 'none', stroke: '#ffd23f', 'stroke-width': 1.6 });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#ffb347', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.on((s) => {
    const n = (s.m.swp1.on ? 1 : 0) + (s.m.swp2.on ? 1 : 0), q = s.sw.flow;
    if (!n || q < 5) { sysLine.setAttribute('points', ''); dot.setAttribute('visibility', 'hidden'); return; }
    const p = clamp(s.sw.p - 0.3 + s.sw.dpStr, 0, PM), K = p / (q * q), pts = [];
    for (let x = 0; x <= QM; x += 40) { const y = K * x * x; if (y > PM) break; pts.push(`${px(x).toFixed(1)},${py(y).toFixed(1)}`); }
    sysLine.setAttribute('points', pts.join(' ')); dot.setAttribute('visibility', 'visible'); dot.setAttribute('cx', px(Math.min(q, QM))); dot.setAttribute('cy', py(p));
  });
  m.text(X0, 868, 'Flow in m³/h. Yellow: chest, coolers and overboard line as they are now.', { cls: 'gnum' });

  // ------------------------------------------------------------------ the two coolers
  const cooler = (i, bx, by) => {
    const c = (s) => s.sw.c[i], n = i + 1, sv = i ? 'swCc2' : 'swCc1', fv = i ? 'ltCc2' : 'ltCc1';
    m.box(bx, by, 640, 395, `No.${n} CENTRAL COOLER`);
    const PX0 = bx + 235, PX1 = bx + 405, PY0 = by + 70, PY1 = by + 270;
    m.el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: '#141d27', stroke: '#6f8194', 'stroke-width': 1.6 });
    for (let x = PX0 + 10; x < PX1; x += 10) m.el('line', { x1: x, x2: x, y1: PY0 + 6, y2: PY1 - 6, stroke: '#3a4857' });
    const fwF = (s) => c(s).qf > 2, sF = (s) => c(s).q > 2;
    // LT water: in at the top left, out at the bottom left
    m.pipe([[bx + 20, PY0 + 25], [PX0, PY0 + 25]], 'lt', fwF); m.pipe([[PX0, PY1 - 25], [bx + 20, PY1 - 25]], 'lt', fwF);
    m.valve(bx + 190, PY0 + 25, fv, { label: 'LT in', ly: -18, name: `LT water to No.${n} central cooler` });
    // sea water: in at the bottom right, out at the top right (back-flushing: the other way)
    m.pipe([[bx + 620, PY1 - 25], [PX1, PY1 - 25]], 'sw', sF); m.pipe([[PX1, PY0 + 25], [bx + 620, PY0 + 25]], 'sw', sF);
    m.valve(bx + 450, PY1 - 25, sv, { label: 'SW in', ly: 30 });
    m.val(bx + 30, PY0 + 58, { label: 'LT in', fn: (s) => s.lt.tRet, unit: '°C', w: 80 });
    m.val(bx + 120, PY0 + 58, { label: 'LT flow', fn: (s) => c(s).qf, unit: 'm³/h', dec: 0, w: 90 });
    m.val(bx + 30, PY0 + 118, { label: 'LT out', fn: (s) => c(s).tFw, unit: '°C', w: 80 });
    m.val(bx + 120, PY0 + 118, { label: 'LT Δp', fn: (s) => c(s).dpF, unit: 'bar', dec: 2, w: 90 });
    m.val(bx + 425, PY0 + 58, { label: 'SW out', fn: (s) => c(s).tSw, unit: '°C', w: 80, alarm: 'CC-SW-TH' });
    m.val(bx + 515, PY0 + 58, { label: 'SW flow', fn: (s) => c(s).q, unit: 'm³/h', dec: 0, w: 90 });
    m.val(bx + 425, PY0 + 118, { label: 'SW in', fn: (s) => s.env.tSea, unit: '°C', w: 80 });
    m.val(bx + 515, PY0 + 118, { label: 'SW Δp', fn: (s) => c(s).dpS, unit: 'bar', dec: 2, w: 90 });
    const ry = by + 318;
    m.val(bx + 30, ry, { label: 'Heat', fn: (s) => c(s).kw, unit: 'kW', dec: 0, w: 90 });
    m.val(bx + 130, ry, { label: 'Mean temp. diff.', fn: (s) => c(s).lmtd, unit: 'K', dec: 1, w: 105 });
    m.val(bx + 245, ry, { label: 'k·A measured', fn: (s) => c(s).ua / 1000, unit: 'kW/K', dec: 0, w: 105 });
    m.val(bx + 360, ry, { label: 'k·A clean', fn: (s) => c(s).uaC / 1000, unit: 'kW/K', dec: 0, w: 105 });
    m.val(bx + 475, ry, { label: 'Of the clean value', fn: (s) => 100 * c(s).k, unit: '%', dec: 0, w: 110 });
    m.bar(bx + 30, by + 372, 555, 10, { fn: (s) => c(s).k, min: 0, max: 1, horiz: true, warn: (s) => c(s).k < 0.75 });
    m.button(bx + 250, by + 32, 140, 26, 'BACK-FLUSH', () => sim.set(`sw.bf.${i}`, sim.s.sw.bf[i] ? 0 : 1, `No.${n} central cooler: back-flushing of the sea water side`), { active: (s) => !!s.sw.bf[i], color: 'blue' });
    m.dyn(bx + 320, by + 290, (s) => (s.sw.bf[i] ? 'SEA WATER REVERSED' : ''), { cls: 'gnum', anchor: 'middle' });
  };
  cooler(0, 500, 80); cooler(1, 500, 485);

  // ------------------------------------------------------------------ temperatures along the plates
  m.box(1150, 80, 430, 395, 'TEMPERATURES ALONG THE PLATES');
  const TX0 = 1200, TX1 = 1560, TY0 = 420, TY1 = 120, T0 = 15, T1 = 55, tx = (x) => TX0 + (TX1 - TX0) * x, ty = (t) => TY0 - (TY0 - TY1) * (clamp(t, T0, T1) - T0) / (T1 - T0);
  m.el('rect', { x: TX0, y: TY1, width: TX1 - TX0, height: TY0 - TY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let t = T0; t <= T1; t += 5) { m.el('line', { x1: TX0, x2: TX1, y1: ty(t), y2: ty(t), stroke: '#1d2a36' }); m.text(TX0 - 6, ty(t) + 4, String(t), { cls: 'gnum', anchor: 'end' }); }
  m.text(TX0, TY0 + 16, 'LT inlet', { cls: 'gnum' }); m.text(TX1, TY0 + 16, 'LT outlet', { cls: 'gnum', anchor: 'end' }); m.text(TX0 + 6, TY1 + 14, '°C', { cls: 'gnum' });
  const lines = [0, 1].map((i) => ({ h: m.el('polyline', { points: '', fill: 'none', stroke: '#ff8a3d', 'stroke-width': 2, 'stroke-dasharray': i ? '7 4' : '' }), c: m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2, 'stroke-dasharray': i ? '7 4' : '' }) }));
  m.el('line', { x1: 1200, x2: 1230, y1: 448, y2: 448, stroke: '#ff8a3d', 'stroke-width': 2 }); m.text(1236, 452, 'LT water', { cls: 'gnum' });
  m.el('line', { x1: 1300, x2: 1330, y1: 448, y2: 448, stroke: '#35b8ff', 'stroke-width': 2 }); m.text(1336, 452, 'sea water', { cls: 'gnum' });
  m.text(1420, 452, 'solid No.1 · dashed No.2', { cls: 'gnum' });
  m.on((s) => {
    for (let i = 0; i < 2; i++) {
      const c = s.sw.c[i], Ch = (c.qf * 990 / 3600) * CP_W, Cc = (c.q * 1025 / 3600) * CP_SW, par = !!s.sw.bf[i];
      if (!(Ch > 1) || !(Cc > 1) || !(c.ua > 0)) { lines[i].h.setAttribute('points', ''); lines[i].c.setAttribute('points', ''); continue; }
      let th = s.lt.tRet, tc = par ? s.env.tSea : s.env.tSea + (c.kw * 1000) / Cc; const N = 24, ph = [], pc = [];
      for (let k = 0; k <= N; k++) { ph.push(`${tx(k / N).toFixed(1)},${ty(th).toFixed(1)}`); pc.push(`${tx(k / N).toFixed(1)},${ty(tc).toFixed(1)}`); const dq = (c.ua * (th - tc)) / N; th -= dq / Ch; tc += par ? dq / Cc : -dq / Cc; }
      lines[i].h.setAttribute('points', ph.join(' ')); lines[i].c.setAttribute('points', pc.join(' '));
    }
  });

  // ------------------------------------------------------------------ three-way valve
  m.box(1150, 485, 430, 395, 'LT TEMPERATURE CONTROL VALVE');
  m.val(1170, 545, { label: 'LT SUPPLY TEMP', fn: (s) => s.lt.tSup, unit: '°C', w: 115, alarm: 'LT-TH' });
  m.val(1300, 545, { label: 'Set-point', fn: (s) => s.ctl.ltT.sp, unit: '°C', w: 90, set: () => ui.ctlPopup('ltT') });
  m.val(1405, 545, { label: 'LT return', fn: (s) => s.lt.tRet, unit: '°C', w: 90 });
  m.val(1170, 610, { label: 'Controller output', fn: (s) => 100 * s.ctl.ltT.out, unit: '%', dec: 0, w: 115 });
  m.val(1300, 610, { label: 'Valve to coolers', fn: (s) => 100 * s.lt.x, unit: '%', dec: 0, w: 110, alarm: 'LT-TCV' });
  m.val(1425, 610, { label: 'After coolers', fn: (s) => s.lt.tCcOut, unit: '°C', w: 95 });
  m.val(1170, 675, { label: 'Heat to the sea', fn: (s) => s.sw.qCc / 1000, unit: 'kW', dec: 0, w: 115 });
  m.val(1300, 675, { label: 'SW outlet (mixed)', fn: (s) => s.sw.tOut, unit: '°C', w: 110 });
  m.button(1170, 720, 130, 28, 'HANDWHEEL', () => { const s = sim.s; if (!s.lt.hand) sim.set('lt.xHand', Math.round(s.lt.x * 20) / 20, null); sim.set('lt.hand', s.lt.hand ? 0 : 1, 'LT temperature control valve: handwheel engaged'); }, { active: (s) => !!s.lt.hand, color: 'blue' });
  const turn = (d) => () => { const s = sim.s; if (!s.lt.hand) { ui.toast('Engage the handwheel first: the actuator holds the valve.'); return; } sim.set('lt.xHand', clamp(Math.round((s.lt.xHand + d) * 20) / 20, 0, 1), 'LT temperature control valve by hand, share to the coolers'); };
  m.button(1315, 720, 110, 28, 'LESS  −5 %', turn(-0.05)); m.button(1440, 720, 110, 28, 'MORE  +5 %', turn(0.05));
  ['The valve sends a share of the LT water through the coolers and the', 'rest past them. A cooler takes less heat when it is fouled (smaller', 'k·A at the same flows), when its sea water is short (warm outlet,', 'high pressure drop) or when the sea is warm; the valve hides all three', 'until it is fully open. To take a cooler out, shut both of its sides.'].forEach((t, k) => m.text(1170, 778 + 16 * k, t, { cls: 'gnum' }));
  return m;
}
