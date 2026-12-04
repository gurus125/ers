// Classroom page: station identity and, for the instructor, an overview of all stations on the
// network with remote control (initial conditions, exercises, malfunctions, bridge orders).
import { net } from '../net.js';
import { SCENARIOS } from '../../core/scenarios.js';
import { customList } from './editor.js';
import { FAULTS } from '../../core/faults.js';
import { TELEGRAPH } from '../../core/plant.js';
import { hms } from '../../core/util.js';
import { ICS } from './info.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function classroom(host, ui) {
  const d = document.createElement('div'); d.className = 'hpage'; host.appendChild(d);
  const groups = {}; for (const f of FAULTS) (groups[f.sys] = groups[f.sys] || []).push(f);
  d.innerHTML = `<h2>Classroom Network</h2>
    <p class="lead">When the simulator is served with <code>node tools/serve.mjs</code>, every browser on the network is a station. The instructor can watch all stations here and send them initial conditions, exercises, malfunctions and bridge orders.</p>
    <div class="card"><div class="row"><label>This station</label><input id="nm" maxlength="40" style="width:220px"><button id="setnm">RENAME</button>
      <span class="spacer"></span><span id="state" class="tag"></span></div></div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3 style="margin-top:0">Communication · ECR ⇄ bridge / instructor</h3><div class="log" id="talk" style="height:150px;overflow:auto"></div>
        <div class="row" style="margin-top:8px"><input id="say" maxlength="200" style="flex:1" placeholder="Message to the bridge / instructor"><button id="saybtn" class="on">CALL</button></div></div>
      <div class="card"><h3 style="margin-top:0">Exercise results <span id="rsrc" style="color:var(--dim);text-transform:none;letter-spacing:0;font-weight:400"></span></h3>
        <div style="max-height:150px;overflow:auto"><table class="tbl"><thead><tr><th>Date</th><th>Station</th><th>Exercise</th><th>Score</th><th>Time</th></tr></thead><tbody id="res"></tbody></table></div>
        <div class="row" style="margin-top:8px"><a id="csv" href="#" style="color:var(--accent)">Download all results (CSV)</a></div></div>
    </div>
    <div id="inst">
    <h3>Stations</h3>
    <div class="card" style="padding:0;overflow:auto"><table class="tbl"><thead><tr><th style="width:30px"><input type="checkbox" id="selall" title="Select all"></th><th>Station</th><th>Condition / exercise</th><th>Score</th><th>Time</th><th>Alarms</th><th>Order</th><th>ME rpm</th><th>Speed</th><th>Bus</th><th>Faults</th><th>Sim</th><th>Page</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>
    <h3>Send to selected stations <span id="nsel" style="color:var(--dim);text-transform:none;letter-spacing:0"></span></h3>
    <div class="grid g2">
      <div class="card">
        <div class="row"><label style="width:120px">Initial condition</label><select id="ic">${ICS.map(([f, n]) => `<option value="${f}">${esc(n)}</option>`).join('')}</select><button data-do="ic">LOAD</button></div>
        <div class="row" style="margin-top:8px"><label style="width:120px">Exercise</label><select id="sc" style="max-width:300px">${SCENARIOS.map((x) => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}${customList().map((x) => `<option value="${esc(x.id)}">★ ${esc(x.title)}</option>`).join('')}</select><button data-do="sc" class="on">START</button><button data-do="finish">FINISH</button></div>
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
    </div></div>
    <div class="card" id="off" hidden style="margin-top:14px"><b>No classroom relay found.</b><p style="margin:6px 0 0;color:var(--dim)">This copy is running from a plain web host, so each browser works on its own. To link stations, start the bundled server on one PC (<code>node tools/serve.mjs 8080</code>) and open the address it prints on every station. All other functions work without the relay.</p></div>`;
  const q = (x) => d.querySelector(x);
  q('#nm').value = net.name;
  q('#setnm').onclick = () => { net.setName(q('#nm').value.trim()); ui.toast('Station name: ' + net.name); net.beat(); };
  const fill = () => { q('#fid').innerHTML = groups[q('#fs').value].map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join(''); };
  q('#fs').onchange = fill; fill();
  q('#sev').oninput = (e) => { q('#sevv').textContent = e.target.value + ' %'; };
  q('#pin').value = net.pin;
  const sayIt = () => { const t = q('#say').value.trim(); if (!t) return; if (net.available !== true) return ui.toast('No classroom relay: messages need the bundled server', 'bad'); net.say(t).then(() => { q('#say').value = ''; ui.sim.log('ECR    ' + t, 'msg2'); lastTalk = 0; }).catch((e) => ui.toast(e.message, 'bad')); };
  q('#saybtn').onclick = sayIt; q('#say').onkeydown = (e) => { if (e.key === 'Enter') sayIt(); };
  q('#csv').onclick = (e) => { e.preventDefault(); if (net.available === true) window.open('api/results.csv?pin=' + encodeURIComponent(net.pin), '_blank'); else ui.toast('The CSV download needs the classroom server; results of this PC are listed above.'); };
  let lastTalk = 0, talkHtml = '', resHtml = '';
  const side = () => {
    const now = performance.now(); if (now - lastTalk < 3000) return; lastTalk = now;
    const showRes = (list, src) => {
      const h = list.slice().reverse().slice(0, 100).map((r) => `<tr><td>${esc(String(r.at).slice(0, 16).replace('T', ' '))}</td><td>${esc(r.name)}</td><td>${esc(r.title)}</td><td><span class="tag ${r.score >= 70 ? 'run' : 'trip'}">${r.score} %</span></td><td>${hms(r.elapsed || 0)}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:12px;color:var(--dim)">No finished exercises yet</td></tr>';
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
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.speed) return send({ type: 'speed', x: +b.dataset.speed }, `Speed ${b.dataset.speed}×`);
    if (b.dataset.tg) return send({ type: 'bridge', i: +b.dataset.tg }, `Bridge order ${TELEGRAPH[+b.dataset.tg].name}`);
    if (b.dataset.view) {
      try { const j = await net.fetchSnapshot(b.dataset.view); ui.restore(j); ui.scn.attach(); ui.toast('Showing a copy of the station\'s plant on this PC'); ui.go('overview'); } catch (er) { ui.toast(er.message, 'bad'); }
      return;
    }
    switch (b.dataset.do) {
      case 'ic': return send({ type: 'loadIC', ic: q('#ic').value }, 'Initial condition');
      case 'sc': { const id = q('#sc').value, def = customList().find((x) => x.id === id); return send(def ? { type: 'scenario', id, def } : { type: 'scenario', id }, 'Exercise start'); }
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
  q('#tb').addEventListener('change', (e) => { const id = e.target.dataset.sel; if (!id) return; if (e.target.checked) sel.add(id); else sel.delete(id); });
  q('#selall').addEventListener('change', (e) => { for (const s of net.stations) if (s.id !== net.id) { if (e.target.checked) sel.add(s.id); else sel.delete(s.id); } lastHtml = ''; });
  let lastPoll = 0, lastHtml = '', polling = false;
  const render = () => {
    const rows = net.stations.slice().sort((a, b) => a.name.localeCompare(b.name)).map((s) => {
      const m = s.summary || {}, me = s.id === net.id;
      return `<tr class="${s.online ? '' : 'al-norm'}"><td>${me ? '' : `<input type="checkbox" data-sel="${esc(s.id)}" ${sel.has(s.id) ? 'checked' : ''}>`}</td><td><b>${esc(s.name)}</b>${me ? ' <span class="tag">this PC</span>' : ''}${s.online ? '' : ' <span class="tag trip">offline</span>'}</td>
        <td>${esc(m.scn || m.ic || '')}</td><td>${m.score === null || m.score === undefined ? '' : `<span class="tag ${m.score >= 70 ? 'run' : ''}">${m.score} %${m.ended ? ' final' : ''}</span>`}</td><td>${hms(m.elapsed || 0)}</td>
        <td>${m.alarms ? `<span class="tag ${m.unack ? 'trip' : 'stby'}">${m.alarms}${m.unack ? ' (' + m.unack + ' new)' : ''}</span>` : '0'}</td><td>${esc(m.order || '')}</td>
        <td>${m.rpm ?? ''}${m.sd ? ' <span class="tag trip">SHD</span>' : m.sld ? ' <span class="tag stby">SLD</span>' : ''}</td><td>${m.kn ?? ''} kn</td>
        <td>${m.bus < 0 ? '<span class="tag trip">BLACK-OUT</span>' : `${m.gens} gen · ${m.bus} kW`}</td><td>${m.faults || 0}</td><td>${m.frozen ? '<span class="tag stby">frozen</span>' : (m.speed || 1) + '×'}</td><td>${esc(m.page || '')}</td>
        <td>${me || !s.online ? '' : `<button data-view="${esc(s.id)}" title="Copy this station's plant to this PC to look at it">VIEW</button>`}</td></tr>`;
    }).join('') || '<tr><td colspan="14" style="padding:16px;color:var(--dim)">No stations yet</td></tr>';
    if (rows !== lastHtml && !d.querySelector('#tb input:focus')) { q('#tb').innerHTML = rows; lastHtml = rows; }
    q('#nsel').textContent = `(${targets().length} selected)`;
  };
  return {
    update() {
      side();
      const st = q('#state');
      st.textContent = net.available ? `connected · ${net.stations.filter((s) => s.online).length} station(s) online` : net.available === false ? 'stand-alone (no relay)' : 'looking for relay…';
      st.className = 'tag ' + (net.available ? 'run' : '');
      q('#inst').hidden = net.available === false; q('#off').hidden = net.available !== false;
      const now = performance.now();
      if (net.available && now - lastPoll > 2000 && !polling) { lastPoll = now; polling = true; net.list().then(render).catch(() => {}).finally(() => { polling = false; }); }
      else if (net.available) render();
    },
  };
}
