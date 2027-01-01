// Hydraulic power supply of the main engine: filter, engine-driven pumps with their swash plates,
// start-up pumps, safety and accumulator block, the six hydraulic cylinder units, the pressure
// over one revolution and the oil the engine takes against what the pumps can deliver.
import { Mimic } from '../svg.js';
import { HPS, hpsSet, hpsDemand, hpsCapacity } from '../../models/hps.js';
import { ME } from '../../models/mainengine.js';
import { clamp, fmt } from '../../core/util.js';

export function hps(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, H = HPS;
  m.title('ME Hydraulic Power Supply', 'System oil at about 300 bar for fuel injection and exhaust valves · three engine-driven pumps · two electric start-up pumps · accumulators');
  const turning = (s) => Math.abs(s.me.rpm) > 3;
  const okP = (s, i) => !(i === 1 && s.f.hps_pump);
  const nOk = (s) => (s.f.hps_pump ? 2 : 3);

  // ============================ supply unit ============================
  m.box(20, 80, 1080, 420, 'HYDRAULIC POWER SUPPLY UNIT (ON THE ENGINE)');
  // oil from the main lubricating oil system, filters
  m.text(40, 122, 'from the main', { cls: 'note' }); m.text(40, 136, 'LO system', { cls: 'note' });
  m.val(40, 160, { label: 'LO pressure', fn: (s) => s.lo.pIn, unit: 'bar', dec: 1, w: 92 });
  m.pipe([[132, 171], [170, 171], [170, 140], [200, 140]], 'lo', (s) => !s.hps.fltSel && s.lo.pIn > 0.3);
  m.pipe([[170, 171], [170, 220], [200, 220]], 'lo', (s) => !!s.hps.fltSel && s.lo.pIn > 0.3);
  const flt = [0, 1].map((k) => m.el('rect', { x: 200, y: 116 + k * 80, width: 150, height: 48, rx: 4, fill: '#16212c', stroke: '#6f8194', 'stroke-width': 1.5 }));
  m.text(275, 136, 'AUTOMATIC FILTER', { cls: 'devlabel', anchor: 'middle' }); m.text(275, 216, 'REDUNDANT FILTER', { cls: 'devlabel', anchor: 'middle' });
  m.dyn(275, 154, (s) => (s.hps.fltSel ? 'isolated' : s.f.hps_filter ? 'back-flushing: NO' : 'back-flushing'), { cls: 'note', anchor: 'middle' });
  m.dyn(275, 234, (s) => (s.hps.fltSel ? 'in service' : 'stand-by, clean'), { cls: 'note', anchor: 'middle' });
  m.on((s) => { flt[0].setAttribute('stroke', s.hps.fltSel ? '#3a4857' : s.hps.dpFlt > H.fltHigh ? '#ff5b4a' : '#34d17a'); flt[1].setAttribute('stroke', s.hps.fltSel ? '#34d17a' : '#3a4857'); });
  m.button(200, 262, 72, 28, 'AUTOM.', () => sim.set('hps.fltSel', 0, 'Hydraulic oil: automatic filter in service'), { active: (s) => !s.hps.fltSel, color: 'green' });
  m.button(278, 262, 72, 28, 'REDUND.', () => sim.set('hps.fltSel', 1, 'Hydraulic oil: redundant filter in service'), { active: (s) => !!s.hps.fltSel, color: 'amber' });
  m.pipe([[350, 140], [380, 140], [380, 180], [410, 180]], 'lo', (s) => !s.hps.fltSel && s.lo.pIn > 0.3);
  m.pipe([[350, 220], [380, 220], [380, 180]], 'lo', (s) => !!s.hps.fltSel && s.lo.pIn > 0.3);
  m.val(40, 330, { label: 'Filter Δp', fn: (s) => s.hps.dpFlt, unit: 'bar', dec: 2, w: 92, alarm: 'ME-HPS-FLT' });
  m.val(146, 330, { label: 'Pump suction', fn: (s) => s.hps.pSuc, unit: 'bar', dec: 1, w: 92 });
  m.text(40, 376, 'The pumps need oil under pressure at', { cls: 'note' }); m.text(40, 392, 'their suction: a clogged filter starves them.', { cls: 'note' });

  // suction header and the three engine-driven pumps
  m.pipe([[410, 180], [410, 132], [470, 132]], 'lo', (s) => s.hps.pSuc > 0.2, { thin: true });
  m.pipe([[410, 180], [410, 196], [470, 196]], 'lo', (s) => s.hps.pSuc > 0.2, { thin: true });
  m.pipe([[410, 196], [410, 260], [470, 260]], 'lo', (s) => s.hps.pSuc > 0.2, { thin: true });
  m.pipe([[410, 260], [410, 350], [474, 350]], 'lo', (s) => s.hps.pSuc > 0.2, { thin: true });
  m.pipe([[410, 350], [410, 430], [474, 430]], 'lo', (s) => s.hps.pSuc > 0.2, { thin: true });
  const body = [0, 1, 2].map((i) => {
    const y = 132 + i * 64;
    const c = m.el('circle', { cx: 492, cy: y, r: 22, fill: '#16212c', stroke: '#6f8194', 'stroke-width': 2 });
    m.el('path', { d: `M${492 - 9} ${y - 13} L${492 + 17} ${y} L${492 - 9} ${y + 13} Z`, fill: '#6f8194' });
    m.text(528, y - 14, `MAIN PUMP ${i + 1}`, { cls: 'devlabel' });
    m.bar(528, y - 6, 150, 12, { min: 0, max: 1, horiz: true, fn: (s) => s.hps.u[i] });
    m.dyn(686, y + 5, (s) => (okP(s, i) ? `${fmt(s.hps.u[i] * 100, 0)} %` : 'FAILED'), { cls: 'note' });
    m.pipe([[514, y], [528, y]], 'lo', (s) => s.hps.u[i] > 0.02 && turning(s), { thin: true });
    m.pipe([[740, y], [790, y]], 'fo', (s) => s.hps.u[i] > 0.02 && turning(s), { thin: true });
    return c;
  });
  m.on((s) => body.forEach((c, i) => c.setAttribute('stroke', !okP(s, i) ? '#ff5b4a' : turning(s) && s.hps.u[i] > 0.02 ? '#34d17a' : '#6f8194')));
  m.text(470, 304, 'engine-driven through a step-up gear · bar: stroke', { cls: 'note' });
  // start-up pumps
  m.pump(492, 350, 'hsp1', { label: 'Start-up pump 1', lx: 86, ly: -8, r: 18 }); m.pump(492, 430, 'hsp2', { label: 'Start-up pump 2', lx: 86, ly: -8, r: 18 });
  m.pipe([[510, 350], [790, 350]], 'fo', (s) => !!s.m.hsp1.on, { thin: true }); m.pipe([[510, 430], [770, 430], [770, 350]], 'fo', (s) => !!s.m.hsp2.on, { thin: true });
  m.text(540, 372, `electric, ${H.qStart * 60} l/min, relief valve ${H.pStart} bar`, { cls: 'note' });
  m.button(540, 446, 66, 28, 'AUTO', () => sim.set('hps.auto', 1, 'Hydraulic start-up pumps AUTO'), { active: (s) => !!s.hps.auto, color: 'green' });
  m.button(612, 446, 76, 28, 'MANUAL', () => sim.set('hps.auto', 0, 'Hydraulic start-up pumps MANUAL'), { active: (s) => !s.hps.auto, color: 'amber' });
  m.button(40, 446, 108, 28, 'DUTY: No.1', () => sim.set('hps.duty', 0, 'Hydraulic start-up pump No.1 selected as duty pump'), { active: (s) => !s.hps.duty, color: 'green' });
  m.button(154, 446, 108, 28, 'DUTY: No.2', () => sim.set('hps.duty', 1, 'Hydraulic start-up pump No.2 selected as duty pump'), { active: (s) => !!s.hps.duty, color: 'green' });
  m.text(40, 416, 'AUTO: the duty pump runs while the engine is', { cls: 'note' }); m.text(40, 432, 'prepared and turning below 30 r/min', { cls: 'note' });
  m.text(276, 464, 'MANUAL: click a pump', { cls: 'note' });

  // high-pressure header, safety and accumulator block
  m.pipe([[790, 132], [790, 350]], 'fo', (s) => s.hps.p > 20);
  m.pipe([[790, 196], [850, 196]], 'fo', (s) => s.hps.p > 20);
  const blk = m.el('rect', { x: 850, y: 104, width: 230, height: 236, rx: 5, fill: '#121b25', stroke: '#6f8194', 'stroke-width': 1.5 });
  m.text(965, 122, 'SAFETY AND ACCUMULATOR BLOCK', { cls: 'devlabel', anchor: 'middle' });
  const acc = [0, 1, 2, 3].map((k) => {
    const x = 866 + k * 34;
    m.el('rect', { x, y: 136, width: 24, height: 84, rx: 11, fill: '#0b1118', stroke: '#8fa3b6', 'stroke-width': 1.5 });
    return m.el('rect', { x: x + 2, y: 218, width: 20, height: 0, rx: 3, fill: '#c98a2b' });
  });
  m.text(866, 236, 'brown: oil', { cls: 'note' });
  m.on((s) => {
    const share = 1 - (s.f.hps_accu || 0), n = share * 4, fillN = clamp(s.hps.acc / (H.accV * Math.max(share, 0.01)), 0, 1);
    acc.forEach((r, k) => { const alive = clamp(n - k, 0, 1), hh = alive > 0.5 ? 80 * (0.08 + 0.6 * fillN) : s.hps.p > 5 ? 80 : 0; r.setAttribute('y', 218 - hh); r.setAttribute('height', hh); r.setAttribute('fill', alive > 0.5 ? '#c98a2b' : '#7a4a22'); });
    blk.setAttribute('stroke', s.hps.qRel > 0.02 ? '#ff5b4a' : '#6f8194');
  });
  m.lamp(1012, 150, { label: 'Safety', fn: (s) => s.hps.qRel > 0.02, color: 'red' }); m.text(1027, 182, 'lifting', { cls: 'note' }); m.text(1027, 168, 'valve', { cls: 'note' });
  m.val(1004, 214, { label: 'Oil stored', fn: (s) => s.hps.acc, unit: 'l', dec: 1, w: 70 });
  m.val(866, 268, { label: 'PRESSURE', fn: (s) => s.hps.p, unit: 'bar', dec: 0, w: 96, alarm: 'ME-HPS-PL' });
  m.val(972, 268, { label: 'Set point', fn: (s) => s.hps.set, unit: 'bar', dec: 0, w: 96 });
  m.dyn(866, 314, (s) => `safety valve ${fmt(H.pSafety * (1 - 0.3 * (s.f.hps_safety || 0)), 0)} bar`, { cls: 'note' }); m.text(866, 330, `nitrogen pre-charge ${H.accP0} bar`, { cls: 'note' });
  m.pipe([[965, 340], [965, 500]], 'fo', (s) => s.hps.p > 20);
  m.val(850, 376, { label: 'Delivered', fn: (s) => (s.hps.q + s.hps.qSt) * 60, unit: 'l/min', dec: 0, w: 100 });
  m.val(980, 376, { label: 'Taken', fn: (s) => s.hps.qd * 60, unit: 'l/min', dec: 0, w: 100 });
  m.val(850, 426, { label: 'Pump power', fn: (s) => s.hps.kW, unit: 'kW', dec: 0, w: 100 });
  m.val(980, 426, { label: 'Fluctuation', fn: (s) => s.hps.rip, unit: 'bar', dec: 0, w: 100, alarm: 'ME-HPS-FLUC' });
  m.lamp(858, 476, { label: 'Ready for start', fn: (s) => s.hps.p >= H.pReady, color: 'green' }); m.text(978, 480, `above ${H.pReady} bar`, { cls: 'note' });

  // ============================ hydraulic cylinder units ============================
  m.box(20, 512, 1080, 368, 'HYDRAULIC CYLINDER UNITS');
  m.pipe([[965, 512], [965, 540], [100, 540]], 'fo', (s) => s.hps.p > 20);
  for (let i = 0; i < ME.z; i++) {
    const x = 40 + i * 176, cx = x + 80;
    const firing = (s) => !!s.hps.hcu[i] && !s.me.cyl[i].cut && s.hps.inj > 0.02 && s.me.idx > 3 && Math.abs(s.me.rpm) > 8;
    m.pipe([[cx, 540], [cx, 566]], 'fo', (s) => s.hps.p > 20 && !!s.hps.hcu[i], { thin: true });
    m.button(x + 22, 566, 116, 28, '', () => sim.set(`hps.hcu.${i}`, sim.s.hps.hcu[i] ? 0 : 1, `HCU No.${i + 1} hydraulic oil inlet valve ${sim.s.hps.hcu[i] ? 'SHUT' : 'OPEN'}`), { active: (s) => !s.hps.hcu[i], color: 'amber' });
    m.dyn(cx, 585, (s) => (s.hps.hcu[i] ? 'INLET OPEN' : 'INLET SHUT'), { cls: 'btnlabel', anchor: 'middle' }).setAttribute('pointer-events', 'none');
    const r = m.el('rect', { x: x + 10, y: 606, width: 140, height: 150, rx: 5, fill: '#121b25', stroke: '#6f8194', 'stroke-width': 1.5 });
    m.text(cx, 624, `HCU ${i + 1}`, { cls: 'devlabel', anchor: 'middle' });
    // accumulators, fuel booster, exhaust valve actuator
    m.el('circle', { cx: x + 32, cy: 650, r: 11, fill: '#0b1118', stroke: '#8fa3b6' }); m.el('circle', { cx: x + 128, cy: 650, r: 11, fill: '#0b1118', stroke: '#8fa3b6' });
    const fb = m.el('rect', { x: x + 22, y: 676, width: 52, height: 40, rx: 3, fill: '#16212c', stroke: '#6f8194' }), ev = m.el('rect', { x: x + 86, y: 676, width: 52, height: 40, rx: 3, fill: '#16212c', stroke: '#6f8194' });
    m.text(x + 48, 692, 'FUEL', { cls: 'gnum', anchor: 'middle' }); m.text(x + 48, 706, 'booster', { cls: 'gnum', anchor: 'middle' });
    m.text(x + 112, 692, 'EXH.', { cls: 'gnum', anchor: 'middle' }); m.text(x + 112, 706, 'valve', { cls: 'gnum', anchor: 'middle' });
    m.dyn(cx, 742, (s) => (!s.hps.hcu[i] ? 'out of action' : s.me.cyl[i].cut ? 'fuel cut out' : firing(s) ? 'injecting' : turning(s) ? 'no fuel' : 'at rest'), { cls: 'note', anchor: 'middle' });
    m.on((s) => {
      const on = !!s.hps.hcu[i] && s.hps.p > 20;
      fb.setAttribute('fill', firing(s) ? '#7a4424' : '#16212c'); ev.setAttribute('fill', on && turning(s) ? '#5a4a1c' : '#16212c');
      r.setAttribute('stroke', i === 3 && s.hps.qLeak > H.leakAl ? '#ff5b4a' : on ? '#6f8194' : '#3a4857');
    });
    m.val(x + 22, 784, { label: 'Exhaust', fn: (s) => s.me.cyl[i].texh, unit: '°C', dec: 0, w: 116 });
    m.lamp(x + 30, 826, { label: 'Leakage', fn: (s) => i === 3 && s.hps.qLeak > H.leakAl, color: 'red', r: 7 });
  }
  m.text(40, 866, 'A unit with its inlet valve shut neither injects fuel nor opens its exhaust valve: the engine runs on the other cylinders at reduced load. Shut it only with the load taken off.', { cls: 'note' });

  // ============================ pressure and balance ============================
  m.box(1115, 80, 465, 800, 'PRESSURE, OIL BALANCE AND LOAD AVAILABLE');
  m.gauge(1215, 190, 74, { label: 'bar', min: 0, max: 350, ticks: 14, labelEvery: 2, fn: (s) => s.hps.p, zones: [[0, H.pLL, 'r'], [H.pLL, H.pLow, 'y'], [H.pHigh, 350, 'r']] });
  m.lamp(1330, 124, { label: 'Start-up pump running', fn: (s) => s.m.hsp1.on || s.m.hsp2.on, color: 'green' });
  m.lamp(1330, 150, { label: 'Main pump failure', fn: (s) => !!s.f.hps_pump && s.hps.dev > 0.3, color: 'red', alarm: 'ME-HPS-PMP' });
  m.lamp(1330, 176, { label: 'Load limited by the supply', fn: (s) => !!s.hps.limOn, color: 'amber', alarm: 'ME-HPS-LIM' });
  m.lamp(1330, 202, { label: 'Pressure below set point', fn: (s) => turning(s) && s.hps.set - s.hps.p > 25, color: 'amber', alarm: 'ME-HPS-DEV' });
  m.lamp(1330, 228, { label: 'HCU leakage', fn: (s) => s.hps.qLeak > H.leakAl, color: 'red', alarm: 'ME-HPS-LEAK' });
  m.lamp(1330, 254, { label: 'Start blocked: no pressure', fn: (s) => !!s.mec.lowHyd, color: 'red', alarm: 'ME-HPS-NR' });
  m.dyn(1135, 296, (s) => (s.hps.limOn ? `Fuel index limited to ${fmt(s.hps.lim, 0)} (now ${fmt(s.me.idx, 0)})` : `Engine ${fmt(Math.abs(s.me.rpm), 0)} r/min · load ${fmt(s.me.load, 0)} % · index ${fmt(s.me.idx, 0)}`), { cls: 'mid' });

  // pressure over one revolution
  const sx = 1160, sy = 330, SW = 390, SH = 130;
  m.el('rect', { x: sx, y: sy, width: SW, height: SH, class: 'barbg' });
  m.text(sx, sy - 8, 'Pressure at the cylinder units over one revolution', { cls: 'note' });
  const yLab = [0, 1, 2].map((k) => m.text(sx - 6, sy + 6 + (k * SH) / 2, '', { cls: 'gnum', anchor: 'end' }));
  for (let k = 1; k <= 5; k++) m.el('line', { x1: sx + (k * SW) / 6, x2: sx + (k * SW) / 6, y1: sy, y2: sy + SH, stroke: '#1f2b37' });
  const trace = m.el('polyline', { fill: 'none', stroke: '#ffb347', 'stroke-width': 2 }), setL = m.el('line', { x1: sx, x2: sx + SW, stroke: '#35b6ff', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' });
  const ORDER = [0, 4, 2, 5, 1, 3];       // firing order 1-5-3-6-2-4
  m.on((s) => {
    const h = s.hps, mid = Math.round(Math.max(h.set, 60) / 10) * 10, span = 40, Y = (p) => sy + SH / 2 - (clamp(p - mid, -span, span) / span) * (SH / 2);
    yLab[0].textContent = mid + span; yLab[1].textContent = mid; yLab[2].textContent = mid - span;
    setL.setAttribute('y1', Y(h.set)); setL.setAttribute('y2', Y(h.set));
    const idxF = s.me.idx / ME.idxR, big = Math.max(H.vExh, H.vFuel * idxF) || 1, pts = [], t = turning(s);
    for (let j = 0; j <= 240; j++) {
      const a = j / 240; let p = h.p + (t ? h.rip * 0.25 : 0);
      if (t) for (let k = 0; k < 6; k++) {
        const c = ORDER[k], live = h.hcu[c] ? 1 : 0;
        const dFuel = live && !s.me.cyl[c].cut ? (H.vFuel * idxF * (1 + h.une * [0.5, -0.7, 0.2, 0.9, -0.4, -0.5][c])) / big : 0, dExh = live ? H.vExh / big : 0;
        for (const [a0, d] of [[k / 6, dFuel], [(k + 0.4) / 6, dExh]]) { let x = a - a0; if (x < 0) x += 1; if (x < 0.14) p -= h.rip * d * Math.exp(-x / 0.035) * 0.8; }
      }
      pts.push(`${(sx + a * SW).toFixed(1)},${Y(p).toFixed(1)}`);
    }
    trace.setAttribute('points', pts.join(' '));
  });
  m.text(sx, sy + SH + 16, 'every injection and every exhaust valve stroke draws on the accumulators', { cls: 'note' });

  // oil taken and oil available along the propeller curve
  const gx = 1170, gy = 520, GW = 380, GH = 190, QM = 4.5;
  const X = (l) => gx + (clamp(l, 0, 110) / 110) * GW, Yq = (q) => gy + GH - (clamp(q, 0, QM) / QM) * GH;
  m.el('rect', { x: gx, y: gy, width: GW, height: GH, class: 'barbg' });
  m.text(gx, gy - 8, 'Oil taken and oil the pumps can deliver [l/s] against engine load (propeller curve)', { cls: 'note' });
  for (let q = 0; q <= QM; q += 1) { m.el('line', { x1: gx, x2: gx + GW, y1: Yq(q), y2: Yq(q), stroke: '#1f2b37' }); m.text(gx - 6, Yq(q) + 4, String(q), { cls: 'gnum', anchor: 'end' }); }
  for (let l = 0; l <= 100; l += 25) { m.el('line', { x1: X(l), x2: X(l), y1: gy, y2: gy + GH, stroke: '#1f2b37' }); m.text(X(l), gy + GH + 16, `${l} %`, { cls: 'gnum', anchor: 'middle' }); }
  const ln = (col, w = 2, dash) => m.el('polyline', { fill: 'none', stroke: col, 'stroke-width': w, ...(dash ? { 'stroke-dasharray': dash } : {}) });
  const capA = ln('#34d17a'), capB = ln('#ffb347', 2, '6 4'), dem = ln('#35b8ff', 2.5), dot = m.el('circle', { r: 6, fill: '#ffffff', stroke: '#0b1118', 'stroke-width': 1.5 });
  // along the propeller curve: speed with the cube root of the load, index with its 2/3 power (approximation)
  const at = (l) => { const x = Math.max(l, 0) / 100; return { rpm: ME.rpmR * Math.cbrt(x), idxF: Math.pow(x, 2 / 3) }; };
  let key = '', avail = 100;
  m.on((s) => {
    const h = s.hps, n = nOk(s), open = h.hcu.reduce((a, x) => a + (x ? 1 : 0), 0), lk = h.hcu[3] ? H.leakMax * (s.f.hps_leak || 0) : 0, suc = clamp((h.pSuc - 0.15) / 0.5, 0, 1) || (turning(s) ? 0 : 1);
    const k = [n, open, lk.toFixed(2), suc.toFixed(2)].join('/');
    if (k !== key) {
      key = k; const p = [[], [], []]; avail = 0;
      for (let l = 0; l <= 110; l += 2) {
        const o = at(l), ps = hpsSet(o.idxF), x = X(l).toFixed(1), d = hpsDemand(o.rpm, o.idxF, ps, open) + lk * Math.sqrt(ps / 300), c = hpsCapacity(o.rpm, ps, n) * suc;
        p[0].push(`${x},${Yq(c).toFixed(1)}`); p[1].push(`${x},${Yq(hpsCapacity(o.rpm, ps, n - 1) * suc).toFixed(1)}`); p[2].push(`${x},${Yq(d).toFixed(1)}`);
        if (l >= 10 && c >= d && avail === l - 2) avail = l; else if (l < 10) avail = l;
      }
      capA.setAttribute('points', p[0].join(' ')); capB.setAttribute('points', p[1].join(' ')); dem.setAttribute('points', p[2].join(' '));
    }
    dot.setAttribute('cx', X(s.me.load)); dot.setAttribute('cy', Yq(h.qd));
  });
  [['#35b8ff', 'taken by the engine', ''], ['#34d17a', 'pumps in service, full stroke', ''], ['#ffb347', 'one pump less', '6 4']].forEach(([col, t, dash], i) => { const lx = [1135, 1275, 1460][i]; m.el('line', { x1: lx, x2: lx + 20, y1: 750, y2: 750, stroke: col, 'stroke-width': 3, ...(dash ? { 'stroke-dasharray': dash } : {}) }); m.text(lx + 25, 754, t, { cls: 'gnum' }); });
  m.dyn(1135, 784, (s) => `${nOk(s)} main pumps: ${avail >= 108 ? 'the full load can be carried' : `about ${avail} % load can be carried`}`, { cls: 'mid' });
  m.text(1135, 806, 'Where the blue line rises above the green one the pumps are on full', { cls: 'note' });
  m.text(1135, 822, 'stroke, the pressure falls and the control system limits the fuel index.', { cls: 'note' });
  m.text(1135, 838, 'The exhaust valves take the same oil every revolution, the fuel boosters', { cls: 'note' });
  m.text(1135, 854, 'in proportion to the fuel. No start without start-up pressure.', { cls: 'note' });
  return m;
}
