// Main operating panel of the electronically controlled main engine: running mode and firing pressure limit, the
// adjustments of each cylinder (injection timing, fuel index, exhaust valve closing), the cylinder pressure
// measurement and the auto-tuning; the firing pressures of the six cylinders against their mean and the limit.
import { Mimic } from '../svg.js';
import { MOP, sensorOffset, pmaxDeviation } from '../../models/mop.js';
import { ME } from '../../models/mainengine.js';
import { fmt } from '../../core/util.js';

export function mop(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, z = MOP.z;
  const btn = m.button.bind(m);                           // the panel in use must be alive: otherwise its buttons do nothing (page "Engine control system")
  m.button = (x, y, w, h, label, fn, o) => btn(x, y, w, h, label, () => { const e = sim.s.ecs; if (e && !e.mopOk) return ui.toast('No main operating panel available: take the other panel on the page "Engine control system"', 'bad'); fn(); }, o);
  m.dyn(1180, 40, (s) => (!s.ecs ? '' : s.ecs.mopOk ? `MOP-${['A', 'B'][s.ecs.mopSel]} in use` : 'NO OPERATING PANEL AVAILABLE'), { cls: 'mid' });
  m.title('ME-C Operating Panel: Engine Adjustments, Cylinder Pressure, Auto-tuning', `Injection and exhaust valve timing set by the control system · firing pressure limit ${ME.pMaxLim} bar · the measurement reads the online sensors on the cylinder covers · the auto-tuning moves the timing of each cylinder towards the mean firing pressure`);
  const M = (s) => s.mop, P = (s) => s.mop.pmi, sens = (s, i) => s.me.cyl[i].pmax + sensorOffset(s, i);
  const adj = (key, i, d, max, label) => () => { const v = +Math.max(-max, Math.min(max, (sim.s.mop[key][i] || 0) + d)).toFixed(1); sim.set(`mop.${key}.${i}`, v, `ME cylinder ${i + 1} ${label} ${v > 0 ? '+' : ''}${v}`); };
  // ------------------------------------------------------------------ running mode, limit, auto-tuning
  m.box(20, 90, 480, 150, 'RUNNING MODE · FIRING PRESSURE LIMIT · AUTO-TUNING');
  m.button(36, 120, 130, 30, 'FUEL ECONOMY', () => sim.set('mop.mode', 'economy', 'ME running mode FUEL ECONOMY'), { active: (s) => M(s).mode === 'economy', color: 'green' });
  m.button(172, 120, 130, 30, 'EMISSION', () => sim.set('mop.mode', 'emission', 'ME running mode EMISSION (injection retarded, lower firing pressure)'), { active: (s) => M(s).mode === 'emission', color: 'amber' });
  m.dyn(316, 140, (s) => `limit ${fmt(ME.pMaxLim + (MOP.modes[M(s).mode] || MOP.modes.economy).lim + M(s).pmaxOff, 0)} bar`, { cls: 'mid' });
  m.text(36, 172, 'LIMIT OFFSET', { cls: 'vlabel' });
  m.button(36, 178, 40, 26, '−5', () => sim.set('mop.pmaxOff', Math.max(MOP.pmaxOffMin, sim.s.mop.pmaxOff - 5), 'ME firing pressure limit offset'), { active: () => false });
  m.button(82, 178, 40, 26, '+5', () => sim.set('mop.pmaxOff', Math.min(0, sim.s.mop.pmaxOff + 5), 'ME firing pressure limit offset'), { active: () => false });
  m.dyn(130, 196, (s) => `${M(s).pmaxOff} bar`, { cls: 'mid' });
  m.button(200, 178, 100, 26, 'AUTO-TUNING', () => sim.set('mop.auto', sim.s.mop.auto ? 0 : 1, sim.s.mop.auto ? 'ME auto-tuning OFF' : 'ME auto-tuning ON'), { active: (s) => !!M(s).auto, color: 'green' });
  m.dyn(316, 196, (s) => (M(s).auto ? `on · ${M(s).tunes} adjustment${M(s).tunes === 1 ? '' : 's'}` : 'off'), { cls: 'mid' });
  m.dyn(36, 226, (s) => (M(s).lastTune ? 'last: ' + M(s).lastTune : 'the auto-tuning acts every five minutes above 50 % load, half a degree at a time'), { cls: 'note' });
  // ------------------------------------------------------------------ cylinder pressure measurement
  m.box(520, 90, 1060, 150, 'CYLINDER PRESSURE MEASUREMENT (PMI)');
  m.button(536, 120, 110, 30, 'MEASURE', () => sim.set('mop.pmi.req', 1, 'ME cylinder pressure measurement requested'), { active: (s) => P(s).t > 0, color: 'amber' });
  m.dyn(660, 140, (s) => (P(s).t > 0 ? `measuring… ${fmt(P(s).t, 0)} s of ${MOP.measure}` : P(s).done ? `measured at ${fmt(P(s).load, 0)} % load, ${fmt((s.t - P(s).at) / 60, 0)} min ago · pmax mean ${fmt(P(s).mean, 1)} bar · pcomp mean ${fmt(P(s).meanC, 1)} bar` : 'no measurement yet (engine on load above 20 %)'), { cls: 'mid' });
  for (let i = 0; i < z; i++) {
    const x = 536 + i * 172;
    m.text(x, 172, `CYL ${i + 1}`, { cls: 'vlabel' });
    m.dyn(x, 190, (s) => (P(s).done ? `pmax ${fmt(P(s).pmax[i], 1)} · pcomp ${fmt(P(s).pcomp[i], 1)}` : '—'), { cls: 'note' });
    m.dyn(x, 206, (s) => (P(s).done ? `dev ${P(s).dev[i] > 0 ? '+' : ''}${fmt(P(s).dev[i], 1)} bar · exh ${fmt(P(s).texh[i], 0)} °C` : ''), { cls: 'note' });
    m.dyn(x, 222, (s) => (P(s).done ? `proposal ${P(s).prop[i] > 0 ? '+' : ''}${fmt(P(s).prop[i], 1)}° timing` : ''), { cls: 'note' });
  }
  // ------------------------------------------------------------------ adjustments per cylinder
  m.box(20, 260, 1560, 330, 'ENGINE ADJUSTMENTS PER CYLINDER · LIVE READINGS FROM THE ONLINE SENSORS');
  for (let i = 0; i < z; i++) {
    const x = 40 + i * 258;
    m.text(x, 296, `CYLINDER ${i + 1}`, { cls: 'mid' });
    m.val(x, 312, { label: 'pmax', fn: (s) => sens(s, i), unit: 'bar', dec: 1, w: 74 });
    m.val(x + 82, 312, { label: 'pcomp', fn: (s) => s.me.cyl[i].pcomp, unit: 'bar', dec: 1, w: 74 });
    m.val(x + 164, 312, { label: 'exhaust', fn: (s) => s.me.cyl[i].texh, unit: '°C', dec: 0, w: 74 });
    const row = (y, label, key, step, max) => {
      m.text(x, y, label, { cls: 'vlabel' });
      m.button(x, y + 6, 34, 24, '−', adj(key, i, -step, max, label.toLowerCase()), { active: () => false });
      m.dyn(x + 74, y + 23, (s) => `${M(s)[key][i] > 0 ? '+' : ''}${fmt(M(s)[key][i], 1)}${key === 'idx' ? ' %' : '°'}`, { cls: 'mid', anchor: 'middle' });
      m.button(x + 112, y + 6, 34, 24, '+', adj(key, i, step, max, label.toLowerCase()), { active: () => false });
    };
    row(364, 'INJECTION TIMING', 'tim', 0.5, MOP.timMax);
    row(420, 'FUEL INDEX', 'idx', 1, MOP.idxMax);
    row(476, 'EXHAUST VALVE', 'ev', 0.5, MOP.evMax);
    m.button(x + 160, 476 + 6, 72, 24, 'RESET', () => { sim.set(`mop.tim.${i}`, 0, null); sim.set(`mop.idx.${i}`, 0, null); sim.set(`mop.ev.${i}`, 0, `ME cylinder ${i + 1} adjustments reset`); }, { active: () => false });
    m.dyn(x, 540, (s) => { const f = s.f[`fiva${i + 1}`]; const d = sens(s, i) - s.me.cyl.reduce((a, c, j) => a + sens(s, j), 0) / z; return s.me.load > MOP.loadMin && Math.abs(d) > MOP.devAl ? `DEVIATION ${d > 0 ? '+' : ''}${fmt(d, 1)} bar` : ''; }, { cls: 'state-warn' });
  }
  m.text(40, 570, `Timing: earlier (+) raises the firing pressure (up to the limit) and the efficiency, later (−) lowers it and heats the exhaust · index: fuel of the cylinder · exhaust valve: earlier closing (+) raises the compression pressure · offsets ±${MOP.timMax}° / ±${MOP.idxMax} % / ±${MOP.evMax}°`, { cls: 'note' });
  // ------------------------------------------------------------------ firing pressures
  m.box(20, 610, 1560, 275, 'FIRING PRESSURES OF THE SIX CYLINDERS · MEAN · LIMIT · DEVIATION ALARM BAND');
  const bx = 60, by = 650, bw = 1400, bh = 160, p0 = 100, p1 = 170, Y = (p) => by + bh - (bh * Math.min(Math.max(p, p0), p1 - p0 + p0) - bh * p0) / (p1 - p0);
  m.el('rect', { x: bx, y: by, width: bw, height: bh, class: 'barbg' });
  for (const p of [110, 130, 150]) { m.el('line', { x1: bx, x2: bx + bw, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(bx + bw - 4, Y(p) - 3, String(p), { cls: 'gnum', anchor: 'end' }); }
  const limLine = m.el('line', { x1: bx, x2: bx + bw, y1: Y(ME.pMaxLim), y2: Y(ME.pMaxLim), stroke: '#ff5a4d', 'stroke-dasharray': '5 4' });
  const meanLine = m.el('line', { x1: bx, x2: bx + bw, y1: Y(p0), y2: Y(p0), stroke: '#35b8ff', 'stroke-width': 1.5 });
  const band = m.el('rect', { x: bx, y: Y(p0), width: bw, height: 0, fill: '#35b8ff', opacity: 0.08 });
  const bars = [], nums = [];
  for (let i = 0; i < z; i++) {
    const cx = bx + 60 + i * 230;
    bars.push(m.el('rect', { x: cx, y: Y(p0), width: 90, height: 0, rx: 2, fill: '#34d17a' }));
    nums.push(m.text(cx + 45, by + bh + 18, '', { anchor: 'middle', cls: 'mid' }));
    m.text(cx + 45, by + bh + 36, 'CYL ' + (i + 1), { anchor: 'middle', cls: 'devlabel' });
  }
  m.on((s) => {
    const v = s.me.cyl.map((c, i) => sens(s, i)), mean = v.reduce((a, b) => a + b, 0) / z, lim = ME.pMaxLim + (MOP.modes[M(s).mode] || MOP.modes.economy).lim + M(s).pmaxOff;
    limLine.setAttribute('y1', Y(lim)); limLine.setAttribute('y2', Y(lim)); meanLine.setAttribute('y1', Y(mean)); meanLine.setAttribute('y2', Y(mean));
    band.setAttribute('y', Y(mean + MOP.devAl)); band.setAttribute('height', Math.max(0, Y(mean - MOP.devAl) - Y(mean + MOP.devAl)));
    for (let i = 0; i < z; i++) { const p = v[i]; bars[i].setAttribute('y', Y(p)); bars[i].setAttribute('height', Math.max(0, by + bh - Y(p))); bars[i].setAttribute('fill', s.me.load > MOP.loadMin && Math.abs(p - mean) > MOP.devAl ? '#ff5d5d' : p > lim + MOP.pmaxHi ? '#ffb347' : '#34d17a'); nums[i].textContent = fmt(p, 1); }
  });
  m.dyn(bx, by + bh + 60, (s) => `load ${fmt(s.me.load, 0)} % · deviation ${fmt(pmaxDeviation(s), 1)} bar (alarm ${MOP.devAl} above ${MOP.loadMin} % load) · the sensors are read as they are: a sensor reading high shows a cylinder that is not there`, { cls: 'note' });
  return m;
}
