// Maintenance: planned maintenance list, permits to work, work in progress, work record, running hours.
import { MOTORS, motorIds } from '../../core/plant.js';
import { FAULT_BY_ID } from '../../core/faults.js';
import { JOB_BY_ID, MACHINES, hoursLeft, jobState, jobMinutes, jobsOf, machineName, machinesOf, parties } from '../../models/maint.js';
import { hms } from '../../core/util.js';
import { link } from '../link.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (host, html) => { const d = document.createElement('div'); d.className = 'hpage'; d.innerHTML = html; host.appendChild(d); return d; };
const setHtml = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
const STATE = { work: ['IN WORK', '#4db8ff'], over: ['OVERDUE', '#ff5a4d'], due: ['DUE', '#ffb347'], ok: ['', ''], '': ['on condition', 'var(--dim)'] };
const RES = { done: 'completed', stopped: 'interrupted', unsafe: 'UNSAFE - permit broken' };
const num = (v) => Math.round(v).toLocaleString('en-US');
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function maintenance(host, ui) {
  const sim = ui.sim, JOBS = jobsOf(sim.s), SYS = [...new Set(JOBS.map((j) => j.sys))];
  const d = page(host, `<h2>Maintenance &amp; Running Hours</h2>
    <p class="lead">Planned maintenance and repairs are done by the engine crew under a permit to work. Open the permit of a job, fulfil every condition (change over to the stand-by unit, stop, isolate and lock off, shut the valves, secure the main engine) and start the work. The conditions must stay fulfilled until the work is finished. Finished work rectifies what was found; work on the wrong machine finds nothing. Return the machine to service afterwards and test it.</p>
    <div class="row" style="gap:14px;align-items:stretch;flex-wrap:wrap">
      <div class="card" style="flex:1 1 380px;min-width:340px"><h3 style="margin:0 0 8px">Work in progress</h3><div id="prog"></div><div id="crew" style="color:var(--dim);margin-top:8px"></div>
        <div id="rateRow" style="margin-top:8px">Time scale of the work <select id="rate">${[1, 3, 6, 12, 30].map((r) => `<option value="${r}">${r === 1 ? 'real time' : r + ' times faster'}</option>`).join('')}</select> &nbsp; Working parties <select id="crewN">${[1, 2, 3].map((r) => `<option>${r}</option>`).join('')}</select></div></div>
      <div class="card" style="flex:1 1 460px;min-width:340px"><h3 style="margin:0 0 8px">Permit to work</h3><div id="permit" style="color:var(--dim)">Select a job in the list below.</div></div>
    </div>
    <div class="row" style="margin:14px 0 8px;gap:10px;flex-wrap:wrap"><select id="fsys"><option value="">All systems</option>${SYS.map((x) => `<option>${esc(x)}</option>`).join('')}</select>
      <select id="fst"><option value="">All jobs</option><option value="due" selected>Due, overdue and in work</option><option value="cond">Repairs on condition</option></select>
      <input id="fq" placeholder="search" style="width:180px"><span class="spacer"></span><span id="cnt" style="color:var(--dim)"></span></div>
    <div class="card" style="padding:0;overflow:auto;max-height:420px"><table class="tbl" id="jobs"></table></div>
    <h3 style="margin:18px 0 8px">Work record</h3><div class="card" style="padding:0;overflow:auto;max-height:260px"><table class="tbl" id="hist"></table></div>
    <h3 style="margin:18px 0 8px">Running hours</h3><div class="card" style="padding:0;overflow:auto;max-height:420px"><table class="tbl" id="hrs"></table></div>`);
  const q = (x) => d.querySelector(x);
  let sel = '';
  const lockName = (k) => (k[0] === 'g' && !MOTORS[k] ? `DG${+k.slice(1) + 1}` : MOTORS[k].name);
  const working = (k) => sim.s.mt.jobs.some((a) => JOB_BY_ID[a.id].need.some((n) => n[2] === k));
  const lock = (k) => {
    const s = sim.s;
    if (k[0] === 'g' && !MOTORS[k]) {
      const i = +k.slice(1), g = s.el.gen[i];
      if (g.iso) { if (working(k)) return ui.toast('People are working on this generator: the key of the padlock is with the working party.', 'bad'); if (g.avrOut) return ui.toast('Restore the AVR connections first (Insulation & protection page).', 'bad'); return sim.set(`el.gen.${i}.iso`, 0, `DG${i + 1}: lock removed, ready for service`); }
      if (g.phase !== 'stop' || g.cb) return ui.toast('Stop the generator and open its breaker first.', 'bad');
      return sim.set(`el.gen.${i}.iso`, 1, `DG${i + 1}: isolated and locked off`);
    }
    const m = s.m[k];
    if (m.iso) { if (working(k)) return ui.toast('People are working on this machine: the key of the padlock is with the working party.', 'bad'); return sim.set(`m.${k}.iso`, 0, `${MOTORS[k].name}: lock removed, isolator closed`); }
    if (m.on || m.cmd || m.stby) return ui.toast('Stop the motor first (and take it out of stand-by); start the stand-by unit before stopping a running pump.', 'bad');
    sim.set(`m.${k}.iso`, 1, `${MOTORS[k].name}: isolated and locked off`);
  };
  d.onclick = (e) => {
    const t = e.target.closest('[data-job],[data-lock],[data-start],[data-stop]'); if (!t) return;
    const ds = t.dataset;
    if (ds.lock) return lock(ds.lock);
    if (ds.job) { sel = ds.job; return; }
    if (ds.start) {
      const s = sim.s, j = JOB_BY_ID[ds.start];
      if (s.mt.jobs.length >= parties(s)) return ui.toast('All working parties are occupied.', 'bad');
      if (j.need.some((n) => !n[1](s))) return ui.toast('The permit is not complete.', 'bad');
      sim.set('mt.req', 'start:' + j.id, 'Permit to work signed: ' + j.name);
    }
    if (ds.stop) ui.confirm('Interrupt the work? The machine is closed up without result and the time is lost.', () => sim.set('mt.req', 'stop:' + ds.stop, 'Work interrupted: ' + JOB_BY_ID[ds.stop].name));
  };
  q('#rate').onchange = (e) => sim.set('mt.rate', +e.target.value, 'Maintenance work time scale');
  q('#crewN').onchange = (e) => sim.set('mt.crew', +e.target.value, 'Maintenance working parties');
  return {
    update(s) {
      const mt = s.mt;
      q('#rateRow').style.display = link.locked() ? 'none' : '';
      if (document.activeElement !== q('#rate')) q('#rate').value = mt.rate;
      if (document.activeElement !== q('#crewN')) q('#crewN').value = mt.crew;
      // work in progress
      setHtml(q('#prog'), mt.jobs.length ? mt.jobs.map((a) => {
        const j = JOB_BY_ID[a.id], f = Math.min(1, a.t / (j.h * 3600)), left = (j.h * 3600 - a.t) / mt.rate;
        return `<div style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:center"><b style="flex:1">${esc(j.name)}</b><span>${mmss(Math.round(left / 5) * 5)} left</span><button data-stop="${j.id}" style="padding:1px 8px">STOP</button></div>
          <div style="height:8px;background:#0b1117;border:1px solid var(--line);border-radius:4px;margin-top:4px"><div style="height:100%;width:${(f * 100).toFixed(0)}%;background:#4db8ff;border-radius:3px"></div></div></div>`;
      }).join('') : '<span style="color:var(--dim)">No work in progress.</span>');
      q('#crew').textContent = `${mt.jobs.length} of ${parties(s)} working part${parties(s) === 1 ? 'y' : 'ies'} occupied · ${mt.done} job${mt.done === 1 ? '' : 's'} completed${mt.unsafe ? ` · ${mt.unsafe} permit${mt.unsafe === 1 ? '' : 's'} broken during work` : ''}`;
      // permit of the selected job
      const j = JOB_BY_ID[sel];
      if (j) {
        const inWork = mt.jobs.some((a) => a.id === j.id), left = hoursLeft(s, j);
        const rows = j.need.map((n) => {
          const ok = n[1](s), k = n[2];
          const lk = k ? (k[0] === 'g' && !MOTORS[k] ? s.el.gen[+k.slice(1)].iso : s.m[k].iso) : 0;
          return `<div style="display:flex;gap:8px;align-items:center;padding:3px 0"><span style="width:16px;font-weight:700;color:${ok ? '#34d17a' : '#ff5a4d'}">${ok ? '✓' : '✗'}</span><span style="flex:1;color:var(--text)">${esc(n[0])}</span>${k ? `<button data-lock="${k}" style="padding:1px 8px" title="${esc(lockName(k))}">${lk ? 'REMOVE LOCK' : 'LOCK OFF'}</button>` : ''}</div>`;
        }).join('');
        const all = j.need.every((n) => n[1](s));
        setHtml(q('#permit'), `<div style="color:var(--text)"><b>${esc(j.name)}</b><br><span style="color:var(--dim)">${esc(j.sys)} · ${j.h} h of work, about ${Math.round(jobMinutes(s, j))} min on the simulator${j.int ? ` · every ${num(j.int)} running hours, ${left < 0 ? num(-left) + ' h overdue' : num(left) + ' h left'}` : ' · done on condition'}</span></div>
          <div style="margin:8px 0">${rows || '<span style="color:var(--dim)">No isolation needed: the work can be done with the plant in service.</span>'}</div>
          ${inWork ? '<b style="color:#4db8ff">Work in progress: keep every condition fulfilled.</b>' : `<button data-start="${j.id}" class="${all ? 'on' : ''}">SIGN THE PERMIT AND START THE WORK</button>`}`);
      }
      // job list
      const fs = q('#fsys').value, ft = q('#fst').value, fq = q('#fq').value.trim().toLowerCase();
      const list = JOBS.filter((x) => {
        const st = jobState(s, x);
        return (!fs || x.sys === fs) && (!fq || x.name.toLowerCase().includes(fq)) && (!ft || (ft === 'due' ? st === 'work' || st === 'over' || st === 'due' : !x.int)) || x.id === sel;
      });
      q('#cnt').textContent = `${list.length} of ${JOBS.length} jobs`;
      setHtml(q('#jobs'), `<thead><tr><th>Job</th><th>System</th><th style="text-align:right">Work</th><th style="text-align:right">Interval</th><th style="text-align:right">Hours left</th><th>State</th><th></th></tr></thead><tbody>` +
        (list.length ? list.map((x) => {
          const st = jobState(s, x), l = hoursLeft(s, x), [txt, col] = STATE[st];
          return `<tr${x.id === sel ? ' style="outline:1px solid #4db8ff"' : ''}><td>${esc(x.name)}</td><td style="color:var(--dim)">${esc(x.sys)}</td><td style="text-align:right">${x.h} h</td><td style="text-align:right">${x.int ? num(x.int) + ' h' : ''}</td><td style="text-align:right">${l === null ? '' : num(l)}</td><td style="font-weight:700;color:${col}">${txt}</td><td style="text-align:right"><button data-job="${x.id}" style="padding:1px 10px">PERMIT</button></td></tr>`;
        }).join('') : '<tr><td colspan="7" style="color:var(--dim)">No job matches the filter.</td></tr>') + '</tbody>');
      // record
      setHtml(q('#hist'), `<thead><tr><th>Time</th><th>Job</th><th>Result</th><th>Found</th></tr></thead><tbody>` + (mt.hist.length ? mt.hist.slice().reverse().map((r) => {
        const x = JOB_BY_ID[r.id];
        return `<tr><td>${hms(r.c)}</td><td>${esc(x ? x.name : r.id)}</td><td style="${r.res === 'unsafe' ? 'color:#ff5a4d;font-weight:700' : ''}">${RES[r.res] || r.res}</td><td>${r.res === 'done' ? (r.found.length ? esc(r.found.map((f) => (FAULT_BY_ID[f] ? FAULT_BY_ID[f].name : f)).join('; ')) : 'nothing abnormal found') : esc(r.why || '')}</td></tr>`;
      }).join('') : '<tr><td colspan="4" style="color:var(--dim)">No work done yet.</td></tr>') + '</tbody>');
      // running hours
      const row = (name, k, on) => `<tr><td>${esc(name)}</td><td style="text-align:right">${num(mt.h[k])}</td><td style="color:${on ? '#34d17a' : 'var(--dim)'}">${on ? 'running' : 'stopped'}</td></tr>`;
      setHtml(q('#hrs'), `<thead><tr><th>Machine</th><th style="text-align:right">Running hours</th><th>State</th></tr></thead><tbody>` +
        machinesOf(s).map((k) => row(machineName(s, k), k, MACHINES[k][1](s))).join('') + motorIds(s).map((k) => row(MOTORS[k].name, k, !!s.m[k].on)).join('') + '</tbody>');
    },
  };
}
