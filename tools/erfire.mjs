// Engine room fire, boundary and CO2 system: the functions of the model; the space without a fire; detection
// and spread of the smoke; water mist in its zone; a fire left alone; a shut space without gas; the release
// procedure; the holding time with and without boundary cooling; ventilating too early; a stuck damper;
// bottles short of content; dead pilot cylinders; a hasty release; faults of the detection; recharging;
// states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ERF, ZONES, co2Mass, co2Final, oxygenAt, oxygenFactor, oxygenUse, seatTemp, airExchange } from '../js/models/erfire.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
/** A fire in the purifier room left to grow for `grow` seconds, then the space closed down in the right order. */
const closedDown = (opt = {}) => {
  const sim = load('sea'); if (opt.pre) opt.pre(sim);
  sim.fault('fire_er', 1); sim.run(opt.grow ?? 180);
  sim.fire('evac'); sim.bridge(4); sim.telegraph(4); sim.run(60);
  sim.set('fire.qcv', 1, 'Quick-closing valves tripped'); sim.motor('erf1', 'stop'); sim.motor('erf2', 'stop'); sim.fire('damp'); sim.fire('flap'); sim.run(80);
  return sim;
};
const release = (sim) => { sim.fire('cabinet'); sim.fire('pv1'); sim.fire('pv2'); };

console.log('Functions');
{
  T('bottles: 96 of 45 kg; their free gas covers 40 % of the gross volume of the space', co2Mass() === 4320 && co2Mass() * ERF.vSpec >= 0.4 * ERF.vol, `${f0(co2Mass() * ERF.vSpec)} m³ for ${f0(0.4 * ERF.vol)} m³`);
  T('concentration in a tight space: about a third, the oxygen below what flames need', near(co2Final(co2Mass()), 33.2, 0.2) && oxygenAt(co2Final(co2Mass())) < ERF.o2Out, `${f1(co2Final(co2Mass()))} % CO2, ${f1(oxygenAt(co2Final(co2Mass())))} % oxygen`);
  T('... with the bottles 40 % short the oxygen stays above it', near(co2Mass(1), 2592, 0.5) && oxygenAt(co2Final(co2Mass(1))) > ERF.o2Out, `${f1(co2Final(co2Mass(1)))} % CO2, ${f1(oxygenAt(co2Final(co2Mass(1))))} % oxygen`);
  T('oxygen factor: nothing below 15 %, everything above 18 %', oxygenFactor(15) === 0 && oxygenFactor(14) === 0 && near(oxygenFactor(16.5), 0.5, 1e-9) && oxygenFactor(18) === 1 && oxygenFactor(21) === 1);
  T('oxygen used by the fully developed fire: from the heat per kg of oxygen', near(oxygenUse(ERF.qMax) * 60, 0.459, 0.005), `${f2(oxygenUse(ERF.qMax) * 60)} % per minute`);
  T('seat temperature from the heat stored', seatTemp(0) === 60 && near(seatTemp(0.5), 410, 1e-9));
  const shut = { fans: 0, damp: 1, flap: 1, stuck: 0, er: 0, me: 0, dg: 0 };
  T('air exchange: fans and open dampers, shut boundary, fans against shut dampers', near(airExchange({ ...shut, fans: 2, damp: 0 }), 2 * ERF.qFan + ERF.qNat + ERF.qLeak, 1e-9) && near(airExchange(shut), ERF.qLeak, 1e-9) && near(airExchange({ ...shut, fans: 2 }), 2 * ERF.fanShut * ERF.qFan + ERF.qLeak, 1e-9));
  T('... funnel flaps left open, one damper stuck, engines drawing air', near(airExchange({ ...shut, flap: 0 }), 0.7, 1e-9) && near(airExchange({ ...shut, stuck: 1 }), 2.6, 1e-9) && near(airExchange({ ...shut, me: 1, dg: 2 }), 14.5, 1e-9));
}

console.log('No fire');
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.run(600);
  T('at sea: all zones normal, air in the space, bottles full, nobody counted, no alarm', x.zones.every((z) => z === 0) && near(x.o2, 21, 1e-6) && x.cco2 === 0 && x.mLeft === 4320 && !x.detect && x.in === 0 && s.al.n === 0);
  T('... ventilated by both fans and the engines', x.qv > 30, `${f1(x.qv)} m³/s`);
}

