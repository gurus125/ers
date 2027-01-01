// Checks of the engine room flooding: the ingress law and the level-volume mapping, a burst sea water line
// against the pumps and the isolation, the sinkage, trim and free-surface loss, the flooding ignored (the
// motors, the engine, the switchboard, the generators), the watertight door, the steering gear room with the
// packing of the rudder trunk, its drain and its sill, the dry dock, the hull damage shored, the stern tube seal, the actions refused, the repair jobs under their conditions, saved states.
// node tools/flooding.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FLD, ruleMain, rulePump, levelOf, volumeAt, ingress, overSill, overTrunk, floodingAction } from '../js/models/flooding.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const go = (s, op, arg) => floodingAction(s, op, arg, null);
const pumpsOn = (sim) => { const s = sim.s; go(s, 'emerg', 1); sim.valve('balOvb', 1); sim.motor('bap1', 'start'); sim.motor('bap2', 'start'); go(s, 'balbilge', 1); };

console.log('The laws');
{
  const q = ingress(0.07, 2.6, 11, 2.2);
  T('ingress Q = Cd A sqrt(2 g h): a full-bore DN 300 opening 8.4 m under the sea gives about 0.54 m3/s', Math.abs(q - 0.6 * 0.07 * Math.sqrt(2 * 9.81 * 8.4)) < 1e-9 && q > 0.5 && q < 0.6, `${q.toFixed(3)} m3/s = ${f0(q * 3600)} m3/h`);
  T('no ingress once the water inside stands at the sea level; the head counts from the higher of the opening and the water inside', ingress(0.07, 2.6, 11, 11) === 0 && ingress(0.07, 2.6, 11, 6) < q && ingress(0.07, 8, 11, 2.2) === ingress(0.07, 8, 11, 7));
  T('level and volume invert each other through the floor areas and permeabilities', [50, 400, 1200, 2000, 3500].every((V) => Math.abs(volumeAt(levelOf(V)) - V) < 1e-6) && levelOf(0) === FLD.tankTop && levelOf(volumeAt(FLD.heights.motors)) > FLD.heights.motors - 1e-9);
  T('the rule for this ship: bilge main about 182 mm, each power bilge pump about 190 m3/h; the ballast pumps and the emergency suction fitted are above it', Math.abs(ruleMain() - 182) < 2 && Math.abs(rulePump() - 190) < 5 && FLD.pumps.ballast > rulePump() && FLD.pumps.emerg > rulePump(), `${f0(ruleMain())} mm, ${f0(rulePump())} m3/h`);
}
console.log('A burst sea water line: the drill');
{
  const sim = load('sea'), s = sim.s, x = s.fld; const d0 = s.bal.draft, t0 = s.bal.trim;
  T('at sea: dry, the intact GM of the loaded ship', x.V === 0 && x.z === FLD.tankTop && Math.abs(x.gm - FLD.gm0.loaded) < 1e-9 && x.qIn === 0);
  sim.fault('fld_swpipe', 0.5); sim.run(300);
  T('half-bore burst: about 950 m3/h, the level a quarter of a metre up in five minutes, the rising and flooding alarms', x.qIn > 900 && x.qIn < 1000 && x.z > 2.4 && x.z < 2.5 && al(s, 'FLD-RISE') && al(s, 'BLG-FLOOD'), `${f0(x.qIn)} m3/h, ${f2(x.z)} m`);
  pumpsOn(sim); sim.run(120);
  T('the emergency bilge suction and both ballast pumps: 1150 m3/h out against 950 in - the level falling slowly', x.qOut === 1150 && x.qOut > x.qIn && !x.rising, `${f0(x.qOut)} out, ${f0(x.qIn)} in`);
  T('the line isolated in two minutes: the ingress gone, No.1 sea water pump out of service', go(s, 'isolate') === '' && until(sim, (q) => q.fld.isolated === 1, 200, 5) > 0 && x.qIn === 0 && !s.m.swp1.cmd);
  const tD = until(sim, (q) => q.fld.z < FLD.tankTop + 0.05, 1800, 10);
  T('pumped down below the floor plates within half an hour; the draught and the trim back', tD > 0 && Math.abs(s.bal.draft - d0) < 0.02 && Math.abs(s.bal.trim - t0) < 0.05, `${f0(tD / 60)} min`);
  T('the repair refused with the pumps still pulling? no - with the space dry and the line isolated the pipe is renewed (6 h)', job(sim, 'fldpipe', 1000) > 0 && !s.f.fld_swpipe && x.isolated === 0);
  sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); go(s, 'balbilge', 0); go(s, 'emerg', 0); sim.run(60); T('pumps off: nothing in, nothing out, no alarm', x.qOut === 0 && !al(s, 'FLD-RISE'));
}
console.log('The flooding ignored');
{
  const sim = load('sea'), s = sim.s, x = s.fld; sim.fault('fld_swpipe', 0.5);
  const tM = until(sim, (q) => q.fld.motorsLost === 1, 3600, 30);
  T('nothing done: the water at the pump motors in about 29 minutes - every pump in the space stops, the alarm', tM > 1500 && tM < 2100 && al(s, 'FLD-PUMPS') && !s.m.swp1.on && !s.m.bap1.on && !s.m.lop1.on, `${f0(tM / 60)} min`);
  T('... and the main engine shut down before that, at the crankcase doors, 0.4 m lower', x.meFlooded === 1 && s.mec.sd === 1 && /crankcase doors/i.test(s.mec.sdReason) && al(s, 'FLD-ME'));
  pumpsOn(sim); sim.run(60); T('pumps ordered now: nothing comes - the motors are under water', x.qOut === 0);
  const tG = until(sim, (q) => q.fld.gensLost === 1, 9000, 60);
  T('the generator flat in about two hours: generators tripped, the main bus dead, the emergency generator on its board', tG > 5000 && tG < 8000 && s.el.gen.every((g) => !g.cb) && (sim.run(90), !s.el.bus.live) && al(s, 'FLD-GEN'), `${f0(tG / 60)} min, esb live ${s.el.esb.live}, edg ${s.el.edg.cb}`);
  T('sinkage and trim by the stern from the flood mass; the free surface of the flooded flat takes about a metre of GM - the alarm', s.bal.draft > 10.9 && s.bal.trim > 1.2 && x.dGM > 0.5 && x.dGM < 1.2 && al(s, 'FLD-GM') && x.gm > 0.5, `draft ${f2(s.bal.draft)}, trim ${f2(s.bal.trim)}, loss ${f2(x.dGM)} m`);
  const q0 = x.qIn; sim.run(1800); T('the ingress falls as the water inside rises towards the sea level', x.qIn < q0 && x.qIn > 0, `${f0(q0)} -> ${f0(x.qIn)} m3/h`);
  T('the isolation refused with the valves under water', /under water/.test(go(s, 'isolate')));
}
console.log('The watertight door, the hull damage, the stern tube');
{
  const sim = load('sea'), s = sim.s, x = s.fld; go(s, 'wtd', 1); sim.run(40);
  T('the door open at sea: the alarm', x.wtd === 1 && al(s, 'FLD-WTD'));
  s.blg.flood = volumeAt(9.5); sim.run(60); const dry = x.sgV; s.blg.flood = volumeAt(11); sim.run(900);
  T('the engine room flooded to 9.5 m leaves the steering gear room dry; at 11 m the water stands over the sill and fills it, its pumps lost, the alarm', dry === 0 && x.sgV > 30 && al(s, 'FLD-SG') && x.sgLost === 1 && !s.m.sgp1.on && Math.abs(x.sgZ - x.z) < 0.02, `${f0(x.sgV)} m3, ${f2(x.sgZ)} m against ${f2(x.z)} m`);
  const shut = load('sea'), u = shut.s; u.blg.flood = volumeAt(11); shut.run(900); T('... with the door shut it stays dry', u.fld.sgV === 0 && !u.fld.sgLost && !al(u, 'FLD-SG'), `engine room at ${f2(u.fld.z)} m`);
  const sim2 = load('sea'), q = sim2.s, y = q.fld; sim2.fault('fld_hull', 0.5); sim2.run(120); const qh = y.qHull;
  T('a hull damage: about 630 m3/h; shoring and the collision mat in a quarter of an hour cut it by four fifths', qh > 580 && qh < 700 && go(q, 'shore') === '' && until(sim2, (z) => z.fld.shored === 1, 1000, 10) > 0 && y.qHull < 0.25 * qh, `${f0(qh)} -> ${f0(y.qHull)} m3/h`);
  pumpsOn(sim2); until(sim2, (z) => z.fld.z < FLD.tankTop + 0.05, 3600, 10); T('pumped down; the cement box (8 h) repairs the damage', job(sim2, 'fldhull', 1200) > 0 && !q.f.fld_hull && y.shored === 0);
  const sim3 = load('sea'), z = sim3.s; sim3.fault('fld_stern', 1); sim3.run(60); const qs = z.fld.qStern;
  T('the aft seal destroyed: 40 m3/h with the shaft turning; the emergency seal refused with the shaft turning', qs === 40 && go(z, 'seal') !== '');
  sim3.bridge(4); sim3.telegraph(4); until(sim3, (y2) => Math.abs(y2.me.rpm) < 0.5, 1500, 5); sim3.run(10); const qs2 = z.fld.qStern;
  T('shaft stopped: a quarter of it; the emergency seal inflated: nothing', qs2 === 10 && go(z, 'seal') === '' && (sim3.run(5), z.fld.qStern === 0));
}
console.log('The rudder trunk');
{
  const G = FLD.sg, q0 = 1.84 * G.b * 0.2 ** 1.5;
  T('the flow over a sill: 1.84 b h^1.5 free, less when the other side stands above the sill too, none at equal levels, the same the other way round', Math.abs(overSill(0.2, -1, G.b) - q0) < 1e-12 && overSill(0.2, 0.15, G.b) < q0 && overSill(0.2, 0.15, G.b) > 0 && overSill(0.2, 0.2, G.b) === 0 && overSill(0.1, 0.2, G.b) === -overSill(0.2, 0.1, G.b));
  const sim = load('sea'), s = sim.s, x = s.fld; sim.fault('fld_rudder', 1); sim.run(1); const h = overTrunk(s), q = 3600 * FLD.open.cd * G.gap * Math.sqrt(2 * 9.81 * h);
  T('laden ship: the sea stands half a metre over the top of the rudder trunk; the worn packing passes what the head gives', h > 0.5 && h < 0.65 && Math.abs(x.qRud - q) < 0.05 && q > 25 && q < 32, `${f2(h)} m, ${x.qRud.toFixed(1)} m3/h`);
  const tA = until(sim, (z) => al(z, 'FLD-SG'), 1200, 5), tL = until(sim, (z) => z.fld.sgLost === 1, 9000, 30);
  T('the bilge alarm of the room within ten minutes; nothing done: the motors of the steering gear pumps under water in less than two hours, steering lost', tA > 120 && tA < 600 && tL > 4500 && tL < 7000 && !s.m.sgp1.on && !s.m.sgp2.on, `${f0(tA)} s, ${f0((tA + tL) / 60)} min`);
  T('the engine room keeps dry behind the shut door', x.V === 0 && x.qSill === 0);
  const s2 = load('sea'), b = s2.s; s2.fault('fld_rudder', 1); s2.valve('sgDrain', 1); s2.run(5400); T('the drain open: after an hour and a half the water stands well below the motors, nearly all that comes goes to the aft bilge well', !b.fld.sgLost && b.fld.sgZ - G.z < 0.3 && b.fld.qDrain > 0.8 * b.fld.qRud, `${f0((b.fld.sgZ - G.z) * 100)} cm, ${f0(b.fld.qDrain)} m3/h`);
  const why = go(b, 'gland'); const tG = until(s2, (z) => z.fld.gland === 1, 900, 5), tD = until(s2, (z) => z.fld.sgV < 1.2, 9000, 30); T('the gland tightened in ten minutes: a trickle left, the room drained', why === '' && tG > 590 && tG < 610 && b.fld.qRud < 5 && tD > 0, `${b.fld.qRud.toFixed(1)} m3/h`);
  T('new packing refused with the sea over the trunk', (s2.set('mt.req', 'start:fldrudder', null), s2.run(2), !b.mt.jobs.some((j) => j.id === 'fldrudder')));
  for (const k in b.chy.v) b.chy.v[k] = 0; b.bal.cargo = 0; for (const t of ['w1p', 'w1s']) b.bal.t[t] = 2500; for (const t of ['w2p', 'w2s']) b.bal.t[t] = 3000; b.env.inPort = 1; s2.run(5); s2.motor('sgp1', 'stop'); s2.motor('sgp2', 'stop'); s2.run(1500);
  T('in ballast in port the trunk stands above the water: nothing comes in, the packing renewed (5 h)', overTrunk(b) < -2 && b.fld.qRud <= 0 && job(s2, 'fldrudder', 1500) > 0 && !b.f.fld_rudder && b.fld.gland === 0, `draught aft ${f2(b.bal.dA)} m`);
  const s3 = load('sea'), c = s3.s; s3.fault('fld_rudder', 1); go(c, 'wtd', 1); s3.run(7200); T('the door open: the water runs over the sill into the engine room, the steering gear stays', c.fld.qSill > 15 && !c.fld.sgLost && c.fld.sgZ - G.sill < 0.05, `${f0(c.fld.qSill)} m3/h over the sill, ${f0((c.fld.sgZ - G.z) * 100)} cm on the floor`);
}
console.log('In a dry dock');
{
  const sim = load('dock'), s = sim.s; for (const id of ['fld_swpipe', 'fld_hull', 'fld_stern', 'fld_rudder']) sim.fault(id, 1); sim.run(120);
  T('no water around the hull: nothing comes in through a burst pipe, the damage, the stern tube or the rudder trunk', s.fld.qIn === 0 && s.fld.qRud <= 0 && s.fld.V === 0 && s.fld.sgV === 0);
  s.dock.blanks.high = s.dock.blanks.low = 0; s.dock.level = 1; sim.run(5); T('... afloat in the flooded dock the sea is there again', s.fld.qPipe > 500 && s.fld.qStern > 5, `${f0(s.fld.qPipe)} m3/h at a draught of ${f2(s.bal.draft)} m`);
}
console.log('Saved states');
{
  const sim = load('sea'), s = sim.s; sim.fault('fld_swpipe', 0.5); sim.run(600); pumpsOn(sim); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the flood, the valves and the pumps; no number that is not finite', sim2.s.fld.V > 100 && sim2.s.v.balBilge === 1 && sim2.s.fld.qOut > 0 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.fld; delete st.v.balBilge; delete st.v.sgDrain; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: dry, the valves shut', !!sim3.s.fld && sim3.s.fld.V === 0 && sim3.s.v.balBilge === 0 && sim3.s.v.sgDrain === 0 && !!s.fld);
  const was = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); for (const k of ['qRud', 'qSill', 'qDrain', 'gland', 'glandT']) delete was.fld[k]; was.fld.sgZ = 2.4; delete was.v.sgDrain; const sim4 = new Sim(); sim4.restore(JSON.stringify(was)); sim4.run(5); T('a state from before the rudder trunk: the room 10 m above the keel, dry', sim4.s.fld.sgZ === FLD.sg.z && sim4.s.fld.qRud === 0 && sim4.s.v.sgDrain === 0);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
