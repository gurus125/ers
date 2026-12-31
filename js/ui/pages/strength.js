// The loading computer and the ballast water exchange: the shear force and bending moment curves against the
// permissible values, GM with free surface, the draughts; the tanks' exchange status, the conditions, the what-if
// check of a step, the method and the record.
import { Mimic } from '../svg.js';
import { ST, strengthAction, d1Of, permissible } from '../../models/strength.js';
import { BAL } from '../../models/ballast.js';
import { fmt, hms } from '../../core/util.js';

export function strength(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.str;
  const go = (op, arg, label) => { const why = strengthAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  m.title('Loading Computer and Ballast Water Exchange: Shear Force, Bending Moment, GM, the Draughts, the D-1 Standard', 'the still-water curves from the weights on board against the loading manual\u2019s permissible values \u00b7 free surface on GM \u00b7 the forward draught and the propeller \u00b7 the exchange by the sequential, flow-through or dilution method to 95 % or three volumes \u00b7 the conditions (G6, regulation B-4 paraphrased) \u00b7 the what-if of a step \u00b7 the record');
  // ---------------------------------------------------------------- the curves
  m.box(20, 90, 900, 330, 'STILL-WATER SHEAR FORCE AND BENDING MOMENT ALONG THE HULL (% OF PERMISSIBLE)');
  const px = 60, py = 128, pw = 820, ph = 196, mid = py + ph / 2;
  m.el('line', { x1: px, y1: mid, x2: px + pw, y2: mid, stroke: '#9fb3c8' }); m.el('line', { x1: px, y1: py, x2: px + pw, y2: py, stroke: '#ff5c5c', 'stroke-dasharray': '4 3' }); m.el('line', { x1: px, y1: py + ph, x2: px + pw, y2: py + ph, stroke: '#ff5c5c', 'stroke-dasharray': '4 3' });
  m.text(px - 4, py + 4, '+100 %', { cls: 'gnum', anchor: 'end' }); m.text(px - 4, mid + 4, '0', { cls: 'gnum', anchor: 'end' }); m.text(px - 4, py + ph + 4, '\u2212100 %', { cls: 'gnum', anchor: 'end' });
  m.text(px, py + ph + 18, 'AFT', { cls: 'gnum' }); m.text(px + pw / 2, py + ph + 18, 'MIDSHIP', { cls: 'gnum', anchor: 'middle' }); m.text(px + pw, py + ph + 18, 'FWD', { cls: 'gnum', anchor: 'end' });
  const sfPath = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }), bmPath = m.el('path', { d: '', fill: 'none', stroke: '#ffb347', 'stroke-width': 2 });
  m.text(px + 10, py + 14, 'shear force (blue)', { cls: 'gnum' }); m.text(px + 130, py + 14, 'bending moment (amber), hogging up', { cls: 'gnum' });
  m.on((s) => { const x = X(s); if (!x.x.length) return; const N = x.x.length; const pt = (arr, kind) => arr.map((v, i) => { const pct = v / permissible(x.x[i], kind); return `${i ? 'L' : 'M'}${(px + ((i + 0.5) / N) * pw).toFixed(1)} ${(mid - Math.max(-1.2, Math.min(1.2, pct)) * ph / 2).toFixed(1)}`; }).join(' ');
    sfPath.setAttribute('d', pt(x.sf, 'sf')); bmPath.setAttribute('d', pt(x.bm, 'bm')); });
  m.val(40, 374, { label: 'SHEAR FORCE', fn: (s) => X(s).pctSF, unit: '%', dec: 0, w: 110, alarm: 'ST-SF' }); m.val(160, 374, { label: 'BENDING MOMENT', fn: (s) => X(s).pctBM, unit: '%', dec: 0, w: 130, alarm: 'ST-BM' }); m.val(300, 374, { label: 'HOG / SAG', fn: (s) => (X(s).hog ? 1 : -1), unit: '', dec: 0, w: 90 });
  m.val(400, 374, { label: 'GM (FREE SURFACE)', fn: (s) => X(s).gm, unit: 'm', dec: 2, w: 130, alarm: 'ST-GM' }); m.val(540, 374, { label: 'FS CORRECTION', fn: (s) => X(s).fsc, unit: 'm', dec: 2, w: 110 }); m.val(660, 374, { label: 'DRAUGHT FWD', fn: (s) => X(s).dF, unit: 'm', dec: 2, w: 110, alarm: 'ST-DRAFT' }); m.val(780, 374, { label: 'DRAUGHT AFT', fn: (s) => X(s).dA, unit: 'm', dec: 2, w: 110 });
  m.para(40, 407, (s) => { const x = X(s); return `worst shear ${fmt(x.worst.sf / 1000, 1)} MN at ${fmt(x.worst.xSf, 0)} m, worst moment ${fmt(x.worst.bm / 1000, 0)} MN\u00b7m at ${fmt(x.worst.xBm, 0)} m (${x.hog ? 'hogging' : 'sagging'}) \u00b7 permissible ${fmt(ST.limits.sf / 1000, 0)} MN and ${fmt(ST.limits.bm / 1000, 0)} MN\u00b7m amidships (the loading manual, simulator\u2019s own) \u00b7 forward draught min ${ST.draft.fwdMin} m, propeller immersed from ${ST.draft.propImm} m aft`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the what-if
  m.box(940, 90, 640, 330, 'WHAT-IF OF A STEP (THE COMPUTER\u2019S CHECK BEFORE A TANK IS EMPTIED OR FILLED)');
  const sel = { ids: ['w1p', 'w1s'], level: 0 };
  BAL.tanks.forEach((t, j) => m.button(960 + (j % 3) * 150, 110 + Math.floor(j / 3) * 28, 144, 24, t.name, () => { const i = sel.ids.indexOf(t.id); if (i >= 0) sel.ids.splice(i, 1); else sel.ids.push(t.id); }, { active: () => sel.ids.includes(t.id) }));
  m.button(960, 172, 100, 24, 'EMPTY', () => { sel.level = 0; }, { active: () => sel.level === 0 }); m.button(1066, 172, 100, 24, 'HALF', () => { sel.level = 0.5; }, { active: () => sel.level === 0.5 }); m.button(1172, 172, 100, 24, 'FULL', () => { sel.level = 1; }, { active: () => sel.level === 1 });
  m.button(1290, 172, 150, 24, 'CHECK THE STEP', () => go('whatifpair', { ids: sel.ids.slice(), level: sel.level }, `Loading computer: what-if ${sel.ids.join('+')} at ${sel.level * 100} %`), { color: 'green' });
  m.dyn(960, 220, (s) => { const w = X(s).whatif; return w ? `${w.id} at ${w.level * 100} %: shear ${w.pctSF} %, bending ${w.pctBM} %, free-surface correction ${w.fsc} m \u2192 ${w.pctSF > 100 || w.pctBM > 100 ? 'NOT PERMISSIBLE' : w.pctSF > 90 || w.pctBM > 90 ? 'marginal' : 'within the permissible values'}` : 'no check yet: select the tanks and the level, then CHECK THE STEP'; }, { cls: 'note' });
  m.text(960, 250, 'THE TANKS \u00b7 LEVEL \u00b7 EXCHANGED (SHARE OF NEW WATER) \u00b7 VOLUMES PUMPED THROUGH \u00b7 D-1', { cls: 'gnum' });
  BAL.tanks.forEach((t, j) => { const y = 272 + j * 20; m.text(960, y, t.name, { cls: 'note' }); m.dyn(1100, y, (s) => `${fmt((s.bal.t[t.id] / t.cap) * 100, 0)} %`, { cls: 'note' }); m.dyn(1180, y, (s) => `${fmt(d1Of(s, t.id).ex * 100, 0)} % new`, { cls: 'note' }); m.dyn(1290, y, (s) => `${fmt(d1Of(s, t.id).thru, 2)} \u00d7 volume`, { cls: 'note' }); const d = m.dyn(1420, y, (s) => (d1Of(s, t.id).met ? 'D-1 met' : s.str.bwe.slack.includes(t.id) ? 'slack' : '-'), { cls: 'note' }); m.on((s) => d.setAttribute('fill', d1Of(s, t.id).met ? '#9bd64a' : s.str.bwe.slack.includes(t.id) ? '#ffb347' : '#c8d6e5')); });
  m.para(960, 396, (s) => `95 % volumetric exchange, or three times the tank\u2019s volume pumped through a full tank, meets the D-1 standard (G6 4.2) \u00b7 flow-through: keep filling a full tank, the overflow goes out of the air pipe`, { cls: 'note' });
  // ---------------------------------------------------------------- the exchange
  m.box(20, 440, 900, 290, 'THE EXCHANGE \u00b7 THE METHOD \u00b7 THE CONDITIONS \u00b7 THE RECORD');
  m.text(40, 470, 'METHOD', { cls: 'gnum' }); [['sequential', 'SEQUENTIAL'], ['flow', 'FLOW-THROUGH'], ['dilution', 'DILUTION']].forEach(([k, l], j) => m.button(100 + j * 130, 458, 124, 24, l, () => go('method', k, `Exchange method: ${l.toLowerCase()}`), { active: (s) => X(s).bwe.method === k }));
  m.lamp(50, 494, { label: 'exchange under way (ballast pumping with the sea valves)', fn: (s) => !!X(s).bwe.active, color: '#ffb347' }); m.lamp(450, 494, { label: 'conditions met: 200 nm, 200 m, weather', fn: (s) => !!X(s).bwe.condOk }); m.lamp(750, 494, { label: 'sloshing risk', fn: (s) => !!X(s).bwe.slosh, color: '#ff5c5c' });
  m.val(40, 520, { label: 'NEAREST LAND', fn: (s) => X(s).bwe.distLand, unit: 'nm', dec: 0, w: 110 }); m.val(160, 520, { label: 'DEPTH', fn: (s) => (X(s).bwe.sounder ? X(s).bwe.depth : NaN), unit: 'm', dec: 0, w: 100 }); m.val(270, 520, { label: 'SIGNIFICANT WAVE', fn: (s) => X(s).bwe.hs || 0, unit: 'm', dec: 1, w: 120 }); m.val(400, 520, { label: 'SLACK TANKS', fn: (s) => X(s).bwe.slack.length, unit: '', dec: 0, w: 100 });
  m.button(520, 528, 60, 22, '\u2212 50', () => go('land', X(sim.s).bwe.distLand - 50, 'Nearest land: 50 nm closer'), {}); m.button(586, 528, 60, 22, '+ 50', () => go('land', X(sim.s).bwe.distLand + 50, 'Nearest land: 50 nm farther'), {}); m.button(660, 528, 70, 22, 'DEPTH \u2212', () => go('depth', X(sim.s).bwe.depth - 100, 'Depth 100 m less'), {}); m.button(736, 528, 70, 22, 'DEPTH +', () => go('depth', X(sim.s).bwe.depth + 100, 'Depth 100 m more'), {});
  m.button(40, 562, 170, 24, 'RECORD BOOK ENTRY', () => go('log', null, 'Ballast Water Record Book entry made'), {}); m.button(216, 562, 170, 24, 'RESET VOLUMES', () => go('reset', null, 'Pumped-through counters reset'), {});
  m.dyn(400, 578, (s) => { const e = X(s).bwe; return e.condOk ? 'the convention\u2019s conditions met (paraphrased: 200 nm from land, 200 m deep; the weather suits)' : e.condAlt ? 'not the 200 nm: at least 50 nm and 200 m where that is as far as possible (B-4, paraphrased)' : 'the conditions are not met - no exchange here'; }, { cls: 'note' });
  for (let r = 0; r < 5; r++) { const y = 606 + r * 17; m.dyn(40, y, (s) => { const L = X(s).bwe.log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no record entries' : ''; return `${clock(L[k].clock)} ${L[k].text.slice(0, 150)}`; }, { cls: 'note' }); }
  m.dyn(40, 700, (s) => (X(s).bwe.events.length ? `${hms(X(s).bwe.events[X(s).bwe.events.length - 1].t)} ${X(s).bwe.events[X(s).bwe.events.length - 1].text.slice(0, 120)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(940, 440, 640, 290, 'WHAT THE PUBLISHED SOURCE SAYS (paraphrased, cited) \u00b7 WHAT THE PHYSICS SAYS');
  ['G6 (MEPC.124(53)): 4.2 regulation D-1 - 95 % volumetric exchange, three volumes pumped through meet',
    'it; 4.4 sequential (empty then refill), flow-through (pumped in, out through the overflow), dilution',
    '(top in, bottom out, level constant); 5.3 stability kept, longitudinal stress within the permitted',
    'values for the sea, sloshing in partially filled tanks, draughts and trim for visibility, slamming',
    'and propeller immersion; 5.4 the plan: pressure of the tanks, free surface, the loading manual\u2019s',
    'shear forces and bending moments, pumping rates, records, contingency, monitoring, when not to',
    'exchange; 5.5-5.8 transitory non-compliance, the decision in open water with the weather unlikely',
    'to deteriorate. B-4 (paraphrased): 200 nm from land in 200 m; where not possible 50 nm in 200 m.',
    'This plant: the weight and buoyancy distributions, the permissible values, the free surface of',
    'its tanks, the draught limits and the weather limit are the simulator\u2019s own.',
  ].forEach((t, j) => m.text(960, 466 + j * 17, t, { cls: 'note' }));
  m.dyn(960, 650, (s) => { const x = X(s); const met = BAL.tanks.filter((t) => d1Of(s, t.id).met).length; return `now: ${met} of ${BAL.tanks.length} tanks to D-1 \u00b7 shear ${x.pctSF} %, bending ${x.pctBM} %, GM ${x.gm} m \u00b7 method ${x.bwe.method}`; }, { cls: 'note' });
  return m;
}
