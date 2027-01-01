// Functional test programme against DNV-ST-0033 (April 2025), function area machinery operation,
// simulator classes C and D. Every test states the requirement it addresses, the procedure, the
// acceptance criterion and its justification, and is executed here on the simulation core.
// Writes docs/dnv-st-0033/test-programme.md (the programme) and test-report.md (this run).
//
//   node tools/dnv.mjs            run, print, write both documents
//   node tools/dnv.mjs --check    run and print only (used by npm test)
//   SHARD=i/n node tools/dnv.mjs --check --part=dir    a part of the tests, its results kept;  --merge=dir writes the documents from the parts
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { HP } from '../js/models/hullprot.js';
import { GD, gasDetAction } from '../js/models/gasdet.js';
import { TANK } from '../js/models/ballast.js';
import { DK as DOCK, dockAction, dockWater } from '../js/models/dock.js';
import { gasFuelAction } from '../js/models/gasfuel.js';
import { LB, lngBunkerAction, loadingLimit, partOk } from '../js/models/lngbunker.js';
import { tauC, tauT } from '../js/models/torsion.js';
import { CK } from '../js/models/crank.js';
import { crankcaseAction } from '../js/models/crankcase.js';
import { eseAction, safe as eseSafe } from '../js/models/ese.js';
import { floodingAction, FLD } from '../js/models/flooding.js';
import { steamLineAction, SL } from '../js/models/steamline.js';
import { shortCircuitAction, allSelective } from '../js/models/shortcircuit.js';
import { BM, burnerAction } from '../js/models/burner.js';
import { SK, seakeepingAction } from '../js/models/seakeeping.js';
import { BS, bessAction } from '../js/models/bess.js';
import { VM, components, machinesOn, measure, zoneOf } from '../js/models/vibration.js';
import { FQ, fuelqAction, stemOf } from '../js/models/fuelq.js';
import { egcwashAction } from '../js/models/egcwash.js';
import { OD, odmeAction, waterHead } from '../js/models/odme.js';
import { BAL } from '../js/models/ballast.js';
import { strengthAction, d1Of } from '../js/models/strength.js';
import { CAP } from '../js/models/cargohyd.js';
import { cowAction, residueShare } from '../js/models/cow.js';
import { TA, tankAtmAction, sample as taSample, reading as taReading, purged as taPurged, gasFree as taGasFree, dilutionSafe, lflOf, uflOf } from '../js/models/tankatm.js';
import { fireDetAction, DETS } from '../js/models/firedet.js';
import { CC as CCY, cylCondAction, wearLimit, runInLoadMax, ringGrade, overhaulDone } from '../js/models/cylcond.js';
import { EP, eplAction, pLimKw } from '../js/models/epl.js';
import { HV, hvscAction } from '../js/models/hvsc.js';
import { BV, boilerSurveyAction, dueIn, hydroTarget } from '../js/models/boilersurvey.js';
import { minutesLeft, plumeAction } from '../js/models/plume.js';
import { drill, LEVELS, CONDS } from '../js/core/drill.js';
import { expert as drillExpert } from './drill.mjs';
import { CAMS, camsOf, camView } from '../js/models/cctv.js';
import { umsReady } from '../js/core/alarms.js';
import { Sim } from '../js/core/sim.js';
import { orbAudit, opText, posAt, posText } from '../js/models/orb.js';
import { Recorder } from '../js/core/recorder.js';
import * as COURSE from '../js/core/course.js';
import { unzip, zip } from '../js/core/zip.js';
import { READINGS } from '../js/core/readings.js';
import { SCENARIOS, ScenarioEngine } from '../js/core/scenarios.js';
import { STAGES, STAGES_MS, until } from '../js/core/procedures.js';
import { combinator } from '../js/models/msctl.js';
import { hands } from './expert-ms.mjs';
import { GUIDE, airPer, bladeDeviation, heatLeft, onBed } from './ms-published.mjs';
import { GUIDE_BY_ID, guideProgress } from '../js/core/guided.js';
import * as EXAM from '../js/core/exam.js';
import * as EXREC from '../js/core/exam-record.js';
import { demoSteps, examView } from '../js/core/exam-run.js';
import { MOTORS, motorIds } from '../js/core/plant.js';
import { ALARMS } from '../js/core/alarms.js';
import { FAULTS } from '../js/core/faults.js';
import { RELEASE } from '../js/core/version.js';
import { ocTripTime } from '../js/models/electrical.js';
import { AC } from '../js/models/hvac.js';
import { DW, levelAtCutOut } from '../js/models/domestic.js';
import { PRV } from '../js/models/provision.js';
import { SEP, interfaceR, discFor, discOf } from '../js/models/separator.js';
import { CMP, interstage, tComp, xSat, xAmb } from '../js/models/compressor.js';
import { FWG, bpe } from '../js/models/fwg.js';
import { BLR, o2Dry } from '../js/models/boiler.js';
import { SG, waterTorque, gearK } from '../js/models/steering.js';
import { HPS, hpsDemand, accOil } from '../js/models/hps.js';
import { ME, TCM, tcPic, tcDesignFlow, tcSurgeX, tcEtaMap } from '../js/models/mainengine.js';
import { CC } from '../js/models/cooling.js';
import { FW, rhoF, drumLevel } from '../js/models/feedwater.js';
import { LS, pumpSlip, sumpVolume } from '../js/models/losys.js';
import { JW, staticP, tankVolume, massAtLevel } from '../js/models/jacket.js';
import { FS, pumpLeak } from '../js/models/fosys.js';
import { SA, thetaOf, torqueSum, TORQUE_MEAN } from '../js/models/startair.js';
import { EG } from '../js/models/economiser.js';
import { BLG } from '../js/models/bilge.js';
import { tAdiabatic } from '../js/models/air.js';
import { OW } from '../js/models/owsep.js';
import { CA } from '../js/models/ctlair.js';
import { EMG } from '../js/models/emgen.js';
import { INC, waterInOil } from '../js/models/incin.js';
import { STP } from '../js/models/sewage.js';
import { ERF, co2Mass, co2Final } from '../js/models/erfire.js';
import { ERV } from '../js/models/ervent.js';
import { FM, jetFlow, pumpHead, qCavitation, suctionLift, primeTime, barOf } from '../js/models/firemain.js';
import { SFT, seaPressure, oilPressure, tankInUse } from '../js/models/shaft.js';
import { hfg, CP_W } from '../js/core/props.js';
import { pSat, CP_SW } from '../js/core/props.js';
import { fuelSums, fuelOnBoard, ciiRating } from '../js/models/voyage.js';
import { SHIP, hullFactors, trimOpt } from '../js/models/ship.js';

import { CH } from '../js/models/cargohyd.js';
import { DK } from '../js/models/deckmach.js';
import { FOAM } from '../js/models/foam.js';
import { DGA, dgStandbyBlock } from '../js/models/dgaux.js';
import { DGF } from '../js/models/dgfuel.js';
import { MOP, pmaxDeviation } from '../js/models/mop.js';
import { PROGRAMMES, checkProgramme, validateTraining, groupProgress, courseRecord, resultKey } from '../js/core/training.js';
import { DGE } from '../js/models/electrical.js';
import { reportsOwed, ringUp } from '../js/models/comms.js';
import { THING, THINGS, frontOf, walkTime } from '../js/models/arrange.js';
import { SENSES, SIGN_OF, gaugesAt, glassAt, signsAt } from '../js/models/senses.js';
import { AREAS, lastSheet, roundWords } from '../js/models/round.js';
const ic = (name) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${name}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
const alarm = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const T = [];
const test = (id, ref, title, procedure, criterion, why, run) => T.push({ id, ref, title, procedure, criterion, why, run });

// ------------------------------------------------------------------ Table 4-3 physical realism
test('P-01', 'Table 4-3 item 1.1.1, 1.1.5', 'Simulated machinery of a low-speed diesel plant',
  'Inspect the plant model for each main component the standard lists for a low-speed engine installation.',
  'Every listed component is present as an operable, dynamically modelled system. Fuel gas supply and exhaust gas cleaning are not applicable to this vessel (conventional fuel, Tier II engine).',
  'The list in item 1.1.1 defines the minimum scope of the simulated engine room.',
  () => {
    const s = ic('sea').s, m = MOTORS;
    const have = {
      'main engine with turbocharger': s.me.cyl.length === 6 && s.me.tcRpm > 1000, 'three diesel generators (two required)': s.el.gen.length >= 2, 'LO separator': !!m.lopur, 'steering gear': !!m.sgp1 && !!m.sgp2,
      'fire pumps': !!m.firep && !!m.efp, 'shaft generator': !!s.el.sg, 'cooling water and fresh water generator': !!s.fwg && !!s.lt && !!s.ht, 'turbo generator': !!s.el.tg, 'bunkering system': !!s.bk,
      'settling and service tanks': !!s.fo.sett && !!s.fo.serv, 'two HFO separators': s.fo.pur.length === 2, 'diesel oil separator': !!m.dpur, 'oil-fired boiler and exhaust gas economiser': !!s.stm.brn && s.stm.egeQ !== undefined,
      'two starting air compressors': !!m.mac1 && !!m.mac2, 'HFO / MDO supply to main and auxiliary engines': s.fo.sel !== undefined && s.fo.dgSel !== undefined, 'engine room ventilation': !!m.erf1 && !!m.erf2,
      'bilge system and oily water separator': !!s.blg && !!m.owsp, 'stern tube system': !!m.stlo && s.lo.tStern !== undefined, 'deck machinery hydraulics': !!s.deck, 'ballast system with water treatment': !!s.bal && !!m.bwts,
      'sewage treatment plant': !!s.wst && !!m.sewb, 'water mist system': !!m.wmp, 'incinerator': !!s.wst.inc,
    };
    const miss = Object.keys(have).filter((k) => !have[k]);
    return { pass: !miss.length, obs: `${Object.keys(have).length - miss.length} of ${Object.keys(have).length} systems present${miss.length ? '; missing: ' + miss.join(', ') : ''}; ${Object.keys(m).length} motor starters` };
  });

test('P-02', 'Table 4-3 item 1.1.1; [1.8.4.3] guidance', 'Start-up from dead ship to full sea speed',
  'From the cold-ship condition follow the operating procedures: emergency generator, starting air, diesel generator, cooling, steam, fuel, lubrication, main engine start, then DEAD SLOW to NAV. FULL.',
  'Main engine at 115 ± 3 rpm, switchboard live, no active shut-down or slow-down, not more than 3 active alarms after 15 minutes at full speed.',
  'The standard asks the programme to exercise the simulator "from start-up to full operation like in a sea trial".',
  () => {
    const sim = new Sim(); for (const k of ['power', 'steam', 'auxiliaries', 'standby']) STAGES[k](sim);
    until(sim, (x) => x.mec.blocked.length === 0, 120);
    for (const i of [5, 6, 7, 8]) { sim.bridge(i); sim.telegraph(i); sim.run(240); }
    sim.bridge(9); sim.telegraph(9); sim.run(1500);
    const s = sim.s;
    return { pass: Math.abs(s.me.rpm - 115) < 3 && s.el.bus.live && !s.mec.sd && !s.mec.sld && s.al.n <= 3, obs: `${f1(s.me.rpm)} rpm, ${f1(s.me.load)} % load, ${f1(s.ship.kn)} kn after ${Math.round(s.t / 60)} min; ${s.al.n} active alarm(s)` };
  });

test('P-03', 'Table 4-3 item 1.1.1 (operation from engine room, control room and bridge), 1.1.9', 'Main engine control positions',
  'At sea in bridge control order HALF AHEAD from the bridge. Transfer to the control room and order FULL AHEAD with the ECR lever. Transfer to local control and set the fuel index at the engine side.',
  'The engine follows the bridge order (65 ± 4 rpm), then the ECR lever (85 ± 4 rpm), then the local fuel index (speed changes by more than 5 rpm).',
  'The three control positions and the transfer between them are named in item 1.1.1.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.set('mec.loc', 'bridge', 'Control position'); sim.bridge(7); sim.run(500); const a = s.me.rpm;
    sim.set('mec.loc', 'ecr', 'Control position'); sim.bridge(8); sim.telegraph(8); sim.run(300); const b = s.me.rpm;
    sim.set('mec.localIdx', s.me.idx - 8, 'Local fuel index'); sim.set('mec.loc', 'local', 'Control position'); sim.run(200); const c = sim.s.me.rpm;
    return { pass: Math.abs(a - 65) < 4 && Math.abs(b - 85) < 4 && Math.abs(c - b) > 5, obs: `bridge ${f1(a)} rpm, control room ${f1(b)} rpm, local ${f1(c)} rpm` };
  });

test('P-04', 'Table 4-3 item 1.1.11', 'Power management: remote start, synchronising, priority, load-dependent start and stop',
  'With one generator on the board select DG3 as first stand-by and add 420 kW of load. Remove the load again.',
  'The power management starts DG3 (not DG2), synchronises it without a trip, shares the load within 10 %, and stops a set again after the load has gone.',
  'Remote start/stop, connect/disconnect and automatic and priority selection are listed commands of item 1.1.11.',
  () => {
    const sim = ic('sea'), s = sim.s, g = s.el.gen; g[2].prio = 1; g[0].prio = 2; g[1].prio = 3;
    sim.fault('el_extra_load', 0.7); sim.run(90);
    const on = g.map((x) => x.cb), share = Math.abs(g[0].p - g[2].p) / 900;
    sim.fault('el_extra_load', 0); sim.run(400);
    return { pass: on[2] && !on[1] && share < 0.1 && nGen(s) === 1 && !g.some((x) => x.trip), obs: `on line after load step: DG${on.map((c, i) => (c ? i + 1 : '')).join('')}, load difference ${f1(share * 100)} %; after load removal ${nGen(s)} set on line` };
  });

test('P-05', 'Table 4-3 item 1.1.11', 'Load sharing modes and constant frequency',
  'Two generators on the board at about 700 kW. Select isochronous, asymmetric and droop sharing in turn and let the plant settle.',
  'Isochronous: 60.0 ± 0.1 Hz and equal load (± 5 %). Asymmetric: first-priority set between 70 and 85 % load at 60.0 ± 0.1 Hz. Droop: frequency settles below the no-load setting in proportion to load.',
  'Constant frequency mode and different control modes of load sharing are listed in item 1.1.11.',
  () => {
    const sim = ic('sea'), s = sim.s, g = s.el.gen; sim.set('el.pms.minGens', 2, 'Minimum generators'); sim.fault('el_extra_load', 0.9); sim.run(240);
    const iso = [s.el.bus.f, Math.abs(g[0].p - g[1].p) / 900];
    sim.set('el.pms.share', 'asym', 'Sharing'); sim.run(400); const lead = g[0].p / 900, fa = s.el.bus.f;
    sim.set('el.pms.share', 'droop', 'Sharing'); sim.fault('el_extra_load', 0.2); sim.run(120); const fd1 = s.el.bus.f; sim.fault('el_extra_load', 1.0); sim.run(120); const fd2 = s.el.bus.f;
    return { pass: Math.abs(iso[0] - 60) < 0.1 && iso[1] < 0.05 && lead > 0.7 && lead < 0.85 && Math.abs(fa - 60) < 0.1 && fd2 < fd1 - 0.15, obs: `isochronous ${f2(iso[0])} Hz, load difference ${f1(iso[1] * 100)} %; asymmetric lead set ${f1(lead * 100)} % at ${f2(fa)} Hz; droop ${f2(fd1)} → ${f2(fd2)} Hz with rising load` };
  });

test('P-06', 'Table 4-3 item 1.1.11 (non-essential systems trip)', 'Preferential trip',
  'One generator on the board with the power management in manual. Add load until the generator current exceeds 100 %.',
  'Non-essential group 1 trips before group 2, both before the generator breaker; the bus stays alive.',
  'Protects the supply to essential consumers; listed command of item 1.1.11.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.set('el.pms.auto', 0, 'PMS manual'); sim.fault('el_extra_load', 1.0);
    let t1 = 0, t2 = 0; for (let i = 0; i < 600 && !(t1 && t2); i++) { sim.run(0.1); if (!s.el.ne1 && !t1) t1 = s.t; if (!s.el.ne2 && !t2) t2 = s.t; }
    return { pass: t1 > 0 && (t2 === 0 || t2 > t1) && s.el.bus.live, obs: `group 1 tripped${t2 ? ', group 2 ' + f1(t2 - t1) + ' s later' : ', group 2 not needed'}; bus ${s.el.bus.live ? 'alive at ' + f2(s.el.bus.f) + ' Hz' : 'DEAD'}` };
  });

test('P-07', 'Table 4-3 item 1.1.11 (operations for shaft generator), 1.1.13', 'Shaft generator and turbo generator sections',
  'At NAV. FULL connect the shaft generator, stop the diesel generators, start and connect the turbo generator. Then order HALF AHEAD.',
  'Shaft generator carries the switchboard at 60.0 ± 0.2 Hz with no diesel generator; the turbo generator delivers power in pressure control; on the speed reduction a diesel generator is on the board before the shaft generator is disconnected: no black-out.',
  'Shaft and turbo generator sections of the main switchboard are required by item 1.1.13.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.sgen('on'); sim.sgen('close'); sim.run(120); for (let i = 0; i < 3; i++) if (s.el.gen[i].cb) sim.gen(i, 'stop'); sim.run(200);
    const alone = s.el.sg.cb && nGen(s) === 0, f = s.el.bus.f;
    sim.motor('tgvp', 'start'); sim.motor('tglo', 'start'); sim.valve('tgStm', 1); until(sim, (x) => x.el.tg.tCas > 112 && x.el.tg.vac < 0.2, 1500, 2);
    const r = sim.tgen('start'); until(sim, (x) => x.el.tg.phase === 'run', 300); sim.valve('tgDrain', 0); sim.tgen('close'); sim.run(600); const ptg = s.el.tg.p;
    const bo = s.el.boCount; sim.bridge(7); sim.telegraph(7); sim.run(500);
    return { pass: alone && Math.abs(f - 60) < 0.2 && !r && ptg > 20 && s.el.boCount === bo && nGen(s) >= 1 && !s.el.sg.cb && !s.el.sg.trip, obs: `shaft generator alone at ${f2(f)} Hz; turbo generator ${f1(ptg)} kW; after HALF AHEAD: ${nGen(s)} diesel generator(s), shaft generator ${s.el.sg.cb ? 'still connected' : 'disconnected'}, black-outs ${s.el.boCount - bo}` };
  });

test('P-08', 'Table 4-3 item 1.1.13 (emergency generator section)', 'Black-out and emergency generator',
  'At sea with the power management in manual, trip the running generator.',
  'The emergency generator starts and feeds the emergency switchboard within 45 s (SOLAS II-1/42); main engine shuts down on loss of auxiliaries; after PMS AUTO the stand-by set restores the main switchboard and the essential pumps restart in sequence.',
  'The emergency generator section is part of the switchboard in item 1.1.13; the 45 s limit is the statutory one.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.set('el.pms.auto', 0, 'PMS'); const t0 = s.t; sim.fault('dg_trip1', 1);
    let te = 0; for (let i = 0; i < 900 && !te; i++) { sim.run(0.1); if (s.el.esb.src === 'edg') te = s.t - t0; }
    sim.fault('dg_trip1', 0); sim.set('el.pms.auto', 1, 'PMS'); sim.run(120);
    return { pass: te > 0 && te < 45 && s.el.bus.live && s.m.lop1.on + s.m.lop2.on > 0 && s.m.swp1.on + s.m.swp2.on > 0, obs: `emergency switchboard fed after ${f1(te)} s; main bus ${s.el.bus.live ? 'restored' : 'dead'}; LO and SW pumps ${s.m.lop1.on + s.m.lop2.on > 0 ? 'restarted' : 'NOT restarted'}` };
  });

test('P-09', 'Table 4-3 items 1.1.7, 1.1.16, 1.1.18', 'Alarm system, alarm log and event log',
  'Inject an overload trip of the running main LO pump, acknowledge the alarm, remove the malfunction and reset the starter.',
  'The alarm is raised unacknowledged with the horn, the stand-by pump start is recorded as an event, the alarm changes to acknowledged, and the return to normal is logged.',
  'A typical shipboard alarm system with a log is required for all classes.',
  () => {
    const sim = ic('sea'), s = sim.s, id = s.m.lop1.on ? 'lop1' : 'lop2', tag = 'TRIP-' + id.toUpperCase(); sim.fault('trip_' + id, 1); sim.run(8);
    const st = s.al.st[tag], raised = st.a && !st.k && s.al.horn, sb = s.m.lop1.on + s.m.lop2.on; sim.ack(); const acked = st.k === 1 && !s.al.horn;
    sim.fault('trip_' + id, 0); sim.motor(id, 'reset'); sim.run(5);
    const log = s.log.map((l) => l.x);
    return { pass: !!raised && acked && sb === 1 && !st.a && log.some((x) => x.startsWith('ALARM  ' + tag)) && log.some((x) => x.startsWith('NORMAL ' + tag)) && log.some((x) => /acknowledged/.test(x)) && log.some((x) => /Stand-by start/.test(x)), obs: `${tag} raised with horn, stand-by pump started automatically, acknowledged, returned to normal; all four events in the log with time; ${ALARMS.length} alarm points configured` };
  });

test('P-10', 'Table 4-3 item 1.1.1 (ballast control system with water treatment)', 'Ballasting through the treatment plant',
  'In port start the treatment plant, line up sea suction to No.1 port wing tank and run one pump for 20 minutes. Repeat for one minute with the by-pass open.',
  'About 180–220 m³ are taken (one pump at the flow the dose allows in harbour water), all recorded as treated; the list changes to port; by-passed water is recorded as untreated and raises the by-pass alarm.',
  'Shows the hydraulic, treatment and hydrostatic parts of the ballast model working together.',
  () => {
    const sim = ic('inport'), s = sim.s; sim.motor('bwts', 'start'); sim.run(150); for (const v of ['balSea', 'balDis', 'bal_w1p']) sim.valve(v, 1); sim.motor('bap1', 'start');
    const v0 = s.bal.t.w1p, h0 = s.bal.heel; sim.run(1200); const dv = s.bal.t.w1p - v0, un = s.bal.untreated, dh = s.bal.heel - h0;
    sim.valve('balByp', 1); sim.run(60);
    return { pass: dv > 180 && dv < 220 && un < 2 && dh < -0.3 && s.bal.untreated > un + 5 && alarm(s, 'BWTS-BYP'), obs: `${f1(dv)} m³ in 20 min, untreated ${f1(un)} m³, list changed by ${f2(dh)}°; by-pass: ${f1(s.bal.untreated - un)} m³ untreated, alarm ${alarm(s, 'BWTS-BYP') ? 'raised' : 'missing'}` };
  });

test('P-11', 'Table 4-3 item 1.1.1 (fuel oil bunkering system)', 'Bunkering and overflow protection',
  'In port connect the hose, open the manifold and port filling valve, receive at 200 m³/h. Then close the filling valve against the running barge pump.',
  'The port tank rises at the ordered rate (± 10 %); with the line shut the manifold pressure alarm is raised and the relief flow goes to the overflow tank.',
  'Demonstrates normal operation and the consequence of the classic bunkering error.',
  () => {
    const sim = ic('inport'), s = sim.s; s.fo.bunkP.vol = 200; sim.bunker('connect'); sim.valve('bkMan', 1); sim.valve('bkP', 1); sim.bunker('rate', 200); sim.run(120);
    const v0 = s.fo.bunkP.vol; sim.run(360); const rate = (s.fo.bunkP.vol - v0) * 10, o0 = s.fo.ovf;
    sim.valve('bkP', 0); sim.run(30);
    return { pass: Math.abs(rate - 200) < 20 && alarm(s, 'BK-PH') && s.fo.ovf > o0 + 1, obs: `tank filling at ${f1(rate)} m³/h; line shut: manifold ${f1(s.bk.pLine)} bar, alarm ${alarm(s, 'BK-PH') ? 'raised' : 'missing'}, ${f1(s.fo.ovf - o0)} m³ to the overflow tank` };
  });

test('P-12', 'Table 4-3 item 1.1.1 (fire pump, water mist, bilge and oily water treatment, steering gear, sewage, incinerator, deck machinery)', 'Auxiliary systems function',
  'Start the fire pump; start a small purifier-room fire and release the local water mist; run the oily water separator with a failed separator; give 20° helm; run the windlass on one hydraulic pump.',
  'Fire main above 7 bar; fire extinguished by the mist; no overboard discharge above 15 ppm; rudder reaches 20° ± 1°; hydraulic pressure-low alarm with one pump on the windlass.',
  'One functional check per auxiliary system named in item 1.1.1.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.motor('firep', 'start'); sim.run(20); const fm = s.fire.fmP;
    sim.fault('fire_er', 1); sim.run(20); sim.set('fire.mist', 1, 'Water mist'); const r = until(sim, (x) => x.fire.out === 1 || x.fire.er <= 0, 600); const out = s.fire.er <= 0;
    sim.fault('ows_fail', 1); sim.motor('owsp', 'start'); sim.valve('owsOvb', 1); sim.run(60); const o0 = s.blg.ovb; sim.run(300); const ovb = s.blg.ovb - o0, ppm = s.blg.ppm;
    sim.set('sg.src', 'helm', 'Steering'); sim.set('sg.helm', 20, 'Helm'); sim.run(40); const rud = s.sg.rudder; sim.set('sg.helm', 0, 'Helm'); sim.set('sg.src', 'auto', 'Steering');
    sim.motor('dhp1', 'start'); sim.set('deck.op', 'anchor', 'Deck'); sim.run(20);
    return { pass: fm > 7 && out && ovb < 0.001 && ppm > 15 && Math.abs(rud - 20) < 1 && alarm(s, 'DECK-HYD-PL'), obs: `fire main ${f1(fm)} bar; fire out after ${Math.round(r)} s of mist; separator at ${f1(ppm)} ppm discharged ${f2(ovb)} m³; rudder ${f1(rud)}°; deck hydraulics ${f1(s.deck.p)} bar with alarm` };
  });


test('P-13', 'Table 4-3 item 1.1.1 (systems for NOx and SOx reduction: scrubber, SCR reactor)', 'Exhaust gas cleaning and emission monitoring',
  'At NAV. FULL on high-sulphur fuel: by-pass the scrubber, then run it on one and on two wash water pumps. Engage the SCR reactor with urea dosing in automatic and wait for the catalyst temperature. Stop the wash water with gas passing.',
  'SO2/CO2 ratio: above 21.7 by-passed with the alarm for the sea area, below 21.7 on one pump, below 4.3 on two pumps; discharge pH not below 6.5. Dosing is blocked below 310 °C and afterwards brings NOx from the Tier II level to 3.4 g/kWh or less; scavenge pressure dips while the reactor warms up. A dry scrubber by-passes itself on high outlet temperature.',
  'Limits of MARPOL Annex VI regulations 13 and 14 and the scrubber guidelines (ratio 43.3 x % sulphur). The interlocks are those of real installations.',
  () => {
    const sim = ic('sea'), s = sim.s, g = s.egc;
    sim.set('egc.damper', 0); sim.run(240); const r0 = g.ratio, a0 = alarm(s, 'EGC-SO2');
    sim.set('egc.damper', 1); sim.run(300); const r1 = g.ratio, ph1 = g.pH;
    sim.motor('scrp2', 'start'); sim.run(300); const r2 = g.ratio;
    const n0 = g.nox, p0 = s.me.pScav;
    sim.set('egc.scrOn', 1); sim.motor('urp', 'start'); sim.set('egc.doseAuto', 1); sim.run(300); const blocked = g.dose === 0 && g.tCat < 310, p1 = s.me.pScav;
    let guard = 0; while ((g.tCat < 320 || g.nox > 3.4) && guard++ < 400) sim.run(10); const n1 = g.nox, tWarm = guard * 10 + 300;
    sim.motor('scrp1', 'stop'); sim.motor('scrp2', 'stop'); sim.run(200); const trip = !!g.trip && !g.damper && alarm(s, 'EGC-TRIP');
    const ok = r0 > 21.7 && a0 && r1 < 21.7 && r1 > 4.3 && r2 < 4.3 && ph1 >= 6.5 && n0 > 10 && blocked && p1 < p0 - 0.05 && n1 <= 3.4 && trip;
    return { pass: ok, obs: `ratio ${f1(r0)} by-passed (alarm ${a0 ? 'raised' : 'MISSING'}), ${f1(r1)} on one pump (pH ${f2(ph1)}), ${f1(r2)} on two pumps; NOx ${f1(n0)} g/kWh, dosing blocked while cold, scavenge pressure ${f2(p0 - 1.013)}→${f2(p1 - 1.013)} bar during warm-up, ${f1(n1)} g/kWh after ${Math.round(tWarm / 60)} min; dry scrubber ${trip ? 'by-passed itself with alarm' : 'DID NOT TRIP'}` };
  });


test('P-14', 'Table 4-3 items 1.1.8 and 1.1.19 (required for class A and B; provided in addition)', 'Unattended machinery space functions and dead-man alarm',
  'At sea: check the readiness list for UMS, transfer engine control to the bridge, put the local water mist release to AUTOMATIC and select UMS. Trip the running main LO pump and leave the alarm unacknowledged, then acknowledge. Separately switch the dead-man alarm on and do not reset it.',
  'UMS is refused while a condition is missing and accepted when all are met. The unacknowledged alarm calls all engineers after three minutes; acknowledging starts the dead-man timer. The dead-man timer warns after 27 minutes and alarms after 30 minutes.',
  'Functions required by the class rules for periodically unattended machinery spaces; times as commonly set on board.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.ack();
    const r0 = umsReady(s); sim.set('mec.loc', 'bridge'); sim.set('wm.auto', 1); const r1 = umsReady(s); sim.set('watch.ums', 1);
    sim.fault('trip_lop1', 1); sim.run(150); const early = alarm(s, 'WATCH-CALL'); sim.run(60); const called = alarm(s, 'WATCH-CALL');
    sim.ack(); sim.run(2); const dmAuto = s.watch.dm === 1;
    sim.set('watch.dmT', 0); sim.run(1700); const warn = s.watch.warn === 1 && !alarm(s, 'WATCH-DM'); sim.run(120); const dm = alarm(s, 'WATCH-DM');
    return { pass: r0.length > 0 && r1.length === 0 && !early && called && dmAuto && warn && dm, obs: `not ready with engine control in the control room ("${r0.join('; ')}"), ready on bridge control; engineers called ${called && !early ? 'after 3 min' : 'WRONG'}; dead-man timer started by the acknowledgement: ${dmAuto ? 'yes' : 'NO'}; warning at 27 min: ${warn ? 'yes' : 'NO'}; alarm at 30 min: ${dm ? 'yes' : 'NO'}` };
  });

test('P-15', 'Table 4-4 section 2.2 (electro-technical items, class S; provided in addition)', 'Electrical protection, insulation monitoring and test facilities',
  'At sea: put an earth fault on a running pump motor; try the insulation tester on it while it runs, change over to the stand-by pump, isolate and test. Rack the breaker of a stand-by generator to TEST and inject 10 % reverse power and 150 % current into its protection relay. Switch the 24 V DC battery charger off for two minutes. Test the alarm channel of the main lubricating oil pressure.',
  'The insulation monitor alarms without anything tripping and the reading recovers when the faulty motor is taken off. The tester refuses the live circuit and shows the fault on the isolated one. The relay trips after its set time for reverse power and within 10 % of the calculated time for overcurrent. The battery carries the control load, the charger failure alarm comes and the test is recorded. The channel test gives the alarm without slowing the engine down.',
  'Earth fault tracing on an unearthed system, safe insulation testing, proving of protection relays and of the battery supply are routine electrical tests on board; each must behave as the real equipment does, including the refusal of unsafe actions.',
  () => {
    const sim = ic('sea'), s = sim.s; sim.run(30);
    sim.fault('ef_ltp1', 0.75); sim.run(15); const low = s.ins.r450, efAl = alarm(s, 'EL-EF450') && s.m.ltp1.on && s.el.bus.live;
    const megger = (id) => { sim.set('ins.mg.sel', id, null); sim.set('ins.mg.cmd', 'test', 'Insulation test'); sim.run(1); };
    megger('ltp1'); const refused = !s.ins.mg.on && s.ins.unsafe === 1;
    sim.motor('ltp2', 'start'); sim.run(8); sim.motor('ltp1', 'stop'); sim.run(12); const back = s.ins.r450, cleared = !alarm(s, 'EL-EF450');
    sim.set('m.ltp1.iso', 1, 'isolated'); megger('ltp1'); sim.run(62); const rd = s.ins.tested.ltp1;
    const inject = (fn, val) => { sim.set('el.rt.gen', 2, null); sim.set('el.rt.fn', fn, null); sim.set('el.rt.val', val, null); sim.set('el.rt.cmd', 'start', 'Relay test'); sim.run(1); until(sim, (x) => !x.el.rt.on, 320, 0.1); return s.el.rt.done['3' + fn]; };
    sim.set('el.gen.2.test', 1, 'TEST position'); const rp = inject('rp', 10), oc = inject('oc', 150), calc = ocTripTime(1.5, s.el.gen[2].set); sim.set('el.gen.2.test', 0, 'SERVICE position');
    sim.set('el.chg', 0, 'charger OFF'); sim.run(130); const v = s.el.v24, chg = alarm(s, 'EL-CHG'); sim.set('el.chg', 1, 'charger ON'); sim.run(5); const bt = s.el.btest;
    sim.set('al.testT', 0, null); sim.set('al.test', 'ME-LO-PL', 'Alarm channel test'); sim.run(12); const ch = alarm(s, 'ME-LO-PL'); sim.run(40);
    const pass = efAl && low < 0.1 && refused && back > 1.5 && cleared && !!rd && rd.r < 0.1 && s.ins.unsafe === 1 && rp && rp.trip === 1 && Math.abs(rp.t - 5) < 0.5 && oc && oc.trip === 1 && Math.abs(oc.t - calc) < 0.1 * calc
      && chg && v > 23.5 && bt && bt.t >= 120 && s.el.ctl24 === 1 && ch && !s.mec.sld && !s.mec.sd && s.me.rpm > 105;
    return { pass: !!pass, obs: `450 V insulation ${(low * 1000).toFixed(0)} kΩ with alarm, nothing tripped; tester refused the running motor; ${f2(back)} MΩ after the change-over; isolated motor measured ${rd ? (rd.r * 1000).toFixed(0) : '?'} kΩ; reverse power trip after ${rp ? f1(rp.t) : '?'} s (set 5 s); overcurrent trip after ${oc ? f1(oc.t) : '?'} s (calculated ${f1(calc)} s); battery ${f1(v)} V after ${bt ? bt.t : '?'} s with charger failure alarm; channel test alarm ${ch ? 'given' : 'MISSING'}, engine at ${s.me.rpm.toFixed(0)} rpm` };
  });

test('P-16', 'Table 4-3 item 1.1.1 (operation from engine room, control room and bridge), 1.1.9', 'Remote control failure: manoeuvring at the local stand, wrong-way and barred speed range alarms',
  'Manoeuvring at SLOW AHEAD in control room control: fail the remote control and order DEAD SLOW AHEAD. Take the engine over at the local stand with the fuel lever at the present index, try to change back to the control room, reduce to dead slow, stop. Order DEAD SLOW ASTERN and start on air with the reversing lever left at AHEAD, then correct it and start astern. Stop, start ahead and run at about 55 rpm for one minute.',
  'With the remote control failed the alarm comes and the engine keeps its speed although the lever is moved. The local stand takes over within 6 rpm; the alarm stands and the change back to the control room is refused until the repair. The local stand holds 35 ± 5 rpm ahead and astern. The start the wrong way gives the WRONG WAY alarm within 5 s; it clears when the direction is corrected. Running between 52 and 60 rpm gives the barred speed range alarm. No shut-down.',
  'Item 1.1.9 asks for the command functions and status indication normally found on board. Manoeuvring by telegraph at the local stand is the fallback of every remote control system, and the wrong-way alarm is the protection against its classic mistake.',
  () => {
    const sim = ic('standby'), s = sim.s, fuel = (x) => sim.set('mec.localIdx', x, 'Local fuel lever'), air = () => { sim.set('mec.localStart', 4, 'Local start air'); sim.run(2.5); };
    sim.bridge(6); sim.telegraph(6); sim.run(240); const a = s.me.rpm;
    sim.fault('me_rc_fail', 1); sim.bridge(5); sim.telegraph(5); sim.run(60); const b = s.me.rpm, rc = alarm(s, 'ME-RC-FAIL');
    fuel(Math.round(s.me.idx)); sim.set('mec.localDir', 1, 'Local reversing lever AHEAD'); sim.set('mec.loc', 'local', 'Control position'); sim.run(15); const c = s.me.rpm;
    sim.set('mec.loc', 'ecr', 'Control position'); sim.run(2); const refused = s.mec.loc === 'local' && alarm(s, 'ME-RC-FAIL');
    fuel(11); sim.run(150); const d = s.me.rpm;
    sim.bridge(4); sim.telegraph(4); fuel(0); sim.run(60); const e = s.me.rpm;
    sim.bridge(3); sim.telegraph(3); air(); fuel(28); sim.run(2.5); const ww = alarm(s, 'ME-WRONGWAY'), wrpm = s.me.rpm;
    fuel(0); sim.run(40); sim.set('mec.localDir', -1, 'Local reversing lever ASTERN'); air(); fuel(28); sim.run(6); fuel(17); sim.run(120); const f = s.me.rpm, ww2 = alarm(s, 'ME-WRONGWAY');
    sim.bridge(4); sim.telegraph(4); fuel(0); sim.run(60);
    sim.bridge(6); sim.telegraph(6); sim.set('mec.localDir', 1, 'Local reversing lever AHEAD'); air(); fuel(28); sim.run(96); const g = s.me.rpm, bar = alarm(s, 'ME-BARRED');
    const pass = Math.abs(a - 50) < 3 && rc && Math.abs(b - a) < 3 && Math.abs(c - b) < 6 && refused && Math.abs(d - 35) <= 5 && Math.abs(e) < 3 && ww && wrpm > 8 && !ww2 && Math.abs(f + 35) <= 5 && g > 52 && g < 60 && bar && !s.mec.sd && !s.mec.startFail;
    return { pass, obs: `remote control failed at ${f1(a)} rpm: alarm, ${f1(b)} rpm one minute after the order to reduce; local stand ${f1(c)} rpm at the change-over, change back ${refused ? 'refused with the alarm standing' : 'NOT refused'}, ${f1(d)} rpm dead slow, ${f1(Math.abs(e))} rpm stopped; wrong-way start (${f1(wrpm)} rpm ahead against an astern order): alarm ${ww ? 'given' : 'missing'}; astern ${f1(f)} rpm, alarm ${ww2 ? 'standing' : 'cleared'}; ${f1(g)} rpm for 90 s: barred range alarm ${bar ? 'given' : 'missing'}` };
  });

test('P-17', 'Table 4-3 item 1.1.1 (operation from engine room, control room and bridge), 1.1.11; Table 4-4 item 2.1.5', 'Generator engines: control at the engine, start interlocks, exhaust temperature of the cylinders',
  'At sea with one set on the board: put the stand-by set DG2 in LOCAL and try to start it from the switchboard. Trip the running set. Start DG2 at the engine, try to stop it from the switchboard, hand it over to REMOTE and synchronise it. On another plant: shut the starting air valve at the engine and try a start; switch the pre-lubricating pump off and try a remote start; start at the engine and press the emergency stop. On a third plant: let the fuel valve of cylinder 3 of the running set drip.',
  'A set in LOCAL refuses the switchboard commands and is passed over by the power management, which restores the supply with the next set. The local start brings the engine to speed with the breaker open; after the hand-over the set is synchronised and takes load. A shut starting air valve blocks every start, missing pre-lubrication blocks the remote start only. The emergency stop shuts the engine down with a trip that must be reset. The dripping fuel valve raises the exhaust temperature of its cylinder by more than 50 °C above the mean and brings the deviation alarm after its delay of one minute while the other cylinders stay within 15 °C.',
  'Auxiliary engines are started at the engine after any work and handed over to the control room; the control position and the start interlocks must behave as on board, including the consequence that a set left in LOCAL is missing in a black-out. Exhaust temperatures of the individual cylinders are the first indication of the condition of an auxiliary engine.',
  () => {
    const a = ic('sea'), s = a.s; a.run(10);
    a.set('el.gen.1.loc', 1, 'DG2 LOCAL'); a.run(1); const r1 = a.gen(1, 'start'); a.run(10); const refused = /LOCAL/.test(r1) && s.el.gen[1].phase === 'stop';
    a.fault('dg_trip1', 1); a.run(40); const passed = s.el.gen[1].phase === 'stop' && s.el.gen[2].cb === 1 && s.el.bus.live === 1;
    const r2 = a.gen(1, 'lstart'); until(a, (x) => x.el.gen[1].phase === 'run' && x.el.gen[1].v > 0.95, 40, 1); a.run(20);
    const rpm = s.el.gen[1].n * 720, open = !s.el.gen[1].cb, r3 = a.gen(1, 'stop') || ''; a.run(3); const kept = /LOCAL/.test(r3) && s.el.gen[1].phase === 'run';
    a.set('el.gen.1.loc', 0, 'DG2 REMOTE'); a.gen(1, 'sync'); until(a, (x) => x.el.gen[1].cb, 120, 1); a.run(60); const kw = s.el.gen[1].p;
    const b = ic('sea'), q = b.s; b.run(10);
    b.set('el.gen.1.airV', 0, 'DG2 starting air valve shut'); const r4 = b.gen(1, 'start'); b.set('el.gen.1.airV', 1, 'open');
    b.set('el.gen.1.pl', 0, 'DG2 pre-lubricating pump OFF'); b.run(20); const p0 = q.el.gen[1].pLo, r5 = b.gen(1, 'start');
    b.set('el.gen.1.loc', 1, 'DG2 LOCAL'); const r6 = b.gen(1, 'lstart'); until(b, (x) => x.el.gen[1].phase === 'run', 30, 1); const dry = !r6 && q.el.gen[1].phase === 'run' && q.el.gen[1].lst === 2;
    b.gen(1, 'estop'); b.run(3); const es = /Emergency stop/.test(q.el.gen[1].trip) && q.el.gen[1].phase !== 'run' && alarm(q, 'DG2-TRIP') && /trip/.test(b.gen(1, 'lstart'));
    const c = ic('sea'), g = c.s.el.gen[0]; c.run(60); const c0 = g.cyl.slice();
    c.fault('dg_inj1', 0.8); let t = 0; while (!alarm(c.s, 'DG1-EXH-DEV') && t < 300) { c.run(1); t++; }
    const m = g.cyl.reduce((x, y) => x + y, 0) / g.cyl.length, others = Math.max(...g.cyl.map((x, i) => (i === 2 ? 0 : Math.abs(x - c0[i]))));
    const pass = refused && passed && !r2 && Math.abs(rpm - 720) < 15 && open && kept && kw > 50 && /starting air valve/.test(r4) && p0 < 0.1 && /pre-lubrication/.test(r5) && dry && es
      && alarm(c.s, 'DG1-EXH-DEV') && g.cyl[2] - m > 50 && others < 15 && c.s.el.bus.live === 1;
    return { pass: !!pass, obs: `LOCAL: switchboard start ${refused ? 'refused' : 'NOT refused'} ("${r1}"); running set tripped: ${passed ? 'supply restored by DG3, DG2 passed over' : 'NOT as expected'}; local start ${f1(rpm)} r/min, breaker open, switchboard stop ${kept ? 'refused' : 'NOT refused'}; after the hand-over ${f1(kw)} kW; air valve shut: "${r4}"; pump off ${f2(p0)} bar: "${r5}", local start ${dry ? 'possible and recorded as a start without pre-lubrication' : 'NOT as expected'}; emergency stop ${es ? 'trips, start refused before the reset' : 'NOT as expected'}; dripping fuel valve: cylinder 3 at ${f1(g.cyl[2])} °C, ${f1(g.cyl[2] - m)} °C above the mean, alarm after ${t} s, other cylinders changed by at most ${f1(others)} °C` };
  });

// ---- the second ship: two medium-speed engines, clutches, reduction gear, controllable-pitch propeller
/** The second ship in one of its conditions, with the alarms in the order of their first coming and the orders that were refused. */
const moon = (name) => {
  const sim = ic(name), s = sim.s, t0 = s.t, al = {}, refused = []; sim.onLog = (x, k) => { const m = k === 'alarm' && /^ALARM +(\S+)/.exec(x); if (m && !(m[1] in al)) al[m[1]] = s.t - t0; };
  const h = hands({ sim, wait: (c, t, d) => until(sim, c, t, d) }), P = h.P; h.P = (op, a, label) => { const why = P(op, a, label); if (why) refused.push(`${op} ${a ?? ''}: ${why}`); return why; };
  return { sim, s, al, refused, h, P: h.P, t: () => s.t - t0 };
};
test('P-18', 'Table 4-3 item 1.1.2', 'Simulated machinery of a plant with medium-speed engines, reduction gear and controllable-pitch propeller',
  'Load the second ship at sea. Look for each main component that the standard lists for an installation with medium- or high-speed engines: its motor starters, valves and measured values. Try to start a motor of the low-speed plant and to set a malfunction of its engine.',
  'Every listed component is present as an operable, dynamically modelled system of this ship, lubricating oil, cooling water and turbocharger once for each engine. Motor and malfunction of the other ship are refused.',
  'The list in item 1.1.2 defines the minimum scope of the simulated engine room of this type. Fuel gas supply is not fitted on this ship.',
  () => {
    const sim = ic('mssea'), s = sim.s, q = s.ms, m = Object.fromEntries(motorIds(s).map((k) => [k, 1])), all = (...l) => l.every((k) => m[k]); sim.run(5);
    const have = {
      'two main engines': q.e.length === 2 && q.e.every((e) => e.rpm > 700 && e.cyl.length === 9), 'turbocharger system of each engine': q.e.every((e) => e.tcRpm > 15000 && e.pr > 2) && q.a.every((a) => a.pTc > 1), 'lubricating oil system of each engine': all('mls1', 'mls2', 'mpl1', 'mpl2') && q.a.every((a) => a.p > 3.2 && a.lvl > 0.35),
      'fresh water cooling of each engine with preheating': all('mht1', 'mht2', 'php') && q.a.every((a) => a.pHt > 1.9 && a.tHt > 70), 'sea water cooling and central coolers': all('swp1', 'swp2', 'ltp1', 'ltp2') && !!s.lt, 'reduction gear with its oil system': q.g.p > 1.5 && m.glp, 'two clutches': q.g.cl.length === 2 && q.g.cl.every((c) => c.lock),
      'controllable-pitch propeller with its hydraulics': all('cph1', 'cph2') && q.cpp.pct > 80 && q.cpp.T > 0, 'auxiliary engines (two required)': s.el.gen.length >= 2, 'shaft generator': !!s.el.sg, 'fuel tanks': !!s.fo.sett && !!s.fo.serv, 'fuel separators': all('hpur1', 'hpur2', 'dpur'), 'fuel supply to main and auxiliary engines': all('fsp1', 'fsp2', 'fcp1', 'fcp2') && s.v.msFo1 === 1,
      'lubricating oil separator, for one sump at a time': !!m.lopur && s.v.msPur !== undefined, 'steam plant with boiler and economiser': !!s.stm.brn && s.stm.egeQ > 0, 'fresh water generator': !!s.fwg, 'bilge wells and oily water separator': !!s.blg && !!m.owsp, 'two starting air compressors': all('mac1', 'mac2'), 'steering gear': all('sgp1', 'sgp2'), 'fire pumps': all('firep', 'efp'),
      'power plant with switchboard and power management': !!s.el.bus.live && !!s.el.pms, 'deck machinery hydraulics': all('dhp1', 'dhp2') && !!s.deck, 'ballast system with water treatment': !!s.bal && !!m.bwts, 'sewage treatment': !!s.wst && !!m.sewb, 'water mist': !!m.wmp, 'engine room ventilation': all('erf1', 'erf2'), 'exhaust gas cleaning and catalyst': all('scrp1', 'scrp2', 'urp'), 'cameras (class A)': camsOf(s).length >= 8,
    };
    const miss = Object.keys(have).filter((k) => !have[k]), r1 = sim.motor('jwp1', 'start'), r2 = sim.fault('me_brg_wear', 1); sim.run(3);
    return { pass: !miss.length && /not fitted/.test(r1 || '') && !s.m.jwp1.on && /not fitted/.test(r2 || '') && !s.f.me_brg_wear, obs: `${Object.keys(have).length - miss.length} of ${Object.keys(have).length} systems present${miss.length ? '; missing: ' + miss.join(', ') : ''}; ${motorIds(s).length} motor starters; motor of the other ship: "${r1 || 'STARTED'}", malfunction of the other ship: "${r2 || 'SET'}"` };
  });

test('P-19', 'Table 4-3 item 1.1.2; [1.8.4.3] guidance', 'Medium-speed plant: from dead ship to full sea speed',
  'From the cold condition of the second ship follow its operating procedures: emergency generator, starting air, diesel generator, cooling, steam, fuel, preheating and pre-lubrication, pitch hydraulics. Start both engines and clutch them in one after the other, then DEAD SLOW to NAV. FULL.',
  'No engine can be started in the cold condition; the reasons are shown. After the preparations both are ready. Fifteen minutes after the sea speed is reached: shaft at 120 ± 2 r/min with a pitch above 92 %, the loads of the engines within 3 % of each other, no clutch slipping, switchboard live, no active shut-down or load reduction, not more than three alarms standing.',
  'The standard asks the programme to exercise the simulator "from start-up to full operation like in a sea trial"; for this ship type two engines have to be brought onto one shaft.',
  () => {
    const x = moon('mscold'), { sim, s } = x, no = sim.act('propulsion', 'start', 1, null) || ''; for (const k of ['power', 'steam', 'auxiliaries', 'standby']) STAGES_MS[k](sim);
    const ready = until(sim, (y) => y.ms.c.e.every((u) => u.ready), 600) >= 0, t1 = x.t() / 60; STAGES_MS.sea(sim); sim.run(900); const [a, b] = s.ms.e.map((e) => e.load);
    return { pass: !!no && ready && Math.abs(s.me.rpm - 120) < 2 && s.ms.cpp.pct > 92 && Math.abs(a - b) < 3 && s.ms.g.cl.every((c) => c.lock && c.slip < 0.1) && !!s.el.bus.live && !s.mec.sd && !s.mec.sld && s.al.n <= 3,
      obs: `cold: "${no || 'STARTED'}"; ready after ${f0(t1)} min; ${f1(s.me.rpm)} r/min, pitch ${f1(s.ms.cpp.pct)} %, engines ${f1(a)} and ${f1(b)} % load, ${f1(s.ship.kn)} kn after ${f0(x.t() / 60)} min; ${s.al.n} alarm(s) standing` };
  });

test('P-20', 'Table 4-3 items 1.1.2 and 1.1.9 (operation from engine room, control room and bridge)', 'Medium-speed plant: control positions for engines, clutches and propeller pitch',
  'At sea in bridge control order HALF AHEAD from the bridge. Transfer to the control room and order FULL AHEAD with the lever. Fail the remote control and order SLOW AHEAD. Take the pitch over at the oil distribution box and turn the blades by the manual valve to 55 %. Open the clutch of engine 2, take the engine over at its local stand, stop it there, start it there, bring it to the speed of the gear with the speed lever and clutch it in. Repair the remote control and give everything back to it.',
  'From bridge and control room the plant follows the combinator: pitch within 2 points, shaft speed within 2 r/min. With the remote control failed the alarm comes, and pitch and speed stay as they are although the lever is moved. The local stand moves the blades to 55 ± 3 %. Engine 2 stops, starts and comes back onto the shaft under local control with its share of the load (within 10 % of the other engine). Back under remote control the plant follows the lever again. No shut-down.',
  'The three control positions are named in the list of the plant; on this ship type engines, clutches and pitch have each a local stand, and the remote control fails to a safe state: thrust and speed remain.',
  () => {
    const x = moon('mssea'), { sim, s, P, al, refused } = x, k = s.ms.cpp, at = (i) => { const [p, n] = combinator('comb', i); return Math.abs(k.pct - p) < 2 && Math.abs(s.me.rpm - n) < 2; };
    sim.set('mec.loc', 'bridge', 'Control position'); sim.bridge(7); sim.run(600); const a = at(7), ta = `${f0(k.pct)} % at ${f0(s.me.rpm)} r/min`;
    sim.set('mec.loc', 'ecr', 'Control position'); sim.bridge(8); sim.telegraph(8); sim.run(600); const b = at(8), tb = `${f0(k.pct)} % at ${f0(s.me.rpm)} r/min`, p0 = k.pct, n0 = s.me.rpm;
    sim.fault('me_rc_fail', 1); sim.bridge(6); sim.telegraph(6); sim.run(120); const held = Math.abs(k.pct - p0) < 1 && Math.abs(s.me.rpm - n0) < 1 && alarm(s, 'PC-RC');
    P('ploc'); P('pv', -1); until(sim, () => k.pct <= 55, 120, 0.25); P('pv', 0); sim.run(60); const p1 = k.pct, c = Math.abs(p1 - 55) < 3;
    P('out', 2); until(sim, () => !s.ms.g.cl[1].cmd && s.ms.e[1].load < 12, 120, 1); P('loc', 2); P('stop', 2); const off = until(sim, () => s.ms.c.e[1].ph === 'stop' && s.ms.e[1].rpm < 1, 600, 1) >= 0; until(sim, () => s.ms.a[1].p > 0.3, 300, 1);
    P('start', 2); const on = until(sim, () => s.ms.c.e[1].ph === 'run', 120, 1) >= 0; sim.run(70); for (let n = 0; n < 40 && Math.abs(s.ms.e[1].rpm - s.ms.g.n * 360) > 6; n++) { P(s.ms.e[1].rpm < s.ms.g.n * 360 ? 'lup' : 'ldn', 2, null); sim.run(3); }
    const n2 = s.ms.e[1].rpm, ng = s.ms.g.n * 360; P('in', 2); const inn = until(sim, () => s.ms.g.cl[1].lock, 90, 1) >= 0; sim.run(120); const d = s.ms.e.map((e) => e.load), share = Math.abs(d[0] - d[1]);
    sim.fault('me_rc_fail', 0); P('loc', 2); P('ploc'); sim.run(600); const e = at(6), sd = Object.keys(al).filter((t) => /-SD$/.test(t));
    return { pass: a && b && held && c && off && on && inn && share < 10 && e && !sd.length && !refused.length, obs: `bridge HALF ${ta}; control room FULL ${tb}; remote control failed: ${held ? 'pitch and speed held, alarm' : 'NOT HELD'}; by hand at the box ${f1(p1)} %; engine 2 at its stand ${off ? 'stopped' : 'NOT STOPPED'}, ${on ? 'started' : 'NOT STARTED'}, ${f0(n2)} r/min beside ${f0(ng)} of the gear, clutched in${inn ? '' : ' NOT'}, loads ${f0(d[0])} and ${f0(d[1])} %; remote control repaired: SLOW ${f0(k.pct)} % at ${f0(s.me.rpm)} r/min${refused.length ? '; refused: ' + refused.join(' | ') : ''}${sd.length ? '; SHUT-DOWN ' + sd.join(' ') : ''}` };
  });

test('P-21', 'Table 4-3 items 1.1.2, 1.1.7 and 1.1.9', 'Medium-speed plant: loss of one engine, a slipping clutch, a crash stop',
  'Full away at sea, three times from the same condition. (a) Press the emergency stop of engine 1; note every second the load of engine 2. (b) Let the plates of clutch 1 wear out, after three minutes order FULL AHEAD. (c) Order FULL ASTERN from NAV. FULL; note every second the speed of the engines, the pitch and the speed of the ship.',
  '(a) The clutch of the stopped engine opens within three seconds, the switchboard stays live, the pitch is taken back so that engine 2 is not above 104 % for longer than 20 s, the ship sails on at more than 11 kn; the event counts as the loss of an engine, not as a stop of the propulsion. (b) The alarm of the slipping clutch comes within 30 s, the engine behind it takes less load and the other one is not overloaded; at FULL AHEAD the clutch holds again and both engines carry the same. (c) The blades stand astern within 50 s, the ship is at rest within ten minutes, no engine stalls or overspeeds and no clutch opens.',
  'A ship of this type is chosen because one engine can fail without the ship losing its propulsion; the overload of the engine left and the reversing of the thrust without reversing the engines are what its control system is for.',
  () => {
    const a = moon('mssea'); a.sim.run(5); a.P('estop', 1); a.sim.run(3); const open = !a.s.ms.g.cl[0].cmd && a.s.ms.g.cl[0].p < 3; let high = 0, top = 0; for (let i = 0; i < 900; i++) { a.sim.run(1); const l = a.s.ms.e[1].load; if (l > 104) high++; if (i > 20) top = Math.max(top, l); } const kn = a.s.ship.kn, pa = open && high <= 20 && kn > 11 && !!a.s.el.bus.live && a.s.mec.sld && !a.s.mec.sd;
    const b = moon('mssea'); b.sim.run(5); b.sim.fault('cl_slip1', 1); b.sim.run(180); const ts = b.al['M1-CL-SLIP'] - 5, sl = b.s.ms.g.cl[0].slip, [l1, l2] = b.s.ms.e.map((e) => e.load), pl = b.s.ms.g.cl[0].t; b.sim.bridge(8); b.sim.telegraph(8); b.sim.run(600); const [m1, m2] = b.s.ms.e.map((e) => e.load), pb = ts < 30 && sl > 0.4 && l1 < l2 - 15 && l2 <= 104 && b.s.ms.g.cl[0].slip < 0.1 && Math.abs(m1 - m2) < 3;
    const c = moon('mssea'); c.sim.run(5); let rev = 0, still = 0, lo = 999, hi = 0; const k0 = c.s.ship.kn; c.sim.bridge(0); c.sim.telegraph(0); for (let i = 1; i <= 900 && !still; i++) { c.sim.run(1); const n = c.s.ms.e.map((e) => e.rpm); lo = Math.min(lo, ...n); hi = Math.max(hi, ...n); if (!rev && c.s.ms.cpp.pct < -50) rev = i; if (c.s.ship.kn < 0.3) still = i; } const pc = rev && rev < 50 && still && still < 600 && lo > 400 && hi < 792 && c.s.ms.g.cl.every((q) => q.lock);
    return { pass: !!(pa && pb && pc), obs: `(a) clutch ${open ? 'open within 3 s' : 'NOT OPEN'}, engine 2 above 104 % for ${high} s, later up to ${f0(top)} %, ${f1(kn)} kn on one engine; (b) alarm after ${f0(ts)} s, slip ${f1(sl)} % with plates of ${f0(pl)} °C, loads ${f0(l1)} and ${f0(l2)} %; at FULL AHEAD slip ${f1(b.s.ms.g.cl[0].slip)} %, loads ${f0(m1)} and ${f0(m2)} %; (c) blades astern after ${rev} s, ${f1(k0)} kn to rest in ${f1(still / 60)} min, engines ${f0(lo)}–${f0(hi)} r/min` };
  });

// ------------------------------------------------------------------ Table 4-4 behavioural realism
test('B-01', 'Table 4-4 item 2.1.1', 'Dynamic behaviour and interaction between sub-systems',
  'At NAV. FULL stop both main sea water cooling pumps and observe the chain of consequences for 15 minutes; restart a pump.',
  'Sea water pressure alarm, then rising LT, lubricating oil and jacket water temperatures and scavenge air temperature, alarms in that order of process distance, automatic slow-down; recovery after the pump is restarted.',
  'One disturbance propagating through cooling, lubrication, the engine and its safety system shows the coupling of the sub-models.',
  () => {
    const sim = ic('sea'), s = sim.s, b = { lt: s.lt.tSup, lo: s.lo.tIn, jw: s.ht.tOut, sc: s.me.tScav };
    sim.motor('swp1', 'stop'); sim.motor('swp2', 'stop'); s.m.swp1.stby = 0; s.m.swp2.stby = 0; sim.run(900);
    const a = { lt: s.lt.tSup, lo: s.lo.tIn, jw: s.ht.tOut, sc: s.me.tScav }, sld = s.mec.sld || s.mec.sd, rpm = s.me.rpm;
    const order = ['SW-PL', 'LT-TH'].map((t) => s.al.st[t] && s.al.st[t].t);
    sim.motor('swp1', 'start'); sim.run(1500);
    return { pass: a.lt > b.lt + 8 && a.lo > b.lo + 3 && a.sc > b.sc + 5 && !!sld && order[0] < order[1] && s.lt.tSup < b.lt + 3, obs: `LT ${f1(b.lt)}→${f1(a.lt)} °C, LO ${f1(b.lo)}→${f1(a.lo)} °C, jacket ${f1(b.jw)}→${f1(a.jw)} °C, scavenge air ${f1(b.sc)}→${f1(a.sc)} °C; ${s.mec.sd || sld ? 'engine protection acted' : 'no protection'} (${f1(rpm)} rpm); after restart LT ${f1(s.lt.tSup)} °C` };
  });

test('B-02', 'Table 4-4 item 2.1.2', 'Controllers, sensors, actuators and valves',
  'Change the LT temperature controller set-point from 36 to 33 °C; then put the controller in manual at 20 % output.',
  'In automatic the temperature settles within ± 0.7 °C of the new set-point in 10 minutes with the valve output changed; in manual the output stays where it is put and the temperature drifts away.',
  'Shows a closed loop (sensor, PI controller, three-way valve, process) and bumpless manual operation.',
  () => {
    const sim = ic('sea'), s = sim.s, c = s.ctl.ltT, o0 = c.out, sp0 = c.sp; sim.set('ctl.ltT.sp', sp0 - 3, 'LT set-point'); sim.run(600);
    const pv1 = s.lt.tSup, e = Math.abs(pv1 - (sp0 - 3)), o1 = c.out; sim.set('ctl.ltT.auto', 0, 'LT manual'); c.out = 0.2; c.i = 0.2; sim.run(600);
    return { pass: e < 0.7 && Math.abs(o1 - o0) > 0.02 && Math.abs(c.out - 0.2) < 1e-6 && Math.abs(s.lt.tSup - (sp0 - 3)) > 1, obs: `set-point ${sp0}→${sp0 - 3} °C: PV ${f1(pv1)} °C error ${f2(e)} °C, output ${f2(o0)}→${f2(o1)}; manual 20 %: PV drifts to ${f1(s.lt.tSup)} °C` };
  });

test('B-03', 'Table 4-4 item 2.1.5; [2.2.1.2 g]', 'Injection and resetting of malfunctions',
  'Inject a worn injector on cylinder 3 at 80 %, observe, remove it. Arm a generator shut-down to occur two minutes later.',
  'Cylinder 3 exhaust temperature rises more than 12 °C above the mean of the cylinders; values return within 10 °C of the others after removal; the armed malfunction becomes active at its time and not before.',
  'Malfunctions must be injectable and resettable at appropriate times, including pre-programmed ones for instructor-less operation (class D).',
  () => {
    const sim = ic('sea'), s = sim.s, mean = () => s.me.cyl.reduce((a, c) => a + c.texh, 0) / 6;
    sim.fault('inj3', 0.8); sim.run(300); const d1 = s.me.cyl[2].texh - mean(), al = alarm(s, 'ME-EXH-DEV');
    sim.fault('inj3', 0); sim.run(400); const d2 = Math.abs(s.me.cyl[2].texh - mean());
    sim.schedule('dg_trip1', 1, 120); sim.run(110); const before = !s.f.dg_trip1; sim.run(15); const after = !!s.f.dg_trip1;
    return { pass: d1 > 12 && d2 < 10 && before && after, obs: `cylinder 3 exhaust +${f1(d1)} °C${al ? ' with deviation alarm' : ' (below the 50 °C deviation alarm limit)'}; ${f1(d2)} °C after removal; armed malfunction ${before && after ? 'activated on time' : 'timing wrong'}; library of ${FAULTS.length} malfunctions` };
  });

test('B-10', 'Table 4-3 item 1.1.1 (ventilation); Table 4-4 item 2.1.1 (provided in addition: air conditioning plant of the accommodation with humid air)', 'Air conditioning: heat and moisture balance, capacity control, protection',
  'At sea in temperate weather put the capacity control in MANUAL on two steps, let the plant settle and compare the heat flows. Return to AUTO, change the weather to 35 °C with 70 % humidity, later reduce the fresh air to the minimum. Stop both LT cooling water pumps. On a second plant let the refrigerant leak away.',
  'Heat rejected in the condenser = cooling capacity + compressor power within 1 %; heat carried off by the supply air = heat gains of the accommodation within 3 %; coefficient of performance between 2.5 and 4.5. On the hot day the plant runs on full capacity and holds the accommodation at 28.5 °C or below without an alarm; with the fresh air at its minimum the mean load on the coil falls by a tenth or more and the accommodation is at least 0.5 K cooler. Without cooling water the high pressure switch trips the compressor and it stays stopped until reset. With a leak the sight glass shows bubbles before any alarm; later the superheat is above 15 K and the low pressure cut-out gives an alarm.',
  'Air conditioning is named among the auxiliary machinery of STCW table A-III/1. The plant must obey the heat and moisture balances of humid air and of the refrigerant circuit so that readings, capacity and the effect of the fresh air can be reasoned about, and its protection must act as on board.',
  () => {
    const sim = ic('sea'), s = sim.s, a = s.ac;
    sim.set('ac.auto', 0, 'Capacity control MANUAL'); sim.set('ac.step', 2, 'Capacity step'); sim.run(3 * 3600);
    const bal = Math.abs(a.qCd - (a.qC + a.pw)) / a.qCd, sens = a.mAir * (1006 + 1860 * a.xSup) * (a.tRoom - a.tSup), gain = AC.ua * (s.env.tAir + AC.sol - a.tRoom) + AC.qInt, cop = a.q / a.pw, q0 = a.q, p0 = a.pw, c0 = a.qCd;
    sim.set('ac.auto', 1, 'Capacity control AUTO'); sim.set('env.tAir', 35, 'Outside air temperature'); sim.set('env.rh', 70, 'Outside air humidity'); sim.set('ac.sp', 24, 'Set point'); sim.run(5 * 3600);
    const avg = (sec, fn) => { let x = 0, n = 0; for (let i = 0; i < sec; i += 5) { sim.run(5); x += fn(s); n++; } return x / n; };
    const hot = { step: a.step, q: avg(900, (x) => x.ac.q), t: a.tRoom, al: Object.keys(s.al.st).filter((k) => k.startsWith('AC-') && s.al.st[k].a).length };
    sim.set('ac.fresh', AC.freshMin, 'Fresh air damper'); sim.run(3 * 3600); const less = { q: avg(900, (x) => x.ac.q), t: a.tRoom };
    sim.motor('ltp1', 'stop'); sim.motor('ltp2', 'stop'); until(sim, (x) => x.ac.hpTrip, 1500, 1); const pd = a.pDis; sim.motor('ltp1', 'start'); sim.run(400); const held = !!a.hpTrip && !s.m.accp.on && alarm(s, 'AC-HP');
    const b = ic('sea'), q = b.s; b.run(600); b.fault('ac_leak', 0.8); until(b, (x) => x.ac.gas < 0.84, 3000, 5); b.run(30);
    const glass = q.ac.gas < 0.85 && !Object.keys(q.al.st).some((k) => k.startsWith('AC-') && q.al.st[k].a); let sh = 0; const tl = until(b, (x) => { sh = Math.max(sh, x.ac.sh); return alarm(x, 'AC-LP'); }, 7000, 5);
    const pass = bal < 0.01 && Math.abs(sens - gain) < 0.03 * gain && cop > 2.5 && cop < 4.5 && hot.step === 4 && hot.t <= 28.5 && hot.al === 0 && less.q < 0.9 * hot.q && less.t < hot.t - 0.5 && pd > AC.hp - 0.3 && held && glass && sh > 15 && alarm(q, 'AC-LP');
    void tl;
    return { pass: !!pass, obs: `two steps: condenser ${f1(c0 / 1000)} kW = ${f1(q0 / 1000)} + ${f1(p0 / 1000)} kW (difference ${f2(bal * 100)} %), supply air carries off ${f1(sens / 1000)} kW against gains of ${f1(gain / 1000)} kW, COP ${f2(cop)}; 35 °C / 70 %: ${hot.step} steps, ${f1(hot.q / 1000)} kW, accommodation ${f1(hot.t)} °C, ${hot.al} alarms; fresh air at the minimum: ${f1(less.q / 1000)} kW, ${f1(less.t)} °C; no cooling water: trip at ${f1(pd - 1.013)} bar, ${held ? 'stays stopped with the alarm' : 'NOT held'}; leak: ${glass ? 'bubbles before any alarm' : 'NOT as expected'}, superheat up to ${f1(sh)} K, low pressure cut-out alarm ${alarm(q, 'AC-LP') ? 'given' : 'MISSING'}` };
  });

test('B-11', 'Table 4-4 item 2.1.1 (provided in addition: domestic fresh water with hydrophore, steriliser and hot water)', 'Domestic fresh water: air cushion of the hydrophore, pressure switches, water balance, hot water',
  'At sea follow the hydrophore for three hours: pressure, pump starts, water drawn between a pump stop and the next start, tank content. Then set a leak of the air cushion and wait for the alarm. Have the fitting renewed, recharge the cushion with working air and follow two more hours. Finally stick the thermostatic steam valve of the calorifier open, wait for the alarm and shut the steam.',
  'Pressure stays between the cut-in (4.0 bar) and the cut-out (5.5 bar); pressure × air volume is constant; the water delivered between a stop and the next start equals pV·(1/p_in − 1/p_out) within 3 % (about 90 l); what leaves the tank is in the vessel or consumed within 1 %; 2 to 6 pump starts an hour. With the leak the starts become more frequent and the alarm comes with less than 60 % of the air left. After repair and recharging the level at the cut-out is 62 to 78 % and the plant cycles normally without an alarm. The calorifier passes 80 °C with an alarm; with the steam shut its temperature falls.',
  'A hydrophore is the application of Boyle\'s law that every engineer meets on board, and a lost air cushion is among the most frequent small defects. The simulated vessel must obey the law so that the relation between air charge, level, pressure and pump starts can be shown and measured.',
  () => {
    const sim = ic('sea'), s = sim.s, d = s.dw;
    const tank0 = s.fw.tank, vw0 = d.vw, st0 = d.starts; let mn = 99, mx = 0, used = 0, boyle = 0, was = s.m.fwhp.on, vStop = -1; const cyc = [];
    for (let t = 0; t < 3 * 3600; t += 1) {
      sim.run(1); mn = Math.min(mn, s.fw.p); mx = Math.max(mx, s.fw.p); used += d.q; boyle = Math.max(boyle, Math.abs((s.fw.p + 1.013) * (DW.V - d.vw) - d.pV));
      if (was && !s.m.fwhp.on) vStop = d.vw; if (!was && s.m.fwhp.on && vStop >= 0) cyc.push((vStop - d.vw) * 1000); was = s.m.fwhp.on;
    }
    const starts = (d.starts - st0) / 3, bal = Math.abs((tank0 - s.fw.tank) * 1000 - (d.vw - vw0) * 1000 - used) / used;
    const exp = DW.pV * (1 / (DW.pIn + 1.013) - 1 / (DW.pOut + 1.013)) * 1000, del = cyc.reduce((a, b) => a + b, 0) / Math.max(1, cyc.length);
    sim.fault('dw_air', 0.5); const tA = until(sim, (x) => alarm(x, 'FW-HYD-CYC'), 3 * 3600, 5), pvA = d.pV / DW.pV, sphA = d.sph;
    sim.set('mt.req', 'start:dwair', 'Permit to work signed'); const tJ = until(sim, (x) => x.mt.hist.some((r) => r.id === 'dwair' && r.res === 'done'), 3600, 5);
    sim.valve('dwAir', 1, 'Hydrophore air charging valve'); const tC = until(sim, (x) => levelAtCutOut(x.dw.pV) <= 0.70, 5 * 3600, 2); sim.valve('dwAir', 0, 'Hydrophore air charging valve'); sim.run(3600);
    const st1 = d.starts; sim.run(2 * 3600); const after = (d.starts - st1) / 2, lv = levelAtCutOut(d.pV), quiet = !Object.keys(s.al.st).some((k) => /^(FW|HW)-/.test(k) && s.al.st[k].a);
    sim.fault('dw_stm', 1); const tH = until(sim, (x) => alarm(x, 'HW-TH'), 2 * 3600, 5), hot = d.tCal; sim.valve('dwStm', 0, 'Steam to the calorifier'); sim.run(1800); const cooler = d.tCal;
    const pass = mn > DW.pIn - 0.08 && mx < DW.pOut + 0.08 && boyle < 1e-6 && cyc.length >= 4 && Math.abs(del - exp) < 0.03 * exp && bal < 0.01 && starts >= 2 && starts <= 6
      && tA >= 0 && pvA < 0.6 && tJ >= 0 && tC >= 0 && lv >= 0.62 && lv <= 0.78 && after >= 1.5 && after <= 6 && quiet && tH >= 0 && hot > DW.hwHi && cooler < hot - 2;
    return { pass: !!pass, obs: `three hours: ${f2(mn)} to ${f2(mx)} bar, ${f1(starts)} starts/h, ${f1(del)} l per cycle against ${f1(exp)} l from Boyle's law (${cyc.length} cycles), p·V constant within ${boyle.toExponential(1)} bar m³, water balance within ${f2(bal * 100)} %; leak: alarm with ${(pvA * 100).toFixed(0)} % of the air left at ${sphA.toFixed(0)} starts/h; recharged to a level of ${(lv * 100).toFixed(0)} % at the cut-out, ${f1(after)} starts/h, ${quiet ? 'no alarm' : 'ALARM'}; calorifier ${f1(hot)} °C with alarm, ${f1(cooler)} °C half an hour after the steam was shut` };
  });

test('B-12', 'Table 4-4 item 2.1.1 (provided in addition: provision refrigeration plant with three rooms)', 'Provision refrigeration: pump-down control, heat balance, pull-down after stores, defrosting, protection',
  'At sea follow the plant for twelve hours: room temperatures, running time and starts of the compressor, suction pressure at each stop, heat taken from the rooms, compressor capacity and power, heat to the cooling water. In port take stores on board and pull the rooms down, once with one compressor and once with both. At sea foul the condenser and wait for the trip. At sea let the solenoid valve of the fish room fail and wait for the room alarm.',
  'Cold rooms within 1.8 K of −18 °C, vegetable room within 1.5 K of +4 °C, its coil never below the setting of the back pressure regulator (−4 °C). One compressor, running 35 to 85 % of the time with not more than 6 starts an hour, stopped every time by the low pressure switch (0.76 bar abs) and never by a thermostat. Heat from the rooms equals the compressor capacity, and capacity plus power equals the heat to the cooling water, each within 3 %. Each cold room is defrosted by the clock. After stores both compressors pull the cold rooms down in less than two thirds of the time one compressor needs, without a high pressure trip. With a fouled condenser the plant trips at 16 bar abs and stays stopped until reset. With the solenoid valve shut the fish room reaches its alarm while the meat room is held.',
  'Provision plants are watched by the engineers every day and worked by the catering staff: the sequence thermostat, solenoid valve, suction pressure, pressure switch, compressor must be understood to find a fault. The heat balance shows that the plant model keeps energy.',
  () => {
    const sim = ic('sea'), s = sim.s, r = s.ref; const lim = [[99, -99], [99, -99], [99, -99]]; let on = 0, n = 0, starts = 0, was = s.m.refc1.on, lowStop = 9, hiStop = 0, coil = 99, qE = 0, qC = 0, qCd = 0, pw = 0, defs = 0, wasDef = 0, second = 0;
    for (let t = 0; t < 12 * 3600; t += 5) {
      sim.run(5); n++; [r.tMeat, r.tFish, r.tVeg].forEach((v, i) => { lim[i][0] = Math.min(lim[i][0], v); lim[i][1] = Math.max(lim[i][1], v); });
      if (s.m.refc1.on && !was) starts++; if (!s.m.refc1.on && was) { lowStop = Math.min(lowStop, r.pSuc); hiStop = Math.max(hiStop, r.pSuc); } was = s.m.refc1.on; on += was; second += s.m.refc2.on;
      if (r.sol[2]) coil = Math.min(coil, Math.max(r.tEv, PRV.tBpr)); const d = r.def[0] + r.def[1]; if (d && !wasDef) defs++; wasDef = d;
      qE += r.q; qC += r.qC; qCd += r.qCond; pw += r.pw;
    }
    const duty = on / n, sph = starts / 12, quiet = !Object.keys(s.al.st).some((k) => k.startsWith('REF-') && s.al.st[k].a), kWh = (x) => (x * 5) / 3.6e6;
    const pull = (nc) => { const b = ic('inport'), q = b.s; b.set('ref.stores', 1, 'Provision stores taken on board'); b.set('ref.n', nc, 'Provision plant: compressors in AUTO'); const t0 = q.t; b.run(60); const t = until(b, (x) => x.ref.tMeat < -17 && x.ref.tFish < -17, 10 * 3600, 20); return { h: t >= 0 ? (q.t - t0) / 3600 : 99, hp: q.ref.hpTrip }; };
    const one = pull(1), two = pull(2);
    const c = ic('sea'), cs = c.s; c.fault('ref_cond', 1); const tT = until(c, (x) => x.ref.hpTrip, 6 * 3600, 2), pd = cs.ref.pDis; c.run(900); const held = !!cs.ref.hpTrip && !cs.m.refc1.on && !cs.m.refc2.on && alarm(cs, 'REF-HP');
    const f = ic('sea'), fs = f.s; f.fault('ref_sol', 1); const tF = until(f, (x) => alarm(x, 'REF-FISH-TH'), 30 * 3600, 30), fish = fs.ref.tFish, meat = fs.ref.tMeat;
    const pass = lim[0][0] > -19.8 && lim[0][1] < -16.2 && lim[1][0] > -19.8 && lim[1][1] < -16.2 && lim[2][0] > 2.5 && lim[2][1] < 5.5 && coil >= PRV.tBpr - 0.01 && duty > 0.35 && duty < 0.85 && sph <= 6 && second === 0
      && lowStop > PRV.lpOut - 0.1 && hiStop < PRV.lpOut + 0.05 && Math.abs(qE - qC) < 0.03 * qC && Math.abs(qCd - (qC + pw)) < 0.03 * qCd && defs >= 2 && quiet
      && two.h > 0.5 && two.h < 0.67 * one.h && two.h < 4 && !one.hp && !two.hp && tT >= 0 && pd > PRV.hp - 0.5 && held && tF >= 0 && meat < -16;
    return { pass: !!pass, obs: `twelve hours: meat ${f1(lim[0][0])} to ${f1(lim[0][1])} °C, fish ${f1(lim[1][0])} to ${f1(lim[1][1])} °C, vegetables ${f1(lim[2][0])} to ${f1(lim[2][1])} °C, coil of the vegetable room not below ${f1(coil)} °C; compressor running ${(duty * 100).toFixed(0)} % of the time, ${f1(sph)} starts/h, stopped at ${f2(lowStop)} to ${f2(hiStop)} bar abs; rooms ${f1(kWh(qE))} kWh, capacity ${f1(kWh(qC))} kWh, power ${f1(kWh(pw))} kWh, condenser ${f1(kWh(qCd))} kWh; ${defs} defrostings, ${quiet ? 'no alarm' : 'ALARM'}; stores: ${f1(one.h)} h with one compressor, ${f1(two.h)} h with both; fouled condenser: trip at ${f1(pd)} bar abs, ${held ? 'stays stopped with the alarm' : 'NOT held'}; fish room valve shut: alarm with the fish room at ${f1(fish)} °C and the meat room at ${f1(meat)} °C` };
  });

test('B-13', 'Table 4-4 item 2.1.1 (two heavy fuel oil separators; provided in addition: bowl, gravity disc, control unit and separation after Stokes)', 'Fuel separators: start sequence, sludge discharge, throughput, gravity disc and water seal',
  'At sea follow No.1 purifier for three hours at the rated throughput: sludge discharges, sludge space, cat fines before and after. Halve the throughput and read again. Start No.2 from rest and time the run-up and the sequence. Put a lighter fuel (960 kg/m³) into the settling tank, read the interface and the water after the purifier; fit the disc for this fuel under a permit and read again. Finally let the oil come cold (64 °C) at the rated throughput.',
  'One discharge an hour, each seen as a dip of the bowl speed; sludge space not more than two thirds full. About 70 % of the cat fines caught at the rated throughput, about 84 % at half of it (what passes is roughly halved). Run-up about five minutes with the motor above its rated load; oil is let in only after the bowl is closed and sealed. The interface computed by the model satisfies the balance of the liquid columns. With the lighter fuel on the old disc the interface lies inside the disc stack and several times more water passes, without an alarm; with the disc named for the fuel it lies between disc stack and top disc again. With cold oil the interface passes the edge of the top disc: seal lost, alarm, feed shut by the control unit within a minute with less than 40 litres lost.',
  'The separators are the main defence of the engine against water and cat fines. Throughput, temperature and the gravity disc are what the engineer can set; the model must give the right direction and size to each of them, and the consequences of a wrong disc (none visible, or a lost seal) are the classic faults of this machine.',
  () => {
    const sim = ic('sea'), s = sim.s, p = s.fo.pur[0]; const sh0 = p.shots; let slMax = 0, cin = 0, cout = 0, n = 0, dip = 1;
    for (let t = 0; t < 3 * 3600; t += 2) { sim.run(2); slMax = Math.max(slMax, p.sl); if (p.ok === 1) { cin += s.fo.sett.cat; cout += p.cat; n++; } if (p.ph === 'shoot') dip = Math.min(dip, p.n); }
    const shots = p.shots - sh0, full = 1 - cout / cin; sim.set('fo.purSet', SEP.qMax / 2, 'Purifier throughput'); sim.run(120); until(sim, (x) => x.fo.pur[0].ok === 1, 200, 1); const half = p.eC;
    const ri = p.ri, w = (SEP.rpm * Math.PI) / 30, bal = Math.abs(interfaceR(991, p.tFeed, discOf(s, 0), p.flow, p.n) - ri);
    sim.set('fo.purSet', SEP.qMax, 'Purifier throughput');
    const q = s.fo.pur[1]; let lf = 0, early = 0, tUp = -1, tSep = -1; sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1);
    for (let t = 0; t < 700 && tSep < 0; t++) { sim.run(1); lf = Math.max(lf, s.m.hpur2.lf); if (q.flow > 0 && !q.seal) early++; if (tUp < 0 && q.n >= 0.97) tUp = t; if (q.ok === 1) tSep = t; }
    sim.valve('hpur2Feed', 0); sim.motor('hpur2', 'stop'); until(sim, (x) => x.fo.pur[0].ok === 1, 200, 1); sim.run(60);
    const w0 = p.wat / s.fo.sett.water; s.fo.sett.rho = 960; sim.run(300); until(sim, (x) => x.fo.pur[0].ok === 1, 200, 1); const riL = p.ri, wL = p.wat / s.fo.sett.water, quiet = !Object.keys(s.al.st).some((k) => k.startsWith('FO-PUR') && s.al.st[k].a);
    const want = discFor(960); sim.set('fo.pur.0.discSel', want, 'Gravity disc selected'); sim.valve('hpur1Feed', 0); sim.motor('hpur1', 'stop'); sim.set('m.hpur1.iso', 1, 'Isolator locked off'); until(sim, (x) => x.fo.pur[0].n < 0.02, 1500, 5);
    sim.set('mt.req', 'start:disc_hpur1', 'Permit to work signed'); const tJ = until(sim, (x) => x.mt.hist.some((r) => r.id === 'disc_hpur1' && r.res === 'done'), 3600, 5);
    sim.set('m.hpur1.iso', 0, 'Isolator closed'); sim.motor('hpur1', 'start'); sim.valve('hpur1Feed', 1); until(sim, (x) => x.fo.pur[0].ok === 1, 900, 2); sim.run(120); const riN = p.ri, wN = p.wat / s.fo.sett.water, dN = discOf(s, 0);
    const c = ic('sea'), cs = c.s, cp = cs.fo.pur[0]; c.valve('stmPur', 0); c.valve('stmSett', 0); cs.fo.sett.t = 64; const sl = cs.fo.sludge; const tB = until(c, (x) => x.fo.pur[0].al === 1, 1200, 1); c.run(300); const lost = (cs.fo.sludge - sl) * 1000;
    void w;
    const pass = shots === 3 && dip < 0.975 && slMax < 0.67 * SEP.vSl && Math.abs(full - 0.7) < 0.04 && Math.abs(half - 0.84) < 0.03 && bal < 1e-9 && ri > SEP.rStack && ri < SEP.rTop
      && tUp > 260 && tUp < 320 && lf > 1.2 && early === 0 && tSep - tUp >= SEP.tClose + SEP.tSeal - 2 && riL < SEP.rStack && wL > 4 * w0 && quiet && tJ >= 0 && dN === SEP.discs[want] && riN > SEP.rStack && riN < SEP.rTop && wN < 2 * w0
      && tB >= 0 && alarm(cs, 'FO-PUR1') && cp.flow === 0 && lost < 40;
    return { pass: !!pass, obs: `three hours: ${shots} discharges, speed down to ${(dip * SEP.rpm).toFixed(0)} r/min, sludge space up to ${((slMax / SEP.vSl) * 100).toFixed(0)} % full, ${(full * 100).toFixed(0)} % of the cat fines caught at ${f1(SEP.qMax)} m³/h and ${(half * 100).toFixed(0)} % at ${f2(SEP.qMax / 2)} m³/h; interface ${f1(ri * 1000)} mm (model against the balance: ${bal.toExponential(1)} m); No.2: full speed after ${tUp} s with up to ${(lf * 100).toFixed(0)} % motor load, oil let in ${tSep - tUp} s later, ${early ? 'BEFORE the seal' : 'never before the seal'}; fuel of 960 kg/m³ on the Ø ${SEP.discs[1]} mm disc: interface ${f1(riL * 1000)} mm, ${f1(wL * 100)} % of the water passes (before ${f1(w0 * 100)} %), ${quiet ? 'no alarm' : 'ALARM'}; Ø ${dN} mm fitted: ${f1(riN * 1000)} mm, ${f1(wN * 100)} %; oil at 64 °C: ${tB >= 0 ? 'seal lost, feed shut' : 'seal NOT lost'}, ${lost.toFixed(0)} l to the sludge tank` };
  });

test('B-14', 'Table 4-4 item 2.1.1 (two starting air compressors; provided in addition: the two stages, coolers, drains and protection of each machine)', 'Starting air compressors: pressure between the stages, temperatures, water, protection and automatic control',
  'At sea take both compressors on hand control with the receivers at 26 bar. Start No.1: note when it is loaded and when air first passes the non-return valve, charge to 30 bar and time it. Near 30 bar read the pressure between the stages, the temperatures after each stage and each cooler, the air delivered and the motor load. Stop the machine and read the water drained. Repeat the run with the drain of the intercooler stuck open. On a healthy machine shut the cooling water and time the trip. Finally put both machines in AUTO against a leak and read the cut-in and stop pressures.',
  'Loaded after eight seconds, delivery only once the pressure after the second stage has passed the receiver pressure. 26 to 30 bar in about ten minutes with roughly 300 m³/h of free air and a motor load below 100 %. The pressure between the stages is the one at which both stages move the same mass (within 3 %), the temperatures after the stages follow the polytropic relation (within 5 K), about 50 °C after each cooler. The water drained agrees within 15 % with what the air drawn in carried less what it can hold after the aftercooler. With the drain stuck open the pressure between the stages falls by more than a third, the second stage runs hotter and the delivery falls below two thirds. Without cooling water the machine trips on air temperature within two minutes. In AUTO the lead cuts in at 25 bar and stops at 30 bar.',
  'Starting air is what the engine is manoeuvred with. The pressure between the stages and the temperatures are the readings by which an engineer judges a compressor; they must follow from the two stages themselves, so that every fault moves them in the right direction.',
  () => {
    const hand = () => { const b = ic('sea'), a = b.s.air; a.auto1 = 0; a.auto2 = 0; b.motor('mac1', 'stop'); b.motor('mac2', 'stop'); a.m1 *= 27.013 / (a.p1 + 1.013); a.m2 *= 27.013 / (a.p2 + 1.013); b.run(2); return b; };
    const sim = hand(), s = sim.s, a = s.air, c = a.c[0], pA = s.env.pAmb || 1.013;
    let tLoad = -1, tDel = -1, early = 0, wExp = 0, tCh = -1; const o0 = c.wOut; sim.motor('mac1', 'start');
    for (let t = 0.5; t <= 1500 && tCh < 0; t += 0.5) { sim.run(0.5); if (tLoad < 0 && c.ld) tLoad = t; if (tDel < 0 && c.q > 0.01) tDel = t; if (c.q > 0.01 && c.pD < a.p1) early++; wExp += c.q * 0.5 * Math.max(0, xAmb(s.env) - xSat(c.tAc, c.pD + pA)); if (a.p1 >= 30) tCh = t; }
    const pIs = interstage(c.pS, s.env.tER, c.pD + pA, c.tIc), dP = Math.abs(c.pI + pA - pIs) / pIs, dT1 = Math.abs(c.tLp - tComp(s.env.tER, (c.pI + pA) / c.pS)), dT2 = Math.abs(c.tHp - tComp(c.tIc, (c.pD + pA) / (c.pI + pA)));
    const R = { pI: c.pI, tLp: c.tLp, tIc: c.tIc, tHp: c.tHp, tAc: c.tAc, fad: c.fad, lf: s.m.mac1.lf, kW: c.kW, q: c.q };
    sim.motor('mac1', 'stop'); sim.run(15); const water = c.wOut - o0;
    const d = hand(); d.fault('mac1_drain', 1); d.motor('mac1', 'start'); d.run(400); const D = d.s.air.c[0], dr = { pI: D.pI, tHp: D.tHp, q: D.q };
    const nw = hand(); nw.motor('mac1', 'start'); nw.run(200); nw.valve('ltAux', 0); const tTrip = until(nw, (x) => !x.m.mac1.on, 300, 1), why = nw.s.air.c[0].trip; nw.run(5);
    const au = ic('sea'), b = au.s.air; b.auto1 = 1; b.auto2 = 1; b.lead = 1; au.fault('air_leak', 1); const tIn = until(au, (x) => x.m.mac1.on, 3600, 1), pIn = b.p1, tOut = until(au, (x) => !x.m.mac1.on, 3600, 1), pOut = b.p1, lagOff = !au.s.m.mac2.on;
    const pass = Math.abs(tLoad - CMP.tUnl) <= 1 && tDel > tLoad && early === 0 && tCh > 420 && tCh < 780 && R.fad > 290 && R.fad < 340 && R.lf > 0.85 && R.lf <= 1 && dP < 0.03 && dT1 < 5 && dT2 < 5 && R.tIc > 42 && R.tIc < 56 && R.tAc > 42 && R.tAc < 56
      && Math.abs(water - wExp) < 0.15 * wExp && water > 0.1 && dr.pI < 0.66 * R.pI && dr.tHp > R.tHp + 10 && dr.q < 0.66 * R.q && tTrip >= 0 && tTrip < 120 && why === 'air temperature high' && alarm(nw.s, 'AIR-C1-TRIP')
      && tIn >= 0 && tOut >= 0 && Math.abs(pIn - 25) < 0.3 && Math.abs(pOut - 30) < 0.3 && lagOff;
    return { pass: !!pass, obs: `loaded after ${f1(tLoad)} s, air through the non-return valve after ${f1(tDel)} s; 26 to 30 bar in ${f1(tCh / 60)} min; at 30 bar: ${f2(R.pI)} bar between the stages (balance of the stages ${f2(pIs - pA)} bar), ${R.tLp.toFixed(0)} / ${R.tIc.toFixed(0)} / ${R.tHp.toFixed(0)} / ${R.tAc.toFixed(0)} °C after first stage / intercooler / second stage / aftercooler (polytropic relation within ${f1(Math.max(dT1, dT2))} K), ${R.fad.toFixed(0)} m³/h free air, ${f1(R.kW)} kW, motor load ${(R.lf * 100).toFixed(0)} %; water drained ${f2(water)} l against ${f2(wExp)} l from the humidity balance; drain stuck open: ${f2(dr.pI)} bar between the stages, ${dr.tHp.toFixed(0)} °C after the second stage, ${((dr.q / R.q) * 100).toFixed(0)} % of the air; no cooling water: trip (${why}) after ${tTrip.toFixed(0)} s; AUTO against a leak: in at ${f1(pIn)} bar, out at ${f1(pOut)} bar, lag compressor at rest` };
  });

test('B-15', 'Table 4-4 item 2.1.1 (fresh water generator; provided in addition: the balances of heat, water and salt of the evaporator, air in the shell, carry-over and the flooded condenser)', 'Fresh water generator: vacuum, balances of heat, water and salt, sea temperature, wrong operation',
  'At sea start the generator in the proper order (ejector pump, vacuum breaker shut, vacuum, feed, jacket water in steps, distillate pump when the water boils) and time the vacuum. Let it settle at full output and read shell pressure and temperature, the heat from the jacket water and to the sea, feed, brine, production and salinity. Set the sea temperature to 5 °C and read again; then throttle the cooling water of the condenser to 30 %. On a second generator in production stop the distillate pump for ten minutes. On a third admit the jacket water without vacuum. On a fourth start with an air leak in the shell.',
  '90 % vacuum in two to four minutes. At full output 22 to 27 t a day with the shell at 40 to 47 °C; the shell pressure is the vapour pressure of the brine at that temperature plus less than 0.02 bar of air; heat, water and salt balance within 3 %; the brine stays below 1.5 times sea water; salinity below 4 ppm; the engine outlet stays above 75 °C. Cold sea: colder shell, more water and at least twice the salt; throttled, the shell is back at 39 to 46 °C and the salinity at less than half. Distillate pump stopped: the condenser fills, production falls below a third, the shell becomes more than 8 K warmer. Jacket water without vacuum: no production, shell above 60 °C, alarm. Air leak: more than 0.1 bar of air, shell more than 10 K warmer, less than half the water.',
  'The evaporator is the plant on which a trainee learns that pressure sets the boiling point. Its readings must follow from the balances, so that sea temperature, air, scale and a wrong starting order each show their own picture and the page can be used to find a cause.',
  () => {
    const airP = (g) => g.pShell - pSat(g.tB - bpe(g.sB));
    const startG = (b) => { b.motor('fwej', 'start'); b.valve('fwgVac', 0); const tv = until(b, (x) => x.fwg.pShell < 0.11, 900, 1); b.valve('fwgFeed', 1); b.set('fwg.dose', 1, 'FWG scale inhibitor dosing'); b.valve('fwgJw', 0.25, 'FWG jacket water inlet'); until(b, (x) => x.fwg.prod > 2, 300, 5); b.motor('fwdp', 'start'); for (const o of [0.5, 0.75, 1]) { b.run(90); b.valve('fwgJw', o, 'FWG jacket water inlet'); } return tv; };
    const sim = ic('sea'), s = sim.s, g = s.fwg, tv = startG(sim); sim.run(2400);
    const mEv = g.prod / 86.4, qOut = g.qC + g.mFeed * CP_SW * (g.tB - g.tSwOut) + 150 * (g.tB - s.env.tER);
    const R = { prod: g.prod, tB: g.tB, p: g.pShell, air: airP(g), q: g.q, qC: g.qC, feed: g.mFeed, brine: g.mBrine, conc: g.conc, sal: g.sal, tJ: s.ht.tOut, tJo: g.tJwOut, tSo: g.tSwOut,
      eH: Math.abs(g.q - qOut) / g.q, eW: Math.abs(g.mFeed - mEv - g.mBrine) / g.mFeed, eS: Math.abs(g.mFeed * FWG.sSea - g.mBrine * g.sB) / (g.mFeed * FWG.sSea) };
    s.env.tSea = 5; sim.run(2400); const C = { tB: g.tB, prod: g.prod, sal: g.sal, p: g.pShell };
    sim.set('fwg.swSet', 0.3, 'FWG cooling water'); sim.run(1800); const H = { tB: g.tB, prod: g.prod, sal: g.sal };
    const d = ic('sea'); startG(d); d.run(1200); const p0 = d.s.fwg.prod, t0 = d.s.fwg.tB; d.motor('fwdp', 'stop'); d.run(600); const F = { lvl: d.s.fwg.level, prod: d.s.fwg.prod, tB: d.s.fwg.tB };
    const w = ic('sea'); w.valve('fwgJw', 1, 'FWG jacket water inlet'); w.run(900); const W = { tB: w.s.fwg.tB, prod: w.s.fwg.prod, al: alarm(w.s, 'FWG-TH') };
    const a = ic('sea'); a.fault('fwg_air_leak', 1); startG(a); a.run(2400); const A = { air: airP(a.s.fwg), tB: a.s.fwg.tB, prod: a.s.fwg.prod };
    const pass = tv > 100 && tv < 260 && R.prod > 22 && R.prod < 27 && R.tB > 40 && R.tB < 47 && R.air > 0 && R.air < 0.02 && R.eH < 0.03 && R.eW < 0.03 && R.eS < 0.03 && R.conc < 1.5 && R.sal < 4 && R.tJ > 75
      && C.tB < R.tB - 5 && C.prod > R.prod && C.sal > 2 * R.sal && H.tB > 39 && H.tB < 46 && H.sal < 0.5 * C.sal
      && F.lvl > 0.95 && F.prod < p0 / 3 && F.tB > t0 + 8 && W.prod < 0.5 && W.tB > 60 && W.al && A.air > 0.1 && A.tB > R.tB + 10 && A.prod < 0.5 * R.prod;
    return { pass: !!pass, obs: `90 % vacuum after ${tv.toFixed(0)} s; full output: ${f1(R.prod)} t/day, shell ${f1(R.tB)} °C at ${R.p.toFixed(3)} bar (${R.air.toFixed(3)} bar above the vapour pressure), ${(R.q / 1000).toFixed(0)} kW from the jacket water (${f1(R.tJ)} → ${f1(R.tJo)} °C), ${(R.qC / 1000).toFixed(0)} kW to the sea (out at ${f1(R.tSo)} °C), feed ${f2(R.feed * 3.6)} t/h, brine ${f2(R.brine * 3.6)} t/h at ${f2(R.conc)} × sea, ${f1(R.sal)} ppm; balances closed within ${f1(R.eH * 100)} % (heat), ${f1(R.eW * 100)} % (water), ${f1(R.eS * 100)} % (salt); sea 5 °C: shell ${f1(C.tB)} °C at ${C.p.toFixed(3)} bar, ${f1(C.prod)} t/day, ${f1(C.sal)} ppm; cooling water throttled: ${f1(H.tB)} °C, ${f1(H.prod)} t/day, ${f1(H.sal)} ppm; distillate pump stopped: level ${(F.lvl * 100).toFixed(0)} %, ${f1(F.prod)} t/day, shell ${f1(F.tB)} °C; jacket water without vacuum: ${f1(W.prod)} t/day, shell ${f1(W.tB)} °C, alarm ${W.al ? 'given' : 'missing'}; air leak: ${A.air.toFixed(3)} bar of air, shell ${f1(A.tB)} °C, ${f1(A.prod)} t/day` };
  });

test('B-16', 'Table 4-4 item 2.1.1 (auxiliary boiler; provided in addition: air ratio and flue gas analysis, heat balance of the furnace, fuel temperature at the burner, soot)', 'Boiler combustion: air ratio, flue gas, heat balance, wrong air and cold fuel',
  'In port change the boiler to residual fuel. With the burner in AUTO and the pressure steady compare the heat given to the water with the steam made. Then fire by hand at 30, 50, 75 and 100 % and read oxygen, carbon dioxide, CO, smoke, uptake temperature and efficiency. Take 15 % of the air away with the trim, then give 30 % too much. On a second boiler switch the fuel heater off at full fire. On a third let the air damper linkage slip, read at low and at full fire and repair it under a permit. On a fourth foul the heating surfaces.',
  'Oxygen follows from the air ratio (21 (λ − 1) / (λ − 0.06)) within 0.1 %; from low to full fire oxygen falls from 5 to 6.5 % to 3 to 4.5 %, the uptake temperature rises from below 230 °C to 300 to 350 °C and the efficiency falls from 89 to 93 % to 84 to 88 %, without smoke. At steady pressure fuel heat times efficiency is the heat of the steam, the feed water and the shell within 5 %. Too little air: oxygen below 1.5 %, CO above 500 ppm, smoke above number 5, both alarms. Too much air: no alarm, no smoke, more than two per cent of the fuel lost. Fuel heater off: fuel at tank temperature and above 35 cSt, smoke with normal oxygen, fuel temperature and smoke alarms. Slipped linkage: black smoke at full fire, clean at low fire; as before after the repair. Fouled surfaces: uptake more than 80 K hotter with alarm, oxygen unchanged.',
  'The flue gas tells what the flame is doing: oxygen shows the air, smoke with normal oxygen shows the fuel, a hot uptake shows the heating surfaces. The readings must therefore follow from one balance of air, fuel and heat, so that each cause has its own picture.',
  () => {
    const port = () => { const b = ic('inport'); b.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); b.run(240); return b; };
    const hand = (b, rate, sec = 180) => { b.set('stm.brn.auto', 0, 'AUTO'); b.set('stm.brn.manLoad', rate, 'Firing rate'); b.run(sec); return { ...b.s.stm.cmb }; };
    const sim = port(), s = sim.s, st = s.stm, c = st.cmb; sim.run(600);
    const qW = c.q, out = st.evap * hfg(st.t) + (st.feed / 3600) * CP_W * (st.t - st.hw.t) + 900 * (st.t - s.env.tER), eQ = Math.abs(qW - out) / qW, eF = Math.abs(qW - st.mFuel * BLR.hfo.lhv * c.eff) / qW, ld = st.brn.load;
    const R = [0.3, 0.5, 0.75, 1].map((x) => hand(sim, x)), lo = R[0], hi = R[3];
    const eO2 = Math.max(...R.map((r) => Math.abs(r.o2 - o2Dry(r.lam))));
    sim.set('stm.cmb.trim', -0.15, 'Trim'); sim.run(120); const A = { o2: c.o2, co: c.co, sm: c.smoke, al: alarm(s, 'BLR-O2-L') && alarm(s, 'BLR-SMOKE') };
    sim.set('stm.cmb.trim', 0.3, 'Trim'); sim.run(120); const X = { o2: c.o2, sm: c.smoke, e: c.eff, al: alarm(s, 'BLR-O2-L') || alarm(s, 'BLR-SMOKE') };
    const h = port(); hand(h, 1); h.set('stm.cmb.htr', 0, 'Heater'); h.run(300); const k = h.s.stm.cmb, H = { t: k.tFuel, tk: h.s.fo.serv.t, v: k.visc, sm: k.smoke, o2: k.o2, al: alarm(h.s, 'BLR-FO-TL') && alarm(h.s, 'BLR-SMOKE') && !alarm(h.s, 'BLR-O2-L') };
    const d = port(); d.fault('blr_damper', 0.5); const dl = hand(d, 0.3), dh = hand(d, 1), da = alarm(d.s, 'BLR-SMOKE');
    d.set('stm.brn.sw', 0, 'Burner'); until(d, (x) => x.stm.brn.state === 'off', 120, 1); d.set('mt.req', 'start:blrdamp', 'Permit to work signed');
    const done = until(d, (x) => x.mt.hist.some((r) => r.id === 'blrdamp' && r.res === 'done'), 6 * 3600, 5) >= 0; d.set('stm.brn.sw', 1, 'Burner'); until(d, (x) => x.stm.brn.state === 'fire', 120, 1); const dr = hand(d, 1);
    const t = port(); t.fault('blr_tube_foul', 1); const tf = hand(t, 1, 300), ta = alarm(t.s, 'BLR-UPT-TH');
    const pass = eO2 < 0.1 && R.every((r, i) => i === 0 || (r.o2 < R[i - 1].o2 && r.tStack > R[i - 1].tStack && r.eff < R[i - 1].eff)) && R.every((r) => r.smoke < 2.5 && r.co < 100)
      && lo.o2 > 5 && lo.o2 < 6.5 && hi.o2 > 3 && hi.o2 < 4.5 && lo.tStack < 230 && hi.tStack > 300 && hi.tStack < 350 && lo.eff > 0.89 && lo.eff < 0.93 && hi.eff > 0.84 && hi.eff < 0.88 && eQ < 0.05 && eF < 0.01
      && A.o2 < 1.5 && A.co > 500 && A.sm > 5 && A.al && X.o2 > 7.5 && X.sm < 2.5 && !X.al && hi.eff - X.e > 0.02
      && Math.abs(H.t - H.tk) < 3 && H.v > 35 && H.sm > 5 && H.o2 > 3 && H.al && dh.o2 < 1 && dh.smoke > 5 && da && dl.smoke < 4 && done && dr.o2 > 3 && dr.smoke < 2.5
      && tf.tStack - hi.tStack > 80 && ta && Math.abs(tf.o2 - hi.o2) < 0.3 && hi.eff - tf.eff > 0.04;
    return { pass: !!pass, obs: `30 / 50 / 75 / 100 %: ${R.map((r) => `λ ${f2(r.lam)}, O2 ${f1(r.o2)} %, CO2 ${f1(r.co2)} %, ${r.tStack.toFixed(0)} °C, ${f1(r.eff * 100)} %`).join(' · ')}; smoke at most ${f1(Math.max(...R.map((r) => r.smoke)))}; oxygen within ${f2(eO2)} % of the relation; in AUTO at ${(ld * 100).toFixed(0)} % firing rate ${(qW / 1000).toFixed(0)} kW to the water, ${(out / 1000).toFixed(0)} kW in steam, feed water and shell (${f1(eQ * 100)} % apart); 15 % less air: O2 ${f1(A.o2)} %, CO ${A.co.toFixed(0)} ppm, smoke ${f1(A.sm)}, alarms ${A.al ? 'yes' : 'no'}; 30 % more air: O2 ${f1(X.o2)} %, ${f1(X.e * 100)} %, alarm ${X.al ? 'yes' : 'no'}; heater off: fuel ${f1(H.t)} °C (tank ${f1(H.tk)} °C), ${H.v.toFixed(0)} cSt, smoke ${f1(H.sm)} with O2 ${f1(H.o2)} %, alarms ${H.al ? 'yes' : 'no'}; slipped linkage: full fire O2 ${f1(dh.o2)} %, smoke ${f1(dh.smoke)}, low fire O2 ${f1(dl.o2)} %, smoke ${f1(dl.smoke)}; repaired: O2 ${f1(dr.o2)} %, smoke ${f1(dr.smoke)}; fouled surfaces: ${tf.tStack.toFixed(0)} °C against ${hi.tStack.toFixed(0)} °C, ${f1(tf.eff * 100)} % against ${f1(hi.eff * 100)} %, O2 ${f1(tf.o2)} %` };
  });

test('B-17', 'Table 4-3 item 1.1.1 (steering gear; provided in addition: torque of the water on the rudder stock, ram pressures, relief valves, two hydraulic systems with automatic isolation after a single failure)', 'Steering gear: rudder speed, pressure and torque, relief valves, isolation of a leaking system',
  'At sea at full speed on hand steering with one pump: hold 10, 20 and 35° and read the pressure on the rams; take the time from 35° on one side to 30° on the other; repeat with both pumps. On a second ship let one hydraulic system leak and do nothing: note the level alarm, the isolation and what the gear does; order 15° at once after the isolation; when the leaking system has stopped order 35° at full sea speed, then again below 9 knots. On a third ship let the relief valves lift early and order 35°.',
  'Pressure rising with the angle, at hard over 0.8 to 1.1 times the working pressure of ' + SG.pWork + ' bar and below the relief setting; pressure times ram area times lever equals the torque of the water on the stock less the friction, within 3 %. One pump: not more than 28 s; both pumps: not more than 60 % of that. Leak: level alarm, then the gear divides at low-low level and the other pump starts; 15° reached within 45 s of the isolation; the leaking system stops on its level switch, the tank of the other keeps its oil; on two rams at full sea speed the rudder stops short of 31° at the relief pressure with the overload alarm; below 9 knots it reaches 35°. Relief valves lifting early: the rudder stops short of 30° with less than 60 % of the relief pressure and the alarm.',
  'The steering gear is the one machine whose failure the engine room has to answer within seconds. Its gauges must show what the water asks of it, so that a trainee can tell a gear that is overloaded from one that is defective, and understands why a gear on half its rams needs a slower ship.',
  () => {
    const hand = () => { const b = ic('sea'); b.set('sg.src', 'hand', 'Steering mode HAND'); return b; };
    const helm = (b, a, sec = 60) => { b.set('sg.helm', a, null); return until(b, (x) => Math.abs(x.sg.rudder - a) < 0.3, sec, 0.2); };
    const swing = (b) => { helm(b, -35); const t0 = b.s.t; b.set('sg.helm', 35, null); until(b, (x) => x.sg.rudder >= 30, 90, 0.1); return b.s.t - t0; };
    const sim = hand(), s = sim.s, g = s.sg; sim.motor('sgp2', 'stop'); s.m.sgp2.stby = 0;
    const P = [10, 20, 35].map((a) => { helm(sim, a); sim.run(3); return { a, p: g.pA, k: (g.dp * 1e5 * gearK(g.rudder, 2) + SG.tFric) / Math.abs(waterTorque(g.rudder, g.u2)), tq: Math.abs(g.torque) / 1000 }; }), kn = s.ship.kn;
    const one = swing(sim), shown = g.swT; sim.motor('sgp2', 'start'); sim.run(5); const two = swing(sim);
    const l = hand(), L = l.s, lg = L.sg; l.fault('sg_leak', 1); const tAl = until(l, (x) => alarm(x, 'SG-OIL'), 3600, 5), tIso = until(l, (x) => x.sg.iso, 3600, 1); l.run(1);
    const both = !!L.m.sgp1.on && !!L.m.sgp2.on, t0 = L.t, got = helm(l, 15, 45), regain = L.t - t0; const tDry = until(l, (x) => !!x.m.sgp1.trip, 3600, 2); l.run(5);
    const D = { t1: lg.t1, t2: lg.t2, pairs: lg.pairs }; helm(l, 0, 30); l.set('sg.helm', 35, null); l.run(60); const F = { a: lg.rudder, p: lg.pA, al: alarm(L, 'SG-RV'), kn: L.ship.kn };
    helm(l, 0, 30); l.bridge(6); l.telegraph(6); until(l, (x) => x.ship.kn < 8.8, 3600, 5); const slow = helm(l, 35, 60), S = { a: lg.rudder, p: lg.pA, kn: L.ship.kn };
    const r = hand(); r.fault('sg_relief', 1); r.set('sg.helm', 35, null); r.run(60); const V = { a: r.s.sg.rudder, p: r.s.sg.pA, al: alarm(r.s, 'SG-RV') };
    const pass = P[0].p < P[1].p && P[1].p < P[2].p && P[2].p > 0.8 * SG.pWork && P[2].p < 1.1 * SG.pWork && P[2].p < SG.pRelief && P.every((x) => Math.abs(x.k - 1) < 0.03) && one <= 28 && Math.abs(shown - one) < 1.5 && two <= 0.6 * one
      && tAl > 0 && tIso > 0 && both && got >= 0 && regain < 45 && tDry >= 0 && D.t1 < SG.lvlDry + 0.01 && D.t2 === 0.8 && D.pairs === 1 && F.a < 31 && Math.abs(F.p - SG.pRelief) < 3 && F.al && slow >= 0 && S.a > 34.5
      && V.a < 30 && V.p < 0.6 * SG.pRelief && V.al;
    return { pass: !!pass, obs: `at ${f1(kn)} kn: ${P.map((x) => `${x.a}° ${x.p.toFixed(0)} bar (${x.tq.toFixed(0)} kNm, ratio ${f2(x.k)})`).join(', ')}; 35° to 30° in ${f1(one)} s with one pump (the page shows ${f1(shown)} s), ${f1(two)} s with two; leak: level alarm after ${(tAl / 60).toFixed(0)} min, gear divided ${(tIso / 60).toFixed(0)} min later, both pumps running ${both ? 'yes' : 'no'}, 15° reached ${regain.toFixed(0)} s after the isolation; leaking system stopped ${(tDry / 60).toFixed(0)} min later with tank 1 at ${(D.t1 * 100).toFixed(0)} % and tank 2 at ${(D.t2 * 100).toFixed(0)} %; two rams at ${f1(F.kn)} kn: ${f1(F.a)}° at ${F.p.toFixed(0)} bar, alarm ${F.al ? 'yes' : 'no'}; at ${f1(S.kn)} kn: ${f1(S.a)}° at ${S.p.toFixed(0)} bar; relief valves early: ${f1(V.a)}° at ${V.p.toFixed(0)} bar, alarm ${V.al ? 'yes' : 'no'}` };
  });

test('B-18', 'Table 4-3 item 1.1.1 (main engine; provided in addition: hydraulic power supply of an electronically controlled engine with engine-driven and start-up pumps, accumulators, and the load limit with a pump out)', 'Main engine hydraulic power supply: start interlock, oil balance, a pump out, a leaking cylinder unit',
  'At stand-by put the start-up pumps to MANUAL and stop them: take the time the accumulators hold the pressure, read the control console, order dead slow ahead. Start a pump by hand; when the engine has started put the pumps back to AUTO. At sea read pressure, strokes, oil delivered and oil taken. Fail one engine-driven pump and wait a quarter of an hour. On a second ship let the high-pressure pipe of cylinder unit No.4 leak, go to half ahead, then shut the inlet valve of the unit.',
  'Pressure held above the pre-charge of ' + HPS.accP0 + ' bar for 20 to 60 s, within 10 % of the oil stored in the accumulators divided by the leakage. Start interlock below ' + HPS.pReady + ' bar and no start on the order; with a pump running the engine starts, holds its set point at dead slow, and the start-up pump stops by itself. At sea: within 2 bar of 300 bar; oil delivered equal to oil taken, and both equal to cylinders x revolutions x (exhaust valve volume + booster volume x index share) plus leakage, within 2 %. One pump out: the two others on full stroke, the load limited to between 58 and 72 % (the engine maker publishes 66 %), pressure never below the alarm of ' + HPS.pLow + ' bar, no slow-down, no shut-down. Leak: alarm; pump delivery up by the leak; the leak not smaller at half ahead; with the unit shut no leak, the speed ordered held on five cylinders.',
  'An electronically controlled engine depends on its hydraulic oil as a camshaft engine depends on its chain. The trainee must be able to read the supply - what the engine takes, what the pumps have in hand - and must understand why a failed pump means a load limit and a leaking unit means a cylinder out of service.',
  () => {
    const a = ic('standby'), A = a.s; a.run(20); const pSt = A.hps.p;
    a.set('hps.auto', 0, 'Hydraulic start-up pumps MANUAL'); a.motor('hsp1', 'stop'); const v0 = accOil(A.hps.p), pm = (A.hps.p + HPS.accP0) / 2;
    const hold = until(a, (x) => x.hps.p < HPS.accP0 + 0.5, 300, 0.25), calc = v0 / (HPS.leak * pm / 300); until(a, (x) => x.hps.p < 20, 300, 0.5); a.run(5);
    const blk = A.mec.blocked.join('; '); a.bridge(5); a.telegraph(5); a.run(30); const noStart = A.mec.state === 'stop' && Math.abs(A.me.rpm) < 1;
    a.motor('hsp2', 'start'); const tGo = until(a, (x) => x.mec.state === 'run', 120, 0.5); a.set('hps.auto', 1, 'Hydraulic start-up pumps AUTO'); a.run(90); const D = { p: A.hps.p, set: A.hps.set, rpm: A.me.rpm, on: A.m.hsp1.on || A.m.hsp2.on };
    const b = ic('sea'), B = b.s, h = B.hps; b.run(120);
    const N = { p: h.p, q: h.q, qd: h.qd, u: h.u[0], calc: hpsDemand(B.me.rpm, B.me.idx / ME.idxR, h.p), kW: h.kW, load: B.me.load };
    b.fault('hps_pump', 1); let lo = 999; for (let i = 0; i < 20 * 900; i++) { b.step(); lo = Math.min(lo, h.p); }
    const P = { u: h.u.map((x) => Math.round(x * 100)), load: B.me.load, rpm: B.me.rpm, lim: h.limOn, sld: B.mec.sld, sd: B.mec.sd, al: alarm(B, 'ME-HPS-PMP') && alarm(B, 'ME-HPS-LIM') };
    const c = ic('sea'), C = c.s, g = C.hps; c.run(120); const q0 = g.q; c.fault('hps_leak', 0.3); c.run(60);
    const L = { al: alarm(C, 'ME-HPS-LEAK'), lk: g.qLeak, dq: g.q - q0, p: g.p }; c.bridge(7); c.telegraph(7); until(c, (x) => x.me.rpm < 68, 900, 2); c.run(120); const lkHalf = g.qLeak;
    c.set('hps.hcu.3', 0, 'HCU No.4 hydraulic oil inlet valve SHUT'); c.run(600);
    const U = { lk: g.qLeak, al: alarm(C, 'ME-HPS-LEAK'), rpm: C.me.rpm, t4: C.me.cyl[3].texh, t1: C.me.cyl[0].texh, sld: C.mec.sld };
    const pass = Math.abs(pSt - HPS.pStart) < 2 && hold > 20 && hold < 60 && Math.abs(hold / calc - 1) < 0.1 && /Hydraulic/.test(blk) && noStart && tGo >= 0 && tGo < 40 && Math.abs(D.p - D.set) < 4 && !D.on
      && Math.abs(N.p - 300) < 2 && Math.abs(N.q / N.qd - 1) < 0.01 && Math.abs(N.qd / N.calc - 1) < 0.02
      && P.u[0] >= 98 && P.u[1] <= 2 && P.u[2] >= 98 && P.load > 58 && P.load < 72 && P.lim && lo > HPS.pLow && !P.sld && !P.sd && P.al
      && L.al && Math.abs(L.dq - L.lk) < 0.02 && Math.abs(L.p - 300) < 2 && lkHalf > 0.8 * L.lk && U.lk === 0 && !U.al && Math.abs(U.rpm - 65) < 2 && U.t4 < 150 && !U.sld;
    return { pass: !!pass, obs: `stand-by ${pSt.toFixed(0)} bar; pump stopped: ${hold.toFixed(0)} s above ${HPS.accP0} bar (${f1(v0)} l stored / leakage = ${calc.toFixed(0)} s); console: "${blk}", engine ${noStart ? 'not started' : 'STARTED'}; with pump No.2: running after ${tGo.toFixed(0)} s, ${D.p.toFixed(0)} bar at ${D.rpm.toFixed(0)} r/min, start-up pump ${D.on ? 'still running' : 'stopped by itself'}; at sea ${f1(N.p)} bar, stroke ${(N.u * 100).toFixed(0)} %, delivered ${f2(N.q)} l/s, taken ${f2(N.qd)} l/s, from speed and index ${f2(N.calc)} l/s, pumps ${N.kW.toFixed(0)} kW; pump No.2 out: strokes ${P.u.join(' / ')} %, load ${N.load.toFixed(0)} → ${P.load.toFixed(0)} % at ${P.rpm.toFixed(0)} r/min, lowest pressure ${lo.toFixed(0)} bar; leak ${f2(L.lk)} l/s: delivery +${f2(L.dq)} l/s at ${L.p.toFixed(0)} bar, ${f2(lkHalf)} l/s at half ahead; unit shut: leak ${f2(U.lk)} l/s, ${U.rpm.toFixed(0)} r/min on five cylinders, exhaust No.4 ${U.t4.toFixed(0)} °C, No.1 ${U.t1.toFixed(0)} °C` };
  });

test('B-19', 'Table 4-3 item 1.1.1 (stern tube system; provided in addition: thrust, intermediate and stern tube bearings by their oil film, two gravity tanks for two draughts, seals, earthing device)', 'Shaft line: bearings in balance, stern tube oil against the sea, a leaking aft seal, the wrong gravity tank, the intermediate bearing',
  'At sea, loaded, read the shaft line after an hour. Let the aft seal fail and read the loss for 20 minutes; change over to the LOW gravity tank and read again for 20 minutes. On a second ship in ballast read the pressure at the seal on the HIGH tank, wait a quarter of an hour, change to the LOW tank. On a third ship block the cooling of the intermediate bearing and wait two hours. On a fourth let its oil leak, top up when the level alarm comes and wait ten minutes.',
  'Stern tube and intermediate bearings between 40 and 55 °C; the friction of the aft bearing equal to the heat it gives off within 3 %; oil ' + SFT.dpRef + ' bar above the sea within 0.1 bar; loss below 0.2 l in the hour. Seal failed: 35 to 55 l/h to the sea and the tank falling by that amount. On the LOW tank: oil below the sea, alarm, loss below 12 % of before, water coming in and the tank rising. In ballast: more than ' + SFT.dpHigh + ' bar on the HIGH tank with an alarm, 0.2 to ' + SFT.dpHigh + ' bar on the LOW tank without one. Intermediate bearing without cooling: temperature alarm after 20 to 60 minutes, settling below the slow-down limit. Losing oil: level alarm while the temperature is still normal; topped up, no temperature alarm.',
  'The shaft line is watched by a handful of readings that hardly ever move, so the trainee must know what each of them means when it does: which way the oil goes at the aft seal, why a ship has two gravity tanks, and how much time an oil level alarm leaves.',
  () => {
    const a = ic('sea'), A = a.s, x = A.sft, l0 = x.lost; a.run(3600);
    const N = { tA: x.tAft, tF: x.tFwd, tI: x.tIb, tT: A.lo.tThrust, bal: x.pAft / (SFT.uaSea * (x.tAft - A.env.tSea) + SFT.uaCirc * (x.tAft - A.env.tER)), dp: x.dp, loss: x.lost - l0, kW: x.pLoss, calc: oilPressure('high', x.tkH) - seaPressure(A.bal.dA) };
    a.fault('st_seal', 1); a.run(60); const k1 = x.tkH, l1 = x.lost, w1 = x.water; a.run(1200);
    const H = { rate: (x.lost - l1) * 3, bal: (k1 - x.tkH) * SFT.vTank - (x.lost - l1) + (x.water - w1) };
    a.valve('stHigh', 0, 'Stern tube: valve of the HIGH gravity tank'); a.run(3); a.valve('stLow', 1, 'Stern tube: valve of the LOW gravity tank'); a.run(180); const k2 = x.tkL, l2 = x.lost, w2 = x.water; a.run(1200);
    const L = { dp: x.dp, out: (x.lost - l2) * 3, wat: (x.water - w2) * 3, up: x.tkL - k2, al: alarm(A, 'ST-DP-L'), use: tankInUse(A), tA: x.tAft };
    const b = ic('sea'), B = b.s; B.bal.cargo = 0; Object.assign(B.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); b.run(900);
    const P = { dA: B.bal.dA, dp: B.sft.dp, al: alarm(B, 'ST-DP-H') }; b.valve('stHigh', 0, 'Stern tube: valve of the HIGH gravity tank'); b.run(3); b.valve('stLow', 1, 'Stern tube: valve of the LOW gravity tank'); b.run(600);
    const Q = { dp: B.sft.dp, al: alarm(B, 'ST-DP-H') || alarm(B, 'ST-DP-L') };
    const c = ic('sea'), C = c.s; c.fault('ib_cool', 1); const tC = until(c, (z) => alarm(z, 'IB-TH'), 7200, 5); c.run(7200 - Math.max(tC, 0));
    const I = { t: tC, T: C.sft.tIb, hh: alarm(C, 'IB-THH'), sld: C.mec.sld };
    const d = ic('sea'), D = d.s; d.fault('ib_oil', 1); const tL = until(d, (z) => alarm(z, 'IB-LVL'), 3600, 5), tAt = D.sft.tIb; d.set('sft.req', 'ib', 'Intermediate shaft bearing: oil topped up'); d.run(600);
    const O = { t: tL, tAt, T: D.sft.tIb, lvl: D.sft.ibLvl, al: alarm(D, 'IB-TH') };
    const pass = [N.tA, N.tF, N.tI].every((t) => t > 40 && t < 55) && Math.abs(N.bal - 1) < 0.03 && Math.abs(N.dp - SFT.dpRef) < 0.1 && Math.abs(N.dp - N.calc) < 0.01 && N.loss < 0.2
      && H.rate > 35 && H.rate < 55 && Math.abs(H.bal) < 0.2
      && L.use === 'low' && L.dp < 0 && L.al && L.out < 0.12 * H.rate && L.wat > 5 && L.up > 0.02
      && P.dp > SFT.dpHigh && P.al && Q.dp > 0.2 && Q.dp < SFT.dpHigh && !Q.al
      && I.t > 1200 && I.t < 3600 && I.T < 75 && !I.hh && !I.sld
      && O.t > 300 && Math.abs(O.tAt - N.tI) < 2 && O.lvl > 0.5 && !O.al && O.T < 55;
    return { pass: !!pass, obs: `after an hour: aft ${f1(N.tA)} °C, forward ${f1(N.tF)} °C, intermediate ${f1(N.tI)} °C, thrust pads ${f1(N.tT)} °C; friction / heat given off ${N.bal.toFixed(3)}; oil +${N.dp.toFixed(2)} bar above the sea (from tank height and draught: +${N.calc.toFixed(2)} bar), ${N.loss.toFixed(2)} l lost, friction of the shaft line ${f1(N.kW)} kW; seal failed: ${H.rate.toFixed(0)} l/h to the sea, balance of the tank ${H.bal.toFixed(2)} l; LOW tank: ${L.dp.toFixed(2)} bar, ${L.al ? 'alarm' : 'NO alarm'}, oil out ${f1(L.out)} l/h, water in ${f1(L.wat)} l/h, tank +${(L.up * 100).toFixed(0)} %; ballast, draught aft ${f1(P.dA)} m: HIGH tank +${P.dp.toFixed(2)} bar${P.al ? ' with alarm' : ''}, LOW tank +${Q.dp.toFixed(2)} bar${Q.al ? ' WITH alarm' : ''}; intermediate bearing without cooling: alarm after ${(I.t / 60).toFixed(0)} min, ${f1(I.T)} °C after two hours${I.sld ? ', SLOW-DOWN' : ''}; losing oil: level alarm after ${(O.t / 60).toFixed(0)} min at ${f1(O.tAt)} °C, topped up to ${(O.lvl * 100).toFixed(0)} %, ${f1(O.T)} °C ten minutes later` };
  });
test('B-20', 'Table 4-3 item 1.1.1 (main engine; provided in addition: compressor map of the turbocharger in corrected speed and flow, surge line, surging and its causes, washing in service)', 'Turbocharger: working point on the compressor map, surging with a fouled compressor, reduced speed, washing, acceleration',
  'At sea read the working point on the compressor map after ten minutes, then at full ahead (85 rev/min). On a second ship put deposits on the compressor: half way, read after 20 minutes; then three quarters, and read the scavenge air pressure for a minute once the surging has started, and the exhaust temperature after five minutes. Reduce the speed by 10 rev/min with the fine setting, wash the compressor in service, take the fine setting back and read for 15 minutes. On a third ship go from stand-by to navigation full and watch the distance to the surge line; repeat it with the compressor 60 % fouled. On a fourth ship put deposits on the nozzle ring of the turbine.',
  'Sound engine at sea: working point within 3 % of the line of best efficiency, 15 to 20 % of the flow above the surge line, pressure ratio as the clean map gives it, efficiency from the temperatures within half a point of the map; at full ahead further from the surge line. Compressor half fouled: pressure rise 5 to 7 % below the map, no surging. Three quarters: surging within two minutes with its alarm, scavenge pressure pulsating by 0.2 to 0.8 bar ' + (60 / TCM.period).toFixed(0) + ' times a minute, exhaust more than 60 K hotter. 10 rev/min less: surging gone within two minutes at more than 50 % load. After the washing less than a third of the deposits, no surging at sea speed, pressure rise within 4 % of the map. Acceleration: no surging with the clean compressor although the distance to the surge line falls below 12 % of the design flow; surging on the way up with the fouled one. Nozzle ring: turbocharger faster than before, surging.',
  'Surging is heard before it is understood. The trainee must be able to stop it at once, to tell from the readings which side of the turbocharger is fouled, and to know that the remedy for the compressor needs load.',
  () => {
    const xOf = (s) => s.me.tcPhi / tcDesignFlow(s.me.tcNc), marg = (s) => xOf(s) / tcSurgeX(s.me.tcNc) - 1, rise = (s) => (s.me.pic - 1) / (tcPic(s.me.tcNc, s.me.tcPhi) - 1);
    const watch = (sim, sec) => { const me = sim.s.me; let sg = 0, mn = 9, lo = 99, hi = 0; for (let k = 0; k < sec * 20; k++) { sim.step(); sg += me.surge ? 0.05 : 0; if (me.tcNc > 0.3) mn = Math.min(mn, me.tcX - tcSurgeX(me.tcNc)); lo = Math.min(lo, me.pScav); hi = Math.max(hi, me.pScav); } return { sg, mn, lo, hi }; };
    const a = ic('sea'), A = a.s; a.run(600);
    const N = { x: xOf(A), m: marg(A), r: rise(A), eta: ((A.env.tER + 273.15) * (Math.pow(A.me.pic, 0.2857) - 1)) / (A.me.tComp - A.env.tER), map: ME.etaC * tcEtaMap(xOf(A)), n: A.me.ntc * ME.ntcR, pic: A.me.pic, q: A.me.mAir, tx: A.me.tExh, sg: A.me.surge };
    a.bridge(8); a.telegraph(8); a.run(1500); const F = { m: marg(A), n: A.me.ntc * ME.ntcR };
    const b = ic('sea'), B = b.s; b.run(300); const t0 = B.me.tExh; b.fault('tc_comp_foul', 0.5); b.run(1200);
    const H = { r: rise(B), sg: B.me.surge, m: marg(B), tx: B.me.tExh };
    b.fault('tc_comp_foul', 0.75); const tS = until(b, (z) => !!z.me.surge, 300, 0.5), tA = until(b, (z) => alarm(z, 'ME-TC-SURGE'), 30, 0.5); b.run(60); const n0 = B.me.nSurge, w = watch(b, 60), cyc = B.me.nSurge - n0; b.run(240);
    const S = { t: tS, al: tA >= 0, lo: w.lo, hi: w.hi, cyc, tx: B.me.tExh, rpm: B.me.rpm };
    b.set('mec.fine', -10, 'Speed fine setting'); const tE = until(b, (z) => !z.me.surge, 300, 0.5); b.run(120); const R = { t: tE, rpm: B.me.rpm, load: B.me.load, sg: B.me.surge };
    b.set('mt.req', 'start:tcwc', 'Permit to work signed'); const tW = until(b, (z) => z.f.tc_comp_foul < 0.5, 3600, 5); b.run(30); b.set('mec.fine', 0, 'Speed fine setting'); const w2 = watch(b, 900);
    const W = { t: tW, f: B.f.tc_comp_foul, sg: w2.sg, r: rise(B), rpm: B.me.rpm, m: marg(B) };
    const c = ic('standby'); c.bridge(9); c.telegraph(9); const wc = watch(c, 1500);
    const d = ic('standby'); d.fault('tc_comp_foul', 0.6); d.run(30); d.bridge(9); d.telegraph(9); const wd = watch(d, 900);
    const e = ic('sea'), E = e.s; e.run(300); const nE = E.me.ntc; e.fault('tc_nozzle', 0.6); const tN = until(e, (z) => !!z.me.surge, 600, 0.5);
    const pass = Math.abs(N.x - 1) < 0.03 && N.m > 0.15 && N.m < 0.2 && Math.abs(N.r - 1) < 0.003 && Math.abs(N.eta - N.map) < 0.005 && !N.sg && F.m > N.m
      && H.r > 0.93 && H.r < 0.95 && !H.sg
      && S.t >= 0 && S.t < 120 && S.al && S.hi - S.lo > 0.2 && S.hi - S.lo < 0.8 && Math.abs(S.cyc - 60 / TCM.period) < 1 && S.tx > t0 + 60
      && R.t >= 0 && R.t < 120 && !R.sg && R.load > 50
      && W.t >= 0 && W.f < 0.33 && W.sg === 0 && W.r > 0.96 && W.rpm > 113
      && wc.sg === 0 && wc.mn > 0 && wc.mn < 0.12 && c.s.me.rpm > 110 && wd.sg > 3 && !d.s.me.surge
      && tN >= 0 && E.me.ntc > nE;
    return { pass: !!pass, obs: `sound engine at sea: ${f0(N.n)} rev/min, ${N.q.toFixed(2)} kg/s, pressure ratio ${N.pic.toFixed(2)}, flow ${(100 * N.x).toFixed(1)} % of the line of best efficiency and ${(100 * N.m).toFixed(1)} % above the surge line, pressure rise ${(100 * (N.r - 1)).toFixed(1)} % against the map, efficiency ${(100 * N.eta).toFixed(1)} % (map ${(100 * N.map).toFixed(1)} %); at full ahead ${f0(F.n)} rev/min, ${(100 * F.m).toFixed(0)} % above the surge line. Compressor half fouled: pressure rise ${(100 * (H.r - 1)).toFixed(1)} %, exhaust ${f0(H.tx)} °C (${f0(t0)} °C clean), ${(100 * H.m).toFixed(1)} % above the surge line of the clean map, ${H.sg ? 'SURGING' : 'no surging'}. Three quarters: surging after ${f0(S.t)} s, alarm ${S.al ? 'given' : 'MISSING'}, scavenge air ${S.lo.toFixed(2)} to ${S.hi.toFixed(2)} bar, ${f0(S.cyc)} cycles in a minute, exhaust ${f0(S.tx)} °C at ${f0(S.rpm)} rev/min. Fine setting −10: surging gone after ${f0(R.t)} s at ${f0(R.rpm)} rev/min and ${f0(R.load)} % load. Washing finished after ${f0(W.t / 60)} min: deposits ${(100 * W.f).toFixed(0)} %; back at ${f0(W.rpm)} rev/min ${W.sg.toFixed(1)} s of surging in 15 minutes, pressure rise ${(100 * (W.r - 1)).toFixed(1)} %, ${(100 * W.m).toFixed(1)} % above the surge line. Acceleration, clean: ${wc.sg.toFixed(1)} s of surging, smallest distance ${(100 * wc.mn).toFixed(1)} % of the design flow; 60 % fouled: ${wd.sg.toFixed(1)} s of surging on the way up. Nozzle ring 60 % fouled: turbocharger from ${f0(nE * ME.ntcR)} to ${f0(E.me.ntc * ME.ntcR)} rev/min, surging after ${f0(tN)} s.` };
  });
test('B-21', 'Table 4-3 item 1.1.1 (fire pump; provided in addition: fire main as a pipe network with hydrants, hoses and nozzles, relief valve, emergency fire pump with suction lift, priming and NPSH)', 'Fire main: pump curve and hydrant pressures, burst pipe in the engine room, emergency fire pump loaded and at a light draught',
  'At sea, loaded, start the main fire pump against the closed main and read the pressures; open two hoses with 16 mm nozzles at the bridge deck and two at the forecastle. Let the fire main burst in the engine room and read after two minutes. Stop the pump, shut the isolating valve between engine room and deck, start the emergency fire pump, read after a minute. On a second ship at ballast draught shut the isolating valve and start the emergency fire pump, time the pressure, open two hoses at the bridge deck, then change to 19 mm nozzles and open two hoses each at the forecastle and midships. On a third ship let the emergency fire pump run against the closed deck main until its alarm, then open one hose.',
  'Closed main: the relief valve (10 bar) opens and keeps 20 to 45 m3/h through the pump; the hydrant pressures differ by their height alone. Four hoses: working point on the pump curve within 0.5 m, each jet as its nozzle pressure gives it, what the pump delivers is what leaves; bridge deck above 5 bar. Burst pipe: 40 to 60 m3/h into the engine room, every pressure lower, water in the bilge. Emergency pump with the engine room shut off: nothing to the leak, all four hoses above 2.7 bar, no cavitation. Ballast draught: pump more than 2.5 m above the water line, pressure only after the priming time (10 s + 8 s per metre of lift, within 6 s), suction gauge at minus the lift; two hoses at the bridge deck above 2.7 bar; six hoses with 19 mm nozzles: flow limited where the NPSH available equals the NPSH required, head below the curve, alarm for the suction. Against the closed main: casing above 60 °C with its alarm after 5 to 30 minutes, cool again two minutes after a hose is opened.',
  'The emergency fire pump is the one that is left when the engine room is lost. The trainee has to know that it must be primed at a light draught, that it can be asked for more than its suction gives, and that the burst section has to be shut off before it can hold the deck main.',
  () => {
    const hose = (sim, i, n) => sim.set(`fm.h.${i}`, n, 'Fire hoses'), TOP = 3, FWD = 5, MID = 4, inUse = (x) => Math.min(...x.st.filter((r, i) => x.h[i]).map((r) => r.p));
    const a = ic('sea'), A = a.s, x = A.fm; a.motor('firep', 'start'); a.run(60);
    const C = { p: x.pFp, rel: x.qRel, top: x.st[TOP].p, er: x.st[0].p, dz: Math.abs(x.st[0].p - x.st[TOP].p - barOf(FM.stn[TOP].z - FM.stn[0].z)), bal: Math.abs(x.qFp - x.qRel) };
    hose(a, TOP, 2); hose(a, FWD, 2); a.run(60);
    const J = { top: x.st[TOP].p, fwd: x.st[FWD].p, q: x.qHose, qp: x.qFp, jet: Math.abs(x.st[FWD].q / 2 - jetFlow(16, x.st[FWD].pn)), curve: Math.abs(x.hpFp - pumpHead(FM.fp, x.qFp)), bal: Math.abs(x.qFp - x.qRel - x.qHose), hp: x.hpFp };
    const w0 = A.blg.wAftS; a.fault('fm_leak', 0.8); a.run(120);
    const L = { q: x.qLeak, top: x.st[TOP].p, w: A.blg.wAftS - w0, al: alarm(A, 'FM-P-L') };
    a.motor('firep', 'stop'); a.valve('fmIsoEr', 0, 'Isolating valve of the fire main'); a.motor('efp', 'start'); a.run(60);
    const E = { q: x.qEfp, leak: x.qLeak, lo: inUse(x), top: x.st[TOP].p, cav: x.cav, curve: Math.abs(x.hpEfp - pumpHead(FM.efp, x.qEfp)), er: x.pFp };
    const b = ic('sea'), B = b.s, y = B.fm; B.bal.cargo = 0; Object.assign(B.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); b.run(900);
    const lift = suctionLift(B.bal.dA), pr0 = y.prime; b.valve('fmIsoEr', 0, 'Isolating valve of the fire main'); b.motor('efp', 'start'); const tP = until(b, (z) => z.fm.pDeck > 6, 120, 0.5); b.run(10);
    const P = { d: B.bal.dA, lift, pr0, t: tP, calc: primeTime(B.bal.dA), suc: y.pSuc };
    hose(b, TOP, 2); b.run(60); const T2 = { top: y.st[TOP].p, q: y.qEfp, cav: y.cav };
    b.set('fm.noz', 19, 'Nozzle size'); hose(b, FWD, 2); hose(b, MID, 2); b.run(60);
    const K = { q: y.qEfp, lim: qCavitation(B.bal.dA), a: y.npsha, r: y.npshr, cav: y.cav, hp: y.hpEfp, curve: pumpHead(FM.efp, y.qEfp), top: y.st[TOP].p, suc: y.pSuc }; const tK = until(b, (z) => alarm(z, 'EFP-SUC'), 120, 1);
    const c = ic('sea'), Cc = c.s; c.valve('fmIsoEr', 0, 'Isolating valve of the fire main'); c.motor('efp', 'start'); const tH = until(c, (z) => alarm(z, 'FP-TH'), 3600, 5), tMax = Cc.fm.tEfp; hose(c, TOP, 1); c.run(120);
    const H = { t: tH, tMax, tEnd: Cc.fm.tEfp };
    const pass = C.p > FM.relSet && C.p < FM.relSet + 1.2 && C.rel > 20 && C.rel < 45 && C.dz < 0.02 && C.bal < 0.5
      && J.curve < 0.5 && J.jet < 0.05 && J.bal < 0.5 && J.top > 5 && J.q > 80
      && L.q > 40 && L.q < 60 && L.top < J.top - 0.3 && L.w > 1
      && E.leak === 0 && E.lo > FM.pMin && !E.cav && E.curve < 0.5 && E.er < 0.5 && E.q > 60
      && P.lift > 2.5 && P.pr0 < 0.05 && P.t >= 0 && Math.abs(P.t - P.calc) < 6 && Math.abs(P.suc - barOf(-P.lift)) < 0.03
      && T2.top > FM.pMin && !T2.cav
      && K.cav === 1 && Math.abs(K.q - K.lim) < 0.5 && Math.abs(K.a - K.r) < 0.05 && K.hp < K.curve - 5 && tK >= 0
      && H.t > 300 && H.t < 1800 && H.tMax > FM.tHigh && H.tEnd < 32;
    return { pass: !!pass, obs: `closed main: ${f2(C.p)} bar at the pump, ${f0(C.rel)} m3/h through the relief valve, engine room ${f1(C.er)} bar, bridge deck ${f1(C.top)} bar; four hoses: ${f0(J.qp)} m3/h at ${f0(J.hp)} m (curve within ${J.curve.toFixed(2)} m), bridge deck ${f1(J.top)} bar, forecastle ${f1(J.fwd)} bar; burst pipe: ${f0(L.q)} m3/h into the engine room, bridge deck ${f1(L.top)} bar, ${f1(L.w)} m3 in the bilge after two minutes; emergency pump with the engine room shut off: ${f0(E.q)} m3/h, lowest hydrant in use ${f1(E.lo)} bar, nothing to the leak; ballast (${f1(P.d)} m aft): lift ${f1(P.lift)} m, pressure after ${f0(P.t)} s (priming time ${f0(P.calc)} s), suction gauge ${f2(P.suc)} bar; two hoses at the bridge deck ${f1(T2.top)} bar; six hoses with 19 mm nozzles: ${f0(K.q)} m3/h (limit ${f0(K.lim)} m3/h), NPSH ${f1(K.a)} / ${f1(K.r)} m, head ${f0(K.hp)} m instead of ${f0(K.curve)} m, bridge deck ${f1(K.top)} bar, suction alarm ${tK >= 0 ? 'given' : 'missing'}; closed main: ${f1(H.tMax)} °C with its alarm after ${f0(H.t / 60)} min, ${f0(H.tEnd)} °C two minutes after a hose was opened` };
  });
test('B-22', 'Table 4-3 item 1.1.1 (sea water and fresh water cooling systems; provided in addition: each central cooler with the temperatures, flows and pressure drops of both sides and its heat transfer against the clean value, back-flushing, sea chests against draught and weather, handwheel of the temperature control valve)', 'Central coolers and sea water system: heat balance, fouled plates, blocked inlet and back-flushing, sea chests in ballast, control valve by hand',
  'At sea read both central coolers after 15 minutes. Raise the sea temperature to 32 °C. On a second ship foul the plates of both coolers (0.8) and read after 30 minutes. On a third ship at 30 °C block the sea water inlet of No.1 (0.8), read after 15 minutes, back-flush No.1 until its flow is back and read again 15 minutes after the back-flushing is ended. On a fourth ship in ballast change to the high sea chest, then let the weather rise to moderate and to heavy; change back to the low sea chest. On a fifth ship fail the actuator of the temperature control valve, raise the sea temperature to 30 °C, wait for the alarm, engage the handwheel and open the valve to 75 %.',
  'Sound plant: LT water at its set point with the valve partly open; for one cooler the heat from the sea water (flow × rise), from the LT water (flow × fall) and from k·A × logarithmic mean temperature difference agree within 2 %; the heat to the sea is the heat load of the plant within 3 %; the sea water pump works on its curve. At 32 °C the valve opens further and holds the set point. Fouled plates: k·A 40 to 65 % of the clean value at the same flows, mean temperature difference at least 2 K larger, no alarm. Blocked inlet: the same sea water pressure drop on both coolers, less than 40 % of the flow through No.1, its sea water outlet at least 4 K warmer, k·A as clean. Back-flushing clears it within two minutes; afterwards both coolers equal and the valve where it was. Ballast: less than a metre of water above the high chest; calm no air; moderate sea: air drawn, pressure swinging; heavy sea: suction lost with the pressure alarm; on the low chest full flow again. Failed actuator: valve does not follow, LT temperature above 38 °C, alarm for the position; by the handwheel below 37.5 °C again.',
  'The temperature control valve hides a cooler that is losing capacity until it is fully open, usually in warm water and at full power. The trainee has to read the coolers before that, tell fouled plates from a blocked inlet, and choose the sea chest for the place and the draught.',
  () => {
    const cS = (c) => (c.q * 1025 / 3600) * CP_SW, cF = (c) => (c.qf * 990 / 3600) * CP_W;
    const a = ic('sea'), A = a.s; a.run(900); const c = A.sw.c[0];
    const N = { t: A.lt.tSup, x: A.lt.x, kw: c.kw, qs: cS(c) * (c.tSw - A.env.tSea) / 1000, qf: cF(c) * (A.lt.tRet - c.tFw) / 1000, qk: c.ua * c.lmtd / 1000, sea: A.sw.qCc / 1000, plant: A.lt.q / 1000, pump: Math.abs(A.sw.p - 0.3 + A.sw.dpStr - CC.p0 * (1 - (A.sw.flow / CC.qMax) ** 2)), lm: c.lmtd, q: A.sw.flow, al: A.al.n };
    A.env.tSea = 32; a.run(1800); const W = { x: A.lt.x, t: A.lt.tSup };
    const b = ic('sea'), B = b.s; b.fault('cc_foul', 0.8); b.run(1800); const F = { k: B.sw.c[0].k, lm: B.sw.c[0].lmtd, x: B.lt.x, t: B.lt.tSup, al: B.al.n, q: B.sw.flow };
    const d = ic('sea'), D = d.s, dc = D.sw.c; D.env.tSea = 30; d.run(900); const x0 = D.lt.x; d.fault('cc1_plug', 0.8); d.run(900);
    const P = { q1: dc[0].q, q2: dc[1].q, dp: Math.abs(dc[0].dpS - dc[1].dpS), t1: dc[0].tSw, t2: dc[1].tSw, k: dc[0].k, x: D.lt.x };
    d.set('sw.bf.0', 1, 'No.1 central cooler: back-flushing'); const tB = until(d, (z) => !z.f.cc1_plug, 300, 1); d.run(20); d.set('sw.bf.0', 0, 'No.1 central cooler: back-flushing'); d.run(900);
    const R = { t: tB, dq: Math.abs(dc[0].q - dc[1].q), x: D.lt.x };
    const e = ic('sea'), E = e.s; E.bal.cargo = 0; Object.assign(E.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); E.v.stHigh = 0; E.v.stLow = 1; e.run(900);
    e.valve('swHigh', 1, 'High sea suction'); e.run(5); e.valve('swLow', 0, 'Low sea suction'); e.run(300); const H0 = { cover: E.sw.cover, air: E.sw.air, q: E.sw.flow };
    E.env.weather = 0.5; e.run(60); let lo = 9, hi = 0; for (let k = 0; k < 1200; k++) { e.step(); lo = Math.min(lo, E.sw.p); hi = Math.max(hi, E.sw.p); } const H1 = { air: E.sw.air, lo, hi };
    E.env.weather = 0.9; const tL = until(e, (z) => alarm(z, 'SW-PL'), 300, 1); e.run(60); const H2 = { t: tL, q: E.sw.flow };
    e.valve('swLow', 1, 'Low sea suction'); e.run(5); e.valve('swHigh', 0, 'High sea suction'); e.run(600); const H3 = { q: E.sw.flow, air: E.sw.air, al: alarm(E, 'SW-PL') };
    const g = ic('sea'), G = g.s; g.run(600); const xg = G.lt.x; g.fault('lt_valve_stuck', 1); G.env.tSea = 30; const tV = until(g, (z) => alarm(z, 'LT-TCV'), 1800, 5); g.run(900); const V = { t: tV, x: G.lt.x, out: G.ctl.ltT.out, lt: G.lt.tSup };
    g.set('lt.xHand', G.lt.x, null); g.set('lt.hand', 1, 'LT temperature control valve: handwheel engaged'); g.set('lt.xHand', 0.75, 'LT temperature control valve by hand'); g.run(900); const Hh = { lt: G.lt.tSup, x: G.lt.x };
    const pass = Math.abs(N.t - 36) < 0.2 && N.x > 0.15 && N.x < 0.7 && Math.abs(N.qs - N.kw) < 0.02 * N.kw && Math.abs(N.qf - N.kw) < 0.02 * N.kw && Math.abs(N.qk - N.kw) < 0.02 * N.kw && Math.abs(N.sea - N.plant) < 0.03 * N.plant && N.pump < 0.02 && N.al === 0
      && W.x > N.x + 0.25 && Math.abs(W.t - 36) < 0.3
      && F.k > 0.4 && F.k < 0.65 && F.lm > N.lm + 2 && F.al === 0 && F.x > N.x
      && P.dp < 1e-6 && P.q1 < 0.4 * P.q2 && P.t1 > P.t2 + 4 && P.k > 0.999 && R.t >= 0 && R.t < 120 && R.dq < 1 && Math.abs(R.x - x0) < 0.02
      && H0.cover < 1 && H0.air === 0 && H0.q > 500 && H1.air > 0.3 && H1.hi - H1.lo > 0.1 && H2.t >= 0 && H2.q < 100 && H3.q > 500 && H3.air < 0.01 && !H3.al
      && V.t >= 0 && Math.abs(V.x - xg) < 0.005 && V.out > xg + 0.2 && V.lt > 38 && Hh.x === 0.75 && Hh.lt < 37.5;
    return { pass: !!pass, obs: `sound plant: LT ${f1(N.t)} °C with the valve at ${f0(100 * N.x)} %; one cooler ${f0(N.qs)} / ${f0(N.qf)} / ${f0(N.qk)} kW from sea water, LT water and k·A × ${f1(N.lm)} K; ${f0(N.sea)} kW to the sea against ${f0(N.plant)} kW heat load; pump within ${N.pump.toFixed(3)} bar of its curve at ${f0(N.q)} m3/h; sea 32 °C: valve ${f0(100 * W.x)} %, LT ${f1(W.t)} °C; fouled plates: k·A ${f0(100 * F.k)} % of the clean value, mean difference ${f1(F.lm)} K, valve ${f0(100 * F.x)} %, sea water ${f0(F.q)} m3/h; blocked inlet: ${f0(P.q1)} and ${f0(P.q2)} m3/h at the same pressure drop, sea water out ${f1(P.t1)} and ${f1(P.t2)} °C, valve ${f0(100 * x0)} -> ${f0(100 * P.x)} %; back-flushed clear in ${f0(R.t)} s, valve back at ${f0(100 * R.x)} %; ballast: ${f2(H0.cover)} m above the high chest, calm ${f0(H0.q)} m3/h without air; moderate sea: ${f0(100 * H1.air)} % air, ${f2(H1.lo)} to ${f2(H1.hi)} bar; heavy sea: suction lost (${f0(H2.q)} m3/h), pressure alarm ${H2.t >= 0 ? 'given' : 'missing'}; low chest: ${f0(H3.q)} m3/h; failed actuator: valve ${f0(100 * V.x)} % against an order of ${f0(100 * V.out)} %, LT ${f1(V.lt)} °C, position alarm ${V.t >= 0 ? 'given' : 'missing'}; handwheel at 75 %: LT ${f1(Hh.lt)} °C` };
  });

test('B-23', 'Table 4-4 item 2.1.1 (auxiliary boiler; provided in addition: water level with thermal expansion, swell and shrink, gauge glass with its cocks beside the remote level, one and two element level control, feed pumps on their curve against the drum pressure, hotwell temperature and suction head)', 'Boiler water level and feed: swell and shrink, a false level, the gauge glass, feed pump and hotwell',
  'In port read level, feed and steam flow over ten minutes. Put a consumer of 0.5 MW on with two element control and, on a second plant, with single element control; read level and feed 5 s later and follow the level for 15 minutes. On a third plant stop the burner by a flame failure. On a fourth blow the gauge glass down, then choke its water cock, lower the level set point to 40 % and blow down again after 15 minutes. On a fifth let the level transmitter read high (severity 1) and wait. On a sixth wear feed pump 1 out (0.6, then 1). On a seventh let the steam traps blow through (1) for 50 minutes. From the condition with one generator running raise steam to 6.5 bar with the feed valve shut.',
  'Steady: level within 1 % of the set point, glass and remote level within 0.5 %; over ten minutes feed less steam equals the change of the water in the boiler within 3 kg; the feed pump works on its curve within 0.1 bar. Load step: the level rises by more than 1 % in 5 s while the water in the boiler does not increase; with two elements the feed has risen by more than 15 %, with a single element it has fallen by more than 30 %; the level stays within 5 % of the set point with either. Burner stop: the level drops by more than 1 % within seconds with the same water in the boiler. Gauge glass: sound, steam blows from the steam side and water from the water side; with the water cock choked the glass stands more than 5 % above the remote level after the set point change and nothing blows from the water side. Transmitter reading high: no level alarm; the low-low level switch stops the burner with the glass at 15 % and the remote level above 45 %. Worn pump: at 0.6 more than 2.5 bar less feed pressure and the valve more than 15 % further open with the level held; at 1 the feed pressure alarm, the stand-by pump starts within 15 s and the level stays above 45 %. Traps: hotwell above 99 °C with its alarm, less suction head available than required, pump cavitating, feed pressure below 11 bar. Raising steam: the level rises from 30–40 % to 48–60 % with less than 60 kg of water lost, as the density of water at that temperature requires within 1.5 % of the scale.',
  'The water level is the first safety of a boiler and the one most easily misread: it rises when water is being lost and falls when it is being gained, the remote level and every level alarm hang on one transmitter, and a gauge glass with a choked cock shows a level that is not there. Feed pump and hotwell decide whether the water gets into the boiler at all.',
  () => {
    const port = (lc2) => { const x = ic('inport'); x.s.stm.lc2 = lc2; x.run(900); return x; };
    const cock = (x, k, v) => x.set(`stm.gg.${k}`, v, 'Boiler gauge glass cock');
    // steady
    const a = port(1), A = a.s.stm, m0 = A.mw; let fd = 0, ev = 0; for (let i = 0; i < 600; i++) { a.run(1); fd += A.feed / 3600; ev += A.evap; }
    const N = { lvl: A.level, gl: Math.abs(A.gg.lvl - A.level), bal: Math.abs(A.mw - m0 - (fd - ev)), pump: Math.abs(A.pFw - FW.p0 * (1 - (A.feed / 3600 / FW.qMax) ** 2)), al: a.s.al.n };
    // load step with two elements and with one
    const stepUp = (x) => { const st = x.s.stm, l0 = st.level, q0 = st.feed, w0 = st.mw; st.dem.test = 0.5e6; x.run(5); const r = { dl: st.level - l0, dq: st.feed / q0, dw: st.mw - w0, lo: st.level, hi: st.level }; for (let i = 0; i < 900; i++) { x.run(1); r.lo = Math.min(r.lo, st.level); r.hi = Math.max(r.hi, st.level); } return r; };
    const S2 = stepUp(a), b = port(0), S1 = stepUp(b);
    // burner stop
    const c = port(1), C = c.s.stm, cl = C.lvl, cw = C.mw; c.fault('blr_flame', 1); until(c, (z) => z.stm.brn.state === 'lockout', 30, 0.5); c.run(6); const Bs = { dl: C.lvl - cl, dw: Math.abs(C.mw - cw) };
    // gauge glass
    const d = port(1), D = d.s.stm, g = D.gg; cock(d, 'w', 0); cock(d, 'd', 1); d.run(5); const b1 = g.blow; cock(d, 's', 0); cock(d, 'w', 1); d.run(5); const b2 = g.blow; cock(d, 'd', 0); cock(d, 's', 1); d.run(10); const back = Math.abs(g.lvl - D.lvl);
    d.fault('gg_water_blocked', 1); d.set('ctl.blrLvl.sp', 40, 'Boiler level set point'); d.run(900); const gap = g.lvl - D.level;
    cock(d, 'w', 0); cock(d, 'd', 1); d.run(5); const b3 = g.blow; cock(d, 's', 0); cock(d, 'w', 1); d.run(5); const b4 = g.blow;
    // transmitter
    const e = port(1), E = e.s.stm; e.fault('blr_lvl_tx', 1); let lvlAl = false; const tT = until(e, (z) => { lvlAl = lvlAl || alarm(z, 'BLR-LL'); return z.stm.brn.state === 'lockout'; }, 3600, 2); const X = { t: tT, gl: E.gg.lvl, rem: E.level, why: E.brn.trip };
    // feed pump
    const h = port(1), H = h.s.stm, fv0 = H.fv, pf0 = H.pFw; h.fault('bfw1_worn', 0.6); h.run(900); const W = { dp: pf0 - H.pFw, dv: H.fv - fv0, lvl: H.level, p2: h.s.m.bfw2.on };
    h.fault('bfw1_worn', 1); let wAl = false, t2 = -1, wLow = 99; for (let i = 0; i < 600; i++) { h.run(1); wAl = wAl || alarm(h.s, 'BFW-PL'); if (t2 < 0 && h.s.m.bfw2.on) t2 = i; wLow = Math.min(wLow, H.level); }
    // traps
    const k = port(1), K = k.s.stm; k.fault('stm_traps', 1); k.run(2400); let cav = 1, pMax = 0; for (let i = 0; i < 600; i++) { k.run(1); cav = Math.min(cav, K.cav); pMax = Math.max(pMax, K.pFw); }
    const Tr = { t: K.hw.t, al: alarm(k.s, 'BLR-HW-TH'), a: K.npsha, r: K.npshr, cav, pMax, lvl: K.level };
    // raising steam
    const r = ic('power'), R = r.s.stm, rl = R.level, rw = R.mw, rt = R.t; r.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); r.set('ctl.blrLvl.out', 0, 'Boiler feed valve shut');
    r.motor('bfw1', 'start'); r.set('stm.brn.auto', 1, 'Boiler burner AUTO'); r.set('stm.brn.sw', 1, 'Boiler burner ON'); until(r, (z) => z.stm.p > 1, 7200, 5); r.valve('stmVent', 0); until(r, (z) => z.stm.p > 6.5, 7200, 5);
    const exp = drumLevel(R.mw, R.mb, R.t, R.p), byRho = (rw * FW.rhoRef / rhoF(R.t) - FW.m0) / FW.mSpan, Rs = { l0: rl, l1: R.level, lost: rw - R.mw, err: Math.abs(R.level - exp), rho: Math.abs(R.level - byRho - (drumLevel(R.mw, R.mb, R.t, R.p) - drumLevel(R.mw, 0, R.t, R.p)) + (rw - R.mw) / FW.mSpan) };
    const pass = Math.abs(N.lvl - 50) < 1 && N.gl < 0.5 && N.bal < 3 && N.pump < 0.1 && N.al === 0
      && S2.dl > 1 && S1.dl > 1 && S2.dw < 1 && S1.dw < 1 && S2.dq > 1.15 && S1.dq < 0.7 && S2.lo > 45 && S2.hi < 55 && S1.lo > 45 && S1.hi < 55
      && Bs.dl < -1 && Bs.dw < 8
      && b1 === 'steam' && b2 === 'water' && back < 2 && gap > 5 && b3 === 'steam' && b4 === 'nothing'
      && X.t > 600 && !lvlAl && X.gl < FW.llTrip + 1 && X.rem > 45 && X.why === 'Water level low-low'
      && W.dp > 2.5 && W.dv > 0.15 && Math.abs(W.lvl - 50) < 2 && !W.p2 && wAl && t2 >= 0 && t2 < 15 && wLow > 45
      && Tr.t > 99 && Tr.al && Tr.a < Tr.r && Tr.cav < 0.9 && Tr.pMax < 11 && Math.abs(Tr.lvl - 50) < 3
      && Rs.l0 > 30 && Rs.l0 < 40 && Rs.l1 > 48 && Rs.l1 < 60 && Rs.lost >= 0 && Rs.lost < 60 && Rs.err < 0.5 && Rs.rho < 1.5;
    return { pass: !!pass, obs: `steady: level ${f1(N.lvl)} %, glass within ${f2(N.gl)} %, water balance within ${f1(N.bal)} kg, pump within ${f2(N.pump)} bar of its curve; load step, two elements: level +${f1(S2.dl)} % in 5 s with ${f1(S2.dw)} kg of water, feed × ${f2(S2.dq)}, level ${f1(S2.lo)}…${f1(S2.hi)} %; single element: +${f1(S1.dl)} %, feed × ${f2(S1.dq)}, level ${f1(S1.lo)}…${f1(S1.hi)} %; burner stop: level ${f1(Bs.dl)} % with the water within ${f1(Bs.dw)} kg; glass: ${b1} / ${b2}, back within ${f1(back)} %; water cock choked: glass ${f1(gap)} % above the remote level, ${b3} / ${b4}; transmitter: burner stopped by the level switch after ${f0(X.t / 60)} min with the glass at ${f1(X.gl)} % and the remote level at ${f1(X.rem)} %, no level alarm before; worn pump: ${f1(W.dp)} bar less, valve +${f0(100 * W.dv)} %, level ${f1(W.lvl)} %; worn out: alarm, pump 2 after ${t2} s, lowest level ${f1(wLow)} %; traps: hotwell ${f1(Tr.t)} °C, suction head ${f1(Tr.a)} m against ${f1(Tr.r)} m, feed pressure at most ${f1(Tr.pMax)} bar; raising steam: ${f1(Rs.l0)} -> ${f1(Rs.l1)} % with ${f0(Rs.lost)} kg lost, ${f2(Rs.rho)} % from the density of the water` };
  });

test('B-24', 'Table 4-3 item 1.1.1 (lubricating oil system; provided in addition: automatic back-flushing filter with its cycles and by-pass filter, screw pumps with their leakage against the system, oil charge and level in the sump tank, oil mist by crankcase compartment)', 'Main lubricating oil: automatic filter, pumps, sump level and crankcase oil mist',
  'At sea read flow, pressures and the automatic filter over three hours. Insert the clogging of the candles; when the alarms have come put the by-pass filter in service, have the candles cleaned and put the automatic filter back. On a second plant block the flushing arm and wait for the timer. On a third wear pump 1 lightly, read the inlet pressure, raise the oil temperature by 7 K and read again. Stand-by for departure: stop the pumps for 20 minutes and start one again, reading the sump level. At sea insert a hot crosshead bearing in unit 3 and leave the plant alone; on a last plant do the same in unit 5 with the oil mist detector out of order.',
  'Steady: 210 m³/h and 2.45 bar at the engine, the pumps on their curve within 1 m³/h, three cycles in three hours, all started by the timer. Clogging: cycles by differential pressure, "too frequent" and differential pressure alarm within ten minutes, most of the fouling not removable; inlet pressure above 2 bar throughout; by-pass filter below 0.4 bar; clean candles below 0.33 bar. Arm blocked: no cycle, failure alarm. Worn pump: more leakage and less pressure with the warmer oil. Sump: level up by 1.0 to 1.35 m³ with the pumps stopped and down again by 0.9 m³ within a minute of starting, the charge unchanged. Crosshead bearing: mist in compartment 3 only, no bearing temperature moves, slow-down by the detector, below the limit at slow-down speed. Without the detector: no alarm, no slow-down, the relief valves lift and the engine shuts down.',
  'The lubricating oil system looks after itself until it does not: a filter that flushes more and more often, a level that falls when a pump is started, a pressure that goes down as the oil warms up are all read from trends, not from alarms. The oil mist detector is the only watch on the bearings that carry no sensor; the exercise shows what it sees and what happens without it.',
  () => {
    // steady
    const a = ic('sea'), A = a.s.lo, n0 = A.af.n; const why = new Set(); for (let i = 0; i < 10800; i++) { a.run(1); if (A.af.ph > 0) why.add(A.af.why); }
    const N = { q: A.q, p: A.pIn, curve: Math.abs(A.q - LS.qSwept * (1 - pumpSlip(A.pDis, A.visc))), n: A.af.n - n0, why: [...why].join(), al: a.s.al.n };
    // clogging
    const b = ic('sea'), B = b.s.lo; b.fault('lo_filter', 0.6); let tAf = -1, tDp = -1, pLow = 9; const byDp = new Set();
    for (let i = 0; i < 600; i++) { b.run(1); if (B.af.ph > 0) byDp.add(B.af.why); if (tAf < 0 && alarm(b.s, 'ME-LO-AF')) tAf = i; if (tDp < 0 && alarm(b.s, 'ME-LO-FDP')) tDp = i; pLow = Math.min(pLow, B.pIn); }
    const C = { tAf, tDp, share: B.af.perm / B.filt, dp: B.dpFilt, why: [...byDp].join() };
    b.set('lo.af.byp', 1, 'LO by-pass filter in service'); b.run(30); C.byp = B.dpFilt; pLow = Math.min(pLow, B.pIn);
    b.set('mt.rate', 30, null); b.set('mt.req', 'start:lofilt', 'Permit to work signed'); C.job = until(b, (z) => !z.f.lo_filter, 3600, 5) >= 0; b.set('lo.af.byp', 0, 'LO automatic filter in service'); b.run(60); C.clean = B.dpFilt; pLow = Math.min(pLow, B.pIn);
    // flushing arm
    const c = ic('sea'), cn = c.s.lo.af.n; c.fault('lo_af_fail', 1); c.run(3700); const Arm = { n: c.s.lo.af.n - cn, al: alarm(c.s, 'ME-LO-AFF') };
    // worn pump, warm oil
    const d = ic('sea'), D = d.s.lo; d.s.m.lop2.stby = 0; d.fault('lop1_wear', 0.1); d.run(120); const W = { s0: D.slip, p0: D.pIn, t0: D.tIn }; d.set('ctl.loT.sp', 52, 'LO temperature set-point'); d.run(1800); W.s1 = D.slip; W.p1 = D.pIn; W.t1 = D.tIn;
    // sump level
    const e = ic('standby'), E = e.s.lo, l0 = E.sump, c0 = E.charge; e.s.m.lop1.stby = 0; e.s.m.lop2.stby = 0; e.motor('lop1', 'stop'); e.motor('lop2', 'stop'); e.run(1200); const l1 = E.sump; e.motor('lop1', 'start'); e.run(60);
    const L = { up: l1 - l0, down: l1 - E.sump, charge: Math.abs(E.charge - c0), err: Math.abs(E.sump - sumpVolume(E.charge, E.circ, E.tSump)), al: alarm(e.s, 'ME-LO-SUMP') };
    // crosshead bearing
    const g = ic('sea'), G = g.s.lo; g.fault('xhd3', 0.12); g.run(120); const M = { m3: G.om[2], rest: Math.max(...G.om.filter((_, i) => i !== 2)), brg: Math.max(...G.brg) - Math.min(...G.brg) };
    M.t = until(g, (z) => z.mec.sld === 1, 3000, 1); M.why = g.s.mec.sldReason; M.omd = alarm(g.s, 'ME-OMD'); g.run(900); M.slow = G.om[2]; M.rpm = g.s.me.rpm; M.ccx = G.ccx;
    // without the detector
    const h = ic('sea'), H = h.s.lo; h.fault('omd_fail', 1); h.fault('xhd5', 0.5); let omd = false, sld = false; const tX = until(h, (z) => { omd = omd || alarm(z, 'ME-OMD'); sld = sld || !!z.mec.sld; return z.lo.ccx === 1; }, 3000, 1); h.run(5);
    const X = { t: tX, omd, sld, sd: h.s.mec.sd, why: h.s.mec.sdReason, fail: alarm(h.s, 'ME-OMD-F') };
    const pass = Math.abs(N.q - 210) < 2 && Math.abs(N.p - 2.45) < 0.08 && N.curve < 1 && N.n === 3 && N.why === 'timer' && N.al === 0
      && C.tAf >= 0 && C.tDp >= 0 && C.share > 0.8 && C.why === 'differential pressure' && pLow > 2 && C.byp < 0.4 && C.job && C.clean < 0.33
      && Arm.n === 0 && Arm.al
      && W.s0 > 0.1 && W.s1 > W.s0 && W.p1 < W.p0 - 0.05 && W.p1 > 1.8 && W.t1 > W.t0 + 5
      && L.up > 1.0 && L.up < 1.35 && L.down > 0.9 && L.charge < 1e-6 && L.err < 1e-6 && !L.al
      && M.m3 > M.rest + 0.1 && M.brg < 0.5 && M.t > 300 && M.omd && /mist/i.test(M.why) && M.slow < 0.8 && M.rpm < 50 && !M.ccx
      && X.t > 0 && !X.omd && !X.sld && X.sd === 1 && X.fail;
    return { pass: !!pass, obs: `steady: ${f0(N.q)} m³/h, ${f2(N.p)} bar, pumps within ${f2(N.curve)} m³/h of their curve, ${N.n} cycles in three hours (${N.why}); clogging: "too frequent" after ${f0(C.tAf)} s, differential pressure alarm after ${f0(C.tDp)} s, ${f0(100 * C.share)} % of the fouling not removable, lowest inlet pressure ${f2(pLow)} bar, by-pass filter ${f2(C.byp)} bar, clean candles ${f2(C.clean)} bar; arm blocked: ${Arm.n} cycles in the hour, failure alarm ${Arm.al ? 'on' : 'missing'}; worn pump: leakage ${f1(100 * W.s0)} % and ${f2(W.p0)} bar at ${f1(W.t0)} °C, ${f1(100 * W.s1)} % and ${f2(W.p1)} bar at ${f1(W.t1)} °C; sump: +${f2(L.up)} m³ with the pumps stopped, −${f2(L.down)} m³ a minute after starting, charge unchanged; crosshead bearing: ${f2(M.m3)} mg/l in compartment 3 against ${f2(M.rest)}, bearing temperatures within ${f1(M.brg)} K, slow-down after ${f0(M.t / 60)} min (${M.why}), ${f2(M.slow)} mg/l at ${f0(M.rpm)} rpm; detector out of order: no oil mist alarm, relief valves lift after ${f0(X.t / 60)} min (${X.why})` };
  });

test('B-25', 'Table 4-3 item 1.1.1 (fresh water cooling system; provided in addition: level of the expansion tank from the mass and the temperature of the water, static pressure and boiling point at the cylinder covers, combustion gas from a cracked cover with the deaerating tank, air left after work and the vent cocks)', 'Jacket cooling water: expansion tank level, pressure at the covers, gas and air',
  'Compare the expansion tank level of the cold plant, the plant in port and the plant at sea. At sea read the pressures and the boiling point at the covers, then stop the jacket water pumps for a moment. On a second plant insert a leak and time the low level alarm. On a third insert a cracked cover, read level, pressure and gas, reduce the load, cut out the fuel of another cylinder and then of the cracked one. On a fourth, in port with air in the covers after work, open the vent cocks with a pump running, top up, shut them.',
  'One charge of water in all three conditions, the level about 10 % higher at sea than cold and equal to what mass and temperatures give. With a pump the covers stand at about 1.7 bar and the water boils near 130 °C; without it only the static pressure is left and the boiling point is below 110 °C. Leak of 1 t/h: the level falls by the water lost, low level alarm after about 25 minutes. Cracked cover: gas alarm within two minutes, level up by the volume of the gas, pump pressure swinging; another cylinder cut out changes nothing, the cracked one cut out and the gas is gone within a few minutes, no slow-down for the cut-out cylinder. Venting: the air leaves within ten minutes and the covers are wetted again; the make-up keeps the level, which would otherwise fall by the volume of the air.',
  'An expansion tank is the one place where the trainee sees what happens inside a closed system. The exercise separates the three reasons for a moving level (temperature, loss, gas) and shows why the pump, not the thermostat, keeps the covers from boiling. All sizes and rates are the simulator\'s own.',
  () => {
    const cold = ic('cold').s.ht, port = ic('inport').s.ht, a = ic('sea'), A = a.s.ht; a.run(300);
    const L = { cold: cold.exp, port: port.exp, sea: A.exp, dm: Math.max(Math.abs(port.m - cold.m), Math.abs(A.m - cold.m)), err: Math.abs(A.exp - tankVolume(A.m, A.tIn, A.tOut) / JW.vTank), al: a.s.al.n };
    const P = { p: A.p, cov: A.pCov, boil: A.tBoil, out: A.tOut }; a.s.m.jwp2.stby = 0; a.motor('jwp1', 'stop'); a.run(20); P.cov0 = A.pCov; P.boil0 = A.tBoil; P.stat = staticP(A.exp);
    // leak
    const b = ic('sea'), B = b.s.ht, e0 = B.exp, m0 = B.m; b.fault('jw_leak', 1); b.run(600); const K = { rate: (m0 - B.m) * 6, lvl: (e0 - B.exp) * JW.vTank * 992.2 - (m0 - B.m) }; K.t = 600 + until(b, (z) => alarm(z, 'ME-JW-EXP'), 3600, 2);
    // cracked cover
    const c = ic('sea'), C = c.s.ht, ce = C.exp; c.s.ht.gasCyl = 3; c.fault('jw_gas', 1); const G = { t: until(c, (z) => alarm(z, 'ME-JW-GAS'), 600, 1) }; c.run(400); G.gas = C.gas; G.up = (C.exp - ce) * JW.vTank;
    let lo = 9, hi = 0; for (let i = 0; i < 120; i++) { c.run(0.25); lo = Math.min(lo, C.p); hi = Math.max(hi, C.p); } G.swing = hi - lo;
    c.bridge(8); c.telegraph(8); until(c, (z) => z.me.load < 60, 900, 2); c.run(60);
    c.set('me.cyl.0.cut', 1, 'Cylinder 1 fuel cut-out'); c.run(240); G.other = C.gasOut; c.set('me.cyl.0.cut', 0, 'Cylinder 1 fuel cut-out'); c.run(60);
    c.set('me.cyl.2.cut', 1, 'Cylinder 3 fuel cut-out'); G.tc = until(c, (z) => !alarm(z, 'ME-JW-GAS'), 600, 1); c.run(300); G.left = C.gasOut; G.sld = c.s.mec.sld; G.back = Math.abs(C.exp - tankVolume(C.m, C.tIn, C.tOut) / JW.vTank);
    // venting after work
    const d = ic('inport'), D = d.s.ht; D.air = JW.airWork; D.m = massAtLevel(0.6, D.tIn, D.tOut, D.air); d.run(5); const de = D.exp, wet0 = D.wet; d.valve('htVent', 1, 'JCW vent cocks'); d.valve('htMake', 1, 'JCW make-up');
    let eMin = 9; const V = { t: -1 }; for (let i = 0; i < 1200; i++) { d.run(1); eMin = Math.min(eMin, D.exp); if (D.exp > 0.75 && d.s.v.htMake) d.valve('htMake', 0, 'JCW make-up'); if (D.exp < 0.5 && !d.s.v.htMake) d.valve('htMake', 1, 'JCW make-up'); if (D.air < 0.01) { V.t = i; break; } }
    d.valve('htVent', 0, 'JCW vent cocks'); d.valve('htMake', 0, 'JCW make-up'); d.run(30); V.wet0 = wet0; V.wet = D.wet; V.exp = D.exp; V.e0 = de; V.min = eMin;
    const pass = Math.abs(L.cold - 0.6) < 0.01 && L.sea - L.cold > 0.07 && L.sea - L.cold < 0.13 && L.port > L.cold && L.port < L.sea && L.dm < 8 && L.err < 1e-6 && L.al === 0
      && P.cov > 1.4 && P.cov < 2 && P.boil > 124 && P.boil < 136 && P.boil - P.out > 35 && P.cov0 < 0.35 && P.boil0 < 110 && P.boil0 > 100 && Math.abs(P.stat - 0.6) < 0.05
      && Math.abs(K.rate - 1000) < 20 && Math.abs(K.lvl) < 6 && K.t > 1200 && K.t < 1800
      && G.t > 0 && G.t < 120 && G.gas > 0.025 && Math.abs(G.up - G.gas) < 0.006 && G.swing > 0.12 && G.other > JW.gasAl && G.tc > 0 && G.tc < 400 && G.left < 0.1 * JW.gasAl && !G.sld && G.back < 0.003
      && V.wet0 < 0.65 && V.t > 200 && V.t < 600 && V.wet > 0.98 && V.min > 0.3 && V.exp > 0.5 && V.exp < 0.8;
    return { pass: !!pass, obs: `level cold ${f1(L.cold * 100)} %, in port ${f1(L.port * 100)} %, at sea ${f1(L.sea * 100)} %, the same charge within ${f1(L.dm)} kg; covers ${f2(P.cov)} bar, boiling at ${f0(P.boil)} °C with a pump, ${f2(P.cov0)} bar and ${f0(P.boil0)} °C without; leak ${f0(K.rate)} kg/h, low level alarm after ${f0(K.t / 60)} min; cracked cover: gas alarm after ${f0(G.t)} s, ${f0(G.gas * 1000)} l of gas lift the tank by ${f0(G.up * 1000)} l, pressure swing ${f2(G.swing)} bar, ${f2(G.other * 1000)} l/s of gas with another cylinder cut out, alarm gone ${f0(G.tc)} s after the cracked one was cut out, no slow-down; venting: air out after ${f0(V.t)} s, covers wetted ${f0(V.wet0 * 100)} → ${f0(V.wet * 100)} %, lowest level ${f0(V.min * 100)} %` };
  });

test('B-26', 'Table 4-3 item 1.1.1 (fuel oil system; provided in addition: supply pumps against the pressure control valve, flow meter with by-pass, venting box with gasification pressure, gas and deaerating valve, circulating pumps against the overflow valve on the engine, two heaters, cooler, duplex fine filter)', 'Fuel oil module: pressures, venting box, circulation, heaters and filters',
  'At sea on heavy fuel read the pressures and flows round the module. On further plants insert, one at a time: a blocked flow meter (then open its by-pass); air at the suction of supply pump No.1 with the deaerating valve stuck shut (then change the supply pump); a clogged fine filter (then change the chamber); a worn circulating pump; a fouled heater (then change the heater, once with the steam valve as it stands and once with the valve brought down by hand first).',
  'Steady: 4 bar at the supply pump, about 3.6 bar in the venting box and more than 1 bar above the gasification pressure, about 8 bar at the engine, circulation three to four times the consumption, the pumps on their leakage lines. Flow meter: full pressure at the pumps, less than 1 bar in the box, gas, low and swinging pressure at the engine, both alarms; by-pass open and all is normal within a minute. Air with a stuck valve: gas alarm of the box within five minutes, circulation and engine pressure fall; no more air on the other supply pump. Fine filter: differential pressure alarm, at full clogging the relief valve of the pump opens; normal on the other chamber. Worn pump: circulation factor below 1.5, pressure at the engine down by more than 1.5 bar. Heater: steam valve wide open with the viscosity above the set-point; changed over as it stands the temperature rises by more than 3 °C/min and gives the alarm, changed with the valve brought down first it stays below 2.5 °C/min.',
  'The module is a chain of pressures, and every fault in it is a step in that chain at one place. The exercise makes the trainee read the chain instead of the alarm list. Pump and heater sizes and the pressures follow the published data of the engine maker; leakage, valve characteristics and gas rates are the simulator\'s own.',
  () => {
    const a = ic('sea'), A = a.s.fo, Y = A.sys; a.run(600); const cons = (A.mCons / 914) * 3600;
    const N = { dis: Y.pDis, box: Y.pBox, eng: A.eng.p, f: Y.circF, margin: Y.pBox + 1.013 - Y.pGas, bal: Math.abs(Y.qSup - Y.qPcv - cons), line: Math.abs(Y.slipC - pumpLeak(Y.dpC, A.eng.visc, 0, FS.slipC, FS.dpRefC, FS.wearC)), al: a.s.al.n };
    // flow meter
    const b = ic('sea'), B = b.s.fo.sys; b.run(60); b.fault('fo_fm', 0.8); b.run(240); let lo = 99, hi = 0; for (let i = 0; i < 80; i++) { b.run(0.5); lo = Math.min(lo, b.s.fo.eng.p); hi = Math.max(hi, b.s.fo.eng.p); }
    const F = { dis: B.pDis, box: B.pBox, gas: B.pBox + 1.013 < B.pGas && B.carry > 0.02, sw: hi - lo, al: alarm(b.s, 'FO-SUP-PL') && alarm(b.s, 'ME-FO-PL') };
    b.valve('foFmByp', 1, 'By-pass of the FO flow meter'); F.t = until(b, (z) => z.fo.sys.pBox > 3.4 && !alarm(z, 'ME-FO-PL') && !alarm(z, 'FO-SUP-PL'), 300, 1);
    // air, stuck deaerating valve
    const c = ic('sea'), C = c.s.fo.sys; c.s.m.fcp2.stby = 0; c.run(60); const q0 = C.qCirc, p0 = c.s.fo.eng.p; c.fault('fo_air', 1); c.fault('fo_vent', 1);
    const G = { t: until(c, (z) => alarm(z, 'FO-MIX-GAS'), 600, 1) }; c.run(90); G.q = C.qCirc / q0; G.dp = p0 - c.s.fo.eng.p;
    c.valve('foVent', 1, 'Vent cock of the FO venting box'); c.motor('fsp2', 'start'); c.run(5); c.motor('fsp1', 'stop'); G.t2 = until(c, (z) => z.fo.sys.gas < 0.002 && z.fo.eng.p > 7.9, 600, 1);
    // fine filter
    const d = ic('sea'), D = d.s.fo.sys; d.s.m.fcp2.stby = 0; d.run(60); const e0 = d.s.fo.eng.p; d.fault('fo_fine', 0.3); d.run(60); const X = { al: alarm(d.s, 'FO-FINE-DP'), keep: Math.abs(d.s.fo.eng.p - e0) };
    d.fault('fo_fine', 1); d.run(60); X.rel = D.relief; X.dp = e0 - d.s.fo.eng.p; d.set('fo.sys.fine', 2, 'FO fine filter: chamber No.2 in service'); d.run(60); X.back = Math.abs(d.s.fo.eng.p - e0); X.dpF = D.dpFine;
    // worn pump
    const e = ic('sea'), E = e.s.fo.sys; e.s.m.fcp2.stby = 0; e.run(60); const w0 = e.s.fo.eng.p; e.fault('fcp_wear', 1); e.run(120); const W = { f: E.circF, dp: w0 - e.s.fo.eng.p, box: E.pBox };
    // heater
    const mk = () => { const h = ic('sea'); h.run(60); h.fault('fo_heater_foul', 0.9); h.run(1800); return h; };
    const h1 = mk(), H = { out: h1.s.ctl.visc.out, v: h1.s.fo.viscMeas }; h1.set('fo.sys.htr', 2, 'FO heater No.2 in service'); let g1 = 0, sh1 = false; for (let i = 0; i < 240; i++) { h1.run(1); g1 = Math.max(g1, h1.s.fo.dTdt); sh1 = sh1 || alarm(h1.s, 'ME-FO-DT'); }
    const h2 = mk(); h2.set('ctl.visc.auto', 0, 'Viscosity controller MANUAL'); h2.set('ctl.visc.out', 0.4, 'FO heater steam valve'); h2.run(5); h2.set('fo.sys.htr', 2, 'FO heater No.2 in service'); h2.run(60); h2.set('ctl.visc.auto', 1, 'Viscosity controller AUTO');
    let g2 = 0, sh2 = false; for (let i = 0; i < 900; i++) { h2.run(1); g2 = Math.max(g2, h2.s.fo.dTdt); sh2 = sh2 || alarm(h2.s, 'ME-FO-DT'); } H.v2 = h2.s.fo.viscMeas;
    const pass = Math.abs(N.dis - 4) < 0.02 && N.box > 3.4 && N.box < 3.8 && N.eng > 7.9 && N.eng < 8.4 && N.f > 3 && N.f < 4 && N.margin > 1 && N.bal < 0.03 && N.line < 0.01 && N.al === 0
      && Math.abs(F.dis - 4) < 0.05 && F.box < 1 && F.gas && F.sw > 0.6 && F.al && F.t >= 0 && F.t < 60
      && G.t > 30 && G.t < 300 && G.q < 0.5 && G.dp > 2 && G.t2 >= 0 && G.t2 < 400
      && X.al && X.keep < 0.1 && X.rel === 1 && X.dp > 2 && X.back < 0.1 && X.dpF < 0.3
      && W.f < 1.5 && W.dp > 1.5 && W.box > 3.4
      && H.out > 0.97 && H.v > 14.3 && sh1 && g1 > 3 && !sh2 && g2 < 2.5 && Math.abs(H.v2 - 13) < 0.6;
    return { pass: !!pass, obs: `steady: ${f2(N.dis)} / ${f2(N.box)} / ${f2(N.eng)} bar at supply pump / venting box / engine, ${f2(N.margin)} bar above gasification, circulation factor ${f1(N.f)}; flow meter blocked: box ${f2(F.box)} bar with ${f2(F.dis)} bar at the pumps, swing ${f2(F.sw)} bar at the engine, normal ${f0(F.t)} s after the by-pass was opened; air with the deaerating valve stuck: gas alarm after ${f0(G.t)} s, circulation down to ${f0(G.q * 100)} %, engine pressure down by ${f1(G.dp)} bar, normal ${f0(G.t2)} s after changing the supply pump and venting; fine filter: alarm, relief valve open at full clogging with ${f1(X.dp)} bar less at the engine, ${f2(X.dpF)} bar on the other chamber; worn circulating pump: factor ${f1(W.f)}, ${f1(W.dp)} bar less at the engine; fouled heater: valve ${f0(H.out * 100)} %, ${f1(H.v)} cSt; changed as it stands ${f1(g1)} °C/min, valve brought down first ${f1(g2)} °C/min` };
  });

test('B-27', 'Table 4-3 item 1.1.1 (main engine and compressed air system; provided in addition: crank position, starting valve of each cylinder with its air period, slow turning, water in a cylinder, indicator cocks, branch pipe temperature and bursting disc)', 'Starting air at the main engine: starting valves, dead crank position, slow turning and water in a cylinder, leaking starting valve',
  'From stand-by start the engine after a short and after a long standstill. With the starting valve of cylinder 3 failed and the crank at 177°, try to start; then start astern, and on a further plant turn the engine with the turning gear for 80 s and start ahead. On a plant with a cracked cover of cylinder 4 and 34 l of water on that piston start after a long standstill; then turn with the turning gear, first with the indicator cocks shut, then open. On a copy cancel slow turning and start. At sea insert a leaking starting valve of cylinder 2, wait 20 minutes, then order full astern.',
  'Short standstill: running on fuel within 8 s. Long standstill: one revolution at less than 10 rpm first. Failed valve at 177°: no movement, start failure after three attempts with little air used; the engine turns astern; ahead it starts after the turning gear has moved it by more than 40°. Water: slow turning stops with the piston 10° to 35° before the top, slow turning failure, no damage; the turning gear is held with the cocks shut and pushes more than 12 l out of the cock of cylinder 4 with them open. Slow turning cancelled: the piston is driven against the water and the engine is damaged. Leaking valve: branch pipe above 150 °C with the others at room temperature; reversing on air blows its bursting disc.',
  'The start of a large engine is taken for granted until it fails. The exercise shows the three ways in which it fails at the engine itself, what each looks like from the control room, and why slow turning is not to be cancelled. Air periods, torque shares, times and temperatures are the simulator\'s own; that the starting valves are timed by the control system and that the engine is turned slowly before a start follows the published description of the engine maker.',
  () => {
    const go = (q, tg = 5, max = 90) => { const z = q.s, r = { t: 0, slow: 0, n: 0 }; q.bridge(tg); q.telegraph(tg); while (z.mec.state !== 'run' && r.t < max && !z.mec.startFail && !z.mec.slowFail) { q.run(0.25); r.t += 0.25; if (z.mec.state === 'slow') { r.slow += 0.25; r.n = Math.max(r.n, Math.abs(z.me.rpm)); } } r.ok = z.mec.state === 'run'; return r; };
    const halt = (q) => { q.bridge(4); q.telegraph(4); until(q, (z) => Math.abs(z.me.rpm) < 0.5, 900, 1); q.run(3); };
    // normal
    const a = ic('standby'); a.run(5); const n1 = go(a); halt(a); const n2 = go(a);
    // dead position
    const b = ic('standby'), B = b.s; B.sa.tStill = 600; b.fault('sav_stuck3', 1); B.sa.phi = 177; b.run(5); const p0 = B.air.p1, d1 = go(b); b.run(3);
    const D = { fail: B.mec.startFail === 1 && alarm(B, 'ME-STARTFAIL'), phi: B.sa.phi, dp: p0 - B.air.p1, tq: torqueSum(177, 1, [1, 1, 0, 1, 1, 1]) / TORQUE_MEAN, ok: d1.ok }; halt(b); const d2 = go(b, 3); D.ast = d2.ok && B.me.rpm < -20;
    const c = ic('standby'), C = c.s; C.sa.tStill = 600; c.fault('sav_stuck3', 1); C.sa.phi = 177; c.run(5); go(c); halt(c); c.set('mec.tgEngaged', 1, 'Turning gear engaged'); c.motor('tg', 'start'); c.run(80); c.motor('tg', 'stop'); c.run(2); c.set('mec.tgEngaged', 0, 'Turning gear disengaged'); c.run(3);
    D.moved = C.sa.phi - 177; D.again = go(c).ok;
    // water
    const mk = () => { const q = ic('standby'), z = q.s; z.ht.gasCyl = 4; q.fault('jw_gas', 0.6); z.sa.phi = 100; z.sa.water[3] = 0.034; q.run(2); return q; };
    const w = mk(), W = w.s, w1 = go(w); w.run(3);
    const X = { fail: W.mec.slowFail === 1 && alarm(W, 'ME-SLOWFAIL') && !w1.ok, before: 360 - thetaOf(W.sa.phi, 4), dmg: W.sa.dmg };
    halt(w); w.valve('meStartV', 0, 'Main starting air valve'); w.set('mec.tgEngaged', 1, 'Turning gear engaged'); w.motor('tg', 'start'); const h0 = W.sa.phi; w.run(60); X.held = Math.abs(W.sa.phi - h0) < 1 && W.sa.lock === 4;
    w.set('sa.cocks', 1, 'Indicator cocks opened'); w.run(300); X.out = W.sa.outTot; X.turned = (((W.sa.phi - h0) % 360) + 360) % 360;
    const v = mk(), V = v.s; v.set('mec.slowOff', 1, 'Slow turning cancelled'); const v1 = go(v); X.bad = !v1.ok && V.sa.dmg === 4 && V.me.rpm === 0;
    // leaking valve
    const e = ic('sea'), E = e.s; e.run(60); e.fault('sav_leak2', 0.7); e.run(1200); const L = { hot: E.sa.tPipe[1], rest: Math.max(...E.sa.tPipe.filter((_, i) => i !== 1)) - E.env.tER };
    e.bridge(2); e.telegraph(2); L.t = until(e, (z) => z.sa.burst > 0, 600, 0.5); L.b = E.sa.burst;
    const pass = n1.ok && n1.slow > 5 && n1.n < 10 && n2.ok && n2.slow === 0 && n2.t <= 8
      && !D.ok && D.fail && Math.abs(D.phi - 177) < 0.5 && D.tq === 0 && D.dp < 3 && D.ast && D.moved > 40 && D.again
      && X.fail && X.before > 10 && X.before < 35 && !X.dmg && X.held && X.out > 0.012 && X.turned > 30 && X.bad
      && L.hot > 150 && L.rest < 3 && L.t >= 0 && L.b === 2;
    return { pass: !!pass, obs: `long standstill: ${f1(n1.slow)} s of slow turning at up to ${f1(n1.n)} rpm, running after ${f1(n1.t)} s; then ${f1(n2.t)} s without; failed valve at 177°: start failure after ${f0(d1.t)} s for ${f1(D.dp)} bar of air, crank still at ${f0(D.phi)}°, astern ${D.ast ? 'started' : 'no start'}, ahead after ${f0(D.moved)}° on the turning gear ${D.again ? 'started' : 'no start'}; water: stopped ${f0(X.before)}° before the top, turning gear ${X.held ? 'held' : 'not held'} with the cocks shut, ${f1(X.out * 1000)} l out with them open; slow turning cancelled: ${X.bad ? 'engine damaged' : 'no damage'}; leaking valve: pipe ${f0(L.hot)} °C, bursting disc of cylinder ${L.b} blown ${f0(L.t)} s after the astern order (slow turning after ${SA.slowAfter / 60} min)` };
  });

test('B-28', 'Table 4-4 item 2.1.1 (auxiliary boiler and steam system; provided in addition: gas side of the exhaust gas economiser with dry and oily soot, soot blowing depending on the gas flow, soot fire with its air supply, forced circulation, tube damage and tube leak)', 'Exhaust gas economiser: fouling and soot blowing, soot fire, loss of circulation, leaking tube',
  'At sea record the gas side. Put a quarter of the soot scale of dry soot on the tubes and compare; run the soot blowers once at sea load and, on a copy, at slow ahead. With a thick oily deposit insert a soot fire: on one plant keep the engine running for seven minutes; on a second stop the engine after 90 s with the circulation running; on a third stop both circulating pumps in the fire, wait for the damage and start a pump again; on a fourth run the soot blowers on the fire. On a clean plant insert a tube leak of 0.6, wait 15 minutes, then stop the pumps and shut the isolating valves. On another insert wear of the running circulating pump.',
  'Clean: pressure loss below 150 mm WC, gas outlet between boiler water temperature and inlet. Fouled: pressure loss more than doubled, less heat, hotter outlet; after blowing at sea load less than 2 % of dry soot left; at slow ahead no change. Fire: outlet temperature alarm, outlet more than 100 K above the inlet; engine kept running: damage and a leak; engine stopped with circulation: out within 20 minutes without damage and with soot left to wash; circulation stopped: tubes above 650 °C and burnt through, water on them makes the fire worse; soot blowing on the fire: damage within a minute. Leak: feed more than 400 kg/h above the steam flow, outlet more than 12 K colder; isolated: no loss, no heat, the oil-fired boiler holds more than 5.5 bar. Worn pump: stand-by pump started on low circulation.',
  'The economiser is the part of the steam plant that is most often lost at sea, and nearly always in one of the ways shown here: soot left on the tubes, a fire fed by keeping the engine running or by the soot blowers, and tubes run dry. The exercise lets each mistake be made. All rates, limits and temperatures are the simulator\'s own; the two ignition temperatures are the ones usually quoted, and the pressure loss is compared with the 150 mm WC which the engine maker\'s project guide gives as the recommended maximum across an exhaust gas boiler.',
  () => {
    const mk = (pre) => { const q = ic('sea'); if (pre) { pre(q.s.stm.ege); q.s.stm.egeSoot = q.s.stm.ege.dry + q.s.stm.ege.oily; } q.run(60); return q; };
    const cl = (z) => EG.dpClean * (z.me.mGas / EG.mRef) ** 2, blow = (q) => { q.set('stm.sootBlow', 60, 'EGE soot blowing started'); q.run(100); };
    const halt = (q) => { q.bridge(4); q.telegraph(4); };
    const said = (z, re) => z.log.some((r) => re.test(r.x || ''));
    // clean and fouled
    const a = mk(), A = a.s; a.run(240); const c = { dp: A.stm.ege.dp, out: A.stm.tEgeOut, in: A.me.tTcOut, q: A.stm.egeQ, v: A.stm.ege.vel };
    const b = mk((e) => { e.dry = 0.25; }), B = b.s; b.run(240); const f = { dp: B.stm.ege.dp, out: B.stm.tEgeOut, q: B.stm.egeQ }; blow(b); f.dry = B.stm.ege.dry; f.dp2 = B.stm.ege.dp; f.cl = cl(B);
    const d = mk((e) => { e.dry = 0.25; }), D = d.s; d.bridge(6); d.telegraph(6); d.run(1500); const s0 = D.stm.ege.dry; blow(d); f.slow = Math.abs(D.stm.ege.dry - s0); f.x = D.me.mGas / EG.mRef;
    // fire
    const fire = () => { const q = mk((e) => { e.dry = 0.25; e.oily = 0.4; }); q.fault('ege_fire', 1); return q; };
    const g = fire(), G = g.s, F = {}; F.t = until(g, (z) => alarm(z, 'EGE-TH'), 300, 1); F.rise = G.stm.tEgeOut - G.me.tTcOut; g.run(420); F.dmg = G.stm.ege.dmg === 1 && (G.f.ege_leak || 0) >= 0.5;
    const h = fire(), H = h.s; h.run(90); halt(h); F.out = until(h, (z) => !z.stm.ege.lit, 1800, 1); F.safe = !H.stm.ege.dmg && !H.f.ege_leak && !H.f.ege_fire; F.left = H.stm.egeSoot;
    const k = fire(), K = k.s; k.run(60); K.m.egc2.stby = 0; k.motor('egc1', 'stop'); k.motor('egc2', 'stop'); F.dry = until(k, (z) => z.stm.ege.dmg, 600, 1); F.tube = K.stm.ege.tTube; F.leak = K.f.ege_leak; k.motor('egc1', 'start'); k.run(20); F.worse = K.stm.ege.fire > 1.2 && said(K, /circulation started on glowing tubes/);
    const n = fire(), N = n.s; n.run(60); n.set('stm.sootBlow', 60, 'EGE soot blowing started'); F.blow = until(n, (z) => z.stm.ege.dmg, 120, 1);
    // leak
    const l = mk(), L = l.s; l.run(240); const t0 = L.stm.tEgeOut; l.fault('ege_leak', 0.6); l.run(900); const W = { diff: L.stm.feed - L.stm.steam, cold: t0 - L.stm.tEgeOut };
    L.m.egc2.stby = 0; l.motor('egc1', 'stop'); l.motor('egc2', 'stop'); l.valve('egeIso', 0, 'Circulation valves of the economiser'); l.run(900); W.loss = L.stm.ege.mLeak; W.q = L.stm.egeQ; W.p = L.stm.p; W.brn = L.stm.brn.state !== 'off';
    // worn pump
    const w = mk(), Z = w.s; const duty = Z.m.egc1.on ? 'egc1' : 'egc2', other = duty === 'egc1' ? 'egc2' : 'egc1'; Z.m[other].stby = 1; w.fault('egc_wear', 1); const tw = until(w, (z) => z.m[other].on, 600, 1); w.run(30);
    const pass = c.dp < 150 && c.dp > 60 && c.out < c.in - 30 && c.out > 170 && f.dp > 2 * c.dp && f.q < c.q - 40e3 && f.out > c.out + 5 && f.dry < 0.02 && f.dp2 < 1.4 * f.cl && f.x < 0.3 && f.slow < 0.002
      && F.t > 5 && F.t < 120 && F.rise > 100 && F.dmg && F.out > 60 && F.out < 1200 && F.safe && F.left > 0.1 && F.dry >= 0 && F.dry < 400 && F.tube > EG.tTubeMax && F.leak === 1 && F.worse && F.blow >= 0 && F.blow < 60
      && W.diff > 400 && W.cold > 12 && W.loss === 0 && W.q === 0 && W.p > 5.5 && W.brn && tw >= 0 && tw < 300 && Z.stm.ege.flow > EG.flowLow;
    return { pass: !!pass, obs: `clean: ${f0(c.in)} → ${f0(c.out)} °C, ${f0(c.dp)} mm WC, ${f0(c.v)} m/s, ${f0(c.q / 1000)} kW; fouled: ${f0(f.dp)} mm WC, ${f0(f.q / 1000)} kW, outlet ${f0(f.out)} °C; after blowing ${f1(f.dry * 100)} % dry soot and ${f0(f.dp2)} mm WC; at ${f0(f.x * 100)} % gas flow no change; fire: alarm after ${f0(F.t)} s with the outlet ${f0(F.rise)} K above the inlet; engine running: ${F.dmg ? 'damaged' : 'no damage'}; engine stopped: out after ${f0(F.out / 60)} min, ${f0(F.left * 100)} % soot left; no circulation: tubes ${f0(F.tube)} °C after ${f0(F.dry)} s; blowers on the fire: damage after ${f0(F.blow)} s; leak: feed ${f0(W.diff)} kg/h above steam, outlet ${f0(W.cold)} K colder, isolated: steam ${f1(W.p)} bar; worn pump: stand-by after ${f0(tw)} s` };
  });

test('B-29', 'Table 4-3 item 1.1.1 (bilge and oily water treatment; provided in addition: holding tank with oil layer and settling, two-stage separator with oil dome, probes and coalescer, oil content meter with test, flushing and cell fouling, three-way valve, recorder, emulsion, dilution)', 'Oily water separator and 15 ppm alarm: discharge, test, alarm and recirculation, failures and unlawful discharges',
  'At sea with 14 m³ in the holding tank discharge for ten minutes. Test the 15 ppm alarm with the pump running; open the flushing water; shut the sample valve. On copies: stir up the tank during the discharge, once with a working and once with a sticking three-way valve (found by the test on a further copy); foul the measuring cell, check its zero and clean it; put cleaning chemicals into the bilge water; exhaust the coalescer and let clean water in during the discharge; renew the coalescer and start the separator empty; discharge in port.',
  'Discharge at 2.5 m³/h between 4 and 10 ppm, quantity equal to the fall of the tank. Test: alarm and three-way valve to the tank within 8 s. Flushing: reading about zero, water returned. No sample: fault, water returned. Stirred tank: alarm and recirculation without a violation; with the sticking valve water above 15 ppm goes overboard and is recorded as unlawful after 20 s, and the test shows the valve not moving, with a failure to be entered in the Oil Record Book. Fouled cell: alarm with less than 8 ppm in the water, more than 5 ppm shown on clean water, zero after cleaning. Emulsion: above 60 ppm, nothing overboard, no failure of the equipment. Exhausted coalescer: pressure loss alarm and oil content alarm; with clean water let in the reading falls below the limit and the discharge is recorded as dilution. Started empty: no outlet flow for more than six minutes and the new coalescer a quarter loaded. In port: violation.',
  'The 15 ppm equipment is the one piece of machinery whose misuse is a criminal matter, and it is inspected more closely than any other. The exercise shows what it does by itself (it returns the water whenever it cannot vouch for it), how it is tested, the two ways in which it reads wrongly, and the two things that must never be done to it. Separation efficiencies, volumes, times and the fouling of the cell are the simulator\'s own; the 15 ppm limit, recirculation on alarm, fault and flushing, and the recording follow what is usually required of such equipment.',
  () => {
    const mk = (pre, name = 'sea') => { const q = ic(name); q.s.blg.hold = 14; if (pre) pre(q.s.ows); q.run(5); return q; };
    const go = (q, ovb = 1) => { q.motor('owsp', 'start'); q.valve('owsOvb', ovb, 'OWS overboard discharge valve'); };
    const said = (z, re) => z.log.some((r) => re.test(r.x || '')), nFail = (z) => z.orb.ops.filter((x) => x.k === 'fail').length;
    // discharge, test, flushing, sample
    const a = mk(), A = a.s, h0 = A.blg.hold; go(a); a.run(30); let lo = 99, hi = 0; for (let i = 0; i < 570; i++) { a.run(1); lo = Math.min(lo, A.blg.ppm); hi = Math.max(hi, A.blg.ppm); }
    const N = { q: A.ows.qOvb, v: A.blg.ovb, dh: h0 - A.blg.hold, lo, hi };
    a.set('ows.test', OW.testT, '15 ppm alarm: test'); a.run(8); N.test = A.ows.st === 1 && A.ows.tw === 0 && A.ows.testN === 1; a.run(OW.testT);
    const v1 = A.blg.ovb; a.valve('owsFlush', 1, 'Flushing water valve'); a.run(40); N.flush = A.ows.st === 3 && A.blg.ppm < 1 && A.blg.ovb - v1 < 0.005; a.valve('owsFlush', 0, 'Flushing water valve'); a.run(30);
    a.valve('owsSmp', 0, 'Sample valve'); a.run(OW.noSample + 12); N.smp = A.ows.st === 2 && A.ows.qOvb === 0 && alarm(A, 'OWS-OCM'); N.ok = !A.blg.illegal && nFail(A) === 0;
    // stirred tank with a working and with a sticking valve
    const b = mk(), B = b.s; go(b); b.run(60); B.ows.stir = 2500; b.run(180); const R = { ok: B.ows.st === 1 && B.ows.tw === 0 && !B.blg.illegal && nFail(B) === 0 };
    const c = mk(), C = c.s; c.fault('ows_3way', 1); go(c); c.run(60); C.ows.stir = 2500; R.t = until(c, (z) => z.blg.illegal, 120, 0.5); R.bad = C.ows.bad; R.al = (c.run(10), said(C, /OWS-3W/));
    const d = mk(), D = d.s; d.fault('ows_3way', 1); go(d, 0); d.run(30); d.set('ows.test', OW.testT, '15 ppm alarm: test'); d.run(OW.testT + 2); R.found = D.ows.testFail === 1 && D.blg.ovb === 0 && nFail(D) === 1;
    // fouled cell
    const e = mk(), E = e.s; go(e); e.run(60); e.fault('ocm_dirty', 0.6); const M = { t: until(e, (z) => z.ows.st === 1, 600, 1) }; e.run(30); M.c = E.ows.c; M.p = E.blg.ppm;
    e.valve('owsFlush', 1, 'Flushing water valve'); e.run(60); M.zero = E.blg.ppm; e.set('ows.cleanT', OW.cleanT, '15 ppm alarm: measuring cell opened for cleaning'); e.run(OW.cleanT + 20); M.clean = E.blg.ppm; M.gone = !E.f.ocm_dirty;
    // emulsion
    const g = mk(), G = g.s; g.fault('blg_emul', 0.5); g.run(1500); go(g); g.run(600); const X = { p: G.blg.ppm, ok: G.blg.ovb === 0 && nFail(G) === 0 && G.ows.st === 1 };
    // exhausted coalescer, dilution
    const k = mk((o) => { o.coal = 1; }), K = k.s; go(k); k.run(90); const L = { dp: K.ows.dp, p0: K.blg.ppm, al: alarm(K, 'OWS-DP') && K.ows.st === 1 && K.ows.qOvb === 0 };
    k.valve('owsFill', 1, 'Clean water filling valve'); k.run(60); L.p1 = K.blg.ppm; L.dil = K.blg.illegal === 1 && K.ows.bad === 'dilution';
    // started empty after the renewal
    const n = mk((o) => { o.coal = 0; o.fill = 0; o.dome = 0; }), Z = n.s; go(n); const tE = until(n, (z) => z.ows.qOvb > 0, 1500, 1); const E2 = { t: tE, coal: Z.ows.coal, log: said(Z, /without being filled with clean water/) };
    const p = mk(null, 'inport'), P = p.s; go(p); p.run(60);
    const pass = N.q === OW.q && Math.abs(N.v - OW.q / 6) < 0.02 && Math.abs(N.dh - N.v) < 0.002 && N.lo > 4 && N.hi < 10 && N.test && N.flush && N.smp && N.ok
      && R.ok && R.t >= OW.grace && R.t < 60 && R.bad === 'ppm' && R.al && R.found
      && M.t > 10 && M.c < 8 && M.p > OW.limit && M.zero > 5 && M.clean < 0.5 && M.gone
      && X.p > 60 && X.ok && L.dp > OW.dpAl && L.al && L.p0 > OW.limit && L.p1 < OW.limit && L.dil
      && E2.t > 360 && Math.abs(E2.coal - OW.soil) < 0.03 && E2.log && P.blg.illegal === 1 && P.ows.bad === 'port';
    return { pass: !!pass, obs: `ten minutes: ${f2(N.v)} m³ overboard at ${f1(N.lo)} to ${f1(N.hi)} ppm; test, flushing and missing sample each returned the water; stirred tank: ${R.ok ? 'recirculation, no violation' : 'NOT handled'}; sticking valve: unlawful after ${f0(R.t)} s, ${R.found ? 'found by the test' : 'not found by the test'}; fouled cell: alarm at ${f1(M.p)} ppm with ${f1(M.c)} ppm in the water, ${f1(M.zero)} ppm on clean water, ${f1(M.clean)} ppm after cleaning; emulsion ${f0(X.p)} ppm; exhausted coalescer ${f2(L.dp)} bar and ${f1(L.p0)} ppm, ${f1(L.p1)} ppm with clean water let in (${L.dil ? 'recorded as dilution' : 'not recorded'}); started empty: ${f0(E2.t / 60)} min without outlet flow, coalescer ${f0(E2.coal * 100)} % loaded` };
  });

test('B-30', 'Table 4-3 item 1.1.1 (compressed air system; provided in addition: control air reducing station with duty, stand-by and emergency supply, filter, balance of the receiver, water in the lines, pneumatic actuators with their positions without air, air spring of the exhaust valves)', 'Control air: stand-by and emergency supply, loss of the pressure step by step, a valve that does not shut tight, filter, water in the lines',
  'At sea fail the duty reducing valve. On a copy isolate the stand-by valve first, fail the duty valve and do nothing until the pneumatic valves have gone to their spring positions; ten minutes later open the emergency supply. On further copies: let the duty valve pass; choke the filter; sail in winter with the drier out of service and the starting air receivers not drained for weeks for four hours, then drain the low points twice.',
  'Duty valve failed: the pressure falls by consumption · R · T / V and settles half a bar lower on the stand-by valve, with an alarm that the stand-by valve supplies and nothing else. Without any supply: the same rate of fall; alarm and start block at 5.5 bar; the air spring of the exhaust valves follows later and slows the engine down below 4.5 bar; below 2 bar the coolers go to full cooling, the steam to the fuel oil heater shuts and the boiler feed valve stays where it was; lubricating oil below 38 °C and jacket water below 70 °C ten minutes later. Emergency supply: about 6 bar, the emergency air receiver falls, the valves follow their controllers again. Valve passing: alarm at 8 bar, held at 8.5 bar by the safety valve. Filter choked: pressure loss alarm with the pressure between 5.5 and 6.2 bar. Winter without drier: the air reduced from the cold receivers stays drier than the coldest line, yet water carried over from the receivers puts more than 15 g into the low points; less than 1.5 g after draining twice.',
  'Control air is the one service that every automatic function of the plant depends on, and it fails in stages: first the remote start, then the engine slows down, then the control valves let go, each to the position its spring gives it. The exercise shows the order and the time there is, and what the stand-by valve is worth if its isolating valve is open. Settings, volumes, flows, times and the limits of the actuators are the simulator\'s own.',
  () => {
    const RV2 = 'Isolating valve of No.2 control air reducing valve', EM = 'Control air emergency supply valve', DR = 'Control air: low points of the lines drained';
    const rate = (CA.base * CA.R * CA.T) / CA.V / 1e5;
    const a = ic('sea'), A = a.s; a.run(60); const p0 = A.air.pCtl; a.fault('ca_rv1', 1); const tS = until(a, (z) => z.air.ca.rv === 2, 600, 1); a.run(120);
    const N = { p0, tS, p: A.air.pCtl, ok: alarm(A, 'AIR-CTL-RV') && !alarm(A, 'AIR-CTL-L') && A.me.rpm > 100 };
    const b = ic('sea'), B = b.s, c = B.air.ca; b.valve('caRv2', 0, RV2); b.run(60); b.fault('ca_rv1', 1); b.run(1); const q0 = B.air.pCtl; b.run(100);
    const L = { r: (q0 - B.air.pCtl) / 100 };
    L.tL = 101 + until(b, (z) => alarm(z, 'AIR-CTL-L'), 900, 1); L.blk = B.mec.blocked.some((x) => /Control air/.test(x));
    L.tA = until(b, (z) => alarm(z, 'ME-ASPR'), 900, 1); b.run(20); L.sld = alarm(B, 'ME-SLD');
    L.tD = until(b, (z) => z.air.ca.lost === 1, 1500, 1); const fw = c.pos.fw; b.run(CA.tSpring + 5); L.pos = c.pos.lt === 1 && c.pos.ht === 1 && c.pos.lo === 1 && c.pos.visc === 0 && c.pos.fw === fw;
    b.run(600); L.lo = B.lo.tIn; L.jw = B.ht.tOut;
    const e0 = B.air.pEm; b.valve('caEm', 1, EM); b.run(180); L.em = B.air.pCtl; L.rv = c.rv; L.de = e0 - B.air.pEm; b.run(600); L.back = ['lt', 'ht', 'lo', 'visc'].every((k) => c.pos[k] === c.dem[k]);
    const d = ic('sea'), D = d.s; d.fault('ca_rv_creep', 1); const tH = until(d, (z) => alarm(z, 'AIR-CTL-H'), 900, 1); d.run(300); const H = { tH, p: D.air.pCtl, sv: D.air.ca.sv };
    const e = ic('sea'), E = e.s; e.fault('ca_filter', 1); e.run(900); const F = { dp: E.air.ca.dpF, p: E.air.pCtl, al: alarm(E, 'AIR-CTL-DP') };
    const g = ic('sea'), G = g.s, w = G.air.ca; G.env.tAir = -5; G.env.tSea = 4; g.fault('ctl_drier', 1); G.air.w1 = 15; G.air.w2 = 15; g.run(4 * 3600); const W = { dew: G.air.dew, tl: w.tLine, g: w.wet * 1000, slug: w.slug };
    g.set('air.ca.drainReq', 1, DR); g.run(2); g.set('air.ca.drainReq', 1, DR); g.run(2); W.after = w.wet * 1000; W.s2 = w.slug;
    const pass = Math.abs(N.p0 - (CA.set1 - CA.base / (CA.k * (1 - CA.kChoke * A.air.ca.filt)))) < 0.01 && Math.abs(N.tS - (CA.set1 - CA.set2) / rate) < 25 && Math.abs(N.p - (N.p0 - (CA.set1 - CA.set2))) < 0.02 && N.ok
      && Math.abs(L.r - rate) < 2e-5 && L.tL > 300 && L.blk && L.tA > 150 && L.sld && L.tD > 300 && L.pos && L.lo < 38 && L.jw < 70 && L.em > CA.setEm - 0.35 && L.em < CA.setEm && L.rv === 3 && L.de > 0.5 && L.back
      && H.tH > 60 && H.p > CA.sv && H.p < CA.sv + 0.15 && H.sv === 1 && F.dp > CA.dpAl && F.p > CA.pStart && F.p < 6.2 && F.al
      && W.dew < W.tl && W.g > 15 && W.slug > 0.3 && W.after < 1.5 && W.s2 < 0.03;
    return { pass: !!pass, obs: `duty valve failed: ${f2(N.p0)} to ${f2(N.p)} bar on the stand-by valve after ${f0(N.tS)} s; no supply: ${f2(L.r * 60)} bar/min, alarm and start block after ${f1(L.tL / 60)} min, slow-down ${f1(L.tA / 60)} min later, spring positions ${f1(L.tD / 60)} min after that (${L.pos ? 'as they should be' : 'NOT as they should be'}), then lubricating oil ${f1(L.lo)} °C and jacket water ${f1(L.jw)} °C; emergency supply ${f2(L.em)} bar, emergency receiver ${f1(L.de)} bar down; valve passing: alarm after ${f0(H.tH)} s, held at ${f2(H.p)} bar; filter choked: ${f2(F.dp)} bar lost, ${f2(F.p)} bar left; winter without drier: dew point ${f1(W.dew)} °C against ${f1(W.tl)} °C in the line, ${f0(W.g)} g of water, ${f1(W.after)} g after draining twice` };
  });

test('B-31', 'Table 4-3 item 1.1.13 (emergency generator section; provided in addition: the engine with starting battery, charger and cranking, hydraulic starter, fuel valve and priming, cooling water and room with louvres, protection that is overridden on a black-out, black-out simulation)', 'Emergency generator: on load after a black-out, start failures and their reasons, second means of starting, running on without protection',
  'In port simulate a black-out with the test switch and switch it back ten minutes later. On copies: age the battery and start by hand, then with the hydraulic starter; shut the fuel valve and start, open it and start again, prime and start; with the louvres stuck shut and the emergency consumers running simulate a black-out and open the louvres by hand at the cooling water alarm; wear the oil pump and start by hand, then simulate a black-out; remove the excitation and simulate a black-out.',
  'Black-out test: on load within 45 s, first attempt, battery not below 19 V; back on the main switchboard 12 s after the switch, engine stopped a minute later. Aged battery: 27 V on the charger, below 13 V while cranking, start failure after three attempts; hydraulic start within 10 s for 70 bar. Fuel valve shut: stops after a minute and a half with air in the system, no start after the valve is opened, start after priming. Louvres shut: room alarm, then cooling water alarm with the engine still running; both gone five minutes after the louvres are opened. Oil pump worn: by hand tripped within 9 s; on the black-out running with the alarm and seized after eight minutes, emergency switchboard dead. No excitation: running without voltage, alarm, emergency switchboard dead.',
  'The emergency generator is tested weekly because it is needed without warning, and nearly every way in which it fails on the day is something a careful test would have shown: a battery that only looks good on its charger, a fuel valve left shut after a drill, louvres that do not open. The exercise also shows the one deliberate difference between a test and the real thing, that the engine is allowed to destroy itself rather than stop. Battery, starter, engine and room data are the simulator\'s own; 45 s is the usual requirement.',
  () => {
    const mk = (pre) => { const q = ic('inport'); if (pre) pre(q); q.run(5); return q; };
    const hand = (q) => { if (q.s.el.edg.auto) q.edg('auto'); }, lastS = (z) => z.el.edg.starts[z.el.edg.starts.length - 1];
    const a = mk(), A = a.s, ea = A.el.edg; a.edg('test'); until(a, (z) => z.el.esb.src === 'edg', 60, 0.1); a.run(600);
    const N = { tc: ea.tConn, att: lastS(A).a, v: lastS(A).v, tw: ea.tw, em: ea.em }; a.edg('test'); N.tb = until(a, (z) => z.el.esb.src === 'msb', 60, 0.5); N.ts = until(a, (z) => z.el.edg.phase === 'stop', 120, 0.5);
    const b = mk((q) => q.fault('edg_batt', 0.7)), B = b.s, eb = B.el.edg; const v0 = eb.vb; hand(b); b.edg('start'); const tF = until(b, (z) => !!z.el.edg.fail, 60, 0.5);
    const G = { v0, vMin: eb.vMin, tF, att: eb.att }; b.edg('reset'); b.edg('hstart'); G.th = until(b, (z) => !!z.el.edg.ready, 30, 0.1); G.acc = eb.acc;
    const c = mk((q) => q.valve('edgFuel', 0, 'Quick-closing valve of the emergency generator fuel tank')), C = c.s, ec = C.el.edg; hand(c); c.edg('start'); until(c, (z) => !!z.el.edg.ready, 15, 0.1);
    const F = { ts: until(c, (z) => z.el.edg.phase === 'stop', 300, 0.5), air: ec.air }; c.valve('edgFuel', 1, 'Quick-closing valve of the emergency generator fuel tank'); c.run(5); c.edg('start'); F.no = until(c, (z) => !!z.el.edg.fail, 60, 0.5) > 0;
    c.edg('reset'); c.edg('prime'); c.run(EMG.primeT + 1); c.edg('start'); F.ok = until(c, (z) => !!z.el.edg.ready, 15, 0.1) > 0;
    const d = mk((q) => q.fault('edg_louvre', 1)), D = d.s, ed = D.el.edg; d.edg('test'); d.run(20); for (const id of ['efp', 'eac', 'wmp']) d.motor(id, 'start');
    const L = { tr: until(d, (z) => alarm(z, 'EL-EDG-ROOM'), 3600, 5) }; L.tw = until(d, (z) => alarm(z, 'EL-EDG-TW'), 3600, 5); L.run = ed.phase === 'run'; L.room = ed.tRoom; L.p = ed.p;
    d.edg('louvre'); d.run(300); L.back = !alarm(D, 'EL-EDG-ROOM') && !alarm(D, 'EL-EDG-TW') && ed.tw < 86;
    const e = mk((q) => q.fault('edg_lo', 1)), E = e.s, ee = E.el.edg; hand(e); e.edg('start'); const O = { tt: until(e, (z) => z.el.edg.phase === 'stop', 60, 0.5), why: ee.trip };
    e.edg('auto'); e.edg('reset'); e.edg('test'); until(e, (z) => z.el.esb.src === 'edg', 60, 0.5); O.tz = until(e, (z) => !!z.el.edg.seized, 1200, 5); e.run(5); O.dead = !E.el.esb.live && alarm(E, 'EL-EDG-FAIL');
    const g = mk((q) => q.fault('edg_avr', 1)), Gs = g.s; g.edg('test'); g.run(40); const X = { nv: alarm(Gs, 'EL-EDG-NV') && Gs.el.edg.n > 1800 && Gs.el.edg.volt < 0.05 && !Gs.el.esb.live };
    const pass = N.tc > 5 && N.tc < EMG.tConnMax && N.att === 1 && N.v > 19 && N.em === 1 && Math.abs(N.tb - 12) < 1.5 && Math.abs(N.ts - 60) < 3
      && G.v0 > 27 && G.vMin < 13 && G.tF > 20 && G.att === 3 && G.th > 0 && G.th < 10 && G.acc === EMG.accFull - EMG.accUse
      && Math.abs(F.ts - 90) < 10 && F.air === 1 && F.no && F.ok && L.tr > 120 && L.tw > 60 && L.run && L.room > 75 && L.back
      && O.tt > 4 && O.tt < 9 && /lubricating oil/.test(O.why) && Math.abs(O.tz - EMG.tDmgLo) < 30 && O.dead && X.nv;
    return { pass: !!pass, obs: `black-out test: on load after ${f1(N.tc)} s at the first attempt, battery down to ${f1(N.v)} V; back on the main switchboard after ${f0(N.tb)} s, stopped ${f0(N.ts)} s later; aged battery: ${f1(G.v0)} V on the charger, ${f1(G.vMin)} V while cranking, start failure after ${f0(G.tF)} s, hydraulic start ready in ${f1(G.th)} s; fuel valve shut: stopped after ${f0(F.ts)} s, ${F.no ? 'no start' : 'START'} before and ${F.ok ? 'start' : 'NO START'} after priming; louvres shut at ${f0(L.p)} kW: room alarm after ${f0(L.tr / 60)} min, cooling water alarm ${f0(L.tw / 60)} min later at ${f0(L.room)} °C in the room, ${L.back ? 'normal five minutes after opening them' : 'NOT back to normal'}; oil pump worn: tripped after ${f1(O.tt)} s by hand, seized after ${f1(O.tz / 60)} min on the black-out; no excitation: ${X.nv ? 'running without voltage, switchboard dead' : 'NOT as expected'}` };
  });

test('B-32', 'Table 4-3 item 1.1.1 (incinerator; provided in addition: the waste oil tank with transfer, heating, separation of water, drain and mill pump; heat and air balance of the furnace with oxygen, soot number and draught; solid waste; the trips; the entries of the Oil Record Book)', 'Incinerator: preparing the waste oil, burning in the working range, water at the burner, air and flue gas faults',
  'At sea pump 0.45 m³ of sludge into the waste oil tank, let it heat and settle, drain the water until oil shows, start the mill pump, start the incinerator and burn at 40 l/h for 15 minutes; set 60 l/h for 15 minutes; stop and wait for the fan. On copies: burn the freshly settled tank without draining and with the mill pump stopped; burn with the tank at 55 °C; block 65 % of the dilution air inlet, then all of it; foul the fan impeller; let the door seal leak; let the thermostatic valve stick open.',
  'Prepared: more than 100 l of water drained with less than 1 l of oil, less than 8 % of water left in the oil. Release temperature within 8 min of START on the primary burner alone. At 40 l/h: 900 to 1050 °C, oxygen 6 to 12 %, flue gas below 300 °C, primary burner on its small flame. At 60 l/h: cut back at 1150 °C, no trip. The fan stops by itself below 180 °C. Not drained, mill pump stopped: flame failure within a minute of the first feed. Cold oil: soot number above 3 and a colder furnace. Dilution air partly blocked: flue gas alarm without a trip; blocked: trip. Fan fouled: draught alarm, oxygen below 3 %, cut-back. Door leaking: draught alarm, furnace below 750 °C. Thermostat stuck: tank temperature alarm and boiling.',
  'What an incinerator does is decided in the waste oil tank: the same furnace that burns a prepared tank steadily is put out by a litre of water that reaches the burner in one piece. The furnace is a heat balance with the combustion air as its largest term, which is why too much air, false air through a door and too little air each show in their own way in temperature, oxygen and draught. The figures are the simulator\'s own, of the usual size; the working range of 850 to 1200 °C and the oxygen range of 6 to 12 % are as usually quoted from the standard specification for shipboard incinerators. The oxygen reading and the soot number are provided for teaching.',
  () => {
    const J = (q, id, on) => q.motor(id, on ? 'start' : 'stop');
    const fill = () => { const q = ic('sea'); q.s.fo.sludge = 5; q.s.wst.inc.wo.vol = 0.12; q.s.wst.inc.wo.em = 0.006; q.valve('slInc', 1, 'Sludge pump discharge to the waste oil tank'); J(q, 'slp', 1); until(q, (z) => z.wst.inc.trIn >= 0.45, 1500, 1); J(q, 'slp', 0); q.valve('slInc', 0, 'Sludge pump discharge to the waste oil tank'); until(q, (z) => z.wst.inc.wo.t >= 88 && z.wst.inc.wo.fw >= 0.1, 6000, 5); return q; };
    const a = fill(), A = a.s, ia = A.wst.inc; const P = { tPrep: A.t };
    a.valve('incDrain', 1, 'Drain of the waste oil tank'); until(a, (z) => z.wst.inc.atDrain === 2, 3000, 1); a.valve('incDrain', 0, 'Drain of the waste oil tank');
    P.dr = ia.drained; P.oil = ia.drOil; P.w = waterInOil(ia.wo); J(a, 'incm', 1);
    a.incin('start'); const t0 = A.t; until(a, (z) => z.wst.inc.tFur >= INC.tRel, 1500, 1); P.tRel = A.t - t0; J(a, 'incp', 1); a.run(900);
    const N = { t: ia.tFur, o2: ia.o2, fl: ia.tFlue, mf: ia.mf * 3600, rate: ia.rate, sm: ia.smoke };
    a.set('wst.inc.dose', 60, 'Sludge dosing pump'); let cut = 0, tMax = 0; for (let k = 0; k < 900; k++) { a.run(1); if (ia.cut) cut = 1; tMax = Math.max(tMax, ia.tFur); } N.cut = cut; N.tMax = tMax; N.trip = ia.trip;
    J(a, 'incp', 0); a.run(20); a.incin('stop'); N.tc = until(a, (z) => z.wst.inc.ph === 'off', 3000, 5); N.fan = A.m.incf.on; N.tEnd = ia.tFur;
    const b = fill(), B = b.s; b.incin('start'); until(b, (z) => z.wst.inc.tFur >= INC.tRel + 10, 1500, 1); J(b, 'incp', 1); const W = { ts: until(b, (z) => !!z.wst.inc.trip, 300, 1), why: B.wst.inc.trip };
    const burn = (pre, sec = 900) => { const q = ic('sea'); if (pre) pre(q); J(q, 'incm', 1); q.incin('start'); until(q, (z) => z.wst.inc.tFur >= INC.tRel + 10, 1500, 1); J(q, 'incp', 1); q.run(sec); return q; };
    const c = burn((q) => { q.valve('incHeat', 0, 'Heating steam to the waste oil tank'); q.s.wst.inc.wo.t = 55; }), C = { sm: c.s.wst.inc.smoke, t: c.s.wst.inc.tFur, al: alarm(c.s, 'INC-WO-TL') };
    const d = burn((q) => q.fault('inc_dil', 0.65)), D = { fl: d.s.wst.inc.tFlue, al: alarm(d.s, 'INC-FLUE-TH'), trip: d.s.wst.inc.trip }; d.fault('inc_dil', 1); D.tt = until(d, (z) => !!z.wst.inc.trip, 1500, 1); D.why = d.s.wst.inc.trip;
    const e = burn(null, 60), E = e.s; e.fault('inc_fan', 1); let o2 = 21, cutE = 0; for (let k = 0; k < 900; k++) { e.run(1); if (E.wst.inc.rate > 0) o2 = Math.min(o2, E.wst.inc.o2); if (E.wst.inc.cut) cutE = 1; } const F = { o2, cut: cutE, al: alarm(E, 'INC-PF'), pf: E.wst.inc.pF, trip: E.wst.inc.trip };
    const g = burn(null, 60), G = g.s; g.fault('inc_door', 1); let tMin = 2000; for (let k = 0; k < 1500; k++) { g.run(1); if (k > 600) tMin = Math.min(tMin, G.wst.inc.tFur); } const R = { tMin, al: alarm(G, 'INC-PF'), pf: G.wst.inc.pF, o2: G.wst.inc.o2 };
    const h = ic('sea'), H = h.s; h.fault('inc_heat', 1); const X = { ta: until(h, (z) => alarm(z, 'INC-WO-TH'), 3000, 5) }; h.run(900); X.boil = H.wst.inc.boil; X.t = H.wst.inc.wo.t;
    const pass = P.dr > 0.1 && P.oil < 0.001 && P.w < 0.08 && P.tRel > 120 && P.tRel < 480
      && N.rate === 40 && N.t > 900 && N.t < 1050 && N.o2 > INC.o2Lo && N.o2 < INC.o2Hi && N.fl < 300 && Math.abs(N.mf - INC.mdo * INC.modMin) < 0.1 && N.cut === 1 && N.tMax < INC.tTrip && !N.trip && N.tc > 300 && !N.fan && N.tEnd < INC.tOff
      && W.ts > 0 && W.ts < 60 && /water/.test(W.why) && C.sm > 3 && C.t < N.t - 40 && C.al
      && D.al && !D.trip && D.fl > INC.tFlueAl && D.tt > 0 && /Flue gas/.test(D.why) && F.al && F.o2 < 3 && F.cut === 1 && !F.trip && R.al && R.tMin < 750 && X.ta > 0 && X.boil === 1;
    return { pass: !!pass, obs: `prepared in ${f0(P.tPrep / 60)} min: ${f0(P.dr * 1000)} l of water drained with ${f2(P.oil * 1000)} l of oil, ${f1(100 * P.w)} % left in the oil; release temperature ${f1(P.tRel / 60)} min after START; 40 l/h: ${f0(N.t)} °C, ${f1(N.o2)} % oxygen, flue gas ${f0(N.fl)} °C, ${f1(N.mf)} kg/h of diesel oil, soot number ${f1(N.sm)}; 60 l/h: ${N.cut ? 'cut back' : 'NO CUT-BACK'}, highest ${f0(N.tMax)} °C; fan stopped ${f0(N.tc / 60)} min after STOP at ${f0(N.tEnd)} °C; not drained, mill pump stopped: "${W.why}" ${f0(W.ts)} s after the first feed; oil at 55 °C: soot number ${f1(C.sm)}, ${f0(C.t)} °C; dilution air 65 % blocked: flue gas ${f0(D.fl)} °C with its alarm, blocked: trip after ${f0(D.tt)} s; fan fouled: draught ${f1(F.pf)} mm, oxygen down to ${f1(F.o2)} %; door leaking: draught ${f1(R.pf)} mm, furnace down to ${f0(R.tMin)} °C at ${f1(R.o2)} % oxygen; thermostat stuck: alarm after ${f0(X.ta / 60)} min, boiling at ${f0(X.t)} °C` };
  });

test('B-33', 'Table 4-3 item 1.1.1 (sewage treatment plant; provided in addition: aeration with dissolved oxygen, the culture, settling with sludge return, disinfection with a dosing pump, holding tank and shore connection, the effluent sample against the limits usually quoted for type-approved plants)', 'Sewage treatment plant: effluent quality, discharge and holding',
  'At sea let the plant run for an hour and take a sample. Fill the plant to just below the upper float switch and let the discharge pump work in AUTO. Foul the aeration diffusers completely for 90 minutes and take a sample. On a fresh plant rupture the diaphragm of the dosing pump for 40 minutes and take a sample; pump 0.5 m³ of this effluent to the holding tank, repair the pump, wait an hour, sample, and pump the holding tank overboard. On a fresh plant stop the blower for an hour.',
  'In service: oxygen about 2.5 mg/l, solids 20 and BOD 15 mg/l, coliforms below 100 per 100 ml, residual chlorine between 0.25 and 0.5 mg/l. The pump starts at 2.8 m³ and stops at 1.2 m³; what it pumps overboard is not counted as above the limits. Fouled diffusers: blower pressure high alarm, oxygen below 1 mg/l, BOD and solids above their limits. Dosing failure: only the coliforms above their limit, no alarm; the effluent held is counted as above the limits when it goes overboard although the plant is within the limits again. Blower stopped: aeration failure alarm, no oxygen, effluent above the limits within the hour.',
  'A sewage plant cannot be judged from the control room: its alarms say that machines run, not what leaves the ship. The trainee has to connect the sample with the cause (air, culture, sludge, chlorine) and to keep effluent above the limits on board. Laboratory values are shown at once, which a ship does not have.',
  () => {
    const a = ic('sea'), A = a.s; a.run(3600); a.sewage('sample'); const N = { ...A.wst.stp.smp, al: A.al.n };
    A.wst.sew = 2.75; const o0 = A.wst.sewOvb; until(a, (z) => z.m.sewp.on, 3600, 5); const lOn = A.wst.sew; until(a, (z) => !z.m.sewp.on, 3600, 5);
    const L = { on: lOn, off: A.wst.sew, q: A.wst.sewOvb - o0, bad: A.wst.sewBad };
    const b = ic('sea'), B = b.s; b.fault('sew_diff', 1); b.run(5400); b.sewage('sample'); const D = { ...B.wst.stp.smp, p: B.wst.stp.pBlow, al: alarm(B, 'SEW-BLOW-PH') };
    const c = ic('sea'), C = c.s, pc = C.wst.stp; c.fault('sew_dose', 1); c.run(2400); c.sewage('sample'); const X = { ...pc.smp, n: C.al.n };
    C.wst.sew = 2.0; pc.hold = 0; pc.holdBad = 0; c.valve('sewOvbV', 0); c.valve('sewHoldV', 1); c.set('wst.sewAuto', 0, null); c.motor('sewp', 'start'); c.run(600); c.motor('sewp', 'stop');
    X.held = pc.hold; X.bad0 = C.wst.sewBad; c.fault('sew_dose', 0); c.run(3600); c.sewage('sample'); X.again = pc.smp.bad.length;
    c.valve('sewHoldV', 0); c.valve('sewSucP', 0); c.valve('sewSucH', 1); c.valve('sewOvbV', 1); c.motor('sewp', 'start'); c.run(900); X.bad1 = C.wst.sewBad; X.left = pc.hold;
    const d = ic('sea'), E = d.s; d.motor('sewb', 'stop'); d.run(3600); d.sewage('sample'); const S = { ...E.wst.stp.smp, al: alarm(E, 'SEW-AIR'), bio: E.wst.bio };
    const pass = N.al === 0 && N.bad.length === 0 && Math.abs(N.o2 - 2.5) < 0.2 && N.tss === 20 && N.bod === 15 && N.coli < STP.lim.coli && N.cl >= STP.clFull && N.cl <= STP.lim.cl
      && Math.abs(L.on - STP.lvlOn) < 0.02 && Math.abs(L.off - STP.lvlOff) < 0.02 && Math.abs(L.q - 1.6) < 0.1 && L.bad === 0
      && D.al && D.p > 0.5 && D.o2 < 1 && D.bad.includes('bod') && D.bad.includes('tss')
      && X.bad.join() === 'coli' && X.n === 0 && Math.abs(X.held - 0.5) < 0.01 && X.bad0 === 0 && X.again === 0 && Math.abs(X.bad1 - 0.5) < 0.01 && X.left === 0
      && S.al && S.o2 < 0.1 && S.bad.includes('tss') && S.bad.includes('bod') && S.bad.includes('coli');
    return { pass: !!pass, obs: `in service: oxygen ${N.o2} mg/l, solids ${N.tss}, BOD ${N.bod} mg/l, coliforms ${N.coli} per 100 ml, chlorine ${N.cl} mg/l; pump ${f2(L.on)} → ${f2(L.off)} m³, ${f2(L.q)} m³ overboard; diffusers fouled: ${f2(D.p)} bar, oxygen ${D.o2} mg/l, BOD ${D.bod}, solids ${D.tss} mg/l; dosing failure: coliforms ${X.coli} per 100 ml, ${f2(X.held)} m³ held, ${f2(X.bad1)} m³ counted above the limits when pumped overboard; blower stopped for an hour: culture at ${f0(100 * S.bio)} %, solids ${S.tss}, BOD ${S.bod} mg/l` };
  });

test('B-34', 'Table 4-3 item 1.1.1 (fire detection and the fixed fire-extinguishing system; provided in addition: the engine room as a gas volume with oxygen, CO₂ and smoke, the fire limited by its oxygen, air drawn by the engines, fire dampers and funnel flaps with a damper that does not close, hot surfaces and re-ignition, the persons in the space and the muster, the release cabinet with its two valves, time delay and release by hand)', 'Engine room fire: closing the space and the CO₂ system',
  'At sea start a large fire in the purifier room. After 30 s give the general alarm and stop the engine; after a further minute trip the quick-closing valves, stop the fans, close the fire dampers and the funnel flaps; two minutes later open the release cabinet and both valves. Keep the space shut for 50 minutes with boundary cooling. Repeat with a fire damper that does not close, then with the pilot line of the release blocked (release by hand in the CO₂ room). Finally release the gas 40 s after the fire starts with nothing else done.',
  'The zone of the fire is in alarm within 30 s. With the space shut the air exchange is the leakage alone and the muster is complete before the release; nothing is discharged before the time delay, more than 85 % of the charge within two minutes of it, about a third of the space is CO₂ and the oxygen falls below 15 %: flames out, no re-ignition, the seat cools, nobody in the space. With one damper open the air keeps coming: the oxygen climbs back above 16 % and the fire comes back. With the pilot line blocked the valves release nothing; the release by hand discharges the charge. Released at once: three persons in the space, and with the engine and fans running the gas is pumped out to a few per cent.',
  'The gas only works in a closed space and it kills: the order (people counted, fuel and air shut off, every opening checked, then the gas, then cooling and patience) is what the exercise trains. The size of the fire, the quantities of gas and the times are the simulator\'s own, the quantity of gas follows the rule usually quoted for machinery spaces.',
  () => {
    const proc = (a, hand) => {
      a.fault('fire_er', 1); a.run(1); a.s.fire.er = 0.5; a.run(29); const det = a.s.fire.zones[0] === 1 && alarm(a.s, 'FIRE-ER');
      a.fire('evac'); a.bridge(4); a.telegraph(4); a.run(60);
      a.set('fire.qcv', 1, 'Quick-closing valves tripped'); a.motor('erf1', 'stop'); a.motor('erf2', 'stop'); a.fire('damp'); a.fire('flap'); a.run(10);
      if (hand) a.fire('dhand');
      a.run(110); const qv = a.s.fire.qv, mu = a.s.fire.muster;
      a.fire('cabinet'); a.fire('pv1'); a.fire('pv2'); a.run(ERF.delay - 2); const before = a.s.fire.mOut; a.run(122);
      return { det, qv, mu, before, two: a.s.fire.m0 ? a.s.fire.mOut / a.s.fire.m0 : 0 };
    };
    const a = ic('sea'), A = a.s, x = A.fire, R = proc(a); a.run(600); Object.assign(R, { co2: x.cco2, o2: x.o2, out: !!x.out && !x.er }); a.motor('efp', 'start'); a.run(20); a.fire('bc'); a.run(2400);
    Object.assign(R, { re: x.reflash, seat: x.tSeat, cas: x.cas, dis: alarm(A, 'CO2-DIS'), o2al: alarm(A, 'ER-O2-L') });
    const b = ic('sea'), B = b.s; b.fault('fire_damper', 1); proc(b); b.run(2700); const D = { re: B.fire.reflash, o2: B.fire.o2, qv: B.fire.qv };
    const c = ic('sea'), C = c.s; c.fault('co2_pilot', 1); proc(c); const P = { two: C.fire.mOut }; c.fire('manual'); c.run(ERF.manual + 120); P.man = C.fire.mOut / C.fire.m0;
    const d = ic('sea'), E = d.s; d.fault('fire_er', 1); d.run(40); d.fire('cabinet'); d.fire('pv1'); d.fire('pv2'); d.run(60); const H = { cas: E.fire.cas }; d.run(840); H.co2 = E.fire.cco2;
    const pass = R.det && R.qv <= ERF.qLeak + 1e-9 && R.mu && R.before === 0 && R.two > 0.85 && Math.abs(R.co2 - co2Final(co2Mass())) < 2 && R.o2 < ERF.o2Out && R.out && R.re === 0 && R.seat < ERF.tIgn && R.cas === 0 && R.dis && R.o2al
      && D.re >= 1 && D.o2 > ERF.o2Out + 1 && D.qv > 1
      && P.two === 0 && P.man > 0.85
      && H.cas === ERF.crew && H.co2 < 10;
    return { pass: !!pass, obs: `shut: ${f1(R.qv)} m³/s of air, muster ${R.mu ? 'complete' : 'NOT complete'}, ${f0(100 * R.two)} % of ${f0(co2Mass())} kg within two minutes of the delay, CO₂ ${f1(R.co2)} %, oxygen ${f1(R.o2)} %, flames ${R.out ? 'out' : 'BURNING'}, seat ${f0(R.seat)} °C after 50 min, ${R.re} re-ignitions; damper open: ${f1(D.qv)} m³/s, oxygen ${f1(D.o2)} %, ${D.re} re-ignition(s); pilot line blocked: ${f0(P.two)} kg by the valves, ${f0(100 * P.man)} % by hand; released at once: ${H.cas} persons in the space, CO₂ ${f1(H.co2)} % after 15 min` };
  });

test('B-35', 'Table 4-3 item 1.1.1 (ventilation for engine and control room; provided in addition: supply fans with two speeds on their fan curve, filters, the air balance of the space with the air drawn by the engines and the boiler, the pressure of the space, the heat given off by the machinery, the room temperature from the energy balance, its effect on the turbocharger intake, steam air heaters)', 'Engine room ventilation: air balance, pressure and temperature',
  'At sea for an hour. Then at 38 °C outside air with both fans in order, and again with the filter of No.1 fan clogged and No.2 fan held at LOW. At −8 °C outside air with both fans at HIGH, then one fan at LOW with the steam air heaters. Both fans at LOW by hand at sea speed. The funnel casing flaps stuck shut.',
  'At sea the fans bring in more air than the engines draw, the space is at a slight over-pressure and about 8 K above the outside air. In hot weather with the faults the room is warmer, the filter alarm is given and the exhaust temperatures of the main engine rise. In the cold the room falls below 8 °C with both fans at HIGH and warms above 10 °C with one fan at LOW and the heaters, still at over-pressure. Both fans at LOW are less than the engine draws: under-pressure alarm and air drawn in through the casing. Flaps shut: over-pressure alarm.',
  'The engine room air is the combustion air of the main engine: its temperature is a link between the ventilation and the engine performance. The figures of fans, filters, casing and heat sources are the simulator\'s own, the design rise of about 12.5 K is the usual basis.',
  () => {
    const a = ic('sea'), A = a.s; a.run(3600); const N = { dp: A.erv.dp, rise: A.env.tER - A.env.tAir, al: A.al.n, sup: A.erv.mSup, draw: A.erv.mDraw };
    const hot = (f) => { const b = ic('sea'), B = b.s; B.env.tAir = 38; B.env.tSea = 32; B.env.tER = 46; if (f) { b.fault('erv_filt1', 0.9); b.fault('erv_spd', 1); } b.run(5400); return { t: B.env.tER, exh: B.me.tExh, filt: alarm(B, 'ERF1-DPF') }; };
    const H0 = hot(false), H1 = hot(true);
    const c = ic('sea'), C = c.s; C.env.tAir = -8; C.env.tSea = 2; C.env.tER = 6; C.erv.auto = 0; C.erv.spd = [1, 1]; c.run(1200); const K = { t0: C.env.tER, tl: alarm(C, 'ER-TL') };
    c.vent('spd2'); c.vent('htr'); c.run(3600); Object.assign(K, { t1: C.env.tER, dp: C.erv.dp, q: C.erv.qHtr });
    const d = ic('sea'), D = d.s; d.vent('auto'); d.vent('spd1'); d.vent('spd2'); d.run(600); const L = { dp: D.erv.dp, al: alarm(D, 'ER-DP-L'), in: D.erv.mIn };
    const e = ic('sea'), E = e.s; e.fault('erv_flap', 1); e.run(600); const F = { dp: E.erv.dp, al: alarm(E, 'ER-DP-H') };
    const pass = N.dp > 5 && N.dp < 60 && N.rise > 6 && N.rise < 10 && N.al === 0 && N.sup > N.draw
      && H0.t < 50 && H1.t > H0.t + 2 && H1.filt && H1.exh > H0.exh + 2
      && K.t0 < 8 && K.tl && K.t1 > 10 && K.dp > 0 && K.q > 0
      && L.dp < ERV.dpLow && L.al && L.in > 2 && F.dp > 130 && F.al;
    return { pass: !!pass, obs: `at sea ${f1(N.sup)} kg/s supplied, ${f1(N.draw)} drawn, ${f0(N.dp)} Pa, ${f1(N.rise)} K over the outside air; 38 °C: ${f1(H0.t)} °C, with the faults ${f1(H1.t)} °C and exhaust ${f0(H0.exh)} → ${f0(H1.exh)} °C; −8 °C: ${f1(K.t0)} °C, with one fan LOW and ${f0(K.q)} kW of air heating ${f1(K.t1)} °C at ${f0(K.dp)} Pa; both LOW: ${f0(L.dp)} Pa, ${f1(L.in)} kg/s drawn in; flaps shut: ${f0(F.dp)} Pa` };
  });

test('B-36', 'Table 4-3 item 1.1.1 (bilge and oily water treatment; provided in addition: bilge wells with level switches and suction valves, a reciprocating bilge pump with vacuum, air and cavitation, suction strainers that clog, fill rates of the wells, the emergency bilge suction)', 'Bilge system: wells, suctions, strainers and fill rates',
  'At sea with water in the aft starboard well pump it alone, then let it run dry. With the forward well empty open it together with the aft port well. Clog the aft port strainer and clean it under a permit. Let the No.1 sea water pump gland leak for two hours and change over to No.2. Flood the space at about 20 m³/h, then open the emergency bilge suction.',
  'One clean suction gives the full stroke at about half a bar of vacuum; dry, the pump draws air and the alarm comes after a minute. An empty well left open spoils the suction of the other well. The clogged strainer gives the vacuum alarm and a reduced delivery until it is cleaned. The gland leak shows as a fill rate of about 0.6 m³/h in the well that falls when No.1 pump is stopped. The bilge pump cannot keep up with the flooding; the emergency suction clears the space.',
  'Pumping the bilges is a daily task of the watch; the reading of a fill rate is how a leak is found before an alarm is given. The figures of pump, strainers and leaks are the simulator\'s own.',
  () => {
    const set = (a, x, y, z) => { const b = a.s.blg; b.wFwd = x; b.wAftP = y; b.wAftS = z; b.prev = [x, y, z]; };
    const a = ic('sea'), A = a.s; set(a, 0.3, 0.3, 1.5); a.valve('blgAftS', 1); a.motor('blgp', 'start'); a.run(300); const P = { q: A.blg.q, vac: A.blg.vac };
    a.run(1500); Object.assign(P, { air: A.blg.air, al: alarm(A, 'BLGP-AIR') });
    const c = ic('sea'), C = c.s; set(c, 0.02, 1.0, 0.3); c.valve('blgFwd', 1); c.valve('blgAftP', 1); c.motor('blgp', 'start'); c.run(600); const E = { w: C.blg.wAftP, q: C.blg.q };
    const d = ic('sea'), D = d.s; set(d, 0.3, 1.5, 0.3); d.fault('blg_str2', 1); d.valve('blgAftP', 1); d.motor('blgp', 'start'); d.run(120); const St = { q: D.blg.q, vac: D.blg.vac, al: alarm(D, 'BLGP-VAC') };
    d.motor('blgp', 'stop'); d.run(5); d.set('m.blgp.iso', 1, 'Isolated'); d.set('mt.rate', 60, null); d.set('mt.req', 'start:blgstr2', 'Permit to work signed');
    let t = 0; while (t < 3600 && !D.mt.hist.some((r) => r.id === 'blgstr2')) { d.run(30); t += 30; }
    d.set('m.blgp.iso', 0, 'Isolation removed'); d.motor('blgp', 'start'); d.run(60); St.q1 = D.blg.q;
    const g = ic('sea'), G = g.s; g.fault('blg_gland', 1); g.run(7200); const L = { r0: G.blg.rate[2] };
    g.motor('swp2', 'start'); g.run(20); g.motor('swp1', 'stop'); g.run(7200); L.r1 = G.blg.rate[2];
    const f = ic('sea'), F = f.s; f.fault('bilge_flood', 0.8); f.valve('blgAftS', 1); f.motor('blgp', 'start'); f.run(900); const Fl = { up: F.blg.flood, al: alarm(F, 'BLG-FLOOD') };
    f.valve('blgEmerg', 1); f.run(300); Object.assign(Fl, { down: F.blg.flood, ovb: F.blg.ovbEmerg || 0 });
    const pass = Math.abs(P.q - BLG.q) < 0.05 && P.vac > 0.3 && P.vac < 0.6 && P.air === 1 && P.al
      && E.w > 0.9 && E.q < 1 && St.al && St.q < 3 && St.q1 > BLG.q - 0.05
      && L.r0 > 0.5 && L.r0 < 0.75 && L.r1 < 0.15 && Fl.up > 0 && Fl.al && Fl.down === 0 && Fl.ovb > 3;
    return { pass: !!pass, obs: `one well ${f1(P.q)} m³/h at ${f2(P.vac)} bar, dry: air ${P.air ? 'drawn, alarm' : 'not drawn'}; empty well open with aft port: ${f1(E.q)} m³/h, ${f2(E.w)} m³ left of 1.0; strainer clogged ${f1(St.q)} m³/h at ${f2(St.vac)} bar, cleaned ${f1(St.q1)} m³/h; gland leak ${f0(L.r0 * 1000)} l/h, on No.2 pump ${f0(L.r1 * 1000)} l/h; flooding ${f1(Fl.up)} m³ over the tank top, ${f1(Fl.ovb)} m³ out by the emergency suction` };
  });

test('B-37', 'Table 4-3 item 1.1.1 (compressed air system; provided in addition: the starting air receivers as open systems with the energy balance of the air and of the steel shell, water carried over into the control air)', 'Starting air receivers: temperature and pressure on starting and charging',
  'In stand-by with the compressors stopped give twelve starts of the main engine, ahead and astern, then shut the receivers for twenty minutes. At sea charge the receivers from 14 to 30 bar with both compressors, stop them and shut the receivers for half an hour. On a copy put the drier out of service with 15 kg of water in each receiver for an hour.',
  'One start: the air left in the receivers cools as in an isentropic expansion within half a kelvin. After twelve starts the air is more than 15 K below the room; with the valves shut the pressure comes back by more than half a bar in proportion to the absolute temperature, with the mass unchanged. Charging warms the air more than 10 K above the room; after the stop the pressure falls by more than half a bar with no air lost. Undrained receivers carry water into the control air lines when the drier is out of service.',
  'A falling receiver pressure after the compressors stop is usually taken for a leak; a pressure that comes back after a series of starts seems to come from nowhere. Both are the temperature of the air, and a watchkeeper who knows it reads the gauges right. Heat transfer coefficients and the masses of the shells are the simulator\'s own.',
  () => {
    const hold = (b) => { const B = b.s; B.air.auto1 = 0; B.air.auto2 = 0; if (B.m.mac1.on) b.motor('mac1', 'stop'); if (B.m.mac2.on) b.motor('mac2', 'stop'); };
    const a = ic('standby'), A = a.s, R = A.air; hold(a); a.valve('airRec1Out', 1); a.valve('airRec2Out', 1); a.run(5);
    const p0 = R.p1 + 1.013, T0 = R.T1; a.bridge(5); a.telegraph(5); until(a, (z) => Math.abs(z.me.rpm) > 20 && z.me.mFuel > 0, 90, 0.2);
    const one = { d: R.T1 - tAdiabatic(T0, p0, R.p1 + 1.013), dT: T0 - R.T1 };
    let n = 1; a.run(15); a.bridge(4); a.telegraph(4); until(a, (z) => Math.abs(z.me.rpm) < 1, 240, 0.5); a.run(5);
    for (let k = 1; k < 12; k++) { const st = k % 2 ? 3 : 5; a.bridge(st); a.telegraph(st); if (!until(a, (z) => Math.abs(z.me.rpm) > 20 && z.me.mFuel > 0, 90, 0.2)) break; n++; a.run(15); a.bridge(4); a.telegraph(4); until(a, (z) => Math.abs(z.me.rpm) < 1, 240, 0.5); a.run(5); }
    const S12 = { n, p: R.p1, T: R.T1, room: A.env.tER, m: R.m1 }; a.valve('airRec1Out', 0); a.valve('airRec2Out', 0); a.run(1200);
    Object.assign(S12, { p2: R.p1, T2: R.T1, dm: Math.abs(R.m1 - S12.m) });
    const c = ic('sea'), C = c.s, Q = C.air; hold(c); c.run(5); Q.m1 *= 15 / (Q.p1 + 1.013); Q.m2 *= 15 / (Q.p2 + 1.013); c.run(1);
    c.motor('mac1', 'start'); c.motor('mac2', 'start'); let t = 0, tMax = 0; while (Math.max(Q.p1, Q.p2) < 29.9 && t < 3600) { c.run(10); t += 10; tMax = Math.max(tMax, Q.T1); }
    c.motor('mac1', 'stop'); c.motor('mac2', 'stop'); c.valve('airRec1Out', 0); c.valve('airRec2Out', 0); c.run(10);
    const Ch = { t, tMax, room: C.env.tER, p: Q.p1, T: Q.T1, m: Q.m1 }; c.run(1800); Object.assign(Ch, { p2: Q.p1, T2: Q.T1, dm: Math.abs(Q.m1 - Ch.m) });
    const w = ic('sea'), W = w.s; w.fault('ctl_drier', 1); W.air.w1 = 15; W.air.w2 = 15; w.run(3600); const wet = W.air.ca.wet * 1000;
    const prop = (x) => Math.abs((x.p2 + 1.013) / (x.p + 1.013) - x.T2 / x.T) < 0.002;
    const pass = Math.abs(one.d) < 0.5 && one.dT > 2 && S12.n === 12 && S12.room - (S12.T - 273.15) > 15 && S12.p2 - S12.p > 0.5 && S12.dm < 1e-6 && prop(S12)
      && Ch.tMax - 273.15 > Ch.room + 10 && Ch.p - Ch.p2 > 0.5 && Ch.dm < 1e-6 && prop(Ch) && wet > 4;
    return { pass: !!pass, obs: `one start: ${f1(one.dT)} K colder, ${f2(Math.abs(one.d))} K from the isentropic; ${S12.n} starts: ${f1(S12.p)} bar, air ${f1(S12.T - 273.15)} °C in a room of ${f1(S12.room)} °C, 20 min later ${f2(S12.p2)} bar at ${f1(S12.T2 - 273.15)} °C; charged in ${f0(Ch.t / 60)} min, air up to ${f1(Ch.tMax - 273.15)} °C, ${f2(Ch.p)} → ${f2(Ch.p2)} bar in 30 min with no air lost; drier out, receivers not drained: ${f1(wet)} g of water in the lines in an hour` };
  });

test('B-38', 'Table 4-3 item 1.1.11 (power management; provided in addition: starting of the induction motors from their equivalent circuit, direct and star-delta starters, the voltage dip with the voltage regulators, the heavy consumer start request)', 'Motor starting: starting current, voltage dip and heavy consumer start',
  'In port with one generator on line start the fire pump (direct on line) and No.1 ballast pump (star-delta). Order No.1 cargo hydraulic power pack started. On a copy put the star contactor of No.1 pack and the heavy consumer interlock out of service and start the pack on the one generator.',
  'The fire pump draws about six times its rated current and dips the busbar by a few per cent; the ballast pump draws about twice its rated current in star. The pack waits while the stand-by generator is started and synchronised, then starts in star-delta with a dip of less than 15 %. Direct on line on one generator the pack draws about six times its rated current and dips the busbar by more than 15 %; the voltage regulator brings the voltage back within 3 % of rated within two seconds of the end of the run-up.',
  'A heavy consumer started on a generator that cannot carry its starting current dims the lights, upsets contactors and electronic controls and can trip the generator. The start request of the power management and the reduced-current starter are the defences, and a watchkeeper must recognise when either has failed. The motor and generator data are the simulator\'s own, typical of the sizes.',
  () => {
    const run = (sim, id, sec) => {
      const s = sim.s, r = { iMax: 0, vMin: 1, tAt: -1, tBack: -1 }; let t = 0; sim.motor(id, 'start');
      while (t < sec) {
        sim.run(0.05); t += 0.05; const m = s.m[id]; r.iMax = Math.max(r.iMax, m.ist || 0); r.vMin = Math.min(r.vMin, s.el.bus.v);
        if (r.tAt < 0 && m.on && !m.ru && m.n > 0.9) r.tAt = t;
        if (r.tAt >= 0 && r.tBack < 0 && Math.abs(s.el.bus.v - 1) < 0.03) r.tBack = t - r.tAt;
      }
      return r;
    };
    const a = ic('inport'), A = a.s, g1 = A.el.gen.filter((g) => g.cb).length;
    const fp = run(a, 'firep', 8), bp = run(a, 'bap1', 15);
    const gens0 = A.el.gen.filter((g) => g.cb).length; a.motor('chp1', 'start'); let t = 0, held = 0;
    while (!A.m.chp1.on && t < 240) { a.run(0.5); t += 0.5; if (A.m.chp1.hcw) held = 1; }
    let vMin = 1; for (let k = 0; k < 400; k++) { a.run(0.05); vMin = Math.min(vMin, A.el.bus.v); }
    const hc = { t, held, gens: A.el.gen.filter((g) => g.cb).length, vMin, sm: A.m.chp1.sm, on: A.m.chp1.on };
    const b = ic('inport'); b.fault('ms_yd1', 1); b.fault('pms_hc', 1); const dol = run(b, 'chp1', 15);
    const pass = g1 === 1 && fp.iMax > 5 && fp.vMin > 0.9 && fp.vMin < 0.99 && bp.iMax > 1.6 && bp.iMax < 2.6 && gens0 === 1 && hc.held && hc.gens === 2 && hc.on && hc.sm === 1 && hc.vMin > 0.85
      && dol.iMax > 5 && dol.vMin < 0.85 && dol.tBack >= 0 && dol.tBack < 2;
    return { pass: !!pass, obs: `fire pump: ${f1(fp.iMax)} × In, busbar ${f0(fp.vMin * 100)} %; ballast pump in star: ${f1(bp.iMax)} × In, ${f0(bp.vMin * 100)} %; pack held ${f0(hc.t)} s until the stand-by set was on line (${hc.gens} generators), started in ${hc.sm ? 'star-delta' : 'direct'}, busbar ${f0(hc.vMin * 100)} %; direct on one generator: ${f1(dol.iMax)} × In, busbar ${f0(dol.vMin * 100)} %, within 3 % again ${f1(dol.tBack)} s after the run-up` };
  });

test('B-39', 'Table 4-3 item 1.1.11 (power management; provided in addition: a controllable pitch bow thruster started on an autotransformer, the load limitation and reserve of the power management)', 'Bow thruster: heavy consumer start, load limitation and the loss of a generator',
  'In port with one generator on line start the hydraulic pump of the bow thruster and order the thruster started; then order full pitch. With two generators on line and the third not on stand-by, put the thruster to full pitch and shut one generator down. On a copy put the load limitation of the power management out of service and repeat.',
  'The thruster waits while the stand-by generator is started and synchronised, starts on its autotransformer at less than three times its rated current and takes its rated power at full pitch. With one generator lost the load limitation takes the pitch back within about two seconds so that the remaining set carries no more than 95 % of its rating: no preferential trip, no black-out. Without the limitation the remaining set is overloaded and trips: black-out.',
  'The bow thruster is often the largest consumer on board, and it is used when the ship can least afford a black-out: close to the berth. A watchkeeper must know what the power management does for the thruster, recognise when it cannot, and keep enough generators on line. The thruster data are typical of the size; the other figures are the simulator\'s own.',
  () => {
    const ready = (sim) => { const s = sim.s, r = { iMax: 0, held: 0 }; sim.motor('btp', 'start'); sim.run(10); sim.motor('bt', 'start'); for (let t = 0; t < 120 && !s.bt.ready; t += 0.05) { sim.run(0.05); r.iMax = Math.max(r.iMax, s.m.bt.ist || 0); if (s.m.bt.hcw) r.held = 1; } return r; };
    const lose = (fault) => {
      const sim = ic('inport'), s = sim.s; s.el.gen[2].mode = 'man'; if (fault) sim.fault('pms_btlim', 1);
      ready(sim); sim.set('bt.cmd', 1, 'Bow thruster pitch order'); sim.run(30);
      const n0 = s.el.gen.filter((g) => g.cb).length, k = s.el.gen.findIndex((g) => g.cb); s.el.gen[k].trip = 'Engine shut-down (fault)';
      const r = { n0, tBack: -1, dead: -1, iMax: 0 };
      for (let t = 0; t < 30; t += 0.05) { sim.run(0.05); const i = Math.max(0, ...s.el.gen.map((g) => (g.cb ? g.i / 1443 : 0))); r.iMax = Math.max(r.iMax, i); if (r.tBack < 0 && t > 0.2 && s.el.bus.live && i < 1) r.tBack = t; if (r.dead < 0 && !s.el.bus.live) r.dead = t; }
      r.pref = !(s.el.ne1 && s.el.ne2); r.load = s.el.bus.p; r.pitch = s.bt.ind; return r;
    };
    const a = ic('inport'), A = a.s, g1 = A.el.gen.filter((g) => g.cb).length, st = ready(a);
    a.set('bt.cmd', 1, 'Bow thruster pitch order'); a.run(20);
    const full = { p: A.bt.p, i: A.m.bt.ist, gens: A.el.gen.filter((g) => g.cb).length };
    const ok = lose(false), bad = lose(true);
    const pass = g1 === 1 && st.held && A.bt.ready && st.iMax > 2 && st.iMax < 3 && full.p > 1100 && Math.abs(full.i - 1) < 0.05
      && ok.n0 === 2 && ok.dead < 0 && !ok.pref && ok.tBack > 0 && ok.tBack < 2.5 && ok.load <= 0.95 * 900 + 15 && bad.dead > 0;
    return { pass: !!pass, obs: `held until the stand-by set was on line, then ${f1(st.iMax)} × In on the autotransformer; full pitch ${f0(full.p)} kW at ${f2(full.i)} × In; one of two sets lost: ${f2(ok.iMax)} × In for ${f1(ok.tBack)} s, pitch back to ${f0(ok.pitch * 100)} %, ${f0(ok.load)} kW on the remaining set, ${ok.pref ? 'preferential trip' : 'no preferential trip'}, ${ok.dead < 0 ? 'no black-out' : 'BLACK-OUT'}; without the limitation: black-out after ${f1(bad.dead)} s` };
  });

test('B-40', 'Table 4-3 item 1.1.1 (water mist; provided in addition: a local application water mist system with its pump unit, stand-by pump, sections, flame and smoke detectors, automatic and manual release and malfunctions)', 'Local water mist: stand-by, weekly test, sections, release on a generator fire, malfunctions',
  'At sea with the space manned, the release in MANUAL: open the test valve and watch the stand-by and main pumps; shut it and stop the main pump. Release the main engine section alone, then together with one and with two generator sections. Put the release to AUTOMATIC and start a fire on a running generator engine. On copies: a fire at the boiler front with its flame detector lens dirty, then released by push button; a generator fire with the pilot valve of that section seized, then opened by its hand lever. Finally put the engine on bridge control and try to select UMS with the release in MANUAL.',
  'Stand-by pressure 20 to 25 bar from the stand-by pump. With the test valve open the stand-by pump starts first; the main pump starts on its pressure switch below 15 bar, the unloading valve holds 120 bar and the test orifice passes about 33 l/min; after the main pump is stopped the relief valve leaves 30 bar. One section about 53 l/min at 120 bar; two sections about 69 bar and three about 39 bar, as the pump flow is shared. In AUTOMATIC only the section of the burning engine is released, when the smoke detection of its zone joins its flame detector, and the fire is put out. A dirty lens: smoke alone, pre-alarm and no automatic release; the push button puts the fire out. A seized pilot valve: alarm that the valve did not open; the hand lever opens it and the fire is put out. UMS refused with the release in MANUAL.',
  'Local application fire-fighting systems (SOLAS II-2/10.5.6) protect the high fire-risk parts of a category A machinery space with water mist while the space stays manned. The watchkeeper must know when they release by themselves and when they do not, how to release them by hand, how to test and reset them, and how a failure shows. The nozzle and pump figures are typical of such systems; the other figures are the simulator\'s own.',
  () => {
    const wait = (sim, cond, max, step = 0.1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sb = ic('sea'), B = sb.s, w = B.wm; sb.run(30);
    const st = { p: w.p, quiet: !B.m.wmp.on && !B.m.wmjp.on && !w.auto };
    sb.set('wm.test', 1, 'Test valve opened');
    const tj = wait(sb, (x) => x.m.wmjp.on, 10), tm = wait(sb, (x) => x.m.wmp.on, 30), pm = w.p, t120 = wait(sb, (x) => x.wm.p >= 119.9, 30), qt = w.qPump;
    sb.set('wm.test', 0, 'Test valve shut'); sb.run(10); sb.motor('wmp', 'stop'); sb.run(30); const pRel = w.p;
    const sec = [['me'], ['me', 'dg1'], ['me', 'dg1', 'dg2']].map((set) => { const q = ic('sea'); for (const id of set) q.set(`wm.rel.${id}`, 1, `Local water mist released: ${id}`); q.run(40); return { p: q.s.wm.p, qme: q.s.wm.q.me }; });
    const au = ic('sea'), A = au.s; au.set('wm.auto', 1, 'Local water mist: AUTOMATIC'); au.fault('fire_dg', 1);
    const tPre = wait(au, (x) => x.wm.flame.dg1 === 1 && alarm(x, 'WM-PRE'), 30, 0.5), pre = alarm(A, 'WM-PRE') && !A.wm.rel.dg1, tr = wait(au, (x) => x.wm.rel.dg1, 60, 0.5), to = wait(au, (x) => x.fire.out === 1, 180, 0.5);
    const only = ['me', 'dg2', 'dg3', 'blr', 'pur', 'inc'].every((id) => !A.wm.rel[id]);
    const ln = ic('sea'), L = ln.s; ln.set('wm.auto', 1, 'Local water mist: AUTOMATIC'); ln.fault('wm_lens', 1); ln.fault('fire_blr', 1); ln.run(60);
    const lens = { smoke: L.fire.zones[3] === 1, rel: !!L.wm.rel.blr, pre: alarm(L, 'WM-PRE') }; ln.set('wm.rel.blr', 1, 'Local water mist released by push button: boiler front'); lens.out = wait(ln, (x) => x.fire.out === 1, 120, 0.5);
    const sv = ic('sea'), V = sv.s; sv.set('wm.auto', 1, 'Local water mist: AUTOMATIC'); sv.fault('wm_sv1', 1); sv.fault('fire_dg', 1); sv.run(35);
    const seized = { rel: !!V.wm.rel.dg1, shut: V.wm.open.dg1 === 0, al: alarm(V, 'WM-SV') }; sv.set('wm.hand.dg1', 1, 'Section valve generator engine 1 opened by its lever'); seized.out = wait(sv, (x) => x.fire.out === 1, 120, 0.5);
    const um = ic('sea'); um.set('mec.loc', 'bridge'); const refused = umsReady(um.s).includes('local water mist not in AUTOMATIC release');
    const pass = st.quiet && st.p >= 20 && st.p <= 25.5 && tj >= 0 && tm > tj && pm < 15.5 && t120 > 0 && Math.abs(qt - 32.9) < 1 && Math.abs(pRel - 30) < 0.5
      && Math.abs(sec[0].p - 120) < 0.5 && Math.abs(sec[0].qme - 52.6) < 0.5 && Math.abs(sec[1].p - 69.4) < 0.5 && Math.abs(sec[2].p - 39.1) < 0.5
      && tPre >= 0 && pre && tr > tPre && to > 0 && only && lens.smoke && !lens.rel && lens.pre && lens.out > 0 && seized.rel && seized.shut && seized.al && seized.out > 0 && refused;
    return { pass: !!pass, obs: `stand-by ${f1(st.p)} bar, pumps stopped; test valve: stand-by pump after ${f1(tj)} s, main pump ${f1(tm + tj)} s at ${f1(pm)} bar, 120 bar ${f1(t120)} s later, ${f1(qt)} l/min; main pump stopped: ${f1(pRel)} bar; main engine section ${f1(sec[0].qme)} l/min at ${f0(sec[0].p)} bar, two sections ${f1(sec[1].p)} bar, three ${f1(sec[2].p)} bar; generator fire in AUTOMATIC: flame detector and pre-alarm after ${f0(tPre)} s, released ${f0(tr)} s later, ${only ? 'that section only' : 'OTHER SECTIONS TOO'}, out ${f0(to)} s after; dirty lens: ${lens.rel ? 'RELEASED' : 'not released'}${lens.pre ? ', pre-alarm' : ''}, push button: out after ${f0(lens.out)} s; seized pilot valve: ${seized.al ? 'alarm' : 'NO ALARM'}, lever: out after ${f0(seized.out)} s; UMS with MANUAL release: ${refused ? 'refused' : 'ACCEPTED'}` };
  });

test('B-41', 'Table 4-3 item 1.1.1 (ballast control system with water treatment; provided in addition: soundings and suction heads of the tanks, an air-bound pump, the stripping eductor, the dose of the treatment plant, its malfunctions and its record for the Ballast Water Record Book)', 'Ballast: de-ballasting to an air-bound pump, stripping with the eductor, the dose and the D-2 standard, malfunctions of the plant',
  'In port with 600 m³ of coastal ballast in each No.1 wing tank: start the plant, line up for the discharge and run both pumps until they draw air; stop them, fill the aft peak for a trim by the stern and pump again until they draw air; lamps off and strip the rest with the eductor on the fire main. Then take up harbour water with both pumps: with the plant in order, with a failed lamp, with the intensity sensor reading high and with the flow control valve stuck open. Run the lamps without flow until the reactor trips; flush it.',
  'READY after about two minutes; the flow held at what the dose allows: about 900 m³/h on the discharge of coastal water of 86 % transmittance, about 600 m³/h on the uptake of harbour water of 70 %. The pumps are air-bound with the water over the bellmouths below about 0.3 m and give nothing until stopped; with the trim by the stern they take the tanks down to about 80 m³ each; the eductor strips the rest to a few cm. The discharge through the reactor carries fewer than 10 organisms per m³ (D-2), what the eductor strips as many as the tank. A failed lamp takes a quarter off the intensity and the flow with it; the sensor reading high lets the water through below the approved dose, which the reference sensor shows; the stuck flow control valve lets the dose fall below the approved one and raises the dose alarm. Without flow the reactor reaches its trip within the hour; after the fresh water flush the lamps start again.',
  'The ballast system is the one the watch operates most in port; the treatment plant, its limits and its record are a duty under the BWM Convention. The malfunctions are the ones met in service: lamps, sensors, valves, fouling and a reactor left on without flow.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const d = ic('inport'), D = d.s, b = D.bal; b.cargo = 0.3; for (const id of ['w1p', 'w1s']) { b.t[id] = 600; b.c[id] = 60; b.u[id] = 0.86; }
    d.motor('bwts', 'start'); const tReady = wait(d, (x) => x.bal.ready, 300);
    for (const v of ['balSuc', 'balOvb', 'bal_w1p', 'bal_w1s']) d.valve(v, 1); d.motor('bap1', 'start'); d.motor('bap2', 'start'); d.run(120);
    const q2 = b.flow, dose2 = b.doseM;
    const tBound = wait(d, (x) => x.bal.bound, 3 * 3600, 10); const atBound = { v: b.t.w1p, hs: b.hs.w1p, q: b.flow }; d.run(60); const bound = { al: alarm(D, 'BAL-SUC'), dead: b.flow < 5 && !!b.bound };
    d.motor('bap1', 'stop'); d.motor('bap2', 'stop'); d.run(10); d.set('bal.t.apt', 800, null); d.run(20); const trim = { t: b.trim, hs: b.hs.w1p };
    d.motor('bap1', 'start'); d.motor('bap2', 'start'); d.run(60); trim.q = b.flow; wait(d, (x) => x.bal.bound, 3600, 10); trim.v = b.t.w1p;
    d.motor('bap1', 'stop'); d.motor('bap2', 'stop'); d.motor('bwts', 'stop'); d.run(25); d.motor('firep', 'start'); d.run(20);
    d.valve('balSuc', 0); d.valve('balEdr', 1); d.valve('balEsu', 1); d.run(60); const qE = b.edr;
    wait(d, (x) => x.bal.edr < 0.5, 7200, 10); const strip = { v: b.t.w1p, hs: b.hs.w1p };
    d.valve('balEdr', 0); d.valve('balEsu', 0); d.valve('balOvb', 0); d.run(40);
    const ops = b.ops.filter((o) => o.k === 'Discharge'), cPump = ops[0] ? ops[0].c : -1, cEdr = ops.length > 1 ? ops.at(-1).c : -1;
    const up = (fault) => { const u = ic('inport'), U = u.s; u.motor('bwts', 'start'); if (fault) u.fault(fault, 1); u.run(200); for (const v of ['balSea', 'balDis', 'bal_w1p', 'bal_w1s']) u.valve(v, 1); u.motor('bap1', 'start'); u.motor('bap2', 'start'); u.run(120); u.set('bal.ref', 60, null); u.run(5);
      return { q: U.bal.flow, uvi: U.bal.uvi, ref: U.bal.uvi / (1 + 0.5 * (U.f.bwts_sensor || 0)), dose: U.bal.dose, doseM: U.bal.doseM, lamp: alarm(U, 'BWTS-LAMP'), doseAl: alarm(U, 'BWTS-DOSE') }; };
    const ok = up(null), lamp = up('bwts_lamp'), sens = up('bwts_sensor'), fcv = up('bwts_fcv');
    const r = ic('inport'), R = r.s; r.motor('bwts', 'start'); const tTrip = wait(r, (x) => x.m.bwts.trip, 3600, 10); const tR = R.bal.tR, warn = alarm(R, 'BWTS-TEMP');
    r.motor('bwts', 'reset'); r.run(130); const refused = r.motor('bwts', 'start'); r.run(2); const notOn = !R.m.bwts.on;
    r.set('bal.flush', 300, null); r.run(310); const tAfter = R.bal.tR, again = r.motor('bwts', 'start'); r.run(2); const on = !!R.m.bwts.on;
    const pass = tReady > 60 && tReady < 150 && q2 > 800 && q2 < 1000 && dose2 > 0.95 && tBound > 0 && atBound.hs < 0.33 && atBound.hs > 0.1 && bound.al && bound.dead && trim.t > 0.5 && trim.hs > atBound.hs + 0.05 && trim.q > 300 && trim.v < 90 && qE > 40 && strip.hs < 0.06 && strip.v < 20
      && cPump >= 0 && cPump < 10 && cEdr > 10 && ok.q > 550 && ok.dose > 0.95 && lamp.uvi < 0.8 * ok.uvi && lamp.q < 0.85 * ok.q && lamp.lamp && sens.doseM > 0.95 && sens.dose < 0.8 && sens.ref < 0.75 * sens.uvi
      && fcv.q > 900 && fcv.dose < 0.8 && fcv.doseAl && tTrip > 600 && tTrip < 3600 && tR > 59 && warn && !!refused && notOn && tAfter < 45 && !again && on;
    return { pass: !!pass, obs: `READY after ${f0(tReady)} s; two pumps ${f0(q2)} m³/h at a dose of ${f2(dose2)}; air-bound after ${f0(tBound / 60)} min at ${f1(atBound.v)} m³ and ${f2(atBound.hs)} m over the bellmouth, alarm ${bound.al ? 'raised' : 'missing'}, flow ${bound.dead ? 'nil' : 'NOT nil'} while air-bound; aft peak filled: ${f2(trim.t)} m by the stern, ${f2(trim.hs)} m over the bellmouth, the pumps ${f0(trim.q)} m³/h again down to ${f1(trim.v)} m³; eductor ${f0(qE)} m³/h, stripped to ${f1(strip.v)} m³ (${f2(strip.hs)} m); discharged ${f1(cPump)} organisms/m³ through the reactor, ${f1(cEdr)} by the eductor; harbour uptake ${f0(ok.q)} m³/h at a dose of ${f2(ok.dose)}; failed lamp: intensity ${f0(lamp.uvi)} % (${f0(ok.uvi)} % in order), ${f0(lamp.q)} m³/h, alarm ${lamp.lamp ? 'raised' : 'missing'}; sensor high: shows ${f2(sens.doseM)}, true dose ${f2(sens.dose)}, reference ${f0(sens.ref)} % against ${f0(sens.uvi)} %; FCV stuck: ${f0(fcv.q)} m³/h at ${f2(fcv.dose)}, dose alarm ${fcv.doseAl ? 'raised' : 'missing'}; no flow: trip after ${f0(tTrip / 60)} min at ${f0(tR)} °C (warning ${warn ? 'raised' : 'missing'}), restart ${refused ? 'refused' : 'NOT refused'}, after the flush ${f0(tAfter)} °C and ${on ? 'started' : 'NOT started'}` };
  });

test('B-42', 'Table 4-3 item 1.1.1 (cargo pumping; provided in addition: the hydraulic power packs and ring main that drive the deepwell cargo pumps, the oil cooling, the trips and malfunctions of the system; cargo heating as a steam consumer with a leaking coil)', 'Cargo hydraulic power: packs against the pumps, oil cooling, a leak, a failed compensator; cargo heating and a leaking coil',
  'Alongside, loaded, the tanks kept under inert gas: ask for 2800 m³/h with one power pack, then with both; run twenty minutes without sea water on the oil cooler, then a quarter of an hour with it. With 1200 m³/h asked for, fail the compensator of No.2 pack. Let a pipe leak on deck until the packs stop. At sea in winter put all six heating coils in steam for half an hour, then let the coil of COT 2S leak and shut it.',
  'One pack: full displacement, about 70 bar, the pumps at half speed, about 1500 m³/h, pressure and rate alarms. Both packs: 2800 m³/h at 250 bar with each pack near its rating. Without cooling the oil climbs by more than 20 K and reaches its alarm within the twenty minutes; with the cooler it comes down. The failed compensator puts the ring main on the relief valve with the surplus of No.2 pack through it as heat. The leak lowers the tank level to its alarm at 30 % and the packs are stopped at 15 %. The heating takes about 1.1 MW and two tonnes of steam an hour, which the boiler carries; the leaking coil raises the oil in the condensate above 10 ppm, shutting it clears the condensate.',
  'On a product tanker the cargo pumps are driven from the engine room; their hydraulic power, its cooling and its protection are the engineer\'s, as is the steam for the cargo heating and the condensate it returns.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const hold = (sim) => sim.hooks.push((sm) => { sm.s.igg.pDeck = 8; sm.s.igg.pInd = 8; });
    const d = ic('inport'), D = d.s, c = D.chy; hold(d); d.set('env.cargoRate', 2800, null); d.motor('chp1', 'start'); d.run(120);
    const one = { p: c.p, q: D.cargo.rate, disp: c.disp, al: alarm(D, 'CH-P-LO') && alarm(D, 'CH-RATE') };
    d.motor('chp2', 'start'); d.run(120); const kw = ['chp1', 'chp2'].reduce((a, id) => a + (D.m[id].on ? (280 / 0.9) * D.m[id].lf : 0), 0);
    const two = { p: c.p, q: D.cargo.rate, disp: c.disp, kw, t0: c.tOil };
    d.run(1200); const hot = { t: c.tOil, al: alarm(D, 'CH-TOIL') }; d.valve('chCool', 1); d.run(900); const cooled = { t: c.tOil, al: alarm(D, 'CH-TOIL') };
    const p = ic('inport'), P = p.s, pc = P.chy; hold(p); p.valve('chCool', 1); p.set('env.cargoRate', 1200, null); p.motor('chp1', 'start'); p.motor('chp2', 'start'); p.run(300); const h0 = pc.tOil; p.fault('ch_pcv', 1); p.run(300);
    const pcv = { p: pc.p, relief: pc.relief, dT: pc.tOil - h0, al: alarm(P, 'CH-P-HI'), q: P.cargo.rate };
    const l = ic('inport'), L = l.s, lc = L.chy; hold(l); l.valve('chCool', 1); l.set('env.cargoRate', 2800, null); l.motor('chp1', 'start'); l.motor('chp2', 'start'); l.run(120); l.fault('ch_leak', 1);
    const tLv = wait(l, (x) => alarm(x, 'CH-LVL'), 3600, 10), lvAl = lc.lvl, tTr = wait(l, (x) => !!x.chy.trip, 3600, 10); const leak = { tLv, lvAl, tTr, trip: lc.trip, off: !L.m.chp1.on && !L.m.chp2.on, q: L.cargo.rate };
    const h = ic('sea'), H = h.s, hc = H.chy, st = H.stm; H.env.tSea = 4; H.env.tAir = 0; for (const t of CH.tanks) hc.tC[t.id] = 44; h.run(60); const d0 = st.demand, p0 = st.p;
    h.valve('stmCargo', 1); for (const t of CH.tanks) hc.coil[t.id] = 1; h.run(1800); const heat = { kw: hc.qHeat / 1000, kgh: hc.qStm, dem: st.demand - d0, p: st.p, p0 };
    h.fault('ch_coil2s', 1); h.run(600); const oil1 = { ppm: st.oilCont, al: alarm(H, 'BLR-OIL') }; hc.coil['2s'] = 0; h.run(900); const oil2 = { ppm: st.oilCont, al: alarm(H, 'BLR-OIL'), kw: hc.qHeat / 1000 };
    const pass = one.disp > 0.99 && one.p > 50 && one.p < 90 && one.q > 1300 && one.q < 1600 && one.al && Math.abs(two.q - 2800) < 20 && Math.abs(two.p - 250) < 1 && two.disp > 0.9 && two.kw > 500 && two.kw < 640
      && hot.t - two.t0 > 20 && hot.al && cooled.t < hot.t - 5 && !cooled.al && Math.abs(pcv.p - CH.pRelief) < 1 && pcv.relief > 50 && pcv.dT > 3 && pcv.al && Math.abs(pcv.q - 1200) < 20
      && leak.tLv > 0 && Math.abs(leak.lvAl - 0.3) < 0.02 && leak.tTr > 0 && /level/.test(leak.trip) && leak.off && leak.q < 1
      && heat.kw > 1000 && heat.kw < 1250 && heat.kgh > 1700 && heat.kgh < 2300 && heat.dem > 1500 && heat.p > heat.p0 - 1 && heat.p > 5.5 && oil1.ppm > 10 && oil1.al && oil2.ppm < 5 && !oil2.al && oil2.kw > 800;
    return { pass: !!pass, obs: `one pack: ${f0(one.p)} bar, ${f0(one.q)} m³/h, alarms ${one.al ? 'raised' : 'missing'}; two packs: ${f0(two.q)} m³/h at ${f0(two.p)} bar, ${f0(100 * two.disp)} % displacement, ${f0(two.kw)} kW; oil ${f1(two.t0)} → ${f1(hot.t)} °C in 20 min without cooling (alarm ${hot.al ? 'raised' : 'missing'}), ${f1(cooled.t)} °C after 15 min on the cooler; compensator failed: ${f0(pcv.p)} bar, ${f0(pcv.relief)} l/min over the relief valve, oil +${f1(pcv.dT)} K in 5 min, alarm ${pcv.al ? 'raised' : 'missing'}; leak: level alarm after ${f0(tLv / 60)} min at ${f0(100 * lvAl)} %, packs stopped ${f0((leak.tTr) / 60)} min later ("${leak.trip}"); heating: ${f0(heat.kw)} kW, ${f0(heat.kgh)} kg/h, demand +${f0(heat.dem)} kg/h, boiler ${f2(heat.p0)} → ${f2(heat.p)} bar; leaking coil ${f1(oil1.ppm)} ppm (alarm ${oil1.al ? 'raised' : 'missing'}), shut: ${f1(oil2.ppm)} ppm, ${f0(oil2.kw)} kW on the other tanks` };
  });

test('B-43', 'Table 4-3 item 1.1.1 (deck machinery; provided in addition: the windlass with its anchor and chain against the depth and the wind, the mooring winches in autotension and on their brakes, the hydraulic power pack with its flows, relief valve, oil cooling and trips)', 'Deck machinery: letting go, dragging, heaving with one and two pumps, a stalled windlass, the winches cycling the pumps',
  'Off the port in 40 m of water: let go four shackles; let the wind rise to force 7 and see the anchor drag; pay out to seven shackles. Heave up with one pump, then with both, through breaking out to the anchor home. Heave in force 7 with the relief valve set low. Moor with the winches in autotension in a moderate swell, then on the brakes in a gale.',
  'The chain runs out on the brake at 90 m/min without the pumps. In force 7 the four shackles are less than the scope the wind needs (142 m): the anchor drags; at seven shackles it holds. One pump gives three quarters of the chain speed with the pumps-cannot-keep-up alarm, both the full 9 m/min; breaking out adds 10 t to the pull; the anchor comes home. With the relief valve at 180 bar the windlass stalls against the wind with the flow over the relief valve and the oil warming. In autotension the pump cycles between a third and full load with the swell; on the brakes in a gale a line passes its alarm mark and renders.',
  'The windlass and the mooring winches are the heaviest users of the deck hydraulic power the engine room provides; their loads, the stall and the cycling are what the engineer sees on the pack and on the switchboard.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const letgo = (sim, sh) => { sim.set('deck.wl.target', sh * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', null); };
    const a = ic('standby'), A = a.s, w = A.deck.wl, d = A.deck; A.env.depth = 40; A.env.weather = 0.3; a.run(5); letgo(a, 4); a.run(30); const vLet = w.v; a.run(90);
    const held = { out: w.out, p: d.p, pull: w.pull }; A.env.weather = 0.8; a.run(60); const drag = { scope: w.scope, pull: w.pull, on: w.drag === 1 && alarm(A, 'WL-DRAG') };
    letgo(a, 7); a.run(120); const seven = { out: w.out, drag: w.drag };
    A.env.weather = 0; a.motor('dhp1', 'start'); a.set('deck.wl.ord', 'heave', null); a.run(60); const one = { v: w.v, low: alarm(A, 'DECK-HYD-PL'), disp: d.disp };
    a.motor('dhp2', 'start'); a.run(60); const two = { v: w.v, disp: d.disp, p: d.p };
    wait(a, (x) => x.deck.wl.breaking, 1500, 2); const brk = w.pull; wait(a, (x) => !x.deck.wl.bottom, 300, 2); const aw = w.pull; const tHome = wait(a, (x) => x.deck.wl.home, 900, 5);
    const r = ic('standby'), R = r.s, rw = R.deck.wl, rd = R.deck; R.env.depth = 40; R.env.weather = 0.8; r.run(5); letgo(r, 7); r.run(140);
    r.motor('dhp1', 'start'); r.motor('dhp2', 'start'); r.fault('dh_relief', 1); r.set('deck.wl.ord', 'heave', null); const tSt = wait(r, (x) => x.deck.wl.stall, 1500, 5); r.run(10); const st = { pull: rw.pull, pNeed: rw.pNeed, p: rd.p, relief: rd.relief, t0: rd.tOil, al: alarm(R, 'WL-STALL') }; r.run(300); st.dT = rd.tOil - st.t0;
    const q = ic('inport'), Q = q.s, mw = Q.deck.mw; q.set('deck.op', 'moor', null); q.motor('dhp1', 'start'); Q.env.weather = 0.4; q.run(60);
    let qmax = 0, qmin = 1e9, lfmax = 0, lfmin = 9; for (let i = 0; i < 120; i++) { q.run(0.5); qmax = Math.max(qmax, Q.deck.qDem); qmin = Math.min(qmin, Q.deck.qDem); lfmax = Math.max(lfmax, Q.m.dhp1.lf); lfmin = Math.min(lfmin, Q.m.dhp1.lf); }
    q.set('deck.mw.mode', 'brake', null); Q.env.weather = 1; q.run(30); let tmax = 0, rend = 0, tens = 0; for (let i = 0; i < 30; i++) { q.run(0.5); tmax = Math.max(tmax, mw.tMax); rend |= mw.render; tens |= alarm(Q, 'MW-TENS'); }
    const pass = Math.abs(vLet - 90) < 2 && Math.abs(held.out - 110) < 1 && held.p < 5 && held.pull < 6 && drag.scope > 130 && drag.pull > 25 && drag.on && seven.out > 190 && !seven.drag
      && Math.abs(one.v + 6.75) < 0.3 && one.low && one.disp > 0.99 && Math.abs(two.v + 9) < 0.3 && two.disp < 0.8 && brk > aw + 4 && aw > 8 && aw < 11 && tHome > 0
      && tSt > 0 && st.pNeed > 180 && Math.abs(st.p - 180) < 1 && st.relief > 100 && st.al && st.dT > 2 && qmax > 140 && qmin < 90 && lfmax > 0.8 && lfmin < 0.6 && tmax > 30 && rend === 1 && tens === 1;
    return { pass: !!pass, obs: `let go at ${f0(vLet)} m/min to ${f0(held.out)} m, ${f1(held.pull)} t at the hawse, no pressure; force 7: scope needed ${f0(drag.scope)} m, ${f1(drag.pull)} t, dragging ${drag.on ? 'with alarm' : 'NOT seen'}; seven shackles (${f0(seven.out)} m): ${seven.drag ? 'still dragging' : 'holding'}; heaving with one pump ${f1(-one.v)} m/min (alarm ${one.low ? 'raised' : 'missing'}), with two ${f1(-two.v)} m/min at ${f0(100 * two.disp)} % displacement; breaking out ${f1(brk)} t, aweigh ${f1(aw)} t, home after ${f0(tHome)} s more; relief valve at 180 bar in force 7: stalled with ${f1(st.pull)} t (${f0(st.pNeed)} bar needed), ${f0(st.relief)} l/min over the relief valve, oil +${f1(st.dT)} K in 5 min; autotension: ${f0(qmin)} to ${f0(qmax)} l/min, pump load ${f2(lfmin)} to ${f2(lfmax)}; brakes in a gale: up to ${f1(tmax)} t, ${rend ? 'rendering' : 'not rendering'}, tension alarm ${tens ? 'raised' : 'missing'}` };
  });

test('B-44', 'Table 4-3 item 1.1.1 (fire pump, water mist, bilge and oily water treatment, steering gear, sewage, incinerator, deck machinery; provided in addition: the fixed deck foam system of the tanker with its monitors on the fire main, foam pump, proportioner and concentrate, a fire at the manifold and the cargo emergency shut-down)', 'Deck foam: monitors with one and two fire pumps, the ratio and the endurance, a manifold fire put out, re-igniting and finished, lean foam, ESD',
  'Alongside: a monitor on the main fire pump, then two monitors, then the emergency fire pump as well; foam injected for twenty minutes. A spill fire of 60 m² at the manifold: the midships monitor with water, then with foam; the monitor shut while the spill is hot; foam again until it has cooled. The proportioner stuck at 1 %. Cargo ESD during a discharge.',
  'One monitor takes about 100 m³/h at about 8 bar; two on one pump are short of their flow with the deck main down near 6 bar; with the emergency fire pump both have their flow. Foam at 3 % to both monitors uses about three quarters of the tank in twenty minutes (the twenty minutes the rules ask for). The fire is detected in ten seconds; water alone does nothing; foam from the monitor, spread over 150 m², covers it at about 12 l/min per m² and puts it out in a minute and a half; with the foam taken off the blanket lasts ten minutes and the hot spill re-ignites; kept on until it has cooled the fire is finished. Lean foam puts nothing out and raises the ratio alarm. The ESD stops the cargo pumps.',
  'The deck foam system of a tanker is fed by the fire pumps the engine room runs, with the foam pump and the concentrate the engine room keeps; the sequence of ESD, water, foam and the endurance of the concentrate are what the engineer must know in a manifold fire.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const bar = (h, z) => Math.max((h - z) * 0.1006, 0);
    const a = ic('inport'), A = a.s, fm = A.fm; a.motor('firep', 'start'); a.run(30); a.valve('foamMonM', 1); a.run(30); const one = { q: fm.qMonM, p: bar(fm.hM, FM.zDeck) };
    a.valve('foamMonF', 1); a.run(30); const two = { q: fm.qMonM + fm.qMonF, p: bar(fm.hM, FM.zDeck) };
    a.valve('efpSuc', 1); a.valve('efpDis', 1); a.motor('efp', 'start'); wait(a, (x) => x.fm.prime >= 1, 300, 5); a.run(60); const both = { q: fm.qMonM + fm.qMonF, p: bar(fm.hM, FM.zDeck), qE: fm.qEfp };
    const lvl0 = A.foam.lvl; a.motor('foamp', 'start'); a.valve('foamProp', 1); a.run(60); const inj = { ratio: A.foam.ratio, q: A.foam.qSol, p: A.foam.pPump }; a.run(1140); const used = (lvl0 - A.foam.lvl) * FOAM.tank;
    const b = ic('inport'), B = b.s, x = B.foam; b.fault('fire_deck', 0.5); b.run(15); const det = { area: x.fire.area, det: x.fire.det, al: alarm(B, 'FIRE-DECK') };
    b.motor('firep', 'start'); b.run(20); b.valve('foamMonM', 1); b.run(60); const water = { cover: x.cover, out: x.fire.out };
    b.motor('foamp', 'start'); b.valve('foamProp', 1); b.run(20); const cov = x.cover; const tOut = wait(b, (f) => f.foam.fire.out === 1, 300, 1) + 20;
    b.valve('foamMonM', 0); b.run(60); const tRe = wait(b, (f) => f.foam.fire.re === 1, 900, 5) + 60; b.run(2);
    b.valve('foamMonM', 1); wait(b, (f) => f.foam.fire.out === 1, 300, 1); wait(b, (f) => f.foam.fire.hot === 0, 1200, 5); b.run(5); const fin = x.fire.area === 0 && !x.fire.det;
    const l = ic('inport'), L = l.s; l.fault('foam_prop', 1); l.fault('fire_deck', 0.5); l.motor('firep', 'start'); l.run(20); l.valve('foamMonM', 1); l.motor('foamp', 'start'); l.valve('foamProp', 1); l.run(300); const lean = { ratio: L.foam.ratio, out: L.foam.fire.out, al: alarm(L, 'FOAM-RAT') };
    const e = ic('inport'), E = e.s; e.set('env.cargoRate', 2400, null); e.motor('chp1', 'start'); e.motor('chp2', 'start'); e.hooks.push((sm) => { sm.s.igg.pDeck = 8; sm.s.igg.pInd = 8; }); e.run(120); const q0 = E.cargo.rate; e.set('foam.esd', 1, null); e.run(60); const esd = { q0, q: E.cargo.rate, al: alarm(E, 'CARGO-ESD') };
    const pass = one.q > 95 && one.q < 115 && one.p > 7 && two.q > 160 && two.q < 190 && two.p < 6.5 && both.q > 180 && both.p > 6 && both.qE > 30 && Math.abs(inj.ratio - 0.03) < 0.001 && inj.q > 180 && used > 1.6 && used < 2.1
      && det.area > 59 && det.det === 1 && det.al && water.cover === 0 && !water.out && cov > 10 && cov < 14 && tOut > 80 && tOut < 120 && tRe > 540 && tRe < 660 && fin && lean.ratio < 0.015 && !lean.out && lean.al && esd.q0 > 2000 && esd.q < 10 && esd.al;
    return { pass: !!pass, obs: `one monitor ${f0(one.q)} m³/h at ${f1(one.p)} bar; two on one pump ${f0(two.q)} m³/h at ${f1(two.p)} bar; with the emergency fire pump (${f0(both.qE)} m³/h) ${f0(both.q)} m³/h at ${f1(both.p)} bar; foam ${f1(100 * inj.ratio)} % into ${f0(inj.q)} m³/h at ${f1(inj.p)} bar, ${f2(used)} m³ of concentrate in 20 min; fire of ${f0(det.area)} m² detected (alarm ${det.al ? 'raised' : 'missing'}); water alone ${f1(water.cover)}, foam ${f1(cov)} l/min/m², out after ${f0(tOut)} s; monitor shut: re-ignited after ${f0(tRe / 60)} min; kept on until cold: ${fin ? 'finished' : 'NOT finished'}; proportioner at ${f1(100 * lean.ratio)} %: ${lean.out ? 'out (wrong)' : 'not out'}, alarm ${lean.al ? 'raised' : 'missing'}; ESD: ${f0(esd.q0)} → ${f0(esd.q)} m³/h` };
  });

test('B-45', 'Table 4-3 item 1.1.11 (power supply; provided in addition: the auxiliaries of the generator engines in detail)', 'Generator engine auxiliaries: lubricating oil, cooling water with preheating, charge air, oil mist',
  'At sea on one set: read its oil pressure, oil and water temperatures and the filter pressure drop and let it run an hour for the oil consumption. Clog the LO filter: note the differential pressure alarm, the pressure at the engine and the effect of the change-over. Let the water thermostat stick: alarm, automatic stop and the stand-by set. Fail the preheater of the stand-by set for three hours: the readiness alarm. Start a cold set: the regulating valve. Oil mist: automatic stop. Leak of cooling water: tank alarm and make-up.',
  'Readings inside the published normal bands (3.1-4.5 bar at the engine, 0.5-1 bar across the filter, 50-72 and 70-85 °C); consumption near 0.7 g/kWh; filter alarm at the published 1.5 bar with the oil pressure then close to its own alarm at 3.0 bar, the pressure back after the change-over; water temperature alarm at 90 °C and stop at 95 °C with the stand-by set restoring the board; stand-by set below 50 °C alarmed and not counted as ready; cold oil: the pump on its 5 bar regulating valve; oil mist stop; expansion tank alarm at 30 % and the tank refilled by the make-up valve.',
  'The generator engines are started and loaded by the power management: whether the stand-by set is warm, lubricated and filled is what makes that automatic start safe, and the readings of the running set are what the watch keeps.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const a = ic('sea'), A = a.s, g1 = A.el.gen[0], x1 = A.dga.g[0]; a.run(300); const r = { p: g1.pLo, tLo: x1.tLo, tHt: x1.ht.tHt, dp: x1.dp, kw: g1.p };
    const v0 = x1.sump, p0 = g1.p; a.run(3600); const cons = ((v0 - x1.sump) * DGA.sump * 900 * 1000) / ((p0 + g1.p) / 2 / DGE.etaGen);
    a.fault('dg_lofilt1', 1); const tDp = wait(a, (s) => alarm(s, 'DG1-LO-DP'), 1800, 5); const pDp = g1.pLo; const tPl = wait(a, (s) => alarm(s, 'DG1-LO-PL'), 1800, 5);
    a.set('dga.g.0.side', 1, null); a.run(30); const co = { dp: x1.dp, p: g1.pLo, trip: g1.trip };
    const b = ic('sea'), B = b.s; b.fault('dg_htstat1', 1); const hA = wait(b, (s) => alarm(s, 'DG1-HT-TH'), 1800, 5); const tAl = B.dga.g[0].ht.tHt; const hT = wait(b, (s) => !!s.el.gen[0].trip, 1800, 5); const trip = { why: B.el.gen[0].trip, t: B.dga.g[0].ht.tHt };
    const tBus = wait(b, (s) => s.el.bus.live && s.el.gen.some((g, i) => i > 0 && g.cb), 300, 2);
    const c = ic('sea'), C = c.s; c.fault('dg_preheat2', 1); c.run(3 * 3600); const ph = { t: C.dga.g[1].ht.tHt, al: alarm(C, 'DG2-HT-TL'), block: dgStandbyBlock(C, 1), on: C.m.dgph2.on };
    const d = ic('sea'), D = d.s, h = D.dga.g[2]; h.ht.tHt = 30; D.el.gen[2].tHt = 30; h.tLo = 30; D.el.gen[2].tLo = 30; d.gen(2, 'start'); d.run(40); const cold = { pp: h.pPump, p: D.el.gen[2].pLo, n: h.coldStarts, phase: D.el.gen[2].phase };
    const e = ic('sea'), E = e.s; e.fault('dg_mist1', 1); const tM = wait(e, (s) => !!s.el.gen[0].trip, 900, 5); const mist = { why: E.el.gen[0].trip, al: alarm(E, 'DG1-OMD') };
    const l = ic('sea'), L = l.s; l.fault('dg_htleak1', 1); const tLk = wait(l, (s) => alarm(s, 'DG1-EXP-LL'), 7200, 30); const lvl = L.dga.g[0].ht.exp; l.set('v.dgExpFill1', 1, null); l.run(600); const filled = L.dga.g[0].ht.exp;
    const pass = r.p >= 3.1 && r.p <= 4.5 && r.tLo >= 50 && r.tLo <= 72 && r.tHt >= 70 && r.tHt <= 85 && r.dp >= 0.4 && r.dp <= 1.0 && cons > 0.6 && cons < 0.8 && tDp > 0 && tPl > 0 && pDp > 2.9 && pDp < 3.4 && co.dp < 0.8 && co.p > 3.5 && !co.trip
      && hA > 0 && tAl > 89 && tAl < 92 && hT > 0 && /HT/.test(trip.why) && trip.t >= 94.5 && tBus >= 0 && ph.t < 50 && ph.al && /preheated/.test(ph.block) && ph.on === 1 && cold.phase === 'run' && cold.pp > DGA.pump.pReg - 0.01 && cold.p > 3.4 && cold.n === 1
      && tM > 0 && /mist/i.test(mist.why) && mist.al && tLk > 0 && lvl <= 0.31 && filled > lvl + 0.3;
    return { pass: !!pass, obs: `running set ${f0(r.kw)} kW: ${f2(r.p)} bar, oil ${f0(r.tLo)} °C, water ${f0(r.tHt)} °C, filter ${f2(r.dp)} bar; consumption ${f2(cons)} g/kWh; filter alarm after ${f0(tDp)} s at ${f2(pDp)} bar at the engine, oil pressure alarm ${f0(tPl)} s later, after the change-over ${f2(co.dp)} bar drop and ${f2(co.p)} bar; thermostat stuck: alarm at ${f1(tAl)} °C after ${f0(hA)} s, "${trip.why}" at ${f1(trip.t)} °C ${f0(hT)} s later, board back in ${f0(tBus)} s; preheater failed: ${f1(ph.t)} °C after three hours, ${ph.al ? 'alarm' : 'no alarm'}, "${ph.block}"; cold start: pump ${f2(cold.pp)} bar, engine ${f2(cold.p)} bar, ${cold.n} cold start; oil mist: "${mist.why}" after ${f0(tM)} s; leak: tank alarm after ${f0(tLk)} s at ${f0(lvl * 100)} %, ${f0(filled * 100)} % after ten minutes of make-up` };
  });

test('B-46', 'Table 4-3 item 1.1.11 (power supply; provided in addition: the published fuel, nozzle cooling, turbocharger and bearing channels of the generator engines)', 'Generator engines: fuel at the engine, nozzle cooling, turbocharger lubrication, main bearings',
  'At sea read the fuel pressure after the filter on MDO and on HFO, the nozzle cooling oil pressure and tip, the turbocharger oil pressure and the main bearings. Clog the fuel filter: the differential pressure alarm, the pressure alarm, the set short of fuel, the change-over. Choke the turbocharger oil orifice: pressure alarm, bearing alarm, the failure left alone. Let a main bearing run hot: its alarm against the oil mist. Foul the turbine and clean it dry on load.',
  'Fuel after the filter 5-8 bar on MDO and 5-16 bar on HFO, alarm at 4 bar, the injection pumps short below 3 bar so that the only set on the board drags the frequency down, the change-over restoring it; nozzle cooling 3-5 bar (alarm 2.0); turbocharger oil 1.3-2.2 bar (alarm 1.0) and the bearing alarm within minutes, the stop within a quarter of an hour; main bearings 75-85 °C with the alarm at 95 before the oil mist reaches its stop; the fouled turbine cleaned on load.',
  'These are the channels the engine maker publishes for the auxiliary engine of this size: the set points the watch keeps and the sequence of warnings before an automatic stop.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const a = ic('sea'), A = a.s, y = A.dgf.g[0]; a.run(600); const mdo = { p: y.pFo, pump: A.m.dgdop.on, nz: y.nz.p, tip: y.nz.tip, tc: y.tc.p, brgMax: Math.max(...y.brg), brgMin: Math.min(...y.brg), exh: y.tc.tIn };
    a.set('fo.dgSel', 1, null); a.run(600); const hfo = { p: y.pFo, pump: A.m.dgdop.on, visc: y.visc };
    a.fault('dg_ffilt1', 1); const tDp = wait(a, (s) => alarm(s, 'DG1-FO-DP'), 1800, 5); const tPl = wait(a, (s) => alarm(s, 'DG1-FO-PL'), 1800, 5); wait(a, (s) => s.dgf.g[0].lim < 0.55, 3000, 5); a.run(60); const shortOf = { p: y.pFo, lim: y.lim, kw: A.el.gen[0].p, f: A.el.bus.f };
    a.set('dgf.g.0.side', 1, null); a.run(150); const co = { p: y.pFo, lim: y.lim, trip: A.el.gen[0].trip, f: A.el.bus.f };
    const b = ic('sea'), B = b.s, z = B.dgf.g[0]; b.run(60); b.fault('dg_tcoil1', 1); const tA = wait(b, (s) => alarm(s, 'DG1-TC-PL'), 600, 5); const tB = wait(b, (s) => alarm(s, 'DG1-TC-TH'), 1800, 5); const tT = wait(b, (s) => !!s.el.gen[0].trip, 1800, 5); const tcf = { p: z.tc.p, why: B.el.gen[0].trip };
    const c = ic('sea'), C = c.s, w = C.dgf.g[0]; c.run(300); c.fault('dg_mist1', 0.6); const tBr = wait(c, (s) => alarm(s, 'DG1-BRG-TH'), 1800, 5); const mistAt = C.dga.g[0].mist; c.run(1800); const brg = { t: w.brg[DGF.brg.hot], mist: C.dga.g[0].mist, trip: C.el.gen[0].trip };
    const d = ic('sea'), D = d.s, u = D.dgf.g[0]; d.run(60); const normCa = () => D.el.gen[0].pCa / Math.max(D.el.gen[0].boost - 0.12, 0.01) ** 1.15; const f0i = { tIn: u.tc.tIn, pCa: normCa() }; d.fault('dg_tcfoul1', 1); d.run(900); const foul = { tIn: u.tc.tIn, pCa: normCa() };
    d.fault('el_extra_load', 0.5); d.run(120); d.set('mt.req', 'start:dgtcc1', null); wait(d, (s) => s.mt.hist.some((r) => r.id === 'dgtcc1' && r.res === 'done'), 900, 5); const cleaned = { done: D.mt.hist.some((r) => r.id === 'dgtcc1' && r.res === 'done'), left: D.f.dg_tcfoul1 || 0 };
    const pass = mdo.p >= 5 && mdo.p <= 8 && mdo.pump === 1 && mdo.nz >= 3 && mdo.nz <= 5 && mdo.tc >= 1.3 && mdo.tc <= 2.2 && mdo.brgMax < 86 && mdo.brgMin > 65 && mdo.exh < DGF.exh.al && hfo.p >= 5 && hfo.p <= 16 && hfo.pump === 0 && hfo.visc > 8
      && tDp > 0 && tPl > 0 && shortOf.lim < 0.6 && (shortOf.f < 59.5 || shortOf.kw < 450) && co.p > 5 && co.lim > 0.95 && !co.trip && Math.abs(co.f - 60) < 0.3 && tA > 0 && tA < 60 && tB > 60 && tB < 1200 && tT > 0 && /Turbocharger/.test(tcf.why)
      && tBr > 0 && tBr < 900 && mistAt < 0.7 && brg.mist < 0.7 && !brg.trip && brg.t > DGF.brg.al && foul.tIn > f0i.tIn + 30 && foul.pCa < 0.92 * f0i.pCa && cleaned.done && cleaned.left < 0.35;
    return { pass: !!pass, obs: `MDO: ${f2(mdo.p)} bar after the filter with the pump in AUTO; HFO: ${f2(hfo.p)} bar at ${f1(hfo.visc)} cSt, pump off; nozzle cooling ${f2(mdo.nz)} bar, tip ${f0(mdo.tip)} °C; turbocharger oil ${f2(mdo.tc)} bar; main bearings ${f0(mdo.brgMin)}-${f0(mdo.brgMax)} °C; exhaust before TC ${f0(mdo.exh)} °C. Filter clogging: differential alarm after ${f0(tDp)} s, pressure alarm ${f0(tPl)} s later, then ${f0(shortOf.kw)} kW at ${f2(shortOf.p)} bar (limit ${f0(shortOf.lim * 100)} %, ${f1(shortOf.f)} Hz), after the change-over ${f2(co.p)} bar at ${f1(co.f)} Hz. TC orifice choked: pressure alarm ${f0(tA)} s, bearing alarm ${f0(tB)} s later, "${tcf.why}" ${f0(tT)} s after that. Hot bearing: alarm after ${f0(tBr)} s at mist ${f2(mistAt)}, ${f0(brg.t)} °C and mist ${f2(brg.mist)} half an hour on, ${brg.trip ? 'stopped' : 'no stop'}. Turbine fouled: ${f0(f0i.tIn)} -> ${f0(foul.tIn)} °C before TC, charge air ${f0((1 - foul.pCa / f0i.pCa) * 100)} % down for the same boost; dry cleaning on load ${cleaned.done ? 'done' : 'not done'}, fouling left ${f2(cleaned.left)}` };
  });

test('B-47', 'Table 4-3 (main engine with turbocharger system; provided in addition: the operating panel of the electronically controlled engine with its adjustments, cylinder pressure measurement and auto-tuning)', 'Main engine operating panel: timing and index per cylinder, running modes, cylinder pressure measurement, auto-tuning',
  'At navigation full advance the timing of one cylinder by two degrees and retard it by two; raise its index by three per cent; close its exhaust valve two degrees earlier; change to the emission mode; set the limit down. Let the FIVA valve of a unit drift: the deviation alarm, the measurement with its proposal, the auto-tuning. Let a pressure sensor read high: what the measurement and the auto-tuning make of it; calibrate.',
  'Two degrees earlier raise the firing pressure of the cylinder by 3-7 bar and lower the consumption, two degrees later the opposite; three per cent more index give that cylinder more fuel; an earlier exhaust valve raises the compression pressure; the emission mode lowers all firing pressures by 2-5 bar at a slightly higher consumption; a lower limit is held. The drifting valve lowers its unit by more than 6 bar with a hotter exhaust and brings the alarm; the measurement shows it within a minute with the opposite proposal; the auto-tuning compensates it within forty minutes. The lying sensor shows 7-11 bar high at a normal compression pressure, above the limit the system holds; the auto-tuning retards that healthy cylinder; the calibration ends it.',
  'The operating panel is where the engineer of an electronically controlled engine adjusts the combustion; the measurement and the auto-tuning are the tools the maker describes, and knowing what they cannot tell apart is part of using them.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const mean = (s) => s.me.cyl.reduce((a, c) => a + c.pmax, 0) / s.me.cyl.length;
    const a = ic('sea'), A = a.s; a.run(120); const base = { p: A.me.cyl[0].pmax, sfoc: A.me.sfoc, pc: A.me.cyl[0].pcomp, mf: A.me.cyl[0].mf };
    a.set('mop.tim.0', 2, null); a.run(90); const early = { p: A.me.cyl[0].pmax, sfoc: A.me.sfoc }; a.set('mop.tim.0', -2, null); a.run(90); const late = { p: A.me.cyl[0].pmax, sfoc: A.me.sfoc }; a.set('mop.tim.0', 0, null);
    a.set('mop.idx.0', 3, null); a.run(60); const idx = { mf: A.me.cyl[0].mf }; a.set('mop.idx.0', 0, null); a.set('mop.ev.0', 2, null); a.run(60); const ev = { pc: A.me.cyl[0].pcomp }; a.set('mop.ev.0', 0, null); a.run(60);
    const m0 = mean(A); a.set('mop.mode', 'emission', null); a.run(90); const emi = { d: mean(A) - m0, sfoc: A.me.sfoc }; a.set('mop.mode', 'economy', null); a.set('mop.pmaxOff', -10, null); a.run(120); const lim = { max: Math.max(...A.me.cyl.map((c) => c.pmax)) }; a.set('mop.pmaxOff', 0, null);
    const b = ic('sea'), B = b.s; b.run(60); const p3 = B.me.cyl[2].pmax, t3 = B.me.cyl[2].texh; b.fault('fiva3', 0.8); const tAl = wait(b, (s) => alarm(s, 'ME-PMAX-DEV'), 600, 5); const drift = { d: B.me.cyl[2].pmax - p3, dt: B.me.cyl[2].texh - t3, dev: pmaxDeviation(B) };
    b.set('mop.pmi.req', 1, null); const tM = wait(b, (s) => s.mop.pmi.done === 1, 120, 1); const pmi = { dev: B.mop.pmi.dev[2], prop: B.mop.pmi.prop[2] };
    b.set('mop.auto', 1, null); const tT = wait(b, (s) => Math.abs(s.me.cyl[2].pmax - mean(s)) < 3, 2400, 10); const tuned = { tim: B.mop.tim[2], dev: Math.abs(B.me.cyl[2].pmax - mean(B)), tunes: B.mop.tunes };
    const c = ic('sea'), C = c.s; c.run(60); c.fault('pmi_sens', 1); c.set('mop.pmi.req', 1, null); wait(c, (s) => s.mop.pmi.done === 1, 120, 1); const sens = { dev: C.mop.pmi.dev[1], dpc: Math.abs(C.mop.pmi.pcomp[1] - C.mop.pmi.meanC) };
    const true2 = C.me.cyl[1].pmax; c.set('mop.auto', 1, null); c.run(1300); const fooled = { tim: C.mop.tim[1], drop: true2 - C.me.cyl[1].pmax };
    c.set('mop.auto', 0, null); c.set('mt.req', 'start:pmical', null); wait(c, (s) => s.mt.hist.some((r) => r.id === 'pmical' && r.res === 'done'), 600, 5); c.set('mop.tim.1', 0, null); c.run(90); c.set('mop.pmi.req', 1, null); wait(c, (s) => s.mop.pmi.at > s.t - 5 && s.mop.pmi.done, 120, 1); const cal = { dev: C.mop.pmi.dev[1], fault: C.f.pmi_sens || 0 };
    const pass = early.p > base.p + 3 && early.p < base.p + 7 && early.sfoc < base.sfoc && late.p < base.p - 3 && late.sfoc > base.sfoc && idx.mf > base.mf * 1.02 && ev.pc > base.pc * 1.03 && emi.d < -2 && emi.d > -5 && emi.sfoc > base.sfoc && lim.max <= ME.pMaxLim - 10 + 1.5
      && tAl > 0 && drift.d < -6 && drift.dt > 8 && drift.dev > MOP.devAl && tM > 0 && tM <= 61 && pmi.dev < -5 && pmi.prop > 1 && tT > 0 && tuned.tim >= 1 && tuned.dev < 3 && sens.dev > 7 && sens.dev < 11 && sens.dpc < 2 && fooled.tim <= -1 && fooled.drop > 1 && !cal.fault && Math.abs(cal.dev) < 3;
    return { pass: !!pass, obs: `cylinder 1 at ${f1(base.p)} bar: +2° -> ${f1(early.p)} bar (sfoc ${f1(base.sfoc)} -> ${f1(early.sfoc)}), −2° -> ${f1(late.p)} bar (sfoc ${f1(late.sfoc)}); index +3 % -> fuel ${f1((idx.mf / base.mf - 1) * 100)} %; exhaust valve +2° -> pcomp ${f1(base.pc)} -> ${f1(ev.pc)} bar; emission mode ${f1(emi.d)} bar on the mean at sfoc ${f1(emi.sfoc)}; limit −10: highest ${f1(lim.max)} bar. FIVA valve drifting: cylinder 3 ${f1(drift.d)} bar, exhaust +${f0(drift.dt)} °C, deviation ${f1(drift.dev)} bar, alarm after ${f0(tAl)} s; measurement in ${f0(tM)} s: deviation ${f1(pmi.dev)}, proposal ${pmi.prop > 0 ? '+' : ''}${f1(pmi.prop)}°; auto-tuning: within 3 bar after ${f0(tT)} s with +${f1(tuned.tim)}° (${tuned.tunes} adjustments). Sensor reading high: measurement +${f1(sens.dev)} bar at a compression ${f1(sens.dpc)} bar off the mean; the auto-tuning retarded cylinder 2 to ${f1(fooled.tim)}° and lost ${f1(fooled.drop)} bar of a healthy cylinder; after the calibration ${f1(cal.dev)} bar` };
  });

test('B-48', 'Table 4-3 (main engine control system; provided in addition: the published redundancy of the ME-C engine control system)', 'Engine control system: single failures without a stop, the double failure that stops the engine',
  'At sea fail, one at a time and each replaced running by its job before the next: engine control unit A, cylinder control unit 3 (the order reduced meanwhile), auxiliary control unit 1, interface unit 1, network A, operating panel A and the AC input of power supply A. Then fail both engine control units.',
  'The engine never stops through any single failure, and the speed never leaves its order by more than 1 r/min except where the published design allows a partial effect: the stand-by unit takes over at once; the cylinder is cut out and comes back by itself after the replacement (the order reduced on purpose meanwhile); the blower and start-up pump of the failed auxiliary unit are not started and its engine-driven pump stands on zero stroke, so the hydraulic pressure limits the load a little at this order (within 10 r/min) while the others serve; the bridge control stays with one interface unit; the panel and the network have their twins; the supply runs on its batteries while the other feeds the controllers. With both engine control units gone the engine stops and cannot be started.',
  'The engine maker publishes for this control system the design requirement that no single failure may stop the engine and that every controller is replaceable with the engine running; a simulator of the engine must reproduce that, with the consequences the watch sees.',
  () => {
    const sim = ic('sea'), s = sim.s; s.mt.rate = 30; sim.run(120); const rpm0 = s.me.rpm; let devMax = 0, devAcu = 0, stopped = 0, acuMode = 0;
    const watch = (sec) => { for (let t = 0; t < sec; t += 5) { sim.run(5); const d = Math.abs(s.me.rpm - rpm0); if (acuMode) devAcu = Math.max(devAcu, d); else devMax = Math.max(devMax, d); if (Math.abs(s.me.rpm) < 60) stopped = 1; } };
    const job = (id, quiet) => { sim.set('mt.req', 'start:' + id, null); for (let t = 0; t < 1500 && !s.mt.hist.some((r) => r.id === id && r.res === 'done'); t += 5) { if (quiet) sim.run(5); else watch(5); } return s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
    sim.fault('ecs_ecu1', 1); watch(120); const ecu = { act: s.ecs.act, ok: s.ecs.ecu[1].ok }; const j1 = job('ecsecu1');
    sim.fault('ecs_ccu3', 1); sim.run(10); const cut = s.me.cyl[2].cut; sim.set('mec.fine', -15, null); sim.run(600); const idxRed = s.me.idx;
    const j2 = job('ecsccu3', true); sim.run(30); const back = s.me.cyl[2].cut === 0 ? 1 : 0; sim.set('mec.fine', 0, null); sim.run(600);   // the order is reduced meanwhile: not a deviation of the speed from its order
    acuMode = 1; sim.fault('ecs_acu1', 1); watch(120); const acu = { alarm: alarm(s, 'ME-ECS-ACU'), blw1: s.m.blw1.cmd, hps: s.hps.p, lim: s.hps.limOn }; const j3 = job('ecsacu1'); watch(300); acuMode = 0;
    sim.fault('ecs_eicu1', 1); watch(60); const eicu = { bridge: s.ecs.bridgeOk }; const j4 = job('ecseicu1');
    sim.fault('ecs_net1', 1); watch(60); const net = { mop: s.ecs.mopOk }; const j5 = job('ecsnet1');
    sim.fault('ecs_mop1', 1); watch(60); const mop = { before: s.ecs.mopOk }; sim.set('ecs.mopSel', 1, null); watch(5); mop.after = s.ecs.mopOk; const j6 = job('ecsmop1');
    sim.fault('ecs_ps1ac', 1); watch(600); const ps = { onBatt: s.ecs.ps[0].onBatt, soc: s.ecs.ps[0].soc, alive: s.ecs.alive }; const j7 = job('ecsfuse1'); watch(60); ps.ac = s.ecs.ps[0].ac;
    const alarmsNone = s.al.n;
    sim.fault('ecs_ecu1', 1); sim.fault('ecs_ecu2', 1); sim.run(400); const end = { rpm: s.me.rpm, sd: s.mec.sd, blocked: s.mec.blocked.some((b) => /control system/.test(b)) };
    const jobs = j1 && j2 && j3 && j4 && j5 && j6 && j7;
    const pass = devMax < 1 && devAcu < 10 && !stopped && ecu.act === 1 && ecu.ok === 1 && cut === 1 && idxRed < 80 && back === 1 && acu.alarm && !acu.blw1 && eicu.bridge === 1 && net.mop === 1 && mop.before === 0 && mop.after === 1 && ps.onBatt === 1 && ps.soc > 0.5 && ps.alive === 1 && ps.ac === 1 && jobs && alarmsNone === 0 && Math.abs(end.rpm) < 30 && end.sd === 1 && end.blocked;   // the propeller keeps the stopped engine turning slowly at this speed
    return { pass: !!pass, obs: `speed within ${f1(devMax)} r/min of its order through six of the single failures${stopped ? ' - BUT THE ENGINE STOPPED' : ''}: unit ${['A', 'B'][ecu.act]} took over; cylinder 3 ${cut ? 'cut out' : 'NOT cut out'}, index ${f0(idxRed)} % at the reduced order, ${back ? 'back' : 'NOT back'} after the replacement; auxiliary unit 1 ${acu.alarm ? 'alarmed' : 'NO alarm'}, its engine-driven pump out: hydraulic pressure ${f0(acu.hps)} bar, limit ${acu.lim ? 'on' : 'off'}, speed within ${f1(devAcu)} r/min; bridge control ${eicu.bridge ? 'kept' : 'LOST'} with one interface unit; panel ${net.mop ? 'kept' : 'LOST'} with one network; panel A failed: ${mop.before ? 'panel still there' : 'no panel'} until B taken (${mop.after ? 'panel again' : 'still none'}); supply A ${ps.onBatt ? 'on battery' : 'NOT on battery'} at ${f0(ps.soc * 100)} % after 10 min, back on AC ${ps.ac ? 'yes' : 'no'}; all jobs ${jobs ? 'done' : 'NOT done'}, ${alarmsNone} alarm(s) left; both units gone: ${f0(end.rpm)} r/min, shut-down ${end.sd ? 'active' : 'NOT active'}, start ${end.blocked ? 'blocked by the system' : 'NOT blocked'}` };
  });

test('B-49', 'Table 4-3 (provided in addition: the hull protection - impressed current cathodic protection, shaft earthing, marine growth prevention)', 'Hull protection: the cathodic protection holding its potential, a failed reference electrode, fresh water, over-protection, the propeller through the earthing device, the growth prevention',
  'At sea read the potentials and currents of both zones after an hour. Fail the primary reference electrode of the aft zone, wait half an hour, make the auxiliary electrode controlling and wait again. Put the ship in water of 1 ppt for half an hour. Let the forward controller stick at full output for an hour. Wear the earthing brushes. Read the dosing of the marine growth prevention and lose the copper anode of the chest in use.',
  'Both zones at the set point within 20 mV, the coated-hull current density in the published band of 15-45 mA/m2; the lost electrode regulates the zone to zero and the hull drifts to the under-protection alarm, the auxiliary electrode brings it back; in fresh water the rectifier reaches its voltage limit and the hull falls short of its potential; the stuck controller drives the zone beyond -1.10 V with the over-protection alarm; worn brushes leave the propeller at its corrosion potential; the dose about 2 ppb, gone with the anode and alarmed within two minutes.',
  'A classification guidance publishes the protection criteria, the design current densities, the arrangement of anodes and electrodes, the behaviour of the controller on a lost electrode and the daily readings; a simulator of the hull protection must reproduce these so that the engineer learns what the readings mean.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; }, f3 = (x) => x.toFixed(3);
    const sim = ic('sea'), s = sim.s, h = s.hp; sim.run(3600); const dens = (h.total / h.area) * 1000;
    const a = { e: h.z.map((z) => z.e), dens, ok: h.z.every((z) => Math.abs(z.e - HP.eSet) < 0.02) && dens > 15 && dens < 45 };
    sim.fault('iccp_ref2', 1); const tU = wait(sim, (q) => alarm(q, 'HP-AFT-UNDER'), 3600, 10); const b = { i: h.z[1].i, e: h.z[1].e, tU };
    sim.set('hp.z.1.ctl', 1, null); const tR = wait(sim, (q) => Math.abs(q.hp.z[1].e - HP.eSet) < 0.02, 3600, 10); const c = { tR, e: h.z[1].e };
    sim.fault('iccp_ref2', 0); sim.set('env.salinity', 1, null); sim.run(1800); const d = { lim: h.z.some((z) => z.lim), v: Math.max(...h.z.map((z) => z.v)), short: h.z.some((z) => z.e > HP.eSet + 0.03), al: alarm(s, 'HP-AFT-LIM') || alarm(s, 'HP-FWD-LIM') };
    sim.set('env.salinity', 35, null); sim.run(1800); sim.fault('iccp_ctrl1', 1); sim.run(3600); const e = { e: h.z[0].e, al: alarm(s, 'HP-FWD-OVER') };
    sim.fault('iccp_ctrl1', 0); sim.set('hp.z.0.auto', 0, null); sim.set('hp.z.0.iSet', 70, null); sim.fault('sh_earth', 1); sim.run(1800); const f = { mV: s.sft.mV, eProp: h.eProp, al: alarm(s, 'HP-PROP') };
    const m = h.mgps.chest[1], g = { ppb: m.ppb, use: m.inUse }; sim.fault('mgps_anode2', 1); const tM = wait(sim, (q) => alarm(q, 'MGPS-LOW'), 600, 5); g.tM = tM; g.after = m.ppb;
    const pass = a.ok && b.i < 5 && b.e > HP.eUnder && b.tU > 0 && c.tR > 0 && d.lim && d.v > HP.vMax - 1 && d.short && d.al && e.e < HP.eOver && e.al && f.mV > 80 && f.eProp > -0.7 && f.al && g.use && Math.abs(g.ppb - 2) < 0.2 && tM > 0 && tM < 150 && g.after < 0.1;
    return { pass: !!pass, obs: `at sea after an hour: ${f3(a.e[0])} / ${f3(a.e[1])} V, ${f1(a.dens)} mA/m2 on the coated hull; electrode lost: aft zone ${f0(b.i)} A, ${f3(b.e)} V, under-protection alarm after ${f0(b.tU)} s; auxiliary electrode: back at ${f3(c.e)} V after ${f0(c.tR)} s; 1 ppt: ${d.lim ? 'at the voltage limit' : 'NOT at the limit'} (${f1(d.v)} V), ${d.short ? 'short of the potential' : 'potential held'}, alarm ${d.al ? 'yes' : 'NO'}; controller stuck: ${f3(e.e)} V, over-protection alarm ${e.al ? 'yes' : 'NO'}; brushes worn: ${f0(f.mV)} mV, propeller ${f3(f.eProp)} V, alarm ${f.al ? 'yes' : 'NO'}; MGPS ${f2(g.ppb)} ppb, anode lost: alarm after ${f0(g.tM)} s at ${f2(g.after)} ppb` };
  });

test('B-50', 'Table 4-3 (provided in addition: the fixed hydrocarbon gas detection of the ballast tanks and voids beside the cargo tanks)', 'Gas detection: the sampling cycle, a leak alarmed at the set point, a clogged line, the modes and the flushing, the cabinet shutdown and the portable instrument',
  'At sea watch two cycles. Leak cargo vapour into No.2 WBT (P) and wait for the alarm. Try to set the alarm above 30 % LEL. Clog a line. Press No.2 WBT (S) up in LOADED mode for an hour, then BALLAST mode, back to LOADED and flush. Leak a sample inside the cabinet; after the shutdown take a portable reading of a tank and wait half an hour.',
  'A cycle of ten minutes within the published 30; the alarm within one cycle of the space passing 30 % LEL, at a reading of 30 or more; the set point refused above 30; the clogged line alarmed as low flow when its turn comes; the pressed-up tank clogs its line in LOADED mode, its point is closed in BALLAST mode and the flush clears it; the cabinet shuts the unit down at 30 % inside and the restart is refused until the leak is sealed; the portable reading gives the true concentration after three minutes; half an hour out of service brings the alarm to monitor with portable instruments.',
  'The FSS Code publishes the sampling interval, the alarm set point, the clogging precautions, the cabinet shutdown and the fall-back to portable instruments; a simulator of a tanker must reproduce these so that the engineer works the system as the rule means it.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sim = ic('sea'), s = sim.s, g = s.gd; sim.run(1500); const a = { cycles: g.cycles, cycleT: g.cycleT };
    sim.fault('gd_leak_w2p', 1); const tA = wait(sim, (q) => alarm(q, 'GD-LEL'), 3600, 5); const b = { tA, rd: g.rd.w2p.lel, lel: g.lel.w2p };
    gasDetAction(s, 'set', 45); const c = { set: g.set }; sim.fault('gd_leak_w2p', 0); gasDetAction(s, 'deckvent', 'w2p');
    sim.fault('gd_clog_w1p', 1); const tF = wait(sim, (q) => alarm(q, 'GD-FLOW'), 900, 5); const d = { tF, st: g.rd.w1p.st }; sim.fault('gd_clog_w1p', 0); g.clog.w1p = 0; sim.run(700);
    sim.set('bal.t.w2s', TANK.w2s.cap, null); sim.run(3600); const e = { clog: g.clog.w2s, st: g.rd.w2s.st };
    gasDetAction(s, 'mode', 'ballast'); sim.run(700); e.closed = g.rd.w2s.st; sim.set('bal.t.w2s', 100, null); gasDetAction(s, 'mode', 'loaded'); gasDetAction(s, 'flush', null); sim.run(GD.flushT * GD.points.length + 700); e.after = g.rd.w2s.st; e.clogAfter = g.clog.w2s;
    sim.fault('gd_cab', 1); const tS = wait(sim, (q) => q.gd.shutdown === 1, 1800, 5); const f = { tS, cab: g.lel.cab, refused: /vapour/.test(gasDetAction(s, 'on', null)) };
    sim.fault('gd_leak_w1p', 0.5); sim.run(600); gasDetAction(s, 'portable', 'w1p'); sim.run(GD.portableT + 5); f.port = g.portable.res ? g.portable.res.lel : -1; f.true = g.lel.w1p;
    const tO = wait(sim, (q) => alarm(q, 'GD-OFF'), 2400, 10); f.tO = tO;
    const pass = a.cycles >= 2 && a.cycleT < 1800 && tA > 0 && b.rd >= 30 && b.lel < 60 && c.set === 30 && tF > 0 && d.st === 'lowflow' && e.clog > 0.5 && e.st === 'lowflow' && e.closed === 'closed' && e.after === 'ok' && e.clogAfter === 0 && tS > 0 && f.cab >= 25 && f.refused && Math.abs(f.port - f.true) < 1.5 && tO > 0;
    return { pass: !!pass, obs: `${a.cycles} cycles of ${f0(a.cycleT)} s in 25 min; leak: alarm after ${f0(tA)} s at a reading of ${f1(b.rd)} % (space ${f1(b.lel)} %); set point asked 45, held at ${c.set}; clogged line: low-flow alarm after ${f0(tF)} s (${d.st}); pressed-up tank in LOADED: clog ${f2(e.clog)}, ${e.st}; BALLAST mode: ${e.closed}; flushed: ${e.after}, clog ${f2(e.clogAfter)}; cabinet: shut down after ${f0(tS)} s at ${f1(f.cab)} %, restart ${f.refused ? 'refused' : 'NOT refused'}; portable ${f1(f.port)} % against ${f1(f.true)} %; out-of-service alarm after ${f0(f.tO)} s` };
  });

test('B-51', 'Table 4-4 (provided in addition: dry-docking - the ship in dock, the docking work under its permits, flooding and undocking)', 'Dry dock: the hull dry on the blocks, the docking list, the dock master\u2019s refusals, the flooding and the undocking',
  'From the initial condition in dry dock: read the sea water main on the dock\u2019s supply and the main engine\u2019s block. Ask for the flooding with the blanks on, with the sea valves open for their overhaul (the blanks cannot come off meanwhile) and with a sea valve open; do the docking work; take the blanks off, shut the valves, flood. Try to leave with shore power on; put a generator on the board, the own sea water on the low chest, the dock water off, the hull protection on; leave.',
  'The dock\u2019s supply carries 60 m3/h at 2 bar with nothing from the blanked chests; the engine is blocked in the dock; every flooding request is refused for its reason; the hull work resets coating, fouling, strainers, electrode and anodes; the low chest is under water within the first half of the hour\u2019s flooding and the ship afloat with the gate open at the end; leaving is refused until shore power and the dock water are off and the own sea water runs; afloat the hull protection polarises both zones; out of the dock the ship is in port and the engine no longer blocked.',
  'Docking and undocking are the engineer\u2019s own planning and sequencing task, with the permits that keep the dock\u2019s water out of the engine room; the simulator reproduces the usual practice so that the order of the work can be trained.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sim = ic('dock'), s = sim.s; s.mt.rate = 30; sim.run(60);
    const a = { flow: s.sw.flow, p: s.sw.p, blocked: s.mec.blocked.includes('Ship in dry dock'), dry: s.hp.dry, shore: s.el.shore.cb };
    const r1 = dockAction(s, 'flood', null);
    sim.set('mt.req', 'start:dockvalves', null); sim.run(5); const r2 = dockAction(s, 'blank', 'low'), r3 = dockAction(s, 'flood', null); while (s.mt.jobs.length) sim.run(5);
    const job = (id) => { sim.set('mt.req', 'start:' + id, null); return wait(sim, (q) => q.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
    const jobs = ['dockcoat', 'dockprop', 'dockchest', 'iccpref1', 'mgpsanode1', 'mgpsanode2'].map(job);
    const work = { fc: s.hp.fc, foul: s.f.hull_foul || 0, str: s.f.sw_str_low || 0, ref: s.f.iccp_ref1 || 0, cu: Math.min(...s.hp.mgps.chest.map((c) => c.cu)) };
    dockAction(s, 'blank', 'high'); dockAction(s, 'blank', 'low'); sim.valve('swHigh', 1); const r4 = dockAction(s, 'flood', null); sim.valve('swHigh', 0); sim.run(1); const r5 = dockAction(s, 'flood', null);
    const tLow = wait(sim, (q) => dockWater(q) > 1.7, 3600, 10); const tA = wait(sim, (q) => q.dock.level >= DOCK.afloat, 3600, 10); sim.run(120); const fl = { tLow, tA, gate: s.dock.gate, dry: s.hp.dry };
    const r6 = dockAction(s, 'leave', null);
    sim.gen(0, 'start'); wait(sim, (q) => q.el.gen[0].phase === 'run' && q.el.gen[0].v > 0.95, 90, 1); sim.set('el.shore.cb', 0, null); sim.run(1); sim.gen(0, 'close'); sim.run(30);
    sim.valve('swLow', 1); sim.motor('swp1', 'start'); sim.run(60); dockAction(s, 'cw', null); sim.run(30); const sw = { flow: s.sw.flow, p: s.sw.p, gen: s.el.gen[0].cb, shore: s.el.shore.cb };
    sim.set('hp.on', 1, null); sim.set('hp.mgps.on', 1, null); sim.run(1500); const hp = { e: s.hp.z.map((z) => z.e) };
    const r7 = dockAction(s, 'leave', null); sim.run(5); const out = { inDock: s.dock.in, inPort: s.env.inPort, blocked: s.mec.blocked.includes('Ship in dry dock') };
    const pass = Math.abs(a.flow - DOCK.cwFlow) < 3 && a.p > 1.5 && a.blocked && a.dry === 1 && a.shore === 1 && /blanks/.test(r1) && /overhaul/.test(r2) && r3 !== '' && jobs.every((t) => t > 0) && work.fc <= 0.025 && !work.foul && !work.str && !work.ref && work.cu > 39000 && /sea valves/.test(r4) && r5 === '' && tLow > 0 && tLow < 1800 && tA > 0 && fl.gate === 1 && fl.dry === 0 && /shore|dock cooling/.test(r6) && sw.flow > 300 && sw.gen === 1 && sw.shore === 0 && hp.e.every((e) => e < -0.75) && r7 === '' && out.inDock === 0 && out.inPort === 1 && !out.blocked;
    return { pass: !!pass, obs: `in dock: ${f0(a.flow)} m3/h at ${f2(a.p)} bar from the dock\u2019s supply, engine ${a.blocked ? 'blocked' : 'NOT blocked'}, hull ${a.dry ? 'dry' : 'wet'}, shore ${a.shore ? 'on' : 'off'}; flooding refused: "${r1}", blanks with the valves open: "${r2}", flooding then: ${r3 ? 'refused' : 'ACCEPTED'}, with a sea valve open: "${r4}", then ${r5 === '' ? 'accepted' : 'refused: ' + r5}; work: coating ${f1(work.fc * 100)} %, fouling ${work.foul}, strainer ${work.str}, electrode fault ${work.ref}, anode ${f0(work.cu)} g; low chest under water after ${f0(tLow)} s, afloat after ${f0(tLow + tA)} s with the gate ${fl.gate ? 'open' : 'shut'}; leaving refused: "${r6}"; own sea water ${f0(sw.flow)} m3/h at ${f2(sw.p)} bar, generator ${sw.gen ? 'on' : 'off'}, shore ${sw.shore ? 'on' : 'off'}; hull protection afloat ${hp.e.map((e) => e.toFixed(3)).join(' / ')} V; out of the dock: ${r7 === '' ? 'yes' : r7}, in port ${out.inPort}, engine ${out.blocked ? 'still blocked' : 'free'}` };
  });

test('B-52', 'Table 4-4 (provided in addition: the gas-fuelled main engine - fuel gas supply, the double-walled pipes, the gas safety system)', 'Gas fuel: the change-over to dual fuel without power loss, a leak into the double wall alarmed at 30 % and shut down at 60 % LEL with the engine continuing on fuel oil, the purge and the restart, the cylinder cut out by its safety unit',
  'At sea on fuel oil: select dual fuel, warm the vaporiser heating, start the gas sequence and wait for the gas share; read oil and gas flows, consumption, CO2 and the SO2/CO2 ratio, the speed. Leak the inner pipe at 0.6 and read the hydrocarbons; raise it to 1.0 and wait for the shutdown; purge, repair, reset and restart. Leak the gas valve of cylinder 3 and wait for the cut-out.',
  'The sequence purges of air, leak-tests and pressurises; within 5 minutes the injection runs and the gas share reaches 95 % with the oil at the 5 % pilot; the speed holds within 1 r/min; the gas consumption lies at 130-150 g/kWh and the CO2 falls by about a quarter. The leak alarms between 30 and 60 % LEL and shuts the gas down at 60 % with no loss of speed; after the purge the plant is gas-safe and restarts once reset. The leaking gas valve cuts out its cylinder within 20 s and the rest stays on gas.',
  'The gas-fuelled engine is the modern tanker\u2019s main engine; the published safety concept (ventilated double walls, hydrocarbon levels, every failure to fuel oil without power loss, purging) is what the engineer trains for, with the simulator\u2019s own supply system around it.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sim = ic('sea'), s = sim.s, g = s.gf; s.mt.rate = 30; sim.run(60); const al = (k) => !!(s.al.st[k] && s.al.st[k].a);
    const mf0 = s.me.mFuel * 3600, rpm0 = Math.abs(s.me.rpm), co20 = s.egc.co2, ratio0 = s.egc.ratio;
    gasFuelAction(s, 'mode', 'df'); gasFuelAction(s, 'gly', null); wait(sim, (q) => q.gf.gly.t > 40, 900, 5); const r1 = gasFuelAction(s, 'start', null);
    const tRun = wait(sim, (q) => q.gf.share > 0.9, 600, 2); sim.run(120); const on = { share: g.share, mf: s.me.mFuel * 3600, mg: g.mGas, sgc: g.sgc, rpm: Math.abs(s.me.rpm), co2: s.egc.co2, ratio: s.egc.ratio, t: g.vap.t, p: g.pGas };
    sim.fault('gf_leak_inner', 0.6); sim.run(90); const lel1 = g.hc.lel, al1 = al('GF-HC-HI'), sd1 = al('GF-HC-SD');
    sim.fault('gf_leak_inner', 1.0); const tSd = wait(sim, (q) => !!q.gf.trip, 120, 1); const trip = g.trip, rpmSd = Math.abs(s.me.rpm); const tOff = wait(sim, (q) => q.gf.st === 'off', 300, 1);
    sim.fault('gf_leak_inner', 0); wait(sim, (q) => q.gf.hc.lel < 5, 300, 5); const rR = gasFuelAction(s, 'reset', null), r2 = gasFuelAction(s, 'start', null); const tRun2 = wait(sim, (q) => q.gf.share > 0.9, 900, 5);
    const tx0 = s.me.cyl[2].texh; sim.fault('gf_giv_leak3', 1); let tMax = 0; const tCut = wait(sim, (q) => { tMax = Math.max(tMax, q.me.cyl[2].texh - tx0); return q.gf.cyl[2].cut === 1; }, 60, 1); const rest = g.gi[0];
    const pass = r1 === '' && tRun > 0 && tRun < 300 && Math.abs(on.share - 0.95) < 0.01 && on.mf > 0.04 * mf0 && on.mf < 0.065 * mf0 && Math.abs(on.rpm - rpm0) < 1 && on.sgc > 130 && on.sgc < 150 && on.co2 < 0.8 * co20 && on.co2 > 0.7 * co20 && on.ratio < 0.12 * ratio0 &&
      lel1 > 30 && lel1 < 60 && al1 && !sd1 && tSd > 0 && /hydrocarbons/.test(trip) && Math.abs(rpmSd - rpm0) < 1 && tOff > 0 && rR === '' && r2 === '' && tRun2 > 0 && tCut > 0 && tCut <= 22 && tMax > 15 && rest > 0.9;
    return { pass: !!pass, obs: `gas share ${f2(on.share)} after ${tRun} s: oil ${f0(mf0)} -> ${f0(on.mf)} kg/h, gas ${f0(on.mg)} kg/h (${f0(on.sgc)} g/kWh) at ${f0(on.p)} bar, ${f0(on.t)} C; rpm ${f1(rpm0)} -> ${f1(on.rpm)}; CO2 ${f2(co20)} -> ${f2(on.co2)} %, SO2/CO2 ${f1(ratio0)} -> ${f2(on.ratio)}; leak 0.6: ${f1(lel1)} % LEL ${al1 ? 'alarmed' : 'NOT alarmed'}${sd1 ? ', SHUT DOWN' : ''}; leak 1.0: shutdown after ${tSd} s (${trip}), rpm ${f1(rpmSd)}, gas-safe after ${tOff} s; reset ${rR === '' ? 'accepted' : 'refused: ' + rR}, restart ${tRun2 > 0 ? 'on gas after ' + tRun2 + ' s' : 'FAILED'}; gas valve of cylinder 3 leaking: +${f0(tMax)} C, cut out after ${tCut} s, cylinder 1 share ${f2(rest)}` };
  });

test('B-53', 'Table 4-4 (provided in addition: LNG bunkering - the IGF Code\u2019s loading limit, the checklist and verification, the transfer and its shutdowns)', 'LNG bunkering by road tanker: the checklist gates, the loading limit by density, the purge and leak test, the cool-down, the transfer with the vapour return, the communication loss, the leak alarmed at 20 % and shut down at 40 % LEL, the drain and purge, the delivery note',
  'In port: try to connect the hose before part A is signed; complete and sign part A, connect, test the link, the detector and the shutdown, purge and leak-test, agree a filling limit above and then within the loading limit, sign part B, cool the line down and transfer with the tank at 80 % - first without the vapour return (20 min), then with it; lose the radio; weep a connection (0.4), then leak it (1.0); reset once clear, finish, drain, purge, disconnect and sign the note.',
  'The hose is refused before the signature and part B stays open with a filling limit above the loading limit (about 90 % for liquid at -150 C); the purge and test take 2 + 2 minutes; the cool-down takes 10-20 minutes; without the vapour return the pressure climbs by 0.3-1 bar in 20 minutes and with it falls to the tanker\u2019s within ten; the radio loss stops the transfer and it restarts only when restored; 20-40 % LEL alarms without a shutdown, 40 % shuts down with the valve closed in its time; after the reset, the transfer resumes and the operation ends gas-free with a signed delivery note.',
  'Bunkering a gas fuel is the operation the Code regulates most closely for the ship\u2019s staff; the simulator reproduces the published requirements with its own tanker, timing and checklist wording so the sequence and the responses can be trained.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sim = ic('inport'), s = sim.s, b = s.lb; s.mt.rate = 30; s.gf.tank.lng = 400; sim.run(10); const al = (k) => !!(s.al.st[k] && s.al.st[k].a); const g = (op, arg) => lngBunkerAction(s, op, arg);
    const r1 = g('connect');
    for (const id of ['a1', 'a2', 'a3', 'a5', 'a7']) g('attest', id); g('radiotest'); g('zone'); g('agree', { k: 'volume', v: 40 }); g('agree', { k: 'rate', v: 40 }); g('agree', { k: 'limit', v: 96 }); g('agree', { k: 'pMax', v: 5.5 }); const rA = g('signA'); g('connect'); g('inspect'); g('ssl'); g('ssltest'); g('gastest'); g('esdtest'); for (const id of ['b2', 'b7', 'b8']) g('attest', id);
    g('purge'); const tP = wait(sim, (q) => q.lb.phase === 'leaktest', 200, 1), tL = wait(sim, (q) => q.lb.phase === 'connected', 200, 1); const bOpen = !partOk(s, 'B'), ll = loadingLimit(s); g('agree', { k: 'limit', v: 88 }); const rB = g('signB');
    g('manual'); g('esdv'); g('cooldown'); const tC = wait(sim, (q) => q.lb.phase === 'ready', 1500, 5); const tLine = b.hose.tLine;
    const p0 = s.gf.tank.p; const rS = g('start'); sim.run(1200); const dpNo = s.gf.tank.p - p0; g('vapour'); sim.run(600); const pR = s.gf.tank.p;
    sim.fault('lb_comm', 1); sim.run(5); const stopC = b.phase === 'stopped'; const rr = g('start'); sim.fault('lb_comm', 0); sim.run(2); const rr2 = g('start'); sim.run(60);
    sim.fault('lb_hose_leak', 0.4); sim.run(120); const lel1 = b.gas.lel, al1 = al('LB-GAS'), sd1 = b.esd.active; sim.fault('lb_hose_leak', 1); const tSd = wait(sim, (q) => !!q.lb.esd.active, 120, 1); sim.run(15); const pos = b.valves.esdvPos, why = b.esd.why;
    const rst1 = g('reset'); sim.fault('lb_hose_leak', 0); wait(sim, (q) => q.lb.gas.lel < 20, 300, 5); const rst2 = g('reset'); g('esdv'); sim.run(15); const rs = g('start'); sim.run(120); const back = b.phase === 'transfer' && b.flow > 30;
    g('stop'); wait(sim, (q) => q.lb.flow === 0, 60, 1); g('drain'); wait(sim, (q) => q.lb.phase === 'gasfree', 400, 1); const rx = g('disconnect'), rn = g('signbdn');
    const pass = /part A/.test(r1) && rA === '' && Math.abs(tP - 120) < 3 && Math.abs(tL - 120) < 3 && bOpen && ll > 88 && ll < 93 && rB === '' && tC > 600 && tC < 1200 && tLine < -100 && rS === '' && dpNo > 0.3 && dpNo < 1.0 && Math.abs(pR - LB.truck.p) < 0.3 &&
      stopC && /communication/.test(rr) && rr2 === '' && lel1 > 20 && lel1 < 40 && al1 && !sd1 && tSd > 0 && /gas at the bunkering/.test(why) && pos < 0.05 && /gas/.test(rst1) && rst2 === '' && rs === '' && back && rx === '' && rn === '' && b.bdn.signed === 1 && b.line.inert && !b.line.liquid;
    return { pass: !!pass, obs: `hose before the signature: ${r1 ? 'refused' : 'NOT refused'}; part B ${bOpen ? 'open' : 'NOT open'} with 96 % against the loading limit ${f1(ll)} %; purge ${tP} s, leak test ${tL} s; cool-down ${f0(tC / 60)} min to ${f0(tLine)} C; no vapour return: +${f2(dpNo)} bar in 20 min, with it ${f2(pR)} bar; radio lost: ${stopC ? 'stopped' : 'NOT stopped'}, restart ${rr2 === '' ? 'accepted' : 'refused'}; weep: ${f1(lel1)} % LEL ${al1 ? 'alarmed' : 'NOT alarmed'}${sd1 ? ', SHUT DOWN' : ''}; leak: shutdown after ${tSd} s (${why}), valve ${f0(pos * 100)} %; reset ${rst1 ? 'refused' : 'accepted'} then ${rst2 === '' ? 'accepted' : 'refused'}, ${back ? 'transfer resumed' : 'NOT resumed'}; ${f1(b.bdn.vol)} m3 / ${f1(b.bdn.mass / 1000)} t on the note, ${b.bdn.signed ? 'signed' : 'unsigned'}` };
  });

test('B-54', 'Table 4-4 (provided in addition: the torsional vibrations of the shaft line - the barred speed range, its passage and the damper)', 'Torsional vibrations: the stress in and outside the barred range against the limits of UR M68, the passages down and up with their times, a dwell in the range, the degraded damper, a cylinder cut out near the 3rd-order critical',
  'At sea read the stress and compare it with the continuous limit. Order SLOW AHEAD and read the passage time; after five minutes order HALF AHEAD and read it again; back to NAV. FULL. Hold the set point at 56 rpm for ten minutes. Degrade the damper and enter the range. Cut cylinder 3 out at sea speed, then reduce to FULL.',
  'At sea the stress is well within the continuous limit; both passages take under 60 s and stay within the transient limit; the dwell raises the slow-passage alarm, uses the fatigue budget and warms the damper; the degraded damper lifts the stress in the range above the transient limit with its alarm; the unit cut out puts the 3rd order above the transient limit at sea speed with the alarm to keep below 100 rpm, and FULL is within the continuous limit.',
  'The barred speed range is where a trainee can damage a shaft line without noticing; the limits are those of the unified requirement for this shaft, the layout facts those of the engine maker, the passage practice that of the class note - all paraphrased and cited.',
  () => {
    const wait = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
    const sim = ic('sea'), s = sim.s, v = s.tv; s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(60); const al = (k) => !!(s.al.st[k] && s.al.st[k].a);
    const sea = { tau: v.tau, lim: tauC(s.me.rpm), rpm: Math.abs(s.me.rpm) };
    sim.telegraph(6); const tDown = wait(sim, (q) => Math.abs(q.me.rpm) < 52, 600, 1); const p1 = v.hist[0] ? v.hist[0].dur : -1; sim.run(300);
    sim.telegraph(7); const tUp = wait(sim, (q) => Math.abs(q.me.rpm) > 60, 600, 1); const p2 = v.hist[1] ? v.hist[1].dur : -1, overUp = v.tOver; sim.telegraph(9); wait(sim, (q) => Math.abs(q.me.rpm) > 110, 900, 5);
    const hold = (target, secs) => { sim.set('mec.localIdx', Math.round(s.me.idx), null); sim.set('mec.localDir', 1, null); sim.set('mec.loc', 'local', null); let idx = Math.round(s.me.idx); for (let t = 0; t < secs; t += 10) { sim.run(10); const e = target - Math.abs(s.me.rpm); if (Math.abs(e) > 0.5) { idx = Math.max(5, Math.min(100, idx + Math.sign(e) * Math.min(2, Math.abs(e) * 0.3))); sim.set('mec.localIdx', Math.round(idx), null); } } sim.set('mec.loc', 'ecr', null); };
    sim.telegraph(6); wait(sim, (q) => Math.abs(q.me.rpm) < 62, 600, 1); const d0 = v.damage, tD0 = v.damper.t; hold(56, 600); const dwell = { slow: v.slow, al: al('TV-PASS') || v.slow >= 1, dmg: (v.damage - d0) * 13000, tD: v.damper.t, over: v.over };
    sim.telegraph(9); wait(sim, (q) => Math.abs(q.me.rpm) > 100, 900, 5); sim.fault('tv_damper', 0.9); sim.run(30); sim.telegraph(6); wait(sim, (q) => Math.abs(q.me.rpm) < 62, 600, 1); let tauMax = 0, alHH = false; const hold2 = (target, secs) => { sim.set('mec.localIdx', Math.round(s.me.idx), null); sim.set('mec.localDir', 1, null); sim.set('mec.loc', 'local', null); let idx = Math.round(s.me.idx); for (let t = 0; t < secs; t += 10) { sim.run(10); tauMax = Math.max(tauMax, v.tau); alHH = alHH || al('TV-VIB-HH'); const e = target - Math.abs(s.me.rpm); if (Math.abs(e) > 0.5) { idx = Math.max(5, Math.min(100, idx + Math.sign(e) * Math.min(2, Math.abs(e) * 0.3))); sim.set('mec.localIdx', Math.round(idx), null); } } sim.set('mec.loc', 'ecr', null); }; hold2(56, 120); const deg = { tauMax, lim: tauT(56), al: alHH, cond: v.damper.cond };
    sim.fault('tv_damper', 0); sim.telegraph(9); wait(sim, (q) => Math.abs(q.me.rpm) > 110, 900, 5); sim.set('me.cyl.2.cut', 1, null); sim.run(60); const cut = { tau: v.tau, lim: tauT(s.me.rpm), al: al('TV-CUT') && al('TV-VIB-HH'), rpm: Math.abs(s.me.rpm) };
    sim.telegraph(8); wait(sim, (q) => Math.abs(q.me.rpm) < 95, 900, 5); sim.run(60); const full = { tau: v.tau, lim: tauC(s.me.rpm), over: v.over, rpm: Math.abs(s.me.rpm) };
    const pass = sea.tau < 0.6 * sea.lim && tDown > 0 && p1 > 0 && p1 <= 60 && tUp > 0 && p2 > 0 && p2 <= 60 && overUp === 0 && dwell.slow >= 1 && dwell.al && dwell.dmg > 1 && dwell.tD > tD0 + 5 && dwell.over === 1 && deg.tauMax > deg.lim && deg.al && cut.tau > cut.lim && cut.al && full.over === 0;
    return { pass: !!pass, obs: `at sea ${f1(sea.tau)} N/mm2 against ${f1(sea.lim)} at ${f0(sea.rpm)} rpm; passage down ${p1} s, up ${p2} s (${overUp === 0 ? 'never' : 'ONCE'} above the transient limit); dwell at 56 rpm for 10 min: ${dwell.slow} slow passage${dwell.al ? ' alarmed' : ' NOT alarmed'}, budget +${f1(dwell.dmg)} passages, damper ${f0(tD0)} -> ${f0(dwell.tD)} C; damper degraded (condition ${f2(deg.cond)}): ${f0(deg.tauMax)} N/mm2 against the transient ${f0(deg.lim)}${deg.al ? ', alarmed' : ', NOT alarmed'}; cylinder 3 cut out at ${f0(cut.rpm)} rpm: ${f0(cut.tau)} against ${f0(cut.lim)}${cut.al ? ', alarms' : ', NO alarm'}; at ${f0(full.rpm)} rpm ${f0(full.tau)} against the continuous ${f0(full.lim)}` };
  });

test('B-55', 'Table 4-4 (provided in addition: crankshaft alignment - the deflections, the main bearing clearances and the baseline)', 'Crankshaft deflections: the gauge record of the engine against the baseline, a worn bearing found by the curve and the clearances and renewed, the foundation fault beyond the realignment limit',
  'In port secure the engine for crankcase work and take the deflections; compare with the baseline. Wear main bearing 4 by 0.17 mm, take the deflections again and measure the clearances; renew the bearing and take the deflections a third time. Slacken the holding-down bolts aft and take them once more.',
  'The first record is within the normal limit and within 0.08 mm of the baseline; with the worn bearing the curve moves negative at units 3 and 4 and positive at 2 and 5 while bearing 4 is unloaded, and its clearance is above the limit (alarm); after the renewal the curve is back within 0.08 mm of the baseline with bearing 4 loaded; with the bolts slack units 3 and 4 are beyond the realignment limit (alarm).',
  'Crankshaft deflections are the standard check of a two-stroke engine\u2019s alignment; the beam on its bearings is solved, not tabulated, so the records follow from the shells, the seating and the ship\u2019s condition, and the trainee learns to read a change against the baseline in the same condition.',
  () => {
    const sim = ic('inport'), s = sim.s; s.mt.rate = 30; s.ck.hist = []; s.ck.n = 0;
    const secure = () => { sim.set('v.meStartV', 0, null); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); s.mec.tgEngaged = 1; s.mec.tStop = Math.max(s.mec.tStop, 2000); sim.run(10); };
    const doneN = (id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
    const job = (id, max) => { const n0 = doneN(id); sim.set('mt.req', 'start:' + id, null); for (let t = 0; t < max; t += 5) { if (doneN(id) > n0) return t; sim.run(5); } return -1; };
    const al = (k) => !!(s.al.st[k] && s.al.st[k].a), dev = (r) => r.v.map((v, j) => v - s.ck.base[j]), vs = (r) => (r ? r.v.map(f2).join('/') : '-');
    secure(); job('ckdefl', 600); const r1 = s.ck.hist[0];
    s.ck.wear[3] = 0.17; job('ckdefl', 600); const r2 = s.ck.hist[1], d2 = r2 ? dev(r2) : [0, 0, 0, 0, 0, 0]; job('ckclear', 600); sim.run(5); const clr = s.ck.clr.slice(), alC = al('CK-CLR-HI');
    job('ckrenew4', 3000); job('ckdefl', 600); const r3 = s.ck.hist[2];
    sim.fault('ck_chocks', 1); job('ckdefl', 600); const r4 = s.ck.hist[3]; sim.run(5); const alD = al('CK-DEFL-HI');
    const pass = r1 && Math.max(...r1.cls) === 0 && dev(r1).every((d) => Math.abs(d) < 0.08) && r2 && d2[2] < -0.02 && d2[3] < -0.02 && d2[1] > 0.02 && d2[4] > 0.02 && r2.unl[3] === 1 && clr[3] > CK.clr.max && alC && r3 && dev(r3).every((d) => Math.abs(d) < 0.08) && r3.unl[3] === 0 && r4 && r4.v[2] > CK.lim.realign && r4.v[3] > CK.lim.realign && alD;
    return { pass: !!pass, obs: `new: ${vs(r1)} mm (${r1 ? r1.cond + ', ' + r1.load : ''}); worn bearing 4: change ${d2.map(f2).join('/')}, unloaded ${r2 ? r2.unl[3] : '-'}, clearance ${f2(clr[3])} mm (alarm ${alC}); renewed: ${vs(r3)}, bearing 4 loaded ${r3 ? 1 - r3.unl[3] : '-'}; bolts slack: ${vs(r4)} (alarm ${alD})` };
  });

test('B-56', 'Table 4-4 (provided in addition: the crankcase explosion - the relief valves, the secondary explosion and the drill)', 'Crankcase explosion: the primary explosion vented by the relief valves, the secondary explosion when the hot crankcase is opened, the drill that avoids it',
  'At sea with the oil mist detector out of order let a crosshead bearing run hot until the mist ignites; read the peak pressure. Stop with the bridge and open the crankcase doors as soon as the shaft stands. Repeat, and instead wait half an hour, then do the inspection and the relief valve overhaul under the permits.',
  'The primary explosion peaks at a few tenths of a bar with the valves at the rule and the engine is shut down; the doors opened early bring a secondary explosion within a minute with a casualty and a fire; the patient drill brings no secondary explosion, the hot alarm clears within the half hour and the inspection and the overhaul restore the engine.',
  'The crankcase explosion is the classic engine room casualty; the relief valves are solved as a vented deflagration so that the sizing rule shows its effect, and the trainee learns the half hour of patience that the drill demands.',
  () => {
    const sim = ic('sea'), s = sim.s; s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.fault('omd_fail', 1); sim.fault('xhd4', 0.5);
    const wait = (sm, cond, max, step = 5) => { for (let t = 0; t < max; t += step) { if (cond(sm.s)) return t; sm.run(step); } return -1; };
    const al = (sm, k) => !!(sm.s.al.st[k] && sm.s.al.st[k].a);
    const tX = wait(sim, (q) => !!q.lo.ccx, 3000, 10); const e1 = s.cx.events[0] || {}; sim.run(30); const hot = al(sim, 'CCX-HOT') && s.mec.sd === 1;
    sim.bridge(4); sim.telegraph(4); wait(sim, (q) => Math.abs(q.me.rpm) < 0.5, 1500); const w = crankcaseAction(s, 'doors', 1); const n0 = s.cx.n; const t2 = wait(sim, (q) => q.cx.n > n0, 300, 2); const e2 = s.cx.events[s.cx.events.length - 1] || {}; const early = { t: t2, kind: e2.kind, cas: s.cx.cas, fire: s.cx.fire };
    const g = ic('sea'), q = g.s; q.mt.rate = 30; g.set('mec.loc', 'ecr', null); g.fault('omd_fail', 1); g.fault('xhd4', 0.5); wait(g, (z) => !!z.lo.ccx, 3000, 10);
    g.bridge(4); g.telegraph(4); g.valve('meStartV', 0); wait(g, (z) => Math.abs(z.me.rpm) < 0.5, 1500); wait(g, (z) => z.cx.tSince > 1805 && z.mec.tStop > 1205, 3000);
    const pat = { hot: al(g, 'CCX-HOT'), sec: q.cx.nSec, cas: q.cx.cas, tHot: Math.round(q.cx.tHot - 273) };
    g.set('mec.tgEngaged', 1, null); g.motor('lop1', 'stop'); g.motor('lop2', 'stop'); g.run(5);
    const job = (id, max) => { g.set('mt.req', 'start:' + id, null); return wait(g, (z) => z.mt.hist.some((r) => r.id === id && r.res === 'done'), max); };
    const t3 = job('ccxinsp', 2500); g.run(5); const t4 = job('ccxvalves', 1000); g.run(2);
    const pass = tX > 0 && e1.kind === 'primary' && e1.pMax > 0.1 && e1.pMax < 0.6 && e1.area === e1.rule && hot && w === '' && t2 >= 0 && t2 < 90 && early.kind === 'secondary' && early.cas === 1 && early.fire === 1 && !pat.hot && pat.sec === 0 && pat.cas === 0 && t3 > 0 && q.cx.state === 'normal' && !q.f.xhd4 && q.lo.ccx === 0 && t4 > 0 && q.cx.areaOk === 1;
    return { pass: !!pass, obs: `primary after ${tX} s: peak ${e1.pMax} bar (area ${e1.area} of ${e1.rule} cm2), shut-down ${s.mec.sd}; doors opened early: ${early.kind || 'nothing'} after ${early.t} s, hurt ${early.cas}, fire ${early.fire}; the drill: after 30 min hot alarm ${pat.hot}, secondary ${pat.sec}, hurt ${pat.cas}, hot spot ${pat.tHot} C; inspection ${t3} s, valves ${t4} s, state ${q.cx.state}` };
  });

test('B-57', 'Table 4-4 (provided in addition: enclosed space entry - the meters, the ventilation, the permit, the entry and the rescue)', 'Enclosed space entry: a rusting ballast tank ventilated and tested to the recommendations\u2019 criteria, the dead-cell meter found by the bump test, the permit, the entry with the detector, the fan trip, the collapse of a person without a detector and the rescue with breathing apparatus',
  'In port bump-test both meters with one oxygen cell dead; ventilate No.1 WBT (P) and test it at three levels until safe; complete and sign the permit; enter two persons with the detector; trip the fan and read the alarms; everybody out. Then enter two persons without a detector, trip the fan in a corroded tank, let one collapse, send a rescuer without breathing apparatus, then the rescue team with it.',
  'The dead cell reads 20.9 % against the 18 % gas and the meter is unfit; the tank reaches 20.9 % oxygen in about an hour and a half; the permit is refused until every item is in order; the fan trip raises the ventilation alarm at once and the detector alarm within a quarter of an hour; without a detector a person collapses, the rescuer without breathing apparatus collapses too, and the team with it brings both out.',
  'Enclosed spaces kill more seafarers than fires; the procedure of the recommendations is taught step by step, the atmosphere follows from ventilation, rusting and leaks, and the fatal shortcuts - an unfit meter, no detector, a rescue without breathing apparatus - have their consequences.',
  () => {
    const sim = ic('inport'), s = sim.s, e = s.ese; s.mt.rate = 30; const go = (op, arg) => eseAction(s, op, arg, null), al = (k) => !!(s.al.st[k] && s.al.st[k].a);
    const until = (cond, max, step) => { for (let t = 0; t < max; t += step) { if (cond(s)) return t; sim.run(step); } return -1; };
    const testAll = (k) => { for (let l = 0; l < 3; l++) go('test', { meter: k, level: l }); return ['top', 'middle', 'bottom'].every((l) => e.sp.w1p.tests[l] && eseSafe(e.sp.w1p.tests[l])); };
    go('select', 'w1p'); sim.fault('ese_o2cell', 1); go('bump', 1); go('bump', 2); const bump = { m1: e.meters[0].fit, o2: e.meters[0].bump.o2, m2: e.meters[1].fit };
    go('fan', 1); const tV = until((q) => q.ese.sp.w1p.o2 >= 20.85, 9000, 30); const tested = testAll(2);
    const refused = go('sign', 8); go('blank', 1); go('attendant', 1); go('oow'); go('comm'); go('rescueq'); go('lights'); for (const k of ['p4', 'p8', 'p12', 'p13']) go('attest', k); const signed = go('sign', 8) === '' && e.permit.valid === 1;
    const entered = go('enter', { n: 2, meter: 2 }) === ''; sim.fault('ese_fan', 1); const tA = until((q) => al('ESE-VENT') && al('ESE-PGD'), 1800, 10); const vent = al('ESE-VENT'), pgd = al('ESE-PGD'); go('exit'); sim.fault('ese_fan', 0);
    until((q) => q.ese.sp.w1p.o2 > 20.85, 7200, 30); testAll(2); go('enter', { n: 2, meter: 0 }); sim.fault('ese_rust', 1); sim.fault('ese_fan', 1); const tD = until((q) => q.ese.sp.w1p.down > 0, 3600, 10); const cas1 = e.cas;
    go('rescue', { ba: 0 }); const cas2 = e.cas; go('alarm'); sim.run(70); const r = go('rescue', { ba: 1 }); const tR = until((q) => q.ese.sp.w1p.down === 0, 600, 5);
    const pass = bump.m1 === 0 && bump.o2 === 20.9 && bump.m2 === 1 && tV > 3600 && tV < 7200 && tested && /incomplete/.test(refused) && signed && entered && tA >= 0 && tA < 900 && vent && pgd && tD > 0 && cas1 === 1 && cas2 === 2 && r === '' && tR > 0 && e.rescued >= 2 && e.sp.w1p.inside === 0;
    return { pass: !!pass, obs: `bump: meter 1 ${bump.m1 ? 'fit' : 'UNFIT'} (read ${bump.o2} %), meter 2 ${bump.m2 ? 'fit' : 'unfit'}; 20.9 % after ${(tV / 60).toFixed(0)} min, tested safe ${tested}; permit refused first (${refused.slice(0, 40)}), then signed ${signed}; entered ${entered}; fan trip: alarms after ${tA} s (vent ${vent}, detector ${pgd}); no detector in a corroded tank: collapse after ${(tD / 60).toFixed(0)} min, ${cas1} hurt, rescuer without BA: ${cas2} hurt; team with BA out after ${tR} s, rescued ${e.rescued}` };
  });

test('B-58', 'Table 4-4 (provided in addition: engine room flooding and damage control)', 'Engine room flooding: a half-bore burst of the main sea water line against the emergency bilge suction and the ballast pumps, the isolation, the sinkage, trim and free-surface loss; the flooding ignored - the pumps, the engine and the generators lost',
  'At sea burst the main sea water line to half its bore. Five minutes later open the emergency bilge suction and put both ballast pumps on the bilge; isolate the line; read the time to pump the space down and the draught and trim before and after. Repeat and do nothing: read when the main engine, the pump motors and the generators go, and the trim and the loss of metacentric height then.',
  'About 950 m3/h come in and the level rises a quarter of a metre in five minutes with the rising alarm; the three pumps give 1150 m3/h and the isolation stops the ingress within two minutes; the space is dry within half an hour and the draught and trim are back. Ignored, the engine shuts down after about 20 minutes with the water at its crankcase doors, the pump motors go under after about 29 minutes and every pump in the space stops, the generators trip at their flat in about two hours with the main bus dead, the stern goes down by more than a metre of trim and the free surface takes about a metre of metacentric height.',
  'Flooding is the casualty in which the engine room loses its own means of fighting it; the ingress, the pumping and the hydrostatics are solved so that the trainee sees the race against the height of the motors and learns to stop the ingress first.',
  () => {
    const sim = ic('sea'), s = sim.s, x = s.fld; s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); const al = (sm, k) => !!(sm.s.al.st[k] && sm.s.al.st[k].a);
    const wait = (sm, cond, max, step = 5) => { for (let t = 0; t < max; t += step) { if (cond(sm.s)) return t; sm.run(step); } return -1; };
    const d0 = s.bal.draft, t0 = s.bal.trim; sim.fault('fld_swpipe', 0.5); sim.run(300); const a = { q: Math.round(x.qIn), z: +x.z.toFixed(2), rise: al(sim, 'FLD-RISE') };
    floodingAction(s, 'emerg', 1); sim.valve('balOvb', 1); sim.motor('bap1', 'start'); sim.motor('bap2', 'start'); floodingAction(s, 'balbilge', 1); sim.run(60); const out = Math.round(x.qOut);
    const iso = floodingAction(s, 'isolate', null) === '' && wait(sim, (q) => q.fld.isolated === 1, 200) > 0; const tD = wait(sim, (q) => q.fld.z < FLD.tankTop + 0.05, 1800, 10); const back = Math.abs(s.bal.draft - d0) < 0.02 && Math.abs(s.bal.trim - t0) < 0.05;
    const g = ic('sea'), q = g.s, y = q.fld; q.mt.rate = 30; g.set('mec.loc', 'ecr', null); g.fault('fld_swpipe', 0.5);
    const tM = wait(g, (z) => z.fld.motorsLost === 1, 3600, 30); const me = y.meFlooded === 1 && q.mec.sd === 1; const tG = wait(g, (z) => z.fld.gensLost === 1, 9000, 60); g.run(90);
    const ign = { tM, tG, pumps: !q.m.swp1.on && !q.m.bap1.on, me, bus: q.el.bus.live, trim: +q.bal.trim.toFixed(2), dGM: +y.dGM.toFixed(2), gmAl: al(g, 'FLD-GM') };
    const pass = a.q > 900 && a.q < 1000 && a.z > 2.4 && a.z < 2.5 && a.rise && out === 1150 && iso && tD > 0 && tD < 1800 && back && tM > 1500 && tM < 2100 && ign.pumps && ign.me && tG > 5000 && tG < 8000 && !ign.bus && ign.trim > 1.2 && ign.dGM > 0.5 && ign.gmAl;
    return { pass: !!pass, obs: `burst: ${a.q} m3/h, level ${a.z} m after 5 min (alarm ${a.rise}); pumps ${out} m3/h, isolated ${iso}, dry after ${Math.round(tD / 60)} min, draught and trim back ${back}; ignored: motors under water after ${Math.round(tM / 60)} min (pumps stopped ${ign.pumps}), engine shut down ${ign.me}, generators after ${Math.round(tG / 60)} min, main bus live ${ign.bus}, trim ${ign.trim} m by the stern, GM loss ${ign.dGM} m (alarm ${ign.gmAl})` };
  });

test('B-59', 'Table 4-4 (provided in addition: the deck steam line - warming through, condensate and water hammer)', 'Deck steam line: the warm-through done right against done wrong - the condensate of a cold wall, the drains, the slug and the hammer that blows the flange',
  'At sea with the deck line shut and cold, open the drains, crack the valve and read the steam admitted, the pressure and the wall; wait for the wall and open fully, shut the drains, put the coils on. Repeat and open the valve fully at once with the drains shut; read the hammer and the damage.',
  'Cracked with the drains open about half a kilogram a second condenses while the pressure hardly moves; the wall is warm in ten to twenty minutes and the line then takes the header pressure without a hammer, the coils getting steam. Opened wide on the cold wall a slug lies within a minute and is driven into the bend at a Joukowsky pressure of hundreds of bar: the flange blows, the steam leak fault is set and the valve is refused until the gasket is renewed.',
  'Water hammer in a steam line is a classic, lethal engine room accident; the condensation of a cold wall, the drains and the slug are solved rather than scripted, so the trainee sees why the procedure is patience.',
  () => {
    const sim = ic('sea'), s = sim.s, x = s.stl; s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); const al = (sm, k) => !!(sm.s.al.st[k] && sm.s.al.st[k].a);
    const wait = (sm, cond, max, step = 5) => { for (let t = 0; t < max; t += step) { if (cond(sm.s)) return t; sm.run(step); } return -1; };
    const cold = (sm) => { Object.assign(sm.s.stl, { x: 0, xSet: 0, p: 0, m: 0, tWall: 10, mCond: 0, drain: 0, warm: 0, hammers: 0, damaged: 0, events: [], openedWith: -1, openedX: 0, wideCold: 0, maxCond: 0 }); sm.s.env.tAir = 10; sm.run(2); };
    cold(sim); steamLineAction(s, 'drain', 1); steamLineAction(s, 'valve', SL.crack); sim.run(120); const a = { q: +x.qIn.toFixed(2), p: +x.p.toFixed(2), m: +x.mCond.toFixed(1) };
    const tW = wait(sim, (q) => !!q.stl.warm, 1800, 10); steamLineAction(s, 'valve', 1); wait(sim, (q) => q.stl.p > 6, 300); steamLineAction(s, 'drain', 0); if (s.chy) { sim.valve('stmCargo', 1); for (const k in s.chy.coil) s.chy.coil[k] = 1; } sim.run(120);
    const right = { p: +x.p.toFixed(2), hammers: x.hammers, coil: +x.qCoil.toFixed(2) };
    const g = ic('sea'), q = g.s, y = q.stl; q.mt.rate = 30; g.set('mec.loc', 'ecr', null); cold(g); steamLineAction(q, 'valve', 1); const tH = wait(g, (z) => z.stl.hammers > 0, 120, 1); g.run(5);
    const wrong = { tH, dp: +y.lastDp.toFixed(0), damaged: y.damaged, leak: q.f.stm_leak, al: al(g, 'STL-DAMAGE'), refused: steamLineAction(q, 'valve', 0.5) !== '' };
    const pass = a.q > 0.4 && a.q < 0.8 && a.p < 1.5 && a.m < 2 && tW > 300 && tW < 1200 && right.p > 6 && right.hammers === 0 && (!s.chy || right.coil > 0.2) && wrong.tH >= 0 && wrong.tH < 60 && wrong.dp > 200 && wrong.damaged === 1 && wrong.leak === 1 && wrong.al && wrong.refused;
    return { pass: !!pass, obs: `cracked with drains open: ${a.q} kg/s in, ${a.p} bar, ${a.m} kg lying; warm after ${Math.round(tW / 60)} min; full open ${right.p} bar, hammers ${right.hammers}, coils ${right.coil} kg/s; opened wide cold: hammer after ${wrong.tH} s at ${wrong.dp} bar, flange blown ${wrong.damaged}, leak fault ${wrong.leak}, alarm ${wrong.al}, valve refused ${wrong.refused}` };
  });

test('B-60', 'Table 4-4 (provided in addition: a short circuit on the 440 V system - fault currents, selectivity)', 'Short circuit at a starter\u2019s breaker terminals with the generator breakers set right against set wrong; a generator fault; the welded motor breaker',
  'Stand-by with two sets on the board. Read the prospective currents. With the instantaneous elements at 11 x In flash over the No.1 SW pump starter: read the clearing, the breakers tripped, the blackout count. Repeat with the elements at 4 x In. Flash over DG2\u2019s terminals with the elements at 11 and at off. Weld the motor breaker and repeat the starter fault.',
  'Set right: the motor breaker clears the starter fault in about 16 ms, no generator breaker trips, no blackout, the contactors hold, the terminal box is burnt; a generator fault is cleared by that set\u2019s own breaker in 40 ms, the bus kept. Set at 4 x In the generator breakers trip with the motor breaker: blackout; with the elements off a generator fault blacks the ship out after 0.44 s. A welded motor breaker is backed up by the short-time elements: 0.44 s of fault current, the contactors drop out, the cubicle is burnt, blackout.',
  'The regulation\u2019s cases (46 CFR 111.51: the fault at the load terminals of the device, cleared by the nearest device alone; 111.12-11: the instantaneous element above the most one set can give) are solved from the sources\u2019 currents, the cables and the breakers\u2019 elements, so the trainee sees why a setting is right.',
  () => {
    const mk = () => { const sim = ic('standby'); sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
    const setII = (sim, v) => { for (let k = 0; k < 3; k++) shortCircuitAction(sim.s, 'ii', { gen: k, value: v }); };
    const go = (sim, fault) => { const bo = sim.s.el.boCount; sim.fault(fault, 1); sim.run(1.5); const x = sim.s.sc; return { cleared: x.cleared, ms: Math.round(x.tClear * 1000), trips: x.trips.length, bo: sim.s.el.boCount - bo, drop: x.drop, dmg: x.damage, kA: +(x.records[x.records.length - 1].I / 1000).toFixed(1) }; };
    let sim = mk(); const sel = allSelective(sim.s); const right = go(sim, 'sc_swp1cub');
    sim = mk(); setII(sim, 4); const wrong = go(sim, 'sc_swp1cub');
    sim = mk(); const gen = go(sim, 'sc_dg2'); sim = mk(); setII(sim, 0); const genOff = go(sim, 'sc_dg2');
    sim = mk(); sim.fault('sc_stuck', 1); sim.run(1); const stuck = go(sim, 'sc_swp1cub');
    const pass = sel && /motor breaker/.test(right.cleared) && right.ms < 20 && right.trips === 0 && right.bo === 0 && !right.drop && right.dmg === 'box' && wrong.trips === 2 && wrong.bo === 1 && /DG2 breaker \(instantaneous/.test(gen.cleared) && gen.bo === 0 && genOff.bo === 1 && genOff.trips === 2 && /generator breakers/.test(stuck.cleared) && stuck.ms > 400 && stuck.ms < 500 && stuck.drop === 1 && stuck.dmg === 'cubicle' && stuck.bo === 1;
    return { pass: !!pass, obs: `selective as delivered ${sel}; starter fault set right: ${right.kA} kA cleared by the ${right.cleared} in ${right.ms} ms, generator trips ${right.trips}, blackout ${right.bo}, damage ${right.dmg}; set at 4 x In: generator trips ${wrong.trips}, blackout ${wrong.bo}; DG2 fault: ${gen.cleared} in ${gen.ms} ms, blackout ${gen.bo}; with elements off: trips ${genOff.trips}, blackout ${genOff.bo}; welded motor breaker: ${stuck.cleared} in ${stuck.ms} ms, contactors dropped ${stuck.drop}, damage ${stuck.dmg}, blackout ${stuck.bo}` };
  });

test('B-61', 'Table 4-4 (provided in addition: the burner management and the furnace)', 'Boiler burner management against 46 CFR 62.35-20: the purge, the igniter, the trial, the failed trial and the purge by hand; unburnt fuel in the furnace and the explosion',
  'In port with the boiler standing, start it and read the pre-purge (air changes, time, no fuel), the igniter proven before fuel, the trial and the flame. With the flame prevented, read the trip, the oil left in the furnace and the refusal of a reset before a purge by hand. With a kilogram of oil in a cooled furnace and the purge timer tampered, start the burner and read the result; then with the furnace cleaned and purged by hand.',
  'Five air changes and at least 15 s before the igniter; fuel only after the spark is proven; a flame within ten seconds. A failed trial trips, names the reason, leaves the oil it sprayed, and the reset is refused until the furnace is purged by hand; after it the start lights. The tampered purge on a fouled furnace: an explosion at the spark, the casing and burner front blown, the boiler out of service. The cleaned and purged furnace lights without a puff.',
  'The sequence the regulation prescribes and the physics it protects against are both in the model, so the trainee sees what each step of the sequence is for.',
  () => {
    const mk = () => { const sim = ic('inport'); sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.set('stm.brn.auto', 0, null); sim.set('stm.brn.sw', 0, null); wait(sim, (q) => q.stm.brn.state === 'off', 200, 1); return sim; };
    const wait = (sm, cond, max, step = 0.5) => { for (let t = 0; t < max; t += step) { if (cond(sm.s)) return t; sm.run(step); } return -1; };
    let sim = mk(), s = sim.s; sim.set('stm.brn.sw', 1, null); sim.run(1); const noFuel = s.stm.mFuel === 0 && s.stm.brn.state === 'purge';
    const tP = wait(sim, (q) => q.stm.brn.state !== 'purge', 200); const purge = { t: +tP.toFixed(1), changes: +s.bm.lastPurge.toFixed(1), fuelBefore: s.stm.mFuel === 0 };
    const tF = wait(sim, (q) => q.stm.brn.state === 'fire', 40); const lit = { t: +tF.toFixed(1), proven: s.bm.proven === 0 && s.bm.fails === 0 };
    sim = mk(); s = sim.s; sim.fault('blr_flame', 1); sim.set('stm.brn.sw', 1, null); wait(sim, (q) => q.stm.brn.state === 'lockout', 120);
    const failed = { trip: s.stm.brn.trip.slice(0, 40), oil: +(s.bm.oil * 1000).toFixed(0), refused: /purge/.test(burnerAction(s, 'reset')) };
    burnerAction(s, 'postpurge'); wait(sim, (q) => !q.bm.postMan, 200); const after = { changes: +s.bm.changes.toFixed(1), reset: burnerAction(s, 'reset') === '' }; sim.fault('blr_flame', 0); sim.run(1); const relit = wait(sim, (q) => q.stm.brn.state === 'fire', 150) > 0;
    sim = mk(); s = sim.s; Object.assign(s.bm, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0 }); sim.fault('bms_valve_leak', 1); sim.fault('bms_purge_short', 1); sim.run(1); sim.set('stm.brn.sw', 1, null); wait(sim, (q) => q.bm.n > 0, 120);
    const boom = { blown: s.bm.blown, p: +(s.bm.last.p / 1e5).toFixed(2), out: s.stm.brn.state === 'lockout' };
    sim = mk(); s = sim.s; Object.assign(s.bm, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0 }); sim.run(1); s.bm.oil = 0; burnerAction(s, 'postpurge'); wait(sim, (q) => !q.bm.postMan, 200); sim.set('stm.brn.sw', 1, null); const tG = wait(sim, (q) => q.stm.brn.state === 'fire', 150); const clean = { fire: tG > 0, n: s.bm.n, lelAtTrial: +(s.bm.lelAtTrial * 100).toFixed(0) };
    const pass = noFuel && purge.t >= 15 && purge.changes >= 4.9 && purge.fuelBefore && lit.t >= 0 && lit.t < 12 && /Flame failure/.test(failed.trip) && failed.oil > 50 && failed.refused && after.changes >= 4.9 && after.reset && relit && boom.blown === 1 && boom.p > BM.casing.pLimit / 1e5 && boom.out && clean.fire && clean.n === 0 && clean.lelAtTrial < 10;
    return { pass: !!pass, obs: `pre-purge ${purge.t} s, ${purge.changes} air changes, no fuel before the spark ${purge.fuelBefore}; flame after ${lit.t} s; failed trial: ${failed.trip}, ${failed.oil} g of oil left, reset refused ${failed.refused}; purge by hand ${after.changes} changes, reset ${after.reset}, relit ${relit}; tampered purge on a fouled furnace: blown ${boom.blown} at ${boom.p} bar, out of service ${boom.out}; cleaned and purged: fires ${clean.fire}, puffs ${clean.n}, vapour at the trial ${clean.lelAtTrial} % LEL` };
  });

test('B-62', 'Table 4-5 (provided in addition: heavy weather - the motions, the circular\u2019s conditions, racing, the engine room)', 'Heavy weather: a beam swell at the roll period against a short one, a head sea with racing eased by speed, the low sump\u2019s pressure in the roll, the advice to the bridge',
  'Full away: set a 5 m swell of 16 s on the beam and read the encounter and roll periods, the warning and the roll; then a 10 s sea. Set a 6 m head sea of 11 s and read the emergence and the engine speed swing, then ease to SLOW. With the sump at 12.5 m3 of charge read the LO pressure through the roll. Advise the bridge and read the master\u2019s course.',
  'At the roll period the synchronous rolling warning and a roll past 20 degrees; at 10 s a few degrees. In the head sea the propeller emerges and the engine races by several rpm, less at SLOW. The low sump loses pressure at the roll peaks, the alarm names it. The master alters course away from the sea a few minutes after the advice and the roll falls.',
  'The circular\u2019s conditions are computed from its formulas and the motions follow from them, so the trainee sees what a course or speed change does for the engine room.',
  () => {
    const mk = () => { const sim = ic('sea'); sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
    const seaOn = (sim, hs, tw, rel) => { seakeepingAction(sim.s, 'sea', { hs, tw, from: (sim.s.ship.heading + rel) % 360 }); sim.set('env.weather', Math.min(1, hs / 6.5), null); };
    const mm = (sim, secs, fn) => { let lo = Infinity, hi = -Infinity; for (let t = 0; t < secs; t += 0.5) { sim.run(0.5); const v = fn(sim.s); lo = Math.min(lo, v); hi = Math.max(hi, v); } return { lo, hi }; };
    let sim = mk(), s = sim.s; seaOn(sim, 5, 16, 90); sim.run(240); const res = { te: +s.sk.te.toFixed(1), tr: +s.sk.tr.toFixed(1), sync: s.sk.warn.sync, roll: +s.sk.rollAmp.toFixed(1) };
    seaOn(sim, 5, 10, 90); sim.run(400); const off = { te: +s.sk.te.toFixed(1), roll: +s.sk.rollAmp.toFixed(1), sync: s.sk.warn.sync };
    sim = mk(); s = sim.s; seaOn(sim, 6, 11, 0); sim.run(400); const r1 = mm(sim, 60, (q) => q.me.rpm); const head = { emer: +s.sk.emer.toFixed(2), swing: +(r1.hi - r1.lo).toFixed(1), races: s.sk.nRace };
    sim.telegraph(6); for (let t = 0; t < 600 && s.me.rpm > 80; t += 5) sim.run(5); sim.run(200); const slow = { emer: +s.sk.emer.toFixed(2), kn: +s.ship.kn.toFixed(1) };
    sim = mk(); s = sim.s; s.lo.charge = 10.5; sim.run(30); seaOn(sim, 5, 16, 90); sim.run(300); const p = mm(sim, 40, (q) => q.lo.pIn); const sump = { sump: +s.lo.sump.toFixed(1), away: +s.sk.sumpDrop.toFixed(1), pLo: +p.lo.toFixed(2), pHi: +p.hi.toFixed(2), alarm: !!(s.al.st['SK-SUMP'] && s.al.st['SK-SUMP'].a) };
    sim = mk(); s = sim.s; seaOn(sim, 5, 16, 90); sim.run(300); const h0 = s.ship.heading, rA = s.sk.rollAmp; seakeepingAction(s, 'advise'); sim.run(SK.advice.t + 30); const turned = s.sk.turned === 1; for (let t = 0; t < 900; t += 5) { sim.run(5); const d = Math.abs((((s.ship.heading - s.sg.course) % 360) + 360) % 360); if (d < 5 || d > 355) break; } sim.run(400); const adv = { turned, course: Math.round(s.sg.course), from: Math.round(h0), roll: +s.sk.rollAmp.toFixed(1), before: +rA.toFixed(1) };
    const pass = res.sync && res.roll > 20 && Math.abs(res.te - res.tr) < 0.15 * res.tr && !off.sync && off.roll < 0.35 * res.roll && head.emer > 0.3 && head.swing > 4 && slow.emer < head.emer - 0.1 && sump.away > 3 && sump.pLo < 0.85 * sump.pHi && sump.alarm && adv.turned && adv.roll < 0.5 * adv.before;
    return { pass: !!pass, obs: `beam swell 16 s: TE ${res.te} s, TR ${res.tr} s, synchronous ${res.sync}, roll ${res.roll} deg; at 10 s: roll ${off.roll} deg, warning ${off.sync}; head sea 6 m: emergence ${head.emer}, rpm swing ${head.swing}, races ${head.races}; at SLOW ${slow.kn} kn: emergence ${slow.emer}; low sump ${sump.sump} m3, ${sump.away} m3 away, LO ${sump.pLo}-${sump.pHi} bar, alarm ${sump.alarm}; advice: course ${adv.course} from ${adv.from}, roll ${adv.before} -> ${adv.roll} deg` };
  });

test('B-63', 'Table 4-4 (provided in addition: a battery energy storage system)', 'Battery energy storage: peak shaving through a thruster start, the blackout ride-through, a cell fault held by the cooling, the runaway with the cooling lost and the suppression',
  'At stand-by close the battery in peak shaving and start the thruster to 90 %: read the board, the sets\u2019 load, the pack\u2019s power and the sets on the board. Trip every set: read the bus, the battery\u2019s power and the time to the next set. With a cell fault and the cooling intact read the trip and the warmest module after an hour; with the cooling lost as well read the runaway, the gas and the ventilation\u2019s hold; release the water mist and read the neighbours.',
  'The peak comes from the pack with the sets held at their base and no third set. Every set tripped, the converter carries the board and the power management starts a set within two minutes; no blackout. The cell fault with the cooling intact ends in the management\u2019s trip at 55 C and no runaway; with the cooling lost the module runs away within two hours, hydrogen and CO alarms come and the fan holds the hydrogen under its limit; the water mist keeps the neighbours cold.',
  'The energy store\u2019s three services and its one real hazard are solved from the pack\u2019s heat balance and the space\u2019s gas balance, so the trainee sees why the cooling, the ventilation and the suppression matter.',
  () => {
    const mk = () => { const sim = ic('standby'); sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
    const wait = (sm, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sm.s)) return t; sm.run(step); } return -1; };
    const gens = (s) => s.el.gen.filter((g) => g.cb).length;
    let sim = mk(), s = sim.s; bessAction(s, 'close'); bessAction(s, 'mode', 'peak'); sim.run(20); sim.motor('btp', 'start'); sim.run(20); sim.motor('bt', 'start'); wait(sim, (q) => q.m.bt.on, 120); sim.set('bt.cmd', 0.9, null); sim.run(90);
    const peak = { board: Math.round(s.el.bus.p), sets: Math.round(s.el.pDg), bat: Math.round(s.bs.p), n: gens(s) };
    sim = mk(); s = sim.s; bessAction(s, 'close'); bessAction(s, 'mode', 'peak'); sim.run(20); const bo = s.el.boCount; for (const g of s.el.gen) if (g.cb) g.trip = 'Overspeed'; sim.run(3); const ride = { live: s.el.bus.live, bat: Math.round(s.bs.p), tSet: wait(sim, (q) => gens(q) >= 1, 180), bo: s.el.boCount - bo };
    sim = mk(); s = sim.s; bessAction(s, 'close'); bessAction(s, 'mode', 'reserve'); sim.run(20); sim.fault('bs_cell', 0.45); sim.run(3600); const held = { trip: !!s.bs.trip, tMax: +Math.max(...s.bs.tMod).toFixed(0), run: s.bs.run };
    sim = mk(); s = sim.s; bessAction(s, 'close'); bessAction(s, 'mode', 'peak'); sim.run(20); sim.fault('bs_cell', 0.5); sim.fault('bs_cool', 1); const tR = wait(sim, (q) => q.bs.run > 0, 7200, 30); sim.run(120);
    const run = { min: Math.round(tR / 60), h2: +s.bs.h2.toFixed(1), co: Math.round(s.bs.co), al: !!(s.al.st['BS-H2'] && s.al.st['BS-H2'].a) }; bessAction(s, 'supp', 1); sim.run(600); const supp = { prop: s.bs.propagated, neigh: +Math.max(...s.bs.tMod.filter((T, k) => k !== 2)).toFixed(0), expl: s.bs.exploded };
    const pass = peak.board > 1300 && Math.abs(peak.sets - BS.peak.base * 1800) < 80 && peak.bat > 150 && peak.n === 2 && ride.live && ride.bat > 400 && ride.tSet > 0 && ride.tSet < 120 && ride.bo === 0 && held.trip && held.run === 0 && held.tMax < 80 && run.min > 0 && run.min < 120 && run.al && run.h2 < BS.h2lel && supp.prop === 0 && supp.neigh < 40 && !supp.expl;
    return { pass: !!pass, obs: `peak shaving: board ${peak.board} kW, sets ${peak.sets} kW, battery ${peak.bat} kW, sets on the board ${peak.n}; every set tripped: bus live ${ride.live}, battery ${ride.bat} kW, next set in ${ride.tSet} s, blackouts ${ride.bo}; cell fault with cooling: trip ${held.trip} at ${held.tMax} C, runaways ${held.run}; cooling lost: runaway after ${run.min} min, H2 ${run.h2} %, CO ${run.co} ppm, alarm ${run.al}; water mist: neighbours ${supp.neigh} C, propagated ${supp.prop}, exploded ${supp.expl}` };
  });

test('B-64', 'Table 4-4 (provided in addition: condition monitoring by vibration)', 'Condition monitoring: the signatures of unbalance, misalignment, looseness and a bearing in the spectrum; the bearing defect growing with the running hours to zone D and failure; the overhaul',
  'At sea read the overall velocity of every running machine. Set an unbalance on the fan, a misalignment on the LO pump, loose bolts on a ballast pump and a bearing defect on the SW pump; read the spectra. Run the bearing defect at a high rate of running hours until the pump trips; read the stand-by\u2019s state and the sea water pressure. Overhaul the pump and measure again.',
  'Every sound machine in zone A or B. The fan shows a dominant 1x, the LO pump a 2x above 0.6 of the 1x, the ballast pump its harmonics all raised, the SW pump its bearing frequency with the high-frequency floor and an overall in zone C. Left running, the defect reaches zone D and then fails the bearing: the motor trips, the stand-by pump carries the cooling, the pressure holds. After the overhaul the reading is back in A or B.',
  'Condition monitoring is taught from readings that behave as a meter\u2019s do - a baseline, a signature per defect, a trend that accelerates - so the trainee learns to act on zone C before the failure, not after it.',
  () => {
    const sim = ic('sea'); const s = sim.s; sim.set('mec.loc', 'ecr', null); sim.run(30);
    const sound = machinesOn(s).filter((id) => s.m[id].on).map((id) => components(s, id).overall);
    sim.fault('vib_unb_erf1', 0.5); sim.fault('vib_mis_lop1', 0.5); sim.fault('vib_loose_bap1', 0.5); sim.fault('vib_bear_swp1', 0.4); sim.motor('bap1', 'start'); sim.run(40);
    const u = components(s, 'erf1').c, m = components(s, 'lop1').c, l = components(s, 'bap1').c, b = components(s, 'swp1');
    sim.motor('bap1', 'stop'); s.vm.scale = 600; let tFail = -1; for (let t = 0; t < 7200 && tFail < 0; t += 30) { sim.run(30); if (s.vm.m.swp1.failed) tFail = t; }
    sim.run(60); const fail = { t: tFail, trip: !!s.m.swp1.trip, stby: !!s.m.swp2.on, p: +s.sw.p.toFixed(2) };
    sim.set('m.swp1.iso', 1, null); sim.set('mt.req', 'start:m_swp1', null); for (let t = 0; t < 4 * 3600 && !s.mt.hist.some((r) => r.id === 'm_swp1' && r.res === 'done'); t += 60) sim.run(60);
    sim.set('m.swp1.iso', 0, null); sim.motor('swp1', 'start'); sim.run(30); measure(s, 'swp1'); const after = { v: +s.vm.m.swp1.v.toFixed(2), z: zoneOf(s.vm.m.swp1.v) };
    const pass = sound.every((v) => v < VM.zones[1]) && u['1x'] > 2 * u['2x'] && m['2x'] > 0.6 * m['1x'] && l['1x'] > 1.5 && l['2x'] > 1 && l['3x'] > 1 && b.c.bpfo > 2 && zoneOf(b.overall) === 'C' && fail.t > 0 && fail.trip && fail.stby && fail.p > 1.5 && after.z < 'C';
    return { pass: !!pass, obs: `sound machines ${sound.map((v) => v.toFixed(1)).join('/')} mm/s; fan 1x ${u['1x'].toFixed(1)} 2x ${u['2x'].toFixed(1)}; LO pump 1x ${m['1x'].toFixed(1)} 2x ${m['2x'].toFixed(1)}; ballast pump ${l['1x'].toFixed(1)}/${l['2x'].toFixed(1)}/${l['3x'].toFixed(1)}; SW pump bearing ${b.c.bpfo.toFixed(1)} overall ${b.overall.toFixed(1)} ${zoneOf(b.overall)}; failure after ${(fail.t / 3600 * 600).toFixed(0)} h: trip ${fail.trip}, stand-by on ${fail.stby}, SW ${fail.p} bar; after the overhaul ${after.v} mm/s ${after.z}` };
  });

test('B-65', 'Table 4-4 item 2.1.1 / 4.5 (provided in addition: fuel quality, compatibility and the change-over)', 'Fuel quality: the spot test of a paraffinic delivery, the sludge of the commingled settling tank and its effects at sea, the wax of a cold tank, the change-over thrown over against the one in steps',
  'In port set a paraffinic delivery and run the spot test with the tank it goes into at 50:50; bunker 150 m\u00b3 into the tank with the heel; transfer it into the settling tank that still holds the old stem and wait four hours; read the sediments. At sea with the blend in the service tank run an hour and read the filter, the pumps and the sludge tank. Cool a tank near its pour point and read the wax and the transfer. Throw the change-over valve over at full power and read the gradient and the pumps; change over in four steps at half power and read the same.',
  'The spot test rates 4 (incompatible) after its hour. The settling tank\u2019s blend passes the aged limit and alarms. At sea the auto filter clogs and the pumps begin to stick, the purifier shoots the sludge. The cold tank waxes and the transfer starves; heated through it clears. Thrown over, the gradient is far above 2 \u00b0C/min and pumps stick; in steps at half power it stays near the limit and nothing sticks.',
  'The fuel guidance that the industry issued for 0.50 % fuels is reproduced in the plant\u2019s behaviour, so the trainee learns the spot test, segregation and the slow change-over from consequences, not from a list.',
  () => {
    let sim = ic('inport'); let s = sim.s; sim.set('mec.loc', 'ecr', null); sim.fault('fq_incompat', 0.8); s.fo.bunkS.vol = 25; sim.run(2);
    fuelqAction(s, 'spot', { a: 'bunkS', b: 'new', ratio: 50 }); sim.run(3700); const spot = s.fq.test.log[0] ? s.fq.test.log[0].rating : 0;
    fuelqAction(s, 'bunker', { tank: 'bunkS', vol: 150, rate: 300 }); sim.run(1900); sim.valve('foBunkP', 0); sim.valve('foBunkS', 1); sim.motor('ftp', 'start'); sim.run(1800); sim.motor('ftp', 'stop'); sim.run(4 * 3600);
    const port = { spot, settSed: +s.fo.sett.sed.toFixed(3), al: !!(s.al.st['FQ-SETT'] && s.al.st['FQ-SETT'].a), mixed: s.fq.mixed ? s.fq.mixed.vol : -1 };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); sim.fault('fq_incompat', 0.8); s.fq.B = { ...stemOf(s) }; s.fo.sett.b = 0.35; s.fo.sett.sed = 0.22; s.fo.serv.b = 0.3; s.fo.serv.sed = 0.17; s.fq.loop.sed = 0.16; sim.run(2);
    const f0 = s.fo.filt, sl0 = s.fo.sludge; sim.run(3600); const sea = { filt: +(s.fo.filt - f0).toFixed(2), pumps: +[1, 2, 3, 4, 5, 6].reduce((a, k) => a + (s.f['fpw' + k] || 0), 0).toFixed(2), sludge: +(s.fo.sludge - sl0).toFixed(3) };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); sim.fault('fq_pour', 1); s.fq.B = { ...stemOf(s) }; s.fo.bunkS.b = 1; s.fo.bunkS.t = 42; sim.valve('stmBunk', 0); sim.run(2 * 3600);
    sim.valve('foBunkP', 0); sim.valve('foBunkS', 1); const v0 = s.fo.bunkS.vol; sim.motor('ftp', 'start'); sim.run(1800); const wax = { wax: +s.fo.bunkS.wax.toFixed(2), moved: +(v0 - s.fo.bunkS.vol).toFixed(1) };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); sim.set('fo.dgSel', 0, null); sim.run(5); sim.set('fo.sel', 1, null); let w1 = 0; for (let t = 0; t < 1200; t += 5) { sim.run(5); w1 = Math.max(w1, Math.abs(s.fo.dTdt)); } const thrown = { worst: +w1.toFixed(1), stuck: s.fq.nStick };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); sim.set('fo.dgSel', 0, null); sim.telegraph(7); sim.run(600); sim.valve('stmTrace', 0); let w2 = 0;
    for (const x of [0.25, 0.5, 0.75, 1]) { sim.set('fo.sel', x, null); for (let t = 0; t < 900; t += 5) { sim.run(5); w2 = Math.max(w2, Math.abs(s.fo.dTdt)); } if (s.fo.eng.temp < 90) sim.set('fo.sys.cool', 1, null); }
    sim.run(600); const steps = { worst: +w2.toFixed(1), stuck: s.fq.nStick, tEng: Math.round(s.fo.eng.temp), rpm: Math.round(Math.abs(s.me.rpm)) };
    const pass = port.spot >= 4 && port.settSed > FQ.tspLimit && port.al && sea.filt > 0.3 && sea.pumps > 0.1 && sea.sludge > 0.002 && wax.wax > 0.4 && wax.moved < 6 && thrown.worst > 4 && thrown.stuck >= 1 && steps.worst < 3.5 && steps.stuck === 0 && steps.tEng < 70 && steps.rpm > 50;
    return { pass: !!pass, obs: `in port: spot rating ${port.spot}, the new stem met ${port.mixed} m³ in the settling tank, sediment there ${port.settSed} % after 4 h (alarm ${port.al}); at sea on the blend for an hour: filter +${sea.filt}, pumps sticking ${sea.pumps}, sludge tank +${sea.sludge} m³; the cold tank: wax ${wax.wax}, ${wax.moved} m³ moved in half an hour; thrown over: ${thrown.worst} °C/min, ${thrown.stuck} pumps stuck; in steps: ${steps.worst} °C/min, ${steps.stuck} stuck, ${steps.tEng} °C at the engine, ${steps.rpm} rpm` };
  });

test('B-66', 'Table 4-4 item 2.1.1 (provided in addition: scrubber wash water against the IMO guidelines)', 'Scrubber wash water: open loop against the pH, PAH and turbidity criteria with the flow-normalised limit and the allowances; the port that prohibits it; the closed loop\u2019s bleed-off treated, retained and landed; the recorder',
  'At sea in open loop at full load read the discharge pH against the manual\u2019s limit, the PAH against the limit for the wash water per MWh, the turbidity and the ratio; foul the PAH monitor and read the allowance and the alarm after 15 minutes; set the port\u2019s prohibition and change to closed loop; treat the holding tank and read the effluent; fail the unit\u2019s filter and retain; land the residue in port; fail the recorder and read the gap.',
  'The pH is about 3 and above the manual\u2019s limit; PAH and turbidity within their limits; the fouled monitor runs the allowance down and alarms after it; the prohibition alarms in open loop and clears in closed loop; the effluent after treatment is within the limit, above it with the filter gone, and retained in zero discharge; the residue lands in port into the log; the recorder gap alarms after 10 minutes.',
  'The wash water criteria of the guidelines are reproduced as the plant\u2019s own readings, so the trainee operates the scrubber against them rather than against a checklist.',
  () => {
    const open = (sim) => { const s = sim.s; sim.set('fo.sel', 0, null); sim.valve('scrSea', 1); sim.valve('scrOvb', 1); sim.valve('scrRec', 0); if (!s.m.scrp1.on) sim.motor('scrp1', 'start'); if (!s.m.scrp2.on) sim.motor('scrp2', 'start'); sim.set('egc.mode', 'open', null); sim.run(30); sim.set('egc.damper', 1, null); };
    const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
    let sim = ic('sea'); let s = sim.s; sim.set('mec.loc', 'ecr', null); open(sim); sim.run(1500);
    const o = { pH: +s.ew.pHout.toFixed(2), lim: s.ew.pHlimit, pah: Math.round(s.ew.pahAvg), pahLim: Math.round(s.ew.pahLimit), turb: +s.ew.turbAvg.toFixed(1), ratio: +s.egc.ratio.toFixed(1), flow: +s.ew.flowRate.toFixed(1) };
    sim.fault('ew_pah_monitor', 1); sim.run(600); const a1 = al(s, 'EW-PAH'); sim.run(1500); const a2 = al(s, 'EW-PAH'); sim.fault('ew_pah_monitor', 0); sim.set('mt.req', 'start:ewpah', null); sim.run(900);
    egcwashAction(s, 'ban', 1); sim.run(120); const banOpen = al(s, 'EW-BAN');
    sim.set('egc.mode', 'closed', null); sim.valve('scrRec', 1); sim.valve('scrSea', 0); sim.valve('scrOvb', 0); if (!s.m.naohp.on) sim.motor('naohp', 'start'); sim.run(300); const banClosed = al(s, 'EW-BAN');
    s.egc.hold = 12; egcwashAction(s, 'botu', 1); sim.run(1800); const eff = { pah: Math.round(s.ew.botu.pah), ok: s.ew.pahAvg < s.ew.pahLimit, residue: +s.ew.residue.toFixed(2) };
    sim.fault('ew_botu', 1); sim.run(600); const bad = s.ew.pahAvg > s.ew.pahLimit; egcwashAction(s, 'zero', 1); sim.run(600); const retained = s.ew.discharging === 0 && !al(s, 'EW-PAH');
    const sim2 = ic('inport'); const q = sim2.s; q.ew.residue = 3.2; const landed = egcwashAction(q, 'land') === '' && q.ew.residue === 0 && /ashore/.test(q.ew.log[q.ew.log.length - 1].text);
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); open(sim); sim.run(600); sim.fault('ew_recorder', 1); sim.run(700); const gap = { min: Math.round(s.ew.gap / 60), al: al(s, 'EW-REC') };
    const pass = o.pH > o.lim && o.pH > 2.6 && o.pH < 3.6 && o.pah < o.pahLim && o.turb < 25 && o.ratio < 21.7 && !a1 && a2 && banOpen && !banClosed && eff.ok && eff.pah > 0 && bad && retained && landed && gap.min >= 10 && gap.al;
    return { pass: !!pass, obs: `open loop at full load: pH ${o.pH} against the manual\u2019s ${o.lim}, PAH ${o.pah} against ${o.pahLim} \u00b5g/l at ${o.flow} t/MWh, turbidity ${o.turb} FNU, ratio ${o.ratio}; fouled PAH monitor: alarm within 10 min ${a1}, after 35 min ${a2}; prohibition: alarm in open loop ${banOpen}, in closed loop ${banClosed}; effluent after treatment ${eff.pah} \u00b5g/l (within ${eff.ok}), residue ${eff.residue} m\u00b3; filter gone: above the limit ${bad}, retained in zero discharge ${retained}; landed in port ${landed}; recorder gap ${gap.min} min, alarm ${gap.al}` };
  });

test('B-67', 'Table 4-4 item 2.1.1 (provided in addition: the oil discharge monitoring and control system)', 'Slop tank decanting through the oil discharge monitor: the starting interlock, the rate from ppm, flow and speed, the interface and the automatic stop at 30 l/nm, the total at 1/30 000, the failures and the fail-safe, the regulation\u2019s conditions, the recorder and the Oil Record Book',
  'At sea try to open the overboard valve before the monitor is started; start it and read the sequence; decant at 200 m\u00b3/h and read the rate against ppm, flow and speed; run the tank down to the interface at 300 m\u00b3/h and read what the system does; preset the total near 1/30 000 and discharge; fail the sample, the speed and the power; set the ship inside 50 miles; make the book entry.',
  'The interlock refuses the valve; the sequence ends operational in about 90 s; the rate equals ppm \u00d7 flow / speed / 1000; at the interface the oil content climbs, the rate passes 30 l/nm and the valve closes with an alarm record; the total limit closes it for the voyage; each failure stops the discharge, the power failure by the fail-safe control with the total retained; inside 50 miles the discharge is unlawful and alarmed; the book entry carries the quantities and the place.',
  'The regulation and the monitor\u2019s specification are reproduced as the plant\u2019s own behaviour, so the trainee learns the interface, the rate and the conditions by decanting a tank.',
  () => {
    const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
    const ready = (sim) => { odmeAction(sim.s, 'start'); for (let t = 0; t < 200 && sim.s.od.mode !== 'on'; t += 2) sim.run(2); };
    let sim = ic('sea'); let s = sim.s; sim.set('mec.loc', 'ecr', null); const interlock = /interlock/.test(odmeAction(s, 'ovb', 1));
    odmeAction(s, 'start'); let tSeq = 0; while (tSeq < 300 && s.od.mode !== 'on') { sim.run(2); tSeq += 2; }
    odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(300); const r = { rate: +s.od.rate.toFixed(2), ppm: Math.round(s.od.ppm), flow: s.od.flow, kn: +s.od.speed.toFixed(1), calc: +((s.od.ppm * 1e-6 * s.od.flow * 1000) / s.od.speed).toFixed(2) };
    s.od.tank.vW = 50; odmeAction(s, 'pump', { on: 1, q: 300 }); sim.telegraph(7); sim.run(600); let t = 0; while (t < 3600 && s.od.ovb) { sim.run(10); t += 10; }
    const iface = { stopped: s.od.stopped, alarm: s.od.alarm, head: +waterHead(s.od.tank).toFixed(2), rec: s.od.rec.some((e) => e.why === 'alarm') };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); ready(sim); s.od.total = s.od.limitTotal - 0.05; odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(300); const total = { ovb: s.od.ovb, alarm: /total quantity/.test(s.od.alarm) };
    sim = ic('sea'); s = sim.s; sim.set('mec.loc', 'ecr', null); ready(sim); odmeAction(s, 'pump', { on: 1, q: 200 }); sim.run(10); odmeAction(s, 'ovb', 1); sim.run(120);
    sim.fault('od_sample', 1); sim.run(60); const fSample = !s.od.ovb && /sample/.test(s.od.fail); sim.fault('od_sample', 0); sim.run(60); odmeAction(s, 'reset'); odmeAction(s, 'ovb', 1); sim.run(60);
    sim.fault('od_speed', 1); sim.run(60); const fSpeed = !s.od.ovb && /speed/.test(s.od.fail); sim.fault('od_speed', 0); sim.run(60); odmeAction(s, 'reset'); odmeAction(s, 'ovb', 1); sim.run(60);
    const tot = s.od.total; sim.fault('od_power', 1); sim.run(30); const fPower = !s.od.ovb && Math.abs(s.od.total - tot) < 0.01; sim.fault('od_power', 0); sim.run(10); odmeAction(s, 'reset'); odmeAction(s, 'ovb', 1); sim.run(60);
    odmeAction(s, 'land', 30); sim.run(60); const illegal = s.od.legal === 0 && al(s, 'OD-ILLEGAL'); odmeAction(s, 'ovb', 0); odmeAction(s, 'orb'); const book = /m³ of water/.test(s.od.orb[s.od.orb.length - 1].text);
    const pass = interlock && tSeq >= 80 && tSeq <= 120 && Math.abs(r.rate - r.calc) < 0.05 && r.rate < 2 && iface.stopped === 1 && /above 30/.test(iface.alarm) && iface.head < OD.entrain.h && iface.rec && !total.ovb && total.alarm && fSample && fSpeed && fPower && illegal && book;
    return { pass: !!pass, obs: `interlock refused ${interlock}; operational after ${tSeq} s; rate ${r.rate} l/nm (${r.ppm} ppm, ${r.flow} m³/h, ${r.kn} kn; computed ${r.calc}); at the interface: stopped ${iface.stopped}, "${iface.alarm}", ${iface.head} m above the suction, alarm recorded ${iface.rec}; total limit: valve open ${total.ovb}, alarm ${total.alarm}; failures stop: sample ${fSample}, speed ${fSpeed}, power with the total retained ${fPower}; inside 50 nm unlawful ${illegal}; book entry ${book}` };
  });

test('B-68', 'Table 4-4 item 2.1.1 (provided in addition: the loading computer and the ballast exchange)', 'The loading computer and the ballast water exchange: the still-water curves in the laden and ballast conditions, the what-if of the steps, the heel of one side, the free surface, the draughts, the sequential fore peak to D-1, the flow-through wing tank to three volumes, the conditions and the record',
  'Read the laden curves; set the ballast condition and read them; check No.1 pair, No.2 pair and both pairs empty on the computer; empty one side only and read the heel; make four tanks slack and read GM; empty No.1 pair and read the forward draught; exchange the fore peak sequentially with both pumps and read the share of new water; pump three volumes through a full wing tank; make the record entry; bring the ship inside 200 nm while pumping.',
  'Laden sags inside the limits; ballast hogs inside; No.2 pair out comes near the bending limit; one side out heels more than 10 degrees; four slack tanks take about 2 m off GM; No.1 pair out puts the bow below the minimum; the fore peak is 95 % new after the sequence; the wing tank reaches three volumes through the overflow; the record names tanks, place, depth and stresses; inside 200 nm the exchange is alarmed.',
  'The guidelines\u2019 checks become numbers on the trainee\u2019s screen before each step, so the plan is made the way the management plan asks.',
  () => {
    const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
    const sim = ic('sea'); const s = sim.s; sim.set('mec.loc', 'ecr', null); sim.run(5); const laden = { sf: s.str.pctSF, bm: s.str.pctBM, hog: s.str.hog };
    s.bal.cargo = 0; for (const k in s.chy.v) s.chy.v[k] = 0; for (const t of BAL.tanks) { s.bal.t[t.id] = t.id === 'apt' ? 700 : t.cap; s.bal.ex[t.id] = 0; } s.env.hs = 1.5; sim.run(5); const ball = { sf: s.str.pctSF, bm: s.str.pctBM, hog: s.str.hog, gm: s.str.gm };
    strengthAction(s, 'whatifpair', { ids: ['w1p', 'w1s'], level: 0 }); const w1 = s.str.whatif.pctBM; strengthAction(s, 'whatifpair', { ids: ['w2p', 'w2s'], level: 0 }); const w2 = s.str.whatif.pctBM; strengthAction(s, 'whatifpair', { ids: ['w1p', 'w1s', 'w2p', 'w2s'], level: 0 }); const w12 = s.str.whatif.pctBM;
    s.bal.t.w1p = 0; sim.run(5); const heel = +s.bal.heel.toFixed(1); s.bal.t.w1p = 2500; s.bal.t.w1p = 1250; s.bal.t.w1s = 1250; s.bal.t.w2p = 1500; s.bal.t.w2s = 1500; sim.run(5); const slack = { fsc: s.str.fsc, gm: s.str.gm, n: s.str.bwe.slack.length };
    s.bal.t.w1p = 0; s.bal.t.w1s = 0; s.bal.t.w2p = 3000; s.bal.t.w2s = 3000; sim.run(70); const bow = { dF: s.str.dF, ok: s.str.fwdOk, al: al(s, 'ST-DRAFT') }; s.bal.t.w1p = 2500; s.bal.t.w1s = 2500; sim.run(5);
    const line = (tank, fill) => { for (const v of ['balSea', 'balDis', 'balSuc', 'balOvb', 'bal_fpt', 'bal_w1p', 'bal_w1s', 'bal_w2p', 'bal_w2s', 'bal_apt']) sim.valve(v, 0); sim.valve('balByp', 1); sim.valve('bal_' + tank, 1); if (fill) { sim.valve('balSea', 1); sim.valve('balDis', 1); } else { sim.valve('balSuc', 1); sim.valve('balOvb', 1); } if (!s.m.bap1.on) sim.motor('bap1', 'start'); if (!s.m.bap2.on) sim.motor('bap2', 'start'); };
    line('fpt', false); let t = 0; while (t < 8000 && s.bal.t.fpt > 30) { sim.run(30); t += 30; } line('fpt', true); t = 0; while (t < 9000 && s.bal.t.fpt < 1480) { sim.run(30); t += 30; } const seq = { ex: +(s.bal.ex.fpt * 100).toFixed(1), met: d1Of(s, 'fpt').met };
    strengthAction(s, 'method', 'flow'); line('w1p', true); t = 0; while (t < 24 * 3600 && s.str.bwe.thru.w1p < 3) { sim.run(120); t += 120; } const flow = { thru: +s.str.bwe.thru.w1p.toFixed(2), met: d1Of(s, 'w1p').met, ex: +(s.bal.ex.w1p * 100).toFixed(1), h: +(t / 3600).toFixed(1) };
    strengthAction(s, 'log'); const rec = /fpt/.test(s.str.bwe.log[0].text) && /260 nm/.test(s.str.bwe.log[0].text);
    strengthAction(s, 'land', 120); sim.run(90); const cond = al(s, 'BWE-COND'); sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop');
    const pass = laden.hog === 0 && laden.sf < 90 && laden.bm < 90 && ball.hog === 1 && ball.bm < 70 && ball.gm > 3 && w1 < 70 && w2 > 80 && w2 <= 100 && w12 > w1 && Math.abs(heel) > 10 && slack.fsc > 1.5 && slack.n === 4 && !bow.ok && bow.al && seq.ex >= 95 && seq.met && flow.thru >= 3 && flow.met && rec && cond;
    return { pass: !!pass, obs: `laden SF ${laden.sf} % BM ${laden.bm} % ${laden.hog ? 'hog' : 'sag'}; ballast SF ${ball.sf} % BM ${ball.bm} % ${ball.hog ? 'hog' : 'sag'}, GM ${ball.gm}; what-if BM: No.1 pair ${w1} %, No.2 pair ${w2} %, both ${w12} %; one side out heel ${heel}°; four slack: fsc ${slack.fsc} m, GM ${slack.gm}; No.1 pair out: dF ${bow.dF} m (alarm ${bow.al}); fore peak sequential ${seq.ex} % new (D-1 ${seq.met}); wing tank flow-through ${flow.thru} volumes in ${flow.h} h, ${flow.ex} % new (D-1 ${flow.met}); record ${rec}; inside 200 nm alarmed ${cond}` };
  });

test('B-69', 'Table 4-4 item 2.1.1 (provided in addition: crude oil washing)', 'Crude oil washing: the start conditional on the source, the heater, the rotation, the blanks and the inert gas condition; the machines\u2019 throughput at the supply pressure; the top and bottom wash and the residue; the stripping and the pool; the slop tank as the source; the generator trip and the interlock; the dips and the record',
  'Discharging in port with the generator on the deck main, empty COT 2P and try to start the wash before each check is made; make the checks and start; read the supply, the flow and the stripping; run the top wash and read the residue; switch the source to the slop tank and read its level; stop the stripping in the bottom wash and read the pool and the progress; trip the generator and read what the interlock does; restart it and resume; dip the tank and make the record.',
  'Each missing check refuses the start; with everything in place two machines take about 220 m\u00b3/h at 10 bar and the stripping keeps the bottom dry; the top wash takes about 40 min and brings the residue down; the slop tank as the source holds its level; without stripping a pool grows and the bottom wash slows; the trip stops the machines within two minutes and the restart is refused until the generator is back; the residue ends below 15 % with small dips and the record names the pressures, flows, oxygen and trim.',
  'The washing is taught as the rules describe it - the checks, the inert condition and the stripping - with the tank\u2019s residue and the pool as the measurable results.',
  () => {
    const sim = ic('inport'); const s = sim.s; sim.set('mec.loc', 'ecr', null);
    for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1);
    s.chy.v['2p'] = 250; s.chy.v['2s'] = 8500; s.bal.cargo = Object.values(s.chy.v).reduce((a, v) => a + v, 0) / CAP; sim.valve('chCool', 1); sim.valve('stmCargo', 0); if (!s.m.chp1.on) sim.motor('chp1', 'start'); if (!s.m.chp2.on) sim.motor('chp2', 'start'); sim.run(5); s.chy.sel['2p'] = 0; sim.set('env.cargoRate', 1500, null); s.od.tank.vW = 0; s.od.tank.vO = 60; sim.run(300);
    const refused = [/pump/.test(cowAction(s, 'start', '2p')), (cowAction(s, 'pump', { on: 1, pSet: 10 }), /rotation/.test(cowAction(s, 'start', '2p'))), (cowAction(s, 'rotcheck', '2p'), /blank/.test(cowAction(s, 'start', '2p')))];
    cowAction(s, 'blanks', 1); cowAction(s, 'strip', 1); sim.run(20); const started = cowAction(s, 'start', '2p') === ''; sim.run(60); const sup = { p: s.cw.pump.p, q: s.cw.pump.q, strip: +s.cw.strip.q.toFixed(0) };
    const rob0 = s.cw.tanks['2p'].rob; sim.run(2700); const top = { done: +s.cw.tanks['2p'].top.toFixed(2), rob: s.cw.tanks['2p'].rob };
    cowAction(s, 'source', 'slop'); const v1 = s.od.tank.vO; sim.run(600); const slopSteady = Math.abs(s.od.tank.vO - v1) < 5;
    cowAction(s, 'stage', { id: '2p', stage: 'bottom' }); cowAction(s, 'strip', 0); sim.run(600); const pool = +s.cw.tanks['2p'].pool.toFixed(0); const b0 = s.cw.tanks['2p'].bottom; sim.run(600); const dSlow = s.cw.tanks['2p'].bottom - b0; cowAction(s, 'strip', 1); let tDrain = 0; while (tDrain < 5400 && s.cw.tanks['2p'].pool > 2) { sim.run(60); tDrain += 60; } s.cw.tanks['2p'].bottom = 0.2; const b1 = s.cw.tanks['2p'].bottom; sim.run(600); const dFast = s.cw.tanks['2p'].bottom - b1;
    sim.fault('igg_flame', 1); let t = 0; while (t < 600 && s.cw.tanks['2p'].washing) { sim.run(10); t += 10; } const trip = { t, stopped: !s.cw.tanks['2p'].washing, refused: /inert gas/.test(cowAction(s, 'start', '2p')) };
    sim.fault('igg_flame', 0); sim.set('igg.cmd', 'reset', null); sim.run(5); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) if (!s.m[id].on) sim.motor(id, 'start'); sim.run(10); sim.set('igg.cmd', 'start', null); for (let k = 0; k < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); k += 2) sim.run(2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1); sim.run(120); const resumed = cowAction(s, 'start', '2p') === '';
    t = 0; while (t < 3600 && s.cw.tanks['2p'].bottom < 0.95) { sim.run(60); t += 60; } cowAction(s, 'stop'); cowAction(s, 'dip', '2p'); cowAction(s, 'log');
    const end = { res: +(residueShare(s, '2p') * 100).toFixed(0), dips: s.cw.tanks['2p'].dips, rec: /oxygen/.test(s.cw.log[0].text) && /dips/.test(s.cw.log[0].text) };
    const pass = refused.every(Boolean) && started && sup.p > 9 && sup.q > 200 && sup.q < 240 && sup.strip > 200 && top.done >= 0.95 && top.rob < 0.6 * rob0 && slopSteady && pool > 30 && dFast > 2 * dSlow && trip.stopped && trip.t <= 120 && trip.refused && resumed && end.res < 15 && end.dips && end.rec;
    return { pass: !!pass, obs: `starts refused for pump/rotation/blanks ${refused.join('/')}; started ${started}; supply ${sup.p} bar, ${sup.q} m³/h, stripping ${sup.strip}; top wash ${top.done} in 45 min, residue ${rob0} -> ${top.rob} m³; slop tank as source steady ${slopSteady}; no stripping: pool ${pool} m³, bottom progress ${dSlow.toFixed(2)} against ${dFast.toFixed(2)} once stripped (drained in ${tDrain / 60} min); generator trip: stopped ${trip.stopped} after ${trip.t} s, restart refused ${trip.refused}; resumed after the restart ${resumed}; residue left ${end.res} %, dips ${JSON.stringify(end.dips)}, record ${end.rec}` };
  });

test('B-70', 'Table 4-4 item 2.1.1 (provided in addition: the cargo tank atmosphere)', 'Inerting, purging and gas-freeing: the flammable envelope and the dilution line; the purge by displacement with the three levels; the main\u2019s pressure under the purge; the instruments and what the explosimeter reads without oxygen; the fans refused on a tank open to the main; the washed tank gas-freed; the unpurged tank passing through the flammable range',
  'After the discharge with the generator on the deck: purge COT 2P through the purge pipe and read the three levels after half an hour and at the end; read the three instruments at the bottom; isolate the tank and gas-free it with two fans, reading the levels after half an hour and at the end; put the fans on the unpurged COT 2S and watch its atmosphere.',
  'The envelope closes at the limiting oxygen; from 2 % hydrocarbon the dilution line passes under it; the purge fills the tank from the top and the bottom is the last to clear, in under four hours; the main holds its pressure with the generator at full capacity; the tankscope reads the vapour, the explosimeter nothing; the fans are refused with the inert gas valve open; the washed tank is gas-free in under five hours and the entry model agrees; the unpurged tank becomes flammable.',
  'The tank\u2019s atmosphere is taught as the rules and the industry guidance describe it, with the diagram as the measurable result.',
  () => {
    const sim = ic('inport'); const s = sim.s; sim.set('mec.loc', 'ecr', null);
    for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', 1.0, null); sim.valve('igDeck', 1);
    for (const k in s.chy.v) s.chy.v[k] = 250; s.bal.cargo = 0.025; sim.set('env.cargoRate', 0, null); s.cw.tanks['2p'].rob = 3; s.cw.tanks['2p'].rinse = 60;
    for (const k in s.ta.tanks) { const x = s.ta.tanks[k]; Object.assign(x.a, { o2: 3.2, co2: 12, hc: 18 }); Object.assign(x.b, x.a); x.va = 1; x.out = 'closed'; x.igv = 1; x.fans = 0; } s.ta.tanks['2p'].inv = 12; sim.run(60);
    const env = { nose: +(lflOf(TA.o2Lim + 0.01) - uflOf(TA.o2Lim + 0.01)).toFixed(2), safe2: dilutionSafe(3, 2), unsafe6: dilutionSafe(3, 6) };
    tankAtmAction(s, 'select', '2p'); tankAtmAction(s, 'out', 'purge'); tankAtmAction(s, 'purge', 1); sim.run(1800); const half = { top: +taSample(s, '2p', 0).hc.toFixed(2), bot: +taSample(s, '2p', 2).hc.toFixed(2), p: +s.igg.pDeck.toFixed(1) };
    let t = 1800; while (t < 5 * 3600 && !taPurged(s, '2p')) { sim.run(300); t += 300; } const tPurge = t / 3600; const inst = { scope: taReading(s, '2p', 2, 'scope'), explo: taReading(s, '2p', 2, 'explo'), o2: taReading(s, '2p', 2, 'o2') };
    const refused = /isolate/.test(tankAtmAction(s, 'fans', 2)); tankAtmAction(s, 'igv', 0); tankAtmAction(s, 'fans', 2); sim.run(1800); const r = [0, 2].map((k) => taSample(s, '2p', k)); const fansHalf = { o2Top: +r[0].o2.toFixed(1), o2Bot: +r[1].o2.toFixed(1), flam: s.ta.tanks['2p'].flam };
    t = 1800; while (t < 6 * 3600 && !taGasFree(s, '2p')) { sim.run(300); t += 300; } const tFree = t / 3600, ese = { o2: +s.ese.sp.cot1.o2.toFixed(1), lfl: +s.ese.sp.cot1.lfl.toFixed(2) };
    tankAtmAction(s, 'fans', 0); tankAtmAction(s, 'select', '2s'); tankAtmAction(s, 'igv', 0); tankAtmAction(s, 'out', 'purge'); tankAtmAction(s, 'fans', 2); let tf = 0; while (tf < 3 * 3600 && !s.ta.tanks['2s'].flam) { sim.run(120); tf += 120; } const unp = { flam: s.ta.tanks['2s'].flam, min: tf / 60 };
    const pass = env.nose < 0.05 && env.safe2 && !env.unsafe6 && half.top < 4 && half.bot > 14 && half.p > 2 && tPurge < 4 && Math.abs(inst.scope - 2) < 0.6 && inst.explo === 0 && inst.o2 < 5 && refused && fansHalf.o2Top > 15 && fansHalf.o2Bot < 8 && !fansHalf.flam && tFree < 5 && ese.o2 > 20.7 && ese.lfl < 1 && unp.flam === 1;
    return { pass: !!pass, obs: `envelope nose gap ${env.nose} %, dilution safe from 2 % ${env.safe2}, from 6 % ${env.unsafe6}; purge after 30 min top ${half.top} / bottom ${half.bot} % at ${half.p} kPa; purged in ${tPurge.toFixed(1)} h; instruments at the bottom: tankscope ${inst.scope} % vol, explosimeter ${inst.explo} % LFL, oxygen ${inst.o2} %; fans refused with the valve open ${refused}; fans 30 min: O2 top ${fansHalf.o2Top} / bottom ${fansHalf.o2Bot} %, flammable ${fansHalf.flam}; gas-free in ${tFree.toFixed(1)} h, entry model O2 ${ese.o2} % ${ese.lfl} % LFL; unpurged 2S flammable ${unp.flam} after ${unp.min} min` };
  });

test('B-71', 'Table 4-4 item 1.9 (fire detection and fire alarm system; provided in addition: the addressable panel)', 'The fire detection system: a nuisance smoke alarm, the two-minute general alarm, acknowledge and reset; a loop open circuit that keeps every detector and a wire-to-wire fault that loses three; the disconnection for hot work with the patrol and the timed restoration; a detector test in TEST mode; the change-over to the battery; a purifier room fire seen first by its smoke detector and passed to the fire model',
  'At sea: cooking smoke at the galley lobby detector, read the panel after 30 s and after 2 min, acknowledge, clear the smoke and reset; an open circuit then a short circuit on S2 and read which detectors are monitored; disconnect the workshop detectors for an hour, post the patrol, let the timer restore them; test a detector in TEST mode; trip the panel mains; start a purifier room fire and read the panel and the fire model.',
  'The galley detector alarms and after two minutes unacknowledged the general alarm sounds; acknowledged it stops; a reset with smoke is refused and without smoke clears; the open circuit is a fault with every detector identified, the short circuit cuts three out; the disconnected detectors ignore the welding and come back at the hour; the test shows and does not sound; the panel runs on its battery; the fire is seen within a minute and the fire model\u2019s zone follows.',
  'The detection system is taught as chapter 9 of the FSS Code describes it, with the panel\u2019s states and the fire model\u2019s zones as the measurable results.',
  () => {
    const sim = ic('sea'); const s = sim.s, x = s.fd; sim.set('mec.loc', 'ecr', null); sim.run(5);
    sim.fault('fd_galley', 1); let tA = 0; while (tA < 400 && x.det['S4-02'].st !== 1) { sim.run(5); tA += 5; } sim.run(5); const a30 = { st: x.det['S4-02'].st, fire: x.panel.fire, ga: x.panel.general }; sim.run(60); const ga120 = x.panel.general; sim.run(70); const ga150 = x.panel.general;
    const resetRefused = /still in alarm/.test(fireDetAction(s, 'reset')); fireDetAction(s, 'ack'); sim.run(5); const acked = x.det['S4-02'].ack === 1 && x.panel.newAlarm === 0;
    sim.fault('fd_galley', 0); sim.run(900); const resetOk = fireDetAction(s, 'reset') === '' && x.det['S4-02'].st === 0; sim.run(5); const gaStopped = x.panel.general === 0;
    sim.fault('fd_open', 1); sim.run(10); const open = { fault: x.panel.fault, fire: x.panel.fire, monitored: DETS.filter((d) => d.sec === 'S2' && x.det[d.id].st !== 4).length }; sim.fault('fd_open', 0); sim.fault('fd_short', 1); sim.run(10); const short = { lost: DETS.filter((d) => d.sec === 'S2' && x.det[d.id].st === 4).map((d) => d.n).join('/'), zone4: x.zone[4] }; sim.fault('fd_short', 0); sim.run(10);
    const n0 = x.nuisance; fireDetAction(s, 'iso', { id: 'S2-05', hours: 1 }); fireDetAction(s, 'iso', { id: 'S2-06', hours: 1 }); fireDetAction(s, 'patrol', 'S2'); sim.fault('fd_hotwork', 1); sim.run(1200); const hot = { fire: x.panel.fire, nuisance: x.nuisance - n0, iso: x.det['S2-05'].st }; sim.fault('fd_hotwork', 0); sim.run(2500); const restored = !x.det['S2-05'].iso && x.det['S2-05'].st === 0;
    fireDetAction(s, 'testmode', 1); fireDetAction(s, 'test', 'S2-07'); sim.run(5); const test = { shown: x.det['S2-07'].st, ga: x.panel.general }; sim.run(150); const testCleared = x.det['S2-07'].st === 0 && x.panel.general === 0; fireDetAction(s, 'testmode', 0);
    sim.fault('fd_power', 1); sim.run(30); const batt = { src: x.panel.src, working: !x.panel.dead }; sim.fault('fd_power', 0); fireDetAction(s, 'mains'); sim.run(30);
    sim.fault('fire_er', 1); let t = 0; while (t < 300 && x.det['S1-01'].st !== 1) { sim.run(5); t += 5; } const fire = { t, zone0: s.fire.zones[0], detect: s.fire.detect }; fireDetAction(s, 'ack'); const gaHand = fireDetAction(s, 'ga') === '' && x.panel.general === 1;
    const pass = a30.st === 1 && a30.fire === 1 && a30.ga === 0 && ga120 === 0 && ga150 === 1 && resetRefused && acked && resetOk && gaStopped && open.fault === 1 && open.fire === 0 && open.monitored === 9 && short.lost === '04/05/06' && short.zone4 === 2 && hot.fire === 0 && hot.nuisance === 0 && hot.iso === 3 && restored && test.shown === 1 && test.ga === 0 && testCleared && batt.src === 'battery' && batt.working && fire.t <= 60 && fire.zone0 === 1 && fire.detect === 1 && gaHand;
    return { pass: !!pass, obs: `galley alarm (after ${tA} s): state ${a30.st}, FIRE ${a30.fire}, general ${a30.ga}; general after 65 s ${ga120}, after 135 s ${ga150}; reset refused in smoke ${resetRefused}; acknowledged ${acked}; reset after the smoke ${resetOk}, general alarm stopped ${gaStopped}; open circuit: fault ${open.fault}, fire ${open.fire}, ${open.monitored} of 9 monitored; short circuit: lost ${short.lost}, workshop zone ${short.zone4}; hot work: FIRE ${hot.fire}, nuisance ${hot.nuisance}, state ${hot.iso}; restored by the timer ${restored}; test shown ${test.shown} without general alarm ${test.ga}, cleared ${testCleared}; mains tripped: ${batt.src}, working ${batt.working}; purifier room fire seen after ${fire.t} s, fire model zone ${fire.zone0}, detect ${fire.detect}; general alarm by hand ${gaHand}` };
  });

test('B-72', 'Table 4-4 item 1.1 (main engine; provided in addition: the cylinder condition)', 'Cylinder condition: the wear of the six units and its rate from the lubrication, the trend with the hours, a dry liner raising the rate, the scavenge port inspection with the calliper\u2019s zero error found and corrected, the grades, the piston overhaul and the running-in programme - the unit loaded too early scuffing, the unit run in on the programme bedding in',
  'At sea read the units; run an hour at the \u00d750 scale; cut the cylinder oil feed and read the rate; in port check the faulty calliper and read the inspection with and without the zero; overhaul unit 4 and run it at 76 % load, then another at SLOW with the load raised as the programme allows.',
  'Unit 4 stands at three quarters of the limit with C rings; the wear grows at the rate; the dry liner doubles it with the alarm; the faulty calliper reads 0.3 mm low and the zero check says so; the inspection grades unit 4 C; loaded too early the overhauled unit scuffs within two scaled hours; on the programme it completes its day without harm.',
  'The cylinder condition is taught as the makers\u2019 service practice describes it - inspection, grading, overhaul and running-in - with the wear and the rates as the measurable results.',
  () => {
    const sim = ic('sea'); const s = sim.s, x = s.cc; sim.set('mec.loc', 'ecr', null); sim.run(5);
    const start = { u4: +x.u[3].wear.toFixed(2), grade4: ringGrade(x.u[3]), rate: +x.u[0].rate.toFixed(3), limit: +wearLimit().toFixed(1) };
    const w0 = x.u[0].wear; cylCondAction(s, 'scale', 50); sim.run(3600); const grew = +(x.u[0].wear - w0).toFixed(4);
    sim.fault('cyl_lub_low', 1); sim.run(1800); const dry = { factor: +s.lo.cylW.toFixed(2), rate: +x.u[0].rate.toFixed(3), alarm: !!(s.al.st['CC-RATE'] && s.al.st['CC-RATE'].a) }; sim.fault('cyl_lub_low', 0);
    const simP = ic('inport'); const sp = simP.s, xp = sp.cc; simP.set('mec.loc', 'ecr', null); simP.set('mec.tgEngaged', 1, null); simP.fault('cc_calliper', 1); cylCondAction(sp, 'calzero'); const zeroFound = xp.calliperZeroed === 0; cylCondAction(sp, 'inspect'); const low = +(xp.u[0].insp.wear - xp.u[0].wear).toFixed(2); simP.fault('cc_calliper', 0); cylCondAction(sp, 'calzero'); cylCondAction(sp, 'inspect'); const insp = { err: +(xp.u[0].insp.wear - xp.u[0].wear).toFixed(2), grade4: xp.u[3].insp.ring, zeroed: xp.inspZeroed };
    overhaulDone(s, 3); s.lo.ri = 125; sim.run(600); const early = { alarm: !!(s.al.st['CC-RUNIN'] && s.al.st['CC-RUNIN'].a), scuffed: x.u[3].scuffed, viol: +x.u[3].runInViol.toFixed(1) };
    const sim2 = ic('sea'); const s2 = sim2.s, x2 = s2.cc; sim2.set('mec.loc', 'ecr', null); overhaulDone(s2, 3); cylCondAction(s2, 'scale', 50); s2.lo.ri = 125; sim2.telegraph(6); let t = 0; while (t < 4 * 3600 && x2.u[3].runIn < 1) { sim2.run(300); t += 300; const allow = runInLoadMax(x2.u[3].runIn); if (allow > 0.55 && s2.mec.ecrTg < 8) sim2.telegraph(8); else if (allow > 0.4 && s2.mec.ecrTg < 7) sim2.telegraph(7); } const prog = { done: +x2.u[3].runIn.toFixed(2), scuffed: x2.u[3].scuffed, viol: +x2.u[3].runInViol.toFixed(1), min: t / 60 };
    const pass = start.u4 > 2.4 && start.u4 < 0.8 * start.limit && start.grade4 === 'C' && start.rate > 0.03 && start.rate < 0.1 && grew > 0.001 && grew < 0.005 && dry.factor > 1.5 && dry.rate > 2 * CCY.rate0 && dry.alarm && zeroFound && Math.abs(low + 0.3) < 0.05 && Math.abs(insp.err) < 0.05 && insp.grade4 === 'C' && insp.zeroed === 1 && early.alarm && early.scuffed === 1 && prog.done >= 1 && !prog.scuffed && prog.viol < 1;
    return { pass: !!pass, obs: `unit 4 ${start.u4} mm of ${start.limit}, rings ${start.grade4}, rate ${start.rate} mm/kh; an hour at \u00d750: +${grew} mm; dry liner: factor ${dry.factor}, rate ${dry.rate}, alarm ${dry.alarm}; calliper zero error found ${zeroFound}, reads ${low} mm off; zeroed: error ${insp.err}, unit 4 ${insp.grade4}, marked zeroed ${insp.zeroed}; overhauled unit at 76 %: alarm ${early.alarm}, scuffed ${early.scuffed} after ${early.viol} h above; on the programme: done ${prog.done}, scuffed ${prog.scuffed}, above ${prog.viol} h, in ${prog.min} min at \u00d750` };
  });

test('B-73', 'Table 4-4 item 1.1 (main engine; provided in addition: the engine power limitation)', 'The engine power limitation: the limiter holding the power at 70 % of MCR, the release refused to an engineer and without the PIN, the release by the master with the record and the recorder, the reserve used, the reset with the notification and the confirmation, the limiter malfunction indicated',
  'At sea run ten minutes on the limit and read the power and the index cap; try the release as an engineer and without the PIN; release as the master, run ten minutes and read the power and the recorder; reset, read the record, wait an hour without notifying, then notify and confirm; fail the limiter module and read the indication.',
  'The power settles at the limited power with the index cap binding; the two refusals; released, the power returns to the service power and the recorder counts the minutes; reset, the record holds the reserve used and the alarm comes without the notification, clearing with it; the failed limiter lets the power climb with the limit in force and the indication comes.',
  'The power limitation is taught as the IMO guidelines describe it - who may release it, for what, and what is recorded and reported.',
  () => {
    const sim = ic('sea'); const s = sim.s, x = s.ep; sim.set('mec.loc', 'ecr', null); x.active = 1; sim.run(600);
    const lim = { p: x.pNow, cap: +x.limIdx.toFixed(1), binding: x.binding, rpm: +s.me.rpm.toFixed(0) };
    const refused = [/master/.test(eplAction(s, 'override', { by: 'engineer', reason: 'adverse weather', pin: EP.pin })), /PIN/.test(eplAction(s, 'override', { by: 'master', reason: 'adverse weather', pin: '1111' }))];
    const released = eplAction(s, 'override', { by: 'master', reason: 'adverse weather', pin: EP.pin }) === ''; sim.run(600); const un = { p: x.pNow, rec: x.rec.length, reserveMin: Math.round(x.reserveUsed / 60), entry: x.log.length === 1 && typeof x.log[0].bf === 'number' };
    eplAction(s, 'reset'); sim.run(3700); const after = { p: x.pNow, used: x.log[1] ? x.log[1].used : -1, alarm: !!(s.al.st['EPL-NOTIFY'] && s.al.st['EPL-NOTIFY'].a) }; eplAction(s, 'notify'); eplAction(s, 'confirm'); sim.run(2); const cleared = !(s.al.st['EPL-NOTIFY'] && s.al.st['EPL-NOTIFY'].a) && x.confirmed === 1;
    sim.fault('epl_limiter', 1); sim.run(400); const mal = { p: x.pNow, over: x.over, alarm: !!(s.al.st['EPL-OVER'] && s.al.st['EPL-OVER'].a) };
    const pass = Math.abs(lim.p - pLimKw()) < 0.03 * pLimKw() && lim.binding === 1 && lim.cap < 75 && refused.every(Boolean) && released && un.p > pLimKw() * 1.05 && un.rec >= 9 && un.reserveMin >= 9 && un.entry && after.p < pLimKw() * 1.03 && after.used >= 9 && after.alarm && cleared && mal.over === 1 && mal.alarm && mal.p > pLimKw() * 1.05;
    return { pass: !!pass, obs: `limited: ${lim.p} kW (limit ${pLimKw()}), cap ${lim.cap}, binding ${lim.binding}, ${lim.rpm} rpm; refused engineer ${refused[0]}, wrong PIN ${refused[1]}; released by the master ${released}: ${un.p} kW after 10 min, ${un.rec} recorder entries, reserve ${un.reserveMin} min, record entry ${un.entry}; reset: ${after.p} kW, reserve recorded ${after.used} min, notification alarm after an hour ${after.alarm}, cleared by notify and confirm ${cleared}; limiter failed: ${mal.p} kW, indication ${mal.over}, alarm ${mal.alarm}` };
  });

test('B-74', 'Table 4-4 item 1.3 (electrical plant; provided in addition: the high-voltage shore connection)', 'The shore connection in its order with each step refused out of turn, the shore energising after the loop is proven, the HV breaker, the synchronised transfer to the shore with the generator opened and no break, the overload trip and the loss, the restoration, the transfer back with a generator synchronised in the window',
  'Alongside: try the request before the loop, make the connection in order, request, close the HV breaker, transfer; read the transfer; restrict the capacity and load the ship beyond it; read the loss; bring a generator back and reconnect; open the window for the transfer back, synchronise a generator and read the end.',
  'Each step out of turn is refused; the shore energises 20 s after the request with the loop proven; the transfer passes the load in seconds with no blackout; the overload trips the shore and blacks the ship out, counted as a loss; the generator restores the board; the transfer back ends with the shore breaker open and the generator carrying the ship.',
  'The shore connection is taught as the usual high-voltage practice describes it, with the switchboard states as the measurable results.',
  () => {
    const sim = ic('inport'); const s = sim.s, x = s.hv; sim.set('mec.loc', 'ecr', null); sim.run(5); const bo0 = s.el.boCount;
    const refused = [/earthing|bond|pilot/.test(hvscAction(s, 'request')), (hvscAction(s, 'cable'), /earthing/.test(hvscAction(s, 'request'))), (hvscAction(s, 'earth'), /bond/.test(hvscAction(s, 'request'))), (hvscAction(s, 'bond'), /pilot/.test(hvscAction(s, 'request')))];
    hvscAction(s, 'pilot'); hvscAction(s, 'request'); sim.run(10); const notYet = !x.live; sim.run(15); const live = x.live === 1; hvscAction(s, 'hvcb'); sim.run(2); const avail = s.el.shore.avail;
    const p0 = s.el.bus.p; hvscAction(s, 'toshore'); sim.run(30); const tr = { mode: x.mode, gens: s.el.gen.filter((g) => g.cb).length, bo: s.el.boCount - bo0, p: +p0.toFixed(0) };
    const cap0 = HV.cap; HV.cap = 1400; sim.fault('hv_capacity', 1); sim.fault('el_extra_load', 1); let t = 0; while (t < 120 && s.el.shore.cb) { sim.run(5); t += 5; } const loss = { t, trip: x.trip, lost: x.lost, bo: s.el.boCount - bo0 }; sim.fault('el_extra_load', 0); sim.fault('hv_capacity', 0); HV.cap = cap0;
    const gb = (k) => { if (s.el.gen[k].phase !== 'run') { sim.gen(k, 'start'); let tt = 0; while (tt < 60 && !(s.el.gen[k].phase === 'run' && s.el.gen[k].v > 0.95)) { sim.run(2); tt += 2; } } if (s.el.bus.live) { sim.set(`el.gen.${k}.mode`, 'auto', null); sim.gen(k, 'sync'); let tt = 0; while (tt < 80 && !s.el.gen[k].cb) { sim.run(2); tt += 2; } } else { sim.gen(k, 'close'); sim.run(5); } };
    if (!s.el.gen.some((g) => g.cb)) gb(0); sim.run(30); const restored = s.el.bus.live && s.el.gen.some((g) => g.cb);
    if (!x.live) { hvscAction(s, 'request'); sim.run(25); } if (!x.hvcb) hvscAction(s, 'hvcb'); sim.run(2); hvscAction(s, 'toshore'); sim.run(40); const again = x.mode === 'shore';
    hvscAction(s, 'toship'); gb(0); sim.run(30); const back = { mode: x.mode, shoreCb: s.el.shore.cb, gens: s.el.gen.filter((g) => g.cb).length, live: s.el.bus.live };
    const pass = refused.every(Boolean) && notYet && live && avail === 1 && tr.mode === 'shore' && tr.gens === 0 && tr.bo === 0 && loss.lost === 1 && /overload/.test(loss.trip) && loss.bo === 1 && restored && again && back.mode === 'ship' && back.shoreCb === 0 && back.gens >= 1 && back.live;
    return { pass: !!pass, obs: `refused out of turn ${refused.join('/')}; not live after 10 s ${notYet}, live after 25 s ${live}, 440 V available ${avail}; transfer: mode ${tr.mode}, generators closed ${tr.gens}, blackouts ${tr.bo}, ${tr.p} kW passed; overload: tripped after ${loss.t} s (${loss.trip}), losses ${loss.lost}, blackouts ${loss.bo}; restored ${restored}; reconnected ${again}; back: mode ${back.mode}, shore breaker ${back.shoreCb}, generators ${back.gens}, board live ${back.live}` };
  });

test('B-75', 'Table 4-4 item 2.1.1 (auxiliary boiler; provided in addition: the survey of the boiler and of its safety devices)', 'Boiler survey: the hydrostatic test of the boiler full of water, the plates gauged and the allowable pressure, the safety valves set under steam, the accumulation of pressure, the low-water cut-off tripped by lowering the water',
  'In the dock, boiler cold: fill it to the vent, gag both safety valves, raise the test pressure by the pump and read the water pumped in for each bar; examine, hold ten minutes, have it accepted, release. Gauge the wasted plates. In port under steam: stop valve shut, high-pressure trip by-passed, dump valve isolated; read where each valve lifts with the other gagged; accumulation of pressure with both free at full firing; the same with a restricted valve. Lower the water with the burner firing until the cut-off trips; the same with the switch stuck.',
  'About 0.7 litre of water raises the closed boiler by one bar and the pump gives about 2 bar a minute; the pressure holds within the effect of the water\u2019s temperature; the test is accepted only after examination and ten minutes. Plates wasted to 10.9 mm lower the allowable pressure and with it the test pressure. The valves lift within 3 % of 8.6 and 8.7 bar; the accumulation stays below 9.9 bar for 15 minutes, a restricted valve fails it. The cut-off trips the burner at 15 % of the glass; the stuck switch does not, and the test reports it.',
  'The survey is taught with the physics that decide it: the stiffness of a boiler full of water, the steam the burner makes against the steam the valves pass, and the plate that carries the pressure.',
  () => {
    const until = (sm, c, max, step = 1) => { let q = 0; while (q < max && !c(sm.s)) { sm.run(step); q += step; } return c(sm.s) ? q : -1; }, act = (sm) => (op, arg) => boilerSurveyAction(sm.s, op, arg, (tx, k) => sm.log(tx, k));
    let sim = ic('dock'), s = sim.s, go = act(sim); const x0 = s.bv; sim.valve('blrFeedV', 0); go('attend'); go('fill'); until(sim, (q) => q.bv.hy.full === 1, 1500, 2); go('fill'); go('gag', 0); go('gag', 1); sim.valve('stmVent', 0); go('pump'); until(sim, (q) => q.bv.hy.p >= 5, 600); const m5 = s.stm.mw, t5 = s.t, p5 = x0.hy.p; until(sim, (q) => q.bv.hy.p >= 11.27, 900); go('pump');
    const hy = { lbar: +((s.stm.mw - m5) / (x0.hy.p - p5)).toFixed(2), rate: +((x0.hy.p - p5) / ((s.t - t5) / 60)).toFixed(2), early: /held for/.test(go('accept')) }; const pA = x0.hy.p, tA = s.stm.t; go('examine'); sim.run(610); hy.drift = +(x0.hy.p - pA).toFixed(2); hy.dT = +(s.stm.t - tA).toFixed(3); hy.accepted = go('accept') === '' && dueIn(s, 'hydro') > 4.9 * BV.hYear;
    sim = ic('dock'); s = sim.s; go = act(sim); s.mt.rate = 30; sim.fault('bv_thin', 1); sim.valve('blrFeedV', 0); s.stm.mw = 200; for (const id of ['bvopen', 'bvgaug']) { sim.set('mt.req', 'start:' + id); sim.run(2); until(sim, (q) => q.mt.hist.some((h) => h.id === id && h.res === 'done'), 900, 5); } const pl = { t: s.bv.tMin, p: s.bv.mawp, target: hydroTarget(s) };
    const steam = (bad) => { const sm = ic('inport'), z = sm.s, g = act(sm); sm.set('mec.loc', 'ecr', null); if (bad) sm.fault('bv_svcap', 1); sm.valve('stmMain', 0); g('attend'); g('tgauge'); g('bypass'); g('dump'); sm.set('stm.brn.auto', 0, null); return { sm, z, g }; };
    const a = steam(0); a.sm.set('stm.brn.manLoad', 0.5, null); a.g('gag', 1); until(a.sm, (q) => q.bv.sv[0].pop > 0, 1200); a.sm.set('stm.brn.sw', 0, null); until(a.sm, (q) => q.stm.p < 8.3, 900); a.g('gag', 1); a.g('gag', 0); a.sm.set('stm.brn.sw', 1, null); until(a.sm, (q) => q.bv.sv[1].pop > 0, 1500); a.g('gag', 0); until(a.sm, (q) => q.stm.brn.state === 'fire', 300); a.sm.set('stm.brn.manLoad', 1, null); a.g('accum'); until(a.sm, (q) => !q.bv.acc.on, 1500, 2);
    const sv = { lift: a.z.bv.sv.map((v) => v.pop), acc: a.z.bv.acc.res, pMax: +a.z.bv.acc.pMax.toFixed(2), sealed: a.g('seal') === '' }; const b = steam(1); b.sm.set('stm.brn.manLoad', 1, null); until(b.sm, (q) => q.stm.brn.load > 0.94, 200); b.g('accum'); const tb = until(b.sm, (q) => !q.bv.acc.on, 1500); sv.bad = b.z.bv.acc.res; sv.tBad = tb;
    const low = (bad) => { const sm = ic('inport'), z = sm.s, g = act(sm); if (bad) sm.fault('bv_lwl', 1); g('lwltest'); sm.valve('blrFeedV', 0); sm.valve('blrBlow', 1); until(sm, (q) => !q.bv.lw.on, 1800, 2); return { res: z.bv.lw.res, lvl: +z.bv.lw.lvl.toFixed(0), state: z.stm.brn.state }; }; const l0 = low(0), l1 = low(1);
    const pass = hy.lbar > 0.65 && hy.lbar < 0.8 && hy.rate > 1.6 && hy.rate < 2.6 && hy.early && Math.abs(hy.drift - hy.dT * 2.3) < 0.1 && hy.accepted && Math.abs(pl.t - 10.9) < 0.06 && Math.abs(pl.p - 8.4) < 0.01 && Math.abs(pl.target - 10.5) < 0.01 && Math.abs(sv.lift[0] - 8.6) < 0.26 && Math.abs(sv.lift[1] - 8.7) < 0.26 && /^passed/.test(sv.acc) && sv.pMax < 9.9 && sv.sealed && /^FAILED/.test(sv.bad) && /^passed/.test(l0.res) && Math.abs(l0.lvl - 15) < 2 && /^FAILED/.test(l1.res) && l1.state === 'fire';
    return { pass: !!pass, obs: `hydrostatic test: ${hy.lbar} kg of water for one bar, ${hy.rate} bar/min; acceptance refused before the holding time ${hy.early}; in 10 min ${hy.drift} bar with ${hy.dT} K; accepted ${hy.accepted}; plates ${pl.t} mm: allowable pressure ${pl.p} bar, test pressure ${pl.target} bar; valves lift at ${sv.lift.join(' and ')} bar, accumulation at most ${sv.pMax} bar, sealed ${sv.sealed}; restricted valve: ${sv.bad} (${sv.tBad} s in all); low water: ${l0.res}; stuck switch: ${l1.res}` };
  });

test('B-76', 'Table 4-4 (closed-circuit television of the engine room and the funnel: an item of class A only, provided in addition)', 'Visible smoke of the funnel and the cameras: the boiler starved of air, the minutes of the rule, the white plume of the scrubber, soot blowing, the camera in smoke, blackout and flooding',
  'In port in waters with a 20 % rule let the air damper linkage of the boiler slip; read the opacity, the readings and the minutes used, give more air, take it back until the rule is broken. At sea on a cold morning read the funnel with the scrubber in service, blow soot, by-pass the scrubber and blow soot again. Light a fire in the purifier room and read what its camera sees; make both switchboards dead; open a sea water pipe; let the network switch fail.',
  'About half the light is lost across the boiler\u2019s outlet and the readings follow in steps of 5 %; with more air the funnel is clear within a minute; the fourth minute above 20 % breaks the rule. The white plume of the scrubber is long and is not counted; blowing soot uses minutes only with the scrubber by-passed. The alarm of the space puts its camera on the screen; walls are seen up to 3 / K, lamps up to 8 / K; without light the picture is infrared and the battery carries the cameras; the water stands in the picture of the bilge camera; without the switch there is no picture.',
  'The smoke is worked out from the smoke numbers of the sources by published relations (docs/reference-data.md), read as the United States\u2019 EPA reads it and judged by the rule of the State of Alaska as an example of a coastal limit. The pictures are drawn from the state of the simulation.',
  () => {
    let sim = ic('inport'), s = sim.s, x = s.fu; s.env.smz = 1; sim.run(30); sim.fault('blr_damper', 0.8); sim.run(60); const a = { op: Math.round(x.op), rd: x.obs, src: x.src, o2: +s.stm.cmb.o2.toFixed(1) }; sim.set('stm.cmb.trim', 1, null); sim.run(60); const c = { op: Math.round(x.op), used: x.over, left: minutesLeft(s), viol: x.viol }; sim.set('stm.cmb.trim', 0, null); let t = 0; while (!x.viol && t < 900) { sim.run(5); t += 5; } const v = { used: x.over, al: !!(s.al.st['FUN-RULE'] || {}).a || s.al.n > 0, rec: plumeAction(s, 'record') === '' && /boiler/.test(x.log.at(-1).text) };
    sim = ic('sea'); s = sim.s; x = s.fu; s.env.smz = 1; s.env.tAir = 4; s.env.rh = 90; sim.run(60); const w = { kind: x.white.kind, to: Math.round(x.white.to), rd: x.obs }; const blow = () => { s.stm.ege.dry = 0.35; sim.set('stm.sootBlow', 60, null); const o = x.over; sim.run(240); return +(x.over - o).toFixed(2); }; const b1 = blow(); sim.set('egc.damper', 0, null); sim.run(120); const b2 = blow();
    sim = ic('sea'); s = sim.s; s.cam.sel = 'sgr'; sim.fault('fire_er', 1); let tc = 0; while (s.cam.sel !== 'pur' && tc < 120) { sim.run(1); tc++; } sim.run(240); const f = camView(s, 'pur'); s.el.bus.live = 0; s.el.esb.live = 0; const d = camView(s, 'dg');
    sim = ic('sea'); s = sim.s; sim.fault('fld_swpipe', 1); let tw = 0; while (camView(s, 'blg').water < 0.2 && tw < 1800) { sim.run(5); tw += 5; } const fl = { t: tw, z: +camView(s, 'blg').water.toFixed(2), called: s.cam.seen.blg > 0 }; sim.fault('cam_net', 1); sim.run(1); const net = CAMS.every((k) => camView(s, k.id).sig);
    const pass = a.src === 'blr' && a.op > 40 && a.op < 60 && Math.abs(a.rd - a.op) <= 5 && a.o2 < 1 && c.op < 10 && !c.viol && v.used > 3 && v.used < 3.6 && v.al && v.rec && w.kind === 'attached' && w.to > 30 && w.rd <= 5 && b1 === 0 && b2 >= 0.5 && b2 <= 3 && tc > 10 && tc < 60 && f.vis < 4 && Math.abs(f.visLamp / f.vis - 8 / 3) < 0.01 && d.ir && !d.sig && fl.z >= 0.2 && fl.called && net;
    return { pass: !!pass, obs: `boiler short of air: oxygen ${a.o2} %, opacity ${a.op} %, read ${a.rd} %; more air: ${c.op} %, ${f2(c.used)} minutes used, ${f2(c.left)} left; without it the rule broken at ${f2(v.used)} minutes, recorded; scrubber in cold air: ${w.kind} white plume of ${w.to} m, read ${w.rd} %; soot blowing: ${f2(b1)} minutes with the scrubber, ${f2(b2)} by-passed; fire: camera called after ${tc} s, later walls seen to ${f1(f.vis)} m, lamps to ${f1(f.visLamp)} m; boards dead: ${d.ir ? 'infrared' : 'no'} picture on the battery; flooding: ${fl.z} m in the picture after ${fl.t} s; network switch failed: ${net ? 'no picture' : 'pictures'}` };
  });

// ------------------------------------------------------------------ Table 4-5 operating environment
test('B-77', 'Table 4-3 item 1.1.2; Table 4-4 item 2.1.1', 'Medium-speed engine and controllable-pitch propeller against published figures and against their own balances',
  'Run the model of one engine alone at 720 r/min on distillate fuel at 25 °C with 100, 85, 75, 50 and 25 % load until it is steady; compare it with the tables of a public project guide for a nine-cylinder engine of the same rating. Compare thrust and torque of the blades at eleven points with the published polynomials of the B-series. Sail the second ship for a quarter of an hour at sea speed and compare the power of the engines with that of the propeller and the losses of the gear, and the thrust with the resistance of the hull.',
  'Engine: fuel consumption within 4 %, charge air pressure within 10 %, air consumption within 12 %, exhaust gas behind the turbine within 40 K of the tables; work, cooling, oil, radiation and exhaust together within 1.5 % of the heat of the fuel. Blades: thrust and torque within 4 % of the series. Ship: power and thrust in balance within 1 %, and no alarm.',
  'Physical realism can only be shown against figures that do not come from the simulator. The tolerances are those of an engine of another make year and of a propeller that is turned away from the pitch it was made for; the balances must close in every model.',
  () => {
    const R = GUIDE.map((g) => [g, onBed(g[0])]), big = (i, f) => Math.max(...R.filter(([g]) => g[i]).map(([g, e]) => Math.abs(100 * (f(e) / g[i] - 1)))), fuel = big(1, (e) => e.sfoc), air = big(2, (e) => e.pc), per = big(4, airPer), gas = Math.max(...R.filter(([g]) => g[5]).map(([g, e]) => Math.abs(e.tto - g[5]))), heat = Math.max(...R.slice(0, 4).map(([, e]) => Math.abs(heatLeft(e))));
    const dev = bladeDeviation(), kt = Math.max(...dev.map((d) => Math.abs(d[0]))), kq = Math.max(...dev.map((d) => Math.abs(d[1])));
    const x = moon('mssea'), { sim, s } = x; sim.run(900); const shaft = s.ms.e.reduce((a, e) => a + e.pe, 0), prop = s.ms.cpp.Q * 2 * Math.PI * s.ms.g.n, left = 100 * ((prop + s.ms.g.loss) / shaft - 1), hf = hullFactors(s), v = s.ship.kn * 0.514444, res = SHIP.kR * v * v * (1 + hf.sea + hf.foul) * hf.draft * (1 + hf.trim), thr = 100 * (s.ship.thrust * (1 - SHIP.t) / res - 1);
    return { pass: fuel <= 4 && air <= 10 && per <= 12 && gas <= 40 && heat <= 1.5 && kt <= 4 && kq <= 4 && Math.abs(left) < 1 && Math.abs(thr) < 1 && !Object.keys(x.al).length,
      obs: `engine: fuel ${R.map(([g, e]) => `${f1(e.sfoc)}/${g[1]}`).join(', ')} g/kWh, largest deviation ${f1(fuel)} %; charge air ${f1(air)} %, air consumption ${f1(per)} %, exhaust ${f0(gas)} K; heat not accounted for ${f2(heat)} %. Blades: thrust ${f1(kt)} %, torque ${f1(kq)} %. Ship at ${f1(s.ship.kn)} kn: engines ${f0(shaft / 1e3)} kW, propeller ${f0(prop / 1e3)} and gear ${f0(s.ms.g.loss / 1e3)} kW (${f2(Math.abs(left))} %), thrust ${f0(s.ship.thrust * (1 - SHIP.t) / 1e3)} kN against ${f0(res / 1e3)} kN (${f2(Math.abs(thr))} %); ${Object.keys(x.al).length} alarms` };
  });

test('B-78', 'Table 4-3 item 1.1.2; Table 4-4 items 2.1.1 and 2.1.5', 'Medium-speed plant: a main bearing that runs hot, the engine taken off, repaired under its permit and put back while the other one carries the ship',
  'Full away at sea let a main bearing of engine 2 be damaged. Note the temperatures of its bearings, the oil mist and the alarms. Apply for the work in the crankcase while the engine runs. At the alarm stop the engine (its clutch opens), engage the turning gear, shut its fuel and stop its oil pumps, and apply again while it is hot. When twenty minutes are over do the work; put everything back, start the engine and clutch it in. On a second plant leave the same damage alone.',
  'One bearing leaves the others by more than 8 K, and its alarm comes before that of the oil mist and before any shut-down. The work is refused on the running and on the hot engine with the reason. The ship sails on with the other engine at more than 11 kn. After the work the bearing is within 3 K of those of the other engine, both engines carry the same load and nothing of this engine is in alarm. Left alone the damage ends in the shut-down of the engine.',
  'This is the reason for which ships of this type have two engines, and the order of the signs is what a watch-keeper has to know: a bearing temperature leaves time, oil mist does not.',
  () => {
    const x = moon('mssea'), { sim, s, P, h, al } = x; s.mt.rate = 60; sim.run(5); const why = () => { sim.set('mt.req', 'start:ms2crank', 'Permit to work signed'); sim.run(2); const on = s.mt.jobs.some((j) => j.id === 'ms2crank'); return on ? '' : (s.log.filter((l) => /^MAINT .*not started/.test(l.x)).pop() || { x: 'no reason' }).x.replace(/^MAINT +/, ''); };
    const no1 = why(); sim.fault('ms2_brg', 1); until(sim, () => alarm(s, 'M2-BRG-TH'), 900, 1); const tA = al['M2-BRG-TH'] - 7, b = s.ms.e[1].brg, top = Math.max(...b), rest = b.filter((v) => v !== top), lift = top - rest.reduce((p, q) => p + q, 0) / rest.length, mistThen = alarm(s, 'M2-OMH') || alarm(s, 'M2-SD');
    sim.run(10); sim.ack(); P('stop', 2); until(sim, () => s.ms.c.e[1].ph === 'stop' && s.ms.e[1].rpm < 0.5, 600, 2); h.isolate(2); h.oilOff(2); sim.run(10); const no2 = why(); until(sim, () => s.ms.e[1].still > 1230, 1600, 5); const kn = s.ship.kn, sd = 'M2-SD' in al; h.job('ms2crank'); h.restore(2); until(sim, () => s.ms.c.e[1].ready, 1800, 5); h.start(2); sim.run(70); h.inn(2); sim.run(1800);
    const [l1, l2] = s.ms.e.map((e) => e.load), dT = Math.max(...s.ms.e[1].brg) - Math.max(...s.ms.e[0].brg), left = Object.entries(s.al.st).filter(([k, v]) => v.a && /^M2-/.test(k)).map(([k]) => k);
    const y = moon('mssea'); y.sim.run(5); y.sim.fault('ms2_brg', 1); until(y.sim, () => 'M2-SD' in y.al, 2400, 2); const tS = y.al['M2-SD'] - 5, order = y.al['M2-BRG-TH'] < (y.al['M2-OMH'] ?? 1e9) && y.al['M2-BRG-TH'] < tS + 5;
    return { pass: lift > 8 && !mistThen && !!no1 && !!no2 && !sd && kn > 11 && !s.f.ms2_brg && Math.abs(dT) < 3 && Math.abs(l1 - l2) < 3 && !left.length && order && tS > tA,
      obs: `alarm after ${f1(tA / 60)} min with the bearing ${f0(top)} °C, ${f0(lift)} K above the others, ${mistThen ? 'OIL MIST ALREADY' : 'no oil mist yet'}; running: "${no1 || 'WORK STARTED'}"; hot: "${no2 || 'WORK STARTED'}"; ${f1(kn)} kn on engine 1; after the work ${f1(Math.abs(dT))} K beside the other engine, loads ${f0(l1)} and ${f0(l2)} %${left.length ? ', standing ' + left.join(' ') : ', nothing in alarm'}; left alone: bearing ${f1((y.al['M2-BRG-TH'] - 5) / 60)} min, oil mist ${y.al['M2-OMH'] ? f1((y.al['M2-OMH'] - 5) / 60) + ' min' : 'none'}, shut-down ${f1(tS / 60)} min` };
  });

test('B-04', 'Table 4-4 item 2.1.1 (provided in addition: fuel and carbon account, hull and propeller reference)', 'Speed, trim and hull condition on the propeller load; fuel account and carbon intensity',
  'At NAV. FULL keep the fuel account for half an hour and compare it with the tank contents. Reduce to 100 rpm and wait for steady speed. Fill the fore peak to 900 m³ (about one metre by the head). Empty it again and set 50 % hull fouling.',
  'Fuel counted at the consumers agrees with the fall of the tank contents within 3 %, CO2 follows with 3.114 and 3.206 t/t. At 100 rpm the fuel per mile is at least 15 % lower and the ship still lies on her clean-ship curve within 1 %; the carbon intensity improves by a rating. The trim by the head costs about 2 % of resistance. The fouled hull shows as more than 10 % power for the speed with a higher slip.',
  'The propeller load is the link between ship and engine: the same hull and propeller equations give the load diagram, the speed and the consumption, so the energy indicators must be consistent with the plant.',
  () => {
    const sim = ic('sea'), s = sim.s, mass = () => { const r = fuelOnBoard(s); return (r.hfo + r.mdo) * 1000 + s.fo.sludge * 950; };
    sim.run(60); const m0 = mass(), q0 = fuelSums(s.voy).all; sim.run(1800);
    const burned = fuelSums(s.voy).all - q0, drawn = m0 - mass(), q = fuelSums(s.voy), co2 = Math.abs(s.voy.co2 - (q.hfo * 3.114 + q.mdo * 3.206)) < 1;
    const a = { nm: s.voy.perNm, aer: s.voy.aer, r: ciiRating(s.voy.aer, s.voy.year), ex: s.voy.pEx, slip: s.ship.slip, kn: s.ship.kn };
    sim.set('mec.fine', -12, 'Speed fine setting'); sim.run(2400);
    const b = { nm: s.voy.perNm, aer: s.voy.aer, r: ciiRating(s.voy.aer, s.voy.year), ex: s.voy.pEx, kn: s.ship.kn, st: s.voy.steady };
    sim.set('bal.t.fpt', 900, null); sim.run(1500); const tr = { d: s.bal.trim - trimOpt(s.bal.draft), c: hullFactors(s).trim * 100, ex: s.voy.pEx, kn: s.ship.kn };
    sim.set('bal.t.fpt', 60, null); sim.fault('hull_foul', 0.5); sim.run(1500); const fo = { ex: s.voy.pEx, loss: s.voy.sLoss, slip: s.ship.slip };
    const pass = Math.abs(burned / drawn - 1) < 0.03 && co2 && Math.abs(a.ex) < 1 && b.nm < 0.85 * a.nm && b.st === 1 && Math.abs(b.ex) < 1 && b.r < a.r && Math.abs(tr.d) > 0.9 && tr.c > 1.6 && tr.c < 3 && tr.ex > 1.5 && tr.kn < b.kn && fo.ex > 10 && fo.loss < -3 && fo.slip > a.slip + 2;
    return { pass, obs: `${f1(burned)} kg counted, ${f1(drawn)} kg out of the tanks in 30 min; ${f1(a.kn)} kn: ${f1(a.nm)} kg/nm, AER ${f2(a.aer)} (${a.r}), ${f1(a.ex)} % off the clean-ship curve; ${f1(b.kn)} kn at 100 rpm: ${f1(b.nm)} kg/nm, AER ${f2(b.aer)} (${b.r}), ${f1(b.ex)} %; ${f2(Math.abs(tr.d))} m from the best trim: +${f1(tr.c)} % resistance, +${f1(tr.ex)} % power; fouled hull: +${f1(fo.ex)} % power, speed ${f1(fo.loss)} %, slip ${f1(a.slip)} → ${f1(fo.slip)} %` };
  });

test('B-05', 'Table 4-4 item 2.1.1 (provided in addition: maintenance and repair under a permit to work)', 'Isolation of machinery, repair work and return to service',
  'At NAV. FULL set a blocked low sea chest strainer (80 %). Ask for the permit of the strainer job with the low suction still open. Change over to the high sea chest, shut the low suction and start the work. Open the low suction valve during the work. Shut it, start the job again and let it finish; change back to the low sea chest, stop the stand-by pump that started on the low pressure and select it stand-by again. Stop the engine by telegraph and try to engage the turning gear at once.',
  'The permit is refused while the strainer is in use. With the suction changed over the work starts and takes 0.7 h of work on the time scale chosen. Opening the valve during the work is recorded as a broken permit: the crew is withdrawn and the defect stays. The finished job removes the blockage and the sea water pressure on the low suction is normal again. Running hours advance with the machines in service only. The turning gear does not engage while the propeller turns the shaft.',
  'Safe isolation before work and the return to service belong to the routine of the watch. A repair must act on the same plant model as the malfunction, so that the result can be verified on the instruments.',
  () => {
    const sim = ic('sea'), s = sim.s, ask = () => { sim.set('mt.req', 'start:strlow', 'Permit to work signed'); sim.run(1); return s.mt.jobs.length === 1; };
    const h0 = s.mt.h.me, hp = s.mt.h.php, pN = s.sw.p;
    sim.fault('sw_str_low', 0.8); sim.run(120); const pF = s.sw.p;
    const refused = !ask();
    sim.valve('swHigh', 1); sim.valve('swLow', 0); sim.run(10); const started = ask();
    sim.run(120); sim.valve('swLow', 1); sim.run(3); const broken = s.mt.unsafe === 1 && s.mt.jobs.length === 0 && !!s.f.sw_str_low;
    sim.valve('swLow', 0); sim.run(3); ask(); const t0 = s.t; while (s.mt.jobs.length && s.t - t0 < 900) sim.run(1); const took = s.t - t0;
    sim.valve('swLow', 1); sim.valve('swHigh', 0); const sb = s.m.swp1.on && s.m.swp2.on; if (sb) { sim.motor('swp2', 'stop'); sim.motor('swp2', 'stby'); } sim.run(120); const pR = s.sw.p;
    sim.bridge(4); sim.telegraph(4); sim.run(90); sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(1);
    const tg = !s.mec.tgEngaged && Math.abs(s.me.rpm) > 5;
    const pass = sb && refused && started && broken && Math.abs(took - 420) < 5 && !s.f.sw_str_low && Math.abs(pR - pN) < 0.1 && pF < pN - 1 && s.mt.h.me > h0 + 0.15 && s.mt.h.php === hp && tg;
    return { pass, obs: `stand-by pump ${sb ? 'started' : 'did NOT start'} on the blocked strainer; permit ${refused ? 'refused' : 'NOT refused'} with the strainer in use, ${started ? 'issued' : 'NOT issued'} after the change-over; valve opened during the work: ${broken ? 'permit broken, crew withdrawn, defect remains' : 'NOT detected'}; job finished in ${Math.round(took)} s; sea water pressure ${f2(pN)} bar clean, ${f2(pF)} bar blocked, ${f2(pR)} bar after the work; main engine counter +${f2(s.mt.h.me - h0)} h, stopped preheating pump +${f2(s.mt.h.php - hp)} h; turning gear ${tg ? 'refused' : 'NOT refused'} at ${f1(Math.abs(s.me.rpm))} rpm` };
  });

test('B-06', 'Table 4-4 item 2.1.1 (provided in addition: water treatment, laboratory tests and fuel cleanliness)', 'Condition of boiler water, condensate and fuel found by sampling and corrected by the watch',
  'At NAV. FULL test the boiler water and the condensate. Set a leaking tube of the dump condenser (80 %) and wait for the salinity alarm; test the condensate again. Find consumers for the surplus steam so that the dump valve shuts, have the tube plugged under a permit and drain and refill the hotwell during the work. Test the boiler water, blow down for 30 minutes and test again; dose 4 kg of alkalinity product and test once more. Then set contaminated bunkers (80 %), wait one hour and take samples from the settling tank and after the purifiers at full throughput and, with both purifiers in parallel, at 1.1 m³/h.',
  'The tests take three minutes and return the values of the model with the resolution of a test kit. The leak raises the chlorides of the condensate above the alarm limit within three minutes and those of the boiler within the hour, while alkalinity and phosphate fall. After the repair the condensate is clean again; blowing down lowers the chlorides, dosing raises the alkalinity by about 5 ppm per kg. The purifiers let about 30 % of the cat fines through at full throughput and about 15 % at the reduced throughput.',
  'Water treatment and the cleaning of the fuel are routine duties of the watch whose results cannot be read from an instrument. The contamination must act through the same mass balances as the treatment, so that cause, test result and corrective action agree.',
  () => {
    const sim = ic('sea'), s = sim.s, b = s.chem.blr;
    const lab = (id) => { sim.set('chem.req', 'test:' + id, 'Sample for the laboratory'); sim.run(183); return s.chem.res.filter((r) => r.id === id).at(-1).v; };
    const b0 = lab('blr'), h0 = lab('hw');
    sim.fault('cond_leak', 0.8); let tAl = 0; while (!(s.al.st['BLR-SAL'] && s.al.st['BLR-SAL'].a) && tAl < 600) { sim.run(1); tAl++; }
    sim.run(1800); const h1 = lab('hw'), b1 = lab('blr');
    sim.set('fo.spBunk', 60, 'Bunker tanks temperature set-point'); sim.set('fo.spSett', 85, 'Settling tank temperature set-point'); let n = 0; while (s.stm.dump > 0 && n++ < 900) sim.run(1);
    sim.set('mt.req', 'start:condleak', 'Permit to work signed'); sim.run(2);
    for (let i = 0; i < 3; i++) { sim.valve('hwDrain', 1); n = 0; while (s.stm.hw.level > 0.25 && n++ < 600) sim.run(1); sim.valve('hwDrain', 0); n = 0; while (s.stm.hw.level < 0.48 && n++ < 600) sim.run(1); }
    n = 0; while (s.mt.jobs.length && n++ < 2400) sim.run(1);
    sim.set('fo.spBunk', 45, 'Bunker tanks temperature set-point'); sim.set('fo.spSett', 72, 'Settling tank temperature set-point');
    const b2 = lab('blr'); sim.valve('blrBlow', 1); sim.run(1800); sim.valve('blrBlow', 0); const b3 = lab('blr');
    sim.set('chem.req', 'dose:alk:4', 'Chemical dosing'); sim.run(900);
    const h2 = lab('hw'), b4 = lab('blr');
    sim.fault('fo_catfines', 0.8); sim.run(3600);
    const st = lab('sett'), pf = lab('pur');
    sim.set('fo.purSet', 1.1, 'HFO purifier throughput setting'); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); sim.run(180);
    const pr = lab('pur');
    const water = !s.f.cond_leak && h0.cl <= 10 && h1.cl > 50 && tAl < 180 && b1.cl >= b0.cl + 20 && b1.alk <= b0.alk && b2.alk < b0.alk && b2.cl > b1.cl && b3.cl < b2.cl && b3.alk < b2.alk && h2.cl < 30 && b4.alk >= b3.alk + 10 && b4.alk <= b3.alk + 30;
    const fuel = st.cat > 70 && Math.abs(pf.cat / st.cat - 0.3) < 0.05 && pr.cat / st.cat < 0.19 && pr.cat <= 15;
    return { pass: water && fuel, obs: `boiler water at the start: chlorides ${b0.cl}, P-alkalinity ${b0.alk}, phosphate ${b0.po4} ppm; condensate ${h0.cl} ppm; salinity alarm ${tAl} s after the leak; after 30 min condensate ${h1.cl} ppm, boiler ${b1.cl} / ${b1.alk} / ${b1.po4} ppm; tube ${s.f.cond_leak ? 'NOT plugged' : 'plugged'}: boiler ${b2.cl} / ${b2.alk} / ${b2.po4} ppm; ${Math.round(s.chem.bdTotal)} kg blown down: ${b3.cl} / ${b3.alk} / ${b3.po4} ppm; after 4 kg of alkalinity product ${b4.alk} ppm, condensate ${h2.cl} ppm; cat fines: settling tank ${st.cat} mg/kg, after the purifier ${pf.cat} mg/kg at 2.3 m³/h and ${pr.cat} mg/kg with two purifiers at 1.1 m³/h` };
  });

test('B-07', 'Table 4-4 item 2.1.1 (provided in addition: Oil Record Book checked against the operations of the plant)', 'Record keeping of machinery space operations under MARPOL Annex I',
  'At NAV. FULL with water in the bilge wells pump the wells to the holding tank for 20 minutes, then discharge through the 15 ppm equipment for 25 minutes. Enter the discharge with the quantity read from the overboard meter and the times noted; enter the transfer with a quantity one third too high. Compare the book with the plant record. Strike the wrong entry through and write it again. Set a separator malfunction, start the separator with the overboard valve open for five minutes and look at the plant record.',
  'The plant finds both operations with their times, quantities, quantity retained and, for the discharge, the positions at start and stop about 6 nm apart. The correct entry is accepted, the wrong quantity is named; after striking through and re-entering the book agrees and the struck entry remains in the book. With the separator above 15 ppm nothing is discharged and a failure of the oil filtering equipment is recorded as an operation still to be entered.',
  'The Oil Record Book is inspected by port state control and is evidence in law; engineers must be able to keep it from their own readings. Checking entries against the operations of the same plant model makes the record keeping assessable without an instructor reading every entry.',
  () => {
    const sim = ic('sea'), s = sim.s; Object.assign(s.blg, { wFwd: 0.9, wAftP: 1.1, wAftS: 1.0, hold: 14 }); sim.run(5);
    const sign = (r) => { sim.set('orb.req', r, 'Oil Record Book: entry signed'); sim.run(1); };
    for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 1); sim.motor('blgp', 'start'); const cW0 = s.clock, h0 = s.blg.toHold || 0; sim.run(1200); sim.motor('blgp', 'stop'); const cW1 = s.clock, qW = s.blg.toHold - h0, retW = s.blg.hold; sim.run(130);
    sim.motor('owsp', 'start'); sim.valve('owsOvb', 1); const cO0 = s.clock, m0 = s.blg.ovb; sim.run(1500); sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0); const cO1 = s.clock, qO = s.blg.ovb - m0; sim.run(130);
    const ops = s.orb.ops.map((o) => o.k).join(','), o2 = s.orb.ops[1], pA = posAt(s, o2.t0), pB = posAt(s, o2.t1);
    const nm = Math.hypot((pB.lat - pA.lat) * 60, (pB.lon - pA.lon) * 60 * Math.cos((pA.lat * Math.PI) / 180));
    sign({ op: 'add', k: 'ows', q: +qO.toFixed(2), c0: cO0, c1: cO1, ret: +s.blg.hold.toFixed(2) });
    sign({ op: 'add', k: 'well', q: +(qW * 1.33).toFixed(2), c0: cW0, c1: cW1, ret: +retW.toFixed(2) });
    const a1 = orbAudit(s), why = a1.rows[0].why.join(', ');
    sign({ op: 'strike', i: 1 }); sign({ op: 'add', k: 'well', q: +qW.toFixed(2), c0: cW0, c1: cW1, ret: +retW.toFixed(2) });
    const a2 = orbAudit(s);
    sim.fault('ows_fail', 1); const m1 = s.blg.ovb; sim.motor('owsp', 'start'); sim.valve('owsOvb', 1); sim.run(300); sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0); sim.run(130);
    const a3 = orbAudit(s), fl = a3.rows.find((r) => r.op.k === 'fail');
    const pass = ops === 'well,ows' && a1.good === 1 && a1.wrong === 1 && /quantity/.test(why) && a2.clean && s.orb.ent.length === 3 && !!s.orb.ent[1].x && Math.abs(nm - s.ship.kn * (1500 / 3600)) < 0.3 && s.blg.ovb - m1 < 0.01 && !!fl && fl.why[0] === 'no entry' && !a3.clean;
    return { pass, obs: `plant record: ${s.orb.ops.slice(0, 2).map((o) => opText(s, o)).join('; ')}; discharge ${f2(qO)} m³ over ${f1(nm)} nm (${posText(pA)} to ${posText(pB)}); first comparison: ${a1.good} correct, ${a1.wrong} wrong (${why}); after striking through and re-entering: ${a2.clean ? 'book agrees' : 'book does NOT agree'}, ${s.orb.ent.length} entries of which ${s.orb.ent.filter((e) => e.x).length} struck through; separator malfunction: ${f2((s.blg.ovb - m1) * 1000)} l overboard, ${fl ? 'failure recorded, entry ' + (fl.i === undefined ? 'missing' : 'made') : 'failure NOT recorded'}` };
  });

test('B-08', 'Table 4-4 item 2.1.1 (provided in addition: humid air, turbocharger bypass valve, comparison with the engine maker\'s published data)', 'Outside air temperature and humidity on the main engine; turbocharger bypass valve',
  'At NAV. FULL in temperate air read scavenge pressure, exhaust temperature after the turbocharger, specific consumption and the condensate from the scavenge air cooler. Change to tropical conditions (air 34 °C, 85 % relative humidity, sea 30 °C) and read again. Block the drain of the water mist catcher; clear it under a permit to work. Raise the speed to 120 r/min, read the position of the bypass valve, then let it stick shut; reduce to NAV. FULL.',
  'In temperate air no condensate. In the tropics 5 to 30 t of condensate a day, lower scavenge pressure, exhaust at least 20 °C hotter, higher consumption, no alarm. With the drain blocked the level alarm of the mist catcher comes within 30 minutes and water is carried into the scavenge air receiver; after the drain is cleared the level falls to nothing. At 120 r/min the bypass valve is partly open; stuck shut, the valve alarm comes within one minute and scavenge pressure and turbocharger speed rise; at NAV. FULL, where the valve is ordered shut, the alarm clears.',
  'The reaction of the engine to the outside air is what the watchkeeper meets on every passage through the tropics. The same quantities are compared at four loads and three ambient conditions with the figures the engine maker publishes for this bore, stroke and rating (node tools/reference.mjs, docs/reference-data.md); that comparison is part of every release test.',
  () => {
    const sim = ic('sea'), s = sim.s, me = s.me; s.mec.cancelLim = 0; const al = (k) => !!(s.al.st[k] && s.al.st[k].a);
    const sfoc = () => (me.mFuel * 3.6e6) / me.power * 1000, rd = () => ({ p: me.pScav, t: me.tTcOut, b: sfoc(), w: me.wCond * 86.4, n: s.al.n });
    s.env.tAir = 22; s.env.rh = 50; sim.run(1500); const a = rd();
    s.env.tAir = 34; s.env.rh = 85; s.env.tSea = 30; s.env.tER += 6; sim.run(2700); const b = rd();
    sim.fault('wmc_drain', 1); let tAl = 0; while (!al('ME-WMC') && tAl < 2400) { sim.run(10); tAl += 10; } sim.run(900); const carry = me.wCarry * 3600, lvl = me.wmc;
    sim.set('mt.req', 'start:wmcdrain', 'Permit to work signed'); let n = 0; while ((s.mt.jobs.length || s.f.wmc_drain) && n++ < 3600) sim.run(1); sim.run(300); const lvl2 = me.wmc, carry2 = me.wCarry;
    s.mec.fine = 8; sim.run(1800); const c = { egb: me.egb, p: me.pScav, n: me.tcRpm, load: me.load };
    sim.fault('egb_shut', 1); let tE = 0; while (!al('ME-EGB') && tE < 300) { sim.run(5); tE += 5; } sim.run(300); const d = { egb: me.egb, p: me.pScav, n: me.tcRpm };
    s.mec.fine = 0; sim.run(900); const cleared = !al('ME-EGB'), sld = s.mec.sld;
    const pass = a.w < 0.5 && b.w > 5 && b.w < 30 && b.p < a.p - 0.05 && b.t > a.t + 20 && b.b > a.b && a.n === 0 && b.n === 0 && tAl < 1800 && carry > 100 && lvl2 === 0 && carry2 === 0 && c.egb > 0.3 && tE <= 60 && d.egb < 0.02 && d.p > c.p + 0.1 && d.n > c.n + 200 && cleared && !sld;
    return { pass, obs: `temperate air: scavenge ${f2(a.p)} bar, after turbocharger ${Math.round(a.t)} °C, ${f1(a.b)} g/kWh, condensate ${f1(a.w)} t/24h; tropical: ${f2(b.p)} bar, ${Math.round(b.t)} °C, ${f1(b.b)} g/kWh, ${f1(b.w)} t/24h, ${b.n} alarms; drain blocked: level alarm after ${Math.round(tAl / 60)} min, level ${Math.round(lvl * 100)} %, ${Math.round(carry)} kg/h carried over; drain cleared: level ${Math.round(lvl2 * 100)} %; at ${Math.round(c.load)} % load bypass valve ${Math.round(c.egb * 100)} % open, ${f2(c.p)} bar, ${Math.round(c.n)} rpm; stuck shut: alarm after ${tE} s, ${f2(d.p)} bar, ${Math.round(d.n)} rpm; at NAV. FULL alarm ${cleared ? 'cleared' : 'NOT cleared'}` };
  });

test('B-09', 'Table 4-4 item 2.1.1 (provided in addition: cylinder oil feed rate by the fuel sulphur, cylinder oil grades, drain oil analysis)', 'Cylinder lubrication: feed rate, oil grade and cylinder condition',
  'At NAV. FULL on heavy fuel oil read the ordered feed rate and the flow meter and test the scavenge drain oil. Put the BN 40 tank in service (open its outlet, then shut the other) and enter 0.1 % sulphur; test again after 90 minutes. Change back to BN 100 oil and 2.7 % sulphur; test after 90 minutes. Shut both tank outlets. Open one again, reset; let the lubricators deliver 40 % of the order (malfunction) and read the flow meter.',
  'Feed rate 0.81 g/kWh (0.30 × 2.7 %), flow meter = feed rate × power, drain oil inside the recommended limits. With BN 40 oil at 0.60 g/kWh on high-sulphur fuel the residual BN falls below 15 and the iron rises above 200 mg/kg; the lubricators give no alarm, the condition monitoring reports the iron and the wear rate of the liners. After the change back both return inside the limits. With no outlet open: non-flow alarm and slow-down within one minute. With the malfunction the flow meter shows about 40 % of the order while the ordered feed rate is unchanged, and no alarm comes.',
  'The dosage rule (factor × sulphur, lowest feed rate, load-dependent) is the one the engine maker publishes for the engine type; the reaction of the drain oil is the simulator\'s own model with typical limits (docs/reference-data.md section 7). The match of cylinder oil and fuel is a daily duty since ships change fuel at the border of emission control areas.',
  () => {
    const sim = ic('sea'), s = sim.s, lo = s.lo, al = (k) => !!(s.al.st[k] && s.al.st[k].a);
    const lab = () => { sim.set('chem.req', 'test:drain', 'Sample'); sim.run(185); return s.chem.res.filter((r) => r.id === 'drain').at(-1).v; };
    sim.run(600); const a = { ord: lo.cylOrd, kgh: lo.cylFlow * 3600, exp: (lo.cylOrd * s.me.power) / 1e6, v: lab(), n: s.al.n };
    sim.valve('cylOut2', 1); sim.run(3); sim.valve('cylOut1', 0); sim.set('lo.sSet', 0.1, 'Fuel sulphur content'); sim.run(5400); const b = { spec: lo.cylSpec, v: lab(), al: Object.keys(s.al.st).filter(al).sort() };
    sim.valve('cylOut1', 1); sim.run(3); sim.valve('cylOut2', 0); sim.set('lo.sSet', 2.7, 'Fuel sulphur content'); sim.run(5400); const c = { v: lab(), n: s.al.n };
    sim.valve('cylOut1', 0); let tA = 0; while (!al('ME-CYL-LO') && tA < 120) { sim.run(2); tA += 2; } sim.run(30); const sld = !!s.mec.sld || !!s.al.sldReq;
    sim.valve('cylOut1', 1); sim.run(60); sim.run(900);
    sim.fault('cyl_lub_low', 1); sim.run(300); const d = { ord: lo.cylOrd, ratio: (lo.cylFlow * 3600) / ((lo.cylOrd * Math.max(s.me.power, 9000e3 * 0.25 * Math.abs(s.me.rpm) / 120 / Math.cbrt(0.25))) / 1e6), al: al('ME-CYL-LO') };
    const pass = Math.abs(a.ord - 0.81) < 0.005 && Math.abs(a.kgh - a.exp) < 0.02 * a.exp && a.v.bn >= 15 && a.v.bn <= 70 && a.v.fe <= 200 && a.n === 0 && Math.abs(b.spec - 0.6) < 0.01 && b.v.bn < 15 && b.v.fe > 200 && b.al.includes('CC-FE') && b.al.every((k) => k === 'CC-FE' || k === 'CC-RATE') && c.v.bn >= 15 && c.v.bn <= 70 && c.v.fe <= 200 && tA <= 60 && sld && Math.abs(d.ratio - 0.4) < 0.03 && Math.abs(d.ord - 0.81) < 0.005 && !d.al;
    return { pass, obs: `heavy fuel oil, BN 100: ordered ${f2(a.ord)} g/kWh, flow meter ${f2(a.kgh)} kg/h (feed rate × power ${f2(a.exp)}), drain oil BN ${a.v.bn}, iron ${a.v.fe} mg/kg; BN 40 at ${f2(b.spec)} g/kWh: BN ${b.v.bn}, iron ${b.v.fe} mg/kg, alarms ${b.al.join(' and ') || 'none'}; changed back: BN ${c.v.bn}, iron ${c.v.fe} mg/kg; no outlet open: non-flow alarm after ${tA} s, slow-down ${sld ? 'requested' : 'NOT requested'}; lubricators worn: flow meter ${Math.round(d.ratio * 100)} % of the order, ordered ${f2(d.ord)} g/kWh, ${d.al ? 'alarm' : 'no alarm'}` };
  });

test('E-01', 'Table 4-5 item 3.1.2', 'Sea water temperature +1 °C to +30 °C',
  'At NAV. FULL set the sea water temperature to 1 °C, 15 °C and 30 °C and let the plant settle each time.',
  'The plant stays within its alarm limits at each temperature; the LT controller holds its set-point within ± 1 °C and the position of the cooler three-way valve changes with the sea temperature.',
  'The range is a class C and D requirement; the effect on the model is required for higher classes (item 2.1.6) and shown here as well.',
  () => {
    const sim = ic('sea'), s = sim.s, out = [];
    for (const t of [1, 15, 30]) { s.env.tSea = t; sim.run(1500); out.push({ t, lt: s.lt.tSup, v: s.ctl.ltT.out, sc: s.me.tScav, n: s.al.n }); }
    const ok = out.every((o) => Math.abs(o.lt - s.ctl.ltT.sp) < 1 && o.n === 0) && out[0].v !== out[2].v;
    return { pass: ok, obs: out.map((o) => `${o.t} °C: LT ${f1(o.lt)} °C, valve ${Math.round(o.v * 100)} %, scavenge air ${f1(o.sc)} °C, ${o.n} alarms`).join('; ') };
  });

test('E-02', 'Table 4-5 item 3.1.3', 'Ice loading on the hull',
  'At NAV. FULL in open water set the ice concentration to 5/10 and then 10/10 and let the ship settle each time.',
  'The ice pressure on the bow plating is indicated and rises with the ice concentration; ship speed falls and the main engine load index rises at unchanged shaft speed.',
  'A recommendation ("should", where applicable) of the standard. The vessel is not ice-classed; the function shows the engineer what navigation in ice does to the propulsion plant.',
  () => {
    const sim = ic('sea'), s = sim.s, out = [];
    for (const c of [0, 0.5, 1]) { s.env.ice = c; sim.run(900); out.push({ c, kn: s.ship.kn, p: s.ship.pIce, idx: s.me.idx, rpm: s.me.rpm }); }
    const ok = out[0].p < 0.01 && out[1].p > 0.3 && out[2].p > out[1].p && out[2].kn < out[1].kn && out[1].kn < out[0].kn - 0.5 && out[2].idx > out[0].idx;
    return { pass: ok, obs: out.map((o) => `ice ${o.c * 10}/10: ${f1(o.kn)} kn, ${f2(o.p)} MPa, fuel index ${f1(o.idx)}, ${Math.round(o.rpm)} rpm`).join('; ') };
  });

// ------------------------------------------------------------------ Section 2 instructor and assessor facilities
test('I-01', '[2.2.1.2 a, b]', 'Start, halt, reset in time and restart; change of operating environment',
  'Save the plant state, run five minutes with a weather change and a telegraph order, restore the saved state, run again without the changes.',
  'While frozen nothing changes; the restored plant is identical to the saved one; the two runs differ only through the changed conditions.',
  'Exercise control of [2.2.1.2]: an exercise can be halted, set back and started again.',
  () => {
    const sim = ic('sea'), s0 = sim.snapshot(), t0 = sim.s.t; sim.frozen = true; sim.advance(5); const frozen = sim.s.t === t0; sim.frozen = false;
    sim.s.env.weather = 0.8; sim.run(300); const kn1 = sim.s.ship.kn; sim.restore(s0); const same = sim.snapshot() === s0; sim.run(300); const kn2 = sim.s.ship.kn;
    return { pass: frozen && same && kn2 - kn1 > 0.3, obs: `frozen: time ${frozen ? 'held' : 'moved'}; restored state ${same ? 'identical' : 'DIFFERENT'}; speed ${f1(kn1)} kn in heavy weather against ${f1(kn2)} kn calm` };
  });

test('I-02', '[2.2.1.4], [2.2.1.6]', 'Replay of a full exercise, other than real time, and restart from a replay position',
  'Record ten minutes with operator actions and a malfunction. Replay: jump to mid-exercise, run to the end at 30 times real time, run in slow motion, resume the exercise from minute 4.',
  'The replayed plant equals the recorded plant at every checked instant (all compared values to six decimals), the replayed log shows the actions, the plant accepts no commands during replay, and the exercise continues from the chosen position.',
  'Replay with slow motion and rapid speed is mandatory; restart from a replay position is recommended.',
  () => {
    const sim = ic('sea'), rec = new Recorder(sim), t0 = sim.s.t, sig = (s) => [s.me.rpm, s.el.bus.f, s.el.bus.p, s.lt.tSup, s.stm.p, s.ship.kn, s.al.n].map((x) => x.toFixed(6)).join(' ');
    sim.run(60); sim.gen(1, 'start'); sim.gen(1, 'sync'); sim.run(60); sim.fault('cc_foul', 0.9); sim.bridge(8); sim.telegraph(8); sim.run(120.05); const mid = { t: sim.s.t, sig: sig(sim.s) }; sim.motor('swp2', 'start'); sim.run(360);
    const end = sig(sim.s); rec.enter(); const ro = String(sim.motor('swp1', 'stop')).startsWith('replay');
    rec.seek(mid.t); const a = sig(sim.s) === mid.sig; rec.speed = 30; rec.playing = true; let n = 0; while (rec.playing && n++ < 5000) rec.play(0.1); const b = sig(sim.s) === end;
    const acts = sim.s.log.filter((l) => l.k === 'action').length; rec.seek(t0 + 100); rec.speed = 0.25; rec.playing = true; rec.play(0.4); const slow = Math.abs(sim.s.t - (t0 + 100.1)) < 0.06;
    rec.seek(t0 + 240); rec.resumeHere(); sim.run(10); const res = !rec.replaying && Math.abs(sim.s.t - (t0 + 250)) < 0.1;
    return { pass: ro && a && b && acts >= 4 && slow && res, obs: `${rec.frames.length} key frames; mid-exercise state ${a ? 'identical' : 'DIFFERENT'}, end state after 30× replay ${b ? 'identical' : 'DIFFERENT'}; ${acts} trainee actions in the replayed log; slow motion ${slow ? 'ok' : 'wrong'}; resumed from T+4 min ${res ? 'ok' : 'failed'}` };
  });

test('I-03', '[2.2.1.5], [2.2.1.7]', 'Scoring and grading, automated for student-led exercises',
  'Run exercise 14 (bunkering) twice without an instructor: once with no trainee action, once with the correct procedure including the entry in the Oil Record Book.',
  'The idle run scores below the pass mark of 70 %; the correct run scores at least 90 %; each objective is listed with its result and time; the result record for the instructor is complete.',
  'Monitoring of selected parameters against norm values with weighting and presentation of the deviations, without instructor intervention.',
  () => {
    const run = (act) => {
      const sc = SCENARIOS.find((x) => x.id === 'bunker'), sim = ic(sc.ic), eng = new ScenarioEngine(sim); eng.start('bunker');
      if (act) {
        sim.run(30); sim.bunker('connect'); for (const v of ['bkMan', 'bkP', 'bkS']) sim.valve(v, 1); sim.bunker('rate', 50); until(sim, (s) => s.bk.recv > 5.5, 2000, 2); sim.bunker('rate', 200);
        until(sim, (s) => s.fo.bunkS.vol >= 364, 9000, 2); sim.valve('bkS', 0); until(sim, (s) => s.bk.recv >= 286, 9000, 2); sim.bunker('rate', 50); until(sim, (s) => s.bk.recv >= 298.8, 9000, 1); sim.bunker('rate', 0);
        until(sim, (s) => s.bk.rate < 0.5, 600, 1); sim.valve('bkP', 0); sim.valve('bkMan', 0); sim.bunker('disconnect');
        sim.run(130); const op = sim.s.orb.ops.find((x) => x.k === 'bunk');           // Oil Record Book, code H, from the figures noted
        sim.set('orb.req', { op: 'add', k: 'bunk', q: +op.q.toFixed(1), c0: Math.round(op.c0 / 60) * 60, c1: Math.round(op.c1 / 60) * 60, grade: 'hfo', txt: 'HFO bunker tanks port and starboard' }, 'Oil Record Book: entry signed');
      }
      sim.run(Math.max(0, sc.minutes * 60 + 5 - (sim.s.t - sim.s.scn.t0))); return { r: eng.score(), st: sim.s.scn, sc };
    };
    const idle = run(false), good = run(true);
    return { pass: idle.r.pct < 70 && good.r.pct >= 90 && !!good.st.ended && Object.keys(good.st.done).length === good.sc.tasks.length, obs: `no action: ${idle.r.pct} %; correct procedure: ${good.r.pct} % (${good.r.got}/${good.r.max} points, ${Object.keys(good.st.done).length} objectives with time stamps); ${SCENARIOS.length} exercises with automatic assessment` };
  });

test('I-04', '[2.2.1.7] (provided in addition: guidance for student-led training)', 'Guided procedures verified against the plant',
  'On the initial condition "In port - one generator" follow the procedure "Raising steam, heating the fuel, starting a purifier" and carry it out with the normal controls. On "Full away at sea" follow "Change-over from heavy fuel oil to diesel oil" and move the change-over valve to diesel oil in one movement. On the page of the procedure "Emergency: scavenge fire" load the initial condition with its situation and carry the procedure out.',
  'At the start no step of the first procedure is ticked. Every step is ticked when the plant shows it done and the procedure is reported complete, with the condition "water level" held throughout. In the second case the condition "no fuel temperature gradient alarm" is shown as not met and the procedure is not complete. In the third case the fire is burning when the procedure starts, it goes out after the unit has been cut out at reduced speed, and the procedure is complete with the engine back above 80 r/min and no shut-down.',
  'Guidance for a student who works alone: the procedure is shown, each step is verified on the plant state and nothing is operated for the student. The same definitions are checked on every initial condition with every release (tools/guided.mjs).',
  () => {
    const follow = (sim, id, script) => {
      const g = GUIDE_BY_ID[id], latched = [], order = [], viol = new Set(); let acc = 0;
      const look = () => { const b = latched.slice(), p = guideProgress(g, sim.s, latched); latched.forEach((v, k) => { if (v && !b[k]) order.push(k + 1); }); p.st.forEach((x, k) => { if (x === 'viol') viol.add(k + 1); }); return p; };
      const p0 = look(), hook = (sm, dt) => { acc += dt; if (acc >= 1) { acc = 0; look(); } };
      sim.hooks.push(hook); script(sim); sim.hooks.splice(sim.hooks.indexOf(hook), 1);
      return { p0, p: look(), order, viol: [...viol] };
    };
    const a = follow(ic('power'), 'steam', (x) => { STAGES.steam(x); until(x, (s) => s.stm.p > 6.05 && s.fo.pur.some((q) => q.ok === 1 && q.tFeed > 90), 7200, 5); });
    const b = follow(ic('sea'), 'mdo', (x) => { x.set('fo.sel', 1, 'FO change-over valve'); x.run(1200); });
    const fs = ic('sea'); GUIDE_BY_ID.scavfire.prepare(fs); const fire0 = !!fs.s.f.scavfire4, t0 = fs.s.me.cyl[3].tScav; let tOut = 0;
    const c = follow(fs, 'scavfire', (x) => {
      x.bridge(5); x.telegraph(5); until(x, (s) => Math.abs(s.me.rpm) < 50, 300, 1); x.set('me.cyl.3.cut', 1, 'Cyl 4 fuel pump lifted'); const t1 = x.s.t;
      until(x, (s) => !s.f.scavfire4, 600, 2); tOut = x.s.t - t1; until(x, (s) => s.me.cyl[3].tScav < 100, 600, 2); x.set('me.cyl.3.cut', 0, 'Cyl 4 fuel pump restored');
      x.bridge(8); x.telegraph(8); until(x, (s) => s.me.rpm > 82, 900, 2);
    });
    const pass = a.p0.n === 0 && a.p.complete && a.viol.length === 0 && a.order.length === a.p.total && a.order[0] === 1 && b.viol.length > 0 && !b.p.complete
      && fire0 && t0 > 100 && !c.p0.complete && c.p.complete && c.viol.length === 0 && !fs.s.f.scavfire4 && !fs.s.mec.sd && fs.s.me.rpm > 80;
    return { pass, obs: `raising steam: ${a.p0.n} of ${a.p0.total} steps ticked at the start, ${a.p.n} of ${a.p.total} at the end, order ${a.order.join(' ')}, conditions not met: ${a.viol.length ? a.viol.join(' ') : 'none'}; change-over in one movement: condition ${b.viol.join(', ')} shown as not met, procedure ${b.p.complete ? 'complete' : 'not complete'} (${b.p.n} of ${b.p.total}); scavenge fire: scavenge box of unit 4 at ${t0.toFixed(0)} °C at the start, fire out ${tOut.toFixed(0)} s after the unit was cut out, ${c.p.n} of ${c.p.total} steps ticked, ${fs.s.me.rpm.toFixed(0)} r/min at the end, ${fs.s.mec.sd ? 'shut down' : 'no shut-down'}` };
  });

test('I-05', '[2.2.1.5], [2.2.1.7] (provided in addition: training programmes, assessment and records of trainees)', 'Assessment within a programme and the record of the trainees',
  'Check the ready-made programmes. Start the exercise "Black-out at sea" once as an exercise and once as an assessment of the programme for electro-technical officers, let both run ten minutes with the same actions, leave the assessment before its end. Record the result for two trainees, give the decision of the assessor for one of them, print the figures of both records.',
  'No programme has a finding that has to be corrected after STCW Code A-I/12 (time to get to know the simulator, briefing, planning, debriefing, guidance, assessment). The plant is the same in both runs. The assessment is marked in the plant state and in its result, with the mark that it was left. It counts for nobody until the assessor has decided, then for that trainee only; the record of the course is not complete while an exercise is missing.',
  'An assessment needs known criteria, no guidance and a decision by a person (STCW Code A-I/6, A-I/12); the score supports the assessor and does not replace the decision.',
  () => {
    const bad = PROGRAMMES.flatMap((p) => checkProgramme(p).filter((c) => c.bad)), P = PROGRAMMES.find((p) => p.id === 'eto');
    const run = (opt) => { const sc = SCENARIOS.find((x) => x.id === 'blackout'), sim = ic(sc.ic), eng = new ScenarioEngine(sim); eng.start('blackout', opt); sim.run(300); sim.motor('swp2', 'start'); sim.run(300); return { sim, eng }; };
    const a = run(), b = run({ mode: 'assess', prog: 'eto' }), strip = (s) => { const o = JSON.parse(JSON.stringify(s)); delete o.scn.mode; delete o.scn.prog; delete o.log; return JSON.stringify(o); };
    const same = strip(a.sim.s) === strip(b.sim.s), open = b.eng.assessing() && !a.eng.assessing(); b.eng.finish(1); const st = b.sim.s.scn, score = b.eng.score().pct;
    const who = [{ id: 't1', name: 'Trainee 1' }, { id: 't2', name: 'Trainee 2' }], res = [{ station: 's', key: 'k', at: '2026-01-05T09:00:00Z', name: 'Station', exercise: 'blackout', title: 'Black-out', mode: 'assess', left: st.left, prog: 'eto', score, real: 600, who }];
    const data = validateTraining({ groups: [{ id: 'g', title: 'Group', prog: 'eto', from: '2026-01-05', trainees: who }] }), g = data.groups[0], state = () => groupProgress(data, g, res).map((x) => x.ex.find((e) => e.kind === 'assess' && e.id === 'blackout').state);
    const s0 = state(); data.sheets.push({ key: resultKey(res[0]), who: 't1', dec: 'met', by: 'Assessor', at: '2026-01-05', rem: '', obs: {} }); const s1 = state(), r = g.trainees.map((t) => courseRecord(data, g, t, res, RELEASE.version));
    return { pass: !bad.length && !!P && same && open && st.left === 1 && st.mode === 'assess' && s0.join() === 'wait,wait' && s1.join() === 'met,wait' && !r[0].complete && !r[1].complete && r[0].sheets.length === 1 && r[1].sheets.length === 0,
      obs: `${PROGRAMMES.length} programmes, ${bad.length} findings to be corrected; plant after ten minutes ${same ? 'identical' : 'DIFFERENT'}; assessment left with ${score} % and ${st.left ? 'marked' : 'NOT marked'}; before the decision: ${s0.join(' / ')}, after it: ${s1.join(' / ')}; course records complete: ${r.map((x) => (x.complete ? 'yes' : 'no')).join(' / ')}` };
  });

test('I-06', '[2.2.1.2 g], [2.2.1.5], [2.2.1.7] (provided in addition: watch drills with hidden malfunctions)', 'Watch drill: malfunctions that nobody has announced, the same on every station',
  'Make the watch drills No. 1 to 40 of every level at sea and in port on both ships twice. Take No. 4711 of level 2 at sea. Start it on one station and let it run to its end without any action; read the event log and the list of objectives half-way. Start it on a second station, report each malfunction half a minute after its first sign and put right what can be put right without stopping the ship, with the machine isolated and under a permit.',
  'The same number, level and condition give the same malfunctions at the same times, different numbers give different ones. Half-way through the drill neither the event log nor the objectives that are shown name a malfunction or say that one was found or missed. At the end the objectives about the malfunctions are in the event log. Without action the drill is failed; reported and put right it is passed with at least 90 %, and no malfunction is left that could be put right.',
  'Assessment in the same conditions for every trainee needs the same drill on every station. A drill trains the watch only if its content is not known before, and a score that rises after a correct report would give the answer away.',
  () => {
    let same = 0, n = 0; const kinds = new Set(); for (const L of LEVELS) for (const [ic0] of CONDS) for (let k = 1; k <= 40; k++) { const o = { n: k, level: L.id, field: 'any', ic: ic0 }, a = JSON.stringify(drill(o)); n++; if (a === JSON.stringify(drill(o))) same++; kinds.add(a.slice(a.indexOf('"events"'))); }
    const d = drill({ n: 4711, level: 2, field: 'any', ic: 'sea' }), ids = d.events.map((e) => e.id), names = ids.map((id) => FAULTS.find((f) => f.id === id).name), sim = ic('sea'), eng = new ScenarioEngine(sim), sc = eng.startCustom(d);
    sim.run(30 * 60); const half = sim.s.log.filter((l) => l.k === 'score').map((l) => l.x).concat(sc.tasks.filter((k) => !k.hidden).map((k) => k.text)), told = half.filter((x) => /alfunction/.test(x) || names.some((m) => x.includes(m))), active = ids.filter((id) => sim.s.f[id]).length;
    sim.run(d.minutes * 60 - 30 * 60 + 5); const idle = eng.score().pct, after = sim.s.log.filter((l) => l.k === 'score' && /alfunction/.test(l.x)).length, hidden = sc.tasks.filter((k) => k.hidden).length;
    const e = drillExpert(d), curable = d.tasks.filter((k) => k.cond === 'cured').map((k) => k.v), left = curable.filter((id) => e.sim.s.f[id]);
    return { pass: same === n && kinds.size > 0.9 * n && active === ids.length && !told.length && sim.s.scn.ended > 0 && after === hidden && hidden >= 2 * ids.length && idle < 70 && e.sc.pct >= 90 && !left.length && !e.notes.length,
      obs: `${same} of ${n} drills the same when made again, ${kinds.size} different; No. 4711: ${names.map((x, i) => `${x} at ${Math.round(d.events[i].at / 60)} min`).join(', ')}; half-way ${active} active, ${told.length} entries that name one; at the end ${after} of ${hidden} closed objectives in the log; without action ${idle} %, reported and put right ${e.sc.pct} %${left.length ? ', left: ' + left.join(' ') : ''}${e.notes.length ? ' ' + e.notes.join('; ') : ''}` };
  });

test('I-07', '[2.2.1.2 c], [2.2.1.2 d]; Table 4-3 item 1.1.9', 'Internal communication: the lines and their supplies, the noise, a call repeated back, the reports owed',
  'At sea, call the bridge and the local control stand on the three lines and ask "How do you read me?"; stop the main engine and ask the local stand by talk-back once more. Cause a black-out, tell the bridge and the chief engineer by telephone. Repeat this without a report. Fail the exchange and call the steering gear room on the sound-powered line. Let the bridge give a notice by telephone and repeat it once wrongly, once rightly. Put a person on the bridge station and call it.',
  'The telephone hood and the sound-powered headset are understood beside the running engine (3 or better), the talk-back loudspeaker is not (2 or less) before the engine has stopped. Both reports are answered and noted within two minutes. Without a report the bridge calls by itself within three minutes and asks. With the exchange dead there is no dialling tone, the sound-powered line works. The wrong repetition is corrected, the right one confirmed. A station manned by a person is not answered by the simulator, and the conversation is visible in the state that the instructor sees.',
  'Learners report to and receive orders from persons outside the engine room. The answers have to follow the state of the plant, and a line has to fail with its supply and with the noise as on board.',
  () => {
    const sim = ic('sea'), s = sim.s, hang = (q) => { const c = q.s.com.calls.find((x) => x.from === 'ecr' || x.to === 'ecr'); if (c) q.com('end', { id: c.id }); };
    const ask = (q, to, k, line = 'px') => { const r = q.com('dial', { to, line }); if (r) return r; for (let i = 0; i < 130 && !q.s.com.calls.some((c) => c.st === 'talk'); i++) q.run(1); const c = q.s.com.calls.find((x) => x.st === 'talk'); if (!c) { hang(q); return 'no answer'; } q.com('say', { id: c.id, k }); for (let i = 0; i < 20 && c.next; i++) q.run(1); const x = c.said; hang(q); return x; };
    const read = (x) => +(/, (\d)\.$/.exec(x) || [0, 1])[1], run = ['px', 'sp', 'tb'].map((l) => read(ask(sim, 'loc', 'ck', l))), brd = ['px', 'sp', 'tb'].map((l) => read(ask(sim, 'brd', 'ck', l)));
    const st = ic('standby'), still = read(ask(st, 'loc', 'ck', 'tb')), trip = (q) => { for (const g of [1, 2, 3]) q.fault('dg_trip' + g, 1); q.run(6); };
    const b = ic('sea'); trip(b); const a1 = ask(b, 'brd', 'bo'), a2 = ask(b, 'che', 'bo'), o = reportsOwed(b.s).find((x) => x.id === 'bo'), n = ic('sea'); trip(n); let tCall = 0; for (; tCall < 240 && !n.s.com.calls.some((c) => c.from === 'brd'); tCall++) n.run(1);
    const p = ic('sea'); p.fault('com_px', 1); p.run(5); const dead = p.com('dial', { to: 'sgr', line: 'px' }), sp = read(ask(p, 'sgr', 'ck', 'sp'));
    ringUp(s, { id: 'n', from: 'brd', x: 'Reduce to 90 revolutions at 15 hours 30.', back: [{ x: '90 revolutions at 13 hours 30.', ok: 0 }, { x: '90 revolutions at 15 hours 30.', ok: 1 }] }); sim.run(2); sim.com('take', {}); sim.run(3); const c = s.com.calls.find((x) => x.st === 'talk'); sim.com('say', { id: c.id, k: 'b0' }); sim.run(4); const w = c.said; sim.com('say', { id: c.id, k: 'b1' }); sim.run(4); const ok = c.said; hang(sim);
    sim.com('man', { at: 'brd', on: 1, hold: 60 }); sim.com('dial', { to: 'brd', line: 'px' }); sim.run(12); const hum = s.com.calls.find((x) => x.to === 'brd'), silent = hum && hum.st === 'ring' && hum.hum === 1; sim.com('take', { at: 'brd' }); sim.com('text', { id: hum.id, text: 'Pilot on board' }); const seen = JSON.parse(sim.snapshot()).com.calls.some((x) => x.tr.some((l) => l.x === 'Pilot on board'));
    return { pass: run[0] >= 3 && run[1] >= 3 && run[2] <= 2 && still >= 3 && brd.every((x) => x >= 4) && /understood/.test(a1) && /understood/.test(a2) && o.dk >= 0 && o.dk < 120 && o.che >= 0 && o.che < 120 && tCall > 60 && tCall < 180 && /no dialling tone/.test(dead) && sp >= 4 && /^Mistake\. Correction/.test(w) && /correct/.test(ok) && silent && seen,
      obs: `read at the local stand beside the running engine: telephone ${run[0]}, sound-powered ${run[1]}, talk-back ${run[2]}, engine stopped ${still}; bridge ${brd.join(', ')}; black-out told to the bridge after ${o.dk.toFixed(0)} s, to the chief engineer after ${o.che.toFixed(0)} s; not told: the bridge calls after ${tCall + 6} s; exchange dead: ${dead ? 'no dialling tone' : 'TONE'}, sound-powered ${sp}; wrong figure corrected ${/^Mistake/.test(w) ? 'yes' : 'NO'}, right one confirmed ${/correct/.test(ok) ? 'yes' : 'NO'}; manned bridge not answered by the simulator ${silent ? 'yes' : 'NO'}` };
  });

test('I-08', '[2.1.1.8]; Table 4-3 items 1.3.2, 1.3.4 and 1.3.5 (in addition); STCW Code A-VIII/2 part 4-2, paragraph 69', 'The walk through the engine room and the watch-keeper\u2019s round: ways, local instruments, local operation, findings by the senses, the sheet',
  'Let the program find the way from the control console to every machine. Compare local instruments with the values of the control room. At sea set four malfunctions that give no alarm: a leaking shaft seal and a worn impeller of a sea water pump, diesel oil in the sump of a generator engine, a leaking starting air valve. Begin a round with ear muffs, look, listen, feel and smell at the machines of every area, enter what is out of order and one sound machine as well, close the sheet, report by telephone. Take the stand-by generator into local control and start it at the engine. Sound the evacuation alarm while the person is in the engine room.',
  'A way leads to every machine, main engine, generators, boiler and fire pump among them. Local instruments and control room agree. No alarm during the round; each of the four malfunctions is noticed with the sense that belongs to it and with no other. The sheet shows all areas visited, four right findings, one wrong and none missed, and a noise dose below that of the day. The report names the machines. The generator starts. The person has left the engine room within two minutes after the alarm.',
  'Rounds are the part of the watch that panels cannot teach: the learner has to go there, know what is normal and notice what is not. The view has to show the state of the plant and nothing else.',
  () => {
    const sim = ic('sea'), s = sim.s, R = () => s.rnd, bad = [], cmd = (op, a) => { const e = sim.round(op, a); if (e) bad.push(`${op} ${e}`); return e; }; sim.run(20);
    const far = THINGS.map((t) => (frontOf(t) ? walkTime('con', t.id) : Infinity)), ways = far.every(Number.isFinite), named = ['los', 'cyl1', 'dg1', 'dg2', 'dg3', 'blr', 'firep', 'edg'].every((k) => THING[k]);
    const at = (th, n) => gaugesAt(s, th).find((g) => g.n === n).v, cmp = [[at('los', 'Oil inlet'), s.lo.pIn], [at('los', 'Revolutions'), Math.abs(s.me.rpm)], [at('dg1', 'Oil pressure'), s.el.gen[0].pLo], [at('blr', 'Steam'), s.stm.p], [100 * glassAt(s, 'blr').v, s.stm.level]], agree = cmp.every(([a, b]) => Math.abs(a - b) <= 0.02 * Math.max(1, Math.abs(b)));
    const four = ['blg_gland', 'swp1_wear', 'dg_dilut1', 'sav_leak4'], old = new Set(Object.keys(s.al.st).filter((k) => s.al.st[k].a)); sim.fault('blg_gland', 1); sim.fault('swp1_wear', 0.7); sim.fault('dg_dilut1', 0.4); sim.fault('sav_leak4', 0.3); sim.set('watch.dm', 1, 'Dead man alarm ON'); cmd('ear', { on: 1 }); cmd('start');
    const by = {}, rung = new Set(); let entered = 0;
    for (const A of AREAS) if (!A.opt) for (const th of A.th) {
      if (R().at !== th) { cmd('go', { th }); sim.run(R().tArr - s.t + 1); } sim.set('watch.dmT', 0, null);
      for (const [k] of SENSES) { cmd('look', { k }); while (R().lk) sim.run(0.5); for (const x of R().last.L) if (x.bad) { (by[th] = by[th] || []).push([k, x.x]); if (!R().notes.some((q) => q.th === th && q.c === x.c)) { cmd('note', { c: x.c, k }); entered++; } } }
      if (th === 'lop1') { cmd('look', { k: 'feel' }); while (R().lk) sim.run(0.5); cmd('note', { c: R().last.L[0].c, k: 'feel' }); }
      for (const k in s.al.st) if (s.al.st[k].a && !old.has(k)) rung.add(k);
    }
    const own = four.map((f) => { const [th, k] = SIGN_OF[f], l = signsAt(s, th).filter((q) => q.f === f)[0]; return [f, th, k, !!l && (by[th] || []).some((q) => q[0] === k && q[1] === l.x) && !(by[th] || []).some((q) => q[0] !== k && q[1] === l.x)]; });
    cmd('go', { th: 'con' }); sim.run(R().tArr - s.t + 1); cmd('end'); const q = lastSheet(s), words = roundWords(s), right = q.notes.filter((n) => n.ok).length;
    sim.com('dial', { to: 'che', line: 'px' }); for (let i = 0; i < 90 && !s.com.calls.some((c) => c.st === 'talk'); i++) sim.run(1); const c = s.com.calls.find((x) => x.st === 'talk'); if (c) { sim.com('say', { id: c.id, k: 'rn' }); for (let i = 0; i < 25 && c.next; i++) sim.run(1); } const heard = c ? c.said || '' : ''; if (c) sim.com('end', { id: c.id });
    sim.set('el.gen.1.loc', 1, 'DG2 control position LOCAL'); const g0 = s.el.gen[1].n; sim.gen(1, 'lstart'); sim.run(60); const g1 = s.el.gen[1].n;
    cmd('go', { th: 'dg3' }); sim.run(R().tArr - s.t + 2); const inside = R().in; sim.fire('evac'); let tOut = 0; for (; tOut < 300 && R().in; tOut++) sim.run(1);
    return { pass: ways && named && agree && !rung.size && own.every((x) => x[3]) && q.full === 1 && right === 4 && q.wrong === 1 && !q.miss.length && q.dose > 0 && q.dose < 100 && /main sea water/.test(words) && /cylinder 4/.test(words) && /starting air/.test(heard) && g0 < 0.05 && g1 > 0.95 && inside === 1 && tOut < 120 && !bad.length,
      obs: `${THINGS.length} machines, the farthest ${Math.max(...far).toFixed(0)} s away; ${cmp.length} instruments as in the control room: ${agree ? 'yes' : 'NO'}; round of ${Math.round((q.t1 - q.t0) / 60)} min, ${q.m} machines, alarms ${rung.size ? [...rung].join(' ') : 'none'}; found by sense: ${own.map(([f, , k, ok]) => `${f} ${k} ${ok ? 'yes' : 'NO'}`).join(', ')}; sheet: ${right} right, ${q.wrong} wrong, ${q.miss.length} missed, noise ${q.dose} % of the day; chief engineer: \u201c${heard.slice(0, 90)}\u201d; DG2 started at the engine ${g1 > 0.95 ? 'yes' : 'NO'}; out of the engine room ${tOut} s after the alarm${bad.length ? `; refused: ${bad.slice(0, 3).join(', ')}` : ''}` };
  });
test('I-09', '[2.2.1.5], [2.2.1.7] (provided in addition: oral and practical examination); STCW Code A-I/12, paragraph 8', 'Examination at the simulator: the same paper for the same number, questions true for the ship, a demonstration followed on the plant, marks after written rules',
  'Draw the paper "oow-4711" twice and a paper of each of the three other levels. Ask for the normal value and the limits of the lubricating oil pressure and compare them with the plant at sea and with its alarms. In port ask for the demonstration "Control air: draining the lines and testing the stand-by and the emergency supply" and carry it out with the normal controls; repeat it on a second plant with both reducing valves shut for ten minutes before everything is put right. Mark three sheets: every question satisfactory; the same with one function not satisfactory; every question satisfactory and the practical part below its pass mark. Let the examiner decide against the suggestion and close the record.',
  'Both papers are the same, every paper has the number of questions for each function that its level asks for, and every question belongs to a competence of its table. The value in the key points is within 3 % of the plant, the limits are those of the alarm system. The key points are not part of the state of the candidate\u2019s plant. In the first demonstration every step is found on the plant without the examiner touching a mark; in the second the condition "control air never below 5.5 bar" stays marked as broken although all is well at the end, and the question is not marked as satisfactory. The suggestion is "met" for the first sheet only; the decision in the record is that of the examiner.',
  'Criteria have to be written down before the examination, known to the candidate and applied in the same way to everybody, and the judgement remains that of a person (STCW Code A-I/12, paragraph 8). The numbers 60, 70 and 50 per cent are the simulator\u2019s own.',
  () => {
    const P = EXAM.paper('oow-4711'), same = JSON.stringify(P) === JSON.stringify(EXAM.paper('oow-4711')), papers = EXAM.EXAMS.map((e) => [e, EXAM.paper(`${e.id}-4711`)]);
    const right = papers.every(([e, p]) => Object.entries(e.fn).every(([f, n]) => p.filter((x) => x.fn === f).length === n) && p.every((x) => EXAM.question(x.key).comp.some((c) => [e.table, e.also].includes(EXAM.EX_COMP_BY_ID[c].table))));
    const sea = ic('sea'); sea.run(300); const q = EXAM.question('rd:LO inlet press.'), val = +/about ([\d.]+) bar/.exec(q.pts[0].t)[1], now = sea.s.lo.pIn, lim = q.al.map((t) => ALARMS.find((a) => a.tag === t).lim), told = lim.every((x) => q.pts.some((p) => p.t.includes(`${x} bar`)));
    const g = GUIDE_BY_ID.ctlairtest, Q = EXAM.question('gd:ctlairtest'), RV1 = 'Isolating valve of No.1 control air reducing valve', RV2 = 'Isolating valve of No.2 control air reducing valve', EM = 'Control air emergency supply valve', DR = 'Control air: low points of the lines drained';
    const show = (wrong) => {
      const x = ic('inport'); g.prepare(x); x.exam('begin', { no: 'oow-4711' }); x.exam('ask', { no: 'oow-4711', i: 1, n: 1, kind: 'gd', text: Q.q, more: Q.lines, gd: 'ctlairtest' }); const open = JSON.stringify(x.s.exam).includes(Q.pts[1].t); x.run(5); const at0 = demoSteps(x.s).filter((y) => y.met && !y.hold).length;
      if (wrong) { x.valve('caRv1', 0, RV1); x.valve('caRv2', 0, RV2); x.run(600); x.valve('caRv1', 1, RV1); x.valve('caRv2', 1, RV2); x.run(120); }
      x.set('air.ca.drainReq', 1, DR); x.run(3); x.set('air.ca.drainReq', 1, DR); x.run(3); x.valve('caRv1', 0, RV1); until(x, (z) => z.air.ca.rv === 2, 400, 1); x.run(30); x.valve('caRv1', 1, RV1); x.run(60);
      x.valve('caEm', 1, EM); x.valve('caRv1', 0, RV1); x.valve('caRv2', 0, RV2); until(x, (z) => z.air.ca.rv === 3, 600, 1); x.run(30); x.valve('caRv1', 1, RV1); x.valve('caRv2', 1, RV2); x.valve('caEm', 0, EM); x.run(60); x.exam('done');
      const st = demoSteps(x.s), v = examView(x.s); return { open, at0, st, got: v.steps.map(([m]) => (m ? 1 : 0)), done: v.done, mark: EXREC.mark(Q.pts, v.steps.map(([m]) => (m ? 1 : 0))), p: x.s.air.pCtl };
    };
    const a = show(false), b = show(true), broken = b.st.filter((x) => !x.met).map((x) => x.text);
    const sheet = (bad, prac) => EXREC.validateExam({ id: 'i09', no: 'oow-4711', level: 'oow', name: 'Candidate', by: 'Examiner', at: '2026-01-01T09:00:00Z', dec: 'met', prac, qs: P.map((x) => { const y = EXAM.question(x.key); return { key: x.key, kind: y.kind, fn: x.fn, comp: y.comp, q: y.q, pts: y.pts.map((p) => ({ e: p.e, n: p.n, t: p.t })), got: y.pts.map((p) => (x.fn === bad ? 0 : p.n)), seen: 1 }; }) });
    const pr = (score) => ({ ex: 'arrival', title: 'Arrival', score, pass: 70 }), R = [sheet('', pr(80)), sheet('E', pr(80)), sheet('', pr(60))].map((r) => EXREC.result(r)), closed = EXREC.validateExam({ ...sheet('E', pr(80)), dec: 'met' });
    const pass = same && right && Math.abs(val / now - 1) <= 0.03 && told && !a.open && a.got.every(Boolean) && a.done === 1 && a.mark.v === 'yes' && broken.length === 1 && /never below 5.5 bar/.test(broken[0]) && b.p > 6.9 && b.mark.v !== 'yes' && R[0].met && !R[1].met && R[1].low.join() === 'E' && !R[2].met && closed.dec === 'met';
    return { pass, obs: `paper oow-4711: ${P.length} questions, drawn twice: ${same ? 'the same' : 'DIFFERENT'}; ${papers.map(([e, p]) => `${e.table} ${p.length}`).join(', ')}, functions and tables ${right ? 'right' : 'WRONG'}; lubricating oil pressure ${val} bar in the key points, ${now.toFixed(2)} bar at the plant, limits ${lim.join(', ')} bar; demonstration: ${a.at0} step at the start, ${a.got.filter(Boolean).length} of ${a.got.length} at the end, ${EXREC.VERDICTS[a.mark.v]}; with the supply shut for ten minutes: not kept "${broken.join('; ')}", ${b.p.toFixed(1)} bar at the end, ${EXREC.VERDICTS[b.mark.v]}; suggestions: ${R.map((r) => (r.met ? 'met' : 'not met')).join(', ')} (${R.map((r) => Math.round(r.pct) + ' %').join(', ')}); decision in the record: ${closed.dec}` };
  });

test('I-10', '[2.2.1.4], [2.2.1.5], [2.2.1.6], [2.2.1.7]', 'Debriefing: the course of an exercise against an independent record, readings with their limits, a start from a marked moment, the course kept with the result',
  'At sea begin watch drill No. 4711 of level 2 (its malfunction is not announced). Note at every step of the calculation, apart from the program under test, which alarms come up and go, the worst value of each while it stands, the lowest lubricating oil pressure and the highest load of the busbar. After four minutes test an alarm channel; after five minutes set a short circuit at the running lubricating oil pump; acknowledge 45 s after it, order HALF AHEAD 40 s later, trip the running generator engine after another 90 s, acknowledge after 30 s and report it. End the exercise. Compare the course with the notes; replay from the moment of the first acknowledgement and go on from there; take the course kept for the class server through its file form.',
  'While the exercise runs the course shows no malfunction. After its end every alarm of the notes is in the course with its time within one second, the channel test is not counted, and every malfunction has its time, its first alarm, the time of the acknowledgement and the first action as they were carried out. The extremes of the curves agree with the notes within 3 %. Every alarm with a limit has its worst value: beyond the limit, and not better than the one in the notes. During the replay the course stays whole; the plant goes on from the marked moment. The form for the server gives the same numbers.',
  'The guidance to 2.2.1.5 asks for selected parameters that are monitored, compared with norm values and presented understandably after the exercise. Times and values in a debriefing have to be right, or the discussion is about the simulator.',
  () => {
    const sim = ic('sea'), scn = new ScenarioEngine(sim), rec = new Recorder(sim); sim.run(5); scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 })); rec.reset(); const T0 = sim.s.scn.t0, up = {}, seen = [], now = () => sim.s.t - T0, D = Object.fromEntries(ALARMS.map((a) => [a.tag, a])); let lo = 99, hi = 0; for (const [k, v] of Object.entries(sim.s.al.st)) up[k] = v.a;
    const go = (n) => { for (let i = 0; i < n * 20; i++) { sim.step(); for (const k in sim.s.al.st) { const v = sim.s.al.st[k]; if (!!v.a !== !!up[k]) { if (v.a) seen.push({ k, a: now() }); else { const x = seen.filter((y) => y.k === k).pop(); if (x) x.z = now(); } } up[k] = v.a; if (v.a && D[k] && D[k].type !== 'on') { const x = seen.filter((y) => y.k === k).pop(), q = D[k].fn(sim.s); if (x) x.w = x.w === undefined ? q : D[k].type === 'lo' ? Math.min(x.w, q) : Math.max(x.w, q); } } lo = Math.min(lo, sim.s.lo.pIn); hi = Math.max(hi, READ('Bus load')(sim.s)); } };
    const READ = (n) => READINGS.find((r) => r[0] === n)[3], C = COURSE, tasks = scn.active.tasks;
    go(240); const quiet = C.course(sim.s, { tasks }); sim.set('al.testT', 0, null); sim.set('al.test', 'ME-JW-TH', 'Alarm channel test'); go(60); const tSc = now(); sim.fault('sc_lop1', 1); go(45); const tAck = now(); sim.ack(); go(40); const tAct = now(); sim.telegraph(7); go(90); const tDg = now(); sim.fault('dg_trip1', 1); go(30); sim.ack(); scn.report('dg_trip1'); go(120); const running = C.course(sim.s, { tasks }), before = now(); scn.finish();
    const c = C.course(sim.s, { tasks, open: 1 }), mine = c.alarms.filter((x) => !x.was && !x.test), notes = seen.filter((x) => x.k !== 'ME-JW-TH'), gap = Math.max(...notes.map((x) => Math.min(...mine.filter((y) => y.tag === x.k).map((y) => Math.abs(y.a - x.a) + (x.z === undefined ? (y.z === null ? 0 : 99) : Math.abs((y.z ?? 1e9) - x.z)))))), f = Object.fromEntries(c.faults.map((x) => [x.id, x])), sc = f.sc_lop1, dg = f.dg_trip1;
    const col = (n) => READINGS.findIndex((r) => r[0] === n), sp = (n) => C.span(rec.track, col(n)), cLo = sp('LO inlet press.').lo, cHi = sp('Bus load').hi, w = mine.filter((x) => D[x.tag].type !== 'on').map((x) => [x, C.worst(c, rec.track, x), notes.filter((y) => y.k === x.tag).sort((p, q) => Math.abs(p.a - x.a) - Math.abs(q.a - x.a))[0]]), beyond = w.length >= 2 && w.every(([x, v, y]) => { const d = D[x.tag], m = (a, b) => (d.type === 'lo' ? a <= b + 0.01 * Math.abs(b) : a >= b - 0.01 * Math.abs(b)); return !!v && !!y && m(v.v, d.lim) && (y.w === undefined || m(v.v, y.w)); });
    const kept = C.readCourse(JSON.parse(JSON.stringify(C.slimCourse(c, rec.track)))), same = JSON.stringify(C.alarmFigures(kept.c)) === JSON.stringify(C.alarmFigures(c)) && kept.c.faults.length === c.faults.length;
    const rpmThen = rec.track.v[rec.track.t.findIndex((t) => t >= T0 + tAck)][col('ME rpm')]; rec.enter(); rec.seek(T0 + tAck); const fin = rec.final(), whole = C.course(fin.s, { log: fin.log, tasks, open: 1 }), at = now(), rpm = Math.abs(sim.s.me.rpm); rec.resumeHere(); sim.run(30); const on = now() > tAck + 29 && !sim.s.scn.ended;
    const t = (x) => (x === null || x === undefined ? 'none' : x.toFixed(1)), times = sc && dg && Math.abs(sc.on - tSc) < 1 && sc.at - sc.on < 5 && Math.abs(sc.ack - tAck) < 1 && Math.abs(sc.act - tAct) < 1 && Math.abs(dg.on - tDg) < 1 && dg.ack - dg.on > 25 && dg.ack - dg.on < 35 && dg.rep !== null;
    return { pass: !quiet.faults.length && !running.faults.length && c.faults.length >= 3 && mine.length === notes.length && gap <= 1 && c.alarms.some((x) => x.test && x.tag === 'ME-JW-TH') && times && Math.abs(cLo / lo - 1) <= 0.03 && Math.abs(cHi / hi - 1) <= 0.03 && beyond && same && Math.abs(whole.L - before) < 1 && whole.alarms.length === c.alarms.length && Math.abs(at - tAck) < 1 && Math.abs(rpm / rpmThen - 1) < 0.01 && on,
      obs: `${notes.length} alarms noted, ${mine.length} in the course, largest difference ${gap.toFixed(1)} s, channel test ${c.alarms.some((x) => x.test) ? 'marked' : 'MISSING'}; malfunctions while it runs ${running.faults.length}, after the end ${c.faults.length}; short circuit set at ${t(tSc)} s (course ${t(sc && sc.on)}), acknowledged ${t(tAck)} (${t(sc && sc.ack)}), first action ${t(tAct)} (${t(sc && sc.act)}); lowest lubricating oil pressure ${lo.toFixed(2)} bar (${cLo.toFixed(2)}), highest load ${hi.toFixed(0)} kW (${cHi.toFixed(0)}); worst values: ${w.map(([x, v]) => `${x.tag} ${v ? v.say : 'MISSING'}`).join(', ')}${beyond ? '' : ', NOT as noted'}; replay opened at ${t(at)} s with ${rpm.toFixed(1)} r/min, the course stays ${whole.L.toFixed(0)} s long; went on from there ${on ? 'yes' : 'NO'}; form for the server ${same ? 'the same numbers' : 'DIFFERENT'}` };
  });

test('I-11', '[2.2.1.4], [2.2.1.6], [2.2.1.7]', 'Recording of an exercise at the desk of the instructor: the plant of the trainee at every moment, replay at other speeds, continuing from a replay position, the plant of the desk untouched',
  'On the plant of a trainee begin watch drill No. 4711 of level 2 at sea and keep the watch for one hour: orders from the bridge, pumps started, a call to the engine room, two malfunctions, alarms acknowledged, an alarm channel tested, a note. Keep the whole state of the plant apart from the program under test at six moments that do not fall on a stored state. End the exercise and pack the recording as it goes to the class server. On a second plant that lies in port with its own recording open the packed recording; go to each of the six moments; replay four minutes at ten times and two minutes at half speed; continue from the third moment with an order of its own; leave the replay. Open a recording cut off in the middle and one with a command for the browser in its words.',
  'At each of the six moments the state of the second plant is the one kept apart, value by value, and so is its event log. Replayed at ten times and at half speed the plant passes through the same states, in the time that belongs to the speed. From the third moment the plant goes on and obeys. After leaving, the plant and the recording of the desk are as they were. The cut recording is refused and changes nothing; the words of the other one arrive as words.',
  'The instructor has to be able to discuss with a trainee what happened, and not something like it. The six moments lie up to a minute after a stored state: between them the plant is computed again from the actions of the trainee.',
  async () => {
    const sim = ic('sea'), scn = new ScenarioEngine(sim), rec = new Recorder(sim); scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 })); rec.reset(); const T0 = sim.s.t, whole = (s) => { const { log, ...x } = s; return [JSON.stringify(x), JSON.stringify(log)]; }, truth = [], keep = () => truth.push([sim.s.t, ...whole(sim.s)]);
    sim.run(200); sim.bridge(7); sim.telegraph(7); sim.run(317.3); keep(); sim.motor('swp2', 'start'); sim.com('dial', { at: 'ecr', to: 'loc' }); sim.run(401.65); sim.com('end', { at: 'ecr', id: (sim.s.com.calls[0] || {}).id }); keep(); sim.set('al.testT', 0, null); sim.set('al.test', 'ME-JW-TH', 'Alarm channel test'); sim.run(500.2); keep(); const order3 = sim.s.mec.bridgeOrder;
    sim.fault('sc_lop1', 1); sim.run(45); sim.ack(); sim.run(601.95); keep(); rec.note('NOTE   second pump started late'); sim.fault('inj3', 0.7); sim.run(640.4); keep(); sim.ack(); sim.bridge(9); sim.telegraph(9); sim.run(727.1); keep(); sim.run(3600 - (sim.s.t - T0)); scn.finish(); sim.run(2);
    const pack = await zip(rec.pieces({ station: 'Trainee' }, 60)), text = await unzip(pack), file = JSON.parse(text), at = file.frames.map((f) => f.t), gap = Math.max(...at.map((t, i) => (i ? t - at[i - 1] : 0))), off = truth.map(([t]) => t - at.filter((x) => x <= t).pop());
    const desk = ic('inport'); const own = new ScenarioEngine(desk), r2 = new Recorder(desk); r2.reset(); desk.run(60); desk.motor('swp2', 'start'); desk.run(33); const before = [...whole(desk.s), r2.frames.length, r2.cmds.length], opened = r2.import(text); let ms = 0;
    const same = truth.map(([t, a, b]) => { const w = Date.now(); r2.seek(t); ms = Math.max(ms, Date.now() - w); const [x, y] = whole(desk.s); return x === a && y === b; }), last = same.length;
    const play = (from, sec, speed) => { r2.seek(from); r2.speed = speed; r2.playing = true; let real = 0; while (desk.s.t < from + sec && real < 2000) { r2.play(0.25); real += 0.25; } r2.playing = false; const t = desk.s.t, a = whole(desk.s); r2.seek(t); const b = whole(desk.s); return { ok: a[0] === b[0] && a[1] === b[1], real, due: sec / speed }; }, p10 = play(truth[1][0], 240, 10), p05 = play(truth[3][0], 120, 0.5);
    r2.seek(truth[2][0]); r2.resumeHere(); const on = !r2.replaying && !desk.s.scn.ended && desk.s.mec.bridgeOrder === order3; desk.bridge(4); desk.telegraph(4); desk.run(20); const obeys = desk.s.mec.bridgeOrder === 4 && desk.s.t > truth[2][0] + 19;
    const d2 = ic('inport'), e2 = new ScenarioEngine(d2), r3 = new Recorder(d2); r3.reset(); d2.run(60); d2.motor('swp2', 'start'); d2.run(33); r3.import(text); r3.seek(truth[4][0]); r3.exit(); const back = JSON.stringify([...whole(d2.s), r3.frames.length, r3.cmds.length]) === JSON.stringify(before);
    let refused = ''; try { r3.import(text.slice(0, text.length >> 1)); } catch (e) { refused = e.name; } const untouched = JSON.stringify(whole(d2.s)) === JSON.stringify(before.slice(0, 2)) && !r3.replaying; const bad = JSON.parse(text); bad.log[5].x += '<img src=x onerror=stop()>'; bad.final.name = '<script>stop()</script>'; r3.import(JSON.stringify(bad)); r3.seek(1e9); const words = JSON.stringify(d2.s), plain = !/<(img|script|\/)/.test(words) && words.includes('img src=x'); r3.exit();
    const pass = last === 6 && same.every(Boolean) && off.every((x) => x > 0.04) && gap <= 60.1 && p10.ok && p05.ok && Math.abs(p10.real / p10.due - 1) < 0.02 && Math.abs(p05.real / p05.due - 1) < 0.02 && on && obeys && back && !!refused && untouched && plain && !!own && !!e2 && opened.station === 'Trainee';
    return { pass, obs: `one hour: ${file.frames.length} stored states, ${file.cmds.length} entries in the journal, ${file.log.length} in the event log, ${(text.length / 1e6).toFixed(1)} MB, packed ${(pack.size / 1e6).toFixed(2)} MB, at most ${gap.toFixed(0)} s between two states; six moments ${off.map((x) => x.toFixed(1)).join(', ')} s after a stored state: ${same.map((x) => (x ? 'the same plant and log' : 'DIFFERENT')).filter((x, i, l) => l.indexOf(x) === i).join(' / ')}, longest computation ${ms} ms; four minutes at ten times in ${p10.real} s, two at half speed in ${p05.real} s, ${p10.ok && p05.ok ? 'the same states' : 'DIFFERENT states'}; went on from ${Math.round(truth[2][0] - T0)} s: ${on && obeys ? 'yes, and obeys' : 'NO'}; the plant of the desk afterwards ${back ? 'as before' : 'CHANGED'}; a recording cut off: ${refused ? 'refused' : 'TAKEN'}${untouched ? ', nothing changed' : ', CHANGED'}; words that are a command for the browser ${plain ? 'stay words' : 'DO NOT stay words'}` };
  });

// ------------------------------------------------------------------ run
const results = [];
const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);   // --only=P-16,B-06 runs those tests and prints only
// SHARD=i/n runs every n-th part only (tools/test-all.mjs spreads a long check over the processor cores)
const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number); let shardK = 0; const mine = () => shardK++ % shardN === shardI;
// --part=<directory> keeps the results of the part that ran; --merge=<directory> writes the programme and the report from the parts of one complete run
const arg = (name) => (process.argv.find((x) => x.startsWith(`--${name}=`)) || '').slice(name.length + 3), partDir = arg('part'), mergeDir = arg('merge');
if (shardN > 1 && !process.argv.includes('--check')) throw new Error('SHARD is for --check runs: the report needs every test');
const kept = mergeDir ? readdirSync(mergeDir).filter((f) => /^dnv-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(path.join(mergeDir, f), 'utf8'))) : [];
for (const t of T) {
  if (only ? !only.split(',').includes(t.id) : !mine()) continue;
  if (mergeDir) {
    const r = kept.filter((k) => k.id === t.id); if (r.length !== 1 || r[0].version !== RELEASE.version) throw new Error(`${t.id}: ${r.length} results in ${mergeDir}, one of release ${RELEASE.version} needed`);
    results.push({ ...t, pass: r[0].pass, obs: r[0].obs, ms: r[0].ms }); continue;
  }
  const w0 = Date.now(); let r;
  try { r = await t.run(); } catch (e) { r = { pass: false, obs: 'ERROR ' + e.message }; }
  results.push({ ...t, ...r, ms: Date.now() - w0 });
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${t.id}  ${t.title}\n        ${r.obs}`);
}
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed} of ${results.length} functional tests passed`);
if (partDir) { mkdirSync(partDir, { recursive: true }); writeFileSync(path.join(partDir, `dnv-${shardI + 1}of${shardN}.json`), JSON.stringify(results.map((r) => ({ id: r.id, pass: r.pass, obs: r.obs, ms: r.ms, version: RELEASE.version })))); }

if (!process.argv.includes('--check') && !only) {
  const dir = new URL('../docs/dnv-st-0033/', import.meta.url); mkdirSync(dir, { recursive: true });
  const head = `Simulator software release ${RELEASE.version} (${RELEASE.date}) · model: ${RELEASE.model}`;
  writeFileSync(new URL('test-programme.md', dir), `# Test programme for functionality\n\n${head}\n\nDocument required by DNV-ST-0033 [1.8.4] (function area machinery operation, classes C and D). Each test names the requirement addressed, the procedure, what is observed and the acceptance criterion with its justification. The tests are operational: they use the same commands as a trainee or instructor. They are executed automatically on the simulation core with \`npm run dnv\`; for a witnessed test the same procedures are carried out by hand on the operator pages named in the operation manual.\n\nGenerated by \`tools/dnv.mjs\` – do not edit by hand.\n\n${results.map((r) => `## ${r.id} ${r.title}\n\n- **Requirement:** ${r.ref}\n- **Procedure:** ${r.procedure}\n- **Acceptance criterion:** ${r.criterion}\n- **Justification:** ${r.why}\n`).join('\n')}`);
  writeFileSync(new URL('test-report.md', dir), `# Functional test report\n\n${head}\n\nRun of the test programme (\`test-programme.md\`) on ${new Date().toISOString().slice(0, 10)}: **${results.length - failed} of ${results.length} tests passed**.\n\n| Test | Requirement | Result | Observed |\n|---|---|---|---|\n${results.map((r) => `| ${r.id} ${r.title} | ${r.ref} | ${r.pass ? 'PASS' : '**FAIL**'} | ${r.obs.replace(/\|/g, '/')} |`).join('\n')}\n\nThis report is produced by the software itself. It is evidence for the developer's own verification; it does not replace the tests witnessed by the certifying body ([1.9.2]).\n`);
  console.log('written: docs/dnv-st-0033/test-programme.md, test-report.md');
}
process.exit(failed ? 1 : 0);
