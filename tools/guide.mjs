// Generates docs/instructor-guide.md from the exercise, malfunction and alarm definitions, so the
// printed guide always matches the simulator.   node tools/guide.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { SCENARIOS } from '../js/core/scenarios.js';
import { FAULTS, FAULT_BY_ID } from '../js/core/faults.js';
import { ALARMS } from '../js/core/alarms.js';
import { GUIDES } from '../js/core/guided.js';
import { LEVELS, FIELDS, CONDS, fits, pool } from '../js/core/drill.js';
import { SIGN, signShort } from '../js/core/signs.js';
import { limitOf } from '../js/core/points.js';
import { SHIPS, icShip } from '../js/core/ships.js';

const IC = {};
for (const k of ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) IC[k] = JSON.parse(readFileSync(new URL(`../ics/${k}.json`, import.meta.url), 'utf8')).name;
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const ship = (x) => ({ ls: 'first', ms: 'second' }[x.ship] || 'both'), n = (list, k) => list.filter((x) => !x.ship || x.ship === k).length, both = (list) => `${n(list, 'ls')} on ${SHIPS.ls.name}, ${n(list, 'ms')} on ${SHIPS.ms.name}`;
const o = [];
o.push(`# Instructor Guide

*Generated from the simulator definitions by \`node tools/guide.mjs\` – do not edit by hand.*

## Two ships

| | First ship | Second ship |
|---|---|---|
| Name | ${SHIPS.ls.name} | ${SHIPS.ms.name} |
| Propulsion | ${SHIPS.ls.me} | ${SHIPS.ms.me} |
| Initial conditions | ${Object.keys(IC).filter((k) => icShip(k) === 'ls').length} | ${Object.keys(IC).filter((k) => icShip(k) === 'ms').length} |
| Exercises | ${SCENARIOS.filter((x) => icShip(x.ic) === 'ls').length} | ${SCENARIOS.filter((x) => icShip(x.ic) === 'ms').length} |
| Guided procedures | ${GUIDES.filter((x) => icShip(x.ic) === 'ls').length} | ${GUIDES.filter((x) => icShip(x.ic) === 'ms').length} |
| Malfunctions | ${n(FAULTS, 'ls')} | ${n(FAULTS, 'ms')} |
| Alarm points | ${n(ALARMS, 'ls')} | ${n(ALARMS, 'ms')} |

Hull and auxiliary machinery are the same. The initial condition decides which ship a station shows; pages, lists and texts follow it. An
exercise loads the ship it is made for, so that a class changes from one ship to the other with the next exercise. The
examination and the walk through the engine room with its round are made for ${SHIPS.ls.name}.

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
6. **Watch drills.** *Session & exercises*, *Classroom network* and the training programmes start a quiet watch in which something
   goes wrong that nobody has announced: see the section *Watch drills* below. *Classroom network* shows you the solution
   and gives every station the same drill or each another one.
7. **Own exercises.** The *Exercise editor* builds further exercises from timed events and objectives picked from a
   list of plant conditions; see the operation manual. Try every new exercise yourself before using it for assessment.
8. **Results.** Each finished exercise is stored as a result record (station, people, exercise, score, time at the
   simulator, release). *Classroom network* lists the results of all stations and offers them as a CSV file. *Programmes &
   records* shows the progress of a group by exercise and competence, keeps the attendance and the sheets of the
   assessor and prints a record of the course for each trainee. For an assessment the score is a help: the decision is
   the assessor's.
9. **Trainee stations** should be opened with \`?kiosk=1\` at the end of the address (full screen, no instructor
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
o.push(`## Watch drills

An exercise that a trainee has worked, or has heard of from another one, is no surprise any more. A watch drill is made from a number:
the same number, level, group of machinery and condition of the ship give the same drill on every station and at any time, another
number gives another one. The trainee takes over a quiet watch, finds what goes wrong from the alarms and the readings, reports it, keeps the
plant in service and repairs what can be repaired without stopping the ship. The work runs 30 times faster than on board.

What may go wrong is taken from the measured signs of the malfunctions (last columns of the malfunction library): only what a watch-keeper is able
to see in that condition, with an alarm or a reading of the log book that moves. Fires, flooding and explosions are left out: they have their
exercises and procedures.

| Level | Malfunctions | Time | What is chosen |
|---|---|---|---|
${LEVELS.map((l) => `| ${l.id} ${l.name} | ${l.id === 3 ? `${l.n}, the trainee is not told` : l.n} | ${l.minutes} min | ${l.text} |`).join('\n')}

${['ls', 'ms'].map((k) => { const C = CONDS.filter(([c]) => icShip(c) === k); return `Different malfunctions a drill may choose from on ${SHIPS[k].name}:

| Machinery | ${LEVELS.flatMap((l) => C.map(([, t]) => `Level ${l.id}, ${t.split(',')[0].toLowerCase()}`)).join(' | ')} |
|---|${LEVELS.flatMap(() => C.map(() => '---|')).join('')}
${FIELDS.map((f) => `| ${f.name} | ${LEVELS.flatMap((l) => C.map(([c]) => (fits(l.id, f.id, c) ? pool(l.id, f.id, c).length : 'not offered'))).join(' | ')} |`).join('\n')}
`; }).join('\n')}

| Objective | Points | Shown |
|---|---|---|
| Each malfunction found and reported | 10 | at the end |
| Reported within ${LEVELS[0].find / 60} minutes (level 1) or ${LEVELS[1].find / 60} minutes (levels 2 and 3) of its first sign | 5 | at the end |
| Put right, where a repair is possible while the ship goes on | 10 | at the end |
| The main switchboard live throughout the watch | 10 | from the start |
| At sea: the main engine kept running throughout the watch; on ${SHIPS.ms.name} at least one of the two engines driving the propeller | 10 | from the start |
| At the end of the watch: every alarm acknowledged | 5 | from the start |

The objectives about the malfunctions, their number and the score stay closed until the end, because they would give the solution away. The
debriefing lists every malfunction with the times when it was set, reported and put right, what there would have been to see if nothing had
been done, and the repair. The solution is on *Classroom network*, card *Watch drill*, after the PIN has been entered; TO THE EDITOR
keeps the drill as an exercise of the training centre that can be changed.
`);
o.push(`## Guided procedures (${GUIDES.length})\n\nFor the first sessions of a class and for self-study: page *Guided procedures*. The trainee chooses a procedure and follows it; the step that comes next stays in view at the top of every page together with the page it is carried out on. Every step is checked against the plant: it is ticked when the plant shows that it has been done, and marked when it has been undone again. Nothing is operated for the trainee. Procedures that begin from a situation (water in the bilges, a bunker barge alongside, a black-out, a scavenge fire) set it when the initial condition is loaded with the button on their page; the two emergencies can so be practised by a trainee alone, as often as needed, before they are met in a scored exercise. A procedure followed is noted in the event log (\`GUIDE\`), so the debriefing shows whether an exercise was done with or without it; the scoring is the same.\n`);
for (const g of GUIDES) {
  o.push(`### ${g.title}\n\nFrom the initial condition *${IC[g.ic]}*${g.situation ? `, with this situation set when it is loaded from the page of the procedure: ${g.situation.replace(/\.$/, '')}` : ''}. ${g.intro}\n`);
  g.steps.forEach((x, i) => o.push(`${i + 1}. ${x.text}${x.keep ? ' *(to hold throughout)*' : ''}`));
  o.push('');
}
o.push(`## Malfunction library (${both(FAULTS)})\n\nMalfunctions marked *variable* take the severity set on the instructor station (10–100 %); the others are on/off. Each one can be activated at once or armed for a later time.\n\nThe last two columns are measured on the model (\`tools/faultsigns.mjs\`): the malfunction is set on the running plant, at ${Math.round(SIGN.sev * 100)} % where the severity can be chosen, and nothing is done against it. They give the first alarm with the time after which it comes and the number of further alarms; without an alarm within ${SIGN.minutes} minutes the reading or the alarm point that moves most; the slow-down, the shut-down of the main engine and the black-out with their times. Malfunctions that only ${SHIPS.ms.name} has were measured there, all others on ${SHIPS.ls.name}; what these do on ${SHIPS.ms.name} stands in the library on the Instructor station when that ship is running. A dash: nothing to see in this condition, for instance because the machine is at rest.\n`);
const groups = {};
for (const f of FAULTS) (groups[f.sys] = groups[f.sys] || []).push(f);
for (const [g, fs] of Object.entries(groups)) {
  o.push(`### ${g}\n\n| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |\n|---|---|---|---|---|---|`);
  for (const f of fs) o.push(`| ${f.name} | ${ship(f)} | ${f.sev ? 'variable' : 'on/off'} | ${f.hint || ''} | ${signShort(f.id, f.ship === 'ms' ? 'mssea' : 'sea') || '–'} | ${signShort(f.id, f.ship === 'ms' ? 'msinport' : 'inport') || '–'} |`);
  o.push('');
}
o.push(`## Alarm list (${both(ALARMS)})\n\n| Tag | Ship | Alarm | Limit | Delay s |\n|---|---|---|---|---|`);      // limits as the instruments show them (js/core/points.js)
for (const a of ALARMS) o.push(`| ${a.tag} | ${ship(a)} | ${a.text} | ${a.type === 'on' ? 'contact' : limitOf(a.tag)} | ${a.dly ?? ''} |`);
o.push('');
writeFileSync(new URL('../docs/instructor-guide.md', import.meta.url), o.join('\n'));
console.log(`docs/instructor-guide.md written: ${SCENARIOS.length} exercises, ${FAULTS.length} malfunctions, ${ALARMS.length} alarms`);
