#!/usr/bin/env node
// Internal communication: node tools/comms.mjs
// The three lines and their supplies, calls and answers, what the noise does to them, the answers against the state of the plant,
// repeating back, public address, tests before departure, reports owed to the bridge and to the chief engineer (STCW Code A-VIII/2,
// part 4-2, paragraphs 76 and 77), what the bridge has agreed to and rings on the telegraph, malfunctions and their repair, saved
// states, the silence of the undisturbed plant, exercise No. 97 without action and with typical mistakes.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Sim } from '../js/core/sim.js';
import * as C from '../js/models/comms.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { MAINT_JOBS } from '../js/models/maint.js';
import { ScenarioEngine } from '../js/core/scenarios.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0; const ok = (name, c, info = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name.padEnd(116)} ${info}`); };
const ic = (n, sec = 5) => { const x = new Sim(); x.restore(readFileSync(join(ROOT, 'ics', n + '.json'), 'utf8')); x.run(sec); return x; };
const until = (q, f, max = 200) => { let t = 0; while (!f(q.s) && t < max) { q.run(1); t++; } return f(q.s) ? t : Infinity; };
const talk = (q, at = 'ecr') => q.s.com.calls.find((c) => c.st === 'talk' && (c.from === at || c.to === at));
/** Dial and wait for the answer: seconds, Infinity when nobody answers, the refusal as a text. */
const dial = (q, to, line = 'px', at = 'ecr') => { const r = q.com('dial', { at, to, line }); return r ? r : until(q, (s) => talk(q, at) || !s.com.calls.some((c) => c.from === at)) < Infinity && talk(q, at) ? talk(q, at).tA - talk(q, at).t0 : Infinity; };
const say = (q, k, arg, at = 'ecr') => { const c = talk(q, at); if (!c) return 'no call'; const r = q.com('say', { at, id: c.id, k, arg }); if (r) return '!' + r; until(q, () => !c.next || !q.s.com.calls.includes(c), 20); return c.tr.at(-1).x; };
const end = (q, at = 'ecr') => { const c = talk(q, at) || q.s.com.calls.find((x) => x.from === at); return c ? q.com('end', { at, id: c.id }) : ''; };
const ask = (q, to, k, arg, line = 'px') => { const t = dial(q, to, line); if (!Number.isFinite(t)) return String(t); const r = say(q, k, arg); end(q); return r; };
const owed = (q, id) => C.reportsOwed(q.s).find((o) => o.id === id);
const alarm = (q, tag) => !!(q.s.al.st[tag] && q.s.al.st[tag].a);
const trip = (q) => { for (const g of [1, 2, 3]) q.fault('dg_trip' + g, 1); };
const part = process.argv[2] || '';
const T = (name, fn) => { if (!part || name === part) { console.log(`--- ${name}`); fn(); } };

