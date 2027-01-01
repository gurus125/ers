# Engine Room Simulator

A web-based, full-mission style engine room simulator for marine engineering training.
It models the machinery plant of a generic 50,000 dwt product tanker on two ships: **MT TRAINING STAR** with a
slow-speed two-stroke main engine, and **MT TRAINING MOON** with two medium-speed four-stroke engines, clutches, a
reduction gear and a controllable-pitch propeller. It runs entirely in the browser – no installation, no server-side
code, no external libraries.

The exercise structure follows IMO Model Course 2.07 (Engine-Room Simulator) and the STCW
A-III/1 and A-III/2 competences. The vessel, the models and the graphics are original.

## Running it

The simulator is a static web site. Serve the folder with any web server and open it in a current
Chrome, Edge or Firefox:

```bash
node tools/serve.mjs 8080
```

then browse to `http://localhost:8080/`. Any other static host works as well (nginx, IIS,
GitHub Pages, `python3 -m http.server`). Opening `index.html` directly from disk does not work,
because browsers block JavaScript modules on `file://` – for that, make the standalone file.

### Standalone file (no server, no installation)

```bash
npm run bundle
```

writes `dist/engine-room-simulator.html`: the whole simulator – program, style sheet and the ten
initial conditions – in one file of about 6.3 MB. Copy it to a laptop or a USB stick and open
it by double-click in a current Chrome, Edge or Firefox; nothing is installed and no network is
needed. It is the same code as the served simulator, joined by `tools/bundle.mjs` without any other
software; snapshots, the autosave and recordings are kept by the browser as usual, and further
screens of the same plant open with **⧉**. The classroom network, watch teams and collected results
are not available in it, because they need the relay of `tools/serve.mjs`. Make the file again
after every update of the simulator; its release number is shown on the *Session & exercises* page.

Each trainee station is simply a browser window; one PC per trainee or per watch team. A station
with several monitors opens further windows of the same plant with the **⧉** button of the top bar –
control room on one screen, engine room mimics on the next. The first window runs the plant, the
others show and operate it; **N** hides the page list.

### Classroom network

`tools/serve.mjs` also contains a small relay, so that every browser that opens the simulator from
the same server becomes a station of one classroom:

```bash
node tools/serve.mjs 8080 --pin 1234
```

Trainees browse to `http://<instructor-pc>:8080/`. On the **Classroom network** page the instructor
sees every station (exercise, score, alarms, engine and switchboard state), can send initial
conditions, exercises, malfunctions, bridge orders, freeze / speed and messages to selected
stations, and can view a trainee's plant. The page *Programmes & records* holds the training
programmes, the groups with their trainees and the records (below). Commands are accepted only with the PIN given on the
command line, and stations that have not entered the PIN are trainee stations: the Instructor station
page (malfunction library, active faults) is hidden on them. This keeps honest trainees from
peeking; it is not a security boundary against someone who opens the browser developer tools. What one station can do to another one is limited all the same: results, courses and recordings are taken only from the station
they belong to, and words that come from another station are shown as words and never become a part of the page. Without the relay (any other static host) the simulator works as a stand-alone
station and the classroom page is simply inactive. The relay keeps the plants in memory, needs no
database and no internet connection. Results and training data are files on the server (with `--https` also its certificate and key), in the folder
`results/` or in another one given with `--data <folder>`.

**A full class.** The table of the stations is made for forty of them. It counts numbers in names as numbers (PC 2 before PC 10), is sorted by any column and searched by station, person or
exercise, and it says who needs help: a station without contact, a black-out, an engine shut down, an alarm that nobody has acknowledged for three minutes, a watch in which nobody has done anything for ten.

**The recording of every exercise** goes to the server when the exercise ends. The instructor opens it from the list of results with REPLAY and sees the whole exercise again on the instructor's own PC, on every page and at any speed,
also when that station has long loaded another plant or is switched off. LOOK BACK does the same with an exercise that is still running, without disturbing it. The server keeps the last 200 recordings
(`--recordings n` for another number, 0 for none); one hour takes about 2.5 MB.

Before the first lesson the server and the network of the room can be tried out from any other computer with a class that is played by a program:

```bash
node tools/load.mjs 40 http://<instructor-pc>:8080 --pin 1234
```

It loads the page for all stations at once, reports for them and shares the plants of eight teams, and prints how long everything took. It writes no results.

### Training programmes and records

The page *Programmes & records* puts the exercises in the order of a course:

- **Ready-made programmes** – operational level (10 days), management level (9 days), electro-technical
  officer, boiler watch, auxiliary machinery, product tanker, protection of the marine environment,
  emergencies as a team, gas-fuelled engine, medium-speed ship, refresher: 56 days, 312 hours with briefing,
  planning, exercise and debriefing. They are proposals, checked against section A-I/12 of the STCW Code as far
  as a time-table can show it; the centre copies and changes them (`docs/training-programmes.md`).
- **At the station** – the plan of the day, the briefing sheet of every exercise, and who sits there:
  results belong to people, not to a PC. In a watch team the people of all its stations share the result.
- **Assessment** – an exercise started as an assessment shows no hints; guided procedures, help and
  replay are closed until it ends. Leaving it early is recorded, and so is an exercise continued from a
  saved state. The score does not decide: an assessor does, for each trainee, with a sheet for
  resources, communication, leadership, situational awareness and use of the team's experience.
- **Records** – attendance, progress by exercise and by competence of tables A-III/1, 2, 4 and 6, hours
  at the simulator in real time, a printed record of the course for each trainee (a record of training,
  not a certificate), and the exercises in numbers.
- **Personal data** stay on the server of the centre. Without a PIN everybody on the network could read
  them, and the page says so. A person can be taken out of all records with one button.

### Watch drills

An exercise that a trainee has worked, or has heard of from another one, is no surprise any more. A **watch drill** is a quiet
watch, at sea or in port, in which something goes wrong that nobody has announced. It is made from a number: the same number, level, group of
machinery and condition of the ship give the same drill on every station and at any time. There are drills for both ships.

- **Level 1** one malfunction with an alarm; **level 2** two in different systems; **level 3** the trainee is not told how many, some show in the
  readings only, some lead to a shut-down or a black-out if nothing is done.
- **Chosen by what there is to see.** All malfunctions were measured on the model, at sea and in port: which alarm comes first and when, how
  many follow, what slows down, shuts down or blacks out, which readings move (`tools/faultsigns.mjs`), for each ship by itself. A drill takes only those that a watch-keeper
  is able to find in that condition.
- **Nothing is given away.** The objectives about the malfunctions - found and reported, in good time, put right - and the score stay closed until
  the end. Then the debriefing names each malfunction with its times, what there would have been to see without any action, and the repair.
- **For the instructor** the solution is on the Classroom page; all stations get the same drill or each another one. The training programmes contain
  drills as sessions, and TO THE EDITOR makes an exercise of the centre from a drill.

The same measurement helps to choose a malfunction by hand: the library on the Instructor station shows the signs at sea and in port and
chooses by them, for example those without an alarm.

### Examination: oral, practical, self-study

The page *Examination* asks questions on the competences of tables A-III/1, A-III/2, A-III/4 and A-III/6 of the STCW Code and on this ship, and helps a person to examine another one at the simulator.

- **The questions.** 263 questions with 1 274 key points were written for this simulator. 203 more are made from the ship itself: alarms, normal values and limits, where a machine
  stands and what it is for, operations to be shown on the plant. 279 cases come from the measured signs of the malfunctions: "this alarm, then these readings: what has
  happened?" All of them are printed in `docs/question-bank.md`. They are questions of the simulator, not those of an administration.
- **Self-study** at any station: answer first, then look at the key points. What was not known comes again on the same day, what was known after one, two, four, eight days and so on.
- **A paper from a number.** "oow-4711" is the same paper on every station. The examiner exchanges, removes or adds questions and prints the paper, with the key points only for the examiner.
- **Held at two screens.** The question stands above every page at the candidate, who answers by word, in writing or at the plant; help, guided procedures and the questions
  are closed there. The examiner sees the key points and ticks them. In a demonstration the plant itself ticks the steps that are done; for the question "where is it?" the candidate walks there.
- **The practical part** is an exercise without hints at the same station; its result goes into the record.
- **The decision is that of a person.** The program adds up the key points and says what speaks for or against "competence shown"; the examiner decides, with a remark, and may disagree at every
  question. The record is printed and kept with those of the training. It is a record of an examination at this simulator, **not a certificate**; whether an administration takes it into account, it decides itself.
- **Questions of the centre** are written on the same page. The page shows for every question how often it was put and how it was answered, so that questions that are too easy or misunderstood can be found.

### Debriefing: the course of the exercise

The page *Debriefing* puts a whole exercise on one time axis. It answers the questions of a debriefing: what was ordered, what went wrong and when, what did the alarm system say, who
did what, and how long did it take?

- **One lane for each kind of event**: orders of the bridge, malfunctions from the moment they were set until they were put right, every alarm with the time nobody had acknowledged it, the number of alarms
  standing, actions (one line for each station of a watch team), telephone calls, objectives, notes of the instructor.
- **Curves** of four readings of the log book with the limits of their alarms. The program chooses those the malfunctions move; any other can be taken. The recorder looks at the plant at every step,
  so a pressure that was gone for half a second is in the curve.
- **Into the replay from any moment**: point at the figure and read the values, click, REPLAY FROM. From there RESUME FROM HERE lets the trainee try again.
- **In numbers**: alarms in the whole exercise and in the busiest ten minutes, the time until they were acknowledged, the worst value of each with its limit; for every malfunction the first alarm, the first action after it, the report and the repair.
- **Notes of the instructor** are written while the exercise runs and stand at their moment.
- **After the lesson**: in a classroom the course is kept with the result, and with it the whole recording of the exercise (see *Classroom network*). The instructor opens it with COURSE in the list of results when the station has long loaded another plant. It is printed with the debriefing report.

Malfunctions and notes are shown when the exercise has ended, not before. The alarm list gives the value of each channel with its unit, the worst value since the condition began and the limit, and finds a channel by its tag or by words.

### Watch team: several stations, one plant

Stations of a classroom can operate **one** plant together. The station that runs the plant enters a
team code on the Classroom network page and opens it for a team; the others select that station and a
role and join:

| Role | Opens on | May operate |
|---|---|---|
| Control room, Engine room, Switchboard | main engine control, plant overview, main switchboard | the whole plant |
| Bridge | **Navigation bridge** page: telegraph, bridge panel of the remote control, steering stand, calls, group alarm panel | the plant and the telegraph orders |
| Observer | plant overview | nothing – watches only |

Freeze, time factor, initial conditions and exercises stay with the station that runs the plant and
with the instructor; malfunctions are for the instructor. The event log names the station behind
every action. A member's own plant is kept and comes back when it leaves the team. The instructor
joins the plant of any station with **LIVE** in the station list and works on it as if sitting there.
The plant is sent as changed values only (about 9 kB five times a second at sea); a team works on a local
network or over the internet.

### Telephone: one person calls another

Button **☎** in the top bar, or the key **T**, opens the ship's telephone under the top bar on every page: thirteen stations from the bridge to
the emergency generator room, each on the lines it has - telephone, sound-powered line, talk-back - and the public address.

- **Nobody at the other end?** Then the simulator answers for the bridge, the master, the chief engineer, the motorman and the others. They answer from what the
  plant does at that moment, repeat what they have understood, doubt a report that is not true, give or refuse permission to stop or turn the
  engine, and ring the telegraph after what was agreed. They never name a malfunction. If the bridge is not told of a black-out, a stop, a slow-down, a loss of
  steering, a fire or a flooding, it calls by itself and asks.
- **Somebody at the other end?** In a watch team the person at the called station picks up, and the two speak with each other: hold the button or the key **V**. The
  instructor joins the plant of a station with LIVE, takes over any station of the ship and calls or answers, or listens to a call between two trainees; both see that the instructor listens.
- **The noise is part of it.** Every space has the noise of the machines that run there. Beside a running engine the bell is not heard, the red lamp is
  seen; the headset is understood, the loudspeaker is not. "How do you read me?" is answered from 1 to 5.
- **Not recorded, not recognised.** The sentences to the simulated persons are chosen from a list. The voice between two persons goes through the relay to the other
  station, and to the instructor who listens, is not stored and not turned into text. The event log keeps who called whom, when, on which line, and the sentences chosen.

The browser gives a page the microphone only on the server itself or over https. For the other stations start the server with

```bash
node tools/serve.mjs 8080 --pin 1234 --https
```

It then answers on a second port as well (8081, or the one written after `--https`) with a certificate that it makes on this computer. No browser
knows who signed it, so each station shows a warning once: continue to the address, after comparing the fingerprint that the server prints. A centre with
a certificate of its own names it with `--cert <file> --key <file>`. Without https everything except the voice works, typed text included.

### Walk through the engine room

The page *Walk through the engine room* shows the machinery spaces in three dimensions: six decks from the floor plates to the emergency generator
room, 133 machines, ladders, pipes in their usual colours. What turns in the plant turns there. The needles of the local instruments stand where the plant
stands, a lamp burns when it burns on the starter, and what is wrong is there to be seen: water at a flange, steam, smoke, a flame, water over the floor plates, the dark after a black-out.

- **Walking**: W A S D and the arrow keys, a click on the floor or on a machine, a stick on a touch screen, or the list WALK TO with GO. A way takes the time
  that it takes; the emergency generator is reached through the accommodation and over the boat deck.
- **At a machine** its instruments, valves, push buttons and the telephone stand beside the picture. Main engine, generators and steering gear are taken over at their local stands. What is
  done there is done to the plant.
- **Look, listen, feel, smell.** 300 malfunctions leave a sign at their machine, each for one of the senses. Many of them give no alarm.
- **The round.** START ROUND opens a sheet with fourteen areas. Readings are written beside those of the round before, a finding with NOT IN ORDER. The closed sheet
  shows what was right, what was missed, where nobody has been, how much noise the person has taken and how long they were below without the dead-man alarm.
  A needle outside its green range for a good reason, for example because both pumps of a pair run, counts neither way; the sheet names the reason.
- **Safety belongs to it**: ear muffs, torch and dead-man alarm; the evacuation alarm, after which the person has to be out; water that is deeper than to the hip turns everybody back.
- **Watch drills** of the group *Found on a round only, no alarm comes* hide malfunctions that nobody notices from the control room.

No headset is needed, and none is supported. On a computer without three-dimensional graphics the plan of the deck and the list do the same work.

### Two ships, one engine room

The initial condition decides the ship. **MT TRAINING MOON** has the hull, the generators, the boiler, the cargo and ballast systems and all other auxiliary machinery of
MT TRAINING STAR; they are computed by the same models. What drives the propeller is another plant:

- **Two engines** with nine cylinders of 320 × 400 mm, 4 500 kW at 720 r/min each. Every one has its own turbocharger, charge air cooler, lubricating oil system and cooling water circuit, with attached pumps, electric
  stand-by pumps, pre-lubrication and preheating. Both hang on one fuel module and one set of starting air receivers.
- **Two clutches and a reduction gear** 6 : 1. A clutch slips while it closes, its plates get warm, and it can be made to slip for good.
- **A controllable-pitch propeller**: astern without stopping the shaft. Its hydraulic power pack, the local control there, a hand pump and the mechanical lock in the emergency ahead position belong to it.
- **The propulsion control**: one lever orders pitch and shaft speed together (combinator) or the pitch alone at constant speed for the shaft generator; start and clutch sequences with everything that can hold them up, load programme,
  load sharing, a load control that takes the pitch back, load reduction and shut-down of one engine while the other one drives the ship.
- **What can be learned with it** that the two-stroke ship cannot show: one engine or two for the speed that is asked, an engine taken off the shaft and opened at sea, two equal engines compared with each other, a clutch that slips, blades that do not follow.

78 malfunctions, 76 maintenance jobs, eight exercises (99 to 106), eight guided procedures, twelve check-lists and a training programme of four days belong to this ship alone; the list of pages, the alarm list, the malfunctions, the watch drills and the conditions of
the exercise editor follow the ship that is running. The page *Walk through the engine room* with the round, and the examination, exist for MT TRAINING STAR only so far.

## What is simulated

