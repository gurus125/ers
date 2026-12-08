// Application shell: navigation, top bar, alarm banner, popups, trend recorder and the real-time loop.
import { Sim } from '../core/sim.js';
import { MOTORS, TELEGRAPH, VESSEL } from '../core/plant.js';
import { ALARMS } from '../core/alarms.js';
import { hms, fmt, clamp } from '../core/util.js';
import { PAGES } from './pages.js';
import { ScenarioEngine } from '../core/scenarios.js';
import { net } from './net.js';
import { JOB_BY_ID } from '../models/maint.js';
import { link } from './link.js';
import { sound } from './sound.js';
import { Recorder } from '../core/recorder.js';
import { RELEASE } from '../core/version.js';
import { WATCH } from '../core/alarms.js';
import { GUIDE_BY_ID, guideProgress } from '../core/guided.js';

const $ = (q) => document.querySelector(q);
const sim = new Sim();
const scn = new ScenarioEngine(sim);
const rec = new Recorder(sim);
{ const start = scn.start.bind(scn); scn.start = (id) => { start(id); rec.reset(); }; const startC = scn.startCustom.bind(scn); scn.startCustom = (def) => { const r = startC(def); rec.reset(); return r; }; }      // an exercise is recorded from its start

export const CTL = {
  ltT: { name: 'LT cooling water temperature controller', unit: '°C', min: 28, max: 45, step: 1, pv: (s) => s.lt.tSup },
  htT: { name: 'Jacket water outlet temperature controller', unit: '°C', min: 60, max: 95, step: 1, pv: (s) => s.ht.tOut },
  loT: { name: 'LO inlet temperature controller', unit: '°C', min: 38, max: 55, step: 1, pv: (s) => s.lo.tIn },
  visc: { name: 'Fuel oil viscosity controller', unit: 'cSt', min: 8, max: 20, step: 0.5, pv: (s) => s.fo.viscMeas },
  blrLvl: { name: 'Boiler drum level controller', unit: '%', min: 30, max: 70, step: 1, pv: (s) => s.stm.level },
  blrP: { name: 'Boiler steam pressure controller', unit: 'bar', min: 5, max: 7.5, step: 0.1, pv: (s) => s.stm.p },
  igP: { name: 'Inert gas deck main pressure controller', unit: 'kPa', min: 2, max: 12, step: 0.5, pv: (s) => s.igg.pDeck },
};

// ---------------- trend recorder ----------------
export const TREND = {
  n: 1800, i: 0, count: 0, t: new Float32Array(1800),
  sig: [
    ['ME rpm', (s) => s.me.rpm, 'rpm'], ['ME power', (s) => s.me.power / 1000, 'kW'], ['Fuel index', (s) => s.me.idx, '%'], ['Ship speed', (s) => s.ship.kn, 'kn'],
    ['Scav. pressure', (s) => s.me.pScav - 1.013, 'bar'], ['TC speed', (s) => s.me.tcRpm, 'rpm'], ['Exh. temp TC in', (s) => s.me.tExh, '°C'], ['Exh. temp cyl 1', (s) => s.me.cyl[0].texh, '°C'],
    ['JCW outlet', (s) => s.ht.tOut, '°C'], ['LO inlet temp', (s) => s.lo.tIn, '°C'], ['LT supply', (s) => s.lt.tSup, '°C'], ['LO pressure', (s) => s.lo.pIn, 'bar'],
    ['Bus frequency', (s) => s.el.bus.f, 'Hz'], ['Bus load', (s) => s.el.bus.p, 'kW'], ['DG1 load', (s) => s.el.gen[0].p, 'kW'], ['DG2 load', (s) => s.el.gen[1].p, 'kW'],
    ['Steam pressure', (s) => s.stm.p, 'bar'], ['Boiler level', (s) => s.stm.level, '%'], ['FO viscosity', (s) => s.fo.viscMeas, 'cSt'], ['FO temp', (s) => s.fo.eng.temp, '°C'],
    ['Start air', (s) => s.air.pMain, 'bar'], ['DG3 load', (s) => s.el.gen[2].p, 'kW'], ['Rudder', (s) => s.sg.rudder, '°'], ['ME SFOC', (s) => s.me.sfoc, 'g/kWh'],
    ['Fuel, all consumers', (s) => s.voy.fH + s.voy.fD, 'kg/h'], ['Carbon dioxide', (s) => s.voy.co2h, 'kg/h'], ['Fuel per mile', (s) => s.voy.perNm, 'kg/nm'], ['Power above clean ship', (s) => s.voy.pEx, '%'],
  ],
  data: [], last: -1e9,
  reset() { this.i = 0; this.count = 0; this.last = -1e9; },
  sample(s) {
    if (s.t - this.last < 2) return;
    this.last = s.t;
    if (!this.data.length) this.data = this.sig.map(() => new Float32Array(this.n));
    this.t[this.i] = s.t;
    for (let k = 0; k < this.sig.length; k++) this.data[k][this.i] = this.sig[k][1](s);
    this.i = (this.i + 1) % this.n; this.count = Math.min(this.count + 1, this.n);
  },
};

