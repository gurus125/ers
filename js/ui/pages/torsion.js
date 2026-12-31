// Torsional vibrations: the one-node system, the stress curve against the class limits with the barred speed
// range, the live point, the torsiograph, the damper, the fatigue budget, the passages.
import { Mimic } from '../svg.js';
import { TV, f1, tauC, tauT, bandM68, torsionCurve } from '../../models/torsion.js';
import { fmt, clamp } from '../../core/util.js';

export function torsion(host, ui) {
  const m = new Mimic(host, ui);
  const V = (s) => s.tv;
  m.title('Torsional Vibrations: the Shaft Line, the Barred Speed Range and its Passage', 'One-node system engine-propeller at 5.6 Hz \u00b7 the 6th order resonates at 56 rpm: barred range 52-60 \u00b7 limits of UR M68 for this shaft \u00b7 pass the range quickly, up or down \u00b7 with a cylinder cut out keep below 100 rpm');
  // ------------------------------------------------------------------ the stress curve
  const gx = 60, gy = 120, gw = 900, gh = 300, nMin = 20, nMax = 130, tMax = 200;
  const X = (n) => gx + ((n - nMin) / (nMax - nMin)) * gw, Y = (t) => gy + gh - (Math.min(t, tMax) / tMax) * gh;
  m.box(20, 90, 980, 400, 'VIBRATORY STRESS IN THE INTERMEDIATE SHAFT AGAINST SPEED (steady state, propeller curve)');
  m.el('rect', { x: X(TV.barLo), y: gy, width: X(TV.barHi) - X(TV.barLo), height: gh, fill: '#5a1a1a', opacity: 0.35 });
  for (const t of [50, 100, 150]) { m.el('line', { x1: gx, x2: gx + gw, y1: Y(t), y2: Y(t), stroke: '#1f2b37' }); m.text(gx - 8, Y(t) + 4, `${t}`, { cls: 'gnum', anchor: 'end' }); }
  for (const n of [20, 40, 60, 80, 100, 120]) { m.el('line', { x1: X(n), x2: X(n), y1: gy, y2: gy + gh, stroke: '#1f2b37' }); m.text(X(n), gy + gh + 16, `${n}`, { cls: 'gnum', anchor: 'middle' }); }
  m.text(gx + gw / 2, gy + gh + 32, 'engine speed [rpm]', { cls: 'gnum', anchor: 'middle' });
  m.text(gx - 40, gy - 6, 'N/mm\u00b2', { cls: 'gnum' });
  const d = (pts, key) => pts.map((q, i) => `${i ? 'L' : 'M'}${X(q.n).toFixed(1)} ${Y(q[key]).toFixed(1)}`).join(' ');
  const pC = m.el('path', { d: '', fill: 'none', stroke: '#ffb347', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  const pT = m.el('path', { d: '', fill: 'none', stroke: '#ff5a4d', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  const pS = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 });
  const dot = m.el('circle', { r: 7, fill: '#ffb347', stroke: '#0a0f14', 'stroke-width': 2 });
  let lastKey = '';
  m.on((s) => {
    const key = `${(V(s).zeta * 1000).toFixed(0)}|${V(s).cut}`;
    if (key !== lastKey) { const c = torsionCurve(s); pC.setAttribute('d', d(c, 'tauC')); pT.setAttribute('d', d(c, 'tauT')); pS.setAttribute('d', d(c, 'tau')); lastKey = key; }
    dot.setAttribute('cx', X(clamp(Math.abs(s.me.rpm), nMin, nMax))); dot.setAttribute('cy', Y(V(s).tau));
  });
  m.text(X(122), Y(tauC(122)) - 6, 'continuous limit', { cls: 'gnum', anchor: 'end' });
  m.text(X(122), Y(tauT(122)) - 6, 'transient limit (passage)', { cls: 'gnum', anchor: 'end' });
  m.text(X(56), gy + 14, 'barred 52-60', { cls: 'gnum', anchor: 'middle' });
  [['#35b8ff', 'stress on the propeller curve with the damper as it is'], ['#ffb347', 'continuous limit (UR M68)'], ['#ff5a4d', 'transient limit for the passage']].forEach(([c, t], i) => { m.el('line', { x1: gx + 14, x2: gx + 48, y1: gy + 36 + i * 18, y2: gy + 36 + i * 18, stroke: c, 'stroke-width': 2 }); m.text(gx + 56, gy + 40 + i * 18, t, { cls: 'note' }); });
  m.dyn(gx, gy + gh + 52, (s) => `now ${fmt(Math.abs(s.me.rpm), 1)} rpm: ${fmt(V(s).tau, 1)} N/mm\u00b2 (${fmt(V(s).tVib / 1000, 0)} kNm) against ${fmt(tauC(s.me.rpm), 1)} continuous and ${fmt(tauT(s.me.rpm), 1)} transient \u00b7 damping ${fmt(V(s).zeta * 100, 1)} % \u00b7 r = ${fmt(V(s).r, 2)} \u00b7 ${V(s).cut ? `${V(s).cut} cylinder(s) cut out: the 3rd order grows` : 'all cylinders firing'}`, { cls: 'note' });
  m.dyn(gx, gy + gh + 70, (s) => `steady state on the propeller curve with the damper as it is \u00b7 the Code\u2019s general band about 56 rpm: ${fmt(bandM68(56)[0], 0)}-${fmt(bandM68(56)[1], 0)}; the approved 52-60 includes the tachometer tolerance`, { cls: 'note' });
  // ------------------------------------------------------------------ readings
  m.box(1020, 90, 560, 400, 'TORSIOGRAPH \u00b7 DAMPERS \u00b7 THE PASSAGES \u00b7 FATIGUE');
  m.val(1040, 122, { label: 'VIBRATORY TORQUE', fn: (s) => V(s).tors.reading, unit: 'kNm', dec: 0, w: 130, alarm: ['TV-TORS'] });
  m.val(1180, 122, { label: 'STRESS', fn: (s) => V(s).tau, unit: 'N/mm\u00b2', dec: 1, w: 110, alarm: ['TV-VIB-HI', 'TV-VIB-HH'] });
  m.val(1300, 122, { label: 'MEAN TORQUE', fn: (s) => V(s).tMean / 1000, unit: 'kNm', dec: 0, w: 110 });
  m.val(1420, 122, { label: 'NATURAL FREQ.', fn: () => f1(), unit: 'Hz', dec: 2, w: 110 });
  m.lamp(1050, 176, { label: 'within the continuous limit', fn: (s) => V(s).over === 0 });
  m.lamp(1050, 200, { label: 'above the continuous limit (passage only)', color: 'amber', fn: (s) => V(s).over === 1 });
  m.lamp(1050, 224, { label: 'above the transient limit - leave this speed', color: 'red', fn: (s) => V(s).over === 2 });
  m.lamp(1340, 176, { label: 'in the barred range', color: 'amber', fn: (s) => !!V(s).inBar });
  m.dyn(1350, 204, (s) => (V(s).inBar ? `in the range for ${fmt(V(s).tIn, 0)} s` : V(s).passes ? `last passage ${fmt(V(s).tLast, 0)} s` : 'no passage yet'), { cls: 'note' });
  m.dyn(1350, 222, (s) => `${V(s).passes} passage(s), ${V(s).slow} slow (over ${TV.passMax} s)`, { cls: 'note' });
  m.val(1040, 250, { label: 'DAMPER TEMP', fn: (s) => V(s).damper.t, unit: '\u00b0C', dec: 0, w: 110, alarm: ['TV-DAMPER-T'] });
  m.val(1160, 250, { label: 'DAMPER CONDITION', fn: (s) => V(s).damper.cond * 100, unit: '%', dec: 0, w: 140 });
  m.val(1310, 250, { label: 'AXIAL VIBRATION', fn: (s) => V(s).axial.amp, unit: 'mm', dec: 2, w: 130, alarm: ['TV-AXIAL'] });
  m.val(1450, 250, { label: 'FATIGUE BUDGET', fn: (s) => V(s).damage * 100, unit: '%', dec: 2, w: 120, alarm: ['TV-FATIGUE'] });
  m.text(1040, 302, 'PASSAGES OF THE BARRED RANGE (the last ones)', { cls: 'mid' });
  for (let j = 0; j < 6; j++) m.dyn(1040, 324 + j * 20, (s) => { const h = V(s).hist, e = h[h.length - 6 + j]; return e ? `${fmt(e.t / 60, 0).padStart(5)} min  ${e.dur} s${e.dur > TV.passMax ? '  SLOW' : ''}  (${e.tau} N/mm\u00b2 at the exit)` : ''; }, { cls: 'note' });
  m.dyn(1040, 456, (s) => `fatigue budget: used above the continuous limit at (stress / transient limit)\u2074 per second`, { cls: 'note' });
  m.dyn(1040, 474, (s) => `a 26 s passage at the ratio 0.85 ten times a week for 25 years uses it up \u00b7 ${fmt(V(s).damage * 13000, 1)} such passages so far`, { cls: 'note' });
  // ------------------------------------------------------------------ notes
  m.box(20, 510, 1560, 230, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 HOW TO PASS THE RANGE');
  ['Engine maker: a six-cylinder engine has a heavy excitation, so the one-node natural frequency is placed away from the service speed - undercritical (stiff shafting, no barred range)',
    '   or overcritical (elastic shafting, a barred range of about \u00b110 % about the critical speed, in special cases a torsional vibration damper).',
    'Engine maker: the quickest passage - set the speed just below the range, wait for the ship\u2019s speed to build up, then set it above. In a harbour or in heavy weather that may not be',
    '   possible and the range has to be passed at low ship speed; keep the range below 60 % speed, or a 10 % power margin at it.',
    'UR M68: the permissible continuous stress falls with the speed ratio; where it is exceeded a range is barred and must be passed rapidly, not above 80 % speed; the passage must stay',
    '   within the transient limit (1.7 times the continuous one); one cylinder misfiring is part of the calculation.',
    'Class society note: the longest passing time follows from the stress ratio with a fatigue budget over the service life (an example: 26 s at a ratio of 0.85); slow passages come from',
    '   acceleration, weather and fouling; passages are tried accelerating and decelerating, ahead and astern.',
    'This plant: critical 56 rpm, approved range 52-60; the governor passes a set point through the range at 6 rpm/s; with a cylinder cut out the 3rd order resonates near 112 rpm - keep',
    '   below 100 rpm; a degraded damper lifts the stress in the range above the transient limit, widens the band above the continuous one and runs hot - renew it.',
  ].forEach((t, j) => m.text(40, 536 + j * 20, t, { cls: 'note' }));
  return m;
}