| Area | Content |
|---|---|
| Main engine | 6-cylinder 500 × 2000 mm two-stroke, 9000 kW @ 120 rpm, turbocharger with a compressor map (lines of constant speed, surge line, surging) and an exhaust gas bypass valve, scavenge air cooler with water mist catcher, auxiliary blowers, per-cylinder pressures and temperatures (each cylinder slightly different), indicator diagram, load diagram with live operating point, performance monitoring against shop-trial curves; hydraulic power supply of the electronically controlled engine (automatic and redundant filter, three engine-driven swash plate pumps, two electric start-up pumps, safety and accumulator block, six hydraulic cylinder units with inlet valves; start interlock, pressure set point following the load, load limit when the pumps are on full stroke); shaft line with thrust bearing, intermediate shaft bearing, oil-lubricated stern tube with gravity tanks for the loaded and the ballast draught, aft and forward seal, earthing device and torsion meter |
| Main engines of the medium-speed ship | Two nine-cylinder 320 × 400 mm four-stroke engines, 4 500 kW at 720 r/min each: air flow, compressor map with surge line, turbine, rotor, charge air cooler in two stages, governor, temperatures and pressures of every cylinder, heat balance; lubricating oil and high-temperature water of each engine with attached and stand-by pumps, coolers, thermostats, duplex filter, sump and expansion tank, purifier for either sump, pre-lubrication and preheating; starting sequence with slow turning; oil mist, bearing temperatures; page to compare the two engines with each other and with the shop trial |
| Gear, clutches and propeller of the medium-speed ship | Clutches with pressure, slip and temperature of the plates; gear with its oil system, bearings and thrust bearing, shaft brake; propeller by blade elements in all four quadrants with pitches from ahead to astern, hydraulic power pack with two pumps, filters, control valve, feedback, local control, hand pump and lock |
| Propulsion control of the medium-speed ship | Combinator and constant speed mode, control from bridge, control room, engine stands and power pack, start and clutch blocks in words, load programme, load sharing, load control of the pitch, load reduction and shut-down of each engine by itself, remote control failure with pitch and speed held |
| Remote control | Two-stroke ship: bridge / ECR / local control, telegraph with reply and sub-telegraph, request for bridge control, wrong-way alarm, start sequence on air, governor, scavenge-air and torque limiters, load-up programme, barred speed range with alarm, slow-down and shut-down system; local (emergency) stand with reversing lever, start air, fuel lever and emergency telegraph |
| Bridge | Navigation bridge page: telegraph handle, bridge panel of the remote control, shaft speed and speed log, steering stand with hand steering and autopilot, calls to the engine room, group alarm panel of the engine room |
| Ship | Fixed-pitch propeller of the two-stroke ship (four quadrants), hull resistance with weather, fouling, draught, trim and ice, sea state on the propeller (load swings, racing in heavy weather), steering and heading |
| Voyage and energy | Fuel and CO₂ account by consumer and grade reconciled with the tanks, fuel per mile and fuel cost, heat balance of the main engine, carbon intensity (EEOI, AER against the required CII with rating A–E), clean-ship speed and power curve with power excess and speed loss, best trim and its cost, just-in-time arrival, departure / noon / arrival reports with CSV export |
| Maintenance | Running hours of every machine, planned maintenance list with work due and overdue, 693 jobs under a permit to work with conditions tested against the plant (lock-off, valves, engine secured), two working parties, repairs that remove the defect found – 730 of the 778 malfunctions (the others are fires, circuits to isolate, and conditions from outside: weather, fuel, harbour, shore) – with cleaning in service and overhaul, work record |
| Electrical | 3 diesel generators with local panels at the engines (control position, start interlocks, emergency stop, exhaust temperature of every cylinder) and their auxiliaries in detail (wet sump with consumption and top-up, engine-driven and pre-lubricating pumps, LO cooler and duplex filter with their thermostat and differential pressure, jacket water with thermostat, expansion tank and electric preheater, charge air cooler, fuel leak-off tank, oil mist; fuel at the engine with the duplex filter and the clean leak fuel, nozzle cooling oil, turbocharger lubrication and turbine fouling, main bearing temperatures, exhaust before the turbocharger), shaft generator with converter, steam turbo generator, emergency generator, shore connection, synchroscope, synchronising lamps and manual synchronising, load-sharing modes, protection relays with adjustable settings and secondary injection test, preferential trips, power management with heavy consumer start request, sequential restart, starting of the large motors (direct on line, star-delta, autotransformer) with their voltage dip, bow thruster with the load limitation and reserve of the power management |
| Insulation and control supply | Unearthed 450 V and 220 V systems with insulation monitors and earth lamps, earth fault tracing by feeder and motor, 500 V insulation tester with isolation and lock-off rules, 24 V DC battery supply with charger and supply test |
| Cooling | Sea water system in detail (low and high sea chest against draught and weather, strainers, two pumps on their curve) with two central plate coolers (temperatures, flows and pressure drops of both sides, heat transfer against the clean value, fouled plates, blocked inlet, back-flushing), central LT fresh water with three-way temperature control and its handwheel, jacket (HT) circuit with the water kept as a mass (expansion tank level that follows the temperature, a leak, the make-up and the overflow), static and pump pressure with the boiling point at the cylinder covers, combustion gas from a cracked cover (deaerating tank, swinging pressure, the cylinder found by cutting out its fuel), air left after work and the vent cocks, preheating |
| Lubrication | Main LO with screw pumps on their curve against the system (leakage with pressure, thin oil and wear), automatic back-flushing filter (cycles by timer and by differential pressure, deposits that stick, control air, by-pass filter, cleaning by hand), oil charge and level in the sump tank, cooler, purifier, bearings, oil mist in each of the six crankcase compartments with the detector and the crankcase relief valves, piston cooling, stern tube; cylinder lubrication with the feed rate set by the fuel sulphur (published rule), two cylinder oil grades (BN 100 / BN 40) and the cylinder condition read from the scavenge drain oil |
| Fuel | Bunkering station, bunker, settling and service tanks, transfer, two fuel separators in detail (bowl with run-up, water seal and gravity disc, the boundary between oil and water computed from the densities, control unit with sludge discharge, separation after Stokes' law, feed heaters), density of the fuel followed from the delivery note through the tanks, supply and circulation module in detail (supply pumps against the pressure control valve, automatic filter, flow meter with by-pass, venting box with the pressure below which gas forms, deaerating valve and vent cock, circulating pumps against the overflow valve on the engine, two heaters, cooler for distillate, duplex fine filter), viscosity control, HFO ↔ MDO change-over; cat fines carried with the fuel from the bunkers to the engine, wear of fuel pumps and liners above the limit of the engine |
| Compressed air | Two two-stage starting air compressors in detail (pressure between the stages from the balance of the two cylinders, intercooler and aftercooler on the LT water, unloaded start, automatic drains, relief valves, non-return valve, lubricating oil and temperature protection, indicator diagrams of both cylinders), water separated from the air and condensing in the receivers, receiver drains, control air with reducing station and drier (dew point), emergency compressor |
| Steam | Oil-fired boiler with burner management and its combustion in detail (air ratio from fuel valve, damper linkage and trim, flue gas oxygen, carbon dioxide, CO and smoke, furnace heat balance with uptake temperature and efficiency, fuel heater and viscosity at the burner, soot on the heating surfaces, combustion diagram with the point of the flame), exhaust gas economiser, water level in detail (thermal expansion of the water, swell and shrink from the steam below the surface, gauge glass with steam, water and drain cock beside the remote level, low-low level switch of its own, one and two element level control), feed pumps on their curve against the drum pressure with their suction head from the hotwell, steam consumers, blow-down, hotwell with its temperature from the heat of what returns, salinometer, drain and make-up |
| Water treatment and laboratory | Boiler water chemistry by mass balance (chlorides, P-alkalinity, phosphate, oxygen scavenger), sea water contamination from a leaking condenser tube, scale and carry-over; nitrite inhibitor and pH of the cooling circuits; insolubles of the system oil; shipboard laboratory with eight sample points, three-minute tests with the resolution of a test kit, dosing, test log with CSV export |
| Auxiliaries | Steering gear in detail (four rams on a Rapson slide with two power units, torque of the water on the rudder stock from speed, propeller race and angle, ram pressures, rudder speed from the oil delivered, relief valves, two hydraulic systems that are divided by hand or automatically at low-low oil level, storage tank and hand pump, oil temperature and filter, clock for the 28-second test, chart of the torque against what four and two rams can give), fresh water generator in detail (single-stage evaporator under vacuum with its balances of heat, water and salt, air in the shell and the ejector, condenser with cooling water throttle, feed with flow setting, brine concentration, carry-over and salinometer dump, flooded condenser, scale and inhibitor dosing, chart of the boiling line with the point of the shell), bilge and 15 ppm separator, sewage treatment plant, sludge incinerator, provision refrigeration plant (meat, fish and vegetable room with thermostats and solenoid valves, two compressors under pump-down control, back pressure regulator, frost and defrosting, chart of the last 24 hours), air conditioning plant of the accommodation (air handling unit with cooling and heating coil, humidifier, R134a plant with capacity steps, chart of the states of the air), domestic fresh water (hydrophore with air cushion and two pumps, UV steriliser, mineraliser, hot water calorifier), fire main as a pipe network (fire and general service pump with relief valve, isolating and section valve, six hydrant stations with hoses and nozzles, anchor wash, international shore connection) with the emergency fire pump in the steering gear room (suction lift, priming, NPSH and cavitation), fire detection, local water mist (pump unit with a stand-by pump, seven sections over the fire hazards released by flame and smoke detectors or by hand), CO₂, quick-closing valves; the deck foam system of the tanker (concentrate tank, foam pump, proportioner, two monitors on the fire main, applicators) and a fire at the manifold with the cargo emergency shut-down |
| Oil Record Book | Part I kept by the trainee: the plant finds every operation that has to be entered (bilge transfers and discharges, sludge pumped to the waste oil tank, water drained from it, sludge incinerated or landed, bunkering, separator failure, spill) with times, quantities and positions and compares the entries with it; wrong entries are struck through and written again |
| Hull and deck | Ballast system with six tanks (soundings, the water over the bellmouths with the trim, an air-bound pump, a stripping eductor on the fire main, gravity ballasting, overflow), filter and UV treatment plant with its dose, the organisms in every tank and the record for the Ballast Water Record Book, draught / trim / heel; deck machinery: the windlass with its anchor and chain against the depth and the wind (scope, holding power, dragging, breaking out, a stalled windlass), four mooring winches in autotension or on their brakes, the hydraulic power pack with its flows, relief valve, oil cooling and trips |
| Inert gas and cargo | Oil-fired inert gas generator with scrubbing tower, oxygen control, automatic venting, deck water seal and pressure control; test switches for its alarms and shut-downs, oxygen analyser calibration; cargo tank pressure and oxygen; cargo discharge by hydraulic power packs and its load on the power plant |
| Emissions | Continuous emission monitoring (CO₂, SO₂/CO₂ ratio, NOx), wet SOx scrubber in open or closed loop with wash water monitoring, SCR reactor with urea dosing, sea areas with sulphur and NOx limits |
| Monitoring | 801 alarms (process limits and motor trips; 685 on the two-stroke, 643 on the medium-speed ship) with delays and inhibits, alarm channel test, dead-man alarm and unattended-machinery (UMS) mode, trend recorder, event log, engine log book and voyage reports with CSV export |
| Training | 10 initial conditions (six of the two-stroke ship, four of the medium-speed ship), 88 guided procedures whose steps are verified against the live plant (the next step stays in view on every page) – eleven routine sequences and operations, bunkering, the first start of a generator engine after work, the start of the air conditioning plant, the air cushion of the hydrophore, the pull-down of the provision rooms after stores, the start of the stand-by fuel purifier, the test run of the stand-by air compressor, the combustion check of the boiler, the tests of the steering gear before departure, the checks of the hydraulic power supply before starting, the change of the stern tube gravity tank for the draught, the washing of the turbocharger compressor in service, the weekly test of the emergency fire pump at a light draught, the performance check and back-flushing of the central coolers, blowing down the boiler gauge glass and finding a false level, cleaning the candles of the automatic LO filter on the by-pass filter, venting the jacket water system after work on a cylinder cover, changing to the clean fuel oil heater without a temperature shock, a slow turning failure with water in a cylinder, soot blowing on a fouled economiser, the oily water separator back in service after an overhaul, the control air lines drained and the reducing station tested, the weekly test of the emergency generator, the waste oil prepared and burned in the incinerator, the sewage plant sampled and changed over to the holding tank, the engine room ventilated in cold weather, the bow thruster made ready and handed over to the bridge, the weekly test of the local water mist pump unit, the ballast water treatment plant from start-up to the flush, the cargo hydraulic power packs made ready for a discharge, the deck hydraulic power ready for anchoring, the monthly test of the deck foam system, a generator engine back to stand-by after work on its cooling water, the duplex fuel filter of a generator engine on heavy fuel, the cylinder pressure measurement and balancing of the main engine, the engine control system with a control unit, a cylinder unit and a power supply failing, the hull protection in port, cargo vapour in a ballast tank, an undocking, the change-over to gas, an LNG bunkering, the passage of the barred speed range, the crankshaft deflections, the crankcase explosion, an enclosed space entry, an engine room flooding, the warming-through of the deck steam line, a short circuit on the switchboard, unburnt fuel in a boiler furnace, heavy weather, a battery module running away, and three emergencies (black-out, scavenge fire, the engine room closed and the CO₂ released), thirty-three of them with their situation set, 106 scored exercises plus an exercise editor for instructor-defined ones, 778 instructor malfunctions (immediate or armed for a later time), snapshots, exercise replay at ¼× to 30× with restart from any moment, printable debriefing report, classroom network with messages and collected results, several screens per station, watch teams on one plant with a bridge station, live instructor access, trainee kiosk mode, engine-room sound |

## Exercises

1. Dead ship: restore electrical power
2. Raise steam and prepare fuel oil
3. Prepare main engine for departure
4. Departure manoeuvring
5. Sea watch: fresh water generator and fuel change-over
6. Equipment anomalies at sea (fault finding)
7. Black-out at sea
8. Loss of steering gear
9. Loss of propulsion: scavenge fire
10. Engine room flooding
11. Engine room fire
12. Arrival and finished with engines
13. Pollution prevention watch: bilge, sludge and sewage
14. Bunkering heavy fuel oil
15. Ballasting through the treatment plant
16. Shaft generator and turbo generator at sea
17. Entering an emission control area
18. Cargo discharge: power and inert gas
19. Earth fault tracing and protection tests
20. Remote control failure: manoeuvring from the local control stand
21. Economical passage: just-in-time speed, trim and hull performance
22. Stop at sea for repairs: fuel valve change under a permit to work
23. Boiler water: sea water in the condensate
24. Fuel cleanliness: cat fines in the bunkers
25. Tropical waters: humid air, condensate and the turbocharger bypass valve
26. Cylinder oil for the fuel in use: feed rate and drain oil analysis
27. Generator engines: local start after overhaul, exhaust temperature deviation
28. Air conditioning in hot weather: load, fresh air and a plant that loses its charge
29. Domestic fresh water: a hydrophore that loses its air, and hot water that runs too hot
30. Provision plant: stores on board and a room that will not come down
31. Fuel separators: a new fuel, the gravity disc and a cold feed
32. Starting air compressors: reading a two-stage machine
33. Fresh water generator: half the water
34. Boiler: black smoke in port
35. Steering gear: losing oil at sea
36. Hydraulic power supply: leaking high-pressure pipe
37. Stern tube: aft seal damaged by a fishing line
38. Turbocharger surging: compressor fouled by dust
39. Fire on deck: fire main burst in the engine room, emergency fire pump
40. River passage in ballast: muddy water, a blocked cooler and the sea chests
41. Boiler in port: a water level that lies
42. At sea: oil mist rising in one crankcase compartment
43. At sea: gas in the jacket cooling water
44. At sea: fuel oil pressure falling and swinging
45. Departure: the main engine does not turn on starting air
46. At sea: soot fire in the exhaust gas economiser
47. At sea: bilge water discharge with 15 ppm equipment that has to be tested first
48. At sea: control air pressure falling
49. In port: weekly test of the emergency generator
50. At sea: prepare the waste oil and burn it
51. At sea: the sewage plant upset
52. At sea: engine room fire, release of the CO₂ system
53. At sea in hot weather: the engine room gets too hot
54. At sea: a bilge well that fills and a pump that does not lift
55. In port: starting the cargo hydraulic power packs
56. Arrival: the bow thruster and the power management
57. Unattended machinery space at night: fire on a generator engine
58. De-ballasting through the treatment plant: stripping and the D-2 standard
59. Cargo discharge: the hydraulic power packs under full load
60. Cargo heating at sea in winter: the steam balance and a leaking coil
61. Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power
62. Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam system
63. Generator engines: the stand-by set not ready, a clogging LO filter and a sticking thermostat
64. Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of oil and a hot main bearing
65. Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement and a sensor that lies
66. Engine control system: a control unit fails, a cylinder unit fails, a power supply on battery
67. Hull protection in port: a reference electrode fails, divers for a hull inspection, the copper anode of a sea chest gone
68. Cargo vapour in a ballast tank: the gas detection alarm, the deck, and the unit shut down by its own cabinet
69. Undocking day: the electrode renewed, blanks off, the dock flooded, the own sea water back, shore power off, out of the dock
70. Gas fuel at sea: the change-over to dual fuel, a leak into the double wall, the gas stopped by hand and restored after the repair
71. LNG bunkering by road tanker: the checklist and the agreement, the line cooled down, the transfer with its stops, the delivery note
72. Passing the barred speed range: manoeuvring with a degraded damper, then a cylinder cut out near the 3rd-order critical
73. Crankshaft deflections and main bearing clearances in port: a worn bearing found and renewed, the records
74. Crankcase explosion at sea with the oil mist detector out of order: the drill after the explosion
75. Enclosed space entry: No.1 water ballast tank inspected after ten days closed - the meters, the ventilation, the permit, the fan trip
76. Engine room flooding at sea: a main sea water pipe bursts at the tank top - the pumps on the bilge, the line isolated, the stability
77. Steam on deck for the cargo heating: the cold line warmed through, the condensate that collects, the trap and the insulation
78. Short circuit in a starter at manoeuvring: the generator breaker settings a service engineer left behind, selectivity or blackout
79. Unburnt fuel in a standing boiler furnace: the smell at the burner front, the burner in AUTO, the purge that makes the spark safe
80. Heavy weather on the beam: synchronous rolling, the sumps and the boiler, racing, and the advice to the bridge
81. A battery module warming up at manoeuvring: the cooling unit, the management's trip, the gas alarm, the water mist
82. The vibration round finds a bearing: zone C on No.1 SW pump, the trend, the change-over, the overhaul before the failure
83. A paraffinic delivery: the spot test before the hose, segregation, the heel, the tank heating, the purifier set for the cat fines
84. Sludge in the fuel system at sea after a commingled transfer: the purifier, the auto filter, the fuel pumps, the clean tank
85. Approaching a port that prohibits open-loop discharge: closed loop before the limit, the bleed-off treatment, the allowance, the record
86. Decanting the slop tank after crude oil washing: the monitor started, the interface watched, the discharge stopped by the operator, the 50-mile line, the Oil Record Book
87. Ballast water exchange at sea by the sequential method: the step checked on the loading computer, the fore peak and No.1 pair, the draughts, the slack tanks, the record
88. Crude oil washing of COT 2P during the discharge: the checks, the programme, the stripping, the inert gas condition lost and regained, the dips and the record
89. Gas-freeing COT 2P for a survey after the purge: the readings at three levels, the bottom not yet purged, the tank isolated from the main, the fans, the generator fault, the fan failure, gas-free for entry
90. The fire detection system on a night at sea: a cooking-smoke alarm, a loop fault, hot work in the workshop with the detectors disconnected, and a real fire in the purifier room
91. Cylinder condition at the port call: the calliper, the scavenge port inspection, the unit to overhaul, the piston overhaul and the running-in prepared
92. The power reserve in a gale: the engine power limit released by the master, the reserve used and recorded, the limit reset, the notification; later the limiter fails and the power exceeds the limit
93. Shore power at the berth: the cable and its pilot loop, the energising, the transfer to the shore, the supply lost on a port restriction, the ship restored and reconnected, the transfer back before the cargo discharge
94. Boiler survey in the dock: emptied, opened and inspected, the wasted plates gauged, a smoke tube plugged, the hydrostatic test with a weeping door, ready for steam
95. Boiler safety devices with the surveyor: the steam gauge reads high, the low-water cut-off does not trip, safety valve No.1 is set too high, the accumulation of pressure, the valves sealed, back in service
96. Black smoke from the funnel in waters with a 20 % rule: the camera shows which pipe, the boiler starved of air, the smoke gone within the three minutes, the damper linkage, an opacity meter that does not tell the truth, the record
97. Calls of the watch: every line tried, a notice of the bridge repeated back, the sound-powered line spoilt by one handset, the slow-down told in time, the stop asked for, the repair, the engine reported ready
98. The round: the alarm list is empty and five things are wrong; found with eyes, ears, hand and nose, entered in the round sheet, reported and put right
99. Medium-speed ship, departure: two engines made ready, started and clutched in, out of port on the combinator
100. Medium-speed ship, slow steaming: one engine or two? An engine taken off the shaft, kept ready, and back in service when the plan changes
101. Medium-speed ship, at sea: a main bearing getting hot, the engine taken off before the safety system does it, the crankcase opened when it has cooled down
102. Medium-speed ship, arrival: the propeller pitch does not follow – a worn pump, then a sticking valve, and the blades moved by hand at the power pack
103. Medium-speed ship, at sea: the gear oil filter clogs, and a clutch that slips
104. Medium-speed ship, at sea: two engines, one load, and both have something – compared with each other and with the shop trial, washed, and an injector changed under way
105. Medium-speed ship, constant speed: the shaft generator alone on the switchboard, load sharing lost, and back to the combinator before the traffic
106. Medium-speed ship, open sea: the pitch hydraulics lost – the shaft stopped, the blades pumped to the ahead position by hand and locked, under way again

Objectives are checked automatically against the plant state; the Assessment page shows the score,
penalties (black-outs, shut-downs, wrong fault reports) and the record of events.

Every exercise is recorded. **REPLAY** in the top bar shows it again at ¼× to 30× speed on all
pages, jumps from action to action, and can restart the exercise from any moment; recordings can
be saved to a file. In a classroom the recording of every finished exercise goes to the server by itself. The page *Debriefing* shows the whole exercise on one time axis (see above). With the bundled server the result of every finished exercise is collected for
the instructor (Classroom page, *Programmes & records*, CSV download, `results/results.jsonl`).

Instructors build further exercises in the **Exercise editor** – initial condition, timed events
(malfunctions, telegraph orders, messages, environment) and objectives picked from a library of plant
conditions – without programming. An objective that would give something away can be closed until the end. The exercises are scored, recorded and
reported like the built-in ones, saved as files and sent to trainee stations when started.

Trainee stations are opened with `?kiosk=1` at the end of the address: full screen, no instructor
functions, browser short-cuts blocked.

## Physics and mathematics

All models are first-principles or standard engineering correlations, integrated with a fixed
50 ms step; five processes that take minutes or hours (vibration survey, loading computer, tank
atmosphere, fire detection, cylinder wear) with 0.25 s. The complete plant state is one plain JSON
object, so snapshots are exact.

- **Medium-speed main engines** (second ship) – each engine is computed by itself. Air flow from the swept volume, the density in the charge air receiver and the share that
  scavenges the cylinder; compressor by a map in reduced flow and speed with its surge line; turbine as a nozzle with an efficiency; rotor with its inertia. Work is the heat of the fuel
  times the indicated efficiency, which falls with little excess air and late burning, less the friction after piston speed and firing pressure. The heat goes to both stages of the charge air cooler, the cylinders, the oil, radiation and the
  exhaust gas; the balance closes. Compared with the public project guide of an engine of this size and rating ([`docs/reference-data.md`](docs/reference-data.md)).
- **Clutches and gear** (second ship) – a clutch carries torque in proportion to its oil pressure. While both sides turn at different speeds it transmits that torque by friction and the plates take up the heat; when the speeds are equal it holds until more
  is asked of it than it can carry. Gear with losses by load and speed, heat to the oil, five bearings and the thrust bearing.
- **Controllable-pitch propeller** (second ship) – blade elements at several radii with lift and drag over the whole circle, every ring of water after the momentum theorem: each combination of pitch, shaft speed and ship speed has its thrust and torque, the
  blades at zero on a turning shaft, astern pitch with the ship going ahead and the shaft driven by the water among them. Fitted to the published polynomials of the four-bladed B-series around the design pitch. Hydraulics with pumps, relief valve,
  control valve, feedback, leakage and the heat of the oil.
- **Main engine** – mean-value model: compressor pressure ratio as a function of turbocharger speed,
  rotor dynamics from turbine and compressor power, exhaust receiver pressure solved from engine
  through-flow against choked turbine flow, uniflow scavenging efficiency, air-excess-dependent
  combustion, dual (Seiliger) cycle efficiency, friction mean effective pressure and a cylinder
  energy balance that yields exhaust, liner, piston-cooling and jacket heat flows.
  The turbocharger is matched for part load, with an exhaust gas bypass valve that opens above
  78 % load; the air drawn in is humid, and what the cooled air cannot hold condenses in the
  scavenge air cooler. Checked at 25, 50, 75 and 100 % load, at ISO, tropical and cold conditions, against
  the figures the engine maker publishes for this bore, stroke and rating
  ([`docs/reference-data.md`](docs/reference-data.md), `node tools/reference.mjs`). At the rated
  120 rpm with a clean hull (86 % load – the propeller runs 5 % light): scavenge pressure 2.4 bar,
  compression / maximum pressure 125 / 150 bar, 7.8 kg/kWh exhaust gas at 245 °C after the
  turbocharger, heat balance about 49 % shaft, 23 % exhaust, 15 % air cooler, 7 % jacket water,
  4 % lubricating oil
  (`node tools/shoptest.mjs`, checked by `tools/perfcheck.mjs`).
- **Indicator diagram** – crank-angle-resolved single-zone cylinder with Wiebe heat release, fitted
  to the firing pressure and IMEP of the mean-value model.
- **Shaft and ship** – shaft torque balance, propeller thrust and torque coefficients as functions
  of the advance ratio, surge equation of motion, Nomoto steering model. The propeller has the
  light-running margin the engine maker recommends (5 %): sea speed is 115 rpm at 76 % load, and
  fouling or weather move the engine towards the heavy side of the load diagram. In a seaway the propeller
  load swings with the period of encounter and the propeller emerges in heavy weather, so the
  governor, the limiters and the overspeed protection are seen at work.
- **Electrical plant** – swing equation per generating set, droop governors with fuel-rack lag and
  charge-air torque limit, AVR voltage droop for reactive sharing, phase-angle integration for the
  synchroscope, protection relays and power management logic.
- **Motor starting** – every motor is the per-unit equivalent circuit of an induction motor
  with a rotor resistance that rises with the slip: at standstill about six times the rated
  current at a power factor near 0.4, about twice the rated torque. The motor runs up against
  its load torque, direct on line or in star-delta (a third of current and torque in star),
  and its starting current pulls the busbar voltage down through the transient reactance of
  the generators on line until the voltage regulators recover it. A start on too weak a
  source dims the lights, can trip the generator on its short-time overcurrent relay or
  let the contactors drop out; a motor that does not reach its speed is tripped by its
  thermal overload relay. The cargo hydraulic packs are heavy consumers: the power
  management releases one only when the generators on line can spare its power, and starts
  the stand-by generator first. Circuit constants are typical of standard motors; inertias,
  timer and generator reactance are the simulator's own.
- **Bow thruster** – a controllable pitch propeller of 1000 kW in a tunnel, turned at
  constant speed by an induction motor started on an autotransformer with the blades at
  zero. Power and thrust follow the pitch; the hydraulic servo moves the blades until the
  feedback reads the order of the bridge lever. The thrust turns the ship when she is
  stopped and loses its effect as she gathers way; alongside, the mooring lines hold her.
  The power management releases the start only when the generators on line can spare its
  full power, keeps that power in reserve while it runs, and limits the pitch so that the
  sets on line carry at most 95 % of their rating: when a set is lost it takes the pitch
  back before the preferential trip and the generator protection act. Without the
  limitation the remaining sets are overloaded and trip. Start interlocks (hydraulic
  pressure, pitch at zero), winding temperature with alarm and trip, a bridge panel.
  Thrust per kilowatt, zero-pitch power and turning rate are typical of the size; the other
  figures are the simulator's own.
- **Local water mist** – a local application system (SOLAS II-2/10.5.6) over the fire
  hazards of the engine room: main engine top, each generator engine, boiler front, fuel
  separators and incinerator, seven sections whose nozzles pass n·K·√p. A main pump under
  an unloading valve at 120 bar shares its flow between the sections released, so the
  pressure falls with each section added and the mist coarsens below 90 bar; a small
  stand-by pump holds the pipes at 20 to 25 bar and the main pump starts on its pressure
  switch below 15 bar. A section is released by hand from the panel or at its valve, or,
  with the release in AUTOMATIC, when its flame detector and the smoke detection of its
  zone both see the fire. Fresh water through a break tank, sea water from the fire main as
  back-up. The mist puts out a fire while it is small and cools its seat; a larger fire
  needs the CO₂ system. Nozzle and pump figures are typical of such systems; the other
  figures are the simulator's own.
- **Ballast and treatment** – six tanks whose soundings follow their shape (L-shaped wing
  tanks, peaks widening upwards); the water over the bellmouth at the aft end of each tank
  from the sounding and the trim, so that a trim by the stern brings the last of the water
  to the pump and a trim by the head starves it. Two pumps on a shared main, the head at the
  main found by bisection against what the open tanks take or give; water runs into empty
  tanks by gravity; a pump that draws air is air-bound and gives nothing until it is
  stopped; a stripping eductor on the fire main takes the rest down to a few centimetres.
  Filter and UV reactor: the dose from the lamp output through the quartz sleeves, the
  transmittance of the water and the time in the reactor, relative to the type approval; the
  flow control valve holds the flow at what the dose allows, so dark harbour water is treated
  at little more than half the rated flow; lamp warm-up, restrike, reactor temperature and
  trip without flow, fresh water flush, filter clogging and back-flush, sleeve fouling and
  wipers. Organisms per cubic metre in every tank against regulation D-2, the share of water
  exchanged in the open ocean against D-1, and a log of every uptake, discharge and transfer
  for the Ballast Water Record Book. Tank shapes, pump curve, losses and the treatment
  figures are typical; the others are the simulator's own.
- **Cargo hydraulic power and cargo heating** – two electric power packs whose compensators
  hold a ring main at 250 bar by destroking: the flow is what the hydraulic motors of the six
  deepwell cargo pumps take and the motor load follows p·Q; when the pumps want more than the
  packs on line can give the pressure falls and the pumps slow down, so one pack carries half the
  rate. Relief valve, a failed compensator putting the surplus through it as heat, return filter,
  oil cooler on sea water (without it the oil reaches its alarm within twenty minutes at
  full load), a leak on deck ending in a low-low level stop. Six cargo tanks of one product whose
  contents follow the cargo on board and the discharge, trim and list with them; heating coils on
  saturated steam from the header – about two tonnes an hour at sea in winter, the largest steam
  consumer on board – with the heat lost to the sea and the air, and a leaking coil that puts
  cargo into the condensate. Pack and pump sizes, pressures and heating figures are typical; the
  rest is the simulator's own.
- **Deck machinery** – two pumps of 150 l/min at 250 bar on a ring main, destroked to what the
  hydraulic motors take and past their capacity slowing the motors down. The windlass motor is of
  fixed displacement: with both pumps 9 m/min of chain, with one three quarters of it, its
  pressure following the pull at the gypsy (5.5 bar per tonne) up to the relief valve, where it
  stalls with the flow heating the oil. The pull: the chain hanging in the water, the anchor once
  aweigh, the wind on the ship when the chain is bar-taut, the suction of the bottom when the
  anchor breaks out. Letting go on the band brake; riding to the anchor the chain needs the scope
  √(2Fh/w + h²) for the anchor to pull flat, with less it drags once the wind passes its holding
  power. Four mooring winches of 10 t: in autotension they pay out as the ship is pushed off and
  heave in as she comes back, cycling the pumps with the swell, and walk out in more wind than
  the set tension holds; on the brakes the weather-side lines carry the wind and render at 60 % of
  their breaking load. Chain, anchor, winch and pump sizes are typical of the size of ship; the
  rest is the simulator's own.
- **Deck foam system** – the foam pump injects the concentrate into the deck main at the
  proportioner as long as it stands above the main's pressure, 3 % of the solution reaching the
  two monitors (102 m³/h each on the fire main network) and the hydrants with their applicators;
  one monitor runs on the main fire pump, two need the emergency fire pump as well; the tank
  holds concentrate for the twenty minutes the rules ask for. A spill fire at the manifold is
  put out when the foam reaching it covers it at 6.5 l/min per m² for a minute and a half (twice
  that with degraded concentrate, nothing with the foam below 2 %), the blanket lasts ten minutes
  and a spill still hot re-ignites when it has gone. The cargo emergency shut-down stops the
  cargo pumps. Sizes and rates typical of a tanker of this size; the rest the simulator's own.
- **Generator engine auxiliaries** – for each set a wet sump drawn down by the consumption of
  the engine (0.7 g/kWh, typical) and topped up by gravity from the storage tank; the engine-driven
  pump through the cooler, its wax thermostatic valve (set point 66 °C, published) and the duplex
  filter into the engine, the pressure at the engine from the flow and the viscosity of the SAE 40
  oil (Walther equation), limited by the regulating valve with the oil cold and lowered by the
  dirt of the filter element; the electric pre-lubricating pump in AUTO while the set stands; the
  jacket water with its thermostat (82 °C, published), HT/LT cooler, expansion tank with make-up
  and the electric preheater in the HT circuit holding a stopped set at the published thermostat
  setting of 70 °C; heat balances of oil and water
  with the heat the fuel leaves shared after the published cooler capacities; charge air cooler
  and air filter fouling; the fuel leak-off tank; the oil mist of the crankcase with its automatic
  stop. A set that is not preheated, pre-lubricated and filled is not ready as stand-by.
- **Generator engines: fuel, nozzle cooling, turbocharger, bearings** – the published channels
  of the auxiliary engine that were still missing: fuel after the duplex filter of each engine
  (5–8 bar on diesel oil from the generator diesel oil pump, 5–16 bar on heavy fuel from the
  circulation loop, alarm 4 bar; the injection pumps short below 3 bar and the load limited), the
  leakage unit and the clean leak fuel tank pumped back to the service tank; the nozzle cooling
  oil circuit (3–5 bar, alarm 2.0) with a thermostat holding the tip, carbon trumpets on a hot
  tip and cold corrosion on a cold one; the turbocharger oil through its orifice (1.3–2.2 bar,
  alarm 1.0) with the bearing that warms and fails, the turbine fouling on heavy fuel and its dry
  cleaning with granules on load; eight main bearing temperatures (75–85 °C, alarm 95) that warn
  of a hot bearing before its oil mist; the exhaust before the turbocharger (440–490 °C, alarm
  550). Bands and set points published; sizes and times typical or the simulator's own.
- **ME-C operating panel** – the adjustments an operator makes on the control system of the
  electronically controlled main engine: injection timing, fuel index and exhaust valve closing
  per cylinder, the running mode (fuel economy, the basic mode; emission, with the injection
  retarded and the firing pressure limit lowered) and the limit offset; the cylinder pressure
  measurement reading the online sensors of all cylinders in a minute with the deviation from the
  mean and a timing proposal per cylinder; the auto-tuning that every five minutes above half load
  moves each cylinder's timing half a degree towards the mean firing pressure, trusting its
  sensors – so a drifting FIVA valve is masked and a sensor reading high gets a healthy cylinder
  retarded. The maker describes the control system, the panel, the running modes and the
  auto-tuning; gains, limits and times are the simulator's own.
- **Engine control system** – the controllers of the electronically controlled main engine as
  the maker describes them: two engine control units, one in control and one hot stand-by that
  takes over without interruption; one cylinder control unit per cylinder, whose failure cuts
  its cylinder out automatically (the governor holds the speed with the others, index and liner
  temperatures rise until the order is brought down; the cylinder comes back by itself when the
  unit is replaced); auxiliary control units for the blowers, the hydraulic pumps and the
  bypass valve; interface units carrying the bridge control; two operating panels over a
  redundant network; two 24 V DC power supplies, each an AC input through a UPS with batteries,
  both feeding every controller. No single failure stops the engine and every controller is
  replaced with the engine running; both engine control units or both supplies gone, the engine
  stops. The maker publishes the layout and the design philosophy; battery times, start-up
  times and the division of the auxiliaries are the simulator's own.
- **Hull protection** – the impressed current cathodic protection of the underwater hull as a
  classification guidance publishes it: two zones, each a rectifier with two anodes and two
  reference electrodes, the controller holding the hull at −0.85 V against the controlling
  electrode (protected at −0.80 V or more negative, −1.10 V the limit), the demand from the
  wetted area, the ship's speed and the coating breakdown; a lost control electrode regulates the
  output to zero and the auxiliary electrode takes over; fresh water starves the anodes at the
  rectifier's voltage limit; a stuck controller over-protects and the coating disbonds; the
  propeller only through the shaft earthing device; the daily readings log; the system off for
  divers. The marine growth prevention of the sea chests: copper and aluminium anodes dosing
  about 2 ppb by Faraday's law, the anodes consumed, growth settling in the strainers without the
  dose. Battery of published criteria and densities; the rest the simulator's own.
- **Gas detection of the ballast tanks** – the fixed hydrocarbon gas detection the FSS Code
  requires of a tanker of this size: a sampling unit drawing each ballast tank, cofferdam and
  its own cabinet in turn (a cycle of ten minutes, the published limit 30), alarming at a set
  point not above 30 % LEL; cargo vapour leaking through a cracked bulkhead; LOADED and BALLAST
  modes with the points of pressed-up tanks closed, a line left under water clogging and the
  flush with compressed air; the cabinet shutting the unit down at 30 % inside and the fall-back
  to the portable instrument with its three-minute reading; the deck's ventilation of a tank; a
  drifting sensor found by the calibration.
- **Dry-docking** – the ship on the blocks as a sixth initial condition: the hull dry, the sea
  chests blanked, the dock's temporary cooling water on the sea water main, shore power on the
  board, the main engine blocked, the hull protection without electrolyte; the docking list as
  jobs under their permits (coating, propeller, chests and strainers, sea valves – blanks on and
  no flooding while that work is open – anodes and electrodes); the dock master flooding or
  pumping in an hour, the low chest the first under water, the gate opening when the water is
  level; the undocking in its order, with the shore-to-generator change-over the board allows
  (dead-bus) and the ship back in port afloat. Usual practice, the simulator's own design.
- **Gas-fuelled main engine** – the main engine as a dual-fuel engine of the ME-GI type: an LNG
  deck tank with its boil-off and saturation pressure, the high-pressure pump and the glycol-heated
  vaporiser, the fuel valve train with its leak test, the double-walled pipes with their extractor,
  flow switch and hydrocarbon detection (alarm 30 % LEL, shutdown 60 %), the sealing oil, the
  nitrogen purging; the change-over to gas as the published sequence (purge, leak test, pressure
  steps, sealing oil, injection within the load range) with the speed unchanged and the oil down to
  the 5 % pilot; every failure – ventilation, sealing oil, pressure, temperature, detector, control,
  the engine stopped, 110 % load – stops the gas and leaves the engine on fuel oil; a leaking gas
  valve or a misfiring cylinder cut out by its safety unit; the gas in the consumption, the CO2
  and the SO2/CO2 ratio of the emission and voyage accounts.
- **LNG bunkering** – a road tanker at the bunkering station in port: the bunker safety checklist
  in four parts (items the plant verifies and items the persons in charge attest) signed before the
  hose and before the transfer, the agreement on rate, volume, filling limit and pressure, the tests
  of the radio, the ship-shore link, the station gas detector and the shutdown, the line purged with
  nitrogen and leak-tested, cooled down at a small rate (liquid at the full rate into a warm line
  damages the hose), the transfer with the vapour return (without it the liquid entering compresses
  the vapour space), the colder liquid lowering the tank's saturation pressure, the loading limit by
  density (about 90 % for liquid at −150 °C), the stops and shutdowns the Code requires –
  communication lost, 20 / 40 % LEL at the station, the overflow control at 98 %, the parted
  coupling, the tanker's shutdown over the link, the emergency stop – the drain and purge after,
  and the bunker delivery note. IGF Code clauses paraphrased and cited; the tanker, the timing and
  the checklist wording the simulator's own.
- **Torsional vibrations** – the one-node system of engine and propeller at 5.6 Hz, the 6th order
  resonating at 56 rpm in the barred range 52–60: the vibratory torque and stress in the intermediate
  shaft against the continuous and transient limits of IACS UR M68 for this shaft (the continuous
  limit falling with the speed ratio, the transient one 1.7 times it), the stress curve with the live
  point, each passage of the range logged with its time (over 60 s a slow passage that uses the
  shaft's fatigue budget by Miner's rule), the viscous damper with its condition and temperature (a
  degraded damper lifts the range above the transient limit and runs hot, a seized one several
  times), a cylinder cut out raising the 3rd order to a second critical near 112 rpm (keep below
  100), the axial damper and the torsiograph; the engine maker's layout facts and the class note on
  passing times paraphrased and cited.
- **Crankshaft alignment** – the crankshaft as a beam on its seven main bearings and the thrust
  bearing (Euler–Bernoulli finite elements, the throws softer than the journals, the weights of shaft,
  running gear and flywheel), the bearings' heights from the wear of the shells, the foundation, the
  hull's hog and sag and the thermal bow of the bedplate; a bearing whose reaction would pull the shaft
  down is released – the journal floats above its worn shell and the neighbours carry its load; the
  dial gauge between the webs read at five crank positions in 1/100 mm, the vertical deflection top
  minus bottom as a curve against the limits and the baseline from the works, the horizontal
  deflection; the top clearances with the feeler gauge; a worn shell running hotter at sea (deviation
  alarm); the foundation and shaft line faults; the records with the condition of engine and ship;
  the class guidance and the surveyors' article on the method paraphrased and cited.
- **Crankcase explosion** – the oil mist of a hot bearing against the explosive limit, the explosion
  relief valves (two per unit, their free area at the rule of 115 cm² per m³ of crankcase volume), the
  primary explosion solved as a vented deflagration (the burning mist heating the crankcase gas, the
  valves opening and venting, choked above a pressure ratio of 1.89, the heat lost to the structure –
  a few tenths of a bar with the valves as fitted, several bar with their area blocked and the doors
  blown off, the unvented reference (γ−1)E/V), the under-pressure after it and the air coming back
  through the leaks, a valve that failed to re-seat or opened doors, the hot spot's cooling, the
  secondary explosion with its flame on the people at open doors, the fire at the engine put out by
  the fire party or the water mist, the drill and the inspection and valve overhaul under the permit;
  the class note on the type testing of the valves paraphrased and cited.
- **Enclosed space entry** – seven spaces with their atmospheres: two ballast tanks and the chain
  locker that use their oxygen up by rusting when closed (faster once the ventilation stops), the
  cargo pump room with a leaking gland and sour cargo (vapour and H₂S stratified towards the
  bottom), a cargo tank gas-freed from inert gas, the main engine crankcase after an explosion (CO,
  CO₂, little oxygen) and the engine room after a CO₂ release; ventilation as dC/dt = (Q/V)(C_air −
  C); two portable gas meters with the bump test that finds a dead oxygen cell or a poisoned LEL
  sensor; the test at three levels against the recommendations' criteria (20.9 % O₂, CO₂ under
  0.5 %, under 1 % LFL, toxic under half the exposure limit) valid for 30 minutes; the entry permit
  of the recommendations' appendix with its thirteen items, the attendant, the officer of the watch,
  communication and rescue gear, signed for at most eight hours; the entry with a personal detector,
  the alarms when the ventilation stops or the detector trips, the collapse of a person left in a bad
  atmosphere, the rescuer without breathing apparatus who collapses too, the rescue team with it,
  the two-monthly drill; the IMO revised recommendations paraphrased and cited by paragraph.
