// Auxiliaries of the generator engines: sump, pumps, cooler, thermostat and duplex filter of the lubricating oil;
// jacket cooling water with thermostat, HT/LT cooler, expansion tank and preheater; charge air cooler and air
// filter; fuel leak-off tank; crankcase oil mist. One drawing per set, chosen with the buttons; all three below.
import { Mimic } from '../svg.js';
import { DGA, DGE_NORM, oilVisc, dgStandbyBlock } from '../../models/dgaux.js';
import { DGE } from '../../models/electrical.js';
import { fmt } from '../../core/util.js';

const PHASE = { stop: 'stopped', start: 'starting', run: 'running', cool: 'running down', trip: 'shut down' };

export function dgaux(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Generator Engine Auxiliaries: Lubricating Oil, Cooling Water, Charge Air', `Wet sump ${fmt(DGA.sump * 1000, 0)} l · engine-driven pumps · thermostats set at ${DGA.lo.t} °C (oil) and ${DGA.ht.t} °C (water) · preheater ${fmt(DGA.ht.preheat / 1000, 0)} kW · the published normal bands: LO ${DGE_NORM.pLo} bar and ${DGE_NORM.tLo} °C, water ${DGE_NORM.tHt} °C`);
  const sel = { i: 0 };
  const G = (i) => (s) => s.el.gen[i], X = (i) => (s) => s.dga.g[i];
  for (let i = 0; i < 3; i++) m.button(24 + i * 78, 74, 70, 26, `DG${i + 1}`, () => { sel.i = i; }, { active: () => sel.i === i, color: 'green' });
  m.dyn(270, 92, (s) => { const g = G(sel.i)(s), x = X(sel.i)(s); const b = dgStandbyBlock(s, sel.i); return `DG${sel.i + 1}: ${PHASE[g.phase] || g.phase}${g.cb ? ` on load ${fmt(g.p, 0)} kW` : ''} · ${g.hours.toFixed(0)} running hours · ${x.coldStarts} cold start${x.coldStarts === 1 ? '' : 's'}${g.phase === 'stop' ? (b ? ' · NOT READY AS STAND-BY: ' + b : ' · ready as stand-by') : ''}`; }, { cls: 'mid' });

  const layers = [];
  for (let i = 0; i < 3; i++) {
    const k = i + 1, g = G(i), x = X(i), h = (s) => s.dga.g[i].ht, c = (s) => s.dga.g[i].ca;
    m.layer = m.el('g', {}, m.svg); layers.push(m.layer);
    // ------------------------------------------------------------------ lubricating oil
    const ax = 20, ay = 112;
    m.box(ax, ay, 760, 470, `DG${k} · LUBRICATING OIL`);
    m.tank(ax + 30, ay + 44, 110, 100, { label: 'LO STORAGE', kind: 'lo', level: (s) => s.dga.store, text: (s) => `${fmt(s.dga.store * DGA.store, 1)} m³` });
    m.pipe([[ax + 85, ay + 144], [ax + 85, ay + 300]], 'lo', (s) => (s.v[`dgLoFill${k}`] || 0) > 0 && s.dga.store > 0 && x(s).sump < 1.05);
    m.button(ax + 100, ay + 190, 96, 26, 'TOP UP', () => sim.valve(`dgLoFill${k}`, (sim.s.v[`dgLoFill${k}`] || 0) > 0 ? 0 : 1, `DG${k} sump filling valve`), { active: (s) => (s.v[`dgLoFill${k}`] || 0) > 0, color: 'amber' });
    m.text(ax + 100, ay + 234, `${DGA.fill} l/min by gravity`, { cls: 'note' });
    m.tank(ax + 30, ay + 300, 150, 120, { label: 'SUMP', kind: 'lo', level: (s) => x(s).sump, text: (s) => `${fmt(x(s).sump * 100, 0)} % · ${fmt(x(s).sump * DGA.sump * 1000, 0)} l`, text2: (s) => `${fmt(x(s).tLo, 0)} °C` });
    // engine-driven pump, cooler, filter, engine
    m.pipe([[ax + 180, ay + 390], [ax + 230, ay + 390]], 'lo', (s) => x(s).qPump > 1);
    const pg = m.el('g', { transform: `translate(${ax + 250} ${ay + 390})` });
    m.el('circle', { r: 17, class: 'pbody' }, pg); m.el('path', { d: 'M-8 -12 L16 0 L-8 12 Z', class: 'psym' }, pg);
    m.text(ax + 250, ay + 424, 'ENGINE-DRIVEN', { cls: 'devlabel', anchor: 'middle' }); m.dyn(ax + 250, ay + 438, (s) => `${fmt(x(s).qPump, 0)} m³/h`, { cls: 'note', anchor: 'middle' });
    m.pipe([[ax + 268, ay + 390], [ax + 284, ay + 390], [ax + 284, ay + 325], [ax + 300, ay + 325]], 'lo', (s) => x(s).qPump > 1);
    m.hx(ax + 300, ay + 300, 90, 50, 'LO COOLER');
    m.dyn(ax + 345, ay + 290, (s) => `thermostat ${fmt(x(s).tv * 100, 0)} % to cooler`, { cls: 'note', anchor: 'middle' });
    m.dyn(ax + 345, ay + 380, (s) => `${fmt(x(s).qLo / 1000, 0)} kW to LT water`, { cls: 'note', anchor: 'middle' });
    m.pipe([[ax + 390, ay + 325], [ax + 470, ay + 325]], 'lo', (s) => x(s).qPump > 1);
    // duplex filter
    for (const side of [0, 1]) {
      const fx = ax + 480 + side * 70;
      m.el('rect', { x: fx, y: ay + 290, width: 50, height: 70, rx: 4, class: 'eq' });
      m.bar(fx + 6, ay + 296, 14, 58, { fn: (s) => x(s).dirt[side], min: 0, max: 1, warn: (s) => x(s).dirt[side] > 0.4 });
      m.lamp(fx + 36, ay + 304, { fn: (s) => x(s).side === side, color: 'green', r: 6 });
      m.text(fx + 25, ay + 375, side ? 'SIDE B' : 'SIDE A', { cls: 'devlabel', anchor: 'middle' });
    }
    m.text(ax + 530, ay + 282, 'DUPLEX FILTER', { cls: 'devlabel', anchor: 'middle' });
    m.button(ax + 480, ay + 392, 120, 26, 'CHANGE OVER', () => sim.set(`dga.g.${i}.side`, sim.s.dga.g[i].side ? 0 : 1, `DG${k} duplex LO filter changed over`), { active: () => false });
    m.text(ax + 480, ay + 436, 'bars: dirt collected by each element', { cls: 'note' });
    m.pipe([[ax + 600, ay + 325], [ax + 650, ay + 325]], 'lo', (s) => x(s).qPump > 1);
    m.box(ax + 650, ay + 290, 95, 80, 'ENGINE', { cls: 'dark' });
    m.pipe([[ax + 700, ay + 370], [ax + 700, ay + 460], [ax + 105, ay + 460], [ax + 105, ay + 420]], 'lo', (s) => x(s).qPump > 1);
    // pre-lubricating pump on the sump
    m.pump(ax + 250, ay + 452, `dgpl${k}`, { label: 'PRE-LUB. PUMP', lx: 72, ly: 4, r: 14 });
    m.button(ax + 400, ay + 440, 60, 24, 'AUTO', () => sim.set(`el.gen.${i}.pl`, 1, `DG${k} pre-lubricating pump AUTO`), { active: (s) => !!g(s).pl, color: 'green' });
    m.button(ax + 466, ay + 440, 60, 24, 'OFF', () => sim.set(`el.gen.${i}.pl`, 0, `DG${k} pre-lubricating pump OFF`), { active: (s) => !g(s).pl, color: 'amber' });
    // readings
    const W = 100, r1 = ay + 60, r2 = ay + 130;
    m.val(ax + 200, r1, { label: 'Pump pressure', fn: (s) => x(s).pPump, unit: 'bar', w: W });
    m.val(ax + 315, r1, { label: 'Filter diff. pressure', fn: (s) => x(s).dp, unit: 'bar', dec: 2, w: W, alarm: `DG${k}-LO-DP` });
    m.val(ax + 430, r1, { label: 'Engine inlet pressure', fn: (s) => g(s).pLo, unit: 'bar', w: W, alarm: `DG${k}-LO-PL` });
    m.val(ax + 545, r1, { label: 'Oil temperature', fn: (s) => x(s).tLo, unit: '°C', dec: 0, w: W, alarm: `DG${k}-LO-TH` });
    m.val(ax + 660, r1, { label: 'Viscosity now', fn: (s) => oilVisc(x(s).tLo) * (1 - 0.6 * x(s).dil), unit: 'cSt', dec: 0, w: W });
    m.val(ax + 200, r2, { label: 'Sump level', fn: (s) => x(s).sump * 100, unit: '%', dec: 0, w: W, alarm: [`DG${k}-LO-LL`, `DG${k}-LO-LH`] });
    m.val(ax + 315, r2, { label: 'Consumption', fn: (s) => (x(s).cons * 86400) / 0.9, unit: 'l/d', dec: 1, w: W });
    m.val(ax + 430, r2, { label: 'Hours since renewal', fn: (s) => x(s).oilH, unit: 'h', dec: 0, w: W });
    m.val(ax + 545, r2, { label: 'Pre-lubrication', fn: (s) => (g(s).phase === 'stop' || g(s).phase === 'trip' ? g(s).pLo : 0), unit: 'bar', dec: 2, w: W, alarm: `DG${k}-PL-PL` });
    m.dyn(ax + 752, r2 + 38, (s) => (x(s).sump < DGA.sumpMin ? 'PUMP DRAWING AIR' : x(s).tLo < 40 && g(s).n > 0.3 ? 'cold oil: regulating valve limiting' : ''), { cls: 'state-warn', anchor: 'end' });
    m.text(ax + 200, ay + 190, `Regulating valve ${DGA.pump.pReg} bar · SAE 40: ${fmt(oilVisc(40), 0)} cSt at 40 °C, ${fmt(oilVisc(100), 0)} at 100 °C · alarm ${DGE.loAl}, stop ${DGE.loSd} bar · filter alarm ${DGA.filt.dpAl} bar`, { cls: 'note' });
    m.text(ax + 200, ay + 210, 'Thin oil, a dirty element or hot oil lower the pressure at the engine; a level that rises is fuel in the sump', { cls: 'note' });
    // ------------------------------------------------------------------ jacket cooling water
    const bx = 800, by = 112;
    m.box(bx, by, 500, 470, `DG${k} · JACKET COOLING WATER`);
    m.tank(bx + 30, by + 44, 90, 100, { label: 'EXPANSION', kind: 'fw', level: (s) => h(s).exp, text: (s) => `${fmt(h(s).exp * 100, 0) } %` });
    m.button(bx + 130, by + 60, 96, 26, 'MAKE-UP', () => sim.valve(`dgExpFill${k}`, (sim.s.v[`dgExpFill${k}`] || 0) > 0 ? 0 : 1, `DG${k} expansion tank make-up valve`), { active: (s) => (s.v[`dgExpFill${k}`] || 0) > 0, color: 'amber' });
    m.text(bx + 130, by + 104, `make-up ${DGA.exp.fill} l/min`, { cls: 'note' });
    m.pipe([[bx + 75, by + 144], [bx + 75, by + 250]], 'fw', (s) => h(s).exp > 0.02);
    m.box(bx + 30, by + 250, 110, 90, 'ENGINE', { cls: 'dark' });
    m.dyn(bx + 85, by + 300, (s) => `${fmt(h(s).tHt, 0)} °C out`, { cls: 'mid', anchor: 'middle' });
    m.pipe([[bx + 140, by + 280], [bx + 200, by + 280]], 'fw', (s) => g(s).n > 0.3);
    const hp = m.el('g', { transform: `translate(${bx + 218} ${by + 280})` });
    m.el('circle', { r: 17, class: 'pbody' }, hp); m.el('path', { d: 'M-8 -12 L16 0 L-8 12 Z', class: 'psym' }, hp);
    m.text(bx + 218, by + 316, 'ENGINE-DRIVEN', { cls: 'devlabel', anchor: 'middle' });
    m.pipe([[bx + 236, by + 280], [bx + 252, by + 280], [bx + 252, by + 215], [bx + 270, by + 215]], 'fw', (s) => g(s).n > 0.3);
    m.hx(bx + 270, by + 190, 90, 50, 'HT / LT COOLER');
    m.dyn(bx + 315, by + 180, (s) => `thermostat ${fmt(h(s).tv * 100, 0)} % to cooler`, { cls: 'note', anchor: 'middle' });
    m.pipe([[bx + 360, by + 215], [bx + 440, by + 215], [bx + 440, by + 360], [bx + 85, by + 360], [bx + 85, by + 340]], 'fw', (s) => g(s).n > 0.3);
    m.pipe([[bx + 385, by + 190], [bx + 385, by + 160]], 'sw', (s) => s.lt.flow > 20 && !!s.v.ltDg, { thin: true });
    m.dyn(bx + 395, by + 165, (s) => `LT water ${fmt(s.lt.tSup, 0)} °C`, { cls: 'note' });
    // preheater on the engine
    m.pump(bx + 218, by + 400, `dgph${k}`, { label: 'PREHEATER', ly: 32, r: 14, sym: 'M', symText: 'H' });
    m.pipe([[bx + 85, by + 400], [bx + 204, by + 400]], 'fw', (s) => s.m[`dgph${k}`].on);
    m.pipe([[bx + 85, by + 340], [bx + 85, by + 400]], 'fw', (s) => s.m[`dgph${k}`].on);
    m.button(bx + 290, by + 386, 60, 24, 'AUTO', () => sim.set(`dga.g.${i}.ht.ph`, 1, `DG${k} jacket water preheater AUTO`), { active: (s) => !!h(s).ph, color: 'green' });
    m.button(bx + 356, by + 386, 60, 24, 'OFF', () => sim.set(`dga.g.${i}.ht.ph`, 0, `DG${k} jacket water preheater OFF`), { active: (s) => !h(s).ph, color: 'amber' });
    m.dyn(bx + 290, by + 432, (s) => (s.m[`dgph${k}`].on ? `heating ${fmt(h(s).qPh / 1000, 0)} kW` : h(s).ph ? `AUTO: on below ${DGA.ht.phOn} °C, off above ${DGA.ht.phOff} °C` : 'preheater off'), { cls: 'note' });
    m.val(bx + 260, by + 60, { label: 'Water outlet', fn: (s) => h(s).tHt, unit: '°C', dec: 0, w: 100, alarm: [`DG${k}-HT-TH`, `DG${k}-HT-TL`] });
    m.val(bx + 380, by + 60, { label: 'Heat to the cooler', fn: (s) => h(s).q / 1000, unit: 'kW', dec: 0, w: 100 });
    m.val(bx + 260, by + 116, { label: 'Expansion tank', fn: (s) => h(s).exp * 100, unit: '%', dec: 0, w: 100, alarm: `DG${k}-EXP-LL` });
    m.val(bx + 380, by + 116, { label: 'Cold starts', fn: (s) => x(s).coldStarts, unit: '', dec: 0, w: 100 });
    m.dyn(bx + 16, by + 460, (s) => (h(s).exp <= 0.02 ? 'TANK EMPTY: the pump draws air, the engine overheats' : g(s).phase === 'stop' && h(s).tHt < DGA.ht.stbyLow ? h(s).warming ? `cold, preheater warming the set towards ${DGA.ht.phOff} °C: ready above ${DGA.ht.stbyLow} °C` : `cold: below ${DGA.ht.stbyLow} °C a stand-by set is not ready` : ''), { cls: 'state-warn' });
    // ------------------------------------------------------------------ charge air, fuel, crankcase
    const cx = 1320, cy = 112;
    m.box(cx, cy, 260, 470, `DG${k} · CHARGE AIR · FUEL · CRANKCASE`);
    m.val(cx + 16, cy + 60, { label: 'Charge air', fn: (s) => g(s).pCa || 0, unit: 'bar', dec: 2, w: 108 });
    m.val(cx + 136, cy + 60, { label: 'after the cooler', fn: (s) => c(s).tCa, unit: '°C', dec: 0, w: 108, alarm: `DG${k}-CA-TH` });
    m.val(cx + 16, cy + 112, { label: 'Exhaust after cyl.', fn: (s) => g(s).tExh, unit: '°C', dec: 0, w: 108, alarm: `DG${k}-EXH-TH` });
    m.val(cx + 136, cy + 112, { label: 'after the turbocharger', fn: (s) => g(s).tTc ?? 0, unit: '°C', dec: 0, w: 108 });
    m.text(cx + 16, cy + 164, 'AIR FILTER', { cls: 'vlabel' }); m.bar(cx + 16, cy + 170, 108, 12, { fn: (s) => c(s).filt, min: 0, max: 1, horiz: true, warn: (s) => c(s).filt > 0.6 });
    m.text(cx + 136, cy + 164, 'COOLER FOULING', { cls: 'vlabel' }); m.bar(cx + 136, cy + 170, 108, 12, { fn: (s) => Math.min(c(s).foul + (s.f[`dg_caf${k}`] || 0), 1), min: 0, max: 1, horiz: true, warn: (s) => c(s).foul + (s.f[`dg_caf${k}`] || 0) > 0.5 });
    m.text(cx + 16, cy + 204, 'dirt collected in service, cleaned by the job', { cls: 'note' });
    m.text(cx + 16, cy + 250, 'FUEL LEAK-OFF TANK', { cls: 'vlabel' }); m.bar(cx + 16, cy + 256, 150, 14, { fn: (s) => x(s).leak, min: 0, max: 1, horiz: true, warn: (s) => x(s).leak >= DGA.leak.al });
    m.lamp(cx + 184, cy + 263, { label: 'ALARM', fn: (s) => x(s).leak >= DGA.leak.al, color: 'red', r: 6 });
    m.button(cx + 16, cy + 280, 80, 24, 'DRAIN', () => sim.set(`dga.g.${i}.leak`, 0, `DG${k} fuel leak-off tank drained`), { active: () => false });
    m.text(cx + 104, cy + 297, 'level switch at half the tank', { cls: 'note' });
    m.text(cx + 16, cy + 340, 'CRANKCASE OIL MIST', { cls: 'vlabel' }); m.bar(cx + 16, cy + 346, 150, 14, { fn: (s) => x(s).mist, min: 0, max: 1, horiz: true, warn: (s) => x(s).mist > DGA.mist.al * 0.7 });
    m.lamp(cx + 184, cy + 353, { label: 'OMD', fn: (s) => x(s).mist > DGA.mist.al, color: 'red', r: 6 });
    m.dyn(cx + 16, cy + 380, (s) => `${fmt(x(s).mist * 100, 0)} % of the alarm level · stop at the alarm`, { cls: 'note' });
    m.val(cx + 16, cy + 420, { label: 'Running hours', fn: (s) => g(s).hours, unit: 'h', dec: 0, w: 108 });
    m.val(cx + 136, cy + 420, { label: 'Engine load', fn: (s) => (Math.max(g(s).p, 0) / DGE.etaGen / DGE.pR) * 100, unit: '%', dec: 0, w: 108 });
  }
  m.layer = m.svg;
  m.on(() => layers.forEach((l, i) => l.setAttribute('display', sel.i === i ? '' : 'none')));

  // ------------------------------------------------------------------ the three sets
  m.box(20, 600, 1560, 285, 'THE THREE SETS');
  for (let i = 0; i < 3; i++) {
    const k = i + 1, g = G(i), x = X(i), ox = 36 + i * 520, W = 80;
    m.dyn(ox, 640, (s) => `DG${k} · ${PHASE[g(s).phase] || g(s).phase}${g(s).cb ? ` · ${fmt(g(s).p, 0)} kW` : ''}${g(s).trip ? ' · ' + g(s).trip : ''}`, { cls: 'mid', w: 500 });
    const row = (y, items) => items.forEach(([label, fn, unit, dec, alarm], j) => m.val(ox + j * 84, y, { label, fn, unit, dec, w: W, alarm }));
    row(672, [['LO pressure', (s) => g(s).pLo, 'bar', 1, `DG${k}-LO-PL`], ['LO temp.', (s) => x(s).tLo, '°C', 0, `DG${k}-LO-TH`], ['Water out', (s) => s.dga.g[i].ht.tHt, '°C', 0, [`DG${k}-HT-TH`, `DG${k}-HT-TL`]],
      ['Filter dp', (s) => x(s).dp, 'bar', 2, `DG${k}-LO-DP`], ['Charge air', (s) => s.dga.g[i].ca.tCa, '°C', 0, `DG${k}-CA-TH`], ['Exhaust', (s) => g(s).tExh, '°C', 0, `DG${k}-EXH-TH`]]);
    row(730, [['Sump', (s) => x(s).sump * 100, '%', 0, [`DG${k}-LO-LL`, `DG${k}-LO-LH`]], ['Exp. tank', (s) => s.dga.g[i].ht.exp * 100, '%', 0, `DG${k}-EXP-LL`], ['Oil mist', (s) => x(s).mist * 100, '%', 0, `DG${k}-OMD`],
      ['Leak-off', (s) => x(s).leak * 100, '%', 0, `DG${k}-FUEL-LK`], ['Pre-lub.', (s) => (g(s).phase === 'stop' || g(s).phase === 'trip' ? g(s).pLo : 0), 'bar', 2, `DG${k}-PL-PL`], ['Cold starts', (s) => x(s).coldStarts, '', 0]]);
    m.dyn(ox, 790, (s) => { const b = g(s).phase === 'stop' ? dgStandbyBlock(s, i) : ''; return g(s).phase === 'stop' ? (b ? 'stand-by: NOT READY – ' + b : `stand-by: ready (${g(s).mode === 'auto' && !g(s).loc ? 'AUTO' : 'manual'})`) : `preheater ${s.m[`dgph${k}`].on ? 'on' : 'off'} · pre-lubricating pump ${s.m[`dgpl${k}`].on ? 'running' : 'stopped'}`; }, { cls: 'note' });
    m.dyn(ox, 812, (s) => `preheater ${s.dga.g[i].ht.ph ? 'AUTO' : 'OFF'}${s.m[`dgph${k}`].on ? ' (heating)' : ''} · pre-lub. pump ${g(s).pl ? 'AUTO' : 'OFF'}${s.m[`dgpl${k}`].on ? ' (running)' : ''} · filter side ${x(s).side ? 'B' : 'A'} · oil ${fmt(x(s).oilH, 0)} h`, { cls: 'note' });
  }
  m.text(36, 860, `Heat left by the fuel to the coolers is shared jacket ${fmt(DGA.share.jw * 100, 0)} %, charge air ${fmt(DGA.share.ca * 100, 0)} %, oil ${fmt(DGA.share.lo * 100, 0)} % after the published cooler capacities; thermostat set points and normal bands published, sizes and times typical, the rest the simulator's own.`, { cls: 'note' });
  return m;
}
