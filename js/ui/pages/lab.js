// Water treatment and laboratory: sampling and test results, boiler water dosing and blow-down,
// cooling water inhibitor, test log.
import { CHEM, LIMITS, SAMPLES, sampleName, samplesOf } from '../../models/chem.js';
import { hms } from '../../core/util.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (host, html) => { const d = document.createElement('div'); d.className = 'hpage'; d.innerHTML = html; host.appendChild(d); return d; };
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const lim = (id, k) => (LIMITS[id] && LIMITS[id][k]) || null;
const limText = (l) => (!l ? '' : l[0] > 0 ? `${l[0]} – ${l[1]}` : `max ${l[1]}`);
const flag = (v, l) => (!l ? '' : v < l[0] ? 'LOW' : v > l[1] ? 'HIGH' : 'in range');

export function lab(host, ui) {
  const sim = ui.sim, jw = sim.s.ms ? 'HT' : 'jacket';
  const d = page(host, `<h2>Water Treatment &amp; Laboratory</h2>
    <p class="lead">The condition of boiler water, cooling water, system oil, fuel and of the cylinder liners is not shown by any instrument: take a sample, test it and act on the result. A test takes three minutes. Boiler water is kept in range by dosing and by blowing down; salts that come in with the feed stay in the boiler until they are blown down. Cooling water needs its inhibitor reserve restored after every leak and make-up.</p>
    <div class="row" style="gap:14px;align-items:stretch;flex-wrap:wrap">
      <div class="card" style="flex:1 1 300px;min-width:280px"><h3 style="margin:0 0 8px">Take a sample and test</h3><div id="btns" style="display:flex;flex-direction:column;gap:6px">${samplesOf(sim.s).map((k) => `<button data-test="${k}" style="text-align:left">${esc(sampleName(sim.s, k))}</button>`).join('')}</div><div id="prog" style="margin-top:10px;color:var(--dim)"></div></div>
      <div class="card" style="flex:2 1 520px;min-width:340px;padding:0;overflow:auto"><table class="tbl" id="last"></table></div>
    </div>
    <div class="row" style="gap:14px;align-items:stretch;flex-wrap:wrap;margin-top:14px">
      <div class="card" style="flex:1 1 420px;min-width:340px"><h3 style="margin:0 0 8px">Boiler water treatment</h3>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Alkalinity product to the dosing tank</span><input id="qalk" type="number" min="0" max="20" step="0.5" value="1" style="width:70px"> kg <button data-dose="alk">ADD</button></div>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Phosphate product to the dosing tank</span><input id="qpo4" type="number" min="0" max="20" step="0.5" value="1" style="width:70px"> kg <button data-dose="po4">ADD</button></div>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Oxygen scavenger pump stroke (doses with the feed)</span><input id="qscv" type="number" min="0" max="100" step="1" style="width:70px"> % <button id="setscv">SET</button></div>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Blow-down valve</span><span id="bd" style="color:var(--dim)"></span><button id="blow"></button></div>
        <div id="binfo" style="color:var(--dim);line-height:1.6"></div></div>
      <div class="card" style="flex:1 1 420px;min-width:340px"><h3 style="margin:0 0 8px">Cooling water treatment</h3>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Inhibitor to the ${jw} water expansion tank${sim.s.ms ? 's' : ''}</span><input id="qht" type="number" min="0" max="50" step="1" value="5" style="width:70px"> l <button data-dose="ht">ADD</button></div>
        <div class="row" style="gap:8px;margin-bottom:8px"><span style="flex:1">Inhibitor to the LT water expansion tank</span><input id="qlt" type="number" min="0" max="50" step="1" value="5" style="width:70px"> l <button data-dose="lt">ADD</button></div>
        <div id="cinfo" style="color:var(--dim);line-height:1.6"></div></div>
    </div>
    <div class="row" style="margin:18px 0 8px"><h3 style="margin:0">Test log</h3><span class="spacer"></span><button id="csv">Export CSV</button></div>
    <div class="card" style="padding:0;overflow:auto;max-height:340px"><table class="tbl" id="log"></table></div>`);
  const q = (x) => d.querySelector(x);
  d.onclick = (e) => {
    const t = e.target.closest('[data-test],[data-dose]'); if (!t) return;
    const s = sim.s;
    if (t.dataset.test) {
      if (s.chem.test.id) return ui.toast('A test is in progress: one sample at a time.', 'bad');
      return sim.set('chem.req', 'test:' + t.dataset.test, 'Sample for the laboratory: ' + sampleName(s, t.dataset.test));
    }
    const k = t.dataset.dose, v = +q('#q' + k).value;
    if (!(v > 0)) return ui.toast('Enter the quantity first.', 'bad');
    sim.set('chem.req', `dose:${k}:${v}`, 'Chemical dosing');
  };
  q('#setscv').onclick = () => { const v = Math.max(0, Math.min(100, +q('#qscv').value)); if (Number.isFinite(v)) sim.set('chem.blr.dose', v, 'Oxygen scavenger pump stroke [%]'); };
  q('#blow').onclick = () => sim.valve('blrBlow', sim.s.v.blrBlow ? 0 : 1, 'Boiler blow-down valve');
  q('#csv').onclick = () => {
    const rows = [['Time', 'Sample', 'Determinand', 'Result', 'Unit', 'Limits']];
    for (const r of sim.s.chem.res) for (const [k, n, u, dec] of SAMPLES[r.id][1]) rows.push([hms(r.c), sampleName(sim.s, r.id), n, r.v[k].toFixed(dec), u, limText(lim(r.id, k))]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((x) => x.map((y) => `"${y}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'ers-laboratory-log.csv'; a.click();
  };
  const cell = (id, k, v, dec) => { const l = lim(id, k), f = flag(v, l); return `<td style="text-align:right;font-weight:600;color:${f === 'LOW' || f === 'HIGH' ? '#ffb347' : 'var(--text)'}">${v.toFixed(dec)}</td>`; };
  return {
    update(s) {
      const c = s.chem, T = c.test;
      d.querySelectorAll('[data-test]').forEach((b) => b.classList.toggle('on', T.id === b.dataset.test));
      setHtml(q('#prog'), T.id ? `Testing: <b style="color:var(--text)">${esc(sampleName(s, T.id))}</b>, ${Math.max(0, Math.ceil((CHEM.testTime - T.t) / 10) * 10)} s left
        <div style="height:8px;background:#0b1117;border:1px solid var(--line);border-radius:4px;margin-top:4px"><div style="height:100%;width:${Math.min(100, (100 * T.t) / CHEM.testTime).toFixed(0)}%;background:#4db8ff;border-radius:3px"></div></div>` : 'No test in progress.');
      // latest result of every sample point
      const latest = {};
      for (const r of c.res) latest[r.id] = r;
      setHtml(q('#last'), `<thead><tr><th>Sample</th><th>Determinand</th><th style="text-align:right">Result</th><th>Unit</th><th>Recommended</th><th></th><th>Tested</th></tr></thead><tbody>` +
        (Object.keys(latest).length ? Object.keys(SAMPLES).filter((id) => latest[id]).map((id) => SAMPLES[id][1].map(([k, n, u, dec], i) => {
          const r = latest[id], l = lim(id, k), f = flag(r.v[k], l);
          return `<tr>${i === 0 ? `<td rowspan="${SAMPLES[id][1].length}" style="vertical-align:top;font-weight:600">${esc(sampleName(s, id))}</td>` : ''}<td>${esc(n)}</td>${cell(id, k, r.v[k], dec)}<td style="color:var(--dim)">${esc(u)}</td><td style="color:var(--dim)">${limText(l)}</td><td style="font-weight:700;color:${f === 'in range' ? '#34d17a' : '#ffb347'}">${f}</td>${i === 0 ? `<td rowspan="${SAMPLES[id][1].length}" style="vertical-align:top;color:var(--dim)">${hms(r.c)}</td>` : ''}</tr>`;
        }).join('')).join('') : '<tr><td colspan="7" style="color:var(--dim)">No sample tested yet.</td></tr>') + '</tbody>');
      // treatment
      if (document.activeElement !== q('#qscv')) q('#qscv').value = Math.round(c.blr.dose);
      q('#blow').textContent = s.v.blrBlow ? 'CLOSE' : 'OPEN'; q('#blow').classList.toggle('on', !!s.v.blrBlow);
      q('#bd').textContent = `${Math.round((s.stm.bd || 0) * 3600)} kg/h`;
      q('#binfo').innerHTML = `Not yet mixed in: ${c.pend.alk.toFixed(1)} kg alkalinity, ${c.pend.po4.toFixed(1)} kg phosphate product<br>Used: ${c.used.alk.toFixed(1)} kg alkalinity, ${c.used.po4.toFixed(1)} kg phosphate product · blown down ${Math.round(c.bdTotal)} kg<br>1 kg of alkalinity product raises the P-alkalinity by about ${Math.round(CHEM.kAlk / 4000)} ppm, 1 kg of phosphate product the phosphate by about ${(CHEM.kPo4 / 4000).toFixed(1)} ppm at normal water level. Hotwell ${Math.round(s.stm.hw.t)} °C: keep it hot, cold feed carries more oxygen.`;
      q('#cinfo').innerHTML = `Not yet mixed in: ${c.pend.ht.toFixed(1)} l ${jw} water, ${c.pend.lt.toFixed(1)} l LT water<br>Used: ${c.used.ht.toFixed(0)} l ${jw} water, ${c.used.lt.toFixed(0)} l LT water<br>1 l of inhibitor raises the nitrite by about ${Math.round(CHEM.kNo2 / (CHEM.vHt * 1000))} ppm in the ${jw} water (${CHEM.vHt} m³) and ${Math.round(CHEM.kNo2 / (CHEM.vLt * 1000))} ppm in the LT water (${CHEM.vLt} m³). Expansion tanks: ${jw} ${Math.round(s.ht.exp * 100)} %, LT ${Math.round(s.lt.exp * 100)} %.`;
      // log
      setHtml(q('#log'), `<thead><tr><th>Time</th><th>Sample</th><th>Results</th></tr></thead><tbody>` + (c.res.length ? c.res.slice().reverse().map((r) => `<tr><td>${hms(r.c)}</td><td>${esc(sampleName(s, r.id))}</td><td>${SAMPLES[r.id][1].map(([k, n, u, dec]) => `${esc(n)} <b>${r.v[k].toFixed(dec)}</b>${u ? ' ' + esc(u) : ''}`).join(' · ')}</td></tr>`).join('') : '<tr><td colspan="3" style="color:var(--dim)">No sample tested yet.</td></tr>') + '</tbody>');
    },
  };
}