- **Engine room flooding** – the ingress through a burst sea water line, a hull damage or a destroyed
  stern tube seal as Q = C_d A √(2gh) by the head of the sea above the opening or above the water
  inside, the level from the flood volume through the floor areas and permeabilities of the levels,
  the pumps on the bilge (the emergency bilge suction through a main sea water pump, the two ballast
  pumps, the emergency fire pump outside the space) and their loss as the motors go under 1.4 m above
  the floor plates, the main engine shut down at its crankcase doors, the switchboard and the generators
  lost at their flat, the sinkage, the trim by the stern and the free-surface loss of metacentric height; the
  steering gear room ten metres above the keel: the worn packing of the rudder trunk with the sea half a metre
  over it in the laden ship, its gland, the drain to the aft bilge well, the water that runs over the sill of the
  watertight door, one way or the other; the isolation, the shoring and the emergency seal, the
  repairs; in a dry dock no water comes in; the rule's bilge main and pump capacity from the flag administration's instructions.
- **Funnel smoke** – how dark the exhaust of each of the six uptakes is, worked out from its smoke
  number, the gas temperature and the width of the outlet; the white plume of condensed water, attached
  behind the scrubber or detached in cold air; the rise and the drift of the plume in the wind; the soot
  blown from the economiser; readings every 15 seconds in steps of 5 % as the United States' EPA
  describes them, and the minutes of a rule of the 20 % kind (Alaska's, as an example), with the hour
  before making fast; an opacity meter that can foul; the smoke record.
- **Camera monitors** – nine fixed cameras in the engine room, at the funnel and over the deck, their
  pictures drawn by the program itself from the state of the simulation: pistons and flywheel turn with
  the engine, the tiller stands where the rudder is, the burner's sight glass shows the flame, water
  stands in the bilge, a fire has the height its heat gives it and fills the space with smoke from the
  top; an alarm puts the camera of its space on the large screen; in a blackout the pictures turn grey
  under infrared light and the battery carries them for half an hour. Computed pictures, not photographs.
- **The walk and the round** – the arrangement of the machinery spaces as one table of machines, decks, ladders, rooms and doors, from which the picture, the ways, the plan, the
  noise at a place and the water level at a place are taken; a renderer of its own in WebGL, without any library: the light of the lamps with its shadows
  worked out once for the normal and once for the emergency lighting, mixed by the state of the switchboards, smoke by extinction along the line of sight; the shortest way
  over decks and ladders; 231 local instruments that need no supply and no transmitter; the signs of the malfunctions, from the state where the
  state holds them; the noise of the machines round about with and without ear muffs. The arrangement is a typical one, the shapes are the simulator's own.
- **Internal communication and noise** – the sound power of every running machine in octave bands by the estimating rules of a
  public engineering manual, the engine room as a hall of sound, fifteen spaces in dB(A) beside the limits of the IMO noise code
  and the time one may stay without ear muffs; the speech transmission index of every line from the noise at both ends, which
  decides how well a sentence is understood; the exchange on the emergency switchboard with its battery, the sound-powered
  line that needs none and is spoilt for all by one shorted handset, talk-back, two amplifiers and four zones of the public address; who was told of an event, and after how long.
- **Audible signals and spoken messages** – general alarm, fire bell, siren of the extinguishing gas,
  water mist released, dead man alarm, engineers' call, machinery horn and telegraph bell, each with a
  tone and a rhythm of its own after the IMO Code on Alerts and Indicators (2009); lights under the top
  bar name what is sounding. The orders of the bridge and the messages of other persons can be spoken by
  a voice installed on the computer, in words instead of symbols; no text leaves the computer.
- **Boiler survey and safety devices** – the boiler emptied, opened, inspected on both sides and its
  plates gauged, the allowable pressure worked out again from the thinnest one; the hydrostatic test,
  whose pressure follows from the water in the closed boiler, its compressibility, the give of the
  shell and the temperature – a few cupfuls of water make one bar, and a boiler filled hot loses
  pressure as it cools; a weeping door joint or smoke tube found in the examination; the two safety
  valves gagged in turn, set under steam and proved by the accumulation of pressure, then sealed;
  the low-water cut-off tripped by lowering the water, the gauge glass, the steam gauge against the
  test gauge; the survey calendar and the record. 46 CFR 61.05 and 52.01-120 and Lloyd's Register
  Pt 5 Ch 10, paraphrased and cited; dimensions, times and faults are the simulator's own.
- **High-voltage shore connection** – the berth's 6.6 kV supply, the ship's cable with its pilot loop
  and equipotential bond, the earthing switch, the request to energise answered after the loop is
  proven, the HV breaker and the transformer to the main switchboard, the synchronised transfer of the
  load to the shore with a short parallel running and the generators opened, the transfer back with a
  generator synchronised in the window, the shore capacity against the ship's load and the trip when
  it is exceeded, the loss of the supply and the blackout it leaves, the cable's insulation, the
  emergency stop; the US EPA shore power assessment (public domain) paraphrased and cited, the
  IEC/ISO/IEEE 80005-1 practice modelled with the simulator's own figures.
- **Engine power limitation (EEXI)** – the overridable limit on the main engine's power held by a
  fuel index limiter in the engine control system, the shaft power from the torque meter beside the
  engine's own power, the load diagram with the limited power and the reserve, the release only by
  the master or the officer of the watch with the PIN and a reason for the safety of the ship, the
  recorder of the unlimited running, the record page with position, time, reason, Beaufort number and
  wave height, the reset as soon as the risk is past, the notification of the Administration/RO and
  the port without delay, the RO's confirmation, the indication when the power exceeds the limit
  with the limit in force (a limiter malfunction) and the defect report; IMO resolution MEPC.335(76)
  paraphrased and cited; the limit at 70 % of MCR is the simulator's own and is fitted by the
  instructor (the ship is delivered without it).
- **Cylinder condition** – the liner wear of each main engine unit and its rate from the cylinder
  lubrication (residual base number, oil film, cat fines, water) and the rings, the hours to the wear
  limit, the rings losing their condition with the hours until one breaks, the deposits, the scavenge
  port inspection with the calliper (its zero checked on the setting ring) and the grades of rings,
  liner and deposits, the drain oil's iron and base number per unit, the piston overhaul and the liner
  renewal as maintenance jobs, the running-in programme over a day with the feed raised and the
  scuffing of a unit loaded too early, the wear trend against the hours; typical and own values (the
  makers' service guidance not reproduced).
- **Fire detection and fire alarm system** – an addressable system of six sections with 36 smoke, heat
  and flame detectors and manual call points, the control panel with its fire and fault signals,
  acknowledge, silence and reset, the general alarm two minutes after an unacknowledged fire signal
  or raised by hand, the loop faults a section survives (an open circuit, an earth fault) and the one
  that cuts detectors out (wire-to-wire), the two power supplies and the battery, the disconnection of
  detectors for hot work restored by a timer with the fire patrol, the periodic test of each detector
  in TEST mode, the nuisance sources (cooking smoke, welding, a jammed dryer) and the dirty detector
  that grows over-sensitive, the event log; the engine room fire model takes its zones from the panel.
  FSS Code chapter 9 (MSC.311(88)) paraphrased and cited.
- **Cargo tank atmosphere** – inerting, purging and gas-freeing of each cargo tank with two zones (the
  gas entering at the top and the atmosphere it pushes down), the inert gas from the main with the outlet
  by the purge pipe (displacement) or the riser (dilution), the portable fans with air, the vapour the
  residue gives off, the flammable envelope on the oxygen–hydrocarbon diagram with the dilution line to
  air, the three portable instruments at three levels and what the explosimeter reads without oxygen,
  the fans refused on a tank open to the main, the ullage ports, the recorder of the main's oxygen and
  pressure, the plant space's oxygen sensors; FSS Code chapter 15 (MSC.367(93)) and MSC/Circ.387
  paraphrased and cited; the 2 % purge criterion as industry practice. The enclosed space entry model's
  cargo tank is COT 2P with this atmosphere.
- **Crude oil washing** – the cargo being discharged as the washing medium inside an inerted tank: the
  machines' throughput at the supply pressure, the top and bottom programmes and the cycles, the
  residue and clingage removed with the shadow areas that stay, the stripping designed at 1.25 times
  the bottom machines' rate and the pool that grows without it, the source tank lowered a metre or
  the slop tank holding only crude, the steam heater isolated, the rotation check, the hydrant blanks,
  the oxygen at two sample points and the positive pressure with the interlock that holds the start
  and stops the machines, the generator trip, the hand dips and the operations manual record; 33 CFR
  157 subpart D and IMO A.897(21) paraphrased and cited. The cargo discharge takes the tanks one by one.
- **Loading computer and ballast water exchange** – the still-water shear force and bending moment
  along the hull from the weights on board against a buoyancy distribution and the loading manual's
  permissible values, GM with the free surface of slack tanks, the draughts against the minimum
  forward draught and the propeller immersion; the what-if of a step before a tank is emptied or
  filled; the exchange at sea by the sequential, flow-through or dilution method to the D-1 standard
  (95 % new water, or three volumes pumped through a full tank into the overflow), the conditions of
  the convention (200 miles, 200 m, the weather, sloshing in slack tanks), the record; the IMO
  guidelines G6 paraphrased and cited.
- **Slop tank decanting and the oil discharge monitor** – the slop tank after crude oil washing with
  its settled water and oil layer, decanted from the bottom while the interface comes down; the
  monitoring and control system of MARPOL Annex I (paraphrased) and MEPC.108(49): the starting
  interlock, the rate in litres per nautical mile from oil content, flow and speed, the total against
  1/30 000 of the previous cargo, the automatic stop at 30 l/nm, on the total and on a failure (sample,
  flow, speed, power – fail-safe), the manual override, the recorder at start, stop, ten minutes,
  alarms and every 10 l/nm, the conditions of the regulation (50 miles, en route, special areas) and
  the Oil Record Book entry.
- **Scrubber wash water** – the discharge against the IMO 2015 EGCS guidelines, paraphrased and cited:
  the pH from the acid load on the sea water's alkalinity and the overboard limit the plume criterion
  gives the technical manual, the PAH limit normalised by the wash water per MWh (the flow table), the
  turbidity as a 15-minute rolling difference over the inlet, the 15-minutes-in-12-hours allowances,
  the nitrate sample for the survey, the recorder every five minutes against UTC and distance, the
  closed loop's bleed-off through the treatment unit with its effluent monitored, zero discharge, the
  residue landed ashore and logged, the port that prohibits open-loop discharge, the monitor and
  recorder malfunctions.
- **Fuel quality** – the stems in the four heavy-fuel tanks and what their blend does: the
  stability of a fuel and the compatibility of two (a paraffinic delivery into an aromatic fuel on
  board), the aged-sediment limit, the spot test on board with its five reference spots and its
  hour, the delivery into a bunker tank with the heel it meets, the sludge that forms over hours
  and where it goes (the purifier's sludge space, the auto filter's differential pressure, the fuel
  pumps sticking), the cold flow properties – wax within 10 °C of the pour point, the transfer pump
  starving and the coils fouling, the distillate below its cold filter plugging point – and the
  change-over against the fuel pumps' 2 °C/min: thrown over, the pumps stick; in steps at half
  power, nothing does. The Joint Industry Guidance on 0.50 %-sulphur fuel paraphrased and cited.
- **Condition monitoring by vibration** – the handheld meter's round over twelve pumps, fans and
  motors: the overall velocity on the bearing housings against the evaluation zones of ISO 20816-3
  (paraphrased, the commonly quoted boundaries), the spectrum that names the defect – unbalance at
  1x, misalignment at 2x, looseness in the harmonics, a rolling bearing at its own frequency with the
  high-frequency floor – the trend from round to round, defects that grow with the running hours (the
  bearing's fast past the half) until the bearing fails and trips the motor, the overhaul, the
  alignment, the balancing, the bolts; the round every 720 running hours and its record.
- **Battery energy storage** – a 1 MWh pack on the main switchboard through its converter: the pack's
  voltage, current, joule heat and state of charge inside its window; the modes the power management
  uses it in – peak shaving (the sets held at their base, the peak from the pack, charged back in the
  quiet), spinning reserve (the sets may run harder, a heavy consumer counts it) and the blackout
  ride-through (the converter forms the grid and carries the board while a set starts); the six
  modules' temperatures with their cooling and the conduction through the rack, the battery management's
  alarm and disconnection, a faulty cell heating itself to a thermal runaway when the cooling is lost,
  the off-gas (hydrogen, carbon monoxide) against the space's ventilation, the water mist that keeps the
  neighbours from following, the explosion when the fan stops; the EMSA guidance paraphrased and cited.
- **Heavy weather** – the sea (significant height, period, length and direction, from the weather
  setting or set by the instructor), the angle and period of encounter from the ship's speed and
  heading, the natural roll period from the beam and GM; the dangerous conditions of IMO
  MSC.1/Circ.1228 (synchronous and parametric rolling, surf-riding, successive high-wave attack)
  from its formulas; the roll as a damped oscillator forced by the wave slope with the parametric
  amplitude, pitch and heave, the stern's motion against the propeller's immersion and the engine
  racing; what the motions do below – the oil moving away from the main engine and generator sump
  suctions with the roll, the swing of the boiler's level reading, the sea chests; the engineer's
  advice to the bridge and the master's turn; the circular paraphrased and cited.
- **Burner management and the furnace** – the boiler's programmed sequence against 46 CFR
  62.35-20: the interlocks, a pre-purge of five air changes and at least 15 s at a proven airflow,
  the igniter proven before any fuel, a trial for ignition of ten seconds, the trips (low-low water,
  airflow, fuel, flame) with the valves shut and a lock-out reset by hand, a post-purge equal to the
  pre-purge after a normal stop and by hand after a safety trip; the furnace: the oil left by a
  failed trial, by a passing fuel valve or by a bypassed scanner, its evaporation on the refractory,
  the vapour against the airflow and the explosive limit, ignition by the spark, the flame or a hot
  wall, a vented deflagration through the uptake – a puff or the casing blown, the boiler out of
  service; the repairs; the regulation paraphrased and cited.
- **Short circuit on the 440 V system** – the fault current from every source: each generator's
  sub-transient, transient and sustained current (field forcing) with its time constants and the
  decaying asymmetry, the running motors, the shore transformer; the fault through the cable of a
  consumer, at the load terminals of its breaker, on the busbars or in a generator's own terminals,
  the bus voltage during it; the breakers integrated in millisecond sub-steps – the motor breakers'
  instantaneous, the generator breakers' long-time, short-time and instantaneous elements, the
  latched trip decisions, opening times, the welded breaker; the selectivity verdict for the cases of
  46 CFR 111.51 (the fault at the load terminals of the device, cleared by the nearest device alone)
  and 111.12-11 (the instantaneous element above the most any one set can give); the arc energy and
  the damage classes (terminal box, starter cubicle, switchboard), the generators' two-second
  withstand, the contactors dropping out, the faulted circuit dead to earth on the megger until its
  repair; the regulation paraphrased and cited.
- **Deck steam line** – warming a cold line through: the steam admitted through the valve at its
  opening, the line's steam as an ideal gas at its saturation temperature, condensing on the cold
  wall as h A (T_sat − T_wall)/h_fg and in the cargo heating coils, the wall of eight tonnes warming
  by what condenses on it and losing through its insulation; the condensate through the manual drains
  (orifices under the line pressure, by gravity when cold) and the drip leg trap, otherwise lying in
  the line; the steam velocity, the full-bore slug picked up above the pick-up speed and stopped at
  the first bend with the Joukowsky pressure ρ c v – the flange blown above its limit, a steam leak
  until the gasket is renewed; the warm-up load and the drains' blow-off charged to the boiler; the
  blocked trap, the lost insulation and the sagging pocket; the coils fed at the saturation
  temperature of the line; the engineering article on water hammer paraphrased and cited.
- **Fluid systems** – pump curves intersected with quadratic system curves, ε-NTU heat exchangers,
  PI controllers with anti-wind-up, Walther (ASTM D341) viscosity–temperature relation for fuels.
- **Steam** – drum mass and energy balance with saturation properties, burner sequence, economiser
  with soot fouling.
- **Boiler combustion** – the air ratio λ is the air delivered (fuel valve position × linkage ×
  trim, less with a slipped damper, with the density of the engine room air) over the air the
  fuel burnt needs (13.8 kg/kg residual fuel, 14.5 kg/kg distillate). Dry flue gas:
  O₂ = 21(λ − 1)/(λ − 0.06), CO₂ from the maximum of the fuel diluted in the same way; CO, smoke
  number and unburnt fuel rise steeply as λ approaches 1 and with oil that is not atomised
  (viscosity above about 20 cSt at the burner, or a worn atomiser). The furnace and the tubes
  are one heat exchanger: flame temperature from the heat released in the gas, effectiveness
  1 − exp(−UA/ṁc) with UA ∝ ṁ^0.6 and reduced by soot and scale; what is left in the gas is the
  uptake temperature. Efficiency = 1 − stack loss − unburnt, 85 % at full fire and 90 % at low
  fire with a clean boiler. All coefficients are the simulator's own, for a boiler of 2.2 MW.
- **Inert gas and cargo tanks** – oxygen content from the air excess of the burner,
  O₂ = 21(λ − 1)/λ; tank pressure from the volume balance of delivered gas, cargo pumped out,
  leakage and pressure / vacuum valves; tank oxygen from the mixing balance.
- **Starting air receivers** – each receiver an open system with the energy balance of its
  air and of its steel shell: d(m·cv·T)/dt = ṁ_in·cp·T_in − ṁ_out·cp·T + hA(T_w − T),
  p = m·R·T/V. A series of starts cools the air nearly as an isentropic expansion and the
  pressure comes back as the shell warms it; charging warms the air and the pressure falls a
  little after the compressors stop, without any leak.
- **Auxiliaries** – vacuum evaporator.
- **Boiler water level and feed** – the level follows from the volume below the surface,
  V = M_w/ρ_f(T) + m_b/ρ_g(p): the water at the density of saturated water (a cold boiler filled
  to the lower part of the glass shows a normal level once steam is raised) and the steam
  bubbles on their way up, dm_b/dt = g − m_b/τ. The steam formed below the surface g is the
  steam leaving, less what the colder feed condenses at once, with the part that flashes from
  the stored heat while the pressure falls counted half. A consumer coming on therefore lifts
  the level although water is being lost (swell); a consumer going off, a burner stop or a
  surge of feed lets it drop (shrink). The remote level, the level controller and the level
  alarms see the drum through one transmitter; the gauge glass and the low-low level switch
  see it directly. The glass has a steam cock, a water cock and a drain cock: a choked passage
  gives a false level that blowing down finds. Level control is PI on the remote level, with
  the change of the steam flow added to the valve position when two elements are selected.
  Feed pumps p = p_0 (1 − (q/q_max)²) against the drum pressure through the feed valve
  q = K_v u √(p − p_drum); their net positive suction head comes from the hotwell level and
  the vapour pressure of the feed water, and the hotwell temperature from the heat balance of
  condensate, make-up, live steam from leaking traps and loss to the engine room. Densities
  are fitted to steam table values; drum size, bubble rise time, pump and valve sizes, heights
  and temperatures are the simulator's own, of the usual order for a small auxiliary boiler.
- **Bilge system** – three bilge wells, each with its suction valve, strainer (mud box)
  and level switch, and a reciprocating bilge pump of 5 m³/h to the holding tank. The pump
  lifts its full stroke as long as the vacuum it needs stays below its limit: two open
  suctions share it, a clogged strainer raises the vacuum until the pump cavitates and
  delivers less, and an open suction to a well that has run dry lets air in so that the
  pump loses its suction for every well. The fill rate of each well is worked out while it
  is not pumped, which is how a leaking pump gland is found before any alarm; a level switch
  can stick. Water above the tank top and the emergency bilge suction through a sea water
  pump. All figures are the simulator's own, of the usual size.
- **Engine room ventilation and heat balance** – two supply fans with two speeds, each
  on its fan curve against its filter and the pressure of the space. What the fans bring
  in, less what the main engine turbochargers, the generator engines and the boiler
  draw, leaves through the funnel casing and sets the pressure of the space; when the
  engines draw more, air comes back down the casing past the hot uptakes. The heat of
  the engine block, the exhaust manifold, the generators, the electrical plant, the steam
  pipes and the other machinery sets the room temperature, which is the intake
  temperature of the turbochargers. Filters foul with the running hours; AUTO chooses the
  speeds without letting the space fall under pressure; steam air heaters for cold
  weather. All figures are the simulator's own, of the usual size.
- **Engine room fire and the CO₂ system** – the engine room as one volume of air with
  its oxygen, CO₂ and smoke. The fire grows with its fuel and with forced air and is
  limited by the oxygen: flames are unhindered above 18 % and stop below 15 %. Fans,
  open fire dampers and funnel flaps, and the air drawn by running engines keep the
  oxygen up; a closed space leaks only a little. Six detection zones with loop fault,
  isolation and a dirty detector; a fire damper that does not close is indicated and
  closed by hand on deck. Persons leave after the general alarm and are counted at the
  muster station. The CO₂ bank is released from a cabinet (door alarm and fan stop, two
  valves, time delay) or by hand in the CO₂ room and gives about a third of the space as
  CO₂; whoever is still inside is lost. Hot surfaces at the seat cool only slowly, faster
  with boundary cooling: with air coming in the fire comes back. All figures are the
  simulator's own; the quantity of gas follows the rule usually quoted for machinery
  spaces.
- **Sewage treatment plant** – a culture of bacteria that has to be kept alive. The
  dissolved oxygen in the aeration chamber follows from the air the diffusers pass and
  from what the culture consumes; the culture follows the oxygen, falling within hours
  and recovering more slowly, and is killed by disinfecting cleaners. The air lift
  returns the sludge from the settling chamber; without it, or with the desludging
  overdue, the blanket rises until solids carry over. The effluent is disinfected by a
  dosing pump whose stroke is set by the trainee: poor effluent uses the chlorine up,
  too much chlorine is above its own limit. Nothing of this is seen without a sample,
  which shows oxygen, solids, BOD, coliforms, residual chlorine and settled sludge
  against the limits. Effluent above the limits goes to a holding tank and keeps its
  quality there; in port the tank is emptied through the shore connection. All figures
  are the simulator's own; laboratory values are shown at once.
- **Incinerator** – what it does is decided in its waste oil tank. Sludge is pumped
  over from the sludge tank with nearly a third of water in it; heated by a steam coil
  it lets the water go, quickly when warm and hardly at all when cold; the water is
  drained until oil shows in the sight glass, and what is left is kept uniform by a mill
  pump. A water layer that reaches the burner in one piece puts the flame out. The
  furnace is a heat balance: diesel oil of the primary burner, oil and water of the
  sludge, solid waste from the sluice, and the combustion air as the largest term, so
  that too much air, false air through the door and too little air each show in their
  own way in temperature, oxygen, soot number and draught. Sludge is released above
  650 °C and cut back at 1150 °C; the fan cools the furnace down after the stop. The
  transfer, the water drained and the sludge burned are operations of the Oil Record
  Book. All figures are the simulator's own.
- **Emergency generator** – an engine behind the breaker. A starting battery whose
  voltage under the starter says what it is worth: aged, flat or cold it turns the engine
  too slowly to fire, while on the charger it looks like any other. Three attempts, then
  lock-out; a hydraulic starter with an accumulator and a hand pump as the second means.
  A fuel tank with a quick-closing valve: left shut, the engine starts, runs for a minute
  and a half and then has to be primed. Radiator cooling that depends on the louvres of
  the room, a jacket heater for the stand-by. A test switch that simulates the black-out
  and shows the time to load. Started by hand the engine is protected by its trips;
  started by a black-out it runs on with alarms only until it seizes. Battery, starter,
  engine and room data are the simulator's own.
- **Control air** – a receiver with a mass balance, fed through a duty and a stand-by
  reducing valve and, as a last resort, from the emergency air receiver. The stand-by
  valve takes over by itself half a bar lower, if its isolating valve is open. A reducing
  valve can fail shut or stop shutting tight (the safety valve then holds the pressure);
  the common filter chokes. When the supply goes, the plant is lost in stages, with
  minutes between them: remote start of the main engine, slow-down from the air spring of
  the exhaust valves, then the control valves, each to the position its spring gives it
  (coolers to full cooling, steam to the fuel oil heater shut, boiler feed valve held).
  With the drier out of service, water collects in the low points of the lines where they
  are colder than the dew point, or comes over as liquid from starting air receivers that
  have not been drained; the valves then stick and the temperatures swing on every change of load until
  the low points are drained. Settings, volumes, flows and times are the simulator's own.
- **Oily water separator and 15 ppm alarm** – the holding tank has an oil layer, and what
  its suction draws depends on whether the tank has settled, whether water is being pumped
  in, and how much water is left under the oil. The separator has two stages: a gravity
  stage whose oil dome is emptied to the sludge tank between two probes, and a coalescer
  that loads up and shows it by its pressure loss. It has to be full of clean water before
  it is started. The oil content meter works on a sample of the outlet; its cell fouls and
  then reads high, which a zero check with flushing water shows and a brush cures. On
  alarm, on fault, without a sample, while flushed and while tested the three-way valve
  returns the water to the tank, and a recorder keeps time, reading and status. The test
  before a discharge finds a three-way valve that does not change over; untested, the same
  valve lets water above 15 ppm overboard. Emulsified oil from cleaning chemicals passes
  both stages, and the only answer is to keep the water on board. Clean water let into the
  separator to bring the reading down works, and is recorded as dilution. Efficiencies,
  volumes and times are the simulator's own; the 15 ppm limit and the behaviour of the
  alarm follow what is usually required of such equipment.
- **Exhaust gas economiser** – a gas side and a water side of its own. The heat it takes
  follows the gas flow, the temperature difference to the boiler water and the soot on the
  tubes; soot also raises the pressure loss of the gas side, which is shown beside that of
  the clean boiler at the same gas flow. Soot is dry at sea load and oily after long running
  at low load. The soot blowers only work when there is enough gas to carry the soot away,
  and hardly on oily soot, which is left for water washing with the engine stopped. Oily
  soot takes fire at a far lower temperature than dry soot. A soot fire takes its air from
  the exhaust gas: with the engine kept running it destroys the tubes within minutes, with
  the engine stopped and the circulating pump running it dies down and goes out. Soot
  blowing on the fire, tubes run dry in it, and water let onto tubes that have run dry are
  the three other ways of losing the boiler, and each can be made. A leaking tube shows as
  feed water far above the steam flow and a colder gas outlet; the economiser can then be
  isolated and run dry on a clean gas side. The two ignition temperatures are the ones
  usually quoted; rates, limits and times are the simulator's own. The pressure loss can be
  compared with the maximum the engine maker's project guide recommends across an exhaust
  gas boiler.
- **Starting air at the main engine** – the crank angle is followed, so the simulator knows
  where each piston stands when the engine has stopped. Every cylinder has its starting
  valve, opened by the control system while the piston is on its way down; the six air
  periods overlap, and the torque of the cylinders that are open follows the crank geometry.
  A starting valve that does not open leaves a narrow sector of crank positions from which
  the engine does not move at all: start failure, although it starts from everywhere else.
  The way out is the turning gear or a short start the other way, and the flywheel scale
  beside the air periods tells which valve it is. After half an hour of standstill the
  control system first turns the engine once through the slow turning valve. Water that has
  collected on a piston (here from a cracked cover, with the jacket water under pressure)
  stops that revolution: slow turning failure, and the engine is then turned by the turning
  gear with the indicator cocks open until the water has left. With slow turning cancelled
  the piston is driven against the water and the cylinder unit is damaged. A starting valve
  that leaks shows as a hot branch pipe on the running engine; starting air into the hot
  pipe blows its bursting disc. That the valves are opened by control air through solenoid
  valves timed by the control system, and that the engine is turned slowly before a start,
  follows the engine maker's published description; air periods, torque shares, times,
  temperatures and volumes are the simulator's own.
- **Fuel oil supply and circulation module** – a chain of pressures. A supply pump (screw
  pump) delivers more than the engine takes; the pressure control valve returns the rest to
  the suction and holds 4 bar. Behind the automatic filter and the flow meter lies the venting
  box, where the hot return oil from the engine meets the lowest pressure of the circulation:
  below about 2 bar (the saturation pressure of the little water every residual fuel holds, at
  135 °C) gas forms there, the circulating pumps draw it, and the pressure at the engine falls
  and swings. Gas and air leave through the automatic deaerating valve or, if that sticks, at
  the vent cock. The circulating pump sends three to four times the consumption through the
  heater in service, the cooler for distillate when it is in line, and the duplex fine filter;
  the overflow valve on the engine holds about 8 bar there as long as enough surplus returns.
  Both pumps leak internally in proportion to the pressure and the more the thinner the oil,
  so what holds on heavy fuel may not hold on distillate. A fouled heater shows as a steam
  valve wide open with the viscosity too high, and the change to the clean heater has to be
  made with the valve brought down by hand first. Pump capacities and pressures, heater and
  cooler ratings and the filter pressure drop follow the data the engine maker publishes for
  an engine of this size (project guide, fuel oil system; list of capacities); leakage, valve
  characteristics, the box, gas rates and fouling are the simulator's own.
- **Jacket cooling water system** – the water is kept as a mass. What does not fit into the
  engine, the pipes and the coolers at their temperatures stands in the expansion tank, so the
  same charge shows about 60 % cold, 66 % preheated and 70 % at sea; a level that moves at
  unchanged temperatures is a leak (falling) or something taking the place of water (rising).
  The tank above the engine gives the static pressure; with a pump running the cylinder covers
  stand at about 1.7 bar and the water there boils near 130 °C, with the pumps stopped at
  106 °C. Water above its boiling point turns to steam, which pushes water out through the
  overflow and takes the covers out of the water. Combustion gas from a cracked cover enters
  only while that cylinder fires: the deaerating tank gives an alarm, the level rises by the
  volume of the gas, the pump pressure swings and the outlet of that cylinder is unsteady; the
  cylinder is found by cutting out the fuel of one cylinder at a time, and the gas uses up the
  corrosion inhibitor only while it really enters. Work that opens the system leaves air in
  the covers, which halves the wetted surface until it has been let out at the vent cocks with
  a pump running, the level falling by its volume. A cylinder whose fuel has been cut out on
  purpose is left out of the exhaust temperature deviation. All sizes, heights and rates are
  the simulator's own, chosen to be plausible.
- **Main lubricating oil system** – the screw pumps deliver their swept flow less the oil that
  leaks back through the clearances; the leakage grows with the discharge pressure, with thin
  (hot) oil and with wear, so a worn pump shows as a pressure that falls when the oil warms up.
  The working point is where that line meets the resistance of filter, cooler and engine, with
  a relief valve at 5.6 bar. The automatic filter starts a back-flushing cycle at 0.5 bar
  differential pressure or, at the latest, after an hour; a cycle takes control air and 3 % of
  the flow for 30 s and leaves a tenth of the removable dirt. A small part of the dirt sticks
  and stays until the candles are cleaned by hand with the by-pass filter in service; cycles
  that follow each other and a pressure that no longer comes down are how that shows. The dirt
  arrives in proportion to the insolubles of the oil, so a stopped purifier is seen at the
  filter. The sump gauge shows the oil in the tank: the charge, expanded with temperature,
  less the oil that is in the engine and the pipes while a pump runs. Oil mist is reckoned for
  each of the six crankcase compartments: a main bearing feeds the two beside it, a crosshead
  bearing (which has no temperature sensor) only its own, and a hot crosshead bearing gets
  worse as long as the engine turns. The detector slows the engine down at 0.8 mg/l; with the
  detector out of order nothing does, and the crankcase relief valves lift. All figures are the
  simulator's own, chosen to be plausible, not those of a maker.
- **Central coolers** – two plate coolers in parallel on both sides. For each, k·A follows from
  the film coefficients of the two waters and the fouling layer in series,
  1/(k·A) = [ (Q_sw/Q_0)^−0.65 + (Q_lt/Q_0)^−0.65 ] / (2 (k·A)_0) + R_f, and the heat from the
  effectiveness of a counter-flow exchanger ε(NTU, C_min/C_max), or of a parallel-flow one while
  the sea water is reversed for back-flushing. The sea water divides between the coolers by
  their resistances: deposits on the plates add resistance and a fouling layer, debris at the
  inlet adds resistance only, which is how the two are told apart. The three-way valve sends a
  share of the LT water through the coolers, so a cooler that loses capacity shows first in the
  position of the valve. The sea water pumps work where their curve meets the resistance of
  chest, coolers and overboard line. The high sea chest draws air when the water above it
  (draught aft − 3.4 m) is less than 0.5 m plus 2 m × weather. All sizes and coefficients are
  the simulator's own, typical for a plant of this power; the steady state of the sound plant
  is the same as before.
- **Fire main** – heads in metres above the keel. Each pump H = H0 − a Q² above the sea level at
  its suction, pipes Δh = k Q² between four nodes (engine room, deck aft, midships, forecastle),
  a jet Q = Cd A √(2 p / ρ) at the nozzle after the loss of the hose, a relief valve that opens
  in proportion above 10 bar. The network is a chain cut into sections by its valves; every
  section with a source is solved exactly in each step (bisection on the head at the far end,
  walking back node by node until the balance of the first node closes), so what the pumps
  deliver is what leaves, at every step. Emergency fire pump in its room under the steering gear room: suction
  lift from the draught, priming time 10 s + 8 s per metre of lift, NPSH available = 10 m +
  draught − height of the pump − loss of suction pipe and strainer, NPSH required rising with
  the square of the flow; the flow cannot pass the point where the two are equal, and the head
  falls below the curve there. Shaft power that does not leave as pressure heats the water in
  the casing. Pump curves, pipe coefficients, heights and NPSH figures are the simulator's own,
  typical for a ship of this size, not those of a particular ship or pump; the 2.7 bar at the
  hydrant used as the limit is the usual requirement for a cargo ship of this size and has to
  be checked against the text of the regulation.
- **Turbocharger compressor map** – in corrected quantities, referred to 30 °C and 1.013 bar at
  the compressor inlet: speed n_c = n √(T_ref / T), flow φ = ṁ √(T / T_ref) / (p / p_ref). On the
  line of best efficiency φ = φ_N n_c and π = 1 + (π_R − 1) n_c²; along a line of constant speed
  the pressure rise climbs a little towards smaller flow, has its highest point on the surge
  line and falls towards choke, and the efficiency falls with the square of the distance from
  the line of best efficiency. The engine is an orifice between the receivers, so the working
  point is where compressor and engine agree on the flow. Left of the surge line the pressure
  rise collapses for a third of every 1.5 s cycle and the flow has to come back 2.5 % beyond
  the line before it ends: surging does not stop by itself. Deposits on the compressor and
  cylinders out of action move the surge line towards the working point; deposits on the nozzle
  ring, a quick rise of the load and a heavy propeller move the point towards the line. The
  shape of the map is the simulator's own, calibrated so that the sound engine keeps its
  scavenge pressure, exhaust temperature and consumption; it is not the map of a particular
  turbocharger.
- **Shaft line and stern tube** – journal bearings with a full oil film after Petroff,
  μ = 2π² (η n / p)(r / c), with the viscosity η(t) = η40 · exp(−0.045 (t − 40)); below a bearing
  number η n / p of about 1e-8 boundary friction is added (Stribeck curve). The friction power
  μ W π D n heats the bearing, C dT/dt = P − Σ UA (T − T_sink): to the sea, to the circulating
  oil, to a cooling water coil or to the engine room air, so a sound bearing settles by itself
  and a damaged one follows the shaft speed. Thrust bearing with tilting pads,
  μ = 3 √(η U / (p B)), the thrust from the propeller model. The oil in the stern tube stands
  under the head of a gravity tank, ρ_oil g (h_tank − h_shaft), against the sea,
  ρ_sea g (draught aft − h_shaft); two tanks for two draughts. The flow through the aft seal
  follows the difference in either direction, in proportion to the damage: oil to the sea or
  sea water into the oil, which emulsifies while the shaft turns, settles at rest and weakens
  the film. All dimensions, clearances, tank heights and limits are the simulator's own, typical
  for a shaft of this size; the friction of the shaft line (about 0.3 % of the power) is shown
  but not taken from the propeller.
- **Hydraulic power supply of the main engine** – the engine has no camshaft: system oil at about
  300 bar injects the fuel and opens the exhaust valves. Oil taken:
  q = z n (V_exh + V_fuel · index/index_MCR) + leakage, the exhaust valve actuators taking the
  same volume every revolution and the fuel boosters a volume in proportion to the fuel. Three
  engine-driven swash plate pumps, q = stroke · q_max · n/n_MCR, sized so that two of them cover
  the demand at about two thirds of the load; two electric start-up pumps with a relief valve at
  175 bar. Accumulators with nitrogen (p V^1.4 = constant) and the compressibility of the oil
  give the compliance C = dV/dp, and dp/dt = (delivered − taken − safety valve)/C. The control
  system holds a set point of 225 to 300 bar with the swash plates and limits the fuel index
  when the pumps are on full stroke and the pressure still falls. No injection below 120 bar,
  no start below 150 bar. The arrangement and the figure of 66 % load with one pump out follow
  the engine maker's project guide; volumes, pump sizes, set points and limits are the
  simulator's own. The pump power shown is part of the mechanical losses of the engine model.
- **Steering gear** – normal force of the water on the rudder N = ½ ρ c_N sin δ · A · u², with the
  speed at the rudder from the wake and a part of the propeller race, u² = v_a² + k · 2T/(ρ A_p).
  Going ahead the lever of the force behind the stock grows with the angle: the torque rises
  about with sin² δ and turns the rudder to midships. Going astern the lever is long and the
  torque drives the rudder over. Four rams on a Rapson slide: a pair gives Δp · A · R / cos² δ.
  A variable delivery pump, on stroke with the difference between order and angle, fills the
  rams: dδ/dt = Q cos² δ / (n A R). The pressure is the torque asked for over what the rams in
  service give per bar; relief valves at 1.25 times the working pressure limit it. A leak takes
  the oil of the running unit; at low-low level the gear is divided into two systems of one
  pump and two rams, and the leaking one stops on its level switch. Areas, deliveries and
  pressures are the simulator's own; times and tests are those of SOLAS II-1/29 and V/26.
- **Air conditioning** – humid air by temperature and water content (enthalpy, dew point,
  saturation); mixing of fresh and return air; cooling coil with surface temperature and bypass
  factor, condensing water below the dew point; evaporating and condensing temperature from the
  heat balances of evaporator and condenser, compressor capacity and power from both; the
  accommodation with heat through its boundaries, internal heat and moisture. Sizes are the
  simulator's own, typical of a tanker's accommodation.
- **Domestic fresh water** – hydrophore with an air cushion after Boyle's law (pressure × air
  volume constant), pressure switches for duty and stand-by pump, centrifugal pump curves,
  consumption over the day; calorifier as a heat balance with thermostatic steam valve and electric
  heater; UV intensity over the lamp hours; pH of the tank water from the mineraliser. Sizes are
  the simulator's own.
- **Fuel separators** – boundary between oil and water in the bowl from the balance of the two
  liquid columns in the centrifugal field, with the gravity disc, the densities of oil and water
  at the feed temperature and the pressure drop through the disc stack; water seal lost when the
  boundary passes the top disc; cleaning after Stokes' law for a mix of particle sizes (cut size
  with the square root of throughput and viscosity); bowl speed through a friction clutch; control
  unit with closing, sealing, displacement and sludge discharge; sludge space and fouling of the
  disc stack. Geometry and particle sizes are the simulator's own.
- **Fresh water generator** – a single-stage evaporator under vacuum. The brine is one mass with
  one temperature and one salinity: energy (heater − evaporation − warming of the feed), water
  (feed − vapour − brine taken by the ejector), salt (feed × 35 g/kg − brine × its salinity). The
  shell pressure is the vapour pressure of the brine, with its boiling point elevation, plus the
  partial pressure of the air that leaks in and that the ejector has not taken away. Heater and
  condenser by effectiveness–NTU; what evaporates is what the condenser can condense, less with
  air on its tubes or with distillate standing in it. So the shell temperature settles where the
  heater gives what the condenser takes. Carry-over of salt with the square of the vapour
  velocity, the brine salinity and a high brine level; scale with temperature and concentration,
  held back by dosing. Areas, flows and coefficients are the simulator's own, for 25 t a day.
- **Starting air compressors** – two stages with clearance volume: each draws in ρ·Vs·n·ηv with
  ηv = 1 − c((p2/p1)^(1/n) − 1); the pressure between the stages from the mass balance of the
  intercooler, so that it settles where both stages move the same mass; polytropic compression for
  temperatures and work; coolers with an effectiveness on the LT water, their heat in the LT
  circuit; water in the air from the outside humidity, separated after each cooler to what the
  air can hold there, drained, carried over or condensing in the receivers at the temperature
  of their air; dew point of the control air from the expansion and the drier. Dimensions and settings are the simulator's own.
- **Provision refrigeration** – three rooms as heat capacities (insulation, doors, new stores,
  coil); thermostats with solenoid valves; the common suction pressure from the balance of what
  the coils evaporate and the compressors pump away; compressor capacity from suction pressure
  and pressure ratio; pump-down control by the low pressure switch; back pressure regulator of
  the vegetable room; frost on the coils and defrosting by the clock; condenser on LT water with
  its heat balance. Sizes are the simulator's own.

The Procedures & model page inside the simulator gives the equations and the operating check-lists.

An instructor guide with every exercise (briefing, objectives, points, guidance), the malfunction
library and the alarm list is in [`docs/instructor-guide.md`](docs/instructor-guide.md). It is
generated from the simulator's own definitions with `npm run guide`.

For the trainees there is a workbook, [`docs/trainee-workbook.md`](docs/trainee-workbook.md): eight
worksheets (readings and their limits, propeller curve, heat balance, cylinder oil feed rate,
generator economy, boiler water dosing, fuel change-over, slow steaming) with tables to fill in on the
simulator, calculations and questions, and a key for the instructor. It is generated with the other
documents, so the key always holds the figures of the release.

## Project layout

```
index.html, css/          application shell and theme
js/core/                  simulation kernel, alarms, faults, exercises, scripted procedures
js/models/                physical models (no DOM – they also run in Node)
js/ui/                    mimic toolkit, pages, popups, trends, link between screens and stations
ics/                      initial conditions (generated)
tools/                    static server and classroom relay, IC generator, headless tests
docs/                     instructor guide, training programmes, questions of the examination (generated), comparison
                          with the engine maker's published data, certification file for DNV-ST-0033
```

## Development

```bash
npm test                    # complete headless verification (Node 18+), see below
npm run test:parallel       # the same checks spread over the processor cores; writes the class test report from its results
npm run ics                 # regenerate initial conditions after changing a model
npm run faults              # audit: effect of every malfunction at sea
node tools/shoptest.mjs     # main engine performance and heat balance along the propeller curve
node tools/reference.mjs    # main engine and auxiliary systems against the engine maker's published data
node tools/cyloil.mjs       # cylinder oil feed rate, oil grades, drain oil analysis
node tools/guided.mjs       # guided procedures: every step met when the scripted watch-keeper has done the work
node tools/guideplays.mjs   # the same for the procedures of the newer systems, and that no procedure is left out
node tools/paths.mjs        # every state field read by models, pages, exercises, guided procedures and alarms exists in the plant
node tools/counts.mjs       # every figure quoted in the documents against the program; no identifier used twice
node tools/bundle.mjs --check  # standalone file: modules join without cycles, every import is exported, script parses
npm run dnv                 # functional test programme of the certification file, writes the test report
npm run docs                # regenerate instructor guide and certification documents
npm run e2e                 # optional browser check of every page, the classroom network, a second screen and a watch team (needs Playwright)
```

Initial conditions are produced by a scripted watch-keeper that brings the plant from dead ship to
full sea speed using only normal operator commands, so they are always consistent with the models.

`npm test` runs, without a browser:

- a cross-check of every tag, valve, motor and alarm used by the pages against the plant model,
- every state field read by a model, a page, an exercise, a guided procedure, an alarm or a library condition looked up in
  the running plant; every identifier used once only; every figure quoted in these documents (exercises,
  alarms, malfunctions, jobs, pages, tests) counted in the program,
- all 88 guided procedures carried out from the first step to the last with the commands of the pages
  only, each step met, no condition broken and nothing refused on the way,
- a cold start from dead ship to full away using operator commands only, checked at every stage,
- large transients: crash astern, black-out recovery, synchronising (good, reverse power, out of
  phase), load step with automatic start of the stand-by set,
- the malfunctions that only show in a particular plant state,
- insulation monitoring and tester, protection relay settings and tests, 24 V DC supply, alarm
  channel test, inert gas alarm tests,
- all 106 exercises twice: with an idle trainee (must fail) and with a scripted expert (must pass),
- manual synchronising and local control of the main engine,
- design requirements: steering gear 35°–30° in 28 s on one pump, emergency generator on load within
  45 s, twelve consecutive main engine starts from the receivers, receivers charged within one hour,
- exact reproduction of a recorded exercise by the replay,
- instructor-defined exercises: every library condition, scoring, rejection of malformed definitions,
- the link between plant station, further screens and team stations: complete and changed-values
  frames, repair after a lost frame, commands, rights of the roles,
- the watch team relay: team codes, plant keys, tokens, order of commands, removal and closing,
- voyage and energy efficiency: required CII and ratings, fuel account against the tank contents,
  clean-ship reference, slow steaming, fouled hull and rough propeller, trim, voyage reports and
  the just-in-time plan,
- maintenance: permits in every initial condition, running hours, broken permit, effect of repairs
  on the plant, securing and return to service of the main engine,
- water treatment and fuel cleanliness: chloride balance of the boiler, blow-down, dosing, sea water
  in the condensate and its repair, oxygen and scavenger, cooling water inhibitor, insolubles, cat
  fines through the purifiers at different throughputs and their wear, laboratory tests,
- the Oil Record Book: operations found at sea and in port, missing, wrong and false entries,
  striking through, positions, operations across midnight,
- the main engine against the maker's published performance data at four loads and three ambient
  conditions, the auxiliary systems against the maker's list of capacities, and the generator
  engines against the published consumption, operating values and protection set points,
- the generator engines at their local panels: control position, start interlocks, pre-lubrication,
  emergency stop, exhaust temperature deviation of a cylinder and the repair of its fuel valve,
- the air conditioning plant: humid air relations, heat and moisture balances, design day, tropics
  and winter, capacity control, pressure switches, malfunctions and their repair,
- the domestic fresh water system: Boyle's law in the hydrophore, water and heat balance, pump
  cycling, loss and recharging of the air cushion, pump and pressure switch defects, hot water,
  steriliser, mineraliser, states saved by earlier releases,
- the provision refrigeration plant: a day at sea within its temperature bands, pump-down control,
  heat balance, pull-down after stores with one and two compressors, defrosting, every malfunction
  with its repair, protection, black-out, states saved by earlier releases,
- the fuel separators: the interface equation and the choice of the gravity disc for every density,
  Stokes relations, start sequence, six hours of service with its discharges, throughput and
  temperature, cold oil and the lost seal, a lighter fuel on the old disc, every malfunction with
  its repair, loss of the operating water, states saved by earlier releases,
- the fresh water generator: heater, condenser, carry-over and scale as functions; vacuum with
  and without the ejector; the rated point with its balances of heat, water and salt closed;
  load, warm and cold sea, the cooling water throttle; little feed, the salinometer dump and the
  tank counter; the flooded condenser, the vacuum breaker, jacket water before vacuum; six hours
  with and without dosing; every malfunction with its signature and its repair under a permit;
  states saved by earlier releases,
- motor starting: the equivalent circuit at standstill and at the rated point, star against
  delta; the fire pump direct on line and a ballast pump in star-delta on one generator; a
  cargo hydraulic pack direct on line on one and on two generators and in star-delta; the
  heavy consumer start request with and without a stand-by generator, withdrawn and out of
  service; the star-delta timer set too short; a tight pump and its overload trip; too much
  started at once on one generator; contactors dropping out on a soft source and the motors
  that come back; states saved by earlier releases,
- the bow thruster: power against pitch; the start interlocks; the heavy consumer start
  request and the autotransformer start; full pitch each way; turning the ship stopped,
  under way and alongside; one of two generators lost at full pitch with and without the
  load limitation; the limit with other consumers; the reserve against the load-dependent
  stop; worn hydraulic pump, pitch feedback out of calibration, failed cooling fan; states
  saved by earlier releases,
- the local water mist: nozzle and pump flows, the pressure with one, two and three
  sections; the stand-by pump and the weekly test; release in MANUAL and in AUTOMATIC by
  two detectors, the next detector seeing a large fire, smoke without flame; a dirty
  detector lens, a seized pilot valve and its hand lever, a failed pressure switch, a
  blocked filter, a passing section valve, blocked nozzles; the break tank run dry, the sea
  water back-up and flushing; the unattended machinery space; states saved by earlier
  releases,
- the ballast system and treatment plant: soundings, the water over the bellmouths with the
  trim, what a pump leaves; gravity ballasting, one and two pumps against the flow the dose
  allows; organisms taken in; the by-pass; the reactor trip without flow, the flush and the
  restart; an air-bound pump, the trim that frees it, the stripping eductor; tanks levelling
  out, overflow; exchange at sea and the log; a failed lamp and its renewal, the wipers, the
  strainer, a passing tank valve, a worn eductor nozzle,
- the cargo hydraulic system and cargo heating: one pack and two packs against the six pumps,
  pressure, rate and loads; the oil without and with its cooler; the relief valve with a failed
  compensator; a worn pack; a leak to the level alarm and the stop of the packs, the repair; a
  seized motor; stripping; trim and list with the tanks; states saved by earlier releases; the
  heating steam at sea in winter and the boiler carrying it; a leaking coil and the condensate,
- the deck machinery: scope and holding power; letting go, riding to the anchor, dragging in a
  rising wind and the chain paid out; a worn brake; heaving with one and two pumps, breaking out,
  the relief valve set low and its reset; oil heating with a fouled cooler, a leak to the level
  trip; the winches in autotension cycling the pump, walking out, on the brakes in a gale; states
  saved by earlier releases,
- the deck foam system: monitors with one and two fire pumps, the foam pump against the deck
  main, the ratio, the concentrate for twenty minutes; the manifold fire detected, put out,
  re-igniting and finished; lean foam, degraded concentrate, a worn pump, a leaking tank, the
  test line, flushing, the cargo ESD; states saved by earlier releases,
- the generator engine auxiliaries: the readings of the running set inside the published bands,
  the oil consumption, the preheater cycling and the pre-lubrication of the stand-by sets, a
  clogging LO filter with the change-over and the elements changed, the sticking thermostats, a
  cooling water leak with the make-up and the tank run empty, the preheater failed and renewed,
  a worn pre-lubricating pump, a cold start on the regulating valve, oil mist with the stop and
  the bearing renewed after cooling, fuel in the oil, fuel leakage, the fouled charge air cooler,
  a low sump topped up; states saved by earlier releases,
- the generator engines' fuel, nozzle cooling, turbocharger and bearings: the published bands on
  diesel oil and on heavy fuel, the diesel oil pump lost and overhauled, the clogging fuel filter
  with the set short of fuel and the change-over, the clean leak fuel tank filled by a cracked
  pipe and pumped back, the nozzle cooling thermostat, choked orifices with carbon trumpets, a
  stuck thermostat with cold corrosion, the turbocharger oil orifice choked to the bearing
  failure, the fouled turbine and its dry cleaning on load, the hot main bearing warning before
  the oil mist; states saved by earlier releases,
- the main engine operating panel: timing, index and exhaust valve offsets of a cylinder, the
  running modes and the firing pressure limit, the cylinder pressure measurement with its
  proposals, a drifting FIVA valve with the deviation alarm and the auto-tuning compensating it,
  a sensor reading high that the measurement shows and the auto-tuning follows, the calibration;
  states saved by earlier releases,
- the engine control system: the hot stand-by engine control unit and the change-over by hand,
  both units gone, a cylinder control unit failure with the cylinder cut out and back by itself,
  the auxiliary control units (start-up pumps, blowers, engine-driven pumps, bypass valve), the
  interface units and the bridge control, the panels and the network, the power supplies with
  their batteries, the loss of both and the start-up after it, a black-out, the jobs under their
  permits; states saved by earlier releases,
- the hull protection: the zones at their set point with the coated-hull current density in the
  published band, the propeller through the earthing device, a failed control electrode and the
  auxiliary one, an anode open, the rectifier failed, the controller stuck (over-protection and
  coating damage), manual mode, fresh water at the voltage limit, alongside, the readings log,
  the growth prevention (dosing to the flow, the anodes consumed, growth without the dose, the
  renewal under its permit); states saved by earlier releases,
- the gas detection: the sampling cycle within the published interval, a leak seen by the next
  sample and alarmed at the set point, the set point not above 30 % LEL, the deck's ventilation,
  a clogged line, BALLAST mode and the flushing with air, the cabinet shutdown and its restart,
  out of service with the portable instrument, the drifting sensor and the calibration, the unit
  failed; states saved by earlier releases,
- the dry dock: the dock's supply with the chests blanked, the engine blocked, the hull protection
  dry, the docking jobs under their permits, the dock master's refusals (blanks, valves open for
  overhaul, a sea valve open), no water for the fire, emergency fire and ballast pumps and none through a burst pipe, the fire main on the shore
  connection, the flooding with the low chest under water first and the ship
  afloat with the gate open, the undocking conditions and the ship back in port; states saved by
  earlier releases,
