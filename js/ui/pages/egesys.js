// Exhaust gas economiser in detail: the gas side with temperatures, flow, velocity and the
// pressure loss by which fouling is followed, the soot on the tubes (dry and oily) with its
// ignition temperature beside the temperature of the deposit, the soot blowers, the water side
// with circulating pumps, isolating valves, circulation ratio and wetted surface, what the
// funnel shows, and a record of the gas temperatures and the pressure loss.
import { Mimic } from '../svg.js';
import { EG } from '../../models/economiser.js';
import { clamp, fmt } from '../../core/util.js';

export function egesys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, st = (s) => s.stm, eg = (s) => s.stm.ege;
  m.title('Exhaust Gas Economiser: Gas Side, Soot & Circulation', 'Gas temperatures, velocity and pressure loss · dry and oily soot, ignition · soot blowers · circulating pumps, circulation ratio, wetted tubes · funnel');
  const gas = (s) => s.me.mGas > 0.5, circ = (s) => eg(s).flow > 0.3;

  // ------------------------------------------------------------------ gas side
  m.box(20, 80, 800, 560, 'GAS SIDE');
  const CX = 300, CY = 190, CW = 220, CH = 300;
  m.pipe([[CX + CW / 2, 610], [CX + CW / 2, CY + CH]], 'gas', gas);
  m.pipe([[CX + CW / 2, CY], [CX + CW / 2, 110]], 'gas', gas);
  m.el('rect', { x: CX, y: CY, width: CW, height: CH, rx: 6, fill: '#141c26', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  const glow = m.el('rect', { x: CX + 3, y: CY + 3, width: CW - 6, height: CH - 6, rx: 4, fill: '#ff6a2a', opacity: 0 });
  const rows = [];
  for (let i = 0; i < 9; i++) { const y = CY + 30 + i * 30; rows.push(m.el('line', { x1: CX + 18, x2: CX + CW - 18, y1: y, y2: y, stroke: '#35b8ff', 'stroke-width': 5, 'stroke-linecap': 'round' })); }
  m.text(CX + CW / 2, 630, 'from the turbocharger', { cls: 'gnum', anchor: 'middle' });
  m.dyn(CX + CW / 2 + 16, 124, (s) => { const e = eg(s); return e.fire > 1.2 ? 'funnel: flames' : e.fire > 0.3 ? 'funnel: sparks, dark smoke' : e.mLeak > 0.02 && gas(s) ? 'funnel: white plume' : s.stm.sootBlow > 0 && s.stm.pHdr > 4 ? 'funnel: soot' : gas(s) ? 'funnel: clear' : 'funnel'; }, { cls: 'gnum' });
  m.val(40, 560, { label: 'Gas inlet', fn: (s) => (gas(s) ? s.me.tTcOut : s.env.tER), unit: '°C', dec: 0, w: 110 });
  m.val(170, 560, { label: 'Gas flow', fn: (s) => s.me.mGas, unit: 'kg/s', w: 110 });
  m.val(40, 500, { label: 'Gas velocity', fn: (s) => eg(s).vel, unit: 'm/s', w: 110 });
  m.val(40, 150, { label: 'Gas outlet', fn: (s) => st(s).tEgeOut, unit: '°C', dec: 0, w: 110, alarm: 'EGE-TH' });
  m.val(170, 150, { label: 'Above boiler water', fn: (s) => eg(s).pinch, unit: 'K', dec: 0, w: 110 });
  m.val(40, 270, { label: 'Pressure loss, gas side', fn: (s) => eg(s).dp, unit: 'mm WC', dec: 0, w: 150, alarm: 'EGE-DP' });
  m.val(40, 330, { label: 'Clean boiler at this flow', fn: (s) => EG.dpClean * (s.me.mGas / EG.mRef) ** 2, unit: 'mm WC', dec: 0, w: 150 });
  m.val(40, 410, { label: 'Heat recovered', fn: (s) => st(s).egeQ / 1000, unit: 'kW', dec: 0, w: 150 });
  // soot
  const SX = 570;
  m.text(SX, 176, 'SOOT ON THE TUBES', { cls: 'vlabel' });
  m.bar(SX, 190, 22, 150, { min: 0, max: 0.6, fn: (s) => eg(s).dry }); m.text(SX + 11, 356, 'dry', { cls: 'gnum', anchor: 'middle' });
  m.bar(SX + 50, 190, 22, 150, { min: 0, max: 0.6, fn: (s) => eg(s).oily, warn: (s) => eg(s).oily > 0.1 }); m.text(SX + 61, 356, 'oily', { cls: 'gnum', anchor: 'middle' });
  m.val(SX + 100, 200, { label: 'Deposit, total', fn: (s) => st(s).egeSoot * 100, unit: '%', dec: 0, w: 120 });
  m.val(SX + 100, 256, { label: 'Deposit surface', fn: (s) => eg(s).tSurf, unit: '°C', dec: 0, w: 120 });
  m.val(SX + 100, 312, { label: 'Ignites at about', fn: (s) => eg(s).tIgn, unit: '°C', dec: 0, w: 120 });
  m.button(SX, 400, 130, 36, 'SOOT BLOW', () => sim.set('stm.sootBlow', 60, 'EGE soot blowing started'), { active: (s) => st(s).sootBlow > 0, color: 'amber' });
  m.dyn(SX, 456, (s) => { const x = s.me.mGas / EG.mRef; return `gas flow ${fmt(x * 100, 0)} % of the reference:`; }, { cls: 'gnum' });
  m.dyn(SX, 474, (s) => { const x = s.me.mGas / EG.mRef; return x > 0.7 ? 'the soot is carried away' : x > 0.3 ? 'part of the soot settles again' : 'too little gas for soot blowing'; }, { cls: 'gnum' });
  m.dyn(SX, 492, (s) => (st(s).pHdr > 4 ? `steam ${fmt(st(s).pHdr, 1)} bar` : 'no steam for the soot blowers'), { cls: 'gnum' });
  m.lamp(SX + 8, 540, { label: 'GAS OUTLET HOTTER THAN INLET', color: 'red', fn: (s) => st(s).tEgeOut > (gas(s) ? s.me.tTcOut : 100) + 15 && st(s).tEgeOut > 150 });
  m.lamp(SX + 8, 568, { label: 'SOOT BLOWING', color: 'amber', fn: (s) => st(s).sootBlow > 0 && st(s).pHdr > 4 });
  m.lamp(SX + 8, 596, { label: 'TUBES DRY', color: 'red', fn: (s) => eg(s).wet < 0.5 && gas(s) });
  m.on((s) => {
    const e = eg(s);
    glow.setAttribute('opacity', clamp(e.fire * 0.6, 0, 0.85).toFixed(2));
    const w = 5 + 16 * clamp(st(s).egeSoot / 0.6, 0, 1), dryRows = Math.round((1 - e.wet) * rows.length);
    rows.forEach((r, i) => { r.setAttribute('stroke-width', w.toFixed(1)); r.setAttribute('stroke', e.fire > 0.3 ? '#ff5a5a' : i < dryRows || !circ(s) ? '#5d6b7a' : st(s).egeSoot > 0.15 ? '#3a4857' : '#35b8ff'); });
  });

  // ------------------------------------------------------------------ water side
  m.box(840, 80, 740, 560, 'WATER SIDE: FORCED CIRCULATION FROM THE BOILER DRUM');
  m.el('rect', { x: 1300, y: 130, width: 220, height: 90, rx: 40, fill: '#141c26', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  m.text(1410, 162, 'BOILER DRUM', { cls: 'devlabel', anchor: 'middle' });
  m.dyn(1410, 184, (s) => `${fmt(st(s).p, 1)} bar · ${fmt(st(s).t, 0)} °C`, { cls: 'gnum', anchor: 'middle' });
  m.dyn(1410, 202, (s) => `level ${fmt(st(s).level, 0)} %`, { cls: 'gnum', anchor: 'middle' });
  m.pipe([[1340, 220], [1340, 330], [1200, 330]], 'cond', circ); m.pipe([[1340, 330], [1340, 430], [1200, 430]], 'cond', circ);
  m.pipe([[1200, 330], [1060, 330]], 'cond', (s) => s.m.egc1.on && circ(s)); m.pipe([[1200, 430], [1060, 430]], 'cond', (s) => s.m.egc2.on && circ(s));
  m.pump(1200, 330, 'egc1', { label: 'Circulating pump 1', ly: -26 }); m.pump(1200, 430, 'egc2', { label: 'Circulating pump 2', ly: 34 });
  m.pipe([[1060, 330], [1060, 430]], 'cond', circ); m.pipe([[1060, 380], [900, 380]], 'cond', circ);
  m.valve(980, 380, 'egeIso', { label: 'Isolating valves', ly: -22, name: 'Circulation valves of the economiser' });
  m.text(900, 404, 'to the tubes', { cls: 'gnum' });
  m.pipe([[900, 250], [1140, 250], [1140, 175], [1300, 175]], 'stm', (s) => circ(s) && st(s).egeQ > 1000);
  m.text(900, 240, 'water and steam from the tubes', { cls: 'gnum' });
  m.val(870, 500, { label: 'Circulation', fn: (s) => eg(s).flow, unit: 'kg/s', w: 130, alarm: 'EGE-FLOW' });
  m.val(1030, 500, { label: 'Steam from the economiser', fn: (s) => eg(s).steam, unit: 'kg/h', dec: 0, w: 150 });
  m.val(1210, 500, { label: 'Circulation / steam', fn: (s) => Math.min(eg(s).ratio, 99), unit: '', dec: 1, w: 130 });
  m.val(1370, 500, { label: 'Tubes wetted', fn: (s) => eg(s).wet * 100, unit: '%', dec: 0, w: 130 });
  m.val(870, 556, { label: 'Tube temperature', fn: (s) => eg(s).tTube, unit: '°C', dec: 0, w: 130 });
  m.val(1030, 556, { label: 'Feed water to the boiler', fn: (s) => st(s).feed, unit: 'kg/h', dec: 0, w: 150 });
  m.val(1210, 556, { label: 'Steam flow', fn: (s) => st(s).steam, unit: 'kg/h', dec: 0, w: 130 });
  m.val(1370, 556, { label: 'Feed less steam', fn: (s) => st(s).feed - st(s).steam, unit: 'kg/h', dec: 0, w: 130 });
  m.text(870, 606, 'Feed far above the steam flow for long, hot well falling: water is leaving the boiler somewhere.', { cls: 'gnum' });
  m.text(870, 624, 'A gas outlet colder than usual and a white plume point at the economiser.', { cls: 'gnum' });

  // ------------------------------------------------------------------ record
  m.box(20, 660, 1560, 220, 'GAS TEMPERATURES AND PRESSURE LOSS, LAST TEN MINUTES');
  const RX0 = 70, RX1 = 900, RS = 600, RY0 = 850, RY1 = 700, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 600)) / 600;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 600; v += 200) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  m.el('line', { x1: RX0, x2: RX1, y1: rpy(360), y2: rpy(360), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' });
  m.text(RX0, RY0 + 18, 'green: gas outlet, °C · grey: gas inlet, °C · blue: pressure loss, mm WC', { cls: 'gnum' });
  const lO = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lI = m.el('polyline', { points: '', fill: 'none', stroke: '#8fa3b8', 'stroke-width': 1.4 }), lD = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.4 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 1) return;
    H.push({ t: s.t, a: st(s).tEgeOut, b: gas(s) ? s.me.tTcOut : s.env.tER, c: eg(s).dp }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lO.setAttribute('points', pts('a')); lI.setAttribute('points', pts('b')); lD.setAttribute('points', pts('c'));
  });
  const NX = 940;
  m.text(NX, 700, 'Pressure loss well above that of the clean boiler at the same gas flow: soot. Blow at', { cls: 'gnum' });
  m.text(NX, 716, 'high load, when the gas carries it away, and tell the bridge first. Oily soot from long', { cls: 'gnum' });
  m.text(NX, 732, 'running at low load does not leave with the blowers: water washing in port.', { cls: 'gnum' });
  m.text(NX, 756, 'Gas outlet hotter than the inlet: the soot is burning. Stop the engine (the exhaust gas', { cls: 'gnum' });
  m.text(NX, 772, 'feeds the fire), keep the circulating pump running, no soot blowing, no opening of', { cls: 'gnum' });
  m.text(NX, 788, 'doors. Wait until the outlet temperature has come down; then inspect and wash.', { cls: 'gnum' });
  m.text(NX, 812, 'Never let water into tubes that have run dry in a fire.', { cls: 'gnum' });
  m.text(NX, 836, 'Leaking tube: stop the pumps, shut the isolating valves; the economiser may run dry', { cls: 'gnum' });
  m.text(NX, 852, 'on a clean gas side while the oil-fired boiler makes the steam.', { cls: 'gnum' });
  return m;
}
