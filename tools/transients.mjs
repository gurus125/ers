import { Sim } from '../js/core/sim.js';
import fs from 'fs';
const S = new URL('../ics/', import.meta.url).pathname;
const load = (n) => { const sim = new Sim(); sim.restore(fs.readFileSync(S+n+'.json','utf8')); return sim; };
const al = (x) => Object.entries(x.al.st).filter(([k,v])=>v.a).map(([k])=>k).join(' ');
// Large transients of the plant: each must end in the condition a real plant would reach.
let fails = 0;
const C = (name, ok, info = '') => { if (!ok) fails++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${info ? '  (' + info + ')' : ''}`); };
// 1. crash astern from sea speed
{ const sim = load('sea'), x = sim.s; console.log('--- crash astern');
  sim.bridge(0); sim.telegraph(0);
  for (let i=0;i<16;i++){ sim.run(i<6?10:60); console.log(`t+${(x.t%100000).toFixed(0)} ${x.mec.state} dir ${x.mec.dir} rpm ${x.me.rpm.toFixed(1)} idx ${x.me.idx.toFixed(0)} kn ${x.ship.kn.toFixed(1)} air ${x.air.p1.toFixed(1)} starts ${x.mec.starts} sf ${x.mec.startFail} lam ${x.me.lam.toFixed(1)} ${x.mec.blocked.join(';')}`);} console.log(al(x));
  C('crash astern: engine reversed and running astern, no start failure, no shut-down', x.mec.state === 'run' && x.mec.dir === -1 && x.me.rpm < -60 && !x.mec.startFail && !x.mec.sd, `${x.me.rpm.toFixed(0)} rpm after ${x.mec.starts} start(s)`);
  C('ship slowed from sea speed, starting air not exhausted', x.ship.kn < 5 && x.ship.kn > -3 && x.air.p1 > 20, `${x.ship.kn.toFixed(1)} kn, ${x.air.p1.toFixed(1)} bar`); }
// 2. blackout: trip the running DG
{ const sim = load('sea'), x = sim.s; console.log('--- blackout (DG1 trip)');
  sim.fault('dg_trip1', 1);
  let tBack = -1, edgRan = 0, tSteer = -1, dead = 0;             // times measured in the loop below
  for (let i=0;i<14;i++){ for (let k = 0, n = (i<8?5:30) * 20; k < n; k++) { sim.step(); const tt = x.t; if (!x.el.bus.live) dead = 1; if (dead && x.el.bus.live && tBack < 0) tBack = tt; if (x.el.edg.phase === 'run') edgRan = 1; if (tBack >= 0 && tSteer < 0 && (x.m.sgp1.on || x.m.sgp2.on)) tSteer = tt; } console.log(`+${((i<8?(i+1)*5:40+(i-7)*30))}s bus ${x.el.bus.f.toFixed(1)}Hz ${x.el.bus.p.toFixed(0)}kW esb ${x.el.esb.src} edg ${x.el.edg.phase} gens ${x.el.gen.map(g=>g.phase+'/'+g.cb).join(' ')} ME ${x.mec.state} rpm ${x.me.rpm.toFixed(0)} sd '${x.mec.sdReason}' LO ${x.lo.pIn.toFixed(1)} FO ${x.fo.eng.p.toFixed(1)} sg ${x.m.sgp1.on}${x.m.sgp2.on}`);} console.log(al(x)); console.log(x.log.filter(l=>l.k!=='action').slice(-25).map(l=>l.x).join('\n'));
  const t0 = x.log.find((l) => /Fault dg_trip1 ON/.test(l.x)).t;
  C('black-out: stand-by generator on the switchboard within 15 s', tBack >= 0 && tBack - t0 < 15 && x.el.gen[1].cb === 1, `${(tBack - t0).toFixed(1)} s`);
  C('emergency generator started and stopped again after the main supply returned', edgRan === 1 && x.el.edg.phase === 'stop' && x.el.esb.src === 'msb');
  C('steering gear pump back within 10 s of the power', tSteer >= 0 && tSteer - tBack < 10, `${(tSteer - tBack).toFixed(1)} s`);
  C('sequential restart: lubricating oil, fuel and cooling restored', x.lo.pIn > 2.2 && x.fo.eng.p > 7 && x.sw.flow > 300 && x.lt.flow > 300, `LO ${x.lo.pIn.toFixed(1)} bar, FO ${x.fo.eng.p.toFixed(1)} bar`);
  C('main engine shut down on LO pressure and stays stopped until reset', x.mec.sd === 1 && /LO/.test(x.mec.sdReason) && x.mec.state === 'stop', x.mec.sdReason);
  C('bus at 60 Hz with one set at the end', Math.abs(x.el.bus.f - 60) < 0.2 && x.el.gen.filter((g) => g.cb).length === 1, `${x.el.bus.f.toFixed(2)} Hz`); }
// 3. manual synchronising: bad and good
{ const sim = load('sea'), x = sim.s; console.log('--- manual sync'); x.el.gen[1].mode='man';
  sim.gen(1,'start'); sim.run(15); const g=x.el.gen[1]; console.log('dg2', g.phase, g.n.toFixed(3), g.v.toFixed(2), 'bus n', x.el.bus.n.toFixed(4));
  g.ref = 1.004; sim.run(10);
  // wait for 12 o'clock
  let n=0; while(n<4000){ sim.step(); n++; const d=Math.atan2(Math.sin(g.th),Math.cos(g.th)); if (d>-0.1 && d<0) break; }
  const rc = sim.gen(1,'close'); console.log('close ->', rc || 'OK', 'after', n*0.05, 's'); sim.run(20);
  console.log(x.el.gen.map(q=>`${q.cb}/${q.p.toFixed(0)}kW/${q.q.toFixed(0)}`).join(' '), x.el.bus.f.toFixed(2));
  C('breaker closed just before 12 o\'clock is accepted', rc === '' && g.cb === 1 && x.el.bus.live === 1);
  C('incoming set takes load at once (it was slightly fast), no reverse power', g.p > 20 && x.el.gen[0].p > 200 && !g.trip, `DG1 ${x.el.gen[0].p.toFixed(0)} kW, DG2 ${g.p.toFixed(0)} kW`);
  // lower DG2 governor until reverse power
  g.ref -= 0.03; sim.run(12); console.log('after lowering:', x.el.gen.map(q=>`${q.cb}/${q.p.toFixed(0)}kW/${q.trip}`).join(' '));
  C('governor lowered too far: the set motors and trips on reverse power, the other set carries the load', !g.cb && g.trip === 'Reverse power' && x.el.bus.live === 1 && x.el.gen[0].p > 450 && Math.abs(x.el.bus.f - 60) < 0.5, `DG1 ${x.el.gen[0].p.toFixed(0)} kW at ${x.el.bus.f.toFixed(2)} Hz`);
  sim.gen(1,'reset'); g.th = 2.5; const bad = sim.gen(1,'close'); console.log('bad close ->', bad); sim.run(3); console.log('bus live', x.el.bus.live, x.el.gen.map(q=>q.cb+'/'+q.trip).join(' '));
  C('closing 143 degrees out of phase: short-circuit trip of all breakers, black-out', /SYNC FAIL/.test(bad) && !g.cb && !x.el.gen[0].cb && x.el.gen[0].trip === 'Short-circuit trip', x.el.lastSync); }
// 4. load step & PMS auto start
{ const sim = load('sea'), x = sim.s; console.log('--- extra load 300 kW step');
  sim.fault('el_extra_load', 0.5); let fmin=60; for(let i=0;i<200;i++){sim.step(); fmin=Math.min(fmin,x.el.bus.f);} console.log('fmin', fmin.toFixed(2));
  for (let i=0;i<8;i++){ sim.run(15); console.log(`bus ${x.el.bus.f.toFixed(2)} ${x.el.bus.p.toFixed(0)}kW`, x.el.gen.map(q=>`${q.phase}/${q.cb}/${q.p.toFixed(0)}`).join(' ')); }
  const two = x.el.gen.filter((q) => q.cb).length, share = Math.abs(x.el.gen[0].p - x.el.gen[1].p);
  C('load step of 300 kW: frequency dip within 2 Hz, no trip', fmin > 58 && x.el.bus.live === 1 && !x.el.gen[0].trip, `minimum ${fmin.toFixed(2)} Hz`);
  C('power management starts and connects the stand-by set, load shared equally', two === 2 && share < 20 && Math.abs(x.el.bus.f - 60) < 0.1, `difference ${share.toFixed(0)} kW`);
  // the base load at sea swings about the stop level of 62 % of one set (558 kW): the air conditioning compressor is stopped as well, so that the load is clearly below it
  sim.fault('el_extra_load', 0); sim.motor('accp', 'stop'); sim.run(240); console.log('after removal 4 min:', x.el.bus.p.toFixed(0) + ' kW', x.el.gen.map(q=>`${q.phase}/${q.cb}/${q.p.toFixed(0)}`).join(' '));
  C('load removed (air conditioning compressor stopped as well): the surplus set is unloaded and stopped', x.el.gen.filter((q) => q.cb).length === 1 && x.el.gen[1].phase === 'stop' && x.el.bus.live === 1, `${x.el.bus.p.toFixed(0)} kW`); }
console.log(fails ? `\n${fails} FAILED` : '\nall transients end as expected');
process.exit(fails ? 1 : 0);
