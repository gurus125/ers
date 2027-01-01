// Electrical tests: insulation monitors and earth fault tracing, portable insulation tester, generator
// protection relays with settings and secondary injection test, 24 V DC control supply, power factor meter.
import { MOTORS, FEEDERS, LIGHTING, motorIds } from '../../core/plant.js';
import { fits } from '../../core/ships.js';
import { EL, PROT_LIM, RELAY_FN, relayExpect } from '../../models/electrical.js';
import { INS, CIRCUITS, circuitTemp } from '../../models/insul.js';
import { hms, clamp } from '../../core/util.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
/** Megohm reading as an insulation tester or monitor shows it. */
export const megohm = (r, max = INS.megMax) => (r <= 0 ? '—' : r > max ? '> ' + max : r >= 100 ? r.toFixed(0) : r >= 10 ? r.toFixed(1) : r.toFixed(2));
const lamp = (color, b, title = '') => `<span title="${title}" style="display:inline-block;width:17px;height:17px;border-radius:50%;margin:0 3px;vertical-align:middle;background:${color};opacity:${(0.12 + 0.88 * clamp(b, 0, 1)).toFixed(2)};box-shadow:0 0 ${Math.round(9 * clamp(b, 0, 1))}px ${color};border:1px solid #000"></span>`;
const tick = (ok) => `<b style="color:var(--${ok ? 'green' : 'red'});display:inline-block;width:18px">${ok ? '✓' : '✗'}</b>`;
const round = (v, step) => +(Math.round(v / step) * step).toFixed(3);

// relay settings as shown on the page: [key, name, pick-up text, delay key, delay text]
const SETTINGS = [
  ['oc', 'Overcurrent (long time)', (v) => `${Math.round(v * 100)} % In · ${Math.round(v * EL.In)} A`, 'ocT', (v) => `${v} s at 120 % of pick-up`],
  ['st', 'Short circuit (short time)', (v) => `${Math.round(v * 100)} % In · ${Math.round(v * EL.In)} A`, 'stT', (v) => `${v.toFixed(1)} s`],
  ['rp', 'Reverse power', (v) => `${Math.round(v * 100)} % · ${Math.round(v * EL.Pr)} kW`, 'rpT', (v) => `${v} s`],
  ['uv', 'Under-voltage', (v) => `${Math.round(v * 100)} % · ${Math.round(v * EL.Vn)} V`, 'uvT', (v) => `${v} s`],
  ['uf', 'Under-frequency', (v) => `${(v * EL.fn).toFixed(1)} Hz`, 'ufT', (v) => `${v} s`],
];
// test set: [default, min, max, step, unit, decimals]
const TESTVAL = { oc: [130, 50, 400, 10, '% of rated current', 0], rp: [10, 1, 20, 1, '% reverse power', 0], uv: [75, 50, 100, 5, '% of rated voltage', 0], uf: [54, 50, 60, 0.5, 'Hz', 1] };
const PT_LIM = { pick: [0.9, 1.1, 0.05], t1: [2, 10, 1], t2: [5, 20, 1] };

