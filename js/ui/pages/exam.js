// Examination: self-study with the questions, the examiner's page, the records, and the questions a training centre adds.
// What is asked and how it is marked is in js/core/exam.js and exam-record.js; the question the candidate sees is part of the
// state of the plant (exam-run.js), so it reaches every window and station of it, and the key points never leave this page.
import { net } from '../net.js';
import { link } from '../link.js';
import { printPage } from '../print.js';
import { examCard } from '../examcard.js';
import * as EX from '../../core/exam.js';
import * as REC from '../../core/exam-record.js';
import { examView } from '../../core/exam-run.js';
import { ALL_EXERCISES, PASS, competences, emptyTraining, exercise, realMinutes, validateTraining } from '../../core/training.js';
import { drill, kindOf, newNumber } from '../../core/drill.js';
import { ALARM_BY_TAG } from '../../core/alarms.js';
import { READINGS } from '../../core/readings.js';
import { RELEASE } from '../../core/version.js';
import { THING } from '../../models/arrange.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, dim = (t) => `<span style="color:var(--dim)">${t}</span>`, short = (t) => String(t).replace(/^\d+\.\s*/, '');
const stamp = (iso) => String(iso || '').slice(0, 16).replace('T', ' '), CLS = { yes: 'run', part: 'stby', no: 'trip' }, SIGN = { yes: '\u2713', part: '\u00bd', no: '\u2717' };
const FNS = EX.FUNCTIONS, compName = (c) => `${c} ${EX.EX_COMP_BY_ID[c] ? EX.EX_COMP_BY_ID[c].title : ''}`, rnd = () => Math.random().toString(36).slice(2, 9);
const DRAFT = 'ers.examdraft', STUDY = 'ers.study', jget = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
// what is shown survives a rebuild of the page
const ST = { tab: 'study', table: 'A-III/1', comp: '', kind: '', set: null, i: 0, open: 0, sel: {}, tally: [], data: null, stations: [], briefs: [], rec: null, find: '', findC: '', add: 0, more: 0, edit: null, err: '', loaded: false, prep: 1, old: 0, view: null, hist: null };
let D = null;                                                                 // the examination that is being prepared or held

const readDraft = () => { const o = jget(DRAFT); return o && Array.isArray(o.qs) && EX.EXAM_BY_ID[o.level] && ['prep', 'run', 'close'].includes(o.stage) ? o : null; };
const keep = () => { try { if (D) localStorage.setItem(DRAFT, JSON.stringify(D)); else localStorage.removeItem(DRAFT); } catch (e) { /* storage unavailable: the examination lives in this window only */ } };
const line = (x) => ({ key: x.key, fn: x.fn, got: [], sel: {}, man: {}, seen: 0, v: '', note: '', ans: '', sec: 0 });
const paperLines = (no) => (EX.paper(no) || []).map(line), newNo = (level) => `${level}-${1000 + Math.floor(Math.random() * 9000)}`;
const fresh = (level, o = {}) => { const no = newNo(level); return { id: 'x-' + rnd(), level, no, who: '', name: '', cno: '', by: '', target: '', tname: '', stage: 'prep', at: '', i: 0, asked: -1, t0: 0, dec: '', rem: '', ...o, prac: null, qs: paperLines(no) }; };

