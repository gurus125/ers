// Simulator core: owns the (JSON-serialisable) plant state, runs the fixed-step integration and
// exposes logged operator commands.
import { MOTORS, newMotor, TELEGRAPH, motorIds } from './plant.js';
import { faultShip, fits, shipOf } from './ships.js';
import { FAULT_BY_ID } from './faults.js';
import { stepMs, upgradeMs } from '../models/msplant.js';
import { stepMsCtl } from '../models/msctl.js';
import { initAlarms, stepAlarms, ackAlarms, initWatch, stepWatch } from './alarms.js';
import { initME, stepME } from '../models/mainengine.js';
import { initMEC, stepMEC, upgradeMEC } from '../models/mecontrol.js';
import { initShip, stepShip } from '../models/ship.js';
import { initEL, stepEL, genStart, genStop, genEstop, genClose, genOpen, genReset, upgradeEL } from '../models/electrical.js';
import { initCooling, stepCooling, upgradeCooling } from '../models/cooling.js';
import { FW, upgradeFeed } from '../models/feedwater.js';
import { initLube, stepLube, upgradeLube } from '../models/lube.js';
import { upgradeLoSys } from '../models/losys.js';
import { initFuel, stepFuel, upgradeFuel } from '../models/fuel.js';
import { upgradeFoSys } from '../models/fosys.js';
import { newStartAir, stepStartAir, upgradeStartAir } from '../models/startair.js';
import { EG, upgradeEconomiser } from '../models/economiser.js';
import { upgradeSeparators } from '../models/separator.js';
import { initAir, stepAir, upgradeAirTemp } from '../models/air.js';
import { initMotorStart, upgradeMotorStart } from '../models/motorstart.js';
import { upgradeCtlAir } from '../models/ctlair.js';
import { upgradeCompressors } from '../models/compressor.js';
import { upgradeFwg } from '../models/fwg.js';
import { upgradeBoiler } from '../models/boiler.js';
import { upgradeSteering } from '../models/steering.js';
import { EMG, initEmGen, upgradeEmGen, startEmGen } from '../models/emgen.js';
import { upgradeIncin, chargeSolid } from '../models/incin.js';
import { STP, upgradeSewage, takeSample, sewageInService } from '../models/sewage.js';
import { upgradeErFire, fireCmd, ZONES } from '../models/erfire.js';
import { upgradeErVent, ventCmd } from '../models/ervent.js';
import { upgradeBilge } from '../models/bilge.js';
import { newHps, stepHps, upgradeHps } from '../models/hps.js';
import { initShaft, stepShaft, upgradeShaft } from '../models/shaft.js';
import { initFiremain, stepFiremain, upgradeFiremain } from '../models/firemain.js';
import { initSteam, stepSteam, burnerReset } from '../models/steam.js';
import { initAux, initWaste, stepAux } from '../models/aux.js';
import { initOws, stepOws, upgradeOws } from '../models/owsep.js';
import { initPTO, sgCmd, tgCmd } from '../models/pto.js';
import { initHull, stepHull, bunkerCmd } from '../models/hull.js';
import { upgradeBallast, bwtsBlock } from '../models/ballast.js';
import { initEmission, stepEmission } from '../models/emission.js';
import { initInertGas, stepInertGas, upgradeInertGas } from '../models/inertgas.js';
import { initCargoHyd, stepCargoHyd, upgradeCargoHyd } from '../models/cargohyd.js';
import { stepDeck, upgradeDeck } from '../models/deckmach.js';
import { initFoam, stepFoam, upgradeFoam } from '../models/foam.js';
import { initDgAux, stepDgAux, upgradeDgAux } from '../models/dgaux.js';
import { initDgFuel, stepDgFuel, upgradeDgFuel } from '../models/dgfuel.js';
import { initMop, stepMop, upgradeMop } from '../models/mop.js';
import { initEcs, stepEcs, upgradeEcs } from '../models/ecs.js';
import { initHullProt, stepHullProt, upgradeHullProt } from '../models/hullprot.js';
import { initGasDet, stepGasDet, upgradeGasDet } from '../models/gasdet.js';
import { initDock, stepDock, upgradeDock } from '../models/dock.js';
import { initGasFuel, stepGasFuel, upgradeGasFuel } from '../models/gasfuel.js';
import { initLngBunker, stepLngBunker, upgradeLngBunker } from '../models/lngbunker.js';
import { initTorsion, stepTorsion, upgradeTorsion } from '../models/torsion.js';
import { initCrank, stepCrank, upgradeCrank } from '../models/crank.js';
import { initCrankcase, stepCrankcase, upgradeCrankcase } from '../models/crankcase.js';
import { initEse, stepEse, upgradeEse } from '../models/ese.js';
import { initFlooding, stepFlooding, upgradeFlooding } from '../models/flooding.js';
import { initSteamLine, stepSteamLine, upgradeSteamLine } from '../models/steamline.js';
import { initShortCircuit, stepShortCircuit, upgradeShortCircuit } from '../models/shortcircuit.js';
import { initBurner, upgradeBurner } from '../models/burner.js';
import { initSeakeeping, stepSeakeeping, upgradeSeakeeping } from '../models/seakeeping.js';
import { initBess, stepBess, upgradeBess } from '../models/bess.js';
import { initVibration, stepVibration, upgradeVibration } from '../models/vibration.js';
import { initFuelQ, stepFuelQ, upgradeFuelQ } from '../models/fuelq.js';
import { initEgcWash, stepEgcWash, upgradeEgcWash } from '../models/egcwash.js';
import { initOdme, stepOdme, upgradeOdme } from '../models/odme.js';
import { initStrength, stepStrength, upgradeStrength } from '../models/strength.js';
import { initCow, stepCow, upgradeCow } from '../models/cow.js';
import { initTankAtm, stepTankAtm, upgradeTankAtm } from '../models/tankatm.js';
import { fireDetAction, initFireDet, stepFireDet, upgradeFireDet, zoneSwitch } from '../models/firedet.js';
import { initCylCond, stepCylCond, upgradeCylCond } from '../models/cylcond.js';
import { initEpl, stepEpl, upgradeEpl } from '../models/epl.js';
import { initHvsc, stepHvsc, upgradeHvsc } from '../models/hvsc.js';
import { initBoilerSurvey, stepBoilerSurvey, upgradeBoilerSurvey } from '../models/boilersurvey.js';
import { initPlume, stepPlume, upgradePlume } from '../models/plume.js';
import { initCctv, stepCctv, upgradeCctv } from '../models/cctv.js';
import { comAction, heardMsg, initComms, stepComms, upgradeComms } from '../models/comms.js';
import { initRound, roundAction, stepRound, upgradeRound } from '../models/round.js';
import { examAction, initExam, stepExam, upgradeExam } from './exam-run.js';
import { ACTIONS } from './actions.js';
import { initThruster, stepThruster, upgradeThruster, thrusterBlock } from '../models/thruster.js';
import { initWaterMist, stepWaterMist, upgradeWaterMist } from '../models/watermist.js';
import { initInsul, stepInsul } from '../models/insul.js';
import { initVoyage, stepVoyage } from '../models/voyage.js';
import { initMaint, stepMaint, upgradeMaint } from '../models/maint.js';
import { initChem, stepChem } from '../models/chem.js';
import { initHvac, stepHvac } from '../models/hvac.js';
import { initDomestic, stepDomestic } from '../models/domestic.js';
import { initProvision, stepProvision, upgradeProvision } from '../models/provision.js';
import { initOrb, stepOrb } from '../models/orb.js';
import { fastLayout } from './util.js';

