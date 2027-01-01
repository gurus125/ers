// Generates docs/question-bank.md from the questions of the simulator (js/core/exam.js, exam-data.js), with the limits this ship
// has, so the printed questions always match the program.   node tools/questions.mjs
import { writeFileSync } from 'node:fs';
import * as EX from '../js/core/exam.js';
import { ALARM_Q, BANK, PLACES, SHOW } from '../js/core/exam-data.js';
import { MARKS } from '../js/core/exam-record.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { GUIDE_BY_ID } from '../js/core/guided.js';
import { RELEASE } from '../js/core/version.js';
import { THING } from '../js/models/arrange.js';

const o = [], cell = (t) => String(t ?? '').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim(), pc = (x) => Math.round(100 * x);
const all = EX.allKeys(), cases = EX.caseKeys(), of = (k) => all.filter((x) => EX.question(x).kind === k).length, inComp = (c) => all.filter((k) => EX.question(k).comp.includes(c)).length;
o.push(`# Questions for the oral and practical examination at the simulator

*Generated from \`js/core/exam.js\` and \`js/core/exam-data.js\` by \`node tools/questions.mjs\` – do not edit by hand. Engine Room Simulator ${RELEASE.version}.*

The page *Examination* asks these questions: for self-study, and for an examination a person holds at the simulator. Questions and key
points are written for this simulator and its ship. They are **not the questions of an administration**, and passing here is not a
certificate; what an administration asks, and whether it accepts an examination at a simulator, it decides itself. Figures of rules are
given in short words with their source; the text of the rule in force on board counts. Limits of alarms are those of this ship.

| Kind | Number | Where it comes from |
|---|---|---|
| Question | ${of('bank')} | the bank below, with its key points |
| Alarm | ${of('al')} | the alarm system: meaning, what the plant does by itself, first measure, causes |
| Limits | ${of('rd')} | the plant at sea: normal value, alarm, slow-down, shut-down; compared with the model by every test run |
| Place | ${of('th')} | the engine room in three dimensions: where it is, what it is for, which instruments it has |
| Demonstration | ${of('gd')} | guided procedures carried out without the guide; the plant itself finds the steps that are done |
| Case | ${cases.length} | the measured signs of ${new Set(cases.map((k) => k.slice(3).split('@')[0])).size} malfunctions at sea and in port: what came first, what changed, what has happened |

**Marks.** A key point marked with **!** is essential. A question is *satisfactory* with all its essential points and ${pc(MARKS.pass)} % of its points,
*partly satisfactory* with ${pc(MARKS.part)} %, or with ${pc(MARKS.pass)} % and an essential point missing. The simulator suggests "competence shown" at ${MARKS.overall} % of all
questions (partly counts half), at least ${MARKS.fn} % in every function, no question left open and the practical part passed. These shares are
the simulator's own, not validated; the examiner can decide otherwise at every question, and the decision at the end is always that of a person
(STCW Code A-I/12, paragraph 8).

## The papers

| Examination | Table | Questions | Spread over the functions | Kinds that are always in it |
|---|---|---|---|---|
${EX.EXAMS.map((e) => `| ${e.name} | ${e.table}${e.also ? ` (with ${e.also})` : ''} | ${EX.questionsIn(e)} | ${Object.entries(e.fn).map(([f, n]) => `${EX.FN_SHORT[f]} ${n}`).join(', ')} | ${Object.entries(e.gen).map(([k, n]) => `${n} ${{ al: 'alarm', rd: 'limits', th: 'place', ft: 'case', gd: 'demonstration' }[k]}${n > 1 && k !== 'rd' ? 's' : ''}`).join(', ')} |`).join('\n')}

A paper is drawn from its number, "oow-4711" for example: the same number gives the same paper on every PC with the same release.

## Competences

Short titles in words of the simulator. The number counts questions of the bank and those made from the ship, without the cases.

| | Table | Function | Competence (short title) | Questions |
|---|---|---|---|---|
${EX.EX_COMP.map((c) => `| ${c.id} | ${c.table} | ${EX.FN_SHORT[c.fn]} | ${cell(c.title)} | ${inComp(c.id)} |`).join('\n')}
`);
o.push('## The bank\n\nEvery question stands under the first competence it belongs to; the others are named behind it.\n');
for (const c of EX.EX_COMP) {
  const l = BANK.filter((q) => q.c.split(' ')[0] === c.id); if (!l.length) continue;
  o.push(`### ${c.id} ${c.title} (${c.table})\n`);
  for (const b of l) {
    const q = EX.question(b.id); o.push(`**${b.id}. ${q.q}**${q.comp.length > 1 ? ` *(${q.comp.slice(1).join(', ')})*` : ''}\n\n${q.lines.length ? q.lines.map((x) => `> ${x}`).join('\n') + '\n\n' : ''}${q.pts.map((p) => `- ${p.e ? '**!** ' : ''}${EX.pointLine(p)}`).join('\n')}\n${q.f ? `\n*And:* ${q.f[0]} – ${q.f[1]}\n` : ''}${q.ref ? `\n*${q.ref}*\n` : ''}`);
  }
}
o.push(`## Alarms

Question: what does the alarm tell, what is done first, which causes are looked for? (any two of the causes are asked)

| Alarm | Limit | What the plant does | First measure | Usual causes |
|---|---|---|---|---|
${Object.keys(ALARM_Q).map((t) => { const q = EX.question('al:' + t), g = (s) => cell((q.pts.find((p) => p.t && p.t.startsWith(s)) || { t: '' }).t.slice(s.length)); return `| ${cell(ALARM_BY_TAG[t].text)} | ${cell(EX.limitText(t)) || '–'} | ${g('What the plant does: ')} | ${g('First: ')} | ${cell(q.pts.find((p) => p.of).of.join('; '))} |`; }).join('\n')}

## Normal values and limits

| Quantity | At sea, full away, and the limits | First measure |
|---|---|---|
${all.filter((k) => k.startsWith('rd:')).map((k) => { const q = EX.question(k), f = q.pts.find((p) => p.t.startsWith('First measure: ')); return `| ${cell(q.q.replace(/^What is the normal value of the /, '').replace(/, and at which values does something happen\?$/, ''))} | ${cell(q.pts.filter((p) => !/^(First measure|Says which)/.test(p.t)).map((p) => p.t.replace(/^Normal at sea, full away: /, '')).join('; '))} | ${f ? cell(f.t.slice(15)) : '–'} |`; }).join('\n')}

## Places

Question: where is it, what is it there for, what is looked at on the round?

| Machine | Purpose | Competences |
|---|---|---|
${Object.entries(PLACES).flatMap(([c, m]) => Object.entries(m).map(([id, t]) => `| ${cell(THING[id].n)} | ${cell(t)} | ${c.split(' ').join(', ')} |`)).join('\n')}

## Demonstrations

| Procedure | Situation | Steps | Competences |
|---|---|---|---|
${Object.entries(SHOW).map(([id, c]) => { const g = GUIDE_BY_ID[id]; return `| ${cell(g.title)} | ${cell(g.situation || '–')} | ${g.steps.length} | ${c.split(' ').join(', ')} |`; }).join('\n')}

## Cases

Malfunctions whose measured signs are used as a case. Cause, way to make sure and first measure are printed with the paper for the examiner.

${[...new Set(cases.map((k) => k.slice(3).split('@')[0]))].map((id) => `- ${cell(FAULT_BY_ID[id].name)} (${[['sea', 'at sea'], ['inport', 'in port']].filter(([c]) => cases.includes(`ft:${id}@${c}`)).map((x) => x[1]).join(', ')})`).join('\n')}
`);
const text = o.join('\n'); if (/undefined|NaN|\[object/.test(text)) { console.error('questions.mjs: a text is missing: ' + /.{60}(undefined|NaN|\[object).{20}/.exec(text)[0]); process.exit(1); }
writeFileSync(new URL('../docs/question-bank.md', import.meta.url), text); console.log(`written: docs/question-bank.md (${BANK.length} questions of the bank, ${all.length} with those of the ship, ${cases.length} cases, ${Math.round(text.length / 1024)} KB)`);
