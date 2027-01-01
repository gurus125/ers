# Performance Description and STCW Cross-Reference

*Engine Room Simulator 1.92.0 (2027-01-01) · product tankers MT TRAINING STAR (two-stroke diesel) and MT TRAINING MOON (medium-speed diesel)*
*Generated from the simulator definitions by `node tools/docs.mjs` – do not edit by hand.*

Document required by DNV-ST-0033 [1.8.3]. It states what the simulator can be used for, within which limits,
and which STCW competences its exercises address.

## 1. Intended use and simulator class

| | |
|---|---|
| Function area | Machinery operation (DNV-ST-0033 Section 4) |
| Simulator class aimed at | **Class C (ENG)** – limited task, interactive, instructor-led (synchronous), in the classroom or remote; and **Class D (ENG)** – detached, student-led (asynchronous) with automated instructor functions |
| Simulated plants | Two ships with the same hull and auxiliary machinery: MT TRAINING STAR with a low-speed two-stroke diesel engine and a fixed-pitch propeller (Table 4-3 item 1.1.1, principle "diesel combustion" of item 1.1.5); MT TRAINING MOON with two medium-speed four-stroke engines, clutches, reduction gear and a controllable-pitch propeller (item 1.1.2) |
| Training objectives | Procedures, system understanding, watch-keeping routines, response to alarms and malfunctions, at operational and management level |
| Not intended for | Maker-specific type training, manual skills of maintenance and repair, qualification for work on high voltage or on ships using fuels with a low flashpoint, liquid cargo handling, team training in a physical control room (class A and B) |

## 2. Capabilities

- Complete plant operation from dead ship to full sea speed and back on two ships: motor starters 90 on MT TRAINING STAR, 92 on MT TRAINING MOON; alarm points 685 on MT TRAINING STAR, 643 on MT TRAINING MOON; operating pages 112 on MT TRAINING STAR, 96 on MT TRAINING MOON.
- Deterministic, first-principles models (mass, energy and momentum balances; see the software description) computed with a fixed time step of 0.05 s; time factor 1× to 60×, freeze.
- 778 malfunctions (700 on MT TRAINING STAR, 587 on MT TRAINING MOON), with severity where physically meaningful, activated at once, at a set time or from the exercise programme.
- 106 exercises with briefing, objectives, automatic scoring and debriefing report, 8 of them on the second ship; 88 guided procedures; 10 initial conditions; snapshots.
- Second ship: start, clutching in and load sharing of two engines on one gear, one engine or two at sea, combinator and constant speed with the shaft generator, pitch control by hand and with the blades locked, work on one engine while the other drives.
- Recording of every exercise with replay at ¼× to 30×, restart from any replay position, recordings saved to a file.
- Exercise editor: instructors define further exercises (events, objectives, scoring) from a library of 201 plant conditions; they are scored, recorded and reported like the built-in ones.
- Classroom network: monitoring and control of all stations by the instructor, text communication, telephone calls with voice, collection of results.
- Walk through the engine room in three dimensions with 133 machines and stations on 6 decks, 231 local instruments, local operation and the watch-keeper’s round with a sheet for readings and findings.
- Watch team: several stations operate one plant together with roles (control room, engine room, switchboard, bridge, observer); the instructor can join the plant of any station live. Several monitors per station: further windows show and operate the same plant.
- Bridge end of the propulsion plant: telegraph with reply, sub-telegraph, bridge panel of the remote control, steering stand, group alarm panel; wrong-way alarm; local (emergency) control stand with emergency telegraph for manoeuvring without the remote control.
- Environment: sea water temperature 0–34 °C, air temperature −10 to +45 °C, weather with sea state acting on the propeller (load fluctuation, racing in heavy weather), ice concentration, electrical hotel load, cargo discharge rate asked by the cargo control room, sea area with its sulphur and NOx limits.
- Exhaust gas cleaning (scrubber, SCR) with emission monitoring, visible smoke of the main engine, the generator engines and the boiler; unattended-machinery mode and dead-man alarm.
- Main engine on gas in addition to oil: tank, gas supply, double-walled pipes, change-over, safety shutdowns, bunkering from a truck. Battery energy storage on the main switchboard. High-voltage shore connection with the transfer of the load.
- Short circuit on the 450 V system: fault current of the generators and the running motors, selectivity of the breakers, damage by the arc.
- Heavy weather: roll, pitch and heave of the ship and what they do in the engine room.
- Inert gas generator with scrubbing tower, deck water seal and pressure control; six cargo tanks with their temperature and atmosphere, discharge by hydraulic power packs with its demand on the electrical plant, tank washing with crude oil, inerting, purging and gas-freeing, the slop tank decanted with the oil discharge monitor, loading computer with the ballast water exchange.
- Electrical testing: insulation monitoring and earth fault tracing on the unearthed 450 V and 220 V systems, insulation tester with isolation rules, generator protection relays with adjustable settings and secondary injection test, 24 V DC supply on its battery, synchronising by lamps when the synchroscope is defective, alarm channel test, test switches of the inert gas alarms and shut-downs with oxygen analyser calibration.

## 3. Limitations

