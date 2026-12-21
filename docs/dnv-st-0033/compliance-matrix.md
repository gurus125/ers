# Compliance Matrix – DNV-ST-0033 (April 2025), Machinery Operation, Class C and Class D

*Engine Room Simulator 1.52.0 · MT TRAINING STAR · low-speed two-stroke diesel plant*

This matrix is the developer's **self-assessment** against the standard. It is not a certificate and
not a statement by DNV. Only DNV can issue a statement of compliance (to a simulator maker) or a
product certificate (to a training centre for its installed simulator), after reviewing the
documentation and witnessing the tests. The matrix is written so that the surveyor can go through it
line by line: every requirement has a status, the place in the simulator where it is shown, and the
functional test that demonstrates it (`test-programme.md`, results in `test-report.md`).

The requirement column gives the clause number and a short description in our own words. The
wording of the standard itself is authoritative; it is published free of charge by DNV.

**Status:** ✔ met · ◐ met with a remark · ○ to be done by the training centre at installation · – not applicable to this plant

## Summary

| Part of the standard | Requirements applicable to C / D | ✔ | ◐ | ○ |
|---|---|---|---|---|
| Section 2.1 Simulator equipment | 8 | 5 | 2 | 1 |
| Section 2.2 Instructor and assessor facilities | 13 | 11 | 1 | 1 |
| Table 4-2 Competences | 5 | 5 | | |
| Table 4-3 Physical realism | 8 | 8 | | |
| Table 4-4 Behavioural realism | 3 | 3 | | |
| Table 4-5 Operating environment | 2 | 2 | | |
| Section 1.8 / 1.9 Documentation | 10 | 8 | | 2 |

No applicable requirement is open on the software side. The remarks (◐) and the installation items
(○) are listed at the end with what has to be done.

## Section 2.1 – Simulator equipment

| Clause | Requirement (short) | Status | How it is met | Evidence |
|---|---|---|---|---|
| 2.1.1.1 | Equipment has functionality similar to the real equipment | ✔ | Every simulated unit is operated as on board: starters with start / stop / stand-by / reset, breakers with synchronising, controllers with auto / manual, burner management with purge and flame supervision, 15 ppm equipment with automatic three-way valve | P-01 … P-12 |
| 2.1.1.2 | Generic equipment follows IMO performance standards or common practice | ◐ | Generic plant. Design values checked against SOLAS and class rules by `tools/rules.mjs`: steering gear 35° to 30° in 28 s with one pump, emergency generator on load within 45 s, twelve consecutive starts from the air receivers, receivers charged in one hour; oily water separator 15 ppm alarm and automatic stop (MEPC.107(49) principle); ballast treatment with UV dose monitoring. No maker's type approval applies to generic equipment | `npm test` (rules), P-12 |
| 2.1.1.3 | Behavioural characteristics (accuracy, reaction time, limitations) resemble real equipment | ✔ | Time constants from physics: start sequences, UV lamp warm-up, turbine roll-up, purifier start, heating of tanks, alarm delays; sensors with lag; pumps with curves; engines with thermal inertia | B-01, B-02, P-02 |
| 2.1.1.4 | User manuals available to the learner during exercises | ✔ | *Procedures & model* page on every station (71 operating check-lists, description of all controls); `docs/dnv-st-0033/user-interface.md` | Help page |
| 2.1.1.5 a–c | Emulated instruments grouped realistically, proportions and ranges as real, lamps and readings can be dimmed | ✔ | Panels grouped by function (engine console, switchboard sections, local starters); panel dimmer 20–100 % in the top bar | UI |
| 2.1.1.5 d | Computer-generated sound signals with adequate loudness and realistic tone | ◐ | Alarm horn, machinery sound and volume control are synthesised in the browser. Loudness depends on the loudspeakers of the station: to be set and checked at installation | I-installation check |
| 2.1.1.6 a–f | Screen-based instruments: easy start, no access to other applications, hot keys disabled, closing controlled, window fixed, no access to configuration | ○ | The software part: one address starts the simulator; `?kiosk=1` runs full screen, hides instructor functions, blocks the context menu and the browser short-cuts for reload, print, save, open, new tab and close, and asks before leaving. **Operating-system keys (Alt+Tab, Alt+F4, Ctrl+Esc) cannot be blocked by a web page**: the training centre starts the browser in its kiosk mode (`chrome --kiosk`, Edge kiosk mode, or Windows assigned access). Described in the operation manual, section 3 | Operation manual |
| 2.1.1.7 | Cloud-based simulation: remote use, instructor and students plan, assign and perform exercises, runs on a personal computer | ✔ | Static web application: runs on any PC with a browser, from a local server, an intranet or a cloud web host, or – for practice without classroom functions – as one standalone file opened from disk. Instructor assigns exercises to stations over the classroom relay; students run assigned or self-chosen exercises, including those built by the instructor in the Exercise editor; results return to the instructor | I-03, classroom |
| 2.1.1.8 | Synthetic (virtual reality) environment | – | Not used | |
| 2.1.1.9 | Digital twin | – | Not used | |

