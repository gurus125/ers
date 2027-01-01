// The table of the stations at the desk of the instructor, without a browser: how long an alarm waits and how long nobody
// has done anything, which stations need help, groups, order and search, and that no word of a station becomes a part of the page.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { arrange, CARE, cares, COLUMNS, GROUPS, SORTS, span, stationRow, waits } from '../js/ui/stations.js';

let fails = 0; const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
// ---------------------------------------------------------------- what a station reports
{
  const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const scn = new ScenarioEngine(sim); scn.start('arrival'); sim.ack(); sim.run(30); const a = waits(sim.s);
  ok('a quiet watch: no alarm waits, and the time since the last action runs', a.una === 0 && Math.abs(a.idle - 30) <= 1, JSON.stringify(a));
  sim.fault('sc_lop1', 1); sim.run(100); const b = waits(sim.s); sim.ack(); const c = waits(sim.s); sim.run(40); const e = waits(sim.s);
  ok('the oldest alarm counts until it is acknowledged; that is an action', b.una > 80 && b.una <= 100 && b.idle >= 129 && c.una === 0 && c.idle === 0 && e.idle >= 39 && e.idle <= 41, `${JSON.stringify(b)} ${JSON.stringify(c)}`);
  sim.sd = 0; const w = waits({ t: 100, al: { st: {} }, log: [] }); ok('a plant without a log and without an exercise', w.una === 0 && w.idle === 0);
}
// ---------------------------------------------------------------- who needs the instructor
const S = (id, name, sum = {}, o = {}) => ({ id, name, online: true, age: 500, summary: { ic: 'Full away at sea', scn: 'Watch', score: 50, ended: false, elapsed: 600, alarms: 0, unack: 0, una: 0, idle: 60, bo: 0, rpm: 100, kn: 14, bus: 500, gens: 1, speed: 1, frozen: false, faults: 1, sd: 0, sld: 0, order: 'NAV.F', page: 'ecr', ...sum }, who: [], ...o });
{
  const t = (sum, o) => cares(S('a', 'A', sum, o)).map((x) => x[1]).join(', ');
  ok('limits: three minutes for an alarm, ten without an action', t({}) === '' && t({ una: CARE.ack }) === '' && /^alarm for 3 min$/.test(t({ una: CARE.ack + 1 })) && t({ idle: CARE.idle }) === '' && /^no action for 10 min$/.test(t({ idle: CARE.idle + 1 })), `${CARE.ack} s, ${CARE.idle} s`);
  ok('the most serious first', t({ bus: -1, bo: 1, sd: 1, una: 400, idle: 900 }) === 'black-out, engine shut down, alarm for 7 min, no action for 15 min', t({ bus: -1, bo: 1, sd: 1, una: 400, idle: 900 }));
  ok('a dead ship at the start of its exercise is no alarm for the instructor', t({ bus: -1, bo: 0 }) === ''); ok('nothing for a station without an exercise, after its end, in a replay or frozen', [{ scn: '' }, { ended: true }, { rp: 1 }].every((x) => t({ ...x, una: 999, idle: 9999, bus: -1, bo: 1 }) === '') && t({ frozen: true, idle: 9999 }) === '');
  ok('a team is counted at the station that runs the plant', t({ una: 999 }, { member: { name: 'B', role: 'Engine room' } }) === '' && t({ una: 999 }, { team: true }) !== ''); ok('a station that does not report', /^no contact$/.test(t({}, { online: false, age: 42000 })) && /42 s/.test(cares(S('a', 'A', {}, { online: false, age: 42000 }))[0][2])); ok('lengths of time', [30, 61, 5400, 9000].map(span).join() === '30 s,1 min,1.5 h,2.5 h', [30, 61, 5400, 9000].map(span).join());
}
// ---------------------------------------------------------------- groups, order, search
{
  const L = [S('5', 'PC 10', { score: 90, una: 300, unack: 1 }, { who: ['Ada One'] }), S('2', 'PC 2', { score: null, ended: true }), S('3', 'pc 1', { score: 10, scn: '', ic: 'In port' }), S('4', 'PC 9', { score: 40, alarms: 9 }, { online: false }), S('1', 'Desk', { score: null, scn: '' })], n = (o) => arrange(L, o, '1').map((s) => s.name).join();
  ok('numbers in the names count as numbers, this PC on top', n() === 'Desk,pc 1,PC 2,PC 9,PC 10', n()); ok('by score: what has none comes last, both ways', n({ key: 'score' }) === 'Desk,pc 1,PC 9,PC 10,PC 2' && n({ key: 'score', dir: -1 }) === 'Desk,PC 10,PC 9,pc 1,PC 2', n({ key: 'score', dir: -1 }));
  ok('by alarms: those not acknowledged before those only standing', n({ key: 'alarms', dir: -1 }).startsWith('Desk,PC 10,PC 9'), n({ key: 'alarms', dir: -1 })); ok('by need', n({ key: 'care', dir: -1 }).startsWith('Desk,PC 9,PC 10'));
  const G = Object.keys(GROUPS).map((k) => `${k} ${arrange(L, { only: k }, '1').map((s) => s.name).join()}`).join('; '); ok('groups', G === 'all Desk,pc 1,PC 2,PC 9,PC 10; care PC 9,PC 10; run PC 10; done PC 2; idle pc 1', G); ok('search in names, people and exercises', n({ find: 'ada' }) === 'PC 10' && n({ find: ' PC 1 ' }) === 'pc 1,PC 10' && n({ find: 'watch' }) === 'PC 2,PC 9,PC 10' && n({ find: 'zzz' }) === '');
  ok('every column can be sorted, also with empty reports', SORTS.every((k) => arrange([...L, { id: '9', name: 'New', online: true }], { key: k, dir: -1 }, '1').length === 6) && COLUMNS.every(([k]) => SORTS.includes(k)));
}
// ---------------------------------------------------------------- the row
{
  const evil = 'Q"><img src=x id=evil>', bad = S(evil, evil, { ic: evil, scn: evil, order: evil, page: evil, at: evil, exam: { no: evil }, una: 999, unack: 2, alarms: 3 }, { who: [evil], member: { name: evil, role: evil }, live: true }), h = stationRow(bad) + stationRow({ ...bad, member: null, team: true, members: [] }, { picked: 1 }) + stationRow({ id: 'x', name: 'New', online: true });
  ok('no word of a station becomes a part of the page', !/<img/.test(h) && !/="Q"/.test(h) && (h.match(/<tr/g) || []).length === 3); ok('a row has a cell for every column', [stationRow(bad), stationRow(S('a', 'A'), { me: 1 })].every((r) => (r.match(/<td/g) || []).length === COLUMNS.length + 2));
}
console.log(fails ? `\n${fails} FAILURES` : '\nthe table of the stations: all checks passed');
process.exit(fails ? 1 : 0);