- The plant is generic. Values are representative for a ship of this size and are not those of a particular engine maker or ship.
- Panels are emulated on screens (graphics); there is no physical console and no machinery-space mock-up. The walk through the engine room is a picture on the screen, without a headset: the arrangement is a typical one and not that of a certain ship, machines and pipes are simplified, and small pipes, cables and gratings are left out or only indicated. Valves and push buttons are used by clicking; the walk trains where to go, what to look at and what to notice, not the use of tools or the force of a hand.
- Control is by mouse or touch. Sound is synthesised and its level is not calibrated.
- Not simulated: methanol, ammonia and other fuels besides oil and natural gas, generator engines and boiler on gas, exhaust gas recirculation, measurement of the gaseous emissions of the generator engines and the boiler, high-voltage switchboards and machines of the ship (the plant is 450 V; only the shore connection is above), electric propulsion.
- The cargo system is that of the engineer: tanks, pumps with their hydraulic power, heating, inert gas, washing, gas-freeing and the slops. Cargo lines and valves, loading, segregation and the cargo plan are not simulated; they belong to a liquid cargo handling simulator.
- Electrical faults are represented at system level: insulation resistance to earth, protection relay characteristics, r.m.s. quantities and, for a short circuit, the decaying current by the usual reactances and time constants. Harmonics, switching transients and the internal circuits of electronic equipment are not computed, and no fault-finding inside an apparatus (circuit diagrams, component level) is offered.
- The sea state acts on the propeller as a periodic load with emergence in heavy weather. Roll, pitch and heave are simple responses to a regular sea; surge, sway and yaw in waves, slamming and the movement of the water in the tanks are not computed.
- Voice between persons goes through the classroom relay and needs a microphone and an address with https; a delay of a fraction of a second belongs to it. The simulated persons do not understand speech: the sentences for them are chosen from a list. Portable radios are not simulated, and for a briefing of the whole class the centre uses its own means.
- A watch team is a group of screen stations sharing one plant through the classroom relay (five updates per second, a delay of a fraction of a second on a local network). It is not a full-mission control room with physical consoles. The bridge station shows what concerns the engine: there is no visual scene, no radar and no chart.
- The team code keeps the stations of other groups out of a plant; like the instructor PIN it is not a security boundary.
- The kiosk mode and the instructor PIN keep trainees to their role; they are not a security boundary against a determined user.

## 4. Cross-reference: STCW competences of class C and D (Table 4-2) against exercises

