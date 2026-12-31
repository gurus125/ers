// The battery energy storage system: the pack and its converter, the modes the power management uses it
// in, the modules' temperatures and the cooling, the battery space with its ventilation, gas detection and
// suppression, the runaway record, the repairs.
import { Mimic } from '../svg.js';
import { BS, bessAction, bessAvail } from '../../models/bess.js';
import { fmt, hms } from '../../core/util.js';

export function bess(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.bs;
  const go = (op, arg, label) => { const why = bessAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  m.title('Battery Energy Storage: Peak Shaving, Spinning Reserve, the Cells\u2019 Heat and the Battery Space', 'a 1 MWh pack on the main switchboard through its converter \u00b7 the power management uses it to shave the peaks, as a spinning reserve and to carry the board through a blackout \u00b7 a faulty cell heats itself, the cooling and the management hold it, or it runs away: off-gas, hydrogen, the suppression');
  // ---------------------------------------------------------------- the pack and the converter
  m.box(20, 90, 760, 290, 'THE PACK AND THE CONVERTER \u00b7 THE MODE');
  m.val(40, 130, { label: 'STATE OF CHARGE', fn: (s) => X(s).soc * 100, unit: '%', dec: 1, w: 130, alarm: ['BS-SOC-L'] });
  m.val(180, 130, { label: 'POWER (+ OUT)', fn: (s) => X(s).p, unit: 'kW', dec: 0, w: 120 });
  m.val(310, 130, { label: 'DC VOLTAGE', fn: (s) => X(s).v, unit: 'V', dec: 0, w: 100 });
  m.val(420, 130, { label: 'DC CURRENT', fn: (s) => X(s).i, unit: 'A', dec: 0, w: 100 });
  m.val(530, 130, { label: 'AVAILABLE', fn: (s) => bessAvail(s), unit: 'kW', dec: 0, w: 100 });
  m.val(640, 130, { label: 'CYCLES', fn: (s) => X(s).cycles, unit: '', dec: 1, w: 90 });
  const bar = m.el('rect', { x: 40, y: 186, width: 0, height: 14, fill: '#9bd64a' }); m.el('rect', { x: 40, y: 186, width: 720, height: 14, fill: 'none', stroke: '#9fb3c8' });
  m.el('line', { x1: 40 + 720 * BS.socMin, y1: 182, x2: 40 + 720 * BS.socMin, y2: 204, stroke: '#ffb347' }); m.el('line', { x1: 40 + 720 * BS.socMax, y1: 182, x2: 40 + 720 * BS.socMax, y2: 204, stroke: '#ffb347' });
  m.text(40, 216, '0 %', { cls: 'gnum' }); m.text(760, 216, '100 %', { cls: 'gnum', anchor: 'end' }); m.text(400, 216, `the window ${BS.socMin * 100}\u2013${BS.socMax * 100} %`, { cls: 'gnum', anchor: 'middle' });
  m.on((s) => bar.setAttribute('width', 720 * X(s).soc));
  m.lamp(50, 234, { label: 'converter on the board', fn: (s) => !!X(s).cb });
  m.lamp(250, 234, { label: 'carrying the board alone', color: 'amber', fn: (s) => !!X(s).carrying });
  m.lamp(480, 234, { label: 'tripped by the BMS', color: 'red', fn: (s) => !!X(s).trip });
  m.lamp(650, 234, { label: 'ESD', color: 'red', fn: (s) => !!X(s).esd });
  m.button(40, 254, 90, 26, 'CLOSE', () => go('close', null, 'Battery converter closed on the board'), { active: (s) => !!X(s).cb });
  m.button(136, 254, 90, 26, 'OPEN', () => go('open', null, 'Battery converter opened'), {});
  m.button(232, 254, 90, 26, 'RESET', () => go('reset', null, 'Battery trip reset'), { active: (s) => !!X(s).trip, color: 'red' });
  m.button(328, 254, 90, 26, 'ESD', () => go('esd', null, 'BATTERY EMERGENCY SHUTDOWN'), { active: (s) => !!X(s).esd, color: 'red' });
  m.button(424, 254, 110, 26, 'ESD RESET', () => go('esdreset', null, 'Battery emergency shutdown reset'), {});
  [['standby', 'STAND-BY'], ['peak', 'PEAK SHAVING'], ['reserve', 'SPINNING RESERVE'], ['charge', 'CHARGE']].forEach(([id, lbl], j) => m.button(40 + j * 150, 288, 144, 26, lbl, () => go('mode', id, `Battery mode ${lbl}`), { active: (s) => X(s).mode === id }));
  m.dyn(40, 332, (s) => { const x = X(s); return x.mode === 'peak' ? `peak shaving: the sets kept at ${BS.peak.base * 100} % of their capacity, the peak above it from the battery (up to ${BS.pDis} kW), charging back below ${BS.peak.hold * 100} %` : x.mode === 'reserve' ? `spinning reserve: ${fmt(bessAvail(s), 0)} kW ready in an instant - the power management lets the sets run to 95 % before the next start, and a heavy consumer counts it` : x.mode === 'charge' ? `charging at up to ${BS.pChg} kW from the board` : 'stand-by: on the board, carrying nothing'; }, { cls: 'note' });
  m.dyn(40, 350, (s) => `a blackout: the converter forms the grid and carries the board alone for up to ${BS.ride.tMax / 60} min above ${BS.ride.socMin * 100} % while the power management starts a set`, { cls: 'note' });
  m.dyn(40, 368, (s) => { const x = X(s); return `shaved so far ${fmt(x.shaved, 0)} kWh, the highest peak ${fmt(x.peakMax, 0)} kW \u00b7 ${x.trip ? 'TRIP: ' + x.trip.slice(0, 60) : x.bms ? 'BMS: ' + x.bms : 'BMS healthy'}`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the modules and the space
  m.box(800, 90, 780, 290, 'THE MODULES \u00b7 THE COOLING \u00b7 THE BATTERY SPACE');
  for (let k = 0; k < BS.nMod; k++) { const x = 820 + k * 124; const r = m.el('rect', { x, y: 126, width: 112, height: 40, fill: '#1b2630', stroke: '#9fb3c8', rx: 3 }); m.text(x + 56, 142, `MODULE ${k + 1}`, { cls: 'gnum', anchor: 'middle' }); m.dyn(x + 56, 160, (s) => `${fmt(X(s).tMod[k], 0)} \u00b0C${X(s).runaway[k] === 1 ? ' RUNAWAY' : X(s).runaway[k] === 2 ? ' burnt' : ''}`, { cls: 'note', anchor: 'middle' }); m.on((s) => { const T = X(s).tMod[k]; r.setAttribute('fill', X(s).runaway[k] ? '#5a1a1a' : T > BS.lim.tTrip ? '#5a3a1a' : T > BS.lim.tAl ? '#4a4020' : '#1b2630'); }); }
  m.val(820, 186, { label: 'WARMEST MODULE', fn: (s) => Math.max(...X(s).tMod), unit: '\u00b0C', dec: 1, w: 130, alarm: ['BS-TEMP'] });
  m.val(960, 186, { label: 'ROOM', fn: (s) => X(s).tRoom, unit: '\u00b0C', dec: 1, w: 90 });
  m.val(1060, 186, { label: 'HYDROGEN', fn: (s) => (X(s).h2 / BS.h2lel) * 100, unit: '% LEL', dec: 0, w: 120, alarm: ['BS-H2'] });
  m.val(1190, 186, { label: 'CARBON MONOXIDE', fn: (s) => X(s).co, unit: 'ppm', dec: 0, w: 140, alarm: ['BS-CO'] });
  m.val(1340, 186, { label: 'JOULE HEAT', fn: (s) => (X(s).i * X(s).i * BS.r) / 1000, unit: 'kW', dec: 1, w: 110 });
  m.val(1460, 186, { label: 'RUNAWAYS', fn: (s) => X(s).run, unit: '', dec: 0, w: 100 });
  m.lamp(830, 242, { label: 'cooling unit', fn: (s) => !s.f.bs_cool });
  m.lamp(960, 242, { label: 'space ventilation', fn: (s) => !!X(s).vent && !s.f.bs_vent && s.el.bus.live });
  m.lamp(1140, 242, { label: 'suppression released', color: 'amber', fn: (s) => !!X(s).supp });
  m.lamp(1340, 242, { label: 'THERMAL RUNAWAY', color: 'red', fn: (s) => !!X(s).run });
  m.lamp(1502, 242, { label: 'EXPLODED', color: 'red', fn: (s) => !!X(s).exploded });
  m.button(820, 260, 130, 26, 'VENTILATION', () => go('vent', X(sim.s).vent ? 0 : 1, X(sim.s).vent ? 'Battery space ventilation stopped' : 'Battery space ventilation started'), { active: (s) => !!X(s).vent });
  m.button(960, 260, 160, 26, 'RELEASE SUPPRESSION', () => go('supp', 1, 'Battery rack water mist released'), { active: (s) => !!X(s).supp, color: 'red' });
  m.button(1130, 260, 120, 26, 'SUPP. OFF', () => go('supp', 0, 'Battery rack water mist stopped'), {});
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.text(820, 304, 'WORK (converter open, the space ventilated and cool)', { cls: 'gnum' });
  [['bsmodule', 'MODULE'], ['bscool', 'COOLING UNIT'], ['bsvent', 'FAN'], ['bsbms', 'BMS'], ['bsroom', 'SPACE REBUILT']].forEach(([id, lbl], j) => m.button(820 + j * 150, 312, 144, 26, lbl, start(id, lbl.toLowerCase()), { active: (s) => s.mt.jobs.some((a) => a.id === id) }));
  m.dyn(820, 354, (s) => { const x = X(s); return x.events.length ? `${hms(x.events[x.events.length - 1].t)} ${x.events[x.events.length - 1].text.slice(0, 110)}` : 'no event'; }, { cls: 'note' });
  m.dyn(820, 372, (s) => `modules ${fmt(BS.cMod / 1e6, 1)} MJ/K, cooled at ${BS.uaCool} W/K; a faulty cell\u2019s heat grows above ${BS.fault.tGrow} \u00b0C; the runaway above ${BS.fault.tRun} \u00b0C: ${fmt((BS.E / BS.nMod) * BS.run.gas, 0)} m\u00b3 of gas into ${BS.room.V} m\u00b3 against ${BS.room.vent} m\u00b3/s`, { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 400, 1560, 340, 'WHAT THE PUBLISHED SOURCE SAYS (paraphrased, cited in the reference data) \u00b7 WHAT THE PHYSICS SAYS');
  ['EMSA, Guidance on the Safety of Battery Energy Storage Systems on-board ships, version 1.0 (2023): 1.1.4 the battery management system monitors the cells\u2019 temperature continuously and cuts off',
    'on over-temperature; the operator\u2019s system reports at least the state of charge, the voltage, the state of health and the temperature; the hazards begin with an internal cell failure causing a',
    'thermal runaway, and the propagation is to be contained within the smallest battery unit; 2.2.1.1 detection of off-gas (electrolyte vapour, carbon monoxide, methane, hydrogen), heat and',
    'smoke in the racks, ambient temperature monitoring with alarms at a manned station, the equipment de-energised on gas detection; 2.2.1.2 A-60 boundaries to a category A machinery space;',
    '2.2.2 ventilation continuous and coordinated with the firefighting strategy, the off-gas never vented into the room, the room sized for air circulation and temperature control; on the release',
    'of a water agent the ventilation activated; 3.1.2.2 a propagation test, 3.1.2.3 a gas and explosion analysis; 4.1.2 emergency procedures. The class notations for batteries ask the same in their',
    'own words. This plant: the pack\u2019s size, resistance and heat capacity, the cooling, the cell fault and its growth, the runaway\u2019s heat and gas, the room, the fan and the limits are the simulator\u2019s own.',
    'What the physics says: a faulty cell\u2019s heat grows with its temperature; the cooling holds it below the trip, the management disconnects the pack, and the runaway comes only when the cooling is',
    'lost or the fault is severe. A runaway module gives hydrogen faster than the fan clears it: the gas alarm is the moment to de-energise, release the water mist into the rack and keep everyone out;',
    'with the fan stopped the hydrogen passes its limit and the burning module lights it. The water mist cools the neighbours below the propagation and the heat of the rack; the module is lost either way.',
    'The converter: the peak above the sets\u2019 comfortable load comes from the pack and goes back in the quiet; as a spinning reserve it lets the sets run harder and releases a heavy consumer; alone it',
    'forms the grid for a quarter of an hour while a set starts - a blackout the ship does not notice.',
  ].forEach((t, j) => m.text(40, 440 + j * 18, t, { cls: 'note' }));
  m.dyn(40, 676, (s) => `now: ${fmt(X(s).soc * 100, 0)} % charged, ${X(s).mode}, ${fmt(Math.max(...X(s).tMod), 0)} \u00b0C warmest, hydrogen ${fmt((X(s).h2 / BS.h2lel) * 100, 0)} % LEL, ${X(s).run ? 'RUNAWAY' : 'no runaway'}`, { cls: 'note' });
  return m;
}
