// Scripted "competent trainee": plays every exercise with normal operator commands only.
// Each play-through must reach a pass mark, which proves that every objective is achievable
// within the time allowed and that the scoring logic recognises correct actions.
import { levelAtCutOut } from '../js/models/domestic.js';
import { safe as eseSafe } from '../js/models/ese.js';
import { FLD } from '../js/models/flooding.js';
import { SL } from '../js/models/steamline.js';
import { machinesOn, zoneOf } from '../js/models/vibration.js';
import { waterHead } from '../js/models/odme.js';
import { purged as taPurged, gasFree as taGasFree, sample as taSample } from '../js/models/tankatm.js';
import { hydroTarget } from '../js/models/boilersurvey.js';
import { TESTS } from '../js/models/comms.js';
import { loadingLimit, loadingLimitAt, LB } from '../js/models/lngbunker.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sim } from '../js/core/sim.js';
import { Recorder } from '../js/core/recorder.js';
import { SCENARIOS, ScenarioEngine } from '../js/core/scenarios.js';
import { STAGES, until } from '../js/core/procedures.js';
import { READINGS } from '../js/core/readings.js';
import { passagePlan } from '../js/models/voyage.js';
import { trimOpt } from '../js/models/ship.js';
import { walkTime } from '../js/models/arrange.js';
import { gaugesAt, glassAt, placeOf } from '../js/models/senses.js';
import { AREAS } from '../js/models/round.js';
import { MS_PLAYS } from './expert-ms.mjs';

// The operations of the pages go through the command interface of the plant, as they do when a person presses the button (js/core/actions.js).
let SIM = null; const op = (name) => (s, what, arg) => SIM.act(name, what, arg);
const bessAction = op('bess'), boilerSurveyAction = op('boilersurvey'), burnerAction = op('burner'), cowAction = op('cow'), cylCondAction = op('cylcond'), dockAction = op('dock'), egcwashAction = op('egcwash'), eplAction = op('epl'), eseAction = op('ese'), fireDetAction = op('firedet'), floodingAction = op('flooding'), fuelqAction = op('fuelq'), gasDetAction = op('gasdet'), gasFuelAction = op('gasfuel'), hvscAction = op('hvsc'), lngBunkerAction = op('lngbunker'), odmeAction = op('odme'), plumeAction = op('plume'), seakeepingAction = op('seakeeping'), shortCircuitAction = op('shortcircuit'), steamLineAction = op('steamline'), strengthAction = op('strength'), tankAtmAction = op('tankatm'), hpReadings = () => SIM.act('hullprot', 'readings');

const verbose = process.argv.includes('-v'), only = process.argv.find((a, i) => i > 1 && !a.startsWith('-'));

/** Carries out an exercise with a script. begun: called with the plant when the exercise has started, e.g. to record it. */
export function play(id, script, begun) {
  const sc = SCENARIOS.find((x) => x.id === id);
  const sim = new Sim(), eng = new ScenarioEngine(sim);
  SIM = sim;
  sim.restore(readFileSync(new URL(`../ics/${sc.ic}.json`, import.meta.url), 'utf8'));
  eng.start(id); if (begun) begun(sim);
  const t0 = sim.s.t;
  const T = () => sim.s.t - t0;
  /** run until scenario time t [s] */
  const at = (t) => { if (t > T()) sim.run(t - T()); };
  const wait = (cond, timeout, chunk = 1) => until(sim, cond, timeout, chunk);
  script({ sim, s: () => sim.s, at, wait, T, report: (f) => eng.report(f) });
  at(sc.minutes * 60 + 2);
  const r = eng.score(), st = sim.s.scn;
  return { sc, r, st, sim };
}

/** Oil Record Book entry for the last operation of a kind: counters and clock as the engineer notes them, rounded. */
function orbEnter(sim, k, more = {}) {
  const s = sim.s, op = s.orb.ops.filter((x) => x.k === k).at(-1); if (!op) return;
  const min = (c) => Math.round(c / 60) * 60 % 86400, r3 = (x, d) => +x.toFixed(d);
  sim.set('orb.req', { op: 'add', k, q: r3(op.q, k === 'inc' || k === 'drain' ? 3 : k === 'bunk' ? 1 : 2), c0: min(op.c0), c1: min(op.c1), ret: r3(k === 'inc' || k === 'drain' ? s.wst.inc.wo.vol : k === 'wo' ? s.fo.sludge : s.blg.hold, 2), grade: op.grade, ...more }, 'Oil Record Book: entry signed');
  sim.run(1);
}

