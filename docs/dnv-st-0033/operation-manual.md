# Operation Manual

*Engine Room Simulator 1.6.0. Document required by DNV-ST-0033 [1.8.2.6] and [2.2.1.3], for regular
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
| 1 | On the server: `node tools/serve.mjs 8080 --pin <PIN of the day>` | The server prints its address and the addresses for the trainee stations, and "instructor PIN is set" |
| 2 | Instructor PC: open `http://localhost:8080/`, page *Classroom network*, enter the PIN | Instructor station appears in the navigation |
| 3 | Trainee PCs: open `http://<server>:8080/?kiosk=1` (section 3) and type the trainee's name on the *Classroom network* page | The station appears in the instructor's station table within a few seconds |
| 4 | Sound: click the loudspeaker button once on each station; set the volume | Machinery sound; horn on the first alarm |
| 5 | Check the release number on the *Session & exercises* page | The same on all stations, as in the change-log |

A station that has just been opened shows the initial condition **Cold ship**: everything stopped,
emergency generator on automatic, no alarms acknowledged. This is the baseline. Each exercise loads
its own initial condition.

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

**Instructor-led.** *Classroom network* → select the stations → choose the exercise → SEND. Every
selected station loads the initial condition and shows the briefing. During the run:

| To | Use |
|---|---|
| Halt and continue all or some stations | FREEZE / RUN |
| Run slow processes faster | Time factor 1× … 60× |
| Play the bridge | Telegraph orders and messages from *Classroom network* or *Instructor station* |
| Talk with trainees | Communication panel (text); voice by the centre's intercom or conferencing tool |
| Introduce a malfunction | *Instructor station*: find it in the library, set the severity, switch it ON or arm it with a delay; or send it to selected stations from *Classroom network* |
| Change sea or air temperature, weather, ice, hotel load, sea area (emission limits) | *Instructor station*, Environment. Weather above about 0.6 is heavy weather: the propeller load swings and at full speed the engine races – agree a reduced speed as the bridge |
| Play the cargo control room | *Instructor station*, Cargo control room: ask for a discharge rate (0 – 2800 m³/h). The trainee must have power, inert gas and the cargo power packs ready; the request is also a programme event of the exercise editor (cargo discharge rate) |
| Have routine electrical tests carried out | The trainee uses the *Insulation & protection* page (insulation tester, relay test set, battery supply test), the alarm channel test on the *Alarm list* page and the test switches on the *Inert gas* page. Every test and every refused unsafe attempt is written to the event log; a hidden defect (relay that does not trip, analyser reading low, earth fault in a standing motor) is set from the malfunction library |
| See what a trainee is doing | VIEW in the station table opens a copy of that plant |
| Set back and repeat | Load a snapshot or the initial condition, or use replay and RESUME FROM HERE |

**Student-led.** The student opens the address, chooses an exercise on *Session & exercises* and
starts it. Programmed events take the place of the instructor. At the end the score and the
objectives are shown, and the result is sent to the server.

**Debriefing.** REPLAY in the top bar. Use the slider and the previous / next action buttons to go to
the moments of interest and PLAY at a suitable speed; open any page to see the plant at that moment.
SAVE keeps the recording as a file. *Assessment* → *Print debriefing report* gives the written
record.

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

- listed on the *Classroom network* page,
- downloadable as a spreadsheet file (link *Download all results (CSV)*), and
- appended to the file `results/results.jsonl` in the simulator folder on the server.

Keep this file and the saved recordings according to the centre's rules for training records. Without
the server (simulator opened from a plain web host) results stay in the browser of the student's PC
and are listed there only.

## 6. Remote and cloud delivery

Place the simulator folder on a server reachable by the students and run `tools/serve.mjs` there
behind the centre's HTTPS reverse proxy, or run it on a virtual machine. Give the students the
address; give the PIN to instructors only. Each student's plant is computed in the student's own
browser, so the server load and the network traffic are small and a slow connection does not disturb
the simulation. Voice communication is by the centre's conferencing tool.

The PIN separates instructors from trainees. It is not strong protection: use HTTPS, change the PIN
for every session, and do not expose the server to the internet without the centre's normal access
control.

## 7. Periodic checks and maintenance

| When | Check | Record |
|---|---|---|
| Daily | Start-up table of section 2 | – |
| After every software update | `npm test`; release number on all stations; entry in `CHANGELOG.md` | Change-log |
| Annually (to retain a certificate) | `npm run dnv` – the 23 functional tests – and a manual run of tests P-02, P-07, P-09 and I-02 on one station following `test-programme.md`; sound and kiosk mode on every station | Signed copy of `test-report.md` |
| Before renewal | All of the above; documents brought up to date; change-log since the last certificate | Submission to the certifying body |

A change to the models, alarm limits, malfunctions or exercises is a change to the simulator: it gets
a new release number and a change-log entry, and for a certified installation it is reported to the
certifying body.

## 8. Faults of the simulator itself

| Symptom | Cause and remedy |
|---|---|
| Blank page, "module" error in the browser console | The page was opened from disk (`file://`). Open it through the server address |
| Station not in the instructor's table | Different server address, or the server was restarted: reload the station |
| "No classroom relay found" on the Classroom page | The simulator is served by a plain web host. It works stand-alone; start `tools/serve.mjs` for the classroom functions |
| No sound | Browsers allow sound only after a click: press the loudspeaker button |
| Simulation runs slowly at 30× or 60× | PC too slow for the time factor; use a lower factor. Simulated time stays correct, it only advances more slowly |
| Warning when opening a recording | It was made with a different release. It can still be viewed; it replays exactly only on the release that made it, which is stored in the file |
