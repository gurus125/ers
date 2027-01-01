// The guided procedures of the newer systems carried out from their first step to their last by a scripted
// watch-keeper, with the operator commands of the pages only: every step must be met, no condition that has to hold
// may be broken, nothing may be refused on the way. tools/guided.mjs does the same for the earlier procedures; this
// tool also checks that between the two no procedure is left that nobody has carried out.
//
//   node tools/guideplays.mjs                 all of them (SHARD=i/n for a part, tools/test-all.mjs)
//   node tools/guideplays.mjs <id> [<id>..]   only these, with the time each step was met
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';
import { GUIDES, GUIDE_BY_ID, guideProgress } from '../js/core/guided.js';
import { demoSteps } from '../js/core/exam-run.js';
import { gasDetAction } from '../js/models/gasdet.js';
import { dockAction } from '../js/models/dock.js';
import { gasFuelAction } from '../js/models/gasfuel.js';
import { lngBunkerAction, loadingLimit, loadingLimitAt, LB } from '../js/models/lngbunker.js';
import { eseAction, safe as eseSafe } from '../js/models/ese.js';
import { floodingAction, FLD } from '../js/models/flooding.js';
import { steamLineAction, SL } from '../js/models/steamline.js';
import { burnerAction } from '../js/models/burner.js';
import { seakeepingAction } from '../js/models/seakeeping.js';
import { bessAction } from '../js/models/bess.js';
import { machinesOn } from '../js/models/vibration.js';
import { egcwashAction } from '../js/models/egcwash.js';
import { odmeAction } from '../js/models/odme.js';
import { strengthAction } from '../js/models/strength.js';
import { cowAction } from '../js/models/cow.js';
import { tankAtmAction, purged, sample } from '../js/models/tankatm.js';
import { fireDetAction } from '../js/models/firedet.js';
import { cylCondAction, runInLoadMax } from '../js/models/cylcond.js';
import { eplAction } from '../js/models/epl.js';
import { hvscAction } from '../js/models/hvsc.js';
import { shortCircuitAction } from '../js/models/shortcircuit.js';
import { boilerSurveyAction, hydroTarget } from '../js/models/boilersurvey.js';
import { plumeAction } from '../js/models/plume.js';
import { AREAS } from '../js/models/round.js';
import { ACTIONS } from '../js/core/actions.js';
import { MS_GUIDEPLAYS } from './guideplays-ms.mjs';

const wanted = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number);
let refused = [];
/** One of the actions of the models, as the button on the page calls it; what it refuses is remembered. */
const NAME = new Map(Object.entries(ACTIONS).map(([k, f]) => [f, k]));         // through the command interface, as from the page
const doer = (sim, fn) => (op, arg, label) => { const why = sim.act(NAME.get(fn), op, arg, label || op); if (why) refused.push(`${op}: ${why}`); return !why; };
const jobDone = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');

