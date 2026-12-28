// Checks of the engine control system: the hot stand-by engine control unit and the change-over by hand, both
// units gone, a cylinder control unit failure with the cylinder cut out and back by itself, the auxiliary control
// units (start-up pumps, blowers, engine-driven pumps, bypass valve), the interface units and the bridge control,
// the panels and the network, the power supplies with their batteries, the loss of both and the start-up after
// it, a black-out, the jobs under their permits, states saved by earlier releases.  node tools/ecs.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ECS } from '../js/models/ecs.js';
import { HPS } from '../js/models/hps.js';
import { TELEGRAPH } from '../js/core/plant.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const job = (sim, id, max = 1500) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (s) => done(s, id), max, 5); };
const tg = (re) => TELEGRAPH.findIndex((t) => re.test(t.name));

console.log('Engine control units: the hot stand-by');
{
  const sim = load('sea'), s = sim.s; sim.run(120); const rpm0 = s.me.rpm, p0 = s.me.load;
  T('at sea: system alive, unit A in control, both supplies on AC, no alarm', s.ecs.alive === 1 && s.ecs.act === 0 && s.al.n === 0 && s.ecs.ps.every((p) => p.ac && p.out && p.soc > 0.99), `${s.al.n} alarms`);
  sim.fault('ecs_ecu1', 1); sim.run(1);
  T('unit A failed: unit B in control at once, logged', s.ecs.act === 1 && !s.ecs.ecu[0].ok && s.ecs.ecu[1].ok === 1 && s.log.some((l) => /unit A failed - unit B in control/.test(l.x)));
  sim.run(300);
  T('engine not affected: speed and power as before, the alarm "engine control unit failed" standing', Math.abs(s.me.rpm - rpm0) < 0.5 && Math.abs(s.me.load - p0) < 2 && al(s, 'ME-ECS-ECU') && !s.mec.sd, `${f1(s.me.rpm)} r/min, ${f0(s.me.load)} %`);
  sim.set('mt.req', 'start:ecsecu2', null); sim.run(1);
  T('replacing unit B refused: A is not healthy and in control', !s.mt.jobs.length && s.log.some((l) => /permit refused/.test(l.x)));
  const tJ = job(sim, 'ecsecu1'); sim.run(5);
  T('unit A replaced with the engine running: healthy again, B stays in control, alarm gone, speed held', tJ > 0 && s.ecs.ecu[0].ok === 1 && s.ecs.act === 1 && !al(s, 'ME-ECS-ECU') && Math.abs(s.me.rpm - rpm0) < 0.5, `${f0(tJ)} s`);
  sim.set('ecs.act', 0, 'ME engine control unit A put in control by hand'); sim.run(60);
  T('change-over by hand back to A: counted, engine not affected', s.ecs.act === 0 && s.ecs.nCo === 2 && Math.abs(s.me.rpm - rpm0) < 0.5, `${s.ecs.nCo} change-overs`);
  sim.fault('ecs_ecu1', 1); sim.fault('ecs_ecu2', 1); const tS = until(sim, (q) => q.mec.sd === 1, 60, 1); sim.run(400);
  T('both units failed: shut-down by the safety system, the engine stops (the propeller turns it slowly on), the start blocked by the system', tS >= 0 && al(s, 'ME-ECS-SD') && Math.abs(s.me.rpm) < 30 && s.mec.blocked.some((b) => /control system/.test(b)), `${f1(s.me.rpm)} r/min; ${s.mec.blocked.join(' | ')}`);
}
console.log('Cylinder control units: the cylinder cut out and back');
{
  const sim = load('sea'), s = sim.s; sim.run(120); const rpm0 = s.me.rpm, idx0 = s.me.idx, t0 = s.me.cyl[0].texh;
  sim.fault('ecs_ccu3', 1); sim.run(2);
  T('unit 3 failed: cylinder 3 cut out by the system at once, alarm, logged', s.me.cyl[2].cut === 1 && s.ecs.ccu[2].cut === 1 && al(s, 'ME-ECS-CCU') && s.log.some((l) => /cylinder 3 cut out/.test(l.x)));
  sim.run(300);
  T('the governor holds the speed with five cylinders: index and the exhaust of the others up, cylinder 3 cold', Math.abs(s.me.rpm - rpm0) < 1.5 && s.me.idx > idx0 + 8 && s.me.cyl[0].texh > t0 + 20 && s.me.cyl[2].texh < 150, `${f1(s.me.rpm)} r/min, index ${f0(idx0)} -> ${f0(s.me.idx)} %, exhaust ${f0(t0)} -> ${f0(s.me.cyl[0].texh)} °C`);
  T('the firing pressure deviation alarm leaves the cut-out cylinder alone', !al(s, 'ME-PMAX-DEV'));
  sim.set('mop.pmi.req', 1, null); sim.run(70);
  T('the pressure measurement shows the cut-out cylinder as such: no deviation and no proposal for it', s.mop.pmi.done === 1 && s.mop.pmi.dev[2] === 0 && s.mop.pmi.prop[2] === 0 && Math.abs(s.mop.pmi.mean - s.me.cyl[0].pmax) < 6, `mean ${f1(s.mop.pmi.mean)} bar, cylinder 1 ${f1(s.me.cyl[0].pmax)} bar`);
  sim.set('mec.fine', -15, 'Speed fine setting'); sim.run(600);
  T('order reduced: index below 80 %, liner temperatures back inside their limit', s.me.idx < 80 && !al(s, 'ME-LINER-TH'), `index ${f0(s.me.idx)} %, ${f0(s.me.rpm)} r/min`);
  sim.set('me.cyl.0.cut', 1, 'cylinder 1 cut out by hand'); sim.run(5);
  const tJ = job(sim, 'ecsccu3'); sim.run(60);
  T('unit 3 replaced running: cylinder 3 back in operation by itself, the cylinder cut out by hand stays cut out', tJ > 0 && s.ecs.ccu[2].ok === 1 && s.me.cyl[2].cut === 0 && s.me.cyl[0].cut === 1 && !al(s, 'ME-ECS-CCU'), `${f0(tJ)} s`);
  sim.set('me.cyl.0.cut', 0, null); sim.set('mec.fine', 0, null); sim.run(600);
  T('back at the full order on six cylinders', Math.abs(s.me.rpm - rpm0) < 1 && s.me.cyl.every((c) => !c.cut) && s.me.cyl[2].texh > 300, `${f1(s.me.rpm)} r/min`);
}
console.log('Auxiliary control units');
{
  const sim = load('standby'), s = sim.s; sim.run(30);
  T('stand-by: start-up pump 1 on duty, hydraulic pressure ready for the start', s.m.hsp1.on === 1 && s.hps.p > HPS.pReady, `${f0(s.hps.p)} bar`);
  sim.fault('ecs_acu1', 1); sim.run(90);
  T('unit 1 failed: pump 1 stopped by the loss of its unit, pump 2 came as stand-by within a minute and a half, pressure back, alarm', al(s, 'ME-ECS-ACU') && !s.m.hsp1.on && s.m.hsp2.on === 1 && s.hps.p > HPS.pReady - 10, `hsp1 ${s.m.hsp1.on} hsp2 ${s.m.hsp2.on}, ${f0(s.hps.p)} bar`);
  sim.telegraph(tg(/dead slow ahead/i)); const tR = until(sim, (q) => Math.abs(q.me.rpm) > 20, 300, 1); sim.run(120);
  T('engine started dead slow: blower 2 runs, blower 1 is never started by the system', tR > 0 && s.m.blw2.on === 1 && !s.m.blw1.on, `${f0(tR)} s to fire, blw1 ${s.m.blw1.on} blw2 ${s.m.blw2.on}`);
  const tJ = job(sim, 'ecsacu1'); sim.run(30);
  T('unit 1 replaced: blower 1 started by the system again', tJ > 0 && s.m.blw1.on === 1 && !al(s, 'ME-ECS-ACU'), `${f0(tJ)} s`);
  const b = load('sea'), B = b.s; b.run(60); const pSet = B.hps.set;
  b.fault('ecs_acu2', 1); b.run(300);
  T('at sea unit 2 failed: engine-driven pump 2 on zero stroke, the two others short of the set point at this load', B.hps.p < pSet - 10 || B.hps.limOn === 1, `${f0(B.hps.p)} of ${f0(pSet)} bar, limit ${B.hps.limOn ? 'on' : 'off'}`);
  job(b, 'ecsacu2'); b.run(120);
  T('unit 2 replaced: hydraulic pressure back at the set point', Math.abs(B.hps.p - B.hps.set) < 5, `${f0(B.hps.p)} bar`);
  const c = load('sea'), C = c.s; c.set('mec.fine', 5, null); c.run(600); const egb0 = C.me.egb;
  T('above 78 % load the bypass valve stands open a little', egb0 > 0.1, `${f2(egb0)} at ${f0(C.me.load)} % load`);
  c.fault('ecs_acu4', 1); c.set('mec.fine', 0, null); c.run(600);
  T('unit 4 failed: the bypass valve stays where it was although the load came down', Math.abs(C.me.egb - egb0) < 0.02 && C.me.egbCmd < 0.05, `valve ${f2(C.me.egb)}, order ${f2(C.me.egbCmd)}`);
  job(c, 'ecsacu4'); c.run(60);
  T('unit 4 replaced: the valve follows its order again', C.me.egb < 0.05, `valve ${f2(C.me.egb)}`);
}
console.log('Interface units, panels and network');
{
  const sim = load('sea'), s = sim.s; sim.run(30); sim.bridge(s.mec.ecrTg); sim.set('mec.loc', 'bridge', 'Control to the bridge'); sim.run(60); const rpm0 = s.me.rpm;
  sim.fault('ecs_eicu1', 1); sim.run(60);
  T('interface unit 1 failed: alarm, the bridge keeps the engine', al(s, 'ME-ECS-EICU') && s.ecs.bridgeOk === 1 && s.mec.loc === 'bridge');
  sim.fault('ecs_eicu2', 1); sim.run(5);
  T('both failed: bridge control lost, the control room has the engine at the same order, alarm', s.mec.loc === 'ecr' && s.mec.ecrTg === s.mec.bridgeOrder && al(s, 'ME-ECS-BRG') && s.log.some((l) => /bridge control lost/.test(l.x)));
  sim.run(300);
  T('speed held through the loss', Math.abs(s.me.rpm - rpm0) < 0.5, `${f1(s.me.rpm)} r/min`);
  job(sim, 'ecseicu1'); sim.run(5);
  T('one unit replaced: bridge control available again', s.ecs.bridgeOk === 1 && !al(s, 'ME-ECS-BRG'));
  sim.fault('ecs_net1', 1); sim.run(5);
  T('network A failed: alarm, the panel still reaches the controllers', al(s, 'ME-ECS-NET') && s.ecs.mopOk === 1);
  sim.fault('ecs_net2', 1); sim.run(5);
  T('both networks failed: no operating panel, the engine runs on, the local panel available', s.ecs.mopOk === 0 && Math.abs(s.me.rpm - rpm0) < 0.5 && s.ecs.lopOk === 1);
  job(sim, 'ecsnet1'); job(sim, 'ecsnet2'); sim.fault('ecs_mop1', 1); sim.run(5);
  T('panel A failed: no panel until B is taken in use', s.ecs.mopOk === 0 && al(s, 'ME-ECS-MOP') && (sim.set('ecs.mopSel', 1, null), sim.run(1), s.ecs.mopOk === 1));
  job(sim, 'ecsmop1'); sim.run(5);
  T('panel A replaced: alarm gone, B still in use', !al(s, 'ME-ECS-MOP') && s.ecs.mopSel === 1 && s.ecs.mopOk === 1);
}
console.log('Power supplies A and B');
{
  const sim = load('sea'), s = sim.s; sim.run(60); const rpm0 = s.me.rpm;
  sim.fault('ecs_ps1ac', 1); sim.run(10);
  T('AC input fuse of A: the supply on its batteries with the alarm, output held, the system alive', s.ecs.ps[0].onBatt === 1 && s.ecs.ps[0].out === 1 && al(s, 'ME-ECS-PSA-AC') && s.ecs.alive === 1 && !al(s, 'ME-ECS-PSB-AC'));
  sim.run(600);
  T('ten minutes on battery: a third of the charge gone, voltage down from float', Math.abs(s.ecs.ps[0].soc - (1 - 610 / (ECS.battMin * 60))) < 0.02 && s.ecs.ps[0].v < ECS.vFloat - 1, `${f0(s.ecs.ps[0].soc * 100)} %, ${f1(s.ecs.ps[0].v)} V`);
  const tLow = until(sim, (q) => al(q, 'ME-ECS-PSA-LOW'), 1500, 5); const tOut = until(sim, (q) => !q.ecs.ps[0].out, 900, 5);
  T('battery low alarm near 20 %, the output gone after about half an hour, the engine never affected', tLow > 0 && tOut > 0 && al(s, 'ME-ECS-PSA-OUT') && s.ecs.alive === 1 && Math.abs(s.me.rpm - rpm0) < 0.5 && Math.abs(s.ecs.ps[0].tBatt - ECS.battMin * 60) < 60, `low after ${f0(610 + tLow)} s, out after ${f0(610 + tLow + tOut)} s`);
  const tJ = job(sim, 'ecsfuse1'); sim.run(300);
  T('fuse renewed: supply A back on AC, batteries charging, alarms gone', tJ > 0 && s.ecs.ps[0].ac === 1 && s.ecs.ps[0].out === 1 && s.ecs.ps[0].soc > 0.02 && !al(s, 'ME-ECS-PSA-OUT') && !al(s, 'ME-ECS-PSA-AC'), `${f0(s.ecs.ps[0].soc * 100)} % after 5 min`);
  sim.fault('ecs_ps2batt', 1); sim.run(5);
  T('batteries of B not available: alarm, the supply still on AC', al(s, 'ME-ECS-PSB-BATT') && s.ecs.ps[1].out === 1);
  sim.set('mt.req', 'start:ecsbatt2', null); sim.run(1); const refused = !s.mt.jobs.length;
  sim.fault('ecs_ps2ac', 1); sim.run(5);
  T('then its AC input gone: the output fails at once without batteries; A alone keeps the system alive', s.ecs.ps[1].out === 0 && al(s, 'ME-ECS-PSB-OUT') && s.ecs.alive === 1 && s.ecs.dead === 0);
  job(sim, 'ecsfuse2'); sim.run(5); sim.set('ecs.ps.0.soc', 0.8, null); const tB = job(sim, 'ecsbatt2'); sim.run(5);
  T('battery job refused while A was still charging from empty; done once B is back on AC and A charged', refused && tB > 0 && s.ecs.ps[1].batt === 1 && s.ecs.ps[1].out === 1, `${f0(tB)} s`);
  sim.set('ecs.ps.0.soc', 0.02, null); sim.set('ecs.ps.0.sw', 0, 'ME control power supply A: AC input OFF (test)'); sim.set('ecs.ps.1.sw', 0, 'ME control power supply B: AC input OFF (test)'); sim.set('ecs.ps.1.soc', 0.02, null);
  const tD = until(sim, (q) => q.ecs.dead === 1, 300, 1); sim.run(300);
  T('both inputs off with the batteries nearly flat: the system dead within a minute, shut-down, the engine stops', tD > 0 && tD < 60 && s.ecs.power === 0 && al(s, 'ME-ECS-SD') && Math.abs(s.me.rpm) < 30 && s.mec.blocked.some((b) => /without power/.test(b)), `${f0(tD)} s; ${s.mec.blocked.filter((b) => /control system/.test(b)).join(' | ')}`);
  sim.set('ecs.ps.0.sw', 1, null); sim.run(5);
  T('supply A switched on: controllers starting up, the start blocked meanwhile', s.ecs.power === 1 && s.ecs.dead === 1 && s.ecs.boot > 50 && s.mec.blocked.some((b) => /starting up/.test(b)));
  sim.run(ECS.reboot + 5);
  T('a minute later the system is up: alive, no unit alarm, the shut-down alarm cleared', s.ecs.dead === 0 && s.ecs.alive === 1 && !al(s, 'ME-ECS-ECU') && !al(s, 'ME-ECS-CCU') && !al(s, 'ME-ECS-SD'));
}
console.log('Black-out');
{
  const sim = load('sea'), s = sim.s; sim.run(30); const g = s.el.gen.findIndex((x) => x.cb);
  sim.gen(g, 'estop'); sim.run(3);
  T('switchboard dead: both supplies on their batteries, the system alive', !s.el.bus.live && s.ecs.ps[0].onBatt === 1 && s.ecs.ps[1].onBatt === 1 && s.ecs.alive === 1);
  const tE = until(sim, (q) => q.el.esb.live, 120, 1); sim.run(10);
  T('emergency generator on the emergency switchboard: supply B back on AC; A on battery until the power management restores the board', tE > 0 && s.ecs.ps[1].ac === 1 && (s.ecs.ps[0].onBatt === 1 || (s.el.bus.live && s.ecs.ps[0].ac === 1)) && s.ecs.alive === 1, `${f0(tE)} s, board ${s.el.bus.live ? 'restored' : 'still dead'}`);
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.ecs;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60);
  T('a state without the control system gets it: alive, unit A in control, both supplies on AC, no alarm', !!s.ecs && s.ecs.alive === 1 && s.ecs.act === 0 && s.ecs.ps.every((p) => p.ac) && s.al.n === 0 && Math.abs(s.me.rpm) > 100);
  const b = load('sea'); b.fault('ecs_ccu2', 1); b.run(30); const c = new Sim(); c.restore(b.snapshot()); c.run(30);
  T('a state saved with a cylinder cut out by the system restores with it, and the cylinder comes back after the job', c.s.me.cyl[1].cut === 1 && c.s.ecs.ccu[1].cut === 1 && (job(c, 'ecsccu2'), c.run(30), c.s.me.cyl[1].cut === 0));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