## Section 2.2 – Instructor and assessor facilities

| Clause | Requirement (short) | Status | How it is met | Evidence |
|---|---|---|---|---|
| 2.2.1.1 | Instructor and assessor facilities to control exercises | ✔ | Instructor station, Session, Assessment and Classroom pages | I-01 |
| 2.2.1.2 a | Start, halt, reset in time and place, restart | ✔ | Run / freeze, initial conditions, snapshots at any time (also to file), restart of an exercise, restart from any replay position | I-01, I-02 |
| 2.2.1.2 b | Change the operating environment during an exercise | ✔ | Sea and air temperature, humidity of the air, weather with sea state, ice, hotel and deck load, deck operation, cargo condition, cargo discharge rate, bridge orders | I-01, E-01, E-02 |
| 2.2.1.2 c | Communicate with the learners (outside world) | ◐ | Bridge telegraph with reply, sub-telegraph, request for bridge control and calls from the *Navigation bridge* page (instructor, or the bridge station of a watch team); orders and messages to stations, two-way text channel on the classroom relay. Voice (telephone, talk-back) is not part of the software: the centre provides it by intercom, or by its conferencing tool for remote classes | Classroom page |
| 2.2.1.2 d | Follow the conversations of the learners | ✔ | The instructor sees all text messages of all stations; trainees see only their own and broadcast messages | Classroom page |
| 2.2.1.2 e | Visually follow the proceedings of an exercise | ✔ | Station table (exercise, score, alarms, engine, switchboard) refreshed continuously; VIEW opens a copy of a trainee's plant; LIVE joins the running plant of a station, which the instructor then follows five times a second on every page and can operate | Classroom page, `tools/link.mjs`, `tools/team.mjs` |
| 2.2.1.2 f | Plot of conducted exercises | – | Bridge operation only | |
| 2.2.1.2 g | Activate failures in all equipment used | ✔ | 448 malfunctions covering every system, with severity, immediate or timed, on one or several stations; removal at any time | B-03 |
| 2.2.1.3 | Operation manual for instructor and assessor | ✔ | `operation-manual.md`, `docs/instructor-guide.md` | Documents |
| 2.2.1.4 | Replay of a full exercise with the learner's actions, slower and faster than real time | ✔ | Recorder: key frames every 10 s and a journal of all actions; replay at ¼× to 30×, jump to previous / next action, all pages show the replayed plant; recordings saved to file | I-02, `tools/replay.mjs` |
| 2.2.1.5 | Scoring or grading method | ✔ | Objectives with points, time windows, "maintain" conditions, penalties, fault reports; pass mark; debriefing report. The instructor sets up further exercises and their scoring in the *Exercise editor* (events, objectives from a library of plant conditions, points, time windows) without programming | I-03 |
| 2.2.1.6 | (should) Set the exercise to any replay position and let the learner start over | ✔ | RESUME FROM HERE in the replay bar | I-02 |
| 2.2.1.7 (1) | Asynchronous: automated scoring | ✔ | All 61 exercises are scored without an instructor, with programmed events in place of instructor actions | I-03 |
| – | *Not required by the standard, provided in addition:* guidance for a student who works alone – forty-five guided procedures (routine sequences and operations, bunkering, the first start of a generator engine after work, the start of the air conditioning plant, the air cushion of the hydrophore, the pull-down of the provision rooms after stores, the start of the stand-by fuel purifier, the test run of the stand-by air compressor, the combustion check of the boiler, the tests of the steering gear before departure, the checks of the hydraulic power supply before starting, the change of the stern tube gravity tank for the draught, the washing of the turbocharger compressor in service, the weekly test of the emergency fire pump at a light draught, the performance check and back-flushing of the central coolers, blowing down the boiler gauge glass and finding a false level, cleaning the candles of the automatic LO filter on the by-pass filter, venting the jacket water system after work on a cylinder cover, changing to the clean fuel oil heater without a temperature shock, a slow turning failure with water in a cylinder, soot blowing on a fouled economiser, the oily water separator back in service after an overhaul, the control air lines drained and the reducing station tested, the weekly test of the emergency generator, the waste oil prepared and burned in the incinerator, the sewage plant sampled and changed over to the holding tank, the engine room ventilated in cold weather, the bow thruster made ready and handed over to the bridge, the weekly test of the local water mist, the ballast water treatment plant from start-up to the flush, the cargo hydraulic power packs made ready, the deck hydraulic power ready for anchoring, black-out, scavenge fire and the release of the CO₂ system, thirty-three of them with their situation set) whose steps are verified against the plant state; the next step and its page stay in view; nothing is operated for the student; use is recorded in the event log | ✔ | Page *Guided procedures*; `js/core/guided.js`; `tools/guided.mjs` | I-04 |
| 2.2.1.7 (2) | Asynchronous: result available to instructor and assessor after completion | ○ | Results (station, name, exercise, score, pass, objectives, time) are stored on the station and sent to the server, listed on the Classroom page and downloadable as CSV. The centre must run the supplied server (`tools/serve.mjs`) or connect its learning-management system; a plain static host without it keeps results on the student's PC only | I-03, operation manual 5 |

