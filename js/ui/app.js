// Application shell: navigation, top bar, alarm banner, popups, trend recorder and the real-time loop.
import { Sim } from '../core/sim.js';
import { MOTORS, TELEGRAPH, VESSEL } from '../core/plant.js';
import { ALARMS } from '../core/alarms.js';
import { hms, fmt, clamp } from '../core/util.js';
import { PAGES } from './pages.js';
import { ScenarioEngine } from '../core/scenarios.js';
import { net } from './net.js';
import { sound } from './sound.js';

const $ = (q) => document.querySelector(q);
const sim = new Sim();
const scn = new ScenarioEngine(sim);

export const CTL = {
  ltT: { name: 'LT cooling water temperature controller', unit: '°C', min: 28, max: 45, step: 1, pv: (s) => s.lt.tSup },
  htT: { name: 'Jacket water outlet temperature controller', unit: '°C', min: 60, max: 95, step: 1, pv: (s) => s.ht.tOut },
  loT: { name: 'LO inlet temperature controller', unit: '°C', min: 38, max: 55, step: 1, pv: (s) => s.lo.tIn },
  visc: { name: 'Fuel oil viscosity controller', unit: 'cSt', min: 8, max: 20, step: 0.5, pv: (s) => s.fo.viscMeas },
  blrLvl: { name: 'Boiler drum level controller', unit: '%', min: 30, max: 70, step: 1, pv: (s) => s.stm.level },
  blrP: { name: 'Boiler steam pressure controller', unit: 'bar', min: 5, max: 7.5, step: 0.1, pv: (s) => s.stm.p },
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
  sim, scn, lastClick: null, dlgUpdate: null, muted: false,
  toast(text, cls = '') {
    const d = document.createElement('div'); d.textContent = text; d.className = cls;
    $('#toast').appendChild(d); setTimeout(() => d.remove(), 7000);
  },
  motorPopup(id) {
    const D = MOTORS[id];
    const d = openDlg(`<h4>${D.name}</h4><div class="state" id="mst"></div>
      <div class="row"><button data-op="start" class="green">START</button><button data-op="stop">STOP</button>
      <button data-op="stby" class="amber">STAND-BY</button><button data-op="reset">RESET TRIP</button></div>
      <div class="state" style="margin-top:10px">${D.kW} kW · ${D.bus === 'esb' ? 'Emergency switchboard' : 'Main switchboard'}</div>`);
    const st = d.querySelector('#mst');
    ui.dlgUpdate = (s) => {
      const m = s.m[id];
      st.textContent = m.trip ? 'TRIPPED - reset required' : m.on ? 'Running' : m.cmd ? (m.lost ? 'Waiting - sequential restart / no power' : 'Start ordered - no power') : m.stby ? 'Stand-by (auto start)' : 'Stopped';
      d.querySelector('[data-op=start]').classList.toggle('on', !!m.cmd); d.querySelector('[data-op=stby]').classList.toggle('on', !!m.stby);
    };
    ui.dlgUpdate(sim.s);
    d.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { sim.motor(id, b.dataset.op); if (b.dataset.op !== 'reset') closeDlg(); }));
  },
  ctlPopup(id) {
    const M = CTL[id], c = () => sim.s.ctl[id];
    const d = openDlg(`<h4>${M.name}</h4>
      <div class="kv"><span>Process value</span><b id="cpv"></b><span>Set-point</span><b id="csp"></b><span>Output</span><b id="cout"></b></div>
      <div class="row"><button id="cm">−</button><button id="cp">+</button><span class="spacer"></span><button id="cauto">AUTO</button><button id="cman">MANUAL</button></div>
      <div class="row"><label>Manual output</label><input id="cr" type="range" min="0" max="100" step="1" style="flex:1"></div>`);
    const q = (x) => d.querySelector(x);
    ui.dlgUpdate = (s) => {
      const k = s.ctl[id];
      q('#cpv').textContent = fmt(M.pv(s), 1) + ' ' + M.unit; q('#csp').textContent = fmt(k.sp, 1) + ' ' + M.unit; q('#cout').textContent = Math.round(k.out * 100) + ' %';
      q('#cauto').classList.toggle('on', !!k.auto); q('#cman').classList.toggle('on', !k.auto);
      if (k.auto) q('#cr').value = Math.round(k.out * 100);
    };
    ui.dlgUpdate(sim.s);
    q('#cm').onclick = () => sim.set(`ctl.${id}.sp`, +clamp(c().sp - M.step, M.min, M.max).toFixed(2), M.name + ' set-point');
    q('#cp').onclick = () => sim.set(`ctl.${id}.sp`, +clamp(c().sp + M.step, M.min, M.max).toFixed(2), M.name + ' set-point');
    q('#cauto').onclick = () => sim.set(`ctl.${id}.auto`, 1, M.name + ' AUTO');
    q('#cman').onclick = () => sim.set(`ctl.${id}.auto`, 0, M.name + ' MANUAL');
    q('#cr').oninput = (e) => { if (!c().auto) { c().out = e.target.value / 100; c().i = c().out; } };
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
  confirm(text, yes) {
    const d = openDlg(`<h4>${text}</h4><div class="row"><span class="spacer"></span><button id="cn">Cancel</button><button id="cy" class="red">Confirm</button></div>`);
    d.querySelector('#cn').onclick = closeDlg; d.querySelector('#cy').onclick = () => { closeDlg(); yes(); };
  },
  closeDlg,
  go(id) { show(id); },
  async loadIC(file, name) {
    const r = await fetch(`ics/${file}.json`); if (!r.ok) { ui.toast('Cannot load initial condition ' + file, 'bad'); return; }
    sim.restore(await r.text()); sim.s.log = []; TREND.reset(); scn.stop();
    sim.log(`INSTR  Initial condition loaded: ${sim.s.name}`, 'instr'); ui.toast('Loaded: ' + sim.s.name);
    rebuild();
  },
  restore(json) { sim.restore(json); TREND.reset(); rebuild(); },
};

