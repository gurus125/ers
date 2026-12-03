import { Sim } from '../js/core/sim.js';
import fs from 'fs';
const S='/tmp/claude-0/-home-user-ers/065c79fb-e00e-5362-8ad1-7ce62cba8f90/scratchpad/';
const load = (n) => { const sim = new Sim(); sim.restore(fs.readFileSync(S+n+'.json','utf8')); return sim; };
const al = (x) => Object.entries(x.al.st).filter(([k,v])=>v.a).map(([k])=>k).join(' ');
// 1. crash astern from sea speed
{ const sim = load('sea'), x = sim.s; console.log('--- crash astern');
  sim.bridge(0); sim.telegraph(0);
  for (let i=0;i<16;i++){ sim.run(i<6?10:60); console.log(`t+${(x.t%100000).toFixed(0)} ${x.mec.state} dir ${x.mec.dir} rpm ${x.me.rpm.toFixed(1)} idx ${x.me.idx.toFixed(0)} kn ${x.ship.kn.toFixed(1)} air ${x.air.p1.toFixed(1)} starts ${x.mec.starts} sf ${x.mec.startFail} lam ${x.me.lam.toFixed(1)} ${x.mec.blocked.join(';')}`);} console.log(al(x)); }
// 2. blackout: trip the running DG
{ const sim = load('sea'), x = sim.s; console.log('--- blackout (DG1 trip)');
  sim.fault('dg_trip1', 1);
  for (let i=0;i<14;i++){ sim.run(i<8?5:30); console.log(`+${((i<8?(i+1)*5:40+(i-7)*30))}s bus ${x.el.bus.f.toFixed(1)}Hz ${x.el.bus.p.toFixed(0)}kW esb ${x.el.esb.src} edg ${x.el.edg.phase} gens ${x.el.gen.map(g=>g.phase+'/'+g.cb).join(' ')} ME ${x.mec.state} rpm ${x.me.rpm.toFixed(0)} sd '${x.mec.sdReason}' LO ${x.lo.pIn.toFixed(1)} FO ${x.fo.eng.p.toFixed(1)} sg ${x.m.sgp1.on}${x.m.sgp2.on}`);} console.log(al(x)); console.log(x.log.filter(l=>l.k!=='action').slice(-25).map(l=>l.x).join('\n')); }
// 3. manual synchronising: bad and good
{ const sim = load('sea'), x = sim.s; console.log('--- manual sync'); x.el.gen[1].mode='man';
  sim.gen(1,'start'); sim.run(15); const g=x.el.gen[1]; console.log('dg2', g.phase, g.n.toFixed(3), g.v.toFixed(2), 'bus n', x.el.bus.n.toFixed(4));
  g.ref = 1.004; sim.run(10);
  // wait for 12 o'clock
  let n=0; while(n<4000){ sim.step(); n++; const d=Math.atan2(Math.sin(g.th),Math.cos(g.th)); if (d>-0.1 && d<0) break; }
  console.log('close ->', sim.gen(1,'close') || 'OK', 'after', n*0.05, 's'); sim.run(20);
  console.log(x.el.gen.map(q=>`${q.cb}/${q.p.toFixed(0)}kW/${q.q.toFixed(0)}`).join(' '), x.el.bus.f.toFixed(2));
  // lower DG2 governor until reverse power
  g.ref -= 0.03; sim.run(12); console.log('after lowering:', x.el.gen.map(q=>`${q.cb}/${q.p.toFixed(0)}kW/${q.trip}`).join(' '));
  sim.gen(1,'reset'); g.th = 2.5; console.log('bad close ->', sim.gen(1,'close')); sim.run(3); console.log('bus live', x.el.bus.live, x.el.gen.map(q=>q.cb+'/'+q.trip).join(' ')); }
// 4. load step & PMS auto start
{ const sim = load('sea'), x = sim.s; console.log('--- extra load 300 kW step');
  sim.fault('el_extra_load', 0.5); let fmin=60; for(let i=0;i<200;i++){sim.step(); fmin=Math.min(fmin,x.el.bus.f);} console.log('fmin', fmin.toFixed(2));
  for (let i=0;i<8;i++){ sim.run(15); console.log(`bus ${x.el.bus.f.toFixed(2)} ${x.el.bus.p.toFixed(0)}kW`, x.el.gen.map(q=>`${q.phase}/${q.cb}/${q.p.toFixed(0)}`).join(' ')); }
  sim.fault('el_extra_load', 0); sim.run(240); console.log('after removal 4 min:', x.el.gen.map(q=>`${q.phase}/${q.cb}/${q.p.toFixed(0)}`).join(' ')); }
