// Gas fuel: the LNG tank and the fuel gas supply, the double-walled pipes with their ventilation and
// hydrocarbon detection, the sealing oil and the nitrogen, the engine's fuel mode and the gas sequence,
// the cylinders' gas cut-out and the emissions on gas.
import { Mimic } from '../svg.js';
import { GF, GF_STATES, gasFuelAction, gasInLine, rhoCH4 } from '../../models/gasfuel.js';
import { ratioLimit } from '../../models/emission.js';
import { fmt } from '../../core/util.js';

export function gasfuel(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const G = (s) => s.gf;
  const go = (op, arg, label) => { const why = gasFuelAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); sim.log('ACTION ' + label, 'action'); };
  m.title('Gas Fuel: LNG Tank, Fuel Gas Supply and the Engine in Dual Fuel', 'ME-GI type: gas injected at up to 300 bar with 5 % pilot oil · double-walled pipes vented 30 times an hour, hydrocarbon alarm 30 % LEL, gas shutdown 60 % · every failure stops the gas and the engine continues on fuel oil');
  // ------------------------------------------------------------------ tank and supply
  m.box(20, 90, 500, 330, 'LNG TANK (TYPE C, DECK) · FUEL GAS SUPPLY');
  m.text(50, 118, 'LNG', { cls: 'vlabel' });
  m.bar(50, 124, 40, 160, { fn: (s) => G(s).tank.lvl, min: 0, max: 100, cls: 'fuel', warn: (s) => G(s).tank.lvl < GF.tank.lvlLo });
  m.dyn(50, 304, (s) => `${fmt(G(s).tank.lvl, 1)} % · ${fmt(G(s).tank.lng * rhoCH4(G(s).tank.tL) / 1000, 1)} t`, { cls: 'mid' });
  m.val(120, 124, { label: 'TANK PRESSURE', fn: (s) => G(s).tank.pInd, unit: 'bar', dec: 2, w: 120, alarm: ['GF-TK-P-HI', 'GF-TK-P-LO'] });
  m.val(250, 124, { label: 'LIQUID', fn: (s) => G(s).tank.tL - 273.15, unit: '°C', dec: 1, w: 90 });
  m.val(350, 124, { label: 'BOIL-OFF', fn: (s) => G(s).tank.bog, unit: 'kg/h', dec: 1, w: 90 });
  m.lamp(130, 180, { label: 'pressure build-up unit heating', color: 'amber', fn: (s) => !!G(s).tank.pbu });
  m.lamp(130, 204, { label: 'relief valve lifting to the vent mast', color: 'red', fn: (s) => !!G(s).tank.relief });
  m.text(120, 236, 'HIGH-PRESSURE PUMP · VAPORISER', { cls: 'mid' });
  m.lamp(130, 270, { label: 'fuel gas pump running', fn: (s) => !!G(s).hpp.on });
  m.val(300, 258, { label: 'PUMP', fn: (s) => G(s).hpp.p, unit: 'bar', dec: 0, w: 80, alarm: ['GF-HPP'] });
  m.val(390, 258, { label: 'SET POINT', fn: (s) => G(s).hpp.pSet, unit: 'bar', dec: 0, w: 90 });
  m.val(300, 304, { label: 'GAS AT ENGINE', fn: (s) => G(s).pGas, unit: 'bar', dec: 0, w: 100, alarm: ['GF-P-DEV'] });
  m.val(410, 304, { label: 'GAS TEMP', fn: (s) => G(s).vap.t, unit: '°C', dec: 0, w: 80, alarm: ['GF-T-LO', 'GF-T-HI'] });
  m.lamp(130, 352, { label: 'glycol water pump (vaporiser heating)', fn: (s) => !!G(s).gly.on });
  m.val(410, 342, { label: 'GLYCOL', fn: (s) => G(s).gly.t, unit: '°C', dec: 0, w: 80, alarm: ['GF-GLY-T-LO'] });
  m.button(120, 380, 170, 28, 'GLYCOL PUMP', () => go('gly', null, `Glycol water pump ${sim.s.gf.gly.on ? 'stopped' : 'started'}`), { active: (s) => !!G(s).gly.on, color: 'green' });
  m.button(300, 380, 190, 28, 'FUEL VALVE TRAIN TEST', () => go('fvttest', null, 'Fuel valve train leak test by hand'), { active: (s) => G(s).fvt.test === 'ok', color: 'green' });
  m.dyn(50, 414, (s) => `used ${fmt(G(s).tank.used / 1000, 2)} t of LNG · the pump takes liquid; the tank\u2019s own vapour stays (no boil-off use)`, { cls: 'note' });
  // ------------------------------------------------------------------ double wall, sealing oil, nitrogen
  m.box(540, 90, 520, 330, 'DOUBLE-WALLED PIPES · SEALING OIL · NITROGEN');
  m.lamp(570, 134, { label: 'extractor fan (double wall)', fn: (s) => !!G(s).vent.on });
  m.val(760, 122, { label: 'AIR CHANGES', fn: (s) => G(s).vent.ac, unit: '/h', dec: 0, w: 90 });
  m.lamp(870, 126, { label: 'flow switch', fn: (s) => !!G(s).vent.flow });
  m.text(570, 156, 'HYDROCARBONS IN THE DUCT (% LEL)', { cls: 'vlabel' });
  m.bar(570, 162, 300, 18, { fn: (s) => G(s).hc.lel, min: 0, max: 100, horiz: true, cls: 'gas', warn: (s) => G(s).hc.lel >= GF.hc.alarm, mark: GF.hc.sd });
  m.val(890, 150, { label: 'HC', fn: (s) => G(s).hc.lel, unit: '% LEL', dec: 1, w: 110, alarm: ['GF-HC-HI', 'GF-HC-SD', 'GF-HC-FAULT'] });
  m.lamp(570, 200, { label: 'alarm 30 % LEL', color: 'amber', fn: (s) => G(s).hc.lel >= GF.hc.alarm });
  m.lamp(720, 200, { label: 'gas shutdown 60 % LEL', color: 'red', fn: (s) => G(s).hc.lel >= GF.hc.sd || /hydrocarbons/.test(G(s).trip) });
  m.lamp(890, 200, { label: 'detector fault', color: 'red', fn: (s) => !!G(s).hc.fault });
  m.text(570, 236, 'SEALING OIL (keeps the gas out of the control oil)', { cls: 'mid' });
  m.lamp(570, 272, { label: 'sealing oil pump', fn: (s) => !!G(s).seal.on });
  m.val(760, 258, { label: 'SEALING OIL', fn: (s) => G(s).seal.p, unit: 'bar', dec: 0, w: 100 });
  m.val(870, 258, { label: 'ABOVE GAS', fn: (s) => G(s).seal.dp, unit: 'bar', dec: 0, w: 100, alarm: ['GF-SEAL-DP'] });
  m.text(570, 296, 'NITROGEN BANK (purging)', { cls: 'vlabel' });
  m.bar(570, 302, 200, 16, { fn: (s) => G(s).n2.bank, min: 0, max: 100, horiz: true, cls: 'air', warn: (s) => G(s).n2.bank < GF.n2.lo });
  m.val(790, 292, { label: 'N2 BANK', fn: (s) => G(s).n2.bank, unit: '%', dec: 0, w: 80, alarm: ['GF-N2-LO'] });
  m.button(570, 334, 130, 28, 'EXTRACTOR', () => go('vent', null, `Double-wall extractor ${sim.s.gf.vent.on ? 'stopped' : 'started'}`), { active: (s) => !!G(s).vent.on, color: 'green' });
  m.button(710, 334, 130, 28, 'SEALING OIL', () => go('seal', null, `Sealing oil pump ${sim.s.gf.seal.on ? 'stopped' : 'started'}`), { active: (s) => !!G(s).seal.on, color: 'green' });
  m.button(850, 334, 190, 28, 'PURGE WITH NITROGEN', () => go('purge', null, 'Gas pipes purged with nitrogen by hand'), { active: (s) => G(s).st === 'purge_gas' || G(s).st === 'purge_air', color: 'amber' });
  m.button(570, 372, 130, 32, 'GAS ESD', () => go('esd', null, 'FUEL GAS EMERGENCY SHUTDOWN pushed'), { active: (s) => !!G(s).esd, color: 'red' });
  m.button(710, 372, 130, 32, 'RESET SHUTDOWN', () => go('reset', null, 'Gas shutdown reset'), { active: () => false });
  m.dyn(850, 392, (s) => (G(s).trip ? `shutdown: ${G(s).trip}` : G(s).esd ? 'emergency shutdown latched' : 'no shutdown latched'), { cls: 'note' });
  // ------------------------------------------------------------------ engine: fuel mode and sequence
  m.box(1080, 90, 500, 330, 'ENGINE: FUEL MODE · GAS SEQUENCE (OPERATING PANEL)');
  m.button(1100, 120, 110, 30, 'FUEL OIL', () => go('mode', 'fo', 'Fuel mode: fuel oil only'), { active: (s) => G(s).mode === 'fo', color: 'amber' });
  m.button(1220, 120, 110, 30, 'DUAL FUEL', () => go('mode', 'df', 'Fuel mode: dual fuel (minimum pilot)'), { active: (s) => G(s).mode === 'df', color: 'green' });
  m.button(1340, 120, 120, 30, 'SPECIFIED DF', () => go('mode', 'sdf', 'Fuel mode: specified dual fuel (fixed gas amount)'), { active: (s) => G(s).mode === 'sdf', color: 'green' });
  m.button(1470, 120, 40, 30, '−', () => go('sdfshare', sim.s.gf.sdfShare - 0.1, 'Specified gas share lowered'), { active: () => false });
  m.button(1515, 120, 40, 30, '+', () => go('sdfshare', sim.s.gf.sdfShare + 0.1, 'Specified gas share raised'), { active: () => false });
  m.dyn(1100, 172, (s) => `specified gas share ${fmt(G(s).sdfShare * 100, 0)} % of the fuel energy (dual fuel: ${fmt((1 - GF.pilot) * 100, 0)} %, pilot ${fmt(GF.pilot * 100, 0)} %)`, { cls: 'note' });
  m.button(1100, 190, 150, 34, 'GAS START', () => go('start', null, 'Gas operation START from the operating panel'), { active: (s) => G(s).st === 'purge_air' || G(s).st === 'press' || G(s).st === 'ready' || G(s).st === 'running', color: 'green' });
  m.button(1260, 190, 150, 34, 'GAS STOP', () => go('stop', null, 'Gas operation STOP from the operating panel'), { active: (s) => G(s).st === 'stopping', color: 'amber' });
  m.dyn(1100, 246, (s) => `${GF_STATES[G(s).st] || G(s).st}${gasInLine(G(s)) || G(s).st === 'purge_air' || G(s).st === 'purge_gas' || G(s).st === 'blowoff' ? ` · ${fmt(G(s).tSt, 0)} s` : ''}`, { cls: 'mid' });
  m.text(1100, 270, 'GAS SHARE OF THE FUEL ENERGY', { cls: 'vlabel' });
  m.bar(1100, 276, 300, 18, { fn: (s) => G(s).share * 100, min: 0, max: 100, horiz: true, cls: 'gas' });
  m.val(1420, 264, { label: 'GAS SHARE', fn: (s) => G(s).share * 100, unit: '%', dec: 0, w: 90 });
  m.val(1100, 310, { label: 'GAS', fn: (s) => G(s).mGas, unit: 'kg/h', dec: 0, w: 100 });
  m.val(1210, 310, { label: 'PILOT / FUEL OIL', fn: (s) => s.me.mFuel * 3600, unit: 'kg/h', dec: 0, w: 130 });
  m.val(1350, 310, { label: 'SGC', fn: (s) => G(s).sgc, unit: 'g/kWh', dec: 0, w: 90 });
  m.val(1450, 310, { label: 'SFOC (OIL)', fn: (s) => s.me.sfoc, unit: 'g/kWh', dec: 0, w: 100 });
  m.val(1100, 356, { label: 'ENGINE LOAD', fn: (s) => s.me.load, unit: '%', dec: 0, w: 100 });
  m.val(1210, 356, { label: 'GAS HOURS', fn: (s) => G(s).hours, unit: 'h', dec: 1, w: 100 });
  m.val(1320, 356, { label: 'GAS STOPS', fn: (s) => G(s).stops, unit: '', dec: 0, w: 90 });
  m.dyn(1100, 404, (s) => `gas range ${GF.loadMin}-${GF.loadMax} % load: below it the engine changes over to fuel oil by itself (standby)`, { cls: 'note' });
  // ------------------------------------------------------------------ cylinders
  m.box(20, 440, 1060, 220, 'CYLINDERS: GAS CUT-OUT (GCCO) · THE CYLINDER SAFETY UNIT');
  for (let i = 0; i < 6; i++) {
    const x = 50 + i * 170, k = i + 1;
    m.text(x, 488, `CYLINDER ${k}`, { cls: 'mid' });
    m.lamp(x + 10, 510, { label: 'on gas', fn: (s) => (G(s).gi[i] || 0) > 0.05 });
    m.lamp(x + 10, 528, { label: 'gas cut out', color: 'amber', fn: (s) => !!G(s).cyl[i].cut });
    m.val(x, 554, { label: 'EXHAUST', fn: (s) => s.me.cyl[i].texh, unit: '°C', dec: 0, w: 100 });
    m.dyn(x, 612, (s) => (G(s).cyl[i].why === 'leak' ? 'gas valve leaking' : G(s).cyl[i].why === 'misfire' ? 'misfiring on gas' : G(s).cyl[i].cut ? 'cut out by hand' : ''), { cls: 'note' });
    m.button(x, 626, 130, 28, 'GAS CUT-OUT', () => go('cut', i, `Cylinder ${k} gas ${sim.s.gf.cyl[i].cut ? 'cut-out reset' : 'cut out'}`), { active: (s) => !!G(s).cyl[i].cut, color: 'amber' });
  }
  // ------------------------------------------------------------------ emissions
  m.box(1100, 440, 480, 220, 'EMISSIONS ON GAS');
  m.val(1120, 488, { label: 'CO2', fn: (s) => s.egc.co2, unit: '%', dec: 2, w: 90 });
  m.val(1220, 488, { label: 'SO2/CO2', fn: (s) => s.egc.ratio, unit: 'ppm/%', dec: 1, w: 110 });
  m.val(1340, 488, { label: 'LIMIT HERE', fn: (s) => ratioLimit(s), unit: 'ppm/%', dec: 1, w: 110 });
  m.val(1460, 488, { label: 'NOx', fn: (s) => s.egc.nox, unit: 'g/kWh', dec: 1, w: 100 });
  m.para(1120, 538, (s) => `CO2 of the same energy about a quarter lower on gas (2.75 against 3.114 kg per kg of fuel) · the sulphur comes with the pilot oil: ${s.egc.ratio <= ratioLimit(s) ? 'ratio within the limit of this sea area' : 'ratio ABOVE the limit of this sea area'}`, { cls: 'note' });
  m.text(1120, 574, 'In an emission control area the pilot oil must itself be compliant (0.10 % S) or the', { cls: 'note' });
  m.text(1120, 590, 'ratio stays above 4.3 even on gas; the carbon account of the voyage counts the LNG.', { cls: 'note' });
  m.dyn(1120, 628, (s) => `fuel per mile ${fmt(s.voy.perNm, 1)} kg/nm (oil and gas) · AER ${fmt(s.voy.aer, 2)} g CO2 per dwt-mile`, { cls: 'note' });
  // ------------------------------------------------------------------ events
  m.box(20, 680, 1560, 120, 'EVENTS OF THE GAS PLANT (the log keeps them all)');
  for (let j = 0; j < 4; j++) m.dyn(40, 708 + j * 22, (s) => { const l = (s.log || []).filter((x) => /^GAS/.test(x.x)); const e = l[l.length - 4 + j]; return e ? `${fmt(e.t / 60, 0).padStart(5)} min  ${e.x.replace(/^GAS\s+/, '')}` : ''; }, { cls: 'note' });
  // ------------------------------------------------------------------ notes
  m.box(20, 810, 1560, 80, 'NOTES');
  ['Published (engine maker\u2019s project guide): the four fuel modes, 5 % pilot oil, 30 air changes an hour, 30 / 60 % LEL, the stop on sealing oil or ventilation loss, change-over to fuel oil without power loss, purging before and after gas, gas shutdown at 110 % load.',
    'The simulator\u2019s own: the deck tank and its boil-off, the supply pressure following the load to 300 bar, the glycol-heated vaporiser, the sealing oil margin, the timing of the sequence, the lowest load for gas (10 %), the nitrogen bank.'].forEach((t, j) => m.text(40, 836 + j * 18, t, { cls: 'note' }));
  return m;
}
