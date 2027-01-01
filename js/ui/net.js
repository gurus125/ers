// Classroom network client. Every station reports a status summary to the relay built into
// tools/serve.mjs and executes commands queued for it by an instructor station. On a plain static
// host (no relay) the client switches itself off after the first failed attempts.
import { SCENARIOS } from '../core/scenarios.js';
import { FAULT_BY_ID } from '../core/faults.js';
import { TELEGRAPH } from '../core/plant.js';
import { RELEASE } from '../core/version.js';
import { validate } from '../core/custom.js';
import { validateTraining, emptyTraining, forgetPerson } from '../core/training.js';
import { examBrief, forgetExams, validateExam } from '../core/exam-record.js';
import { alarmFigures, course, readCourse, slimCourse } from '../core/course.js';
import { canZip, unzip, zip } from '../core/zip.js';
import { harmless } from '../core/outside.js';
import { examView } from '../core/exam-run.js';
import { THING } from '../models/arrange.js';
import { waits } from './stations.js';

const rndId = () => 'st-' + Math.random().toString(36).slice(2, 10);
const session = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } return null; };
const post = (path, o, h) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(o) });
const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) || localStorage.getItem(k); sessionStorage.setItem(k, v); localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } return null; };

export const net = {
  id: null, name: '', available: null, fails: 0, pin: '', needPin: false, pinRequired: false, authed: false, stations: [], lastOk: 0, wantSnapshot: false, ui: null,
  who: { g: '', w: [] }, act: { k: '', real: 0 }, gact: { k: '', real: 0 }, outbox: [], courses: [], recs: [], seen: '', rev: 0,          // people at this station, real time of the running exercise and procedure, records to deliver
  extra: null, teamWant: 0, off: false,          // watch team (link.js): fields added to every report, number of stations that want this plant
  init(ui, o = {}) {
    this.ui = ui; this.rec = ui.rec;
    if (o.off) { this.off = true; this.available = false; this.id = o.id || ''; this.name = store('ers.name') || 'Screen'; return; }     // further screen of a station: the main window reports
    setInterval(() => { if (this.available !== true) this.reportResult(); }, 5000);
    const w = session('ers.who'); if (w && Array.isArray(w.w)) this.setWho(w.w, w.g);
    for (const n of ['act', 'gact']) { const a = session('ers.' + n); if (a && a.k) this[n] = { k: String(a.k), real: +a.real || 0 }; }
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
  /** The PIN of an instructor goes along in a header: an address may end in the log of a proxy. */
  key() { return this.pin ? { headers: { 'X-Ers-Pin': encodeURIComponent(this.pin) } } : {}; },
  summary() {
    const { sim, scn } = this.ui, s = sim.s, r = scn.active ? scn.score() : null;
    return {
      ic: s.name, scn: scn.active ? scn.active.title : '', score: r ? r.pct : null, ended: !!(s.scn && s.scn.ended), elapsed: s.scn ? Math.round((s.scn.ended || s.t) - s.scn.t0) : Math.round(s.t),
      ...waits(s), ...(s.scn && s.scn.pen ? { bo: s.scn.pen.blackout } : {}), alarms: s.al.n, unack: s.al.unack, rpm: Math.round(s.me.rpm), kn: +s.ship.kn.toFixed(1), bus: s.el.bus.live ? Math.round(s.el.bus.p) : -1, gens: s.el.gen.filter((g) => g.cb).length,
      ...(s.exam && s.exam.on ? { exam: examView(s) } : {}), speed: sim.speed, frozen: !!sim.frozen, ...(this.rec && this.rec.replaying ? { rp: 1 } : {}), faults: Object.keys(s.f).filter((k) => s.f[k]).length, sd: s.mec.sd ? 1 : 0, sld: s.mec.sld ? 1 : 0, order: TELEGRAPH[s.mec.bridgeOrder].short, page: (location.hash || '').slice(1), at: s.rnd && (s.rnd.on || s.rnd.in) ? String((THING[s.rnd.at || s.rnd.to] || { n: '' }).n).slice(0, 60) : '',
    };
  },
  async beat() {
    if (this.available === false) return;
    try {
      const payload = { id: this.id, name: this.name, summary: this.summary(), who: this.who.w, ...(this.extra ? this.extra() : {}) };
      if (this.wantSnapshot) { payload.snapshot = this.ui.sim.snapshot(); this.wantSnapshot = false; }
      const r = await fetch('api/station', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('relay ' + r.status);
      const j = await r.json();
      const first = this.available !== true;
      this.available = true; this.fails = 0; this.lastOk = Date.now(); this.pinRequired = !!j.pin; this.teamWant = +j.team || 0; this.keeps = !!j.rec;
      if (first && this.pinRequired) await this.auth();
      for (const c of j.cmds || []) this.exec(c);
      this.reportResult();
    } catch (e) { this.fails++; if (this.available === null && this.fails >= 2) this.available = false; }
  },
  /** Execute an instructor command on this station. Commands are validated: nothing is evaluated. */
  exec(c) {
    const { sim, scn } = this.ui, ui = this.ui;
    if (!c || typeof c !== 'object') return;
    const who = 'Instructor'; if (c.type !== 'restore') harmless(c);                 // a plant state passes the same gate in ui.restore
    // a member of a watch team shows the plant of another station: commands for the plant go to that station
    if (this.extra && this.extra().member) { if (c.type === 'msg') ui.toast(String(c.text || '').slice(0, 200), 'bridge'); return; }
    switch (c.type) {
      case 'loadIC': if (/^[a-z]+$/.test(c.ic || '')) ui.loadIC(c.ic).then(() => ui.go('overview')); break;
      case 'scenario': { if (c.def) { try { const d = validate(c.def); ui.loadIC(d.ic).then(() => { scn.startCustom(d, c.opt); ui.go('assess'); ui.toast(`${who} started: ${d.title}`, 'bridge'); }); } catch (e) { ui.toast('Exercise not accepted: ' + e.message, 'bad'); } break; }
        const sc = SCENARIOS.find((x) => x.id === c.id); if (sc) ui.loadIC(sc.ic).then(() => { scn.start(sc.id, c.opt); ui.go('assess'); ui.toast(`${who} started: ${sc.title}`, 'bridge'); }); break; }
      case 'guide': if (/^[a-z0-9]+$/i.test(c.id || '')) ui.guidePrepare(c.id); break;
      case 'finish': if (scn.active) scn.finish(); break;
      case 'freeze': sim.frozen = !!c.on; ui.toast(c.on ? `${who}: simulation frozen` : `${who}: simulation running`, 'bridge'); break;
      case 'speed': if ([1, 2, 5, 10, 30, 60].includes(c.x)) sim.speed = c.x; break;
      case 'fault': if (Object.prototype.hasOwnProperty.call(FAULT_BY_ID, c.id)) { const sev = Math.max(0, Math.min(1, +c.sev || 0)), dly = Math.max(0, Math.min(7200, +c.delay || 0)); if (sev && dly) sim.schedule(c.id, sev, dly); else sim.fault(c.id, sev); } break;
      case 'clearFaults': for (const id of Object.keys(sim.s.f)) sim.fault(id, 0); for (const e of [...(sim.s.sched || [])]) sim.unschedule(e.id); break;
      case 'bridge': if (TELEGRAPH[c.i]) sim.bridge(c.i); break;
      case 'msg': sim.log('BRIDGE ' + String(c.text || '').slice(0, 200), 'msg'); break;
      case 'env': if (['tSea', 'tAir', 'rh', 'weather', 'deckLoad', 'accHeat', 'inPort', 'cargoRate'].includes(c.k) && Number.isFinite(+c.v)) { sim.set('env.' + c.k, +c.v, null); sim.log(`INSTR  Environment ${c.k} = ${c.v}`, 'instr'); } break;
      case 'restore': try { const j = JSON.parse(c.json); if (j.scn) delete j.scn.copy; ui.restore(JSON.stringify(j)); ui.toast(`${who} loaded a plant state`, 'bridge'); } catch (e) { ui.toast('Cannot load state: ' + e.message, 'bad'); } break;
      case 'sendSnapshot': this.wantSnapshot = true; this.beat(); break;
      case 'sendRecording': this.keepRecording('now'); this.sendRecordings(); break;
      case 'ack': sim.ack(); break;
      case 'exam': if (c.op === 'ask') ui.examAsk(c.a, c.prep); else if (c.op === 'begin' || c.op === 'clear' || c.op === 'end') sim.exam(c.op, c.a); break;
      default: break;
    }
  },
  /** The finished exercise as a result record (score, objectives, penalties). */
  resultRecord() {
    const { sim, scn } = this.ui, s = sim.s, st = s.scn, sc = scn.active;
    if (!sc || !st || !st.ended || st.copy || this.member()) return null;         // a watch team has one result: the station that runs the plant reports it, the server adds the others
    const r = scn.score();
    return {
      key: `${sc.id}@${Math.round(st.t0)}-${Math.round(st.ended)}`, at: new Date().toISOString(), id: this.id, name: this.name, exercise: sc.id, title: sc.title, release: RELEASE.version,
      ...this.person(), ...(st.mode ? { mode: st.mode } : {}), ...(st.prog ? { prog: st.prog } : {}), ...(st.left ? { left: 1 } : {}), ...(st.again ? { again: 1 } : {}),
      ...(this.act.k === `${sc.id}@${Math.round(st.t0)}` ? { real: Math.round(this.act.real), hold: Math.round(this.act.hold || 0) } : { real: 0, hold: 0 }),
      score: r.pct, got: r.got, max: r.max, pen: r.pen, elapsed: st.ended - st.t0, blackouts: st.pen.blackout, shutdowns: st.pen.sd, slowdowns: st.pen.sld,
      tasks: sc.tasks.map((k, i) => ({ text: k.text, pts: k.pts, res: st.failed[i] ? 'not met' : st.done[i] !== undefined ? 'achieved' : 'open', t: st.failed[i] || st.done[i] || 0 })),
    };
  },
  /** Keep every finished exercise on this PC and hand it to the relay for the instructor / assessor. */
  async reportResult() {
    const r = this.rec?.replaying ? null : this.resultRecord();
    if (r && this.seen !== r.key) { this.seen = r.key; this.keepCourse(r); if (this.keeps) this.keepRecording(r.key); this.keep(r); }
    if (this.available !== true || this.sending) return;
    this.sending = true;
    try { while (this.outbox.length) { const q = await post('api/result', this.outbox[0], this.mine()); if (!q.ok && q.status !== 400) break; this.outbox.shift(); }
      while (!this.outbox.length && this.courses.length) { await post('api/course', this.courses[0], this.mine()); this.courses.shift(); } } catch (e) { /* retried on the next beat */ } finally { this.sending = false; }
    this.sendRecordings();
  },
  /** The recording of the exercise that has just ended (or of the one that runs, for an instructor who wants to look back). It is taken at once and compressed while the simulation goes on. */
  keepRecording(key) {
    const { sim, scn, rec } = this.ui; if (!canZip() || this.member() || !rec || rec.replaying) return;
    const x = { key, n: 0, blob: null }, sc = scn.active; this.recs = this.recs.filter((y) => y.key !== key).concat([x]).slice(-3);
    zip(rec.pieces({ station: this.name, exercise: sc ? sc.title : sim.s.name, release: RELEASE.version, saved: new Date().toISOString() }, 60)).then((b) => { x.blob = b; this.sendRecordings(); }).catch((e) => { this.recs = this.recs.filter((y) => y !== x); console.error('The recording was not compressed: ' + e.message); });
  },
  /** Recordings go one after the other, when the results are delivered. They are large: the results do not wait for them, and after three attempts one is given up. */
  async sendRecordings() {
    const x = this.recs[0]; if (this.available !== true || this.shipping || this.outbox.length || this.courses.length || !x || !x.blob) return;
    this.shipping = true;
    try { const q = await fetch(`api/recording?id=${encodeURIComponent(this.id)}&key=${encodeURIComponent(x.key)}`, { method: 'POST', headers: { 'Content-Type': 'application/gzip', ...this.mine() }, body: x.blob }); if (q.status === 503) x.n++; else x.n = 9; if (!q.ok && q.status !== 503) console.error('The recording was not kept: ' + ((await q.json().catch(() => ({}))).error || q.status)); }
    catch (e) { x.n++; } finally { this.shipping = false; if (x.n >= 3) this.recs = this.recs.filter((y) => y !== x); }
  },
  /** The course of the exercise follows its result to the server, where the instructor can open it later. Its alarms in numbers belong to the result. */
  keepCourse(r) {
    try { const { sim, scn, rec } = this.ui, c = course(sim.s, { tasks: scn.active.tasks, open: 1 }); r.al = alarmFigures(c); this.courses.push({ id: this.id, key: r.key, course: slimCourse(c, rec.track) }); if (this.courses.length > 5) this.courses.shift(); }
    catch (e) { console.error('The course of the exercise was not kept: ' + e.message); }
  },
  keep(r) {
    const l = this.localResults(); this.outbox.push(r); if (this.outbox.length > 50) this.outbox.shift();
    if (l.every((x) => x.key !== r.key)) try { localStorage.setItem('ers.results', JSON.stringify(l.concat([r]).slice(-400))); } catch (e) { /* storage unavailable */ }
  },
  member() { return !!(this.extra && this.extra().member); },
  /** The key of the plant of this station goes along with what it reports: the server takes a result only from the station itself. */
  mine() { return this.extra ? { 'X-Ers-Key': this.extra().pkey || '' } : {}; },
  // ---------------- people at the station, real time, guided procedures ----------------
  /** Who is at this station: [{ id, name }] of the group g, or names typed in without an identity. */
  setWho(w, g = '') {
    this.who = { g: String(g || '').slice(0, 40), w: (w || []).slice(0, 6).map((x) => ({ id: String((x && x.id) || '').slice(0, 40), name: String((x && x.name) || '').slice(0, 80) })).filter((x) => x.name) };
    session('ers.who', this.who);
  },
  person() { return this.who.w.length ? { who: this.who.w.map((x) => ({ ...x })), ...(this.who.g ? { grp: this.who.g } : {}) } : {}; },
  /** Called by the main loop: the real time an exercise or a procedure is worked on, and apart from it the time it is frozen. */
  clock(dt) {
    if (this.off || this.rec?.replaying) return;
    const { sim, scn, guide } = this.ui, s = sim.s, st = s.scn, d0 = Math.min(5, Math.max(0, dt)), d = sim.frozen ? 0 : d0;
    const run = (n, k) => { const a = this[n]; if (a.k !== k) this[n] = { k, real: 0, hold: 0 }; else if (k) { a.real += d; a.hold = (a.hold || 0) + d0 - d; } };
    if (scn.active && st) { if (!st.ended) run('act', `${scn.active.id}@${Math.round(st.t0)}`); } else run('act', '');
    if (!guide || !guide.follow) run('gact', ''); else if (guide.prog && guide.prog.next >= 0) run('gact', `${guide.follow}@${Math.round(guide.t0 || 0)}`);
    this.tock = (this.tock || 0) + d0; if (this.tock > 5) { this.tock = 0; session('ers.act', this.act); session('ers.gact', this.gact); }
  },
  /** A guided procedure carried out to its last step is kept like a result, without a score. */
  guideDone(g, t0) {
    if (this.off || this.member() || this.rec?.replaying) return;
    const s = this.ui.sim.s, k = `${g.id}@${Math.round(t0)}`;
    this.keep({ kind: 'guide', key: `guide:${k}-${Math.round(s.t)}`, at: new Date().toISOString(), id: this.id, name: this.name, exercise: g.id, title: g.title, release: RELEASE.version, ...this.person(), real: this.gact.k === k ? Math.round(this.gact.real) : 0, elapsed: s.t - t0 });
    this.reportResult();
  },
  // ---------------- training data: on the server of the classroom, or in this browser ----------------
  async training() {
    if (this.available === true) {
      const r = await fetch('api/training', this.key()); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status);
      const j = await r.json(); this.rev = j.rev; return validateTraining(j.data);
    }
    let o = null; try { o = JSON.parse(localStorage.getItem('ers.training') || 'null'); } catch (e) { o = null; }
    return o ? validateTraining(o) : emptyTraining();
  },
  async saveTraining(data) {
    if (this.available === true) {
      const r = await post('api/training', { pin: this.pin, rev: this.rev, data });
      if (r.status === 409) throw new Error('Changed on another instructor station in the meantime: the page shows the new state, enter the change again');
      if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status);
      this.rev = (await r.json()).rev; return;
    }
    try { localStorage.setItem('ers.training', JSON.stringify(data)); } catch (e) { throw new Error('This browser does not store data for the page'); }
  },
  /** Names of the active group for the stations: { group: { id, title, prog, from }, programme, trainees: [{ id, name }] } or null. */
  async roster() {
    if (this.available === true) { const r = await fetch('api/roster?id=' + encodeURIComponent(this.id)); if (!r.ok) throw new Error('relay ' + r.status); return (await r.json()).roster; }
    const d = await this.training(), g = d.groups.find((x) => x.id === d.active); if (!g) return null;
    return { group: { id: g.id, title: g.title, prog: g.prog, from: g.from }, programme: d.programmes.find((p) => p.id === g.prog) || null, trainees: g.trainees.map((t) => ({ id: t.id, name: t.name })) };
  },
  /** All results without their objectives: what the evaluation of a group needs. */
  async briefResults() {
    if (this.available !== true) return this.localResults();
    const r = await fetch('api/results?brief=1', this.key()); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status);
    return (await r.json()).results;
  },
  /** Take the name of a person out of all results. */
  async forget(t) {
    const l = this.localResults(), n0 = forgetPerson(l, t); if (n0) try { localStorage.setItem('ers.results', JSON.stringify(l)); } catch (e) { /* storage unavailable */ }
    const x = this.localExams(), m0 = forgetExams(x, t); if (m0) try { localStorage.setItem('ers.exams', JSON.stringify(x)); } catch (e) { /* storage unavailable */ }
    if (this.available !== true) return n0 + m0;
    const r = await post('api/forget', { pin: this.pin, id: t.id, name: t.name }); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status);
    return (await r.json()).n;
  },
  // ---------------- examinations: on the server of the classroom, or in this browser ----------------
  localExams() { try { return JSON.parse(localStorage.getItem('ers.exams') || '[]').map(validateExam).filter(Boolean); } catch (e) { return []; } },
  async exams() {
    if (this.available !== true) return this.localExams().map(examBrief);
    const r = await fetch('api/exams', this.key()); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status); return (await r.json()).exams;
  },
  async exam(id) {
    if (this.available !== true) { const r = this.localExams().find((x) => x.id === id); if (!r) throw new Error('This examination is not in this browser'); return r; }
    const r = await fetch('api/exam?id=' + encodeURIComponent(id), this.key()); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status); return validateExam(await r.json());
  },
  async saveExam(rec) {
    if (this.available === true) { const r = await post('api/exam', { pin: this.pin, rec }); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : (await r.json().catch(() => ({}))).error || 'relay ' + r.status); return; }
    const l = this.localExams().filter((x) => x.id !== rec.id).concat([rec]); try { localStorage.setItem('ers.exams', JSON.stringify(l)); } catch (e) { throw new Error('This browser has no room for another examination: save the records as a file, then remove old ones'); }
  },
  /** The course kept with a result: { c, tr }. */
  async course(r) {
    const q = await fetch(`api/course?station=${encodeURIComponent(r.station || '')}&key=${encodeURIComponent(r.key || '')}`, this.key()); if (!q.ok) throw new Error(q.status === 403 ? 'Instructor PIN required' : (await q.json().catch(() => ({}))).error || 'relay ' + q.status);
    const o = readCourse(harmless(await q.json())); if (!o) throw new Error('This course cannot be read'); return o;
  },
  /** The recording kept with a result, or what a station has recorded so far: the text for the recorder. */
  async recording(r) {
    const q = await fetch(`api/recording?station=${encodeURIComponent(r.station || '')}&key=${encodeURIComponent(r.key || '')}`, this.key()); if (!q.ok) throw new Error(q.status === 403 ? 'Instructor PIN required' : (await q.json().catch(() => ({}))).error || 'relay ' + q.status);
    return unzip(await q.blob());
  },
  /** Asks a station for its recording so far and waits for it. */
  async lookBack(id) {
    await this.send([id], { type: 'sendRecording' });
    for (let i = 0; i < 20; i++) { await new Promise((ok) => setTimeout(ok, 700)); const st = (await this.list()).find((x) => x.id === id); if (st && st.lookAge !== null && st.lookAge < 700 * (i + 2) + 2500) return this.recording({ station: id, key: 'now' }); }
    throw new Error('Station did not answer');
  },
  localResults() { try { return JSON.parse(localStorage.getItem('ers.results') || '[]'); } catch (e) { return []; } },
  /** The table of all results as a file. */
  async csv() { const r = await fetch('api/results.csv', this.key()); if (!r.ok) throw new Error(r.status === 403 ? 'Instructor PIN required' : 'relay ' + r.status); return r.blob(); },
  async results() { const r = await fetch('api/results', this.key()); if (!r.ok) throw new Error('relay ' + r.status); return (await r.json()).results; },
  async say(text) { const r = await fetch('api/talk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: this.id, name: this.name, text }) }); if (!r.ok) throw new Error('relay ' + r.status); },
  /** Messages of the classroom. A PIN that has not been accepted is not sent again and again (here and in list()). */
  async talk() { const r = await fetch('api/talk?id=' + encodeURIComponent(this.id), this.authed ? this.key() : {}); if (!r.ok) throw new Error('relay ' + r.status); return (await r.json()).talk; },
  // ---------------- instructor side ----------------
  async list() {
    const r = await fetch('api/stations', this.authed ? this.key() : {}); if (!r.ok) throw new Error('relay ' + r.status);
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
      const r = await fetch('api/snapshot?id=' + encodeURIComponent(id), this.key());
      if (r.ok) { const st = (await this.list()).find((x) => x.id === id); if (st && st.snapAge !== null && st.snapAge < 6000) return await r.text(); }
    }
    throw new Error('Station did not answer');
  },
};
