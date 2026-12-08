// Guided procedures: every step can be evaluated on every initial condition, names an existing page,
// is not met before the procedure starts where it should not be, and is met when the procedure has
// been carried out by the scripted watch-keeper with the normal operator commands.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { STAGES, until } from '../js/core/procedures.js';
import { GUIDES, GUIDE_BY_ID, guideProgress } from '../js/core/guided.js';
import { TELEGRAPH } from '../js/core/plant.js';

const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(86)} ${info}`); };
const fresh = (ic) => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
const pages = [...readFileSync(new URL('../js/ui/pages.js', import.meta.url), 'utf8').matchAll(/^\s*P\('(\w+)'/gm)].map((m) => m[1]);

// ---------------- definitions ----------------
{
  const steps = GUIDES.flatMap((g) => g.steps.map((x) => [g, x]));
  T(`${GUIDES.length} procedures with ${steps.length} steps; identifiers unique`, GUIDES.length >= 7 && new Set(GUIDES.map((g) => g.id)).size === GUIDES.length, GUIDES.map((g) => `${g.id} ${g.steps.length}`).join(', '));
  T('every step names a page of the simulator', steps.every(([, x]) => pages.includes(x.page)), steps.filter(([, x]) => !pages.includes(x.page)).map(([g, x]) => g.id + ':' + x.page).join(' '));
  T('every procedure has an introduction and at least five steps to carry out', GUIDES.every((g) => g.intro.length > 80 && g.steps.filter((x) => !x.keep).length >= 5));
  let bad = '';
  for (const ic of ['cold', 'power', 'inport', 'standby', 'sea']) { const s = fresh(ic).s; for (const [g, x] of steps) { try { const r = x.done(s); if (r !== true && r !== false && r !== 0 && r !== 1) bad += ` ${ic}/${g.id}: "${x.text.slice(0, 30)}" gives ${String(r)}`; } catch (e) { bad += ` ${ic}/${g.id}: "${x.text.slice(0, 30)}" throws ${e.message}`; } } }
  T('every step can be evaluated on every initial condition and gives yes or no', !bad, bad.slice(0, 400));
  for (const g of GUIDES) {
    const p = guideProgress(g, fresh(g.ic).s, []);
    T(`"${g.id}" on its initial condition: work left to do, conditions to hold are met`, !p.complete && p.next >= 0 && !p.st.includes('viol'), `${p.n} of ${p.total} met at the start, next: step ${p.next + 1}`);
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
  look(); sim.hooks.push(hook);
  script(sim);
  sim.hooks.splice(sim.hooks.indexOf(hook), 1);
  const p = look();
  return { p, order, viol: [...viol], g };
}
const report = (r) => T(`"${r.g.id}": all ${r.p.total} steps met, conditions held`, r.p.complete && r.viol.length === 0 && !r.p.st.includes('lost'), r.p.complete ? `order ${r.order.join(' ')}` : `open: ${r.p.st.map((x, i) => (x === 'next' || x === 'todo' || x === 'lost' ? i + 1 : '')).filter(Boolean).join(' ')}${r.viol.length ? ' violated: ' + r.viol.join(' ') : ''}`);
{
  const sim = new Sim(); sim.run(5);
  report(follow(sim, 'power', (x) => STAGES.power(x)));
  // the two procedures after power are followed one after the other, as the watch-keeper does them
  const a = follow(sim, 'steam', (x) => { STAGES.steam(x); until(x, (s) => s.stm.p > 6.05 && s.fo.pur.some((p) => p.ok === 1 && p.tFeed > 90), 7200, 5); }); report(a);
  report(follow(sim, 'aux', (x) => STAGES.auxiliaries(x)));
  report(follow(sim, 'standby', (x) => STAGES.standby(x)));
  report(follow(sim, 'departure', (x) => STAGES.sea(x)));
  T('plant at sea after the five procedures, without an alarm', sim.s.me.rpm > 105 && sim.s.al.n === 0, `${sim.s.me.rpm.toFixed(0)} r/min, ${sim.s.al.n} alarms`);
}
{
  const sim = fresh('sea');
  report(follow(sim, 'arrival', (x) => {
    x.set('el.pms.minGens', 2, 'PMS minimum generators'); x.motor('sgp2', 'start'); x.run(240);
    for (const i of [8, 7, 6, 5, 4]) { x.bridge(i); x.run(6); x.telegraph(i); until(x, (s) => Math.abs(Math.abs(s.me.rpm) - TELEGRAPH[i].rpm) < 3, 1800, 5); x.run(60); }
    until(x, (s) => s.mec.state === 'stop' && Math.abs(s.me.rpm) < 2, 600, 5);
    x.valve('meStartV', 0); x.valve('meCtlAir', 0); x.set('mec.tgEngaged', 1, 'Turning gear engaged');
    x.set('stm.brn.auto', 1, 'Burner AUTO'); x.set('stm.brn.sw', 1, 'Burner ON'); until(x, (s) => s.stm.p > 5, 3600, 5); x.run(30);
  }));
}
{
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

console.log(fails ? `\n${fails} check(s) failed` : '\nguided procedures: all checks passed');
process.exit(fails ? 1 : 0);
