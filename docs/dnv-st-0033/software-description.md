# Description of Functions Covered by Software

*Engine Room Simulator 1.33.0. Document required by DNV-ST-0033 [1.8.2.5].*

## 1. Software modules and versions

The simulator is one software package with one release number, shown on the *Session & exercises*
page, in every debriefing report, result record and recording file. A station does not hold
separately versioned modules: every station loads the same files from the server.

| Hardware unit | Software | Version |
|---|---|---|
| Trainee and instructor station | Web browser (Chrome, Edge or Firefox, current release) | as installed – record in the equipment list |
| | Engine Room Simulator application (`index.html`, `css/`, `js/`, `ics/`) | 1.33.0 |
| Server | Node.js runtime | 18 or later |
| | `tools/serve.mjs` – file server, classroom relay, results store | 1.33.0 |

The application uses no third-party libraries. Its parts:

| Module | Files | Function |
|---|---|---|
| Simulation kernel | `js/core/sim.js` | Plant state, fixed-step integration, operator command interface, freeze and time factor, snapshot and restore |
| Plant definition | `js/core/plant.js` | Vessel particulars, motors, feeders, telegraph |
| Physical models | `js/models/*.js` | Thirty-three model files, see section 3 |
| Alarm system | `js/core/alarms.js` | 335 alarm points with limits, delays, inhibits and safety actions; channel test; dead-man alarm and unattended-machinery functions |
| Malfunctions | `js/core/faults.js` | Library of 342 malfunctions and their scheduling |
| Exercises | `js/core/scenarios.js` | Exercise definitions, programmed events, scoring |
| Instructor exercises | `js/core/custom.js` | Library of plant conditions, validation and compilation of instructor-defined exercises |
| Recorder | `js/core/recorder.js` | Key frames, action journal, replay, recording files |
| User interface | `js/ui/*.js`, `js/ui/pages/*.js` | Mimic toolkit, 56 pages, pop-up panels, trends, sound |
| Classroom client | `js/ui/net.js` | Station status, instructor commands, messages, results |
| Plant link | `js/ui/link.js` | One plant on several windows and stations: publication of the plant, panels that show and operate it, rights of the roles |
| Initial conditions | `ics/*.json` | Five complete plant states |

The physical models, alarms, malfunctions, exercises and the recorder contain no user-interface
code. They run unchanged in the browser and in the command-line test tools, so the tests exercise
exactly the software the trainee uses.

## 2. Functions of the application software

**Time stepping.** The plant state is advanced in steps of 0.05 s. In real time the kernel runs
20 steps per second; with a time factor of N it runs 20·N steps per second. Freeze stops stepping.
The steps are triggered by a background timer of the browser, so that the plant keeps real time
while its window is covered or minimised.
One step calls the parts in a fixed order: watch-keeping functions and alarms, main engine remote
control, electrical plant, insulation and 24 V DC supply, stand-by automation, compressed air, cooling, lubrication, fuel, steam,
auxiliaries, hull, emissions, inert gas and cargo, main engine, ship; then the malfunction schedule,
the recorder and the exercise assessment.

**State.** The whole plant is one data tree (about 2 500 values) that is saved as text. A snapshot
is this tree; an initial condition is a snapshot produced by running the start-up procedures. The
random numbers used for measurement noise come from a generator whose seed is part of the state, so
a restored plant continues exactly as the original would have.

**Commands.** Every operator and instructor action passes through a small set of commands (motor,
valve, set-point, breaker, telegraph, acknowledge, malfunction…). The commands are logged with
their time in the event log and in the recorder journal.

**Alarms.** Each alarm point compares a model value with its limit after a delay, unless inhibited
(for example low pressure alarms of a stopped engine). An alarm is announced, must be acknowledged,
and clears when the value returns. Points with a safety action request slow-down, shut-down or a
trip.

**Malfunctions.** A malfunction is a number between 0 and 1 in the state that the models read: a
fouling factor, a leak area, a sensor offset, a trip. It can be set at once, at a set time, or by
the programme of an exercise, and removed at any time.

**Exercises and scoring.** An exercise names an initial condition, a briefing, timed events and a
list of objectives. Each objective is a test on the plant state, evaluated continuously: reached
(optionally within a time window) or maintained without violation. Points, penalties and correct
fault reports give the score.

