// Crude oil washing: the tanks and their residue, the machines and the programme, the washing pump and the stripping,
// the inert gas condition at the two sample points, the checks before washing, the dips and the record.
import { Mimic } from '../svg.js';
import { CW, cowAction, heaterIsolated, sourceOk, residueShare } from '../../models/cow.js';
import { CH } from '../../models/cargohyd.js';
import { fmt, hms } from '../../core/util.js';

export function cow(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.cw;
  const go = (op, arg, label) => { const why = cowAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  const sel = { tank: '2p' };
  m.title('Crude Oil Washing: the Machines and the Programme, the Stripping, the Inert Gas Condition, the Checks and the Record', '33 CFR 157 subpart D and IMO A.897(21) paraphrased \u00b7 the crude being discharged as the washing medium \u00b7 top and bottom wash at 10 bar \u00b7 the stripping at 1.25 times the bottom rate \u00b7 oxygen not more than 8 % at a metre below deck and at the centre, a positive pressure \u00b7 the dips and the operations manual record');
  // ---------------------------------------------------------------- the tanks
  m.box(20, 90, 760, 330, 'THE CARGO TANKS \u00b7 LEVEL \u00b7 RESIDUE LEFT \u00b7 TOP / BOTTOM WASHED \u00b7 POOL ON THE BOTTOM \u00b7 DIPS');
  ['TANK', 'DISCH.', 'LEVEL', 'RESIDUE', 'TOP', 'BOTTOM', 'POOL', 'DIPS F/C/A cm', 'STATE'].forEach((h, j) => m.text([40, 150, 196, 252, 366, 420, 480, 540, 650][j], 122, h, { cls: 'gnum' }));
  CH.tanks.forEach((t, j) => {
    const y = 146 + j * 24;
    m.button(36, y - 14, 104, 20, t.name, () => { sel.tank = t.id; }, { active: () => sel.tank === t.id });
    m.button(146, y - 14, 44, 20, 'ON', () => { const c = sim.s.chy; if (!c.sel) c.sel = {}; sim.set(`chy.sel.${t.id}`, c.sel[t.id] ? 0 : 1, `${t.name} ${c.sel[t.id] ? 'off' : 'on'} the discharge`); }, { active: (s) => !!(s.chy.sel && s.chy.sel[t.id]) });
    m.dyn(196, y, (s) => `${fmt((s.chy.v[t.id] / t.cap) * 100, 0)} %`, { cls: 'note' });
    const r = m.dyn(252, y, (s) => `${fmt(X(s).tanks[t.id].rob, 1)} m\u00b3 (${fmt(residueShare(s, t.id) * 100, 0)} %)`, { cls: 'note' }); m.on((s) => r.setAttribute('fill', residueShare(s, t.id) < 0.12 ? '#9bd64a' : '#c8d6e5'));
    m.dyn(366, y, (s) => `${fmt(X(s).tanks[t.id].top * 100, 0)} %`, { cls: 'note' }); m.dyn(420, y, (s) => `${fmt(X(s).tanks[t.id].bottom * 100, 0)} %`, { cls: 'note' });
    const p = m.dyn(480, y, (s) => `${fmt(X(s).tanks[t.id].pool, 0)} m\u00b3`, { cls: 'note' }); m.on((s) => p.setAttribute('fill', X(s).tanks[t.id].pool > CW.pool.layer ? '#ff5c5c' : '#c8d6e5'));
    m.dyn(540, y, (s) => { const d = X(s).tanks[t.id].dips; return d ? `${d.fwd} / ${d.mid} / ${d.aft}` : '-'; }, { cls: 'note' });
    m.dyn(650, y, (s) => { const k = X(s).tanks[t.id]; return k.washing ? `WASHING ${k.stage} \u00d7${k.n}` : k.rinsing ? 'rinsing' : k.rotOk ? 'rotation checked' : 'rotation unchecked'; }, { cls: 'note' });
  });
  m.text(40, 300, 'SELECTED TANK', { cls: 'gnum' }); m.dyn(140, 300, (s) => CH.tanks.find((t) => t.id === sel.tank).name, { cls: 'mid' });
  m.button(40, 310, 120, 24, 'ROTATION CHECK', () => go('rotcheck', sel.tank, `Washing machines\u2019 rotation checked: ${sel.tank}`), {}); m.button(166, 310, 90, 24, 'TOP WASH', () => go('stage', { id: sel.tank, stage: 'top' }, `${sel.tank}: top wash programme`), { active: (s) => X(s).tanks[sel.tank].stage === 'top' }); m.button(262, 310, 110, 24, 'BOTTOM WASH', () => go('stage', { id: sel.tank, stage: 'bottom' }, `${sel.tank}: bottom wash programme`), { active: (s) => X(s).tanks[sel.tank].stage === 'bottom' });
  m.button(378, 310, 80, 24, '1 MACH.', () => go('machines', { id: sel.tank, n: 1 }, `${sel.tank}: one machine`), { active: (s) => X(s).tanks[sel.tank].n === 1 }); m.button(464, 310, 80, 24, '2 MACH.', () => go('machines', { id: sel.tank, n: 2 }, `${sel.tank}: two machines`), { active: (s) => X(s).tanks[sel.tank].n === 2 });
  m.button(550, 310, 100, 24, 'START WASH', () => go('start', sel.tank, `Crude oil washing started: ${sel.tank}`), { color: 'green' }); m.button(656, 310, 100, 24, 'STOP WASH', () => go('stop', null, 'Crude oil washing stopped'), {});
  m.button(40, 342, 100, 24, 'HAND DIPS', () => go('dip', sel.tank, `${sel.tank} hand-dipped fore, centre and aft`), {}); m.button(146, 342, 110, 24, 'WATER RINSE', () => go('rinse', sel.tank, `${sel.tank}: water rinse of 60 m³`), {}); m.button(262, 342, 110, 24, 'MANUAL RECORD', () => go('log', null, 'COW operations manual record made'), {});
  m.para(40, 380, (s) => { const k = X(s).tanks[sel.tank]; return `${sel.tank}: cycles run ${fmt(k.cycles, 1)}, washes ${k.washes}, rinse ${fmt(k.rinse, 0)} m\u00b3 \u00b7 a stage needs ${CW.stage.top.cycles} (top) / ${CW.stage.bottom.cycles} (bottom) cycles of ${CW.cycle / 60} min at ${CW.p0} bar \u00b7 the shadow areas (10 % of the bottom, 15 % of the sides) keep ${CW.floor * 100} % of the residue`; }, { cls: 'note' });
  m.dyn(40, 409, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 115)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- the supply, the stripping, the inert gas
  m.box(800, 90, 780, 330, 'THE WASHING PUMP \u00b7 THE SOURCE \u00b7 THE STRIPPING \u00b7 THE INERT GAS CONDITION (157.164)');
  m.val(820, 122, { label: 'SUPPLY', fn: (s) => X(s).pump.p, unit: 'bar', dec: 1, w: 100, alarm: 'CW-SUPPLY' }); m.val(930, 122, { label: 'SET POINT', fn: (s) => X(s).pump.pSet, unit: 'bar', dec: 0, w: 90 }); m.val(1030, 122, { label: 'TO MACHINES', fn: (s) => X(s).pump.q, unit: 'm\u00b3/h', dec: 0, w: 110 }); m.val(1150, 122, { label: 'STRIPPING', fn: (s) => X(s).strip.q, unit: 'm\u00b3/h', dec: 0, w: 100, alarm: 'CW-POOL' }); m.val(1260, 122, { label: 'HYDRAULIC MAIN', fn: (s) => s.chy.p, unit: 'bar', dec: 0, w: 110 });
  m.text(820, 176, 'PUMP', { cls: 'gnum' }); m.button(860, 164, 70, 22, 'ON', () => go('pump', { on: 1 }, 'Washing pump started'), { active: (s) => !!X(s).pump.on, color: 'green' }); m.button(936, 164, 70, 22, 'OFF', () => go('pump', { on: 0 }, 'Washing pump stopped'), {}); m.button(1012, 164, 50, 22, '\u2212 1', () => go('pump', { on: X(sim.s).pump.on, pSet: X(sim.s).pump.pSet - 1 }, 'Washing pressure lowered'), {}); m.button(1068, 164, 50, 22, '+ 1', () => go('pump', { on: X(sim.s).pump.on, pSet: X(sim.s).pump.pSet + 1 }, 'Washing pressure raised'), {});
  m.text(1140, 176, 'STRIPPING', { cls: 'gnum' }); m.button(1210, 164, 70, 22, 'ON', () => go('strip', 1, 'Stripping started'), { active: (s) => !!X(s).strip.on, color: 'green' }); m.button(1286, 164, 70, 22, 'OFF', () => go('strip', 0, 'Stripping stopped'), {});
  m.text(820, 208, 'SOURCE', { cls: 'gnum' }); [...CH.tanks.map((t) => [t.id, t.name.replace('COT ', '')]), ['slop', 'SLOP']].forEach(([k, l], j) => m.button(880 + j * 72, 196, 66, 22, l, () => go('source', k, `Washing source: ${k}`), { active: (s) => X(s).source === k }));
  const srcLamp = m.lamp(830, 236, { label: 'source lowered a metre / slop tank holding only crude', fn: (s) => sourceOk(s) }); void srcLamp;
  m.lamp(1130, 236, { label: 'steam heater isolated', fn: (s) => heaterIsolated(s) }); m.lamp(1330, 236, { label: 'hydrant valves blanked', fn: (s) => !!X(s).blanks });
  m.button(1330, 246, 150, 22, 'BLANKS FITTED', () => go('blanks', X(sim.s).blanks ? 0 : 1, 'Hydrant blanks toggled'), { active: (s) => !!X(s).blanks });
  m.val(820, 276, { label: 'O2 1 m BELOW DECK', fn: (s) => X(s).o2Ind, unit: '%', dec: 1, w: 130, alarm: 'CW-O2' }); m.val(960, 276, { label: 'O2 CENTRE', fn: (s) => X(s).o2Centre, unit: '%', dec: 1, w: 100 }); m.val(1070, 276, { label: 'IG PRESSURE', fn: (s) => X(s).pIg, unit: 'kPa', dec: 1, w: 100, alarm: 'CW-PRESS' }); m.val(1180, 276, { label: 'IGG', fn: (s) => (s.igg.state === 'run' ? 1 : 0), unit: '', dec: 0, w: 60 }); m.val(1250, 276, { label: 'STOPS BY INTERLOCK', fn: (s) => X(s).stops, unit: '', dec: 0, w: 130 }); m.val(1390, 276, { label: 'OUT OF CONDITION', fn: (s) => X(s).violation / 60, unit: 'min', dec: 0, w: 120 });
  m.lamp(830, 326, { label: 'inert gas condition met (analyser): O2 \u2264 8 % and a positive pressure', fn: (s) => !!X(s).igIndOk }); m.button(1250, 316, 110, 22, 'O2 CHECK', () => go('o2check', null, 'Oxygen checked with the portable instrument'), {}); m.lamp(1380, 326, { label: 'analyser suspect', fn: (s) => !!(s.al.st['CW-ANALYSER'] && s.al.st['CW-ANALYSER'].a), color: '#ff5c5c' });
  m.dyn(820, 358, (s) => `the crude lands on the bottom and is stripped to the slop tank (${s.od ? fmt(s.od.tank.vO, 0) : '-'} m\u00b3 of oil, sediment ${fmt(X(s).slopSed, 1)} m\u00b3) \u00b7 stripping at ${CW.strip.ratio} \u00d7 the bottom rate`, { cls: 'note' });
  m.text(820, 376, 'before a tank: discharged below 5 %, the source a metre down (or the slop tank with only crude), the heater isolated, the rotation checked,', { cls: 'note' });
  m.text(820, 394, 'the blanks fitted, oxygen \u2264 8 % at both points with a positive pressure; the interlock stops the machines a minute after the condition is lost', { cls: 'note' });
  // ---------------------------------------------------------------- the record and the notes
  m.box(20, 440, 1560, 300, 'THE OPERATIONS MANUAL RECORD (157.150(b), 157.138(a)(9), A.897(21) 4.2.10) \u00b7 WHAT THE PUBLISHED SOURCE SAYS');
  for (let r = 0; r < 6; r++) { const y = 466 + r * 17; m.dyn(40, y, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no record yet' : ''; return `${clock(L[k].clock)} ${L[k].text.slice(0, 230)}`; }, { cls: 'note' }); }
  ['33 CFR 157 (paraphrased): 157.124(e) the machines wash all areas by impingement, deflection or splashing, with 90 % of the bottom and 85 % of the sides reached directly; 157.126 the pumps give pressure and flow for all machines at once, two or more pumps;',
    '157.128(a)(1) the stripping at 1.25 times the bottom machines\u2019 rate, (b) the oil level by hand dips aft and at three other places; 157.155(a) the source lowered a metre, the slop tank a source only with crude alone, the heater isolated, the rotation verified,',
    'each machine inspected after every sixth washing; 157.164(a) before washing oxygen 8 % or less a metre below deck and at the centre of the ullage space, during washing 8 % or less with a positive pressure, (b) washing stops until the condition is met again;',
    '157.150(b) the record: pressure and flow to the machines, revolutions and cycle, stripping pressure and flow, machines operating at once, the rinse volume, the trim; 157.138(a)(9) the oxygen during washing. A.897(21) 4.2.10: the dips forward, centre and aft',
    'recorded, the ratio of oil on the departure ballast to the tanks\u2019 volume not more than 0.00085. The machines\u2019 throughput and cycle, the residue, the pool on the bottom and the sample stratification are the simulator\u2019s own.',
  ].forEach((t, j) => m.text(40, 584 + j * 17, t, { cls: 'note' }));
  m.dyn(40, 690, (s) => { const x = X(s); const done = CH.tanks.filter((t) => residueShare(s, t.id) < 0.12).length; return `now: ${done} of ${CH.tanks.length} tanks essentially free of residue \u00b7 ${x.tankNow && x.tanks[x.tankNow].washing ? `washing ${x.tankNow} (${x.tanks[x.tankNow].stage})` : 'no tank being washed'} \u00b7 supply ${x.pump.p} bar, ${x.pump.q} m\u00b3/h \u00b7 oxygen ${fmt(x.o2Ind, 1)} %, ${fmt(x.pIg, 1)} kPa`; }, { cls: 'note' });
  return m;
}
