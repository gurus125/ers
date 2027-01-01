// Voyage and energy efficiency: fuel and carbon account of the ship, carbon intensity indicators,
// hull and propeller performance against the clean ship, trim, just-in-time arrival, voyage reports.
import { Mimic } from '../svg.js';
import { VOY, fuelFlows, fuelSums, indicators, ciiRequired, ciiRating, cargoMass, fuelOnBoard, passagePlan } from '../../models/voyage.js';
import { hullFactors, powerAt, trimOpt } from '../../models/ship.js';
import { fmt, hms, clamp } from '../../core/util.js';
import { engineWords } from '../../core/ships.js';

const KN = 0.514444;
const RATE_COL = { A: '#34d17a', B: '#9ad13a', C: '#ffd24a', D: '#ffb347', E: '#ff5a4d' };
const sign = (v, dec = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), dec);
/** Counters of the passage as a set for indicators(). */
const totals = (y) => y;

export function voyage(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Voyage & Energy Efficiency', 'Fuel and carbon account of the whole ship · carbon intensity (EEOI, CII) · hull and propeller against the clean ship · trim · just-in-time arrival');

  // ------------------------------------------------------------ fuel, carbon and energy now
  m.box(30, 85, 500, 790, 'FUEL, CARBON AND ENERGY NOW');
  const CONS = [
    ['Main engine', (f) => f.me, '#35b8ff'], ['Diesel generators', (f) => f.dg, '#ffb347'],
    ['Auxiliary boiler', (f) => f.bl, '#ff7a5c'], ['Inert gas, incinerator, emergency gen.', (f) => f.other, '#b48cff'],
  ];
  ['Consumer', 'kg/h', 't/day'].forEach((t, i) => m.text([50, 372, 442][i], 128, t, { cls: 'eqlabel', anchor: i ? 'end' : 'start' }));
  const rows = CONS.map(([name, , col], r) => {
    const y = 156 + r * 40;
    m.el('line', { x1: 45, x2: 515, y1: y - 20, y2: y - 20, stroke: '#1f2b37' });
    m.text(50, y, name, { cls: 'mid' });
    const a = m.text(372, y, '', { cls: 'mid', anchor: 'end' }), b = m.text(442, y, '', { cls: 'mid', anchor: 'end' });
    m.el('rect', { x: 50, y: y + 7, width: 392, height: 6, class: 'barbg' });
    const bar = m.el('rect', { x: 50, y: y + 7, width: 0, height: 6, fill: col });
    const pc = m.text(510, y, '', { cls: 'note', anchor: 'end' });
    return { a, b, bar, pc };
  });
  m.el('line', { x1: 45, x2: 515, y1: 300, y2: 300, stroke: '#9fb0c0' });
  m.text(50, 322, 'All consumers', { cls: 'mid' });
  const totA = m.text(372, 322, '', { cls: 'mid', anchor: 'end' }), totB = m.text(442, 322, '', { cls: 'mid', anchor: 'end' });
  let lastT = -1e9;
  m.on((s) => {
    if (s.t >= lastT && s.t - lastT < 1) return; lastT = s.t;
    const f = fuelSums(fuelFlows(s));
    CONS.forEach(([, fn], r) => {
      const v = fn(f) * 3600, c = rows[r];
      c.a.textContent = fmt(v, 0); c.b.textContent = fmt((v * 24) / 1000, 2);
      c.bar.setAttribute('width', (392 * clamp(f.all > 0 ? fn(f) / f.all : 0, 0, 1)).toFixed(1));
      c.pc.textContent = f.all > 0 ? fmt((100 * fn(f)) / f.all, 0) + ' %' : '';
    });
    totA.textContent = fmt(f.all * 3600, 0); totB.textContent = fmt((f.all * 86400) / 1000, 2);
  });
  m.val(50, 362, { label: 'Heavy fuel oil', fn: (s) => s.voy.fH, unit: 'kg/h', dec: 0, w: 140 });
  m.val(205, 362, { label: 'Marine diesel oil', fn: (s) => s.voy.fD, unit: 'kg/h', dec: 0, w: 140 });
  m.val(360, 362, { label: 'Carbon dioxide', fn: (s) => (s.voy.co2h * 24) / 1000, unit: 't/d', dec: 1, w: 150 });
  m.val(50, 412, { label: 'Fuel per mile', fn: (s) => (s.voy.perNm > 0 ? s.voy.perNm : '–'), unit: 'kg', dec: 1, w: 140 });
  m.val(205, 412, { label: 'Main engine SFOC, g/kWh', fn: (s) => s.me.sfoc, dec: 1, w: 140 });
  m.val(360, 412, { label: 'Fuel cost, USD per day', fn: (s) => ((s.voy.fH * s.voy.priceH + s.voy.fD * s.voy.priceD) * 24) / 1000, dec: 0, w: 150 });
  m.val(50, 462, { label: 'Price of HFO, USD/t', fn: (s) => s.voy.priceH, dec: 0, w: 140, set: () => ui.numPopup('Price of heavy fuel oil', 'voy.priceH', { min: 100, max: 2000, step: 10, unit: 'USD/t' }) });
  m.val(205, 462, { label: 'Price of MDO, USD/t', fn: (s) => s.voy.priceD, dec: 0, w: 140, set: () => ui.numPopup('Price of marine diesel oil', 'voy.priceD', { min: 100, max: 2500, step: 10, unit: 'USD/t' }) });
  m.dyn(360, 478, (s) => `Switchboard ${fmt(s.el.bus.p, 0)} kW`, { cls: 'mid' });
  m.dyn(360, 460, (s) => { const el = s.el, dg = el.gen.reduce((a, g) => a + (g.cb ? g.p : 0), 0); return `DG ${fmt(dg, 0)} · SG ${fmt(el.sg.p, 0)} · TG ${fmt(el.tg.p, 0)} kW`; }, { cls: 'note' });

  // heat balance of the main engine
  m.text(50, 520, 'HEAT BALANCE OF THE MAIN ENGINE', { cls: 'eqlabel' });
  const two = !!sim.s.ms, HB = [['Shaft work', '#34d17a'], ['Exhaust gas and radiation', '#ff7a5c'], [two ? 'Charge air cooler, LT stage' : 'Scavenge air cooler', '#35b8ff'], [two ? 'HT water: cylinders and charge air' : 'Jacket cooling water', '#ffd24a'], ['Lubricating oil', '#b48cff']];
  const hbx = 50, hbw = 460, hby = 532;
  m.el('rect', { x: hbx, y: hby, width: hbw, height: 26, class: 'barbg' });
  const seg = HB.map(([, c]) => m.el('rect', { x: hbx, y: hby, width: 0, height: 26, fill: c }));
  const hbT = HB.map(([name, c], i) => {
    const y = 582 + i * 21;
    m.el('rect', { x: 50, y: y - 10, width: 12, height: 12, fill: c });
    m.text(70, y, name, { cls: 'note' });
    return [m.text(330, y, '', { cls: 'note', anchor: 'end' }), m.text(400, y, '', { cls: 'note', anchor: 'end' })];
  });
  const hbState = m.text(50, 688, '', { cls: 'note' });
  const plant = [m.text(50, 742, '', { cls: 'mid' }), m.text(50, 762, '', { cls: 'note' }), m.text(50, 780, '', { cls: 'note' })];
  m.text(50, 720, 'WHOLE PLANT', { cls: 'eqlabel' });
  let lastH = -1e9;
  m.on((s) => {
    if (s.t >= lastH && s.t - lastH < 2) return; lastH = s.t;
    const me = s.me, qf = me.mFuel * s.fo.eng.lhv;
    const on = qf > 3e5 && me.power > 1e5;
    const part = on ? [me.power, 0, me.qSac, me.qJw, me.qLo] : [0, 0, 0, 0, 0];
    part[1] = on ? Math.max(0, qf - part[0] - part[2] - part[3] - part[4]) : 0;
    let x = hbx;
    part.forEach((p, i) => {
      const w = on ? (hbw * p) / qf : 0;
      seg[i].setAttribute('x', x.toFixed(1)); seg[i].setAttribute('width', Math.max(0, w).toFixed(1)); x += w;
      hbT[i][0].textContent = on ? fmt(p / 1000, 0) + ' kW' : '–'; hbT[i][1].textContent = on ? fmt((100 * p) / qf, 1) + ' %' : '';
    });
    hbState.textContent = on ? `Fuel energy ${fmt(qf / 1000, 0)} kW · economiser takes ${fmt(Math.max(s.stm.egeQ, 0) / 1000, 0)} kW back from the exhaust gas` : engineWords(s, 'Main engine not firing.');
    // whole plant: useful output against all fuel energy
    const q = fuelFlows(s), f = fuelSums(q);
    const qAll = (f.hfo * 40.4e6 + f.mdo * 42.7e6) / 1000;                                 // kW
    const pProp = s.voy.pProp, pEl = s.el.bus.p, qStm = (Math.max(s.stm.demand, 0) / 3600) * 2050;   // steam to the consumers, about 2050 kJ/kg
    plant[0].textContent = qAll > 100 ? `Efficiency ${fmt((100 * (pProp + pEl + qStm)) / qAll, 1)} % of ${fmt(qAll, 0)} kW fuel energy` : 'No fuel is burned.';
    plant[1].textContent = `Useful: propeller ${fmt(pProp, 0)} kW · electricity ${fmt(pEl, 0)} kW · steam heat ${fmt(qStm, 0)} kW`;
    plant[2].textContent = s.stm.dump > 0.01 ? `Steam is dumped to the condenser: ${fmt(s.stm.dump * 3600, 0)} kg/h of surplus from the economiser` : s.stm.mFuel > 0 ? 'The oil-fired boiler is burning: the economiser does not cover the steam demand' : 'Steam from the exhaust gas economiser, no oil burned for steam';
  });
  [
    'Speed saves most: power rises with the cube of the speed, fuel per mile with its square.',
    'Electricity from the shaft generator is cheaper than from a generator on diesel oil.',
    'One generator at 70 % load burns less than two at 35 %. Stop what need not run.',
  ].forEach((t, i) => m.text(50, 812 + i * 19, '• ' + t, { cls: 'note' }));

  // ------------------------------------------------------------ carbon intensity and passage
  m.box(545, 85, 510, 790, 'CARBON INTENSITY AND PASSAGE');
  const sx = 570, sw = 460, sy = 150, r0 = 0.6, r1 = 1.5;
  const SX = (r) => sx + ((clamp(r, r0, r1) - r0) / (r1 - r0)) * sw;
  const B = [r0, ...VOY.ciiD, r1];
  'ABCDE'.split('').forEach((L, i) => {
    m.el('rect', { x: SX(B[i]), y: sy, width: SX(B[i + 1]) - SX(B[i]), height: 30, fill: RATE_COL[L], opacity: 0.85 });
    m.text((SX(B[i]) + SX(B[i + 1])) / 2, sy + 21, L, { cls: 'eqlabel', anchor: 'middle' }).style.fill = '#0a0f14';
  });
  const bnd = VOY.ciiD.map((d) => m.text(SX(d), sy + 46, '', { cls: 'gnum', anchor: 'middle' }));
  m.text(sx, sy + 46, 'g CO₂ / dwt·nm', { cls: 'gnum' });
  const mkNow = m.el('path', { d: 'M-8 -12 L8 -12 L0 0 Z', fill: '#e8f0f7' }), mkPas = m.el('path', { d: 'M-8 12 L8 12 L0 0 Z', fill: '#35b8ff' });
  m.text(sx, sy - 18, '▼ now', { cls: 'note' }); m.text(sx + 70, sy - 18, '▲ passage', { cls: 'note' }).style.fill = '#35b8ff';
  m.on((s) => {
    const y = s.voy, req = ciiRequired(y.year), i = indicators(totals(y), cargoMass(s));
    bnd.forEach((t, k) => { const v = fmt(VOY.ciiD[k] * req, 2); if (t.textContent !== v) t.textContent = v; });
    mkNow.setAttribute('transform', `translate(${SX(y.aer / req).toFixed(1)} ${sy})`); mkNow.style.display = y.aer > 0 ? '' : 'none';
    mkPas.setAttribute('transform', `translate(${SX(i.aer / req).toFixed(1)} ${sy + 30})`); mkPas.style.display = i.aer > 0 ? '' : 'none';
  });
  const pas = (s) => indicators(totals(s.voy), cargoMass(s));
  m.val(570, 232, { label: 'AER now', fn: (s) => (s.voy.aer > 0 ? s.voy.aer : '–'), unit: 'g', dec: 2, w: 105 });
  m.val(685, 232, { label: 'AER passage', fn: (s) => { const i = pas(s); return i.aer > 0 ? i.aer : '–'; }, unit: 'g', dec: 2, w: 105 });
  m.val(800, 232, { label: 'Required CII', fn: (s) => ciiRequired(s.voy.year), unit: 'g', dec: 2, w: 105 });
  m.val(915, 232, { label: 'Year', fn: (s) => s.voy.year, dec: 0, w: 60, set: () => ui.numPopup('Calendar year of the required CII', 'voy.year', { min: 2023, max: 2030 }) });
  const rNow = m.text(1010, 250, '', { cls: 'title', anchor: 'middle' });
  m.text(1010, 226, 'rating', { cls: 'note', anchor: 'middle' });
  m.on((s) => { const y = s.voy, L = y.aer > 0 ? ciiRating(y.aer, y.year) : '–'; if (rNow.textContent !== L) { rNow.textContent = L; rNow.style.fill = RATE_COL[L] || '#9fb0c0'; } });
  m.val(570, 282, { label: 'EEOI now', fn: (s) => (s.voy.eeoi > 0 ? s.voy.eeoi : '–'), unit: 'g', dec: 2, w: 105 });
  m.val(685, 282, { label: 'EEOI passage', fn: (s) => { const i = pas(s); return i.eeoi > 0 ? i.eeoi : '–'; }, unit: 'g', dec: 2, w: 105 });
  m.dyn(800, 290, (s) => `Cargo ${fmt(cargoMass(s), 0)} t · deadweight ${fmt(VOY.dwt, 0)} t`, { cls: 'note' });
  m.dyn(800, 306, (s) => `Required: ${fmt(VOY.ciiZ[s.voy.year] ?? 21.5, 1)} % below the 2019 reference line`, { cls: 'note' });
  [
    'AER: CO₂ per deadweight tonne and mile, the attained CII of a tanker.',
    'EEOI: CO₂ per tonne of cargo carried and mile.',
    'A ship is rated for a whole year with ballast passages, port stays and anchorages:',
    'one loaded passage looks better than the year will be.',
  ].forEach((t, i) => m.text(570, 326 + i * 15, t, { cls: 'note' }));

  m.text(570, 398, 'PASSAGE SINCE THE DEPARTURE REPORT', { cls: 'eqlabel' });
  m.val(570, 424, { label: 'Time', fn: (s) => hms(s.t - s.voy.t0), w: 105 });
  m.val(685, 424, { label: 'Distance', fn: (s) => s.voy.dist, unit: 'nm', dec: 1, w: 105 });
  m.val(800, 424, { label: 'Mean speed', fn: (s) => pas(s).kn, unit: 'kn', dec: 2, w: 105 });
  m.val(915, 424, { label: 'Mean slip', fn: (s) => pas(s).slip, unit: '%', dec: 1, w: 105 });
  m.val(570, 474, { label: 'Heavy fuel oil', fn: (s) => pas(s).hfo / 1000, unit: 't', dec: 2, w: 105 });
  m.val(685, 474, { label: 'Marine diesel oil', fn: (s) => pas(s).mdo / 1000, unit: 't', dec: 3, w: 105 });
  m.val(800, 474, { label: 'Carbon dioxide', fn: (s) => s.voy.co2 / 1000, unit: 't', dec: 2, w: 105 });
  m.val(915, 474, { label: 'Fuel per mile', fn: (s) => { const i = pas(s); return i.perNm > 0 ? i.perNm : '–'; }, unit: 'kg', dec: 1, w: 105 });
  m.val(570, 524, { label: 'On board: HFO', fn: (s) => fuelOnBoard(s).hfo, unit: 't', dec: 0, w: 105 });
  m.val(685, 524, { label: 'On board: MDO', fn: (s) => fuelOnBoard(s).mdo, unit: 't', dec: 0, w: 105 });
  m.dyn(800, 532, (s) => { const y = s.voy, r = fuelOnBoard(s); return y.fH > 20 ? `HFO lasts ${fmt((r.hfo * 1000) / y.fH / 24, 1)} days at this rate` : 'No heavy fuel oil is burned'; }, { cls: 'note' });
  m.dyn(800, 548, (s) => { const y = s.voy, r = fuelOnBoard(s); return y.fD > 2 ? `MDO lasts ${fmt((r.mdo * 1000) / y.fD / 24, 1)} days at this rate` : 'Hardly any diesel oil is burned'; }, { cls: 'note' });
  const rep = (k, txt) => () => { sim.set('voy.req', k, 'Voyage report: ' + txt); ui.toast(txt + ' report recorded'); };
  m.button(570, 566, 150, 34, 'DEPARTURE REPORT', () => ui.confirm('Departure report: set the passage counters to zero?', rep('dep', 'Departure')));
  m.button(730, 566, 110, 34, 'NOON REPORT', rep('noon', 'Noon'));
  m.button(850, 566, 130, 34, 'ARRIVAL REPORT', rep('arr', 'Arrival'));
  m.button(990, 566, 45, 34, 'LIST', () => ui.go('voyrep'));

  m.text(570, 636, 'JUST-IN-TIME ARRIVAL', { cls: 'eqlabel' });
  m.val(570, 662, { label: 'Distance to go', fn: (s) => s.voy.toGo, unit: 'nm', dec: 1, w: 120, set: () => ui.numPopup('Distance to go', 'voy.toGo', { min: 0, max: 9999, step: 1, unit: 'nm' }) });
  m.val(700, 662, { label: 'Required arrival in', fn: (s) => (s.voy.eta > s.t ? hms(s.voy.eta - s.t) : '–'), w: 120, set: () => {
    const y = sim.s.voy, now = y.eta > sim.s.t ? +((y.eta - sim.s.t) / 3600).toFixed(2) : 0;
    ui.numEntry('Required arrival: hours from now', { min: 0, max: 999, step: 0.1, unit: 'h', value: now }, (h) => sim.set('voy.eta', h > 0 ? +(sim.s.t + h * 3600).toFixed(1) : 0, `Required arrival in ${h} h`));
  } });
  m.val(830, 662, { label: 'Required speed', fn: (s) => { const p = passagePlan(s); return p ? p.req : '–'; }, unit: 'kn', dec: 2, w: 100 });
  m.val(940, 662, { label: 'About', fn: (s) => { const p = passagePlan(s); return p && p.rpm ? p.rpm : '–'; }, unit: 'rpm', dec: 0, w: 95 });
  const jit = [0, 1, 2, 3].map((i) => m.text(570, 712 + i * 22, '', { cls: i ? 'note' : 'mid' }));
  let lastJ = -1e9;
  m.on((s) => {
    if (s.t >= lastJ && s.t - lastJ < 2) return; lastJ = s.t;
    const p = passagePlan(s), y = s.voy;
    if (!p) { jit[0].textContent = y.toGo > 0 ? 'Enter the required time of arrival.' : 'No passage plan: enter the distance to go and the required arrival.'; jit[1].textContent = jit[2].textContent = jit[3].textContent = ''; jit[0].style.fill = ''; return; }
    if (p.late === null) { jit[0].textContent = 'The ship is not under way.'; jit[0].style.fill = ''; }
    else {
      const min = Math.abs(p.late) * 60, ok = min < Math.max(5, p.left * 60 * 0.02);
      jit[0].textContent = ok ? 'At this speed the ship arrives on time.' : p.late > 0 ? `At this speed the ship arrives ${fmt(min, 0)} min LATE.` : `At this speed the ship arrives ${fmt(min, 0)} min early: fuel is wasted.`;
      jit[0].style.fill = ok ? '#34d17a' : p.late > 0 ? '#ff5a4d' : '#ffb347';
    }
    jit[1].textContent = p.fuelNow === null ? '' : `Fuel for the rest of the passage at this speed: ${fmt(p.fuelNow, 2)} t`;
    jit[2].textContent = `At the required speed of ${fmt(p.req, 2)} kn: ${fmt(p.fuelReq, 2)} t, engine about ${fmt(p.pReq, 0)} kW` + (p.fuelNow !== null && p.fuelNow - p.fuelReq > 0.02 ? ` (saves ${fmt(p.fuelNow - p.fuelReq, 2)} t)` : '');
    jit[3].textContent = p.req > 15.2 ? 'The required speed is above the sea speed of the ship: advise the bridge.' : p.req < 9.5 ? 'Below about 80 rpm the shaft generator cannot carry the switchboard any more.' : 'Estimate: clean-ship curve, power excess measured now, auxiliaries as they run.';
  });
  m.text(570, 812, 'Arriving early to wait at anchor burns fuel twice: for the speed and for the waiting.', { cls: 'note' });
  m.text(570, 830, 'The reports and their CSV export are on the page “Voyage reports”.', { cls: 'note' });

  // ------------------------------------------------------------ hull and propeller
  m.box(1070, 85, 500, 790, 'HULL AND PROPELLER AGAINST THE CLEAN SHIP');
  const gx = 1135, gy = 120, gw = 405, gh = 300, v0 = 8, v1 = 16, p1 = 9000;
  const X = (v) => gx + ((clamp(v, v0, v1) - v0) / (v1 - v0)) * gw, Y = (p) => gy + gh - (clamp(p, 0, p1) / p1) * gh;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (let p = 0; p <= p1; p += 1500) { m.el('line', { x1: gx, x2: gx + gw, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(gx - 8, Y(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  for (let v = v0; v <= v1; v += 1) { m.el('line', { x1: X(v), x2: X(v), y1: gy, y2: gy + gh, stroke: '#1f2b37' }); m.text(X(v), gy + gh + 16, String(v), { cls: 'gnum', anchor: 'middle' }); }
  m.text(gx + gw / 2, gy + gh + 34, 'ship speed [kn]', { cls: 'note', anchor: 'middle' });
  m.text(gx + 6, gy + 14, 'power at the propeller [kW]', { cls: 'note' });
  const base = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 });
  const marg = m.el('path', { d: '', fill: 'none', stroke: '#9fb0c0', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  m.el('line', { x1: gx + 14, x2: gx + 48, y1: gy + 32, y2: gy + 32, stroke: '#35b8ff', 'stroke-width': 2 }); m.text(gx + 56, gy + 36, 'clean hull, calm water, best trim', { cls: 'note' });
  m.el('line', { x1: gx + 14, x2: gx + 48, y1: gy + 50, y2: gy + 50, stroke: '#9fb0c0', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }); m.text(gx + 56, gy + 54, '15 % more power (sea margin)', { cls: 'note' });
  const trail = m.el('path', { d: '', fill: 'none', stroke: '#ffb347', 'stroke-width': 1.5, opacity: 0.8 });
  const dot = m.el('circle', { r: 7, fill: '#ffb347', stroke: '#0a0f14', 'stroke-width': 2 });
  let pts = [], last = -1e9, dDraft = -1;
  m.on((s) => {
    const y = s.voy, kn = y.vF / KN, rf = hullFactors(s).draft;
    if (Math.abs(s.bal.draft - dDraft) > 0.03) {
      dDraft = s.bal.draft; let d = '', d2 = '';
      for (let v = v0; v <= v1 + 1e-6; v += 0.25) { const p = powerAt(v * KN, rf) / 1000; d += (d ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(p).toFixed(1); d2 += (d2 ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(p * 1.15).toFixed(1); }
      base.setAttribute('d', d); marg.setAttribute('d', d2);
    }
    dot.setAttribute('cx', X(kn)); dot.setAttribute('cy', Y(y.pProp)); dot.style.display = kn >= v0 ? '' : 'none';
    if (s.t < last) { pts = []; last = -1e9; }
    if (s.t - last >= 10 && kn >= v0) { last = s.t; pts.push([X(kn), Y(y.pProp)]); if (pts.length > 180) pts.shift(); trail.setAttribute('d', pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('')); }
  });
  m.val(1090, 498, { label: 'Speed', fn: (s) => s.voy.vF / KN, unit: 'kn', dec: 2, w: 105 });
  m.val(1205, 498, { label: 'Power at propeller', fn: (s) => s.voy.pProp, unit: 'kW', dec: 0, w: 115 });
  m.val(1330, 498, { label: 'Clean ship needs', fn: (s) => (s.voy.kW > 0 ? s.voy.kW : '–'), unit: 'kW', dec: 0, w: 115 });
  m.val(1455, 498, { label: 'Slip', fn: (s) => s.ship.slip, unit: '%', dec: 1, w: 95 });
  const big = [m.text(1090, 556, '', { cls: 'mid' }), m.text(1090, 578, '', { cls: 'mid' }), m.text(1090, 598, '', { cls: 'note' })];
  m.on((s) => {
    const y = s.voy;
    if (!(y.kW > 0)) { big[0].textContent = 'No comparison yet: the ship must run ahead at a steady speed.'; big[1].textContent = ''; big[2].textContent = ''; return; }
    const bad = y.pEx > 8, warn = y.pEx > 4;
    big[0].textContent = `Power for this speed: ${sign(y.pEx, 1)} % against the clean ship`; big[0].style.fill = bad ? '#ff5a4d' : warn ? '#ffb347' : '#34d17a';
    big[1].textContent = `Speed for this power: ${sign(y.sLoss, 1)} % (speed loss)`; big[1].style.fill = bad ? '#ff5a4d' : warn ? '#ffb347' : '#34d17a';
    big[2].textContent = y.steady ? 'Speed is steady: the comparison is valid.' : 'Speed, course or load is changing: the last steady values are held.';
  });

  m.text(1090, 632, 'DRAUGHT AND TRIM', { cls: 'eqlabel' });
  m.val(1090, 658, { label: 'Draught forward', fn: (s) => s.bal.dF, unit: 'm', dec: 2, w: 105 });
  m.val(1205, 658, { label: 'Draught aft', fn: (s) => s.bal.dA, unit: 'm', dec: 2, w: 105 });
  m.val(1320, 658, { label: 'Trim (+ stern)', fn: (s) => s.bal.trim, unit: 'm', dec: 2, w: 105 });
  m.val(1435, 658, { label: 'Best trim', fn: (s) => trimOpt(s.bal.draft), unit: 'm', dec: 2, w: 105 });
  // trim scale -2.5 ... +2.5 m with the best trim marked
  const tx = 1090, tw = 450, ty = 706, TX = (t) => tx + ((clamp(t, -2.5, 2.5) + 2.5) / 5) * tw;
  m.el('rect', { x: tx, y: ty, width: tw, height: 12, class: 'barbg' });
  for (let t = -2; t <= 2; t += 1) { m.el('line', { x1: TX(t), x2: TX(t), y1: ty - 3, y2: ty + 15, stroke: '#5c6b7a' }); m.text(TX(t), ty + 28, (t > 0 ? '+' : '') + t, { cls: 'gnum', anchor: 'middle' }); }
  m.text(tx, ty - 7, '◄ by the head', { cls: 'gnum' }); m.text(tx + tw, ty - 7, 'by the stern ►', { cls: 'gnum', anchor: 'end' });
  const zone = m.el('rect', { x: tx, y: ty, width: 0, height: 12, fill: '#34d17a', opacity: 0.45 });
  const tMark = m.el('path', { d: 'M-7 -11 L7 -11 L0 0 Z', fill: '#ffb347' });
  const tTxt = m.text(1090, 758, '', { cls: 'mid' }), tTxt2 = m.text(1090, 776, '', { cls: 'note' });
  m.on((s) => {
    const b = s.bal, o = trimOpt(b.draft), cost = hullFactors(s).trim * 100;
    zone.setAttribute('x', TX(o - 0.3).toFixed(1)); zone.setAttribute('width', (TX(o + 0.3) - TX(o - 0.3)).toFixed(1));
    tMark.setAttribute('transform', `translate(${TX(b.trim).toFixed(1)} ${ty})`);
    const t = cost < 0.2 ? 'The ship is at her best trim for this draught.' : `This trim costs about ${fmt(cost, 1)} % of resistance.`;
    if (tTxt.textContent !== t) { tTxt.textContent = t; tTxt.style.fill = cost < 0.2 ? '#34d17a' : cost < 1.5 ? '#ffb347' : '#ff5a4d'; }
    const t2 = cost < 0.2 ? 'Trim table: within 0.3 m of the best trim (green band).' : `Trim table: bring her ${fmt(Math.abs(b.trim - o), 2)} m more by the ${b.trim > o ? 'head' : 'stern'} with ballast.`;
    if (tTxt2.textContent !== t2) tTxt2.textContent = t2;
  });
  [
    'More power for the speed and more slip: hull harder to push – weather, growth, trim.',
    'More power at the same rpm, slip unchanged: propeller blades rough or damaged.',
    'Judge the hull in calm water at steady speed; the curve is for the present draught.',
    sim.s.ms ? 'Engine side of the same: page Load diagram, combinator & performance.' : 'Engine side of the same: page Load diagram & performance (heavy propeller, limits).',
  ].forEach((t, i) => m.text(1090, 804 + i * 18, '• ' + t, { cls: 'note' }));
  return m;
}

// ============================================================ voyage reports
const page = (host, html) => { const d = document.createElement('div'); d.className = 'hpage'; d.innerHTML = html; host.appendChild(d); return d; };
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const t3 = (kg) => (kg / 1000).toFixed(3), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Columns of a voyage report: heading, unit, value. */
const COLS = [
  ['Report', '', (r) => ({ dep: 'Departure', noon: 'Noon', arr: 'Arrival' }[r.k] || r.k)], ['Ship time', '', (r) => hms(r.c)],
  ['Period', 'h', (r) => r.h], ['Engine', 'h', (r) => r.run], ['Distance', 'nm', (r) => r.dist], ['Speed', 'kn', (r) => r.kn], ['Engine', 'rpm', (r) => r.rpm], ['Slip', '%', (r) => r.slip],
  ['Main engine', 't', (r) => t3(r.me)], ['Generators', 't', (r) => t3(r.dg)], ['Boiler', 't', (r) => t3(r.bl)], ['Other', 't', (r) => t3(r.ot)],
  ['HFO', 't', (r) => t3(r.hfo)], ['MDO', 't', (r) => t3(r.mdo)], ['CO₂', 't', (r) => t3(r.co2)], ['SFOC', 'g/kWh', (r) => r.sfoc],
  ['Per mile', 'kg', (r) => r.perNm], ['AER', 'g/dwt·nm', (r) => r.aer], ['Rating', '', (r) => r.rate], ['EEOI', 'g/t·nm', (r) => r.eeoi],
  ['Shaft', 'MWh', (r) => (r.eSh / 1000).toFixed(2)], ['Electric', 'MWh', (r) => (r.eEl / 1000).toFixed(2)], ['of it SG', 'MWh', (r) => (r.eSg / 1000).toFixed(2)],
  ['HFO on board', 't', (r) => r.robH], ['MDO on board', 't', (r) => r.robD], ['Draught', 'm', (r) => r.draft], ['Trim', 'm', (r) => r.trim], ['Sea', '0–1', (r) => r.sea],
];

export function reports(host, ui) {
  const sim = ui.sim;
  const d = page(host, `<h2>Voyage Reports</h2><p class="lead">Departure, noon and arrival reports of the passage: distance, speed, slip, fuel by consumer and grade, carbon dioxide and the indicators for the period since the previous report. A noon report is taken automatically at 12:00 ship's time on passage. Compare the periods before and after a change of speed, generators or trim.</p>
    <div class="row" style="margin-bottom:10px"><button id="dep">DEPARTURE REPORT</button><button id="noon" class="on">NOON REPORT NOW</button><button id="arr">ARRIVAL REPORT</button><button id="csv">Export CSV</button><span class="spacer"></span><span id="n" style="color:var(--dim)"></span></div>
    <div class="card" style="padding:0;overflow:auto;max-height:calc(100vh - 260px)"><table class="tbl" id="tb"></table></div>
    <p class="lead" style="margin-top:10px">The departure report sets the passage counters to zero (full away on passage). Fuel is counted where it is burned; the tank contents are the soundings at the time of the report. The rating letter is the carbon intensity of the period measured against the required value of the year set on the page Voyage & energy efficiency.</p>`);
  const tb = d.querySelector('#tb');
  const req = (k, txt) => { sim.set('voy.req', k, 'Voyage report: ' + txt); ui.toast(txt + ' report recorded'); };
  d.querySelector('#dep').onclick = () => ui.confirm('Departure report: set the passage counters to zero?', () => req('dep', 'Departure'));
  d.querySelector('#noon').onclick = () => req('noon', 'Noon');
  d.querySelector('#arr').onclick = () => req('arr', 'Arrival');
  d.querySelector('#csv').onclick = () => {
    const rows = sim.s.voy.rep || [];
    const csv = [COLS.map((c) => `"${c[0]}${c[1] ? ' [' + c[1] + ']' : ''}"`).join(',')].concat(rows.map((r) => COLS.map((c) => { const v = c[2](r); return typeof v === 'number' ? v : `"${v}"`; }).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'ers-voyage-reports.csv'; a.click();
  };
  return {
    update(s) {
      const rows = s.voy.rep || [];
      d.querySelector('#n').textContent = `${rows.length} report${rows.length === 1 ? '' : 's'}`;
      setHtml(tb, `<thead><tr>${COLS.map((c) => `<th style="text-align:${c[1] || c[0] === 'Rating' ? 'right' : 'left'};white-space:nowrap">${engineWords(s, c[0])}${c[1] ? `<br><span style="color:var(--dim);font-weight:400">${c[1]}</span>` : ''}</th>`).join('')}</tr></thead><tbody>` +
        (rows.length ? rows.map((r) => `<tr>${COLS.map((c) => { const v = c[2](r); return `<td style="text-align:${c[1] || c[0] === 'Rating' ? 'right' : 'left'};white-space:nowrap${c[0] === 'Rating' && RATE_COL[v] ? ';font-weight:700;color:' + RATE_COL[v] : ''}">${typeof v === 'string' ? esc(v) : v}</td>`; }).join('')}</tr>`).join('') : `<tr><td colspan="${COLS.length}" style="color:var(--dim)">No report yet. Take a departure report at full away.</td></tr>`) + '</tbody>');
    },
  };
}
