# Operation Manual

*Engine Room Simulator 1.92.0. Document required by DNV-ST-0033 [1.8.2.6] and [2.2.1.3], for regular
use at the simulator centre. The plant procedures for the trainee are on the* Procedures & model
*page of every station; exercises, malfunctions and alarms are listed in* `../instructor-guide.md`.

## 1. Installation

1. Install Node.js 18 or later on the PC that will be the server (usually the instructor PC).
2. Copy the simulator folder to that PC. No installer, database or internet connection is needed.
3. Check the installation: `npm test` in the simulator folder must end without an error.
4. Trainee PCs need only a current Chrome, Edge or Firefox.

## 2. Daily start-up (baseline starting point)

| Step | Action | Normal indication |
|---|---|---|
| 1 | On the server: `node tools/serve.mjs 8080 --pin <PIN of the day>`; add `--data <folder>` to keep results and training data in another folder than `results/` | The server prints its address, the addresses for the trainee stations, the folder of the data, and "instructor PIN is set" |
| 2 | Instructor PC: open `http://localhost:8080/`, page *Classroom network*, enter the PIN | Instructor station appears in the navigation |
| 3 | Trainee PCs: open `http://<server>:8080/?kiosk=1` (section 3) and mark the trainees on the page *Programmes & records* (the names of the group that is open; other names can be typed in). The name of the station itself is on *Classroom network* | The station appears in the instructor's station table within a few seconds |
| 3a | Voice between stations, if wanted: start the server with `--https` as well (`node tools/serve.mjs 8080 --pin <PIN> --https`) and open the stations at `https://<server>:8081/`. The first time each browser warns that it does not know the certificate: compare its fingerprint with the one the server prints, then continue. Plug in the headsets | The server prints the second address and the fingerprint; ☎ opens the telephone, the first call to a manned station asks for the microphone |
| 3b | Before the first lesson in a room, and after a change of its network: `node tools/load.mjs <number of stations> http://<server>:8080 --pin <PIN>` from a trainee PC (with Node.js) or from any other computer in the network | Every line says "ok"; the slowest answers are printed. Nothing is written into the results |
| 4 | Sound: click the loudspeaker button once on each station; set the volume. Spoken messages: click the button with the speaking head; it needs an English voice installed in the operating system | Machinery sound; horn on the first alarm; the test sentence is spoken |
| 5 | Check the release number on the *Session & exercises* page | The same on all stations, as in the change-log |

A station that has just been opened shows the initial condition **Cold ship** of MT TRAINING STAR: everything stopped,
emergency generator on automatic, no alarms acknowledged. This is the baseline. Each exercise loads
its own initial condition.

**Two ships.** The page *Session & exercises* lists the initial conditions and the exercises of each ship under its name: MT TRAINING STAR with the two-stroke engine, MT TRAINING MOON with two medium-speed engines and a controllable-pitch propeller. The ship
changes with the initial condition; there is no other switch. The list of pages, the alarm list, the malfunctions and the check-lists are then those of that ship. Exercises 99 to 106 and all guided procedures whose title begins with "Medium-speed ship" belong to
MT TRAINING MOON, all others to MT TRAINING STAR. Malfunctions of the other ship are refused with the words "not fitted on this ship". The walk through the engine room with the round, and the examination, exist for MT TRAINING STAR only.

**Shut-down.** Save the results (section 5), close the browsers, stop the server with Ctrl+C. Nothing
else needs to be saved; every start is from the baseline.

## 3. Trainee stations in kiosk mode

The address ending `?kiosk=1` makes the simulator run full screen without instructor functions and
blocks the browser's own short-cuts (reload, print, save, open, new tab, close tab, developer tools)
and the context menu. A web page cannot block the keys of the operating system. For examinations and
wherever the standard's restrictions on screen-based instruments are to be met in full, start the
browser itself in kiosk mode:

```bash
chrome --kiosk --incognito "http://<server>:8080/?kiosk=1"
```

```bash
msedge --kiosk "http://<server>:8080/?kiosk=1" --edge-kiosk-type=fullscreen
```

On Windows, *Assigned access* (Settings → Accounts → Other users → Set up a kiosk) with Edge and this
address gives a locked single-application station on which Alt+Tab, Ctrl+Esc, Alt+F4 and the task
manager are not available to the trainee. Use a separate trainee account without rights to the
simulator folder.

