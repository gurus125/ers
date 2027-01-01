#!/usr/bin/env node
// The noise of the machinery and what is understood in it: node tools/noise.mjs
// Estimating rules of a public manual (UFC 3-450-01), limits of the IMO noise code (MSC.337(91)), typical levels of UK guidance (MGN 658, annex 1).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Sim } from '../js/core/sim.js';
import * as N from '../js/models/noise.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0; const ok = (name, c, info = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const ic = (n) => { const x = new Sim(); x.restore(readFileSync(join(ROOT, 'ics', n + '.json'), 'utf8')); x.run(5); return x; };
const near = (a, b, d) => Math.abs(a - b) <= d, f1 = (x) => x.toFixed(1);

// ---- the rules of the manual ----
ok('casing of a 9000 kW engine at 120 rpm: 93 + 10 lg(hp) - 5', near(N.casing(9000, 120), 128.8, 0.1), f1(N.casing(9000, 120)) + ' dB');
ok('casing of a 945 kW engine at 720 rpm: 93 + 10 lg(hp) - 2', near(N.casing(945, 720), 122, 0.1), f1(N.casing(945, 720)) + ' dB');
const adj = (b, L) => L - N.dBA(b);
ok('octaves give the printed difference to dB(A): engines below 600 rpm 4 dB', near(adj(N.casingBands(9000, 120), N.casing(9000, 120)), 4, 0.7), f1(adj(N.casingBands(9000, 120), N.casing(9000, 120))));
ok('... engines of 600 to 1500 rpm 3 dB', near(adj(N.casingBands(945, 720), N.casing(945, 720)), 3, 0.7), f1(adj(N.casingBands(945, 720), N.casing(945, 720))));
ok('... above 1500 rpm 2 dB', near(adj(N.casingBands(250, 1800), N.casing(250, 1800)), 2, 0.7), f1(adj(N.casingBands(250, 1800), N.casing(250, 1800))));
const tcL = 94 + 5 * Math.log10(9000 / 0.7457); ok('... inlet of the turbocharger 3 dB', near(adj(N.inletBands(9000), tcL), 3, 0.7), f1(adj(N.inletBands(9000), tcL)));
ok('... compressor of 10 to 75 hp 97 dB(A), 3 to 9 hp 94, at 3 ft', near(N.dBA(N.compressorBands(45)), 97, 0.7) && near(N.dBA(N.compressorBands(5)), 94, 0.7), `${f1(N.dBA(N.compressorBands(45)))}, ${f1(N.dBA(N.compressorBands(5)))}`);
ok('... boiler front 88 dB(A) at 3 ft', near(N.dBA(N.BOILER), 88, 0.7), f1(N.dBA(N.BOILER)));
ok('a duct of 6 ft before the turbocharger takes 1 dB', near(N.dBA(N.inletBands(9000)) - N.dBA(N.inletBands(9000, 6)), 1, 0.01));

// ---- the spaces at sea, against typical levels and the limits ----
const sea = ic('sea'), at = (sim, id) => N.noiseAt(sim.s, id);
const typ = [['top', 105, 'cylinder tops of a slow-speed main engine'], ['flo', 95, 'after end of a slow-speed engine room, floor plates']];
for (const [id, L, t] of typ) { const a = at(sea, id).a; ok(`${t}: typical ${L} dB(A), here within 4`, near(a, L, 4), f1(a)); }
const port2 = ic('standby'); ok('between two running generators: typical 100 dB(A), here within 3', near(at(port2, 'gen').a, 100, 3), f1(at(port2, 'gen').a));
for (const p of N.SPACES) { const a = at(sea, p.id).a; ok(`${p.name}: not above the limit of ${p.lim} dB(A) at sea`, a <= p.lim, `${f1(a)} dB(A), speech interference level ${f1(at(sea, p.id).sil)}`); }
ok('the main engine is what one hears at its cylinder tops', at(sea, 'top').parts[0].name === 'Main engine', at(sea, 'top').parts[0].name);
ok('the generator is what one hears beside it', /No.1 generator engine/.test(at(sea, 'gen').parts[0].name));
const inp = ic('inport'), cold = ic('cold');
ok('in port the cylinder tops are at least 8 dB quieter', at(sea, 'top').a - at(inp, 'top').a > 8, `${f1(at(sea, 'top').a)} -> ${f1(at(inp, 'top').a)}`);
ok('a dead ship is quiet everywhere', N.SPACES.every((p) => at(cold, p.id).a < 50), f1(Math.max(...N.SPACES.map((p) => at(cold, p.id).a))));
{ const q = ic('sea'); for (const g of [1, 2, 3]) q.fault('dg_trip' + g, 1); q.run(90); const a = at(q, 'emg').a; ok('beside the running emergency generator nobody stays without protectors: above 100 dB(A)', a > 100 && a < 120, f1(a)); }
{ const q = ic('sea'), a0 = at(q, 'gen').a; q.s.el.gen[1].n = 1; q.s.el.gen[1].p = 400; const a1 = at(q, 'gen').a; ok('a second generator adds 2 to 3 dB beside the first', a1 - a0 > 1.2 && a1 - a0 < 3.1, `${f1(a0)} -> ${f1(a1)}`); }

