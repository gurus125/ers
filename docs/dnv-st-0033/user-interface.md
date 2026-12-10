# Description of the User Interface

*Engine Room Simulator 1.37.0 (2026-12-10) · MT TRAINING STAR · two-stroke diesel product tanker*
*Generated from the simulator definitions by `node tools/docs.mjs` – do not edit by hand.*

Document required by DNV-ST-0033 [1.8.2.3].

## General arrangement

The simulator runs in a web browser. A station (trainee or instructor) is one PC with one or several monitors: the
first browser window runs the plant, and the ⧉ button of the top bar opens further windows that show and operate
the same plant, one for each monitor. Several stations can be joined into a watch team that operates one plant
together. All operation is by mouse or touch.

| Area of the screen | Function |
|---|---|
| Top bar | Ship time and exercise time, plant state (RUN / FREEZE, time factor), alarm counter with acknowledge and horn silence, replay button, button for a further window, panel dimmer, zoom, sound on/off and volume; a tag next to the title names the plant shown when the window is a further screen or a station of a watch team |
| Navigation column | The 60 pages in 5 groups; a badge on a page shows alarms standing in that system |
| Page | Mimic diagram or panel. Pumps, fans, valves, breakers and controllers are operated by clicking the symbol; values are shown next to the measuring point; colours follow the state (running green, tripped red flashing, stand-by amber) |
| Alarm line | Latest alarm with tag and time, always visible |
| Replay bar | Shown in replay mode: start, previous / next action, play / pause, time slider, speed ¼× … 30×, resume from here, save and open recording, exit |

Emulated panels can be dimmed from 100 % to 20 % with the dimmer in the top bar (night training). The alarm horn,
engine sound, telegraph bell and breaker sounds are synthesised in the browser and can be switched off.

**Trainee (kiosk) mode.** Opening the address with `?kiosk=1` hides the instructor station and the malfunction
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


### Training

| Page | Content and controls |
|---|---|
| Session & exercises | Release identification, initial conditions, exercise list with briefing, start of an exercise, snapshots (save / load to file), time factor and freeze. |
| Guided procedures |  |
| Assessment | Objectives of the running exercise with their state and time of achievement, score, penalties, fault report form for diagnosed malfunctions, printable debriefing report, replay. |
| Instructor station | Instructor only. Malfunction library with severity, immediate or timed activation, list of active and armed malfunctions; environment (sea and air temperature, weather, ice, deck and hotel load); bridge orders; deck operation, cargo condition and cargo discharge rate; replay. |
| Classroom network | Stations of the classroom with exercise, score, alarms and plant state; sending of initial conditions, exercises, malfunctions, orders, freeze and time factor to selected stations; view of a trainee plant and live access to it for the instructor; watch team: one plant opened with a team code and operated from several stations with roles (control room, engine room, switchboard, bridge, observer), list and removal of members; two-way text communication; exercise results of all stations with CSV download. |
| Exercise editor | Instructor only. Builds exercises without programming: initial condition, time allowed, briefing and guidance; programme of timed events (malfunction on / off with severity, telegraph order, bridge message, change of environment); objectives chosen from a library of plant conditions with points and scoring rule (reached, reached within a time, kept throughout); malfunctions to be diagnosed. Exercises are kept on the PC, saved to and opened from files, started locally or on trainee stations. |
| Navigation bridge | Instructor, or the bridge station of a watch team. Bridge end of the propulsion plant: engine telegraph with the reply of the engineers, sub-telegraph (stand by, full away, finished with engines), bridge panel of the remote control (control position, request for bridge control, emergency stop, slow-down cancel, cancel limiters, status lamps, wrong-way and remote control failure warnings), shaft speed, speed log and distance, steering stand (hand steering and autopilot, rudder angle, heading, rate of turn, steering gear pumps), calls to the engine room and the group alarm panel of the engine room. |

### Propulsion

