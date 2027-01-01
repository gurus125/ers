// Exercise recorder and replay (debriefing).
//
// While the simulation runs, the recorder keeps
//   - a key frame (complete plant state) every `interval` seconds of simulated time, and
//   - a journal of every operator / instructor command with its time stamp.
// Replay restores the key frame before the requested time and re-runs the model from there,
// re-issuing the journalled commands at their original times. Because the model is deterministic
// (fixed step, random seed inside the state) the replay reproduces the exercise, and it can run at
// any speed: slow motion, real time or fast. The exercise can also be resumed from any replay
// position, which discards the recording after that point.
import { DT } from './sim.js';

const CMDS = ['motor', 'valve', 'set', 'ack', 'telegraph', 'bridge', 'gen', 'edg', 'incin', 'sgen', 'tgen', 'bunker', 'burnerReset', 'vent', 'fire', 'sewage', 'com', 'fault', 'schedule', 'unschedule'];
const QUIET = { com: ['man', 'ear'] };                                // who stands where, who listens: not an action of the crew
export const REC_FORMAT = 1;

export class Recorder {
  constructor(sim, o = {}) {
    this.sim = sim; this.interval = o.interval || 10; this.maxFrames = o.maxFrames || 1440;
    this.replaying = false; this.applying = false; this.stepping = false; this.playing = false; this.speed = 1; this.acc = 0;
    this.reset();
    // journal the command interface of the simulator
    for (const name of CMDS) {
      const orig = sim[name].bind(sim), rec = this;
      sim[name] = function (...a) {
        if (rec.replaying && !rec.applying && !rec.stepping) return 'replay: plant is read-only';
        if (!rec.replaying && !rec.stepping) rec.cmds.push({ t: sim.s.t, m: name, a });
        return orig(...a);
      };
    }
    const step = sim.step.bind(sim);
    sim.step = () => { this.stepping = true; try { step(); } finally { this.stepping = false; } if (!this.replaying) this.capture(); };
  }

  /** Start a new recording from the present plant state (after loading an initial condition). */
  reset() {
    this.frames = []; this.cmds = []; this.last = -1e9; this.t0 = this.sim.s.t; this.live = null; this.liveLog = null; this.pos = 0; this.ci = 0;
    this.replaying = false; this.playing = false;
    this.capture(true);
  }
  frame() { const s = this.sim.s, log = s.log; s.log = []; const json = JSON.stringify(s); s.log = log; return { t: s.t, json }; }
  capture(force) {
    const s = this.sim.s;
    if (!force && s.t - this.last < this.interval - 1e-6) return;
    this.last = s.t; this.frames.push(this.frame());
    if (this.frames.length > this.maxFrames) {
      this.frames.shift(); this.t0 = this.frames[0].t;
      let k = 0; while (k < this.cmds.length && this.cmds[k].t < this.t0) k++;
      if (k) this.cmds.splice(0, k);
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
  /** Leave the replay and continue the exercise where it was interrupted. */
  exit() {
    if (!this.replaying) return;
    this.sim.restore(this.live); this.sim.s.log = this.liveLog;
    this.replaying = false; this.playing = false; this.live = null; this.liveLog = null;
  }
  /** Continue the exercise from the present replay position: the later part of the recording is dropped. */
  resumeHere() {
    if (!this.replaying) return;
    const t = this.sim.s.t;
    this.frames = this.frames.filter((f) => f.t <= t); this.cmds = this.cmds.filter((c) => c.t < t);
    this.replaying = false; this.playing = false; this.live = null; this.liveLog = null;
    this.last = this.frames.length ? this.frames[this.frames.length - 1].t : -1e9;
    this.sim.log('INSTR  Exercise resumed from the replay position', 'instr');
  }
  seek(t) {
    if (!this.replaying) return;
    t = Math.max(this.t0, Math.min(t, this.liveT));
    let i = this.frames.length - 1; while (i > 0 && this.frames[i].t > t) i--;
    const f = this.frames[i];
    this.sim.restore(f.json); this.sim.s.log = this.liveLog.filter((l) => l.t <= f.t);
    this.ci = 0; while (this.ci < this.cmds.length && this.cmds[this.ci].t < f.t - 1e-9) this.ci++;
    this.fi = i;
    this.runTo(t);
  }
  /** Step the replay forward to simulated time t. */
  runTo(t) {
    const sim = this.sim; t = Math.min(t, this.liveT);
    let guard = 0;
    while (sim.s.t < t - DT / 2 && guard++ < 200000) {
      // re-synchronise on recorded key frames: removes any drift from state changes that were not journalled
      const nf = this.frames[this.fi + 1];
      if (nf && sim.s.t >= nf.t - DT / 2) {
        const log = sim.s.log; sim.restore(nf.json); sim.s.log = log; this.fi++;
        while (this.ci < this.cmds.length && this.cmds[this.ci].t < nf.t - 1e-9) this.ci++;
      }
      this.applying = true;
      try { while (this.ci < this.cmds.length && this.cmds[this.ci].t <= sim.s.t + 1e-9) { const c = this.cmds[this.ci++]; sim[c.m](...c.a); } } finally { this.applying = false; }
      sim.step();
    }
    this.pos = sim.s.t;
  }
  /** Called by the UI timer with elapsed wall-clock seconds while replaying. */
  play(realDt) {
    if (!this.replaying || !this.playing) return;
    this.acc += Math.min(realDt, 0.5) * this.speed;
    if (this.acc < DT) return;
    const t = this.sim.s.t + this.acc; this.acc = 0;
    this.runTo(t);
    if (this.sim.s.t >= this.liveT - DT) this.playing = false;
  }
  /** Times of recorded commands, for "next action" navigation in the debriefing. */
  marks() { return this.cmds.filter((c) => !(QUIET[c.m] && QUIET[c.m].includes(c.a[0]))).map((c) => c.t); }

  // ---------------- file exchange ----------------
  export(meta = {}) {
    const live = this.replaying ? { json: this.live, log: this.liveLog, t: this.liveT } : { json: this.frame().json, log: this.sim.s.log, t: this.sim.s.t };
    return JSON.stringify({ format: REC_FORMAT, kind: 'ers-recording', meta, interval: this.interval, t0: this.t0, tEnd: live.t, frames: this.frames, cmds: this.cmds, log: live.log, final: live.json });
  }
  /** Load a recording file and open it in replay mode. */
  import(text) {
    const r = typeof text === 'string' ? JSON.parse(text) : text;
    if (!r || r.kind !== 'ers-recording' || r.format !== REC_FORMAT || !Array.isArray(r.frames) || !r.frames.length) throw new Error('Not a recording of this simulator');
    this.frames = r.frames; this.cmds = (r.cmds || []).filter((c) => CMDS.includes(c.m) && Array.isArray(c.a) && Number.isFinite(c.t) && (c.m !== 'set' || /^[A-Za-z0-9_.]+$/.test(String(c.a[0])))); this.t0 = r.t0; this.interval = r.interval || 10;
    this.live = r.final; this.liveLog = r.log || []; this.liveT = r.tEnd;
    this.replaying = true; this.playing = false; this.acc = 0;
    this.seek(this.t0);
    return r.meta || {};
  }
}
