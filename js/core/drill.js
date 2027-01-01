// Watch drills: an ordinary watch in which something goes wrong that nobody has announced. A number, a level, a group of machinery
// and the condition of the ship make the drill, and the same four make the same drill on every station and at any time. What can go
// wrong is chosen from the measured signs of the malfunctions (signs.js): only what a watch-keeper is able to see in that condition.
// The result is an ordinary exercise definition (custom.js), so scoring, replay, records and the debriefing are those of every exercise.
import { FAULTS } from './faults.js';
import { signs } from './signs.js';
import { validate } from './custom.js';

export const LEVELS = [
  { id: 1, name: 'Introduction', n: 1, minutes: 30, sign: 240, find: 600, text: 'one malfunction, an alarm within four minutes, the engine and the switchboard stay in service' },
  { id: 2, name: 'Operational level', n: 2, minutes: 45, sign: 420, find: 480, text: 'two malfunctions in different systems; if nothing is done the engine may slow down' },
  { id: 3, name: 'Management level', n: 3, minutes: 60, sign: 600, find: 480, text: 'the number is not told; some show in the readings only, some lead to a shut-down or a black-out if nothing is done' },
];
export const FIELDS = [
  { id: 'any', name: 'All machinery', sys: null },
  { id: 'engine', name: 'Main engine, shaft and lubrication', sys: ['Main engine', 'Turbocharger', 'Hull & propeller', 'Lubrication'] },
  { id: 'heat', name: 'Fuel, steam and cooling', sys: ['Fuel', 'Steam', 'Cooling', 'Emissions'] },
  { id: 'power', name: 'Electrical plant', sys: ['Electrical'] },
  { id: 'aux', name: 'Auxiliary machinery', sys: ['Auxiliaries', 'Compressed air', 'Motor trips', 'Ventilation', 'Ballast', 'Cargo'] },
];
export const CONDS = [['sea', 'At sea, full away'], ['inport', 'In port, plant warm']];
/** Emergencies with a procedure of their own: they have their exercises. A scavenge fire needs a running engine. */
const NOT = /^(fire|bilge_flood|hull|cx_|ex_|scavfire)|flood|explo/;
const stem = (id) => id.replace(/\d+$/, ''), hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
/** A repeatable sequence of random numbers 0 to 1 (mulberry32). */
const random = (seed) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** The malfunctions a drill of this kind may use: [{ f, x: signs in the condition, t: second of the first sign }]. */
export function pool(level, field, ic) {
  const L = LEVELS[level - 1], sys = (FIELDS.find((q) => q.id === field) || FIELDS[0]).sys, r = [];
  for (const f of FAULTS) {
    if ((sys && !sys.includes(f.sys)) || NOT.test(f.id)) continue;
    const S = signs(f.id), x = S && S[ic]; if (!x) continue;
    const t = x.a.length ? x.a[0][1] : x.rt; if (!t || t > L.sign) continue;
    if (level === 1 && (!x.a.length || x.n > 8 || x.sld || x.sd || x.bo)) continue;
    if (level === 2 && (!x.a.length || x.sd || x.bo)) continue;
    if (level === 3 && ((x.sd && x.sd < t + 90) || (x.bo && x.bo < t + 90))) continue;            // there must be time to do something about it
    r.push({ f, x, t });
  }
  return r;
}

/** Level, machinery and condition from the identity of a drill: "drill-2-any-sea" (a kind of drill, as in a training programme) or
 *  "drill-4711-2-any-sea" (drill No. 4711 of that kind), started it is "custom-drill-4711-2-any-sea". Null for everything else. */
export function drillOf(id) {
  const m = /^(?:custom-)?drill-(?:(\d{1,6})-)?([123])-([a-z]+)-([a-z]+)$/.exec(String(id)); if (!m || !FIELDS.some((f) => f.id === m[3]) || !CONDS.some((c) => c[0] === m[4])) return null;
  return { level: +m[2], field: m[3], ic: m[4], ...(m[1] ? { n: +m[1] } : {}) };
}
/** The kind of a drill without its number; any other identity stays as it is. */
export const kindOf = (id) => { const o = drillOf(id); return o ? `drill-${o.level}-${o.field}-${o.ic}` : id; };

