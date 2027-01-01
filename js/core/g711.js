// The voice on the ship's telephone: speech at 8 000 samples a second, band 300 to 3 400 Hz, eight bits a sample after the
// mu-law of ITU-T G.711: 14-bit input, 33 added, sign, three bits of exponent, four of mantissa, all bits inverted; the decoder
// gives (33 + 2 m) 2^e - 33. That is 64 kbit/s and sounds like a telephone. No browser is needed here: tools/voice.mjs tests it.
export const RATE = 8000, FULL = 8159;                                  // samples a second; full scale of the 14-bit input
export const PACKET = 1280;                                             // samples (and bytes) in a packet: 160 ms

/** One sample -1..1 to its code. */
export function encode(x) {
  const m = Math.min(8158, Math.round(Math.abs(x) * FULL)) + 33, e = Math.floor(Math.log2(m)) - 5;
  return ((x < 0 ? 128 : 0) | (e << 4) | ((m >> (e + 1)) & 15)) ^ 255;
}
/** One code to its sample. */
export function decode(b) { const c = b ^ 255, v = ((33 + 2 * (c & 15)) * 2 ** ((c >> 4) & 7) - 33) / FULL; return c & 128 ? -v : v; }
const TABLE = Float32Array.from({ length: 256 }, (_, i) => decode(i));
export const encodeAll = (x) => Uint8Array.from(x, encode);
export const decodeAll = (b) => Float32Array.from(b, (c) => TABLE[c]);

/** From the rate of the sound card down to 8 000 a second: windowed sinc below 3 400 Hz, then a high-pass at 300 Hz. */
export class Down {
  constructor(fs) {
    this.r = fs / RATE; this.w = Math.ceil(5 * this.r); this.fc = 3400 / fs; this.buf = new Float32Array(0); this.t = this.w;
    const w0 = (2 * Math.PI * 300) / RATE, a = Math.sin(w0) / Math.SQRT2, c = Math.cos(w0), n = 1 + a;                       // second-order high-pass, Butterworth
    this.c = [(1 + c) / 2 / n, -(1 + c) / n, (1 + c) / 2 / n, (-2 * c) / n, (1 - a) / n]; this.z = [0, 0, 0, 0];
  }
  /** Weight of the input sample d samples away from the output sample. */
  h(d) { if (Math.abs(d) >= this.w) return 0; const x = 2 * this.fc * d, s = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); return 2 * this.fc * s * (0.54 + 0.46 * Math.cos((Math.PI * d) / this.w)); }
  push(x) {
    const b = new Float32Array(this.buf.length + x.length); b.set(this.buf); b.set(x, this.buf.length); const out = [];
    while (this.t + this.w < b.length) {
      let y = 0; for (let k = Math.ceil(this.t - this.w); k <= this.t + this.w; k++) if (k >= 0) y += b[k] * this.h(this.t - k);
      const [x1, x2, y1, y2] = this.z, [b0, b1, b2, a1, a2] = this.c, v = b0 * y + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; this.z = [y, x1, v, y1]; out.push(v); this.t += this.r;
    }
    const cut = Math.max(0, Math.floor(this.t - this.w) - 1); this.buf = b.slice(cut); this.t -= cut; return Float32Array.from(out);
  }
}
/** Noise in the ear piece for a speech index, amplitude over that of the speech: the index is (S/N + 15) / 30 by its definition; near 1 it says no more about the noise, a good line is taken to be quieter than that. */
export const noiseFor = (sti) => { const x = Math.min(1, Math.max(0.05, sti)); return 10 ** (-(30 * x - 15 + 80 * Math.max(0, x - 0.75)) / 20); };
export const rms = (x) => { let q = 0; for (const v of x) q += v * v; return x.length ? Math.sqrt(q / x.length) : 0; };

/** Puts the packets of a call in order of time: numbers, what is late or doubled is left out, a gap stays a gap. */
export class Jitter {
  constructor(lead = 0.18) { this.lead = lead; this.reset(); }
  reset() { this.n = -1; this.at = 0; this.late = 0; this.got = 0; this.lost = 0; }
  /** Time at which packet n of dur seconds is to be played, now being the clock of the output; -1: too late or double. */
  place(n, dur, now) {
    if (this.n >= 0 && n <= this.n && this.n - n < 1000) { this.late++; return -1; }
    const gap = this.n < 0 ? 0 : n - this.n - 1; if (gap > 0 && gap < 1000) this.lost += gap; this.got++;
    let t = this.at + (gap > 0 && gap < 5 ? gap * dur : 0); if (t < now + 0.01 || t > now + 1.2) t = now + this.lead;                   // the first one, a pause, or far behind: a new start
    this.n = n; this.at = t + dur; return t;
  }
}
