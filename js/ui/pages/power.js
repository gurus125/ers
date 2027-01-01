// Electrical power plant: main switchboard with synchronising panel, power management, emergency
// switchboard, shore connection and the consumer / starter list.
import { Mimic } from '../svg.js';
import { fmt, clamp } from '../../core/util.js';
import { MOTORS, FEEDERS, motorIds } from '../../core/plant.js';
import { EL, syncLamps } from '../../models/electrical.js';

const PHASE = { stop: 'STOPPED', start: 'STARTING', run: 'RUNNING', cool: 'COOLING DOWN', trip: 'TRIPPED' };
const wrap = (th) => (Math.atan2(Math.sin(th), Math.cos(th)) * 180) / Math.PI;

// ============================================================ main switchboard
export function msb(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Switchboard 450 V · 60 Hz', 'Three diesel generators 900 kW · synchronising panel · power management system');
  const BUSY = 150;
  // bus bar
  const bar = m.el('path', { d: `M40 ${BUSY} L1180 ${BUSY}`, class: 'pipe p-el' });
  m.on((s) => bar.setAttribute('class', 'pipe ' + (s.el.bus.live ? 'p-el' : 'p-eldead')));
  m.val(50, 95, { label: 'BUS VOLTAGE', fn: (s) => s.el.bus.v * EL.Vn, unit: 'V', dec: 0, w: 96, alarm: ['EL-VL', 'EL-VH'] });
  m.val(160, 95, { label: 'FREQUENCY', fn: (s) => s.el.bus.f, unit: 'Hz', dec: 2, w: 96, alarm: ['EL-FL', 'EL-FH'] });
  m.val(270, 95, { label: 'TOTAL LOAD', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 96 });
  m.val(380, 95, { label: 'CAPACITY ON LINE', fn: (s) => s.el.bus.cap + (s.el.tg.cb ? s.el.tg.p : 0), unit: 'kW', dec: 0, w: 110 });
  m.val(505, 95, { label: 'RESERVE', fn: (s) => Math.max(0, s.el.bus.cap + (s.el.tg.cb ? s.el.tg.p : 0) - s.el.bus.p), unit: 'kW', dec: 0, w: 96 });
  m.lamp(640, 106, { label: 'BLACK-OUT', fn: (s) => !s.el.bus.live, color: 'red', r: 9 });
  m.lamp(760, 106, { label: 'Non-essential 1 tripped', fn: (s) => !s.el.ne1, color: 'amber' });
  m.lamp(940, 106, { label: 'Non-essential 2 tripped', fn: (s) => !s.el.ne2, color: 'amber' });
  m.button(1100, 92, 80, 28, 'RESET NE', () => { sim.set('el.ne1', 1, null); sim.set('el.ne2', 1, null); sim.log('ACTION Non-essential consumer breakers reset', 'action'); });

  // generator panels
  for (let i = 0; i < 3; i++) {
    const x = 40 + i * 385, g = (s) => s.el.gen[i], cxb = x + 180;
    m.box(x, 250, 360, 620, '');
    m.text(x + 16, 276, `DIESEL GENERATOR ${i + 1}`, { cls: 'mid' });
    // breaker and feeder line
    const ln1 = m.el('path', { d: `M${cxb} ${BUSY} L${cxb} 178`, class: 'pipe p-el' }), ln2 = m.el('path', { d: `M${cxb} 222 L${cxb} 250`, class: 'pipe p-el' });
    const cbr = m.el('rect', { x: cxb - 22, y: 178, width: 44, height: 44, rx: 4, class: 'btnbody' });
    const cbt = m.text(cxb, 205, 'ACB', { anchor: 'middle', cls: 'btnlabel' });
    m.on((s) => {
      const G = g(s);
      ln1.setAttribute('class', 'pipe ' + (s.el.bus.live ? 'p-el' : 'p-eldead')); ln2.setAttribute('class', 'pipe ' + (G.v > 0.5 ? 'p-el' : 'p-eldead'));
      cbr.setAttribute('class', 'btnbody ' + (G.cb ? 'active red' : 'active green')); cbt.textContent = G.cb ? 'CLOSED' : 'OPEN';
    });
    m.dyn(x + 344, 276, (s) => PHASE[g(s).phase] + (g(s).unload ? ' · UNLOADING' : ''), { anchor: 'end', cls: 'note' });
    m.dyn(x + 16, 296, (s) => (g(s).trip ? 'TRIP: ' + g(s).trip : ''), { cls: 'state-bad' });
    m.gauge(x + 70, 370, 50, { min: 0, max: 1200, ticks: 12, labelEvery: 3, label: 'kW', fn: (s) => g(s).p, zones: [[0, 765, 'g'], [765, 900, 'y'], [900, 1200, 'r']] });
    m.gauge(x + 180, 370, 50, { min: 55, max: 65, ticks: 10, label: 'Hz', dec: 2, fn: (s) => g(s).n * EL.fn, zones: [[59.5, 60.5, 'g']] });
    m.gauge(x + 290, 370, 50, { min: 0, max: 500, ticks: 10, label: 'V', fn: (s) => g(s).v * EL.Vn, zones: [[430, 470, 'g']] });
    m.val(x + 16, 455, { label: 'Current', fn: (s) => g(s).i, unit: 'A', dec: 0, w: 100 });
    m.val(x + 130, 455, { label: 'Reactive', fn: (s) => g(s).q, unit: 'kVAr', dec: 0, w: 100 });
    m.val(x + 244, 455, { label: 'Power factor', fn: (s) => g(s).pf, dec: 2, w: 100, unit: '' });
    m.dyn(x + 344, 451, (s) => { const G = g(s); return Math.hypot(G.p, G.q) < 6 ? '' : G.p < -5 ? 'REVERSE' : G.q >= 0 ? 'lag' : 'LEAD'; }, { anchor: 'end', cls: 'note' });
    const W = 76, col = (n) => x + 16 + 84 * n;
    m.val(col(0), 505, { label: 'Engine speed', fn: (s) => g(s).n * 720, unit: 'rpm', dec: 0, w: W });
    m.val(col(1), 505, { label: 'Fuel rack', fn: (s) => (g(s).rack / (1 + EL.fric)) * 100, unit: '%', dec: 0, w: W });
    m.val(col(2), 505, { label: 'Charge air', fn: (s) => g(s).pCa || 0, unit: 'bar', dec: 2, w: W });
    m.val(col(3), 505, { label: 'Ch. air temp', fn: (s) => g(s).tCa ?? s.env.tER, unit: '°C', dec: 0, w: W, alarm: `DG${i + 1}-CA-TH` });
    m.val(col(0), 555, { label: 'LO pressure', fn: (s) => g(s).pLo, unit: 'bar', w: W, alarm: `DG${i + 1}-LO-PL` });
    m.val(col(1), 555, { label: 'LO inlet', fn: (s) => g(s).tLo, unit: '°C', dec: 0, w: W, alarm: `DG${i + 1}-LO-TH` });
    m.val(col(2), 555, { label: 'CW outlet', fn: (s) => g(s).tHt, unit: '°C', dec: 0, w: W, alarm: `DG${i + 1}-HT-TH` });
    m.val(col(3), 555, { label: 'Exh. cylinders', fn: (s) => g(s).tExh, unit: '°C', dec: 0, w: W, alarm: `DG${i + 1}-EXH-TH` });
    // engine control
    m.text(x + 16, 606, 'ENGINE', { cls: 'vlabel' });
    m.dyn(x + 344, 606, (s) => `${g(s).hours.toFixed(0)} running hours`, { anchor: 'end', cls: 'note' });
    m.button(x + 16, 612, 76, 34, 'START', () => { const r = sim.gen(i, 'start'); if (r) ui.toast(`DG${i + 1}: ${r}`, 'bad'); }, { active: (s) => g(s).phase === 'start' || g(s).phase === 'run', color: 'green' });
    m.button(x + 98, 612, 76, 34, 'STOP', () => sim.gen(i, 'stop'), { active: (s) => g(s).phase === 'cool' || g(s).unload, color: 'amber' });
    m.button(x + 180, 612, 76, 34, 'RESET', () => sim.gen(i, 'reset'), { active: (s) => !!g(s).trip, color: 'red' });
    m.lamp(x + 280, 629, { label: 'Ready', fn: (s) => g(s).phase === 'run' && g(s).v > 0.95 && !g(s).cb, color: 'green' });
    // breaker control
    m.text(x + 16, 668, 'CIRCUIT BREAKER', { cls: 'vlabel' });
    m.button(x + 16, 674, 76, 34, 'CLOSE', () => { const r = sim.gen(i, 'close'); if (r) ui.toast(`DG${i + 1} ACB: ${r}`, 'bad'); }, { active: (s) => g(s).cb, color: 'red' });
    m.button(x + 98, 674, 76, 34, 'OPEN', () => sim.gen(i, 'open'), { active: (s) => !g(s).cb, color: 'green' });
    m.button(x + 180, 674, 90, 34, 'AUTO SYNC', () => sim.gen(i, 'sync'), { active: (s) => g(s).syncReq, color: 'amber' });
    m.button(x + 276, 674, 68, 34, 'SCOPE', () => sim.set('el.syncSel', i, null), { active: (s) => s.el.syncSel === i });
    // governor / AVR
    m.text(x + 16, 730, 'GOVERNOR SPEED SETTING', { cls: 'vlabel' });
    m.button(x + 16, 736, 76, 32, '▼ LOWER', () => { sim.set(`el.gen.${i}.ref`, +clamp(g(sim.s).ref - 0.002, 0.95, 1.08).toFixed(4), null); sim.log(`ACTION DG${i + 1} governor LOWER`, 'action'); });
    m.button(x + 98, 736, 76, 32, '▲ RAISE', () => { sim.set(`el.gen.${i}.ref`, +clamp(g(sim.s).ref + 0.002, 0.95, 1.08).toFixed(4), null); sim.log(`ACTION DG${i + 1} governor RAISE`, 'action'); });
    m.val(x + 190, 741, { fn: (s) => g(s).ref * EL.fn, unit: 'Hz', dec: 2, w: 86 });
    m.text(x + 284, 757, 'no-load', { cls: 'note' });
    m.text(x + 16, 790, 'AVR VOLTAGE SETTING', { cls: 'vlabel' });
    m.button(x + 16, 796, 76, 32, '▼ LOWER', () => { sim.set(`el.gen.${i}.vref`, +clamp(g(sim.s).vref - 0.004, 0.9, 1.1).toFixed(4), null); sim.log(`ACTION DG${i + 1} AVR LOWER`, 'action'); });
    m.button(x + 98, 796, 76, 32, '▲ RAISE', () => { sim.set(`el.gen.${i}.vref`, +clamp(g(sim.s).vref + 0.004, 0.9, 1.1).toFixed(4), null); sim.log(`ACTION DG${i + 1} AVR RAISE`, 'action'); });
    m.val(x + 190, 801, { fn: (s) => g(s).vref * EL.Vn, unit: 'V', dec: 0, w: 86 });
    // PMS mode
    m.button(x + 16, 838, 76, 26, 'AUTO', () => sim.set(`el.gen.${i}.mode`, 'auto', `DG${i + 1} PMS mode`), { active: (s) => g(s).mode === 'auto', color: 'green' });
    m.button(x + 98, 838, 76, 26, 'MANUAL', () => sim.set(`el.gen.${i}.mode`, 'man', `DG${i + 1} PMS mode`), { active: (s) => g(s).mode !== 'auto', color: 'amber' });
    m.text(x + 190, 856, 'Priority', { cls: 'note' });
    [1, 2, 3].forEach((p) => m.button(x + 240 + (p - 1) * 36, 838, 32, 26, String(p), () => {
      const gs = sim.s.el.gen, old = gs[i].prio, other = gs.findIndex((q) => q.prio === p);
      if (other >= 0 && other !== i) sim.set(`el.gen.${other}.prio`, old, null);
      sim.set(`el.gen.${i}.prio`, p, `DG${i + 1} start priority`);
    }, { active: (s) => g(s).prio === p }));
  }

  // synchronising panel
  const sx = 1210;
  m.box(sx, 80, 360, 420, 'SYNCHRONISING PANEL');
  const cx = sx + 180, cy = 260, R = 92;
  m.el('circle', { cx, cy, r: R + 8, class: 'gbezel' }); m.el('circle', { cx, cy, r: R, class: 'gface' });
  for (let a = 0; a < 360; a += 30) { const r = (a * Math.PI) / 180; m.el('line', { x1: cx + Math.sin(r) * (R - 10), y1: cy - Math.cos(r) * (R - 10), x2: cx + Math.sin(r) * R, y2: cy - Math.cos(r) * R, class: 'gtick' }); }
  m.el('path', { d: `M${cx - Math.sin(0.35) * (R - 4)} ${cy - Math.cos(0.35) * (R - 4)} A${R - 4} ${R - 4} 0 0 1 ${cx + Math.sin(0.35) * (R - 4)} ${cy - Math.cos(0.35) * (R - 4)}`, class: 'gzone z-g' });
  m.text(cx - 58, cy + 6, 'SLOW', { cls: 'gnum', anchor: 'middle' }); m.text(cx + 58, cy + 6, 'FAST', { cls: 'gnum', anchor: 'middle' });
  m.text(cx - 40, cy - 22, '↶', { anchor: 'middle', size: 18 }); m.text(cx + 40, cy - 22, '↷', { anchor: 'middle', size: 18 });
  const needle = m.el('path', { d: `M-4 0 L0 ${-(R - 14)} L4 0 Z`, class: 'gneedle' }); m.el('circle', { cx, cy, r: 6, class: 'ghub' });
  const sel = (s) => (s.el.syncSel >= 0 ? s.el.gen[s.el.syncSel] : null);
  const act = (s) => { const g = sel(s); return g && g.phase === 'run' && !g.cb && g.v > 0.5 && s.el.bus.live ? g : null; };
  const scope = (s) => s.el.scopeOk !== 0;                    // the instrument itself may be defective
  m.on((s) => { const g = scope(s) ? act(s) : null; needle.setAttribute('transform', `translate(${cx} ${cy}) rotate(${g ? wrap(g.th) : scope(s) ? 180 : 97})`); needle.style.opacity = g ? 1 : 0.25; });
  // synchronising lamps (one dark, two bright): L1 across the same phase, L2 and L3 cross-connected.
  // They work without the synchroscope: close when L1 is dark and the other two are equally bright.
  const lampAt = [[sx + 320, 232], [sx + 302, 262], [sx + 338, 262]].map(([x, y], k) => {
    m.el('circle', { cx: x, cy: y, r: 10, class: 'gbezel' });
    const c = m.el('circle', { cx: x, cy: y, r: 8, fill: '#ffd27a' });
    m.text(x, y + 23, 'L' + (k + 1), { anchor: 'middle', cls: 'devlabel' });
    return c;
  });
  m.text(sx + 320, 212, 'SYNC LAMPS', { anchor: 'middle', cls: 'devlabel' });
  m.on((s) => { const g = act(s), b = g ? syncLamps(g, s.el.bus) : [0, 0, 0]; lampAt.forEach((c, k) => { c.style.opacity = (0.08 + 0.92 * b[k]).toFixed(2); }); });
  m.dyn(sx + 16, 120, (s) => (s.el.syncSel >= 0 ? `Incoming: DG${s.el.syncSel + 1}` : 'Select incoming generator (SCOPE)'), { cls: 'mid' });
  m.lamp(sx + 290, 180, { label: 'SYNC', fn: (s) => { const g = scope(s) ? act(s) : null; return g && Math.abs(wrap(g.th)) < 12; }, color: 'green', r: 10 });
  m.val(sx + 16, 395, { label: 'Δ Frequency', fn: (s) => { const g = act(s); return g ? (g.n - s.el.bus.n) * EL.fn : 0; }, unit: 'Hz', dec: 2, w: 100 });
  m.val(sx + 130, 395, { label: 'Δ Voltage', fn: (s) => { const g = act(s); return g ? (g.v - s.el.bus.v) * EL.Vn : 0; }, unit: 'V', dec: 0, w: 100 });
  m.val(sx + 244, 395, { label: 'Phase angle', fn: (s) => { const g = scope(s) ? act(s) : null; return g ? wrap(g.th) : 0; }, unit: '°', dec: 0, w: 100 });
  m.dyn(sx + 180, 372, (s) => (scope(s) ? '' : 'SYNCHROSCOPE DEFECTIVE - use the lamps'), { anchor: 'middle', cls: 'state-bad' });
  m.text(sx + 16, 448, 'Set the incoming governor so the pointer turns slowly', { cls: 'note' });
  m.text(sx + 16, 464, 'in the FAST direction; close the ACB just before 12 o\'clock.', { cls: 'note' });
  m.text(sx + 16, 480, 'Closing out of phase trips breakers - risk of black-out.', { cls: 'note' });
  m.button(sx + 16, 132, 94, 26, 'SCOPE OFF', () => sim.set('el.syncSel', -1, null));

  // PMS
  m.box(sx, 520, 360, 350, 'POWER MANAGEMENT SYSTEM');
  m.button(sx + 16, 550, 100, 34, 'PMS AUTO', () => sim.set('el.pms.auto', 1, 'Power management AUTO'), { active: (s) => s.el.pms.auto, color: 'green' });
  m.button(sx + 122, 550, 100, 34, 'PMS MANUAL', () => sim.set('el.pms.auto', 0, 'Power management MANUAL'), { active: (s) => !s.el.pms.auto, color: 'amber' });
  m.text(sx + 16, 612, 'Minimum generators on line', { cls: 'note' });
  [1, 2, 3].forEach((n) => m.button(sx + 190 + (n - 1) * 40, 594, 36, 28, String(n), () => sim.set('el.pms.minGens', n, 'PMS minimum generators'), { active: (s) => s.el.pms.minGens === n }));
  [['sym', 'ISOCHRONOUS'], ['asym', 'ASYMMETRIC'], ['droop', 'DROOP']].forEach(([k, n], i) => m.button(sx + 16 + i * 112, 656, 106, 26, n, () => sim.set('el.pms.share', k, 'PMS load sharing mode'), { active: (s) => (s.el.pms.share || 'sym') === k, color: 'green' }));
  m.lamp(sx + 250, 567, { label: 'SG', fn: (s) => s.el.sg.cb, color: 'green' }); m.lamp(sx + 305, 567, { label: 'TG', fn: (s) => s.el.tg.cb, color: 'green' });
  m.dyn(sx + 16, 644, (s) => { const p = s.el.pms; return p.starting >= 0 ? `Starting stand-by generator DG${p.starting + 1}` : p.hiT > 1 ? `High load: start in ${fmt(Math.max(0, 15 - p.hiT), 0)} s` : p.loT > 5 ? 'Low load: stop timer running' : 'Load within limits'; }, { cls: 'mid' });
  ['Start: load above 85 % for 15 s, or 100 % at once', 'Stop: remaining sets below 60 % for 5 min', 'Black-out: stand-by set starts, closes on the dead bus;', 'essential pumps restart sequentially',
    'Preferential trip at 100 % current: NE1 5 s, NE2 10 s', 'Protection relays: settings and tests on the', 'Insulation & protection page'].forEach((t, i) => m.text(sx + 16, 704 + i * 17, t, { cls: 'note' }));
  m.dyn(sx + 16, 840, (s) => `Fuel: ${s.fo.dgSel ? 'HFO' : 'MDO'} · start air ${fmt(s.air.pDg, 1)} bar · 24 V DC ${s.el.ctl24 ? 'OK' : 'LOST'}`, { cls: 'note' });
  return m;
}

