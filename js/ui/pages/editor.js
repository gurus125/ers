// Exercise editor: the instructor builds exercises from initial condition, timed events and
// objectives picked from a library of plant conditions. Definitions are kept in this browser,
// can be saved to / loaded from a file and are sent to trainee stations when the exercise starts.
import { CONDITIONS, COND_BY_ID, ENV_KEYS, READING_NAMES, validate, compile, condDef, condText, onShip } from '../../core/custom.js';
import { icShip, SHIPS } from '../../core/ships.js';
import { MAINT_JOBS } from '../../models/maint.js';
import { SAMPLES } from '../../models/chem.js';
import { FAULTS } from '../../core/faults.js';
import { ALARMS } from '../../core/alarms.js';
import { TELEGRAPH, MOTORS } from '../../core/plant.js';
import { ICS } from './info.js';
import { THINGS } from '../../models/arrange.js';

const KEY = 'ers.custom';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function customList() { try { return (JSON.parse(localStorage.getItem(KEY) || '[]') || []).filter((d) => { try { validate(d); return true; } catch (e) { return false; } }); } catch (e) { return []; } }
function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
/** Puts an exercise into the list of this PC. */
export function keepExercise(def) { const v = validate(def); return store([...customList().filter((x) => x.id !== v.id), v]); }
const blank = () => ({ id: 'x' + Date.now().toString(36), title: '', ic: 'sea', minutes: 30, brief: '', hints: [], events: [], tasks: [{ cond: 'me_run', pts: 10, mode: 'action' }], diag: [] });
const opt = (v, t, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`;
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;

export function editor(host, ui) {
  const d = document.createElement('div'); d.className = 'hpage'; host.appendChild(d);
  let cur = blank();
  const q = (x) => d.querySelector(x);

  /** The ship of the initial condition decides what can be chosen. */
  const ship = () => icShip(cur.ic), here = (kind, x) => onShip(kind, x, ship()), FL = () => FAULTS.filter((f) => here('fault', f.id)), first = () => ({ cond: ship() === 'ms' ? 'ms_run' : 'me_run', ...(ship() === 'ms' ? { v: 2 } : {}), pts: 10, mode: 'action' });
  const param = (k, i) => {
    const c0 = COND_BY_ID[k.cond], c = { ...c0, def: condDef(c0, ship()) };
    if (!c.p) return '';
    if (c.p === 'num') return `<input data-t="${i}" data-f="v" type="number" step="any" value="${k.v ?? c.def}" style="width:80px"> ${esc(c.unit)}`;
    if (c.p === 'tg') return `<select data-t="${i}" data-f="v">${TELEGRAPH.map((t, j) => opt(j, t.name, k.v ?? c.def)).join('')}</select>`;
    if (c.p === 'motor') return `<select data-t="${i}" data-f="v" style="max-width:230px">${Object.entries(MOTORS).filter(([id]) => here('motor', id)).map(([id, m]) => opt(id, m.name, k.v ?? c.def)).join('')}</select>`;
    if (c.p === 'job') return `<select data-t="${i}" data-f="v" style="max-width:230px">${MAINT_JOBS.filter((j) => here('job', j.id)).map((j) => opt(j.id, j.name, k.v ?? c.def)).join('')}</select>`;
    if (c.p === 'thing') return `<select data-t="${i}" data-f="v" style="max-width:230px">${THINGS.slice().sort((a, b) => a.n.localeCompare(b.n)).map((t) => opt(t.id, t.n, k.v ?? c.def)).join('')}</select>`;
    if (c.p === 'sample') return `<select data-t="${i}" data-f="v" style="max-width:230px">${Object.entries(SAMPLES).filter(([id]) => here('sample', id)).map(([id, v]) => opt(id, v[0], k.v ?? c.def)).join('')}</select>`;
    if (c.p === 'fault') { const set = [...new Set([...cur.events.filter((e) => e.kind === 'fault').map((e) => e.id), k.v].filter(Boolean))], l = cur.events.some((e) => e.kind === 'fault') ? FAULTS.filter((f) => set.includes(f.id)) : FL(); return `<select data-t="${i}" data-f="v" style="max-width:230px">${l.map((f) => opt(f.id, f.sys + ': ' + f.name, k.v ?? c.def)).join('')}</select>`; }
    if (c.p === 'alarm') return `<select data-t="${i}" data-f="v" style="max-width:230px">${ALARMS.filter((a) => here('alarm', a.tag)).map((a) => opt(a.tag, a.tag + ' ' + a.text, k.v ?? c.def)).join('')}</select>`;
    return `<select data-t="${i}" data-f="v">${READING_NAMES.filter((n) => here('reading', n)).map((n) => opt(n, n, k.v ?? c.def)).join('')}</select> <input data-t="${i}" data-f="n" type="number" step="any" value="${k.n ?? 0}" style="width:80px">`;
  };
  const evParam = (e, i) => {
    if (e.kind === 'fault') return `<select data-e="${i}" data-f="id" style="max-width:330px">${FL().map((f) => opt(f.id, f.sys + ': ' + f.name, e.id)).join('')}</select> severity <input data-e="${i}" data-f="sev" type="number" min="5" max="100" step="5" value="${Math.round((e.sev ?? 1) * 100)}" style="width:64px"> % <label><input type="checkbox" data-e="${i}" data-f="diag"${cur.diag.includes(e.id) ? ' checked' : ''}> to be diagnosed (5 points)</label>`;
    if (e.kind === 'clear') return `<select data-e="${i}" data-f="id" style="max-width:330px">${FL().map((f) => opt(f.id, f.sys + ': ' + f.name, e.id)).join('')}</select>`;
    if (e.kind === 'order') return `<select data-e="${i}" data-f="i">${TELEGRAPH.map((t, j) => opt(j, t.name, e.i)).join('')}</select>`;
    if (e.kind === 'msg') return `<input data-e="${i}" data-f="text" value="${esc(e.text || '')}" maxlength="200" style="width:420px" placeholder="Message from the bridge">`;
    return `<select data-e="${i}" data-f="key">${Object.entries(ENV_KEYS).map(([k, v]) => opt(k, v[0], e.key)).join('')}</select> = <input data-e="${i}" data-f="value" type="number" step="any" value="${e.value ?? 0}" style="width:80px">`;
  };
  const groups = () => [...new Set(CONDITIONS.filter((c) => here('cond', c.id)).map((c) => c.grp))];
  const condSel = (k, i) => `<select data-t="${i}" data-f="cond" style="max-width:300px">${groups().map((g) => `<optgroup label="${esc(g)}">${CONDITIONS.filter((c) => c.grp === g && here('cond', c.id)).map((c) => opt(c.id, c.text, k.cond)).join('')}</optgroup>`).join('')}</select>`;

  const render = () => {
    const saved = customList();
    d.innerHTML = `<h2>Exercise Editor</h2>
    <p class="lead">Build your own assessed exercises: choose the starting condition, programme what happens and when, and pick the objectives the trainee is scored on. Saved exercises appear on the Session page of this PC and can be started on trainee stations from the Classroom page.</p>
    <div class="card"><h3 style="margin-top:0">Saved exercises on this PC</h3>
      <div id="list">${saved.length ? saved.map((x) => `<div class="row" style="padding:3px 0"><b style="min-width:260px">${esc(x.title)}</b><span class="tag">${x.minutes} min</span><span class="tag">${x.tasks.length} objectives</span><span class="spacer"></span><button data-edit="${esc(x.id)}">EDIT</button><button data-run="${esc(x.id)}" class="on">START HERE</button><button data-exp="${esc(x.id)}">SAVE TO FILE</button><button data-del="${esc(x.id)}" class="red">DELETE</button></div>`).join('') : '<span style="color:var(--dim)">None yet.</span>'}</div>
      <div class="row" style="margin-top:8px"><button id="new">NEW EXERCISE</button><button id="imp">OPEN FILE…</button><input type="file" id="file" accept=".json" hidden></div></div>
    <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Exercise</h3>
      <div class="row"><label style="width:130px">Title</label><input id="title" maxlength="120" value="${esc(cur.title)}" style="width:420px" placeholder="e.g. Loss of sea water cooling at sea"></div>
      <div class="row" style="margin-top:6px"><label style="width:130px">Initial condition</label><select id="ic">${['ls', 'ms'].map((k) => `<optgroup label="${esc(SHIPS[k].short)}">${ICS.filter(([f]) => icShip(f) === k).map(([f, n]) => opt(f, n, cur.ic)).join('')}</optgroup>`).join('')}</select><label style="margin-left:14px">Time allowed</label><input id="min" type="number" min="5" max="480" value="${cur.minutes}" style="width:70px"> min
        <label style="margin-left:14px">Repair work</label><select id="rate">${[['', 'as set on the page Maintenance'], [1, 'in real time'], [3, '3 times faster'], [6, '6 times faster'], [12, '12 times faster'], [30, '30 times faster']].map(([v, t]) => opt(v, t, cur.rate || '')).join('')}</select>
        <label style="margin-left:14px">STCW reference</label><input id="stcw" maxlength="120" value="${esc(cur.stcw || '')}" style="width:260px" placeholder="optional"></div>
      <div class="row" style="margin-top:6px;align-items:flex-start"><label style="width:130px">Briefing</label><textarea id="brief" maxlength="1500" rows="3" style="flex:1;max-width:900px" placeholder="What the trainee is told: plant state, task, what to report.">${esc(cur.brief)}</textarea></div>
      <div class="row" style="margin-top:6px;align-items:flex-start"><label style="width:130px">Guidance</label><textarea id="hints" maxlength="2400" rows="2" style="flex:1;max-width:900px" placeholder="Optional hints shown on request, one per line.">${esc((cur.hints || []).join('\n'))}</textarea></div>
      <h3>Programme (events in exercise time)</h3>
      <table class="tbl"><thead><tr><th style="width:110px">At (min:s)</th><th style="width:170px">Event</th><th>Detail</th><th style="width:60px"></th></tr></thead><tbody>
      ${cur.events.map((e, i) => `<tr><td><input data-e="${i}" data-f="at" value="${mmss(e.at || 0)}" style="width:70px"></td><td><select data-e="${i}" data-f="kind">${[['fault', 'Malfunction ON'], ['clear', 'Malfunction OFF'], ['order', 'Telegraph order'], ['msg', 'Bridge message'], ['env', 'Environment']].map(([v, t]) => opt(v, t, e.kind)).join('')}</select></td><td>${evParam(e, i)}</td><td><button data-edel="${i}">✕</button></td></tr>`).join('')}
      </tbody></table><div class="row" style="margin-top:6px"><button id="addE">ADD EVENT</button></div>
      <h3>Objectives</h3>
      <table class="tbl"><thead><tr><th>Condition to reach or keep</th><th style="width:80px">Points</th><th style="width:330px">Scoring</th><th>Own wording (optional)</th><th style="width:60px"></th></tr></thead><tbody>
      ${cur.tasks.map((k, i) => `<tr><td>${condSel(k, i)} ${param(k, i)}</td><td><input data-t="${i}" data-f="pts" type="number" min="1" max="100" value="${k.pts}" style="width:60px"></td>
        <td><select data-t="${i}" data-f="mode">${[['action', 'reached at any time'], ['within', 'reached within'], ['maintain', 'kept throughout']].map(([v, t]) => opt(v, t, k.mode)).join('')}</select>${k.mode === 'within' ? ` <input data-t="${i}" data-f="within" value="${mmss(k.within ?? 300)}" style="width:56px">` : ''}${k.mode !== 'maintain' ? ` after <input data-t="${i}" data-f="from" value="${mmss(k.from || 0)}" style="width:56px">` : ''}<br><label title="The trainee sees this objective when the exercise has ended: it would give something away"><input type="checkbox" data-t="${i}" data-f="hid"${k.hid ? ' checked' : ''}> closed until the end</label></td>
        <td><input data-t="${i}" data-f="text" maxlength="160" value="${esc(k.text || '')}" placeholder="${esc(safeText(k))}" style="width:100%"></td><td><button data-tdel="${i}">✕</button></td></tr>`).join('')}
      </tbody></table><div class="row" style="margin-top:6px"><button id="addT">ADD OBJECTIVE</button><span id="sum" style="color:var(--dim);font-size:12.5px"></span></div>
      <p style="color:var(--dim);font-size:12.5px;margin:10px 0 0">Scoring is the same as for the built-in exercises: "kept throughout" objectives are lost when violated and count in proportion to the actions achieved; each malfunction marked "to be diagnosed" is worth 5 points when reported; black-out costs 15, engine shut-down 10, slow-down 5 and a wrong report 3 points. Pass mark 70 %.</p>
      <div class="row" style="margin-top:12px"><button id="save" class="on">SAVE</button><button id="run" class="amber">SAVE AND START HERE</button><span id="msg" style="color:var(--dim)"></span></div></div>`;
    const pts = cur.tasks.reduce((a, k) => a + (+k.pts || 0), 0) + 5 * cur.diag.length;
    q('#sum').textContent = `${cur.tasks.length} objectives · ${pts} points in total`;
    bind();
  };
  const safeText = (k) => { try { const c = COND_BY_ID[k.cond]; return condText({ ...k, v: k.v ?? condDef(c, ship()), n: k.n ?? 0 }); } catch (e) { return ''; } };
  const time = (v) => { const m = String(v).trim().match(/^(\d+)(?::(\d{1,2}))?$/); return m ? +m[1] * 60 + (m[2] ? +m[2] : 0) : 0; };
  const head = () => { cur.title = q('#title').value; cur.ic = q('#ic').value; cur.minutes = +q('#min').value || 30; cur.stcw = q('#stcw').value; if (q('#rate').value) cur.rate = +q('#rate').value; else delete cur.rate; cur.brief = q('#brief').value; cur.hints = q('#hints').value.split('\n').map((x) => x.trim()).filter(Boolean); };
  const say = (t, bad) => { ui.toast(t, bad ? 'bad' : ''); };
  const save = () => {
    head();
    let v; try { v = validate(cur); } catch (e) { say('Cannot save: ' + e.message, true); return null; }
    const list = customList().filter((x) => x.id !== v.id); list.push(v);
    if (!store(list)) { say('This browser does not allow storage; use SAVE TO FILE', true); return null; }
    cur = JSON.parse(JSON.stringify(v)); cur.id = v.id.replace(/^custom-/, '');
    return v;
  };
  const start = async (def) => { try { compile(def); } catch (e) { return say('Cannot start: ' + e.message, true); } await ui.loadIC(def.ic); ui.scn.startCustom(def); ui.go('assess'); };

  function bind() {
    q('#new').onclick = () => { cur = blank(); render(); };
    q('#imp').onclick = () => q('#file').click();
    q('#file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const v = validate(JSON.parse(await f.text())); cur = JSON.parse(JSON.stringify(v)); cur.id = v.id.replace(/^custom-/, ''); render(); say('Exercise opened - SAVE keeps it on this PC'); } catch (er) { say('Not an exercise file: ' + er.message, true); } };
    q('#ic').onchange = () => {                                                     // the other ship: what does not exist there goes out of the exercise
      const was = icShip(cur.ic); head(); if (icShip(cur.ic) === was) return; const ok = (k) => here('cond', k.cond) && (!COND_BY_ID[k.cond].p || !['motor', 'job', 'sample', 'alarm', 'reading', 'fault'].includes(COND_BY_ID[k.cond].p) || here(COND_BY_ID[k.cond].p, k.v)), n = cur.events.length + cur.tasks.length;
      cur.events = cur.events.filter((e) => !e.id || here('fault', e.id)); cur.diag = cur.diag.filter((id) => here('fault', id)); cur.tasks = cur.tasks.filter(ok); const gone = n - cur.events.length - cur.tasks.length; if (!cur.tasks.length) cur.tasks.push(first()); render(); if (gone) say(`${gone} ${gone === 1 ? 'entry does' : 'entries do'} not exist on ${SHIPS[ship()].name} and went out of the exercise`);
    };
    q('#addE').onclick = () => { head(); cur.events.push({ at: 60, kind: 'fault', id: FL()[0].id, sev: 1 }); render(); };
    q('#addT').onclick = () => { head(); cur.tasks.push(first()); render(); };
    q('#save').onclick = () => { if (save()) { render(); say('Exercise saved'); } };
    q('#run').onclick = () => { const v = save(); if (v) start(v); };
    d.querySelectorAll('[data-edel]').forEach((b) => { b.onclick = () => { head(); cur.events.splice(+b.dataset.edel, 1); render(); }; });
    d.querySelectorAll('[data-tdel]').forEach((b) => { b.onclick = () => { head(); cur.tasks.splice(+b.dataset.tdel, 1); render(); }; });
    d.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => { const x = customList().find((y) => y.id === b.dataset.edit); if (x) { cur = JSON.parse(JSON.stringify(x)); cur.id = x.id.replace(/^custom-/, ''); render(); } }; });
    d.querySelectorAll('[data-run]').forEach((b) => { b.onclick = () => { const x = customList().find((y) => y.id === b.dataset.run); if (x) start(x); }; });
    d.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => ui.confirm('Delete this exercise from this PC?', () => { store(customList().filter((y) => y.id !== b.dataset.del)); render(); }); });
    d.querySelectorAll('[data-exp]').forEach((b) => { b.onclick = () => { const x = customList().find((y) => y.id === b.dataset.exp); if (!x) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(x, null, 1)], { type: 'application/json' })); a.download = `ers-exercise-${x.title.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 40) || 'custom'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }; });
    d.querySelectorAll('[data-e]').forEach((el) => { el.onchange = () => {
      head(); const e = cur.events[+el.dataset.e], f = el.dataset.f;
      if (f === 'at') e.at = time(el.value);
      else if (f === 'kind') { const at = e.at; for (const k of Object.keys(e)) delete e[k]; e.at = at; e.kind = el.value; if (e.kind === 'fault' || e.kind === 'clear') { e.id = FL()[0].id; e.sev = 1; } else if (e.kind === 'order') e.i = 4; else if (e.kind === 'msg') e.text = ''; else { e.key = 'tSea'; e.value = 20; } }
      else if (f === 'sev') e.sev = Math.min(1, Math.max(0.05, +el.value / 100));
      else if (f === 'diag') { cur.diag = cur.diag.filter((x) => x !== e.id); if (el.checked) cur.diag.push(e.id); }
      else if (f === 'i' || f === 'value') e[f] = +el.value;
      else { if (f === 'id') cur.diag = cur.diag.filter((x) => x !== e.id); e[f] = el.value; }
      render();
    }; });
    d.querySelectorAll('[data-t]').forEach((el) => { el.onchange = () => {
      head(); const k = cur.tasks[+el.dataset.t], f = el.dataset.f;
      if (f === 'cond') { k.cond = el.value; const c = COND_BY_ID[k.cond]; k.v = condDef(c, ship()); k.n = 0; if (!c.p) delete k.v; if (c.p === 'fault') { const e = cur.events.find((x) => x.kind === 'fault'); if (e) k.v = e.id; } }
      else if (f === 'from' || f === 'within') k[f] = time(el.value);
      else if (f === 'hid') { if (el.checked) k.hid = 1; else delete k.hid; }
      else if (f === 'pts' || f === 'n') k[f] = +el.value;
      else if (f === 'v') { const c = COND_BY_ID[k.cond]; k.v = c.p === 'num' || c.p === 'tg' ? +el.value : el.value; }
      else k[f] = el.value;
      render();
    }; });
  }
  render();
  return { update() {} };
}