// ---------------- popups ----------------
const pop = $('#pop');
function openDlg(html, anchor) {
  pop.hidden = false;
  pop.innerHTML = `<div class="dlg">${html}</div>`;
  const d = pop.firstChild;
  const r = d.getBoundingClientRect();
  let x = (window.innerWidth - r.width) / 2, y = (window.innerHeight - r.height) / 2;
  if (ui.lastClick) { x = clamp(ui.lastClick.x + 14, 8, window.innerWidth - r.width - 8); y = clamp(ui.lastClick.y - 20, 60, window.innerHeight - r.height - 8); }
  d.style.left = x + 'px'; d.style.top = y + 'px';
  return d;
}
function closeDlg() { pop.hidden = true; pop.innerHTML = ''; ui.dlgUpdate = null; }
pop.addEventListener('mousedown', (e) => { if (e.target === pop) closeDlg(); });
document.addEventListener('mousedown', (e) => { ui.lastClick = { x: e.clientX, y: e.clientY }; }, true);

export const ui = {
  sim, scn, rec, lastClick: null, dlgUpdate: null, muted: false,
  toast(text, cls = '') {
    const d = document.createElement('div'); d.textContent = text; d.className = cls;
    $('#toast').appendChild(d); setTimeout(() => d.remove(), 7000);
  },
  motorPopup(id) {
    const D = MOTORS[id];
    const d = openDlg(`<h4>${D.name}</h4><div class="state" id="mst"></div>
      <div class="row"><button data-op="start" class="green">START</button><button data-op="stop">STOP</button>
      <button data-op="stby" class="amber">STAND-BY</button><button data-op="reset">RESET TRIP</button></div>
      <div class="row" style="margin-top:8px"><button data-op="iso" id="miso"></button></div>
      <div class="state" style="margin-top:10px">${D.kW} kW · ${D.bus === 'esb' ? 'Emergency switchboard' : 'Main switchboard'} · <span id="mhrs"></span></div>`);
    const st = d.querySelector('#mst');
    ui.dlgUpdate = (s) => {
      const m = s.m[id];
      d.querySelector('#miso').textContent = m.iso ? 'REMOVE LOCK, CLOSE ISOLATOR' : 'ISOLATE AND LOCK OFF';
      d.querySelector('#mhrs').textContent = s.mt ? Math.round(s.mt.h[id]).toLocaleString('en-US') + ' running hours' : '';
      st.textContent = m.iso ? 'ISOLATED AND LOCKED OFF' : m.trip ? 'TRIPPED - reset required' : m.on ? 'Running' : m.cmd ? (m.lost ? 'Waiting - sequential restart / no power' : 'Start ordered - no power') : m.stby ? 'Stand-by (auto start)' : 'Stopped';
      d.querySelector('[data-op=start]').classList.toggle('on', !!m.cmd); d.querySelector('[data-op=stby]').classList.toggle('on', !!m.stby);
    };
    ui.dlgUpdate(sim.s);
    d.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.op === 'iso') {                    // local isolator with padlock
        const m = sim.s.m[id];
        if (!m.iso && (m.on || m.cmd || m.stby)) return ui.toast('Stop the motor first (and take it out of stand-by); start the stand-by unit before stopping a running pump.', 'bad');
        if (m.iso && sim.s.mt && sim.s.mt.jobs.some((a) => JOB_BY_ID[a.id] && JOB_BY_ID[a.id].need.some((n) => n[2] === id))) return ui.toast('People are working on this machine: the key of the padlock is with the working party.', 'bad');
        return sim.set(`m.${id}.iso`, m.iso ? 0 : 1, m.iso ? `${D.name}: lock removed, isolator closed` : `${D.name}: isolated and locked off`);
      }
      const r = sim.motor(id, b.dataset.op); if (r) ui.toast(`${D.name}: ${r}`, 'bad'); if (b.dataset.op !== 'reset') closeDlg(); }));
  },
  ctlPopup(id) {
    const M = CTL[id], c = () => sim.s.ctl[id];
    const d = openDlg(`<h4>${M.name}</h4>
      <div class="kv"><span>Process value</span><b id="cpv"></b><span>Set-point</span><b id="csp"></b><span>Output</span><b id="cout"></b></div>
      <div class="row"><button id="cm">−</button><button id="cp">+</button><span class="spacer"></span><button id="cauto">AUTO</button><button id="cman">MANUAL</button></div>
      <div class="row"><label>Manual output</label><input id="cr" type="range" min="0" max="100" step="1" style="flex:1"></div>
      <div class="row" title="Controller tuning relative to the commissioned setting"><label>Gain ×</label><button data-tn="gk" data-f="0.5">−</button><b id="cgk"></b><button data-tn="gk" data-f="2">+</button>
      <label style="margin-left:10px">Integral time ×</label><button data-tn="gt" data-f="0.5">−</button><b id="cgt"></b><button data-tn="gt" data-f="2">+</button></div>`);
    const q = (x) => d.querySelector(x);
    ui.dlgUpdate = (s) => {
      const k = s.ctl[id];
      q('#cpv').textContent = fmt(M.pv(s), 1) + ' ' + M.unit; q('#csp').textContent = fmt(k.sp, 1) + ' ' + M.unit; q('#cout').textContent = Math.round(k.out * 100) + ' %';
      q('#cauto').classList.toggle('on', !!k.auto); q('#cman').classList.toggle('on', !k.auto);
      if (k.auto) q('#cr').value = Math.round(k.out * 100);
      q('#cgk').textContent = String(k.gk || 1); q('#cgt').textContent = String(k.gt || 1);
    };
    ui.dlgUpdate(sim.s);
    q('#cm').onclick = () => sim.set(`ctl.${id}.sp`, +clamp(c().sp - M.step, M.min, M.max).toFixed(2), M.name + ' set-point');
    q('#cp').onclick = () => sim.set(`ctl.${id}.sp`, +clamp(c().sp + M.step, M.min, M.max).toFixed(2), M.name + ' set-point');
    q('#cauto').onclick = () => sim.set(`ctl.${id}.auto`, 1, M.name + ' AUTO');
    q('#cman').onclick = () => sim.set(`ctl.${id}.auto`, 0, M.name + ' MANUAL');
    d.querySelectorAll('[data-tn]').forEach((b) => { b.onclick = () => { const key = b.dataset.tn; sim.set(`ctl.${id}.${key}`, clamp((c()[key] || 1) * +b.dataset.f, 0.125, 8), `${M.name} ${key === 'gk' ? 'gain factor' : 'integral time factor'}`); }; });
    q('#cr').oninput = (e) => { if (!c().auto) { sim.set(`ctl.${id}.out`, e.target.value / 100, null); sim.set(`ctl.${id}.i`, e.target.value / 100, null); } };
    q('#cr').onchange = (e) => { if (!c().auto) sim.log(`ACTION ${M.name} manual output ${e.target.value} %`, 'action'); };
  },
  /** Numeric entry popup. */
  numPopup(title, path, o) {
    const d = openDlg(`<h4>${title}</h4><div class="row"><input id="nv" type="number" step="${o.step || 1}" min="${o.min}" max="${o.max}" value="${sim.get(path)}" style="width:110px"><span>${o.unit || ''}</span>
      <span class="spacer"></span><button id="nok" class="on">SET</button></div><div class="state" style="margin-top:8px">Range ${o.min} … ${o.max} ${o.unit || ''}</div>`);
    const inp = d.querySelector('#nv'); inp.focus(); inp.select();
    const ok = () => { const v = clamp(+inp.value, o.min, o.max); if (Number.isFinite(v)) sim.set(path, v, title); closeDlg(); };
    d.querySelector('#nok').onclick = ok; inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
  },
  /** Numeric entry popup for a value that is not stored as it is entered: cb(value). */
  numEntry(title, o, cb) {
    const d = openDlg(`<h4>${title}</h4><div class="row"><input id="nv" type="number" step="${o.step || 1}" min="${o.min}" max="${o.max}" value="${o.value ?? ''}" style="width:110px"><span>${o.unit || ''}</span>
      <span class="spacer"></span><button id="nok" class="on">SET</button></div><div class="state" style="margin-top:8px">Range ${o.min} … ${o.max} ${o.unit || ''}</div>`);
    const inp = d.querySelector('#nv'); inp.focus(); inp.select();
    const ok = () => { const v = clamp(+inp.value, o.min, o.max); if (Number.isFinite(v)) cb(v); closeDlg(); };
    d.querySelector('#nok').onclick = ok; inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
  },
  confirm(text, yes) {
    const d = openDlg(`<h4>${text}</h4><div class="row"><span class="spacer"></span><button id="cn">Cancel</button><button id="cy" class="red">Confirm</button></div>`);
    d.querySelector('#cn').onclick = closeDlg; d.querySelector('#cy').onclick = () => { closeDlg(); yes(); };
  },
  closeDlg,
  go(id) { show(id); },
  async loadIC(file, name) {
    const r = await fetch(`ics/${file}.json`); if (!r.ok) { ui.toast('Cannot load initial condition ' + file, 'bad'); return; }
    sim.restore(await r.text()); sim.s.log = []; TREND.reset(); scn.stop(); rec.reset(); replayBar();
    sim.log(`INSTR  Initial condition loaded: ${sim.s.name}`, 'instr'); ui.toast('Loaded: ' + sim.s.name);
    rebuild();
  },
  restore(json) { sim.restore(json); TREND.reset(); rec.reset(); replayBar(); rebuild(); },
  replay() { openReplay(); },
};