## 4. Running an exercise

**Instructor-led.** *Programmes & records* → the session of the day → ALL STATIONS, or *Classroom network* → select the stations → choose the exercise → START (AS ASSESSMENT without hints). Every
selected station loads the initial condition and shows the briefing. During the run:

| To | Use |
|---|---|
| Halt and continue all or some stations | FREEZE / RUN |
| Run slow processes faster | Time factor 1× … 60× |
| Play the bridge | Telegraph orders and messages from *Classroom network* or *Instructor station*. The *Navigation bridge* page is the bridge end of one plant: telegraph handle with the reply of the engineers, stand by / full away / finished with engines, request for bridge control, emergency stop and cancel functions, steering stand, calls. In a watch team a trainee station can take the bridge role |
| Talk with trainees | Communication panel (text). By voice: LIVE at the station in the table, then ☎: take over the bridge, the chief engineer or another station ("I am at …") and call the control room, or answer when it calls. While a person is at a station the simulator does not answer for it. When two trainees speak with each other, the bar shows it and LISTEN lets you hear both; they see THE INSTRUCTOR LISTENS |
| Introduce a malfunction | *Instructor station*: find it in the library, set the severity, switch it ON or arm it with a delay; or send it to selected stations from *Classroom network*. Under each name stand the signs measured at sea or in port when nothing is done against it; the list can be narrowed to malfunctions with an early alarm, a late one, none at all, or with a slow-down, shut-down or black-out |
| Give a watch with a surprise | *Classroom network*, card *Watch drill*: level, machinery, ship with its condition, and number. START gives all selected stations the same drill, EACH ANOTHER NUMBER every station its own. SHOW THE SOLUTION lists the malfunctions with their times, signs and repairs. A trainee alone starts one from *Session & exercises* |
| Change sea or air temperature, humidity of the air, weather, ice, hotel load, sea area (emission limits) | *Instructor station*, Environment. Humid air above about 30 °C gives condensate in the scavenge air cooler (turbocharger page). Weather above about 0.6 is heavy weather: the propeller load swings and at full speed the engine races – agree a reduced speed as the bridge |
| Play the cargo control room | *Instructor station*, Cargo control room: ask for a discharge rate (0 – 2800 m³/h). The trainee must have power, inert gas and the cargo power packs ready; the request is also a programme event of the exercise editor (cargo discharge rate) |
| Have routine electrical tests carried out | The trainee uses the *Insulation & protection* page (insulation tester, relay test set, battery supply test), the alarm channel test on the *Alarm list* page and the test switches on the *Inert gas* page. Every test and every refused unsafe attempt is written to the event log; a hidden defect (relay that does not trip, analyser reading low, earth fault in a standing motor) is set from the malfunction library |
| See what a trainee is doing | VIEW in the station table opens a copy of that plant. LIVE joins the running plant: every page shows it as the trainee sees it, and the instructor can operate it, insert malfunctions, freeze and change the time factor. LEAVE THE TEAM on the *Classroom network* page returns to the instructor's own plant |
| Keep an eye on a full class | The station table of *Classroom network*. The column *Needs help* names what calls for the instructor, the most serious first: no contact, black-out, engine shut down, an alarm not acknowledged for more than three minutes, no action for more than ten minutes (in the time of the ship). Click on the heading to have these stations on top; a second click turns the order. ALL, NEED HELP, RUNNING, ENDED and NO EXERCISE show a part of the class, the field beside them finds a station, a person or an exercise. The marks of the selection stay when a part is shown; the line above the table says how many marked stations are out of sight |
| Show a trainee during the exercise what has happened | LOOK BACK in the station table: the exercise so far as a replay on the instructor's PC. The station goes on undisturbed. EXIT REPLAY brings back the instructor's own plant |
| Set back and repeat | Load a snapshot or the initial condition, or use replay and RESUME FROM HERE |

**Student-led.** The student opens the address, chooses an exercise on *Session & exercises* and
starts it. Programmed events take the place of the instructor. At the end the score and the
objectives are shown, and the result is sent to the server.

**Debriefing with the course of the exercise.** While the exercise runs write down what you want to talk about: *Instructor station* → *Note for the debriefing*. The note is
kept at its moment and stays closed for the trainees until the end. Then open *Debriefing: course of the exercise*.

