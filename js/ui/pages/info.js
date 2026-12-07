// HTML pages: session / exercises, alarms, trends, event log, instructor station, assessment, help.
import { ALARMS, WATCH, umsReady } from '../../core/alarms.js';
import { FAULTS, FAULT_BY_ID } from '../../core/faults.js';
import { SCENARIOS } from '../../core/scenarios.js';
import { TELEGRAPH, VESSEL, MOTORS } from '../../core/plant.js';
import { fmt, hms, clamp } from '../../core/util.js';
import { TREND } from '../app.js';
import { READINGS, withReading } from '../../core/readings.js';
import { RELEASE } from '../../core/version.js';
import { indicators, cargoMass, ciiRating } from '../../models/voyage.js';
import { JOB_BY_ID } from '../../models/maint.js';
import { SAMPLES, LIMITS } from '../../models/chem.js';
import { orbAudit, opText, entryText } from '../../models/orb.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (host, html) => { const d = document.createElement('div'); d.className = 'hpage'; d.innerHTML = html; host.appendChild(d); return d; };
/** Replace innerHTML only when the content changed (keeps hover / click targets stable). */
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };

export const ICS = [
  ['cold', 'Dead ship (cold)', 'Alongside, everything stopped, air receivers nearly empty, no shore power. Start from the emergency generator.'],
  ['power', 'In port - one generator', 'One diesel generator on MDO, cooling and air services running. Boiler cold, fuel not heated.'],
  ['inport', 'In port - plant warm', 'Steam raised, HFO heated and purified, main engine preheated. Ready to prepare the main engine.'],
  ['standby', 'Stand-by for departure', 'Main engine prepared and tested, two generators, bridge control. Waiting for the first telegraph order.'],
  ['sea', 'Full away at sea', 'Navigation full ahead on HFO, economiser carrying the steam load, one generator, UMS mode.'],
];

// ============================================================ session
export function session(host, ui) {
  const sim = ui.sim;
  const d = page(host, `
    <h2>Engine Room Simulator</h2>
    <p class="lead">${VESSEL.name} · 50,000 dwt product tanker · slow-speed two-stroke main engine ${VESSEL.mcr || 9000} kW · 3 × 900 kW diesel generators. Choose an initial condition for free practice, or start an assessed exercise. <span style="color:var(--dim)">Software release ${RELEASE.version} of ${RELEASE.date}.</span></p>
    <h3>Initial conditions</h3>
    <div class="grid g3" id="ics">${ICS.map(([f, n, t]) => `<div class="card scn" data-ic="${f}"><h4>${n}</h4><p>${t}</p></div>`).join('')}
      <div class="card scn" id="resume"><h4>Resume last session</h4><p>Continue from the automatic save kept in this browser (saved every 20 s).</p></div></div>
    <h3>Exercises (objectives checked automatically, scored for debriefing)</h3>
    <div class="grid g3">${SCENARIOS.map((x) => `<div class="card scn" data-scn="${x.id}"><h4>${esc(x.title)}</h4><p>${esc(x.brief)}</p>
      <p style="margin-top:8px"><span class="tag">${x.minutes} min</span> <span class="tag">${esc(x.level)}</span> <span class="tag instr">${esc(x.stcw)}</span></p></div>`).join('')}</div>
    <div id="cust"></div>
    <h3>Snapshots</h3>
    <div class="card"><div class="row"><button id="save">Save snapshot to file</button><button id="load">Load snapshot file…</button><input type="file" id="file" accept=".json" hidden>
      <span class="spacer"></span><span id="sinfo" style="color:var(--dim)"></span></div></div>
    <h3>How to use</h3>
    <div class="card"><div class="kv">
      <span>Navigation</span><div>System mimics are listed on the left. A red badge shows the number of alarms in that system.</div>
      <span>Operate</span><div>Click a pump, fan or compressor to open its starter (start / stop / stand-by / reset). Click a valve to open or close it. Click a blue control valve or a set-point box to open the controller faceplate.</div>
      <span>Alarms</span><div>The newest alarm is shown in the top bar. <b>A</b> or the ACK button acknowledges; the horn can be silenced with the bell.</div>
      <span>Time</span><div>Use 1× … 60× to accelerate slow processes (heating, tank filling). <b>Space</b> freezes the simulation.</div>
      <span>Instructor</span><div>The Instructor page injects faults, changes weather and sea temperature and gives bridge orders. Assessment shows objectives, score and the debriefing record.</div>
    </div></div>`);
  d.querySelectorAll('[data-ic]').forEach((c) => c.addEventListener('click', async () => { await ui.loadIC(c.dataset.ic); ui.go('overview'); }));
  d.querySelectorAll('[data-scn]').forEach((c) => c.addEventListener('click', async () => {
    const sc = SCENARIOS.find((x) => x.id === c.dataset.scn);
    await ui.loadIC(sc.ic); ui.scn.start(sc.id); ui.go('assess');
  }));
  // instructor-defined exercises kept in this browser (Exercise editor)
  let custom = []; try { custom = JSON.parse(localStorage.getItem('ers.custom') || '[]') || []; } catch (e) { custom = []; }
  if (custom.length) {
    d.querySelector('#cust').innerHTML = `<h3>Exercises of this training centre</h3><div class="grid g3">${custom.map((x, i) => `<div class="card scn" data-cust="${i}"><h4>${esc(x.title)}</h4><p>${esc(x.brief || '')}</p><p style="margin-top:8px"><span class="tag">${esc(x.minutes)} min</span> <span class="tag instr">${esc(x.stcw || 'Instructor-defined')}</span></p></div>`).join('')}</div>`;
    d.querySelectorAll('[data-cust]').forEach((c) => c.addEventListener('click', async () => {
      const def = custom[+c.dataset.cust];
      try { await ui.loadIC(def.ic); ui.scn.startCustom(def); ui.go('assess'); } catch (e) { ui.toast('Cannot start: ' + e.message, 'bad'); }
    }));
  }
  d.querySelector('#resume').addEventListener('click', () => {
    let j = null; try { j = localStorage.getItem('ers.autosave'); } catch (e) { /* unavailable */ }
    if (!j) return ui.toast('No saved session found in this browser', 'bad');
    try { ui.restore(j); ui.scn.attach(); ui.toast('Session resumed'); ui.go('overview'); } catch (e) { ui.toast(e.message, 'bad'); }
  });
  d.querySelector('#save').addEventListener('click', () => {
    const blob = new Blob([sim.snapshot()], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `ers-snapshot-${hms(sim.s.clock).replace(/:/g, '')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    sim.log('INSTR  Snapshot saved', 'instr');
  });
  const file = d.querySelector('#file');
  d.querySelector('#load').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    try { ui.restore(await file.files[0].text()); ui.scn.attach(); ui.toast('Snapshot loaded: ' + sim.s.name); } catch (e) { ui.toast('Cannot load snapshot: ' + e.message, 'bad'); }
    file.value = '';
  });
  const info = d.querySelector('#sinfo');
  return { update(s) { info.textContent = `Current: ${s.name || '—'} · simulated time ${hms(s.t)}`; } };
}

// ============================================================ alarms
export function alarms(host, ui) {
  const sim = ui.sim;
  const d = page(host, `<h2>Alarm & Monitoring System</h2><p class="lead">Unacknowledged alarms flash. Alarms marked SLOW DOWN / SHUT DOWN act on the main engine safety system.</p>
    <div class="row" style="margin-bottom:10px"><button id="ack" class="on">ACKNOWLEDGE ALL (A)</button><label><input type="checkbox" id="all"> show the complete alarm list with limits</label><span class="spacer"></span><b id="cnt"></b></div>
    <div class="card" style="margin-bottom:10px"><h3 style="margin-top:0">Watch-keeping</h3>
      <div class="row"><label style="width:150px">Machinery space</label><button id="wAtt">ATTENDED</button><button id="wUms">UNATTENDED (UMS)</button><span id="wRdy" style="color:var(--dim);font-size:12.5px"></span></div>
      <div class="row" style="margin-top:8px"><label style="width:150px">Dead-man alarm</label><button id="dmOn">ON</button><button id="dmOff">OFF</button><button id="dmRst" class="amber">RESET TIMER</button><span id="dmTxt" style="color:var(--dim);font-size:12.5px"></span></div>
      <div class="row" style="margin-top:8px"><label style="width:150px">Alarm channel test</label><select id="tsel" style="max-width:430px">${ALARMS.map((a) => `<option value="${a.tag}">${a.tag} · ${esc(a.text)}</option>`).join('')}</select><button id="tgo" class="amber">TEST CHANNEL</button><span id="tTxt" style="color:var(--dim);font-size:12.5px"></span></div>
      <p style="margin:8px 0 0;color:var(--dim);font-size:12.5px">Alone in the engine room: dead-man alarm ON and reset within 30 minutes (warning 3 minutes before). In UMS mode an alarm not acknowledged within 3 minutes calls all engineers, and acknowledging an alarm starts the dead-man timer. Channel test: the monitoring system simulates the transmitter signal of one channel, so that alarm, horn and - in UMS mode - the engineer call are proved without touching the process; the slow-down or shut-down of the channel is not released.</p></div>
    <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>Time</th><th>Tag</th><th>Description</th><th>Group</th><th>Value</th><th>Limit</th><th>State</th></tr></thead><tbody id="tb"></tbody></table></div>`);
  d.querySelector('#ack').onclick = () => sim.ack();
  const qq = (x) => d.querySelector(x);
  qq('#wAtt').onclick = () => sim.set('watch.ums', 0, 'Machinery space ATTENDED');
  qq('#wUms').onclick = () => { const r = umsReady(sim.s); if (r.length) return ui.toast('Not ready for UMS: ' + r.join('; '), 'bad'); sim.set('watch.ums', 1, 'Machinery space UNATTENDED (UMS)'); sim.set('watch.dm', 0, null); };
  qq('#dmOn').onclick = () => { sim.set('watch.dm', 1, 'Dead man alarm ON'); sim.set('watch.dmT', 0, null); };
  qq('#dmOff').onclick = () => sim.set('watch.dm', 0, 'Dead man alarm OFF');
  qq('#dmRst').onclick = () => sim.set('watch.dmT', 0, 'Dead man alarm reset');
  qq('#tgo').onclick = () => { sim.set('al.testT', 0, null); sim.set('al.test', qq('#tsel').value, 'Alarm channel test'); };
  const tb = d.querySelector('#tb'), all = d.querySelector('#all'), cnt = d.querySelector('#cnt');
  const val = (v) => (typeof v === 'number' ? (Math.abs(v) < 0.01 && v !== 0 ? v.toExponential(1) : fmt(v, Math.abs(v) < 10 ? 2 : 1)) : '');
  return {
    update(s) {
      const w = s.watch, rdy = w.ums ? [] : umsReady(s);
      qq('#wAtt').classList.toggle('on', !w.ums); qq('#wUms').classList.toggle('on', !!w.ums); qq('#dmOn').classList.toggle('on', !!w.dm); qq('#dmOff').classList.toggle('on', !w.dm);
      qq('#wRdy').textContent = w.ums ? (w.call ? 'ALL ENGINEERS CALLED' : 'duty engineer on call') : rdy.length ? 'not ready for UMS: ' + rdy.slice(0, 3).join('; ') + (rdy.length > 3 ? ` … (${rdy.length})` : '') : 'ready for UMS';
      qq('#dmTxt').textContent = w.dm ? `time left ${hms(Math.max(0, WATCH.period - w.dmT))}${w.warn ? ' - RESET NOW' : ''}` : '';
      qq('#tTxt').textContent = s.al.test ? `simulating the signal of ${s.al.test} …` : s.al.tests ? `${s.al.tests} channel(s) proved` : '';
      qq('#tgo').classList.toggle('on', !!s.al.test);
      const rows = [];
      for (const a of ALARMS) {
        const st = s.al.st[a.tag]; const act = st && (st.a || !st.k);
        if (!act && !all.checked) continue;
        rows.push({ a, st, key: act ? (st.k ? 1 : 2) : 0, t: st ? st.t : 0 });
      }
      rows.sort((x, y) => y.key - x.key || y.t - x.t);
      setHtml(tb, rows.map(({ a, st, key }) => `<tr class="${key === 2 ? 'al-new' : key === 1 ? 'al-ack' : 'al-norm'}"><td>${st && key ? hms((((s.clock - (s.t - st.t)) % 86400) + 86400) % 86400) : ''}</td><td>${a.tag}</td><td>${esc(a.text)}</td><td>${a.grp}</td>
        <td>${st ? val(st.v) : ''}</td><td>${a.type === 'on' ? '' : (a.type === 'lo' ? '&lt; ' : '&gt; ') + val(a.lim)}</td><td>${key === 2 ? (st.a ? 'ALARM' : 'RETURNED') : key === 1 ? 'ACKNOWLEDGED' : 'normal'}</td></tr>`).join('') ||
        '<tr><td colspan="7" style="color:var(--dim);padding:16px">No active alarms</td></tr>');
      cnt.textContent = `${s.al.n} active · ${s.al.unack} unacknowledged`;
    },
  };
}

// ============================================================ trends
const COLORS = ['#35b6ff', '#ffb020', '#2fd67b', '#ff6b6b'];
const DEF = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 16, 17]];
export function trends(host, ui) {
  let sel = DEF.map((x) => x.slice());
  try { const j = JSON.parse(localStorage.getItem('ers.trends')); if (Array.isArray(j) && j.length === 4) sel = j; } catch (e) { /* default */ }
  const opts = (v) => TREND.sig.map((sg, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${sg[0]} [${sg[2]}]</option>`).join('');
  const d = page(host, `<h2>Trend Recorder</h2><p class="lead">One sample every 2 s of simulated time, last hour. Each pen is scaled to its own range (shown in the legend).</p>
    <div class="grid g2">${sel.map((g, k) => `<div class="card"><div class="row" style="margin-bottom:6px">${g.map((v, j) => `<select data-k="${k}" data-j="${j}" style="border-left:4px solid ${COLORS[j]};max-width:24%">${opts(v)}</select>`).join('')}</div>
      <canvas class="trend" data-c="${k}"></canvas><div class="row" id="lg${k}" style="font-size:12px;margin-top:6px"></div></div>`).join('')}</div>`);
  d.querySelectorAll('select').forEach((x) => x.addEventListener('change', () => { sel[+x.dataset.k][+x.dataset.j] = +x.value; try { localStorage.setItem('ers.trends', JSON.stringify(sel)); } catch (e) { /* ignore */ } }));
  const cvs = [...d.querySelectorAll('canvas')];
  let lastDraw = 0;
  const draw = (k, s) => {
    const c = cvs[k], dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = '#1c2732'; g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < 6; i++) { g.moveTo(0, (H * i) / 6); g.lineTo(W, (H * i) / 6); } for (let i = 1; i < 6; i++) { g.moveTo((W * i) / 6, 0); g.lineTo((W * i) / 6, H); } g.stroke();
    const n = TREND.count, lg = [];
    const span = 3600, tNow = s.t;
    sel[k].forEach((si, j) => {
      const data = TREND.data[si], sg = TREND.sig[si]; if (!data || n < 2) { lg.push(''); return; }
      let lo = Infinity, hi = -Infinity;
      for (let q = 0; q < n; q++) { const v = data[(TREND.i - 1 - q + TREND.n) % TREND.n]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const pad = Math.max((hi - lo) * 0.08, Math.abs(hi) * 0.02, 0.05); lo -= pad; hi += pad;
      g.strokeStyle = COLORS[j]; g.lineWidth = 1.6; g.beginPath();
      for (let q = n - 1; q >= 0; q--) {
        const ix = (TREND.i - 1 - q + TREND.n) % TREND.n, x = W - ((tNow - TREND.t[ix]) / span) * W, y = H - ((data[ix] - lo) / (hi - lo)) * (H - 8) - 4;
        if (q === n - 1) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      const cur = data[(TREND.i - 1 + TREND.n) % TREND.n];
      lg.push(`<span style="color:${COLORS[j]}">■ ${sg[0]}: <b>${fmt(cur, Math.abs(cur) < 100 ? 2 : 0)}</b> ${sg[2]} <span style="color:var(--dim)">(${fmt(lo, 1)} … ${fmt(hi, 1)})</span></span>`);
    });
    g.fillStyle = '#5d7083'; g.font = '10px sans-serif'; for (let i = 0; i <= 6; i++) g.fillText(i === 6 ? 'now' : `-${60 - i * 10} min`, Math.min((W * i) / 6 + 3, W - 24), H - 3);
    setHtml(d.querySelector('#lg' + k), lg.join('<span class="spacer"></span>'));
  };
  return { update(s) { const now = performance.now(); if (now - lastDraw < 500) return; lastDraw = now; for (let k = 0; k < 4; k++) draw(k, s); } };
}

// ============================================================ event log
export function eventLog(host, ui) {
  const KINDS = [['alarm', 'Alarms'], ['normal', 'Returns'], ['action', 'Operator actions'], ['event', 'Automatic events'], ['bridge', 'Bridge'], ['msg', 'Messages'], ['instr', 'Instructor'], ['score', 'Assessment']];
  const d = page(host, `<h2>Event Log</h2><p class="lead">Every alarm, automatic action and operator command is recorded for debriefing.</p>
    <div class="row" style="margin-bottom:10px">${KINDS.map(([k, n]) => `<label><input type="checkbox" data-k="${k}" checked> ${n}</label>`).join('')}<span class="spacer"></span><button id="exp">Export as text</button></div>
    <div class="card log" id="lg" style="max-height:calc(100vh - 230px);overflow:auto"></div>`);
  const lg = d.querySelector('#lg'); let n = -1, first = null; const on = {};
  KINDS.forEach(([k]) => { on[k] = true; });
  d.querySelectorAll('[data-k]').forEach((c) => c.addEventListener('change', () => { on[c.dataset.k] = c.checked; n = -1; }));
  const line = (l) => `${hms(l.c)}  ${l.x}${l.w ? `   [${l.w}]` : ''}`;      // [station of the watch team that gave the command]
  d.querySelector('#exp').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ui.sim.s.log.map(line).join('\n')], { type: 'text/plain' })); a.download = 'ers-event-log.txt'; a.click();
  };
  return {
    update(s) {
      if (s.log.length === n && s.log[0] === first) return;
      n = s.log.length; first = s.log[0];
      const rows = s.log.filter((l) => on[l.k] !== false).slice(-600).reverse();
      lg.innerHTML = rows.map((l) => `<div class="${l.k}">${esc(line(l))}</div>`).join('') || '<div>No entries</div>';
    },
  };
}

