// Optional browser end-to-end check (needs Playwright with Chromium: `npm i -D playwright`).
// Starts its own relay, opens every page, looks for script errors and overlapping mimic labels,
// then exercises the classroom functions with an instructor and a trainee station.
//   node tools/e2e.cjs
const { spawn } = require('node:child_process');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); process.exit(0); }

const PORT = 8700 + Math.floor(Math.random() * 200), PIN = '2468', URL = `http://localhost:${PORT}/`;
let fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) fail++; };

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try {
    // ---------------- instructor station: every page ----------------
    const ins = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    const errs = []; ins.on('pageerror', (e) => errs.push(e.message));
    await ins.goto(URL + '#session'); await ins.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    check('trainee station: instructor page locked', await ins.evaluate(() => ers.net.locked()));
    check('wrong PIN rejected', !(await ins.evaluate(() => ers.net.setPin('0000'))));
    check('correct PIN accepted', await ins.evaluate((p) => ers.net.setPin(p), PIN));
    await ins.evaluate(() => ers.ui.loadIC('sea')); await ins.waitForTimeout(700);
    const ids = await ins.evaluate(() => [...document.querySelectorAll('#nav a')].map((a) => a.dataset.id));
    check('navigation built', ids.length >= 25, `${ids.length} pages`);
    for (const id of ids) {
      await ins.evaluate((x) => ers.ui.go(x), id); await ins.waitForTimeout(350);
      const r = await ins.evaluate(() => {
        const host = document.querySelector('#page'), svg = host.querySelector('svg.mimic');
        if (!svg) return { n: host.textContent.length, ovl: [] };
        const ts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => { const b = t.getBoundingClientRect(); return { s: t.textContent.trim(), l: b.left, r: b.right, t: b.top + b.height * 0.2, b: b.bottom - b.height * 0.2 }; }).filter((b) => b.r > b.l);
        const ovl = [];
        for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
          const a = ts[i], c = ts[j];
          if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 2 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 2) ovl.push(`"${a.s}" / "${c.s}"`);
        }
        return { n: ts.length, ovl };
      });
      check(`page ${id}`, r.n > 20 && r.ovl.length === 0, r.ovl.length ? 'overlapping labels: ' + r.ovl.slice(0, 4).join(', ') : '');
    }
    check('no script errors on the instructor station', errs.length === 0, errs.slice(0, 3).join(' | '));

    // ---------------- classroom: instructor -> trainee ----------------
    const tr = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
    const terr = []; tr.on('pageerror', (e) => terr.push(e.message));
    await tr.goto(URL + '#instructor'); await tr.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    await tr.waitForTimeout(800);
    check('trainee sees the unlock prompt, not the malfunction library', (await tr.locator('#lpin').count()) === 1 && (await tr.locator('#lib').count()) === 0);
    const tid = await tr.evaluate(() => ers.net.id);
    const send = (cmd) => ins.evaluate(([to, c]) => ers.net.send([to], c), [tid, cmd]);
    await send({ type: 'scenario', id: 'blackout' }); await tr.waitForTimeout(4500);
    check('exercise started on the trainee station', await tr.evaluate(() => !!(ers.scn.active && ers.scn.active.id === 'blackout')));
    await send({ type: 'fault', id: 'sw_str_low', sev: 0.6 }); await send({ type: 'bridge', i: 6 }); await send({ type: 'speed', x: 10 }); await tr.waitForTimeout(4500);
    check('malfunction, bridge order and speed received', await tr.evaluate(() => ers.sim.s.f.sw_str_low === 0.6 && ers.sim.s.mec.bridgeOrder === 6 && ers.sim.speed === 10));
    await send({ type: 'fault', id: 'lo_leak', sev: 0.5, delay: 600 }); await tr.waitForTimeout(4500);
    check('timed malfunction armed on the trainee station', await tr.evaluate(() => (ers.sim.s.sched || []).some((e) => e.id === 'lo_leak') && !ers.sim.s.f.lo_leak));
    const snap = await ins.evaluate((id) => ers.net.fetchSnapshot(id).then((j) => JSON.parse(j).f, () => null), tid);
    check('instructor can fetch the trainee plant', !!snap && snap.sw_str_low === 0.6);
    const noPin = await tr.evaluate(() => ers.net.send(['all'], { type: 'freeze', on: true }).then(() => 'sent', (e) => e.message));
    check('trainee cannot send commands', noPin !== 'sent', noPin);
    check('no script errors on the trainee station', terr.length === 0, terr.slice(0, 3).join(' | '));
  } catch (e) { check('browser run completed', false, e.message); }
  await browser.close(); srv.kill();
  console.log(fail ? `${fail} check(s) failed` : 'browser checks passed');
  process.exit(fail ? 1 : 0);
})();