/** What everybody may know before the start: the situation, the open objectives and the guidance. */
export function drillType({ level = 1, field = 'any', ic = 'sea' } = {}) {
  const L = LEVELS[Math.min(3, Math.max(1, Math.round(+level) || 1)) - 1], F = FIELDS.find((q) => q.id === field) || FIELDS[0], C = CONDS.find((c) => c[0] === ic) || CONDS[0], port = C[0] === 'inport', end = L.minutes * 60;
  const tasks = [{ cond: 'bus', pts: 10, mode: 'maintain', text: 'The main switchboard live throughout the watch' }];
  if (!port) tasks.push({ cond: 'me_run', pts: 10, mode: 'maintain', text: 'The main engine kept running throughout the watch' });
  tasks.push({ cond: 'acked', pts: 5, mode: 'within', from: end - 300, within: 290, text: 'At the end of the watch: every alarm acknowledged' });
  return {
    id: `drill-${L.id}-${F.id}-${C[0]}`, title: `Watch drill, level ${L.id}: ${port ? 'in port' : 'at sea'}${F.sys ? `, ${F.name.toLowerCase()}` : ''}`, level: L.name, ic: C[0], minutes: L.minutes, rate: 30, kind: { level: L.id, field: F.id, ic: C[0] },
    stcw: `A-III/1 \u00b7 safe engineering watch \u00b7 A-III/2 \u00b7 cause of malfunctions, correcting faults${F.id === 'power' ? ' \u00b7 A-III/6 \u00b7 electrical systems' : ''}`,
    brief: `You take over the watch ${port ? 'in port: one generator on the switchboard, steam raised, the main engine warm and stopped' : 'at sea: full away on heavy fuel, one generator on the switchboard'}. The engineer you relieve has nothing to report. During the watch something will go wrong${L.id === 1 ? ': one malfunction' : L.id === 2 ? ': two malfunctions in different systems' : '; how often is not told'}. Make your rounds through the pages and compare the values, do not wait for the alarm list only. Acknowledge the alarms, keep the plant in service, find the cause and report it under "Fault report" on the page "Assessment" (a wrong report costs 3 points). Put right what can be put right without stopping the ship: machine stopped, isolated and locked off, permit on the page "Maintenance"; the work goes 30 times faster than on board.`,
    hints: [
      'The first alarm is the nearest to the cause, the others are often its consequences: read the alarm page from the oldest new alarm.',
      'Compare: the twin machine, the other cylinders, the same value a quarter of an hour ago (page "Trends"), the value in the engine log book. A value that has moved and has no alarm yet is a sign as well.',
      'First keep the plant in service: stand-by machine, change-over, less load. Then the cause and the report. Then the repair: stopped, isolated, locked off, permit; afterwards the isolation removed and the machine back in service or in stand-by.',
    ],
    tasks,
  };
}

/** The exercise definition of drill No. n: the malfunctions with their times, and the objectives about them, closed until the end. */
export function drill({ n = 1, level = 1, field = 'any', ic = 'sea' } = {}) {
  const K = drillType({ level, field, ic }), k = K.kind, L = LEVELS[k.level - 1], no = Math.min(999999, Math.max(1, Math.round(+n) || 1));
  const rnd = random(hash(`${no}/${k.level}/${k.field}/${k.ic}`)), of = (l) => l[Math.min(l.length - 1, Math.floor(rnd() * l.length))], chosen = [];
  let left = pool(k.level, k.field, k.ic);
  while (chosen.length < L.n && left.length) {
    // every system has the same chance, in it every kind of malfunction, then the unit
    const sys = of([...new Set(left.map((q) => q.f.sys))]), kinds = left.filter((q) => q.f.sys === sys), kind = of([...new Set(kinds.map((q) => stem(q.f.id)))]), c = of(kinds.filter((q) => stem(q.f.id) === kind)); chosen.push(c);
    const first = (q) => (q.x.a.length ? q.x.a[0][0] : ''), other = left.filter((q) => stem(q.f.id) !== kind && (!first(c) || first(q) !== first(c))), apart = other.filter((q) => q.f.sys !== sys); left = apart.length ? apart : other;
  }
  if (!chosen.length) throw new Error('no malfunction for this kind of drill');
  const events = [], tasks = []; let at = 120 + Math.round(rnd() * 180);
  chosen.forEach((c, i) => {
    if (i) at += 840 + Math.round(rnd() * 240);
    events.push({ at, kind: 'fault', id: c.f.id, sev: c.f.sev ? 0.6 : 1 });
    tasks.push({ cond: 'found', v: c.f.id, pts: 10, mode: 'action', from: at, hid: 1, text: `Malfunction ${i + 1} found and reported: ${c.f.name}` });
    tasks.push({ cond: 'found', v: c.f.id, pts: 5, mode: 'within', from: at, within: c.t + L.find, hid: 1, text: `Malfunction ${i + 1} reported within ${Math.round(L.find / 60)} minutes of its first sign` });
    if (c.x.job) tasks.push({ cond: 'cured', v: c.f.id, pts: 10, mode: 'action', from: at, hid: 1, text: `Malfunction ${i + 1} put right: ${c.f.name}` });
  });
  return validate({ ...K, id: `drill-${no}-${k.level}-${k.field}-${k.ic}`, title: K.title.replace('Watch drill,', `Watch drill No. ${no},`), drill: { n: no, level: k.level, field: k.field }, events, tasks: [...tasks, ...K.tasks] });
}
/** A drill number for the button NEW NUMBER. */
export const newNumber = () => 1000 + Math.floor(Math.random() * 9000);
