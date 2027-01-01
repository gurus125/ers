// Condition monitoring by vibration: the round over the pumps, fans and motors with the handheld meter, the
// zones, the trend, the spectrum of the machine measured and what it names, the repairs.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { VM, FAULTS, zoneOf, lifeOf, machinesOn } from '../../models/vibration.js';
import { MOTORS } from '../../core/plant.js';
import { fmt, hms } from '../../core/util.js';

export function vibration(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, list = machinesOn(sim.s);
  const X = (s) => s.vm;
  const go = operate(ui, 'vibration');
  const ZC = { A: '#9bd64a', B: '#35b8ff', C: '#ffb347', D: '#ff5c5c' };
  m.title('Condition Monitoring: the Vibration Round, the Zones, the Spectrum, the Trend', 'the handheld meter on the bearing housings \u00b7 the overall velocity against the evaluation zones of ISO 20816-3 \u00b7 1x unbalance, 2x misalignment, harmonics looseness, the bearing at its own frequency \u00b7 the trend over the running hours \u00b7 the repair before the failure');
  // ---------------------------------------------------------------- the machines
  m.box(20, 90, 900, 440, 'THE MONITORED MACHINES \u00b7 THE LAST READING \u00b7 THE ZONE \u00b7 THE TREND');
  m.text(40, 122, 'MACHINE', { cls: 'gnum' }); m.text(300, 122, 'RPM', { cls: 'gnum' }); m.text(350, 122, 'RUNNING', { cls: 'gnum' }); m.text(430, 122, 'LAST', { cls: 'gnum' }); m.text(510, 122, 'ZONE', { cls: 'gnum' }); m.text(560, 122, 'TREND (last readings, mm/s)', { cls: 'gnum' }); m.text(790, 122, 'MEASURE', { cls: 'gnum' });
  const pitch = list.length > 12 ? 27.5 : 30;                                   // the line below the table stays free
  list.forEach((id, j) => {
    const y = 140 + j * pitch;
    m.dyn(40, y + 12, (s) => `${MOTORS[id].name.slice(0, 34)}${X(s).m[id].failed ? ' - FAILED' : ''}`, { cls: 'note' });
    m.text(300, y + 12, `${VM.list[id]}`, { cls: 'note' });
    m.lamp(360, y + 6, { label: '', fn: (s) => !!s.m[id].on });
    m.dyn(430, y + 12, (s) => (X(s).m[id].last >= 0 ? `${fmt(X(s).m[id].v, 1)} mm/s` : '-'), { cls: 'note' });
    const zt = m.dyn(510, y + 12, (s) => (X(s).m[id].last >= 0 ? zoneOf(X(s).m[id].v) : '-'), { cls: 'mid' });
    m.on((s) => { const z = X(s).m[id].last >= 0 ? zoneOf(X(s).m[id].v) : null; if (zt && zt.setAttribute) zt.setAttribute('fill', z ? ZC[z] : '#9fb3c8'); });
    const bars = Array.from({ length: 12 }, (_, k) => m.el('rect', { x: 560 + k * 17, y: y + 14, width: 12, height: 0, fill: '#35b8ff' }));
    m.on((s) => { const h = X(s).m[id].hist; bars.forEach((b, k) => { const r = h[k]; const hh = r ? Math.min(24, (r.v / 5) * 24) : 0; b.setAttribute('height', hh); b.setAttribute('y', y + 14 - hh); b.setAttribute('fill', r ? ZC[r.z] : '#2a3a4a'); }); });
    m.button(790, y - 2, 50, 22, 'DE', () => go('measure', { id, point: 'de' }, `Vibration measured: ${MOTORS[id].name}, drive end`), {});
    m.button(846, y - 2, 60, 22, 'NDE', () => go('measure', { id, point: 'nde' }, `Vibration measured: ${MOTORS[id].name}, non-drive end`), {});
  });
  m.dyn(40, 516, (s) => { const x = X(s); return `zones A < ${VM.zones[0]}, B < ${VM.zones[1]}, C < ${VM.zones[2]}, D above (as commonly quoted) \u00b7 round: ${x.measured} of ${list.length} measured, the last ${fmt(Math.max(0, x.hours - x.roundH), 0)} h ago (every ${VM.round} h) \u00b7 trend at \u00d7${x.scale}`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the spectrum
  m.box(940, 90, 640, 440, 'THE SPECTRUM OF THE MACHINE MEASURED \u00b7 WHAT IT NAMES');
  const px = 980, py = 150, pw = 560, ph = 220;
  const ORD = [['1x', '1x'], ['2x', '2x'], ['3x', '3x'], ['bpfo', 'bearing (3.5x)'], ['bpfo2', '2 x bearing'], ['vane', 'vane pass (5x)'], ['hf', 'high freq.']];
  m.el('line', { x1: px, y1: py + ph, x2: px + pw, y2: py + ph, stroke: '#9fb3c8' });
  for (const v of [1, 2, 4, 6]) { m.el('line', { x1: px, y1: py + ph - (v / 8) * ph, x2: px + pw, y2: py + ph - (v / 8) * ph, stroke: '#2a3a4a' }); m.text(px - 6, py + ph - (v / 8) * ph + 4, `${v}`, { cls: 'gnum', anchor: 'end' }); }
  const sb = ORD.map(([k, lbl], j) => { const x = px + 20 + j * 78; m.text(x + 24, py + ph + 16, lbl, { cls: 'gnum', anchor: 'middle' }); return m.el('rect', { x, y: py + ph, width: 48, height: 0, fill: '#35b8ff' }); });
  m.dyn(960, 124, (s) => { const sp = X(s).spectrum; return sp ? `${MOTORS[sp.id].name}, ${sp.point === 'de' ? 'drive end' : sp.point === 'nde' ? 'non-drive end' : 'motor'}: overall ${fmt(sp.overall, 2)} mm/s rms - zone ${zoneOf(sp.overall)} \u00b7 at ${hms(X(s).m[sp.id].last)}` : 'no measurement yet - press DE or NDE on a running machine'; }, { cls: 'note' });
  m.text(px - 6, py - 8, 'mm/s at the order', { cls: 'gnum' });
  m.on((s) => { const sp = X(s).spectrum; ORD.forEach(([k], j) => { const v = sp ? sp.orders[k] : 0; const hh = Math.min(ph, (v / 8) * ph); sb[j].setAttribute('height', hh); sb[j].setAttribute('y', py + ph - hh); sb[j].setAttribute('fill', k === 'bpfo' || k === 'bpfo2' || k === 'hf' ? '#ff5c5c' : k === '2x' ? '#ffb347' : '#35b8ff'); }); });
  m.dyn(960, 412, (s) => { const sp = X(s).spectrum; if (!sp) return ''; const o = sp.orders; const names = []; if (o['1x'] > 2.5 && o['1x'] > 2 * o['2x']) names.push('unbalance (1x dominates)'); if (o['2x'] > 1.5 && o['2x'] > 0.6 * o['1x']) names.push('misalignment (2x high against 1x)'); if (o['3x'] > 1 && o['2x'] > 1 && o['1x'] > 1.5) names.push('looseness (harmonics all raised)'); if (o.bpfo > 1.2 || o.hf > 1.2) names.push('a bearing defect (its frequency, its harmonic, the high-frequency floor)'); return `what it names: ${names.length ? names.join('; ') : 'nothing in particular - a sound machine'}`; }, { cls: 'note' });
  m.dyn(960, 430, (s) => { const sp = X(s).spectrum; if (!sp) return ''; const x = X(s).m[sp.id]; return `bearing hours ${fmt(x.bh, 0)} of a life of about ${fmt(lifeOf(sp.id), 0)} \u00b7 readings kept ${x.hist.length}${x.hist.length > 1 ? `, from ${fmt(x.hist[0].v, 1)} to ${fmt(x.hist[x.hist.length - 1].v, 1)} mm/s` : ''}`; }, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.text(960, 458, 'WORK ON THE MACHINE MEASURED (stopped, isolated, locked off)', { cls: 'gnum' });
  m.button(960, 464, 140, 26, 'OVERHAUL (JOB)', () => { const sp = X(sim.s).spectrum; if (!sp) return ui.toast('measure a machine first', 'bad'); start('m_' + sp.id, `${MOTORS[sp.id].name} overhaul`)(); }, {});
  m.button(1106, 464, 130, 26, 'ALIGN (JOB)', () => { const sp = X(sim.s).spectrum; if (!sp || !FAULTS[sp.id] || FAULTS[sp.id].kind !== 'mis') return ui.toast(list.includes('lop1') ? 'an alignment job is kept for the LO pump of this plant' : 'no machine of this plant has an alignment job: overhaul it', 'bad'); start('vbalign_lop1', 'LO pump alignment')(); }, {});
  m.button(1242, 464, 130, 26, 'BALANCE (JOB)', () => { const sp = X(sim.s).spectrum; if (!sp || !FAULTS[sp.id] || FAULTS[sp.id].kind !== 'unb') return ui.toast('a balancing job is kept for the ER fan of this plant', 'bad'); start('vbbal_erf1', 'fan balancing')(); }, {});
  m.button(1378, 464, 140, 26, 'TIGHTEN (JOB)', () => { const sp = X(sim.s).spectrum; if (!sp || !FAULTS[sp.id] || FAULTS[sp.id].kind !== 'loose') return ui.toast('a tightening job is kept for the ballast pump of this plant', 'bad'); start('vbtight_bap1', 'ballast pump bolts')(); }, {});
  m.button(960, 496, 160, 26, 'ROUND DONE (JOB)', start('vbround', 'vibration round'), { active: (s) => s.mt.jobs.some((a) => a.id === 'vbround') });
  m.dyn(1130, 514, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 60)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 550, 1560, 190, 'WHAT THE PUBLISHED SOURCE SAYS (paraphrased, cited in the reference data) \u00b7 WHAT THE PHYSICS SAYS');
  ['ISO 10816-3, now ISO 20816-3: machine vibration evaluated by the overall velocity (rms, 10 to 1000 Hz) measured on the bearing housings, in four zones - A for newly commissioned machines,',
    'B for unrestricted long-term operation, C for restricted operation until a repair can be made, D severe enough to cause damage - with boundaries by machine group and support; the',
    'values commonly quoted for medium machines (15 to 300 kW) on rigid foundations are 1.4, 2.8 and 4.5 mm/s, for large machines 2.3, 4.5 and 7.1; the standard itself is the reference.',
    'This plant: each machine\u2019s baseline, what a defect adds at its orders (unbalance at 1x, misalignment at 2x, looseness in the harmonics, a bearing at its defect frequency of about 3.5x',
    'with its harmonic and a high-frequency floor), the growth of a defect with the running hours - the bearing\u2019s fast past the half - the bearing\u2019s life of about 20 000 h scattered by',
    'the machine, the failure that trips the motor, the meter\u2019s scatter and the round every 720 running hours are the simulator\u2019s own. The repair is the diagnosis: overhaul for a bearing,',
    'alignment for 2x, balancing for 1x, the bolts for the harmonics; a machine in zone D is changed over to its stand-by before the bearing goes.',
  ].forEach((t, j) => m.text(40, 576 + j * 18, t, { cls: 'note' }));
  m.dyn(40, 716, (s) => { const w = list.map((id) => ({ id, m: X(s).m[id] })).filter((r) => r.m.last >= 0); const c = w.filter((r) => zoneOf(r.m.v) === 'C').length, d = w.filter((r) => zoneOf(r.m.v) === 'D').length; return `now: ${w.length} machines with a reading, ${c} in zone C, ${d} in zone D, ${Object.values(X(s).m).filter((r) => r.failed).length} failed`; }, { cls: 'note' });
  return m;
}
