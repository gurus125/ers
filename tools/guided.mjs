// Guided procedures: every step can be evaluated on every initial condition, names an existing page,
// is not met before the procedure starts where it should not be, and is met when the procedure has
// been carried out by the scripted watch-keeper with the normal operator commands.
import { tcPic } from '../js/models/mainengine.js';
import { FM, suctionLift } from '../js/models/firemain.js';
import { DW, levelAtCutOut } from '../js/models/domestic.js';
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { STAGES, until } from '../js/core/procedures.js';
import { GUIDES, GUIDE_BY_ID, guideProgress } from '../js/core/guided.js';
import { demoSteps } from '../js/core/exam-run.js';
import { TELEGRAPH } from '../js/core/plant.js';
import { icShip } from '../js/core/ships.js';

// SHARD=i/n runs every n-th part only (tools/test-all.mjs spreads a long check over the processor cores)
const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number); let shardK = 0; const mine = () => shardK++ % shardN === shardI;
const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(86)} ${info}`); };
const fresh = (ic) => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
/** The plant as the page of the guide sets it: initial condition and, where the guide has one, its situation. */
const start = (g) => { const sim = fresh(g.ic); if (g.prepare) g.prepare(sim); return sim; };
const pages = [...readFileSync(new URL('../js/ui/pages.js', import.meta.url), 'utf8').matchAll(/^\s*P\('(\w+)'/gm)].map((m) => m[1]);

// ---------------- definitions ----------------
if (mine()) {
  const steps = GUIDES.flatMap((g) => g.steps.map((x) => [g, x]));
  T(`${GUIDES.length} procedures with ${steps.length} steps; identifiers unique`, GUIDES.length >= 16 && new Set(GUIDES.map((g) => g.id)).size === GUIDES.length, GUIDES.map((g) => `${g.id} ${g.steps.length}`).join(', '));
  T('every step names a page of the simulator', steps.every(([, x]) => pages.includes(x.page)), steps.filter(([, x]) => !pages.includes(x.page)).map(([g, x]) => g.id + ':' + x.page).join(' '));
  T('a procedure that sets a situation says which', GUIDES.every((g) => !g.prepare === !g.situation) && GUIDES.filter((g) => g.prepare).length >= 4, GUIDES.filter((g) => g.prepare).map((g) => g.id).join(' '));
  T('every procedure has an introduction and at least five steps to carry out', GUIDES.every((g) => g.intro.length > 80 && g.steps.filter((x) => !x.keep).length >= 5));
  let bad = '';
  for (const ic of ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) { const s = fresh(ic).s; for (const [g, x] of steps) { if (icShip(g.ic) !== icShip(ic)) continue; try { const r = x.done(s); if (r !== true && r !== false && r !== 0 && r !== 1) bad += ` ${ic}/${g.id}: "${x.text.slice(0, 30)}" gives ${String(r)}`; } catch (e) { bad += ` ${ic}/${g.id}: "${x.text.slice(0, 30)}" throws ${e.message}`; } } }
  T('every step can be evaluated on every initial condition of its ship and gives yes or no', !bad, bad.slice(0, 400));
  for (const g of GUIDES) {
    const p = guideProgress(g, start(g).s, []);
    T(`"${g.id}" on its initial condition${g.prepare ? ' with its situation' : ''}: work left to do, conditions to hold are met`, !p.complete && p.next >= 0 && !p.st.includes('viol'), `${p.n} of ${p.total} met at the start, next: step ${p.next + 1}`);
  }
  const done = guideProgress(GUIDE_BY_ID.power, fresh('sea').s, []), l = []; guideProgress(GUIDE_BY_ID.standby, fresh('standby').s, l);
  const lost = fresh('standby'); lost.motor('sgp2', 'stop'); lost.run(5); const pl = guideProgress(GUIDE_BY_ID.standby, lost.s, l);
  T('a plant at sea shows the first procedure complete; a step undone again is shown as lost', done.complete && done.next === -1 && pl.st[1] === 'lost' && pl.n === pl.total);
}

// ---------------- carried out by the scripted watch-keeper ----------------
/** Follow a guide while `script` operates the plant; returns the progress and the order in which the steps were met. */
function follow(sim, id, script) {
  const g = GUIDE_BY_ID[id], latched = [], order = [], viol = new Set(); let acc = 0;
  const look = () => { const before = latched.slice(); const p = guideProgress(g, sim.s, latched); latched.forEach((v, i) => { if (v && !before[i]) order.push(i + 1); }); p.st.forEach((x, i) => { if (x === 'viol') viol.add(i + 1); }); return p; };
  const hook = (sm, dt) => { acc += dt; if (acc >= 1) { acc = 0; look(); } };
  look(); sim.exam('ask', { text: 'Demonstration of the procedure', gd: id }); sim.hooks.push(hook);                          // the same procedure as a question of an examination
  script(sim); sim.run(1.1);
  sim.hooks.splice(sim.hooks.indexOf(hook), 1);
  const p = look(), left = demoSteps(sim.s).map((x, i) => (x.met ? 0 : i + 1)).filter(Boolean); sim.exam('end');
  return { p, order, viol: [...viol], g, left };
}
const report = (r) => T(`"${r.g.id}": all ${r.p.total} steps met, conditions held`, r.p.complete && r.viol.length === 0 && !r.p.st.includes('lost') && !r.left.length, r.left.length ? `in the examination not ticked: ${r.left.join(' ')}` : r.p.complete ? `order ${r.order.join(' ')}` : `open: ${r.p.st.map((x, i) => (x === 'next' || x === 'todo' || x === 'lost' ? i + 1 : '')).filter(Boolean).join(' ')}${r.viol.length ? ' violated: ' + r.viol.join(' ') : ''}`);
if (mine()) {
  const sim = new Sim(); sim.run(5);
  report(follow(sim, 'power', (x) => { STAGES.power(x); until(x, (s) => s.fw.p > 3, 600, 1); }));   // the hydrophore takes some minutes to fill
  // the two procedures after power are followed one after the other, as the watch-keeper does them
  const a = follow(sim, 'steam', (x) => { STAGES.steam(x); until(x, (s) => s.stm.p > 6.05 && s.fo.pur.some((p) => p.ok === 1 && p.tFeed > 90), 7200, 5); }); report(a);
  report(follow(sim, 'aux', (x) => STAGES.auxiliaries(x)));
  report(follow(sim, 'standby', (x) => STAGES.standby(x)));
  report(follow(sim, 'departure', (x) => STAGES.sea(x)));
  T('plant at sea after the five procedures, without an alarm', sim.s.me.rpm > 105 && sim.s.al.n === 0, `${sim.s.me.rpm.toFixed(0)} r/min, ${sim.s.al.n} alarms`);
}
if (mine()) {
  const sim = fresh('sea');
  report(follow(sim, 'arrival', (x) => {
    x.set('el.pms.minGens', 2, 'PMS minimum generators'); x.motor('sgp2', 'start'); x.run(240);
    for (const i of [8, 7, 6, 5, 4]) { x.bridge(i); x.run(6); x.telegraph(i); until(x, (s) => Math.abs(Math.abs(s.me.rpm) - TELEGRAPH[i].rpm) < 3, 1800, 5); x.run(60); }
    until(x, (s) => s.mec.state === 'stop' && Math.abs(s.me.rpm) < 2, 600, 5);
    x.valve('meStartV', 0); x.valve('meCtlAir', 0); x.set('mec.tgEngaged', 1, 'Turning gear engaged');
    x.set('stm.brn.auto', 1, 'Burner AUTO'); x.set('stm.brn.sw', 1, 'Burner ON'); until(x, (s) => s.stm.p > 5, 3600, 5); x.run(30);
  }));
}
if (mine()) {
  const sim = fresh('sea');
  report(follow(sim, 'mdo', (x) => {
    for (let k = 1; k <= 20; k++) { x.set('fo.sel', k / 20, 'FO change-over valve'); x.run(150); }
    until(x, (s) => s.fo.eng.x > 0.9, 7200, 10); x.valve('stmFoH', 0);
    x.valve('cylOut2', 1); x.run(3); x.valve('cylOut1', 0); x.set('lo.sSet', 0.1, 'Fuel sulphur content'); x.run(60);
  }));
  // done wrongly: change-over in one movement
  const bad = fresh('sea'), r = follow(bad, 'mdo', (x) => { x.set('fo.sel', 1, 'FO change-over valve'); x.run(1200); });
  T('change-over in one movement: the condition "no temperature gradient alarm" is shown as violated', r.viol.includes(2), `violated: ${r.viol.join(' ')}`);
}

// ---------------- routine operations at sea ----------------
if (mine()) {
  const g = GUIDE_BY_ID.fwg, sim = start(g);
  const r = follow(sim, 'fwg', (x) => {
    x.motor('fwej', 'start'); x.valve('fwgVac', 0); until(x, (s) => s.fwg.pShell < 0.11, 900, 5); x.valve('fwgFeed', 1);
    x.set('fwg.dose', 1, 'FWG scale inhibitor dosing'); x.valve('fwgJw', 0.25, 'FWG jacket water'); until(x, (s) => s.fwg.prod > 2, 300, 5); x.motor('fwdp', 'start');
    for (const o of [0.5, 0.75, 1]) { x.run(120); x.valve('fwgJw', o, 'FWG jacket water'); }
    until(x, (s) => s.fwg.prod > 15 && s.fwg.sal < 10 && !s.fwg.dumping, 1200, 5); x.valve('fwgToTank', 1); x.run(120);
  }); report(r);
  T('fresh water generator in production, jacket water outlet held', sim.s.fwg.prod > 15 && sim.s.ht.tOut > 75, `${sim.s.fwg.prod.toFixed(1)} t/day, ${sim.s.fwg.sal.toFixed(1)} ppm, jacket outlet ${sim.s.ht.tOut.toFixed(1)} °C`);
}
if (mine()) {
  const g = GUIDE_BY_ID.eca, sim = start(g);
  const r = follow(sim, 'eca', (x) => {
    x.motor('scrp2', 'start'); x.run(300); x.set('egc.scrOn', 1, 'SCR reactor engaged'); x.motor('urp', 'start'); x.set('egc.doseAuto', 1, 'Urea dosing AUTO');
    until(x, (s) => s.egc.tCat >= 310 && s.egc.nox <= 3.4, 3600, 10); x.run(120);
  }); report(r);
  T('inside the limits of the area', sim.s.egc.ratio <= 4.3 && sim.s.egc.nox <= 3.4, `SO2/CO2 ${sim.s.egc.ratio.toFixed(1)}, NOx ${sim.s.egc.nox.toFixed(1)} g/kWh, catalyst ${sim.s.egc.tCat.toFixed(0)} °C`);
}
if (mine()) {
  const g = GUIDE_BY_ID.sgtg, sim = start(g);
  const r = follow(sim, 'sgtg', (x) => {
    x.run(30); x.sgen('on'); x.sgen('close'); until(x, (s) => s.el.sg.cb && s.el.sg.p > 250, 300, 1);
    for (let i = 0; i < 3; i++) if (x.s.el.gen[i].cb) x.gen(i, 'stop');
    x.motor('tgvp', 'start'); x.motor('tglo', 'start'); x.valve('tgStm', 1);
    until(x, (s) => s.el.tg.tCas > 112 && s.el.tg.vac < 0.2, 1500, 2); x.tgen('start');
    until(x, (s) => s.el.tg.phase === 'run', 300, 1); x.valve('tgDrain', 0); x.tgen('close'); x.run(300);
  }); report(r);
  T('switchboard carried by the shaft and the turbo generator', sim.s.el.gen.every((d) => !d.cb) && sim.s.el.bus.live && sim.s.el.tg.p > 20, `shaft generator ${sim.s.el.sg.p.toFixed(0)} kW, turbo generator ${sim.s.el.tg.p.toFixed(0)} kW`);
}
if (mine()) {
  const g = GUIDE_BY_ID.ows, sim = start(g), s = sim.s;
  const min = (c) => Math.round(c / 60) * 60 % 86400, enter = (k) => { const op = s.orb.ops.filter((o) => o.k === k).at(-1); sim.set('orb.req', { op: 'add', k, q: +op.q.toFixed(2), c0: min(op.c0), c1: min(op.c1), ret: +s.blg.hold.toFixed(2) }, 'Oil Record Book: entry signed'); sim.run(1); };
  const r = follow(sim, 'ows', (x) => {
    x.valve('blgFwd', 1); x.motor('blgp', 'start');   // one well at a time: an empty well left open lets air in
    [['blgFwd', 'wFwd'], ['blgAftP', 'wAftP'], ['blgAftS', 'wAftS']].forEach(([v, k], i, a) => { x.valve(v, 1); until(x, (q) => q.blg[k] < 0.15, 3000, 5); if (i < 2) x.valve(a[i + 1][0], 1); x.valve(v, 0); });
    x.motor('blgp', 'stop');
    x.run(10); x.motor('owsp', 'start'); x.valve('owsOvb', 1); until(x, (q) => q.blg.ovb >= 1.05, 3000, 5); x.motor('owsp', 'stop'); x.valve('owsOvb', 0);
    x.run(130); enter('well'); enter('ows');
  }); report(r);
  T('bilge water through the separator and entered in the Oil Record Book', s.blg.ovb >= 1 && !s.blg.illegal && s.orb.ent.length === 2, `${s.blg.ovb.toFixed(2)} m³ overboard below 15 ppm, ${s.orb.ent.length} entries`);
}
if (mine()) {
  const g = GUIDE_BY_ID.bunker, sim = start(g), s = sim.s;
  const r = follow(sim, 'bunker', (x) => {
    x.run(30); x.bunker('connect'); for (const v of ['bkMan', 'bkP', 'bkS']) x.valve(v, 1);
    x.bunker('rate', 50); until(x, (q) => q.bk.recv > 5.5, 2000, 2); x.bunker('rate', 200);
    until(x, (q) => q.fo.bunkS.vol >= 364, 9000, 2); x.valve('bkS', 0);
    until(x, (q) => q.bk.recv >= 286, 9000, 2); x.bunker('rate', 50);
    until(x, (q) => q.bk.recv >= 298.8, 9000, 1); x.bunker('rate', 0);
    until(x, (q) => q.bk.rate < 0.5, 600, 1); x.valve('bkP', 0); x.valve('bkMan', 0); x.bunker('disconnect');
    x.run(130); const op = s.orb.ops.filter((o) => o.k === 'bunk').at(-1), min = (c) => Math.round(c / 60) * 60 % 86400;
    x.set('orb.req', { op: 'add', k: 'bunk', q: +op.q.toFixed(1), c0: min(op.c0), c1: min(op.c1), grade: op.grade, txt: 'HFO bunker tanks port and starboard' }, 'Oil Record Book: entry signed'); x.run(1);
  }); report(r);
  T('bunkers on board, tanks level, nothing spilled', s.bk.recv >= 290 && s.bk.spill <= 0 && Math.abs(s.fo.bunkP.vol - s.fo.bunkS.vol) < 15, `${s.bk.recv.toFixed(0)} m³ received, port ${s.fo.bunkP.vol.toFixed(0)} m³, starboard ${s.fo.bunkS.vol.toFixed(0)} m³`);
}
if (mine()) {
  const g = GUIDE_BY_ID.dgstart, sim = start(g), s = sim.s; let share = '', ok = false;
  T('generator engine as left after work: start refused from the switchboard and from the local panel', !!sim.gen(1, 'start') && !!sim.gen(1, 'lstart') && s.el.gen[1].phase === 'stop', `switchboard: ${sim.gen(1, 'start')}; local panel: ${sim.gen(1, 'lstart')}`);
  const r = follow(sim, 'dgstart', (x) => {
    x.set('el.gen.1.pl', 1, 'DG2 pre-lubricating pump AUTO'); until(x, (q) => q.el.gen[1].pLo > 0.35, 60, 1); x.set('el.gen.1.airV', 1, 'DG2 starting air valve at the engine open');
    x.gen(1, 'lstart'); until(x, (q) => q.el.gen[1].phase === 'run' && q.el.gen[1].v > 0.95 && q.el.gen[1].pLo > 3, 60, 1); x.run(60);
    x.set('el.gen.1.loc', 0, 'DG2 control position REMOTE'); x.set('el.gen.1.mode', 'auto', 'DG2 PMS mode'); x.gen(1, 'sync'); until(x, (q) => q.el.gen[1].cb, 120, 1); x.run(60);
    share = `DG1 ${x.s.el.gen[0].p.toFixed(0)} kW, DG2 ${x.s.el.gen[1].p.toFixed(0)} kW`; ok = !!x.s.el.gen[1].cb && x.s.el.gen[1].p > 120; x.motor('accp', 'stop'); x.run(300);   // the base load at sea swings about the stop level of 62 % of one set: the air conditioning compressor is stopped so that it is clearly below
  }); report(r);
  T('second set on the board and sharing the load', ok && s.el.bus.live, share);
  T('with little load (air conditioning compressor stopped as well) the power management stops the surplus set again; it stands by in REMOTE', !s.el.gen[1].cb && s.el.gen[1].phase !== 'run' && !s.el.gen[1].loc && !!s.el.gen[0].cb && s.el.bus.live, `DG2 ${s.el.gen[1].phase}, DG1 ${s.el.gen[0].p.toFixed(0)} kW`);
  // done wrongly: started at the engine without waiting for the oil
  const bad = start(g); bad.set('el.gen.1.airV', 1, 'DG2 starting air valve at the engine open'); bad.gen(1, 'lstart'); bad.run(30);
  const pb = guideProgress(g, bad.s, []);
  T('started dry at the engine: the engine runs, the procedure shows the condition as broken', bad.s.el.gen[1].phase === 'run' && pb.st.includes('viol'), `last start: ${bad.s.el.gen[1].lst === 2 ? 'without pre-lubrication' : 'pre-lubricated'}`);
}
if (mine()) {
  const g = GUIDE_BY_ID.acstart, sim = start(g), s = sim.s;
  T('air conditioning stopped on a hot day: accommodation warm and humid, compressor and fan off', !s.m.acf.on && !s.m.accp.on && s.ac.tRoom > 29 && s.ac.rh > 55, `${s.ac.tRoom.toFixed(1)} °C, ${s.ac.rh.toFixed(0)} %`);
  const r = follow(sim, 'acstart', (x) => {
    x.motor('acf', 'start'); x.run(20); x.set('ac.fresh', 0.3, 'Fresh air damper'); x.set('ac.sp', 24, 'Set point');
    x.set('ac.auto', 0, 'Capacity control MANUAL'); x.set('ac.step', 1, 'Capacity step'); x.set('ac.sw', 1, 'Air conditioning plant ON');
    until(x, (q) => q.m.accp.on, 300, 1); x.run(120); x.set('ac.auto', 1, 'Capacity control AUTO'); until(x, (q) => q.ac.tRoom < 26.8, 6 * 3600, 10);
  }); report(r);
  T('accommodation pulled down, plant in automatic operation without a trip', s.ac.tRoom < 27 && !!s.ac.auto && !s.ac.hpTrip && !s.ac.lp, `${s.ac.tRoom.toFixed(1)} °C, ${s.ac.rh.toFixed(0)} %, ${s.ac.step} of 4 steps`);
}
if (mine()) {
  const g = GUIDE_BY_ID.hydro, sim = start(g), s = sim.s;
  T('hydrophore without its air cushion: vessel nearly full of water, a few litres between two pump starts', levelAtCutOut(s.dw.pV) > 0.9 && s.dw.level > 0.9 && s.fw.p > 3, `level ${(s.dw.level * 100).toFixed(0)} %, ${(s.dw.pV / DW.pV * 100).toFixed(0)} % of the air charge, ${s.fw.p.toFixed(1)} bar`);
  const r = follow(sim, 'hydro', (x) => {
    x.valve('dwAir', 1, 'Hydrophore air charging valve'); until(x, (q) => levelAtCutOut(q.dw.pV) <= 0.70, 4 * 3600, 2); x.valve('dwAir', 0, 'Hydrophore air charging valve');
    until(x, (q) => q.m.fwhp.on, 3600, 1); until(x, (q) => !q.m.fwhp.on && q.fw.p > 5.2, 900, 1); x.run(30);
  }); report(r);
  T('air cushion restored in service: correct charge, pump rests for minutes between two starts, no alarm', levelAtCutOut(s.dw.pV) > 0.62 && levelAtCutOut(s.dw.pV) < 0.78 && !s.v.dwAir && !Object.keys(s.al.st).some((k) => /^(FW|HW)-/.test(k) && s.al.st[k].a), `level at the cut-out ${(levelAtCutOut(s.dw.pV) * 100).toFixed(0)} %, ${(s.dw.pV / DW.pV * 100).toFixed(0)} % of the air charge`);
}
if (mine()) {
  const g = GUIDE_BY_ID.stores, sim = start(g), s = sim.s;
  T('delivery of stores: all three rooms above their set points, goods to cool down in each', s.ref.tMeat > -16.5 && s.ref.tFish > -16.5 && s.ref.tVeg > 5 && s.ref.load.every((x) => x > 0), `${s.ref.tMeat.toFixed(1)} / ${s.ref.tFish.toFixed(1)} / ${s.ref.tVeg.toFixed(1)} °C`);
  const t0 = s.t;
  const r = follow(sim, 'stores', (x) => {
    until(x, (q) => q.ref.sol.every((v) => v === 1), 600, 1); x.set('ref.n', 2, 'Provision plant: compressors in AUTO'); until(x, (q) => q.m.refc1.on && q.m.refc2.on, 600, 1); x.run(300);
    until(x, (q) => q.ref.tMeat < -17 && q.ref.tFish < -17 && q.ref.tVeg < 5, 8 * 3600, 10); x.set('ref.n', 1, 'Provision plant: compressors in AUTO'); x.run(60);
  }); report(r);
  T('rooms pulled down with both compressors in less than four hours, plant back on one compressor without an alarm', s.t - t0 < 4 * 3600 && s.ref.n === 1 && !Object.keys(s.al.st).some((k) => k.startsWith('REF-') && s.al.st[k].a), `${((s.t - t0) / 3600).toFixed(1)} h`);
}
if (mine()) {
  const g = GUIDE_BY_ID.sepstart, sim = start(g), s = sim.s;
  T('stand-by purifier: No.1 in service, No.2 at rest with the disc for the fuel', s.fo.pur[0].ok === 1 && !s.m.hpur2.on && s.fo.pur[1].n === 0);
  const r = follow(sim, 'sepstart', (x) => {
    x.motor('hpur2', 'start'); until(x, (q) => q.fo.pur[1].n >= 0.97, 600, 1); x.run(20); x.valve('hpur2Feed', 1); until(x, (q) => q.fo.pur[1].ok === 1, 120, 1); x.run(120);
    x.set('fo.pur.1.req', 'shoot', 'No.2 HFO purifier: sludge discharge started by hand'); x.run(5); until(x, (q) => q.fo.pur[1].ok === 1 && q.fo.pur[1].shots >= 1, 200, 1); x.run(30);
    x.valve('hpur1Feed', 0); x.motor('hpur1', 'stop'); x.run(120);
  }); report(r);
  T('No.2 in service alone, No.1 running down, no alarm of the purifiers', s.fo.pur[1].ok === 1 && !s.m.hpur1.on && !Object.keys(s.al.st).some((k) => k.startsWith('FO-PUR') && s.al.st[k].a), `interface ${(s.fo.pur[1].ri * 1000).toFixed(1)} mm`);
}

if (mine()) {
  const g = GUIDE_BY_ID.airtest, sim = start(g), s = sim.s;
  T('compressor test run: No.1 the lead, No.2 at rest in AUTO, water in both receivers', s.air.lead === 1 && !s.m.mac2.on && s.air.w1 > 2 && s.air.w2 > 2, `${s.air.p1.toFixed(1)} bar, ${s.air.w1.toFixed(1)} and ${s.air.w2.toFixed(1)} l of water`);
  const r = follow(sim, 'airtest', (x) => {
    x.set('air.auto2', 0, 'No.2 air compressor AUTO'); x.motor('mac2', 'start'); until(x, (q) => q.air.c[1].tOn > 155, 300, 1); x.motor('mac2', 'stop'); x.run(10);
    x.set('air.auto2', 1, 'No.2 air compressor AUTO'); x.set('air.lead', 2, 'Lead compressor');
    for (const k of [1, 2]) { x.valve(`airRec${k}Drn`, 1); until(x, (q) => q.air.drn[k - 1] === 2, 120, 1); x.valve(`airRec${k}Drn`, 0); }
    x.run(20);
  }); report(r);
  T('No.2 proven and the lead, receivers free of water, no alarm of the air plant', s.air.lead === 2 && s.air.w1 === 0 && s.air.w2 === 0 && !Object.keys(s.al.st).some((k) => k.startsWith('AIR-') && s.al.st[k].a), `${s.air.p1.toFixed(1)} bar`);
}
if (mine()) {
  const g = GUIDE_BY_ID.sgtest, sim = start(g), s = sim.s, sg = s.sg;
  T('steering gear tests: both pumps running at stand-by, tank 2 low, no swing taken yet', !!s.m.sgp1.on && !!s.m.sgp2.on && sg.t2 < 0.6 && sg.swT === 0, `tank 2 at ${(sg.t2 * 100).toFixed(0)} %`);
  const sw = [];
  const r = follow(sim, 'sgtest', (x) => {
    const to = (a) => { x.set('sg.helm', a, null); until(x, (q) => Math.abs(q.sg.rudder - a) < 0.3, 90, 0.2); };
    x.set('sg.fill', 2, 'Steering gear oil to tank 2'); until(x, (q) => q.sg.t2 >= 0.65, 300, 1); x.set('sg.fill', 0, 'Steering gear oil to tank 2');
    x.set('sg.src', 'hand', 'Steering mode HAND'); x.motor('sgp2', 'stop'); x.run(3);
    to(-35); to(35); sw.push(sg.swT);
    x.motor('sgp2', 'start'); x.run(3); x.motor('sgp1', 'stop'); x.run(3);
    to(-35); sw.push(sg.swT); to(0); x.run(3);
    x.set('sg.local', 1, 'Steering control LOCAL'); sg.localCmd = 1; until(x, (q) => q.sg.rudder > 12, 30, 0.2); sg.localCmd = 0; x.run(2);
    x.set('sg.local', 0, 'Steering control REMOTE'); until(x, (q) => Math.abs(q.sg.rudder) < 0.5, 30, 0.5);
    x.motor('sgp1', 'start'); x.run(10);
  }); report(r);
  T('each pump swings the rudder from 35° to 30° on the other side in not more than 28 s; gear left with both pumps on common pipes', sw.length === 2 && sw.every((v) => v > 15 && v <= 28) && !!s.m.sgp1.on && !!s.m.sgp2.on && !sg.iso && sg.t2 >= 0.6, sw.map((v) => v.toFixed(1) + ' s').join(', '));
}
if (mine()) {
  const g = GUIDE_BY_ID.hpstest, sim = start(g), s = sim.s, h = s.hps;
  T('hydraulic power supply checks: at stand-by start-up pump No.1 holds the start-up pressure in AUTO', !!h.auto && !h.duty && !!s.m.hsp1.on && !s.m.hsp2.on && h.p > 170, `${h.p.toFixed(0)} bar`);
  const o = {};
  const r = follow(sim, 'hpstest', (x) => {
    x.set('hps.auto', 0, 'Hydraulic start-up pumps MANUAL'); x.motor('hsp1', 'stop'); const t0 = s.t; until(x, (q) => q.hps.p < 20, 300, 0.5); o.hold = s.t - t0; x.run(5); o.blk = s.mec.blocked.join('; ');
    x.motor('hsp2', 'start'); until(x, (q) => q.hps.p >= 170, 60, 0.5); x.run(3);
    x.set('hps.duty', 1, 'Hydraulic start-up pump No.2 selected as duty pump'); x.set('hps.auto', 1, 'Hydraulic start-up pumps AUTO'); x.run(10);
    x.bridge(5); x.run(4); x.telegraph(5); until(x, (q) => q.mec.state === 'run' && q.me.rpm > 30, 120, 1); x.run(45); o.p = h.p; o.off = !s.m.hsp1.on && !s.m.hsp2.on;
    x.bridge(4); x.run(4); x.telegraph(4); until(x, (q) => Math.abs(q.me.rpm) < 1 && q.mec.state === 'stop', 300, 1); x.run(20);
  }); report(r);
  T('the accumulators held the pressure for a while, the start was blocked without it; the engine took over and gave the supply back to the start-up pump', o.hold > 30 && o.hold < 120 && /Hydraulic/.test(o.blk) && Math.abs(o.p - 225) < 5 && o.off && !!s.m.hsp2.on && !s.m.hsp1.on && h.p > 170, `${o.hold.toFixed(0)} s to 20 bar; ${o.p.toFixed(0)} bar at dead slow; ${h.p.toFixed(0)} bar on pump No.2 after the stop`);
}
if (mine()) {
  const g = GUIDE_BY_ID.sttank, sim = start(g), s = sim.s, x = s.sft; sim.run(5);
  T('stern tube tank for the draught: in ballast the HIGH tank holds the oil far too high above the sea', s.bal.dA < 6 && x.dp > 0.7 && !!s.v.stHigh && x.tkL < 0.5, `draught aft ${s.bal.dA.toFixed(1)} m, +${x.dp.toFixed(2)} bar`);
  const r = follow(sim, 'sttank', (q) => {
    q.run(5); q.set('sft.req', 'tkL', 'Stern tube LOW gravity tank topped up'); q.run(3);
    q.valve('stHigh', 0, 'Stern tube: valve of the HIGH gravity tank'); q.run(3); q.valve('stLow', 1, 'Stern tube: valve of the LOW gravity tank'); q.run(30);
    q.set('sft.req', 'sample', 'Stern tube: oil sample drawn'); q.run(3);
    q.set('sft.req', 'fwd', 'Forward seal tank topped up'); q.run(3); q.set('sft.req', 'ib', 'Intermediate shaft bearing: oil topped up'); q.run(3);
    q.motor('stlo', 'start'); q.run(10);
  }); report(r);
  T('on the LOW tank the oil stands 0.2 to 0.6 bar above the sea; nothing was lost on the way', x.dp > 0.2 && x.dp < 0.6 && x.lost < 1 && x.tkH > 0.65 && s.al.n === 0, `+${x.dp.toFixed(2)} bar`);
}
if (mine()) {
  const g = GUIDE_BY_ID.tcwash, sim = start(g), s = sim.s, me = s.me; sim.run(600);
  const rise = () => (me.pic - 1) / (tcPic(me.tcNc, me.tcPhi) - 1), r0 = rise(), t0 = me.tExh;
  T('compressor washing: the fouled compressor lies below its speed line, exhaust hotter, no surging yet', r0 < 0.95 && r0 > 0.9 && !me.surge && t0 > 375 && s.al.n === 0, `pressure rise ${(100 * (r0 - 1)).toFixed(1)} %, exhaust ${t0.toFixed(0)} °C`);
  const r = follow(sim, 'tcwash', (q) => {
    q.run(5); q.set('mec.fine', -10, 'Speed fine setting'); q.run(240);
    q.set('mt.req', 'start:tcwc', 'Permit to work signed'); until(q, (z) => z.f.tc_comp_foul < 0.3, 3600, 5); q.run(30);
    q.set('mec.fine', 0, 'Speed fine setting'); q.run(600);
  }); report(r);
  T('after the washing: pressure rise back within 3 % of the map, exhaust cooler, never any surging', rise() > 0.97 && me.tExh < t0 - 15 && me.nSurge === 0 && me.rpm > 113 && s.al.n === 0, `pressure rise ${(100 * (rise() - 1)).toFixed(1)} %, exhaust ${me.tExh.toFixed(0)} °C`);
}
if (mine()) {
  const g = GUIDE_BY_ID.ccperf, sim = start(g), s = sim.s, c = s.sw.c; sim.run(600); const x0 = s.lt.x;
  T('central coolers: No.1 blocked at the inlet, the valve further open than it should be, nothing in alarm', c[0].q < 0.6 * c[1].q && c[0].tSw > c[1].tSw + 2 && c[0].k > 0.99 && s.lt.x > 0.45 && s.al.n === 0, `${c[0].q.toFixed(0)} and ${c[1].q.toFixed(0)} m3/h, sea water out ${c[0].tSw.toFixed(1)} and ${c[1].tSw.toFixed(1)} °C, valve ${(100 * s.lt.x).toFixed(0)} %`);
  const r = follow(sim, 'ccperf', (q) => {
    q.run(10); q.set('sw.bf.0', 1, 'No.1 central cooler: back-flushing'); until(q, (z) => !z.f.cc1_plug, 300, 1); q.run(60);
    q.set('sw.bf.0', 0, 'No.1 central cooler: back-flushing'); q.run(900);
  }); report(r);
  T('back-flushed: both coolers the same again, the valve has closed again, never an alarm', Math.abs(c[0].q - c[1].q) < 1 && s.lt.x < x0 - 0.05 && Math.abs(s.lt.tSup - 36) < 0.3 && s.al.n === 0, `valve ${(100 * x0).toFixed(0)} -> ${(100 * s.lt.x).toFixed(0)} %`);
}
if (mine()) {
  const g = GUIDE_BY_ID.gglass, sim = start(g), s = sim.s, st = s.stm, gg = st.gg; sim.run(300);
  T('gauge glass: the water cock choked, the glass creeps above the remote level, nothing in alarm', gg.lvl > st.level + 8 && Math.abs(st.level - 50) < 2 && s.al.n === 0, `glass ${gg.lvl.toFixed(0)} %, remote ${st.level.toFixed(0)} %`);
  const seen = [];
  const r = follow(sim, 'gglass', (q) => {
    const c = (k, v) => q.set(`stm.gg.${k}`, v, 'Boiler gauge glass cock');
    c('w', 0); c('d', 1); q.run(6); seen.push(gg.blow); c('s', 0); c('w', 1); q.run(6); seen.push(gg.blow);
    c('w', 0); q.run(3); q.set('mt.rate', 30, null); q.set('mt.req', 'start:ggcocks', 'Permit to work signed'); until(q, (z) => !z.f.gg_water_blocked, 3600, 5); q.set('mt.rate', 1, null);
    c('w', 1); q.run(6); seen.push(gg.blow); c('d', 0); c('s', 1); q.run(20);
  }); report(r);
  T('blown down: steam, nothing from the water side, after the work water; the glass back within 1 % of the remote level', seen.join('/') === 'steam/nothing/water' && Math.abs(gg.lvl - st.level) < 1 && s.al.n === 0, `${seen.join(' / ')}; glass ${gg.lvl.toFixed(1)} %, remote ${st.level.toFixed(1)} %`);
}
if (mine()) {
  const g = GUIDE_BY_ID.lofilter, sim = start(g), s = sim.s, lo = s.lo, af = lo.af; sim.run(120);
  T('LO filter: cycles started by the differential pressure, four in the last hour or more, nothing in alarm', af.rate >= 4 && af.why === 'differential pressure' && lo.dpFilt > 0.42 && s.al.n === 0, `${af.rate} cycles, Δp ${lo.dpFilt.toFixed(2)} bar`);
  let pMin = 9, dpHand = 0;
  const r = follow(sim, 'lofilter', (q) => {
    until(q, (z) => z.lo.af.ph <= 0, 60, 1); q.set('lo.af.req', 1, 'LO automatic filter: cycle by hand'); q.run(2); until(q, (z) => z.lo.af.ph <= 0, 60, 1); q.run(3); dpHand = lo.dpFilt;
    q.set('lo.af.byp', 1, 'LO by-pass filter in service'); q.run(20); pMin = Math.min(pMin, lo.pIn);
    q.set('mt.rate', 30, null); q.set('mt.req', 'start:lofilt', 'Permit to work signed'); until(q, (z) => !z.f.lo_filter, 3600, 5); q.set('mt.rate', 1, null); pMin = Math.min(pMin, lo.pIn);
    q.set('lo.af.byp', 0, 'LO automatic filter in service'); q.run(30);
  }); report(r);
  T('a cycle by hand leaves the pressure above 0.4 bar; on the by-pass filter the engine keeps its oil; clean candles below 0.35 bar', dpHand > 0.4 && pMin > 2.2 && lo.dpFilt < 0.35 && !s.f.lo_filter && s.al.n === 0, `${dpHand.toFixed(2)} bar after the cycle, ${lo.dpFilt.toFixed(2)} bar clean, lowest inlet pressure ${pMin.toFixed(2)} bar`);
}
if (mine()) {
  const g = GUIDE_BY_ID.fohtr, sim = start(g), s = sim.s, o = s.fo; sim.run(120);
  T('fuel heater: steam valve wide open, viscosity above the set-point, nothing in alarm', s.ctl.visc.out > 0.95 && o.viscMeas > 14.3 && o.sys.htr === 1 && s.al.n === 0, `valve ${(s.ctl.visc.out * 100).toFixed(0)} %, ${o.viscMeas.toFixed(1)} cSt`);
  let gMax = 0; const watch = (q, sec) => { for (let i = 0; i < sec; i++) { q.run(1); gMax = Math.max(gMax, Math.abs(o.dTdt)); } };
  const r = follow(sim, 'fohtr', (q) => {
    q.set('ctl.visc.auto', 0, 'Viscosity controller MANUAL'); q.set('ctl.visc.out', 0.4, 'FO heater steam valve'); watch(q, 5);
    q.set('fo.sys.htr', 2, 'FO heater No.2 in service'); watch(q, 60); q.set('ctl.visc.auto', 1, 'Viscosity controller AUTO'); watch(q, 900);
    q.set('mt.rate', 30, null); q.set('mt.req', 'start:fohtr1', 'Permit to work signed'); until(q, (z) => !z.f.fo_heater_foul, 3600, 5); q.set('mt.rate', 1, null); q.run(10);
  }); report(r);
  T('heaters changed with the valve brought down first: gradient below the alarm, viscosity at the set-point, heater cleaned', gMax < 2.5 && Math.abs(o.viscMeas - 13) < 0.6 && !s.f.fo_heater_foul && s.al.n === 0, `up to ${gMax.toFixed(1)} °C/min, ${o.viscMeas.toFixed(1)} cSt`);
  const b = start(g); b.run(60); const r2 = follow(b, 'fohtr', (q) => { q.set('fo.sys.htr', 2, 'FO heater No.2 in service'); q.run(300); });
  T('heaters changed with the valve wide open: the procedure records the temperature shock', r2.viol.length > 0);
}
if (mine()) {
  const g = GUIDE_BY_ID.slowfail, sim = start(g), s = sim.s; sim.run(30);
  T('slow turning failure: 34 l of water in cylinder 4, slow turning due, nothing in alarm', s.sa.water[3] > 0.03 && s.sa.tStill > 1800 && s.al.n === 0 && !s.mec.blocked.length, `${(s.sa.water[3] * 1000).toFixed(0)} l`);
  const r = follow(sim, 'slowfail', (q) => {
    q.bridge(5); q.telegraph(5); until(q, (z) => z.mec.slowFail, 120, 0.5); q.run(5); q.telegraph(4); q.bridge(4); q.run(3);
    q.valve('meStartV', 0, 'Main starting air valve'); q.set('mec.tgEngaged', 1, 'Turning gear engaged'); q.set('sa.cocks', 1, 'Indicator cocks opened'); q.motor('tg', 'start');
    until(q, (z) => z.sa.outTot > 0.01, 300, 1);
    for (const id of ['jwp1', 'jwp2', 'php']) q.motor(id, 'stop');
    q.run(560); q.motor('tg', 'stop'); q.run(5);
    q.set('mt.rate', 30, null); q.set('mt.req', 'start:jwgas', 'Permit to work signed'); until(q, (z) => !z.f.jw_gas, 3600, 5); q.set('mt.rate', 1, null); q.run(10);
  }); report(r);
  T('water out through the cock of cylinder 4, no damage, cover changed', s.sa.outTot > 0.012 && !s.sa.dmg && !s.f.jw_gas && s.sa.water.every((w) => w < 0.004), `${(s.sa.outTot * 1000).toFixed(0)} l out`);
  const b = start(g); b.run(30); const r2 = follow(b, 'slowfail', (q) => { q.set('mec.slowOff', 1, 'Slow turning cancelled'); q.bridge(5); q.telegraph(5); q.run(60); });
  T('slow turning cancelled before the start: the procedure records it, the cylinder unit is damaged', r2.viol.length > 0 && b.s.sa.dmg === 4);
}
if (mine()) {
  const g = GUIDE_BY_ID.jwvent, sim = start(g), s = sim.s, h = s.ht; sim.run(60);
  T('jacket water venting: air in the covers, tank at about 60 %, a pump running, nothing in alarm', h.air > 0.3 && h.wet < 0.65 && Math.abs(h.exp - 0.6) < 0.03 && !!(s.m.jwp1.on || s.m.jwp2.on || s.m.php.on) && s.al.n === 0, `${(h.air * 1000).toFixed(0)} l of air, level ${(h.exp * 100).toFixed(0)} %`);
  let eMin = 9;
  const r = follow(sim, 'jwvent', (q) => {
    q.valve('htVent', 1, 'JCW vent cocks'); until(q, (z) => z.ht.exp < 0.45, 600, 1); q.valve('htMake', 1, 'JCW make-up');
    for (let i = 0; i < 900 && h.air >= 0.008; i++) { q.run(1); eMin = Math.min(eMin, h.exp); if (h.exp > 0.75 && s.v.htMake) q.valve('htMake', 0, 'JCW make-up'); if (h.exp < 0.5 && !s.v.htMake) q.valve('htMake', 1, 'JCW make-up'); }
    q.valve('htVent', 0, 'JCW vent cocks'); if (h.exp < 0.6) { q.valve('htMake', 1, 'JCW make-up'); until(q, (z) => z.ht.exp > 0.66, 300, 1); } q.valve('htMake', 0, 'JCW make-up'); q.run(20);
  }); report(r);
  T('vented and topped up: no air, covers wetted, level never near the alarm', h.air < 0.01 && h.wet > 0.98 && eMin > 0.4 && h.exp > 0.55 && h.exp < 0.8 && s.al.n === 0, `lowest level ${(eMin * 100).toFixed(0)} %, now ${(h.exp * 100).toFixed(0)} %`);
  // not topped up: the keep condition fails
  const b = start(g); const r2 = follow(b, 'jwvent', (q) => { q.valve('htVent', 1, 'JCW vent cocks'); q.run(900); });
  T('venting without topping up: the level falls below 30 % and the procedure records it', b.s.ht.exp < 0.3 && r2.viol.length > 0, `level ${(b.s.ht.exp * 100).toFixed(0)} %`);
}
if (mine()) {
  const g = GUIDE_BY_ID.egeblow, sim = start(g), s = sim.s, e = s.stm.ege; sim.run(120);
  const cl = () => 102 * (s.me.mGas / 18.5) ** 2, dp0 = e.dp, q0 = s.stm.egeQ;
  T('soot blowing: a quarter of the soot scale on the tubes, pressure loss more than twice that of the clean boiler, no alarm', s.stm.egeSoot > 0.25 && dp0 > 2 * cl() && s.al.n === 0 && !e.lit, `${dp0.toFixed(0)} mm WC against ${cl().toFixed(0)} clean`);
  const r = follow(sim, 'egeblow', (q) => { q.run(20); q.set('stm.sootBlow', 60, 'EGE soot blowing started'); q.run(120); }); report(r);
  T('after one run of the blowers: dry soot gone, more heat recovered, steam pressure held', e.dry < 0.02 && e.dp < 1.4 * cl() && s.stm.egeQ > q0 + 40e3 && s.stm.p > 6 && s.al.n === 0, `${dp0.toFixed(0)} → ${e.dp.toFixed(0)} mm WC, ${(q0 / 1000).toFixed(0)} → ${(s.stm.egeQ / 1000).toFixed(0)} kW`);
  const b = start(g), B = b.s; b.bridge(5); b.telegraph(5); b.run(900); const d0 = B.stm.ege.dry;
  const r2 = follow(b, 'egeblow', (q) => { q.set('stm.sootBlow', 60, 'EGE soot blowing started'); q.run(120); });
  T('soot blowing at dead slow ahead: recorded against the procedure, and the soot is still there', r2.viol.length > 0 && B.stm.ege.dry > d0 - 0.005, `${(B.stm.ege.dry * 100).toFixed(0)} % dry soot`);
}
if (mine()) {
  const g = GUIDE_BY_ID.incprep, sim = start(g), s = sim.s, inc = s.wst.inc, w = inc.wo; sim.run(30);
  T('waste oil tank nearly empty and warm, sludge tank at 6 m³, incinerator stopped, nothing in alarm', Math.abs(w.vol - 0.15) < 0.01 && w.t > 85 && Math.abs(s.fo.sludge - 6) < 0.05 && inc.ph === 'off' && s.al.n === 0);
  const hold0 = s.blg.hold, sl0 = s.fo.sludge;
  const r = follow(sim, 'incprep', (q) => {
    q.valve('slInc', 1, 'Sludge pump discharge to the waste oil tank'); q.motor('slp', 'start'); until(q, (z) => z.wst.inc.wo.vol >= 0.6, 1500, 2);
    q.motor('slp', 'stop'); q.valve('slInc', 0, 'Sludge pump discharge to the waste oil tank');
    until(q, (z) => z.wst.inc.wo.t >= 86 && z.wst.inc.wo.fw >= 0.09, 4000, 5);
    q.valve('incDrain', 1, 'Drain of the waste oil tank'); until(q, (z) => z.wst.inc.atDrain === 2, 2400, 1); q.valve('incDrain', 0, 'Drain of the waste oil tank'); q.run(5);
    q.motor('incm', 'start'); q.run(5);
    q.incin('start'); until(q, (z) => z.wst.inc.tFur > 660, 1500, 2);
    q.motor('incp', 'start'); until(q, (z) => z.wst.inc.burned - z.wst.inc.gb >= 0.0105, 2400, 5);
    q.motor('incp', 'stop'); q.run(20); q.incin('stop'); until(q, (z) => z.wst.inc.ph === 'off', 2400, 5); q.run(10);
  }); report(r);
  T('sludge pumped over, water drained to the holding tank, ten litres burned in the working range, stopped by the sequence', Math.abs(sl0 - s.fo.sludge - inc.trIn) < 0.08 && inc.trIn > 0.44 && inc.drained - inc.gd > 0.09 && s.blg.hold - hold0 > inc.drained - inc.gd - 0.02 && inc.drOil - inc.go < 0.001 && inc.burned - inc.gb > 0.01 && inc.ph === 'off' && !s.m.incf.on && !inc.trip && !inc.hot, `${(inc.trIn * 1000).toFixed(0)} l over, ${((inc.drained - inc.gd) * 1000).toFixed(0)} l of water drained, ${((inc.burned - inc.gb) * 1000).toFixed(1)} l burned`);
  const b = start(g), B = b.s; b.run(10);
  const r2 = follow(b, 'incprep', (q) => {
    q.valve('slInc', 1, 'Sludge pump discharge to the waste oil tank'); q.motor('slp', 'start'); until(q, (z) => z.wst.inc.wo.vol >= 0.6, 1500, 2); q.motor('slp', 'stop'); q.valve('slInc', 0, 'Sludge pump discharge to the waste oil tank');
    until(q, (z) => z.wst.inc.wo.t >= 86 && z.wst.inc.wo.fw >= 0.09, 4000, 5);
    q.incin('start'); until(q, (z) => z.wst.inc.tFur > 660, 1500, 2); q.motor('incp', 'start'); q.run(240);
  });
  T('burned without draining and without the mill pump: the water layer reaches the burner, the flame goes out, recorded against the procedure', r2.viol.length > 0 && B.wst.inc.ph === 'trip' && /water/.test(B.wst.inc.trip) && !!B.al.st['INC-TRIP'].a, B.wst.inc.trip);
}
if (mine()) {
  const g = GUIDE_BY_ID.co2release, sim = start(g), s = sim.s, x = s.fire; sim.run(30);
  T('fire burning in the purifier room and detected, three persons in the engine room, telegraph at STOP not yet answered', x.er > 0.4 && x.zones[0] === 1 && x.in === 3 && !x.used && Math.abs(s.me.rpm) > 50 && !!s.al.st['FIRE-ER'].a);
  const r = follow(sim, 'co2release', (q) => {
    q.fire('evac'); q.telegraph(4); q.run(60);
    q.set('fire.qcv', 1, 'Quick-closing valves tripped'); q.motor('erf1', 'stop'); q.motor('erf2', 'stop'); q.fire('damp'); q.fire('flap');
    until(q, (z) => !!z.fire.muster && Math.abs(z.me.rpm) < 5, 600, 2);
    q.fire('cabinet'); q.fire('pv1'); q.fire('pv2'); until(q, (z) => !!z.fire.used, 120, 1);
    q.motor('efp', 'start'); q.run(20); q.fire('bc'); until(q, (z) => !!z.fire.out, 900, 2); q.run(20);
  }); report(r);
  T('flames out with nobody in the space, oxygen below 15 %, emergency fire pump on the emergency switchboard', !!x.out && !x.er && x.cas === 0 && x.o2 < 15 && x.cco2 > 25 && !!s.m.efp.on && !s.el.bus.live, `oxygen ${x.o2.toFixed(1)} %, CO₂ ${x.cco2.toFixed(1)} %`);
  const b = start(g), B = b.s; b.run(10);
  const r2 = follow(b, 'co2release', (q) => { q.fire('cabinet'); q.fire('pv1'); q.fire('pv2'); q.run(60); });
  T('gas released at once: persons still in the space, recorded against it', r2.viol.length > 0 && B.fire.cas > 0);
}
if (mine()) {
  const g = GUIDE_BY_ID.ervcold, sim = start(g), s = sim.s; sim.run(600);
  T('cold weather: both fans HIGH by hand, the engine room below 8 °C in alarm, air heaters off', s.erv.spd.join() === '1,1' && !s.erv.auto && s.env.tER < 8 && !!s.al.st['ER-TL'].a && !s.erv.htr);
  const r = follow(sim, 'ervcold', (q) => { q.vent('spd2'); q.vent('htr'); until(q, (z) => z.env.tER > 10.2, 7200, 10); q.vent('auto'); q.run(600); }); report(r);
  T('engine room above 10 °C at over-pressure, the heaters on steam', s.env.tER > 10 && s.erv.dp > 0 && s.erv.qHtr > 0, `${s.env.tER.toFixed(1)} °C, ${s.erv.dp.toFixed(0)} Pa`);
  const b = start(g), B = b.s; b.run(10);
  const r2 = follow(b, 'ervcold', (q) => { q.vent('spd1'); q.vent('spd2'); q.run(600); });
  T('both fans at LOW: under-pressure, recorded against the procedure', r2.viol.length > 0 && B.erv.dp < -10);
}
if (mine()) {
  const g = GUIDE_BY_ID.sewport, sim = start(g), s = sim.s, w = s.wst, p = w.stp; sim.run(30);
  T('sewage plant in service and discharging overboard, dosing tank low but not in alarm, nothing in alarm', !!s.v.sewOvbV && !s.v.sewHoldV && p.clTank < 6 && !p.bad && s.al.n === 0);
  const o0 = w.sewOvb, h0 = p.hold;
  const r = follow(sim, 'sewport', (q) => {
    q.sewage('sample'); q.sewage('refill');
    q.valve('sewOvbV', 0, 'Sewage plant overboard discharge valve'); q.valve('sewHoldV', 1, 'Sewage plant discharge to the holding tank');
    q.motor('sewp', 'start'); q.run(2); until(q, (z) => !z.m.sewp.on, 3600, 5); q.run(10);
  }); report(r);
  T('plant pumped down to the lower float switch into the holding tank, nothing overboard', Math.abs(w.sew - 1.2) < 0.05 && p.hold - h0 > 1.0 && w.sewOvb === o0 && p.clTank > 24 && w.sewBad === 0, `${(p.hold - h0).toFixed(2)} m³ to the holding tank`);
  const b = start(g), B = b.s; b.run(10);
  const r2 = follow(b, 'sewport', (q) => { q.sewage('sample'); q.motor('sewb', 'stop'); q.run(600); });
  T('blower stopped during the procedure: recorded against it', r2.viol.length > 0 && !!B.al.st['SEW-AIR'].a);
}
if (mine()) {
  const g = GUIDE_BY_ID.edgweekly, sim = start(g), s = sim.s, e = s.el.edg; sim.run(30);
  T('emergency generator in stand-by with the accumulator of its second starter low, nothing in alarm', e.phase === 'stop' && !!e.auto && e.acc === 135 && e.vb > 27 && s.al.n === 0);
  const r = follow(sim, 'edgweekly', (q) => {
    q.edg('pump'); q.run(32);
    q.edg('test'); until(q, (z) => z.el.esb.src === 'edg', 60, 0.5); until(q, (z) => z.el.edg.tw >= 60.5, 1800, 5);
    q.edg('test'); until(q, (z) => z.el.edg.phase === 'stop', 200, 1); q.run(10);
    q.edg('auto'); q.edg('hstart'); until(q, (z) => !!z.el.edg.ready, 30, 0.5); q.run(20);
    q.edg('stop'); q.run(10); q.edg('pump'); q.run(32); q.edg('pump'); q.run(32); q.edg('auto'); q.run(10);
  }); report(r);
  T('on load within 45 s, warmed up, load given back, started by the second means, left in AUTO with the accumulator full', e.tConn > 5 && e.tConn < 45 && e.starts.length === 2 && e.starts[0].h === 'batt' && e.starts[1].h === 'hyd' && e.acc >= 190 && !!e.auto && e.phase === 'stop' && s.el.esb.src === 'msb' && s.al.n === 0, `${e.tConn.toFixed(1)} s, lowest battery voltage ${e.starts[0].v} V`);
  const b = start(g), B = b.s; b.run(10); const r2 = follow(b, 'edgweekly', (q) => { q.valve('edgFuel', 0, 'Quick-closing valve of the emergency generator fuel tank'); q.edg('test'); q.run(240); });
  T('tested with the fuel valve shut: recorded against the procedure, and the engine dies under load with air in its fuel system', r2.viol.length > 0 && B.el.edg.air === 1 && B.el.edg.phase === 'stop' && !B.el.esb.live, `stopped: ${B.el.edg.trip}`);
}
if (mine()) {
  const g = GUIDE_BY_ID.ctlairtest, sim = start(g), s = sim.s, a = s.air, c = a.ca; sim.run(30);
  const RV1 = 'Isolating valve of No.1 control air reducing valve', RV2 = 'Isolating valve of No.2 control air reducing valve', EM = 'Control air emergency supply valve', DR = 'Control air: low points of the lines drained';
  T('in port in winter: 7 bar from No.1 reducing valve, water in the low points, valves sticking, drier running, no control air alarm', c.rv === 1 && a.pCtl > 6.9 && c.slug > 0.5 && a.dew < c.tLine && !s.al.st['AIR-CTL-L'].a && !s.al.st['AIR-CTL-DEW'].a, `${(c.wet * 1000).toFixed(0)} g of water, line ${c.tLine.toFixed(1)} °C`);
  const e0 = a.pEm;
  const r = follow(sim, 'ctlairtest', (q) => {
    q.set('air.ca.drainReq', 1, DR); q.run(3); q.set('air.ca.drainReq', 1, DR); q.run(3);
    q.valve('caRv1', 0, RV1); until(q, (z) => z.air.ca.rv === 2, 400, 1); q.run(30);
    q.valve('caRv1', 1, RV1); q.run(60);
    q.valve('caEm', 1, EM); q.valve('caRv1', 0, RV1); q.valve('caRv2', 0, RV2); until(q, (z) => z.air.ca.rv === 3, 600, 1); q.run(30);
    q.valve('caRv1', 1, RV1); q.valve('caRv2', 1, RV2); q.valve('caEm', 0, EM); q.run(60);
  }); report(r);
  T('lines drained, stand-by valve and emergency supply seen to take over, station back to normal without an alarm', c.slug < 0.02 && c.drainN === 2 && c.sb > 10 && c.em > 10 && c.rv === 1 && a.pCtl > 6.9 && a.pEm < e0 && !s.al.st['AIR-CTL-L'].a && !s.log.some((e) => /AIR-CTL-L/.test(e.x || '')), `emergency receiver ${e0.toFixed(1)} to ${a.pEm.toFixed(1)} bar`);
  const b = start(g), B = b.s; b.run(10); const r2 = follow(b, 'ctlairtest', (q) => { q.valve('caRv1', 0, RV1); q.valve('caRv2', 0, RV2); q.run(600); });
  T('both reducing valves isolated with nothing else supplying: recorded against the procedure, low pressure alarm', r2.viol.length > 0 && B.air.pCtl < 5.5 && !!B.al.st['AIR-CTL-L'].a, `${B.air.pCtl.toFixed(2)} bar`);
}
if (mine()) {
  const g = GUIDE_BY_ID.owstest, sim = start(g), s = sim.s, o = s.ows; sim.run(30);
  T('separator after an overhaul: empty, new coalescer, fouled cell, pump stopped, nothing in alarm', o.fill === 0 && o.coal === 0 && o.cell === 0.5 && !s.m.owsp.on && s.al.n === 0);
  const r = follow(sim, 'owstest', (q) => {
    q.valve('owsFill', 1, 'Clean water filling valve'); until(q, (z) => z.ows.fill >= 1, 900, 1); q.valve('owsFill', 0, 'Clean water filling valve'); q.run(3);
    q.valve('owsFlush', 1, 'Flushing water valve'); q.run(40);
    q.set('ows.cleanT', 60, '15 ppm alarm: measuring cell opened for cleaning'); q.run(100);
    q.valve('owsFlush', 0, 'Flushing water valve'); q.run(5);
    q.motor('owsp', 'start'); q.run(30); q.set('ows.test', 30, '15 ppm alarm: test'); q.run(40);
    q.valve('owsOvb', 1, 'OWS overboard discharge valve'); until(q, (z) => z.blg.ovb >= 0.32, 1200, 2);
    q.motor('owsp', 'stop'); q.valve('owsOvb', 0, 'OWS overboard discharge valve'); q.run(5);
  }); report(r);
  T('discharged below 15 ppm through a clean coalescer with a clean cell and a tested alarm', s.blg.ovb >= 0.3 && !s.blg.illegal && o.testN === 1 && o.coal < 0.01 && o.cell < 0.01, `${s.blg.ovb.toFixed(2)} m³`);
  const b = start(g), B = b.s; b.run(10); const r2 = follow(b, 'owstest', (q) => { q.motor('owsp', 'start'); q.valve('owsOvb', 1, 'OWS overboard discharge valve'); q.run(1200); });
  T('started empty and unchecked: recorded against the procedure, new coalescer soiled, and the fouled cell keeps the water on board', r2.viol.length > 0 && B.ows.coal > 0.2 && B.blg.ovb < 0.02 && B.ows.st === 1, `coalescer ${(B.ows.coal * 100).toFixed(0)} % loaded, reading ${B.blg.ppm.toFixed(0)} ppm`);
}
if (mine()) {
  const g = GUIDE_BY_ID.efptest, sim = start(g), s = sim.s, x = s.fm; sim.run(600);
  T('emergency fire pump test: ballast draught, the pump stands above the water line and is not primed', suctionLift(s.bal.dA) > 2.5 && x.prime < 0.05 && !s.m.efp.on && x.pDeck < 0.05 && s.al.n === 0, `draught aft ${s.bal.dA.toFixed(1)} m, lift ${suctionLift(s.bal.dA).toFixed(1)} m`);
  let top = 0, lim = null;
  const r = follow(sim, 'efptest', (q) => {
    q.run(5); q.valve('fmIsoEr', 0, 'Isolating valve of the fire main'); q.run(3); q.motor('efp', 'start'); until(q, (z) => z.fm.pDeck > 6 && z.fm.pSuc < -0.1, 120, 1); q.run(5);
    q.set('fm.h.3', 2, 'Fire hoses'); q.run(60); top = x.st[3].p;
    q.set('fm.h.5', 2, 'Fire hoses'); q.run(60); lim = { q: x.qEfp, a: x.npsha, r: x.npshr, cav: x.cav };
    q.set('fm.h.5', 0, 'Fire hoses'); q.run(30); q.set('fm.h.3', 0, 'Fire hoses'); q.run(5); q.motor('efp', 'stop'); q.run(10);
    q.valve('fmIsoEr', 1, 'Isolating valve of the fire main'); q.run(10);
  }); report(r);
  T('two jets at the bridge deck above 2.7 bar; with four hoses the pump was at its suction limit; line-up as found', top > FM.pMin && lim.cav === 1 && Math.abs(lim.a - lim.r) < 0.05 && x.tEfp < 50 && !s.m.efp.on && s.v.fmIsoEr > 0 && x.vol > 1, `bridge deck ${top.toFixed(1)} bar; limit ${lim.q.toFixed(0)} m3/h with NPSH ${lim.a.toFixed(1)} m; ${x.vol.toFixed(1)} m3 used`);
}
if (mine()) {
  const g = GUIDE_BY_ID.combustion, sim = start(g), s = sim.s, c = s.stm.cmb;
  T('combustion check: boiler on residual fuel in AUTO, the air left 12 % short', !!s.fo.blrSel && !!s.stm.brn.auto && c.trim === -0.12 && s.stm.brn.state === 'fire', `O2 ${c.o2.toFixed(1)} % at ${(s.stm.brn.load * 100).toFixed(0)} % firing rate`);
  let seen = null;
  const r = follow(sim, 'combustion', (x) => {
    x.set('stm.brn.auto', 0, 'Burner AUTO'); x.set('stm.brn.manLoad', 1, 'Firing rate'); x.run(90); seen = { o2: c.o2, co: c.co, sm: c.smoke };
    x.set('stm.cmb.trim', 0, 'Air trim'); x.run(60);
    x.set('stm.brn.manLoad', 0.3, 'Firing rate'); x.run(90);
    x.set('stm.brn.auto', 1, 'Burner AUTO'); x.run(120);
  }); report(r);
  T('the short air was seen at full fire; set right: clean flame in AUTO, no alarm of the combustion', seen.o2 < 2.5 && seen.co > 150 && seen.sm > 3 && c.o2 > 3 && c.smoke < 3 && !['BLR-O2-L', 'BLR-SMOKE', 'BLR-UPT-TH', 'BLR-FO-TL'].some((k) => s.al.st[k] && s.al.st[k].a), `full fire as found: O2 ${seen.o2.toFixed(1)} %, CO ${seen.co.toFixed(0)} ppm, smoke ${seen.sm.toFixed(1)}; now O2 ${c.o2.toFixed(1)} %, smoke ${c.smoke.toFixed(1)}`);
}

// ---------------- emergencies ----------------
if (mine()) {
  const g = GUIDE_BY_ID.blackout, sim = start(g), s = sim.s;
  T('black-out situation: switchboard dead, main engine shut down or without its pumps', !s.el.bus.live && s.lo.pIn < 2, `bus ${s.el.bus.live ? 'live' : 'dead'}, LO inlet ${s.lo.pIn.toFixed(2)} bar, emergency switchboard fed from ${s.el.esb.src}`);
  const r = follow(sim, 'blackout', (x) => {
    until(x, (q) => q.el.esb.src === 'edg', 60, 1); x.telegraph(4);
    x.gen(1, 'start'); until(x, (q) => q.el.gen[1].phase === 'run' && q.el.gen[1].v > 0.95, 40, 1); x.gen(1, 'close'); x.run(40);
    x.gen(2, 'start'); until(x, (q) => q.el.gen[2].phase === 'run' && q.el.gen[2].v > 0.95, 40, 1);
    x.set('el.gen.2.mode', 'auto', 'DG3 PMS mode'); x.gen(2, 'sync'); until(x, (q) => q.el.gen[2].cb, 120, 1);
    until(x, (q) => q.lo.pIn > 2 && q.ht.flow > 15 && q.fo.eng.p > 6 && (q.m.sgp1.on || q.m.sgp2.on), 180, 1);
    until(x, (q) => !q.mec.sd, 120, 1); x.telegraph(9); until(x, (q) => q.me.rpm > 30, 300, 1);
    until(x, (q) => q.el.edg.phase === 'stop', 600, 2);
  }); report(r);
  T('power and propulsion restored', s.el.bus.live && s.me.rpm > 30 && s.el.esb.src === 'msb', `${s.el.gen.filter((d) => d.cb).length} generators, ${s.me.rpm.toFixed(0)} r/min`);
}
if (mine()) {
  const g = GUIDE_BY_ID.scavfire, sim = start(g), s = sim.s;
  T('scavenge fire situation: scavenge box of unit 4 hot, engine still running', s.me.cyl[3].tScav > 100 && s.mec.state === 'run', `unit 4: ${s.me.cyl[3].tScav.toFixed(0)} °C, the others ${s.me.cyl[0].tScav.toFixed(0)} °C`);
  const r = follow(sim, 'scavfire', (x) => {
    x.bridge(5); x.telegraph(5); until(x, (q) => Math.abs(q.me.rpm) < 50, 300, 1);
    x.set('me.cyl.3.cut', 1, 'Cyl 4 fuel pump lifted'); until(x, (q) => !q.f.scavfire4, 600, 2);
    until(x, (q) => q.me.cyl[3].tScav < 100, 600, 2); x.set('me.cyl.3.cut', 0, 'Cyl 4 fuel pump restored');
    x.bridge(8); x.telegraph(8); until(x, (q) => q.me.rpm > 82, 900, 2);
  }); report(r);
  // done wrongly: the engine is slowed down but the unit keeps firing
  const bad = start(g); bad.bridge(5); bad.telegraph(5); bad.run(600);
  T('engine slowed down but the unit not cut out: the fire keeps burning', !!bad.s.f.scavfire4 && bad.s.me.cyl[3].tScav > 150, `after ten minutes ${bad.s.me.cyl[3].tScav.toFixed(0)} °C at ${bad.s.me.rpm.toFixed(0)} r/min`);
}

if (mine()) {
  const g = GUIDE_BY_ID.btready, sim = start(g), s = sim.s;
  T('bow thruster: stopped, two sets on line, pitch at zero', !s.m.bt.on && !s.m.btp.on && s.el.gen.filter((x) => x.cb).length === 2 && s.bt.ind === 0);
  const r = follow(sim, 'btready', (x) => {
    x.motor('btp', 'start'); x.run(10); x.motor('bt', 'start'); until(x, (q) => q.bt.ready === 1, 180, 1); x.run(10);
    x.set('bt.cmd', 0.3, 'Bow thruster pitch order'); x.run(10); x.set('bt.cmd', -0.3, 'Bow thruster pitch order'); x.run(15); x.set('bt.cmd', 0, 'Bow thruster pitch order'); x.run(10);
  }); report(r);
  // done wrongly: the motor ordered before the hydraulic pump
  const bad = start(g), why = bad.motor('bt', 'start') || '';
  T('the motor ordered before the hydraulic pump: refused by the start interlock', why === 'hydraulic pump not running' && !bad.s.m.bt.cmd, why);
}

if (mine()) {
  const g = GUIDE_BY_ID.wmtest, sim = start(g), s = sim.s;
  T('local water mist: stand-by pressure, release in MANUAL, pumps stopped', s.wm.p >= 20 && !s.wm.auto && !s.m.wmp.on && !s.m.wmjp.on, `${s.wm.p.toFixed(1)} bar`);
  const r = follow(sim, 'wmtest', (x) => {
    x.set('wm.test', 1, 'Test valve of the pump unit opened'); until(x, (q) => q.m.wmp.on && q.wm.p > 115, 120, 1); x.run(10);
    x.set('wm.test', 0, 'Test valve of the pump unit shut'); x.run(10); x.motor('wmp', 'stop'); x.run(30); x.set('wm.auto', 1, 'Local water mist release AUTOMATIC'); x.run(5);
  }); report(r);
  // done wrongly: the test valve shut and the main pump left running
  const bad = start(g); bad.set('wm.test', 1, 'Test valve opened'); bad.run(60); bad.set('wm.test', 0, 'Test valve shut'); bad.run(600);
  T('main pump left running after the test: it runs on against the unloading valve until it is stopped', !!bad.s.m.wmp.on && bad.s.wm.p > 110, `${bad.s.wm.p.toFixed(0)} bar after ten minutes`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nguided procedures: all checks passed');
process.exit(fails ? 1 : 0);