- the gas fuel: the tank's boil-off and relief, the change-over sequence and its timing, the pilot
  share, the specific gas consumption, the emissions and the speed on gas, the automatic change-over
  at low load, a leak alarmed at 30 % and shut down at 60 % LEL with the reset and restart, the
  ventilation, sealing oil, glycol, pump, control and detector failures, the leaking gas valve and
  the misfiring cylinder cut out, the valve train leak test, the nitrogen bank, the emergency
  shutdown, specified dual fuel; states saved by earlier releases,
- the LNG bunkering: the loading limit by density and the Code's closing-time limit, the checklist
  gates and the verification, the purge and leak test, the cool-down and the thermal shock, the
  transfer with and without the vapour return, the communication loss, the leak alarmed at 20 % and
  shut down at 40 % LEL with the reset, the overflow control, the parted coupling, the tanker's
  shutdown, the stuck valve, the drain, purge and delivery note, the jobs; states saved by earlier
  releases,
- the torsional vibrations: the natural frequency and the resonances, the limits for the shaft and
  the band above the continuous limit, the stress in and outside the range, the passages down and up
  with their times, a dwell in the range (slow passage, fatigue, damper temperature), the degraded
  and the seized damper, a cylinder cut out near the 3rd-order critical, the axial damper and the
  torsiograph, the jobs; states saved by earlier releases,