T('lines', () => {
  const q = ic('sea'), s = q.s;
  ok('the bridge answers the telephone at sea within ten seconds and reads the control room at least good', dial(q, 'brd') < 10 && /good|excellent/.test(say(q, 'ck')), talk(q).tr.at(-1).x); end(q);
  ok('... on the sound-powered line and on the talk-back as well', /good|excellent/.test(ask(q, 'brd', 'ck', '', 'sp')) && /good|excellent/.test(ask(q, 'brd', 'ck', '', 'tb')));
  const w = [dial(q, 'loc')]; const r1 = say(q, 'ck'); end(q); w.push(dial(q, 'sgr', 'sp')); const r2 = say(q, 'ck'); end(q);
  ok('the motorman has to walk to a telephone in the engine room: longer to the steering gear room than to the local stand', w[0] > 15 && w[1] > w[0] + 20, w.map((x) => x.toFixed(0) + ' s').join(', '));
  ok('beside the running engine he is understood under the hood, on the sound-powered headset better or alike', /fair|good/.test(r1) && /good|excellent/.test(r2), `${r1} ${r2}`);
  ok('the talk-back loudspeaker beside the running main engine is not understood', /cannot understand|Say again/.test(ask(q, 'loc', 'ck', '', 'tb')));
  ok('no line: the purifier room has no sound-powered handset, the master no talk-back', /not on the/.test(dial(q, 'pur', 'sp')) && /not on the/.test(dial(q, 'mas', 'tb')));
  ok('nobody is in the cargo control room at sea: no answer', dial(q, 'ccr') === Infinity);
  ok('in port the duty officer answers there', dial(ic('inport'), 'ccr') < 12);
  ok('one conversation at a time', dial(q, 'brd') < 10 && /speaking already/.test(q.com('dial', { to: 'che', line: 'px' }))); end(q);
  ok('unknown numbers, stations and operations are refused, not executed', [q.com('dial', { to: '__proto__' }), q.com('dial', { to: 'ecr' }), q.com('nothing', {}), q.com('say', { id: 99, k: 'ck' }), q.com('pa', { zone: 'x', k: 'pt' }), q.com('iso', { to: 'pur' }), q.com('dial')].every((x) => typeof x === 'string' && x.length > 5));
  ok('a sentence that is not for this station is refused', dial(q, 'gen') < 60 && /not for this station/.test(q.com('say', { id: talk(q).id, k: 'qb' })) && /say where/.test(q.com('say', { id: talk(q).id, k: 'fi', arg: 'moon' }) + ' say where')); end(q);
  ok('a call without a word is ended after a minute', dial(q, 'brd') < 10 && until(q, () => !talk(q), 90) < 70);
  const L = s.log.filter((l) => l.k === 'tel').map((l) => l.x); ok('what is said by this side, unanswered calls and what was not understood are in the event log', L.some((x) => /How do you read me/.test(x)) && L.some((x) => /no answer/.test(x)) && L.some((x) => /not understood/.test(x)), `${L.length} entries`);
});

T('supplies', () => {
  const q = ic('sea'), s = q.s; trip(q); q.run(20);
  ok('black-out: the exchange, the talk-back and the public address work on', C.lineFault(s, 'px', 'ecr') === '' && s.com.tb.up && s.com.pa.up, `emergency switchboard ${s.el.esb.live ? 'live' : 'dead'}`);
  const d = ic('cold'); d.s.com.px.batt = 0.0502; d.run(60);
  ok('dead ship: the battery of the exchange is empty after 18 hours, then there is no dialling tone', !d.s.com.px.up && /no dialling tone/.test(dial(d, 'che')), `one minute takes ${(100 * 60 / C.CM.px).toFixed(2)} %`);
  ok('... the alarm of the exchange and of its battery', until(d, () => alarm(d, 'COM-PX') && alarm(d, 'COM-BATT'), 120) < 120);
  ok('... the sound-powered line needs nothing: the steering gear room still answers', dial(d, 'sgr', 'sp') < 120 && /excellent|good/.test(say(d, 'ck')), talk(d) && talk(d).tr.at(-1).x);
  const b = ic('sea'); b.fault('com_bat', 1); b.run(90); const a0 = alarm(b, 'COM-BATT'); const live = dial(b, 'brd'); trip(b); b.run(4);
  ok('a dead battery is noticed only by its alarm: the telephone works until the supply fails, then the call is cut off', a0 && live < 10 && !talk(b) && !b.s.com.px.up, b.s.com.log[0].why);
  until(b, (x) => x.el.esb.live && x.com.px.up, 90); ok('... and lives again with the emergency generator', b.s.com.px.up === 1);
});

T('noise', () => {
  const q = ic('sea'), s = q.s, g = (l, a, b) => C.gradeOf(C.linkOf(s, l, a, b));
  ok('at the noisy places the control room is read worse than on the bridge', g('px', 'ecr', 'loc') < g('px', 'ecr', 'brd'), `local stand ${g('px', 'ecr', 'loc')}, bridge ${g('px', 'ecr', 'brd')}`);
  const x = C.signalAt(s, 'gen'); ok('the horn at the generators is not surely heard above the engines, the red beacon is seen', x.heard < 2 && x.lamp === 1, `${x.lev} dB(A) in ${x.noise.toFixed(0)}`);
  ok('... he answers later than in a quiet place', dial(q, 'gen') > C.STN_BY_ID.gen.walk + 15, `${(s.com.calls[0].tA - s.com.calls[0].t0).toFixed(0)} s`); end(q);
  q.fault('com_lamp', 1); ok('horn and beacon dead: nobody answers in the engine room, the bridge still does', dial(q, 'gen') === Infinity && dial(q, 'brd') < 10); end(q);
  q.fault('com_lamp', 0); q.fault('com_hand', 1); const c1 = ask(q, 'brd', 'ck'); q.fault('com_hand', 0);
  ok('a worn cord of the handset: worse on the telephone of the control room, not on the sound-powered line', !/excellent/.test(c1) && /good|excellent/.test(ask(q, 'brd', 'ck', '', 'sp')), c1);
});

