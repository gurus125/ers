# Change-log

Record of changes to the simulator software, as required for a certified simulator
(DNV-ST-0033 [1.9.1.5]: action, alteration achieved, date). The release number is shown on the
*Session & exercises* page, in debriefing reports, result records and recording files.

A training centre keeps its own log of installation and maintenance work (hardware, browser
versions, date of each software update on its stations) next to this file.

## 1.92.0 – 2027-01-01

A second ship: two medium-speed engines on a reduction gear, and a controllable-pitch propeller (DNV-ST-0033 table 4-3, item 1.1.2).

- **MT TRAINING MOON.** Hull, generators, boiler, cargo, ballast and all auxiliary systems are those of MT TRAINING STAR; two nine-cylinder four-stroke engines of 4 500 kW at 720 r/min drive the propeller over clutches and a gear. Four initial conditions of its own: dead ship, in port, stand-by, at sea.
- **Engines** with charge air and turbocharger, lubricating oil, high- and low-temperature water, pre-lubrication, preheating and starting air of their own, each computed by itself and compared with a published project guide.
- **Clutches** that slip while they close, heat up and can fail; **gear** with its oil system and bearings.
- **Controllable-pitch propeller** by blade elements in all four quadrants: astern without stopping the shaft. Hydraulic power pack, local control, hand pump, lock in the emergency ahead position.
- **Propulsion control**: combinator and constant speed, start and clutch sequences with the reason when something blocks them, load sharing, load control of the pitch, load reduction and shut-down of one engine while the other one drives the ship.
- **Six pages** of its own; the list of pages, alarms, malfunctions, jobs, check-lists, cameras and the conditions of the exercise editor follow the ship.
- **For the training**: 78 malfunctions, 76 maintenance jobs, exercises 99 to 106, eight guided procedures, twelve check-lists, a programme of four days.
- **Signs of the malfunctions and watch drills for both ships**: all 587 malfunctions that are possible on the second ship were measured there, at sea and in port. The library of the instructor shows the signs of the ship that is running, and the debriefing finds the first alarm of a malfunction on either ship.

Corrected, on both ships.

- **Check-list 86, exercise 76 and its procedure**: with the engine room flooding and nothing done, the water reaches the crankcase doors of the main engine after 20 minutes and the motors of the pumps after 29. The texts had it the other way round.
- **Page *Compressed air***: a start of the main engine takes about 1 bar out of both receivers together, not out of one.
- **Labels.** On more than twenty pages a word lay on another one, was half hidden by a button or a display, was crossed by a pipe or ran over the edge of its box, on some of them only in the cold ship, in the dock or with an alarm standing. A check in the browser looks for all of this now, on every page.
- **Pages *Control air* and *Heavy weather*** showed the true water level of the boiler, not the reading of the level transmitter, which can be wrong.
- A command that named a malfunction, a motor or a valve that does not exist was accepted or ignored without a word. It is refused now, with the reason; the same for equipment of the other ship.
- **A guided procedure with a situation** that was started from a further window, or by an instructor inside a watch team, loaded the initial condition but did not set the situation. The station that runs the plant does both now.
- **The walk**: at fourteen machines the button WHOLE SYSTEM led to pages that do not exist.
- *Instructor* page: the active malfunctions and the note for the debriefing stand beside the orders of the bridge, without scrolling. The printed debriefing report names the ship and its engine.

- Functional tests P-18 to P-21, B-77 and B-78 (112 tests). In `npm test`: `tools/ms.mjs`, `tools/names.mjs` (names that are used but neither declared nor imported; malfunctions, motors, valves, alarms and jobs that a file names but the program does not have). The checks of pages, words, cameras, alarms, jobs, drills, procedures, exercises and recordings go through both ships.

## 1.91.0 – 2027-01-01

Every exercise at the desk of the instructor, and a class of forty stations.

- **Recordings on the server.** When an exercise ends, its whole recording goes to the server. REPLAY in the list of results and in the records of a trainee opens it on the instructor's PC: all pages, any speed, from any moment, and RESUME FROM HERE. The plant of that PC is laid aside and comes back with
  EXIT REPLAY. The last 200 are kept (`--recordings n`), with the PIN only.
- **LOOK BACK** in the table of the stations: an exercise that is still running, as a replay, without disturbing the station.
- **The table of the stations** says who needs help (no contact, black-out, engine shut down, alarm not acknowledged for more than three minutes, no action for more than ten), is sorted by any column, shows parts of the class and finds stations, people and exercises.
- **Files of recordings** are packed (about a quarter of the size) and can be opened as they are; older ones are read as before.
- The replay computes its way to a distant moment in pieces, so that the page stays alive; the bar of the replay has two lines and says whose exercise it is.
- **`tools/load.mjs`**: a class of any size played by a program, as a test of the release and as a check of a room's server and network before the lesson.
- The server sends the files of the program packed and only when they have changed: a class that opens the page at the same moment gets it quickly (forty stations at once in 2.0 s on the computer that made the release, 63 MB together).

Corrected.

- **Lost clicks.** A button in a table that is drawn again while the pointer is down lost its click, most often in the table of the stations. It gets the click now.
- The table of the stations stood still while a box in it had the keyboard, and it put PC 10 before PC 2.
- A station could report a result, a course or a name for another station. The server takes them only from the station itself now.
- Words from another station, from a saved plant or from a recording were written into the event log, the engine log book and the voyage reports as they came; with a tag in them they would have become a part of the page. They are words now, on every page, and the
  page runs no scripts but those of its server.
- The replay at real speed and slower fell behind: two minutes at half speed took five minutes instead of four. Less than a step is not thrown away any more.
- A saved plant with an unknown place of the person on the round stopped the page *Walk through the engine room*.
- Documents: the description of the user interface had no text for the page *Guided procedures*, and the compliance matrix said of items 1.2 to 1.5 of table 4-3 that they are for class A, B and S only. Items 1.2.1 and 1.2.3 are asked of every class where the
  ship has electric propulsion, which is not simulated.
- Eight tests named malfunctions, a pump, a valve or a repair job that do not exist, and so tested less than they said. They name real ones now; one of them, the silencing of the fire alarm at the panel, has got the check it lacked.

- Functional test I-11 (106 tests). In `npm test`: `tools/recordings.mjs`, `tools/stations.mjs`, `tools/load.mjs`, `tools/words.mjs`. In the browser checks: `tools/e2e-recording.cjs` and `tools/e2e-class.cjs`.

## 1.90.0 – 2027-01-01

The course of the exercise for the debriefing, and alarms that say how far it went.

- **Page *Debriefing: course of the exercise*** (112 pages): the whole exercise on one time axis, with lanes for orders, malfunctions, alarms, alarms standing, actions by station, telephone calls, objectives and notes, and the curves of four readings with the limits
  of their alarms. Pointer, keys, zoom; the replay opens at the moment that is marked.
- **Numbers**: alarms in the busiest ten minutes, time until they were acknowledged, and for every malfunction the first alarm, the first action, the report and the repair.
- **Notes of the instructor** during the exercise, kept at their moment, closed for the trainees until the end.
- **The course is kept with the result** on the server of the classroom; the instructor opens it with COURSE from the list of results or from the records of a trainee. It is part of the printed debriefing report. Taking a person out of the records removes the courses as well.
- **Alarm channels with units.** The alarm list shows value, worst value since the condition began, limit and delay, and finds a channel by tag or words, also by what the short forms stand for. In the event log an alarm carries the value that raised it, its return the worst value.
- The recorder looks at the plant at every step and keeps short dips and peaks in the curves.
- The instructor guide prints the limits of all channels with their units. Six questions of the examination have got a limit they lacked or a better unit.

Corrected.

- **Buttons that did nothing.** On 26 pages of single systems, from the battery room to the vibration round, and on those of the engine room ventilation, the fire control station and the sewage plant, a button that was pressed in a further
  window or at a station of a watch team was not carried out. At the plant station it worked, but a replay showed its effect only with the next key frame, up to ten seconds later, and did not refuse it while it was running. All buttons go through one
  command interface now, and a check presses every control of every page and fails when one does not.
- Engine power limitation: ENTER PIN ended with a script error, so that the limit could not be released from the page (since 1.81.0).
- Engine log book: TAKE READINGS NOW had no effect from a further window as long as the book was empty.
- On the pages of single systems the sea, the distance to land, the special area, the depth, the rule of the port on wash water and the power limit of the ship are set by the instructor. At trainee stations of a classroom with a PIN they are refused now.
- The cable of the shore connection can be connected alongside only, the valves of the bunker manifold open only with a hose on the flange, and a recognised organisation confirms the power limit only after it has been released.
- An exercise that was ended in its first moment counted as still running.
- **Recording.** What a page writes into the event log itself (messages and notes of the instructor, messages of the bridge, work by hand such as a filter that is cleaned), fault reports, the end of an exercise and the name of the station that
  gave a command were not in the journal. A replay that began between two stored states left them out until the next one. Now everything that reaches the plant from outside is in the journal, a note that is written while a replay is shown
  belongs to the recording, and a recording that is opened from a file checks each of its commands.
- The moment at which the objectives of an exercise are looked at is kept in the state of the exercise. Before, a replay could reach an objective up to half a second earlier or later than the exercise had.
- **Exercise 58, de-ballasting.** The scripted watch-keeper lost the objective for list and trim (90 %), although the instructor guide says that it reaches 100 % in every exercise. The ship has a small list to port, and the free surfaces of the
  half-empty tanks bring it to 1.7 degrees. The watch-keeper now takes a few tens of cubic metres out of No.2 port as well, and the hints of the exercise say that the list has to be watched. The exercise itself and its marks are unchanged.

- Functional test I-10 (105 tests). In `npm test`: `tools/course.mjs` and `tools/pages.mjs`, and the check of the scripted watch-keepers also replays every exercise from its first state. In the browser checks: `tools/e2e-course.cjs` and
  `tools/e2e-controls.cjs`.

## 1.89.0 – 2027-01-01

Oral and practical examination at the simulator, and self-study with the same questions.

- **Page *Examination*** (111 pages). 263 questions with 1 274 key points, 203 questions made from the ship (alarms, limits, places, operations to be shown) and 279 cases from the measured signs of the malfunctions, on the competences of tables A-III/1, 2, 4
  and 6 of the STCW Code. Printed in `docs/question-bank.md`, which is generated.
- **Self-study** for every station, with questions that come again until they are known.
- **An examination between two stations**, two windows of one PC or two PCs of a watch team. The paper comes from its number and can be changed and printed; the question stands above every page of the candidate; help, guided procedures
  and the questions are closed there; written answers, live readings and the time reach the examiner.
- **Demonstrations.** 41 guided procedures are carried out without the guide. The plant finds the steps that are done and the conditions that were not kept.
- **Practical part**: an exercise of the same table without hints at the same station.
- **The examiner decides.** The program suggests by written marks and gives its reasons; every verdict and the decision can be changed, and the record shows both. Printed record, list of the records, a line in the course record.
- **Questions of the centre**, and for every question how often it was put and how it was answered.
- The signs of 124 kinds of malfunctions have got a text: how to make sure of the cause, and the first measure.
- Every scripted guided procedure of the tests also proves that its steps and conditions are recognised without the guide.
- Functional test I-09 (104 tests), `tools/exam.mjs` in `npm test`, `tools/e2e-exam.cjs` in the browser checks.

## 1.88.0 – 2027-01-01

The engine room in three dimensions, and the watch-keeper's round.

- **Page *Walk through the engine room*** (110 pages): six decks with 133 machines, drawn in the browser without a graphics library from the state of the plant. Shafts, needles, level glasses, lamps, valve wheels,
  beacons, leaks, steam, smoke, fire and water on the floor plates move with the simulation; after a black-out only the emergency lights burn. Keys, mouse, touch and a list of the machines; a plan of every deck.
- **Local operation.** Push buttons and valves are used in the picture or beside it; main engine, generators and steering gear are taken over at their local stands; every space has its telephone.
- **Four senses.** 300 malfunctions leave a sign at their machine that is seen, heard, felt or smelled. The sound is that of the place; with the listening rod one machine stands out from the others.
- **The round.** A sheet with fourteen areas, readings beside those of the round before, findings, and what was missed; a needle outside its range for a good reason counts neither way. The noise that the person has taken, with and without ear muffs, and the time without the dead-man alarm. Evacuation alarm, carbon dioxide and
  deep water concern whoever is down there.
- **Exercise 98**, five things wrong and an empty alarm list, a guided procedure (80), check-list 106 and functional test I-08 (103 tests). Watch drills of the group *Found on a round only, no alarm comes* at three levels. A day of rounds in the training programmes: 288 hours.
- **For the instructor**: the library of malfunctions shows where a sign is found and can be filtered by it; the solution of a drill and the table of the stations show where the watch-keeper is.
- **Rudder trunk.** A worn packing lets the sea into the steering gear room of the laden ship (malfunction, job, sign). Its gland is tightened, the water goes down to the aft bilge well by a drain that somebody has to open. The page of the flooding shows the room, its door and
  its sill.
- `tools/round.mjs` in `npm test`, `tools/e2e-walk.cjs` in the browser checks.

Corrected.

- Engine room flooding: the steering gear room had been put 2.4 m above the keel, so that an open door flooded it from the first water on the floor plates. It lies 10 m above the keel. The main switchboard stood at 10.5 m, above the generators; it stands beside them at 7.5 m, and with it every breaker
  opens. The emergency fire pump stands in a room of its own under the steering gear room, as its own page had it.
- Dry dock: the fire pump, the emergency fire pump and the ballast pumps drew water from the dry dock, and a burst pipe or an open stern seal flooded the ship there. Now nothing comes in or out until the dock is flooded, and the fire main hangs on the shore connection.
- The initial condition in the dry dock had full cargo tanks. The ship is docked discharged, washed and gas-free, 3.1 m forward and 4.35 m aft.
- The alarm on the draught is for the passage, not for the ship in port.
- The helm push buttons at the steering gear act while they are held. They went on acting when the page was left with the button down.

## 1.87.0 – 2026-12-31

Internal communication: who is called on which line, what is understood in the noise, and who has to be told.

- **Telephone in the top bar** (button ☎, key T) and page *Internal communication* (109 pages): thirteen stations on the ship's telephone, the sound-powered line and
  the talk-back, public address with four zones, a table of the tests before departure and arrival.
- **Answers from the plant.** The bridge, the master, the chief engineer, the second engineer, the electrician and the motorman answer in short standard sentences from the state of the simulation. They repeat what
  they understood, doubt what is not true, never name a malfunction. The bridge gives or refuses permission to stop, slow down or turn the main engine, to test the steering gear, to blow soot or to pump bilge
  water by position, wind and sea, and rings the telegraph after what was agreed.
- **Reports with their times.** Black-out, stop and slow-down of the main engine, loss of steering, fire and flooding have to be told to the bridge and to the chief engineer. If nobody does, the bridge calls after about 100 seconds and
  asks. The debriefing and the printed report show who was told, on which line and after how long.
- **Noise.** Fifteen spaces with the sound of the machines that run there, in octave bands, beside the limits of the IMO noise code and the time without ear muffs. It decides whether a bell is heard and how well a line is understood, from 1 to 5.
- **Voice between persons.** In a watch team, and with the instructor who has joined with LIVE, the called person picks up and the two speak with each other through the relay of the classroom. The instructor can listen to a call between two trainees; both are told. Nothing is recorded or recognised.
  `tools/serve.mjs --https` opens the encrypted address that browsers ask for before they give the microphone, and prints the fingerprint of its certificate.
- **Exercise 97**, a watch at sea in which the talking counts as much as the engine, and a guided procedure for the tests before departure.
- Seven malfunctions (exchange, its battery, a shorted handset, the call signal of the engine room, amplifier, talk-back station, a worn cord) with their repairs, three alarms.
- An exercise can state that a slow-down belongs to it; then it costs no points.
- Built-in help: check-list 105 on the lines, the tests, who is told what and how; sections on the telephone and on the watch drills.
- `tools/faultsigns.mjs` also checks that the exercises named with a malfunction are those that set it.
- The certification matrix still named 90 operating check-lists; there are 105. `tools/counts.mjs` now checks their numbering and the quoted figure.
- Performance description: capabilities and limitations rewritten; they still named gas fuel, batteries, fault currents, ship motions and tank washing as not simulated.
- Functional test I-07 (102 tests), `tools/comms.mjs`, `tools/noise.mjs` and `tools/voice.mjs` in `npm test`, `tools/e2e-comms.cjs` with an artificial microphone in the browser checks. The programmes have 284 hours.

Corrected.

- Replay: the commands of the engine room ventilation, of the fire control station and of the sewage plant, and the calls of the new telephone, were not written into the journal of the recording. A replay that began at a key frame after
  them was right, one that had to repeat them was not, and during a replay they were not refused. They are recorded and repeated now.
- TAKE OUT OF ALL RECORDS left the name of a person without any result in the copy `training.json.before` of the server. The copy is emptied now.
- The lights of the signal column covered the button HANG UP of the telephone and the last button in the bar of a guided procedure. They stand below the bars now.

## 1.86.0 – 2026-12-31

Watch drills with hidden malfunctions, and what there is to see of every malfunction.

- **Watch drills.** A quiet watch at sea or in port in which something goes wrong that nobody has announced. A number, one of three levels, a group of
  machinery and the condition of the ship make the drill, the same on every station. Started from *Session & exercises*, from *Classroom network* (the same for all
  selected stations or each another one, with the solution for the instructor) and from the training programmes, as an exercise or as an assessment.
- **Closed objectives.** The objectives about the malfunctions and the score are shown when the exercise has ended. The debriefing lists each malfunction with
  the times when it was set, reported and put right, what there would have been to see without any action, and the repair. The exercise editor offers closed objectives, the conditions "malfunction
  found and reported" and "malfunction repaired" (177 conditions) and the pace of the repair work.
- **Signs of the malfunctions.** All 692 were measured on the model at sea and in port: alarms with their times, slow-down, shut-down, black-out,
  readings that move, alarm points that come near their limit (`tools/faultsigns.mjs`). The library on the *Instructor station* shows them and chooses by them; the instructor guide lists them.
- **Training programmes**: nine watch drills added, together 51 days and 282 hours. Drills with different numbers count for the session of their kind.
- A fault report is accepted for every malfunction set during the exercise, also when it has been repaired before the report.
- **Plant**, found by the measurement: a damaged main bearing or thrust bearing, a scuffing liner and gas blown past the piston rings give their heat only
  while the engine turns; before, they raised temperatures and alarms of an engine at rest. A scavenge fire of an engine at rest burns out by itself, because no fuel is
  injected; before, the unit had to be cut out for it. Liner wear rate, iron and base number of the drain oil are worked out only while the engine runs.
- Functional test I-06 (101 tests), `tools/drill.mjs` and `tools/faultsigns.mjs` in `npm test`, `tools/e2e-drill.cjs` in the browser checks.

## 1.85.0 – 2026-12-31

Training programmes, assessment and the records of the trainees. No new system of the plant; the corrections below concern it.

- **Page *Programmes & records*** (108 pages). Ten ready-made programmes of together 51 days and 271 hours, from a ten-day course
  at operational level to a one-day refresher, with briefing, planning, exercise and debriefing for every session, the
  guidance that is withdrawn step by step, and the competences of tables A-III/1, 2, 4 and 6. A check against section A-I/12 of the
  STCW Code. Own programmes of the centre. Printed plan, briefing sheet, debriefing questions, observation sheet.
- **Trainees instead of stations.** The people at a station are marked by name; a result belongs to them, in a watch team to
  the people of all its stations. Groups with attendance, progress by exercise and competence, hours in real time.
- **Assessment.** An exercise can be started as an assessment: no hints, guided procedures, help or replay until it ends. An
  assessment that is left early is recorded with a mark, and so is an exercise continued from a saved state or a replay
  position; before, loading another plant left no trace. The assessor decides with a sheet for each trainee.
- **Malfunctions stay closed until the exercise has ended.** The event log, its export as a text file and the printed report of a
  trainee station named the malfunctions that the instructor or the exercise had set, while they were still to be found. Now they
  appear when the exercise is over: on the page *Assessment* and in the report as a table with the times when they were set and
  reported, and in the log. On an open instructor station the log shows them at any time. The scores and the number of
  malfunctions of the other stations are no longer sent to a trainee station.
- **Printed course record** for each trainee: a record of training, not a certificate.
- **Exercises in numbers**: first scores, share that passed at once and real time, to judge the exercises themselves.
- **Server** (`tools/serve.mjs`): training data and results in a folder of choice (`--data`), written so that a power failure
  does not damage them; double results are recognised, and results are sent again until they are confirmed; two instructor
  stations cannot overwrite each other; names are given to trainee stations only for the open group; the results folder is
  not served as files; texts in the CSV file cannot act as formulas; a person can be taken out of all records.
- **PIN and team code**: compared in constant time (PIN), no longer part of an address that a proxy could log, and closed
  for a minute after ten wrong attempts from one PC. Until now a team code could be tried without limit.
- Guided procedures carried out to the last step are recorded.
- The copy of a trainee's plant that the instructor opens with VIEW no longer reports a result of its own.
- STCW references of eight exercises completed or corrected: exercise 56 named the competence for systems above 1000 V, which it does
  not touch; the electro-technical exercises now name table A-III/6.
- `npm run test:parallel` starts the longest checks first, by the times of the last run.
- `docs/training-programmes.md` (generated), functional test I-05 (100 tests), `tools/training.mjs` in `npm test`, browser
  checks of the whole way from the group to the printed record.

Corrected, errors of releases 1.58 to 1.82 found by the complete test of this release:

- **LNG bunkering: a fire alarm stops the transfer.** The emergency shutdown on a fire signal, described since 1.61, never acted: it
  read a field that does not exist. Now it trips on a signal of the engine room zones or of the detection panel, and
  cannot be reset while the fire alarm stands.
- **Crankshaft deflections taken in dry dock** are computed with the hull on the blocks and marked "in dock" in the record;
  the ship had been taken as afloat.
- **Fans of cargo tank 2P on the page *Enclosed spaces*:** accepted without any effect while the tank was open to the inert gas
  main. They are refused now, with the reason, and are the same fans as on the page of the cargo tanks; the readings at the
  three levels are the same on both pages.
- **Marine growth protection:** the manual current can be turned down to zero.
- **Initial conditions:** without the records of their own start-up (passages of the barred speed range, burner events, wash
  water records, dated later than the clock of the condition); the closed spaces with the oxygen that the exercises describe
  (18.5 % in the ballast tank, fresh air in the others) instead of 8 to 14 %.
- `tools/paths.mjs` looks up every state field that a model or a page reads as well, also through a short name; `tools/ics.mjs`
  finds records dated after the clock. The checks of the provision plant and of the battery wait for the alarm and for the
  carbon monoxide limit of the repair permit.

## 1.84.0 – 2026-12-31

Funnel smoke, the camera monitors, audible signals and spoken messages.

- **Funnel smoke** (`js/models/plume.js`). How dark each of the six uptakes is, from its smoke number, the
  temperature of the gas and the width of the outlet; the white plume of condensed water, attached behind the
  scrubber, detached or absent behind a dry uptake; the plume's rise and drift; the flakes blown out of the
  economiser. Readings every 15 seconds to the nearest 5 %, taken where no condensed water is present, and a
  rule of the 20 % kind with its minutes under way, at berth, at startup and before making fast. The instructor
  chooses waters with or without the rule and the wind.
- **Camera monitors** (`js/models/cctv.js`, `js/ui/raster.js`, `js/ui/scenes.js`). Nine cameras; the pictures are
  computed in the browser from the state of the simulation by a small renderer of the program's own, without any
  graphics library: moving machinery, lamps, flames, smoke, water, daylight, the horizon of a rolling ship. An
  alarm puts the camera of its space on the large screen. This is the item "CCTV view of engine room and funnel"
  that the standard asks of class A only: provided in addition, as computed pictures.
- **Audible signals** (`js/ui/signals.js`). One horn sounded for everything. Now eight signals after the IMO Code on
  Alerts and Indicators, 2009: general alarm (seven short blasts and a long one), fire bell, siren of the
  extinguishing gas, water mist released, dead man alarm, engineers' call, machinery horn, telegraph bell until the
  order is answered. The most urgent is the loudest; lights under the top bar name what is sounding.
- **Spoken messages** (`js/ui/voice.js`). With the new button in the top bar a station speaks the orders of the bridge
  and the messages of other persons, symbols and units as words, each speaker with a pitch of their own. Only voices
  installed on the computer are used; no text is sent to a server. Off until switched on.
- **Circuit breakers** are heard when they close or open, as part of the machinery sound.
- The labels on the instructor's page stay with their buttons when the line wraps; on the page of the fire detection
  system the lamps no longer cover the numbers of the detectors.
- New pages *Camera monitors* and *Funnel smoke* (107 pages); 5 alarms (682); 4 malfunctions (692): opacity meter
  fouled, network switch, one camera, a lens with oil mist; 4 jobs (609).
- Exercise 96 *Black smoke from the funnel in waters with a 20 % rule* (60 min); guided procedure *Reading the
  funnel* (78); check-list 104.
- **Alarm scan in turns.** The alarm system evaluated all its points in every step of 0.05 s. Now only those that act on
  the engine and those without a delay are; delayed points and motor trips are scanned four times a second, slow
  quantities once a second. Delays count the same time as before. Compared with the old scan over a minute for each
  of the 692 malfunctions: the same 622 alarms, none more than a quarter of a second apart (one fell on the end of the
  minute), the plant equal to the last bit; and over ten minutes for 99 of them, 124 alarms, no difference.
- **LNG bunkering check-list.** The item "weather within the agreed limits" looked for a wind that no model
  supplied and was always fulfilled; it now reads the true wind.
- Functional test B-76 (99 tests). `tools/plume.mjs`, `tools/cctv.mjs` and `tools/signals.mjs` in `npm test`; end-to-end
  checks of both pages, of the signals and of the voice.

States saved by earlier releases get clean funnels and cameras in service. Sources and the simulator's own values:
`docs/reference-data.md`.

## 1.83.0 – 2026-12-31

Survey of the auxiliary boiler and its safety devices.

- **Boiler survey** (`js/models/boilersurvey.js`). The boiler emptied, opened, inspected on the fireside
  and waterside and gauged at eight points; the allowable pressure worked out again from the thinnest
  plate and the safety valves reset below it, or the plate built up. The hydrostatic test: the pressure
  is not prescribed but follows from the mass of water in the closed boiler, its density, the
  compressibility of water and shell and the air left under the vent – 0.7 litre raises it one bar, half a
  degree of warming does the same, and a boiler filled hot loses pressure as if it leaked. A weeping door
  joint or smoke tube is found in the examination, acceptance is refused before the holding time.
- **Safety valves.** Two spring-loaded valves with pop, full lift, reseating, easing gear, adjusting screw,
  gag and seal; set under steam one at a time with the other gagged; the accumulation of pressure for 15
  minutes with the stop valve shut and full firing. A wrong spring lets a valve pop and still fail the
  accumulation test.
- **Low-water cut-off, gauge glass, steam gauge.** The cut-off is proved by lowering the water with the
  burner on; a stuck switch leaves the burner firing until it is stopped by hand, and tubes left bare are
  damaged. The steam gauge is compared with the test gauge.
- New page *Boiler survey* with the calendar of 46 CFR table 61.05-10, the plates, the pressure of the last
  half hour and the record (105 pages); 7 alarms (677); 6 malfunctions (688); 11 jobs.
- **Repairs that were missing.** Twelve malfunctions of the ship's own equipment had no repair: the reverse
  power relay of DG2 and the overcurrent relay of DG3, the DG2 stator, the circuits LP3 and LP4, the SCR
  catalyst, the inert gas oxygen analyser, the ODME power supply, the jammed watertight door, the portable
  fan, the gland of a cargo pump, the bilge keels (in dry dock). 605 jobs now remove 640 of the 688
  malfunctions; the others are fires, circuits to isolate and conditions from outside.
- **Wash water needed.** The wash-water page of the exhaust gas cleaning names the flow the pH limit asks for
  at the present load, and what to do when less is running.
- Exercises 94 *Boiler survey in the dock* (170 min) and 95 *Boiler safety devices with the surveyor*
  (150 min); two guided procedures, the hydrostatic test and the setting of the safety valves (77);
  check-list 103.