// ============================================================ emergency switchboard & shore
export function esb(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Emergency Switchboard, Shore Connection & Distribution', 'One-line diagram');
  const live = (el, on) => el.setAttribute('class', 'pipe ' + (on ? 'p-el' : 'p-eldead'));
  const cb = (x, y, label, state, click) => {
    const r = m.el('rect', { x: x - 20, y: y - 20, width: 40, height: 40, rx: 4, class: 'btnbody click' });
    const t = m.text(x, y + 4, '', { anchor: 'middle', cls: 'btnlabel' });
    m.text(x + 28, y + 4, label, { cls: 'devlabel' });
    m.on((s) => { const c = state(s); r.setAttribute('class', 'btnbody click active ' + (c ? 'red' : 'green')); t.textContent = c ? 'ON' : 'OFF'; });
    if (click) r.addEventListener('click', click);
  };
  // MSB bus
  const b1 = m.el('path', { d: 'M60 300 L1000 300', class: 'pipe p-el' }); m.text(60, 322, 'MAIN SWITCHBOARD 450 V', { cls: 'eqlabel' });
  const b2 = m.el('path', { d: 'M1120 300 L1540 300', class: 'pipe p-el' }); m.text(1120, 322, 'EMERGENCY SWITCHBOARD 450 V', { cls: 'eqlabel' });
  const tie1 = m.el('path', { d: 'M1000 300 L1040 300', class: 'pipe p-el' }), tie2 = m.el('path', { d: 'M1080 300 L1120 300', class: 'pipe p-el' });
  cb(1060, 300, '', (s) => s.el.tie, () => sim.edg('tie')); m.text(1060, 345, 'BUS TIE', { cls: 'devlabel', anchor: 'middle' });
  m.on((s) => { live(b1, s.el.bus.live); live(b2, s.el.esb.live); live(tie1, s.el.bus.live); live(tie2, s.el.esb.live); });
  // generators
  for (let i = 0; i < 3; i++) {
    const x = 140 + i * 170;
    const l = m.el('path', { d: `M${x} 300 L${x} 150`, class: 'pipe p-el' }); m.on((s) => live(l, s.el.gen[i].v > 0.5));
    cb(x, 225, '', (s) => s.el.gen[i].cb, null);
    m.el('circle', { cx: x, cy: 130, r: 26, class: 'pbody' }); m.text(x, 135, 'G' + (i + 1), { anchor: 'middle', cls: 'mid' });
    m.val(x + 36, 120, { fn: (s) => s.el.gen[i].p, unit: 'kW', dec: 0, w: 84 });
  }
  m.text(110, 90, 'generator controls: Main switchboard page', { cls: 'note' });
  // shore
  const sl = m.el('path', { d: 'M700 300 L700 150', class: 'pipe p-el' }); m.on((s) => live(sl, s.el.shore.avail));
  cb(700, 225, 'Shore breaker', (s) => s.el.shore.cb, () => {
    const s = sim.s, sh = s.el.shore;
    if (sh.cb) { sim.set('el.shore.cb', 0, 'Shore connection breaker OPEN'); return; }
    if (!sh.avail) return ui.toast('Shore supply not available (cable not connected)', 'bad');
    if (s.el.gen.some((g) => g.cb)) return ui.toast('Interlocked: open all generator breakers first (no parallel running with shore)', 'bad');
    sim.set('el.shore.cb', 1, 'Shore connection breaker CLOSED');
  });
  m.box(625, 80, 150, 70, 'SHORE CONNECTION'); m.dyn(700, 125, (s) => (s.el.shore.avail ? '440 V 60 Hz available' : 'not connected'), { anchor: 'middle', cls: 'note' });
  m.val(795, 100, { label: 'Shore load', fn: (s) => s.el.shore.p, unit: 'kW', dec: 0, w: 96 }); m.text(795, 145, `max ${EL.shorePr} kW`, { cls: 'note' });
  // EDG
  const el2 = m.el('path', { d: 'M1330 300 L1330 150', class: 'pipe p-el' }); m.on((s) => live(el2, s.el.edg.phase === 'run'));
  m.text(1300, 229, 'EDG breaker', { cls: 'devlabel', anchor: 'end' });
  cb(1330, 225, '', (s) => s.el.edg.cb, () => sim.edg(sim.s.el.edg.cb ? 'open' : 'close'));
  m.el('circle', { cx: 1330, cy: 130, r: 26, class: 'pbody' }); m.text(1330, 135, 'EG', { anchor: 'middle', cls: 'mid' });
  m.box(1400, 70, 170, 190, 'EMERGENCY GENERATOR');
  m.dyn(1485, 108, (s) => ({ stop: 'STOPPED', start: 'STARTING', run: 'RUNNING' }[s.el.edg.phase] || s.el.edg.phase), { anchor: 'middle', cls: 'mid' });
  m.button(1412, 120, 70, 30, 'START', () => sim.edg('start'), { active: (s) => s.el.edg.phase !== 'stop', color: 'green' });
  m.button(1488, 120, 70, 30, 'STOP', () => sim.edg('stop'));
  m.button(1412, 156, 146, 30, 'AUTO STAND-BY', () => sim.edg('auto'), { active: (s) => s.el.edg.auto, color: 'green' });
  m.val(1412, 215, { label: 'Load', fn: (s) => s.el.edg.p, unit: 'kW', dec: 0, w: 70 }); m.val(1488, 215, { label: 'Fuel tank', fn: (s) => s.el.edg.fuel * 100, unit: '%', dec: 0, w: 70 });
  m.text(1120, 345, `${EL.edgPr} kW · auto start 5 s after loss of the main bus`, { cls: 'note' }); m.text(1120, 358, 'engine: page "Emergency generator"', { cls: 'note' });
  m.val(1120, 380, { label: 'ESB voltage', fn: (s) => s.el.esb.v * EL.Vn, unit: 'V', dec: 0, w: 96 }); m.val(1230, 380, { label: 'ESB load', fn: (s) => s.el.esb.p, unit: 'kW', dec: 0, w: 96 });
  m.text(1340, 372, 'Fed from', { cls: 'note' }); m.dyn(1340, 396, (s) => ({ msb: 'MAIN SWBD', edg: 'EM. GENERATOR', none: '— DEAD —' }[s.el.esb.src] || s.el.esb.src), { cls: 'mid' });
  m.val(1120, 435, { label: '24 V DC battery', fn: (s) => s.el.batt * 100, unit: '%', dec: 0, w: 96, alarm: 'EL-24V' });
  m.lamp(1245, 446, { label: 'Control voltage healthy', fn: (s) => s.el.ctl24 });
  // feeder groups
  const grp = (x, y, w, title, ids, busKey, extra, cols = 2) => {
    const cw = (w - 20) / cols, nch = Math.floor((cw - 74) / 5.9);
    m.box(x, y, w, 34 + Math.ceil(ids.length / cols) * 20 + 8, title);
    ids.forEach((id, k) => {
      const D = MOTORS[id] || FEEDERS[id], col = k % cols, row = Math.floor(k / cols), xx = x + 16 + col * cw, yy = y + 44 + row * 20;
      m.lamp(xx, yy, { r: 5, fn: MOTORS[id] ? (s) => s.m[id].on : (s) => (busKey === 'esb' ? s.el.esb.live : s.el.bus.live && (!extra || extra(s))), color: 'green' });
      const t = m.text(xx + 12, yy + 4, D.name.length > nch ? D.name.slice(0, nch - 1) + '…' : D.name, { cls: 'devlabel' });
      if (MOTORS[id]) { t.classList.add('click'); t.addEventListener('click', () => ui.motorPopup(id)); const tt = m.el('title', {}, t); tt.textContent = D.name; }
      m.text(xx + cw - 22, yy + 4, D.kW + ' kW', { cls: 'devlabel', anchor: 'end' });
    });
  };
  const all = motorIds(sim.s);
  const ess = all.filter((id) => MOTORS[id].bus !== 'esb' && !MOTORS[id].ne), ne1 = all.filter((id) => MOTORS[id].ne === 1), ne2 = all.filter((id) => MOTORS[id].ne === 2), em = all.filter((id) => MOTORS[id].bus === 'esb');
  grp(40, 500, 760, 'ESSENTIAL CONSUMERS (MSB)', [...ess, 'light'], 'msb', null, 3);
  grp(820, 500, 380, 'NON-ESSENTIAL GROUP 1', [...ne1, 'galley'], 'msb', (s) => s.el.ne1, 2);
  grp(820, 610, 380, 'NON-ESSENTIAL GROUP 2', [...ne2, 'deck'], 'msb', (s) => s.el.ne2, 1);
  grp(1220, 500, 350, 'EMERGENCY SWITCHBOARD CONSUMERS', [...em, 'nav', 'emlt'], 'esb', null, 1);
  const f0 = m.el('path', { d: 'M420 300 L420 500', class: 'pipe p-el thin' }), f1 = m.el('path', { d: 'M900 300 L900 500', class: 'pipe p-el thin' }), f2 = m.el('path', { d: 'M960 300 L960 470 L1210 470 L1210 660 L1200 660', class: 'pipe p-el thin' });
  m.on((s) => { live(f0, s.el.bus.live); live(f1, s.el.bus.live && s.el.ne1); live(f2, s.el.bus.live && s.el.ne2); });
  const pe = m.el('path', { d: 'M1500 300 L1500 500', class: 'pipe p-el thin' }); m.on((s) => live(pe, s.el.esb.live));
  m.lamp(805, 400, { label: 'NE1 breaker', fn: (s) => s.el.ne1 }); m.lamp(975, 430, { label: 'NE2 breaker', fn: (s) => s.el.ne2 });
  m.button(1220, 740, 150, 30, 'RESET NE TRIPS', () => { sim.set('el.ne1', 1, null); sim.set('el.ne2', 1, null); sim.log('ACTION Non-essential consumer breakers reset', 'action'); });
  m.text(1220, 790, 'Click a consumer name to open its starter.', { cls: 'note' }); m.text(1220, 808, 'Lamp = running / energised.', { cls: 'note' });
  return m;
}