// ============================================================ instructor
export function instructor(host, ui) {
  const sim = ui.sim;
  const groups = {};
  for (const f of FAULTS) (groups[f.sys] = groups[f.sys] || []).push(f);
  const d = page(host, `<h2>Instructor Station</h2><p class="lead">Malfunctions, environment and bridge commands. All instructor actions are logged.</p>
    <div class="grid g2">
      <div class="card"><h3 style="margin-top:0">Bridge telegraph order</h3><div class="row" id="tg">${TELEGRAPH.map((t, i) => `<button data-i="${i}">${t.short}</button>`).join('')}</div>
        <h3>Steering</h3><div class="row"><button id="hand">HAND</button><button id="auto">AUTOPILOT</button><label>Helm</label><input type="range" id="helm" min="-35" max="35" step="1" style="width:160px"><b id="helmv"></b>
          <label>Course</label><input type="number" id="course" min="0" max="359" style="width:70px"><button id="setc">SET</button></div>
        <h3>Time</h3><div class="row"><button data-ff="60">+1 min</button><button data-ff="300">+5 min</button><button data-ff="900">+15 min</button><button data-ff="3600">+1 h</button><span style="color:var(--dim)">fast-forward (computed instantly)</span></div></div>
      <div class="card"><h3 style="margin-top:0">Environment</h3><div class="kv" id="env"></div>
        <div class="row" style="margin-top:10px"><button id="port">IN PORT</button><button id="atsea">AT SEA</button><button id="shore">SHORE POWER AVAILABLE</button><button id="fire">ENGINE ROOM FIRE</button><button id="leak">HULL LEAK (flooding)</button></div>
        <div class="row" style="margin-top:8px"><label>Sea area</label><button data-eca="0">OPEN SEA 0.5 % S</button><button data-eca="1">ECA 0.1 % S</button><button data-eca="2">ECA + NOx TIER III</button></div>
        <div class="row" style="margin-top:8px"><label>Deck</label><button data-deck="idle">NO OPERATION</button><button data-deck="moor">MOORING</button><button data-deck="anchor">ANCHOR</button><label style="margin-left:10px">Cargo</label><button data-cargo="1">LOADED</button><button data-cargo="0.4">PART</button><button data-cargo="0">BALLAST</button><span class="spacer"></span><button id="rply" class="amber">REPLAY EXERCISE</button></div>
        <div class="row" style="margin-top:8px"><label>Cargo control room</label><button data-dis="0">NO DISCHARGE</button><button data-dis="1200">1200 m³/h</button><button data-dis="2400">2400 m³/h</button><button data-dis="2800">2800 m³/h</button></div>
        <h3>Active malfunctions</h3><div id="act" style="font-size:13px"></div><div class="row" style="margin-top:8px"><button id="clr" class="red">CLEAR ALL MALFUNCTIONS</button></div></div>
    </div>
    <h3>Malfunction library (${FAULTS.length})</h3>
    <div class="row" style="margin-bottom:8px"><input id="q" placeholder="Search…" style="width:260px"><label>Severity for new faults</label><input type="range" id="sev" min="10" max="100" step="10" value="60"><b id="sevv">60 %</b>
      <label>Activate</label><select id="dly"><option value="0">immediately</option><option value="60">after 1 min</option><option value="120">after 2 min</option><option value="300">after 5 min</option><option value="600">after 10 min</option><option value="1200">after 20 min</option><option value="1800">after 30 min</option><option value="3600">after 1 h</option></select>
      <span style="color:var(--dim)">simulated time – armed faults are saved with snapshots</span></div>
    <div id="lib">${Object.entries(groups).map(([g, fs]) => `<details class="card" style="margin-bottom:8px"><summary style="cursor:pointer;font-weight:600">${esc(g)} <span style="color:var(--dim);font-weight:400">(${fs.length})</span></summary>
      <table class="tbl" style="margin-top:8px"><tbody>${fs.map((f) => `<tr data-f="${f.id}" data-t="${esc((f.name + ' ' + g).toLowerCase())}"><td style="width:70px"><button data-tog="${f.id}">OFF</button></td><td>${esc(f.name)}</td><td style="color:var(--dim)">${esc(f.hint || '')}</td><td style="width:60px" data-sv="${f.id}"></td></tr>`).join('')}</tbody></table></details>`).join('')}</div>`);
  const q = (x) => d.querySelector(x);
  q('#tg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => sim.bridge(+b.dataset.i)));
  q('#hand').onclick = () => sim.set('sg.src', 'hand', 'Bridge steering mode');
  q('#auto').onclick = () => { sim.set('sg.course', Math.round(sim.s.ship.heading), null); sim.set('sg.src', 'auto', 'Bridge steering mode'); };
  q('#helm').oninput = (e) => { sim.set('sg.helm', +e.target.value, null); };
  q('#helm').onchange = (e) => sim.log(`BRIDGE Helm order ${Math.abs(e.target.value)}° ${+e.target.value > 0 ? 'starboard' : +e.target.value < 0 ? 'port' : 'midships'}`, 'instr');
  q('#setc').onclick = () => { const c = ((+q('#course').value % 360) + 360) % 360; sim.set('sg.course', c, 'Autopilot course'); };
  d.querySelectorAll('[data-ff]').forEach((b) => b.addEventListener('click', () => { sim.run(+b.dataset.ff); sim.log(`INSTR  Fast-forward ${b.dataset.ff / 60} min`, 'instr'); }));
  const ENV = [['tSea', 'Sea water temperature', '°C', 0, 34, 1], ['tAir', 'Ambient air temperature', '°C', -10, 45, 1], ['weather', 'Weather / sea state (0 calm … 1 storm)', '', 0, 1, 0.1], ['ice', 'Ice concentration (0 open water … 1 close pack)', '', 0, 1, 0.1], ['deckLoad', 'Deck & hotel electrical load factor', '', 0, 1, 0.1], ['accHeat', 'Accommodation heating demand', '', 0, 1, 0.1]];
  q('#env').innerHTML = ENV.map(([k, n, u, lo, hi, st]) => `<span>${n}</span><div class="row"><input type="range" data-env="${k}" min="${lo}" max="${hi}" step="${st}" style="width:200px"><b data-envv="${k}"></b> ${u}</div>`).join('');
  d.querySelectorAll('[data-env]').forEach((r) => { r.oninput = () => { sim.set('env.' + r.dataset.env, +r.value, null); }; r.onchange = () => sim.log(`INSTR  Environment ${r.dataset.env} = ${r.value}`, 'instr'); });
  q('#port').onclick = () => sim.set('env.inPort', 1, 'Vessel in port');
  q('#atsea').onclick = () => sim.set('env.inPort', 0, 'Vessel at sea');
  q('#shore').onclick = () => sim.set('el.shore.avail', sim.s.el.shore.avail ? 0 : 1, 'Shore power cable connected');
  q('#fire').onclick = () => sim.fault('fire_er', sim.s.f.fire_er ? 0 : 1);
  q('#leak').onclick = () => sim.fault('bilge_flood', sim.s.f.bilge_flood ? 0 : 0.6);
  d.querySelectorAll('[data-eca]').forEach((b) => { b.onclick = () => sim.set('env.eca', +b.dataset.eca, 'Sea area (emission control)'); });
  d.querySelectorAll('[data-deck]').forEach((b) => { b.onclick = () => sim.set('deck.op', b.dataset.deck, 'Deck operation'); });
  d.querySelectorAll('[data-cargo]').forEach((b) => { b.onclick = () => sim.set('bal.cargo', +b.dataset.cargo, 'Cargo on board (fraction)'); });
  d.querySelectorAll('[data-dis]').forEach((b) => { b.onclick = () => { sim.set('env.cargoRate', +b.dataset.dis, 'Cargo discharge rate requested'); sim.log(+b.dataset.dis ? `BRIDGE Cargo control room: discharging at ${b.dataset.dis} m³/h` : 'BRIDGE Cargo control room: discharge stopped', 'msg'); }; });
  q('#rply').onclick = () => ui.replay();
  q('#clr').onclick = () => { for (const id of Object.keys(sim.s.f)) sim.fault(id, 0); for (const e of [...(sim.s.sched || [])]) sim.unschedule(e.id); };
  q('#sev').oninput = (e) => { q('#sevv').textContent = e.target.value + ' %'; };
  q('#lib').addEventListener('click', (e) => {
    const id = e.target.dataset.tog; if (!id) return;
    const F = FAULT_BY_ID[id], sev = F.sev ? +q('#sev').value / 100 : 1, dly = +q('#dly').value;
    if (sim.s.f[id]) sim.fault(id, 0);
    else if ((sim.s.sched || []).some((x) => x.id === id)) sim.unschedule(id);
    else if (dly > 0) sim.schedule(id, sev, dly);
    else sim.fault(id, sev);
  });
  q('#q').oninput = (e) => {
    const t = e.target.value.trim().toLowerCase();
    d.querySelectorAll('#lib tr').forEach((r) => { r.hidden = !!t && !r.dataset.t.includes(t); });
    d.querySelectorAll('#lib details').forEach((x) => { x.open = !!t && [...x.querySelectorAll('tr')].some((r) => !r.hidden); });
  };
  q('#act').addEventListener('click', (e) => { if (e.target.dataset.off) sim.fault(e.target.dataset.off, 0); else if (e.target.dataset.unarm) sim.unschedule(e.target.dataset.unarm); });
  const togs = [...d.querySelectorAll('[data-tog]')], svs = {};
  d.querySelectorAll('[data-sv]').forEach((x) => { svs[x.dataset.sv] = x; });
  return {
    update(s) {
      q('#tg').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', s.mec.bridgeOrder === i));
      q('#hand').classList.toggle('on', s.sg.src !== 'auto'); q('#auto').classList.toggle('on', s.sg.src === 'auto');
      if (document.activeElement !== q('#helm')) q('#helm').value = s.sg.helm; q('#helmv').textContent = `${fmt(s.sg.helm, 0)}°`;
      if (document.activeElement !== q('#course')) q('#course').value = Math.round(s.sg.course);
      d.querySelectorAll('[data-eca]').forEach((b) => b.classList.toggle('on', (s.env.eca || 0) === +b.dataset.eca)); d.querySelectorAll('[data-deck]').forEach((b) => b.classList.toggle('on', s.deck.op === b.dataset.deck)); d.querySelectorAll('[data-cargo]').forEach((b) => b.classList.toggle('on', s.bal.cargo === +b.dataset.cargo)); d.querySelectorAll('[data-dis]').forEach((b) => b.classList.toggle('on', (s.env.cargoRate || 0) === +b.dataset.dis));
      for (const [k] of ENV) { const r = d.querySelector(`[data-env="${k}"]`); if (document.activeElement !== r) r.value = s.env[k] || 0; d.querySelector(`[data-envv="${k}"]`).textContent = fmt(s.env[k] || 0, 1); }
      q('#port').classList.toggle('on', !!s.env.inPort); q('#atsea').classList.toggle('on', !s.env.inPort); q('#shore').classList.toggle('on', !!s.el.shore.avail);
      q('#fire').classList.toggle('on', !!s.f.fire_er); q('#leak').classList.toggle('on', !!s.f.bilge_flood);
      const armed = {}; for (const e of s.sched || []) armed[e.id] = e;
      for (const b of togs) { const v = s.f[b.dataset.tog]; const t = v ? 'ON' : armed[b.dataset.tog] ? 'ARMED' : 'OFF'; if (b.textContent !== t) { b.textContent = t; b.className = v ? 'red' : t === 'ARMED' ? 'amber on' : ''; } const c = svs[b.dataset.tog], tx = v ? Math.round(v * 100) + ' %' : ''; if (c.textContent !== tx) c.textContent = tx; }
      const ids = Object.keys(s.f).filter((id) => s.f[id]);
      setHtml(q('#act'), (ids.length ? ids.map((id) => `<div class="row" style="padding:3px 0"><span class="tag trip">${Math.round(s.f[id] * 100)} %</span> ${esc(FAULT_BY_ID[id] ? FAULT_BY_ID[id].sys + ': ' + FAULT_BY_ID[id].name : id)}<span class="spacer"></span><button data-off="${id}">remove</button></div>`).join('') : (s.sched || []).length ? '' : '<span style="color:var(--dim)">None</span>') +
        (s.sched || []).map((e) => `<div class="row" style="padding:3px 0"><span class="tag stby">in ${hms(Math.max(e.t - s.t, 0))}</span> ${esc(FAULT_BY_ID[e.id] ? FAULT_BY_ID[e.id].sys + ': ' + FAULT_BY_ID[e.id].name : e.id)} (${Math.round(e.sev * 100)} %)<span class="spacer"></span><button data-unarm="${e.id}">disarm</button></div>`).join(''));
    },
  };
}

// ============================================================ assessment
export function assess(host, ui) {
  const sim = ui.sim, scn = ui.scn;
  const d = page(host, `<h2>Exercise & Assessment</h2><div id="body"></div>`);
  const body = d.querySelector('#body');
  let built = null, el = {};
  const build = (sc) => {
    built = sc ? sc.id : '';
    if (!sc) { body.innerHTML = `<p class="lead">No exercise is running. Start one from the Session page; free practice is not scored.</p><button id="gos" class="on">Go to exercises</button>`; body.querySelector('#gos').onclick = () => ui.go('session'); return; }
    const sysOf = {}; for (const f of FAULTS) (sysOf[f.sys] = sysOf[f.sys] || []).push(f);
    body.innerHTML = `<p class="lead">${esc(sc.title)} · ${esc(sc.level)} · ${esc(sc.stcw)}</p>
      <div class="grid g2"><div>
        <div class="card"><h3 style="margin-top:0">Briefing</h3><p style="margin:0 0 8px">${esc(sc.brief)}</p>
          <details><summary style="cursor:pointer;color:var(--dim)">Procedure hints</summary><ol style="margin:8px 0 0;padding-left:20px">${(sc.hints || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ol></details></div>
        <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Objectives</h3><div id="objs"></div><p style="margin:10px 0 0;color:var(--dim);font-size:12px">● objectives must be maintained for the whole exercise; their points count in proportion to the action objectives (○) achieved. Pass mark 70 %.</p></div>
      </div><div>
        <div class="card"><div class="row"><div><div style="color:var(--dim);font-size:12px">ELAPSED / ALLOWED</div><div style="font-size:24px;font-weight:700" id="tm"></div></div><span class="spacer"></span>
          <div style="text-align:right"><div style="color:var(--dim);font-size:12px">SCORE</div><div style="font-size:24px;font-weight:700;color:#7dffb0" id="sc"></div></div></div>
          <div class="kv" id="pen" style="margin-top:10px"></div>
          <div class="row" style="margin-top:12px"><button id="fin" class="red">FINISH EXERCISE</button><button id="prt">Print debriefing report</button><button id="rpl" title="Replay the exercise for debriefing">Replay</button><button id="quit">Abandon</button></div></div>
        <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Fault report (diagnosis)</h3>
          <p style="margin:0 0 8px;color:var(--dim);font-size:12.5px">When you have identified the cause of an abnormal condition, report it. Correct reports score, wrong reports cost 3 points.</p>
          <div class="row"><select id="fsys">${Object.keys(sysOf).map((g) => `<option>${esc(g)}</option>`).join('')}</select><select id="fid" style="max-width:340px"></select><button id="rep" class="on">REPORT</button></div><div id="reps" style="margin-top:8px;font-size:13px"></div></div>
        <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Record of events</h3><div class="log" id="rec" style="max-height:300px;overflow:auto"></div></div>
      </div></div>`;
    const q = (x) => body.querySelector(x);
    const fill = () => { q('#fid').innerHTML = sysOf[q('#fsys').value].map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join(''); };
    q('#fsys').onchange = fill; fill();
    q('#rep').onclick = () => { const ok = scn.report(q('#fid').value); if (ok !== null && ok !== undefined) ui.toast(ok ? 'Fault report confirmed' : 'Fault report not confirmed', ok ? '' : 'bad'); };   // on a team station the answer comes from the plant station
    q('#fin').onclick = () => scn.finish();
    q('#quit').onclick = () => ui.confirm('Abandon the exercise? The score will be lost.', () => { scn.stop(); });
    q('#prt').onclick = () => report(sc);
    q('#rpl').onclick = () => ui.replay();
    el = { objs: q('#objs'), tm: q('#tm'), sc: q('#sc'), pen: q('#pen'), reps: q('#reps'), rec: q('#rec') };
  };
  const report = (sc) => {
    const s = sim.s, st = s.scn, r = scn.score(), w = window.open('', '_blank');
    if (!w) return ui.toast('Pop-up blocked: allow pop-ups to print the report', 'bad');
    const t = (x) => (x === undefined ? '' : hms(x));
    let trainee = ''; try { trainee = sessionStorage.getItem('ers.name') || localStorage.getItem('ers.name') || ''; } catch (e) { /* storage blocked */ }
    // watch team: who acted how often (entries of other stations carry their role)
    const evs = s.log.filter((l) => l.t >= st.t0), by = {};
    evs.forEach((l) => { if (l.w) by[l.w] = (by[l.w] || 0) + 1; else if (l.k === 'action') by['Plant station'] = (by['Plant station'] || 0) + 1; });
    const team = evs.some((l) => l.w) ? `<h2>Watch team</h2><p>Actions and orders by station: ${Object.entries(by).map(([k, n]) => `${esc(k)} ${n}`).join(' · ')}<br>Names: ______________________________________________</p>` : '';
    // fuel and voyage account of the passage counters (they start with the departure report)
    const y = s.voy, vi = indicators(y, cargoMass(s)), kg = (x) => (x / 1000).toFixed(2);
    const reps = y.rep.filter((x) => x.k !== 'dep' && x.t >= st.t0);
    const voy = y.dist > 0.5 ? `<h2>Fuel and voyage</h2><p>Since the departure report: ${y.dist.toFixed(1)} nm in ${hms(s.t - y.t0)} at ${vi.kn.toFixed(2)} kn, slip ${vi.slip.toFixed(1)} % · fuel ${kg(vi.hfo)} t HFO and ${kg(vi.mdo)} t MDO (main engine ${kg(vi.me)} t, generators ${kg(vi.dg)} t, boiler ${kg(vi.bl)} t) · CO₂ ${kg(vi.co2)} t · ${vi.perNm.toFixed(1)} kg of fuel per mile · carbon intensity ${vi.aer.toFixed(2)} g CO₂/dwt·nm, rating ${ciiRating(vi.aer, y.year)} against ${y.year} for this passage alone</p>${reps.length ? `<table><tr><th>Report</th><th>Period h</th><th>Distance nm</th><th>Speed kn</th><th>rpm</th><th>Slip %</th><th>HFO t</th><th>MDO t</th><th>kg/nm</th><th>AER</th><th>Trim m</th></tr>${reps.map((x) => `<tr><td>${x.k === 'arr' ? 'Arrival' : 'Noon'} ${hms(x.c)}</td><td>${x.h}</td><td>${x.dist}</td><td>${x.kn}</td><td>${x.rpm}</td><td>${x.slip}</td><td>${kg(x.hfo)}</td><td>${kg(x.mdo)}</td><td>${x.perNm}</td><td>${x.aer} ${x.rate}</td><td>${x.trim}</td></tr>`).join('')}</table>` : ''}` : '';
    const jobs = s.mt.hist.filter((x) => x.t >= st.t0);
    const mnt = jobs.length ? `<h2>Maintenance and repairs</h2><table><tr><th>Time</th><th>Job</th><th>Result</th><th>Found</th></tr>${jobs.map((x) => `<tr><td>${hms(x.c)}</td><td>${esc(JOB_BY_ID[x.id] ? JOB_BY_ID[x.id].name : x.id)}</td><td>${x.res === 'done' ? 'completed' : x.res === 'unsafe' ? 'PERMIT BROKEN' : 'interrupted'}</td><td>${x.res === 'done' ? (x.found.length ? esc(x.found.map((f) => (FAULT_BY_ID[f] ? FAULT_BY_ID[f].name : f)).join('; ')) : 'nothing abnormal found') : esc(x.why || '')}</td></tr>`).join('')}</table>` : '';
    const oa = orbAudit(s, st.t0), oe = s.orb.ent.filter((e) => e.t >= st.t0);
    const orbr = oa.need || oe.length ? `<h2>Oil Record Book</h2><table><tr><th>Operation found by the plant</th><th>Entry</th><th>Result</th></tr>${oa.rows.map((r) => `<tr><td>${esc(opText(s, r.op))}</td><td>${r.i === undefined ? '–' : esc(entryText(s, s.orb.ent[r.i]))}</td><td>${r.i === undefined ? 'MISSING' : r.why.length ? 'WRONG: ' + esc(r.why.join(', ')) : 'correct'}</td></tr>`).join('')}${oa.inv.map((x) => `<tr><td>C 11 Weekly inventory of the sludge tank</td><td>${esc(entryText(s, s.orb.ent[x.i]))}</td><td>${x.ok ? 'correct' : 'WRONG: quantity retained'}</td></tr>`).join('')}${oa.extra.map((i) => `<tr><td>–</td><td>${esc(entryText(s, s.orb.ent[i]))}</td><td>NO SUCH OPERATION</td></tr>`).join('')}</table><p>${oa.good} of ${oa.need} operations entered correctly · ${oe.filter((e) => e.x).length} entries struck through.</p>` : '';
    const tests = s.chem.res.filter((x) => x.t >= st.t0), cu = s.chem.used;
    const labr = tests.length ? `<h2>Laboratory tests and treatment</h2><table><tr><th>Time</th><th>Sample</th><th>Results</th><th>Outside the recommended limits</th></tr>${tests.map((x) => { const out = SAMPLES[x.id][1].filter(([k]) => LIMITS[x.id] && LIMITS[x.id][k] && (x.v[k] < LIMITS[x.id][k][0] || x.v[k] > LIMITS[x.id][k][1])).map(([, n]) => n); return `<tr><td>${hms(x.c)}</td><td>${esc(SAMPLES[x.id][0])}</td><td>${SAMPLES[x.id][1].map(([k, n, u, dec]) => `${esc(n)} ${x.v[k].toFixed(dec)}${u ? ' ' + esc(u) : ''}`).join(' · ')}</td><td>${out.length ? esc(out.join(', ')) : 'none'}</td></tr>`; }).join('')}</table><p>Chemicals used since the start of the simulation: ${cu.alk.toFixed(1)} kg alkalinity and ${cu.po4.toFixed(1)} kg phosphate product to the boiler, ${cu.ht.toFixed(0)} l inhibitor to the jacket water and ${cu.lt.toFixed(0)} l to the LT water · boiler blown down ${Math.round(s.chem.bdTotal)} kg.</p>` : '';
    w.document.write(`<title>Debriefing report</title><style>body{font:13px Arial;margin:30px;color:#111}h1{font-size:20px}h2{font-size:15px;margin-top:22px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;text-align:left}pre{font-size:11px;white-space:pre-wrap}</style>
      <h1>Engine Room Simulator – Debriefing Report</h1><p><b>${esc(sc.title)}</b><br>${esc(sc.level)} · ${esc(sc.stcw)}<br>Trainee / station: ${trainee ? esc(trainee) : '____________________'} &nbsp; Assessor: ____________________ &nbsp; Date: ${new Date().toLocaleDateString()}<br>Simulator release ${RELEASE.version} · ${esc(RELEASE.model)}</p>
      <h2>Result: ${r.pct} % (${r.got} of ${r.max} points, penalties ${r.pen})</h2>
      <table><tr><th>Objective</th><th>Points</th><th>Result</th><th>Time</th></tr>${sc.tasks.map((k, i) => `<tr><td>${esc(k.text)}</td><td>${k.pts}</td><td>${st.failed[i] ? 'NOT MET' : st.done[i] !== undefined ? 'Achieved' : 'Open'}</td><td>${t(st.failed[i] || st.done[i])}</td></tr>`).join('')}</table>
      <p>Black-outs: ${st.pen.blackout} · ME shut-downs: ${st.pen.sd} · ME slow-downs: ${st.pen.sld} · wrong fault reports: ${st.pen.wrong}</p>
      <h2>Fault reports</h2><p>${st.reports.map((x) => `${t(x.t)} ${esc(FAULT_BY_ID[x.id] ? FAULT_BY_ID[x.id].name : x.id)}: ${x.ok ? 'correct' : 'not confirmed'}`).join('<br>') || 'none'}</p>
      ${voy}${mnt}${labr}${orbr}${team}<h2>Event record</h2><pre>${esc(evs.map((l) => `${hms(l.c)}  ${l.x}${l.w ? '  [' + l.w + ']' : ''}`).join('\n'))}</pre>`);
    w.document.close(); w.focus(); w.print();
  };
  return {
    update(s) {
      const sc = scn.active;
      if ((sc ? sc.id : '') !== built) build(sc);
      if (!sc || !s.scn) return;
      const st = s.scn, t = (st.ended || s.t) - st.t0, r = scn.score();
      el.tm.textContent = `${hms(t)} / ${hms(sc.minutes * 60)}${st.ended ? '  FINISHED' : ''}`; el.sc.textContent = r.pct + ' %';
      setHtml(el.objs, sc.tasks.map((k, i) => {
        const f = st.failed[i], dn = st.done[i] !== undefined && !f, pend = k.from !== undefined && t < k.from && !dn;
        return `<div class="obj ${f ? 'fail' : dn ? 'done' : ''}"><b>${f ? '✗' : dn ? '✓' : k.maintain ? '●' : '○'}</b><span>${esc(k.text)}${k.maintain ? ' <i style="color:var(--dim)">(maintain throughout)</i>' : ''}${pend ? ' <i style="color:var(--dim)">(later)</i>' : ''}</span>
          <small>${f ? 'failed ' + hms(f) : dn ? hms(st.done[i]) : k.within !== undefined ? 'within ' + Math.round(((k.from || 0) + k.within) / 60) + ' min' : ''} · ${k.pts} pts</small></div>`;
      }).join(''));
      setHtml(el.pen, `<span>Points</span><b>${r.got} / ${r.max}</b><span>Black-outs</span><b>${st.pen.blackout}</b><span>ME shut-downs / slow-downs</span><b>${st.pen.sd} / ${st.pen.sld}</b><span>Penalty points</span><b>${r.pen}</b>`);
      setHtml(el.reps, st.reports.map((x) => `<div><span class="tag ${x.ok ? 'run' : 'trip'}">${x.ok ? 'correct' : 'not confirmed'}</span> ${esc(FAULT_BY_ID[x.id] ? FAULT_BY_ID[x.id].name : x.id)}</div>`).join(''));
      const rows = s.log.filter((l) => l.t >= st.t0 && (l.k === 'score' || l.k === 'bridge' || l.k === 'msg' || l.k === 'alarm')).slice(-80).reverse();
      setHtml(el.rec, rows.map((l) => `<div class="${l.k}">${esc(hms(l.c) + '  ' + l.x)}</div>`).join(''));
    },
  };
}

// ============================================================ help
export function help(host) {
  const P = (title, steps) => `<div class="card"><h3 style="margin-top:0">${title}</h3><ol style="margin:0;padding-left:20px;line-height:1.6">${steps.map((x) => `<li>${x}</li>`).join('')}</ol></div>`;
  page(host, `<h2>Operating Procedures & Model Notes</h2><p class="lead">Condensed check-lists for this plant. They follow normal engine-room practice; company and maker instructions always take precedence on board.</p>
  <div class="grid g2">
  ${P('1 · Dead ship to electrical power', ['Emergency switchboard: start the emergency generator, close its breaker.', 'Compressed air: start the emergency compressor, open the emergency receiver to the generator start line.', 'At about 15 bar: start a diesel generator (MDO), check voltage and frequency, close the ACB on the dead bus.', 'Start SW and LT cooling pumps, select stand-by pumps, start engine-room fans.', 'Main air compressors to AUTO, open receiver filling and outlet valves. Emergency generator back to AUTO.'])}
  ${P('2 · Raising steam and heating fuel', ['Check boiler level, drum vent open, main stop valve shut. Start a feed pump, level controller in AUTO.', 'Burner AUTO and ON: pre-purge, ignition, firing. Close the vent at about 1 bar.', 'Above 4 bar open the main stop valve; open heating to settling, service and bunker tanks and trace heating.', 'Start an HFO purifier when the settling tank is above 60 °C; open its feed valve.', 'Drain water from settling and service tanks.'])}
  ${P('3 · Preparing the main engine', ['Jacket water pump running, preheater steam on: bring the engine to 60 °C or more.', 'Main LO pump running with stand-by selected; LO purifier in service. Stern tube LO pump on.', 'Fuel: supply and circulating pumps on, viscosity controller in AUTO (heat HFO to 12-15 cSt) or run on MDO.', 'Start air: main starting valve and control air open, both receivers at 30 bar. Auxiliary blowers AUTO.', 'Second generator on line, both steering pumps running. Disengage the turning gear, open indicator cocks, slow-turn on air.', 'Test ahead and astern from the ECR, then transfer control to the bridge.'])}
  ${P('4 · Manoeuvring and full away', ['Answer every telegraph order at once; watch starting air pressure and the number of starts.', 'Do not run in the barred speed range (52-60 rpm) – pass through it quickly.', 'After full away the load-up programme raises speed gradually above 90 rpm to limit thermal stress.', 'At sea: economiser carries the steam load, start the fresh water generator, one generator may be stopped (PMS).', 'Change over to HFO/MDO slowly: temperature gradient no more than about 2 °C per minute.'])}
  ${P('5 · Black-out', ['Stand-by generator starts and closes automatically (PMS AUTO); the emergency generator feeds the ESB after 5 s.', 'Telegraph to STOP / inform the bridge; reset the main engine shut-down once LO and cooling are restored.', 'Check sequential restart of essential pumps; restart what did not come back; reset tripped breakers.', 'Find and correct the cause before paralleling a second generator; reset non-essential consumers last.'])}
  ${P('6 · Scavenge fire', ['Signs: scavenge temperature and exhaust temperature of one unit rise, smoke, turbocharger surging.', 'Inform the bridge, reduce to slow / dead slow; cut the fuel to the affected unit, increase cylinder lubrication.', 'Keep cooling and lubrication running. If it does not die out: stop the engine, keep the scavenge space closed.', 'Never open the scavenge space until it has cooled down.'])}
  ${P('7 · Manual synchronising', ['Start the incoming set; wait for rated speed and voltage. Select SCOPE on its panel.', 'Governor RAISE / LOWER until the synchroscope turns slowly clockwise (incoming slightly fast, about one turn in 5-10 s).', 'AVR: match the bus voltage within a few volts.', 'Close the breaker just before 12 o’clock (within 20°, 0.45 Hz and 6 % voltage). Outside these limits the incoming breaker trips on synchronising failure; a gross error (more than 60° or 1.5 Hz) is a short circuit across the bars and blacks out the ship.', 'Raise the incoming governor to take load, lower the other one to keep 60 Hz; share reactive load with the AVR.', 'To take a set off: lower its governor until below 10 % load, open the breaker, let it idle 5 minutes, stop.'])}
  ${P('8 · Fuel change-over HFO ↔ MDO', ['Reduce the engine load if required by the maker (normally below 75 %).', 'Move the three-way valve in 5 % steps and keep the fuel temperature gradient below 2 °C/min – a full change-over takes about an hour.', 'To MDO: shut heater steam and trace heating as the viscosity falls below the set-point; watch that the viscosity stays above 2 cSt.', 'To HFO: open heater steam, viscosity controller in AUTO at 13 cSt, trace heating on.', 'Log the change-over time and tank quantities (ECA entry).'])}
  ${P('9 · Fresh water generator', ['At full away with jacket water above 75 °C: start the ejector pump, close the vacuum breaker, wait for 90 % vacuum.', 'Open the feed, then slowly open jacket water to the evaporator; watch the jacket temperature.', 'Start the distillate pump when the level shows; salinity above 10 ppm dumps to bilge.', 'Stop in reverse order before manoeuvring or in polluted water.'])}
  ${P('10 · Steering gear failure', ['Alarm on the bridge and ECR: check which pump has failed and why (overload, low oil, power).', 'Start the second pump; if remote control is lost take LOCAL control in the steering gear room.', 'Follow helm orders by the push buttons; keep communication with the bridge.', 'Report the defect; do not leave the steering flat until remote control has been tested.'])}
  ${P('11 · Engine room flooding', ['Find the source: high bilge level alarms, falling sea water pressure, leaking pipe or cooler.', 'Isolate the leak (sea chest valves, cross-over), start the bilge pump; for a large ingress use the emergency bilge suction on the main sea water pump.', 'Bilge water goes overboard only through the 15 ppm separator – direct discharge only to save the ship, and it must be logged.', 'Protect electrical equipment; inform the bridge early.'])}
  ${P('12 · Engine room fire', ['Raise the alarm, inform the bridge, start the fire pump and the local water mist on the affected area.', 'Stop ventilation fans, trip fuel pumps and purifiers, close the quick-closing valves of the tanks feeding the fire.', 'If the fire cannot be controlled: evacuate and count the crew, close all openings, release CO₂ on the Master’s order only.', 'The emergency generator and emergency fire pump remain available outside the engine room.'])}
  ${P('13 · Local (emergency) control of the main engine', ['When: remote control failure (the levers on the bridge and in the control room are dead and the engine keeps the speed it had), loss of the 24 V DC control voltage, governor hunting, or as a drill. Answer the telegraph first - the bridge must know that the order has been understood.', 'Taking over a running engine: put the local fuel lever at the present fuel index and the reversing lever in the running direction, THEN select LOCAL. The change-over is bumpless. With the fuel lever at zero the engine stops.', 'There is no governor: the fuel lever sets the fuel index and the speed follows the load. Trim the lever as the ship gathers or loses way, watch the rpm in a seaway, and pass the barred range 52-60 rpm in one step.', 'Stopping: fuel lever to zero. Starting: reversing lever to the direction ordered, START AIR until about 15 rpm, then 25-30 % fuel and adjust. Reversing: fuel to zero and let the shaft come to rest first.', 'The emergency telegraph at the stand repeats the order of the bridge; answer it with the telegraph. WRONG WAY comes at once when the reversing lever or a start is opposite to the order.', 'Shut-downs for overspeed and lubricating oil remain active; slow-downs must be carried out by hand.', 'Back to the control room: only when the remote control failure alarm has gone - until then the change-over is refused. Put the lever of the control room at the order of the bridge, select ECR. The governor takes the engine over at the speed it has.'])}
  ${P('14 · Arrival and finished with engines', ['One hour notice: start a second generator, test steering and telegraph, start the second steering pump.', 'Reduce to manoeuvring speed over the load-down time; stop the fresh water generator.', 'After FWE: close the main starting valve, engage the turning gear, keep LO and jacket pumps running at least 20 minutes.', 'Keep the engine warm on the preheater if the stay is short; reduce to one generator.'])}
  ${P('15 · Sewage plant and incinerator', ['Sewage plant: aeration blower running continuously, discharge pump in AUTO; overboard valve open only where discharge is permitted.', 'After any blower stop the biology needs hours to recover – watch the effluent solids (standard 35 mg/l).', 'Incinerator: START (fan, 30 s pre-purge, MDO burner); heat the furnace above 650 °C before dosing sludge.', 'Keep the furnace between 850 and 1150 °C and the flue gas below 350 °C. Wet sludge pulls the temperature down: stop dosing and let the burner bring the furnace back up.', 'STOP: let the fan cool the furnace below 180 °C. Record sludge burned in the Oil Record Book.'])}
  ${P('16 · Shaft generator', ['At steady sea speed above 86 rpm: Shaft & turbo generator page, converter ON, then CONNECT - the converter synchronises by itself.', 'With LOAD FULL the shaft generator takes the switchboard load and leaves the diesel sets at their minimum; with PMS AUTO the surplus set is unloaded and stopped.', 'The shaft generator may carry the switchboard alone at sea. Capacity falls below 86 rpm and the breaker trips below 76 rpm.', 'Before manoeuvring, slow-down or stand-by: start and connect a diesel generator FIRST, then disconnect the shaft generator. The PMS does this by itself when the speed setting is reduced, but a plain engine stop is too quick for it.', 'The shaft generator loads the main engine: watch the load index and the exhaust temperatures.'])}
  ${P('17 · Turbo generator', ['Needs steam from the economiser at sea (about 6.5 bar on the header) and a diesel or shaft generator on the switchboard.', 'Start the auxiliary LO pump and the vacuum pump; wait for the condenser vacuum (below 0.25 bar abs).', 'Open the steam stop valve with the casing drains open and warm the casing through to 110 °C.', 'START - the turbine rolls up to rated speed in about 90 seconds. Close the drains, CONNECT.', 'PRESSURE control: the turbine takes whatever steam the plant has to spare and holds the header pressure. LOAD control: fixed kW set-point.', 'Trips: vacuum low, LO pressure low, steam pressure low, vibration. Reset the trip before a new start.'])}
  ${P('18 · Ballasting and deballasting', ['Start the treatment plant and wait for the UV intensity (about two minutes).', 'Ballasting: sea suction and discharge-to-tanks valves open, tank valves of the tanks to be filled open, start a ballast pump. All water passes filter and UV reactor.', 'Deballasting: tank suction and overboard valves open instead; the water passes the UV reactor a second time, so the plant must be running here too.', 'Fill and empty port and starboard tanks in pairs and watch heel and trim; use the fore and aft peak for trim.', 'Filter differential pressure 0.5 bar: the plant back-flushes for 30 seconds at reduced flow; reduce to one pump if it does not recover.', 'The by-pass is for emergencies only: untreated water is counted and must be entered in the ballast water record book.'])}
  ${P('19 · Bunkering', ['Before: agree quantity, grade and pumping rate with the barge, sound the tanks, plug the scuppers, check the overflow tank is empty and the high-level alarms work.', 'Connect the hose, select the grade, open the manifold valve and the valve of the first tank. Never start against closed valves.', 'Start at a low rate, check the hose and the tank being filled, then order the agreed rate.', 'Change tanks by opening the next tank BEFORE closing the full one. Fill to 90 % at most (high-level alarm at 90 %, high-high at 95 %, overflow to the overflow tank at 98 %).', 'Top off the last tank at a reduced rate, order STOP, close the manifold valve, drain and disconnect the hose.', 'A manifold pressure alarm (7 bar) means a closed valve somewhere: the relief valve is lifting to the overflow tank - stop the delivery at once.'])}
  ${P('20 · Replay for debriefing', ['REPLAY in the top bar (or on the Assessment page) freezes the exercise and shows the recording from its start.', 'Move with the time slider, the previous / next action buttons or PLAY at ¼× to 30× speed. Every page shows the plant as it was at that moment.', 'RESUME FROM HERE continues the exercise from the displayed moment - use it to let the trainee try again from the point where it went wrong.', 'SAVE writes the recording to a file that can be opened later on any station; EXIT returns to the interrupted exercise.'])}
  ${P('21 · Scrubber and SCR (emission control areas)', ['The ship burns high-sulphur fuel. At sea the exhaust passes the scrubber: open the sea suction and overboard valves, start a wash water pump, THEN select GAS THROUGH. Never send hot gas through a dry scrubber - it by-passes itself on high outlet temperature.', 'One pump meets the open-sea limit (SO2/CO2 ratio 21.7, equal to 0.50 % sulphur). In an emission control area the limit is 4.3 (0.10 %): run both pumps, or change over to distillate fuel in good time.', 'Watch the discharge: pH not below 6.5, PAH and turbidity within limits. Heavy smoke during manoeuvres shows as PAH and turbidity.', 'Brackish or harbour water: change to CLOSED LOOP - recirculation valve open, sea suction and overboard closed, alkali dosing pump running, process water pH about 7.5. The bleed-off collects in the holding tank for discharge ashore.', 'NOx Tier III: ENGAGE the SCR reactor at least 30 minutes before the area. The reactor warms up slowly; meanwhile scavenge pressure is a little lower. Start the urea dosing unit and select DOSING AUTO - dosing is released at 310 °C.', 'Ammonia slip means over-dosing or a tired catalyst: check the NOx analyser, soot-blow the reactor. Dosing below 310 °C fouls the catalyst.', 'Leaving the area: stop the dosing, by-pass the reactor, soot-blow. Stopping the engine: by-pass the scrubber, then stop the pumps.'])}
  ${P('22 · Watch-keeping: dead-man alarm and unattended machinery space', ['Alarm list page, Watch-keeping panel. Alone in the engine room: dead-man alarm ON. Reset it with the DEAD MAN button in the top bar before 30 minutes have passed; it flashes 3 minutes before the alarm.', 'Before leaving the machinery space unattended: no standing alarms, engine control on the bridge, power management and emergency generator in AUTO with a stand-by generator, a stand-by pump selected for every essential service, bilge wells empty. The panel lists what is missing.', 'Select UNATTENDED (UMS). An alarm must be acknowledged within 3 minutes, otherwise all engineers are called.', 'Acknowledging an alarm in UMS mode starts the dead-man timer: the duty engineer is alone below. Switch it off when leaving, after the fault is dealt with.'])}
  ${P('23 · Inert gas and cargo discharge', ['Electrical power first: two cargo power packs take about 500 kW. Put a second generator on the switchboard (PMS minimum 2) before the deck asks for cargo pumps.', 'Inert gas & cargo page: check the deck water seal level and its pump, start the scrubber sea water pump, a combustion air blower (two for more than 55 % capacity) and the fuel oil pump.', 'START: 40 s purge, ignition, then the generator runs to the vent. Wait until the oxygen content is steady below 5 % - gas above 5 % is vented automatically and never reaches the deck.', 'Set the capacity above the discharge rate (rule of thumb 125 %), open the deck isolating valve. The pressure controller holds about 8 kPa (800 mm water gauge) in the tanks.', 'Start the power packs when the cargo control room asks. Watch tank pressure and oxygen: low pressure alarm at 1 kPa, the cargo pumps are stopped at 0.5 kPa to keep air out of the tanks.', 'Oxygen rising: trim the fuel / air ratio towards richer, a little at a time. Too rich gives soot; at low capacity the ratio is less accurate.', 'Shut-down of the generator: find the cause (flame, sea water, gas temperature, blower, control air), RESET, start again. Meanwhile the tank pressure falls - ask the deck to reduce the rate.', 'After discharge: close the deck isolating valve, STOP (post-purge), keep the deck seal supplied at all times, stop the power packs and return to one generator.'])}
  ${P('24 · Heavy weather', ['In a seaway the propeller load changes with every wave: shaft speed, fuel index and scavenge pressure swing with a period of 7 to 11 seconds.', 'When the stern lifts the propeller comes partly out of the water and races. The governor cuts the fuel, but at full speed the overspeed shut-down (131 rpm) can be reached - a light ship in ballast races earlier.', 'Reduce the speed setting in good time, in agreement with the bridge, until the racing stays well below the overspeed limit. The ship loses speed anyway: more resistance, less thrust.', 'Watch the torque and scavenge-air limiters, the exhaust temperatures and the thrust bearing temperature.', 'Keep a stand-by generator ready and both steering pumps running; a shaft generator should not carry the switchboard alone while the propeller is racing.'])}
  ${P('25 · Low insulation: tracing an earth fault', ['The 450 V and 220 V systems are unearthed. One earth fault trips nothing - but a second fault on another phase is a short circuit through the hull. Find the first one without delay.', 'Insulation & protection page: read the monitor and the earth lamps (the lamp of the faulty phase is dim, the other two bright). A motor is connected only while it runs, so note what had just started when the alarm came.', 'Take circuits off one at a time and watch the reading: change over duplicated pumps (start the stand-by unit first, then stop the running one), stop what can be stopped, open non-essential feeders. Ask the bridge before touching navigation or steering supplies.', 'When the reading recovers the circuit is found. Leave it off, isolate and lock off, confirm with the insulation tester, report.', '220 V system: open the lighting distribution panels one at a time and close the sound ones again. A fault that comes and goes belongs to a consumer that starts and stops by itself (air compressor, hydrophore pump, refrigeration).'])}
  ${P('26 · Insulation test with the 500 V tester', ['Only on a dead, isolated circuit. Motor: stopped and ISOLATED & LOCKED OFF - it can then not start, also not as stand-by unit or in the restart sequence. Feeder: breaker open. Generator: stopped, breaker open, locked off.', 'Generator: disconnect the AVR and short-circuit the rotating diodes first (AVR DISCONNECT). The test voltage destroys electronics; a spare AVR takes half an hour to fit.', 'TEST for one minute. Sound insulation absorbs charge and the reading rises during the minute (60 s reading at least 1.3 times the 15 s reading). A low reading that does not rise means moisture, dirt or damage.', 'Insulation halves for every 10 °C: record the value with the winding temperature and compare with earlier readings at a similar temperature. Customary minimum for 450 V machines at working temperature: 1 MΩ.', 'The tester discharges the winding at the end. Reconnect the AVR, remove the lock and release the machine when the work is finished.'])}
  ${P('27 · Testing the generator protection relays', ['Insulation & protection page. Choose a stand-by set that is off the bars and rack its breaker to TEST: it cannot be connected and does not count as stand-by meanwhile. Never with only one other set available in confined waters.', 'Reverse power: inject 10 % - trip after the set time (5 s). Inject less than the setting (8 %) - no trip.', 'Overcurrent: inject 150 % and compare with the expected time of the inverse curve; 300 % for the short-time element; just below the pick-up there must be no trip. Under-voltage and under-frequency likewise.', 'A healthy relay is within about 10 % of the expected time. A relay that is slow or does not trip is a defect: report it, make the sound set first stand-by and do not run the defective set in parallel.', 'Breaker back to SERVICE, set back to AUTO. Settings are changed only on the chief engineer’s order; note the old values.'])}
  ${P('28 · Synchronising with lamps', ['If the synchroscope is defective the three synchronising lamps on the same panel show the same thing. L1 is connected to be dark at synchronism, L2 and L3 are cross-connected and equally bright at synchronism.', 'The light seems to rotate through the three lamps: the direction tells whether the incoming set is fast or slow, the speed of rotation is the frequency difference. Adjust the governor until it turns slowly.', 'Match the voltages on the voltmeters.', 'Close the breaker in the middle of the dark period of L1, with L2 and L3 equally bright. A lamp that never lights may be burnt out: see all three alight before relying on a dark one.'])}
  ${P('29 · Routine tests: alarm channels, 24 V DC supply, inert gas alarms', ['Alarm channel (Alarm list page, Watch-keeping panel): select the channel, TEST CHANNEL. The system simulates the transmitter signal; alarm, horn and group lamp must come after the delay of the channel. Slow-down and shut-down outputs are blocked during the test. In UMS mode leave the alarm unacknowledged to prove the engineer call after 3 minutes.', '24 V DC supply (Insulation & protection page): battery charger OFF for at least two minutes. Consoles and alarm system stay alive on the battery, the charger failure alarm comes, the voltage stays above 23.5 V. Charger ON again: boost charge, then float.', 'Inert gas plant, generator running: operate the test switches one at a time. High oxygen must send the gas to the vent; low and high deck pressure and deck seal level give alarms; high gas temperature and low sea water pressure shut the generator down. Reset and restart after a shut-down test.', 'Oxygen analyser: ZERO GAS (nitrogen) must read 0 %, SPAN GAS (air) 20.9 %. If the span is wrong press ADJUST with span gas flowing, then return to SAMPLE. An analyser that reads low lets gas with too much oxygen into the tanks.', 'Record every test with date and result. A test that fails is a defect to be reported, not a reason to repeat until it passes.'])}
  ${P('30 · Several screens and watch team: one plant operated together', ['Further screens of the same PC: the ⧉ button in the top bar opens another window that shows the same plant. Put the control room on one screen and the engine room mimics on another; N hides the page list. Every window operates the plant, the first window runs it.', 'Watch team over the classroom network: on the station that runs the plant open the Classroom page, enter a team code and OPEN FOR A TEAM. The other stations select that station, a role and the code and JOIN. Their own plant is kept and comes back when they leave.', 'Roles: Control room, Engine room and Switchboard operate the plant; Bridge has the navigation bridge page with telegraph, steering stand and alarm panel; Observer only watches. The event log names the station behind every action.', 'Freeze, speed, initial conditions and exercises stay with the station that runs the plant and with the instructor; malfunctions are for the instructor only. The instructor joins any plant with LIVE in the station list and works on it as if sitting there.', 'A station that loses the connection shows a waiting notice and connects again by itself; after half a minute without success it returns to its own plant. LEAVE THE TEAM does the same at any time; closing the team on the plant station sends everybody back.'])}
  ${P('31 · Bridge and engine room: telegraph, control position and wrong way', ['The bridge gives the order with the telegraph handle. In control room control the order rings until the engineers answer it by putting their lever at the same position; an order not answered within 15 s is an alarm.', 'Bridge control: the control room selects BRIDGE when the bridge asks for it (REQUEST BRIDGE CONTROL lights a request on the manoeuvring console). The engine then follows the telegraph handle directly; start, reversing and load programme are automatic.', 'The orders STAND BY, FULL AWAY and FINISHED WITH ENGINES are given on the sub-telegraph and shown below the telegraph of the control room.', 'WRONG WAY: the engine runs, or its levers are set, opposite to the order. Stop the fuel at once and correct the direction. It comes immediately after a wrong lever movement or start, and after 10 s if an order to reverse has not been followed.', 'Emergency stop, slow-down cancel and cancel limiters on the bridge panel act as in the control room. Cancelling a slow-down or the limiters is the decision of the Master: it trades the engine for the ship.', 'If the remote control fails the bridge keeps the telegraph only: the engine is manoeuvred from the local stand (procedure 13) and every order is answered there.'])}
  ${P('32 · Economical passage: speed, generators, trim and the voyage reports', ['Fuel per mile rises with the square of the speed. When the berth or the pilot is not ready, arriving early only buys time at anchor: on the page Voyage & energy efficiency enter the distance to go and the time of arrival required. It shows the speed needed, about the revolutions for it and the fuel for the rest of the passage at the present and at the required speed.', 'Reduce with the fine setting of the control console and let the load programme bring the engine down. A loaded ship needs a quarter of an hour to settle at a new speed: only then is the comparison with the clean ship valid and the predicted arrival to be trusted. Correct one revolution at a time.', 'Electricity: the shaft generator makes it from heavy fuel at the consumption of the main engine; a diesel generator burns diesel oil at 200 to 250 g/kWh. Above 80 rpm put the shaft generator on the board and leave a diesel generator stand-by in AUTO. Before the engine is slowed below that, the diesel generator must be back.', 'Steam: at sea the economiser should carry the load. If the oil-fired boiler cuts in, look for steam that is not needed (bunker tank heating long before a transfer) and for soot on the economiser. Surplus steam that goes to the dump condenser can drive the turbo generator instead.', 'Trim: every draught has a best trim. The trim table on the page shows it and what the present trim costs; correct with ballast through the treatment plant and secure the system afterwards.', 'Hull and propeller: in calm water, at steady speed and at the best trim the ship should lie on the clean-ship curve. More power for the speed together with more slip means a fouled hull; more power at the same revolutions with unchanged slip means a rough or damaged propeller.', 'Reports: the departure report at full away sets the passage counters to zero. A noon report closes a period: distance, mean speed and slip, fuel by consumer and grade, carbon dioxide, the carbon intensity of the period and the tank contents. Take one before and one after a change to see what it saved.'])}
  ${P('33 · Permit to work: isolation, repair and return to service', ['Find the defect first: a job on the wrong machine costs the time of a working party and finds nothing. The page Maintenance & running hours lists the planned jobs with the hours left and the repairs that are done on condition.', 'Keep the plant running: start the stand-by unit and see it take over before the machine to be worked on is stopped. Never stop the only running pump of a service.', 'Isolate: stop the machine and take it out of stand-by, open its isolator and lock it off (motor panel or the permit itself), shut the valves the permit names. The key of the padlock stays with the working party.', 'Work on the main engine: engine stopped on a bridge order, shaft at rest before the turning gear is engaged, main starting air valve shut. For work in the crankcase wait at least 20 minutes after stopping before a door is opened: a hot spot can ignite the oil mist when air gets in.', 'Open the permit of the job, check every condition and sign it. All conditions must stay fulfilled until the work is finished: a valve opened or an engine turned while people are working is recorded as a broken permit.', 'When the work is reported complete read what was found. Then return to service: remove the lock, open the valves, start and test the machine, select the stand-by order again, controllers back to AUTO.', 'Work at sea on the main engine costs speed and distance: use the stop for other jobs that are due, with the second working party.'])}
  ${P('34 · Water treatment and fuel cleanliness: sampling, testing, dosing', ['Boiler water once a day, before the dosing: let the sample cool, test P-alkalinity, chlorides, phosphate and the oxygen scavenger reserve and enter the results. The limits on the laboratory page are typical values for a low-pressure auxiliary boiler: on board the instructions of the chemical supplier apply.', 'Chlorides rising: salt comes in with the feed. Test the condensate; chlorides there mean sea water from the dump condenser. The salinometer of the hotwell gives the alarm, the test gives the figure.', 'Salt leaves the boiler only with the blow-down. Blow down in short periods with the water level and the feed pump in view; the feed that replaces the water must be clean. Blowing down also removes the treatment: dose afterwards.', 'Alkalinity low: corrosion. Phosphate gone: the hardness forms scale on the heating surfaces and the steam output falls until the boiler is cleaned. Both high together with high chlorides: foaming and carry-over.', 'Keep the hotwell hot (85 to 90 °C): cold feed carries several times more dissolved oxygen than the scavenger pump is set for. After a change of the steam load check the scavenger reserve and adjust the pump stroke.', 'Cooling water once a week and after every topping-up: nitrite, chlorides, pH. Make-up after a leak dilutes the inhibitor; a falling pH with a falling nitrite reserve is combustion gas in the jacket water.', 'System oil: water and insolubles with the purifier in service. Insolubles rise slowly whenever the purifier is stopped or runs cold.', 'Fuel: the shore analysis of the bunker sample arrives days after the fuel is in use. Above 15 mg/kg of aluminium + silicon at the engine the fuel pumps, rings and liners wear quickly. Sample before and after the purifiers to know what they remove: reduce the throughput, run both in parallel at 98 °C, drain the settling tank, and keep the engine on clean fuel until the service tank is fit again.'])}
  ${P('35 · Oil Record Book, Part I: what to enter and how', ['Before an operation note the ship\'s time and the soundings or counters; note them again when it is finished. The quantity is the difference, not an estimate.', 'C 11: once a week the inventory of every sludge tank (name, capacity, quantity retained). C 12: every disposal of sludge – ashore with the receipt (12.1), burned in the incinerator with the quantity and the hours of operation (12.3).', 'D: every non-automatic discharge, transfer or disposal of bilge water: quantity and tank (13), time of start and stop (14), and the method – overboard through the 15 ppm equipment with the position at start and stop (15.1), to a reception facility (15.2), to the holding tank (15.3).', 'F: any failure of the oil filtering equipment or its 15 ppm alarm: time of the failure, time made operational (or unknown), reason. No discharge overboard until it works.', 'G: an accidental or exceptional discharge: time, place or position, approximate quantity and type of oil, circumstances and what was done. H: bunkering: place, time, type and tonnes, tanks.', 'Enter each operation without delay and sign it; the master signs each completed page. Never erase: strike a wrong entry through with a single line so that it stays legible, sign it and write the correct entry below.', 'The book is evidence. A port state inspector compares it with the soundings, the sludge produced for the fuel burned (roughly 1 to 2 % of the heavy fuel), the incinerator hours and the receipts.'])}
  </div>
  <h3>Using the simulator</h3>
  <div class="card" style="line-height:1.65">
  <b>Mimics.</b> Click a pump or fan for START / STOP / STAND-BY, a valve to open or close it, a controller valve or set-point for its faceplate (AUTO / MAN, set-point, output, gain and integral time). Values with a coloured frame are in alarm.<br>
  <b>Time.</b> 1× to 60× speed in the top bar; freeze with the pause button or the space bar. Slow processes (heating fuel, raising steam, change-over) are meant to be run faster than real time.<br>
  <b>Engine log book.</b> TAKE READINGS stores a line of about 30 plant values; compare the columns for trends and export the log as CSV.<br>
  <b>Trends.</b> Any four signals over 2 minutes to 2 hours – use them for controller tuning and fault finding.<br>
  <b>Instructor station.</b> Initial conditions, snapshots, ${FAULTS.length} malfunctions with adjustable severity, weather, ice, sea temperature, sea area (emission limits), deck operation, cargo condition, cargo discharge rate and bridge orders. Exercises are started from the Session page and scored on the Assessment page (print for the debriefing).<br>
  <b>Exercise editor.</b> The instructor builds further exercises without programming: initial condition, programme of timed events (malfunctions, telegraph orders, bridge messages, environment) and objectives picked from a list of plant conditions with points and scoring rule. Saved exercises appear on the Session page and, marked ★, in the Classroom exercise list; they can be saved to a file for colleagues.<br>
  <b>Classroom network.</b> When the simulator is served with <code>node tools/serve.mjs 8080 --pin 1234</code> every browser is a station. The instructor sees all stations on the Classroom page and can send conditions, exercises, malfunctions, bridge orders and messages to selected stations, or view a trainee plant. With a PIN the Instructor station page is hidden on trainee PCs until the PIN is entered.<br>
  <b>Trainee stations.</b> Open the simulator with <code>?kiosk=1</code> at the end of the address: full screen, no instructor functions, browser short-cuts blocked. The slider next to REPLAY dims the panels for night watches.<br>
  <b>Several screens and watch team.</b> The ⧉ button opens a further window of the same plant for a second or third monitor. Over the classroom network several stations join one plant as a watch team with roles (control room, engine room, switchboard, bridge, observer) - see procedure 30. The tag next to the title shows which plant a window is showing.<br>
  <b>Navigation bridge.</b> The Navigation bridge page (Training) is the bridge end of the plant for the instructor or for the bridge station of a watch team: telegraph, bridge panel of the remote control, steering stand, orders to the engine room and the group alarm panel.<br>
  <b>Sound and zoom.</b> The loudspeaker button switches the engine-room sound on; the arrow button (or Z) fits the mimic to the window width.
  </div>
  <h3>Mathematical model</h3>
  <div class="card" style="line-height:1.65">
  <b>Integration.</b> All sub-models are advanced with a fixed 50 ms step; pressures and flows in the networks are solved quasi-statically each step, temperatures, speeds, levels and masses are integrated states.<br>
  <b>Main engine.</b> Mean-value two-stroke model: compressor map π<sub>c</sub> = 1 + (π<sub>R</sub> − 1)(n<sub>TC</sub>/n<sub>R</sub>)², turbocharger rotor J·dω/dt = (P<sub>T</sub> − P<sub>C</sub>)/ω, exhaust receiver pressure from the balance of engine through-flow (orifice equation between receivers) and choked turbine flow, scavenging purity 1 − e<sup>−kΛ</sup>, air-excess dependent combustion efficiency, dual (Seiliger) cycle indicated efficiency corrected for injection timing and fuel quality, friction mean effective pressure as a function of speed and load, cylinder energy balance giving exhaust, liner, piston-cooling and jacket heat flows.<br>
  <b>Remote control, governor and safety system.</b> Telegraph position → speed set-point with ramp (1.6 rpm/s, load-up and load-down programme above manoeuvring full, barred range 52-60 rpm passed at 6 rpm/s); start sequence with interlocks, starting air until firing speed, three attempts; PI speed governor u = K<sub>p</sub>·e + K<sub>i</sub>∫e dt limited by the scavenge-air and torque limiters; slow-down to 45 rpm after a pre-warning, shut-down on overspeed, lubricating oil and emergency stop. A failed remote control holds the last set-point. At the local stand the fuel lever acts on the fuel rack directly: no governor, no limiters, the speed follows from the torque balance.<br>
  <b>Shaft, propeller and hull.</b> I·dω/dt = Q<sub>eng</sub> − Q<sub>prop</sub> − Q<sub>fric</sub>; four-quadrant propeller with K<sub>T</sub>, K<sub>Q</sub> functions of the advance ratio J = V<sub>a</sub>/(nD); surge equation (m + m<sub>a</sub>)·dV/dt = T(1 − t) − R(V), R ∝ V² with weather, fouling, draught and ice; first-order Nomoto steering model. In a seaway thrust and torque are multiplied by a wave factor with the period of encounter (two components, 7–11 s); in heavy weather the propeller emerges when the stern lifts, earlier at light draught, and the torque falls by up to 40 % – the cause of racing.<br>
  <b>Voyage and energy efficiency.</b> Fuel is counted where it is burned (main engine blend, diesel generators, boiler, inert gas generator, incinerator, emergency generator) and reconciles with the tank contents; heated fuel expands in its tank. CO<sub>2</sub> = 3.114 t per t of heavy fuel oil and 3.206 t per t of diesel oil. EEOI = CO<sub>2</sub> / (cargo × distance); the attained carbon intensity of a tanker is AER = CO<sub>2</sub> / (deadweight × distance), compared with the required value (1 − Z) · 5247 · DWT<sup>−0.610</sup> of the year (Z = 5 % in 2023, 11 % in 2026, 21.5 % in 2030) and rated A to E at 0.82, 0.93, 1.08 and 1.28 times the required value. A real rating covers a calendar year with ballast passages and port stays; the page shows the same calculation for the passage. Hull resistance R = k·V² · (1 + weather + fouling) · draught factor · (1 + 0.02 · Δtrim²), Δtrim in metres from the best trim of the draught (limited to 15 %). The clean-ship curve is the steady state of the same hull and propeller equations for the present draught; speed loss and power excess are evaluated at steady speed (less than 0.01 kn per minute) from values smoothed over 30 s.<br>
  <b>Maintenance.</b> Every machine has a running hours counter; planned jobs fall due on the hours of their machine. A job is so many hours of work for one of the working parties and runs on a time scale chosen by the instructor (normally six times faster than real time). It needs a permit: a list of conditions tested against the plant (stopped, isolated and locked off, valves shut, shaft at rest, turning gear engaged, crankcase cooled down). A finished job removes the malfunctions it covers, completely for an overhaul and in part for cleaning in service (water washing, back-flushing); two units that share a defect each take half of it. The turning gear cannot be engaged on a turning shaft.<br>
  <b>Water treatment and fuel cleanliness.</b> Dissolved matter in the boiler follows the mass balance M·dC/dt = ṁ<sub>f</sub>·(C<sub>f</sub> − C) + ṁ<sub>s</sub>·C: salts stay behind when the water evaporates and leave only with the blow-down (up to 1.1 t/h at 7 bar). Sea water in the condensate brings 19 000 mg/kg of chloride; its hardness uses up 0.63 g of phosphate and 5.3 g of alkalinity per kg, and with the phosphate gone it forms scale that lowers the heat transfer of the boiler. Oxygen in the feed follows the hotwell temperature (9.1 mg/kg at 20 °C, 1.8 mg/kg at 88 °C); the scavenger is dosed in proportion to the feed and its reserve decays within an hour. The nitrite reserve of the cooling circuits is diluted by make-up and used up by combustion gas, which also lowers the pH. Insolubles in the system oil are a balance of the residues from the engine and the removal by the purifier. Cat fines travel with the fuel from the bunker tanks through settling tank, purifiers and service tank to the engine; the purifiers remove 70 % at full and about 90 % at the lowest throughput, less with cold oil, and above 15 mg/kg at the engine fuel pumps and liners wear (on a training time scale: hours instead of weeks). None of these values is an instrument: a laboratory test takes three minutes and has the reading error and the resolution of a shipboard test kit. The limits shown are typical values; on board the instructions of the chemical supplier and of the engine builder apply.<br>
  <b>Oil Record Book.</b> The plant keeps its own record of the operations that have to be entered: flow counters of the bilge pump, the overboard line of the 15 ppm equipment, the sludge dosing of the incinerator, the sludge pump to shore and the bunker line mark start, stop and quantity of each operation (an operation ends when nothing has flowed for two minutes); the quantity retained in the tank and the position by dead reckoning are stored with it. An entry agrees with an operation when the times are within ten minutes and the quantities within 10 % (or a small absolute amount). A separator that runs with more than 15 ppm for a minute is a failure to be entered, oil on deck an accidental discharge.<br>
  <b>Electrical plant.</b> Swing equation 2H·dn/dt = (p<sub>m</sub> − p<sub>e</sub>)/n per set, 4 % droop governors with fuel-rack lag and charge-air torque limit, AVR voltage droop for reactive load sharing, synchroscope angle θ = ∫2πΔf dt, sync-check consequences, reverse-power, over-current, under-frequency and under-voltage protection, preferential trips, PMS with load-dependent start/stop.<br>
  <b>Insulation and protection.</b> Every circuit has an insulation resistance to earth R(T) = R<sub>40</sub>·0.5<sup>(T−40)/10</sup>, with the winding temperature T from a first-order heating model; an earth fault is a resistance in parallel. The monitor of each unearthed system reads everything connected to the bars: 1/R = Σ 1/R<sub>i</sub>, a motor only while its contactor is closed. The insulation tester shows the charge absorption of a sound winding, R(t) = R·(1 − 0.45·e<sup>−t/18</sup>). Overcurrent relay: inverse-time element t = 0.44·T<sub>set</sub>/((I/I<sub>p</sub>)² − 1), integrated so that a varying current trips correctly, plus a definite short-time element; reverse power, under-voltage and under-frequency with definite times; all settings adjustable. 24 V DC: battery for 30 minutes of the control load, voltage from the state of charge, charger with boost and float current.<br>
  <b>Shaft and turbo generator.</b> Shaft generator with frequency converter: P<sub>shaft</sub> = P<sub>el</sub>/η added to the propeller torque, capacity proportional to shaft speed between 72 and 86 rpm. Condensing turbine: steam flow ṁ = ṁ<sub>idle</sub> + SSC·P<sub>el</sub> drawn from the steam header, condenser pressure from vacuum pump, sea temperature and load.<br>
  <b>Hull, ballast and bunkers.</b> Tank levels by volume balance; pump flow shared between open tanks; draught from tonnes per centimetre, trim and heel from longitudinal and transverse moments (MCT, GM); UV dose from lamp intensity and flow; bunker line pressure from the delivery rate against the open valve area.<br>
  <b>Emissions.</b> SO<sub>2</sub>/CO<sub>2</sub> ratio = 43.3 × fuel sulphur [%]; scrubber removal η = 1 − e<sup>−NTU</sup> with NTU proportional to the wash water / gas ratio and the alkalinity; discharge pH from the absorbed SO<sub>2</sub> per m³ of wash water. Specific NO<sub>x</sub> from load, scavenge temperature and combustion; SCR conversion = min(NH<sub>3</sub>/NO<sub>x</sub> dosing ratio, catalyst efficiency(T, fouling)), the surplus appears as ammonia slip; the reactor is a thermal mass before the turbine.<br>
  <b>Inert gas and cargo tanks.</b> Oxygen in the dry gas O<sub>2</sub> = 21(λ − 1)/λ with the air excess λ from the fuel / air ratio controller, its trim and the capacity; gas temperature from the sea water flow through chamber jacket and scrubbing tower. Tank pressure from the volume balance dp/dt = p<sub>0</sub>(Q<sub>gas</sub> − Q<sub>cargo</sub> − Q<sub>leak</sub> + Q<sub>P/V</sub>)/V<sub>ullage</sub>, tank oxygen from the mixing balance of delivered gas and air drawn in through the vacuum valves. Gas above 5 % oxygen goes to the vent; the cargo pumps stop at low-low tank pressure.<br>
  <b>Fluid systems.</b> Centrifugal pump curves p = p<sub>0</sub>(1 − (Q/Q<sub>max</sub>)²) intersected with quadratic system curves; heat exchangers by the ε-NTU method; PI controllers with anti-wind-up acting on three-way valves; fuel viscosity from the Walther (ASTM D341) equation; lubricating oil viscosity–temperature and filter fouling.<br>
  <b>Steam.</b> Drum mass and energy balance with saturation properties (Antoine vapour pressure, Watson latent heat), burner sequence with flame supervision, exhaust-gas economiser with soot fouling, consumers computed from heating-coil UA values.<br>
  <b>Auxiliaries.</b> Ideal-gas air receivers with compressor volumetric efficiency; vacuum evaporator fresh water generator with boiling point from shell pressure and salinity from carry-over; R134a refrigeration cycle; bilge / 15 ppm separator logic; electro-hydraulic steering gear rate limits.
  </div>
  <h3>Keyboard</h3><div class="card"><div class="kv"><span>A</span><div>Acknowledge alarms</div><span>Space</span><div>Freeze / run</div><span>Esc</span><div>Close pop-up</div><span>Z</span><div>Zoom mimic to window width / fit to window</div><span>N</span><div>Hide / show the page list (more room on a second screen)</div></div></div>`);
  return { update() {} };
}

// ============================================================ engine log book
export function logbook(host, ui) {
  const sim = ui.sim;
  const d = page(host, `<h2>Engine Log Book</h2><p class="lead">Record the plant readings at least once per watch and after every significant change. Compare lines to spot slow trends: fouling, wear, leaks.</p>
    <div class="row" style="margin-bottom:10px"><button id="take" class="on">TAKE READINGS NOW</button><button id="csv">Export CSV</button><button id="clr">Clear log</button><span class="spacer"></span><span id="n" style="color:var(--dim)"></span></div>
    <div class="card" style="padding:0;overflow:auto;max-height:calc(100vh - 220px)"><table class="tbl" id="tb"></table></div>`);
  const tb = d.querySelector('#tb');
  d.querySelector('#take').onclick = () => { sim.set('readings', withReading(sim.s), 'Engine log book: readings recorded'); ui.toast('Readings recorded'); };
  d.querySelector('#clr').onclick = () => ui.confirm('Clear all log book entries?', () => { sim.set('readings', [], 'Log book cleared'); });
  d.querySelector('#csv').onclick = () => {
    const rows = sim.s.readings || [];
    const csv = ['Parameter,Unit,' + rows.map((r) => hms(r.c)).join(',')].concat(READINGS.map((R, i) => `"${R[0]}","${R[1]}",` + rows.map((r) => r.v[i]).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'ers-engine-log.csv'; a.click();
  };
  return {
    update(s) {
      const rows = (s.readings || []).slice(-10), live = READINGS.map((R) => +R[3](s));
      d.querySelector('#n').textContent = `${(s.readings || []).length} entries (last 10 shown)`;
      setHtml(tb, `<thead><tr><th>Parameter</th><th>Unit</th>${rows.map((r) => `<th style="text-align:right">${hms(r.c)}</th>`).join('')}<th style="text-align:right;color:#7dffb0">now</th></tr></thead><tbody>` +
        READINGS.map((R, i) => `<tr><td>${R[0]}</td><td style="color:var(--dim)">${R[1]}</td>${rows.map((r, k) => { const prev = k ? rows[k - 1].v[i] : null, v = r.v[i], ch = prev !== null && Math.abs(v - prev) > Math.max(0.05 * Math.abs(prev), 10 ** -R[2] * 2); return `<td style="text-align:right${ch ? ';color:#ffd27a' : ''}">${v.toFixed(R[2])}</td>`; }).join('')}<td style="text-align:right;color:#7dffb0">${Number.isFinite(live[i]) ? live[i].toFixed(R[2]) : ''}</td></tr>`).join('') + '</tbody>');
    },
  };
}