1. Begin with the whole figure: orders above, malfunctions, alarms and actions in the middle, curves below. Ask the trainees to tell the exercise from it in their own words before you say anything.
2. Point at a mark to read what it is, with the values at that moment. Drag over a part to enlarge it; WHOLE EXERCISE shows everything again. With the keyboard: arrow keys, Enter, plus and minus, Home.
3. Look for the gaps: the time between a malfunction and its first alarm is the plant's, the time after it is the watch's. Look also at what moved *before* the first alarm: could it have been seen on the round?
4. Mark the decisive moment and press REPLAY FROM. Every page now shows the plant as it was. RESUME FROM HERE lets the trainee try again from there.
5. The list of alarms gives the worst value of each with its limit: an oil pressure that fell to 1.7 bar for a second and one that stayed at 0.4 bar are the same alarm, and not the same event.

The curves are chosen by the program from what the malfunctions move; choose others in the row above the figure, CHOOSE FOR ME returns to its choice. The times of reaction are facts of this run. They are no marks: an alarm
that is acknowledged at once and not understood is worse than one that is acknowledged after a look at the page.

**Replay.** REPLAY in the top bar. Use the slider and the previous / next action buttons to go to
the moments of interest and PLAY at a suitable speed; open any page to see the plant at that moment.
SAVE keeps the recording as a file, OPEN reads one. In a classroom nothing has to be saved: the recording of every finished exercise goes to the server (section 5), and REPLAY beside the result opens it on the PC of the
instructor, while the trainees are at the next exercise. The plant of this PC is laid aside meanwhile; EXIT REPLAY brings it back. The page *Debriefing* then offers REPLAY FROM for this exercise too. *Assessment* → *Print debriefing report* gives the written
record.

### Several screens and watch teams

**Several screens on one station.** The ⧉ button of the top bar opens the page shown in a further
window; move it to the second monitor. Typical arrangement: main engine control or alarm list on
one screen, the system mimics on the other. All windows show the same plant and all can operate it;
the first window runs the plant and must stay open. N hides the page list of a window. A trainee
station in kiosk mode stays a trainee station in its further windows.

**Watch team: several stations on one plant.**

1. Decide which station runs the plant (normally the control room station of the team).
2. On that station: *Classroom network* → Watch team → enter a team code → OPEN FOR A TEAM. Give
   the code to the members of this team only; another team uses another station and another code.
3. On every other station of the team: *Classroom network* → Watch team → select the plant station,
   the role (control room, engine room, switchboard, bridge, observer) and enter the code → JOIN.
   The station shows the plant of the team; the tag next to the title names it.
4. Start the exercise for the plant station as for any other station (*Classroom network*, or
   *Session & exercises* on the plant station itself). The members see briefing, objectives and
   score of the same exercise.
5. Malfunctions are inserted by the instructor: on the plant station through *Classroom network*, or
   after LIVE directly on the plant. Trainee members cannot insert malfunctions, freeze the plant or
   load conditions.
6. At the end: LEAVE THE TEAM on each member station, or CLOSE on the plant station. Every member
   station returns to the plant it had before.

The result record and the recording of a team exercise belong to the plant station; enter the names
of the team in its name field or in the training record. The alarm and event log shows the role
behind every action, which is the basis for debriefing the team: who answered the telegraph, who
started the stand-by pump, how long the bridge waited.

A team needs the relay (`tools/serve.mjs`). Each member receives about 150 kbit/s; on a local network
the delay between an action and its indication on another station is below half a second.

### Making your own exercises

*Exercise editor* (instructor station):

1. Title, initial condition, time allowed, briefing and optional guidance.
2. **Programme** – ADD EVENT for everything that is to happen by itself: a malfunction switched on (with
   severity) or off, a telegraph order, a message from the bridge, a change of sea temperature, weather,
   ice, sea area or cargo discharge rate. Times are exercise time in minutes and seconds. Tick *to be diagnosed* when the
   trainee is expected to report the malfunction.
3. **Objectives** – ADD OBJECTIVE and choose the condition from the list (for example "Running: No.2
   Main LO Pump", "Diesel generators on the switchboard, at least 2", "Alarm not active: …", or any
   log-book value above or below a number). Give points and choose the scoring rule: reached at any
   time, reached within a time after a moment of the programme, or kept throughout.