export const VERSION = 3;
export const DT = 0.05;
/**
 * The command interface. Whatever a person does to the plant goes through one of these: so it is kept in the journal of the recording, is refused
 * while a replay is shown, and reaches the plant from a further window or from a station of a watch team. The recorder and the link take their lists from here.
 */
export const COMMANDS = ['motor', 'valve', 'set', 'ack', 'telegraph', 'bridge', 'gen', 'edg', 'incin', 'sgen', 'tgen', 'bunker', 'burnerReset', 'vent', 'fire', 'sewage', 'com', 'round', 'exam', 'act', 'exercise', 'fault', 'schedule', 'unschedule'];

// duty / stand-by pump pairs: [a, b, pressure function, low limit]
const PAIRS = [
  ['swp1', 'swp2', (s) => s.sw.p, 1.0], ['ltp1', 'ltp2', (s) => s.lt.p, 1.4], ['jwp1', 'jwp2', (s) => s.ht.p, 1.8],
  ['lop1', 'lop2', (s) => s.lo.pIn, 1.8], ['fsp1', 'fsp2', (s) => s.fo.pSup, 3.0], ['fcp1', 'fcp2', (s) => s.fo.eng.p, 5.5],
  ['bfw1', 'bfw2', (s) => s.stm.pFw, FW.pLow], ['egc1', 'egc2', (s) => s.stm.ege.flow, EG.flowLow], ['sgp1', 'sgp2', (s) => 9, 0],
];
const PAIRS_MS = [...PAIRS.filter(([a]) => a !== 'jwp1' && a !== 'lop1'), ['cph1', 'cph2', (s) => s.ms.cpp.p, 13]];           // the pumps of its engines: msplant.js

