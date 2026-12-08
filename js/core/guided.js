// Guided procedures: the standard operating sequences of the plant as check-lists whose steps are
// verified against the live plant state. A learning aid for the first sessions: the step that comes
// next is shown with the page it is carried out on; nothing is done for the trainee.
//
// A step is `done` when its condition has been met once (it stays ticked); a ticked step whose
// condition is no longer met is shown as `lost` (for example a stand-by selection that was taken
// off again). Steps marked `keep` are conditions to hold through the whole procedure.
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
      { text: 'Fresh water hydrophore pump running', page: 'jacket', done: (s) => s.m.fwhp.on },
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
      { text: 'Start one boiler feed water pump, select the other as stand-by; check the water level', page: 'steam', done: (s) => stby(s, 'bfw1', 'bfw2') },
      { text: 'Burner in AUTO and switched ON: purge, ignition, firing', page: 'steam', done: (s) => !!s.stm.brn.auto && !!s.stm.brn.sw },
      { text: 'Shut the drum vent when the pressure has passed 1 bar', page: 'steam', done: (s) => s.stm.p > 1 && !s.v.stmVent },
      { text: 'Open the main stop valve when the pressure has passed 4 bar', page: 'steam', done: (s) => s.stm.p > 4 && s.v.stmMain > 0.5 },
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
    intro: 'The bridge rings its orders on the telegraph (free play: page Navigation bridge). Answer each order at once. After the last manoeuvre the bridge rings NAV. FULL: the load programme takes the engine up slowly, and the plant is changed to its sea condition.',
    steps: [
      { text: 'Answer the telegraph: engine started and running on the first order', page: 'ecr', done: (s) => running(s) && Math.abs(s.me.rpm) > 20 },
      { text: 'Every order answered within 30 seconds', page: 'ecr', keep: true, done: (s) => !(al(s, 'ME-TELEG') && s.al.st['ME-TELEG'].c > 30) },
      { text: 'NAV. FULL ordered and answered: the load programme is running the engine up', page: 'ecr', done: (s) => s.mec.bridgeOrder === 9 && s.me.rpm > 88 },
      { text: 'Sea speed reached: above 105 r/min', page: 'ecr', done: (s) => s.me.rpm > 105 },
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
];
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
    if (latched[i]) { st.push(ok ? 'done' : 'lost'); n++; } else if (next < 0) { next = i; st.push('next'); } else st.push('todo');
  });
  const total = guide.steps.filter((x) => !x.keep).length;
  return { st, next, n, total, complete: n === total };
}