4. SAVE keeps the exercise on this PC; SAVE TO FILE gives a file for other instructors (OPEN FILE…).
   An objective that would give something away - "malfunction reported", "malfunction repaired" - can be *closed until the end*: the trainee
   sees it, and the score, only after the exercise. *Repair work* sets the pace of the maintenance jobs for the exercise.
5. Try it yourself with SAVE AND START HERE before using it for assessment: an exercise must be
   passable by doing the right thing and not passable by doing nothing.

Saved exercises appear on *Session & exercises* of the same PC and, marked ★, in the exercise list of
*Classroom network*. A trainee station receives the exercise when it is started; nothing has to be
installed there. An exercise made at the centre is part of the centre's training material: keep the
file with the course documentation.

## 5. Results and records

Every finished exercise produces a result record: date and time, station, trainee name, exercise,
score, pass or fail, objectives achieved, duration, software release. With the server running the
records of all stations are

- listed on the *Classroom network* page, with the number of alarms and the median time until they were acknowledged, and with the button COURSE, which opens the course of that exercise,
- downloadable as a spreadsheet file (link *Download all results (CSV)*), and
- appended to the file `results/results.jsonl` in the simulator folder on the server.

The course of an exercise lies beside its result in the folder `results/courses`, one file for each, about 90 kB for an exercise of an hour. The server keeps the last 500 and gives them out with the PIN only. In a course that is kept
the curves are drawn from fewer points than on the station itself, with every peak and dip left in.

The recording of the whole exercise lies in the folder `results/recordings`, one packed file for each, about 2.5 MB for an hour. The server keeps the last 200, and not more than 1 GB; the oldest go first. Another number is set with `--recordings <n>` when the server
is started, 0 keeps none. Recordings are given out with the PIN only. SAVE in the replay bar makes a file of the one that is open: do so with every recording that the centre has to keep longer. A recording holds no names, but the words that were typed on the telephone and the notes of
the instructor; it is removed together with the results when a person is taken out of the records.

For the first sessions of a class, and for students who work alone, the page *Guided procedures*
offers the standard sequences of the plant (dead ship to power, raising steam, preparing the main
engine, stand-by, departure, arrival, fuel change-over), routine operations at sea (fresh water
generator, scrubber and SCR before an emission control area, shaft and turbo generator, bilge water
through the 15 ppm separator), bunkering, and the first actions in two emergencies (black-out,
scavenge fire). Procedures that begin from a situation set it when the initial condition is loaded
with the button on their page. The trainee follows one procedure at a time;
the step that comes next stays in view under the top bar with a button to the page it is carried out
on. The steps are verified against the plant, not ticked by hand, and nothing is operated for the
trainee. The event log shows the line `GUIDE` when a procedure was followed: decide for each
exercise whether it may be used, and tell the trainees. The scoring does not change.

The *trainee workbook* (`docs/trainee-workbook.md`) holds eight worksheets for work on the
simulator without an instructor at the station: readings to take, calculations to make with them
and questions. Print the worksheets for the trainees and keep the key, which is at the end of the
document; its figures are produced by the simulator of the release and are regenerated with the
other documents.

Repair work is done on the page *Maintenance & running hours*. The instructor chooses there how
fast the work goes (real time to thirty times faster; six times is the normal setting, a fuel valve
change of one and a half hours then takes a quarter of an hour) and how many working parties the
trainee has. Jobs, their results and broken permits are listed in the section *Maintenance and
repairs* of the debriefing report.

Boiler water, condensate, cooling water, system oil and fuel are sampled and tested on the page
*Water treatment & laboratory*; chemicals are dosed and the boiler is blown down from the same
page or from the steam mimic. A test takes three minutes of simulated time, so the time
acceleration is useful in exercises on water treatment. The recommended limits on the page are
typical values for the plant of the simulator: tell the trainees that on board the instructions of
the chemical supplier and of the engine builder apply. Scale and wear by abrasive fuel develop
within hours instead of weeks, so that cause and effect fit into one exercise. All tests of an
exercise, with the results outside the limits marked, and the chemicals used are listed in the
section *Laboratory tests and treatment* of the debriefing report.