- Functional test B-75 (98 tests). `tools/boilersurvey.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the model with the boiler closed, the valves sealed and the calendar of
a ship between two surveys. The regulations are paraphrased and cited in `docs/reference-data.md`; the
boiler's dimensions, the flows and the times are the simulator's own.

## 1.82.0 – 2026-12-31

High-voltage shore connection: the cable and its loop, the energising, the synchronised transfer, the
capacity and the loss of the supply.

- **High-voltage shore connection** (`js/models/hvsc.js`). The berth's 6.6 kV supply and the ship's
  cable: plugged in with the earthing switch closed, the equipotential bond, the earthing switch
  opened, the pilot loop proven – the shore energises 20 s after the request and drops the supply
  whenever the loop opens; the HV breaker and the transformer making 440 V available at the main
  switchboard; the transfer to the shore with the board synchronised, the shore breaker closed in a
  short parallel running, the load passed over at 60 kW/s and the generators opened – refused when
  the ship's load exceeds 90 % of the capacity; the transfer back with a generator synchronised in the
  window and the shore unloaded; the shore protection tripping on an overload and the blackout it
  leaves, the standby generator restoring the board; the emergency stop; the cable's insulation and
  its earth fault; the shore frequency; the kWh taken and the log. The electrical model holds the
  board stiff in the parallel window and takes the shore capacity for its overload trip; a state or
  procedure that closed the plain shore breaker is adopted as a live connection.
- New page *High-voltage shore connection: cable, loop, transfer* (104 pages); 6 alarms (670);
  4 malfunctions (682); 2 jobs (582).
- Exercise 93 *Shore power at the berth* (100 min); guided procedure *Connecting to shore power* (75);
  check-list 102.
- Functional test B-74 (97 tests). `tools/hvsc.mjs` in `npm test`; an end-to-end check of the page.

- **Corrected.** The automatic synchroniser followed the board down when an overload pulled its
  frequency low, and left the waiting generator turning just under the 95 % speed at which it is ready:
  that set could then never be closed again. The trimming now stops at 57.6 Hz and a set found lower is
  brought back (regression check in `tools/hvsc.mjs`). Exercise 84 asked for the service tank to clear
  within the hour, which the consumption does not allow; it now asks for the settling tank.
- **Pages.** Long subtitles run over two lines instead of leaving the page; a line too long for its box
  is wrapped, narrowed a little, or cut and shown whole when pointed at; a box title moves up where the
  first row needs the room. The browser checks now fail on any text that runs out of its box.
- **Speed.** One second of plant costs about 40 % less computing at sea (120 instead of 74 times real
  time on the development machine). Look-ups by name, the alarm records and the valve table were made
  cheaper with results equal to the last bit; the processes that take minutes or hours – vibration
  survey, loading computer, tank atmosphere, fire detection, cylinder wear – are now worked out every
  fifth step (0.25 s), each in its own turn, and their slow alarms once a second.
- **Corrected.** The repair of a broken detection loop was reported done and left the wire broken: an older
  job with the same identifier had taken its place. In the heavy weather exercise the objective "no
  slow-down or shut-down from the LO pressure" read a field that does not exist and could not be failed.
  Thirteen exercises carried a competence number outside the class C and D table and were missing from the
  cross-reference. The figures for jobs (582) and for malfunctions removed by a job (622 of 682) had
  drifted from the program. Two new checks find such errors: `tools/paths.mjs` looks up every state field
  that the exercises, guided procedures and alarms read; `tools/counts.mjs` compares every figure quoted in
  the documents with the program and refuses an identifier used twice.
- **Guided procedures.** `tools/guideplays.mjs` carries out the 33 procedures that no check had carried out
  so far, from the first step to the last with the commands of the pages; between it and `tools/guided.mjs`
  none of the 75 is left out. It found one step that could not be met in the first second of a session (the
  bump test of the gas meters); corrected.
- **Corrected.** The loading computer of a saved condition waited for the time at which it had last run
  before the clock was set back to zero, in the sea condition three and a half hours: until then it
  showed the old loading. The new `tools/ics.mjs` checks every initial condition for finite numbers and
  for time stamps left behind.
- **Corrected: the fire control station.** Since 1.79 the addressable panel wrote over the station's switches:
  ISOLATE and RESET on the page *Engine room fire* did nothing. They now disconnect and reset the detectors of
  their zone in the panel (the end-to-end check looks at the panel behind the button). The detector beside a
  fire answers within 20 s even when the smoke has not yet filled the space. The dirty detector in the
  workshop comes back after every reset until it is cleaned.
- **Corrected: the general alarm.** The two minutes run from the first fire signal that nobody has acknowledged.
  Every further detector of a growing fire had started them again, so the general alarm came late, the later the
  faster the fire grew.
- **Panel dimmer.** It goes down to 20 %, as the compliance matrix says; it had stopped at 35 %. The description
  of the interface no longer lists a telegraph bell and breaker sounds that this release does not have.
- **Corrected: expectations left behind.** Since 1.80 the iron in the drain oil and the wear rate of the units
  are watched, so cold corrosion and worn lubricators no longer pass without an alarm: functional test B-09,
  the cylinder oil check, a check-list and the text of a malfunction said otherwise. The check that no job
  gets a permit at sea speed now names the jobs that are rightly done under way. The first step of the guided
  procedure *Steam on deck* was shown as lost as soon as the steam valve was cracked open.
- `npm run test:parallel` (`tools/test-all.mjs`) runs the checks of `npm test` spread over the processor
  cores, the four longest in parts (`SHARD=i/n`), and writes the class test programme and the test report
  from the results of that same run (`tools/dnv.mjs --part`, `--merge`).

States saved by earlier releases get the model with the cable off; the dry-dock state on its shore
breaker is adopted as a live connection. The US EPA assessment is paraphrased and cited in
`docs/reference-data.md`; the IEC/ISO/IEEE 80005-1 practice is modelled with the simulator's own
figures.

## 1.81.0 – 2026-12-28

Engine power limitation for the EEXI: the limit, the power reserve, the override, the record.

- **Engine power limitation** (`js/models/epl.js`). The overridable limit on the main engine's power
  (70 % of MCR, the simulator's own) held by a fuel index limiter in the engine control system; the
  shaft power and torque from the torque meter beside the engine's own power; the load diagram with
  MCR, the limited power, the propeller curve and the reserve; the release only by the master or the
  officer of the watch with the PIN and one of the reasons for the safety of the ship, freed in 15 s;
  the recorder of the unlimited running every minute; the reserve used; the record page with position,
  time, reason, Beaufort number and wave height, the limited and the maximum power, signed; the reset
  as soon as the risk is past, the notification of the Administration/RO and the port without delay
  (alarmed after an hour), the RO's confirmation; an override without use of the reserve to the
  logbooks; the indication and alarm when the power exceeds the limit with the limit in force (a
  limiter malfunction) and the defect report; the torque meter's error.
- New page *Engine power limitation (EEXI): limit, override, record* (103 pages); 5 alarms (664);
  2 malfunctions (678); 2 jobs (582).
- Exercise 92 *The power reserve in a gale* (100 min); guided procedure *Releasing the engine power
  limit for the safety of the ship and reinstating it* (74); check-list 101.
- Functional test B-73 (96 tests). `tools/epl.mjs` in `npm test`; an end-to-end check of the page.

The ship is delivered without the limit: the instructor fits it on the page, and exercise 92 and the guided
procedure fit it themselves, so that every other exercise keeps its service power. MEPC.335(76) is paraphrased and cited in
`docs/reference-data.md`; the limit, the limiter's dynamics and the PIN are the simulator's own.

## 1.80.0 – 2026-12-28

Cylinder condition: liner wear and its rate, the rings, the inspection, the overhaul and the running-in.

- **Cylinder condition** (`js/models/cylcond.js`). The liner wear of each unit at the top ring's turning
  point and its rate from the cylinder lubrication model (residual base number, oil film, cat fines,
  water) and the rings' condition, the hours to the wear limit, the rings losing their condition with
  the hours until one breaks into blow-by, the deposits; the scavenge port inspection with the engine
  stopped on the turning gear – the calliper's zero checked on the setting ring (a zero error reads
  every unit 0.3 mm low), the grades of rings, liner surface and deposits; the drain oil's iron and
  base number per unit; the piston overhaul (new rings, liner calibrated) and the liner renewal as
  maintenance jobs, each followed by the running-in programme over a day from a quarter load to full
  with the feed raised – a unit loaded above it wears three times faster and scuffs after two hours;
  the wear trend against the hours at a training scale.
- New page *Cylinder condition: liner wear, rings, inspection, running-in* (102 pages); 5 alarms
  (659); 2 malfunctions (676) – the calliper's zero error, a blocked cylinder oil quill; 8 jobs (580) –
  six liner renewals, the quill, the calliper.
- Exercise 91 *Cylinder condition at the port call* (120 min); guided procedure *Running in a cylinder
  unit after the piston overhaul* (73); check-list 100.
- Functional test B-72 (95 tests). `tools/cylcond.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the units with their wear. The makers' service guidance is not
reproduced; the figures are typical or the simulator's own, as `docs/reference-data.md` says.

## 1.79.0 – 2026-12-28

Fire detection and fire alarm system: the addressable panel, the signals, the faults, the tests, the
disconnections.

- **Fire detection and fire alarm system** (`js/models/firedet.js`). Thirty-six smoke, heat and flame
  detectors and manual call points in six sections; the control panel with its fire and fault signals,
  acknowledge, silence and reset (refused while a detector still sees smoke), the general alarm two
  minutes after an unacknowledged fire signal or raised by hand; the section faults a loop survives
  (an open circuit fed from both ends, an earth fault) and the wire-to-wire fault that cuts detectors
  out; the panel fed from the main or emergency switchboard with its battery, the change-over, the
  battery low and the dead panel; the disconnection of detectors for hot work for 1, 2 or 4 hours
  restored by the timer, with the fire patrol; the test of a detector in TEST mode and the register of
  overdue tests; the nuisance sources – cooking smoke at the galley lobby, welding in the workshop, a
  jammed dryer, a pump room mist – and the dirty detector that grows over-sensitive; the event log.
  The engine room fire model takes its detection zones from the panel.
- New page *Fire detection and alarm system: panel, sections, tests* (101 pages); 7 alarms (654);
  11 malfunctions (674); 5 jobs (572).
- Exercise 90 *The fire detection system on a night at sea* (90 min); guided procedure *Disconnecting
  the workshop detectors for hot work and testing a detector* (72); check-list 99.
- Functional test B-71 (94 tests). `tools/firedet.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the panel in normal surveillance. FSS Code chapter 9 (MSC.311(88))
is paraphrased and cited in `docs/reference-data.md`; the thresholds, the sources, the battery and the
timer are the simulator's own.

## 1.78.0 – 2026-12-28

Cargo tank atmosphere: inerting, purging and gas-freeing, the flammability diagram, the instruments.

- **Cargo tank atmosphere** (`js/models/tankatm.js`). Each cargo tank's ullage space as two zones – the
  gas entering at the top and the atmosphere it pushes down – with the inert gas from the main through
  the tank's valve and the outlet by the purge pipe (displacement) or the riser (dilution), the purge
  flow driven by the main's pressure and taken from its balance, the portable fans with air, the vapour
  the cargo or the residue's light ends give off (a washed and rinsed tank can be gas-freed, an unwashed
  one not), the flammable envelope on the oxygen–hydrocarbon diagram with the dilution line from the
  bottom reading to air, the oxygen meter, the tankscope and the explosimeter read at three levels
  (the explosimeter reading low without oxygen or in an over-rich atmosphere), the fans refused on a
  tank still open to the main, the ullage ports and the transfer, the recorder of the main's oxygen and
  pressure, the plant space's oxygen sensors. The enclosed space entry model's cargo tank is COT 2P
  with this atmosphere and its fan.
- New page *Cargo tank atmosphere: purging, gas-freeing, flammability* (100 pages) with the diagram;
  6 alarms (647); 6 malfunctions (663) – a fan failed, the tankscope reading low, the oxygen meter
  reading high, the purge pipe blocked, the recorder failed, inert gas leaking into the plant space;
  6 jobs (567).
- Exercise 89 *Gas-freeing COT 2P for a survey after the purge* (300 min, with the time acceleration);
  guided procedure *Purging a washed tank with inert gas and gas-freeing it* (71); check-list 98.
- Functional test B-70 (93 tests). `tools/tankatm.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the model with the tanks inerted. FSS Code chapter 15
(MSC.367(93)) and MSC/Circ.387 are paraphrased and cited in `docs/reference-data.md`; the 2 % purge
criterion and the instruments' behaviour are industry practice from memory; the two-zone model, the
envelope's shape and the vapour source are the simulator's own.

## 1.77.0 – 2026-12-28

Crude oil washing: the machines and the programme, the stripping and the pool, the inert gas
condition and its interlock, the checks, the dips and the record.

- **Crude oil washing** (`js/models/cow.js`). Two machines per cargo tank fed by a cargo pump on
  washing duty from a source tank lowered a metre or from the slop tank holding only crude; the
  throughput at the supply pressure, the top and bottom programmes with their cycles, the residue
  after discharge coming off to the floor the shadow areas leave; the crude landing on the bottom
  and stripped to the slop tank at up to 1.25 times the bottom machines' rate, the pool that grows
  without stripping and spoils the bottom wash; the checks the start depends on – the tank
  discharged, the pump running, the steam heater isolated, the machines' rotation verified, the
  hydrant blanks fitted, the oxygen 8 % or less at a metre below deck and at the centre with a
  positive pressure – and the interlock that stops the machines a minute after the analyser loses
  the condition (the generator trip, the deck delivery); the portable instrument against the
  analyser; the hand dips forward, centre and aft; the operations manual record; the water rinse.
  The cargo discharge now takes the tanks selected, so an emptied tank can be washed while the
  others supply the crude.
- New page *Crude oil washing: machines, stripping, inert gas condition* (99 pages); 6 alarms (641);
  4 malfunctions (657) – a machine not rotating, the stripping worn, the washing pump worn, the tank
  analyser reading low; 4 jobs (561).
- Exercise 88 *Crude oil washing of COT 2P during the discharge* (90 min); guided procedure *The
  checks before crude oil washing a tank* (70); check-list 97.
- Functional test B-69 (92 tests). `tools/cow.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the residue in every tank and every tank on the discharge. The
rules are paraphrased and cited in `docs/reference-data.md`; the machines, the residue, the pool and
the stratification are the simulator's own.

## 1.76.0 – 2026-12-28

The loading computer and the ballast water exchange: the still-water curves, the free surface, the
draughts, the what-if of each step, the three methods to the D-1 standard, the conditions and the
record.

- **Loading computer and ballast water exchange** (`js/models/strength.js`). The still-water shear
  force and bending moment along the hull from the lightship, cargo, ballast and bunkers against a
  buoyancy distribution balanced in weight and moment; the permissible values of the loading manual
  (the simulator's own) and the share used; GM with the free-surface correction of slack tanks (it
  feeds the hull's heel); the draughts against the minimum forward draught and the propeller
  immersion; the what-if of a step (tanks and level) before the valves move; the exchange's
  accounting – the share of new water from the ballast model, the volumes pumped through a full
  tank into the overflow – and the D-1 status (95 %, or three volumes); the conditions (200 miles,
  200 m, the weather, sloshing in slack tanks, the echo sounder); the method and the record.
- New page *Loading computer & ballast water exchange* (98 pages); 6 alarms (635); 1 malfunction
  (653) – the echo sounder; 1 job (557).
- Exercise 87 *Ballast water exchange at sea by the sequential method* (240 min); guided procedure
  *Planning a ballast exchange on the loading computer* (69); check-list 96.
- Functional test B-68 (91 tests). `tools/strength.mjs` in `npm test`; an end-to-end check of the page.
  The hull's GM now carries the free surface of slack tanks.

States saved by earlier releases get the computer with its curves. The guidelines are paraphrased
and cited in `docs/reference-data.md`; the distributions, the permissible values, the free surface
and the limits are the simulator's own.

## 1.75.0 – 2026-12-28

Slop tank decanting through the oil discharge monitoring and control system: the interface, the rate
and the total, the interlock and the automatic stop, the recorder and the Oil Record Book.

- **Slop tank decanting and the ODME** (`js/models/odme.js`). The slop tank after crude oil washing
  with its settled water and oil layer, decanted from the bottom at 100, 200 or 300 m³/h while the
  interface comes down; the oil content of the effluent (the dispersed oil settling out over hours,
  the oil layer entrained near the suction); the monitor: the start sequence (flushing, zero check),
  the starting interlock on the overboard valve, the rate in litres per nautical mile from oil
  content, flow and speed and the total against 1/30 000 of the previous cargo, the automatic stop at
  30 l/nm, on the total and on a failure (sample, flow, speed, power – fail-safe, the total retained),
  the manual override, the recorder at start, stop, ten minutes, alarms and every 10 l/nm; the
  conditions of regulation 34 (50 miles, en route, special areas) with the unlawful discharge counted;
  the Oil Record Book entry.
- New page *Slop tank decanting & the oil discharge monitor* (97 pages); 6 alarms (629); 5
  malfunctions (652) – loss of sample, the meter reading low, the speed input, the flow meter, the
  power; 4 jobs (556).
- Exercise 86 *Decanting the slop tank after crude oil washing* (60 min); guided procedure *Starting
  the oil discharge monitor* (68); check-list 95.
- Functional test B-67 (90 tests). `tools/odme.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the slop tank settled and the monitor off. The regulation is
paraphrased and the resolution cited in `docs/reference-data.md`; the tank, its settling, the
entrainment, the pump and the distances are the simulator's own.

## 1.74.0 – 2026-12-28

Scrubber wash water against the IMO 2015 guidelines: the criteria as the plant's own readings, the
allowances, the recorder, the closed loop's bleed-off and the residue.

- **Scrubber wash water** (`js/models/egcwash.js`). The discharge pH from the acid load on the sea
  water's alkalinity and the overboard limit the plume criterion gives the technical manual; the PAH
  limit normalised by the wash water per MWh (the flow table); the turbidity as a 15-minute rolling
  difference over the inlet; the 15-minutes-in-12-hours allowances and the exceedance alarms; the
  nitrate normalised to 45 t/MWh and the sample for the survey; the recorder every five minutes
  (UTC, mode, ratio, pH, PAH, turbidity, flow, distance) with its data gap; the closed loop's
  bleed-off (now about 1.5 m³/h at full load) through the treatment unit – the effluent monitored,
  the residue to its tank, zero discharge retaining it – and the residue landed ashore in port into
  the EGC log; the port that prohibits open-loop discharge.
- New page *Scrubber wash water: criteria, recorder, residue* (96 pages); 8 alarms (623); 5
  malfunctions (647) – the estuary, the pH electrode, the PAH monitor, the recorder, the treatment
  filter; 4 jobs (552).
- Exercise 85 *Approaching a port that prohibits open-loop discharge* (60 min); guided procedure *In
  port after a closed-loop passage* (67); check-list 94.