console.log('Detection, water mist');
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fire_er', 1); sim.run(15);
  const early = x.detect; sim.run(8);
  T('purifier room: the zone comes into alarm after the detector has responded', !early && x.detect === 1 && x.zones[0] === 1 && x.zone === ZONES[0] && al(s, 'FIRE-ER'));
  T('... three persons in the engine room', x.in === 3 && !x.evac);
  sim.motor('firep', 'start'); sim.set('fire.mist', 1, 'Local water mist release, purifier room'); const t = until(sim, (z) => z.fire.out === 1, 120);
  T('water mist in the purifier room puts the small fire out', t > 0 && t < 60 && x.er === 0 && !s.f.fire_er, `${f0(t)} s`);
  sim.run(600);
  T('... the seat never became hot: no re-ignition; the zone stays in alarm until the panel is reset', x.reflash === 0 && x.tSeat < 100 && x.detect === 1 && x.out === 1, `${f0(x.tSeat)} °C`);
  const rs = sim.fire('reset'); sim.run(2);
  T('... panel reset from the fire control station: all zones normal again', rs === '' && x.out === 0 && x.in === 0 && !x.detect && x.zones.every((z) => z === 0));
}
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fire_dg', 1); sim.run(25);
  T('generator flat: its own zone', x.zones[1] === 1 && x.zones[0] === 0 && x.zone === ZONES[1]);
  sim.motor('firep', 'start'); sim.set('fire.mist', 1, 'Local water mist release, purifier room'); sim.run(40); const e1 = x.er;
  sim.set('fire.mistDg', 1, 'Local water mist release, generator flat'); const t = until(sim, (z) => z.fire.out === 1, 120);
  T('... mist in the wrong zone does nothing, in the right zone it puts the fire out', e1 > 0.15 && t > 0 && x.er === 0, `${f2(e1)} before, out after ${f0(t)} s`);
}
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fire_er', 1); sim.run(360);
  T('left alone with the ventilation running: fully developed within minutes, smoke everywhere', x.er > 0.9 && x.smoke > 0.95 && x.zones.every((z) => z === 1), `${f1((x.er * ERF.qMax) / 1000)} MW`);
  T('... the watch has left through the smoke, the purifiers have tripped', x.in === 0 && !!x.evac && !!s.m.hpur1.trip && x.tSeat > 400);
  T('... the oxygen hardly falls while the fans run', x.o2 > 19.5, `${f1(x.o2)} %`);
}

console.log('Shut space without gas');
{
  const sim = closedDown(), s = sim.s, x = s.fire; const e0 = x.er, q0 = x.qv; sim.run(1800);
  T('closed down: the fire uses up its oxygen and is starved, slowly', q0 < 1 && x.o2 < 15.6 && x.er < 0.25 && x.er < e0, `air exchange ${f1(q0)} m³/s; after 30 min ${f1(x.o2)} % oxygen, ${f1((x.er * ERF.qMax) / 1000)} MW`);
  T('... nobody inside, muster complete', x.in === 0 && x.muster === 1 && x.cas === 0);
}

