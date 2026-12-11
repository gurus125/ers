// Oil Record Book: operations found from the plant counters, entries of the engineer, comparison
// of the two (missing, wrong and false entries), striking through, positions, older snapshots.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ORB, KINDS, KIND_IDS, initOrb, orbAudit, entryText, opText, posAt, posText, clockToT } from '../js/models/orb.js';
import { CONDITIONS } from '../js/core/custom.js';

const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(84)} ${info}`); };
const fresh = (ic = 'sea') => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
const f2 = (x) => x.toFixed(2);
const add = (sim, r) => { sim.set('orb.req', { op: 'add', ...r }, 'Oil Record Book: entry signed'); sim.run(1); };
const last = (s, k) => s.orb.ops.filter((x) => x.k === k).at(-1);
const logged = (sim, re) => sim.s.log.some((l) => re.test(l.x));
const wells = (sim, sec) => { for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 1); sim.motor('blgp', 'start'); sim.run(sec); sim.motor('blgp', 'stop'); for (const v of ['blgFwd', 'blgAftP', 'blgAftS']) sim.valve(v, 0); };
const ows = (sim, sec) => { sim.motor('owsp', 'start'); sim.valve('owsOvb', 1); sim.run(sec); sim.motor('owsp', 'stop'); sim.valve('owsOvb', 0); };

// ---------------- definitions ----------------
{
  T('every kind of entry has its code letter, item numbers and fields', KIND_IDS.length === 10 && KIND_IDS.every((k) => /^[C-H]$/.test(KINDS[k].code) && KINDS[k].items && KINDS[k].f.length));
  const a = { t: 0 }, b = { t: 0 }; initOrb(a); initOrb(b);
  T('the book starts empty and the same on every station', JSON.stringify(a) === JSON.stringify(b) && a.orb.ent.length === 0);
  const old = JSON.parse(load('sea')); delete (old.s || old).orb; const sim = new Sim(); sim.restore(JSON.stringify(old)); sim.run(5);
  T('state saved before this release gets its book on loading', !!sim.s.orb && sim.s.orb.ent.length === 0);
  T('record book conditions are offered by the exercise editor', CONDITIONS.filter((c) => c.id.startsWith('orb_')).length === 3);
  T('positions are written as degrees and minutes', posText({ lat: 35.5, lon: -14.25 }) === '35° 30.0′ N  014° 15.0′ W', posText({ lat: 35.5, lon: -14.25 }));
}

// ---------------- operations at sea ----------------
{
  const sim = fresh(), s = sim.s; s.blg.wFwd = 0.9; s.blg.wAftP = 1.1; s.blg.wAftS = 1.0; s.blg.hold = 14; sim.run(10);
  const w0 = s.blg.wFwd + s.blg.wAftP + s.blg.wAftS, c0 = s.clock, t0 = s.t;
  wells(sim, 1500); const c1 = s.clock, w1 = s.blg.wFwd + s.blg.wAftP + s.blg.wAftS;
  sim.run(60); const early = s.orb.ops.length; sim.run(90);
  const op = last(s, 'well');
  T('an operation is closed two minutes after the flow has stopped', early === 0 && s.orb.ops.length === 1);
  T('bilge wells to the holding tank: quantity, times and quantity retained found', !!op && Math.abs(op.q - (w0 - w1)) < 0.06 && Math.abs(op.c0 - c0) < 3 && Math.abs(op.c1 - c1) < 3 && Math.abs(op.ret - s.blg.hold) < 0.01, `${f2(op.q)} m³, retained ${f2(op.ret)} m³`);
  const p0 = posAt(s, s.t), ov0 = s.blg.ovb; const tA = s.t;
  ows(sim, 1800); sim.run(130);
  const o2 = last(s, 'ows'), pA = posAt(s, o2.t0), pB = posAt(s, o2.t1);
  const nm = Math.hypot((pB.lat - pA.lat) * 60, (pB.lon - pA.lon) * 60 * Math.cos((pA.lat * Math.PI) / 180));
  T('discharge through the 15 ppm equipment: quantity from the overboard meter', !!o2 && Math.abs(o2.q - (s.blg.ovb - ov0)) < 1e-6 && o2.q > 1.1 && Math.abs(o2.t0 - tA) < 3, `${f2(o2.q)} m³`);
  T('positions at start and stop follow the speed of the ship', Math.abs(nm - (s.ship.kn * 0.5)) < 0.25 && pB.lon > pA.lon && p0.lat > ORB.lat0, `${f2(nm)} nm in 30 min at ${s.ship.kn.toFixed(1)} kn`);
  // entries
  add(sim, { k: 'ows', q: +o2.q.toFixed(2), c0: o2.c0 + 120, c1: o2.c1 - 100, ret: +s.blg.hold.toFixed(2) });
  let a = orbAudit(s);
  T('a correct entry agrees with the operation; the transfer without entry is missing', a.need === 2 && a.good === 1 && a.missing === 1 && !a.clean && a.rows[0].why[0] === 'no entry');
  T('the entry is written with item numbers, times and both positions', /^13 1\.\d\d m³ from the bilge holding tank, retained .* · 14 \d\d:\d\d to \d\d:\d\d · 15\.1 through the 15 ppm equipment; start 35° .*E, stop 35° .*E$/.test(entryText(s, s.orb.ent[0])) && logged(sim, /ORB {4}Entry D 13, 14, 15\.1/), entryText(s, s.orb.ent[0]).slice(0, 60));
  add(sim, { k: 'well', q: op.q * 1.4, c0: op.c0 + 900, c1: op.c1, ret: op.ret });
  a = orbAudit(s);
  T('wrong quantity and a start time 15 minutes out are found', a.wrong === 1 && a.rows[0].why.length === 2 && /start time/.test(a.rows[0].why[0]) && /quantity/.test(a.rows[0].why[1]), a.rows[0].why.join('; '));
  const n = s.orb.ent.length; sim.set('orb.req', { op: 'strike', i: 1 }, 'strike'); sim.run(1);
  add(sim, { k: 'well', q: +op.q.toFixed(2), c0: op.c0, c1: op.c1, ret: +op.ret.toFixed(2) });
  a = orbAudit(s);
  T('wrong entry struck through and written again: the book is correct, the struck entry stays legible', a.clean && a.good === 2 && s.orb.ent.length === n + 1 && !!s.orb.ent[1].x && logged(sim, /ORB {4}Entry of \d\d:\d\d struck through/));
  add(sim, { k: 'ows', q: 2, c0: (s.clock + 43200) % 86400, c1: (s.clock + 45000) % 86400, ret: 12 });
  a = orbAudit(s);
  T('an entry for a discharge that did not take place is found', !a.clean && a.extra.length === 1);
  sim.set('orb.req', { op: 'strike', i: s.orb.ent.length - 1 }, 'strike'); sim.run(1);
  // inventory
  add(sim, { k: 'inv', ret: +s.fo.sludge.toFixed(2) }); add(sim, { k: 'inv', ret: s.fo.sludge + 1.5 });
  a = orbAudit(s);
  T('weekly inventory compared with the sounding at the time of the entry', a.inv.length === 2 && a.inv[0].ok && !a.inv[1].ok && /11\.1 Sludge tank · 11\.2 capacity 10 m³/.test(entryText(s, s.orb.ent.at(-1))));
  T('operations before the start of an exercise are left out of its comparison', orbAudit(s, s.t).need === 0 && orbAudit(s, s.t).clean);
  // misuse
  const m = s.orb.ent.length, ops = JSON.stringify(s.orb.ops);
  for (const r of ['rubbish', '{"op":"add"}', { op: 'add', k: 'nothing', q: 1 }, { op: 'add', k: 'ows', q: 'x', c0: 1, c1: 2, ret: 1 }, { op: 'add', k: 'ows', q: 1, ret: 1 }, { op: 'delete', i: 0 }, { op: 'strike', i: 99 }, 17]) { sim.set('orb.req', r, 'x'); sim.run(1); }
  T('malformed requests are ignored; entries cannot be removed or changed', s.orb.ent.length === m && s.orb.req === '' && JSON.stringify(s.orb.ops) === ops);
  add(sim, { k: 'fail', c0: 3600, txt: '<b>coalescer</b> "blocked" & dirty' });
  T('remarks are stored as plain text', !/[<>&"]/.test(s.orb.ent.at(-1).txt) && /coalescer/.test(s.orb.ent.at(-1).txt));
}
{
  // interruptions, small quantities, midnight
  const sim = fresh(), s = sim.s; s.blg.hold = 14; sim.run(5);
  ows(sim, 400); sim.run(60); ows(sim, 400); sim.run(200); const one = s.orb.ops.length;
  ows(sim, 400); sim.run(200); ows(sim, 20); sim.run(200);
  T('a stop of one minute does not split an operation, a stop of three minutes does', one === 1 && s.orb.ops.length === 2 && s.orb.ops[0].t1 - s.orb.ops[0].t0 > 850, `${s.orb.ops.length} operations`);
  T('a few litres are not an operation', s.orb.ops.every((o) => o.q >= KINDS.ows.min));
  s.clock = 86400 - 600; const cA = s.clock; ows(sim, 1200); const cB = s.clock; sim.run(130);
  const op = last(s, 'ows');
  add(sim, { k: 'ows', q: +op.q.toFixed(2), c0: 86400 - 600, c1: 600, ret: +s.blg.hold.toFixed(2) });
  const a = orbAudit(s, op.t0 - 1);
  T('an operation across midnight is entered with its clock times', cB < cA && a.need === 1 && a.clean && Math.abs(clockToT(s, 600) - op.t1) < 5 && / 23:50 to 00:10 /.test(entryText(s, s.orb.ent[0])), entryText(s, s.orb.ent[0]).slice(40, 80));
  T('the operation is named with code and times', /^D 13, 14, 15\.1 Bilge water discharged overboard .* 23:50 to 00:10$/.test(opText(s, op)));
}
{
  // separator failure, incineration
  const sim = fresh(), s = sim.s; s.blg.hold = 14; s.fo.sludge = 4.5; sim.run(5);
  sim.fault('ows_fail', 1); const cF = s.clock; ows(sim, 600); sim.run(150);
  const op = last(s, 'fail');
  T('separator above 15 ppm: nothing goes overboard, the failure has to be entered', !last(s, 'ows') && !!op && s.blg.ovb < 0.01 && op.c0 - cF < 90 && op.c0 >= cF, `failure at +${Math.round(op.c0 - cF)} s`);
  add(sim, { k: 'fail', c0: cF + 60, txt: '' });
  let a = orbAudit(s); const noReason = a.wrong === 1;
  sim.set('orb.req', { op: 'strike', i: 0 }, 'strike'); sim.run(1); add(sim, { k: 'fail', c0: cF + 60, txt: 'oil content meter reads high, coalescer fouled' });
  a = orbAudit(s);
  T('failure entry needs the reason', noReason && a.clean && /^19 \d\d:\d\d · 20 unknown · 21 oil content meter/.test(entryText(s, s.orb.ent[1])));
  ows(sim, 300); sim.run(150);
  T('the same standing failure is one entry, not one for every start', s.orb.ops.filter((x) => x.k === 'fail').length === 1);
  sim.incin('start'); let n = 0; while (s.wst.inc.tFur < 700 && n++ < 2000) sim.run(1);
  const b0 = s.wst.inc.burned; sim.motor('incp', 'start'); sim.run(1500); sim.motor('incp', 'stop'); sim.run(140); sim.incin('stop');
  const oi = last(s, 'inc');
  T('incineration: litres burned from the dosing counter', !!oi && Math.abs(oi.q - (s.wst.inc.burned - b0)) < 1e-6 && oi.q > 0.005 && Math.abs(oi.ret - s.wst.inc.wo.vol) < 0.01, `${(oi.q * 1000).toFixed(1)} l in ${Math.round((oi.t1 - oi.t0) / 60)} min`);
  add(sim, { k: 'inc', q: +oi.q.toFixed(3), c0: oi.c0, c1: oi.c1, ret: +s.wst.inc.wo.vol.toFixed(2) });
  T('incineration entered under C 12.3 with the time of operation', orbAudit(s).clean && /^12\.3 0\.0\d\d m³ of sludge .* \(\d+ min\); retained/.test(entryText(s, s.orb.ent.at(-1))));
}

// ---------------- in port: bunkers, sludge ashore, spill ----------------
{
  const sim = fresh('inport'), s = sim.s; s.fo.bunkP.vol = 200; s.fo.bunkS.vol = 230; s.fo.sludge = 4; sim.run(5);
  sim.bunker('connect'); for (const v of ['bkMan', 'bkP', 'bkS']) sim.valve(v, 1);
  sim.bunker('rate', 150); sim.run(2400); sim.bunker('rate', 0); sim.run(400);
  const op = last(s, 'bunk');
  T('bunkering: tonnes from the cubic metres received and the delivery note density', !!op && Math.abs(op.q - s.bk.recv * ORB.rhoHfo) < 0.01 && op.grade === 'hfo' && op.port === 1 && op.q > 90, `${op.q.toFixed(1)} t`);
  add(sim, { k: 'bunk', q: +op.q.toFixed(1), c0: op.c0, c1: op.c1, grade: 'mdo', txt: 'HFO bunker tanks port and starboard' });
  const wrong = orbAudit(s).rows[0].why.join();
  sim.set('orb.req', { op: 'strike', i: 0 }, 'strike'); sim.run(1);
  add(sim, { k: 'bunk', q: +op.q.toFixed(1), c0: op.c0, c1: op.c1, grade: 'hfo', txt: 'HFO bunker tanks port and starboard' });
  T('bunkering entered under H with place, times, grade and tonnes; the wrong grade is found', wrong === 'grade of fuel' && orbAudit(s).clean && new RegExp(`^26\\.1 ${ORB.port} · 26\\.2 .* · 26\\.3 \\d+\\.\\d t of heavy fuel oil to HFO bunker tanks`).test(entryText(s, s.orb.ent[1])));
  // dead-headed line: relief to the overflow tank until it runs over
  sim.valve('bkMan', 0); sim.bunker('rate', 200); let n = 0; while (s.bk.spill <= 0.02 && n++ < 3000) sim.run(1); sim.bunker('rate', 0); sim.run(400);
  const sp = last(s, 'acc');
  T('oil on deck is an accidental discharge to be entered under G', !!sp && sp.q > 0.01, sp ? `${f2(sp.q)} m³` : '');
  sim.bunker('disconnect');
  const sl0 = s.fo.sludge; sim.valve('slShore', 1); sim.motor('slp', 'start'); sim.run(900); sim.motor('slp', 'stop'); sim.valve('slShore', 0); sim.run(140);
  const sh = last(s, 'shore');
  T('sludge to the reception facility: quantity from the tank', !!sh && Math.abs(sh.q - (sl0 - s.fo.sludge)) < 0.01 && sh.q > 0.9 && Math.abs(sh.ret - s.fo.sludge) < 0.02, sh ? `${f2(sh.q)} m³, retained ${f2(sh.ret)} m³` : '');
  add(sim, { k: 'shore', q: +sh.q.toFixed(2), c0: sh.c0, c1: sh.c1, ret: +s.fo.sludge.toFixed(2), txt: 'R-2291' });
  T('delivery ashore entered under C 12.1 with the receipt', /^12\.1 .* reception facility at .*receipt: R-2291$/.test(entryText(s, s.orb.ent.at(-1))) && orbAudit(s).rows.find((r) => r.op.k === 'shore').why.length === 0);
  T('in port the position of an entry is the port', s.orb.ent.every((e) => e.port === 1) && s.orb.lat === ORB.lat0);
  const a = fresh('inport'), b = fresh('inport');
  for (const x of [a, b]) { x.s.blg.hold = 10; wells(x, 300); x.run(200); }
  T('the same run gives the same plant record', JSON.stringify(a.s.orb) === JSON.stringify(b.s.orb) && a.s.orb.ops.length === 1);
}

console.log(fails ? `\n${fails} check(s) failed` : '\noil record book: all checks passed');
process.exit(fails ? 1 : 0);