| Page | Content and controls |
|---|---|
| Plant overview | Mimic of the whole plant with the key parameters of every system, ship speed, weather and ice, navigation to the system pages. |
| ME control console | Main engine remote control console: telegraph, control position (bridge / control room / local), start, stop, speed setting, limiters, load programme, slow-down and shut-down panel with reset and cancel, emergency stop; start interlocks; local (emergency) control stand with reversing lever, start air, fuel lever, emergency telegraph repeater and fuel cut-out per cylinder. |
| Cylinders & indicator | Per-cylinder exhaust, cooling and piston-cooling temperatures, maximum and compression pressure, indicator diagram (p–V and p–α) with mean indicated pressure and power. |
| Turbocharger & air | Turbocharger speed, compressor map with operating point, scavenge air cooler, auxiliary blowers, exhaust receiver, economiser. |
| Hydraulic power supply | Hydraulic power supply of the main engine: oil from the lubricating oil system through the automatic or the redundant filter, three engine-driven pumps with their swash plate strokes, two electric start-up pumps (AUTO / MANUAL, duty selection), safety and accumulator block with pressure and set point, the six hydraulic cylinder units with their inlet valves, leakage lamps and exhaust temperatures; pressure over one revolution, and the oil taken by the engine against what the pumps in service can deliver, with the load that can be carried. |
| Shaft line & stern tube | Shaft line seen from starboard: propeller, aft seal, stern tube with aft and forward bearing, HIGH and LOW gravity tank with their valves and top-up, circulating pump, forward seal with its tank, intermediate shaft bearing with oil level and cooling water valve, earthing device with the potential between shaft and hull, torsion meter (torque, power, speed, thrust), thrust bearing with pad temperature and pad pressure; the sea drawn at the draught aft. Stern tube oil and aft seal: gauge of the oil pressure above the sea, flow through the seal in either direction, oil lost and topped up, sample and drain, and a chart of the pressures of sea and gravity tanks over the draught. Bearings: pressure, friction coefficient, friction power and temperature of the four bearings, friction of the shaft line, and the friction coefficient over the bearing number with the working points of the journal bearings. |
| Turbocharger compressor map | Compressor map of the turbocharger in corrected flow and pressure ratio: lines of constant speed marked in rev/min, surge line with the region beyond it shaded, line of best efficiency, the clean line at the measured speed, the working point with its track (red while surging). Readings and the clean map: turbocharger speed, air before the compressor and filter pressure drop, corrected speed and flow, pressure ratio measured and by the clean map, pressure rise against the map, efficiency from the temperatures, air temperature after the compressor, flow above the surge line, surge cycles counted; lamps for surging, auxiliary blowers and turbine bypass. Strip chart of the scavenge air pressure over the last 60 seconds. Notes on what moves the working point. |
| Load diagram & performance | Engine load diagram (propeller curves at trial and through MCR, limits for continuous operation, barred speed range) with the live operating point and its track; performance monitoring table: eleven readings compared with the shop-trial reference at equal power, deviation with tolerance colouring and guidance for diagnosis. |
| Voyage & energy efficiency | Fuel and carbon account of the whole ship: consumption by consumer and grade, carbon dioxide, fuel per mile, fuel cost at adjustable bunker prices, heat balance of the main engine and efficiency of the whole plant; carbon intensity (AER against the required CII of the year with rating A to E, EEOI) now and for the passage; passage counters and tank contents; just-in-time arrival (distance to go, required arrival, required speed and revolutions, fuel at the present and at the required speed); hull and propeller against the clean-ship curve (power excess, speed loss, slip); draught, trim, best trim and the cost of the present trim; departure, noon and arrival report buttons. |

### Electrical

