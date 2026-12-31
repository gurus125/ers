// Crankshaft alignment: the deflection curve of the last record against the limits and the baseline, the
// gauge readings per unit, the clearances and temperatures of the main bearings, the records, the jobs.
import { Mimic } from '../svg.js';
import { CK, NB } from '../../models/crank.js';
import { JOB_BY_ID } from '../../models/maint.js';
import { fmt, hms } from '../../core/util.js';

export function crank(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const last = (s) => (s.ck && s.ck.hist.length ? s.ck.hist[s.ck.hist.length - 1] : 0);
  const sgn = (x) => (x >= 0 ? '+' : '') + x.toFixed(2);
  const CLS = ['normal', 'above normal', 'REALIGNMENT RECOMMENDED', 'BEYOND THE MAXIMUM'];
  m.title('Crankshaft Alignment: Deflections, Main Bearings and the Shaft Line', 'Dial gauge between the webs, the engine on the turning gear \u00b7 top minus bottom per unit against the limits (this plant\u2019s own: normal 0.10, realignment 0.22, maximum 0.36 mm; the aft unit 0.30 / 0.45) \u00b7 compare with the baseline in the same condition');
  // ---------------------------------------------------------------- the curve of the last record
  const gx = 150, gy0 = 240, colW = 130, scale = 200;
  const X = (j) => gx + j * colW, Y = (v) => gy0 - v * scale;
  m.box(20, 90, 1000, 330, 'DEFLECTION CURVE OF THE LAST RECORD (vertical: top minus the mean of the near-bottom readings) \u00b7 TOP CLEARANCES OF THE MAIN BEARINGS');
  for (const [v, col, lbl] of [[CK.lim.normal, '#7cc47c', 'normal'], [CK.lim.realign, '#ffb347', 'realign'], [CK.lim.max, '#ff5a4d', 'maximum']]) for (const sg of [1, -1]) {
    m.el('line', { x1: gx - 40, x2: X(5) - 20, y1: Y(sg * v), y2: Y(sg * v), stroke: col, 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.8 });
    if (sg > 0) m.text(gx - 46, Y(v) + 4, `${lbl} ${v.toFixed(2)}`, { cls: 'gnum', anchor: 'end' });
  }
  for (const [v, col] of [[CK.lim.aftRealign, '#ffb347'], [CK.lim.aftMax, '#ff5a4d']]) for (const sg of [1, -1]) m.el('line', { x1: X(5) - 20, x2: X(5) + 40, y1: Y(sg * v), y2: Y(sg * v), stroke: col, 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.8 });
  m.el('line', { x1: gx - 40, x2: X(5) + 40, y1: gy0, y2: gy0, stroke: '#9fb3c8', 'stroke-width': 1.2 });
  m.text(X(5) + 46, Y(CK.lim.aftRealign) + 4, 'aft unit', { cls: 'gnum' });
  m.text(X(5) + 46, Y(CK.lim.normal) - 6, 'webs open at the top', { cls: 'gnum' });
  m.text(X(5) + 46, Y(-CK.lim.normal) + 12, 'webs open at the bottom', { cls: 'gnum' });
  const bars = [], ticks = [], hdots = [];
  for (let j = 0; j < 6; j++) {
    m.text(X(j) + 10, 346, `UNIT ${j + 1}`, { cls: 'gnum', anchor: 'middle' });
    bars.push(m.el('rect', { x: X(j) - 6, y: gy0, width: 32, height: 0, fill: '#35b8ff', opacity: 0.85 }));
    ticks.push(m.el('line', { x1: X(j) - 14, x2: X(j) + 34, y1: gy0, y2: gy0, stroke: '#ffffff', 'stroke-width': 1.5 }));
    hdots.push(m.el('circle', { cx: X(j) + 10, cy: gy0, r: 4, fill: '#c38cff' }));
    m.dyn(X(j) + 10, 362, (s) => { const r = last(s); return r ? `V ${sgn(r.v[j])}  H ${sgn(r.h[j])}` : '\u2014'; }, { cls: 'gnum', anchor: 'middle' });
  }
  const colOf = (c) => ['#35b8ff', '#ffb347', '#ff5a4d', '#ff2a1a'][c];
  let lastKey = '';
  m.on((s) => {
    const r = last(s), key = r ? `${r.t}|${s.ck.base.join(',')}` : 'none';
    if (key === lastKey) return; lastKey = key;
    for (let j = 0; j < 6; j++) {
      const v = r ? r.v[j] : 0, h = r ? r.h[j] : 0, b = s.ck ? s.ck.base[j] || 0 : 0;
      bars[j].setAttribute('y', Y(Math.max(v, 0))); bars[j].setAttribute('height', Math.abs(v) * scale); bars[j].setAttribute('fill', r ? colOf(r.cls[j]) : '#35b8ff');
      ticks[j].setAttribute('y1', Y(b)); ticks[j].setAttribute('y2', Y(b));
      hdots[j].setAttribute('cy', Y(h)); hdots[j].setAttribute('opacity', r ? 1 : 0);
    }
  });
  m.el('rect', { x: 40, y: 114, width: 10, height: 10, fill: '#35b8ff' }); m.text(56, 123, 'bars: the vertical deflection of each unit, coloured by class', { cls: 'note' });
  m.el('line', { x1: 430, x2: 444, y1: 119, y2: 119, stroke: '#ffffff', 'stroke-width': 1.5 }); m.text(452, 123, 'white tick: the baseline from the works', { cls: 'note' });
  m.el('circle', { cx: 720, cy: 119, r: 4, fill: '#c38cff' }); m.text(732, 123, 'purple dot: the horizontal deflection', { cls: 'note' });
  for (let k = 0; k < NB; k++) m.val(30 + k * 130, 378, { label: `MB${k + 1} CLEARANCE`, fn: (s) => (s.ck && s.ck.clr[k] >= 0 ? s.ck.clr[k] : NaN), unit: 'mm', dec: 2, w: 110, alarm: ['CK-CLR-HI'] });
  m.dyn(946, 404, (s) => `limit ${CK.clr.max.toFixed(2)}`, { cls: 'note' });
  // ---------------------------------------------------------------- the gauge readings, the condition, the work
  m.box(1040, 90, 540, 330, 'GAUGE READINGS OF THE LAST RECORD [1/100 mm] \u00b7 CONDITION \u00b7 WORK');
  const rows = ['B1 (zero)', 'P (90\u00b0)', 'T (top)', 'S (270\u00b0)', 'B2', 'VERT T\u2212B', 'HOR P\u2212S'];
  m.text(1050, 124, 'POSITION', { cls: 'gnum' });
  for (let j = 0; j < 6; j++) m.text(1180 + j * 64, 124, `UNIT ${j + 1}`, { cls: 'gnum', anchor: 'middle' });
  rows.forEach((lbl, i) => {
    m.text(1050, 146 + i * 20, lbl, { cls: 'gnum' });
    for (let j = 0; j < 6; j++) m.dyn(1180 + j * 64, 146 + i * 20, (s) => { const r = last(s); if (!r) return '\u2014'; if (i < 5) return `${r.r[j][i]}`; const x = Math.round((i === 5 ? r.v[j] : r.h[j]) * 100); return (x > 0 ? '+' : '') + x; }, { cls: i >= 5 ? 'mid' : 'gnum', anchor: 'middle' });
  });
  m.dyn(1050, 292, (s) => { const r = last(s); return r ? `taken at ${hms(r.t)} \u00b7 engine ${r.cond} (${r.tEng} \u00b0C) \u00b7 ${r.load} \u00b7 draughts ${fmt(r.dF, 2)} F / ${fmt(r.dA, 2)} A \u00b7 ${r.afloat ? 'afloat' : 'IN DOCK, on the blocks'}` : 'no record yet: secure the engine and take the deflections'; }, { cls: 'note' });
  m.dyn(1050, 310, (s) => { const r = last(s); if (!r) return 'the baseline from the works is the white tick: new shells, cold engine, half loaded'; const c = Math.max(...r.cls); return `${CLS[c]} \u00b7 change against the baseline: ${r.v.map((v, j) => sgn(v - (s.ck.base[j] || 0))).join(' / ')}`; }, { cls: 'note' });
  const running = (id) => (s) => s.mt.jobs.some((a) => a.id === id);
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.button(1050, 332, 160, 26, 'TAKE DEFLECTIONS', start('ckdefl', 'crankshaft deflections'), { active: running('ckdefl') });
  m.button(1220, 332, 170, 26, 'MEASURE CLEARANCES', start('ckclear', 'main bearing clearances'), { active: running('ckclear') });
  m.button(1400, 332, 170, 26, 'CHECK CHOCKS, BOLTS', start('ckchocks', 'engine foundation'), { active: running('ckchocks') });
  m.text(1050, 383, 'RENEW BEARING', { cls: 'gnum' });
  for (let k = 1; k <= NB; k++) m.button(1150 + (k - 1) * 38, 366, 34, 26, `${k}`, start('ckrenew' + k, `main bearing ${k} renewal`), { active: running('ckrenew' + k) });
  m.button(1430, 366, 140, 26, 'SHAFT LINE', start('ckshaft', 'shaft line alignment'), { active: running('ckshaft') });
  m.dyn(1050, 408, (s) => { const a = s.mt.jobs.find((q) => /^ck/.test(q.id)); if (!a) return 'permit for the crankcase: engine stopped, start air shut, turning gear in, LO pumps off, 20 min cooled'; const j = JOB_BY_ID[a.id]; return `work in progress: ${j.name.slice(0, 70)} \u00b7 ${fmt((100 * a.t) / (j.h * 3600), 0)} %`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the records
  m.box(20, 440, 1000, 150, 'RECORDS (the last five) \u00b7 VERTICAL DEFLECTIONS OF UNITS 1-6 [mm]');
  m.text(40, 464, 'time \u00b7 engine \u00b7 loading \u00b7 units 1-6 [mm] \u00b7 the worst class', { cls: 'gnum' });
  for (let i = 0; i < 5; i++) m.dyn(40, 482 + i * 18, (s) => { const h = s.ck ? s.ck.hist : [], r = h[h.length - 5 + i]; if (!r) return ''; return `${hms(r.t)} \u00b7 ${r.cond}${r.afloat ? '' : ', in dock'} \u00b7 ${r.load} \u00b7 ${r.v.map(sgn).join(' / ')} \u00b7 ${CLS[Math.max(...r.cls)]}`; }, { cls: 'note' });
  m.dyn(40, 574, (s) => `baseline (works: new shells, cold, half loaded) ${s.ck ? s.ck.base.map(sgn).join(' / ') : ''} \u00b7 ${s.ck ? s.ck.n : 0} record(s) in all`, { cls: 'note' });
  // ---------------------------------------------------------------- the bearing temperatures
  m.box(1040, 440, 540, 150, 'MAIN BEARING TEMPERATURES \u00b7 THE DEVIATION OF ONE FROM THE OTHERS');
  for (let k = 0; k < NB; k++) m.val(1050 + k * 74, 482, { label: `MB${k + 1}`, fn: (s) => s.lo.brg[k], unit: '\u00b0C', dec: 0, w: 66, alarm: ['ME-BRG-TH'] });
  m.val(1050, 532, { label: 'DEVIATION', fn: (s) => (s.ck ? s.ck.dev : 0), unit: 'K', dec: 1, w: 100, alarm: ['CK-BRG-DEV'] });
  m.lamp(1180, 548, { label: 'one bearing runs hotter than the others', color: 'amber', fn: (s) => !!s.ck && s.ck.dev > CK.devLim });
  m.dyn(1170, 580, (s) => (s.ck && s.ck.dev > CK.devLim ? `bearing ${s.ck.devK}: +${fmt(s.ck.dev, 1)} K - a worn or damaged shell: deflections and clearances at the next stop` : 'the deviation alarm is the monitoring system\u2019s cue; the slow-down comes at 75 \u00b0C'), { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 610, 1560, 130, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 HOW TO READ THE CURVE');
  ['Class guidance on shafting alignment (2006): deflections are an indirect check of the crankshaft\u2019s stress, read between the webs of every cylinder with a dial indicator at a set place and set angles; the limits are the engine designer\u2019s; the crankshaft',
    '   is rigidly joined to the shafting, so a changed line shaft bearing offset changes them, most at the two aftmost engine bearings - an unloaded aftmost bearing overloads the next; the usual correction is the foremost intermediate bearing\u2019s offset.',
    'Surveyors\u2019 article (2015): the gauge in the same punch marks every time; five readings per unit - near the bottom on one side (the rod is in the way), 90\u00b0, top, 270\u00b0, near the bottom on the other side, back to zero; the ship afloat, the draughts',
    '   noted; the causes - uneven bearing wear, a clearance that puts the load on another bearing, misalignment with the driven unit; the remedy - correct the bearings and measure again. Maker\u2019s entry: at ambient temperature, against the baseline.',
    'This plant: a worn lower shell in this stiff crankshaft is unloaded by the engine\u2019s own weight - the journal floats above it, the neighbours carry its load, the curve moves by hundredths (negative beside it, positive beyond) while the clearance',
    '   grows by tenths and the bearing runs hotter at sea; the foundation, the hull\u2019s hog and sag (loaded / ballast about 0.05 mm), the thermal bow (warm / cold about 0.03 mm) and the shaft line move the whole curve: compare like with like.',
  ].forEach((t, j) => m.text(40, 636 + j * 20, t, { cls: 'note' }));
  return m;
}
