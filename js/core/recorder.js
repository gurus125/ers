// Exercise recorder and replay (debriefing).
//
// While the simulation runs, the recorder keeps
//   - a key frame (complete plant state) every `interval` seconds of simulated time; those older than `dense` seconds
//     are thinned out to one every `sparse` seconds, and
//   - a journal of everything that comes from outside: every command of the crew and of the instructor, every line they
//     write into the event log, fault reports and the end of an exercise, with the time and the station that gave it.
// Replay restores the key frame before the requested time and re-runs the model from there,
// re-issuing the journalled commands at their original times. Because the model is deterministic
// (fixed step, random seed inside the state) the replay reproduces the exercise, and it can run at
// any speed: slow motion, real time or fast. The key frames only save time: what lies between them is computed again,
// and kept while the replay is open. The exercise can also be resumed from any replay position, which discards the
// recording after that point.
//
// A recording can be opened from a file or from the server of the classroom. The plant of this station and its own
// recording are laid aside and come back when the replay is left.
import { COMMANDS, DT } from './sim.js';
import { onlyView, plainAct } from './actions.js';
import { harmless } from './outside.js';
import { newTrack, packTrack, sampleTrack, trackOfFrames, unpackTrack } from './course.js';

const QUIET = { com: ['man', 'ear'], round: ['at', 'ear'] };         // who stands where, who listens: not an action of the crew
const KEPT = [...COMMANDS, 'log'];                                    // the journal: all commands, and what is written into the event log from outside
const own = (a) => a.map((x) => (x !== null && typeof x === 'object' ? JSON.parse(JSON.stringify(x)) : x));      // the journal does not share an argument with the page that gave it
export const REC_FORMAT = 2;                                          // 1: up to release 1.90, every state as a text within the text
/** A command of a recording from a file: a known name and arguments of its form; anything else keeps its place in the journal and does nothing. */
const sound = (c) => {
  const t = c && Number.isFinite(c.t) ? c.t : 0, a = c && Array.isArray(c.a) && c.a.length <= 6 ? c.a : null, w = c && typeof c.w === 'string' ? { w: c.w.slice(0, 60) } : {};
  const ok = a && KEPT.includes(c.m) && (c.m === 'set' ? /^[A-Za-z0-9_.]+$/.test(String(a[0])) : c.m === 'act' ? plainAct(...a) : c.m === 'log' ? typeof a[0] === 'string' && a[0].length <= 400 && /^[a-z0-9]{1,8}$/.test(String(a[1] ?? 'event')) : c.m === 'exercise' ? ['report', 'finish', 'stop'].includes(a[0]) : true);
  return ok ? { t, m: c.m, a, ...w } : { t, m: '', a: [] };
};

export class Recorder {
  constructor(sim, o = {}) {
    this.sim = sim; this.interval = o.interval || 10; this.dense = o.dense || 1800; this.sparse = o.sparse || 60; this.maxFrames = o.maxFrames || 900; this.fills = o.fills || 300;
    this.replaying = false; this.applying = false; this.stepping = false; this.playing = false; this.speed = 1; this.acc = 0;
    this.reset();
    // journal the command interface of the simulator: what comes from outside, not what the model or another command does on the way
    let depth = 0;
    for (const name of KEPT) {
      const orig = sim[name].bind(sim);
      sim[name] = (...a) => {
        if (!depth && !this.stepping) {
          if (!this.replaying) this.cmds.push({ t: sim.s.t, m: name, a: own(a), ...(sim.actor ? { w: sim.actor } : {}) });
          else if (!this.applying) return name === 'log' ? undefined : 'replay: plant is read-only';
        }
        depth++; try { return orig(...a); } finally { depth--; }
      };
    }
    const step = sim.step.bind(sim);
    sim.step = () => { this.stepping = true; try { step(); } finally { this.stepping = false; } if (!this.replaying) this.capture(); };
  }

