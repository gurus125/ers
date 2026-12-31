// Engine room ambience synthesised with the Web Audio API (no sound files):
// main engine firing rumble, turbocharger whine, diesel generators, ventilation, starting air
// and boiler burner. Levels follow the live plant state. The large circuit breakers are heard when they close or open.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** The positions of the large breakers as a string of 0 and 1: generators, shore, bus tie, emergency generator, shaft and turbine generator, high-voltage shore supply, battery. */
export const breakers = (s) => { const e = s.el; return [...e.gen.map((g) => g.cb), e.shore.cb, e.tie, e.edg.cb, e.sg ? e.sg.cb : 0, e.tg ? e.tg.cb : 0, s.hv ? s.hv.hvcb : 0, s.bs ? s.bs.cb : 0].map((x) => (x ? 1 : 0)).join(''); };

export const sound = {
  on: false, level: 0.6, ctx: null, n: null, cbs: '',
  load() { try { this.level = +(localStorage.getItem('ers.vol') ?? 0.6); } catch (e) { /* default */ } },
  /** Must be called from a user gesture. */
  toggle() { if (this.on) { this.on = false; if (this.n) this.n.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); } else { this.on = true; this.build(); if (this.ctx.state === 'suspended') this.ctx.resume(); } return this.on; },
  setLevel(v) { this.level = clamp(v, 0, 1); try { localStorage.setItem('ers.vol', String(this.level)); } catch (e) { /* ignore */ } },
  noiseBuffer(kind) {
    const c = this.ctx, len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return buf;
  },
  src(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; },
  build() {
    if (this.n) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { this.on = false; return; }
    const c = this.ctx = new AC(), g = (v = 0) => { const x = c.createGain(); x.gain.value = v; return x; };
    const f = (type, freq, q = 1) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = freq; x.Q.value = q; return x; };
    const osc = (type, freq) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o; };
    const master = g(0); const comp = c.createDynamicsCompressor(); master.connect(comp); comp.connect(c.destination);
    const brown = this.noiseBuffer('brown'), white = this.noiseBuffer('white');
    // main engine: band-limited noise amplitude-modulated at the firing frequency, plus a low tone
    const meG = g(0), meMod = g(0), meLfo = osc('sine', 8), meLfoG = g(0);
    this.src(brown).connect(f('lowpass', 180)).connect(meMod); meMod.connect(meG); meLfo.connect(meLfoG); meLfoG.connect(meMod.gain);
    const meTone = osc('sawtooth', 30), meToneG = g(0); meTone.connect(f('lowpass', 140)).connect(meToneG); meToneG.connect(meG); meG.connect(master);
    // exhaust / valve gear: higher band clatter with the same modulation
    const exMod = g(0), exG = g(0); this.src(white).connect(f('bandpass', 900, 0.8)).connect(exMod); exMod.connect(exG); meLfoG.connect(exMod.gain); exG.connect(master);
    // turbocharger
    const tc = osc('sine', 600), tcG = g(0), tc2 = osc('triangle', 1200), tc2G = g(0); tc.connect(tcG); tc2.connect(tc2G); tcG.connect(master); tc2G.connect(master);
    const tcN = g(0); this.src(white).connect(f('highpass', 2500)).connect(tcN); tcN.connect(master);
    // diesel generators
    const dg = osc('sawtooth', 72), dgG = g(0); dg.connect(f('lowpass', 420)).connect(dgG); dgG.connect(master);
    const dgN = g(0); this.src(brown).connect(f('bandpass', 320, 0.7)).connect(dgN); dgN.connect(master);
    // ventilation and general machinery
    const fan = g(0); this.src(white).connect(f('bandpass', 520, 0.4)).connect(fan); fan.connect(master);
    // starting air / compressors
    const air = g(0); this.src(white).connect(f('highpass', 3800)).connect(air); air.connect(master);
    const cmp = osc('square', 24), cmpG = g(0); cmp.connect(f('lowpass', 200)).connect(cmpG); cmpG.connect(master);
    // boiler burner
    const brn = g(0); this.src(brown).connect(f('lowpass', 500)).connect(brn); brn.connect(master);
    this.n = { master, meG, meMod, meLfo, meLfoG, meTone, meToneG, exG, exMod, tc, tcG, tc2, tc2G, tcN, dg, dgG, dgN, fan, air, cmp, cmpG, brn };
  },
  /** A breaker closes or opens: the spring's blow and the rattle of the frame. */
  clunk(at = 0) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), nz = c.createBufferSource(), ng = c.createGain(), f = c.createBiquadFilter();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(1e-3, t + 0.2); o.connect(g); g.connect(this.n.master); o.start(t); o.stop(t + 0.25);
    nz.buffer = this.noise = this.noise || this.noiseBuffer('white'); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.7; ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(1e-3, t + 0.09); nz.connect(f); f.connect(ng); ng.connect(this.n.master); nz.start(t); nz.stop(t + 0.12);
  },
  update(s, frozen) {
    const cbs = breakers(s), was = this.cbs; this.cbs = cbs;
    if (!this.on || !this.n) return;
    if (was && was !== cbs && !frozen) { let k = 0; for (let i = 0; i < cbs.length; i++) if (cbs[i] !== was[i] && k < 3) this.clunk(0.09 * k++); }
    const n = this.n, t = this.ctx.currentTime, set = (p, v, tau = 0.15) => p.setTargetAtTime(v, t, tau);
    set(n.master.gain, frozen ? 0 : this.level * 0.5, 0.1);
    const rpm = Math.abs(s.me.rpm), firing = s.mec.state === 'run' ? 1 : 0, load = clamp(s.me.load / 100, 0, 1.1);
    const fire = Math.max(1, (rpm / 60) * 6);                                   // firing frequency, 6 cylinders two-stroke
    set(n.meLfo.frequency, fire); set(n.meTone.frequency, clamp(fire * 3, 18, 60));
    const meLvl = rpm > 3 ? (firing ? 0.25 + 0.55 * load : 0.12) : 0;
    set(n.meMod.gain, meLvl * 0.6); set(n.meLfoG.gain, meLvl * 0.5); set(n.meG.gain, rpm > 3 ? 1 : 0); set(n.meToneG.gain, firing ? 0.05 + 0.1 * load : 0);
    set(n.exMod.gain, firing ? 0.01 + 0.03 * load : 0); set(n.exG.gain, 1);
    const tcr = clamp(s.me.tcRpm / 13000, 0, 1.2);
    set(n.tc.frequency, 500 + 2300 * tcr); set(n.tc2.frequency, 1000 + 4600 * tcr); set(n.tcG.gain, 0.035 * tcr * tcr); set(n.tc2G.gain, 0.012 * tcr * tcr); set(n.tcN.gain, 0.02 * tcr * tcr + (s.me.surge ? 0.08 * (0.5 + 0.5 * Math.sin(t * 9)) : 0));
    let ng = 0, pg = 0, nrm = 0; for (const g of s.el.gen) if (g.n > 0.3) { ng++; pg += clamp(g.p / 900, 0, 1.1); nrm = Math.max(nrm, g.n); }
    if (s.el.edg.phase === 'run') { ng += 0.7; nrm = Math.max(nrm, 1); }
    set(n.dg.frequency, 72 * (nrm || 1)); set(n.dgG.gain, ng ? 0.05 + 0.025 * ng + 0.03 * pg : 0); set(n.dgN.gain, ng ? 0.25 + 0.12 * ng + 0.15 * pg : 0);
    const fans = s.m.erf1.on + s.m.erf2.on + (s.m.blw1.on + s.m.blw2.on) * 1.5 + (s.el.bus.live ? 0.5 : 0);
    set(n.fan.gain, 0.012 * fans, 0.5);
    set(n.air.gain, s.me.startAir ? 0.12 : s.air.sv ? 0.08 : 0, 0.05);
    const nc = s.m.mac1.on + s.m.mac2.on + s.m.eac.on * 0.6; set(n.cmpG.gain, 0.045 * nc, 0.3);
    set(n.brn.gain, s.stm.brn.state === 'fire' ? 0.25 + 0.3 * s.stm.brn.load : s.stm.brn.state === 'purge' || s.stm.brn.state === 'post' ? 0.12 : 0, 0.4);
  },
};