export function coldState() {
  const s = {
    ver: VERSION, t: 0, clock: 8 * 3600, seed: 12345,
    env: { tSea: 22, tAir: 28, rh: 60, tER: 30, pAmb: 1.013, weather: 0, ice: 0, deckLoad: 0.2, inPort: 1, accHeat: 0.5, depth: 40, hs: -1, tw: -1, seaFrom: -1, wind: -1, windFrom: -1, smz: 0 },
    f: {}, v: {}, m: {}, ctl: {}, sb: {}, log: [], scn: null, name: 'Cold ship',
  };
  for (const id of motorIds(s)) s.m[id] = newMotor();
  s.al = initAlarms(); initWatch(s);
  s.me = initME(); s.mec = initMEC(); s.ship = initShip(); s.el = initEL(); s.el.edg.auto = 0; initEmGen(s); initMotorStart(s);
  initSteam(s); initAux(s); initOws(s); initWaste(s); initCooling(s); initLube(s); initFuel(s); initAir(s); initPTO(s); initHull(s); initEmission(s); initInertGas(s); initCargoHyd(s); initFoam(s); initThruster(s); initWaterMist(s); initInsul(s); initHvac(s); initDomestic(s); initProvision(s); initVoyage(s); initMaint(s); initChem(s); initOrb(s);
  initDgAux(s); initDgFuel(s); initMop(s); initEcs(s); initHullProt(s); initGasDet(s); initDock(s); initGasFuel(s); initLngBunker(s); initTorsion(s); initCrank(s); initCrankcase(s); initEse(s); initFlooding(s); initSteamLine(s); initShortCircuit(s); initBurner(s); initSeakeeping(s); initBess(s); initVibration(s); initFuelQ(s); initEgcWash(s); initOdme(s); initStrength(s); initCow(s); initTankAtm(s); initFireDet(s); initCylCond(s); initEpl(s); initHvsc(s); initBoilerSurvey(s); initPlume(s); initCctv(s);
  s.hps = newHps();
  initShaft(s);
  initFiremain(s);
  initComms(s); initRound(s); initExam(s);
  s.sa = newStartAir(); s.sa.tStill = 86400;
  return s;
}

/** A malfunction of machinery that the ship of this state does not have. */
const foreign = (id, s) => { const m = id.startsWith('trip_') ? MOTORS[id.slice(5)] : null, k = m ? m.ship : faultShip(id); return !!k && k !== shipOf(s); };

export class Sim {
  constructor() {
    this.s = coldState(); fastLayout(this.s.v);
    this.speed = 1; this.frozen = false; this.hooks = []; this.onLog = null;
    this.actor = '';                 // who gives the commands being executed (watch team station), for the event log
    this.log = this.log.bind(this);
  }

