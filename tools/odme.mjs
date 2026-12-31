// Slop tank decanting and the oil discharge monitor (odme.js): the interlock and the start sequence, the rate and the
// total, the interface and the automatic stop, the failures, the override, the regulation's conditions, the recorder,
// the Oil Record Book, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { OD, odmeAction, waterHead } from '../js/models/odme.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const ready = (sim) => { odmeAction(sim.s, 'start'); for (let t = 0; t < 200 && sim.s.od.mode !== 'on'; t += 2) sim.run(2); };

console.log('The interlock and the start sequence');
{ const sim = load('sea'), s = sim.s;
  T('the overboard valve refused before the system is operational (the starting interlock)', /interlock/.test(odmeAction(s, 'ovb', 1)) && s.od.ovb === 0);
  T('start: flushing, then the zero check, then operational in about 90 s', odmeAction(s, 'start') === '' && s.od.mode === 'flush' && (sim.run(70), s.od.mode === 'zero') && (sim.run(40), s.od.mode === 'on'), `mode ${s.od.mode} after 110 s`);
  T('the start-up and the zero check recorded', s.od.rec.length >= 2 && s.od.rec[0].why.includes('flushing') && s.od.rec[1].why === 'zero');
  T('the valve still refused with the pump stopped', /pump/.test(odmeAction(s, 'ovb', 1)));
  T('the pump at 100, 200 or 300 m³/h', /rates/.test(odmeAction(s, 'pump', { on: 1, q: 150 })) && odmeAction(s, 'pump', { on: 1, q: 200 }) === '');
  sim.run(10); T('the valve opens through the monitor: discharging, a start record', odmeAction(s, 'ovb', 1) === '' && (sim.run(5), s.od.discharging === 1) && s.od.rec[s.od.rec.length - 1].why === 'start'); }

console.log('The rate, the total and the interface');
{ const sim = load('sea'), s = sim.s; ready(sim); odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(300);
  const expect = (s.od.ppm * 1e-6 * s.od.flow * 1000) / s.od.speed;
  T('the rate is ppm x flow / speed: a few tenths of a litre per mile on settled water', Math.abs(s.od.rate - expect) < 0.05 && s.od.rate > 0.05 && s.od.rate < 2 && s.od.ppm > 5, `${f2(s.od.rate)} l/nm at ${f1(s.od.ppm)} ppm, ${s.od.flow} m³/h, ${f1(s.od.speed)} kn`);
  const w0 = s.od.tank.vW; sim.run(1800); T('the water goes down at the pump\u2019s rate, the total creeps up', Math.abs(w0 - s.od.tank.vW - 100) < 3 && s.od.total > 0.5 && s.od.total < 20, `${f1(w0 - s.od.tank.vW)} m³ in half an hour, total ${f1(s.od.total)} l`);
  T('ten-minute records while discharging', s.od.rec.filter((r) => r.why === '10 min').length >= 3, `${s.od.rec.filter((r) => r.why === '10 min').length}`);
  s.od.tank.vW = 50; odmeAction(s, 'pump', { on: 1, q: 300 }); sim.telegraph(7); sim.run(600);
  let t = 0; while (t < 3600 && s.od.ovb) { sim.run(10); t += 10; }
  T('the interface comes down to the suction: the oil content climbs, the rate passes 30 l/nm and the system closes the valve', !s.od.ovb && s.od.stopped === 1 && /above 30/.test(s.od.alarm) && al(s, 'OD-RATE') && waterHead(s.od.tank) < OD.entrain.h, `alarm "${s.od.alarm}", ${f2(waterHead(s.od.tank))} m of water above the suction, stopped ${s.od.stopped}`);
  T('the alarm and the stop recorded', s.od.rec.some((r) => r.why === 'alarm') && s.od.rec[s.od.rec.length - 1].why === 'stop');
  T('the valve refused while the alarm stands; the pump stopped and the alarm reset once the condition is gone', /alarm/.test(odmeAction(s, 'ovb', 1)) && odmeAction(s, 'pump', { on: 0 }) === '' && (sim.run(60), odmeAction(s, 'reset') === '') && s.od.alarm === '');
  const sim2 = load('sea'), q = sim2.s; ready(sim2); q.od.total = q.od.limitTotal - 0.05; odmeAction(q, 'pump', { on: 1, q: 200 }); sim2.run(10); odmeAction(q, 'ovb', 1); sim2.run(300);
  T('the total at 1/30 000 of the previous cargo: the discharge stopped for the voyage, no reset', !q.od.ovb && /total quantity/.test(q.od.alarm) && al(q, 'OD-TOTAL') && /limit|persists/.test(odmeAction(q, 'reset')), `total ${f1(q.od.total)} of ${f1(q.od.limitTotal)} l`); }

