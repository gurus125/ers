// Guided procedures: the standard operating sequences of the plant as check-lists whose steps are
// verified against the live plant state. A learning aid for the first sessions: the step that comes
// next is shown with the page it is carried out on; nothing is done for the trainee.
//
// A guide may carry `prepare(sim)`, which sets the situation it starts from (water in the bilges, a
// generator trip, a fire) and a line `situation` that says so; it is applied when the trainee loads
// the initial condition from the page of the guide.
//
// A step is `done` when its condition has been met once (it stays ticked); a ticked step whose
// condition is no longer met is shown as `lost` (for example a stand-by selection that was taken
// off again). A step marked `once` is an action that a later step rightly undoes (a pump started and
// stopped again): it stays ticked. Steps marked `keep` are conditions to hold through the whole procedure.
import { massAtLevel as jwMass } from '../models/jacket.js';
import { FM, suctionLift } from '../models/firemain.js';
import { tcPic, tcDesignFlow, tcSurgeX } from '../models/mainengine.js';
import { levelAtCutOut } from '../models/domestic.js';
import { SEP, discFor, discOf } from '../models/separator.js';
import { bpe } from '../models/fwg.js';
import { pSat } from './props.js';
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
const stby = (s, a, b) => (s.m[a].on && s.m[b].stby) || (s.m[b].on && s.m[a].stby);
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const running = (s) => s.mec.state === 'run';

