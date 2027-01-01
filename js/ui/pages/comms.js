// Internal communication: the stations and their three lines, the conversation, the noise of the spaces and what is understood in it,
// public address, the tests of the lines before departure and arrival, the reports that are owed, the log of the calls.
import { CM, LINES, PA, STN, STN_BY_ID, TESTS, ZONES, lineFault, linkOf, paReach, reportsOwed, testState } from '../../models/comms.js';
import { DEV, GRADES, SPACES, dBA, gradeOf, hoursAt, noiseAt, sourcesOf, spaceName, zoneOf, muffled } from '../../models/noise.js';
import { fmt, hms } from '../../core/util.js';
import { other, phraseOptions, tel } from '../tel.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GC = ['', 'trip', 'trip', 'stby', 'run', 'run'], grade = (x) => { const g = gradeOf(x); return `<span class="tag ${GC[g]}">${g} ${GRADES[g]}</span>`; };
const span = (h) => (h >= 24 ? 'all day' : h >= 1 ? `${h.toFixed(1)} h` : h * 60 >= 1 ? `${Math.round(h * 60)} min` : 'under a minute');

export function comms(host, ui) {
  const { sim, scn } = ui, d = document.createElement('div'); d.className = 'hpage';
  d.innerHTML = `<h2>Internal Communication</h2><p class="lead">Three lines that do not depend on each other: the telephone exchange with its battery, the sound-powered line that needs no supply at all, the talk-back on 24 volts. The noise of the running machinery decides what is heard and understood. The bridge and the chief engineer answer from what the plant really does.</p>
    <div class="grid" style="grid-template-columns:minmax(380px,1.05fr) minmax(380px,1.2fr) minmax(360px,1fr);align-items:start">
      <div class="card"><h3 style="margin-top:0">Stations</h3><div class="row"><label>You are at the</label><select id="cPlace">${STN.filter((q) => q.sp || q.er || q.id === 'ecr' || q.id === 'ccr').map((q) => `<option value="${q.id}">${esc(q.name)}</option>`).join('')}</select></div>
        <table class="tbl" style="margin-top:8px"><thead><tr><th>No.</th><th>Station</th><th>Telephone</th><th>Sound-pow.</th><th>Talk-back</th></tr></thead><tbody id="cStn"></tbody></table>
        <div id="cLine" style="margin-top:8px;font-size:12.5px;color:var(--dim)"></div><div class="row" style="margin-top:8px"><button id="cAmp">AMPLIFIER</button><button id="cAuto">PEOPLE OF THE SIMULATOR</button></div></div>
      <div class="card"><h3 style="margin-top:0">Conversation</h3><div id="cHead" style="min-height:22px"></div><div class="log" id="cTr" style="height:190px;overflow:auto;margin:6px 0"></div><div id="cSay"></div>
        <h3>Message over the talk-back</h3><div id="cMsg" style="min-height:22px"></div></div>
      <div class="card"><h3 style="margin-top:0">Noise in the spaces</h3><table class="tbl"><thead><tr><th>Space</th><th>dB(A)</th><th>Limit</th><th>Without muffs</th></tr></thead><tbody id="cNoise"></tbody></table><div id="cWhat" style="margin-top:8px;font-size:12.5px;color:var(--dim)"></div></div>
      <div class="card"><h3 style="margin-top:0">Public address</h3><div class="row"><select id="cZone">${ZONES.map((z) => `<option value="${z.id}">${z.name}</option>`).join('')}</select><select id="cPa" style="flex:1">${Object.entries(PA).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join('')}</select><button id="cSpeak" class="on">SPEAK</button></div><div id="cPaX" style="margin:8px 0;font-size:13px"></div>
        <table class="tbl"><thead><tr><th>Space</th><th>Voice</th><th>Noise</th><th>Heard</th></tr></thead><tbody id="cReach"></tbody></table></div>
      <div class="card"><h3 style="margin-top:0">Tests before departure and arrival</h3><p style="margin:0 0 8px;color:var(--dim);font-size:12.5px">All internal control communications within 12 hours before getting under way or entering port (33 CFR 164.25). Call the station and ask "How do you read me?".</p>
        <table class="tbl"><thead><tr><th>Station</th><th>Telephone</th><th>Sound-pow.</th><th>Talk-back</th></tr></thead><tbody id="cTest"></tbody></table>
        <h3>Sound-powered line: switches in the control room</h3><div class="row" id="cIso"></div></div>
      <div class="card"><h3 style="margin-top:0">Who has been told</h3><div id="cOwed"></div><h3>Calls</h3><div class="log" id="cLog" style="max-height:230px;overflow:auto"></div></div>
    </div>`;
  host.appendChild(d);
  const q = (x) => d.querySelector(x), set = (id, h) => { const e = q(id); if (e._h !== h) { e.innerHTML = h; e._h = h; } }; let tick = 0, sayKey = '';
  q('#cPlace').value = tel.here(); q('#cPlace').onchange = (e) => { tel.setPlace(e.target.value); sayKey = ''; };
  q('#cAmp').onclick = () => tel.com('amp'); q('#cAuto').onclick = () => tel.com('auto'); q('#cSpeak').onclick = () => tel.com('pa', { zone: q('#cZone').value, k: q('#cPa').value });
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dial],[data-c],[data-iso]'); if (!b) return; const s = sim.s, c = tel.mine(s);
    if (b.dataset.dial) { const [to, line] = b.dataset.dial.split(':'); tel.com('dial', { to, line }); } else if (b.dataset.iso) tel.com('iso', { to: b.dataset.iso });
    else if (b.dataset.c === 'take') tel.com('take', { id: +b.dataset.id }); else if (b.dataset.c === 'ack') tel.com('ack'); else if (c && b.dataset.c === 'end') tel.com('end', { id: c.id });
    else if (c && b.dataset.c === 'say') { const [k, arg] = q('#cPhr').value.split(':'); tel.com('say', { id: c.id, k, arg }); } else if (c && b.dataset.c === 'text') { tel.com('text', { id: c.id, text: q('#cTxt').value }); q('#cTxt').value = ''; }
    sayKey = ''; draw(sim.s);
  });
  d.addEventListener('dblclick', (e) => { if (e.target.id === 'cPhr' || e.target.closest('#cPhr')) q('[data-c="say"]').click(); });

  function draw(s) {
    const x = s.com, at = tel.here(), A = STN_BY_ID[at], c = tel.mine(s), ring = tel.ringing(s); if (q('#cPlace').value !== at && [...q('#cPlace').options].some((o) => o.value === at)) q('#cPlace').value = at;
    // ---- stations ----
    const cell = (t, l) => { if (!t[l] || !A[l]) return '<td></td>'; const y = x.calls.find((k) => k.line === l && ((k.from === at && k.to === t.id) || (k.to === at && k.from === t.id))); return `<td><button data-dial="${t.id}:${l}" class="${y ? 'on' : ''}">${y ? (y.st === 'ring' ? 'RINGS' : 'SPEAKS') : 'CALL'}</button></td>`; };
    set('#cStn', STN.filter((t) => t.id !== at).map((t) => `<tr><td>${t.no}</td><td>${esc(t.name)}</td>${['px', 'sp', 'tb'].map((l) => cell(t, l)).join('')}</tr>`).join(''));
    const bad = ['px', 'sp', 'tb'].filter((l) => A[l]).map((l) => [l, lineFault(s, l, at)]).filter((y) => y[1]);
    set('#cLine', (bad.length ? bad.map(([l, w]) => `<span class="tag trip">${LINES[l].long}</span> ${esc(w)}`).join('<br>') + '<br>' : '') + `Exchange: ${x.px.mains ? 'on the supply' : 'on its battery'}, battery ${fmt(100 * x.px.batt, 0)} %. Here one listens with a ${A.px ? DEV[A.px].name : 'loudspeaker'}.`);
    set('#cAmp', `PUBLIC ADDRESS: AMPLIFIER ${x.pa.amp}`); set('#cAuto', `PEOPLE OF THE SIMULATOR ${x.auto ? 'ANSWER' : 'ARE SILENT'}`); q('#cAuto').classList.toggle('on', !!x.auto);
    // ---- conversation ----
    set('#cHead', ring.map((r) => `<div class="row"><b>${esc(STN_BY_ID[r.from].name)}</b> calls on the ${LINES[r.line].name} <button class="on" data-c="take" data-id="${r.id}">ANSWER</button></div>`).join('') || (c ? `<div class="row"><b>${esc(STN_BY_ID[other(c, at)].name)}</b><span style="color:var(--dim)">${LINES[c.line].name}, ${c.st === 'ring' ? 'ringing' : 'line open' + (c.g ? `, read ${GRADES[c.g]}` : '')}</span><button class="stop" data-c="end">HANG UP</button></div>` : '<span style="color:var(--dim)">The line is free.</span>'));
    const tr = c ? c.tr.map((l) => `<div class="${l.w === at ? 'action' : 'bridge'}">${esc(l.w === at ? 'You' : STN_BY_ID[l.w].name)}: ${esc(l.x)}</div>`).join('') : ''; if (q('#cTr')._h !== tr) { set('#cTr', tr); q('#cTr').scrollTop = 1e6; }
    const k = c && c.st === 'talk' ? `${c.id}${c.o ? c.o.done : ''}${c.hum}` : ''; if (k !== sayKey) { sayKey = k; q('#cSay')._h = null; set('#cSay', !k ? '' : c.hum ? '<div class="row"><input id="cTxt" maxlength="200" style="flex:1" placeholder="Say it by voice, or write it here"><button data-c="text">SEND</button></div>' : `<select id="cPhr" size="11" style="width:100%">${phraseOptions(s, c, at)}</select><div class="row" style="margin-top:6px"><button class="on" data-c="say">SAY</button><span style="color:var(--dim);font-size:12px">or double-click a sentence</span></div>`); const p = q('#cPhr'); if (p) p.selectedIndex = 0; }
    const sb = q('[data-c="say"]'); if (sb) sb.disabled = !!(c && c.next);
    const m = x.last; set('#cMsg', m.x ? `<div class="row"><b>${esc(m.from)}:</b><span style="flex:1">${esc(m.x)}</span>${m.ack ? '<span class="tag run">understood</span>' : '<button data-c="ack">UNDERSTOOD</button>'}</div>` : '<span style="color:var(--dim)">No message yet.</span>');
    if (tick++ % 9) return;                                                       // the rest about once a second
    // ---- noise ----
    const src = sourcesOf(s), nz = SPACES.map((p) => [p, noiseAt(s, p.id, src)]);
    set('#cNoise', nz.map(([p, n]) => `<tr title="${esc(n.parts.slice(0, 3).map((y) => `${y.name} ${y.a.toFixed(0)}`).join(', '))}"><td>${esc(spaceName(s, p))}</td><td><span style="display:inline-flex;align-items:center;gap:6px"><span style="width:70px;height:7px;border-radius:4px;background:#0b1015;overflow:hidden"><span style="display:block;height:7px;width:${Math.max(3, Math.min(100, ((n.a - 30) / 85) * 100)).toFixed(0)}%;background:${n.a > p.lim ? '#c43030' : n.a > 85 ? '#c69214' : '#2b6cb0'}"></span></span>${n.a.toFixed(0)}</span></td><td>${p.lim}</td><td>${n.a > 80 ? span(hoursAt(n.a)) : 'all day'}</td></tr>`).join(''));
    const h = noiseAt(s, A.space, src), dev = ['px', 'sp', 'tb'].filter((l) => A[l]); set('#cWhat', `<b>${esc(A.name)}</b>: ${h.a.toFixed(0)} dB(A), ${zoneOf(h.a)}${h.a > 80 ? `; ${dBA(muffled(h.b)).toFixed(0)} dB(A) under ear muffs` : ''}. Loudest: ${esc(h.parts.slice(0, 2).map((y) => y.name).join(', '))}.<br>The bridge is read here: ${dev.filter((l) => at !== 'brd' && STN_BY_ID.brd[l]).map((l) => `${LINES[l].name} ${grade(linkOf(s, l, 'brd', at, src))}`).join(' ') || '-'}`);
    // ---- public address ----
    const z = q('#cZone').value, rc = paReach(s, z); set('#cReach', rc.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.lev}</td><td>${r.noise.toFixed(0)}</td><td><span class="tag ${['trip', 'stby', 'run'][r.heard]}">${['no: beacon', 'perhaps', 'yes'][r.heard]}</span></td></tr>`).join(''));
    set('#cPaX', `${x.pa.up ? '' : '<span class="tag trip">dead</span> '}"${esc(PA[q('#cPa').value].x)}"${x.pa.x ? `<br><span style="color:var(--dim)">Last: ${esc(ZONES.find((y) => y.id === x.pa.zone).name)}, ${Math.max(0, Math.round((s.t - x.pa.t) / 60))} min ago</span>` : ''}`);
    // ---- tests ----
    const T = ['<span class="tag trip">not tested</span>', '<span class="tag stby">too old</span>', '<span class="tag trip">not understood</span>', '<span class="tag run">tested</span>'], ids = [...new Set(TESTS.map((t) => t[0]))];
    set('#cTest', ids.map((i) => `<tr><td>${esc(STN_BY_ID[i].name)}</td>${['px', 'sp', 'tb'].map((l) => (TESTS.some((t) => t[0] === i && t[1] === l) ? `<td>${T[testState(s, i, l)]}${x.test[`${i}.${l}`] ? ` <small>${hms(x.test[`${i}.${l}`].c).slice(0, 5)}</small>` : ''}</td>` : '<td></td>')).join('')}</tr>`).join(''));
    set('#cIso', STN.filter((y) => y.sp && y.id !== 'ecr').map((y) => `<button data-iso="${y.id}" class="${x.sp.iso[y.id] ? '' : 'on'}" title="Handset on the line or switched off it">${esc(y.name)}: ${x.sp.iso[y.id] ? 'OFF' : 'ON'}</button>`).join(''));
    // ---- reports ----
    const open = scn.active && s.scn && s.scn.mode === 'assess' && !s.scn.ended, ow = open ? [] : reportsOwed(s, s.scn ? s.scn.t0 : -1e9).slice(-8).reverse(), told = (v, info) => (v === null ? '-' : v < 0 ? (info ? 'not told' : '<span class="tag trip">not told</span>') : `<span class="tag ${v <= CM.tell ? 'run' : 'stby'}">${v < 1 ? 'before' : hms(v).slice(3)}</span>`);
    set('#cOwed', open ? '<span style="color:var(--dim)">Shown after the assessment.</span>' : ow.length ? `<table class="tbl"><thead><tr><th>Event</th><th>At</th><th>Bridge</th><th>Chief engineer</th></tr></thead><tbody>${ow.map((o) => `<tr><td>${esc(o.name)}</td><td>${hms(s.clock - (s.t - o.t0)).slice(0, 5)}</td><td>${told(o.dk, o.info)}</td><td>${told(o.che, o.info)}</td></tr>`).join('')}</tbody></table><p style="margin:6px 0 0;color:var(--dim);font-size:12px">Time from the event to the message. Yardstick of the simulator: two minutes.</p>` : '<span style="color:var(--dim)">Nothing has happened that the bridge or the chief engineer must be told (STCW Code A-VIII/2, part 4-2, paragraphs 76 and 77).</span>');
    set('#cLog', x.log.slice(0, 25).map((l) => `<div class="${l.why === 'ended' ? 'action' : 'alarm'}">${hms(l.c).slice(0, 5)} ${esc(STN_BY_ID[l.from].name)} → ${esc(STN_BY_ID[l.to].name)}, ${LINES[l.line].name}: ${l.why === 'ended' ? `${Math.round(l.d)} s, read ${GRADES[l.g] || '-'}` : esc(l.why)}</div>`).join('') || '<div style="color:var(--dim)">No calls yet.</div>');
  }
  return { update: draw };
}
