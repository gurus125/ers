import { Sim } from '../js/core/sim.js';
import { STAGES, until } from '../js/core/procedures.js';
const sim = new Sim();
const s = () => sim.s;
const p = (label) => {
  const x = s(), me = x.me, g = x.el.gen;
  console.log(`\n== ${label}  t=${(x.t/60).toFixed(1)} min`);
  console.log(` bus ${x.el.bus.f.toFixed(2)}Hz ${(x.el.bus.v*450).toFixed(0)}V ${x.el.bus.p.toFixed(0)}kW  gens:`, g.map(q=>`${q.phase}/${q.cb}/${q.p.toFixed(0)}kW/${q.q.toFixed(0)}kVAr`).join(' '));
  console.log(` air ${x.air.p1.toFixed(1)}/${x.air.p2.toFixed(1)} em ${x.air.pEm.toFixed(1)} ctl ${x.air.pCtl.toFixed(1)}  steam ${x.stm.p.toFixed(2)}bar lvl ${x.stm.level.toFixed(0)}% brn ${x.stm.brn.state} ${x.stm.brn.load.toFixed(2)} dem ${x.stm.demand.toFixed(0)}kg/h ege ${(x.stm.egeQ/1000).toFixed(0)}kW`);
  console.log(` SW ${x.sw.flow.toFixed(0)}m3/h ${x.sw.p.toFixed(2)}bar | LT ${x.lt.flow.toFixed(0)} ${x.lt.p.toFixed(2)}bar sup ${x.lt.tSup.toFixed(1)} ret ${x.lt.tRet.toFixed(1)} v ${x.ctl.ltT.out.toFixed(2)} | HT ${x.ht.q.toFixed(0)} ${x.ht.p.toFixed(2)}bar in ${x.ht.tIn.toFixed(1)} out ${x.ht.tOut.toFixed(1)} v ${x.ctl.htT.out.toFixed(2)} metal ${me.tMetal.toFixed(1)}`);
  console.log(` LO p ${x.lo.pIn.toFixed(2)} tIn ${x.lo.tIn.toFixed(1)} sump ${x.lo.tSump.toFixed(1)} v ${x.ctl.loT.out.toFixed(2)} | FO p ${x.fo.eng.p.toFixed(1)} T ${x.fo.eng.temp.toFixed(0)} visc ${x.fo.eng.visc.toFixed(1)} x ${x.fo.eng.x.toFixed(2)} serv ${x.fo.serv.t.toFixed(0)}C ${x.fo.serv.vol.toFixed(1)} sett ${x.fo.sett.t.toFixed(0)}C ${x.fo.sett.vol.toFixed(1)}`);
  console.log(` ME ${x.mec.state} rpm ${me.rpm.toFixed(1)} idx ${me.idx.toFixed(1)} P ${(me.power/1000).toFixed(0)}kW load ${me.load.toFixed(0)}% sfoc ${me.sfoc.toFixed(0)} | scav ${me.pScav.toFixed(2)} exh ${me.pExh.toFixed(2)} mAir ${me.mAir.toFixed(1)} TC ${me.tcRpm.toFixed(0)} lam ${me.lam.toFixed(2)} | Tsc ${me.tScav.toFixed(0)} Texh ${me.tExh.toFixed(0)} Tout ${me.tTcOut.toFixed(0)} cyl1 pc ${me.cyl[0].pcomp.toFixed(0)} pm ${me.cyl[0].pmax.toFixed(0)} tex ${me.cyl[0].texh.toFixed(0)} | ${x.ship.kn.toFixed(1)}kn`);
  const act = Object.entries(x.al.st).filter(([k,v])=>v.a).map(([k])=>k);
  console.log(' alarms:', act.join(' ') || '-', '| blocks:', x.mec.blocked.join('; ') || '-');
};
const t0 = Date.now();
p('cold');
STAGES.power(sim); p('power');
STAGES.steam(sim); p('steam raised');
STAGES.auxiliaries(sim); p('auxiliaries');
STAGES.standby(sim); p('standby');
const r = until(sim, x => x.mec.blocked.length === 0, 60); console.log('blocks clear after', r);
for (const i of [5,6,7,8]) { sim.bridge(i); sim.telegraph(i); sim.run(240); p('TG ' + i); }
sim.bridge(9); sim.telegraph(9); sim.run(900); p('nav full +15min'); sim.run(2700); p('nav full +60min');
console.log('wall time', Date.now() - t0, 'ms; steps', Math.round(s().t / 0.05));
console.log(s().log.filter(l => l.k !== 'action').slice(-60).map(l => `${(l.t/60).toFixed(1)} ${l.x}`).join('\n'));