| Page | Content and controls |
|---|---|
| Main switchboard | Main switchboard 450 V: three diesel generator panels (engine start/stop, breaker, governor and voltage trim, kW, kVAr, A, Hz, V), synchronising panel with synchroscope and three synchronising lamps, bus tie, consumer groups with preferential trips, power management (auto / priority / load-sharing mode / minimum sets), shaft and turbo generator lamps, shore connection. |
| Emergency & distribution | Emergency switchboard, emergency generator (auto / manual / test), 220 V and 24 V DC distribution, battery charger, all motor starters with local start/stop and stand-by selection. |
| Shaft & turbo generator | Shaft generator section (converter, breaker, load mode and set-point, capacity against shaft speed) and turbo generator section (vacuum pump, LO pump, steam stop valve, drains, roll-up, breaker, pressure or load control). |
| Generator engines (local) | Local panels of the three generator engines: control position LOCAL / REMOTE, START, STOP, EMERGENCY STOP and RESET at the engine, starting air stop valve, pre-lubricating pump, status line that names what blocks a start, engine readings and the exhaust temperature of each cylinder against the mean with the deviation alarm limit. |
| Insulation & protection | Insulation monitors of the 450 V, 220 V and 24 V DC systems with earth lamps, feeder and lighting panel breakers for tracing an earth fault; portable insulation tester with isolation and lock-off of the circuit under test (motors, feeders, generator stator and rotor, AVR disconnection); generator protection relays with their settings (overcurrent, short-circuit, reverse power, under-voltage, under-frequency, preferential trip) and secondary injection test with the breaker in the TEST position; 24 V DC supply with charger and battery, supply test; four-quadrant power factor meter. |

### Systems