The cylinder condition of the main engine is read from the sample *Scavenge drain oil* on the same
page (residual base number and iron); the lubricator control and the two cylinder oil service tanks
are on the page *Lubricating oil*. The dosage rule – feed rate factor times fuel sulphur, never
below 0.6 g/kWh – is the one the engine maker publishes for the engine type. The reaction of the
drain oil and the limits shown (residual BN 15 to 70, iron 200 mg/kg) are the simulator's own model
with typical values: tell the trainees that on board the maker's instructions for the engine and
the advice of the oil supplier apply, and that liner damage, which the simulator shows within
hours, takes weeks on a ship (exercise 26, check-list 37).

The *Oil Record Book* page is the book of the ship: the trainee notes time and counters before
and after an operation and makes the entry when it is finished. The comparison with the plant
record at the foot of the page is shown on the plant station and to the instructor, not on the
stations of a watch team; use it in the debriefing, or let a trainee working alone check the own
book with it. Exercises 13 and 14 score the entries; the section *Oil Record Book* of the
debriefing report lists every operation with the entry made for it. An entry more than an hour
away from the operation it belongs to counts as a false entry and the operation as not entered.

The debriefing report of an exercise at sea carries a section *Fuel and voyage* with distance,
speed, fuel by grade and consumer, carbon dioxide and the voyage reports taken; the reports can also
be exported from the page *Voyage reports* (CSV). The carbon intensity figures are a training aid
for one passage, not the annual rating of a ship.

Keep this file and the saved recordings according to the centre's rules for training records. Without
the server (simulator opened from a plain web host) results and training data stay in the browser of the student's PC
and are listed there only.

### Training programmes, groups and records

The page *Programmes & records* has five parts. Trainee stations show the first two; the others need the PIN.

| Part | Use |
|---|---|
| Today at this station | Mark who sits here. The plan of the day of the group that is open: BRIEFING shows and prints the sheet with the situation, the objectives and their points; START loads the plant and begins the session; ALL STATIONS does so in the classroom. Without a group: any programme for self-study |
| Programmes | The ready-made programmes with aims, days, minutes and competences, printed with PRINT THE PLAN. COPY AS OWN PROGRAMME makes one of the centre's own: change the title, aims, days, sessions, minutes and guidance; the check shows at once what section A-I/12 of the STCW Code would miss in it |
| Groups & trainees | Name, programme, first day, instructor, assessor and trainees (one per line, "name; number"). OPEN FOR THE STATIONS gives the names and the plan to the classroom. Export and import of all data as a file |
| Progress & records | One row for each exercise, one column for each trainee: best score and state. The day's attendance. Click a field for its attempts and the sheet of the assessor. PRINT COURSE RECORD for one trainee or for all |
| Exercises in numbers | Attempts, first scores, share that passed at once and real time of every exercise, to judge the exercises and their pass marks |

**Assessment.** Session of the kind *assessment*, START AS AN ASSESSMENT on *Session & exercises*, or AS ASSESSMENT on
*Classroom network*. The objectives and points are the criteria and are known beforehand from the briefing sheet. While it
runs there are no hints, and the guided procedures, the help page and the replay are closed. If the trainee abandons it or
loads another plant, it ends there: the result reached so far is recorded and marked *left before the end*. An exercise
continued from a saved plant state or from a replay position is marked as well, and it no longer counts as an assessment
after a replay. The time for which the plant was frozen is recorded. The simulator cannot see what a trainee does beside
it, for instance with a second browser: supervise the assessment.

The state *waits for the assessor* stays, whatever the score, until the assessor has saved a sheet for that trainee:
observations in five fields (the principles of engine-room resource management in table A-III/1), a remark and the
decision. Trust the automatic scores with care until your own experience has confirmed them; *Exercises in numbers* helps.

**Malfunctions** are not named to the trainee while an exercise runs: the event log, its text export and the report leave them
out. When the exercise has ended, the page *Assessment* and the report list them with the time at which each was set and
reported. The instructor sees them in the log at any time, after the PIN has been entered.

**The printed course record** lists the exercises, attempts, results, attendance, hours at the simulator in real time and the
competences worked on. It is a record of training, not a certificate. The name of the centre and the approval of its
simulator are printed as the centre enters them; leave the approval empty as long as there is none.

