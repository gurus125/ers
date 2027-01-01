// The walk through the engine room (js/models/arrange.js, senses.js, round.js, js/ui/ship3d.js): every machine has a place that can be
// reached, every instrument a dial that can be seen from where the person stands, every sign is found with its sense, the round sheet
// keeps what was found, the noise and the evacuation reach the person; the table of the signs for the round drills is the one measured.
//   node tools/round.mjs            the whole test
//   node tools/round.mjs --write    measures js/core/round-data.js anew
import { readFileSync, writeFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FAULTS } from '../js/core/faults.js';
import { MOTORS } from '../js/core/plant.js';
import { ROUND } from '../js/core/round-data.js';
import { AR, DECK, STAIRS, THING, THINGS, THING_OF_MOTOR, WALLS, boxOf, deckAt, free, frontOf, placeName, route, walkTime } from '../js/models/arrange.js';
import { GAUGES, GLASSES, SENSES, SIGN_OF, effects, foundBy, gaugesAt, glassAt, placeOf, running, senseAt, signsAt, toFind } from '../js/models/senses.js';
import { AREAS, AREA_OF, RND, areasOf, complete, dryThing, lastSheet, readAll, roundNote, roundReply, roundWords, spaceHere, tooDeep, wrongNotes } from '../js/models/round.js';
import { noiseAt } from '../js/models/noise.js';
import { volumeAt } from '../js/models/flooding.js';
import { buildShip } from '../js/ui/ship3d.js';
import { PAGES } from '../js/ui/pages.js';

let bad = 0; const T = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(96)} ${info}`); };
const RAW = {}, raw = (ic) => (RAW[ic] = RAW[ic] || readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')), load = (ic) => { const a = new Sim(); a.restore(raw(ic)); return a; };
const ICS = ['cold', 'power', 'inport', 'standby', 'sea', 'dock'], few = (l, n = 6) => (l.length ? l.slice(0, n).join('; ') + (l.length > n ? ` (+${l.length - n})` : '') : '');

/** Malfunctions that leave their sign at the machine some seconds after they were set, in a condition as it is. */
function measured(ic) {
  const a = load(ic), base = a.snapshot(), out = [];
  for (const f of FAULTS) { const q = SIGN_OF[f.id]; if (!q) continue; a.restore(base); a.fault(f.id, f.sev ? 0.6 : 1); a.run(5); if (signsAt(a.s, q[0]).some((x) => x.f === f.id)) out.push(f.id); }
  return out;
}
if (process.argv.includes('--write')) {
  const l = ['sea', 'inport'].map((ic) => [ic, measured(ic)]);
  writeFileSync(new URL('../js/core/round-data.js', import.meta.url), `// Malfunctions whose sign is there on a round (senses.js) when the ship is at sea or in port as in the initial conditions, 60 % where the\n// severity can be set. Measured by "node tools/round.mjs --write"; the round drills (drill.js) choose from them.\nexport const ROUND = {\n${l.map(([ic, x]) => `  ${ic}: '${x.join(' ')}',\n`).join('')}};\n`);
  console.log(l.map(([ic, x]) => `${ic} ${x.length}`).join(', ')); process.exit(0);
}