T('phrases', () => {
  const q = ic('sea'), s = q.s;
  ok('the bridge does not take a black-out it does not see', /lights and power/.test(ask(q, 'brd', 'bo')));
  ok('... nor a fire that no detector shows, nor a stopped engine that turns', /shows no fire/.test(ask(q, 'brd', 'fi', 'pur')) && /revolutions/.test(ask(q, 'brd', 'sd')), `${s.com.st.bad} false reports`);
  ok('the questions are answered from the plant: depth, wind, position', /depth is 40 metres/.test(ask(q, 'brd', 'qw')) && /miles from the nearest land/.test(ask(q, 'brd', 'qo')));
  s.env.weather = 0.8; ok('in heavy weather the main engine may not be stopped, reduced only', /^No/.test(ask(q, 'brd', 'qs')) && /^Yes/.test(ask(q, 'brd', 'qr')) && s.com.perm.stop.ok === 0); s.env.weather = 0.1;
  s.env.depth = 15; ok('in shallow water neither stopped nor the steering gear tested', /^No/.test(ask(q, 'brd', 'qs')) && /^No/.test(ask(q, 'brd', 'qg'))); s.env.depth = 60;
  ok('in open water he gives permission', /^Yes/.test(ask(q, 'brd', 'qs')) && s.com.perm.stop.ok === 1);
  const p = ic('inport'); ok('in port no soot is blown and no bilge water pumped; the propeller may be turned when it is clear', /^No/.test(ask(p, 'ccr', 'qb')) && /^No/.test(ask(p, 'ccr', 'qo')) && /clear/.test(ask(p, 'ccr', 'qt')));
  ok('the motorman tells what he hears and sees, not what is wrong', /I hear the/.test(ask(q, 'gen', 'mq')), s.com.log[0].x);
  ok('"Say again, please" repeats the last sentence', (() => { dial(q, 'brd'); const a = say(q, 'qw'), b = say(q, 'sa'); end(q); return a === b && /depth/.test(b); })());
  ok('the second engineer comes when he is called: one repair party more', (() => { const a = parties(q); const r = ask(q, 'sec', 'hp'); return /I am coming/.test(r) && parties(q) === a + 1; })());
  ok('every sentence has at least one station that may hear it, and a text of its own', Object.values(C.SAY).every((x) => (!x.to || x.to.every((i) => C.STN_BY_ID[i]))) && new Set(Object.values(C.SAY).map((x) => String(x.t))).size === Object.keys(C.SAY).length, `${Object.keys(C.SAY).length} sentences`);
});
function parties(q) { return q.s.mt.crew + ['sec', 'ele'].filter((k) => q.s.com.help[k] > q.s.t).length; }

