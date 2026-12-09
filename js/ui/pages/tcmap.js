// Compressor map of the turbocharger: lines of constant speed, the surge line, the line of best
// efficiency and the working point of the engine with its track; readings compared with the clean
// map, and a strip chart of the scavenge air pressure in which surging shows.
import { Mimic } from '../svg.js';
import { ME, TCM, tcPic, tcSurgeX, tcDesignFlow, tcEtaMap } from '../../models/mainengine.js';
import { clamp, fmt } from '../../core/util.js';

export function tcmap(host, ui) {
  const m = new Mimic(host, ui);
  m.title('Turbocharger Compressor Map', 'Pressure ratio over the air flow, both referred to 30 °C and 1.013 bar at the compressor inlet · surge line · working point of the engine');

  // ------------------------------------------------------------------ the map
  m.box(20, 80, 990, 800, 'COMPRESSOR MAP');
  const X0 = 100, X1 = 980, Y0 = 820, Y1 = 130, FMAX = 24, PMAX = 4.6;
  const px = (kg) => X0 + clamp(kg, 0, FMAX) / FMAX * (X1 - X0), py = (pr) => Y0 - (clamp(pr, 1, PMAX) - 1) / (PMAX - 1) * (Y0 - Y1);
  const flow = (nc, x) => x * tcDesignFlow(nc) * ME.mAirR;                // corrected flow [kg/s]
  m.el('rect', { x: X0, y: Y1, width: X1 - X0, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  for (let k = 0; k <= FMAX; k += 2) { m.el('line', { x1: px(k), x2: px(k), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(px(k), Y0 + 18, String(k), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 1; p <= PMAX + 0.01; p += 0.5) { m.el('line', { x1: X0, x2: X1, y1: py(p), y2: py(p), stroke: '#1d2a36' }); m.text(X0 - 8, py(p) + 4, p.toFixed(1), { cls: 'gnum', anchor: 'end' }); }
  m.text((X0 + X1) / 2, Y0 + 42, 'Corrected air flow [kg/s]', { cls: 'note', anchor: 'middle' });
  m.text(X0 - 62, Y1 - 12, 'Pressure ratio', { cls: 'note' });
  // region left of the surge line
  const sp = []; for (let nc = 0.2; nc <= 1.085; nc += 0.02) sp.push([flow(nc, tcSurgeX(nc)), tcPic(nc, tcSurgeX(nc) * tcDesignFlow(nc))]);
  m.el('polygon', { points: [`${px(0)},${py(sp[0][1])}`, ...sp.map(([q, p]) => `${px(q).toFixed(1)},${py(p).toFixed(1)}`), `${px(0)},${py(sp[sp.length - 1][1])}`].join(' '), fill: '#ff5b4a', 'fill-opacity': 0.10, stroke: 'none' });
  // lines of constant speed, with the speed in rev/min at their right end
  for (const nc of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.05]) {
    const pts = []; for (let x = tcSurgeX(nc); x <= 1.5 && flow(nc, x) <= FMAX; x += 0.02) pts.push(`${px(flow(nc, x)).toFixed(1)},${py(tcPic(nc, x * tcDesignFlow(nc))).toFixed(1)}`);
    m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#5f7387', 'stroke-width': 1.4 });
    const xe = Math.min(1.5, FMAX / (tcDesignFlow(nc) * ME.mAirR));
    m.text(px(flow(nc, xe)) + (xe < 1.5 ? -4 : 6), py(tcPic(nc, xe * tcDesignFlow(nc))) + (xe < 1.5 ? -6 : 4), fmt(nc * ME.ntcR, 0), { cls: 'gnum', anchor: xe < 1.5 ? 'end' : 'start' });
  }
  // line of best efficiency and the lines on which two percent of it are lost
  const along = (x) => { const pts = []; for (let nc = 0.2; nc <= 1.085; nc += 0.02) pts.push(`${px(flow(nc, x)).toFixed(1)},${py(tcPic(nc, x * tcDesignFlow(nc))).toFixed(1)}`); return pts.join(' '); };
  const x98 = Math.sqrt(0.02 / 0.6);
  m.el('polyline', { points: along(1), fill: 'none', stroke: '#34d17a', 'stroke-width': 1.2, 'stroke-dasharray': '7 5' });
  m.el('polyline', { points: along(1 + x98), fill: 'none', stroke: '#34d17a', 'stroke-width': 0.8, 'stroke-dasharray': '2 6' });
  m.el('polyline', { points: along(1 - x98), fill: 'none', stroke: '#34d17a', 'stroke-width': 0.8, 'stroke-dasharray': '2 6' });
  m.el('polyline', { points: sp.map(([q, p]) => `${px(q).toFixed(1)},${py(p).toFixed(1)}`).join(' '), fill: 'none', stroke: '#ff5b4a', 'stroke-width': 2.4 });
  m.text(px(sp[sp.length - 1][0]) - 12, py(sp[sp.length - 1][1]) - 8, 'SURGE LINE', { cls: 'gnum', anchor: 'end' });
  m.text(X0 + 14, Y1 + 24, 'left of the surge line the flow breaks away from the blades', { cls: 'note' });
  // legend
  m.el('line', { x1: 660, x2: 700, y1: 760, y2: 760, stroke: '#34d17a', 'stroke-width': 1.2, 'stroke-dasharray': '7 5' }); m.text(708, 764, 'best efficiency (dotted: 2 % less)', { cls: 'gnum' });
  m.el('line', { x1: 660, x2: 700, y1: 780, y2: 780, stroke: '#ffd24a', 'stroke-width': 2 }); m.text(708, 784, 'clean map at the measured speed', { cls: 'gnum' });
  m.el('circle', { cx: 680, cy: 800, r: 6, fill: '#35b8ff', stroke: '#0b1118', 'stroke-width': 1.5 }); m.text(708, 804, 'working point, with its track', { cls: 'gnum' });
  // the speed line of the moment, the track and the working point
  const now = m.el('polyline', { points: '', fill: 'none', stroke: '#ffd24a', 'stroke-width': 2 });
  const track = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.2, 'stroke-opacity': 0.7 });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 7, fill: '#35b8ff', stroke: '#0b1118', 'stroke-width': 1.5 });
  const trail = []; let tTrail = -1e9;
  const running = (s) => s.me.tcNc > 0.05 && Math.abs(s.me.rpm) > 5;
  m.on((s) => {
    const me = s.me, nc = me.tcNc, on = running(s), q = me.tcPhi * ME.mAirR;
    if (s.t < tTrail) { trail.length = 0; tTrail = -1e9; }
    if (on && s.t - tTrail >= 0.5) { trail.push(`${px(q).toFixed(1)},${py(me.pic).toFixed(1)}`); if (trail.length > 600) trail.shift(); tTrail = s.t; }
    track.setAttribute('points', trail.join(' '));
    dot.setAttribute('visibility', on ? 'visible' : 'hidden'); dot.setAttribute('cx', px(q)); dot.setAttribute('cy', py(me.pic)); dot.setAttribute('fill', me.surge ? '#ff5b4a' : '#35b8ff');
    const pts = []; if (on) for (let x = tcSurgeX(nc); x <= 1.5 && flow(nc, x) <= FMAX; x += 0.02) pts.push(`${px(flow(nc, x)).toFixed(1)},${py(tcPic(nc, x * tcDesignFlow(nc))).toFixed(1)}`);
    now.setAttribute('points', pts.join(' '));
  });

  // ------------------------------------------------------------------ readings
  m.box(1030, 80, 550, 400, 'READINGS AND THE CLEAN MAP');
  const xNow = (s) => (s.me.tcNc > 0.05 ? s.me.tcPhi / tcDesignFlow(s.me.tcNc) : 1);
  const picMap = (s) => tcPic(s.me.tcNc, s.me.tcPhi);
  const etaMeas = (s) => { const t1 = s.env.tER + 273.15, dT = s.me.tComp - s.env.tER; return dT > 3 ? (t1 * (Math.pow(Math.max(s.me.pic, 1), 0.2857) - 1)) / dT : 0; };
  const rows = [
    ['Turbocharger speed', (s) => `${fmt(s.me.ntc * ME.ntcR, 0)} rev/min`],
    ['Air before the compressor', (s) => `${fmt(s.env.tER, 1)} °C · ${fmt(s.env.pAmb - s.me.dpFilt, 3)} bar (filter ${fmt(1000 * s.me.dpFilt, 1)} mbar)`],
    ['Corrected speed', (s) => `${fmt(s.me.tcNc * ME.ntcR, 0)} rev/min`],
    ['Air flow · corrected', (s) => `${fmt(s.me.mAir, 2)} kg/s · ${fmt(s.me.tcPhi * ME.mAirR, 2)} kg/s`],
    ['Pressure ratio measured', (s) => fmt(s.me.pic, 3)],
    ['Pressure ratio by the clean map', (s) => (running(s) ? fmt(picMap(s), 3) : '—')],
    ['Pressure rise against the map', (s) => (running(s) && picMap(s) > 1.2 ? `${fmt(100 * ((s.me.pic - 1) / (picMap(s) - 1) - 1), 1)} %` : '—')],
    ['Efficiency from the temperatures', (s) => (running(s) && s.me.pic > 1.3 ? `${fmt(100 * etaMeas(s), 1)} %   (clean map ${fmt(100 * ME.etaC * tcEtaMap(xNow(s)), 1)} %)` : '—')],
    ['Air after the compressor', (s) => `${fmt(s.me.tComp, 0)} °C`],
    ['Flow above the surge line', (s) => (running(s) && s.me.tcNc > 0.3 ? `${fmt(100 * (xNow(s) / tcSurgeX(s.me.tcNc) - 1), 1)} %` : '—')],
    ['Surge cycles counted', (s) => fmt(s.me.nSurge || 0, 0)],
  ];
  rows.forEach(([name, fn], i) => { const y = 122 + i * 30; m.text(1050, y, name, { cls: 'mid' }); m.dyn(1310, y, fn, { cls: 'mid' }); });
  m.lamp(1070, 455, { label: 'SURGING', fn: (s) => s.me.surge, color: 'red' });
  m.lamp(1250, 455, { label: 'AUX. BLOWERS', fn: (s) => s.m.blw1.on || s.m.blw2.on, color: 'green' });
  m.lamp(1430, 455, { label: 'BYPASS OPEN', fn: (s) => s.me.egb > 0.05, color: 'amber' });

  // ------------------------------------------------------------------ strip chart
  m.box(1030, 500, 550, 190, 'SCAVENGE AIR PRESSURE, LAST 60 SECONDS');
  const SX0 = 1090, SX1 = 1560, SY0 = 670, SY1 = 535;
  m.el('rect', { x: SX0, y: SY1, width: SX1 - SX0, height: SY0 - SY1, fill: '#0b1118', stroke: '#3a4857' });
  const lab = [0, 1, 2].map((k) => m.text(SX0 - 6, SY0 - k * (SY0 - SY1) / 2 + 4, '', { cls: 'gnum', anchor: 'end' }));
  [0.5].forEach((k) => m.el('line', { x1: SX0, x2: SX1, y1: SY0 - k * (SY0 - SY1), y2: SY0 - k * (SY0 - SY1), stroke: '#1d2a36' }));
  const strip = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.6 });
  const buf = []; let tBuf = -1e9;
  m.on((s) => {
    if (s.t < tBuf) { buf.length = 0; tBuf = -1e9; }
    if (s.t - tBuf >= 0.1) { buf.push([s.t, s.me.pScav]); tBuf = s.t; }
    while (buf.length && buf[0][0] < s.t - 60) buf.shift();
    let lo = 9, hi = 0; for (const [, p] of buf) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    const mid = (lo + hi) / 2, span = Math.max(hi - lo, 0.2) * 1.2; lo = mid - span / 2; hi = mid + span / 2;
    lab.forEach((l, k) => { l.textContent = (lo + k * (hi - lo) / 2).toFixed(2); });
    strip.setAttribute('points', buf.map(([t, p]) => `${(SX1 - (s.t - t) / 60 * (SX1 - SX0)).toFixed(1)},${(SY0 - (p - lo) / (hi - lo) * (SY0 - SY1)).toFixed(1)}`).join(' '));
  });

  // ------------------------------------------------------------------ notes
  m.box(1030, 710, 550, 170, 'WHAT MOVES THE WORKING POINT');
  ['Towards the surge line: deposits on the compressor or on the nozzle ring of',
    'the turbine, a dirty air filter or air cooler, a cylinder out of action, a quick',
    'rise of the load, a heavy propeller (fouled hull, head sea), cold dense air.',
    'Away from it: the auxiliary blowers at low load, the bypass of the turbine.',
    'A fouled compressor lies below the clean line of its speed and surges before',
    'the surge line of the clean map is reached: wash it at high load.',
    `While surging the air pulsates about every ${fmt(TCM.period, 1)} s: reduce the load until it stops.`]
    .forEach((t, i) => m.text(1046, 750 + i * 19, t, { cls: 'note' }));
  return m;
}