// ---------------- navigation ----------------
let cur = null, curPage = null;
const nav = $('#nav'), host = $('#page');
// Pages that make no sense in a window that shows the plant of another one.
const absent = (p) => (link.role === 'screen' && p.id === 'class');
function buildNav() {
  let g = '';
  nav.innerHTML = '';
  for (const p of PAGES) {
    if (absent(p)) continue;
    if (p.group !== g) { g = p.group; const h = document.createElement('h4'); h.textContent = g; nav.appendChild(h); }
    const a = document.createElement('a'); a.dataset.id = p.id; a.innerHTML = `<span>${p.name}</span><i hidden></i>`;
    a.addEventListener('click', () => show(p.id)); nav.appendChild(a);
  }
}
function show(id) {
  const p = PAGES.find((x) => x.id === id && !absent(x)) || PAGES.find((x) => x.id === 'overview');
  cur = p; host.innerHTML = ''; host.scrollTop = 0;
  const own = link.role === 'member' && !link.inst && (p.id === 'session' || p.id === 'editor');
  curLocked = pageLocked(p);
  curPage = curLocked ? lockedPage(host) : own ? teamPage(host) : p.build(host, ui);
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('sel', a.dataset.id === p.id));
  if (curPage && curPage.update) curPage.update(sim.s);
  try { history.replaceState(null, '', '#' + p.id); } catch (e) { /* sandboxed */ }
}
let curLocked = false;
// Instructor pages are locked on trainee stations of a PIN-protected classroom; the bridge page is open for the bridge station of a team.
const pageLocked = (p) => !!(p.instr && link.locked() && !(p.bridge && link.role === 'member' && link.myRole === 'Bridge'));
// Trainee stations of a PIN-protected classroom do not get the instructor station.
function lockedPage(h) {
  const d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Instructor Station</h2><p class="lead">This classroom is protected by an instructor PIN. Malfunctions, environment and bridge commands are available on instructor stations only.</p>
    <div class="card"><div class="row"><label>Instructor PIN</label><input id="lpin" type="password" style="width:140px"><button id="lok" class="on">UNLOCK</button></div></div>`;
  h.appendChild(d);
  const go = () => net.setPin(d.querySelector('#lpin').value).then((ok) => {
    if (!ok) return ui.toast('Wrong instructor PIN', 'bad');
    if (link.role === 'member') return link.join(link.hostId, { ...link.auth, pin: net.pin }, link.myRole, true).then(rebuild, (e) => ui.toast(e.message, 'bad'));     // join again, now as instructor
    return rebuild();
  });
  if (link.role === 'screen') d.querySelector('.card').innerHTML = 'Enter the instructor PIN in the main window of this station.';
  d.querySelector('#lok').onclick = go; d.querySelector('#lpin').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  return { update() {} };
}
// A member of a watch team does not load plants or start exercises: that is done where the plant runs.
function teamPage(h) {
  const d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Watch team</h2><p class="lead">This station works on the plant of <b></b>. Initial conditions and exercises are started on that station or by the instructor. The assessment of the team is shown on the Assessment page.</p>
    <div class="card"><div class="row"><button id="tl" class="amber">LEAVE THE TEAM</button><span style="color:var(--dim)">and return to the plant of this station</span></div></div>`;
  d.querySelector('b').textContent = link.hostName || 'another station';
  h.appendChild(d); d.querySelector('#tl').onclick = () => link.leave();
  return { update() {} };
}
function rebuild() { link.epoch++; show(cur ? cur.id : PAGES[0].id); }