export function exam(host, ui) {
  const { sim, scn } = ui, d = document.createElement('div'); d.className = 'hpage exam'; host.appendChild(d);
  const q = (x) => d.querySelector(x), inst = () => !net.locked() && link.role !== 'screen' && !(link.role === 'member' && !link.inst), data = () => ST.data || emptyTraining(), mine = () => data().questions;
  const Q = (k) => EX.question(k, mine()) || { key: k, kind: 'bank', comp: [], fn: 'M', q: 'This question is not in this release.', lines: [], pts: [], al: [], rd: [], pg: '', th: '', gd: '', ref: '', f: null, gone: 1 };
  const holding = () => !!D && D.stage !== 'prep', store = () => { keep(); examCard.holder = holding() && !D.target; };
  if (!D && inst()) { D = readDraft(); if (D) store(); }                         // the draft lies in the browser: a further window for the candidate does not take it up
  d.innerHTML = '<h2>Examination</h2><p class="lead">Questions on the competences of the STCW Code and on this ship: to learn with, and for an oral and practical examination at the simulator. The key points are an aid; the decision rests with the examiner and the administration.</p><div class="row" id="tabs" style="margin-bottom:14px"></div><div id="note"></div><div id="body"></div>';

  // ---------------- data ----------------
  const load = async () => {
    try {
      if (inst()) { ST.data = await net.training(); if (ST.tab === 'rec') ST.briefs = (await net.exams()).slice().reverse(); } else ST.data = null;
      if (inst() && net.available === true) ST.stations = (await net.list()).filter((x) => x.online && !x.member && x.id !== net.id); else ST.stations = []; ST.err = '';
    } catch (e) { ST.err = e.message; }
    ST.loaded = true;
  };
  const change = async (fn, msg) => { const n = JSON.parse(JSON.stringify(data())); fn(n); try { const v = validateTraining(n); await net.saveTraining(v); ST.data = v; if (msg) ui.toast(msg); return true; } catch (e) { ui.toast(e.message, 'bad'); await load(); return false; } };
  const file = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

  // ---------------- a question and its key points ----------------
  const kindTag = (x) => `<span class="tag">${REC.QKINDS[x.kind]}</span>`, compTags = (x) => x.comp.slice(0, 5).map((c) => `<span class="tag" title="${esc(compName(c))}">${c}</span>`).join(' ');
  const quest = (x) => `<p class="ex-q">${esc(x.q)}</p>${x.lines.length ? `<ul class="ex-l">${x.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}`;
  /** The key points with their boxes. state { got, sel }: what has been ticked. */
  const points = (x, o) => `<div class="ex-p">${x.pts.map((p, i) => {
    if (!p.of) return `<label class="${p.e ? 'ess' : ''}"><input type="checkbox" data-pt="${i}" ${o.got[i] ? 'checked' : ''}><span>${esc(p.t)}${p.e ? ' <b title="essential">!</b>' : ''}</span></label>`;
    const s = o.sel[i] || [], n = Math.min(p.n, s.filter(Boolean).length); return `<div class="${p.e ? 'ess' : ''} grp"><span class="tag ${n >= p.n ? 'run' : ''}">${n} of ${p.n}</span><span>${p.of.map((t, k) => `<button data-ptk="${i}:${k}" class="${s[k] ? 'on' : ''}">${esc(t)}</button>`).join(' ')}${p.e ? ' <b title="essential">!</b>' : ''}</span></div>`;
  }).join('')}</div>`;
  const tick = (o, x, i, k) => { if (k === undefined) o.got[i] = o.got[i] ? 0 : 1; else { const s = o.sel[i] = (o.sel[i] || []).slice(); s[k] = s[k] ? 0 : 1; o.got[i] = Math.min(x.pts[i].n, s.filter(Boolean).length); } };
  const marked = (x, got) => { const m = REC.mark(x.pts, got), n = x.pts.reduce((a, p, i) => a + Math.min(1, (got[i] || 0) / (p.n || 1)), 0); return { ...m, text: `${n.toFixed(n % 1 ? 1 : 0)} of ${x.pts.length} points${m.miss ? `, ${m.miss} essential missing` : ''}` }; };
  const live = (x, v) => { const r = v ? v.rd : x.rd.map((n) => READINGS.find((y) => y[0] === n)).filter(Boolean).map(([n, u, dec, fn]) => [n, +(+fn(sim.s)).toFixed(dec), u]); return [...r.map(([n, y, u]) => `${esc(n)} <b>${y === null ? '\u2013' : y}</b> ${esc(u)}`), ...x.al.slice(0, 4).map((t) => { const l = EX.limitText(t); return / |%|\u00b0/.test(l) ? `alarm \u201c${esc(ALARM_BY_TAG[t].text)}\u201d at ${esc(l)}` : ''; }).filter(Boolean)].join(' \u00b7 '); };
  const links = (x, all = 1) => [x.pg && `<button data-pg="${esc(x.pg)}">PAGE: ${esc(ui.pageName(x.pg))}</button>`, all && x.th && THING[x.th] && `<button data-th="${esc(x.th)}">SHOW THE PLACE IN 3D</button>`, all && x.show && `<button data-gd="${esc(x.show)}">GUIDED PROCEDURE</button>`].filter(Boolean).join(' ');
  const follow = (x) => (x.f ? `<p class="ex-f"><b>And:</b> ${esc(x.f[0])}<br>${dim(esc(x.f[1]))}</p>` : '') + (x.ref ? `<p class="ex-f">${dim(esc(x.ref))}</p>` : '');

  // ---------------- self-study ----------------
  const who = () => (net.who.w.length === 1 ? net.who.w[0].name : net.name), day = () => EX.today(Date.now() - new Date().getTimezoneOffset() * 60000);
  const study = (v) => { const o = jget(STUDY), a = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, n = who(); if (v === undefined) return EX.validateStudy(Object.prototype.hasOwnProperty.call(a, n) ? a[n] : {}); a[n] = v; try { localStorage.setItem(STUDY, JSON.stringify(a)); } catch (e) { ui.toast('This browser does not store what you have learned', 'bad'); } return v; };
  const studyKeys = (c = ST.comp) => EX.allKeys(mine()).filter((k) => { const x = Q(k); return x.kind !== 'gd' && (!ST.kind || x.kind === ST.kind) && x.comp.some((y) => EX.EX_COMP_BY_ID[y].table === ST.table && (!c || y === c)); });
  const begin = (c) => { ST.comp = c; const l = EX.studySet(study(), studyKeys(c), day()); if (!l.length) return ui.toast('Nothing is due today in this choice: take another competence or come back tomorrow'); Object.assign(ST, { set: l, i: 0, open: 0, got: [], sel: {}, tally: [] }); return undefined; };
  const VIEW = {};
  VIEW.study = () => {
    if (ST.set && ST.i < ST.set.length) {
      const x = Q(ST.set[ST.i]), o = { got: ST.got, sel: ST.sel }, m = marked(x, ST.got), b = study()[x.key];
      return `<div class="card"><div class="row">${kindTag(x)}<b>Question ${ST.i + 1} of ${ST.set.length}</b>${dim(b ? `asked ${b[2]} time${b[2] > 1 ? 's' : ''}, known ${b[3]}` : 'new')}<span style="flex:1"></span>${compTags(x)}<button data-a="stop">STOP</button></div>${quest(x)}
        ${ST.open ? `${x.rd.length || x.al.length ? `<p class="ex-v">On this plant now: ${live(x)}</p>` : ''}<h3>Key points: tick what you said</h3>${points(x, o)}${follow(x)}<div class="row" style="margin-top:12px"><span>${m.text}:</span>${[['yes', 'KNOWN'], ['part', 'HALF KNOWN'], ['no', 'NOT KNOWN']].map(([k, t]) => `<button data-grade="${k}" class="${m.v === k ? 'on' : ''}">${t}</button>`).join('')}<span style="flex:1"></span>${links(x)}</div>`
          : `<p>${dim('Say your answer aloud, as in front of an examiner, or look on the plant. Then compare it.')}</p><button data-a="show" class="on">SHOW THE KEY POINTS</button>`}</div>`;
    }
    const st = study(), keys = studyKeys(), due = keys.filter((k) => st[k] && st[k][1] <= day()).length, nw = keys.filter((k) => !st[k]).length, T = EX.studyState(st, ST.table), t = ST.tally, C = EX.EX_COMP.filter((c) => c.table === ST.table);
    const n = (v) => t.filter((y) => y === v).length, done = t.length ? `<div class="card" style="margin-bottom:14px"><b>${t.length} question${t.length > 1 ? 's' : ''}:</b> <span class="tag run">${n('yes')} known</span> <span class="tag stby">${n('part')} half known</span> <span class="tag trip">${n('no')} not known</span> ${dim('What was not known comes again first; what was known comes after 1, 2, 4, 8, 16 and 32 days.')}</div>` : '';
    const weak = T.filter((c) => c.seen).slice(0, 1)[0], ex = weak ? ALL_EXERCISES.filter((e) => competences(e.id).includes(weak.id)).slice(0, 3) : [];
    return `${done}<div class="card"><div class="row"><label>Learning for</label><select data-s="table">${EX.EXAMS.map((e) => `<option value="${e.table}" ${e.table === ST.table ? 'selected' : ''}>${e.table} \u00b7 ${esc(e.name)}</option>`).join('')}</select><select data-s="comp" style="max-width:420px"><option value="">All competences</option>${C.map((c) => `<option value="${c.id}" ${c.id === ST.comp ? 'selected' : ''}>${esc(compName(c.id))}</option>`).join('')}</select>
        <select data-s="kind"><option value="">All kinds</option>${['bank', 'al', 'rd', 'th', ...(mine().length ? ['own'] : [])].map((k) => `<option value="${k}" ${k === ST.kind ? 'selected' : ''}>${k === 'bank' ? 'Questions' : k === 'own' ? 'Questions of the centre' : k === 'al' ? 'Alarms' : k === 'rd' ? 'Limits' : 'Places'}</option>`).join('')}</select></div>
        <p style="margin:10px 0">${keys.length} questions \u00b7 <b>${due}</b> due today \u00b7 ${nw} not asked yet ${dim(`\u00b7 learning as ${esc(who())}; kept in this browser only`)}</p><button data-begin="${ST.comp}" class="on">ASK ME ${Math.min(EX.STUDY.set, due + nw) || 0} QUESTIONS</button></div>
      <h3>What you know</h3><table class="tbl"><tr><th style="width:60px"></th><th>Competence (short title)</th><th style="width:90px">Questions</th><th style="width:90px">Begun</th><th style="width:190px">Known</th><th style="width:90px"></th></tr>${T.map((c) => `<tr><td>${c.id}</td><td>${esc(c.title)}</td><td>${c.n}</td><td>${c.seen || '\u2013'}</td><td><span style="display:flex;align-items:center;gap:8px"><span class="ex-b"><i style="width:${Math.round(100 * c.share)}%"></i></span>${c.sure}</span></td><td><button data-begin="${c.id}">LEARN</button></td></tr>`).join('')}</table>
      ${ex.length ? `<p style="margin-top:12px">Weakest so far: <b>${esc(compName(weak.id))}</b>. Exercises for it: ${ex.map((e) => esc(short(e.title).split(':')[0])).join('; ')}.</p>` : ''}<p>${dim('A question counts as known after it was known on four occasions, each later than the one before.')}</p>`;
  };

  // ---------------- preparing an examination ----------------
  const people = () => data().groups.flatMap((g) => g.trainees.map((t) => ({ ...t, g: g.title })));
  const fnCount = () => { const e = EX.EXAM_BY_ID[D.level], n = {}; for (const x of D.qs) n[x.fn] = (n[x.fn] || 0) + 1; return Object.keys(FNS).filter((f) => n[f] || e.fn[f]).map((f) => `${esc(EX.FN_SHORT[f])} ${n[f] || 0}`).join(' \u00b7 '); };
  const pracOptions = () => { const P = EX.practical(D.level), cur = D.prac ? D.prac.ex : '', F = new Set(P.first.map((e) => e.id)), o = (e) => `<option value="${esc(e.id)}" ${e.id === cur ? 'selected' : ''}>${esc(short(e.title))}</option>`; return `<option value="">No practical part</option><optgroup label="Assessments of the training programmes">${P.first.map(o).join('')}</optgroup><optgroup label="Further exercises for these competences">${ALL_EXERCISES.filter((e) => !F.has(e.id) && P.fits(e.id)).map(o).join('')}</optgroup><optgroup label="Watch drills">${[1, 2, 3].map((l) => `drill-${l}-any-sea`).map((id) => exercise(id)).filter(Boolean).map(o).join('')}</optgroup>`; };
  const finder = () => {
    const w = ST.find.toLowerCase().split(/\s+/).filter(Boolean), have = new Set(D.qs.map((x) => x.key)), T = EX.EXAM_BY_ID[D.level], l = [];
    if (w.length || ST.findC) for (const k of [...EX.allKeys(mine()), ...(w.length ? EX.caseKeys() : [])]) { if (have.has(k)) continue; const x = Q(k); if (ST.findC && !x.comp.includes(ST.findC)) continue; const t = `${k} ${x.q} ${x.lines.join(' ')} ${x.pts.map((p) => p.t).join(' ')}`.toLowerCase(); if (w.every((y) => t.includes(y))) l.push(x); if (l.length >= 25) break; }
    return `<div class="card" style="margin-top:10px"><div class="row"><input id="exFind" style="width:240px" placeholder="words of the question or key points" value="${esc(ST.find)}"><select data-s="findC" style="max-width:420px"><option value="">Any competence</option>${EX.EX_COMP.filter((c) => c.table === T.table || c.table === T.also).map((c) => `<option value="${c.id}" ${c.id === ST.findC ? 'selected' : ''}>${esc(compName(c.id))}</option>`).join('')}</select><button data-a="search">SEARCH</button></div>
      ${l.length ? `<table class="tbl" style="margin-top:8px">${l.map((x) => `<tr><td style="width:110px">${kindTag(x)}</td><td>${esc(x.q)}${x.lines.length ? `<br>${dim(esc(x.lines[0]))}` : ''}</td><td style="width:130px">${compTags(x)}</td><td style="width:60px"><button data-addq="${esc(x.key)}">ADD</button></td></tr>`).join('')}</table>` : dim(w.length || ST.findC ? 'nothing found' : 'up to 25 are shown')}</div>`;
  };
  const prepare = () => {
    const L = EX.EXAM_BY_ID[D.level], P = people();
    return `<div class="card"><div class="ex-g"><label>Examination<select data-d="level">${EX.EXAMS.map((e) => `<option value="${e.id}" ${e.id === D.level ? 'selected' : ''}>${e.table} \u00b7 ${esc(e.name)}</option>`).join('')}</select></label>
        <label>Paper <span class="row"><input id="exNo" value="${esc(D.no)}" maxlength="12" style="width:110px"><button data-a="paper">TAKE THIS NUMBER</button><button data-a="newpaper">NEW NUMBER</button></span></label>
        <label>Candidate <span class="row">${P.length ? `<select data-d="who"><option value="">somebody else</option>${P.map((t) => `<option value="${esc(t.id)}" ${t.id === D.who ? 'selected' : ''}>${esc(t.name)} \u00b7 ${esc(t.g)}</option>`).join('')}</select>` : ''}<input data-d="name" value="${esc(D.name)}" maxlength="80" placeholder="name"></span></label><label>Number of the candidate<input data-d="cno" value="${esc(D.cno)}" maxlength="40"></label>
        <label>Examiner<input data-d="by" value="${esc(D.by)}" maxlength="80" placeholder="name"></label>
        <label>Where the candidate sits<select data-d="target"><option value="">This plant: a further window of this PC, or a station of its watch team</option>${ST.stations.map((s) => `<option value="${esc(s.id)}" ${s.id === D.target ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}${D.target && !ST.stations.some((s) => s.id === D.target) ? `<option value="${esc(D.target)}" selected>${esc(D.tname)} (not connected)</option>` : ''}</select></label>
        <label>Practical part<select data-d="prac">${pracOptions()}</select></label></div></div>
      <div class="row" style="margin:14px 0 6px"><b>${D.qs.length} questions</b>${dim(fnCount())}<span style="flex:1"></span><button data-a="find" class="${ST.add ? 'on' : ''}">ADD A QUESTION</button><button data-a="pcand">PRINT FOR THE CANDIDATE</button><button data-a="pexam">PRINT FOR THE EXAMINER</button><button data-a="start" class="green on">BEGIN THE EXAMINATION</button></div>${ST.add ? finder() : ''}
      <table class="tbl"><tr><th style="width:30px"></th><th style="width:120px">Function</th><th style="width:120px">Kind</th><th>Question</th><th style="width:150px">Competences</th><th style="width:170px"></th></tr>${D.qs.map((x, i) => { const y = Q(x.key); return `<tr><td>${i + 1}</td><td>${esc(EX.FN_SHORT[x.fn])}</td><td>${kindTag(y)}</td><td>${esc(y.q)}${y.lines.length ? `<br>${dim(y.lines.slice(0, 3).map(esc).join(' \u00b7 '))}` : ''}</td><td>${compTags(y)}</td><td style="white-space:nowrap"><button data-mv="${i}:-1" ${i ? '' : 'disabled'} title="Up">\u25b2</button> <button data-mv="${i}:1" ${i < D.qs.length - 1 ? '' : 'disabled'} title="Down">\u25bc</button> <button data-other="${i}" title="Another question of the same kind and function">ANOTHER</button> <button data-rm="${i}" title="Take it out">\u2715</button></td></tr>`; }).join('')}</table>
      <p>${dim(`The number gives the same paper on every PC with this release, as long as nothing is exchanged by hand. ${EX.questionsIn(L)} questions are usual here, spread over the functions of the table.`)}</p>`;
  };

  // ---------------- holding it ----------------
  const where = () => (D.target ? D.tname || 'the other station' : 'this plant'), cur = () => D.qs[D.i], isAsked = () => D.asked === D.i;
  const recNow = () => ({ id: D.id, no: D.no, level: D.level, who: D.who, name: D.name, cno: D.cno, by: D.by, at: D.at, end: new Date().toISOString(), release: RELEASE.version, prac: D.prac, dec: D.dec, rem: D.rem, qs: D.qs.map((x) => { const y = Q(x.key); return { key: x.key, kind: y.kind, fn: x.fn, comp: y.comp, q: y.lines.length ? `${y.q} [${y.lines.join(' | ')}]` : y.q, pts: y.pts.map((p) => ({ e: p.e, n: p.n, t: EX.pointLine(p) })), got: x.got, seen: x.seen, v: x.v, note: x.note, ans: x.ans, sec: x.sec }; }) });
  const state = (x) => { const y = Q(x.key); return x.v || (x.seen ? REC.mark(y.pts, x.got).v : ''); };
  const totals = () => { const r = REC.result(recNow()); return `${Object.keys(r.fn).map((f) => `<span class="tag ${(100 * r.fn[f].got) / r.fn[f].n >= REC.MARKS.fn ? '' : 'trip'}">${esc(EX.FN_SHORT[f])} ${r.fn[f].got} of ${r.fn[f].n}</span>`).join(' ')} ${r.n ? `<b>${Math.round(r.pct)} %</b>` : ''} ${dim(`${r.open} open`)}`; };
  const practicalCard = () => { if (!D.prac) return ''; const p = D.prac, e = exercise(p.ex); return `<div class="card" style="margin-top:14px"><div class="row"><span class="tag">Practical part</span><b>${esc(short(p.title))}</b>${e ? dim(`about ${realMinutes(e.minutes)} minutes`) : ''}<span style="flex:1"></span>${p.score === null ? '<span class="tag">no result yet</span>' : `<span class="tag ${p.score >= p.pass ? 'run' : 'trip'}">${p.score} % \u00b7 pass mark ${p.pass} %</span>`}<button data-a="pstart">START IT AT ${D.target ? 'THE STATION' : 'THIS PLANT'}</button><button data-a="pfind">FETCH THE RESULT</button></div></div>`; };
  const hold = () => {
    const x = cur(), y = Q(x.key), m = marked(y, x.got), v = state(x), cand = D.name || 'the candidate', mal = y.kind === 'ft' ? [{ id: y.ft, name: 'PUT THIS MALFUNCTION ON THE PLANT' }] : y.info ? y.info.of : [];
    return `<div class="ex-h"><div class="ex-n">${D.qs.map((z, i) => { const s = state(z); return `<button data-i="${i}" class="${i === D.i ? 'on' : ''}" title="${esc(Q(z.key).q)}">${i + 1}${s ? ` <span class="tag ${CLS[s]}">${SIGN[s]}</span>` : D.asked === i ? ' <span class="tag">\u2022</span>' : ''}</button>`; }).join('')}</div>
      <div class="card"><div class="row">${kindTag(y)}<b>Question ${D.i + 1} of ${D.qs.length}</b>${dim(esc(FNS[x.fn]))}<span style="flex:1"></span>${compTags(y)}<button data-go="-1" ${D.i ? '' : 'disabled'}>\u25c0</button><button data-go="1" ${D.i < D.qs.length - 1 ? '' : 'disabled'}>NEXT \u25b6</button></div>${quest(y)}
        <div class="row" style="margin:8px 0">${y.kind === 'gd' ? `<label title="Loads the plant state the demonstration starts from, at ${esc(where())}"><input type="checkbox" id="exPrep" ${ST.prep ? 'checked' : ''}> bring the plant to its starting state first</label>` : ''}<button data-a="ask" class="${isAsked() ? '' : 'on'}">${isAsked() ? 'PUT IT AGAIN' : 'PUT THE QUESTION ON THE SCREEN'}</button>${isAsked() ? '<button data-a="clear">TAKE IT OFF</button>' : ''}<span id="exState"></span></div><div id="exLive" class="ex-v"></div><div id="exAnsw"></div>
        <h3>Key points</h3><div id="exPts">${points(y, x)}</div>${follow(y)}
        ${mal.length ? `<div class="ex-f">${y.info ? `${esc(y.info.text)}: ` : ''}${mal.slice(0, 6).map((f) => `<button data-give="${esc(f.id)}">${esc(f.name)}</button>`).join(' ')} <button data-a="nofault">TAKE ALL MALFUNCTIONS OFF</button></div>` : ''}
        <div class="row" style="margin-top:12px"><span id="exMark">${m.text}</span>${Object.entries(REC.VERDICTS).map(([k, t]) => `<button data-v="${k}" class="${v === k ? 'on' : ''}" title="${x.v ? 'set by the examiner' : 'from the key points'}">${t.toUpperCase()}</button>`).join('')}${x.v ? '<button data-v="">BY THE KEY POINTS</button>' : ''}<span style="flex:1"></span>${links(y, 0)}</div>
        <div class="row" style="margin-top:8px"><label>Note</label><input id="exNote" value="${esc(x.note)}" maxlength="400" style="flex:1"></div></div></div>${practicalCard()}
      <div class="row" style="margin-top:14px"><b>${esc(cand)}</b>${dim(`${esc(D.no)} \u00b7 begun ${stamp(D.at)} \u00b7 on ${esc(where())}`)}<span id="exTot">${totals()}</span><span style="flex:1"></span><button data-a="drop" class="red">BREAK OFF</button><button data-a="close" class="green on">CLOSE THE EXAMINATION</button></div>`;
  };
  const closing = () => {
    const rec = recNow(), r = REC.result(rec), why = [!r.n && 'no question has been marked', r.open && `${r.open} question${r.open > 1 ? 's' : ''} not marked`, r.n && r.pct < REC.MARKS.overall && `${Math.round(r.pct)} % overall, ${REC.MARKS.overall} % are needed`, ...r.low.map((f) => `less than ${REC.MARKS.fn} % in ${FNS[f]}`), D.prac && r.prac === null && 'the practical part has no result', D.prac && r.prac === false && 'the practical part was not passed'].filter(Boolean);
    return `<div class="card"><h3 style="margin-top:0">${esc(D.name)} \u00b7 ${esc(EX.EXAM_BY_ID[D.level].name)}</h3><p>${totals()}</p>${recTable(rec)}${practicalCard()}
      <p style="margin-top:14px"><b>By the rules of the simulator: ${r.met ? 'competence shown' : 'not shown, or not yet'}</b>${why.length ? ` \u2013 ${esc(why.join('; '))}` : ''}. ${dim('A suggestion. The decision is taken by the examiner.')}</p>
      <div class="ex-g"><label>Decision<select data-d="dec"><option value="">\u2013 choose \u2013</option>${Object.entries(REC.OUTCOME).map(([k, t]) => `<option value="${k}" ${k === D.dec ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label>Remarks<textarea data-d="rem" rows="3" maxlength="1000">${esc(D.rem)}</textarea></label></div>
      <div class="row" style="margin-top:12px"><button data-a="back">BACK TO THE QUESTIONS</button><span style="flex:1"></span><button data-a="save" class="green on">STORE THE RECORD</button></div></div>`;
  };
  /** Stations where an examination runs that is not held from here: the PC of the examiner was closed or started again. */
  const strays = () => ST.stations.filter((s) => s.summary && s.summary.exam && !(holding() && D.target === s.id)).map((s) => `<div class="card" style="margin-bottom:14px"><div class="row"><span class="tag stby">!</span><span>An examination${s.summary.exam.no ? ' ' + esc(s.summary.exam.no) : ''} is running at <b>${esc(s.name)}</b>, not held from this window.</span><span style="flex:1"></span><button data-end="${esc(s.id)}">END IT THERE</button></div></div>`).join('');
  VIEW.hold = () => {
    if (D && D.stage !== 'prep') return D.stage === 'close' ? closing() : hold(); return strays() + (D ? prepare() : newOne());
  };
  const newOne = () => `<div class="card"><p style="margin-top:0">An examination has a paper of oral questions, with demonstrations on the plant, and a practical part: an exercise carried out without hints. The candidate works at a further window, at another PC of the watch team or of the classroom; the questions appear there, the key points only here.</p><div class="row">${EX.EXAMS.map((e) => `<button data-new="${e.id}">${e.table} \u00b7 ${esc(e.name)}</button>`).join('')}</div></div>`;

  // ---------------- records ----------------
  const wasPut = (x) => !!(x.seen || x.v || x.sec || x.ans || x.note || x.got.some(Boolean));
  const recTable = (r) => `<table class="tbl" style="margin-top:10px"><tr><th style="width:30px"></th><th style="width:130px">Function</th><th>Question</th><th style="width:150px">Points</th><th style="width:150px">Result</th></tr>${r.qs.map((x, i) => { const v = REC.verdict(x), n = x.pts.reduce((a, p, k) => a + Math.min(1, (x.got[k] || 0) / p.n), 0); return `<tr><td>${i + 1}</td><td>${esc(EX.FN_SHORT[x.fn])}</td><td>${esc(x.q)}${x.note ? `<br>${dim('Note: ' + esc(x.note))}` : ''}${x.ans ? `<br>${dim('Answer: ' + esc(x.ans))}` : ''}</td><td>${v ? `${n.toFixed(n % 1 ? 1 : 0)} of ${x.pts.length}` : '\u2013'}${x.sec ? dim(` \u00b7 ${mmss(x.sec)} min`) : ''}</td><td>${v ? `<span class="tag ${CLS[v]}">${REC.VERDICTS[v]}</span>${x.v ? dim(' examiner') : ''}` : dim(wasPut(x) ? 'not marked' : 'not put')}</td></tr>`; }).join('')}</table>`;
  const head = (r) => `<table><tr><td style="width:22%">Candidate</td><td><b>${esc(r.name) || '&nbsp;'}</b></td><td style="width:18%">Number</td><td>${esc(r.cno) || '\u2013'}</td></tr><tr><td>Examination</td><td>${esc((EX.EXAM_BY_ID[r.level] || { name: r.level }).name)}, table ${esc((EX.EXAM_BY_ID[r.level] || { table: '' }).table)}</td><td>Paper</td><td>${esc(r.no)}</td></tr><tr><td>Examiner</td><td>${esc(r.by)}</td><td>Date</td><td>${stamp(r.at) || '\u2013'}</td></tr></table>`;
  const centre = () => `<p>${data().centre.name ? esc(data().centre.name) : 'Training centre: ______________________________'}</p>`;
  const foot = '<p><small>This record lists what was asked and shown at the engine-room simulator. It is not a certificate of competency or proficiency. The marks are an aid of the simulator; the decision is that of the examiner, and the recognition of the examination is a matter for the administration.</small></p>';
  const printRecord = (r) => { const x = REC.result(r); printPage(ui, 'Record of an examination', `<h1>Record of an oral and practical examination at the simulator</h1>${centre()}${head(r)}<h2>Result by function</h2><table><tr><th>Function of the STCW Code</th><th>Questions</th><th>Satisfactory (partly counts half)</th></tr>${Object.keys(x.fn).map((f) => `<tr><td>${esc(FNS[f])}</td><td>${x.fn[f].n}</td><td>${x.fn[f].got}</td></tr>`).join('')}<tr><td><b>Together</b></td><td>${x.n}</td><td><b>${Math.round(x.pct)} %</b></td></tr></table>
    ${r.prac ? `<h2>Practical part</h2><p>${esc(short(r.prac.title))}: ${r.prac.score === null ? 'no result' : `${r.prac.score} %, pass mark ${r.prac.pass} %`}${r.prac.at ? `, ${stamp(r.prac.at)}` : ''}</p>` : ''}<h2>Questions</h2><table><tr><th style="width:3%"></th><th style="width:33%">Question</th><th style="width:9%">Competences</th><th>Key points given</th><th style="width:12%">Result</th></tr>${r.qs.map((y, i) => { const v = REC.verdict(y); return !wasPut(y) ? '' : `<tr class="nb"><td>${i + 1}</td><td>${esc(y.q)}${y.note ? `<br><small>Note: ${esc(y.note)}</small>` : ''}${y.ans ? `<br><small>Answer in writing: ${esc(y.ans)}</small>` : ''}</td><td>${y.comp.join(', ')}</td><td>${y.pts.map((p, k) => `${(y.got[k] || 0) >= p.n ? '\u2611' : y.got[k] ? '\u25a3' : '\u2610'} ${esc(p.t)}${p.e ? ' (!)' : ''}`).join('<br>')}</td><td>${v ? REC.VERDICTS[v] : 'not marked'}${y.v ? '<br><small>set by the examiner</small>' : ''}</td></tr>`; }).join('')}</table>${r.qs.every(wasPut) ? '' : `<p><small>Prepared but not put: ${r.qs.map((y, i) => (wasPut(y) ? '' : `${i + 1}. ${esc(y.q.length > 90 ? y.q.slice(0, 88) + ' \u2026' : y.q)}`)).filter(Boolean).join(' \u00b7 ')}</small></p>`}
    <h2>Decision</h2><p><b>${esc(REC.OUTCOME[r.dec] || 'none')}</b></p>${r.rem ? `<p>${esc(r.rem)}</p>` : ''}${foot}<p><small>Simulator: Engine Room Simulator, release ${esc(r.release)}. (!) essential point.</small></p><table class="sg"><tr><td>Examiner: ${esc(r.by)}</td><td>Second examiner</td><td>Candidate</td></tr></table>`); };
  const printPaper = (full) => printPage(ui, full ? 'Paper for the examiner' : 'Paper for the candidate', `<h1>${full ? 'For the examiner: questions and key points' : 'Questions'}</h1>${head({ ...D, at: '' })}${D.prac ? `<p>Practical part: ${esc(short(D.prac.title))}</p>` : ''}${D.qs.map((x, i) => { const y = Q(x.key); return `<div class="nb"><h2>${i + 1}. ${esc(y.q)}</h2>${y.lines.length ? `<ul>${y.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${full ? `<ul class="bx">${y.pts.map((p) => `<li>\u2610 ${esc(EX.pointLine(p))}${p.e ? ' <b>(!)</b>' : ''}</li>`).join('')}</ul>${y.f ? `<p><small>And: ${esc(y.f[0])} \u2013 ${esc(y.f[1])}</small></p>` : ''}<p><small>${y.comp.join(', ')}${y.ref ? ' \u00b7 ' + esc(y.ref) : ''}</small> &nbsp; \u2610 satisfactory &nbsp; \u2610 partly &nbsp; \u2610 not</p>` : '<div class="ln"></div><div class="ln"></div><div class="ln"></div>'}</div>`; }).join('')}${full ? `<p><small>(!) essential. Satisfactory: all essential points and ${Math.round(100 * REC.MARKS.pass)} % of the points; partly: ${Math.round(100 * REC.MARKS.part)} %. Shares chosen by the simulator; the examiner decides.</small></p>` : ''}`);
  VIEW.rec = () => {
    if (ST.rec) { const r = ST.rec, x = REC.result(r); return `<div class="card"><div class="row"><button data-a="reclist">\u25c0 ALL RECORDS</button><b>${esc(r.name)}</b>${dim(`${esc(r.no)} \u00b7 ${stamp(r.at)} \u00b7 examiner ${esc(r.by)}`)}<span style="flex:1"></span><button data-a="recprint">PRINT</button></div><p>${Object.keys(x.fn).map((f) => `<span class="tag">${esc(EX.FN_SHORT[f])} ${x.fn[f].got} of ${x.fn[f].n}</span>`).join(' ')} <b>${Math.round(x.pct)} %</b>${r.prac ? ` \u00b7 practical part ${r.prac.score === null ? 'without a result' : r.prac.score + ' %'}` : ''}</p><p>Decision: <b>${esc(REC.OUTCOME[r.dec] || '\u2013')}</b>${r.rem ? '<br>' + esc(r.rem) : ''}</p>${recTable(r)}</div>`; }
    const B = ST.briefs, W = REC.questionStats(B).slice(0, 8);
    return `<div class="card"><div class="row"><b>${B.length} examination${B.length === 1 ? '' : 's'}</b>${dim(net.available === true ? 'on the server of the classroom' : 'in this browser only: save them as a file')}<span style="flex:1"></span><button data-a="recfile" ${B.length ? '' : 'disabled'}>SAVE AS FILE</button></div>
      <table class="tbl" style="margin-top:10px"><tr><th>Date</th><th>Candidate</th><th>Examination</th><th>Paper</th><th>Questions</th><th>Practical part</th><th>Decision</th><th></th></tr>${B.map((b) => `<tr><td>${stamp(b.at)}</td><td>${esc(b.name)}</td><td>${esc((EX.EXAM_BY_ID[b.level] || { table: b.level }).table)}</td><td>${esc(b.no)}</td><td>${b.pct} % ${dim(`\u00b7 ${Object.values(b.v).filter(Boolean).length} of ${b.n} marked`)}</td><td>${b.prac ? (b.prac.score === null ? '\u2013' : b.prac.score + ' %') : ''}</td><td><span class="tag ${b.dec === 'met' ? 'run' : b.dec === 'more' ? 'stby' : 'trip'}">${b.dec === 'met' ? 'competence shown' : b.dec === 'more' ? 'further training' : 'not shown'}</span></td><td><button data-rec="${esc(b.id)}">OPEN</button></td></tr>`).join('') || `<tr><td colspan="8">${dim('No examination has been closed yet.')}</td></tr>`}</table></div>
      ${W.length ? `<h3>Questions answered least well</h3><table class="tbl">${W.map((w) => `<tr><td style="width:70px">${Math.round(100 * w.share)} %</td><td>${esc(Q(w.key).q)}${w.key.includes(':') ? ' ' + dim(esc(w.key)) : ''}</td><td style="width:110px">${w.n} times</td></tr>`).join('')}</table><p>${dim('Asked three times or more. A topic for the next course, or a question that has to be put better.')}</p>` : ''}`;
  };

  // ---------------- questions of the centre ----------------
  VIEW.own = () => {
    const E = ST.edit;
    if (E) return `<div class="card"><h3 style="margin-top:0">${E.id ? 'Change a question' : 'New question'}</h3><div class="ex-g"><label>Question<textarea id="oq" rows="2" maxlength="500">${esc(E.q)}</textarea></label><label>Key points, one a line<textarea id="ok" rows="7">${esc(E.k)}</textarea></label></div><p>${dim('A line that begins with ! is essential. \u201c2 of: filter; pump; cooler\u201d asks for any two of a list. {ME-LO-PL} becomes the limit this alarm has on the ship.')}</p>
      <div><label>Competences</label> ${EX.EX_COMP.map((c) => `<button data-oc="${c.id}" class="${E.c.includes(c.id) ? 'on' : ''}" title="${esc(c.table + ' ' + c.title)}">${c.id}</button>`).join(' ')}</div><p>${dim(E.c.map((c) => esc(compName(c))).join(' \u00b7 ') || 'none chosen yet')}</p><div class="row" style="margin-top:10px"><label>Source</label><input id="oref" maxlength="200" style="width:320px" value="${esc(E.ref)}"><span style="flex:1"></span><button data-a="ocancel">CANCEL</button><button data-a="osave" class="green on">SAVE</button></div></div>`;
    return `<div class="card"><div class="row"><b>${mine().length} question${mine().length === 1 ? '' : 's'} of the centre</b><span style="flex:1"></span><button data-a="onew" class="on">NEW QUESTION</button><button data-a="oexp" ${mine().length ? '' : 'disabled'}>SAVE AS FILE</button><button data-a="oimp">OPEN A FILE</button><input id="ofile" type="file" accept=".json" hidden></div><table class="tbl" style="margin-top:10px">${mine().map((x) => `<tr><td>${esc(x.q)}<br>${dim(`${x.k.length} key points${x.ref ? ' \u00b7 ' + esc(x.ref) : ''}`)}</td><td style="width:140px">${esc(x.c)}</td><td style="width:150px;white-space:nowrap"><button data-oedit="${esc(x.id)}">CHANGE</button> <button data-odel="${esc(x.id)}">\u2715</button></td></tr>`).join('') || `<tr><td>${dim('None yet. They are used like those of the bank: for study, in the search, and by hand in a paper.')}</td></tr>`}</table></div>`;
  };

  // ---------------- drawing ----------------
  const TABS = [['study', 'STUDY'], ['hold', 'HOLD AN EXAMINATION', 1], ['rec', 'RECORDS', 1], ['own', 'QUESTIONS OF THE CENTRE', 1]];
  const render = () => {
    if (!inst() && ST.tab !== 'study') ST.tab = 'study'; const y = host.scrollTop;
    q('#tabs').innerHTML = TABS.filter((t) => !t[2] || inst()).map(([k, n]) => `<button data-tab="${k}" class="${ST.tab === k ? 'on' : ''}">${n}${k === 'hold' && holding() ? ' \u2022' : ''}</button>`).join('');
    q('#note').innerHTML = ST.err ? `<div class="card" style="margin-bottom:14px"><span class="tag trip">no data</span> ${esc(ST.err)}</div>` : inst() && net.available === true && !net.pinRequired && ST.tab !== 'study' ? '<div class="card" style="margin-bottom:14px"><span class="tag stby">!</span> The server runs without an instructor PIN: everybody in the network can open this page with the key points and the records. Start it with <code>--pin</code> for an examination.</div>' : '';
    q('#body').innerHTML = VIEW[ST.tab](); host.scrollTop = y; liveKey = '';
  };
  let liveKey = '', fed = -1e9;
  /** What the candidate's plant reports: the question on the screen, the answer in writing, the steps of a demonstration, the readings. */
  const feed = () => {
    if (performance.now() - fed < 250) return; fed = performance.now(); if (!holding() || D.stage !== 'run' || ST.tab !== 'hold' || !q('#exState')) return; const x = cur(), y = Q(x.key), v = ST.view = D.target ? ((ST.stations.find((s) => s.id === D.target) || {}).summary || {}).exam || null : examView(sim.s);
    const on = isAsked() && v && v.on === 2 && v.i === D.i + 1, t = D.t0 ? (Date.now() - D.t0) / 1000 : 0; let news = false;
    if (on) {
      if (v.ans && v.ans !== x.ans) { x.ans = v.ans; keep(); }
      if (y.kind === 'gd' && v.steps) v.steps.forEach(([met], k) => { if (!x.man[k] && (x.got[k] || 0) !== met) { x.got[k] = met; news = true; } });
      if (y.kind === 'gd' && v.done && !x.seen) { x.seen = 1; news = true; }                                  // a demonstration counts when it has been finished or taken off the screen
      if (y.kind === 'th' && v.at === y.th && !x.man[0] && !x.got[0]) { x.got[0] = 1; news = true; }                     // the candidate stands at the machine
    }
    if (news) { keep(); const b = q('#exPts'); if (b) b.innerHTML = points(y, x); q('#exMark').textContent = marked(y, x.got).text; q('#exTot').innerHTML = totals(); d.querySelectorAll('[data-v]').forEach((b2) => b2.classList.toggle('on', b2.dataset.v !== '' && b2.dataset.v === state(x))); }
    const lost = D.target && !ST.stations.some((s) => s.id === D.target), a = [isAsked() ? `<span class="tag ${on ? 'run' : lost || t > 8 ? 'trip' : 'stby'}">${on ? `on the screen for ${mmss(t)}` : lost ? 'the station does not answer' : t > 8 ? 'not on the screen any more: put it again' : 'on its way'}</span>` : '', on && v.done ? '<span class="tag run">the candidate has finished</span>' : '', on && v.at && THING[v.at] ? dim(`stands at: ${esc(THING[v.at].n)}`) : ''].join(' '), k = a + (on || !D.target ? live(y, on ? v : null) : '') + x.ans;
    if (k !== liveKey) { liveKey = k; q('#exState').innerHTML = a; const l = y.rd.length || y.al.length ? live(y, on && y.rd.length ? v : null) : ''; q('#exLive').innerHTML = l ? `${D.target && !on ? 'Here' : 'On the plant'} now: ${l}` : ''; q('#exAnsw').innerHTML = x.ans ? `<p class="ex-a"><b>In writing:</b> ${esc(x.ans)}</p>` : ''; }
  };

  // ---------------- what the examiner does ----------------
  const send = async (c) => { if (!D.target) return undefined; try { const n = await net.send([D.target], c); if (!n) ui.toast('The station of the candidate is not connected', 'bad'); } catch (e) { ui.toast(e.message, 'bad'); } return undefined; };
  const stopClock = () => { if (D.asked >= 0 && D.t0) { const x = D.qs[D.asked]; if (x) { x.sec += Math.round((Date.now() - D.t0) / 1000); if (Q(x.key).kind === 'gd' && x.got.some(Boolean)) x.seen = 1; } } D.t0 = 0; D.asked = -1; };
  const clear = () => { if (D.asked < 0) return; stopClock(); if (D.target) send({ type: 'exam', op: 'clear' }); else sim.exam('clear'); };
  const ask = async () => {
    const x = cur(), y = Q(x.key), a = { no: D.no, i: D.i + 1, n: D.qs.length, kind: y.kind, text: y.q, more: y.lines, rd: y.rd, gd: y.gd }, prep = y.kind === 'gd' && ST.prep ? 1 : 0; stopClock(); D.asked = D.i; D.t0 = Date.now(); if (y.kind === 'gd') { x.got = []; x.man = {}; } store();
    if (D.target) await send({ type: 'exam', op: 'ask', a, prep }); else await ui.examAsk(a, prep); render();
  };
  const go = (i) => { if (i < 0 || i >= D.qs.length) return; if (D.asked >= 0 && D.asked !== i) clear(); D.i = i; store(); render(); };
  const leave = () => { clear(); if (D.target) send({ type: 'exam', op: 'end' }); else sim.exam('end'); };
  const startPractical = () => ui.confirm(`Start the practical part at ${esc(where())}? The plant there is replaced by the start of the exercise.`, async () => {
    const e = exercise(D.prac.ex); if (!e) return ui.toast('This exercise is not in this release', 'bad'); clear(); D.prac.t0 = new Date().toISOString(); D.prac.score = null; store(); const opt = { mode: 'assess' }, def = e.drill ? drill({ ...e.drill, n: newNumber() }) : null;
    if (D.target) { await send({ type: 'exam', op: 'end' }); await send({ type: 'scenario', id: e.id, ...(def ? { def } : {}), opt }); return render(); }
    sim.exam('end'); await ui.loadIC((def || e).ic); if (def) scn.startCustom(def, opt); else scn.start(e.id, opt); examCard.holder = false; return ui.go('assess');
  });
  const fetchPractical = async () => {
    try { const from = D.prac.t0 || D.at, st = D.target || net.id, l = (await net.briefResults()).filter((r) => r.kind !== 'guide' && r.mode === 'assess' && kindOf(r.exercise) === D.prac.ex && (r.station || r.id) === st && r.at >= from), r = l[l.length - 1]; if (!r) return ui.toast(`No finished assessment "${short(D.prac.title)}" since the examination began at ${where()}`, 'bad'); Object.assign(D.prac, { key: r.key || '', at: r.at, score: r.score, pass: PASS }); store(); render(); } catch (e) { ui.toast(e.message, 'bad'); }
    return undefined;
  };
  const give = (id, sev) => { if (D.target) send({ type: 'fault', id, sev }); else { const r = sim.fault(id, sev); if (r) ui.toast(r, 'bad'); } };
  const search = () => { ST.find = q('#exFind').value; render(); const e = q('#exFind'); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } };
  const editor = () => { const E = ST.edit; if (E && q('#oq')) { E.q = q('#oq').value; E.k = q('#ok').value; E.ref = q('#oref').value; } return E; };
  const A = {
    stop: () => { ST.set = null; render(); }, show: () => { ST.open = 1; render(); },
    paper: () => { const n = q('#exNo').value.trim().toLowerCase(), l = paperLines(n); if (!l.length) return ui.toast('A number looks like oow-4711, mgt-12, eto-305 or rat-8', 'bad'); Object.assign(D, { no: n, level: n.slice(0, 3), qs: l }); store(); return render(); },
    newpaper: () => { D.no = newNo(D.level); D.qs = paperLines(D.no); store(); render(); }, find: () => { ST.add = ST.add ? 0 : 1; render(); }, search, pcand: () => printPaper(false), pexam: () => printPaper(true),
    start: () => { if (!D.name.trim() || !D.by.trim()) return ui.toast('The names of candidate and examiner are needed', 'bad'); if (!D.qs.length) return ui.toast('The paper has no question', 'bad'); Object.assign(D, { stage: 'run', at: new Date().toISOString(), i: 0, asked: -1 }); ST.add = 0; store(); if (D.target) send({ type: 'exam', op: 'begin', a: { no: D.no } }); else sim.exam('begin', { no: D.no }); render(); if (!D.target) ui.toast('The candidate\u2019s card appears in the further windows of this plant (button \u29c9 of the top bar), not in this one'); return undefined; },
    ask, clear: () => { clear(); store(); render(); }, nofault: () => { if (D.target) send({ type: 'clearFaults' }); else { for (const id of Object.keys(sim.s.f)) if (sim.s.f[id]) sim.fault(id, 0); } },
    pstart: startPractical, pfind: fetchPractical, close: () => { clear(); D.stage = 'close'; store(); render(); }, back: () => { D.stage = 'run'; store(); render(); },
    drop: () => ui.confirm('Break off this examination? Nothing is stored.', () => { leave(); D = null; store(); examCard.holder = false; render(); }),
    save: async () => { if (!D.dec) return ui.toast('The decision of the examiner is missing', 'bad'); const r = REC.validateExam(recNow()); try { await net.saveExam(r); } catch (e) { return ui.toast(e.message, 'bad'); } leave(); D = null; store(); examCard.holder = false; ui.toast('The record is stored'); ST.tab = 'rec'; ST.rec = r; await load(); return render(); },
    reclist: () => { ST.rec = null; render(); }, recprint: () => printRecord(ST.rec), recfile: async () => { try { const l = []; for (const b of ST.briefs) l.push(await net.exam(b.id)); file('ers-examinations.json', JSON.stringify({ ers: 'examinations', release: RELEASE.version, exams: l }, null, 1)); } catch (e) { ui.toast(e.message, 'bad'); } },
    onew: () => { ST.edit = { id: '', q: '', k: '', c: [], ref: '' }; render(); }, ocancel: () => { ST.edit = null; render(); }, oexp: () => file('ers-questions.json', JSON.stringify({ ers: 'questions', release: RELEASE.version, questions: mine() }, null, 1)), oimp: () => q('#ofile').click(),
    osave: async () => { const E = editor(); let x; try { x = REC.validateQuestion({ id: E.id, q: E.q, c: E.c.join(' '), k: REC.pointsFrom(E.k), ref: E.ref }); } catch (e) { return ui.toast(e.message.charAt(0).toUpperCase() + e.message.slice(1), 'bad'); } if (await change((n) => { n.questions = [...n.questions.filter((y) => y.id !== x.id), x]; }, 'Question saved')) ST.edit = null; return render(); },
  };
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || !d.contains(b) || b.disabled) return undefined; const x = b.dataset;
    if (x.tab) { ST.tab = x.tab; ST.rec = null; render(); await load(); return render(); }
    if (x.a) return A[x.a]();
    if (x.begin !== undefined) { begin(x.begin); return render(); }
    if (x.grade) { const k = ST.set[ST.i]; study(EX.grade(study(), k, x.grade, day())); ST.tally.push(x.grade); Object.assign(ST, { i: ST.i + 1, open: 0, got: [], sel: {} }); if (ST.i >= ST.set.length) ST.set = null; host.scrollTop = 0; return render(); }
    if (x.ptk) { const [i, k] = x.ptk.split(':').map(Number); if (ST.tab === 'study') tick(ST, Q(ST.set[ST.i]), i, k); else { const z = cur(); tick(z, Q(z.key), i, k); z.seen = 1; z.man[i] = 1; store(); } return render(); }
    if (x.pg) return ui.go(x.pg); if (x.th) { ui.walkGoal = x.th; return ui.go('walk'); } if (x.gd) { ui.guide.sel = x.gd; return ui.go('guide'); }
    if (x.new) { D = fresh(x.new); store(); return render(); }
    if (x.end) { try { await net.send([x.end], { type: 'exam', op: 'end' }); ST.stations.forEach((s) => { if (s.id === x.end && s.summary) s.summary.exam = null; }); } catch (er) { ui.toast(er.message, 'bad'); } return render(); }
    if (x.mv) { const [i, by] = x.mv.split(':').map(Number), z = D.qs.splice(i, 1)[0]; D.qs.splice(i + by, 0, z); store(); return render(); }
    if (x.other) { const i = +x.other, k = EX.another(D.qs.map((z) => z.key), i, D.level, D.qs[i].fn, ++ST.old); if (k) D.qs[i] = line({ key: k, fn: D.qs[i].fn }); else ui.toast('There is no other question of this kind', 'bad'); store(); return render(); }
    if (x.rm) { D.qs.splice(+x.rm, 1); store(); return render(); }
    if (x.addq) { if (D.qs.length >= REC.MARKS.max) return ui.toast(`A paper holds ${REC.MARKS.max} questions`, 'bad'); const y = Q(x.addq); D.qs.push(line({ key: x.addq, fn: EX.fnIn(y, EX.EXAM_BY_ID[D.level]) })); store(); return render(); }
    if (x.i) return go(+x.i); if (x.go) return go(D.i + +x.go); if (x.give) return ui.confirm('Put this malfunction on the plant of the candidate?', () => give(x.give, 0.7));
    if (x.v !== undefined) { const z = cur(); z.v = z.v === x.v ? '' : x.v; if (x.v) z.seen = 1; store(); return render(); }
    if (x.rec) { try { ST.rec = await net.exam(x.rec); } catch (er) { ui.toast(er.message, 'bad'); } return render(); }
    if (x.oc) { const E = editor(); E.c = E.c.includes(x.oc) ? E.c.filter((c) => c !== x.oc) : [...E.c, x.oc]; return render(); }
    if (x.oedit) { const o = mine().find((y) => y.id === x.oedit); ST.edit = { id: o.id, q: o.q, k: REC.pointsText(o.k), c: o.c.split(' '), ref: o.ref }; return render(); }
    if (x.odel) return ui.confirm('Delete this question? Records that hold it keep it.', async () => { await change((n) => { n.questions = n.questions.filter((y) => y.id !== x.odel); }, 'Question deleted'); render(); });
    return undefined;
  });
  d.addEventListener('change', async (e) => {
    const t = e.target, x = t.dataset;
    if (x.s) { ST[x.s] = t.value; if (x.s === 'table') ST.comp = ''; return render(); }
    if (x.pt) { const i = +x.pt; if (ST.tab === 'study') tick(ST, Q(ST.set[ST.i]), i); else { const z = cur(); tick(z, Q(z.key), i); z.seen = 1; z.man[i] = 1; store(); } return render(); }
    if (t.id === 'exPrep') { ST.prep = t.checked ? 1 : 0; return undefined; } if (t.id === 'exNote') { cur().note = t.value; return store(); }
    if (x.d && D) {
      if (x.d === 'level') { D = fresh(t.value, { who: D.who, name: D.name, cno: D.cno, by: D.by, target: D.target, tname: D.tname }); store(); return render(); }
      if (x.d === 'who') { const p = people().find((y) => y.id === t.value); D.who = t.value; if (p) { D.name = p.name; D.cno = p.no; } store(); return render(); }
      if (x.d === 'prac') { const p = exercise(t.value); D.prac = p ? { ex: p.id, title: p.title, key: '', at: '', score: null, pass: PASS } : null; store(); return undefined; }
      if (x.d === 'target') { D.target = t.value; D.tname = (ST.stations.find((s) => s.id === t.value) || { name: '' }).name; return store(); }
      D[x.d] = t.value; if (x.d === 'name' && !people().some((y) => y.id === D.who && y.name === t.value)) D.who = ''; return store();
    }
    if (t.id === 'ofile') { const f = t.files[0]; t.value = ''; if (!f) return undefined; try { const o = JSON.parse(await f.text()); if (!o || o.ers !== 'questions' || !Array.isArray(o.questions)) throw new Error('this is not a file of questions'); const l = o.questions.slice(0, 500).map((y) => { try { return REC.validateQuestion(y); } catch (er) { return null; } }).filter(Boolean); await change((n) => { n.questions = [...n.questions.filter((y) => !l.some((z) => z.id === y.id)), ...l]; }, `${l.length} questions brought in`); } catch (er) { ui.toast('Not accepted: ' + er.message, 'bad'); } return render(); }
    return undefined;
  });
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'exFind') search(); if (e.key === 'Enter' && e.target.id === 'exNo') A.paper(); });

  let last = -1e9, busy = false; const typing = () => { const a = document.activeElement; return !!a && d.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox'; };
  render();
  return {
    update() {
      const now = performance.now(), every = ST.tab === 'hold' && D ? 2000 : 8000; feed();
      if (busy || now - last < (ST.loaded ? every : 300) || (net.available === null && !net.off)) return; last = now; busy = true; const was = JSON.stringify([ST.data, ST.stations.map((s) => s.id + s.name + !!(s.summary && s.summary.exam)), ST.briefs.length, ST.err, inst()]);
      load().then(() => { const is = JSON.stringify([ST.data, ST.stations.map((s) => s.id + s.name + !!(s.summary && s.summary.exam)), ST.briefs.length, ST.err, inst()]); if (is !== was && !typing() && !ST.edit && !(ST.tab === 'study' && ST.set)) render(); }).finally(() => { busy = false; });
    },
  };
}