| Exercise | Level | Time | A-III/1.4 | A-III/1.5 | A-III/1.6 | A-III/2.4 | A-III/4.2 |
|---|---|---|:-:|:-:|:-:|:-:|:-:|
| 1. Dead ship: restore electrical power | Operational | 30 min | ○ |  | ● |  |  |
| 2. Raise steam and prepare fuel oil | Operational | 60 min | ○ | ○ |  |  | ● |
| 3. Prepare main engine for departure | Operational | 45 min | ● | ○ |  |  |  |
| 4. Departure manoeuvring | Operational | 30 min | ● |  |  |  |  |
| 5. Sea watch: fresh water generator and fuel change-over | Operational | 90 min | ● | ○ |  | ○ |  |
| 6. Equipment anomalies at sea (fault finding) | Operational / Management | 45 min | ● | ○ |  |  |  |
| 7. Black-out at sea | Operational / Management | 25 min | ○ |  | ● |  |  |
| 8. Loss of steering gear | Operational | 20 min | ● |  | ○ |  |  |
| 9. Loss of propulsion: scavenge fire | Management | 30 min | ● |  |  |  |  |
| 10. Engine room flooding | Operational / Management | 20 min |  | ● |  |  |  |
| 11. Engine room fire | Management | 25 min | ● |  | ○ |  |  |
| 12. Arrival and finished with engines | Operational | 40 min | ● |  |  |  | ○ |
| 13. Pollution prevention watch: bilge, sludge and sewage | Operational | 75 min |  | ● |  |  |  |
| 14. Bunkering heavy fuel oil | Operational | 150 min |  | ● |  | ○ |  |
| 15. Ballasting through the treatment plant | Operational | 300 min |  | ● |  | ○ |  |
| 16. Shaft generator and turbo generator at sea | Management | 45 min | ○ |  | ● |  |  |
| 17. Entering an emission control area | Management | 60 min | ● | ○ |  |  |  |
| 18. Cargo discharge: power and inert gas | Operational / Management | 55 min | ○ | ● | ○ |  |  |
| 19. Earth fault tracing and protection tests | Operational / Electro-technical | 45 min |  |  | ● |  |  |
| 20. Remote control failure: manoeuvring from the local control stand | Operational | 30 min | ● |  |  |  |  |
| 21. Economical passage: just-in-time speed, trim and hull performance | Management | 90 min | ○ | ○ |  | ● |  |
| 22. Stop at sea for repairs: fuel valve change under a permit to work | Operational / Management | 80 min | ● | ○ |  |  |  |
| 23. Boiler water: sea water in the condensate | Operational / Management | 110 min | ○ |  |  |  | ● |
| 24. Fuel cleanliness: cat fines in the bunkers | Operational / Management | 75 min | ○ | ● |  |  |  |
| 25. Tropical waters: humid air, condensate and the turbocharger bypass valve | Operational | 70 min | ● | ○ |  |  |  |
| 26. Cylinder oil for the fuel in use: feed rate and drain oil analysis | Operational / Management | 75 min | ○ | ○ |  | ● |  |
| 27. Generator engines: local start after overhaul, exhaust temperature deviation | Operational | 60 min | ● |  | ○ |  |  |
| 28. Air conditioning in hot weather: load, fresh air and a plant that loses its charge | Operational | 120 min | ● | ○ |  |  |  |
| 29. Domestic fresh water: a hydrophore that loses its air, and hot water that runs too hot | Operational | 120 min | ○ | ● |  |  |  |
| 30. Provision plant: stores on board and a room that will not come down | Operational | 240 min | ○ | ● |  |  |  |
| 31. Fuel separators: a new fuel, the gravity disc and a cold feed | Operational | 150 min | ○ | ● |  |  |  |
| 32. Starting air compressors: reading a two-stage machine | Operational | 150 min | ● | ○ |  |  |  |
| 33. Fresh water generator: half the water | Operational | 150 min | ● | ○ |  |  |  |
| 34. Boiler: black smoke in port | Operational | 120 min | ● | ○ |  |  |  |
| 35. Steering gear: losing oil at sea | Operational | 60 min | ● | ○ |  |  |  |
| 36. Hydraulic power supply: leaking high-pressure pipe | Operational | 50 min | ● | ○ |  |  |  |
| 37. Stern tube: aft seal damaged by a fishing line | Operational | 60 min | ● | ○ |  |  |  |
| 38. Turbocharger surging: compressor fouled by dust | Operational | 45 min | ● |  |  |  |  |
| 39. Fire on deck: fire main burst in the engine room, emergency fire pump | Operational | 40 min | ○ | ● |  |  |  |
| 40. River passage in ballast: muddy water, a blocked cooler and the sea chests | Operational | 45 min | ○ | ● |  |  |  |
| 41. Boiler in port: a water level that lies | Operational | 40 min | ● | ○ |  |  |  |
| 42. At sea: oil mist rising in one crankcase compartment | Operational / Management | 50 min | ● | ○ |  |  |  |
| 43. At sea: gas in the jacket cooling water | Operational / Management | 45 min | ● | ○ |  |  |  |
| 44. At sea: fuel oil pressure falling and swinging | Operational | 45 min | ● | ○ |  |  |  |
| 45. Departure: the main engine does not turn on starting air | Operational | 50 min | ● | ○ |  |  |  |
| 46. At sea: soot fire in the exhaust gas economiser | Operational | 75 min | ● | ○ |  |  |  |
| 47. At sea: bilge water discharge with 15 ppm equipment that has to be tested first | Operational | 80 min |  | ● |  |  |  |
| 48. At sea: control air pressure falling | Operational | 60 min | ● |  | ○ |  |  |
| 49. In port: weekly test of the emergency generator | Operational | 75 min | ○ |  | ● |  |  |
| 50. At sea: prepare the waste oil and burn it | Operational | 120 min | ○ | ● |  |  |  |
| 51. At sea: the sewage plant upset | Operational | 90 min | ○ | ● |  |  |  |
| 52. At sea: engine room fire, release of the CO₂ system | Management | 50 min |  | ○ |  |  | ● |
| 53. At sea in hot weather: the engine room gets too hot | Operational | 90 min | ● | ○ |  |  |  |
| 54. At sea: a bilge well that fills and a pump that does not lift | Operational | 100 min | ● | ○ |  |  |  |
| 55. In port: starting the cargo hydraulic power packs | Operational | 90 min | ○ |  | ● |  |  |
| 56. Arrival: the bow thruster and the power management | Operational | 40 min | ○ |  | ● |  |  |
| 57. Unattended machinery space at night: fire on a generator engine | Operational / Management | 30 min | ● |  | ○ |  |  |
| 58. De-ballasting through the treatment plant: stripping and the D-2 standard | Operational / Management | 300 min |  | ● |  | ○ |  |
| 59. Cargo discharge: the hydraulic power packs under full load | Operational / Management | 150 min | ○ | ● | ○ |  |  |
| 60. Cargo heating at sea in winter: the steam balance and a leaking coil | Management | 90 min | ● | ○ |  |  |  |
| 61. Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power | Operational / Management | 90 min | ● |  | ○ |  |  |
| 62. Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam system | Operational / Management | 60 min | ○ | ○ |  |  | ● |
| 63. Generator engines: the stand-by set not ready, a clogging LO filter and a sticking thermostat | Operational | 60 min | ● |  | ○ | ○ |  |
| 64. Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of oil and a hot main bearing | Operational / Management | 60 min | ● | ○ | ○ | ○ |  |
| 65. Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement and a sensor that lies | Operational / Management | 45 min | ● |  |  |  |  |
| 66. Engine control system: a control unit fails, a cylinder unit fails, a power supply on battery | Operational / Management | 60 min | ● |  |  | ○ |  |
| 67. Hull protection in port: a reference electrode fails, divers for a hull inspection, the copper anode of a sea chest gone | Operational | 60 min | ○ |  | ● |  |  |
| 68. Cargo vapour in a ballast tank: the gas detection alarm, the deck, and the unit shut down by its own cabinet | Operational / Management | 60 min |  | ● |  | ○ |  |
| 69. Undocking day: the electrode renewed, blanks off, the dock flooded, the own sea water back, shore power off, out of the dock | Operational / Management | 120 min | ● |  |  | ○ |  |
| 70. Gas fuel at sea: the change-over to dual fuel, a leak into the double wall, the gas stopped by hand and restored after the repair | Operational / Management | 90 min | ● |  |  | ○ |  |
| 71. LNG bunkering by road tanker: the checklist and the agreement, the line cooled down, the transfer with its stops, the delivery note | Operational / Management | 120 min |  | ● |  | ○ |  |
| 72. Passing the barred speed range: manoeuvring with a degraded damper, then a cylinder cut out near the 3rd-order critical | Operational / Management | 60 min | ● |  |  | ○ |  |
| 73. Crankshaft deflections and main bearing clearances in port: a worn bearing found and renewed, the records | Management | 120 min | ● |  |  | ○ |  |
| 74. Crankcase explosion at sea with the oil mist detector out of order: the drill after the explosion | Operational / Management | 90 min | ● | ○ |  |  |  |
| 75. Enclosed space entry: No.1 water ballast tank inspected after ten days closed - the meters, the ventilation, the permit, the fan trip | Operational / Management | 120 min | ○ | ● |  |  |  |
| 76. Engine room flooding at sea: a main sea water pipe bursts at the tank top - the pumps on the bilge, the line isolated, the stability | Operational / Management | 90 min | ○ | ● |  |  |  |
| 77. Steam on deck for the cargo heating: the cold line warmed through, the condensate that collects, the trap and the insulation | Operational | 75 min | ○ |  |  |  | ● |
| 78. Short circuit in a starter at manoeuvring: the generator breaker settings a service engineer left behind, selectivity or blackout | Management | 60 min | ○ | ● |  |  |  |
| 79. Unburnt fuel in a standing boiler furnace: the smell at the burner front, the burner in AUTO, the purge that makes the spark safe | Operational | 60 min |  | ○ |  |  | ● |
| 80. Heavy weather on the beam: synchronous rolling, the sumps and the boiler, racing, and the advice to the bridge | Operational | 75 min | ● | ○ |  |  |  |
| 81. A battery module warming up at manoeuvring: the cooling unit, the management’s trip, the gas alarm, the water mist | Management | 60 min | ○ | ● |  |  |  |
| 82. The vibration round finds a bearing: zone C on No.1 SW pump, the trend, the change-over, the overhaul before the failure | Management | 60 min | ● |  |  | ○ |  |
| 83. A paraffinic delivery: the spot test before the hose, segregation, the heel, the tank heating, the purifier set for the cat fines | Management | 95 min | ○ | ○ |  | ● |  |
| 84. Sludge in the fuel system at sea after a commingled transfer: the purifier, the auto filter, the fuel pumps, the clean tank | Management | 60 min | ○ | ○ |  | ● |  |
| 85. Approaching a port that prohibits open-loop discharge: closed loop before the limit, the bleed-off treatment, the allowance, the record | Management | 60 min | ● | ○ |  |  |  |
| 86. Decanting the slop tank after crude oil washing: the monitor started, the interface watched, the discharge stopped by the operator, the 50-mile line, the Oil Record Book | Management | 60 min |  | ● |  | ○ |  |
| 87. Ballast water exchange at sea: the step checked on the loading computer, the fore peak by the sequential method, a wing tank by flow-through, the draughts, the slack tanks, the record | Management | 240 min |  | ○ |  | ● |  |
| 88. Crude oil washing of COT 2P during the discharge: the checks, the programme, the stripping, the inert gas condition lost and regained, the dips and the record | Management | 90 min | ○ | ● |  |  |  |
| 89. Gas-freeing COT 2P for a survey after the purge: the readings at three levels, the bottom not yet purged, the tank isolated from the main, the fans, the generator fault, the fan failure, gas-free for entry | Management | 300 min | ○ | ● |  |  |  |
| 90. The fire detection system on a night at sea: a cooking-smoke alarm, a loop fault, hot work in the workshop with the detectors disconnected, and a real fire in the purifier room | Operational | 90 min | ○ |  | ● |  |  |
| 91. Cylinder condition at the port call: the calliper, the scavenge port inspection, the unit to overhaul, the piston overhaul and the running-in prepared | Management | 120 min | ● |  |  |  |  |
| 92. The power reserve in a gale: the engine power limit released by the master, the reserve used and recorded, the limit reset, the notification; later the limiter fails and the power exceeds the limit | Management | 100 min | ● |  | ○ |  |  |
| 93. Shore power at the berth: the cable and its pilot loop, the energising, the transfer to the shore, the supply lost on a port restriction, the ship restored and reconnected, the transfer back before the cargo discharge | Operational | 100 min | ○ |  | ● |  |  |
| 94. Boiler survey in the dock: emptied, opened and inspected, the wasted plates gauged, a smoke tube plugged, the hydrostatic test with a weeping door, ready for steam | Operational / Management | 170 min | ● |  |  |  | ○ |
| 95. Boiler safety devices with the surveyor: the steam gauge reads high, the low-water cut-off does not trip, safety valve No.1 is set too high, the accumulation of pressure, the valves sealed, back in service | Operational / Management | 150 min | ○ |  |  |  | ● |
| 96. Black smoke from the funnel in waters with a 20 % rule: the camera, the source, the smoke gone within three minutes, the damper linkage, an opacity meter that does not tell the truth, the record | Operational | 60 min | ● | ○ |  |  |  |
| 97. Internal communication, the calls of a watch before arrival: a notice repeated back, all lines tried, a weak sound-powered line, the generators changed over, a slow-down told at once, the engine stopped with permission | Operational | 70 min | ● |  | ○ |  |  |
| 98. The round: the alarm list is empty and five things are wrong; found with eyes, ears, hand and nose, entered in the round sheet, reported and put right | Operational | 90 min | ● | ○ |  |  |  |
| 99. Medium-speed ship, departure: two engines made ready, started and clutched in, out of port on the combinator | Operational | 62 min | ● | ○ |  |  |  |
| 100. Medium-speed ship, slow steaming: one engine or two? An engine taken off the shaft, kept ready, and back in service when the plan changes | Operational / Management | 95 min | ● |  |  | ○ |  |
| 101. Medium-speed ship, at sea: a main bearing getting hot, the engine taken off before the safety system does it, the crankcase opened when it has cooled down | Operational / Management | 100 min | ● | ○ |  |  |  |
| 102. Medium-speed ship, arrival: the propeller pitch does not follow – a worn pump, then a sticking valve, and the blades moved by hand at the power pack | Operational | 62 min | ● | ○ |  |  |  |
| 103. Medium-speed ship, at sea: the gear oil filter clogs, and a clutch that slips | Operational / Management | 75 min | ● | ○ |  |  |  |
| 104. Medium-speed ship, at sea: two engines, one load, and both have something – compared with each other and with the shop trial, washed, and an injector changed under way | Management | 110 min | ● |  |  |  |  |
| 105. Medium-speed ship, constant speed: the shaft generator alone on the switchboard, load sharing lost, and back to the combinator before the traffic | Operational | 75 min | ○ |  | ● |  |  |
| 106. Medium-speed ship, open sea: the pitch hydraulics lost – the shaft stopped, the blades pumped to the ahead position by hand and locked, under way again | Operational / Management | 70 min | ● | ○ |  |  |  |