  /** Start a new recording from the present plant state (after loading an initial condition). */
  reset() {
    this.frames = []; this.cmds = []; this.last = -1e9; this.t0 = this.sim.s.t; this.live = null; this.liveLog = null; this.pos = 0; this.ci = 0;
    this.replaying = false; this.playing = false; this.goal = null; this.track = newTrack(); this.fin = null; this.home = null; this.meta = null; this.old = 1;
    this.capture(true);
  }
  /** The plant at this moment, with its place in the journal (n commands before it) and in the event log (e, the last line before it). */
  frame() { const s = this.sim.s, log = s.log; s.log = []; const json = JSON.stringify(s); s.log = log; return { t: s.t, json, n: this.cmds.length, e: log.length ? log[log.length - 1] : null }; }
  capture(force) {
    const s = this.sim.s; sampleTrack(this.track, s);
    if (!force && s.t - this.last < this.interval - 1e-6) return;
    this.last = s.t; this.frames.push(this.frame());
    while (this.old < this.frames.length - 1 && this.frames[this.old].t < s.t - this.dense) { if (this.frames[this.old].t - this.frames[this.old - 1].t < this.sparse - 1e-6) this.frames.splice(this.old, 1); else this.old++; }
    if (this.frames.length > this.maxFrames) {
      this.frames.shift(); this.old = Math.max(1, this.old - 1); this.t0 = this.frames[0].t;
      let k = 0; while (k < this.cmds.length && this.cmds[k].t < this.t0) k++;
      k = Math.min(k, this.frames[0].n); if (k) { this.cmds.splice(0, k); for (const f of this.frames) f.n -= k; }
    }
  }
  get tEnd() { return this.replaying ? this.liveT : this.sim.s.t; }
  get duration() { return this.tEnd - this.t0; }

