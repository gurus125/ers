// Fuel quality: the stems in the tanks and their blends, the spot test on board, the delivery, the cold flow
// properties against the tank temperatures, the change-over against the fuel pumps' 2 °C/min, the sludge's effects.
import { Mimic } from '../svg.js';
import { FQ, TANKS, TANK_NAME, propsOf, verdictOf, fuelqAction, previewRating, mgoOf } from '../../models/fuelq.js';
import { fmt, hms } from '../../core/util.js';

const SHORT = { bunkP: 'bunker P', bunkS: 'bunker S', sett: 'settling', serv: 'service', new: 'the delivery' };
export function fuelq(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.fq;
  const go = (op, arg, label) => { const why = fuelqAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const RC = { 1: '#9bd64a', 2: '#9bd64a', 3: '#ffb347', 4: '#ff5c5c', 5: '#ff5c5c' };
  m.title('Fuel Quality: Stability and Compatibility, the Spot Test, Cold Flow, the Change-over', 'the stems in the tanks and what their blend does \u00b7 ASTM D4740 spot test on board (an hour) \u00b7 pour point and CFPP against the tank temperatures \u00b7 the change-over held to 2 \u00b0C/min at the fuel pumps \u00b7 where the sludge goes: purifier, filter, fuel pumps');
  // ---------------------------------------------------------------- the tanks
  m.box(20, 90, 1000, 250, 'THE TANKS \u00b7 THE DELIVERED STEM IN THEM \u00b7 THE BLEND\u2019S SEDIMENT \u00b7 THE WAX \u00b7 WHAT A SPOT WITH THE DELIVERY WOULD SHOW');
  ['TANK', 'VOLUME', 'TEMP', 'NEW STEM', 'POUR POINT', 'SEDIMENT', 'AL+SI', 'WAX', 'SPOT 90:10 \u00b7 50:50 \u00b7 10:90'].forEach((h, j) => m.text([40, 230, 310, 380, 460, 550, 640, 710, 790][j], 122, h, { cls: 'gnum' }));
  TANKS.forEach((k, j) => {
    const y = 148 + j * 26;
    m.text(40, y, TANK_NAME[k], { cls: 'note' });
    m.dyn(230, y, (s) => `${fmt(s.fo[k].vol, 0)} m\u00b3`, { cls: 'note' }); m.dyn(310, y, (s) => `${fmt(s.fo[k].t, 0)} \u00b0C`, { cls: 'note' });
    m.dyn(380, y, (s) => `${fmt((s.fo[k].b || 0) * 100, 0)} %`, { cls: 'note' }); m.dyn(460, y, (s) => `${fmt(propsOf(X(s), s.fo[k]).pp, 0)} \u00b0C`, { cls: 'note' });
    const sed = m.dyn(550, y, (s) => `${fmt(s.fo[k].sed || 0, 2)} %`, { cls: 'note' }); m.on((s) => sed.setAttribute('fill', (s.fo[k].sed || 0) > FQ.tspLimit ? '#ff5c5c' : '#c8d6e5'));
    const al = m.dyn(640, y, (s) => `${fmt(s.fo[k].cat, 0)}`, { cls: 'note' }); m.on((s) => al.setAttribute('fill', s.fo[k].cat > 60 ? '#ff5c5c' : '#c8d6e5'));
    const wx = m.dyn(710, y, (s) => `${fmt((s.fo[k].wax || 0) * 100, 0)} %`, { cls: 'note' }); m.on((s) => wx.setAttribute('fill', (s.fo[k].wax || 0) > 0.25 ? '#ffb347' : '#c8d6e5'));
    const sp = m.dyn(790, y, (s) => [90, 50, 10].map((r) => previewRating(s, k, r)).join('  \u00b7  '), { cls: 'mid' }); m.on((s) => sp.setAttribute('fill', RC[previewRating(s, k, 50)]));
  });
  m.dyn(40, 262, (s) => { const x = X(s); return `on board: aromaticity ${x.A.arom}, pour point ${x.A.pp} \u00b0C, Al+Si ${x.A.alsi} mg/kg, sediment ${x.A.tsp} % \u00b7 next delivery (instructor): aromaticity ${x.next.arom}, pour point ${x.next.pp} \u00b0C, Al+Si ${x.next.alsi} mg/kg, sediment ${x.next.tsp} %`; }, { cls: 'note' });
  m.dyn(40, 280, (s) => `sludge forms toward a blend\u2019s potential in about ${FQ.tForm / 3600} h in the heated tanks \u00b7 distillate: pour point ${mgoOf(s).pp} \u00b0C, CFPP ${mgoOf(s).cfpp} \u00b0C, MDO service tank ${fmt(s.fo.doServ.t, 0)} \u00b0C`, { cls: 'note' });
  m.dyn(40, 298, (s) => { const x = X(s); return `in the loop: ${fmt(x.loop.b * 100, 0)} % new stem, sediment ${fmt(x.loop.sed, 2)} % (filters clog and pumps stick above ${FQ.sedBase} %) \u00b7 auto filter ${fmt(s.fo.filt * 100, 0)} % clogged, \u0394p ${fmt(s.fo.dpFilt, 2)} bar \u00b7 sludge tank ${fmt(s.fo.sludge, 1)} m\u00b3`; }, { cls: 'note' });
  m.dyn(40, 316, (s) => { const x = X(s); return x.mixed ? `the delivered stem first reached the settling tank at ${hms(x.mixed.t)} with ${x.mixed.vol} m\u00b3 in it (${fmt(x.mixed.b * 100, 0)} % new): the smaller the heel, the less the blend` : 'the delivered stem has not reached the settling tank'; }, { cls: 'note' });
  // ---------------------------------------------------------------- the spot test and the delivery
  m.box(1040, 90, 540, 250, 'THE SPOT TEST (ASTM D4740, ABOUT AN HOUR) \u00b7 THE DELIVERY');
  const sel = { a: 'bunkS', b: 'new', ratio: 50, tank: 'bunkS', vol: 150, rate: FQ.bunkerRate };
  m.text(1060, 122, 'SAMPLE A', { cls: 'gnum' }); m.text(1060, 158, 'SAMPLE B', { cls: 'gnum' }); m.text(1060, 194, 'MIX A:B', { cls: 'gnum' });
  const keys = ['bunkP', 'bunkS', 'sett', 'serv', 'new'], lbl = { bunkP: 'BUNKER P', bunkS: 'BUNKER S', sett: 'SETTLING', serv: 'SERVICE', new: 'DELIVERY' };
  keys.forEach((k, j) => { m.button(1130 + j * 86, 110, 80, 22, lbl[k], () => { sel.a = k; }, { active: () => sel.a === k }); m.button(1130 + j * 86, 146, 80, 22, lbl[k], () => { sel.b = k; }, { active: () => sel.b === k }); });
  [90, 50, 10].forEach((r, j) => m.button(1130 + j * 86, 182, 80, 22, `${r}:${100 - r}`, () => { sel.ratio = r; }, { active: () => sel.ratio === r }));
  m.button(1388, 182, 110, 22, 'START TEST', () => go('spot', { a: sel.a, b: sel.b, ratio: sel.ratio }, `Spot test started: ${TANK_NAME[sel.a]} : ${TANK_NAME[sel.b]} ${sel.ratio}:${100 - sel.ratio}`), { color: 'green' });
  [1, 2, 3, 4, 5].forEach((r, j) => { const cx = 1080 + j * 48, cy = 226; m.el('circle', { cx, cy, r: 13, fill: '#d8c9a3' }); if (r >= 2) m.el('circle', { cx, cy, r: r === 2 ? 6 : r === 3 ? 6 : 7, fill: r === 5 ? '#3a2a14' : 'none', stroke: r === 2 ? '#b8a27a' : r === 3 ? '#8a6a3a' : '#4a3418', 'stroke-width': r === 4 ? 3 : 1.5 }); m.text(cx, cy + 24, `${r}`, { cls: 'gnum', anchor: 'middle' }); });
  m.text(1330, 222, '1\u20132 acceptable \u00b7 3 caution \u00b7 4\u20135 incompatible', { cls: 'gnum' }); m.text(1330, 238, 'in doubt between two, report the higher', { cls: 'gnum' });
  m.dyn(1060, 268, (s) => { const T = X(s).test, L = T.log[T.log.length - 1]; return T.on ? `running: ${SHORT[T.a]} : ${SHORT[T.b]} ${T.ratio}:${100 - T.ratio} - result in ${fmt(Math.max(0, FQ.tTest - (s.t - T.t0)) / 60, 0)} min` : L ? `last: ${SHORT[L.a]} : ${SHORT[L.b]} ${L.ratio}:${100 - L.ratio} \u2192 rating ${L.rating}, ${verdictOf(L.rating)}` : 'no spot test yet'; }, { cls: 'note' });
  m.text(1060, 298, 'DELIVERY INTO', { cls: 'gnum' }); m.button(1150, 286, 64, 22, 'P', () => { sel.tank = 'bunkP'; }, { active: () => sel.tank === 'bunkP' }); m.button(1218, 286, 64, 22, 'S', () => { sel.tank = 'bunkS'; }, { active: () => sel.tank === 'bunkS' });
  m.button(1290, 286, 44, 22, '\u2212 50', () => { sel.vol = Math.max(50, sel.vol - 50); }, {}); m.dyn(1366, 302, () => `${sel.vol} m\u00b3`, { cls: 'mid', anchor: 'middle' }); m.button(1400, 286, 44, 22, '+ 50', () => { sel.vol = Math.min(350, sel.vol + 50); }, {});
  m.button(1452, 286, 60, 22, 'START', () => go('bunker', { tank: sel.tank, vol: sel.vol, rate: sel.rate }, `Bunkering started: ${sel.vol} m³ into ${TANK_NAME[sel.tank]}`), { color: 'green' }); m.button(1516, 286, 56, 22, 'STOP', () => go('stop', null, 'Bunkering stopped'), {});
  m.dyn(1060, 326, (s) => { const bk = X(s).bunker; return bk.on ? `bunkering: ${fmt(bk.done, 0)} of ${fmt(bk.vol, 0)} m\u00b3 into ${SHORT[bk.tank]} at ${fmt(bk.rate, 0)} m\u00b3/h, ${fmt(FQ.bunkerT, 0)} \u00b0C` : `no delivery in progress \u00b7 received so far ${fmt(bk.total, 0)} m\u00b3`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the change-over
  m.box(20, 360, 1000, 200, 'THE CHANGE-OVER \u00b7 2 \u00b0C/MIN AT THE FUEL PUMPS \u00b7 30\u201370 % MCR');
  m.val(40, 400, { label: 'VALVE (MDO SHARE)', fn: (s) => s.fo.sel * 100, unit: '%', dec: 0, w: 150 }); m.val(200, 400, { label: 'AT THE ENGINE', fn: (s) => s.fo.eng.temp, unit: '\u00b0C', dec: 0, w: 120 }); m.val(330, 400, { label: 'VISCOSITY', fn: (s) => s.fo.eng.visc, unit: 'cSt', dec: 1, w: 110 });
  m.val(450, 400, { label: 'GRADIENT', fn: (s) => s.fo.dTdt, unit: '\u00b0C/min', dec: 2, w: 120, alarm: 'FQ-SHOCK' }); m.val(580, 400, { label: 'ME LOAD', fn: (s) => s.me.load, unit: '%', dec: 0, w: 90 }); m.val(680, 400, { label: 'SHOCK INDEX', fn: (s) => X(s).shock, unit: '\u00b0C\u00b7min', dec: 0, w: 100 }); m.val(790, 400, { label: 'PUMPS STUCK', fn: (s) => X(s).nStick, unit: '', dec: 0, w: 90 });
  const step = (d) => sim.set('fo.sel', Math.round(Math.min(1, Math.max(0, sim.s.fo.sel + d)) * 100) / 100, 'FO change-over valve position (MDO fraction)');
  m.text(40, 458, 'VALVE', { cls: 'gnum' }); m.button(90, 446, 60, 24, '\u2212 25 %', () => step(-0.25), {}); m.button(156, 446, 60, 24, '+ 25 %', () => step(0.25), {}); m.button(222, 446, 60, 24, 'HFO', () => sim.set('fo.sel', 0, 'FO change-over valve: HFO'), {}); m.button(288, 446, 60, 24, 'MDO', () => sim.set('fo.sel', 1, 'FO change-over valve: MDO'), {});
  m.button(370, 446, 110, 24, 'TRACE HEATING', () => sim.valve('stmTrace', sim.s.v.stmTrace ? 0 : 1, 'FO line trace heating'), { active: (s) => !!s.v.stmTrace }); m.button(486, 446, 110, 24, 'FUEL COOLER', () => sim.set('fo.sys.cool', sim.s.fo.sys.cool ? 0 : 1, 'FO cooler in the circulation line'), { active: (s) => !!s.fo.sys.cool });
  m.button(602, 446, 100, 24, 'DGs ON MDO', () => sim.set('fo.dgSel', 0, 'Generators on MDO'), { active: (s) => s.fo.dgSel === 0 });
  m.text(40, 492, '150 \u00b0C HFO to 40 \u00b0C MGO is 110 \u00b0C: at 2 \u00b0C/min at least 55 minutes - the valve in steps, heaters and tracing off in a controlled manner, the cooler as the loop cools, 30\u201370 % MCR', { cls: 'note' });
  m.dyn(40, 510, (s) => { const x = X(s); return `the worst gradient so far ${fmt(x.shockMax, 1)} \u00b0C/min \u00b7 fuel pumps: ${[1, 2, 3, 4, 5, 6].map((k) => `cyl ${k} ${fmt((s.f['fpw' + k] || 0) * 100, 0)} %`).join(', ')} (sticking by shock or sludge; the overhaul job)`; }, { cls: 'note' });
  m.text(40, 528, 'too fast HFO \u2192 MGO: the hot loop boils the distillate - gas in the venting box, the pumps lose suction, the engine stops; too fast MGO \u2192 HFO: cold heavy oil at the injectors', { cls: 'note' });
  m.dyn(40, 546, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 140)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(1040, 360, 540, 200, 'WHAT THE PUBLISHED SOURCE SAYS (paraphrased, cited) \u00b7 WHAT THE PHYSICS SAYS');
  ['Joint Industry Guidance on 0.50 %-sulphur fuel (2019, hosted by IMO), Section 1: wax',
    'from the cloud point; store 10 \u00b0C above the pour point; filters above the CFPP; stability',
    'as aged sediment, asphaltenes as sludge; Al+Si 60 mg/kg (ISO 8217:2017), purify at 98 \u00b0C;',
    'two stable fuels can make an unstable blend (paraffinic into aromatic); TSP 0.10 %; do not',
    'commingle, segregate, a heel is never empty; the spot test in an hour, ratings 1\u20135.',
    'Section 3: test 90:10, 50:50, 10:90; change over at 30\u201370 % MCR and 2 \u00b0C/min at the',
    'pumps; watch the filter and mixing-tank \u0394p for sludge; adjust the purifier. This plant: the',
    'stems\u2019 aromaticity, the blend\u2019s potential, the sludge over 2 h, the wax, the shock index.',
  ].forEach((t, j) => m.text(1060, 396 + j * 17, t, { cls: 'note' }));
  m.dyn(1060, 548, (s) => { const x = X(s); const worst = Math.max(...TANKS.map((k) => s.fo[k].sed || 0)); return `now: worst tank sediment ${fmt(worst, 2)} %, wax ${fmt(Math.max(...TANKS.map((k) => s.fo[k].wax || 0)) * 100, 0)} %, delivery ${x.bunker.on ? 'in progress' : 'none'}, spot tests ${x.test.log.length}`; }, { cls: 'note' });
  return m;
}