● main competence of the exercise · ○ also exercised

### Exercises per competence

**Table A-III/1.4 Operate main and auxiliary machinery and associated control systems.** 93 exercises: 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 48, 49, 50, 51, 53, 54, 55, 56, 57, 59, 60, 61, 62, 63, 64, 65, 66, 67, 69, 70, 72, 73, 74, 75, 76, 77, 78, 80, 81, 82, 83, 84, 85, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106.

**Table A-III/1.5 Operate fuel, lubrication, ballast and other pumping systems and associated control systems.** 67 exercises: 2, 3, 5, 6, 10, 13, 14, 15, 17, 18, 21, 22, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 43, 44, 45, 46, 47, 50, 51, 52, 53, 54, 58, 59, 60, 62, 64, 68, 71, 74, 75, 76, 78, 79, 80, 81, 83, 84, 85, 86, 87, 88, 89, 96, 98, 99, 101, 102, 103, 106.

**Table A-III/1.6 Operate electrical, electronic and control systems.** 23 exercises: 1, 7, 8, 11, 16, 18, 19, 27, 48, 49, 55, 56, 57, 59, 61, 63, 64, 67, 90, 92, 93, 97, 105.

**Table A-III/2.4 Manage fuel, lubrication and ballast operations.** 21 exercises: 5, 14, 15, 21, 26, 58, 63, 64, 66, 68, 69, 70, 71, 72, 73, 82, 83, 84, 86, 87, 100.