// ---------------- guided procedure ----------------
// One procedure can be followed at a time: its steps latch as the plant shows them done.
const guide = { follow: '', latch: [], prog: null, t: 0 };
const gbar = $('#guidebar');
ui.guide = guide;
ui.pageName = (id) => (PAGES.find((p) => p.id === id) || { name: id }).name;
ui.guideStart = (id) => {
  const g = GUIDE_BY_ID[id]; if (!g) return;
  guide.follow = id; guide.latch = []; guide.t = sim.s.t; guide.prog = guideProgress(g, sim.s, guide.latch);
  sim.log(`GUIDE  Guided procedure followed: ${g.title}`, 'event'); updateGuide(sim.s);
};
ui.guideStop = () => { guide.follow = ''; guide.prog = null; updateGuide(sim.s); };
gbar.addEventListener('click', (e) => {
  const t = e.target.closest('[data-go],[data-x]');
  if (t && t.dataset.x) return ui.guideStop();
  show(t && t.dataset.go ? t.dataset.go : 'guide');
});
function updateGuide(s) {
  const g = GUIDE_BY_ID[guide.follow];
  document.body.classList.toggle('guiding', !!g);
  if (!g) { if (!gbar.hidden) gbar.hidden = true; return; }
  if (s.t < guide.t - 1) guide.latch = [];                     // another plant state has been loaded: the procedure starts again
  guide.t = s.t;
  const p = guide.prog = guideProgress(g, s, guide.latch), esc = (x) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bad = p.st.map((x, i) => (x === 'viol' || x === 'lost' ? i + 1 : 0)).filter(Boolean);
  const step = p.next >= 0 ? g.steps[p.next] : null;
  const html = `<span class="gtag">GUIDE</span><b>${esc(g.title)}</b>` +
    (step ? `<span style="color:var(--dim)">step ${p.next + 1} · ${p.n} of ${p.total} done</span><span class="gstep" title="Show all steps">▶ ${esc(step.text)}</span><button data-go="${step.page}">${esc(ui.pageName(step.page))}</button>`
      : `<span class="gstep" style="color:#34d17a;font-weight:600">✓ Procedure complete: all ${p.total} steps carried out</span>`) +
    (bad.length ? `<span class="gwarn" title="A condition of the procedure is not met at present">check step ${bad.join(', ')}</span>` : '') + `<button data-x="1" title="Stop following the procedure">✕</button>`;
  if (gbar._h !== html) { gbar.innerHTML = html; gbar._h = html; }
  if (gbar.hidden) gbar.hidden = false;
}

