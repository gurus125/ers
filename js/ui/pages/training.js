// Training programmes and records. Stations: the plan of the day, who is sitting here, briefing, start.
// Instructor: the programmes with their checks, groups and trainees, progress by exercise and competence,
// the sheet of the assessor, printed plan, briefing, debriefing and course record.
import { net } from '../net.js';
import { link } from '../link.js';
import { printPage } from '../print.js';
import * as TR from '../../core/training.js';
import { OUTCOME } from '../../core/exam-record.js';
import { SCENARIOS } from '../../core/scenarios.js';
import { GUIDES } from '../../core/guided.js';
import { compile } from '../../core/custom.js';
import { RELEASE } from '../../core/version.js';
import { customList } from './editor.js';
import { drill, newNumber, kindOf } from '../../core/drill.js';
import { ICS } from './info.js';
import { openKept, replayKept } from './debrief.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hm = (min) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h${Math.round(min % 60) ? ' ' + Math.round(min % 60) : ''}`);
const day10 = (iso) => String(iso || '').slice(0, 10), stamp = (iso) => String(iso || '').slice(0, 16).replace('T', ' ');
const today = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const short = (t) => String(t).replace(/^\d+\.\s*/, '');
const dim = (t) => `<span style="color:var(--dim)">${t}</span>`;
const STATE = { open: ['', '–', 'not done yet'], met: ['run', '✓', 'done'], not: ['trip', '✗', 'to be repeated'], wait: ['stby', '…', 'waits for the assessor'] };
const customEx = (id) => { const def = customList().find((c) => c.id === id); try { return def ? compile(def) : null; } catch (e) { return null; } };
const exOf = (id) => TR.exercise(id) || customEx(id);
/** The definition that is started for a session: null for an exercise of the simulator (it is known everywhere), a drill with a fresh number, or an own exercise. */
const defOf = (id) => { const sc = TR.exercise(id); return sc && sc.drill ? drill({ ...sc.drill, n: newNumber() }) : sc ? null : customList().find((c) => c.id === id); };
/** What the assessor should know about an attempt beside its score. */
const remarks = (r) => [r.left && '<span class="tag trip">left before the end</span>', r.again && '<span class="tag stby">continued from a saved state</span>', r.hold > 60 && `<span class="tag">frozen ${hm(r.hold / 60)}</span>`].filter(Boolean).join(' ');
/** Thin bar with its number beside it. */
const bar = (f, label) => `<span style="display:flex;align-items:center;gap:8px"><span style="flex:0 0 90px;height:8px;border-radius:4px;background:#0b1015;overflow:hidden"><span style="display:block;height:8px;border-radius:4px;width:${Math.round(100 * Math.max(0, Math.min(1, f)))}%;background:var(--accent)"></span></span><span>${label}</span></span>`;

// what is shown survives a rebuild of the page
const ST = { tab: 'today', prog: 'oper', group: '', cell: '', day: -1, open: '', edit: null, data: null, results: [], exams: [], roster: null, loaded: false, err: '' };

