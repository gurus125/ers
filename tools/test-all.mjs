// The checks of `npm test` spread over the processor cores: every command of the test script, the longest ones in
// parts (SHARD=i/n), a few at a time; one log per command, a summary, exit code 1 when any command fails.
// The functional tests of the class programme are run once: when they all pass, the test programme and the test report are
// written from this run (REPORT=0 leaves the documents alone).
//   node tools/test-all.mjs [workers] [log directory]
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname, workers = Math.max(1, Number(process.argv[2]) || Math.min(cpus().length, 8)), dir = path.resolve(process.argv[3] || path.join(root, 'results/test-all'));
mkdirSync(dir, { recursive: true }); const dnvDir = path.join(dir, 'dnv'); rmSync(dnvDir, { recursive: true, force: true });
const PARTS = { 'tools/scenarios.mjs': 12, 'tools/expert.mjs': 12, 'tools/guided.mjs': 8, 'tools/guideplays.mjs': 6, 'tools/dnv.mjs': 12, 'tools/ms.mjs': 3 };
const cmds = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).scripts.test.split(' && ');
const jobs = cmds.flatMap((cmd, i) => { const n = PARTS[Object.keys(PARTS).find((k) => cmd.includes(k))] || 1; return Array.from({ length: n }, (_, k) => ({ cmd, n, k, name: `${String(i + 1).padStart(2, '0')}-${path.basename(cmd.split(' ')[1], '.mjs')}${/--ship=ms/.test(cmd) ? '-ms' : ''}${n > 1 ? `-${k + 1}of${n}` : ''}` })); });
// The parts of the long checks first, then the others by the time they took in the last run: the short ones fill the gaps at the end.
const TIMES = path.join(root, 'results/test-times.json'), key = (j) => j.name.replace(/^\d+-/, ''); let times = {}; try { times = JSON.parse(readFileSync(TIMES, 'utf8')); } catch (e) { /* the first run */ }
const sec = (j) => times[key(j)] ?? 900; jobs.sort((a, b) => b.n - a.n || sec(b) - sec(a));
const t0 = Date.now(), failed = [], next = { i: 0 }; let done = 0;
const run = (j) => new Promise((resolve) => {
  const out = createWriteStream(path.join(dir, j.name + '.log')), w0 = Date.now(), [exe, ...args] = (j.cmd.includes('tools/dnv.mjs') ? `${j.cmd} --part=${dnvDir}` : j.cmd).split(' ');
  const p = spawn(exe, args, { cwd: root, env: { ...process.env, ...(j.n > 1 ? { SHARD: `${j.k}/${j.n}` } : {}) } });
  p.stdout.pipe(out, { end: false }); p.stderr.pipe(out, { end: false });
  p.on('close', (code) => { out.end(); done++; times[key(j)] = Math.round((Date.now() - w0) / 1000); if (code) failed.push(j.name); console.log(`${code ? 'FAIL' : 'ok  '} ${String(done).padStart(3)}/${jobs.length} ${j.name.padEnd(28)} ${((Date.now() - w0) / 1000).toFixed(0)} s`); resolve(); });
});
await Promise.all(Array.from({ length: workers }, async () => { while (jobs.length > next.i) await run(jobs[next.i++]); }));
if (process.env.REPORT !== '0' && !failed.some((n) => n.includes('-dnv'))) await run({ cmd: `node tools/dnv.mjs --merge=${dnvDir}`, n: 1, k: 0, name: 'dnv-report' });
try { mkdirSync(path.dirname(TIMES), { recursive: true }); writeFileSync(TIMES, JSON.stringify(times, null, 1)); } catch (e) { /* a read-only folder: no order for the next run */ }
console.log(failed.length ? `\n${failed.length} FAILED: ${failed.join(', ')} (logs in ${dir})` : `\nall ${jobs.length} parts passed in ${((Date.now() - t0) / 60000).toFixed(0)} min`);
process.exit(failed.length ? 1 : 0);