- Functional test B-66 (89 tests). `tools/egcwash.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the model with no records. The resolution is paraphrased and
cited in `docs/reference-data.md`; the acid load, the titration curve, the plume ratio, the unit and
the port's rule are the simulator's own.

## 1.73.0 – 2026-12-28

Fuel quality: the stems in the tanks, their compatibility, the spot test, the sludge, the cold flow
properties and the change-over at 2 °C/min.

- **Fuel quality** (`js/models/fuelq.js`). Every heavy-fuel tank carries the share of the delivered
  stem, its sediment and its wax; the blend's aged-sediment potential and the spot rating (1 to 5);
  the ASTM D4740 spot test on board between any two samples at 90:10, 50:50 or 10:90 with its hour
  and its record; the delivery into a bunker tank at its own temperature and cat fines; the sludge
  forming over hours wherever the blend is, half taken by the purifier into its sludge space, the
  rest clogging the auto filter and sticking the fuel pumps; wax within 10 °C of the pour point (the
  transfer pump starves, the coils foul, heating clears it); the distillate below its CFPP; the
  change-over: the excess over 2 °C/min at the engine integrates to a shock index and fuel pumps
  stick; in steps at half power nothing does.
- New page *Fuel quality: compatibility, spot test, cold flow, change-over* (95 pages); 8 alarms
  (615); 5 malfunctions (642) – the next delivery paraffinic, high pour point, cat fines, unstable,
  the distillate's CFPP; 2 jobs (548).
- Exercises 83 *A paraffinic delivery* (95 min, the spot test's hour inside it) and 84 *Sludge in the
  fuel system at sea* (60 min);
  guided procedure *The change-over HFO to MDO before the emission control area* (66); check-list 93.
- Functional test B-65 (88 tests). `tools/fuelq.mjs` in `npm test`; an end-to-end check of the page.
  The fuel system's transfer, overflow and separator carry the stem and its sediment.

States saved by earlier releases get clean tanks of the fuel on board. The Joint Industry Guidance
is paraphrased and cited in `docs/reference-data.md`; the stems, the blend's potential, the rates and
the shock index are the simulator's own.

## 1.72.0 – 2026-12-28

Condition monitoring by vibration: the round with the handheld meter, the zones, the spectrum that
names the defect, the trend, and the bearing that fails when nothing is done.

- **Condition monitoring by vibration** (`js/models/vibration.js`). Twelve pumps, fans and motors with
  a baseline each; the overall velocity on the bearing housings against the evaluation zones A to D of
  ISO 20816-3 (paraphrased; the commonly quoted boundaries 1.4 / 2.8 / 4.5 mm/s); the spectrum at the
  orders – unbalance at 1x, misalignment at 2x, looseness in the harmonics, a rolling bearing at its
  own frequency with its harmonic and the high-frequency floor – with the diagnosis line; the trend of
  the last twelve readings; defects (instructor) that grow with the running hours at the instructor's
  rate – the bearing's twice as fast past the half – until the bearing fails and trips the motor and the
  stand-by takes over; the bearing hours against a life of the machine's own; the overhaul restarts
  them; the alignment, the balancing, the bolts; the round every 720 running hours and its record.
- New page *Condition monitoring: vibration round, spectrum* (94 pages); 4 alarms (607) – zone C,
  zone D, a bearing failure, the round overdue; 4 malfunctions (637); 4 jobs (546).
- Exercise 82 *The vibration round finds a bearing* (60 min); guided procedure *The vibration round*
  (65); check-list 92.
- Functional test B-64 (87 tests). `tools/vibration.mjs` in `npm test`; an end-to-end check of the page.
  The overhaul job of No.1 SW pump also rectifies its bearing defect.

States saved by earlier releases get the twelve machines with no reading and the round due in a
few hundred hours. The standard is paraphrased and cited in `docs/reference-data.md`; the machines,
baselines, signatures, growth rates, the bearing's life and the round are the simulator's own.

## 1.71.0 – 2026-12-28

A battery energy storage system on the main switchboard: what the power management does with it, the
cells' heat, and a thermal runaway in the battery space.

- **Battery energy storage** (`js/models/bess.js`). A 1 MWh pack through its converter: the voltage,
  current, joule heat and state of charge inside its window; the modes – peak shaving (the sets held
  at their base, the peak from the pack, charged back in the quiet), spinning reserve (the sets may run
  to 95 % before the next start, a heavy consumer counts it) and the blackout ride-through (the
  converter forms the grid and carries the board for a quarter of an hour while the power management
  starts a set – no blackout). The six modules' temperatures with the cooling unit and the rack, the
  management's alarm at 45 °C and disconnection at 55 °C, the ESD; a faulty cell (instructor) heating
  itself – held by the cooling, running away at 150 °C when it is lost – the off-gas's hydrogen and
  carbon monoxide against the space's ventilation, the water mist that keeps the neighbours from
  following, the explosion when the fan stops during a runaway.
- New page *Battery energy storage: peak shaving, reserve, runaway* (93 pages); 9 alarms (603); 4
  malfunctions (633) – the cell fault, the cooling unit, the fan, the management; 5 jobs (542).
- Exercise 81 *A battery module warming up at manoeuvring* (60 min); guided procedure *The battery into
  peak-shaving service* (64); check-list 91.
- Functional test B-63 (86 tests). `tools/bess.mjs` in `npm test`; an end-to-end check of the page.
  The electrical model's load split, bus capacity, heavy-consumer release and blackout start take the
  battery into account.

States saved by earlier releases get the battery charged and on stand-by, off the board. The EMSA
guidance is paraphrased and cited in `docs/reference-data.md`; the pack, the converter, the cooling,
the cell fault, the runaway, the space and the limits are the simulator's own.

## 1.70.0 – 2026-12-28

Heavy weather: the ship's motions, the dangerous conditions of the IMO guidance, propeller racing,
and what the motions do in the engine room.

- **Heavy weather** (`js/models/seakeeping.js`). The sea from the weather setting or set by the
  instructor (height, period, direction); the angle and period of encounter from the speed and the
  heading, the natural roll period from the beam and GM; the four dangerous conditions of IMO
  MSC.1/Circ.1228 computed from its formulas – synchronous and parametric rolling, surf-riding,
  successive high-wave attack; the roll as a damped oscillator forced by the wave slope, with the
  parametric amplitude in long seas on the bow or stern; pitch and heave, the stern's motion against
  the propeller's immersion and the racing it causes, eased by speed in a head sea; below, the oil
  moving away from the main engine and generator sump suctions with the roll (a full sump rides a
  30° roll, a low one loses its pressure at 20°), the swing of the boiler's level reading, the sea
  chests; the engineer's advice to the bridge answered by the master's turn away from the sea.
- New page *Heavy weather: motions, racing, the engine room* (92 pages) with the periods, the
  condition lamps, the motions, the sumps and the boiler, the advice button, the instructor's sea and
  the encounter-period diagram; 6 alarms (594); 1 malfunction (629) – the bilge keels lost.
- Exercise 80 *Heavy weather on the beam* (75 min); guided procedure *Heavy weather coming* (63);
  check-list 90.
- Functional test B-62 (85 tests). `tools/seakeeping.mjs` in `npm test`; an end-to-end check of
  the page. The propeller in waves (`ship.js`) now takes its motions from the model.
- The saved conditions at sea, in port and at stand-by now have the deck steam line open and warmed
  through, as it stands with the cargo heating in use (the heating exercises depend on it).
- Corrections: the torsional-vibration play reduces speed below the barred range before cutting the
  unit out; the deflection gauge calibration is listed among the jobs that need no engine stop.

States saved by earlier releases get the model with a calm sea. The circular is paraphrased and
cited in `docs/reference-data.md`; the responses, the damping, the sump and level couplings and the
bridge's answer are the simulator's own.

## 1.69.0 – 2026-12-28

The boiler's burner management in detail, and what unburnt fuel does in the furnace.

- **Burner management** (`js/models/burner.js`), replacing the simple sequence: the interlocks; a
  pre-purge of five air changes and at least 15 s counted only while the airflow is proven; the
  igniter energised and proven before any fuel; a trial for ignition of ten seconds at low fire;
  the flame lost, the trial failed, low-low water, the fan or the fuel tripping the valves at once
  and locking out with the reason; the post-purge equal to the pre-purge after a normal stop, and
  after a safety trip no automatic airflow – a purge by hand before the reset (46 CFR 62.35-20).
- **The furnace**: the oil left by a failed trial, a passing fuel valve or a bypassed scanner, its
  evaporation on the refractory, the vapour against the airflow and the explosive limit; ignition by
  the spark, the flame or a hot wall; a vented deflagration through the uptake – a puff with the
  peep-holes blown, or the casing and burner front gone and the boiler out of service for two days,
  burning oil at the front for the fire model.
- New page *Burner management: purge, ignition, the furnace* (91 pages) with the sequence, the
  interlocks, RESET and PURGE BY HAND, the furnace and its record; 6 alarms (588); 4 malfunctions
  (628) – the igniter, the scanner bypass, the passing valve, the tampered purge timer; 7 jobs (537).
- Exercise 79 *Unburnt fuel in a standing boiler furnace* (60 min); guided procedure *Unburnt fuel
  in the boiler furnace* (62); check-list 89.
- Functional test B-61 (84 tests). `tools/burner.mjs` in `npm test`; an end-to-end check of the
  page. The deflagration of `crankcase.js` takes the furnace's volume as an option.

States saved by earlier releases get the model with a clean furnace; the boiler goes on firing. The
regulation is paraphrased and cited in `docs/reference-data.md`; the furnace, the refractory, the
evaporation, the limits and the damage are the simulator's own.

## 1.68.0 – 2026-12-28

A short circuit on the 440 V system: the fault currents, the breakers and their selectivity, the
arc, the damage, the repairs.

- **Short circuit** (`js/models/shortcircuit.js`). The fault current from every source – each
  generator's sub-transient, transient and sustained current with its time constants and the
  decaying asymmetry, the running motors, the shore transformer; the fault through a consumer's
  cable, at the load terminals of its breaker, on the busbars or in a generator's own terminals; the
  bus voltage during it. The breakers integrated in millisecond sub-steps: the motor breakers'
  instantaneous, the generator breakers' long-time, short-time and instantaneous elements with
  latched trip decisions and opening times, a welded breaker backed up by the short-time elements.
  The selectivity verdict for the cases of 46 CFR 111.51 (the fault at the load terminals of the
  device, cleared by the nearest device alone) and 111.12-11 (the instantaneous element above the
  most any one paralleled set can give, about ten times rated): set right, a starter fault is a
  flicker and a generator fault is cleared by that set's own breaker in 40 ms; set at four times
  rated, or off, the same faults black the ship out. The arc energy and the damage – terminal box,
  starter cubicle, switchboard; the generators' two-second withstand; the contactors dropping out;
  the faulted circuit dead to earth on the megger until its repair.
- New page *Short circuit: fault currents, selectivity* (90 pages) with the prospective currents,
  the settings and the verdicts, the time-current curves and the fault record; 6 alarms (582); 10
  malfunctions (624) – the flashovers at terminal boxes, at breaker terminals, on the busbars and in
  a generator, the welded breaker; 6 jobs (530).
- Exercise 78 *Short circuit in a starter at manoeuvring* (60 min); guided procedure *After a short
  circuit* (61); check-list 88.
- Functional test B-60 (83 tests). `tools/shortcircuit.mjs` in `npm test`; an end-to-end check of
  the page.

States saved by earlier releases get the model with the instantaneous elements set right and no
fault. The regulation is paraphrased and cited in `docs/reference-data.md`; the reactances, time
constants, cables, opening times, arc voltage and damage classes are the simulator's own.

## 1.67.0 – 2026-12-28

The deck steam line: warming a cold line through, the condensate, the drains and the trap, water
hammer.

- **Deck steam line** (`js/models/steamline.js`). The steam admitted through the valve at its
  opening; the line's steam at its saturation temperature, condensing on the cold wall and in the
  cargo heating coils; the wall of eight tonnes warming by what condenses on it; the condensate
  through the manual drains and the drip leg trap, otherwise lying in the line; the steam velocity,
  the full-bore slug picked up and stopped at the first bend with the Joukowsky pressure ρ c v – the
  flange blown above its limit and a steam leak until the gasket is renewed. Cracked with the drains
  open, about half a kilogram a second condenses and the wall is warm in ten minutes; opened wide on
  a cold wall, six kilograms a second condense, a slug lies in seconds and the hammer is hundreds of
  bar. The blocked trap, the lost insulation and the sagging pocket; the coils fed at the saturation
  temperature of the line.
- New page *Deck steam line: warming through, water hammer* (89 pages); 4 alarms (576); 3
  malfunctions (614); 4 jobs (524) – the flange, the trap, the insulation, the supports.
- Exercise 77 *Steam on deck for the cargo heating* (75 min); guided procedure *Steam on deck* (60);
  check-list 87.
- Functional test B-59 (82 tests). `tools/steamline.mjs` in `npm test`; an end-to-end check of the
  page.

States saved by earlier releases get the model with the line shut and cold. The engineering article
on water hammer is paraphrased and cited in `docs/reference-data.md`; the line, the valve, the
coefficients, the drains, the trap, the slug and the flange's limit are the simulator's own.

## 1.66.0 – 2026-12-28

Engine room flooding and damage control: the ingress, the pumps on the bilge, the equipment lost
under water, the stability, the isolation and the repairs.

- **Engine room flooding** (`js/models/flooding.js`). The ingress through a burst sea water line, a
  hull damage or a destroyed stern tube seal by the head of the sea above the opening or above the
  water inside; the level from the flood volume through the floor areas and permeabilities of the
  levels; the pumps on the bilge – the emergency bilge suction through a main sea water pump, the two
  ballast pumps with their bilge suction and overboard valve, the emergency fire pump outside the
  space – each only while its motor is dry: the motors go under 1.4 m above the floor plates, the
  main engine is shut down at its crankcase doors, the generators trip at their flat and the main bus
  dies; the flood mass sinks the ship and trims her by the stern, the free surface of the flooded
  level takes metacentric height away; the watertight door to the steering gear room passes water
  over its sill and the steering is lost. Damage control: the isolation of the burst line (two
  minutes, refused once the valves are under water), shoring and a collision mat on the hull damage,
  the emergency seal with the shaft stopped; the repairs under the permit once the space is dry.
- New page *Engine room flooding and damage control* (88 pages); 7 alarms (572); 4 malfunctions
  (611) – the burst line, the hull damage, the destroyed seal, the jammed door; 3 jobs (520).
- Exercise 76 *Engine room flooding at sea* (90 min); guided procedure *Engine room flooding* (59);
  check-list 86.
- Functional test B-58 (81 tests). `tools/flooding.mjs` in `npm test`; an end-to-end check of the
  page.

States saved by earlier releases get the model dry with the bilge valves shut. The flag
administration's instructions on bilge pumping are paraphrased and cited in `docs/reference-data.md`,
the convention's bilge main formula paraphrased; the engine room's geometry, the openings, the pump
capacities, the metacentric heights and the times are the simulator's own.

## 1.65.0 – 2026-12-28

Enclosed space entry: the atmosphere of the spaces, the gas meters and the bump test, the permit,
the attendant, the entry and the rescue.

- **Enclosed space entry** (`js/models/ese.js`). Seven spaces: two ballast tanks and the chain
  locker that use their oxygen up by rusting when closed – faster once the ventilation stops – the
  cargo pump room with a leaking gland and sour cargo (vapour and H₂S collecting at the bottom), a
  cargo tank gas-freed from inert gas, the main engine crankcase after an explosion and the engine
  room after a CO₂ release; ventilation by fan and hatch. Two portable gas meters with the bump test
  against a test gas; the test at top, middle and bottom against the recommendations' criteria,
  good for thirty minutes. The entry permit of the recommendations' appendix with its thirteen
  items (the plant verifies the ventilation, the segregation, the test, the attendant, the officer
  of the watch, the communication, the rescue gear and the lighting; the rest attested), signed for
  at most eight hours. The entry with a personal detector; the ventilation-lost and detector alarms;
  a person left in a bad atmosphere collapses, a rescuer without breathing apparatus collapses too,
  the rescue team with it brings them out; the two-monthly entry and rescue drill.
- New page *Enclosed space entry: meters, permit, rescue* (87 pages); 5 alarms (565); 6
  malfunctions (607) – a dead oxygen cell, a poisoned LEL sensor, the fan tripping, a pump room leak,
  sour cargo, a corroded tank; 2 jobs (517) – the meter calibration and the drill.
- Exercise 75 *Enclosed space entry: No.1 water ballast tank inspected after ten days closed*
  (120 min); guided procedure *Enclosed space entry* (58); check-list 85.
- Functional test B-57 (80 tests). `tools/ese.mjs` in `npm test`; an end-to-end check of the page.

States saved by earlier releases get the model with the rusting tank, no permit and the drill
overdue. The IMO revised recommendations are paraphrased and cited by paragraph in
`docs/reference-data.md`; the spaces, the fans, the rusting rate, the leaks, the limits used and the
times are the simulator's own.

## 1.64.0 – 2026-12-28

Crankcase explosion: the relief valves as a vented deflagration, the secondary explosion and the
drill.

- **Crankcase explosion** (`js/models/crankcase.js`). The oil mist of a hot bearing (losys.js) ignites
  at the hot spot when the detector is out of order or its slow-down ignored; the primary explosion is
  solved as a vented deflagration – the burning mist heats the crankcase gas, the twelve relief valves
  (free area at the rule of 115 cm² per m³) open and vent, choked above a pressure ratio of 1.89, the
  structure takes heat: a peak of a few tenths of a bar with the valves as fitted, several bar with
  their area blocked and the doors blown off, the unvented reference (γ−1)E/V, the under-pressure
  after it. The hot spot cools over the half hour; air comes back through the leaks, in minutes
  through a valve that failed to re-seat, in seconds through opened doors – air on the hot spot is the
  secondary explosion, with open doors its flame on the people. A fire at the valves or the doors is
  put out by the fire party, the water mist on the main engine section, or burns out.
- New page *Crankcase: oil mist, relief valves, explosion drill* (86 pages) with the mist per
  compartment, the valves against the rule, the pressure curve, the state after the explosion and the
  drill buttons; 4 alarms (560); 3 malfunctions (601) – a valve that does not re-seat, a damaged flame
  arrester, the blocked area; 2 jobs (515) – the inspection after an explosion and the relief valve
  overhaul; the crankcase jobs now need the crankcase cool after an explosion.
- Exercise 74 *Crankcase explosion at sea with the oil mist detector out of order* (90 min); guided
  procedure *Crankcase explosion: the shut-down, the half hour of waiting, the inspection* (57);
  check-list 84.
- Functional test B-56 (79 tests). `tools/crankcase.mjs` in `npm test` (the deflagration against the
  closed form); an end-to-end check of the page.

States saved by earlier releases get the model with no explosion. The class note on the type testing
of the valves is paraphrased and cited in `docs/reference-data.md`; the volume, the valves, the flame
speed, the energy, the cooling and the consequences are the simulator's own.

## 1.63.0 – 2026-12-28

Crankshaft alignment: the crank web deflections from the crankshaft as a beam on its bearings, the
main bearing clearances, the worn shell, and the records against the baseline.

- **Crankshaft alignment** (`js/models/crank.js`). The crankshaft as an Euler–Bernoulli beam on its
  seven main bearings and the thrust bearing, the throws softer than the journals, the weights of
  shaft, running gear and flywheel; the shells' heights from wear, the foundation, the hull's hog and
  sag and the thermal bow of the bedplate prescribe the beam, and a bearing whose reaction would pull
  the shaft down is released – the journal floats above its worn shell, the neighbours carry its
  load. The dial gauge between the webs at five crank positions in 1/100 mm: the vertical deflection
  (top minus the mean of the near-bottom readings) as a curve against the limits and the baseline
  from the works, the horizontal deflection; the top clearances; the records with the condition of
  engine and ship (warm or cold, loaded or ballast, afloat or in dock). A worn shell runs hotter at
  sea: the deviation of one bearing from the others. Faults: a shell wearing (seven), the holding-down
  bolts slack, the intermediate shaft bearing settled, a defective gauge.
- New page *Crankshaft alignment: deflections, main bearings* (85 pages); 4 alarms (556); 10
  malfunctions (598); 12 jobs (513) – deflections, clearances, the renewal of each bearing, the
  foundation, the shaft line, the gauge; the crankcase inspection records the clearances.
- Exercise 73 *Crankshaft deflections and main bearing clearances in port* (120 min); guided
  procedure *Crankshaft deflections* (56); check-list 83.
- Functional test B-55 (78 tests). `tools/crank.mjs` in `npm test` (the beam solver against closed
  forms); an end-to-end check of the page.

States saved by earlier releases get the model with new shells and no record. The class guidance
and the surveyors' article on the method are paraphrased and cited in `docs/reference-data.md`; the
beam, the weights, the limits, the clearances, the wear rates and the influences are the simulator's
own.

## 1.62.0 – 2026-12-28

Torsional vibrations of the shaft line: the barred speed range as physics, its passage, the damper
and the fatigue of the shaft.

- **Torsional vibrations** (`js/models/torsion.js`). The one-node system of engine and propeller at
  5.6 Hz: the 6th order resonates at 56 rpm, the plant's barred range 52–60; the vibratory torque
  from the excitation of the 6th and 3rd orders with the dynamic magnification and the damping of
  propeller and damper; the stress in the intermediate shaft against the continuous and transient
  limits of IACS UR M68 for this shaft – in the range between the two (passage only), at sea speed
  well within. Each passage is logged with its time; over 60 s is a slow passage with its alarm and
  the shaft's fatigue budget is used by Miner's rule. The viscous damper's condition and
  temperature: silicone oil degraded lifts the range above the transient limit and runs hot, a
  seized damper several times. A cylinder cut out raises the 3rd order to a second critical near
  112 rpm: the alarm to keep below 100 rpm. The axial damper and the torsiograph with their
  malfunctions.
- New page *Torsional vibrations: barred speed range, damper* (84 pages) with the stress curve, the
  limits and the live point; 8 alarms (552); 4 malfunctions (588); 4 jobs (501).
- Exercise 72 *Passing the barred speed range* (60 min); guided procedure *Passing the barred speed
  range: the quick passage down and up* (55); check-list 82.
- Functional test B-54 (77 tests). `tools/torsion.mjs` in `npm test`; an end-to-end check of the
  page.

States saved by earlier releases get the model with no passage logged. The engine maker's layout
facts, the unified requirement's limits and the class note on passing times are paraphrased and
cited in `docs/reference-data.md`; the inertias, damping, excitation and the shaft are the
simulator's own.

## 1.61.0 – 2026-12-28

LNG bunkering: a road tanker at the bunkering station in port, with the bunker safety checklist,
the Code's loading limit, the transfer and its shutdowns, and the delivery note.

- **LNG bunkering** (`js/models/lngbunker.js`). The checklist in four parts – before the
  operation, before the transfer, repeated during, after – with items the plant verifies (radio
  tested, safety zone, the agreement, the weather, the detector, shutdown and link tests, the hose
  inspected, the limit within the loading limit, the line purged and tested, the communication, the
  rate, the pressure, no gas) and items the persons in charge attest; part A signed before the
  hose, part B before the transfer. The agreement on rate, volume, filling limit and maximum
  pressure; the loading limit by density, about 90 % for liquid at −150 °C. The line purged with
  nitrogen and leak-tested (2 + 2 min), cooled down at the small rate (a quarter of an hour; liquid
  at the full rate into a warm line damages the hose), the transfer at the agreed rate with the
  tank liquid mixed with the colder liquid delivered and the vapour space compressed by the liquid
  entering unless the vapour return equalises the tank with the tanker. The stops and shutdowns:
  communication lost or the pressure above the agreed maximum stop the transfer; gas at the
  station above 40 % LEL, the tank at 98 %, the parted coupling, the tanker's signal over the
  ship-shore link or the emergency stop shut it down with the remote valve closing in its time
  (the Code's limit shown); a stuck remote valve leaves the manual valve. The drain and purge
  after, the hose off only gas-free, and the bunker delivery note with volume, mass and
  temperature signed by both.
- The tank's vapour-space pressure (`gasfuel.js`) is now a state of its own: it settles to the
  liquid's saturation pressure with a fast evaporation and a slow condensation, so loading colder
  liquid and the vapour return show as they do on board; the liquid density follows the
  temperature.
- New page *LNG bunkering: truck to ship* (83 pages); 12 alarms (544); 11 malfunctions (584);
  7 jobs (497).
- Exercise 71 *LNG bunkering by road tanker* (120 min); guided procedure *LNG bunkering by road
  tanker: from the checklist to the delivery note* (54); check-list 81.
- Functional test B-53 (76 tests). `tools/lngbunker.mjs` in `npm test`; an end-to-end check of the
  page.

States saved by earlier releases get the bunkering station idle with its checklist blank. IGF Code
clauses are paraphrased and cited by number in `docs/reference-data.md`; the tanker, the timing and
the checklist wording are the simulator's own.

## 1.60.0 – 2026-12-28

Gas-fuelled main engine: the main engine as a dual-fuel engine of the ME-GI type, with the LNG
tank, the fuel gas supply, the double-walled pipes and the gas safety system.

- **Gas fuel** (`js/models/gasfuel.js`). The LNG deck tank as a saturated liquid on the methane
  saturation curve – the insulation's heat warms it about 0.2 bar a day, a pressure build-up unit
  adds heat for the pump, the relief valve lifts at 7.5 bar; the high-pressure pump follows a
  load-dependent set point to 300 bar and the glycol-heated vaporiser delivers the gas at about
  45 °C; the fuel valve train with its leak test; the double-walled pipes with their extractor
  (30 air changes an hour), flow switch and hydrocarbon detection – alarm at 30 % LEL, gas
  shutdown at 60 %; the sealing oil above the gas pressure; the nitrogen purging before and after
  gas. The change-over as the published sequence from the operating panel – purge of air, leak
  test, pressure steps, sealing oil, standby, injection within 10–110 % load – with the speed
  unchanged: the gas takes the fuel energy and the oil falls back to the 5 % pilot. Every failure
  (ventilation, sealing oil, supply pressure, gas temperature, detector, control, the engine
  stopped, 110 % load, the tank empty, the emergency button) stops the gas at once and the engine
  continues on fuel oil; below 10 % load the engine changes over to fuel oil by itself and back.
  The cylinder safety unit cuts out a leaking gas valve (its exhaust temperature rising) or a
  misfiring cylinder, which run on oil. Specified dual fuel with a fixed gas share, gas cylinder
  cut-out by hand.
- The gas in the engine (`mainengine.js`: each cylinder's energy split into gas and pilot oil,
  methane 50,000 kJ/kg), in the emissions (`emission.js`: the CO2 a quarter lower, the SO2/CO2
  ratio with the oil share of the carbon – a pilot oil that is not compliant keeps the ratio above
  the limit of an emission control area) and in the voyage account (`voyage.js`: the LNG with the
  carbon factor 2.750); the log book reads the gas flow and share.
- New page *Gas fuel: LNG tank, fuel gas supply, dual fuel* (82 pages); 19 alarms (532);
  15 malfunctions (573); 15 jobs (490).
- Exercise 70 *Gas fuel at sea* (90 min); guided procedure *Changing the main engine over to gas*
  (53); check-list 80.
- Functional test B-52 (75 tests). `tools/gasfuel.mjs` in `npm test`; an end-to-end check of the
  page.

States saved by earlier releases get the gas plant gas-safe in fuel-oil mode with the tank 60 %
full. Published facts from the engine maker's ME-GI project guide are paraphrased and cited by
chapter in `docs/reference-data.md`; the supply system around the engine is the simulator's own.

## 1.59.0 – 2026-12-28

Dry-docking: the ship on the blocks as a sixth initial condition, the docking list under its
permits, the dock master's flooding and the undocking in its order.

- **The dock** (`js/models/dock.js`). The dock's water level sets what the sea chests can draw:
  nothing blanked, nothing above the water, the low chest the first under water as the dock
  fills; the dock's temporary cooling water (60 m³/h at 2 bar) carries the sea water main while
  the chests are dry; the hull protection has no electrolyte while the hull is dry; the main
  engine is blocked in the dock; shore power carries the board. The dock master floods or pumps
  in an hour and opens the gate when the water is level – and refuses to flood with the blanks
  on, a sea valve open or the valve overhaul open (the blanks stay on meanwhile). Leaving the
  dock needs the ship afloat with the gate open, shore power and the dock water off and the own
  sea water running; the ship is then in port.
- **The docking list.** Jobs under their permits with the dock dry (and the blanks on for the
  chests and valves): coating renewed (breakdown back to 2 %), propeller polished, sea chests and
  strainers cleaned, sea valves overhauled, and the anodes and reference electrodes of the hull
  protection and the growth prevention renewed with the jobs of 1.58.
- Initial condition *In dry dock* (6): shore power, the dock's water on the main, the list open.
- New page *Dry dock: docking and undocking* (81 pages); 1 alarm (513): water into the engine
  room through sea valves open for overhaul; 4 jobs (475).
- Exercise 69 *Undocking day* (120 min; the dead-bus change-over from the shore supply is
  expected and not penalised – an exercise may now allow a number of black-outs); guided
  procedure *Undocking: from the dry dock to the harbour* (52); check-list 79.
- Functional test B-51 (74 tests). `tools/dock.mjs` in `npm test`; an end-to-end check of the
  page. The alarms of the hull protection's units (electrode, rectifier, anode) are silent while
  the system is off.

States saved by earlier releases are not in a dock. Usual practice, the simulator's own design.

## 1.58.0 – 2026-12-28

The protection of the hull and the detection of cargo vapour in the ballast tanks: two systems
of the ship outside the engine room that the engineers keep, built on published criteria.

- **Hull protection** (`js/models/hullprot.js`). The impressed current cathodic protection in two
  zones, each a 24 V / 300 A rectifier with two anodes and two reference electrodes: the
  controller holds the hull at −0.85 V against the controlling electrode (protected at −0.80 V
  or more negative, −1.10 V the limit, as published); the demand follows the wetted area, the
  speed and the coating breakdown; a lost control electrode regulates the output to zero and the
  auxiliary electrode is made controlling; fresh or brackish water starves the anodes at the
  voltage limit; a stuck controller over-protects and the coating disbonds; manual mode; the
  demand higher alongside; the propeller protected only through the shaft earthing device
  (`shaft.js`); the daily readings taken into a log and compared; the system off for divers. The marine
  growth prevention: copper and aluminium anodes in each sea chest dosing about 2 ppb by
  Faraday's law to the flow drawn, the anodes consumed, growth settling in the strainers without
  the dose, twice as fast in warm water.
- **Gas detection of the ballast tanks and voids** (`js/models/gasdet.js`). The fixed
  hydrocarbon gas detection the FSS Code requires of this tanker: eight sampling points drawn in
  turn (a cycle of ten minutes within the published 30), the alarm at a set point not above 30 %
  LEL, cargo vapour leaking through a cracked bulkhead into a ballast tank, LOADED and BALLAST
  modes, a line left under water clogging and the flush with compressed air, the cabinet shutting
  the unit down at 30 % inside, the portable instrument when the unit is out of service, the
  deck's ventilation of a tank, a drifting sensor found by the calibration.
- Two new pages, *Hull protection* and *Gas detection of ballast tanks and voids* (80 pages).
- 20 alarms (512): per zone under- and over-protection, electrode, rectifier and anode failure,
  the voltage limit; the propeller unprotected; dosing low and anode life; the gas detection's
  vapour, clogged line, cabinet shutdown, unit fault and out-of-service alarms.
- 21 malfunctions (558, 529 with a repair) and 21 jobs (471): rectifier, electrode, anode and
  controller of each zone; the MGPS panel and anodes; vapour leaks into five spaces, the cabinet
  leak, clogged lines, the drifting sensor, the unit.
- Exercises 67 *Hull protection in port* and 68 *Cargo vapour in a ballast tank*; guided
  procedure *Hull protection and gas detection: the daily round* (51); check-lists 77 and 78.
- Functional tests B-49 and B-50 (73 tests). `tools/hullprot.mjs` and `tools/gasdet.mjs` in
  `npm test`; end-to-end checks of both pages. `docs/reference-data.md`: what is published and
  what is the simulator's own.

States saved by earlier releases get the hull protection on in automatic with the hull
polarising and the gas detection unit sampling in LOADED mode. The potential criteria, the
current densities, the system's arrangement and operation, and the gas detection's requirements
are published; the hull's demand, the polarisation, the rectifier, the growth and the vapour
rates are the simulator's own.

## 1.57.0 – 2026-12-27

The engine control system of the electronically controlled main engine: its controllers, their
redundancy and the two power supplies with batteries, as the maker publishes the design.

- **Controllers** (`js/models/ecs.js`). Two engine control units, one in control and one hot
  stand-by that takes over without interruption, and a change-over by hand; one cylinder control
  unit per cylinder – its failure cuts the cylinder out automatically, the governor holds the
  speed with the others, index and liner temperatures rise until the order is brought down, and
  the cylinder comes back by itself when the unit is replaced (the pressure measurement, the
  auto-tuning and the deviation alarms leave a cut-out cylinder alone); four auxiliary control
  units for the blowers, the start-up and engine-driven hydraulic pumps and the bypass valve –
  a failed unit leaves its blower and start-up pump unstarted and its engine-driven pump on
  zero stroke; two interface units – with both failed the bridge control is lost and the
  control room takes the engine at the same order; two operating panels over two networks, the
  panel in use chosen by the operator; the local panel needs only a live engine control unit.
- **Power supplies A and B.** Each an AC input (main and emergency switchboard) through a UPS
  with batteries for about half an hour, both feeding every controller: one supply lost is an
  alarm, both lost stop the engine (shut-down by the safety system) until the power returns and
  the controllers have started up again. AC input switches for the test in port.
- Any controller is replaced with the engine running (jobs "ECS: ..."); the units are allowed a
  permit at sea in the maintenance checks for that reason.
- New page *Engine control system: controllers, redundancy, power supplies* (78 pages); a banner
  and a guard on the operating panel page when no panel is available.
- 16 alarms (492): shut-down on the loss of the engine control units, the failed unit of each
  kind, the bridge control lost, and per supply the AC power failed with the UPS on battery, the
  batteries not available, the battery low and the output failed.
- 22 malfunctions (537, 508 with a repair) and 22 jobs (450): each controller, panel and network,
  the AC input fuse and the batteries of each supply.
- Exercise 66 *Engine control system: a control unit fails, a cylinder unit fails, a power supply
  on battery*; guided procedure *Engine control system: test of the stand-by units and the power
  supplies in port* (50); check-list 76.
- Functional test B-48 (71 tests). `tools/ecs.mjs` in `npm test`; an end-to-end check of the
  page. `docs/reference-data.md`: what the maker publishes and what is the simulator's own.
- Fix: the count of functional tests in the software description.

States saved by earlier releases get the system healthy with unit A in control and both supplies
on AC. The maker publishes the layout and the design philosophy; battery and start-up times and
the division of the auxiliaries are the simulator's own.

## 1.56.0 – 2026-12-21

The operating panel of the electronically controlled main engine: the adjustments per cylinder,
the running modes, the cylinder pressure measurement and the auto-tuning.

- **Engine adjustments** (`js/models/mop.js`). For each cylinder the operator sets an injection
  timing offset (earlier raises the firing pressure up to the limit and the efficiency, later
  lowers it and heats the exhaust), a fuel index offset and an exhaust valve closing offset (the
  compression pressure), within ±3°, ±5 % and ±3°; the running mode – fuel economy, the basic
  mode the maker names, or emission, which retards the injection of all cylinders and lowers the
  firing pressure limit – and an offset of the limit. The dual-cycle cylinder model of 1.12
  carries the offsets.
- **Cylinder pressure measurement.** On load above 20 % the online sensors of all cylinders are
  read in a minute: firing and compression pressure, exhaust temperature, deviation from the mean
  and a timing proposal per cylinder. The sensors are read with their noise and their faults.
- **Auto-tuning.** Above half load, every five minutes, the timing of each cylinder more than
  1.5 bar off the mean firing pressure is moved half a degree towards it – on the sensor values,
  as the maker's system does: a drifting FIVA valve is compensated and masked, a sensor reading
  high gets a healthy cylinder retarded.
- New page *ME-C operating panel: adjustments, PMI, auto-tuning* (77 pages).
- 2 alarms (476): firing pressure deviation between cylinders above 8 bar (above 40 % load),
  firing pressure above the limit.
- 7 malfunctions (515, 486 with a repair): the FIVA valve of each unit drifting late, the pressure
  sensor of unit 2 reading high; 7 jobs (428): the valves renewed with the engine stopped, the
  sensors calibrated.
- Exercise 65 *Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement
  and a sensor that lies*; guided procedure *Main engine: cylinder pressure measurement and
  balancing at sea* (49); check-list 75; a condition in the exercise editor.
- Functional test B-47 (70 tests). `tools/mop.mjs` in `npm test`; an end-to-end check of the
  page. `docs/reference-data.md`: what the maker describes and what is the simulator's own.

States saved by earlier releases get the panel with no offsets, the economy mode and the
auto-tuning off. The maker describes the control system, the panel, the running modes and the
auto-tuning; gains, limits and times are the simulator's own.

## 1.55.0 – 2026-12-21

The generator engines' fuel at the engine, nozzle cooling, turbocharger lubrication and turbine,
main bearings and exhaust before the turbocharger: the published channels of the auxiliary engine
that were still missing.

- **Fuel at the engine** (`js/models/dgfuel.js`). On diesel oil the generator diesel oil pump (a
  motor of the emergency switchboard, in AUTO while the selector stands on MDO) gives 5.5 bar at
  the engines; without it the gravity head gives 0.6 bar. On heavy fuel the engines take the
  pressure and viscosity of the main engine's circulation loop. Each engine has its duplex fuel
  filter, collecting dirt with the hours (faster with catalyst fines) and changed over by hand; the
  pressure after it is read against the published bands (5–8 bar on MDO, 5–16 on HFO, alarm
  4 bar), below 3 bar the injection pumps go short and the set can no longer carry its load,
  below 0.3 bar it starves. The leak-off of pumps, valves and pipes passes the leakage unit into
  the clean leak fuel tank, which is pumped back to the diesel oil service tank.
- **Nozzle cooling oil.** A circuit of the engine's lubricating oil (published 3–5 bar, alarm
  2.0) with a thermostat holding the nozzle tip near 220 °C: a tip above 280 °C grows carbon
  trumpets in hours (exhaust and consumption up until the nozzles are renewed), a tip below
  150 °C at low load corrodes.
- **Turbocharger.** Oil through its orifice (published 1.3–2.2 bar, alarm 1.0); the bearing warms
  within minutes when the oil is short (alarm 110 °C) and fails at 130 °C with an automatic stop.
  The turbine fouls with the hours on heavy fuel (exhaust before the turbocharger up, charge air
  down) and is cleaned dry with granules on load above 40 %; the exhaust before the turbocharger
  is read against the published 440–490 °C (alarm 550).
- **Main bearings.** Eight temperatures a few degrees apart (published 75–85 °C, alarm 95); the
  bearing that runs hot warms minutes before its oil mist, so the engineer has a warning before
  the stop.
- New page *Generator engines: fuel, nozzle cooling, turbocharger, bearings* (76 pages), one
  drawing per set with the three sets side by side; the generator diesel oil pump (90 motors).
- 23 alarms (474): fuel pressure after the filter, filter differential pressure, nozzle cooling
  oil pressure, turbocharger oil pressure and bearing temperature, main bearing temperature,
  exhaust before the turbocharger, the clean leak fuel tank, the trip of the new motor.
- 17 malfunctions (508, 479 with a repair): for each set the clogging fuel filter, choked nozzle
  cooling orifices, the nozzle cooling thermostat stuck open, the turbocharger oil orifice choked,
  the turbine fouled; the diesel oil pump worn. 17 jobs (421), among them the dry cleaning of the
  turbine on load, the renewal of the nozzles and the elements of the fuel filter changed with the
  set running.
- Exercise 64 *Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of
  oil and a hot main bearing*; guided procedure *Generator engine on heavy fuel: duplex fuel
  filter change-over, the elements and the clean leak fuel* (48); check-list 74; a condition in
  the exercise editor.
- Functional test B-46 (69 tests). `tools/dgfuel.mjs` in `npm test`; an end-to-end check of the
  page. `tools/soak.mjs`: a day of the plant with random operation and malfunctions, every number
  of the state checked after each action and the snapshot round trip every hour (not in
  `npm test`; the two seeds used before this release passed 24 hours each).
- `docs/reference-data.md`: the published bands and set points taken over, what is typical and
  what is not yet modelled.

States saved by earlier releases get the diesel oil pump in AUTO, clean filters and the clean
leak tank at 20 %. The bands and set points are the maker's; sizes, times and the rest are typical
values or the simulator's own.

## 1.54.0 – 2026-12-20

The auxiliaries of the generator engines in detail: lubricating oil, cooling water with
preheating, charge air, fuel leakage and oil mist.

- **Lubricating oil** (`js/models/dgaux.js`). Each set has its wet sump, drawn down by the
  consumption of the engine (0.7 g/kWh, a typical value) and topped up by gravity from the
  generator LO storage tank. The engine-driven pump delivers through the cooler with its wax
  thermostatic valve (set point 66 °C, published) and the duplex filter into the engine; the
  pressure at the engine follows the flow and the viscosity of the SAE 40 oil (Walther equation),
  is limited by the regulating valve while the oil is cold and lowered by the dirt the filter
  element collects, so that a clogging filter brings the differential pressure alarm first and the
  oil pressure alarm after it, and the change-over restores the pressure. The electric
  pre-lubricating pump of each set is now a motor that runs in AUTO while the set stands.
- **Cooling water.** Engine-driven pump, wax thermostat (82 °C, published) to the HT/LT cooler,
  expansion tank with make-up from the fresh water system and the electric preheater in the HT
  circuit (thermosiphon circulation, as the maker describes it) whose on/off thermostat holds a
  stopped set at the published set point of 70 °C. Heat balances of oil and water from the
  heat the fuel leaves to the coolers, shared after the published cooler capacities; a tank run
  empty lets the pump draw air and the engine overheat. Starts of a cold engine are counted.
- **Charge air, fuel, crankcase.** Fouling of the charge air cooler and the air filter raise the
  charge air and exhaust temperatures and lower the charge air pressure; the leak-off tank of the
  injection pipes with its level switch and drain; the oil mist of the crankcase with the
  automatic stop at the alarm.
- **Stand-by readiness.** A set is ready as stand-by only when it is preheated above 50 °C,
  pre-lubricated and its sump and expansion tank are above their low levels; the readiness is
  shown for every set, alarmed for a set in AUTO unless its preheater is still warming it, and a set without pre-lubrication pressure is
  passed over by the power management. New condition in the exercise editor.
- New page *Generator engine auxiliaries: LO, cooling, charge air* (75 pages), one drawing per
  set with the three sets side by side; six new motors (89).
- 30 alarms (451): filter differential pressure, sump level low and high, pre-lubrication
  pressure of the stand-by set, cooling water temperature low of the stand-by set, expansion tank
  level, oil mist, fuel leakage, and the trips of the new motors.
- 36 malfunctions (491, 462 with a repair): for each set the clogging filter, the two sticking
  thermostats, a cooling water leak, the burnt-out preheater element, the worn pre-lubricating
  pump, the fouled charge air cooler, a bearing running hot, a cracked injection pipe and fuel in
  the oil; 36 jobs (404), among them the renewal of the sump oil at its interval.
- Exercise 63 *Generator engines: the stand-by set not ready, a clogging LO filter and a sticking
  thermostat*; guided procedure *Generator engine: back to stand-by after work on the cooling water
  system* (47); check-list 73.
- Functional test B-45 (68 tests). `tools/dgaux.mjs` in `npm test`; an end-to-end check of the page.
  `docs/reference-data.md`: what is published, typical and the simulator's own.

States saved by earlier releases get the sumps at 80 %, the tanks filled, the preheaters and
pre-lubricating pumps in AUTO and the temperatures they had. Initial conditions were made again:
the stopped sets stand preheated.

## 1.53.0 – 2026-12-20

The fixed deck foam system of the tanker and a fire on the cargo deck.

- **Deck foam system** (`js/models/foam.js`). The foam pump injects the concentrate into the deck
  main at the proportioner as long as it stands above the main's pressure, 3 % of the solution
  reaching the two monitors and the hydrants with their applicators. The monitors are outlets of
  the fire main network (`firemain.js`): one runs on the main fire pump, two need the emergency
  fire pump as well, and the deck main pressure shows it. The tank holds concentrate for the
  twenty minutes the rules usually quoted from the FSS Code ask for; a test line proportions the
  concentrate back to the tank for the monthly test; the foam line is flushed after use.
- **Fire on deck.** A spill fire at the manifold of the size the instructor sets, detected by the
  flame detector in ten seconds: put out when the foam reaching it from the midships monitor and
  the applicator hoses covers it at 6.5 l/min per m² for a minute and a half, twice that with
  degraded concentrate and nothing with the foam too lean; the blanket lasts ten minutes and a
  spill still hot re-ignites when it has gone. The cargo emergency shut-down stops the cargo
  pumps.
- New page *Deck foam system & fire on deck* (74 pages); the foam pump as a motor of the
  emergency switchboard.
- 5 alarms (421): fire on the cargo deck, concentrate tank level, mixing ratio out of range, foam
  pump below the deck main pressure, cargo emergency shut-down.
- 7 malfunctions (455, 426 with a repair): the fire at the manifold, degraded concentrate, the
  proportioner stuck lean, a worn foam pump, the midships monitor valve seized, a leaking tank; 5
  jobs (368), among them the renewal of the concentrate.
- Exercise 62 *Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam
  system*; guided procedure *Deck foam system: monthly test of monitor, proportioner and foam
  pump* (46); check-list 72.
- Functional test B-44 (67 tests). `tools/foam.mjs` in `npm test`.

States saved by earlier releases get the tank full, the pump stopped and no fire. Sizes and
rates are typical of a tanker of this size; the other figures are the simulator's own.

## 1.52.0 – 2026-12-20

The deck machinery in detail: the windlass with its anchor and chain, the mooring winches and the
hydraulic power pack that drives them.

- **Windlass** (`js/models/deckmach.js`, taken out of `hull.js`). A hydraulic motor of fixed
  displacement: 9 m/min of chain with both pumps, three quarters of it with one; its pressure
  follows the pull at the gypsy, 5.5 bar per tonne, up to the relief valve, where it stalls with
  the flow heating the oil. The pull is the chain hanging in the water, the anchor once aweigh,
  the wind on the ship when the chain is bar-taut and the suction of the bottom when the anchor
  breaks out. Letting go on the band brake to the ordered number of shackles; riding to the
  anchor, the chain needs the scope for the anchor to pull flat, with less it drags once the wind
  passes its holding power – the bridge pays out more. A worn brake lets the chain run.
- **Mooring winches.** Four winches of 10 t. In autotension each keeps its set tension, paying
  out as the ship is pushed off and heaving in as she comes back, so that the pump cycles with
  the swell; in more wind than the set tension holds the winches walk out. On the brakes the
  weather-side lines carry the wind and a line renders at 60 % of its breaking load.
- **Power pack.** Two pumps on a ring main at 250 bar, destroked to what the motors take and past
  their capacity slowing the motors down (alarm); relief valve; oil cooled by the LT water with
  alarm and stop on temperature, a leak to the level stop. The pack load on the switchboard
  follows pressure times flow.
- New page *Deck machinery: windlass, mooring winches* (73 pages); the deck's orders (let go,
  heave up, walk back, hold; autotension, brakes, lines let go) on the page and at the instructor
  station, the water depth as an environment setting.
- 7 alarms (415): pumps cannot keep up, pressure at the relief valve, windlass stalled, chain
  running, anchor dragging, winch rendering, line tension high, winches walking out.
- 6 malfunctions (448, 420 with a repair): a worn pump, the relief valve set low, a fouled cooler,
  a worn band brake, a worn windlass motor, a tension sensor reading low; the oil leak now follows
  the pressure; 6 jobs (362).
- Exercise 61 *Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power*;
  guided procedure *Deck machinery: hydraulic power ready for anchoring or mooring* (45);
  check-list 71.
- Functional test B-43 (66 tests). `tools/deck.mjs` in `npm test`.

States saved by earlier releases get the anchor home and the winches on their brakes. Chain,
anchor, winch and pump sizes are typical of the size of ship; the other figures are the
simulator's own.

## 1.51.0 – 2026-12-20

The cargo pump hydraulic system, the cargo tanks and the cargo heating: the engine room side of
the cargo work of the product tanker.

- **Hydraulic power** (`js/models/cargohyd.js`). Two electric power packs whose compensators hold
  the ring main at 250 bar by destroking, so that the flow is what the hydraulic motors of the six
  deepwell cargo pumps take and the motor load follows pressure times flow. When the cargo control
  room asks for more than the packs on line can give, the packs stand at full displacement, the
  pressure falls and the pumps slow down: one pack carries about half the rate, with alarms for
  the pressure and the rate. Relief valve at 300 bar; return filter with its differential
  pressure; oil cooler on sea water, without which the oil reaches its alarm within twenty
  minutes at full load; the packs stop at 75 °C and at a low-low tank level. The rate and the
  pack loads of the inert gas and cargo discharge page now come from this model.
- **Cargo tanks.** Six tanks of 54 000 m³ of one product; their contents follow the cargo on
  board set by the instructor and the discharge, each pump at the speed the cargo control room
  orders, stripping below 2 %; trim and list follow the tanks.
- **Cargo heating.** Heating coils on saturated steam from the header, the heat lost to the sea
  and to the air; at sea in winter about 1.1 MW and two tonnes of steam an hour, which the
  oil-fired boiler must carry; a leaking coil puts cargo into the condensate (oil in the hotwell)
  while its steam is on. The cargo control room's heating request is set from the instructor
  station.
- New page *Cargo hydraulic power & cargo heating* (72 pages).
- 6 alarms (408): ring main pressure low and high, oil temperature, oil tank level, filter
  differential pressure, rate below the rate requested.
- 7 malfunctions (442, 414 with a repair): a worn pack, a failed compensator, a leak on deck,
  filter clogging, a fouled cooler, a seized hydraulic motor, a leaking heating coil; 7 jobs
  (356), among them the filter element every 1000 hours.
- Exercises 59 *Cargo discharge: the hydraulic power packs under full load* and 60 *Cargo heating
  at sea in winter: the steam balance and a leaking coil*; guided procedure *Cargo hydraulic
  power: making the packs ready for a discharge* (44); check-list 70.
- Functional test B-42 (65 tests). `tools/cargohyd.mjs` in `npm test`. The checks of a heavy
  consumer held for power (motor starting tool, end-to-end) now load the first pack with a
  discharge: an idle pack draws 8 % of its rating in this model, so the second was not held.

States saved by earlier releases get the packs stopped and the tanks holding the cargo on board.
Pack and pump sizes, pressures and the heating figures are typical; the other figures are the
simulator's own.

## 1.50.0 – 2026-12-20

The ballast system and the ballast water treatment plant in detail.

- **Ballast system** (`js/models/ballast.js`, taken out of `hull.js`). The six tanks have their
  shapes: soundings follow the L-shaped wing tanks and the peaks widening upwards, and the water
  over the bellmouth at the aft end of each tank follows the sounding and the trim, so that a
  trim by the stern brings the last of the water to the pump and a trim by the head starves it.
  Two pumps on a shared main with their curve; the head at the main is found against what the
  open tanks take or give; water runs into empty tanks by gravity through the stopped pumps;
  tanks open together on the main level out; a tank pressed up overflows through its air pipe.
  A pump that draws air is air-bound and gives nothing until it is stopped (an alarm, and the
  time run so is counted); a stripping eductor driven by the fire main, with its own overboard,
  takes the rest down to a few centimetres. Suction and discharge gauges, NPSH and cavitation.
- **Treatment plant.** Filter and UV reactor with a dose: the lamp output (warm-up, age, a
  failed lamp) through the quartz sleeves (fouling, wipers), the transmittance of the water and
  the time in the reactor, relative to the type approval. The flow control valve holds the flow
  at what the dose allows and stays shut while the plant is not READY, so dark harbour water is
  treated at little more than half the rated flow and open-ocean water at the full flow. Filter
  clogging with the solids of the water and back-flush at 0.5 bar; reactor temperature with a
  trip without flow, cooling before a restart, a fresh water flush; a reference sensor check that
  shows an intensity sensor reading high. The water at the sea chest – harbour, coastal or open
  ocean – is set by position or by the instructor.
- **Record.** Organisms of 50 µm and more per cubic metre in every tank and after the reactor
  against regulation D-2, the share of water exchanged in the open ocean against D-1, what was
  treated, not treated and discharged, and a log of every uptake, discharge and transfer with
  place, tanks, volume, how it was done and the organisms discharged, for the Ballast Water
  Record Book.
- Reworked page *Ballast & water treatment* (soundings, eductor, gauges) and new page *Ballast
  water treatment plant* (71 pages).
- 7 alarms (402): dose below the approved one, plant not ready with the flow held, reactor
  temperature, lamp failure, wiper failure, pump suction lost, tank overflowing.
- 7 malfunctions (435, 407 with a repair): a failed UV lamp, wiper drive, intensity sensor
  reading high, flow control valve stuck open, suction strainer clogged, a tank valve passing,
  eductor nozzle worn; 8 jobs (349), among them the cleaning of the sleeves in place every
  500 hours of the plant.
- Exercise 58 *De-ballasting through the treatment plant: stripping and the D-2 standard*;
  guided procedure *Ballast water treatment plant: start-up, uptake through the plant, shut-down
  and flush* (43); check-list 69. Exercise 15 gets 300 minutes: the flow the dose allows in harbour water is
  lower than before.
- Functional test B-41 (64 tests). `tools/ballast.mjs` in `npm test`.

States saved by earlier releases keep their tank contents and get the new state of the plant.
Tank shapes, pump curve, losses and the treatment figures are typical; the other figures are
the simulator's own.

## 1.49.0 – 2026-12-20

The local application water mist system in detail.

- **Local water mist** (`js/models/watermist.js`). Seven sections over the fire hazards of the
  engine room (main engine top, the three generator engines, boiler front, fuel separators,
  incinerator), each with its nozzles (q = n·K·√p), a section valve opened by its pilot valve
  or by a lever at the valve, a flame detector and a push button. A main pump of 60 l/min under
  an unloading valve at 120 bar shares its flow between the sections released: one section
  120 bar, two about 69, three about 39 bar, and the mist coarsens below 90 bar. A stand-by pump
  holds the pipes at 20 to 25 bar; the main pump starts on its pressure switch below 15 bar and
  is stopped by hand; a relief valve then leaves 30 bar. Pipe pressure from a volume balance with
  the compliance of the pipes and of an accumulator. Break tank with a float valve, fresh water
  and a sea water back-up from the fire main, dry-running trip, flushing; a test valve for the
  weekly test.
- **Release.** By hand from the panel or at the valve; in AUTOMATIC a section is released when
  its flame detector and the smoke detection of its zone both see the fire, one of them alone
  gives a pre-alarm. Usual practice is MANUAL while the space is manned and AUTOMATIC when it is
  not: UMS is refused while the release is in MANUAL, and an alarm is given if it is put to
  MANUAL in UMS.
- **Fire.** The engine room fire has four seats: the fuel separators (as before), a running
  generator engine, the main engine top and the boiler front, each fed while its own fuel source
  runs and cut by the quick-closing valves. A generator engine shuts down when the fire at it is
  large. The release switches of earlier releases act on the new sections.
- New page *Local water mist* (70 pages); the *Fire & refrigeration* page leads to it.
- 9 alarms (395): released, pre-alarm, section valve not open after release, pressure below the
  start of the main pump with the pump stopped, stand-by pressure low, stand-by pump starting
  often, break tank low, MANUAL with the space unattended, and the trip of the stand-by pump.
- 9 malfunctions (428, 400 with a repair): fire at the main engine, fire at the boiler front,
  pilot valve of a section valve seized, pressure switch of the main pump failed, suction filter
  blocked, section valve passing, nozzles blocked by scale, flame detector lens dirty, and the
  trip of the stand-by pump; 7 jobs (341).
- Exercise 57 *Unattended machinery space at night: fire on a generator engine*; guided
  procedure *Local water mist: weekly test of the pump unit, then AUTOMATIC for the night* (42);
  check-list 68.
- Functional test B-40 (63 tests). `tools/watermist.mjs` in `npm test`.
- **Documents.** The exercises listed against each STCW competence in the compliance matrix,
  the number of functional tests and of operating check-lists there, and the figures in the
  verification section of the software description had not followed the releases (they still
  named exercises up to 24 and 26 or 31 tests). `tools/docs.mjs` now writes them from the same
  definitions as the performance description, and stops if it cannot find them.

States saved by earlier releases get the system in stand-by with the release in MANUAL. Nozzle
and pump figures are typical of such systems; the other figures are the simulator's own.

## 1.48.0 – 2026-12-20

The bow thruster, the heavy consumer the power management exists for.

- **Bow thruster** (`js/models/thruster.js`). A controllable pitch propeller of 1000 kW in a
  tunnel, turned at constant speed by an induction motor that starts on a 65 % autotransformer
  (0.42 of the direct-on-line current and torque, change-over after 8 s) with the blades at
  zero. Power P = P_r(0.12 + 0.88|θ|^1.5)·n³ and thrust F = 135 kN·θ·n²; the hydraulic servo
  moves the blades until the feedback reads the order. The thrust turns the ship when she is
  stopped (about 7 °/min at full thrust) and loses its effect as she gathers way (half at
  3 knots); alongside, the mooring lines hold her. Start interlocks: hydraulic pump running with
  its pressure, pitch indicated at zero. Winding temperature with alarm and trip.
- **Power management.** The thruster is a heavy consumer: its start is held until the sets on
  line can spare its full power, the stand-by set is started first. While it runs its unused
  power is kept in reserve, so the load-dependent stop does not take off a set it may need. Its
  pitch is limited so that the sets on line carry at most 95 % of their rating; when a set is
  lost the limit takes the pitch back within about two seconds, before the preferential trip and
  the generator protection act. Without it, one of two sets lost at full pitch is a black-out.
- **Running current.** A motor at speed now draws the current of its load at its slip from the
  equivalent circuit, magnetising current included (about a third of its rated current at no
  load), instead of a current proportional to the load.
- New page *Bow thruster* (69 pages); a bow thruster panel on the *Navigation bridge* page (start,
  stop, pitch order to each side, indicated pitch, motor load, limit, status lamps); the thruster
  on the *Motor starting* page.
- 6 alarms (386): PMS: bow thruster load limitation not available, pitch limited by the power
  management, pitch hydraulic pressure low, motor winding temperature high, and the trips of
  motor and hydraulic pump. PMS-HC now includes the thruster.
- 4 malfunctions and the two new drives (419, 393 with a repair): worn hydraulic pump of the
  pitch system, pitch feedback out of calibration, cooling fan of the motor failed, load
  limitation and reserve of the power management out of service; 6 jobs (334).
- Exercise 56 *Arrival: the bow thruster and the power management*; guided procedure *Bow
  thruster: making it ready for manoeuvring and handing it over to the bridge* (41); check-list 67.
- Functional test B-39 (62 tests). `tools/thruster.mjs` in `npm test`.

States saved by earlier releases get the thruster stopped with its blades at zero. Thrust per
kilowatt, zero-pitch power and turning rate are typical of the size; the other figures are the
simulator's own.

## 1.47.0 – 2026-12-11

Starting of the induction motors and the heavy consumer start request.

A motor was at full speed and at its running current from the moment its contactor closed, so that
no start was ever seen on the switchboard.

- **Motor starting** (`js/models/motorstart.js`). Every motor is the per-unit equivalent circuit
  of an induction motor whose rotor resistance rises with the slip. At standstill it draws about
  six times its rated current at a power factor near 0.4 and gives about twice its rated
  torque; it runs up against the torque of its load (the cargo hydraulic packs start unloaded).
  The ballast pumps, main lubricating oil pumps, deck hydraulic pumps and cargo hydraulic packs
  have star-delta starters (a third of current and torque in star, change-over on a timer),
  all others start direct on line.
- **Voltage dip.** The starting current pulls the busbar voltage down through the transient
  reactance of the generators on line (or of the shore supply); the voltage regulators bring
  most of it back within half a second. The generator current includes the starting current,
  so that too much started at once on one generator trips it on its short-time overcurrent
  relay. Below 65 % for 60 ms the contactors of the running motors drop out; motors with a
  restart sequence come back. A motor that does not reach its speed is tripped by its thermal
  overload relay, with its trip alarm.
- **Heavy consumer start request.** The cargo hydraulic packs start only when the generators on
  line can spare their full-load power; otherwise the power management starts and synchronises
  the stand-by generator first and then releases the pack. Alarm PMS-HC when a request has
  waited a minute (380 alarms).
- New page *Motor starting & heavy consumers* (68 pages): the large motors with their starters,
  state, speed and current, the record of the last start (busbar voltage, frequency, current
  and speed), the start request.
- 4 malfunctions (413, 387 with a repair): star contactor of No.1 cargo hydraulic pack failed
  (it starts direct on line), star-delta timer of No.1 ballast pump set to 1 s, No.2 ballast
  pump tight, heavy consumer start interlock out of service; 4 jobs (328).
- Exercise 55 *In port: starting the cargo hydraulic power packs*; check-list 66.
- Functional test B-38 (61 tests). `tools/motorstart.mjs` in `npm test`.

States saved by earlier releases get every running motor at its speed with its overload relay
cold, so that nothing is started again. Fixed on the way: the running hours of a drive added
after a state was saved (the sewage plant dosing pump, since 1.42.0) became undefined when such a
state was loaded; they are now counted from zero. The frames sent to the other screens of a
station, which carry only what changed, had grown at sea from about 9 kB to 14 to 18 kB, because
each motor, whose speed, current and heating change at every step, was sent whole and a regulator
value decayed without end: a motor is now sent field by field and that value is set to zero, so
that a frame at sea is about 9 kB again. The end-to-end check of a heavy consumer held for
power depended on how much power the plant had to spare in port; it now starts the other pack
first, so that the hold it expects is there. Circuit constants are typical of standard motors;
inertias, starter timer and generator reactance are the simulator's own.

## 1.46.0 – 2026-12-11

Starting air receivers with the energy balance of their air.

The receivers were ideal-gas volumes at a fixed temperature, so that their pressure followed
their mass alone.

- **Energy balance** (`js/models/air.js`). Each starting air receiver and the emergency
  receiver is an open system: the air charged brings its enthalpy at the aftercooler
  temperature, the air drawn takes its own, and the steel shell exchanges heat with the air
  inside (natural convection, stronger at high pressure and while the air is charged) and
  with the engine room. A series of engine starts cools the air almost as an isentropic
  expansion; twelve starts leave it about 20 K below the room, and with the receivers shut
  the pressure then comes back by more than a bar as the shell warms it. Charging warms the
  air to about 50 °C; after the compressors stop the pressure falls by about a bar as it
  cools, with no air lost.
- The water that condenses in the receivers depends on the temperature of their air, and so
  does the dew point of the control air without the drier. In a cold engine room the air
  reduced from cold receivers is drier than the lines.
- **Water carried over.** A receiver holding more than 8 kg of water passes some of it with the
  control air; the separator of the drier catches it, without the drier it collects in the
  low points of the lines.
- Air temperature of each receiver on the page *Compressed air*.
- Functional test B-37 (60 tests). `tools/receivers.mjs` in `npm test`. Test B-30 and the
  control air test now sail the winter case with receivers not drained: the air from the cold
  receivers alone no longer wets the lines.

States saved by earlier releases get the air at the temperature then assumed (35 °C), so that
the pressure is unchanged. Heat transfer coefficients and shell masses are the simulator's own.

## 1.45.0 – 2026-12-11

Bilge system in detail.

The bilge pump emptied every open well at its rated flow, whatever was open.

- **Pump and suctions** (`js/models/bilge.js`). A reciprocating bilge pump of 5 m³/h lifts
  its full stroke as long as the vacuum it needs stays below about 0.8 bar. The open
  suctions to wells with water are parallel lines with their strainers; two open suctions
  need less vacuum and share the flow. A clogged strainer raises the vacuum until the pump
  cavitates and delivers less. An open suction to a well that has run dry lets air in: the
  pump loses its suction for all wells and runs light, until that suction is shut or the
  well has water again.
- **Wells.** Each well fills by a small leak; the gland of No.1 main sea water pump can leak
  heavily into the aft starboard well (less when the pump is stopped). The fill rate of
  each well is shown on the page while it is not pumped. Water above the tank top when the
  wells overflow; the emergency bilge suction through a running sea water pump.
- 6 malfunctions (409, 383 with a repair: strainer of each well clogged, forward suction
  valve spindle broken, aft starboard level switch stuck, sea water pump gland leaking),
  2 alarms (379: air in the suction of the bilge pump, suction vacuum high), 6 jobs (324),
  the bilge page shows the pump, its vacuum, air in the suction and the fill rates,
  exercise 54, check-list 65, three conditions for the exercise editor.
- Functional test B-36 (59 tests). `tools/bilge.mjs` in `npm test`; browser check of the
  page. The guided procedure for bilge water pumps the wells one after the other.

States saved by earlier releases get clean strainers and the usual fill rates. All
figures are the simulator's own, of the size usual for a ship of this power.

## 1.44.0 – 2026-12-11

Engine room ventilation and heat balance in detail.

The engine room temperature followed the outside air plus a heat figure that depended on
the number of fans running.

- **Fans** (`js/models/ervent.js`). Two supply fans of 13 m³/s with HIGH and LOW speed
  (half the delivery, an eighth of the power), each on its fan curve against its filter
  and the pressure of the space. The filter mats foul with the running hours; a job at
  2000 hours changes them.
- **Air balance and pressure.** What the fans bring in less what the main engine
  turbochargers, the generator engines and the boiler draw leaves through the funnel
  casing and gives the space a slight over-pressure. When the engines draw more, the
  space falls under pressure and air comes back down the casing, warmed by the exhaust
  uptakes. Funnel casing flaps that do not open give a high over-pressure.
- **Heat.** Engine block, exhaust manifold and turbochargers, generator engines,
  electrical losses, steam pipes and heated tanks, other machinery, a fire. The room
  temperature follows the energy balance with the mass of air, steel and machinery; it
  is the intake temperature of the main engine turbochargers, so that exhaust
  temperatures rise with it.
- **AUTO** sets both fans to HIGH when the room is more than 9 K above the outside air
  and slows them below 4 K or below 10 °C, never below the delivery that keeps 3 kg/s more
  than the engines draw. **Steam air heaters** warm the supply air up to 15 °C.
- 4 malfunctions (403, 377 with a repair: filter of either fan clogged, funnel casing
  flaps stuck shut, pole-changing contactor of No.2 fan), 5 alarms (377: room temperature
  low, under-pressure, over-pressure, filter differential pressure of each fan), 4 jobs
  (318), page *Engine room ventilation and heat balance* (67 pages), exercise 53 (hot
  weather), a guided procedure for cold weather (40 procedures, 30 with their situation
  set), check-list 64, four conditions for the exercise editor.
- Functional test B-35 (58 tests). `tools/ervent.mjs` in `npm test`; browser check of the
  page.
- The fire model takes the air of the fans from the ventilation model.

At sea the engine room is about 36 °C at 28 °C outside air, as before. States saved by
earlier releases get the ventilation in AUTO with both fans. All figures are the
simulator's own, of the size usual for a ship of this power; the design rise of about
12.5 K over the outside air is the usual basis of engine room ventilation design.

## 1.43.0 – 2026-12-11

Engine room fire, its boundary and the fixed CO₂ system in detail.

The engine room fire was a single number that grew, was put out by water mist or hoses or
by CO₂, and the CO₂ was one switch that put any fire out.

- **The space as a gas volume** (`js/models/erfire.js`). Oxygen, CO₂ and smoke in 6000 m³
  with the air exchange of the fans, the natural draught through open fire dampers and
  funnel flaps, the leakage of the closed space and the air drawn by the running engines.
- **The fire** grows with its fuel (until the quick-closing valves are tripped) and with
  forced air, is limited by the oxygen between 18 and 15 % and goes out below 15 %.
- **Boundary.** Fire dampers and funnel flaps from the fire control station; a damper
  that does not close is indicated and closed by hand on deck in 90 s. Boundary cooling
  from the fire main.
- **Persons.** Three persons work in the space; after the general alarm they leave one
  after the other and are counted at the muster station. Smoke in the space gives the
  alarm by itself.
- **CO₂ system.** 96 bottles of 45 kg. The release cabinet: its door sounds the alarm in
  the space and stops the fans; valve 1 to the engine room main valve and valve 2 to the
  bottles start a time delay of 30 s. A blocked pilot line releases nothing: release by
  hand in the CO₂ room. The gas gives about 33 % and 14 % oxygen in the closed space;
  persons still inside are lost.
- **Hot surfaces and re-ignition.** The seat of the fire cools with 30 minutes, faster
  with boundary cooling or water; above 250 °C with oxygen coming back the fire starts
  again.
- **Detection.** Six zones with alarm, fault and isolation; a loop fault, a dirty
  detector that comes and goes.
- Second water mist section for the generator flat.
- 6 malfunctions (399, 373 with a repair: generator fire, fire damper stuck, pilot line
  blocked, bottles short, detection loop open, dirty detector), 4 alarms (372), 5 jobs
  (314; weighing the bottles leads to their recharge), page *Engine room fire:
  detection, boundary, CO₂* (66 pages), exercise 52 (release of the CO₂ system), a
  guided procedure (39 procedures, 29 with their situation set), check-list 63, four
  conditions for the exercise editor.
- Functional test B-34 (57 tests). `tools/erfire.mjs` in `npm test`; browser check of the
  page.

Exercise 11 (engine room fire, first attack) is worked as before. States saved by earlier
releases get the new fire state; a CO₂ release recorded by them counts as discharged.
All figures of this release are the simulator's own; the quantity of gas follows the
rule usually quoted for machinery spaces (free gas for 40 % of the gross volume, 85 % of
it within two minutes) and should be checked against the current text of the Fire
Safety Systems Code.

## 1.42.0 – 2026-12-10

Sewage treatment plant in detail.

The sewage plant was one tank with a "biological activity" that followed the blower and
decided the solids of the effluent; activity and solids were shown on the mimic. The only
malfunction was a blocked discharge line.

- **Aeration** (`js/models/sewage.js`). The dissolved oxygen follows from the air the
  diffusers pass and from what the culture consumes: about 2.5 mg/l in service, none
  without the blower, and more than normal when the culture has stopped working. Fouled
  diffusers pass down to a fifth of the air and raise the blower pressure from 0.30 to
  0.55 bar.
- **Culture.** Its activity follows the oxygen up to 1.5 mg/l, falls within hours and
  recovers more slowly. Disinfecting toilet cleaners kill it. BOD and suspended solids of
  the effluent rise with the lost activity.
- **Settling chamber.** The air lift returns the settled sludge; the flow is seen in a
  sight glass. Without it the sludge blanket rises over hours until solids carry over.
  The blanket also grows with the running hours since the last desludging, which is a
  job of the maintenance system with its interval.
- **Disinfection.** A dosing pump with a dosing tank and an adjustable stroke. Good
  effluent uses up about 2 mg/l of chlorine and poor effluent more, so that the residual
  falls and the coliforms rise when the plant is upset; a stroke set too high puts the
  residual chlorine above its own limit.
- **Sample.** None of this is shown on the mimic any more. TAKE A SAMPLE gives what a
  test kit shows of the effluent and of the aeration chamber: oxygen, solids, BOD,
  coliforms, residual chlorine and the settled sludge after 30 minutes, with values
  above their limits in red.
- **Discharge.** The discharge pump on its float switches can draw from the plant or from
  a holding tank of 10 m³ and deliver overboard, to the holding tank or, in port, to the
  shore connection. Effluent pumped to the holding tank keeps its quality: what went in
  above the limits is counted as above the limits when it goes overboard. Overboard
  discharge in port is counted on its own for exercises in ports that allow none.
- 7 malfunctions (393, 368 with a repair: diffusers fouled, sludge return blocked,
  disinfecting cleaner, dosing pump diaphragm, float switch stuck, settling chamber full,
  dosing pump tripping), 4 alarms (368: blower pressure high, dosing tank low, holding
  tank high, dosing pump trip), 7 jobs (309), page *Sewage treatment plant: chambers,
  dosing, holding tank, sample* (65 pages), exercise 51 (the sewage plant upset), a
  guided procedure (38 procedures, 28 with their situation set), check-list 62, four
  conditions for the exercise editor.
- Functional test B-33 (56 tests). `tools/sewage.mjs` in `npm test`; browser check of the
  page.

In the initial conditions with the plant in service the dosing pump runs and the effluent
is within the limits, so that exercise 13 can be worked as before. States saved by earlier
releases get a plant in the same condition.
All figures of this release are the simulator's own, of the size usual for a plant for
about 25 persons. The limits (suspended solids 35 mg/l, BOD5 25 mg/l, thermotolerant
coliforms 100 per 100 ml, residual chlorine 0.5 mg/l) are those usually quoted for
type-approved plants and should be checked against the current text of the guidelines.
BOD5 and coliform counts need a laboratory and days; the simulator shows them at once.
The simulator counts every overboard discharge above these limits; the separate rules
for untreated sewage far from land are not modelled.

## 1.41.0 – 2026-12-10

Incinerator and waste oil tank in detail.

The incinerator burned straight from the sludge tank at a fixed 45 l/h, and its furnace
temperature followed from two fixed numbers. There was nothing to prepare and nothing to
adjust; the one malfunction "water in the sludge" lowered the temperature by a factor.

- **Waste oil tank** (`js/models/incin.js`). A service tank of 1 m³ between the sludge
  tank and the burner. The sludge pump fills it through a valve; the sludge arrives with
  nearly a third of water. A steam coil with a thermostatic valve heats it to 90 °C.
  Standing warm, the water separates within some twenty minutes and collects at the
  bottom; cold, it takes hours. A drain with a sight glass takes the water to the bilge
  holding tank, and oil after it if it is left open. A mill pump keeps what is left
  uniform.
- **Water at the burner.** The dosing pump draws from the bottom of the tank. A water
  layer with the mill pump stopped reaches the burner in one piece and the flame goes
  out; with the mill pump running the same water only makes the furnace colder.
- **Furnace.** The temperature follows from a heat balance: diesel oil of the primary
  burner, oil and water of the sludge, solid waste, the combustion air that has to be
  heated, the loss through the wall. The dosing pump can be set from 10 to 60 l/h; at
  40 l/h the furnace runs at about 960 °C, at 60 l/h it is cut back at 1150 °C again and
  again. Cold oil atomises badly: soot and less heat.
- **Air.** The flue gas fan draws combustion air through a damper that follows the feed
  or is set by hand, and dilution air for the flue gas. Air ratio, oxygen, soot number
  and draught are shown. Too little air leaves no oxygen and drives the furnace into
  the cut-back; too much, or a leaking door, cools it until it cannot hold the sludge.
- **Solid waste** through a sluice that is released between 400 and 1050 °C, one bag of
  4 kg at a time. Two bags on top of a full sludge feed trip the furnace on high
  temperature.
- **Sequence.** Sludge is released above 650 °C with atomising air available. New trips:
  no draught, and water in the feed. The fan runs on after the stop as before.
- **Oil Record Book.** Two more operations are found by the plant and expected in the
  book: sludge transferred to the waste oil tank and water drained from it (both
  C 12.2). The quantity retained after incineration is that of the waste oil tank.
- The malfunction "water in the sludge" is now "heating coil of the waste oil tank
  leaking": condensate enters the tank as long as the steam is on.
- 6 malfunctions (386, 361 with a repair: sludge nozzle coked, door seal leaking,
  dilution air inlet blocked, fan impeller fouled, thermostatic valve stuck open, mill
  pump tripping), 7 alarms (364), 8 jobs (302), page *Incinerator: waste oil
  tank, furnace, flue gas* (64 pages), exercise 50 (prepare the waste oil and burn it),
  a guided procedure (37 procedures, 27 with their situation set), check-list 61, four
  conditions for the exercise editor.
- Functional test B-32 (55 tests). `tools/incin.mjs` in `npm test`; browser check of the
  page.

In the initial conditions with steam the tank stands half full, warm and drained, so
that exercise 13 can be worked as before; the dosing pump then delivers 40 l/h instead
of 45. States saved by earlier releases get such a tank.
All figures of this release are the simulator's own, of the size usual for an incinerator
of about 500 kW; the working range of the furnace and the range of oxygen are as usually
quoted from the standard specification for shipboard incinerators and should be checked
against its current text. The oxygen reading and the soot number are shown for teaching;
instruments for them are not usually fitted.

## 1.40.0 – 2026-12-10

Emergency generator in detail.

The emergency generator was a switch with a delay: nine seconds after the start order it
ran, unless the one malfunction "fails to start" was set. There was nothing to test on it
and nothing a test could find.

- **Battery and starter** (`js/models/emgen.js`). The starting battery has a state of
  charge and an internal resistance that grows as the charge falls, with age and in the
  cold. The starter pulls its voltage down, and the cranking speed follows the voltage:
  about 21 V and 200 rpm with a good battery. A charger on the emergency switchboard
  keeps it on float, where every battery reads 27 V.
- **Starting.** The engine fires after a cranking time that depends on how fast it is
  turned and how warm it is. Three attempts of six seconds, then start failure and
  lock-out until it is reset. A jacket heater keeps the engine at 40 °C in stand-by.
- **Second means of starting**: a hydraulic starter fed from an accumulator, with a hand
  pump.
- **Fuel.** The tank has a quick-closing valve. With the valve shut the engine starts,
  runs on what is in the line and stops with air in the injection system; it then has to
  be primed by hand. Low level alarm.
- **Engine and room.** Run-up and voltage build-up; governor droop (the frequency of the
  emergency switchboard now depends on its load); lubricating oil pressure; cooling
  water with a radiator whose air comes through the louvres of the room, and the room
  temperature.
- **Protection.** Started by hand, the engine is stopped by low oil pressure and by high
  cooling water temperature. Started by a black-out it runs on with the alarms only and
  is damaged after some minutes: without oil pressure, or badly overheated, it seizes.
- **Black-out simulation.** A test switch opens the bus tie with the generator in AUTO
  and lets the sequence run; the time to load is shown. Switched back, the main
  switchboard takes the load and the engine stops after a minute, as after a real
  black-out.
- The breaker can only be closed when the generator has voltage. The dead-ship procedure
  of the simulator waits for that.
- The malfunction "emergency generator fails to start" is now "starter motor defective":
  the battery starter does not turn the engine and the hydraulic starter still does. The
  start failure alarm comes after the third attempt, about half a minute after the
  black-out, instead of after nine seconds.
- 7 malfunctions (380, 354 with a repair: battery aged, charger failed, louvres do not
  open, jacket heater failed, oil pump worn, no excitation, breaker does not close by
  itself), 7 alarms (357), 8 jobs (294), page *Emergency generator: engine, starting,
  room* (63 pages), exercise 49 (weekly test of the emergency generator), guided
  procedure for the weekly test (36 procedures, 26 with their situation set), check-list
  60, four conditions for the exercise editor.
- Functional test B-31 (54 tests). `tools/emgen.mjs` in `npm test`; browser check of the
  page.

States saved by earlier releases get a full battery, an open fuel valve and a full
accumulator. On a black-out the emergency switchboard is fed again after about nine seconds
(before: thirteen). On load within 45 s is the requirement that `tools/rules.mjs` already
checked; all battery, starter, engine and room data of this release are the simulator's
own, chosen to be plausible, and not data of a particular make.

## 1.39.0 – 2026-12-10

Control air in detail.

Control air was one pressure that followed the starting air main through a single valve.
Two things happened when it was low: an alarm, and a start block.

- **Reducing station and receiver** (`js/models/ctlair.js`). The receiver has a mass
  balance. It is fed through a duty reducing valve at 7.0 bar and a stand-by valve at
  6.5 bar, each with its isolating valve, and through an emergency supply at 6.0 bar from
  the emergency air receiver. Without supply the pressure falls by what the plant takes,
  a quarter of a bar a minute. A safety valve at 8.5 bar.
- **Filter** after the valves, loading slowly; its pressure loss has an alarm.
- **Water in the lines.** Where the dew point of the air is above the temperature of the
  coldest line, water collects in the low points. The drier keeps the dew point at 3 °C
  and the coldest line is not below 5 °C, so that this only happens with the drier out of
  service in cold weather. The low points can be drained; dry air takes the water out
  again within hours.
- **Pneumatic control valves.** The temperature control valves of the LT water, the jacket
  water and the lubricating oil, the steam valve of the fuel oil heater and the boiler
  feed valve now have actuators: they follow their controllers at once with 3.5 bar and
  dry lines, get slower below that, and below 2 bar go to the position of their spring
  (full cooling; steam shut) or are held by an air lock (feed valve). With water in the
  lines they stick and move slowly, and the loops they belong to swing on a change of load.
  The LT valve by its handwheel does not need air.
- **Air spring of the exhaust valves**, fed through a non-return valve: new alarm with
  slow-down of the main engine below 4.5 bar.
- 3 malfunctions (373, 347 with a repair: duty reducing valve failed shut, duty reducing
  valve not shutting tight, filter choked), 4 alarms (350: control air high, filter
  pressure loss, stand-by valve supplying, air spring low), 2 jobs (286), page *Control
  air: reducing station, drier, consumers* (62 pages), exercise 48 (control air pressure
  falling), guided procedure for draining the lines and testing the stand-by valve and the
  emergency supply (35 procedures, 25 with their situation set), check-list 59, four
  conditions for the exercise editor.
- Functional test B-30 (53 tests). `tools/ctlair.mjs` in `npm test`; browser check of the
  page.

States saved by earlier releases get the reducing station in service at the pressure they
had. In a healthy plant the control air stands at 7 bar as before, and the alarm and the
start block at 5.5 bar are unchanged. All settings, volumes, flows, times and limits of
this release are the simulator's own, chosen to be plausible; they are not data of a
particular installation.

## 1.38.0 – 2026-12-10

Oily water separator and 15 ppm alarm in detail.

The separator was a pump, a reading that stayed near 6 ppm, and a rule that nothing went
overboard above 15 ppm. Nothing about it could be tested, fouled or misused.

- **Holding tank** (`js/models/owsep.js`). Free oil floats on the water. A settled tank
  gives the suction water with little oil; pumping the wells into it stirs it up for a
  quarter of an hour, and the last half cubic metre under the oil layer cannot be
  discharged. Water from the wells brings its oil with it.
- **Separator.** First stage with an oil dome: two probes open and shut the oil discharge
  to the sludge tank, during which nothing leaves at the water outlet; oil can also be
  discharged by hand. Coalescer with a loading and a pressure loss (new alarm). The
  separator has a filling state: after the renewal of the coalescer it is empty and is
  filled through a clean water valve; started empty, the pump fills it with bilge water
  and the new coalescer is a quarter loaded before it has separated anything.
- **15 ppm alarm.** Oil content meter on a sample of the outlet, with sample valve and
  flushing water valve. Status normal, alarm, fault (also without sample flow; new alarm)
  or flushing; in every status but normal the three-way valve returns the water to the
  tank. A test function simulates the alarm so that the change-over can be seen before the
  overboard valve is opened. The measuring cell fouls slowly and then reads high: with
  flushing water it does not show zero, and it is cleaned with the brush. The alarm keeps
  a record of time, reading and status.
- **Three-way valve** with travel time and position; a valve that stays to overboard with
  the alarm active raises a new alarm. With that malfunction the test fails; without the
  test, water above 15 ppm goes overboard when the tank is stirred up.
- **Unlawful discharges** are now also: more than 20 s above 15 ppm overboard, and clean
  water let into the separator during a discharge (dilution). The page shows the reason.
- **Emulsion.** Cleaning chemicals in the bilge water leave emulsified oil that neither
  stage removes: the reading stays far above the limit with everything in order.
- The Oil Record Book asks for a failure entry (code F) when the equipment itself has
  failed in service: torn or exhausted coalescer, fouled probe or cell with the reading
  above the limit, failed meter, three-way valve not changing over. A high reading from a
  stirred tank or an emulsion is no longer taken for a failure of the equipment.
- The malfunction "oily water separator malfunction" is now "coalescer element torn"; the
  job that repairs it renews the coalescer and leaves the separator empty. The 2 % of the
  flow that went to the sludge tank during every discharge is replaced by the oil
  discharges of the dome. Reading at the meter in normal service about 6 to 8 ppm.
- 6 malfunctions (370, 344 with a repair: oil level probe, oil discharge valve, three-way
  valve, measuring cell fouled, oil content meter failed, emulsion), 3 alarms (346), 4 jobs
  (284), page *Oily water separator: 15 ppm alarm* (61 pages), exercise 47 (bilge water
  discharge with 15 ppm equipment that has to be tested first), guided procedure for the
  separator back in service after an overhaul (34 procedures, 24 with their situation set),
  check-list 58, four conditions for the exercise editor.
- Functional test B-29 (52 tests). `tools/owsep.mjs` in `npm test`; browser check of the
  page.

States saved by earlier releases get the separator full of water and ready for service. The
limit of 15 ppm, the return of the water to the tank on alarm, on fault and during flushing,
and the recording of the alarm are what is usually required of such equipment; they are
stated here from general knowledge of the rules, not quoted from them. Separation
efficiencies, volumes, flows, times, the grace time and the fouling of the cell are the
simulator's own, chosen to be plausible; they are not data of a particular make.

## 1.37.0 – 2026-12-10

Exhaust gas economiser in detail.

The economiser was one heat flow in proportion to the gas flow, with one soot figure that the
soot blowers set back to nothing at any load, and a soot fire that was an outlet temperature.

- **Gas side** (`js/models/economiser.js`). The heat follows an effectiveness that falls
  with the gas flow and with the soot, the temperature difference between gas and boiler
  water, and the share of the tubes that is wetted. At the highest sea load it is what it
  was; at reduced load the economiser now takes somewhat more than before (at full ahead
  about 550 kW for 540, at half ahead about 140 for 120). The gas side has a pressure loss,
  shown beside that of the clean boiler at the same gas flow, and a gas velocity.
- **Soot.** Two deposits: dry soot, which settles slowly at sea load, and oily soot from
  long running at low load. The **soot blowers** remove dry soot when there is gas to carry
  it away: all of it above 70 % of the reference gas flow, none below 30 %; they reach
  little of the oily soot. Water washing removes both and now wants the engine stopped and
  cooled down. New alarm for the pressure loss of the gas side.
- **Soot fire.** A deposit ignites when its surface is hotter than its ignition temperature,
  which lies far lower for oily than for dry soot; a thick oily deposit can take fire by
  itself at sea load. The fire takes its air from the exhaust gas. With the engine kept
  running it burns at full intensity and after five minutes tubes and casing are damaged.
  With the engine stopped and the circulation running it dies down and goes out, with soot
  left to wash. With the circulation stopped the dry tubes burn through; a pump started on
  them makes it worse; the soot blowers feed the fire with steam.
- **Water side.** Circulation flow, circulation ratio (circulation against steam made) and
  the wetted share of the tubes. A worn circulating pump brings the low circulation alarm
  and the stand-by pump, which now starts on low flow. A **leaking tube** takes boiler
  water into the gas side: feed above the steam flow, hot well falling, colder gas outlet.
  The economiser can be isolated with its circulation valves and run dry on a clean gas
  side until the tube is plugged.
- 2 malfunctions (364, 339 with a repair: tube leaking, circulating pump worn), 2 alarms
  (343: circulation low, gas side pressure loss high), 1 job (280: tubes plugged), page
  *Exhaust gas economiser: soot & circulation* (60 pages), exercise 46 (at sea: soot fire in
  the exhaust gas economiser), guided procedure for soot blowing at sea (33 procedures, 23
  with their situation set), check-list 57, four conditions for the exercise editor.
- Functional test B-28 (51 tests). `tools/economiser.mjs` in `npm test`; browser check of
  the page.

States saved by earlier releases get the model with their soot as dry soot. The ignition
temperatures (about 400 °C for dry and 150 °C for oily soot) are the ones usually quoted, and
the conduct in a soot fire is usual practice; all rates, limits, times and the heat transfer
figures are the simulator's own, chosen to be plausible, and are not data of a particular
boiler. For comparison the mimic's pressure loss can be set against the engine maker's project
guide, which recommends not more than 150 mm WC across an exhaust gas boiler.

## 1.36.0 – 2026-12-10

Starting air at the main engine in detail.

Starting air was one torque, the same from every crank position, and the engine had no crank
position at all. A start could fail for lack of air or for an interlock, never at the engine.

- **Crank position and starting valves** (`js/models/startair.js`). The crank angle is
  followed. Each cylinder admits air during its own period after the top dead centre; the
  torque of the cylinders that are open follows the crank geometry and averages, over a
  revolution, the torque used before, so normal starts take the time and the air they took.
  A **starting valve that does not open** leaves a sector of about 15° from which the engine
  does not move: three attempts, start failure. It starts astern from there, or ahead after
  the turning gear has moved it. The flywheel scale with the air periods shows which
  cylinder stands alone in its period. An engine that does not turn now takes a fifth of the
  air (before, an attempt without movement took the air of several starts).
- **Slow turning.** After half an hour of standstill the remote control first turns the
  engine once through the slow turning valve, at about 7 rpm, and starts it only when it has
  come round; otherwise *slow turning failure* and the start is blocked until the lever is
  in STOP. Slow turning can be cancelled with a switch. The stand-by and in-port conditions
  begin with slow turning due, so the first start from them takes about nine seconds longer.
- **Water in a cylinder.** The cracked cover of the malfunction library, which so far only
  blew gas into the jacket water of the running engine, now also lets water onto the piston
  of the stopped engine while the jacket water is under pressure. It runs off if the piston
  stands below the scavenge ports. Slow turning stops with the piston against the water and
  refuses the start. The turning gear is held as well until the **indicator cocks** are
  opened; then the water leaves through the cock of that cylinder. Started with slow
  turning cancelled, the engine drives the piston against the water and stops dead: the
  cylinder unit has to be opened up (12 h).
- **Leaking starting valve.** With the engine running the branch pipe of that cylinder gets
  hot, the more the larger the leak and the load, and cools down with the fuel of the
  cylinder cut out. Starting air into a pipe above 120 °C, as on reversing, blows its
  **bursting disc**: the air escapes at the engine and the next start fails until the disc
  has been renewed.
- 13 malfunctions (362, 337 with a repair: starting valve sticking and starting valve leaking
  for each cylinder, slow turning valve), 1 alarm (341: slow turning failure), 9 jobs (279:
  starting valve of each cylinder, slow turning valve, bursting disc, cylinder unit after a
  hydraulic lock), page *Starting air at the engine: valves & slow turning* (59 pages),
  exercise 45 (departure: the main engine does not turn on starting air), guided procedure
  for a slow turning failure with water in a cylinder (32 procedures, 22 with their
  situation set), check-list 56, four conditions for the exercise editor.
- Functional test B-27 (50 tests). `tools/startair.mjs` in `npm test`; browser check of the
  page.
- A check of the air conditioning tests read the superheat at one moment of a cycle and
  could fail on the phase; it now takes the highest value of the period.

States saved by earlier releases get the model with dry cylinders, cold pipes and slow turning
not yet due. That the starting valves are opened by control air through solenoid valves timed
by the engine control system, and that the engine is turned slowly before a start, follows the
description the engine maker publishes (project guide, starting and control air). The air
periods, the torque shares, the standstill time and the speed of slow turning, the rate at
which water enters, the temperatures of the branch pipe and the limit for the bursting disc
are the simulator's own, chosen to be plausible; they are not data of a particular engine.

## 1.35.0 – 2026-12-10

Fuel oil supply and circulation module in detail.

The module was two fixed pressures: 4.2 bar less the filter after the supply pumps and 4.3 bar
more after the circulating pumps, whatever the flow, the oil or the state of the pumps.

- **Supply side** (`js/models/fosys.js`). The supply pump delivers its swept flow less an
  internal leakage that grows with the pressure and with thin oil; the pressure control valve
  returns what the engine does not take and holds 4 bar while there is something to return.
  Behind the automatic filter and the new **flow meter with by-pass** lies the venting box.
- **Venting box.** The hot return oil meets the lowest pressure of the circulation here. When
  that pressure is below the gasification pressure of the oil (the saturation pressure of
  water at the oil temperature for fuel with a normal trace of water) gas forms, part of it
  reaches the circulating pump, and the pressure at the engine falls and swings. Gas and air
  leave through the automatic deaerating valve; with the valve stuck the box fills with gas
  until it is vented by hand at the new vent cock. A supply pump stopped at sea now empties
  the box and stops the engine for lack of fuel.
- **Circulation.** The circulating pump works against the heater, the cooler when in line, the
  fine filter and the overflow valve on the engine, which holds the pressure there as long as
  at least a quarter of the pump flow returns. The worn circulating pump of the malfunction
  library now loses its surplus instead of a fixed share of the pressure, and loses more on
  distillate. A relief valve limits the pressure across the pump.
- **Two heaters, a cooler, a duplex fine filter.** Heater No.1 can foul (steam valve wide
  open, viscosity above the set-point); the change to No.2 gives a temperature shock unless
  the valve is brought down by hand first. The cooler for distillate gives its heat to the LT
  water; left in line on heavy fuel it works against the heater. The fine filter before the
  engine has two chambers, one in service.
- At sea the pressure at the engine is as before (8.1 bar); the venting box shows 3.6 bar
  where the supply pressure showed 3.8, the flow meter now taking its share. On
  diesel oil the circulating oil is now a few degrees warmer than the tank (pump work, heat
  from the engine) unless the cooler is in line.
- 7 malfunctions (349, 324 with a repair: worn supply pump, control valve stuck open, blocked
  flow meter, deaerating valve stuck, air at the pump suction, fine filter, fouled heater), 3
  alarms (340: supply pressure low, gas in the venting box, fine filter differential
  pressure), 6 jobs (270), page *Fuel module: pressures & venting box* (58 pages) with the
  pressures round the module drawn as a profile, exercise 44 (fuel oil pressure falling and
  swinging), guided procedure for changing the heater (31 procedures, 21 with their situation
  set), check-list 55, four conditions for the exercise editor.
- Functional test B-26 (49 tests). `tools/fosys.mjs` in `npm test`; browser check of the page.

States saved by earlier releases get the module with heater and filter chamber No.1 in service
and the by-pass shut. The capacities of the pumps (2.6 and 4.7 m³/h), the pressures (4 bar in
the low pressure part, 7 to 8 bar at the engine), the heater
and cooler ratings and the pressure drop of the clean fine filter follow the data the engine
maker publishes for an engine of this size (project guide, fuel oil system and its
components; list of capacities). The leakage of the pumps, the characteristics of the valves,
the volume of the venting box, the gas rates, the gasification pressure of the light
fractions and the fouling are the simulator's own, chosen to be plausible.

## 1.34.0 – 2026-12-10

Jacket cooling water system in detail.

The expansion tank level was a number that fell with the leak malfunction and rose with the
make-up valve; the gas malfunction added a ripple to the pressure, whichever cylinders fired;
there was no pressure at the cylinder covers and no boiling.

- **The water as a mass** (`js/models/jacket.js`). 2.5 m³ in the engine at the outlet
  temperature, 1.5 m³ in pipes, coolers and pumps at the inlet temperature, the rest in the
  expansion tank. The level therefore follows the temperature: the same charge stands at 60 %
  in the cold plant, 66 % preheated and 70 % at sea. A leak takes water (1 t/h at full
  severity: low level alarm after about 25 minutes), an emptied tank lets the pumps draw air,
  a tank filled to the top when cold loses through the overflow what the water needs when it
  warms up. New high level alarm.
- **Pressure and boiling point at the covers.** The tank 5.5 m above the pumps gives 0.6 bar;
  with a pump running the covers stand at about 1.7 bar and the water boils near 130 °C, with
  the pumps stopped at 106 °C. Water above that turns to steam, the steam drives water into
  the tank and over the overflow, and covers that are no longer wetted are no longer cooled.
- **Combustion gas from a cracked cover or liner.** It enters only while the cracked cylinder
  fires and in proportion to the load. The bubbles are separated in the deaerating tank (new
  alarm), lift the level of the expansion tank by their volume and make the pump pressure
  swing; the outlet temperature of that cylinder is higher and unsteady. With the fuel of that
  cylinder cut out the gas is gone within a few minutes, which is how the cylinder is found.
  The corrosion inhibitor is now used up by the gas that really enters, no longer by the
  malfunction as such.
- **Air after work.** Jobs that open the system (exhaust valve, piston, repair of a leak,
  change of a cracked cover) leave it refilled to 60 % with air in the covers, up to 0.35 m³.
  The air halves the wetted surface and stays for hours; at the vent cocks, with a pump
  running, it is out within ten minutes, and the level falls by its volume.
- **Exhaust temperature deviation.** A cylinder whose fuel has been cut out on purpose is left
  out of the mean and of the comparison, so that an engine run on five cylinders is not slowed
  down for it. A fault on a firing cylinder gives the alarm as before.
- 2 alarms (337), page *Jacket water: tank, pressure & gas* (57 pages), exercise 43 (gas in the
  jacket cooling water: find the cylinder), guided procedure for venting (30 procedures, 20
  with their situation set), check-list 54, four conditions for the exercise editor.
- Functional test B-25 (48 tests). `tools/jacket.mjs` in `npm test`; browser check of the page.
- Tests: `tools/chem.mjs` lets the gas leave the water before it doses the inhibitor, now that
  the gas itself, not the malfunction, uses it up.

States saved by earlier releases keep the level they were saved with. The initial conditions
have been made again: the cold plant now stands at 60 %, so that the plant at sea is at 70 %
as before. Every size, height and rate of this release is the simulator's own, chosen to be
plausible for a plant of this size; the limit of 75 % load for running with a cylinder cut out
and the rule of one cylinder at a time are the exercise's own and are to be replaced by the
figures of the engine maker's instructions.

## 1.33.0 – 2026-12-10

Main lubricating oil system in detail.

The "automatic" filter was a fouling value with a button that set it back, the pumps delivered
a fixed flow, the sump gauge showed the oil charge, and oil mist was one number for the whole
crankcase.

- **Automatic back-flushing filter** (`js/models/losys.js`). A cycle starts at 0.5 bar
  differential pressure or, at the latest, when the timer has run an hour; it needs control air
  and the flushing drive, takes 30 s and 3 % of the oil flow (seen as a small dip of the engine
  inlet pressure) and leaves a tenth of the removable dirt. Part of the dirt sticks and is only
  removed when the candles are cleaned by hand. In a healthy plant the timer starts the cycles,
  about one an hour; cycles started by the differential pressure one after the other, with a
  pressure that no longer comes down, mean candles that need cleaning. For that the oil is put
  through the **by-pass filter**, which is small and is not flushed. The dirt arrives in
  proportion to the insolubles of the oil. The BACK-FLUSH button on the lubricating oil page
  now starts a cycle instead of making the filter clean; the permit for cleaning the candles
  needs the by-pass filter in service. Exercise 6 asks for exactly that.
- **Screw pumps on their curve.** Delivery is the swept flow less the leakage through the
  clearances, which grows with the discharge pressure, with thin oil and with wear. The worn
  pump of the malfunction library therefore loses pressure as the oil warms up and recovers
  some with cold oil, where before it lost a fixed share. The plant values at the rated point
  are unchanged (210 m³/h, 2.45 bar at the engine).
- **Oil charge and sump level.** The gauge shows the oil in the tank: the charge, expanded with
  temperature, less 1.2 m³ that is in the engine and the pipes while a pump runs. The level
  falls by about a cubic metre within a minute of starting a pump and comes back in some
  minutes after stopping. At sea the tank therefore shows 13.0 m³ where it showed 14.0.
- **Oil mist by compartment.** Six values instead of one. A main bearing feeds the two
  compartments beside it, a **crosshead bearing** (six new malfunctions) only its own; it has
  no temperature sensor, so the mist is all there is to see, and it gets worse as long as the
  engine turns. The detector slows the engine down at 0.8 mg/l as before. With the
  **detector out of order** (new malfunction) the reading is gone and nothing slows the engine
  down; mist above 1.3 mg/l at a hot spot then lifts the crankcase relief valves and shuts the
  engine down.
- 4 alarms (335: back-flushing too frequent, back-flushing failure, oil mist detector failure,
  crankcase relief valve lifted), 8 malfunctions (342, 317 with a repair), 2 jobs (264), page
  *LO filter, pumps & crankcase* (56 pages), exercise 42 (oil mist rising in one compartment),
  guided procedure for the filter (29 procedures, 19 with their situation set), check-list 53,
  four conditions for the exercise editor.
- Functional test B-24 (47 tests). `tools/losys.mjs` in `npm test`; browser check of the page.

States saved by earlier releases keep the sump level they were saved with. Every figure of this
release is the simulator's own, chosen to be plausible for a plant of this size: cycle
pressure, times and shares of the filter, the leakage of the pumps, the oil in circulation,
the oil mist values (which are on the simulator's own scale, not that of a particular
detector), the growth of the bearing damage, which is compressed to minutes for training, and
the mist at which the relief valves lift. The 20 minutes before a crankcase door is opened are
the usual practice, to be checked against the instructions of the engine maker.

## 1.32.0 – 2026-12-09

Boiler water level and feed system.

The drum level was the water mass on a scale with a fixed allowance for swell, the feed flow
was the valve position times a constant, and the hotwell was always at 88 °C. The level now
behaves as it does in a boiler, and it can lie.

- **Level from the volume below the surface** (`js/models/feedwater.js`): water at the density
  of saturated water and the steam bubbles on their way up. A cold boiler stands filled to the
  lower part of the glass (35 %) and shows 55 % at working pressure without a drop of feed;
  topped up cold to the set point it ends above 70 %. The cold-start procedure, its guided
  version and the expert play now raise steam with the level controller in MANUAL and the
  feed valve shut, and go to AUTO when the boiler is on the line.
- **Swell and shrink.** A consumer coming on lifts the level at once although water is being
  lost, because more and (as the pressure falls) larger bubbles are below the surface; a
  consumer going off, a burner stop or a surge of colder feed lets it drop. With
  **two element control** the change of steam flow moves the feed valve at once; with a
  **single element** the swell first shuts it, the wrong way. Selectable on the page. The
  level controller was retuned for the new behaviour (less integral action, more gain).
- **Remote level and gauge glass.** Level controller, remote indication and the level alarms
  hang on one transmitter; the gauge glass and the low-low level switch that stops the burner
  see the drum itself. A transmitter that reads high makes the controller shut the feed valve
  and hold a false level with no alarm until the level switch acts. The glass has a steam
  cock, a water cock and a drain cock: with the water side choked it stands still and creeps
  up, with the steam side choked it fills to the top, and blowing down shows which passage is
  clear by what comes out of the drain.
- **Feed pumps on their curve** against the drum pressure through the feed regulating valve:
  more flow into a boiler without pressure, none above the shut-off pressure. A worn pump
  needs the valve wider open at a lower feed pressure and finally cannot reach the drum
  pressure; the stand-by pump now starts on low feed pressure.
- **Hotwell temperature** from the heat of condensate, dump condensate, make-up and loss
  (about 85 °C in port, 88 °C at sea). Steam traps blowing through bring it to boiling: vapour
  at the vent, less suction head than the feed pump needs, cavitation and a falling feed
  pressure, though hardly any oxygen in the feed. A hotwell made up cold has the opposite.
- 2 alarms (331: feed water pressure low, hotwell temperature high), 5 malfunctions (334, 309
  with a repair), 4 jobs (262), page *Boiler water level & feed* (55 pages) with the record of
  level, steam and feed over ten minutes and the pump curve, exercise 41 (a water level that
  lies), guided procedure for the gauge glass (28 procedures, 18 with their situation set),
  check-list 52, six conditions for the exercise editor.
- Functional test B-23 (46 tests). `tools/feedwater.mjs` in `npm test`; browser check of the page.
- Tests: the check of a partly slipping separator clutch no longer depends on where the
  discharge timer of the initial condition happens to stand; functional test B-06 accepts a
  rise of the boiler chlorides of exactly two steps of the test kit in the first half hour
  (the boiler now holds its water at the working density, which dilutes the leak a little more).

States saved by earlier releases keep the level they were saved with. The densities are fitted
to steam table values. The size of the drum, the rise time of the bubbles (1.2 s), the shares
used for flashing and for the feed, the pump and valve sizes, the heights at the hotwell, the
condensate temperatures and the alarm limits are the simulator's own, of the usual order for a
small auxiliary boiler, and not those of a particular boiler. The low-low level alarm and the
burner trip are taken from the level switch, the other level alarms from the transmitter.

## 1.31.0 – 2026-12-09

Sea water system and central coolers.

The central coolers were one heat exchanger with one number for its fouling, and the sea chests
were two valves. Each cooler can now be read and judged by itself, and the choice of the sea
chest has consequences.

- **Two plate coolers** (`js/models/cooling.js`), in parallel on the sea water and on the LT
  side, each with its own valves on both sides. For each one the page shows LT water in and
  out, sea water in and out, both flows, both pressure drops, the heat, the logarithmic mean
  temperature difference, and k·A as measured against the clean value at the same flows. The
  heat of a cooler can be worked out three ways from the readings and the three agree.
- **Fouled plates and a blocked inlet are different things.** Deposits on the plates lower k·A
  and raise the pressure drop of both coolers; shells and debris at the inlet of one cooler
  leave its k·A alone but take its sea water away, at the pressure drop it shares with its
  neighbour, and its sea water leaves warm. The first needs the cooler opened (now with both
  sides shut: a cooler shut on the sea water side only passes LT water uncooled), the second
  is cleared in about a minute by **back-flushing**, during which the cooler works in parallel
  flow and takes less heat.
- **The temperature control valve hides it all** until it is fully open, by sending more water
  through the coolers. Its position is shown beside the controller output. With a failed
  actuator the valve stays where it is; it has a handwheel.
- **Sea chests.** The low chest draws from the bottom: in muddy water its strainer blocks within
  minutes, and again after cleaning for as long as it is used there. The high chest lies 3.4 m
  above the keel: loaded it is seven metres under water, in ballast less than one, and in a
  seaway the pumps then draw air – pressure and flow swing with the roll of the ship, and in a
  heavy sea the suction is lost.
- 2 alarms (329: sea water outlet temperature of a cooler, position of the control valve),
  3 malfunctions (329, 304 with a repair), 1 job (258), page *Central coolers & sea water*
  (54 pages), exercise 40 (river passage in ballast: change to the high chest over a muddy
  bar, find and back-flush the blocked cooler, clean the low strainer, return to the low chest
  when the sea gets up), guided procedure for reading the coolers and back-flushing
  (27 procedures), check-list 51, five conditions for the exercise editor.
- Functional test B-22 (45 tests). `tools/cooling.mjs` in `npm test`; browser check of the page.

The steady state of the sound plant is unchanged (the same heat to the sea, the same valve
position at sea). Sizes, coefficients, the heights of the sea chests, the water they need
above them and the limit of 42 °C for the sea water outlet are the simulator's own, typical
for a plant of this power, and not those of a particular ship or cooler.

## 1.30.0 – 2026-12-09

Fire main and emergency fire pump.

The fire main was one number: a pressure that was there when a fire pump ran. It is now a pipe
system with pumps, valves, hydrants and hoses, and the emergency fire pump has a suction side.

- **Network** (`js/models/firemain.js`, new). Fire and general service pump in the engine room
  with relief valve, riser and isolating valve; deck main with a section valve; six hydrant
  stations from the engine room floor to the bridge deck and the forecastle, each with none,
  one or two hoses; nozzles of 12, 16 or 19 mm; anchor wash, emergency supply of the deck water
  seal, international shore connection in port. Pressures follow from the pump curve, the
  height of the hydrant and the losses of pipe and hose; the flow of a jet from the pressure at
  its nozzle. The network is solved exactly in every step, section by section.
- **Emergency fire pump** in the steering gear room, fed from the emergency switchboard. Loaded,
  its suction is flooded. At ballast draught it stands 2.8 m above the water line and has to be
  primed, which takes half a minute. It gives two jets at the highest hydrant at any draught,
  but it can be asked for more than its suction gives: with too many hoses the NPSH available
  falls to the NPSH required, the flow stops rising and the head collapses. A blocked suction
  strainer brings that limit down.
- **A pump against a closed main** turns its power into heat. The relief valve keeps a flow
  through the main pump; the emergency pump, with the engine room section shut off, has none
  and reaches 60 °C in about eleven minutes.
- **Burst pipe in the engine room**: some 50 m3/h into the bilge and less pressure on deck, from
  whichever pump runs, until the isolating valve is shut.
- Water from hoses in the engine room goes to the bilge; jets there slow the growth of a small
  fire. The emergency supply of the deck water seal needs 3 bar on the main.
- 3 alarms (327), 5 malfunctions (326, 302 with a repair), 5 jobs (257), page *Fire main &
  emergency fire pump* (53 pages), exercise 39 (fire on deck, the main bursts in the engine
  room: stop the pump, shut the isolating valve, supply the deck with the emergency fire pump,
  pump out the bilge), guided procedure for the weekly test of the emergency fire pump at a
  light draught (26 procedures), check-list 50, three conditions for the exercise editor.
- Functional test B-21 (44 tests). `tools/firemain.mjs` in `npm test`; browser check of the page.

Pump curves, pipe and hose coefficients, heights of the hydrants, the priming time and the NPSH
figures are the simulator's own, typical for a ship of this size; they are not taken from a
particular ship, pump or fire control plan. The 2.7 bar at the hydrant with two jets, used as
the limit in the exercise and the procedure, is the usual requirement for a cargo ship of this
size quoted from memory; check it against the text of the regulation before it is taught as a
figure.

## 1.29.0 – 2026-12-09

Turbocharger with a compressor map.

The compressor of the turbocharger was one formula: pressure ratio by the square of the speed,
and a lamp that lit when the flow was small for the pressure. It now has a map, and the engine
finds its working point on it.

- **Compressor map** (`js/models/mainengine.js`). Speed and flow are referred to 30 °C and
  1.013 bar at the inlet, so the same wheel turns faster on the map in cold air. Every line of
  constant speed rises a little towards smaller flow, has its highest point on the surge line
  and falls towards choke; the efficiency is best on the line through the design point. The
  sound engine at sea speed lies on that line, 18 % of the flow above the surge line; scavenge
  pressure, exhaust temperature and consumption are what they were.
- **Surging.** Left of the surge line the flow breaks away: the pressure rise collapses for a
  third of every 1.5 s cycle, the efficiency falls, the scavenge pressure pulsates by a few
  tenths of a bar, the exhaust is some 100 K hotter. It does not stop by itself; a few rev/min
  less end it.
- **What brings it on.** Deposits on the compressor take away pressure rise and efficiency and
  move the surge line; deposits on the nozzle ring raise speed and pressure with less air; a
  cylinder out of action moves the surge line; a quick rise of the load and a racing propeller
  bring the point close. A sound engine does not surge in any of the manoeuvres or in a head
  sea; a compressor fouled a little more than half surges when the load is raised quickly, one
  fouled by three quarters surges at sea speed.
- The page *Turbocharger compressor map* is new (52 pages): speed lines marked in rev/min, surge
  line, line of best efficiency, the clean line at the measured speed, the working point with
  its track; the readings set against the clean map (pressure rise, efficiency from the
  temperatures, flow above the surge line, surge cycles counted) and a strip chart of the
  scavenge air pressure.
- Exercise 38 (dust in the air, the compressor fouls until the turbocharger surges: stop it
  with the fine setting, find the cause, wash the compressor at load, back to full speed),
  guided procedure for reading the map and washing the compressor in service (25 procedures),
  check-list 49, two conditions for the exercise editor.
- Functional test B-20 (43 tests). `tools/turbo.mjs` in `npm test`; browser check of the page.
- No new alarms, malfunctions or jobs: the existing ones (compressor, nozzle ring, turbine,
  air filter, air cooler; washing in service and at reduced load) now act through the map.

The shape of the map is the simulator's own: the slope of the speed lines, the position of the
surge line (0.45 + 0.45 × corrected speed, at most 0.855 of the design flow), its shift by
deposits and by cylinders out of action, the depth and period of the surge cycle. It is not
the map of a particular turbocharger and no maker's data went into it. The exhaust temperature
with a badly fouled compressor is now higher than before (about 460 °C instead of 420 °C at
three quarters) because the efficiency falls away from the design line and while surging.

## 1.28.0 – 2026-12-09

Shaft line and stern tube.

Between the engine and the propeller there was one line of code: a stern tube temperature that
followed the shaft speed, and a gravity tank that emptied when the seal leaked. The shaft line
is now a model of its own.

- **Bearings by their oil film** (`js/models/shaft.js`). Stern tube bearings and the intermediate
  shaft bearing are journal bearings after Petroff: the friction follows viscosity × speed /
  pressure, and the viscosity falls as the oil warms, so a sound bearing finds its own
  temperature (about 45 °C at sea). Below a limit of the bearing number the film breaks down and
  boundary friction takes over: a bearing that has lost its oil is gone within minutes. The
  thrust bearing has tilting pads loaded by the thrust of the propeller model. Each bearing has
  a heat balance: to the sea, to the circulating oil, to its cooling water or to the air.
- **Stern tube oil against the sea.** The oil stands under the head of a gravity tank, the sea
  presses with the draught aft. Two tanks: HIGH for the loaded, LOW for the ballast draught.
  On the HIGH tank in ballast the lips of the turning seal are overloaded, wear and begin to
  leak; on the LOW tank when loaded the oil is below the sea.
- **The aft seal** passes in proportion to its damage and to the pressure difference, in either
  direction: oil to the sea (the tank falls) or sea water into the oil (the tank rises). Water
  emulsifies while the shaft turns and settles at the drain when it stands; it shows in a
  sample (clear, hazy, milky) and weakens the oil film of the aft bearing. The oil lost to the
  sea is counted.
- **Forward seal** with its own small tank: a leak empties it into the bilge, then the lips run
  dry and stern tube oil follows.
- **Intermediate shaft bearing** with an oil ring in its own sump and a cooling coil on the
  central cooling water: without water it settles some 15 K higher; below one third of its oil
  the ring no longer dips.
- **Earthing device** with the potential between shaft and hull, **torsion meter** with torque,
  power and thrust, and the friction of the whole shaft line (about 20 kW at sea).
- The page *Shaft line & stern tube* is new (51 pages): the shaft line from propeller to engine
  with the sea drawn at the draught aft, the pressures of sea and tanks over the draught, and
  the friction coefficient over the bearing number with the working points of the bearings.
- Nine new alarms, four new malfunctions (forward seal, cooling coil and oil leak of the
  intermediate bearing, earthing device); the two old ones (aft seal, stern tube bearing) act
  through the new model. Seven new jobs, among them the renewal of the aft seal and the bearing
  in port, the oil charge, and the earthing device, which can be done under way.
- Exercise 37 (aft seal damaged by a fishing line: find it, report it, bring the loss down with
  the LOW tank, sample and drain), guided procedure for the change of the gravity tank in
  ballast and the checks of the shaft line (24 procedures), check-list 48, three conditions for
  the exercise editor.
- Functional test B-19 (42 tests). `tools/shaft.mjs` in `npm test`; browser check of the page.
- States saved by earlier releases: the single gravity tank becomes the HIGH tank.

Everything in this model is the simulator's own design with typical values: shaft and bearing
dimensions, clearances, oil grades, tank heights, seal flows, heat transfer and all limits.
The relations (Petroff, tilting pad friction, hydrostatic pressures) are textbook ones. The
ballast draught of the hull model is small, so the LOW tank holds the oil about 0.5 bar above
the sea there and 0.1 bar below it at the loaded draught. The friction of the shaft line is
shown but not taken from the propeller: the ship model keeps its own shaft efficiency. The
thrust pad temperature now follows the friction of the pads (the same 63 °C at sea, a little
cooler than before at low speed); the stern tube runs about 6 K cooler than the old formula.

## 1.27.0 – 2026-12-09

Hydraulic power supply of the main engine.

The main engine is an electronically controlled one, but until now nothing stood behind its
fuel injection and its exhaust valves. They are now worked by system oil at about 300 bar, and
that oil has to be made, stored and kept.

- **Arrangement** (`js/models/hps.js`), after the engine maker's project guide: oil from the main
  lubricating oil system through an automatic filter with a redundant filter beside it; three
  engine-driven main pumps on a step-up gear; two electric start-up pumps; a safety and
  accumulator block; one hydraulic cylinder unit with its own inlet valve for every cylinder.
- **Oil balance.** The exhaust valve actuators take the same oil every revolution, the fuel
  boosters in proportion to the fuel: 171 l/min at MCR, 86 kW of hydraulic power. The pumps turn
  with the engine and are controlled by their swash plates: about 70 % stroke at sea. The
  pressure follows from what is delivered and what is taken on the compliance of nitrogen
  accumulators and oil; the set point rises with the load from 225 to 300 bar.
- **Starting.** At rest a start-up pump holds 175 bar; below 150 bar the engine does not start
  and the control console says why. After the pump stops the accumulators hold the pressure for
  half a minute. In AUTO the duty pump runs while the engine is prepared (lubricating oil
  pressure on, turning gear out), stops by itself 20 seconds after the engine's own pumps have
  taken over, and comes back when the engine stops. The other pump follows if the first trips or
  does not make the pressure.
- **A pump out.** With one main pump failed the two others go to full stroke and carry about two
  thirds of the load (the project guide gives 66 %). Above that the pressure falls and the
  control system limits the fuel index; the limit is given back when the pumps have stroke in
  hand again.
- **The engine feels it.** No injection below 120 bar, a reduced quantity up to 170 bar; a
  pressure well below the set point gives later, poorer combustion; a pressure that swings with
  every injection gives the cylinders unequal quantities; a cylinder unit with its inlet valve
  shut is a cylinder out of action. Shut-down below 150 bar with the engine running.
- The page *Hydraulic power supply* is new (50 pages): filters, pumps with their strokes,
  start-up pumps, accumulator block, the six cylinder units with their valves, the pressure over
  one revolution, and a chart of the oil the engine takes against what the pumps in service can
  deliver, with the load that can be carried.
- Twelve new alarms (ten of the supply, the trips of the two start-up pumps); five new malfunctions (main pump failed, high-pressure pipe of a cylinder
  unit leaking into its outer pipe, accumulators without nitrogen, automatic filter no longer
  back-flushing, safety valve lifting early) with their repair jobs; the two start-up pump
  motors bring their own trip, earth fault and overhaul. Repairs need the engine secured and the
  system without pressure – engaging the turning gear stops the start-up pumps.
- Exercise 36 (a leaking high-pressure pipe at sea: report, load off, shut the unit, run on five
  cylinders), guided procedure for the checks before starting (23 procedures), check-list 47,
  two conditions for the exercise editor.
- Functional test B-18 (41 tests). `tools/hps.mjs` in `npm test`; browser check of the page.
- States saved by earlier releases are taken over with the supply on its set point.

The arrangement, the pressure of about 300 bar, the start-up pumps that deliver the start-up
pressure only and the 66 % load with one main pump out are taken from the engine maker's
published project guide. Oil volumes, pump sizes, accumulator volume and pre-charge, the set
point curve, the injection limits and all alarm limits are the simulator's own; they are not
the data of a particular engine. The power taken by the pumps is shown but not added to the
fuel consumption: it is part of the mechanical losses the engine model already has. The
stand-by condition now carries the load of one start-up pump, about 11 kW.

## 1.26.0 – 2026-12-09

Steering gear as a hydraulic machine: torque on the rudder, four rams, two systems.

The steering gear moved the rudder at a fixed number of degrees a second and showed a pressure
made up for the purpose. It is now a four-ram gear whose pressure is what the water on the
rudder asks for.

- **The rudder** (`js/models/steering.js`). The water gives a force on the blade that grows
  with the angle and with the square of its speed at the rudder – the wake speed of the ship
  and a part of the propeller race, so that a kick ahead loads the gear on a ship that hardly
  moves. Going ahead the torque on the stock turns the rudder to midships; going astern it
  drives it over.
- **The gear.** Four rams work on the tiller through a Rapson slide, which gives more torque
  per bar at large angles. A variable delivery pump comes on stroke with the difference between
  order and rudder angle; the rudder moves as fast as the oil fills the rams, fastest at
  midships. With one pump it goes from 35° on one side to 30° on the other in 25 s, with two in
  half that. Hard over at full sea speed asks for about 150 bar; the working pressure is 160 bar
  and the relief valves lift at 200 bar. On the way back the water drives the rudder and the
  pump idles. With the pumps stopped the oil shut in the rams holds the rudder.
- **Two systems.** Each power unit has its own tank. In normal service all four rams lie on
  common pipes and a leak anywhere empties the tank of the unit that runs. At low-low level –
  or by hand – the gear is divided into two systems of one pump and two rams; the leaking one
  runs until its level switch stops the pump and its rams are by-passed. The other one steers
  with half the torque: at full sea speed the relief valves lift at about 24°, below 9 knots it
  still puts the rudder hard over. Oil over the relief valves becomes hot within minutes. A
  storage tank with a hand pump refills a system.
- The page *Steering gear* is new: the tiller with its four rams coloured by their pressure,
  isolating valves, power units and tanks; control from the bridge or at the gear, helm buttons
  for tests, ram vents, filling; a chart of the torque of the water at the present speed against
  what four and two rams can give, with the rudder angle the gear can reach; a clock that takes
  the time of the 35°–30° swing.
- The rudder deviation alarm no longer comes during a normal swing: it now asks whether the
  rudder is away from the order and not on its way to it.
- Four new alarms (gear divided, relief valves lifting, return filter, oil temperature), five
  new malfunctions (leak in the second system, relief valves lifting early, air in the oil,
  clogged filter, feedback transmitter out of adjustment) and five maintenance jobs; the leak
  and the slow response that existed now act through the hydraulics.
- Exercise 35 (a gear that loses oil at sea, and a bridge that later needs the rudder hard
  over), guided procedure for the tests before departure (22 procedures), check-list 46, two
  conditions for the exercise editor.
- Functional test B-17 (40 tests). `tools/steering.mjs` in `npm test`; browser check of the
  page.
- States saved by earlier releases are taken over; the one oil tank becomes two.

Rudder and ram dimensions, pump delivery, pressures, the leak rate and all settings are the
simulator's own, chosen for a ship of this size; they are not the data of a particular make.
The times and tests are those of SOLAS II-1/29 and V/26; the isolating system is a simplified
picture of the arrangements used on tankers. A running steering gear pump now takes 3 kW off
stroke instead of 9 kW, so the electrical load at sea is a few kW lower than before.

## 1.25.0 – 2026-12-09

Boiler combustion: air ratio, flue gas, smoke, heat balance of the furnace.

The oil-fired boiler gave a fixed 85 % of the fuel heat to the water, whatever the burner did.
It now has a flame with an air ratio, and the heat to the water follows from it.

- **Air and fuel** (`js/models/boiler.js`). The fuel flow follows the fuel valve, the air
  follows it through the linkage, which gives more excess air at low fire (λ 1.35) than at full
  fire (λ 1.18), and through a trim of −20 to +30 % that the operator sets. The valve is moved
  by a servomotor that takes about twenty seconds from low to full fire, so that the air keeps
  up with the fuel.
- **Flue gas.** Oxygen and carbon dioxide in the dry gas follow from the air ratio. CO, the
  smoke number and the unburnt part of the fuel stay low with enough air and rise steeply when
  it is short – and also, at normal oxygen, when the oil is not atomised.
- **Furnace.** Flame, furnace and tubes are one heat exchanger. The same surfaces cool a small
  gas flow further than a large one: uptake at about 200 °C and 90 % efficiency at low fire,
  330 °C and 85 % at full fire. Too much air costs fuel without a sign at the funnel (four per
  cent at 30 % too much); too little costs more and shows as smoke. Soot grows on the tubes
  with every tonne burnt, several times faster from a smoking flame; the uptake temperature
  rises with it and water washing takes it away.
- **Fuel at the burner.** Residual fuel passes a heater with a set point (125 °C) on its way to
  the burner; diesel oil is burnt as it comes. On a change-over the new fuel arrives over half
  a minute. Without the heater residual fuel at tank temperature is too viscous for a fine
  spray: smoke, CO, soot. Nearly cold, it does not light at all and the burner locks out with
  the reason.
- New page *Boiler combustion*: burner, fuel line with heater, air with fan and damper, the
  flame coloured by its air ratio, the flue gas readings, a combustion diagram (oxygen, carbon
  dioxide, CO, smoke and efficiency over the air ratio with the point of the flame), and the
  account of the fuel heat (to the water, up the funnel, unburnt). Button on the steam page.
- Four new alarms (flue gas oxygen low, smoke density high, uptake temperature high, fuel
  temperature at the burner low), three new malfunctions (air damper linkage slipped, atomiser
  worn, fuel heater failed) with three maintenance jobs; the existing malfunctions of the burner
  nozzle and of the heating surfaces now show in the flue gas as well.
- Exercise 34 (black smoke in port from two causes), guided procedure for the combustion check
  after work on the burner (21 procedures), check-list 45, two conditions for the exercise
  editor.
- Functional test B-16 (39 tests). `tools/boiler.mjs` in `npm test`; browser check of the page.
- States saved by earlier releases are taken over; the boiler goes on firing.

The characteristic of the linkage, the relations for CO, smoke and unburnt fuel, the heat
transfer coefficient of the furnace, the soot rate and all settings and alarm limits are the
simulator's own, chosen for a boiler of 2.2 MW; they are not the data of a particular make. The
oxygen and carbon dioxide relations and the air a kilogram of fuel needs are typical values for
marine fuels. Against the earlier model the boiler gives the same heat at full fire and about
five per cent more at low fire; fouled heating surfaces and scale now act through the furnace
heat balance (the uptake becomes hotter) and no longer through a factor on the heat.

## 1.24.0 – 2026-12-09

Fresh water generator as an evaporator: heat, water and salt, air, carry-over, scale.

The fresh water generator was a production figure that followed the jacket water valve once the
vacuum was there. It is now an evaporator whose readings follow from what is in its shell.

- **The shell** (`js/models/fwg.js`). The brine is one mass with one temperature and one
  salinity. Its energy balance (heater, evaporation, warming of the feed), its water balance
  (feed, vapour, brine taken away by the ejector) and its salt balance are integrated. The shell
  pressure is the vapour pressure of the brine at its temperature, less the boiling point
  elevation, plus the partial pressure of the air that leaks in and that the ejector has not yet
  taken away. What evaporates is what the condenser can condense. So the shell temperature is
  not set by anything: it settles where the heater gives what the condenser takes, at about 43 °C
  and 0.10 bar at full output with sea water of 22 °C.
- **What moves it.** Warm sea: warmer shell, less water (21 t a day at 32 °C against 25).
  Cold sea: a deep vacuum, more water, and thin, fast vapour that carries more salt through the
  demister; the cooling water through the condenser can now be throttled to bring the shell back
  to 40 to 45 °C. Air in the shell lies on the condenser tubes: the shell becomes warm and
  little condenses. Scale on the heater: less heat, a colder shell, jacket water that leaves the
  heater warmer. Distillate that is not pumped away fills the condenser and stops it within five
  minutes: the distillate pump is started as soon as the water boils.
- **Feed, brine and salt.** The feed is set at a flow indicator (three to four times the
  production). With little feed the brine becomes concentrated; salt in the distillate rises
  with the brine salinity, with the square of the vapour velocity and with a flooded shell.
  Above 10 ppm the salinometer dumps the distillate, as before. The counter of water made now
  counts what really reaches the tank.
- **Scale and dosing.** Scale grows with the temperature and the concentration of the brine,
  several times faster above 60 °C; the scale inhibitor holds it back to a tenth. The dosing
  tank lasts about eleven days and has to be refilled. Jacket water admitted without vacuum
  makes the shell hot and makes no water: new alarm at 60 °C.
- New page *Fresh water generator*: the shell with heater, demister, condenser, brine and
  distillate tray, the flows around it with their temperatures, feed and cooling water settings,
  dosing, a chart of the boiling line of water with the point of the shell and the air in it, and
  the balance of heat, water and salt in figures. The page *Jacket water & FWG* keeps the main
  controls and has a button to the new page.
- Four new malfunctions (ejector nozzle, feed strainer and orifice, demister, distillate pump)
  beside the three existing ones (air leak, scale, condenser tube), each with its own picture on
  the gauges; four new maintenance jobs. Chemical cleaning now removes the scale that has grown
  in service as well.
- Exercise 33 (a generator that makes half its water for three reasons at once), the guided
  procedure for the start extended by feed, dosing and the check for air, check-list 44, two
  conditions for the exercise editor.
- Functional test B-15 (38 tests). `tools/fwg.mjs` in `npm test`; browser check of the page.
- The README now lists all 33 exercises (the list had stopped at 22).
- States saved by earlier releases are taken over; a generator in production keeps producing.

Heat transfer areas, flows, the carry-over and scale coefficients and all settings are the
simulator's own, chosen for a unit of 25 t a day; they are not the data of a particular make.
Throttling the cooling water in cold sea and the distance from the coast are usual practice and
are named as such. Against the earlier model the full output is the same; at reduced jacket
water flow the generator now makes more than before (21 t a day at half flow), because a heater
gives up most of its heat at half the flow too.

## 1.23.0 – 2026-12-09

Starting air compressors in detail: two stages, coolers, drains, water, protection.

The main air compressors were a delivery that fell a little with the receiver pressure. They are
now two-stage machines whose readings follow from the two cylinders.

- **The two stages** (`js/models/compressor.js`). Each stage draws in what its swept volume, its
  speed and the volumetric efficiency of a cylinder with clearance allow,
  ηv = 1 − c((p2/p1)^(1/n) − 1). The pressure between the stages is not set by anything: it
  follows from the mass balance of the intercooler and settles where the second stage takes away
  what the first delivers, about 5 bar with 30 bar in the receivers. Leaking valves of either
  stage, a clogged suction filter, a warm intercooler or a drain that does not shut each move it in
  their own direction; that is how such a machine is read on board.
- **Temperatures, work and heat.** Compression is polytropic (n = 1.25): about 170 °C after each
  stage, 50 °C after each cooler. The shaft power follows from the work of the two stages, the
  motor load from it (96 % at 30 bar). Intercooler and aftercooler are heat exchangers on the LT
  water; their heat, about 40 kW a machine, is now a load of the LT circuit computed by the
  model. Without cooling water the air temperature after the second stage reaches the trip
  (215 °C) within two minutes; the alarm comes at 190 °C.
- **Start, drains, relief valves.** A machine starts unloaded with its drains open and is loaded
  after eight seconds; air passes the non-return valve only when the pressure after the second
  stage has passed the receiver pressure. The drains open for a few seconds every quarter of an
  hour and at each stop. Relief valves after the first stage (7.5 bar) and the second (33 bar):
  a compressor started against shut filling valves blows off.
- **Water.** The air is drawn in with the humidity of the outside air. After each cooler it can
  hold only what saturation at that pressure and temperature allows; the rest collects in the
  separators and leaves with the drains: about a third of a litre in ten minutes of running in
  temperate air, four times that in the tropics. More condenses when the air cools down in the receivers,
  which now collect water and have drain valves: first water comes, then air. With blocked
  automatic drains the separators fill and the water is carried over into the receivers.
- **Control air drier.** The dew point of the control air is 3 °C with the drier; without it (no
  power, or the new malfunction) it is what the expansion from receiver pressure to 7 bar leaves,
  about 14 °C, and an alarm comes.
- New page *Starting air compressors*: the way of the air through both machines, lamps for loaded,
  drains and relief valves, the cause of a trip and its reset, fourteen readings a machine, the
  indicator diagrams of both cylinders against compression in one stage, receiver pressures and
  drains, water in the intake air, dew point. The page *Compressed air* has the receiver drains,
  the dew point and a button to the new page.
- Nine new alarms (air temperature, lubricating oil pressure, trip and long running for each
  compressor, dew point of the control air), fifteen new malfunctions (second-stage valves,
  intercooler, suction filter, drain stuck open, drains blocked, unloader, oil pump for each
  compressor; control air drier), eleven new maintenance jobs. The existing malfunction of worn
  valves is now the first stage; the valve overhaul covers both stages.
- Exercise 32 (two compressors, two faults to be read from the gauges, receivers full of water),
  a twentieth guided procedure (test run of the stand-by compressor, draining the receivers),
  check-list 43, three conditions for the exercise editor.
- Functional test B-14 (37 tests). `tools/compressor.mjs` in `npm test`; browser check of the page.
- States saved by earlier releases are taken over with the compressors at rest.

Swept volumes, clearances, the polytropic index, cooler data and all settings are the simulator's
own, chosen for a machine of about 300 m³/h; they are not the data of a particular make. Against
the earlier model the delivery is a little lower at low receiver pressures and a little higher
near 30 bar. The emergency
compressor is unchanged.

## 1.22.0 – 2026-12-09

Fuel separators in detail: bowl, water seal, gravity disc, sludge discharge, separation after Stokes.

The heavy fuel purifiers were a motor, a feed valve and an efficiency that depended on the
temperature. They are now machines with a bowl.

- **Bowl and drive** (`js/models/separator.js`). The bowl runs up through a friction clutch in
  about five minutes with the motor above its rated load, and runs down for more than ten. The
  control unit closes the bowl with operating water, makes the water seal and only then lets the
  oil in; until then the feed pump circulates the oil through the heater back to the settling
  tank. Clean oil leaves against a back pressure of 1.8 bar.
- **Interface and gravity disc.** The boundary between oil and water in the bowl is computed from
  the balance of the two liquid columns in the centrifugal field,
  ρw(ri² − rw²) = ρo(ri² − ro²) + 2Δp/ω², with the gravity disc fitted, the densities of oil and
  water at the feed temperature and the pressure drop of the oil through the disc stack. Colder
  (thicker) oil and a higher throughput push the boundary outwards, a lighter fuel pulls it
  inwards. Beyond the edge of the top disc the water seal is lost: the oil leaves with the water,
  the alarm comes and the control unit shuts the feed after half a minute. Inside the disc stack
  nothing is alarmed, but water is carried over with the oil. Seven gravity discs are on board;
  the page names the one for the fuel in the settling tank (the largest that keeps the seal) and
  the disc selected is fitted by a job under a permit, with the bowl at rest.
- **Density of the fuel.** The density at 15 °C is now a property of the fuel that is carried
  from the bunker delivery note (bunkering page) through bunker, settling and service tank, and
  is used for the masses on board, the fuel to the engine and the purifiers. All tanks start with
  991 kg/m³ as before. The laboratory samples of the settling and the service tank now also
  give the density (read to 1 kg/m³), which is what the gravity disc is chosen by when the
  delivery note is in doubt.
- **Separation after Stokes' law.** The smallest particle certain to be caught grows with the
  square root of throughput and viscosity and falls with the bowl speed; for a mix of sizes the
  part caught follows from it. About 70 % of the cat fines are caught at the rated throughput and
  84 % at half of it, as before; cold oil is now cleaned as badly as its viscosity says, which is
  better than the earlier model assumed. Water is separated with the same law and the small
  difference in density between water and a heavy fuel.
- **Sludge.** Solids collect in the sludge space; the control unit empties the bowl every hour
  (interval adjustable): feed off, displacement water, bowl open for three seconds (seen as a
  dip of the speed), closed, sealed, feed on. A dirty fuel fills the space faster; an overfilled
  bowl packs sludge into the disc stack, cleans badly, vibrates and in the end trips.
- New page *Fuel separators*: for each purifier the control unit, a picture of the bowl along
  its radius with oil, water, sludge, interface and gravity disc, readings, DISCHARGE NOW and
  RESET ALARM; a chart of the interface against the feed temperature for both purifiers. The
  page *Fuel transfer & purifiers* keeps the purifiers in the flow sheet.
- Six new alarms (feed temperature low, vibration high, bowl speed low for each purifier), eight
  new malfunctions (sludge discharge incomplete, friction clutch slipping, feed heater fouled,
  gravity disc one size too large, for each purifier), six new maintenance jobs (clutch pads,
  feed heater, gravity disc); the bowl cleaning now also clears the disc stack.
- Exercise 31 (a lighter fuel, the gravity discs and a fouled feed heater), a nineteenth guided
  procedure (putting the stand-by purifier in service), check-list 42, three conditions for the
  exercise editor.
- Functional test B-13 (36 tests): discharges, cat fines at full and half throughput, run-up and
  start sequence, interface against the balance of the liquid columns, the lighter fuel on the old
  and on the right disc, cold oil and the lost seal. `tools/separator.mjs` in `npm test`; browser
  check of the page.
- A purifier whose seal is lost no longer pumps the settling tank into the sludge tank: the
  control unit shuts its feed, and the alarm stays until it is reset.
- States saved by earlier releases are taken over with a running purifier separating and all
  fuel at 991 kg/m³.

Geometry of the bowl, its speed, the gravity discs and the particle sizes are the simulator's
own, chosen to give the behaviour of a separator of 2 to 3 m³/h; they are not the data of a
particular make. The MDO and lubricating oil purifiers are unchanged.

## 1.21.0 – 2026-12-09

Provision refrigeration plant: three rooms, pump-down control, defrosting, delivery of stores.

The provision plant was one room temperature behind a compressor. It is now a plant of its own.

- **Rooms** (`js/models/provision.js`). Meat room and fish room at −18 °C, vegetable room at
  +4 °C, each a heat capacity with transmission through its insulation, door openings that
  follow the ship's day, and the heat of new stores. Each room has a thermostat that opens its
  solenoid valve one degree above the set point and shuts it one degree below, and an evaporator
  fan.
- **Pump-down control.** The compressors are not started by the thermostats but by the low
  pressure switch: an open solenoid valve lets the suction pressure rise, the switch starts the
  compressor; when the last valve has shut the evaporators are pumped down and the switch stops
  it. The suction pressure is computed from what the coils evaporate and what the compressors
  pump away, so it settles where the two capacities meet. Two compressors with lead selection;
  the second one is cut in for a pull-down or takes over when the lead compressor is tripped or
  locked off. High pressure trip with manual reset, restart delay.
- **Vegetable room** behind a back pressure regulator: its coil does not evaporate below −4 °C
  while the cold rooms pull the common suction far lower.
- **Frost and defrosting.** Frost grows on the coils of the cold rooms while they work and takes
  their capacity away. Every eight hours the clock shuts the valve of a room and switches its
  electric heaters on until the coil is clear and has dripped off; defrosting can be started by
  hand.
- **Delivery of stores** (button on the page, also from the exercise programme): the rooms warm
  up and the goods give up their heat over some hours. One compressor then runs without a pause
  for about five hours; both together bring the cold rooms down in less than two.
- **Condenser** on the LT cooling water with its own heat balance: heat from the rooms plus the
  compressor power is the heat to the water. Without cooling water the plant trips on high
  pressure within minutes.
- New page *Provision refrigeration* with the three rooms, the compressors with their gauges and
  a chart of the room temperatures of the last 24 hours. The page *Fire & refrigeration* keeps a
  summary with a button to the new page.
- Four new alarms (fish room high, vegetable room high and low, high pressure trip; group
  *Provision refrigeration*), five new malfunctions besides the refrigerant leak (solenoid coil of
  the fish room, defrost heaters of the meat room, fouled condenser, leaking valve plates of
  compressor No.1, thermostat of the vegetable room stuck), six maintenance jobs with their
  conditions; the defrost heaters as an electric consumer with its trip.
- Exercise 30 (stores on board, and a fish room that does not come down), an eighteenth guided
  procedure (pull-down after stores) with its situation set, check-list 41, three conditions for
  the exercise editor.
- Functional test B-12 (35 tests): room temperatures within their bands over twelve hours, the
  compressor stopped by the low pressure switch every time, heat balance within 3 %, pull-down
  with one and two compressors, high pressure trip, a failed solenoid valve. `tools/provision.mjs`
  in `npm test`; browser check of the page.
- States saved by earlier releases keep their room temperature, set point and refrigerant charge
  and are taken over with the plant in automatic service.
- Corrected counts in the compliance matrix and the software description (malfunctions, alarm
  points, model files) and in the read-me (maintenance jobs).

All sizes of the plant are the simulator's own, typical of the provision rooms of a ship with
about 25 persons; they are not taken from a particular installation. The refrigerant is R134a,
which evaporates at −26 °C at atmospheric pressure: the suction gauge of this plant stands near
zero and goes into a slight vacuum before the low pressure switch stops the compressor.

## 1.20.0 – 2026-12-09

Domestic fresh water system: hydrophore with air cushion, steriliser and hot water.

The fresh water service was one pump that gave a fixed pressure. It is now a system of its own.

- **Hydrophore** (`js/models/domestic.js`). A 1 m³ pressure vessel with an air cushion that follows
  Boyle's law: the air is kept as the product of absolute pressure and volume, the pressure follows
  from the water in the vessel. Two centrifugal pumps with their own pressure switches (cut-in
  4.0 bar, cut-out 5.5 bar), duty selection, stand-by start at 3.2 bar with an alarm, safety valve
  at 7.5 bar. The cushion delivers about 90 litres between two pump starts; the pump runs a minute
  and a half about three times an hour.
- **Air cushion.** The air goes slowly into solution; a leaking fitting loses it quickly. With the
  cushion gone the pump starts every few seconds until the thermal overload trips its motor. An
  air charging valve (working air reduced to 6 bar, above the cut-out pressure) restores the
  cushion in service while the consumers draw the water off; a vent valve releases a surplus.
- **Consumption** follows the ship's time (peaks in the morning, at noon and in the evening) and
  the pressure at the taps; the machinery takes its water (hot-well make-up) from the same main.
  A counter gives the consumption since midnight.
- **Hot water.** Calorifier of 600 litres with a steam coil behind a thermostatic valve, a steam
  shut-off valve, a 12 kW electric heater that cuts in below the steam valve, and a circulating
  pump for the hot water main. The steam for it is taken from the steam plant, the heater from
  the switchboard.
- **Steriliser and mineraliser.** Ultraviolet steriliser in the cold water main whose intensity
  falls with the lamp hours; distillate of the fresh water generator passes a mineraliser whose
  filling is used up, the pH of the tank water is followed.
- New page *Domestic fresh water* with a chart of the air cushion: pressure against water content
  for the air in the vessel now and for the correct charge, the switch points, the water delivered
  per cycle and the time between two pump starts.
- Ten alarms (group *Domestic fresh water*), six malfunctions (air cushion leaking, pressure switch,
  worn pump, burst pipe, thermostatic steam valve, UV lamp), seven maintenance jobs; three new
  electric drives (second hydrophore pump, circulating pump, electric heater) with their trips.
- Exercise 29 (a hydrophore that loses its air, and hot water that runs too hot), a seventeenth
  guided procedure (restoring the air cushion) with its situation set, check-list 40, four
  conditions for the exercise editor.
- Functional test B-11 (34 tests): pressure between the switch points, p·V constant, water per
  cycle against Boyle's law within 3 %, water balance within 1 %, loss and recharging of the
  cushion, hot water alarm. `tools/domestic.mjs` in `npm test`; browser check of the page.
- The dead-ship procedure selects the duty pump on the new page; the initial condition *In port –
  one generator running* is saved with the hydrophore filled. States saved by earlier releases are taken over
  with the hydrophore in automatic service.
- The software description lists the air conditioning and domestic fresh water models.

All sizes of the system are the simulator's own, typical of a ship with about 25 persons; they are
not taken from a particular installation.

## 1.19.0 – 2026-12-09

Air conditioning plant of the accommodation, with humid air.

- **Model** (`js/models/hvac.js`). Until now the air conditioning was a motor on the switchboard.
  It is now a plant: fresh and return air mixed by a damper, filter, direct-expansion cooling coil,
  steam heating coil, steam humidifier and supply fan; an R134a refrigerating plant with a
  compressor on four capacity steps, condenser on the LT cooling water, receiver and thermostatic
  expansion valve; the accommodation with heat through its boundaries, internal heat and moisture.
  Humid air is followed by temperature and water content; the coil condenses water when its surface
  is below the dew point. Evaporating and condensing temperature follow from the heat balances, the
  compressor capacity and power from both. Sizes are the simulator's own, typical of the
  accommodation of a tanker: 10 800 m³/h of air, 150 kW of cooling at +5 / +40 °C. On a day of
  35 °C with 70 % humidity the plant holds 27 °C on full capacity.
- **Control and protection.** Capacity control in AUTO (one step every 45 s by the return air
  temperature, unloading against a freezing coil) or MANUAL; restart delay of three minutes; air
  flow interlock with the supply fan; low pressure cut-out with automatic cut-in; high pressure trip
  with manual reset. Heating coil and humidifier take over in cold weather and take their steam
  from the plant.
- **Page *Air conditioning*** (43 pages): air handling unit, refrigerating plant with pressures,
  superheat, capacity, power and COP, and a chart of the states of the air (outside, mixed, after
  the coil, supply, accommodation) with temperature, humidity, water content and enthalpy.
- **Connections to the plant.** Compressor and fan are consumers of the switchboard (the fan comes
  back by the sequential restart, the compressor is shed with the first non-essential group); the
  condenser heat goes to the LT cooling water; heating and humidifier add to the steam demand. The
  lumped feeder *Lighting & Accommodation* was reduced from 70 to 34 kW, so that the load at sea in
  temperate weather is as before (about 540 kW); it now rises in hot weather.
- **Seven alarms of the plant** (261 with the trip alarm of the fan): accommodation temperature
  high and low, humidity high, high pressure trip, low pressure cut-out, air flow, filter pressure
  drop. **Six malfunctions** (260 with the trip of the fan motor): refrigerant leak, condenser
  fouled, air filter choked, expansion valve not feeding, thermostat reading low, steam valve of the
  heating coil stuck open. **Six maintenance jobs**; the filter mats have a running-hour interval.
- **Exercise 28** *Air conditioning in hot weather*; **guided procedure** *Air conditioning plant:
  start on a hot day* with its situation set (16 procedures, 149 steps); **check-list 39**; three
  conditions in the exercise editor.
- Functional test **B-10** (33 tests); `tools/hvac.mjs` in `npm test` (humid air relations, heat and
  moisture balances, design day, tropics, winter, protection, malfunctions and repairs); browser
  test of the page.
- Snapshots and recordings of earlier releases load with the plant in service. Initial conditions
  were made again.

## 1.18.0 – 2026-12-09

Generator engines operated at the engine: local panels, start interlocks, exhaust temperature of
every cylinder.

- **Page *Generator engines (local)*** (42 pages). One panel per set: control position LOCAL /
  REMOTE, START, STOP, EMERGENCY STOP and RESET at the engine, starting air stop valve,
  pre-lubricating pump AUTO / OFF, a status line that names what blocks a start, the engine readings
  and a bar for the exhaust temperature after each of the seven cylinders with their mean.
- **Control position.** A set in LOCAL refuses start, stop and synchronising from the switchboard
  and is passed over by the power management – also in a black-out, when the next set is taken. In
  REMOTE the buttons at the engine do nothing except the emergency stop, which trips the engine and
  has to be reset. A set in LOCAL is listed among the items that prevent unattended operation.
- **Start interlocks.** Starting air valve at the engine shut: no start. Pre-lubricating pump off
  or no pressure: the start from the switchboard and by the power management is blocked (not on a
  dead switchboard, where the pump has no supply); the start at the engine is possible and is
  recorded as a start without pre-lubrication.
- **Exhaust temperature of the cylinders.** Each set has seven cylinder temperatures a few degrees
  apart. Alarm `DGn-EXH-DEV` with the maker's published set points: 50 °C from the average after
  one minute, 100 °C while the average is below 200 °C, held back for five minutes after a start
  (253 alarms).
- **Malfunction** *fuel valve of cylinder 3 dripping* for each set (253 malfunctions): that cylinder
  runs hot, the set burns up to 3 % more fuel. **Maintenance job** *change the fuel valve of
  cylinder 3* (1.5 h, set stopped, isolated and locked off) clears it.
- **Exercise 27** *Generator engines: local start after overhaul, exhaust temperature deviation*:
  a set left by the fitters in LOCAL with the air valve shut and the pre-lubricating pump off is
  prepared, started at the engine and handed over; the running set then develops the dripping fuel
  valve and has to be taken off the board, repaired under a permit and left as stand-by.
- **Guided procedure** *Generator engine: start at the engine after work and hand-over to the
  control room* with its situation set (15 procedures, 139 steps). **Check-list 38.** Two new
  conditions in the exercise editor; the condition "a stand-by generator available" no longer counts
  a set in LOCAL.
- Functional test **P-17** (32 tests); `tools/dglocal.mjs` in `npm test`; browser test of the page.
  `docs/reference-data.md`: published and simulated values for the cylinder temperatures and the
  pre-lubrication, with what is the simulator's own.
- Snapshots and recordings of earlier releases load as before: the sets come up in REMOTE with the
  air valves open and the pumps in AUTO. Initial conditions were made again.

## 1.17.0 – 2026-12-09

Propeller with the light-running margin recommended by the engine maker; start-up from cold without
a fuel temperature gradient alarm.

- **Propeller pitch.** With a clean hull at the loaded draught in calm water the propeller now
  absorbs 86 % of the rated power at the rated 120 r/min (before: 93 %): light-running margin 5.0 %
  (before 2.4 %; the maker recommends 4 to 7 %). Only the pitch was changed – hull resistance and
  propeller efficiency are as before, every ship speed belongs to 2.6 % more revolutions.
- **NAV. FULL is 115 r/min** (before 112): same service power (76 %) and same sea speed (14.7 kn) as
  before. The manoeuvring orders keep their revolutions and give 2.5 % less speed and 7 % less
  power. Initial conditions and the reference curves of the performance page were made again; the
  load diagram names the margin.
- **Start-up from cold: heavy fuel taken in at FULL.** The scripted start-up (initial conditions,
  functional test P-02) went from FULL to NAV. FULL with the fuel loop still on the diesel oil of the
  start, and the fuel temperature gradient alarm stood for some minutes on the way up. It now holds
  FULL until three quarters of the loop is heavy fuel and the viscosity controller has it (about 40
  minutes); the gradient stays below the alarm limit. The guided procedure *Manoeuvring and full
  away* has the same step and holds "no fuel temperature gradient alarm" as a condition (14
  procedures, 129 steps); exercise 4 has a hint on it. Its scoring is unchanged.
- `docs/reference-data.md`: section 8 on the propeller; the item is removed from the list of
  differences that remain. `tools/perfcheck.mjs` checks the margin (4 to 6 %).

## 1.16.0 – 2026-12-08

Guided procedures for routine operations, bunkering and two emergencies; the simulator as one file
that runs without a server.

- **Seven more guided procedures** (fourteen with 127 steps): starting the fresh water generator;
  scrubber and SCR before an emission control area; shaft generator and turbo generator at sea;
  bilge wells to the holding tank and the holding tank through the 15 ppm separator, with the Oil
  Record Book; bunkering heavy fuel oil; black-out at sea; scavenge fire.
- **Procedures that begin from a situation.** The button on the page of such a procedure loads the
  initial condition and sets the situation (water in the bilge wells, a bunker barge alongside, the
  running generator tripped with the others in manual, a fire in the scavenge space of unit 4). A
  trainee can so practise an emergency alone, as often as needed. The situation is noted in the
  event log.
- **Steps that a later step undoes** (a pump started and stopped again, the lever to STOP before the
  engine is restarted) stay ticked instead of being shown as "no longer met".
- **Scavenge fire in the engine model.** The fire now burns out by itself in the model, about three
  minutes after the fuel of the unit has been cut out with the engine below 50 r/min; while the unit
  fires or at higher speed it keeps burning. Before, only exercise 9 put the fire out; a fire set
  from the instructor station burned until the instructor removed it. Exercise 9 is scored as
  before.
- The procedure selected on the page stays selected when an initial condition is loaded.
- **Standalone file.** `npm run bundle` (`tools/bundle.mjs`) writes the whole simulator – program,
  style sheet, the five initial conditions – into one HTML file of about 1.2 MB that opens from disk
  by double-click, without a web server and without a network: for self-study on a trainee's own
  laptop. Same code as the served simulator, joined without other software; classroom network, watch
  teams and collected results are not in it (they need the relay). The trend recorder moved from the
  application shell to its own module so that the modules form no cycle. `npm test` verifies that the
  file can be built; the browser test builds it, opens it from disk, loads an initial condition and
  opens a second screen.
- Hand-written certification documents (compliance matrix, operation manual, software description)
  now have their release number stamped by `npm run docs`; they had stayed at 1.11.0.
- Functional test I-04 extended with the scavenge fire procedure; `tools/guided.mjs` carries out
  all fourteen procedures with the normal operator commands and checks two wrong ways of doing
  them; browser test extended.

## 1.15.0 – 2026-12-08

Guided procedures: the standard sequences of the plant as check-lists that are verified against the
plant itself.

- **Page *Guided procedures*** (Training): seven procedures with 68 steps – dead ship to electrical
  power, raising steam and heating the fuel, main engine auxiliaries and preheating, stand-by for
  departure, manoeuvring and full away, arrival and finished with engines, change-over from heavy
  fuel oil to diesel oil (with the cylinder oil).
- **Verified, not ticked by hand.** A step is ticked when the plant shows that it has been done; a
  step undone again is marked, and conditions to hold throughout (boiler water level, no temperature
  gradient alarm, every telegraph order answered) are shown as met or not met.
- **The next step stays in view.** While a procedure is followed a bar under the top bar shows the
  step that comes next and a button to the page it is carried out on. Nothing is operated for the
  trainee. A procedure followed is noted in the event log; scoring of exercises is unchanged.
- **Trainee workbook** (`docs/trainee-workbook.md`, generated by `tools/workbook.mjs` with the
  other documents): eight worksheets – readings at sea and their limits, propeller curve and fuel per
  mile, heat balance, cylinder oil feed rate, one generator or two, boiler water dosing, fuel
  change-over, slow steaming – each with a table to fill in on the simulator, calculations and
  questions, and a key for the instructor whose figures are produced by running the simulator.
- Instructor guide: section listing every procedure and step (generated). Functional test I-04
  (provided in addition to the standard), `tools/guided.mjs` in `npm test`: every step can be
  evaluated on every initial condition, names an existing page, and is met when the scripted
  watch-keeper has carried the procedure out with the normal controls.

## 1.14.0 – 2026-12-08

Cylinder lubrication after the rule the engine maker publishes, and the cylinder condition it decides.

- **Feed rate.** Feed rate = feed rate factor × sulphur content of the fuel, never below 0.6 g/kWh,
  factor adjustable 0.20 to 0.40 g/kWh per % sulphur (published range for a BN 100 oil), dosage
  proportional to the load and, below 25 % load, to the speed. The sulphur content is entered at the
  lubricator control from the bunker delivery note. Running-in setting 100 to 200 %. Before, the
  lubricators delivered 0.8 g/kWh plus a basic rate whatever the fuel.
- **Two cylinder oils.** Service tanks for BN 100 and BN 40 oil, each with filling and outlet valve;
  the oil in the line is used up before the other grade reaches the lubricators. With no outlet open
  the lubricators run dry: non-flow alarm and slow-down. New alarm for the level of tank 2.
- **Cylinder condition.** Residual base number and iron of the scavenge drain oil, found by a
  laboratory sample (new sample point). Too little alkali for the fuel sulphur: corrosive wear, iron
  rises, the liners suffer. Too much: deposit exposure. Cat fines, water carried over from the
  scavenge air cooler, cool jackets, liner and ring defects show in the same sample.
- **Malfunction** "cylinder lubricators deliver less than ordered": no alarm; found by comparing the
  flow meter with the order and by the drain oil; compensated with the running-in setting until the
  lubricators are overhauled (existing job).
- **Exercise 26** "Cylinder oil for the fuel in use", check-list 37, two conditions for the exercise
  editor, functional test B-09 (provided in addition to the standard), new test tool
  `tools/cyloil.mjs` (36 checks) in `npm test`, five checks in `tools/reference.mjs`.
- The chemistry of the drain oil (coefficients, limits) is the simulator's own and labelled as such
  in `docs/reference-data.md` section 7; only the dosage rule is taken from the publication.

## 1.13.0 – 2026-12-08

Purpose: bring the generator engines to the data published for an auxiliary engine of their size,
and extend the reference comparison to them.

| Action | Alteration achieved |
|---|---|
| Collected more public data | Project guide of the engine type used in the maker's calculation (same statements as the guide used before) and project guide of a medium-speed generating set of 994 kW at 720 r/min: consumption at part load, operating values at full load, set points of alarm and automatic stop. Sources in `docs/reference-data.md`, section 6 |
| Changed the consumption of the generator engines | Published curve (188 g/kWh from 75 to 100 % load, 195 at 50 %, 220 at 25 %, 13 kg/h at idle, at 42.7 MJ/kg, plus 2 % for engine-driven pumps) in place of a formula per electrical kWh. The consumption is now a quantity of heat: on heavy fuel oil the sets burn 5 % more mass than on diesel oil. At sea with one set on 544 kW: 112 kg/h (before 117 kg/h) |
| Changed the protection of the generator engines to the published set points | Lubricating oil pressure: alarm 3.0 bar (was 2.5), automatic stop 2.5 bar (was 1.5); cooling water outlet: alarm 90 °C (was 92), stop 95 °C (was 98); overspeed stop 825 r/min (was 828); new: lubricating oil temperature alarm 85 °C and stop 95 °C, charge air temperature alarm 65 °C. 249 alarm points |
| Changed the operating values of the generator engines | Lubricating oil 4.2 bar and 62 to 68 °C at the engine inlet, cooling water outlet 78 to 83 °C, exhaust after the cylinders 405 °C at full load (alarm 450 °C) in place of one exhaust temperature of 480 °C; added exhaust after the turbocharger, charge air pressure and temperature. Shown on the power page |
| Changed the heat of the generator engines to the cooling water | From the energy balance of each set (fuel heat less shaft power, exhaust gas and radiation): 344 kW at sea in place of 392 kW |
| Changed the starting air of the generator engines | 1.5 Nm³ per start as published (was 1.1 Nm³) |
| Extended the reference comparison | Section *generator engines* in `tools/reference.mjs`: consumption at five loads, values at full load against the published normal ranges, set points, protection acting in the plant at the published values; table in `docs/reference-data.md`. 63 checks in total |
| Regenerated initial conditions | All conditions with the new values of the generator engines |

## 1.12.0 – 2026-12-08

Purpose: check the main engine against data its maker publishes, and add what the comparison showed
to be missing – the matching of the turbocharger for part load, and the effect of humid air.

| Action | Alteration achieved |
|---|---|
| Collected the maker's public data | Engine programme, project guide of the engine type, and an engine data report from the maker's online calculation tool for an engine of the simulator's bore, stroke and rating (9 000 kW at 120 r/min, low-load tuning with exhaust gas bypass). Sources, figures used and the comparison are in `docs/reference-data.md`; the documents themselves are not part of the release |
| Added the reference comparison (`tools/reference.mjs`, part of `npm test`) | The plant is run at 25, 50, 75 and 100 % load on a propeller curve through the rating, at ISO, tropical and cold (10 °C) conditions; the cold figures were not used to set the model. Consumption, exhaust gas amount and temperature, air amount and the heat to jacket water and lubricating oil are checked against the maker's tolerances; scavenge pressure, scavenge temperature and air cooler heat against limits of the simulator's own; capacities of pumps, receivers, compressors and separators against the maker's list; steam from the exhaust gas boiler at full load against the maker's guidance figure; tank capacities. 55 checks. With `--write` the tool writes the comparison tables into `docs/reference-data.md` (part of `npm run docs`) |
| Re-tuned the main engine model | Consumption now has its minimum at 65 to 75 % load (176.6 / 170.5 / 174.2 / 183.8 g/kWh at 100 / 75 / 50 / 25 % load, reference fuel 42.7 MJ/kg) instead of falling to full load; exhaust temperature after the turbocharger falls to 75 % load and rises again to full load; heat to jacket water and lubricating oil follows the maker's figures within 7 %. Shop-trial reference table and all initial conditions regenerated |
| Added the exhaust gas bypass valve | Shut up to 78 % load, fully open at full load (7 % of the turbine area). Malfunctions *stuck shut* and *stuck open*, position deviation alarm, overhaul job with the engine stopped. Shown on the turbocharger page |
| Added humid air | Relative humidity of the outside air is a condition of the exercise (instructor page, exercise editor, classroom network). The water vapour is compressed with the air; what the cooled air cannot hold condenses in the scavenge air cooler, gives its heat to the cooling water and is drained from the water mist catcher: nothing in temperate air, 10 to 25 t a day in the tropics. Malfunction *drain blocked*: level alarm, water carried into the cylinders, liner temperatures up; drain cleared under a permit to work without stopping |
| Added alarms and slow-downs from the maker's list of channels | Lubricating oil inlet pressure low (slow-down), exhaust temperature deviation high (slow-down), exhaust temperature before the turbocharger high (slow-down), scavenge air temperature high (slow-down), turbocharger oil outlet temperature high (slow-down), turbocharger overspeed (alarm, then slow-down), mist catcher level, bypass valve position. Limits are typical values: the maker publishes the channels, not the settings. 243 alarm points |
| Changed the scavenge air cooler | Effectiveness falls with the square of the air flow; scavenge air temperature now within 2 °C of the maker's figures at all eight reference points |
| Changed the jacket water set point | 80 °C instead of 82 °C, the upper limit the project guide gives for the engine type |
| Changed the cylinder oil feed | 0.8 g/kWh plus a basic rate (0.9 g/kWh at sea), inside the maker's range for the fuel sulphur content |
| Added exercise 25 (tropical waters) | Humid air, blocked drain of the mist catcher, bypass valve sticking shut after the load is raised: clear the drain in time, find the fault from scavenge pressure and turbocharger speed, keep the load below 80 % until the valve is repaired |
| Added check-list 36 and model notes | Tropical waters: condensate, mist catcher, cooling water, bypass valve; notes on the bypass, humid air and the reference comparison |
| Extended the automatic tests | Functional test B-08; 10 more checks of malfunctions against the models; two more browser checks; `node tools/dnv.mjs --only=<test>` runs single functional tests |

What the comparison does not show: the maker's figures are calculated for a standard engine of the
type, not measured on a ship. The simulator remains a model of a typical plant; where a training
centre has the shop-trial and sea-trial reports of a reference ship, those take precedence. Known
difference: the air and exhaust gas amounts at 75 % load are 6 % below the maker's figures
(tolerance 5 %); `docs/reference-data.md` lists all differences.

## 1.11.0 – 2026-12-07

Purpose: make the record keeping of MARPOL Annex I part of the watch – the Oil Record Book is kept
by the trainee from the readings of the plant and checked against what the plant actually did.

| Action | Alteration achieved |
|---|---|
| Added the Oil Record Book model (`js/models/orb.js`) | The plant keeps its own record of the operations that have to be entered, found from flow counters: bilge wells to the holding tank, discharge overboard through the 15 ppm equipment, sludge burned in the incinerator, sludge delivered ashore, bunkering by grade, oil on deck, and a separator running above 15 ppm for a minute. Each operation has start and stop time, quantity, quantity retained in the tank and the ship's position by dead reckoning |
| Added the comparison of entries and operations | An entry agrees when the times are within ten minutes and the quantities within 10 % (or a small absolute amount); otherwise the comparison names what is wrong. Operations without an entry are missing, entries without an operation are false. Entries cannot be changed or removed: a wrong entry is struck through, stays legible and is written again |
| Added page *Oil Record Book* | Soundings and counters with ship's time and position; entry form by code letter and item number (C 11, C 12.1, C 12.3, D 15.1, D 15.3, F, G, H); the book with struck-through entries and CSV export; for the instructor and for self-study the comparison with the plant record |
| Added counters to the plant | Bilge pump to the holding tank, sludge pump to shore, bunkers received by grade |
| Changed exercise 13 (pollution prevention watch) | New objective: transfer of the wells, discharge overboard and incineration entered in the Oil Record Book with the right times and quantities, no wrong entry left standing |
| Changed exercise 14 (bunkering) | New objective: bunkering entered under code H with place, times, grade and tonnes |
| Added check-list 35 and a model note | What is entered under which code and how; how the plant finds the operations |
| Changed the debriefing report | Section *Oil Record Book*: every operation found by the plant with the entry made and the result, false entries, number of entries struck through |
| Extended the exercise editor | Three more plant conditions: book correct for every operation of the exercise, number of correct entries, sludge tank inventory entered with the right sounding (74 conditions) |
| Changed the classroom network | Team stations sign entries through the book; the plant record and the entries themselves cannot be set from another station |
| Extended the automatic tests | `tools/orb.mjs` (34 checks: every kind of operation at sea and in port, positions, interruptions, midnight, missing, wrong and false entries, striking through, malformed requests, older snapshots); functional test B-07; test I-03 with the record book entry; two more browser checks and the new page |
| Regenerated initial conditions | All conditions with an empty book; older snapshots get one when loaded |

Code letters and item numbers follow the list of items of the Oil Record Book, Part I. The book of
the simulator covers the operations its plant can perform; it is a training aid, not the official
form of a flag administration.

## 1.10.0 – 2026-12-07

Purpose: add the part of the watch that no instrument shows – the condition of boiler water,
cooling water, system oil and fuel, found by sampling and testing and kept right by dosing,
blowing down and the setting of the purifiers.

| Action | Alteration achieved |
|---|---|
| Added the water and oil condition model (`js/models/chem.js`) | Boiler water by mass balance: chlorides, P-alkalinity and phosphate stay behind when the water evaporates and leave only with the blow-down. Oxygen of the feed follows the hotwell temperature; the scavenger is dosed with the feed by a pump with adjustable stroke and its reserve decays. Nitrite, chlorides and pH of the jacket and LT cooling water with dilution by make-up and consumption by combustion gas. Insolubles of the system oil as a balance of the residues from the engine and the removal by the purifier |
| Added malfunction *Dump condenser tube leaking* and alarm BLR-SAL | Sea water enters the condensate: the salinometer of the hotwell alarms within minutes, the boiler chlorides rise, the hardness uses up phosphate and alkalinity; with the phosphate gone scale forms and lowers the heat transfer of the boiler; very high salt content gives foaming and an unsteady level. Two repair jobs: plugging the tube (steam dump shut; the sea water side is shut for the work) and cleaning the water side of the boiler |
| Changed the steam plant | Blow-down valve (up to 1.1 t/h) and hotwell drain with their flows on the mimic, condensate salinity instrument |
| Added cat fines to the fuel model | Aluminium + silicon carried from the bunker delivery through bunker, settling and service tanks to the engine. The purifiers let 30 % through at full throughput and 11 % at the lowest, more with cold oil; the throughput is set on the fuel transfer mimic. Above 15 mg/kg at the engine the fuel pumps and, more slowly, the liners wear. Malfunction *Cat fines stirred up in the settling tank* |
| Added page *Water treatment & laboratory* | Eight sample points (boiler water, condensate, jacket and LT cooling water, system oil, fuel in the settling tank, after the purifiers and in the service tank). A test takes three minutes and returns the values with the reading error and resolution of a shipboard test kit against the recommended limits; one sample at a time. Dosing of alkalinity and phosphate product, scavenger pump stroke, blow-down valve, inhibitor for both cooling circuits, test log with CSV export |
| Added exercise 23 | Boiler water: sea water in the condensate. Find the source by testing, report it, shut the steam dump and have the tube plugged under a permit, flush the hotwell, blow down and dose until the boiler water is in range, and prove it with a test |
| Added exercise 24 | Fuel cleanliness: the shore analysis shows cat fines above the specification. Test what is in the tanks and what the purifiers let through, change the engine over to diesel oil without thermal shock, run both purifiers in parallel at reduced throughput and prove the result with a sample after the purifiers |
| Added check-list 34 and a model note | Sampling, testing and dosing routine; what each result means and what to do about it |
| Changed the debriefing report | Section *Laboratory tests and treatment*: every test of the exercise with the results outside the limits named, chemicals used, quantity blown down |
| Extended the exercise editor | Seven more plant conditions: a named sample tested, boiler water in range, boiler and condensate chlorides, cooling water in range, cat fines at the engine, insolubles of the system oil (71 conditions) |
| Extended the automatic tests | `tools/chem.mjs` (57 checks: chloride balance, blow-down, dosing, contamination and repair, scale, oxygen and scavenger, cooling water, insolubles, purifier efficiency against throughput and temperature, wear, laboratory timing, error and resolution, older snapshots, idle trainee); functional test B-06; two more browser checks and the new page |
| Regenerated initial conditions | All conditions with treated boiler and cooling water and clean fuel; older snapshots are completed when loaded |

Limits and reaction quantities are typical values for a low-pressure auxiliary boiler, nitrite
treated cooling water and a two-stroke engine on residual fuel. They are not the figures of a
particular chemical supplier or engine builder, whose instructions apply on board. Scale and wear
by abrasive fuel develop within hours instead of weeks.

## 1.9.0 – 2026-12-07

Purpose: let the trainee do what an engineer does after the diagnosis – isolate the machine safely,
have it repaired and bring it back into service – and give the plant the maintenance records of a
ship in service: running hours and planned work that falls due.

| Action | Alteration achieved |
|---|---|
| Added the maintenance model (`js/models/maint.js`) | Running hours counter for the main engine, the generators, boiler, inert gas generator, incinerator and each of the 70 electric drives, started from the records of a ship five years in service. 179 jobs: planned work with an interval in running hours (hours left, due, overdue) and repairs done on condition |
| Added the permit to work | Every job has its conditions, tested against the plant: machine stopped, isolated and locked off, valves shut, main engine stopped with the shaft at rest, turning gear engaged and starting air shut, crankcase cooled down for 20 minutes, controller in manual. Work starts only with all conditions fulfilled; a condition broken while people are working withdraws the crew and is recorded as a broken permit |
| Added repair work | A job is so many hours of work for one of two working parties, on a time scale set by the instructor (six times faster than real time unless changed). Finished work removes the malfunctions it covers – 221 of the 244 in the library – completely for an overhaul, in part for cleaning in service (compressor and turbine washing, back-flushing of the coolers); two units that share a defect take half each. Work on the wrong machine finds nothing |
| Added page *Maintenance & running hours* | Job list with filter by system and state, the permit of the selected job with its conditions ticked live and lock-off buttons, work in progress with the time left, the work record with what was found, running hours of all machines |
| Changed the motor panel | Each starter has its isolator with padlock on its own panel and shows the running hours; the lock cannot be removed while a working party is on the machine |
| Changed the turning gear | It cannot be engaged while the shaft is turning: after stopping at sea the propeller keeps the shaft turning for several minutes |
| Corrected the turbocharger compressor | A fouled compressor now loses efficiency as well as pressure ratio: lower scavenge air pressure, less air, higher exhaust temperatures (it only ran faster before). Washing in service recovers part of it |
| Added exercise 22 | Stop at sea for repairs: a dripping fuel valve is found from the cylinder readings and reported, the bridge stops the ship, the engine is secured, the fuel valves are changed under a permit, overdue planned work is done with the second working party during the stop, everything is returned to service and the passage resumed |
| Changed the fault reports | A defect that has been repaired still counts as a correct diagnosis when it is reported afterwards |
| Changed the debriefing report | Section *Maintenance and repairs*: every job of the exercise with its result and what was found, broken permits marked |
| Extended the exercise editor | Five more plant conditions: a named job completed, number of jobs completed, no permit broken, no planned work overdue, no work in progress (64 conditions) |
| Extended the automatic tests | `tools/maint.mjs` (52 checks: job list and permits in every initial condition, running hours, refusal, time scale, broken permit, effect of the repair on the plant, partial cleaning, shared defects, working parties, lock-off, securing and return to service of the main engine, snapshots); functional test B-05; four more browser checks |
| Regenerated initial conditions | All conditions with the same maintenance records; older snapshots get them when loaded |
| Added operating procedures | Check-list 33 (permit to work: isolation, repair and return to service) and the model note on maintenance |

## 1.8.0 – 2026-12-07

Purpose: give the engineers the view of the whole voyage that a ship energy efficiency management
plan asks for – what every consumer burns, what a mile costs in fuel and carbon dioxide, whether
hull and propeller are in order, what trim and speed do to it – and an exercise on running a
passage economically.

| Action | Alteration achieved |
|---|---|
| Added the voyage and energy model (`js/models/voyage.js`) | Fuel is counted where it is burned: main engine (the blend at the engine), diesel generators, boiler, inert gas generator, incinerator and emergency generator, by grade. Carbon dioxide follows with 3.114 t per t of heavy fuel oil and 3.206 t per t of diesel oil. Passage counters for time, distance, revolutions, fuel, carbon dioxide, shaft and electrical energy |
| Added carbon intensity indicators | EEOI (CO2 per tonne of cargo and mile) and the attained carbon intensity of a tanker (AER, CO2 per deadweight tonne and mile), now and for the passage, against the required CII of a selectable year 2023 to 2030 (reference line 5247 x DWT^-0.610, reduction factors 5 to 21.5 %) with the rating A to E at 0.82, 0.93, 1.08 and 1.28 of the required value. The page states that a real rating covers a calendar year with ballast passages and port stays |
| Added trim to the hull resistance | Every draught has a best trim (0.1 m by the head loaded, 0.9 m by the stern in ballast); resistance rises by 2 % per metre squared away from it, limited to 15 %. The loaded initial conditions are at their best trim and are unchanged by this |
| Added the clean-ship reference | Speed and power curve of the clean hull in calm water at the present draught, from the steady state of the hull and propeller equations. Power excess and speed loss are evaluated at steady speed (less than 0.01 kn per minute) and held otherwise |
| Added page *Voyage & energy efficiency* | Consumption by consumer and grade, carbon dioxide, fuel per mile, fuel cost at adjustable bunker prices, heat balance of the main engine, efficiency of the whole plant; carbon intensity scale with rating; passage counters and tank contents; just-in-time arrival; speed and power graph against the clean ship; draught, trim, best trim and what the present trim costs |
| Added just-in-time arrival | With the distance to go and the required time of arrival the page shows the speed needed, about the revolutions for it, how early or late the ship is at the present speed and the fuel for the rest of the passage at both speeds |
| Added voyage reports | Departure, noon and arrival reports with period, distance, mean speed, revolutions and slip, fuel by consumer and grade, carbon dioxide, specific consumption, carbon intensity and rating of the period, tank contents, draught and trim. Automatic noon report at 12:00 on passage, page *Voyage reports* with CSV export. The sea condition starts with its departure report |
| Added exercise 21 | Economical passage: just-in-time speed, trim and hull performance - consumption on record before and after, speed for the booked arrival, shaft generator instead of the diesel generator, trim corrected with treated ballast, fouled hull recognised from power excess and slip, speed corrected when the weather changes |
| Corrected the fuel tanks | Heated fuel expands in its tank (the sounding rises, the mass stays), the purifier feed heater and the overflow of the service tank conserve mass and heat. Fuel counted at the consumers now agrees with the fall of the tank contents within 1 % |
| Changed the debriefing report | Section *Fuel and voyage*: distance, speed, slip, fuel by grade and consumer, carbon dioxide, fuel per mile, carbon intensity of the passage and the voyage reports taken during the exercise |
| Extended the trend recorder | Four more signals: fuel of all consumers, carbon dioxide, fuel per mile, power above the clean ship |
| Extended the exercise editor | Five more plant conditions: trim within a margin of the best trim, arrival within a margin of the booked time, fuel per mile, carbon intensity against the required value, voyage reports on record (59 conditions) |
| Corrected the performance page | The deviation figures are coloured by their tolerance as the bars are |
| Extended the automatic tests | `tools/voyage.mjs` (46 checks: required CII and ratings, fuel account against the tanks, grades, clean-ship reference, slow steaming, shaft generator, fouled hull and rough propeller, trim, reports, passage plan, older snapshots) is part of `npm test`. Functional test B-04; expert play for exercise 21; browser checks for the two pages and a report from a team station |
| Regenerated initial conditions | All conditions with the passage counters at zero; older snapshots get their voyage account when loaded |
| Added operating procedures | Check-list 32 (economical passage: speed, generators, trim and the voyage reports) and the model note on voyage and energy efficiency |

## 1.7.0 – 2026-12-07

Purpose: take the step from a trainer on one screen towards the arrangement of a simulator room – a
station with several screens, several stations operating one plant as a watch team, and a bridge at
the other end of the telegraph. The fallback of the remote control, manoeuvring at the local stand,
became a full exercise at the same time.

| Action | Alteration achieved |
|---|---|
| Added further screens of a station | The ⧉ button of the top bar opens the current page in a further window that shows and operates the same plant, for a second or third monitor. The first window runs the plant, the others follow it five times a second. The N key hides the page list. A tag next to the title names the plant a window shows |
| Added watch team | A station opens its plant for a team with a team code (Classroom network page); other stations join with a role - control room, engine room, switchboard, bridge or observer - and all operate one plant. Their own plant is kept and returns when they leave. Freeze, time factor, initial conditions and exercises stay with the plant station and the instructor, malfunctions and environment with the instructor; an observer cannot operate. The plant station lists and removes members. A station that loses the connection connects again by itself |
| Added live instructor access | LIVE in the station list of the classroom joins the plant of a trainee station with the instructor PIN: the instructor sees it running and works on it with all functions, instead of fetching a copy |
| Added page *Navigation bridge* | Bridge end of the plant for the instructor or the bridge station of a team: telegraph handle with the reply of the engineers, sub-telegraph (stand by, full away, finished with engines), bridge panel of the remote control with control position, request for bridge control, emergency stop, slow-down cancel and cancel limiters, shaft speed, speed log, steering stand with hand steering and autopilot, calls to the engine room and the group alarm panel (35 pages) |
| Added wrong-way alarm | Engine, lever of the control room or reversing lever of the local stand opposite to the telegraph order: at once after a wrong lever movement or start, after 10 s if an order to reverse has not been followed. Shown on the bridge, in the control room and at the local stand |
| Added barred speed range alarm | Running between 52 and 60 rpm for 30 s. The governor passes the range by itself; at the local stand it is the engineer who must |
| Changed telegraph at the local stand | The local stand has an emergency telegraph repeater and speed indication; in local control the order is answered with the telegraph as in the control room, and an unanswered order alarms there too |
| Added malfunctions | Remote control system failure (levers on the bridge and in the control room dead, the engine keeps its speed, start blocked) and governor hunting (fuel index and speed swing with a period of 6 s, steady at the local stand); 244 malfunctions (was 242), 233 alarm points (was 231) |
| Changed the remote control failure alarm | The alarm stands until the remote control is repaired (it used to clear when local control was selected), and the change back to the control room or the bridge is refused while it stands. At the local stand the list of start interlocks shows only what applies there |
| Added exercise 20 | Remote control failure: manoeuvring from the local control stand - bumpless take-over of the running engine, dead slow by hand, stop, start astern and ahead on air, passing the barred range, change back to the control room |
| Changed the stand-by condition | The exhaust gas scrubber is in service before departure, as the fuel requires. Starting the engine on the stand-by condition no longer raises the SO2 alarm |
| Changed the simulation clock | The plant is stepped from a background timer, so that it keeps real time while its window is covered by another one or minimised; a hidden window does not redraw |
| Recorded further panel actions | Engine log book readings, environment settings and the manual output of controllers pass through the recorded command path, which also carries them from further screens and team stations to the plant |
| Named the station in the event log | Actions taken on a station of a watch team are marked with its role in the alarm and event log |
| Extended the classroom relay | `tools/serve.mjs` streams the plant of a station to the members of its team and passes their commands back in order. Publishing needs the key of the plant, joining the team code or the instructor PIN, commands the token given at joining. A frame is about 3.4 kB (changed values only, complete after a lost frame) |
| Extended the exercise editor | Two more plant conditions: telegraph order answered, no wrong way (54 conditions) |
| Extended the automatic tests | `tools/link.mjs` (39 checks: frames, lost frame repair, commands, rights of the roles) and `tools/team.mjs` (32 checks of the relay: codes, keys, tokens, order of commands, removal, closing) are part of `npm test`. Functional test P-16 for the remote control failure, local manoeuvring and the two new alarms (24 tests). The browser test covers a second screen and a watch team with engine room and bridge station |
| Regenerated initial conditions | Stand-by and sea conditions with the changes above; older snapshots are upgraded when loaded |
| Added operating procedures | Check-list 13 (local control of the main engine) rewritten; new check-lists 30 (several screens and watch team) and 31 (bridge and engine room: telegraph, control position and wrong way) |

## 1.6.0 – 2026-12-07

Purpose: give the electrical side of the plant the depth of the mechanical side – insulation and
earth faults, protection that can be set and tested, the 24 V DC supply – and add the routine tests
an engineer or electro-technical officer carries out on alarm and safety systems. The automatic test
programme was made strict at the same time.

| Action | Alteration achieved |
|---|---|
| Added insulation monitoring | Unearthed 450 V and 220 V systems, each with insulation monitor and three earth lamps, and a 24 V DC earth fault monitor. Every motor, feeder, lighting panel and generator winding has an insulation resistance that halves for every 10 °C; an earth fault shows only while its circuit is connected to the bars. Feeder and lighting panel breakers can be opened to trace a fault |
| Added insulation tester | 500 V tester for any circuit, one-minute reading with charge absorption, record of readings with winding temperature. A test on a circuit that is live or not locked off is refused and recorded as unsafe. Motors and generators can be isolated and locked off (an isolated motor does not start, also not as stand-by unit or in the restart sequence). A generator tested with its AVR connected loses the AVR; a spare takes 30 minutes to fit |
| Added protection settings and relay test | Overcurrent (inverse-time and short-time element), reverse power, under-voltage and under-frequency of every generator breaker and the preferential trip have adjustable settings. Secondary injection test with the breaker in the TEST position: expected against measured trip time, test record |
| Changed diesel generator losses | A set without fuel takes 12 % of its rating from the bars (was 5 %), as a real diesel does, so that the reverse power relay set at 8 % trips a motoring set. The fuel rack indication is scaled so that 100 % is rated load |
| Added 24 V DC supply | Battery for 30 minutes with charger from the emergency switchboard: voltage, charger and battery current, supply test with record. With a flat battery the remote control of the main engine and the power management are dead: the engine keeps its speed and is controlled from the local stand (new alarm) |
| Added synchronising lamps | Three lamps (one dark, two bright) beside the synchroscope, to be used when the synchroscope is defective (new malfunction); power factor shown as lagging, leading or reverse power; four-quadrant power factor meter |
| Added alarm channel test | Any alarm channel can be tested from the alarm page: alarm, horn and engineer call are proved; the slow-down or shut-down of the channel stays blocked |
| Added inert gas alarm tests and analyser calibration | Test switches for high oxygen, low and high deck pressure, deck seal level, gas temperature and sea water pressure, each with its real action; oxygen analyser with sample, zero and span gas and span adjustment; malfunction "analyser reads low" |
| Added exercise 19 | Earth fault tracing and protection tests |
| Added page, alarms, malfunctions | Page *Insulation & protection* (34 pages); 231 alarm points (was 226); 242 malfunctions (was 227); 52 library conditions for the exercise editor (was 40) |
| Recorded all panel actions | Governor and voltage trim, generator start priority, helm, local steering, reset of the quick-closing valves and the emergency stop of the fuel pumps now pass through the recorded command path: the replay reproduces them exactly and the plant cannot be changed while a recording is shown |
| Made the automatic tests strict | `tools/coldstart.mjs`, `tools/transients.mjs`, `tools/scenarios.mjs` and `tools/faults-cond.mjs` printed their findings without ever failing `npm test`. They now check every stage (15 checks in the cold start, 15 in the transients, the idle score of every exercise) and end with an error if one fails. New `tools/electrical.mjs` with 52 checks of insulation, tester, relays, 24 V DC and the test facilities; functional test P-15 added to the certification test programme (23 tests) |
| Regenerated initial conditions | New parts of the plant state (insulation, relay settings, 24 V DC, test records); older snapshots are upgraded when loaded |
| Added operating procedures | Check-lists 25 to 29 on the Procedures page: tracing an earth fault, insulation test, relay tests, synchronising with lamps, routine tests of alarm channels, 24 V DC supply and inert gas alarms |

## 1.5.0 – 2026-12-07

Purpose: let the trainee meet two situations of a tanker engineer that the plant did not have – the
engine in a seaway, and a cargo discharge with the inert gas plant and its demand on the power plant.

| Action | Alteration achieved |
|---|---|
| Added sea state on the propeller | Thrust and torque swing with the period of encounter (7–11 s, two components); in heavy weather the propeller emerges when the stern lifts, earlier at light draught, and races. The governor copes at reduced speed; at full speed in heavy weather the overspeed shut-down can be reached. The overview shows pitching and racing |
| Added inert gas plant | Oil-fired inert gas generator (two combustion air blowers, fuel pump, burner sequence with purge and flame supervision, capacity and fuel / air ratio trim), scrubbing tower with sea water pump, oxygen content from the air excess, automatic venting above 5 % oxygen, deck main pressure controller, deck water seal with pump and emergency supply from the fire main, deck isolating valve, shut-downs with reset |
| Added cargo tank atmosphere and cargo discharge | Tank pressure and oxygen from volume and mixing balances with leakage and pressure / vacuum valves; discharge rate set by the cargo control room (instructor), two hydraulic power packs of 280 kW; cargo pumps stopped at low-low tank pressure; draught follows the cargo on board |
| Added exercise 18 | Cargo discharge: power and inert gas |
| Added page, alarms, malfunctions, motors | Page *Inert gas & cargo discharge* (33 pages); 226 alarm points (was 210); 227 malfunctions (was 215); 70 motor starters (was 63); 40 library conditions for the exercise editor (was 36) |
| Changed dial labels | The names of the small dials on the control console no longer overlap the scale; units moved to the reading |
| Extended automatic tests | `tools/faults-cond.mjs`: inert gas operation, protections and every inert gas malfunction; shaft speed in calm, rough and heavy sea, speed loss |
| Regenerated initial conditions | The deck water seal pump runs whenever the switchboard is live; older snapshots are upgraded when loaded |
| Added operating procedures | Check-lists 23 (inert gas and cargo discharge) and 24 (heavy weather) on the Procedures page |

## 1.4.0 – 2026-12-04

Purpose: bring the behaviour of the main engine closer to a real engine of its size, after an audit
of the model against published two-stroke engine data, and give the trainee the tools an engineer
uses to judge engine condition.

| Action | Alteration achieved |
|---|---|
| Recalibrated main engine and turbocharger | At 120 rpm: scavenge pressure 2.4 bar (was 2.1), compression / maximum pressure 124 / 150 bar (was 103 / 133), exhaust gas amount 8.0 kg/kWh (was 6.1), temperature after turbocharger 243 °C (was 291 °C), efficiency 49.7 %; heat balance now cooler 15 %, jacket water 5 %, lubricating oil 4 % of the fuel heat |
| Adjusted dependent systems | Exhaust gas economiser sized for the cooler exhaust, scavenge air limiter of the governor, exhaust back pressure and scrubber gas flow constants; initial conditions regenerated |
| Added cylinder-to-cylinder differences | Each cylinder has its own small fixed offset in fuel, compression and exhaust temperature, as on a real engine; a worn injector now also raises that cylinder's exhaust temperature by after-burning |
| Added page *Load diagram & performance* | Engine load diagram with the live operating point and track; table of eleven readings against the shop-trial reference at equal power with deviations and guidance for diagnosis |
| Added reference curves and checks | `tools/shoptest.mjs --write` stores the shop-trial curves; `tools/perfcheck.mjs` (in `npm test`) checks the engine against typical figures and the direction of deviations with a fouled turbine and worn rings |
| Page address | Typing or opening a page address (`#perf`, …) now changes the page without reloading |

