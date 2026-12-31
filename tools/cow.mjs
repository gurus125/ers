// Crude oil washing (cow.js): the conditions of the start, the machines and the programme, the residue, the stripping
// and the pool, the inert gas condition lost and regained, the source and the slop tank, the analyser against the
// portable instrument, the dips and the record, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CW, cowAction, residueShare, sourceOk } from '../js/models/cow.js';
import { CAP } from '../js/models/cargohyd.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const discharging = () => { const sim = load('inport'), s = sim.s; for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1);
  s.chy.v['2p'] = 250; s.chy.v['2s'] = 8500; s.bal.cargo = Object.values(s.chy.v).reduce((a, v) => a + v, 0) / CAP; sim.valve('chCool', 1); sim.valve('stmCargo', 0); if (!s.m.chp1.on) sim.motor('chp1', 'start'); if (!s.m.chp2.on) sim.motor('chp2', 'start'); sim.run(5); s.chy.sel['2p'] = 0; sim.set('env.cargoRate', 1500, null); s.od.tank.vW = 0; s.od.tank.vO = 60; sim.run(300); return sim; };
const ready = (sim) => { const s = sim.s; cowAction(s, 'rotcheck', '2p'); cowAction(s, 'blanks', 1); cowAction(s, 'strip', 1); cowAction(s, 'pump', { on: 1, pSet: 10 }); sim.run(20); };

console.log('The conditions of the start');
{ const sim = discharging(), s = sim.s;
  T('the discharge goes on with COT 2P off it: 2P empty, 2S falling, the inert gas condition met', s.chy.v['2p'] < 300 && s.cargo.rate > 1000 && s.cw.igOk === 1, `rate ${f1(s.cargo.rate)} m³/h, O2 ${f1(s.cw.o2Deck)} %, ${f1(s.cw.pIg)} kPa`);
  T('refused: the washing pump, the heater, the rotation, the blanks, the condition - in turn', /pump/.test(cowAction(s, 'start', '2p')) && (cowAction(s, 'pump', { on: 1, pSet: 10 }), sim.valve('stmCargo', 1), /heating/.test(cowAction(s, 'start', '2p'))) && (sim.valve('stmCargo', 0), /rotation/.test(cowAction(s, 'start', '2p'))) && (cowAction(s, 'rotcheck', '2p'), /blank/.test(cowAction(s, 'start', '2p'))));
  cowAction(s, 'blanks', 1); sim.valve('igDeck', 0); s.igg.pDeck = 0; sim.run(2); const r = cowAction(s, 'start', '2p'); T('the deck delivery shut and the pressure gone: the start refused on the inert gas condition', /inert gas/.test(r), r); sim.valve('igDeck', 1); sim.run(300);
  T('a full tank cannot be washed', /discharged first/.test(cowAction(s, 'start', '1p')));
  cowAction(s, 'source', '2p'); T('the source must be lowered a metre: a full tank refused for the pump', (cowAction(s, 'pump', { on: 0 }), cowAction(s, 'source', '1p'), /lowered/.test(cowAction(s, 'pump', { on: 1 }))));
  cowAction(s, 'source', 'slop'); s.od.tank.vW = 100; T('the slop tank is no source with water in it', /slop tank/.test(cowAction(s, 'pump', { on: 1 }))); s.od.tank.vW = 0; T('with only crude it is', cowAction(s, 'pump', { on: 1 }) === '' && sourceOk(s)); cowAction(s, 'pump', { on: 0 }); cowAction(s, 'source', '2s');
  cowAction(s, 'pump', { on: 1, pSet: 10 }); cowAction(s, 'strip', 1); sim.run(20); T('everything in place: the wash starts', cowAction(s, 'start', '2p') === '' && s.cw.tanks['2p'].washing === 1); }

