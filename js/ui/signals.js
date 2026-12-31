// The audible signals of the engine control room, after the IMO Code on Alerts and Indicators, 2009 (resolution A.1021(26)), paraphrased:
//  table 7.2  code 1.a: seven short blasts and a long one; code 2: continuous until silenced or acknowledged; codes 3.a to 3.d: pulses,
//             rising tone, two tones, slowly rising and falling tone, pulse frequency 0.5 to 2 Hz
//  table 7.1  general emergency alarm 1.a; fire detection alarm 2, a bell; pre-discharge alarm of the fire-extinguishing gas 2, a siren
//             distinct from all others (5.2); local application system released 2; machinery alarm, engineers' alarm and personnel
//             alarm 3, horn or buzzer; engine-room telegraph 2 or 3.a, a bell
//  5.1        where several sound together, lights name the meaning of each: the row of lights under the top bar, in the colours of table 7.1
//  5.11       signal frequencies between 200 and 2 500 Hz, bells apart
//  Which optional waveform belongs to which alarm, the pitches and the loudness are the simulator's own.
import { WATCH } from '../core/alarms.js';

/** The signals, the most urgent first. */
export const SIGNALS = [
  { id: 'co2', name: 'CO\u2082 RELEASE', dev: 'siren', code: '2', col: 'red', f: [980, 980], on: (s) => !!(s.fire && (s.fire.cab || s.fire.dis)) },
  { id: 'ga', name: 'GENERAL ALARM', dev: 'horn', code: '1.a', col: 'green', f: [420, 420], on: (s) => !!(s.fd && s.fd.panel.general && !s.fd.panel.silenced) },
  { id: 'fire', name: 'FIRE', dev: 'bell', code: '2', col: 'red', f: [760, 760], on: (s) => !!(s.fd && s.fd.panel.newAlarm && !s.fd.panel.silenced && !s.fd.panel.dead) },
  { id: 'mist', name: 'WATER MIST RELEASED', dev: 'buzzer', code: '2', col: 'red', f: [620, 620], on: (s) => !!(s.wm && s.wm.qOut > 5 && !s.wm.test) },
  { id: 'dm', name: 'DEAD MAN ALARM', dev: 'buzzer', code: '3.c', col: 'amber', f: [500, 750], on: (s) => !!(s.watch && s.watch.dm && s.watch.dmT > WATCH.warn) },
  { id: 'call', name: 'ENGINEERS\u2019 CALL', dev: 'buzzer', code: '3.d', col: 'amber', f: [400, 900], on: (s) => !!(s.watch && s.watch.call) },
  { id: 'mach', name: 'MACHINERY ALARM', dev: 'horn', code: '3.a', col: 'amber', f: [740, 740], on: (s) => !!s.al.horn },
  { id: 'tg', name: 'TELEGRAPH', dev: 'bell', code: '3.a', col: 'white', f: [1850, 1850], on: (s) => !!s.mec.tgMismatch },
];
export const PULSE = 1.1, SHORT = 1, LONG = 6, PAUSE = 2;                         // pulse frequency [Hz]; the general alarm: blast, long blast, pause [s]
/** The wave of a code t seconds after its beginning: [sounding 0 or 1, place between the two pitches 0..1]. */
export function wave(code, t) {
  if (code === '1.a') { const c = 14 * SHORT + LONG + PAUSE, q = t % c; return [q < 14 * SHORT ? (q % (2 * SHORT) < SHORT ? 1 : 0) : q < 14 * SHORT + LONG ? 1 : 0, 0]; }
  if (code === '3.a') return [(t * PULSE) % 1 < 0.45 ? 1 : 0, 0];
  if (code === '3.b') return [1, (t * PULSE) % 1];
  if (code === '3.c') return [1, (t * PULSE) % 1 < 0.5 ? 0 : 1];
  if (code === '3.d') return [1, 0.5 - 0.5 * Math.cos(Math.PI * t)];
  return [1, 0];
}
/** The signals that sound in this state of the plant. */
export const activeSignals = (s) => SIGNALS.filter((x) => x.on(s));

export const signals = {
  ctx: null, n: {}, t0: {}, level: 0.05, was: '',
  /** Browsers allow sound only after the first click or key. */
  wake() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { /* no audio */ } },
  device(x) {
    const c = this.ctx, out = c.createGain(), osc = (type, f, g, to) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(to); o.start(); return { p: o.frequency, k: f / x.f[0] }; }; out.gain.value = 0; out.connect(c.destination);
    if (x.dev === 'bell') {                                                        // partials of a gong, struck twelve times a second
      const stroke = c.createGain(), lfo = c.createOscillator(), dep = c.createGain(); stroke.gain.value = 0.5; lfo.type = 'sawtooth'; lfo.frequency.value = 12; dep.gain.value = -0.5; lfo.connect(dep); dep.connect(stroke.gain); lfo.start(); stroke.connect(out);
      return { out, osc: [[1, 0.5], [2.02, 0.5], [2.93, 0.35], [4.1, 0.2]].map(([k, g]) => osc('sine', x.f[0] * k, g, stroke)), g: 1.5 };
    }
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = x.dev === 'buzzer' ? 1800 : 2600; lp.connect(out);
    return { out, g: x.dev === 'siren' ? 1 : 0.8, osc: x.dev === 'siren' ? [osc('sawtooth', x.f[0], 0.6, lp), osc('sawtooth', x.f[0] * 1.012, 0.6, lp)] : [osc(x.dev === 'horn' ? 'square' : 'sawtooth', x.f[0], 1, lp)] };
  },
  /** Called about nine times a second. The most urgent signal at full level, the others behind it. */
  update(s, { muted = false, frozen = false } = {}) {
    const act = activeSignals(s), ids = act.map((x) => x.id); if (this.was.includes('tg') && !ids.includes('tg') && !muted && !frozen) this.strike(1850);
    this.was = ids.join(); const c = this.ctx; if (!c || c.state !== 'running') return act;
    for (const x of SIGNALS) {
      const k = ids.indexOf(x.id); if (k < 0 && !this.n[x.id]) continue; const d = this.n[x.id] = this.n[x.id] || this.device(x); if (k < 0) { delete this.t0[x.id]; d.out.gain.setTargetAtTime(0, c.currentTime, 0.02); continue; }
      if (this.t0[x.id] === undefined) this.t0[x.id] = c.currentTime; const [on, q] = wave(x.code, c.currentTime - this.t0[x.id]), f = x.f[0] + (x.f[1] - x.f[0]) * q;
      d.out.gain.setTargetAtTime(on && !muted && !frozen ? this.level * d.g * (k === 0 ? 1 : 0.35) : 0, c.currentTime, 0.012); for (const o of d.osc) o.p.setTargetAtTime(f * o.k, c.currentTime, 0.02);
    }
    return act;
  },
  /** One stroke of a bell: the telegraph answered. */
  strike(f, g = 1, at = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at;
    for (const [k, a] of [[1, 0.6], [2.02, 0.4], [2.93, 0.2]]) { const o = c.createOscillator(), v = c.createGain(); o.frequency.value = f * k; v.gain.setValueAtTime(this.level * a * g, t); v.gain.exponentialRampToValueAtTime(1e-4, t + 0.9 / k); o.connect(v); v.connect(c.destination); o.start(t); o.stop(t + 1); }
  },
  /** Two tones before a spoken message. */
  chime() { this.strike(780, 0.8); this.strike(585, 0.8, 0.22); },
};