const PLAYS = {
  ...MS_GUIDEPLAYS,
  // ---------------------------------------------------------------- ballast, cargo and deck
  bwtsop({ sim, wait }) {
    sim.motor('bwts', 'start'); wait((s) => s.bal.ready, 600, 2);
    for (const v of ['balSea', 'balDis', 'bal_w1p', 'bal_w1s']) sim.valve(v, 1);
    sim.motor('bap1', 'start'); wait((s) => s.bal.t.w1p >= 501 && s.bal.t.w1s >= 501, 3 * 3600, 5);
    sim.motor('bap1', 'stop'); for (const v of ['bal_w1p', 'bal_w1s', 'balSea', 'balDis']) sim.valve(v, 0); sim.motor('bwts', 'stop'); sim.run(30);
    sim.set('bal.flush', 300, 'UV reactor flush'); sim.run(320);
  },
  chyprep({ sim, wait }) {
    sim.valve('chCool', 1); if (sim.s.el.gen.filter((g) => g.cb).length < 2) { sim.set('el.pms.minGens', 2, 'PMS minimum generators 2'); sim.gen(1, 'start'); sim.gen(1, 'sync'); wait((s) => s.el.gen.filter((g) => g.cb).length >= 2, 240, 2); }
    sim.motor('chp1', 'start'); wait((s) => s.chy.p > 241, 120, 1); sim.motor('chp2', 'start'); sim.run(60);
  },
  deckprep({ sim, wait }) {
    sim.motor('dhp1', 'start'); wait((s) => s.deck.p > 241, 120, 1); sim.motor('dhp2', 'start'); sim.run(20);
    sim.set('deck.wl.target', 8, null); sim.set('deck.wl.ord', 'lower', 'Windlass: walk back the anchor clear of the hawse'); wait((s) => s.deck.wl.out >= 7.9, 900, 2);
  },
  foamtest({ sim, wait }) {
    sim.valve('fmIsoEr', 1); sim.motor('firep', 'start'); wait((s) => s.fm.pFp > 7, 120, 1);
    sim.valve('foamMonF', 1); sim.run(60); sim.valve('foamMonF', 0); sim.run(20);
    sim.valve('foamTest', 1); sim.motor('foamp', 'start'); sim.run(60); sim.motor('foamp', 'stop'); sim.valve('foamTest', 0); sim.run(30); sim.motor('firep', 'stop'); sim.run(10);
  },
  // ---------------------------------------------------------------- generator sets and main engine
  dgstby({ sim, wait }) {
    sim.valve('dgExpFill3', 1); wait((s) => s.dga.g[2].ht.exp >= 0.65, 900, 1); sim.valve('dgExpFill3', 0);
    sim.set('dga.g.2.ht.ph', 1, 'DG3 preheater AUTO'); sim.set('el.gen.2.pl', 1, 'DG3 pre-lubricating pump AUTO'); wait((s) => s.dga.g[2].ht.tHt >= 66 && s.el.gen[2].pLo >= 0.3, 7200, 5);
    sim.set('el.gen.2.airV', 1, 'DG3 starting air valve at the engine open'); sim.gen(2, 'lstart'); wait((s) => s.el.gen[2].phase === 'run', 60, 1); sim.run(330);
    sim.gen(2, 'lstop'); wait((s) => s.el.gen[2].phase === 'stop', 900, 2); sim.set('el.gen.2.loc', 0, 'DG3 control position REMOTE'); sim.set('el.gen.2.mode', 'auto', 'DG3 PMS mode'); sim.run(120);
  },
  dgfilt({ sim, wait }) {
    sim.set('dgf.g.0.side', 1, 'DG1 duplex fuel filter changed over'); sim.run(20); sim.set('mt.req', 'start:dgff1', 'Permit to work signed'); wait(jobDone('dgff1'), 3600, 5);
    sim.valve('dgLeakXfer', 1); wait((s) => s.dgf.leakTank < 0.19, 3600, 5); sim.valve('dgLeakXfer', 0); sim.run(5);
  },
  pmi({ sim, wait }) {
    const measureNow = () => { const t = sim.s.t; sim.set('mop.pmi.req', 1, 'ME cylinder pressure measurement requested'); wait((s) => s.mop.pmi.done && s.mop.pmi.at > t, 180, 1); };
    measureNow(); sim.set('mop.tim.4', 0, 'ME cylinder 5 injection timing offset'); sim.set('mop.tim.1', 0, 'ME cylinder 2 injection timing offset'); sim.run(240); measureNow(); sim.set('mop.auto', 1, 'ME auto-tuning ON'); sim.run(60);
  },
  ecstest({ sim, wait }) {
    sim.set('ecs.mopSel', 1, 'ME main operating panel B in use'); sim.run(5); sim.set('ecs.act', 1, 'ME engine control unit B put in control by hand'); sim.run(10);
    for (const i of [0, 1]) { sim.set(`ecs.ps.${i}.sw`, 0, 'AC input OFF (test)'); sim.run(120); sim.set(`ecs.ps.${i}.sw`, 1, 'AC input ON'); wait((s) => s.ecs.ps[i].ac === 1, 60, 1); sim.run(5); }
    sim.set('ecs.mopSel', 0, 'ME main operating panel A in use'); sim.set('ecs.act', 0, 'ME engine control unit A put in control by hand'); sim.run(5);
  },
  bsrpassage({ sim, wait }) {
    sim.telegraph(6); wait((s) => Math.abs(s.me.rpm) < 51.5, 900, 2); sim.run(320); sim.telegraph(7); wait((s) => Math.abs(s.me.rpm) > 60.5, 900, 2); sim.run(60); sim.telegraph(9); wait((s) => Math.abs(s.me.rpm) > 110.5, 7200, 10);
  },
  crankdeflections({ sim, wait }) {
    const job = (id, t) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(3); wait((s) => jobDone(id)(s) && !s.mt.jobs.some((j) => j.id === id), t, 5); };
    sim.valve('meStartV', 0); sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); for (const id of ['lop1', 'lop2']) sim.motor(id, 'stop'); wait((s) => s.mec.tStop > 1205, 1500, 5);
    job('ckdefl', 1500); job('ckclear', 1500); job('ckrenew4', 6000); const n = sim.s.ck.n; sim.set('mt.req', 'start:ckdefl', 'Permit to work signed'); wait((s) => s.ck.n > n, 1500, 5); sim.run(5);
  },
  crankcaseexplosion({ sim, wait }) {
    wait((s) => s.lo.ccx === 1, 900, 1); sim.telegraph(4); sim.bridge(4); sim.valve('meStartV', 0); sim.act('crankcase', 'fireparty', null, 'Fire party mustered at the engine'); wait((s) => s.cx.tSince >= 1810 && s.mec.tStop > 1205 && s.cx.tHot < 420, 5400, 5);
    sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(2);
    for (const id of ['ccxinsp', 'ccxvalves']) { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); wait(jobDone(id), 4000, 5); } sim.run(10);
  },
  vibround({ sim, wait }) {
    const meas = (id) => { const why = sim.act('vibration', 'measure', { id, point: 'de' }); if (why) refused.push(`${id}: ${why}`); sim.log(`ACTION Vibration measured: ${id}, drive end`, 'action'); }, s = sim.s;
    for (const id of machinesOn(s)) {
      if (s.m[id].on) { meas(id); sim.run(20); continue; }
      const stby = s.m[id].stby; sim.motor(id, 'start'); wait((x) => x.m[id].on, 60, 1); sim.run(20); meas(id); sim.run(5); sim.motor(id, 'stop'); sim.run(5); if (stby && !s.m[id].stby) sim.motor(id, 'stby'); sim.run(5);
    }
    sim.set('mt.req', 'start:vbround', 'Permit to work signed'); wait(jobDone('vbround'), 900, 5);
  },
  runin({ sim, wait }) {
    const act = doer(sim, cylCondAction), u = sim.s.cc.u[3]; let tg = 6;
    const order = () => { const max = runInLoadMax(u.runIn) * 100, want = max >= 60 ? 9 : max >= 35 ? 8 : 6; if (want !== tg) { tg = want; sim.telegraph(tg); } };   // FULL AHEAD is some 30 % load, NAV. FULL 70 %
    sim.set('lo.ri', 125, 'Cylinder oil running-in setting 125 %'); sim.telegraph(6); wait((s) => (s.me.load || 0) / 100 <= runInLoadMax(u.runIn) + 0.04, 3600, 5);
    for (let i = 0, drawn = 0; i < 400 && u.runIn < 1; i++) { order(); sim.run(20); if (!drawn && u.runIn >= 0.27 && sim.s.me.load > 27) { drawn = 1; act('sample', null, 'Drain oil samples drawn from the six units'); } }
    sim.set('lo.ri', 100, 'Cylinder oil running-in setting 100 %'); act('scale', 1, 'Hours scale 1'); sim.run(5);
  },
  eploverride({ sim, wait }) {
    const act = doer(sim, eplAction); act('override', { by: 'master', reason: 'adverse weather', pin: '2468' }, 'Engine power limit released by the master: adverse weather'); wait((s) => s.ep.limIdx >= 99.5, 60, 1); sim.run(120); act('record', null, 'Record page signed'); sim.run(300);
    sim.set('env.hs', 2, 'Significant wave height'); sim.run(30); act('reset', null, 'Engine power limit reactivated'); sim.run(20); act('notify', null, 'Administration/RO and port notified'); sim.run(20); act('confirm', null, 'Reactivation confirmed by the RO'); sim.run(5);
  },
  // ---------------------------------------------------------------- hull, dock and the high-voltage connection
  hullcheck({ sim, wait }) {
    const s = sim.s; sim.act('hullprot', 'readings', null, 'ICCP daily readings taken and logged'); sim.run(30); if (s.hp.mgps.chest.every((c) => !c.inUse || c.ppb < 1.5)) sim.set('hp.mgps.on', 1, 'MGPS ON'); wait((x) => x.hp.mgps.chest.some((c) => c.inUse && c.ppb >= 1.5) && x.sft.mV < 40, 900, 5);
    const act = doer(sim, gasDetAction); if (s.gd.set > 30) act('set', 30, 'Alarm set point 30 % LEL'); act('flush', null, 'Sampling lines flushed'); wait((x) => x.gd.flushed === 1 && Object.values(x.gd.rd).every((r) => r.at > x.gd.lastFlush && r.st === 'ok'), 5400, 10);
  },
  undocking({ sim, wait }) {
    const s = sim.s, act = doer(sim, dockAction); sim.set('mt.req', 'start:iccpref1', 'Permit to work signed'); wait(jobDone('iccpref1'), 3600, 5);
    act('blank', 'high', 'High sea chest blank removed'); act('blank', 'low', 'Low sea chest blank removed'); sim.valve('swHigh', 0); sim.valve('swLow', 0); sim.run(10);
    act('flood', null, 'Dock master asked to flood the dock'); wait((x) => x.dock.level >= 0.98 && x.dock.gate, 6000, 10);
    sim.gen(0, 'start'); wait((x) => x.el.gen[0].phase === 'run' && x.el.gen[0].v > 0.95, 90, 1); sim.set('el.shore.cb', 0, 'Shore connection breaker OPEN'); sim.run(2); sim.gen(0, 'close'); sim.run(30);
    sim.valve('swLow', 1); sim.motor('swp1', 'start'); sim.run(60); act('cw', null, 'Dock cooling water disconnected'); sim.run(30);
    sim.set('hp.on', 1, 'ICCP system ON'); sim.set('hp.mgps.on', 1, 'MGPS ON'); wait((x) => x.hp.z.every((z) => z.e < -0.76), 5400, 10); act('leave', null, 'Ship out of the dock'); sim.run(20); void s;
  },
  hvconnect({ sim, wait }) {
    const act = doer(sim, hvscAction); act('cable', null, 'Cable connected'); act('bond', null, 'Bond connected'); act('earth', null, 'Earthing switch opened'); act('pilot', null, 'Pilot loop tested'); sim.run(5);
    act('request', null, 'Energising requested'); wait((s) => s.hv.live === 1, 60, 1); act('hvcb', null, 'HV breaker closed'); sim.run(5); act('toshore', null, 'Transfer to the shore'); wait((s) => s.hv.mode === 'shore', 200, 2); act('log', null, 'Shore power log entry'); sim.run(5);
  },
  // ---------------------------------------------------------------- gas as fuel
  gasstart({ sim, wait }) {
    const act = doer(sim, gasFuelAction); act('gly', null, 'Glycol water pump started'); wait((s) => s.gf.gly.t > 41, 1800, 5); act('mode', 'df', 'Fuel mode: dual fuel'); act('start', null, 'Gas operation START'); wait((s) => s.gf.share > 0.9 && s.gf.vap.t > 36 && s.gf.vap.t < 54 && s.gf.hc.lel < 5, 1800, 2); sim.run(60);
  },
  lngbunkering({ sim, wait }) {
    const s = sim.s, act = doer(sim, lngBunkerAction); for (const id of ['a1', 'a2', 'a3', 'a5', 'a7']) act('attest', id); act('radiotest'); act('zone');
    act('agree', { k: 'limit', v: Math.floor(Math.min(loadingLimit(s), loadingLimitAt(LB.truck.tL)) - 2) }); act('agree', { k: 'volume', v: 40 }); act('agree', { k: 'rate', v: 40 }); act('agree', { k: 'pMax', v: 5.5 }); sim.run(5);
    act('signA'); act('connect'); act('inspect'); act('ssl'); act('ssltest'); act('gastest'); act('esdtest'); for (const id of ['b2', 'b7', 'b8']) act('attest', id); act('purge'); wait((x) => x.lb.line.tested === 1, 600, 5); act('signB');
    act('manual'); act('esdv'); act('vapour'); act('cooldown'); wait((x) => x.lb.phase === 'ready', 2400, 5); act('start'); wait((x) => x.lb.delivered >= x.lb.agreed.volume - 3, 9000, 5); act('topping'); wait((x) => x.lb.delivered >= x.lb.agreed.volume - 0.3, 3600, 2);
    act('stop'); wait((x) => x.lb.flow === 0, 60, 1); act('drain'); wait((x) => x.lb.phase === 'gasfree', 1200, 5); act('disconnect'); act('signbdn'); act('attest', 'd5'); sim.run(5);
  },
  // ---------------------------------------------------------------- safety: spaces, flooding, detection, tanks
  enclosedspace({ sim }) {
    const act = doer(sim, eseAction), e = sim.s.ese; act('select', 'w1p'); act('bump', 1); act('bump', 2); act('fan', 1); act('blank', 1);
    for (let i = 0; i < 16; i++) { sim.run(600); for (let l = 0; l < 3; l++) act('test', { meter: 2, level: l }); if (['top', 'middle', 'bottom'].every((l) => e.sp.w1p.tests[l] && eseSafe(e.sp.w1p.tests[l]))) break; }
    act('attendant', 1); act('oow'); act('comm'); act('rescueq'); act('lights'); for (const k of ['p4', 'p8', 'p12', 'p13']) act('attest', k); act('sign', 8); act('enter', { n: 2, meter: 2 }); sim.run(300);
  },
  erflooding({ sim, wait }) {
    const act = doer(sim, floodingAction); act('emerg', 1, 'Emergency bilge suction opened'); if (!sim.s.m.swp1.on && !sim.s.m.swp2.on) sim.motor('swp2', 'start');
    sim.valve('balOvb', 1); sim.motor('bap1', 'start'); sim.motor('bap2', 'start'); act('balbilge', 1, 'Ballast pumps to the bilge'); act('wtd', 0, 'Watertight door shut'); sim.run(20); act('isolate', null, 'Damage control party isolating the line'); wait((s) => s.fld.isolated, 400, 2); if (!sim.s.m.swp1.on && !sim.s.m.swp2.on) sim.motor('swp2', 'start');
    wait((s) => s.fld.z < FLD.tankTop + 0.09, 5400, 5); sim.log('ACTION Oil record book: bilge water discharged overboard for the safety of the ship', 'action'); sim.run(5);
  },
  fdhotwork({ sim }) {
    const act = doer(sim, fireDetAction); for (const id of ['S2-05', 'S2-06']) { act('select', id); act('iso', { id, hours: 1 }, `${id} disconnected 1 h`); } act('patrol', 'S2', 'Fire patrol on S2'); sim.run(60);
    act('testmode', 1, 'Test mode'); act('select', 'S2-07'); act('test', 'S2-07', 'S2-07 tested'); sim.run(60); act('testmode', 0, 'Test mode off'); sim.run(1500);
    for (const id of ['S2-05', 'S2-06']) act('iso', { id, hours: 1 }, `${id} restored`); act('patrol', 'S2', 'Patrol withdrawn'); sim.run(5);
  },
  cowchecks({ sim, wait }) {
    const act = doer(sim, cowAction); sim.valve('stmCargo', 0); act('rotcheck', '2p'); act('blanks', 1); act('o2check'); sim.run(20); act('strip', 1); act('pump', { on: 1, pSet: 10 }); wait((s) => s.cw.pump.p > 8, 120, 1); act('start', '2p'); sim.run(30); act('log'); sim.run(30);
  },
  purgegasfree({ sim, wait }) {
    const act = doer(sim, tankAtmAction), all = (inst) => { for (let k = 0; k < 3; k++) act('read', { inst, level: k }); }; act('select', '2p'); act('out', 'purge'); act('purge', 0.75); act('igv', 1); wait((s) => s.ta.tanks['2p'].q > 1500, 300, 2); all('scope');
    wait((s) => purged(s, '2p'), 6 * 3600, 20); all('scope'); act('igv', 0); sim.run(10); act('fans', 2); wait((s) => sample(s, '2p', 2).o2 > 11.5, 4 * 3600, 20); all('o2'); all('explo'); sim.run(5);
  },
  // ---------------------------------------------------------------- steam, electrical board, weather, battery
  deckline({ sim, wait }) {
    const act = doer(sim, steamLineAction); act('drain', 1); sim.run(5); act('valve', SL.crack); wait((s) => !!s.stl.warm, 3600, 5); act('valve', 1); wait((s) => s.stl.p > 6.1, 600, 2); act('drain', 0); sim.run(5);
    sim.valve('stmCargo', 1); for (const k in sim.s.chy.coil) sim.set(`chy.coil.${k}`, 1, `Cargo heating coil ${k} on`); wait((s) => s.stl.qCoil > 0.06, 900, 2);
  },
  blrunburnt({ sim, wait }) {
    const act = doer(sim, burnerAction); sim.set('stm.brn.auto', 0, 'Boiler burner MANUAL'); sim.set('stm.brn.sw', 0, 'Boiler burner OFF'); sim.run(5); sim.set('mt.req', 'start:bmsvalve', 'Permit to work signed'); wait(jobDone('bmsvalve'), 1800, 5);
    wait((s) => s.bm.tRef < 422, 7200, 10); sim.set('mt.req', 'start:bmsclean', 'Permit to work signed'); wait(jobDone('bmsclean'), 1800, 5); act('postpurge', null, 'Boiler furnace purged by hand'); wait((s) => !s.bm.postMan && s.bm.changes >= 4.5, 600, 1); sim.run(5); sim.set('stm.brn.sw', 1, 'Boiler burner ON'); wait((s) => s.stm.brn.state === 'fire', 300, 1); sim.run(30);
  },
  scafter({ sim, wait }) {
    const act = doer(sim, shortCircuitAction), s = sim.s; if (!s.m.swp2.on) sim.motor('swp2', 'start'); wait((x) => x.m.swp2.on, 60, 1); if (s.m.swp1.on) sim.motor('swp1', 'stop'); sim.run(2); sim.set('m.swp1.iso', 1, 'No.1 SW pump isolated and locked off'); sim.run(3);
    sim.set('ins.mg.sel', 'swp1', null); sim.set('ins.mg.cmd', 'test', 'Insulation test of No.1 SW pump'); sim.run(70); sim.set('mt.req', 'start:scbox', 'Permit to work signed'); sim.run(5);
    for (let k = 0; k < 3; k++) act('ii', { gen: k, value: 8 }, `DG${k + 1} breaker: instantaneous element`); sim.run(5);
  },
  heavyweatherprep({ sim, wait }) {
    const act = doer(sim, seakeepingAction); sim.valve('loFill', 1); for (let k = 1; k < 4; k++) sim.valve(`dgLoFill${k}`, 1); sim.valve('swHigh', 1); sim.run(20); sim.valve('swLow', 0);
    wait((s) => s.dga.g.every((g) => g.sump > 0.7), 5400, 10); for (let k = 1; k < 4; k++) sim.valve(`dgLoFill${k}`, 0); wait((s) => s.sk.rollAmp > 10, 1800, 5); act('advise', null, 'Bridge advised to ease the rolling'); wait((s) => s.stm.level > 41 && s.stm.level < 59, 900, 2);
  },
  bessservice({ sim, wait }) {
    const act = doer(sim, bessAction); sim.run(10); act('close', null, 'Battery converter closed'); sim.run(10); act('mode', 'peak', 'Battery mode: peak shaving'); sim.run(20);
    sim.motor('btp', 'start'); sim.run(15); sim.motor('bt', 'start'); wait((s) => !!s.m.bt.on, 120, 1); sim.run(20); sim.set('bt.cmd', 0.9, 'Bow thruster pitch'); wait((s) => s.bs.p > 100, 300, 1); sim.run(60);
    sim.set('bt.cmd', 0, 'Bow thruster pitch'); sim.run(30); sim.motor('bt', 'stop'); wait((s) => !s.m.bt.on && s.bs.p < -50, 1800, 2);
  },
  // ---------------------------------------------------------------- fuel, emissions, discharges
  fochangeover({ sim, wait }) {
    const step = (x) => { sim.set('fo.sel', x, `Fuel change-over valve ${x * 100} % MDO`); }, settle = (g) => wait((s) => Math.abs(s.fo.dTdt) < g, 3600, 5); sim.telegraph(7); wait((s) => s.me.load < 65 && s.me.load > 20, 3600, 5); sim.valve('stmTrace', 0); sim.run(10);
    step(0.25); sim.run(120); settle(1); step(0.5); sim.run(120); settle(1); step(0.75); sim.run(120); wait((s) => s.fo.eng.temp < 90, 5400, 5); sim.set('fo.sys.cool', 1, 'MDO cooler in service'); settle(1); step(1); wait((s) => s.fo.eng.temp < 59, 9000, 10); sim.telegraph(9); wait((s) => s.me.load > 71, 7200, 10);
  },
  egclanding({ sim, wait }) {
    const act = doer(sim, egcwashAction); sim.set('egc.damper', 0, 'Scrubber by-passed'); for (const id of ['scrp1', 'scrp2']) sim.motor(id, 'stop'); sim.run(10); act('land', null, 'Residue landed to the reception facility'); wait((s) => s.ew.residue < 0.05, 3600, 5);
    sim.set('mt.req', 'start:ewbotu', 'Permit to work signed'); wait((s) => !s.f.ew_botu, 3600, 5); act('log', 'EGC recorder data of the passage secured on board (18 months retained)', 'EGC log: recorder data secured'); sim.set('egc.mode', 'open', 'Scrubber mode: open loop'); sim.run(5);
  },
  odmestart({ sim, wait }) {
    const act = doer(sim, odmeAction); act('oiltype', 'crude', 'Oil type: crude'); act('start', null, 'ODME started'); wait((s) => s.od.mode === 'on', 300, 2); act('pump', { on: 1, q: 100 }, 'Decanting pump 100 m³/h'); sim.run(30); act('ovb', 1, 'Overboard valve opened'); sim.run(60); act('record', null, 'Record on command'); sim.run(660); act('ovb', 0, 'Overboard valve closed'); sim.run(5); act('pump', { on: 0 }, 'Pump stopped'); sim.run(5); act('orb', null, 'Oil Record Book entry');
  },
  bweplan({ sim, wait }) {
    const act = doer(sim, strengthAction); sim.run(5); act('whatifpair', { ids: ['w1p', 'w1s'], level: 0 }, 'What-if: No.1 pair empty'); sim.run(5); act('whatifpair', { ids: ['w1p', 'w1s', 'w2p', 'w2s'], level: 0 }, 'What-if: No.1 and No.2 pairs empty'); sim.run(5); act('method', 'flow', 'Method: flow-through');
    for (const v of ['balSea', 'balDis', 'balByp', 'bal_w1p']) sim.valve(v, 1); for (const v of ['balSuc', 'balOvb', 'bal_w1s', 'bal_fpt', 'bal_w2p', 'bal_w2s', 'bal_apt']) sim.valve(v, 0); sim.motor('bap1', 'start'); sim.run(5); sim.motor('bap2', 'start'); wait((s) => s.str.bwe.thru.w1p > 0.06, 3600, 5); act('log', 'No.1 (P) flow-through', 'Record book entry'); sim.run(5);
  },
  // ---------------------------------------------------------------- the boiler survey
  blrhydro({ sim, wait }) {
    const x = sim.s.bv, act = doer(sim, boilerSurveyAction), job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); wait(jobDone(id), 3600, 5); };
    act('attend'); sim.valve('blrFeedV', 0); sim.valve('stmVent', 1); if (sim.s.stm.mw > 200) { act('empty'); wait((s) => s.stm.mw < 200, 5400, 5); act('empty'); }
    job('bvopen'); job('bvinsp'); job('bvgaug'); job('bvclose');
    act('fill', 'cold'); wait((s) => s.bv.hy.full === 1, 3000, 2); act('fill', null); act('gag', 0); act('gag', 1); sim.valve('stmVent', 0); act('pump'); wait((s) => s.bv.hy.p >= hydroTarget(s) + 0.05, 1800, 1); act('pump');
    act('examine'); wait((s) => !s.bv.hy.exam && s.bv.hy.tHold > 610, 1800, 2); act('accept'); act('release'); wait((s) => s.bv.hy.p < 0.1, 900, 2); sim.valve('stmVent', 1); act('drain'); wait((s) => !s.bv.hy.on, 1800, 2); act('gag', 0); act('gag', 1); sim.valve('blrFeedV', 1); sim.run(5); void x;
  },
  blrvalves({ sim, wait }) {
    const s = sim.s, x = s.bv, b = s.stm.brn, act = doer(sim, boilerSurveyAction), bms = doer(sim, burnerAction), sw = (v) => sim.set('stm.brn.sw', v, v ? 'Boiler burner ON' : 'Boiler burner OFF'), hand = (v) => { if (b.auto) sim.set('stm.brn.auto', 0, 'Boiler burner MANUAL'); sim.set('stm.brn.manLoad', v, 'Boiler manual firing rate'); };
    const refire = () => { if (b.state === 'lockout' || b.trip) { bms('postpurge'); sim.run(100); bms('reset'); } sw(1); wait((q) => q.stm.brn.state === 'fire', 600, 2); };
    act('attend'); act('tgauge'); act('gauge');
    if (b.state !== 'fire') { hand(0.3); refire(); } act('lwltest'); sim.valve('blrFeedV', 0); sim.valve('blrBlow', 1); wait((q) => !q.bv.lw.on || q.stm.lvl < 10, 3600, 1); sim.valve('blrBlow', 0); sim.valve('blrFeedV', 1); wait((q) => q.stm.lvl > 40, 3600, 5); refire(); wait((q) => q.stm.p > 6.5, 3600, 5);
    sim.valve('stmMain', 0); act('bypass'); act('dump'); act('gag', 1); hand(0.5); wait((q) => q.bv.sv[0].pop > 0, 3600, 1); hand(0.3); act('gag', 1); act('gag', 0); if (s.stm.p > 8.6) { sw(0); wait((q) => q.stm.p < 8.3, 1800, 1); sw(1); hand(0.5); } wait((q) => q.bv.sv[1].pop > 0, 3600, 1); act('gag', 0);
    hand(1); if (b.state !== 'fire') { refire(); hand(1); } act('accum'); wait((q) => !q.bv.acc.on, 2400, 2); act('seal'); sw(0); wait((q) => q.stm.p < 7.5, 3600, 2); act('bypass'); act('dump'); act('tgauge'); sim.set('stm.brn.auto', 1, 'Boiler burner AUTO'); sim.valve('stmMain', 1); refire(); wait((q) => q.stm.p > 6.2 && q.stm.p < 7.9, 3600, 5); sim.run(30); void x;
  },
  // ---------------------------------------------------------------- the funnel
  funread({ sim, wait }) {
    const act = doer(sim, plumeAction); sim.set('cam.sel', 'fun', 'Camera on the large screen: Funnel'); wait((s) => s.fu.rd.length >= 8 && s.fu.white.kind === 'attached', 300, 2); act('record');
    sim.set('stm.sootBlow', 60, 'EGE soot blowing started'); sim.run(5); wait((s) => s.stm.sootBlow <= 0 && s.stm.ege.dry < 0.05, 600, 2); act('arrival');
    sim.set('mt.req', 'start:fuopm', 'Permit to work signed'); wait(jobDone('fuopm'), 1800, 5); act('record');
  },
  // ---------------------------------------------------------------- internal communication
  round({ sim, wait }) {
    const s = sim.s, r = s.rnd, go = (th) => { sim.round('go', { th }); wait(() => r.at === th, 300, 0.5); }, use = (k) => { sim.round(k === 'read' ? 'read' : 'look', { k }); wait(() => !r.lk, 30, 0.25); }, enter = () => { const x = r.last.L.find((q) => q.bad); if (x) sim.round('note', { c: x.c, k: x.k }); };
    sim.round('ear', { on: 1 }); sim.set('watch.dm', 1, 'Dead man alarm ON'); sim.round('start'); go('lop1'); use('read'); go('ltv'); use('see'); enter(); go('swp1'); use('hear'); enter(); use('read');
    for (let k = 1; k <= 6; k++) { go('cyl' + k); use('feel'); } go('dg1'); use('smell'); for (const A of AREAS) if (!A.opt) for (const th of A.th.slice(0, A.n)) if (!r.seen[th]) { go(th); use('see'); }
    go('con'); sim.round('end'); sim.com('dial', { to: 'che', line: 'px' }); const c = () => s.com.calls.find((q) => q.st === 'talk'); wait(() => !!c(), 120, 1); sim.com('say', { id: c().id, k: 'rn' }); sim.run(12); sim.com('end', { id: c().id });
  },
  comtry({ sim, wait }) {
    const x = sim.s.com, com = (op, a) => { const why = sim.com(op, a); if (why) refused.push(`${op}: ${why}`); }, mine = () => x.calls.find((c) => c.st === 'talk' && c.from === 'ecr');
    const say = (to, line, k) => { com('dial', { to, line }); wait(() => !!mine(), 130, 1); const c = mine(); if (!c) return; com('say', { id: c.id, k }); wait(() => !c.next, 20, 1); com('end', { id: c.id }); };
    for (const [id, l] of [['brd', 'px'], ['brd', 'sp'], ['brd', 'tb'], ['loc', 'px'], ['loc', 'sp'], ['loc', 'tb'], ['sgr', 'px'], ['sgr', 'sp'], ['sgr', 'tb'], ['emg', 'sp']]) say(id, l, 'ck');
    com('pa', { zone: 'all', k: 'pt' }); sim.run(5); com('amp'); com('pa', { zone: 'all', k: 'pt' }); sim.run(5); say('brd', 'px', 'qn'); say('brd', 'px', 'qt');
  },
};