// ---------------------------------------------------------------- the arrangement
{
  const ids = THINGS.map((t) => t.id), over = (a, b) => [0, 1, 2].every((i) => a[i] < b[i + 3] - 0.01 && b[i] < a[i + 3] - 0.01), hit = [];
  for (let i = 0; i < THINGS.length; i++) { const t = THINGS[i], b = boxOf(t); if (!t.solid) continue; for (let j = i + 1; j < THINGS.length; j++) if (THINGS[j].solid && over(b, boxOf(THINGS[j]))) hit.push(`${t.id} in ${THINGS[j].id}`); for (const w of WALLS) if (over(b, w)) hit.push(`${t.id} in a wall`); if (!DECK[t.d].area.some((a) => b[0] >= a[0] - 0.01 && b[3] <= a[2] + 0.01 && b[1] >= a[1] - 0.01 && b[4] <= a[3] + 0.01)) hit.push(`${t.id} beside the deck`); }
  T('machines: each once, on its deck, none inside another or in a wall', new Set(ids).size === ids.length && !hit.length, few(hit) || `${ids.length} machines on ${Object.keys(DECK).length} decks`);
  const far = THINGS.map((t) => [t.id, frontOf(t) ? walkTime('con', t.id) : Infinity]), no = far.filter(([, w]) => !Number.isFinite(w)), m = far.reduce((a, b) => (b[1] > a[1] ? b : a));
  T('from the control console a way leads to every machine', !no.length, no.length ? few(no.map((x) => x[0])) : `the farthest ${THING[m[0]].n}, ${m[1].toFixed(0)} s`);
  // every way is walked in steps of a third of a metre: always on a deck or a ladder, never through a machine
  const ill = []; let n = 0, len = 0;
  for (const t of THINGS) { const w = route(frontOf(THING.con).p, frontOf(t).p), r = w && w.pts; if (!r) continue; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = Math.abs(b[2] - a[2]); len += L; if (dz > 0.05) continue; for (let u = 0; u <= L; u += 0.33) { const x = a[0] + ((b[0] - a[0]) * u) / (L || 1), y = a[1] + ((b[1] - a[1]) * u) / (L || 1); n++; if (!free(x, y, a[2], AR.r * 0.6)) { ill.push(`${t.id} at ${x.toFixed(1)}/${y.toFixed(1)}/${a[2].toFixed(1)}`); break; } } } }
  T('the ways lead over the decks, not through machines', !ill.length && n > 5000, few(ill) || `${n} points on ${(len / 1000).toFixed(1)} km`);
  const lost = Object.keys(MOTORS).filter((k) => MOTORS[k].ship !== 'ms' && !THING_OF_MOTOR[k]); T('the motors have a place, except those outside the engine room', lost.every((k) => ['efp', 'foamp', 'bt', 'btp', 'refdh'].includes(k)), lost.join(' '));
  T('every area of the round sheet has machines enough', AREAS.every((a) => a.th.every((t) => THING[t]) && a.n <= a.th.length && a.n > 0) && new Set(AREAS.flatMap((a) => a.th)).size === AREAS.flatMap((a) => a.th).length, `${AREAS.length} areas, ${Object.keys(AREA_OF).length} machines, at least ${AREAS.filter((a) => !a.opt).reduce((n1, a) => n1 + a.n, 0)} to be visited`);
  const ids2 = new Set(PAGES.map((p) => p.id)), lostP = THINGS.filter((t) => t.p && !ids2.has(t.p)).map((t) => `${t.id}: ${t.p}`); T('the page with the whole system exists for every machine', !lostP.length, few(lostP) || `${THINGS.filter((t) => t.p).length} machines`);
  T('the ladders join decks that exist', STAIRS.length > 5 && THINGS.every((t) => deckAt(...frontOf(t).p.slice(0, 2), DECK[t.d].z) !== undefined), `${STAIRS.length} ladders`);
}
// ---------------------------------------------------------------- the picture: dials, wheels and starters can be seen
{
  const S = buildShip(), P = S.M.p, F = S.M.f, flat = !Array.isArray(P[0]), at = (i) => (flat ? [P[3 * i], P[3 * i + 1], P[3 * i + 2]] : P[i]), n = {}, blind = [], none = [];
  let nan = 0; for (let i = 0; i < (flat ? P.length / 3 : P.length); i++) if (!at(i).every(Number.isFinite)) nan++; T('the picture has only real points', !nan, `${F.length} triangles`);
  for (const q of S.dials) n[q.th] = (n[q.th] || 0) + 1;
  for (const t of THINGS) { const g = (GAUGES[t.id] || []).length - (t.id === 'blr' ? 1 : 0), d = n[t.id] || 0, G = GLASSES[t.id] || t.id === 'blr'; if (d > g) blind.push(`${t.id} ${d}/${g}`); if (g > d) none.push(`${t.id} ${d}/${g}`); if (GLASSES[t.id] && !S.places[t.id].glass) none.push(`${t.id} glass`); if (!G && S.places[t.id].glass) blind.push(`${t.id} glass`); }
  T('every instrument has its dial, no dial without an instrument', !blind.length && !none.length, few([...blind, ...none]) || `${S.dials.length} dials`);
  // a ray from the eye of the person before the machine to each of them, against all triangles of the picture
  const V = F.map((f) => [at(f[0]), at(f[1]), at(f[2])]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const B = V.map((t) => [0, 1, 2].map((k) => Math.min(t[0][k], t[1][k], t[2][k])).concat([0, 1, 2].map((k) => Math.max(t[0][k], t[1][k], t[2][k]))));
  const shut = (o, d, L) => { const lo = [0, 1, 2].map((k) => Math.min(o[k], o[k] + d[k] * L) - 0.01), hi = [0, 1, 2].map((k) => Math.max(o[k], o[k] + d[k] * L) + 0.01); for (let i = 0; i < V.length; i++) { const b = B[i]; if (b[0] > hi[0] || b[3] < lo[0] || b[1] > hi[1] || b[4] < lo[1] || b[2] > hi[2] || b[5] < lo[2]) continue; const [a, p, c] = V[i], e1 = sub(p, a), e2 = sub(c, a), h = X(d, e2), A = D(e1, h); if (Math.abs(A) < 1e-9) continue; const f = 1 / A, s = sub(o, a), u = f * D(s, h); if (u < 0 || u > 1) continue; const q = X(s, e1), v = f * D(d, q); if (v < 0 || u + v > 1) continue; const t = f * D(e2, q); if (t > 0.05 && t < L) return true; } return false; };
  let k = 0; const hid = [], look = (th, what, p) => { const f = frontOf(THING[th]), o = [f.p[0], f.p[1], f.p[2] + AR.eye], v = sub(p, o), L = Math.hypot(...v); k++; if (shut(o, v.map((x) => x / L), L - 0.03)) hid.push(`${th} ${what}`); };
  for (const q of S.dials) look(q.th, `dial ${q.i}`, [q.p[0] + q.n[0] * 0.01, q.p[1] + q.n[1] * 0.01, q.p[2]]); for (const v of S.valves) look(v.t, `valve ${v.id}`, v.p);
  for (const th in S.places) { const W = S.places[th]; if (W.box) look(th, 'starter', [W.box[0] + W.n[0] * 0.05, W.box[1] + W.n[1] * 0.05, W.box[2]]); if (W.glass) look(th, 'glass', [W.glass[0] + W.n[0] * 0.01, W.glass[1] + W.n[1] * 0.01, W.glass[2] + W.glass[3] * 0.5]); }
  T('from the standing place: every dial, valve wheel, starter and level glass in sight', !hid.length, few(hid) || `${k} lines of sight`);
}
// ---------------------------------------------------------------- instruments and signs
{
  const off = [], left = {}; let n = 0;
  for (const ic of ICS) { const a = load(ic); a.run(30); for (const t of THINGS) { for (const g of gaugesAt(a.s, t.id)) { n++; if (!Number.isFinite(g.v) || (g.v < g.min - 1e-9 && g.v !== 0) || g.v > g.max + 1e-9) off.push(`${ic} ${t.id} ${g.n} ${g.v}`); } const q = glassAt(a.s, t.id); if (q && !(q.v >= 0 && q.v <= 1)) off.push(`${ic} ${t.id} glass ${q.v}`); if (![-1, 0, 1].includes(running(a.s, t.id))) off.push(`${ic} ${t.id} running`); } left[ic] = toFind(a.s).map((x) => `${x.th} ${x.x}`); }
  T('instruments finite and within their scales in all six conditions', !off.length, few(off) || `${n} readings`); T('nothing to be found in a sound plant at sea and at stand-by', !left.sea.length && !left.standby.length, few([...left.sea, ...left.standby]) || `cold ${left.cold.length}, in port ${left.inport.length}, dock ${left.dock.length}`);
  const known = new Set(FAULTS.map((f) => f.id)), wrong = Object.keys(SIGN_OF).filter((f) => !known.has(f) || !THING[SIGN_OF[f][0]] || !SENSES.some((q) => q[0] === SIGN_OF[f][1]) || SIGN_OF[f][2].length < 12);
  T('every sign belongs to a malfunction, a machine and a sense', !wrong.length, few(wrong) || `${Object.keys(SIGN_OF).length} signs: ${SENSES.map(([k, , o]) => `${o} ${Object.values(SIGN_OF).filter((q) => q[1] === k).length}`).join(', ')}`);
  const now = { sea: measured('sea'), inport: measured('inport') }, d = ['sea', 'inport'].flatMap((ic) => { const x = new Set(now[ic]), y = new Set(ROUND[ic].split(' ')); return [...x].filter((q) => !y.has(q)).concat([...y].filter((q) => !x.has(q))).map((q) => `${ic} ${q}`); });
  T('js/core/round-data.js is as measured', !d.length, few(d) || `at sea ${now.sea.length}, in port ${now.inport.length}`);
  // signs that belong to a machine or an operation not in use then: every one appears when it is
  const all = new Set([...now.sea, ...now.inport]), rest = Object.keys(SIGN_OF).filter((f) => !all.has(f)), use = (stop) => {
    const s = load('sea').s; for (const m in s.m) s.m[m].on = 1; for (const g of s.el.gen) Object.assign(g, stop ? { n: 0, cb: 0, phase: 'stop', tHt: 40 } : { n: 1, phase: 'run' });
    Object.assign(s.me, { wCond: 0.01 }); Object.assign(s.el.edg, stop ? { n: 0, tw: 30 } : { n: 1800, tw: 75 }); s.el.tg.n = 1; Object.assign(s.fwg, { pShell: 0.1, level: 0.8 }); Object.assign(s.ows, { tw: 1, dome: 0.05 }); s.blg.ppm = 30; s.wst.inc.flame = 1; s.wst.inc.wo.t = 99; s.dw.tCal = 80; s.sg.rate = 1; s.chy.tOil = 60; s.deck.tOil = 60; s.igg.flame = 1; s.m.bap1.tRu = 1; s.fm.hE = 60; return s;
  };
  const U = [use(0), use(1)], never = rest.filter((f) => !U.some((s) => { s.f = { [f]: 0.9 }; return signsAt(s, SIGN_OF[f][0]).some((x) => x.f === f); }));
  T('signs of machines and operations not in use then: there when they are', !never.length, never.join(' ') || `${rest.length} more`);
  const say = Object.keys(SIGN_OF).filter((f) => !/: .{10}/.test(foundBy(f))); T('for the instructor: where and how each is found, and the stopped motors too', !say.length && /stands still/.test(foundBy('trip_ltp1')) && placeOf('trip_ltp1') === 'ltp1' && foundBy('nonsense') === '', foundBy('blg_gland').slice(0, 90));
}
// ---------------------------------------------------------------- a round
{
  const a = load('sea'), s = a.s, r = () => s.rnd, no = [], cmd = (op, x) => { const e = a.round(op, x); if (e) no.push(`${op}: ${e}`); return e; }, go = (th) => { if (r().at !== th) { cmd('go', { th }); a.run(r().tArr - s.t + 1); } }, look = (k) => { const e = k === 'read' ? cmd('read') : cmd('look', { k }); if (e) return []; while (r().lk) a.run(0.5); return r().last ? r().last.L : []; };
  a.run(5); T('the readings of the round before are there', Object.keys(r().prev).length > 60 && r().tPrev < s.clock, `${Object.keys(r().prev).length} machines, ${((s.clock - r().tPrev) / 3600).toFixed(1)} h ago`);
  T('without a round there is no sheet to write on', a.round('note', { c: 'x' }) !== '' && a.round('look', { k: 'taste' }) !== '' && a.round('go', { th: 'moon' }) !== ''); no.length = 0;
  a.fault('blg_gland', 1); a.fault('dg_dilut1', 0.4); a.fault('sav_leak4', 0.3); a.fault('swp1_wear', 0.7); a.set('watch.dm', 1, 'Dead man alarm ON'); cmd('ear', { on: 1 }); cmd('start');
  go('swp1'); const see = look('see'), hear = look('hear'); look('read');
  T('looked at the pump: the spray is seen, the hollow sound heard, each by its own sense', see.some((x) => /sprays/.test(x.x)) && !see.some((x) => /hollow/.test(x.x)) && hear.some((x) => /hollow/.test(x.x)), `${see.length}+${hear.length}`);
  T('... noticed from a few steps away as well', effects(s).some((x) => x[0] === 'swp1' && x[1] === 'see' && x[2] === 'water') && effects(s).some((x) => x[0] === 'swp1' && x[1] === 'hear' && x[2] === 'crackle'), JSON.stringify(effects(s).filter((x) => x[0] === 'swp1')));
  look('see'); cmd('note', { c: see.find((x) => x.bad).c, k: 'see' }); T('what is right counts as right', roundNote(s, 'swp1') && r().notes[0].ok === 1 && !r().notes[0].bad, r().notes[0].x);
  go('lop1'); const f0 = look('feel'); cmd('note', { c: f0[0].c, k: 'feel' }); T('a sound machine entered is a wrong entry; it can be struck out', wrongNotes(s) === 1 && !roundNote(s, 'lop1') && a.round('strike', { i: 1 }) === '' && wrongNotes(s) === 0, f0[0].x);
  go('dg1'); T('the diluted oil is for the nose only', !look('see').some((x) => x.bad) && !look('feel').some((x) => x.bad) && look('smell').some((x) => x.bad && /diesel oil/.test(x.x)), r().last.L[0].x); cmd('note', { c: r().last.L.find((x) => x.bad).c, k: 'smell' });
  go('cyl4'); const l4 = look('feel'); cmd('note', { c: l4.find((x) => x.bad).c, k: 'feel' }); go('cyl3'); T('the hot starting air pipe is felt at its own cylinder only', l4.some((x) => /starting air pipe/.test(x.x)) && !look('feel').some((x) => x.bad), l4.find((x) => x.bad).x);
  T('an unfinished round is not complete', !complete(r().seen) && a.com('dial', { to: 'che', line: 'px' }) === '');
  for (const A of AREAS) if (!A.opt) for (const th of A.th.slice(0, A.n)) { go(th); look('see'); }
  T('every area visited', complete(r().seen), areasOf(r().seen).filter((x) => !x.ok).map((x) => x.name).join(', ') || `${Object.keys(r().seen).length} machines, ${Math.round((s.t - r().t0) / 60)} min`);
  T('the noise on the way: under the muffs a small part of the day\u2019s allowance', r().dose > 0 && r().dose < 25 && r().bare < 5 && r().alone === 0, `${r().dose.toFixed(2)} %, bare ${r().bare} s, without the dead-man alarm ${r().alone} s`);
  go('con'); cmd('end'); const q = lastSheet(s); T('the sheet: found, missed, areas, time', !!q && q.full === 1 && q.wrong === 0 && q.notes.length === 3 && !q.miss.some((m) => ['swp1', 'dg1', 'cyl4'].includes(m[0])), `${q.notes.length} findings, missed ${q.miss.length}, ${q.m} machines, noise ${q.dose} %`);
  T('said on the telephone, and what the chief engineer answers', /main sea water/.test(roundWords(s)) && /finished/.test(roundWords(s)) && /starting air pipe/.test(roundReply(s)), roundWords(s)); T('no command refused on the way', !no.length, few(no));
  const b = load('sea'); b.restore(a.snapshot()); T('kept in a snapshot', JSON.stringify(b.s.rnd.sheets) === JSON.stringify(s.rnd.sheets) && Object.keys(readAll(b.s)).length > 60);
}
// ---------------------------------------------------------------- needles outside their green range for a good reason
{
  const a = load('sea'), s = a.s, G = (th, n) => gaugesAt(s, th).find((g) => g.n === n), sheet = () => { a.round('go', { th: 'con' }); a.run(s.rnd.tArr - s.t + 1); a.round('end'); return lastSheet(s); };
  a.run(5); a.motor('ltp2', 'start'); a.motor('swp2', 'start'); a.run(45); a.gen(1, 'start'); a.run(4); const w = G('dg2', 'Oil pressure'), p = G('ltp2', 'Discharge'), left = toFind(s).map((x) => `${x.th} ${x.x}`);
  T('a generator engine starting, two pumps in place of one: needles outside the green range, nothing wrong', w.v < w.lo && !w.bad && /started/.test(w.why) && p.v > p.hi && !p.bad && p.why === 'both pumps run' && !left.length, few(left) || `${w.v.toFixed(1)} bar: ${w.why}; ${p.v.toFixed(2)} bar: ${p.why}`);
  a.round('start'); a.round('go', { th: 'ltp2' }); a.run(s.rnd.tArr - s.t + 1); a.round('note', { c: p.c }); const q = sheet();
  T('entered all the same: neither a finding nor a wrong entry, the sheet gives the reason', q.notes.length === 1 && q.notes[0].ok === 2 && q.notes[0].why === p.why && q.wrong === 0 && !wrongNotes(s) && !roundNote(s, 'ltp2') && !q.miss.length, `${q.notes[0].x}: ${q.notes[0].why}`);
  a.run(900); const idle = G('dg2', 'Water outlet'), oil = G('dg2', 'Oil pressure'); a.fault('dg_lofilt2', 1); a.run(750); const foul = G('dg2', 'Oil pressure'); T('idling it is warm after a quarter of an hour; a fouled oil filter is a finding, there is no excuse for it', idle.v >= idle.lo && !oil.bad && foul.bad === 1 && !foul.why, `${idle.v.toFixed(0)} \u00b0C; ${oil.v.toFixed(1)} bar, then ${foul.v.toFixed(1)} bar`);
  a.motor('lop2', 'start'); a.run(60); const o = G('lop2', 'Motor current'); T('two lubricating oil pumps against the relief valve: the overloaded motor is a finding', o.bad === 1 && !o.why, `${o.v.toFixed(0)} %`);
}
// ---------------------------------------------------------------- noise, evacuation, carbon dioxide, idleness, two people
{
  const a = load('sea'), s = a.s, db = (th) => { const p = frontOf(THING[th]).p; return noiseAt(s, spaceHere(...p)).a; }; a.run(5); const v = Object.fromEntries(['con', 'cyl3', 'dg1', 'hpur1', 'sgear', 'edg', 'swp1', 'los'].map((th) => [th, Math.round(db(th) * 10) / 10]));
  T('noise by place: control room quiet, engine tops loudest, emergency generator room still', v.con < 75 && v.cyl3 > 95 && v.cyl3 < 110 && v.cyl3 >= v.swp1 - 1 && v.dg1 > 95 && v.edg < 60 && v.hpur1 > 80 && v.sgear > 75, JSON.stringify(v));
  T('names of places', placeName(...frontOf(THING.con).p) === 'Engine control room' && /Emergency generator/.test(placeName(...frontOf(THING.edg).p)), placeName(...frontOf(THING.swp1).p));
  a.round('start', {}); a.round('go', { th: 'dg3' }); a.run(60); const n0 = s.rnd.bare, n1 = s.rnd.alone; a.set('watch.dm', 1, null); a.run(20); const n2 = s.rnd.alone; a.set('watch.dm', 0, null); a.fire('evac'); a.run(15); const inside = s.rnd.in; a.run(RND.react + 90); T('evacuation alarm: the person leaves and reports; without muffs and without the dead-man alarm the seconds count', inside === 1 && !s.rnd.in && s.rnd.at === 'con' && s.rnd.fled === 1 && n0 > 20 && n1 > 20 && n2 - n1 <= RND.step, `bare ${Math.round(n0)} s, alone ${Math.round(n1)} s`);
  const c = load('sea'); c.run(5); c.round('go', { th: 'swp1' }); c.run(60); c.s.fire.dis = 1; c.run(3); const hurt = c.s.rnd.cas; T('carbon dioxide released with a person inside: hurt, and no more commands', hurt === 1 && c.round('start', {}) !== '' && c.round('reset', {}) === '' && c.s.rnd.at === 'con');
  const d = load('sea'); d.run(5); d.round('go', { th: 'swp1' }); d.run(60); d.run(RND.idle + 5); d.run(90); T('who has gone away without a word is taken back to the control room', d.s.rnd.at === 'con' && !d.s.rnd.in, `after ${RND.idle} s`);
  const e = load('sea'); e.run(5); e.round('start', { who: 'PC-1' }); T('a round belongs to who began it', /another/.test(e.round('go', { th: 'dg1', who: 'PC-2' })) && e.round('go', { th: 'dg1', who: 'PC-1' }) === '');
}
// ---------------------------------------------------------------- water in the engine room and in the steering gear room
{
  const a = load('sea'), s = a.s, told = () => s.log.some((l) => /climbed out/.test(l.x)), at = (th) => frontOf(THING[th]).p; a.run(5); a.round('go', { th: 'swp1' }); a.run(60);
  s.blg.flood = volumeAt(2.2 + RND.wade - 0.1); a.run(2); const w0 = s.rnd.at, t0 = told(); s.blg.flood = volumeAt(2.2 + RND.wade + 0.15); a.run(2); const w1 = s.rnd.at, up = at(w1);
  T('water on the floor plates: up to the hip the watch-keeper stays, then they climb to the nearest machine that stands dry', w0 === 'swp1' && !t0 && w1 !== 'swp1' && told() && !tooDeep(s, up) && dryThing(s, 'swp1') === w1 && walkTime('swp1', w1) < 60, `${THING[w1].n}, ${(up[2] - 2.2).toFixed(1)} m higher, ${walkTime('swp1', w1).toFixed(0)} s`);
  T('... and nobody goes back down into it; the control room and the emergency generator can be reached', /too deep/.test(a.round('go', { th: 'swp1' })) && s.rnd.at === w1 && a.round('go', { th: 'edg' }) === '');
  const b = load('sea'), q = b.s; b.run(5); b.round('go', { th: 'sgp1' }); b.run(90); const here = q.rnd.at, dry = !senseAt(q, 'sgp1', 'see').some((x) => /cm deep/.test(x.x)); b.fault('fld_rudder', 1); b.run(900);
  T('a worn packing of the rudder trunk is seen at the steering gear, its water on the floor of the whole room', here === 'sgp1' && dry && senseAt(q, 'sgear', 'see').some((x) => x.bad && /rudder trunk/.test(x.x)) && ['sgear', 'sgp1', 'sgp2', 'sgl'].every((th) => senseAt(q, th, 'see').some((x) => x.bad && /cm deep/.test(x.x))) && !senseAt(q, 'swp1', 'see').some((x) => /cm deep/.test(x.x)), senseAt(q, 'sgear', 'see').filter((x) => x.bad).map((x) => x.x).join(' '));
  q.fld.sgV = 1.25 * 78; b.run(2); T('the steering gear room under water: the same there', q.rnd.at !== 'sgp1' && !tooDeep(q, at(q.rnd.at)) && /too deep/.test(b.round('go', { th: 'sgear' })) && !tooDeep(q, at('edg')), THING[q.rnd.at].n);
  b.valve('sgDrain', 1); b.run(1); T('its drain to the aft bilge well stands at the steering gear pump', THING.sgp1.v.includes('sgDrain') && q.v.sgDrain === 1);
}
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
