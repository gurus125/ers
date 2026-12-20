// Cargo pump hydraulic system: oil tank, power packs, ring main, relief valve, return filter and oil
// cooler, the six cargo pumps with the tanks they empty; cargo heating: steam to the coils of each tank,
// cargo temperatures, condensate.
import { Mimic } from '../svg.js';
import { CH, CAP, cargoVol } from '../../models/cargohyd.js';
import { MOTORS } from '../../core/plant.js';
import { fmt } from '../../core/util.js';

export function cargohyd(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Cargo Hydraulic Power & Cargo Heating', `Two power packs of ${CH.packKw} kW on a ring main at ${CH.pSet} bar · six deepwell cargo pumps of ${CH.qr} m³/h · heating coils on saturated steam from the header`);
  const c = (s) => s.chy;
  const oilOn = (s) => c(s).p > 20;

  // ------------------------------------------------------------------ ring main
  m.box(20, 90, 1000, 430, 'HYDRAULIC RING MAIN · POWER PACKS · CARGO PUMPS');
  m.tank(40, 150, 110, 120, { label: 'OIL TANK', kind: 'lo', level: (s) => c(s).lvl, text: (s) => `${fmt(100 * c(s).lvl, 0)} % · ${fmt(c(s).tOil, 0)} °C` });
  m.pipe([[150, 195], [190, 195], [190, 165], [210, 165]], 'lo', (s) => s.m.chp1.on); m.pipe([[190, 195], [190, 225], [210, 225]], 'lo', (s) => s.m.chp2.on);
  m.pump(230, 165, 'chp1', { sym: 'M', symText: 'H1', r: 18, label: 'No.1 pack', ly: -26 });
  m.pump(230, 225, 'chp2', { sym: 'M', symText: 'H2', r: 18, label: 'No.2 pack', ly: 34 });
  m.pipe([[250, 165], [330, 165], [330, 225], [250, 225]], 'lo', oilOn);
  m.pipe([[330, 195], [540, 195]], 'lo', oilOn); m.text(470, 186, 'RING MAIN', { cls: 'note', anchor: 'middle' });
  m.arrow(546, 195, 0, 'lo'); m.text(554, 199, 'to the motors', { cls: 'devlabel' });
  m.pipe([[400, 195], [400, 150], [330, 150]], 'lo', (s) => c(s).relief > 1); m.el('path', { d: 'M387 141 L413 159 L413 141 L387 159 Z', class: 'vbody open' });
  m.text(420, 138, `Relief ${CH.pRelief} bar`, { cls: 'devlabel' }); m.lamp(430, 156, { fn: (s) => c(s).relief > 1, color: 'red', r: 6 }); m.text(442, 160, 'passing', { cls: 'devlabel' });
  m.pipe([[330, 150], [330, 120], [95, 120], [95, 150]], 'lo', (s) => c(s).relief > 1);
  // return: filter, cooler
  m.pipe([[540, 300], [480, 300]], 'lo', oilOn); m.arrow(536, 300, 180, 'lo'); m.text(554, 304, 'return', { cls: 'devlabel' });
  m.box(400, 280, 80, 40, 'FILTER', { labelY: 305 }); m.pipe([[400, 300], [290, 300]], 'lo', oilOn);
  m.box(210, 280, 80, 40, 'COOLER', { labelY: 305 }); m.pipe([[210, 300], [95, 300], [95, 270]], 'lo', oilOn);
  m.pipe([[250, 365], [250, 320]], 'sw', (s) => s.v.chCool && s.sw.p > 1); m.valve(250, 342, 'chCool', { rot: 90, label: 'Sea water', lx: 52, ly: 4, name: 'Cargo hydraulic oil cooler sea water valve' });
  const row = (y, items) => items.forEach((o, i) => m.val(40 + i * 110, y, { w: 100, ...o }));
  row(390, [
    { label: 'Ring main', fn: (s) => c(s).p, unit: 'bar', dec: 0, alarm: ['CH-P-LO', 'CH-P-HI'] },
    { label: 'Packs give', fn: (s) => c(s).qSup, unit: 'l/min', dec: 0 },
    { label: 'Motors take', fn: (s) => c(s).qDem, unit: 'l/min', dec: 0 },
    { label: 'Displacement', fn: (s) => 100 * c(s).disp, unit: '%', dec: 0 },
    { label: 'Hydraulic power', fn: (s) => c(s).pHyd, unit: 'kW', dec: 0 },
  ]);
  row(445, [
    { label: 'Power pack load', fn: (s) => ['chp1', 'chp2'].reduce((a, id) => a + (s.m[id].on ? (MOTORS[id].kW / 0.9) * (s.m[id].lf ?? 1) : 0), 0), unit: 'kW', dec: 0 },
    { label: 'Filter Δp', fn: (s) => c(s).dpF, unit: 'bar', dec: 2, alarm: 'CH-FDP' },
    { label: 'Oil temperature', fn: (s) => c(s).tOil, unit: '°C', dec: 0, alarm: 'CH-TOIL' },
    { label: 'Oil tank level', fn: (s) => 100 * c(s).lvl, unit: '%', dec: 0, alarm: 'CH-LVL' },
    { label: 'Leak on deck', fn: (s) => c(s).leak, unit: 'l/min', dec: 0 },
  ]);
  // cargo tanks and their pumps: a plan view, forward to the right
  const col = { 3: 650, 2: 760, 1: 870 };
  for (const t of CH.tanks) {
    const x = col[t.id[0]], y = t.id[1] === 'p' ? 120 : 245;
    m.tank(x, y, 95, 80, { label: t.name, kind: 'fo', level: (s) => c(s).v[t.id] / t.cap, text: (s) => `${fmt(c(s).v[t.id], 0)} m³` });
    m.dyn(x + 47, y + 96, (s) => (c(s).n[t.id] > 0.005 ? `${fmt(100 * c(s).n[t.id], 0)} % · ${fmt(c(s).q[t.id], 0)} m³/h` : 'pump stopped'), { cls: 'devlabel', anchor: 'middle' });
  }
  m.text(640, 236, 'AFT', { cls: 'note' }); m.text(975, 236, 'FWD', { cls: 'note', anchor: 'end' });
  m.dyn(640, 372, (s) => ((s.env.cargoRate || 0) > 0 ? `CCR: discharge at ${fmt(s.env.cargoRate, 0)} m³/h · pumps ordered to ${fmt(100 * Math.min(1, (s.env.cargoRate || 0) / (CH.tanks.length * CH.qr)), 0)} %` : 'Cargo control room: no discharge requested'), { cls: 'mid' });
  m.dyn(640, 392, (s) => `Rate ${fmt(s.cargo.rate, 0)} m³/h · on board ${fmt(cargoVol(c(s)), 0)} m³ (${fmt(100 * s.bal.cargo, 1)} %) · discharged ${fmt(s.cargo.total, 0)} m³`, { cls: 'note' });
  m.lamp(650, 418, { label: 'Packs cannot keep up: motors slowed', fn: (s) => c(s).qDem > 20 && c(s).disp >= 0.999 && c(s).qDem > c(s).qSup + 1, color: 'amber' });
  m.lamp(650, 440, { label: 'Pumps stopped: tank pressure low-low (inert gas)', fn: (s) => s.cargo.stop, color: 'red' });
  m.lamp(650, 462, { label: 'Power packs tripped', fn: (s) => !!c(s).trip, color: 'red' }); m.dyn(800, 466, (s) => c(s).trip, { cls: 'note' });
  m.text(40, 495, `Each pack ${CH.packQ} l/min at ${CH.pSet} bar: its compensator destrokes the pump to what the motors take; beyond that the pressure falls and the pumps slow down.`, { cls: 'note' });
  m.text(40, 511, `Cooler ${fmt(CH.ua / 1000, 0)} kW/K on sea water · oil alarm ${CH.tAlarm} °C, packs stopped at ${CH.tTrip} °C and at ${fmt(100 * CH.lvlTrip, 0)} % tank level · a tank below ${fmt(100 * CH.stripAt, 0)} % is stripped at ${fmt(100 * CH.stripSpeed, 0)} % speed`, { cls: 'note' });

  // ------------------------------------------------------------------ cargo heating
  m.box(1040, 90, 540, 790, 'CARGO HEATING');
  m.pipe([[1060, 150], [1180, 150]], 'stm', (s) => s.v.stmCargo && s.stm.pHdr > 1); m.valve(1120, 150, 'stmCargo', { label: 'Steam from the header', ly: 30, name: 'Cargo heating steam valve' });
  m.arrow(1186, 150, 0, 'stm'); m.text(1196, 154, 'to the heating coils', { cls: 'devlabel' });
  m.val(1340, 135, { label: 'Header', fn: (s) => s.stm.pHdr, unit: 'bar', dec: 1, w: 100 });
  m.val(1460, 135, { label: 'Steam to the coils', fn: (s) => c(s).qStm, unit: 'kg/h', dec: 0, w: 110 });
  m.val(1060, 215, { label: 'Heat to the cargo', fn: (s) => c(s).qHeat / 1000, unit: 'kW', dec: 0, w: 110 });
  m.val(1190, 215, { label: 'Oil in condensate', fn: (s) => s.stm.oilCont, unit: 'ppm', dec: 1, w: 110, alarm: 'BLR-OIL' });
  m.val(1320, 215, { label: 'Sea water', fn: (s) => s.env.tSea, unit: '°C', dec: 0, w: 90 });
  m.val(1430, 215, { label: 'Hotwell', fn: (s) => s.stm.hw.t, unit: '°C', dec: 0, w: 90 });
  m.dyn(1060, 275, (s) => (c(s).tSet ? `Cargo control room: keep the cargo at ${fmt(c(s).tSet, 0)} °C` : 'Cargo control room: no heating required'), { cls: 'mid' });
  m.text(1060, 310, 'Tank', { cls: 'devlabel' }); m.text(1200, 310, 'cargo °C', { cls: 'devlabel', anchor: 'end' }); m.text(1300, 310, 'coil', { cls: 'devlabel', anchor: 'end' }); m.text(1330, 310, 'steam to the coil', { cls: 'devlabel' });
  CH.tanks.forEach((t, i) => {
    const y = 336 + i * 44;
    m.text(1060, y + 6, t.name, { cls: 'mid' });
    m.dyn(1200, y + 6, (s) => fmt(c(s).tC[t.id], 1), { cls: 'mid', anchor: 'end' });
    m.lamp(1290, y, { fn: (s) => c(s).coil[t.id] && s.v.stmCargo && s.stm.pHdr > 1, color: 'amber', r: 7 });
    m.button(1330, y - 13, 110, 26, 'COIL OPEN', () => sim.set(`chy.coil.${t.id}`, 1, `${t.name} heating coil opened`), { active: (s) => !!c(s).coil[t.id], color: 'amber' });
    m.button(1450, y - 13, 110, 26, 'COIL SHUT', () => sim.set(`chy.coil.${t.id}`, 0, `${t.name} heating coil shut`), { active: (s) => !c(s).coil[t.id] });
  });
  const notes = [
    `Coils ${fmt(CH.uaCoil / 1000, 1)} kW/K per tank on saturated steam; heat lost to the sea ${fmt(CH.uaSea / 1000, 1)} kW/K and to the`,
    `air ${fmt(CH.uaAir2 / 1000, 1)} kW/K per tank. A full tank changes its temperature by about a degree a day;`,
    'the steam it takes is seen at once on the boiler and in the hotwell.',
    'Oil in the condensate while the coils are in steam: a coil leaks. Shut the coils one tank',
    'at a time and watch the reading; keep the leaking coil shut and have it blanked.',
    'The hotwell can be drained to the bilge well to get rid of contaminated condensate.',
  ];
  notes.forEach((l, i) => m.text(1060, 620 + i * 16, l, { cls: 'note' }));
  m.val(1060, 740, { label: 'Trim (+ by stern)', fn: (s) => s.bal.trim, unit: 'm', dec: 2, w: 110 });
  m.val(1190, 740, { label: 'List (+ starboard)', fn: (s) => s.bal.heel, unit: '°', dec: 1, w: 110 });
  m.val(1320, 740, { label: 'Draught', fn: (s) => s.bal.draft, unit: 'm', dec: 2, w: 100 });
  m.val(1440, 740, { label: 'Cargo on board', fn: (s) => (cargoVol(c(s)) * CH.rho) / 1000, unit: 't', dec: 0, w: 120 });
  m.text(1060, 800, `Trim and list follow the cargo in the six tanks (${fmt(CAP, 0)} m³) and the ballast.`, { cls: 'note' });
  m.text(1060, 830, 'Power first: a pack takes up to 310 kW; connect enough generators before the cargo', { cls: 'note' });
  m.text(1060, 846, 'control room starts the pumps. Sea water to the oil cooler before a discharge.', { cls: 'note' });
  return m;
}