**Instructor-defined exercises.** The Exercise editor produces a definition as plain data: initial
condition, briefing, timed events and objectives picked from a library of plant conditions. Every
definition is validated against the lists of known conditions, malfunctions, motors, alarms and
measured values (texts are stripped of markup, numbers limited) before it is compiled into the same
structure as a built-in exercise. The definition is stored in the plant state, so snapshots,
recordings and stations on the network carry it with them.

**Recording and replay.** Every 10 s of simulated time the recorder stores the plant state, and it
journals every command. Replay restores the stored state before the wanted time and recomputes
forward, issuing the journalled commands at their original times; it re-synchronises on every
stored state. Replay speed is ¼× to 30×. The exercise can be continued from any replayed moment.

**Classroom relay.** Stations report a status summary to the server every two seconds and fetch
instructor commands addressed to them. The server relays messages and stores exercise results. It
keeps no trainee plant: a "view" request makes the trainee station send a snapshot.

**One plant on several screens and stations.** A plant is computed in exactly one browser window,
the plant station. Further windows of the same PC and the stations of a watch team are panels: they
do not step the model. A panel holds a copy of the plant state that the plant station refreshes five
times a second with a frame of the values that have changed (numbers to five significant digits,
new entries of the event log; a complete state at the start and after a lost frame, which the panel
detects from the frame counter). Every action on a panel is sent to the plant station as the same
command a local action would be; the plant station checks the rights of the sender - operator
commands for team members, none for an observer, telegraph orders for the bridge station and the
instructor, malfunctions, environment, time control and initial conditions for the instructor - and
executes it through the command interface, so that it is logged with the role of the sender and
recorded for the replay. Windows of one PC exchange frames and commands directly in the browser;
other stations through the relay, which streams the frames to the members of a team and passes their
commands back in the order sent. Publishing needs a key known only to the plant station, joining the
team code or the instructor PIN, and each command the token issued at joining.

## 3. Mathematical models

Symbols: p pressure, T temperature, ṁ mass flow, Q̇ heat flow, P power, n speed, ω angular speed,
J moment of inertia, V volume, c specific heat. Units are SI with bar, °C, kW, rpm on the displays.

