// Engine room ambience synthesised with the Web Audio API (no sound files):
// main engine firing rumble, turbocharger whine, diesel generators, ventilation, starting air
// and boiler burner. Levels follow the live plant state. The large circuit breakers are heard when they close or open.
// On the walk through the engine room the mix follows the place: sound.place holds the parts of the noise there (js/models/noise.js),
// the machine at hand with what is wrong with it, the ear muffs and the listening rod.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** The positions of the large breakers as a string of 0 and 1: generators, shore, bus tie, emergency generator, shaft and turbine generator, high-voltage shore supply, battery. */
export const breakers = (s) => { const e = s.el; return [...e.gen.map((g) => g.cb), e.shore.cb, e.tie, e.edg.cb, e.sg ? e.sg.cb : 0, e.tg ? e.tg.cb : 0, s.hv ? s.hv.hvcb : 0, s.bs ? s.bs.cb : 0].map((x) => (x ? 1 : 0)).join(''); };

/** Which voice of the synthesiser a source of noise belongs to. */
const groupOf = (id, name) => (id === 'me' ? 'me' : id === 'tc' ? 'tc' : /^(dg\d|tg|edg)$/.test(id) ? 'dg' : /^(mac|refc)\d$|^(eac|accp)$/.test(id) ? 'cmp' : id === 'blr' ? 'brn' : !id || /^(erf|blw)\d$/.test(id) ? (/wall|hull/.test(name) ? 'rum' : 'fan') : 'pmp');
/** Levels of the voices at a place [dB(A)] and k, the gain that keeps quiet places audible: the ear adapts, the range of the loudspeaker is small. */
export function levels(P) { const L = { me: 0, tc: 0, dg: 0, cmp: 0, brn: 0, rum: 0, fan: 0, pmp: 0 }; for (const q of P.parts) L[groupOf(q.id, q.name)] += 10 ** (q.a / 10); for (const g in L) L[g] = L[g] > 0 ? 10 * Math.log10(L[g]) : -99; L.k = 10 ** ((-0.55 * (P.a - 100)) / 20); return L; }
/** The machine at hand: [tone Hz, its gain, hum of the motor, middle of the noise Hz, its gain], by the kind of the machine (js/models/arrange.js). */
const NEAR = {
  vp: [178, 0.05, 0.05, 650, 0.1], hp: [178, 0.05, 0.05, 650, 0.1], sp: [355, 0.07, 0.04, 900, 0.05], fan: [236, 0.04, 0.03, 420, 0.22], blower: [236, 0.05, 0.03, 480, 0.25], ahu: [180, 0.03, 0.03, 380, 0.2], cmp: [24, 0.16, 0.03, 300, 0.12], pur: [140, 0.06, 0.05, 2400, 0.06], pack: [263, 0.09, 0.04, 1400, 0.05], hps: [263, 0.09, 0.04, 1400, 0.06],
  dg: [72, 0.12, 0.02, 320, 0.3], edg: [90, 0.12, 0.02, 340, 0.3], ttg: [600, 0.05, 0.03, 2000, 0.1], tc: [2800, 0.05, 0, 5000, 0.12], part: [34, 0.14, 0, 180, 0.5], stand: [34, 0.1, 0, 180, 0.35], stb: [0, 0, 0, 120, 0.2], blr: [60, 0.02, 0.02, 260, 0.5], inc: [60, 0.02, 0.02, 260, 0.4], igg: [60, 0.02, 0.02, 260, 0.45], sgear: [263, 0.04, 0.02, 900, 0.04], fwg: [178, 0.03, 0.03, 900, 0.1],
};
export const DEFECTS = ['rough', 'crackle', 'knock', 'rattle', 'hiss', 'whistle', 'whine', 'roar'];

