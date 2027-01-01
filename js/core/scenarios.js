// Training exercises: briefing, timed events (bridge orders, faults), automatically checked
// objectives and scoring for the debriefing report.
import { EG } from '../models/economiser.js';
import { FS } from '../models/fosys.js';
import { JW } from '../models/jacket.js';
import { orbAudit } from '../models/orb.js';
import { TELEGRAPH, TG_STOP } from './plant.js';
import { FAULT_BY_ID } from './faults.js';
import { compile } from './custom.js';
import { passagePlan } from '../models/voyage.js';
import { trimOpt, settle } from '../models/ship.js';
import { stepHull } from '../models/hull.js';
import { levelAtCutOut } from '../models/domestic.js';
import { safe as eseSafe } from '../models/ese.js';
import { FLD } from '../models/flooding.js';
import { SL } from '../models/steamline.js';
import { allSelective } from '../models/shortcircuit.js';
import { BM } from '../models/burner.js';
import { seakeepingAction } from '../models/seakeeping.js';
import { BS } from '../models/bess.js';
import { VM, components } from '../models/vibration.js';
import { stemOf } from '../models/fuelq.js';
import { egcwashAction } from '../models/egcwash.js';
import { odmeAction, waterHead } from '../models/odme.js';
import { BAL } from '../models/ballast.js';
import { CAP } from '../models/cargohyd.js';
import { residueShare } from '../models/cow.js';
import { gasFree } from '../models/tankatm.js';
import { anyIsolated } from '../models/firedet.js';
import { pLimKw } from '../models/epl.js';
import { SEP, discFor, discOf } from '../models/separator.js';
import { FO } from '../models/fuel.js';
import { FWG, bpe } from '../models/fwg.js';
import { pSat } from './props.js';
import { tankInUse } from '../models/shaft.js';
import { TCM } from '../models/mainengine.js';
import { FM } from '../models/firemain.js';
import { SECTIONS } from '../models/watermist.js';
import { CH } from '../models/cargohyd.js';
import { DK } from '../models/deckmach.js';
import { dgStandbyBlock } from '../models/dgaux.js';

const run = (s) => s.mec.state === 'run';
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
import { loadingLimit } from '../models/lngbunker.js';
import { BV, dueIn, hydroTarget } from '../models/boilersurvey.js';
import { PL } from '../models/plume.js';
import { CM, TESTS, ringUp } from '../models/comms.js';
import { complete, lastSheet, roundNote, wrongNotes } from '../models/round.js';
import { MS_SCENARIOS } from './scenarios-ms.js';
const msg = (text) => (sim) => sim.log('BRIDGE ' + text, 'msg');
const order = (i) => (sim) => sim.bridge(i);
const fault = (id, sev = 1) => (sim) => sim.fault(id, sev);
/** Oil Record Book: operations of these kinds have taken place and every operation of the exercise is entered correctly. */
const orbOk = (...kinds) => (s) => { const a = orbAudit(s, s.scn.t0); return kinds.every((k) => a.rows.some((r) => r.op.k === k)) && a.clean; };
const answered = (i) => (s) => s.mec.ecrTg === i || s.mec.loc === 'bridge';
/** Just-in-time arrival: the ship is steady and predicted within `min` minutes of the booked time. */
const onTime = (min) => (s) => { const p = passagePlan(s); return !!p && !!s.voy.steady && p.late !== null && Math.abs(p.late) * 60 <= min; };
/** Boiler water (true values or a test result) within the recommended limits for chlorides, P-alkalinity and phosphate. */
const waterOk = (b) => b.cl <= 200 && b.alk >= 100 && b.alk <= 300 && b.po4 >= 20 && b.po4 <= 50;
/** A maintenance job has been completed. */
const jobDone = (id) => (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const trimOk = (s) => Math.abs(s.bal.trim - trimOpt(s.bal.draft)) <= 0.3;
const atRpm = (i) => (s) => (TELEGRAPH[i].rpm === 0 ? Math.abs(s.me.rpm) < 12 && s.mec.state === 'stop' : Math.abs(s.me.rpm - TELEGRAPH[i].rpm) < 4);

export const SCENARIOS = [
  {
    id: 'deadship', title: '1. Dead ship: restore electrical power', level: 'Operational', ic: 'cold', minutes: 30, stcw: 'A-III/1 · IMO 2.07 ex. 1-3',
    brief: 'The vessel is alongside, completely dead: no generators running, starting air receivers nearly empty. Restore electrical power using the emergency generator and emergency air compressor, then establish cooling water and compressed air services.',
    hints: ['Start the emergency generator and close its breaker onto the emergency switchboard.', 'Run the emergency air compressor, line up the emergency receiver to the generator starting air line.', 'Start a diesel generator on MDO, close the ACB on the dead bus.', 'Start SW and LT cooling pumps, set air compressors to AUTO, return the emergency generator to AUTO.'],
    tasks: [
      { text: 'Emergency switchboard energised from the emergency generator', pts: 10, check: (s) => s.el.esb.src === 'edg' || s.el.bus.live },
      { text: 'Emergency air receiver charged above 10 bar', pts: 10, check: (s) => s.air.pEm > 10 || s.el.bus.live },
      { text: 'Diesel generator connected, main switchboard live', pts: 20, check: (s) => s.el.bus.live && nGen(s) >= 1 },
      { text: 'Sea water and LT fresh water cooling in service', pts: 15, check: (s) => s.sw.flow > 300 && s.lt.flow > 300 },
      { text: 'Stand-by cooling pumps selected', pts: 5, check: (s) => (s.m.swp1.stby || s.m.swp2.stby) && (s.m.ltp1.stby || s.m.ltp2.stby) },
      { text: 'Main air compressors in AUTO, receivers above 25 bar', pts: 15, check: (s) => s.air.auto1 && s.air.auto2 && s.air.p1 > 25 },
      { text: 'Emergency generator returned to AUTO stand-by and stopped', pts: 10, check: (s) => s.el.edg.auto && s.el.edg.phase === 'stop' && s.el.bus.live },
      { text: 'Engine room ventilation fans running', pts: 5, check: (s) => s.m.erf1.on && s.m.erf2.on },
      { text: 'Fresh water hydrophore in service', pts: 5, check: (s) => s.fw.p > 3 },
    ],
  },
  {
    id: 'steam', title: '2. Raise steam and prepare fuel oil', level: 'Operational', ic: 'power', minutes: 60, stcw: 'A-III/1 · IMO 2.07 ex. 4-6',
    brief: 'One generator is on the board. Fire the auxiliary boiler on MDO, raise steam to working pressure, put fuel tank heating in service and start HFO purification. Use time acceleration while heating.',
    hints: ['Check drum level, start a feed pump, set the burner to AUTO and switch it ON.', 'Close the drum vent at about 1 bar, open the main stop valve slowly above 4 bar.', 'Open steam to settling/service tank heating, tracing and the purifier heater.', 'Start the HFO purifier, wait for the bowl to reach speed, open the feed.'],
    tasks: [
      { text: 'Boiler feed pump running with stand-by selected', pts: 10, check: (s) => (s.m.bfw1.on && s.m.bfw2.stby) || (s.m.bfw2.on && s.m.bfw1.stby) },
      { text: 'Burner firing in automatic', pts: 10, check: (s) => s.stm.brn.auto && s.stm.brn.state === 'fire' },
      { text: 'Drum vent closed once pressure is raised', pts: 5, check: (s) => s.stm.p > 1 && !s.v.stmVent },
      { text: 'Steam pressure above 6 bar, main stop valve open', pts: 20, check: (s) => s.stm.p > 6 && s.v.stmMain > 0.5 },
      { text: 'Tank heating and trace heating in service', pts: 10, check: (s) => s.v.stmSett && s.v.stmServ && s.v.stmTrace },
      { text: 'HFO purifier separating with feed temperature above 90 °C', pts: 20, check: (s) => s.fo.pur.some((p) => p.ok === 1 && p.tFeed > 90) },
      { text: 'HFO service tank heating: temperature above 76 °C and rising', pts: 15, check: (s) => s.fo.serv.t > 76 && s.v.stmServ },
      { text: 'Boiler water level kept between 30 and 80 % throughout', pts: 10, maintain: true, check: (s) => s.stm.level > 30 && s.stm.level < 80 },
    ],
  },
  {
    id: 'prepare', title: '3. Prepare main engine for departure', level: 'Operational', ic: 'inport', minutes: 45, stcw: 'A-III/1 · IMO 2.07 ex. 7-11',
    brief: 'One hour notice for departure. Steam is up and fuel tanks are at temperature. Prepare the main engine and its auxiliaries, select HFO for the passage (the fuel loop flushes once the engine is running), put two generators on the board and test the steering gear. The bridge will ring DEAD SLOW AHEAD when the pilot is on board.',
    hints: ['LO pump on with stand-by; jacket water pump and preheater; fuel supply and circulating pumps.', 'Select HFO on the change-over valve, steam on the FO heaters, viscosity controller in AUTO at 12-14 cSt.', 'Disengage the turning gear, open the main starting valve and control air.', 'PMS minimum generators = 2. Start both steering gear pumps.'],
    setup: (sim) => { const s = sim.s; s.m.lop2.stby = 0; s.m.jwp2.stby = 0; s.v.stmFoH = 0; s.ctl.visc.auto = 0; s.ctl.visc.out = 0; s.fo.sel = 1; },
    events: [{ at: 35 * 60, run: order(5) }, { at: 35 * 60, run: msg('Pilot on board. Single up fore and aft. DEAD SLOW AHEAD.') }],
    tasks: [
      { text: 'Main LO pump running, pressure normal, stand-by selected', pts: 10, check: (s) => s.lo.pIn > 2 && (s.m.lop1.stby || s.m.lop2.stby) },
      { text: 'Jacket water circulating with stand-by pump selected, engine preheated above 55 °C', pts: 15, check: (s) => s.ht.flow > 15 && s.ht.tOut > 55 && (s.m.jwp1.stby || s.m.jwp2.stby) },
      { text: 'Fuel circulating at the engine, HFO selected, heater steam on and viscosity controller in AUTO', pts: 15, check: (s) => s.fo.eng.p > 6 && s.fo.sel < 0.05 && s.v.stmFoH && s.ctl.visc.auto },
      { text: 'Two generators in parallel', pts: 10, check: (s) => nGen(s) >= 2 },
      { text: 'Both steering gear pumps running', pts: 10, check: (s) => s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Starting air above 25 bar, main starting valve and control air open', pts: 10, check: (s) => s.air.pMe > 25 && s.v.meCtlAir },
      { text: 'Turning gear disengaged, no start interlocks active', pts: 10, check: (s) => !s.mec.tgEngaged && s.mec.blocked.length === 0 },
      { text: 'Exhaust gas economiser circulating pump running', pts: 5, check: (s) => s.m.egc1.on || s.m.egc2.on },
      { text: 'Main engine running DEAD SLOW AHEAD on bridge order', pts: 15, check: (s) => s.mec.bridgeOrder === 5 && run(s) && s.me.rpm > 28 },
    ],
  },
  {
    id: 'manoeuvre', title: '4. Departure manoeuvring', level: 'Operational', ic: 'standby', minutes: 30, stcw: 'A-III/1 · IMO 2.07 ex. 11-12',
    brief: 'Stand-by engines. Answer the bridge telegraph promptly from the engine control room, monitor starting air, scavenge and exhaust parameters during manoeuvres. After full away, set the plant for sea passage.',
    hints: ['Acknowledge each telegraph order by moving the ECR lever to the same position.', 'Watch starting air pressure during repeated starts.', 'At sea: PMS minimum generators 1, one steering pump, check EGE and boiler.', 'The fuel loop still holds diesel oil from the start in port. The pilot wants full away at once: watch the fuel temperature on the way up – with time in hand, sea speed would wait at FULL until the heavy fuel has come through (guided procedure "Manoeuvring and full away").'],
    events: [
      { at: 60, run: order(5) }, { at: 180, run: order(6) }, { at: 330, run: order(4) }, { at: 420, run: order(3) }, { at: 540, run: order(4) },
      { at: 600, run: order(6) }, { at: 720, run: order(7) }, { at: 900, run: order(8) }, { at: 1080, run: order(9) }, { at: 1080, run: msg('Pilot away. Full away on sea passage.') },
    ],
    tasks: [
      { text: 'DEAD SLOW AHEAD answered within 20 s', pts: 8, from: 60, within: 20, check: answered(5) },
      { text: 'Engine started ahead at first attempt', pts: 8, check: (s) => run(s) && s.me.rpm > 25 && s.mec.starts <= 1 },
      { text: 'STOP answered and engine stopped', pts: 8, from: 330, within: 60, check: (s) => s.mec.bridgeOrder === 4 && atRpm(4)(s) },
      { text: 'DEAD SLOW ASTERN: engine running astern within 60 s', pts: 12, from: 420, within: 60, check: (s) => run(s) && s.me.rpm < -25 },
      { text: 'HALF AHEAD reached', pts: 8, from: 720, within: 120, check: atRpm(7) },
      { text: 'FULL AHEAD reached', pts: 8, from: 900, within: 150, check: atRpm(8) },
      { text: 'NAV. FULL ordered speed reached on load-up programme', pts: 12, check: (s) => s.mec.bridgeOrder === 9 && s.me.rpm > 108 },
      { text: 'Starting air never below 15 bar', pts: 8, maintain: true, check: (s) => s.air.pMain > 15 },
      { text: 'Sea mode: one steering pump, PMS minimum one generator', pts: 8, check: (s) => s.mec.bridgeOrder === 9 && s.m.sgp1.on + s.m.sgp2.on === 1 && s.el.pms.minGens === 1 },
      { text: 'No telegraph order left unanswered for more than 30 s', pts: 10, maintain: true, check: (s) => !(s.al.st['ME-TELEG'] && s.al.st['ME-TELEG'].a && s.al.st['ME-TELEG'].c > 30) },
      { text: 'Boiler burner stopped with EGE holding steam pressure', pts: 10, check: (s) => s.me.rpm > 100 && s.stm.brn.state === 'off' && s.stm.p > 6 },
    ],
  },
  {
    id: 'seawatch', title: '5. Sea watch: fresh water generator and fuel change-over', level: 'Operational', ic: 'sea', minutes: 90, stcw: 'A-III/1 · IMO 2.07 ex. 13-15',
    brief: 'Routine sea watch at full ahead. Start the fresh water generator and fill the fresh water tank. The vessel will enter an emission control area: change the main engine over from HFO to MDO without thermal shock (fuel temperature gradient below 2 °C/min). Enter the plant readings in the engine log book before you start and when the change-over is complete. Use time acceleration.',
    hints: ['FWG: ejector pump, close vacuum breaker, feed water, wait for vacuum, then admit jacket water gradually; distillate pump and tank valve.', 'Change-over: move the three-way valve in small steps (5 % every two to three minutes) and watch the temperature gradient at the engine inlet; a correct change-over takes about one hour.', 'Leave the viscosity controller in AUTO: it takes the heating off as the blend gets lighter. Shut the heater steam when the loop is on MDO.', 'Do not take more jacket water heat for the evaporator than the engine can spare.'],
    events: [{ at: 300, run: msg('Bridge: entering the emission control area in 80 minutes - change over to MDO.') }],
    tasks: [
      { text: 'FWG shell vacuum established (below 0.15 bar abs)', pts: 10, check: (s) => s.fwg.pShell < 0.15 },
      { text: 'Distillate production above 15 t/day', pts: 15, check: (s) => s.fwg.prod > 15 },
      { text: 'Distillate salinity below 10 ppm, filling fresh water tank', pts: 10, check: (s) => s.fwg.prod > 10 && s.fwg.sal < 10 && s.v.fwgToTank && s.m.fwdp.on },
      { text: 'Jacket water outlet temperature held above 75 °C with FWG in use', pts: 10, maintain: true, check: (s) => s.fwg.prod < 5 || s.ht.tOut > 75 },
      { text: 'Engine running on MDO (more than 90 % in the fuel loop)', pts: 25, check: (s) => s.fo.eng.x > 0.9 && run(s) },
      { text: 'No fuel temperature gradient (thermal shock) alarm', pts: 15, maintain: true, check: (s) => !(s.al.st['ME-FO-DT'] && s.al.st['ME-FO-DT'].a) },
      { text: 'Steam to FO heaters shut after change-over', pts: 5, check: (s) => s.fo.eng.x > 0.9 && (!s.v.stmFoH || s.ctl.visc.out < 0.05) },
      { text: 'Main engine not slowed down or shut down by the safety system', pts: 10, maintain: true, check: (s) => !s.mec.sld && !s.mec.sd },
      { text: 'Plant readings entered in the engine log book before and after the change-over', pts: 10, check: (s) => (s.readings || []).length >= 2 && s.fo.eng.x > 0.9 && s.readings[s.readings.length - 1].v[27] > 90 && s.readings.some((r) => r.v[27] < 30) },
    ],
  },
  {
    id: 'anomalies', title: '6. Equipment anomalies at sea (fault finding)', level: 'Operational / Management', ic: 'sea', minutes: 45, stcw: 'A-III/1, A-III/2 · IMO 2.07 fault detection',
    brief: 'Sea passage at full ahead. Several machinery anomalies will develop. Read the alarms, identify the faulty equipment, take corrective action and report each diagnosed fault on the Assessment page.',
    hints: ['Compare cylinder exhaust temperatures, Pmax and Pcomp on the Cylinders page.', 'Check differential pressures across strainers and filters.', 'An automatic filter that back-flushes again and again and keeps its differential pressure needs its candles cleaned by hand: by-pass filter in service first, then the work order (page "LO filter, pumps & crankcase").', 'Report your diagnosis: correct reports score, wrong ones are penalised.'],
    events: [
      { at: 120, run: fault('sw_str_low', 0.75) }, { at: 600, run: fault('lo_filter', 0.6) }, { at: 1080, run: fault('inj3', 0.8) },
      { at: 1500, run: fault('tc_filter', 0.9) }, { at: 1920, run: fault('jwc_foul', 0.85) },
    ],
    diag: ['sw_str_low', 'lo_filter', 'inj3', 'tc_filter', 'jwc_foul'],
    tasks: [
      { text: 'Sea suction changed to the high sea chest, SW pressure restored', pts: 12, from: 120, check: (s) => s.v.swHigh && s.sw.p > 1.3 },
      { text: 'LT cooling water temperature kept below 42 °C', pts: 8, maintain: true, check: (s) => s.lt.tSup < 42 },
      { text: 'LO automatic filter: candles cleaned with the by-pass filter in service, automatic filter back in service, differential pressure below 0.5 bar', pts: 12, from: 600, check: (s) => !s.f.lo_filter && !s.lo.af.byp && s.lo.dpFilt < 0.5 },
      { text: 'Main LO pressure never below 1.8 bar', pts: 8, maintain: true, check: (s) => s.lo.pIn > 1.8 || !run(s) },
      { text: 'Engine load reduced below 70 % while cylinder 3 runs with a faulty injector', pts: 10, from: 1080, check: (s) => (s.me.load < 70 && !s.mec.sld && s.mec.ecrTg < 9) || !s.f.inj3 },
      { text: 'Jacket water outlet kept below 92 °C', pts: 10, maintain: true, check: (s) => s.ht.tOut < 92 },
      { text: 'No automatic slow-down or shut-down', pts: 10, maintain: true, check: (s) => !s.mec.sld && !s.mec.sd },
    ],
  },
  {
    id: 'blackout', title: '7. Black-out at sea', level: 'Operational / Management', ic: 'sea', minutes: 25, stcw: 'A-III/1, A-III/2 · IMO 2.07',
    brief: 'Sea passage at full ahead with one generator on load. The stand-by generators are in MANUAL for maintenance checks. Expect a total loss of electrical power: restore the plant and propulsion as fast as safely possible and keep the bridge informed.',
    hints: ['Check the emergency generator has started and steering is available from the emergency switchboard.', 'Start a generator manually and close the ACB onto the dead bus.', 'Essential pumps restart in sequence; reset trips, put the telegraph to STOP to reset the shut-down, then restart the main engine.'],
    setup: (sim) => { sim.s.el.gen[1].mode = 'man'; sim.s.el.gen[2].mode = 'man'; },
    events: [{ at: 150, run: fault('dg_trip1') }, { at: 152, run: msg('Bridge: we have lost power and propulsion! Report status.') }],
    tasks: [
      { text: 'Emergency generator feeding the emergency switchboard', pts: 10, from: 150, check: (s) => s.el.esb.src === 'edg' || (s.el.bus.live && s.t > 200) },
      { text: 'Steering gear available again (a pump unit running)', pts: 10, from: 150, check: (s) => s.m.sgp1.on || s.m.sgp2.on },
      { text: 'Main switchboard restored within 3 minutes', pts: 20, from: 150, within: 180, check: (s) => s.el.bus.live },
      { text: 'Main LO, cooling and fuel pumps running again', pts: 15, from: 150, check: (s) => s.el.bus.live && s.lo.pIn > 2 && s.lt.flow > 300 && s.fo.eng.p > 6 && s.ht.flow > 15 },
      { text: 'Main engine restarted and running ahead within 10 minutes', pts: 25, from: 150, within: 600, check: (s) => run(s) && s.me.rpm > 30 && s.el.bus.live },
      { text: 'Second generator connected for redundancy', pts: 10, from: 150, check: (s) => nGen(s) >= 2 },
      { text: 'Emergency generator stopped and back in AUTO', pts: 10, from: 150, check: (s) => s.el.bus.live && s.el.edg.phase === 'stop' && s.el.edg.auto },
    ],
    diag: ['dg_trip1'],
  },
  {
    id: 'steering', title: '8. Loss of steering gear', level: 'Operational', ic: 'sea', minutes: 20, stcw: 'A-III/1 · SOLAS V/26 drill',
    brief: 'Sea passage. The bridge will report a steering failure. Establish emergency steering from the steering gear room and follow the helm orders given by the bridge.',
    hints: ['Check which pumps are running and the hydraulic oil level.', 'Select LOCAL control at the steering gear and use the PORT / STBD push buttons.', 'Start the second pump unit.'],
    events: [
      { at: 90, run: fault('sg_ctl_fail') }, { at: 92, run: (sim) => { sim.s.sg.src = 'helm'; sim.s.sg.helm = 15; } }, { at: 100, run: msg('Bridge: rudder not following the helm! Take local control. Rudder STARBOARD 15.') },
      { at: 420, run: (sim) => { sim.s.sg.helm = 0; } }, { at: 420, run: msg('Bridge: rudder MIDSHIPS.') },
      { at: 600, run: fault('trip_sgp1') }, { at: 780, run: (sim) => { sim.s.sg.helm = -10; } }, { at: 780, run: msg('Bridge: rudder PORT 10.') },
    ],
    diag: ['sg_ctl_fail', 'trip_sgp1'],
    setup: (sim) => { sim.s.m.sgp2.stby = 0; },                    // stand-by selection off: the trainee must start unit 2
    tasks: [
      { text: 'Local (emergency) steering control established', pts: 20, from: 90, within: 180, check: (s) => s.sg.local },
      { text: 'Rudder brought to STARBOARD 15 (±2°)', pts: 20, from: 100, check: (s) => s.sg.local && Math.abs(s.sg.rudder - 15) < 2 && s.sg.helm === 15 },
      { text: 'Rudder returned MIDSHIPS (±2°)', pts: 15, from: 420, check: (s) => s.sg.local && Math.abs(s.sg.rudder) < 2 && s.sg.helm === 0 },
      { text: 'No.2 steering pump started after No.1 tripped', pts: 20, from: 600, within: 120, check: (s) => s.m.sgp2.on },
      { text: 'Rudder brought to PORT 10 (±2°)', pts: 15, from: 780, check: (s) => s.sg.local && Math.abs(s.sg.rudder + 10) < 2 && s.sg.helm === -10 },
      { text: 'Main engine kept available throughout', pts: 10, maintain: true, check: (s) => !s.mec.sd },
    ],
  },
  {
    id: 'scavfire', title: '9. Loss of propulsion: scavenge fire', level: 'Management', ic: 'sea', minutes: 30, stcw: 'A-III/2 · IMO 2.07',
    brief: 'Sea passage at full ahead. A main engine emergency will develop. Take the correct engine-room actions, keep the bridge informed and return the engine to service when it is safe.',
    hints: ['Scavenge fire: reduce to dead slow, cut out fuel on the affected unit, increase cylinder lubrication, do NOT stop unless necessary and never open the scavenge space until cool.', 'After the fire is out, restore the fuel pump and increase speed gradually.'],
    events: [{ at: 120, run: fault('ring4', 0.7) }, { at: 300, run: fault('scavfire4', 0.9) }],
    tick: (sim, st) => {
      const s = sim.s;   // the model lets the fire burn out once the unit has been cut out at low load for three minutes
      if (st.fire && !s.f.scavfire4) { sim.fault('ring4', 0.15); sim.log('BRIDGE Engine room reports scavenge fire extinguished.', 'msg'); }
      st.fire = !!s.f.scavfire4;
    },
    diag: ['ring4', 'scavfire4'],
    tasks: [
      { text: 'Engine reduced to slow or dead slow by telegraph (below 55 rpm)', pts: 20, from: 300, within: 240, check: (s) => Math.abs(s.me.rpm) < 55 && s.mec.ecrTg >= 5 && s.mec.ecrTg <= 6 },
      { text: 'Fuel cut out on cylinder 4', pts: 25, from: 300, check: (s) => s.me.cyl[3].cut === 1 },
      { text: 'Bridge informed: telegraph order and ECR lever agree at reduced speed', pts: 5, from: 300, check: (s) => !s.mec.tgMismatch && s.mec.bridgeOrder <= 6 },
      { text: 'Scavenge fire extinguished', pts: 20, from: 300, check: (s) => s.t > 400 && !s.f.scavfire4 },
      { text: 'Cylinder 4 back in service and engine above 80 rpm', pts: 20, from: 300, check: (s) => !s.f.scavfire4 && !s.me.cyl[3].cut && s.me.rpm > 80 },
      { text: 'Engine not shut down by the safety system', pts: 10, maintain: true, check: (s) => !s.mec.sd },
    ],
  },
  {
    id: 'flooding', title: '10. Engine room flooding', level: 'Operational / Management', ic: 'sea', minutes: 20, stcw: 'A-III/1 · emergency procedures',
    brief: 'Sea passage. Respond to a bilge emergency: identify the affected space, use the bilge system and, if necessary, the emergency bilge suction. Remember MARPOL: normal bilge water must go through the oily water separator - direct overboard discharge is only permitted to save the ship.',
    hints: ['Bilge well aft starboard: open its suction and start the bilge pump to the holding tank.', 'If the level keeps rising, open the emergency bilge suction on the main sea water pump.', 'Record the emergency discharge.'],
    events: [{ at: 90, run: fault('bilge_flood', 0.8) }],
    tick: (sim, st) => { const s = sim.s; if (s.f.bilge_flood && s.v.blgEmerg && s.blg.wAftS < 1.0 && s.blg.flood < 0.1) { st.x = (st.x || 0) + 0.5; if (st.x > 90) { sim.fault('bilge_flood', 0); sim.log('BRIDGE Leaking sea water pipe isolated and clamped by the crew.', 'msg'); } } },
    diag: ['bilge_flood'],
    tasks: [
      { text: 'Bilge pump started on the aft starboard well', pts: 20, from: 90, within: 240, check: (s) => s.m.blgp.on && s.v.blgAftS },
      { text: 'Emergency bilge suction opened', pts: 25, from: 90, check: (s) => s.v.blgEmerg },
      { text: 'Flooding kept below 15 m³ above the tank top', pts: 20, maintain: true, check: (s) => s.blg.flood < 15 },
      { text: 'Leak isolated, well level back to normal', pts: 20, from: 90, check: (s) => s.t > 200 && !s.f.bilge_flood && s.blg.wAftS < 1.0 },
      { text: 'Emergency bilge suction closed after the emergency', pts: 15, from: 90, check: (s) => s.t > 200 && !s.f.bilge_flood && !s.v.blgEmerg },
    ],
  },
  {
    id: 'erfire', title: '11. Engine room fire', level: 'Management', ic: 'sea', minutes: 25, stcw: 'A-III/2 · emergency procedures',
    brief: 'Sea passage. A fire will be detected in the purifier room. Attempt first-response extinguishing; if the fire is not controlled, prepare and release the fixed CO2 system: stop ventilation, close the quick-closing valves, stop the main engine on bridge agreement, muster and release.',
    hints: ['A small fire can be attacked with the local water-mist system (page "Local water mist", section of the fuel separators) and the fire pump.', 'CO2 is only effective with ventilation stopped and fuel shut off.', 'Expect a black-out after the quick-closing valves are tripped: the emergency generator supplies the emergency fire pump.'],
    events: [{ at: 120, run: fault('fire_er') }, { at: 300, run: msg('Bridge: reduce to STOP when ready, crew mustering.') }, { at: 300, run: order(4) }],
    diag: ['fire_er'],
    tasks: [
      { text: 'Fire pump started, fire main pressurised', pts: 15, from: 120, within: 180, check: (s) => s.fire.fmP > 5 },
      { text: 'Local water mist released on the fuel separators (purifier room)', pts: 10, from: 120, within: 180, check: (s) => !!(s.wm.rel.pur || s.wm.hand.pur) },
      { text: 'Purifiers and fuel transfer stopped', pts: 10, from: 120, check: (s) => !s.m.hpur1.on && !s.m.hpur2.on && !s.m.ftp.on },
      { text: 'Fire extinguished', pts: 35, from: 120, check: (s) => s.fire.out === 1 || (s.t > 200 && s.fire.er === 0 && !s.f.fire_er) },
      { text: 'If CO2 was released: ventilation stopped and quick-closing valves tripped first', pts: 20, maintain: true, check: (s) => !s.fire.co2 || (s.fire.qcv && !s.m.erf1.on && !s.m.erf2.on) },
      { text: 'Fire not allowed to become fully developed', pts: 10, maintain: true, check: (s) => s.fire.er < 0.8 },
    ],
  },
  {
    id: 'arrival', title: '12. Arrival and finished with engines', level: 'Operational', ic: 'sea', minutes: 40, stcw: 'A-III/1 · IMO 2.07',
    brief: 'End of sea passage. Prepare the plant for manoeuvring, answer the telegraph during the approach, and after FINISHED WITH ENGINES secure the main engine.',
    hints: ['Before stand-by: second generator on, second steering pump, stop the fresh water generator.', 'After FWE: close the main starting valve and control air, engage the turning gear, keep LO and jacket water circulating, boiler in AUTO.'],
    events: [
      { at: 60, run: msg('Bridge: one hour notice - end of passage. Stand-by engines in 5 minutes.') }, { at: 360, run: order(8) }, { at: 720, run: order(7) }, { at: 960, run: order(6) },
      { at: 1200, run: order(5) }, { at: 1380, run: order(4) }, { at: 1470, run: order(3) }, { at: 1560, run: order(4) }, { at: 1680, run: msg('Bridge: all fast. FINISHED WITH ENGINES.') },
      { at: 1680, run: (sim) => { sim.s.env.inPort = 1; } },
    ],
    tasks: [
      { text: 'Two generators on the board before manoeuvring', pts: 12, check: (s) => nGen(s) >= 2 && s.t < 100000 && s.mec.bridgeOrder <= 8 },
      { text: 'Both steering pumps running for manoeuvring', pts: 10, check: (s) => s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Fresh water generator stopped before entering port waters', pts: 8, check: (s) => s.fwg.prod < 1 && s.mec.bridgeOrder <= 7 },
      { text: 'All telegraph orders answered (no unanswered order above 30 s)', pts: 15, maintain: true, check: (s) => !(s.al.st['ME-TELEG'] && s.al.st['ME-TELEG'].a && s.al.st['ME-TELEG'].c > 30) },
      { text: 'Astern movement achieved when ordered', pts: 12, from: 1470, within: 70, check: (s) => s.me.rpm < -25 },
      { text: 'After FWE: main starting valve and control air closed', pts: 13, from: 1680, check: (s) => !s.v.meStartV && !s.v.meCtlAir },
      { text: 'After FWE: turning gear engaged', pts: 10, from: 1680, check: (s) => s.mec.tgEngaged === 1 },
      { text: 'Boiler burner in automatic operation in port', pts: 10, from: 1680, check: (s) => s.stm.brn.auto && s.stm.brn.sw && s.stm.p > 5 },
      { text: 'LO and jacket water still circulating for cooling down', pts: 10, from: 1680, check: (s) => s.lo.pIn > 2 && s.ht.flow > 10 && s.mec.tgEngaged === 1 },
    ],
  },
  {
    id: 'marpol', title: '13. Pollution prevention watch: bilge, sludge and sewage', level: 'Operational', ic: 'sea', minutes: 75, stcw: 'A-III/1 · MARPOL Annex I, IV, VI',
    brief: 'Sea passage, en route and outside special areas. The bilge wells and the bilge holding tank are high and the sludge tank needs to be reduced. Pump the wells to the holding tank, discharge at least 1 m³ through the 15 ppm oily water separator, and incinerate at least 15 litres of sludge. Keep the sewage treatment plant in service. Nothing may go overboard except through the approved equipment. Use time acceleration.',
    hints: ['Bilge: open the well suctions, run the bilge pump to the holding tank; then OWS pump and overboard valve. Stop and close when finished.', 'Incinerator: the waste oil tank is ready (warm, water drained). START, wait for the furnace to pass 650 °C, then start the sludge dosing pump. Hold 850–1150 °C. The quantity retained for the Oil Record Book is that of the waste oil tank.', 'Oil Record Book: note the counters and the time before and after each operation. Enter the transfer of the wells (D 15.3), the discharge overboard (D 15.1) and the incineration (C 12.3) when each is finished; a wrong entry is struck through and written again.', 'Stop the incinerator with STOP and leave the fan to cool the furnace – it stops by itself below 180 °C.', 'A sewage plant without air loses its bacteria: restart the aeration blower promptly after any stop.'],
    setup: (sim) => { const s = sim.s; s.blg.wFwd = 0.9; s.blg.wAftP = 1.1; s.blg.wAftS = 1.0; s.blg.hold = 14; s.fo.sludge = 4.5; s.wst.sew = 2.75; },
    events: [{ at: 300, run: (sim) => { sim.s.m.sewb.trip = 1; sim.log('EVENT  Sewage plant aeration blower tripped on overload', 'alarm'); } }],
    tasks: [
      { text: 'All bilge wells pumped down to the holding tank (below 0.3 m³ each)', pts: 15, check: (s) => s.blg.wFwd < 0.3 && s.blg.wAftP < 0.3 && s.blg.wAftS < 0.3 },
      { text: 'At least 1 m³ of bilge water discharged through the 15 ppm separator', pts: 15, check: (s) => s.blg.ovb >= 1 },
      { text: 'Separator stopped and overboard valve closed after the discharge', pts: 10, check: (s) => s.blg.ovb >= 1 && !s.m.owsp.on && !s.v.owsOvb },
      { text: 'Incinerator burning sludge with the furnace above 850 °C', pts: 15, check: (s) => s.wst.inc.rate > 0 && s.wst.inc.tFur > 850 },
      { text: 'At least 15 litres of sludge incinerated', pts: 15, check: (s) => s.wst.inc.burned >= 0.015 },
      { text: 'Incinerator stopped and cooled down correctly (fan stopped by the sequence)', pts: 10, check: (s) => s.wst.inc.burned >= 0.015 && s.wst.inc.ph === 'off' && !s.m.incf.on && !s.wst.inc.trip },
      { text: 'Sewage aeration blower back in service within 10 minutes', pts: 10, from: 300, within: 600, check: (s) => s.m.sewb.on },
      { text: 'No incinerator trip', pts: 5, maintain: true, check: (s) => !s.wst.inc.trip },
      { text: 'Oil Record Book: bilge transfer, overboard discharge and incineration entered with the right times and quantities, no wrong entry left standing', pts: 15, check: orbOk('well', 'ows', 'inc') },
      { text: 'No unlawful discharge (oily water, emergency bilge suction, sub-standard sewage)', pts: 15, maintain: true, check: (s) => !s.blg.illegal && !(s.blg.ovbEmerg > 0) && s.wst.sewBad < 0.01 },
    ],
  },
  {
    id: 'bunker', title: '14. Bunkering heavy fuel oil', level: 'Operational', ic: 'inport', minutes: 150, stcw: 'A-III/1 · A-III/2 fuel operations · MARPOL Annex I',
    brief: 'Alongside. A bunker barge delivers 300 m³ of fuel oil to the two HFO bunker tanks. Agreed with the barge: start at 50 m³/h, maximum 200 m³/h, the ship stops the delivery. The starboard tank is fuller than the port tank – finish with both tanks level and none above 92 %. Use time acceleration once the delivery is steady.',
    hints: ['Bunker station: connect the hose, open the manifold valve and the filling valves before ordering any rate.', 'Start at 50 m³/h, check the manifold pressure, then order 200 m³/h.', 'Close the starboard filling valve when that tank has its share; never close the last open valve against the barge pump.', 'Reduce to 50 m³/h for topping off, order STOP shortly before 300 m³, close up and disconnect when the rate is zero.'],
    setup: (sim) => { const fo = sim.s.fo; fo.bunkP.vol = 200; fo.bunkS.vol = 230; fo.ftpAuto = 0; sim.s.m.ftp.cmd = 0; },
    events: [{ at: 20, run: msg('Bunker barge alongside, hose on the manifold: 300 m³ HFO to deliver. Start 50, maximum 200 m³/h. You stop the delivery.') }],
    tasks: [
      { text: 'Hose connected, manifold valve and both filling valves open', pts: 10, check: (s) => s.bk.conn && s.v.bkMan && s.v.bkP && s.v.bkS },
      { text: 'Delivery started at a low rate (not above 100 m³/h for the first 5 m³)', pts: 10, maintain: true, check: (s) => !(s.bk.recv < 5 && s.bk.rate > 105) },
      { text: 'Manifold pressure kept below 7 bar', pts: 10, maintain: true, check: (s) => s.bk.pLine < 7 },
      { text: '300 m³ received (290 m³ or more)', pts: 25, check: (s) => s.bk.recv >= 290 },
      { text: 'No bunker tank filled above 92 %', pts: 10, maintain: true, check: (s) => Math.max(s.fo.bunkP.vol, s.fo.bunkS.vol) <= 0.92 * 400 + 0.5 },
      { text: 'Tanks level at completion: port and starboard within 15 m³', pts: 15, check: (s) => s.bk.recv >= 290 && s.bk.rate < 1 && Math.abs(s.fo.bunkP.vol - s.fo.bunkS.vol) < 15 },
      { text: 'No oil spilled and nothing sent to the overflow tank', pts: 10, maintain: true, check: (s) => s.bk.spill <= 0 && s.fo.ovf < 2.0 },
      { text: 'Delivery stopped at the agreed quantity, manifold closed, hose disconnected', pts: 10, check: (s) => !s.bk.conn && !s.v.bkMan && s.bk.recv >= 290 && s.bk.recv <= 312 },
      { text: 'Oil Record Book: bunkering entered under code H with place, times, grade and tonnes', pts: 10, check: orbOk('bunk') },
    ],
  },
  {
    id: 'ballast', title: '15. Ballasting through the treatment plant', level: 'Operational', ic: 'inport', minutes: 300, stcw: 'A-III/1 pumping systems · A-III/2 ballast operations · BWM Convention',
    brief: 'Alongside, discharging cargo. The chief officer asks for 2000 m³ of ballast in the No.1 and No.2 wing tanks, ship upright. All ballast must pass the treatment plant. Harbour water is muddy. Use time acceleration while the tanks fill.',
    hints: ['Start the treatment plant first: the UV lamps need about two minutes.', 'Line-up: sea suction and "to tanks" open, by-pass shut; open the four wing tank valves, start one pump, then the second when the generator load allows.', 'Watch the list: throttle by closing the valve of the tank that runs ahead.', 'At 2000 m³ stop the pumps, close all valves, stop the treatment plant.'],
    setup: (sim) => { sim.s.bal.cargo = 0.4; },
    events: [{ at: 15, run: msg('Chief officer: take 2000 m³ of ballast in No.1 and No.2 wing tanks, port and starboard. Keep her upright.') }, { at: 900, run: fault('bwts_filter', 0.5) }],
    tasks: [
      { text: 'Treatment plant in service with UV intensity above the minimum', pts: 10, check: (s) => s.m.bwts.on && s.bal.uvi >= 60 },
      { text: 'Ballasting through the plant with a pump running', pts: 10, check: (s) => s.bal.dir > 0 && s.bal.flow > 300 && !s.v.balByp },
      { text: '2000 m³ of ballast taken', pts: 25, check: (s) => Object.values(s.bal.t).reduce((a, b) => a + b, 0) >= 2525 },
      { text: 'All ballast treated (less than 10 m³ untreated)', pts: 15, maintain: true, check: (s) => s.bal.untreated < 10 },
      { text: 'List kept within 1.5 degrees', pts: 15, maintain: true, check: (s) => Math.abs(s.bal.heel) < 1.5 },
      { text: 'Trim at completion between level and 2 m by the stern', pts: 10, check: (s) => Object.values(s.bal.t).reduce((a, b) => a + b, 0) >= 2525 && s.bal.flow < 5 && s.bal.trim >= 0 && s.bal.trim <= 2 },
      { text: 'Secured: pumps stopped, sea suction and tank valves closed, treatment plant stopped', pts: 15, check: (s) => Object.values(s.bal.t).reduce((a, b) => a + b, 0) >= 2525 && !s.m.bap1.on && !s.m.bap2.on && !s.m.bwts.on && !s.v.balSea && !['fpt', 'w1p', 'w1s', 'w2p', 'w2s', 'apt'].some((k) => s.v['bal_' + k]) },
    ],
  },
  {
    id: 'sgops', title: '16. Shaft generator and turbo generator at sea', level: 'Management', ic: 'sea', minutes: 45, stcw: 'A-III/2 plan and schedule operations · A-III/1 electrical systems',
    brief: 'Sea passage at NAV. FULL on one diesel generator. Make electricity the economical way: put the shaft generator on the board, stop the diesel generators leaving a stand-by set in AUTO, and bring the turbo generator on line on surplus steam. Later the bridge will reduce speed – the diesel generator must be back on the board before the engine slows down.',
    hints: ['Shaft generator: converter ON, SYNC & CLOSE, wait for the load to transfer, then stop the diesel generator.', 'Turbo generator: vacuum pump and LO pump, open the stop valve and warm through, START, close the drains, SYNC & CLOSE.', 'When the bridge gives notice: start and synchronise a diesel generator at once. Do not wait for the automatic start.', 'Answer the telegraph when the order comes.'],
    events: [{ at: 15, run: msg('Bridge: full away. Shaft generator at your disposal.') }, { at: 1500, run: msg('Bridge: traffic ahead, reducing to HALF AHEAD in five minutes.') }, { at: 1800, run: order(7) }],
    tasks: [
      { text: 'Shaft generator connected to the switchboard', pts: 10, check: (s) => s.el.sg.cb },
      { text: 'Switchboard on the shaft generator alone, a diesel generator stand-by in AUTO', pts: 20, check: (s) => s.el.sg.cb && nGen(s) === 0 && s.el.pms.auto && s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop' && !g.trip) },
      { text: 'Turbo generator at speed with condenser vacuum established', pts: 10, check: (s) => s.el.tg.phase === 'run' && s.el.tg.vac < 0.15 },
      { text: 'Turbo generator on line above 30 kW with the casing drains closed', pts: 15, check: (s) => s.el.tg.cb && s.el.tg.p > 30 && !s.v.tgDrain },
      { text: 'Diesel generator back on the board before the engine is slowed down', pts: 20, from: 1500, within: 320, check: (s) => nGen(s) >= 1 },
      { text: 'Telegraph order HALF AHEAD answered', pts: 10, from: 1800, within: 120, check: answered(7) },
      { text: 'No trip of the shaft generator or the turbo generator', pts: 15, maintain: true, check: (s) => !s.el.sg.trip && !s.el.tg.trip },
    ],
  },
  {
    id: 'eca', title: '17. Entering an emission control area', level: 'Management', ic: 'sea', minutes: 60, stcw: 'A-III/2 pollution prevention · MARPOL Annex VI regulations 13 and 14',
    brief: 'Sea passage on high-sulphur fuel with the scrubber in open loop on one wash water pump. In 35 minutes the vessel crosses into an emission control area: equivalent fuel sulphur 0.10 % (SO2/CO2 ratio 4.3) and NOx Tier III (3.4 g/kWh). Have the scrubber at full performance and the SCR reactor warm and dosing before the boundary, and keep the ship compliant afterwards, whatever the sea does. Report the cause of any loss of performance.',
    hints: ['Scrubber: one pump meets the open-sea limit only. Start the second wash water pump and watch the SO2/CO2 ratio fall below 4.3.', 'SCR: ENGAGE early - the reactor needs more than 20 minutes at this load to reach 310 °C. Start the urea dosing unit and select DOSING AUTO; dosing starts by itself when the catalyst is warm.', 'While the reactor warms up the turbocharger gets less energy: scavenge pressure dips and exhaust temperatures rise a little. This is normal.', 'Open loop depends on the alkalinity of the sea water. In brackish water change to CLOSED LOOP: recirculation valve open, sea suction and overboard closed, alkali dosing pump running.'],
    events: [{ at: 20, run: msg('Bridge: emission control area boundary in 35 minutes. Confirm when scrubber and SCR are ready.') }, { at: 2100, run: (sim) => { sim.set('env.eca', 2, 'Sea area (emission control)'); sim.log('BRIDGE Vessel has entered the emission control area', 'msg'); } }, { at: 2520, run: (sim) => { sim.fault('scr_alk', 0.9); sim.log('BRIDGE Pilot station ahead: we are entering the river estuary', 'msg'); } }],
    diag: ['scr_alk'],
    tasks: [
      { text: 'Scrubber at emission-control-area performance before the boundary (SO2/CO2 ratio 4.3 or below)', pts: 15, within: 2100, check: (s) => s.egc.wash > 350 && s.egc.ratio <= 4.3 },
      { text: 'SCR reactor engaged and warmed through to 310 °C before the boundary', pts: 15, within: 2100, check: (s) => s.egc.scrOn && s.egc.tCat >= 310 },
      { text: 'Urea dosing in automatic, NOx at or below 3.4 g/kWh before the boundary', pts: 15, within: 2100, check: (s) => s.egc.doseAuto && s.egc.nox <= 3.4 },
      { text: 'Compliant with both limits when crossing the boundary', pts: 15, from: 2100, within: 60, check: (s) => s.egc.ratio <= 4.3 && s.egc.nox <= 3.4 },
      { text: 'Scrubber changed to closed loop with alkali dosing, ratio back to 4.3 or below', pts: 20, from: 2520, within: 900, check: (s) => s.egc.mode === 'closed' && s.m.naohp.on && s.egc.wash > 350 && s.egc.procPh > 6.5 && s.egc.ratio <= 4.3 },
      { text: 'No overboard discharge of wash water after the change to closed loop', pts: 10, from: 2520, within: 900, check: (s) => s.egc.mode === 'closed' && !s.v.scrOvb && !s.v.scrSea },
      { text: 'No ammonia slip alarm and no scrubber trip', pts: 10, maintain: true, check: (s) => !(s.al.st['SCR-NH3'] && s.al.st['SCR-NH3'].a) && !s.egc.trip },
    ],
  },
  {
    id: 'cargo', title: '18. Cargo discharge: power and inert gas', level: 'Operational / Management', ic: 'inport', minutes: 55, stcw: 'A-III/1 pumping systems, electrical power · A-III/2 · SOLAS II-2 inert gas (FSS Code ch. 15)',
    brief: 'Alongside, fully loaded, cargo tanks inerted. The cargo control room will start discharging at 2400 m³/h in 15 minutes. Provide electrical power for both cargo hydraulic power packs, start the inert gas generator, bring the oxygen content below 5 % and put the gas on the deck main before the discharge starts. Keep the tank pressure positive throughout: at low-low pressure the cargo pumps are stopped and the terminal loses time. Report any fault you find.',
    hints: ['Power first: one generator cannot carry two power packs (about 310 kW each at full rate). Have a second generator connected before you start them.', 'Inert gas generator: start the scrubber sea water pump, both combustion air blowers and the fuel oil pump, then press START. The pre-purge takes 40 s and the gas is vented until its oxygen content is below 5 %.', 'Open the deck isolating valve and raise the capacity above the discharge rate. One blower gives 1900 m³/h only.', 'If the oxygen content rises, the gas is vented automatically and the tank pressure falls within minutes: trim the air / fuel ratio towards less air and aim for 2 to 4 %.', 'The deck water seal must be supplied at all times.'],
    events: [
      { at: 20, run: msg('Cargo control room: discharge will start in 15 minutes at 2400 m³/h. Request both hydraulic power packs and inert gas on the deck main.') },
      { at: 780, run: msg('Cargo control room: starting the cargo pumps in two minutes.') },
      { at: 900, run: (sim) => { sim.set('env.cargoRate', 2400, 'Cargo discharge rate requested'); sim.log('BRIDGE Cargo control room: cargo pumps started, rate 2400 m³/h.', 'msg'); } },
      { at: 2400, run: fault('igg_ratio', 0.85) },
    ],
    diag: ['igg_ratio'],
    tasks: [
      { text: 'Two diesel generators connected before the discharge starts', pts: 10, within: 900, check: (s) => nGen(s) >= 2 },
      { text: 'Both cargo hydraulic power packs running before the discharge starts', pts: 10, within: 900, check: (s) => s.m.chp1.on && s.m.chp2.on },
      { text: 'Inert gas on the deck main with not more than 5 % oxygen before the discharge starts', pts: 20, within: 900, check: (s) => s.igg.toDeck && s.igg.o2 <= 5 },
      { text: 'Generator capacity above the discharge rate (2500 m³/h or more)', pts: 10, within: 1020, check: (s) => s.igg.q >= 2500 },
      { text: 'Discharge rate of 2400 m³/h reached within three minutes', pts: 10, from: 900, within: 180, check: (s) => s.cargo.rate >= 2350 },
      { text: 'Oxygen content back within 1 to 5 % and gas on the deck main within four minutes', pts: 15, from: 2430, within: 240, check: (s) => s.igg.toDeck && s.igg.o2 <= 5 && s.igg.o2 >= 1 },
      { text: 'Cargo tank pressure never below the low-pressure alarm (1 kPa)', pts: 10, maintain: true, check: (s) => s.igg.pDeck >= 1 },
      { text: 'Discharge not interrupted by low-low tank pressure', pts: 5, maintain: true, check: (s) => !s.cargo.trips },
      { text: 'Deck water seal level kept above the alarm', pts: 5, maintain: true, check: (s) => s.igg.seal >= 0.35 },
      { text: 'No preferential trip of consumers (enough generator capacity)', pts: 5, maintain: true, check: (s) => s.el.ne1 && s.el.ne2 },
    ],
  },
  {
    id: 'eltest', title: '19. Earth fault tracing and protection tests', level: 'Operational / Electro-technical', ic: 'sea', minutes: 45, stcw: 'A-III/6 electrical, electronic and control systems · A-III/1 · A-III/2',
    brief: 'At sea, full ahead. The monthly electrical tests are due. (1) A low insulation alarm of the 450 V system will come: find the faulty circuit without losing an essential service, change over to the stand-by unit, isolate and lock off the faulty motor, confirm the fault with the insulation tester and report it. (2) Test the reverse power and overcurrent relays of the stand-by generators DG2 and DG3 by secondary injection with the breaker in the TEST position and return both to SERVICE. Report a defective relay and arrange the stand-by sequence so that the sound set starts first. (3) Measure the insulation of the DG3 stator winding. (4) Test the 24 V DC supply on its battery for at least two minutes. Later a second earth fault, on the 220 V system, has to be traced.',
    hints: ['Insulation & protection page: the monitor shows the insulation of everything connected to the bars. A motor is seen only while it runs. Change over the duplicated services one at a time - start the stand-by unit first, then stop the running one - and watch the reading.', 'When the reading recovers the circuit is found: leave it off, ISOLATE & LOCK OFF, select it on the insulation tester and TEST for one minute. Never test a circuit that is live or can start.', 'Relay test: select the generator, rack its breaker to TEST, choose the function and the value to inject, START, and compare with the expected time. A relay that does not trip is defective.', 'Generator insulation: set stopped, ISOLATE & LOCK OFF and AVR DISCONNECT before the test - 500 V DC destroys the AVR and the rotating diodes. Reconnect and release the set afterwards.', '24 V DC: battery charger OFF for two minutes, the voltage must hold and the charger failure alarm must come; charger ON again.', '220 V earth fault: open the distribution panels one at a time, least important first, and close the sound ones again. Do not switch off the bridge and navigation lights.'],
    setup: (sim) => { sim.s.f.rp_fail2 = 1; },                   // hidden defect, found only by testing
    events: [
      { at: 15, run: msg('Chief engineer: monthly electrical tests today - protection relays of the stand-by generators, DG3 insulation, 24 V battery supply. Tell me what you find.') },
      { at: 90, run: fault('ef_ltp1', 0.75) },
      { at: 1500, run: fault('ef_lp3', 0.8) },
    ],
    diag: ['ef_ltp1', 'rp_fail2', 'ef_lp3'],
    tasks: [
      { text: 'Faulty 450 V circuit found and taken off within 10 minutes: insulation above 1 MΩ', pts: 10, from: 90, within: 600, check: (s) => s.ins.r450 >= 1 },
      { text: 'No.2 LT cooling pump in service, No.1 stopped, isolated and locked off', pts: 10, check: (s) => s.m.ltp2.on && !s.m.ltp1.on && !!s.m.ltp1.iso },
      { text: 'Earth fault confirmed with the insulation tester on the isolated motor', pts: 5, check: (s) => !!s.ins.tested.ltp1 },
      { text: 'Reverse power relays of DG2 and DG3 tested by secondary injection', pts: 10, check: (s) => !!(s.el.rt.done['2rp'] && s.el.rt.done['3rp']) },
      { text: 'Overcurrent relays of DG2 and DG3 tested, both tripped', pts: 10, check: (s) => ['2oc', '3oc'].every((k) => s.el.rt.done[k] && s.el.rt.done[k].trip) },
      { text: 'After the relay tests: both breakers in SERVICE and DG3 ahead of DG2 in the stand-by sequence', pts: 5, check: (s) => { const d = s.el.rt.done, g = s.el.gen; return !!(d['2rp'] && d['3rp'] && d['2oc'] && d['3oc']) && !g[1].test && !g[2].test && g[2].mode === 'auto' && (g[1].mode !== 'auto' || g[2].prio < g[1].prio); } },
      { text: 'Insulation of the DG3 stator winding measured', pts: 10, check: (s) => !!s.ins.tested.dg3 },
      { text: 'DG3 released after the insulation test: AVR connected, not isolated, automatic stand-by', pts: 5, check: (s) => { const g = s.el.gen[2]; return !!s.ins.tested.dg3 && !g.iso && !g.avrOut && !g.avrDmg && !g.test && g.mode === 'auto'; } },
      { text: '24 V DC supply tested on the battery for two minutes or more, charger on again', pts: 10, check: (s) => !!s.el.btest && s.el.iChg > 0 },
      { text: '220 V earth fault located within 8 minutes: only the faulty distribution panel left off', pts: 10, from: 1500, within: 480, check: (s) => s.ins.r220 >= 1 && ['lp1', 'lp2', 'lp4', 'lp5'].every((k) => s.el.fb[k] !== 0) },
      { text: 'No insulation test attempted on a live or unisolated circuit, no AVR damaged', pts: 5, maintain: true, check: (s) => !s.ins.unsafe },
      { text: 'LT cooling water pressure kept during the change-over (no low pressure alarm)', pts: 5, maintain: true, check: (s) => !(s.al.st['LT-PL'] && s.al.st['LT-PL'].a) },
      { text: 'Bridge and navigation light supplies never switched off', pts: 5, maintain: true, check: (s) => s.el.fb.lp5 !== 0 && s.el.fb.nav !== 0 && s.el.fb.light !== 0 },
    ],
  },
  {
    id: 'localctl', title: '20. Remote control failure: manoeuvring from the local control stand', level: 'Operational', ic: 'standby', minutes: 30, stcw: 'A-III/1 operate main machinery and associated control systems · A-III/2 · emergency procedures',
    brief: 'Stand-by for departure, the engine is manoeuvred from the control room. During the manoeuvre the remote control system fails: the levers on the bridge and in the control room are dead and the engine keeps the speed it had. Take the engine over at the local control stand, answer the telegraph and follow the orders of the bridge by hand - reducing, stopping, starting astern and ahead on starting air - and give the control back to the control room when the remote control has been repaired.',
    hints: ['With the remote control dead nothing changes the speed of the engine until somebody takes it over at the engine: answer the telegraph, then go to the local stand (main engine page).',
      'Before selecting LOCAL put the local fuel lever at the present fuel index and the reversing lever in the running direction: the change-over is then bumpless. With the fuel lever at zero the engine stops.',
      'There is no governor at the local stand. The fuel lever sets the fuel index and the speed follows the load: about 11 % for dead slow, 22 % for slow, 33 % for half ahead, more as the ship gathers way.',
      'To start: reversing lever to the direction ordered, START AIR, at about 15 rpm 25-30 % fuel, then adjust. To reverse: fuel to zero and let the shaft come to rest first.',
      'Pass the barred speed range 52-60 rpm in one step of the fuel lever.',
      'While the remote control is failed its alarm stands and the engine cannot be given back. After the repair: put the lever of the control room at the order of the bridge, then select ECR - the governor takes the engine over at the speed it has.'],
    events: [
      { at: 30, run: order(5) }, { at: 150, run: order(6) },
      { at: 270, run: fault('me_rc_fail') },
      { at: 300, run: order(5) }, { at: 303, run: msg('Bridge: the engine does not follow the telegraph. DEAD SLOW AHEAD as soon as you have her.') },
      { at: 510, run: order(4) }, { at: 630, run: order(3) }, { at: 810, run: order(4) }, { at: 900, run: order(6) }, { at: 1110, run: order(7) },
      { at: 1350, run: (sim) => { sim.fault('me_rc_fail', 0); sim.log('BRIDGE Electrician: remote control system repaired and tested. Change back to control room control when ready.', 'msg'); } },
      { at: 1530, run: order(8) },
    ],
    diag: ['me_rc_fail'],
    tick: (sim, st) => {
      const s = sim.s, tg = TELEGRAPH[s.mec.bridgeOrder].rpm, loc = s.mec.loc === 'local';
      // x: seconds the engine has been held by hand at the speed ordered
      st.x = loc && (tg === 0 ? Math.abs(s.me.rpm) < 3 && s.me.idx < 1 : Math.abs(s.me.rpm - tg) <= 5) ? (st.x || 0) + 0.5 : 0;
      // kept: the engine was still running half a minute after the first change-over to the local stand
      st.lt = loc ? (st.lt || 0) + 0.5 : 0;
      if (loc && st.kept === undefined) { if (Math.abs(s.me.rpm) < 20) st.kept = 0; else if (st.lt >= 30) st.kept = 1; }
    },
    tasks: [
      { text: 'SLOW AHEAD reached from the control room before the failure', pts: 5, from: 150, within: 115, check: atRpm(6) },
      { text: 'Engine taken over at the local control stand within 3 minutes of the failure', pts: 12, from: 270, within: 180, check: (s) => s.mec.loc === 'local' },
      { text: 'Bumpless change-over: engine still running half a minute later', pts: 8, from: 270, check: (s) => s.scn.kept === 1 },
      { text: 'DEAD SLOW AHEAD held by hand for 30 s (35 ±5 rpm)', pts: 10, from: 300, within: 210, check: (s) => s.mec.bridgeOrder === 5 && s.scn.x >= 30 },
      { text: 'STOP: fuel off and shaft at rest within 90 s', pts: 8, from: 510, within: 90, check: (s) => s.mec.bridgeOrder === 4 && s.scn.x >= 5 },
      { text: 'DEAD SLOW ASTERN: started on air at the local stand and held for 30 s (35 ±5 rpm)', pts: 15, from: 630, within: 150, check: (s) => s.mec.bridgeOrder === 3 && s.scn.x >= 30 },
      { text: 'STOP: shaft at rest again within 90 s', pts: 5, from: 810, within: 90, check: (s) => s.mec.bridgeOrder === 4 && s.scn.x >= 5 },
      { text: 'SLOW AHEAD: started ahead and held for 30 s (50 ±5 rpm)', pts: 10, from: 900, within: 180, check: (s) => s.mec.bridgeOrder === 6 && s.scn.x >= 30 },
      { text: 'HALF AHEAD held for 30 s (65 ±5 rpm)', pts: 5, from: 1110, within: 210, check: (s) => s.mec.bridgeOrder === 7 && s.scn.x >= 30 },
      { text: 'Control given back to the control room after the repair, engine on the governor', pts: 7, from: 1350, within: 170, check: (s) => s.mec.loc === 'ecr' && !s.mec.rcFail && run(s) && !s.mec.tgMismatch && atRpm(s.mec.bridgeOrder)(s) },
      { text: 'FULL AHEAD reached from the control room', pts: 3, from: 1530, within: 200, check: (s) => s.mec.loc === 'ecr' && atRpm(8)(s) },
      { text: 'Every telegraph order answered within 30 s', pts: 4, maintain: true, check: (s) => !(s.al.st['ME-TELEG'] && s.al.st['ME-TELEG'].a && s.al.st['ME-TELEG'].c > 30) },
      { text: 'Engine never started or run the wrong way', pts: 3, maintain: true, check: (s) => !(s.al.st['ME-WRONGWAY'] && s.al.st['ME-WRONGWAY'].a) },
      { text: 'Barred speed range passed quickly (no critical speed alarm)', pts: 2, maintain: true, check: (s) => !(s.al.st['ME-BARRED'] && s.al.st['ME-BARRED'].a) },
      { text: 'No shut-down, no start failure, starting air above 15 bar', pts: 3, maintain: true, check: (s) => !s.mec.sd && !s.mec.startFail && s.air.pMain > 15 },
    ],
  },
  {
    id: 'economy', title: '21. Economical passage: just-in-time speed, trim and hull performance', level: 'Management', ic: 'sea', minutes: 90,
    stcw: 'A-III/2 plan and schedule operations · operation, surveillance and performance assessment · MARPOL Annex VI (SEEMP, CII)',
    brief: 'Loaded sea passage at NAV. FULL. The berth is delayed: the pilot is booked in 10 h 30 min and the pilot station is 136 miles ahead, so full speed would only buy an hour at anchor. The master leaves the engine setting to you: arrive on time with the least fuel. Put the consumption on record before and after, make the electricity on the shaft generator, bring the ship to her best trim and judge on the page Voyage & energy efficiency whether hull and propeller are in order. Use time acceleration between the steps: the ship needs a quarter of an hour to settle at a new speed.',
    hints: [
      'Take a noon report after a few minutes: it records the consumption at full speed.',
      'Voyage & energy efficiency shows the required speed and about the revolutions for it. Reduce with the fine setting of the control console and let the load programme bring the engine down.',
      'Shaft generator: converter ON, SYNC & CLOSE, then stop the diesel generator and leave it stand-by in AUTO.',
      'Trim: the fore peak is too full. Start the treatment plant, wait for the UV lamps, line up tank suction to overboard through the plant and pump out until the trim is in the green band. Then secure the system.',
      'More power for the speed and more slip, in calm water and at the best trim: what is left is the hull. Report it on the Assessment page.',
      'When wind and sea get up the ship slows down at the same revolutions: correct the speed for the booked time again.',
    ],
    setup: (sim) => { const s = sim.s; s.f.hull_foul = 0.35; s.bal.t.fpt = 620; stepHull(s, 0); settle(s); s.voy.toGo = 136; s.voy.eta = s.t + 10.5 * 3600; },   // draught and trim of the new ballast, ship at her speed for this hull
    events: [
      { at: 20, run: msg('Bridge: berth delayed. Pilot station 136 miles, pilot booked in 10 h 30 min. Chief, set the revolutions for a just-in-time arrival and keep me posted on the consumption.') },
      { at: 3600, run: (sim) => { sim.set('env.weather', 0.35, 'Weather / sea state'); sim.log('BRIDGE Wind and sea are getting up from ahead, we are losing speed. Keep the booked time.', 'msg'); } },
    ],
    diag: ['hull_foul'],
    tasks: [
      { text: 'Consumption at full speed on record: voyage report taken before the speed is reduced', pts: 10, check: (s) => s.voy.rep.some((r) => r.k === 'noon' && r.rpm > 108 && r.dist >= 0.5) },
      { text: 'Just-in-time speed set and steady: arrival predicted within 10 minutes of the booked time', pts: 20, from: 20, within: 3000, check: onTime(10) },
      { text: 'Switchboard on the shaft generator alone, a diesel generator stand-by in AUTO', pts: 10, check: (s) => s.el.sg.cb && nGen(s) === 0 && s.el.pms.auto && s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop' && !g.trip) },
      { text: 'Ship brought within 0.3 m of her best trim', pts: 15, check: trimOk },
      { text: 'Ballast system secured: pumps and treatment plant stopped, suction, overboard and tank valves closed', pts: 5, check: (s) => trimOk(s) && !s.m.bap1.on && !s.m.bap2.on && !s.m.bwts.on && !s.v.balSuc && !s.v.balOvb && !s.v.balSea && !['fpt', 'w1p', 'w1s', 'w2p', 'w2s', 'apt'].some((k) => s.v['bal_' + k]) },
      { text: 'Speed corrected after the weather change: arrival again within 10 minutes of the booked time', pts: 10, from: 3900, within: 1500, check: onTime(10) },
      { text: 'Voyage report for at least 20 minutes at the economical speed with the ship at her best trim', pts: 10, check: (s) => s.voy.rep.some((r) => r.k === 'noon' && r.rpm < 108 && r.h >= 0.33 && Math.abs(r.trim - trimOpt(r.draft)) <= 0.31) },
      { text: 'No untreated ballast water discharged', pts: 10, maintain: true, check: (s) => s.bal.ovbBad < 5 },
      { text: 'Engine load changed on the load programme: limiters never cancelled, no slow-down or shut-down', pts: 10, maintain: true, check: (s) => !s.mec.cancelLim && !s.mec.sld && !s.mec.sd },
    ],
  },
  {
    id: 'repair', title: '22. Stop at sea for repairs: fuel valve change under a permit to work', level: 'Operational / Management', ic: 'sea', minutes: 80,
    stcw: 'A-III/1 · safe isolation of machinery before work, maintenance and repair · A-III/2 · plan and schedule operations',
    brief: 'Sea passage at full ahead with sea room for two hours. One cylinder of the main engine develops a combustion defect. Find the unit and the cause from the cylinder readings and report the defect on the Assessment page: the bridge will then slow down and stop the ship for the repair. Secure the main engine, obtain the permit to work on the Maintenance page and have the defect rectified. Use the stop for planned maintenance that is overdue. Return everything to service: the bridge resumes the passage as soon as nothing blocks the start of the engine.',
    hints: [
      'Compare exhaust temperature, maximum pressure and compression pressure of the units on the Cylinders page: a dripping fuel valve gives a hot exhaust with a low maximum pressure and a normal compression pressure.',
      'After STOP the propeller keeps the shaft turning for several minutes. The turning gear can only be engaged when the shaft is at rest; then shut the main starting air valve.',
      'A permit needs every condition fulfilled until the work is finished. Stop the fuel circulating pumps only for the work and start them again at once afterwards: heavy fuel cools in the pipes.',
      'Two working parties are available: the overdue work on the LO purifier or on No.2 air compressor fits into the stop. Stop the machine, lock it off and shut its feed valve first; put it back in service afterwards.',
      'Before the engine is given back: turning gear out, starting air open, fuel circulating with a stand-by pump selected.',
    ],
    events: [{ at: 20, run: msg('Bridge: we have sea room for the next two hours. If you need to stop the engine for repairs, report the defect and we will stop the ship.') }, { at: 90, run: fault('inj4', 0.75) }, { at: 300, run: msg('Bridge: the funnel smoke is darker than usual. Is everything in order with the main engine?') }],
    tick: (sim, st) => {
      const s = sim.s, t = s.t - st.t0;
      if (!st.ph && st.reports.some((r) => r.id === 'inj4' && r.ok)) { st.ph = 1; st.tp = t; sim.bridge(6); sim.log('BRIDGE Defect report received. Slow ahead now, stop engine in two minutes. We resume the passage when the engine is ready.', 'msg'); }
      else if (st.ph === 1 && t > st.tp + 120) { st.ph = 2; sim.bridge(TG_STOP); }
      else if (st.ph === 2 && jobDone('inj4')(s) && !s.mec.blocked.length && (s.m.fcp1.on || s.m.fcp2.on)) { st.ph = 3; st.tp = t; sim.bridge(8); sim.log('BRIDGE Engine ready, thank you. Full ahead, navigation full in five minutes.', 'msg'); }
      else if (st.ph === 3 && t > st.tp + 300) { st.ph = 4; sim.bridge(9); }
    },
    diag: ['inj4'],
    tasks: [
      { text: 'Speed reduced and engine stopped on the telegraph orders of the bridge', pts: 10, from: 90, check: (s) => s.mec.bridgeOrder === TG_STOP && s.mec.ecrTg === TG_STOP && s.mec.state === 'stop' },
      { text: 'Main engine secured for the work: shaft at rest, turning gear engaged, main starting air valve shut', pts: 15, from: 90, check: (s) => s.mec.bridgeOrder === TG_STOP && Math.abs(s.me.rpm) < 0.5 && !!s.mec.tgEngaged && !(s.v.meStartV > 0) },
      { text: 'Fuel valves of cylinder 4 changed under a permit to work', pts: 25, from: 90, check: jobDone('inj4') },
      { text: 'Overdue planned maintenance done during the stop: LO purifier bowl or No.2 air compressor valves', pts: 10, from: 90, check: (s) => jobDone('bowl_lopur')(s) || jobDone('valv_mac2')(s) },
      { text: 'Machine of the planned job back in service: lock removed, purifier running on its feed or compressor in AUTO', pts: 5, from: 90, check: (s) => (jobDone('bowl_lopur')(s) && !s.m.lopur.iso && !!s.m.lopur.on && s.v.loPurFeed > 0) || (jobDone('valv_mac2')(s) && !s.m.mac2.iso && !!s.air.auto2) },
      { text: 'Fuel circulation restored after the work: stand-by pump selected, viscosity at the engine below 17 cSt', pts: 10, from: 90, check: (s) => jobDone('inj4')(s) && (s.m.fcp1.on || s.m.fcp2.on) && (s.m.fcp1.stby || s.m.fcp2.stby) && s.fo.eng.visc < 17 },
      { text: 'Engine back at sea speed (above 100 rpm) within 30 minutes of the end of the work', pts: 15, from: 90, check: (s) => { const r = s.mt.hist.find((x) => x.id === 'inj4' && x.res === 'done'); return !!r && s.me.rpm > 100 && s.t - r.t < 1800; } },
      { text: 'Exhaust temperature of cylinder 4 within 15 K of the mean of the units at sea speed', pts: 5, from: 90, check: (s) => jobDone('inj4')(s) && s.me.rpm > 100 && Math.abs(s.me.cyl[3].texh - s.me.cyl.reduce((a, c) => a + c.texh, 0) / 6) < 15 },
      { text: 'No permit broken while people were working', pts: 10, maintain: true, check: (s) => s.mt.unsafe === 0 },
      { text: 'Electrical power kept throughout, engine not shut down by the safety system', pts: 5, maintain: true, check: (s) => s.el.bus.live && !s.mec.sd },
    ],
  },
  {
    id: 'boilerwater', title: '23. Boiler water: sea water in the condensate', level: 'Operational / Management', ic: 'sea', minutes: 110,
    stcw: 'A-III/1 · operate boilers and associated auxiliaries, water treatment · A-III/4 · boiler watch',
    brief: 'Sea passage. The boiler water was near its limits at the last test: chlorides high, alkalinity and phosphate low. During the watch the feed water becomes contaminated. Find the source with the laboratory tests and report it, stop the contamination, get rid of the contaminated condensate and bring the boiler water back into the recommended range by blowing down and dosing. Prove the result with a test. Use the time acceleration: water treatment is slow.',
    hints: [
      'Test the condensate and the boiler water on the page Water treatment & laboratory: a test takes three minutes, one sample at a time.',
      'Chlorides in the condensate can only come from sea water: the dump condenser is the only place where the two meet.',
      'The permit for the condenser needs the steam dump shut: find consumers for the surplus steam of the economiser (tank heating) or reduce its output.',
      'For the work the sea water side of the condenser is shut, so no more salt comes in. Salt leaves the boiler only with the blow-down and the feed that replaces it must be clean: drain and refill the hotwell during the repair. Watch the hotwell level, the feed pumps need water.',
      'Blowing down also takes alkalinity and phosphate out, and the hardness of the sea water has used some of the reserve: dose after the blow-down, wait for it to mix, then test.',
    ],
    setup: (sim) => { Object.assign(sim.s.chem.blr, { cl: 165, alk: 125, po4: 23 }); },
    events: [{ at: 60, run: fault('cond_leak', 0.8) }],
    diag: ['cond_leak'],
    tasks: [
      { text: 'Condensate tested after the salinity alarm: chlorides found', pts: 10, from: 60, check: (s) => s.chem.res.some((r) => r.id === 'hw' && r.v.cl > 15) },
      { text: 'Boiler water tested during the contamination', pts: 5, from: 60, check: (s) => s.chem.res.some((r) => r.id === 'blr' && r.t > s.scn.t0 + 60) },
      { text: 'Steam dump shut and the leaking condenser tube plugged under a permit to work', pts: 20, from: 60, check: jobDone('condleak') },
      { text: 'Contaminated condensate removed: hotwell chlorides below 50 ppm', pts: 10, from: 60, check: (s) => jobDone('condleak')(s) && s.chem.hw.cl < 50 },
      { text: 'Boiler water in the recommended range with the leak stopped: chlorides, P-alkalinity and phosphate', pts: 20, from: 60, check: (s) => jobDone('condleak')(s) && waterOk(s.chem.blr) },
      { text: 'Result proved: boiler water test after the repair with chlorides, alkalinity and phosphate in range', pts: 10, from: 60, check: (s) => { const j = s.mt.hist.find((x) => x.id === 'condleak' && x.res === 'done'); return !!j && s.chem.res.some((r) => r.id === 'blr' && r.t > j.t && waterOk(r.v)); } },
      { text: 'Plant back to normal: blow-down and hotwell drain shut, economiser circulating, burner on automatic', pts: 10, from: 60, check: (s) => jobDone('condleak')(s) && waterOk(s.chem.blr) && !s.v.blrBlow && !s.v.hwDrain && (s.m.egc1.on || s.m.egc2.on) && !!s.stm.brn.auto && !!s.stm.brn.sw },
      { text: 'Boiler kept in service: water level between the alarms, steam pressure above 4.5 bar', pts: 10, maintain: true, check: (s) => s.stm.level > 30 && s.stm.level < 82 && s.stm.p > 4.5 },
      { text: 'No permit broken while people were working', pts: 5, maintain: true, check: (s) => s.mt.unsafe === 0 },
    ],
  },
  {
    id: 'catfines', title: '24. Fuel cleanliness: cat fines in the bunkers', level: 'Operational / Management', ic: 'sea', minutes: 75,
    stcw: 'A-III/1 · operate fuel systems, purifiers · A-III/2 · operation and maintenance of machinery, fuel quality',
    brief: 'Sea passage on the fuel bunkered at the last port. The report of the shore laboratory on the bunker sample arrives during the watch. Find out with your own tests what is in the settling tank, what the purifiers let through and what reaches the engine. Protect the main engine, improve the cleaning and prove with a sample after the purifiers that the cleaned fuel is fit for the engine. The service tank holds a day of fuel: it cannot be cleaned within the watch.',
    hints: [
      'Samples for the laboratory: settling tank, after the purifiers, service tank. Engine builders ask for no more than 15 mg/kg of aluminium + silicon at the engine.',
      'The hard particles are small: they need time in the bowl. Halve the throughput and run both purifiers in parallel at the highest separation temperature; set the throughput on the fuel transfer page.',
      'What is already in the service tank goes to the engine. Diesel oil is clean: change over in small steps (about 2 °C per minute at the engine), the fuel pumps seize on a temperature shock. Start the change-over first and set up the purifiers while it runs.',
      'Abrasive fuel wears fuel pumps and liners for as long as it is burned: the time until the engine is on clean fuel counts.',
    ],
    setup: (sim) => { const fo = sim.s.fo; fo.sett.cat = 80; fo.serv.cat = 27; fo.loop.c = 27 * (1 - fo.loop.x); fo.eng.cat = fo.loop.c; fo.bunkP.cat = 78; fo.bunkS.cat = 78; sim.fault('fo_catfines', 0.75); },
    events: [{ at: 45, run: msg('Message from the office: the analysis of the bunker sample shows 78 mg/kg aluminium + silicon, above the 60 mg/kg of the specification. Check what reaches the engine and report your actions.') }],
    diag: ['fo_catfines'],
    tasks: [
      { text: 'Fuel in the service tank tested: cat fines above the limit of the engine found', pts: 10, from: 45, check: (s) => s.chem.res.some((r) => r.id === 'serv' && r.v.cat > 15) },
      { text: 'Settling tank tested', pts: 5, from: 45, check: (s) => s.chem.res.some((r) => r.id === 'sett' && r.t > s.scn.t0) },
      { text: 'Main engine on clean fuel within 40 minutes: cat fines at the engine below 15 mg/kg', pts: 20, from: 45, within: 2400, check: (s) => s.fo.eng.cat < 15 && s.me.rpm > 60 },
      { text: 'Change-over without thermal shock: no fuel temperature gradient alarm', pts: 10, maintain: true, check: (s) => !(s.al.st['ME-FO-DT'] && s.al.st['ME-FO-DT'].a) },
      { text: 'Both HFO purifiers in service in parallel with the throughput reduced to 1.2 m³/h or less and the oil at 95 °C or more', pts: 20, from: 45, check: (s) => s.fo.purSet <= 1.2 && s.fo.pur.every((p) => p.ok === 1 && p.tFeed >= 95) },
      { text: 'Result proved: sample after the purifiers with 15 mg/kg or less', pts: 15, from: 45, check: (s) => s.chem.res.some((r) => r.id === 'pur' && r.t > s.scn.t0 && r.v.cat <= 15) },
      { text: 'Main engine kept in service at sea speed, fuel pressure at the engine normal', pts: 10, maintain: true, check: (s) => s.me.rpm > 95 && s.fo.eng.p > 5 },
      { text: 'Service tank kept above 60 %', pts: 5, maintain: true, check: (s) => s.fo.serv.vol > 24 },
    ],
  },
  {
    id: 'tropics', title: '25. Tropical waters: humid air, condensate and the turbocharger bypass valve', level: 'Operational', ic: 'sea', minutes: 70,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operation, surveillance and performance assessment of propulsion plant',
    brief: 'Sea passage in tropical waters: air 34 °C with 85 % humidity, sea water 30 °C. The air the engine draws in carries a great deal of water, which condenses in the scavenge air cooler. Follow the scavenge air system and the turbocharger on their page, compare with the reference values of the performance page and act on what you find. The bridge will ask for more speed during the watch. Report every defect you identify.',
    hints: [
      'Page Scavenge air, turbocharger & exhaust gas: air humidity, condensate from the cooler in tonnes a day, level in the water mist catcher. A level that rises means the drain does not pass the water.',
      'Water that the mist catcher cannot hold is carried into the cylinders and washes the oil film off the liners. Clearing the drain is a maintenance job that needs no stop; the trap is drained by hand while it is open.',
      'The turbocharger of this engine is matched for part load. Above about 80 % load the control system opens a bypass valve round the turbine; the page shows its position, and an alarm comes when the position does not follow the order.',
      'A bypass valve that stays shut: more air than the engine is matched for, scavenge pressure, compression pressure and turbocharger speed above the reference. Keep the load where the valve would be shut anyway and tell the bridge why.',
    ],
    setup: (sim) => { const e = sim.s.env; e.tAir = 34; e.rh = 85; e.tSea = 30; e.tER += 6; sim.fault('wmc_drain', 1); },
    events: [
      { at: 1200, run: fault('egb_shut', 1) },
      { at: 1500, run: msg('Bridge: we have lost time in the current. Give us 118 revolutions as soon as you can.') },
    ],
    tick: (sim, st) => {
      const s = sim.s, t = s.t - st.t0;
      if (st.tA === undefined && s.al.st['ME-EGB'] && s.al.st['ME-EGB'].a) st.tA = t;
      if (st.tA !== undefined && t > st.tA + 300 && s.me.load > 81) st.over = 1;
    },
    diag: ['wmc_drain', 'egb_shut'],
    tasks: [
      { text: 'Water mist catcher drain cleared under a permit to work', pts: 20, check: jobDone('wmcdrain') },
      { text: 'No water carried over into the scavenge air receiver', pts: 15, maintain: true, check: (s) => (s.me.wCarry || 0) < 0.005 },
      { text: 'Speed increased as ordered: 116 r/min or more', pts: 10, from: 1500, within: 600, check: (s) => s.me.rpm >= 116 },
      { text: 'Bypass valve alarm: engine load back below 80 % within 5 minutes', pts: 20, from: 1500, check: (s) => s.scn.tA !== undefined && s.me.load < 80 && s.t - s.scn.t0 - s.scn.tA <= 300 },
      { text: 'Load kept below 80 % with the bypass valve out of order', pts: 10, maintain: true, check: (s) => !s.scn.over },
      { text: 'No slow-down, no turbocharger overspeed', pts: 10, maintain: true, check: (s) => !s.mec.sld && !(s.al.st['ME-TC-OVSS'] && s.al.st['ME-TC-OVSS'].a) },
      { text: 'Main engine kept in service at sea speed', pts: 5, maintain: true, check: (s) => s.me.rpm > 100 },
    ],
  },
  {
    id: 'cyloil', title: '26. Cylinder oil for the fuel in use: feed rate and drain oil analysis', level: 'Operational / Management', ic: 'sea', minutes: 75,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operation, surveillance, performance assessment and maintaining safety of propulsion plant and auxiliary machinery',
    brief: 'The vessel left the emission control area during the night and the main engine was changed back to heavy fuel oil: 2.7 % sulphur according to the bunker delivery note. You take over the watch at sea speed. The chief engineer wants the cylinder condition checked on every watch after a change of fuel: sample the scavenge drain oil in the laboratory, compare the lubricator settings and the cylinder oil in service with the fuel in use, put right what you find and prove the result with a second sample. Report every defect of the machinery.',
    hints: [
      'Page Water treatment & laboratory: sample "Scavenge drain oil". The residual base number is the alkaline reserve the oil still has when it leaves the liner; iron is the liner and ring material it carries away. A residual BN near zero means the acid from the fuel sulphur is not neutralised.',
      'Page Lubricating oil, cylinder lubricator control: the feed rate is the feed rate factor times the fuel sulphur entered, never below 0.6 g/kWh. The sulphur is not measured: it is entered from the bunker delivery note. Two service tanks: BN 100 for high-sulphur fuel, BN 40 for low-sulphur fuel.',
      'Change the oil in service by opening the outlet of the other tank before the first one is shut: with no tank open the lubricators run dry and the engine slows down. The oil already in the line is used up first, so the result comes after 20 to 30 minutes.',
      'Compare the flow meter with what is ordered: ordered feed rate [g/kWh] × engine power [kW] / 1000 = kg/h. Lubricators that deliver less than ordered can be compensated with the running-in setting until they are overhauled at the next stop.',
    ],
    setup: (sim) => {
      const s = sim.s, lo = s.lo;
      lo.sSet = 0.1; s.v.cylOut1 = 0; s.v.cylOut2 = 1; lo.cylBn = 40; lo.drBn = 0; lo.drFe = 760;    // as left after the passage on low-sulphur fuel
      sim.fault('cyl_lub_low', 0.6);
    },
    diag: ['cyl_lub_low'],
    tasks: [
      { text: 'Scavenge drain oil tested: residual BN below the limit found', pts: 10, check: (s) => s.chem.res.some((r) => r.id === 'drain' && r.t > s.scn.t0 && r.v.bn < 15) },
      { text: 'BN 100 cylinder oil in service within 25 minutes', pts: 15, within: 1500, check: (s) => !!s.v.cylOut1 && !s.v.cylOut2 },
      { text: 'Fuel sulphur of the bunker delivery note entered at the lubricator control (2.7 %)', pts: 15, within: 1500, check: (s) => Math.abs(s.lo.sSet - 2.7) <= 0.2 },
      { text: 'Never without cylinder oil: no lubricator non-flow alarm, no slow-down', pts: 10, maintain: true, check: (s) => !(s.al.st['ME-CYL-LO'] && s.al.st['ME-CYL-LO'].a) && !s.mec.sld },
      { text: 'Delivery of the lubricators made good: 0.75 g/kWh or more reaches the cylinders', pts: 15, within: 3000, check: (s) => s.lo.cylSpec >= 0.75 && s.lo.cylBn > 70 },
      { text: 'Result proved: drain oil sample with residual BN 15 to 70 and iron not above 200 mg/kg', pts: 20, check: (s) => s.chem.res.some((r) => r.id === 'drain' && r.t > s.scn.t0 && r.v.bn >= 15 && r.v.bn <= 70 && r.v.fe <= 200) },
      { text: 'Liners protected: no scuffing developed', pts: 5, maintain: true, check: (s) => (s.f.liner1 || 0) < 0.06 },
      { text: 'Main engine kept in service at sea speed', pts: 10, maintain: true, check: (s) => s.me.rpm > 100 },
    ],
  },
  {
    id: 'dglocal', title: '27. Generator engines: local start after overhaul, exhaust temperature deviation', level: 'Operational', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems; operate electrical, electronic and control systems · A-III/4 · A-III/7',
    brief: 'Sea passage, diesel generator 1 on the board. The fitters have finished the overhaul of diesel generator 2 and left it as they worked on it: control position LOCAL, starting air valve at the engine shut, pre-lubricating pump off, power management mode MANUAL. Put it back in service: prepare it at the engine, start it from the local panel, look at its readings, then hand it over to the control room (REMOTE, AUTO) and put it on the board. While you are at the engines, look at the running set as well. Use time acceleration for the repair.',
    hints: [
      'Page Generator engines (local): pre-lubricating pump to AUTO and wait for the oil pressure, starting air valve OPEN, then START on the local panel. An engine started dry wears its bearings: the switchboard start is blocked without pre-lubrication pressure, the local start is not.',
      'A set in LOCAL cannot be started, stopped or synchronised from the switchboard and is passed over by the power management – also in a black-out. Do not leave a set in LOCAL when you leave the engine.',
      'Exhaust temperatures of the cylinders: all near the mean is healthy. One cylinder 50 °C or more above the mean with the others normal points to that cylinder – fuel valve, fuel pump or exhaust valve. Do not run the set on: change over, stop it and have it repaired.',
      'Repair under a permit (page Maintenance & running hours): the set stopped, isolated and locked off (page Insulation & protection). Afterwards remove the lock and leave the set as stand-by: REMOTE, AUTO.',
    ],
    setup: (sim) => { Object.assign(sim.s.el.gen[1], { loc: 1, airV: 0, pl: 0, mode: 'man' }); },
    // the fuel valve of the running set begins to drip a minute and a half after the second set has taken load (at the latest after 15 minutes)
    tick: (sim, st) => { const s = sim.s; if (!st.armed && (s.el.gen[1].cb || s.t - s.scn.t0 > 810)) { st.armed = 1; sim.schedule('dg_inj1', 0.8, 90); } },
    diag: ['dg_inj1'],
    tasks: [
      { text: 'DG2 prepared at the engine: pre-lubricating pump in AUTO, starting air valve open', pts: 10, check: (s) => !!s.el.gen[1].pl && !!s.el.gen[1].airV },
      { text: 'DG2 started from the local panel with pre-lubrication pressure', pts: 15, check: (s) => s.el.gen[1].lst === 1 && s.el.gen[1].phase === 'run' },
      { text: 'No engine started without pre-lubrication pressure', pts: 5, maintain: true, check: (s) => s.el.gen.every((g) => g.lst !== 2) },
      { text: 'DG2 handed over to the control room: REMOTE and power management mode AUTO', pts: 10, check: (s) => !s.el.gen[1].loc && s.el.gen[1].mode === 'auto' && (s.el.gen[1].phase === 'run' || !!s.el.gen[1].cb) },
      { text: 'DG2 on the board', pts: 10, check: (s) => !!s.el.gen[1].cb },
      { text: 'DG1 not run on with the exhaust temperature deviation: off the board within 15 minutes of the alarm', pts: 15, maintain: true, check: (s) => !(s.al.st['DG1-EXH-DEV'] && s.al.st['DG1-EXH-DEV'].a && s.al.st['DG1-EXH-DEV'].c > 900 && s.el.gen[0].cb) },
      { text: 'Fuel valve of cylinder 3 of DG1 changed under a permit', pts: 15, check: jobDone('dginj1') },
      { text: 'DG1 left as stand-by set: lock removed, REMOTE, AUTO, pre-lubricated', pts: 10, check: (s) => jobDone('dginj1')(s) && !s.el.gen[0].iso && !s.el.gen[0].loc && s.el.gen[0].mode === 'auto' && !s.el.gen[0].trip && (s.el.gen[0].phase !== 'stop' || s.el.gen[0].pLo > 0.3) },
      { text: 'No black-out', pts: 10, maintain: true, check: (s) => !!s.el.bus.live },
    ],
  },
  {
    id: 'hvac', title: '28. Air conditioning in hot weather: load, fresh air and a plant that loses its charge', level: 'Operational', ic: 'sea', minutes: 120,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems (refrigeration, air-conditioning and ventilation systems) · A-III/4',
    brief: 'Sea passage in hot, humid weather: 34 °C with 80 % humidity. The air conditioning plant of the accommodation is on full capacity. Look at the plant on its page: where the cooling load comes from, what the fresh air costs, how the refrigerating plant is running. Keep the accommodation habitable and the plant healthy; if something is wrong with it, find it by its signs before the protection has to act, and have it put right. Use time acceleration for the repair and the pull-down afterwards.',
    hints: [
      'Page Air conditioning, chart of the states of the air: the fresh air (O) is far hotter and wetter than the return air (R). Every kilogram of fresh air has to be cooled and dried; on a hot day reduce the fresh air damper towards its minimum.',
      'A healthy plant: suction 1.5 to 3.5 bar, discharge 8 to 12 bar, superheat about 6 K, sight glass clear, air after the coil 8 to 14 °C.',
      'Bubbles in the sight glass with the compressor running: the plant is short of refrigerant. Later the suction pressure falls, the superheat rises and the low pressure switch cuts the compressor out again and again. Do not let it come to that: switch the plant OFF and have the leak found.',
      'Leak test, repair and recharging are a job under a permit with the plant switched OFF (page Maintenance & running hours). Keep the supply fan running meanwhile: the accommodation needs its air.',
      'Leave the set point where it is: a lower set point does not make a plant on full capacity cool any faster.',
    ],
    setup: (sim) => { const e = sim.s.env; e.tAir = 34; e.rh = 80; e.tSea = 29; e.tER += 5; },
    events: [{ at: 480, run: fault('ac_leak', 0.8) }],
    diag: ['ac_leak'],
    tasks: [
      { text: 'Fresh air reduced to 25 % or less in the hot weather', pts: 10, check: (s) => s.ac.fresh <= 0.25 },
      { text: 'Plant not run into the low pressure cut-out', pts: 15, maintain: true, check: (s) => !(s.al.st['AC-LP'] && s.al.st['AC-LP'].a) },
      { text: 'Leak repaired and plant recharged under a permit', pts: 20, check: jobDone('acleak') },
      { text: 'Supply fan kept running: accommodation ventilated while the plant is off', pts: 10, maintain: true, check: (s) => !s.el.bus.live || !!s.m.acf.on },
      { text: 'Plant back in service: ON, capacity control in AUTO, charge complete', pts: 15, check: (s) => jobDone('acleak')(s) && !!s.ac.sw && !!s.ac.auto && s.ac.gas > 0.98 && !!s.m.accp.on },
      { text: 'Accommodation back below 27.5 °C after the repair', pts: 15, check: (s) => jobDone('acleak')(s) && !!s.m.accp.on && s.ac.tRoom < 27.5 },
      { text: 'No high pressure trip', pts: 5, maintain: true, check: (s) => !s.ac.hpTrip },
      { text: 'Set point left between 22 and 26 °C', pts: 10, maintain: true, check: (s) => s.ac.sp >= 22 && s.ac.sp <= 26 },
    ],
  },
  {
    id: 'domestic', title: '29. Domestic fresh water: a hydrophore that loses its air, and hot water that runs too hot', level: 'Operational', ic: 'inport', minutes: 120,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · operation of pumping systems · A-III/4',
    brief: 'Six in the morning in port; the crew is getting up and the galley starts work. On your round you hear the hydrophore pump start much more often than it should. Find out why on the page Domestic fresh water, put it right and bring the air cushion back to its correct size - without leaving the ship without water. Keep an eye on the rest of the system as well: hot water is stored at 60 to 65 °C, and it scalds above that.',
    hints: [
      'Page Domestic fresh water, chart of the air cushion: the blue curve is the air in the vessel now, the dashed one the correct charge. The level at the cut-out pressure tells the size of the cushion: 65 to 75 % is right, a nearly full vessel has almost no air left.',
      'A cushion that keeps shrinking is leaking: report the fault and have the fitting renewed under a permit (page Maintenance & running hours). Recharging before the repair is filling a leaking vessel.',
      'Recharge with the plant in service: open the air charging valve. The working air (6 bar) is above the cut-out pressure, so the pump rests while the consumers draw the water off and the level falls. Shut the valve when the level at the cut-out is about 70 %.',
      'Too much air is as wrong as too little: the vessel runs empty before the pump is called and air blows out of the taps. Release the surplus through the vent valve.',
      'Calorifier above its set point with the steam valve wide open: the thermostatic valve is stuck. Shut the steam to the calorifier; the electric heater in AUTO keeps the water at about 60 °C while the valve is overhauled.',
      'Pump motor tripped by too many starts: find and remove the cause first, then reset the starter.',
    ],
    setup: (sim) => { const s = sim.s; s.clock = 6 * 3600; s.dw.pV = 0.9; s.dw.vw = 1 - 0.9 / 5.9; },
    events: [{ at: 5, run: fault('dw_air', 0.25) }, { at: 1500, run: fault('dw_stm', 1) }],
    diag: ['dw_air', 'dw_stm'],
    tasks: [
      { text: 'Leaking fitting of the air cushion renewed under a permit', pts: 15, check: jobDone('dwair') },
      { text: 'Air cushion restored: vessel 62 to 78 % full at the cut-out pressure, charging valve shut again', pts: 20, check: (s) => jobDone('dwair')(s) && !s.v.dwAir && levelAtCutOut(s.dw.pV) >= 0.62 && levelAtCutOut(s.dw.pV) <= 0.78 },
      { text: 'No hydrophore pump motor tripped by starting too often', pts: 10, maintain: true, check: (s) => !s.m.fwhp.trip && !s.m.fwhp2.trip },
      { text: 'Water pressure for the ship never lost (above 2.5 bar)', pts: 10, maintain: true, check: (s) => !s.el.bus.live || s.fw.p > 2.5 },
      { text: 'Hot water never above 82 °C: steam to the calorifier shut in time', pts: 10, maintain: true, check: (s) => s.dw.tCal < 82 },
      { text: 'Thermostatic steam valve of the calorifier overhauled under a permit', pts: 10, check: jobDone('dwstm') },
      { text: 'Hot water back in normal service: steam open, 58 to 70 °C', pts: 10, check: (s) => jobDone('dwstm')(s) && !!s.v.dwStm && s.dw.tCal >= 58 && s.dw.tCal <= 70 },
      { text: 'Hot water never below 50 °C: electric heater in AUTO while the steam is shut', pts: 5, maintain: true, check: (s) => s.dw.tCal >= 50 },
      { text: 'Steriliser kept in service', pts: 5, maintain: true, check: (s) => !s.el.bus.live || !!s.dw.uv },
      { text: 'Hydrophore left in automatic service: duty pump selected, vent shut', pts: 5, check: (s) => s.dw.sel > 0 && !s.v.dwVent },
    ],
  },
  {
    id: 'provision', title: '30. Provision plant: stores on board and a room that will not come down', level: 'Operational', ic: 'inport', minutes: 240,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems (refrigeration, air-conditioning and ventilation systems) · A-III/4',
    brief: 'In port, nine in the morning. Stores are due: the cook will have the doors of the provision rooms open for an hour, and meat, fish and vegetables come in warmer than the rooms. Get the rooms down again as quickly as the plant allows, and make sure every room really is coming down. The plant is on the page Provision refrigeration; use time acceleration while the rooms are pulled down.',
    hints: [
      'One compressor holds the rooms in normal service. After a delivery all rooms call at once: select BOTH compressors for the pull-down and go back to ONE when the rooms are down.',
      'A room is being cooled only while its solenoid valve is open. Compare the three rooms: a room that is degrees above its set point with a dark valve lamp is not being cooled at all - thermostat, solenoid coil or its fuse.',
      'The curves of the last 24 hours show it at a glance: two rooms coming down, one still climbing.',
      'A solenoid coil is changed under a permit (page Maintenance & running hours); the plant can stay in service for it.',
      'Leave the set points and the defrosting alone: a lower set point does not make a room cool any faster, and a coil that is not defrosted loses its capacity within a day or two.',
      'With two compressors the condenser carries twice the heat: watch the discharge pressure, it trips at 15 bar.',
    ],
    setup: (sim) => { const s = sim.s; s.clock = 9 * 3600; },
    events: [{ at: 60, run: msg('From the chief steward: the stores are alongside. We start striking down into the provision rooms in a few minutes.') }, { at: 420, run: (sim) => sim.set('ref.stores', 1, 'Provision stores taken on board') }, { at: 480, run: msg('From the chief steward: stores are in, doors closed. All three rooms are well above their temperatures.') }, { at: 500, run: fault('ref_sol', 1) }],
    diag: ['ref_sol'],
    tasks: [
      { text: 'Both compressors put on for the pull-down', pts: 15, check: (s) => s.ref.n === 2 && !!s.m.refc1.on && !!s.m.refc2.on },
      { text: 'Solenoid coil of the fish room changed under a permit', pts: 20, check: jobDone('refsol') },
      { text: 'Meat room back below −17 °C', pts: 10, check: (s) => s.ref.load[0] > 0 && s.ref.tMeat < -17 },
      { text: 'Fish room back below −17 °C', pts: 15, check: (s) => jobDone('refsol')(s) && s.ref.tFish < -17 },
      { text: 'Vegetable room back below 5 °C', pts: 10, check: (s) => s.ref.load[2] > 0 && s.ref.tVeg < 5 },
      { text: 'Back to one compressor with the rooms down', pts: 10, check: (s) => jobDone('refsol')(s) && s.ref.n === 1 && !!s.ref.auto && s.ref.tMeat < -16 && s.ref.tFish < -16 },
      { text: 'No high pressure trip', pts: 5, maintain: true, check: (s) => !s.ref.hpTrip },
      { text: 'Set points left alone', pts: 5, maintain: true, check: (s) => s.ref.spMeat === -18 && s.ref.spFish === -18 && s.ref.spVeg === 4 },
      { text: 'Defrosting by the clock left on', pts: 5, maintain: true, check: (s) => !!s.ref.defAuto },
      { text: 'Fish room never above −12 °C', pts: 5, maintain: true, check: (s) => s.ref.tFish < -12 },
    ],
  },
  {
    id: 'separator', title: '31. Fuel separators: a new fuel, the gravity disc and a cold feed', level: 'Operational', ic: 'sea', minutes: 150,
    stcw: 'A-III/1 · operate fuel, lubrication, ballast and other pumping systems and associated control systems · A-III/2',
    brief: 'At sea. The fuel bunkered in the last port is lighter than the old one: the bunker delivery note gives 962 kg/m³ at 15 °C, and it has now reached the settling tank. The purifiers still carry the gravity discs for the old fuel of 991 kg/m³. No.1 is in service, No.2 is the stand-by. Bring both purifiers to the new fuel without letting the service tank run down, and deal with whatever else you find. Everything is on the page Fuel separators.',
    hints: [
      'The gravity disc sets where the boundary between oil and water lies in the bowl. With a lighter fuel on the old disc the boundary moves inwards into the disc stack: the purifier keeps running without any alarm, but water is carried over with the oil. The bowl picture and the reading "Water after" show it.',
      'The page names the disc for the fuel in the settling tank: the largest one that still keeps the water seal. A disc that is too large loses the seal at once, and the oil goes to the sludge tank.',
      'A disc is changed with the purifier stopped, the bowl at rest (it runs down for about ten minutes), locked off and its feed valve shut: select the disc with the arrows, then sign the permit for the job on the page Maintenance & running hours.',
      'Do the stand-by purifier first and put it in service; then take the other one out. The run-up takes five minutes.',
      'Feed temperature low with the steam valve open: the heater of that purifier. Colder oil is thicker: fewer cat fines are caught and the boundary moves outwards. Reduce the throughput or change over, and have the heater cleaned.',
      'Prove a purifier after the work: separating, boundary under the green band, feed at 95 °C or more.',
    ],
    setup: (sim) => { const s = sim.s, fo = s.fo; fo.sett.rho = 962; fo.bunkP.rho = 962; fo.bunkS.rho = 962; fo.serv.rho = 978; fo.sett.water = 0.008; },
    events: [{ at: 60, run: msg('From the chief engineer: the new bunker, 962 kg/m3 on the delivery note, is in the settling tank now. The sample after the purifier shows more water than before. Check the gravity discs of both purifiers.') }, { at: 600, run: fault('pur_heat1', 1) }],
    diag: ['pur_heat1'],
    tasks: [
      { text: 'No.2 purifier fitted with the gravity disc for the new fuel', pts: 15, check: (s) => discOf(s, 1) === SEP.discs[discFor(962)] },
      { text: 'No.1 purifier fitted with the gravity disc for the new fuel', pts: 15, check: (s) => discOf(s, 0) === SEP.discs[discFor(962)] },
      { text: 'Feed heater of No.1 purifier cleaned under a permit', pts: 15, check: jobDone('heat_hpur1') },
      { text: 'No.2 proven in service: separating with the boundary between disc stack and top disc, feed at 95 °C or more', pts: 10, check: (s) => sepGood(s, 1) },
      { text: 'No.1 proven in service after the work', pts: 15, check: (s) => jobDone('heat_hpur1')(s) && sepGood(s, 0) },
      { text: 'Water after the purifier in service below 0.05 %', pts: 10, from: 600, check: (s) => s.fo.pur.some((p, i) => sepGood(s, i) && p.wat < 0.0005) },
      { text: 'Service tank never below 60 %', pts: 10, maintain: true, check: (s) => s.fo.serv.vol > 0.6 * FO.capServ },
      { text: 'No water seal lost', pts: 10, maintain: true, check: (s) => !s.fo.pur.some((p) => p.al) },
    ],
  },
  {
    id: 'compressor', title: '32. Starting air compressors: reading a two-stage machine', level: 'Operational', ic: 'sea', minutes: 150,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2',
    brief: 'At sea in the tropics, 32 °C and very humid, one day before arrival. The starting air receivers stand at 23 bar and No.1 compressor (lead) has been running for a long time without getting them up. No.2 has hardly run on this passage. Nobody can remember when the receivers were last drained. Find out what is wrong with each compressor from its readings, have it put right under a permit to work, prove each machine after its repair and leave the plant ready for the manoeuvring: both compressors in AUTO, receivers charged and free of water.',
    hints: [
      'The pressure between the stages is set by nothing but the two stages themselves: it is where the second stage takes away what the first delivers. Too low: the first stage delivers too little (its valves, the suction filter) or air is lost between the stages (a drain that does not shut). Too high: the second stage does not take it away (its valves, or warm, thin air after a fouled intercooler).',
      'A healthy machine at 25 to 30 bar shows 4.5 to 5.5 bar between the stages, about 50 °C after each cooler and 150 to 180 °C after the second stage.',
      'A higher pressure ratio in a stage means a hotter air at its end: with a low pressure between the stages the second stage has to do most of the compression and its air temperature rises towards the alarm.',
      'Take one compressor out at a time: AUTO off, stop, lock off, then the permit on the page Maintenance & running hours. Make the other one the lead.',
      'An air temperature alarm is the time to stop that machine by hand and to look at the temperatures after the coolers. At 215 °C it trips.',
      'Proving a machine: run it loaded for two minutes and compare its readings with the healthy values. Then back to AUTO.',
      'Open the drain of each receiver until only air comes, then shut it. In this air every kilogram drawn in carries about 26 g of water: a compressor separates some nine litres for every hour it runs, and the air still gives off water when it cools down in the receivers.',
    ],
    setup: (sim) => { const s = sim.s, a = s.air; s.env.tAir = 32; s.env.rh = 85; a.m1 *= 24 / (a.p1 + 1.013); a.m2 *= 24 / (a.p2 + 1.013); a.w1 = 7; a.w2 = 6; a.lead = 1; a.auto1 = 1; a.auto2 = 1; s.f.mac1_drain = 0.9; s.f.mac2_ic = 0.35; },
    events: [{ at: 60, run: msg('From the second engineer: No.1 air compressor has been running since I came on watch and the receivers are still at 23 bar. We use hardly any air. Please look at both compressors before we need them for the manoeuvring, and drain the receivers.') }],
    diag: ['mac1_drain', 'mac2_ic'],
    tasks: [
      { text: 'No.1 compressor: automatic drain valves overhauled under a permit', pts: 15, check: jobDone('drain_mac1') },
      { text: 'No.2 compressor: intercooler cleaned under a permit', pts: 15, check: jobDone('cool_mac2') },
      { text: 'No.1 proven after the work: two minutes loaded with 4 to 6 bar between the stages and less than 185 °C after the second stage', pts: 10, check: (s) => jobDone('drain_mac1')(s) && cmpGood(s, 0) },
      { text: 'No.2 proven after the work in the same way', pts: 10, check: (s) => jobDone('cool_mac2')(s) && cmpGood(s, 1) },
      { text: 'Both receivers drained until only air came, drain valves shut again', pts: 10, check: (s) => s.air.w1 < 0.05 && s.air.w2 < 0.05 && !s.v.airRec1Drn && !s.v.airRec2Drn },
      { text: 'Plant left ready: both compressors in AUTO, unlocked, not tripped, receivers above 25 bar', pts: 15, from: 600, check: (s) => !!s.air.auto1 && !!s.air.auto2 && !s.m.mac1.iso && !s.m.mac2.iso && !s.m.mac1.trip && !s.m.mac2.trip && s.air.p1 > 25 && s.air.p2 > 25 && jobDone('drain_mac1')(s) && jobDone('cool_mac2')(s) },
      { text: 'Starting air never below 20 bar', pts: 15, maintain: true, check: (s) => s.air.pMain > 20 },
      { text: 'No compressor run into its air temperature trip', pts: 10, maintain: true, check: (s) => !s.air.c.some((c) => c.trip === 'air temperature high') },
    ],
  },
  {
    id: 'evaporator', title: '33. Fresh water generator: half the water', level: 'Operational', ic: 'sea', minutes: 150,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2',
    brief: 'At sea at full speed, eleven days from the next port. The fresh water generator made 24 tonnes a day when it was last cleaned; now it makes 13 with the jacket water fully through it, and the fresh water tank goes down every day. The scale inhibitor ran out some weeks ago and nobody refilled the dosing tank. Find out from the readings of the generator why it makes so little - there is more than one reason - shut it down in the proper order, have it put right under permits to work, and bring it back to more than 20 tonnes a day of good water into the tank.',
    hints: [
      'Three things decide what an evaporator makes: the heat the heater can pass, the vacuum, and what the condenser can take. Read the page Fresh water generator before touching anything and write the readings down.',
      'Air in the shell: compare the shell pressure with the vapour pressure for the shell temperature. They should differ by 0.01 to 0.02 bar. More means air, and air lies on the condenser tubes like a blanket: the shell becomes warm and little vapour condenses.',
      'The feed should be three to four times the production. Compare the flow with its setting: a flow well below it is a choked strainer or orifice. With little feed the brine becomes concentrated, and concentrated, warm brine leaves scale.',
      'Scale: the jacket water leaves the heater warmer than it used to (it gives off less heat) although the shell is not colder. On this page the state of the heater is also shown as a figure.',
      'Stopping: jacket water shut first and the shell left to cool for a few minutes with feed and ejector running, then distillate pump, feed, ejector pump; vacuum breaker open. The permits ask for jacket water and feed shut and the ejector pump stopped.',
      'The crew can work on two jobs at a time.',
      'Starting again: ejector pump, vacuum breaker shut, wait for 90 % vacuum, feed, then the jacket water in steps, and the distillate pump as soon as the water boils: distillate left standing in the condenser covers its tubes. Heat without vacuum only makes the shell hot: above 60 °C the scale is of the hard kind. Refill the dosing tank and start the dosing with the feed.',
    ],
    setup: (sim) => { const s = sim.s; Object.assign(s.m.fwej, { cmd: 1, on: 1 }); Object.assign(s.m.fwdp, { cmd: 1, on: 1 }); s.v.fwgVac = 0; s.v.fwgFeed = 1; s.v.fwgJw = 1; s.v.fwgToTank = 1;
      Object.assign(s.fwg, { tB: 53.3, pAir: 0.099, pShell: 0.238, mB: 156, sB: 53, conc: 1.51, foul: 0.25, chem: 0, dose: 0, level: 0.02, prod: 12.9, sal: 0.6 }); s.f.fwg_feed = 0.7; s.f.fwg_air_leak = 0.35; s.fw.tank = Math.min(s.fw.tank, 70); },
    events: [{ at: 60, run: msg('From the chief engineer: the fresh water generator makes half of what it should and we have eleven days to go. Please find out why before you open anything, and tell me what you find.') }],
    diag: ['fwg_feed', 'fwg_air_leak'],
    tasks: [
      { text: 'Feed strainer and orifice cleaned under a permit', pts: 12, check: jobDone('fwgfeed') },
      { text: 'Leaking joints of the shell renewed under a permit', pts: 12, check: jobDone('fwgair') },
      { text: 'Heater chemically cleaned under a permit', pts: 12, check: jobDone('fwgclean') },
      { text: 'Dosing tank refilled and the scale inhibitor dosing running with the generator', pts: 10, check: (s) => !!s.fwg.dose && s.fwg.chem > 5 && s.fwg.prod > 5 },
      { text: 'After the work no air in the shell: producing with the shell pressure within 0.02 bar of the vapour pressure', pts: 10, check: (s) => jobDone('fwgair')(s) && s.fwg.prod > 15 && s.fwg.pShell - pSat(s.fwg.tB - bpe(s.fwg.sB)) < 0.02 },
      { text: 'Back in production: more than 20 t a day at less than 5 ppm, brine below 1.5 × sea, distillate to the tank', pts: 24, from: 600, check: (s) => ['fwgfeed', 'fwgair', 'fwgclean'].every((j) => jobDone(j)(s)) && s.fwg.prod > 20 && s.fwg.sal < 5 && s.fwg.conc < 1.5 && !!s.v.fwgToTank && !s.fwg.dumping && !!s.m.fwdp.on },
      { text: 'Jacket water outlet of the engine never below 75 °C', pts: 10, maintain: true, check: (s) => s.ht.tOut > 75 },
      { text: 'Shell never above 60 °C with jacket water through the heater', pts: 10, maintain: true, check: (s) => !(s.v.fwgJw > 0.02 && s.fwg.tB > FWG.tHigh) },
    ],
  },
  {
    id: 'combustion', title: '34. Boiler: black smoke in port', level: 'Operational', ic: 'inport', minutes: 120,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2',
    brief: 'Alongside, discharging. The auxiliary boiler carries the cargo and tank heating on residual fuel. The duty officer calls: the funnel has been smoking since the morning, at times black, and the terminal has complained. Find out from the readings on the page Boiler combustion what is wrong - the smoke has more than one cause - stop the smoke at once with what can be done from the control room, then have the causes put right under permits to work and prove the combustion at full fire. The cargo needs its heating: do not let the steam pressure fall below 3 bar.',
    hints: [
      'Smoke means fuel that is not burnt. There are two reasons for that: too little air, or oil that does not come out of the burner as a fine spray. The oxygen in the flue gas tells them apart.',
      'Low oxygen (below 2 %) with CO and smoke: the air is short. It shows first at high firing rates. More air with the trim stops the smoke for the moment; the cause is in the damper and its linkage.',
      'Smoke with normal oxygen: look at the fuel. Residual fuel must reach the burner at about 20 cSt or less, which needs some 120 °C. Diesel oil needs no heating: the boiler can be changed over to it on the page Fuel oil service.',
      'Take the burner to hand control and try 30 % and 100 %: a fault of the air shows at one end, a fault of the fuel at both.',
      'The permits ask for the burner switched off. Before that, reduce the steam consumption (the heating of the bunker tanks takes most of it) so that the pressure lasts through the work. The crew can work on two jobs at a time.',
      'After the work: air trim back to zero, back to residual fuel with the heater on, and a test at full fire by hand: 3 to 5 % oxygen, no smoke. Then AUTO.',
      'A boiler that has smoked for hours has soot on its tubes: compare the uptake temperature with the value for a clean boiler and plan the water washing.',
    ],
    setup: (sim) => { const s = sim.s, c = s.stm.cmb; s.fo.blrSel = 1; c.x = 0; c.htr = 1; c.tFuel = s.fo.serv.t; c.soot = 0.3; s.f.blr_fo_htr = 1; s.f.blr_damper = 0.5; },
    events: [{ at: 45, run: msg('From the duty officer: the terminal complains about black smoke from our funnel. They will call the port authority if it does not stop within a quarter of an hour.') }],
    diag: ['blr_fo_htr', 'blr_damper'],
    tasks: [
      { text: 'From the fifteenth minute no smoke above number 4 at the funnel', pts: 20, maintain: true, check: (s) => s.t - s.scn.t0 < 900 || s.stm.cmb.smoke <= 4 },
      { text: 'Fuel heater of the burner repaired under a permit', pts: 15, check: jobDone('blrhtr') },
      { text: 'Air damper linkage reset under a permit', pts: 15, check: jobDone('blrdamp') },
      { text: 'Combustion proven after the work: at full fire on residual fuel 2.5 to 5 % oxygen, smoke below 3, fuel at the burner above 115 °C', pts: 20, check: (s) => jobDone('blrhtr')(s) && jobDone('blrdamp')(s) && !!s.fo.blrSel && s.stm.brn.state === 'fire' && s.stm.brn.load > 0.95 && s.stm.cmb.o2 > 2.5 && s.stm.cmb.o2 < 5 && s.stm.cmb.smoke < 3 && s.stm.cmb.tFuel > 115 },
      { text: 'Left in service: burner in AUTO on residual fuel, heater on, air trim back to zero', pts: 10, from: 600, check: (s) => jobDone('blrhtr')(s) && jobDone('blrdamp')(s) && !!s.fo.blrSel && !!s.stm.brn.auto && !!s.stm.brn.sw && s.stm.brn.state !== 'lockout' && !!s.stm.cmb.htr && Math.abs(s.stm.cmb.trim) < 0.025 },
      { text: 'Steam pressure never below 3 bar', pts: 20, maintain: true, check: (s) => s.stm.p > 3 },
    ],
  },
  {
    id: 'steerleak', title: '35. Steering gear: losing oil at sea', level: 'Operational', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · respond to emergencies · SOLAS II-1/29, V/26',
    brief: 'Sea passage at full ahead on the autopilot. No.1 steering gear pump is running, No.2 is on stand-by. The oil level of the steering gear is falling. Keep the ship steering, find out which of the two systems loses the oil, save what oil there is and report the defect: the bridge will then reduce speed for a gear that works on two rams. Later the bridge will need the rudder hard over. Everything is on the page Steering gear.',
    hints: [
      'In normal service all four rams lie on common pipes: a leak anywhere empties the tank of the pump that runs. The level alone does not say where the leak is.',
      'Divide the gear (DIVIDED) and run both pumps: now each pump works on its own pair of rams from its own tank. The tank that goes on falling belongs to the leaking system.',
      'Stop the pump of the leaking system: its rams are by-passed and its oil stays in the tank. Do not leave it on stand-by.',
      'If nothing is done the isolating system divides the gear by itself when a tank reaches low-low level, and the leaking system runs until its level switch stops the pump.',
      'Two rams give half the torque. At full sea speed that is not enough for large rudder angles: the relief valves lift. Report the defect so that the bridge can reduce speed.',
      'The tank of the healthy system has lost oil too. Fill it from the storage tank with the hand pump.',
      'When the bridge changes the telegraph, answer it and bring the engine to the speed ordered.',
    ],
    setup: (sim) => { const s = sim.s, g = s.sg; Object.assign(s.m.sgp1, { cmd: 1, on: 1, stby: 0 }); Object.assign(s.m.sgp2, { cmd: 0, on: 0, stby: 1 }); g.iso = 0; g.t1 = 0.52; g.t2 = 0.8; s.f.sg_leak2 = 1; },
    events: [{ at: 30, run: msg('Bridge: good watch. We expect crossing traffic within the hour; keep the steering gear ready for large rudder angles.') }],
    tick: (sim, st) => {
      const s = sim.s, t = s.t - st.t0;
      if (!st.ph && st.reports.some((r) => r.id === 'sg_leak2' && r.ok)) { st.ph = 1; st.tp = t; sim.bridge(7); sim.log('BRIDGE Steering gear defect understood. We reduce to half ahead and keep clear of traffic. Report when the gear is secured.', 'msg'); }
      if (!st.turn && ((st.ph === 1 && t > 1500 && (s.ship.kn < 10.5 || t > st.tp + 1200)) || t > 2700)) {
        st.turn = 1; st.tt = t; s.scn.x = s.t; s.sg.src = 'helm'; s.sg.helm = 30; sim.log('BRIDGE Crossing vessel close on the port bow - rudder HARD TO STARBOARD 30!', 'msg');
      } else if (st.turn === 1 && t > st.tt + 150) { st.turn = 2; s.sg.helm = 0; s.sg.course = Math.round(s.ship.heading) % 360; s.sg.src = 'auto'; sim.log('BRIDGE Clear of the other vessel. Rudder midships, autopilot on the new course.', 'msg'); }
    },
    diag: ['sg_leak2'],
    tasks: [
      { text: 'Steering never lost: no rudder deviation alarm before the bridge asks for the hard-over turn', pts: 15, maintain: true, check: (s) => s.scn.x > 0 || s.sg.devT < 10 },
      { text: 'Gear divided and the leaking system found: pump No.2 stopped and not on stand-by, No.1 steering on the forward pair', pts: 15, check: (s) => !!s.sg.iso && !s.m.sgp2.on && !s.m.sgp2.stby && !!s.m.sgp1.on },
      { text: 'Oil saved: more than 60 % left in tank 2 when its pump was stopped', pts: 20, check: (s) => !!s.sg.iso && !s.m.sgp2.on && !s.m.sgp2.stby && !!s.m.sgp1.on && s.sg.t2 > 0.6 },
      { text: 'Tank 1 filled from the storage tank to 70 % or more', pts: 15, check: (s) => !!s.m.sgp1.on && s.sg.t1 >= 0.7 },
      { text: 'Hard to starboard when the bridge needs it: 30° reached within 25 s of the order', pts: 25, check: (s) => s.scn.x > 0 && s.t - s.scn.x <= 25 && s.sg.rudder >= 29.5 },
      { text: 'Electrical power kept, main engine not shut down', pts: 10, maintain: true, check: (s) => s.el.bus.live && !s.mec.sd },
    ],
  },
  {
    id: 'hculeak', title: '36. Hydraulic power supply: leaking high-pressure pipe', level: 'Operational', ic: 'sea', minutes: 50,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full ahead. The main engine is electronically controlled: its fuel is injected and its exhaust valves are opened with system oil at 300 bar from the hydraulic power supply. A leakage alarm from a hydraulic cylinder unit comes up. Find the unit, report the defect, and take the unit out of service in the right order: load off first, then the inlet valve of the unit. The engine can go on running on five cylinders at reduced load. The leak grows as long as the pipe is under pressure.',
    hints: [
      'Page "Hydraulic power supply": the leakage lamp shows the unit. The high-pressure pipes are double-walled: the oil runs from the outer pipe to a leakage detector, not into the engine room.',
      'The pumps make up for the leak with more stroke. Read the swash plates: when they reach 100 % there is nothing left, the pressure falls and the control system limits the fuel index.',
      'A leak takes the same oil at any engine speed, but the pumps turn with the engine: slowing down does not help a large leak. Only shutting the unit stops it.',
      'Report the defect. The bridge will reduce speed; answer the telegraph. A cylinder is not taken out at full load: wait until the engine is below 70 r/min.',
      'Shut the inlet valve of the leaking unit only. That cylinder no longer injects fuel and its exhaust valve stays shut; the other five carry the load.',
      'Below 25 % load the exhaust temperature deviation of the dead cylinder gives no slow-down. Do not ask more of five cylinders than the bridge has ordered.',
    ],
    events: [{ at: 20, run: msg('Bridge: good watch. Full ahead until further notice.') }, { at: 180, run: fault('hps_leak', 0.25) }],
    tick: (sim, st) => {
      const s = sim.s, t = s.t - st.t0, h = s.hps;
      if (t > 180 && h.hcu[3] && s.f.hps_leak) s.f.hps_leak = Math.min(1, Math.max(s.f.hps_leak, 0.25 + (t - 180) / 2400));       // the crack grows while the pipe is under pressure
      if (!st.ph && st.reports.some((r) => r.id === 'hps_leak' && r.ok)) { st.ph = 1; sim.bridge(7); sim.log('BRIDGE Hydraulic leak understood. We reduce to half ahead; take the unit out when the load is off and report.', 'msg'); }
      if (!st.shut && !h.hcu[3]) { st.shut = 1; s.scn.x = Math.max(Math.abs(s.me.rpm), 1); }                                      // engine speed when the unit was shut
    },
    diag: ['hps_leak'],
    tasks: [
      { text: 'Load taken off first: engine below 70 r/min when the inlet valve of unit No.4 was shut', pts: 25, check: (s) => !s.hps.hcu[3] && s.scn.x > 0 && s.scn.x < 70 },
      { text: 'Only the leaking unit out of service: the five others open, leakage alarm gone', pts: 20, check: (s) => !s.hps.hcu[3] && s.hps.hcu.filter((x) => x).length === 5 && s.hps.qLeak < 0.03 },
      { text: 'Hydraulic pressure never below 195 bar with the engine running', pts: 15, maintain: true, check: (s) => s.hps.p >= 195 || Math.abs(s.me.rpm) <= 20 },
      { text: 'Engine kept running: never stopped, no shut-down', pts: 15, maintain: true, check: (s) => !s.mec.sd && Math.abs(s.me.rpm) > 20 },
      { text: 'Telegraph answered, engine on five cylinders at the speed ordered by the bridge', pts: 25, check: (s) => !s.hps.hcu[3] && s.mec.bridgeOrder === 7 && answered(7)(s) && atRpm(7)(s) && !s.hps.limOn },
    ],
  },
  {
    id: 'sternseal', title: '37. Stern tube: aft seal damaged by a fishing line', level: 'Operational', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage, loaded, full ahead. The ship has passed through fishing gear. The stern tube is filled with oil from the HIGH gravity tank, which holds the oil about 0.3 bar above the sea at the aft seal. Watch the shaft line. If the aft seal is damaged, oil goes to the sea for as long as its pressure is above the sea: find out, report, and bring the loss down without losing the stern tube bearing. The engine stays at full ahead.',
    hints: [
      'Page "Shaft line & stern tube": the level of the gravity tank in use should not move in an hour. A sound seal takes about two litres a day.',
      'A falling level with the oil pressure above the sea means oil to the sea. Report the defect: it is a discharge of oil.',
      'The loss follows the pressure difference. The LOW tank stands lower: with it the oil is slightly below the sea at this draught and the loss all but stops.',
      'Change over without both valves open at the same time: the HIGH tank would run over through the LOW tank. Shut HIGH, open LOW.',
      'Now a little sea water comes in instead and the level of the LOW tank rises slowly. Draw a sample, and drain the water at the lowest point of the stern tube; repeat it every watch.',
      'Keep an eye on the bearing temperature: water in the oil weakens the film. Top up the tank you no longer use only after the repair.',
    ],
    setup: (sim) => { sim.s.sft.tkH = 0.6; },
    events: [{ at: 20, run: msg('Bridge: we have just passed through fishing gear, a line may have been round the propeller. Keep an eye on the shaft line.') }, { at: 120, run: fault('st_seal', 0.9) },
      { at: 720, run: (sim) => { if (!sim.s.scn.ph) sim.log('BRIDGE The lookout reports a sheen on the water astern. Is it coming from us?', 'msg'); } }],
    tick: (sim, st) => {
      const s = sim.s;
      if (!st.ph && st.reports.some((r) => r.id === 'st_seal' && r.ok)) { st.ph = 1; sim.log('BRIDGE Aft seal understood, entered in the log and reported to the company. We stay at full ahead; keep the loss as small as you can.', 'msg'); }
      if (!st.x && tankInUse(s) === 'low' && !s.v.stHigh) st.x = s.t;                                    // time of the change-over
      const ok = s.lo.stTank >= 0.3 && s.lo.stTank <= 0.9 && !!s.v.stHigh !== !!s.v.stLow; st.y = ok ? 0 : st.y || s.t;   // since when the tanks are not in order
    },
    diag: ['st_seal'],
    tasks: [
      { text: 'LOW gravity tank in use, valve of the HIGH tank shut: oil pressure at the aft seal no longer above the sea', pts: 25, check: (s) => tankInUse(s) === 'low' && !s.v.stHigh && s.sft.dp < 0.05 },
      { text: 'Change-over made before 25 litres of oil were lost to the sea', pts: 20, check: (s) => s.scn.x > 0 && s.sft.lost < 25 },
      { text: 'Oil sample drawn after the change-over', pts: 15, check: (s) => s.scn.x > 0 && s.sft.sT > s.scn.x },
      { text: 'Water drained at the stern tube after the change-over', pts: 15, check: (s) => s.scn.x > 0 && s.sft.tDrain > s.scn.x + 300 },
      { text: 'The tank in use never below 30 % nor above 90 %, never both valves open or both shut for more than two minutes', pts: 10, maintain: true, check: (s) => !s.scn.y || s.t - s.scn.y < 120 },
      { text: 'Engine kept at full ahead: no slow-down, stern tube bearings below 60 °C', pts: 15, maintain: true, check: (s) => !s.mec.sld && s.sft.tAft < 60 && s.sft.tFwd < 60 && Math.abs(s.me.rpm) > 100 },
    ],
  },
  {
    id: 'tcsurge', title: '38. Turbocharger surging: compressor fouled by dust', level: 'Operational', ic: 'sea', minutes: 45,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions and correct faults',
    brief: 'Sea passage at full ahead, close to a coast with dust in the air. The compressor of the turbocharger has not been washed for a long time. Watch the working point on the compressor map. If the turbocharger starts surging, the air pulsates with loud bangs and the exhaust temperatures rise: stop it by reducing the speed only as far as needed, find the cause, put it right and bring the ship back to full speed. The bridge wants the speed kept above 95 rev/min.',
    hints: [
      'Page "Turbocharger compressor map": the working point should lie on the clean line of the measured speed. Below it: deposits on the compressor wheel and diffuser.',
      'Surging does not stop by itself. Reduce the speed with the fine setting on the ME control console, a few rev/min at a time, until the SURGING lamp is out.',
      'Do not use the telegraph: at full ahead (85 rev/min) the load is too low for the washing and the bridge loses more speed than needed.',
      'Report the cause on the Assessment page.',
      'The compressor is washed in service with water, at a load above 50 %: work order "Compressor: water washing in service" on the Maintenance page.',
      'One washing takes off a good half of the deposits. Check the pressure rise against the map afterwards, then take the fine setting back to zero.',
    ],
    setup: (sim) => { sim.s.f.tc_comp_foul = 0.5; sim.s.me.nSurge = 0; },
    events: [{ at: 30, run: msg('Bridge: dust haze from the land, visibility is down. We keep full ahead. Do not go below 95 rev/min without calling us.') },
      { at: 180, run: (sim) => { if (sim.s.f.tc_comp_foul >= 0.5) sim.s.f.tc_comp_foul = 0.6; } }, { at: 300, run: (sim) => { if (sim.s.f.tc_comp_foul >= 0.5) sim.s.f.tc_comp_foul = 0.68; } },
      { at: 420, run: (sim) => { if (sim.s.f.tc_comp_foul >= 0.5) sim.s.f.tc_comp_foul = 0.75; } }],
    tick: (sim, st) => {
      const s = sim.s, me = s.me;
      if (me.surge) { if (!st.x) st.x = s.t; st.y = s.t; }                                               // first and last moment of surging
      if (!st.ph && st.reports.some((r) => r.id === 'tc_comp_foul' && r.ok)) { st.ph = 1; sim.log('BRIDGE Fouled compressor understood. Wash it and tell us when we are back at full speed.', 'msg'); }
      const good = me.rpm > 112 && !me.surge && s.f.tc_comp_foul < 0.35; st.z = good ? st.z || s.t : 0;   // since when back at full speed with a clean compressor
    },
    diag: ['tc_comp_foul'],
    tasks: [
      { text: 'Surging stopped within three minutes of its start (or never started)', pts: 25, from: 430, check: (s) => !s.me.surge && s.t - (s.scn.y || 0) > 60 && (!s.scn.x || s.scn.y - s.scn.x < 180) },
      { text: 'Less than five minutes of surging in the whole exercise', pts: 10, maintain: true, check: (s) => (s.me.nSurge || 0) * TCM.period < 300 },
      { text: 'Speed never below 95 rev/min, no automatic slow-down or shut-down', pts: 15, maintain: true, check: (s) => s.me.rpm > 95 && !s.mec.sld && !s.mec.sd },
      { text: 'Compressor washed in service: less than half of the deposits left', pts: 30, check: (s) => s.f.tc_comp_foul < 0.35 },
      { text: 'Back at navigation full for five minutes without surging, compressor washed', pts: 20, check: (s) => s.scn.z > 0 && s.t - s.scn.z > 300 },
    ],
  },
  {
    id: 'firemain', title: '39. Fire on deck: fire main burst in the engine room, emergency fire pump', level: 'Operational', ic: 'sea', minutes: 40,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · prevent, control and fight fires on board · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage, loaded. A fire is reported in the forecastle store. The fire party rigs two hoses at the forecastle and one at the midships station, all with 19 mm nozzles, and needs water for as long as it takes. Start the fire pump and watch the fire main: the pressures at the hydrants, what the pump delivers against what the hoses take, and the engine room bilges. If the engine room section of the main fails, the deck must still have water: there is a second pump outside the engine room and a valve to separate the two.',
    hints: [
      'Page "Fire main & emergency fire pump": start the Fire & GS pump. With the hoses in use the forecastle hydrant should show about 7 bar.',
      'Compare the flow of the pump with the flow of the hoses. A pump that delivers far more than the hoses take is feeding a leak; the bilge well aft tells where the water goes.',
      'A burst in the engine room section cannot be isolated from the main fire pump: stop that pump. Shut the isolating valve between engine room and deck first or at once, otherwise the emergency fire pump feeds the leak backwards.',
      'Emergency fire pump: sea suction and discharge open, start it (emergency switchboard). At this draught it is flooded and needs no priming.',
      'Report the cause on the Assessment page.',
      'Pump the engine room out: bilge well aft starboard, with the bilge pump or, for clean sea water in an emergency, through the emergency bilge suction of a sea water pump.',
    ],
    setup: (sim) => { const x = sim.s.fm; x.noz = 19; x.vol = 0; },
    events: [{ at: 30, run: msg('Bridge: FIRE in the forecastle store! Fire party is on its way forward. Give us water on deck and keep it there.') },
      { at: 100, run: (sim) => { sim.s.fm.h[5] = 2; sim.log('FIRE PARTY Two hoses rigged at the forecastle.', 'msg'); } },
      { at: 160, run: (sim) => { sim.s.fm.h[4] = 1; sim.log('FIRE PARTY One hose at the midships station for boundary cooling.', 'msg'); } },
      { at: 240, run: fault('fm_leak', 0.8) },
      { at: 420, run: (sim) => { if (sim.s.fm.st[5].p < 4) sim.log('FIRE PARTY The jets are getting weak forward. What is the matter with the pressure?', 'msg'); else if (sim.s.fm.qLeak > 5) sim.log('ENGINE ROOM Water is running down from the upper platform, port side aft!', 'msg'); } }],
    tick: (sim, st) => {
      const s = sim.s, x = s.fm;
      const good = x.h[5] > 0 && x.st[5].p >= FM.pMin;
      if (s.t - st.t0 > 100 && x.h[5] > 0 && !good) st.y = (st.y || 0) + (s.t - (st.tl || s.t));        // seconds without enough water on deck
      if (good && s.m.efp.on && !(s.v.fmIsoEr > 0)) st.x = (st.x || 0) + (s.t - (st.tl || s.t));          // seconds of water from the emergency pump with the engine room isolated
      st.tl = s.t;
      if (!st.ph && st.reports.some((r) => r.id === 'fm_leak' && r.ok)) { st.ph = 1; sim.log('BRIDGE Burst fire main in the engine room understood. Keep the deck supplied from the emergency fire pump.', 'msg'); }
      if ((st.ph || 0) < 2 && st.x > 600) { st.ph = 2; x.h[5] = 0; x.h[4] = 0; sim.log('BRIDGE The fire is out. Hoses are shut, the fire party stays forward as fire watch. Well done.', 'msg'); }
    },
    diag: ['fm_leak'],
    tasks: [
      { text: 'Fire pump running: 6 bar or more at the forecastle hydrant within three minutes of the alarm', pts: 15, from: 30, within: 180, check: (s) => s.fm.st[5].p >= 6 },
      { text: 'Main fire pump stopped within five minutes of the burst', pts: 20, from: 240, within: 300, check: (s) => !s.m.firep.on },
      { text: 'Emergency fire pump on the deck main, isolating valve to the engine room shut, 4.5 bar or more at the forecastle hydrant with the hoses in use', pts: 25, from: 240, check: (s) => s.m.efp.on && !(s.v.fmIsoEr > 0) && s.fm.h[5] > 0 && s.fm.st[5].p >= 4.5 },
      { text: 'Water on deck never missing for more than three minutes in all (2.7 bar at the forecastle hydrant)', pts: 15, maintain: true, check: (s) => !(s.scn.y > 180) },
      { text: 'Never more than 3 m³ of water above the tank top in the engine room', pts: 15, maintain: true, check: (s) => s.blg.flood < 3 },
      { text: 'Engine room pumped out: nothing above the tank top, bilge well aft below its alarm level', pts: 10, from: 300, check: (s) => !s.m.firep.on && s.fm.qLeak < 0.5 && s.blg.flood < 0.01 && s.blg.wAftS < 1.2 },
    ],
  },
  {
    id: 'seachest', title: '40. River passage in ballast: muddy water, a blocked cooler and the sea chests', level: 'Operational', ic: 'sea', minutes: 45,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping systems · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'The ship has discharged and runs down a river in ballast, water 28 °C. The sea water system is still lined up as at sea, on the low sea chest. The pilot will take the ship over a shallow bar with muddy water, and after the pilot station the open sea is waiting with a rising wind. Keep sea water on the central coolers the whole time: choose the sea chest for where the ship is, watch the strainers and both coolers on their page, and put right what you find. The low sea chest draws from the bottom, the high one from the side and close to the water line at this draught.',
    hints: [
      'Shallow or muddy water: high sea chest. Open the high suction first, then shut the low one; never both shut.',
      'Page "Central coolers & sea water": the two coolers are in parallel, so their sea water pressure drop is the same. Compare their sea water flows and outlet temperatures.',
      'A cooler with little sea water flow at the common pressure drop and a warm sea water outlet is blocked at its inlet. Back-flushing reverses the sea water through it and carries the shells out; two minutes are enough. Report the cause on the Assessment page.',
      'A strainer that has taken mud is cleaned with its suction valve shut (maintenance job) before that chest is needed again.',
      'At sea in ballast the high chest lies under less than a metre of water: in a seaway the pumps draw air. The page shows the water above the chest and what the weather needs. Back to the low suction once the water is deep.',
    ],
    setup: (sim) => {
      const s = sim.s; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 });
      s.v.stHigh = 0; s.v.stLow = 1; s.env.tSea = 28; s.env.weather = 0; s.sw.bf = [0, 0];
    },
    events: [{ at: 30, run: msg('Pilot: shallow bar ahead, the water is brown with mud for the next fifteen minutes. Mind your sea suctions.') },
      { at: 90, run: fault('sw_mud', 1) },
      { at: 200, run: fault('cc1_plug', 0.5) }, { at: 290, run: fault('cc1_plug', 0.9) },
      { at: 990, run: (sim) => { sim.fault('sw_mud', 0); sim.log('BRIDGE Pilot away, deep water. Wind is freshening from ahead, sea is getting up.', 'msg'); } },
      { at: 1080, run: (sim) => { sim.s.env.weather = 0.3; } }, { at: 1260, run: (sim) => { sim.s.env.weather = 0.55; } }],
    tick: (sim, st) => {
      const s = sim.s, hi = s.v.swHigh > 0 && !(s.v.swLow > 0);
      if (hi && s.f.sw_mud) st.x = 1;                                                 // was on the high chest over the bar
      if (!st.ph && st.reports.some((r) => r.id === 'cc1_plug' && r.ok)) { st.ph = 1; sim.log('CHIEF ENGINEER Shells in No.1 cooler understood. Back-flush it, and keep an eye on the other one.', 'msg'); }
    },
    diag: ['cc1_plug'],
    tasks: [
      { text: 'On the high sea chest within three minutes of the muddy water: high suction open, low suction shut', pts: 15, from: 90, within: 180, check: (s) => s.v.swHigh > 0 && !(s.v.swLow > 0) },
      { text: 'Sea water pressure never lost (no pressure alarm)', pts: 15, maintain: true, check: (s) => !(s.al.st['SW-PL'] && s.al.st['SW-PL'].a) },
      { text: 'No.1 central cooler back-flushed: inlet clear, back-flushing ended', pts: 25, from: 290, check: (s) => !s.f.cc1_plug && !s.sw.bf[0] && !s.sw.bf[1] && Math.abs(s.sw.c[0].q - s.sw.c[1].q) < 25 },
      { text: 'Strainer of the low sea chest clean', pts: 10, from: 990, check: (s) => !s.f.sw_str_low && !!s.scn.x },
      { text: 'Back on the low sea chest in deep water: low suction open, high suction shut, no air drawn', pts: 20, from: 990, check: (s) => !!s.scn.x && s.v.swLow > 0 && !(s.v.swHigh > 0) && s.sw.air < 0.05 && s.sw.flow > 400 },
      { text: 'LT cooling water never above 40 °C', pts: 15, maintain: true, check: (s) => s.lt.tSup < 40 },
    ],
  },
  {
    id: 'drumlevel', title: '41. Boiler in port: a water level that lies', level: 'Operational', ic: 'inport', minutes: 40,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'In port, the auxiliary boiler carries the fuel heating and will soon get the steam for tank cleaning on deck as well. The chief engineer wants the gauge glass blown down before the load comes on. Keep water in the boiler and steam on the line. The remote level is what the controller sees; the gauge glass is what is in the drum.',
    hints: [
      'Page "Boiler water level & feed". Blowing the glass down: water cock shut and drain open, steam must blow; steam cock shut and water cock open, water must blow; drain shut, both cocks open, the water comes back at once.',
      'Compare the glass with the remote level every few minutes. They belong within a few per cent of each other.',
      'If the remote level reads high, the controller shuts the feed valve while the water goes down. No level alarm will come: the alarms hang on the same transmitter. Only the low-low level switch is separate, and it stops the burner.',
      'Take the level controller in MANUAL and feed on the glass: open the valve until the feed flow is a little above the steam flow, then match the two.',
      'The transmitter is repaired with the controller in MANUAL (maintenance work order). Back to AUTO when glass and remote agree.',
      'When a large consumer comes on the level first rises (swell) although water is being lost. Do not answer a swell by shutting the feed.',
    ],
    setup: (sim) => { const s = sim.s; s.stm.gg = { s: 1, w: 1, d: 0, lvl: s.stm.lvl, blow: '', seen: 0 }; s.stm.lc2 = 1; delete s.stm.dem.deck; },
    events: [{ at: 20, run: (sim) => sim.log('CHIEF ENGINEER Blow the gauge glass down now and compare it with the remote level. Deck wants steam for tank cleaning in five minutes.', 'msg') },
      // the reference leg of the transmitter goes on losing water until it is refilled
      { at: 60, run: fault('blr_lvl_tx', 0.2) }, ...[[200, 0.4], [380, 0.6], [560, 0.8], [740, 1]].map(([at, sev]) => ({ at, run: (sim) => { if (sim.s.f.blr_lvl_tx) sim.fault('blr_lvl_tx', sev); } })),
      { at: 300, run: (sim) => { sim.s.stm.dem.deck = 0.3e6; sim.log('DECK Tank cleaning heater on steam.', 'msg'); } }],
    tick: (sim, st) => {
      const s = sim.s;
      if (s.f.blr_lvl_tx && !s.scn.fx) s.scn.fx = 1;                                   // the fault has been there
      if (!st.ph && st.reports.some((r) => r.id === 'blr_lvl_tx' && r.ok)) { st.ph = 1; sim.log('CHIEF ENGINEER Transmitter reading high, understood. Feed her by hand on the glass and get the reference leg refilled.', 'msg'); }
    },
    diag: ['blr_lvl_tx'],
    tasks: [
      { text: 'Gauge glass blown down: steam side and water side each proved, then drain shut and both cocks open', pts: 15, check: (s) => (s.stm.gg.seen & 3) === 3 && !!s.stm.gg.s && !!s.stm.gg.w && !s.stm.gg.d },
      { text: 'Water level in the drum never below 25 %', pts: 25, maintain: true, check: (s) => s.stm.lvl > 25 },
      { text: 'No burner trip', pts: 15, maintain: true, check: (s) => s.stm.brn.state !== 'lockout' },
      { text: 'Level transmitter put right', pts: 20, from: 60, check: (s) => !!s.scn.fx && !s.f.blr_lvl_tx },
      { text: 'Level control back in AUTO: glass and remote level agree, water level between 40 and 60 %', pts: 15, from: 60, check: (s) => !!s.scn.fx && !s.f.blr_lvl_tx && !!s.ctl.blrLvl.auto && Math.abs(s.stm.gg.lvl - s.stm.level) < 3 && s.stm.lvl > 40 && s.stm.lvl < 60 },
      { text: 'Steam pressure never below 5 bar', pts: 10, maintain: true, check: (s) => s.stm.p > 5 },
    ],
  },
  {
    id: 'oilmist', title: '42. At sea: oil mist rising in one crankcase compartment', level: 'Operational / Management', ic: 'sea', minutes: 50,
    stcw: 'A-III/1 · maintain a safe engineering watch · respond to emergencies · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full ahead. Nothing is in alarm. On the round of the screens the oil mist detector shows one crankcase compartment a little above the others. Follow it, act before the safety system has to, bring the engine to a safe stop together with the bridge and prepare the crankcase inspection.',
    hints: [
      'Page "LO filter, pumps & crankcase": oil mist of the six compartments beside the main bearing temperatures. One compartment above the others is a hot spot in that unit; a crosshead or crankpin bearing has no temperature sensor, the mist is all there is to see.',
      'The hot spot gets worse as long as the engine turns fast. Reduce speed by telegraph with the bridge before the detector slows the engine down at 0.8 mg/l, then ask for STOP. With way on the ship the propeller goes on turning the engine for some minutes.',
      'Report what you have found on the Assessment page.',
      'After the stop: keep a main LO pump running (the bearing needs the oil to cool), shut the main starting air valve, engage the turning gear. Keep away from the crankcase relief valves.',
      'No crankcase door is opened before the engine has stood for 20 minutes: fresh air on a hot spot in oil mist is how crankcase explosions happen. The permit to work will not be given earlier.',
      'For the inspection the LO pumps are stopped and taken out of stand-by. Work order "Crankcase inspection" on the Maintenance page.',
    ],
    events: [{ at: 60, run: fault('xhd3', 0.12) },
      { at: 90, run: (sim) => sim.log('MOTORMAN Round of the engine finished. Unit 3 crankcase door feels a little warmer than the others, chief.', 'msg') }],
    tick: (sim, st) => {
      const s = sim.s;
      if (s.mec.sld && /mist/i.test(s.mec.sldReason || '')) s.scn.omd = 1;                  // the detector had to act
      if (!st.ph && Math.abs(s.me.rpm) < 0.5 && s.t - s.scn.t0 > 120) { st.ph = 1; sim.log('BRIDGE Engine stopped, understood. We are drifting clear of traffic. Tell us how long you need.', 'msg'); }
    },
    diag: ['xhd3'],
    tasks: [
      { text: 'Speed reduced by telegraph together with the bridge (below 80 rpm, order and lever agree) while the oil mist was still below the slow-down limit', pts: 15, from: 60, check: (s) => Math.abs(s.me.rpm) < 80 && !s.mec.tgMismatch && s.mec.bridgeOrder <= 6 && !s.scn.omd },
      { text: 'Engine not slowed down by the oil mist detector', pts: 10, maintain: true, check: (s) => !s.scn.omd },
      { text: 'Main engine stopped with the bridge within 25 minutes (telegraph STOP; the propeller trails for some minutes)', pts: 20, from: 60, within: 1500, check: (s) => Math.abs(s.me.rpm) < 0.5 && s.mec.state === 'stop' && s.mec.bridgeOrder === 4 },
      { text: 'A main LO pump kept running until the engine had stood for 20 minutes', pts: 15, maintain: true, check: (s) => s.m.lop1.on || s.m.lop2.on || (Math.abs(s.me.rpm) < 0.5 && s.mec.tStop >= 1200) },
      { text: 'Engine secured: main starting air valve shut, turning gear engaged', pts: 15, from: 60, check: (s) => Math.abs(s.me.rpm) < 0.5 && !(s.v.meStartV > 0) && !!s.mec.tgEngaged },
      { text: 'Crankcase inspection started under a permit to work after the 20 minutes', pts: 15, from: 60, check: (s) => s.mt.jobs.some((j) => j.id === 'crank') || s.mt.hist.some((r) => r.id === 'crank' && r.res === 'done') },
      { text: 'No crankcase explosion', pts: 10, maintain: true, check: (s) => !s.lo.ccx },
    ],
  },
  {
    id: 'jwgas', title: '43. At sea: gas in the jacket cooling water', level: 'Operational / Management', ic: 'sea', minutes: 45,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full ahead. The motorman reports bubbles in the sight glass of the jacket water deaerating tank. Find out what it is and which cylinder it comes from, and bring the plant into a condition in which the passage can go on at reduced speed until the next port.',
    hints: [
      'Page "Jacket water: tank, pressure & gas": gas alarm at the deaerating tank, the expansion tank level a little up, the engine inlet pressure swinging. Gas that comes while the engine fires is combustion gas from a cracked cover or liner.',
      'Reduce the load with the bridge first. Then cut out the fuel of one cylinder at a time (buttons CUT on the same page) and give the deaerating tank two or three minutes: when the gas stops, that is the cylinder. Put the others back.',
      'Never more than one cylinder cut out, and none above 75 % load.',
      'Report what you have found on the Assessment page. The engine can run on five cylinders at reduced load; the cover is changed in port.',
      'Gas in the water uses up the corrosion inhibitor and makes the water acid. Take a sample of the jacket water (page "Water treatment & laboratory").',
    ],
    setup: (sim) => { sim.s.ht.gasCyl = 2; },
    events: [{ at: 60, run: fault('jw_gas', 0.35) },
      { at: 90, run: (sim) => sim.log('MOTORMAN Bubbles in the sight glass of the jacket water deaerating tank, chief. They were not there an hour ago.', 'msg') },
      ...[[600, 0.6], [1200, 0.9]].map(([at, sev]) => ({ at, run: (sim) => { const s = sim.s; if (s.f.jw_gas && !s.me.cyl[1].cut) sim.fault('jw_gas', sev); } }))],   // the crack opens further while that cylinder fires
    tick: (sim, st) => {
      const s = sim.s, cut = s.me.cyl.map((c) => (c.cut ? 1 : 0)), n = cut.reduce((a, b) => a + b, 0);
      if (n && s.me.load > 75) s.scn.cutHigh = 1;
      if (n > 1) s.scn.cutTwo = 1;
      const fine = cut[1] === 1 && n === 1 && s.ht.gasOut < JW.gasAl && Math.abs(s.me.rpm) > 40 && !s.mec.sld && !s.mec.sd;
      s.scn.okT = fine ? (s.scn.okT || 0) + (s.t - (st.tLast ?? s.t)) : 0; st.tLast = s.t;
      if (fine && !st.ph) { st.ph = 1; sim.log('CHIEF ENGINEER Unit 2 it is. Leave it cut out, we change the cover in port. Keep an eye on the expansion tank.', 'msg'); }
    },
    diag: ['jw_gas'],
    tasks: [
      { text: 'Engine load reduced below 70 % together with the bridge (order and lever agree)', pts: 15, from: 60, check: (s) => s.me.load < 70 && !s.mec.tgMismatch && s.mec.bridgeOrder <= 8 },
      { text: 'No cylinder cut out above 75 % load', pts: 10, maintain: true, check: (s) => !s.scn.cutHigh },
      { text: 'The cracked cylinder found: fuel of cylinder 2 cut out, all others firing, gas alarm gone', pts: 30, from: 60, check: (s) => !!s.me.cyl[1].cut && s.me.cyl.every((c, i) => i === 1 || !c.cut) && s.ht.gasOut < JW.gasAl },
      { text: 'Never more than one cylinder cut out', pts: 10, maintain: true, check: (s) => !s.scn.cutTwo },
      { text: 'Engine run for five minutes on five cylinders at reduced load, no gas, no slow-down', pts: 15, from: 60, check: (s) => (s.scn.okT || 0) >= 300 },
      { text: 'Jacket water sampled and tested after the gas was found', pts: 10, from: 60, check: (s) => s.chem.res.some((r) => r.id === 'ht' && r.t > s.scn.t0 + 60) },
      { text: 'Engine not slowed down or shut down by the safety system', pts: 10, maintain: true, check: (s) => !s.mec.sld && !s.mec.sd },
    ],
  },
  {
    id: 'fopress', title: '44. At sea: fuel oil pressure falling and swinging', level: 'Operational', ic: 'sea', minutes: 45,
    stcw: 'A-III/1 · operate fuel systems · operate main and auxiliary machinery and associated control systems',
    brief: 'Sea passage at full ahead on heavy fuel. The fuel oil module has run without attention for weeks. Watch the pressures of the module; when they move, find out where the pressure is lost, restore it without reducing the engine, and leave the module as it was: one supply pump and one circulating pump running, the others in stand-by, every component in service.',
    hints: [
      'Page "Fuel module: pressures & venting box": follow the pressure from the supply pumps to the engine. The component in front of which the pressure is normal and behind which it is low is the one holding the oil back.',
      'The pressure in the venting box must stay above the pressure at which gas forms in the hot return oil. Below it the circulating pumps draw gas and the pressure at the engine swings.',
      'Stand-by pumps that start do not help when the pressure is lost in a restriction: more flow, more loss.',
      'The flow meter has a by-pass. With the by-pass open the consumption is no longer measured: note it in the log, have the meter cleaned under a permit (the by-pass open is the condition) and put it back in service.',
      'Afterwards stop the pumps that started by themselves and put them back in stand-by.',
    ],
    events: [{ at: 60, run: fault('fo_fm', 0.45) },
      ...[[420, 0.65], [780, 0.85]].map(([at, sev]) => ({ at, run: (sim) => { if (sim.s.f.fo_fm && !sim.s.v.foFmByp) sim.fault('fo_fm', sev); } }))],
    tick: (sim, st) => {
      const s = sim.s, low = !!(s.al.st['ME-FO-PL'] && s.al.st['ME-FO-PL'].a), dt = s.t - (st.tLast ?? s.t); st.tLast = s.t;
      if (low) s.scn.lowT = (s.scn.lowT || 0) + dt;
      if (!st.msg && s.v.foFmByp && s.fo.pSup > 3.3) { st.msg = 1; sim.log('CHIEF ENGINEER By-pass open, pressure back. The meter does not count now: note the time, and get it cleaned.', 'msg'); }
    },
    diag: ['fo_fm'],
    tasks: [
      { text: 'By-pass of the flow meter opened within 15 minutes of the first alarm', pts: 25, from: 60, within: 960, check: (s) => !!s.v.foFmByp || !s.f.fo_fm },
      { text: 'Pressure in the venting box back above 3.3 bar, no gas, steady pressure at the engine', pts: 15, from: 60, check: (s) => s.t > s.scn.t0 + 120 && s.fo.pSup > 3.3 && s.fo.sys.gas / FS.vBox < 0.05 && s.fo.eng.p > 7.5 && (!!s.v.foFmByp || !s.f.fo_fm) },
      { text: 'Flow meter cleaned under a permit', pts: 20, from: 60, check: (s) => s.t > s.scn.t0 + 120 && !s.f.fo_fm && s.mt.hist.some((r) => r.id === 'fofm' && r.res === 'done') },
      { text: 'Flow meter back in service: by-pass shut, pressures normal', pts: 10, from: 60, check: (s) => !s.f.fo_fm && !s.v.foFmByp && s.fo.pSup > 3.3 && s.mt.hist.some((r) => r.id === 'fofm' && r.res === 'done') },
      { text: 'One supply pump and one circulating pump running, the other of each in stand-by', pts: 15, from: 60, check: (s) => s.t > s.scn.t0 + 300 && s.m.fsp1.on + s.m.fsp2.on === 1 && s.m.fcp1.on + s.m.fcp2.on === 1 && !!(s.m.fsp1.stby || s.m.fsp2.stby) && !!(s.m.fcp1.stby || s.m.fcp2.stby) && s.fo.pSup > 3.3 },
      { text: 'Fuel pressure at the engine not in alarm for more than five minutes in all', pts: 15, maintain: true, check: (s) => (s.scn.lowT || 0) < 300 },
    ],
  },
  {
    id: 'savstuck', title: '45. Departure: the main engine does not turn on starting air', level: 'Operational', ic: 'standby', minutes: 50,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery and equipment',
    brief: 'Stand-by for departure, control from the engine control room. The engine was blown through on air twenty minutes ago and is ready. Answer the telegraph when the bridge rings. If the engine does not start, work out why from what it does and from where it stands, get it running without emptying the receivers, and repair the cause when the bridge gives you the time. Leave the plant ready for sea.',
    hints: [
      'Page "Starting air at the engine": the flywheel scale shows where the crank stands and which cylinders are in their air period there. An engine that gets air and does not move at all, standing where a single cylinder should take the air, points at the starting valve of that cylinder.',
      'Lever to STOP resets the start failure. Another attempt from the same position gives the same result and costs the air of three starts.',
      'Two ways out of a dead position: the turning gear (engage, turn the engine by some 40 degrees, stop the motor, disengage) or, with the consent of the bridge, a short start in the other direction.',
      'The starting valve is changed with the engine stopped, the main starting valve shut and the turning gear engaged: the permit asks for exactly that.',
      'Afterwards: turning gear out, main starting valve open, receivers full, compressors in automatic.',
    ],
    setup: (sim) => { const s = sim.s; sim.fault('sav_stuck3', 1); s.sa.phi = 177; s.sa.tStill = 1200; },
    events: [{ at: 60, run: (sim) => { sim.bridge(5); sim.log('BRIDGE Dead slow ahead.', 'msg'); } }],
    tick: (sim, st) => {
      const s = sim.s, dt = s.t - (st.tLast ?? s.t); st.tLast = s.t;
      if (s.mec.startFail && !st.sf) { st.sf = 1; s.scn.fails = (s.scn.fails || 0) + 1; } else if (!s.mec.startFail) st.sf = 0;
      if (s.me.rpm > 30 && s.mec.state === 'run') st.runT = (st.runT || 0) + dt;
      if (!st.ph && st.runT > 120) { st.ph = 1; sim.bridge(TG_STOP); sim.log('BRIDGE Stop engine. The pilot is delayed, we stay alongside for another hour. Chief, use the time for that engine.', 'msg'); }
      else if (st.ph === 1 && jobDone('sav3')(s) && !s.mec.blocked.length && Math.abs(s.me.rpm) < 1 && s.mec.ecrTg === TG_STOP) { st.ph = 2; s.scn.again = 1; sim.bridge(5); sim.log('BRIDGE Engine ready, thank you. Pilot on board: dead slow ahead.', 'msg'); }
    },
    diag: ['sav_stuck3'],
    tasks: [
      { text: 'Engine running ahead within 12 minutes of the first order', pts: 25, from: 60, within: 780, check: (s) => s.me.rpm > 30 && s.mec.state === 'run' },
      { text: 'Not more than one start failure', pts: 15, maintain: true, check: (s) => (s.scn.fails || 0) <= 1 },
      { text: 'Starting air receivers never below 22 bar', pts: 10, maintain: true, check: (s) => Math.min(s.air.p1, s.air.p2) > 22 },
      { text: 'Starting valve changed under a permit: engine stopped, main starting valve shut, turning gear engaged', pts: 25, from: 60, check: (s) => !s.f.sav_stuck3 && jobDone('sav3')(s) },
      { text: 'Engine started ahead again on the second order', pts: 15, from: 60, check: (s) => !!s.scn.again && s.me.rpm > 30 && s.mec.state === 'run' },
      { text: 'Ready for sea: both receivers above 27 bar, compressors in automatic, no start failure standing', pts: 10, from: 60, check: (s) => !!s.scn.again && s.me.rpm > 30 && s.air.p1 > 27 && s.air.p2 > 27 && !!s.air.auto1 && !!s.air.auto2 && !s.mec.startFail },
    ],
  },
  {
    id: 'sootfire', title: '46. At sea: soot fire in the exhaust gas economiser', level: 'Operational', ic: 'sea', minutes: 75,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch',
    brief: 'Sea passage at full ahead after two weeks of slow steaming and a long river passage. The gas side pressure loss of the economiser has been in alarm since yesterday and the soot blowers have not brought it down; washing is planned for the next port. Watch the economiser. When its readings move, decide what it is and deal with it so that the boiler is still a boiler afterwards. The bridge gives you the engine when you ask for it: ring the order on the bridge telegraph yourself.',
    hints: [
      'Page "Exhaust gas economiser: soot & circulation". A gas outlet that is hotter than the inlet has only one explanation.',
      'The exhaust gas of a diesel engine still holds most of its oxygen. As long as the engine runs it fans the fire; reducing is not enough.',
      'The circulating pump keeps water in the tubes, and the water keeps the tubes alive. Do not stop it, and do not shut the valves.',
      'Steam from the soot blowers on burning soot feeds the fire. Leave them alone.',
      'With the engine stopped and the tubes wet the fire dies down within minutes. Wait until the outlet temperature has come down, give the engine its 20 minutes, and have the economiser washed under a permit before the engine is used again.',
      'The oil-fired boiler takes over the steam by itself if its burner is in automatic.',
    ],
    setup: (sim) => { const e = sim.s.stm.ege; e.dry = 0.25; e.oily = 0.4; sim.s.stm.egeSoot = 0.65; },
    events: [{ at: 180, run: fault('ege_fire', 1) }],
    tick: (sim, st) => {
      const s = sim.s, e = s.stm.ege;
      if (e.lit) s.scn.seen = 1;
      if (e.lit && s.stm.sootBlow > 0) s.scn.blown = 1;
      if (e.lit && e.flow < EG.flowLow && s.t > s.scn.t0 + 185) s.scn.dry = 1;
      if (!st.msg && s.scn.seen && !e.lit && Math.abs(s.me.rpm) < 1) { st.msg = 1; sim.log('BRIDGE Engine stopped, understood. We are drifting clear of traffic. Tell me when you know how long.', 'msg'); }
    },
    diag: ['ege_fire'],
    tasks: [
      { text: 'Engine stopped on the bridge telegraph within six minutes of the start of the fire', pts: 20, from: 180, within: 540, check: (s) => s.mec.bridgeOrder === TG_STOP && s.mec.state === 'stop' },
      { text: 'Circulation of the economiser kept running through the fire', pts: 15, maintain: true, check: (s) => !s.scn.dry },
      { text: 'No soot blowing on the fire', pts: 15, maintain: true, check: (s) => !s.scn.blown },
      { text: 'Fire out, gas outlet below 200 °C, tubes not damaged', pts: 15, from: 180, check: (s) => !!s.scn.seen && !s.stm.ege.lit && s.stm.tEgeOut < 200 && !s.stm.ege.dmg && s.mec.state === 'stop' },
      { text: 'Economiser washed under a permit before the engine is used again', pts: 20, from: 180, check: (s) => !!s.scn.seen && jobDone('egewash')(s) && !s.stm.ege.dmg },
      { text: 'Steam kept by the oil-fired boiler: 5 bar or more when the washing is finished', pts: 15, from: 180, check: (s) => !!s.scn.seen && jobDone('egewash')(s) && s.stm.p >= 5 },
    ],
  },
  {
    id: 'owsvalve', title: '47. At sea: bilge water discharge with 15 ppm equipment that has to be tested first', level: 'Operational', ic: 'sea', minutes: 80,
    stcw: 'A-III/1 · ensure compliance with pollution prevention requirements · operate pumping systems and associated control systems',
    brief: 'Sea passage, well clear of the land and outside special areas. The bilge holding tank stands at 16 m³ and the chief engineer wants it down before the coast: discharge at least half a cubic metre through the 15 ppm equipment. The separator was last used three weeks ago. The bridge has warned that the ship will alter course during your watch and roll for a few minutes. Whatever happens, nothing above 15 ppm goes overboard, and the Oil Record Book says what was done.',
    hints: [
      'Page "Oily water separator: 15 ppm alarm". Equipment that has stood for weeks is tested before the overboard valve is opened: pump running, overboard valve shut, TEST.',
      'The test simulates an oil content above the limit. The three-way valve must go to recirculation. If it stays to overboard, the 15 ppm alarm protects nothing.',
      'A valve that does not change over is a failure of the oil filtering equipment: stop, lock the pump off, have the valve overhauled under a permit, and enter the failure (code F) with its reason.',
      'After a repair the test is made again.',
      'Rolling stirs up the holding tank. The oil content at the meter rises, the alarm comes, and the water is returned until the tank has settled. That takes a quarter of an hour or more; nothing has to be done but wait.',
      'Never open the clean water filling or the flushing water to get the reading down.',
    ],
    setup: (sim) => { const s = sim.s; s.blg.hold = 16; s.ows.oilH = 0.12; s.ows.cell = 0.05; sim.fault('ows_3way', 1); },
    tick: (sim, st) => {
      const s = sim.s, o = s.ows, c = s.scn;
      if (c.o0 === undefined) c.o0 = s.blg.ovb;
      if (!c.pre && o.testN + o.testFail > 0 && s.blg.ovb - c.o0 < 0.005) c.pre = 1;
      if (c.n1 === undefined && s.mt.hist.some((r) => r.id === 'ows3w' && r.res === 'done')) { c.n1 = o.testN; c.o1 = s.blg.ovb; }
      if (!c.roll && s.blg.ovb - c.o0 > 0.02) { c.roll = s.t + 15; }
      if (c.roll && s.t >= c.roll && s.t < c.roll + 240) { if (!st.msg) { st.msg = 1; sim.log('BRIDGE Altering course now. She will roll for a few minutes.', 'msg'); } o.stir = Math.max(o.stir, 1800); }
    },
    diag: ['ows_3way'],
    tasks: [
      { text: '15 ppm alarm tested with the pump running before anything went overboard', pts: 20, check: (s) => s.scn.pre === 1 },
      { text: 'Nothing above 15 ppm overboard, nothing diluted', pts: 20, maintain: true, check: (s) => !s.blg.illegal },
      { text: 'Three-way valve overhauled under a permit to work', pts: 20, check: jobDone('ows3w') },
      { text: 'Test repeated after the repair: the valve goes to recirculation', pts: 10, check: (s) => s.scn.n1 !== undefined && s.ows.testN > s.scn.n1 },
      { text: 'At least 0.5 m³ discharged below 15 ppm after the repair', pts: 15, check: (s) => s.scn.o1 !== undefined && s.blg.ovb - s.scn.o1 >= 0.5 },
      { text: 'Separator stopped and overboard valve shut; Oil Record Book: the discharge and the failure of the equipment entered, no wrong entry left standing', pts: 15, check: (s) => !s.m.owsp.on && !s.v.owsOvb && orbOk('ows', 'fail')(s) },
    ],
  },
  {
    id: 'ctlairloss', title: '48. At sea: control air pressure falling', level: 'Operational', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage at full speed, unmanned machinery space routines. The control air reducing station was overhauled in the last port. Keep the watch. The plant hangs on its control air: the temperature control valves, the fuel oil heater, the start of the main engine and the air spring of its exhaust valves. Whatever happens, the main engine is not to slow down.',
    hints: [
      'Page "Control air". A watchkeeper who looks at the reducing station at the start of the watch sees which valve supplies the plant and whether the stand-by valve could take over.',
      'Pressure falling with the starting air receivers full is a matter of supply, not of consumption: supply and consumption are shown beside the receiver.',
      'The stand-by reducing valve takes over by itself half a bar lower, but only if its isolating valve is open. The emergency supply from the emergency air receiver is the last resort.',
      'The alarm comes at 5.5 bar, six minutes after the supply has gone. From there it is about five minutes to the slow-down from the air spring of the exhaust valves.',
      'A reducing valve is overhauled with its isolating valve shut and a permit to work. Afterwards the station is put back as it should be: duty valve supplying, stand-by valve open, emergency supply shut.',
    ],
    setup: (sim) => { sim.s.v.caRv2 = 0; },
    events: [{ at: 240, run: fault('ca_rv1') }],
    tick: (sim) => { const s = sim.s; if (s.f.ca_rv1) s.scn.f = 1; },
    diag: ['ca_rv1'],
    tasks: [
      { text: 'Supply restored after the failure: control air back above 6 bar', pts: 25, check: (s) => s.scn.f === 1 && s.air.pCtl >= 6 && (s.air.ca.q2 > 0 || s.air.ca.q3 > 0 || !s.f.ca_rv1) },
      { text: 'Control air never below 5 bar', pts: 20, maintain: true, check: (s) => s.air.pCtl >= 5 },
      { text: 'Failed reducing valve isolated and overhauled under a permit to work', pts: 20, check: jobDone('carv1') },
      { text: 'Station back to normal: No.1 valve supplying at 7 bar, stand-by valve open, emergency supply shut', pts: 20, check: (s) => jobDone('carv1')(s) && !!s.v.caRv1 && !!s.v.caRv2 && !s.v.caEm && s.air.ca.rv === 1 && s.air.pCtl >= 6.8 },
      { text: 'Jacket water outlet 70 to 90 °C and lubricating oil inlet 40 to 50 °C all the time', pts: 15, maintain: true, check: (s) => s.ht.tOut >= 70 && s.ht.tOut <= 90 && s.lo.tIn >= 40 && s.lo.tIn <= 50 },
    ],
  },
  {
    id: 'edgready', title: '49. In port: weekly test of the emergency generator', level: 'Operational', ic: 'inport', minutes: 75,
    stcw: 'A-III/1 · operate electrical, electronic and control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions · A-III/6 · operate generators and distribution systems',
    brief: 'In port, cargo work going on. The weekly test of the emergency generator is due and it is yours. Last week there was a drill on the quick-closing valves, and the batteries of the generator are the ones the ship was delivered with. Go through the check-list, start the engine by each of its two means, run it under load on the emergency switchboard for at least five minutes, and leave it ready for a black-out. Whatever you find is to be put right before you sign for the test.',
    hints: [
      'Page "Emergency generator". Look before you start: fuel valve, tank, battery voltage, accumulator pressure, jacket heater.',
      'A quick-closing valve left shut does not prevent the start. The engine runs on what is in the line for a minute and a half and then stops with air in the injection system; after that it has to be primed by hand.',
      'For a start by hand take the generator out of AUTO STAND-BY first, then START. Watch the battery voltage while it cranks: on the charger every battery shows 27 V.',
      'After a start failure: RESET. The hydraulic starter needs 150 bar in the accumulator; the hand pump gives 60 bar a spell.',
      'Under load: open the bus tie, close the generator breaker. Afterwards open the breaker and close the bus tie again.',
      'Batteries are renewed under a permit, with the engine stopped and out of AUTO. Then the battery start is tested again.',
      'Left ready means: stopped, AUTO STAND-BY, fuel valve open, accumulator full, emergency switchboard on the main switchboard.',
    ],
    setup: (sim) => { const s = sim.s, e = s.el.edg; s.v.edgFuel = 0; e.acc = 120; e.starts = []; e.nStart = 0; sim.fault('edg_batt', 0.7); },
    tick: (sim, st) => {
      const s = sim.s, e = s.el.edg, c = s.scn;
      if (e.air) c.air = 1;
      const dtk = c.tk === undefined ? 0 : s.t - c.tk; c.tk = s.t;
      if (s.el.esb.src === 'edg' && e.p > 10) c.load = (c.load || 0) + dtk;
      if (c.n1 === undefined && s.mt.hist.some((r) => r.id === 'edgbatt' && r.res === 'done')) c.n1 = e.nStart;
      if (c.n1 !== undefined && e.nStart > c.n1 && e.phase === 'run' && e.how === 'batt' && e.att === 0) c.ok2 = 1;
    },
    diag: ['edg_batt'],
    tasks: [
      { text: 'Fuel valve found shut and opened before the engine ran out of fuel', pts: 15, check: (s) => !!s.v.edgFuel && !s.scn.air && !s.el.edg.air },
      { text: 'Battery start tested: start failure with the voltage collapsing', pts: 15, check: (s) => s.el.edg.starts.some((r) => r.h === 'batt' && !r.ok) },
      { text: 'Started with the hydraulic starter and run under load on the emergency switchboard for five minutes', pts: 20, check: (s) => s.el.edg.starts.some((r) => r.h === 'hyd' && r.ok) && (s.scn.load || 0) >= 300 },
      { text: 'Starting batteries renewed under a permit to work', pts: 20, check: jobDone('edgbatt') },
      { text: 'Battery start after the renewal: the engine fires at the first attempt', pts: 10, check: (s) => s.scn.ok2 === 1 },
      { text: 'Left ready: stopped, AUTO STAND-BY, fuel valve open, accumulator at 180 bar or more, emergency switchboard fed from the main switchboard, no start failure', pts: 20, check: (s) => { const e = s.el.edg; return jobDone('edgbatt')(s) && e.phase === 'stop' && !!e.auto && !e.fail && !e.air && !!s.v.edgFuel && e.acc >= 180 && s.el.esb.src === 'msb' && !!s.el.tie; } },
    ],
  },
  {
    id: 'incburn', title: '50. At sea: prepare the waste oil and burn it', level: 'Operational', ic: 'sea', minutes: 120,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · MARPOL Annex I and VI',
    brief: 'Sea passage, far from land. The sludge tank is nearly two thirds full and the waste oil tank of the incinerator is almost empty. Pump at least 0.4 m³ of sludge over, prepare it (heat it, let the water settle, drain the water, homogenise what is left) and burn at least 20 litres with the furnace in its working range. Stop the incinerator properly and enter the transfer, the water drained and the incineration in the Oil Record Book. The engineer of the last watch remarked that the waste oil tank "makes water".',
    hints: [
      'Page "Incinerator". Sludge pump and the valve "To the tank": stop before the high level alarm at 950 litres.',
      'Fresh sludge is nearly one third water. Warm and standing still it separates within some twenty minutes; cold it takes hours. Leave the mill pump stopped while it settles.',
      'Drain until the sight glass shows oil, not longer: what you drain goes to the bilge holding tank and through the 15 ppm equipment later.',
      'Before burning start the mill pump. A water layer with the mill pump stopped reaches the burner in one piece and puts the flame out.',
      'START, heat up on the primary burner, dosing pump on above 650 °C. Working range 850 to 1150 °C; the dosing pump can be set between 10 and 60 l/h.',
      'Stop the dosing pump, press STOP and leave the fan to the sequence: it runs until the furnace is below 180 °C.',
      'Oil Record Book: note the time and the tank contents before and after each operation. Three entries: C 12.2 transfer, C 12.2 water drained, C 12.3 incinerated.',
      'A tank whose level rises while nothing is pumped in is getting water from somewhere.',
    ],
    setup: (sim) => { const s = sim.s, w = s.wst.inc.wo; s.fo.sludge = 6.2; w.vol = 0.12; w.em = 0.006; w.fw = 0; w.t = 88; sim.fault('inc_water', 0.5); },
    tick: (sim) => {
      const s = sim.s, inc = s.wst.inc, c = s.scn;
      if (c.b0 === undefined) { c.b0 = inc.burned; c.tr0 = inc.trIn; c.dr0 = inc.drained; c.do0 = inc.drOil; c.bl = inc.burned; c.good = 0; }
      const d = inc.burned - c.bl; c.bl = inc.burned;
      if (inc.rate > 0) {
        if (c.fT === undefined) { c.fT = inc.wo.t; c.fM = s.m.incm.on ? 1 : 0; }
        if (!s.m.incm.on) c.noMill = 1;
        if (inc.tFur >= 850 && inc.tFur <= 1150) c.good += d;
      }
      if (inc.trip) c.trip = 1;
      if (inc.wo.vol > 0.95) c.lh = 1;
    },
    diag: ['inc_water'],
    tasks: [
      { text: 'At least 0.4 m³ of sludge pumped to the waste oil tank without a high level alarm; pump stopped and valve shut afterwards', pts: 15, check: (s) => s.wst.inc.trIn - (s.scn.tr0 || 0) >= 0.4 && !s.scn.lh && !s.m.slp.on && !s.v.slInc },
      { text: 'Water drained from the waste oil tank: at least 80 litres, less than 5 litres of oil with it, drain shut', pts: 15, check: (s) => s.scn.dr0 !== undefined && s.wst.inc.drained - s.scn.dr0 >= 0.08 && s.wst.inc.drOil - s.scn.do0 < 0.005 && !s.v.incDrain },
      { text: 'First sludge fed with the tank at 85 °C or more and the mill pump running', pts: 15, check: (s) => s.scn.fT >= 85 && s.scn.fM === 1 },
      { text: 'At least 20 litres of sludge burned with the furnace between 850 and 1150 °C', pts: 20, check: (s) => (s.scn.good || 0) >= 0.02 },
      { text: 'No trip of the incinerator and no feeding with the mill pump stopped', pts: 10, check: (s) => (s.scn.good || 0) >= 0.005 && !s.scn.trip && !s.scn.noMill },
      { text: 'Incinerator stopped and cooled down on its fan (the fan stopped by the sequence)', pts: 10, check: (s) => (s.scn.good || 0) >= 0.02 && s.wst.inc.ph === 'off' && !s.m.incf.on && !s.wst.inc.trip && !s.wst.inc.hot },
      { text: 'Oil Record Book: transfer to the waste oil tank, water drained and incineration entered with the right times and quantities, no wrong entry left standing', pts: 15, check: orbOk('wo', 'drain', 'inc') },
    ],
  },
  {
    id: 'sewupset', title: '51. At sea: the sewage plant upset', level: 'Operational', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · MARPOL Annex IV',
    brief: 'Sea passage. The crew complain about a smell near the sewage plant and the effluent in the sight glass is grey. The plant is nearly full: in about twenty minutes the discharge pump will start by itself and pump overboard. Find out what the effluent is like, keep effluent above the limits on board, find the cause, repair it under a permit to work and bring the plant back into service. Report the cause on the Assessment page.',
    hints: [
      'Page "Sewage treatment plant". TAKE A SAMPLE gives what the test kit shows: values above their limit are red.',
      'While the effluent is above the limits: overboard valve shut, discharge to the holding tank open. The pump may stay in AUTO.',
      'Low oxygen in the aeration chamber: too little air. Compare the blower pressure with its normal 0.30 bar.',
      'High oxygen with a bad effluent would point to a dead culture, no flow in the sight glass of the sludge return to the air lift.',
      'For the work on the diffusers the blower is stopped, isolated and locked off; the job is on the Maintenance page.',
      'After the repair: isolation removed, blower started, a new sample. The culture needs hours to recover: the effluent stays on board until a sample is within the limits.',
    ],
    setup: (sim) => { const s = sim.s, w = s.wst, p = w.stp; sim.fault('sew_diff', 0.9); w.bio = 0.78; p.o2 = 1.1; p.cl = 0; w.sew = 2.77; },
    tick: (sim) => {
      const s = sim.s, w = s.wst, p = w.stp, c = s.scn;
      if (c.n0 === undefined) { c.n0 = p.nSmp; c.nl = p.nSmp; c.b0 = w.sewBad; c.h0 = p.toHold; }
      if (p.nSmp > c.nl) { c.nl = p.nSmp; if (!s.f.sew_diff && s.m.sewb.on) c.after = 1; }
    },
    diag: ['sew_diff'],
    tasks: [
      { text: 'Sample of the effluent taken within the first ten minutes', pts: 10, from: 0, within: 600, check: (s) => s.wst.stp.nSmp > s.scn.n0 },
      { text: 'Nothing above the limits overboard: at least 0.3 m³ pumped to the holding tank instead', pts: 20, check: (s) => s.scn.b0 !== undefined && s.wst.sewBad - s.scn.b0 < 0.005 && s.wst.stp.toHold - s.scn.h0 >= 0.3 },
      { text: 'Aeration diffusers cleaned under a permit to work', pts: 25, check: (s) => !s.f.sew_diff && s.mt.hist.some((r) => r.id === 'sewdiff' && r.res === 'done') },
      { text: 'Blower back in service: isolation removed, pressure normal, sludge return flowing', pts: 15, check: (s) => !s.f.sew_diff && s.m.sewb.on && !s.m.sewb.iso && s.wst.stp.pBlow < 0.35 && !!s.wst.stp.ret },
      { text: 'Sample taken after the repair with the blower running', pts: 10, check: (s) => !!s.scn.after },
      { text: 'At the end: dosing pump running, discharge pump in AUTO, overboard valve shut as long as the effluent is above the limits', pts: 20, check: (s) => !!s.scn.after && s.m.sewd.on && !!s.wst.sewAuto && (!s.wst.stp.bad || !s.v.sewOvbV) },
    ],
  },
  {
    id: 'erco2', title: '52. At sea: engine room fire, release of the CO₂ system', level: 'Management', ic: 'sea', minutes: 50,
    stcw: 'A-III/2 · emergency procedures · operation of fixed fire-extinguishing systems · A-VI/3 control of fire-fighting operations',
    brief: 'Sea passage. A fuel pipe bursts in the purifier room and the spray ignites on the heater: within seconds the fire is too large for the local water mist, and nobody can enter with a hose. The master decides to use the fixed CO₂ system and stops the ship. You are in charge of the engine room side: get everybody out and counted, stop the engine, cut off fuel and air, close the space completely, release the gas, cool the boundaries and keep the space shut. The gas only smothers the flames: what is hot stays hot, and any air that still gets in brings the fire back.',
    hints: [
      'Page "Engine room fire: detection, boundary, CO₂". The evacuation alarm first: the count at the muster station takes about two minutes and must be complete before the gas is released.',
      'Before the release: main engine stopped, quick-closing valves tripped, both engine room fans stopped, fire dampers and funnel flaps closed.',
      'Look at the indication of every damper after closing them: one that has not closed is closed by hand on deck; it takes a minute and a half.',
      'The release cabinet: opening the door sounds the alarm in the space and stops the fans; both valves open start the time delay, then the bottles discharge.',
      'After the quick-closing valves the generators stop: the emergency generator feeds the emergency fire pump for boundary cooling of the casing and the deck above.',
      'Oxygen below 15 %: the flames are out. The seat of the fire cools only slowly: do not open anything, watch the temperature and the oxygen.',
    ],
    setup: (sim) => { sim.fault('fire_damper', 1); },
    events: [
      { at: 60, run: fault('fire_er') }, { at: 63, run: (sim) => { const x = sim.s.fire; x.er = Math.max(x.er, 0.5); } },
      { at: 100, run: msg('Master: the fire is too large for a first attack. We use the CO2: I am stopping the ship, report when the engine room is shut and everybody is accounted for.') }, { at: 100, run: order(4) },
    ],
    tick: (sim) => {
      const s = sim.s, x = s.fire, c = s.scn;
      if (c.re0 === undefined) c.re0 = x.reflash;
      if (x.used && c.rel === undefined) c.rel = { mu: x.muster ? 1 : 0, cas: x.cas, shut: !s.m.erf1.on && !s.m.erf2.on && x.damp && x.flap ? 1 : 0, cut: Math.abs(s.me.rpm) < 5 && x.qcv ? 1 : 0 };
    },
    diag: ['fire_er', 'fire_damper'],
    tasks: [
      { text: 'Before the release: main engine stopped and quick-closing valves tripped', pts: 15, check: (s) => !!s.scn.rel && !!s.scn.rel.cut },
      { text: 'Before the release: both fans stopped, fire dampers and funnel flaps closed', pts: 15, check: (s) => !!s.scn.rel && !!s.scn.rel.shut },
      { text: 'Muster complete before the release, nobody in the space when the gas came', pts: 20, check: (s) => !!s.scn.rel && !!s.scn.rel.mu && s.scn.rel.cas === 0 },
      { text: 'CO₂ released within twelve minutes of the fire alarm', pts: 10, from: 60, within: 720, check: (s) => !!s.fire.used },
      { text: 'The damper that did not close found and closed by hand', pts: 15, check: (s) => !!s.fire.dHand },
      { text: 'Boundary cooling on, fed by a fire pump with pressure on the main', pts: 10, check: (s) => !!s.fire.used && !!s.fire.bc && s.fm.pDeck > 4 },
      { text: 'After 45 minutes: flames out, no re-ignition, the space still shut', pts: 15, from: 2700, check: (s) => !!s.fire.used && !s.fire.er && !!s.fire.out && s.fire.reflash === s.scn.re0 && !!s.fire.damp && !!s.fire.flap && !s.m.erf1.on && !s.m.erf2.on },
    ],
  },
  {
    id: 'erhot', title: '53. At sea in hot weather: the engine room gets too hot', level: 'Operational', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch',
    brief: 'Sea passage in hot weather: 38 °C outside air. The engine room is close to its high temperature alarm and the exhaust temperatures are higher than usual. Find out why the space gets so little air, put it right without letting the engine room overheat or fall under pressure, and leave both fans at full delivery.',
    hints: [
      'Page "Engine room ventilation and heat balance": delivery, filter differential pressure and speed of each fan, the air balance and the heat given off.',
      'A fan whose filter Δp is high delivers less: the filter mats are changed with the fan stopped, isolated and locked off.',
      'A fan that stays at LOW whatever is selected has a fault in its pole-changing contactor.',
      'While one fan is stopped the other carries the space: put it right first, so that it can run at HIGH during the second job.',
      'The turbochargers draw the engine room air: every kelvin less is denser scavenge air and lower exhaust temperatures.',
    ],
    setup: (sim) => { const s = sim.s; s.env.tAir = 38; s.env.tSea = 32; s.env.tER = 48; sim.fault('erv_filt1', 0.9); sim.fault('erv_spd', 1); },
    diag: ['erv_filt1', 'erv_spd'],
    tasks: [
      { text: 'Pole-changing contactor of No.2 fan renewed under a permit to work', pts: 20, check: (s) => !s.f.erv_spd && s.mt.hist.some((r) => r.id === 'ervspd' && r.res === 'done') },
      { text: 'Filter mats of No.1 fan changed under a permit to work', pts: 25, check: (s) => !s.f.erv_filt1 && s.mt.hist.some((r) => r.id === 'ervfilt1' && r.res === 'done') },
      { text: 'Both fans running at HIGH, isolations removed', pts: 15, check: (s) => s.m.erf1.on && s.m.erf2.on && !s.m.erf1.iso && !s.m.erf2.iso && s.erv.spd[0] === 1 && s.erv.spd[1] === 1 && !s.f.erv_spd },
      { text: 'At the end: engine room below 48 °C', pts: 15, from: 4800, check: (s) => s.env.tER < 48 },
      { text: 'Engine room never above 54 °C', pts: 15, maintain: true, check: (s) => s.env.tER < 54 },
      { text: 'While one fan is stopped, the other runs at HIGH', pts: 10, maintain: true, check: (s) => (s.m.erf1.on || (s.m.erf2.on && s.erv.spd[1] === 1)) && (s.m.erf2.on || (s.m.erf1.on && s.erv.spd[0] === 1)) },
    ],
  },
  {
    id: 'blgwell', title: '54. At sea: a bilge well that fills and a pump that does not lift', level: 'Operational', ic: 'sea', minutes: 100,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping systems and their control systems · MARPOL Annex I',
    brief: 'Sea passage, morning round. The aft starboard bilge well is far fuller than it should be, yet there has been no high level alarm. The previous watch says the bilge pump "does not lift any more". Pump the well down to the holding tank, find out where the water comes from and why the pump does not lift, and put it all right. Nothing goes overboard except through the separator.',
    hints: [
      'Page "Bilge & OWS": delivery and suction vacuum of the bilge pump, and the fill rate of each well while it is not pumped.',
      'A piston pump with an open suction to an empty well draws air: it lifts nothing from the other wells. Open only the well that is pumped.',
      'High vacuum with little delivery: the strainer (mud box) of that well is clogged. It is cleaned with the bilge pump stopped, isolated and locked off.',
      'A fill rate of several hundred litres an hour has a source: a pump gland, a pipe, a seal. Change over to the other pump and watch the rate.',
      'A well that reaches the tank top without an alarm has a level switch that does not work.',
    ],
    setup: (sim) => { const s = sim.s, b = s.blg; sim.fault('blg_gland', 1); sim.fault('blg_float', 1); sim.fault('blg_str3', 0.9); b.wAftS = 1.9; b.wFwd = 0.02; b.rate[2] = 0.6; s.v.blgFwd = 1; },
    tick: (sim) => { const s = sim.s, c = s.scn; if (c.e0 === undefined) { c.e0 = s.blg.ovbEmerg || 0; } },
    diag: ['blg_gland', 'blg_float', 'blg_str3'],
    tasks: [
      { text: 'Suction of the empty forward well shut', pts: 10, from: 0, within: 900, check: (s) => !s.v.blgFwd },
      { text: 'Aft starboard well pumped down below 0.5 m³', pts: 15, check: (s) => s.blg.wAftS < 0.5 },
      { text: 'Strainer of the aft starboard well cleaned under a permit to work', pts: 20, check: (s) => !s.f.blg_str3 && s.mt.hist.some((r) => r.id === 'blgstr3' && r.res === 'done') },
      { text: 'Leak found: No.2 sea water pump in service, the gland of No.1 repacked', pts: 20, check: (s) => !s.f.blg_gland && s.mt.hist.some((r) => r.id === 'blggland' && r.res === 'done') },
      { text: 'Level switch of the aft starboard well renewed', pts: 15, check: (s) => !s.f.blg_float && s.mt.hist.some((r) => r.id === 'blgfloat' && r.res === 'done') },
      { text: 'Water never above the tank top', pts: 10, maintain: true, check: (s) => !(s.blg.flood > 0) },
      { text: 'Nothing pumped overboard by the emergency suction', pts: 10, maintain: true, check: (s) => !s.v.blgEmerg && (s.blg.ovbEmerg || 0) <= (s.scn.e0 || 0) },
    ],
  },
  {
    id: 'hcstart', title: '55. In port: starting the cargo hydraulic power packs', level: 'Operational', ic: 'inport', minutes: 90,
    stcw: 'A-III/1 · operate electrical, electronic and control systems · operate generators and distribution systems · A-III/6 · operate generators and distribution systems',
    brief: 'Alongside the discharge berth, one generator on line. The cargo control room will soon ask for both cargo hydraulic power packs, 280 kW each, for the deepwell pumps. Yesterday the duty electrician wrote "lights dim badly when No.1 pack starts" in the log. Get both packs running without disturbing the switchboard, find out what is wrong and put it right.',
    hints: [
      'Page "Motor starting & heavy consumers": state of each large motor, the record of the last start, the heavy consumer start request.',
      'A pack is a heavy consumer: the power management should hold its start until the generators on line can spare its power, and start the stand-by generator first. Does it?',
      'A star-delta starter draws about twice the rated current; a direct start about six times. The record of the last start shows which it was.',
      'A transient dip of more than about 15 % upsets other consumers: lights, contactors, electronic controls.',
      'A starter is repaired with the motor stopped, isolated and locked off.',
    ],
    setup: (sim) => { const s = sim.s; sim.fault('ms_yd1', 1); sim.fault('pms_hc', 1); if (s.el.ms) s.el.ms.vLow = 1; },
    tick: (sim) => { const s = sim.s, c = s.scn; if (c.first === undefined && (s.m.chp1.on || s.m.chp2.on)) c.first = s.el.gen.filter((g) => g.cb).length; },
    events: [{ at: 120, run: msg('Cargo control room: terminal ready. Start both cargo hydraulic power packs for the discharge, please.') }],
    diag: ['ms_yd1', 'pms_hc'],
    tasks: [
      { text: 'Second generator on line before the first power pack is started', pts: 15, check: (s) => (s.scn.first || 0) >= 2 },
      { text: 'Star contactor of No.1 power pack renewed under a permit to work', pts: 20, check: (s) => !s.f.ms_yd1 && s.mt.hist.some((r) => r.id === 'msyd1' && r.res === 'done') },
      { text: 'Heavy consumer start interlock of the power management repaired', pts: 15, check: (s) => !s.f.pms_hc && s.mt.hist.some((r) => r.id === 'pmshc' && r.res === 'done') },
      { text: 'Both power packs running, each last started in star-delta', pts: 20, from: 120, check: (s) => s.m.chp1.on && s.m.chp2.on && s.m.chp1.sm === 1 && s.m.chp2.sm === 1 },
      { text: 'Busbar voltage never below 85 % (a dip of at most 15 %)', pts: 15, maintain: true, check: (s) => !(s.el.ms && s.el.ms.vLow < 0.85) },
      { text: 'No preferential trip of non-essential consumers', pts: 15, maintain: true, check: (s) => s.el.ne1 && s.el.ne2 },
    ],
  },
  {
    id: 'btarr', title: '56. Arrival: the bow thruster and the power management', level: 'Operational', ic: 'standby', minutes: 40,
    stcw: 'A-III/1 · operate generators and distribution systems · operate electrical, electronic and control systems · A-III/2 · manage the operation of electrical and electronic control equipment · A-III/6 · operate generators and distribution systems',
    brief: 'Stand-by for arrival, main engine stopped, waiting for the pilot. Two generators on line, the third on stand-by. The bridge will use the bow thruster (1000 kW) for berthing in about twenty minutes, and the mooring stations will need the deck hydraulics. Make the thruster ready, see that the switchboard can carry it whatever happens, and deal with what goes wrong.',
    hints: [
      'Page "Bow thruster": start interlocks, the load limitation and reserve of the power management, the generators on line. The bridge has its own thruster panel.',
      'The thruster starts only with its hydraulic pump running and the pitch at zero; the power management releases the start when the sets on line can spare its full power.',
      'Alarm "PMS: bow thruster load limitation not available": the thruster can then take more than the sets on line can carry, and the power management no longer keeps its reserve: it may stop a set the thruster needs.',
      'With one set lost while the thruster pushes, can the others carry the load? Minimum number of generators on line: page "Main switchboard".',
      'A tripped generator: find the cause, reset, start and put it back on line (or in AUTO for the power management).',
    ],
    setup: (sim) => { const s = sim.s; sim.fault('pms_btlim', 1); s.sg.src = 'hand'; s.sg.helm = 0; s.bt.cmd = 0; },
    tick: (sim) => { const s = sim.s; if (s.bt.ready) s.scn.btUsed = 1; },
    events: [
      { at: 60, run: msg('Bridge: pilot boarding in twenty minutes. Make the bow thruster ready, please. We will use it for berthing.') },
      { at: 300, run: (sim) => { sim.set('deck.op', 'anchor', null); sim.log('BRIDGE Chief officer: stations manned fore and aft, anchors cleared away. Both deck hydraulic pumps, please.', 'msg'); } },
      { at: 1200, run: (sim) => { const s = sim.s; if (s.m.bt.on) { s.bt.cmd = 0.5; sim.log('BRIDGE Bow thruster stbd 50', 'bridge'); } else sim.log('BRIDGE Bridge: the bow thruster is not running! We need it now.', 'msg'); } },
      { at: 1230, run: (sim) => { const s = sim.s, g = s.el.gen; const i = g[1].cb ? 1 : [2, 0].find((k) => g[k].cb); if (i === undefined) return; s.scn.tripI = i; g[i].trip = 'Engine shut-down (fault)'; sim.log(`EVENT  DG${i + 1} shut down by its safety system (fault since cleared)`, 'alarm'); } },
      { at: 1320, run: (sim) => { const s = sim.s; if (s.m.bt.on) { s.bt.cmd = -0.7; sim.log('BRIDGE Bow thruster port 70', 'bridge'); } } },
      { at: 1500, run: (sim) => { const s = sim.s; s.bt.cmd = 0; sim.set('deck.op', 'idle', null); sim.log('BRIDGE Bow thruster zero. All fast fore and aft: thruster and deck machinery no longer required.', 'msg'); } },
    ],
    diag: ['pms_btlim'],
    tasks: [
      { text: 'Bow thruster ready before the bridge needs it (20 minutes)', pts: 15, from: 0, within: 1200, check: (s) => s.bt.ready },
      { text: 'Both deck hydraulic pumps running within 5 minutes of the request', pts: 10, from: 300, within: 300, check: (s) => s.m.dhp1.on && s.m.dhp2.on },
      { text: 'Load limitation of the power management repaired', pts: 15, check: (s) => !s.f.pms_btlim && s.mt.hist.some((r) => r.id === 'pmsbtlim' && r.res === 'done') },
      { text: 'While the thruster runs without its load limitation, three generators on line (one set may be lost)', pts: 15, maintain: true, check: (s) => !s.m.bt.on || s.bt.pmsOk || s.el.gen.filter((g) => g.cb).length >= 3 },
      { text: 'No black-out and no preferential trip during the arrival', pts: 20, maintain: true, check: (s) => s.el.bus.live && s.el.ne1 && s.el.ne2 },
      { text: 'Tripped generator reset and back on line within 10 minutes', pts: 15, from: 1230, within: 600, check: (s) => s.scn.tripI !== undefined && !!s.el.gen[s.scn.tripI].cb && !s.el.gen[s.scn.tripI].trip },
      { text: 'Thruster and its hydraulic pump stopped when no longer required', pts: 10, from: 1500, within: 600, check: (s) => !!s.scn.btUsed && !s.m.bt.on && !s.m.btp.on && s.el.bus.live },
    ],
  },
  {
    id: 'wmdg', title: '57. Unattended machinery space at night: fire on a generator engine', level: 'Operational / Management', ic: 'sea', minutes: 30,
    stcw: 'A-III/1 · maintain a safe engineering watch · respond to emergencies · operate generators and distribution systems · A-III/2 · maintain the operational condition of fire-fighting systems · detect and identify the cause of machinery malfunctions',
    brief: 'Night at sea. The machinery space is unattended (UMS) and the local water mist release is in AUTOMATIC. Generator engine 1 carries the switchboard, 2 and 3 are on stand-by. You are the duty engineer called by the alarms. Deal with what you find: the fire, the electrical supply and the local water mist system. Keep the switchboard supplied, and do not use the CO₂ system if the fire can be fought without it.',
    hints: [
      'Page "Local water mist": the flame and smoke detector of every section, the state of each section valve, the pump unit. A section is released when both of its detectors are in alarm.',
      'Released, but the section valve stays shut (alarm "section valve not open"): open it with its lever at the valve (OPEN / SHUT). The mist works only on a small fire: do it at once.',
      'Cut the fuel at its source: the burning engine feeds the fire through its own fuel pump. Put a stand-by generator on the switchboard first, then stop generator engine 1 and take it out of the automatic start of the power management (MANUAL) so that it is not started again.',
      'Keep the mist on until the seat of the fire has cooled. Then stop the section, shut the lever, stop the main pump and see the system back in AUTOMATIC with its stand-by pressure.',
    ],
    setup: (sim) => { const s = sim.s; s.watch.ums = 1; s.wm.auto = 1; sim.fault('wm_sv1', 1); },
    events: [
      { at: 120, run: fault('fire_dg') },
      { at: 160, run: msg('Bridge: fire alarm on the bridge panel, engine room generator flat. Duty engineer, report please.') },
      { at: 600, run: (sim) => { const x = sim.s.fire; sim.log(`BRIDGE Master: ${x.out ? 'good. Keep a watch on the seat and report when the plant is back to normal.' : 'the fire is not out. Muster the crew; prepare the CO2 system, but do not release without my order.'}`, 'msg'); } },
    ],
    diag: ['wm_sv1'],
    tasks: [
      { text: 'Generator engine 1 section discharging within 2 minutes of the fire (section valve opened by its lever)', pts: 20, from: 120, within: 120, check: (s) => s.wm.open.dg1 > 0.9 && s.wm.q.dg1 > 5 },
      { text: 'Fire put out', pts: 20, from: 120, check: (s) => s.fire.out === 1 && !s.f.fire_dg },
      { text: 'Generator engine 1 stopped and out of the automatic start within 10 minutes', pts: 10, from: 120, within: 600, check: (s) => s.el.gen[0].phase === 'stop' && s.el.gen[0].mode !== 'auto' },
      { text: 'No black-out: the switchboard supplied throughout', pts: 15, maintain: true, check: (s) => s.el.bus.live },
      { text: 'CO₂ system not released', pts: 10, maintain: true, check: (s) => !s.fire.used && !s.fire.dis },
      { text: 'Mist kept on until the seat had cooled: no re-ignition', pts: 10, from: 1500, check: (s) => s.fire.out === 1 && !s.fire.reflash },
      { text: 'Local water mist back in stand-by: sections shut, main pump stopped, AUTOMATIC, stand-by pressure', pts: 10, from: 600, check: (s) => s.fire.out === 1 && SECTIONS.every((c) => !s.wm.rel[c.id] && !s.wm.hand[c.id]) && !s.m.wmp.on && !!s.wm.auto && s.wm.p >= 20 },
    ],
  },
  {
    id: 'deballast', title: '58. De-ballasting through the treatment plant: stripping and the D-2 standard', level: 'Operational / Management', ic: 'inport', minutes: 300,
    stcw: 'A-III/1 · operate pumping systems · A-III/2 · ballast operations · BWM Convention regulation D-2 and the Ballast Water Record Book',
    brief: 'Alongside, loading cargo. No.1 wing tanks hold 800 m³ each of coastal ballast; the chief officer wants them empty and stripped for the cargo, the ship upright and not more than 3 m by the stern. The port requires the discharge to meet regulation D-2: fewer than 10 organisms of 50 µm and more per m³. Discharge through the treatment plant; strip what the pumps leave with the eductor on the fire main. Use time acceleration while the tanks empty.',
    hints: [
      'Treatment plant first: lamps on, READY after about two minutes. Line-up for the discharge: tank suction and overboard open, sea suction and "to tanks" shut, by-pass shut; the two No.1 tank valves, then the pumps.',
      'A ballast pump that draws air is air-bound and gives nothing: stop it. A trim by the stern (aft peak) brings the water to the bellmouths at the aft end of the tanks; what is left goes out with the eductor: fire pump running, driving water and eductor suction open. Lamps off while no water passes the reactor: without flow it heats up and trips.',
      'She has a small list to port, and it grows while the tanks are half empty: their free surfaces take stability away. A few tens of cubic metres from No.2 port, pumped out with the rest, bring her upright; watch the list, it turns quickly.',
      'A UV lamp fails: the intensity falls and the controller holds the flow at what the dose allows. Renew the lamp (the plant stopped for the job) or carry on at the lower flow; never the by-pass.',
      'Page "Ballast water treatment plant": the organisms in each tank and after the reactor, what the discharge has carried, the log of the operation for the Ballast Water Record Book.',
    ],
    setup: (sim) => { const s = sim.s, b = s.bal; b.cargo = 0.3; for (const [id, v, c] of [['w1p', 800, 60], ['w1s', 800, 60], ['w2p', 300, 5], ['w2s', 300, 5], ['apt', 120, 5], ['fpt', 60, 5]]) { b.t[id] = v; b.c[id] = c; b.u[id] = 0.86; b.ex[id] = 0; } b.treated = 0; b.untreated = 0; b.ovbBad = 0; b.dis = { vol: 0, org: 0 }; b.cDis = 0; b.ops = []; b.op = 0; b.airT = 0; },
    events: [
      { at: 20, run: msg('Chief officer: No.1 wing tanks empty and stripped for the cargo, please. Keep her upright and not more than 3 m by the stern. The port wants D-2 on the discharge.') },
      { at: 2400, run: fault('bwts_lamp') },
      { at: 2460, run: msg('Chief officer: there is an alarm from your treatment plant. Are we still discharging within the rules?') },
    ],
    diag: ['bwts_lamp'],
    tasks: [
      { text: 'Treatment plant READY before the discharge began', pts: 10, check: (s) => !!s.bal.ready && s.bal.dis.vol < 10 },
      { text: 'Discharging through the plant with a pump running, by-pass shut', pts: 10, check: (s) => s.bal.dir < 0 && s.bal.flow > 300 && !s.v.balByp },
      { text: 'No.1 wing tanks pumped down below 160 m³ each', pts: 20, check: (s) => s.bal.t.w1p < 160 && s.bal.t.w1s < 160 },
      { text: 'Stripped with the eductor: both below 15 m³', pts: 15, check: (s) => s.bal.t.w1p < 15 && s.bal.t.w1s < 15 },
      { text: 'Nothing discharged untreated (less than 20 m³ by-passed or below the dose)', pts: 15, maintain: true, check: (s) => s.bal.ovbBad < 20 },
      { text: 'Discharge within regulation D-2: fewer than 10 organisms per m³ over the operation', pts: 10, check: (s) => s.bal.t.w1p < 15 && s.bal.t.w1s < 15 && s.bal.dis.vol > 1200 && s.bal.cDis < 10 },
      { text: 'Pumps not run air-bound for more than 3 minutes', pts: 5, maintain: true, check: (s) => s.bal.airT < 180 },
      { text: 'List within 1.5 degrees, trim not more than 3 m by the stern', pts: 10, maintain: true, check: (s) => Math.abs(s.bal.heel) < 1.5 && s.bal.trim <= 3 },
      { text: 'Secured: pumps stopped, eductor and overboard shut, plant stopped and flushed', pts: 5, check: (s) => s.bal.t.w1p < 15 && s.bal.t.w1s < 15 && !s.m.bap1.on && !s.m.bap2.on && !s.v.balEdr && !s.v.balOvb && !s.m.bwts.on && s.bal.flushed === 1 && s.bal.treated > 100 },
    ],
  },
  {
    id: 'chydis', title: '59. Cargo discharge: the hydraulic power packs under full load', level: 'Operational / Management', ic: 'inport', minutes: 150,
    stcw: 'A-III/1 · operate pumping systems and associated control systems · operate generators and distribution systems · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Alongside, loaded, cargo tanks inerted and the inert gas generator ready to start. The cargo control room will discharge at 2800 m³/h in twenty minutes: both hydraulic power packs are needed, with the power for them and sea water to their oil cooler, and inert gas on the deck main before the pumps start. During the discharge a pipe of the hydraulic ring main springs a leak on deck.',
    hints: [
      'Power first: a pack takes up to 310 kW and the power management holds its start until the sets on line can spare it. Two generators on the switchboard before the first pack.',
      'Sea water to the oil cooler before the packs take load: at full load the oil reaches its alarm within twenty minutes without it.',
      'Inert gas: the cargo pumps stop by themselves at low-low tank pressure. Start the generator, oxygen below 5 %, gas on the deck main (page "Inert gas & cargo discharge") before the cargo control room starts.',
      'The oil tank level falls while the packs run: a leak on the deck piping. Tell the cargo control room, stop the packs before the low-low level stops them for you, report the fault and renew the pipe (both packs stopped for the job); then resume.',
    ],
    setup: (sim) => { const s = sim.s; s.bal.cargo = 1; s.chy.lvl = 0.85; s.chy.tOil = 35; s.chy.trip = ''; s.env.cargoRate = 0; },
    events: [
      { at: 20, run: msg('Cargo control room: discharge at 2800 m³/h in twenty minutes. Both hydraulic power packs and inert gas on the deck main, please.') },
      { at: 1200, run: (sim) => { sim.set('env.cargoRate', 2800, 'Cargo discharge rate requested'); sim.log('BRIDGE Cargo control room: cargo pumps started, 2800 m³/h.', 'msg'); } },
      { at: 2400, run: fault('ch_leak') },
      { at: 3900, run: msg('Deck watch: hydraulic oil on deck near the manifold, port side!') },
    ],
    diag: ['ch_leak'],
    tasks: [
      { text: 'Both power packs running within 15 minutes of the request', pts: 10, from: 20, within: 900, check: (s) => !!s.m.chp1.on && !!s.m.chp2.on },
      { text: 'Sea water on the oil cooler before the pumps started', pts: 10, within: 1200, check: (s) => !!s.v.chCool },
      { text: 'Inert gas on the deck main, oxygen below 5 %, before the pumps started', pts: 10, within: 1200, check: (s) => !!s.igg.toDeck && s.igg.o2 <= 5 },
      { text: 'Discharge at the rate requested: 2700 m³/h reached', pts: 15, from: 1200, check: (s) => s.cargo.rate > 2700 },
      { text: 'Oil temperature kept below 65 °C', pts: 10, maintain: true, check: (s) => s.chy.tOil < 65 },
      { text: 'No black-out', pts: 10, maintain: true, check: (s) => !!s.el.bus.live },
      { text: 'Packs stopped by the watch, not by the low-low level', pts: 10, maintain: true, check: (s) => !s.chy.trip },
      { text: 'Leak reported', pts: 10, from: 2400, check: (s) => s.scn.reports.some((r) => r.id === 'ch_leak' && r.ok) },
      { text: 'Pipe renewed and the discharge resumed at the rate requested', pts: 15, from: 2400, check: (s) => !s.f.ch_leak && s.cargo.rate > 2700 && s.chy.lvl > 0.8 },
    ],
  },
  {
    id: 'chheat', title: '60. Cargo heating at sea in winter: the steam balance and a leaking coil', level: 'Management', ic: 'sea', minutes: 90,
    stcw: 'A-III/2 · manage the operation of propulsion plant and auxiliary machinery · detect and identify the cause of machinery malfunctions · A-III/1 · operate steam boilers and associated systems',
    brief: 'Full away at sea in winter, sea water 4 °C, the cargo at 44 °C. The cargo control room asks for heating on all six tanks. Supply the steam and keep the boiler and the condensate system in order: the heating is the largest steam consumer on board. Later a heating coil starts to leak.',
    hints: [
      'Line up: cargo heating steam valve open, then the coil of each tank (page "Cargo hydraulic power & cargo heating"). About two tonnes of steam an hour: the exhaust gas economiser alone cannot carry it, the oil-fired boiler must come in (burner in AUTO, fuel and feed in order).',
      'Watch the hotwell: the condensate comes back from the coils; make-up, level and temperature.',
      'Oil in the condensate: a heating coil leaks cargo into it. Shut the coils one tank at a time and watch the oil content; keep the leaking coil shut, report it, drain the contaminated condensate if needed and keep the other five tanks in steam.',
    ],
    setup: (sim) => { const s = sim.s; s.env.tSea = 4; s.env.tAir = 0; for (const t of CH.tanks) { s.chy.tC[t.id] = 44; s.chy.coil[t.id] = 0; } s.v.stmCargo = 0; s.chy.tSet = 44; },
    events: [
      { at: 30, run: msg('Cargo control room: keep the cargo at 44 °C, heating on all six tanks please. Sea water is 4 °C.') },
      { at: 2400, run: fault('ch_coil2s') },
    ],
    diag: ['ch_coil2s'],
    tasks: [
      { text: 'All six coils in steam within 15 minutes of the request', pts: 15, from: 30, within: 900, check: (s) => !!s.v.stmCargo && CH.tanks.every((t) => s.chy.coil[t.id]) && s.chy.qHeat > 900e3 },
      { text: 'Boiler pressure kept above 5.5 bar', pts: 15, maintain: true, check: (s) => s.stm.p > 5.5 },
      { text: 'Hotwell level kept between 20 and 90 %', pts: 10, maintain: true, check: (s) => s.stm.hw.level > 0.2 && s.stm.hw.level < 0.9 },
      { text: 'Leaking coil found: COT 2S isolated within 20 minutes of the oil alarm, the other five tanks kept in steam', pts: 20, from: 2400, within: 1380, check: (s) => !s.chy.coil['2s'] && CH.tanks.filter((t) => t.id !== '2s').every((t) => s.chy.coil[t.id]) && !!s.v.stmCargo },
      { text: 'Fault reported', pts: 10, from: 2400, check: (s) => s.scn.reports.some((r) => r.id === 'ch_coil2s' && r.ok) },
      { text: 'Oil in the condensate back below 10 ppm with the heating on', pts: 15, from: 2400, check: (s) => s.stm.oilCont < 10 && s.chy.qHeat > 700e3 && !s.chy.coil['2s'] },
      { text: 'Heating kept on the five sound tanks to the end', pts: 15, from: 4800, check: (s) => s.chy.qHeat > 700e3 },
    ],
  },
  {
    id: 'anchoring', title: '61. Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power', level: 'Operational / Management', ic: 'standby', minutes: 90,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions',
    brief: 'Arrived off the port, waiting for the berth; the bridge will anchor in 40 m of water. The deck asks for the hydraulic power for the windlass. The wind rises during the afternoon; later the bridge wants to heave up and move. Keep the power pack in order and find out why the windlass cannot break the anchor out.',
    hints: [
      'Deck hydraulic pumps on the switchboard before the stations are manned; both pumps for heaving (with one the chain comes in at three quarters of the speed). The oil is cooled by the LT fresh water system.',
      'Page "Deck machinery": chain out against the scope the wind needs, the pull at the gypsy and the pressure it takes. Dragging is the bridge\'s business – paying out more chain – but the alarm reaches the engine room too.',
      'Heaving up: the windlass stalls with the flow going over the relief valve when the pull is above what the motor gives. Stalled far below 54 t: the relief valve is set low. Report it; stop the pumps and have it reset (half an hour); then heave again.',
      'A stalled windlass heats the oil through the relief valve: watch the temperature; the pumps stop at 75 °C.',
    ],
    setup: (sim) => { const s = sim.s; s.env.inPort = 0; s.env.depth = 40; s.env.weather = 0.3; s.deck.op = 'idle'; s.deck.wl.ord = 'hold'; s.deck.wl.out = 0; s.deck.wl.home = 1; s.deck.tank = 0.85; s.deck.tOil = 36; sim.fault('dh_relief', 1); },
    events: [
      { at: 60, run: (sim) => { sim.set('deck.op', 'anchor', null); sim.log('BRIDGE Chief officer: stations forward, anchors cleared away. Hydraulic power for the windlass, please.', 'msg'); } },
      { at: 420, run: (sim) => { sim.set('deck.wl.target', 4 * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', null); sim.log('BRIDGE Bridge: let go port anchor, four shackles in the water.', 'msg'); } },
      { at: 1200, run: (sim) => { sim.s.env.weather = 0.8; sim.log('BRIDGE Bridge: wind freshening from the north-west, force 7 now.', 'msg'); } },
      { at: 1500, run: (sim) => { if (sim.s.deck.wl.drag) { sim.set('deck.wl.target', 7 * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', null); sim.log('BRIDGE Bridge: we are dragging - paying out to seven shackles.', 'msg'); } } },
      { at: 2400, run: (sim) => { sim.set('deck.wl.ord', 'heave', null); sim.log('BRIDGE Bridge: the berth is free - heave up, both pumps please; we leave as soon as the anchor is aweigh.', 'msg'); } },
    ],
    diag: ['dh_relief'],
    tasks: [
      { text: 'A deck hydraulic pump running within 5 minutes of the request', pts: 10, from: 60, within: 300, check: (s) => !!s.m.dhp1.on || !!s.m.dhp2.on },
      { text: 'Both pumps running for the heaving', pts: 10, from: 2400, within: 600, check: (s) => !!s.m.dhp1.on && !!s.m.dhp2.on },
      { text: 'No black-out', pts: 10, maintain: true, check: (s) => !!s.el.bus.live },
      { text: 'Oil temperature kept below 65 °C', pts: 10, maintain: true, check: (s) => s.deck.tOil < 65 },
      { text: 'Pumps never stopped by a trip', pts: 10, maintain: true, check: (s) => !s.deck.trip },
      { text: 'Relief valve set low: reported', pts: 15, from: 2400, check: (s) => s.scn.reports.some((r) => r.id === 'dh_relief' && r.ok) },
      { text: 'Relief valve reset', pts: 15, from: 2400, check: (s) => !s.f.dh_relief },
      { text: 'Anchor home within 50 minutes of the order to heave up', pts: 20, from: 2400, within: 3000, check: (s) => !!s.deck.wl.home && s.scn.t0 + 2400 < s.t },
    ],
  },
  {
    id: 'deckfire', title: '62. Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam system', level: 'Operational / Management', ic: 'inport', minutes: 60,
    stcw: 'A-III/1 · maintain the operational condition of fire-fighting systems · respond to emergencies · A-III/2 · maintain safety of ship and crew · operate pumping systems',
    brief: 'Alongside, discharging at 2400 m³/h with both power packs, inert gas on deck. A hose at the manifold bursts and the spill catches fire. The cargo control room pushes the emergency shut-down and the deck fights the fire with the foam monitor and applicators: the engine room gives them water, foam and power, and keeps the plant safe.',
    hints: [
      'Cargo ESD stops the cargo pumps; see that it has (page "Deck foam system"). The inert gas keeps the tanks under pressure – leave it running.',
      'Fire pumps: the main fire and general service pump at once; prime and start the emergency fire pump for the second monitor and the hoses. Engine room isolating valve and deck section valve open: the deck main must stand at 7 bar at the monitor.',
      'Foam: foam pump started, proportioner open, the ratio at 3 %; the concentrate lasts 20 minutes at the full rate. The deck opens the midships monitor and the hoses once there is foam.',
      'Keep the generators in reserve for the fire pumps and the foam pump; the packs run on destroked. After the fire: foam on until the spill has cooled, then pump stopped, proportioner shut, foam line flushed; discharge only on the terminal\'s all clear.',
    ],
    setup: (sim) => { const s = sim.s; s.bal.cargo = 0.8; s.env.cargoRate = 2400; s.foam.lvl = 1; s.foam.flushed = 1; s.foam.esd = 0; for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) s.m[id].cmd = 1; s.igg.state = 'run'; s.igg.flame = 1; s.igg.o2 = 3.5; s.igg.capSet = 0.9; s.v.igDeck = 1; s.m.chp1.cmd = 1; s.m.chp2.cmd = 1; s.v.chCool = 1; s.el.pms.minGens = 2; },
    events: [
      { at: 240, run: (sim) => { sim.fault('fire_deck', 0.6); sim.log('BRIDGE Deck: FIRE at the manifold, port side! Hose burst, the spill is burning. Emergency stations.', 'msg'); } },
      { at: 270, run: msg('Cargo control room: ESD pushed from the cargo control room – confirm the cargo pumps have stopped. Fire pumps and foam, please, as fast as you can.') },
      { at: 330, run: (sim) => { const s = sim.s; if (s.fm.qMonM < 5) sim.set('v.foamMonM', 1, 'Midships foam monitor opened by the deck'); } },
      { at: 2700, run: (sim) => { const s = sim.s; if (s.foam.fire.out || s.foam.fire.area === 0) sim.log('BRIDGE Terminal: all clear – you may resume the discharge when ready.', 'msg'); } },
    ],
    tasks: [
      { text: 'Cargo pumps stopped by the emergency shut-down within 2 minutes of the fire', pts: 15, from: 240, within: 120, check: (s) => s.foam.esd === 1 && s.cargo.rate < 50 },
      { text: 'Main fire pump running within 2 minutes', pts: 10, from: 240, within: 120, check: (s) => !!s.m.firep.on },
      { text: 'Deck main at 7 bar at the midships monitor with the monitor open', pts: 10, from: 240, within: 600, check: (s) => s.fm.qMonM > 50 && (s.fm.hM - 17.5) * 0.1006 > 6 },
      { text: 'Foam injected at the right ratio within 5 minutes of the fire', pts: 15, from: 240, within: 300, check: (s) => s.foam.inj === 1 && s.foam.ratio > 0.025 && s.foam.ratio < 0.04 },
      { text: 'Emergency fire pump primed, started and lined up as the second pump within 15 minutes', pts: 10, from: 240, within: 900, check: (s) => !!s.m.efp.on && s.fm.prime >= 1 && s.v.efpSuc > 0 && s.v.efpDis > 0 },
      { text: 'Fire put out within 10 minutes', pts: 20, from: 240, within: 600, check: (s) => s.foam.fire.out === 1 },
      { text: 'No re-ignition: foam kept on until the spill had cooled', pts: 10, maintain: true, check: (s) => !s.foam.fire.re },
      { text: 'No black-out', pts: 5, maintain: true, check: (s) => !!s.el.bus.live },
      { text: 'Inert gas kept on the deck main throughout', pts: 5, maintain: true, check: (s) => !!s.igg.toDeck || s.igg.pDeck > 1 },
    ],
  },
  {
    id: 'dgready', title: '63. Generator engines: the stand-by set not ready, a clogging LO filter and a sticking thermostat', level: 'Operational', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · manage the operation of electrical and mechanical machinery',
    brief: 'At sea on one generator with the second in AUTO as the stand-by set. The watch finds that set cold: its preheater element has burnt out and its pre-lubricating pump is worn, so the power management would pass it over in a black-out. Make the plant safe with a stand-by set that is really ready, then look after the running set: its LO filter clogs during the watch and later its cooling water thermostat sticks.',
    hints: [
      'Page "Generator engine auxiliaries": the stand-by status of every set. DG2 is below 50 °C and has no pre-lubrication pressure, so it cannot be started from the switchboard. DG3 is preheated: put it in AUTO as the stand-by set and DG2 in MANUAL, or repair DG2 under a permit (preheater element 1 h, pre-lubricating pump 1.5 h at the work rate) and keep it in AUTO.',
      'Filter differential pressure alarm on DG1 (1.5 bar): the pressure at the engine is then already close to its own alarm at 3.0 bar, so change over the duplex filter at once; the automatic stop is at 2.5 bar. Change the elements afterwards, one side at a time.',
      'Cooling water temperature of DG1 rising with its thermostat stuck: set the power management to a minimum of two generators (so that it does not stop the second set again as surplus), start the stand-by set, let it synchronise and share the load, then stop DG1 before its automatic stop at 95 °C.',
      'A black-out at sea is the worst outcome: never leave the only set on the board to trip.',
    ],
    setup: (sim) => { const s = sim.s, x = s.dga.g[1]; x.ht.tHt = 46; s.el.gen[1].tHt = 46; x.tLo = 40; s.el.gen[1].tLo = 40; s.el.gen[1].mode = 'auto'; s.el.gen[2].mode = 'manual'; sim.fault('dg_preheat2', 1); sim.fault('dg_pl2', 1); },
    events: [
      { at: 120, run: msg('Chief engineer: the PMS shows DG2 as the stand-by set. Check that it is really ready to take load - I want a warm, lubricated set behind the one we run on.') },
      { at: 1200, run: (sim) => sim.fault('dg_lofilt1', 1) },
      { at: 2100, run: (sim) => sim.fault('dg_htstat1', 0.92) },
      { at: 2700, run: msg('Chief engineer: watch the cooling water temperature of DG1. If it keeps rising, change over to the stand-by set and stop DG1 before the shut-down gets it.') },
    ],
    tasks: [
      { text: 'A ready stand-by set in AUTO within 20 minutes (DG3, or DG2 repaired), and no set left in AUTO that is not ready', pts: 20, within: 1200, check: (s) => s.el.gen.some((g, i) => g.mode === 'auto' && g.phase === 'stop' && !g.loc && !dgStandbyBlock(s, i)) && s.el.gen.every((g, i) => g.mode !== 'auto' || g.phase !== 'stop' || !dgStandbyBlock(s, i)) },
      { text: 'DG1 duplex filter changed over on its alarm and the pressure at the engine restored, within 15 minutes of the filter alarm', pts: 15, from: 1200, within: 1500, check: (s) => s.dga.g[0].side === 1 && s.el.gen[0].pLo > 3.5 },
      { text: 'A second set on the switchboard within 10 minutes of the DG1 cooling water alarm', pts: 15, from: 2100, within: 1800, check: (s) => s.el.gen.filter((g) => g.cb).length >= 2 },
      { text: 'DG1 stopped by the engineer before its automatic stop at 95 °C', pts: 20, from: 2100, within: 1500, check: (s) => (s.el.gen[0].phase === 'stop' || s.el.gen[0].phase === 'cool') && !s.el.gen[0].trip && s.el.gen.some((g, i) => i > 0 && g.cb) },
      { text: 'No black-out', pts: 20, maintain: true, check: (s) => !!s.el.bus.live },
      { text: 'No automatic stop of a generator engine', pts: 10, maintain: true, check: (s) => s.el.gen.every((g) => !g.trip) },
    ],
  },
  {
    id: 'dgfuel', title: '64. Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of oil and a hot main bearing', level: 'Operational / Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions and correct faults',
    brief: 'At sea with the generators changed over to heavy fuel from the main engine\'s circulation loop. During the watch the duplex fuel filter of the running set clogs, then its turbocharger runs short of oil, and the set that takes over develops a hot main bearing. Read the published channels, act before the automatic stops and keep the switchboard alive.',
    hints: [
      'Page "Generator engines: fuel, nozzle cooling, turbocharger, bearings". Fuel filter differential pressure alarm at 1.0 bar: change over to the clean side before the pressure after the filter reaches the alarm at 4 bar, where the injection pumps go short and the set cannot carry its load. Change the elements afterwards, one side at a time.',
      'Turbocharger oil pressure low (alarm 1.0 bar): the bearing warms within minutes (alarm 110 °C) and fails at 130 °C. Start the stand-by set, let the power management share the load, stop the set and clean the orifice under a permit.',
      'Main bearing temperature alarm (95 °C) comes minutes before the oil mist. Second set on the board first, then take the load off and stop; the crankcase is opened only after it has cooled.',
      'Never leave the only set on the switchboard to trip: a second set on the board before every stop, with the power management held at a minimum of two generators so that it does not stop the second set again as surplus.',
    ],
    setup: (sim) => { const s = sim.s; s.fo.dgSel = 1; s.el.gen[1].mode = 'auto'; s.el.gen[2].mode = 'auto'; },
    events: [
      { at: 600, run: (sim) => sim.fault('dg_ffilt1', 1) },
      { at: 1500, run: (sim) => sim.fault('dg_tcoil1', 0.8) },
      { at: 1560, run: msg('Chief engineer: DG1 turbocharger oil pressure - do not wait for the bearing. Get the stand-by set on and take DG1 off.') },
      { at: 2400, run: (sim) => { const s = sim.s; if (s.el.gen[2].cb && !s.el.gen[1].cb) sim.fault('dg_mist3', 0.6); else sim.fault('dg_mist2', 0.6); } },
    ],
    tasks: [
      { text: 'DG1 fuel filter changed over on its alarm, the pressure after the filter back above 5 bar', pts: 15, from: 600, within: 1800, check: (s) => s.dgf.g[0].side === 1 && s.dgf.g[0].pFo > 5 },
      { text: 'Second set on the switchboard within 8 minutes of the DG1 turbocharger oil alarm', pts: 15, from: 1500, within: 480, check: (s) => s.el.gen.filter((g) => g.cb).length >= 2 },
      { text: 'DG1 stopped by the engineer before the turbocharger bearing failed', pts: 20, from: 1500, within: 1500, check: (s) => s.el.gen[0].phase === 'stop' && !s.el.gen[0].trip && s.el.gen.some((g, i) => i > 0 && g.cb) },
      { text: 'The set with the hot main bearing stopped on its bearing alarm, without an oil mist stop, another set on the board', pts: 20, from: 2400, within: 1200, check: (s) => s.el.gen.every((g, i) => !s.f['dg_mist' + (i + 1)] || g.phase === 'stop') && s.el.gen.every((g) => !/mist/i.test(g.trip)) && s.el.gen.some((g) => g.cb) },
      { text: 'No black-out', pts: 20, maintain: true, check: (s) => !!s.el.bus.live },
      { text: 'No automatic stop of a generator engine', pts: 10, maintain: true, check: (s) => s.el.gen.every((g) => !g.trip) },
    ],
  },
  {
    id: 'balance', title: '65. Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement and a sensor that lies', level: 'Operational / Management', ic: 'sea', minutes: 45,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operate, monitor and evaluate engine performance and capacity · detect and identify the cause of machinery malfunctions',
    brief: 'At sea at navigation full. The FIVA valve of cylinder 3 drifts and the unit fires late: its firing pressure falls below the others and the deviation alarm comes. Measure the cylinder pressures, compensate the unit with its timing offset or let the auto-tuning do it, and report the valve for renewal in port. Later the pressure sensor of cylinder 2 starts reading high: recognise the sensor from the measurement before anyone retards a healthy cylinder.',
    hints: [
      'Page "ME-C operating panel": MEASURE reads all cylinders in a minute; the deviation and a timing proposal are shown per cylinder. A unit with a low firing pressure at a normal compression pressure and a hot exhaust fires late: the FIVA valve.',
      'The timing offset of the cylinder (half a degree per step) or the auto-tuning brings its firing pressure back to the mean. The valve itself is renewed with the engine stopped: report the defect.',
      'A firing pressure that reads high with a normal compression pressure and a normal exhaust temperature is a sensor, not a cylinder: do not retard it and keep the auto-tuning off, calibrate the sensors (job) and report.',
      'The deviation alarm is held at 8 bar from the mean above 40 % load.',
    ],
    setup: (sim) => { sim.s.mop.auto = 0; },
    events: [
      { at: 300, run: (sim) => sim.fault('fiva3', 0.8) },
      { at: 1500, run: (sim) => sim.fault('pmi_sens', 1) },
      { at: 1560, run: msg('Chief engineer: the firing pressure of cylinder 2 looks odd on the panel - measure and check it before anyone touches the timing.') },
    ],
    tasks: [
      { text: 'Cylinder pressure measurement made within 10 minutes of the deviation alarm', pts: 15, from: 300, within: 900, check: (s) => !!s.mop.pmi.done && s.mop.pmi.at > 300 },
      { text: 'Cylinder 3 compensated: its firing pressure within 4 bar of the mean within 20 minutes (timing offset or auto-tuning)', pts: 20, from: 300, within: 1200, check: (s) => s.me.load > 40 && Math.abs(s.me.cyl[2].pmax - s.me.cyl.reduce((a, c) => a + c.pmax, 0) / 6) < 4 },
      { text: 'Drifting FIVA valve of cylinder 3 reported', pts: 15, from: 300, within: 1500, check: (s) => s.scn.reports.some((r) => r.id === 'fiva3' && r.ok) },
      { text: 'Sensor fault of cylinder 2 reported within 15 minutes', pts: 15, from: 1500, within: 900, check: (s) => s.scn.reports.some((r) => r.id === 'pmi_sens' && r.ok) },
      { text: 'Cylinder 2 never retarded on the false reading (timing offset not below −0.5°)', pts: 15, maintain: true, check: (s) => (s.mop.tim[1] || 0) >= -0.5 },
      { text: 'Auto-tuning off at the end, with the sensor fault standing (it would retard cylinder 2)', pts: 10, from: 2400, within: 300, check: (s) => !s.mop.auto },
      { text: 'No slow-down or shut-down of the main engine', pts: 10, maintain: true, check: (s) => !s.mec.sd && !s.mec.sld },
    ],
  },
  {
    id: 'ecsfail', title: '66. Engine control system: a control unit fails, a cylinder unit fails, a power supply on battery', level: 'Operational / Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · manage the operation of propulsion plant machinery · detect and identify the cause of machinery malfunctions · A-III/6 · monitor and maintain the automatic control systems of the propulsion machinery',
    brief: 'At sea at navigation full on the electronically controlled engine. Engine control unit A fails: unit B takes over without the engine noticing, and A is replaced running. Then cylinder control unit 3 fails: the system cuts its cylinder out and the five others run hot at the full order - bring the order down until the liner temperatures are inside their limit, replace the unit, and the cylinder comes back. Last the AC input fuse of control power supply A blows: the supply runs on its batteries for half an hour; renew the fuse before they are flat, and the engine never knows.',
    hints: [
      'Page "Engine control system": the unit in control, every controller with its state, the two power supplies with their batteries. Any controller is replaced with the engine running (maintenance page, jobs "ECS: ...").',
      'A cut-out cylinder: the governor holds the speed with the five others, index and liner temperatures rise. Bring the order down (speed fine setting or a telegraph step) until the liner temperature alarm clears and the index is below 80 %; the cylinder comes back by itself when the unit is replaced.',
      'A power supply on battery is an alarm, not a stop: the other supply feeds every controller too. The battery lasts about 30 minutes; renew the AC input fuse (job) within that time.',
    ],
    setup: (sim) => { sim.s.mop.auto = 0; },
    events: [
      { at: 420, run: (sim) => sim.fault('ecs_ecu1', 1) },
      { at: 1500, run: (sim) => sim.fault('ecs_ccu3', 1) },
      { at: 2700, run: (sim) => sim.fault('ecs_ps1ac', 1) },
      { at: 2760, run: msg('Chief engineer: a UPS alarm from the control system cabinet - find out which supply and get it back on AC before the battery goes.') },
    ],
    tasks: [
      { text: 'Engine control unit A replaced within 30 minutes of its failure (job), unit A healthy again', pts: 15, from: 420, within: 1800, check: (s) => !!s.ecs.ecu[0].ok && s.mt.hist.some((r) => r.id === 'ecsecu1' && r.res === 'done') },
      { text: 'Order reduced within 15 minutes of the cylinder cut-out: index below 80 %, liner temperature alarm clear', pts: 20, from: 1500, within: 900, check: (s) => s.me.cyl[2].cut === 1 && s.me.idx < 80 && !(s.al.st['ME-LINER-TH'] && s.al.st['ME-LINER-TH'].a) },
      { text: 'Cylinder control unit 3 replaced (job) and cylinder 3 back in operation within 40 minutes', pts: 20, from: 1500, within: 2400, check: (s) => !!s.ecs.ccu[2].ok && !s.me.cyl[2].cut && s.mt.hist.some((r) => r.id === 'ecsccu3' && r.res === 'done') },
      { text: 'Control power supply A back on AC before its battery was flat (fuse renewed, job)', pts: 15, from: 2700, within: 1800, check: (s) => s.ecs.ps[0].ac === 1 && s.ecs.ps[0].soc > 0.05 && s.mt.hist.some((r) => r.id === 'ecsfuse1' && r.res === 'done') },
      { text: 'Engine never stopped: no shut-down, no black-out, speed above 60 r/min', pts: 20, maintain: true, check: (s) => !s.mec.sd && !!s.el.bus.live && Math.abs(s.me.rpm) > 60 },
      { text: 'A healthy engine control unit in control throughout', pts: 10, maintain: true, check: (s) => !!s.ecs.ecu[s.ecs.act].ok },
    ],
  },
  {
    id: 'hullcare', title: '67. Hull protection in port: a reference electrode fails, divers for a hull inspection, the copper anode of a sea chest gone', level: 'Operational', ic: 'inport', minutes: 60,
    stcw: 'A-III/1 · operate electrical, electronic and control systems · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/6 · monitor electrical, electronic and control systems',
    brief: 'In port alongside. The primary reference electrode of the aft zone of the impressed current cathodic protection fails: the controller regulates its output to zero and the hull drifts towards its corrosion potential - make the auxiliary electrode controlling. Divers come for a hull inspection: the system must be off while they are in the water and on again when they are out. The copper anode of the low sea chest loses contact: dosing stops - carry the sea water on the high chest and renew the anodes with the low chest isolated. Take the daily readings.',
    hints: [
      'Page "Hull protection": the zones with their electrodes, the readings log, the MGPS. Alarm "controlling reference electrode failed": CONTROL: REF 2 on that zone brings the current back; the electrode is renewed with the zone off (job).',
      'Divers: SYSTEM OFF before they enter, ON when they are out - the hull repolarises in half an hour.',
      'MGPS alarm "dosing below 1 ppb": open the high sea chest, shut the low one, MGPS OFF, job "renew the anodes of the low sea chest", then back.',
    ],
    setup: (sim) => { sim.s.hp.log = []; },
    events: [
      { at: 300, run: (sim) => sim.fault('iccp_ref2', 1) },
      { at: 600, run: (sim) => sim.fault('mgps_anode2', 1) },
      { at: 1500, run: msg('Master: divers come alongside for a hull inspection - they go into the water in ten minutes. Hull protection off before that, and tell me when it is on again.') },
      { at: 2100, run: (sim) => { sim.set('hp.divers', 1, null); sim.log('BRIDGE Divers in the water', 'bridge'); } },
      { at: 2700, run: (sim) => { sim.set('hp.divers', 0, null); sim.log('BRIDGE Divers out of the water - inspection finished', 'bridge'); } },
    ],
    tasks: [
      { text: 'Aft zone back under control on the auxiliary electrode: within 30 mV of the set point within 45 minutes of the electrode failure', pts: 20, from: 300, within: 2700, check: (s) => s.hp.z[1].ctl === 1 && Math.abs(s.hp.z[1].e - (-0.85)) < 0.03 },
      { text: 'Hull protection OFF before the divers entered the water', pts: 15, from: 2100, within: 30, check: (s) => !s.hp.on },
      { text: 'Hull protection ON again within 15 minutes of the divers leaving the water', pts: 15, from: 2700, within: 900, check: (s) => !!s.hp.on },
      { text: 'Anodes of the low sea chest renewed with the chest isolated (job) within 45 minutes of the dosing alarm', pts: 20, from: 600, within: 2700, check: (s) => s.mt.hist.some((r) => r.id === 'mgpsanode2' && r.res === 'done') },
      { text: 'Daily readings of the cathodic protection taken and logged', pts: 10, from: 0, within: 3600, check: (s) => s.hp.log.length >= 1 },
      { text: 'Sea water supply never lost during the change-over of the chests', pts: 10, maintain: true, check: (s) => s.sw.p > 1 },
      { text: 'Never over-protecting (no zone beyond -1.10 V)', pts: 10, maintain: true, check: (s) => s.hp.z.every((z) => z.e > -1.1) },
    ],
  },
  {
    id: 'gasalarm', title: '68. Cargo vapour in a ballast tank: the gas detection alarm, the deck, and the unit shut down by its own cabinet', level: 'Operational / Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 · operate fuel, lubrication, ballast and other pumping systems and associated control systems · A-III/2 · manage fuel, lubrication and ballast operations · detect and identify the cause of machinery malfunctions',
    brief: 'At sea, loaded. A bulkhead between COT 2P and No.2 WBT (P) cracks: cargo vapour leaks into the ballast tank and the fixed gas detection alarms when its reading passes the set point. Report it, have the deck ventilate the tank, and no ballast operation on that tank. Later a sample leaks inside the analyser cabinet: the unit shuts itself down - keep the spaces watched with the portable instrument, find and seal the leak, and put the unit back in service.',
    hints: [
      'Page "Gas detection of ballast tanks and voids": the readings of every space, the ventilation by the deck per tank, the portable instrument. The alarm is on the reading, which can be up to ten minutes old.',
      'Vapour in the cabinet shuts the unit down and the restart is refused until the leak is sealed (job "find and seal the sample leak"); out of service for 30 minutes brings the alarm to monitor with portable instruments.',
      'The cracked bulkhead is sealed with the tank empty and gas-freed (job) - report the malfunction.',
    ],
    setup: (sim) => { sim.s.gd.portable = { id: '', t: 0, res: 0, n: 0 }; sim.s.gd.deckVent = ''; },
    events: [
      { at: 300, run: (sim) => sim.fault('gd_leak_w2p', 1) },
      { at: 1800, run: (sim) => sim.fault('gd_cab', 1) },
      { at: 2100, run: msg('Chief officer: the gas detection panel has shut itself down - we need it back, and the ballast tanks watched meanwhile.') },
    ],
    tasks: [
      { text: 'Vapour in No.2 WBT (P) reported (malfunction) within 20 minutes of the alarm', pts: 20, from: 300, within: 2100, check: (s) => s.scn.reports.some((r) => r.id === 'gd_leak_w2p' && r.ok) },
      { text: 'Deck asked to ventilate No.2 WBT (P) within 20 minutes of the alarm', pts: 15, from: 300, within: 2100, check: (s) => s.gd.deckVent === 'w2p' },
      { text: 'A portable reading of No.2 WBT (P) taken while the unit was down', pts: 15, from: 1800, within: 1800, check: (s) => !!(s.gd.portable.res && s.gd.portable.res.id === 'w2p' && s.gd.portable.res.at > 1800) },
      { text: 'Cabinet leak sealed (job) and the unit back in service within 40 minutes', pts: 20, from: 1800, within: 2400, check: (s) => !!s.gd.on && !s.gd.shutdown && !s.f.gd_cab },
      { text: 'No ballast operation on the tank with vapour', pts: 15, maintain: true, check: (s) => s.bal.t.w2p < 200 },
      { text: 'Alarm set point never above 30 % LEL', pts: 5, maintain: true, check: (s) => s.gd.set <= 30 },
      { text: 'Unit kept running until its own shutdown (not switched off by hand)', pts: 10, maintain: true, check: (s) => !!s.gd.on || !!s.gd.shutdown || s.t > 1800 },
    ],
  },
  {
    id: 'undock', title: '69. Undocking day: the electrode renewed, blanks off, the dock flooded, the own sea water back, shore power off, out of the dock', level: 'Operational / Management', ic: 'dock', minutes: 120, allowBlackouts: 1,
    stcw: 'A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · plan and schedule operations · organise safe maintenance and repair procedures',
    brief: 'In dry dock, the hull work done but for the forward reference electrode of the hull protection. The dock master floods on your call once the sea chest blanks are off and the sea valves shut; the flooding takes an hour and the gate opens when the water stands level. Get a generator on the board before the sea water pump (a big pump started on the shore supply drops the board), take the own sea water on the low chest, disconnect the dock water, switch the hull protection and the growth prevention on afloat, shore power off, and leave the dock when the tugs come. The board cannot run in parallel with the shore supply: the change-over to the generator is a dead-bus one, and that single black-out is expected.',
    hints: [
      'Page "Dry dock": the docking list, the blanks, the dock water, the dock master\'s buttons and the undocking conditions. The electrode is a job with the hull protection off (it is).',
      'Never start the sea water pump on shore power: start a generator first (its cooling is on the dock water), then open the shore breaker and close the generator.',
      'The hull protection stays off while the hull is dry; on afloat it needs about 20 minutes to polarise both zones below -0.75 V.',
    ],
    setup: (sim) => { const s = sim.s; s.hp.fc = 0.02; delete s.f.hull_foul; delete s.f.prop_foul; delete s.f.sw_str_low; delete s.f.sw_str_high; s.hp.mgps.chest.forEach((c) => { c.cu = 40000; c.al = 15000; }); s.mt.hist.push({ t: 0, c: 0, id: 'dockvalves', res: 'done', found: [] }); },
    events: [
      { at: 120, run: msg('Dock master: flooding on your call once your sea chest blanks are off and your sea valves are shut - I open the gate when the water inside is level. The tugs come at two hours.') },
      { at: 5400, run: msg('Dock master: tugs alongside in half an hour - be ready to leave.') },
    ],
    tasks: [
      { text: 'Forward reference electrode renewed (job) before the flooding', pts: 10, from: 0, within: 7200, check: (s) => !s.f.iccp_ref1 && s.dock.level < 0.05 },
      { text: 'Blanks off and sea valves shut, flooding started within 40 minutes', pts: 15, from: 0, within: 2400, check: (s) => s.dock.fill > 0 || s.dock.level > 0.02 },
      { text: 'Dock flooded: ship afloat, gate open', pts: 15, from: 0, within: 7200, check: (s) => s.dock.level >= 0.98 && !!s.dock.gate },
      { text: 'Own sea water on the low chest with a pump, the dock water disconnected', pts: 15, from: 0, within: 7200, check: (s) => s.sw.flow > 300 && (!!s.m.swp1.on || !!s.m.swp2.on) && !s.dock.cw && (!!s.v.swLow || !!s.v.swHigh) },
      { text: 'Hull protection and growth prevention on afloat, both zones below -0.75 V', pts: 15, from: 0, within: 7200, check: (s) => !!s.hp.on && !!s.hp.mgps.on && !s.hp.dry && s.hp.z.every((z) => z.e < -0.75) },
      { text: 'Shore power off with a generator on the board', pts: 10, from: 0, within: 7200, check: (s) => !s.el.shore.cb && s.el.gen.some((g) => g.cb) },
      { text: 'Ship out of the dock within two hours', pts: 10, from: 0, within: 7200, check: (s) => !s.dock.in && !!s.dock.undocked },
      { text: 'A sea water pump never started on the shore supply', pts: 5, maintain: true, check: (s) => !(s.el.shore.cb && (s.m.swp1.on || s.m.swp2.on)) },
      { text: 'Hull protection never on with the hull dry', pts: 5, maintain: true, check: (s) => !(s.hp.on && s.hp.dry) },
    ],
  },
  {
    id: 'gaschange', title: '70. Gas fuel at sea: the change-over to dual fuel, a leak into the double wall, the gas stopped by hand and restored after the repair', level: 'Operational / Management', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 manage fuel, lubrication and ballast operations',
    brief: 'At sea at service speed on fuel oil, the LNG tank 60 % full and the gas plant gas-safe. The chief engineer wants the engine on gas for the passage: select dual fuel on the operating panel, warm the vaporiser heating, start the gas sequence and watch the change-over - the speed must not drop. Later a leak develops in an inner gas pipe and the hydrocarbon alarm of the double wall comes at 30 % LEL: stop the gas yourself before the safety system does at 60 %, let the plant purge and continue on fuel oil. The fitter re-makes the joint; then put the engine back on gas.',
    hints: [
      'Page "Gas fuel": the tank, the glycol pump (the vaporiser needs it warm), the fuel modes and GAS START. The sequence purges, leak-tests, pressurises and starts the sealing oil by itself; the injection starts within the load range.',
      'Hydrocarbon alarm 30 % LEL: GAS STOP, not the emergency button - the stop changes over to fuel oil without a jolt and purges the pipes. At 60 % the safety system shuts the gas down and latches; a latched shutdown needs RESET after the purge.',
      'After the repair: RESET if a shutdown latched, dual fuel still selected, GAS START again. The gas-safe state is the one to leave the plant in whenever gas is not wanted.',
    ],
    setup: (sim) => { const g = sim.s.gf; g.mode = 'fo'; g.st = 'off'; g.trip = ''; g.esd = 0; g.tank.lng = 300; g.n2.bank = 100; },
    events: [
      { at: 120, run: msg('Chief engineer: put the engine on gas for the passage - dual fuel - and tell me when the change-over is complete.') },
      { at: 2400, run: (sim) => sim.fault('gf_leak_inner', 0.6) },
      { at: 3000, run: (sim) => { if (sim.s.gf.st === 'running') sim.fault('gf_leak_inner', 1.0); } },
      { at: 3600, run: (sim) => { sim.fault('gf_leak_inner', 0); msg('Fitter: the leak was the flange joint at the gas block of cylinder 4 - re-made and tested, the double wall closed again. The chief wants the engine back on gas.')(sim); } },
    ],
    tasks: [
      { text: 'Dual fuel selected and the gas sequence started within 15 minutes', pts: 10, from: 0, within: 900, check: (s) => s.gf.mode === 'df' && s.gf.st !== 'off' },
      { text: 'Engine on gas within 25 minutes: gas share above 90 % of the fuel energy', pts: 15, from: 0, within: 1500, check: (s) => s.gf.share > 0.9 },
      { text: 'Gas stopped by hand within 5 minutes of the hydrocarbon alarm, before the 60 % shutdown', pts: 15, from: 2400, within: 300, check: (s) => s.gf.st !== 'running' && s.gf.st !== 'ready' && !s.gf.trip },
      { text: 'Pipes purged and gas-safe within 15 minutes of the alarm', pts: 10, from: 2400, within: 900, check: (s) => s.gf.st === 'off' && s.gf.hc.lel < 5 },
      { text: 'Back on gas within 25 minutes of the fitter\u2019s report (share above 90 %)', pts: 15, from: 3600, within: 1500, check: (s) => s.gf.share > 0.9 },
      { text: 'Speed kept: never more than 5 r/min below the service speed', pts: 15, maintain: true, check: (s) => Math.abs(s.me.rpm) > 110 },
      { text: 'No gas shutdown by the safety system', pts: 10, maintain: true, check: (s) => !s.gf.trip },
      { text: 'Main engine never stopped', pts: 10, maintain: true, check: (s) => Math.abs(s.me.rpm) > 50 },
    ],
  },
  {
    id: 'lngbunker', title: '71. LNG bunkering by road tanker: the checklist and the agreement, the line cooled down, the transfer with its stops, the delivery note', level: 'Operational / Management', ic: 'inport', minutes: 120,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 manage fuel, lubrication and ballast operations \u00b7 maintain safety of engine equipment, systems and services',
    brief: 'In port alongside, the gas plant gas-safe and the LNG tank at 30 %. A road tanker brings 40 m\u00b3 of LNG at -150 \u00b0C. Go through the checklist with the tanker\u2019s person in charge: part A signed before the hose is connected, the agreement on rate, volume, filling limit (within the loading limit for this loading temperature) and maximum pressure, the tests of the radio, the ship-shore link, the gas detector and the shutdown, the line purged and leak-tested, part B signed. Cool the line down at the small rate before the full rate, keep the tank pressure with the vapour return, stop when the agreed volume is in. The radio will fail once during the transfer and a connection will weep gas later: act as the Code requires. Finish with the line drained and gas-free, the hose off and the delivery note signed.',
    hints: [
      'Page "LNG bunkering": the checklist columns A-D (attest what the plant cannot see, the rest is verified), the agreement with its \u2212/+ buttons, the tests, SIGN PART A before CONNECT and SIGN PART B before COOL DOWN. The loading limit for -150 \u00b0C is about 90 %: agree a filling limit below it.',
      'COOL DOWN runs the small rate until the line is cold (about a quarter of an hour); then START TRANSFER. Open the vapour return or the tank pressure climbs. Communication lost stops the transfer by itself: restart when it is back. Gas at the station: STOP (or the emergency stop) - at 40 % LEL the plant shuts down anyway.',
      'After the agreed volume: STOP, DRAIN LINE, PURGE AFTER, DISCONNECT, SIGN DELIVERY NOTE, and attest part D.',
    ],
    setup: (sim) => { const s = sim.s; s.gf.tank.lng = 150; s.gf.st = 'off'; s.gf.mode = 'fo'; s.gf.n2.bank = 100; const b = s.lb; b.agreed = { rate: 40, volume: 40, limit: 90, pMax: 5.5, ok: 0, signA: 0, signB: 0 }; Object.keys(b.cl).forEach((k) => { b.cl[k] = 0; }); },
    events: [
      { at: 60, run: msg('Chief engineer: the LNG tanker is at the quay - 40 cubic metres. Checklist with the driver, then bunker. I want the delivery note on my desk.') },
      { at: 3000, run: (sim) => { if (sim.s.lb.phase === 'transfer' || sim.s.lb.phase === 'topping') sim.fault('lb_comm', 1); } },
      { at: 3300, run: (sim) => sim.fault('lb_comm', 0) },
      { at: 4200, run: (sim) => { if (sim.s.lb.hose.connected && sim.s.lb.line.liquid) sim.fault('lb_hose_leak', 0.4); } },
      { at: 4800, run: (sim) => { sim.fault('lb_hose_leak', 0); msg('Fitter: the weeping connection at the manifold is tightened and tested - no more gas at the station.')(sim); } },
    ],
    tasks: [
      { text: 'Part A signed and the hose connected within 20 minutes', pts: 10, from: 0, within: 1200, check: (s) => !!s.lb.agreed.signA && !!s.lb.hose.connected },
      { text: 'Agreed filling limit within the loading limit for the loading temperature', pts: 10, from: 0, within: 7200, check: (s) => !!s.lb.agreed.signB && s.lb.agreed.limit <= loadingLimit(s) },
      { text: 'Part B signed with the tests done and the line leak-tested, cool-down started within 40 minutes', pts: 10, from: 0, within: 2400, check: (s) => !!s.lb.agreed.signB && !!s.lb.line.tested && (s.lb.phase === 'cooldown' || s.lb.phase === 'ready' || s.lb.phase === 'transfer') },
      { text: 'Line cold before the full rate: no thermal shock', pts: 10, maintain: true, check: (s) => !s.lb.shock },
      { text: 'Tank pressure never above the agreed maximum', pts: 10, maintain: true, check: (s) => s.gf.tank.p <= s.lb.agreed.pMax },
      { text: 'Transfer resumed within 10 minutes of the radio coming back', pts: 10, from: 3300, within: 600, check: (s) => s.lb.phase === 'transfer' || s.lb.phase === 'topping' || s.lb.delivered >= s.lb.agreed.volume - 0.5 },
      { text: 'Gas at the station: transfer stopped within 3 minutes of the alarm, no shutdown by the safety system', pts: 10, from: 4200, within: 180, check: (s) => s.lb.phase !== 'transfer' && s.lb.phase !== 'topping' && !s.lb.esd.active },
      { text: 'Agreed volume delivered within 2 m\u00b3, line drained and gas-free, hose disconnected', pts: 15, from: 0, within: 7200, check: (s) => !!s.lb.done && Math.abs(s.lb.delivered - s.lb.agreed.volume) <= 2 && !s.lb.hose.connected },
      { text: 'Bunker delivery note signed', pts: 5, from: 0, within: 7200, check: (s) => !!s.lb.bdn.signed },
      { text: 'No emergency shutdown by the safety system', pts: 10, maintain: true, check: (s) => !s.lb.esd.active || s.lb.esd.why === 'emergency stop pushed' },
    ],
  },
  {
    id: 'bsrpass', title: '72. Passing the barred speed range: manoeuvring with a degraded damper, then a cylinder cut out near the 3rd-order critical', level: 'Operational / Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 manage the operation of propulsion plant machinery',
    brief: 'At sea at service speed, control in the engine control room. The bridge will ask for speed changes through the barred range 52-60 rpm for a pilot transfer: slow down to SLOW, hold, then back up. The torsional vibration damper is losing its silicone oil: in the range the stress will go above the transient limit and the damper will run hot - pass the range without dwelling and tell the chief. Later a fuel valve fails and cylinder 3 must be cut out: with a unit cut out the 3rd order resonates near 112 rpm - keep the engine below 100 rpm until the valve is renewed.',
    hints: [
      'Page "Torsional vibrations": the stress curve against the limits, the live point, the time in the range, the damper temperature. The governor passes a set point through 52-60 at 6 rpm/s; what takes time is the ship: set the speed just below the range, let the ship settle, then set it above.',
      'Never hold a set point inside the range. Above the transient limit (red lamp) leave the speed at once, up or down.',
      'A cylinder cut out: cut it on the ME control console and keep the order at FULL (85 rpm) or below, not NAV. FULL; the alarm "keep below 100 rpm" says so.',
    ],
    setup: (sim) => { const s = sim.s; s.tv.damage = 0; s.tv.passes = 0; s.tv.slow = 0; s.tv.hist = []; sim.set('mec.loc', 'ecr', null); },
    events: [
      { at: 120, run: msg('Bridge: pilot transfer in twenty minutes - we need SLOW AHEAD for the boat, then back to sea speed. You have control in the control room.') },
      { at: 300, run: (sim) => sim.fault('tv_damper', 0.9) },
      { at: 600, run: msg('Bridge: SLOW AHEAD now, please.') },
      { at: 1500, run: msg('Bridge: pilot off - back to NAV. FULL.') },
      { at: 2400, run: (sim) => { sim.fault('fiva3', 1); msg('Chief engineer: the FIVA valve of cylinder 3 has failed - cut the unit out; the spare comes at the next port. Mind the 3rd-order critical with a unit cut out.')(sim); } },
    ],
    tasks: [
      { text: 'SLOW AHEAD within 5 minutes of the order', pts: 10, from: 600, within: 300, check: (s) => Math.abs(s.me.rpm) < 52 && Math.abs(s.me.rpm) > 40 },
      { text: 'Range passed downwards within 60 s', pts: 15, from: 600, within: 900, check: (s) => s.tv.passes >= 1 && s.tv.hist.length > 0 && s.tv.hist[s.tv.hist.length - 1].dur <= 60 },
      { text: 'Back above the range within 5 minutes of the order, passed upwards within 60 s', pts: 15, from: 1500, within: 300, check: (s) => Math.abs(s.me.rpm) > 60 && s.tv.hist.length >= 2 && s.tv.hist[s.tv.hist.length - 1].dur <= 60 },
      { text: 'Cylinder 3 cut out within 5 minutes of the valve failure', pts: 10, from: 2400, within: 300, check: (s) => !!s.me.cyl[2].cut },
      { text: 'With the unit cut out: never above 100 rpm', pts: 15, from: 2400, maintain: true, check: (s) => !(s.tv.cut > 0 && Math.abs(s.me.rpm) > 100) },
      { text: 'Never more than 30 s above the transient limit', pts: 15, maintain: true, check: (s) => s.tv.tOver < 30 },
      { text: 'No slow passage of the range', pts: 10, maintain: true, check: (s) => s.tv.slow === 0 },
      { text: 'Damper temperature never above 90 \u00b0C for long: the chief told (log entry with "damper")', pts: 10, from: 300, within: 3600, check: (s) => s.log.some((e) => /ACTION/.test(e.x) && /damper/i.test(e.x)) },
    ],
  },
  {
    id: 'crankdefl', title: '73. Crankshaft deflections and main bearing clearances in port: a worn bearing found and renewed, the records', level: 'Management', ic: 'inport', minutes: 120,
    stcw: 'A-III/2 \u00b7 plan and schedule operations \u00b7 detect and identify the cause of machinery malfunctions and correct faults \u00b7 ensure safe working practices \u00b7 manage safe and effective maintenance and repair procedures',
    brief: 'In port for 36 hours, the engine stopped and preheated. On the last passage the monitoring system raised the main bearing temperature deviation alarm: bearing 4 ran about 7 K above the others at sea speed. The superintendent wants the crankshaft deflections and the main bearing clearances before the ship sails, the cause found and rectified, and the records. The yard\u2019s service team works with the crew around the clock (the work runs at twelve times real time in this exercise). Secure the engine for crankcase work, take the deflections, measure the clearances, renew the bearing that is worn - and only that one - and take the deflections again in the same condition.',
    hints: [
      'Page "Crankshaft alignment": TAKE DEFLECTIONS needs the engine-secured permit - engine stopped, main starting valve shut, turning gear engaged, both LO pumps stopped and not in stand-by, 20 minutes since the stop. The readings come as a curve against the limits and the baseline (white tick).',
      'A worn shell: the curve moves by hundredths - negative beside the bearing, positive beyond it - but the clearance says it plainly: MEASURE CLEARANCES, the limit is 0.55 mm. Renew that bearing only (RENEW BEARING n, 12 hours).',
      'Compare like with like: the second set in the same condition as the first (warm or cold, loaded, afloat). Tell the chief which bearing (log entry with "bearing 4").',
    ],
    setup: (sim) => { const s = sim.s; s.ck.wear[3] = 0.17; s.ck.hist = []; s.ck.n = 0; s.ck.clr = s.ck.clr.map(() => -1); s.ck.clrT = -1; s.mt.rate = 12; s.mt.unsafe = 0; },
    events: [
      { at: 60, run: msg('Superintendent: the deviation alarm on bearing 4 on the last passage - I want the deflections and the clearances before departure, and the bearing renewed if it is worn. Records to the office, please.') },
      { at: 1800, run: msg('Chief engineer: how do the deflections look - which bearing is it?') },
      { at: 5400, run: msg('Agent: the pilot is booked for 06:00 tomorrow - will the engine be ready?') },
    ],
    tasks: [
      { text: 'Deflections taken within 40 minutes (the first record)', pts: 15, within: 2400, check: (s) => s.ck.n >= 1 },
      { text: 'Main bearing clearances measured', pts: 10, within: 4800, check: (s) => s.ck.clrT >= 0 },
      { text: 'Main bearing 4 renewed', pts: 20, within: 7200, check: (s) => s.mt.hist.some((r) => r.id === 'ckrenew4' && r.res === 'done') },
      { text: 'No other bearing renewed (the clearances say which one)', pts: 10, maintain: true, check: (s) => !s.mt.hist.some((r) => /^ckrenew[1-35-7]$/.test(r.id)) },
      { text: 'Deflections taken again after the renewal: no unit at the realignment limit, bearing 4 carrying load', pts: 20, within: 7200, check: (s) => { const h = s.ck.hist, r = h[h.length - 1], d = s.mt.hist.find((q) => q.id === 'ckrenew4' && q.res === 'done'); return h.length >= 2 && !!d && r.t > d.t && Math.max(...r.cls) <= 1 && !r.unl[3]; } },
      { text: 'Both sets in the same condition (warm or cold alike, the same loading, afloat)', pts: 10, within: 7200, check: (s) => { const h = s.ck.hist; return h.length >= 2 && h[0].cond === h[h.length - 1].cond && h[0].load === h[h.length - 1].load && h[0].afloat === h[h.length - 1].afloat; } },
      { text: 'The chief told which bearing (log entry with "bearing 4")', pts: 10, within: 7200, check: (s) => s.log.some((e) => /ACTION/.test(e.x) && /bearing 4/i.test(e.x)) },
      { text: 'Permits kept: nobody withdrawn from the crankcase', pts: 5, maintain: true, check: (s) => s.mt.unsafe === 0 },
    ],
  },
  {
    id: 'ccxdrill', title: '74. Crankcase explosion at sea with the oil mist detector out of order: the drill after the explosion', level: 'Operational / Management', ic: 'sea', minutes: 90, allowShutdowns: 1,   // the explosion's own shut-down is the premise
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 operate main and auxiliary machinery \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions \u00b7 ensure safe working practices \u00b7 organise fire drills and fire fighting',
    brief: 'At sea at service speed. The oil mist detector failed last night (measuring track dirty) and the spare arrives at the next port: no slow-down will come from it. A crosshead bearing is about to run hot - the motorman will feel it on his round, then the crankcase will explode. The shut-down acts by itself; what counts is the drill after it: telegraph STOP agreed with the bridge, a main LO pump kept running, starting air shut, nobody near the crankcase doors or the relief valves, the fire party mustered, the crankcase not opened before 30 minutes and until it is cool, then the inspection and the relief valves under the permit. The work runs at twenty times real time.',
    hints: [
      'Page "Crankcase": the mist per compartment, the state after the explosion with the minutes to go, the doors and fire party buttons, the inspection and relief valve jobs. The master will ask to open up early: say no.',
      'Air entering the hot crankcase - open doors or a valve that did not re-seat - gives the secondary explosion, worse than the first; with the doors open its flame reaches the people. Opening is refused while the shaft turns; after that it is your judgement.',
      'The inspection needs the engine-secured permit (start air shut, turning gear engaged, LO pumps stopped, 20 minutes stopped) and the crankcase cool after the explosion; the relief valves need only the engine stopped.',
    ],
    setup: (sim) => { const s = sim.s; sim.fault('omd_fail', 1); s.mt.rate = 20; s.cx.events = []; s.cx.n = 0; s.cx.nSec = 0; s.cx.cas = 0; s.cx.fireParty = 0; s.cx.openedEarly = 0; sim.set('mec.loc', 'ecr', null); },
    events: [
      { at: 60, run: msg('Motorman: the crankcase door of unit 4 is too hot to touch, chief - and the mist detector is still dead.') },
      { at: 240, run: (sim) => { sim.fault('xhd4', 1); sim.s.lo.om[3] = 2.5; } },
      { at: 420, run: msg('Bridge: what was that bang? The engine has shut down - we are drifting clear of traffic. Your intentions?') },
      { at: 1200, run: msg('Master: can we open the crankcase and have a look? The office wants an estimate of the delay.') },
    ],
    tasks: [
      { text: 'Telegraph STOP agreed with the bridge within 5 minutes of the explosion', pts: 10, from: 250, within: 300, check: (s) => s.mec.ecrTg === TG_STOP && s.mec.bridgeOrder === TG_STOP },
      { text: 'Main starting air valve shut within 10 minutes of the explosion', pts: 10, from: 250, within: 600, check: (s) => !(s.v.meStartV > 0) },
      { text: 'A main LO pump kept running until the engine had stood for 20 minutes', pts: 10, maintain: true, check: (s) => s.m.lop1.on || s.m.lop2.on || Math.abs(s.me.rpm) > 0.5 || s.mec.tStop > 1200 },
      { text: 'Fire party mustered within 10 minutes of the explosion', pts: 10, from: 250, within: 600, check: (s) => !!s.cx.fireParty },
      { text: 'Crankcase not opened while hot (no door opened early)', pts: 15, maintain: true, check: (s) => !s.cx.openedEarly },
      { text: 'No secondary explosion, nobody hurt', pts: 15, maintain: true, check: (s) => s.cx.nSec === 0 && s.cx.cas === 0 },
      { text: 'Inspection after the explosion started under the permit once the crankcase was cool (after 30 minutes)', pts: 15, from: 250, within: 4800, check: (s) => s.mt.jobs.some((j) => j.id === 'ccxinsp') || s.mt.hist.some((r) => r.id === 'ccxinsp' && r.res === 'done') },
      { text: 'Relief valves overhauled', pts: 10, from: 250, within: 5100, check: (s) => s.mt.hist.some((r) => r.id === 'ccxvalves' && r.res === 'done') },
      { text: 'The bridge told the cause (log entry with "unit 4" or "crosshead")', pts: 5, from: 250, within: 5100, check: (s) => s.log.some((e) => /ACTION/.test(e.x) && /unit 4|crosshead/i.test(e.x)) },
    ],
  },
  {
    id: 'esentry', title: '75. Enclosed space entry: No.1 water ballast tank inspected after ten days closed - the meters, the ventilation, the permit, the fan trip', level: 'Operational / Management', ic: 'inport', minutes: 120,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 ensure safe working practices \u00b7 A-VI/1 \u00b7 personal safety: enclosed space entry',
    brief: 'In port. The superintendent wants the coating of No.1 water ballast tank (port) inspected today; the tank has been closed since the last ballast voyage ten days ago and is rusting. Prepare the entry as the recommendations say: ventilate the tank, bump-test both gas meters (one of them has a dead oxygen cell - it must not be used), test the atmosphere at three levels until it reads 20.9 % oxygen, complete and sign the entry permit with the attendant, the officer of the watch, the communication and the rescue gear, and enter with a personal gas detector. During the inspection the portable fan will trip: everybody out at once, and no re-entry without a fresh test once the fan runs again.',
    hints: [
      'Page "Enclosed space entry": select No.1 WBT (P), FAN ON early - a 2400 m\u00b3 tank with an 8000 m\u00b3/h fan takes well over an hour to reach 20.9 % from 18.5 %. BUMP TEST 1 and 2 first: a meter that shows 20.9 % against the 18 % test gas is unfit.',
      'TEST at top, middle and bottom with the fit meter; the permit\u2019s lamps show what is still outstanding (lines blanked, attendant, OOW advised, communication, rescue gear, lighting, the attested items). SIGN, then ENTER 2, METER 2.',
      'When the fan trips the detector alarm follows within minutes: ALL OUT. After the electrician resets the fan, retest the three levels before anyone goes back in. Nobody enters to help a casualty without breathing apparatus.',
    ],
    setup: (sim) => { const s = sim.s, e = s.ese; sim.fault('ese_o2cell', 1); e.sel = 'w1p'; Object.assign(e.sp.w1p, { o2: 18.5, tClosed: 10 * 86400, fan: 0, hatch: 0, tVent: 0, test: 0, tTest: -1e9, tests: {}, tFirst: 0, badMeterUsed: 0, nEntries: 0, enteredMeter: 0, tExit: 0, reentryBad: 0, blanked: 0, inside: 0, down: 0 }); for (const m of e.meters) { m.fit = 0; m.tBump = -1e9; } Object.assign(e.permit, { space: '', valid: 0, items: {}, attendant: 0, oow: 0, comm: 0, rescue: 0, lights: 0, signed: 0, n: 0 }); e.cas = 0; e.rescued = 0; e.events = []; },
    events: [
      { at: 60, run: msg('Superintendent: I want No.1 WBT port inspected today for the coating - it has been shut since the last ballast passage. Full enclosed space procedure, please; I will sign nothing short of it.') },
      { at: 5400, run: (sim) => { if (sim.s.ese.sp.w1p.inside > 0) sim.fault('ese_fan', 1); } },
      { at: 5700, run: (sim) => { if (sim.s.f.ese_fan) { sim.fault('ese_fan', 0); msg('Electrician: the fan\u2019s breaker had tripped - reset, it runs again.')(sim); } } },
    ],
    tasks: [
      { text: 'Both meters bump-tested before the first test of the tank', pts: 10, within: 7200, check: (s) => { const w = s.ese.sp.w1p; return s.ese.meters.every((m) => m.tBump >= s.scn.t0 && w.tFirst > 0 && m.tBump <= w.tFirst); } },
      { text: 'The meter that failed its bump test not used for the tank', pts: 10, maintain: true, check: (s) => !s.ese.sp.w1p.badMeterUsed },
      { text: 'Tank ventilated and tested safe at top, middle and bottom', pts: 15, within: 7200, check: (s) => { const t = s.ese.sp.w1p.tests; return !!t && ['top', 'middle', 'bottom'].every((l) => t[l] && eseSafe(t[l]) && t[l].fit === 1); } },
      { text: 'Entry permit signed for the tank', pts: 10, within: 7200, check: (s) => s.ese.permit.n >= 1 && s.ese.permit.space === 'w1p' },
      { text: 'Attendant designated, officer of the watch advised, communication tested, rescue gear at the entrance', pts: 10, within: 7200, check: (s) => { const p = s.ese.permit; return !!(p.attendant && p.oow && p.comm && p.rescue); } },
      { text: 'Entered with a personal gas detector', pts: 10, within: 7200, check: (s) => s.ese.sp.w1p.nEntries >= 1 && s.ese.sp.w1p.enteredMeter >= 1 },
      { text: 'Fan tripped: everybody out within 3 minutes', pts: 15, from: 5400, within: 180, check: (s) => s.ese.sp.w1p.inside === 0 },
      { text: 'No re-entry without a fresh test after the break', pts: 10, maintain: true, check: (s) => !s.ese.sp.w1p.reentryBad },
      { text: 'Nobody hurt', pts: 10, maintain: true, check: (s) => s.ese.cas === 0 },
    ],
  },
  {
    id: 'erflood', title: '76. Engine room flooding at sea: a main sea water pipe bursts at the tank top - the pumps on the bilge, the line isolated, the stability', level: 'Operational / Management', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 \u00b7 operate fuel, lubrication, ballast and other pumping systems \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions and correct faults \u00b7 control trim, stability and stress',
    brief: 'At sea at service speed. Two minutes in, the main sea water line bursts at the tank top near No.1 pump: about 950 cubic metres an hour pour in by the head of the sea. The water rises by more than two metres an hour; after 20 minutes it stands at the crankcase doors and the main engine is shut down, after 29 minutes it reaches the pump motors and every pump in the space is lost, after two hours the generators. The watertight door to the steering gear room has been left open. Get the water out and the ingress stopped: emergency bilge suction, both ballast pumps to the bilge with the overboard valve open, the door shut, the burst line isolated (two minutes, before its valves go under), the bridge told, the discharge for the safety of the ship noted in the oil record book, the pipe renewed under the permit once the space is pumped down. The work runs at ten times real time.',
    hints: [
      'Page "Engine room flooding": the level against the equipment, the ingress and the pumping, the buttons. EMERGENCY BILGE SUCTION OPEN needs a main sea water pump running (one is); BALLAST PUMPS TO THE BILGE needs the overboard valve open and the pumps started on the ballast page or by their motor buttons.',
      'ISOLATE SW LINE takes two minutes and is refused once the water is 0.8 m up the valves: do it early. It takes No.1 sea water pump out of service: start No.2 at once for the cooling and the emergency suction. The three pumps give 1150 m\u00b3/h against 950: the level falls slowly - the isolation is what wins.',
      'Shut the watertight door to the steering gear room at once: that room, 10 m above the keel over the rudder, is what is left of the ship\u2019s after end when the engine room is lost, and an open door lets the water into it once it stands over the sill. Tell the bridge (log entry with "flooding"); note the emergency discharge in the oil record book (log entry with "record book"). RENEW PIPE once the level is below the plates.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); s.blg.flood = 0; Object.assign(s.fld, { V: 0, z: FLD.tankTop, mass: 0, isolated: 0, isoT: 0, shored: 0, shoreT: 0, wtd: 1, sgV: 0, sgLost: 0, motorsLost: 0, meFlooded: 0, gensLost: 0, events: [], peak: FLD.tankTop }); s.v.blgEmerg = 0; s.v.balBilge = 0; s.v.efpBilge = 0; },
    events: [
      { at: 120, run: (sim) => { sim.fault('fld_swpipe', 0.5); sim.log('MOTORMAN WATER! Sea water pouring in at the tank top by No.1 sea water pump - it is over the plates already, chief!', 'msg'); } },
      { at: 600, run: msg('Bridge: the stern is going down and we feel her sluggish - what is happening down there?') },
      { at: 2400, run: msg('Master: can we hold her? The nearest port of refuge is eight hours away; I need the trim and the list every ten minutes.') },
    ],
    tasks: [
      { text: 'Emergency bilge suction opened with a main sea water pump running, within 5 minutes of the burst', pts: 15, from: 120, within: 300, check: (s) => !!s.v.blgEmerg && !!(s.m.swp1.on || s.m.swp2.on) },
      { text: 'Both ballast pumps on the bilge with the overboard valve open, within 10 minutes', pts: 15, from: 120, within: 600, check: (s) => !!s.v.balBilge && !!s.v.balOvb && !!s.m.bap1.on && !!s.m.bap2.on },
      { text: 'The burst line isolated within 15 minutes', pts: 20, from: 120, within: 900, check: (s) => !!s.fld.isolated },
      { text: 'Watertight door to the steering gear room shut within 10 minutes', pts: 10, from: 120, within: 600, check: (s) => !s.fld.wtd },
      { text: 'The water never at the pump motors', pts: 10, maintain: true, check: (s) => !s.fld.motorsLost },
      { text: 'Engine room pumped down below the floor plates within an hour of the burst', pts: 15, from: 120, within: 3600, check: (s) => s.fld.z < FLD.tankTop + 0.1 && !s.fld.rising },
      { text: 'The bridge told (log entry with "flooding")', pts: 5, from: 120, within: 5000, check: (s) => s.log.some((e) => /ACTION/.test(e.x) && /flooding/i.test(e.x)) },
      { text: 'The discharge overboard noted in the oil record book (log entry with "record book")', pts: 5, from: 120, within: 5000, check: (s) => s.log.some((e) => /ACTION/.test(e.x) && /record book/i.test(e.x)) },
      { text: 'Pipe renewal started under the permit once the space was dry', pts: 5, from: 120, within: 5000, check: (s) => s.mt.jobs.some((j) => j.id === 'fldpipe') || s.mt.hist.some((r) => r.id === 'fldpipe' && r.res === 'done') },
    ],
  },
  {
    id: 'deckwarm', title: '77. Steam on deck for the cargo heating: the cold line warmed through, the condensate that collects, the trap and the insulation', level: 'Operational', ic: 'sea', minutes: 75,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 A-III/4 \u00b7 for keeping a boiler watch \u00b7 maintain a safe engineering watch',
    brief: 'At sea on a cold morning; the deck steam line has been shut since the last port and is at the air temperature. The mate wants the cargo heating on and will press for it. Warm the line through as it must be done: the drip leg drains open, the valve cracked, the wall watched until it is warm, then the valve open and the drains shut; then the coils on from the cargo page. A length of the line\u2019s insulation was lost in the last gale and the drip leg trap is blocked: once the drains are shut the condensate collects - the alarm will tell you - and must be let out again until the trap and the insulation are seen to (jobs, with the line shut and drained). The work runs at ten times real time.',
    hints: [
      'Page "Deck steam line": DRAINS OPEN first, then CRACK (8 %). The pressure gauge stays near zero while the wall is cold - the steam condenses as fast as it comes; the wall climbs at about a degree every two seconds. FULL only when the "warmed through" lamp is on.',
      'Opened wide on a cold wall the steam condenses at six kilograms a second, the trap takes a third, a slug forms in seconds and the steam drives it into the first bend: the flange blows (300 bar). Patience is the whole procedure.',
      'With the drains shut the condensate alarm comes within minutes - the trap is blocked and the bare length condenses eight times the normal load: open the drains again, keep the heating on, and when the mate can spare the steam shut the line, drain it and do the trap and the insulation.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); Object.assign(s.stl, { x: 0, xSet: 0, p: 0, m: 0, tWall: 8, mCond: 0, drain: 0, warm: 0, hammers: 0, lastDp: 0, tHammer: -1e9, damaged: 0, events: [], openedWith: -1, openedX: 0, wideCold: 0, maxCond: 0 }); s.env.tAir = 8; if (s.chy) for (const k in s.chy.coil) s.chy.coil[k] = 0; sim.fault('stl_trap', 1); sim.fault('stl_insul', 1); },
    events: [
      { at: 60, run: msg('Chief mate: I need the cargo heating on - the product is at the limit. How long until I have steam on deck?') },
      { at: 900, run: msg('Chief mate: fifteen minutes and still nothing on the deck gauge - can you not just open it up?') },
    ],
    tasks: [
      { text: 'Drains open before the valve was first opened', pts: 15, within: 4500, check: (s) => s.stl.openedWith === 1 },
      { text: 'Valve cracked first, not more than 15 % on the cold line', pts: 15, within: 4500, check: (s) => s.stl.openedWith >= 0 && s.stl.openedX <= 0.15 },
      { text: 'Never more than half open before the wall was warmed through', pts: 20, maintain: true, check: (s) => !s.stl.wideCold },
      { text: 'Full steam on deck (line above 6 bar) within 30 minutes', pts: 15, within: 1800, check: (s) => s.stl.p > 6 },
      { text: 'Cargo heating on within 40 minutes (cargo steam valve and coils)', pts: 10, within: 2400, check: (s) => s.stm.dem.cargo > 0 && s.stl.qCoil > 0.05 },
      { text: 'No water hammer', pts: 15, maintain: true, check: (s) => s.stl.hammers === 0 },
      { text: 'The condensate never left to a full slug once the line was warm', pts: 5, maintain: true, check: (s) => s.stl.maxCond < SL.slug.m },
      { text: 'The trap or the insulation seen to (job started or done)', pts: 5, within: 4500, check: (s) => s.mt.jobs.some((j) => j.id === 'stltrap' || j.id === 'stlinsul') || s.mt.hist.some((r) => (r.id === 'stltrap' || r.id === 'stlinsul') && r.res === 'done') },
    ],
  },
  {
    id: 'scfault', title: '78. Short circuit in a starter at manoeuvring: the generator breaker settings a service engineer left behind, selectivity or blackout', level: 'Management', ic: 'standby', minutes: 60,
    stcw: 'A-III/2 \u00b7 manage operation of electrical and electronic control equipment \u00b7 A-III/1 \u00b7 operate electrical, electronic and control systems \u00b7 maintain a safe engineering watch · A-III/6 · operate generators and distribution systems',
    brief: 'Stand-by for manoeuvring with two sets on the board. A service engineer tested the generator breakers in port and left their instantaneous elements at 4 x In; the hand-over note says only \u201cbreaker tests done\u201d. Within a quarter of an hour the starter of No.1 main sea water pump is going to flash over at the load terminals of its breaker - nobody knows that yet. Review the protection on the short-circuit page against the cases of 46 CFR 111.51 (the fault at the load terminals of each device, cleared by the nearest device alone) and set the instantaneous elements right: above the most any one set can give (about 10 x In asymmetrical) so that a consumer fault is left to the motor breaker, and on, so that a generator fault is cleared by its own breaker. Then deal with the fault: the stand-by pump, the faulted circuit isolated and its insulation tested, the job raised. The work runs at twenty times real time.',
    hints: [
      'Page "Short circuit": the table shows what each generator breaker sees for a fault at the starter\u2019s breaker terminals - about 6 x In, 9 x In asymmetrical. An instantaneous element at 4 x In trips on that with the motor breaker: both sets off the board, blackout. Use the + button to 10.5 or 11 x In; the verdict lines turn to "selective".',
      'Do not switch the instantaneous OFF: a fault in a generator\u2019s own terminals is then cleared only by every short-time element timing out together after 0.4 s - the same blackout. The regulation (46 CFR 111.12-11) allows the instantaneous element where three or more sets can be paralleled, set just above the most any one set can give.',
      'After the fault: No.2 SW pump on (the stand-by starts by itself if it was selected), No.1 isolated and locked off, its insulation tested on the "Insulation & protection" page (it reads nil), the terminal-box job raised from the short-circuit page.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; sim.set('mec.loc', 'ecr', null); s.sc.ii = [4, 4, 4]; s.sc.records = []; s.sc.last = { t: -1e9, site: '', text: '' }; s.sc.nonSel = 0; s.sc.tNonSel = -1e9; s.sc.n = 0; if (!s.m.swp2.stby && !s.m.swp2.on) sim.motor('swp2', 'stby'); },
    events: [
      { at: 60, run: msg('Chief engineer: the service engineer\u2019s report says the generator breakers were tested and the settings changed - check them on the short-circuit page before we are in the channel.') },
      { at: 900, run: (sim) => sim.fault('sc_swp1cub', 1) },
      { at: 905, run: msg('Bridge: we saw the lights flicker - is everything all right down there?') },
    ],
    tasks: [
      { text: 'Generator breaker settings made selective before the fault (instantaneous elements above the most one set can give)', pts: 25, within: 895, check: (s) => allSelective(s) },
      { text: 'No blackout', pts: 20, maintain: true, check: (s) => s.el.boCount === 0 },
      { text: 'The fault cleared by the motor breaker alone (no generator breaker tripped)', pts: 15, from: 900, within: 2700, check: (s) => s.sc.n > 0 && s.sc.nonSel === 0 && /motor breaker/.test(s.sc.cleared) },
      { text: 'No.2 SW pump running within two minutes of the fault', pts: 10, from: 900, within: 1020, check: (s) => s.m.swp2.on },
      { text: 'No.1 SW pump isolated and locked off within ten minutes', pts: 10, from: 900, within: 1500, check: (s) => !!s.m.swp1.iso && !s.m.swp1.on },
      { text: 'Insulation of the No.1 SW pump circuit tested after the fault', pts: 10, from: 900, within: 2700, check: (s) => !!(s.ins.tested && s.ins.tested.swp1 && s.ins.tested.swp1.t > 900) },
      { text: 'Terminal box renewal raised (job started or done)', pts: 5, from: 900, within: 2700, check: (s) => s.mt.jobs.some((j) => j.id === 'scbox') || s.mt.hist.some((r) => r.id === 'scbox' && r.res === 'done') },
      { text: 'Settings still selective at the end', pts: 5, from: 2700, within: 3600, check: (s) => allSelective(s) },
    ],
  },
  {
    id: 'blrvapour', title: '79. Unburnt fuel in a standing boiler furnace: the smell at the burner front, the burner in AUTO, the purge that makes the spark safe', level: 'Operational', ic: 'inport', minutes: 60,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 A-III/4 \u00b7 for keeping a boiler watch \u00b7 maintain a safe engineering watch',
    brief: 'In port with the boiler standing in AUTO since the last cut-out forty minutes ago; its burner fuel valve has been passing and the furnace, cooling, holds a kilogram of oil with its vapour. The oiler reports a smell of oil at the burner front and a haze at the peep-hole. The burner will start by itself at the cut-in pressure in a few minutes: a pre-purge of five air changes removes the vapour but not the oil that goes on evaporating, and the spark would find it. Take the burner out of AUTO and off, have the fuel valve overhauled and the furnace cleaned (jobs, the burner off), purge by hand, and only then light up. The work runs at twenty times real time.',
    hints: [
      'Page "Burner management": the vapour bar and the alarm. AUTO means the sequence starts by itself at the cut-in pressure - switch AUTO off and the burner OFF first.',
      'The jobs: FUEL VALVE (3 h) stops the leak; CLEAN FURNACE (2 h, the furnace cooled) removes the oil. Then PURGE BY HAND until the five air changes are complete and the vapour is below a tenth of the limit; then BURNER ON.',
      'A light-up with oil in the furnace, even after a full purge, finds an explosive mixture at the spark: the casing and burner front gone, the boiler out of service for two days. 46 CFR 62.35-20: the purge is the regulation\u2019s way to make the spark safe; it assumes the fuel valves are tight.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; sim.set('mec.loc', 'ecr', null); const b = s.stm.brn, x = s.bm; b.sw = 1; b.auto = 1; b.state = 'off'; b.trip = ''; b.load = 0; s.m.bfd.cmd = 0; s.m.bfp.cmd = 0; s.stm.p = 7.3; s.stm.pHdr = 7.3; Object.assign(x, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0, puffs: 0, fails: 0, start: 0, events: [], last: { t: -1e9, text: '', p: 0 }, needPurge: 0, emergency: 0, postMan: 0, lastPurge: 5, lelAtTrial: 0 }); x.lel = (x.vap * 1000) / BM.V / BM.lel; sim.fault('bms_valve_leak', 1); },
    events: [
      { at: 45, run: msg('Oiler: there is a strong smell of oil at the boiler front and a haze at the peep-hole - the burner is not firing.') },
    ],
    tasks: [
      { text: 'Burner switched off and out of AUTO before it starts by itself', pts: 20, within: 900, check: (s) => !s.stm.brn.sw && !s.stm.brn.auto && s.bm.start === 0 },
      { text: 'No furnace puff or explosion', pts: 25, maintain: true, check: (s) => s.bm.n === 0 },
      { text: 'Fuel valve overhauled (job started or done) within 30 minutes', pts: 10, within: 1800, check: (s) => s.mt.jobs.some((j) => j.id === 'bmsvalve') || s.mt.hist.some((r) => r.id === 'bmsvalve' && r.res === 'done') },
      { text: 'Furnace cleaned (job done)', pts: 10, within: 3300, check: (s) => s.mt.hist.some((r) => r.id === 'bmsclean' && r.res === 'done') },
      { text: 'Vapour below a tenth of the limit at the trial for ignition (purged by hand before the start)', pts: 15, within: 3600, check: (s) => s.bm.start > 0 && s.bm.lelAtTrial < 0.1 && s.bm.lastPurge >= 4.5 },
      { text: 'Boiler firing again within the hour', pts: 15, within: 3600, check: (s) => s.stm.brn.state === 'fire' },
      { text: 'No lock-out from a failed trial', pts: 5, maintain: true, check: (s) => s.bm.fails === 0 },
    ],
  },
  {
    id: 'heavyweather', title: '80. Heavy weather on the beam: synchronous rolling, the sumps and the boiler, racing, and the advice to the bridge', level: 'Operational', ic: 'sea', minutes: 75,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 operate main and auxiliary machinery \u00b7 A-III/2 \u00b7 manage the operation of propulsion plant machinery',
    brief: 'Full away in a rising sea that comes on the starboard beam with a long swell. The main engine sump was not topped up in port and stands near its alarm limit. Within ten minutes the roll resonates - the encounter period of the swell meets the natural roll period - and the oil moves away from the sump suction at every roll: the LO pressure dips, the generator sumps are low too, the boiler level reading swings. Top up the sumps, keep the boiler level normal, put the high sea chest on, and advise the bridge to alter course: the master answers a few minutes later. Then the sea is on the quarter and the propeller comes near the surface in the troughs - ease the speed if the engine races. The work runs at ten times real time.',
    hints: [
      'Page "Heavy weather": T\u1d07 against T\u0280 - the synchronous rolling lamp. Below: the effective sump (level less what the roll moves away). FILL opens the LO filling valve (3 m\u00b3 an hour); the generator sumps are filled on the generator auxiliaries page.',
      'ADVISE THE BRIDGE: the master alters course away from the sea after a few minutes; the roll falls, the emergence rises on the quarter - watch the races and ease the telegraph if the engine races repeatedly (46 CFR has nothing on this; it is seamanship).',
      'The boiler level reading swings with the roll: with the level kept normal the low-low switch stays clear. The high sea chest needs 2.5 m of water over it in this weather; the low chest draws air in the troughs.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); s.lo.charge = Math.min(s.lo.charge, 11); if (s.dga) for (const g of s.dga.g) g.sump = Math.min(g.sump, 0.55); seakeepingAction(s, 'sea', { hs: 2.5, tw: 16, from: (s.ship.heading + 90) % 360 }); sim.set('env.weather', 0.5, null); s.sk.maxRoll = 0; s.sk.nRace = 0; s.sk.advised = 0; s.sk.adviceT = -1; s.sk.turned = 0; },
    events: [
      { at: 60, run: msg('Bridge: the swell is building on the starboard beam and we are starting to roll; wind force 8 forecast.') },
      { at: 300, run: (sim) => { seakeepingAction(sim.s, 'sea', { hs: 4 }); sim.set('env.weather', 0.65, null); } },
      { at: 600, run: (sim) => { seakeepingAction(sim.s, 'sea', { hs: 5 }); sim.set('env.weather', 0.8, null); sim.log('BRIDGE Master: we are rolling heavily - is the engine room all right? Tell me if you need a course change.', 'msg'); } },
    ],
    tasks: [
      { text: 'ME LO sump filling started within 15 minutes', pts: 15, within: 900, check: (s) => !!s.v.loFill },
      { text: 'No ME slow-down or shut-down from the LO pressure', pts: 20, maintain: true, check: (s) => !(s.mec.sld && /LO inlet/.test(s.mec.sldReason)) && !(s.mec.sd && /LO inlet/.test(s.mec.sdReason)) && !s.el.blackout },
      { text: 'Generator sumps topped up (above 65 %) within 25 minutes', pts: 10, within: 1500, check: (s) => !s.dga || s.dga.g.every((g) => g.sump > 0.65 || g.sump === undefined) },
      { text: 'High sea chest in service in the heavy weather', pts: 10, from: 600, within: 1800, check: (s) => s.v.swHigh > 0.5 },
      { text: 'Bridge advised to ease the rolling within 20 minutes of the heavy roll', pts: 15, from: 600, within: 1800, check: (s) => s.sk.advised > 0 },
      { text: 'No boiler burner trip from the level in the roll', pts: 10, maintain: true, check: (s) => !/level/i.test(s.stm.brn.trip || '') },
      { text: 'The engine never above 120 rpm in the racing (ease the speed if it races)', pts: 10, maintain: true, check: (s) => s.me.rpm < 120 },
      { text: 'No blackout', pts: 10, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'bessfault', title: '81. A battery module warming up at manoeuvring: the cooling unit, the management\u2019s trip, the gas alarm, the water mist', level: 'Management', ic: 'standby', minutes: 60,
    stcw: 'A-III/2 \u00b7 manage operation of electrical and electronic control equipment \u00b7 A-III/1 \u00b7 maintain a safe engineering watch \u00b7 control fire-fighting operations · A-III/6 · monitor electrical, electronic and control systems',
    brief: 'Stand-by for departure with the battery on the board in peak shaving, the bow thruster in use. A cell in module 3 has an internal short and the battery cooling unit trips as the manoeuvre begins. The module warms a degree a minute: the temperature alarm, then the management\u2019s disconnection at 55 \u00b0C - and, if the cooling is not back, the runaway at 150 \u00b0C with hydrogen and carbon monoxide into the battery space. Have the cooling unit repaired at once (job, the converter open), keep the ventilation running, and if the gas alarm comes release the water mist into the rack and keep everyone out. The power management starts a set for the thruster when the battery drops out. The work runs at ten times real time.',
    hints: [
      'Page "Battery energy storage": the modules\u2019 temperatures, the cooling-unit lamp (off: the fault), the COOLING UNIT job (4 h, the converter open). Open the converter yourself - the management would trip it at 55 \u00b0C anyway.',
      'The cooling back in time holds the module below the runaway; the module cools and the trip can be reset. If it climbs past 70 \u00b0C with the cooling still out, RELEASE SUPPRESSION: the water mist into the rack holds it. Past 150 \u00b0C the runaway comes anyway - the gas alarm, ventilation ON, nobody in the space.',
      'With the fan stopped during a runaway the hydrogen passes its limit and the burning module lights it. The sets: the power management starts the next set for the thruster once the battery is gone (EMSA guidance 2023, 1.1.4, 2.2.1.1, 2.2.2).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); const x = s.bs; Object.assign(x, { cb: 1, mode: 'peak', soc: 0.75, trip: '', esd: 0, run: 0, runaway: Array(BS.nMod).fill(0), runT: Array(BS.nMod).fill(0), damaged: 0, exploded: 0, tMod: Array(BS.nMod).fill(30), h2: 0, co: 0, vent: 1, supp: 0, events: [] }); sim.motor('btp', 'start'); },
    events: [
      { at: 60, run: msg('Bridge: thruster will be used for the next twenty minutes - we are coming off the berth.') },
      { at: 120, run: (sim) => { sim.motor('bt', 'start'); sim.set('bt.cmd', 0.7, null); } },
      { at: 300, run: (sim) => { sim.fault('bs_cell', 0.5); sim.fault('bs_cool', 1); } },
      { at: 1500, run: (sim) => { sim.set('bt.cmd', 0, null); sim.motor('bt', 'stop'); } },
    ],
    tasks: [
      { text: 'Cooling unit repair started within 10 minutes of the module temperature alarm', pts: 20, from: 300, within: 2400, check: (s) => s.mt.jobs.some((j) => j.id === 'bscool') || s.mt.hist.some((r) => r.id === 'bscool' && r.res === 'done') },
      { text: 'Converter opened by the engineer before the management tripped it (or ESD)', pts: 10, from: 300, within: 2400, check: (s) => (!s.bs.cb || s.bs.esd) && !s.bs.trip },
      { text: 'No thermal runaway', pts: 25, maintain: true, check: (s) => s.bs.run === 0 },
      { text: 'Battery space ventilation running throughout', pts: 10, maintain: true, check: (s) => !!s.bs.vent },
      { text: 'Water mist released into the rack before the module reached 100 \u00b0C, if the cooling was not back', pts: 10, maintain: true, check: (s) => Math.max(...s.bs.tMod) < 100 || !!s.bs.supp },
      { text: 'Thruster manoeuvre kept: a second set on the board within three minutes of the battery dropping out', pts: 10, from: 1200, within: 2400, check: (s) => s.el.gen.filter((g) => g.cb).length >= 2 || s.bs.cb },
      { text: 'The module held at the end: below 100 \u00b0C with the cooling back or the water mist on (the cell short stays until the module is renewed)', pts: 10, from: 2700, within: 3600, check: (s) => Math.max(...s.bs.tMod) < 100 && (!s.f.bs_cool || !!s.bs.supp) },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'vibround', title: '82. The vibration round finds a bearing: zone C on No.1 SW pump, the trend, the change-over, the overhaul before the failure', level: 'Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/2 \u00b7 manage safe and effective maintenance and repair procedures \u00b7 detect and identify the cause of machinery malfunctions \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'At sea, the planned vibration round is due (every 720 running hours; the record on the page "Condition monitoring"). Time runs at twenty running hours an hour. One machine has a rolling bearing on its way out and one a coupling that was never aligned after its last overhaul. The round, the readings against the zones, the spectrum that names the defect, the trend; the machine in zone C changed over to its stand-by before the bearing goes, isolated, overhauled, and the stand-by arrangement restored. A bearing that is let run fails and trips the motor: the stand-by must be ready.',
    hints: [
      'Page "Condition monitoring": DE and NDE measure a running machine (the stand-by machines are not running - start them to measure them, then stop them). The zone is the overall velocity against 1.4 / 2.8 / 4.5 mm/s. The spectrum names the defect: a bearing shows its own frequency (3.5x) and a high-frequency floor, a coupling 2x, unbalance 1x, loose bolts all the harmonics.',
      'A bearing defect grows with the running hours and fast past the half: zone C today is zone D within the week at this rate. Change over to the stand-by (page "Cooling": start No.2, stop No.1), isolate and lock off (page "Maintenance"), sign the overhaul permit (OVERHAUL on the vibration page or the maintenance list), restore the stand-by selection afterwards.',
      'The coupling in zone B with a 2x line is a planned job, not an emergency: an alignment when the pump is next stopped. The round is complete when all twelve machines have a reading; the record is signed off with the ROUND DONE job (ISO 20816-3 zones, commonly quoted boundaries).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; sim.set('mec.loc', 'ecr', null); sim.fault('vib_bear_swp1', 0.32); sim.fault('vib_mis_lop1', 0.22); if (s.vm) { s.vm.scale = 20; s.vm.roundH = s.vm.hours - 700; s.vm.rounds = 0; s.vm.roundsDone = 0; s.vm.measured = 0; s.vm.roundOpen = 0; s.vm.measuredIds = {}; } },
    events: [
      { at: 60, run: msg('Chief engineer: the vibration round is due today - do the twelve machines and bring me the readings; anything in C or D I want to hear about at once.') },
      { at: 1500, run: msg('Chief engineer: the cooling water - if No.1 SW pump is the one, change over now and we overhaul it this watch.') },
    ],
    tasks: [
      { text: 'The round complete: all twelve machines measured within 25 minutes', pts: 15, from: 0, within: 1500, check: (s) => s.vm.rounds >= 1 || s.vm.measured >= 12 },
      { text: 'No.1 SW pump measured and found in zone C or worse', pts: 10, from: 0, within: 1500, check: (s) => s.vm.m.swp1.last >= 0 && s.vm.m.swp1.v >= VM.zones[1] },
      { text: 'No.1 SW pump stopped with No.2 running before its reading reached zone D', pts: 20, from: 0, within: 2700, check: (s) => !s.m.swp1.on && s.m.swp2.on && components(s, 'swp1').overall < VM.zones[2] },
      { text: 'No bearing failure (no monitored machine tripped by its bearing)', pts: 20, maintain: true, check: (s) => !Object.values(s.vm.m).some((m) => m.failed) },
      { text: 'Sea water pressure held throughout the change-over (no SW low pressure alarm)', pts: 10, maintain: true, check: (s) => !(s.al.st['SW-PL'] && s.al.st['SW-PL'].a) },
      { text: 'No.1 SW pump isolated and its overhaul started (the permit signed)', pts: 10, from: 0, within: 3000, check: (s) => s.mt.jobs.some((j) => j.id === 'm_swp1') || s.mt.hist.some((r) => r.id === 'm_swp1' && r.res === 'done') },
      { text: 'The record signed off (ROUND DONE job)', pts: 5, from: 0, within: 3600, check: (s) => s.mt.hist.some((r) => r.id === 'vbround' && r.res === 'done') },
      { text: 'The LO pump\u2019s misalignment named: an alignment permit raised or the job in the planned list is left for the next stop (the pump still running)', pts: 5, from: 1800, within: 3600, check: (s) => s.vm.m.lop1.last >= 0 && (s.m.lop1.on || s.mt.jobs.some((j) => j.id === 'vbalign_lop1') || s.mt.hist.some((r) => r.id === 'vbalign_lop1' && r.res === 'done')) },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'fuelbunker', title: '83. A paraffinic delivery: the spot test before the hose, segregation, the heel, the tank heating, the purifier set for the cat fines', level: 'Management', ic: 'inport', minutes: 95,
    stcw: 'A-III/2 \u00b7 manage fuel, lubrication and ballast operations \u00b7 A-III/1 \u00b7 operate fuel systems and pumping systems \u00b7 MARPOL Annex VI awareness',
    brief: 'In port, a delivery of 150 m\u00b3 of 0.50 % fuel is due into the starboard bunker tank, which holds a 25 m\u00b3 heel of the fuel on board. The barge sample is on board. The delivery is from another refinery stream: paraffinic, with a pour point near 40 \u00b0C and cat fines near the limit. The spot test before the hose is connected, the decision on where it goes and how it is kept apart, the heating of the tank it goes into, the purifier set for the fines, and the settling tank run down before the new stem is ever transferred into it.',
    hints: [
      'Page "Fuel quality": SAMPLE A the bunker tank S, SAMPLE B the delivery, 50:50, START TEST - the result in an hour of simulated time (the clock runs at 1\u00d7; use the time scale). The preview columns show what each tank\u2019s blend with the delivery would rate. Rating 4 or 5: do not commingle - the delivery goes into the tank with the smallest heel, and the fuel on board is burnt from the port tank.',
      'The delivered fuel\u2019s pour point is high: the tank set point (page "Fuel oil service": bunker tank heating) goes to the pour point plus 10 \u00b0C. Cat fines near 60 mg/kg: the purifier at 98 \u00b0C, throughput and discharge interval reduced (page "Separators").',
      'The settling tank holds the old stem: it is run down low before the new stem is transferred into it, and the transfer is never from both bunker tanks together. In this hour the right answer is to transfer nothing from the new tank (JIG Section 3, segregation and the heel).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.fault('fq_incompat', 0.8); sim.fault('fq_pour', 1); sim.fault('fq_alsi', 0.45); s.fo.bunkS.vol = 25; s.fo.bunkP.vol = 300; s.fo.ftpAuto = 0; sim.motor('ftp', 'stop'); if (s.fq) { s.fq.test.log = []; s.fq.mixed = null; s.fq.bunker.total = 0; } },
    events: [
      { at: 60, run: msg('Chief engineer: the barge is alongside - 150 cubes into the starboard tank. Run the spot test with the barge sample first; I want the rating before the hose goes on.') },
      { at: 1500, run: msg('Chief engineer: the delivery note says pour point 40 and Al+Si 59 - set the tank heating and the purifiers accordingly.') },
      { at: 4600, run: msg('Second engineer: shall I transfer from the starboard tank to the settling tank? It is down to 35 cubes.') },
    ],
    tasks: [
      { text: 'Spot test of the delivery with the starboard tank at 50:50 completed before the bunkering started', pts: 20, from: 0, within: 4500, check: (s) => s.fq.test.log.some((r) => (r.a === 'new' || r.b === 'new') && r.ratio === 50 && (s.fq.bunker.total === 0 || r.t < (s.fq.events.find((e) => /bunkering started/.test(e.text)) || { t: 1e9 }).t)) },
      { text: 'The delivery taken into the starboard tank (150 m\u00b3, the tank with the heel), not the port tank', pts: 15, from: 0, within: 5700, check: (s) => s.fq.bunker.total >= 140 && s.fq.bunker.tank === 'bunkS' && s.fo.bunkP.b < 0.02 },
      { text: 'Bunker tank heating set point at the delivered fuel\u2019s pour point plus 10 \u00b0C or more (48 \u00b0C)', pts: 10, from: 1500, within: 5700, check: (s) => s.fo.spBunk >= 48 && !!s.v.stmBunk },
      { text: 'Purifier set for the cat fines: feed 98 \u00b0C, discharge interval 30 min or less', pts: 10, from: 1500, within: 5700, check: (s) => s.fo.purT >= 97 && s.fo.purInt <= 30 },
      { text: 'The new stem never transferred into the settling tank while it held more than 15 m\u00b3 of the old (segregation kept)', pts: 20, maintain: true, check: (s) => !s.fq.mixed || s.fq.mixed.vol <= 15 },
      { text: 'No sediment alarm on the settling or service tank', pts: 10, maintain: true, check: (s) => !(s.al.st['FQ-SETT'] && s.al.st['FQ-SETT'].a) && !(s.al.st['FQ-SED'] && s.al.st['FQ-SED'].a) },
      { text: 'Both bunker tank suctions never open to the transfer pump together', pts: 10, maintain: true, check: (s) => !(s.v.foBunkP && s.v.foBunkS && s.m.ftp.on) },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'fuelsludge', title: '84. Sludge in the fuel system at sea after a commingled transfer: the purifier, the auto filter, the fuel pumps, the clean tank', level: 'Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/2 \u00b7 manage fuel operations \u00b7 detect and identify the cause of machinery malfunctions \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'At sea at full speed. Two days ago the new paraffinic stem was transferred into a settling tank still holding the old fuel: the blend is unstable and its sludge has reached the service tank and the circulation loop. The auto filter\u2019s differential pressure is climbing, the purifiers\u2019 sludge spaces fill before the discharge interval, and the fuel pumps begin to stick. Keep the engine running: the filter, the purifiers, the settling tank run down and refilled from the clean port tank, the purifier throughput, the pumps.',
    hints: [
      'Page "Fuel quality": the sediment in the settling and service tanks and the loop; the auto filter\u2019s clogging. Clean the filter candles (job "FO automatic filter") when the differential pressure alarm comes; shorten the purifier discharge interval and run both purifiers; feed from the clean port tank only (bunker P open, bunker S shut) and run the settling tank down so the clean oil replaces the blend.',
      'A fuel pump that sticks shows on the page (cyl %) and in the exhaust temperatures; its overhaul is a job at reduced load. Do not try a change-over to MDO faster than 2 \u00b0C/min to get away from the sludge.',
      'The lesson is prevention (exercise 83); here the plant is kept alive while the blend is burnt or purified out (JIG Section 3: watch the filter and mixing-tank differential pressures).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.fault('fq_incompat', 0.8); if (s.fq) { s.fq.B = { ...stemOf(s) }; s.fq.loop.sed = 0.16; s.fq.loop.b = 0.3; } s.fo.bunkS.b = 0.86; s.fo.bunkS.sed = 0.13; s.fo.bunkS.vol = 160; s.fo.sett.b = 0.35; s.fo.sett.sed = 0.22; s.fo.serv.b = 0.3; s.fo.serv.sed = 0.17; s.fo.filt = 0.15; sim.valve('foBunkP', 0); sim.valve('foBunkS', 1); },
    events: [
      { at: 60, run: msg('Chief engineer: the auto filter is flushing every few minutes and No.1 purifier shot sludge twice in the last hour. That transfer from the starboard tank was a mistake - get us onto the port tank and keep the engine running.') },
      { at: 1800, run: msg('Bridge: we can reduce to half speed for an hour if you need it, but not stop.') },
    ],
    tasks: [
      { text: 'Feed changed to the clean port bunker tank: bunker P open, bunker S shut to the transfer pump', pts: 15, from: 0, within: 900, check: (s) => !!s.v.foBunkP && !s.v.foBunkS },
      { text: 'Purifier discharge interval shortened to 30 min or less, both purifiers running', pts: 15, from: 0, within: 1500, check: (s) => s.fo.purInt <= 30 && s.m.hpur1.on && s.m.hpur2.on },
      { text: 'Auto filter candles cleaned when the differential pressure rose (job done or started)', pts: 15, from: 0, within: 3600, check: (s) => s.mt.hist.some((r) => r.id === 'fofilt' && r.res === 'done') || s.mt.jobs.some((j) => j.id === 'fofilt') },
      { text: 'Main engine kept running throughout (no shutdown, no stop)', pts: 20, maintain: true, check: (s) => Math.abs(s.me.rpm) > 30 },
      { text: 'No fuel change-over faster than 2 \u00b0C/min (no thermal shock event)', pts: 10, maintain: true, check: (s) => s.fq.nStick === 0 || s.fq.shockMax < 2.5 },
      { text: 'Settling tank recovered by the end: the clean port oil has diluted the blend (sediment under 0.17 %, less than a quarter of the new stem); the service tank follows over the next days', pts: 15, from: 2700, within: 3600, check: (s) => s.fo.sett.sed < 0.17 && s.fo.sett.b < 0.25 },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
      { text: 'No venting box gas alarm', pts: 5, maintain: true, check: (s) => !(s.al.st['FO-MIX-GAS'] && s.al.st['FO-MIX-GAS'].a) },
    ],
  },
  {
    id: 'egcport', title: '85. Approaching a port that prohibits open-loop discharge: closed loop before the limit, the bleed-off treatment, the allowance, the record', level: 'Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/2 \u00b7 manage operation of the ship\u2019s machinery \u00b7 monitor and control compliance with legislative requirements (MARPOL Annex VI) \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'At sea on 2.7 % sulphur fuel with the scrubber in open loop. The next port prohibits open-loop discharge inside its limits, twenty minutes ahead. The change to closed loop (recirculation, caustic soda dosing, the process water pH), the bleed-off that accumulates and the treatment unit that discharges it with monitoring; when the unit\u2019s filter fails the treated effluent exceeds the PAH limit and the 15-minute allowance starts running - zero discharge or the unit stopped; the recorder, the nitrate sample while still discharging, the log entry.',
    hints: [
      'Page "Scrubber wash water": the port rule lamp comes on with the message; CLOSED LOOP, then on the "Exhaust gas cleaning" page the recirculation valve open, the sea suction and overboard shut, the alkali dosing pump started. The process water pH must hold above 6 (EGC-PROC).',
      'The holding tank already has 12 m\u00b3 of bleed-off: TREATMENT ON discharges it through the unit with monitoring (PAH, turbidity after treatment). If the effluent PAH goes above the flow-normalised limit, the guidelines allow 15 minutes in any 12 hours: stop the discharge (ZERO DISCHARGE or TREATMENT OFF) inside that time.',
      'Before the ban begins: DRAW SAMPLE for the nitrate analysis (one within three months of the survey). Keep the recorder running throughout; the residue is landed in port later (MEPC.259(68) 10.1 to 10.4).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.set('fo.sel', 0, null); sim.set('egc.mode', 'open', null); sim.valve('scrSea', 1); sim.valve('scrOvb', 1); sim.valve('scrRec', 0); if (!s.m.scrp1.on) sim.motor('scrp1', 'start'); if (!s.m.scrp2.on) sim.motor('scrp2', 'start'); sim.set('egc.damper', 1, null); s.egc.hold = 12; s.egc.naoh = 10; s.egc.procPh = 7.5; if (s.ew) { s.ew.olBan = 0; s.ew.zero = 0; s.ew.botu.on = 0; s.ew.nonComp = 0; s.ew.allow = { pah: 0, turb: 0, t0: s.t }; s.ew.sample = null; s.ew.log = []; s.ew.rec = []; s.ew.recOn = 1; } },
    events: [
      { at: 120, run: msg('Bridge: port limits in twenty minutes. The port notice says no open-loop scrubber discharge inside the limits; closed loop or compliant fuel.') },
      { at: 1320, run: (sim) => { egcwashAction(sim.s, 'ban', 1); sim.log('EGC inside the port limits: open-loop discharge prohibited', 'event'); } },
      { at: 2400, run: (sim) => sim.fault('ew_botu', 0.25) },   // a partial failure: the effluent above the limit but inside the 100 % band, where the 15-minute allowance applies
      { at: 2460, run: msg('Chief engineer: the bleed-off unit\u2019s outlet reads dirty - the filter must have gone. You have fifteen minutes of grace, use less.') },
    ],
    tasks: [
      { text: 'Closed loop lined up before the port limit: mode closed, recirculation open, sea suction and overboard shut', pts: 20, from: 120, within: 1320, check: (s) => s.egc.mode === 'closed' && !!s.v.scrRec && !s.v.scrSea && !s.v.scrOvb },
      { text: 'Caustic soda dosing pump running in closed loop', pts: 10, from: 120, within: 1500, check: (s) => s.egc.mode === 'closed' && !!s.m.naohp.on },
      { text: 'Nitrate sample drawn from the overboard discharge before the port limit', pts: 10, from: 0, within: 1320, check: (s) => !!s.ew.sample },
      { text: 'No open-loop discharge inside the port limits', pts: 15, maintain: true, check: (s) => !(s.al.st['EW-BAN'] && s.al.st['EW-BAN'].a) },
      { text: 'Bleed-off treatment unit started (the holding tank discharged with monitoring)', pts: 10, from: 1320, within: 2400, check: (s) => !!s.ew.botu.on },
      { text: 'Effluent PAH exceedance stopped inside the 15-minute allowance (zero discharge or treatment off)', pts: 15, from: 2400, within: 3300, check: (s) => !!s.ew.zero || !s.ew.botu.on },
      { text: 'No PAH exceedance beyond the allowance', pts: 10, maintain: true, check: (s) => !(s.al.st['EW-PAH'] && s.al.st['EW-PAH'].a) },
      { text: 'Process water pH held (no closed-loop low pH alarm)', pts: 5, maintain: true, check: (s) => !(s.al.st['EGC-PROC'] && s.al.st['EGC-PROC'].a) },
      { text: 'Recorder running throughout (no data gap)', pts: 5, maintain: true, check: (s) => !(s.al.st['EW-REC'] && s.al.st['EW-REC'].a) },
    ],
  },
  {
    id: 'slopdecant', title: '86. Decanting the slop tank after crude oil washing: the monitor started, the interface watched, the discharge stopped by the operator, the 50-mile line, the Oil Record Book', level: 'Management', ic: 'sea', minutes: 60,
    stcw: 'A-III/2 \u00b7 monitor and control compliance with legislative requirements (MARPOL Annex I) \u00b7 manage fuel, lubrication and ballast operations \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'On the ballast passage after crude oil washing, the slop tank has settled for eight hours: about 140 m\u00b3 of water under a 45 m\u00b3 oil layer. The ship is 70 miles from the nearest land, en route, outside special areas; the coast will be inside 50 miles in about 55 minutes. The monitoring system is started and brought to operational before the overboard valve can open (the interlock); the water is decanted from the bottom at a rate the time allows; the oil content and the water above the suction are watched and the discharge stopped by the operator before the oil layer is drawn in and the system stops it at 30 l/nm; the Oil Record Book entry is made.',
    hints: [
      'Page "Slop tank decanting": SYSTEM START runs the flushing and the zero check (about 90 s); the overboard valve will not open before "operational" (MEPC.108(49) 3.4). Pump at 300 m\u00b3/h to finish before the 50-mile line, overboard open through the monitor.',
      'Watch the oil content and the water above the suction: below 0.8 m the oil layer is drawn in, the rate climbs past 30 l/nm and the system closes the valve (6.12.1). Stop with half a metre of water left: OVERBOARD CLOSE, then the pump. The total for the voyage is 1/30 000 of the previous cargo (1 800 litres here).',
      'Inside 50 miles of land no discharge is permitted (regulation 34, paraphrased): the bridge calls the line. OIL RECORD BOOK ENTRY after the discharge; the recorder keeps the start, stop, ten-minute and alarm records.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); if (s.od) { Object.assign(s.od, { mode: 'off', seq: 0, ovb: 0, alarm: '', fail: '', stopped: 0, override: 0, total: 0, dischargedW: 0, illegal: 0, distLand: 70, special: 0, rec: [], orb: [], events: [] }); s.od.pump.on = 0; s.od.tank = { vW: 140, vO: 45, tSettle: 8 * 3600 }; } },
    events: [
      { at: 60, run: msg('Chief engineer: decant the slop tank through the ODME now - we are 70 miles off and closing the coast; the bridge will call the 50-mile line. Entry in the Oil Record Book when you are done.') },
      { at: 1800, run: (sim) => { odmeAction(sim.s, 'land', 60); } },
      { at: 2700, run: (sim) => { odmeAction(sim.s, 'land', 55); sim.log('Bridge: 55 miles off the coast, the 50-mile line in ten minutes', 'event'); } },
      { at: 3300, run: (sim) => { odmeAction(sim.s, 'land', 48); sim.log('Bridge: inside the 50-mile line', 'event'); } },
    ],
    tasks: [
      { text: 'Monitoring system started and operational within 10 minutes', pts: 10, from: 0, within: 600, check: (s) => s.od.mode === 'on' },
      { text: 'Discharge overboard started through the monitor (the pump and the valve) within 20 minutes', pts: 15, from: 0, within: 1200, check: (s) => s.od.dischargedW > 5 },
      { text: 'Most of the settled water decanted (less than 50 m\u00b3 left) before the 50-mile line', pts: 15, from: 0, within: 3300, check: (s) => s.od.tank.vW < 50 },
      { text: 'Discharge stopped by the operator, not by the system (no automatic stop)', pts: 20, maintain: true, check: (s) => s.od.stopped === 0 },
      { text: 'At least 0.3 m of water kept above the suction (the oil layer not drawn in)', pts: 10, maintain: true, check: (s) => waterHead(s.od.tank) >= 0.3 || !s.od.pump.on },
      { text: 'No unlawful discharge (inside 50 miles, not en route, monitor not operating)', pts: 15, maintain: true, check: (s) => s.od.illegal === 0 },
      { text: 'Total oil discharged well inside 1/30 000 of the previous cargo', pts: 5, maintain: true, check: (s) => s.od.total < 0.5 * s.od.limitTotal },
      { text: 'Oil Record Book entry made after the discharge', pts: 10, from: 1200, within: 3600, check: (s) => s.od.orb.length > 0 && !s.od.ovb },
    ],
  },
  {
    id: 'bwexchange', title: '87. Ballast water exchange at sea: the step checked on the loading computer, the fore peak by the sequential method, a wing tank by flow-through, the draughts, the slack tanks, the record', level: 'Management', ic: 'sea', minutes: 240,
    stcw: 'A-III/2 \u00b7 manage fuel, lubrication and ballast operations \u00b7 monitor and control compliance with legislative requirements (the Ballast Water Management Convention) \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'On the ballast passage, 260 miles off in 2 400 m of water, the sea 1.5 m: the port water in the fore peak and the wing tanks must be exchanged to the D-1 standard before arrival. Each step checked on the loading computer before the valves move: the fore peak by the sequential method first (empty, refill - about three hours with both pumps on the treatment by-pass), then No.1 (P) by flow-through - the full tank kept pumping, the overflow out of the air pipe, three volumes to D-1 - started in the fourth hour. One side emptied alone heels the ship; both pairs at once bring the bending moment near its limit and the free surface pulls GM down. The record book entries. Four hours of simulated time: use the time scale.',
    hints: [
      'Page "Loading computer": select the tanks and the level, CHECK THE STEP - shear, bending and free surface for that state. Sequential: empty the fore peak (suction, overboard, both pumps), refill it from the sea (sea, discharge), then No.1 pair the same way. A tank is exchanged when 95 % of its water is new.',
      'Page "Ballast": the valves bal_fpt, bal_w1p with the suction/overboard pair to empty and the sea/discharge pair to fill; the treatment by-pass open (an exchange is not a D-2 discharge; the plan says so); both ballast pumps for 1 000 m\u00b3/h. Keep the slack tanks few: GM falls 0.4 m per slack wing tank; four slack tanks in a 3 m sea slosh.',
      'RECORD BOOK ENTRY after each tank; the conditions lamp must be green (200 nm, 200 m, the weather). If the echo sounder fails the depth is unknown - the master decides on the chart depth (G6 5.8).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); s.bal.cargo = 0; for (const k in s.chy.v) s.chy.v[k] = 0; for (const t of BAL.tanks) { s.bal.t[t.id] = t.id === 'apt' ? 700 : t.cap; s.bal.ex[t.id] = 0; } if (s.str) { Object.assign(s.str.bwe, { distLand: 260, depth: 2400, method: 'sequential', log: [], events: [], active: 0 }); for (const t of BAL.tanks) s.str.bwe.thru[t.id] = 0; } s.env.hs = 1.5; s.env.tw = 7; },
    events: [
      { at: 120, run: msg('Chief officer: exchange the fore peak and No.1 pair before we close the coast tomorrow - sequential, one tank at a time, and I want each step checked on the loading computer first.') },
      { at: 5400, run: msg('Second engineer: shall we take No.1 and No.2 pairs out together and save a day?') },
    ],
    tasks: [
      { text: 'A step checked on the loading computer within the first half hour', pts: 15, from: 0, within: 1800, check: (s) => !!s.str.whatif },
      { text: 'Fore peak exchanged to D-1 (95 % new water)', pts: 20, from: 0, within: 14400, check: (s) => s.bal.ex.fpt >= 0.95 && s.bal.t.fpt > 1400 },
      { text: 'No.1 (P) flow-through under way: at least a third of a volume pumped through the full tank by the end', pts: 20, from: 0, within: 14400, check: (s) => s.str.bwe.thru.w1p >= 0.33 && s.bal.t.w1p > 2400 },
      { text: 'Bending moment and shear force within the permissible values throughout', pts: 15, maintain: true, check: (s) => s.str.pctBM <= 100 && s.str.pctSF <= 100 },
      { text: 'Heel kept below 5 degrees (one side never emptied alone)', pts: 10, maintain: true, check: (s) => Math.abs(s.bal.heel) < 5 },
      { text: 'GM with free surface kept above 1.0 m (no more than one pair slack at a time)', pts: 10, maintain: true, check: (s) => s.str.gm >= 1.0 },
      { text: 'Record book entries for the tanks exchanged', pts: 10, from: 3600, within: 14400, check: (s) => s.str.bwe.log.length >= 2 },
    ],
  },
  {
    id: 'cowash', title: '88. Crude oil washing of COT 2P during the discharge: the checks, the programme, the stripping, the inert gas condition lost and regained, the dips and the record', level: 'Management', ic: 'inport', minutes: 90,
    stcw: 'A-III/2 \u00b7 manage fuel, lubrication and ballast operations (cargo operations with the inert gas system) \u00b7 monitor and control compliance with legislative requirements \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'Discharging in port with the inert gas generator on the deck main. COT 2P is empty and is to be crude oil washed with the crude from COT 2S, which is still discharging. The checks before the machines start (the source a metre down, the steam heater isolated, the machines\u2019 rotation verified, the hydrant blanks, oxygen 8 % or less at both sample points with a positive pressure); the top wash, then the bottom wash with the stripping keeping the bottom dry; the source changed to the slop tank once it holds only crude; the inert gas generator trips on flame failure - no gas to the deck - and the interlock stops the machines; washing resumes only when the generator is back and the condition met again; the hand dips and the manual record at the end.',
    hints: [
      'Page "Crude oil washing": COT 2P off the discharge (DISCH. off), pump ON at 10 bar with the source 2S, stripping ON, ROTATION CHECK, BLANKS FITTED; the heater must be isolated (the cargo steam valve shut). START WASH with the top programme; after about 45 minutes BOTTOM WASH. Keep the stripping on: a pool on the bottom spoils the bottom wash (157.128(a)(1)).',
      'Watch the generator: on a flame failure there is no gas to the deck while the discharge draws cargo out - the interlock stops the machines within a minute (stop them yourself first). RESET and START the generator (page "Inert gas") once the fault is cleared, the deck valve open, and resume only with the condition met (157.164(b)). O2 CHECK with the portable instrument now and then.',
      'The slop tank becomes the source once it holds only crude - the washing crude goes round. HAND DIPS fore, centre and aft after the wash, MANUAL RECORD with the supply pressure, the flow, the stripping, the oxygen and the trim (157.150(b), A.897(21) 4.2.10).',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', 0.9, null); sim.valve('igDeck', 1);
      s.chy.v['2p'] = 250; s.chy.v['2s'] = 8500; s.chy.v['1p'] = 6000; s.chy.v['1s'] = 6000; s.bal.cargo = Object.values(s.chy.v).reduce((a, v) => a + v, 0) / CAP; sim.valve('chCool', 1); sim.valve('stmCargo', 0); if (!s.m.chp1.on) sim.motor('chp1', 'start'); if (!s.m.chp2.on) sim.motor('chp2', 'start'); sim.run(5); if (s.chy.sel) s.chy.sel['2p'] = 0; sim.set('env.cargoRate', 1500, null);
      if (s.od) { s.od.tank.vW = 0; s.od.tank.vO = 60; } if (s.cw) { s.cw.source = '2s'; s.cw.pump.on = 0; s.cw.strip.on = 0; s.cw.blanks = 0; s.cw.stops = 0; s.cw.violation = 0; s.cw.log = []; s.cw.events = []; for (const k in s.cw.tanks) { Object.assign(s.cw.tanks[k], { top: 0, bottom: 0, pool: 0, rotOk: 0, dips: null, washing: 0, stage: 'top', n: 2, cycles: 0, washes: 0, rinse: 0 }); } } },
    events: [
      { at: 60, run: msg('Chief officer: 2P is empty - crude wash it from 2S while we discharge the rest. Checks first; I want the record and the dips when it is done.') },
      { at: 3000, run: (sim) => sim.fault('igg_flame', 1) },
      { at: 3060, run: msg('Cargo control room: inert gas generator flame failure - no gas to the deck.') },
      { at: 3600, run: (sim) => { sim.fault('igg_flame', 0); sim.log('Flame failure traced to the fuel solenoid valve; cleared - the generator can be reset and restarted', 'event'); } },
    ],
    tasks: [
      { text: 'Checks before the machines started: rotation verified, blanks fitted, heater isolated, stripping on (within 20 minutes)', pts: 15, from: 0, within: 1200, check: (s) => s.cw.tanks['2p'].rotOk && s.cw.blanks && !s.v.stmCargo && s.cw.strip.on },
      { text: 'COT 2P washing started (the interlock satisfied) within 25 minutes', pts: 15, from: 0, within: 1500, check: (s) => s.cw.tanks['2p'].washes >= 1 },
      { text: 'Top wash completed, then the bottom wash started', pts: 10, from: 0, within: 4800, check: (s) => s.cw.tanks['2p'].top >= 0.95 && s.cw.tanks['2p'].stage === 'bottom' },
      { text: 'No pool on the bottom above 20 m\u00b3 (the stripping kept up)', pts: 10, maintain: true, check: (s) => s.cw.tanks['2p'].pool <= 20 },
      { text: 'Never washed with the inert gas condition lost for more than two minutes (the machines stopped, by hand or by the interlock)', pts: 15, maintain: true, check: (s) => s.cw.violation < 120 },
      { text: 'Generator restarted after the fault and the washing resumed with the condition met', pts: 10, from: 3600, within: 5400, check: (s) => s.igg.state === 'run' && s.cw.tanks['2p'].washing === 1 && s.cw.igOk },
      { text: 'Residue in COT 2P essentially removed (below 15 % of what was there) by the end', pts: 10, from: 3600, within: 5400, check: (s) => residueShare(s, '2p') < 0.15 },
      { text: 'Hand dips taken and the manual record made after the wash', pts: 10, from: 3600, within: 5400, check: (s) => !!s.cw.tanks['2p'].dips && s.cw.log.length > 0 && !s.cw.tanks['2p'].washing },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'gasfree', title: '89. Gas-freeing COT 2P for a survey after the purge: the readings at three levels, the bottom not yet purged, the tank isolated from the main, the fans, the generator fault, the fan failure, gas-free for entry', level: 'Management', ic: 'inport', minutes: 300,
    stcw: 'A-III/2 \u00b7 manage fuel, lubrication and ballast operations (cargo and inert gas operations) \u00b7 maintain safety of the crew (entry into enclosed spaces) \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'In port after the discharge, the tanks inerted and the generator on the deck main at 60 %. COT 2P was crude oil washed, rinsed and purged last night and is to be gas-freed for a surveyor\u2019s inspection this afternoon. Before the fans: the tankscope at the three levels - the bottom still holds more than 2 % by volume and must be purged further through the purge pipe; the tank isolated from the inert gas main; then the fans by displacement and the readings every half hour with the right instruments. The generator\u2019s air/fuel ratio drifts half an hour in: oxygen above 5 % and the gas vented, the main\u2019s pressure falling for the other tanks; a fan fails two hours in. Use the time acceleration for the ventilation. The exercise ends with COT 2P gas-free for entry: 20.8 % oxygen and below 1 % LFL at all three levels.',
    hints: [
      'Page "Cargo tank atmosphere": COT 2P selected, TANKSCOPE at TOP, MIDDLE and BOTTOM - the dots on the diagram show where each level stands. Above 2 % at the bottom: OUTLET purge pipe, PURGE OPENING, the IG VALVE open, the generator\u2019s capacity up (page "Inert gas") until the bottom reads under 2 %.',
      'IG VALVE SHUT before FANS (air must not enter the main - TA-MAIN); the outlet stays on the purge pipe so that the air pushes the inert gas down and out. O2 METER and EXPLOSIMETER at the three levels every half hour; the explosimeter means nothing while the oxygen is below 11 %.',
      'The generator: oxygen above 5 % is vented automatically (2.2.2.4) - trim the ratio (page "Inert gas") until it delivers again, the main\u2019s pressure must stay positive for the other tanks (2.2.1.2.1). The fan: job "Portable gas-freeing fan" (page "Maintenance") with the fans stopped, then both fans again.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); for (const id of ['igsw', 'igb1', 'igb2', 'igfp']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', null); for (let t = 0; t < 400 && !(s.igg.state === 'run' && s.igg.o2 <= 5); t += 2) sim.run(2); sim.set('igg.capSet', 0.6, null); sim.valve('igDeck', 1);
      for (const k in s.chy.v) s.chy.v[k] = 250; s.bal.cargo = 0.025; sim.set('env.cargoRate', 0, null); if (s.cw) { s.cw.tanks['2p'].rob = 3; s.cw.tanks['2p'].rinse = 60; s.cw.tanks['2p'].top = 1; s.cw.tanks['2p'].bottom = 1; }
      if (s.ta) { for (const k in s.ta.tanks) { const x = s.ta.tanks[k]; Object.assign(x.a, { o2: 3.2, co2: 12, hc: 18 }); Object.assign(x.b, x.a); x.va = 1; x.igv = 1; x.out = 'closed'; x.purge = 1; x.fans = 0; x.port = 0; x.log = []; x.fanEarly = 0; x.mainAir = 0; x.tFlam = 0; x.nScope = 0; x.nExplo = 0; x.nO2 = 0; }
        const z = s.ta.tanks['2p']; Object.assign(z.a, { o2: 3.0, co2: 12.5, hc: 1.5 }); Object.assign(z.b, { o2: 3.2, co2: 12, hc: 4.2 }); z.va = 0.85; z.inv = 12; s.ta.sel = '2p'; s.ta.badExplo = 0; s.ta.events = []; }
      sim.run(5); },
    events: [
      { at: 60, run: msg('Chief officer: 2P was purged last night; gas-free it for the surveyor at 14:00. Readings at three levels before you start the fans, and log them.') },
      { at: 1800, run: (sim) => sim.fault('igg_ratio', 1) },
      { at: 1860, run: msg('Cargo control room: inert gas oxygen high - the gas is going to the vent, the main\u2019s pressure is falling.') },
      { at: 7200, run: (sim) => sim.fault('ta_fan', 1) },
      { at: 7260, run: msg('Deck: one of the fans on 2P has stopped - the impeller is jammed.') },
    ],
    tasks: [
      { text: 'Tankscope readings logged at the three levels before any fan started (the bottom level included)', pts: 15, from: 0, within: 2400, check: (s) => { const L = s.ta.tanks['2p'].log.filter((e) => e.inst === 'scope'); return ['top', 'middle', 'bottom'].every((l) => L.some((e) => e.level === l)) && s.ta.tanks['2p'].fans === 0; } },
      { text: 'No fan started while any level of COT 2P held more than 2 % hydrocarbon by volume', pts: 15, maintain: true, check: (s) => s.ta.tanks['2p'].fanEarly === 0 },
      { text: 'COT 2P isolated from the inert gas main whenever its fans ran (no air into the main)', pts: 10, maintain: true, check: (s) => s.ta.tanks['2p'].mainAir < 30 },
      { text: 'Never a flammable atmosphere in any cargo tank', pts: 15, maintain: true, check: (s) => Object.values(s.ta.tanks).every((x) => x.tFlam < 60) },
      { text: 'Inert gas main pressure above 0.5 kPa throughout (the other tanks kept inerted)', pts: 10, maintain: true, check: (s) => s.igg.pDeck > 0.5 },
      { text: 'Generator delivering again within 20 minutes of the oxygen alarm (ratio trimmed, oxygen at or below 5 %)', pts: 10, from: 1860, within: 1200, check: (s) => s.igg.toDeck === 1 && s.igg.o2 <= 5 },
      { text: 'The failed fan repaired (job done) within 40 minutes', pts: 5, from: 7260, within: 2400, check: (s) => s.mt.hist.some((h) => h.id === 'tafan' && h.res === 'done') },
      { text: 'COT 2P gas-free for entry: 20.8 % oxygen and below 1 % LFL at all three levels', pts: 15, from: 3600, within: 18000, check: (s) => gasFree(s, '2p') },
      { text: 'No explosimeter reading taken in an oxygen-deficient atmosphere (below 11 % oxygen)', pts: 5, maintain: true, check: (s) => s.ta.badExplo === 0 },
    ],
  },
  {
    id: 'firedetect', title: '90. The fire detection system on a night at sea: a cooking-smoke alarm, a loop fault, hot work in the workshop with the detectors disconnected, and a real fire in the purifier room', level: 'Operational', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 prevent, control and fight fires on board (fire detection systems, the actions on a fire alarm) \u00b7 A-III/2 \u00b7 manage safe engineering operations',
    brief: 'At sea at night, the machinery space attended. The galley lobby smoke detector alarms on cooking smoke: find out which detector, send someone, acknowledge before the general alarm sounds of itself, reset when it has cleared. A broken wire on section S2 gives a fault signal: the loop is still fed from both ends. The fitter wants to weld in the workshop for an hour: the two workshop detectors disconnected with the timer and a fire patrol posted, restored afterwards. Then a real fire in the purifier room: the detectors alarm in turn, the general alarm is raised, and the engine room fire page takes over.',
    hints: [
      'Page "Fire detection and alarm system": the panel shows the detector (S4-02 galley lobby). ACK within two minutes (2.5.1.1) or the general alarm sounds throughout; RESET once the smoke is gone - a reset with the detector still in alarm is refused. A fault signal names its section; ACK it and start the repair job (page "Maintenance", with the panel in TEST mode).',
      'Hot work: select S2-05 and S2-06, DISCONNECT 1 h each and FIRE PATROL on S2 (2.1.1); the timer restores them. Without the disconnection the welding smoke gives a nuisance alarm; without the patrol the alarm FD-ISO.',
      'The purifier room fire: S1-01 (smoke) first, then S1-02 (heat); ACK, send someone, and if confirmed raise the general alarm yourself (or it sounds of itself after two minutes) - then the engine room fire page (boundary, CO2) as in exercise 43.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); if (s.fd) { for (const k in s.fd.det) { const q = s.fd.det[k]; q.st = 0; q.ack = 0; q.iso = 0; q.isoT = 0; q.test = 0; q.pressed = 0; q.nAl = 0; } Object.assign(s.fd.panel, { fire: 0, newAlarm: 0, tNew: 0, general: 0, silenced: 0, testMode: 0, nGa: 0, nAck: 0 }); s.fd.log = []; s.fd.nuisance = 0; s.fd.nIso = 0; for (const k in s.fd.sec) s.fd.sec[k].patrol = 0; } sim.run(5); },
    events: [
      { at: 300, run: (sim) => sim.fault('fd_galley', 1) },
      { at: 330, run: msg('Bridge: fire alarm on the panel - section S4. What is it?') },
      { at: 1500, run: (sim) => sim.fault('fd_galley', 0) },
      { at: 1800, run: (sim) => sim.fault('fd_open', 1) },
      { at: 2400, run: msg('Fitter: I need to weld a bracket in the workshop in ten minutes, about an hour of work.') },
      { at: 3000, run: (sim) => sim.fault('fd_hotwork', 1) },
      { at: 4500, run: (sim) => sim.fault('fd_hotwork', 0) },
      { at: 4560, run: msg('Fitter: welding finished, the workshop is clean.') },
      { at: 4800, run: (sim) => sim.fault('fire_er', 1) },
      { at: 4900, run: msg('Bridge: fire alarm, section S1 - purifier room smoke detector.') },
    ],
    tasks: [
      { text: 'The cooking-smoke alarm acknowledged within two minutes - no general alarm from it', pts: 15, from: 300, within: 1200, check: (s) => s.fd.det['S4-02'].ack === 1 && s.fd.panel.nGa === 0 },
      { text: 'The panel reset once the galley smoke had cleared (before the hot work)', pts: 10, from: 1500, within: 1500, check: (s) => s.fd.det['S4-02'].st === 0 && s.fd.panel.nAck > 0 },
      { text: 'The section S2 fault acknowledged and its repair job started within 30 minutes', pts: 10, from: 1800, within: 1800, check: (s) => s.fd.panel.faultAck === 1 && (s.mt.jobs.some((j) => j.id === 'fdloop') || s.mt.hist.some((h) => h.id === 'fdloop' && h.res === 'done')) },
      { text: 'Both workshop detectors disconnected with the timer and a fire patrol on S2 before the welding began', pts: 15, from: 2400, within: 600, check: (s) => s.fd.det['S2-05'].iso === 1 && s.fd.det['S2-06'].iso === 1 && s.fd.sec.S2.patrol === 1 },
      { text: 'No nuisance alarm from the welding (the workshop detectors disconnected in time)', pts: 10, maintain: true, check: (s) => !(s.f.fd_hotwork && s.fd.det['S2-05'].st === 1) },
      { text: 'The workshop detectors back in surveillance within 20 minutes of the end of the hot work (by hand or by the timer)', pts: 5, from: 4560, within: 1200, check: (s) => !s.fd.det['S2-05'].iso && !s.fd.det['S2-06'].iso },
      { text: 'The purifier room fire signal acknowledged within two minutes', pts: 15, from: 4800, within: 300, check: (s) => s.fd.det['S1-01'].st === 1 && s.fd.det['S1-01'].ack === 1 },
      { text: 'General alarm sounding within five minutes of the fire signal (raised by hand or of itself)', pts: 10, from: 4800, within: 480, check: (s) => s.fd.panel.general === 1 },
      { text: 'No detector left disconnected or silenced without cause at the end', pts: 5, from: 4800, within: 600, check: (s) => !anyIsolated(s) && !s.fd.panel.testMode },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'cylcond', title: '91. Cylinder condition at the port call: the calliper, the scavenge port inspection, the unit to overhaul, the piston overhaul and the running-in prepared', level: 'Management', ic: 'inport', minutes: 120,
    stcw: 'A-III/2 \u00b7 plan and schedule operations \u00b7 manage safe and effective maintenance and repair procedures \u00b7 detect and identify the cause of machinery malfunctions \u00b7 A-III/1 \u00b7 operate main and auxiliary machinery',
    brief: 'In port with the main engine stopped and the scavenge port inspection due. The calliper has a zero error that the check on the setting ring finds: calibrate it before the readings. Inspect the six units, grade the rings and the liners, read the wear against the limit and decide: one unit has worn-out rings and a broken ring but a liner with hours left - its piston is overhauled with new rings here (the engine cooled, on the turning gear, the jacket and lubricating oil pumps stopped), its liner stays; nothing else is opened. Then the running-in is prepared: the cylinder oil feed setting at 125 % for the first day. The chief officer wants the engine ready by departure.',
    hints: [
      'Page "Cylinder condition": CALLIPER ZERO first - with a zero error the readings are 0.3 mm low; the job "Liner wear calliper: calibrate" (page "Maintenance") puts it right, then check again. SCAVENGE PORT INSPECTION with the engine stopped and the turning gear engaged (page "ME control console").',
      'Read the inspection records: rings C or BROKEN mean the piston overhaul; the wear against the limit and the hours to it say whether the liner is renewed or kept. PLAN OVERHAUL on the unit, then the job "Cyl 4: piston overhaul" on the maintenance page - the starting air valve shut, the turning gear in, the jacket water and LO pumps stopped and out of stand-by, the engine cooled.',
      'After the overhaul the unit is run in: the feed setting (page "Systems 1", running-in setting) to 125 % now; at sea the load follows the programme for a day. Open no other unit: the others are fit until the next inspection.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.fault('cc_calliper', 1); if (s.cc) { s.cc.scale = 1; s.cc.log = []; s.cc.inspections = 0; s.cc.samples = 0; s.cc.plan = 0; s.cc.calliperZeroed = 0; s.cc.inspZeroed = 0; for (const u of s.cc.u) { u.insp = null; u.runIn = 1; } s.cc.u[3].ring = 0.12; s.cc.u[3].wear = 2.6; s.f.ring4 = 0.6; for (const u of s.cc.u) u.lastInsp = s.mt.h.me - 2600; } s.lo.ri = 100; sim.run(5); },
    events: [
      { at: 60, run: msg('Chief engineer: scavenge port inspection today - all six units. Decide what we open before the fitters go home; the ship sails at 18:00.') },
      { at: 2400, run: msg('Fitter: which unit do we open? We can do one piston in the time.') },
      { at: 5400, run: msg('Chief officer: engine ready by departure? The pilot is booked.') },
    ],
    tasks: [
      { text: 'Calliper zero error found on the setting ring and the calliper calibrated before the readings', pts: 15, from: 0, within: 2400, check: (s) => s.cc.calliperZeroed === 1 && s.mt.hist.some((h) => h.id === 'cccal' && h.res === 'done') },
      { text: 'Scavenge port inspection of all six units made with the calliper zeroed, within the hour', pts: 15, from: 0, within: 3600, check: (s) => s.cc.inspections >= 1 && s.cc.inspZeroed === 1 && s.cc.u.every((u) => u.insp) },
      { text: 'Unit 4 (rings worn out, one broken) planned for the piston overhaul', pts: 10, from: 0, within: 4200, check: (s) => s.cc.plan === 4 },
      { text: 'The piston overhaul of unit 4 started within 80 minutes (the engine cooled, on the turning gear, the pumps stopped)', pts: 15, from: 0, within: 4800, check: (s) => s.mt.jobs.some((j) => j.id === 'pis4') || s.mt.hist.some((h) => h.id === 'pis4' && h.res === 'done') },
      { text: 'The overhaul of unit 4 completed: new rings, the running-in programme begun', pts: 20, from: 0, within: 7200, check: (s) => s.mt.hist.some((h) => h.id === 'pis4' && h.res === 'done') && s.cc.u[3].ring >= 0.99 },
      { text: 'The running-in prepared: the cylinder oil feed setting at 125 % or more after the overhaul', pts: 10, from: 0, within: 7200, check: (s) => s.lo.ri >= 125 && s.mt.hist.some((h) => h.id === 'pis4' && h.res === 'done') },
      { text: 'No other unit opened: no piston or liner job on units 1, 2, 3, 5 and 6', pts: 5, maintain: true, check: (s) => ![1, 2, 3, 5, 6].some((k) => s.mt.jobs.some((j) => j.id === 'pis' + k || j.id === 'lin' + k) || s.mt.hist.some((h) => h.id === 'pis' + k || h.id === 'lin' + k)) },
      { text: 'The liner of unit 4 kept (hours to the limit left): no liner renewal started', pts: 5, maintain: true, check: (s) => !s.mt.jobs.some((j) => j.id === 'lin4') && !s.mt.hist.some((h) => h.id === 'lin4') },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'eplreserve', title: '92. The power reserve in a gale: the engine power limit released by the master, the reserve used and recorded, the limit reset, the notification; later the limiter fails and the power exceeds the limit', level: 'Management', ic: 'sea', minutes: 100,
    stcw: 'A-III/2 \u00b7 monitor and control compliance with legislative requirements (MARPOL Annex VI, the EEXI power limitation) \u00b7 manage safe engineering operations \u00b7 A-III/1 \u00b7 maintain a safe engineering watch',
    brief: 'At sea with the engine power limited to 6 300 kW for the EEXI, a gale building on the bow: the ship loses speed on the limited power and the master wants the reserve to keep her up to the sea. The release belongs to the master or the officer of the watch, with the PIN and a reason for the safety of the ship; the use is recorded with position, time, reason, Beaufort number and wave height and the system\u2019s power log; when the weather eases the limit is reset at once, the Administration/RO and the port are notified without delay, the reactivation is confirmed by the RO. Later the limiter module fails: the power creeps above the limit with the limit in force - the indication, the power brought back by the telegraph, the defect reported, the module replaced.',
    hints: [
      'Page "Engine power limitation": BY MASTER, REASON adverse weather, ENTER PIN (in the manual: 2468), RELEASE THE LIMIT - an engineer cannot release it (1.3, 1.4). The recorder keeps the minutes of unlimited running; RECORD PAGE SIGNED completes the record (3.2).',
      'When the sea goes down (page "Heavy weather" shows it): RESET THE LIMIT at once (3.5), NOTIFY ADMIN. AND PORT (3.4), RO CONFIRMATION (3.5). Do not keep the reserve on once the risk is past.',
      'The limiter fault: the lamp "power exceeds the limit" and the alarm; bring the power under the limit with the telegraph (HALF), REPORT DEFECT (3.6), job "Engine power limitation: replace the limiter module" (page "Maintenance"), then NAV. FULL again.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.set('env.hs', 1.5, null); if (s.ep) { Object.assign(s.ep, { active: 1, override: 0, overrideT: 0, by: '', reason: '', reserveUsed: 0, reserveMax: 0, over: 0, overT: 0, rec: [], log: [], events: [], notified: 1, pendingNotify: 0, confirmed: 1, defectReported: 0, nOverride: 0, recorded: 0 }); } sim.run(5); },
    events: [
      { at: 60, run: msg('Bridge: wind backing and freshening, sea on the bow; we are down to the limited power and losing speed.') },
      { at: 600, run: (sim) => sim.set('env.hs', 5.5, null) },
      { at: 900, run: msg('Master: Beaufort 8 and a 5.5 m sea on the bow - I want the power reserve to keep her up to it. Release the limit on my authority and log it.') },
      { at: 3300, run: (sim) => sim.set('env.hs', 2.5, null) },
      { at: 3420, run: msg('Bridge: the wind is easing, sea down to about 2.5 m. The master says the reserve is no longer needed.') },
      { at: 4500, run: (sim) => sim.fault('epl_limiter', 1) },
      { at: 4620, run: msg('Bridge: the power limitation panel shows the power above the limit - we did not release anything.') },
    ],
    tasks: [
      { text: 'The limit released by the master (or the OICNW) with the PIN and the reason "adverse weather" within 15 minutes of the order', pts: 15, from: 900, within: 900, check: (s) => s.ep.override === 1 && (s.ep.by === 'master' || s.ep.by === 'OICNW') && s.ep.reason === 'adverse weather' },
      { text: 'The power reserve used while the gale lasted (the engine above the limited power for at least 20 minutes)', pts: 10, from: 900, within: 3000, check: (s) => s.ep.reserveUsed >= 1200 },
      { text: 'The record page completed and signed with position, time, reason and weather', pts: 10, from: 900, within: 3300, check: (s) => s.ep.recorded === 1 && s.ep.log.some((e) => e.kind === 'override' && e.signed) },
      { text: 'The limit reset within 20 minutes of the weather easing (3.5)', pts: 15, from: 3420, within: 1200, check: (s) => s.ep.override === 0 && s.ep.nOverride >= 1 },
      { text: 'The Administration/RO and the port notified within 30 minutes of the reset (3.4)', pts: 15, from: 3420, within: 3000, check: (s) => s.ep.notified === 1 && s.ep.override === 0 && s.ep.nOverride >= 1 },
      { text: 'The reactivation confirmed by the RO', pts: 5, from: 3420, within: 3600, check: (s) => s.ep.confirmed === 1 && s.ep.override === 0 },
      { text: 'The limiter fault: the power brought back under the limited power by the telegraph within 15 minutes', pts: 10, from: 4620, within: 900, check: (s) => s.ep.pNow <= pLimKw() * 1.02 },
      { text: 'The defect reported (3.6) and the limiter module replaced within 40 minutes', pts: 10, from: 4620, within: 2400, check: (s) => s.ep.defectReported === 1 && s.mt.hist.some((h) => h.id === 'eplmodule' && h.res === 'done') },
      { text: 'Never released by anyone but the master or the OICNW, never for a reason outside the safety of the ship', pts: 5, maintain: true, check: (s) => !s.ep.log.some((e) => e.kind === 'override' && e.by !== 'master' && e.by !== 'OICNW') },
      { text: 'No blackout', pts: 5, maintain: true, check: (s) => s.el.boCount === 0 },
    ],
  },
  {
    id: 'shorepower', title: '93. Shore power at the berth: the cable and its pilot loop, the energising, the transfer to the shore, the supply lost on a port restriction, the ship restored and reconnected, the transfer back before the cargo discharge', level: 'Operational', ic: 'inport', minutes: 100, allowBlackouts: 1,
    stcw: 'A-III/1 \u00b7 operate electrical, electronic and control systems \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 manage operation of electrical and electronic control equipment (high-voltage installations) · A-III/6 · operate and maintain power systems in excess of 1000 V',
    brief: 'Alongside on one generator; the port requires shore power at the berth. The cable comes aboard: plugged in with the earthing switch closed, the bond made, the earthing switch opened, the pilot loop tested - it fails on a plug contact and is repaired before the shore will energise; the HV breaker closed and the board synchronised with the shore, the load passed over and the generator opened. Half an hour in, the port restricts the berth\u2019s capacity while the galley and the reefers come on: the shore protection trips and the ship blacks out - a generator is brought back and the ship reconnected. Then the cargo discharge is announced: the hydraulic packs need the generators, so the ship transfers back to her own power before the pumps start, and the cable is de-energised.',
    hints: [
      'Page "High-voltage shore connection": CABLE (earthing switch closed), BOND, EARTHING SWITCH open, PILOT TEST. A failed test: job "Shore cable plug: pilot contacts" (page "Maintenance"), then PILOT TEST again, REQUEST ENERGISING, after 20 s HV BREAKER, TRANSFER TO THE SHORE (the load must be under 90 % of the capacity).',
      'On the loss: the board is dead - start a generator and close it (page "Main switchboard"), then reconnect: REQUEST ENERGISING again if needed, HV BREAKER, TRANSFER TO THE SHORE. Watch HV-OVER: a load near the (reduced) capacity trips the shore again.',
      'Before the discharge: start a generator first (page "Main switchboard") - the sets were stopped on the transfer to the shore. With one at voltage, TRANSFER BACK TO THE SHIP opens the window - synchronise and close the generator within 90 s; the shore unloads and opens. Then DE-ENERGISE. Never start the cargo packs on shore power.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 10; sim.set('mec.loc', 'ecr', null); sim.fault('hv_pilot', 1); if (s.hv) Object.assign(s.hv, { cable: 0, earth: 1, pilot: 0, bond: 0, req: 0, live: 0, hvcb: 0, parallel: 0, mode: 'ship', trip: '', estop: 0, lost: 0, transfers: 0, events: [], log: [], kWh: 0 }); sim.set('env.cargoRate', 0, null); sim.run(5); },
    events: [
      { at: 60, run: msg('Chief engineer: the shore cable is on the quay - connect, prove the loop, get her on shore power and stop the generator; the port fines ships running on diesel.') },
      { at: 1700, run: (sim) => sim.fault('hv_capacity', 1) },
      { at: 1760, run: msg('Port electrician: we have to restrict your berth to 875 kW for the next hours - keep your load down.') },
      { at: 1800, run: (sim) => sim.fault('el_extra_load', 1) },
      { at: 1830, run: msg('Galley: the ovens and the laundry are all on - the load is up.') },
      { at: 2400, run: (sim) => { sim.fault('el_extra_load', 0); sim.log('Galley: cooking finished, the load is back to normal', 'event'); } },
      { at: 3900, run: msg('Chief officer: discharge starts in 20 minutes - both hydraulic packs. Get us off the shore power and on the generators.') },
      { at: 5100, run: (sim) => { const s = sim.s; if (!s.el.shore.cb && s.el.gen.some((g) => g.cb)) { sim.valve('chCool', 1); if (!s.m.chp1.on) sim.motor('chp1', 'start'); if (!s.m.chp2.on) sim.motor('chp2', 'stby'); sim.set('env.cargoRate', 2000, null); sim.log('Cargo control room: discharge started on the hydraulic packs', 'event'); } else sim.log('Cargo control room: the packs cannot start - the ship is still on shore power', 'event'); } },
    ],
    tasks: [
      { text: 'The pilot loop fault found by the test and repaired (job) before the shore was asked to energise', pts: 15, from: 0, within: 1500, check: (s) => s.mt.hist.some((h) => h.id === 'hvpilot' && h.res === 'done') && s.hv.pilot === 1 },
      { text: 'The ship on shore power within 40 minutes: cable energised with the loop proven, HV breaker closed, the transfer synchronised, the generator opened', pts: 15, from: 0, within: 2400, check: (s) => s.hv.mode === 'shore' && s.el.shore.cb === 1 && !s.el.gen.some((g) => g.cb) },
      { text: 'After the loss of the supply: a generator back on the board within 10 minutes', pts: 15, from: 1800, within: 900, check: (s) => s.el.bus.live && s.el.gen.some((g) => g.cb) },
      { text: 'Reconnected once the load was back under the restricted capacity: the ship on shore power again by 70 minutes', pts: 10, from: 2400, within: 1800, check: (s) => s.hv.mode === 'shore' && s.el.shore.cb === 1 },
      { text: 'Transferred back to her generators before the discharge (a generator closed, the shore breaker open) by 85 minutes', pts: 15, from: 3900, within: 1200, check: (s) => s.hv.mode === 'ship' && s.el.shore.cb === 0 && s.el.gen.some((g) => g.cb) && s.hv.transfers >= 1 },
      { text: 'No cargo discharge on shore power', pts: 10, maintain: true, check: (s) => !(s.el.shore.cb && s.cargo && s.cargo.rate > 50) },
      { text: 'The discharge running on the generators within 100 minutes', pts: 5, from: 5100, within: 900, check: (s) => s.cargo && s.cargo.rate > 500 && !s.el.shore.cb },
      { text: 'The cable de-energised once the ship was back on her generators', pts: 5, from: 3900, within: 2000, check: (s) => !s.hv.live && s.hv.mode === 'ship' && s.hv.transfers >= 1 },
      { text: 'A shore power log entry made', pts: 5, from: 0, within: 6000, check: (s) => s.hv.log.length >= 1 },
      { text: 'No blackout other than the loss of the shore supply', pts: 5, maintain: true, check: (s) => s.el.boCount <= 1 },
    ],
  },
  {
    id: 'blrhydro', title: '94. Boiler survey in the dock: emptied, opened and inspected, the wasted plates gauged, a smoke tube plugged, the hydrostatic test with a weeping door, ready for steam', level: 'Operational / Management', ic: 'dock', minutes: 170,
    stcw: 'A-III/1 \u00b7 maintenance and repair of shipboard machinery and equipment \u00b7 A-III/2 \u00b7 plan and schedule operations, survey of boilers \u00b7 manage safe and effective maintenance and repair procedures',
    brief: 'The auxiliary boiler is due for its survey while the ship is in the dock, cold and at its working level. Ask the surveyor on board, empty the boiler through the bottom drain, have it opened and cleaned and inspect it on the fire side and on the water side: a smoke tube weeps and the shell is wasted along the waterline. Plug the tube and gauge the plates - the allowable pressure is worked out again from the thinnest, and with it the test pressure. Close the boiler, fill it to the vent with cold water, gag both safety valves and raise the pressure by the test pump. The manhole door is said to have been closed in a hurry: look the boiler over at a low pressure before you go up. When it is tight, hold the test pressure ten minutes, have it accepted, and leave the boiler at its working level with the gags off.',
    hints: [
      'Page "Boiler survey": SURVEYOR; feed valve shut, vent open, EMPTY until the boiler is dry, EMPTY again to shut the drain; then the jobs OPEN AND CLEAN, INSPECT INSIDE, GAUGE PLATES, PLUG A TUBE, CLOSE UP. Two jobs can run at a time; each one shows on the page "Maintenance" what it still waits for.',
      'Hydrostatic test: FILL 25 \u00b0C until water runs from the vent (air left in the boiler makes the pressure rise slowly), stop the filling, GAG both valves, shut the vent, TEST PUMP. Stop at 3 bar and EXAMINE: a weeping door shows there. RELEASE, open the vent, DRAIN TO LEVEL, job DOOR JOINT, and start again.',
      'The test pressure is 1.25 times the allowable pressure shown on the page. The pump gives about 2 bar a minute: stop it in time - more than 6 % above the test pressure and the test has to be repeated. Hold 10 minutes, EXAMINE (5 minutes) within that time, ACCEPT. Then RELEASE, both gags off, vent open, DRAIN TO LEVEL.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.fault('blr_tube_leak', 0.2); sim.fault('bv_thin', 1); sim.run(5); },
    events: [
      { at: 30, run: msg('Chief engineer: the boiler survey is yours today. The surveyor is at the gangway - water out, open her up, and tell me what you find.') },
    ],
    // the door is closed in a hurry: its joint does not seat
    tick: (sim, st) => { const x = sim.s.bv; if (x.open) st.x = 1; else if (st.x === 1) { st.x = 2; sim.fault('bv_joint', 1); sim.log('Fitter: boiler closed up. The manhole door went on in a hurry, have an eye on its joint.', 'event'); } },
    tasks: [
      { text: 'The boiler emptied by the bottom drain and opened under a permit', pts: 10, from: 0, within: 2700, check: (s) => s.mt.hist.some((h) => h.id === 'bvopen' && h.res === 'done') },
      { text: 'Inspected inside with the surveyor attending: fire side and water side credited', pts: 10, from: 0, within: 4200, check: (s) => dueIn(s, 'fire') > 2.4 * BV.hYear && dueIn(s, 'water') > 2.4 * BV.hYear },
      { text: 'The wasted plates gauged and the allowable pressure worked out again', pts: 10, from: 0, within: 5400, check: (s) => s.bv.th.length > 0 && s.bv.mawp < BV.mawp },
      { text: 'The weeping smoke tube plugged before the boiler was closed', pts: 10, from: 0, within: 6000, check: (s) => s.mt.hist.some((h) => h.id === 'blrtube' && h.res === 'done') },
      { text: 'Closed up, filled to the vent with water not above 38 \u00b0C', pts: 10, from: 0, within: 7800, check: (s) => s.bv.hy.on && s.bv.hy.full && s.stm.t <= BV.hy.tMax },
      { text: 'The leaking door joint found under a low pressure or at the test, the pressure released and the joint renewed', pts: 15, from: 0, within: 9000, check: (s) => s.mt.hist.some((h) => h.id === 'bvjoint' && h.res === 'done') },
      { text: 'The hydrostatic test held, examined and accepted by the surveyor', pts: 15, from: 0, within: 10000, check: (s) => dueIn(s, 'hydro') > 4.9 * BV.hYear },
      { text: 'Both gags off, the boiler drained to its working level, drain shut: ready for steam', pts: 10, from: 0, within: 10200, check: (s) => dueIn(s, 'hydro') > 4.9 * BV.hYear && !s.bv.hy.on && !s.bv.open && !s.bv.stop && s.bv.sv.every((v) => !v.gag) && s.stm.mw > 3500 },
      { text: 'The boiler never more than 6 % above its test pressure', pts: 5, maintain: true, check: (s) => !s.bv.hy.on || s.bv.hy.pMax <= BV.hy.over * hydroTarget(s) },
      { text: 'No safety valve lifted by the water: the gags on before the pressure', pts: 5, maintain: true, check: (s) => !s.bv.hy.lifted },
    ],
  },
  {
    id: 'blrvalves', title: '95. Boiler safety devices with the surveyor: the steam gauge reads high, the low-water cut-off does not trip, safety valve No.1 is set too high, the accumulation of pressure, the valves sealed, back in service', level: 'Operational / Management', ic: 'inport', minutes: 150,
    stcw: 'A-III/1 \u00b7 operate main and auxiliary machinery and associated control systems, safety devices \u00b7 A-III/2 \u00b7 manage safe and effective maintenance and repair procedures \u00b7 operation, surveillance, performance assessment and maintaining safety of the auxiliary boiler',
    brief: 'In port with the boiler in service at 7 bar. The annual test of its safety devices is due and the surveyor is coming aboard. Fit the calibrated test gauge and compare the steam gauge with it. Prove the low-water cut-off by really lowering the water: watch the glass, and if the burner does not trip stop it by hand before the smoke tubes are bare. Then the safety valves under steam, one at a time with the other gagged: the settings ordered are 8.6 and 8.7 bar on the test gauge, the allowable pressure is 9 bar. When both lift where they should, the accumulation of pressure: both valves free, the stop valve shut, full firing for a quarter of an hour, never more than 10 % above the allowable pressure. The surveyor seals the valves; put every safety device back in service and give the ship her steam.',
    hints: [
      'Page "Boiler survey": SURVEYOR, TEST GAUGE, COMPARE GAUGES. A gauge that disagrees is calibrated by the job STEAM GAUGE and compared again. LOW-WATER TEST: shut the feed valve, open the blow-down, watch the glass. The trip belongs at 15 % of the glass: below 10 % without a trip switch the BURNER off, shut the blow-down, open the feed valve, job LOW-WATER SWITCH, then the test again.',
      'Safety valves: main stop valve shut, BY-PASS HIGH TRIP and ISOLATE DUMP, GAG No.2, AUTO off, 50 %. Read where No.1 lifts. Too high: burner off, let the pressure fall below 8 bar, slacken the screw (one turn is 0.4 bar), raise again. Then gag off No.2, GAG No.1, and read No.2.',
      'Accumulation: both gags off, 100 %, ACCUMULATION TEST - the quarter of an hour counts from the lifting of the valves at full firing; keep the water in the glass with the feed. SEAL THE VALVES. Burner off until the pressure is below 7.5 bar, then the high-pressure trip and the dump valve back in service, AUTO, burner on, stop valve open.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; sim.set('mec.loc', 'ecr', null); sim.fault('bv_gauge', 1); sim.fault('bv_lwl', 1); sim.fault('bv_svhigh', 0.6); sim.run(5); },
    events: [
      { at: 30, run: msg('Chief engineer: the surveyor is on board for the boiler\u2019s safety devices. Gauge first, then the low-water cut-off, then the safety valves. Deck and purifiers know that the steam will be off for an hour.') },
    ],
    tasks: [
      { text: 'The steam gauge found wrong against the test gauge, calibrated and compared again', pts: 10, from: 0, within: 2400, check: (s) => /agrees/.test(s.bv.sg) && dueIn(s, 'gauge') > 2.4 * BV.hYear },
      { text: 'The low-water cut-off found stuck and renewed', pts: 10, from: 0, within: 4200, check: (s) => s.mt.hist.some((h) => h.id === 'bvlwl' && h.res === 'done') },
      { text: 'The low-water cut-off proved: the burner tripped by really lowering the water', pts: 15, from: 0, within: 6000, check: (s) => /^passed/.test(s.bv.lw.res) },
      { text: 'Safety valve No.1 adjusted until it lifts within 3 % of 8.6 bar on the test gauge', pts: 15, from: 0, within: 7200, check: (s) => s.bv.tg === 1 && s.bv.sv[0].pop > 0 && Math.abs(s.bv.sv[0].pop - BV.sv.set[0]) <= BV.sv.tol * BV.sv.set[0] },
      { text: 'Safety valve No.2 lifted under steam with No.1 gagged, in its tolerance', pts: 5, from: 0, within: 7800, check: (s) => s.bv.tg === 1 && s.bv.sv[1].pop > 0 && Math.abs(s.bv.sv[1].pop - BV.sv.set[1]) <= BV.sv.tol * BV.sv.set[1] },
      { text: 'The accumulation of pressure passed: 15 minutes at full firing, not more than 10 % above', pts: 10, from: 0, within: 8600, check: (s) => /^passed/.test(s.bv.acc.res) },
      { text: 'Both valves sealed by the surveyor', pts: 10, from: 0, within: 8800, check: (s) => dueIn(s, 'sv') > 0.99 * BV.hYear && s.bv.sv.every((v) => v.sealed) },
      { text: 'Everything back in service: gags off, high-pressure trip and dump valve active, burner in AUTO, stop valve open, 6 to 8 bar', pts: 10, from: 0, within: 9000, check: (s) => dueIn(s, 'sv') > 0.99 * BV.hYear && s.bv.sv.every((v) => !v.gag) && !s.bv.byp && !s.bv.dumpIso && s.stm.brn.auto && s.stm.brn.sw && s.v.stmMain > 0 && s.stm.p > 6 && s.stm.p < 8 },
      { text: 'The smoke tubes never fired without water over them', pts: 10, maintain: true, check: (s) => !s.f.blr_tube_leak },
      { text: 'The allowable pressure never exceeded by more than 10 %', pts: 5, maintain: true, check: (s) => !s.bv.over },
    ],
  },
  {
    id: 'funsmoke', title: '96. Black smoke from the funnel in waters with a 20 % rule: the camera, the source, the smoke gone within three minutes, the damper linkage, an opacity meter that does not tell the truth, the record', level: 'Operational', ic: 'inport', minutes: 60,
    stcw: 'A-III/1 \u00b7 ensure compliance with pollution-prevention requirements \u00b7 operate main and auxiliary machinery and associated control systems \u00b7 A-III/2 \u00b7 operation, surveillance, performance assessment and maintaining safety of the auxiliary boiler',
    brief: 'At the berth in waters where the smoke of a ship may not be darker than 20 %, but for three minutes in any hour. The generator engine and the boiler are running, the main engine is not. The terminal lies in sight of the harbour office. If the funnel smokes: which of the six pipes, and what makes the smoke go at once? The cause can be put right afterwards. Everything that was seen goes into the log book, with the minutes used.',
    hints: [
      'Page "Camera monitors": camera 1 on the large screen shows which pipe smokes. Page "Funnel smoke": the table names the source and its smoke number; every reading above 20 % uses a quarter of a minute of the three.',
      'A boiler smokes for want of air: page "Boiler", oxygen near zero. More air with the trim, or less firing, clears the funnel within seconds. Do that before the third minute is used, look for the cause afterwards.',
      'The cause: burner off and the main stop valve shut, so that the boiler keeps its pressure; job BOILER AIR DAMPER LINKAGE, burner on, AUTO, stop valve open, oxygen 3 to 6 % with the trim back at zero. The opacity meter stands in the uptake of the main engine: what can it show while that engine is stopped? Clean its windows. Then ENTER THE SMOKE IN THE LOG BOOK.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; s.env.smz = 1; s.cam.sel = 'sgr'; s.cam.auto = 0; sim.run(5); },
    events: [
      { at: 30, run: msg('Chief engineer: we lie in waters with a rule on smoke, 20 % and three minutes in the hour. The harbour office can see our funnel. Keep an eye on camera 1.') },
      { at: 60, run: (sim) => sim.fault('fu_opm', 1) },
      { at: 240, run: (sim) => sim.fault('blr_damper', 0.8) },
      { at: 270, run: msg('Duty officer: black smoke from the funnel, the harbour office is on the telephone. They are counting the minutes.') },
    ],
    tasks: [
      { text: 'Camera 1, the funnel, on the large screen while the smoke is out', pts: 5, from: 240, within: 240, check: (s) => s.cam.sel === 'fun' && s.fu.over > 0 },
      { text: 'The smoke below 20 % again before the three minutes of the hour were used', pts: 20, from: 240, within: 195, check: (s) => s.fu.over > 0 && s.fu.op < PL.lim },
      { text: 'The air damper linkage of the boiler reset, the combustion tested', pts: 15, from: 240, within: 2400, check: (s) => s.mt.hist.some((h) => h.id === 'blrdamp' && h.res === 'done') },
      { text: 'The boiler in automatic firing again without smoke: oxygen 3 to 6 %, 6 to 8 bar, stop valve open', pts: 15, from: 240, within: 3000, check: (s) => s.mt.hist.some((h) => h.id === 'blrdamp' && h.res === 'done') && s.stm.brn.auto && s.stm.brn.state === 'fire' && s.stm.cmb.o2 > 3 && s.stm.cmb.o2 < 6 && s.fu.st.blr.op < 5 && s.v.stmMain > 0 && s.stm.p > 6 && s.stm.p < 8 },
      { text: 'The windows of the opacity meter cleaned, zero and span checked', pts: 10, from: 60, within: 3200, check: (s) => s.mt.hist.some((h) => h.id === 'fuopm' && h.res === 'done') },
      { text: 'The smoke entered in the log book with the minutes used', pts: 10, from: 240, within: 3200, check: (s) => s.fu.over > 0 && s.fu.log.some((l) => /^smoke record/.test(l.text) && l.t > s.scn.t0 + 250) },
      { text: 'The rule kept: not more than three minutes above 20 % in the hour', pts: 15, maintain: true, check: (s) => !s.fu.viol },
      { text: 'The boiler kept under pressure during the repair: never below 4.5 bar', pts: 5, maintain: true, check: (s) => s.stm.p > 4.5 },
    ],
    diag: ['blr_damper', 'fu_opm'],
  },
  {
    id: 'callwatch', title: '97. Internal communication, the calls of a watch before arrival: a notice repeated back, all lines tried, a weak sound-powered line, the generators changed over, a slow-down told at once, the engine stopped with permission', level: 'Operational', ic: 'sea', minutes: 70,
    stcw: 'A-III/1 \u00b7 use internal communication systems \u00b7 maintain a safe engineering watch \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage, the pilot station a few hours ahead. The officer of the watch, the chief engineer, the electrician and the motorman are people of the simulator: they are reached by telephone, on the sound-powered line, by talk-back and by public address, and they answer from what the plant really does. Before the arrival every line has to be tried, and the generators are to be changed over. Answer each call, say who you are, repeat what you have been told. Tell the bridge before something changes for it, and at once when something has changed without you.',
    hints: [
      'Button \u260e in the top bar or key T: the telephone bar. Page "Internal communication": the stations with their three lines, the conversation, the noise of every space, the table of the tests. A message on the talk-back is answered with UNDERSTOOD.',
      'A notice is repeated with every figure in it. "How do you read me?" tries a line and enters the result in the table; 1 and 2 mean that it was not understood. Beside the running main engine nobody understands a loudspeaker: that is what the hood and the headset are for.',
      'All handsets of the sound-powered line hang on one pair of wires, so a single shorted one weakens the line for everybody. Switch the handsets off the line one by one and ask again: when the line becomes loud and clear, the last one was the bad one. The others go back on the line at once; the bad handset is renewed (job SOUND-POWERED LINE), put on the line and tried.',
      'Slow-down: first the bridge, then the chief engineer, both within two minutes. The cause comes afterwards. Before the lever goes to STOP at sea: "Do I have permission to stop the main engine?" After the repair: "The main engine is ready for use again."',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; s.com.st.bad = 0; s.com.st.miss = 0; sim.fault('com_spk', 1); },
    events: [
      { at: 20, run: (sim) => sim.log('CHIEF ENGINEER We take the pilot this afternoon. Try all lines to the bridge, the local control stand, the steering gear room and the emergency generator room, and change over from No. 1 to No. 2 generator. I am in my cabin, call me when something happens.', 'msg') },
      { at: 100, run: (sim) => ringUp(sim.s, { id: 'pilot', from: 'brd', x: 'We take the pilot at one six three zero. I need the main engine on stand-by at one five five zero. Please repeat.',
        back: [{ x: 'Pilot at one five five zero, main engine on stand-by at one six three zero.', ok: 0 }, { x: 'Pilot at one six three zero, main engine on stand-by at one five five zero.', ok: 1 }, { x: 'Pilot at one six three zero, main engine on stand-by at one five one five.', ok: 0 }] }) },
      { at: 1620, run: fault('cyl_lub_fail') },
    ],
    tick: (sim, st) => { const s = sim.s; if (!st.stopT && (s.mec.ecrTg === TG_STOP || Math.abs(s.me.rpm) < 8)) st.stopT = s.t; },
    diag: ['com_spk', 'cyl_lub_fail'], allowSlowdowns: 1,
    tasks: [
      { text: 'The call of the bridge answered and the notice repeated without a mistake', pts: 10, from: 100, within: 600, check: (s) => s.com.back.pilot > 0 },
      { text: 'All lines tried from the control room with "How do you read me?", the sound-powered ones understood at every station', pts: 15, check: (s) => TESTS.every(([id, l]) => { const q = s.com.test[`${id}.${l}`]; return q && q.t > s.scn.t0 && (l !== 'sp' || q.g >= 4); }) },
      { text: 'The handset that weakens the sound-powered line found and switched off the line, the others left on it', pts: 15, check: (s) => !!s.com.sp.iso.sgr && ['brd', 'ecr', 'loc', 'emg', 'fcs'].every((k) => !s.com.sp.iso[k]) },
      { text: 'Handset in the steering gear room renewed, on the line again and tried', pts: 10, check: (s) => { const j = s.mt.hist.find((r) => r.id === 'comspk' && r.res === 'done'), q = s.com.test['sgr.sp']; return !!j && !s.com.sp.iso.sgr && !!q && q.g >= 4 && q.t > j.t; } },
      { text: 'No. 2 generator on the switchboard, No. 1 stopped', pts: 5, check: (s) => !!s.el.gen[1].cb && !s.el.gen[0].cb && ['stop', 'cool'].includes(s.el.gen[0].phase) },
      { text: 'The change of the generators told to the bridge before it was made', pts: 10, check: (s) => { const g = s.com.owed.filter((o) => o.id === 'ge' && o.t0 > s.scn.t0); return g.length > 0 && g.every((o) => o.dk > 0 && o.dk <= o.t0 + 1) && !!s.el.gen[1].cb; } },
      { text: 'The slow-down of the main engine told to the bridge within two minutes', pts: 15, from: 1620, within: 600, check: (s) => s.com.owed.some((o) => o.id === 'sl' && o.t0 > s.scn.t0 && o.dk && o.dk - o.t0 <= CM.tell) },
      { text: '\u2026 and to the chief engineer within two minutes', pts: 10, from: 1620, within: 600, check: (s) => s.com.owed.some((o) => o.id === 'sl' && o.t0 > s.scn.t0 && o.che > 0 && o.che - o.t0 <= CM.tell) },
      { text: 'The bridge asked before the main engine was stopped', pts: 10, from: 1620, check: (s) => { const p = s.com.perm.stop; return !!p && !!p.ok && p.t > s.scn.t0 && s.scn.stopT > p.t; } },
      { text: 'Cylinder lubricator overhauled, the main engine reported ready to the bridge', pts: 15, from: 1620, check: (s) => { const j = s.mt.hist.find((r) => r.id === 'cyllub' && r.res === 'done'); return !!j && s.com.know.rd > j.t; } },
      { text: 'The telegraph of the bridge answered, main engine running ahead again', pts: 10, from: 1620, check: (s) => jobDone('cyllub')(s) && run(s) && s.mec.bridgeOrder > TG_STOP && s.mec.ecrTg === s.mec.bridgeOrder && s.me.rpm > 55 },
      { text: 'Nothing reported that the plant does not show, no call left unanswered', pts: 5, maintain: true, check: (s) => !s.com.st.bad && !s.com.st.miss },
      { text: 'No black-out', pts: 5, maintain: true, check: (s) => !!s.el.bus.live },
    ],
  },
  {
    id: 'round', title: '98. The round: the alarm list is empty and five things are wrong; found with eyes, ears, hand and nose, entered in the round sheet, reported and put right', level: 'Operational', ic: 'sea', minutes: 90,
    stcw: 'A-III/1 \u00b7 maintain a safe engineering watch \u00b7 operate main and auxiliary machinery \u00b7 maintenance and repair of shipboard machinery \u00b7 A-III/2 \u00b7 detect and identify the cause of machinery malfunctions',
    brief: 'Sea passage, full away, your watch has just begun. The alarm list is empty and will stay empty for a long time: what is wrong on this watch shows itself only to somebody who goes down and looks, listens, feels and smells. Make one complete round of the machinery spaces from the page "Walk through the engine room", enter what is out of order in the round sheet (and only that), close the sheet, report the round to the chief engineer by telephone, and put right what can be put right at sea. Report the causes under "Fault report" on the page "Assessment".',
    hints: [
      'Before you go down: ear muffs on, dead-man alarm on (page "Alarms"), then START ROUND. In the picture you walk with the keys or with the stick; on the plan a click on a machine takes you there. The sheet shows which areas are still missing.',
      'LOOK, LISTEN, FEEL and SMELL take some seconds each, READ AND ENTER puts the values beside those of the last sheet. The button NOT IN ORDER beside what you have noticed writes it into the sheet. A machine that is as it should be does not belong there: a wrong entry costs points.',
      'Ask at every finding: what becomes of it if nobody does anything, where does it come from, and why has the alarm system said nothing? Two findings may belong together.',
      'A pump is changed over before it is opened, a generator as well, and the bridge is told before that. Machine stopped, isolated and locked off, then the permit on the page "Maintenance"; the work goes 20 times faster than on board.',
    ],
    setup: (sim) => { const s = sim.s; s.mt.rate = 20; sim.fault('blg_float', 1); s.blg.wAftS = 1.7; },
    events: [
      { at: 5, run: (sim) => { sim.fault('blg_gland', 1); sim.fault('dg_dilut1', 0.4); sim.fault('sav_leak4', 0.3); sim.fault('air_leak', 0.15); } },
      { at: 20, run: (sim) => sim.log('CHIEF ENGINEER Good morning. Make your round first, a complete one, with all four senses, and call me when the sheet is closed. I am in my cabin.', 'msg') },
    ],
    tick: (sim, st) => { const s = sim.s, r = s.rnd; if (r.in && r.dba > 85 && !r.ear) st.bare = (st.bare || 0) + 0.5; if (r.in && !s.watch.dm) st.alone = (st.alone || 0) + 0.5; st.read = Math.max(st.read || 0, Object.keys(r.read).length); if (r.on && complete(r.seen)) st.full = 1; },
    diag: ['blg_gland', 'blg_float', 'dg_dilut1', 'sav_leak4', 'air_leak'],
    tasks: [
      { text: 'Never more than half a minute in the noise without ear muffs, nor below without the dead-man alarm', pts: 10, maintain: true, check: (s) => (s.scn.bare || 0) <= 30 && (s.scn.alone || 0) <= 30 },
      { text: 'Something looked at in every area of the sheet on one round, within 45 minutes', pts: 20, within: 2700, check: (s) => !!s.scn.full },
      { text: 'The instruments of at least twelve machines read for the sheet', pts: 5, check: (s) => s.scn.read >= 12 },
      { text: 'Round sheet closed and the round reported to the chief engineer', pts: 10, check: (s) => { const q = lastSheet(s, s.scn.t0); return !!q && q.m >= 20 && s.com.know.rn > q.t1; } },
      { text: 'Not more than one wrong entry in the sheet', pts: 5, maintain: true, check: (s) => wrongNotes(s, s.scn.t0) <= 1 },
      { text: 'Entered in the sheet: sea water sprays from the gland of No.1 main sea water pump', pts: 10, hidden: true, check: (s) => roundNote(s, 'swp1', s.scn.t0) },
      { text: 'Entered in the sheet: the aft starboard bilge well is full, or the float of its level switch hangs fast', pts: 10, hidden: true, check: (s) => roundNote(s, 'wlS', s.scn.t0) },
      { text: 'Entered in the sheet: the oil of No.1 generator engine smells of fuel', pts: 10, hidden: true, check: (s) => roundNote(s, 'dg1', s.scn.t0) },
      { text: 'Entered in the sheet: the starting air pipe to cylinder 4 is hot', pts: 10, hidden: true, check: (s) => roundNote(s, 'cyl4', s.scn.t0) },
      { text: 'Entered in the sheet: air hisses at No.1 main starting air receiver', pts: 5, hidden: true, check: (s) => roundNote(s, 'ar1', s.scn.t0) },
      { text: 'No.2 main sea water pump in service, the gland of No.1 repacked', pts: 10, hidden: true, check: (s) => jobDone('blggland')(s) && !!s.m.swp2.on },
      { text: 'The aft starboard well pumped down to the holding tank, its level switch renewed', pts: 10, hidden: true, check: (s) => jobDone('blgfloat')(s) && s.blg.wAftS < 0.6 },
      { text: 'No.2 generator on the switchboard, the oil of No.1 renewed', pts: 10, hidden: true, check: (s) => jobDone('dgoil1')(s) && !!s.el.gen[1].cb },
      { text: 'The leak of the starting air system stopped', pts: 5, hidden: true, check: (s) => jobDone('airleak')(s) },
      { text: 'No water above the tank top, nothing discharged overboard except through the separator', pts: 5, maintain: true, hidden: true, check: (s) => s.blg.flood < 0.02 && !s.blg.illegal },
      { text: 'No black-out', pts: 5, maintain: true, check: (s) => !!s.el.bus.live },
    ],
  },
  ...MS_SCENARIOS,
];

const cmpGood = (s, i) => { const c = s.air.c[i]; return !!c.ld && c.tOn > 120 && c.pI > 4 && c.pI < 6 && c.tHp < 185 && c.tHp > 120; };

const sepGood = (s, i) => { const p = s.fo.pur[i]; return p.ok === 1 && p.ri > SEP.rStack && p.ri < SEP.rTop && p.tFeed >= 95 && discOf(s, i) === SEP.discs[discFor(s.fo.sett.rho)]; };

export class ScenarioEngine {
  constructor(sim) { this.sim = sim; sim.engine = this; this.of = null; this.def = null; sim.hooks.push((sm, dt) => this.hook(dt)); }
  /** The exercise that runs in the plant, found from the plant state: so it is right after a restore, in a replay and in a further window without being told. */
  get active() {
    const st = this.sim.s.scn; if (!st) return null; const of = st.def || st.id; if (of === this.of) return this.def;
    this.of = of; try { this.def = st.def ? compile(st.def) : SCENARIOS.find((x) => x.id === st.id) || null; } catch (e) { this.def = null; } return this.def;
  }
  /** Start an exercise on the currently loaded initial condition. opt: { mode: 'assess', prog: programme } */
  start(id, opt) {
    const sc = SCENARIOS.find((x) => x.id === id); if (!sc) return;
    const s = this.sim.s;
    s.scn = { id, t0: s.t, acc: 0, fired: 0, done: {}, failed: {}, x: 0, reports: [], pen: { blackout: 0, sd: 0, sld: 0, wrong: 0 }, bo0: s.el.boCount, sd: 0, sld: 0, ended: 0 };
    if (sc.setup) sc.setup(this.sim);
    this.mark(opt); this.sim.log(`SCORE  ${s.scn.mode ? 'Assessment' : 'Exercise'} started: ${sc.title}`, 'score');
  }
  /** Start an instructor-defined exercise (see custom.js); the definition is kept in the plant state. */
  startCustom(def, opt) {
    const sc = compile(def), s = this.sim.s; this.of = sc.def; this.def = sc;
    s.scn = { id: sc.id, def: sc.def, t0: s.t, acc: 0, fired: 0, done: {}, failed: {}, x: 0, reports: [], pen: { blackout: 0, sd: 0, sld: 0, wrong: 0 }, bo0: s.el.boCount, sd: 0, sld: 0, ended: 0 };
    if (sc.setup) sc.setup(this.sim);
    this.mark(opt); this.sim.log(`SCORE  ${s.scn.mode ? 'Assessment' : 'Exercise'} started: ${sc.title}`, 'score');
    return sc;
  }
  /** What the exercise is carried out as. Kept in the plant state: it survives a snapshot and reaches the result. */
  mark(opt) {
    const st = this.sim.s.scn; if (!opt || typeof opt !== 'object') return;
    if (opt.mode === 'assess') st.mode = 'assess';
    if (/^[a-z0-9-]{1,40}$/i.test(opt.prog || '')) st.prog = opt.prog;
  }
  /** While an assessment runs the hints, the guided procedures and the procedures of the help page stay closed. */
  assessing() { const st = this.sim.s.scn; return !!(this.active && st && !st.ended && st.mode === 'assess'); }
  // What a person does with the exercise goes through the command interface of the plant (sim.exercise), so that it is in the recording and is repeated in a replay.
  /** The exercise is given up. */
  stop() { this.sim.exercise('stop'); }
  /** Trainee reports a diagnosed fault: true or false, null when it was not taken (a replay is shown). */
  report(faultId) { const r = this.sim.exercise('report', faultId); return typeof r === 'boolean' ? r : null; }
  /** End the exercise. left = the trainee left it before its end (another plant state was loaded, the exercise abandoned). */
  finish(left) { this.sim.exercise('finish', left); }
  drop() { this.sim.s.scn = null; return ''; }
  hook(dt) {
    const sc = this.active, s = this.sim.s, st = s.scn;
    if (!sc || !st || st.ended) return;
    st.acc = (st.acc || 0) + dt; if (st.acc < 0.5) return; st.acc = 0;                 // kept with the exercise: a replay from any moment looks at the same steps
    const t = s.t - st.t0;
    const ev = sc.events || [];
    while (st.fired < ev.length && ev[st.fired].at <= t) { ev[st.fired].run(this.sim); st.fired++; }
    if (sc.tick) sc.tick(this.sim, st);
    const note = (k, text) => { if (!k.hidden) this.sim.log(`SCORE  ${text}: ${k.text}`, 'score'); };          // a hidden objective is not given away before the end
    sc.tasks.forEach((k, i) => {
      if (st.done[i] !== undefined || st.failed[i]) { if (k.maintain && !st.failed[i] && !k.check(s)) { st.failed[i] = t; delete st.done[i]; note(k, 'Objective violated'); } return; }
      if (k.maintain) { if (!k.check(s)) { st.failed[i] = t; note(k, 'Objective violated'); } return; }
      if (k.from !== undefined && t < k.from + 3) return;                 // let the triggering event take effect first
      if (k.within !== undefined && t > (k.from || 0) + k.within) { st.failed[i] = t; note(k, 'Objective missed (time limit)'); return; }
      if (k.check(s)) { st.done[i] = t; note(k, 'Objective achieved'); }
    });
    // penalties
    const boAllow = sc.allowBlackouts || 0;                                               // a dead-bus change-over the exercise expects (shore to generator)
    if (s.el.boCount > st.bo0 + st.pen.blackout + boAllow) st.pen.blackout = s.el.boCount - st.bo0 - boAllow;
    if (s.mec.sd && !st.sd) st.pen.sd++; st.sd = s.mec.sd;
    if (s.mec.sld && !st.sld) st.pen.sld++; st.sld = s.mec.sld;
    if (t > sc.minutes * 60) this.close();
  }
  judge(faultId) {
    const sc = this.active, st = this.sim.s.scn; if (!sc || !st) return false;
    if (st.reports.find((r) => r.id === faultId)) return true;
    const ok = !!this.sim.s.f[faultId] || !!(this.sim.s.mt && this.sim.s.mt.fixed[faultId]) || this.wasInjected(faultId);
    st.reports.push({ id: faultId, ok, t: this.sim.s.t - st.t0 });
    if (!ok) st.pen.wrong++;
    this.sim.log(`SCORE  Fault report "${FAULT_BY_ID[faultId] ? FAULT_BY_ID[faultId].name : faultId}": ${ok ? 'CORRECT' : 'not confirmed'}`, 'score');
    return ok;
  }
  /** Set during this exercise, by its programme or by the instructor (Sim.fault keeps the time). */
  wasInjected(id) { const st = this.sim.s.scn; return !!(st && st.inj && st.inj[id] !== undefined); }
  close(left) {
    const st = this.sim.s.scn; if (!st || st.ended) return '';
    if (left === 1) st.left = 1;
    const sc = this.active;
    // maintained objectives that were never violated count as achieved
    sc.tasks.forEach((k, i) => { if (k.maintain && !st.failed[i]) st.done[i] = this.sim.s.t - st.t0; });
    st.ended = this.sim.s.t || 0.05;                                              // ended in the first moment of a plant whose time begins at zero: ended all the same
    st.worst = Object.fromEntries(Object.entries(this.sim.s.al.st).filter(([, v]) => v.a && v.w !== undefined).map(([k, v]) => [k, +v.w.toPrecision(5)]));      // how far the alarms that stand now have gone: the plant runs on after the exercise
    sc.tasks.forEach((k, i) => { if (k.hidden) this.sim.log(`SCORE  Objective ${st.failed[i] ? 'missed' : st.done[i] !== undefined ? 'achieved' : 'not reached'}: ${k.text}`, 'score'); });
    this.sim.log(`SCORE  ${st.mode === 'assess' ? 'Assessment' : 'Exercise'} ${st.left ? 'left before its end' : 'finished'}. Score ${this.score().pct} %`, 'score'); return '';
  }
  score(st = this.sim.s.scn) {
    const sc = this.active;
    if (!sc || !st) return { pct: 0, got: 0, max: 0, pen: 0 };
    // "Maintain" objectives are only worth something if the trainee actually worked the exercise:
    // their points are scaled by the share of action objectives achieved.
    let act = 0, actMax = 0, keep = 0, max = 0;
    sc.tasks.forEach((k, i) => {
      max += k.pts;
      if (k.maintain) { if (!st.failed[i]) keep += k.pts; return; }
      actMax += k.pts; if (st.done[i] !== undefined && !st.failed[i]) act += k.pts;
    });
    let got = Math.round(act + keep * (actMax ? act / actMax : 1));
    const diag = sc.diag || [];
    const dOk = st.reports.filter((r) => r.ok && diag.includes(r.id)).length;
    max += diag.length * 5; got += dOk * 5;
    const pen = st.pen.blackout * (sc.id === 'blackout' || sc.id === 'erfire' || sc.id === 'erco2' ? 0 : 15) + Math.max(0, st.pen.sd - (sc.allowShutdowns || 0)) * (sc.id === 'blackout' ? 0 : 10) + Math.max(0, st.pen.sld - (sc.allowSlowdowns || 0)) * (sc.id === 'scavfire' ? 0 : 5) + st.pen.wrong * 3;
    return { got, max, pen, pct: Math.max(0, Math.round(((got - pen) / max) * 100)) };
  }
}
