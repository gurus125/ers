// Funnel smoke: the plume seen across the wind, to scale, with its dark and its white part; the sources with their smoke
// numbers; the readings of the last hour against the rule; the opacity meter, the record.
import { Mimic } from '../svg.js';
import { MODES, PL, STACKS, STACK_BY_ID, minutesLeft, plumeAction, plumeAt } from '../../models/plume.js';
import { clamp, fmt } from '../../core/util.js';

export function funnel(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, X = (s) => s.fu;
  const go = (op, arg) => () => { const why = plumeAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) ui.toast(why, 'bad'); };
  const job = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text), doing = (id) => (s) => s.mt.jobs.some((j) => j.id === id);
  m.title('Funnel Smoke: Plume, Sources, Readings, the Rule', `soot from the smoke number, opacity by the extinction of light across the outlet \u00b7 the white part is condensed water and does not count \u00b7 read every ${PL.rd.dt} s to the nearest ${PL.rd.step} % (EPA Method 9) \u00b7 not above ${PL.lim} % but for the minutes the rule allows (Alaska 18 AAC 50.070)`);

  // ================================================================ the plume across the wind
  const PX = 84, PY = 462, SC = 7.2, LX = 118, LZ = 40;                       // origin of the drawing, units per metre, metres shown
  m.box(20, 84, 960, 430, 'THE PLUME ACROSS THE WIND, TO SCALE');
  const sky = m.el('rect', { x: PX, y: PY - LZ * SC, width: LX * SC, height: LZ * SC + 30, fill: '#7d97ad' }); m.on((s) => { sky.setAttribute('fill', s.clock % 86400 > 6.5 * 3600 && s.clock % 86400 < 18.5 * 3600 ? '#7d97ad' : '#55697b'); });      // a sky, so that both the dark and the white part are seen
  for (let z = 0; z <= 40; z += 10) { m.el('line', { x1: PX, x2: PX + LX * SC, y1: PY - z * SC, y2: PY - z * SC, stroke: '#a9bccb', 'stroke-opacity': 0.45, 'stroke-width': 1 }); m.text(PX - 8, PY - z * SC + 4, `${z}`, { cls: 'note', anchor: 'end' }); }
  for (let x = 0; x <= 100; x += 20) { m.el('line', { x1: PX + x * SC, x2: PX + x * SC, y1: PY + 30, y2: PY + 34, stroke: '#3a4c5e', 'stroke-width': 1 }); m.text(PX + x * SC, PY + 46, `${x}`, { cls: 'note', anchor: 'middle' }); }
  m.text(PX + 50 * SC, PY + 46, 'metres down the wind', { cls: 'note', anchor: 'middle' }); m.text(PX - 40, PY - 40 * SC - 10, 'metres above the outlet', { cls: 'note' });
  const N = 34, xs = Array.from({ length: N + 1 }, (_, i) => LX * (i / N) ** 1.6), dark = xs.slice(1).map(() => m.el('path', { fill: '#000', stroke: 'none' })), white = xs.slice(1).map(() => m.el('path', { fill: '#eef4f8', stroke: 'none' })), edge = m.el('path', { fill: 'none', stroke: '#2c3a47', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' });
  m.el('path', { d: `M${PX - 5} ${PY} L${PX - 7} ${PY + 26} L${PX + 7} ${PY + 26} L${PX + 5} ${PY} Z`, fill: '#5d6b78', stroke: '#8fa3b8', 'stroke-width': 1.5 });
  const mark = m.el('g', {}), ml = m.el('line', { y1: 0, y2: 0, stroke: '#101820', 'stroke-width': 2 }, mark), mt = m.el('text', { class: 't note', style: 'fill:#101820;font-weight:600' }, mark);
  m.on((s) => {
    const x = X(s), id = x.white.src || x.src, S = STACK_BY_ID[id], st = x.st[id], on = st.m > 0.02, P = on ? xs.map((q) => plumeAt(st, S.d, x.wind.u, s.env.tAir, x.wa, q)) : [], X1 = (p) => PX + p.x * SC, Yt = (p) => PY - Math.min(p.z + p.R, LZ) * SC, Yb = (p) => PY - clamp(p.z - p.R, -4, LZ) * SC;
    for (let i = 0; i < N; i++) { const a = P[i], b = P[i + 1], dd = on ? `M${X1(a)} ${Yt(a)} L${X1(b)} ${Yt(b)} L${X1(b)} ${Yb(b)} L${X1(a)} ${Yb(a)} Z` : ''; dark[i].setAttribute('d', dd); white[i].setAttribute('d', dd); if (on) { dark[i].setAttribute('fill-opacity', clamp((a.op + b.op) / 200, 0, 0.97)); white[i].setAttribute('fill-opacity', clamp((a.opW + b.opW) / 220, 0, 0.9)); } }
    edge.setAttribute('d', on ? `M${P.map((p) => `${X1(p)} ${Yt(p)}`).join(' L')} M${P.map((p) => `${X1(p)} ${Yb(p)}`).join(' L')}` : '');
    const at = x.white.kind === 'attached' && x.white.src === id ? x.white.to * 1.25 + 0.5 : 0, p = on ? plumeAt(st, S.d, x.wind.u, s.env.tAir, x.wa, Math.min(at, LX - 6)) : null; mark.style.display = on ? '' : 'none';
    if (p) { const cx = clamp(X1(p), PX, PX + LX * SC - 60), y0 = PY - Math.min(p.z - p.R, LZ) * SC; ml.setAttribute('x1', cx); ml.setAttribute('x2', cx); ml.setAttribute('y1', Math.min(Yt(p), PY - 4) - 20); ml.setAttribute('y2', y0); mt.setAttribute('x', cx + 6); mt.setAttribute('y', Math.max(Yt(p) - 24, PY - LZ * SC + 16)); mt.textContent = `read here: ${st.obs} %`; }
  });
  m.dyn(330, 126, (s) => { const w = X(s).white, i = w.src || X(s).src; return `drawn: ${STACK_BY_ID[i].name.toLowerCase()} \u00b7 ${w.kind ? `${w.kind} white plume of water, ${fmt(Math.max(w.from, 0), 0)} to ${fmt(w.to, 0)} m` : 'no condensed water'}`; }, { cls: 'note' });
  m.dyn(330, 144, (s) => { const w = X(s).wind; return `wind felt on board ${fmt(w.u, 1)} m/s from ${fmt(w.from, 0)}\u00b0 off the bow${X(s).down ? ' \u00b7 gas slower than 1.5 \u00d7 the wind: downwash' : ''}`; }, { cls: 'note' });

  // ================================================================ the sources
  m.box(1000, 84, 580, 430, 'THE SOURCES'); const TX = [1016, 1206, 1282, 1362, 1442, 1512], Y0 = 134;
  ['source', 'smoke no.', 'soot mg/m\u00b3', 'gas \u00b0C', 'm/s', 'opacity'].forEach((t, i) => m.text(TX[i], Y0, t, { cls: 'note' }));
  STACKS.forEach((S, i) => {
    const y = Y0 + 32 + i * 38, st = (s) => X(s).st[S.id], on = (s) => st(s).m > 0.02; m.text(TX[0], y, S.name, { cls: 'mid' });
    m.dyn(TX[1], y, (s) => (on(s) ? fmt(st(s).fsn, 2) : '\u2013'), { cls: 'mid' }); m.dyn(TX[2], y, (s) => (on(s) ? fmt(st(s).soot + st(s).flake, st(s).soot + st(s).flake > 99 ? 0 : 1) : '\u2013'), { cls: 'mid' }); m.dyn(TX[3], y, (s) => (on(s) ? fmt(st(s).t, 0) : '\u2013'), { cls: 'mid' }); m.dyn(TX[4], y, (s) => (on(s) ? fmt(st(s).v, 0) : '\u2013'), { cls: 'mid' }); m.dyn(TX[5], y, (s) => (on(s) ? `${fmt(st(s).op, 0)} %` : 'off'), { cls: 'mid' });
    m.bar(TX[0], y + 8, 520, 5, { horiz: true, min: 0, max: 100, fn: (s) => st(s).op, warn: (s) => st(s).op > PL.lim });
  });
  m.gauge(1074, 442, 46, { min: 0, max: 100, ticks: 10, labelEvery: 5, label: '', dec: 0, unit: '%', vy: 0.86, fn: (s) => X(s).meter, zones: [[0, 20, 'g'], [20, 40, 'y'], [40, 100, 'r']] });
  m.text(1136, 412, 'Opacity meter in the main engine uptake', { cls: 'mid' }); m.dyn(1136, 432, (s) => (s.f.fu_opm && Math.abs(X(s).meter - X(s).st.me.op) > 8 ? 'meter and eye do not agree: look at the funnel' : 'light across the uptake, corrected to the outlet'), { cls: 'note' });
  m.button(1136, 446, 200, 30, 'CLEAN THE METER\u2019S WINDOWS', job('fuopm', 'windows of the opacity meter cleaned, zero and span checked'), { active: doing('fuopm'), color: 'amber' }); m.button(1350, 446, 200, 30, 'BOILER AIR DAMPER LINKAGE', job('blrdamp', 'air damper linkage of the boiler reset, combustion test'), { active: doing('blrdamp'), color: 'amber' });

  // ================================================================ the readings of the last hour
  const GX = 74, GY = 812, GW = 880, GH = 200, n = PL.rd.n; m.box(20, 530, 960, 330, 'READINGS OF THE LAST HOUR, ONE EVERY 15 SECONDS');
  const gy = (v) => GY - (GH * v) / 100; for (const v of [0, 50, 100]) { m.el('line', { x1: GX, x2: GX + GW, y1: gy(v), y2: gy(v), stroke: '#223040', 'stroke-width': 1 }); m.text(GX - 8, gy(v) + 4, `${v} %`, { cls: 'note', anchor: 'end' }); }
  for (let k = 0; k <= 4; k++) m.text(GX + (GW * k) / 4, GY + 20, k === 4 ? 'now' : `${k * 15 - 60} min`, { cls: 'note', anchor: k === 0 ? 'start' : k === 4 ? 'end' : 'middle' });
  const low = m.el('path', { fill: '#6f8194', stroke: 'none' }), high = m.el('path', { fill: '#ffb020', stroke: 'none' }), tip = m.el('g', { style: 'display:none' });
  for (const [v, t] of [[PL.lim, `${PL.lim} % the limit`], [PL.lim2, `${PL.lim2} % manoeuvring, the whole hour`]]) { m.el('line', { x1: GX, x2: GX + GW, y1: gy(v), y2: gy(v), stroke: v === PL.lim ? '#ff6b6b' : '#8496a8', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }); m.text(GX + 6, gy(v) - 6, t, { cls: 'note' }); }
  let lastN = -1; m.on((s) => {
    const r = X(s).rd, key = `${X(s).run < 3 ? Math.round(s.t) : 0}${r.length}${r[r.length - 1]}`; if (key === lastN) return; lastN = key; const w = GW / n; let a = '', b = '';
    r.forEach((v, i) => { if (v <= 0) return; const x = GX + GW - (r.length - i) * w, d = `M${x.toFixed(1)} ${GY} V${gy(v).toFixed(1)} h${(w * 0.72).toFixed(2)} V${GY} Z`; if (v > PL.lim) b += d; else a += d; }); low.setAttribute('d', a || 'M0 0'); high.setAttribute('d', b || 'M0 0');
  });
  const tl = m.el('line', { y1: gy(100), y2: GY, stroke: '#c9d6e2', 'stroke-width': 1 }, tip), tb = m.el('rect', { width: 150, height: 24, rx: 4, fill: '#0b1118', stroke: '#3a4c5e' }, tip), tt = m.el('text', { class: 't note', fill: '#e6eef5' }, tip), hit = m.el('rect', { x: GX, y: gy(100), width: GW, height: GH, fill: 'transparent' });
  hit.addEventListener('pointermove', (e) => { const p = m.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.svg.getScreenCTM().inverse()), r = X(sim.s).rd, k = Math.floor((GX + GW - q.x) / (GW / n)), v = r[r.length - 1 - k]; if (v === undefined) { tip.style.display = 'none'; return; } const x = GX + GW - (k + 0.5) * (GW / n), bx = clamp(x + 8, GX, GX + GW - 150); tip.style.display = ''; tl.setAttribute('x1', x); tl.setAttribute('x2', x); tb.setAttribute('x', bx); tb.setAttribute('y', gy(100) + 2); tt.setAttribute('x', bx + 8); tt.setAttribute('y', gy(100) + 18); tt.textContent = `${fmt((k * PL.rd.dt) / 60, 1)} min ago: ${v} %`; });
  hit.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  m.dyn(GX, 574, (s) => `darkest reading ${X(s).rd.length ? Math.max(...X(s).rd) : 0} % \u00b7 average of the last ${Math.min(PL.rd.avg, X(s).rd.length)} readings ${fmt(X(s).avg, 1)} % \u00b7 ${fmt(X(s).over, 2)} min above ${PL.lim} % in the hour`, { cls: 'mid' });

  // ================================================================ the rule and the record
  m.box(1000, 530, 580, 330, 'THE RULE AND THE RECORD');
  m.lamp(1022, 572, { label: 'Waters with a rule on smoke (3 miles of the coast)', color: 'blue', fn: (s) => s.env.smz }); m.lamp(1382, 572, { label: 'Rule broken', color: 'red', fn: (s) => X(s).viol });
  m.dyn(1016, 606, (s) => `now: ${MODES[X(s).mode]}`, { cls: 'mid' });
  m.val(1016, 634, { label: 'Allowed above 20 %', fn: (s) => X(s).allow, unit: 'min', dec: 0, w: 124 }); m.val(1156, 634, { label: 'Used in the hour', fn: (s) => X(s).over, unit: 'min', dec: 2, w: 124, alarm: ['FUN-MIN', 'FUN-RULE'] }); m.val(1296, 634, { label: 'Left', fn: minutesLeft, unit: 'min', dec: 2, w: 124 }); m.val(1436, 634, { label: 'Read now', fn: (s) => X(s).obs, unit: '%', dec: 0, w: 124, alarm: ['FUN-OPAC'] });
  m.button(1016, 672, 262, 32, 'ARRIVAL: ALL FAST WITHIN THE HOUR', go('arrival'), { active: (s) => X(s).arr, color: 'amber' }); m.button(1292, 672, 268, 32, 'ENTER THE SMOKE IN THE LOG BOOK', go('record'));
  m.para(1016, 728, (s) => { const x = X(s), c = s.stm.cmb; const why = x.op < PL.lim ? 'smoke below the limit' : x.src === 'blr' ? `boiler: oxygen ${fmt(c.o2, 1)} % in the flue gas${c.o2 < 2 ? ' - more air or less firing, at once' : ''}` : x.src === 'me' ? (x.st.me.flake > 5 ? 'soot blown out of the economiser' : `main engine: smoke number ${fmt(x.st.me.fsn, 1)} - air, load, injectors, turbocharger`) : x.src === 'inc' ? `incinerator: oxygen ${fmt(s.wst.inc.o2, 1)} %` : 'generator engine: load thrown on, or the turbocharger fouled'; return `${why}${s.env.smz ? '' : ' \u00b7 open sea: no local rule, the smoke is still a sign of poor combustion'}`; }, { lines: 2 });
  m.para(1016, 768, (s) => { const L = X(s).log; return L.length ? L.slice(-3).map((l) => l.text).join(' \u00b7 ') : 'no entries yet'; }, { lines: 6 });
  return m;
}
