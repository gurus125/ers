// Air conditioning of the accommodation: air handling unit, refrigerating plant and the states of
// the air on a psychrometric chart.
import { Mimic } from '../svg.js';
import { AC, tR134, xSat, hAir, rhOf, dewPoint } from '../../models/hvac.js';
import { clamp, fmt } from '../../core/util.js';
import { pSat } from '../../core/props.js';

const xOut = (s) => { const p = s.env.pAmb || 1.013, pv = Math.min(((s.env.rh ?? 60) / 100) * pSat(s.env.tAir), 0.9 * p); return (0.622 * pv) / (p - pv); };

export function hvac(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui), a = (s) => s.ac;
  const tog = (x, y, w, h, label, path, v, name, color = 'green') => m.button(x, y, w, h, label, () => sim.set(path, v, name), { active: (s) => sim.get(path) === v, color });
  m.title('Air Conditioning Plant', 'Accommodation · air handling unit with direct-expansion cooling coil and steam heating coil · R134a refrigerating plant on the LT cooling water');

  // ============================ air handling unit ============================
  m.box(20, 80, 1010, 370, 'AIR HANDLING UNIT');
  // ducts
  m.pipe([[60, 250], [820, 250]], 'air', (s) => a(s).mAir > 0.3);
  m.pipe([[820, 250], [870, 250]], 'air', (s) => a(s).mAir > 0.3);
  m.pipe([[940, 180], [940, 130], [215, 130], [215, 232]], 'air', (s) => a(s).mAir > 0.3 && a(s).fresh < 0.99, { thin: true });
  m.text(580, 122, 'RETURN AIR', { cls: 'devlabel', anchor: 'middle' });
  // outside air
  m.text(40, 196, 'OUTSIDE AIR', { cls: 'vlabel' });
  m.val(40, 286, { label: 'Temperature', fn: (s) => s.env.tAir, unit: '°C', w: 100 });
  m.val(40, 336, { label: 'Relative humidity', fn: (s) => s.env.rh ?? 60, unit: '%', dec: 0, w: 100 });
  m.val(40, 386, { label: 'Water content', fn: (s) => xOut(s) * 1000, unit: 'g/kg', w: 100 });
  // mixing box
  m.box(170, 215, 90, 70, '', { cls: 'dark' }); m.text(215, 304, 'MIXING BOX', { cls: 'devlabel', anchor: 'middle' });
  m.val(165, 336, { label: 'Fresh air', fn: (s) => clamp(a(s).fresh, AC.freshMin, 1) * 100, unit: '%', dec: 0, w: 100 });
  m.button(165, 372, 48, 30, '−', () => sim.set('ac.fresh', clamp(Math.round(sim.get('ac.fresh') * 20 - 1) / 20, AC.freshMin, 1), 'Fresh air damper'), {});
  m.button(217, 372, 48, 30, '+', () => sim.set('ac.fresh', clamp(Math.round(sim.get('ac.fresh') * 20 + 1) / 20, AC.freshMin, 1), 'Fresh air damper'), {});
  m.val(165, 158, { label: 'Mixed air', fn: (s) => a(s).tMix, unit: '°C', w: 100 });
  // filter
  m.box(300, 215, 34, 70, '', { cls: 'dark' }); for (let i = 0; i < 5; i++) m.el('line', { x1: 304, x2: 330, y1: 223 + i * 14, y2: 229 + i * 14, stroke: '#6b7d90' });
  m.text(317, 304, 'FILTER', { cls: 'devlabel', anchor: 'middle' });
  m.val(280, 336, { label: 'Filter', fn: (s) => a(s).dpF, unit: 'Pa', dec: 0, w: 76, alarm: 'AC-FILT' });
  // cooling coil
  m.hx(380, 210, 70, 80, 'COOLING COIL');
  m.val(365, 336, { label: 'Air after coil', fn: (s) => a(s).tCoil, unit: '°C', w: 100 });
  m.val(365, 386, { label: 'Condensate', fn: (s) => a(s).cond, unit: 'kg/h', dec: 0, w: 100 });
  m.lamp(380, 176, { label: 'Frost on the coil', fn: (s) => a(s).ice > 0.15, color: 'red' });
  // heating coil
  m.hx(500, 210, 70, 80, 'HEATING COIL');
  m.val(485, 336, { label: 'Steam valve', fn: (s) => a(s).heat * 100, unit: '%', dec: 0, w: 100 });
  m.text(485, 378, 'HEATING', { cls: 'vlabel' });
  tog(485, 384, 50, 28, 'AUTO', 'ac.htg', 1, 'Air conditioning: heating AUTO'); tog(539, 384, 50, 28, 'OFF', 'ac.htg', 0, 'Air conditioning: heating OFF', 'amber');
  // humidifier
  m.box(610, 225, 44, 50, '', { cls: 'dark' }); m.text(632, 304, 'HUMIDIFIER', { cls: 'devlabel', anchor: 'middle' });
  m.lamp(600, 176, { label: 'Steam on', fn: (s) => a(s).humOn, color: 'green' });
  m.text(605, 378, 'HUMIDIFIER', { cls: 'vlabel' });
  tog(605, 384, 50, 28, 'AUTO', 'ac.hum', 1, 'Air conditioning: humidifier AUTO'); tog(659, 384, 50, 28, 'OFF', 'ac.hum', 0, 'Air conditioning: humidifier OFF', 'amber');
  // fan
  m.pump(745, 250, 'acf', { sym: 'F', r: 24, label: 'Supply fan', ly: 44 });
  m.val(730, 336, { label: 'Air flow', fn: (s) => a(s).mAir * 3000, unit: 'm³/h', dec: 0, w: 110, alarm: 'AC-FLOW' });
  m.val(700, 158, { label: 'Supply air', fn: (s) => a(s).tSup, unit: '°C', w: 110 });
  // accommodation
  m.box(870, 180, 140, 240, 'ACCOMMODATION', { cls: 'dark' });
  m.val(885, 232, { label: 'Temperature', fn: (s) => a(s).tRoom, unit: '°C', w: 110, alarm: ['AC-ROOM-TH', 'AC-ROOM-TL'] });
  m.val(885, 282, { label: 'Relative humidity', fn: (s) => a(s).rh, unit: '%', dec: 0, w: 110, alarm: 'AC-RH' });
  m.val(885, 332, { label: 'Set point', fn: (s) => a(s).sp, unit: '°C', w: 110, set: () => ui.numPopup('Accommodation temperature set point', 'ac.sp', { min: 18, max: 28, unit: '°C' }) });
  m.val(885, 382, { label: 'Dew point', fn: (s) => dewPoint(a(s).xRoom, s.env.pAmb || 1.013), unit: '°C', w: 110 });

  // ============================ refrigerating plant ============================
  m.box(20, 465, 1010, 420, 'REFRIGERATING PLANT (R134a)');
  // circuit: compressor -> condenser -> receiver -> expansion valve -> evaporator -> compressor
  const run = (s) => !!s.m.accp.on;
  m.pipe([[160, 640], [160, 540], [330, 540]], 'gas', run); m.pipe([[430, 540], [520, 540]], 'fo', run);
  m.pipe([[580, 540], [700, 540], [700, 640]], 'fo', run); m.pipe([[700, 700], [700, 790], [470, 790]], 'lt', run);
  m.pipe([[370, 790], [160, 790], [160, 690]], 'lt', run);
  m.pump(160, 665, 'accp', { sym: 'M', symText: 'C', r: 26, label: 'Compressor', lx: -66, ly: 4 });
  m.hx(330, 510, 100, 60, 'CONDENSER (LT water)');
  m.box(520, 520, 60, 40, '', { cls: 'dark' }); m.text(550, 578, 'RECEIVER', { cls: 'devlabel', anchor: 'middle' });
  m.el('path', { d: 'M686 640 L714 640 L686 700 L714 700 Z', class: 'eq' }); m.text(720, 666, 'EXPANSION', { cls: 'devlabel' }); m.text(720, 680, 'VALVE', { cls: 'devlabel' });
  m.hx(370, 760, 100, 60, 'EVAPORATOR = COOLING COIL');
  m.lamp(600, 508, { label: 'Bubbles in the sight glass', fn: (s) => run(s) && a(s).gas < 0.85, color: 'amber' });
  // pressures
  m.gauge(90, 545, 44, { min: -1, max: 9, unit: 'bar', label: 'SUCTION', fn: (s) => a(s).pSuc - 1.013, zones: [[-1, AC.lpOut - 1.013, 'red'], [1.5, 3.5, 'green']] });
  m.gauge(250, 640, 44, { min: 0, max: 20, unit: 'bar', label: 'DISCHARGE', fn: (s) => a(s).pDis - 1.013, zones: [[6, 12, 'green'], [AC.hp - 1.013, 20, 'red']] });
  m.val(40, 800, { label: 'Evaporating temp.', fn: (s) => tR134(a(s).pSuc), unit: '°C', w: 110 });
  m.val(215, 715, { label: 'Condensing temp.', fn: (s) => tR134(a(s).pDis), unit: '°C', w: 110 });
  m.val(40, 850, { label: 'Suction superheat', fn: (s) => a(s).sh, unit: 'K', dec: 0, w: 110 });
  m.val(330, 620, { label: 'LT water inlet', fn: (s) => s.lt.tSup, unit: '°C', w: 100 });
  m.val(440, 620, { label: 'Condenser heat', fn: (s) => a(s).qCd / 1000, unit: 'kW', dec: 0, w: 100 });
  // control panel
  m.text(800, 500, 'PLANT', { cls: 'vlabel' });
  tog(800, 506, 100, 36, 'ON', 'ac.sw', 1, 'Air conditioning plant ON'); tog(906, 506, 100, 36, 'OFF', 'ac.sw', 0, 'Air conditioning plant OFF', 'amber');
  m.text(800, 566, 'CAPACITY CONTROL', { cls: 'vlabel' });
  tog(800, 572, 100, 34, 'AUTO', 'ac.auto', 1, 'Air conditioning capacity control AUTO'); tog(906, 572, 100, 34, 'MANUAL', 'ac.auto', 0, 'Air conditioning capacity control MANUAL', 'amber');
  m.button(800, 612, 48, 34, '−', () => sim.set('ac.step', clamp(sim.get('ac.step') - 1, 0, 4), 'Air conditioning compressor capacity step'), {});
  m.val(856, 616, { fn: (s) => a(s).step * 25, unit: '%', dec: 0, w: 92 });
  m.button(958, 612, 48, 34, '+', () => sim.set('ac.step', clamp(sim.get('ac.step') + 1, 0, 4), 'Air conditioning compressor capacity step'), {});
  m.lamp(812, 672, { label: 'Compressor running', fn: run, color: 'green' });
  m.lamp(812, 700, { label: 'Low pressure cut-out', fn: (s) => a(s).lp, color: 'amber' });
  m.lamp(812, 728, { label: 'High pressure trip', fn: (s) => a(s).hpTrip, color: 'red' });
  m.lamp(812, 756, { label: 'Air flow proved', fn: (s) => s.m.acf.on && a(s).mAir > 0.3 * AC.mAir, color: 'green' });
  m.button(800, 776, 206, 32, 'RESET HIGH PRESSURE TRIP', () => sim.set('ac.hpTrip', 0, 'Air conditioning: high pressure trip reset'), { active: (s) => a(s).hpTrip, color: 'red' });
  m.dyn(800, 832, (s) => { const A = a(s); return !A.sw ? 'Plant OFF' : A.hpTrip ? 'Tripped: reset after finding the cause' : A.lp ? 'Low pressure cut-out: restarts when the suction pressure has risen' : !s.m.acf.on ? 'Waiting: supply fan stopped' : A.step === 0 ? 'Stand-by: no cooling wanted' : !run(s) ? (s.m.accp.trip ? 'Compressor motor tripped' : !s.el.bus.live ? 'No power' : 'Restart delay') : `Cooling on ${A.step} of 4 steps`; }, { cls: 'note' });
  // performance
  m.val(540, 640, { label: 'Cooling capacity', fn: (s) => a(s).q / 1000, unit: 'kW', dec: 0, w: 110 });
  m.val(540, 690, { label: 'Compressor power', fn: (s) => a(s).pw / 1000, unit: 'kW', w: 110 });
  m.val(540, 740, { label: 'COP', fn: (s) => (a(s).pw > 100 ? a(s).q / a(s).pw : 0), dec: 2, w: 110 });
  m.text(330, 850, 'The compressor runs only with the supply fan and stops for at least three minutes before a restart.', { cls: 'note' });
  m.text(330, 868, 'Pressures in bar gauge. High pressure trip 16 bar (manual reset) · low pressure cut-out 1.4 bar, cut-in 2.4 bar (automatic).', { cls: 'note' });

  // ============================ psychrometric chart ============================
  m.box(1045, 80, 535, 805, 'STATES OF THE AIR');
  const x0 = 1095, y0 = 120, W = 455, H = 420, T0 = -10, T1 = 45, XM = 30;
  const X = (t) => x0 + ((clamp(t, T0, T1) - T0) / (T1 - T0)) * W, Y = (g) => y0 + H - (clamp(g, 0, XM) / XM) * H;
  m.el('rect', { x: x0, y: y0, width: W, height: H, class: 'barbg' });
  for (let t = T0; t <= T1; t += 5) { m.el('line', { x1: X(t), x2: X(t), y1: y0, y2: y0 + H, stroke: '#1f2b37' }); if (t % 10 === 0) m.text(X(t), y0 + H + 16, String(t), { cls: 'gnum', anchor: 'middle' }); }
  for (let g = 0; g <= XM; g += 5) { m.el('line', { x1: x0, x2: x0 + W, y1: Y(g), y2: Y(g), stroke: '#1f2b37' }); m.text(x0 - 6, Y(g) + 4, String(g), { cls: 'gnum', anchor: 'end' }); }
  m.text(x0 + W / 2, y0 + H + 34, 'temperature °C', { cls: 'note', anchor: 'middle' }); m.text(x0 - 34, y0 - 8, 'water g/kg', { cls: 'note' });
  const curve = (rh) => { let d = ''; for (let t = T0; t <= T1; t += 1) { const g = xSat(t) * 1000 * rh; if (g > XM) { const tp = t - 1, gp = xSat(tp) * 1000 * rh; d += `L${X(tp + (XM - gp) / (g - gp))} ${Y(XM)}`; break; } d += (d ? 'L' : 'M') + X(t) + ' ' + Y(g); } return d; };
  m.el('path', { d: curve(1), fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.8 });
  m.el('path', { d: curve(0.5), fill: 'none', stroke: '#35b8ff', 'stroke-width': 1, 'stroke-dasharray': '4 4', opacity: 0.7 });
  m.text(X(14), Y(xSat(14) * 1000) - 8, '100 %', { cls: 'gnum', anchor: 'end' }); m.text(X(39), Y(xSat(39) * 500) - 6, '50 %', { cls: 'gnum', anchor: 'end' });
  const mixL = m.el('polyline', { fill: 'none', stroke: '#8fa3b8', 'stroke-width': 1.2, 'stroke-dasharray': '5 4' });
  const procL = m.el('polyline', { fill: 'none', stroke: '#ffb347', 'stroke-width': 2 });
  const surfL = m.el('line', { stroke: '#ffb347', 'stroke-width': 1, 'stroke-dasharray': '2 4' });
  const P = {}; for (const [k, col] of [['O', '#ff7a6b'], ['R', '#34d17a'], ['M', '#c9d4df'], ['C', '#35b8ff'], ['S', '#ffb347']]) { P[k] = [m.el('circle', { r: 5, fill: col, stroke: '#0c131b' }), m.text(0, 0, k, { cls: 'mid' })]; }
  const put = (k, t, g, dx = 8, dy = -8) => { P[k][0].setAttribute('cx', X(t)); P[k][0].setAttribute('cy', Y(g)); P[k][1].setAttribute('x', X(t) + dx); P[k][1].setAttribute('y', Y(g) + dy); };
  m.on((s) => {
    const A = a(s), xo = xOut(s) * 1000, pt = (t, g) => `${X(t)},${Y(g)}`;
    put('O', s.env.tAir, xo); put('R', A.tRoom, A.xRoom * 1000, 8, 16); put('M', A.tMix, A.xMix * 1000, -16, -8); put('C', A.tCoil, A.xCoil * 1000, -16, 16); put('S', A.tSup, A.xSup * 1000, 8, 16);
    mixL.setAttribute('points', `${pt(s.env.tAir, xo)} ${pt(A.tMix, A.xMix * 1000)} ${pt(A.tRoom, A.xRoom * 1000)}`);
    procL.setAttribute('points', `${pt(A.tMix, A.xMix * 1000)} ${pt(A.tCoil, A.xCoil * 1000)} ${pt(A.tSup, A.xSup * 1000)} ${pt(A.tRoom, A.xRoom * 1000)}`);
    const ts = A.tEv + AC.dTs, on = run(s) && A.tMix > ts;
    surfL.style.display = on ? '' : 'none'; if (on) { surfL.setAttribute('x1', X(A.tCoil)); surfL.setAttribute('y1', Y(A.xCoil * 1000)); surfL.setAttribute('x2', X(ts)); surfL.setAttribute('y2', Y(xSat(ts) * 1000)); }
  });
  // table of the states
  const rows = [['O', 'Outside air', (s) => [s.env.tAir, xOut(s)]], ['M', 'Mixed air', (s) => [a(s).tMix, a(s).xMix]], ['C', 'After the cooling coil', (s) => [a(s).tCoil, a(s).xCoil]], ['S', 'Supply air', (s) => [a(s).tSup, a(s).xSup]], ['R', 'Accommodation', (s) => [a(s).tRoom, a(s).xRoom]]];
  const ty = 610, cx = [1065, 1090, 1290, 1370, 1450, 1560];
  ['', '', '°C', '% r.h.', 'g/kg', 'kJ/kg'].forEach((h, i) => h && m.text(cx[i], ty, h, { cls: 'note', anchor: 'end' }));
  rows.forEach(([k, name, fn], i) => {
    const y = ty + 26 + i * 26;
    m.text(cx[0], y, k, { cls: 'mid' }); m.text(cx[1], y, name, { cls: 'note' });
    m.dyn(cx[2], y, (s) => fmt(fn(s)[0], 1), { anchor: 'end', cls: 'mid' });
    m.dyn(cx[3], y, (s) => { const [t, x] = fn(s); return fmt(Math.min(rhOf(t, x, s.env.pAmb || 1.013), 100), 0); }, { anchor: 'end', cls: 'mid' });
    m.dyn(cx[4], y, (s) => fmt(fn(s)[1] * 1000, 1), { anchor: 'end', cls: 'mid' });
    m.dyn(cx[5], y, (s) => { const [t, x] = fn(s); return fmt(hAir(t, x) / 1000, 1); }, { anchor: 'end', cls: 'mid' });
  });
  m.text(1065, 790, 'Mixing lies on the dashed line between O and R. The coil cools the air towards its', { cls: 'note' });
  m.text(1065, 808, 'surface temperature on the 100 % curve (dotted): below the dew point of the air water', { cls: 'note' });
  m.text(1065, 826, 'condenses and the line bends downwards. Heating and the fan move the state to the right.', { cls: 'note' });
  m.dyn(1065, 856, (s) => { const A = a(s), q = A.mAir * (hAir(A.tMix, A.xMix) - hAir(A.tCoil, A.xCoil)), ql = A.mAir * (A.xMix - A.xCoil) * 2.5e6; return q > 500 ? `Coil: ${fmt(q / 1000, 0)} kW, of which ${fmt((100 * ql) / q, 0)} % for condensing water (latent heat)` : 'Coil not cooling'; }, { cls: 'note' });
  return m;
}
