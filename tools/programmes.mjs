// Generates docs/training-programmes.md from the ready-made training programmes of the simulator (js/core/training.js),
// so the printed programmes always match the program.   node tools/programmes.mjs
import { writeFileSync } from 'node:fs';
import * as T from '../js/core/training.js';
import { RELEASE } from '../js/core/version.js';

const short = (t) => String(t).replace(/^\d+\.\s*/, ''), num = (t) => (/^(\d+)\./.exec(t) || [])[1] || '', hm = (m) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const o = [];
o.push(`# Training programmes

*Generated from \`js/core/training.js\` by \`node tools/programmes.mjs\` – do not edit by hand. Engine Room Simulator ${RELEASE.version}.*

Ready-made programmes for courses at the simulator. They are proposals of the simulator, not approved courses: their hours,
their order and their questions are its own. A training centre adapts them to its trainees (page *Programmes & records*, COPY AS
OWN PROGRAMME) and has its course approved by its administration. The simulator checks every programme, its own and those of the
centre, against the points of section A-I/12 of the STCW Code that a time-table can show:

| STCW Code A-I/12 (paraphrased) | In a programme |
|---|---|
| 6: objectives and tasks within an overall programme, close to the work on board | aims, level and tables of the programme; every exercise with its objectives and points |
| 7.1: briefing beforehand and enough time to plan before the exercise starts | minutes for briefing and planning in every session with an exercise |
| 7.2: time to get to know the simulator and its equipment before the first exercise | introduction and guided procedures before the first exercise |
| 7.3: guidance suited to the objectives and the experience of the trainees | three steps: full, on request, none until the debriefing |
| 7.5, 7.6: debriefing; trainees judge each other's work | minutes for the debriefing in every session with an exercise, questions to it, observation sheet for the other trainees |
| 8: explicit criteria known to the candidate, assessed by a person | objectives and points on the briefing sheet; no hints or guided procedures during the assessment; the assessor decides on a sheet of its own |

Guided procedures and exercises run faster than real time for long waits: the minutes below are those of the classroom.

| Programme | Level | Tables of the STCW Code | Days | Hours | Exercises | Assessments |
|---|---|---|---|---|---|---|
${T.PROGRAMMES.map((p) => { const x = T.exercisesOf(p); return `| ${p.title} | ${p.level} | ${p.tables.join(', ')} | ${p.days.length} | ${(T.programmeMinutes(p) / 60).toFixed(1)} | ${x.filter((e) => e.kind === 'exercise').length} | ${x.filter((e) => e.kind === 'assess').length} |`; }).join('\n')}
`);
for (const p of T.PROGRAMMES) {
  const cov = T.coverage(p), chk = T.checkProgramme(p);
  o.push(`## ${p.title}\n\n${p.level} · ${p.tables.join(', ')} · ${p.days.length} day${p.days.length > 1 ? 's' : ''} · ${(T.programmeMinutes(p) / 60).toFixed(1)} hours\n\nThe trainees learn to\n\n${p.aims.map((a) => `- ${a}`).join('\n')}\n${p.note ? `\n${p.note}\n` : ''}${chk.length ? `\nRemarks of the check: ${chk.map((c) => c.text).join(' ')}\n` : ''}`);
  o.push(`| Day | Session | Kind | Guidance | Minutes |\n|---|---|---|---|---|`);
  p.days.forEach((d, i) => { o.push(`| **${i + 1}** | **${d.title}** | | | **${hm(T.dayMinutes(d))}** |`); for (const s of T.daySessions(d)) { const sc = T.exercise(s.id); o.push(`| | ${short(s.title)}${sc && (s.kind === 'exercise' || s.kind === 'assess') ? (sc.drill ? ' (watch drill, the number is drawn at the start)' : ` (exercise ${num(sc.title)})`) : ''} | ${T.KINDS[s.kind].toLowerCase()} | ${s.kind === 'exercise' ? T.GUIDANCE[s.guid] : s.kind === 'assess' ? 'none' : ''} | ${s.run ? `${s.min} (${s.brief} + ${s.plan} + ${s.run} + ${s.deb})` : s.min} |`); } });
  o.push(`\nCompetences worked on: ${T.COMP.filter((c) => cov[c.id]).map((c) => `${c.table} ${c.title.toLowerCase()} (${cov[c.id].train.length}${cov[c.id].assess.length ? `, assessed ${cov[c.id].assess.length}` : ''})`).join('; ')}.\n`);
}
o.push(`## Competences and exercises

Short titles in words of the simulator. *Simulator* says whether the table names approved simulator training among the methods of
demonstrating the competence (its column 3); for the others an exercise is training, and the demonstration takes place by the
methods that the table names. Exercises that are not listed state no competence of these tables. The watch drills work on keeping a
safe watch, on operating the machinery of their group, on repairs and on finding the cause of malfunctions; on the electrical plant also on
table A-III/6, at management level also on judging the performance and the safety of the plant.

| Table | Competence (short title) | Simulator | Exercises |
|---|---|---|---|
${T.COMP.map((c) => { const l = [...new Set(T.ALL_EXERCISES.filter((e) => T.competences(e.id).includes(c.id)).map((e) => +num(e.title)))].sort((a, b) => a - b); return `| ${c.table} | ${c.title} | ${c.sim ? 'yes' : 'other methods'} | ${l.join(', ') || '–'} |`; }).join('\n')}
`);
writeFileSync(new URL('../docs/training-programmes.md', import.meta.url), o.join('\n'));
console.log(`written: docs/training-programmes.md (${T.PROGRAMMES.length} programmes, ${T.PROGRAMMES.reduce((a, p) => a + p.days.length, 0)} days)`);
