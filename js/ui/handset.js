// The handset of a call between two people of the class: microphone, line and ear piece. The simulator decides who is connected and
// how well the line can be understood (js/models/comms.js, noise.js); the speech goes in packets of 160 ms through the relay of the
// classroom to the other station and nowhere else. It is not kept and not recognised. What the simulated noise at the two places does
// to the line is mixed in at the ear piece as noise of the same band.
import { Down, Jitter, PACKET, RATE, decodeAll, encodeAll, noiseFor, rms } from '../core/g711.js';
import { link } from './link.js';
import { net } from './net.js';
import { signals } from './signals.js';

const SPEECH = 0.1;                                             // amplitude taken for speech when the noise of the line is mixed in
export const handset = {
  call: '', on: false, pressed: false, open: false, sent: 0, level: 0, heard: 0, tLevel: 0, tHeard: 0, err: '', mic: null, n: 0, buf: [], q: [], busy: false, jit: [new Jitter(), new Jitter()], ear: false, out: null, hiss: null, volume: 1,
  /** Why there is no microphone in this window; '' when it may be asked for. */
  why() {
    if (net.available !== true) return 'the classroom server is not connected'; if (link.role === 'screen') return 'speak on the main window of this station';
    return window.isSecureContext && navigator.mediaDevices ? '' : 'the browser gives the microphone only over https or on the server itself: start the server with --https';
  },
  /** The relay address of this station's end: the plant it belongs to, its own name and key. */
  end() { return link.role === 'member' ? { host: link.hostId, id: net.id, key: link.token } : { host: net.id, id: net.id, key: link.team.key }; },
  /** Called with every refresh of the frame: the call this person speaks in ('' for none) and how well the other side is understood (0 to 1); or the call between two others to which the instructor listens (ear). */
  use(call, sti, ear = false) {
    if (call !== this.call || ear !== this.ear) { this.call = call; this.ear = ear; this.n = 0; this.sent = 0; this.buf = []; this.q = []; this.pressed = false; for (const q of this.jit) q.reset(); if (!call || ear) this.stop(); if (call) this.listen(); }
    if (this.hiss && this.ctx) this.hiss.gain.setTargetAtTime(call ? SPEECH * noiseFor(sti) * this.volume : 0, this.ctx.currentTime, 0.2);
    const now = performance.now(); if (now - this.tLevel > 300) this.level = 0; if (now - this.tHeard > 400) this.heard = 0;
  },
  /** The ear piece: the band of a telephone, and the noise of the line. */
  listen() {
    signals.wake(); const c = this.ctx = signals.ctx; if (!c || this.out) return;
    const lp = c.createBiquadFilter(), hp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; hp.type = 'highpass'; hp.frequency.value = 300; hp.connect(lp); lp.connect(c.destination); this.out = hp;
    const b = c.createBuffer(1, 3 * RATE, RATE), x = b.getChannelData(0), g = this.hiss = c.createGain(), s = c.createBufferSource(); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.sqrt(3);
    s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(hp); s.start();
  },
  async start() {
    if (this.mic) return ''; const why = this.why(); if (why) return why; if (this.opening) return ''; this.opening = true;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), c = this.ctx || signals.ctx;
      await c.audioWorklet.addModule('js/ui/mic-worklet.js'); const src = c.createMediaStreamSource(st), w = new AudioWorkletNode(c, 'ers-mic', { numberOfOutputs: 0 }), down = new Down(c.sampleRate);
      w.port.onmessage = (e) => this.take(down.push(e.data)); src.connect(w); this.mic = { st, src, w }; if (!this.call) this.stop(); return '';
    } catch (e) { return e && e.name === 'NotAllowedError' ? 'the microphone was not allowed in this browser' : `no microphone: ${(e && e.message) || 'unknown'}`; } finally { this.opening = false; }
  },
  /** Hang up: the microphone is given back, its lamp goes out. */
  stop() { if (this.mic) { this.mic.src.disconnect(); this.mic.w.port.onmessage = null; for (const t of this.mic.st.getTracks()) t.stop(); this.mic = null; } this.open = false; this.pressed = false; this.level = 0; if (this.hiss && this.ctx) this.hiss.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); },
  /** Push to talk; or the line left open. */
  async press(on) { if (this.ear) return ''; this.pressed = !!on; if (on && !this.mic) { this.err = await this.start(); return this.err; } return ''; },
  async keepOpen(on) { if (this.ear) return ''; this.open = !!on; if (on && !this.mic) { this.err = await this.start(); if (this.err) this.open = false; return this.err; } return ''; },
  /** Samples of the microphone, 8 000 a second. */
  take(x) {
    if (!this.call || !(this.pressed || this.open)) { this.buf = []; this.level = 0; return; }
    this.level = Math.max(this.level * 0.85, rms(x)); this.tLevel = performance.now(); for (const v of x) this.buf.push(v);
    while (this.buf.length >= PACKET) { this.q.push([this.n++, encodeAll(this.buf.splice(0, PACKET))]); if (this.q.length > 6) this.q.shift(); this.post(); }
  },
  async post() {
    if (this.busy) return; this.busy = true;
    try { while (this.q.length && this.call) { const [n, d] = this.q.shift(), e = this.end(); const r = await fetch(`api/voice?${new URLSearchParams({ host: e.host, id: e.id, call: this.call, n })}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-ERS-Key': e.key }, body: d }); if (r.ok) { this.sent++; this.err = ''; } else this.err = (await r.json().catch(() => ({}))).error || `relay ${r.status}`; } }
    catch (e) { this.err = 'the classroom server does not answer'; } finally { this.busy = false; }
  },
  /** A packet from the other end (f: which end of the call spoke, two buffers for the one who listens to both). */
  receive(j) {
    if (!j || !this.call || j.c !== this.call || typeof j.d !== 'string' || j.d.length > 4000) return; this.listen(); const c = this.ctx; if (!c || !this.out) return;
    const x = decodeAll(Uint8Array.from(atob(j.d), (k) => k.charCodeAt(0))), t = this.jit[j.f ? 1 : 0].place(+j.n || 0, x.length / RATE, c.currentTime); if (t < 0) return;
    this.heard = rms(x); this.tHeard = performance.now(); const b = c.createBuffer(1, x.length, RATE), s = c.createBufferSource(), g = c.createGain(); b.copyToChannel(x, 0); s.buffer = b; g.gain.value = this.volume; s.connect(g); g.connect(this.out); s.start(t);
  },
};