export const PLAYS = {
  ...MS_PLAYS,
  deadship({ sim, wait }) {
    STAGES.power(sim);
    sim.valve('airRec1In', 1); sim.valve('airRec2In', 1); sim.valve('airRec1Out', 1);
    wait((s) => s.el.edg.phase === 'stop', 300);
  },
  steam({ sim, wait }) {
    sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.set('ctl.blrLvl.out', 0, 'Boiler feed valve shut');
    sim.motor('bfw1', 'start'); sim.motor('bfw2', 'stby');
    sim.set('stm.brn.auto', 1, 'Burner AUTO'); sim.set('stm.brn.sw', 1, 'Burner ON');
    wait((s) => s.stm.p > 1, 3000, 5); sim.valve('stmVent', 0);
    wait((s) => s.stm.p > 4, 3000, 5); sim.valve('stmMain', 1);
    sim.set('ctl.blrLvl.auto', 1, 'Boiler level controller AUTO');
    for (const v of ['stmSett', 'stmServ', 'stmTrace', 'stmPur']) sim.valve(v, 1);
    sim.motor('hpur1', 'start'); sim.run(40); sim.valve('hpur1Feed', 1);
  },
  prepare({ sim, wait, at }) {
    sim.set('fo.sel', 0, 'FO change-over valve to HFO'); sim.motor('lop2', 'stby'); sim.motor('jwp2', 'stby');
    sim.valve('stmFoH', 1); sim.set('ctl.visc.auto', 1, 'Viscosity controller AUTO');
    STAGES.standby(sim);
    sim.valve('stmPre', 1);
    sim.set('mec.loc', 'bridge', 'Control to bridge');
    at(35 * 60 + 5); sim.telegraph(5);
  },
  manoeuvre({ sim, at }) {
    for (const [t, i] of [[60, 5], [180, 6], [330, 4], [420, 3], [540, 4], [600, 6], [720, 7], [900, 8], [1080, 9]]) { at(t + 6); sim.telegraph(i); }
    at(1100); sim.motor('sgp2', 'stop'); sim.motor('sgp2', 'stby'); sim.set('el.pms.minGens', 1, 'PMS minimum generators');
  },
  seawatch({ sim, wait, at }) {
    sim.motor('fwej', 'start'); sim.valve('fwgVac', 0); sim.valve('fwgFeed', 1);
    wait((s) => s.fwg.pShell < 0.12, 900, 5);
    for (const x of [0.25, 0.5]) { sim.valve('fwgJw', x, 'FWG jacket water'); sim.run(120); }
    sim.motor('fwdp', 'start'); wait((s) => s.fwg.sal < 8 && s.fwg.prod > 12, 900, 5); sim.valve('fwgToTank', 1);
    at(320); sim.act('logbook', 'read');
    // change-over HFO -> MDO in 5 % steps every 2.5 minutes, the viscosity controller takes the heat off
    for (let k = 1; k <= 20; k++) { sim.set('fo.sel', k / 20, 'FO change-over valve'); sim.run(150); }
    wait((s) => s.fo.eng.x > 0.92, 2400, 5);
    sim.valve('stmFoH', 0); sim.act('logbook', 'read');
    if (READINGS[27][0] !== 'MDO in loop') throw new Error('readings index changed');
    if (process.env.DBG) console.log(sim.s.readings.map((r) => [Math.round(r.t), r.v[27]]), sim.s.fo.eng.x, sim.s.scn.t0, sim.s.t);
  },
  anomalies({ sim, wait, at, report }) {
    at(170); sim.valve('swHigh', 1); sim.valve('swLow', 0); report('sw_str_low');
    at(700); sim.set('lo.af.byp', 1, 'LO by-pass filter in service'); sim.set('mt.req', 'start:lofilt', 'Permit to work signed'); report('lo_filter');
    at(1150); sim.telegraph(7); sim.bridge(7); report('inj3');
    wait((s) => !s.f.lo_filter, 600); sim.set('lo.af.byp', 0, 'LO automatic filter in service');
    at(1600); report('tc_filter'); at(2000); report('jwc_foul'); sim.set('ctl.htT.sp', 78, 'JCW set-point');
  },
  blackout({ sim, wait, at, report }) {
    at(158); sim.telegraph(4); report('dg_trip1');
    sim.gen(1, 'start'); wait((s) => s.el.gen[1].phase === 'run' && s.el.gen[1].v > 0.95, 40); sim.gen(1, 'close');
    sim.run(40);
    sim.gen(2, 'start'); wait((s) => s.el.gen[2].phase === 'run' && s.el.gen[2].v > 0.95, 40);
    sim.set('el.gen.2.mode', 'auto', 'DG3 PMS mode'); sim.gen(2, 'sync'); wait((s) => s.el.gen[2].cb, 120);
    wait((s) => s.lo.pIn > 2 && s.ht.flow > 15 && s.fo.eng.p > 6, 120);
    wait((s) => !s.mec.sd, 60);
    sim.telegraph(9);
  },
  steering({ sim, at, wait, report }) {
    const steer = (target) => { for (let i = 0; i < 400; i++) { const e = target - sim.s.sg.rudder; if (Math.abs(e) < 0.6) break; sim.set('sg.localCmd', Math.sign(e), null); sim.run(0.2); } sim.set('sg.localCmd', 0, null); };
    at(110); sim.set('sg.local', 1, 'Steering control LOCAL'); report('sg_ctl_fail'); steer(15);
    at(425); steer(0);
    at(610); sim.motor('sgp2', 'start'); report('trip_sgp1');
    at(785); steer(-10);
  },
  scavfire({ sim, at, wait, report }) {
    at(200); report('ring4'); at(330); report('scavfire4'); sim.bridge(5); sim.telegraph(5);
    wait((s) => Math.abs(s.me.rpm) < 50, 200);
    sim.set('me.cyl.3.cut', 1, 'Cyl 4 fuel pump lifted');
    wait((s) => !s.f.scavfire4, 600, 2);
    sim.run(60); sim.set('me.cyl.3.cut', 0, 'Cyl 4 fuel pump restored');
    sim.bridge(8); sim.telegraph(8);
  },
  flooding({ sim, at, wait, report }) {
    at(130); report('bilge_flood'); sim.valve('blgAftS', 1); sim.motor('blgp', 'start');
    at(200); sim.valve('blgEmerg', 1);
    wait((s) => !s.f.bilge_flood, 600, 2); sim.run(30); sim.valve('blgEmerg', 0);
  },
  erfire({ sim, at, report }) {
    at(135); report('fire_er'); sim.motor('firep', 'start'); sim.set('wm.rel.pur', 1, 'Local water mist released: fuel separators');
    for (const m of ['hpur1', 'hpur2', 'ftp']) sim.motor(m, 'stop');
    at(310); sim.telegraph(4);
  },
  arrival({ sim, at, wait }) {
    at(90); sim.set('el.pms.minGens', 2, 'PMS minimum generators'); sim.motor('sgp2', 'start');
    for (const [t, i] of [[360, 8], [720, 7], [960, 6], [1200, 5], [1380, 4], [1470, 3], [1560, 4]]) { at(t + 6); sim.telegraph(i); }
    at(1700); sim.valve('meStartV', 0); sim.valve('meCtlAir', 0); sim.set('mec.tgEngaged', 1, 'Turning gear engaged');
    sim.set('stm.brn.auto', 1, 'Burner AUTO'); sim.set('stm.brn.sw', 1, 'Burner ON');
  },
  marpol({ sim, at, wait }) {
    at(20); for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 1); sim.motor('blgp', 'start');
    at(40); sim.motor('owsp', 'start'); sim.valve('owsOvb', 1);
    at(60); sim.incin('start');
    at(330); sim.motor('sewb', 'reset'); sim.motor('sewb', 'start');
    wait((s) => s.wst.inc.tFur > 670, 1500, 2); sim.motor('incp', 'start');
    wait((s) => s.blg.wFwd < 0.25 && s.blg.wAftP < 0.25 && s.blg.wAftS < 0.25, 3000, 5); sim.motor('blgp', 'stop'); for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 0);
    wait((s) => s.blg.ovb >= 1.05, 3000, 5); sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0);
    wait((s) => s.wst.inc.burned >= 0.016, 3000, 5); sim.motor('incp', 'stop'); sim.run(30); sim.incin('stop');
    sim.run(130); for (const k of ['well', 'ows', 'inc']) orbEnter(sim, k);
  },
  bunker({ sim, wait }) {
    sim.run(30); sim.bunker('connect'); for (const v of ['bkMan', 'bkP', 'bkS']) sim.valve(v, 1);
    sim.bunker('rate', 50); wait((s) => s.bk.recv > 5.5, 2000, 2); sim.bunker('rate', 200);
    wait((s) => s.fo.bunkS.vol >= 364, 9000, 2); sim.valve('bkS', 0);
    wait((s) => s.bk.recv >= 286, 9000, 2); sim.bunker('rate', 50);
    wait((s) => s.bk.recv >= 298.8, 9000, 1); sim.bunker('rate', 0);
    wait((s) => s.bk.rate < 0.5, 600, 1); sim.valve('bkP', 0); sim.valve('bkMan', 0); sim.bunker('disconnect');
    sim.run(130); orbEnter(sim, 'bunk', { txt: 'HFO bunker tanks port and starboard' });
  },
  ballast({ sim, wait }) {
    const tot = (s) => Object.values(s.bal.t).reduce((a, b) => a + b, 0);
    sim.run(30); sim.motor('bwts', 'start'); wait((s) => s.bal.ready, 300, 2);
    for (const v of ['balSea', 'balDis', 'bal_w1p', 'bal_w1s', 'bal_w2p', 'bal_w2s']) sim.valve(v, 1);
    sim.motor('bap1', 'start'); wait((s) => s.el.gen.filter((g) => g.cb).length >= 2 || s.el.bus.p < 0.6 * s.el.bus.cap, 600, 2); sim.run(30); sim.motor('bap2', 'start');
    wait((s) => tot(s) >= 2530, 30000, 5);
    sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); for (const v of ['balSea', 'balDis', 'bal_w1p', 'bal_w1s', 'bal_w2p', 'bal_w2s']) sim.valve(v, 0); sim.motor('bwts', 'stop');
  },
  sgops({ sim, at, wait }) {
    sim.run(30); sim.sgen('on'); sim.sgen('close'); wait((s) => s.el.sg.cb && s.el.sg.p > 250, 300);
    for (let i = 0; i < 3; i++) if (sim.s.el.gen[i].cb) sim.gen(i, 'stop');
    sim.motor('tgvp', 'start'); sim.motor('tglo', 'start'); sim.valve('tgStm', 1);
    wait((s) => s.el.tg.tCas > 112 && s.el.tg.vac < 0.2, 1500, 2); sim.tgen('start');
    wait((s) => s.el.tg.phase === 'run', 300); sim.valve('tgDrain', 0); sim.tgen('close');
    at(1510); const i = sim.s.el.gen.findIndex((g) => g.phase === 'stop'); sim.gen(i, 'start'); sim.gen(i, 'sync');
    at(1805); sim.telegraph(7);
  },
  eca({ sim, at, report }) {
    at(30); sim.motor('scrp2', 'start'); sim.set('egc.scrOn', 1, 'SCR reactor engaged'); sim.motor('urp', 'start'); sim.set('egc.doseAuto', 1, 'Urea dosing AUTO');
    at(2640); sim.set('egc.mode', 'closed', 'Scrubber mode'); sim.valve('scrRec', 1); sim.valve('scrSea', 0); sim.valve('scrOvb', 0); sim.motor('naohp', 'start');
    at(2700); report('scr_alk');
  },
  cargo({ sim, at, wait, report }) {
    at(30); sim.set('el.pms.minGens', 2, 'PMS minimum generators'); wait((s) => s.el.gen.filter((g) => g.cb).length >= 2, 240, 2);
    for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15);
    sim.set('igg.cmd', 'start', 'Inert gas generator START'); wait((s) => s.igg.state === 'run' && s.igg.o2 <= 5, 200, 2);
    sim.set('igg.capSet', 0.9, 'Inert gas generator capacity'); sim.valve('igDeck', 1);
    sim.motor('chp1', 'start'); sim.run(20); sim.motor('chp2', 'start');
    at(2460); sim.set('igg.trim', -1, 'Inert gas air / fuel ratio trim');
    at(2600); report('igg_ratio');
  },
  eltest({ sim, at, wait, report }) {
    // 450 V earth fault: change over the LT cooling pumps, isolate, prove with the insulation tester
    at(130); sim.ack();
    sim.motor('ltp2', 'start'); sim.run(8); sim.motor('ltp1', 'stop'); wait((s) => s.ins.r450 >= 1, 30);
    sim.set('m.ltp1.iso', 1, 'No.1 LT FW Cooling Pump isolated and locked off');
    sim.set('ins.mg.sel', 'ltp1', null); sim.set('ins.mg.cmd', 'test', 'Insulation test'); sim.run(65); report('ef_ltp1');
    // protection relays of the stand-by sets
    for (const i of [1, 2]) {
      sim.set(`el.gen.${i}.test`, 1, `DG${i + 1} breaker to TEST position`); sim.set('el.rt.gen', i, null);
      for (const [fn, val] of [['rp', 10], ['oc', 150]]) { sim.set('el.rt.fn', fn, null); sim.set('el.rt.val', val, null); sim.set('el.rt.cmd', 'start', 'Relay test'); sim.run(1); wait((s) => !s.el.rt.on, 320); }
      sim.set(`el.gen.${i}.test`, 0, `DG${i + 1} breaker to SERVICE position`);
    }
    report('rp_fail2'); sim.set('el.gen.1.prio', 3, null); sim.set('el.gen.2.prio', 2, 'DG3 start priority');
    // DG3 stator insulation
    sim.set('el.gen.2.iso', 1, 'DG3 isolated and locked off'); sim.set('el.gen.2.avrOut', 1, 'DG3 AVR disconnected');
    sim.set('ins.mg.sel', 'dg3', null); sim.set('ins.mg.cmd', 'test', 'Insulation test'); sim.run(65);
    sim.set('el.gen.2.avrOut', 0, 'DG3 AVR connected'); sim.set('el.gen.2.iso', 0, 'DG3 isolation removed');
    // 24 V DC supply on the battery
    sim.set('el.chg', 0, '24 V DC battery charger OFF'); sim.run(130); sim.set('el.chg', 1, '24 V DC battery charger ON');
    // 220 V earth fault: least important panels first
    at(1540); sim.ack();
    for (const k of ['lp3']) { sim.set('el.fb.' + k, 0, 'Lighting panel OFF'); sim.run(5); }
    wait((s) => s.ins.r220 >= 1, 20); report('ef_lp3');
  },
  localctl({ sim, at, T, report }) {
    const fuel = (x) => sim.set('mec.localIdx', x, 'Local fuel lever');
    const dir = (d) => sim.set('mec.localDir', d, `Local reversing lever ${d > 0 ? 'AHEAD' : 'ASTERN'}`);
    // no governor at the local stand: the engineer trims the fuel lever every few seconds
    const hold = (rpm, end) => { while (T() < end) { const e = rpm - Math.abs(sim.s.me.rpm); if (Math.abs(e) > 1.5) fuel(Math.max(0, Math.min(60, sim.s.mec.localIdx + Math.sign(e) * (Math.abs(e) > 6 ? 2 : 1)))); sim.run(5); } };
    const start = (d, idx) => { dir(d); sim.set('mec.localStart', 4, 'Local start air'); sim.run(2.5); fuel(28); sim.run(6); fuel(idx); };
    at(36); sim.telegraph(5); at(156); sim.telegraph(6);
    at(306); sim.telegraph(5);                                  // answered, but the lever is dead
    at(330); fuel(Math.round(sim.s.me.idx)); dir(1); sim.set('mec.loc', 'local', 'ME control location'); report('me_rc_fail');
    at(345); fuel(11); hold(35, 510);
    at(514); sim.telegraph(4); fuel(0);
    at(636); sim.telegraph(3); start(-1, 17); hold(35, 810);
    at(814); sim.telegraph(4); fuel(0);
    at(906); sim.telegraph(6); start(1, 22); hold(49, 1110);
    at(1114); sim.telegraph(7); fuel(34); hold(65, 1380);
    sim.set('mec.loc', 'ecr', 'ME control location');           // the lever of the control room stands at HALF AHEAD already
    at(1536); sim.telegraph(8);
  },
  repair({ sim, at, wait, report }) {
    const job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(1); };
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    at(240); report('inj4');
    wait((s) => s.mec.bridgeOrder === 6, 60); sim.telegraph(6);
    wait((s) => s.mec.bridgeOrder === 4, 300); sim.telegraph(4);
    // the planned job is prepared while the shaft runs down
    sim.motor('lopur', 'stop'); sim.run(5); sim.set('m.lopur.iso', 1, 'LO Purifier: isolated and locked off'); sim.valve('loPurFeed', 0); job('bowl_lopur');
    wait((s) => Math.abs(s.me.rpm) < 0.5, 1500, 5);
    sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.valve('meStartV', 0);
    sim.motor('fcp1', 'stop'); sim.motor('fcp2', 'stop'); sim.run(3); job('inj4');
    wait(done('inj4'), 1500, 5);
    sim.motor('fcp1', 'start'); sim.motor('fcp2', 'stby'); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.valve('meStartV', 1);
    wait((s) => s.mec.bridgeOrder === 8, 300); sim.telegraph(8);
    wait(done('bowl_lopur'), 1500, 5); sim.set('m.lopur.iso', 0, 'LO Purifier: lock removed'); sim.valve('loPurFeed', 1); sim.motor('lopur', 'start');
    wait((s) => s.mec.bridgeOrder === 9, 600); sim.telegraph(9);
  },
  boilerwater({ sim, at, wait, report }) {
    const test = (id) => { sim.set('chem.req', 'test:' + id, 'Sample for the laboratory'); sim.run(185); };
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    const last = () => sim.s.chem.res.filter((r) => r.id === 'blr').at(-1).v;
    at(240); test('hw'); report('cond_leak'); test('blr');
    // consumers for the surplus steam, so that the dump valve shuts
    sim.set('fo.spBunk', 60, 'Bunker tanks temperature set-point'); sim.set('fo.spSett', 85, 'Settling tank temperature set-point');
    wait((s) => !(s.stm.dump > 0), 900, 5);
    sim.set('mt.req', 'start:condleak', 'Permit to work signed'); sim.run(5);
    // with the condenser shut for the work no more salt comes in: contaminated condensate out, fresh water in, boiler blown down
    sim.valve('blrBlow', 1);
    const flush = () => { sim.valve('hwDrain', 1); wait((s) => s.stm.hw.level < 0.25, 900, 5); sim.valve('hwDrain', 0); wait((s) => s.stm.hw.level >= 0.48, 900, 5); };
    for (let i = 0; i < 4 && sim.s.chem.hw.cl > 30; i++) flush();
    wait(done('condleak'), 2400, 5);
    sim.set('fo.spBunk', 45, 'Bunker tanks temperature set-point'); sim.set('fo.spSett', 72, 'Settling tank temperature set-point');
    wait((s) => s.chem.hw.cl < 50, 1200, 10);
    // blow down until the chlorides are in range, then restore the reserves
    for (let i = 0; i < 6; i++) { test('blr'); if (last().cl <= 170) break; sim.run(420); }
    sim.valve('blrBlow', 0);
    const v = last(); sim.set('chem.req', `dose:alk:${Math.max(0, Math.ceil((190 - v.alk) / 5))}`, 'Chemical dosing'); sim.run(2);
    sim.set('chem.req', `dose:po4:${Math.max(0, Math.ceil((36 - v.po4) / 2.5))}`, 'Chemical dosing');
    sim.run(600); test('blr');
  },
  catfines({ sim, at, report }) {
    const test = (id) => { sim.set('chem.req', 'test:' + id, 'Sample for the laboratory'); sim.run(185); };
    at(60); test('serv'); report('fo_catfines');
    // clean fuel to the engine first: gradual change-over to diesel oil
    sim.set('fo.sel', 0.05, 'FO change-over valve'); let k = 1, tk = sim.s.t;
    const co = (sec) => { for (let i = 0; i < sec; i++) { sim.run(1); if (k < 20 && sim.s.t - tk >= 150) { k++; tk = sim.s.t; sim.set('fo.sel', k / 20, 'FO change-over valve'); } } };
    // while it runs: both purifiers in parallel at half throughput, then the samples
    sim.set('fo.purSet', 1.1, 'HFO purifier throughput setting [m3/h]');
    sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); co(180);
    sim.set('chem.req', 'test:sett', 'Sample for the laboratory'); co(185);
    sim.set('chem.req', 'test:pur', 'Sample for the laboratory'); co(185);
    co(3000);
  },
  tropics({ sim, at, wait, report }) {
    // the level in the mist catcher rises: clear the drain before the water is carried over
    at(120); wait((s) => s.me.wmc > 0.25, 900, 5);
    sim.set('mt.req', 'start:wmcdrain', 'Permit to work signed'); sim.run(1); report('wmc_drain');
    // more speed as ordered; the bypass valve does not follow: back below 80 % load, report
    at(1510); sim.set('mec.fine', 6, 'Speed fine setting');
    wait((s) => s.al.st['ME-EGB'].a, 600, 2); sim.run(45);
    sim.set('mec.fine', 1, 'Speed fine setting'); report('egb_shut');
  },
  cyloil({ sim, at, wait, report }) {
    const test = () => { sim.set('chem.req', 'test:drain', 'Sample for the laboratory'); sim.run(185); };
    at(60); test();
    // high-BN oil to the lubricators: open before shutting; sulphur of the fuel in use
    sim.valve('cylOut1', 1, 'Cylinder oil service tank 1 outlet'); sim.run(5); sim.valve('cylOut2', 0, 'Cylinder oil service tank 2 outlet');
    sim.set('lo.sSet', 2.7, 'Fuel sulphur content (from the bunker delivery note)'); sim.run(60);
    // flow meter against the order: the lubricators deliver about two thirds
    const s = sim.s, ord = (s.lo.cylOrd * s.me.power) / 1e6;
    if (s.lo.cylFlow * 3600 < 0.9 * ord) { report('cyl_lub_low'); sim.set('lo.ri', Math.min(200, Math.ceil((100 * ord) / (s.lo.cylFlow * 3600) / 5) * 5), 'Cylinder lubrication running-in setting'); }
    wait((x) => x.lo.drBn > 22 && x.lo.drFe < 160, 3000, 30); test();
  },
  dglocal({ sim, at, wait, report }) {
    at(30); sim.set('el.gen.1.pl', 1, 'DG2 pre-lubricating pump AUTO'); sim.set('el.gen.1.airV', 1, 'DG2 starting air valve at the engine open');
    wait((s) => s.el.gen[1].pLo > 0.4, 60, 1); sim.gen(1, 'lstart'); wait((s) => s.el.gen[1].phase === 'run' && s.el.gen[1].v > 0.95, 60, 1); sim.run(120);
    sim.set('el.gen.1.loc', 0, 'DG2 control position REMOTE'); sim.set('el.gen.1.mode', 'auto', 'DG2 PMS mode'); sim.gen(1, 'sync'); wait((s) => s.el.gen[1].cb, 120, 1);
    wait((s) => s.al.st['DG1-EXH-DEV'] && s.al.st['DG1-EXH-DEV'].a, 900, 2); sim.run(40); report('dg_inj1');
    if (!sim.s.el.gen[1].cb) { sim.gen(1, 'start'); sim.gen(1, 'sync'); wait((s) => s.el.gen[1].cb, 180, 1); }
    sim.gen(0, 'stop'); wait((s) => s.el.gen[0].phase === 'stop', 900, 2);
    sim.set('el.gen.0.iso', 1, 'DG1 isolated and locked off'); sim.set('mt.req', 'start:dginj1', 'Permit to work signed');
    wait((s) => s.mt.hist.some((r) => r.id === 'dginj1' && r.res === 'done'), 9000, 5);
    sim.set('el.gen.0.iso', 0, 'DG1 isolation removed'); sim.run(30);
  },
  hvac({ sim, at, wait, report }) {
    at(60); sim.set('ac.fresh', 0.2, 'Fresh air damper');
    wait((s) => s.m.accp.on && s.ac.gas < 0.85, 3000, 5); sim.run(120); report('ac_leak');
    sim.set('ac.sw', 0, 'Air conditioning plant OFF'); sim.run(10); sim.set('mt.req', 'start:acleak', 'Permit to work signed');
    wait((s) => s.mt.hist.some((r) => r.id === 'acleak' && r.res === 'done'), 12000, 5);
    sim.set('ac.sw', 1, 'Air conditioning plant ON'); wait((s) => s.m.accp.on && s.ac.tRoom < 27.3, 9000, 10); sim.run(30);
  },
  domestic({ sim, at, T, report }) {
    const done = (id) => sim.s.mt.hist.some((r) => r.id === id && r.res === 'done');
    at(240); report('dw_air'); sim.set('mt.req', 'start:dwair', 'Permit to work signed');
    let air = 0, stm = 0;
    while (T() < 6900 && !(air === 2 && stm === 3)) {
      sim.run(5); const s = sim.s;
      if (air === 0 && done('dwair')) { sim.valve('dwAir', 1, 'Hydrophore air charging valve'); air = 1; }
      if (air === 1 && levelAtCutOut(s.dw.pV) <= 0.71) { sim.valve('dwAir', 0, 'Hydrophore air charging valve'); air = 2; }
      if (stm === 0 && s.dw.tCal > 68 && s.dw.vStm > 0.9) { report('dw_stm'); sim.valve('dwStm', 0, 'Steam to the calorifier'); stm = 1; }
      if (stm === 1 && air !== 0) { sim.set('mt.req', 'start:dwstm', 'Permit to work signed'); stm = 2; }
      if (stm === 2 && done('dwstm')) { sim.valve('dwStm', 1, 'Steam to the calorifier'); stm = 3; }
    }
    sim.run(900);
  },
  separator({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), permit = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); wait(done(id), 3000, 5); };
    // the stand-by purifier first: disc for the new fuel, then into service
    at(120); sim.set('fo.pur.1.discSel', 4, 'No.2 HFO purifier: gravity disc selected'); sim.set('m.hpur2.iso', 1, 'Isolator locked off'); permit('disc_hpur2');
    sim.set('m.hpur2.iso', 0, 'Isolator closed'); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); wait((s) => s.fo.pur[1].ok === 1, 900, 2); sim.run(120);
    // No.1 out: disc and heater
    sim.valve('hpur1Feed', 0); sim.motor('hpur1', 'stop'); sim.set('m.hpur1.iso', 1, 'Isolator locked off'); wait((s) => s.fo.pur[0].n < 0.02, 1500, 5);
    sim.set('fo.pur.0.discSel', 4, 'No.1 HFO purifier: gravity disc selected'); permit('disc_hpur1'); report('pur_heat1'); permit('heat_hpur1');
    sim.set('m.hpur1.iso', 0, 'Isolator closed'); sim.motor('hpur1', 'start'); sim.valve('hpur1Feed', 1); wait((s) => s.fo.pur[0].ok === 1 && s.fo.pur[0].tFeed >= 95, 1200, 2); sim.run(300);
    // back to one purifier, the other one stand-by
    sim.valve('hpur2Feed', 0); sim.motor('hpur2', 'stop'); sim.run(120);
  },
  compressor({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), permit = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); wait(done(id), 3000, 5); };
    const out = (k) => { sim.set('air.auto' + k, 0, `No.${k} air compressor AUTO`); sim.motor('mac' + k, 'stop'); sim.set(`m.mac${k}.iso`, 1, 'Isolator locked off'); };
    const prove = (k) => { sim.set(`m.mac${k}.iso`, 0, 'Isolator closed'); sim.motor('mac' + k, 'start'); wait((s) => s.air.c[k - 1].tOn > 130, 300, 2); sim.run(10); sim.set('air.auto' + k, 1, `No.${k} air compressor AUTO`); };
    // No.1: little pressure between the stages, air blowing from the intercooler drain
    at(180); report('mac1_drain'); sim.set('air.lead', 2, 'Lead compressor'); out(1); sim.set('mt.req', 'start:drain_mac1', 'Permit to work signed');
    // No.2 now charges: its air temperature alarm comes, stop it before the trip
    wait((s) => !!(s.al.st['AIR-C2-T'] && s.al.st['AIR-C2-T'].a) || done('drain_mac1')(s), 2400, 2);
    report('mac2_ic'); out(2);
    wait(done('drain_mac1'), 3000, 5); prove(1); sim.set('air.lead', 1, 'Lead compressor');
    permit('cool_mac2'); prove(2);
    // the receivers
    for (const k of [1, 2]) { sim.valve(`airRec${k}Drn`, 1); wait((s) => s.air.drn[k - 1] === 2, 300, 1); sim.valve(`airRec${k}Drn`, 0); }
    wait((s) => s.air.p1 > 25.5 && s.air.p2 > 25.5, 3600, 5);
  },
  evaporator({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), permit = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); };
    // shell pressure well above the vapour pressure: air; feed far below its setting: strainer
    at(240); report('fwg_air_leak'); report('fwg_feed');
    // stop: heat first, the shell cooled by feed and ejector, then the rest
    sim.valve('fwgJw', 0, 'FWG jacket water inlet'); sim.valve('fwgToTank', 0, 'Distillate to the fresh water tank'); sim.run(180);
    sim.motor('fwdp', 'stop'); sim.valve('fwgFeed', 0, 'FWG feed water valve'); sim.motor('fwej', 'stop'); sim.valve('fwgVac', 1, 'FWG vacuum breaker');
    permit('fwgfeed'); permit('fwgair'); wait(done('fwgfeed'), 3000, 5); permit('fwgclean'); wait(done('fwgair'), 3000, 5); wait(done('fwgclean'), 4000, 5);
    // start again: vacuum before heat
    sim.set('fwg.chem', 20, 'FWG dosing tank refilled'); sim.motor('fwej', 'start'); sim.valve('fwgVac', 0, 'FWG vacuum breaker'); wait((s) => s.fwg.pShell < 0.11, 900, 5);
    sim.valve('fwgFeed', 1, 'FWG feed water valve'); sim.set('fwg.dose', 1, 'FWG scale inhibitor dosing');
    sim.valve('fwgJw', 0.25, 'FWG jacket water inlet'); wait((s) => s.fwg.prod > 2, 300, 5); sim.motor('fwdp', 'start');   // the pump as soon as distillate shows: a flooded condenser condenses nothing
    for (const x of [0.5, 0.75, 1]) { sim.run(120); sim.valve('fwgJw', x, 'FWG jacket water inlet'); }
    wait((s) => s.fwg.prod > 20 && s.fwg.sal < 5 && !s.fwg.dumping, 1200, 5); sim.valve('fwgToTank', 1, 'Distillate to the fresh water tank'); sim.run(700);
  },
  steerleak({ sim, at, wait, report }) {
    // the level alarm: divide the gear and run both pumps, each on its own tank
    wait((s) => !!(s.al.st['SG-OIL'] && s.al.st['SG-OIL'].a), 1500, 2); sim.run(20);
    sim.set('sg.iso', 1, 'Steering gear isolating valves to DIVIDED'); sim.motor('sgp2', 'start');
    const a = { t1: sim.s.sg.t1, t2: sim.s.sg.t2 }; sim.run(150);
    // tank 2 goes on falling, tank 1 holds: system No.2. Stop its pump, keep its oil.
    if (sim.s.sg.t2 < a.t2 - 0.01 && Math.abs(sim.s.sg.t1 - a.t1) < 0.005) { sim.motor('sgp2', 'stop'); report('sg_leak2'); }
    sim.run(10); sim.telegraph(sim.s.mec.bridgeOrder);                    // the bridge reduces speed: answer the telegraph
    sim.set('sg.fill', 1, 'Steering gear oil to tank 1'); wait((s) => !s.sg.fill, 600, 2);
  },
  hculeak({ sim, at, wait, report }) {
    // leakage alarm: the lamp on the page shows the unit; report, answer the telegraph, wait for the load to come off, shut the unit
    wait((s) => !!(s.al.st['ME-HPS-LEAK'] && s.al.st['ME-HPS-LEAK'].a), 600, 2); sim.run(30);
    report('hps_leak'); sim.run(10); sim.telegraph(sim.s.mec.bridgeOrder);
    wait((s) => Math.abs(s.me.rpm) < 68, 900, 2);
    sim.set('hps.hcu.3', 0, 'HCU No.4 hydraulic oil inlet valve SHUT');
    wait((s) => Math.abs(s.me.rpm - 65) < 3, 600, 2);
  },
  sternseal({ sim, at, wait, report }) {
    // the level of the HIGH tank falls: oil to the sea. Report, shut HIGH, open LOW, sample, drain after a while
    at(480); report('st_seal');
    sim.valve('stHigh', 0, 'Stern tube: valve of the HIGH gravity tank'); sim.run(5); sim.valve('stLow', 1, 'Stern tube: valve of the LOW gravity tank'); sim.run(120);
    sim.set('sft.req', 'sample', 'Stern tube: oil sample drawn'); sim.run(5);
    at(1800); sim.set('sft.req', 'drain', 'Stern tube: water drained'); sim.run(5);
    at(3000); sim.set('sft.req', 'drain', 'Stern tube: water drained'); sim.run(5); sim.set('sft.req', 'sample', 'Stern tube: oil sample drawn');
  },
  tcsurge({ sim, at, wait, report }) {
    // the working point lies below its speed line: deposits. When the surging starts: 10 rev/min off with the fine setting, wash at 58 % load, back to full.
    at(440); wait((s) => !!s.me.surge, 120);
    for (let k = 0; k < 10 && sim.s.me.surge; k += 2) { sim.set('mec.fine', -(k + 2) - 4, 'Speed fine setting'); sim.run(25); }
    report('tc_comp_foul'); sim.run(60);
    sim.set('mt.req', 'start:tcwc', 'Permit to work signed'); wait((s) => s.f.tc_comp_foul < 0.35 || !s.f.tc_comp_foul, 1200);
    sim.run(30); sim.set('mec.fine', 0, 'Speed fine setting');
  },
  firemain({ sim, at, wait, report }) {
    // main fire pump at the alarm. After the burst it delivers far more than the hoses take and the bilge well fills:
    // isolating valve shut, emergency fire pump on the deck main, main pump stopped, engine room pumped out.
    at(45); sim.motor('firep', 'start');
    at(250); wait((s) => s.fm.qFp > s.fm.qHose + s.fm.qRel + 20, 120);
    sim.valve('fmIsoEr', 0, 'Fire main: isolating valve between engine room and deck'); sim.motor('efp', 'start'); sim.run(8); sim.motor('firep', 'stop'); report('fm_leak');
    sim.valve('blgAftS', 1); sim.motor('blgp', 'start'); sim.valve('blgEmerg', 1);
    wait((s) => s.blg.flood < 0.01 && s.blg.wAftS < 0.4, 1200, 5); sim.valve('blgEmerg', 0);
    wait((s) => s.blg.wAftS < 0.25, 1800, 5); sim.motor('blgp', 'stop'); sim.valve('blgAftS', 0);
  },
  seachest({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    // muddy water: over to the high chest, high suction first. The low strainer is cleaned while it is out of use.
    at(110); sim.valve('swHigh', 1, 'High sea suction'); sim.run(5); sim.valve('swLow', 0, 'Low sea suction');
    sim.run(20); sim.set('mt.req', 'start:strlow', 'Permit to work signed');
    // No.1 cooler: little sea water at the common pressure drop, warm outlet. Shells in the inlet: back-flush.
    at(300); wait((s) => s.sw.c[0].q < 0.6 * s.sw.c[1].q, 120); report('cc1_plug');
    sim.set('sw.bf.0', 1, 'No.1 central cooler: back-flushing'); wait((s) => !s.f.cc1_plug, 300); sim.run(20); sim.set('sw.bf.0', 0, 'No.1 central cooler: back-flushing');
    wait(done('strlow'), 3600, 5);
    // deep water and a rising sea: the high chest has less than a metre of water above it. Back to the low one.
    at(1000); sim.valve('swLow', 1, 'Low sea suction'); sim.run(5); sim.valve('swHigh', 0, 'High sea suction');
  },
  fopress({ sim, at, wait, report }) {
    wait((s) => s.al.st['FO-SUP-PL'] && s.al.st['FO-SUP-PL'].a, 600, 2); sim.run(60);
    sim.valve('foFmByp', 1, 'By-pass of the FO flow meter'); wait((s) => s.fo.pSup > 3.3, 120, 1); report('fo_fm'); sim.run(30);
    for (const [a, b] of [['fsp1', 'fsp2'], ['fcp1', 'fcp2']]) if (sim.s.m[a].on && sim.s.m[b].on) { sim.motor(b, 'stop'); sim.run(3); sim.motor(b, 'stby'); }
    sim.set('mt.req', 'start:fofm', 'Permit to work signed'); wait((s) => !s.f.fo_fm, 1500, 5); sim.run(20);
    sim.valve('foFmByp', 0, 'By-pass of the FO flow meter'); sim.run(120);
  },
  erco2({ sim, at, wait, report }) {
    at(75); sim.fire('evac'); report('fire_er');
    at(110); sim.telegraph(4);
    at(170); sim.set('fire.qcv', 1, 'Quick-closing valves tripped'); sim.motor('erf1', 'stop'); sim.motor('erf2', 'stop'); sim.fire('damp'); sim.fire('flap');
    at(185); sim.fire('dhand'); report('fire_damper');
    wait((s) => !!s.fire.muster && !!s.fire.dHand && Math.abs(s.me.rpm) < 5, 600, 2);
    sim.fire('cabinet'); sim.fire('pv1'); sim.fire('pv2'); wait((s) => !!s.fire.used, 120, 1);
    sim.motor('efp', 'start'); sim.run(20); sim.fire('bc');
  },
  erhot({ sim, at, wait, report }) {
    at(60); report('erv_filt1'); report('erv_spd');
    at(120); sim.motor('erf2', 'stop'); sim.run(5); sim.set('m.erf2.iso', 1, 'No.2 ER Supply Fan isolated and locked off');
    sim.set('mt.req', 'start:ervspd', 'Permit to work signed'); wait((s) => s.mt.hist.some((r) => r.id === 'ervspd' && r.res === 'done'), 3000, 5);
    sim.set('m.erf2.iso', 0, 'No.2 ER Supply Fan isolation removed'); sim.motor('erf2', 'start'); sim.run(60);
    if (sim.s.erv.spd[1] !== 1) { if (sim.s.erv.auto) sim.vent('auto'); sim.vent('spd2'); }
    sim.motor('erf1', 'stop'); sim.run(5); sim.set('m.erf1.iso', 1, 'No.1 ER Supply Fan isolated and locked off');
    sim.set('mt.req', 'start:ervfilt1', 'Permit to work signed'); wait((s) => s.mt.hist.some((r) => r.id === 'ervfilt1' && r.res === 'done'), 3000, 5);
    sim.set('m.erf1.iso', 0, 'No.1 ER Supply Fan isolation removed'); sim.motor('erf1', 'start'); sim.run(30);
    if (sim.s.erv.spd[0] !== 1 || sim.s.erv.spd[1] !== 1) { sim.vent('auto'); if (sim.s.erv.spd[0] !== 1) sim.vent('spd1'); if (sim.s.erv.spd[1] !== 1) sim.vent('spd2'); }
  },
  blgwell({ sim, at, wait, report }) {
    at(60); sim.valve('blgFwd', 0, 'Bilge well fwd suction'); sim.valve('blgAftS', 1, 'Bilge well aft (S) suction'); sim.motor('blgp', 'start');
    at(180); report('blg_str3'); report('blg_float'); report('blg_gland');
    sim.motor('swp2', 'start'); sim.run(20); sim.motor('swp1', 'stop'); sim.run(5); sim.set('m.swp1.iso', 1, 'No.1 Main SW Cooling Pump isolated and locked off');
    const done = (j) => (s) => s.mt.hist.some((r) => r.id === j && r.res === 'done');
    sim.set('mt.req', 'start:blggland', 'Permit to work signed'); wait(done('blggland'), 3000, 5);
    sim.set('mt.req', 'start:blgfloat', 'Permit to work signed'); wait(done('blgfloat'), 3000, 5);
    wait((s) => s.blg.wAftS < 0.4, 3600, 10);
    sim.motor('blgp', 'stop'); sim.run(5); sim.set('m.blgp.iso', 1, 'Bilge Pump isolated and locked off');
    sim.set('mt.req', 'start:blgstr3', 'Permit to work signed');
    wait(done('blgstr3'), 3000, 5);
    sim.set('m.blgp.iso', 0, 'Bilge Pump isolation removed'); sim.motor('blgp', 'start'); sim.run(600); sim.motor('blgp', 'stop'); sim.valve('blgAftS', 0, 'Bilge well aft (S) suction');
    sim.set('m.swp1.iso', 0, 'No.1 Main SW Cooling Pump isolation removed');
  },
  hcstart({ sim, at, wait, report }) {
    const s = sim.s, done = (j) => (x) => x.mt.hist.some((r) => r.id === j && r.res === 'done');
    at(30); const i = s.el.gen.findIndex((g) => !g.cb && g.phase === 'stop');
    sim.gen(i, 'start'); wait((x) => x.el.gen[i].phase === 'run' && x.el.gen[i].v > 0.95, 60); sim.set(`el.gen.${i}.mode`, 'auto', `DG${i + 1} PMS mode`); sim.gen(i, 'sync'); wait((x) => x.el.gen[i].cb, 120);
    at(130); sim.motor('chp2', 'start'); sim.run(15); sim.motor('chp1', 'start'); sim.run(10);   // No.1 starts direct: six times its current
    report('ms_yd1'); report('pms_hc');
    sim.motor('chp1', 'stop'); sim.run(5); sim.set('m.chp1.iso', 1, 'No.1 Cargo Hydraulic Power Pack isolated and locked off');
    sim.set('mt.req', 'start:msyd1', 'Permit to work signed'); wait(done('msyd1'), 3000, 5);
    sim.set('mt.req', 'start:pmshc', 'Permit to work signed'); wait(done('pmshc'), 3000, 5);
    sim.set('m.chp1.iso', 0, 'No.1 Cargo Hydraulic Power Pack isolation removed'); sim.motor('chp1', 'start'); wait((x) => x.m.chp1.on && !x.m.chp1.ru, 120);
  },
  wmdg({ sim, at, wait, report }) {
    at(150); report('wm_sv1');                                                       // released automatically, the valve stays shut
    sim.set('wm.hand.dg1', 1, 'Local water mist section valve opened by hand at the valve: Generator engine 1');
    sim.gen(1, 'start'); wait((x) => x.el.gen[1].phase === 'run' && x.el.gen[1].v > 0.95, 60); sim.gen(1, 'sync'); wait((x) => x.el.gen[1].cb, 120);
    sim.gen(0, 'stop'); wait((x) => !x.el.gen[0].cb, 120); sim.set('el.gen.0.mode', 'man', 'DG1 PMS mode');
    wait((x) => x.fire.out === 1, 600, 2); wait((x) => x.fire.tSeat < 100, 900, 5);
    sim.set('wm.rel.dg1', 0, 'Local water mist stopped: Generator engine 1'); sim.set('wm.hand.dg1', 0, 'Local water mist section valve shut at the valve: Generator engine 1');
    sim.run(10); sim.motor('wmp', 'stop');
  },
  deballast({ sim, at, wait, report }) {
    sim.run(30); sim.motor('bwts', 'start'); wait((x) => x.bal.ready, 300, 2);
    for (const v of ['balSuc', 'balOvb', 'bal_w1p', 'bal_w1s']) sim.valve(v, 1);
    sim.motor('bap1', 'start'); sim.run(30); sim.motor('bap2', 'start');
    sim.valve('bal_w2p', 1); wait((x) => x.bal.t.w2p < 275, 1800, 2); sim.valve('bal_w2p', 0);           // she lists to port, and more with the free surfaces of half-empty tanks: water of No.2 port goes as well
    at(2470); report('bwts_lamp');                                                   // carries on at the flow the dose allows
    wait((x) => x.bal.bound, 4 * 3600, 5);
    sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); sim.motor('bwts', 'stop'); sim.run(40);                   // no flow: the lamps off, or the reactor heats up
    sim.motor('firep', 'start'); sim.run(20); sim.valve('balSuc', 0); sim.valve('balEdr', 1); sim.valve('balEsu', 1);
    wait((x) => x.bal.t.w1p < 12 && x.bal.t.w1s < 12, 3 * 3600, 10);
    for (const v of ['balEdr', 'balEsu', 'balOvb', 'bal_w1p', 'bal_w1s']) sim.valve(v, 0); sim.motor('firep', 'stop');
    sim.run(5); sim.set('bal.flush', 300, 'UV reactor flush'); sim.run(310);
  },
  chydis({ sim, at, wait, report }) {
    at(30); sim.set('el.pms.minGens', 2, 'PMS minimum generators'); wait((s) => s.el.gen.filter((g) => g.cb).length >= 2, 240, 2);
    sim.valve('chCool', 1);
    for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15);
    sim.set('igg.cmd', 'start', 'Inert gas generator START'); wait((s) => s.igg.state === 'run' && s.igg.o2 <= 5, 200, 2);
    sim.set('igg.capSet', 0.9, 'Inert gas generator capacity'); sim.valve('igDeck', 1);
    sim.motor('chp1', 'start'); wait((s) => s.m.chp1.on, 150, 2); sim.motor('chp2', 'start'); wait((s) => s.m.chp2.on, 150, 2);
    at(2700); report('ch_leak');                                                        // the tank level falls with the packs running: a leak on deck
    sim.set('env.cargoRate', 0, 'Cargo discharge rate requested'); sim.log('BRIDGE Cargo control room: pumps stopped at the request of the engine room.', 'msg');
    sim.run(30); sim.motor('chp1', 'stop'); sim.motor('chp2', 'stop'); sim.run(10);
    sim.set('mt.req', 'start:chleak', 'Permit to work signed'); wait((s) => !s.f.ch_leak, 3000, 5);
    sim.motor('chp1', 'start'); wait((s) => s.m.chp1.on, 150, 2); sim.motor('chp2', 'start'); wait((s) => s.m.chp2.on, 150, 2);
    sim.set('env.cargoRate', 2800, 'Cargo discharge rate requested');
  },
  chheat({ sim, at, wait, report }) {
    at(60); sim.valve('stmCargo', 1); for (const id of ['1p', '1s', '2p', '2s', '3p', '3s']) sim.set(`chy.coil.${id}`, 1, `COT ${id.toUpperCase()} heating coil opened`);
    wait((s) => s.stm.oilCont > 10, 4000, 5); report('ch_coil2s'); sim.set('chy.coil.2s', 0, 'COT 2S heating coil shut');
  },
  anchoring({ sim, at, wait, report }) {
    at(70); sim.motor('dhp1', 'start'); sim.run(10); sim.motor('dhp2', 'start');
    at(2460); wait((s) => s.deck.wl.stall, 1800, 5); sim.run(20); report('dh_relief');
    sim.set('deck.wl.ord', 'hold', 'Windlass held while the relief valve is reset'); sim.run(5);
    sim.motor('dhp1', 'stop'); sim.motor('dhp2', 'stop'); sim.run(10); sim.set('mt.req', 'start:dhrelief', 'Permit to work signed'); wait((s) => !s.f.dh_relief, 1200, 5);
    sim.motor('dhp1', 'start'); sim.run(10); sim.motor('dhp2', 'start'); sim.run(20); sim.set('deck.wl.ord', 'heave', 'Windlass: heave up');
    wait((s) => s.deck.wl.home, 2400, 10); sim.motor('dhp1', 'stop'); sim.motor('dhp2', 'stop');
  },
  deckfire({ sim, at, wait, report }) {
    at(250); sim.set('foam.esd', 1, 'Cargo emergency shut-down activated'); sim.motor('firep', 'start');
    sim.valve('efpSuc', 1); sim.valve('efpDis', 1); sim.motor('efp', 'start');
    sim.run(20); sim.motor('foamp', 'start'); sim.valve('foamProp', 1);
    wait((s) => s.foam.inj, 120, 2); sim.set('fm.h.4', 1, 'A hose with an applicator at the midships hydrant');
    wait((s) => s.foam.fire.out === 1, 900, 5);
    wait((s) => s.foam.fire.hot === 0, 1200, 10); sim.valve('foamMonM', 0); sim.set('fm.h.4', 0, null); sim.run(5); sim.motor('foamp', 'stop'); sim.valve('foamProp', 0);
    sim.run(5); sim.set('foam.flush', 120, 'Deck foam line flushed with water');
  },
  dgready({ sim, at, wait, report }) {
    const s = sim.s, done = (j) => (x) => x.mt.hist.some((r) => r.id === j && r.res === 'done');
    at(90); sim.set('el.gen.1.mode', 'manual', 'DG2 to MANUAL: not ready as stand-by'); sim.set('el.gen.2.mode', 'auto', 'DG3 in AUTO as the stand-by set');
    report('dg_preheat2'); report('dg_pl2');
    sim.set('dga.g.1.ht.ph', 0, 'DG2 preheater OFF for the repair'); sim.run(2); sim.set('m.dgph2.iso', 1, 'DG2 preheater isolated'); sim.set('mt.req', 'start:dgph2', null); wait(done('dgph2'), 1800, 5);
    sim.set('m.dgph2.iso', 0, null); sim.set('dga.g.1.ht.ph', 1, 'DG2 preheater AUTO');
    sim.set('el.gen.1.pl', 0, 'DG2 pre-lubricating pump OFF for the repair'); sim.run(2); sim.set('m.dgpl2.iso', 1, null); sim.set('mt.req', 'start:dgpl2', null); wait(done('dgpl2'), 1800, 5);
    sim.set('m.dgpl2.iso', 0, null); sim.set('el.gen.1.pl', 1, 'DG2 pre-lubricating pump AUTO');
    wait((x) => x.al.st['DG1-LO-DP'] && x.al.st['DG1-LO-DP'].a, 2400, 5); sim.run(20); sim.set('dga.g.0.side', 1, 'DG1 duplex LO filter changed over'); report('dg_lofilt1');
    sim.set('mt.req', 'start:dglf1', null);
    wait((x) => x.al.st['DG1-HT-TH'] && x.al.st['DG1-HT-TH'].a, 2400, 5); report('dg_htstat1');
    sim.set('el.pms.minGens', 2, 'PMS minimum generators 2 for the change-over');   // the surplus-set stop must not take the second set away again
    sim.gen(2, 'start'); wait((x) => x.el.gen[2].phase === 'run', 60, 1); sim.gen(2, 'sync'); wait((x) => x.el.gen[2].cb, 180, 1); sim.run(90);
    sim.gen(0, 'stop'); wait((x) => x.el.gen[0].phase === 'stop', 600, 5); sim.set('el.pms.minGens', 1, 'PMS minimum generators back to 1');
  },
  dgfuel({ sim, at, wait, report }) {
    const s = sim.s, act = (tag) => (x) => !!(x.al.st[tag] && x.al.st[tag].a);
    const bring = (o) => { sim.set('el.pms.minGens', 2, 'PMS minimum generators 2 for the change-over'); sim.gen(o, 'start'); wait((x) => x.el.gen[o].phase === 'run', 60, 1); sim.gen(o, 'sync'); wait((x) => x.el.gen[o].cb, 180, 1); sim.run(30); };
    wait(act('DG1-FO-DP'), 2400, 5); sim.run(10); sim.set('dgf.g.0.side', 1, 'DG1 duplex fuel filter changed over'); report('dg_ffilt1'); sim.set('mt.req', 'start:dgff1', null);
    wait(act('DG1-TC-PL'), 2400, 5); report('dg_tcoil1'); bring(1);
    sim.set('el.gen.0.mode', 'manual', 'DG1 out of AUTO: defect'); sim.gen(0, 'stop'); wait((x) => x.el.gen[0].phase === 'stop', 600, 5); sim.set('el.gen.0.iso', 1, null); sim.set('mt.req', 'start:dgtco1', null); sim.set('el.pms.minGens', 1, 'PMS minimum generators back to 1');
    wait((x) => [1, 2, 3].some((k) => act(`DG${k}-BRG-TH`)(x)), 3000, 5);
    const i = [0, 1, 2].find((j) => act(`DG${j + 1}-BRG-TH`)(s));
    if (i !== undefined) {
      report('dg_mist' + (i + 1)); sim.set(`el.gen.${i}.mode`, 'manual', `DG${i + 1} out of AUTO: hot bearing`);      // the power management must not restart it
      const o = [0, 1, 2].find((j) => j !== i && s.el.gen[j].phase === 'stop' && !s.el.gen[j].iso); if (o !== undefined) bring(o);
      sim.gen(i, 'stop'); wait((x) => x.el.gen[i].phase === 'stop', 600, 5); sim.set('el.pms.minGens', 1, 'PMS minimum generators back to 1');
    }
  },
  balance({ sim, at, wait, report }) {
    const s = sim.s, act = (tag) => (x) => !!(x.al.st[tag] && x.al.st[tag].a), measure = () => { sim.set('mop.pmi.req', 1, 'ME cylinder pressure measurement requested'); wait((x) => x.mop.pmi.done && x.mop.pmi.at > x.t - 5, 120, 1); };
    wait(act('ME-PMAX-DEV'), 1200, 5); sim.run(30); measure();
    const low = s.mop.pmi.dev.findIndex((d) => d < -5);
    if (low >= 0) { sim.set(`mop.tim.${low}`, Math.min(3, s.mop.pmi.prop[low]), `ME cylinder ${low + 1} injection timing offset`); report(`fiva${low + 1}`); }
    sim.run(300); measure(); const l2 = s.mop.pmi.dev.findIndex((d) => d < -4); if (l2 >= 0) sim.set(`mop.tim.${l2}`, Math.min(3, (s.mop.tim[l2] || 0) + 0.5), null);
    at(1580); measure();
    const hi = s.mop.pmi.dev.findIndex((d, i) => d > 4 && Math.abs(s.mop.pmi.pcomp[i] - s.mop.pmi.meanC) < 2);
    if (hi >= 0) { report('pmi_sens'); sim.set('mop.auto', 0, 'ME auto-tuning OFF: sensor fault'); sim.set('mt.req', 'start:pmical', null); }
  },
  ecsfail({ sim, at, wait, report }) {
    const act = (tag) => (x) => !!(x.al.st[tag] && x.al.st[tag].a), job = (id) => { sim.set('mt.req', 'start:' + id, null); wait((x) => x.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
    wait(act('ME-ECS-ECU'), 900, 5); sim.run(20); report('ecs_ecu1'); job('ecsecu1');
    wait(act('ME-ECS-CCU'), 1500, 5); sim.run(10); report('ecs_ccu3'); sim.set('mec.fine', -15, 'Speed fine setting: a cylinder cut out'); sim.run(180); job('ecsccu3'); sim.run(60); sim.set('mec.fine', 0, 'Speed fine setting back to normal');
    wait(act('ME-ECS-PSA-AC'), 1800, 5); sim.run(20); report('ecs_ps1ac'); job('ecsfuse1');
  },
  hullcare({ sim, at, wait, report }) {
    const s = sim.s, act = (tag) => (x) => !!(x.al.st[tag] && x.al.st[tag].a), job = (id) => { sim.set('mt.req', 'start:' + id, null); wait((x) => x.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
    at(120); hpReadings(s); sim.log('ACTION ICCP daily readings taken and logged', 'action');
    wait(act('HP-AFT-REF'), 600, 5); sim.run(10); sim.set('hp.z.1.ctl', 1, 'ICCP AFT: reference electrode 2 (auxiliary) controlling'); report('iccp_ref2');
    wait(act('MGPS-LOW'), 900, 5); report('mgps_anode2'); sim.valve('swHigh', 1); sim.run(20); sim.valve('swLow', 0); sim.set('hp.mgps.on', 0, 'MGPS OFF'); sim.run(30); job('mgpsanode2'); sim.set('hp.mgps.on', 1, 'MGPS ON'); sim.valve('swLow', 1); sim.run(20); sim.valve('swHigh', 0);
    wait((x) => x.hp.divers === 1, 2400, 5); sim.set('hp.on', 0, 'ICCP system OFF: divers'); wait((x) => x.hp.divers === 0, 1200, 5); sim.run(60); sim.set('hp.on', 1, 'ICCP system ON: divers out');
  },
  gasalarm({ sim, at, wait, report }) {
    const s = sim.s, act = (tag) => (x) => !!(x.al.st[tag] && x.al.st[tag].a), job = (id) => { sim.set('mt.req', 'start:' + id, null); wait((x) => x.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
    wait(act('GD-LEL'), 2400, 5); sim.run(30); report('gd_leak_w2p'); gasDetAction(s, 'deckvent', 'w2p'); sim.log('ACTION Deck asked to ventilate No.2 WBT (P)', 'action');
    wait(act('GD-CAB'), 1800, 5); sim.run(30); report('gd_cab'); gasDetAction(s, 'portable', 'w2p'); sim.log('ACTION Portable instrument reading of No.2 WBT (P) requested', 'action'); wait((x) => !!x.gd.portable.res, 300, 5);
    job('gdcab'); wait((x) => x.gd.lel.cab < 25, 600, 5); gasDetAction(s, 'on', null); sim.log('ACTION Gas detection unit ON', 'action');
  },
  undock({ sim, at, wait, report }) {
    const s = sim.s, job = (id) => { sim.set('mt.req', 'start:' + id, null); wait((x) => x.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
    at(60); job('iccpref1'); dockAction(s, 'blank', 'high'); dockAction(s, 'blank', 'low'); sim.log('ACTION Sea chest blanks removed', 'action'); sim.valve('swHigh', 0); sim.valve('swLow', 0);
    dockAction(s, 'flood', null); sim.log('ACTION Dock master asked to flood the dock', 'action'); wait((x) => x.dock.level >= 0.98 && x.dock.gate, 4200, 10);
    sim.gen(0, 'start'); wait((x) => x.el.gen[0].phase === 'run' && x.el.gen[0].v > 0.95, 90, 1); sim.set('el.shore.cb', 0, 'Shore connection breaker OPEN'); sim.run(2); sim.gen(0, 'close'); sim.run(30);
    sim.valve('swLow', 1); sim.motor('swp1', 'start'); sim.run(60); dockAction(s, 'cw', null); sim.log('ACTION Dock cooling water disconnected', 'action'); sim.run(30);
    sim.set('hp.on', 1, 'ICCP system ON'); sim.set('hp.mgps.on', 1, 'MGPS ON'); wait((x) => x.hp.z.every((z) => z.e < -0.75), 2400, 10);
    dockAction(s, 'leave', null); sim.log('ACTION Ship out of the dock', 'action');
  },
  gaschange({ sim, at, wait, report }) {
    const s = sim.s, go = (op, arg, label) => { const why = gasFuelAction(s, op, arg); if (why) report('refused: ' + why); else sim.log('ACTION ' + label, 'action'); };
    at(60); go('mode', 'df', 'Fuel mode: dual fuel'); go('gly', null, 'Glycol water pump started'); wait((x) => x.gf.gly.t > 40, 900, 5);
    go('start', null, 'Gas operation START'); wait((x) => x.gf.share > 0.9, 900, 5); sim.log('ACTION Chief told: change-over to gas complete', 'action');
    wait((x) => x.gf.hc.lel >= 30, 3300, 5); sim.ack(); go('stop', null, 'Gas operation STOP on the hydrocarbon alarm'); wait((x) => x.gf.st === 'off', 600, 5);
    wait((x) => !x.f.gf_leak_inner, 2400, 10); sim.run(30); if (s.gf.trip) go('reset', null, 'Gas shutdown reset');
    go('start', null, 'Gas operation START after the repair'); wait((x) => x.gf.share > 0.9, 900, 5);
  },
  lngbunker({ sim, at, wait, report }) {
    const s = sim.s, go = (op, arg, label) => { const why = lngBunkerAction(s, op, arg); if (why) report('refused: ' + why); else sim.log('ACTION ' + label, 'action'); };
    at(90); for (const id of ['a1', 'a2', 'a3', 'a5', 'a7']) go('attest', id, 'Checklist item attested'); go('radiotest', null, 'Radio tested'); go('zone', null, 'Safety zone set');
    go('agree', { k: 'limit', v: Math.floor(Math.min(loadingLimit(s), loadingLimitAt(LB.truck.tL)) - 2) }, 'Filling limit agreed');   // the tanker's LNG is colder: its loading limit governs
    go('agree', { k: 'volume', v: 40 }, 'Volume agreed'); go('agree', { k: 'rate', v: 40 }, 'Rate agreed'); go('agree', { k: 'pMax', v: 5.5 }, 'Maximum pressure agreed');
    go('signA', null, 'Part A signed'); go('connect', null, 'Hose connected'); go('inspect', null, 'Hose inspected'); go('ssl', null, 'Link connected'); go('ssltest', null, 'Link tested'); go('gastest', null, 'Gas detector tested'); go('esdtest', null, 'Shutdown tested');
    for (const id of ['b2', 'b7', 'b8']) go('attest', id, 'Checklist item attested'); go('purge', null, 'Line purged'); wait((x) => x.lb.line.tested === 1, 400, 5); go('signB', null, 'Part B signed');
    go('manual', null, 'Manual valve open'); go('esdv', null, 'Shutdown valve open'); go('vapour', null, 'Vapour return open'); go('cooldown', null, 'Cool-down started'); wait((x) => x.lb.phase === 'ready', 1500, 5); go('start', null, 'Transfer started');
    const done = (x) => x.lb.delivered >= x.lb.agreed.volume - 0.3;
    while (!done(s) && s.t < 7000) {
      sim.run(10);
      if (s.lb.phase === 'stopped' && s.lb.comm.ok && !s.lb.esd.active && s.lb.gas.lel < 20 && !s.f.lb_hose_leak) go('start', null, 'Transfer resumed');
      if ((s.lb.phase === 'transfer' || s.lb.phase === 'topping') && s.lb.gas.lel >= 20) go('stop', null, 'Transfer stopped: gas at the station');
      if (s.lb.phase === 'transfer' && s.lb.delivered >= s.lb.agreed.volume - 3) go('topping', null, 'Topping up');
    }
    go('stop', null, 'Transfer stopped: agreed volume in'); wait((x) => x.lb.flow === 0, 60, 1); go('drain', null, 'Line drained'); wait((x) => x.lb.phase === 'purge_after' || x.lb.phase === 'gasfree', 200, 5); wait((x) => x.lb.phase === 'gasfree', 300, 5);
    go('disconnect', null, 'Hose disconnected'); go('signbdn', null, 'Delivery note signed'); go('attest', 'd5', 'Authorities informed');
  },
  bsrpass({ sim, at, wait, report }) {
    const s = sim.s;
    at(610); sim.telegraph(6); wait((x) => Math.abs(x.me.rpm) < 52, 600, 2);
    wait((x) => x.tv.damper.t > 60 || x.t > 1400, 900, 5); sim.log('ACTION Chief told: torsional vibration damper running hot in the range - silicone oil degraded, renewal needed', 'action');
    at(1505); sim.telegraph(7); wait((x) => Math.abs(x.me.rpm) > 60, 600, 2); sim.run(120); sim.telegraph(9); wait((x) => Math.abs(x.me.rpm) > 110, 900, 5);
    wait((x) => !!x.f.fiva3, 1500, 5); sim.telegraph(7); wait((x) => Math.abs(x.me.rpm) < 92, 600, 2); sim.set('me.cyl.2.cut', 1, 'Cylinder 3 fuel cut out'); sim.run(60);
  },
  crankdefl({ sim, at, wait, report }) {
    const s = sim.s, done = (j) => (x) => x.mt.hist.some((r) => r.id === j && r.res === 'done');
    at(70); sim.set('v.meStartV', 0, 'Main starting valve shut'); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(30);
    sim.set('mt.req', 'start:ckdefl', 'Permit to work signed'); wait(done('ckdefl'), 900, 5);
    sim.set('mt.req', 'start:ckclear', 'Permit to work signed'); wait(done('ckclear'), 700, 5);
    const k = s.ck.clr.indexOf(Math.max(...s.ck.clr)) + 1, r = s.ck.hist[s.ck.hist.length - 1];
    sim.log(`ACTION Chief told: main bearing ${k} clearance ${s.ck.clr[k - 1].toFixed(2)} mm above the limit, the deflection curve moved at units ${k - 1} and ${k} (${r ? r.v.map((v) => v.toFixed(2)).join(' / ') : ''}) - renewing bearing ${k}`, 'action');
    sim.set('mt.req', 'start:ckrenew' + k, 'Permit to work signed'); wait(done('ckrenew' + k), 4200, 5);
    sim.set('mt.req', 'start:ckdefl', 'Permit to work signed'); wait((x) => x.ck.n >= 2, 900, 5);
  },
  ccxdrill({ sim, at, wait, report }) {
    const s = sim.s, done = (j) => (x) => x.mt.hist.some((r) => r.id === j && r.res === 'done');
    wait((x) => !!x.lo.ccx, 600, 2); sim.run(5);
    sim.bridge(4); sim.telegraph(4); sim.valve('meStartV', 0);
    sim.log('ACTION Bridge told: crankcase explosion at unit 4 - a crosshead bearing; engine stopped for inspection, no estimate before the crankcase has cooled and is opened', 'action');
    sim.act('crankcase', 'fireparty', null, 'Fire party mustered at the engine, hoses and extinguishers ready');
    wait((x) => Math.abs(x.me.rpm) < 0.5 && x.mec.state === 'stop', 1200, 5);
    wait((x) => x.mec.tStop >= 1205 && x.cx.tSince >= 1805 && x.cx.tHot < 420, 3000, 5);
    sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(2);
    sim.set('mt.req', 'start:ccxinsp', 'Permit to work signed'); wait(done('ccxinsp'), 3000, 5);
    sim.set('mt.req', 'start:ccxvalves', 'Permit to work signed'); wait(done('ccxvalves'), 1200, 5);
    void s;
  },
  esentry({ sim, at, wait, report }) {
    const s = sim.s, e = s.ese, go = (op, arg, label) => { const why = eseAction(s, op, arg, (t, k) => sim.log(t, k)); if (why) report('refused: ' + why); else if (label) sim.log('ACTION ' + label, 'action'); };
    at(90); go('select', 'w1p'); go('bump', 1, 'Meter 1 bump test'); go('bump', 2, 'Meter 2 bump test'); go('fan', 1, 'Fan on No.1 WBT (P)'); go('blank', 1, 'Lines blanked');
    go('attendant', 1, 'Attendant designated'); go('oow', null, 'OOW advised'); go('comm', null, 'Communication tested'); go('rescueq', null, 'Rescue gear at the entrance'); go('lights', null, 'Lighting rigged'); for (const k of ['p4', 'p8', 'p12', 'p13']) go('attest', k);
    const k = e.meters[1].fit ? 2 : 1;
    const testAll = () => { for (let l = 0; l < 3; l++) go('test', { meter: k, level: l }, `Tank tested at the ${['top', 'middle', 'bottom'][l]}`); };
    for (let i = 0; i < 12; i++) { sim.run(600); testAll(); if (['top', 'middle', 'bottom'].every((l) => e.sp.w1p.tests[l] && eseSafe(e.sp.w1p.tests[l]))) break; }
    go('sign', 8, 'Entry permit signed'); go('enter', { n: 2, meter: k }, 'Two persons entered with the detector');
    wait((x) => x.ese.sp.w1p.ventLost || x.ese.sp.w1p.pgd || x.t - s.scn.t0 > 5600, 3000, 5); if (e.sp.w1p.inside) go('exit', null, 'Everybody out: ventilation lost');
    wait((x) => !x.f.ese_fan, 900, 5); sim.run(300); testAll();
    if (['top', 'middle', 'bottom'].every((l) => eseSafe(e.sp.w1p.tests[l]))) go('enter', { n: 2, meter: k }, 'Re-entered after the retest');
    sim.run(600); if (e.sp.w1p.inside) go('exit', null, 'Inspection finished, everybody out');
  },
  erflood({ sim, at, wait, report }) {
    const s = sim.s, go = (op, arg, label) => { const why = floodingAction(s, op, arg, (t, k) => sim.log(t, k)); if (why) report('refused: ' + why); else if (label) sim.log('ACTION ' + label, 'action'); };
    at(150); go('emerg', 1, 'Emergency bilge suction opened'); sim.valve('balOvb', 1); sim.motor('bap1', 'start'); sim.motor('bap2', 'start'); go('balbilge', 1, 'Ballast pumps to the bilge');
    go('wtd', 0, 'Watertight door to the steering gear room shut'); go('isolate', null, 'Damage control party isolating the burst sea water line'); sim.run(125); sim.motor('swp2', 'start');   // the other sea water pump keeps the cooling and the emergency suction
    sim.log('ACTION Bridge told: engine room flooding from a burst main sea water line, pumps on the bilge, the line being isolated - trim and list every ten minutes', 'action');
    sim.log('ACTION Oil record book: bilge water discharged overboard by the emergency suction and the ballast pumps for the safety of the ship (MARPOL Annex I reg. 4.1)', 'action');
    wait((x) => x.fld.z < FLD.tankTop + 0.1 && x.fld.isolated, 3600, 10); sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); go('balbilge', 0, 'Ballast pumps\u2019 bilge suction shut');
    sim.set('mt.req', 'start:fldpipe', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'fldpipe' && r.res === 'done'), 3000, 10);
    go('emerg', 0, 'Emergency bilge suction shut');
  },
  bessfault({ sim, at, wait, report }) {
    const s = sim.s, al = (x, k) => !!(x.al.st[k] && x.al.st[k].a);
    wait((x) => al(x, 'BS-TEMP') || x.t - x.scn.t0 > 2400, 2400, 5); sim.run(20);
    const why = bessAction(s, 'open'); if (why) report('refused: ' + why); else sim.log('ACTION Battery converter opened', 'action');
    sim.set('mt.req', 'start:bscool', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'bscool' && r.res === 'done') || Math.max(...x.bs.tMod) > 75, 2000, 5);
    if (Math.max(...s.bs.tMod) > 75 || al(s, 'BS-H2')) { bessAction(s, 'supp', 1); sim.log('ACTION Battery rack water mist released - the module climbing with the cooling out', 'action'); wait((x) => x.mt.hist.some((r) => r.id === 'bscool' && r.res === 'done'), 2000, 5); sim.run(300); bessAction(s, 'supp', 0); sim.log('ACTION Battery rack water mist stopped', 'action'); }
    wait((x) => x.t - x.scn.t0 > 3400, 3500, 10);
    if (Math.max(...s.bs.tMod) > 60 && !s.bs.supp) { bessAction(s, 'supp', 1); sim.log('ACTION Battery rack water mist released - the module still warm', 'action'); }
    sim.set('mt.req', 'start:bsmodule', 'Permit to work signed');
  },
  vibround({ sim, at, wait }) {
    const s = sim.s, meas = (id) => { const why = sim.act('vibration', 'measure', { id, point: 'de' }); sim.log(why ? `Vibration: ${id} ${why}` : `ACTION Vibration measured: ${id}, drive end`, why ? 'event' : 'action'); };
    at(60);
    for (const id of machinesOn(s)) {   // the round: running machines read, stand-by machines run for the reading
      if (s.m[id].on) { meas(id); sim.run(30); continue; }
      const stby = s.m[id].stby; sim.motor(id, 'start'); wait((x) => x.m[id].on, 60, 1); sim.run(20); meas(id); sim.run(10); sim.motor(id, 'stop'); sim.run(10); if (stby && !s.m[id].stby) sim.motor(id, 'stby'); sim.run(20);
    }
    const worst = machinesOn(s).map((id) => ({ id, v: s.vm.m[id].v })).sort((p, q) => q.v - p.v)[0]; sim.log(`Vibration round: worst ${worst.id} ${worst.v.toFixed(2)} mm/s zone ${zoneOf(worst.v)}`, 'event');
    if (worst.id === 'swp1' && zoneOf(worst.v) >= 'C') {
      if (!s.m.swp2.on) { sim.motor('swp2', 'start'); wait((x) => x.m.swp2.on, 60, 1); sim.run(20); }
      sim.motor('swp1', 'stop'); sim.run(5); if (!s.m.swp2.stby) {} sim.set('m.swp1.iso', 1, 'No.1 Main SW Cooling Pump isolated and locked off'); sim.run(5);
      sim.set('mt.req', 'start:m_swp1', 'Permit to work signed: No.1 SW pump overhaul'); sim.run(3);
    }
    sim.set('mt.req', 'start:vbround', 'Permit to work signed: vibration round record'); sim.run(3);
    wait((x) => x.mt.hist.some((r) => r.id === 'm_swp1' && r.res === 'done') || x.t - x.scn.t0 > 3300, 3300, 10);
    if (s.m.swp1.iso) { sim.set('m.swp1.iso', 0, 'No.1 Main SW Cooling Pump isolation removed'); sim.run(5); if (!s.m.swp1.stby && !s.m.swp1.on) sim.motor('swp1', 'stby'); }
  },
  fuelbunker({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = fuelqAction(s, op, arg); sim.log(why ? `Fuel: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(90); act('spot', { a: 'bunkS', b: 'new', ratio: 50 }, 'Spot test started: bunker tank S : delivery 50:50');
    wait((x) => x.fq.test.log.length > 0, 3700, 10);
    act('bunker', { tank: 'bunkS', vol: 150, rate: 400 }, 'Bunkering started: 150 m³ into bunker tank S');
    sim.set('fo.spBunk', 50, 'Bunker tank heating set point'); sim.valve('stmBunk', 1, 'Bunker tank heating'); sim.set('fo.purT', 98, 'Purifier feed temperature'); sim.set('fo.purInt', 30, 'Purifier discharge interval');
    wait((x) => !x.fq.bunker.on, 2400, 10);
  },
  fuelsludge({ sim, at, wait }) {
    const s = sim.s;
    at(60); sim.valve('foBunkP', 1, 'Bunker tank P suction'); sim.valve('foBunkS', 0, 'Bunker tank S suction'); sim.set('fo.purInt', 25, 'Purifier discharge interval'); sim.set('fo.purT', 98, 'Purifier feed temperature');
    if (!s.m.hpur1.on) sim.motor('hpur1', 'start'); if (!s.m.hpur2.on) sim.motor('hpur2', 'start'); sim.run(30);
    if (!s.m.ftp.on) sim.motor('ftp', 'start');
    wait((x) => (x.al.st['FO-FILT'] && x.al.st['FO-FILT'].a) || x.fo.dpFilt > 0.7 || x.t - x.scn.t0 > 2400, 2400, 5);
    // the filter clogs again every twenty minutes while the blend burns: the candles are cleaned each time
    while (s.t - s.scn.t0 < 3500) { if (s.al.st['FO-FILT'] && s.al.st['FO-FILT'].a && !s.mt.jobs.some((j) => j.id === 'fofilt')) sim.set('mt.req', 'start:fofilt', 'Permit to work signed: auto filter candles'); sim.run(20); }
  },
  egcport({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = egcwashAction(s, op, arg); sim.log(why ? `EGC: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(200); act('sample', null, 'Nitrate sample drawn from the overboard discharge');
    at(400); sim.set('egc.mode', 'closed', 'Scrubber mode: closed loop'); sim.valve('scrRec', 1, 'Scrubber recirculation valve'); sim.valve('scrSea', 0, 'Scrubber sea suction valve'); sim.valve('scrOvb', 0, 'Scrubber overboard valve'); if (!s.m.naohp.on) sim.motor('naohp', 'start');
    at(1400); act('botu', 1, 'Bleed-off treatment unit started');
    wait((x) => (x.al.st['EW-PAH'] && x.al.st['EW-PAH'].a) || x.ew.pahAvg > x.ew.pahLimit || x.t - x.scn.t0 > 3200, 3200, 5);
    if (s.ew.pahAvg > s.ew.pahLimit || s.f.ew_botu) act('zero', 1, 'Zero-discharge mode: the effluent retained');
    wait((x) => x.t - x.scn.t0 > 3500, 3500, 10);
  },
  slopdecant({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = odmeAction(s, op, arg); sim.log(why ? `ODME: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(90); act('start', null, 'ODME started'); wait((x) => x.od.mode === 'on', 200, 2); act('pump', { on: 1, q: 300 }, 'Decanting pump started at 300 m³/h'); sim.run(20); act('ovb', 1, 'Overboard valve opened through the ODME');
    wait((x) => waterHead(x.od.tank) < 0.9 || x.od.distLand <= 50 || x.t - x.scn.t0 > 3000, 3000, 2);
    act('ovb', 0, 'Overboard valve closed'); sim.run(5); act('pump', { on: 0 }, 'Decanting pump stopped'); sim.run(5); act('orb', null, 'Oil Record Book entry made');
    wait((x) => x.t - x.scn.t0 > 3500, 3500, 10);
  },
  bwexchange({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = strengthAction(s, op, arg); sim.log(why ? `BWE: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    const lineUp = (tank, fill) => { for (const v of ['balSea', 'balDis', 'balSuc', 'balOvb', 'bal_fpt', 'bal_w1p', 'bal_w1s', 'bal_w2p', 'bal_w2s', 'bal_apt']) sim.valve(v, 0); sim.valve('balByp', 1); sim.valve('bal_' + tank, 1); if (fill) { sim.valve('balSea', 1); sim.valve('balDis', 1); } else { sim.valve('balSuc', 1); sim.valve('balOvb', 1); } if (!s.m.bap1.on) sim.motor('bap1', 'start'); if (!s.m.bap2.on) sim.motor('bap2', 'start'); };
    const stopAll = () => { sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); for (const v of ['balSea', 'balDis', 'balSuc', 'balOvb', 'bal_fpt', 'bal_w1p', 'bal_w1s']) sim.valve(v, 0); };
    at(150); act('whatifpair', { ids: ['fpt'], level: 0 }, 'Loading computer: what-if fore peak empty'); sim.run(5); act('whatifpair', { ids: ['w1p', 'w1s'], level: 0 }, 'Loading computer: what-if No.1 pair empty');
    lineUp('fpt', false); wait((x) => x.bal.t.fpt < 30 || x.t - x.scn.t0 > 7000, 7000, 10); stopAll(); sim.run(10);
    lineUp('fpt', true); wait((x) => x.bal.t.fpt > 1480 || x.t - x.scn.t0 > 11000, 11000, 10); stopAll(); sim.run(10); act('log', 'fore peak sequential', 'Record book entry: fore peak');
    act('method', 'flow', 'Exchange method: flow-through'); lineUp('w1p', true); wait((x) => x.t - x.scn.t0 > 14300, 14300, 10); act('log', 'No.1 (P) flow-through under way', 'Record book entry: No.1 (P) flow-through');
  },
  blrhydro({ sim, at, wait }) {
    const s = sim.s, x = s.bv, act = (op, arg, label) => { const why = boilerSurveyAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Boiler survey: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    const job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + id); sim.run(3); }, done = (id) => (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done');
    const fill = () => { sim.valve('stmVent', 1); act('fill', 'cold', 'Filling with fresh water at 25 degC'); wait((q) => q.bv.hy.full === 1, 2000, 2); act('fill', null, 'Filling stopped'); if (!x.sv[0].gag) act('gag', 0, 'Gag on No.1'); if (!x.sv[1].gag) act('gag', 1, 'Gag on No.2'); sim.valve('stmVent', 0); };
    const raise = (p) => { act('pump', null, 'Test pump started'); wait((q) => q.bv.hy.p >= p, 1500, 1); act('pump', null, 'Test pump stopped'); };
    const down = () => { act('release', null, 'Pressure released'); wait((q) => q.bv.hy.p < 0.1, 900, 2); sim.valve('stmVent', 1); act('drain', null, 'Drained to the working level'); wait((q) => !q.bv.hy.on, 900, 2); };
    at(60); act('attend', null, 'Surveyor on board'); sim.valve('blrFeedV', 0); sim.valve('stmVent', 1); act('empty', null, 'Bottom drain opened'); wait((q) => q.stm.mw < 200, 2400, 5); act('empty', null, 'Bottom drain shut');
    job('bvopen'); wait(done('bvopen'), 1200, 5); job('bvinsp'); job('blrtube'); wait(done('bvinsp'), 1200, 5); job('bvgaug'); wait((q) => done('bvgaug')(q) && done('blrtube')(q), 3000, 5); job('bvclose'); wait(done('bvclose'), 1200, 5);
    fill(); raise(3); act('examine', null, 'Boiler examined at 3 bar'); wait((q) => !q.bv.hy.exam, 400, 2); if (/DOOR/.test(x.hy.seen)) { down(); job('bvjoint'); wait(done('bvjoint'), 900, 5); fill(); }
    raise(hydroTarget(s) + 0.05); act('examine', null, 'Boiler examined at the test pressure'); wait((q) => !q.bv.hy.exam && q.bv.hy.tHold > 605, 1200, 2); act('accept', null, 'Hydrostatic test accepted'); down(); act('gag', 0, 'Gag off No.1'); act('gag', 1, 'Gag off No.2');
  },
  funsmoke({ sim, wait, report }) {
    const s = sim.s, b = s.stm.brn, job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + id); sim.run(3); wait((q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), 900, 5); };
    wait((q) => q.al.st['FUN-OPAC'] && q.al.st['FUN-OPAC'].a, 300, 2); report('fu_opm'); sim.set('mt.req', 'start:fuopm', 'Permit to work signed: opacity meter');   // smoke from an engine that stands still
    wait((q) => q.fu.over > 0, 600, 2); sim.set('cam.sel', 'fun', 'Camera on the large screen: Funnel'); sim.run(20); sim.set('stm.cmb.trim', 1, 'Boiler air trim: more air'); wait((q) => q.fu.op < 15, 120, 2); report('blr_damper');
    wait((q) => q.stm.p > 7, 600, 2); sim.set('stm.brn.sw', 0, 'Boiler burner OFF'); sim.valve('stmMain', 0); wait((q) => q.stm.brn.state === 'off', 300, 1); job('blrdamp'); sim.set('stm.brn.sw', 1, 'Boiler burner ON'); wait((q) => q.stm.brn.state === 'fire', 600, 2); if (!b.auto) sim.set('stm.brn.auto', 1, 'Boiler burner AUTO');
    wait((q) => q.stm.p > 6.8, 1800, 5); sim.valve('stmMain', 1); wait((q) => q.stm.p > 6.2 && q.stm.cmb.o2 > 3 && q.stm.cmb.o2 < 6, 1800, 5); wait((q) => q.mt.hist.some((h) => h.id === 'fuopm' && h.res === 'done'), 900, 5);
    const why = plumeAction(s, 'record', null, (t, k) => sim.log(t, k)); sim.log(why ? `Funnel: ${why}` : 'ACTION Smoke entered in the log book', why ? 'event' : 'action');
  },
  callwatch({ sim, at, wait, report }) {
    const s = sim.s, x = s.com, com = (op, a) => { const why = sim.com(op, a); if (why) sim.log(`Telephone: ${why}`, 'event'); return why; };
    const done = (id) => (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), mine = () => x.calls.find((c) => c.st === 'talk' && (c.from === 'ecr' || c.to === 'ecr'));
    const answer = () => { const c = x.calls.find((q) => q.st === 'ring' && q.to === 'ecr'); if (c) { com('take', { id: c.id }); sim.run(4); } return c; };
    /** dial, say, wait for the answer, hang up; how it was read */
    const tell = (to, k, line = 'px', keep = 0) => {
      if (com('dial', { to, line })) return 0; wait(() => !!mine(), 120, 1); let c = mine(); if (!c) return 0;
      for (let i = 0; i < 4; i++) { com('say', { id: c.id, k }); wait(() => !c.next, 20, 1); if (!/^Say again/.test(c.said)) break; }
      const g = k === 'ck' ? +(/, (\d)\.$/.exec(c.said) || [0, 1])[1] : c.g; if (!keep) com('end', { id: c.id }); return g;
    };
    at(35); com('ack'); wait(() => x.calls.some((c) => c.st === 'ring' && c.to === 'ecr'), 200, 1); const c = answer(); com('say', { id: c.id, k: 'b1' }); sim.run(5); com('end', { id: c.id });
    for (const [id, l] of TESTS) if (l !== 'sp') tell(id, 'ck', l);
    const good = () => tell('loc', 'ck', 'sp') >= 4;                                        // the weak line: one handset after the other off the line
    if (!good()) for (const id of ['brd', 'emg', 'sgr']) { com('iso', { to: id }); if (good()) break; com('iso', { to: id }); }
    report('com_spk'); sim.set('mt.req', 'start:comspk', 'Permit to work signed: handset'); for (const id of ['brd', 'loc', 'emg']) tell(id, 'ck', 'sp'); wait(done('comspk'), 900, 5); com('iso', { to: 'sgr' }); tell('sgr', 'ck', 'sp');
    tell('brd', 'ge'); sim.gen(1, 'start'); wait((q) => q.el.gen[1].phase === 'run', 60, 1); sim.gen(1, 'sync'); wait((q) => q.el.gen[1].cb, 180, 1); sim.run(60); sim.gen(0, 'stop'); wait((q) => q.el.gen[0].phase === 'stop', 600, 5);
    wait((q) => q.mec.sld, 1800, 1); report('cyl_lub_fail'); tell('brd', 'sl', 'px', 1); const b = mine(); if (b) { com('say', { id: b.id, k: 'qs' }); wait(() => !b.next, 20, 1); com('end', { id: b.id }); } tell('che', 'sl');
    wait((q) => q.mec.bridgeOrder === 4, 60, 1); sim.telegraph(4); wait((q) => Math.abs(q.me.rpm) < 1, 900, 2); sim.run(5); sim.set('mt.req', 'start:cyllub', 'Permit to work signed: cylinder lubricator'); wait(done('cyllub'), 1200, 5);
    sim.run(20); tell('brd', 'rd'); wait((q) => q.mec.bridgeOrder === 7, 90, 1); sim.telegraph(7); wait((q) => q.me.rpm > 60, 600, 2); wait((q) => q.mec.bridgeOrder === 9, 700, 2); sim.telegraph(9);
  },
  round({ sim, at, wait, report }) {
    // nobody has told this person where to look: every machine of the sheet, the nearest next, with eyes and ears, the hand and the nose
    const s = sim.s, r = s.rnd, act = (op, a) => { const why = sim.round(op, a); if (why) sim.log(`Round: ${why}`, 'event'); return why; }, done = (id) => (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), permit = (id, label) => { wait(() => s.mt.jobs.length < s.mt.crew, 1200, 2); sim.set('mt.req', 'start:' + id, label); sim.run(1); };
    const go = (th) => { if (r.at !== th && !act('go', { th })) wait(() => r.at === th, 300, 0.5); }, use = (k) => { if (!act(k === 'read' ? 'read' : 'look', { k })) wait(() => !r.lk, 30, 0.25); for (const x of k === 'read' || !r.last ? [] : r.last.L) if (x.bad) act('note', { c: x.c, k: x.k }); };
    at(30); sim.com('ack'); sim.set('watch.dm', 1, 'Dead man alarm ON'); sim.set('watch.dmT', 0, 'Dead man alarm reset'); act('ear', { on: 1 }); act('start');
    const left = new Set(AREAS.filter((a) => !a.opt).flatMap((a) => a.th)); let here = 'con', tDm = s.t;
    while (left.size) {
      const th = [...left].reduce((a, b) => (walkTime(here, b) < walkTime(here, a) ? b : a)); left.delete(th); here = th; go(th);
      for (const k of ['see', 'hear', 'feel', 'smell']) use(k); if (gaugesAt(s, th).length > 1) use('read'); for (const g of gaugesAt(s, th)) if (g.bad) act('note', { c: g.c }); const q = glassAt(s, th); if (q && q.bad) act('note', { c: 'glass' });
      if (s.t - tDm > 1200) { sim.set('watch.dmT', 0, 'Dead man alarm reset'); tDm = s.t; }
    }
    go('con'); act('end'); sim.set('watch.dm', 0, 'Dead man alarm OFF'); for (const id of ['blg_gland', 'blg_float', 'dg_dilut1', 'sav_leak4', 'air_leak']) if (r.sheets[0].notes.some((n) => n.th === placeOf(id))) report(id);
    const talk = () => s.com.calls.find((c) => c.st === 'talk'), tell = (to, k) => { sim.com('dial', { to, line: 'px' }); wait(() => !!talk(), 120, 1); const c = talk(); if (!c) return; sim.com('say', { id: c.id, k }); wait(() => !c.next, 20, 1); sim.run(6); sim.com('end', { id: c.id }); };
    tell('che', 'rn');
    // the well first, then where its water comes from
    sim.valve('blgAftS', 1); sim.motor('blgp', 'start'); permit('blgfloat', 'Permit to work signed: level switch'); permit('airleak', 'Permit to work signed: starting air leak');
    sim.motor('swp2', 'start'); wait(() => s.m.swp2.on, 30, 1); sim.run(10); if (s.m.swp1.stby) sim.motor('swp1', 'stby'); sim.motor('swp1', 'stop'); sim.run(5); sim.set('m.swp1.iso', 1, 'Main sea water pump 1 isolated and locked off'); permit('blggland', 'Permit to work signed: gland');
    wait(() => s.blg.wAftS < 0.35, 1800, 2); sim.motor('blgp', 'stop'); sim.valve('blgAftS', 0);
    tell('brd', 'ge'); sim.gen(1, 'start'); wait((q) => q.el.gen[1].phase === 'run', 60, 1); sim.gen(1, 'sync'); wait((q) => q.el.gen[1].cb, 180, 1); sim.run(60); sim.gen(0, 'stop'); wait((q) => q.el.gen[0].phase === 'stop', 600, 5); sim.set('el.gen.0.iso', 1, 'DG1 isolated and locked off'); wait(() => s.mt.jobs.length < 2, 900, 5); permit('dgoil1', 'Permit to work signed: oil of generator engine 1');
    for (const id of ['blgfloat', 'airleak', 'blggland', 'dgoil1']) wait(done(id), 1500, 5); sim.set('m.swp1.iso', 0, 'Main sea water pump 1: isolation removed'); sim.motor('swp1', 'stby'); sim.set('el.gen.0.iso', 0, 'DG1: isolation removed'); sim.set('el.gen.0.mode', 'auto', 'DG1 in AUTO');
  },
  blrvalves({ sim, at, wait }) {
    const s = sim.s, x = s.bv, b = s.stm.brn, act = (op, arg, label) => { const why = boilerSurveyAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Boiler survey: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    const job = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + id); sim.run(3); wait((q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), 900, 5); }, sw = (v) => sim.set('stm.brn.sw', v, v ? 'Boiler burner ON' : 'Boiler burner OFF'), hand = (v) => { if (b.auto) sim.set('stm.brn.auto', 0, 'Boiler burner MANUAL'); sim.set('stm.brn.manLoad', v, 'Boiler manual firing rate'); };
    const low = () => { act('lwltest', null, 'Low-water cut-off test'); sim.valve('blrFeedV', 0); sim.valve('blrBlow', 1); wait((q) => !q.bv.lw.on || q.stm.lvl < 10, 1800, 1); if (/^passed/.test(x.lw.res)) sim.log('ACTION The cut-off tripped the burner', 'action'); else sw(0); sim.valve('blrBlow', 0); sim.valve('blrFeedV', 1); wait((q) => q.stm.lvl > 40, 1800, 5); };
    const refire = () => { if (b.state === 'lockout' || b.trip) { burnerAction(s, 'postpurge'); sim.run(100); burnerAction(s, 'reset'); } sw(1); wait((q) => q.stm.brn.state === 'fire', 600, 2); };
    at(60); act('attend', null, 'Surveyor on board'); act('tgauge', null, 'Test gauge fitted'); act('gauge', null, 'Steam gauge compared'); if (/high/.test(x.sg)) { job('bvgauge'); act('gauge', null, 'Steam gauge compared again'); }
    low(); if (!/^passed/.test(x.lw.res)) { job('bvlwl'); refire(); wait((q) => q.stm.p > 5.5, 1800, 5); low(); } refire(); wait((q) => q.stm.p > 6.5, 1800, 5);
    sim.valve('stmMain', 0); act('bypass', null, 'High-pressure trip by-passed'); act('dump', null, 'Dump valve isolated'); act('gag', 1, 'Gag on No.2'); hand(0.5); wait((q) => q.bv.sv[0].pop > 0 || q.stm.p > 9.4, 1800, 1);
    if (x.sv[0].pop > 8.8) { sw(0); wait((q) => q.stm.p < 7.9, 1800, 2); act('adjust', { i: 0, turns: -1 }, 'No.1 slackened one turn'); act('adjust', { i: 0, turns: -0.25 }, 'No.1 slackened a quarter turn'); sw(1); wait((q) => q.bv.sv[0].pop > 0, 1800, 1); }
    hand(0.3); act('gag', 1, 'Gag off No.2'); act('gag', 0, 'Gag on No.1'); if (s.stm.p > 8.6) { sw(0); wait((q) => q.stm.p < 8.3, 900, 1); sw(1); hand(0.5); } wait((q) => q.bv.sv[1].pop > 0, 1800, 1); act('gag', 0, 'Gag off No.1');
    hand(1); if (b.state !== 'fire') { refire(); hand(1); } act('accum', null, 'Accumulation of pressure started'); wait((q) => !q.bv.acc.on, 1800, 2); act('seal', null, 'Safety valves sealed by the surveyor');
    sw(0); wait((q) => q.stm.p < 7.5, 1800, 2); act('bypass', null, 'High-pressure trip restored'); act('dump', null, 'Dump valve in service'); act('tgauge', null, 'Test gauge taken off'); sim.set('stm.brn.auto', 1, 'Boiler burner AUTO'); refire(); sim.valve('stmMain', 1); wait((q) => q.stm.p > 6.2 && q.stm.p < 7.9, 1800, 5); sim.run(30);
  },
  shorepower({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = hvscAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Shore connection: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    const connect = () => { if (!s.hv.cable) act('cable', null, 'Cable connected'); if (!s.hv.bond) act('bond', null, 'Bond connected'); if (s.hv.earth) act('earth', null, 'Earthing switch opened'); act('pilot', null, 'Pilot loop tested'); };
    // a set is started and at voltage before the transfer window is opened
    const startGen = () => { if (s.el.gen.some((g) => g.phase === 'run')) return; const k = s.el.gen.findIndex((g) => g.phase === 'stop' && !g.iso); sim.gen(k, 'start'); wait((x) => x.el.gen[k].phase === 'run' && x.el.gen[k].v > 0.95, 180, 2); };
    const genBack = () => { const i = s.el.gen.findIndex((g) => g.phase === 'run'); const k = i >= 0 ? i : 0; if (s.el.gen[k].phase !== 'run') { sim.gen(k, 'start'); wait((x) => x.el.gen[k].phase === 'run' && x.el.gen[k].v > 0.95, 60, 2); } if (s.el.bus.live) { sim.set(`el.gen.${k}.mode`, 'auto', 'PMS mode'); sim.gen(k, 'sync'); wait((x) => x.el.gen[k].cb, 80, 2); } else { sim.gen(k, 'close'); sim.run(5); } };
    at(120); connect(); if (!s.hv.pilot) { sim.set('mt.req', 'start:hvpilot', 'Pilot contacts repair job'); wait((x) => x.mt.hist.some((h) => h.id === 'hvpilot' && h.res === 'done'), 900, 5); act('pilot', null, 'Pilot loop tested again'); }
    act('request', null, 'Energising requested'); wait((x) => x.hv.live === 1, 60, 1); act('hvcb', null, 'HV breaker closed'); sim.run(5); act('toshore', null, 'Transfer to the shore'); wait((x) => x.hv.mode === 'shore', 200, 2); act('log', null, 'Shore power log entry');
    wait((x) => x.hv.lost >= 1 || x.t - x.scn.t0 > 2400, 2400, 2); if (s.hv.lost >= 1) { sim.run(10); if (!s.el.gen.some((g) => g.cb)) genBack(); wait((x) => x.el.bus.live, 120, 2); sim.log('Shore connection: board restored on the generator after the loss', 'event'); wait((x) => !x.f.el_extra_load && x.t - x.scn.t0 > 2400, 2500, 5); sim.run(60); if (!s.hv.live) { act('request', null, 'Energising requested again'); wait((x) => x.hv.live === 1, 60, 1); } if (!s.hv.hvcb) act('hvcb', null, 'HV breaker closed'); sim.run(5); if (!act('toshore', null, 'Transfer to the shore again')) { sim.log('Shore connection: load too high for the restricted capacity - staying on the generator', 'event'); } else wait((x) => x.hv.mode === 'shore' || x.t - x.scn.t0 > 3600, 3600, 2); }
    wait((x) => x.t - x.scn.t0 > 3960, 3960, 5); if (s.hv.mode === 'shore') { startGen(); act('toship', null, 'Transfer back to the ship'); sim.run(5); genBack(); wait((x) => x.hv.mode === 'ship', 200, 2); } act('deenergise', null, 'Cable de-energised'); act('log', null, 'Shore power log entry: disconnected');
  },
  eplreserve({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = eplAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Power limitation: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(960); act('override', { by: 'master', reason: 'adverse weather', pin: '2468' }, 'Engine power limit released by the master: adverse weather'); sim.run(120); act('record', null, 'Record page signed');
    wait((x) => (x.env.hs || 0) < 3 && x.t - x.scn.t0 > 3420, 3500, 5); sim.run(60); act('reset', null, 'Engine power limit reactivated'); sim.run(60); act('record', null, 'Record page completed with the reset'); act('notify', null, 'Administration/RO and port notified'); sim.run(30); act('confirm', null, 'Reactivation confirmed by the RO');
    wait((x) => x.ep.over === 1 || x.t - x.scn.t0 > 4700, 4700, 5); sim.telegraph(7); sim.log('ACTION Telegraph HALF: power brought under the limit', 'action'); sim.run(300); act('defect', null, 'Defect reported'); sim.set('mt.req', 'start:eplmodule', 'Limiter module replacement job'); wait((x) => x.mt.hist.some((h) => h.id === 'eplmodule' && h.res === 'done'), 1200, 5); sim.run(60); sim.telegraph(9); sim.log('ACTION Telegraph NAV. FULL with the limiter repaired', 'action');
  },
  cylcond({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = cylCondAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Cylinder condition: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(120); act('calzero', null, 'Calliper checked on the setting ring'); sim.set('mt.req', 'start:cccal', 'Calliper calibration job'); wait((x) => x.mt.hist.some((h) => h.id === 'cccal' && h.res === 'done'), 900, 5); act('calzero', null, 'Calliper checked again');
    sim.valve('meStartV', 0); sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(10); act('inspect', null, 'Scavenge port inspection of the six units'); sim.run(60);
    const worst = s.cc.u.map((u, k) => ({ k, bad: (u.insp && (u.insp.ring === 'C' || u.insp.broken)) ? 1 : 0 })).filter((e) => e.bad).map((e) => e.k + 1); act('plan', worst[0] || 4, `Unit ${worst[0] || 4} planned for the piston overhaul`);
    for (const id of ['jwp1', 'jwp2', 'php', 'lop1', 'lop2']) { if (s.m[id] && s.m[id].stby) sim.motor(id, 'stby'); if (s.m[id] && s.m[id].on) sim.motor(id, 'stop'); } sim.run(30);
    sim.set('mt.req', `start:pis${worst[0] || 4}`, 'Piston overhaul job'); sim.run(5); if (!s.mt.jobs.some((j) => j.id === `pis${worst[0] || 4}`)) sim.log('Cylinder condition: overhaul job not started - conditions', 'event');
    wait((x) => x.mt.hist.some((h) => h.id === `pis${worst[0] || 4}` && h.res === 'done'), 5400, 10); sim.set('lo.ri', 125, 'Cylinder oil running-in setting 125 %'); sim.run(30);
  },
  firedetect({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = fireDetAction(s, op, arg, (t, k) => sim.log(t, k)); sim.log(why ? `Fire detection: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    wait((x) => x.fd.panel.newAlarm === 1, 900, 2); sim.run(20); act('ack', null, 'Galley lobby alarm acknowledged'); sim.log('Galley lobby: cook called - toast smoke, hood fan on', 'event');
    wait((x) => !x.f.fd_galley && x.t - x.scn.t0 > 1500, 1700, 5); sim.run(120); act('reset', null, 'Panel reset after the galley smoke cleared');
    wait((x) => x.fd.sec.S2.fault, 1900, 5); sim.run(30); act('ack', null, 'Section S2 fault acknowledged'); act('testmode', 1, 'Test mode for the loop repair'); sim.set('mt.req', 'start:fdloop', 'Loop repair job'); sim.run(5);
    wait((x) => x.mt.hist.some((h) => h.id === 'fdloop' && h.res === 'done') || x.t - x.scn.t0 > 2500, 2500, 5); act('testmode', 0, 'Test mode off');
    wait((x) => x.t - x.scn.t0 > 2450, 2450, 5); act('select', 'S2-05', null); act('iso', { id: 'S2-05', hours: 1 }, 'S2-05 disconnected 1 h'); act('select', 'S2-06', null); act('iso', { id: 'S2-06', hours: 1 }, 'S2-06 disconnected 1 h'); act('patrol', 'S2', 'Fire patrol on S2');
    wait((x) => !x.f.fd_hotwork && x.t - x.scn.t0 > 4560, 4600, 5); sim.run(60); act('iso', { id: 'S2-05', hours: 1 }, 'S2-05 restored'); act('iso', { id: 'S2-06', hours: 1 }, 'S2-06 restored');
    wait((x) => x.fd.det['S1-01'].st === 1, 5400, 1); sim.run(30); act('ack', null, 'Purifier room fire signal acknowledged'); sim.log('Oiler sent to the purifier room: smoke confirmed', 'event'); wait((x) => x.fd.det['S1-02'].st === 1 || x.t - x.scn.t0 > 5100, 5100, 2); sim.run(10); act('ga', null, 'General alarm raised: fire confirmed in the purifier room');
    wait((x) => x.fd.panel.general === 1, 5300, 2);
  },
  gasfree({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = tankAtmAction(s, op, arg); sim.log(why ? `Tank atmosphere: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    const readAll = (inst, label) => { for (let k = 0; k < 3; k++) act('read', { inst, level: k }, `${label} read at level ${k}`); };
    at(120); act('select', '2p', 'COT 2P selected'); readAll('scope', 'Tankscope');
    act('out', 'purge', 'Outlet: purge pipe'); act('purge', 0.75, 'Purge opening 75 %'); act('igv', 1, 'IG valve open'); sim.set('igg.capSet', 1.0, 'Inert gas generator capacity 100 %');
    wait((x) => taPurged(x, '2p') || x.t - x.scn.t0 > 3300, 3300, 10); readAll('scope', 'Tankscope');
    // the generator's ratio drifts at 1800 s: trim it, resume
    wait((x) => x.igg.o2 > 5 || x.t - x.scn.t0 > 1900, 1900, 5); if (s.igg.o2 > 5) { sim.set('igg.trim', -1, 'Inert gas ratio trimmed (air down)'); wait((x) => x.igg.o2 <= 5 && x.igg.toDeck, 600, 5); }
    wait((x) => taPurged(x, '2p'), 3600, 10); readAll('scope', 'Tankscope');
    act('igv', 0, 'COT 2P isolated from the main'); act('out', 'purge', 'Outlet: purge pipe'); act('fans', 2, 'Two fans on COT 2P');
    for (let k = 0; k < 9; k++) { wait((x) => x.t - x.scn.t0 > 2400 + k * 1800 + 2400, 2400 + k * 1800 + 2400, 10); readAll('o2', 'Oxygen meter'); if (taSample(s, '2p', 2).o2 > 11) readAll('explo', 'Explosimeter'); if (s.f.ta_fan && !s.mt.hist.some((h) => h.id === 'tafan' && h.res === 'done')) { act('fans', 0, 'Fans stopped for the repair'); sim.set('mt.req', 'start:tafan', 'Fan repair job'); wait((x) => x.mt.hist.some((h) => h.id === 'tafan' && h.res === 'done'), 1800, 5); act('fans', 2, 'Two fans on COT 2P again'); } if (taGasFree(s, '2p')) break; }
    wait((x) => taGasFree(x, '2p') || x.t - x.scn.t0 > 17800, 17800, 10); readAll('o2', 'Oxygen meter'); readAll('explo', 'Explosimeter');
  },
  cowash({ sim, at, wait }) {
    const s = sim.s, act = (op, arg, label) => { const why = cowAction(s, op, arg); sim.log(why ? `COW: ${why}` : 'ACTION ' + label, why ? 'event' : 'action'); return !why; };
    at(120); act('rotcheck', '2p', 'Rotation of the COT 2P machines checked'); act('blanks', 1, 'Hydrant blanks fitted'); act('o2check', null, 'Oxygen checked with the portable instrument'); act('strip', 1, 'Stripping started'); act('pump', { on: 1, pSet: 10 }, 'Washing pump started at 10 bar'); sim.run(20); act('start', '2p', 'COT 2P top wash started'); act('log', null, 'COW manual record');
    wait((x) => x.cw.tanks['2p'].top >= 0.95 || x.t - x.scn.t0 > 3000, 3000, 5); act('stage', { id: '2p', stage: 'bottom' }, 'COT 2P bottom wash programme'); if (s.od && s.od.tank.vO > 150) act('source', 'slop', 'Washing source: the slop tank');
    wait((x) => x.cw.stops > 0 || !x.cw.igIndOk || x.t - x.scn.t0 > 3500, 3500, 5); if (s.cw.tanks['2p'].washing && !s.cw.igIndOk) act('stop', null, 'Washing stopped: inert gas condition lost');
    wait((x) => !x.f.igg_flame && x.t - x.scn.t0 > 3600, 4000, 5); sim.set('igg.cmd', 'reset', 'Inert gas generator RESET'); sim.run(5); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) if (!s.m[id].on) sim.motor(id, 'start'); sim.run(10); sim.set('igg.cmd', 'start', 'Inert gas generator START'); wait((x) => x.igg.state === 'run' && x.igg.o2 <= 5, 400, 2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1); sim.run(60);
    wait((x) => x.cw.igIndOk, 1200, 5); if (!s.cw.tanks['2p'].washing) act('start', '2p', 'COT 2P washing resumed with the condition met');
    wait((x) => x.cw.tanks['2p'].bottom >= 0.95 || x.t - x.scn.t0 > 5100, 5100, 5); act('stop', null, 'COT 2P washing complete'); sim.run(120); act('dip', '2p', 'COT 2P hand-dipped'); act('log', null, 'COW manual record with the dips');
  },
  heavyweather({ sim, at, wait, report }) {
    const s = sim.s;
    at(90); sim.valve('loFill', 1, 'LO sump filling valve'); if (s.dga) for (let k = 0; k < 3; k++) sim.valve(`dgLoFill${k + 1}`, 1, `DG${k + 1} LO filling valve`);
    at(200); sim.valve('swHigh', 1, 'High sea chest valve'); sim.valve('swLow', 0, 'Low sea chest valve');
    wait((x) => x.dga && x.dga.g.every((g) => g.sump > 0.7), 1500, 10); if (s.dga) for (let k = 0; k < 3; k++) sim.valve(`dgLoFill${k + 1}`, 0, `DG${k + 1} LO filling valve`);
    wait((x) => x.sk.rollAmp > 12 || x.t - x.scn.t0 > 1500, 1500, 5); const why = seakeepingAction(s, 'advise'); if (why) report('refused: ' + why); else sim.log('ACTION Bridge advised: alter course to ease the rolling', 'action');
    wait((x) => x.sk.turned, 400, 5); wait((x) => x.sk.nRace > 3 || x.t - x.scn.t0 > 3000, 1500, 5); if (s.sk.nRace > 3) sim.telegraph(7);
    wait((x) => x.lo.sump > 12, 3000, 10); sim.valve('loFill', 0, 'LO sump filling valve');
  },
  blrvapour({ sim, at, wait, report }) {
    const s = sim.s;
    at(60); sim.set('stm.brn.auto', 0, 'Boiler burner MANUAL'); sim.set('stm.brn.sw', 0, 'Boiler burner OFF'); sim.run(5);
    sim.set('mt.req', 'start:bmsvalve', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'bmsvalve' && r.res === 'done'), 1200, 5);
    wait((x) => x.bm.tRef < 423, 1500, 10);
    sim.set('mt.req', 'start:bmsclean', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'bmsclean' && r.res === 'done'), 900, 5);
    const why = burnerAction(s, 'postpurge'); if (why) report('refused: ' + why); else sim.log('ACTION Boiler furnace purged by hand', 'action');
    wait((x) => !x.bm.postMan && x.bm.changes >= 4.5, 300, 1); sim.run(5);
    sim.set('stm.brn.sw', 1, 'Boiler burner ON'); wait((x) => x.stm.brn.state === 'fire', 200, 1); sim.set('stm.brn.auto', 1, 'Boiler burner AUTO');
  },
  scfault({ sim, at, wait, report }) {
    const s = sim.s;
    at(120); for (let k = 0; k < 3; k++) { const why = shortCircuitAction(s, 'ii', { gen: k, value: 11 }); if (why) report('refused: ' + why); else sim.log(`ACTION DG${k + 1} breaker: instantaneous element set to 11 x In`, 'action'); }
    wait((x) => x.sc.n > 0, 1200, 1); sim.run(10);
    if (!s.m.swp2.on) sim.motor('swp2', 'start'); wait((x) => x.m.swp2.on, 60, 1);
    sim.set('m.swp1.iso', 1, 'No.1 SW pump isolated and locked off'); sim.run(5);
    sim.set('ins.mg.sel', 'swp1', null); sim.set('ins.mg.cmd', 'test', 'Insulation test of No.1 SW pump'); sim.run(65);
    sim.set('mt.req', 'start:scbox', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'scbox' && r.res === 'done'), 1500, 5);
  },
  deckwarm({ sim, at, wait, report }) {
    const s = sim.s, go = (op, arg, label) => { const why = steamLineAction(s, op, arg); if (why) report('refused: ' + why); else if (label) sim.log('ACTION ' + label, 'action'); };
    at(90); go('drain', 1, 'Deck line drains opened'); go('valve', SL.crack, 'Deck line valve cracked');
    wait((x) => !!x.stl.warm, 1800, 5); go('valve', 1, 'Deck line valve opened fully'); wait((x) => x.stl.p > 6, 300, 5); go('drain', 0, 'Deck line drains shut');
    sim.valve('stmCargo', 1); if (s.chy) for (const k in s.chy.coil) sim.set(`chy.coil.${k}`, 1, `Cargo heating coil ${k} on`);
    wait((x) => x.stl.mCond > 8 || x.t - s.scn.t0 > 3000, 3000, 10); go('drain', 1, 'Deck line drains re-opened: condensate collecting, trap suspected');
    at(3300); go('valve', 0, 'Deck line valve shut for the trap'); wait((x) => x.stl.p < 0.2, 600, 5);
    sim.set('mt.req', 'start:stltrap', 'Permit to work signed'); wait((x) => x.mt.hist.some((r) => r.id === 'stltrap' && r.res === 'done'), 900, 5);
    sim.set('mt.req', 'start:stlinsul', 'Permit to work signed');
  },
  btarr({ sim, at, wait, report }) {
    const s = sim.s, done = (j) => (x) => x.mt.hist.some((r) => r.id === j && r.res === 'done');
    at(70); sim.motor('btp', 'start'); sim.run(10); sim.motor('bt', 'start');         // the power management brings in the stand-by set first
    wait((x) => x.bt.ready, 240);
    sim.run(10); report('pms_btlim');
    sim.set('el.pms.minGens', 3, 'PMS minimum generators');                           // without the limitation: three sets on line for the berthing
    sim.set('mt.req', 'start:pmsbtlim', 'Permit to work signed');
    at(310); sim.motor('dhp1', 'start'); sim.motor('dhp2', 'start');
    wait(done('pmsbtlim'), 3000, 5);
    at(1240); const i = s.scn.tripI;
    sim.gen(i, 'reset'); sim.run(5); sim.gen(i, 'start'); wait((x) => x.el.gen[i].phase === 'run' && x.el.gen[i].v > 0.95, 90);
    sim.set(`el.gen.${i}.mode`, 'auto', `DG${i + 1} PMS mode`); sim.gen(i, 'sync'); wait((x) => x.el.gen[i].cb, 120);
    at(1505); wait((x) => Math.abs(x.bt.ind) < 0.02, 60); sim.motor('bt', 'stop'); sim.run(30); sim.motor('btp', 'stop');
    sim.motor('dhp1', 'stop'); sim.motor('dhp2', 'stop'); sim.set('el.pms.minGens', 2, 'PMS minimum generators');
  },
  sewupset({ sim, at, wait, report }) {
    at(90); sim.sewage('sample');
    at(150); sim.valve('sewOvbV', 0, 'Sewage plant overboard discharge valve'); sim.valve('sewHoldV', 1, 'Sewage plant discharge to the holding tank'); report('sew_diff');
    at(240); sim.motor('sewb', 'stop'); sim.run(5); sim.set('m.sewb.iso', 1, 'Sewage Plant Aeration Blower isolated and locked off');
    sim.set('mt.req', 'start:sewdiff', 'Permit to work signed'); wait((s) => s.mt.hist.some((r) => r.id === 'sewdiff' && r.res === 'done'), 3000, 5);
    sim.set('m.sewb.iso', 0, 'Sewage Plant Aeration Blower isolation removed'); sim.motor('sewb', 'start'); sim.run(120); sim.sewage('sample');
  },
  incburn({ sim, at, wait, report }) {
    const inc = sim.s.wst.inc;
    at(20); sim.valve('slInc', 1, 'Sludge pump discharge to the waste oil tank'); sim.motor('slp', 'start');
    wait((s) => s.wst.inc.wo.vol >= 0.6, 1500, 2); sim.motor('slp', 'stop'); sim.valve('slInc', 0, 'Sludge pump discharge to the waste oil tank');
    sim.run(130); orbEnter(sim, 'wo');
    wait((s) => s.wst.inc.wo.t >= 86 && s.wst.inc.wo.fw >= 0.1, 4000, 5);
    sim.incin('start');
    sim.valve('incDrain', 1, 'Drain of the waste oil tank'); wait((s) => s.wst.inc.atDrain === 2, 2400, 1); sim.valve('incDrain', 0, 'Drain of the waste oil tank'); report('inc_water');
    sim.motor('incm', 'start');
    wait((s) => s.wst.inc.tFur > 670, 1500, 2); const b0 = inc.burned; sim.set('wst.inc.dose', 50, 'Sludge dosing pump'); sim.motor('incp', 'start');
    sim.run(130); orbEnter(sim, 'drain');
    wait((s) => s.wst.inc.burned - b0 >= 0.0215, 3000, 5); sim.motor('incp', 'stop'); sim.run(30); sim.incin('stop');
    sim.run(130); orbEnter(sim, 'inc');
    wait((s) => s.wst.inc.ph === 'off', 2400, 5); sim.run(20);
  },
  edgready({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    at(20); sim.valve('edgFuel', 1, 'Quick-closing valve of the emergency generator fuel tank'); sim.edg('auto');
    sim.edg('start'); wait((s) => !!s.el.edg.fail, 90, 1); report('edg_batt'); sim.edg('reset');
    sim.edg('pump'); sim.run(32); sim.edg('hstart'); wait((s) => !!s.el.edg.ready, 30, 1);
    sim.edg('tie'); sim.run(2); sim.edg('close'); sim.run(310); sim.edg('open'); sim.run(1); sim.edg('tie'); sim.run(5); sim.edg('stop'); sim.run(10);
    sim.set('mt.req', 'start:edgbatt', 'Permit to work signed'); wait(done('edgbatt'), 3600, 5); sim.run(5);
    sim.edg('start'); wait((s) => !!s.el.edg.ready, 30, 1); sim.run(30); sim.edg('stop'); sim.run(10);
    sim.edg('pump'); sim.run(32); sim.edg('pump'); sim.run(32); sim.edg('auto'); sim.run(30);
  },
  ctlairloss({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    wait((s) => s.air.pCtl < 6.7, 900, 2); sim.valve('caRv2', 1, 'Isolating valve of No.2 control air reducing valve'); sim.run(30); report('ca_rv1');
    sim.valve('caRv1', 0, 'Isolating valve of No.1 control air reducing valve');
    sim.set('mt.req', 'start:carv1', 'Permit to work signed'); wait(done('carv1'), 1800, 5); sim.run(5);
    sim.valve('caRv1', 1, 'Isolating valve of No.1 control air reducing valve'); sim.run(120);
  },
  owsvalve({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    at(20); sim.motor('owsp', 'start'); sim.run(15); sim.set('ows.test', 30, '15 ppm alarm: test'); sim.run(35); report('ows_3way');
    sim.motor('owsp', 'stop'); sim.run(3); sim.set('m.owsp.iso', 1, 'Oily Water Separator Pump: isolated and locked off');
    sim.set('mt.req', 'start:ows3w', 'Permit to work signed'); wait(done('ows3w'), 1800, 5); sim.run(5);
    sim.set('m.owsp.iso', 0, 'Oily Water Separator Pump: lock removed'); sim.motor('owsp', 'start'); sim.run(15);
    sim.set('ows.test', 30, '15 ppm alarm: test'); sim.run(40);
    sim.valve('owsOvb', 1); const o1 = sim.s.blg.ovb;
    wait((s) => s.blg.ovb - o1 >= 0.55, 4200, 5);
    sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0); sim.run(130);
    orbEnter(sim, 'ows'); orbEnter(sim, 'fail', { txt: 'three-way valve did not change over on test; overhauled, tested' });
  },
  sootfire({ sim, at, wait, report }) {
    wait((s) => s.al.st['EGE-TH'] && s.al.st['EGE-TH'].a, 600, 2); sim.run(20); report('ege_fire');
    sim.bridge(4); sim.telegraph(4);
    wait((s) => !s.stm.ege.lit && s.stm.tEgeOut < 200, 1800, 5);
    wait((s) => Math.abs(s.me.rpm) < 0.5 && s.mec.tStop > 1210, 2400, 5);
    sim.set('mt.req', 'start:egewash', 'Permit to work signed'); wait((s) => s.mt.hist.some((r) => r.id === 'egewash' && r.res === 'done'), 3600, 5); sim.run(30);
  },
  savstuck({ sim, at, wait, report }) {
    at(70); sim.telegraph(5);
    wait((s) => s.mec.startFail, 120, 1); sim.run(5); sim.telegraph(4); sim.run(5); report('sav_stuck3');
    sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.motor('tg', 'start'); sim.run(80); sim.motor('tg', 'stop'); sim.run(3); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.run(3);
    sim.telegraph(5); wait((s) => s.mec.state === 'run', 60, 1);
    wait((s) => s.mec.bridgeOrder === 4, 300, 1); sim.telegraph(4); wait((s) => Math.abs(s.me.rpm) < 0.5, 300, 1); sim.run(5);
    sim.valve('meStartV', 0, 'Main starting air valve'); sim.set('mec.tgEngaged', 1, 'Turning gear engaged');
    sim.set('mt.req', 'start:sav3', 'Permit to work signed'); wait((s) => !s.f.sav_stuck3, 1500, 2); sim.run(10);
    sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.valve('meStartV', 1, 'Main starting air valve');
    wait((s) => s.mec.bridgeOrder === 5, 120, 1); sim.run(3); sim.telegraph(5); wait((s) => s.mec.state === 'run', 60, 1); sim.run(180);
  },
  jwgas({ sim, at, wait, report }) {
    at(150); sim.bridge(8); sim.telegraph(8);
    wait((s) => s.me.load < 68, 900, 2); sim.run(20);
    const cut = (i, v) => sim.set(`me.cyl.${i}.cut`, v, `Cylinder ${i + 1} fuel cut-out`);
    for (let i = 0; i < 6; i++) {                                    // one cylinder at a time, three minutes for the deaerating tank to clear
      cut(i, 1); sim.run(200);
      if (sim.s.ht.gasOut < 0.02e-3) { report('jw_gas'); break; }
      cut(i, 0); sim.run(30);
    }
    sim.set('chem.req', 'test:ht', 'Sample for the laboratory'); sim.run(190);
  },
  oilmist({ sim, at, wait, report }) {
    at(240); report('xhd3'); sim.bridge(6); sim.telegraph(6);
    wait((s) => Math.abs(s.me.rpm) < 80, 600); sim.run(30);
    sim.bridge(4); sim.telegraph(4);
    wait((s) => Math.abs(s.me.rpm) < 0.5 && s.mec.state === 'stop', 900);                // the propeller trails for some minutes
    sim.valve('meStartV', 0); sim.set('mec.tgEngaged', 1, 'Turning gear engaged');
    wait((s) => s.mec.tStop >= 1205, 1500, 5);
    sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(2);
    sim.set('mt.req', 'start:crank', 'Permit to work signed'); sim.run(5);
  },
  drumlevel({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
    const cock = (k, v) => sim.set(`stm.gg.${k}`, v, 'Boiler gauge glass cock');
    // blow the glass down: steam side, water side, back in service
    at(40); cock('w', 0); cock('d', 1); sim.run(8); cock('s', 0); cock('w', 1); sim.run(8); cock('d', 0); cock('s', 1); sim.run(20);
    // glass and remote level drift apart: the remote reads high. Feed by hand on the glass.
    wait((s) => s.stm.level - s.stm.gg.lvl > 6, 900, 5); report('blr_lvl_tx');
    sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL');
    const feed = () => { const s = sim.s, u = Math.min(1, Math.max(0, s.stm.steam / 3600 / 1.5 + 0.03 * (50 - s.stm.gg.lvl))); sim.set('ctl.blrLvl.out', Math.round(u * 50) / 50, 'Boiler feed valve by hand'); };
    feed(); sim.set('mt.req', 'start:blrlvltx', 'Permit to work signed');
    for (let i = 0; i < 400 && !done('blrlvltx')(sim.s); i++) { sim.run(10); feed(); }
    for (let i = 0; i < 12; i++) { sim.run(10); feed(); }
    sim.set('ctl.blrLvl.auto', 1, 'Boiler level controller AUTO');
  },
  combustion({ sim, at, wait, report }) {
    const done = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), permit = (id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); };
    // smoke with normal oxygen and a fuel temperature alarm: the heater. Diesel oil needs none.
    at(180); report('blr_fo_htr'); sim.set('fo.blrSel', 0, 'Boiler fuel selector MDO');
    // at full fire the oxygen is gone: the air. More of it with the trim for the moment.
    at(300); sim.set('stm.brn.auto', 0, 'Boiler burner automatic mode'); sim.set('stm.brn.manLoad', 1, 'Boiler manual firing rate'); sim.run(60);
    report('blr_damper'); sim.set('stm.cmb.trim', 0.22, 'Boiler air trim'); sim.run(60); sim.set('stm.brn.auto', 1, 'Boiler burner automatic mode');
    // the work: less steam consumption first, pressure up, then the burner off
    at(600); sim.valve('stmBunk', 0, 'Steam to the bunker tanks'); sim.valve('stmSett', 0, 'Steam to the settling tank'); wait((s) => s.stm.p > 7.2, 600, 5);
    sim.set('stm.brn.sw', 0, 'Boiler burner switch'); wait((s) => s.stm.brn.state === 'off', 120, 2);
    permit('blrhtr'); permit('blrdamp'); wait(done('blrdamp'), 3000, 5); wait(done('blrhtr'), 3000, 5);
    sim.set('stm.cmb.trim', 0, 'Boiler air trim'); sim.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); sim.set('stm.brn.auto', 0, 'Boiler burner automatic mode'); sim.set('stm.brn.manLoad', 1, 'Boiler manual firing rate');
    sim.set('stm.brn.sw', 1, 'Boiler burner switch'); wait((s) => s.stm.brn.state === 'fire' && s.stm.cmb.tFuel > 118 && s.stm.cmb.o2 < 5 && s.stm.brn.t > 90, 400, 2); sim.run(30);
    sim.set('stm.brn.auto', 1, 'Boiler burner automatic mode'); sim.valve('stmBunk', 1, 'Steam to the bunker tanks'); sim.valve('stmSett', 1, 'Steam to the settling tank'); sim.run(900);
  },
  provision({ sim, at, wait, report }) {
    at(500); sim.set('ref.n', 2, 'Provision plant: both compressors (pull-down)');
    at(900); report('ref_sol'); sim.set('mt.req', 'start:refsol', 'Permit to work signed');
    wait((s) => s.mt.hist.some((r) => r.id === 'refsol' && r.res === 'done'), 3000, 5);
    wait((s) => s.ref.tMeat < -17 && s.ref.tFish < -17 && s.ref.tVeg < 5, 12000, 10);
    sim.set('ref.n', 1, 'Provision plant: one compressor'); sim.run(120);
  },
  economy({ sim, at, wait, T, report }) {
    // once the ship has settled, one revolution at a time until she is on the booked time
    const step = () => { sim.run(60); const p = passagePlan(sim.s); if (p && sim.s.voy.steady && Math.abs(p.late) * 60 > 4) sim.set('mec.fine', Math.max(-15, Math.min(10, sim.s.mec.fine + (p.late > 0 ? 1 : -1))), 'Speed fine setting'); };
    const tune = (end) => { while (T() < end) step(); };
    at(150); sim.set('voy.req', 'noon', 'Voyage report: Noon');
    at(160); sim.set('mec.fine', Math.round((sim.s.me.rpm * passagePlan(sim.s).req) / sim.s.ship.kn) - 115, 'Speed fine setting');
    at(200); sim.sgen('on'); sim.sgen('close'); wait((s) => s.el.sg.cb && s.el.sg.p > 250, 300);
    for (let i = 0; i < 3; i++) if (sim.s.el.gen[i].cb) sim.gen(i, 'stop');
    // trim: the fore peak is pumped out through the treatment plant with one pump (shaft generator alone on the board)
    sim.motor('bwts', 'start'); wait((s) => s.bal.uvi > 95, 600, 2);
    for (const v of ['balSuc', 'balOvb', 'bal_fpt']) sim.valve(v, 1);
    sim.motor('bap1', 'start');
    while (Math.abs(sim.s.bal.trim - trimOpt(sim.s.bal.draft)) > 0.22 && T() < 5000) step();
    sim.motor('bap1', 'stop'); for (const v of ['balSuc', 'balOvb', 'bal_fpt']) sim.valve(v, 0); sim.run(30); sim.motor('bwts', 'stop');
    tune(3400); report('hull_foul');
    at(3660); sim.set('mec.fine', sim.s.mec.fine + 3, 'Speed fine setting');
    tune(5150);
    at(5200); sim.set('voy.req', 'noon', 'Voyage report: Noon');
  },
};

/** The recording of the exercise has one stored state, the one at its start. The replay has nothing but that state, the journal and the
 *  model, and has to arrive at the same plant in every value and at the same event log line by line. What changes the plant past the
 *  command interface, what the model takes from anywhere but its own state, and any chance that is not drawn from the seed in the
 *  state shows up here (DNV-ST-0033 [2.2.1.4], [2.2.1.6]). Returns the first differences. */
export function replayOf(sim, rec) {
  const whole = (s) => JSON.stringify({ ...s, log: 0 }), end = whole(sim.s), log = sim.s.log.map((l) => JSON.stringify(l)), out = [];
  rec.enter(); rec.seek(rec.liveT); const end2 = whole(sim.s), log2 = sim.s.log.map((l) => JSON.stringify(l));
  const differ = (a, b, p) => { if (out.length >= 8) return; if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ(a[k], b[k], p ? `${p}.${k}` : k); else if (!Object.is(a, b)) out.push(`${p}: ${JSON.stringify(a)} in the exercise, ${JSON.stringify(b)} in the replay`); };
  if (end !== end2) differ(JSON.parse(end), JSON.parse(end2), ''); if (rec.frames.length !== 1) out.push('more than one stored state');
  const i = log.findIndex((l, k) => l !== log2[k]); if (i >= 0 || log.length !== log2.length) out.push(`event log ${log.length} / ${log2.length} lines, first difference: ${i < 0 ? log2[log.length] : `${log[i]} / ${log2[i]}`}`);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  // SHARD=i/n runs every n-th part only (tools/test-all.mjs spreads a long check over the processor cores)
  const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number); let shardK = 0; const mine = () => shardK++ % shardN === shardI;
  let worst = 100, other = 0; const again = !process.argv.includes('--no-replay');
  for (const id of Object.keys(PLAYS)) {
    if (only ? id !== only : !mine()) continue;
    let rec = null; const { sc, r, st, sim } = play(id, PLAYS[id], again ? (s) => { rec = new Recorder(s, { interval: 1e9 }); } : null);
    worst = Math.min(worst, r.pct);
    console.log(`${id.padEnd(10)} ${String(r.pct).padStart(3)} %  (${r.got}/${r.max}, penalties ${r.pen}: BO ${st.pen.blackout} SD ${st.pen.sd} SLD ${st.pen.sld})`);
    sc.tasks.forEach((k, i) => { const ok = st.done[i] !== undefined && !st.failed[i]; if (!ok || verbose) console.log(`     ${ok ? '✓' : '✗'} ${k.text}${st.failed[i] ? '  [failed at ' + Math.round(st.failed[i]) + ' s]' : ''}`); });
    if (verbose) console.log(sim.s.log.filter((l) => l.k === 'alarm' || (process.argv.includes('-vv') && l.k === 'score')).slice(0, 14).map((l) => '       ' + Math.round(l.t) + ' ' + l.x).join('\n'));
    if (rec) { const d = replayOf(sim, rec); if (d.length) { other++; console.log(`     the replay from the first state is another one:\n${d.map((x) => '       ' + x).join('\n')}`); } }
  }
  console.log(`\nlowest score ${worst} %${again ? other ? `; ${other} exercises were replayed differently` : '; every replay from its first state ends in the same plant' : ''}`);
  process.exit(worst >= 85 && !other ? 0 : 1);
}