## Table 4-2 – Competences addressed (class C and D)

| STCW | Competence | Status | Exercises |
|---|---|---|---|
| A-III/1.4 | Operate main and auxiliary machinery and associated control systems | ✔ | 1–9, 11, 12, 16–18, 20–46, 48–51, 53–57, 59–61 |
| A-III/1.5 | Operate fuel, lubrication, ballast and other pumping systems and associated control systems | ✔ | 2, 3, 5, 6, 10, 13–15, 17, 18, 21, 22, 24–26, 28–37, 39–47, 50–54, 58–60 |
| A-III/1.6 | Operate electrical, electronic and control systems | ✔ | 1, 7, 8, 11, 16, 18, 19, 27, 48, 49, 55–57, 59, 61 |
| A-III/2.4 | Manage fuel, lubrication and ballast operations | ✔ | 5, 14, 15, 21, 26, 58 |
| A-III/4.2 | Boiler watch: water levels and steam pressures | ✔ | 2, 12, 23, 52 |

Details in `performance-description.md`, section 4.

## Table 4-3 – Physical realism

| Item | Requirement (short) | Status | How it is met | Evidence |
|---|---|---|---|---|
| 1.1.1 | Machinery of a low-speed engine plant | ✔ | See the component list below | P-01, P-02, P-10 … P-13 |
| 1.1.2 – 1.1.4 | Medium / high speed, steam and electric propulsion plants | – | Other plant types; the simulated plant is the low-speed diesel of 1.1.1 | |
| 1.1.5 | Main engine works on one of the listed principles | ✔ | Diesel combustion: two-stroke crosshead engine, mean-value cycle model with per-cylinder pressures | P-01 |
| 1.1.7 | Control room consoles: main engine, auxiliary engines, power generation, boiler, pumps, compressors, all alarms | ✔ | ME control console, Main switchboard, Steam plant, system mimics, Alarm list | P-09 |
| 1.1.9 | Main engine remote control console with usual commands and indications | ✔ | Telegraph with reply and sub-telegraph, control position transfer with request from the bridge, start / stop / speed setting, limiters, load programme, slow-down and shut-down with cancel and reset, emergency stop, start blocking indications, wrong-way and barred speed range alarms, remote control failure with fallback to the local stand; the bridge end of the console on the *Navigation bridge* page | P-03, P-16 |
| 1.1.11 | Power supply operated from switchboard or power management system; listed commands | ✔ | Remote start / stop of generators, shaft generator operations, connect / disconnect of all generators, automatic and priority selection, preferential (non-essential) trip in stages, constant-frequency (isochronous) mode, symmetric / asymmetric / droop load sharing; *provided in addition:* local panel at each generator engine (control position LOCAL / REMOTE, start interlocks, emergency stop, exhaust temperature of every cylinder with deviation alarm), heavy consumer start request (the stand-by generator started and synchronised before a cargo hydraulic pack is released), starting of the large motors direct on line, in star-delta and on an autotransformer with starting current, run-up, voltage dip and overload relay, bow thruster as heavy consumer with the load limitation and reserve of the power management (the pitch taken back when a generator is lost) | P-04, P-05, P-06, P-07, P-17, B-38, B-39 |
| 1.1.13 | Main switchboard (graphics for class C): two diesel generators, synchronising section, shaft and turbo generator section, emergency generator section, consumer section | ✔ | Three diesel generator panels, synchronising panel with synchroscope, *Shaft & turbo generator* page, *Emergency & distribution* page, consumer groups | P-07, P-08 |
| 1.1.16 | Typical shipboard alarm system | ✔ | 415 points in groups, delays, inhibits, channel test, unacknowledged / acknowledged / returned states, horn, group badges, slow-down and shut-down functions | P-09 |
| 1.1.18 | Printer or computer as alarm log and event log | ✔ | *Event log* page: every alarm, return, acknowledgement and action with its time, filter by kind, export as a text file for printing | P-09 |
| 1.1.6, 1.1.8, 1.1.10, 1.1.12, 1.1.14, 1.1.15, 1.1.17, 1.1.19 | Class A / B only | – | Several are provided nevertheless: unattended-machinery functions with readiness check and engineer call (1.1.8), automatic power management (1.1.10), manual and automatic control of the listed pumps (1.1.14), alarm by sound and flashing indication (1.1.17), dead-man alarm (1.1.19; test P-14) | |
| 1.2 – 1.5 | Electric propulsion, machinery spaces, emergency generator room, energy storage | – | Class A / B / S only | |