  // ---------------- time stepping ----------------
  step() {
    const s = this.s, dt = DT, ms = s.plant === 'ms';             // ms: the second ship, with another propulsion plant (ships.js, msplant.js)
    // processes that take minutes or hours are worked out every fifth step (0.25 s), each in its own turn
    const turn = Math.round(s.t / dt) % 5, dt5 = 5 * dt;
    if (s.sched && s.sched.length) {                       // malfunctions armed by the instructor for a later time
      for (const e of s.sched) if (s.t >= e.t) this.fault(e.id, e.sev);
      s.sched = s.sched.filter((e) => s.t < e.t);
    }
    stepWatch(s, dt);
    stepAlarms(s, dt, this.log);
    if (!ms) {
      stepEcs(s, dt, this.log);
      stepLngBunker(s, dt, this.log);
      stepGasFuel(s, dt, this.log);
      stepTorsion(s, dt, this.log);
      stepCrank(s, dt, this.log);
      stepCrankcase(s, dt, this.log);
    }
    stepEse(s, dt, this.log);
    stepFlooding(s, dt, this.log);
    stepSteamLine(s, dt, this.log);
    if (ms) stepMsCtl(s, dt, this.log); else stepMEC(s, dt);
    stepEL(s, dt, this.log);
    stepShortCircuit(s, dt, this.log);
    stepBess(s, dt, this.log);
    if (turn === 0) stepVibration(s, dt5, this.log);
    stepFuelQ(s, dt, this.log);
    stepEgcWash(s, dt, this.log);
    stepOdme(s, dt, this.log);
    if (turn === 1) { stepStrength(s, dt5, this.log); stepPlume(s, dt5, this.log); }
    stepCow(s, dt, this.log);
    if (turn === 2) { stepTankAtm(s, dt5, this.log); stepCctv(s, dt5, this.log); }
    if (turn === 3) { stepFireDet(s, dt5, this.log); stepComms(s, dt5, this.log); }
    if (turn === 4) { if (!ms) stepCylCond(s, dt5, this.log); stepRound(s, dt5, this.log); stepExam(s, dt5); }
    if (!ms) stepEpl(s, dt, this.log);
    stepHvsc(s, dt, this.log);
    stepBoilerSurvey(s, dt, this.log);
    stepDgAux(s, dt, this.log);
    stepDgFuel(s, dt, this.log);
    if (!ms) stepMop(s, dt, this.log);
    stepInsul(s, dt, this.log);
    this.standby(dt);
    stepAir(s, dt, this.log);
    stepCooling(s, dt);
    if (!ms) stepLube(s, dt);
    stepShaft(s, dt);
    if (!ms) stepHps(s, dt);
    stepFuel(s, dt);
    stepSteam(s, dt, this.log);
    stepFiremain(s, dt);
    stepFoam(s, dt, this.log);
    stepDock(s, dt, this.log);
    stepHullProt(s, dt, this.log);
    stepGasDet(s, dt, this.log);
    stepWaterMist(s, dt, this.log);
    stepAux(s, dt);
    stepOws(s, dt, this.log);
    stepHvac(s, dt);
    stepDomestic(s, dt);
    stepProvision(s, dt);
    stepHull(s, dt, this.log);
    stepDeck(s, dt, this.log);
    stepEmission(s, dt);
    stepCargoHyd(s, dt, this.log);
    stepInertGas(s, dt);
    stepThruster(s, dt, this.log);
    if (ms) stepMs(s, dt, this.log); else { stepME(s, dt, this.log); stepStartAir(s, dt, this.log); }
    stepSeakeeping(s, dt, this.log);
    stepShip(s, dt);
    stepVoyage(s, dt, this.log);
    stepMaint(s, dt, this.log);
    stepChem(s, dt, this.log);
    stepOrb(s, dt, this.log);
    for (const h of this.hooks) h(this, dt);
    s.t += dt; s.clock = (s.clock + dt) % 86400;
    // edge-triggered event records
    const el = s.el;
    if (el.lastSync) { this.log(el.lastSync, 'event'); el.lastSync = ''; }
    if (el.note) { this.log(el.note, 'event'); el.note = ''; }
    if (s.mec.note) { this.log(s.mec.note, 'event'); s.mec.note = ''; }               // test records of the electrical plant
  }
  /** Advance by simulated seconds. */
  run(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) this.step(); }
  /** Called from the UI timer with elapsed wall-clock seconds. */
  advance(realDt) {
    if (this.frozen) return;
    this.acc = (this.acc || 0) + Math.min(realDt, 0.5) * this.speed;
    let n = Math.floor(this.acc / DT);
    this.acc -= n * DT;
    n = Math.min(n, 4000);
    for (let i = 0; i < n; i++) this.step();
  }

  standby(dt) {
    const s = this.s;
    for (const [a, b, pf, lim] of s.plant === 'ms' ? PAIRS_MS : PAIRS) {
      for (const [sb, duty] of [[a, b], [b, a]]) {
        const S = s.m[sb], D = s.m[duty];
        if (!S.stby || S.cmd || S.trip || S.iso) continue;
        const live = MOTORS[sb].bus === 'msb' ? s.el.bus.live : s.el.esb.live;
        if (!live || !D.cmd) { s.sb[sb] = 0; continue; }
        const lostFeed = !D.on && MOTORS[duty].bus !== MOTORS[sb].bus;          // duty pump dead, stand-by fed from the other board
        const low = D.trip || lostFeed || (D.on && pf(s) < lim);
        s.sb[sb] = low ? (s.sb[sb] || 0) + dt : 0;
        if (s.sb[sb] > (D.trip ? 0.5 : 4)) {
          S.cmd = 1; S.stby = 0; s.sb[sb] = 0;
          this.log(`AUTO   Stand-by start: ${MOTORS[sb].name}`, 'event');
        }
      }
    }
  }

  // ---------------- event log ----------------
  log(text, kind = 'event', v) {
    const s = this.s;
    const e = { t: s.t, c: s.clock, k: kind, x: text }; if (v !== undefined) e.v = v;          // the value of the channel that gave the alarm
    if (this.actor && (kind === 'action' || kind === 'instr' || kind === 'bridge')) e.w = this.actor;
    s.log.push(e); if (kind === 'msg' && s.com) heardMsg(s, text);
    if (s.log.length > 3000) s.log.splice(0, 500);
    if (this.onLog) this.onLog(text, kind, e);
  }

  // ---------------- operator commands (all logged for debriefing) ----------------
  motor(id, op) {
    const m = this.s.m[id], D = MOTORS[id];
    if (!D) return 'no such motor'; if (!m || !fits(D, this.s)) return 'not fitted on this ship';
    if (m.iso && (op === 'start' || op === 'stby')) { this.log(`ACTION ${D.name}: ${op.toUpperCase()} refused - isolated and locked off`, 'action'); return 'isolated and locked off'; }
    if (id === 'bt' && op === 'start' && !m.on) { const r = thrusterBlock(this.s); if (r) { this.log(`ACTION ${D.name}: START refused - ${r}`, 'action'); return r; } }   // start interlocks
    if (id === 'bwts' && op === 'start' && !m.on) { const r = bwtsBlock(this.s); if (r) { this.log(`ACTION ${D.name}: START refused - ${r}`, 'action'); return r; } }
    if (op === 'start') { m.cmd = 1; m.stby = 0; m.lost = 0; }
    else if (op === 'stop') { m.cmd = 0; m.stby = 0; }
    else if (op === 'stby') { m.stby = m.stby ? 0 : 1; if (m.stby) m.cmd = 0; }
    else if (op === 'reset') { m.trip = 0; }
    this.log(`ACTION ${D.name}: ${op.toUpperCase()}`, 'action');
  }
  valve(id, val, label) {
    if (!Object.hasOwn(this.s.v, id)) return 'no such valve on this ship';
    this.s.v[id] = val;
    this.log(`ACTION Valve ${label || id}: ${val >= 1 ? 'OPEN' : val <= 0 ? 'CLOSED' : Math.round(val * 100) + ' %'}`, 'action');
  }
  /** Generic setter by path, e.g. set('ctl.ltT.sp', 38, 'LT temperature set-point'). */
  set(path, val, label) {
    const p = path.split('.'); let o = this.s;
    if (p.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val !== null && typeof val === 'object' ? JSON.parse(JSON.stringify(val)) : val;   // never share a reference with the caller
    if (label !== null) this.log(`ACTION ${label || path}${val !== null && typeof val === 'object' ? '' : ' = ' + val}`, 'action');
  }
  get(path) { let o = this.s; for (const k of path.split('.')) { if (o == null) return undefined; o = o[k]; } return o; }
  ack() { ackAlarms(this.s); this.log('ACTION Alarms acknowledged', 'action'); }
  telegraph(i) { this.s.mec.ecrTg = i; this.s.mec.fine = 0; this.log(`ACTION ECR telegraph / lever: ${TELEGRAPH[i].name}`, 'action'); }
  bridge(i) { this.s.mec.bridgeOrder = i; this.log(`BRIDGE Telegraph order: ${TELEGRAPH[i].name}`, 'bridge'); }
  gen(i, op) {
    const s = this.s; let r = '';
    if (op === 'start') r = genStart(s, i);
    else if (op === 'stop') r = genStop(s, i) || '';
    else if (op === 'lstart') r = genStart(s, i, true);          // push buttons of the local panel at the engine
    else if (op === 'lstop') r = genStop(s, i, true) || '';
    else if (op === 'estop') genEstop(s, i);
    else if (op === 'close') r = genClose(s, i);
    else if (op === 'open') genOpen(s, i);
    else if (op === 'reset') genReset(s, i);
    else if (op === 'sync') s.el.gen[i].syncReq = 1;
    const name = { lstart: 'local START', lstop: 'local STOP', estop: 'EMERGENCY STOP at the engine' }[op] || op.toUpperCase();
    this.log(`ACTION DG${i + 1}: ${name}${r ? ' -> ' + r : ''}`, 'action');
    return r;
  }
  edg(op) {
    const el = this.s.el, e = el.edg;
    let r = '';
    if (op === 'start') r = e.seized ? 'engine seized' : startEmGen(this.s, 'batt');
    else if (op === 'hstart') r = e.seized ? 'engine seized' : startEmGen(this.s, 'hyd');
    else if (op === 'stop') { e.phase = 'stop'; e.cb = 0; e.em = 0; }
    else if (op === 'reset') { e.fail = e.seized ? 1 : 0; e.trip = e.seized ? e.trip : ''; }
    else if (op === 'pump') e.pumpT = EMG.pumpT;
    else if (op === 'prime') e.primeT = EMG.primeT;
    else if (op === 'louvre') e.louvHand = e.louvHand ? 0 : 1;
    else if (op === 'test') { if (e.test) e.test = 0; else if (!e.auto) r = 'only in AUTO stand-by'; else { e.test = 1; if (!e.cb) el.tie = 0; } }
    else if (op === 'close') { if (e.phase === 'run' && e.ready && !(el.tie && el.bus.live)) { el.tie = 0; e.cb = 1; } else r = e.phase !== 'run' ? 'not running' : !e.ready ? 'no voltage' : 'main switchboard feeds the emergency switchboard'; }
    else if (op === 'open') e.cb = 0;
    else if (op === 'auto') e.auto = e.auto ? 0 : 1;
    else if (op === 'tie') { if (!e.cb) el.tie = el.tie ? 0 : 1; }
    const name = { hstart: 'HYDRAULIC START', pump: 'hand pump of the accumulator', prime: 'fuel priming pump', louvre: `louvres ${e.louvHand ? 'opened by hand' : 'back to automatic'}`, reset: 'RESET', test: `black-out simulation ${e.test ? 'ON' : 'OFF'}` }[op] || op.toUpperCase();
    this.log(`ACTION Emergency generator: ${name}${r ? ' -> ' + r : ''}`, 'action');
    return r;
  }
  /** Engine room ventilation: spd1, spd2 (HIGH/LOW of a fan), auto, htr (steam air heaters). */
  vent(op) {
    const r = ventCmd(this.s, op), v = this.s.erv;
    const name = op === 'htr' ? `steam air heaters ${v.htr ? 'on' : 'off'}` : op === 'auto' ? `fan speed control ${v.auto ? 'AUTO' : 'by hand'}` : `No.${op.slice(3)} engine room fan ${v.spd[+op.slice(3) - 1] === 1 ? 'HIGH' : 'LOW'} speed`;
    this.log(`ACTION Ventilation: ${name}${r ? ' -> ' + r : ''}`, 'action');
    return r;
  }
  /** Fire control station: evac, damp, flap, dhand, bc, iso:<zone>, cabinet, pv1, pv2, manual, reset. */
  fire(op) {
    let r = fireCmd(this.s, op); const x = this.s.fire, k = op.startsWith('iso:') ? +op.slice(4) : -1;
    if (!r && k >= 0) r = zoneSwitch(this.s, k, x.iso[k], this.log); else if (!r && op === 'reset') r = fireDetAction(this.s, 'reset', null, this.log);   // the panel (firedet.js)
    const name = op.startsWith('iso:') ? `detection zone "${ZONES[+op.slice(4)] || '?'}" ${x.iso[+op.slice(4)] ? 'isolated' : 'back in service'}`
      : { evac: 'general alarm, engine room to be left, muster and head count', damp: `fire dampers ${x.damp ? 'shut' : 'opened'}`, flap: `funnel flaps and skylight ${x.flap ? 'shut' : 'opened'}`,
        dhand: 'a man sent to close the stuck fire damper by hand', bc: `boundary cooling ${x.bc ? 'started' : 'stopped'}`, cabinet: `CO2 release cabinet ${x.cab ? 'opened' : 'shut'}`,
        pv1: `CO2 pilot valve to the engine room main valve ${x.pv1 ? 'opened' : 'shut'}`, pv2: `CO2 pilot valve to the bottles ${x.pv2 ? 'opened' : 'shut'}`,
        manual: 'men sent to the CO2 room to release the bottles by hand', reset: 'fire panel and release cabinet reset' }[op] || op;
    this.log(`ACTION Fire control station: ${name}${r ? ' -> ' + r : ''}`, 'action');
    return r;
  }
  /** Sewage treatment plant: sample (test kit), refill (dosing tank), dose+ / dose- (stroke of the dosing pump). */
  sewage(op) {
    const p = this.s.wst.stp;
    if (op === 'sample') {
      const r = takeSample(this.s);
      this.log(`ACTION Sewage plant sample: oxygen ${r.o2} mg/l, solids ${r.tss} mg/l, BOD ${r.bod} mg/l, coliforms ${r.coli}/100 ml, chlorine ${r.cl} mg/l, settled sludge ${r.sv} ml/l`, 'action');
      return '';
    }
    if (op === 'refill') { p.clTank = STP.clCap; this.log('ACTION Sewage plant: dosing tank filled with fresh solution', 'action'); return ''; }
    if (op === 'dose+' || op === 'dose-') {
      p.set = Math.min(1, Math.max(0, +(p.set + (op === 'dose+' ? 0.02 : -0.02)).toFixed(2)));
      this.log(`ACTION Sewage plant: dosing pump stroke ${Math.round(100 * p.set)} %`, 'action');
      return '';
    }
    return 'unknown operation';
  }
  /** Incinerator: start (pre-purge, burner), stop (cool down on the fan), reset after a trip, charge (one bag of solid waste), air (damper AUTO / MANUAL). */
  incin(op) {
    const inc = this.s.wst.inc, m = this.s.m;
    if (op === 'start') {
      if (inc.trip) return 'reset the trip first';
      if (inc.ph !== 'off' && inc.ph !== 'cool') return 'already in operation';
      m.incf.cmd = 1; m.incf.lost = 0; inc.ph = 'purge'; inc.t = 0;
    } else if (op === 'stop') { if (inc.ph === 'purge' || inc.ph === 'fire') { inc.ph = 'cool'; inc.t = 0; } }
    else if (op === 'reset') { if (inc.trip) { inc.trip = ''; inc.ph = 'cool'; inc.t = 0; } }
    else if (op === 'charge') { const r = chargeSolid(this.s); this.log(`ACTION Incinerator: solid waste through the sluice${r ? ' -> ' + r : ''}`, 'action'); return r; }
    else if (op === 'air') { inc.airAuto = inc.airAuto ? 0 : 1; this.log(`ACTION Incinerator: combustion air damper ${inc.airAuto ? 'AUTO' : 'MANUAL'}`, 'action'); return ''; }
    else return 'unknown command';
    this.log(`ACTION Incinerator: ${op.toUpperCase()}`, 'action');
    return '';
  }
  /** Shaft generator panel: on, off, close, open, reset, mode. */
  sgen(op) { const r = sgCmd(this.s, op); this.log(`ACTION Shaft generator: ${op.toUpperCase()}${r ? ' -> ' + r : ''}`, 'action'); return r; }
  /** Turbo generator panel: start, stop, close, open, reset, mode. */
  tgen(op) { const r = tgCmd(this.s, op); this.log(`ACTION Turbo generator: ${op.toUpperCase()}${r ? ' -> ' + r : ''}`, 'action'); return r; }
  /** Bunker station: connect, disconnect, rate (m3/h), grade. */
  bunker(op, val) { const r = bunkerCmd(this.s, op, val); this.log(`ACTION Bunker station: ${op.toUpperCase()}${val !== undefined ? ' ' + val : ''}${r ? ' -> ' + r : ''}`, 'action'); return r; }
  /** Telephone, sound-powered line, talk-back, public address (js/models/comms.js). */
  com(op, a) { return comAction(this.s, op, a && typeof a === 'object' ? a : {}, this.log); }
  round(op, a) { return roundAction(this.s, op, a && typeof a === 'object' ? a : {}, this.log); }
  exam(op, a) { return examAction(this.s, op, a && typeof a === 'object' ? a : {}, this.log); }
  /** An operation of a system with its own page (js/core/actions.js). Gives the reason when it is refused; the label goes into the event log when it was carried out. */
  /** The running exercise from outside: a fault report of the trainee ('report', id), its end ('finish', 1 = left before its end), given up ('stop'). The exercise engine (js/core/scenarios.js) enters itself as this.engine. */
  exercise(op, arg) { const e = this.engine; return !e ? 'no exercise' : op === 'report' ? e.judge(arg) : op === 'finish' ? e.close(arg) : op === 'stop' ? e.drop() : 'unknown operation'; }
  act(name, op, arg, label) {
    const why = Object.hasOwn(ACTIONS, name) ? ACTIONS[name](this.s, op, arg, this.log) : 'unknown operation'; if (why) return String(why);
    if (label) this.log('ACTION ' + label, 'action'); return '';
  }
  burnerReset() { const why = burnerReset(this.s); this.log(why ? `ACTION Boiler burner lock-out reset refused - ${why}` : 'ACTION Boiler burner lock-out reset', 'action'); return why; }
  fault(id, sev) {
    if (sev && !Object.hasOwn(FAULT_BY_ID, id)) return 'no such malfunction';
    if (sev && foreign(id, this.s)) return 'not fitted on this ship';
    if (sev) this.s.f[id] = sev; else delete this.s.f[id];
    const st = this.s.scn; if (sev && st && !st.ended) { if (!st.inj) st.inj = {}; if (st.inj[id] === undefined) st.inj[id] = this.s.t - st.t0; }      // for the diagnosis of a running exercise
    this.log(`INSTR  Fault ${id} ${sev ? 'ON ' + Math.round(sev * 100) + ' %' : 'OFF'}`, 'instr');
  }

  /** Arm a malfunction to become active after `delay` seconds of simulated time. */
  schedule(id, sev, delay) {
    if (!Object.hasOwn(FAULT_BY_ID, id)) return 'no such malfunction';
    if (foreign(id, this.s)) return 'not fitted on this ship';
    const s = this.s; s.sched = (s.sched || []).filter((e) => e.id !== id);
    s.sched.push({ id, sev, t: s.t + delay });
    this.log(`INSTR  Fault ${id} armed, active in ${Math.round(delay / 60)} min (${Math.round(sev * 100)} %)`, 'instr');
  }
  unschedule(id) { const s = this.s; s.sched = (s.sched || []).filter((e) => e.id !== id); this.log(`INSTR  Fault ${id} disarmed`, 'instr'); }

  // ---------------- snapshots ----------------
  snapshot() { return JSON.stringify(this.s); }
  restore(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : JSON.parse(JSON.stringify(json));
    if (s.ver !== VERSION) throw new Error('Snapshot is from a different simulator version');
    // states saved before equipment was added: fill in the new parts in their stopped condition
    for (const id of s.plant === 'ms' ? Object.keys(MOTORS) : motorIds(s)) if (!s.m[id]) s.m[id] = newMotor();
    if (!s.wst) { initWaste(s); if (s.el.bus.live) { s.m.sewb.cmd = 1; if (s.m.sewd) s.m.sewd.cmd = 1; s.wst.sewAuto = 1; sewageInService(s); } }   // plant in service
    if (!s.el.sg) initPTO(s);
    if (!s.bal) initHull(s);
    upgradeBallast(s);
    if (!s.egc) initEmission(s);
    if (!s.igg) { initInertGas(s); if (s.el.bus.live) s.m.dsp.cmd = 1; }                                       // deck seal supplied at all times
    else upgradeInertGas(s);
    upgradeCargoHyd(s);
    upgradeDeck(s);
    upgradeFoam(s);
    upgradeDgAux(s);
    upgradeDgFuel(s);
    upgradeMop(s);
    upgradeEcs(s);
    upgradeHullProt(s); upgradeGasDet(s); upgradeDock(s); upgradeGasFuel(s); upgradeLngBunker(s); upgradeTorsion(s); upgradeCrank(s); upgradeCrankcase(s); upgradeEse(s); upgradeFlooding(s); upgradeSteamLine(s); upgradeShortCircuit(s); upgradeBurner(s); upgradeSeakeeping(s); upgradeBess(s); upgradeVibration(s); upgradeFuelQ(s); upgradeEgcWash(s); upgradeOdme(s); upgradeStrength(s); upgradeCow(s); upgradeTankAtm(s); upgradeFireDet(s); upgradeCylCond(s); upgradeEpl(s); upgradeHvsc(s); upgradeBoilerSurvey(s); upgradePlume(s); upgradeCctv(s);
    if (!s.watch) initWatch(s);
    upgradeComms(s);
    if (s.al.test === undefined) { s.al.test = ''; s.al.testT = 0; s.al.tests = 0; }
    upgradeEL(s.el); upgradeMEC(s.mec);
    if (!s.ins) initInsul(s);
    if (!s.voy) initVoyage(s);
    if (!s.mt) initMaint(s);
    else upgradeMaint(s);                                              // counters for drives added since the state was saved
    if (!s.chem) initChem(s);
    if (!s.ac) { initHvac(s); if (s.el.bus.live) { s.m.acf.cmd = 1; s.m.acf.on = 1; s.ac.sw = 1; s.ac.tRoom = 23.5; s.ac.xRoom = 0.0075; } }   // plant in service
    if (!s.ref || !s.ref.sol) upgradeProvision(s);                     // states saved before 1.21.0: rooms and charge kept
    if (!s.dw) {                                                       // states saved before 1.20.0: hydrophore in service
      initDomestic(s);
      if (s.fw.p > 2) { const d = s.dw; d.sel = 1; d.vw = 0.65; d.uv = 1; d.elh = 1; d.tCal = 64; d.tLoop = 60; s.m.hwcp.cmd = 1; s.m.hwcp.on = 1; }
    }
    if (!s.orb) initOrb(s);
    if (!s.air.c || s.air.w1 === undefined) upgradeCompressors(s);   // states saved before 1.23.0
    if (s.fwg.tB === undefined) upgradeFwg(s);                          // states saved before 1.24.0
    upgradeBoiler(s);                                                   // states saved before 1.25.0
    upgradeSteering(s);                                                 // states saved before 1.26.0
    upgradeHps(s);                                                      // states saved before 1.27.0
    upgradeShaft(s);                                                    // states saved before 1.28.0
    upgradeFiremain(s);                                                 // states saved before 1.30.0
    upgradeCooling(s);
    upgradeFeed(s);                                                     // states saved before 1.32.0
    upgradeLoSys(s);                                                    // states saved before 1.33.0
    if (s.fo.sett.cat === undefined) upgradeFuel(s.fo);
    upgradeFoSys(s);                                                    // states saved before 1.35.0
    upgradeStartAir(s);                                                 // states saved before 1.36.0
    upgradeEconomiser(s);                                               // states saved before 1.37.0
    upgradeOws(s);                                                      // states saved before 1.38.0
    upgradeCtlAir(s);                                                  // states saved before 1.39.0
    upgradeEmGen(s);                                                   // states saved before 1.40.0
    upgradeErFire(s);                                                  // states saved before 1.43.0
    upgradeErVent(s);                                                  // states saved before 1.44.0
    upgradeBilge(s);                                                   // states saved before 1.45.0
    upgradeAirTemp(s);                                                 // states saved before 1.46.0
    upgradeMotorStart(s);                                              // states saved before 1.47.0
    upgradeThruster(s);                                                // states saved before 1.48.0
    upgradeWaterMist(s);                                               // states saved before 1.49.0
    upgradeSewage(s);                                                  // states saved before 1.42.0
    upgradeIncin(s);                                                   // states saved before 1.41.0
    if (s.fo.pur[0].n === undefined || s.fo.sett.rho === undefined) upgradeSeparators(s);
    if (s.lo.frf === undefined) upgradeLube(s.lo, s.v);             // states saved before the cylinder oil feed rate control
    if (s.env.rh === undefined) s.env.rh = 60;                      // states saved before air humidity was modelled
    if (s.v.blrBlow === undefined) { s.v.blrBlow = 0; s.v.hwDrain = 0; }
    upgradeMs(s);
    upgradeRound(s); upgradeExam(s);                                // at the end: the first round of a state reads every gauge of the plant
    this.s = s; fastLayout(s.v); this.acc = 0;
  }
}
