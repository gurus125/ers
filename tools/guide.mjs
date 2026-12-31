// Generates docs/instructor-guide.md from the exercise, malfunction and alarm definitions, so the
// printed guide always matches the simulator.   node tools/guide.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { SCENARIOS } from '../js/core/scenarios.js';
import { FAULTS, FAULT_BY_ID } from '../js/core/faults.js';
import { ALARMS } from '../js/core/alarms.js';
import { GUIDES } from '../js/core/guided.js';

const IC = {};
for (const k of ['cold', 'power', 'inport', 'standby', 'sea', 'dock']) IC[k] = JSON.parse(readFileSync(new URL(`../ics/${k}.json`, import.meta.url), 'utf8')).name;
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const o = [];
o.push(`# Instructor Guide

*Generated from the simulator definitions by \`node tools/guide.mjs\` – do not edit by hand.*

## Running a session

1. **Start the classroom.** On the instructor PC run \`node tools/serve.mjs 8080 --pin <PIN>\`. Trainees open
   \`http://<instructor-pc>:8080/\` in Chrome, Edge or Firefox. Enter the PIN on the instructor PC; on trainee PCs the
   instructor station stays hidden. For a course enter the group with its trainees and its programme on the page
   *Programmes & records* and open it for the stations: each station then shows the plan of the day and the names, and
   the trainees mark who is sitting there. Without a group they type their names on the same page.
2. **Briefing.** Explain the plant state, the task and the time allowed. Every exercise below has a briefing text that is
   also shown to the trainee on the *Assessment* page, together with the list of objectives. *Programmes & records* prints
   a briefing sheet for the trainees, and questions for the debriefing with an observation sheet for you.
3. **Start the exercise** from the plan of the day on *Programmes & records*, from *Classroom network* (all or selected
   stations) or, on a single PC, from *Session & exercises*. The matching initial condition is loaded automatically.
   Started **as an assessment** the exercise runs without hints; the guided procedures, the help page and the replay are
   closed until it ends, and a trainee who leaves it before its end leaves a marked result behind.
4. **During the run** watch the station table: score, alarms, engine and switchboard state. You can freeze a station,
   change its time factor, send bridge orders and messages, inject or arm malfunctions, or open a copy of the trainee's
   plant with VIEW.
5. **Debriefing.** *Assessment → Print report* gives objectives with times, penalties, fault reports and the event log.
   **REPLAY** in the top bar shows the whole exercise again on every page, at ¼× to 30× speed, with jumps from one
   trainee action to the next; RESUME FROM HERE lets the trainee try again from the moment where it went wrong, and SAVE
   keeps the recording as a file. The *Trends* and *Event log* pages show what happened and when.
6. **Own exercises.** The *Exercise editor* builds further exercises from timed events and objectives picked from a
   list of plant conditions; see the operation manual. Try every new exercise yourself before using it for assessment.
7. **Results.** Each finished exercise is stored as a result record (station, people, exercise, score, time at the
   simulator, release). *Classroom network* lists the results of all stations and offers them as a CSV file. *Programmes &
   records* shows the progress of a group by exercise and competence, keeps the attendance and the sheets of the
   assessor and prints a record of the course for each trainee. For an assessment the score is a help: the decision is
   the assessor's.
8. **Trainee stations** should be opened with \`?kiosk=1\` at the end of the address (full screen, no instructor
   functions). See \`docs/dnv-st-0033/operation-manual.md\` for the complete set-up.

## Scoring

- Each objective has points. *Action* objectives are achieved when the plant reaches the required state, some of them
  only inside a time window. *Maintain* objectives are lost when their condition is violated at any time; their points
  count in proportion to the action objectives achieved, so an idle trainee gains nothing from them.
- Each malfunction to be diagnosed is worth 5 points when reported correctly on the *Assessment* page.
- Penalties: black-out 15, main engine shut-down 10, slow-down 5, wrong fault report 3 points (not applied where the
  event is part of the exercise).
- The pass mark is 70 %. A scripted expert run reaches 100 % in every exercise; an idle station stays below 20 %.

## Exercises
`);
for (const sc of SCENARIOS) {
  o.push(`### ${sc.title}\n`);
  o.push(`| | |\n|---|---|\n| Level | ${sc.level} |\n| STCW / model course | ${sc.stcw} |\n| Initial condition | ${IC[sc.ic] || sc.ic} |\n| Time allowed | ${sc.minutes} min (simulated) |\n`);
  o.push(`**Briefing.** ${sc.brief}\n`);
  if (sc.events && sc.events.length) o.push(`**Programmed events** at ${sc.events.map((e) => mmss(e.at)).join(', ')} (min:s after the start).\n`);
  o.push(`| Objective | Points | Type |\n|---|---|---|`);
  for (const k of sc.tasks) {
    const type = k.maintain ? 'maintain' : k.within ? `within ${mmss(k.within)} of ${k.from ? mmss(k.from) : 'the start'}` : k.from ? `after ${mmss(k.from)}` : 'action';
    o.push(`| ${k.text} | ${k.pts} | ${type} |`);
  }
  o.push('');
  if (sc.diag && sc.diag.length) o.push(`**Malfunctions to be diagnosed (5 points each):** ${sc.diag.map((id) => (FAULT_BY_ID[id] ? `${FAULT_BY_ID[id].sys} – ${FAULT_BY_ID[id].name}` : id)).join('; ')}.\n`);
  if (sc.hints && sc.hints.length) o.push(`**Guidance for the trainee (shown on request):**\n\n${sc.hints.map((h) => `- ${h}`).join('\n')}\n`);
}
o.push(`## Guided procedures (${GUIDES.length})\n\nFor the first sessions of a class and for self-study: page *Guided procedures*. The trainee chooses a procedure and follows it; the step that comes next stays in view at the top of every page together with the page it is carried out on. Every step is checked against the plant: it is ticked when the plant shows that it has been done, and marked when it has been undone again. Nothing is operated for the trainee. Procedures that begin from a situation (water in the bilges, a bunker barge alongside, a black-out, a scavenge fire) set it when the initial condition is loaded with the button on their page; the two emergencies can so be practised by a trainee alone, as often as needed, before they are met in a scored exercise. A procedure followed is noted in the event log (\`GUIDE\`), so the debriefing shows whether an exercise was done with or without it; the scoring is the same.\n`);
for (const g of GUIDES) {
  o.push(`### ${g.title}\n\nFrom the initial condition *${IC[g.ic]}*${g.situation ? `, with this situation set when it is loaded from the page of the procedure: ${g.situation.replace(/\.$/, '')}` : ''}. ${g.intro}\n`);
  g.steps.forEach((x, i) => o.push(`${i + 1}. ${x.text}${x.keep ? ' *(to hold throughout)*' : ''}`));
  o.push('');
}
o.push(`## Malfunction library (${FAULTS.length})\n\nMalfunctions marked *variable* take the severity set on the instructor station (10–100 %); the others are on/off. Each one can be activated at once or armed for a later time.\n`);
const groups = {};
for (const f of FAULTS) (groups[f.sys] = groups[f.sys] || []).push(f);
for (const [g, fs] of Object.entries(groups)) {
  o.push(`### ${g}\n\n| Malfunction | Severity | Typical symptoms |\n|---|---|---|`);
  for (const f of fs) o.push(`| ${f.name} | ${f.sev ? 'variable' : 'on/off'} | ${f.hint || ''} |`);
  o.push('');
}
o.push(`## Alarm list (${ALARMS.length})\n\n| Tag | Alarm | Limit | Delay s |\n|---|---|---|---|`);
for (const a of ALARMS) o.push(`| ${a.tag} | ${a.text} | ${a.type === 'hi' ? '> ' + a.lim : a.type === 'lo' ? '< ' + a.lim : 'status'} | ${a.dly ?? ''} |`);
o.push('');
writeFileSync(new URL('../docs/instructor-guide.md', import.meta.url), o.join('\n'));
console.log(`docs/instructor-guide.md written: ${SCENARIOS.length} exercises, ${FAULTS.length} malfunctions, ${ALARMS.length} alarms`);