**Personal data.** Names, scores and remarks are kept in the data folder of the server (`results.jsonl`, `training.json`,
each with the copy `.before` of the state before the last change) and, on every PC, in the browser that worked the exercise.
Nothing leaves the network of the centre. Start the server with a PIN: without one everybody on the network can read the
records, and the page warns of it. Ten wrong PINs from one address close the PIN for a minute. The connection is
encrypted only over https (`--https`, or an HTTPS proxy in front, section 6). Voices are passed on and not stored. Protect the folder on the server, include it in the
backup, and decide with your administration how long records are kept. TAKE OUT OF ALL RECORDS removes a person from the
group, the sheets and all results on the server and on that instructor PC, together with the courses and the recordings of these exercises (they hold no names, but the words that were typed on the telephone and the notes of the instructor); backups, exported files, printed sheets and the
browsers of other PCs are not reached. On shared PCs clear the browser's site data at the end of a course.

### Examination at the simulator

The page *Examination* has four parts. Trainee stations show the first one only; the others need the PIN.

| Part | Use |
|---|---|
| Study | Self-study with the questions: choose the table and, if wanted, a competence or a kind of question. The state of knowledge is kept in the browser of that PC and is not sent anywhere |
| Hold an examination | Preparing, holding and closing an examination (below) |
| Records | The examinations stored on the server, each with its questions, key points, remarks and decision; print |
| Questions of the centre | Own questions with key points ("!" in front of an essential one, "2 of: a; b; c" for a choice), and how often every question was put and how it was answered |

**Before the day.** Choose the level; the number of the paper decides its questions. Read all questions and their key points, exchange those that do not suit your course or your administration,
add your own. Choose the practical part. Print the paper of the examiner; it also serves when the network fails. The candidate has to know beforehand what is examined and how it is judged (STCW Code, section
A-I/12, paragraph 8): the kinds of questions, the marks and the pass mark stand at the beginning of `docs/question-bank.md`.

**The day.** Two screens are needed: the candidate at a station of the classroom, at a further window of this PC (button ⧉) or at a station of the watch team; the page with the key points on a
screen that the candidate does not see.

1. Enter the names and choose the station. BEGIN THE EXAMINATION closes the help, the guided procedures and the questions there.
2. PUT THE QUESTION ON THE SCREEN shows it above every page of the candidate's station. A demonstration loads its starting state first, if the box is ticked; any other question leaves the plant as it is.
3. Listen, ask back, tick the key points. What the plant reports - steps done, conditions kept, the machine at which the candidate stands - is ticked by itself and can be changed. The live readings belonging to the
   question stand beside it, so that a value the candidate reads out can be compared.
4. Accept the verdict or choose another one; write down why. A question that was put to nobody counts as open and stops the suggestion "competence shown".
5. START IT AT THE STATION begins the practical part. The help stays closed until the exercise has ended; FETCH THE RESULT takes it over.
6. CLOSE THE EXAMINATION shows the shares in every function and what speaks against the competence. Decide, write a remark, STORE THE RECORD, print it.

The page keeps an examination that has begun when the browser is closed by mistake. If the candidate's PC was restarted, the page says that the question is no longer on the screen: put it again. If the plant of
the candidate was loaded anew, the question stays, a demonstration begins with its first step, and the event log of the station says so. An examination that is left running at a station is shown on this page, with a button to end it.

**What it cannot do.** The program does not understand spoken or written answers; it only adds up what the examiner ticks. Its marks (60 % of the points and all essential points, 70 % over all, 50 % in every function) are its own
and not validated. It cannot see what the candidate looks at besides the station. An administration that examines for a certificate has its own questions, its own examiners and its own rules.

**Personal data.** The records (names, marks, remarks, written answers) lie in the data folder of the server (`exams.jsonl`) and are given out with the PIN only. TAKE OUT OF ALL RECORDS removes them as well.

## 6. Remote and cloud delivery

Place the simulator folder on a server reachable by the students and run `tools/serve.mjs` there
behind the centre's HTTPS reverse proxy, or run it on a virtual machine. Give the students the
address; give the PIN to instructors only. Each student's plant is computed in the student's own
browser, so the server load and the network traffic are small and a slow connection does not disturb
the simulation. Behind an HTTPS proxy the telephone between the members of a watch team works over the internet too (about 90 kbit/s in the
direction of the one who speaks, no transmission in the pauses); a delay of half a second and more disturbs the conversation. For the whole class use the conferencing tool of the centre.