  // ---------------- replay ----------------
  enter() {
    if (this.replaying) return;
    const s = this.sim.s;
    this.liveT = s.t; this.liveLog = s.log; this.live = this.frame().json;
    this.replaying = true; this.playing = false; this.acc = 0;
    this.seek(this.t0);
  }
  /** Leave the replay and continue the exercise where it was interrupted; after a recording that was opened, the own one. */
  exit() {
    if (!this.replaying) return;
    if (this.home) { Object.assign(this, this.home); this.home = null; this.meta = null; this.fin = null; }
    this.sim.restore(this.live); this.sim.s.log = this.liveLog; this.frames = this.frames.filter((f) => !f.c);
    this.replaying = false; this.playing = false; this.goal = null; this.live = null; this.liveLog = null;
  }
  /** Continue the exercise from the present replay position: the later part of the recording is dropped. */
  resumeHere() {
    if (!this.replaying) return;
    if (this.goal !== null) { const g = this.goal; this.goal = null; this.runTo(g); }                     // pressed while the place was still being computed
    const t = this.sim.s.t; this.frames.length = this.fi + 1; this.cmds.length = this.ci;                // what has been passed and repeated so far
    for (const f of this.frames) delete f.c; this.old = 1; this.home = null; this.meta = null;             // an opened recording is now the one of this station
    this.replaying = false; this.playing = false; this.live = null; this.liveLog = null; this.fin = null;
    let n = this.track.t.length; while (n && this.track.t[n - 1] > t + 1e-6) n--; this.track.t.length = n; this.track.v.length = n; this.track.n = 0;
    this.last = this.frames.length ? this.frames[this.frames.length - 1].t : -1e9;
    this.sim.log('INSTR  Exercise resumed from the replay position', 'instr');
  }
  seek(t) { if (this.peek(t)) this.runTo(Math.max(this.t0, t)); }
  /** As seek, but play() computes the way from the stored state to the place piece by piece, so that the page goes on meanwhile. */
  go(t) { if (this.peek(t)) this.goal = Math.max(this.t0, Math.min(t, this.liveT)); }
  /** The place that is shown, or that is being computed. */
  get place() { return this.goal ?? this.sim.s.t; }
  /** The last state kept before the time t, without computing: shown while the position is still being chosen. */
  peek(t) {
    if (!this.replaying) return false;
    let i = this.frames.length - 1; while (i > 0 && this.frames[i].t > t) i--;
    const f = this.frames[i], e = f.e ? this.liveLog.lastIndexOf(f.e) : -1;
    this.sim.restore(f.json); this.sim.s.log = e < 0 ? this.liveLog.filter((l) => l.t <= f.t) : this.liveLog.slice(0, e + 1);
    this.ci = f.n; this.fi = i; this.pos = f.t; this.goal = null; this.acc = 0; return true;
  }
  /** Step the replay forward to simulated time t. */
  runTo(t) {
    const sim = this.sim; t = Math.min(t, this.liveT);
    let guard = Math.ceil((t - sim.s.t) / DT) + 10;                       // a damaged state whose time stands still must not hold the page
    while (sim.s.t < t - DT / 2 && guard-- > 0) {
      // re-synchronise on recorded key frames: removes any drift from state changes that were not journalled
      const nf = this.frames[this.fi + 1];
      if (nf && sim.s.t >= nf.t - DT / 2) {
        const log = sim.s.log; sim.restore(nf.json); sim.s.log = log; this.fi++; this.ci = nf.n;
      } else if (sim.s.t - this.frames[this.fi].t >= this.interval - 1e-6) this.fill();
      this.repeat(); sim.step();
    }
    if (sim.s.t >= this.liveT - DT / 2) this.repeat();                  // what was done after the last step, while the plant stood still
    this.pos = sim.s.t;
  }
  /** A state between two key frames that the replay has just computed is kept until the replay is left: the same place is found at once the next time. */
  fill() {
    const s = this.sim.s; this.frames.splice(++this.fi, 0, { ...this.frame(), n: this.ci, e: this.liveLog[s.log.length - 1] || null, c: 1 });
    let n = 0, far = -1; this.frames.forEach((f, i) => { if (f.c) { n++; if (far < 0 || Math.abs(f.t - s.t) > Math.abs(this.frames[far].t - s.t)) far = i; } });
    if (n > this.fills) { this.frames.splice(far, 1); if (far < this.fi) this.fi--; }
  }
  /** Gives the commands of the journal that are due, each in the name of the station that gave it. */
  repeat() {
    const sim = this.sim; this.applying = true;
    try { while (this.ci < this.cmds.length && this.cmds[this.ci].t <= sim.s.t + 1e-9) { const c = this.cmds[this.ci++]; if (!c.m) continue; sim.actor = c.w || ''; try { sim[c.m](...own(c.a)); } catch (e) { /* it failed when it was given, or the file is damaged */ } } } finally { this.applying = false; sim.actor = ''; }
  }
  /** Called by the UI timer with elapsed wall-clock seconds while replaying. */
  play(realDt) {
    if (!this.replaying) return;
    if (this.goal !== null) {
      const w = performance.now(); do { this.runTo(Math.min(this.goal, this.sim.s.t + 1)); } while (this.sim.s.t < this.goal - DT / 2 && performance.now() - w < 45);
      if (this.sim.s.t >= this.goal - DT / 2 || this.sim.s.t >= this.liveT - DT / 2) this.goal = null; return;
    }
    if (!this.playing) return;
    this.acc += Math.min(realDt, 0.5) * this.speed;
    if (this.acc < DT) return;
    const t = this.sim.s.t + this.acc; this.runTo(t); this.acc = t - this.sim.s.t;       // what is less than a step is kept: a replay at real speed or slower would fall behind
    if (this.sim.s.t >= this.liveT - DT) this.playing = false;
  }
  /** The plant and its event log at the end of the recording, also while an earlier moment is replayed. */
  final() {
    if (!this.replaying) return { s: this.sim.s, log: this.sim.s.log };
    if (!this.fin || this.fin.json !== this.live) this.fin = { json: this.live, s: JSON.parse(this.live) };
    return { s: this.fin.s, log: this.liveLog };
  }
  /** A window that shows the plant of another station keeps the readings from the time it was opened. */
  follow(s) { const l = this.track.t; if (l.length && (s.t < l[l.length - 1] - 1e-6 || s.t > l[l.length - 1] + 600)) this.track = newTrack(); sampleTrack(this.track, s); }
  /** A note for the debriefing is written at the end of the recording, also while an earlier moment is replayed. */
  note(text) {
    if (!this.replaying) { this.sim.log(text, 'instr'); return; }
    this.liveLog.push({ t: this.liveT, c: this.final().s.clock, k: 'instr', x: text }); this.cmds.push({ t: this.liveT, m: 'log', a: [text, 'instr'] });
    if (this.sim.s.t >= this.liveT - DT / 2) this.repeat();                // the end is shown just now
  }
  /** Times of recorded commands, for "next action" navigation in the debriefing. */
  marks() { return this.cmds.filter((c) => c.m !== 'log' && (c.m === 'act' ? !onlyView(c.a[1]) : !(QUIET[c.m] && QUIET[c.m].includes(c.a[0])))).map((c) => c.t); }