function pfDial() {
  const R = 78, cx = 100, cy = 100, pt = (deg, r) => `${(cx + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(cy - Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`;
  let h = `<circle cx="${cx}" cy="${cy}" r="${R + 8}" class="gbezel"/><circle cx="${cx}" cy="${cy}" r="${R}" class="gface"/>
    <line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" class="gtick"/><line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" class="gtick"/>`;
  for (const [pf, lab] of [[1, '1'], [0.9, ''], [0.8, '.8'], [0.6, '.6'], [0.4, '.4'], [0, '0']]) {
    const a = (Math.acos(pf) * 180) / Math.PI;
    for (const d of pf === 1 ? [0, 180] : [a, -a, 180 - a, 180 + a]) {
      h += `<path d="M${pt(d, R - 8)} L${pt(d, R)}" class="gtick"/>`;
      if (lab && pf !== 0) { const [x, y] = pt(d, R - 17).split(' '); h += `<text x="${x}" y="${+y + 3}" text-anchor="middle" class="gnum">${lab}</text>`; }
    }
  }
  h += `<text x="${cx + 24}" y="${cy - 10}" text-anchor="middle" class="glabel">LAG</text><text x="${cx - 24}" y="${cy - 10}" text-anchor="middle" class="glabel">LEAD</text>
    <text x="${cx + 24}" y="${cy + 18}" text-anchor="middle" class="glabel">LEAD</text><text x="${cx - 24}" y="${cy + 18}" text-anchor="middle" class="glabel">LAG</text>
    <text x="${cx}" y="${cy - R - 14}" text-anchor="middle" class="glabel">GENERATING</text><text x="${cx}" y="${cy + R + 22}" text-anchor="middle" class="glabel">MOTORING · REVERSE POWER</text>
    <path id="pfn" d="M-4 0 L0 ${-(R - 12)} L4 0 Z" class="gneedle"/><circle cx="${cx}" cy="${cy}" r="6" class="ghub"/>`;
  return `<svg viewBox="-30 -22 260 250" style="width:250px;height:240px">${h}</svg>`;
}

