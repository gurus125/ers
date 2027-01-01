// Generator engines: fuel at the engine (supply, duplex filter, pressure after it, leakage), nozzle cooling oil,
// turbocharger lubrication and turbine, main bearings. One drawing per set, chosen with the buttons; the three
// sets side by side below.
import { Mimic } from '../svg.js';
import { DGF } from '../../models/dgfuel.js';
import { fmt } from '../../core/util.js';

const PHASE = { stop: 'stopped', start: 'starting', run: 'running', cool: 'running down', trip: 'shut down' };

export function dgeng(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Generator Engines: Fuel, Nozzle Cooling, Turbocharger, Bearings', `Published bands: fuel after the filter ${DGF.fo.normMdo} bar on MDO, ${DGF.fo.normHfo} bar on HFO (alarm ${DGF.fo.pAl}) · nozzle cooling oil 3–5 bar (alarm ${DGF.nz.pAl}) · turbocharger oil 1.3–2.2 bar (alarm ${DGF.tc.pAl}) · main bearings 75–85 °C (alarm ${DGF.brg.al}) · exhaust before turbocharger 440–490 °C (alarm ${DGF.exh.al})`);
  const sel = { i: 0 };
  const G = (i) => (s) => s.el.gen[i], Y = (i) => (s) => s.dgf.g[i];
  for (let i = 0; i < 3; i++) m.button(24 + i * 78, 74, 70, 26, `DG${i + 1}`, () => { sel.i = i; }, { active: () => sel.i === i, color: 'green' });
  m.dyn(270, 92, (s) => { const g = G(sel.i)(s), y = Y(sel.i)(s); return `DG${sel.i + 1}: ${PHASE[g.phase] || g.phase}${g.cb ? ` on load ${fmt(g.p, 0)} kW` : ''} · fuel ${s.fo.dgSel ? 'HFO from the circulation loop' : 'MDO'} · ${y.lim < 0.99 ? `INJECTION PUMPS SHORT OF FUEL: load limited to ${fmt(y.lim * 100, 0)} %` : 'fuel supply normal'}`; }, { cls: 'mid' });

  const layers = [];
  for (let i = 0; i < 3; i++) {
    const k = i + 1, g = G(i), y = Y(i), nz = (s) => s.dgf.g[i].nz, tc = (s) => s.dgf.g[i].tc;
    m.layer = m.el('g', {}, m.svg); layers.push(m.layer);
    // ------------------------------------------------------------------ fuel at the engine
    const ax = 20, ay = 112;
    m.box(ax, ay, 640, 470, `DG${k} · FUEL AT THE ENGINE`);
    m.lamp(ax + 30, ay + 54, { label: 'MDO: generator diesel oil pump', fn: (s) => !s.fo.dgSel, color: 'green' });
    m.lamp(ax + 30, ay + 78, { label: 'HFO: main engine circulation loop', fn: (s) => !!s.fo.dgSel, color: 'amber' });
    m.pump(ax + 60, ay + 150, 'dgdop', { label: 'DIESEL OIL PUMP', ly: 32, r: 15 });
    m.button(ax + 110, ay + 104, 60, 24, 'AUTO', () => sim.set('dgf.dopAuto', 1, 'Generator diesel oil pump AUTO'), { active: (s) => !!s.dgf.dopAuto, color: 'green' });
    m.button(ax + 176, ay + 104, 60, 24, 'MAN', () => sim.set('dgf.dopAuto', 0, 'Generator diesel oil pump MANUAL'), { active: (s) => !s.dgf.dopAuto, color: 'amber' });
    m.text(ax + 250, ay + 113, 'AUTO: runs while the selector stands on MDO', { cls: 'note' }); m.text(ax + 250, ay + 128, '(fed from the emergency switchboard)', { cls: 'note' });
    m.pipe([[ax + 75, ay + 150], [ax + 290, ay + 150], [ax + 290, ay + 250]], 'fo', (s) => y(s).pSup > 0.5);
    for (const side of [0, 1]) {
      const fx = ax + 260 + side * 70;
      m.el('rect', { x: fx, y: ay + 250, width: 50, height: 70, rx: 4, class: 'eq' });
      m.bar(fx + 6, ay + 256, 14, 58, { fn: (s) => y(s).dirt[side], min: 0, max: 1, warn: (s) => y(s).dirt[side] > 0.4 });
      m.lamp(fx + 36, ay + 264, { fn: (s) => y(s).side === side, color: 'green', r: 6 });
      m.text(fx + 25, ay + 335, side ? 'SIDE B' : 'SIDE A', { cls: 'devlabel', anchor: 'middle' });
    }
    m.text(ax + 300, ay + 242, 'DUPLEX FUEL FILTER', { cls: 'devlabel' });
    m.button(ax + 255, ay + 352, 120, 26, 'CHANGE OVER', () => sim.set(`dgf.g.${i}.side`, sim.s.dgf.g[i].side ? 0 : 1, `DG${k} duplex fuel filter changed over`), { active: () => false });
    m.pipe([[ax + 380, ay + 285], [ax + 450, ay + 285]], 'fo', (s) => y(s).pFo > 0.5 && g(s).n > 0.3);
    m.box(ax + 450, ay + 250, 95, 70, 'ENGINE', { cls: 'dark' });
    m.dyn(ax + 497, ay + 300, (s) => `${fmt(y(s).leakRate, 1)} l/h leak-off`, { cls: 'note', anchor: 'middle' });
    m.pipe([[ax + 497, ay + 320], [ax + 497, ay + 366]], 'fo', (s) => y(s).leakRate > 0, { thin: true });
    m.el('rect', { x: ax + 455, y: ay + 366, width: 85, height: 34, rx: 4, class: 'eq' }); m.text(ax + 497, ay + 387, 'LEAKAGE UNIT', { cls: 'devlabel', anchor: 'middle' });
    m.lamp(ax + 560, ay + 383, { label: 'FLOAT', fn: (s) => (s.dga ? s.dga.g[i].leak >= 0.5 : false), color: 'red', r: 6 });
    m.val(ax + 30, ay + 220, { label: 'Pressure before filter', fn: (s) => y(s).pSup, unit: 'bar', w: 110 });
    m.val(ax + 30, ay + 270, { label: 'Diff. pressure', fn: (s) => y(s).dp, unit: 'bar', dec: 2, w: 110, alarm: `DG${k}-FO-DP` });
    m.val(ax + 30, ay + 320, { label: 'After filter (engine)', fn: (s) => y(s).pFo, unit: 'bar', w: 110, alarm: `DG${k}-FO-PL` });
    m.val(ax + 30, ay + 370, { label: 'Viscosity at the engine', fn: (s) => y(s).visc, unit: 'cSt', dec: 1, w: 110 });
    m.text(ax + 160, ay + 395, 'bars: dirt collected by each element', { cls: 'note' });
    m.text(ax + 30, ay + 430, `Published: after the filter ${DGF.fo.normMdo} bar on MDO, ${DGF.fo.normHfo} bar on HFO, alarm ${DGF.fo.pAl} bar`, { cls: 'note' });
    m.text(ax + 30, ay + 448, `Short of fuel below ${DGF.fo.short} bar (load limited), starved below ${DGF.fo.starve} bar`, { cls: 'note' });
    m.text(ax + 30, ay + 464, 'On HFO the pressure must hold the hot fuel from gasifying (published remark)', { cls: 'note' });
    // ------------------------------------------------------------------ nozzle cooling
    const bx = 680, by = 112;
    m.box(bx, by, 420, 230, `DG${k} · NOZZLE COOLING OIL`);
    m.val(bx + 16, by + 60, { label: 'Oil inlet pressure', fn: (s) => nz(s).p, unit: 'bar', w: 110, alarm: `DG${k}-NZ-PL` });
    m.val(bx + 146, by + 60, { label: 'Nozzle tip', fn: (s) => nz(s).tip, unit: '°C', dec: 0, w: 110 });
    m.val(bx + 276, by + 60, { label: 'Thermostat open', fn: (s) => nz(s).tv * 100, unit: '%', dec: 0, w: 110 });
    m.text(bx + 16, by + 118, 'CARBON TRUMPETS', { cls: 'vlabel' }); m.bar(bx + 16, by + 124, 170, 12, { fn: (s) => nz(s).trumpet, min: 0, max: 1, horiz: true, warn: (s) => nz(s).trumpet > 0.3 });
    m.text(bx + 216, by + 118, 'COLD CORROSION', { cls: 'vlabel' }); m.bar(bx + 216, by + 124, 170, 12, { fn: (s) => nz(s).corr, min: 0, max: 1, horiz: true, warn: (s) => nz(s).corr > 0.3 });
    m.dyn(bx + 16, by + 160, (s) => (g(s).n < 0.3 ? 'engine stopped' : nz(s).tip > DGF.nz.hot ? `TIP HOT: above ${DGF.nz.hot} °C carbon trumpets grow` : nz(s).tip < DGF.nz.cold ? `TIP COLD: below ${DGF.nz.cold} °C the tip corrodes` : `tip held near ${DGF.nz.set} °C by the thermostat`), { cls: 'state-warn' });
    m.text(bx + 16, by + 184, `Oil from the engine system (published 3–5 bar, alarm ${DGF.nz.pAl})`, { cls: 'note' });
    m.text(bx + 16, by + 200, 'Tip cool enough at high load, warm enough at low load', { cls: 'note' });
    m.text(bx + 16, by + 216, 'Trumpets spoil the spray: exhaust and consumption up', { cls: 'note' });
    // ------------------------------------------------------------------ turbocharger
    const cx = 680, cy = 352;
    m.box(cx, cy, 420, 230, `DG${k} · TURBOCHARGER`);
    m.val(cx + 16, cy + 60, { label: 'Oil inlet pressure', fn: (s) => tc(s).p, unit: 'bar', dec: 2, w: 110, alarm: `DG${k}-TC-PL` });
    m.val(cx + 146, cy + 60, { label: 'Bearing', fn: (s) => tc(s).tBrg, unit: '°C', dec: 0, w: 110, alarm: `DG${k}-TC-TH` });
    m.val(cx + 276, cy + 60, { label: 'Speed', fn: (s) => tc(s).n, unit: 'rpm', dec: 0, w: 110 });
    m.val(cx + 16, cy + 112, { label: 'Exhaust before TC', fn: (s) => tc(s).tIn, unit: '°C', dec: 0, w: 110, alarm: `DG${k}-EXH-TC` });
    m.val(cx + 146, cy + 112, { label: 'after TC', fn: (s) => g(s).tTc ?? 0, unit: '°C', dec: 0, w: 110 });
    m.val(cx + 276, cy + 112, { label: 'Charge air', fn: (s) => g(s).pCa || 0, unit: 'bar', dec: 2, w: 110 });
    m.text(cx + 16, cy + 164, 'TURBINE FOULING', { cls: 'vlabel' }); m.bar(cx + 16, cy + 170, 170, 12, { fn: (s) => Math.min(tc(s).foul + (s.f[`dg_tcfoul${k}`] || 0), 1), min: 0, max: 1, horiz: true, warn: (s) => tc(s).foul + (s.f[`dg_tcfoul${k}`] || 0) > 0.5 });
    m.button(cx + 216, cy + 160, 180, 26, 'DRY CLEANING ON LOAD', () => sim.set('mt.req', `start:dgtcc${k}`, `DG${k} turbine dry cleaning requested`), { active: (s) => s.mt.jobs.some((j) => j.id === `dgtcc${k}`), color: 'amber' });
    m.dyn(cx + 16, cy + 200, (s) => `Orifice from the engine oil system (1.3–2.2 bar, alarm ${DGF.tc.pAl}) · ${tc(s).cleaned} cleaning${tc(s).cleaned === 1 ? '' : 's'}`, { cls: 'note' });
    // ------------------------------------------------------------------ main bearings
    const dx = 1120, dy = 112;
    m.box(dx, dy, 460, 470, `DG${k} · MAIN BEARINGS`);
    const bxx = dx + 24, byy = dy + 60, bh = 300, t0 = 40, t1 = 120, Yb = (t) => byy + bh - (bh * Math.min(Math.max(t, t0), t1)) / (t1 - t0) + (bh * t0) / (t1 - t0);
    m.el('rect', { x: bxx, y: byy, width: 412, height: bh, class: 'barbg' });
    for (const t of [60, 80, 100]) { m.el('line', { x1: bxx, x2: bxx + 412, y1: Yb(t), y2: Yb(t), stroke: '#1f2b37' }); m.text(bxx + 408, Yb(t) - 3, String(t), { cls: 'gnum', anchor: 'end' }); }
    m.el('line', { x1: bxx, x2: bxx + 412, y1: Yb(DGF.brg.al), y2: Yb(DGF.brg.al), stroke: '#ff5a4d', 'stroke-dasharray': '5 4' });
    const bars = [], nums = [], N = DGF.brg.spread.length;
    for (let j = 0; j < N; j++) {
      const cxj = bxx + 12 + j * 50;
      bars.push(m.el('rect', { x: cxj, y: Yb(t0), width: 30, height: 0, rx: 2, fill: '#34d17a' }));
      nums.push(m.text(cxj + 15, byy + bh + 18, '', { anchor: 'middle', cls: 'mid' }));
      m.text(cxj + 15, byy + bh + 36, 'MB ' + (j + 1), { anchor: 'middle', cls: 'devlabel' });
    }
    m.on((s) => { const b = y(s).brg; for (let j = 0; j < N; j++) { const v = b[j] ?? 0; bars[j].setAttribute('y', Yb(v)); bars[j].setAttribute('height', Math.max(0, byy + bh - Yb(v))); bars[j].setAttribute('fill', v > DGF.brg.al ? '#ff5d5d' : v > 88 ? '#ffb347' : '#34d17a'); nums[j].textContent = fmt(v, 0); } });
    m.text(bxx, dy + 440, '75–85 °C at full load (published), alarm 95; a hot bearing warms before its mist', { cls: 'note' });
  }
  m.layer = m.svg;
  m.on(() => layers.forEach((l, i) => l.setAttribute('display', sel.i === i ? '' : 'none')));

  // ------------------------------------------------------------------ the three sets and the clean leak tank
  m.box(20, 600, 1560, 285, 'THE THREE SETS · CLEAN LEAK FUEL');
  for (let i = 0; i < 3; i++) {
    const k = i + 1, g = G(i), y = Y(i), ox = 36 + i * 440, W = 80;
    m.dyn(ox, 640, (s) => `DG${k} · ${PHASE[g(s).phase] || g(s).phase}${g(s).cb ? ` · ${fmt(g(s).p, 0)} kW` : ''}${g(s).trip ? ' · ' + g(s).trip : ''}`, { cls: 'mid', w: 424 });
    const row = (yy, items) => items.forEach(([label, fn, unit, dec, alarm], j) => m.val(ox + j * 84, yy, { label, fn, unit, dec, w: W, alarm }));
    row(672, [['Fuel after filter', (s) => y(s).pFo, 'bar', 1, `DG${k}-FO-PL`], ['Filter dp', (s) => y(s).dp, 'bar', 2, `DG${k}-FO-DP`], ['Nozzle oil', (s) => y(s).nz.p, 'bar', 1, `DG${k}-NZ-PL`], ['TC oil', (s) => y(s).tc.p, 'bar', 2, `DG${k}-TC-PL`], ['TC bearing', (s) => y(s).tc.tBrg, '°C', 0, `DG${k}-TC-TH`]]);
    row(730, [['Hottest MB', (s) => Math.max(...y(s).brg), '°C', 0, `DG${k}-BRG-TH`], ['Exh. before TC', (s) => y(s).tc.tIn, '°C', 0, `DG${k}-EXH-TC`], ['Nozzle tip', (s) => y(s).nz.tip, '°C', 0], ['Trumpets', (s) => y(s).nz.trumpet * 100, '%', 0], ['Fouling', (s) => Math.min(y(s).tc.foul + (s.f[`dg_tcfoul${k}`] || 0), 1) * 100, '%', 0]]);
    m.dyn(ox, 790, (s) => `filter side ${y(s).side ? 'B' : 'A'} · load limit ${fmt(y(s).lim * 100, 0)} % · leak-off ${fmt(y(s).leakRate, 1)} l/h`, { cls: 'note' });
  }
  m.tank(1360, 630, 90, 110, { label: 'CLEAN LEAK', kind: 'fo', level: (s) => s.dgf.leakTank, text: (s) => `${fmt(s.dgf.leakTank * DGF.leak.tank * 1000, 0)} l` });
  m.button(1460, 650, 110, 30, 'TO SERVICE TANK', () => sim.valve('dgLeakXfer', (sim.s.v.dgLeakXfer || 0) > 0 ? 0 : 1, 'Clean leak fuel transfer to the diesel oil service tank'), { active: (s) => (s.v.dgLeakXfer || 0) > 0, color: 'amber' });
  m.text(1360, 760, 'hot-box waste goes to the sludge tank', { cls: 'note' });
  m.text(1360, 778, `${DGF.leak.pump} l/min, no separation needed`, { cls: 'note' });
  m.text(36, 860, 'Published: the bands and set points named; the sizes, times and the rest are typical values or the simulator\'s own.', { cls: 'note' });
  return m;
}
