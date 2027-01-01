// Boiler water level and feed: the gauge glass with its three cocks beside the remote indication,
// the level control with one or two elements and the record of level, steam and feed over the
// last ten minutes, the feed pumps on their curve against the drum pressure, the hotwell with its
// temperature and the suction head it leaves the pumps.
import { Mimic } from '../svg.js';
import { FW, feedPumps } from '../../models/feedwater.js';
import { clamp, fmt } from '../../core/util.js';

export function feedwater(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, st = (s) => s.stm, g = (s) => s.stm.gg;
  m.title('Boiler Water Level & Feed', 'Gauge glass and remote level · swell and shrink · one and two element control · feed pumps against the drum pressure · hotwell');
  const hot = (s) => st(s).p > 0.3;

  // ------------------------------------------------------------------ gauge glass
  m.box(20, 80, 430, 800, 'GAUGE GLASS AND LEVEL INDICATION');
  const GT = 190, GB = 510, GX = 215, gy = (p) => GB - (GB - GT) * clamp(p, 0, 100) / 100;
  m.el('rect', { x: 40, y: 130, width: 90, height: 440, rx: 10, fill: '#232f3c', stroke: '#6f8194', 'stroke-width': 2 });
  m.text(85, 300, 'BOILER', { cls: 'devlabel', anchor: 'middle' }); m.text(85, 316, 'DRUM', { cls: 'devlabel', anchor: 'middle' });
  m.text(85, 160, 'steam', { cls: 'gnum', anchor: 'middle' }); m.text(85, 552, 'water', { cls: 'gnum', anchor: 'middle' });
  // connections with the steam cock (top) and the water cock (bottom), drain below
  const sOpen = (s) => !!g(s).s, wOpen = (s) => !!g(s).w, dOpen = (s) => !!g(s).d;
  m.pipe([[130, GT - 20], [GX, GT - 20], [GX, GT]], 'stm', (s) => hot(s) && sOpen(s) && dOpen(s), { thin: true });
  m.pipe([[130, GB + 20], [GX, GB + 20], [GX, GB]], 'fw', (s) => hot(s) && wOpen(s) && dOpen(s), { thin: true });
  m.pipe([[GX, GB + 20], [GX, GB + 85]], 'fw', (s) => hot(s) && dOpen(s) && (sOpen(s) || wOpen(s)), { thin: true });
  const cock = (x, y, open, rot) => { const c = m.el('path', { d: 'M-10 -7 L10 7 L10 -7 L-10 7 Z', transform: `translate(${x} ${y}) rotate(${rot})`, stroke: '#cfd8e3', 'stroke-width': 1.5 }); m.on((s) => c.setAttribute('fill', open(s) ? '#3ddc84' : '#1b2733')); };
  cock(172, GT - 20, sOpen, 0); cock(172, GB + 20, wOpen, 0); cock(GX, GB + 58, dOpen, 90);
  m.el('rect', { x: GX - 13, y: GT, width: 26, height: GB - GT, fill: '#0b1118', stroke: '#9fb0c2', 'stroke-width': 1.6 });
  const water = m.el('rect', { x: GX - 11, y: GB, width: 22, height: 0, fill: '#35b8ff', 'fill-opacity': 0.75 });
  m.on((s) => { const y = gy(g(s).lvl); water.setAttribute('y', y); water.setAttribute('height', GB - y); });
  for (const [p, t] of [[100, '100'], [82, 'high'], [50, 'normal'], [30, 'low'], [15, 'trip'], [0, '0']]) {
    m.el('line', { x1: GX - 21, x2: GX - 13, y1: gy(p), y2: gy(p), stroke: p === 15 ? '#ff5a5a' : '#9fb0c2', 'stroke-width': 1.4 });
    m.text(GX - 25, gy(p) + 4, t, { cls: 'gnum', anchor: 'end' });
  }
  m.text(GX, GT - 34, 'GLASS', { cls: 'devlabel', anchor: 'middle' });
  const tog = (k, name) => () => sim.set(`stm.gg.${k}`, sim.s.stm.gg[k] ? 0 : 1, `Boiler gauge glass: ${name} ${sim.s.stm.gg[k] ? 'shut' : 'opened'}`);
  m.button(250, GT - 36, 120, 30, 'STEAM COCK', tog('s', 'steam cock'), { active: sOpen, color: 'green' });
  m.button(250, GB + 4, 120, 30, 'WATER COCK', tog('w', 'water cock'), { active: wOpen, color: 'green' });
  m.button(250, GB + 44, 120, 30, 'DRAIN COCK', tog('d', 'drain cock'), { active: dOpen, color: 'amber' });
  m.dyn(40, 612, (s) => (dOpen(s) ? (hot(s) ? `From the drain: ${g(s).blow}` : 'No pressure in the boiler: nothing blows') : ''), { cls: 'mid' });
  // remote indication beside the glass
  m.text(408, GT - 34, 'REMOTE', { cls: 'devlabel', anchor: 'middle' });
  m.bar(400, GT, 16, GB - GT, { min: 0, max: 100, fn: (s) => st(s).level, mark: 50, warn: (s) => st(s).level < 30 || st(s).level > 82 });
  m.val(40, 650, { label: 'Level in the glass', fn: (s) => g(s).lvl, unit: '%', dec: 0, w: 120 });
  m.val(175, 650, { label: 'Remote level', fn: (s) => st(s).level, unit: '%', dec: 0, w: 120, alarm: ['BLR-LL', 'BLR-LH'] });
  m.val(310, 650, { label: 'Drum pressure', fn: (s) => st(s).p, unit: 'bar', dec: 2, w: 120, alarm: ['BLR-PL', 'BLR-PH'] });
  m.lamp(48, 706, { label: 'LOW-LOW LEVEL SWITCH (burner trip, its own float)', color: 'red', fn: (s) => st(s).lvl < FW.llTrip });
  m.text(40, 744, 'Blowing the glass down: shut the water cock, open the drain: steam must blow.', { cls: 'gnum' });
  m.text(40, 762, 'Shut the steam cock, open the water cock: water must blow. Shut the drain, open', { cls: 'gnum' });
  m.text(40, 780, 'both cocks: the water must come back at once. A level that returns slowly or', { cls: 'gnum' });
  m.text(40, 798, 'stands still while the remote level moves is a false level.', { cls: 'gnum' });
  m.text(40, 824, 'A cold boiler is filled to the lower part of the glass: the water swells by', { cls: 'gnum' });
  m.text(40, 842, 'about a tenth while steam is raised.', { cls: 'gnum' });

  // ------------------------------------------------------------------ level control and record
  m.box(460, 80, 560, 800, 'LEVEL CONTROL · RECORD OF THE LAST TEN MINUTES');
  m.val(480, 122, { label: 'Remote level', fn: (s) => st(s).level, unit: '%', dec: 1, w: 115, alarm: ['BLR-LL', 'BLR-LH'] });
  m.val(610, 122, { label: 'Set-point', fn: (s) => s.ctl.blrLvl.sp, unit: '%', dec: 0, w: 115, set: () => ui.ctlPopup('blrLvl') });
  m.val(740, 122, { label: 'Controller output', fn: (s) => s.ctl.blrLvl.out * 100, unit: '%', dec: 0, w: 125 });
  m.val(880, 122, { label: 'Feed valve', fn: (s) => st(s).fv * 100, unit: '%', dec: 0, w: 120 });
  m.val(480, 180, { label: 'Steam flow', fn: (s) => st(s).steam, unit: 'kg/h', dec: 0, w: 115 });
  m.val(610, 180, { label: 'Feed flow', fn: (s) => st(s).feed, unit: 'kg/h', dec: 0, w: 115 });
  m.dyn(740, 196, (s) => (s.ctl.blrLvl.auto ? 'Controller in AUTO' : 'Controller in MANUAL: feed by hand'), { cls: 'mid' });
  const el2 = (v) => () => sim.set('stm.lc2', v, v ? 'Boiler level control: two elements (steam flow and level)' : 'Boiler level control: single element (level only)');
  m.button(480, 222, 170, 30, 'TWO ELEMENTS', el2(1), { active: (s) => !!st(s).lc2, color: 'green' });
  m.button(660, 222, 170, 30, 'SINGLE ELEMENT', el2(0), { active: (s) => !st(s).lc2, color: 'amber' });
  m.dyn(480, 274, (s) => (st(s).lc2 ? 'Steam flow moves the feed valve at once; the level controller trims.' : 'Level only: after a load step the swell first moves the valve the wrong way.'), { cls: 'gnum' });
  // two strip charts over a common time axis
  const X0 = 520, X1 = 1000, SPAN = 600, tx = (age) => X1 - (X1 - X0) * clamp(age / SPAN, 0, 1);
  const chart = (y0, y1, lo, hi, step, unit, dec) => {
    const py = (v) => y0 - (y0 - y1) * (clamp(v, lo, hi) - lo) / (hi - lo);
    m.el('rect', { x: X0, y: y1, width: X1 - X0, height: y0 - y1, fill: '#0b1118', stroke: '#3a4857' });
    for (let v = lo; v <= hi + 1e-9; v += step) { m.el('line', { x1: X0, x2: X1, y1: py(v), y2: py(v), stroke: '#1d2a36' }); m.text(X0 - 6, py(v) + 4, v.toFixed(dec), { cls: 'gnum', anchor: 'end' }); }
    for (let a = 0; a <= SPAN; a += 120) m.el('line', { x1: tx(a), x2: tx(a), y1: y1, y2: y0, stroke: '#1d2a36' });
    m.text(X0 + 6, y1 + 14, unit, { cls: 'gnum' });
    return py;
  };
  const pyL = chart(540, 310, 20, 90, 10, '%', 0), pyF = chart(820, 590, 0, 6000, 1000, 'kg/h', 0);
  for (let a = 0; a <= SPAN; a += 120) m.text(tx(a), 838, a ? `−${a / 60} min` : 'now', { cls: 'gnum', anchor: 'middle' });
  for (const [v, c] of [[82, '#7a5a1e'], [30, '#7a5a1e'], [15, '#7a2a2a']]) m.el('line', { x1: X0, x2: X1, y1: pyL(v), y2: pyL(v), stroke: c, 'stroke-dasharray': '6 5' });
  const line = (color, w) => m.el('polyline', { points: '', fill: 'none', stroke: color, 'stroke-width': w });
  const lRem = line('#35b8ff', 1.8), lGl = line('#3ddc84', 1.4), lStm = line('#ffb347', 1.8), lFd = line('#35b8ff', 1.8);
  m.el('line', { x1: X0 + 60, x2: X0 + 84, y1: 322, y2: 322, stroke: '#35b8ff', 'stroke-width': 2 }); m.text(X0 + 90, 326, 'remote level', { cls: 'gnum' });
  m.el('line', { x1: X0 + 200, x2: X0 + 224, y1: 322, y2: 322, stroke: '#3ddc84', 'stroke-width': 2 }); m.text(X0 + 230, 326, 'gauge glass', { cls: 'gnum' });
  m.el('line', { x1: X0 + 60, x2: X0 + 84, y1: 602, y2: 602, stroke: '#ffb347', 'stroke-width': 2 }); m.text(X0 + 90, 606, 'steam', { cls: 'gnum' });
  m.el('line', { x1: X0 + 200, x2: X0 + 224, y1: 602, y2: 602, stroke: '#35b8ff', 'stroke-width': 2 }); m.text(X0 + 230, 606, 'feed', { cls: 'gnum' });
  const H = [];
  m.on((s) => {
    const last = H[H.length - 1];
    if (last && s.t < last.t) H.length = 0;                                   // another condition was loaded
    if (H.length && s.t - H[H.length - 1].t < 2) return;
    H.push({ t: s.t, a: st(s).level, b: g(s).lvl, c: st(s).steam, d: st(s).feed });
    while (H.length && s.t - H[0].t > SPAN) H.shift();
    const pts = (k, py) => H.map((h) => `${tx(s.t - h.t).toFixed(1)},${py(h[k]).toFixed(1)}`).join(' ');
    lRem.setAttribute('points', pts('a', pyL)); lGl.setAttribute('points', pts('b', pyL)); lStm.setAttribute('points', pts('c', pyF)); lFd.setAttribute('points', pts('d', pyF));
  });
  m.text(480, 866, 'Dashed: high and low level alarm, burner trip.', { cls: 'gnum' });

  // ------------------------------------------------------------------ feed pumps on their curve
  m.box(1030, 80, 550, 395, 'FEED PUMPS: CURVE AGAINST THE DRUM PRESSURE');
  const QX0 = 1085, QX1 = 1555, QY0 = 425, QY1 = 120, QM = 8000, PM = 14, qx = (q) => QX0 + (QX1 - QX0) * clamp(q, 0, QM) / QM, qy = (p) => QY0 - (QY0 - QY1) * clamp(p, 0, PM) / PM;
  m.el('rect', { x: QX0, y: QY1, width: QX1 - QX0, height: QY0 - QY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let q = 0; q <= QM; q += 2000) { m.el('line', { x1: qx(q), x2: qx(q), y1: QY1, y2: QY0, stroke: '#1d2a36' }); m.text(qx(q), QY0 + 16, String(q), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 0; p <= PM; p += 2) { m.el('line', { x1: QX0, x2: QX1, y1: qy(p), y2: qy(p), stroke: '#1d2a36' }); m.text(QX0 - 6, qy(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  m.text(QX0 + 6, QY1 + 14, 'bar', { cls: 'gnum' }); m.text(QX0 + 6, QY0 - 8, 'kg/h', { cls: 'gnum' });
  { const pts = []; for (let q = 0; q <= QM; q += 200) pts.push(`${qx(q).toFixed(1)},${qy(FW.p0 * (1 - (q / 3600 / FW.qMax) ** 2)).toFixed(1)}`); m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }); }
  m.text(qx(5200), qy(FW.p0) - 6, 'one pump as new', { cls: 'gnum' });
  const drumL = m.el('line', { x1: QX0, x2: QX1, y1: 0, y2: 0, stroke: '#ff7a59', 'stroke-width': 1.4, 'stroke-dasharray': '8 5' });
  const drumT = m.text(QX1 - 6, 0, 'drum pressure', { cls: 'gnum', anchor: 'end' });
  const sysL = m.el('polyline', { points: '', fill: 'none', stroke: '#ffd23f', 'stroke-width': 1.6 });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#ffb347', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.on((s) => {
    const p = st(s).p, y = qy(p); drumL.setAttribute('y1', y); drumL.setAttribute('y2', y); drumT.setAttribute('y', y > QY0 - 20 ? y - 6 : y + 14);
    const on = s.m.bfw1.on || s.m.bfw2.on, q = st(s).feed;
    dot.setAttribute('visibility', on ? 'visible' : 'hidden'); dot.setAttribute('cx', qx(q)); dot.setAttribute('cy', qy(st(s).pFw));
    if (!on || q < 20) { sysL.setAttribute('points', ''); return; }
    const K = Math.max(st(s).pFw - p, 0) / (q * q), pts = [];
    for (let x = 0; x <= QM; x += 250) { const v = p + K * x * x; if (v > PM) break; pts.push(`${qx(x).toFixed(1)},${qy(v).toFixed(1)}`); }
    sysL.setAttribute('points', pts.join(' '));
  });
  m.text(1050, 462, 'Yellow: the feed valve as it stands. A point below the blue curve: worn pump or cavitation.', { cls: 'gnum' });

  // ------------------------------------------------------------------ hotwell and suction
  m.box(1030, 485, 550, 395, 'HOTWELL AND FEED PUMP SUCTION');
  const fd = (s) => st(s).feed > 5;
  m.tank(1050, 530, 130, 120, { label: 'HOTWELL', level: (s) => st(s).hw.level, text: (s) => `${fmt(st(s).hw.level * 100, 0)} % · ${fmt(st(s).hw.t, 0)} °C`, kind: 'fw' });
  m.pipe([[1180, 630], [1225, 630]], 'cond', fd); m.pipe([[1225, 560], [1225, 700]], 'cond', fd);
  m.pipe([[1225, 560], [1345, 560]], 'cond', (s) => s.m.bfw1.on && fd(s)); m.pipe([[1225, 700], [1345, 700]], 'cond', (s) => s.m.bfw2.on && fd(s));
  m.pump(1285, 560, 'bfw1', { label: 'Feed pump 1', ly: -24, r: 15 }); m.pump(1285, 700, 'bfw2', { label: 'Feed pump 2', ly: 34, r: 15 });
  m.pipe([[1345, 560], [1345, 700]], 'cond', fd); m.pipe([[1345, 630], [1548, 630]], 'cond', fd); m.arrow(1556, 630, 0, 'cond');
  m.cvalve(1420, 630, 'blrLvl', { ty: 30 }); m.valve(1495, 630, 'blrFeedV', { label: 'Feed check', ly: -18, name: 'Boiler feed valve' });
  m.text(1568, 654, 'to the drum', { cls: 'gnum', anchor: 'end' });
  m.val(1390, 532, { label: 'Feed pressure', fn: (s) => st(s).pFw, unit: 'bar', dec: 1, w: 110, alarm: 'BFW-PL' });
  m.val(1050, 690, { label: 'Hotwell temperature', fn: (s) => st(s).hw.t, unit: '°C', dec: 1, w: 130, alarm: 'BLR-HW-TH' });
  m.val(1050, 748, { label: 'Oxygen in the feed', fn: (s) => (s.chem ? s.chem.hw.o2 : 0), unit: 'ppm', dec: 1, w: 130 });
  m.val(1050, 806, { label: 'Condensate return', fn: (s) => (st(s).ret || 0) * 3600, unit: 'kg/h', dec: 0, w: 130 });
  m.val(1200, 806, { label: 'Make-up', fn: (s) => (st(s).mk || 0) * 3600, unit: 'kg/h', dec: 0, w: 110 });
  m.val(1390, 748, { label: 'Suction head available', fn: (s) => st(s).npsha, unit: 'm', dec: 1, w: 150 });
  m.val(1390, 806, { label: 'Suction head required', fn: (s) => st(s).npshr, unit: 'm', dec: 1, w: 150 });
  m.lamp(1398, 700, { label: 'CAVITATION', color: 'red', fn: (s) => feedPumps(s).n > 0 && st(s).cav < 0.95 });
  m.lamp(1208, 760, { label: 'VAPOUR AT THE VENT', color: 'amber', fn: (s) => st(s).hw.vap > 0 });
  m.text(1050, 862, 'A hot hotwell drives the oxygen out of the feed water but leaves the pumps less suction head.', { cls: 'gnum' });
  return m;
}
