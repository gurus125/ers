// Cargo tank atmosphere (tankatm.js): the envelope and the dilution line, the purge by displacement against dilution, the
// instruments at three levels, the fans refused on a tank open to the main, the flammable path of an unpurged tank,
// the main's pressure under a purge, the ullage port, the recorder, the plant space, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { TA, tankAtmAction as A, sample, reading, purged, gasFree, flammable, dilutionSafe, lflOf, uflOf } from '../js/models/tankatm.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const afterDischarge = (cap = 1.0) => { const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const s = sim.s; sim.set('mec.loc', 'ecr', null);
  for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', cap, null); sim.valve('igDeck', 1);
  for (const k in s.chy.v) s.chy.v[k] = 250; s.bal.cargo = 0.025; sim.set('env.cargoRate', 0, null); s.cw.tanks['2p'].rob = 3; s.cw.tanks['2p'].rinse = 60;
  for (const k in s.ta.tanks) { const x = s.ta.tanks[k]; Object.assign(x.a, { o2: 3.2, co2: 12, hc: 18 }); Object.assign(x.b, x.a); x.va = 1; x.out = 'closed'; x.igv = 1; x.fans = 0; } s.ta.tanks['2p'].inv = 12; sim.run(60); return sim; };

console.log('The envelope and the dilution line');
{ T('in air the range is 1 to 10 % by volume; at the limiting oxygen the envelope closes at the nose', Math.abs(lflOf(TA.air.o2) - 1) < 0.01 && Math.abs(uflOf(TA.air.o2) - 10) < 0.01 && Math.abs(lflOf(TA.o2Lim + 0.01) - uflOf(TA.o2Lim + 0.01)) < 0.05, `at ${TA.o2Lim} %: ${f2(lflOf(TA.o2Lim + 0.01))} / ${f2(uflOf(TA.o2Lim + 0.01))}`);
  T('5 % hydrocarbon in air is flammable; 20 % is too rich; 3 % with 8 % oxygen cannot burn', flammable(20.9, 5) && !flammable(20.9, 20) && !flammable(8, 3));
  T('from 2 % hydrocarbon under inert gas the dilution with air passes under the envelope; from 6 % it crosses it', dilutionSafe(3, 2) && dilutionSafe(3, 3) && !dilutionSafe(3, 6), `safe from 2 %: ${dilutionSafe(3, 2)}, from 6 %: ${dilutionSafe(3, 6)}`); }

console.log('The purge: displacement against dilution, the three levels, the main');
{ const sim = afterDischarge(), s = sim.s; A(s, 'select', '2p'); A(s, 'out', 'purge'); A(s, 'purge', 1); A(s, 'igv', 1); sim.run(1800);
  const top = sample(s, '2p', 0), bot = sample(s, '2p', 2);
  T('half an hour of purge through the purge pipe: the top already inert gas with little vapour, the bottom still the old atmosphere', top.hc < 4 && bot.hc > 14 && s.ta.tanks['2p'].va > 0.1 && s.ta.tanks['2p'].va < 0.5, `top ${f2(top.hc)} %, bottom ${f2(bot.hc)} %, new gas ${f1(s.ta.tanks['2p'].va * 100)} %`);
  T('the main\u2019s pressure held by the generator at full capacity; the purge flow pressure-driven', s.igg.pDeck > 2 && s.ta.qVent > 2000 && s.ta.qVent < 4500, `${f1(s.igg.pDeck)} kPa, ${f1(s.ta.qVent)} m³/h`);
  let t = 1800; while (t < 5 * 3600 && !purged(s, '2p')) { sim.run(300); t += 300; } T('purged to 2 % at all levels in under four hours (displacement)', purged(s, '2p') && t < 4 * 3600, `${f1(t / 3600)} h, bottom ${f2(sample(s, '2p', 2).hc)} %`);
  T('the tankscope reads the hydrocarbon by volume; the explosimeter reads nothing in the inert atmosphere; the oxygen meter the oxygen', Math.abs(reading(s, '2p', 2, 'scope') - sample(s, '2p', 2).hc) < 0.05 && reading(s, '2p', 2, 'explo') === 0 && Math.abs(reading(s, '2p', 2, 'o2') - sample(s, '2p', 2).o2) < 0.1, `scope ${reading(s, '2p', 2, 'scope')} % vol, explosimeter ${reading(s, '2p', 2, 'explo')} % LFL, O2 ${reading(s, '2p', 2, 'o2')} %`);
  A(s, 'read', { inst: 'explo', level: 2 }); T('an explosimeter reading taken without oxygen is counted', s.ta.badExplo === 1);
  // the same tank by dilution: slower
  const sim2 = afterDischarge(), s2 = sim2.s; A(s2, 'select', '2p'); A(s2, 'out', 'riser'); A(s2, 'purge', 1); A(s2, 'igv', 1); let t2 = 0; while (t2 < 6 * 3600 && !purged(s2, '2p')) { sim2.run(300); t2 += 300; }
  T('the same purge through the riser (dilution) takes longer', t2 > t * 1.3, `${f1(t2 / 3600)} h against ${f1(t / 3600)} h`); }