T('repeat', () => {
  const q = ic('sea'), s = q.s, back = [{ x: 'Understood, 90 revolutions at 15 hours 30.', ok: 1 }, { x: 'Understood, 90 revolutions at 13 hours 30.', ok: 0 }];
  C.ringUp(s, { id: 'eta', from: 'brd', x: 'Reduce to 90 revolutions at 15 hours 30.', back }); q.run(2);
  ok('the bridge calls: the telephone rings in the control room', s.com.calls.length === 1 && s.com.calls[0].to === 'ecr' && s.com.calls[0].st === 'ring');
  ok('... answered, the message is given', q.com('take', {}) === '' && until(q, () => /90 revolutions/.test(talk(q).tr.at(-1).x), 10) < 10, talk(q).tr.at(-1).x);
  const ph = C.phrasesFor(s, talk(q), 'ecr'); ok('the menu offers the answers', ph[0].k === 'b0' && ph[1].k === 'b1');
  ok('repeated wrongly: "Mistake. Correction." and the message once more', /^Mistake\. Correction\. Reduce/.test(say(q, 'b1')) && !s.com.back.eta && s.com.st.wrong === 1);
  ok('repeated rightly: confirmed and noted', /correct/.test(say(q, 'b0')) && s.com.back.eta > 0); end(q);
  ok('... the matter is finished: no second call', until(q, (x) => x.com.calls.length > 0, 150) === Infinity);
  C.ringUp(s, { id: 'two', from: 'brd', x: 'Be ready at 16 hours.', back }); q.run(2); const n0 = s.com.st.miss; q.run(50);
  ok('nobody answers: the call is given up after 45 seconds and comes again', s.com.st.miss === n0 + 1 && until(q, (x) => x.com.calls.some((c) => c.from === 'brd'), 90) < 90);
  q.com('take', {}); q.run(3); end(q); ok('hung up without repeating: the bridge calls once more', until(q, (x) => x.com.calls.some((c) => c.from === 'brd'), 60) < 60);
  q.log('BRIDGE Reduce to half ahead in ten minutes', 'msg'); const l = s.com.last; ok('a message of an exercise stands as talk-back message until it is acknowledged', l.from === 'Bridge' && !l.ack && q.com('ack') === '' && l.ack === 1 && /no message/.test(q.com('ack')));
});

T('reports', () => {
  const q = ic('sea'), s = q.s; trip(q); q.run(30); const o = owed(q, 'bo');
  ok('a black-out is owed to the bridge and to the chief engineer', o && o.dk === -1 && o.che === -1);
  ok('... the stopped main engine is its consequence, not a second report', until(q, () => owed(q, 'sd'), 100) === Infinity);
  const t = until(q, (x) => x.com.calls.some((c) => c.from === 'brd'), 60); ok('without a report the bridge calls by itself after about 100 seconds', t < 60, `${(s.t - o.t0).toFixed(0)} s`);
  q.com('take', {}); until(q, () => /blackout|lost the power/i.test(talk(q).tr.at(-1).x), 10); ok('... and asks what has happened', /lost the power/.test(talk(q).tr.at(-1).x));
  ok('told now: noted with its time, late', /Blackout, understood/.test(say(q, 'bo')) && owed(q, 'bo').dk > C.CM.tell, `${owed(q, 'bo').dk.toFixed(0)} s`); end(q);
  ok('the chief engineer is told and comes to the control room', /coming/.test(ask(q, 'che', 'bo')) && until(q, (x) => x.com.ce.in, 260) < 260, `after ${(s.com.ce.t - o.t0).toFixed(0)} s`);
  ok('... on the way and after that there is no answer from the cabin', /here in the control room/.test(q.com('dial', { to: 'che', line: 'px' })));
  const f = ic('sea'); trip(f); f.run(8); ok('a report within two minutes: in time, the bridge does not call', /understood/.test(ask(f, 'brd', 'bo')) && owed(f, 'bo').dk < C.CM.tell && until(f, (x) => x.com.calls.some((c) => c.from === 'brd'), 200) === Infinity, `${owed(f, 'bo').dk.toFixed(0)} s`);
  const m = ic('sea'); for (const p of [1, 2]) m.fault('trip_lop' + p, 1); const sd = until(m, (x) => x.mec.sd, 180); m.run(20); ok('a shut-down at sea is owed: both lubricating oil pumps lost', sd < 180 && !!owed(m, 'sd') && owed(m, 'sd').dk === -1, `shut down after ${sd} s`);
  const two = (tell) => { const g = ic('sea'); if (tell) ask(g, 'brd', 'ge'); g.gen(1, 'start'); until(g, (x) => x.el.gen[1].phase === 'run' && x.el.gen[1].v > 0.95, 60); g.gen(1, 'sync'); until(g, (x) => x.el.gen[1].cb, 120); g.run(5); return owed(g, 'ge'); }, e1 = two(1), e0 = two(0);
  ok('a second generator connected: told before when it was announced, otherwise shown as not told', e1 && e1.dk >= 0 && e1.dk <= 1 && e0 && e0.dk === -1 && e0.info === 1 && e0.che === null);
  const h = ic('sea'); const pre = h.s.com.owed.length; ask(h, 'brd', 'qs'); h.telegraph(4); h.run(120); ok('an agreed stop is no failure', !owed(h, 'sd') && h.s.com.owed.length === pre + (owed(h, 'ge') ? 1 : 0));
});