export const sound = {
  /** On the walk: { a: dB(A), parts, ear, kind, run, df: [defect, size] | null, rod: 1 while the person listens }; otherwise null. */
  place: null,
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
  /** The sounds of what is wrong, as loops of some seconds. */
  defectBuffer(kind) {
    const c = this.ctx, R = c.sampleRate, len = R * 3, buf = c.createBuffer(1, len, R), d = buf.getChannelData(0), hit = (at, f, dec, a) => { for (let i = 0, k = Math.floor(at * R); i < R * 0.25 && k + i < len; i++) d[k + i] += a * Math.sin((2 * Math.PI * f * i) / R) * Math.exp((-dec * i) / R); };
    if (kind === 'rough') { let e = 1; for (let i = 0; i < len; i++) { const p = (i * 47) / R; if (Math.floor(p) !== Math.floor((i - 1) * 47 / R)) e = 0.35 + 0.65 * Math.random(); d[i] = (Math.random() * 2 - 1) * (0.2 + 0.8 * e * Math.abs(Math.sin(Math.PI * p)) ** 6); } }
    else if (kind === 'crackle') { let y = 0; for (let i = 0; i < len; i++) { y = 0.6 * y + (Math.random() < 0.004 ? (Math.random() < 0.5 ? -1 : 1) * (0.3 + 0.7 * Math.random()) : 0); d[i] = y; } }
    else if (kind === 'knock') for (let k = 0; k < 9; k++) { hit(k / 3, 85, 26, 0.9); hit(k / 3, 900, 160, 0.25); }
    else for (let k = 0; k < 40; k++) hit((k + 0.7 * Math.random()) * 0.075, 1500 + 700 * Math.random(), 150, 0.3 + 0.4 * Math.random());
    return buf;
  },
  src(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; },
  build() {
    if (this.n) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { this.on = false; return; }
    const c = this.ctx = new AC(), g = (v = 0) => { const x = c.createGain(); x.gain.value = v; return x; };
    const f = (type, freq, q = 1) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = freq; x.Q.value = q; return x; };
    const osc = (type, freq) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o; };
    const master = g(0), amb = g(1), muff = f('lowpass', 20000, 0.5); const comp = c.createDynamicsCompressor(); amb.connect(master); master.connect(muff); muff.connect(comp); comp.connect(c.destination);
    const brown = this.noiseBuffer('brown'), white = this.noiseBuffer('white');
    // main engine: band-limited noise amplitude-modulated at the firing frequency, plus a low tone
    const meG = g(0), meMod = g(0), meLfo = osc('sine', 8), meLfoG = g(0);
    this.src(brown).connect(f('lowpass', 180)).connect(meMod); meMod.connect(meG); meLfo.connect(meLfoG); meLfoG.connect(meMod.gain);
    const meTone = osc('sawtooth', 30), meToneG = g(0); meTone.connect(f('lowpass', 140)).connect(meToneG); meToneG.connect(meG); meG.connect(amb);
    // exhaust / valve gear: higher band clatter with the same modulation
    const exMod = g(0), exG = g(0); this.src(white).connect(f('bandpass', 900, 0.8)).connect(exMod); exMod.connect(exG); meLfoG.connect(exMod.gain); exG.connect(amb);
    // turbocharger
    const tc = osc('sine', 600), tcG = g(0), tc2 = osc('triangle', 1200), tc2G = g(0); tc.connect(tcG); tc2.connect(tc2G); tcG.connect(amb); tc2G.connect(amb);
    const tcN = g(0); this.src(white).connect(f('highpass', 2500)).connect(tcN); tcN.connect(amb);
    // diesel generators
    const dg = osc('sawtooth', 72), dgG = g(0); dg.connect(f('lowpass', 420)).connect(dgG); dgG.connect(amb);
    const dgN = g(0); this.src(brown).connect(f('bandpass', 320, 0.7)).connect(dgN); dgN.connect(amb);
    // ventilation and general machinery
    const fan = g(0); this.src(white).connect(f('bandpass', 520, 0.4)).connect(fan); fan.connect(amb);
    // starting air / compressors
    const air = g(0); this.src(white).connect(f('highpass', 3800)).connect(air); air.connect(master);
    const cmp = osc('square', 24), cmpG = g(0); cmp.connect(f('lowpass', 200)).connect(cmpG); cmpG.connect(amb);
    // boiler burner
    const brn = g(0); this.src(brown).connect(f('lowpass', 500)).connect(brn); brn.connect(amb);
    // pumps, and what comes through a bulkhead or the hull: only on the walk
    const pmp = g(0); osc('sawtooth', 178).connect(f('lowpass', 420)).connect(pmp); this.src(white).connect(f('bandpass', 650, 0.6)).connect(pmp); pmp.connect(amb); const rum = g(0); this.src(brown).connect(f('lowpass', 120)).connect(rum); rum.connect(amb);
    // the machine at hand, and what is wrong with it
    const near = g(0), nT = osc('sawtooth', 178), nTf = f('lowpass', 600), nTG = g(0), nH = osc('sine', 59), nHG = g(0), nNf = f('bandpass', 650, 0.6), nNG = g(0); nT.connect(nTf).connect(nTG); nTG.connect(near); nH.connect(nHG); nHG.connect(near); this.src(white).connect(nNf).connect(nNG); nNG.connect(near); near.connect(master);
    const df = {}; for (const [k, h, q] of [['rough', 2600, 0.6], ['crackle', 3200, 0.5], ['knock', 0, 0], ['rattle', 1700, 0.8]]) { df[k] = g(0); const z = this.src(this.defectBuffer(k)); (h ? z.connect(f('bandpass', h, q)) : z).connect(df[k]); df[k].connect(master); }
    df.hiss = g(0); this.src(white).connect(f('highpass', 3200)).connect(df.hiss); df.hiss.connect(master); df.whistle = g(0); const wh = osc('sine', 2650), wv = osc('sine', 5.5), wg = g(35); wv.connect(wg); wg.connect(wh.frequency); wh.connect(df.whistle); df.whistle.connect(master); df.whine = g(0); osc('triangle', 1150).connect(df.whine); df.whine.connect(master); df.roar = g(0); this.src(brown).connect(f('lowpass', 320)).connect(df.roar); df.roar.connect(master);
    this.n = { master, amb, muff, pmp, rum, near, nT, nTf, nTG, nHG, nNf, nNG, df, meG, meMod, meLfo, meLfoG, meTone, meToneG, exG, exMod, tc, tcG, tc2, tc2G, tcN, dg, dgG, dgN, fan, air, cmp, cmpG, brn };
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
    const P = this.place, L = P ? levels(P) : null, q = (g, ref) => (L ? 10 ** ((L[g] - ref) / 20) * L.k : 1), rod = P && P.rod ? 1 : 0;
    set(n.master.gain, frozen ? 0 : this.level * (P && P.ear && !rod ? 0.24 : 0.5), 0.1); set(n.amb.gain, rod ? 0.12 : 1, 0.2); set(n.muff.frequency, P && P.ear && !rod ? 650 : 20000, 0.1);
    const E = s.ms && s.ms.e, rpm = E ? Math.max(E[0].rpm, E[1].rpm) : Math.abs(s.me.rpm), firing = E ? (E.some((e) => e.mf > 0) ? 1 : 0) : s.mec.state === 'run' ? 1 : 0, load = clamp(E ? Math.max(E[0].load, E[1].load) / 100 : s.me.load / 100, 0, 1.1);
    const fire = Math.max(1, (rpm / 60) * (E ? 4.5 : 6));                         // firing frequency: 6 cylinders two-stroke; 9 cylinders four-stroke
    set(n.meLfo.frequency, fire); set(n.meTone.frequency, clamp(fire * 3, 18, 60));
    const meLvl = rpm > 3 ? (firing ? 0.25 + 0.55 * load : 0.12) : 0;
    set(n.meMod.gain, meLvl * 0.6); set(n.meLfoG.gain, meLvl * 0.5); set(n.meG.gain, rpm > 3 ? q('me', 98) : 0); set(n.meToneG.gain, firing ? 0.05 + 0.1 * load : 0);
    set(n.exMod.gain, firing ? 0.01 + 0.03 * load : 0); set(n.exG.gain, q('me', 98));
    const tcr = clamp(s.me.tcRpm / (E ? 17000 : 13000), 0, 1.45);               // the small turbochargers of the second ship whistle higher
    set(n.tc.frequency, 500 + 2300 * tcr); set(n.tc2.frequency, 1000 + 4600 * tcr); const kt = q('tc', 96); set(n.tcG.gain, 0.035 * tcr * tcr * kt); set(n.tc2G.gain, 0.012 * tcr * tcr * kt); set(n.tcN.gain, 0.02 * tcr * tcr * kt + (s.me.surge ? 0.08 * (0.5 + 0.5 * Math.sin(t * 9)) : 0));
    let ng = 0, pg = 0, nrm = 0; for (const g of s.el.gen) if (g.n > 0.3) { ng++; pg += clamp(g.p / 900, 0, 1.1); nrm = Math.max(nrm, g.n); }
    if (s.el.edg.phase === 'run') { ng += 0.7; nrm = Math.max(nrm, 1); }
    set(n.dg.frequency, 72 * (nrm || 1)); const kd = q('dg', 98); set(n.dgG.gain, ng ? (0.05 + 0.025 * ng + 0.03 * pg) * kd : 0); set(n.dgN.gain, ng ? (0.25 + 0.12 * ng + 0.15 * pg) * kd : 0);
    const fans = s.m.erf1.on + s.m.erf2.on + (s.m.blw1.on + s.m.blw2.on) * 1.5 + (s.el.bus.live ? 0.5 : 0);
    set(n.fan.gain, L ? 0.05 * q('fan', 84) : 0.012 * fans, 0.5); set(n.pmp.gain, L ? 0.05 * q('pmp', 90) : 0, 0.3); set(n.rum.gain, L ? 0.35 * q('rum', 78) : 0, 0.3);
    set(n.air.gain, s.me.startAir ? 0.12 : s.air.sv ? 0.08 : 0, 0.05);
    const nc = s.m.mac1.on + s.m.mac2.on + s.m.eac.on * 0.6; set(n.cmpG.gain, 0.045 * nc * q('cmp', 92), 0.3);
    set(n.brn.gain, s.stm.brn.state === 'fire' ? 0.25 + 0.3 * s.stm.brn.load : s.stm.brn.state === 'purge' || s.stm.brn.state === 'post' ? 0.12 : 0, 0.4); if (L) set(n.brn.gain, 0.4 * q('brn', 95), 0.4);
    // the machine at hand and what is wrong with it: with the listening rod it stands out of the noise
    const K = (P && NEAR[P.kind]) || [0, 0, 0, 800, 0.03], up = P && P.kind ? (rod ? 1.5 : 0.25) * (P.run === 0 ? 0.03 : 1) : 0, eng = P && (P.kind === 'part' || P.kind === 'stand'); set(n.near.gain, up, 0.2); if (K[0]) { const h = eng ? clamp(fire * 3, 18, 60) : K[0]; set(n.nT.frequency, h); set(n.nTf.frequency, Math.max(200, h * 3)); } set(n.nTG.gain, K[1]); set(n.nHG.gain, K[2]); set(n.nNf.frequency, K[3]); set(n.nNG.gain, K[4]);
    for (const k of DEFECTS) set(n.df[k].gain, P && P.df && P.df[0] === k ? (rod ? 0.5 : 0.1) * (0.35 + 0.65 * P.df[1]) * (k === 'whistle' || k === 'whine' ? 0.35 : 1) : 0, 0.15);
  },
};
