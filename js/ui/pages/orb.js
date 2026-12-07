// Oil Record Book, Part I: soundings and counters, new entry, the book, comparison with the plant record.
import { ORB, KINDS, KIND_IDS, entryText, orbAudit, opText, posText, posAt, orbClock } from '../../models/orb.js';
import { hms } from '../../core/util.js';
import { link } from '../link.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (host, html) => { const d = document.createElement('div'); d.className = 'hpage'; d.innerHTML = html; host.appendChild(d); return d; };
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const LABEL = { q: 'Quantity', ret: 'Retained in the tank afterwards', t0: 'Start (hh:mm)', t1: 'Stop (hh:mm)', grade: 'Grade', txt: 'Remarks' };
const TXT = { fail: 'Reason of the failure', acc: 'Circumstances of the discharge', shore: 'Receipt number', bunk: 'Tanks filled' };
const clock = (v) => { const m = /^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(v || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 3600 + +m[2] * 60 : null; };

export function orb(host, ui) {
  const sim = ui.sim;
  const d = page(host, `<h2>Oil Record Book · Part I</h2>
    <p class="lead">Machinery space operations (MARPOL Annex I). Every transfer and disposal of sludge, every discharge or transfer of bilge water, every bunkering, any failure of the 15 ppm equipment and any accidental discharge is entered without delay, with times, quantities from the soundings and, for a discharge overboard, the ship's position at start and stop. An entry cannot be changed: a wrong entry is struck through and written again. Positions are taken from the deck log for the times entered.</p>
    <div class="row" style="gap:14px;align-items:stretch;flex-wrap:wrap">
      <div class="card" style="flex:1 1 430px;min-width:380px"><h3 style="margin:0 0 8px">Soundings and counters now</h3><table class="tbl" id="snd"></table></div>
      <div class="card" style="flex:2 1 520px;min-width:340px"><h3 style="margin:0 0 8px">New entry</h3>
        <div class="row" style="gap:8px;margin-bottom:10px"><span>Operation</span><select id="kind" style="flex:1">${KIND_IDS.map((k) => `<option value="${k}">${KINDS[k].code} ${KINDS[k].items} · ${esc(KINDS[k].name)}</option>`).join('')}</select></div>
        <div id="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px"></div>
        <div class="row" style="gap:10px;margin-top:12px"><span id="hint" style="flex:1;color:var(--dim)"></span><button id="sign" class="on">SIGN AND ENTER</button></div></div>
    </div>
    <div class="row" style="margin:18px 0 8px"><h3 style="margin:0">The book</h3><span class="spacer"></span><button id="csv">Export CSV</button></div>
    <div class="card" style="padding:0;overflow:auto;max-height:360px"><table class="tbl" id="book"></table></div>
    <div id="audWrap" style="margin-top:18px"><div class="row" style="margin-bottom:8px"><h3 style="margin:0">Comparison with the plant record</h3><span class="spacer"></span><button id="audBtn">SHOW</button></div>
      <div class="card" id="aud" style="padding:0;overflow:auto;display:none"></div></div>`);
  const q = (x) => d.querySelector(x);
  let show = false;
  const form = () => {
    const k = q('#kind').value, K = KINDS[k];
    q('#form').innerHTML = K.f.map((f) => {
      const lab = f === 'txt' ? TXT[k] || LABEL.txt : f === 'q' && k === 'acc' ? 'Approximate quantity' : LABEL[f];
      if (f === 'grade') return `<label class="row" style="gap:8px"><span style="flex:1">${lab}</span><select data-f="grade"><option value="hfo">Heavy fuel oil</option><option value="mdo">Marine diesel oil</option></select></label>`;
      if (f === 'txt') return `<label class="row" style="gap:8px;grid-column:1 / 3"><span>${lab}</span><input data-f="txt" maxlength="120" style="flex:1"></label>`;
      if (f === 't0' || f === 't1') return `<label class="row" style="gap:8px"><span style="flex:1">${k === 'fail' ? 'Time of the failure (hh:mm)' : k === 'acc' ? 'Time of the occurrence (hh:mm)' : lab}</span><input data-f="${f}" placeholder="hh:mm" style="width:80px"></label>`;
      return `<label class="row" style="gap:8px"><span style="flex:1">${lab}</span><input data-f="${f}" type="number" min="0" step="0.001" style="width:90px"> ${f === 'q' ? K.unit : 'm³'}</label>`;
    }).join('') + (k === 'fail' ? `<label class="row" style="gap:8px"><span style="flex:1">Made operational (hh:mm, empty = not yet)</span><input data-f="c1x" placeholder="hh:mm" style="width:80px"></label>` : '');
    q('#hint').textContent = k === 'inv' ? `Sludge tank, capacity ${ORB.capSludge} m³: enter the sounding.` : k === 'ows' ? 'Positions at start and stop are added from the deck log.' : k === 'bunk' ? `Tonnes from the bunker delivery note (HFO ${ORB.rhoHfo}, MDO ${ORB.rhoMdo} t/m³).` : '';
  };
  q('#kind').onchange = form; form();
  q('#sign').onclick = () => {
    const k = q('#kind').value, K = KINDS[k], r = { op: 'add', k };
    for (const el of q('#form').querySelectorAll('[data-f]')) {
      const f = el.dataset.f, v = el.value;
      if (f === 'q' || f === 'ret') { if (v === '' || !(+v >= 0)) return ui.toast(`${LABEL[f]}: enter the figure.`, 'bad'); r[f] = +v; }
      else if (f === 't0' || f === 't1') { const c = clock(v); if (c === null) return ui.toast('Times as hh:mm, for example 14:35.', 'bad'); r['c' + f[1]] = c; }
      else if (f === 'c1x') { if (v.trim()) { const c = clock(v); if (c === null) return ui.toast('Times as hh:mm, for example 14:35.', 'bad'); r.c1 = c; } }
      else if (f === 'txt') { if ((k === 'fail' || k === 'acc') && v.trim().length < 4) return ui.toast(`${TXT[k]}: state it in a few words.`, 'bad'); r.txt = v; }
      else r[f] = v;
    }
    sim.set('orb.req', r, `Oil Record Book: entry ${K.code} ${K.items} signed`);
    for (const el of q('#form').querySelectorAll('input')) el.value = '';
  };
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-strike]'); if (b) sim.set('orb.req', { op: 'strike', i: +b.dataset.strike }, 'Oil Record Book: entry struck through'); });
  q('#audBtn').onclick = () => { show = !show; q('#aud').style.display = show ? '' : 'none'; q('#audBtn').textContent = show ? 'HIDE' : 'SHOW'; };
  q('#csv').onclick = () => {
    const s = sim.s, rows = [['Entered', 'Code', 'Item', 'Record of operation', 'Struck through']];
    for (const e of s.orb.ent) rows.push([hms(e.c), KINDS[e.k].code, KINDS[e.k].items, entryText(s, e), e.x ? 'yes' : '']);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((x) => x.map((y) => `"${String(y).replace(/"/g, "'")}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'ers-oil-record-book.csv'; a.click();
  };
  return {
    update(s) {
      const o = s.orb, b = s.blg, bk = s.bk;
      const row = (n, v, u) => `<tr><td>${n}</td><td style="text-align:right;font-weight:600;white-space:nowrap">${v}</td><td style="color:var(--dim);white-space:nowrap">${u}</td></tr>`;
      setHtml(q('#snd'), '<tbody>' + [
        row('Ship\'s time', orbClock(s.clock), ''),
        row('Position', s.env.inPort ? ORB.port : posText(posAt(s, s.t)), ''),
        row('Sludge tank', s.fo.sludge.toFixed(2), `m³ of ${ORB.capSludge}`),
        row('Bilge holding tank', b.hold.toFixed(2), `m³ of ${ORB.capHold}`),
        row('Bilge pump to holding tank, counter', (b.toHold || 0).toFixed(2), 'm³'),
        row('Overboard discharge meter of the 15 ppm equipment', b.ovb.toFixed(2), 'm³'),
        row('Incinerator sludge dosing, counter', (s.wst.inc.burned * 1000).toFixed(1), 'l'),
        row('Sludge pump to shore, counter', (b.shore || 0).toFixed(2), 'm³'),
        row('Bunkers received, heavy fuel oil', ((bk.recvHfo || 0) * ORB.rhoHfo).toFixed(1), 't'),
        row('Bunkers received, marine diesel oil', ((bk.recvDo || 0) * ORB.rhoMdo).toFixed(1), 't'),
      ].join('') + '</tbody>');
      setHtml(q('#book'), '<thead><tr><th>Entered</th><th>Code</th><th>Item</th><th>Record of operation / signature of the officer in charge</th><th></th></tr></thead><tbody>' +
        (o.ent.length ? o.ent.map((e, i) => `<tr style="${e.x ? 'text-decoration:line-through;color:var(--dim)' : ''}"><td>${hms(e.c)}</td><td style="font-weight:700">${KINDS[e.k].code}</td><td style="white-space:nowrap">${KINDS[e.k].items}</td><td>${esc(entryText(s, e))}<span style="color:var(--dim)"> — signed, engineer of the watch</span></td><td>${e.x ? '' : `<button data-strike="${i}">STRIKE</button>`}</td></tr>`).join('') : '<tr><td colspan="5" style="color:var(--dim)">No entries yet.</td></tr>') + '</tbody>');
      q('#audWrap').style.display = link.locked() ? 'none' : '';
      if (show && !link.locked()) {
        const a = orbAudit(s, s.scn ? s.scn.t0 : 0);
        setHtml(q('#aud'), `<table class="tbl"><thead><tr><th>Operation found by the plant</th><th>Entry</th><th>Result</th></tr></thead><tbody>` +
          (a.rows.length ? a.rows.map((r) => `<tr><td>${esc(opText(s, r.op))}</td><td>${r.i === undefined ? '–' : 'entered ' + hms(o.ent[r.i].c)}</td><td style="font-weight:700;color:${r.why.length ? '#ffb347' : '#34d17a'}">${r.why.length ? esc(r.i === undefined ? 'MISSING' : 'WRONG: ' + r.why.join(', ')) : 'correct'}</td></tr>`).join('') : '<tr><td colspan="3" style="color:var(--dim)">No operation that needs an entry so far.</td></tr>') +
          a.inv.map((x) => `<tr><td>C 11 Weekly inventory of the sludge tank</td><td>entered ${hms(o.ent[x.i].c)}</td><td style="font-weight:700;color:${x.ok ? '#34d17a' : '#ffb347'}">${x.ok ? 'correct' : 'WRONG: quantity retained'}</td></tr>`).join('') +
          a.extra.map((i) => `<tr><td>–</td><td>${KINDS[o.ent[i].k].code} ${KINDS[o.ent[i].k].items}, entered ${hms(o.ent[i].c)}</td><td style="font-weight:700;color:#ffb347">NO SUCH OPERATION</td></tr>`).join('') +
          `</tbody></table>${a.pending ? '<div style="padding:8px 12px;color:var(--dim)">An operation is still in progress.</div>' : ''}`);
      }
    },
  };
}