export function training(host, ui) {
  const { scn } = ui, d = document.createElement('div'); d.className = 'hpage'; host.appendChild(d);
  const q = (x) => d.querySelector(x), inst = () => !net.locked() && link.role !== 'screen';
  let dirty = false, sig = '';
  d.innerHTML = `<h2>Training Programmes &amp; Records</h2><p class="lead">Exercises get their sense within a programme: time to get to know the simulator, a briefing before and a debriefing after every exercise, less guidance from day to day, and an assessment by criteria everybody knows.</p>
    <div class="row" id="tabs" style="margin-bottom:14px"></div><div id="note"></div><div id="body"></div>`;
  const data = () => ST.data || TR.emptyTraining();
  const programmes = () => [...TR.PROGRAMMES, ...data().programmes];
  const group = () => data().groups.find((g) => g.id === ST.group) || data().groups.find((g) => g.id === data().active) || data().groups[0] || null;

  // ---------------- data ----------------
  const load = async () => {
    const was = sig;
    try {
      if (inst()) { ST.data = await net.training(); ST.results = await net.briefResults(); ST.exams = await net.exams(); } else { ST.data = null; ST.exams = []; ST.results = net.localResults(); }
      ST.roster = net.off ? null : await net.roster(); ST.err = '';
    } catch (e) { ST.err = e.message; }
    ST.loaded = true; sig = JSON.stringify([ST.data, ST.results.length, ST.exams.length, ST.roster, ST.err, net.available, inst()]);
    return sig !== was;
  };
  /** Change the training data: the change is made on a fresh copy, stored, and shown. */
  const change = async (fn, msg) => {
    const next = JSON.parse(JSON.stringify(data())); fn(next);
    try { const v = TR.validateTraining(next); await net.saveTraining(v); ST.data = v; dirty = false; if (msg) ui.toast(msg); } catch (e) { ui.toast(e.message, 'bad'); dirty = false; }
    await load(); render();
  };
  const file = (name, o) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const print = (title, html) => printPage(ui, title, html);

  // ---------------- sheets on paper and on the screen ----------------
  const briefing = (x, all) => {
    const sc = exOf(x.id); if (!sc) return '<p>This exercise of the training centre is not on this PC.</p>';
    const ic = (ICS.find((i) => i[0] === sc.ic) || [0, sc.ic])[1], n = (sc.diag || []).length;
    return `<h2>Situation</h2><p>${esc(sc.brief)}</p><p>Start: ${esc(ic)} · ${sc.minutes} minutes of plant time, about ${x.run || TR.realMinutes(sc.minutes)} minutes in the classroom · pass mark ${TR.PASS} %${x.kind === 'assess' ? ' · <b>assessment</b>: no hints, no guided procedures; the assessor decides' : ''}</p>
      <h2>Objectives and points</h2><table class="tbl"><tr><th>Objective</th><th>Points</th><th>Time</th></tr>${sc.tasks.filter((k) => all || !k.hidden).map((k) => `<tr><td>${esc(k.text)}${k.hidden ? ' <small>(closed until the end)</small>' : ''}</td><td>${k.pts}</td><td>${k.maintain ? 'throughout' : k.within !== undefined ? `within ${Math.round(((k.from || 0) + k.within) / 60)} min` : ''}</td></tr>`).join('')}</table>
      <p>Points are taken off for a black-out (15), a shut-down (10) or a slow-down (5) of the main engine and for a wrong fault report (3).${n ? ` ${n === 1 ? 'One fault' : `Up to ${n} faults`} can be found and reported for 5 points each.` : ''}${sc.drill || (sc.tasks.some((k) => k.hidden) && !all) ? ' Further objectives, about the malfunctions (found and reported, in good time, put right), are opened when the exercise has ended.' : ''}</p>
      ${all ? `<h2>For the instructor</h2>${sc.drill ? '<p>The number of the drill is drawn at the start; ALL STATIONS gives every station the same. To choose the number, to give each station another one, or to see the solution: page <i>Classroom network</i>, card <i>Watch drill</i>.</p>' : ''}<p>Works on: ${TR.competences(x.id).map((c) => `${TR.COMP_BY_ID[c].table} ${esc(TR.COMP_BY_ID[c].title.toLowerCase())}`).join(' · ') || 'not stated'}</p>${(sc.hints || []).length ? `<ol>${sc.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}<h2>Questions for the debriefing</h2><ul>${TR.questions(x.id).map((h) => `<li>${esc(h)}</li>`).join('') || '<li>What happened, why, and what would you do differently?</li>'}</ul>` : ''}`;
  };
  const peers = () => `<h2>Observations</h2><p><small>Each trainee observes one other during the exercise. 0 ${TR.SCALE[0]} · 1 ${TR.SCALE[1]} · 2 ${TR.SCALE[2]} · 3 ${TR.SCALE[3]} · 4 ${TR.SCALE[4]}</small></p><table><tr><th>What to look for</th>${[1, 2, 3, 4].map(() => '<th style="width:14%">Name:<br><br></th>').join('')}</tr>${TR.OBSERVE.map(([, n, t]) => `<tr><td><b>${n}</b><br><small>${t}</small></td><td></td><td></td><td></td><td></td></tr>`).join('')}</table>`;
  const planPrint = (P) => `<h1>${esc(P.title)}</h1><p>${esc(P.level)} · ${P.tables.join(', ')} · ${P.days.length} day${P.days.length > 1 ? 's' : ''} · ${(TR.programmeMinutes(P) / 60).toFixed(1)} hours${data().centre.name ? ' · ' + esc(data().centre.name) : ''}</p><h2>The trainees learn to</h2><ul>${P.aims.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>${P.note ? `<p>${esc(P.note)}</p>` : ''}
    ${P.days.map((x, i) => `<h2>Day ${i + 1} · ${esc(x.title)} · ${hm(TR.dayMinutes(x))}</h2><table><tr><th style="width:120px">Kind</th><th>Session</th><th style="width:200px">Briefing + planning + exercise + debriefing</th><th style="width:70px">Minutes</th><th style="width:80px">Guidance</th></tr>${TR.daySessions(x).map((s) => `<tr><td>${TR.KINDS[s.kind]}</td><td>${esc(short(s.title))}${s.points && s.points.length ? `<br><small>${s.points.map(esc).join('; ')}</small>` : ''}</td><td>${s.run ? `${s.brief} + ${s.plan} + ${s.run} + ${s.deb}` : ''}</td><td>${s.min}</td><td>${s.kind === 'exercise' ? TR.GUIDANCE[s.guid] : s.kind === 'assess' ? 'none' : ''}</td></tr>`).join('')}</table>`).join('')}
    <h2>Competences</h2><table><tr><th>Table of the STCW Code</th><th>Competence (short title)</th><th>Trained in exercises</th><th>Assessed</th></tr>${compRows(P).map((c) => `<tr><td>${c.table}</td><td>${esc(c.title)}${c.sim ? '' : ' *'}</td><td>${c.train}</td><td>${c.assess || '–'}</td></tr>`).join('')}</table><p><small>* The table names other methods than a simulator for the demonstration of this competence: the exercises train it. The programme is a proposal of the simulator; the training centre adapts it and has its course approved by its administration. Engine Room Simulator release ${RELEASE.version}.</small></p>`;
  const compRows = (P) => { const cov = TR.coverage(P); return TR.COMP.filter((c) => cov[c.id]).map((c) => ({ ...c, train: cov[c.id].train.length, assess: cov[c.id].assess.length, ids: cov[c.id].train.concat(cov[c.id].assess) })); };
  const recordPrint = (r) => `<h1>Record of simulator training</h1><p>${r.centre ? esc(r.centre) : 'Training centre: ______________________________'}</p>
    <table><tr><td style="width:25%">Name</td><td><b>${esc(r.name)}</b></td><td style="width:18%">Number</td><td>${esc(r.no) || '–'}</td></tr><tr><td>Programme</td><td>${esc(r.programme)}</td><td>Level</td><td>${esc(r.level)}</td></tr><tr><td>Group</td><td>${esc(r.group)}${r.from ? ', from ' + esc(r.from) : ''}</td><td>STCW Code</td><td>${r.tables.join(', ')}</td></tr><tr><td>Days attended</td><td>${r.days.filter((x) => x.here).length} of ${r.days.length}</td><td>At the simulator</td><td>${r.hours.toFixed(1)} h of exercises recorded (programme ${r.planned.toFixed(1)} h with briefing and debriefing)</td></tr></table>
    <h2>Exercises</h2><table><tr><th>Exercise</th><th>Kind</th><th>Last attempt</th><th>Attempts</th><th>Best score</th><th>Result</th></tr>${r.ex.map((x) => `<tr><td>${esc(short(x.title))}</td><td>${TR.KINDS[x.kind]}</td><td style="white-space:nowrap">${day10(x.at) || '–'}</td><td>${x.n || '–'}</td><td>${x.best === null ? '–' : x.best + ' %'}</td><td>${x.kind === 'assess' && x.dec ? TR.DECISIONS[x.dec.dec] : STATE[x.state][2]}</td></tr>`).join('')}${r.extra.map((x) => `<tr><td>${esc(short(x.title))}</td><td>additional</td><td>${day10(x.at)}</td><td>1</td><td>${x.score} %</td><td>${x.score >= TR.PASS ? 'done' : ''}</td></tr>`).join('')}</table><p>Guided procedures carried out: ${r.gdone} of ${r.guides}. Pass mark of the exercises ${TR.PASS} %.</p>
    <h2>Competences worked on</h2><table><tr><th>Table</th><th>Competence (short title)</th><th>Exercises passed</th></tr>${r.comp.map((c) => `<tr><td>${c.table}</td><td>${esc(c.title)}${c.sim ? '' : ' *'}</td><td>${c.have} of ${c.need}</td></tr>`).join('')}</table><p><small>* The table names other methods than a simulator for the demonstration of this competence.</small></p>
    ${r.sheets.length ? `<h2>Assessor</h2>${r.sheets.map((x) => `<p><b>${esc(short(x.title))}</b>: ${TR.DECISIONS[x.dec]}. ${TR.OBSERVE.filter(([k]) => x.obs[k]).map(([k, n]) => `${n} ${TR.SCALE[x.obs[k]]}`).join(' · ')}${x.rem ? `<br>${esc(x.rem)}` : ''}<br><small>${esc(x.by)} ${day10(x.at)}</small></p>`).join('')}` : ''}
    ${r.exams.length ? `<h2>Examinations at the simulator</h2>${r.exams.map((x) => `<p>${day10(x.at)}, paper ${esc(x.no)}: ${x.pct} % (${Object.values(x.v || {}).filter(Boolean).length} of ${x.n} questions marked)${x.prac && x.prac.score !== null ? `, practical part ${x.prac.score} %` : ''}. <b>${OUTCOME[x.dec] || 'no decision'}</b> <small>${esc(x.by)}</small></p>`).join('')}` : ''}
    <p><b>${r.complete ? 'All exercises and assessments of the programme were completed.' : 'The programme has not been completed.'}</b></p>
    <p><small>This record lists the work of the person named above at the engine-room simulator. It is not a certificate of competency or proficiency and does not replace the approval of the course by the administration. Simulator: Engine Room Simulator, release ${esc(r.release)}. Approval or certificate of the simulator, stated by the training centre: ${esc(r.approval) || 'none stated'}.</small></p>
    <table class="sg"><tr><td>Instructor${r.instructor ? ': ' + esc(r.instructor) : ''}</td><td>Assessor${r.assessor ? ': ' + esc(r.assessor) : ''}</td><td>Trainee</td></tr></table>`;

  // ---------------- today at this station ----------------
  const VIEW = {};
  const plan = () => { const r = ST.roster, P = r ? TR.programmeOf({ programmes: r.programme ? [r.programme] : [] }, r.group.prog) : null; return P || TR.programmeOf(data(), ST.prog) || TR.PROGRAMMES[0]; };
  const curDay = (P) => Math.max(0, Math.min(P.days.length - 1, ST.day >= 0 ? ST.day : ST.roster ? TR.dayOf(ST.roster.group, today()) : 0));
  const mine = (x, P) => {
    const w = net.who.w.length ? net.who.w : [{ id: '', name: net.name }];
    return w.map((p) => { if (x.kind === 'guide') return TR.resultsOf(ST.results, p).some((r) => r.kind === 'guide' && r.exercise === x.id) ? '<span class="tag run">✓ done</span>' : ''; const e = TR.traineeProgress({ days: [{ list: [{ kind: x.kind, id: x.id }] }] }, ST.results, data().sheets, p).ex[0]; if (!e || !e.n) return ''; const s = STATE[e.state]; return `<span class="tag ${s[0]}" title="${esc(p.name)}: ${s[2]}, ${e.n} attempt${e.n > 1 ? 's' : ''}">${s[1]} ${e.best} %</span>`; }).filter(Boolean).join(' ') || dim('–');
  };
  const sessionRows = (P, i, act) => TR.daySessions(P.days[i]).map((x, k) => {
    const key = `${i}:${k}`, ex = x.kind === 'exercise' || x.kind === 'assess', member = link.role === 'member' && !link.inst;
    return `<tr><td><span class="tag" style="white-space:nowrap">${TR.KINDS[x.kind]}</span></td><td><b>${esc(short(x.title))}</b>${x.points && x.points.length ? `<br><small style="color:var(--dim)">${x.points.map(esc).join(' · ')}</small>` : ''}${ex && x.ok ? `<br><small style="color:var(--dim)">briefing ${x.brief}${x.plan ? ` · planning ${x.plan}` : ''} · exercise ${x.run} · debriefing ${x.deb} min${x.kind === 'exercise' ? ` · guidance: ${TR.GUIDANCE[x.guid]}` : ''}</small>` : ''}${x.ok ? '' : ' <span class="tag trip">not in this release</span>'}</td><td style="white-space:nowrap">${hm(x.min)}</td>
      ${act ? `<td style="white-space:nowrap">${ex || x.kind === 'guide' ? mine(x, P) : ''}</td><td style="white-space:nowrap;text-align:right">${ex ? `<button data-brief="${key}" class="${ST.open === key ? 'on' : ''}">BRIEFING</button> ` : ''}${x.ok && (ex || x.kind === 'guide') && !member && link.role !== 'screen' ? `<button data-run="${key}" class="green">START</button>${inst() && net.available === true ? ` <button data-all="${key}" title="Start on all other stations of the classroom">ALL STATIONS</button>` : ''}` : ''}</td>` : `<td>${ex ? TR.competences(x.id).map((c) => `<span title="${esc(TR.COMP_BY_ID[c].title)}">${c}</span>`).join(' ') : ''}</td>`}</tr>
      ${act && ST.open === key ? `<tr><td colspan="5" style="background:#101820"><div class="hpage" style="padding:4px 6px 10px;max-width:none">${briefing(x, inst()).replace(/<h2>/g, '<h3>').replace(/<\/h2>/g, '</h3>')}<div class="row" style="margin-top:10px"><button data-pbrief="${key}">PRINT BRIEFING</button>${inst() ? `<button data-pdeb="${key}">PRINT DEBRIEFING AND OBSERVATION SHEET</button>` : ''}</div></div></td></tr>` : ''}`;
  }).join('');
  VIEW.today = () => {
    const P = plan(), i = curDay(P), r = ST.roster, w = net.who.w;
    const chips = (r ? r.trainees : []).map((t) => `<button data-who="${esc(t.id)}" class="${w.some((x) => x.id === t.id) ? 'on' : ''}">${esc(t.name)}</button>`).join('') + w.filter((x) => !r || !r.trainees.some((t) => t.id === x.id)).map((x) => `<button data-off="${esc(x.name)}" class="on" title="Click to take the name off">${esc(x.name)} ✕</button>`).join('');
    return `<div class="card"><h3 style="margin-top:0">At this station</h3><div class="row">${chips}<input id="wn" maxlength="80" style="width:180px" placeholder="${r ? 'somebody else' : 'name'}"><button id="wadd">ADD</button></div>
        <p style="margin:8px 0 0;color:var(--dim)">${w.length ? `Results are recorded for the ${w.length === 1 ? 'person' : w.length + ' people'} marked here.` : `Nobody is marked: results are recorded under the name of the station, <b>${esc(net.name)}</b>.`}</p></div>
      <div class="card" style="margin-top:14px"><div class="row"><div><h3 style="margin:0">${r ? `${esc(r.group.title)} · ` : ''}${esc(P.title)}</h3><div style="margin-top:4px">Day ${i + 1} of ${P.days.length} · <b>${esc(P.days[i].title)}</b> · ${hm(TR.dayMinutes(P.days[i]))}</div></div><span class="spacer"></span>
        ${r ? '' : `<label>Self-study</label><select id="self" style="max-width:330px">${programmes().map((p) => `<option value="${esc(p.id)}" ${p.id === P.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select>`}<button data-day="-1" ${i ? '' : 'disabled'}>◀</button><button data-day="1" ${i < P.days.length - 1 ? '' : 'disabled'}>▶</button></div>
        <table class="tbl" style="margin-top:10px"><thead><tr><th style="width:130px">Kind</th><th>Session</th><th>Time</th><th>${w.length ? 'Done here' : 'This station'}</th><th></th></tr></thead><tbody>${sessionRows(P, i, true)}</tbody></table></div>`;
  };

  // ---------------- programmes ----------------
  const finding = (l) => (l.length ? `<div>${l.map((c) => `<div style="margin:3px 0"><span class="tag ${c.bad ? 'trip' : 'stby'}">${c.bad ? '✗' : '!'} ${c.ref === 'own' ? 'day' : 'A-I/12 ' + c.ref}</span> ${esc(c.text)}</div>`).join('')}</div>` : '<div><span class="tag run">✓</span> Time to get to know the simulator, briefing, planning and debriefing, guidance and assessment: nothing to remark after section A-I/12 of the STCW Code.</div>');
  const level = (p) => `${esc(p.level)} · ${p.days.length} day${p.days.length > 1 ? 's' : ''} · ${(TR.programmeMinutes(p) / 60).toFixed(0)} h`;
  VIEW.prog = () => {
    if (ST.edit) return editor();
    const P = programmes().find((p) => p.id === ST.prog) || TR.PROGRAMMES[0], cov = compRows(P);
    return `<div class="row" style="align-items:stretch;gap:14px;flex-wrap:wrap"><div class="card" style="flex:1 1 280px;min-width:260px;display:flex;flex-direction:column;gap:6px">${programmes().map((p) => `<button data-prog="${esc(p.id)}" class="${p.id === P.id ? 'on' : ''}" style="text-align:left;white-space:normal;line-height:1.35"><b>${esc(p.title)}</b><br><small style="color:var(--dim)">${level(p)}${p.own ? ' · own' : ''}</small></button>`).join('')}</div>
      <div class="card" style="flex:3 1 640px;min-width:380px"><h3 style="margin:0 0 6px">${esc(P.title)}</h3><div style="color:var(--dim)">${level(P)} · ${P.tables.map((t) => `<span title="${esc(TR.TABLES[t])}">${t}</span>`).join(', ')}</div><ul style="margin:8px 0;padding-left:20px;line-height:1.5">${P.aims.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>${P.note ? `<p>${esc(P.note)}</p>` : ''}${finding(TR.checkProgramme(P))}
        <div class="row" style="margin:12px 0"><button data-pplan="1">PRINT THE PLAN</button>${inst() ? `<button data-copy="1">COPY AS OWN PROGRAMME</button>${P.own ? '<button data-edit="1" class="on">EDIT</button><button data-pdel="1">DELETE</button>' : ''}` : ''}</div>
        ${P.days.map((x, i) => `<h3>Day ${i + 1} · ${esc(x.title)} <span style="color:var(--dim);text-transform:none;letter-spacing:0;font-weight:400">${hm(TR.dayMinutes(x))}</span></h3><table class="tbl" style="table-layout:fixed"><colgroup><col style="width:140px"><col><col style="width:76px"><col style="width:110px"></colgroup><tbody>${sessionRows(P, i, false)}</tbody></table>`).join('')}
        <h3>Competences of the STCW Code</h3><table class="tbl"><thead><tr><th>Table</th><th>Competence (short title)</th><th>Exercises</th><th>Assessed</th><th>Demonstration on a simulator</th></tr></thead><tbody>${cov.map((c) => `<tr><td style="white-space:nowrap">${c.table} ${dim(c.id)}</td><td>${esc(c.title)}</td><td>${c.train || '–'}</td><td>${c.assess || '–'}</td><td>${c.sim ? 'among the methods of the table' : dim('training only: other methods')}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  // ---------------- editor of an own programme ----------------
  const editor = () => {
    const P = ST.edit, opt = (l, v) => l.map(([a, n]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(n)}</option>`).join(''), own = customList();
    let chk = []; try { chk = TR.checkProgramme(TR.validateProgramme(P)); } catch (e) { chk = [{ bad: true, ref: '6', text: e.message }]; }
    const num = (i, k, f, v) => `<input data-f="${i}:${k}:${f}" type="number" min="0" max="480" value="${v}" style="width:58px">`;
    return `<div class="card"><div class="row"><label>Title</label><input data-t="title" value="${esc(P.title)}" maxlength="120" style="flex:1 1 320px"><label>Level</label><select data-t="level">${opt(['Operational', 'Operational / Management', 'Management', 'Electro-technical'].map((x) => [x, x]), P.level)}</select><button data-esave="1" class="green on">SAVE</button><button data-ecancel="1">CANCEL</button></div>
      <div class="row" style="margin-top:8px"><label>Aims, one per line</label><textarea data-t="aims" rows="3" style="flex:1">${esc(P.aims.join('\n'))}</textarea></div><div class="row" style="margin-top:8px"><label>Tables</label>${Object.keys(TR.TABLES).map((t) => `<button data-tab="${t}" class="${P.tables.includes(t) ? 'on' : ''}" title="${esc(TR.TABLES[t])}">${t}</button>`).join('')}</div>
      <div style="margin-top:10px">${finding(chk)}</div></div>
      ${P.days.map((x, i) => `<div class="card" style="margin-top:12px"><div class="row"><b>Day ${i + 1}</b><input data-dt="${i}" value="${esc(x.title)}" maxlength="120" style="flex:1"><span>${hm(TR.dayMinutes(x))}</span><button data-dday="${i}">REMOVE DAY</button></div>
        <table class="tbl" style="margin-top:8px"><tbody>${x.list.map((s0, k) => { const s = TR.session(s0), ex = s.kind === 'exercise' || s.kind === 'assess'; return `<tr><td style="width:110px">${TR.KINDS[s.kind]}</td><td>${ex || s.kind === 'guide' ? esc(short(s.title)) : `<input data-f="${i}:${k}:title" value="${esc(s.title)}" maxlength="160" style="width:100%">`}</td><td style="white-space:nowrap">${ex ? `${dim('briefing')} ${num(i, k, 'brief', s.brief)} ${dim('planning')} ${num(i, k, 'plan', s.plan)} ${dim('exercise')} ${num(i, k, 'run', s.run)} ${dim('debriefing')} ${num(i, k, 'deb', s.deb)}${s.kind === 'exercise' ? ` ${dim('guidance')} <select data-f="${i}:${k}:guid">${opt(TR.GUIDANCE.map((g, n) => [String(n), g]), String(s.guid))}</select>` : ''}` : `${num(i, k, 'min', s.min)} min`}</td><td style="white-space:nowrap;text-align:right"><button data-mv="${i}:${k}:-1" title="earlier">▲</button> <button data-mv="${i}:${k}:1" title="later">▼</button> <button data-rm="${i}:${k}" title="remove">✕</button></td></tr>`; }).join('')}</tbody></table>
        <div class="row" style="margin-top:8px"><label>Add</label><select data-addsel="${i}" style="max-width:560px"><optgroup label="Without the simulator"><option value="intro">Introduction, lecture</option><option value="review">Review</option></optgroup><optgroup label="Guided procedures">${GUIDES.map((g) => `<option value="guide:${g.id}">${esc(g.title)}</option>`).join('')}</optgroup><optgroup label="Exercises">${SCENARIOS.map((s) => `<option value="exercise:${s.id}">${esc(s.title)}</option>`).join('')}</optgroup>${own.length ? `<optgroup label="Exercises of this training centre">${own.map((s) => `<option value="exercise:${esc(s.id)}">★ ${esc(s.title)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Watch drills, the number is drawn at the start">${TR.DRILLS.map((id) => `<option value="exercise:${id}">${esc(TR.exercise(id).title)}</option>`).join('')}</optgroup><optgroup label="Exercises as an assessment">${SCENARIOS.map((s) => `<option value="assess:${s.id}">${esc(s.title)}</option>`).join('')}</optgroup><optgroup label="Watch drills as an assessment">${TR.DRILLS.map((id) => `<option value="assess:${id}">${esc(TR.exercise(id).title)}</option>`).join('')}</optgroup></select><button data-add="${i}" class="on">ADD</button></div></div>`).join('')}
      <div class="row" style="margin-top:12px"><button data-newday="1">ADD A DAY</button></div>`;
  };

  // ---------------- groups ----------------
  VIEW.group = () => {
    const D = data(), g = ST.group === 'new' ? null : group(), v = g || { id: '', title: '', prog: ST.prog, from: today(), instructor: '', assessor: '', trainees: [] };
    return `<div class="row" style="align-items:stretch;gap:14px;flex-wrap:wrap"><div style="flex:1 1 280px;min-width:260px;display:flex;flex-direction:column;gap:14px">
        <div class="card" style="display:flex;flex-direction:column;gap:6px"><h3 style="margin:0">Groups</h3>${D.groups.map((x) => `<button data-grp="${esc(x.id)}" class="${g && x.id === g.id ? 'on' : ''}" style="text-align:left"><b>${esc(x.title)}</b>${x.id === D.active ? ' <span class="tag run">active</span>' : ''}<br><small style="color:var(--dim)">${esc((TR.programmeOf(D, x.prog) || {}).title || 'no programme')} · ${x.trainees.length} trainees · ${esc(x.from)}</small></button>`).join('') || dim('No group yet.')}<button data-grp="new" class="${g ? '' : 'on'}">NEW GROUP</button></div>
        <div class="card"><h3 style="margin:0 0 8px">Training centre</h3><div class="kv"><span>Name</span><input id="cname" value="${esc(D.centre.name)}" maxlength="120"><span>Approval of the simulator</span><input id="cappr" value="${esc(D.centre.approval)}" maxlength="200" placeholder="number and issuer, printed on the records"></div><div class="row" style="margin-top:8px"><button id="csave">SAVE</button></div></div>
        <div class="card"><h3 style="margin:0 0 8px">File</h3><div class="row"><button id="texp">EXPORT ALL</button><button id="timp">IMPORT…</button><input type="file" id="tfile" accept=".json" hidden></div><p style="margin:8px 0 0;color:var(--dim);font-size:12.5px">Groups, own programmes and sheets of the assessor, for a copy or to bring them to another PC.</p></div></div>
      <div class="card" style="flex:2 1 560px;min-width:380px"><h3 style="margin:0 0 10px">${g ? esc(g.title) : 'New group'}</h3>
        <div class="kv" style="grid-template-columns:150px 1fr;gap:8px 14px;align-items:center"><span>Name of the group</span><input id="gt" value="${esc(v.title)}" maxlength="80"><span>Programme</span><select id="gp">${programmes().map((p) => `<option value="${esc(p.id)}" ${p.id === v.prog ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select><span>First day</span><input id="gf" type="date" value="${esc(v.from)}" style="width:160px"><span>Instructor</span><input id="gi" value="${esc(v.instructor)}" maxlength="80"><span>Assessor</span><input id="ga" value="${esc(v.assessor)}" maxlength="80"><span>Trainees</span><textarea id="gn" rows="${Math.max(6, Math.min(16, v.trainees.length + 2))}" placeholder="One per line: name; number (seafarer's book, course number …)">${esc(v.trainees.map((t) => t.name + (t.no ? '; ' + t.no : '')).join('\n'))}</textarea></div>
        <div class="row" style="margin-top:12px"><button id="gsave" class="green on">SAVE</button>${g ? (g.id === D.active ? '<button id="gact">CLOSE FOR THE STATIONS</button>' : '<button id="gact" class="on">OPEN FOR THE STATIONS</button>') + '<button id="gdel">DELETE GROUP</button>' : ''}</div>
        <p style="color:var(--dim);margin:12px 0 0">The stations of the classroom show the plan and the names of the group that is open, to mark who is sitting there.</p>
        ${g && g.trainees.length ? `<h3>Personal data</h3><p style="margin:0 0 8px;color:var(--dim)">Names, scores and the remarks of the assessor are kept ${net.available === true ? 'in files on the PC that runs the classroom server' : 'in this browser'}, nowhere else. How long they are kept is decided by the training centre and its administration. A person can be taken out: the results stay for the statistics, without the name.</p><div class="row"><select id="gone">${g.trainees.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select><button id="gforget">TAKE OUT OF ALL RECORDS</button></div>` : ''}</div></div>`;
  };

  // ---------------- progress ----------------
  const cellOf = () => { const [t, kind, id] = ST.cell.split('|'); return { t, kind, id }; };
  const sheet = (g, t, r) => {
    const key = TR.resultKey(r), s = data().sheets.find((x) => x.key === key && x.who === t.id) || { obs: {}, dec: r.score >= TR.PASS ? 'met' : 'more', by: g.assessor, rem: '' };
    return `<div class="card" style="margin-top:10px;background:#101820" data-sheet="${esc(key)}"><b>Sheet of the assessor</b> · ${esc(t.name)} · ${esc(short(r.title))} · ${stamp(r.at)}<table class="tbl" style="margin-top:8px"><tbody>${TR.OBSERVE.map(([k, n, x]) => `<tr><td><b>${n}</b><br><small style="color:var(--dim)">${x}</small></td><td><select data-obs="${k}">${TR.SCALE.map((w, i) => `<option value="${i}" ${(s.obs[k] || 0) === i ? 'selected' : ''}>${i} ${w}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:8px"><label>Decision</label><select id="sdec">${Object.entries(TR.DECISIONS).map(([k, n]) => `<option value="${k}" ${k === s.dec ? 'selected' : ''}>${n}</option>`).join('')}</select><label>Assessor</label><input id="sby" value="${esc(s.by)}" maxlength="80"></div>
      <div class="row" style="margin-top:8px"><label>Remark</label><textarea id="srem" rows="2" maxlength="600" style="flex:1">${esc(s.rem)}</textarea><button id="ssave" class="green on">SAVE SHEET</button></div></div>`;
  };
  VIEW.progress = () => {
    const D = data(), g = group(); if (!g) return `<div class="card">No group yet. <button data-tabgo="group">Groups &amp; trainees</button></div>`;
    const P = TR.programmeOf(D, g.prog); if (!P) return `<div class="card">The programme of ${esc(g.title)} does not exist any more. <button data-tabgo="group">Groups &amp; trainees</button></div>`;
    const R = TR.groupProgress(D, g, ST.results), ex = TR.exercisesOf(P), c = cellOf(), me = R.find((x) => x.t.id === c.t) || R[0];
    const cell = (x, e) => { const s = STATE[x.state], key = `${''}${e}`; return `<button data-cell="${esc(key)}" class="tag ${s[0]}" style="border:1px solid ${ST.cell === key ? 'var(--accent)' : 'transparent'};min-width:62px" title="${s[2]}${x.n ? ` · ${x.n} attempt${x.n > 1 ? 's' : ''}, last ${x.last} %` : ''}">${x.n ? `${s[1]} ${x.best}` : s[1]}</button>`; };
    const att = me ? me.all.filter((r) => r.kind !== 'guide' && kindOf(r.exercise) === c.id && (c.kind === 'assess' ? r.mode === 'assess' : r.mode !== 'assess')) : [];
    let dayNow = -1; const cols = R.length + 1;
    return `<div class="card"><div class="row"><label>Group</label><select id="pg">${D.groups.map((x) => `<option value="${esc(x.id)}" ${x.id === g.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select><span>${esc(P.title)}</span><span class="spacer"></span><button id="pall" ${R.length ? '' : 'disabled'}>PRINT ALL COURSE RECORDS</button></div>
        <div style="overflow:auto;max-height:62vh;margin-top:10px"><table class="tbl"><thead><tr><th style="position:sticky;top:0;background:var(--panel)">Exercise</th>${R.map((x) => `<th style="position:sticky;top:0;background:var(--panel);text-transform:none;font-size:12px"><button data-person="${esc(x.t.id)}" class="${me && x.t.id === me.t.id ? 'on' : ''}" style="padding:3px 7px">${esc(x.t.name)}</button></th>`).join('')}</tr></thead><tbody>
        ${ex.map((e, k) => { const head = e.day !== dayNow ? (dayNow = e.day, `<tr><td colspan="${cols}" style="background:#101820;color:var(--dim)">Day ${e.day + 1} · ${esc(P.days[e.day].title)}</td></tr><tr><td style="color:var(--dim)">attended</td>${R.map((x) => `<td><input type="checkbox" data-att="${esc(x.t.id)}:${e.day}" ${x.t.days[e.day] ? 'checked' : ''}></td>`).join('')}</tr>`) : ''; return `${head}<tr><td>${esc(short(e.title))}${e.kind === 'assess' ? ' <span class="tag">assessment</span>' : ''}</td>${R.map((x) => `<td>${cell(x.ex[k], `${x.t.id}|${e.kind}|${e.id}`)}</td>`).join('')}</tr>`; }).join('')}
        <tr><td><b>Done</b></td>${R.map((x) => `<td><b>${x.done} of ${x.ex.length}</b>${x.wait ? ` <span class="tag stby">${x.wait} … assessor</span>` : ''}</td>`).join('')}</tr><tr><td>Guided procedures carried out</td>${R.map((x) => `<td>${x.gdone} of ${x.guides}</td>`).join('')}</tr><tr><td>Hours at the simulator (real time of the exercises)</td>${R.map((x) => `<td>${x.hours.toFixed(1)} h</td>`).join('')}</tr></tbody></table></div>
        <div class="row" style="margin-top:8px;font-size:12px;color:var(--dim)">${Object.values(STATE).map((s) => `<span><span class="tag ${s[0]}">${s[1]}</span> ${s[2]}</span>`).join('')}<span>best score in per cent; pass mark ${TR.PASS}</span></div></div>
      ${me ? `<div class="grid g2" style="margin-top:14px;align-items:start"><div class="card"><h3 style="margin-top:0">${esc(me.t.name)} · competences</h3><table class="tbl"><thead><tr><th>Table</th><th>Competence (short title)</th><th>Exercises passed</th></tr></thead><tbody>${TR.COMP.filter((k) => me.comp[k.id]).map((k) => `<tr><td style="white-space:nowrap">${k.table} ${dim(k.id)}</td><td>${esc(k.title)}</td><td>${bar(me.comp[k.id].have / me.comp[k.id].need, `${me.comp[k.id].have} of ${me.comp[k.id].need}`)}</td></tr>`).join('')}</tbody></table><div class="row" style="margin-top:10px"><button id="prec" class="on">PRINT COURSE RECORD</button></div></div>
        <div class="card"><h3 style="margin-top:0">${esc(me.t.name)} · ${c.id && c.t === me.t.id ? esc(short((exOf(c.id) || { title: c.id }).title)) : 'attempts'}</h3>${c.id && c.t === me.t.id ? (att.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Score</th><th>Real time</th><th title="Number of alarms, and the time within which half of them were acknowledged">Alarms</th><th>With</th><th>Remark</th><th></th></tr></thead><tbody>${att.map((r) => `<tr><td>${stamp(r.at)}</td><td><span class="tag ${r.score >= TR.PASS ? 'run' : 'trip'}">${r.score} %</span></td><td>${r.real ? hm(r.real / 60) : '–'}</td><td>${r.al ? `${r.al.n}${r.al.ack ? `, ${r.al.med} s` : ''}` : '–'}</td><td>${esc((r.who || []).filter((w) => w.id !== me.t.id && w.name !== me.t.name).map((w) => w.name).join(', ')) || '–'}</td><td>${remarks(r)}</td><td style="white-space:nowrap">${r.course ? `<button class="sm" data-course="${esc(TR.resultKey(r))}">COURSE</button>` : ''}${r.rec ? ` <button class="sm" data-rec="${esc(TR.resultKey(r))}">REPLAY</button>` : ''}</td></tr>`).join('')}</tbody></table>${sheet(g, me.t, att[att.length - 1])}` : dim('Not done yet.')) : dim('Choose an exercise of this trainee in the table above: the attempts and the sheet of the assessor are shown here.')}</div></div>` : ''}`;
  };

  // ---------------- exercises in numbers ----------------
  VIEW.stats = () => {
    const l = TR.exerciseStats(ST.results).sort((a, b) => b.n - a.n);
    return `<div class="card"><p style="margin:0 0 10px;color:var(--dim)">All results of the training centre, to judge the exercises rather than the people. A first attempt that nearly everybody passes, or nobody, says something about the exercise, its briefing or its pass mark. The grading of a simulator is to be used with care until experience has validated it (STCW Code A-I/12, paragraph 8).</p>
      ${l.length ? `<table class="tbl"><thead><tr><th>Exercise</th><th>Attempts</th><th>Assessments</th><th>Trainees or teams</th><th>First attempt: mean score</th><th>First attempt: passed</th><th>Real time, median</th><th>Planned</th></tr></thead><tbody>${l.map((x) => `<tr><td>${esc(short(x.title))}</td><td>${x.n}</td><td>${x.assess || '–'}</td><td>${x.people}</td><td>${Math.round(x.mean)} %</td><td>${bar(x.pass, Math.round(100 * x.pass) + ' %')}</td><td>${x.real ? Math.round(x.real) + ' min' : '–'}</td><td>${x.planned ? x.planned + ' min' : '–'}</td></tr>`).join('')}</tbody></table>` : dim('No results yet.')}</div>`;
  };

  // ---------------- drawing and actions ----------------
  const TABS = [['today', 'TODAY AT THIS STATION'], ['prog', 'PROGRAMMES'], ['group', 'GROUPS & TRAINEES', 1], ['progress', 'PROGRESS & RECORDS', 1], ['stats', 'EXERCISES IN NUMBERS', 1]];
  const render = () => {
    if (!inst()) { ST.edit = null; if (TABS.some((t) => t[0] === ST.tab && t[2])) ST.tab = 'today'; }
    const y = host.scrollTop;
    q('#tabs').innerHTML = TABS.filter((t) => !t[2] || inst()).map(([k, n]) => `<button data-tabgo="${k}" class="${ST.tab === k ? 'on' : ''}">${esc(n)}</button>`).join('');
    q('#note').innerHTML = ST.err ? `<div class="card" style="margin-bottom:14px"><span class="tag trip">no data</span> ${esc(ST.err)}</div>` : inst() && net.available === true && !net.pinRequired && ST.tab !== 'today' ? '<div class="card" style="margin-bottom:14px"><span class="tag stby">!</span> The server runs without an instructor PIN: everybody in the network can read the records of the trainees. Start it with <code>--pin</code> before names are entered.</div>' : '';
    q('#body').innerHTML = !ST.loaded ? '<div class="card">Loading …</div>' : VIEW[ST.tab](); host.scrollTop = y;
  };
  const at = (key) => { const [i, k] = key.split(':').map(Number), P = plan(); return { P, x: TR.session(P.days[i].list[k]) }; };
  const opts = (x, P) => ({ prog: P.id, ...(x.kind === 'assess' ? { mode: 'assess' } : {}) });
  const run = ({ P, x }) => ui.confirm(`Start "${esc(short(x.title))}"${x.kind === 'assess' ? ' as an assessment' : ''}? The present plant state is replaced.`, async () => {
    if (x.kind === 'guide') return ui.guidePrepare(x.id);
    const sc = TR.exercise(x.id); let def = null; try { def = defOf(x.id); } catch (e) { return ui.toast(e.message, 'bad'); }
    if (!sc && !def) return ui.toast('This exercise of the training centre is not on this PC: load it on the page Exercise editor', 'bad');
    await ui.loadIC((sc || def).ic); if (def) scn.startCustom(def, opts(x, P)); else scn.start(sc.id, opts(x, P)); return ui.go('assess');
  });
  const all = async ({ P, x }) => {
    try { const def = x.kind === 'guide' ? null : defOf(x.id), n = await net.send(['all'], x.kind === 'guide' ? { type: 'guide', id: x.id } : { type: 'scenario', id: def ? def.id : x.id, ...(def ? { def } : {}), opt: opts(x, P) }); ui.toast(`${short(def ? def.title : x.title)} → ${n} station${n === 1 ? '' : 's'}`); } catch (e) { ui.toast(e.message, 'bad'); }
  };
  const person = (g) => { const c = cellOf(); return g.trainees.find((t) => t.id === c.t) || g.trainees[0]; };
  const E = () => ST.edit;
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || !d.contains(b)) return undefined; const x = b.dataset;
    const redo = () => { dirty = false; render(); };
    if (x.tabgo) { ST.tab = x.tabgo; ST.edit = null; dirty = false; render(); if (await load()) render(); return undefined; }
    if (x.course || x.rec) { const r = ST.results.find((y) => TR.resultKey(y) === (x.course || x.rec)); return !r ? undefined : x.rec ? replayKept(ui, r, { page: 'overview' }) : openKept(ui, r); }
    // today
    if (x.who) { const t = ST.roster.trainees.find((y) => y.id === x.who), w = net.who.w.filter((y) => y.id !== x.who); net.setWho(w.length < net.who.w.length ? w : [...w, t], ST.roster.group.id); return redo(); }
    if (x.off) { net.setWho(net.who.w.filter((y) => y.name !== x.off), net.who.g); return redo(); }
    if (b.id === 'wadd') { const n = q('#wn').value.trim(); if (n) net.setWho([...net.who.w, { id: '', name: n }], net.who.g); return redo(); }
    if (x.day) { ST.day = curDay(plan()) + +x.day; ST.open = ''; return redo(); }
    if (x.brief) { ST.open = ST.open === x.brief ? '' : x.brief; return redo(); }
    if (x.run) return run(at(x.run));
    if (x.all) return all(at(x.all));
    if (x.pbrief) { const { P, x: s } = at(x.pbrief); return print('Briefing', `<h1>Briefing · ${esc(short(s.title))}</h1><p>${esc(P.title)}</p>${briefing(s, false)}`); }
    if (x.pdeb) { const { P, x: s } = at(x.pdeb); return print('Debriefing', `<h1>Debriefing · ${esc(short(s.title))}</h1><p>${esc(P.title)} · Date: ____________ · Trainees: ________________________________________</p><h2>Questions</h2><ul>${TR.questions(s.id).map((h) => `<li>${esc(h)}<br><br></li>`).join('')}</ul><p>First let the trainees tell what happened; then the event record and the replay; at the end what will be done differently.</p>${peers()}`); }
    // programmes
    if (x.prog) { ST.prog = x.prog; return redo(); }
    if (x.pplan) return print('Training programme', planPrint(programmes().find((p) => p.id === ST.prog) || TR.PROGRAMMES[0]));
    if (x.copy) { const P = JSON.parse(JSON.stringify(programmes().find((p) => p.id === ST.prog) || TR.PROGRAMMES[0])); P.id = 'own-' + Math.random().toString(36).slice(2, 8); P.title += ' (own)'; P.own = 1; ST.edit = P; return redo(); }
    if (x.edit) { ST.edit = JSON.parse(JSON.stringify(programmes().find((p) => p.id === ST.prog))); return redo(); }
    if (x.pdel) return ui.confirm('Delete this programme? Groups that use it lose their plan.', () => change((D) => { D.programmes = D.programmes.filter((p) => p.id !== ST.prog); ST.prog = 'oper'; }, 'Programme deleted'));
    if (x.ecancel) { ST.edit = null; return redo(); }
    if (x.esave) { let P; try { P = TR.validateProgramme(E()); } catch (er) { return ui.toast(er.message, 'bad'); } ST.edit = null; ST.prog = P.id; return change((D) => { D.programmes = [...D.programmes.filter((p) => p.id !== P.id), P]; }, 'Programme saved'); }
    if (x.tab) { const t = E().tables; E().tables = t.includes(x.tab) ? t.filter((y) => y !== x.tab) : [...t, x.tab]; return render(); }
    if (x.newday) { E().days.push({ title: `Day ${E().days.length + 1}`, list: [] }); return render(); }
    if (x.dday) { E().days.splice(+x.dday, 1); return render(); }
    if (x.rm) { const [i, k] = x.rm.split(':').map(Number); E().days[i].list.splice(k, 1); return render(); }
    if (x.mv) { const [i, k, by] = x.mv.split(':').map(Number), l = E().days[i].list, s = l.splice(k, 1)[0]; if (by < 0 && k === 0 && i > 0) E().days[i - 1].list.push(s); else if (by > 0 && k === l.length && i < E().days.length - 1) E().days[i + 1].list.unshift(s); else l.splice(Math.max(0, k + by), 0, s); return render(); }      // over the edge of a day into the next one
    if (x.add) { const v = d.querySelector(`[data-addsel="${x.add}"]`).value, [kind, id] = v.split(':'), l = E().days[+x.add].list; const c = id && !TR.exercise(id) && kind !== 'guide' ? customList().find((y) => y.id === id) : null; l.push(kind === 'intro' || kind === 'review' ? { kind, min: 30, title: kind === 'intro' ? 'Introduction' : 'Review' } : { kind, id, ...(kind === 'exercise' ? { guid: TR.exercise(id) && TR.exercise(id).drill ? 0 : 1 } : {}), ...(c ? { own: 1, title: c.title, run: TR.realMinutes(c.minutes) } : {}) }); return render(); }
    // groups
    if (x.grp) { ST.group = x.grp; return redo(); }
    if (b.id === 'csave') return change((D) => { D.centre = { name: q('#cname').value, approval: q('#cappr').value }; }, 'Saved');
    if (b.id === 'gsave') {
      const title = q('#gt').value.trim(); if (!title) return ui.toast('The group needs a name', 'bad');
      const g = ST.group === 'new' ? null : group(), id = g ? g.id : 'g-' + Math.random().toString(36).slice(2, 9), v = { id, title, prog: q('#gp').value, from: q('#gf').value, instructor: q('#gi').value, assessor: q('#ga').value, trainees: TR.traineesFrom(q('#gn').value, g ? g.trainees : []) };
      ST.group = id; return change((D) => { const i = D.groups.findIndex((y) => y.id === id); if (i < 0) D.groups.push(v); else D.groups[i] = v; if (!D.active) D.active = id; }, 'Group saved');
    }
    if (b.id === 'gact') { const g = group(); return change((D) => { D.active = D.active === g.id ? '' : g.id; }, 'Saved'); }
    if (b.id === 'gdel') { const g = group(); return ui.confirm(`Delete the group "${esc(g.title)}" with its attendance and the sheets of the assessor? The results stay.`, () => { ST.group = ''; change((D) => { const ids = new Set(g.trainees.map((t) => t.id)); D.groups = D.groups.filter((y) => y.id !== g.id); D.sheets = D.sheets.filter((s) => !ids.has(s.who)); if (D.active === g.id) D.active = ''; }, 'Group deleted'); }); }
    if (b.id === 'gforget') { const g = group(), t = g.trainees.find((y) => y.id === q('#gone').value); return ui.confirm(`Take ${esc(t.name)} out of this group, of the sheets and of all results? This cannot be undone.`, async () => { await change((D) => { for (const y of D.groups) y.trainees = y.trainees.filter((z) => z.id !== t.id); D.sheets = D.sheets.filter((s) => s.who !== t.id); }); try { ui.toast(`Name taken out of ${await net.forget(t)} results`); } catch (er) { ui.toast(er.message, 'bad'); } await load(); render(); }); }
    if (b.id === 'texp') return file('ers-training.json', { ers: 'training', release: RELEASE.version, data: data() });
    if (b.id === 'timp') { q('#tfile').click(); return undefined; }
    // progress
    if (x.person) { ST.cell = x.person + '||'; return redo(); }
    if (x.cell) { ST.cell = x.cell; return redo(); }
    if (b.id === 'prec' || b.id === 'pall') { const g = group(), l = (b.id === 'prec' ? [person(g)] : g.trainees).map((t) => recordPrint(TR.courseRecord(data(), g, t, ST.results, RELEASE.version, ST.exams))); return print('Record of simulator training', l.join('<div class="pb"></div>')); }
    if (b.id === 'ssave') { const box = b.closest('[data-sheet]'), g = group(), t = person(g), s = { key: box.dataset.sheet, who: t.id, dec: q('#sdec').value, by: q('#sby').value.trim(), at: today(), rem: q('#srem').value, obs: Object.fromEntries([...box.querySelectorAll('[data-obs]')].map((y) => [y.dataset.obs, +y.value])) }; if (!s.by) return ui.toast('The sheet needs the name of the assessor', 'bad'); return change((D) => { D.sheets = [...D.sheets.filter((y) => !(y.key === s.key && y.who === s.who)), s]; }, 'Sheet saved'); }
    return undefined;
  });
  d.addEventListener('input', () => { dirty = true; });
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'wn') q('#wadd').click(); });
  d.addEventListener('change', async (e) => {
    const t = e.target, x = t.dataset;
    if (t.id === 'self') { ST.prog = t.value; ST.day = -1; ST.open = ''; dirty = false; return render(); }
    if (t.id === 'pg') { ST.group = t.value; ST.cell = ''; dirty = false; return render(); }
    if (x.att) { const [id, day] = x.att.split(':'), g = group(); return change((D) => { const p = D.groups.find((y) => y.id === g.id).trainees.find((y) => y.id === id); for (let i = 0; i <= +day; i++) p.days[i] = p.days[i] || 0; p.days[+day] = t.checked ? 1 : 0; }); }
    if (t.id === 'tfile') { const f = t.files[0]; t.value = ''; if (!f) return undefined; try { const o = JSON.parse(await f.text()); if (!o || o.ers !== 'training') throw new Error('this is not a file of training data'); const b = TR.validateTraining(o.data); return ui.confirm(`Bring in ${b.groups.length} group(s), ${b.programmes.length} programme(s) and ${b.sheets.length} sheet(s)? Those with the same identity are replaced.`, () => change((D) => { Object.assign(D, TR.mergeTraining(TR.validateTraining(D), b)); }, 'Imported')); } catch (er) { return ui.toast('Cannot read the file: ' + er.message, 'bad'); } }
    if (ST.edit) {
      if (x.t) { E()[x.t] = x.t === 'aims' ? t.value.split('\n').map((y) => y.trim()).filter(Boolean) : t.value; return render(); }
      if (x.dt) { E().days[+x.dt].title = t.value; return undefined; }
      if (x.f) { const [i, k, f] = x.f.split(':'); E().days[+i].list[+k][f] = f === 'title' ? t.value : +t.value; return render(); }
    }
    return undefined;
  });

  let last = -1e9, busy = false;
  const typing = () => { const a = document.activeElement; return !!a && d.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox'; };
  render();
  return {
    update() {
      const now = performance.now();
      if (busy || (net.available === null && now - last < 3000 && ST.loaded) || now - last < (ST.loaded ? 5000 : 300)) return;
      if (net.available === null && !net.off) return;                        // the first contact with the server decides where the data are
      last = now; busy = true;
      load().then((news) => { if ((news || !d.dataset.shown) && !dirty && !typing() && !ST.edit) { d.dataset.shown = '1'; render(); } }).finally(() => { busy = false; });
    },
  };
}
