// Classroom page: station identity and, for the instructor, an overview of all stations on the
// network with remote control (initial conditions, exercises, malfunctions, bridge orders).
import { net } from '../net.js';
import { link, ROLES } from '../link.js';
import { SCENARIOS } from '../../core/scenarios.js';
import { customList, keepExercise } from './editor.js';
import { drill } from '../../core/drill.js';
import { signText } from '../../core/signs.js';
import { foundBy } from '../../models/senses.js';
import { MAINT_JOBS } from '../../models/maint.js';
import { FAULTS, FAULT_BY_ID } from '../../core/faults.js';
import { SHIPS, icShip, shipOf } from '../../core/ships.js';
import { TELEGRAPH } from '../../core/plant.js';
import { hms } from '../../core/util.js';
import { icOptions, drillRow, bindDrill } from './info.js';
import { openKept, replayKept } from './debrief.js';
import { resultKey } from '../../core/training.js';
import { arrange, CARE, COLUMNS, DOWN, GROUPS, span, stationRow } from '../stations.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const VIEW = { key: 'name', dir: 1, only: 'all', find: '' };              // what the instructor has chosen for the table, kept while the page is left
export function classroom(host, ui) {
  const d = document.createElement('div'); d.className = 'hpage'; host.appendChild(d);
  const groups = {}; for (const f of FAULTS) (groups[f.sys] = groups[f.sys] || []).push(f);
  d.innerHTML = `<h2>Classroom Network</h2>
    <p class="lead">When the simulator is served with <code>node tools/serve.mjs</code>, every browser on the network is a station. The instructor can watch all stations here and send them initial conditions, exercises, malfunctions and bridge orders.</p>
    <div class="card"><div class="row"><label>This station</label><input id="nm" maxlength="40" style="width:220px"><button id="setnm">RENAME</button>
      <span class="spacer"></span><span id="state" class="tag"></span></div></div>
    <div class="card" id="team" style="margin-top:14px"><h3 style="margin-top:0">Watch team · one plant, several stations</h3>
      <p style="margin:0 0 10px;color:var(--dim)">A team works on <b>one</b> plant from several PCs: control room, engine room, switchboard, bridge. The plant runs on the station that opens the team; the other stations join it with the team code. Every action is recorded in one event log with the station that gave it.</p>
      <div id="tHost">
        <div class="row"><label style="width:150px">Plant of this station</label><input id="tcode" maxlength="12" style="width:110px" placeholder="team code"><button id="topen" class="on">OPEN FOR A TEAM</button><button id="tclose">CLOSE</button><span id="tstate" class="tag"></span></div>
        <div id="tmem" style="margin-top:8px"></div>
        <div class="row" style="margin-top:12px"><label style="width:150px">Join another plant</label><select id="thost" style="min-width:180px"></select><select id="trole">${ROLES.map((r) => `<option>${r}</option>`).join('')}</select><input id="tjc" maxlength="12" style="width:110px" placeholder="team code"><button id="tjoin" class="green">JOIN</button></div>
      </div>
      <div id="tMember" hidden><div class="row"><span>This station works on the plant of <b id="tof"></b> as <b id="tas"></b>.</span><span class="spacer"></span><button id="tleave" class="amber">LEAVE THE TEAM</button></div></div>
      <div class="row" style="margin-top:12px"><label style="width:150px">Screens of this station</label><button id="tscr">OPEN A FURTHER WINDOW</button><span style="color:var(--dim);font-size:12px">for a second or third monitor: every window shows any page of the same plant (also with the ⧉ button in the top bar)</span></div>
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3 style="margin-top:0">Communication · ECR ⇄ bridge / instructor</h3><div class="log" id="talk" style="height:150px;overflow:auto"></div>
        <div class="row" style="margin-top:8px"><input id="say" maxlength="200" style="flex:1" placeholder="Message to the bridge / instructor"><button id="saybtn" class="on">CALL</button></div>
        <p style="margin:10px 0 0;color:var(--dim);font-size:12.5px">Within a watch team people speak to each other: ☎ in the top bar, or key T, calls the bridge, the engine room or the control room, and the one who is called answers. The instructor who has joined with LIVE can call, answer and listen; both are told when somebody listens. The browser gives the microphone only on the server itself or over https: start the server with <code>--https</code>. What is said is not recorded. <a href="#comms" style="color:var(--accent)">Internal communication</a></p></div>
      <div class="card"><h3 style="margin-top:0">Exercise results <span id="rsrc" style="color:var(--dim);text-transform:none;letter-spacing:0;font-weight:400"></span></h3>
        <div style="max-height:150px;overflow:auto"><table class="tbl"><thead><tr><th>Date</th><th>Station · people</th><th>Exercise</th><th>Score</th><th>Time</th><th title="Number of alarms, and the time within which half of them were acknowledged">Alarms</th><th></th></tr></thead><tbody id="res"></tbody></table></div>
        <div class="row" style="margin-top:8px"><a id="csv" href="#" style="color:var(--accent)">Download all results (CSV)</a><span class="spacer"></span><a id="toprog" href="#" style="color:var(--accent)">Programmes, progress and records</a></div></div>
    </div>
    <div id="inst">
    <div class="row sthead"><h3>Stations</h3><span id="grp" class="stgrp"></span><span class="spacer"></span><input id="find" type="search" maxlength="60" placeholder="station, person or exercise" aria-label="Find a station, a person or an exercise" style="width:210px"></div>
    <div class="card sttab"><table class="tbl stations"><thead><tr><th style="width:30px"><input type="checkbox" id="selall" title="Select all stations shown"></th>${COLUMNS.map(([k, t]) => `<th data-col="${k}"><button data-sort="${k}" title="Sort by this column">${t}</button></th>`).join('')}<th></th></tr></thead><tbody id="tb"></tbody></table></div>
    <h3>Send to selected stations <span id="nsel" style="color:var(--dim);text-transform:none;letter-spacing:0"></span></h3>
    <div class="grid g2">
      <div class="card">
        <div class="row"><label style="width:120px">Initial condition</label><select id="ic">${icOptions()}</select><button data-do="ic">LOAD</button></div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Exercise</label><select id="sc" style="max-width:300px">${SCENARIOS.map((x) => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}${customList().map((x) => `<option value="${esc(x.id)}">★ ${esc(x.title)}</option>`).join('')}</select><button data-do="sc" class="on">START</button><button data-do="sca" title="without hints, guided procedures and help; the result is marked as an assessment">AS ASSESSMENT</button><button data-do="finish">FINISH</button></div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Simulation</label><button data-do="freeze">FREEZE</button><button data-do="run">RUN</button>${[1, 2, 5, 10, 30, 60].map((x) => `<button data-speed="${x}">${x}×</button>`).join('')}</div>
        <div class="row" style="margin-top:8px"><label style="width:120px">My plant state</label><button data-do="push">SEND MY CURRENT STATE</button><span style="color:var(--dim);font-size:12px">all selected stations continue from the plant shown on this PC</span></div>
      </div>
      <div class="card">
        <div class="row"><label style="width:120px">Malfunction</label><select id="fs">${Object.keys(groups).map((g) => `<option>${esc(g)}</option>`).join('')}</select><select id="fid" style="max-width:260px"></select></div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Severity</label><input type="range" id="sev" min="10" max="100" step="10" value="60"><b id="sevv">60 %</b><select id="dly"><option value="0">now</option><option value="120">in 2 min</option><option value="300">in 5 min</option><option value="600">in 10 min</option><option value="1200">in 20 min</option></select><button data-do="fault" class="red">INJECT</button><button data-do="unfault">REMOVE</button><button data-do="clear">CLEAR ALL</button></div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Bridge telegraph</label>${TELEGRAPH.map((t, i) => `<button data-tg="${i}">${t.short}</button>`).join('')}</div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Bridge message</label><input id="msg" maxlength="200" style="flex:1" placeholder="Text shown on the stations"><button data-do="msg">SEND</button></div>
        <div class="row" style="margin-top:8px" id="pinrow"><label style="width:120px">Instructor PIN</label><input id="pin" type="password" style="width:120px"><button data-do="pin">SET</button><span style="color:var(--dim);font-size:12px">only needed when the server was started with --pin</span></div>
      </div>
    </div>
    <div class="card" id="wd" style="margin-top:14px"><h3 style="margin-top:0">Watch drill for the selected stations</h3>
      <p style="margin:0 0 8px;color:var(--dim)">A quiet watch with hidden malfunctions. All stations with the same number have the same drill; with EACH ANOTHER NUMBER nobody can look at the neighbour. Rounds through the engine room are offered on ${SHIPS.ls.name}.</p>
      ${drillRow('<button data-wd="each">EACH ANOTHER NUMBER</button><label><input type="checkbox" data-wd="as"> as an assessment</label><span class="spacer"></span><button data-wd="show">SHOW THE SOLUTION</button><button data-wd="edit" title="Keeps the drill as an exercise of this PC and opens the exercise editor">TO THE EDITOR</button>', shipOf(ui.sim.s))}
      <div data-wd="sol" style="margin-top:8px"></div></div></div>
    <div class="card" id="off" hidden style="margin-top:14px"><b>No classroom relay found.</b><p style="margin:6px 0 0;color:var(--dim)">This copy is running from a plain web host, so each browser works on its own. To link stations, start the bundled server on one PC (<code>node tools/serve.mjs 8080</code>) and open the address it prints on every station. All other functions work without the relay.</p></div>`;
  const q = (x) => d.querySelector(x);
  q('#nm').value = net.name;
  q('#setnm').onclick = () => { net.setName(q('#nm').value.trim()); ui.toast('Station name: ' + net.name); net.beat(); };
  // ---------------- watch team ----------------
  q('#tcode').value = link.team.code || String(1000 + Math.floor(Math.random() * 9000));
  const needRelay = () => { if (net.available === true) return false; ui.toast('A watch team on several PCs needs the bundled server (node tools/serve.mjs). Further windows of this PC work without it.', 'bad'); return true; };
  q('#topen').onclick = () => { if (needRelay()) return; const c = q('#tcode').value.replace(/[^A-Za-z0-9]/g, ''); if (c.length < 3) return ui.toast('Choose a team code of at least 3 letters or digits', 'bad'); link.setCode(c); q('#tcode').value = c; ui.sim.log('ACTION Plant opened for a watch team', 'action'); };
  q('#tclose').onclick = () => { link.setCode(''); ui.sim.log('ACTION Watch team closed', 'action'); };
  q('#tjoin').onclick = () => { if (needRelay()) return; const h = q('#thost').value; if (!h) return ui.toast('No station has opened its plant for a team', 'bad'); link.join(h, { code: q('#tjc').value.trim() }, q('#trole').value).catch((e) => ui.toast(e.message, 'bad')); };
  q('#tleave').onclick = () => link.leave();
  q('#tscr').onclick = () => link.openScreen('overview');
  q('#tmem').addEventListener('click', (e) => { const b = e.target.closest('[data-kick]'); if (b) link.kick(b.dataset.kick).catch((er) => ui.toast(er.message, 'bad')); });
  let teamHtml = '', hostHtml = '';
  const teamUpdate = () => {
    const mem = link.role === 'member';
    q('#tHost').hidden = mem; q('#tMember').hidden = !mem;
    if (mem) { q('#tof').textContent = link.hostName; q('#tas').textContent = link.myRole + (link.inst ? ' (instructor)' : ''); return; }
    const t = link.team, st = q('#tstate');
    st.textContent = t.code ? `open · code ${t.code} · ${t.n} station${t.n === 1 ? '' : 's'} joined` : t.n ? `${t.n} instructor station${t.n === 1 ? '' : 's'} watching` : 'not shared'; st.className = 'tag ' + (t.code ? 'run' : t.n ? 'stby' : '');
    q('#topen').classList.toggle('on', !t.code);
    const h = t.members.length ? `<table class="tbl"><thead><tr><th>Station</th><th>Role</th><th></th></tr></thead><tbody>${t.members.map((m) => `<tr><td><b>${esc(m.name)}</b></td><td>${esc(m.role)}${m.inst ? ' <span class="tag">instructor</span>' : ''}</td><td><button data-kick="${esc(m.id)}">REMOVE</button></td></tr>`).join('')}</tbody></table>` : '';
    if (h !== teamHtml) { q('#tmem').innerHTML = h; teamHtml = h; }
    const o = net.stations.filter((s) => s.team && s.online && s.id !== net.id).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('') || '<option value="">no team open</option>';
    if (o !== hostHtml && document.activeElement !== q('#thost')) { q('#thost').innerHTML = o; hostHtml = o; }
  };
  const fill = () => { q('#fid').innerHTML = groups[q('#fs').value].map((f) => `<option value="${f.id}">${esc(f.name)}${f.ship ? ` (${SHIPS[f.ship].short.toLowerCase()})` : ''}</option>`).join(''); };
  q('#fs').onchange = fill; fill();
  q('#sev').oninput = (e) => { q('#sevv').textContent = e.target.value + ' %'; };
  q('#pin').value = net.pin;
  const sayIt = () => { const t = q('#say').value.trim(); if (!t) return; if (net.available !== true) return ui.toast('No classroom relay: messages need the bundled server', 'bad'); net.say(t).then(() => { q('#say').value = ''; ui.sim.log('ECR    ' + t, 'msg2'); lastTalk = 0; }).catch((e) => ui.toast(e.message, 'bad')); };
  q('#saybtn').onclick = sayIt; q('#say').onkeydown = (e) => { if (e.key === 'Enter') sayIt(); };
  let kept = []; q('#res').addEventListener('click', (e) => { const b = e.target.closest('[data-course],[data-rec]'), r = b && kept.find((x) => resultKey(x) === (b.dataset.course || b.dataset.rec)); if (r && b.dataset.rec) replayKept(ui, r, { page: 'overview' }); else if (r) openKept(ui, r); });
  q('#toprog').onclick = (e) => { e.preventDefault(); ui.go('training'); };
  q('#csv').onclick = async (e) => {
    e.preventDefault(); if (net.available !== true) return ui.toast('The CSV download needs the classroom server; results of this PC are listed above.');
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(await net.csv()); a.download = 'ers-results.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } catch (er) { ui.toast(er.message, 'bad'); }
    return undefined;
  };
  let lastTalk = 0, talkHtml = '', resHtml = '';
  const side = () => {
    const now = performance.now(); if (now - lastTalk < 3000) return; lastTalk = now;
    const showRes = (list, src) => {
      kept = list;
      const h = list.slice().reverse().slice(0, 100).map((r) => `<tr><td>${esc(String(r.at).slice(0, 16).replace('T', ' '))}</td><td>${esc(r.name)}${(r.who || []).length ? `<br><small style="color:var(--dim)">${esc(r.who.map((w) => w.name).join(', '))}</small>` : ''}</td><td>${esc(r.title)}${r.mode === 'assess' ? ' <span class="tag stby">assessment</span>' : ''}${r.left ? ' <span class="tag trip">left before the end</span>' : ''}</td><td>${r.kind === 'guide' ? '<span class="tag">carried out</span>' : `<span class="tag ${r.score >= 70 ? 'run' : 'trip'}">${r.score} %</span>`}</td><td>${hms(r.elapsed || 0)}</td><td>${r.al ? `${r.al.n}${r.al.ack ? `, ${r.al.med} s` : ''}` : '–'}</td><td style="white-space:nowrap">${r.course ? `<button class="sm" data-course="${esc(resultKey(r))}" title="Time axis, alarms and answers of this exercise">COURSE</button>` : ''}${r.rec ? ` <button class="sm" data-rec="${esc(resultKey(r))}" title="The whole exercise again on this PC, with every page and at any speed">REPLAY</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" style="padding:12px;color:var(--dim)">No finished exercises yet</td></tr>';
      if (h !== resHtml) { q('#res').innerHTML = h; resHtml = h; } q('#rsrc').textContent = src;
    };
    if (net.available === true) {
      net.talk().then((list) => { const h = list.map((m) => `<div class="${m.from === 'instructor' ? 'bridge' : ''}">${esc(new Date(m.t).toLocaleTimeString())}  <b>${esc(m.name)}</b>${m.from === 'instructor' ? ' → ' + esc(m.to) : ''}: ${esc(m.text)}</div>`).join('') || '<div style="color:var(--dim)">No messages</div>'; if (h !== talkHtml) { q('#talk').innerHTML = h; talkHtml = h; q('#talk').scrollTop = 1e6; } }).catch(() => {});
      if (!net.locked()) net.results().then((l) => showRes(l, '· all stations (server)')).catch(() => showRes(net.localResults(), '· this PC')); else showRes(net.localResults(), '· this PC');
    } else showRes(net.localResults(), '· this PC');
  };
  const sel = new Set();
  const targets = () => [...sel].filter((id) => net.stations.some((s) => s.id === id));
  const send = async (cmd, what) => {
    const to = targets(); if (!to.length) return ui.toast('Select at least one station in the table', 'bad');
    try { const n = await net.send(to, cmd); ui.toast(`${what} → ${n} station${n === 1 ? '' : 's'}`); ui.sim.log(`INSTR  Classroom: ${what} sent to ${n} station(s)`, 'instr'); } catch (e) { ui.toast(e.message, 'bad'); }
  };
  // ---------------- watch drills ----------------
  const wd = bindDrill(q('#wd')), W = (k) => q(`#wd [data-wd="${k}"]`), def = (o) => { try { return drill({ ...wd(), ...o }); } catch (er) { ui.toast('No drill: ' + er.message, 'bad'); return null; } };
  const cmd = (x) => ({ type: 'scenario', id: x.id, def: x, ...(W('as').checked ? { opt: { mode: 'assess' } } : {}) });
  W('go').onclick = () => { const x = def(); if (x) send(cmd(x), `Watch drill No. ${x.drill.n}`); };
  W('each').onclick = async () => {
    const to = targets(); if (!to.length) return ui.toast('Select at least one station in the table', 'bad'); const n0 = wd().n, l = [];
    try { for (const [i, id] of to.entries()) { const x = def({ n: n0 + i }); if (!x) return undefined; await net.send([id], cmd(x)); l.push(`${(net.stations.find((s) => s.id === id) || { name: id }).name}: No. ${x.drill.n}`); } ui.toast(`Watch drills started: ${l.join(', ')}`); ui.sim.log(`INSTR  Classroom: watch drills sent, ${l.join(', ')}`, 'instr'); } catch (er) { ui.toast(er.message, 'bad'); }
    return undefined;
  };
  const closed = () => { if (!net.locked()) return false; ui.toast('The solution is open to the instructor only: enter the PIN first', 'bad'); return true; };
  W('show').onclick = () => {
    if (closed()) return;
    if (W('sol').innerHTML) { W('sol').innerHTML = ''; return; } const x = def(); if (!x) return;
    const rep = (id) => x.tasks.some((k) => k.cond === 'cured' && k.v === id) ? (MAINT_JOBS.find((j) => j.fix.includes(id)) || {}).name || '' : 'not while the ship goes on';
    W('sol').innerHTML = `<table class="tbl"><thead><tr><th>Set at</th><th>Malfunction</th><th>What the trainee sees when nothing is done</th><th>Repair</th></tr></thead><tbody>${x.events.map((ev) => `<tr><td>${hms(ev.at)}</td><td>${esc(FAULT_BY_ID[ev.id].sys)}: ${esc(FAULT_BY_ID[ev.id].name)}</td><td>${esc(signText(ev.id, x.ic))}${foundBy(ev.id) && icShip(x.ic) === 'ls' ? `<div>${esc(`On the round: ${foundBy(ev.id)}`)}</div>` : ''}<div style="color:var(--dim);font-size:12px">${esc(FAULT_BY_ID[ev.id].hint)}</div></td><td>${esc(rep(ev.id))}</td></tr>`).join('')}</tbody></table>`;
  };
  for (const k of ['level', 'field', 'ic', 'n', 'new']) W(k).addEventListener(k === 'new' ? 'click' : 'change', () => { W('sol').innerHTML = ''; });
  W('edit').onclick = () => { if (closed()) return; const x = def(); if (!x) return; if (keepExercise(x)) { ui.toast('Kept as an exercise of this PC: ' + x.title); ui.go('editor'); } else ui.toast('This browser does not allow storage', 'bad'); };
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.dataset.wd) return;
    if (b.dataset.sort) { const k = b.dataset.sort; if (VIEW.key === k) VIEW.dir = -VIEW.dir; else Object.assign(VIEW, { key: k, dir: DOWN.has(k) ? -1 : 1 }); return render(); }
    if (b.dataset.only) { VIEW.only = b.dataset.only; if (VIEW.only === 'care') Object.assign(VIEW, { key: 'care', dir: -1 }); else if (VIEW.key === 'care') Object.assign(VIEW, { key: 'name', dir: 1 }); return render(); }
    if (b.dataset.speed) return send({ type: 'speed', x: +b.dataset.speed }, `Speed ${b.dataset.speed}×`);
    if (b.dataset.tg) return send({ type: 'bridge', i: +b.dataset.tg }, `Bridge order ${TELEGRAPH[+b.dataset.tg].name}`);
    if (b.dataset.live) { link.join(b.dataset.live, {}, 'Instructor').catch((er) => ui.toast(er.message, 'bad')); return; }
    if (b.dataset.back) { const s = net.stations.find((x) => x.id === b.dataset.back); b.disabled = true; try { await ui.openRecording({ station: b.dataset.back, key: 'now' }, { label: `${s ? s.name : 'station'} · until now`, page: 'overview' }); } finally { b.disabled = false; } return; }
    if (b.dataset.view) {
      try { const j = JSON.parse(await net.fetchSnapshot(b.dataset.view)); if (j.scn) j.scn.copy = 1; ui.restore(JSON.stringify(j)); ui.toast('Showing a copy of the station\'s plant on this PC'); ui.go('overview'); } catch (er) { ui.toast(er.message, 'bad'); }
      return;
    }
    switch (b.dataset.do) {
      case 'ic': return send({ type: 'loadIC', ic: q('#ic').value }, 'Initial condition');
      case 'sc': case 'sca': { const id = q('#sc').value, def = customList().find((x) => x.id === id), as = b.dataset.do === 'sca'; return send({ type: 'scenario', id, ...(def ? { def } : {}), ...(as ? { opt: { mode: 'assess' } } : {}) }, as ? 'Assessment start' : 'Exercise start'); }
      case 'finish': return send({ type: 'finish' }, 'Finish exercise');
      case 'freeze': return send({ type: 'freeze', on: 1 }, 'Freeze');
      case 'run': return send({ type: 'freeze', on: 0 }, 'Run');
      case 'push': return send({ type: 'restore', json: ui.sim.snapshot() }, 'Plant state');
      case 'fault': return send({ type: 'fault', id: q('#fid').value, sev: +q('#sev').value / 100, delay: +q('#dly').value }, 'Malfunction');
      case 'unfault': return send({ type: 'fault', id: q('#fid').value, sev: 0 }, 'Malfunction removal');
      case 'clear': return send({ type: 'clearFaults' }, 'Clear malfunctions');
      case 'msg': if (q('#msg').value.trim()) { await send({ type: 'msg', text: q('#msg').value.trim() }, 'Message'); q('#msg').value = ''; } return;
      case 'pin': net.setPin(q('#pin').value).then((ok) => ui.toast(ok ? 'Instructor PIN accepted – this is an instructor station' : 'Wrong instructor PIN', ok ? '' : 'bad')); return;
      default: return;
    }
  });
  q('#tb').addEventListener('change', (e) => { const id = e.target.dataset.sel; if (!id) return; if (e.target.checked) sel.add(id); else sel.delete(id); render(); });
  q('#selall').addEventListener('change', (e) => { for (const s of arrange(net.stations, VIEW, net.id)) if (s.id !== net.id) { if (e.target.checked) sel.add(s.id); else sel.delete(s.id); } render(); });
  q('#find').value = VIEW.find; q('#find').oninput = () => { VIEW.find = q('#find').value; render(); };
  let lastPoll = 0, lastHtml = '', polling = false, groupHtml = '';
  const render = () => {
    const all = net.stations, list = arrange(all, VIEW, net.id), others = all.filter((s) => s.id !== net.id);
    const rows = list.map((s) => stationRow(s, { me: s.id === net.id, picked: sel.has(s.id) })).join('') || `<tr><td colspan="${COLUMNS.length + 2}" style="padding:16px;color:var(--dim)">${others.length ? 'No station of this kind' : 'No stations yet'}</td></tr>`;
    if (rows !== lastHtml) {                                       // the field that has the keyboard keeps it when the rows are drawn anew
      const f = q('#tb').contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null; q('#tb').innerHTML = rows; lastHtml = rows;
      if (f) { const n = [...q('#tb').querySelectorAll(`[data-${f[0]}]`)].find((x) => x.dataset[f[0]] === f[1]); if (n) n.focus({ preventScroll: true }); }
    }
    const h = Object.entries(GROUPS).map(([k, [t, is]]) => { const n = others.filter(is).length; return `<button class="sm ${VIEW.only === k ? 'on' : k === 'care' && n ? 'amber on' : ''}" data-only="${k}" ${k === 'care' ? `title="Black-out, engine shut down, an alarm not acknowledged for ${span(CARE.ack)}, no action for ${span(CARE.idle)}, no contact (simulated time)"` : ''}>${t} ${n}</button>`; }).join('');
    if (h !== groupHtml) { q('#grp').innerHTML = h; groupHtml = h; }
    d.querySelectorAll('[data-col]').forEach((th) => { const on = th.dataset.col === VIEW.key; th.setAttribute('aria-sort', on ? (VIEW.dir > 0 ? 'ascending' : 'descending') : 'none'); });
    const shown = list.filter((s) => s.id !== net.id), n = shown.filter((s) => sel.has(s.id)).length, box = q('#selall'); box.checked = n > 0 && n === shown.length; box.indeterminate = n > 0 && n < shown.length;
    const t = targets(), away = t.filter((id) => !shown.some((s) => s.id === id)).length; q('#nsel').textContent = `(${t.length} selected${away ? `, ${away} of them not shown above` : ''})`;
  };
  let top = false;
  return {
    update() {
      side(); teamUpdate();
      const st = q('#state');
      st.textContent = net.available ? `connected · ${net.stations.filter((s) => s.online).length} station(s) online` : net.available === false ? 'stand-alone (no relay)' : 'looking for relay…';
      st.className = 'tag ' + (net.available ? 'run' : '');
      q('#inst').hidden = net.available === false; q('#off').hidden = net.available !== false;
      const first = net.available === true && net.pinRequired && net.authed; if (first !== top) { top = first; if (first) d.insertBefore(q('#inst'), q('#team')); else d.insertBefore(q('#inst'), q('#off')); }        // on the PC of an instructor the class comes first
      const now = performance.now();
      if (net.available && now - lastPoll > 2000 && !polling) { lastPoll = now; polling = true; net.list().then(render).catch(() => {}).finally(() => { polling = false; }); }
      else if (net.available) render();
    },
  };
}
