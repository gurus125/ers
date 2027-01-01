// Debriefing: the course of the exercise on one time axis, with the curves of the readings, the numbers of the alarms, what
// followed every malfunction, the notes of the instructor, and the way from any moment into the replay.
// What is shown is taken from js/core/course.js, the figure is drawn by js/ui/coursefig.js.
import { net } from '../net.js';
import { link } from '../link.js';
import { printPage } from '../print.js';
import { seesFaults } from './info.js';
import { READINGS, READINGS_OF } from '../../core/readings.js';
import { course, noteText, shipOfTrack, telling } from '../../core/course.js';
import { shipOf } from '../../core/ships.js';
import { SCREEN, alarmsHtml, answersHtml, between, courseFigure, nearTime, numbersHtml, paperHtml, span_ } from '../coursefig.js';
import { RELEASE } from '../../core/version.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const clock = (c) => { const s = ((Math.floor(c) % 86400) + 86400) % 86400; return [s / 3600, (s % 3600) / 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'); };
// the part that is shown, the curves and the moment survive a rebuild of the page (the replay rebuilds it)
const ST = { key: '', a: 0, b: null, sel: null, pin: null, list: 0, kept: null };
/** Opens the page with the course that was kept with a result of the class. */
export async function openKept(ui, r) { try { ST.kept = { r, ...(await net.course(r)) }; ui.go('debrief'); } catch (e) { ui.toast(e.message, 'bad'); } }
/** Whose exercise a result of the class is. */
const whose = (r) => `${(r.who || []).map((w) => w.name).join(', ') || r.name} \u00b7 ${r.title}`;
/** Opens the replay of the recording that was kept with a result of the class. */
export const replayKept = (ui, r, o = {}) => ui.openRecording({ station: r.station, key: r.key }, { label: whose(r), ...o });

/** The course of what runs or ran on this plant: the whole of it also while an earlier moment is replayed. Or the one that was opened from the results. */
function present(ui) {
  if (ST.kept && link.locked()) ST.kept = null; const kp = ST.kept; if (kp) return { kept: kp.r, s: null, st: { ended: 1 }, sc: null, tr: kp.tr, open: true, c: kp.c, key: `kept:${kp.r.station}/${kp.r.key}` };
  const f = link.panel ? { s: ui.sim.s, log: ui.sim.s.log } : ui.rec.final(), s = f.s, st = s.scn, sc = st ? ui.scn.active : null, tr = ui.rec.track, open = seesFaults(s);
  const c = course(s, { log: f.log, t0: st ? st.t0 : link.panel ? undefined : ui.rec.t0, tasks: sc ? sc.tasks : [], open });
  return { s, st, sc, tr, open, c, key: st ? `${st.id}:${st.t0}` : `free:${c.t0}` };
}