| Page | Content and controls |
|---|---|
| SW & LT cooling | Sea water pumps, sea chests, central coolers, LT fresh water circuit with three-way valve controller, consumers. |
| Central coolers & sea water | Sea chests drawn at their heights against the present draught with the water above the high chest and what the weather needs, suction valves, strainer differential pressure, the two sea water pumps and a lamp for air being drawn; chart of the pump curve for one and two pumps with the present resistance of the system and the working point. Each central cooler with its valves on both sides, LT water in and out, sea water in and out, both flows and pressure drops, heat, logarithmic mean temperature difference, k·A measured and clean at the same flows with the share of the clean value as a bar, and a button for back-flushing. Chart of the temperatures of both waters along the plates of both coolers. Temperature control valve: LT supply temperature and set point, controller output and valve position, temperature after the coolers, heat to the sea, handwheel with buttons for more and less. |
| Jacket water & FWG | Jacket (HT) cooling water circuit with preheater and controller; the main controls and readings of the fresh water generator, with a button to its own page. |
| Jacket water: tank, pressure & gas | Expansion tank with level marks (low and high alarm, the level a cold system should show), make-up valve, water in the system in kg and water lost; records of the level and of the mean water temperature over the last 30 minutes, which move together in a tight system. Elevation sketch from the pumps to the cylinder covers and the tank with the static pressure, the pressure the pumps add, the pressure at the engine inlet and at the covers, the boiling point there and the margin to it as a bar; lamps for steam and for air in the covers. Cooling water outlet temperature of each cylinder with a button to cut out its fuel. Deaerating tank with the gas alarm, the gas leaving it and a record of the inlet pressure over the last five minutes that shows the swing; vent cocks of the covers with what comes out of them. |
| Lubricating oil | Main LO pumps, cooler and filter with controller, bearing and piston cooling temperatures, cylinder lubrication, stern tube system, LO purifier. |
| LO filter, pumps & crankcase | Automatic back-flushing filter drawn with its candles (the group being flushed lights up), sludge outlet and by-pass filter; differential pressure, cycles in the last hour, cycle counter, time since the last cycle, control air, engine inlet pressure, what started the last cycle; buttons AUTO / MANUAL, BACK-FLUSH NOW, AUTOMATIC FILTER / BY-PASS FILTER; lamps for back-flushing and flushing failure; record of the differential pressure over the last 30 minutes with the starting pressure and the alarm. Pumps: chart of the pumps running at the viscosity of the oil against the resistance of the system, with the relief valve and the working point; discharge pressure, flow, viscosity and leakage of pump 1. Sump tank with the oil in the tank, the oil in engine and pipes and the oil charge; filling valve. Crankcase: oil mist of the six compartments as bars with the alarm mark, main bearing temperatures beside them, detector reading, rise above the average, thrust bearing, lamps for the detector and the slow-down; what to do on an oil mist alarm. |
| Fuel oil service | Supply and circulating pumps, mixing tank, heaters with viscosity controller, HFO / MDO change-over, fuel to main engine and generators. |
| Fuel module: pressures & venting box | The supply and circulation module as a flow diagram: source, the two supply pumps with the pressure control valve and what it returns, automatic filter, flow meter with its by-pass valve, venting box with the gas in it, the deaerating valve and the vent cock, the two circulating pumps, heaters No.1 and No.2 with their selection, viscosity meter, cooler with its by-pass, duplex fine filter with the selection of the chamber, the engine and the overflow valve with the return line; pressure, differential pressure, temperature and flow at each component. Below: the pressures round the module as a profile from the tank to the return line, with the pressure below which gas forms in the return oil; consumption, circulation, circulation factor, leakage of the pumps, heater output; lamps for the relief valve of the circulating pump, gas at its suction and a blowing deaerating valve; record of the pressure in the venting box and at the engine over the last five minutes. |
| Starting air at the engine: valves & slow turning | Starting air at the main engine: main starting valve and slow turning valve, the six cylinder units with starting valve, branch pipe (temperature) and bursting disc, the pistons at their present position with any water standing on them, the indicator cocks; the crank position on a flywheel scale with the cylinders in their air period ahead and astern; lamps of the start sequence (slow turning, starting air, fuel, start failure, slow turning failure, slow turning due, turning gear, engine held), switches for slow turning cancelled, indicator cocks and turning gear; record of speed and starting air pressure over two minutes. |
| Fuel transfer & purifiers | Bunker, settling and service tanks with heating, transfer pumps, two HFO purifiers and one MDO purifier, overflow and sludge tanks. |
| Fuel separators | Fuel separators: for each of the two heavy fuel purifiers the feed line with heater, feed valve and motor, the step of the control unit with lamps for bowl closed, water seal, oil to the bowl and alarm; a picture of the bowl along its radius with oil, water, sludge, the interface between them and the gravity disc fitted; bowl speed, motor load, vibration, feed temperature, throughput, clean oil pressure, interface radius, cat fines and water after the purifier, part of the cat fines caught, filling of the sludge space and time to the next discharge; DISCHARGE NOW and RESET ALARM; selection of the gravity disc for the job. Fuel in the settling tank with its density, throughput, feed temperature and discharge interval settings, steam valve, operating water pressure, the disc named for the fuel; chart of the interface against the feed temperature for both purifiers. |
| Compressed air | Two starting air compressors, emergency compressor, receivers with their drain valves, control air with reducing station and drier (dew point). |
| Starting air compressors | Starting air compressors: for each of the two machines the way of the air through suction filter, first stage, intercooler, second stage, aftercooler, the two separators with their drains and the non-return valve; AUTO and LEAD, lamps for loaded, drains open and the relief valves, the cause of a trip and its reset; pressures and temperatures after each stage and each cooler, free air delivered, volumetric efficiency, shaft power, motor load, lubricating oil pressure, cooling water outlet and condensate drained; the indicator diagrams of both cylinders of the machine selected, with the compression in one stage for comparison; receiver pressures and drain valves, water in the intake air and the dew point of the control air. |
| Steam plant | Oil-fired auxiliary boiler with burner management (purge, ignition, flame, trips), exhaust gas economiser with circulating pumps, feed pumps, hot well, level and pressure control, steam consumers, dump condenser. |
| Boiler combustion | Boiler combustion: burner switch, AUTO and reset, firing rate by hand; the boiler with furnace, flame (its colour follows the air), smoke tubes and uptake with smoke at the funnel; fuel line with pump, heater (switch, set point, temperature and viscosity at the burner) and fuel valve; air with fan, damper, air flow, air setting (trim) and air ratio; flue gas readings (oxygen, carbon dioxide, carbon monoxide, smoke number, uptake temperature, soot, excess air); combustion diagram over the air ratio with the curves of oxygen, carbon dioxide, CO, smoke and efficiency for the present firing rate and the line of the flame now; bar and figures of where the fuel heat goes. |
| Boiler water level & feed | Gauge glass beside the boiler drum with its steam cock, water cock and drain cock as buttons, the marks for normal level, the alarms and the burner trip, what blows from the drain, and the remote level as a bar next to it; lamp of the low-low level switch; instructions for blowing the glass down. Level control: remote level, set point, controller output and feed valve position, steam and feed flow, selection of two element or single element control, and two charts of the last ten minutes (remote level and gauge glass; steam and feed flow). Feed pumps: chart of the pump curve with the drum pressure, the curve of the feed valve as it stands and the working point. Hotwell with level and temperature, the two feed pumps, feed regulating valve and feed check valve, feed pressure, oxygen in the feed water, condensate return and make-up, suction head available and required, lamps for cavitation and vapour at the vent. |
| Exhaust gas economiser: soot & circulation | Exhaust gas economiser: gas side with casing and tube rows (glowing in a fire), gas inlet and outlet temperature, gas flow and velocity, pressure loss beside that of the clean boiler at the same flow, heat recovered; dry and oily soot on bars, deposit surface and ignition temperature, soot blow push-button, lamps for gas outlet hotter than inlet, soot blowing and tubes dry; water side with boiler drum, the two circulating pumps, isolating valve, circulation flow, steam made, circulation ratio, wetted share and tube temperature, feed water against steam flow; record of gas temperatures and pressure loss over ten minutes. |
| Water treatment & laboratory | Sampling and testing of boiler water, condensate, jacket and LT cooling water, system oil and fuel with the results against the recommended limits; boiler water dosing (alkalinity, phosphate, oxygen scavenger pump), blow-down valve; inhibitor dosing of the cooling circuits; test log with export. |
| Bilge & OWS | Bilge wells, bilge holding tank, 15 ppm oily water separator with oil content monitor and three-way valve, bilge and sludge pumps, emergency bilge suction. |
| Oil Record Book | Oil Record Book, Part I: soundings and counters of sludge tank, bilge holding tank, separator, incinerator and bunkers with the ship's time and position; entry form by code letter and item number; the book with struck-through entries and export; for the instructor the comparison of the entries with the operations found by the plant. |
| Steering gear | Steering gear: rudder angle and order with the clock of the swing test; the four rams on the tiller with the pressure on each side, the isolating valves (common or divided), relief valve lamp, the two power units with their tanks; control from the bridge or at the gear with push buttons, ram vents, filling from the storage tank; chart of the torque of the water on the rudder stock at the present speed against what four and two rams can give; oil levels, temperature, filter and pump power. |
| Sewage & incinerator | Sewage treatment plant (aeration, chlorination, discharge) and sludge / garbage incinerator. |
| Ballast & water treatment | Six ballast tanks, two pumps, sea suction, overboard and tank valves, treatment plant (filter with back-flush, UV reactor, by-pass), draught, trim and heel. |
| Bunkering & deck machinery | Bunker station (manifold connection, grade, agreed rate, tank valves, line pressure, overflow), deck hydraulic power pack for mooring winches and windlass. |
| Inert gas & cargo discharge | Oil-fired inert gas generator (burner sequence, capacity and air / fuel ratio, oxygen content, scrubbing tower with sea water), automatic venting above the oxygen limit, pressure controller, deck water seal with normal and emergency supply, cargo tank pressure and atmosphere, cargo discharge with hydraulic power packs and the electrical load they take; test switches for the alarms and shut-downs, oxygen analyser with sample, zero and span gas. |
| Exhaust gas cleaning | Exhaust path with SCR reactor and scrubber; SCR engage / by-pass, urea dosing unit with NOx set-point, soot blowing; scrubber damper, open / closed loop, wash water pumps and valves, alkali dosing, process and holding tanks; discharge monitoring (pH, PAH, turbidity); continuous emission monitoring with the limits of the sea area. |
| Fire & refrigeration | Fire detection zones, fire and emergency fire pumps, fire main, local water mist system, CO₂ release with pre-alarm, quick-closing valves, ventilation stops, provision refrigeration plant. |
| Fire main & emergency fire pump | Fire main drawn on the profile of the ship, heights to scale with the sea at the present draught: fire and general service pump in the engine room with relief valve and riser, isolating valve between engine room and deck, deck main with section valve, six hydrant stations (two in the engine room, main deck aft, bridge deck, midships, forecastle) each with a button for no, one or two hoses and with pressure at the hydrant, at the nozzle and flow; nozzle size 12, 16 or 19 mm, anchor wash, international shore connection, deck main pressure, totals and the lowest hydrant in use. Emergency fire pump in the steering gear room with sea suction and discharge valve. Chart of both pump curves with the working points and a table of flow, head, power and casing temperature. Suction of the emergency pump: suction lift, priming, suction and discharge gauge, NPSH available and required against the flow with the largest flow the suction gives, lamps for a hot casing and for no suction or cavitation. |
| Air conditioning | Air conditioning of the accommodation: air handling unit (fresh air damper, filter, cooling coil, steam heating coil, humidifier, supply fan), accommodation temperature and humidity with set point, R134a refrigerating plant (compressor with four capacity steps in AUTO or MANUAL, condenser on the LT cooling water, pressure switches, sight glass), cooling capacity, power and COP, and the states of the air on a psychrometric chart with a table of temperature, humidity, water content and enthalpy. |
| Fresh water generator | Fresh water generator: the evaporator shell with heater, demister, condenser, brine level and distillate tray; jacket water through the heater in steps with its temperatures, flow and heat; ejector pump, cooling water through the condenser with its throttle setting, feed with flow indicator and setting, ejector with brine and air, vacuum breaker; distillate pump, salinometer with dump, valve to the fresh water tank; shell pressure, vacuum, shell temperature and the vapour pressure belonging to it, brine level, salinity and concentration, state of the heater, scale inhibitor dosing with its tank; chart of the boiling line of water with the point of the shell and the air in it; balance of heat, water and salt in figures. |
| Domestic fresh water | Domestic fresh water: fresh water tank with the pH of its water, two hydrophore pumps with duty selection (MANUAL, No.1, No.2), hydrophore vessel with level and pressure gauge, air charging and vent valve, pressure switch lamps, pump starts in the last hour; ultraviolet steriliser with intensity and lamp hours; consumption now and since midnight; calorifier with thermostatic steam valve, steam shut-off valve, electric heater and circulating pump; chart of the air cushion (pressure against water content after Boyle, present and correct charge, switch points) with the water delivered per cycle and the time between two pump starts. |
| Provision refrigeration | Provision refrigeration plant: meat room, fish room and vegetable room, each with temperature, set point, solenoid valve lamp, heat taken by the coil, goods still to cool down and evaporator fan; frost on the coil and DEFROST NOW for the two cold rooms, coil temperature behind the back pressure regulator for the vegetable room; two compressors with suction and discharge gauge, evaporating and condensing temperature, superheat, sight glass, capacity, power and heat to the LT water; control AUTO / MANUAL, lead compressor, one or both compressors, defrosting by the clock, low pressure switch and high pressure trip lamps with reset; chart of the three room temperatures over the last 24 hours with the alarm limits; DELIVERY OF STORES. |