**Table A-III/4.2 For keeping a boiler watch: maintain the correct water levels and steam pressures.** 9 exercises: 2, 12, 23, 52, 62, 77, 79, 94, 95.

### Knowledge, understanding and proficiency covered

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
|---|---|---|---|---|
| 1. Dead ship: restore electrical power | Dead ship (cold) | 9 | 95 | – |
| 2. Raise steam and prepare fuel oil | In port - one generator running | 8 | 100 | – |
| 3. Prepare main engine for departure | In port - plant warm | 9 | 100 | – |
| 4. Departure manoeuvring | Stand-by for departure | 11 | 100 | – |
| 5. Sea watch: fresh water generator and fuel change-over | Full away at sea | 9 | 110 | – |
| 6. Equipment anomalies at sea (fault finding) | Full away at sea | 7 | 95 | 5 |
| 7. Black-out at sea | Full away at sea | 7 | 105 | 1 |
| 8. Loss of steering gear | Full away at sea | 6 | 110 | 2 |
| 9. Loss of propulsion: scavenge fire | Full away at sea | 6 | 110 | 2 |
| 10. Engine room flooding | Full away at sea | 5 | 105 | 1 |
| 11. Engine room fire | Full away at sea | 6 | 105 | 1 |
| 12. Arrival and finished with engines | Full away at sea | 9 | 100 | – |
| 13. Pollution prevention watch: bilge, sludge and sewage | Full away at sea | 10 | 125 | – |
| 14. Bunkering heavy fuel oil | In port - plant warm | 9 | 110 | – |
| 15. Ballasting through the treatment plant | In port - plant warm | 7 | 100 | – |
| 16. Shaft generator and turbo generator at sea | Full away at sea | 7 | 100 | – |
| 17. Entering an emission control area | Full away at sea | 7 | 105 | 1 |
| 18. Cargo discharge: power and inert gas | In port - plant warm | 10 | 105 | 1 |
| 19. Earth fault tracing and protection tests | Full away at sea | 13 | 115 | 3 |
| 20. Remote control failure: manoeuvring from the local control stand | Stand-by for departure | 15 | 105 | 1 |
| 21. Economical passage: just-in-time speed, trim and hull performance | Full away at sea | 9 | 105 | 1 |
| 22. Stop at sea for repairs: fuel valve change under a permit to work | Full away at sea | 10 | 115 | 1 |
| 23. Boiler water: sea water in the condensate | Full away at sea | 9 | 105 | 1 |
| 24. Fuel cleanliness: cat fines in the bunkers | Full away at sea | 8 | 100 | 1 |
| 25. Tropical waters: humid air, condensate and the turbocharger bypass valve | Full away at sea | 7 | 100 | 2 |
| 26. Cylinder oil for the fuel in use: feed rate and drain oil analysis | Full away at sea | 8 | 105 | 1 |
| 27. Generator engines: local start after overhaul, exhaust temperature deviation | Full away at sea | 9 | 105 | 1 |
| 28. Air conditioning in hot weather: load, fresh air and a plant that loses its charge | Full away at sea | 8 | 105 | 1 |
| 29. Domestic fresh water: a hydrophore that loses its air, and hot water that runs too hot | In port - plant warm | 10 | 110 | 2 |
| 30. Provision plant: stores on board and a room that will not come down | In port - plant warm | 10 | 105 | 1 |
| 31. Fuel separators: a new fuel, the gravity disc and a cold feed | Full away at sea | 8 | 105 | 1 |
| 32. Starting air compressors: reading a two-stage machine | Full away at sea | 8 | 110 | 2 |
| 33. Fresh water generator: half the water | Full away at sea | 8 | 110 | 2 |
| 34. Boiler: black smoke in port | In port - plant warm | 6 | 110 | 2 |
| 35. Steering gear: losing oil at sea | Full away at sea | 6 | 105 | 1 |
| 36. Hydraulic power supply: leaking high-pressure pipe | Full away at sea | 5 | 105 | 1 |
| 37. Stern tube: aft seal damaged by a fishing line | Full away at sea | 6 | 105 | 1 |
| 38. Turbocharger surging: compressor fouled by dust | Full away at sea | 5 | 105 | 1 |
| 39. Fire on deck: fire main burst in the engine room, emergency fire pump | Full away at sea | 6 | 105 | 1 |
| 40. River passage in ballast: muddy water, a blocked cooler and the sea chests | Full away at sea | 6 | 105 | 1 |
| 41. Boiler in port: a water level that lies | In port - plant warm | 6 | 105 | 1 |
| 42. At sea: oil mist rising in one crankcase compartment | Full away at sea | 7 | 105 | 1 |
| 43. At sea: gas in the jacket cooling water | Full away at sea | 7 | 105 | 1 |
| 44. At sea: fuel oil pressure falling and swinging | Full away at sea | 6 | 105 | 1 |
| 45. Departure: the main engine does not turn on starting air | Stand-by for departure | 6 | 105 | 1 |
| 46. At sea: soot fire in the exhaust gas economiser | Full away at sea | 6 | 105 | 1 |
| 47. At sea: bilge water discharge with 15 ppm equipment that has to be tested first | Full away at sea | 6 | 105 | 1 |
| 48. At sea: control air pressure falling | Full away at sea | 5 | 105 | 1 |
| 49. In port: weekly test of the emergency generator | In port - plant warm | 6 | 105 | 1 |
| 50. At sea: prepare the waste oil and burn it | Full away at sea | 7 | 105 | 1 |
| 51. At sea: the sewage plant upset | Full away at sea | 6 | 105 | 1 |
| 52. At sea: engine room fire, release of the CO₂ system | Full away at sea | 7 | 110 | 2 |
| 53. At sea in hot weather: the engine room gets too hot | Full away at sea | 6 | 110 | 2 |
| 54. At sea: a bilge well that fills and a pump that does not lift | Full away at sea | 7 | 115 | 3 |
| 55. In port: starting the cargo hydraulic power packs | In port - plant warm | 6 | 110 | 2 |
| 56. Arrival: the bow thruster and the power management | Stand-by for departure | 7 | 105 | 1 |
| 57. Unattended machinery space at night: fire on a generator engine | Full away at sea | 7 | 100 | 1 |
| 58. De-ballasting through the treatment plant: stripping and the D-2 standard | In port - plant warm | 9 | 105 | 1 |
| 59. Cargo discharge: the hydraulic power packs under full load | In port - plant warm | 9 | 105 | 1 |
| 60. Cargo heating at sea in winter: the steam balance and a leaking coil | Full away at sea | 7 | 105 | 1 |
| 61. Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power | Stand-by for departure | 8 | 105 | 1 |
| 62. Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam system | In port - plant warm | 9 | 100 | – |
| 63. Generator engines: the stand-by set not ready, a clogging LO filter and a sticking thermostat | Full away at sea | 6 | 100 | – |
| 64. Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of oil and a hot main bearing | Full away at sea | 6 | 100 | – |
| 65. Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement and a sensor that lies | Full away at sea | 7 | 100 | – |
| 66. Engine control system: a control unit fails, a cylinder unit fails, a power supply on battery | Full away at sea | 6 | 100 | – |
| 67. Hull protection in port: a reference electrode fails, divers for a hull inspection, the copper anode of a sea chest gone | In port - plant warm | 7 | 100 | – |
| 68. Cargo vapour in a ballast tank: the gas detection alarm, the deck, and the unit shut down by its own cabinet | Full away at sea | 7 | 100 | – |
| 69. Undocking day: the electrode renewed, blanks off, the dock flooded, the own sea water back, shore power off, out of the dock | In dry dock - shore power, hull work in progress | 9 | 100 | – |
| 70. Gas fuel at sea: the change-over to dual fuel, a leak into the double wall, the gas stopped by hand and restored after the repair | Full away at sea | 8 | 100 | – |
| 71. LNG bunkering by road tanker: the checklist and the agreement, the line cooled down, the transfer with its stops, the delivery note | In port - plant warm | 10 | 100 | – |
| 72. Passing the barred speed range: manoeuvring with a degraded damper, then a cylinder cut out near the 3rd-order critical | Full away at sea | 8 | 100 | – |
| 73. Crankshaft deflections and main bearing clearances in port: a worn bearing found and renewed, the records | In port - plant warm | 8 | 100 | – |
| 74. Crankcase explosion at sea with the oil mist detector out of order: the drill after the explosion | Full away at sea | 9 | 100 | – |
| 75. Enclosed space entry: No.1 water ballast tank inspected after ten days closed - the meters, the ventilation, the permit, the fan trip | In port - plant warm | 9 | 100 | – |
| 76. Engine room flooding at sea: a main sea water pipe bursts at the tank top - the pumps on the bilge, the line isolated, the stability | Full away at sea | 9 | 100 | – |
| 77. Steam on deck for the cargo heating: the cold line warmed through, the condensate that collects, the trap and the insulation | Full away at sea | 8 | 100 | – |
| 78. Short circuit in a starter at manoeuvring: the generator breaker settings a service engineer left behind, selectivity or blackout | Stand-by for departure | 8 | 100 | – |
| 79. Unburnt fuel in a standing boiler furnace: the smell at the burner front, the burner in AUTO, the purge that makes the spark safe | In port - plant warm | 7 | 100 | – |
| 80. Heavy weather on the beam: synchronous rolling, the sumps and the boiler, racing, and the advice to the bridge | Full away at sea | 8 | 100 | – |
| 81. A battery module warming up at manoeuvring: the cooling unit, the management’s trip, the gas alarm, the water mist | Stand-by for departure | 8 | 100 | – |
| 82. The vibration round finds a bearing: zone C on No.1 SW pump, the trend, the change-over, the overhaul before the failure | Full away at sea | 9 | 100 | – |
| 83. A paraffinic delivery: the spot test before the hose, segregation, the heel, the tank heating, the purifier set for the cat fines | In port - plant warm | 8 | 100 | – |
| 84. Sludge in the fuel system at sea after a commingled transfer: the purifier, the auto filter, the fuel pumps, the clean tank | Full away at sea | 8 | 100 | – |
| 85. Approaching a port that prohibits open-loop discharge: closed loop before the limit, the bleed-off treatment, the allowance, the record | Full away at sea | 9 | 100 | – |
| 86. Decanting the slop tank after crude oil washing: the monitor started, the interface watched, the discharge stopped by the operator, the 50-mile line, the Oil Record Book | Full away at sea | 8 | 100 | – |
| 87. Ballast water exchange at sea: the step checked on the loading computer, the fore peak by the sequential method, a wing tank by flow-through, the draughts, the slack tanks, the record | Full away at sea | 7 | 100 | – |
| 88. Crude oil washing of COT 2P during the discharge: the checks, the programme, the stripping, the inert gas condition lost and regained, the dips and the record | In port - plant warm | 9 | 100 | – |
| 89. Gas-freeing COT 2P for a survey after the purge: the readings at three levels, the bottom not yet purged, the tank isolated from the main, the fans, the generator fault, the fan failure, gas-free for entry | In port - plant warm | 9 | 100 | – |
| 90. The fire detection system on a night at sea: a cooking-smoke alarm, a loop fault, hot work in the workshop with the detectors disconnected, and a real fire in the purifier room | Full away at sea | 10 | 100 | – |
| 91. Cylinder condition at the port call: the calliper, the scavenge port inspection, the unit to overhaul, the piston overhaul and the running-in prepared | In port - plant warm | 9 | 100 | – |
| 92. The power reserve in a gale: the engine power limit released by the master, the reserve used and recorded, the limit reset, the notification; later the limiter fails and the power exceeds the limit | Full away at sea | 10 | 100 | – |
| 93. Shore power at the berth: the cable and its pilot loop, the energising, the transfer to the shore, the supply lost on a port restriction, the ship restored and reconnected, the transfer back before the cargo discharge | In port - plant warm | 10 | 100 | – |
| 94. Boiler survey in the dock: emptied, opened and inspected, the wasted plates gauged, a smoke tube plugged, the hydrostatic test with a weeping door, ready for steam | In dry dock - shore power, hull work in progress | 10 | 100 | – |
| 95. Boiler safety devices with the surveyor: the steam gauge reads high, the low-water cut-off does not trip, safety valve No.1 is set too high, the accumulation of pressure, the valves sealed, back in service | In port - plant warm | 10 | 100 | – |
| 96. Black smoke from the funnel in waters with a 20 % rule: the camera, the source, the smoke gone within three minutes, the damper linkage, an opacity meter that does not tell the truth, the record | In port - plant warm | 8 | 105 | 2 |
| 97. Internal communication, the calls of a watch before arrival: a notice repeated back, all lines tried, a weak sound-powered line, the generators changed over, a slow-down told at once, the engine stopped with permission | Full away at sea | 13 | 145 | 2 |
| 98. The round: the alarm list is empty and five things are wrong; found with eyes, ears, hand and nose, entered in the round sheet, reported and put right | Full away at sea | 16 | 165 | 5 |
| 99. Medium-speed ship, departure: two engines made ready, started and clutched in, out of port on the combinator | MT TRAINING MOON: in port, plant warm | 10 | 105 | – |
| 100. Medium-speed ship, slow steaming: one engine or two? An engine taken off the shaft, kept ready, and back in service when the plan changes | MT TRAINING MOON: full away at sea | 8 | 100 | – |
| 101. Medium-speed ship, at sea: a main bearing getting hot, the engine taken off before the safety system does it, the crankcase opened when it has cooled down | MT TRAINING MOON: full away at sea | 7 | 105 | 1 |
| 102. Medium-speed ship, arrival: the propeller pitch does not follow – a worn pump, then a sticking valve, and the blades moved by hand at the power pack | MT TRAINING MOON: full away at sea | 8 | 110 | 2 |
| 103. Medium-speed ship, at sea: the gear oil filter clogs, and a clutch that slips | MT TRAINING MOON: full away at sea | 8 | 110 | 2 |
| 104. Medium-speed ship, at sea: two engines, one load, and both have something – compared with each other and with the shop trial, washed, and an injector changed under way | MT TRAINING MOON: full away at sea | 7 | 115 | 3 |
| 105. Medium-speed ship, constant speed: the shaft generator alone on the switchboard, load sharing lost, and back to the combinator before the traffic | MT TRAINING MOON: full away at sea | 7 | 105 | 1 |
| 106. Medium-speed ship, open sea: the pitch hydraulics lost – the shaft stopped, the blades pumped to the ahead position by hand and locked, under way again | MT TRAINING MOON: full away at sea | 6 | 100 | 1 |

