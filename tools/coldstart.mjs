import { Sim } from '../js/core/sim.js';
import { STAGES, until } from '../js/core/procedures.js';
import { TELEGRAPH } from '../js/core/plant.js';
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
// every stage of the procedure must leave the plant in the expected condition
let fails = 0;
const C = (name, ok, info = '') => { if (!ok) fails++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${info ? '  (' + info + ')' : ''}`); };
const alarms = () => Object.entries(s().al.st).filter(([, v]) => v.a).map(([k]) => k);
const t0 = Date.now();
p('cold');
C('cold ship: dead bus, engine stopped', !s().el.bus.live && s().mec.state === 'stop' && s().air.p1 < 8);
STAGES.power(sim); p('power');
C('one generator on the switchboard at 60 Hz, 450 V', s().el.bus.live && Math.abs(s().el.bus.f - 60) < 0.3 && Math.abs(s().el.bus.v - 1) < 0.03 && s().el.gen.filter((g) => g.cb).length === 1, `${s().el.bus.f.toFixed(2)} Hz`);
C('sea water and LT cooling in service', s().sw.flow > 300 && s().lt.flow > 300 && s().lt.p > 1.6);
STAGES.steam(sim); p('steam raised');
C('boiler firing, steam above 4 bar, drum level normal', s().stm.p > 4 && s().stm.brn.state === 'fire' && s().stm.level > 30 && s().stm.level < 75, `${s().stm.p.toFixed(1)} bar, ${s().stm.level.toFixed(0)} %`);
C('starting air receivers charged', s().air.p1 > 25 && s().air.p2 > 25, `${s().air.p1.toFixed(1)} bar`);
STAGES.auxiliaries(sim); p('auxiliaries');
C('steam at working pressure, LO and fuel systems in service, jacket water preheated', s().stm.p > 6.5 && s().lo.pIn > 2.3 && s().fo.eng.p > 7 && s().ht.tOut > 50 && alarms().length === 0, `alarms: ${alarms().join(' ') || 'none'}`);
STAGES.standby(sim); p('standby');
const r = until(sim, x => x.mec.blocked.length === 0, 60); console.log('blocks clear after', r);
C('main engine ready to start: no start block, two generators, no alarm', r >= 0 && s().el.gen.filter((g) => g.cb).length === 2 && alarms().length === 0, `alarms: ${alarms().join(' ') || 'none'}`);
for (const i of [5,6,7,8]) { sim.bridge(i); sim.telegraph(i); sim.run(240); p('TG ' + i);
  C(`telegraph ${TELEGRAPH[i].name}: engine at ${TELEGRAPH[i].rpm} rpm`, s().mec.state === 'run' && Math.abs(s().me.rpm - TELEGRAPH[i].rpm) < 2 && !s().mec.sd && !s().mec.sld, `${s().me.rpm.toFixed(1)} rpm`); }
sim.bridge(9); sim.telegraph(9); sim.run(900); p('nav full +15min'); sim.run(2700); p('nav full +60min');
{ const x = s(), bad = alarms().filter((a) => a !== 'EGC-SO2');      // scrubber not in service in this procedure: the emission alarm is expected
  C(`one hour at navigation full: ${TELEGRAPH[9].rpm} rpm, no shut-down or slow-down`, x.mec.state === 'run' && Math.abs(x.me.rpm - TELEGRAPH[9].rpm) < 2 && !x.mec.sd && !x.mec.sld, `${x.me.rpm.toFixed(1)} rpm, ${x.ship.kn.toFixed(1)} kn`);
  C('no alarm standing except the emission limit', bad.length === 0, `alarms: ${alarms().join(' ') || 'none'}`);
  C('temperatures and pressures in the normal range', x.lt.tSup > 30 && x.lt.tSup < 40 && x.ht.tOut > 70 && x.ht.tOut < 90 && x.lo.pIn > 2.2 && x.lo.tIn > 38 && x.lo.tIn < 52 && x.me.pScav > 2.4 && x.stm.p > 6, `LT ${x.lt.tSup.toFixed(0)} C, jacket ${x.ht.tOut.toFixed(0)} C, LO ${x.lo.pIn.toFixed(1)} bar ${x.lo.tIn.toFixed(0)} C, scavenge ${x.me.pScav.toFixed(2)} bar, steam ${x.stm.p.toFixed(1)} bar`);
  const nonFinite = (o, path, out) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' && !Number.isFinite(v)) out.push(path + k); else if (v && typeof v === 'object') nonFinite(v, path + k + '.', out); } return out; };
  const nf = nonFinite(x, '', []);
  C('every number of the plant state is finite', nf.length === 0, nf.slice(0, 5).join(' ')); }
console.log('wall time', Date.now() - t0, 'ms; steps', Math.round(s().t / 0.05));
console.log(s().log.filter(l => l.k !== 'action').slice(-60).map(l => `${(l.t/60).toFixed(1)} ${l.x}`).join('\n'));
console.log(fails ? `\n${fails} FAILED` : '\ncold start procedure: every stage as expected');
process.exit(fails ? 1 : 0);
