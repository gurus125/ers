// Cargo tank atmosphere: the tanks and their state, the selected tank's inlet, outlet, purge opening, fans and ullage port,
// the three levels read with the three instruments, the flammability diagram with the dilution line, the inert gas main's
// recorder and the plant space's oxygen.
import { Mimic } from '../svg.js';
import { TA, tankAtmAction, sample, reading, purged, gasFree, lflOf, uflOf, dilutionSafe } from '../../models/tankatm.js';
import { CH } from '../../models/cargohyd.js';
import { fmt, hms } from '../../core/util.js';

export function tankatm(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.ta, T = (s) => s.ta.tanks[s.ta.sel], name = (s) => CH.tanks.find((t) => t.id === s.ta.sel).name;
  const go = (op, arg, label) => { const why = tankAtmAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  m.title('Cargo Tank Atmosphere: Inerting, Purging and Gas-freeing, the Flammability Diagram, the Instruments', 'FSS Code chapter 15 (MSC.367(93)) and MSC/Circ.387 paraphrased \u00b7 inert gas in at the top, out by the purge pipe (displacement) or the riser (dilution) \u00b7 purge to below 2 % by volume before the fans \u00b7 the tankscope for inerted tanks, the explosimeter only with oxygen');
  // ---------------------------------------------------------------- the tanks
  m.box(20, 90, 700, 250, 'THE CARGO TANKS \u00b7 LEVEL \u00b7 OXYGEN AND HYDROCARBON AT THE TOP / BOTTOM \u00b7 FLOW \u00b7 STATE');
  ['TANK', 'LEVEL', 'O2 top/bot %', 'HC top/bot % vol', 'IG VALVE', 'OUTLET', 'FLOW m\u00b3/h', 'FANS', 'STATE'].forEach((h, j) => m.text([40, 150, 200, 300, 420, 480, 540, 600, 640][j], 122, h, { cls: 'gnum' }));
  CH.tanks.forEach((t, j) => {
    const y = 146 + j * 24;
    m.button(36, y - 14, 104, 20, t.name, () => go('select', t.id), { active: (s) => s.ta.sel === t.id });
    m.dyn(150, y, (s) => `${fmt((s.chy.v[t.id] / t.cap) * 100, 0)} %`, { cls: 'note' });
    m.dyn(200, y, (s) => `${fmt(sample(s, t.id, 0).o2, 1)} / ${fmt(sample(s, t.id, 2).o2, 1)}`, { cls: 'note' });
    m.dyn(300, y, (s) => `${fmt(sample(s, t.id, 0).hc, 2)} / ${fmt(sample(s, t.id, 2).hc, 2)}`, { cls: 'note' });
    m.dyn(420, y, (s) => (X(s).tanks[t.id].igv ? 'open' : 'shut'), { cls: 'note' }); m.dyn(480, y, (s) => X(s).tanks[t.id].out, { cls: 'note' }); m.dyn(540, y, (s) => `${X(s).tanks[t.id].q}`, { cls: 'note' }); m.dyn(600, y, (s) => `${X(s).tanks[t.id].fans}`, { cls: 'note' });
    const st = m.dyn(640, y, (s) => X(s).tanks[t.id].stage, { cls: 'note' }); m.on((s) => st.setAttribute('fill', X(s).tanks[t.id].stage === 'FLAMMABLE' ? '#ff5c5c' : X(s).tanks[t.id].stage === 'gas-free' ? '#9bd64a' : '#c8d6e5'));
  });
  m.dyn(40, 300, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 110)}` : 'no event'), { cls: 'note' });
  m.dyn(40, 318, (s) => `inert gas main ${fmt(s.igg.pDeck, 1)} kPa, oxygen ${fmt(s.igg.o2Ind, 1)} % \u00b7 generator ${s.igg.state}${s.igg.toDeck ? ', delivering to the deck' : ''} \u00b7 purge flow ${fmt(X(s).qVent, 0)} m\u00b3/h \u00b7 plant space oxygen ${fmt(X(s).roomO2, 1)} %`, { cls: 'note' });
  // ---------------------------------------------------------------- the selected tank
  m.box(20, 360, 700, 380, 'THE SELECTED TANK \u00b7 INLET AND OUTLET \u00b7 FANS \u00b7 THE INSTRUMENTS AT THREE LEVELS \u00b7 THE READINGS LOG');
  m.text(40, 392, 'TANK', { cls: 'gnum' }); m.dyn(80, 392, (s) => name(s), { cls: 'mid' });
  m.dyn(200, 392, (s) => { const x = T(s); return `${x.stage} \u00b7 ${x.va < 1 ? `new gas fills ${fmt(x.va * 100, 0)} % of the tank from the top` : 'one atmosphere'} \u00b7 vapour source ${fmt(x.src, 1)} m\u00b3/h`; }, { cls: 'note' });
  m.text(40, 424, 'IG VALVE', { cls: 'gnum' }); m.button(110, 412, 60, 22, 'OPEN', () => go('igv', 1, 'Tank inert gas valve opened'), { active: (s) => !!T(s).igv, color: 'green' }); m.button(176, 412, 60, 22, 'SHUT', () => go('igv', 0, 'Tank inert gas valve shut'), { active: (s) => !T(s).igv });
  m.text(260, 424, 'OUTLET', { cls: 'gnum' }); m.button(320, 412, 70, 22, 'CLOSED', () => go('out', 'closed', 'Tank outlet closed'), { active: (s) => T(s).out === 'closed' }); m.button(396, 412, 100, 22, 'PURGE PIPE', () => go('out', 'purge', 'Tank outlet: purge pipe (displacement)'), { active: (s) => T(s).out === 'purge' }); m.button(502, 412, 70, 22, 'RISER', () => go('out', 'riser', 'Tank outlet: riser (dilution)'), { active: (s) => T(s).out === 'riser' });
  m.text(40, 456, 'PURGE OPENING', { cls: 'gnum' }); [0.25, 0.5, 0.75, 1].forEach((v, j) => m.button(150 + j * 56, 444, 50, 22, `${v * 100} %`, () => go('purge', v, `Purge opening ${v * 100} %`), { active: (s) => Math.abs(T(s).purge - v) < 0.01 }));
  m.text(400, 456, 'FANS', { cls: 'gnum' }); [0, 1, 2].forEach((n) => m.button(440 + n * 46, 444, 40, 22, `${n}`, () => go('fans', n, `${n} gas-freeing fan(s) on the tank`), { active: (s) => T(s).fans === n, color: n ? 'green' : undefined }));
  m.text(590, 456, 'ULLAGE PORT', { cls: 'gnum' }); m.button(590, 462, 50, 20, 'OPEN', () => go('port', 1, 'Ullage port opened'), { active: (s) => !!T(s).port }); m.button(646, 462, 50, 20, 'SHUT', () => go('port', 0, 'Ullage port shut'), { active: (s) => !T(s).port });
  m.text(40, 492, 'INSTRUMENT', { cls: 'gnum' }); const inst = { v: 'scope' };
  m.button(130, 480, 90, 22, 'O2 METER', () => { inst.v = 'o2'; }, { active: () => inst.v === 'o2' }); m.button(226, 480, 100, 22, 'TANKSCOPE', () => { inst.v = 'scope'; }, { active: () => inst.v === 'scope' }); m.button(332, 480, 110, 22, 'EXPLOSIMETER', () => { inst.v = 'explo'; }, { active: () => inst.v === 'explo' });
  m.text(40, 524, 'READ AT', { cls: 'gnum' }); TA.levels.forEach((l, k) => m.button(130 + k * 96, 512, 90, 22, l.toUpperCase(), () => go('read', { inst: inst.v, level: k }, `${name(sim.s)}: ${inst.v === 'o2' ? 'oxygen meter' : inst.v === 'scope' ? 'tankscope' : 'explosimeter'} read at the ${l}`), {}));
  m.button(430, 512, 90, 22, 'CLEAR LOG', () => go('clearlog', null, null), {});
  m.dyn(40, 556, (s) => { const r = [0, 1, 2].map((k) => `${TA.levels[k]} ${reading(s, s.ta.sel, k, inst.v)}${inst.v === 'o2' ? ' %' : inst.v === 'scope' ? ' % vol' : ' % LFL'}`); return `${inst.v === 'o2' ? 'oxygen meter' : inst.v === 'scope' ? 'tankscope' : 'explosimeter'} now: ${r.join(' \u00b7 ')}`; }, { cls: 'note' });
  for (let r = 0; r < 8; r++) { const y = 578 + r * 16; m.dyn(40, y, (s) => { const L = T(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no reading logged' : ''; const e = L[k]; return `${clock(e.clock)}  ${e.inst === 'o2' ? 'oxygen meter' : e.inst === 'scope' ? 'tankscope' : 'explosimeter'} ${e.level}: ${e.v}${e.inst === 'o2' ? ' %' : e.inst === 'scope' ? ' % by volume' : ' % LFL'}`; }, { cls: 'note' }); }
  m.para(40, 713, (s) => { const x = T(s); return `purged to ${TA.purgeTo} % at all levels: ${purged(s, s.ta.sel) ? 'YES' : 'no'} \u00b7 gas-free for entry (${TA.entry.o2} % O2, < ${TA.entry.lfl} % LFL): ${gasFree(s, s.ta.sel) ? 'YES' : 'no'} \u00b7 explosimeter readings taken without oxygen: ${X(s).badExplo} \u00b7 fans started before the purge: ${x.fanEarly}`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the flammability diagram
  m.box(740, 90, 840, 420, 'THE FLAMMABILITY DIAGRAM \u00b7 OXYGEN AGAINST HYDROCARBON \u00b7 THE ENVELOPE \u00b7 THE THREE LEVELS \u00b7 THE DILUTION LINE TO AIR');
  const x0 = 800, y0 = 470, w = 720, h = 330, Xo = (o2) => x0 + (o2 / 22) * w, Yh = (hc) => y0 - (Math.min(hc, 22) / 22) * h;
  m.el('rect', { x: x0, y: y0 - h, width: w, height: h, fill: '#0b1620', stroke: '#2a3a4a' });
  for (let o = 0; o <= 22; o += 2) { m.el('line', { x1: Xo(o), y1: y0, x2: Xo(o), y2: y0 - h, stroke: '#1d2b38' }); m.text(Xo(o) - 6, y0 + 14, `${o}`, { cls: 'note' }); }
  for (let hc = 0; hc <= 22; hc += 2) { m.el('line', { x1: x0, y1: Yh(hc), x2: x0 + w, y2: Yh(hc), stroke: '#1d2b38' }); m.text(x0 - 22, Yh(hc) + 4, `${hc}`, { cls: 'note' }); }
  m.text(x0 + w / 2 - 60, y0 + 30, 'OXYGEN % by volume', { cls: 'gnum' }); m.text(x0 - 34, y0 - h - 8, 'HYDROCARBON % by volume', { cls: 'gnum' });
  { let d = ''; for (let o = TA.o2Lim; o <= TA.air.o2 + 1e-6; o += 0.25) d += (d ? 'L' : 'M') + Xo(o).toFixed(1) + ' ' + Yh(lflOf(o)).toFixed(1); for (let o = TA.air.o2; o >= TA.o2Lim - 1e-6; o -= 0.25) d += 'L' + Xo(o).toFixed(1) + ' ' + Yh(uflOf(o)).toFixed(1); m.el('path', { d: d + 'Z', fill: 'rgba(255,92,92,0.25)', stroke: '#ff5c5c', 'stroke-width': 1.5 }); }
  m.text(Xo(16), Yh(5), 'FLAMMABLE', { cls: 'mid' }); m.text(Xo(0.4), Yh(17.5), 'too little oxygen', { cls: 'note' }); m.text(Xo(14), Yh(16), 'too rich', { cls: 'note' }); m.text(Xo(15.5), Yh(0.6), 'too lean', { cls: 'note' });
  m.el('line', { x1: Xo(8), y1: y0, x2: Xo(8), y2: y0 - h, stroke: '#ffb347', 'stroke-dasharray': '4 4' }); m.text(Xo(8) + 4, y0 - h + 16, '8 % oxygen: the inerted limit (2.2.1.2.1)', { cls: 'note' });
  m.el('line', { x1: x0, y1: Yh(TA.purgeTo), x2: Xo(8), y2: Yh(TA.purgeTo), stroke: '#9bd64a', 'stroke-dasharray': '4 4' }); m.text(x0 + 6, Yh(TA.purgeTo) - 6, '2 % hydrocarbon: purged (practice)', { cls: 'note' });
  const dil = m.el('line', { x1: 0, y1: 0, x2: 0, y2: 0, stroke: '#35b8ff', 'stroke-dasharray': '6 3' });
  const dots = [0, 1, 2].map((k) => m.el('circle', { cx: 0, cy: 0, r: 6, fill: ['#ffffff', '#c8d6e5', '#8fa3b8'][k], stroke: '#000' }));
  const lab = m.dyn(Xo(1), y0 - h + 36, () => '', { cls: 'note' });
  m.on((s) => { const id = s.ta.sel; [0, 1, 2].forEach((k) => { const r = sample(s, id, k); dots[k].setAttribute('cx', Xo(clamp22(r.o2))); dots[k].setAttribute('cy', Yh(r.hc)); }); const b = sample(s, id, 2); dil.setAttribute('x1', Xo(clamp22(b.o2))); dil.setAttribute('y1', Yh(b.hc)); dil.setAttribute('x2', Xo(TA.air.o2)); dil.setAttribute('y2', Yh(0)); lab.textContent = `${name(s)}: top \u25cf middle \u25cf bottom \u25cf; the dilution line from the bottom reading to air ${dilutionSafe(b.o2, b.hc) ? 'passes under the envelope' : 'CROSSES THE FLAMMABLE RANGE'}`; });
  // ---------------------------------------------------------------- the recorder and the notes
  m.box(740, 530, 840, 210, 'THE RECORDER (2.2.4.2) \u00b7 WHAT THE PUBLISHED SOURCE SAYS');
  m.dyn(760, 556, (s) => { const R = X(s).rec; if (!R.length) return 'no record (the recorder runs while gas is supplied to the deck)'; const last = R.slice(-4).map((e) => `${hms(e.t)} ${e.o2} % ${e.p} kPa`); return `main oxygen and pressure every 5 min: ${last.join(' \u00b7 ')}`; }, { cls: 'note' });
  ['FSS Code chapter 15 (MSC.367(93), paraphrased): 2.2.1.2 the system inerts empty tanks and keeps any part at not more than 8 % oxygen at a positive',
    'pressure (.1), keeps air out except for gas-freeing (.2), purges empty tanks so that the gas-freeing that follows never creates a flammable atmosphere (.3),',
    'delivers 125 % of the maximum discharge rate (.4) at not more than 5 % oxygen (.5); 2.2.2.4 gas above 5 % oxygen vented automatically; 2.2.2.5 blowers used',
    'for gas-freeing have blanking arrangements on their air inlets; 2.2.4.2 the main\u2019s pressure and the oxygen indicated and recorded while supplying;',
    '2.2.4.5.1 alarms at oxygen above 5 %, pressure below 100 mm water gauge, high pressure; 2.2.4.5.3 the cargo pumps stopped at a lower pressure;',
    '2.2.4.5.4 two oxygen sensors in the plant space alarming below 19 %. MSC/Circ.387 5.5: tanks opened for gauging or sampling only before or after a',
    'transfer, a minimum of small openings for as short a time as necessary, re-pressurised at once; oxygen and pressure recorded during the transfer.',
    'The 2 % purge criterion, the explosimeter\u2019s limits and the envelope\u2019s shape: industry practice and the simulator\u2019s own.',
  ].forEach((t, j) => m.text(760, 580 + j * 16, t, { cls: 'note' }));
  m.dyn(760, 718, (s) => `now: ${CH.tanks.filter((t) => X(s).tanks[t.id].stage === 'inerted' || X(s).tanks[t.id].stage === 'purged' || X(s).tanks[t.id].stage === 'purging').length} tanks inerted \u00b7 ${CH.tanks.filter((t) => X(s).tanks[t.id].stage === 'gas-free').length} gas-free \u00b7 ${CH.tanks.filter((t) => X(s).tanks[t.id].flam).length} FLAMMABLE \u00b7 main ${fmt(s.igg.pDeck, 1)} kPa \u00b7 recorder ${s.f.ta_rec > 0 ? 'FAILED' : 'running'} \u00b7 plant space oxygen ${fmt(X(s).roomO2, 1)} %`, { cls: 'note' });
  return m;
}
const clamp22 = (v) => Math.max(0, Math.min(22, v));
