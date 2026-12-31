// Checks of a short circuit on the 440 V system: the fault currents (generators, motors, cables, the decay),
// the breakers (motor breaker, the generator breakers' elements), selectivity right and wrong, the welded
// motor breaker, a generator fault, a bus fault, the arc and the damage, the withstand, the repairs, the
// insulation of the faulted circuit, saved states.  node tools/shortcircuit.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SC, sourceCurrent, prospective, selectivity, allSelective, shortCircuitAction, maxOneGen, cableFor, motorIn, asym, CHECK_SITES } from '../js/models/shortcircuit.js';
import { EL } from '../js/models/electrical.js';
import { circuitR } from '../js/models/insul.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f1 = (x) => x.toFixed(1), f0 = (x) => x.toFixed(0);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const setII = (s, v) => { for (let k = 0; k < 3; k++) shortCircuitAction(s, 'ii', { gen: k, value: v }); };
const gens = (s) => s.el.gen.map((g) => (g.cb ? 'C' : g.phase[0])).join('');

console.log('The fault currents');
{
  const sim = load('standby'), s = sim.s;
  const src0 = sourceCurrent(s, 0), src4 = sourceCurrent(s, 0.4), src2 = sourceCurrent(s, 2);
  T('two sets on the board: the bolted bus fault is their sub-transient currents and the running motors', s.el.gen.filter((g) => g.cb).length === 2 && src0.total > 2 * (EL.In / SC.gen.xd2) && src0.mot > 1000 && src0.total < 30e3, `${f1(src0.total / 1000)} kA, motors ${f1(src0.mot / 1000)} kA`);
  T('the current decays to the transient value by 0.4 s and to the sustained three times rated by 2 s', src4.total < 0.5 * src0.total && Math.abs(src2.total - 2 * SC.gen.ik * EL.In) < 0.05 * src2.total, `${f1(src4.total / 1000)} kA at 0.4 s, ${f1(src2.total / 1000)} kA at 2 s`);
  const pb = prospective(s, 'bus', 0), pc = prospective(s, 'swp1cub', 0), pt = prospective(s, 'swp1', 0);
  T('a bus fault: no cable, the bus voltage nil, each generator breaker carrying its own set\u2019s sub-transient current', pb.vBus < 0.01 && Math.abs(pb.acb[0] / EL.In - 1 / SC.gen.xd2) < 0.05, `${f1(pb.acb[0] / EL.In)} x In`);
  T('a fault at the starter\u2019s breaker terminals (2 m of cable): nearly the bus current, the bus down to a tenth', pc.I > 0.85 * pb.I && pc.vBus < 0.15, `${f1(pc.I / 1000)} kA, bus ${f0(pc.vBus * 100)} %`);
  T('... and at the end of 60 m of cable to the pump: a fraction, the bus holding most of its voltage', pt.I < 0.3 * pb.I && pt.vBus > 0.6 && pt.vBus < 0.9, `${f1(pt.I / 1000)} kA, bus ${f0(pt.vBus * 100)} %`);
  const c = cableFor(55); T('the cable of a 55 kW motor: 35 mm2, a few tens of milliohms over 60 m', c.a === 35 && c.z > 0.02 && c.z < 0.06, `${c.a} mm2, ${(c.z * 1000).toFixed(1)} mOhm`);
  T('the asymmetry factor 1.5 at the first cycle, gone after a few time constants', Math.abs(asym(0) - 1.51) < 0.02 && asym(0.5) < 1.001, `${asym(0).toFixed(2)}`);
  T('the most any one set can give an instantaneous element: about ten times rated', maxOneGen() > 9.5 && maxOneGen() < 10.5, `${f1(maxOneGen())} x In`);
}
console.log('Selectivity');
{
  const sim = load('standby'), s = sim.s;
  T('as delivered (instantaneous at 11 x In): every case of the regulation selective', s.sc.ii[0] === 11 && allSelective(s), CHECK_SITES.map((x) => x + ':' + selectivity(s, x).ok).join(' '));
  setII(s, 4); T('instantaneous at 4 x In: a consumer fault at the breaker terminals trips the generator breakers - not selective', !allSelective(s) && !selectivity(s, 'swp1cub').ok && /instantaneous 4 x In/.test(selectivity(s, 'swp1cub').why));
  setII(s, 0); T('instantaneous OFF: consumer faults selective but a generator fault waits for every short-time element - not selective', selectivity(s, 'swp1cub').ok && !selectivity(s, 'dg2').ok && !allSelective(s));
  setII(s, 11); sim.run(35); T('the settings alarm follows the verdict', !al(s, 'SC-SET')); setII(s, 4); sim.run(40); T('... and comes with a wrong setting', al(s, 'SC-SET'));
  T('the setting refused outside its range or off the half-unit steps', shortCircuitAction(s, 'ii', { gen: 0, value: 3 }) !== '' && shortCircuitAction(s, 'ii', { gen: 0, value: 10.3 }) !== '' && shortCircuitAction(s, 'ii', { gen: 0, value: 10.5 }) === '');
}
console.log('A consumer fault, settings right');
{
  const sim = load('standby'), s = sim.s; if (!s.m.swp2.stby && !s.m.swp2.on) sim.motor('swp2', 'stby'); sim.run(2); const bo = s.el.boCount;
  sim.fault('sc_swp1cub', 1); sim.run(1); const x = s.sc;
  T('the starter flashes over: cleared by the motor breaker in 16 ms, no generator breaker tripped, no blackout, the contactors held', x.n === 1 && /motor breaker/.test(x.cleared) && x.tClear < 0.02 && x.trips.length === 0 && s.el.boCount === bo && !x.drop && gens(s).startsWith('CC'), `${f0(x.tClear * 1000)} ms, ${f1(x.records[0].I / 1000)} kA`);
  sim.run(15);
  T('the arc energy small: the terminal box burnt, the motor tripped, the stand-by pump started', x.energy < SC.arc.box && x.damage === 'box' && x.damagedId === 'swp1' && s.m.swp1.trip === 1 && !s.m.swp1.on && s.m.swp2.on, `${(x.energy / 1e3).toFixed(0)} kJ`);
  sim.run(5); T('the alarms: the trip record, the damage; not the selectivity one', al(s, 'SC-TRIP') && al(s, 'SC-DAMAGE') && !al(s, 'SC-NONSEL'));
  T('the faulted circuit reads nil on the megger', circuitR(s, 'swp1') < 0.01, `${circuitR(s, 'swp1')} MOhm`);
  sim.set('m.swp1.iso', 1, null); sim.set('ins.mg.sel', 'swp1', null); sim.set('ins.mg.cmd', 'test', null); sim.run(65);
  T('the insulation test records it', !!(s.ins.tested.swp1 && s.ins.tested.swp1.r < 0.01));
  const tJ = job(sim, 'scbox', 900); sim.run(2);
  T('terminal box renewed (6 h): the circuit sound again, the damage cleared', tJ > 0 && !x.damagedId && circuitR(s, 'swp1') > 1 && !al(s, 'SC-DAMAGE'));
  sim.motor('swp1', 'reset'); sim.set('m.swp1.iso', 0, null); sim.motor('swp1', 'start'); sim.run(10); T('the pump back in service after the reset', s.m.swp1.on === 1);
}
console.log('A consumer fault, settings wrong');
{
  const sim = load('standby'), s = sim.s; setII(s, 4); sim.run(2); const bo = s.el.boCount;
  sim.fault('sc_swp1cub', 1); sim.run(1); const x = s.sc;
  T('instantaneous at 4 x In: both generator breakers trip with the motor breaker - blackout, the fault counted as not selective', x.trips.length === 2 && /instantaneous/.test(x.trips[0]) && s.el.boCount === bo + 1 && x.nonSel === 1, x.trips.join(', '));
  sim.run(5); T('... the selectivity alarm', al(s, 'SC-NONSEL'));
  const tB = until(sim, (q) => q.el.bus.live, 120, 1); T('the plant recovers from the blackout by itself', tB >= 0, `${tB} s`);
}
console.log('A welded motor breaker');
{
  const sim = load('standby'), s = sim.s; sim.fault('sc_stuck', 1); sim.run(2); const bo = s.el.boCount;
  sim.fault('sc_swp1cub', 1); sim.run(1); const x = s.sc;
  T('the motor breaker does not open: the generator breakers back it up by their short-time element after 0.44 s - blackout', /generator breakers/.test(x.cleared) && x.tClear > 0.4 && x.tClear < 0.5 && s.el.boCount === bo + 1 && x.trips.every((t) => /short-time/.test(t)), `${f0(x.tClear * 1000)} ms`);
  T('0.44 s of fault current: the contactors dropped out, the arc energy burnt the cubicle', x.drop === 1 && x.energy > SC.arc.box && x.damage === 'cubicle', `${(x.energy / 1e6).toFixed(2)} MJ`);
  until(sim, (q) => q.el.bus.live, 120, 1); sim.set('m.swp1.iso', 1, null); sim.run(2);
  T('the terminal-box job is not enough for a burnt cubicle', job(sim, 'scbox', 120) < 0);
  const tJ = job(sim, 'sccubicle', 2600); sim.run(2); T('the cubicle renewed (16 h): the welded breaker gone with it', tJ > 0 && !x.damagedId && !s.f.sc_stuck);
}
console.log('A generator fault');
{
  const sim = load('standby'), s = sim.s; sim.run(2); const bo = s.el.boCount;
  sim.fault('sc_dg2', 1); sim.run(2); const x = s.sc;
  T('a flashover at DG2\u2019s terminals: its own breaker sees the other sources and trips instantaneously in 40 ms - the bus kept, DG2 lost', /DG2 breaker \(instantaneous/.test(x.cleared) && s.el.boCount === bo && s.el.gen[0].cb && !s.el.gen[1].cb && x.genDamaged[1] === 1 && /Stator/.test(s.el.gen[1].trip), x.cleared);
  sim.run(5); T('the generator alarm', al(s, 'SC-GEN'));
  sim.gen(1, 'reset'); sim.gen(1, 'start'); sim.run(20); T('a damaged set cannot be run until it is rewound', s.el.gen[1].phase === 'trip' && /Stator/.test(s.el.gen[1].trip)); sim.gen(1, 'reset'); sim.set('el.gen.1.iso', 1, null); const tJ = job(sim, 'scgen2', 7000); T('the stator rewound (48 h): the set free to start again', tJ > 0 && !x.genDamaged[1] && s.el.gen[1].phase === 'stop' && !s.el.gen[1].trip);
  const sim2 = load('standby'), q = sim2.s; setII(q, 0); sim2.run(2); const bo2 = q.el.boCount; sim2.fault('sc_dg2', 1); sim2.run(2);
  T('with the instantaneous elements off every short-time element times out together: blackout on a generator fault', q.el.boCount === bo2 + 1 && q.sc.trips.length === 2 && q.sc.nonSel === 1, q.sc.trips.join(', '));
}
console.log('A bus fault');
{
  const sim = load('standby'), s = sim.s; sim.run(2); const bo = s.el.boCount;
  sim.fault('sc_bus', 1); sim.run(1); const x = s.sc;
  T('a tool on the busbars: only the generator breakers can clear it (short-time, 0.44 s) - blackout, the board damaged', /generator breakers/.test(x.cleared) && s.el.boCount === bo + 1 && x.busDamaged === 1 && x.damage === 'switchboard', `${(x.energy / 1e6).toFixed(2)} MJ`);
  sim.run(90); T('a damaged board stays dead: no generator breaker closes, the emergency generator carries the emergency board', !s.el.bus.live && s.el.esb.live && s.el.esb.src === 'edg' && al(s, 'SC-MSB'));
  const tJ = job(sim, 'scmsb', 6000, 5); sim.run(2); T('busbars renewed (48 h): the board free again', tJ > 0 && !x.busDamaged);
  let tB = until(sim, (q) => q.el.bus.live, 120, 5); if (tB < 0) { const k = s.el.gen.findIndex((g) => g.phase === 'stop' && !g.iso); sim.gen(k, 'start'); until(sim, (q) => q.el.gen[k].phase === 'run' && q.el.gen[k].v > 0.95, 60, 1); sim.gen(k, 'close'); tB = until(sim, (q) => q.el.bus.live, 60, 1); }
  T('... and the plant comes back (by the power management or by hand)', tB >= 0 && s.el.bus.live, `${tB} s`);
}
console.log('The withstand');
{
  const sim = load('sea'), s = sim.s; sim.fault('sc_stuck', 1); sim.run(2);
  sim.fault('sc_swp1', 1); sim.run(4); const x = s.sc;
  T('one set at sea, a remote fault below the short-time pick-up and a welded breaker: the long-time element is slower than the 2 s withstand - stator damaged', x.genDamaged[0] === 1 && /Stator/.test(s.el.gen[0].trip), `${f0(x.tClear * 1000)} ms, cleared by ${x.cleared}`);
}
console.log('Saved states');
{
  const sim = load('standby'), s = sim.s; setII(s, 10.5); sim.fault('sc_swp1cub', 1); sim.run(2); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(5);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the settings, the record and the damage; no number that is not finite', sim2.s.sc.ii[0] === 10.5 && sim2.s.sc.damagedId === 'swp1' && sim2.s.sc.records.length === 1 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/standby.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.sc; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: instantaneous elements at 11 x In, no fault', !!sim3.s.sc && sim3.s.sc.ii[0] === 11 && sim3.s.sc.n === 0 && allSelective(sim3.s));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
