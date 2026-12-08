// Classroom network client. Every station reports a status summary to the relay built into
// tools/serve.mjs and executes commands queued for it by an instructor station. On a plain static
// host (no relay) the client switches itself off after the first failed attempts.
import { SCENARIOS } from '../core/scenarios.js';
import { FAULT_BY_ID } from '../core/faults.js';
import { TELEGRAPH } from '../core/plant.js';
import { RELEASE } from '../core/version.js';
import { validate } from '../core/custom.js';

const rndId = () => 'st-' + Math.random().toString(36).slice(2, 10);
const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) || localStorage.getItem(k); sessionStorage.setItem(k, v); localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } return null; };

export const net = {
  id: null, name: '', available: null, fails: 0, pin: '', needPin: false, pinRequired: false, authed: false, stations: [], lastOk: 0, wantSnapshot: false, ui: null,
  extra: null, teamWant: 0, off: false,          // watch team (link.js): fields added to every report, number of stations that want this plant
  init(ui, o = {}) {
    this.ui = ui; this.rec = ui.rec;
    if (o.off) { this.off = true; this.available = false; this.id = o.id || ''; this.name = store('ers.name') || 'Screen'; return; }     // further screen of a station: the main window reports
    setInterval(() => { if (this.available !== true) this.reportResult(); }, 5000);
    let id = null; try { id = sessionStorage.getItem('ers.station'); } catch (e) { /* ignore */ }
    if (!id) { id = rndId(); try { sessionStorage.setItem('ers.station', id); } catch (e) { /* ignore */ } }
    this.id = id; this.name = store('ers.name') || 'Station ' + id.slice(3, 6).toUpperCase();
    try { this.pin = sessionStorage.getItem('ers.pin') || ''; } catch (e) { /* ignore */ }
    if (location.protocol.startsWith('http')) { this.beat(); setInterval(() => this.beat(), 2000); } else this.available = false;
  },
  setName(n) { this.name = String(n).slice(0, 40) || this.name; store('ers.name', this.name); },
  setPin(p) { this.pin = p; try { sessionStorage.setItem('ers.pin', p); } catch (e) { /* ignore */ } return this.auth(); },
  /** Check the stored PIN with the relay. Stations without the instructor PIN are trainee stations. */
  async auth() {
    try {
      const r = await fetch('api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: this.pin }) });
      const j = await r.json(); this.pinRequired = !!j.pin; this.authed = !!j.ok;
    } catch (e) { this.authed = false; }
    return this.authed;
  },
  /** True on a trainee station of a PIN-protected classroom: instructor functions are hidden. */
  locked() { return this.available === true && this.pinRequired && !this.authed; },
  summary() {
    const { sim, scn } = this.ui, s = sim.s, r = scn.active ? scn.score() : null;
    return {
      ic: s.name, scn: scn.active ? scn.active.title : '', score: r ? r.pct : null, ended: !!(s.scn && s.scn.ended), elapsed: s.scn ? Math.round((s.scn.ended || s.t) - s.scn.t0) : Math.round(s.t),
      alarms: s.al.n, unack: s.al.unack, rpm: Math.round(s.me.rpm), kn: +s.ship.kn.toFixed(1), bus: s.el.bus.live ? Math.round(s.el.bus.p) : -1, gens: s.el.gen.filter((g) => g.cb).length,
      speed: sim.speed, frozen: !!sim.frozen, faults: Object.keys(s.f).filter((k) => s.f[k]).length, sd: s.mec.sd ? 1 : 0, sld: s.mec.sld ? 1 : 0, order: TELEGRAPH[s.mec.bridgeOrder].short, page: (location.hash || '').slice(1),
    };
  },
  async beat() {
    if (this.available === false) return;
    try {
      const payload = { id: this.id, name: this.name, summary: this.summary(), ...(this.extra ? this.extra() : {}) };
      if (this.wantSnapshot) { payload.snapshot = this.ui.sim.snapshot(); this.wantSnapshot = false; }
      const r = await fetch('api/station', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('relay ' + r.status);
      const j = await r.json();
      const first = this.available !== true;
      this.available = true; this.fails = 0; this.lastOk = Date.now(); this.pinRequired = !!j.pin; this.teamWant = +j.team || 0;
      if (first && this.pinRequired) await this.auth();
      for (const c of j.cmds || []) this.exec(c);
      this.reportResult();
    } catch (e) { this.fails++; if (this.available === null && this.fails >= 2) this.available = false; }
  },
  /** Execute an instructor command on this station. Commands are validated: nothing is evaluated. */
  exec(c) {
    const { sim, scn } = this.ui, ui = this.ui;
    if (!c || typeof c !== 'object') return;
    const who = 'Instructor';
    // a member of a watch team shows the plant of another station: commands for the plant go to that station
    if (this.extra && this.extra().member) { if (c.type === 'msg') ui.toast(String(c.text || '').slice(0, 200), 'bridge'); return; }
    switch (c.type) {
      case 'loadIC': if (/^[a-z]+$/.test(c.ic || '')) ui.loadIC(c.ic).then(() => ui.go('overview')); break;
      case 'scenario': { if (c.def) { try { const d = validate(c.def); ui.loadIC(d.ic).then(() => { scn.startCustom(d); ui.go('assess'); ui.toast(`${who} started: ${d.title}`, 'bridge'); }); } catch (e) { ui.toast('Exercise not accepted: ' + e.message, 'bad'); } break; }
        const sc = SCENARIOS.find((x) => x.id === c.id); if (sc) ui.loadIC(sc.ic).then(() => { scn.start(sc.id); ui.go('assess'); ui.toast(`${who} started: ${sc.title}`, 'bridge'); }); break; }
      case 'finish': if (scn.active) scn.finish(); break;
      case 'freeze': sim.frozen = !!c.on; ui.toast(c.on ? `${who}: simulation frozen` : `${who}: simulation running`, 'bridge'); break;
      case 'speed': if ([1, 2, 5, 10, 30, 60].includes(c.x)) sim.speed = c.x; break;
      case 'fault': if (Object.prototype.hasOwnProperty.call(FAULT_BY_ID, c.id)) { const sev = Math.max(0, Math.min(1, +c.sev || 0)), dly = Math.max(0, Math.min(7200, +c.delay || 0)); if (sev && dly) sim.schedule(c.id, sev, dly); else sim.fault(c.id, sev); } break;
      case 'clearFaults': for (const id of Object.keys(sim.s.f)) sim.fault(id, 0); for (const e of [...(sim.s.sched || [])]) sim.unschedule(e.id); break;
      case 'bridge': if (TELEGRAPH[c.i]) sim.bridge(c.i); break;
      case 'msg': sim.log('BRIDGE ' + String(c.text || '').slice(0, 200), 'msg'); break;
      case 'env': if (['tSea', 'tAir', 'rh', 'weather', 'deckLoad', 'accHeat', 'inPort', 'cargoRate'].includes(c.k) && Number.isFinite(+c.v)) { sim.set('env.' + c.k, +c.v, null); sim.log(`INSTR  Environment ${c.k} = ${c.v}`, 'instr'); } break;
      case 'restore': try { ui.restore(c.json); scn.attach(); ui.toast(`${who} loaded a plant state`, 'bridge'); } catch (e) { ui.toast('Cannot load state: ' + e.message, 'bad'); } break;
      case 'sendSnapshot': this.wantSnapshot = true; this.beat(); break;
      case 'ack': sim.ack(); break;
      default: break;
    }
  },
  /** The finished exercise as a result record (score, objectives, penalties). */
  resultRecord() {
    const { sim, scn } = this.ui, s = sim.s, st = s.scn, sc = scn.active;
    if (!sc || !st || !st.ended) return null;
    const r = scn.score();
    return {
      key: `${sc.id}@${Math.round(st.t0)}-${Math.round(st.ended)}`, at: new Date().toISOString(), id: this.id, name: this.name, exercise: sc.id, title: sc.title, release: RELEASE.version,
      score: r.pct, got: r.got, max: r.max, pen: r.pen, elapsed: st.ended - st.t0, blackouts: st.pen.blackout, shutdowns: st.pen.sd, slowdowns: st.pen.sld,
      tasks: sc.tasks.map((k, i) => ({ text: k.text, pts: k.pts, res: st.failed[i] ? 'not met' : st.done[i] !== undefined ? 'achieved' : 'open', t: st.failed[i] || st.done[i] || 0 })),
    };
  },
  /** Keep every finished exercise on this PC and hand it to the relay for the instructor / assessor. */
  async reportResult() {
    const r = this.resultRecord(); if (!r || this.rec?.replaying) return;
    if (this.sent !== r.key && this.localResults().every((x) => x.key !== r.key)) {
      try { localStorage.setItem('ers.results', JSON.stringify(this.localResults().concat([r]).slice(-200))); } catch (e) { /* storage unavailable */ }
    }
    if (this.sent === r.key || this.available !== true) return;
    try { const q = await fetch('api/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) }); if (q.ok) this.sent = r.key; } catch (e) { /* retried on the next beat */ }
  },
  localResults() { try { return JSON.parse(localStorage.getItem('ers.results') || '[]'); } catch (e) { return []; } },
  async results() { const r = await fetch('api/results?pin=' + encodeURIComponent(this.pin)); if (!r.ok) throw new Error('relay ' + r.status); return (await r.json()).results; },
  async say(text) { const r = await fetch('api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: this.id, name: this.name, text }) }); if (!r.ok) throw new Error('relay ' + r.status); },
  async talk() { const r = await fetch(`api/talk?id=${encodeURIComponent(this.id)}&pin=${encodeURIComponent(this.pin)}`); if (!r.ok) throw new Error('relay ' + r.status); return (await r.json()).talk; },
  // ---------------- instructor side ----------------
  async list() {
    const r = await fetch('api/stations'); if (!r.ok) throw new Error('relay ' + r.status);
    this.stations = (await r.json()).stations; return this.stations;
  },
  async send(to, cmd) {
    const r = await fetch('api/command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, cmd, pin: this.pin, from: cmd && cmd.includeSelf ? '' : this.id }) });
    if (r.status === 403) { this.needPin = true; throw new Error('Instructor PIN required or wrong'); }
    if (!r.ok) throw new Error('relay ' + r.status);
    this.needPin = false; return (await r.json()).queued;
  },
  async fetchSnapshot(id) {
    await this.send([id], { type: 'sendSnapshot' });
    for (let i = 0; i < 12; i++) {
      await new Promise((ok) => setTimeout(ok, 700));
      const r = await fetch('api/snapshot?id=' + encodeURIComponent(id) + '&pin=' + encodeURIComponent(this.pin));
      if (r.ok) { const st = (await this.list()).find((x) => x.id === id); if (st && st.snapAge !== null && st.snapAge < 6000) return await r.text(); }
    }
    throw new Error('Station did not answer');
  },
};