// ---------------- navigation ----------------
let cur = null, curPage = null;
const nav = $('#nav'), host = $('#page');
function buildNav() {
  let g = '';
  nav.innerHTML = '';
  for (const p of PAGES) {
    if (p.group !== g) { g = p.group; const h = document.createElement('h4'); h.textContent = g; nav.appendChild(h); }
    const a = document.createElement('a'); a.dataset.id = p.id; a.innerHTML = `<span>${p.name}</span><i hidden></i>`;
    a.addEventListener('click', () => show(p.id)); nav.appendChild(a);
  }
}
function show(id) {
  const p = PAGES.find((x) => x.id === id) || PAGES[0];
  cur = p; host.innerHTML = ''; host.scrollTop = 0;
  curPage = p.instr && net.locked() ? lockedPage(host) : p.build(host, ui);
  curLocked = !!(p.instr && net.locked());
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('sel', a.dataset.id === p.id));
  if (curPage && curPage.update) curPage.update(sim.s);
  try { history.replaceState(null, '', '#' + p.id); } catch (e) { /* sandboxed */ }
}
let curLocked = false;
// Trainee stations of a PIN-protected classroom do not get the instructor station.
function lockedPage(h) {
  const d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Instructor Station</h2><p class="lead">This classroom is protected by an instructor PIN. Malfunctions, environment and bridge commands are available on instructor stations only.</p>
    <div class="card"><div class="row"><label>Instructor PIN</label><input id="lpin" type="password" style="width:140px"><button id="lok" class="on">UNLOCK</button></div></div>`;
  h.appendChild(d);
  const go = () => net.setPin(d.querySelector('#lpin').value).then((ok) => { if (ok) rebuild(); else ui.toast('Wrong instructor PIN', 'bad'); });
  d.querySelector('#lok').onclick = go; d.querySelector('#lpin').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  return { update() {} };
}
function rebuild() { show(cur ? cur.id : PAGES[0].id); }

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
  $('#btnMute').addEventListener('click', () => { ui.muted = !ui.muted; $('#btnMute').textContent = ui.muted ? '🔕' : '🔔'; });
  $('#alarmText').addEventListener('click', () => show('alarms'));
  sound.load();
  const zoom = () => { const z = host.classList.toggle('zoom'); $('#btnZoom').classList.toggle('on', z); try { localStorage.setItem('ers.zoom', z ? '1' : ''); } catch (e) { /* ignore */ } };
  $('#btnZoom').addEventListener('click', zoom); ui.zoom = zoom;
  try { if (localStorage.getItem('ers.zoom')) zoom(); } catch (e) { /* ignore */ }
  $('#btnSound').addEventListener('click', () => { const on = sound.toggle(); $('#btnSound').classList.toggle('on', on); $('#vol').hidden = !on; });
  $('#vol').value = sound.level * 100; $('#vol').addEventListener('input', (e) => sound.setLevel(e.target.value / 100));
}
const chip = (i, txt, cls = '') => { const c = $('#chip' + i); c.lastChild.textContent = txt; c.className = 'chip ' + cls; };
function updateTop(s) {
  $('#clock').textContent = hms(s.clock); $('#elapsed').textContent = 'T+ ' + hms(s.t);
  $('#icName').textContent = (scn.active ? scn.active.title : s.name) || '';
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
sim.onLog = (text, kind) => { if (kind === 'bridge') ui.toast(text.replace('BRIDGE ', 'Bridge: '), 'bridge'); if (kind === 'msg') ui.toast(text.replace(/^\S+\s+/, ''), 'bridge'); };
let lastT = performance.now(), lastUi = 0, lastSave = 0;
function tick() {
  const now = performance.now();
  sim.advance((now - lastT) / 1000); lastT = now;
  TREND.sample(sim.s);
  if (now - lastUi > 110) {
    lastUi = now;
    updateTop(sim.s);
    if (curPage && curPage.update) curPage.update(sim.s);
    if (ui.dlgUpdate) ui.dlgUpdate(sim.s);
    horn(sim.s, now); sound.update(sim.s, sim.frozen);
    if (cur && cur.instr && curLocked !== net.locked()) rebuild();
  }
  if (now - lastSave > 20000) { lastSave = now; try { localStorage.setItem('ers.autosave', sim.snapshot()); } catch (e) { /* storage unavailable */ } }
}
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'a' || e.key === 'A') sim.ack();
  else if (e.key === ' ') { sim.frozen = !sim.frozen; e.preventDefault(); }
  else if (e.key === 'Escape') closeDlg();
  else if (e.key === 'z' || e.key === 'Z') ui.zoom();
});

buildTop(); buildNav(); net.init(ui);
show((location.hash || '#session').slice(1));
setInterval(tick, 50);
window.ers = { sim, ui, scn, net };