export function debrief(host, ui) {
  const { sim, rec } = ui, d = document.createElement('div'); d.className = 'hpage'; host.appendChild(d); const tr0 = present(ui).tr, mine = READINGS_OF[tr0 && tr0.t.length ? shipOfTrack(tr0) : shipOf(sim.s)];
  d.innerHTML = `<h2>Debriefing: course of the exercise</h2><p class="lead" id="cfl"></p>
    <div class="row cf-bar"><button id="cfBack" class="amber" hidden>BACK TO THIS PLANT</button><button id="cfAll">WHOLE EXERCISE</button><button id="cfIn">ZOOM IN</button><button id="cfOut">ZOOM OUT</button><span id="cfPin"></span><button id="cfRep" class="on"></button>
      <span class="spacer"></span><button id="cfPrt">PRINT</button></div>
    <div class="row cf-bar" id="cfSel"><span class="dim">Curves</span>${[0, 1, 2, 3].map((k) => `<select data-c="${k}" aria-label="Curve ${k + 1}"><option value="-1">\u2013</option>${mine.map((i) => `<option value="${i}">${esc(READINGS[i][0])}${READINGS[i][1] ? ` [${esc(READINGS[i][1])}]` : ''}</option>`).join('')}</select>`).join('')}<button id="cfAuto" title="The readings that the malfunctions move, then those which moved most">CHOOSE FOR ME</button></div>
    <div class="card cf" id="cfFig" tabindex="0" aria-label="Time axis: arrow keys move the line, Enter marks a moment, plus and minus change the part shown, Home shows everything"><div id="cfSvg"></div><div class="cf-x" hidden></div><div class="cf-x cf-mark" hidden></div><div class="cf-x cf-now" hidden><span>replay</span></div><div class="cf-sel" hidden></div><div class="cf-tip" hidden></div></div>
    <p class="cf-note">Point at the figure to read the values; click to mark a moment; drag to show a part. Filled bars: nobody had acknowledged the alarm yet.</p>
    <div class="grid g2"><div class="card"><h3 style="margin-top:0">Alarms in numbers</h3><div id="cfNum"></div></div>
      <div class="card"><h3 style="margin-top:0">Notes for the debriefing</h3><div class="row" id="cfNew"><input id="cfTxt" maxlength="240" placeholder="What should be talked about?" style="flex:1;min-width:180px"><button id="cfAdd">NOTE</button></div><div id="cfNotes" style="margin-top:8px"></div></div></div>
    <div class="card" id="cfAnsC" style="margin-top:14px"><h3 style="margin-top:0">What followed the malfunctions</h3><div id="cfAns" class="cf-wide"></div></div>
    <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Alarms</h3><div id="cfAl" class="cf-wide"></div></div>
    <details class="card" id="cfDet" style="margin-top:14px"${ST.list ? ' open' : ''}><summary>Everything that happened in the part shown</summary><div id="cfList" class="cf-wide" style="margin-top:10px"></div></details>`;
  const q = (x) => d.querySelector(x), fig = q('#cfFig'), svg = q('#cfSvg'), line = fig.querySelector('.cf-x'), mark = fig.querySelector('.cf-mark'), now = fig.querySelector('.cf-now'), band = fig.querySelector('.cf-sel'), tipEl = fig.querySelector('.cf-tip');
  let P = null, F = null, drag = null, at = null, drawn = -1e9, wide = 0, logN = -1, was = '';
  const inst = () => !link.locked(), X = (t) => F.x0 + ((t - F.a) / (F.b - F.a)) * (F.x1 - F.x0), T = (x) => F.a + ((Math.max(F.x0, Math.min(F.x1, x)) - F.x0) / (F.x1 - F.x0)) * (F.b - F.a), put = (el, t) => { const on = t !== null && t >= F.a - 1e-6 && t <= F.b + 1e-6; el.hidden = !on; if (on) { el.style.left = `${X(t)}px`; el.style.top = `${F.top}px`; el.style.height = `${F.h - F.top}px`; } };
  const width = () => Math.max(320, fig.clientWidth - 20), shown = () => [ST.a, ST.b ?? P.c.L];

  function draw() {
    P = present(ui); if (P.key !== ST.key) Object.assign(ST, { key: P.key, a: 0, b: null, sel: null, pin: null });
    const c = P.c, auto = ST.sel === null, sel = auto ? telling(c, P.tr, 4) : ST.sel; wide = width(); if (ST.b !== null && ST.b > c.L) ST.b = null;
    F = courseFigure(c, P.tr, { w: wide, pal: SCREEN, from: ST.a, to: ST.b ?? c.L, sel: sel.filter((i) => i >= 0), rows: 16 }); svg.innerHTML = F.svg;
    d.querySelectorAll('[data-c]').forEach((e, k) => { if (document.activeElement !== e) e.value = String(sel[k] ?? -1); });
    const kr = P.kept, r = P.sc && P.st && P.st.ended && !(P.sc.tasks.some((k) => k.hidden) && !P.open) ? ui.scn.score(P.st) : null;
    q('#cfBack').hidden = !kr; setHtml(q('#cfl'), kr ? `<b>${esc(kr.title)}</b> \u00b7 ${esc((kr.who || []).map((w) => w.name).join(', ') || kr.name)} \u00b7 ${esc(String(kr.at).slice(0, 16).replace('T', ' '))} \u00b7 ${span_(c.L)} \u00b7 ${kr.score} %${kr.left ? ' \u00b7 left before the end' : ''} \u00b7 from the results of the class` : `${P.sc ? esc(P.sc.title) : P.st ? 'Exercise' : 'Free practice, since the plant was loaded'} \u00b7 ${span_(c.L)}${P.st ? (P.st.ended ? ' \u00b7 ended' + (r ? ` with ${r.pct} %` : '') : ' \u00b7 still running') : ''}${c.cut ? ' \u00b7 the event log no longer reaches back to the start' : ''}${!P.open ? ' \u00b7 the malfunctions are shown when the exercise has ended' : ''}${link.panel && (!P.tr.t.length || P.tr.t[0] > c.t0 + 30) ? ' \u00b7 the curves begin where this window was opened' : ''}`);
    setHtml(q('#cfNum'), numbersHtml(c)); q('#cfAnsC').hidden = !c.faults.length; setHtml(q('#cfAns'), answersHtml(c)); setHtml(q('#cfAl'), alarmsHtml(c, P.tr) || 'none');
    setHtml(q('#cfNotes'), c.notes.length ? `<table class="tbl">${c.notes.map((n) => `<tr data-at="${n.t}"><td>${span_(n.t)}</td><td>${esc(n.x)}</td></tr>`).join('')}</table>` : `<p class="cf-note">${P.open ? 'None yet.' : 'Notes are shown when the exercise has ended.'}</p>`);
    list(); drawn = performance.now(); logN = ends(); was = state(); lines();
  }
  const ends = () => { if (P && P.kept) return 0; const l = link.panel || !rec.replaying ? sim.s.log : rec.liveLog; return l.length ? l.length + l[l.length - 1].t : 0; }, state = () => ST.kept ? `kept:${link.locked()}` : `${rec.replaying}|${seesFaults(link.panel ? sim.s : rec.final().s)}|${sim.s.scn ? sim.s.scn.id : ''}|${link.panel && rec.track.t.length ? rec.track.t[0] : ''}`;
  function list() { ST.list = q('#cfDet').open ? 1 : 0; if (!ST.list || !P) return; const l = between(P.c, ...shown()); setHtml(q('#cfList'), l.length ? `<table class="tbl">${l.slice(0, 400).map((e) => `<tr data-at="${e.t.toFixed(1)}"><td>${span_(e.t)}</td><td class="dim">${esc(e.lane)}</td><td>${esc(e.x)}</td></tr>`).join('')}</table>${l.length > 400 ? `<p class="cf-note">${l.length - 400} more lines: show a shorter part.</p>` : ''}` : 'nothing'); }
  function lines() {
    put(mark, ST.pin); put(line, at); put(now, rec.replaying && !P.kept ? sim.s.t - P.c.t0 : null);
    const t = ST.pin ?? ST.a, can = P.kept ? !!P.kept.rec && !link.panel : !link.panel && !ui.assessing() && rec.duration >= 5; setHtml(q('#cfPin'), ST.pin === null ? '' : `Moment ${span_(ST.pin)} \u00b7 ship\u2019s time ${clock(P.c.clock + ST.pin)}`);
    const b = q('#cfRep'), x = `REPLAY FROM ${span_(t)}`; b.hidden = !can; if (b.textContent !== x) b.textContent = x; q('#cfAll').disabled = ST.a <= 0 && ST.b === null; q('#cfNew').hidden = !inst() || !!P.kept;
  }
  const view = (a, b) => { const L = P.c.L, w = Math.max(20, Math.min(L, b - a)); a = Math.max(0, Math.min(a, L - w)); ST.a = a; ST.b = a + w >= L - 0.5 ? null : a + w; if (ST.a < 0.5) ST.a = 0; draw(); };
  const zoom = (k) => { const [a, b] = shown(), m = ST.pin !== null && ST.pin >= a && ST.pin <= b ? ST.pin : (a + b) / 2; view(m - (m - a) * k, m + (b - m) * k); };
  const pin = (t) => { ST.pin = t === null ? null : Math.max(0, Math.min(P.c.L, t)); if (ST.pin !== null && (ST.pin < F.a || ST.pin > F.b)) { const w = F.b - F.a; view(ST.pin - w / 2, ST.pin + w / 2); } else lines(); };

  // the words under the pointer: time, values of the curves, what the mark says, what else happened at that time
  function tell(x, y, el) {
    if (!F || !P) return; const t = T(x), own = el && el.closest && el.closest('[data-t]'), n = nearTime(P.c, P.tr, t, (F.b - F.a) / 130, 7); at = t; put(line, t);
    const vals = F.charts.map((h) => { const r = READINGS[h.i], v = n.row ? n.row[h.i] : NaN; return `<span>${esc(r[0])}</span><b>${Number.isFinite(v) ? `${v.toFixed(r[2])} ${esc(r[1])}` : '\u2013'}</b>`; }).join('');
    const says = own ? own.dataset.t : '', rest = n.near.filter((e) => !says.includes(e.x));
    tipEl.innerHTML = `<div class="cf-t">${span_(t)} <span class="dim">\u00b7 ${clock(P.c.clock + t)}</span></div>${vals ? `<div class="kv">${vals}</div>` : ''}${says ? `<div class="cf-own">${esc(says)}</div>` : ''}${rest.length ? `<div class="cf-near">${rest.map((e) => `<div><span class="dim">${esc(e.lane)}</span> ${esc(e.x)}</div>`).join('')}</div>` : ''}`;
    tipEl.hidden = false; const w = tipEl.offsetWidth, h = tipEl.offsetHeight, right = X(t) + 14 + w < fig.clientWidth - 4; tipEl.style.left = `${right ? X(t) + 24 : Math.max(4, X(t) - w - 4)}px`; tipEl.style.top = `${Math.max(4, Math.min(y + 18, fig.clientHeight - h - 6))}px`;
  }
  const quiet = () => { at = null; line.hidden = true; tipEl.hidden = true; }, place = (e) => { const b = svg.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  fig.onpointermove = (e) => {
    const [x, y] = place(e);
    if (drag) { drag.x = x; const m = Math.abs(x - drag.x0) > 5; band.hidden = !m; if (m) { quiet(); const l = Math.max(F.x0, Math.min(x, drag.x0)), r = Math.min(F.x1, Math.max(x, drag.x0)); band.style.left = `${l}px`; band.style.width = `${Math.max(0, r - l)}px`; band.style.top = `${F.top}px`; band.style.height = `${F.h - F.top}px`; } return; }
    if (x < F.x0 - 200 || x > F.x1 + 12) quiet(); else tell(Math.max(x, F.x0), y, e.target);
  };
  fig.onpointerdown = (e) => { if (e.button) return; const [x] = place(e); drag = { x0: x, x, id: e.pointerId }; try { fig.setPointerCapture(e.pointerId); } catch (x1) { /* the pointer has gone */ } };
  fig.onpointerup = (e) => { if (!drag) return; const { x0, x } = drag; drag = null; band.hidden = true; if (Math.abs(x - x0) > 5) { const a = T(Math.min(x, x0)), b = T(Math.max(x, x0)); if (b - a >= 2) view(a, b); } else { const [px, py] = place(e); if (px >= F.x0 - 4) { pin(T(px)); tell(px, py, document.elementFromPoint(e.clientX, e.clientY)); } } };
  fig.onpointercancel = () => { drag = null; band.hidden = true; }; fig.onpointerleave = () => { if (!drag) quiet(); }; fig.ondblclick = () => { ST.a = 0; ST.b = null; draw(); };
  fig.onkeydown = (e) => {
    const [a, b] = shown(), step = (b - a) / (e.shiftKey ? 10 : 100), go = (t) => { const v = Math.max(a, Math.min(b, t)); tell(X(v), F.top + 30, null); };
    if (e.key === 'ArrowRight') go((at ?? ST.pin ?? a) + step); else if (e.key === 'ArrowLeft') go((at ?? ST.pin ?? b) - step); else if (e.key === 'Enter') pin(at); else if (e.key === '+') zoom(0.5); else if (e.key === '-') zoom(2); else if (e.key === 'Home') { ST.a = 0; ST.b = null; draw(); } else if (e.key === 'Escape') { quiet(); pin(null); } else return;
    e.preventDefault(); e.stopPropagation();
  };
  q('#cfAll').onclick = () => { ST.a = 0; ST.b = null; draw(); }; q('#cfIn').onclick = () => zoom(0.5); q('#cfOut').onclick = () => zoom(2);
  q('#cfRep').onclick = () => {
    const t = ST.pin ?? ST.a, k = ST.kept; if (!k) return ui.replayAt(P.c.t0 + t);
    // the recording takes the place of the kept course: the part shown, the curves and the moment stay, and when the replay is left the course is here again
    const keep = { a: ST.a, b: ST.b, sel: ST.sel, pin: ST.pin };
    return replayKept(ui, k.r, { at: t, shown: () => { ST.kept = null; ST.key = present(ui).key; Object.assign(ST, keep); }, back: () => { ST.kept = k; ST.key = `kept:${k.r.station}/${k.r.key}`; } });
  };
  q('#cfBack').onclick = () => { ST.kept = null; draw(); };
  q('#cfAuto').onclick = () => { ST.sel = null; draw(); }; d.querySelectorAll('[data-c]').forEach((e) => { e.onchange = () => { ST.sel = [...d.querySelectorAll('[data-c]')].map((x) => +x.value); e.blur(); draw(); }; });
  q('#cfDet').ontoggle = list; d.addEventListener('click', (e) => { const r = e.target.closest('tr[data-at]'); if (r) { pin(+r.dataset.at); fig.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });
  const add = () => { const v = q('#cfTxt').value.trim(); if (!v) return; const t = ST.pin ?? (rec.replaying ? sim.s.t - P.c.t0 : P.st && P.st.ended ? P.c.L : null), x = noteText(v, t); if (link.panel) sim.log(x, 'instr'); else rec.note(x); q('#cfTxt').value = ''; ui.toast(P.open ? 'Note written' : 'Note written; it is shown when the exercise has ended'); draw(); };
  q('#cfAdd').onclick = add; q('#cfTxt').onkeydown = (e) => { if (e.key === 'Enter') add(); };
  q('#cfPrt').onclick = () => { const c = P.c, sel = (ST.sel || telling(c, P.tr, 4)).filter((i) => i >= 0); printPage(ui, 'Course of the exercise', `<h1>Engine Room Simulator \u2013 Course of the exercise</h1><p><b>${esc(P.kept ? P.kept.title : P.sc ? P.sc.title : 'Free practice')}</b><br>${P.kept ? `${esc((P.kept.who || []).map((w) => w.name).join(', ') || P.kept.name)}, ${esc(String(P.kept.at).slice(0, 16).replace('T', ' '))}, ${P.kept.score} %<br>` : ui.people && ui.people() ? `${esc(ui.people())}<br>` : ''}Duration ${span_(c.L)} \u00b7 ${new Date().toLocaleDateString()} \u00b7 simulator release ${RELEASE.version}</p>${paperHtml(c, P.tr, sel)}`); };
  draw();
  return {
    update() {
      if (drag || !P) return; const t = performance.now(), w = Math.abs(width() - wide) > 2, st = state();
      if (w || st !== was || (t - drawn > (rec.replaying ? 1000 : 3000) && (ends() !== logN || (!P.kept && !rec.replaying && !(P.st && P.st.ended) && !sim.frozen)))) { const a = at; draw(); if (a !== null && !tipEl.hidden) { at = a; put(line, a); } } else lines();
    },
  };
}
