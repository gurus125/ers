// Inert gas generator, deck water seal, cargo tank atmosphere and cargo discharge.
import { Mimic } from '../svg.js';
import { fmt, clamp } from '../../core/util.js';
import { MOTORS } from '../../core/plant.js';
import { IGG, IGG_TESTS, ullage } from '../../models/inertgas.js';

const SEQ = { stop: 'STOPPED', purge: 'PRE-PURGE', ign: 'IGNITION', run: 'RUNNING', post: 'POST-PURGE', trip: 'SHUT DOWN' };

export function inertgas(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Inert Gas Generator & Cargo Discharge', `Oil-fired generator ${IGG.cap} m³/h · gas above ${IGG.o2Max} % oxygen is vented automatically · cargo tanks kept under pressure while discharging`);
  const g = (s) => s.igg, c = (s) => s.cargo;
  const sw = (s) => s.m.igsw.on && g(s).pSw > 0.3, toDeck = (s) => g(s).qDeck > 20;

  // ---------------------------------------------------------------- generator
  m.box(40, 85, 1010, 430, 'INERT GAS GENERATOR');
  m.text(62, 126, 'MDO SERVICE TANK', { cls: 'vlabel' });
  m.pipe([[60, 150], [250, 150]], 'do', (s) => g(s).flame);
  m.pump(150, 150, 'igfp', { r: 15, label: 'Fuel oil pump', ly: 32 });
  m.text(62, 228, 'AIR', { cls: 'vlabel' });
  m.pipe([[60, 240], [250, 240]], 'air', (s) => s.m.igb1.on);
  m.pump(150, 240, 'igb1', { sym: 'fan', label: 'No.1 blower', ly: -26 });
  m.pipe([[60, 320], [210, 320], [210, 240]], 'air', (s) => s.m.igb2.on);
  m.pump(150, 320, 'igb2', { sym: 'fan', label: 'No.2 blower', ly: 36 });
  m.box(250, 120, 150, 240, 'BURNER CHAMBER', { cls: 'dark' });
  m.lamp(275, 185, { label: 'Flame', fn: (s) => g(s).flame, color: 'amber' });
  m.dyn(325, 240, (s) => (g(s).state === 'purge' ? `PRE-PURGE ${Math.max(0, Math.ceil(40 - g(s).t))} s` : SEQ[g(s).state]), { anchor: 'middle', cls: 'mid' });
  m.dyn(325, 270, (s) => (g(s).flame ? `air excess λ ${fmt(g(s).lam, 2)}` : ''), { anchor: 'middle', cls: 'note' });
  m.dyn(325, 300, (s) => (g(s).soot > 0.2 ? 'SOOT - air shortage' : ''), { anchor: 'middle', cls: 'note' });
  m.pipe([[400, 235], [450, 235]], 'gas', (s) => g(s).q > 20);
  m.box(450, 120, 150, 240, 'SCRUBBING TOWER', { cls: 'dark' });
  m.dyn(525, 185, (s) => (sw(s) ? '▼ ▼ ▼ ▼ ▼' : ''), { anchor: 'middle', cls: 'note' });
  m.val(462, 250, { label: 'Gas outlet', fn: (s) => g(s).tGas, unit: '°C', dec: 0, w: 126, alarm: 'IGG-TEMP' });
  // sea water
  m.text(62, 428, 'SEA CHEST', { cls: 'vlabel' });
  m.pipe([[60, 440], [500, 440], [500, 360]], 'sw', sw);
  m.pump(150, 440, 'igsw', { label: 'Scrubber sea water pump', ly: 36 });
  m.val(250, 388, { label: 'Sea water pressure', fn: (s) => g(s).pSw, unit: 'bar', dec: 1, w: 126, alarm: 'IGG-SW' });
  m.pipe([[560, 360], [560, 470], [700, 470]], 'sw', sw);
  m.text(710, 475, 'OVERBOARD', { cls: 'vlabel' });
  // gas to deck or to atmosphere
  m.pipe([[600, 170], [690, 170]], 'gas', (s) => g(s).q > 20);
  m.pipe([[690, 170], [690, 125]], 'gas', (s) => g(s).qVent > 20);
  m.text(690, 115, 'VENT TO ATMOSPHERE', { cls: 'vlabel', anchor: 'middle' });
  m.dyn(680, 150, (s) => (g(s).qVent > 20 ? `${fmt(g(s).qVent, 0)} m³/h` : ''), { cls: 'note', anchor: 'end' });
  m.val(615, 215, { label: 'Oxygen analyser', fn: (s) => g(s).o2Ind, unit: '%', dec: 1, w: 110, alarm: 'IGG-O2' });
  m.val(615, 270, { label: 'Production', fn: (s) => g(s).q, unit: 'm³/h', dec: 0, w: 110 });
  m.pipe([[690, 170], [820, 170]], 'gas', toDeck);
  m.cvalve(760, 170, 'igP', { label: 'PCV', ty: 30 });
  m.tank(820, 138, 110, 66, { label: 'DECK WATER SEAL', kind: 'sw', level: (s) => g(s).seal / 0.75, text: (s) => `${fmt((g(s).seal / 0.75) * 100, 0)} %` });
  m.pipe([[930, 170], [1100, 170]], 'gas', toDeck);
  m.valve(990, 170, 'igDeck', { label: 'Deck isolating valve', ly: -22, name: 'Inert gas deck main isolating valve' });
  // seal water
  m.pipe([[850, 300], [850, 204]], 'sw', (s) => s.m.dsp.on);
  m.pump(850, 315, 'dsp', { r: 15, label: 'Seal water pump', ly: 34 });
  m.pipe([[930, 400], [930, 250], [900, 250], [900, 204]], 'sw', (s) => s.v.sealFm && s.fire.fmP > 3);
  m.valve(930, 320, 'sealFm', { rot: 90, label: 'Emergency supply', lx: 66, ly: 4, name: 'Deck seal emergency water supply from the fire main' });
  m.text(930, 418, 'FIRE MAIN', { cls: 'vlabel', anchor: 'middle' });
  m.val(700, 330, { label: 'Seal level', fn: (s) => (g(s).seal / 0.75) * 100, unit: '%', dec: 0, w: 100, alarm: 'IGG-SEAL' });
  m.val(700, 385, { label: 'Gas to deck', fn: (s) => g(s).qDeck, unit: 'm³/h', dec: 0, w: 100 });

  // ---------------------------------------------------------------- cargo tanks
  m.box(1070, 85, 500, 430, 'CARGO TANKS');
  m.pipe([[1100, 170], [1250, 170], [1250, 200]], 'gas', toDeck);
  m.tank(1100, 200, 300, 190, { label: 'CARGO', kind: 'fo', level: (s) => s.bal.cargo, text: (s) => `${fmt(s.bal.cargo * 100, 1)} % on board` });
  m.val(1420, 215, { label: 'Tank pressure', fn: (s) => g(s).pDeck, unit: 'kPa', dec: 2, w: 130, alarm: 'IGG-PL' });
  m.dyn(1420, 262, (s) => `${fmt(g(s).pDeck * 102, 0)} mm water gauge`, { cls: 'note' });
  m.val(1420, 300, { label: 'Tank oxygen', fn: (s) => g(s).o2Tk, unit: '%', dec: 1, w: 130, alarm: 'TK-O2' });
  m.val(1420, 355, { label: 'Free gas volume', fn: (s) => ullage(s), unit: 'm³', dec: 0, w: 130 });
  m.lamp(1110, 420, { label: 'P/V valves lifting (pressure)', fn: (s) => g(s).pv < 0, color: 'red' });
  m.lamp(1340, 420, { label: 'Vacuum: air drawn in', fn: (s) => g(s).pv > 0, color: 'red' });
  m.text(1100, 455, `Controller set-point ${IGG.pSet} kPa · low alarm ${IGG.pLow} kPa · cargo pumps stop ${IGG.pLowLow} kPa`, { cls: 'note' });
  m.text(1100, 475, `P/V valves ${IGG.pvLift} / ${IGG.pvVac} kPa · tank atmosphere limit ${IGG.o2Tank} % oxygen`, { cls: 'note' });
  m.dyn(1100, 495, (s) => (g(s).toDeck ? 'Inert gas on the deck main' : g(s).state === 'run' ? (g(s).o2Ind > IGG.o2Max ? 'Oxygen above the limit: gas vented, nothing to deck' : 'Generator running to atmosphere: deck isolating valve shut') : 'Generator not delivering'), { cls: 'note' });

  // ---------------------------------------------------------------- generator control
  m.box(40, 530, 600, 345, 'GENERATOR CONTROL');
  m.button(60, 572, 110, 36, 'START', () => {
    const k = sim.s.igg;
    if (k.state === 'trip') return ui.toast('Inert gas generator: reset the shut-down first', 'bad');
    if (k.state !== 'stop') return ui.toast('Inert gas generator: already in operation', 'bad');
    if (k.block) return ui.toast('Inert gas generator start blocked: ' + k.block, 'bad');
    sim.set('igg.cmd', 'start', 'Inert gas generator START');
  }, { active: (s) => ['purge', 'ign', 'run'].includes(g(s).state), color: 'green' });
  m.button(176, 572, 110, 36, 'STOP', () => sim.set('igg.cmd', 'stop', 'Inert gas generator STOP'), { active: (s) => g(s).state === 'post', color: 'amber' });
  m.button(292, 572, 110, 36, 'RESET', () => sim.set('igg.cmd', 'reset', 'Inert gas generator shut-down RESET'), { active: (s) => g(s).state === 'trip', color: 'red' });
  m.dyn(420, 596, (s) => (g(s).state === 'trip' ? 'SHUT DOWN' : g(s).state === 'purge' ? `PRE-PURGE ${Math.max(0, Math.ceil(40 - g(s).t))} s` : SEQ[g(s).state]), { cls: 'mid' });
  m.dyn(60, 632, (s) => (g(s).state === 'trip' ? `Cause: ${g(s).trip}` : g(s).state === 'stop' ? (g(s).block ? `Start blocked: ${g(s).block}` : '✔ Ready to start') : ''), { cls: 'note' });
  m.text(60, 673, 'Capacity', { cls: 'mid' });
  m.button(230, 652, 30, 30, '−', () => sim.set('igg.capSet', clamp(+(sim.s.igg.capSet - 0.05).toFixed(2), 0.3, 1), 'Inert gas generator capacity'));
  m.dyn(288, 673, (s) => `${fmt(g(s).capSet * 100, 0)} %`, { anchor: 'middle', cls: 'mid' });
  m.button(316, 652, 30, 30, '+', () => sim.set('igg.capSet', clamp(+(sim.s.igg.capSet + 0.05).toFixed(2), 0.3, 1), 'Inert gas generator capacity'));
  m.dyn(360, 673, (s) => `${fmt(g(s).capSet * IGG.cap, 0)} m³/h · one blower gives ${fmt(IGG.blower * IGG.cap, 0)} m³/h`, { cls: 'note' });
  m.text(60, 716, 'Air / fuel ratio trim', { cls: 'mid' });
  m.button(230, 695, 30, 30, '−', () => sim.set('igg.trim', clamp(+(sim.s.igg.trim - 0.1).toFixed(1), -1, 1), 'Inert gas air / fuel ratio trim'));
  m.dyn(288, 716, (s) => (g(s).trim > 0 ? '+' : '') + fmt(g(s).trim, 1), { anchor: 'middle', cls: 'mid' });
  m.button(316, 695, 30, 30, '+', () => sim.set('igg.trim', clamp(+(sim.s.igg.trim + 0.1).toFixed(1), -1, 1), 'Inert gas air / fuel ratio trim'));
  m.text(360, 716, '− less air, lower oxygen · aim for 2 to 4 %', { cls: 'note' });
  m.val(60, 765, { label: 'Vented', fn: (s) => g(s).qVent, unit: 'm³/h', dec: 0, w: 120 });
  m.val(195, 765, { label: 'MDO consumption', fn: (s) => (g(s).flame ? g(s).q * IGG.fuel : 0), unit: 'kg/h', dec: 0, w: 130 });
  m.val(340, 765, { label: 'Running hours', fn: (s) => g(s).hours, unit: 'h', dec: 1, w: 120 });
  m.val(475, 765, { label: 'Gas delivered', fn: (s) => g(s).gasTotal, unit: 'm³', dec: 0, w: 130 });
  m.lamp(70, 830, { label: `Oxygen within ${IGG.o2Max} %`, fn: (s) => g(s).state === 'run' && g(s).o2Ind <= IGG.o2Max, color: 'green' });
  m.lamp(250, 830, { label: 'Delivering to deck', fn: (s) => g(s).toDeck, color: 'green' });
  m.lamp(430, 830, { label: 'Vented to atmosphere', fn: (s) => g(s).qVent > 20, color: 'amber' });
  m.lamp(70, 856, { label: 'Sea water pressure', fn: (s) => g(s).swInd >= IGG.swMin, color: 'green' });
  m.lamp(250, 856, { label: 'Fuel available', fn: (s) => s.m.igfp.on && s.v.qcDo && s.fo.doServ.vol > 0.4, color: 'green' });
  m.lamp(430, 856, { label: 'Control air', fn: (s) => s.air.pCtl > 4.5, color: 'green' });

  // ---------------------------------------------------------------- cargo discharge
  m.box(660, 530, 910, 212, 'CARGO DISCHARGE · hydraulically driven deepwell pumps');
  m.dyn(680, 572, (s) => ((s.env.cargoRate || 0) > 0 ? `Cargo control room: discharge at ${fmt(s.env.cargoRate, 0)} m³/h requested` : 'Cargo control room: no discharge requested'), { cls: 'mid' });
  m.pump(730, 630, 'chp1', { sym: 'M', symText: 'H1', r: 20, label: 'No.1 power pack', ly: 38 });
  m.pump(860, 630, 'chp2', { sym: 'M', symText: 'H2', r: 20, label: 'No.2 power pack', ly: 38 });
  const kW = (s) => ['chp1', 'chp2'].reduce((a, id) => a + (s.m[id].on ? (MOTORS[id].kW / 0.9) * (s.m[id].lf ?? 1) : 0), 0);
  m.val(960, 598, { label: 'Discharge rate', fn: (s) => c(s).rate, unit: 'm³/h', dec: 0, w: 130 });
  m.val(1110, 598, { label: 'Cargo on board', fn: (s) => s.bal.cargo * 100, unit: '%', dec: 1, w: 130 });
  m.val(1260, 598, { label: 'Discharged', fn: (s) => c(s).total, unit: 'm³', dec: 0, w: 130 });
  m.val(1410, 598, { label: 'Mean draught', fn: (s) => s.bal.draft, unit: 'm', dec: 2, w: 130 });
  m.val(960, 652, { label: 'Power pack load', fn: kW, unit: 'kW', dec: 0, w: 130 });
  m.val(1110, 652, { label: 'Switchboard load', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 130 });
  m.val(1260, 652, { label: 'Generators connected', fn: (s) => s.el.gen.filter((x) => x.cb).length, unit: '', dec: 0, w: 130 });
  m.val(1410, 652, { label: 'Power reserve', fn: (s) => s.el.bus.cap - s.el.bus.p, unit: 'kW', dec: 0, w: 130, warn: (s) => s.el.bus.live && s.el.bus.cap - s.el.bus.p < 100 });
  m.lamp(690, 702, { label: 'Discharge in progress', fn: (s) => c(s).rate > 50, color: 'green' });
  m.lamp(900, 702, { label: 'Cargo pumps stopped: tank pressure low-low', fn: (s) => c(s).stop, color: 'red' });
  m.lamp(1260, 702, { label: 'Power packs limit the rate', fn: (s) => (s.env.cargoRate || 0) > (s.m.chp1.on + s.m.chp2.on) * IGG.packRate + 1, color: 'amber' });
  m.text(680, 731, `Each power pack drives pumps for ${IGG.packRate} m³/h and takes up to 310 kW: connect enough generators first. Gas must reach the tanks faster than the cargo leaves.`, { cls: 'note' });

  // ---------------------------------------------------------------- tests of alarms and shut-downs, oxygen analyser
  m.box(660, 752, 910, 123, 'ALARM AND SHUT-DOWN TESTS · OXYGEN ANALYSER');
  m.text(680, 795, 'Simulate signal', { cls: 'note' });
  Object.entries(IGG_TESTS).forEach(([k, [name, what]], i) => {
    m.button(780 + i * 122, 777, 116, 28, name, () => sim.set('igg.tst', sim.s.igg.tst === k ? '' : k, `Inert gas test switch ${name} (${what})`), { active: (s) => g(s).tst === k, color: 'amber' });
  });
  m.dyn(1520, 795, (s) => (g(s).tst ? `${Math.max(0, Math.ceil(30 - g(s).tstT))} s` : ''), { cls: 'note' });
  m.text(680, 834, 'Oxygen analyser', { cls: 'note' });
  [['', 'SAMPLE GAS'], ['zero', 'ZERO GAS'], ['span', 'SPAN GAS']].forEach(([k, name], i) => {
    m.button(780 + i * 122, 816, 116, 28, name, () => sim.set('igg.cal', k, `Oxygen analyser on ${name.toLowerCase()}`), { active: (s) => (g(s).cal || '') === k, color: k ? 'amber' : 'green' });
  });
  m.button(1160, 816, 116, 28, 'ADJUST', () => {
    const k = sim.s.igg;
    if (!k.cal) return ui.toast('Apply zero gas (nitrogen) or span gas (air) before adjusting the analyser', 'bad');
    sim.set('igg.cmd', k.cal, `Oxygen analyser ${k.cal} adjusted`);
  });
  m.val(1296, 814, { fn: (s) => g(s).o2Ind, unit: '% O₂', dec: 1, w: 100 });
  m.dyn(1410, 834, (s) => (g(s).cal === 'zero' ? 'should read 0.0' : g(s).cal === 'span' ? 'should read 20.9' : 'measuring the gas'), { cls: 'note' });
  m.text(680, 864, 'Test before a discharge with the deck isolating valve shut: PRESS. LOW stops running cargo pumps; TEMP. HIGH and SW PRESS. LOW shut the generator down.', { cls: 'note' });
  return m;
}