export function eltest(host, ui) {
  const sim = ui.sim;
  const d = document.createElement('div'); d.className = 'hpage';
  const opt = (ids) => ids.map((id) => `<option value="${id}">${esc(CIRCUITS[id].name)}</option>`).join('');
  const kinds = (k) => Object.keys(CIRCUITS).filter((id) => CIRCUITS[id].kind === k && fits(CIRCUITS[id], sim.s));
  d.innerHTML = `<h2>Insulation & Protection Tests</h2>
    <p class="lead">Earth fault monitoring and tracing, insulation tester, generator protection relays, 24 V DC supply. The 450 V and 220 V systems are unearthed: a single earth fault trips nothing, but it must be found before a second one makes a short circuit.</p>
    <div class="grid g2">
    <div class="card"><h3 style="margin-top:0">Insulation monitors</h3>
      <table class="tbl"><thead><tr><th>System</th><th>Insulation to earth</th><th>Earth lamps</th><th>Alarm below</th></tr></thead><tbody id="mon"></tbody></table>
      <h3>Feeder circuit breakers</h3><div class="grid g2" id="fb" style="gap:4px 18px"></div>
      <h3>Motors connected to the 450 V system <span id="nrun" style="color:var(--dim);text-transform:none;letter-spacing:0"></span></h3>
      <div id="run" style="display:flex;flex-wrap:wrap;gap:4px"></div>
      <p style="color:var(--dim);font-size:12.5px;margin:10px 0 0">A motor is connected only while it runs: click a motor to open its starter. To trace an earth fault take circuits off one at a time and watch the monitor - start the stand-by unit before stopping a running pump, and tell the bridge before touching navigation supplies.</p></div>
    <div class="card"><h3 style="margin-top:0">Insulation tester · 500 V DC</h3>
      <div class="row"><label>Circuit under test</label><select id="msel" style="min-width:330px"><option value="">— select —</option>
        <optgroup label="Motors">${opt(kinds('motor'))}</optgroup><optgroup label="Generators">${opt([...kinds('stator'), ...kinds('rotor')].sort())}</optgroup>
        <optgroup label="450 V feeders">${opt(kinds('feeder'))}</optgroup><optgroup label="220 V circuits">${opt(kinds('light'))}</optgroup></select></div>
      <div id="miso" style="margin:10px 0;line-height:1.9;font-size:13px"></div>
      <div class="row"><button id="mtest" class="on">TEST · 1 min</button><button id="mstop">STOP</button><span id="mtime" style="color:var(--dim);font-size:12.5px"></span></div>
      <div class="row" style="align-items:baseline;margin-top:10px"><span id="mval" style="font-size:34px;font-weight:700;color:#7dffb0;font-variant-numeric:tabular-nums;min-width:150px">—</span><span style="color:var(--dim)">MΩ</span><span class="spacer"></span><span id="mkv" style="font-size:12.5px;color:var(--dim)"></span></div>
      <div id="mmsg" style="min-height:20px;color:var(--amber);font-size:13px;margin-top:4px"></div>
      <p style="color:var(--dim);font-size:12.5px;margin:6px 0 0">Stop, isolate and lock off before testing. Insulation resistance halves for about every 10 °C: note the temperature and compare with earlier readings. Customary minimum for 450 V equipment at working temperature: ${INS.minOk} MΩ. Sound insulation shows a rising reading during the minute (60 s / 15 s ratio above 1.2); wet or dirty insulation does not.</p>
      <h3>Readings taken</h3><table class="tbl"><thead><tr><th>Circuit</th><th>MΩ (1 min)</th><th>Temp</th><th>Time</th></tr></thead><tbody id="mres"></tbody></table></div>
    <div class="card"><h3 style="margin-top:0">Generator protection relays</h3>
      <div class="row"><label>Generator breaker</label>${[0, 1, 2].map((i) => `<button data-gen="${i}">DG${i + 1}</button>`).join('')}<span class="spacer"></span><label>Breaker position</label><button id="pserv">SERVICE</button><button id="ptest" class="amber">TEST</button></div>
      <div id="pstate" style="color:var(--dim);font-size:12.5px;margin:8px 0"></div>
      <table class="tbl"><thead><tr><th>Function</th><th>Pick-up</th><th></th><th>Time delay</th><th></th></tr></thead><tbody id="pset"></tbody></table>
      <h3>Secondary injection test</h3>
      <div class="row">${Object.entries(RELAY_FN).map(([k, n]) => `<button data-fn="${k}">${n}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><label>Test value</label><button data-tv="-1">−</button><b id="ptv" style="min-width:190px;text-align:center"></b><button data-tv="1">+</button><span id="pexp" style="color:var(--dim);font-size:12.5px"></span></div>
      <div class="row" style="margin-top:8px"><button id="pgo" class="on">START TEST</button><button id="pstop">STOP</button><span id="plamp"></span><b id="ptimer" style="font-variant-numeric:tabular-nums"></b><b id="pres"></b></div>
      <div id="pmsg" style="min-height:18px;color:var(--amber);font-size:13px;margin-top:4px"></div>
      <table class="tbl" style="margin-top:6px"><thead><tr><th>Relay</th><th>Function</th><th>Injected</th><th>Result</th><th>At</th></tr></thead><tbody id="plog"></tbody></table>
      <p style="color:var(--dim);font-size:12.5px;margin:8px 0 0">The relay is tested with the breaker open and racked to TEST: the generator cannot be connected meanwhile. A healthy relay trips within about 10 % of the set time and does not trip below the pick-up. Return the breaker to SERVICE after the test.</p></div>
    <div class="card"><h3 style="margin-top:0">24 V DC control supply</h3>
      <div class="kv" id="dc"></div>
      <div class="row" style="margin-top:10px"><label>Battery charger</label><button id="chgOn" class="green">ON</button><button id="chgOff">OFF</button><span class="spacer"></span><span id="dcl" style="font-size:12.5px"></span></div>
      <p style="color:var(--dim);font-size:12.5px;margin:8px 0 0">Supply test: switch the charger off for at least ${INS.tBatt / 60} minutes and check that consoles, alarm system and engine control stay alive on the battery, that the charger failure alarm comes, and that the voltage holds above ${INS.vLow} V; switch on again and watch the boost charge fall back to float. The battery is sized for half an hour.</p>
      <h3>Power factor meter · <span id="pfg"></span></h3>
      <div class="row" style="align-items:flex-start"><div>${pfDial()}</div><div style="flex:1;min-width:200px"><div class="kv" id="pfkv"></div>
      <p style="color:var(--dim);font-size:12.5px">Upper half: the machine delivers power. Right: lagging (it delivers reactive power, normal for a ship's generator), left: leading (under-excited, it takes reactive power from the others). Lower half: the machine is being driven as a motor by the other sets - reverse power; the lag and lead marks are mirrored there because they then refer to a motor. Raise its governor at once or it trips.</p></div></div></div>
    </div>`;
  host.appendChild(d);
  const q = (x) => d.querySelector(x);
  const S = () => sim.s, G = () => S().el.gen[S().el.rt.gen] || S().el.gen[0], gi = () => S().el.rt.gen;

  // ---------------- actions ----------------
  const setFb = (id) => {
    const s = S(), on = s.el.fb[id] !== 0, name = (FEEDERS[id] || LIGHTING[id]).name;
    sim.set('el.fb.' + id, on ? 0 : 1, `Feeder breaker ${name} ${on ? 'OPEN' : 'CLOSED'}`);
    if (on && id === 'nav') sim.log('BRIDGE Navigation and control consoles have lost their main supply!', 'bridge');
  };
  const isolate = (id) => {
    const s = S(), C = CIRCUITS[id];
    if (C.kind === 'motor') {
      const m = s.m[id];
      if (m.iso && s.mt.jobs.some((a) => a.id === 'm_' + id || a.id === 'bowl_' + id || a.id === 'valv_' + id)) return ui.toast('People are working on this machine: the key of the padlock is with the working party.', 'bad');
      if (m.iso) return sim.set(`m.${id}.iso`, 0, `${C.name}: lock removed, isolator closed`);
      if (m.on || m.cmd || m.stby) return ui.toast('Stop the motor first (and take it out of stand-by); start the stand-by unit before stopping a running pump.', 'bad');
      return sim.set(`m.${id}.iso`, 1, `${C.name}: isolated and locked off`);
    }
    const g = s.el.gen[C.gen], n = `DG${C.gen + 1}`;
    if (g.iso) { if (g.avrOut) return ui.toast('Restore the AVR connections and remove the diode shorting links first.', 'bad'); return sim.set(`el.gen.${C.gen}.iso`, 0, `${n}: lock removed, ready for service`); }
    if (g.phase !== 'stop' || g.cb) return ui.toast('Stop the generator and open its breaker first.', 'bad');
    sim.set(`el.gen.${C.gen}.iso`, 1, `${n}: isolated and locked off`);
  };
  const avrOut = (i) => {
    const g = S().el.gen[i];
    if (!g.iso) return ui.toast('Isolate and lock off the generator first.', 'bad');
    sim.set(`el.gen.${i}.avrOut`, g.avrOut ? 0 : 1, `DG${i + 1}: AVR ${g.avrOut ? 'reconnected, shorting links removed' : 'disconnected, rotating diodes short-circuited'}`);
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fb],[data-mot],[data-iso],[data-avr],[data-starter],[data-gen],[data-set],[data-pt],[data-fn],[data-tv],[data-fix]');
    if (!b) return;
    const ds = b.dataset, s = S(), i = gi();
    if (ds.fb) setFb(ds.fb);
    else if (ds.mot) ui.motorPopup(ds.mot);
    else if (ds.starter) ui.motorPopup(ds.starter);
    else if (ds.iso) isolate(ds.iso);
    else if (ds.avr !== undefined) avrOut(+ds.avr);
    else if (ds.gen !== undefined) { if (s.el.rt.on) return ui.toast('A relay test is running.', 'bad'); sim.set('el.rt.gen', +ds.gen, null); }
    else if (ds.set) {
      const [mn, mx, st] = PROT_LIM[ds.set], v = round(clamp(G().set[ds.set] + st * +ds.d, mn, mx), st);
      sim.set(`el.gen.${i}.set.${ds.set}`, v, `DG${i + 1} protection relay setting ${ds.set}`);
    } else if (ds.pt) {
      const [mn, mx, st] = PT_LIM[ds.pt]; let v = round(clamp(s.el.pt[ds.pt] + st * +ds.d, mn, mx), st);
      if (ds.pt === 't1') v = Math.min(v, s.el.pt.t2 - 1); if (ds.pt === 't2') v = Math.max(v, s.el.pt.t1 + 1);
      sim.set('el.pt.' + ds.pt, v, 'Preferential trip setting ' + ds.pt);
    } else if (ds.fn) { if (s.el.rt.on) return; sim.set('el.rt.fn', ds.fn, null); sim.set('el.rt.val', TESTVAL[ds.fn][0], null); }
    else if (ds.tv) { if (s.el.rt.on) return; const [, mn, mx, st] = TESTVAL[s.el.rt.fn]; sim.set('el.rt.val', round(clamp(s.el.rt.val + st * +ds.tv, mn, mx), st), null); }
    else if (ds.fix !== undefined) sim.set(`el.gen.${ds.fix}.avrFix`, 1800, `DG${+ds.fix + 1}: fitting the spare AVR and new rotating diodes (30 min)`);
  });
  q('#msel').addEventListener('change', (e) => { if (S().ins.mg.on) { e.target.value = S().ins.mg.sel; return ui.toast('A test is running.', 'bad'); } sim.set('ins.mg.sel', e.target.value, null); });
  q('#mtest').onclick = () => { const id = S().ins.mg.sel; if (!id) return ui.toast('Select the circuit to be tested.', 'bad'); sim.set('ins.mg.cmd', 'test', `Insulation tester on ${CIRCUITS[id].name}`); };
  q('#mstop').onclick = () => sim.set('ins.mg.cmd', 'stop', null);
  q('#pserv').onclick = () => { if (S().el.rt.on) return ui.toast('Stop the relay test first.', 'bad'); sim.set(`el.gen.${gi()}.test`, 0, `DG${gi() + 1} breaker racked to SERVICE`); };
  q('#ptest').onclick = () => { if (G().cb) return ui.toast('Open the breaker first: it cannot be racked out on load.', 'bad'); sim.set(`el.gen.${gi()}.test`, 1, `DG${gi() + 1} breaker racked to TEST`); };
  q('#pgo').onclick = () => { const r = S().el.rt, tv = TESTVAL[r.fn]; sim.set('el.rt.cmd', 'start', `Relay test DG${r.gen + 1} ${RELAY_FN[r.fn]} at ${r.val} ${tv[4]}`); };
  q('#pstop').onclick = () => sim.set('el.rt.cmd', 'stop', null);
  q('#chgOn').onclick = () => sim.set('el.chg', 1, '24 V DC battery charger ON');
  q('#chgOff').onclick = () => sim.set('el.chg', 0, '24 V DC battery charger OFF');

  // ---------------- display ----------------
  const earth = (live, ph, b) => (live ? [0, 1, 2].map((k) => lamp('#ffd27a', ph < 0 ? 0.72 : k === ph ? 0.72 * b : 0.72 + 0.28 * (1 - b), 'L' + (k + 1))).join('') : [0, 1, 2].map((k) => lamp('#ffd27a', 0, 'L' + (k + 1))).join('')) + ' <small style="color:var(--dim)">L1 L2 L3</small>';
  const alarmed = (s, tag) => { const st = s.al.st[tag]; return st && st.a; };
  const rowBtn = (id, name, on, kw) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}${kw ? ` <small style="color:var(--dim)">${kw} kW</small>` : ''}</span><button data-fb="${id}" class="${on ? 'green on' : ''}" style="min-width:52px;padding:2px 8px">${on ? 'ON' : 'OFF'}</button></div>`;
  return {
    update(s) {
      const ins = s.ins, el = s.el, mg = ins.mg, rt = el.rt, g = G(), i = gi();
      // monitors
      const cell = (r, tag, live) => `<b style="font-size:17px;color:${alarmed(s, tag) ? 'var(--red)' : '#7dffb0'}">${live ? megohm(r, 20) : '—'}</b> MΩ`;
      const live220 = el.bus.live && el.fb.light !== 0;
      setHtml(q('#mon'), `<tr><td>450 V · main and emergency switchboard</td><td>${cell(ins.r450, 'EL-EF450', el.bus.live)}</td><td style="white-space:nowrap">${earth(el.bus.live, ins.ph450, ins.lamp450)}</td><td>${INS.alarm} MΩ</td></tr>
        <tr><td>220 V · lighting and small power</td><td>${cell(ins.r220, 'EL-EF220', live220)}</td><td style="white-space:nowrap">${earth(live220, ins.ph220, ins.lamp220)}</td><td>${INS.alarm} MΩ</td></tr>
        <tr><td>24 V DC · control supply</td><td>${cell(ins.r24, 'EL-EF24', true)}</td><td style="white-space:nowrap">${lamp('#ffd27a', ins.pol24 ? 0.15 : 0.72, '+')}${lamp('#ffd27a', ins.pol24 ? 1 : 0.72, '−')} <small style="color:var(--dim)">+ −</small></td><td>${INS.alarm24 * 1000} kΩ</td></tr>`);
      setHtml(q('#fb'), `<div>${['light', 'galley', 'deck', 'nav', 'emlt'].map((id) => rowBtn(id, FEEDERS[id].name, el.fb[id] !== 0, FEEDERS[id].kW)).join('')}</div>
        <div>${Object.keys(LIGHTING).map((id) => rowBtn(id, LIGHTING[id].name, el.fb[id] !== 0, 0)).join('')}</div>`);
      const run = motorIds(s).filter((id) => s.m[id].on);
      q('#nrun').textContent = `(${run.length} running)`;
      setHtml(q('#run'), run.map((id) => `<button data-mot="${id}" style="padding:2px 7px;font-size:12px">${esc(MOTORS[id].name)}</button>`).join('') || '<span style="color:var(--dim)">none</span>');

      // insulation tester
      const sel = q('#msel'); if (sel.value !== mg.sel && document.activeElement !== sel) sel.value = mg.sel;
      const C = CIRCUITS[mg.sel]; let h = '';
      if (C && C.kind === 'motor') {
        const m = s.m[mg.sel];
        h = `${tick(!m.on)} Motor stopped <button data-starter="${mg.sel}" style="padding:1px 8px;margin-left:8px">STARTER…</button><br>
          ${tick(!!m.iso)} Isolated and locked off <button data-iso="${mg.sel}" style="padding:1px 8px;margin-left:8px">${m.iso ? 'REMOVE LOCK' : 'ISOLATE & LOCK OFF'}</button>`;
      } else if (C && (C.kind === 'stator' || C.kind === 'rotor')) {
        const gg = el.gen[C.gen];
        h = `${tick(gg.phase === 'stop')} Generator stopped &nbsp; ${tick(!gg.cb)} Breaker open<br>
          ${tick(!!gg.iso)} Isolated and locked off <button data-iso="${mg.sel}" style="padding:1px 8px;margin-left:8px">${gg.iso ? 'REMOVE LOCK' : 'ISOLATE & LOCK OFF'}</button><br>
          ${tick(!!gg.avrOut)} AVR disconnected, rotating diodes short-circuited <button data-avr="${C.gen}" style="padding:1px 8px;margin-left:8px">${gg.avrOut ? 'RESTORE' : 'DISCONNECT'}</button>
          ${gg.avrDmg ? `<br><b style="color:var(--red)">AVR AND ROTATING DIODES DAMAGED</b> ${gg.avrFix > 0 ? `– spare being fitted, ${hms(gg.avrFix)} left` : `<button data-fix="${C.gen}" class="red" style="padding:1px 8px;margin-left:8px">FIT SPARE AVR</button>`}` : ''}`;
      } else if (C) {
        const on = el.fb[mg.sel] !== 0;
        h = `${tick(!on)} Circuit breaker open <button data-fb="${mg.sel}" style="padding:1px 8px;margin-left:8px">${on ? 'OPEN BREAKER' : 'CLOSE BREAKER'}</button>`;
      } else h = '<span style="color:var(--dim)">Select the circuit: a motor is tested from its starter, a generator at its terminals, a feeder at its breaker.</span>';
      setHtml(q('#miso'), h);
      const shown = mg.on ? mg.r : mg.r60;
      q('#mval').textContent = mg.on || mg.r60 ? megohm(shown) : '—'; q('#mval').style.color = (mg.on || mg.r60) && shown < INS.minOk ? 'var(--red)' : '#7dffb0';
      q('#mtime').textContent = mg.on ? `testing ${Math.floor(mg.t)} s / ${INS.tTest} s` : '';
      q('#mtest').classList.toggle('blink', !!mg.on);
      q('#mkv').textContent = C && (mg.on || mg.r60) ? `15 s: ${mg.r15 ? megohm(mg.r15) : '…'} MΩ · 60 s: ${mg.r60 ? megohm(mg.r60) : '…'} MΩ${mg.r15 && mg.r60 ? ' · ratio ' + (mg.r60 / mg.r15).toFixed(2) : ''} · ${Math.round(circuitTemp(s, mg.sel))} °C` : '';
      q('#mmsg').textContent = mg.msg || '';
      const res = Object.entries(ins.tested).sort((a, b) => b[1].t - a[1].t).slice(0, 8);
      setHtml(q('#mres'), res.map(([id, r]) => `<tr><td>${esc(CIRCUITS[id] ? CIRCUITS[id].name : id)}</td><td style="color:${r.r < INS.minOk ? 'var(--red)' : 'inherit'}">${megohm(r.r)}</td><td>${r.tw} °C</td><td>${hms(r.t)}</td></tr>`).join('') || '<tr><td colspan="4" style="color:var(--dim)">none yet</td></tr>');

      // protection relays
      d.querySelectorAll('[data-gen]').forEach((b) => b.classList.toggle('on', +b.dataset.gen === i));
      q('#pserv').classList.toggle('on', !g.test); q('#ptest').classList.toggle('on', !!g.test);
      q('#pstate').textContent = `DG${i + 1}: ${g.phase === 'stop' ? 'stopped' : g.phase} · breaker ${g.cb ? 'CLOSED' : 'open'}${g.test ? ' · in TEST position: cannot be connected' : ''}${g.iso ? ' · isolated and locked off' : ''} · stator winding ${Math.round(g.tW)} °C`;
      const pm = (key, attr) => `<button data-${attr}="${key}" data-d="-1" style="padding:1px 8px">−</button> <button data-${attr}="${key}" data-d="1" style="padding:1px 8px">+</button>`;
      setHtml(q('#pset'), SETTINGS.map(([k, n, f1, kt, f2]) => `<tr><td style="white-space:nowrap">${n}</td><td style="white-space:nowrap">${f1(g.set[k])}</td><td style="white-space:nowrap">${pm(k, 'set')}</td><td>${f2(g.set[kt])}</td><td style="white-space:nowrap">${pm(kt, 'set')}</td></tr>`).join('') +
        `<tr><td style="white-space:nowrap" title="Common to all generators: non-essential consumers are tripped in two stages">Preferential trip</td><td style="white-space:nowrap">${Math.round(el.pt.pick * 100)} % In</td><td style="white-space:nowrap">${pm('pick', 'pt')}</td><td style="white-space:nowrap">stage 1: ${el.pt.t1} s ${pm('t1', 'pt')}</td><td style="white-space:nowrap">stage 2: ${el.pt.t2} s ${pm('t2', 'pt')}</td></tr>`);
      d.querySelectorAll('[data-fn]').forEach((b) => b.classList.toggle('on', b.dataset.fn === rt.fn));
      const tv = TESTVAL[rt.fn] || TESTVAL.rp, exp = relayExpect(rt.fn, rt.val, g.set);
      q('#ptv').textContent = `${(+rt.val).toFixed(tv[5])} ${tv[4]}`;
      q('#pexp').textContent = exp === Infinity ? 'with these settings the relay must not trip' : `with these settings the relay should trip after ${exp.toFixed(1)} s`;
      q('#plamp').innerHTML = lamp('#ffb020', rt.pick ? 1 : 0, 'pick-up') + '<small style="color:var(--dim)">PICK-UP</small> ';
      q('#ptimer').textContent = rt.on ? `${rt.t.toFixed(1)} s` : '';
      q('#pres').textContent = rt.on ? '' : rt.res; q('#pres').style.color = /^TRIP/.test(rt.res) ? 'var(--amber)' : 'var(--dim)';
      q('#pgo').classList.toggle('blink', !!rt.on);
      q('#pmsg').textContent = rt.msg || '';
      const log = Object.entries(rt.done).sort((a, b) => b[1].at - a[1].at).slice(0, 8);
      setHtml(q('#plog'), log.map(([k, r]) => { const fn = k.slice(1), t = TESTVAL[fn]; return `<tr><td>DG${k[0]}</td><td>${RELAY_FN[fn]}</td><td>${(+r.v).toFixed(t[5])} ${t[4].replace(/ of rated \w+| reverse power/, '')}</td><td>${r.trip ? `trip after ${r.t.toFixed(1)} s` : 'no trip'}</td><td>${hms(r.at)}</td></tr>`; }).join('') || '<tr><td colspan="5" style="color:var(--dim)">no tests recorded</td></tr>');

      // 24 V DC
      const charging = el.iChg > 0;
      setHtml(q('#dc'), `<span>Battery voltage</span><b style="color:${alarmed(s, 'EL-24V') ? 'var(--red)' : 'inherit'}">${el.v24.toFixed(1)} V</b><span>Charger output</span><b>${el.iChg.toFixed(0)} A${charging ? (el.iBatt > 8 ? ' · boost charge' : ' · float') : !el.esb.live ? ' · no supply (emergency switchboard dead)' : el.chg ? ' · NO OUTPUT - charger failure' : ' · switched OFF'}</b>
        <span>Battery current</span><b>${el.batt <= 0 && !charging ? '0 A · BATTERY FLAT' : Math.abs(el.iBatt) < 1 ? '0 A · fully charged' : `${el.iBatt >= 0 ? '+' : '−'}${Math.abs(el.iBatt).toFixed(0)} A ${el.iBatt >= 0 ? 'charging' : 'DISCHARGING'}`}</b><span>State of charge</span><b>${Math.round(el.batt * 100)} %${charging ? '' : ` · about ${Math.round(el.batt * 30)} min left`}</b><span>Load</span><b>${el.ctl24 ? INS.iLoad : 0} A · consoles, alarm and safety systems, engine control</b>
        <span>Supply test</span><b>${!charging && el.dis > 0 ? (el.batt <= 0 ? `battery exhausted after ${hms(el.dis)}` : `on battery for ${hms(el.dis)}${!el.chg && el.dis >= INS.tBatt ? ' · long enough, switch the charger on' : ''}`) : el.btest ? `${hms(el.btest.at)} · on battery ${Math.floor(el.btest.t / 60)} min ${el.btest.t % 60} s · lowest ${el.btest.v.toFixed(1)} V` : 'not recorded'}</b>`);
      q('#chgOn').classList.toggle('on', !!el.chg); q('#chgOff').classList.toggle('on', !el.chg);
      q('#dcl').innerHTML = lamp(el.ctl24 ? '#2fd67b' : '#ff4d4d', 1) + (el.ctl24 ? 'Control voltage healthy' : 'CONTROL VOLTAGE LOST');
      // power factor meter of the selected generator
      q('#pfg').textContent = `DG${i + 1}`;
      const sk = Math.hypot(g.p, g.q), ang = sk > 5 ? (Math.atan2(g.q, g.p) * 180) / Math.PI : 0, n = q('#pfn');
      n.setAttribute('transform', `translate(100 100) rotate(${ang.toFixed(1)})`); n.style.opacity = sk > 5 ? 1 : 0.2;
      setHtml(q('#pfkv'), `<span>Active power</span><b>${g.p.toFixed(0)} kW</b><span>Reactive power</span><b>${g.q.toFixed(0)} kVAr</b><span>Power factor</span><b>${sk > 5 ? `${(Math.abs(g.p) / sk).toFixed(2)} ${(g.q >= 0) === (g.p >= 0) ? 'lagging' : 'leading'}${g.p < 0 ? ' · REVERSE POWER' : ''}` : '—'}</b><span>Current</span><b>${g.i.toFixed(0)} A</b>`);
    },
  };
}