console.log('The programme, the residue, the stripping and the pool');
{ const sim = discharging(), s = sim.s; ready(sim); cowAction(s, 'start', '2p'); sim.run(60);
  T('two machines at about 10 bar: about 220 m³/h to the tank and the same stripped out, no pool', s.cw.pump.p > 9 && s.cw.pump.q > 200 && s.cw.pump.q < 240 && s.cw.strip.q > 200 && s.cw.tanks['2p'].pool < 2, `${s.cw.pump.p} bar, ${s.cw.pump.q} m³/h, stripping ${f1(s.cw.strip.q)}`);
  const rob0 = s.cw.tanks['2p'].rob, slop0 = s.od.tank.vO; sim.run(2700);
  T('the top wash done in about 40 min: the residue down, the strippings in the slop tank, the source drawn down', s.cw.tanks['2p'].top >= 0.95 && s.cw.tanks['2p'].rob < 0.6 * rob0 && s.od.tank.vO > slop0 + 100, `top ${f1(s.cw.tanks['2p'].top * 100)} %, residue ${rob0} -> ${s.cw.tanks['2p'].rob} m³, slop +${f1(s.od.tank.vO - slop0)} m³`);
  cowAction(s, 'source', 'slop'); const v1 = s.od.tank.vO; sim.run(600); T('the slop tank as the source: the crude goes round, the slop tank level steady', Math.abs(s.od.tank.vO - v1) < 5, `${f1(v1)} -> ${f1(s.od.tank.vO)} m³`);
  cowAction(s, 'stage', { id: '2p', stage: 'bottom' }); cowAction(s, 'strip', 0); sim.run(600); T('stripping off during the bottom wash: a pool grows at the machines\u2019 rate, the alarm', s.cw.tanks['2p'].pool > 30 && al(s, 'CW-POOL'), `pool ${f1(s.cw.tanks['2p'].pool)} m³`);
  const b0 = s.cw.tanks['2p'].bottom; sim.run(600); const dSlow = s.cw.tanks['2p'].bottom - b0; cowAction(s, 'strip', 1); let tDrain = 0; while (tDrain < 5400 && s.cw.tanks['2p'].pool > 2) { sim.run(60); tDrain += 60; } s.cw.tanks['2p'].bottom = 0.2; const b1 = s.cw.tanks['2p'].bottom; sim.run(600); const dFast = s.cw.tanks['2p'].bottom - b1;   // the stage set back so that its rate can be measured
  T('the pool spoils the bottom wash; the stripping (55 m³/h above the machines) drains it within an hour and a half and the wash works again', dFast > 2 * dSlow && tDrain < 5400 && s.cw.tanks['2p'].pool < 5, `progress ${f2(dSlow)} per 10 min with the pool, ${f2(dFast)} without; drained in ${tDrain / 60} min`);
  let t = 0; while (t < 3600 && s.cw.tanks['2p'].bottom < 0.95) { sim.run(60); t += 60; } cowAction(s, 'stop'); cowAction(s, 'dip', '2p');
  T('the tank essentially free of residue (the shadow areas keep a little); the dips small, larger aft with the trim', residueShare(s, '2p') < 0.15 && s.cw.tanks['2p'].dips && s.cw.tanks['2p'].dips.aft >= s.cw.tanks['2p'].dips.fwd, `${f1(residueShare(s, '2p') * 100)} % left, dips ${JSON.stringify(s.cw.tanks['2p'].dips)}`);
  cowAction(s, 'log'); T('the record: supply, flow, machines, stripping, oxygen, pressure, trim and the dips', /bar/.test(s.cw.log[0].text) && /machine/.test(s.cw.log[0].text) && /oxygen/.test(s.cw.log[0].text) && /dips/.test(s.cw.log[0].text), s.cw.log[0].text.slice(0, 120)); }

console.log('The inert gas condition during washing');
{ const sim = discharging(), s = sim.s; ready(sim); cowAction(s, 'start', '2p'); sim.run(300);
  sim.fault('igg_flame', 1); let t = 0; while (t < 600 && s.cw.tanks['2p'].washing) { sim.run(10); t += 10; }
  T('the generator trips on flame failure: no gas to the deck, the interlock stops the machines within two minutes', !s.cw.tanks['2p'].washing && s.cw.stops === 1 && s.igg.state !== 'run', `after ${f1(t / 60)} min, generator ${s.igg.state}, stops ${s.cw.stops}`);
  T('a restart refused while the condition stands', /inert gas/.test(cowAction(s, 'start', '2p')));
  sim.fault('igg_flame', 0); sim.set('igg.cmd', 'reset', null); sim.run(5); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) if (!s.m[id].on) sim.motor(id, 'start'); sim.run(10); sim.set('igg.cmd', 'start', null); for (let k = 0; k < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); k += 2) sim.run(2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1); sim.run(120);
  T('the generator restarted and the deck fed again: the condition met, washing resumes', s.cw.igIndOk === 1 && cowAction(s, 'start', '2p') === '', `generator ${s.igg.state}, ${f1(s.cw.pIg)} kPa, O2 ${f1(s.cw.o2Ind)} %`);
  sim.fault('cw_o2', 1); sim.run(60); cowAction(s, 'o2check'); sim.run(5); T('the tank analyser reading low: the portable instrument shows it, the alarm', s.cw.o2Ind < s.cw.o2Deck - 2 && al(s, 'CW-ANALYSER')); sim.fault('cw_o2', 0);
  sim.fault('cw_strip', 1); sim.run(900); T('the stripping worn: the pool grows with the stripping on', s.cw.tanks['2p'].pool > 20, `pool ${f1(s.cw.tanks['2p'].pool)} m³`); sim.fault('cw_strip', 0);
  cowAction(s, 'stop'); sim.fault('cw_machine', 1); cowAction(s, 'rotcheck', '2p'); T('a machine not rotating: the rotation check finds it and the start is refused', s.cw.tanks['2p'].rotOk === 0 && /rotation/.test(cowAction(s, 'start', '2p'))); }

console.log('Saved states');
{ const sim = load('inport'); const snap = JSON.parse(sim.snapshot()); delete snap.cw; delete snap.chy.sel; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model with the residue in every tank and every tank on the discharge', !!sim2.s.cw && sim2.s.cw.tanks['1p'].rob > 0 && sim2.s.chy.sel && sim2.s.chy.sel['1p'] === 1);
  const sim3 = discharging(); ready(sim3); cowAction(sim3.s, 'start', '2p'); sim3.run(600); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(60);
  T('a wash in progress survives a save', sim4.s.cw.tanks['2p'].washing === 1 && sim4.s.cw.tanks['2p'].top > sim3.s.cw.tanks['2p'].top); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
