// One plant on several screens and stations: the link between the window that runs the model and
// the windows that show it (js/ui/link.js), tested without a browser.
//   - a panel is brought up with one complete frame and kept up to date with the changed parts;
//   - the event log arrives complete and in order; a lost frame is noticed and repaired;
//   - every operator action of a panel is executed on the plant station through the recorded
//     command interface, with the station that gave it named in the event log;
//   - commands that a trainee station of a team may not give are refused.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { Recorder } from '../js/core/recorder.js';
import { link } from '../js/ui/link.js';
import { net } from '../js/ui/net.js';
import { GUIDE_BY_ID } from '../js/core/guided.js';

let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(56)} ${info}`); };
const ic = (name) => readFileSync(new URL(`../ics/${name}.json`, import.meta.url), 'utf8');
/** Largest relative difference between two state trees (the event log is compared separately).
 *  Frames carry five significant digits, times to a hundredth of a second. */
const diff = (a, b, path = '') => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 0.0051 ? 0 : Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? 0 : 1;
  let d = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (path === '' && k === 'log') continue; if (a[k] === undefined && b[k] === undefined) continue; d = Math.max(d, a[k] === undefined || b[k] === undefined ? 1 : diff(a[k], b[k], path + k + '.')); }
  return d;
};

// ---------------- the plant station ----------------
const hs = new Sim(); hs.restore(ic('sea'));
const hscn = new ScenarioEngine(hs), hrec = new Recorder(hs);
const toastsH = [];
const hui = { sim: hs, scn: hscn, rec: hrec, toast: (x) => toastsH.push(x), go() {}, replay() {},
  loadIC: async (name) => { hs.restore(ic(name)); hs.s.log = []; hscn.stop(); hrec.reset(); link.epoch++; },
  guideLoad: async (id) => { const g = GUIDE_BY_ID[id]; if (!g) return false; await hui.loadIC(g.ic); g.prepare(hs); return true; },
  restore: (json) => { hs.restore(json); hrec.reset(); link.epoch++; } };
net.id = 'st-host'; net.name = 'Plant station';
link.bind(hui, { TREND: { reset() {} }, rebuild() {}, onLog() {} });

// ---------------- a further screen of the same PC ----------------
const ps = new Sim(), pscn = new ScenarioEngine(ps);
const toHost = [], toasts = [], shown = [];
let rebuilt = 0;
const panel = Object.create(link);
Object.assign(panel, { ui: { sim: ps, scn: pscn, rec: { replaying: false }, toast: (x) => toasts.push(x), go() {}, loadIC: async () => {}, restore() {}, replay() {} },
  app: { TREND: { reset() {} }, rebuild() { rebuilt++; }, onLog: (x, k) => shown.push([k, x]) }, screens: new Map(), out: [], pid: 'p-screen', bc: { postMessage: (m) => toHost.push(m) } });
panel.attach('screen', 'st-host', '', '');
/** One round: the plant station publishes a frame, the screen takes it, the commands of the screen are executed. */
const pump = () => { while (toHost.length) link.onLocal(toHost.shift()); };
const publish = (drop) => { const text = link.local.frame(link.head(), hs.s); if (!drop) panel.onFrame(text); return text; };

panel.hello(); pump();
T('screen announces itself to the plant station', link.screens.has('p-screen') && link.listeners() === 1);
hs.run(2);
const first = publish();
T('first frame is complete', JSON.parse(first).full === 1 && panel.synced && ps.s.name === 'Full away at sea', `${(first.length / 1024).toFixed(1)} kB`);
T('screen shows the state of the plant', diff(hs.s, ps.s) < 1e-4, `largest relative difference ${diff(hs.s, ps.s).toExponential(1)}`);
T('complete event log on the screen', ps.s.log.length === hs.s.log.length);
T('pages are rebuilt for the new plant', rebuilt === 1);
let bytes = 0, n = 0, worst = 0;
for (let i = 0; i < 50; i++) { hs.run(0.2); const text = publish(); bytes += text.length; n++; worst = Math.max(worst, diff(hs.s, ps.s)); }
T('following frames carry only what changed', bytes / n < first.length * 0.3 && JSON.parse(publish()).full === 0, `${(bytes / n / 1024).toFixed(1)} kB per frame against ${(first.length / 1024).toFixed(1)} kB`);
T('state stays the same over 50 frames', worst < 1e-4, `largest relative difference ${worst.toExponential(1)}`);

// ---- operator actions of the screen
ps.motor('swp2', 'start'); ps.valve('swHigh', 1, 'SW high suction'); ps.set('ctl.ltT.sp', 34, 'LT temperature set-point'); pump(); hs.run(1); publish();
T('actions of the screen are executed on the plant', hs.s.m.swp2.cmd === 1 && hs.s.v.swHigh === 1 && hs.s.ctl.ltT.sp === 34 && ps.s.m.swp2.cmd === 1);
T('new log entries arrive on the screen', ps.s.log.length === hs.s.log.length && /set-point/.test(ps.s.log.at(-1).x), ps.s.log.at(-1).x);
T('actions of the own screen carry no station name', !hs.s.log.at(-1).w);
T('actions of the screen are in the recording', hrec.cmds.some((c) => c.m === 'motor' && c.a[0] === 'swp2'));
ps.frozen = true; pump(); publish();
T('freeze from the screen', hs.frozen === true && ps.frozen === true);
ps.frozen = false; ps.speed = 5; pump(); publish();
T('run and speed from the screen', hs.frozen === false && hs.speed === 5 && ps.speed === 5);
hs.speed = 1;
const r = ps.motor('swp1', 'start');
T('command result of the plant station is shown', r === undefined);
hs.s.m.swp1.iso = 1; ps.motor('swp1', 'stby'); pump(); publish();
T('refusal of the plant comes back as a message', toasts.some((x) => /isolated/.test(x)), toasts.at(-1));
hs.s.m.swp1.iso = 0;

// ---- the systems with operations of their own (js/core/actions.js), ventilation, fire control station, sewage plant

ps.act('logbook', 'read', null, 'Engine log book: readings recorded'); ps.act('strength', 'whatifpair', { ids: ['w1p', 'w1s'], level: 0 }, 'What-if: No.1 pair empty'); ps.act('tankatm', 'select', '2p'); pump(); hs.run(0.2); publish();
T('operations of the system pages reach the plant', hs.s.readings.length === 1 && ps.s.readings.length === 1 && hs.s.ta.sel === '2p' && hrec.cmds.filter((c) => c.m === 'act').length === 3 && hs.s.log.some((l) => /No.1 pair empty/.test(l.x)));
const doseWas = hs.s.wst.stp.set; ps.sewage('dose+'); ps.vent('auto'); ps.fire('bc'); pump(); hs.run(0.2); publish();
T('sewage plant, ventilation and fire control station too', hs.s.wst.stp.set !== doseWas && hrec.cmds.slice(-3).map((c) => c.m).join() === 'sewage,vent,fire' && ps.s.wst.stp.set === hs.s.wst.stp.set);
toasts.length = 0; ps.act('hvsc', 'cable', null, 'Cable connected'); pump(); publish();
T('an operation that is refused says why', toasts.length === 1 && !hs.s.log.some((l) => /Cable connected/.test(l.x)), toasts[0]);

// ---- a lost frame
hs.run(0.2); hs.log('TEST   entry in the lost frame', 'event'); publish(true);
hs.run(0.2); publish();
T('lost frame is noticed', !panel.synced && toHost.some((m) => m.k === 'sync'));
pump(); hs.run(0.2); const again = publish();
T('complete frame repairs the screen', JSON.parse(again).full === 1 && panel.synced && diff(hs.s, ps.s) < 1e-4 && ps.s.log.length === hs.s.log.length && ps.s.log.some((l) => /lost frame/.test(l.x)));

// ---- bridge messages are shown on the screen
hs.bridge(6); hs.run(0.2); publish();
T('bridge order is announced on the screen', shown.some(([k, x]) => k === 'bridge' && /Telegraph order/.test(x)), String(shown.at(-1)));

// ---- shell functions: initial condition, exercise, fault report
await panel.ui.loadIC('standby'); pump(); await link.chain; hs.run(0.2); publish();
T('initial condition loaded from the screen', hs.s.name === 'Stand-by for departure' && ps.s.name === 'Stand-by for departure' && rebuilt >= 2);
{ const got = panel.ui.guideLoad('sttank'); pump(); await link.chain; publish(); const ok = await got;
  T('a procedure asked for on the screen: the plant station loads its initial condition and sets its situation, the screen waits for it', ok === true && hs.s.name === 'In port - plant warm' && hs.s.sft.tkL < 0.5 && ps.s.sft.tkL < 0.5 && !panel.waiting.size, `LOW gravity tank ${hs.s.sft.tkL.toFixed(2)}`); await panel.ui.loadIC('standby'); pump(); await link.chain; hs.run(0.2); publish(); }
pscn.start('manoeuvre'); pump(); await link.chain; hs.run(1); publish();
T('exercise started from the screen', !!hscn.active && hscn.active.id === 'manoeuvre' && !!pscn.active && pscn.active.id === 'manoeuvre' && ps.s.scn.id === 'manoeuvre');
T('score is the same on both', pscn.score().max === hscn.score().max && pscn.score().max > 0, `${pscn.score().max} points`);
hs.fault('sw_str_low', 0.6);
const rep = pscn.report('sw_str_low'); pump(); hs.run(0.2); publish();
T('fault report from the screen is judged by the plant station', rep === null && hs.s.scn.reports.length === 1 && toasts.some((x) => /confirmed/.test(x)), toasts.at(-1));
pscn.finish(); pump(); await link.chain; hs.run(0.2); publish();
T('exercise finished from the screen', !!hs.s.scn.ended && !!ps.s.scn.ended);

// ---------------- stations of a watch team (commands arriving through the relay) ----------------
net.available = true; net.pinRequired = true; net.authed = false;                 // PIN-protected classroom
await hui.loadIC('sea'); hs.run(1);
const member = { id: 'st-mem', name: 'Station 2', role: 'Engine room', inst: false };
link.exec({ k: 'cmd', m: 'motor', a: ['ltp2', 'start'] }, member);
T('team member operates the plant', hs.s.m.ltp2.cmd === 1);
T('event log names the station of the team', hs.s.log.at(-1).w === 'Engine room', JSON.stringify(hs.s.log.at(-1)));
const before = JSON.stringify(hs.s.f);
link.exec({ k: 'cmd', m: 'fault', a: ['lo_leak', 0.5] }, member);
link.exec({ k: 'cmd', m: 'schedule', a: ['lo_leak', 0.5, 60] }, member);
T('malfunctions from a trainee member refused', JSON.stringify(hs.s.f) === before && !(hs.s.sched || []).length && link.remote.replies.some((x) => /Instructor function/.test(x.text)));
const t0 = hs.s.t, nm = hs.s.name;
for (const path of ['t', 'seed', 'name', 'f.lo_leak', 'scn', 'log', 'al.n', 'env.weather']) link.exec({ k: 'cmd', m: 'set', a: [path, 1, null] }, member);
T('protected parts of the state cannot be set', hs.s.t === t0 && hs.s.name === nm && !hs.s.f.lo_leak && Array.isArray(hs.s.log) && hs.s.env.weather !== 1);
link.exec({ k: 'cmd', m: 'set', a: ['__proto__.x', 1, null] }, member); link.exec({ k: 'cmd', m: 'set', a: ['constructor.prototype.x', 1, null] }, member); link.exec({ k: 'cmd', m: 'set', a: ['me.no.such.path', 1, null] }, member);
T('malformed paths are ignored', ({}).x === undefined && hs.s.me.no === undefined);
link.exec({ k: 'cmd', m: 'set', a: ['al.test', 'ME-LO-PL', 'Alarm channel test'] }, member);
T('alarm channel test is allowed', hs.s.al.test === 'ME-LO-PL');
hs.s.al.test = '';
link.exec({ k: 'cmd', m: 'restore', a: ['{}'] }, member); link.exec({ k: 'cmd', m: 'run', a: [3600] }, member); link.exec({ k: 'cmd', m: 'step', a: [] }, member); link.exec({ k: 'cmd', m: 'motor', a: 'x' }, member); link.exec(null, member); link.exec({ k: 'cmd' }, member);
T('only the operator commands are accepted', hs.s.t === t0 && hs.s.name === nm);
link.exec({ k: 'cmd', m: 'set', a: ['orb.ops', [], null] }, member); link.exec({ k: 'cmd', m: 'set', a: ['orb.ent', [{ k: 'ows' }], null] }, member);
link.exec({ k: 'cmd', m: 'set', a: ['orb.req', { op: 'add', k: 'inv', ret: 2 }, 'Oil Record Book: entry signed'] }, member); hs.run(1);
T('Oil Record Book: a member signs entries through the book only, the plant record cannot be set', hs.s.orb.ent.length === 1 && hs.s.orb.ent[0].k === 'inv' && Array.isArray(hs.s.orb.ops) && hs.s.orb.trk.length >= 1);
const act = (who, ...a) => link.exec({ k: 'cmd', m: 'act', a }, who), hs0 = hs.s.env.hs;
act(member, 'logbook', 'read', null, 'Engine log book:\u0000 readings recorded');
T('a member operates the systems with pages of their own', (hs.s.readings || []).length === 1 && hs.s.log.at(-1).w === 'Engine room' && !/\u0000/.test(hs.s.log.at(-1).x), hs.s.log.at(-1).x);
act(member, 'seakeeping', 'sea', { hs: 9 }); act(member, 'odme', 'land', 12); act(member, 'egcwash', 'ban', 1); act(member, 'epl', 'engage', 0);
T('sea, place, port rule and power limit are set by the instructor', hs.s.env.hs === hs0 && hs.s.od.land !== 12 && !hs.s.ew.ban && link.remote.replies.filter((x) => /The instructor sets this/.test(x.text)).length === 4);
{ const was = JSON.stringify({ ...hs.s, log: [] }); act(member, 'constructor', 'name'); act(member, '__proto__', 'x'); act(member, 'bess', 5); act(member, 'bess', 'mode', { a: { b: 1 } }); act(member, 'ese', 'select', '__proto__'); act(member, 'strength', 'whatifpair', { ids: new Array(50).fill('w1p'), level: 0 }); act(member, 'hvsc', 'x'.repeat(400)); link.exec({ k: 'cmd', m: 'set', a: ['readings', [], null] }, member);
  T('unknown or malformed operations change nothing', JSON.stringify({ ...hs.s, log: [] }) === was); }
link.exec({ k: 'ctl', frozen: 1 }, member); link.exec({ k: 'ctl', speed: 60 }, member);
T('time control refused for a trainee member', !hs.frozen && hs.speed === 1);
link.exec({ k: 'station', c: { type: 'loadIC', ic: 'cold' } }, member); await link.chain;
link.exec({ k: 'station', c: { type: 'guide', id: 'sttank' } }, member); await link.chain;
link.exec({ k: 'station', c: { type: 'restore', json: ic('cold') } }, member); await link.chain;
T('initial conditions refused for a trainee member', hs.s.name === nm);
link.exec({ k: 'cmd', m: 'log', a: ['INSTR  Fault lo_leak ON 50 %', 'instr'] }, member);
T('a trainee member cannot write instructor records', hs.s.log.at(-1).k === 'action');
link.exec({ k: 'cmd', m: 'motor', a: ['ltp1', 'stop'] }, { ...member, role: 'Observer' });
T('observer cannot operate', hs.s.m.ltp1.cmd === 1);
const ord0 = hs.s.mec.bridgeOrder;
link.exec({ k: 'cmd', m: 'bridge', a: [2] }, member);
T('telegraph orders refused from an engine room station', hs.s.mec.bridgeOrder === ord0 && link.remote.replies.some((x) => /bridge station/.test(x.text)));
link.exec({ k: 'cmd', m: 'bridge', a: [5] }, { ...member, role: 'Bridge' });
T('bridge station gives telegraph orders', hs.s.mec.bridgeOrder === 5 && hs.s.log.at(-1).w === 'Bridge');
// ---- instructor joined with the PIN
const instr = { id: 'st-ins', name: 'Instructor', role: 'Instructor', inst: true };
link.exec({ k: 'cmd', m: 'fault', a: ['lo_leak', 0.5] }, instr); act(instr, 'seakeeping', 'sea', { hs: 6.5 });
T('instructor sets the sea from another station', hs.s.env.hs === 6.5);
link.exec({ k: 'ctl', frozen: 1 }, instr);
T('instructor inserts malfunctions and freezes', hs.s.f.lo_leak === 0.5 && hs.frozen === true);
link.exec({ k: 'ctl', frozen: 0 }, instr);
link.exec({ k: 'station', c: { type: 'loadIC', ic: 'inport' } }, instr); await link.chain;
T('instructor loads an initial condition', hs.s.name === 'In port - plant warm', hs.s.name);
// ---- without a PIN every station has the instructor functions
net.pinRequired = false;
link.exec({ k: 'cmd', m: 'fault', a: ['fo_filter', 0.4] }, member);
T('open classroom: malfunction from any member', hs.s.f.fo_filter === 0.4);

console.log(fails ? `\n${fails} check(s) failed` : '\nlink between plant station, screens and team stations: all checks passed');
process.exit(fails ? 1 : 0);