The pass mark is 70 %. Briefings, objectives and guidance of every exercise are printed in the instructor guide.

11 ready-made training programmes put the exercises in order (../training-programmes.md, provided in addition):

| Programme | Level | Tables of the STCW Code | Days | Hours |
|---|---|---|---|---|
| Engine-room simulator · operational level | Operational | A-III/1 | 11 | 64.2 |
| Engine-room simulator · management level | Management | A-III/2 | 9 | 54.4 |
| Electro-technical officer · power, control and high voltage | Electro-technical | A-III/6 | 5 | 24.7 |
| Boiler watch and boiler survey | Operational | A-III/4, A-III/1 | 4 | 22.5 |
| Auxiliary machinery in depth | Operational | A-III/1, A-III/4 | 5 | 26.8 |
| Product tanker · cargo, ballast and tank atmosphere from the engine room | Operational / Management | A-III/1, A-III/2 | 6 | 31.8 |
| Protection of the marine environment from the engine room | Operational / Management | A-III/1, A-III/2 | 5 | 25.8 |
| Engine-room emergencies as a team | Operational / Management | A-III/1, A-III/2 | 4 | 23.2 |
| Gas-fuelled main engine and LNG bunkering | Operational / Management | A-III/1, A-III/2 | 2 | 8.3 |
| Medium-speed ship · two engines, clutches and a controllable-pitch propeller | Operational / Management | A-III/1, A-III/2 | 4 | 23.3 |
| Refresher · one day | Operational / Management | A-III/1, A-III/2 | 1 | 6.7 |
