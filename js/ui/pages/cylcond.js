// Cylinder condition: the six units' liner wear, rates and hours to the limit, the rings and the deposits, the drain oil
// per unit, the scavenge port inspection and its records, the running-in programme, the wear trend.
import { Mimic } from '../svg.js';
import { CC, cylCondAction, wearLimit, runInLoadMax, ringGrade, inspectionDue } from '../../models/cylcond.js';
import { ME } from '../../models/mainengine.js';
import { fmt } from '../../core/util.js';

export function cylcond(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.cc, U = (s, k) => s.cc.u[k];
  const go = (op, arg, label) => { const why = cylCondAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  m.title('Cylinder Condition: Liner Wear and its Rate, the Rings, the Scavenge Port Inspection, the Drain Oil, the Overhaul and the Running-in', 'the wear limit as a share of the bore, the rate from the cylinder lubrication (residual base number, oil film, cat fines, water) and the rings \u00b7 inspection every 2 500 h with the calliper zeroed \u00b7 the drain oil\u2019s iron per unit \u00b7 a day of running-in after new rings or a liner');
  // ---------------------------------------------------------------- the units
  m.box(20, 90, 860, 300, 'THE SIX UNITS \u00b7 WEAR AT THE TOP RING\u2019S TURNING POINT \u00b7 RATE \u00b7 HOURS TO THE LIMIT \u00b7 RINGS \u00b7 DEPOSITS \u00b7 DRAIN OIL \u00b7 OVERHAUL');
  ['UNIT', 'WEAR mm', '% LIMIT', 'RATE mm/kh', 'H TO LIMIT', 'RING', 'DEPOSITS', 'Fe mg/kg', 'BN', 'SINCE OH', 'RUNNING-IN', 'LAST INSP.'].forEach((h, j) => m.text([40, 90, 160, 225, 300, 370, 420, 490, 545, 590, 660, 770][j], 122, h, { cls: 'gnum' }));
  for (let k = 0; k < ME.z; k++) {
    const y = 146 + k * 24;
    m.text(40, y, `${k + 1}`, { cls: 'mid' });
    const w = m.dyn(90, y, (s) => fmt(U(s, k).wear, 2), { cls: 'note' }); m.on((s) => w.setAttribute('fill', U(s, k).wear > 0.9 * wearLimit() ? '#ff5c5c' : U(s, k).wear > 0.7 * wearLimit() ? '#ffb347' : '#c8d6e5'));
    m.dyn(160, y, (s) => `${fmt((U(s, k).wear / wearLimit()) * 100, 0)} %`, { cls: 'note' });
    const r = m.dyn(225, y, (s) => fmt(U(s, k).rate, 3), { cls: 'note' }); m.on((s) => r.setAttribute('fill', U(s, k).rate > CC.rateHigh ? '#ff5c5c' : U(s, k).rate > 2 * CC.rate0 ? '#ffb347' : '#c8d6e5'));
    m.dyn(300, y, (s) => (U(s, k).hToLimit > 99000 ? '-' : fmt(U(s, k).hToLimit, 0)), { cls: 'note' });
    const g = m.dyn(370, y, (s) => `${ringGrade(U(s, k))}${s.f['ring' + (k + 1)] > 0.4 ? ' broken' : ''}`, { cls: 'note' }); m.on((s) => g.setAttribute('fill', ringGrade(U(s, k)) === 'C' ? '#ff5c5c' : ringGrade(U(s, k)) === 'B' ? '#ffb347' : '#9bd64a'));
    m.dyn(420, y, (s) => (U(s, k).dep > 0.6 ? 'heavy' : U(s, k).dep > 0.3 ? 'moderate' : 'light'), { cls: 'note' });
    const fe = m.dyn(490, y, (s) => `${U(s, k).fe}`, { cls: 'note' }); m.on((s) => fe.setAttribute('fill', U(s, k).fe > CC.feLimit ? '#ff5c5c' : '#c8d6e5'));
    m.dyn(545, y, (s) => `${U(s, k).bn}`, { cls: 'note' });
    m.dyn(590, y, (s) => `${fmt(s.mt.h.me - U(s, k).lastOh, 0)} h`, { cls: 'note' });
    m.dyn(660, y, (s) => (U(s, k).runIn < 1 ? `${fmt(U(s, k).runIn * 100, 0)} % (\u2264${fmt(runInLoadMax(U(s, k).runIn) * 100, 0)} %)` : 'done'), { cls: 'note' });
    m.dyn(770, y, (s) => `${fmt(s.mt.h.me - U(s, k).lastInsp, 0)} h ago`, { cls: 'note' });
  }
  m.para(40, 291, (s) => `wear limit ${fmt(wearLimit(), 1)} mm (${fmt(CC.limitShare * 100, 1)} % of the ${ME.bore * 1000} mm bore, the simulator\u2019s own) \u00b7 lubrication wear factor ${fmt(s.lo.cylW, 2)} (1 = good) \u00b7 drain oil iron ${fmt(s.lo.drFe, 0)} mg/kg, residual BN ${fmt(s.lo.drBn, 0)} \u00b7 engine hours ${fmt(s.mt.h.me, 0)} \u00b7 hours scale \u00d7${X(s).scale}`, { cls: 'note' });
  m.dyn(40, 318, (s) => { const due = inspectionDue(s); return `scavenge port inspection due on: ${due.length ? 'units ' + due.join(', ') : 'none'} (every ${CC.inspEvery} h) \u00b7 inspections ${X(s).inspections}, drain oil samples ${X(s).samples} \u00b7 calliper ${X(s).calliperZeroed ? 'zero checked' : 'zero NOT checked'}${X(s).plan ? ` \u00b7 unit ${X(s).plan} planned for overhaul` : ''}`; }, { cls: 'note' });
  m.button(40, 334, 170, 26, 'CALLIPER ZERO', () => go('calzero', null, 'Liner wear calliper checked on the setting ring'), {}); m.button(216, 334, 220, 26, 'SCAVENGE PORT INSPECTION', () => go('inspect', null, 'Scavenge port inspection of all units'), { color: 'green' }); m.button(442, 334, 180, 26, 'DRAIN OIL SAMPLES', () => go('sample', null, 'Drain oil samples drawn from all units'), {});
  m.text(640, 352, 'PLAN OVERHAUL', { cls: 'gnum' }); for (let k = 1; k <= ME.z; k++) m.button(640 + (k - 1) * 38, 356, 34, 22, `${k}`, () => go('plan', k, `Unit ${k} planned for the piston overhaul`), { active: (s) => X(s).plan === k });
  m.text(40, 376, 'HOURS SCALE', { cls: 'gnum' }); [1, 10, 50].forEach((v, j) => m.button(130 + j * 60, 364, 54, 22, `\u00d7${v}`, () => go('scale', v, `Cylinder condition hours scale ${v}`), { active: (s) => X(s).scale === v }));
  // ---------------------------------------------------------------- the inspection records
  m.box(900, 90, 680, 300, 'THE LAST SCAVENGE PORT INSPECTION OF EACH UNIT \u00b7 CALLIPER READING \u00b7 RINGS \u00b7 LINER SURFACE \u00b7 DEPOSITS');
  ['UNIT', 'AT h', 'READING mm', 'RINGS', 'LINER', 'DEPOSITS'].forEach((h, j) => m.text([920, 970, 1040, 1150, 1230, 1340][j], 122, h, { cls: 'gnum' }));
  for (let k = 0; k < ME.z; k++) {
    const y = 146 + k * 24; m.text(920, y, `${k + 1}`, { cls: 'mid' });
    m.dyn(970, y, (s) => (U(s, k).insp ? `${U(s, k).insp.h}` : '-'), { cls: 'note' }); m.dyn(1040, y, (s) => (U(s, k).insp ? fmt(U(s, k).insp.wear, 2) : 'not inspected'), { cls: 'note' });
    m.dyn(1150, y, (s) => (U(s, k).insp ? `${U(s, k).insp.ring}${U(s, k).insp.broken ? ' BROKEN' : ''}` : '-'), { cls: 'note' }); m.dyn(1230, y, (s) => (U(s, k).insp ? U(s, k).insp.liner : '-'), { cls: 'note' }); m.dyn(1340, y, (s) => (U(s, k).insp ? U(s, k).insp.dep : '-'), { cls: 'note' });
  }
  m.dyn(920, 300, (s) => (X(s).lastSample ? `last drain oil samples at ${X(s).lastSample.h} h: iron ${X(s).lastSample.fe.join(' / ')} mg/kg, residual BN ${X(s).lastSample.bn.join(' / ')}` : 'no drain oil samples yet'), { cls: 'note' });
  m.text(920, 322, 'rings A free and bright, B worn, C worn out or stuck; the liner polished, corroded (low residual base number) or scuffed; the calliper read at the', { cls: 'note' });
  m.text(920, 338, 'top ring\u2019s turning point \u00b7 the piston overhaul (new rings, liner calibration) and the liner renewal are jobs of the maintenance page, with the', { cls: 'note' });
  m.text(920, 354, 'engine stopped, cooled, on the turning gear; each is followed by a day of running-in: the load programme below, the feed rate at 125 %', { cls: 'note' });
  m.dyn(920, 376, (s) => { const k = X(s).u.findIndex((u) => u.runIn < 1); if (k < 0) return 'no unit in its running-in'; const u = U(s, k); return `unit ${k + 1} running in: ${fmt(u.runIn * 100, 0)} % of the ${CC.runIn.hours} h, load allowed \u2264 ${fmt(runInLoadMax(u.runIn) * 100, 0)} %, engine load ${fmt(s.me.load || 0, 0)} %, feed setting ${s.lo.ri} % (${CC.runIn.feed} % wanted), above the programme ${fmt(u.runInViol, 1)} h${u.scuffed ? ' - SCUFFED' : ''}`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the trend
  m.box(20, 410, 860, 330, 'THE WEAR TREND OF THE SIX UNITS AGAINST THE ENGINE HOURS \u00b7 THE LIMIT \u00b7 (recorded every 50 scaled hours while running)');
  const x0 = 70, y0 = 700, w = 780, h = 250, lim = wearLimit();
  m.el('rect', { x: x0, y: y0 - h, width: w, height: h, fill: '#0b1620', stroke: '#2a3a4a' });
  for (let g = 0; g <= 4; g++) { const yy = y0 - (g / 4) * h; m.el('line', { x1: x0, y1: yy, x2: x0 + w, y2: yy, stroke: '#1d2b38' }); m.text(x0 - 34, yy + 4, fmt((lim * 1.1 * g) / 4, 1), { cls: 'note' }); }
  m.el('line', { x1: x0, y1: y0 - (lim / (lim * 1.1)) * h, x2: x0 + w, y2: y0 - (lim / (lim * 1.1)) * h, stroke: '#ff5c5c', 'stroke-dasharray': '5 4' }); m.text(x0 + 6, y0 - (lim / (lim * 1.1)) * h - 6, 'wear limit', { cls: 'note' });
  m.text(x0 + w / 2 - 50, y0 + 18, 'engine running hours', { cls: 'gnum' }); m.text(x0 - 56, y0 - h - 8, 'mm', { cls: 'gnum' });
  const COL = ['#35b8ff', '#9bd64a', '#ffb347', '#ff5c5c', '#c8d6e5', '#d58cff'];
  const paths = COL.map((c) => m.el('path', { d: '', fill: 'none', stroke: c, 'stroke-width': 1.5 }));
  const hLab = m.dyn(x0, y0 + 34, () => '', { cls: 'note' });
  m.on((s) => { const T = X(s).trend; if (T.length < 2) { paths.forEach((p) => p.setAttribute('d', '')); hLab.textContent = `${COL.map((c, k) => `unit ${k + 1}`).join(' \u00b7 ')} \u00b7 the trend fills as the engine runs (the hours scale speeds it up)`; return; } const h0 = T[0].h, h1 = Math.max(T[T.length - 1].h, h0 + 100); const Xh = (hh) => x0 + ((hh - h0) / (h1 - h0)) * w, Yw = (ww) => y0 - (Math.min(ww, lim * 1.1) / (lim * 1.1)) * h; paths.forEach((p, k) => p.setAttribute('d', T.map((e, i) => (i ? 'L' : 'M') + Xh(e.h).toFixed(1) + ' ' + Yw(e.w[k]).toFixed(1)).join(''))); hLab.textContent = `${h0} h to ${h1} h \u00b7 ` + COL.map((c, k) => `unit ${k + 1}`).join(' \u00b7 '); });
  COL.forEach((c, k) => { m.el('rect', { x: x0 + 90 * k, y: y0 + 40, width: 12, height: 4, fill: c }); });
  // ---------------------------------------------------------------- the log
  m.box(900, 410, 680, 330, 'THE LOG (inspections, samples, overhauls, the running-in, the alarms)');
  for (let r = 0; r < 16; r++) { const yy = 436 + r * 18; m.dyn(920, yy, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no entry' : ''; return `${clock(L[k].clock)}  ${L[k].text.slice(0, 100)}`; }, { cls: 'note' }); }
  return m;
}
