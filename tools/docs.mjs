// Generates the parts of the certification documentation that follow directly from the simulator
// definitions, so that they cannot drift away from the software:
//   docs/dnv-st-0033/user-interface.md           description of the user interface
//   docs/dnv-st-0033/equipment-list.md           instrument and equipment list
//   docs/dnv-st-0033/performance-description.md  capabilities, limitations, STCW cross-reference
//   node tools/docs.mjs
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { SCENARIOS } from '../js/core/scenarios.js';
import { FAULTS } from '../js/core/faults.js';
import { ALARMS } from '../js/core/alarms.js';
import { VESSEL, MOTORS, FEEDERS, TELEGRAPH } from '../js/core/plant.js';
import { RELEASE } from '../js/core/version.js';
import { CONDITIONS } from '../js/core/custom.js';
import { IGG } from '../js/models/inertgas.js';
import { INS } from '../js/models/insul.js';
import { PROT_DEF } from '../js/models/electrical.js';
const CONDS = CONDITIONS.length;

const dir = new URL('../docs/dnv-st-0033/', import.meta.url);
mkdirSync(dir, { recursive: true });
const head = (title) => `# ${title}\n\n*Engine Room Simulator ${RELEASE.version} (${RELEASE.date}) · ${RELEASE.model}*\n*Generated from the simulator definitions by \`node tools/docs.mjs\` – do not edit by hand.*\n`;
const IC = {};
for (const k of ['cold', 'power', 'inport', 'standby', 'sea', 'dock']) IC[k] = JSON.parse(readFileSync(new URL(`../ics/${k}.json`, import.meta.url), 'utf8')).name;