console.log('Release of the gas');
{
  const sim = load('sea'), s = sim.s, x = s.fire;
  T('valves cannot be opened with the cabinet shut', sim.fire('pv1') !== '' && !x.pv1);
  sim.fire('cabinet'); sim.run(5);
  T('cabinet door: alarm in the space, both fans stopped, alarm at the control station', x.cab === 1 && !!x.evac && !s.m.erf1.on && !s.m.erf2.on && al(s, 'CO2-CAB'));
  T('... shut again', sim.fire('cabinet') === '' && x.cab === 0);
}
{
  const sim = closedDown(), s = sim.s, x = s.fire; release(sim); sim.run(25); const before = x.dis; sim.run(7);
  T('both valves: discharge after the time delay', !before && x.dis === 1 && x.co2 === 1 && al(s, 'CO2-DIS'));
  sim.run(118);
  T('85 % of the gas within two minutes', x.mOut / 4320 > 0.85, `${f0((100 * x.mOut) / 4320)} %`);
  const t = until(sim, (z) => z.fire.out === 1, 300) + 150;
  T('flames out', x.er === 0 && x.out === 1 && t < 300, `${f0(t)} s after the valves`);
  sim.run(300);
  T('concentration held in the shut space', x.cco2 > 30 && x.o2 < ERF.o2Out && al(s, 'ER-O2-L') && x.mLeft === 0, `${f1(x.cco2)} % CO2, ${f1(x.o2)} % oxygen`);
  T('nobody was in the space', x.cas === 0 && x.muster === 1);
  T('there is one charge', sim.fire('pv1') !== '' && sim.fire('manual') !== '');
  const hot = x.tSeat; sim.run(900);
  T('holding time: the seat cools slowly, no re-ignition while the space stays shut', hot > 350 && x.tSeat < hot - 60 && x.tSeat > ERF.tIgn && x.reflash === 0, `${f0(hot)} → ${f0(x.tSeat)} °C in 15 min`);
  // boundary cooling from the emergency fire pump (black-out after the quick-closing valves)
  sim.fire('bc'); sim.run(60); const noWater = x.tSeat; sim.motor('efp', 'start'); sim.run(600);
  T('boundary cooling needs the fire main; with it the seat is below the ignition temperature in minutes', s.fm.pDeck > 4 && x.tSeat < ERF.tIgn && x.tSeat < noWater - 80, `${f0(noWater)} → ${f0(x.tSeat)} °C in 10 min`);
  T('... safe to enter only after ventilating', !(x.o2 >= ERF.safeO2 && x.cco2 <= ERF.safeCo2));
}
{
  // generators left running: there is power to start the fans again too early
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fire_er', 1); sim.run(180);
  sim.fire('evac'); sim.bridge(4); sim.telegraph(4); sim.run(140); sim.motor('erf1', 'stop'); sim.motor('erf2', 'stop'); sim.fire('damp'); sim.fire('flap');
  release(sim); sim.run(240); const out = x.out, o2 = x.o2;
  sim.fire('damp'); sim.fire('flap'); sim.motor('erf1', 'start'); sim.motor('erf2', 'start'); const t = until(sim, (z) => z.fire.reflash > 0, 900);
  T('ventilated three minutes after the flames went out: re-ignition on the hot seat', out === 1 && o2 < 15.5 && t > 0 && x.er > 0 && x.reflash === 1, `after ${f0(t)} s at ${f1(x.o2)} % oxygen, seat ${f0(x.tSeat)} °C`);
  T('... and no gas left', x.mLeft === 0 && sim.fire('pv2') !== '');
}