// ---- time in the noise ----
const tab = [[85, 8], [90, 2.5], [95, 0.8], [100, 0.25], [105, 5 / 60], [110, 1.5 / 60]];
ok('time without protectors: 8 h at 85 dB(A), 15 min at 100, 5 min at 105', tab.every(([L, h]) => near(N.hoursAt(L) / h, 1, 0.1)), tab.map(([L]) => `${L}: ${(N.hoursAt(L) * 60).toFixed(1)} min`).join(', '));
ok('muffs bring the cylinder tops below 80 dB(A)', N.dBA(N.muffled(at(sea, 'top').b)) < 80, f1(N.dBA(N.muffled(at(sea, 'top').b))));

// ---- speech ----
const quiet = new Array(7).fill(0), v = N.VOICE.map((x) => x + 65);
ok('the voice adds up to its level in dB(A)', near(N.dBA([-99, ...N.VOICE]), 0, 0.2), f1(N.dBA([-99, ...N.VOICE])));
ok('index of a clear voice in silence: excellent', N.sti(v, quiet) > 0.9, N.sti(v, quiet).toFixed(2));
ok('speech as loud as the noise in every octave: about 0.5', near(N.sti(v, v), 0.5, 0.05), N.sti(v, v).toFixed(2));
ok('15 dB below the noise: nothing', N.sti(v, v.map((x) => x + 15)) < 0.01);
let mono = 1, last = 2; for (let d = -20; d <= 20; d++) { const x = N.sti(v, v.map((y) => y + d)); if (x > last + 1e-9) mono = 0; last = x; } ok('more noise never helps', mono === 1);
// telephone use against the speech interference level: satisfactory to 60 dB, difficult to 75, unsatisfactory above
const eng = at(sea, 'gen').b, lvl = (L) => { const d = L - N.sil(eng); return eng.map((x) => x + d); }, bq = at(sea, 'brd').b, tel = (L) => N.speech('handset', bq, 'handset', lvl(L));
ok('telephone at a speech interference level of 58 dB: satisfactory (good or better)', N.gradeOf(tel(58)) >= 4, tel(58).toFixed(2));
ok('... at 68 dB: difficult (fair or poor)', [2, 3].includes(N.gradeOf(tel(68))), tel(68).toFixed(2));
ok('... at 78 dB: unsatisfactory (bad)', N.gradeOf(tel(78)) === 1, tel(78).toFixed(2));
const g = (sim, a, da, b, db, l = 0, c = 0) => { const x = N.speech(da, at(sim, a).b, db, at(sim, b).b, l, c); return [x, N.gradeOf(x)]; }, show = (x) => `${x[0].toFixed(2)} ${N.GRADES[x[1]]}`;
let x = g(sea, 'brd', 'handset', 'ecr', 'handset'); ok('bridge to control room by telephone: good', x[1] >= 4, show(x));
x = g(sea, 'brd', 'handset', 'loc', 'handset'); ok('to the local control stand with the engine running, without a hood: bad', x[1] === 1, show(x));
x = g(sea, 'brd', 'handset', 'loc', 'hood'); ok('... under the acoustic hood: fair at least', x[1] >= 3, show(x));
x = g(sea, 'brd', 'sound', 'loc', 'headset'); ok('... with the sound-powered headset: fair at least', x[1] >= 3, show(x));
x = g(sea, 'loc', 'handset', 'brd', 'handset'); const x2 = g(sea, 'loc', 'hood', 'brd', 'handset'); ok('the noise goes into the microphone too: from the stand the hood is better', x2[0] > x[0], `${show(x)} -> ${show(x2)}`);
x = g(sea, 'brd', 'sound', 'ecr', 'sound', 0); const x3 = g(sea, 'brd', 'sound', 'ecr', 'sound', 10); ok('ten decibels lost on the sound-powered line are heard', x[0] - x3[0] > 0.15, `${show(x)} -> ${show(x3)}`);
x = g(sea, 'brd', 'handset', 'ecr', 'handset', 0, 0.8); ok('a crackling handset costs two steps', x[1] <= 3, show(x));
ok('a bell of 80 dB(A) is surely heard in the control room, a horn of 100 not beside the generators', N.heard(82, at(sea, 'ecr').a) === 2 && N.heard(100, at(sea, 'gen').a) < 2);
{ const t0 = process.hrtime.bigint(); for (let i = 0; i < 200; i++) for (const p of N.SPACES) N.noiseAt(sea.s, p.id); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 200; ok('all spaces are calculated in a few milliseconds', ms < 12, ms.toFixed(2) + ' ms'); }
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