## 1.3.0 – 2026-12-04

Purpose: let the training centre set up its own exercises and scoring (DNV-ST-0033 [2.2.1.5]).

| Action | Alteration achieved |
|---|---|
| Added exercise editor | Instructor page to build exercises from initial condition, timed events and objectives chosen from a library of 36 plant conditions; saved on the PC, exchanged as files, started locally or on trainee stations |
| Added definition handling in the kernel | Definitions are validated and compiled to the built-in exercise structure and stored in the plant state, so snapshots, recordings and the classroom network carry them |
| Added automatic tests | `tools/custom.mjs`: library conditions on all initial conditions, scoring, snapshot and replay, rejection of malformed definitions |
| Hardened classroom commands | Malfunction identifiers from the network are checked against the library's own entries only |

## 1.2.0 – 2026-12-04

Purpose: close the remaining plant item of DNV-ST-0033 Table 4-3 (systems for NOx and SOx
reduction) and add watch-keeping functions.

| Action | Alteration achieved |
|---|---|
| Added emission model and monitoring | CO₂, SO₂, SO₂/CO₂ ratio and NOx of the main engine from fuel blend, load and combustion; sea areas (open sea, emission control area, NOx Tier III area) set by the instructor |
| Added SOx scrubber | Two wash water pumps, open loop with discharge monitoring (pH, PAH, turbidity), closed loop with process tank, alkali dosing and bleed-off holding tank; by-pass damper; back pressure on the engine; dry-running trip |
| Added SCR reactor | Reactor before the turbocharger with warm-up, urea dosing unit with NOx control, ammonia slip, catalyst fouling and soot blowing |
| Changed fuel grade | Heavy fuel is now high-sulphur fuel (2.7 % S) used with the scrubber; distillate 0.08 % S |
| Added watch-keeping functions | Dead-man alarm with pre-warning; unattended-machinery mode with readiness check, engineer call after three minutes and automatic dead-man start |
| Added exercise 17 | Entering an emission control area |
| Added page, alarms, malfunctions, motors | Page *Exhaust gas cleaning* (30 pages); 210 alarm points (was 191); 215 malfunctions (was 205); 63 motor starters (was 59) |
| Extended functional test programme | Tests P-13 (exhaust gas cleaning) and P-14 (UMS and dead-man alarm): 22 tests |
| Regenerated initial conditions | At sea the scrubber is in service on one pump; older snapshots are upgraded when loaded |