- the crankshaft alignment: the beam solver against closed forms, the new engine on a straight line of
  bearings, a low bearing's signature and its unloading, the hull, thermal, foundation and shaft line
  influences, the gauge records, the worn bearing found and renewed under the permit, a shell wearing
  at sea with the deviation alarm, the jobs; states saved by earlier releases,
- the crankcase explosion: the vented deflagration against the closed form and the sizing rule, the
  primary explosion of a hot bearing with the detector out, the hot crankcase and the air coming back,
  the secondary explosion through opened doors, a valve that does not re-seat, a damaged arrester and
  the blocked area, the fire and the fire party, the drill done right with the jobs under the permit;
  states saved by earlier releases,
- the enclosed space entry: the rusting tank closed and ventilated, the bump test and the dead cell,
  the test at three levels against the criteria, the permit's items and signature, the entry with the
  attendant and the detector, the fan trip with the alarms and the collapse, the rescue with and
  without breathing apparatus, the pump room leak and its fan, the cargo tank gas-freed, the
  crankcase after an explosion, the engine room after a CO₂ release, the jobs; states saved by
  earlier releases,
- the engine room flooding: the ingress law and the level-volume mapping, a burst sea water line
  against the pumps and the isolation, the sinkage, trim and free-surface loss, the flooding ignored
  (the motors, the engine, the switchboard, the generators), the watertight door, the steering gear room with the
  packing of the rudder trunk, its drain and its sill, the dry dock, the hull
  damage shored, the stern tube seal, the actions refused, the repair jobs; states saved by earlier
  releases,