For self-study without any network the centre can hand out the *standalone file*
(`npm run bundle` writes `dist/engine-room-simulator.html`): the complete simulator of the release in
one file that opens from disk in a current browser. It has no classroom functions – no instructor
connection, no collected results – so it serves for practice (free operation, guided procedures,
exercises with the debriefing report printed or saved by the student), not for assessment under
supervision. Hand out a new file with every release; the release number is shown on the *Session &
exercises* page.

The PIN separates instructors from trainees. It is not strong protection: use HTTPS, change the PIN
for every session, and do not expose the server to the internet without the centre's normal access
control.

## 7. Periodic checks and maintenance

| When | Check | Record |
|---|---|---|
| Daily | Start-up table of section 2 | – |
| After every software update | `npm test`; release number on all stations; entry in `CHANGELOG.md` | Change-log |
| Annually (to retain a certificate) | `npm run dnv` – the 112 functional tests – and a manual run of tests P-02, P-07, P-09 and I-02 on one station following `test-programme.md`; sound and kiosk mode on every station | Signed copy of `test-report.md` |
| Before renewal | All of the above; documents brought up to date; change-log since the last certificate | Submission to the certifying body |

A change to the models, alarm limits, malfunctions or exercises is a change to the simulator: it gets
a new release number and a change-log entry, and for a certified installation it is reported to the
certifying body.

## 8. Faults of the simulator itself

| Symptom | Cause and remedy |
|---|---|
| Blank page, "module" error in the browser console | `index.html` was opened from disk (`file://`). Open it through the server address, or use the standalone file (section 6) |
| Station not in the instructor's table | Different server address, or the server was restarted: reload the station |
| Further window shows "Waiting for the main window of this station" | The first window of the station was closed or reloaded. Keep it open; the further windows continue by themselves when it is back |
| Team station shows "No data from the plant" | Network interruption or the plant station was closed. The station connects again by itself and returns to its own plant after half a minute without success; join again when the plant station is back |
| JOIN is refused | Wrong team code, the plant station has not opened its plant for a team, or the team already has 24 members |
| The ⧉ button opens nothing | The browser blocked the new window: allow pop-ups for the address of the simulator |
| "No classroom relay found" on the Classroom page | The simulator is served by a plain web host. It works stand-alone; start `tools/serve.mjs` for the classroom functions |
| REPLAY is missing beside a result | The recording is no longer kept (older than the last 200), the server was started with `--recordings 0`, the station was closed before it had sent it, or the exercise ended while the server could not be reached and the station has been closed since. The course (COURSE) and the result are there all the same |
| Stations come late into the table, pages open slowly | Try the room with `tools/load.mjs` (section 2) and compare with the times printed by `node tools/load.mjs 40` on the server itself. Where the room is much slower the network is the limit, not the server: put the stations on cables instead of one wireless access point. The server takes up to 200 stations |
| No sound | Browsers allow sound only after a click: press the loudspeaker button |
| ☎: "the browser gives the microphone only over https" | The station was opened with `http://` at the address of the server. Start the server with `--https` and use the second address, or install a certificate of the centre with `--cert` and `--key`. The administrator of a closed classroom can allow the address in Chrome or Edge instead (`--unsafely-treat-insecure-origin-as-secure=http://<server>:8080`, on training PCs only) |
| ☎: nobody hears me | Hold the button HOLD TO SPEAK or the key V while speaking, or choose LINE OPEN. The left level bar must move with your voice, the right one with the voice of the other. In the settings of the browser: the microphone chosen and allowed for this address |
| The browser warns of the certificate again | The address of the server has changed, or the certificate is older than two years: the server has made a new one. Compare the fingerprint again |
| *Walk through the engine room* shows no picture, only the note that the plan of the deck does the same | The browser has no three-dimensional graphics (WebGL): switch on hardware acceleration in its settings and update the graphics driver. The round can be made on the plan as well |
| The picture of the walk moves in jerks | The view draws fewer points by itself when the computer is slow. Close the further windows of the station, lower the time factor, or use the plan of the deck |
| Messages are not spoken | Only voices installed on the computer are used, never those of a server: add an English voice in the speech settings of the operating system and restart the browser. Messages are not spoken in a second window, with the bell button on silent, or when the time runs faster than 5× |
| Simulation runs slowly at 30× or 60× | PC too slow for the time factor; use a lower factor. Simulated time stays correct, it only advances more slowly |
| Warning when opening a recording | It was made with a different release. It can still be viewed; it replays exactly only on the release that made it, which is stored in the file |