let fails = 0, k = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(78)} ${info}`); };
for (const id of wanted) if (!PLAYS[id]) T(`there is a play for "${id}"`, false, 'see guided.mjs for the others');
if (!wanted.length && shardI === 0) {
  const other = readFileSync(new URL('./guided.mjs', import.meta.url), 'utf8');
  const none = GUIDES.filter((g) => !PLAYS[g.id] && !new RegExp(`follow\\([^;]*'${g.id}'`).test(other)).map((g) => g.id), gone = Object.keys(PLAYS).filter((id) => !GUIDE_BY_ID[id]);
  T(`each of the ${GUIDES.length} guided procedures is carried out by a script (${Object.keys(PLAYS).length} here, the others in guided.mjs)`, !none.length && !gone.length, [...none, ...gone].join(' '));
}
for (const [id, play] of Object.entries(PLAYS)) {
  if (wanted.length ? !wanted.includes(id) : k++ % shardN !== shardI) continue;
  const g = GUIDE_BY_ID[id], sim = new Sim(); if (!g) continue; refused = [];
  sim.restore(readFileSync(new URL(`../ics/${g.ic}.json`, import.meta.url), 'utf8')); if (g.prepare) g.prepare(sim);
  const latched = [], met = [], viol = new Set(), t0 = sim.s.t; let acc = 0;
  const look = () => { const before = latched.slice(), p = guideProgress(g, sim.s, latched); latched.forEach((v, i) => { if (v && !before[i]) met.push([i + 1, sim.s.t - t0]); }); p.st.forEach((x, i) => { if (x === 'viol') viol.add(`${i + 1} at ${(sim.s.t - t0).toFixed(0)} s`); }); return p; };
  const first = look(); sim.exam('ask', { text: 'Demonstration of the procedure', gd: id });                                // the same procedure as a question of an examination: its steps have to be ticked as well
  sim.hooks.push((sm, dt) => { acc += dt; if (acc >= 1) { acc = 0; look(); } });
  const wait = (cond, timeout, chunk = 1) => { if (until(sim, cond, timeout, chunk) < 0) refused.push(`waited ${timeout} s in vain: ${String(cond).replace(/\s+/g, ' ').slice(0, 110)}`); };
  try { play({ sim, wait, refused }); } catch (e) { refused.push('error: ' + (e.stack || e).toString().split('\n').slice(0, 2).join(' ')); }
  sim.run(1.1); const p = look(), exam = demoSteps(sim.s), left = exam.map((x, i) => (x.met ? 0 : i + 1)).filter(Boolean), open = p.st.map((x, i) => (x === 'done' || x === 'ok' || x === 'hold' ? '' : `${i + 1} ${x}: ${g.steps[i].text.slice(0, 60)}`)).filter(Boolean);
  T(`"${id}": all ${p.total} steps met, conditions held, nothing refused`, !first.complete && p.complete && viol.size === 0 && !p.st.includes('lost') && refused.length === 0 && exam.length === g.steps.length && !left.length, `${left.length ? `in the examination not ticked: ${left.join(', ')}, ` : ''}${((sim.s.t - t0) / 60).toFixed(0)} min`);
  if (wanted.length || !p.complete || viol.size || refused.length) { if (met.length) console.log('        met: ' + met.map(([i, t]) => `${i} at ${t.toFixed(0)} s`).join(', ')); if (!p.complete && open.length) console.log('        open: ' + open.join('; ')); if (viol.size) console.log('        broken: ' + [...viol].slice(0, 5).join(', ')); for (const r of refused.slice(0, 8)) console.log('        refused: ' + r); }
}
console.log(fails ? `\n${fails} FAILED` : '\nguided procedures carried out: all checks passed'); process.exit(fails ? 1 : 0);