- the deck steam line: the warm-through done right and done wrong, the Joukowsky relation, the
  running condensate against the trap, the blocked trap, the lost insulation and the sagging pocket,
  the cargo heating behind the line, the jobs; states saved by earlier releases,
- the short circuit: the fault currents and their decay, the cable and the bus voltage, the
  asymmetry, selectivity right and wrong, a consumer fault cleared by its breaker alone or by the
  generator breakers, the welded breaker and the backup, a generator fault, a bus fault, the arc
  and the damage, the withstand, the insulation of the faulted circuit, the repairs; states saved
  by earlier releases,
- the burner management: the sequence against the regulation, a failed trial and the purge by
  hand, the igniter, the scanner bypass, the passing valve into a hot and into a cooled furnace,
  the explosion and the damage, the way out, the repairs; states saved by earlier releases,
- heavy weather: the circular's formulas and conditions, the roll at resonance and off it,
  parametric rolling, the bilge keels lost, the propeller's emergence and racing eased by speed,
  the low sump's pressure in the roll, the boiler's level swing, the generator sumps, the advice to
  the bridge and the master's turn; states saved by earlier releases,
- the battery energy storage: peak shaving through a thruster start, the reserve against the
  load-dependent start, the blackout ride-through and the empty pack, the joule heat and the cooling
  lost, a cell fault held by the cooling and the management, the runaway, the off-gas and the fan,
  the suppression and the propagation, the explosion with the fan stopped, the repairs; states saved
  by earlier releases,