### Item 1.1.1 – component list

| Component named in the standard | Simulated | Page |
|---|---|---|
| Main engine with turbocharger system | ✔; *provided in addition:* the hydraulic power supply of the electronically controlled engine (engine-driven and start-up pumps, accumulators, cylinder units, start interlock, load limit with a pump out), functional test B-18; the compressor map of the turbocharger with surge line, surging and washing in service, functional test B-20 | ME control console, Cylinders & indicator, Turbocharger & air, Hydraulic power supply, Turbocharger compressor map |
| Two auxiliary diesel generators | ✔ (three) | Main switchboard |
| Lubricating oil separator | ✔ | Lubricating oil |
| Steering gear | ✔; *provided in addition:* the gear in detail (torque of the water on the rudder stock, four rams, pressures, relief valves, two hydraulic systems with automatic isolation after a single failure, storage tank, test clock) – functional test B-17 | Steering gear |
| Fire pump | ✔ main and emergency; *provided in addition:* the fire main as a pipe network (pump curves, relief valve, isolating and section valve, six hydrant stations with hoses and nozzles, international shore connection), the emergency fire pump with suction lift, priming, NPSH and cavitation, a burst pipe in the engine room – functional test B-21, exercise 39 | Fire & refrigeration, Fire main & emergency fire pump |
| Shaft generator | ✔ | Shaft & turbo generator |
| Cooling water system with fresh water generator | ✔; *provided in addition:* the evaporator in detail (balances of heat, water and salt, air in the shell, ejector, cooling water throttle, feed setting, carry-over and salinometer, flooded condenser, scale and dosing) – functional test B-15; domestic fresh water (hydrophore with air cushion, steriliser, mineraliser, hot water); the sea water system and the central coolers in detail (sea chests against draught and weather, each cooler with temperatures, flows and pressure drops of both sides and its heat transfer against the clean value, fouled plates, blocked inlet, back-flushing, handwheel of the temperature control valve) – functional test B-22, exercise 40 | SW & LT cooling, Central coolers & sea water, Jacket water & FWG, Fresh water generator, Domestic fresh water |
| Turbo generator | ✔ | Shaft & turbo generator |
| Fuel oil bunkering system | ✔ | Bunkering & deck machinery |
| Fuel oil settling and service systems | ✔ | Fuel transfer & purifiers |
| Two heavy fuel oil separators, one diesel oil separator | ✔; *provided in addition:* the heavy fuel separators in detail (bowl speed, water seal, gravity disc and interface, control unit with sludge discharge, separation after Stokes' law) | Fuel transfer & purifiers, Fuel separators |
| Steam plant with exhaust gas and oil-fired boiler | ✔; *provided in addition:* the combustion of the oil-fired boiler (air ratio, flue gas analysis, smoke, furnace heat balance and efficiency, fuel temperature at the burner, soot) – functional test B-16; the water level and the feed system (thermal expansion, swell and shrink, gauge glass with its cocks beside the remote level, level switch of its own, one and two element control, feed pumps on their curve, hotwell temperature and suction head) – functional test B-23, exercise 41 | Steam plant, Boiler combustion, Boiler water level & feed |
| Two starting air compressors | ✔ (plus emergency compressor); *provided in addition:* the compressors in detail (two stages, pressure between them, coolers, unloaded start, drains, relief valves, protection, indicator diagrams), water in the receivers, control air drier, the receivers with the energy balance of air and shell (cooling on starting, warming on charging) – functional tests B-14 and B-37 | Compressed air, Starting air compressors |
| Diesel and heavy fuel supply to main and auxiliary engines | ✔ | Fuel oil service |
| Main engine operation from engine room, control room and bridge | ✔ | ME control console (control position, local stand), Navigation bridge |
| Ventilation for engine and control room | ✔ engine room supply fans with two speeds, filters, AUTO speed control and steam air heaters, the air balance and pressure of the space and the room temperature from the heat given off (functional test B-35, exercise 53, a guided procedure, check-list 64); *provided in addition:* air conditioning plant of the accommodation (air handling unit with cooling and heating coil, refrigerating plant, humid air) and provision refrigeration plant (three rooms, two compressors under pump-down control, defrosting) | Emergency & distribution (starters), Fire & refrigeration (ventilation stop), Engine room ventilation and heat balance, Air conditioning, Provision refrigeration |
| Bilge system with oily water treatment | ✔ | Bilge & OWS; Oily water separator: 15 ppm alarm; *provided in addition:* bilge wells with suction valves, strainers and level switches, a reciprocating bilge pump with suction vacuum, air and cavitation, fill rates of the wells, the emergency bilge suction (functional test B-36, exercise 54, check-list 65) |
| Stern tube system | ✔: two gravity tanks for the loaded and the ballast draught, aft and forward seal, flow through a damaged seal in either direction, water in the oil; *provided in addition:* thrust, intermediate and stern tube bearings by their oil film and heat balance, earthing device, torsion meter; functional test B-19 | Shaft line & stern tube, Lubricating oil |
| Deck machinery applicable to the vessel | ✔ windlass with its anchor and chain against the depth and the wind (scope, holding power, dragging, breaking out, a stalled windlass), four mooring winches in autotension or on their brakes, hydraulic power pack with its flows, relief valve, oil cooling and trips (functional test B-43, exercise 61, a guided procedure, check-list 71) | Deck machinery: windlass, mooring winches; Bunkering & deck machinery |
| Ballast control system with water treatment | ✔ six tanks with their soundings and the water over the bellmouths with the trim, two pumps on a shared main, gravity ballasting, an air-bound pump, a stripping eductor on the fire main, overflow; filter and UV reactor with the dose from the intensity, the transmittance and the flow, the flow held by its control valve, lamp warm-up, reactor temperature and flush; organisms per tank against regulation D-2, the share exchanged against D-1, the log for the Ballast Water Record Book; malfunctions of lamps, sensor, wipers, valves, strainer and eductor (functional tests P-10 and B-41, exercises 15 and 58, a guided procedure, check-list 69) | Ballast & water treatment, Ballast water treatment plant: filter, UV reactor, record |
| Sewage treatment | ✔ | Sewage & incinerator; Sewage treatment plant: chambers, dosing, holding tank, sample |
| Water mist | ✔ local application system over the fire hazards of the engine room: main pump under an unloading valve, stand-by pump, seven sections released by hand or automatically by flame and smoke detectors, the pressure shared between the sections released (functional test B-40, exercise 57, a guided procedure, check-list 68) | Fire & refrigeration, Local water mist: pump unit, sections, release |
| Incinerator | ✔ | Sewage & incinerator; Incinerator: waste oil tank, furnace, flue gas |
| Fuel gas supply system (if applicable) | – | The simulated ship burns HFO / MDO only |
| NOx and SOx reduction systems | ✔ wet SOx scrubber (open and closed loop) and SCR reactor with urea dosing, continuous emission monitoring, sea areas with their limits | Exhaust gas cleaning |
| CCTV view of engine room and funnel | – | Class A only |
| *Not named in the standard, provided for the tanker* | ✔ oil-fired inert gas generator with scrubbing tower, deck water seal and pressure control; the hydraulic power packs and ring main of the six deepwell cargo pumps with their oil cooling, trips and malfunctions, the cargo tanks with trim and list, and the cargo heating as a steam consumer with a leaking coil (functional test B-42, exercises 18, 59 and 60, a guided procedure, check-list 70) | Inert gas & cargo discharge, Cargo hydraulic power & cargo heating |

## Table 4-4 – Behavioural realism

| Item | Requirement (short) | Status | How it is met | Evidence |
|---|---|---|---|---|
| 2.1.1 | Dynamic behaviour of the machinery systems, their vital parameters and the interaction between sub-systems | ✔ | First-principles models with a common state; a disturbance in one system propagates physically (loss of sea water → LT → LO, jacket, scavenge air → slow-down) | B-01, B-04, P-02, `tools/transients.mjs`, `tools/shoptest.mjs` |
| 2.1.2 | Components with their processes and modelled control systems (sensors, controllers, actuators, valves) | ✔ | PI controllers with anti-wind-up acting through valves on the process; auto / manual, set-point, tuning; malfunctions of sensors (drifting viscosimeter) and of actuators (sticking control valves) | B-02 |
| 2.1.5 | Injection and resetting of malfunctions at appropriate times | ✔ | Immediate, timed and exercise-programmed malfunctions; removal restores the healthy behaviour | B-03 |
| – | *Not required by the standard, provided in addition:* fuel and carbon account of the ship, carbon intensity indicators, clean-ship reference for hull and propeller, trim, just-in-time arrival, voyage reports | ✔ | Page *Voyage & energy efficiency*, page *Voyage reports*, exercise 21. The carbon intensity shown is the calculation of MARPOL Annex VI for the passage; it is a training aid and not a statutory record | B-04 |
| – | *Not required by the standard, provided in addition:* running hours and planned maintenance, repair work under a permit to work with the isolation tested against the plant (STCW A-III/1: safe isolation of machinery before personnel are permitted to work on it), exercise 22 | ✔ | `js/models/maint.js`: a finished job removes the malfunction in the same plant model, so the result is verified on the instruments; `tools/maint.mjs` | B-05 |
| – | *Not required by the standard, provided in addition:* condition of boiler water, condensate, cooling water, system oil and fuel found by sampling and laboratory tests; dosing, blow-down, sea water contamination and its repair; cat fines in the fuel and the setting of the purifiers; exercises 23 and 24 | ✔ | `js/models/chem.js`: contamination, treatment and test results act through the same mass balances; limits are typical values; `tools/chem.mjs` | B-06 |
| – | *Not required by the standard, provided in addition:* Oil Record Book, Part I, kept by the trainee and compared with the operations found by the plant (MARPOL Annex I regulation 17; STCW A-III/1: pollution prevention requirements); objectives in exercises 13 and 14 | ✔ | `js/models/orb.js`: operations from the flow counters of the same plant model; `tools/orb.mjs` | B-07 |
| – | *Not required by the standard, provided in addition:* humidity of the outside air with condensation in the scavenge air cooler, exhaust gas bypass valve of the turbocharger, exercise 25; comparison of the main engine with the performance data and capacities published by the engine maker | ✔ | `js/models/mainengine.js`; `docs/reference-data.md` gives sources, figures and remaining differences; `tools/reference.mjs` repeats the comparison with every release | B-08 |
| – | *Not required by the standard, provided in addition:* the engine room fire, its boundary and the fixed CO₂ system in detail: the space as a gas volume with oxygen, CO₂ and smoke; the fire growing with fuel and forced air and limited by its oxygen; air exchange by fans, fire dampers, funnel flaps, leakage and the engines; a fire damper that does not close and its closing by hand; six detection zones with loop fault, isolation and a dirty detector; the persons in the space, general alarm and muster; release cabinet with door switch, two valves and time delay, release by hand in the CO₂ room, bottles that have lost content and their recharge; hot surfaces, boundary cooling and re-ignition; six malfunctions, exercise 52, a guided procedure, check-list 63, functional test B-34 | Engine room fire: detection, boundary, CO₂ |
| – | *Not required by the standard, provided in addition:* the sewage treatment plant in detail: aeration chamber with dissolved oxygen from air transfer and consumption, blower pressure and fouling of the diffusers; activity of the culture following the oxygen, killed by disinfecting cleaners; settling chamber with sludge blanket, air lift return and desludging interval; disinfection with a dosing pump of adjustable stroke, chlorine demand of the effluent, residual chlorine and coliforms; discharge pump on float switches, holding tank that keeps the quality of what was pumped in, shore connection; the effluent sample against the limits usually quoted for type-approved plants; six further malfunctions, functional test B-33 | Sewage treatment plant: chambers, dosing, holding tank, sample |
| – | *Not required by the standard, provided in addition:* the incinerator in detail: waste oil tank with transfer from the sludge tank, steam heating with thermostat, separation of the water depending on temperature, drain with sight glass and mill pump; furnace as a heat balance of primary burner, sludge with its water, solid waste and combustion air, with oxygen, soot number and draught; sludge release, cut-back and trips; dilution air and flue gas temperature; the transfer, the water drained and the incineration as operations of the Oil Record Book; six further malfunctions, functional test B-32 | Incinerator: waste oil tank, furnace, flue gas |
| – | *Not required by the standard, provided in addition:* the emergency generator in detail: starting battery with charger, ageing and voltage while cranking, three start attempts and lock-out, hydraulic starter with accumulator and hand pump, fuel tank with quick-closing valve, air in the fuel system and priming, lubricating oil pressure, radiator cooling and jacket heater, room with louvres, trips that are overridden on a black-out, black-out simulation with the time to load, record of the starts | ✔ | Page *Emergency generator: engine, starting, room*, exercise 49, guided procedure, check-list 60 | B-31 |
| – | *Not required by the standard, provided in addition:* control air in detail: reducing station with duty and stand-by valve and emergency supply, filter, balance of the receiver, safety valve, water in the lines from dew point and line temperature and carried over from receivers not drained, with draining, pneumatic actuators with stroke time, sticking and position without air, air spring of the exhaust valves with slow-down | ✔ | Page *Control air: reducing station, drier, consumers*, exercise 48, guided procedure, check-list 59 | B-30 |
| – | *Not required by the standard, provided in addition:* the oily water separator and its 15 ppm alarm in detail: holding tank with oil layer and settling, gravity stage with oil dome, probes and oil discharge, coalescer with loading and pressure loss, clean water filling, oil content meter with sample and flushing valve, zero check, cell fouling and cleaning, test function, three-way valve and recorder, emulsified oil, dilution and other unlawful discharges recorded | ✔ | Page *Oily water separator: 15 ppm alarm*, exercise 47, guided procedure, check-list 58 | B-29 |
| – | *Not required by the standard, provided in addition:* the exhaust gas economiser in detail: gas side with heat transfer, velocity and pressure loss against the clean boiler, dry and oily soot, soot blowing that depends on the gas flow, ignition and course of a soot fire with its air supply, forced circulation with circulation ratio and wetted tubes, tube damage, tube leak and dry running | ✔ | Page *Exhaust gas economiser: soot & circulation*, exercise 46, guided procedure, check-list 57 | B-28 |
| – | *Not required by the standard, provided in addition:* starting air at the main engine in detail: crank position, starting valve and air period of each cylinder, a starting valve that does not open with its dead crank position, slow turning after a standstill and its failure, water in a cylinder from a cracked cover with turning gear and indicator cocks, a leaking starting valve with the temperature of its branch pipe and the bursting disc | ✔ | Page *Starting air at the engine: valves & slow turning*, exercise 45, guided procedure, check-list 56 | B-27 |
| – | *Not required by the standard, provided in addition:* the fuel oil supply and circulation module in detail: supply pumps against the pressure control valve, flow meter with by-pass, venting box with the gasification pressure of the return oil, gas, deaerating valve and vent cock, circulating pumps against the overflow valve on the engine, two heaters, cooler for distillate, duplex fine filter, exercise 44 | ✔ | `js/models/fosys.js`; pump, heater and filter data after the published data of the engine maker, the rest the simulator's own; `tools/fosys.mjs` | B-26 |
| – | *Not required by the standard, provided in addition:* the jacket cooling water system in detail: the water as a mass with the level of the expansion tank from its temperatures, leak, make-up and overflow, static pressure and boiling point at the cylinder covers, steam in the covers, combustion gas from a cracked cover with the deaerating tank and the search by cutting out one cylinder at a time, air after work and the vent cocks, exercise 43 | ✔ | `js/models/jacket.js`; all figures are the simulator's own; `tools/jacket.mjs` | B-25 |
| – | *Not required by the standard, provided in addition:* the main lubricating oil system in detail: screw pumps with their leakage against the system, automatic back-flushing filter with its cycles, deposits that stick and a by-pass filter, oil charge and level in the sump tank, oil mist in each crankcase compartment with the detector, crosshead bearings without a temperature sensor and the crankcase relief valves, exercise 42 | ✔ | `js/models/losys.js`; all figures are the simulator's own; `tools/losys.mjs` | B-24 |
| – | *Not required by the standard, provided in addition:* cylinder oil feed rate by the fuel sulphur after the rule published by the engine maker, two cylinder oil grades with change-over, cylinder condition by analysis of the scavenge drain oil (residual base number, iron), malfunction of the lubricators, exercise 26 | ✔ | `js/models/lube.js`; `docs/reference-data.md` section 7 separates what is published (dosage) from the simulator's own values (drain oil chemistry, limits); `tools/cyloil.mjs` | B-09 |
| 2.1.3, 2.1.4, 2.1.6 – 2.1.9 | Class A / B only | – | Provided nevertheless: effect of sea water temperature (2.1.6) and of air temperature and humidity (2.1.7) on the whole model, fuel quality malfunctions (2.1.8) | E-01, B-08 |
| 2.2 – 2.4 | Electro-technical officers, gas and methanol fuels | – | Class S only, not claimed. For information, of the electro-technical items (2.2) the simulator can show: tests of the alarm system for unattended machinery spaces by channel test with engineer call (2.2.1); automatic slow-down and shut-down (2.2.2); test switches of the inert gas generator alarms and shut-downs and calibration of its oxygen analyser (2.2.3); test of the 24 V DC control supply on its battery (2.2.4; one 24 V system for the control consoles, the navigation and communication supplies are not separate); insulation test of generator stator and rotor with isolation rules, and the precautions for a brushless machine – AVR disconnected, rotating diodes short-circuited, damage if omitted (2.2.5, 2.2.8); four-quadrant power factor meter (2.2.6); secondary injection tests of the generator protection relays, setting and testing of the overcurrent relay (2.2.7, 2.2.10); test run of the emergency generator (2.2.9); shaft generator on and off load (2.2.11); paralleling with the synchroscope and, with the synchroscope defective, with lamps (2.2.13); recovery from dead ship (2.2.15, exercise 1). Not simulated: high voltage (2.2.12; the plant is 450 V) and maintenance of an air circuit breaker (2.2.14; only its TEST position is represented). Gas and methanol fuels (2.3, 2.4) are not simulated | P-15, exercise 19 |

## Table 4-5 – Operating environment

| Item | Requirement (short) | Status | How it is met | Evidence |
|---|---|---|---|---|
| 3.1.1 | Adjustable noise level up to 100 dB(A) | – | Class A / B only (volume control provided) | |
| 3.1.2 | Sea water temperature adjustable at least from +1 °C to +30 °C | ✔ | Continuously adjustable 0 – 34 °C during the exercise | E-01 |
| 3.1.3 | (should, where applicable) Show the ice pressure acting on the vessel | ✔ | Ice concentration 0 – 10 tenths set by the instructor; added hull resistance and indicated ice pressure on the bow plating on the Plant overview | E-02 |

## Section 1.8 – Documentation

| Clause | Document | Status | File |
|---|---|---|---|
| 1.8.2.2 | Simulation philosophy | ○ | `simulation-philosophy.md` – product part written; the centre adds its training concept and room arrangement |
| 1.8.2.3 | Description of the user interface | ✔ | `user-interface.md`; alarm list in `../instructor-guide.md`; the centre adds a drawing of its room and station layout |
| 1.8.2.4 | Instrument and equipment list | ○ | `equipment-list.md` – simulated equipment complete; the centre fills in the installed hardware (part A) |
| 1.8.2.5 | Software functions and mathematical models | ✔ | `software-description.md` |
| 1.8.2.6 | Operation manual | ✔ | `operation-manual.md`, `../instructor-guide.md` |
| 1.8.3.1 | Simulation objectives, cross-reference to STCW competences | ✔ | `performance-description.md` sections 1, 4 and 6 |
| 1.8.3.2 | Operating capabilities and limitations | ✔ | `performance-description.md` sections 2 and 3 |
| 1.8.3.3 | Variety of conditions, including emergencies | ✔ | `performance-description.md` section 6 (every exercise with its initial condition; black-out, fires, flooding and the loss of steering among them), malfunction library in `equipment-list.md` |
| 1.8.4 | Test programme | ✔ | `test-programme.md` (66 tests), results of the last run in `test-report.md` |
| 1.9.1.5 | Record of changes to the approved simulator | ✔ | `../../CHANGELOG.md`, release number on the Session page and in every report and recording |

## Remarks and open items

| # | Item | Who | What to do |
|---|---|---|---|
| 1 | 2.1.1.6 kiosk | Training centre | Start the browser of trainee stations in kiosk mode of the browser or of the operating system (operation manual, section 3) |
| 2 | 2.1.1.5 d sound | Training centre | Fit loudspeakers or headsets; set the horn clearly audible above the machinery sound |
| 3 | 2.2.1.2 c voice | Training centre | Intercom or telephone between instructor and stations (classroom), conferencing tool (remote) |
| 4 | 2.2.1.7 results | Training centre | Run the supplied server so that results of detached students reach the instructor, and keep `results/results.jsonl` as the training record |
| 5 | 1.8.2.2, 1.8.2.4 | Training centre | Complete the centre-specific parts of the two documents |
| 6 | 2.1.1.2 generic equipment | DNV / developer | Agree with the surveyor that the SOLAS / class design checks are an acceptable reference for the generic plant |
| 7 | Independent validation | Developer and centre | The models are verified by automatic tests against design values. They have not been validated by sea-going chief engineers against a reference ship, and no surveyor has witnessed the tests. Both are needed before certification |

## What class B would need in addition

For information – not claimed: a physical or touch-screen switchboard at full scale (1.1.12), consoles
arranged as on board (1.1.6), a separate machinery-space room with local operating stations (1.3.1 – 1.3.4),
alarm by sound and light in both rooms, internal communication equipment (1.3.6) and calibrated
machinery noise (3.1.1). The dead man alarm (1.1.19) and the UMS functions (1.1.8) are already in the software. These are mostly hardware and room
requirements; the software already separates control-room pages from local-operation pages.

Since release 1.7.0 the software also supports the arrangement itself: several stations operate one
plant as a watch team, each on several screens, so that a control room station, a machinery-space
station in another room and a bridge station can work together. This is a team of screen stations.
It does not make the installation a class B simulator, and class B is not claimed.