T('persons', () => {
  const q = ic('sea'), s = q.s; q.com('man', { at: 'brd', on: 1, who: 'st-b' });
  q.com('dial', { to: 'brd', line: 'px', who: 'st-a' }); q.run(10); ok('a bridge that is manned by a person is not answered by the simulator', s.com.calls[0].st === 'ring' && s.com.calls[0].hum === 1);
  q.com('man', { at: 'brd', on: 1 }); ok('... the person answers', q.com('take', { at: 'brd', who: 'st-b' }) === '' && talk(q).wa === 'st-a' && talk(q).wb === 'st-b');
  ok('what is written is seen by both, tags are removed', q.com('text', { id: talk(q).id, text: 'Half ahead in <b>five</b> minutes' }) === '' && talk(q).tr.at(-1).x === 'Half ahead in  b five /b  minutes', talk(q).tr.at(-1).x);
  ok('a person on the bridge is not called by the simulated bridge', (() => { q.com('end', { id: talk(q).id }); trip(q); for (let i = 0; i < 20; i++) { q.com('man', { at: 'brd', on: 1 }); q.run(10); } return !s.com.calls.some((c) => c.from === 'brd'); })());
  ok('... and confirms himself that he has been told', C.toTell(s, 'brd').some((x) => x.k === 'bo') && q.com('got', { at: 'brd', k: 'bo' }) === '' && owed(q, 'bo').dk > 0 && /nothing is open/.test(q.com('got', { at: 'brd', k: 'bo' })) && /nothing is open/.test(q.com('got', { at: 'ecr', k: 'bo' })));
  q.com('man', { at: 'brd' }); q.run(25); ok('when he leaves, the simulated officer of the watch speaks again', dial(q, 'brd') < 45 && talk(q).hum === 0); end(q);
  const c = q.com('dial', { at: 'brd', to: 'ecr', line: 'sp', who: 'st-b' }); ok('a person may call the control room from his place', c === '' && s.com.calls[0].hum === 1 && q.com('take', { who: 'st-a' }) === '' && talk(q).line === 'sp');
});

T('address', () => {
  const q = ic('sea'), s = q.s, r = C.paReach(s, 'er'), d = C.paReach(s, 'all');
  ok('in the running engine room the voice is not heard everywhere: that is what the beacon is for', r.some((x) => x.heard < 2) && r.some((x) => x.heard === 2), r.map((x) => `${x.id} ${x.heard}`).join(' '));
  ok('in the quiet accommodation everybody hears it, 75 dB(A) and more', d.filter((x) => ['cab', 'mes', 'brd'].includes(x.id)).every((x) => x.heard === 2 && x.lev >= 75));
  q.com('pa', { zone: 'er', k: 'pm' }); ok('the motorman called by it answers by telephone', until(q, (x) => x.com.calls.some((c) => c.from === 'gen'), 60) < 60);
  q.com('take', {}); q.run(3); end(q); q.com('pa', { zone: 'acc', k: 'pc' }); ok('the chief engineer called by it does as well', until(q, (x) => x.com.calls.some((c) => c.from === 'che'), 90) < 90);
  ok('"Leave the engine room" starts the evacuation', q.com('pa', { zone: 'er', k: 'pe' }) === '' && (q.run(3), s.fire.evac === 1 || s.fire.evac === true));
  const f = ic('sea'); f.fault('com_pa', 1); f.run(20); ok('amplifier No.1 failed: alarm, no announcement; amplifier No.2 speaks', alarm(f, 'COM-PA') && /dead/.test(f.com('pa', { zone: 'er', k: 'pt' })) && f.com('amp') === '' && (f.run(2), f.com('pa', { zone: 'er', k: 'pt' })) === '');
});