console.log('Malfunctions');
{
  const a = closedDown({ pre: (q) => q.fault('fire_damper', 1) }), x = a.s.fire;
  T('damper stuck open: more air exchange with the boundary shut', x.qv > 2.5, `${f1(x.qv)} m³/s`);
  T('... closing by hand is refused while there is nothing to close', load('sea').fire('dhand') !== '');
  release(a); a.run(180); const out = x.out; const t = until(a, (z) => z.fire.reflash > 0, 2400, 5);
  T('... the gas escapes: flames out at first, re-ignition when the oxygen is back', out === 1 && t > 300 && x.reflash === 1, `${f0(t / 60)} min after the flames went out, ${f1(x.cco2)} % CO2 left`);
  const b = closedDown({ pre: (q) => q.fault('fire_damper', 1) }), y = b.s.fire; b.fire('dhand'); b.run(95);
  T('... closed by hand in a minute and a half', y.dHand === 1 && y.qv < 1);
  release(b); b.run(2400);
  T('... then the gas stays in: no re-ignition in 40 minutes', y.out === 1 && y.reflash === 0 && y.cco2 > 30, `${f1(y.cco2)} % CO2`);
}
{
  const sim = closedDown({ pre: (q) => q.fault('co2_short', 1) }), x = sim.s.fire; release(sim); sim.run(900);
  T('bottles short: the fire is knocked down but not out', x.mOut < 2900 && x.cco2 < 26 && x.o2 > 14.5 && x.out === 0 && x.er > 0 && x.er < 0.2, `${f0(x.mOut)} kg, ${f1(x.cco2)} % CO2, ${f1(x.o2)} % oxygen, ${f2((x.er * ERF.qMax) / 1000)} MW`);
}
{
  const sim = closedDown({ pre: (q) => q.fault('co2_pilot', 1) }), x = sim.s.fire; release(sim); sim.run(90);
  T('pilot cylinders empty: both valves open and nothing happens', !x.dis && !x.used && x.mLeft === 4320);
  sim.fire('manual'); sim.run(ERF.manual - 5); const before = x.dis; sim.run(10);
  T('... released by hand in the CO2 room, two and a half minutes later', !before && x.dis === 1);
  const t = until(sim, (z) => z.fire.out === 1, 400);
  T('... flames out', t > 0 && x.out === 1);
}
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fire_er', 1); sim.run(40); release(sim); sim.run(40);
  T('released in haste: persons in the space when the gas came', x.used === 1 && x.cas >= 2, `${x.cas} persons`);
  sim.run(900);
  T('... and with the main engine running the gas is drawn out: the fire burns on', s.me.rpm > 100 && x.cco2 < 12 && x.er > 0.3 && x.out === 0, `${f1(x.cco2)} % CO2 after 15 min, ${f1((x.er * ERF.qMax) / 1000)} MW`);
}
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fd_loop', 1); sim.run(30);
  T('loop open: fault alarm, two zones not monitored', al(s, 'FIRE-FAULT') && x.zones[0] === 2 && x.zones[3] === 2 && !x.detect);
  sim.fault('fire_er', 1); const t = until(sim, (z) => z.fire.detect === 1, 300);
  T('... a fire in the purifier room is found late, by the smoke in the casing', t > 30 && x.zones[5] === 1 && x.zone === ZONES[5] && x.zones[0] === 2, `${f0(t)} s`);
}
{
  const sim = load('sea'), s = sim.s, x = s.fire; sim.fault('fd_false', 1); let ch = 0, last = 0, ref = 0;
  for (let k = 0; k < 900; k++) { sim.run(1); if (x.detect && !last) ch++; last = x.detect; if (x.detect && k % 10 === 0 && sim.fire('reset')) ref++; }
  T('dirty detector: the workshop zone is back in alarm after each reset, no smoke, no fire', ch >= 3 && ref > 0 && x.er === 0 && x.smoke === 0 && x.zones.slice(0, 4).every((z) => z === 0), `${ch} alarms in a quarter of an hour, ${ref} resets refused while dust was in the air`);
  sim.fire('iso:4'); sim.run(20);
  T('... isolated at the fire control station: its detectors disconnected at the panel, no fire alarm, the fault alarm says that a zone is not monitored', !x.detect && x.iso[4] === 1 && s.fd.det['S2-05'].iso === 1 && x.zones[4] === 3 && al(s, 'FIRE-FAULT') && !al(s, 'FIRE-ER'));
  sim.set('mt.req', 'start:fddet', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (z) => z.mt.hist.some((r) => r.id === 'fddet' && r.res === 'done'), 3600, 10);
  sim.fire('iso:4'); sim.run(300);
  T('... detector cleaned, zone back in service', !s.f.fd_false && x.iso[4] === 0 && s.fd.det['S2-05'].iso === 0 && x.zones[4] === 0 && !x.detect && !al(s, 'FIRE-FAULT'));
}

console.log('Recharging, older states');
{
  const sim = load('inport'), s = sim.s, x = s.fire; sim.fire('cabinet'); sim.fire('pv1'); sim.fire('pv2'); sim.run(400);
  T('discharged in port without a fire: bottles empty, gas in the space', x.used === 1 && x.mLeft === 0 && x.cco2 > 5);
  sim.fire('pv1'); sim.fire('pv2'); sim.fire('cabinet');
  sim.set('mt.req', 'start:co2weigh', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (z) => z.mt.hist.some((r) => r.id === 'co2weigh' && r.res === 'done'), 7200, 10); sim.run(30);
  T('bottles recharged ashore: full again, discharge alarm cleared', x.mLeft === 4320 && x.used === 0 && x.co2 === 0 && !al(s, 'CO2-DIS'));
}
{
  const sim = load('sea'); const j = JSON.parse(sim.snapshot());
  for (const k of Object.keys(j.fire)) if (!['er', 'detect', 'zone', 'co2', 'co2T', 'fmP', 'qcv', 'mist', 'out', 'mistOn'].includes(k)) delete j.fire[k];
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(60); const x = old.s.fire;
  T('a state saved by an older version: zones, air in the space and full bottles', Array.isArray(x.zones) && x.zones.length === 6 && near(x.o2, 21, 1e-6) && x.mLeft === 4320 && old.s.al.n === 0);
  old.fault('fire_er', 1); old.run(200); old.set('fire.co2', 1, 'CO2 released to engine room'); old.run(5);
  T('... a release recorded the old way starts the discharge at once', x.dis === 1 && x.used === 1);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nengine room fire: all checks passed');
process.exit(fails ? 1 : 0);