// ------------------------------------------------------------------ pages (read from the registry source: it imports DOM code)
const src = readFileSync(new URL('../js/ui/pages.js', import.meta.url), 'utf8');
const PAGES = [...src.matchAll(/P\('(\w+)', '([^']+)', '([^']+)'/g)].map((m) => ({ id: m[1], group: m[2], name: m[3] }));
const ABOUT = {
  session: 'Release identification, initial conditions, exercise list with briefing, start of an exercise, snapshots (save / load to file), time factor and freeze.',
  assess: 'Objectives of the running exercise with their state and time of achievement, score, penalties, fault report form for diagnosed malfunctions, printable debriefing report, replay.',
  instructor: 'Instructor only. Malfunction library with severity, immediate or timed activation, list of active and armed malfunctions; environment (sea and air temperature, weather, ice, deck and hotel load); bridge orders; deck operation, cargo condition and cargo discharge rate; replay.',
  class: 'Stations of the classroom with exercise, score, alarms and plant state; sending of initial conditions, exercises, malfunctions, orders, freeze and time factor to selected stations; view of a trainee plant and live access to it for the instructor; watch team: one plant opened with a team code and operated from several stations with roles (control room, engine room, switchboard, bridge, observer), list and removal of members; two-way text communication; exercise results of all stations with CSV download.',
  bridge: 'Instructor, or the bridge station of a watch team. Bridge end of the propulsion plant: engine telegraph with the reply of the engineers, sub-telegraph (stand by, full away, finished with engines), bridge panel of the remote control (control position, request for bridge control, emergency stop, slow-down cancel, cancel limiters, status lamps, wrong-way and remote control failure warnings), shaft speed, speed log and distance, steering stand (hand steering and autopilot, rudder angle, heading, rate of turn, steering gear pumps), calls to the engine room, the group alarm panel of the engine room and the bridge panel of the bow thruster (start, stop, pitch order to each side, indicated pitch, motor load, limit, status lamps).',
  editor: 'Instructor only. Builds exercises without programming: initial condition, time allowed, briefing and guidance; programme of timed events (malfunction on / off with severity, telegraph order, bridge message, change of environment); objectives chosen from a library of plant conditions with points and scoring rule (reached, reached within a time, kept throughout); malfunctions to be diagnosed. Exercises are kept on the PC, saved to and opened from files, started locally or on trainee stations.',
  overview: 'Mimic of the whole plant with the key parameters of every system, ship speed, weather and ice, navigation to the system pages.',
  ecr: 'Main engine remote control console: telegraph, control position (bridge / control room / local), start, stop, speed setting, limiters, load programme, slow-down and shut-down panel with reset and cancel, emergency stop; start interlocks; local (emergency) control stand with reversing lever, start air, fuel lever, emergency telegraph repeater and fuel cut-out per cylinder.',
  cylinders: 'Per-cylinder exhaust, cooling and piston-cooling temperatures, maximum and compression pressure, indicator diagram (p–V and p–α) with mean indicated pressure and power.',
  perf: 'Engine load diagram (propeller curves at trial and through MCR, limits for continuous operation, barred speed range) with the live operating point and its track; performance monitoring table: eleven readings compared with the shop-trial reference at equal power, deviation with tolerance colouring and guidance for diagnosis.',
  turbo: 'Turbocharger speed, compressor map with operating point, scavenge air cooler, auxiliary blowers, exhaust receiver, economiser.',
  shaft: 'Shaft line seen from starboard: propeller, aft seal, stern tube with aft and forward bearing, HIGH and LOW gravity tank with their valves and top-up, circulating pump, forward seal with its tank, intermediate shaft bearing with oil level and cooling water valve, earthing device with the potential between shaft and hull, torsion meter (torque, power, speed, thrust), thrust bearing with pad temperature and pad pressure; the sea drawn at the draught aft. Stern tube oil and aft seal: gauge of the oil pressure above the sea, flow through the seal in either direction, oil lost and topped up, sample and drain, and a chart of the pressures of sea and gravity tanks over the draught. Bearings: pressure, friction coefficient, friction power and temperature of the four bearings, friction of the shaft line, and the friction coefficient over the bearing number with the working points of the journal bearings.',
  coolers: 'Sea chests drawn at their heights against the present draught with the water above the high chest and what the weather needs, suction valves, strainer differential pressure, the two sea water pumps and a lamp for air being drawn; chart of the pump curve for one and two pumps with the present resistance of the system and the working point. Each central cooler with its valves on both sides, LT water in and out, sea water in and out, both flows and pressure drops, heat, logarithmic mean temperature difference, k·A measured and clean at the same flows with the share of the clean value as a bar, and a button for back-flushing. Chart of the temperatures of both waters along the plates of both coolers. Temperature control valve: LT supply temperature and set point, controller output and valve position, temperature after the coolers, heat to the sea, handwheel with buttons for more and less.',
  feed: 'Gauge glass beside the boiler drum with its steam cock, water cock and drain cock as buttons, the marks for normal level, the alarms and the burner trip, what blows from the drain, and the remote level as a bar next to it; lamp of the low-low level switch; instructions for blowing the glass down. Level control: remote level, set point, controller output and feed valve position, steam and feed flow, selection of two element or single element control, and two charts of the last ten minutes (remote level and gauge glass; steam and feed flow). Feed pumps: chart of the pump curve with the drum pressure, the curve of the feed valve as it stands and the working point. Hotwell with level and temperature, the two feed pumps, feed regulating valve and feed check valve, feed pressure, oxygen in the feed water, condensate return and make-up, suction head available and required, lamps for cavitation and vapour at the vent.',
  firemain: 'Fire main drawn on the profile of the ship, heights to scale with the sea at the present draught: fire and general service pump in the engine room with relief valve and riser, isolating valve between engine room and deck, deck main with section valve, six hydrant stations (two in the engine room, main deck aft, bridge deck, midships, forecastle) each with a button for no, one or two hoses and with pressure at the hydrant, at the nozzle and flow; nozzle size 12, 16 or 19 mm, anchor wash, international shore connection, deck main pressure, totals and the lowest hydrant in use. Emergency fire pump in the steering gear room with sea suction and discharge valve. Chart of both pump curves with the working points and a table of flow, head, power and casing temperature. Suction of the emergency pump: suction lift, priming, suction and discharge gauge, NPSH available and required against the flow with the largest flow the suction gives, lamps for a hot casing and for no suction or cavitation.',
  tcmap: 'Compressor map of the turbocharger in corrected flow and pressure ratio: lines of constant speed marked in rev/min, surge line with the region beyond it shaded, line of best efficiency, the clean line at the measured speed, the working point with its track (red while surging). Readings and the clean map: turbocharger speed, air before the compressor and filter pressure drop, corrected speed and flow, pressure ratio measured and by the clean map, pressure rise against the map, efficiency from the temperatures, air temperature after the compressor, flow above the surge line, surge cycles counted; lamps for surging, auxiliary blowers and turbine bypass. Strip chart of the scavenge air pressure over the last 60 seconds. Notes on what moves the working point.',
  hps: 'Hydraulic power supply of the main engine: oil from the lubricating oil system through the automatic or the redundant filter, three engine-driven pumps with their swash plate strokes, two electric start-up pumps (AUTO / MANUAL, duty selection), safety and accumulator block with pressure and set point, the six hydraulic cylinder units with their inlet valves, leakage lamps and exhaust temperatures; pressure over one revolution, and the oil taken by the engine against what the pumps in service can deliver, with the load that can be carried.',
  msb: 'Main switchboard 450 V: three diesel generator panels (engine start/stop, breaker, governor and voltage trim, kW, kVAr, A, Hz, V), synchronising panel with synchroscope and three synchronising lamps, bus tie, consumer groups with preferential trips, power management (auto / priority / load-sharing mode / minimum sets), shaft and turbo generator lamps, shore connection.',
  esb: 'Emergency switchboard, emergency generator (auto / manual / test), 220 V and 24 V DC distribution, battery charger, all motor starters with local start/stop and stand-by selection.',
  emgen: 'Emergency generator: engine panel with status, speed, frequency, voltage, load, oil pressure, cooling water, running hours, start, stop, AUTO STAND-BY and reset, and a lamp when it runs with its alarms only; starting battery with voltage, current, lowest voltage of the last start and charger lamps; hydraulic starter with accumulator pressure, hand pump and start; fuel tank with the hours it lasts, quick-closing valve, fuel in the line, air in the injection system and priming; room and outside temperature, louvres and their opening by hand; record of battery voltage and speed over three minutes; emergency switchboard with source, bus tie, generator breaker, load, time to load at the last black-out and the test switch that simulates one; the last eight starts with means, attempts and lowest voltage.',
  sgtg: 'Shaft generator section (converter, breaker, load mode and set-point, capacity against shaft speed) and turbo generator section (vacuum pump, LO pump, steam stop valve, drains, roll-up, breaker, pressure or load control).',
  eltest: 'Insulation monitors of the 450 V, 220 V and 24 V DC systems with earth lamps, feeder and lighting panel breakers for tracing an earth fault; portable insulation tester with isolation and lock-off of the circuit under test (motors, feeders, generator stator and rotor, AVR disconnection); generator protection relays with their settings (overcurrent, short-circuit, reverse power, under-voltage, under-frequency, preferential trip) and secondary injection test with the breaker in the TEST position; 24 V DC supply with charger and battery, supply test; four-quadrant power factor meter.',
  mstart: 'Motor starting and heavy consumers: the large motors with rated power, starter (direct on line, star-delta or autotransformer), state (running up, in star, waiting for power, not at speed, tripped), speed and current in multiples of the rated current; record of the last start with busbar voltage, frequency, motor current and speed over the run-up, lowest voltage, highest current and run-up time; heavy consumer start request of the power management with generators on line, spare power and the waiting consumer; busbar voltage, frequency and starting reactive power.',
  thruster: 'Bow thruster: tunnel with the propeller and the side of the indicated thrust, thruster motor and hydraulic pump of the pitch system (click to start or stop), pitch indicator with the order and the limit of the power management, order buttons; motor state (waiting for power, on the autotransformer, running, tripped), current, power, speed and winding temperature with alarm and trip; start interlocks and READY; ship speed, heading, rate of turn and calculated thrust; generators on line, capacity, load, the power left for the thruster and the pitch it allows, the reserve kept, lamps for limitation in service, limit active and start request.',
  dglocal: 'Local panels of the three generator engines: control position LOCAL / REMOTE, START, STOP, EMERGENCY STOP and RESET at the engine, starting air stop valve, pre-lubricating pump, status line that names what blocks a start, engine readings and the exhaust temperature of each cylinder against the mean with the deviation alarm limit.',
  dgaux: 'Generator engine auxiliaries: for each set its wet sump with level, consumption and top-up from the storage tank, the engine-driven pump, the LO cooler with its thermostatic valve, the duplex filter with the dirt of each element and the change-over, the pre-lubricating pump; the jacket water with pump, thermostat, HT/LT cooler, expansion tank with make-up and the electric preheater in AUTO; charge air pressure and temperature with the air filter and the cooler fouling; the fuel leak-off tank with its drain; the crankcase oil mist; the three sets side by side with their stand-by readiness.',
  dgeng: 'Generator engines, fuel and turbocharger: for each set the fuel at the engine (the generator diesel oil pump in AUTO on MDO or the circulation loop on HFO, the duplex filter with the dirt of each element and the change-over, the pressure after the filter against the published bands, the viscosity, the leak-off and the leakage unit), the nozzle cooling oil with its thermostat, tip temperature, carbon trumpets and cold corrosion, the turbocharger oil pressure, bearing, speed, exhaust before and after it, turbine fouling and the dry cleaning job, the eight main bearing temperatures against the alarm; the three sets side by side and the clean leak fuel tank with its transfer.',
  mop: 'ME-C operating panel: the running mode (fuel economy, emission) and the firing pressure limit, the auto-tuning on or off with its record, the cylinder pressure measurement with the result per cylinder (firing and compression pressure, exhaust, deviation from the mean and a timing proposal), the adjustments per cylinder (injection timing, fuel index, exhaust valve closing) with the live readings of the online sensors, the firing pressures of the six cylinders against the mean, the limit and the deviation band.',
  ecs: 'Engine control system of the ME-C engine: the two operating panels and the control network, the two 24 V DC power supplies with their batteries (AC input switches for the test), the engine control units with the one in control and the change-over by hand, the cylinder control units with the cylinders cut out by the system, the auxiliary and interface units, the local panel and the bridge control, the alarms and events of the system.',
  hullprot: 'Hull protection: the two zones of the impressed current cathodic protection with rectifier current and voltage, the two reference electrodes and the controlling one, the anodes, automatic or manual, the demand of the zone; the propeller through the shaft earthing device; the readings log; the marine growth prevention with the anode currents, the dose and the anode life per sea chest.',
  gasdet: 'Fixed hydrocarbon gas detection: the analysing unit with its sampling cycle, LOADED and BALLAST modes, the flushing of the lines and the alarm set point, the last reading of every sampling point with its state, the portable instrument and the ventilation by the deck, the published requirements and the alarms of the system.',
  dock: 'Dry dock: the water level of the dock with the dock master\'s flooding and pumping, the gate, the sea chest blanks and whether each chest is under water, the dock\'s temporary cooling water on the sea water main, shore power, the docking list, the undocking conditions and the events of the docking.',
  gasfuel: 'Gas fuel: the LNG tank with its pressure and boil-off, the high-pressure pump and the glycol-heated vaporiser, the double-walled pipes with the extractor, the flow switch and the hydrocarbon reading, the sealing oil and the nitrogen bank, the fuel mode and the gas sequence with its state, the gas share, consumptions and hours, the cylinders\u2019 gas cut-out, the emissions on gas and the events of the plant.',
  lngbunker: 'LNG bunkering: the road tanker with its level, pressure and pump rate, the hose and the line (inert, liquid, leak-tested, its temperature), the gas at the station, the phase of the operation and its buttons, the ship\u2019s tank with the loading limit for the loading temperature and the bunker valves, the agreement, the tests of the radio, the link, the detector and the shutdown, the signatures, the delivery note, the four parts of the bunker safety checklist with the verified and attested items, and the events.',
  torsion: 'Torsional vibrations: the vibratory stress curve against speed with the continuous and transient limits of UR M68 and the barred range, the live point, the torsiograph, the mean torque and the natural frequency, the limit lamps, the time in the range and the passages with their times, the damper temperature and condition, the axial vibration, the fatigue budget, and the published facts on the layout and the passage.',
  crank: 'Crankshaft alignment: the deflection curve of the last record (vertical bars coloured by class, the baseline ticks, the horizontal dots) against the limit lines, the seven main bearing clearances, the table of gauge readings per unit with the condition line, the buttons for the jobs (deflections, clearances, renew bearing 1-7, chocks, shaft line), the record history, the main bearing temperatures with the deviation and the notes.',
  crankcase: 'Crankcase: the oil mist per compartment as bars against the detector alarm and the ignition lines, the detector and slow-down and shut-down lamps, the twelve relief valve lamps with the fitted and rule free areas and the opening pressure, the pressure-time curve of the last explosion with its peak, under-pressure and the unvented reference, the events, the after-explosion lamps (hot, air entering, doors, fire, fire party), the minutes since the explosion and the drill buttons (doors, fire party, extinguish, the inspection and valve overhaul jobs), the notes.',
  ese: 'Enclosed space entry: the seven spaces with fan and hatch lamps, the persons inside and the ventilation time, the selected space\u2019s description and model values, the drill and calibration jobs; the two meters with bump test buttons and fitness lamps, the test buttons at three levels per meter, the readings table with the verdicts and limits, the personal detector line; the permit\u2019s thirteen items with lamps and ATTEST buttons, the attendant, OOW, communication, rescue gear and lighting buttons, SIGN and CANCEL with the validity; the entry, exit, alarm and rescue buttons with the person-down lamp; the notes.',
  flooding: 'Engine room flooding: the section of the engine room with the water rising against the floor plates, the crankcase doors, the pump motors, the generator flat and the switchboard, the sea level line, the level, volume, ingress, pumping, draught and trim values, the lamps for motors, engine and generators under water; damage control with the source lamps and the isolation, shoring, emergency seal and watertight door buttons, the three pump suctions with their valves, lamps and capacities, the repair jobs; the flood mass, sinkage, intact GM, free-surface loss, GM now and heel, the rule\u2019s bilge main and pump capacity, the events, the drill and the notes.',
  steamline: 'Deck steam line: the line drawn from the valve to the manifold with its wall colour by temperature, the condensate band and the valve opening, the drip legs with the drain and trap lamps, the wall temperature, line and header pressure, steam flow, velocity and condensate values, the warmed-through, opened-wide, hammer and flange lamps, the warm-through narrative; the valve buttons (shut, crack, half, full), the drain buttons, the state text and the rules of thumb, the four jobs, the events; the cargo heating behind the line with the steam to the coils and the saturation temperatures; the notes.',
  shortcircuit: 'Short circuit: the bolted bus fault current with its peak, the current after 0.4 s and sustained, the motors\u2019 share, the sources; the table of fault sites (bus, starter terminals, terminal boxes, galley board, a generator) with current, bus voltage, what each generator breaker sees and the asymmetrical value; the three generator breakers with their long-time, short-time and instantaneous settings and buttons, the rule, the verdict per case and the all-selective lamp; the time-current curves of the generator breaker and the motor breaker with the fault current lines; the last fault record, the breakers tripped, the damage, the withstand, the six repair jobs, the notes.',
  burner: 'Burner management: the sequence boxes (stand-by, pre-purge, trial, firing, post-purge) lit by state, the running narrative with the purge\u2019s air changes and time, the trial\u2019s spark and fuel, the lock-out reason; nine interlock lamps; the counts; RESET, PURGE BY HAND, BURNER ON/OFF and AUTO buttons; the events; the furnace values (oil lying, vapour, percent of the explosive limit, refractory, air through, puffs), the vapour bar with the alarm and the limit, the lamps (auto-ignition, blown, puff), the record, the physics notes, the seven jobs; the notes on the regulation.',
  seakeeping: 'Heavy weather: the sea and ship values (height, period, length, direction, speed, heading), the angle and period of encounter, the roll period, their ratio and GM, the formulas, the four dangerous-condition lamps with their thresholds; the motions (roll amplitude and now, pitch, heave, stern motion, immersion), the rolling block, the emergence, races and engine speed, the racing and parametric lamps, the notes; below: the ME sump, the oil away from the suction, the effective sump, the LO pressure, the filling valve and its button, the generator sumps, the boiler level reading and swing, the high chest cover, the notes, the worst roll and the advice, the ADVISE THE BRIDGE button; the instructor\u2019s sea buttons (height, period, direction, head, beam, following) and the note; the source notes; the diagram of the encounter period against speed with the roll period lines and the ship\u2019s dot.',
  bess: 'Battery energy storage: the pack values (state of charge, power, DC voltage and current, available, cycles), the charge bar with the window, the lamps (on the board, carrying alone, tripped, ESD), the converter buttons and the four mode buttons with the mode narrative and the blackout note; the six modules coloured by temperature with the runaway marks, the warmest, the room, hydrogen, carbon monoxide, joule heat and runaways, the lamps (cooling, ventilation, suppression, runaway, exploded), the ventilation and suppression buttons, the five jobs, the last event and the physics line; the notes on the guidance and the physics, the now line.',
  vibration: 'Condition monitoring: the table of twelve machines (name, rpm, running lamp, last reading, zone, trend bars, DE and NDE buttons), the zones line with the round status; the spectrum bars at the orders with the axis, the reading line, the diagnosis line, the bearing hours line; the job buttons (overhaul, align, balance, tighten, round) and the last event; the notes and the now line.',
  fuelq: 'Fuel quality: the tanks table (volume, temperature, new stem share, pour point, sediment, Al+Si, wax, the spot previews), the stems line, the loop line, the settling-tank line; the spot test panel (sample buttons, mix buttons, START TEST, the five reference spots, the result line), the delivery panel (tank, volume, START, STOP, the progress line); the change-over panel (values, valve buttons, trace heating, cooler, DGs on MDO, the notes, the pumps line, the event line); the notes and the now line.',
  egcwash: 'Scrubber wash water: the criteria panel (ratio, limit, mode, wash water, t/MWh, discharging, non-compliance minutes; pH overboard, ETM limit, inlet pH, acid load, alkalinity, manoeuvring; PAH 15-min, limit, allowance; turbidity 15-min, inlet, allowance; nitrate, limit, the sample line, DRAW SAMPLE, the criteria note), the recorder table (ten rows), the recorder lamp, the records line, RECORDER ON/OFF, LOG: DATA SECURED, the event line; the bleed-off panel (holding tank, treatment, effluent PAH and turbidity, residue, landed; TREATMENT ON/OFF, ZERO DISCHARGE, LAND RESIDUE, OPEN/CLOSED LOOP, the port lamp, BAN ON/OFF, two notes); the EGC log (four rows) and the source notes.',
  odme: 'Slop tank decanting: the tank drawing (water, oil layer, suction), the tank values (water, oil layer, interface, water above the suction, settled time, true ppm), the pump buttons (100/200/300, STOP), three notes; the monitor panel (rate, limit, total, total limit; oil content, flow, speed, distance; six lamps; the mode line; SYSTEM START/STOP, ALARM RESET, RECORD NOW; OVERBOARD OPEN/CLOSE, OVERRIDE; CRUDE/PRODUCT; the conditions lamps and line; the distance buttons, SPECIAL AREA, OIL RECORD BOOK ENTRY; the formula note); the recorder table (twelve rows) and the Oil Record Book rows with the source notes.',
  strength: 'Loading computer: the curves plot (axes, limits, two curves, labels), the values row (shear, bending, hog/sag, GM, FS correction, draughts), the worst line; the what-if panel (six tank buttons, EMPTY/HALF/FULL, CHECK THE STEP, the result line), the tanks table (level, new water, volumes through, D-1), the D-1 note; the exchange panel (three method buttons, three lamps, four values, the land and depth buttons, RECORD BOOK ENTRY, RESET VOLUMES, the conditions line, five record rows, the event line); the source notes and the now line.',
  cow: 'Crude oil washing: the tanks table (six tank buttons, level, residue, top, bottom, pool, dips, state), the selected tank line and its buttons (ROTATION CHECK, TOP WASH, BOTTOM WASH, 1/2 MACH., START/STOP WASH, HAND DIPS, WATER RINSE, MANUAL RECORD), the cycles note and the event line; the supply panel (supply, set point, to machines, stripping, hydraulic main; pump ON/OFF and the set point buttons, stripping ON/OFF, the seven source buttons, three lamps, BLANKS FITTED; oxygen at the deck and centre, the pressure, the IGG, the interlock stops, out of condition; the condition lamp, O2 CHECK, the analyser lamp; three notes); the record rows and the source notes with the now line.',
  tankatm: 'Cargo tank atmosphere: the tanks table (six tank buttons; level, oxygen top/bottom, hydrocarbon top/bottom, IG valve, outlet, flow, fans, state), the event line and the main line; the selected tank panel (IG VALVE OPEN/SHUT, OUTLET CLOSED/PURGE PIPE/RISER, PURGE OPENING 25-100 %, FANS 0/1/2, ULLAGE PORT OPEN/SHUT, O2 METER/TANKSCOPE/EXPLOSIMETER, READ AT TOP/MIDDLE/BOTTOM, CLEAR LOG, the instrument line, eight log rows, the purged/gas-free line); the flammability diagram (axes, the envelope, the 8 % and 2 % lines, three dots, the dilution line, the label); the recorder box with the source notes and the now line.',
  firedet: 'Fire detection and alarm system: the panel box (seven lamps, three status lines, ACK/SILENCE/RESET, TEST MODE/LAMP TEST/MAINS, the overdue tests line, the counters line, the last event); the sections box (six sections with name, FIRE PATROL button, detector buttons with state dots); the selected detector box (the state line, six values, TEST DETECTOR, DISCONNECT 1/2/4 h, RESTORE, PRESS/RESET, three notes, the not-monitored line, three source notes); the event log box with 19 rows.',
  cylcond: 'Cylinder condition: the units table (six rows of twelve columns), the limits line, the due line, CALLIPER ZERO, SCAVENGE PORT INSPECTION, DRAIN OIL SAMPLES, PLAN OVERHAUL 1-6, the hours scale buttons; the inspection records box (six rows, the samples line, three notes, the running-in line); the trend chart (axes, the limit line, six paths, the legend); the log box with 16 rows.',
  epl: 'Engine power limitation: the status box (six values, four lamps, five status lines, the event line, two notes); the override box (BY buttons MASTER/OICNW/ENGINEER, five REASON buttons, ENTER PIN with its line, RELEASE THE LIMIT, RESET THE LIMIT, RECORD PAGE SIGNED, NOTIFY ADMIN. AND PORT, RO CONFIRMATION, REPORT DEFECT, two notes); the load diagram (axes, the propeller curve, MCR, the limited power line, the reserve band, two dots, the legend); the record box (eight record rows, eight event rows, the manual line).',
  hvsc: 'High-voltage shore connection: the connection box (eight lamps, eight buttons, the energising line, two values, the event line, three notes); the transfer box (seven values, the mode line, four buttons, three notes, six event rows); the log box (six log rows, five source notes, the now line).',
  hvac: 'Air conditioning of the accommodation: air handling unit (fresh air damper, filter, cooling coil, steam heating coil, humidifier, supply fan), accommodation temperature and humidity with set point, R134a refrigerating plant (compressor with four capacity steps in AUTO or MANUAL, condenser on the LT cooling water, pressure switches, sight glass), cooling capacity, power and COP, and the states of the air on a psychrometric chart with a table of temperature, humidity, water content and enthalpy.',
  domestic: 'Domestic fresh water: fresh water tank with the pH of its water, two hydrophore pumps with duty selection (MANUAL, No.1, No.2), hydrophore vessel with level and pressure gauge, air charging and vent valve, pressure switch lamps, pump starts in the last hour; ultraviolet steriliser with intensity and lamp hours; consumption now and since midnight; calorifier with thermostatic steam valve, steam shut-off valve, electric heater and circulating pump; chart of the air cushion (pressure against water content after Boyle, present and correct charge, switch points) with the water delivered per cycle and the time between two pump starts.',
  provision: 'Provision refrigeration plant: meat room, fish room and vegetable room, each with temperature, set point, solenoid valve lamp, heat taken by the coil, goods still to cool down and evaporator fan; frost on the coil and DEFROST NOW for the two cold rooms, coil temperature behind the back pressure regulator for the vegetable room; two compressors with suction and discharge gauge, evaporating and condensing temperature, superheat, sight glass, capacity, power and heat to the LT water; control AUTO / MANUAL, lead compressor, one or both compressors, defrosting by the clock, low pressure switch and high pressure trip lamps with reset; chart of the three room temperatures over the last 24 hours with the alarm limits; DELIVERY OF STORES.',
  separator: 'Fuel separators: for each of the two heavy fuel purifiers the feed line with heater, feed valve and motor, the step of the control unit with lamps for bowl closed, water seal, oil to the bowl and alarm; a picture of the bowl along its radius with oil, water, sludge, the interface between them and the gravity disc fitted; bowl speed, motor load, vibration, feed temperature, throughput, clean oil pressure, interface radius, cat fines and water after the purifier, part of the cat fines caught, filling of the sludge space and time to the next discharge; DISCHARGE NOW and RESET ALARM; selection of the gravity disc for the job. Fuel in the settling tank with its density, throughput, feed temperature and discharge interval settings, steam valve, operating water pressure, the disc named for the fuel; chart of the interface against the feed temperature for both purifiers.',
  cooling: 'Sea water pumps, sea chests, central coolers, LT fresh water circuit with three-way valve controller, consumers.',
  jwsys: 'Expansion tank with level marks (low and high alarm, the level a cold system should show), make-up valve, water in the system in kg and water lost; records of the level and of the mean water temperature over the last 30 minutes, which move together in a tight system. Elevation sketch from the pumps to the cylinder covers and the tank with the static pressure, the pressure the pumps add, the pressure at the engine inlet and at the covers, the boiling point there and the margin to it as a bar; lamps for steam and for air in the covers. Cooling water outlet temperature of each cylinder with a button to cut out its fuel. Deaerating tank with the gas alarm, the gas leaving it and a record of the inlet pressure over the last five minutes that shows the swing; vent cocks of the covers with what comes out of them.',
  jacket: 'Jacket (HT) cooling water circuit with preheater and controller; the main controls and readings of the fresh water generator, with a button to its own page.',
  boiler: 'Boiler combustion: burner switch, AUTO and reset, firing rate by hand; the boiler with furnace, flame (its colour follows the air), smoke tubes and uptake with smoke at the funnel; fuel line with pump, heater (switch, set point, temperature and viscosity at the burner) and fuel valve; air with fan, damper, air flow, air setting (trim) and air ratio; flue gas readings (oxygen, carbon dioxide, carbon monoxide, smoke number, uptake temperature, soot, excess air); combustion diagram over the air ratio with the curves of oxygen, carbon dioxide, CO, smoke and efficiency for the present firing rate and the line of the flame now; bar and figures of where the fuel heat goes.',
  fwg: 'Fresh water generator: the evaporator shell with heater, demister, condenser, brine level and distillate tray; jacket water through the heater in steps with its temperatures, flow and heat; ejector pump, cooling water through the condenser with its throttle setting, feed with flow indicator and setting, ejector with brine and air, vacuum breaker; distillate pump, salinometer with dump, valve to the fresh water tank; shell pressure, vacuum, shell temperature and the vapour pressure belonging to it, brine level, salinity and concentration, state of the heater, scale inhibitor dosing with its tank; chart of the boiling line of water with the point of the shell and the air in it; balance of heat, water and salt in figures.',
  losys: 'Automatic back-flushing filter drawn with its candles (the group being flushed lights up), sludge outlet and by-pass filter; differential pressure, cycles in the last hour, cycle counter, time since the last cycle, control air, engine inlet pressure, what started the last cycle; buttons AUTO / MANUAL, BACK-FLUSH NOW, AUTOMATIC FILTER / BY-PASS FILTER; lamps for back-flushing and flushing failure; record of the differential pressure over the last 30 minutes with the starting pressure and the alarm. Pumps: chart of the pumps running at the viscosity of the oil against the resistance of the system, with the relief valve and the working point; discharge pressure, flow, viscosity and leakage of pump 1. Sump tank with the oil in the tank, the oil in engine and pipes and the oil charge; filling valve. Crankcase: oil mist of the six compartments as bars with the alarm mark, main bearing temperatures beside them, detector reading, rise above the average, thrust bearing, lamps for the detector and the slow-down; what to do on an oil mist alarm.',
  lube: 'Main LO pumps, cooler and filter with controller, bearing and piston cooling temperatures, cylinder lubrication, stern tube system, LO purifier.',
  fosys: 'The supply and circulation module as a flow diagram: source, the two supply pumps with the pressure control valve and what it returns, automatic filter, flow meter with its by-pass valve, venting box with the gas in it, the deaerating valve and the vent cock, the two circulating pumps, heaters No.1 and No.2 with their selection, viscosity meter, cooler with its by-pass, duplex fine filter with the selection of the chamber, the engine and the overflow valve with the return line; pressure, differential pressure, temperature and flow at each component. Below: the pressures round the module as a profile from the tank to the return line, with the pressure below which gas forms in the return oil; consumption, circulation, circulation factor, leakage of the pumps, heater output; lamps for the relief valve of the circulating pump, gas at its suction and a blowing deaerating valve; record of the pressure in the venting box and at the engine over the last five minutes.',
  sasys: 'Starting air at the main engine: main starting valve and slow turning valve, the six cylinder units with starting valve, branch pipe (temperature) and bursting disc, the pistons at their present position with any water standing on them, the indicator cocks; the crank position on a flywheel scale with the cylinders in their air period ahead and astern; lamps of the start sequence (slow turning, starting air, fuel, start failure, slow turning failure, slow turning due, turning gear, engine held), switches for slow turning cancelled, indicator cocks and turning gear; record of speed and starting air pressure over two minutes.',
  egesys: 'Exhaust gas economiser: gas side with casing and tube rows (glowing in a fire), gas inlet and outlet temperature, gas flow and velocity, pressure loss beside that of the clean boiler at the same flow, heat recovered; dry and oily soot on bars, deposit surface and ignition temperature, soot blow push-button, lamps for gas outlet hotter than inlet, soot blowing and tubes dry; water side with boiler drum, the two circulating pumps, isolating valve, circulation flow, steam made, circulation ratio, wetted share and tube temperature, feed water against steam flow; record of gas temperatures and pressure loss over ten minutes.',
  owssys: 'Oily water separator and 15 ppm alarm: bilge holding tank with the free oil on top, the oil content at the suction and what a sample looks like; separator pump and clean water filling; first stage with oil dome, probes and oil discharge to the sludge tank (also by hand), coalescer with its pressure loss beside that of a clean one; water outlet with sample valve, three-way valve (to overboard, recirculating), overboard valve, flows and totaliser, lamp and reason of an unlawful discharge; the 15 ppm alarm with reading, status lamps, flushing water valve, test and cell cleaning; the last fourteen entries of its recorder; record of the reading over ten minutes with the limit.',
  ctlair: 'Control air: reducing station with inlet from the starting air main, duty and stand-by reducing valve with their isolating valves, emergency supply from the emergency air receiver and a lamp for each valve that supplies; filter with pressure loss and loading, drier with dew point and the temperature of the coldest line, receiver with pressure, supply, consumption and safety valve, and a line that says what the pressure is doing; air spring of the exhaust valves and lamps for what the plant has lost (start blocked, inert gas valves shut, valves sluggish, air lost); record of control air and air spring over twenty minutes with the three limits; water in the low points, stroke time of a valve and the drain; the five pneumatic control valves with what the controller asks, where the valve is and what it does without air, and the temperatures and viscosity they control.',
  fuel: 'Supply and circulating pumps, mixing tank, heaters with viscosity controller, HFO / MDO change-over, fuel to main engine and generators.',
  transfer: 'Bunker, settling and service tanks with heating, transfer pumps, two HFO purifiers and one MDO purifier, overflow and sludge tanks.',
  air: 'Two starting air compressors, emergency compressor, receivers with their drain valves, control air with reducing station and drier (dew point).',
  compressor: 'Starting air compressors: for each of the two machines the way of the air through suction filter, first stage, intercooler, second stage, aftercooler, the two separators with their drains and the non-return valve; AUTO and LEAD, lamps for loaded, drains open and the relief valves, the cause of a trip and its reset; pressures and temperatures after each stage and each cooler, free air delivered, volumetric efficiency, shaft power, motor load, lubricating oil pressure, cooling water outlet and condensate drained; the indicator diagrams of both cylinders of the machine selected, with the compression in one stage for comparison; receiver pressures and drain valves, water in the intake air and the dew point of the control air.',
  steam: 'Oil-fired auxiliary boiler with burner management (purge, ignition, flame, trips), exhaust gas economiser with circulating pumps, feed pumps, hot well, level and pressure control, steam consumers, dump condenser.',
  bilge: 'Bilge wells with level switches and suction valves, reciprocating bilge pump with suction vacuum, air and cavitation, suction strainers, fill rates of the wells, bilge holding tank, 15 ppm oily water separator with oil content monitor and three-way valve, sludge pump, emergency bilge suction.',
  steering: 'Steering gear: rudder angle and order with the clock of the swing test; the four rams on the tiller with the pressure on each side, the isolating valves (common or divided), relief valve lamp, the two power units with their tanks; control from the bridge or at the gear with push buttons, ram vents, filling from the storage tank; chart of the torque of the water on the rudder stock at the present speed against what four and two rams can give; oil levels, temperature, filter and pump power.',
  waste: 'Sewage treatment plant (aeration, chlorination, discharge) and sludge / garbage incinerator.',
  incin: 'Incinerator: waste oil tank drawn with its water layer, sludge pump and valve from the sludge tank, heating steam valve with thermostat and boiling lamp, mill pump, drain with sight glass lamps, content, temperature, water layer, water in the oil and litres drained; furnace with temperature, oxygen, soot number, draught, primary burner, diesel oil consumption and heat, sludge release, cut-back and atomising air lamps, dosing pump setting, feed, water in the feed and litres burned, combustion air damper in AUTO or by hand with the air ratio, and the sluice for solid waste; flue gas fan, flue gas temperature and dilution air; state of the sequence, reason of a trip, START, STOP and RESET, a lamp for a hot furnace left without the fan; a record of furnace temperature and oxygen over thirty minutes with the working range; the steps of preparing the waste oil.',
  ervent: 'Engine room ventilation: both supply fans with their filters, speed HIGH/LOW, delivery, filter differential pressure and fouling; AUTO speed control and steam air heaters; air balance of the space with the air supplied, drawn by the main engine, the generator engines and the boiler, out through or in through the casing, and the pressure of the space; heat given off by the machinery by source; outside, supply and engine room air with the scavenge air and exhaust temperatures and a trend of two hours.',
  erfire: 'Engine room fire: fire detection panel with six zones (alarm, fault, isolated) and their isolation; ventilation and boundary with both fans, fire dampers, funnel flaps and skylight, the indication of a damper that did not close and its closing by hand, quick-closing valves, boundary cooling, air exchange of the space; persons in the engine room, general alarm, muster; CO₂ release cabinet with door, two valves, time delay, release by hand in the CO₂ room, contents of the bottle bank; fire size, seat temperature, oxygen, CO₂ and smoke with a trend of the last hour.',
  foam: 'Deck foam system and a fire on deck: the cargo deck in plan with the manifold, the fire (its area, heat release, the foam reaching it against the rate needed, the time held, out, blanket and hot spill), the two monitors with their valves, flows and throw; the concentrate tank, foam pump, proportioner with its test line, the ratio, solution and concentrate flows, minutes left, foam used, injecting, flushing, flush and cargo ESD buttons; the fire main with both pumps, deck main pressures, the isolating valves, the emergency fire pump primed, cargo rate, power packs, tank pressure, generator reserve and the sequence for a manifold fire.',
  deckm: 'Deck machinery: the windlass with the anchor and chain over the bow drawn against the water line and the sea bottom at the depth set, chain out in metres and shackles, chain speed, pull at the gypsy, the pressure it needs, the wind pull on the ship, the order in hand, the scope the wind needs and the holding power, the lamps dragging, stalled, chain running, breaking out and brake on; the orders of the deck (let go four or seven shackles, heave up, walk back, hold); the hydraulic power pack with oil tank, two pumps, ring main pressure, flows, displacement, relief valve, oil temperature, tank level, pump load and the LT cooling; the four mooring winches with the tension of each line against its alarm and rendering marks, heaving, paying out or rendering, autotension or brakes, lines let go, the wind force on the ship.',
  chyd: 'Cargo hydraulic power and cargo heating: oil tank with level and temperature, the two power packs, ring main with its pressure, relief valve, return filter with its differential pressure, oil cooler with its sea water valve; what the packs give and the motors take, displacement, hydraulic power, power pack load, leak on deck; the six cargo tanks with their contents and the speed and flow of each cargo pump, the rate asked for by the cargo control room, the pumps slowed by the packs, stopped on low-low tank pressure, the packs tripped; cargo heating: steam valve from the header, header pressure, steam to the coils, heat to the cargo, oil in the condensate, the temperature of the cargo in each tank and the coil of each tank opened or shut; trim, list, draught and cargo on board.',
  bwts: 'Ballast water treatment plant: filter with its clogging, differential pressure and back-flush, UV reactor with its four lamps, sleeves, wipers and intensity sensor, flow control valve and by-pass; control panel with lamps on and off, fresh water flush, reference sensor check and trip reset, the lamps READY, warming up, cooling, trip, lamp failure and wipers stopped; reactor temperature, UV intensity and dose, the flow the dose allows, lamp hours, sleeve fouling; the water at the sea chest (UV transmittance, solids, organisms, whether it counts as an exchange); the record of treated, untreated and discharged water with the organisms discharged against the D-2 limit; organisms, exchange share and transmittance of every tank; the log of operations for the Ballast Water Record Book.',
  wmist: 'Local water mist: pump unit with the fresh water supply and the sea water back-up from the fire main, break tank with its float valve, suction filter, main pump and stand-by pump on their pressure switches, unloading valve, accumulator, relief valve and test valve; release panel with the flame and smoke detectors, valve state and flow of each of the seven sections, release and stop buttons, the hand lever at each section valve, AUTOMATIC or MANUAL release and the lamps of the panel; system pressure against the pressure needed for a fine mist, delivery, pump inlet pressure, starts of the stand-by pump and the state of a fire.',
  sewage: 'Sewage treatment plant: aeration, settling and disinfection chambers drawn with their common level, the colour of the culture and the sludge blanket; blower with its pressure, diffusers and air lift, sight glass of the sludge return; dosing tank, dosing pump and its stroke; discharge pump on float switches with suctions from the plant and from the holding tank, valves to the holding tank, overboard and to the shore connection; quantities overboard, above the limits, ashore and overboard in port; the sample with the test kit against the limits.',
  ballast: 'Six ballast tanks, two pumps, sea suction, overboard and tank valves, treatment plant (filter with back-flush, UV reactor, by-pass), draught, trim and heel.',
  bunker: 'Bunker station (manifold connection, grade, agreed rate, tank valves, line pressure, overflow), deck hydraulic power pack for mooring winches and windlass.',
  igs: 'Oil-fired inert gas generator (burner sequence, capacity and air / fuel ratio, oxygen content, scrubbing tower with sea water), automatic venting above the oxygen limit, pressure controller, deck water seal with normal and emergency supply, cargo tank pressure and atmosphere, cargo discharge with hydraulic power packs and the electrical load they take; test switches for the alarms and shut-downs, oxygen analyser with sample, zero and span gas.',
  emis: 'Exhaust path with SCR reactor and scrubber; SCR engage / by-pass, urea dosing unit with NOx set-point, soot blowing; scrubber damper, open / closed loop, wash water pumps and valves, alkali dosing, process and holding tanks; discharge monitoring (pH, PAH, turbidity); continuous emission monitoring with the limits of the sea area.',
  safety: 'Fire detection zones, fire and emergency fire pumps, fire main, local water mist system, CO₂ release with pre-alarm, quick-closing valves, ventilation stops, provision refrigeration plant.',
  alarms: 'Alarm list with tag, text, group, value, limit, time, state (unacknowledged / acknowledged / returned), acknowledgement; watch-keeping panel: attended / unattended (UMS) with readiness check, dead-man alarm, alarm channel test.',
  trends: 'Trend recorder: freely selected plant variables against time, several time bases.',
  log: 'Alarm and event log: every alarm, return to normal, acknowledgement, operator action, bridge order and instructor action with its time; filter by kind, export as a text file for printing.',
  voyage: 'Fuel and carbon account of the whole ship: consumption by consumer and grade, carbon dioxide, fuel per mile, fuel cost at adjustable bunker prices, heat balance of the main engine and efficiency of the whole plant; carbon intensity (AER against the required CII of the year with rating A to E, EEOI) now and for the passage; passage counters and tank contents; just-in-time arrival (distance to go, required arrival, required speed and revolutions, fuel at the present and at the required speed); hull and propeller against the clean-ship curve (power excess, speed loss, slip); draught, trim, best trim and the cost of the present trim; departure, noon and arrival report buttons.',
  voyrep: 'Voyage reports: departure, noon and arrival reports with period, distance, mean speed, revolutions and slip, fuel by consumer and grade, carbon dioxide, specific consumption, carbon intensity and rating of the period, energy, tank contents, draught, trim and sea state; automatic noon report at 12:00 on passage; CSV export.',
  maint: 'Planned maintenance list with running hours, interval and hours left of every job; permit to work with its conditions tested against the plant, lock-off of starters and generators from the permit; work in progress of the working parties with time left; work record with what was found; running hours of all machines.',
  lab: 'Sampling and testing of boiler water, condensate, jacket and LT cooling water, system oil and fuel with the results against the recommended limits; boiler water dosing (alkalinity, phosphate, oxygen scavenger pump), blow-down valve; inhibitor dosing of the cooling circuits; test log with export.',
  orb: 'Oil Record Book, Part I: soundings and counters of sludge tank, bilge holding tank, separator, incinerator and bunkers with the ship\'s time and position; entry form by code letter and item number; the book with struck-through entries and export; for the instructor the comparison of the entries with the operations found by the plant.',
  logbook: 'Engine log book: watch readings of the plant taken manually or automatically, CSV export.',
  help: 'Operating procedures (check lists) for every system, description of the mathematical models, keyboard short-cuts.',
};

const ui = [head('Description of the User Interface')];
ui.push(`Document required by DNV-ST-0033 [1.8.2.3].

## General arrangement

The simulator runs in a web browser. A station (trainee or instructor) is one PC with one or several monitors: the
first browser window runs the plant, and the ⧉ button of the top bar opens further windows that show and operate
the same plant, one for each monitor. Several stations can be joined into a watch team that operates one plant
together. All operation is by mouse or touch.

| Area of the screen | Function |
|---|---|
| Top bar | Ship time and exercise time, plant state (RUN / FREEZE, time factor), alarm counter with acknowledge and horn silence, replay button, button for a further window, panel dimmer, zoom, sound on/off and volume; a tag next to the title names the plant shown when the window is a further screen or a station of a watch team |
| Navigation column | The ${PAGES.length} pages in ${new Set(PAGES.map((p) => p.group)).size} groups; a badge on a page shows alarms standing in that system |
| Page | Mimic diagram or panel. Pumps, fans, valves, breakers and controllers are operated by clicking the symbol; values are shown next to the measuring point; colours follow the state (running green, tripped red flashing, stand-by amber) |
| Alarm line | Latest alarm with tag and time, always visible |
| Replay bar | Shown in replay mode: start, previous / next action, play / pause, time slider, speed ¼× … 30×, resume from here, save and open recording, exit |

Emulated panels can be dimmed from 100 % to 20 % with the dimmer in the top bar (night training). The alarm horn
and the sound of the engine and the machinery are synthesised in the browser and can be switched off.

**Trainee (kiosk) mode.** Opening the address with \`?kiosk=1\` hides the instructor station and the malfunction
library and blocks the browser context menu, text selection and the usual short-cuts for leaving the page. The
classroom relay additionally accepts instructor commands only with the PIN of the instructor.

## Several screens and watch team

**Further screens of a station.** The ⧉ button opens the current page in a further window. The window shows the
plant of the first window and operates it; the model keeps running in the first window, also when it is covered.
The page list of a window is hidden and shown with the N key. Closing the first window stops the plant; the
further windows then show a waiting notice.

**Watch team.** On the Classroom network page the station that runs the plant enters a team code and opens the
plant for a team. Other stations of the classroom select that station and a role, enter the code and join; their
own plant is kept and returns when they leave. The plant station sees the members and can remove them. All
stations of the team see the same plant, alarms, event log and exercise.

| Role | Shown first | Operation |
|---|---|---|
| Control room | Main engine control | All operator functions |
| Engine room | Plant overview | All operator functions |
| Switchboard | Main switchboard | All operator functions |
| Bridge | Navigation bridge | All operator functions and the telegraph orders of the bridge |
| Observer | Plant overview | None: the station only watches |
| Instructor (joins with LIVE and the PIN) | Page of the instructor's choice | Everything, including malfunctions, freeze, time factor, initial conditions and exercises |

Freeze, time factor, initial conditions, snapshots, exercises and replay belong to the station that runs the plant
and to the instructor. Malfunctions and the operating environment are for the instructor only. The event log
names the role behind every action taken on another station.

## Pages
`);
let g = '';
for (const p of PAGES) {
  if (p.group !== g) { g = p.group; ui.push(`\n### ${g}\n\n| Page | Content and controls |\n|---|---|`); }
  ui.push(`| ${p.name} | ${ABOUT[p.id] || ''} |`);
}
ui.push(`
## Controls common to all mimic pages

| Symbol | Operation |
|---|---|
| Pump, fan, compressor, purifier | Click opens the starter: START, STOP, STAND-BY (automatic start on low pressure or trip of the running unit), RESET TRIP; the starter shows rating, supply and state |
| Valve | Click: open / close. Control valves and three-way valves open a faceplate |
| Controller faceplate | Process value, set-point and output; AUTO / MANUAL, set-point up / down, output in manual, gain and integral-time factors for tuning |
| Breaker | Click: close / open; closing a generator breaker on a live bus requires synchronism (synchroscope) unless the automatic synchroniser is used |
| Tank | Level, temperature and, where fitted, heating valve and drain |

## Instructor functions

| Function | Where |
|---|---|
| Load an initial condition, start / freeze / time factor, save and load snapshots | Session & exercises |
| Start an exercise on one or all stations | Session & exercises, Classroom network |
| Insert, arm for a later time and remove malfunctions | Instructor station, Classroom network |
| Change the operating environment, sea area | Instructor station |
| Bridge orders (telegraph, control transfer, messages) and two-way text communication | Instructor station, Classroom network |
| Monitor all stations, view a trainee plant, join it live and work on it | Classroom network |
| Act as the bridge: telegraph, control position, steering, orders, calls | Navigation bridge |
| Form watch teams: several stations on one plant | Classroom network |
| Replay, also slow and fast, restart from a replay position, save a recording | Replay bar |
| Set up own exercises and their scoring | Exercise editor |
| Scoring, results of all stations, debriefing report | Assessment, Classroom network |
`);
writeFileSync(new URL('user-interface.md', dir), ui.join('\n'));

// ------------------------------------------------------------------ equipment list
const eq = [head('Instrument and Equipment List')];
const bus = { msb: 'Main switchboard 450 V', esb: 'Emergency switchboard 450 V' };
eq.push(`Document required by DNV-ST-0033 [1.8.2.4]. Part A lists what the training centre installs; part B lists the
simulated machinery, which is identical on every station because it is part of the software release.

## A. Station hardware and software (to be completed by the training centre)

| Item | Minimum | Installed (make, type, quantity) |
|---|---|---|
| Trainee station | PC or tablet, 4-core CPU, 4 GB RAM, display 1920 × 1080, mouse or touch screen, loudspeaker or headset | |
| Instructor station | PC as above; second monitor recommended | |
| Further monitors (optional) | Any monitors of the station PC, one browser window each (control room and engine room mimics side by side) | |
| Browser | Current Chrome, Edge or Firefox with JavaScript modules; no plug-in | |
| Server | Any PC with Node.js 18 or later running \`tools/serve.mjs\` (static files and classroom relay); or any static web host for stand-alone stations | |
| Network | Local network or internet between stations and server; about 5 kbit/s per station, about 150 kbit/s to each station of a watch team | |
| Printer (optional) | Any printer of the instructor PC for the alarm and event log and the debriefing report | |
| Software release | Engine Room Simulator ${RELEASE.version} of ${RELEASE.date} | |

The simulator needs no licence dongle, no database and no connection to the internet. For remote (cloud) delivery
the same folder is placed on a web server reachable by the students; see the operation manual.

## B. Simulated vessel and machinery

| | |
|---|---|
| Vessel | ${VESSEL.name}, ${VESSEL.type} |
| Dimensions | Length ${VESSEL.loa} m, beam ${VESSEL.beam} m, draught ${VESSEL.draught} m, displacement ${VESSEL.displacement} t |
| Main engine | ${VESSEL.me}, fixed-pitch propeller |
| Diesel generators | ${VESSEL.dg} |
| Shaft generator | 800 kW with frequency converter, full output from 86 rpm |
| Turbo generator | 300 kW condensing steam turbine on the exhaust gas economiser |
| Exhaust gas cleaning | Wet SOx scrubber (open / closed loop, two wash water pumps), SCR reactor before the turbocharger with urea dosing |
| Inert gas plant | Oil-fired inert gas generator ${IGG.cap} m³/h (two combustion air blowers, scrubbing tower, deck water seal, pressure control at ${IGG.pSet} kPa), oxygen limit ${IGG.o2Max} % |
| Cargo discharge | Two hydraulic power packs of ${MOTORS.chp1.kW} kW for the deepwell cargo pumps, ${IGG.packRate} m³/h each, maximum ${IGG.rateMax} m³/h |
| Emergency generator | Automatic start on black-out, emergency switchboard |
| Generator protection | Per breaker: overcurrent ${Math.round(PROT_DEF.oc * 100)} % inverse time, short-circuit ${Math.round(PROT_DEF.st * 100)} % / ${PROT_DEF.stT} s, reverse power ${Math.round(PROT_DEF.rp * 100)} % / ${PROT_DEF.rpT} s, under-voltage ${Math.round(PROT_DEF.uv * 100)} % / ${PROT_DEF.uvT} s, under-frequency ${Math.round(PROT_DEF.uf * 100)} % / ${PROT_DEF.ufT} s (all adjustable); preferential trip in two stages; relay test set for secondary injection |
| Insulation monitoring | Unearthed 450 V and 220 V systems, each with insulation monitor (alarm ${INS.alarm} MΩ) and three earth lamps; 24 V DC earth fault monitor; portable insulation tester 500 V DC |
| 24 V DC control supply | Battery for 30 minutes of the control load (${INS.iLoad} A) with charger from the emergency switchboard; low voltage alarm ${INS.vLow} V |
| Telegraph | ${TELEGRAPH.map((t) => t.short).join(' · ')} |

### Electric motors with starters (${Object.keys(MOTORS).length})

| Motor | Rating kW | Supplied from | Restart sequence step | Preferential trip stage |
|---|---|---|---|---|`);
for (const m of Object.values(MOTORS)) eq.push(`| ${m.name} | ${m.kW} | ${bus[m.bus] || m.bus} | ${m.seq || '–'} | ${m.ne || '–'} |`);
eq.push(`\n### Feeders\n\n| Feeder | Load kW | Supplied from | Preferential trip stage |\n|---|---|---|---|`);
for (const f of Object.values(FEEDERS)) eq.push(`| ${f.name} | ${f.kW} | ${bus[f.bus] || f.bus} | ${f.ne || '–'} |`);
const ag = {};
for (const a of ALARMS) (ag[a.grp] = ag[a.grp] || []).push(a);
const GN = { ME: 'Main engine and remote control', ELEC: 'Electrical power plant', COOL: 'Cooling water', FUEL: 'Fuel oil', AIR: 'Compressed air', STEAM: 'Steam plant', AUX: 'Auxiliary systems, hull and deck', FIRE: 'Fire and safety', AC: 'Air conditioning', DW: 'Domestic fresh water', REF: 'Provision refrigeration' };
eq.push(`\n### Alarm and monitoring system (${ALARMS.length} alarm points)\n\n| Group | Points | With automatic action (slow-down, shut-down, trip) |\n|---|---|---|`);
for (const [k, v] of Object.entries(ag)) eq.push(`| ${GN[k] || k} | ${v.length} | ${v.filter((a) => a.act).length} |`);
eq.push(`\nThe complete alarm list with limits and delays is printed in the instructor guide (\`docs/instructor-guide.md\`).\n`);
const fg = {};
for (const f of FAULTS) (fg[f.sys] = fg[f.sys] || []).push(f);
eq.push(`### Malfunction library (${FAULTS.length})\n\n| System | Malfunctions | Of which with variable severity |\n|---|---|---|`);
for (const [k, v] of Object.entries(fg)) eq.push(`| ${k} | ${v.length} | ${v.filter((f) => f.sev).length} |`);
eq.push(`\n### Initial conditions\n\n| File | Plant state |\n|---|---|`);
for (const [k, n] of Object.entries(IC)) eq.push(`| ics/${k}.json | ${n} |`);
eq.push('');
writeFileSync(new URL('equipment-list.md', dir), eq.join('\n'));

// ------------------------------------------------------------------ performance description
const COMP = {
  '1.4': 'A-III/1.4 Operate main and auxiliary machinery and associated control systems',
  '1.5': 'A-III/1.5 Operate fuel, lubrication, ballast and other pumping systems and associated control systems',
  '1.6': 'A-III/1.6 Operate electrical, electronic and control systems',
  '2.4': 'A-III/2.4 Manage fuel, lubrication and ballast operations',
  '4.2': 'A-III/4.2 For keeping a boiler watch: maintain the correct water levels and steam pressures',
};
const MAP = {
  deadship: ['1.6', '1.4'], steam: ['4.2', '1.5', '1.4'], prepare: ['1.4', '1.5'], manoeuvre: ['1.4'], seawatch: ['1.4', '1.5', '2.4'],
  anomalies: ['1.4', '1.5'], blackout: ['1.6', '1.4'], steering: ['1.4', '1.6'], scavfire: ['1.4'], flooding: ['1.5'], erfire: ['1.4', '1.6'],
  arrival: ['1.4', '4.2'], marpol: ['1.5'], bunker: ['1.5', '2.4'], ballast: ['1.5', '2.4'], sgops: ['1.6', '1.4'], eca: ['1.4', '1.5'], steerleak: ['1.4', '1.5'], hculeak: ['1.4', '1.5'], sternseal: ['1.4', '1.5'], tcsurge: ['1.4'], firemain: ['1.5', '1.4'], erco2: ['4.2', '1.5'], erhot: ['1.4', '1.5'], blgwell: ['1.4', '1.5'], seachest: ['1.5', '1.4'], drumlevel: ['1.4', '1.5'], oilmist: ['1.4', '1.5'], jwgas: ['1.4', '1.5'], fopress: ['1.4', '1.5'], savstuck: ['1.4', '1.5'], sootfire: ['1.4', '1.5'], owsvalve: ['1.5'], ctlairloss: ['1.4', '1.6'], edgready: ['1.6', '1.4'], incburn: ['1.5', '1.4'], sewupset: ['1.5', '1.4'], cargo: ['1.5', '1.6', '1.4'], eltest: ['1.6'], hcstart: ['1.6', '1.4'], btarr: ['1.6', '1.4'], wmdg: ['1.4', '1.6'], deballast: ['1.5', '2.4'], chydis: ['1.5', '1.6', '1.4'], chheat: ['1.4', '1.5'], anchoring: ['1.4', '1.6'], deckfire: ['4.2', '1.5', '1.4'], dgready: ['1.4', '1.6', '2.4'], dgfuel: ['1.4', '1.5', '1.6', '2.4'], balance: ['1.4'], ecsfail: ['1.4', '2.4'], hullcare: ['1.6', '1.4'], gasalarm: ['1.5', '2.4'], undock: ['1.4', '2.4'], gaschange: ['1.4', '2.4'], lngbunker: ['1.5', '2.4'], bsrpass: ['1.4', '2.4'], crankdefl: ['1.4', '2.4'], ccxdrill: ['1.4', '1.5'], esentry: ['1.5', '1.4'], erflood: ['1.5', '1.4'], deckwarm: ['4.2', '1.4'], scfault: ['1.5', '1.4'], blrvapour: ['4.2', '1.5'], heavyweather: ['1.4', '1.5'], bessfault: ['1.5', '1.4'], vibround: ['1.4', '2.4'], fuelbunker: ['2.4', '1.5', '1.4'], fuelsludge: ['2.4', '1.5', '1.4'], egcport: ['1.4', '1.5'], slopdecant: ['1.5', '2.4'], bwexchange: ['2.4', '1.5'], cowash: ['1.5', '1.4'], gasfree: ['1.5', '1.4'], firedetect: ['1.6', '1.4'], cylcond: ['1.4'], eplreserve: ['1.4', '1.6'], shorepower: ['1.6', '1.4'], localctl: ['1.4'], economy: ['2.4', '1.4', '1.5'], repair: ['1.4', '1.5'], boilerwater: ['4.2', '1.4'], catfines: ['1.5', '1.4'], tropics: ['1.4', '1.5'], cyloil: ['2.4', '1.4', '1.5'], dglocal: ['1.4', '1.6'], hvac: ['1.4', '1.5'], domestic: ['1.5', '1.4'], provision: ['1.5', '1.4'], separator: ['1.5', '1.4'], compressor: ['1.4', '1.5'], evaporator: ['1.4', '1.5'], combustion: ['1.4', '1.5'],
};
const missing = SCENARIOS.filter((s) => !MAP[s.id]).map((s) => s.id);
const unknown = Object.entries(MAP).filter(([, v]) => v.some((k) => !COMP[k])).map(([k]) => k);
if (unknown.length) throw new Error(`exercises with a competence that is not in Table 4-2 for class C and D: ${unknown.join(', ')}`);
if (missing.length) { console.error('docs.mjs: no competence mapping for exercise(s) ' + missing.join(', ')); process.exit(1); }
const pd = [head('Performance Description and STCW Cross-Reference')];
pd.push(`Document required by DNV-ST-0033 [1.8.3]. It states what the simulator can be used for, within which limits,
and which STCW competences its exercises address.

## 1. Intended use and simulator class

| | |
|---|---|
| Function area | Machinery operation (DNV-ST-0033 Section 4) |
| Simulator class aimed at | **Class C (ENG)** – limited task, interactive, instructor-led (synchronous), in the classroom or remote; and **Class D (ENG)** – detached, student-led (asynchronous) with automated instructor functions |
| Simulated plant | Low-speed two-stroke diesel engine with fixed-pitch propeller (Table 4-3 item 1.1.1, principle "diesel combustion" of item 1.1.5) |
| Training objectives | Procedures, system understanding, watch-keeping routines, response to alarms and malfunctions, at operational and management level |
| Not intended for | Maker-specific type training, maintenance and repair tasks, high-voltage training, team training in a physical control room (class A and B) |

## 2. Capabilities

- Complete plant operation from dead ship to full sea speed and back, with ${Object.keys(MOTORS).length} motor starters, ${ALARMS.length} alarm points and ${PAGES.length} operating pages.
- Deterministic, first-principles models (mass, energy and momentum balances; see the software description) computed with a fixed time step of 0.05 s; time factor 1× to 60×, freeze.
- ${FAULTS.length} malfunctions, with severity where physically meaningful, activated at once, at a set time or from the exercise programme.
- ${SCENARIOS.length} exercises with briefing, objectives, automatic scoring and debriefing report; ${Object.keys(IC).length} initial conditions; snapshots.
- Recording of every exercise with replay at ¼× to 30×, restart from any replay position, recordings saved to a file.
- Exercise editor: instructors define further exercises (events, objectives, scoring) from a library of ${CONDS} plant conditions; they are scored, recorded and reported like the built-in ones.
- Classroom network: monitoring and control of all stations by the instructor, text communication, collection of results.
- Watch team: several stations operate one plant together with roles (control room, engine room, switchboard, bridge, observer); the instructor can join the plant of any station live. Several monitors per station: further windows show and operate the same plant.
- Bridge end of the propulsion plant: telegraph with reply, sub-telegraph, bridge panel of the remote control, steering stand, group alarm panel; wrong-way alarm; local (emergency) control stand with emergency telegraph for manoeuvring without the remote control.
- Environment: sea water temperature 0–34 °C, air temperature −10 to +45 °C, weather with sea state acting on the propeller (load fluctuation, racing in heavy weather), ice concentration, electrical hotel load, cargo discharge rate asked by the cargo control room, sea area with its sulphur and NOx limits.
- Exhaust gas cleaning (scrubber, SCR) with emission monitoring; unattended-machinery mode and dead-man alarm.
- Inert gas generator with scrubbing tower, deck water seal and pressure control, cargo tank pressure and oxygen content, cargo discharge by hydraulic power packs with its demand on the electrical plant.
- Electrical testing: insulation monitoring and earth fault tracing on the unearthed 450 V and 220 V systems, insulation tester with isolation rules, generator protection relays with adjustable settings and secondary injection test, 24 V DC supply on its battery, synchronising by lamps when the synchroscope is defective, alarm channel test, test switches of the inert gas alarms and shut-downs with oxygen analyser calibration.

## 3. Limitations

- The plant is generic. Values are representative for a ship of this size and are not those of a particular engine maker or ship.
- Panels are emulated on screens (graphics); there is no physical console, no machinery-space mock-up and no 3D walk-through.
- Control is by mouse or touch. Sound is synthesised and its level is not calibrated.
- Not simulated: gas or other low-flashpoint fuels, exhaust gas recirculation, emissions of the diesel generators and the boiler, high voltage (the plant is 450 V), batteries for propulsion or energy storage. Of the cargo system only what concerns the engine room is simulated: the inert gas plant, the atmosphere of the cargo tanks as one volume, and the discharge as a rate with the hydraulic power it takes; individual cargo tanks, lines, stripping and tank washing belong to a liquid cargo handling simulator.
- Electrical faults are represented at system level: insulation resistance to earth, protection relay characteristics and r.m.s. quantities. Fault currents, harmonics, switching transients and the internal circuits of electronic equipment are not computed, and no fault-finding inside an apparatus (circuit diagrams, component level) is offered.
- The sea state acts on the propeller as a periodic load with emergence in heavy weather; ship motions themselves (six degrees of freedom, slamming, sloshing in tanks) are not computed.
- Communication between stations is by text; voice communication is arranged by the training centre.
- A watch team is a group of screen stations sharing one plant through the classroom relay (five updates per second, a delay of a fraction of a second on a local network). It is not a full-mission control room with physical consoles. The bridge station shows what concerns the engine: there is no visual scene, no radar and no chart.
- The team code keeps the stations of other groups out of a plant; like the instructor PIN it is not a security boundary.
- The kiosk mode and the instructor PIN keep trainees to their role; they are not a security boundary against a determined user.

## 4. Cross-reference: STCW competences of class C and D (Table 4-2) against exercises

| Exercise | Level | Time | ${Object.keys(COMP).map((k) => 'A-III/' + k).join(' | ')} |
|---|---|---|${Object.keys(COMP).map(() => ':-:').join('|')}|`);
for (const sc of SCENARIOS) pd.push(`| ${sc.title} | ${sc.level} | ${sc.minutes} min | ${Object.keys(COMP).map((k) => (MAP[sc.id].includes(k) ? (MAP[sc.id][0] === k ? '●' : '○') : '')).join(' | ')} |`);
pd.push(`\n● main competence of the exercise · ○ also exercised\n`);
pd.push(`### Exercises per competence\n`);
for (const [k, name] of Object.entries(COMP)) {
  const ex = SCENARIOS.filter((s) => MAP[s.id].includes(k));
  pd.push(`**Table ${name}.** ${ex.length} exercises: ${ex.map((s) => s.title.replace(/^(\d+)\. .*/, '$1')).join(', ')}.\n`);
}
pd.push(`### Knowledge, understanding and proficiency covered

| STCW column 2 item | Shown on the simulator by |
|---|---|
| Preparation, start-up, operation and shut-down of main engine and auxiliaries (A-III/1.4) | Exercises 1–5 and 12; pages ME control console, Cooling, Lubricating oil, Fuel, Compressed air |
| Safety and emergency procedures, change-over of remote / automatic to local control (A-III/1.4) | Exercises 4, 7, 8, 9, 11; control position bridge / control room / local; emergency steering |
| Steam boiler operation, water level and steam pressure (A-III/1.4, A-III/4.2) | Exercises 2 and 12; boiler with burner management, level and pressure control, low-level and flame-failure trips |
| Pumping systems: routine pumping, bilge, ballast and cargo-related systems; oily water separator (A-III/1.5) | Exercises 10, 13, 14, 15, 18; pages Bilge & OWS, Ballast & water treatment, Fuel transfer, Inert gas & cargo discharge |
| Generators: preparing, starting, paralleling, changing over; distribution; protections (A-III/1.6) | Exercises 1, 7, 16, 19; Main switchboard with synchroscope and synchronising lamps, power management, shaft and turbo generator; Insulation & protection page with relay settings and tests |
| Control systems: flow, level, temperature and pressure control with controller characteristics (A-III/1.6) | Controller faceplates for temperature, viscosity, level and pressure loops: auto / manual, set-point, gain and integral time; functional test B-02 |
| Operation and maintenance of machinery including pumps and piping; bunkering, ballast and fuel management (A-III/2.4) | Exercises 5, 14, 15; fuel change-over, bunkering with overflow protection, ballast exchange through the treatment plant, trim and heel |

## 5. Further competences touched (not claimed for class C / D)

The exercises also give practice in competences that the standard assigns to class A and B only – keeping an
engineering watch (A-III/1.1), detecting and identifying the cause of malfunctions (A-III/2.8), pollution
prevention under MARPOL Annex I, IV and VI (A-III/2.11), unattended-machinery routines and recovery from dead ship. Exercise 19 and the test facilities (insulation tester, relay test set, alarm channel test, inert gas test switches) give practice in items the standard lists for electro-technical officers under class S (Table 4-4, section 2.2: testing of alarm systems, 24 V supply, insulation, generator protection, synchronising). They are mentioned for the training provider's course design
and are not part of the class C / D claim.

## 6. Exercises, initial conditions and assessment

| Exercise | Initial condition | Objectives | Points | Malfunctions to diagnose |
|---|---|---|---|---|`);
for (const sc of SCENARIOS) pd.push(`| ${sc.title} | ${IC[sc.ic] || sc.ic} | ${sc.tasks.length} | ${sc.tasks.reduce((a, t) => a + t.pts, 0) + 5 * (sc.diag || []).length} | ${(sc.diag || []).length || '–'} |`);
pd.push(`\nThe pass mark is 70 %. Briefings, objectives and guidance of every exercise are printed in the instructor guide.\n`);
writeFileSync(new URL('performance-description.md', dir), pd.join('\n'));
console.log(`written: docs/dnv-st-0033/user-interface.md (${PAGES.length} pages), equipment-list.md (${Object.keys(MOTORS).length} motors), performance-description.md (${SCENARIOS.length} exercises)`);

// The documents written by hand carry the release they describe in their heading and in the table of
// software parts: stamped here, so that they cannot fall behind the release. So are the figures that
// follow from the definitions: the exercises of each STCW competence (the same mapping as the
// performance description), the number of functional tests and of operating check-lists.
const nTests = (readFileSync(new URL('./dnv.mjs', import.meta.url), 'utf8').match(/^test\('/gm) || []).length;
const nLists = (readFileSync(new URL('../js/ui/pages/info.js', import.meta.url), 'utf8').match(/'\d+ · /g) || []).length;
const exNo = (k) => SCENARIOS.filter((s) => MAP[s.id].includes(k)).map((s) => Number(s.title.replace(/^(\d+)\. .*/, '$1')));
const ranges = (ns) => { const r = []; for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; r.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : ns.slice(i, j + 1).join(', ')); i = j; } return r.join(', '); };
const FIG = {
  'compliance-matrix.md': [
    [/^(\| A-III\/(\d\.\d) \| [^|]+\| ✔ \| )[^|]*( \|)$/gm, (m, a, k, z) => a + ranges(exNo(k)) + z, Object.keys(COMP).length],
    [/(`test-programme\.md` \()\d+ tests\)/g, `$1${nTests} tests)`, 1],
    [/(\*Procedures & model\* page on every station \()\d+ (?:procedures|operating check-lists)/g, `$1${nLists} operating check-lists`, 1],
  ],
  'operation-manual.md': [[/the \d+ functional tests/g, `the ${nTests} functional tests`, 1]],
  'software-description.md': [
    [/all \d+ exercises with an idle trainee/g, `all ${SCENARIOS.length} exercises with an idle trainee`, 1],
    [/the \d+ tests of the functional test programme/g, `the ${nTests} tests of the functional test programme`, 1],
  ],
};
for (const f of ['compliance-matrix.md', 'operation-manual.md', 'software-description.md']) {
  const u = new URL(f, dir), a = readFileSync(u, 'utf8');
  let b = a.replace(/^(\*Engine Room Simulator )\d+\.\d+\.\d+/m, `$1${RELEASE.version}`)
    .replace(/^(\| \| (?:Engine Room Simulator application|`tools\/serve\.mjs`)[^|]*\| )\d+\.\d+\.\d+( \|)$/gm, `$1${RELEASE.version}$2`);
  if (!/^\*Engine Room Simulator \d+\.\d+\.\d+/m.test(b)) throw new Error(`${f}: heading with the release not found`);
  for (const [re, to, n] of FIG[f]) {
    const found = (b.match(re) || []).length;
    if (found !== n) throw new Error(`${f}: ${found} instead of ${n} place(s) for ${re}`);
    b = b.replace(re, to);
  }
  if (b !== a) { writeFileSync(u, b); console.log(`release ${RELEASE.version} and its figures stamped in docs/dnv-st-0033/${f}`); }
}