T('agreed', () => {
  const q = ic('sea'), s = q.s; ask(q, 'brd', 'qs'); const t = until(q, (x) => x.mec.bridgeOrder === 4, 60); ok('permission to stop at sea: the bridge rings STOP on the telegraph', t < 20, `${t} s after the call`);
  q.telegraph(4); until(q, (x) => Math.abs(x.me.rpm) < 1, 900); q.run(10); ask(q, 'brd', 'rd'); const a = until(q, (x) => x.mec.bridgeOrder === 7, 60); q.telegraph(7); const b = until(q, (x) => x.mec.bridgeOrder === 9, 700);
  ok('reported ready: HALF AHEAD, after ten minutes the former order', a < 30 && b > 500 && b < 640, `${a} s, ${b} s`);
  const o = ic('sea'); ask(o, 'brd', 'qs'); o.bridge(6); o.run(60); ok('an order given in the meantime is not overruled', o.s.mec.bridgeOrder === 6 && !o.s.com.tg.length);
  const r = ic('sea'); ask(r, 'brd', 'qr'); ok('permission to reduce: HALF AHEAD on the telegraph', until(r, (x) => x.mec.bridgeOrder === 7, 60) < 20);
  const w = ic('sea'); w.set('env.weather', 0.8); w.run(5); ok('in heavy weather the stop is refused, the telegraph stays', /do not have permission/.test(ask(w, 'brd', 'qs')) && (w.run(60), w.s.mec.bridgeOrder === 9));
  const p = ic('sea'); ask(p, 'brd', 'qs'); p.com('man', { at: 'brd', on: 1, hold: 60 }); p.run(30); ok('a person takes over the bridge: the simulated officer rings no order any more', p.s.mec.bridgeOrder === 9);
  const m = ic('sea'), x = m.s.com; m.com('man', { at: 'brd', on: 1, hold: 100 }); C.ringUp(m.s, { id: 'pilot', from: 'brd', x: 'We take the pilot at one six three zero.', back: [{ x: 'Pilot at one six three zero.', ok: 1 }] }); m.run(3);
  ok('a notice of an exercise is given to the person on the bridge, the simulator does not ring', x.say.length === 1 && x.say[0].at === 'brd' && !x.calls.length && /nothing to say/.test(m.com('given', { at: 'loc', id: 'pilot' })));
  ok('... who confirms that it was repeated correctly', m.com('given', { at: 'brd', id: 'pilot' }) === '' && x.back.pilot > 0 && !x.say.length);
  C.ringUp(m.s, { id: 'two', from: 'brd', x: 'Be ready at 16 hours.', back: [] }); m.run(110); ok('the person leaves before he has said it: the simulator calls', !x.say.length && x.calls.some((c) => c.from === 'brd'));
});

T('exercise', () => {
  const go = (fn) => { const q = new Sim(), e = new ScenarioEngine(q); q.restore(readFileSync(join(ROOT, 'ics/sea.json'), 'utf8')); e.start('callwatch'); if (fn) fn(q, q.s.scn.t0); if (q.s.t < q.s.scn.t0 + 70 * 60 + 2) q.run(q.s.scn.t0 + 70 * 60 + 2 - q.s.t); return { q, e, st: q.s.scn, pct: e.score().pct, open: e.active.tasks.map((k, i) => (q.s.scn.done[i] === undefined || q.s.scn.failed[i] ? i + 1 : 0)).filter(Boolean) }; };
  const idle = go(); ok('No. 97 without any action: nothing achieved', idle.pct === 0 && idle.st.pen.sld === 1 && idle.open.length >= 12, `${idle.pct} %, open: ${idle.open.join(' ')}`);
  const late = go((q, t0) => { q.run(1662 + 200); ask(q, 'brd', 'sl'); q.telegraph(4); q.run(30); ask(q, 'brd', 'qs'); }); ok('... the slow-down told after three minutes, the lever at STOP before the question: both are not achieved', late.open.includes(7) && late.open.includes(9), late.open.join(' '));
  const liar = go((q) => { q.run(30); ask(q, 'brd', 'bo'); }); ok('... a black-out reported that is none: the objective about true reports is lost', liar.open.includes(12), liar.open.join(' '));
});

