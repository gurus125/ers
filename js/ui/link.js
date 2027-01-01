// One plant on several screens and several stations.
//
// The window that runs the model is the HOST of its plant. Other windows show pages of the same
// plant as PANELS:
//   - a "screen": a further browser window of the same PC (second or third monitor of a station),
//     linked through a BroadcastChannel - this works on any web host;
//   - a "member": another PC of the watch team, linked through the classroom relay of
//     tools/serve.mjs (stream of plant states to the members, their commands back to the host).
// A panel does not run the model. It shows the plant state published by the host and sends every
// operator action to the host, where it passes through the normal, recorded command interface.
// The host stays the single source of truth: one event log, one recording, one assessment.
//
// A frame is one line of JSON. The first frame for a new listener is complete (state and event
// log). The following ones carry only what changed: the state is compared in pieces of two levels
// (s.me.rpm, s.sg.rudder; three for the alarm channels s.al.st.<tag> and the motors s.m.<id>.<field>), values rounded to five
// significant digits, plus the new log entries. This makes a frame about 9 kB instead of 59 kB at sea.
// A panel that misses a frame notices the gap in the numbering and asks for a complete one.
import { net } from './net.js';
import { validate } from '../core/custom.js';
import { SCENARIOS } from '../core/scenarios.js';
import { COMMANDS } from '../core/sim.js';
import { forInstructor, plainAct } from '../core/actions.js';
import { harmless } from '../core/outside.js';