console.log('Gas-freeing: refused on a tank open to the main; the washed tank gas-free; the unpurged tank flammable');
{ const sim = afterDischarge(), s = sim.s; A(s, 'select', '2p'); A(s, 'out', 'purge'); A(s, 'purge', 1); let t = 0; while (t < 5 * 3600 && !purged(s, '2p')) { sim.run(300); t += 300; }
  T('the fans refused while the tank\u2019s inert gas valve is open', /isolate/.test(A(s, 'fans', 2)));
  A(s, 'igv', 0); T('with the tank isolated the fans start; no early start counted', A(s, 'fans', 2) === '' && s.ta.tanks['2p'].fanEarly === 0);
  sim.run(1800); const r = [0, 1, 2].map((k) => sample(s, '2p', k)); T('half an hour of fans by displacement: air at the top, the inert gas still at the bottom, nothing flammable', r[0].o2 > 15 && r[2].o2 < 8 && !s.ta.tanks['2p'].flam, `O2 ${r.map((x) => f1(x.o2)).join('/')}, HC ${r.map((x) => f2(x.hc)).join('/')}`);
  t = 1800; while (t < 6 * 3600 && !gasFree(s, '2p')) { sim.run(300); t += 300; } T('the washed, rinsed tank gas-free for entry in under five hours; the explosimeter now agrees with the truth', gasFree(s, '2p') && t < 5 * 3600 && Math.abs(reading(s, '2p', 2, 'explo') - sample(s, '2p', 2).lfl) < 0.3, `${f1(t / 3600)} h, O2 ${f1(sample(s, '2p', 2).o2)} %, ${f2(sample(s, '2p', 2).lfl)} % LFL`);
  T('the enclosed space entry model sees the tank\u2019s atmosphere', s.ese.sp.cot1.o2 > 20.7 && s.ese.sp.cot1.lfl < 1, `ESE COT 2P: O2 ${f1(s.ese.sp.cot1.o2)} %, ${f2(s.ese.sp.cot1.lfl)} % LFL`);
  A(s, 'fans', 0); A(s, 'select', '2s'); A(s, 'igv', 0); A(s, 'out', 'purge'); A(s, 'fans', 2); T('fans on the unpurged 2S: the early start counted and the alarm', s.ta.tanks['2s'].fanEarly === 1 && (sim.run(30), al(s, 'TA-PURGE')));
  let tf = 0; while (tf < 3 * 3600 && !s.ta.tanks['2s'].flam) { sim.run(120); tf += 120; } T('the unpurged tank passes through the flammable range', s.ta.tanks['2s'].flam === 1 && al(s, 'TA-FLAM') && !dilutionSafe(3.2, 18), `flammable after ${f1(tf / 60)} min at O2 ${f1(sample(s, '2s', 0).o2)} %, HC ${f2(sample(s, '2s', 0).hc)} %`);
  let tv = 0; while (tv < 7200 && s.ta.tanks['2s'].va < 1) { sim.run(300); tv += 300; } sim.run(600); T('once the air has mixed through, the unwashed tank gives off far too much vapour to be gas-freed', s.ta.tanks['2s'].src > 10 && sample(s, '2s', 2).lfl > 20, `source ${s.ta.tanks['2s'].src} m³/h, ${f1(sample(s, '2s', 2).lfl)} % LFL after ${f1((tf + tv + 600) / 60)} min of fans`); }