  // ---------------- file exchange ----------------
  /** The recording as pieces of one JSON text. So many states at most, the same number of minutes apart: the replay computes what lies between them. */
  pieces(meta = {}, most = 240) {
    const r = this.replaying, log = r ? this.liveLog : this.sim.s.log, tEnd = r ? this.liveT : this.sim.s.t, final = r ? this.live : this.frame().json, at = new Map(log.map((l, i) => [l, i]));
    const gap = this.sparse * Math.max(1, Math.ceil((tEnd - this.t0) / (most * this.sparse) - 0.01)), keep = []; for (const f of this.frames) if (!f.c && (!keep.length || f.t - keep[keep.length - 1].t >= gap - 1e-6)) keep.push(f);
    const head = JSON.stringify({ format: REC_FORMAT, kind: 'ers-recording', meta, interval: this.interval, t0: this.t0, tEnd, cmds: this.cmds, track: packTrack(this.track), log });
    return [head.slice(0, -1), ',"final":', final, ',"frames":[', ...keep.flatMap((f, i) => [`${i ? ',' : ''}{"t":${f.t},"n":${f.n},"e":${at.get(f.e) ?? -1},"s":`, f.json, '}']), ']}'];
  }
  export(meta, most) { return this.pieces(meta, most).join(''); }
  /** Open a recording and show its replay from the start. What this station did itself is laid aside until the replay is left. */
  import(text) {
    const r = typeof text === 'string' ? JSON.parse(text) : text, obj = (x) => (typeof x === 'string' ? JSON.parse(x) : x), num = Number.isFinite;
    if (!r || r.kind !== 'ers-recording' || !(r.format >= 1 && r.format <= REC_FORMAT) || !Array.isArray(r.frames) || !r.frames.length || !r.final || !num(r.t0) || !num(r.tEnd)) throw new Error('Not a recording of this simulator');
    r.final = obj(r.final); r.frames = r.frames.filter((f) => f && num(f.t) && (f.s || f.json)).map((f) => ({ t: f.t, n: f.n, e: f.e, s: f.s || obj(f.json) })); harmless(r);
    const cmds = (Array.isArray(r.cmds) ? r.cmds : []).map(sound), log = (Array.isArray(r.log) ? r.log : []).filter((l) => l && num(l.t) && typeof l.x === 'string');
    const before = (t) => { let n = 0; while (n < cmds.length && cmds[n].t < t - 1e-9) n++; return n; };                       // recordings of earlier releases have no places in the journal
    const frames = r.frames.map((f) => ({ t: f.t, json: JSON.stringify(f.s), n: Number.isInteger(f.n) ? Math.max(0, Math.min(f.n, cmds.length)) : before(f.t), e: log[f.e] || null }));
    const last = r.final; if (!frames.length || !last || !last.me || !last.el || !last.al) throw new Error('The recording is damaged');
    if (!this.home) { if (!this.replaying) { this.liveT = this.sim.s.t; this.liveLog = this.sim.s.log; this.live = this.frame().json; } const { frames: f0, cmds: c0, track, t0, last, interval, live, liveLog, liveT, old } = this; this.home = { frames: f0.filter((f) => !f.c), cmds: c0, track, t0, last, interval, live, liveLog, liveT, old }; }
    Object.assign(this, { frames, cmds, t0: r.t0, interval: num(r.interval) && r.interval >= 1 ? r.interval : 10, live: JSON.stringify(last), liveLog: log, liveT: r.tEnd, old: 1, fin: null, meta: r.meta && typeof r.meta === 'object' ? r.meta : {} });
    this.track = unpackTrack(r.track) || trackOfFrames(this.frames);
    this.replaying = true; this.playing = false; this.acc = 0; this.goal = null;
    try { this.seek(this.t0); } catch (e) { this.exit(); throw new Error('The recording is damaged'); }
    return this.meta;
  }
}