## 1.1.0 – 2026-12-04

Purpose: bring the simulator to the requirements of DNV-ST-0033 (April 2025) for machinery
operation class C and D.

| Action | Alteration achieved |
|---|---|
| Added shaft generator with frequency converter | 800 kW power take-off on the main engine; parallel and stand-alone operation; shaft load on the engine; trips on low shaft speed, overload and converter fault |
| Added turbo generator | 300 kW condensing turbine on the economiser steam; vacuum, warm-up, roll-up, pressure or load control, trips |
| Extended power management | Load-sharing modes symmetric (constant frequency), asymmetric and droop; shaft generator included in capacity, preferential trip and stand-by start logic |
| Added ballast system with water treatment | Six tanks, two pumps, filter with back-flush, UV reactor, by-pass accounting; draught, trim and heel; hull resistance varies with draught |
| Added bunkering system | Manifold, grade, delivery rate, tank valves, line pressure, overflow tank, spill |
| Added deck machinery hydraulics and water mist pump | Power pack for mooring and anchoring; mist pump as a switchboard consumer |
| Added ice loading | Ice concentration set by the instructor; hull resistance and indicated ice pressure |
| Added controller tuning | Gain and integral-time factors on every controller faceplate |
| Added exercise recorder and replay | Key frames and action journal; replay ¼× to 30×; restart from replay position; recording files |
| Added result collection and communication | Result records stored on the server with CSV export; two-way text channel between instructor and stations |
| Added trainee kiosk mode and panel dimmer | `?kiosk=1`; dimming 20–100 % |
| Added exercises 14, 15, 16 | Bunkering, ballasting through the treatment plant, shaft and turbo generator operation |
| Added alarms and malfunctions | 191 alarm points (was 165), 205 malfunctions (was 189), 59 motor starters (was 51) |
| Added certification documentation and functional test programme | `docs/dnv-st-0033/`, `tools/dnv.mjs` (20 tests), `tools/docs.mjs`, `tools/replay.mjs` |
| Corrected `tools/serve.mjs` | Port given on the command line was ignored when no PIN was set |
| Hardened `set` command | Rejects object-prototype paths |
| Regenerated initial conditions | All five conditions include the new systems; older snapshots are upgraded when loaded |

## 1.0.0 – 2026

First complete release: main engine with remote control, electrical plant with three diesel
generators and emergency generator, cooling, lubrication, fuel, compressed air, steam, bilge and
oily water separator, sewage plant, incinerator, steering gear, refrigeration, fire systems; 165
alarms, 189 malfunctions, 13 exercises, five initial conditions, classroom network, instructor
guide, automatic verification.