console.log('The main, the port, the recorder, the plant space');
{ const sim = afterDischarge(0.6), s = sim.s; A(s, 'select', '2p'); A(s, 'out', 'purge'); A(s, 'purge', 1); const p0 = s.igg.pDeck; sim.run(10800);
  T('a purge at full opening with the generator at 60 %: the main\u2019s pressure (the whole ullage space as its buffer) sinks over the hours to where the outlet passes what the generator gives', s.igg.pDeck < p0 - 1.5 && s.igg.pDeck < 4 && s.igg.pDeck > 0.5 && Math.abs(s.ta.qVent - s.igg.qDeck) < 400, `${f1(p0)} -> ${f1(s.igg.pDeck)} kPa in 3 h, vent ${f1(s.ta.qVent)} against delivered ${f1(s.igg.qDeck)} m³/h`);
  A(s, 'out', 'closed'); sim.run(600); A(s, 'select', '1p'); sim.set('env.cargoRate', 1500, null); if (!s.m.chp1.on) sim.motor('chp1', 'start'); sim.valve('chCool', 1); s.chy.v['1p'] = 6000; s.bal.cargo = 0.12; sim.run(120); A(s, 'port', 1); sim.run(30);
  T('an ullage port opened during the transfer: the alarm (MSC/Circ.387 5.5.2)', al(s, 'TA-PORT') && s.ta.events.some((e) => /ullage port/.test(e.text))); A(s, 'port', 0); sim.set('env.cargoRate', 0, null);
  T('the recorder holds the main\u2019s oxygen and pressure every five minutes while gas is supplied', s.ta.rec.length >= 3 && s.ta.rec.every((e) => e.o2 <= 5 && e.p > 0), `${s.ta.rec.length} records`);
  sim.fault('ta_rec', 1); sim.run(60); T('the recorder failed: alarm', al(s, 'TA-REC')); sim.fault('ta_rec', 0);
  sim.fault('igg_roomleak', 1); let t = 0; while (t < 3600 && !al(s, 'IGR-O2')) { sim.run(60); t += 60; } T('inert gas leaking into the plant space: the oxygen falls below 19 % and the sensors alarm', al(s, 'IGR-O2') && s.ta.roomO2 < 19, `${f1(s.ta.roomO2)} % after ${t / 60} min`);
  sim.fault('igg_roomleak', 0); sim.run(3600); T('the leak repaired: the ventilation restores the space', s.ta.roomO2 > 20.5 && !al(s, 'IGR-O2'), `${f1(s.ta.roomO2)} %`); }

console.log('Saved states');
{ const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const snap = JSON.parse(sim.snapshot()); delete snap.ta; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model with the tanks inerted', !!sim2.s.ta && sim2.s.ta.tanks['1p'].stage === 'inerted');
  const sim3 = afterDischarge(); A(sim3.s, 'select', '2p'); A(sim3.s, 'out', 'purge'); sim3.run(1200); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(60);
  T('a purge in progress survives a save', sim4.s.ta.tanks['2p'].va > sim3.s.ta.tanks['2p'].va && sim4.s.ta.tanks['2p'].stage === 'purging'); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