export const GUIDES = [
  {
    id: 'power', ic: 'cold', title: 'Dead ship: electrical power and basic services',
    intro: 'No generator is running and the starting air receivers are nearly empty. The emergency generator starts from its own battery; with its power the emergency compressor fills the emergency receiver, which starts the first diesel generator.',
    steps: [
      { text: 'Start the emergency generator and close its breaker: emergency switchboard live', page: 'esb', done: (s) => s.el.esb.src === 'edg' || s.el.bus.live },
      { text: 'Start the emergency air compressor, open the emergency receiver outlet to the generator engines and shut the supply from the main receivers; charge above 16 bar', page: 'air', done: (s) => s.air.pEm > 16 || s.el.bus.live },
      { text: 'Start a diesel generator on diesel oil; when voltage and frequency are steady close its breaker: main switchboard live', page: 'msb', done: (s) => s.el.bus.live && nGen(s) >= 1 },
      { text: 'Emergency generator to AUTO: it opens its breaker, stops and stands by', page: 'esb', done: (s) => s.el.bus.live && !!s.el.edg.auto },
      { text: 'Start one sea water pump and one LT fresh water pump; select the second pumps as stand-by', page: 'cooling', done: (s) => stby(s, 'swp1', 'swp2') && stby(s, 'ltp1', 'ltp2') },
      { text: 'Engine room fans running', page: 'safety', done: (s) => s.m.erf1.on && s.m.erf2.on },
      { text: 'Fresh water hydrophore in service: select pump No.1 as duty pump', page: 'domestic', done: (s) => s.dw.sel > 0 && s.fw.p > 3 },
      { text: 'Main air compressors in AUTO, outlet of receiver 2 open, generator starting air from the main receivers again', page: 'air', done: (s) => !!s.air.auto1 && !!s.air.auto2 && !!s.v.airRec2Out && !!s.v.airDg },
      { text: 'Emergency compressor stopped, emergency receiver outlet shut: the receiver is kept full for the next dead ship', page: 'air', done: (s) => s.el.bus.live && !s.m.eac.on && !s.v.airEmOut && s.air.pEm > 14 },
      { text: 'Sewage plant blower running, discharge pump in AUTO', page: 'waste', done: (s) => s.m.sewb.on && !!s.wst.sewAuto },
      { text: 'Deck seal water pump running (the deck water seal is supplied at all times)', page: 'igs', done: (s) => s.m.dsp.on },
    ],
  },
  {
    id: 'steam', ic: 'power', title: 'Raising steam, heating the fuel, starting a purifier',
    intro: 'The auxiliary boiler is cold. Raise steam slowly with the vent open, then put the heating of the fuel tanks and the purifier in service. Heavy fuel oil cannot be pumped or cleaned cold.',
    steps: [
      { text: 'Water level in the lower part of the glass: the water swells by a tenth while it heats. Level controller to MANUAL with the feed valve shut', page: 'feed', once: true, done: (s) => !s.ctl.blrLvl.auto && s.ctl.blrLvl.out < 0.05 },
      { text: 'Start one boiler feed water pump, select the other as stand-by', page: 'steam', done: (s) => stby(s, 'bfw1', 'bfw2') },
      { text: 'Burner in AUTO and switched ON: purge, ignition, firing', page: 'steam', done: (s) => !!s.stm.brn.auto && !!s.stm.brn.sw },
      { text: 'Shut the drum vent when the pressure has passed 1 bar', page: 'steam', done: (s) => s.stm.p > 1 && !s.v.stmVent },
      { text: 'Open the main stop valve when the pressure has passed 4 bar', page: 'steam', done: (s) => s.stm.p > 4 && s.v.stmMain > 0.5 },
      { text: 'Level controller to AUTO: steam leaves the boiler from now on and the feed has to follow', page: 'feed', done: (s) => s.stm.p > 4 && !!s.ctl.blrLvl.auto },
      { text: 'Steam to the heating coils of the settling, service and bunker tanks', page: 'transfer', done: (s) => !!s.v.stmSett && !!s.v.stmServ && !!s.v.stmBunk },
      { text: 'Steam to the heater of the HFO purifiers', page: 'transfer', done: (s) => !!s.v.stmPur },
      { text: 'Steam to the trace heating of the fuel lines and to the fuel heaters of the engine', page: 'fuel', done: (s) => !!s.v.stmTrace && !!s.v.stmFoH },
      { text: 'Steam to the heater of the lubricating oil purifier', page: 'lube', done: (s) => !!s.v.stmLoPur },
      { text: 'Start an HFO purifier; open its feed when the bowl is up to speed', page: 'transfer', done: (s) => s.fo.pur.some((p) => p.ok === 1) },
      { text: 'Purifier separating with the oil above 90 °C', page: 'transfer', done: (s) => s.fo.pur.some((p) => p.ok === 1 && p.tFeed > 90) },
      { text: 'HFO transfer pump in AUTO: it keeps the settling tank filled', page: 'transfer', done: (s) => !!s.fo.ftpAuto },
      { text: 'Steam pressure above 6 bar', page: 'steam', done: (s) => s.stm.p > 6 },
      { text: 'Boiler water level between 30 and 80 % throughout', page: 'steam', keep: true, done: (s) => s.stm.level > 30 && s.stm.level < 80 },
    ],
  },
  {
    id: 'aux', ic: 'power', title: 'Main engine auxiliaries and preheating',
    intro: 'Lubricating oil, jacket water and fuel must circulate, and the engine must be warm, long before it is started: the maker asks for at least 50 °C at the jacket water outlet. Carry out the procedure "Raising steam" first: preheating and fuel heating need steam.',
    steps: [
      { text: 'Start one main lubricating oil pump, select the other as stand-by: pressure at the engine above 2 bar', page: 'lube', done: (s) => s.lo.pIn > 2 && stby(s, 'lop1', 'lop2') },
      { text: 'Lubricating oil purifier running with its feed valve open', page: 'lube', done: (s) => s.m.lopur.on && !!s.v.loPurFeed },
      { text: 'Start one jacket water pump, select the other as stand-by', page: 'jacket', done: (s) => s.ht.flow > 15 && stby(s, 'jwp1', 'jwp2') },
      { text: 'Steam to the jacket water preheater', page: 'jacket', done: (s) => !!s.v.stmPre || s.ht.tOut > 55 },
      { text: 'Stern tube lubricating oil pump running', page: 'lube', done: (s) => s.m.stlo.on },
      { text: 'Fuel supply pump and circulating pump running, the second pumps on stand-by: pressure at the engine above 6 bar', page: 'fuel', done: (s) => s.fo.eng.p > 6 && stby(s, 'fsp1', 'fsp2') && stby(s, 'fcp1', 'fcp2') },
      { text: 'Starting air receivers above 25 bar', page: 'air', done: (s) => s.air.p1 > 25 && s.air.p2 > 25 },
      { text: 'HFO service tank above 80 °C', page: 'fuel', done: (s) => s.fo.serv.t > 80 },
      { text: 'Change-over valve to HFO with the viscosity controller in AUTO', page: 'fuel', done: (s) => s.fo.sel < 0.05 && !!s.ctl.visc.auto && s.fo.serv.t > 76 },
      { text: 'Engine preheated: jacket water outlet above 55 °C', page: 'jacket', done: (s) => s.ht.tOut > 55 },
    ],
  },
  {
    id: 'standby', ic: 'inport', title: 'Stand-by for departure',
    intro: 'One hour before departure the engine room is made ready: power in reserve for the deck machinery and the thrusters, steering gear tested, the engine cleared of its interlocks and tried on air.',
    steps: [
      { text: 'Second generator on the board: power management to a minimum of two sets', page: 'msb', done: (s) => nGen(s) >= 2 },
      { text: 'Both steering gear pumps running', page: 'steering', done: (s) => s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Turning gear stopped and disengaged', page: 'ecr', done: (s) => !s.m.tg.on && !s.mec.tgEngaged },
      { text: 'Main starting air valve and control air valve open', page: 'ecr', done: (s) => !!s.v.meStartV && !!s.v.meCtlAir },
      { text: 'Circulating pump of the exhaust gas economiser running, the other on stand-by', page: 'steam', done: (s) => stby(s, 'egc1', 'egc2') },
      { text: 'Jacket water preheater steam shut once the engine is warm', page: 'jacket', done: (s) => !s.v.stmPre && s.ht.tOut > 50 },
      { text: 'Exhaust gas scrubber in open loop: sea suction and overboard valve open, one wash water pump running', page: 'emis', done: (s) => !!s.v.scrSea && !!s.v.scrOvb && (s.m.scrp1.on || s.m.scrp2.on) },
      { text: 'Scrubber damper to "gas through scrubber" when the wash water flows', page: 'emis', done: (s) => !!s.egc.damper && s.egc.wash > 100 },
      { text: 'No start interlock active: the engine is ready', page: 'ecr', done: (s) => s.mec.blocked.length === 0 && s.air.pMe > 25 },
    ],
  },
  {
    id: 'departure', ic: 'standby', title: 'Manoeuvring and full away',
    intro: 'The bridge rings its orders on the telegraph (free play: page Navigation bridge). Answer each order at once. After a start from cold the fuel loop still holds diesel oil: heavy fuel replaces it as the engine consumes, and its temperature must not change by more than 2 °C a minute, so sea speed waits at FULL until the heavy fuel has come through. Then the bridge rings NAV. FULL: the load programme takes the engine up slowly, and the plant is changed to its sea condition.',
    steps: [
      { text: 'Answer the telegraph: engine started and running on the first order', page: 'ecr', done: (s) => running(s) && Math.abs(s.me.rpm) > 20 },
      { text: 'Every order answered within 30 seconds', page: 'ecr', keep: true, done: (s) => !(al(s, 'ME-TELEG') && s.al.st['ME-TELEG'].c > 30) },
      { text: 'At FULL: wait for the heavy fuel. The engine was started on the diesel oil in the fuel loop; ask the bridge to hold FULL until less than 30 % diesel oil is left at the engine and the viscosity controller holds its set point', page: 'fuel', done: (s) => s.fo.eng.x < 0.3 && Math.abs(s.fo.viscMeas - s.ctl.visc.sp) < 2 },
      { text: 'NAV. FULL ordered and answered: the load programme is running the engine up', page: 'ecr', done: (s) => s.mec.bridgeOrder === 9 && s.me.rpm > 88 },
      { text: 'Sea speed reached: above 105 r/min', page: 'ecr', done: (s) => s.me.rpm > 105 },
      { text: 'No fuel temperature gradient alarm (heavy fuel taken in too fast at high power)', page: 'fuel', keep: true, done: (s) => !al(s, 'ME-FO-DT') },
      { text: 'One steering gear pump stopped and selected as stand-by', page: 'steering', done: (s) => s.me.rpm > 88 && stby(s, 'sgp1', 'sgp2') },
      { text: 'Power management back to a minimum of one set: the second generator is unloaded and stopped', page: 'msb', done: (s) => s.me.rpm > 88 && s.el.pms.minGens === 1 && nGen(s) === 1 },
      { text: 'Sewage plant: overboard discharge valve open (allowed at sea, more than 12 miles from land)', page: 'waste', done: (s) => s.me.rpm > 88 && !!s.v.sewOvbV },
      { text: 'No slow-down, no shut-down', page: 'alarms', keep: true, done: (s) => !s.mec.sld && !s.al.sdReq },
    ],
  },
  {
    id: 'arrival', ic: 'sea', title: 'Arrival and finished with engines',
    intro: 'The bridge gives one hour of notice. The engine is brought down by the load programme, power and steering are doubled for the manoeuvres, and after "finished with engines" the engine is secured but kept circulating while it cools down.',
    steps: [
      { text: 'Second generator on the board before manoeuvring', page: 'msb', done: (s) => nGen(s) >= 2 },
      { text: 'Both steering gear pumps running', page: 'steering', done: (s) => s.m.sgp1.on && s.m.sgp2.on },
      { text: 'Fresh water generator out of service before port waters', page: 'jacket', done: (s) => s.fwg.prod < 1 },
      { text: 'Engine brought down to manoeuvring speed on the order of the bridge', page: 'ecr', done: (s) => s.mec.bridgeOrder <= 8 && Math.abs(s.me.rpm) < 90 },
      { text: 'Engine stopped on the order of the bridge', page: 'ecr', done: (s) => s.mec.bridgeOrder === 4 && s.mec.state === 'stop' && Math.abs(s.me.rpm) < 5 },
      { text: 'Finished with engines: main starting air valve and control air valve shut', page: 'ecr', done: (s) => s.mec.state === 'stop' && !s.v.meStartV && !s.v.meCtlAir },
      { text: 'Turning gear engaged', page: 'ecr', done: (s) => s.mec.state === 'stop' && s.mec.tgEngaged === 1 },
      { text: 'Boiler burner in AUTO and ON: in port the oil-fired boiler carries the steam load', page: 'steam', done: (s) => s.mec.state === 'stop' && !!s.stm.brn.auto && !!s.stm.brn.sw && s.stm.p > 5 },
      { text: 'Lubricating oil and jacket water kept circulating while the engine cools down', page: 'lube', keep: true, done: (s) => s.lo.pIn > 2 && s.ht.flow > 10 },
    ],
  },
  {
    id: 'mdo', ic: 'sea', title: 'Change-over from heavy fuel oil to diesel oil at sea',
    intro: 'Heavy fuel oil is at 130 °C or more at the engine, diesel oil must not be heated. The change is made in small steps so that the fuel pumps follow the temperature: not more than 2 °C a minute. The cylinder oil follows the fuel.',
    steps: [
      { text: 'Begin: change-over valve a first step towards diesel oil (5 %)', page: 'fuel', done: (s) => s.fo.sel > 0.02 },
      { text: 'No fuel temperature gradient alarm: 5 % every two to three minutes', page: 'fuel', keep: true, done: (s) => !al(s, 'ME-FO-DT') },
      { text: 'Change-over valve fully on diesel oil', page: 'fuel', done: (s) => s.fo.sel >= 0.99 },
      { text: 'More than 90 % diesel oil in the fuel loop of the engine', page: 'fuel', done: (s) => s.fo.eng.x > 0.9 },
      { text: 'Steam to the fuel heaters shut', page: 'fuel', done: (s) => s.fo.eng.x > 0.9 && (!s.v.stmFoH || s.ctl.visc.out < 0.05) },
      { text: 'Cylinder oil for low-sulphur fuel: outlet of the BN 40 tank open, then the BN 100 outlet shut', page: 'lube', done: (s) => !!s.v.cylOut2 && !s.v.cylOut1 },
      { text: 'Sulphur content of the diesel oil entered at the lubricator control (bunker delivery note)', page: 'lube', done: (s) => s.lo.sSet <= 0.5 },
      { text: 'Engine kept in service: no slow-down, fuel pressure at the engine normal', page: 'ecr', keep: true, done: (s) => !s.mec.sld && s.fo.eng.p > 5 && s.me.rpm > 60 },
    ],
  },
  {
    id: 'fwg', ic: 'sea', title: 'Starting the fresh water generator',
    intro: 'The evaporator boils sea water under vacuum with the heat of the jacket water. It is started only in open sea, with the engine at steady load. Vacuum comes before heat: without it the shell only becomes hot. The jacket water is admitted slowly: taking the heat too quickly cools the engine.',
    steps: [
      { text: 'Start the ejector pump', page: 'fwg', done: (s) => s.m.fwej.on },
      { text: 'Shut the vacuum breaker; wait for a vacuum of 90 % or more', page: 'fwg', done: (s) => !s.v.fwgVac && s.fwg.pShell < 0.11 },
      { text: 'Open the feed water valve; the flow indicator shows 3 to 4 t/h', page: 'fwg', done: (s) => !!s.v.fwgFeed && s.fwg.mFeed > 0.8 && s.fwg.mFeed < 1.15 },
      { text: 'Start the scale inhibitor dosing (refill the dosing tank if it is empty)', page: 'fwg', done: (s) => !!s.fwg.dose && s.fwg.chem > 0 },
      { text: 'Admit jacket water to the heater in steps (25 %, 50 %, …) until the water boils', page: 'fwg', done: (s) => s.v.fwgJw > 0.2 && s.fwg.prod > 1 },
      { text: 'Start the distillate pump as soon as the water boils (distillate standing in the condenser stops the condensation)', page: 'fwg', done: (s) => s.m.fwdp.on },
      { text: 'Production above 15 t a day', page: 'fwg', done: (s) => s.fwg.prod > 15 },
      { text: 'Shell between 38 and 50 °C, brine below 1.5 × sea, no air in the shell (pressure within 0.02 bar of the vapour pressure)', page: 'fwg', done: (s) => s.fwg.prod > 15 && s.fwg.tB > 38 && s.fwg.tB < 50 && s.fwg.conc < 1.5 && s.fwg.pShell - pSat(s.fwg.tB - bpe(s.fwg.sB)) < 0.02 },
      { text: 'Salinity below 10 ppm and no dumping: open the valve to the fresh water tank', page: 'fwg', done: (s) => !!s.v.fwgToTank && s.fwg.sal < 10 && !s.fwg.dumping },
      { text: 'Jacket water outlet of the engine stays above 75 °C', page: 'jacket', keep: true, done: (s) => s.ht.tOut > 75 },
    ],
  },
  {
    id: 'eca', ic: 'sea', title: 'Before an emission control area: scrubber and SCR',
    intro: 'The ship stays on high-sulphur fuel and complies with the exhaust gas cleaning system. Inside the area the limits are an SO2/CO2 ratio of 4.3 (fuel of 0.10 % sulphur) and 3.4 g/kWh of NOx. The catalyst needs more than twenty minutes to warm up: begin early.',
    steps: [
      { text: 'Start the second wash water pump of the scrubber', page: 'emis', done: (s) => s.m.scrp1.on && s.m.scrp2.on },
      { text: 'SO2/CO2 ratio at 4.3 or below', page: 'emis', done: (s) => s.egc.wash > 350 && s.egc.ratio <= 4.3 },
      { text: 'Engage the SCR reactor: exhaust gas through the catalyst', page: 'emis', done: (s) => !!s.egc.scrOn },
      { text: 'Start the urea dosing pump and select DOSING AUTO', page: 'emis', done: (s) => s.m.urp.on && !!s.egc.doseAuto },
      { text: 'Catalyst warmed through to 310 °C: dosing begins by itself', page: 'emis', done: (s) => s.egc.tCat >= 310 },
      { text: 'NOx at 3.4 g/kWh or below', page: 'emis', done: (s) => !!s.egc.scrOn && s.egc.nox <= 3.4 },
      { text: 'No ammonia slip alarm, no scrubber trip', page: 'emis', keep: true, done: (s) => !al(s, 'SCR-NH3') && !s.egc.trip },
    ],
  },
  {
    id: 'sgtg', ic: 'sea', title: 'Shaft generator and turbo generator at sea',
    intro: 'At steady sea speed the electrical power is taken from the main engine: the shaft generator from the shaft, the turbo generator from the surplus steam of the exhaust gas economiser. The diesel generators stop and stand by. Before manoeuvring the diesel generators take the load again.',
    steps: [
      { text: 'Shaft generator: excitation ON', page: 'sgtg', done: (s) => !!s.el.sg.on || !!s.el.sg.cb },
      { text: 'Shaft generator synchronised and its breaker closed', page: 'sgtg', done: (s) => !!s.el.sg.cb },
      { text: 'Diesel generators unloaded and stopped: the shaft generator carries the switchboard', page: 'msb', done: (s) => !!s.el.sg.cb && nGen(s) === 0 },
      { text: 'Turbo generator: vacuum pump and lubricating oil pump running', page: 'sgtg', done: (s) => s.m.tgvp.on && s.m.tglo.on },
      { text: 'Steam valve to the turbine open: casing warmed above 112 °C with the drain open, vacuum below 0.2 bar', page: 'sgtg', done: (s) => !!s.v.tgStm && s.el.tg.tCas > 112 && s.el.tg.vac < 0.2 },
      { text: 'Turbine started and at speed', page: 'sgtg', done: (s) => s.el.tg.phase === 'run' },
      { text: 'Casing drain shut', page: 'sgtg', done: (s) => s.el.tg.phase === 'run' && !s.v.tgDrain },
      { text: 'Turbo generator breaker closed and delivering power', page: 'sgtg', done: (s) => !!s.el.tg.cb && s.el.tg.p > 20 },
      { text: 'Switchboard frequency within 59.5 to 60.5 Hz, no black-out', page: 'msb', keep: true, done: (s) => !!s.el.bus.live && Math.abs(s.el.bus.f - 60) < 0.5 },
    ],
  },
  {
    id: 'ows', ic: 'sea', title: 'Bilge water: wells to the holding tank, holding tank through the 15 ppm separator',
    situation: 'Water in the three bilge wells and 14 m³ in the bilge holding tank.',
    prepare: (sim) => { const b = sim.s.blg; b.wFwd = 0.9; b.wAftP = 1.1; b.wAftS = 1.0; b.hold = 14; },
    intro: 'Bilge water goes overboard only through the 15 ppm separator, with the ship en route and outside special areas, and every transfer and discharge is entered in the Oil Record Book. Note the time and the counters before you begin.',
    steps: [
      { text: 'Open the suction valves of the bilge wells and start the bilge pump to the holding tank', once: true, page: 'bilge', done: (s) => s.m.blgp.on && (!!s.v.blgFwd || !!s.v.blgAftP || !!s.v.blgAftS) },
      { text: 'All three wells pumped down (below 0.3 m³ each)', page: 'bilge', done: (s) => s.blg.wFwd < 0.3 && s.blg.wAftP < 0.3 && s.blg.wAftS < 0.3 },
      { text: 'Bilge pump stopped and the well suctions shut', page: 'bilge', done: (s) => s.blg.wFwd < 0.3 && s.blg.wAftP < 0.3 && s.blg.wAftS < 0.3 && !s.m.blgp.on && !s.v.blgFwd && !s.v.blgAftP && !s.v.blgAftS },
      { text: 'Start the separator pump and open the overboard valve: discharge below 15 ppm', once: true, page: 'bilge', done: (s) => s.m.owsp.on && !!s.v.owsOvb },
      { text: 'At least 1 m³ discharged through the separator', page: 'bilge', done: (s) => s.blg.ovb >= 1 },
      { text: 'Separator stopped and the overboard valve shut', page: 'bilge', done: (s) => s.blg.ovb >= 1 && !s.m.owsp.on && !s.v.owsOvb },
      { text: 'Oil Record Book: the transfer (code D) and the discharge through the separator entered', page: 'orb', done: (s) => ['well', 'ows'].every((k) => s.orb.ent.some((e) => e.k === k && !e.x)) },
      { text: 'Nothing discharged unlawfully', page: 'bilge', keep: true, done: (s) => !s.blg.illegal && !(s.blg.ovbEmerg > 0) },
    ],
  },
  {
    id: 'bunker', ic: 'inport', title: 'Bunkering heavy fuel oil',
    situation: 'A bunker barge is alongside with 300 m³ of fuel oil for the two bunker tanks (port 200 m³, starboard 230 m³ on board). Agreed: start at 50 m³/h, at most 200 m³/h, the ship stops the delivery.',
    prepare: (sim) => { const fo = sim.s.fo; fo.bunkP.vol = 200; fo.bunkS.vol = 230; fo.ftpAuto = 0; sim.s.m.ftp.cmd = 0; },
    intro: 'Most oil spills from ships happen while bunkering. Before the hose is connected the quantity, the rates and the signals are agreed with the barge, the tanks are sounded and the scuppers are plugged. The line is opened to the tanks before any rate is ordered, the delivery starts slowly and is slowed down again for topping off. Use time acceleration once the delivery is steady.',
    steps: [
      { text: 'Connect the bunker hose', once: true, page: 'bunker', done: (s) => !!s.bk.conn },
      { text: 'Open the manifold valve and both filling valves before any rate is ordered', once: true, page: 'bunker', done: (s) => !!s.bk.conn && !!s.v.bkMan && !!s.v.bkP && !!s.v.bkS },
      { text: 'Order the starting rate of 50 m³/h; check hose, manifold and soundings while the first 5 m³ come in', page: 'bunker', done: (s) => s.bk.recv > 5 },
      { text: 'Order the full rate of 200 m³/h', once: true, page: 'bunker', done: (s) => s.bk.recv > 5 && s.bk.rate > 150 },
      { text: 'Shut the filling valve of the fuller tank when it has its share – never the last open valve against the barge pump', once: true, page: 'bunker', done: (s) => s.bk.rate > 20 && (!s.v.bkP || !s.v.bkS) && (!!s.v.bkP || !!s.v.bkS) },
      { text: 'Reduce to 50 m³/h for topping off', once: true, page: 'bunker', done: (s) => s.bk.recv > 250 && s.bk.rate > 1 && s.bk.rate < 80 },
      { text: 'Order STOP shortly before 300 m³: 290 m³ or more received and the rate at zero', page: 'bunker', done: (s) => s.bk.recv >= 290 && s.bk.rate < 1 },
      { text: 'Tanks level: port and starboard within 15 m³', page: 'bunker', done: (s) => s.bk.recv >= 290 && s.bk.rate < 1 && Math.abs(s.fo.bunkP.vol - s.fo.bunkS.vol) < 15 },
      { text: 'Shut the filling valves and the manifold valve, disconnect the hose', page: 'bunker', done: (s) => s.bk.recv >= 290 && !s.bk.conn && !s.v.bkMan && !s.v.bkP && !s.v.bkS },
      { text: 'Oil Record Book: the bunkering entered under code H with place, times, grade and tonnes', page: 'orb', done: (s) => s.orb.ent.some((e) => e.k === 'bunk' && !e.x) },
      { text: 'Manifold pressure below 7 bar', page: 'bunker', keep: true, done: (s) => s.bk.pLine < 7 },
      { text: 'No tank above 92 %, nothing spilled, nothing to the overflow tank', page: 'bunker', keep: true, done: (s) => Math.max(s.fo.bunkP.vol, s.fo.bunkS.vol) <= 0.92 * 400 + 0.5 && s.bk.spill <= 0 && s.fo.ovf < 2.0 },
    ],
  },
  {
    id: 'blackout', ic: 'sea', title: 'Emergency: black-out at sea',
    situation: 'The running generator trips; the other two sets are in manual and do not start by themselves.',
    prepare: (sim) => { sim.s.el.gen[1].mode = 'man'; sim.s.el.gen[2].mode = 'man'; sim.fault('dg_trip1', 1); sim.run(15); },
    intro: 'Everything stops: lighting, pumps, steering gear, and the main engine shuts down on lubricating oil pressure. The emergency generator starts by itself and feeds the emergency switchboard. First power, then the pumps of the engine, then the engine – and tell the bridge.',
    steps: [
      { text: 'Emergency generator running and feeding the emergency switchboard (automatic: check it)', page: 'esb', done: (s) => s.el.esb.src === 'edg' || !!s.el.bus.live },
      { text: 'Control lever of the main engine to STOP', once: true, page: 'ecr', done: (s) => s.mec.ecrTg === 4 },
      { text: 'Start a stand-by diesel generator and close its breaker on the dead switchboard', page: 'msb', done: (s) => !!s.el.bus.live && nGen(s) >= 1 },
      { text: 'Pumps of the main engine running again (sequential restart): lubricating oil, cooling water, fuel', page: 'overview', done: (s) => !!s.el.bus.live && s.lo.pIn > 2 && s.lt.flow > 300 && s.fo.eng.p > 6 && s.ht.flow > 15 },
      { text: 'A steering gear pump running', page: 'steering', done: (s) => !!s.el.bus.live && (s.m.sgp1.on || s.m.sgp2.on) },
      { text: 'Second generator on the board', page: 'msb', done: (s) => nGen(s) >= 2 },
      { text: 'Shut-down cleared (lever at STOP, oil pressure back); main engine started again and running ahead', page: 'ecr', done: (s) => !!s.el.bus.live && !s.mec.sd && running(s) && s.me.rpm > 30 },
      { text: 'Emergency generator stopped and back in AUTO', page: 'esb', done: (s) => !!s.el.bus.live && s.el.edg.phase === 'stop' && !!s.el.edg.auto },
    ],
  },
  {
    id: 'scavfire', ic: 'sea', title: 'Emergency: scavenge fire',
    situation: 'Fire in the scavenge air space of cylinder 4.',
    prepare: (sim) => { sim.fault('scavfire4', 0.9); sim.run(20); },
    intro: 'Signs: scavenge box temperature of one unit high, exhaust temperature of that unit up, sparks and smoke, turbocharger surging. The safety system orders a slow-down; follow it with the lever, cut the fuel to the unit on fire, keep the cylinder oil going. The fire burns out in a few minutes once the unit no longer fires at low load. Do not stop the engine with the fire burning unless it spreads, and do not open the scavenge space until it is cold.',
    steps: [
      { text: 'Find the unit: scavenge box temperature high', page: 'cylinders', done: (s) => s.me.cyl.some((c) => c.tScav > 100) || s.me.cyl.some((c) => c.cut === 1) || !s.f.scavfire4 },
      { text: 'The safety system slows the engine down by itself: inform the bridge and bring the control lever to DEAD SLOW or SLOW (below 55 r/min)', once: true, page: 'ecr', done: (s) => Math.abs(s.me.rpm) < 55 && running(s) && s.mec.ecrTg >= 5 && s.mec.ecrTg <= 6 },
      { text: 'Cut out the fuel pump of the unit on fire', page: 'cylinders', done: (s) => s.me.cyl.some((c) => c.cut === 1) || !s.f.scavfire4 },
      { text: 'Fire out: scavenge box temperature of the unit falling to that of the others', page: 'cylinders', done: (s) => !s.f.scavfire4 && s.me.cyl.every((c) => c.tScav < 120) },
      { text: 'Fuel pump of the unit back in service', page: 'cylinders', done: (s) => !s.f.scavfire4 && s.me.cyl.every((c) => !c.cut) },
      { text: 'Speed increased again in agreement with the bridge: above 80 r/min', page: 'ecr', done: (s) => !s.f.scavfire4 && s.me.cyl.every((c) => !c.cut) && s.me.rpm > 80 },
      { text: 'Engine not shut down by the safety system', page: 'alarms', keep: true, done: (s) => !s.mec.sd },
    ],
  },
  {
    id: 'dgstart', ic: 'sea', title: 'Generator engine: start at the engine after work and hand-over to the control room',
    situation: 'Diesel generator 2 as the fitters left it after an overhaul: LOCAL control, starting air valve at the engine shut, pre-lubricating pump off, power management mode MANUAL.',
    prepare: (sim) => { Object.assign(sim.s.el.gen[1], { loc: 1, airV: 0, pl: 0, mode: 'man' }); sim.run(20); },
    intro: 'After work on a generator engine the first start is made at the engine, where the watch-keeper sees and hears it: pre-lubricate, open the starting air, start from the local panel, check the readings, and only then hand the set over to the control room. A set left in LOCAL is passed over by the power management, also in a black-out. Compare the exhaust temperatures of the cylinders once the set carries load: all near the mean is healthy.',
    steps: [
      { text: 'Pre-lubricating pump of DG2 to AUTO: oil pressure at the engine above 0.3 bar', page: 'dglocal', once: true, done: (s) => !!s.el.gen[1].pl && s.el.gen[1].pLo > 0.3 },
      { text: 'Starting air valve at the engine open', page: 'dglocal', done: (s) => !!s.el.gen[1].airV },
      { text: 'Engine started from the local panel, with pre-lubrication pressure', page: 'dglocal', once: true, done: (s) => s.el.gen[1].lst === 1 && s.el.gen[1].phase === 'run' },
      { text: 'Readings at the engine: at speed, lubricating oil pressure above 3 bar, voltage up', page: 'dglocal', once: true, done: (s) => s.el.gen[1].phase === 'run' && s.el.gen[1].n > 0.97 && s.el.gen[1].pLo > 3 && s.el.gen[1].v > 0.95 },
      { text: 'Control position REMOTE: the set is handed over to the control room', page: 'dglocal', once: true, done: (s) => !s.el.gen[1].loc && (s.el.gen[1].phase === 'run' || !!s.el.gen[1].cb) },
      { text: 'Power management mode of DG2 to AUTO: the set can be synchronised by the power management and is a stand-by set again', page: 'msb', done: (s) => !s.el.gen[1].loc && s.el.gen[1].mode === 'auto' },
      { text: 'DG2 synchronised (SYNC on its switchboard panel) and its breaker closed', page: 'msb', once: true, done: (s) => !!s.el.gen[1].cb },
      { text: 'On load: exhaust temperatures of all cylinders within 25 °C of their mean. Read them soon: with little load on the board the power management stops the surplus set after a minute and a half', page: 'dglocal', once: true, done: (s) => { const g = s.el.gen[1], m = g.cyl.reduce((x, y) => x + y, 0) / g.cyl.length; return !!g.cb && g.p > 120 && m > 200 && g.cyl.every((x) => Math.abs(x - m) < 25); } },
      { text: 'No engine started without pre-lubrication pressure', page: 'dglocal', keep: true, done: (s) => s.el.gen.every((g) => g.lst !== 2) },
      { text: 'No black-out', page: 'msb', keep: true, done: (s) => !!s.el.bus.live },
    ],
  },
  {
    id: 'acstart', ic: 'sea', title: 'Air conditioning plant: start on a hot day',
    situation: 'Hot, humid day (33 °C, 75 %). The air conditioning plant was stopped for work: compressor off, supply fan stopped, fresh air damper wide open, set point left at 19 °C. The accommodation is at 30 °C.',
    prepare: (sim) => { const s = sim.s; s.env.tAir = 33; s.env.rh = 75; sim.motor('acf', 'stop'); Object.assign(s.ac, { sw: 0, step: 0, fresh: 1, sp: 19, tRoom: 30, xRoom: 0.019 }); sim.run(20); },
    intro: 'The compressor of an air conditioning plant is started against a warm evaporator and must not be loaded at once: air first, then the compressor on its lowest capacity step, a look at the pressures, and only then the automatic capacity control. The fresh air is kept small while the accommodation is pulled down: on the chart of the states of the air every kilogram of outside air has to come all the way down to the coil.',
    steps: [
      { text: 'LT cooling water circulating: the condenser needs it', page: 'cooling', done: (s) => s.lt.flow > 20 },
      { text: 'Supply fan started: air flow proved', page: 'hvac', done: (s) => !!s.m.acf.on && s.ac.mAir > 2 },
      { text: 'Fresh air damper reduced to 40 % or less for the pull-down', page: 'hvac', done: (s) => s.ac.fresh <= 0.4 },
      { text: 'Set point to a sensible value: 23 to 25 °C', page: 'hvac', done: (s) => s.ac.sp >= 23 && s.ac.sp <= 25 },
      { text: 'Capacity control to MANUAL on 25 %, then plant ON: the compressor starts on one step', page: 'hvac', once: true, done: (s) => !!s.m.accp.on && !s.ac.auto && s.ac.step === 1 },
      { text: 'Readings with the compressor running: discharge below 12 bar, superheat 4 to 9 K, sight glass clear', page: 'hvac', once: true, done: (s) => !!s.m.accp.on && s.ac.pDis - 1.013 < 12 && s.ac.pDis > s.ac.pSuc + 2 && s.ac.sh > 4 && s.ac.sh < 9 && s.ac.gas > 0.85 },
      { text: 'Capacity control to AUTO: the plant adds a step every 45 seconds as long as the accommodation is warm', page: 'hvac', done: (s) => !!s.ac.sw && !!s.ac.auto },
      { text: 'Accommodation pulled down below 27 °C (use time acceleration)', page: 'hvac', done: (s) => !!s.ac.sw && s.ac.tRoom < 27 },
      { text: 'No high pressure trip', page: 'hvac', keep: true, done: (s) => !s.ac.hpTrip },
      { text: 'No low pressure cut-out', page: 'hvac', keep: true, done: (s) => !s.ac.lp },
    ],
  },
  {
    id: 'hydro', ic: 'inport', title: 'Hydrophore: restoring the air cushion',
    situation: 'Early morning in port. The duty pump of the hydrophore starts every minute or two: over the last weeks the air cushion has gone into solution and nobody has topped it up. The vessel is almost full of water.',
    prepare: (sim) => { const s = sim.s; s.clock = 6.25 * 3600; s.dw.pV = 0.3; s.dw.vw = 0.95; sim.run(120); },
    intro: 'A hydrophore delivers water between two pump starts only as far as its air cushion can expand: with the correct charge about 90 litres, with the cushion gone a few litres. The pump then starts every few seconds until its motor overheats. The cushion is restored with working air while the plant stays in service: the air pushes the water level down as the consumers draw the water off. Look at the chart on the page: the blue curve is the air in the vessel now, the dashed curve the correct charge.',
    steps: [
      { text: 'Working air available: main air receivers above 20 bar', page: 'air', done: (s) => s.air.pMain > 20 },
      { text: 'Duty pump left selected: the ship keeps its water during the work', page: 'domestic', done: (s) => s.dw.sel > 0 },
      { text: 'Air charging valve opened: the pressure rises to 6 bar, above the cut-out, and the pump rests', page: 'domestic', once: true, done: (s) => !!s.v.dwAir && s.fw.p > 5.6 },
      { text: 'The consumers draw the water off and the level falls: wait for a level at the cut-out of 75 % or less (use time acceleration)', page: 'domestic', once: true, done: (s) => levelAtCutOut(s.dw.pV) <= 0.75 },
      { text: 'Charging valve shut with the level at the cut-out between 62 and 78 %', page: 'domestic', done: (s) => !s.v.dwAir && cushionOk(s) },
      { text: 'One working cycle watched: the pump is called at 4.0 bar ...', page: 'domestic', once: true, done: (s) => !s.v.dwAir && (!!s.m.fwhp.on || !!s.m.fwhp2.on) && cushionOk(s) },
      { text: '... and stops at 5.5 bar with the vessel about 70 % full', page: 'domestic', once: true, done: (s) => !s.v.dwAir && !s.m.fwhp.on && !s.m.fwhp2.on && s.fw.p > 5.2 && s.dw.level > 0.6 && s.dw.level < 0.8 && s.dw.starts > 0 && cushionOk(s) },
      { text: 'Vent valve shut', page: 'domestic', keep: true, done: (s) => !s.v.dwVent },
      { text: 'Pressure for the ship kept above 3 bar throughout', page: 'domestic', keep: true, done: (s) => s.fw.p > 3 },
    ],
  },
  {
    id: 'stores', ic: 'inport', title: 'Provision plant: pull-down after a delivery of stores',
    situation: 'In port. A delivery of stores has just been struck down into the provision rooms: meat and fish that warmed up on the quay, vegetables at outside temperature. The doors stood open for an hour. All three rooms are above their set points.',
    prepare: (sim) => { const s = sim.s; s.ref.stores = 1; sim.run(120); },
    intro: 'One compressor holds the provision rooms in normal service and runs about half of the time. After a delivery all three thermostats call at once and the goods give up their heat for hours: one compressor then runs without a pause on a high suction pressure and the rooms come down slowly. The second compressor is put on for the pull-down and taken off again when the rooms are down. Watch the pressures: two compressors load the condenser twice as much.',
    steps: [
      { text: 'All three rooms above their set points, all solenoid valves open', page: 'provision', once: true, done: (s) => s.ref.sol.every((x) => x === 1) },
      { text: 'LT cooling water through the condenser', page: 'cooling', done: (s) => s.lt.flow > 20 },
      { text: 'COMPRESSORS IN AUTO to BOTH: the second compressor starts', page: 'provision', once: true, done: (s) => s.ref.n === 2 && !!s.m.refc1.on && !!s.m.refc2.on },
      { text: 'Readings with both running: suction near 0 bar, discharge below 13 bar, sight glass clear, superheat about 6 K', page: 'provision', once: true, done: (s) => !!s.m.refc1.on && !!s.m.refc2.on && s.ref.pSuc - 1.013 > -0.3 && s.ref.pSuc - 1.013 < 0.8 && s.ref.pDis - 1.013 < 13 && s.ref.gas > 0.85 && s.ref.sh < 9 },
      { text: 'Meat and fish room back below −17 °C (use time acceleration)', page: 'provision', once: true, done: (s) => s.ref.tMeat < -17 && s.ref.tFish < -17 },
      { text: 'Vegetable room back below 5 °C', page: 'provision', once: true, done: (s) => s.ref.tVeg < 5 },
      { text: 'Rooms down: back to ONE compressor', page: 'provision', done: (s) => s.ref.n === 1 && s.ref.tMeat < -16.5 && s.ref.tFish < -16.5 },
      { text: 'Control left in AUTO', page: 'provision', keep: true, done: (s) => !!s.ref.auto },
      { text: 'Defrosting by the clock left on', page: 'provision', keep: true, done: (s) => !!s.ref.defAuto },
      { text: 'No high pressure trip', page: 'provision', keep: true, done: (s) => !s.ref.hpTrip },
    ],
  },
  {
    id: 'sepstart', ic: 'sea', title: 'Fuel separator: putting the stand-by purifier in service',
    situation: 'At sea. No.1 heavy fuel purifier is in service, No.2 is stopped and has been overhauled. It is to be started and proven, then No.1 is taken out and left as the stand-by.',
    prepare: (sim) => { const p = sim.s.fo.pur[1]; p.foul = 0.02; p.sl = 0; },
    intro: 'A purifier is a bowl turning at several thousand revolutions with a stack of conical discs. The oil rises between the discs; water and solids, being heavier, are thrown outwards. Water leaves over the gravity disc, solids collect at the bowl wall and are thrown out when the control unit opens the bowl for a moment. Before any oil is let in the bowl must be at full speed, closed and filled with water up to the edge of the top disc: this water seal keeps the oil from leaving through the water outlet. The control unit does the sequence; what you do is watch that every step really happens.',
    steps: [
      { text: 'Before the start: operating water from the hydrophore above 3 bar', page: 'separator', done: (s) => s.fw.p > 3 },
      { text: 'Steam to the feed heaters, settling tank outlet open', page: 'separator', done: (s) => !!s.v.stmPur && !!s.v.qcSett },
      { text: 'Gravity disc of No.2 is the one for the fuel in the settling tank', page: 'separator', done: (s) => discOf(s, 1) === SEP.discs[discFor(s.fo.sett.rho)] },
      { text: 'Start No.2 purifier: the bowl runs up for five minutes, the motor current is high until it is at speed', page: 'separator', once: true, done: (s) => !!s.m.hpur2.on && s.fo.pur[1].n > 0.3 },
      { text: 'Bowl at full speed, vibration normal after the critical speed', page: 'separator', once: true, done: (s) => s.fo.pur[1].n >= 0.97 && s.fo.pur[1].vib < 5 },
      { text: 'Open the feed valve: the bowl closes, the water seal is made, then the oil is let in', page: 'separator', once: true, done: (s) => !!s.v.hpur2Feed && s.fo.pur[1].ok === 1 },
      { text: 'Proven: clean oil pressure about 1.8 bar, feed at 95 °C or more, the boundary under the green band', page: 'separator', once: true, done: (s) => { const p = s.fo.pur[1]; return p.ok === 1 && p.pOut > 1.6 && p.tFeed >= 95 && p.ri > SEP.rStack && p.ri < SEP.rTop; } },
      { text: 'DISCHARGE NOW on No.2: watch the sequence and the dip of the bowl speed, then separating again', page: 'separator', once: true, done: (s) => s.fo.pur[1].shots >= 1 && s.fo.pur[1].ok === 1 },
      { text: 'Take No.1 out: shut its feed valve, stop the purifier', page: 'separator', done: (s) => !s.v.hpur1Feed && !s.m.hpur1.on },
      { text: 'No.2 holds the service alone: separating without an alarm', page: 'separator', done: (s) => !s.m.hpur1.on && s.fo.pur[1].ok === 1 && !s.fo.pur[1].al },
      { text: 'No water seal lost', page: 'separator', keep: true, done: (s) => !s.fo.pur.some((p) => p.al) },
    ],
  },
  {
    id: 'combustion', ic: 'inport', title: 'Boiler: checking the combustion and setting the air',
    situation: 'The burner has been serviced and the air setting was left wrong.',
    prepare: (sim) => { const s = sim.s; s.fo.blrSel = 1; s.stm.cmb.x = 0; s.stm.cmb.tFuel = 125; s.stm.cmb.trim = -0.12; },
    intro: 'After work on a burner its combustion is checked at low and at full fire. The air is set by the oxygen in the flue gas: 3 to 5 % at full fire, more at low fire. Too little air shows as CO and smoke before anything else, too much only as fuel. Everything is on the page Boiler combustion.',
    steps: [
      { text: 'Take the burner to hand control: AUTO off, burner firing', page: 'boiler', once: true, done: (s) => !s.stm.brn.auto && s.stm.brn.state === 'fire' },
      { text: 'Firing rate 100 %', page: 'boiler', once: true, done: (s) => !s.stm.brn.auto && s.stm.brn.state === 'fire' && s.stm.brn.load > 0.95 },
      { text: 'Read the flue gas at full fire: oxygen below 2.5 %, CO in the hundreds, smoke - the air is short', page: 'boiler', once: true, done: (s) => s.stm.brn.load > 0.95 && s.stm.cmb.o2 < 2.5 && s.stm.cmb.co > 150 },
      { text: 'More air with the trim until the oxygen is between 3 and 5 % at full fire, CO below 100 ppm, smoke below 3', page: 'boiler', once: true, done: (s) => s.stm.brn.state === 'fire' && s.stm.brn.load > 0.95 && s.stm.cmb.o2 > 3 && s.stm.cmb.o2 < 5 && s.stm.cmb.co < 100 && s.stm.cmb.smoke < 3 },
      { text: 'Firing rate 30 %: oxygen between 4.5 and 7.5 % (more excess air at low fire is intended), no smoke', page: 'boiler', once: true, done: (s) => !s.stm.brn.auto && s.stm.brn.state === 'fire' && s.stm.brn.load < 0.35 && s.stm.cmb.trim > -0.04 && s.stm.cmb.o2 > 4.5 && s.stm.cmb.o2 < 7.5 && s.stm.cmb.smoke < 3 },
      { text: 'Burner back to AUTO with the new air setting', page: 'boiler', done: (s) => !!s.stm.brn.auto && !!s.stm.brn.sw && s.stm.cmb.trim > -0.04 && s.stm.cmb.trim < 0.1 },
      { text: 'No lock-out of the burner, steam pressure below 8.2 bar', page: 'steam', keep: true, done: (s) => s.stm.brn.state !== 'lockout' && s.stm.p < 8.2 },
    ],
  },
  {
    id: 'sgtest', ic: 'standby', title: 'Steering gear: tests before departure',
    situation: 'Stand-by for departure. Both steering gear pumps are running; tank 2 has been left a little low after work on the gear. The tests of the steering gear have not been made yet.',
    prepare: (sim) => { const g = sim.s.sg; g.t2 = 0.55; g.swT = 0; g.swP = 0; g.sw0 = 0; g.iso = 0; g.local = 0; g.src = 'auto'; },
    intro: 'Within twelve hours before departure the steering gear is tested: each power unit by itself, the control from the bridge and at the gear, the rudder angle shown against the rudder itself, the alarms. With one pump the rudder must go from 35° on one side to 30° on the other in not more than 28 seconds; the page takes the time. The ship lies still, so the gauges show little pressure: the water asks nothing of the gear yet.',
    steps: [
      { text: 'Oil: both tanks at 60 % or more (fill from the storage tank with the hand pump)', page: 'steering', done: (s) => s.sg.t1 >= 0.6 && s.sg.t2 >= 0.6 },
      { text: 'Ask the bridge for hand steering: helm MID with the helm buttons of this page', page: 'steering', once: true, done: (s) => s.sg.src !== 'auto' && !s.sg.local },
      { text: 'Pump No.1 alone: stop No.2', page: 'steering', once: true, done: (s) => !!s.m.sgp1.on && !s.m.sgp2.on },
      { text: 'Helm hard to port (P35), then hard to starboard (S35): the time to 30° is taken - not more than 28 s on pump No.1', page: 'steering', once: true, done: (s) => s.sg.swP === 1 && s.sg.swT > 0 && s.sg.swT <= 28 },
      { text: 'Pump No.2 alone: start No.2, stop No.1', page: 'steering', once: true, done: (s) => !!s.m.sgp2.on && !s.m.sgp1.on },
      { text: 'The same swing on pump No.2: hard over one side, then the other, not more than 28 s', page: 'steering', once: true, done: (s) => s.sg.swP === 2 && s.sg.swT > 0 && s.sg.swT <= 28 },
      { text: 'Helm midships; the rudder indicator follows to within a degree', page: 'steering', once: true, done: (s) => s.sg.swP === 2 && s.sg.helm === 0 && Math.abs(s.sg.rudder) < 1 },
      { text: 'Control at the gear: LOCAL, move the rudder more than 10° with the push buttons', page: 'steering', once: true, done: (s) => !!s.sg.local && Math.abs(s.sg.rudder) > 10 },
      { text: 'Back to REMOTE; the rudder returns to the order of the bridge', page: 'steering', done: (s) => s.sg.swP === 2 && !s.sg.local && Math.abs(s.sg.rudder - s.sg.cmd) < 1 },
      { text: 'For leaving port: both pumps running, the gear on common pipes', page: 'steering', done: (s) => s.sg.swP === 2 && !!s.m.sgp1.on && !!s.m.sgp2.on && !s.sg.iso },
      { text: 'No oil over the relief valves, oil below 60 °C', page: 'steering', keep: true, done: (s) => s.sg.ovlT < 3 && s.sg.tOil < 60 },
    ],
  },
  {
    id: 'hpstest', ic: 'standby', title: 'Hydraulic power supply: checks before starting the engine',
    situation: 'Stand-by for departure. The engine is prepared: lubricating oil pumps running, turning gear out. The start-up pumps of the hydraulic power supply are in AUTO; No.1 is the duty pump and holds the start-up pressure. The supply has not been checked since the engine was last stopped.',
    prepare: (sim) => { const h = sim.s.hps; h.auto = 1; h.duty = 0; h.nAuto = 0; h.fltSel = 0; },
    intro: 'The engine has no camshaft. Fuel is injected and the exhaust valves are opened by system oil at about 300 bar. Running, the engine makes this pressure itself with three pumps on its crankshaft; at rest two small electric start-up pumps give 175 bar, enough to start. Without that pressure the engine does not start; the accumulators hold it for half a minute and no longer. This procedure tries both start-up pumps and then watches the engine take over.',
    steps: [
      { text: 'Oil at the pumps: LO pressure above 1.5 bar, automatic filter in service, differential pressure below 0.5 bar', page: 'hps', done: (s) => s.lo.pIn > 1.5 && !s.hps.fltSel && s.hps.dpFlt < 0.5 },
      { text: 'Start-up pumps to MANUAL, stop the running pump: the accumulators hold the pressure for half a minute. Wait until it is below their pre-charge of 150 bar', page: 'hps', once: true, done: (s) => !s.hps.auto && !s.m.hsp1.on && !s.m.hsp2.on && s.hps.p < 150 },
      { text: 'Below 140 bar the start is blocked (lamp here, interlock "Hydraulic oil pressure low" on the control console); without the accumulators the rest of the pressure follows quickly: wait for less than 20 bar', page: 'hps', once: true, done: (s) => !s.hps.auto && !!s.mec.lowHyd && s.hps.p < 20 },
      { text: 'Start pump No.2 by hand: 170 bar or more on No.2 alone', page: 'hps', once: true, done: (s) => !s.hps.auto && !!s.m.hsp2.on && !s.m.hsp1.on && s.hps.p >= 170 },
      { text: 'No.2 selected as duty pump and the pumps back in AUTO: ready for start', page: 'hps', done: (s) => !!s.hps.auto && s.hps.duty === 1 && s.hps.p >= 150 },
      { text: 'On the order of the bridge (free play: page Navigation bridge) the engine is started DEAD SLOW AHEAD: its own pumps take the pressure above 215 bar', page: 'ecr', once: true, done: (s) => !!s.hps.auto && s.hps.duty === 1 && s.mec.state === 'run' && s.me.rpm > 25 && s.hps.p > 215 },
      { text: 'Twenty seconds later the start-up pump stops by itself: the engine supplies its own oil', page: 'hps', once: true, done: (s) => !!s.hps.auto && s.me.rpm > 30 && !s.m.hsp1.on && !s.m.hsp2.on && s.hps.p > 215 },
      { text: 'Engine stopped again: the start-up pump comes back by itself and holds the start-up pressure', page: 'hps', done: (s) => !!s.hps.auto && s.hps.nAuto >= 2 && s.mec.state === 'stop' && Math.abs(s.me.rpm) < 2 && (!!s.m.hsp1.on || !!s.m.hsp2.on) && s.hps.p >= 150 },
      { text: 'All six cylinder units in service (inlet valves open), no leakage alarm, pressure never above 315 bar', page: 'hps', keep: true, done: (s) => s.hps.hcu.every((x) => x) && s.hps.qLeak < 0.03 && s.hps.p < 315 },
    ],
  },
  {
    id: 'sttank', ic: 'inport', title: 'Stern tube: gravity tank for the ballast draught, checks of the shaft line',
    situation: 'In port. The cargo has been discharged and ballast taken; the draught aft is less than half of the loaded draught. The stern tube is still on the HIGH gravity tank. The LOW tank is half empty, the forward seal tank and the oil of the intermediate shaft bearing are low, the stern tube oil pump is stopped.',
    prepare: (sim) => { const s = sim.s, x = s.sft; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); s.v.stHigh = 1; s.v.stLow = 0; x.tkH = 0.7; x.tkL = 0.45; x.fwdTk = 0.42; x.ibLvl = 0.45; x.sT = -1; x.water = 0; x.wFree = 0; s.m.stlo.cmd = 0; s.m.stlo.on = 0; },
    intro: 'The stern tube is filled with oil; lip seals at both ends keep it in and the sea out. The oil must stand a little above the sea at the aft seal, 0.3 to 0.5 bar: less and sea water finds its way in, much more and the lips are pressed hard on the shaft, wear, and oil goes to the sea. The pressure comes from the height of a gravity tank, the sea pressure from the draught. So a ship with two very different draughts has two tanks: HIGH for the loaded, LOW for the ballast draught. This procedure changes the tank after discharging and goes round the shaft line before departure.',
    steps: [
      { text: 'Read the draught aft and the pressures at the aft seal: on the HIGH tank the oil is now far more than 0.6 bar above the sea', page: 'shaft', once: true, done: (s) => s.bal.dA < 8 && s.sft.dp > 0.6 },
      { text: 'LOW gravity tank topped up to between 60 and 90 %', page: 'shaft', done: (s) => s.sft.tkL >= 0.6 && s.sft.tkL <= 0.9 },
      { text: 'Valve of the HIGH tank shut first, then the valve of the LOW tank open (both open: the HIGH tank runs over through the LOW tank)', page: 'shaft', done: (s) => !s.v.stHigh && !!s.v.stLow && s.sft.tkL >= 0.6 },
      { text: 'Oil between 0.2 and 0.6 bar above the sea at the aft seal', page: 'shaft', done: (s) => !s.v.stHigh && !!s.v.stLow && s.sft.dp > 0.2 && s.sft.dp < 0.6 },
      { text: 'Oil sample drawn from the stern tube: clear, no water', page: 'shaft', once: true, done: (s) => !s.v.stHigh && s.sft.sT >= 0 && s.sft.sW < 0.2 },
      { text: 'Forward seal tank topped up above 60 %', page: 'shaft', done: (s) => s.sft.fwdTk > 0.6 },
      { text: 'Intermediate shaft bearing: oil above 60 %, cooling water open', page: 'shaft', done: (s) => s.sft.ibLvl > 0.6 && !!s.v.ibCw && !!s.v.ltAux },
      { text: 'Stern tube lubricating oil pump running', page: 'shaft', done: (s) => !!s.m.stlo.on },
      { text: 'The tank in use never empty: level above 30 %', page: 'shaft', keep: true, done: (s) => s.lo.stTank > 0.3 },
    ],
  },
  {
    id: 'tcwash', ic: 'sea', title: 'Turbocharger: reading the compressor map, washing the compressor in service',
    situation: 'At sea at full ahead. The compressor of the turbocharger has not been washed for some weeks; deposits of oil mist and dust have built up on the wheel and in the diffuser.',
    prepare: (sim) => { sim.s.f.tc_comp_foul = 0.55; sim.s.me.nSurge = 0; },
    intro: 'A compressor map shows what the compressor of the turbocharger can do: for every speed one line of pressure ratio over air flow. The engine picks the point on that line at which the air it swallows matches. To the left the map ends at the surge line: there the flow breaks away from the blades, the air in the receiver pushes back through the compressor, and the cycle repeats with loud bangs about once every second and a half. A clean turbocharger on a sound engine runs 15 to 20 % of the flow away from that line. Deposits on the compressor take away pressure rise and efficiency and move the surge line towards the working point; so do deposits on the nozzle ring of the turbine, a cylinder out of action and a quick rise of the load. The remedy for the compressor is simple and cheap: a measured amount of water is blown into the inlet at high load, and the drops knock the deposits off. It only works at high load and only as long as the deposits are fresh, which is why it is done every few days.',
    steps: [
      { text: 'Read the map at full ahead: the working point lies below the clean line of its speed, the pressure rise is more than 5 % short', page: 'tcmap', once: true, done: (s) => s.me.rpm > 110 && s.me.tcNc > 0.5 && (s.me.pic - 1) / (tcPic(s.me.tcNc, s.me.tcPhi) - 1) < 0.95 },
      { text: 'Speed reduced by 8 to 12 rev/min with the fine setting: the working point moves down the speed lines and away from the surge line', page: 'ecr', once: true, done: (s) => s.mec.fine <= -8 && s.mec.fine >= -12 && s.me.rpm < 108 },
      { text: 'Main engine load steady and still above 50 %: the water must hit the deposits hard', page: 'tcmap', once: true, done: (s) => s.mec.fine <= -8 && s.me.load > 50 && s.me.rpm < 108 && s.me.rpm > 100 },
      { text: 'Compressor washed in service (work order "Compressor: water washing in service")', page: 'maint', done: (s) => (s.f.tc_comp_foul || 0) < 0.3 },
      { text: 'Fine setting back to zero, engine at navigation full again', page: 'ecr', done: (s) => (s.f.tc_comp_foul || 0) < 0.3 && s.mec.fine === 0 && s.me.rpm > 112 },
      { text: 'Pressure rise within 3 % of the clean map, flow more than 12 % above the surge line', page: 'tcmap', done: (s) => (s.f.tc_comp_foul || 0) < 0.3 && s.me.rpm > 112 && (s.me.pic - 1) / (tcPic(s.me.tcNc, s.me.tcPhi) - 1) > 0.97 && s.me.tcPhi / tcDesignFlow(s.me.tcNc) > 1.12 * tcSurgeX(s.me.tcNc) },
      { text: 'No surging at any time', page: 'tcmap', keep: true, done: (s) => !s.me.surge },
    ],
  },
  {
    id: 'ccperf', ic: 'sea', title: 'Central coolers: reading their performance, back-flushing a blocked cooler',
    situation: 'At sea in warm water (28 °C). The sea water flow has fallen a little and the LT temperature control valve is further open than it used to be at this load. Nothing is in alarm.',
    prepare: (sim) => { const s = sim.s; s.env.tSea = 28; s.sw.bf = [0, 0]; sim.fault('cc1_plug', 0.5); },
    intro: 'The central coolers give all the heat of the plant to the sea. Each is judged by four temperatures, two flows and two pressure drops. Heat = flow × temperature rise on either side; heat = k·A × mean temperature difference across the plates. A cooler whose k·A is below the clean value at the same flows is fouled on the plates; a cooler which gets little sea water at the pressure drop it shares with its neighbour is blocked at the inlet. The temperature control valve hides both, by sending more water through the coolers, until it is fully open: so the readings are taken before there is an alarm.',
    steps: [
      { text: 'Read both coolers: the same sea water pressure drop, but No.1 gets much less sea water than No.2', page: 'coolers', once: true, done: (s) => s.sw.c[0].q > 5 && s.sw.c[0].q < 0.75 * s.sw.c[1].q && Math.abs(s.sw.c[0].dpS - s.sw.c[1].dpS) < 0.05 },
      { text: 'Its sea water leaves warmer than that of No.2, and its k·A is still the clean value: blocked at the inlet, not fouled on the plates', page: 'coolers', once: true, done: (s) => s.sw.c[0].tSw > s.sw.c[1].tSw + 1.5 && s.sw.c[0].k > 0.95 },
      { text: 'Back-flush No.1: the sea water is reversed through it', page: 'coolers', once: true, done: (s) => !!s.sw.bf[0] && s.sw.c[0].q > 20 },
      { text: 'Watch its sea water flow rise until it is the same as that of No.2', page: 'coolers', once: true, done: (s) => !!s.sw.bf[0] && !s.f.cc1_plug },
      { text: 'While it is back-flushed its two waters run side by side: the temperatures along the plates meet, the cooler takes less heat', page: 'coolers', once: true, done: (s) => !!s.sw.bf[0] && s.sw.tBf > 60 },
      { text: 'End the back-flushing: sea water in its normal direction, both coolers the same again', page: 'coolers', done: (s) => !s.sw.bf[0] && !s.sw.bf[1] && !s.f.cc1_plug && Math.abs(s.sw.c[0].q - s.sw.c[1].q) < 15 && Math.abs(s.sw.c[0].tSw - s.sw.c[1].tSw) < 1 },
      { text: 'Temperature control valve back where it belongs at this load and sea temperature, LT supply at its set point', page: 'coolers', done: (s) => !s.f.cc1_plug && !s.sw.bf[0] && Math.abs(s.lt.tSup - s.ctl.ltT.sp) < 0.5 && s.lt.x < 0.75 },
      { text: 'LT supply temperature never above 40 °C', page: 'coolers', keep: true, done: (s) => s.lt.tSup < 40 },
    ],
  },
  {
    id: 'gglass', ic: 'inport', title: 'Boiler gauge glass: blowing it down, finding a false level',
    situation: 'In port, boiler firing on automatic. On the round the water in the gauge glass stands a little higher than the remote level shows, and it does not move with it. Nothing is in alarm.',
    prepare: (sim) => { const s = sim.s; s.stm.gg = { s: 1, w: 1, d: 0, lvl: s.stm.lvl + 4, blow: '', seen: 0 }; sim.fault('gg_water_blocked', 1); },
    intro: 'The gauge glass is the only direct view of the water in the boiler; the remote level, the level control and the level alarms all hang on one transmitter. The glass is joined to the drum by a steam cock at the top and a water cock at the bottom and has a drain cock below. A choked passage gives a false level: with the water side choked the glass stands still and creeps up with the condensate, with the steam side choked it fills to the top. Blowing down proves each passage by itself. The glass is blown down every watch and whenever the two indications disagree.',
    steps: [
      { text: 'Compare the two indications for some minutes: the glass creeps up while the remote level stays, the difference is more than 5 %', page: 'feed', once: true, done: (s) => Math.abs(s.stm.gg.lvl - s.stm.level) > 5 },
      { text: 'Steam side: shut the water cock, open the drain cock. Steam blows from the drain: the steam cock and its passage are clear', page: 'feed', once: true, done: (s) => !!s.stm.gg.d && !!s.stm.gg.s && !s.stm.gg.w && s.stm.gg.blow === 'steam' },
      { text: 'Water side: shut the steam cock, open the water cock. Nothing blows: the water cock is choked', page: 'feed', once: true, done: (s) => !!s.stm.gg.d && !s.stm.gg.s && !!s.stm.gg.w && s.stm.gg.blow === 'nothing' },
      { text: 'Isolate the glass for the work: steam cock and water cock shut, drain open. Until it is back the remote level is the only indication', page: 'feed', once: true, done: (s) => !s.stm.gg.s && !s.stm.gg.w && !!s.stm.gg.d },
      { text: 'Work order "Boiler gauge glass: clear the cocks and their passages" (the simulation may be run faster meanwhile)', page: 'maint', done: (s) => !s.f.gg_water_blocked && !s.f.gg_steam_blocked },
      { text: 'Prove the water side again: steam cock shut, water cock open, drain open. Water blows', page: 'feed', once: true, done: (s) => !s.f.gg_water_blocked && !!s.stm.gg.d && !s.stm.gg.s && !!s.stm.gg.w && s.stm.gg.blow === 'water' },
      { text: 'Glass back in service: drain shut, both cocks open. The water comes back at once and stands within 3 % of the remote level', page: 'feed', done: (s) => !s.f.gg_water_blocked && !s.stm.gg.d && !!s.stm.gg.s && !!s.stm.gg.w && Math.abs(s.stm.gg.lvl - s.stm.level) < 3 },
      { text: 'Remote level between 30 and 80 % throughout', page: 'feed', keep: true, done: (s) => s.stm.level > 30 && s.stm.level < 80 },
    ],
  },
  {
    id: 'lofilter', ic: 'sea', title: 'LO automatic filter: cycles that follow each other, candles cleaned on the by-pass filter',
    situation: 'At sea at full ahead. The automatic filter of the main lubricating oil has started to back-flush again and again; the differential pressure hardly comes down after a cycle. Nothing is in alarm yet.',
    prepare: (sim) => { const s = sim.s; s.lo.filt = 0.0905; s.lo.af.perm = 0.08; s.lo.af.ts = [2900, 1900, 1000, 350].map((x) => s.lo.af.clk - x); s.lo.af.tSince = 350; s.lo.af.why = 'differential pressure'; sim.fault('lo_filter', 0.004); },
    intro: 'The oil passes the filter candles from the inside to the outside. A cycle connects one group of candles after the other to the sludge outlet, so that filtered oil flows backwards through them and carries the dirt away. The control starts a cycle when the differential pressure reaches its set value or, at the latest, when the timer has run out. In a healthy plant it is the timer that starts them. Cycles started by the differential pressure, one after the other, mean that flushing no longer cleans the candles: deposits that stick. The candles are then cleaned by hand while the oil passes the by-pass filter, which is coarser and small and meant for hours, not for days.',
    steps: [
      { text: 'Read the filter: cycles are started by the differential pressure, more than three in the last hour', page: 'losys', once: true, done: (s) => s.lo.af.rate > 3 && s.lo.af.why !== 'timer' },
      { text: 'Start a cycle by hand and watch the record: the differential pressure stays above 0.4 bar', page: 'losys', once: true, done: (s) => s.lo.af.why === 'by hand' && s.lo.af.ph <= 0 && s.lo.dpFilt > 0.4 },
      { text: 'By-pass filter in service, automatic filter isolated', page: 'losys', once: true, done: (s) => !!s.lo.af.byp },
      { text: 'Check on the by-pass filter: engine inlet pressure above 2 bar, differential pressure below 0.5 bar', page: 'losys', once: true, done: (s) => !!s.lo.af.byp && s.lo.pIn > 2 && s.lo.dpFilt < 0.5 },
      { text: 'Work order "LO automatic filter: clean the filter candles" (the simulation may be run faster meanwhile)', page: 'maint', done: (s) => !s.f.lo_filter && s.lo.af.perm < 0.01 },
      { text: 'Automatic filter back in service, control in AUTO', page: 'losys', done: (s) => !s.f.lo_filter && !s.lo.af.byp && !!s.lo.af.auto },
      { text: 'Differential pressure of the clean candles below 0.35 bar', page: 'losys', done: (s) => !s.f.lo_filter && !s.lo.af.byp && s.lo.q > 100 && s.lo.dpFilt < 0.35 },
      { text: 'Engine inlet pressure above 1.8 bar throughout', page: 'losys', keep: true, done: (s) => s.lo.pIn > 1.8 },
    ],
  },
  {
    id: 'jwvent', ic: 'inport', title: 'Jacket water system after work on a cylinder cover: venting and topping up',
    situation: 'In port. A cylinder cover has been changed; the jacket water system was drained for the work and has been filled again to 60 % in the expansion tank. A jacket water pump is running for preheating. Air is still in the covers.',
    prepare: (sim) => { const h = sim.s.ht; h.air = 0.35; h.m = jwMass(0.6, h.tIn, h.tOut, h.air); sim.s.v.htVent = 0; sim.s.v.htMake = 0; },
    intro: 'A system that has been opened is full of water only as far as the water could push the air out. What stays behind sits in the highest places, the cylinder covers, where the heat is: a cover that is not wetted is not cooled. The air leaves at the vent cocks, and only while a pump keeps the water moving. As it leaves, water takes its place and the level in the expansion tank falls by the same volume, so the tank is topped up while venting. The engine is not started before solid water comes from the cocks.',
    steps: [
      { text: 'A jacket water pump is running: without flow nothing comes from the vent cocks', page: 'jwsys', once: true, done: (s) => !!(s.m.jwp1.on || s.m.jwp2.on || s.m.php.on) },
      { text: 'Open the vent cocks of the cylinder covers: air and water come', page: 'jwsys', once: true, done: (s) => !!s.v.htVent && s.ht.air > 0.01 },
      { text: 'The level in the expansion tank falls as the air leaves: open the make-up valve before it reaches 35 %', page: 'jwsys', once: true, done: (s) => !!s.v.htMake },
      { text: 'Solid water at the vent cocks: the air is out', page: 'jwsys', once: true, done: (s) => !!s.v.htVent && s.ht.air < 0.01 },
      { text: 'Vent cocks shut', page: 'jwsys', done: (s) => !s.v.htVent && s.ht.air < 0.01 },
      { text: 'Make-up shut, level between 55 and 80 %', page: 'jwsys', done: (s) => !s.v.htMake && s.ht.exp > 0.55 && s.ht.exp < 0.8 },
      { text: 'Expansion tank level never below 30 %', page: 'jwsys', keep: true, done: (s) => s.ht.exp > 0.3 },
    ],
  },
  {
    id: 'fohtr', ic: 'sea', title: 'Fuel oil heater fouled: changing to the other heater without a temperature shock',
    situation: 'At sea on heavy fuel. Over the last days the steam valve of the fuel oil heater has opened further and further; it is now wide open and the viscosity stands above the set-point. Heater No.1 is in service, heater No.2 is clean.',
    prepare: (sim) => { const s = sim.s; sim.fault('fo_heater_foul', 0.9); s.fo.loop.t = 127.5; s.fo.viscMeas = 15.3; s.ctl.visc.out = 1; s.ctl.visc.i = 1; s.fo.sys.tHtr = 127.5; },
    intro: 'A fouled heater shows as a steam valve that is wide open while the viscosity is still too high, and as a larger pressure drop across the heater. The clean heater would, with the valve as it stands, heat the oil by several degrees a minute: the fuel pumps of the engine do not forgive that. So the controller is taken to MANUAL and the valve brought down first, then the heaters are changed, then the controller takes over again. The fouled heater is cleaned while the other is in service.',
    steps: [
      { text: 'Read the heater: steam valve wide open, viscosity above the set-point', page: 'fosys', once: true, done: (s) => s.ctl.visc.out > 0.9 && s.fo.viscMeas > 14 },
      { text: 'Viscosity controller to MANUAL, steam valve down to 40 % or less', page: 'fuel', once: true, done: (s) => !s.ctl.visc.auto && s.ctl.visc.out <= 0.4 },
      { text: 'Heater No.2 in service', page: 'fosys', done: (s) => s.fo.sys.htr === 2 },
      { text: 'Controller back to AUTO, viscosity between 12 and 14 cSt', page: 'fuel', done: (s) => !!s.ctl.visc.auto && s.fo.sys.htr === 2 && s.fo.viscMeas > 12 && s.fo.viscMeas < 14 },
      { text: 'Heater No.1 cleaned under a permit (condition: heater No.2 in service)', page: 'maint', done: (s) => !s.f.fo_heater_foul },
      { text: 'No temperature gradient alarm at the engine', page: 'fosys', keep: true, done: (s) => !(s.al.st['ME-FO-DT'] && s.al.st['ME-FO-DT'].a) },
      { text: 'Viscosity never above 20 cSt', page: 'fosys', keep: true, done: (s) => s.fo.viscMeas < 20 },
    ],
  },
  {
    id: 'efptest', ic: 'inport', title: 'Emergency fire pump: weekly test at a light draught',
    situation: 'In port. The cargo has been discharged and ballast taken; the draught aft is less than half of the loaded draught, and the emergency fire pump in the steering gear room now stands above the water line. The fire main is not in use.',
    prepare: (sim) => { const s = sim.s; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); Object.assign(s.fm, { h: [0, 0, 0, 0, 0, 0], noz: 16, anchor: 0, shore: 0, prime: 0, vol: 0 }); Object.assign(s.v, { fmIsoEr: 1, fmIsoMid: 1, efpSuc: 1, efpDis: 1 }); },
    intro: 'The emergency fire pump is the pump that is left when the engine room is lost: it stands outside it, has its own sea suction and is fed from the emergency switchboard. It must be able to give two jets at the required pressure at any hydrant with the engine room section shut off, at any draught the ship can have. At a light draught it stands above the water line: the suction pipe has to be primed before it delivers, and the pressure at its suction is below the atmosphere. What is left of the atmosphere there, less the vapour pressure, is the NPSH available; it falls with the lift and with the flow. Where it meets the NPSH the pump requires, the flow ends, however many hoses are opened: the pump cavitates. The test is done on the deck main alone, with the isolating valve shut, because that is how the pump will have to work. A fire pump must not run long against a closed main: its power turns into heat in the casing.',
    steps: [
      { text: 'Read the suction side: the pump stands more than a metre above the water line and will need priming', page: 'firemain', once: true, done: (s) => suctionLift(s.bal.dA) > 1 && !s.m.efp.on },
      { text: 'Isolating valve between engine room and deck shut: the pump is tested on the deck main alone', page: 'firemain', once: true, done: (s) => !(s.v.fmIsoEr > 0) },
      { text: 'Sea suction and discharge valve open, emergency fire pump started', page: 'firemain', once: true, done: (s) => !!s.m.efp.on && s.v.efpSuc > 0 && s.v.efpDis > 0 },
      { text: 'Pump primed: suction gauge below zero, deck main above 6 bar', page: 'firemain', once: true, done: (s) => s.m.efp.on && s.fm.prime >= 1 && s.fm.pSuc < -0.1 && s.fm.pDeck > 6 },
      { text: 'Two hoses with 16 mm nozzles at the bridge deck, the highest hydrant: 2.7 bar or more at the hydrant, no cavitation', page: 'firemain', once: true, done: (s) => s.m.efp.on && s.fm.h[3] === 2 && s.fm.noz === 16 && s.fm.st[3].p >= FM.pMin && !s.fm.cav && s.fm.st[3].q > 20 },
      { text: 'Two more at the forecastle: the pump reaches its limit, NPSH available equals NPSH required', page: 'firemain', once: true, done: (s) => s.m.efp.on && s.fm.h[3] === 2 && s.fm.h[5] === 2 && !!s.fm.cav },
      { text: 'Forecastle hoses shut again: the pump is back on its curve', page: 'firemain', once: true, done: (s) => s.m.efp.on && s.fm.h[5] === 0 && s.fm.h[3] === 2 && !s.fm.cav && s.fm.vol > 1 },
      { text: 'All hoses shut and the pump stopped', page: 'firemain', done: (s) => !s.m.efp.on && s.fm.h.every((n) => !n) && s.fm.vol > 1 },
      { text: 'Isolating valve open again, suction and discharge valve left open: the line-up as found', page: 'firemain', done: (s) => !s.m.efp.on && s.fm.vol > 1 && s.v.fmIsoEr > 0 && s.v.efpSuc > 0 && s.v.efpDis > 0 },
      { text: 'Pump casing never above 50 °C: no long run against a closed main', page: 'firemain', keep: true, done: (s) => s.fm.tEfp < 50 },
    ],
  },
  {
    id: 'airtest', ic: 'sea', title: 'Starting air compressors: test run of the stand-by machine, draining the receivers',
    situation: 'At sea. No.1 compressor is the lead and keeps the receivers between 25 and 30 bar; No.2 has not run for a week. The receivers have not been drained for some days.',
    prepare: (sim) => { const a = sim.s.air; a.lead = 1; a.auto1 = 1; a.auto2 = 1; a.m1 *= 27.5 / (a.p1 + 1.013); a.m2 *= 27.5 / (a.p2 + 1.013); a.w1 = 3; a.w2 = 2.5; },
    intro: 'A starting air compressor brings the air to 30 bar in two steps and cools it after each. The gauge between the stages is the one to read first: nothing sets that pressure but the two stages themselves, so it moves as soon as one of them, a cooler or a drain is not in order. The machine starts unloaded with its drains open and is loaded after a few seconds. Air that is compressed and cooled can hold only a fraction of its water: the rest is drained at the separators, and what condenses later in the receivers has to be let out by hand.',
    steps: [
      { text: 'Cooling water through the coolers: LT water to the auxiliaries open, a pump running', page: 'compressor', done: (s) => !!s.v.ltAux && s.lt.flow > 40 },
      { text: 'Take No.2 compressor out of AUTO', page: 'compressor', once: true, done: (s) => !s.air.auto2 },
      { text: 'Start No.2 by hand: it runs unloaded with its drains open, lubricating oil pressure above 2 bar', page: 'compressor', once: true, done: (s) => !!s.m.mac2.on && s.air.c[1].pLo > 2 },
      { text: 'After eight seconds the lamp "Loaded": the drains shut and the pressures rise', page: 'compressor', once: true, done: (s) => !!s.m.mac2.on && !!s.air.c[1].ld },
      { text: 'Pressure between the stages 4 to 6 bar: both stages do their share', page: 'compressor', once: true, done: (s) => !!s.air.c[1].ld && s.air.c[1].pI > 4 && s.air.c[1].pI < 6 },
      { text: 'After two minutes: air after the second stage steady below 185 °C, below 60 °C after each cooler', page: 'compressor', once: true, done: (s) => { const c = s.air.c[1]; return !!c.ld && c.tOn > 120 && c.tHp > 120 && c.tHp < 185 && c.tIc < 60 && c.tAc < 60; } },
      { text: 'Look at the indicator diagrams of No.2: two loops, the second left of the dashed line', page: 'compressor', once: true, done: (s) => !!s.air.c[1].ld && s.air.c[1].tOn > 150 },
      { text: 'Stop No.2 by hand: the drains open and empty the separators', page: 'compressor', once: true, done: (s) => !s.m.mac2.on && s.air.c[1].tHp > 80 && s.air.c[1].pI < 0.3 },
      { text: 'No.2 back in AUTO and made the lead compressor for this week', page: 'compressor', done: (s) => !!s.air.auto2 && !!s.air.auto1 && s.air.lead === 2 },
      { text: 'Drain receiver 1 until only air comes, then shut the drain', page: 'compressor', done: (s) => s.air.w1 < 0.05 && !s.v.airRec1Drn },
      { text: 'Drain receiver 2 in the same way', page: 'compressor', done: (s) => s.air.w2 < 0.05 && !s.v.airRec2Drn },
      { text: 'Starting air above 25 bar', page: 'compressor', keep: true, done: (s) => s.air.pMain > 25 },
    ],
  },
];
const cushionOk = (s) => levelAtCutOut(s.dw.pV) >= 0.62 && levelAtCutOut(s.dw.pV) <= 0.78;
export const GUIDE_BY_ID = Object.fromEntries(GUIDES.map((g) => [g.id, g]));

/**
 * Progress of a guide on a plant state. `latched` is an array of 0/1 kept by the caller (one entry
 * per step): a step met once stays ticked. Returns the status of every step and the index of the
 * step to do next (-1 when the procedure is complete).
 *   'done'  met (and still met)           'lost'  met before, not met now
 *   'next'  the first step not yet met    'todo'  later steps
 *   'keep'  condition to hold, met now    'viol'  condition to hold, not met now
 */
export function guideProgress(guide, s, latched) {
  const st = [];
  let next = -1, n = 0;
  guide.steps.forEach((step, i) => {
    let ok = false;
    try { ok = !!step.done(s); } catch (e) { ok = false; }
    if (step.keep) { st.push(ok ? 'keep' : 'viol'); return; }
    if (ok) latched[i] = 1;
    if (latched[i]) { st.push(ok || step.once ? 'done' : 'lost'); n++; } else if (next < 0) { next = i; st.push('next'); } else st.push('todo');
  });
  const total = guide.steps.filter((x) => !x.keep).length;
  return { st, next, n, total, complete: n === total };
}
