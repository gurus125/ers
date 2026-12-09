// Fresh water generator: the evaporator with heater, demister and condenser, the flows of jacket
// water, sea water, feed, brine and distillate around it, and the boiling point under vacuum.
import { Mimic } from '../svg.js';
import { FWG, bpe } from '../../models/fwg.js';
import { pSat, CP_SW } from '../../core/props.js';
import { clamp, fmt } from '../../core/util.js';

export function fwg(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui), g = (s) => s.fwg;
  m.title('Fresh Water Generator', 'Single-stage evaporator under vacuum · heated by the jacket water of the main engine · condenser, ejector and feed on sea water');
  const ej = (s) => !!s.m.fwej.on, jw = (s) => s.v.fwgJw > 0.02 && s.ht.flow > 1, boil = (s) => g(s).prod > 0.5;

  m.box(20, 80, 1015, 800, 'EVAPORATOR');
  // ---- the vessel
  const vx = 380, vy = 170, vw = 300, vh = 470;
  m.el('rect', { x: vx, y: vy, width: vw, height: vh, rx: 30, fill: '#131c26', stroke: '#6f8194', 'stroke-width': 2 });
  const brine = m.el('rect', { x: vx + 3, y: vy + vh - 3, width: vw - 6, height: 0, rx: 27, fill: '#2b6f9e', opacity: 0.75 });
  m.on((s) => { const h = clamp(g(s).mB / FWG.mBmax, 0, 1) * 300 + 27; brine.setAttribute('y', vy + vh - 3 - h); brine.setAttribute('height', h); });
  m.hx(vx + 60, vy + 60, 180, 44, ''); m.text(vx + vw / 2, vy + 50, 'CONDENSER', { cls: 'devlabel', anchor: 'middle' });
  for (let k = 0; k < 9; k++) m.el('line', { x1: vx + 30 + k * 28, x2: vx + 46 + k * 28, y1: vy + 222, y2: vy + 206, stroke: '#6f8194', 'stroke-width': 2 });
  m.text(vx + vw / 2, vy + 244, 'DEMISTER', { cls: 'devlabel', anchor: 'middle' });
  m.hx(vx + 60, vy + 350, 180, 44, ''); m.text(vx + vw / 2, vy + 414, 'HEATER', { cls: 'devlabel', anchor: 'middle' });
  // distillate tray under the condenser
  m.el('path', { d: `M${vx + 70},${vy + 130} L${vx + 70},${vy + 160} L${vx + 230},${vy + 160} L${vx + 230},${vy + 130}`, fill: 'none', stroke: '#6f8194', 'stroke-width': 2 });
  const hot = m.el('rect', { x: vx + 72, y: vy + 158, width: 156, height: 0, fill: '#4fc3f7', opacity: 0.8 });
  m.on((s) => { const h = clamp(g(s).level, 0, 1) * 28; hot.setAttribute('y', vy + 159 - h); hot.setAttribute('height', h); });
  m.dyn(vx + vw / 2, vy + 300, (s) => (boil(s) ? '▲  vapour  ▲' : ''), { cls: 'note', anchor: 'middle' });

  // ---- jacket water (left)
  m.pipe([[60, 520], [vx + 60, 520]], 'ht', jw); m.pipe([[vx + 60, 564], [60, 564]], 'ht', jw);
  m.text(60, 508, 'from the engine (jacket water outlet)', { cls: 'devlabel' }); m.text(60, 584, 'back to the jacket water cooler', { cls: 'devlabel' });
  m.text(60, 300, 'JACKET WATER THROUGH THE HEATER', { cls: 'vlabel' });
  [0, 0.25, 0.5, 0.75, 1].forEach((v, i) => m.button(60 + i * 58, 312, 52, 28, v * 100 + '%', () => sim.valve('fwgJw', v, 'FWG jacket water inlet'), { active: (s) => Math.abs(s.v.fwgJw - v) < 0.01, color: 'green' }));
  m.val(60, 400, { label: 'Jacket water in', fn: (s) => s.ht.tOut, unit: '°C', w: 120 });
  m.val(195, 400, { label: 'Jacket water out', fn: (s) => (jw(s) ? g(s).tJwOut : 0), unit: '°C', w: 120 });
  m.val(60, 452, { label: 'Heat from the engine', fn: (s) => g(s).q / 1000, unit: 'kW', dec: 0, w: 120 });
  m.val(195, 452, { label: 'Flow through heater', fn: (s) => s.ht.flow * FWG.jwPart * clamp(s.v.fwgJw, 0, 1) * 3.6 / 0.972, unit: 'm³/h', w: 120 });

  // ---- shell (top)
  m.pipe([[vx + vw / 2, vy], [vx + vw / 2, 118], [vx + 250, 118]], 'air', (s) => !!s.v.fwgVac, { thin: true });
  m.valve(vx + 250, 118, 'fwgVac', { label: 'Vacuum breaker', ly: 26, name: 'FWG vacuum breaker (open = vented)' });
  m.val(60, 130, { label: 'Shell pressure', fn: (s) => g(s).pShell, unit: 'bar a', dec: 3, w: 120 });
  m.val(195, 130, { label: 'Vacuum', fn: (s) => (1 - g(s).pShell / 1.013) * 100, unit: '%', dec: 0, w: 120 });
  m.val(60, 186, { label: 'Shell temperature', fn: (s) => g(s).tB, unit: '°C', w: 120, alarm: 'FWG-TH' });
  m.val(195, 186, { label: 'Vapour pressure at it', fn: (s) => pSat(g(s).tB - bpe(g(s).sB)), unit: 'bar a', dec: 3, w: 120 });
  m.text(60, 246, 'Pressure above the vapour pressure = air in the shell.', { cls: 'note' });

  // ---- sea water: pump, condenser, feed, ejector (right)
  m.pump(830, 720, 'fwej', { label: 'Ejector pump', ly: 34 });
  m.pipe([[790, 790], [790, 720], [813, 720]], 'sw', ej); m.text(784, 806, 'sea chest', { cls: 'devlabel' });
  m.pipe([[847, 720], [880, 720], [880, vy + 92], [vx + 240, vy + 92]], 'sw', ej);                    // to the condenser
  m.pipe([[vx + 240, vy + 70], [1000, vy + 70], [1000, 790]], 'sw', ej); m.text(1000, 806, 'overboard', { cls: 'devlabel', anchor: 'middle' });
  // feed: a part of the warm water leaving the condenser
  m.pipe([[1000, 330], [940, 330], [940, 620], [vx + vw, 620]], 'sw', (s) => g(s).mFeed > 0.01, { thin: true });
  m.valve(940, 440, 'fwgFeed', { rot: 90, label: 'Feed', lx: 30, ly: 4, name: 'FWG feed water valve' });
  // ejector: driven by the sea water, takes brine and air out of the shell
  m.pipe([[880, 410], [740, 410], [740, 440]], 'sw', ej, { thin: true });
  m.el('path', { d: 'M728,440 L752,440 L746,466 L752,492 L728,492 L734,466 Z', fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 });
  m.text(760, 470, 'EJECTOR', { cls: 'devlabel' });
  m.pipe([[vx + vw, 466], [733, 466]], 'sw', (s) => g(s).mBrine > 0.01, { thin: true }); m.text(vx + vw + 4, 458, 'brine, air', { cls: 'devlabel' });
  m.pipe([[740, 492], [740, 790]], 'sw', ej, { thin: true }); m.text(734, 772, 'overboard', { cls: 'devlabel', anchor: 'end' });
  m.val(720, 150, { label: 'Sea water in', fn: (s) => s.env.tSea, unit: '°C', w: 105 });
  m.val(840, 150, { label: 'Sea water out', fn: (s) => g(s).tSwOut, unit: '°C', w: 105 });
  m.val(720, 300, { label: 'Heat to the sea', fn: (s) => g(s).qC / 1000, unit: 'kW', dec: 0, w: 105 });
  m.val(892, 292, { label: 'Cooling water', fn: (s) => clamp(g(s).swSet ?? 1, FWG.swMin, 1) * 100, unit: '%', dec: 0, w: 95, set: () => ui.numPopup('Cooling water through the condenser (1 = fully open)', 'fwg.swSet', { min: FWG.swMin, max: 1, step: 0.05, unit: '' }) });
  m.val(720, 352, { label: 'Distillate in condenser', fn: (s) => g(s).level * 100, unit: '%', dec: 0, w: 105 });
  m.val(765, 520, { label: 'Feed', fn: (s) => g(s).mFeed * 3.6, unit: 't/h', dec: 2, w: 100 });
  m.val(765, 572, { label: 'Feed setting', fn: (s) => g(s).feedSet * 3.6, unit: 't/h', dec: 2, w: 100, set: () => ui.numPopup('Feed to the evaporator (flow indicator)', 'fwg.feedSet', { min: FWG.feedMin, max: FWG.feedMax, step: 0.05, unit: 'kg/s' }) });
  m.val(765, 650, { label: 'Brine out', fn: (s) => g(s).mBrine * 3.6, unit: 't/h', dec: 2, w: 100 });

  // ---- brine and treatment (bottom left)
  m.val(60, 660, { label: 'Brine level', fn: (s) => clamp((g(s).mB / FWG.mB0) * 50, 0, 100), unit: '%', dec: 0, w: 120 });
  m.val(195, 660, { label: 'Brine salinity', fn: (s) => g(s).sB, unit: 'g/kg', dec: 0, w: 120 });
  m.val(60, 712, { label: 'Concentration', fn: (s) => g(s).conc, unit: '× sea', dec: 2, w: 120 });
  m.val(195, 712, { label: 'Heater, of clean', fn: (s) => 100 / (1 + 2 * (g(s).foul + 0.75 * (s.f.fwg_scale || 0))), unit: '%', dec: 0, w: 120 });
  m.button(60, 780, 120, 30, 'DOSING', () => sim.set('fwg.dose', sim.s.fwg.dose ? 0 : 1, 'FWG scale inhibitor dosing'), { active: (s) => !!g(s).dose && g(s).chem > 0 });
  m.val(195, 778, { label: 'Dosing tank', fn: (s) => g(s).chem, unit: 'l', w: 80 });
  m.button(285, 780, 70, 30, 'REFILL', () => sim.set('fwg.chem', FWG.chem, 'FWG dosing tank refilled'));
  m.text(60, 840, 'Brine at 50 % stands at its overflow. Above 1.5 × sea, or hot, it leaves scale on the heater.', { cls: 'note' });
  m.text(60, 858, '"Heater, of clean" is shown for teaching; on board it is judged from the production.', { cls: 'note' });

  // ---- distillate (bottom centre)
  const dp = (s) => !!s.m.fwdp.on && (g(s).level > 0.02 || g(s).prod > 0.5);
  m.pipe([[vx + 150, vy + 160], [vx + 150, vy + 176], [362, vy + 176], [362, 700], [424, 700]], 'fw', dp, { thin: true });
  m.pump(440, 700, 'fwdp', { label: 'Distillate pump', ly: 32, r: 16 });
  m.pipe([[456, 700], [600, 700]], 'fw', dp, { thin: true });
  m.el('circle', { cx: 530, cy: 700, r: 9, fill: '#1b2733', stroke: '#6f8194', 'stroke-width': 1.5 }); m.text(530, 684, 'salinometer', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[600, 700], [600, 738]], 'fw', (s) => dp(s) && !!g(s).dumping, { thin: true }); m.text(600, 754, 'dumped to the bilge', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[600, 700], [700, 700]], 'fw', (s) => dp(s) && !g(s).dumping && !!s.v.fwgToTank, { thin: true });
  m.valve(660, 700, 'fwgToTank', { label: 'To FW tank', ly: -18, name: 'Distillate to the fresh water tank' });
  m.val(390, 800, { label: 'Production', fn: (s) => g(s).prod, unit: 't/day', w: 105 });
  m.val(505, 800, { label: 'Salinity', fn: (s) => g(s).sal, unit: 'ppm', w: 95, alarm: 'FWG-SAL' });
  m.val(610, 800, { label: 'Made since start', fn: (s) => g(s).total, unit: 'm³', dec: 2, w: 110 });
  m.lamp(770, 852, { label: 'Above 10 ppm: distillate dumped', fn: (s) => g(s).dumping, color: 'red' });

  // ============================ boiling under vacuum ============================
  m.box(1050, 80, 530, 470, 'BOILING UNDER VACUUM');
  const cx = 1110, cy = 125, CW = 440, CH = 300, T0 = 20, T1 = 85, PM = 0.6;
  const X = (t) => cx + ((clamp(t, T0, T1) - T0) / (T1 - T0)) * CW, Y = (p) => cy + CH - (clamp(p, 0, PM) / PM) * CH;
  m.el('rect', { x: cx, y: cy, width: CW, height: CH, class: 'barbg' });
  for (let p = 0; p <= PM + 1e-9; p += 0.1) { m.el('line', { x1: cx, x2: cx + CW, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(cx - 6, Y(p) + 4, p.toFixed(1), { cls: 'gnum', anchor: 'end' }); }
  for (let t = T0; t <= T1; t += 10) { m.el('line', { x1: X(t), x2: X(t), y1: cy, y2: cy + CH, stroke: '#1f2b37' }); m.text(X(t), cy + CH + 16, String(t), { cls: 'gnum', anchor: 'middle' }); }
  m.text(cx - 46, cy - 10, 'bar abs', { cls: 'note' }); m.text(cx + CW, cy + CH + 34, 'temperature of the brine, °C', { cls: 'note', anchor: 'end' });
  { const pts = []; for (let t = T0; t <= T1; t += 1) pts.push(`${X(t).toFixed(1)},${Y(pSat(t)).toFixed(1)}`); m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }); }
  m.text(X(70) - 8, Y(pSat(70)) - 6, 'water boils on this line', { cls: 'gnum', anchor: 'end' });
  m.el('rect', { x: X(FWG.tHigh), y: cy, width: X(T1) - X(FWG.tHigh), height: CH, fill: '#ff5d5d', opacity: 0.08 }); m.text(X(FWG.tHigh) + 6, cy + 14, 'hard scale', { cls: 'gnum' });
  const gap = m.el('line', { stroke: '#ffd166', 'stroke-width': 3 }), dot = m.el('circle', { r: 6, fill: '#ffd166', stroke: '#0b1118', 'stroke-width': 1.5 }), sea = m.el('line', { y1: cy, y2: cy + CH, stroke: '#34d17a', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' });
  m.on((s) => { const G = g(s), ps = pSat(G.tB - bpe(G.sB)); dot.setAttribute('cx', X(G.tB)); dot.setAttribute('cy', Y(G.pShell)); gap.setAttribute('x1', X(G.tB)); gap.setAttribute('x2', X(G.tB)); gap.setAttribute('y1', Y(G.pShell)); gap.setAttribute('y2', Y(ps)); sea.setAttribute('x1', X(s.env.tSea)); sea.setAttribute('x2', X(s.env.tSea)); });
  m.el('circle', { cx: 1076, cy: 478, r: 6, fill: '#ffd166' }); m.text(1090, 482, 'the shell now; the bar down to the line is the air in it', { cls: 'note' });
  m.el('line', { x1: 1070, x2: 1082, y1: 500, y2: 500, stroke: '#34d17a', 'stroke-width': 2, 'stroke-dasharray': '4 4' }); m.text(1090, 504, 'sea water: the condenser cannot make the shell colder than this', { cls: 'note' });
  m.text(1070, 528, 'The shell settles where the heater gives what the condenser takes.', { cls: 'note' });

  // ============================ balance ============================
  m.box(1050, 562, 530, 318, 'WHERE THE HEAT AND THE WATER GO');
  m.dyn(1070, 606, (s) => { const G = g(s); return `Heat: ${fmt(G.q / 1000, 0)} kW from the jacket water = ${fmt(G.qC / 1000, 0)} kW evaporation + ${fmt((G.mFeed * CP_SW * Math.max(0, G.tB - G.tSwOut)) / 1000, 0)} kW warming the feed`; }, { cls: 'note' });
  m.dyn(1070, 628, (s) => { const G = g(s); return `Water: ${fmt(G.mFeed * 3.6, 2)} t/h feed = ${fmt(G.prod / 24, 2)} t/h distillate + ${fmt(G.mBrine * 3.6, 2)} t/h brine`; }, { cls: 'note' });
  m.dyn(1070, 650, (s) => { const G = g(s); return `Salt: ${fmt(FWG.sSea, 0)} g/kg in the feed, ${fmt(G.sB, 0)} g/kg in the brine; boiling point ${fmt(bpe(G.sB), 1)} K above that of pure water`; }, { cls: 'note' });
  m.dyn(1070, 672, (s) => { const G = g(s); return G.prod > 1 ? `Each tonne of distillate takes ${fmt((G.q / 1000) / (G.prod / 24), 0)} kWh of heat the engine would otherwise give to the sea.` : 'No production.'; }, { cls: 'note' });
  ['Start: ejector pump, vacuum breaker shut, wait for the vacuum; feed open; then jacket water',
    'in steps, so that the engine is not cooled down; distillate pump as soon as the water boils;',
    'to the tank below 10 ppm. Stop in the reverse order. Not in port or near the coast: the',
    'water there is not clean, and an evaporator below 75 °C does not sterilise it.',
    'Salt in the distillate: vapour too fast for the demister (in cold water the vacuum is deep:',
    'throttle the cooling water until the shell is at 40 to 45 °C), brine too high, a leaking tube.',
    'Little water: air in the shell, scale on the heater, warm sea, distillate not pumped away.'].forEach((t, j) => m.text(1070, 706 + j * 17, t, { cls: 'note' }));
  return m;
}