const CMD = [...COMMANDS.filter((n) => n !== 'exercise'), 'log'];      // reports and the end of an exercise have messages of their own, with their rights
const INSTR_CMD = ['fault', 'schedule', 'unschedule'];                 // instructor functions
const PROTECTED = ['ver', 't', 'clock', 'seed', 'f', 'scn', 'log', 'sched', 'name', 'al', 'rnd', 'exam', 'readings'];   // not settable from another station (al: only the channel test)
const SPEEDS = [1, 2, 5, 10, 30, 60];
const PERIOD = 200;                                                    // ms between frames
export const ROLES = ['Control room', 'Engine room', 'Switchboard', 'Bridge', 'Observer'];
const ROLE_PAGE = { 'Control room': 'ecr', 'Engine room': 'overview', Switchboard: 'msb', Bridge: 'bridge', Observer: 'overview', Instructor: 'overview' };
const TIMES = new Set(['t', 't0', 'clock', 'c', 'ended', 'at']);              // times keep their hundredths, everything else five digits
const num = (k, v) => (Number.isInteger(v) ? v : TIMES.has(k) ? Math.round(v * 100) / 100 : +v.toPrecision(5));
const rep = (k, v) => (typeof v === 'number' ? num(k, v) : v);
const js = (k, v) => (typeof v === 'number' ? (Number.isFinite(v) ? String(num(k, v)) : 'null') : JSON.stringify(v, rep));
/** Name of a call between two people for the relay: the same at both ends. */
export const voiceId = (c) => `${c.id}-${Math.round(c.t0)}`;
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
/** The state in pieces: path -> JSON text. */
function pieces(s) {
  const cur = {};
  for (const k of Object.keys(s)) {
    if (k === 'log') continue;
    const v = s[k];
    if (!plain(v)) { const j = js(k, v); if (j !== undefined) cur[k] = j; continue; }
    for (const k2 of Object.keys(v)) {
      const v2 = v[k2];
      if (k === 'al' && k2 === 'st' && plain(v2)) { for (const k3 of Object.keys(v2)) { const j = js(k3, v2[k3]); if (j !== undefined) cur[`al.st.${k3}`] = j; } continue; }
      if (k === 'm' && plain(v2)) { for (const k3 of Object.keys(v2)) { const j = js(k3, v2[k3]); if (j !== undefined) cur[`m.${k2}.${k3}`] = j; } continue; }   // motors field by field: speed, current and heating change all the time
      const j = js(k2, v2); if (j !== undefined) cur[`${k}.${k2}`] = j;
    }
  }
  return cur;
}
/** Apply the changed pieces of a frame to the state shown by a panel. */
export function patch(s, gone, put) {
  for (const path of gone || []) {
    const p = String(path).split('.'); if (p.some((k) => BAD.has(k))) continue;
    let o = s; for (let i = 0; i < p.length - 1 && o; i++) o = plain(o[p[i]]) ? o[p[i]] : null;
    if (o) delete o[p[p.length - 1]];
  }
  for (const path of Object.keys(put || {})) {
    const p = path.split('.'); if (p.length > 3 || p.some((k) => BAD.has(k))) continue;
    let o = s; for (let i = 0; i < p.length - 1; i++) { if (!plain(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
    o[p[p.length - 1]] = put[path];
  }
}
const rid = () => Math.random().toString(36).slice(2, 10);
const enc = encodeURIComponent;
const post = (url, obj) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } return null; };

/** Builds the frames of one transport: a complete state first, then the changed parts only. */
class Publisher {
  constructor() { this.reset(); }
  reset() { this.cache = {}; this.n = 0; this.full = true; this.add = []; this.logSeq = 0; this.logRef = null; this.replies = []; }
  frame(head, s) {
    const full = this.full || s.log !== this.logRef;
    const cur = pieces(s), old = this.cache;
    let body = '';
    const h = { k: 'state', ...head, n: ++this.n, full: full ? 1 : 0 };
    if (full) {
      for (const k of Object.keys(s)) { if (k === 'log') continue; const j = js(k, s[k]); if (j !== undefined) body += (body ? ',' : '') + JSON.stringify(k) + ':' + j; }
      h.log = s.log; this.logSeq = s.log.length;
    } else {
      for (const p of Object.keys(cur)) if (old[p] !== cur[p]) body += (body ? ',' : '') + JSON.stringify(p) + ':' + cur[p];
      const gone = Object.keys(old).filter((p) => !(p in cur)); if (gone.length) h.x = gone;
      h.logAdd = this.add; this.logSeq += this.add.length;
    }
    h.logSeq = this.logSeq;
    if (this.replies.length) h.res = this.replies;
    this.cache = cur; this.add = []; this.replies = []; this.full = false; this.logRef = s.log;
    return JSON.stringify(h).slice(0, -1) + (full ? ',"s":{' : ',"p":{') + body + '}}';
  }
}

export const link = {
  role: 'host',            // 'host' runs the model · 'screen' further window of this PC · 'member' PC of a watch team
  panel: false,            // true when this window shows the plant of another one
  hostId: '', hostName: '', myRole: '', inst: false, pid: 'p-' + rid(),
  // ---- towards the listeners of this window ----
  screens: new Map(),      // further windows of this PC: id -> last time heard
  local: new Publisher(), remote: new Publisher(),
  team: { code: '', key: '', members: [], n: 0, es: null, busy: false, said: '[]' }, onVoice: null,
  epoch: 0, lastPub: 0, chain: Promise.resolve(),
  // ---- as a panel ----
  rx: { frozen: false, speed: 1, replay: false, locked: false, pin: false }, synced: false, n: 0, logSeq: 0, lastRx: 0, lastAsk: -1e9, es: null, token: '', stash: null, saved: null, out: [], sending: false, tries: 0,

  /** Connect the link to the simulator of this window (also used by the automatic tests, without a browser). */
  bind(ui, app) {
    this.ui = ui; this.app = app;
    const sim = ui.sim, prev = sim.onLog;
    sim.onLog = (text, kind, e) => { if (prev) prev(text, kind, e); if (e && !this.panel) { if (this.screens.size) this.local.add.push(e); if (this.team.n) this.remote.add.push(e); } };
  },
  init(ui, app) {
    this.bind(ui, app);
    try { this.bc = new BroadcastChannel('ers-plant'); this.bc.onmessage = (e) => this.onLocal(e.data); } catch (e) { this.bc = null; }
    window.addEventListener('pagehide', () => { if (this.role === 'screen' && this.bc) this.bc.postMessage({ k: 'bye', host: this.hostId, from: this.pid }); });
    const q = new URLSearchParams(location.search);
    if (q.has('screen')) return this.beScreen(q.get('screen'));
    this.team.key = ss('ers.pkey') || (rid() + rid()); ss('ers.pkey', this.team.key);
    this.team.code = ss('ers.tcode') || '';
    // every report to the relay registers the plant of this station; with a team code other stations may join it
    net.extra = () => (this.panel ? { pkey: this.team.key, tcode: '', member: { host: this.hostId, name: this.hostName, role: this.myRole } } : { pkey: this.team.key, tcode: this.team.code });
    let j = null; try { j = JSON.parse(ss('ers.team') || 'null'); } catch (e) { j = null; }
    if (j && j.host) this.join(j.host, j.auth || {}, j.role || '', true).catch(() => ss('ers.team', null));
    return undefined;
  },
  /** Number of windows and stations that show the plant of this station. */
  listeners() { return this.screens.size + this.team.n; },
  me() { return this.role === 'member' ? net.id : this.pid; },
  /** May this station use instructor functions on the plant it shows? */
  locked() { return this.role === 'screen' ? this.rx.locked : this.role === 'member' ? this.rx.pin && !this.inst : net.locked(); },

  // ================================================================ host: publish
  head() {
    const { sim, rec } = this.ui;
    return { host: net.id, name: net.name, frozen: sim.frozen ? 1 : 0, speed: sim.speed, replay: rec.replaying ? 1 : 0, epoch: this.epoch, locked: net.locked() ? 1 : 0, pin: net.pinRequired ? 1 : 0 };
  },
  tick(now) {
    for (const [id, t] of this.screens) if (now - t > 6000) this.screens.delete(id);
    if (this.panel) return this.panelTick(now);
    this.teamTick();
    if (now - this.lastPub < PERIOD) return undefined;
    this.lastPub = now;
    const s = this.ui.sim.s;
    if (this.screens.size && this.bc) this.bc.postMessage({ k: 'frame', host: net.id, text: this.local.frame(this.head(), s) });
    else if (!this.screens.size && !this.local.full) this.local.reset();
    if (this.team.n && this.team.es && !this.team.busy) this.publish(this.remote.frame(this.head(), s));
    else if (!this.team.n && !this.remote.full) this.remote.reset();
    return undefined;
  },
  /** Message from another window of this PC. */
  onLocal(m) {
    if (!m || typeof m !== 'object') return;
    if (this.role === 'screen') {
      if (m.k === 'frame' && this.hostId && m.host === this.hostId) this.onFrame(m.text);
      else if (m.k === 'iam' && !this.hostId && m.to === this.pid) { this.hostId = m.host; this.hello(); }       // address typed by hand: the first station that answers
      return;
    }
    if (m.k === 'frame' || m.k === 'iam') return;
    if (m.k === 'who') { this.bc.postMessage({ k: 'iam', host: net.id, name: net.name, to: m.from }); return; }
    if (!m.host || m.host !== net.id) return;                      // for another station running in this browser
    if (m.k === 'bye') { this.screens.delete(m.from); return; }
    if (!this.screens.has(m.from) || m.k === 'hello' || m.k === 'sync') { this.local.full = true; if (this.panel) this.ask(true); }
    this.screens.set(m.from, performance.now());
    if (m.k === 'cmd' || m.k === 'ctl' || m.k === 'station') { if (this.panel) this.send(m); else this.exec(m, { id: m.from, name: net.name, role: '', inst: !net.locked(), local: true }); }
  },
  /** Execute a command that came from a panel. Everything is checked: nothing is evaluated. */
  exec(m, who) {
    const { sim, scn, rec } = this.ui;
    const say = (text, cls = 'bad') => { (who.local ? this.local : this.remote).replies.push({ to: who.id, text: String(text).slice(0, 300), cls }); };
    const instr = who.inst || (!who.local && !net.pinRequired);         // without a PIN every station may use the instructor functions
    try {
      if (!m || typeof m !== 'object') return undefined;
      if (m.k === 'sync') { (who.local ? this.local : this.remote).full = true; return undefined; }
      if (who.role === 'Observer') return say('Observer: this station only watches the plant');
      if (m.k === 'cmd') {
        if (!CMD.includes(m.m) || !Array.isArray(m.a) || m.a.length > 4 || JSON.stringify(m.a).length > 400000) return undefined;
        harmless(m.a);
        if (INSTR_CMD.includes(m.m) && !instr) return say('Instructor function: not available on this station');
        if (m.m === 'bridge' && !who.local && !instr && who.role !== 'Bridge') return say('Telegraph orders are given by the bridge station or by the instructor');
        if (m.m === 'set') {
          const path = String(m.a[0]); if (!/^[A-Za-z0-9_.]+$/.test(path)) return undefined;
          const top = path.split('.')[0], chTest = path === 'al.test' || path === 'al.testT';
          if (!who.local && ((PROTECTED.includes(top) && !chTest) || (top === 'env' && !instr) || (top === 'mt' && path !== 'mt.req' && !instr) || (top === 'orb' && path !== 'orb.req'))) return say('Not available on this station');   // maintenance records and work rate belong to the instructor
          if (!(top in sim.s)) return undefined;
        }
        if (m.m === 'log') {
          const kind = ['action', 'bridge', 'msg2'].concat(instr ? ['instr', 'msg'] : []).includes(m.a[1]) ? m.a[1] : 'action';
          sim.actor = who.local ? '' : who.role || who.name || '';
          sim.log(String(m.a[0]).replace(/[\u0000-\u001f]/g, ' ').slice(0, 300), kind);
          return undefined;
        }
        sim.actor = who.local ? '' : who.role || who.name || '';
        if (((m.m === 'com' && m.a[0] === 'ear') || (m.m === 'exam' && !['answer', 'done'].includes(m.a[0]))) && !instr) return say('Instructor function: not available on this station');
        if (m.m === 'act') { if (!plainAct(...m.a)) return undefined; if (forInstructor(m.a[0], m.a[1]) && !instr) return say('The instructor sets this'); m.a[3] = String(m.a[3] || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 200); }
        if (m.m === 'com' || m.m === 'round') m.a[1] = { ...(plain(m.a[1]) ? m.a[1] : {}), who: who.local ? net.id : who.id };            // who speaks is not taken from the command
        const r = sim[m.m](...m.a);
        if (typeof r === 'string' && r) say(r);
      } else if (m.k === 'ctl') {
        if (!who.local && !instr) return say('The time controls belong to the station that runs the plant');
        if (rec.replaying) return undefined;
        if (m.frozen !== undefined) sim.frozen = !!m.frozen;
        if (SPEEDS.includes(m.speed)) sim.speed = m.speed;
      } else if (m.k === 'station') {
        const c = m.c && typeof m.c === 'object' ? m.c : {}; if (!who.local && c.type !== 'restore') harmless(c);
        if (c.type === 'report') { if (scn.active) { sim.actor = who.local ? '' : who.role || who.name || ''; const ok = scn.report(String(c.id)); say(ok === null ? 'replay: plant is read-only' : ok ? 'Fault report confirmed' : 'Fault report not confirmed', ok ? '' : 'bad'); } return undefined; }
        if (!who.local && !instr) return say('Initial conditions and exercises are controlled from the station that runs the plant, or by the instructor');
        this.chain = this.chain.then(() => this.station(c)).catch((e) => say('Not accepted: ' + e.message));
      }
    } catch (e) { /* malformed command: ignored */ } finally { sim.actor = ''; }
    return undefined;
  },
  /** Functions of the shell (not of the plant) asked for by a panel. They are carried out one after the other. */
  async station(c) {
    const { sim, scn } = this.ui, ui = this.ui;
    switch (c.type) {
      case 'loadIC': if (/^[a-z]+$/.test(c.ic || '')) await ui.loadIC(c.ic); break;
      case 'guide': if (/^[a-z0-9]+$/i.test(c.id || '')) await ui.guideLoad(c.id); break;
      case 'start': if (SCENARIOS.some((x) => x.id === c.id)) scn.start(c.id, c.opt); break;
      case 'startCustom': scn.startCustom(validate(c.def), c.opt); break;
      case 'stop': scn.stop(); break;
      case 'finish': if (scn.active) scn.finish(); break;
      case 'restore': ui.restore(String(c.json)); break;
      case 'ff': sim.run(Math.max(0, Math.min(3600, +c.sec || 0))); break;
      case 'replay': ui.replay(); break;
      case 'examAsk': await ui.examAsk(c.a, c.prep); break;
      default: break;
    }
  },

  // ================================================================ host: watch team over the relay
  /** Open this plant for a team (code of 3 to 12 characters) or close it (empty code). */
  setCode(code) {
    this.team.code = String(code || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12); ss('ers.tcode', this.team.code || null);
    net.beat();
  },
  teamTick() {
    const t = this.team;
    // the relay tells with every report how many stations want this plant (net.js: beat)
    const want = net.teamWant > 0 || !!t.code;
    if (want && !t.es && net.available === true) this.hostStream();
    if (!want && t.es) { t.es.close(); t.es = null; t.members = []; t.n = 0; }
    if (t.es) this.voiceCalls();
  },
  hostStream() {
    const t = this.team;
    const es = t.es = new EventSource(`api/team/host?id=${enc(net.id)}&key=${enc(t.key)}`);
    es.addEventListener('members', (e) => { try { t.members = JSON.parse(e.data); } catch (x) { t.members = []; } t.n = t.members.length; this.remote.full = true; });
    es.addEventListener('cmd', (e) => { let j; try { j = JSON.parse(e.data); } catch (x) { return; } this.exec(j.c, { id: String(j.from), name: String(j.name || ''), role: String(j.role || ''), inst: !!j.inst }); });
    es.addEventListener('voice', (e) => this.voice(e.data));
    es.onerror = () => { if (es.readyState === 2 && t.es === es) { t.es = null; t.n = 0; t.members = []; } };       // refused: opened again by teamTick after the next report
  },
  async publish(text) {
    const t = this.team; t.busy = true;
    try { const r = await fetch(`api/team/state?id=${enc(net.id)}&key=${enc(t.key)}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text }); if (!r.ok) throw new Error('relay'); t.n = (await r.json()).n; }
    catch (e) { this.remote.full = true; }
    finally { t.busy = false; }
  },
  /** Speech for this station (js/ui/handset.js). */
  voice(text) { let j; try { j = JSON.parse(text); } catch (e) { return; } if (this.onVoice) this.onVoice(j); },
  /** The relay is told which two stations of the team speak with each other at present, and which instructor listens: it passes voice between these only. */
  voiceCalls() {
    const t = this.team, sim = this.ui.sim, a = (sim.s.com ? sim.s.com.calls : []).filter((c) => c.hum && c.st === 'talk' && c.wa && c.wb && c.wa !== c.wb);
    for (const c of a) if (c.ear && c.ear !== net.id && !t.members.some((m) => m.id === c.ear)) sim.com('ear', { id: c.id });      // the instructor has left the team
    const l = a.map((c) => ({ c: voiceId(c), w: [c.wa, c.wb], ...(c.ear ? { e: c.ear } : {}) })), text = JSON.stringify(l);
    if (text === t.said) return; t.said = text; post('api/voice/calls', { id: net.id, key: t.key, calls: l }).then((r) => { if (!r.ok) t.said = '?'; }, () => { t.said = '?'; });
  },
  async kick(id) { await post('api/team/kick', { id: net.id, key: this.team.key, member: id }); },

  // ================================================================ panel: screen of this PC
  beScreen(hostId) {
    this.attach('screen', /^st-/.test(hostId) ? hostId : '', '', '');
    this.hello();
  },
  hello() { if (this.bc) this.bc.postMessage(this.hostId ? { k: this.synced ? 'ping' : 'hello', host: this.hostId, from: this.pid } : { k: 'who', from: this.pid }); },
  /** Open a page of this plant in a further window (second monitor). */
  openScreen(page) {
    const id = this.role === 'screen' ? this.hostId : net.id;
    const kiosk = /[?&]kiosk=1/.test(location.search) ? '&kiosk=1' : '';        // a trainee station stays a trainee station on every screen
    const w = window.open(`${location.pathname}?screen=${enc(id)}${kiosk}#${page}`, '_blank', 'popup=yes,width=1500,height=900');
    if (!w) this.ui.toast('The browser blocked the new window: allow pop-ups for this address', 'bad');
  },

  // ================================================================ panel: member of a watch team
  /** Join the plant of another station. auth: { code } of the team and / or { pin } of the instructor. */
  async join(hostId, auth, role, quiet) {
    if (this.role === 'screen') throw new Error('A second screen cannot join a team');
    if (this.listeners() && !this.panel) throw new Error('Other stations or screens are using the plant of this station');
    if (hostId === net.id) throw new Error('This is the plant of this station');
    if (!net.id) await new Promise((ok) => setTimeout(ok, 50));
    const a = { ...auth }; if (net.pin && a.pin === undefined) a.pin = net.pin; if (!net.pinRequired && a.inst === undefined && !a.code) a.inst = '1';
    const r = await post('api/team/check', { host: hostId, ...a }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'relay ' + r.status);
    if (this.panel) this.leave();
    this.auth = a; this.ticket = j.ticket || '';
    this.attach('member', hostId, j.name || '', role || 'Control room');
    ss('ers.team', JSON.stringify({ host: hostId, auth: a, role: this.myRole }));
    this.stream();
    if (!quiet) { this.ui.toast(`Joined the plant of ${this.hostName} as ${this.myRole}`); this.ui.go(ROLE_PAGE[this.myRole] || 'overview'); }
    net.beat();
  },
  stream() {
    if (this.es) this.es.close();
    const p = new URLSearchParams({ host: this.hostId, id: net.id, name: net.name, role: this.myRole, ticket: this.ticket });                 // not the PIN or the team code: an address may end in a log
    const es = this.es = new EventSource('api/team/join?' + p);
    es.addEventListener('hello', (e) => { try { const j = JSON.parse(e.data); this.token = j.token; this.inst = !!j.inst; this.hostName = j.name || this.hostName; this.tries = 0; } catch (x) { /* ignore */ } });
    es.onmessage = (e) => this.onFrame(e.data);
    es.addEventListener('voice', (e) => this.voice(e.data));
    es.addEventListener('bye', (e) => { this.leave(/kick/.test(e.data) ? 'This station was removed from the team' : 'The team was closed by the station that runs the plant'); });
    es.onerror = () => {
      if (es.readyState !== 2 || this.es !== es) return;                 // the browser reconnects by itself after a network fault
      this.es = null;
      if (++this.tries > 15) this.leave('The connection to the plant was lost'); else setTimeout(async () => { if (this.role !== 'member' || this.es) return; await this.renew(); if (this.role === 'member' && !this.es) this.stream(); }, 2000);
    };
  },
  /** A server that was started again does not know the ticket any more. */
  async renew() { try { const r = await post('api/team/check', { host: this.hostId, ...this.auth }); if (r.ok) this.ticket = (await r.json()).ticket || ''; } catch (e) { /* not back yet: the next attempt */ } },
  /** Back to the own plant of this station. */
  leave(why) {
    if (this.role !== 'member') return;
    const { sim } = this.ui;
    if (this.es) { this.es.close(); this.es = null; }
    ss('ers.team', null);
    this.detach();
    if (this.stash) { try { sim.restore(this.stash); } catch (e) { /* keeps the last state shown */ } this.stash = null; }
    this.app.TREND.reset(); this.app.rebuild();
    if (why) this.ui.toast(why, 'bad');
    net.beat();
  },

  // ================================================================ panel: common
  attach(role, hostId, hostName, myRole) {
    const { sim, scn } = this.ui, ui = this.ui;
    this.role = role; this.panel = true; this.hostId = hostId; this.hostName = hostName; this.myRole = myRole;
    this.synced = false; this.n = 0; this.logSeq = 0; this.lastRx = performance.now(); this.rEpoch = undefined; this.out = []; this.tries = 0;
    if (role === 'member') this.stash = sim.snapshot();
    // the command interface of the simulator goes to the host
    const sv = this.saved = { sim: {}, scn: {}, ui: {}, frozen: sim.frozen, speed: sim.speed };
    for (const n of CMD) { sv.sim[n] = sim[n]; sim[n] = (...a) => { this.send({ k: 'cmd', m: n, a }); }; }
    sv.sim.run = sim.run; sim.run = (sec) => this.send({ k: 'station', c: { type: 'ff', sec } });
    Object.defineProperty(sim, 'frozen', { configurable: true, enumerable: true, get: () => this.rx.frozen, set: (v) => { this.send({ k: 'ctl', frozen: v ? 1 : 0 }); } });
    Object.defineProperty(sim, 'speed', { configurable: true, enumerable: true, get: () => this.rx.speed, set: (v) => { this.send({ k: 'ctl', speed: v }); } });
    const st = (c) => this.send({ k: 'station', c });
    for (const n of ['start', 'startCustom', 'stop', 'finish', 'report']) sv.scn[n] = scn[n];
    scn.start = (id, opt) => st({ type: 'start', id, opt }); scn.startCustom = (def, opt) => st({ type: 'startCustom', def, opt }); scn.stop = () => st({ type: 'stop' });
    scn.finish = () => st({ type: 'finish' }); scn.report = (id) => { st({ type: 'report', id }); return null; };
    for (const n of ['loadIC', 'guideLoad', 'restore', 'replay', 'examAsk']) sv.ui[n] = ui[n];
    ui.loadIC = async (ic) => st({ type: 'loadIC', ic }); ui.guideLoad = (id) => { const w = this.newPlant(); st({ type: 'guide', id }); return w; }; ui.restore = (json) => st({ type: 'restore', json }); ui.replay = () => st({ type: 'replay' }); ui.examAsk = async (a, prep) => st({ type: 'examAsk', a, prep });
  },
  detach() {
    const { sim, scn } = this.ui, ui = this.ui, sv = this.saved;
    if (!sv) return;
    for (const n of Object.keys(sv.sim)) sim[n] = sv.sim[n];
    Object.defineProperty(sim, 'frozen', { configurable: true, enumerable: true, writable: true, value: sv.frozen });
    Object.defineProperty(sim, 'speed', { configurable: true, enumerable: true, writable: true, value: sv.speed });
    for (const n of Object.keys(sv.scn)) scn[n] = sv.scn[n];
    for (const n of Object.keys(sv.ui)) ui[n] = sv.ui[n];
    this.saved = null; this.role = 'host'; this.panel = false; this.hostId = ''; this.hostName = ''; this.myRole = ''; this.inst = false; this.synced = false;
  },
  /** Send an operator action to the station that runs the plant. */
  send(m) {
    m.from = this.me();
    if (this.role === 'screen') { if (this.bc) this.bc.postMessage({ ...m, host: this.hostId }); return; }
    this.out.push(m); this.flush();
  },
  async flush() {
    if (this.sending || !this.out.length) return;
    if (!this.token) { setTimeout(() => this.flush(), 300); return; }          // the stream is being (re)connected
    this.sending = true;
    const cs = this.out.splice(0, 60);
    try { const r = await post('api/team/cmd', { host: this.hostId, id: net.id, token: this.token, cs }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'relay ' + r.status); }
    catch (e) { if (cs.some((c) => c.k !== 'sync')) this.ui.toast('Command not delivered: ' + e.message, 'bad'); }
    finally { this.sending = false; if (this.out.length) this.flush(); }
  },
  ask(force) { const now = performance.now(); if (!force && now - this.lastAsk < 700) return; this.lastAsk = now; this.send({ k: 'sync' }); },
  /** Resolves with true when a plant that was loaded anew has arrived at this window, with false when none has come: the plant station has refused it or does not answer. */
  newPlant(ms = 8000) { return new Promise((ok) => { const w = (v) => { clearTimeout(t); this.waiting.delete(w); ok(v); }, t = setTimeout(() => w(false), ms); this.waiting = new Set([...(this.waiting || []), w]); }); },
  /** A frame from the host: complete state or the parts that changed. */
  onFrame(text) {
    let m; try { m = harmless(JSON.parse(text)); } catch (e) { return; }
    if (!m || m.k !== 'state' || !(m.full ? m.s : m.p)) return;
    const { sim, scn } = this.ui;
    if (this.screens.size && this.bc && this.role === 'member') this.bc.postMessage({ k: 'frame', host: net.id, text });     // screens of this member station
    if (!m.full && (!this.synced || m.n !== this.n + 1)) { this.synced = false; this.ask(); return; }
    this.lastRx = performance.now(); this.n = m.n;
    const s = m.full ? m.s : sim.s;
    if (m.full) { s.log = Array.isArray(m.log) ? m.log : []; }
    else {
      if ((m.logSeq || 0) - (m.logAdd ? m.logAdd.length : 0) !== this.logSeq) { this.synced = false; this.ask(); return; }
      patch(s, m.x, m.p);
      for (const e of m.logAdd || []) { s.log.push(e); this.app.onLog(e.x, e.k); }
      if (s.log.length > 3000) s.log.splice(0, 500);
    }
    this.logSeq = m.logSeq || 0;
    sim.s = s; this.synced = true;
    this.rx = { frozen: !!m.frozen, speed: m.speed || 1, replay: !!m.replay, locked: !!m.locked, pin: !!m.pin };
    if (m.name) this.hostName = m.name;
    if (m.epoch !== this.rEpoch) { this.rEpoch = m.epoch; this.app.TREND.reset(); this.app.rebuild(); for (const w of this.waiting || []) w(true); }
    for (const r of m.res || []) if (r.to === this.me()) this.ui.toast(r.text, r.cls || '');
  },
  panelTick(now) {
    if (this.role === 'screen' && now - (this.lastHello || 0) > (this.synced ? 2000 : 700)) { this.lastHello = now; this.hello(); }
    if (this.role === 'member' && this.es && !this.synced && this.token) this.ask();
    return undefined;
  },
  /** Seconds since the last frame (panels): shown when the plant station does not answer. */
  silent() { return this.panel ? (performance.now() - this.lastRx) / 1000 : 0; },
};