console.log('The failures, the fail-safe and the override');
{ const sim = load('sea'), s = sim.s; ready(sim); odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(120);
  sim.fault('od_sample', 1); sim.run(60); T('loss of sample: the failure alarm, the discharge stopped', !s.od.ovb && /sample/.test(s.od.fail) && al(s, 'OD-FAIL'), `"${s.od.fail}"`); sim.fault('od_sample', 0); sim.run(60); odmeAction(s, 'reset');
  odmeAction(s, 'ovb', 1); sim.run(60); sim.fault('od_speed', 1); sim.run(60); T('speed input lost: failure, stopped', !s.od.ovb && /speed/.test(s.od.fail)); sim.fault('od_speed', 0); sim.run(60); odmeAction(s, 'reset');
  odmeAction(s, 'ovb', 1); sim.run(60); const tot = s.od.total; sim.fault('od_power', 1); sim.run(30); T('power failure: the valve closed by the fail-safe control, the total retained', !s.od.ovb && Math.abs(s.od.total - tot) < 0.01 && s.od.mode === 'on'); sim.fault('od_power', 0); sim.run(10);
  T('manual override: the valve opens without the system; logged in the book', odmeAction(s, 'override', 1) === '' && al(s, 'OD-OVERRIDE') === false && (sim.run(5), al(s, 'OD-OVERRIDE')) && odmeAction(s, 'stop') === '' && odmeAction(s, 'ovb', 1) === '' && s.od.orb.some((e) => /override/.test(e.text)));
  odmeAction(s, 'ovb', 0); odmeAction(s, 'override', 0); }

console.log('Where the regulation allows it');
{ const sim = load('sea'), s = sim.s; ready(sim); odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(60);
  T('more than 50 miles off, en route, outside special areas, the monitor on: permitted', s.od.legal === 1 && s.od.illegal === 0 && !al(s, 'OD-ILLEGAL'));
  odmeAction(s, 'land', 30); sim.run(60); T('inside 50 miles: the discharge unlawful, alarmed and counted', s.od.legal === 0 && s.od.illegal > 30 && al(s, 'OD-ILLEGAL'), `${f1(s.od.illegal)} s`);
  odmeAction(s, 'land', 80); odmeAction(s, 'special', 1); sim.run(60); T('in a special area: unlawful', s.od.legal === 0); odmeAction(s, 'special', 0);
  sim.telegraph(0); sim.run(900); T('stopped (not en route): unlawful', s.od.enRoute === 0 && s.od.legal === 0, `${f1(s.ship.kn)} kn`);
  T('the Oil Record Book entry carries the quantities and the place', odmeAction(s, 'orb') === '' && /m³ of water/.test(s.od.orb[s.od.orb.length - 1].text) && /nm from the nearest land/.test(s.od.orb[s.od.orb.length - 1].text)); }

console.log('Saved states');
{ const sim = load('sea'); const snap = JSON.parse(sim.snapshot()); delete snap.od; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model with the tank settled', !!sim2.s.od && sim2.s.od.tank.vW > 100 && sim2.s.od.limitTotal > 0);
  const sim3 = load('sea'); ready(sim3); odmeAction(sim3.s, 'pump', { on: 1, q: 200 }); sim3.run(10); odmeAction(sim3.s, 'ovb', 1); sim3.run(700); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(5);
  T('the records and the discharge survive a save', sim4.s.od.rec.length === sim3.s.od.rec.length && sim4.s.od.discharging === 1); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