- condition monitoring by vibration: the sound plant in zones A and B, each defect's signature in
  the spectrum, the bearing defect growing with the running hours and stopping with the machine,
  the failure and the stand-by, the overhaul and the reading after it, the round, its alarm and its
  record; states saved by earlier releases,
- fuel quality: the ratings of blends at 10/50/90 %, the spot test's hour and record, the delivery
  and the heel, the sludge forming in the tanks and in the settling tank's blend, the purifier,
  filter and pumps at sea, the clean tank diluting the blend, the wax and the starved transfer, the
  heating that clears it, the distillate below its CFPP, the change-over thrown over against the
  one in steps; states saved by earlier releases,
- scrubber wash water: the titration curve and the plume limit, the PAH flow table, open loop at
  full load against the criteria, one pump against two, half speed, the nitrate sample, the estuary,
  the fouled PAH monitor and the 15-minute allowance, the drifting pH electrode, the port's
  prohibition in open and closed loop, the bleed-off and its treatment, the filter gone and zero
  discharge, the residue landed in port, the recorder's gap and repair; states saved by earlier
  releases,
- the oil discharge monitor: the interlock and the start sequence, the rate from ppm, flow and
  speed, the water down at the pump's rate, the ten-minute records, the interface and the stop at
  30 l/nm, the total at 1/30 000, loss of sample, the speed input, the power failure with the total
  retained, the override, the conditions of the regulation and the unlawful discharge, the Oil
  Record Book entry; states saved by earlier releases,
- the loading computer and the exchange: the balance of the curves, the laden and ballast
  conditions, the what-if of the steps, one side emptied alone, the free surface of slack tanks,
  the forward draught and the propeller, sloshing in a sea, the fore peak exchanged sequentially,
  the wing tank pumped through three volumes, the record, the conditions and the echo sounder;
  states saved by earlier releases,
- crude oil washing: each missing check refusing the start, the machines' throughput and the
  stripping, the top wash and the residue, the slop tank as the source, the pool without stripping
  and the bottom wash it spoils, the generator trip and the interlock, the restart and the resumed
  wash, the analyser against the portable instrument, the worn stripping, the stuck machine, the
  dips and the record; states saved by earlier releases,
- the cargo tank atmosphere: the envelope and the dilution line, the purge by displacement against
  dilution with the three levels and the main's pressure, the three instruments and the explosimeter
  without oxygen, the fans refused on a tank open to the main, the washed tank gas-freed and the
  entry model agreeing, the unpurged tank passing through the flammable range, the ullage port
  during a transfer, the recorder, the plant space's oxygen; states saved by earlier releases,
- the fire detection system: the galley smoke alarm and the two-minute general alarm, acknowledge,
  silence and the reset refused in smoke, the open circuit, the wire-to-wire fault and the earth
  fault, the disconnection for hot work with the patrol and the timer, the test in TEST mode and the
  overdue tests, the dirty detector, the battery and the dead panel, the purifier room fire seen by
  the panel and passed to the fire model, the general alarm by hand; states saved by earlier releases,
- the cylinder condition: the units and their rates, the wear with the hours and the trend, the dry
  liner raising the rate, the drain oil per unit, the inspection refused running and without the
  turning gear, the calliper's zero error, the grades, the ring breaking, the overhaul and the liner
  renewal, the running-in alarm and the scuffing of a unit loaded too early, the unit run in on the
  programme, the feed not raised, the blocked quill, the overdue inspections; states saved by earlier
  releases,
- the engine power limitation: the limiter holding the power at the limit, the release refused to an
  engineer, without the PIN and for a reason outside the safety of the ship, the release by the
  master with the record and the recorder, the reserve used, the reset and the notification alarm,
  the override without use of the reserve, the limiter malfunction and its indication, the torque
  meter, the Beaufort table; states saved by earlier releases,
- the shore connection: each step refused out of turn, the energising after the loop is proven, the
  HV breaker, the load check, the synchronised transfer without a break, the overload trip and the
  loss, the restoration and the reconnection, the transfer back with a generator synchronised in the
  window, the emergency stop, the pilot plug fault, the shore frequency, the failing cable, the dock
  state adopted; states saved by earlier releases,
- the funnel: soot and opacity from the smoke number, the white plume attached, detached and absent,
  the rise and the dilution of the plume, the readings and the minutes of the rule under way, at berth,
  at startup and before making fast, each source with its faults, the opacity meter, soot blowing with
  and without the scrubber, states saved by earlier releases,
- the cameras: the renderer (hidden surfaces, projection, haze, the optical depth of a plume, the
  horizon of a rolling ship), nine pictures in each of the ten initial conditions, moving machinery, the
  sight in smoke, blackout and battery, water in the picture, the alarms that call a camera, the
  malfunctions and their repair, the time a picture takes,
- the course of the exercise: every alarm, action, call and objective of a run against notes taken at every step of the calculation, the worst values, dips between two rows of readings, the same course after a
  replay and after an exercise was continued from an earlier moment, size and reading of a course that is kept, damaged and false courses,
