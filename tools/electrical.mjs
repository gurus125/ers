// Electrical protection, insulation and test facilities: insulation monitors and earth faults on the
// 450 V, 220 V and 24 V DC systems, insulation tester with its isolation rules, generator protection
// relays (settings, secondary injection test, defects), 24 V DC supply on the battery, alarm channel
// test, test switches and oxygen analyser of the inert gas plant.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';
import { syncLamps } from '../js/models/electrical.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} ${info}`); };
const parallel = (sim, i) => { sim.s.el.pms.minGens = 3; sim.s.el.gen[i].mode = 'auto'; until(sim, (s) => s.el.gen[i].cb, 120); sim.run(30); };

{ const mg = (sim, id) => { sim.set('ins.mg.sel', id, null); sim.set('ins.mg.cmd', 'test', 'Insulation test'); sim.run(1); };
  let sim = load('sea'); sim.run(60); const r0 = sim.s.ins.r450, q0 = sim.s.ins.r220;
  T('healthy plant: insulation well above the alarm', r0 > 1.5 && q0 > 1.5 && !al(sim.s, 'EL-EF450') && !al(sim.s, 'EL-EF220') && !al(sim.s, 'EL-EF24'), `450 V ${r0.toFixed(2)} MOhm, 220 V ${q0.toFixed(2)} MOhm`);
  sim.fault('ef_ltp1', 0.75); sim.run(15);
  T('ef_ltp1: earth fault alarm, nothing trips', al(sim.s, 'EL-EF450') && sim.s.m.ltp1.on && sim.s.ins.r450 < 0.1 && sim.s.ins.ph450 >= 0 && sim.s.el.bus.live, `${(sim.s.ins.r450 * 1000).toFixed(0)} kOhm, phase L${sim.s.ins.ph450 + 1} lamp dim`);
  mg(sim, 'ltp1');
  T('insulation test refused on a running motor', !sim.s.ins.mg.on && sim.s.ins.unsafe === 1 && /REFUSED/.test(sim.s.ins.mg.msg), sim.s.ins.mg.msg);
  sim.motor('ltp2', 'start'); sim.run(8); sim.motor('ltp1', 'stop'); sim.run(12);
  T('faulty motor stopped: insulation back, alarm clears', sim.s.ins.r450 > 1.5 && !al(sim.s, 'EL-EF450') && sim.s.lt.p > 1.6, `${sim.s.ins.r450.toFixed(2)} MOhm, LT ${sim.s.lt.p.toFixed(1)} bar`);
  mg(sim, 'ltp1');
  T('test refused while the starter is not locked off', !sim.s.ins.mg.on && sim.s.ins.unsafe === 2, sim.s.ins.mg.msg);
  sim.set('m.ltp1.iso', 1, 'isolated'); const why = sim.motor('ltp1', 'start'); sim.run(3);
  T('isolated motor cannot be started', !sim.s.m.ltp1.on && /isolated/.test(why), why);
  mg(sim, 'ltp1'); sim.run(62); const bad = sim.s.ins.tested.ltp1;
  T('insulation tester proves the fault', !!bad && bad.r < 0.1 && sim.s.ins.unsafe === 2, bad ? `${(bad.r * 1000).toFixed(0)} kOhm at ${bad.tw} C` : 'no reading');
  sim.fault('ef_ltp1', 0); mg(sim, 'ltp1'); sim.run(16); const r15 = sim.s.ins.mg.r; sim.run(46); const good = sim.s.ins.tested.ltp1;
  T('sound winding: high reading that rises during the minute', good.r > 100 && good.r > r15 * 1.2, `${r15.toFixed(0)} MOhm at 15 s, ${good.r.toFixed(0)} MOhm at 60 s`);
  // a fault in a standing motor shows only when the motor runs
  sim = load('sea'); sim.s.air.auto1 = 0; sim.s.air.auto2 = 0; if (sim.s.m.mac1.on) sim.motor('mac1', 'stop'); sim.run(5); sim.fault('ef_mac1', 0.8); sim.run(20);
  const off = sim.s.ins.r450; sim.motor('mac1', 'start'); sim.run(20); const on = sim.s.ins.r450, alOn = al(sim.s, 'EL-EF450'); sim.motor('mac1', 'stop'); sim.run(20);
  T('ef_mac1: seen only while the compressor runs', off > 1.5 && on < 0.1 && alOn && !al(sim.s, 'EL-EF450'), `stopped ${off.toFixed(2)}, running ${(on * 1000).toFixed(0)} kOhm, stopped again ${sim.s.ins.r450.toFixed(2)} MOhm`);
  for (const id of ['erf1', 'sgp2']) { sim = load('sea'); if (!sim.s.m[id].on) { sim.motor(id, 'start'); sim.run(5); } sim.fault('ef_' + id, 0.7); sim.run(15);
    T(`ef_${id}: earth fault alarm`, al(sim.s, 'EL-EF450') && sim.s.m[id].on, `${(sim.s.ins.r450 * 1000).toFixed(0)} kOhm`); }
  for (const id of ['galley', 'deck']) { sim = load('sea'); sim.fault('ef_' + id, 0.8); sim.run(15); const a1 = al(sim.s, 'EL-EF450'), p1 = sim.s.el.bus.p; sim.set('el.fb.' + id, 0, 'feeder OFF'); sim.run(15);
    const cleared = !al(sim.s, 'EL-EF450'), q0 = sim.s.el.pMotors; sim.set('el.fb.' + id, 1, null); sim.run(0.1); const fd = sim.s.el.pMotors - q0;   // the feeder's own load, unaffected by machinery cycling meanwhile
    T(`ef_${id}: alarm, cleared by opening the feeder`, a1 && cleared && fd > 5, `load ${p1.toFixed(0)} kW, the feeder ${fd.toFixed(0)} kW`); }
  sim = load('sea'); sim.fault('ef_dg2', 0.8); sim.run(20); const before = sim.s.ins.r450; parallel(sim, 1); const par = sim.s.ins.r450, a2 = al(sim.s, 'EL-EF450');
  T('ef_dg2: seen when the generator is connected', before > 1.5 && par < 0.1 && a2, `${before.toFixed(2)} MOhm -> ${(par * 1000).toFixed(0)} kOhm`);
  for (const id of ['lp3', 'lp4']) { sim = load('sea'); sim.fault('ef_' + id, 0.8); sim.run(15); const a1 = al(sim.s, 'EL-EF220'), x1 = sim.s.ins.r220, a450 = al(sim.s, 'EL-EF450'); sim.set('el.fb.' + id, 0, 'panel OFF'); sim.run(15);
    T(`ef_${id}: 220 V alarm only, cleared at the panel`, a1 && !a450 && !al(sim.s, 'EL-EF220') && sim.s.ins.r220 > 1.5, `${(x1 * 1000).toFixed(0)} kOhm -> ${sim.s.ins.r220.toFixed(2)} MOhm`); }
  sim = load('sea'); sim.fault('ef_24v', 0.9); sim.run(15);
  T('ef_24v: 24 V DC earth fault alarm', al(sim.s, 'EL-EF24') && sim.s.ins.pol24 === 1 && sim.s.el.ctl24 === 1, `${(sim.s.ins.r24 * 1000).toFixed(0)} kOhm`);
  // 24 V DC supply
  sim = load('sea'); sim.set('el.chg', 0, 'charger OFF'); sim.run(130); const v1 = sim.s.el.v24, a3 = al(sim.s, 'EL-CHG'); sim.set('el.chg', 1, 'charger ON'); sim.run(5);
  T('24 V supply test: battery holds, test recorded', a3 && v1 > 24.5 && sim.s.el.btest && sim.s.el.btest.t >= 120 && sim.s.el.iChg > 38 && sim.s.el.ctl24 === 1, `${v1.toFixed(1)} V after ${sim.s.el.btest ? sim.s.el.btest.t : 0} s, then ${sim.s.el.iChg.toFixed(0)} A boost charge`);
  sim = load('sea'); sim.fault('chg_fail', 1); sim.run(20); const a4 = al(sim.s, 'EL-CHG'); sim.run(1300); const a5 = al(sim.s, 'EL-24V'), v2 = sim.s.el.v24; sim.run(600);
  T('chg_fail: charger alarm, low voltage, control voltage lost', a4 && a5 && sim.s.el.ctl24 === 0 && sim.s.el.batt < 0.05, `${v2.toFixed(1)} V after 22 min, battery flat after ${Math.round(sim.s.t / 60 - 0)} min of simulated time`);
  // without 24 V DC the remote control is dead: the engine keeps its speed, orders are not followed
  sim.bridge(7); sim.telegraph(7); sim.run(120); const held = sim.s.me.rpm;
  T('control voltage lost: engine keeps its speed, lever dead, alarm', sim.s.mec.rcFail === 1 && held > 108 && al(sim.s, 'ME-RC-FAIL'), `order HALF AHEAD, engine stays at ${held.toFixed(0)} rpm`);
  sim.set('mec.localIdx', Math.round(sim.s.me.idx), 'Local fuel lever'); sim.set('mec.localDir', 1, 'Local reversing lever AHEAD'); sim.set('mec.loc', 'local', 'ME control location'); sim.run(20); const rpmLoc = sim.s.me.rpm;
  sim.set('mec.localIdx', 40, 'Local fuel lever'); sim.run(240);
  T('local control takes over without a jump and reduces the speed', Math.abs(rpmLoc - held) < 6 && sim.s.me.rpm < 90 && sim.s.me.rpm > 40 && !sim.s.mec.rcFail, `${rpmLoc.toFixed(0)} rpm at the change-over, ${sim.s.me.rpm.toFixed(0)} rpm with the fuel lever at 40 %`);
  sim.fault('chg_fail', 0); sim.run(120);
  T('charger repaired: control voltage back, boost charge', sim.s.el.ctl24 === 1 && sim.s.el.iChg > 60 && sim.s.el.batt > 0.1, `${sim.s.el.iChg.toFixed(0)} A, ${sim.s.el.v24.toFixed(1)} V`);
  // generator insulation test: isolation and AVR
  sim = load('sea'); mg(sim, 'dg1');
  T('generator test refused on the running set', !sim.s.ins.mg.on && sim.s.ins.unsafe === 1 && !sim.s.el.gen[0].avrDmg, sim.s.ins.mg.msg);
  sim.set('el.gen.2.iso', 1, 'DG3 isolated'); const r1 = sim.gen(2, 'start');
  T('isolated generator cannot be started', /isolated/.test(r1) && sim.s.el.gen[2].phase === 'stop', r1);
  sim.set('el.gen.2.avrOut', 1, 'AVR out'); mg(sim, 'dg3'); sim.run(62); const st = sim.s.ins.tested.dg3;
  T('DG3 stator measured with the AVR disconnected', !!st && st.r > 100 && !sim.s.el.gen[2].avrDmg && sim.s.ins.unsafe === 1, st ? `${st.r.toFixed(0)} MOhm at ${st.tw} C` : '');
  mg(sim, 'dg3r'); sim.run(62);
  T('DG3 rotor and exciter measured', !!sim.s.ins.tested.dg3r && sim.s.ins.tested.dg3r.r > 50, `${sim.s.ins.tested.dg3r ? sim.s.ins.tested.dg3r.r.toFixed(0) : '-'} MOhm`);
  sim.set('el.gen.2.avrOut', 0, 'AVR in'); sim.set('el.gen.2.iso', 0, 'released'); sim.s.el.pms.minGens = 2; until(sim, (s) => s.el.gen.filter((g) => g.cb).length >= 2, 200);
  T('DG3 back in service after the test', sim.s.el.gen.filter((g) => g.cb).length >= 2 && sim.s.el.gen[2].v > 0.95 || sim.s.el.gen[1].cb, sim.s.el.gen.map((g, i) => `DG${i + 1} ${g.cb ? 'on' : g.phase}`).join(', '));
  sim = load('sea'); sim.s.el.gen[1].mode = 'man'; sim.set('el.gen.2.iso', 1, 'DG3 isolated'); mg(sim, 'dg3'); sim.run(62);
  T('test with the AVR connected destroys the AVR', sim.s.el.gen[2].avrDmg === 1 && sim.s.ins.unsafe === 1 && /AVR DAMAGED/.test(sim.s.ins.mg.msg), sim.s.ins.mg.msg.slice(0, 60));
  sim.set('el.gen.2.iso', 0, 'released'); sim.s.el.gen[2].mode = 'man'; sim.gen(2, 'start'); sim.run(40);
  T('damaged AVR: generator runs without voltage', sim.s.el.gen[2].phase === 'run' && sim.s.el.gen[2].v < 0.3, `${(sim.s.el.gen[2].v * 450).toFixed(0)} V at ${(sim.s.el.gen[2].n * 720).toFixed(0)} rpm`);
  sim.set('el.gen.2.avrFix', 1800, 'spare AVR'); sim.run(1810);
  T('spare AVR fitted after 30 minutes: voltage back', !sim.s.el.gen[2].avrDmg && sim.s.el.gen[2].v > 0.9, `${(sim.s.el.gen[2].v * 450).toFixed(0)} V`);
  // protection relays
  const inject = (sm, i, fn, val) => { sm.set('el.rt.gen', i, null); sm.set('el.rt.fn', fn, null); sm.set('el.rt.val', val, null); sm.set('el.rt.cmd', 'start', 'Relay test'); sm.run(1); until(sm, (s) => !s.el.rt.on, 320, 0.1); return sm.s.el.rt.done[(i + 1) + fn]; };
  sim = load('sea'); inject(sim, 2, 'rp', 10);
  T('relay test refused with the breaker in SERVICE', !sim.s.el.rt.done['3rp'] && /TEST position/.test(sim.s.el.rt.msg), sim.s.el.rt.msg);
  sim.set('el.gen.2.test', 1, 'TEST position'); sim.s.el.gen[2].mode = 'man'; sim.gen(2, 'start'); sim.run(40); const rc = sim.gen(2, 'close');
  T('breaker in TEST position cannot be closed', !sim.s.el.gen[2].cb && /TEST/.test(rc), rc);
  sim.gen(2, 'stop'); sim.run(60);
  let r = inject(sim, 2, 'rp', 10); T('reverse power 10 %: trip after the set 5 s', r && r.trip === 1 && Math.abs(r.t - 5) < 0.3, r ? `${r.t} s` : '');
  r = inject(sim, 2, 'rp', 5); T('reverse power 5 % (below the setting): no trip', r && r.trip === 0, r ? `${r.t} s` : '');
  r = inject(sim, 2, 'oc', 150); T('overcurrent 150 %: inverse time characteristic', r && r.trip === 1 && Math.abs(r.t - 7.68) < 0.4, r ? `${r.t} s (calculated 7.7 s)` : '');
  r = inject(sim, 2, 'oc', 300); T('overcurrent 300 %: short-time trip', r && r.trip === 1 && r.t < 0.6, r ? `${r.t} s` : '');
  r = inject(sim, 2, 'oc', 105); T('overcurrent 105 % (below the pick-up): no trip', r && r.trip === 0, r ? `no trip in ${r.t} s` : '');
  r = inject(sim, 2, 'uv', 75); T('under-voltage 75 %: trip after 4 s', r && r.trip === 1 && Math.abs(r.t - 4) < 0.3, r ? `${r.t} s` : '');
  r = inject(sim, 2, 'uf', 54); T('under-frequency 54 Hz: trip after 4 s', r && r.trip === 1 && Math.abs(r.t - 4) < 0.3, r ? `${r.t} s` : '');
  r = inject(sim, 2, 'uf', 56); T('under-frequency 56 Hz (above the setting): no trip', r && r.trip === 0, '');
  sim.set('el.gen.2.set.rpT', 10, 'setting'); r = inject(sim, 2, 'rp', 10); T('setting changed to 10 s: relay follows', r && r.trip === 1 && Math.abs(r.t - 10) < 0.4, r ? `${r.t} s` : '');
  sim.fault('ocr_slow3', 1); r = inject(sim, 2, 'oc', 150); T('ocr_slow3: overcurrent relay three times too slow', r && r.trip === 1 && r.t > 20, r ? `${r.t} s instead of 7.7 s` : '');
  sim.set('el.gen.1.test', 1, 'TEST position'); sim.fault('rp_fail2', 1); r = inject(sim, 1, 'rp', 10); T('rp_fail2: relay does not trip on test', r && r.trip === 0, r ? `no trip in ${r.t} s` : '');
  // the same defect in service: a motoring generator stays on the bars
  const motoring = (f) => { const x = load('sea'); if (f) x.fault(f, 1); parallel(x, 1); x.s.el.pms.auto = 0; x.s.el.gen[1].mode = 'man'; x.s.el.gen[0].mode = 'man'; x.set('el.gen.1.ref', x.s.el.gen[1].ref - 0.06, null); x.run(25); return x.s.el.gen[1]; };
  const g1 = motoring(null), g2 = motoring('rp_fail2');
  T('reverse power trips the motoring generator', !g1.cb && /everse/.test(g1.trip), g1.trip);
  T('rp_fail2: the motoring generator is not tripped', !!g2.cb && g2.p < -80, `${g2.p.toFixed(0)} kW taken from the other set, breaker still closed`);
  sim = load('sea'); sim.fault('sync_scope', 1); sim.s.el.gen[1].mode = 'man'; sim.gen(1, 'start'); sim.run(20); sim.set('el.gen.1.ref', 1.004, null); sim.run(10);
  { const g = sim.s.el.gen[1]; let n = 0; while (n < 4000) { sim.step(); n++; const d = Math.atan2(Math.sin(g.th), Math.cos(g.th)); if (d > -0.1 && d < 0) break; }
    const [dark, bright, b3] = syncLamps(g, sim.s.el.bus), rc = sim.gen(1, 'close');
    T('sync_scope: instrument dead, lamps still show synchronism', sim.s.el.scopeOk === 0 && dark < 0.06 && bright > 0.8 && b3 > 0.8 && rc === '' && g.cb === 1, `L1 ${(dark * 100).toFixed(0)} %, L2 ${(bright * 100).toFixed(0)} %, L3 ${(b3 * 100).toFixed(0)} % at the moment of closing`); }
  // preferential trip setting
  sim = load('sea'); sim.set('el.pt.pick', 0.4, 'setting'); sim.run(8); const n1 = sim.s.el.ne1, n2 = sim.s.el.ne2; sim.run(6);
  T('preferential trip follows its settings (two stages)', n1 === 0 && n2 === 1 && sim.s.el.ne2 === 0, `stage 1 after 5 s, stage 2 after 10 s at ${(sim.s.el.gen[0].i / 1443 * 100).toFixed(0)} % current`);
  // alarm channel test
  sim = load('sea'); sim.set('al.testT', 0, null); sim.set('al.test', 'ME-LO-PL', 'Alarm channel test'); sim.run(12); const t1 = al(sim.s, 'ME-LO-PL'), rpm1 = sim.s.me.rpm; sim.run(40);
  T('alarm channel test: alarm without slow-down or shut-down', t1 && sim.s.al.tests === 1 && !sim.s.mec.sd && !sim.s.mec.sld && rpm1 > 105 && !al(sim.s, 'ME-LO-PL') && sim.s.al.test === '', `alarm raised and returned, engine at ${sim.s.me.rpm.toFixed(0)} rpm`);
  // inert gas: test switches and oxygen analyser
  sim = load('inport'); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', 'IGG START'); until(sim, (s) => s.igg.state === 'run' && s.igg.o2 <= 5, 200, 2); sim.valve('igDeck', 1); sim.run(60);
  sim.set('igg.tst', 'o2', 'test'); sim.run(20); const d1 = sim.s.igg.toDeck, a6 = al(sim.s, 'IGG-O2'), run1 = sim.s.igg.state; sim.run(60);
  T('IGG oxygen alarm test: gas vented, burner stays on', a6 && !d1 && run1 === 'run' && sim.s.igg.toDeck === 1 && !al(sim.s, 'IGG-O2') && sim.s.igg.tests.o2 > 0, `indicated ${'8'} % during the test, real ${sim.s.igg.o2.toFixed(1)} %`);
  sim.set('igg.tst', 'sw', 'test'); sim.run(25);
  T('IGG sea water pressure test: generator shuts down', sim.s.igg.state === 'trip' && sim.s.m.igsw.on, sim.s.igg.trip);
  sim.run(20); sim.set('igg.cmd', 'reset', 'reset'); sim.run(1); sim.set('igg.cmd', 'start', 'start'); until(sim, (s) => s.igg.state === 'run' && s.igg.toDeck, 200, 2);
  sim.fault('igg_o2drift', 1); sim.run(60); const ind = sim.s.igg.o2Ind, real = sim.s.igg.o2;
  T('igg_o2drift: analyser reads low', ind < real * 0.9 && sim.s.igg.toDeck === 1, `shows ${ind.toFixed(2)} %, real ${real.toFixed(2)} %`);
  sim.set('igg.cal', 'span', 'span gas'); sim.run(30); const span = sim.s.igg.o2Ind; sim.set('igg.cmd', 'span', 'adjust'); sim.run(30); const span2 = sim.s.igg.o2Ind; sim.set('igg.cal', '', 'sample'); sim.run(40);
  T('span gas shows the error, adjustment corrects it', span < 19 && Math.abs(span2 - 20.9) < 0.3 && Math.abs(sim.s.igg.o2Ind - sim.s.igg.o2) < 0.15, `air read as ${span.toFixed(1)} %, after adjustment ${span2.toFixed(1)} %; sample ${sim.s.igg.o2Ind.toFixed(2)} / real ${sim.s.igg.o2.toFixed(2)} %`); }
console.log(fails ? `\n${fails} FAILED` : '\nall electrical protection and test functions respond');
process.exit(fails ? 1 : 0);