// ---------------- top bar ----------------
const SPEEDS = [1, 2, 5, 10, 30, 60];
function buildTop() {
  $('#vesselName').textContent = VESSEL.name;
  const sp = $('#speed');
  sp.innerHTML = `<button class="freeze" id="bFreeze" title="Freeze / run (Space)">❚❚</button>` + SPEEDS.map((x) => `<button data-x="${x}">${x}×</button>`).join('');
  sp.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => { sim.speed = +b.dataset.x; sim.frozen = false; }));
  $('#bFreeze').addEventListener('click', () => { sim.frozen = !sim.frozen; });
  $('#chips').innerHTML = ['Bridge order', 'ME rpm', 'ME load', 'Speed', 'Bus', 'Generators'].map((n, i) => `<div class="chip" id="chip${i}"><small>${n}</small><b>-</b></div>`).join('');
  $('#btnAck').addEventListener('click', () => sim.ack());
  $('#btnDm').addEventListener('click', () => sim.set('watch.dmT', 0, 'Dead man alarm reset'));
  $('#btnMute').addEventListener('click', () => { ui.muted = !ui.muted; $('#btnMute').textContent = ui.muted ? '🔕' : '🔔'; });
  $('#alarmText').addEventListener('click', () => show('alarms'));
  sound.load();
  const zoom = () => { const z = host.classList.toggle('zoom'); $('#btnZoom').classList.toggle('on', z); try { localStorage.setItem('ers.zoom', z ? '1' : ''); } catch (e) { /* ignore */ } };
  $('#btnZoom').addEventListener('click', zoom); ui.zoom = zoom;
  try { if (localStorage.getItem('ers.zoom')) zoom(); } catch (e) { /* ignore */ }
  $('#btnReplay').addEventListener('click', () => (link.panel ? ui.replay() : rec.replaying ? closeReplay() : openReplay()));
  $('#btnScreen').addEventListener('click', () => link.openScreen(cur ? cur.id : 'overview'));
  const dim = (v) => { $('#shell').style.filter = v < 100 ? `brightness(${v / 100})` : ''; };
  let d0 = 100; try { d0 = +localStorage.getItem('ers.dim') || 100; } catch (e) { /* ignore */ }
  $('#dim').value = d0; dim(d0);
  $('#dim').addEventListener('input', (e) => { dim(+e.target.value); try { localStorage.setItem('ers.dim', e.target.value); } catch (x) { /* ignore */ } });
  $('.brand-mark').title = `Engine Room Simulator ${RELEASE.version} (${RELEASE.date})`;
  $('#btnSound').addEventListener('click', () => { const on = sound.toggle(); $('#btnSound').classList.toggle('on', on); $('#vol').hidden = !on; });
  $('#vol').value = sound.level * 100; $('#vol').addEventListener('input', (e) => sound.setLevel(e.target.value / 100));
}
const chip = (i, txt, cls = '') => { const c = $('#chip' + i); c.lastChild.textContent = txt; c.className = 'chip ' + cls; };
function updateTop(s) {
  $('#clock').textContent = hms(s.clock); $('#elapsed').textContent = 'T+ ' + hms(s.t);
  const replaying = rec.replaying || (link.panel && link.rx.replay);
  $('#icName').textContent = (replaying ? 'REPLAY · ' : '') + ((scn.active ? scn.active.title : s.name) || '');
  // one plant on several screens / stations
  const n = link.listeners(), tag = $('#linkTag'), lost = link.panel && (!link.synced || link.silent() > 4);
  const txt = link.role === 'screen' ? `SCREEN${link.hostName ? ' · ' + link.hostName : ''}` : link.role === 'member' ? `TEAM ${link.hostName} · ${link.myRole}` : '';
  if (tag.textContent !== txt) { tag.textContent = txt; tag.hidden = !txt; }
  const bs = $('#btnScreen'), bsT = n ? `⧉ ${n}` : '⧉';
  if (bs.textContent !== bsT) { bs.textContent = bsT; bs.classList.toggle('on', n > 0); bs.title = n ? `This plant is shown on ${link.team.n} other station(s) and ${link.screens.size} further window(s) of this PC. Click to open this page in a further window.` : 'Open this page in a further window (second screen of this station)'; }
  document.body.classList.toggle('noctl', link.role === 'member' && !link.inst);
  if (link.panel) $('#elapsed').textContent = 'T+ ' + hms(s.t) + (sim.frozen ? ' · FROZEN' : sim.speed !== 1 ? ` · ${sim.speed}×` : '');
  tag.className = lost ? 'lost' : link.panel ? 'panel' : '';
  if ($('#linkWait').hidden === lost) { $('#linkWait').hidden = !lost; $('#linkWait').textContent = link.role === 'screen' ? 'Waiting for the main window of this station … keep the simulator open in the other window.' : `No data from the plant of ${link.hostName || 'the team'} … waiting for the connection.`; }
  document.body.classList.toggle('panel', link.panel);
  if (link.panel && document.body.classList.contains('replaying') !== !!link.rx.replay) document.body.classList.toggle('replaying', !!link.rx.replay);
  $('#bFreeze').classList.toggle('on', sim.frozen);
  $('#speed').querySelectorAll('[data-x]').forEach((b) => b.classList.toggle('on', !sim.frozen && +b.dataset.x === sim.speed));
  chip(0, TELEGRAPH[s.mec.bridgeOrder].short, s.mec.tgMismatch ? 'warn' : '');
  chip(1, fmt(s.me.rpm, 0), s.mec.sd ? 'bad' : s.mec.sld ? 'warn' : '');
  chip(2, fmt(s.me.load, 0) + ' %'); chip(3, fmt(s.ship.kn, 1) + ' kn');
  chip(4, s.el.bus.live ? `${fmt(s.el.bus.f, 1)} Hz` : 'DEAD', s.el.bus.live ? '' : 'bad');
  chip(5, `${s.el.gen.filter((g) => g.cb).length} on · ${fmt(s.el.bus.p, 0)} kW`);
  // alarm banner: newest unacknowledged, else newest active
  const al = s.al; let best = null, bt = -1, unack = false;
  for (const a of ALARMS) { const st = al.st[a.tag]; if (!st) continue; if (!st.k && st.t >= bt) { best = a; bt = st.t; unack = true; } }
  if (!best) for (const a of ALARMS) { const st = al.st[a.tag]; if (st && st.a && st.t >= bt) { best = a; bt = st.t; } }
  const bar = $('#alarmbar');
  $('#alarmCount').textContent = al.n; $('#alarmText').textContent = best ? `${best.tag}  ${best.text}` : 'No active alarms';
  bar.classList.toggle('active', al.n > 0); bar.classList.toggle('unack', unack);
  // dead-man timer of the engineer on watch
  const w = s.watch, dmB = $('#btnDm');
  if (w && w.dm) { const left = Math.max(0, WATCH.period - w.dmT); dmB.hidden = false; dmB.textContent = `DEAD MAN ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; dmB.className = w.warn ? 'red on blink' : ''; }
  else if (!dmB.hidden) dmB.hidden = true;
  // per-page alarm badges
  const cnt = {}, un = {};
  for (const a of ALARMS) { const st = al.st[a.tag]; if (st && (st.a || !st.k)) { cnt[a.grp] = (cnt[a.grp] || 0) + 1; if (!st.k) un[a.grp] = 1; } }
  nav.querySelectorAll('a').forEach((a) => {
    const p = PAGES.find((x) => x.id === a.dataset.id), b = a.lastChild;
    const n = (p.alarms || []).reduce((x, g) => x + (cnt[g] || 0), 0);
    b.hidden = !n; if (n) { b.textContent = n; b.className = (p.alarms || []).some((g) => un[g]) ? '' : 'ack'; }
  });
}

// ---------------- horn ----------------
let actx = null, hornT = 0;
function horn(s, now) {
  if (ui.muted || !s.al.horn || sim.frozen) return;
  if (now - hornT < 900) return; hornT = now;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') return;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square'; o.frequency.value = 740; g.gain.value = 0.04; o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + 0.25);
  } catch (e) { /* no audio */ }
}
document.addEventListener('click', () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { /* ignore */ } }, { once: true });

// ---------------- main loop ----------------
const onLog = (text, kind) => { if (kind === 'bridge') ui.toast(text.replace('BRIDGE ', 'Bridge: '), 'bridge'); if (kind === 'msg') ui.toast(text.replace(/^\S+\s+/, ''), 'bridge'); };
sim.onLog = onLog;
let lastT = performance.now(), lastUi = 0, lastSave = 0;
function tick() {
  const now = performance.now();
  if (link.panel) { /* the plant runs on another station: its state arrives through the link */ }
  else if (rec.replaying) rec.play((now - lastT) / 1000); else sim.advance((now - lastT) / 1000);
  lastT = now;
  link.tick(now);
  TREND.sample(sim.s);
  if (now - lastUi > 110) {
    lastUi = now;
    horn(sim.s, now);
    if (!document.hidden) {                                  // a hidden window keeps the plant running but draws nothing
      updateTop(sim.s);
      updateGuide(sim.s);
      if (curPage && curPage.update) curPage.update(sim.s);
      if (ui.dlgUpdate) ui.dlgUpdate(sim.s);
      sound.update(sim.s, sim.frozen || (rec.replaying && !rec.playing));
      if (rec.replaying) updateReplay();
      if (cur && cur.instr && curLocked !== pageLocked(cur)) rebuild();
    }
  }
  if (now - lastSave > 20000 && !rec.replaying && !link.panel) { lastSave = now; try { localStorage.setItem('ers.autosave', sim.snapshot()); } catch (e) { /* storage unavailable */ } }
}
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'a' || e.key === 'A') sim.ack();
  else if (e.key === ' ') { if (rec.replaying) rec.playing = !rec.playing; else sim.frozen = !sim.frozen; e.preventDefault(); }
  else if (e.key === 'Escape') closeDlg();
  else if (e.key === 'z' || e.key === 'Z') ui.zoom();
  else if (e.key === 'n' || e.key === 'N') { const off = $('#shell').classList.toggle('nonav'); try { sessionStorage.setItem('ers.nonav', off ? '1' : ''); } catch (x) { /* ignore */ } }
});

// ---------------- replay (debriefing) ----------------
const RSPEED = [0.25, 0.5, 1, 2, 5, 10, 30];
const rbar = $('#replay');
function replayBar() { rbar.hidden = !rec.replaying; document.body.classList.toggle('replaying', rec.replaying); }
function openReplay() {
  if (rec.replaying) return;
  if (rec.duration < 5) { ui.toast('Nothing recorded yet: the recording starts when an initial condition or exercise is loaded.'); return; }
  rec.enter(); scn.attach(); TREND.reset(); buildReplay(); replayBar(); rebuild();
}
function closeReplay() { rec.exit(); scn.attach(); TREND.reset(); replayBar(); rebuild(); }
function buildReplay() {
  rbar.innerHTML = `<b>REPLAY</b><button id="rpStart" title="Back to the start">⏮</button><button id="rpPrev" title="Previous operator action">◀ action</button><button id="rpPlay" class="on"></button><button id="rpNext" title="Next operator action">action ▶</button>
    <input id="rpPos" type="range" min="0" max="1000" step="1"><span id="rpTime"></span>
    <span class="rps">${RSPEED.map((x) => `<button data-x="${x}">${x < 1 ? (x === 0.25 ? '¼' : '½') : x}×</button>`).join('')}</span>
    <button id="rpResume" class="amber" title="Discard the rest of the recording and let the trainee continue from this moment">RESUME FROM HERE</button>
    <button id="rpSave" title="Save the recording to a file">SAVE</button><button id="rpLoad" title="Open a recording file">OPEN</button><button id="rpExit" class="red">EXIT REPLAY</button><input id="rpFile" type="file" accept=".json,.ersrec" hidden>`;
  const q = (x) => rbar.querySelector(x);
  const seek = (t) => { rec.seek(t); TREND.reset(); };
  q('#rpStart').onclick = () => seek(rec.t0);
  q('#rpPlay').onclick = () => { if (!rec.playing && sim.s.t >= rec.tEnd - 0.1) seek(rec.t0); rec.playing = !rec.playing; };
  q('#rpPrev').onclick = () => { const m = rec.marks().filter((t) => t < sim.s.t - 3); seek(m.length ? m[m.length - 1] - 2 : rec.t0); };
  q('#rpNext').onclick = () => { const m = rec.marks().find((t) => t > sim.s.t + 2.5); if (m !== undefined) seek(m - 2); };
  q('#rpPos').oninput = (e) => { rec.playing = false; seek(rec.t0 + (rec.duration * e.target.value) / 1000); };
  rbar.querySelectorAll('[data-x]').forEach((b) => { b.onclick = () => { rec.speed = +b.dataset.x; }; });
  q('#rpExit').onclick = closeReplay;
  q('#rpResume').onclick = () => ui.confirm('Continue the exercise from this replay position? The later part of the recording is discarded.', () => { rec.resumeHere(); scn.attach(); sim.frozen = true; replayBar(); rebuild(); ui.toast('Exercise resumed from the replay position – simulation is frozen, press run to continue.'); });
  q('#rpSave').onclick = () => {
    const blob = new Blob([rec.export({ station: net.name, exercise: scn.active ? scn.active.title : sim.s.name, release: RELEASE.version, saved: new Date().toISOString() })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ers-recording-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  q('#rpLoad').onclick = () => q('#rpFile').click();
  q('#rpFile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const meta = rec.import(await f.text()); scn.attach(); TREND.reset(); rebuild(); if (meta.release && meta.release !== RELEASE.version) ui.toast(`This recording was made with release ${meta.release}; this station runs ${RELEASE.version}. The replay may differ slightly between the 10-second key frames.`, 'bad'); ui.toast(`Recording opened${meta.station ? ': ' + meta.station : ''}${meta.exercise ? ' · ' + meta.exercise : ''}. EXIT REPLAY returns to the end of that recording.`); }
    catch (err) { ui.toast('Cannot open recording: ' + err.message, 'bad'); }
    e.target.value = '';
  };
}
function updateReplay() {
  const q = (x) => rbar.querySelector(x); if (!q('#rpPlay')) return;
  q('#rpPlay').textContent = rec.playing ? '❚❚ pause' : '▶ play';
  if (document.activeElement !== q('#rpPos')) q('#rpPos').value = rec.duration > 0 ? Math.round(((sim.s.t - rec.t0) / rec.duration) * 1000) : 0;
  q('#rpTime').textContent = `${hms(sim.s.t - rec.t0)} / ${hms(rec.duration)}`;
  rbar.querySelectorAll('[data-x]').forEach((b) => b.classList.toggle('on', +b.dataset.x === rec.speed));
}

// ---------------- kiosk mode (trainee stations): index.html?kiosk=1 ----------------
if (/[?&]kiosk=1/.test(location.search)) {
  document.body.classList.add('kiosk');
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => { if (e.key === 'F5' || e.key === 'F1' || e.key === 'F3' || e.key === 'F12' || ((e.ctrlKey || e.metaKey) && /^[rRpPsSuUoOnNtTwW]$/.test(e.key))) e.preventDefault(); }, true);
  window.addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
  document.addEventListener('click', () => { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); }, true);
}

const screenOf = new URLSearchParams(location.search).get('screen');
try { if (sessionStorage.getItem('ers.nonav')) $('#shell').classList.add('nonav'); } catch (e) { /* ignore */ }
buildTop(); net.init(ui, screenOf !== null ? { off: true } : {}); link.init(ui, { TREND, rebuild, onLog }); buildNav();
show((location.hash || (link.panel ? '#overview' : '#session')).slice(1));
// typed address, bookmarks and links between pages
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (cur && id && id !== cur.id) show(id); });
// The clock of the simulation runs in a worker: browsers slow the timers of a window in the background
// down to one per second, which would let the plant fall behind real time.
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50);'], { type: 'text/javascript' })));
  w.onmessage = tick; w.onerror = () => setInterval(tick, 50);
} catch (e) { setInterval(tick, 50); }
window.ers = { sim, ui, scn, net, rec, link };