- the medium-speed ship: engine and propeller against published figures, balances of heat, power and thrust; starting, clutching in, every telegraph position; control from every place, the blades moved by
  hand and locked; crash stop and full astern; loss of one engine; constant speed with the shaft generator; the first sign of each of its malfunctions and the repair of each; the ship from dead ship to full sea speed,
- every name used in a file is declared there, imported or known to browser or Node.js, and every import is used,
- all pages drawn without a browser in 78 states of the two-stroke and 80 of the medium-speed ship, among them every malfunction of a system at the same time: nothing fails, no value is missing, and the display beside each alarm lamp
  shows the value and the unit of that alarm channel,
- in the browser every control of every page, pressed once at sea and once in port with the windows that open from it: none fails, and whatever it does to the plant goes through the command interface, so that it
  is in the recording and works from every window and station,
- each of the 106 exercises, carried out by a scripted watch-keeper and recorded with a single stored state, the one at its start: the replay has only this state, the journal and the model, and ends in the same
  plant in every one of its values and with the same event log,
- recordings: what is kept on the server is the exercise, packed and unpacked again; recordings that are damaged, cut off, far too large when unpacked or sent in the name of another station are refused and change nothing,
- a class of forty stations played against the real server: the page for all at once, reports, eight watch teams, telephone calls, a command to everybody, all exercises ending at the same moment with their recordings,
- the table of the stations: who needs help, groups, order, search,
- each of the 234 kinds of words in the state of a plant, with a tag of a web page in it, on each of the 118 pages: it stays a word,
- the examination: every question with its key points, essential points and a source that exists; the normal values of the questions against the model at sea; papers drawn twice, with the
  right number of questions for every function and none twice; marks and suggestions; the operations to be shown, ticked by the plant when a scripted watch-keeper does them; the relay with and without
  PIN; an examination held between two stations in the browser, where no key point reaches the candidate,
- the walk and the round: no machine inside another, a way to every machine, walked in steps of a third of a metre without touching anything; every instrument and every valve to be seen from where one stands; the
  needles against the values of the control room; every sign found with its own sense and with no other, the signs that are there at sea and in port measured again; a
  round with its sheet, the noise, evacuation, carbon dioxide, water on the floor plates and in the steering gear room, states saved by earlier releases; in the browser the picture itself, a pump and a valve operated in it, the local stands, a push button held,
  the way to the emergency generator, the dark, the page without WebGL and on a telephone,
- the internal communication: every line between every two stations with its supply and its failure, the noise at both ends, the answers from the state of the plant, the
  reports owed and the calls of the bridge when they are missing, the orders after an agreement, every malfunction and job, states saved by earlier
  releases; the noise against the examples printed in the manual and the typical levels of a public guidance; the voice: the code of the telephone, the
  filters, the buffer, the relay that passes a packet to the other end only and keeps none, the certificate,
- the audible signals: the waves and pitches against the IMO code, which signal sounds in which state of
  the plant and when it stops; the spoken messages: every message of the program turned into words, only
  voices installed on the computer, the queue, silence when switched off,
- the watch drills: the same number gives the same drill, every group of machinery has enough to choose from at every level, a trainee who does
  nothing fails and one who watches, reports and repairs passes, nothing is given away before the end; the measured signs of the
  malfunctions on a sample, another one in every release,
- the training programmes and records: every session of every programme, the checks of a programme, damaged
  and hostile data, the evaluation of a group, the decision of the assessor, the assessment that is left
  early, the server with its PIN, double and late results, a person taken out of every file,
- the boiler survey: the pressure of the closed boiler as a function of the water, the temperature and
  the air left in it, the filling and the test pump, the holding time, a boiler filled hot, the gags,
  a leak seen at low pressure, an acceptance refused too early; the plates and the allowable pressure;
  the lift, the reseating and the adjustment of the safety valves, the accumulation with a sound and
  with a restricted valve; the low-water cut-off working and stuck; the gauge glass and the steam
  gauge; the calendar; every job; states saved by earlier releases,
- the ten initial conditions: finite numbers throughout, no time stamp left behind from before the
  clock was set to zero, the same plant whatever the clock starts at,
- the starting air receivers: the isentropic expansion and the heat transfer as functions; one
  start against the isentropic expansion; twelve starts and the pressure coming back with
  the mass unchanged; charging and the pressure falling after the stop; water carried over
  into the control air; the emergency receiver on a generator start; states saved by
  earlier releases,
- the bilge system: the suction of the pump as a function (one and two clean suctions, a
  clogged strainer, an empty well left open); a well pumped alone and run dry; an empty well
  open with a full one; the holding tank full; a clogged strainer cleaned under a permit; a
  broken valve spindle; a stuck level switch; fill rates in service and with a leaking gland,
  before and after changing the sea water pump; flooding and the emergency suction; states
  saved by earlier releases,
- the engine room ventilation: fan curve, filter, casing and air density as functions;
  the plant at sea, in port and cold with its air balance and heat sources; speeds by
  hand and in AUTO, under-pressure; hot weather with a clogged filter and a fan held at
  LOW, the effect on the main engine; cold weather with the air heaters; casing flaps
  and fire dampers shut; filter fouling and the jobs; states saved by earlier releases,
- the engine room fire: quantity and concentration of the gas, oxygen, the air exchange
  of the space with fans, dampers, flaps and engines; the fire growing and limited by
  its oxygen, put out by the gas, by water mist and by hoses while small; detection
  zones with their faults; the persons and the muster; the release cabinet, time
  delay, release by hand; re-ignition through a stuck damper and its prevention; the
  bottles short and their recharge; states saved by earlier releases,
- the sewage plant: air, oxygen, activity, effluent, chlorine demand and coliforms as
  functions; the plant in service and its sample; the discharge pump on its float
  switches; holding tank, shore connection, overboard in port; effluent above the
  limits held and counted when it goes overboard; the blower stopped and the hours of
  recovery; the stroke of the dosing pump too high and too low, the dosing tank empty;
  fouled diffusers with their repair, sludge return blocked, disinfecting cleaner,
  dosing pump diaphragm, float switch, settling chamber full, blocked overboard line,
  dosing pump tripped; the cold ship; states saved by earlier releases,
- the incinerator: separation, atomisation, air, oxygen and the heat balance as
  functions; the tank standing by; transfer, heating, separation of the water, drain and
  mill pump; start, heating up, burning at 20, 40 and 60 l/h, the damper by hand; solid
  waste, the sluice interlocks and the overload by two bags; stopping on the fan; a
  water layer with and without the mill pump; cold oil, an empty tank, no atomising
  air; coked nozzle, leaking door, blocked dilution air, fouled fan, thermostat stuck
  open, leaking heating coil, flame, fan and fuel failure; the entries of the Oil Record
  Book; the cold ship; states saved by earlier releases,
- the emergency generator: battery, cranking, firing, droop and endurance as functions;
  stand-by; a start by hand with its voltage dip and its entry in the record; load by
  hand and half an hour of running; the black-out simulation and a real black-out; the
  starter motor, an aged battery warm and cold, a failed charger and a flat battery; the
  jacket heater; the fuel valve shut, priming and the tank alarm; louvres stuck shut on a
  black-out and by hand; a worn oil pump by hand and on a black-out up to the seized
  engine; excitation; the breaker; the hydraulic starter and its accumulator; the dead
  ship; states saved by earlier releases,
- control air: steady pressure, stroke time and line temperature as functions; the
  actuator with air, without air, with an air lock and with water in its line; the balance
  of the receiver; duty valve failed with the stand-by valve open and isolated; alarm, start
  block, slow-down, spring positions and the overcooled engine; the emergency supply; a
  valve that does not shut tight; the choked filter and its renewal; a large leak; winter
  with and without the drier and with receivers not drained, sticking valves, draining and drying; the cold ship; states
  saved by earlier releases,
- the oily water separator: separation as functions; a discharge with its quantities and
  the recorder; the holding tank stirred up, settling and nearly empty; the oil dome with
  automatic and manual discharge, a fouled probe and a leaking oil valve; the exhausted
  coalescer, its renewal, the separator started empty and filled with clean water; test,
  flushing, sample valve, fouling, failure and cleaning of the oil content meter; the
  sticking three-way valve found by the test and not found; emulsion; dilution; discharge
  in port; states saved by earlier releases,
- the exhaust gas economiser: effectiveness, pressure loss and ignition temperature as
  functions; heat, velocity and pressure loss at sea and at reduced load; fouling over a
  watch, soot blowing at three gas flows, oily soot, the pressure loss alarm, washing; a
  deposit that ignites by itself and one that does not; a soot fire with the engine kept
  running, with the engine stopped, with the circulation stopped, with the soot blowers
  and a small one; a leaking tube found, isolated and plugged; a worn circulating pump and
  the stand-by start; states saved by earlier releases,
- starting air at the engine: crank geometry and air periods; starts from every crank
  position ahead and astern; twelve starts without the compressors; a starting valve that
  does not open (dead position, the air a failed start costs, start astern, turning gear,
  the positions it fails from, the repair); slow turning after a standstill, the slow
  turning valve, cancelling; water from a cracked cover (how it collects, where it runs
  off, slow turning stopped at the water, turning gear with cocks shut and open, damage
  with slow turning cancelled, the repair, an amount that passes); a leaking starting valve
  (branch pipe temperature with severity and with the fuel cut out, the bursting disc on
  reversing, the repairs); states saved by earlier releases,
- the fuel oil module: pump leakage, the supply side against the control valve, gasification
  pressure and heater as functions; pressures, flows and temperatures at sea and in port; a
  worn circulating and a worn supply pump; the control valve stuck open; the supply pump
  stopped at sea; a blocked flow meter with gas and a swinging pressure, the by-pass and the
  repair; air at the suction with and without a working deaerating valve, the vent cock, the
  other supply pump; the fine filter up to the relief valve of the pump and the other
  chamber; a fouled heater changed over the wrong and the right way; the cooler on heavy fuel
  and on distillate; states saved by earlier releases,
- the jacket cooling water system: static pressure, cover pressure, expansion and the effect of
  gas as functions; one charge of water in the cold plant, in port and at sea; the engine
  stopped for an hour; a leak up to the low level alarm, the make-up, the empty tank with air
  drawn in and the slow-down; a cracked cover with alarm, level, pressure swing and outlet
  temperature, another cylinder and the cracked one cut out, the inhibitor, no deviation
  slow-down for a cylinder cut out on purpose; the cracked cylinder chosen by the exercise;
  the repairs and the air they leave; vent cocks with and without a pump, with and without
  topping up; the engine run with air in the covers; overflow of a tank filled cold; pumps
  stopped and boiling; states saved by earlier releases,
- the main lubricating oil system: pump leakage, working point, filter differential pressure and
  sump volume as functions; three hours at sea with timer cycles; dirty oil; clogging candles
  with both alarms, the by-pass filter, cleaning by hand and the return to timer cycles; a
  by-pass filter left in service; a blocked flushing arm and lost control air; a worn pump with
  cool and with warm oil, two pumps on the relief valve; the sump level with the pumps stopped
  and started, with warmer oil, with a leak and while filling; oil mist with a warm main
  bearing and with a hot crosshead bearing left alone, slowed down and stopped, the crankcase
  permit after 20 minutes; a detector out of order up to the lifting of the relief valves;
  states saved by earlier releases,
- the boiler water level and feed system: densities, level scale, feed flow and suction head as
  functions; in port the water balance of the drum, the pump on its curve, the steam below the
  surface; swell and shrink on a load step with two elements and with one, on a burner stop
  and on cold feed; raising steam from cold with the feed valve shut and with the controller
  topping up; a transmitter reading high (the false level held without an alarm, the trip by
  the level switch, the repair); the gauge glass sound, with a choked water cock and with a
  choked steam cock; a worn feed pump, the stand-by start and the overhaul; one and two pumps,
  a sticking valve; steam traps blowing through (hotwell, suction head, cavitation, oxygen) and
  a hotwell made up cold; all initial conditions; states saved by earlier releases,
- the sea water system and central coolers: k·A, effectiveness and mean temperature difference
  as functions; at sea the heat of one cooler three ways (sea water, LT water, k·A × mean
  difference), the heat to the sea against the heat load, the division of the flows, the pump
  on its curve, the second pump; sea at 32 °C; fouled plates (k·A, pressure drop, valve) and
  cleaning one cooler after the other with both sides shut; a cooler shut on one side only; a
  blocked inlet and back-flushing (time, parallel flow); the outlet temperature alarm; the high
  chest loaded and in ballast, calm, in a moderate and in a heavy sea; muddy water and the
  strainer; the control valve with a failed actuator, by its handwheel and after its repair;
  states saved by earlier releases,
- the fire main: nozzles, pump curves and NPSH as functions; the main fire pump against the
  closed main (relief valve, hydrant pressures by height, motor load, half an hour without
  heating), with two, four and eight hoses; anchor wash, deck seal supply, section valve; the
  emergency fire pump loaded and at ballast draught (priming time, suction gauge, cavitation at
  the limit of the suction, alarm), against a closed main (casing temperature, alarm) and with
  the engine room shut off; burst pipe with and without the isolating valve shut, water in the
  bilge; worn pump, relief valve stuck open, blocked strainer, failed priming unit; every job
  with its isolation; the shore connection; states saved by earlier releases,
- the turbocharger: the map as functions (design line, highest point of every speed line on the
  surge line, efficiency); the sound engine at sea, down the propeller curve, accelerating from
  stand-by (also in cold air), in a crash stop and in a head sea without surging; corrected
  speed in cold and hot air; air filter, air cooler, bypass, turbine and compressor fouling on
  the map; surging with a badly fouled compressor (pulsation, exhaust temperature, consumption),
  stopped by 10 rev/min less, washing in service and its refusal at low load; nozzle ring and
  turbine washing; a cylinder out of action; states saved by earlier releases,
- the shaft line: pressures of sea and gravity tanks, friction coefficient, friction power and
  thrust bearing as functions; at sea the heat balance of the aft bearing, the consumption of a
  sound seal, the losses of the shaft line and the torsion meter; every telegraph step and
  astern; a destroyed aft seal on the HIGH tank (loss, level alarm), on the LOW tank (water
  coming in, sample, milky oil, warmer bearing), draining running and at rest, no tank open,
  both valves open; the ballast draught on either tank with the wear of the seal; a damaged
  stern tube bearing with slow-down; the intermediate bearing without cooling water and losing
  its oil; the forward seal; the earthing device and its repair under way; every job; states
  saved by earlier releases,
- the hydraulic power supply of the main engine: demand, pump capacity, accumulators and
  pressure fluctuation as functions; at rest the time the accumulators hold the pressure against
  the oil stored and the leakage, the start interlock, start-up pumps by hand and in AUTO with
  stand-by start, turning gear; starting, dead slow, stop, astern and a crash astern; at sea the
  oil balance against speed and index and the pump power; a main pump out with the load limit
  near two thirds; a leaking high-pressure pipe at half ahead and with the unit shut, a broken
  pipe with and without the start-up pump, shut-down; accumulators without nitrogen, a clogging
  filter with change-over and overhaul under way, a safety valve that lifts early; every job;
  states saved by earlier releases,
- the steering gear: torque of the water ahead and astern, Rapson slide, oil and time of the
  swing as functions; at sea the pressure against the torque at 10, 20 and 35°, the 28-second
  swing with one and with two pumps, reduced speed, going astern, the rudder held with the pumps
  stopped; a leak in either system with level alarm, automatic isolation, steering regained,
  the leaking system stopped, two rams at full and at reduced speed; repair, refilling from the
  storage tank and return to common pipes; worn pump control, early relief valves, air and
  venting, clogged filter, feedback transmitter, tripped pump; every job; oil temperature over a
  watch; states saved by earlier releases,
- the boiler combustion: flue gas and losses as functions of the air ratio; the furnace heat
  balance against the steam made; firing rates by hand, the servomotor and the air on a load
  step; the air trim to both stops; change-over to residual fuel while firing, the fuel heater
  switched off, a cold service tank; soot from a clean and from a smoking flame; every
  malfunction with its signature and its repair under a permit; raising steam from cold; a day in
  port in AUTO; states saved by earlier releases,
- the starting air compressors: volumetric efficiency and the balance of the two stages, unloaded
  start and non-return valve, temperatures against the polytropic relation, work against one
  stage and against isothermal compression, heat to the LT water, charging time, automatic
  control, the water balance in temperate and tropical air, receiver drains, the control air
  drier, every malfunction with its repair, loss of cooling water, shut filling valves, states
  saved by earlier releases, twelve hours without the trainee,
- the 112 functional tests of the certification test programme.
- Not in `npm test`: `node tools/soak.mjs sea 24 7` runs a day of the plant with random operation
  and malfunctions (about ten minutes), checks every number of the state after each action and
  the snapshot round trip every hour; the two seeds used before a release are 7 at sea and 11 in port.

## Simulator standard (DNV-ST-0033)

The simulator has been prepared against DNV-ST-0033 *Maritime simulator systems* (April 2025),
function area machinery operation, **class C** (instructor-led) and **class D** (student-led).
[`docs/dnv-st-0033/`](docs/dnv-st-0033/README.md) contains the compliance matrix, the documents the
standard asks for, a functional test programme with its report, and the steps to a certificate.

This is preparation, not approval: a certificate is issued by DNV to a training centre for its
installation after document review and witnessed tests, and the plant behaviour still has to be
validated by experienced marine engineers.

## Limitations

This is a training aid for procedures, system understanding and fault finding. It is a generic
plant, not a replica of a specific ship or maker's engine, and it is **not certified or
type-approved** to a simulator standard or by a maritime administration. Numerical values are
representative, not guaranteed.