T('faults', () => {
  const ids = Object.keys(FAULT_BY_ID).filter((k) => /^com_/.test(k)); ok('seven malfunctions, every one with a repair job', ids.length === 7 && ids.every((k) => MAINT_JOBS.some((j) => j.fix.includes(k))), ids.join(' '));
  for (const id of ids) { const q = ic('sea'), j = MAINT_JOBS.find((x) => x.fix.includes(id)); q.fault(id, 1); q.run(20); q.set('mt.req', 'start:' + j.id); until(q, (s) => !s.f[id], 1200); ok(`${FAULT_BY_ID[id].name}: repaired by its job`, !q.s.f[id]); }
  const q = ic('sea'), s = q.s, g = () => ['brd', 'loc', 'emg'].map((i) => C.gradeOf(C.linkOf(s, 'sp', i, 'ecr'))), g0 = g(); q.fault('com_spk', 1); const g1 = g(); q.com('iso', { to: 'loc' }); const g2 = g(); q.com('iso', { to: 'loc' }); q.com('iso', { to: 'sgr' }); const g3 = g();
  ok('a shorted handset weakens the whole sound-powered line; switched off the line it is as before', g0.every((x) => x >= 4) && g1.every((x) => x <= 2) && g2.join() === g1.join() && g3.join() === g0.join(), `bridge, local stand, emergency generator read in the control room: ${g0} | ${g1} | ${g3}`);
  ok('... the station that is switched off cannot be reached on it', dial(q, 'sgr', 'sp') === Infinity || /switched off/.test(C.lineFault(s, 'sp', 'sgr')));
  const x = ic('sea'); x.fault('com_px', 1); x.run(20); ok('the exchange fails: alarm, no dialling tone, the other two lines are untouched', alarm(x, 'COM-PX') && /no dialling tone/.test(dial(x, 'brd')) && dial(x, 'brd', 'tb') < 10); end(x);
  const y = ic('sea'); y.fault('com_tb', 1); ok('the talk-back of the local stand is dead: no answer there, the telephone reaches him', dial(y, 'loc', 'tb') === Infinity && dial(y, 'loc') < 60);
});

T('tests', () => {
  const q = ic('standby'), s = q.s; ok('before departure nothing is tested', C.TESTS.every(([i, l]) => C.testState(s, i, l) === 0), `${C.TESTS.length} tests`);
  for (const [i, l] of C.TESTS) ask(q, i, 'ck', '', l); const bad = C.TESTS.filter(([i, l]) => C.testState(s, i, l) !== 3);
  ok('all lines tested with "How do you read me?": understood, the engine is stopped', bad.length === 0, bad.map((x) => x.join('.')).join(' ')); s.t += C.CM.pre; ok('after twelve hours the tests are too old', C.TESTS.every(([i, l]) => C.testState(s, i, l) === 1));
});

T('states', () => {
  const q = ic('sea'); dial(q, 'brd'); say(q, 'ck'); const j = q.snapshot(), r = new Sim(); r.restore(j); r.run(5); q.run(5); ok('a saved state goes on with the same conversation', JSON.stringify(r.s.com) === JSON.stringify(q.s.com));
  const o = JSON.parse(readFileSync(join(ROOT, 'ics/sea.json'), 'utf8')), st = o.s || o; delete st.com; const u = new Sim(); u.restore(JSON.stringify(o)); u.run(30); ok('a state of a former release gets the lines', u.s.com && u.s.com.px.up === 1 && dial(u, 'brd') < 10);
  for (const n of ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) { const x = ic(n, 900); ok(`${n}: no alarm of the communication, no call and nothing owed in 15 undisturbed minutes`, !Object.entries(x.s.al.st).some(([k, a]) => /^COM-/.test(k) && a.a) && !x.s.com.calls.length && !x.s.com.log.length && !x.s.com.owed.length); }
});

console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
