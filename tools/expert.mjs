// Scripted "competent trainee": plays every exercise with normal operator commands only.
// Each play-through must reach a pass mark, which proves that every objective is achievable
// within the time allowed and that the scoring logic recognises correct actions.
import { levelAtCutOut } from '../js/models/domestic.js';
import { takeReadings as hpReadings } from '../js/models/hullprot.js';
import { gasDetAction } from '../js/models/gasdet.js';
import { dockAction } from '../js/models/dock.js';
import { gasFuelAction } from '../js/models/gasfuel.js';
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SCENARIOS, ScenarioEngine } from '../js/core/scenarios.js';
import { STAGES, until } from '../js/core/procedures.js';
import { takeReadings, READINGS } from '../js/core/readings.js';
import { passagePlan } from '../js/models/voyage.js';
import { trimOpt } from '../js/models/ship.js';

const verbose = process.argv.includes('-v'), only = process.argv.find((a, i) => i > 1 && !a.startsWith('-'));

function play(id, script) {
  const sc = SCENARIOS.find((x) => x.id === id);
  const sim = new Sim(), eng = new ScenarioEngine(sim);
  sim.restore(readFileSync(new URL(`../ics/${sc.ic}.json`, import.meta.url), 'utf8'));
  eng.start(id);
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

const PLAYS = {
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
    at(320); takeReadings(sim.s);
    // change-over HFO -> MDO in 5 % steps every 2.5 minutes, the viscosity controller takes the heat off
    for (let k = 1; k <= 20; k++) { sim.set('fo.sel', k / 20, 'FO change-over valve'); sim.run(150); }
    wait((s) => s.fo.eng.x > 0.92, 2400, 5);
    sim.valve('stmFoH', 0); takeReadings(sim.s);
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
    const steer = (target) => { for (let i = 0; i < 400; i++) { const e = target - sim.s.sg.rudder; if (Math.abs(e) < 0.6) break; sim.s.sg.localCmd = Math.sign(e); sim.run(0.2); } sim.s.sg.localCmd = 0; };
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

let worst = 100;
for (const id of Object.keys(PLAYS)) {
  if (only && id !== only) continue;
  const { sc, r, st, sim } = play(id, PLAYS[id]);
  worst = Math.min(worst, r.pct);
  console.log(`${id.padEnd(10)} ${String(r.pct).padStart(3)} %  (${r.got}/${r.max}, penalties ${r.pen}: BO ${st.pen.blackout} SD ${st.pen.sd} SLD ${st.pen.sld})`);
  sc.tasks.forEach((k, i) => { const ok = st.done[i] !== undefined && !st.failed[i]; if (!ok || verbose) console.log(`     ${ok ? '✓' : '✗'} ${k.text}${st.failed[i] ? '  [failed at ' + Math.round(st.failed[i]) + ' s]' : ''}`); });
  if (verbose) console.log(sim.s.log.filter((l) => l.k === 'alarm' || (process.argv.includes('-vv') && l.k === 'score')).slice(0, 14).map((l) => '       ' + Math.round(l.t) + ' ' + l.x).join('\n'));
}
console.log(`\nlowest score ${worst} %`);
process.exit(worst >= 85 ? 0 : 1);