| Model | Method |
|---|---|
| Main engine (`mainengine.js`) | Mean-value two-stroke model. Compressor pressure ratio and efficiency from a map in corrected speed and corrected flow (line of best efficiency, speed lines with their highest point on the surge line, surging with hysteresis and a pulsating pressure rise; the shape of the map is the simulator's own); rotor J·dω/dt = (P_turbine − P_compressor)/ω; scavenge and exhaust receiver pressures from engine through-flow (orifice equation) against choked turbine flow; scavenging purity 1 − e^(−kΛ); combustion efficiency from air excess; dual-cycle indicated efficiency; friction mean pressure; cylinder energy balance giving exhaust temperature and the heat flows to liner, piston cooling oil and jacket water; per-cylinder deviations from injector, exhaust valve, liner and ring condition. Exhaust gas bypass valve round the turbine, open above 78 % load (turbine and bypass as parallel nozzles; the mixed temperature after the turbocharger follows from the share that expands). Humid air: water content from outside temperature and relative humidity, vapour compressed with the air, condensation in the scavenge air cooler down to saturation at scavenge pressure and temperature with the heat of condensation to the cooling water, water mist catcher with drain; carry-over into the cylinders when the catcher is full. Indicated efficiency falls with the air excess and with the relative wall heat loss at low load |
| Fire main (`firemain.js`) | Pump curves H = H0 − aQ² above the sea level, quadratic pipe losses between four nodes, hydrants with hose and nozzle (Q = Cd·A·√(2p/ρ)), relief valve, leak and other users; the chain of nodes is cut into sections by its valves and each fed section is solved exactly every step by bisection on the head at its far end. Emergency fire pump: suction lift from the draught, priming time, NPSH available and required, flow limited where they are equal; casing temperature from the power not delivered as pressure. All coefficients are the simulator's own. |
| Shaft line (`shaft.js`) | Journal bearings of stern tube and intermediate shaft by Petroff's relation with boundary friction below a limit of the bearing number, viscosity by temperature, friction power and heat balance to sea, circulating oil, cooling water and air; thrust bearing with tilting pads loaded by the propeller thrust; stern tube oil pressure from the head of the gravity tank in use against the sea pressure from the draught aft; flow through aft and forward seal, water in the oil (emulsified and settled), sample and drain; wear of the seal by excess pressure; earthing device; torsion meter. Dimensions and limits the simulator's own |
| Hydraulic power supply (`hps.js`) | Oil taken by exhaust valve actuators (per revolution) and fuel boosters (per revolution and fuel index) plus leakage; three engine-driven swash plate pumps turning with the engine, two electric start-up pumps with relief valve; pressure from the balance of oil on the compliance of nitrogen accumulators (p·V^1.4) and oil; set point following the load, feed-forward and PI control of the swash plates; load limiter; start interlock; filter with differential pressure and pump suction pressure; effect of the pressure on injection quantity, combustion and cylinder balance. Arrangement and load with one pump out after the engine maker's project guide, dimensions and settings the simulator's own |
| Indicator diagram (`ui/indicator.js`) | Crank-angle-resolved single-zone cylinder: polytropic compression, Wiebe heat release, expansion; scaled to the maximum pressure and indicated mean pressure of the mean-value model |
| Remote control (`mecontrol.js`) | Start sequence on air with fuel-on speed, starting air consumption, PI speed governor, scavenge-air and torque limiters, load-up programme, barred speed range, control position transfer, slow-down and shut-down logic, start interlocks; telegraph with reply, wrong-way detection (lever, reversing lever or firing direction against the order, at once after an action of the engineers, after 10 s otherwise); remote control failure holds the last speed setting; governor hunting as a sinusoidal disturbance of the fuel rack; at the local stand the fuel lever sets the rack directly, without governor and limiters |
| Shaft, propeller, hull (`ship.js`) | Shaft: J·dω/dt = Q_engine − Q_propeller − Q_friction − Q_shaft generator. Propeller thrust and torque coefficients as functions of advance ratio in four quadrants. Surge: (m + m_added)·dv/dt = T(1 − t) − R; R ∝ v² with factors for weather, fouling, draught and trim (2 % per metre squared away from the best trim of the draught, at most 15 %), plus ice resistance. First-order Nomoto model for heading. Sea state: thrust and torque are multiplied by a wave factor of two components with the period of encounter (7–11 s); in heavy weather the propeller emerges while the stern lifts, earlier at light draught, and the torque falls by up to 40 % (racing) |
| Electrical plant (`electrical.js`) | Per generating set the swing equation 2H·dn/dt = (p_mech − p_el)/n; governor with droop, fuel-rack lag and charge-air limit; voltage regulator with reactive droop; phase angle between incoming set and bus θ = ∫2πΔf dt for the synchroscope; consequences of closing out of synchronism; reverse power, over-current, under-frequency and under-voltage protection; preferential trips in two stages; power management with load-dependent start and stop, priority, three load-sharing modes; sequential restart of motors after black-out; emergency generator and shore connection. Mechanical and pumping losses of 12 % of the rating, so that a set without fuel motors and is tripped by reverse power. Protection relay per breaker with adjustable settings: inverse-time overcurrent t = 0.44·T_set/((I/I_p)² − 1), integrated so that a varying current trips correctly, definite short-time element, reverse power, under-voltage and under-frequency with definite times; relay test by secondary injection with the breaker in the TEST position. Three synchronising lamps from the phase angle |
| Insulation and control supply (`insul.js`) | Unearthed 450 V and 220 V systems. Every motor, feeder, lighting panel and generator winding has an insulation resistance to earth R(T) = R₄₀·0.5^((T − 40)/10), with the winding temperature T from a first-order heating model; an earth fault is a resistance of 4 MΩ (beginning) to 1 kΩ (dead earth) in parallel. Each insulation monitor reads everything connected to its bars, 1/R = Σ 1/R_i – a motor only while its contactor is closed – and drives the alarm and the three earth lamps. Insulation tester: allowed only on an isolated circuit, reading with charge absorption R(t) = R·(1 − 0.45·e^(−t/18)) for sound insulation, one-minute value recorded; a generator tested with the regulator connected loses the regulator. 24 V DC: battery sized for 30 minutes of the control load, voltage from the state of charge, charger with boost and float current, earth fault monitor; with the battery flat the remote control of the main engine holds its last order and the power management stops |
| Shaft and turbo generator (`pto.js`) | Shaft generator with converter: capacity proportional to shaft speed between 72 and 86 rpm, P_shaft = P_el/η. Condensing turbine: steam flow = idle flow + specific steam consumption × P_el, taken from the steam header; condenser pressure from vacuum pump, sea temperature and load; casing warm-up; trips |
| Cooling (`cooling.js`) | Centrifugal pump curves p = p₀(1 − (Q/Q_max)²) against quadratic system curves; two central plate coolers in parallel, each with k·A from the film coefficients of both sides and a fouling layer in series, effectiveness–NTU in counter-flow (parallel flow while back-flushed), sea water divided by the resistances of the coolers; sea chests with strainers, air drawn through the high chest by draught and weather; mixing three-way valves with PI temperature control, the LT valve with a handwheel; thermal masses of engine and circuits |
| Lubrication (`lube.js`) | System resistance, viscosity–temperature relation, cooler, bearing and piston-cooling heat pick-up, cylinder oil feed, stern tube, purifier |
| Main lubricating oil system (`losys.js`) | Screw pumps: swept flow less a leakage proportional to pressure and to the inverse root of the viscosity, larger with wear; working point against the system by bisection, relief valve. Automatic filter: differential pressure with flow, viscosity and fouling; cycles started by differential pressure, timer or by hand, needing control air and the flushing drive; removable and sticking dirt, dirt load with the insolubles of the oil; by-pass filter. Oil charge with thermal expansion, oil in circulation with filling and draining times, level in the sump tank. Oil mist in six compartments from main bearings, crosshead bearings and liner blow-by, with a spread to the other compartments; growth of a hot crosshead bearing with the square of the speed; detector failure; ignition of the mist and lifting of the crankcase relief valves |
| Fuel (`fuel.js`) | Tank volume and heat balances with heating coils, thermal expansion of the heated oil; transfer; density at 15 °C of the fuel carried from the delivery through the tanks; cat fines (aluminium + silicon) as a concentration carried through bunker, settling and service tanks, the circulation loop and the engine, removed by the purifiers with an efficiency that falls with the throughput and the oil temperature; pressurised supply and circulation with mixing tank; viscosity from the Walther (ASTM D341) relation with PI viscosity control on the heater; change-over as a gradual mixing process while the circulation loop is flushed by consumption |
| Fuel separators (`separator.js`) | Two disc-stack purifiers: bowl speed through a friction clutch (run-up, run-down, dip at a discharge); control unit (close, seal, separate, displacement water, discharge) with its interlocks on speed, operating water and a lost seal; interface between oil and water from ρw(ri² − rw²) = ρo(ri² − ro²) + 2Δp/ω² with the gravity disc fitted, densities at the feed temperature and the pressure drop through the disc stack; seal lost beyond the top disc, water carried over inside the disc stack; part of cat fines and water caught after Stokes' law for a distribution of sizes, as a function of throughput, viscosity, density difference, bowl speed and free area of the disc stack; sludge space, fouling, vibration; feed heater with its heat balance |
| Compressed air (`air.js`) | Receivers as ideal-gas volumes: dp/dt = ṁRT/V; pressure-switch automation of the compressors (lead / lag); water collecting in the receivers and their drain valves; consumption by engine starts, control air and leakage; control air reducing station, dew point from the expansion and the drier |
| Starting air compressors (`compressor.js`) | Two-stage piston compressors: mass flow of each stage from swept volume, speed and the volumetric efficiency of a cylinder with clearance, ηv = 1 − c((p2/p1)^(1/n) − 1); pressure between the stages from the mass balance of the intercooler volume; polytropic temperatures and work; intercooler and aftercooler with an effectiveness on the LT water (fouling, loss of water), heat to the LT circuit; unloaded start, automatic drains, relief valves after both stages, non-return valve; water separated after each cooler, held in the separators, drained or carried over; lubricating oil pressure; trips on air temperature and oil pressure; eight malfunctions per machine |
| Steam (`steam.js`) | Drum mass and energy balance at saturation; burner management sequence (purge, ignition, flame supervision, trips); firing rate under PI pressure control through a fuel valve servomotor of limited speed; heat to the water from the combustion model; exhaust gas economiser with soot fouling; consumers as heat demands; dump condenser; continuous blow-down as a mass flow from the drum; hotwell with make-up and drain; heat transfer of the boiler reduced by scale |
| Boiler water level and feed (`feedwater.js`) | Level from the volume below the surface: water at the density of saturated water (fitted to steam table values) and steam bubbles with a first-order rise time, their source being the steam leaving less what the feed condenses, flashing counted half; remote level through a transmitter with lag and error, low-low level switch and gauge glass on the drum itself; gauge glass with steam, water and drain cock and choked passages; PI level control with the change of steam flow added for two element control; feed pumps p = p₀(1 − (q/q_max)²) through a valve q = K_v·u·√Δp against the drum pressure, solved in closed form; net positive suction head from hotwell level and vapour pressure, loss of pump pressure below the required head; hotwell temperature from a heat balance of condensate, make-up, live steam from leaking traps and loss |
| Boiler combustion (`boiler.js`) | Air ratio from the air delivered (linkage characteristic with more excess air at low fire, trim, damper, air density) and the fuel burnt; dry flue gas oxygen and carbon dioxide from the air ratio; CO, smoke number and unburnt fuel as functions of air ratio and atomisation; atomisation from the fuel viscosity at the burner (fuel heater with set point, content of the fuel line on change-over) and atomiser wear; furnace and tubes as one heat exchanger (adiabatic flame temperature, effectiveness with UA ∝ ṁ^0.6, reduced by soot, tube fouling and scale) giving the heat to the water, the uptake temperature and the efficiency from stack loss and unburnt; soot growth with fuel and smoke; flame failure by fuel too cold, no air or flame blown off; three malfunctions of its own, two shared with the steam plant |
| Fresh water generator (`fwg.js`) | Single-stage vacuum evaporator: brine as one mass with energy, water and salt balance; shell pressure = vapour pressure of the brine (with boiling point elevation) + partial pressure of air from leakage against the ejector; heater on the jacket water and condenser on sea water by effectiveness–NTU, the condenser derated by air and by distillate standing in it; evaporation = condenser duty / latent heat; throttled cooling water; feed by setting, brine by overflow and ejector capacity; carry-over ∝ (vapour velocity)² × brine salinity, more with a flooded shell or a damaged demister; salinometer with dump; hotwell and distillate pump; scale growth with temperature and concentration, reduced by dosing; seven malfunctions |
| Steering gear (`steering.js`) | Torque of the water on the rudder stock from the normal force (speed at the rudder from wake and propeller race) and its lever, ahead and astern; four rams on a Rapson slide; variable delivery pumps under follow-up control with dead band, or by push buttons at the gear; rudder speed from the oil delivered into the rams in service; pressure from the torque asked for, relief valves, a rudder that yields when overloaded and trails when no oil is behind the rams; two tanks, leaks, low-low level isolation into two systems, level switch stop, by-pass of a stopped system; storage tank and hand pump; air in the oil and venting; feedback transmitter error; oil temperature from idle, throttling and relief losses; return filter; motor load; deviation alarm for a rudder that is not on its way to the order; clock of the 35°–30° swing; seven malfunctions |
| Auxiliaries (`aux.js`) | Bilge wells and 15 ppm separator with oil content monitor; sewage plant; incinerator; fire detection, fire main, water mist, CO₂ |
| Air conditioning (`hvac.js`) | Humid air by temperature and water content; mixing of fresh and return air; cooling coil with surface temperature and bypass factor, condensation below the dew point; steam heating coil and humidifier; R134a plant with evaporating and condensing temperature from the heat balances of evaporator and condenser, capacity steps, pressure switches; accommodation with heat through its boundaries, internal heat and moisture |
| Domestic fresh water (`domestic.js`) | Hydrophore: air cushion as pressure × volume (Boyle), water volume balance, pressure switches for duty and stand-by pump, pump curves, safety valve, air charging and venting; consumption over the day; calorifier heat balance with thermostatic steam valve, electric heater and circulating main; UV intensity over the lamp hours; pH of the tank water from the mineraliser |
| Provision refrigeration (`provision.js`) | Three rooms as heat capacities with transmission, door openings over the day, heat of new stores and the heat taken by the coil; thermostats with solenoid valves; coil capacity reduced by frost, frost growth and defrosting by the clock with electric heaters; vegetable coil behind a back pressure regulator; common suction pressure from the balance of evaporated and pumped refrigerant; two compressors (capacity from suction pressure and pressure ratio, power from a fixed share of the Carnot performance) with lead / lag selection, pump-down control by the low pressure switch, restart delay and high pressure trip; condenser on LT water with its heat balance; refrigerant charge with leak, sight glass and superheat; record of the room temperatures of 24 hours |
| Hull, ballast, bunkers, deck (`hull.js`) | Tank volume balances; ballast pump flow divided between open tanks; treatment plant with filter loading, back-flush and UV intensity; draught from tonnes per centimetre, trim from longitudinal moment and MCT, heel from transverse moment and GM; bunker delivery with line pressure, overflow and spill; deck hydraulic power pack: pressure against the demand of mooring or anchoring, oil temperature and tank level |
| Voyage and energy efficiency (`voyage.js`) | Fuel counted at every consumer by grade (main engine blend, diesel generators, boiler, inert gas generator, incinerator, emergency generator); CO2 = 3.114 t/t heavy fuel oil, 3.206 t/t diesel oil. EEOI = CO2 / (cargo × distance); AER = CO2 / (deadweight × distance) against the required value (1 − Z)·5247·DWT^−0.610 of the year, rating at 0.82 / 0.93 / 1.08 / 1.28 of it. Clean-ship reference: steady state of the hull and propeller equations at the present draught and best trim, in closed form (advance ratio from a quadratic, power ∝ n³); speed loss and power excess from 30 s means at steady speed. Passage plan: required speed from distance and time, fuel from the reference curve raised by the measured power excess and the shop-trial consumption curve corrected by the present deviation. Voyage reports hold the differences of the passage counters between two reports |
| Maintenance (`maint.js`) | Running hours integrated for every machine in service. A job is a quantity of work [h] done by a working party at the work rate set by the instructor. Its permit is a list of logical conditions on the plant state, tested before the start and every second during the work. A finished job multiplies the severity of the malfunctions it covers by (1 − effectiveness): 1 for an overhaul, 0.3 to 0.6 for cleaning in service, one half for each of two units sharing a defect. The physical effect follows from the plant models, which read the same severities |
| Water and oil condition (`chem.js`) | Dissolved matter in the boiler water by mass balance, M·dC/dt = ṁf·(Cf − C) + ṁs·C: chlorides, P-alkalinity, phosphate; sea water from a leaking condenser tube enters the hotwell with 19 000 mg/kg of chloride and uses up phosphate and alkalinity in proportion to its hardness, the excess forming scale. Oxygen of the feed from the hotwell temperature, scavenger dosed in proportion to the feed with a first-order decay of the reserve. Nitrite, chlorides and pH of the two cooling circuits with dilution by make-up and consumption by combustion gas. Insolubles of the system oil as a balance of generation and removal by the purifier. Wear of fuel pumps and liners in proportion to the cat fines above 15 mg/kg at the engine, on a training time scale. Laboratory tests return the model values after three minutes with a reading error of ± 2 % (from the seeded random sequence, so that a replay gives the same reading) and the resolution of a test kit. The limits shown are typical values, not those of a particular chemical supplier |
| Oil Record Book (`orb.js`) | Operations are found from the increments of flow counters of the plant models (bilge pump, overboard line of the 15 ppm equipment, sludge dosing of the incinerator, sludge pump to shore, bunker line by grade, spill); an operation ends when its counter has not moved for two minutes and is stored with times, quantity, quantity retained and position (dead reckoning from the speed through the water on a fixed course, track point every five minutes). Entries are data records with fixed fields; the comparison pairs each operation with the nearest entry of its kind and tests times (± 10 min) and quantities (± 10 % or a small absolute amount). The book cannot be edited: entries are added or struck through |
| Emissions and exhaust gas cleaning (`emission.js`) | SO₂/CO₂ ratio = 43.3 × fuel sulphur of the blend at the engine; CO₂ from fuel and gas flow; specific NOx from load, scavenge temperature and combustion. Scrubber: removal 1 − e^(−NTU), NTU proportional to wash water / gas ratio, alkalinity and nozzle condition; discharge pH from SO₂ absorbed per m³; closed loop with process water pH balance and alkali dosing; gas-side pressure drop added to the engine back pressure; dry-running protection. SCR: reactor as a thermal mass before the turbine (lowers turbine inlet temperature while warming), conversion = min(dosing ratio, catalyst efficiency by temperature and fouling), ammonia slip from the surplus, PI control of dosing on measured NOx, release at 310 °C |
| Inert gas and cargo (`inertgas.js`) | Oil-fired generator with burner sequence (purge, ignition, flame supervision, post-purge) and shut-downs; oxygen in the dry gas O₂ = 21(λ − 1)/λ with the air excess λ from the ratio controller, the operator's trim and the capacity; gas temperature from the sea water flow through chamber jacket and scrubbing tower; delivery to deck only below the oxygen limit, otherwise to the vent; PI pressure control of the deck main; deck water seal level from supply and carry-over. Cargo tanks as one gas volume: dp/dt = p₀(Q_gas − Q_cargo − Q_leak + Q_P/V)/V_ullage, oxygen from the mixing balance of delivered gas and air drawn in through the vacuum valves. Discharge rate limited by the running hydraulic power packs, pumps stopped at low-low tank pressure; cargo on board changes the draught |

## 4. Tools for set-up and configuration

| Tool | Purpose |
|---|---|
| `node tools/serve.mjs <port> --pin <PIN>` | Start server and classroom relay |
| `npm run ics` | Regenerate the initial conditions by running the start-up procedures on the models |
| `npm run guide`, `npm run docs` | Regenerate the instructor guide and the certification documents from the definitions |
| `npm run bundle` | Write the standalone file `dist/engine-room-simulator.html`: program, style sheet and initial conditions in one file that opens from disk without a server (classroom functions not included) |
| `npm test` | Complete automatic verification (section 5) |
| `npm run dnv` | Run the functional test programme and write the test report |

Exercises, alarm limits and malfunctions are configured in the three definition files named in
section 1. A changed definition is a new software release: the release number is raised, the change
is entered in `CHANGELOG.md`, and the tests are run again.

## 5. Verification of the software

`npm test` runs without a browser: consistency of every tag used by the pages; cold start from dead
ship to full away by operator commands only, checked at every stage; large transients (crash astern, black-out recovery, synchronising, load step); every state-dependent
malfunction (among them the inert gas plant and the engine in a seaway); insulation monitoring, insulation tester, protection relays, 24 V DC supply and the test facilities; all 26 exercises with an idle trainee (must fail) and a scripted expert (must reach
100 %); manual synchronising and local engine control; design requirements from SOLAS and class
rules; determinism of replay; instructor-defined exercises (every library condition on every initial
condition, scoring, rejection of malformed definitions); maintenance (permits in every initial condition, running hours, broken permit, effect of repairs on the plant, securing and return to service of the main engine); water treatment and fuel cleanliness (chloride balance, blow-down, dosing, sea water in the condensate and its repair, oxygen and scavenger, cooling water inhibitor, insolubles, cat fines through the purifiers and their wear, laboratory tests, older snapshots); the Oil Record Book (operations found at sea and in port, missing, wrong and false entries, striking through, positions, midnight); voyage and energy efficiency (required carbon intensity and ratings, fuel account against the tank contents, clean-ship reference, fouled hull and rough propeller, trim, reports, passage plan); the plant link (complete and changed-value frames, equality of the panel state with the plant, repair after a lost frame, commands and the rights of every role) and the watch team relay (codes, keys, tokens, order of commands, removal, closing); main engine figures at full speed against typical values of a real engine and against the stored shop-trial curves; the main engine at four loads and three ambient conditions against the performance data published by the engine maker, and the auxiliary systems against the maker's list of capacities (`tools/reference.mjs`, `docs/reference-data.md`); cylinder lubrication (feed rate rule, two oil grades and their change-over, drain oil analysis, lubricator defect; `tools/cyloil.mjs`); the guided procedures (every step evaluated on every initial condition and met when the scripted watch-keeper has done the work; `tools/guided.mjs`); and the 31 tests of the functional test programme. Every one of these programmes ends with an error if a check fails. `npm run e2e`
opens every page in a browser and exercises the classroom network, a second screen of a station and a watch team with an engine room and a bridge station.

Main engine performance along the propeller curve (power, specific fuel consumption, pressures,
temperatures, heat balance) is printed by `node tools/shoptest.mjs`; with `--write` it stores the curves used as reference by the
*Load diagram & performance* page (to be repeated after any change to the engine model).
