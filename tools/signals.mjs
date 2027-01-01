// The audible signals after the IMO Code on Alerts and Indicators and the spoken messages. Signals: which one sounds in which state
// of the plant, the waves and pitches against the Code's table 7.2 and its paragraph 5.11. Messages: every message of the exercises
// and of the models is turned into words without symbols, each speaker keeps a voice of his own, only voices installed on the
// computer are used, the queue is short, and nothing is spoken when it is off.
import { readFileSync, readdirSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';
import { SIGNALS, PULSE, activeSignals, wave } from '../js/ui/signals.js';
import { speakable, speaker, tone, voice } from '../js/ui/voice.js';

let fails = 0; const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(100)} ${info}`); };
// ---------------- the waves of table 7.2
{
  const on = (code, T, dt = 0.01) => { const r = []; let t0 = null; for (let t = 0; t < T; t += dt) { const w = wave(code, t)[0]; if (w && t0 === null) t0 = t; if (!w && t0 !== null) { r.push(+(t - t0).toFixed(1)); t0 = null; } } return r; };
  const g = on('1.a', 22); T('general emergency alarm: seven short blasts and one long one, then again', g.length === 8 && g.slice(0, 7).every((x) => Math.abs(x - 1) < 0.06) && g[7] >= 5 && wave('1.a', 22.5)[0] === 1, g.join(' '));
  T('code 2 continuous', Array.from({ length: 200 }, (_, i) => wave('2', i * 0.17)[0]).every((x) => x === 1)); const q = on('3.a', 20).length / 20; T('code 3.a: pulses between 0.5 and 2 a second', q >= 0.5 && q <= 2 && PULSE >= 0.5 && PULSE <= 2, `${q.toFixed(2)} Hz`);
  const f = (code) => Array.from({ length: 400 }, (_, i) => wave(code, i * 0.01)[1]); T('codes 3.b to 3.d: rising tone, two tones, slow rise and fall in two seconds', Math.max(...f('3.b')) > 0.95 && new Set(f('3.c')).size === 2 && Math.abs(wave('3.d', 1)[1] - 1) < 1e-9 && Math.abs(wave('3.d', 2)[1]) < 1e-9);
  T('signal frequencies between 200 and 2 500 Hz, no two signals alike', SIGNALS.every((x) => x.f.every((y) => y >= 200 && y <= 2500)) && new Set(SIGNALS.map((x) => x.dev + x.code + x.f.join())).size === SIGNALS.length); const c = SIGNALS.find((x) => x.id === 'co2'); T('the siren of the extinguishing gas is a device of its own', SIGNALS.filter((x) => x.dev === c.dev).length === 1);
}
// ---------------- which signal sounds
{
  const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.run(3); return sim; }, ids = (sim) => activeSignals(sim.s).map((x) => x.id).join(' ');
  const quiet = ['cold', 'inport', 'power', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea'].map((ic) => [ic, ids(load(ic))]).filter(([ic, x]) => x && !/cold/.test(ic)); T('nothing sounds in the prepared conditions', !quiet.length, quiet.map((x) => x.join(': ')).join('; '));
  let sim = load('standby'); sim.set('mec.loc', 'ecr', null); sim.run(1); sim.bridge(6); sim.run(1); const a = ids(sim); sim.telegraph(6); sim.run(1); T('telegraph: the bell until the order is answered', /\btg\b/.test(a) && !/\btg\b/.test(ids(sim)), `${a} -> ${ids(sim) || 'silent'}`);
  sim = load('sea'); sim.fault('fire_er', 1); const t = until(sim, (s) => activeSignals(s).some((x) => x.id === 'fire'), 120, 1); const f0 = ids(sim), tg = until(sim, (s) => activeSignals(s).some((x) => x.id === 'ga'), 200, 1); T('fire: the bell with the first detector, the general alarm two minutes later if nobody answers', t > 0 && t < 60 && Math.abs(tg - 120) <= 3, `bell after ${t} s, general alarm ${tg} s later (${f0})`);
  sim.act('firedet', 'silence'); sim.run(1); T('... silenced at the panel: bell and general alarm stop, the detector stays in alarm', !/fire|ga/.test(ids(sim)) && sim.s.fd.panel.fire, ids(sim) || 'silent');
  sim = load('sea'); sim.fire('cabinet'); sim.run(1); T('door of the release cabinet opened: the siren comes first, before the gas', ids(sim).startsWith('co2') && !sim.s.fire.dis, ids(sim)); sim.fire('cabinet'); sim.run(1); T('... and stops with the door shut', !/co2/.test(ids(sim)));
  sim = load('sea'); sim.set('watch.dm', 1, null); sim.set('watch.dmT', 1615, null); sim.run(1); const d0 = ids(sim); sim.run(10); const d1 = ids(sim); sim.set('watch.dmT', 0, null); sim.run(1); T('dead man alarm: the warning three minutes before the bridge is called, gone with the button', !/dm/.test(d0) && /dm/.test(d1) && !/dm/.test(ids(sim)));
  sim = load('sea'); sim.set('watch.ums', 1, null); sim.fault('trip_swp1', 1); const h = until(sim, (s) => s.al.horn, 900, 1), k = until(sim, (s) => activeSignals(s).some((x) => x.id === 'call'), 400, 1); T('machinery alarm: the horn; in an unattended engine room not answered: the engineers are called after three minutes', h >= 0 && Math.abs(k - 180) <= 6, `${k} s`); sim.ack(); sim.run(1); T('... acknowledged: silence', !/mach|call/.test(ids(sim)), ids(sim) || 'silent');
}
// ---------------- the words
const files = (d) => readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}${e.name}/`) : e.name.endsWith('.js') ? [`${d}${e.name}`] : []));
// the messages as they stand in the program: msg('...') of the exercises and log('BRIDGE ...', 'msg'); a value put in at run time becomes 12
const texts = []; for (const f of files('../js/')) { const t = readFileSync(new URL(f, import.meta.url), 'utf8'); for (const m of t.matchAll(/(?:\bmsg\(|\.log\(|\blog\()(['`])((?:(?!\1)[^\\]|\\.)*)\1(?:\)|,\s*'(?:msg|bridge)'\))/g)) { const x = m[2].replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1').replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '12'); if (m[0].startsWith('msg(') || /^BRIDGE/.test(x)) texts.push(x); } }
T('messages found in the program', texts.length > 100, `${texts.length}`);
const bad = texts.map((x) => [x, speakable(x)]).filter(([, y]) => /[^\w\s.,;:!?'()&/\u00e9-]|\d(?:kn|kW|nm)\b|\bBRIDGE\b|m3|\/h\b|undefined/.test(y) || !y); T('every one is turned into words: no symbols, no units left', !bad.length, bad.slice(0, 3).map((x) => x[1]).join(' | ').slice(0, 220));
T('units and abbreviations', speakable('BRIDGE Rate 2400 m³/h at 45 °C, No.2 HFO tank 962 kg/m³, 12 kn, 20 % – DG1 out') === 'Rate 2400 cubic metres per hour at 45 degrees, number 2 heavy fuel oil tank 962 kilograms per cubic metre, 12 knots, 20 per cent, generator 1 out', speakable('BRIDGE Rate 2400 m³/h at 45 °C, No.2 HFO tank 962 kg/m³, 12 kn, 20 % – DG1 out'));
T('words in capitals are not spelled', speakable('HARD TO STARBOARD, NAV. FULL AHEAD') === 'hard to starboard, navigation full ahead', speakable('HARD TO STARBOARD, NAV. FULL AHEAD'));
T('who speaks', speaker('BRIDGE Cargo control room: rate 1200') === 'Cargo control room' && speaker('BRIDGE Crossing vessel, 5 min: hard over') === 'Bridge' && speaker('Electrician: repaired') === 'Electrician');
const q = ['Bridge', 'Cargo control room', 'Electrician', 'Bosun', 'Terminal'].map(tone); T('each speaker keeps his voice, the voices differ', q.every((x, i) => JSON.stringify(x) === JSON.stringify(tone(['Bridge', 'Cargo control room', 'Electrician', 'Bosun', 'Terminal'][i])) && x.pitch >= 0.8 && x.pitch <= 1.2 && x.rate > 0.9 && x.rate < 1.1) && new Set(q.map((x) => x.pitch.toFixed(2) + x.rate.toFixed(2))).size >= 4);
// ---------------- the queue with a stand-in for the browser's speech
const said = []; let voices = [], cur = null; const synth = { getVoices: () => voices, speak: (u) => { said.push(u); cur = u; }, cancel: () => { cur = null; }, addEventListener: () => {} };
globalThis.window = { speechSynthesis: synth, SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } } }; const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const tick = () => new Promise((r) => setTimeout(r, 5)), done = async () => { const u = cur; cur = null; if (u) u.onend(); await tick(); };
T('off: nothing is spoken', !voice.say('BRIDGE one') && !said.length);
voices = [{ name: 'net', lang: 'en-GB', localService: false }, { name: 'fr', lang: 'fr-FR', localService: true }]; T('only a voice of a server or of another language: refused with the reason', /no English voice/.test(await voice.set(true)) && !voice.on);
voices.push({ name: 'us', lang: 'en-US', localService: true }, { name: 'gb', lang: 'en-GB', localService: true }); T('switched on with the British voice of the computer, remembered', (await voice.set(true)) === '' && voice.on && voice.pick().name === 'gb' && store['ers.voice'] === '1' && voice.load());
for (const x of ['one', 'two', 'three', 'four', 'five', 'six']) voice.say('BRIDGE ' + x); await tick(); T('one is spoken at a time, three wait, the oldest give way', said.length === 1 && voice.queue.length === 3); for (let i = 0; i < 5; i++) await done();
T('... in the order in which they came', said.map((u) => u.text).join() === 'one,four,five,six', said.map((u) => u.text).join()); T('... with the voice of the computer', said.every((u) => u.voice.name === 'gb'));
let bell = 0; voice.say('BRIDGE seven', () => bell++); await new Promise((r) => setTimeout(r, 480)); T('a chime comes before the words', bell === 1 && said.at(-1).text === 'seven'); await done();
voice.say('BRIDGE eight'); await tick(); await voice.set(false); voice.say('BRIDGE nine'); await tick(); T('switched off: silence at once, the queue emptied, remembered', !voice.on && !voice.queue.length && said.at(-1).text === 'eight' && store['ers.voice'] === '');
console.log(fails ? `\n${fails} check(s) failed` : '\naudible signals and spoken messages: all checks passed'); process.exit(fails ? 1 : 0);
