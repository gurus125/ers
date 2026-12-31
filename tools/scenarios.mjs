// Runs every exercise for its full duration with no operator action (baseline: must not crash,
// an idle trainee must not pass) and prints the resulting score and alarm count.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SCENARIOS, ScenarioEngine } from '../js/core/scenarios.js';

const nonFinite = (o) => { const seen = new Set(); const walk = (x) => { if (typeof x === 'number') return !Number.isFinite(x); if (!x || typeof x !== 'object' || seen.has(x)) return false; seen.add(x); for (const k in x) if (walk(x[k])) return true; return false; }; return walk(o); };
let fails = 0;
// SHARD=i/n runs every n-th part only (tools/test-all.mjs spreads a long check over the processor cores)
const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number); let shardK = 0; const mine = () => shardK++ % shardN === shardI;
for (const sc of SCENARIOS) {
  if (!mine()) continue;
  const sim = new Sim(); const eng = new ScenarioEngine(sim);
  sim.restore(readFileSync(new URL(`../ics/${sc.ic}.json`, import.meta.url), 'utf8'));
  eng.start(sc.id);
  const t0 = Date.now();
  sim.run(sc.minutes * 60 + 5);
  const r = eng.score(), s = sim.s, st = s.scn;
  const bad = nonFinite(s);                                     // a NaN or an infinity anywhere in the state (a null is a legitimate value)
  if (bad || r.pct >= 50) fails++;                             // pass mark is 70 %; an idle trainee must stay well below it
  console.log(sc.id.padEnd(10), `idle score ${String(r.pct).padStart(3)} %  done ${Object.keys(st.done).length}/${sc.tasks.length}  alarms ${s.al.n}  rpm ${s.me.rpm.toFixed(0)}  bus ${s.el.bus.live ? 'live' : 'DEAD'}  ${bad ? 'NON-FINITE STATE!' : ''}  (${Date.now() - t0} ms)`);
}
console.log(fails ? `\n${fails} exercise(s) FAILED: an idle trainee scores 50 % or more, or the state is not finite` : '\nno exercise can be passed by doing nothing');
process.exit(fails ? 1 : 0);