### Monitoring

| Page | Content and controls |
|---|---|
| Alarm list | Alarm list with tag, text, group, value, limit, time, state (unacknowledged / acknowledged / returned), acknowledgement; watch-keeping panel: attended / unattended (UMS) with readiness check, dead-man alarm, alarm channel test. |
| Trends | Trend recorder: freely selected plant variables against time, several time bases. |
| Event log | Alarm and event log: every alarm, return to normal, acknowledgement, operator action, bridge order and instructor action with its time; filter by kind, export as a text file for printing. |
| Engine log book | Engine log book: watch readings of the plant taken manually or automatically, CSV export. |
| Voyage reports | Voyage reports: departure, noon and arrival reports with period, distance, mean speed, revolutions and slip, fuel by consumer and grade, carbon dioxide, specific consumption, carbon intensity and rating of the period, energy, tank contents, draught, trim and sea state; automatic noon report at 12:00 on passage; CSV export. |
| Maintenance & running hours | Planned maintenance list with running hours, interval and hours left of every job; permit to work with its conditions tested against the plant, lock-off of starters and generators from the permit; work in progress of the working parties with time left; work record with what was found; running hours of all machines. |
| Procedures & model | Operating procedures (check lists) for every system, description of the mathematical models, keyboard short-cuts. |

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
