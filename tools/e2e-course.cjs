// Browser check of the course of the exercise: what a trainee sees while the exercise runs and after it, pointer, moment, zoom and
// keys on the figure, the way into the replay and back, notes, paper, the closed page of an assessment, a further window of the same
// plant, and the course an instructor opens from the results of the class. Part of tools/e2e.cjs; on its own: node tools/e2e-course.cjs [directory for screenshots]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');

async function courses(browser, URL, PIN, check, shots) {
  const errs = [], page = async (name, w = 1500, h = 1000) => {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
    await p.goto(URL + '#session'); await p.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 20000 }); await p.evaluate((n) => { ers.net.setName(n); ers.net.beat(); }, name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.screenshot({ path: path.join(shots, f + '.png') }); }, until = (p, f, a, t = 20000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), text = (p, q) => p.$eval(q, (e) => e.innerText), lanes = (p) => p.$eval('#cfSvg svg', (e) => [...e.querySelectorAll('text[font-weight="600"]')].map((x) => x.textContent));
  const spot = async (p, f, y) => { const b = await p.locator('#cfSvg').boundingBox(), g = Math.min(216, Math.round(b.width * 0.27)); await p.mouse.move(b.x + g + (b.width - g - 12) * f, b.y + y, { steps: 3 }); await p.waitForTimeout(80); };
  const T = await page('Trainee K', 1366, 900);

  // ---- while the exercise runs
  await T.evaluate(async () => { await ers.ui.loadIC('sea'); ers.net.setWho([{ id: 'k1', name: 'Kim Course' }]); });
  await T.evaluate(async () => {
    const { drill } = await import('./js/core/drill.js'), { sim, scn } = ers; scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 })); sim.frozen = true; const run = (n) => { for (let k = 0; k < n * 20; k++) sim.step(); }; window.run4 = run;
    run(200); sim.telegraph(7); sim.motor('swp2', 'start'); run(60); sim.fault('sc_lop1', 1); run(45); sim.ack(); run(50); sim.bridge(5); sim.telegraph(5); run(60); ers.ui.go('debrief');
  });
  await T.waitForSelector('#cfSvg svg'); const l0 = await lanes(T), h0 = await text(T, '#cfl'), n0 = await T.$eval('#cfNew', (e) => e.hidden), a0 = await T.$eval('#cfAnsC', (e) => e.hidden);
  check('the course while the exercise runs: alarms, actions and curves, but no malfunction', /still running/.test(h0) && /malfunctions are shown when/.test(h0) && l0.includes('Alarms') && l0.includes('Actions of the watch') && !l0.includes('Malfunctions') && a0 && n0 && (await T.$$eval('#cfSvg path[stroke-linejoin]', (e) => e.length)) === 4, `${l0.join(', ')}`);
  await T.evaluate(() => { window.run4(60); }); const grown = await until(T, () => /^.* · 7:5\d/.test(document.querySelector('#cfl').textContent)); check('the figure follows the running exercise', grown, (await text(T, '#cfl')).slice(0, 60));

  // ---- after the end
  await T.evaluate(() => { const { sim, scn } = ers; sim.fault('dg_trip1', 1); window.run4(60); sim.ack(); scn.report('dg_trip1'); window.run4(240); scn.finish(); }); const end = await until(T, () => /ended with/.test(document.querySelector('#cfl').textContent)); const l1 = await lanes(T);
  check('after the end: the malfunctions with what followed them, and the objectives', end && l1.includes('Malfunctions') && /DG1: engine shut-down/.test(await text(T, '#cfAns')) && /after 1:00/.test(await text(T, '#cfAns')) && l1.includes('Objectives') === true && /Alarms raised/.test(await text(T, '#cfNum')), (await text(T, '#cfNum')).replace(/\s+/g, ' ').slice(0, 120)); await shot(T, 'course-ended');
  await spot(T, 0.5, 250); const tip = await text(T, '.cf-tip'), y1 = 420; await spot(T, 0.5, y1); await T.mouse.down(); await T.mouse.up(); const pin = await text(T, '#cfPin'), rep = await text(T, '#cfRep');
  check('the values under the pointer; a click marks the moment', /\d+:\d\d · \d\d:\d\d:\d\d/.test(tip) && /(kW|bar|°C|rpm|Hz)/.test(tip) && /^Moment 6:\d\d/.test(pin) && rep === 'REPLAY FROM ' + pin.split(' ')[1], `${tip.replace(/\s+/g, ' ').slice(0, 90)} | ${pin} | ${rep}`);
  const ticks = () => T.$$eval('#cfSvg svg > text[text-anchor="middle"]', (l) => l.map((x) => x.textContent).filter((x) => /min|:/.test(x))[0]), t0 = await ticks(); await spot(T, 0.3, 300); await T.mouse.down(); await spot(T, 0.6, 320); await T.mouse.up(); await T.waitForTimeout(150); const t1 = await ticks(); await shot(T, 'course-part');
  await T.focus('#cfFig'); await T.keyboard.press('ArrowRight'); await T.keyboard.press('ArrowRight'); const byKey = await T.$eval('.cf-tip', (e) => !e.hidden); await T.keyboard.press('Home'); await T.waitForTimeout(100); const t2 = await ticks();
  check('dragging shows a part, the keys move the line and bring the whole back', t0 !== t1 && byKey && t2 === t0, `${t0} > ${t1} > ${t2}`);
  await T.selectOption('select[data-c="0"]', { label: 'JCW outlet [°C]' }); const l2 = await lanes(T); await T.click('#cfAuto'); const l3 = await lanes(T); check('another curve is chosen, and the choice of the program brought back', l2.includes('JCW outlet') && !l3.includes('JCW outlet'), l3.slice(-4).join(', '));

  // ---- into the replay and back
  const sec = await T.evaluate(() => { const [m, s] = document.querySelector('#cfRep').textContent.split(' ').pop().split(':').map(Number); return m * 60 + s; }); await T.click('#cfRep'); await until(T, () => ers.rec.replaying && ers.rec.goal === null && document.querySelector('#cfSvg svg')); const pos = await T.evaluate(() => ers.sim.s.t - ers.rec.final().s.scn.t0), all = await text(T, '#cfl'), mark = await T.$eval('.cf-now', (e) => !e.hidden);
  await T.evaluate(() => { ers.ui.go('ecr'); }); const there = await T.evaluate(() => ers.sim.s.mec.bridgeOrder); await T.evaluate(() => { ers.ui.go('debrief'); }); await shot(T, 'course-replay'); await T.click('#rpExit'); await T.waitForTimeout(200);
  check('the replay opens at the moment that was marked; the course stays whole; back to the end', Math.abs(pos - sec) < 1.1 && /ended with/.test(all) && mark && there === 5 && await T.evaluate(() => !ers.rec.replaying && !!ers.sim.s.scn.ended), `marked ${sec}, shown ${pos.toFixed(1)}, telegraph ${there}`);

  // ---- notes, paper
  const own = await T.evaluate(() => { document.querySelector('#cfNew').hidden = false; ers.rec.note('NOTE   [0:03:20] Who \u003cb\u003eanswered\u003c/b\u003e?'); return true; }); const noted = own && await until(T, () => /Who <b>answered<\/b>\?/.test(document.querySelector('#cfNotes').innerText));
  const paper = async (p, q) => { const [w] = await Promise.all([p.waitForEvent('popup', { timeout: 10000 }), p.evaluate((sel) => { const o = window.open; window.open = (...a) => { const w1 = o(...a); w1.print = () => {}; window.open = o; return w1; }; document.querySelector(sel).click(); }, q)]); await w.waitForTimeout(200); const r = await w.evaluate(() => ({ t: document.body.innerText, svg: document.querySelectorAll('svg').length })); await w.close(); return r; };
  const pr = await paper(T, '#cfPrt'); await T.evaluate(() => ers.ui.go('assess')); const rp = await paper(T, '#prt'); check('a note stands in the course as words; the course on paper and in the debriefing report', noted && pr.svg === 1 && /What followed the malfunctions/.test(pr.t) && /Who <b>answered<\/b>\?/.test(pr.t) && rp.svg === 1 && /Course of the exercise/.test(rp.t) && /Event record/.test(rp.t), pr.t.replace(/\s+/g, ' ').slice(0, 100));

  // ---- a further window of the same plant
  const [W] = await Promise.all([T.context().waitForEvent('page'), T.evaluate(() => ers.link.openScreen('debrief'))]); W.on('pageerror', (e) => errs.push('window: ' + e.message)); const wl = await until(W, () => window.ers && ers.link.synced && document.querySelector('#cfSvg svg') && /ended.*curves begin where/.test(document.querySelector('#cfl').textContent)); const w1 = wl ? await lanes(W) : [];
  check('a further window shows the same lanes, and says from when it has curves', wl && w1.includes('Malfunctions') && await W.$eval('#cfRep', (e) => e.hidden) && /curves begin where/.test(await text(W, '#cfl')), `${w1.slice(0, 3).join(', ')} ... ${(await text(W, '#cfl')).slice(-60)} ${await W.$eval('#cfRep', (e) => e.hidden)} ${await W.evaluate(() => ers.rec.track.t.slice(0, 3).join() + ' of ' + ers.rec.track.t.length + ', t0 ' + ers.sim.s.scn.t0)}`); await W.close();

  // ---- the instructor opens it from the results
  const I = await page('Instructor K'); await I.evaluate((p) => ers.net.setPin(p), PIN); await I.evaluate(() => ers.ui.go('class')); const btn = await until(I, () => [...document.querySelectorAll('#res tr')].some((r) => /Kim Course/.test(r.textContent) && r.querySelector('[data-course]')), null, 30000);
  const cell = btn ? await I.evaluate(() => [...document.querySelectorAll('#res tr')].find((r) => /Kim Course/.test(r.textContent)).children[5].textContent) : '';
  if (btn) await I.evaluate(() => [...document.querySelectorAll('#res tr')].find((r) => /Kim Course/.test(r.textContent)).querySelector('[data-course]').click()); const kept = btn && await until(I, () => document.querySelector('#cfl') && /Kim Course/.test(document.querySelector('#cfl').textContent)); const l4 = kept ? await lanes(I) : [], num = (t) => (/raised\s+(\d+)/.exec(t) || [])[1]; await shot(I, 'course-kept');
  check('the course kept with the result: opened by the instructor, the same alarms and malfunctions', kept && l4.includes('Malfunctions') && num(await text(I, '#cfNum')) === num(pr.t) && (await I.$$eval('#cfSvg path[stroke-linejoin]', (e) => e.length)) === 4, kept ? `${(await text(I, '#cfl')).slice(0, 110)}; ${num(pr.t)} alarms` : 'not found');
  check('the list of results names the number of alarms and the time until they were acknowledged', new RegExp(`^${num(pr.t)}, \\d+ s$`).test(cell), cell);
  await I.click('#cfBack'); check('and back to the own plant', /Free practice/.test(await text(I, '#cfl')) && await I.$eval('#cfBack', (e) => e.hidden));
  await I.evaluate(() => { ers.ui.go('instructor'); }); await I.fill('#ntx', 'Ask for the first action'); await I.click('#nadd'); await I.evaluate(() => ers.ui.go('debrief')); check('a note from the instructor station', /Ask for the first action/.test(await text(I, '#cfNotes')));

  // ---- closed during an assessment
  await T.evaluate(async () => { ers.sim.frozen = false; await ers.ui.loadIC('sea'); ers.scn.start('arrival', { mode: 'assess' }); ers.ui.go('debrief'); }); const shut = await text(T, '.hpage'); await T.evaluate(() => { ers.scn.finish(); ers.ui.go('debrief'); }); const openAgain = await until(T, () => !!document.querySelector('#cfSvg svg')); check('closed while an assessment runs, open after it', /Closed during the assessment/.test(shut) && openAgain, shut.slice(0, 60).replace(/\s+/g, ' '));
  check('course of the exercise: no script errors', errs.length === 0, errs.slice(0, 3).join(' | ')); for (const p of [T, I]) await p.context().close();
}
module.exports = { courses };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8800 + Math.floor(Math.random() * 150), PIN = '2468', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), shots = process.argv[2] || ''; let fail = 0; if (shots) fs.mkdirSync(shots, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', dir], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try { await courses(browser, `http://localhost:${PORT}/`, PIN, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, shots); } catch (e) { console.log('FAIL ', e.stack.split('\n').slice(0, 4).join(' ')); fail++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} FAILED` : 'course of the exercise in the browser: all checks passed'); process.exit(fail ? 1 : 0);
})();
