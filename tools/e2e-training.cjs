// Browser check of the training part: a group with trainees, the plan at the stations, an assessment that is left
// early, the sheet of the assessor, the printed record, an own programme, a person taken out of the records.
// Part of tools/e2e.cjs; on its own: node tools/e2e-training.cjs [directory for screenshots]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');

async function training(browser, URL, PIN, check, shots) {
  const errs = [], page = async (name, w = 1600, h = 1000) => {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
    await p.goto(URL + '#training'); await p.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    await p.evaluate((n) => { ers.net.setName(n); ers.net.beat(); }, name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.screenshot({ path: path.join(shots, f + '.png') }); };
  const tab = (p, k) => p.click(`#tabs [data-tabgo="${k}"]`), text = (p, q = '#body') => p.$eval(q, (e) => e.innerText);
  const until = (p, f, a, t = 12000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false);

  // ---- a trainee station without a group: the plan of a programme for self-study, nothing of the instructor
  const st = await page('Desk 1', 1366, 768); await until(st, () => document.querySelector('#self'));
  const lk = await st.evaluate(() => ({ tabs: [...document.querySelectorAll('#tabs button')].map((b) => b.dataset.tabgo).join(), self: document.querySelectorAll('#self option').length, rows: document.querySelectorAll('[data-run]').length }));
  check('training page at a trainee station: the plan and the programmes, no groups and no records', lk.tabs === 'today,prog' && lk.self >= 10 && lk.rows > 0, JSON.stringify(lk));
  await tab(st, 'prog'); const pg = await st.evaluate(() => ({ n: document.querySelectorAll('[data-prog]').length, days: document.querySelectorAll('#body h3').length, edit: !!document.querySelector('[data-copy]') }));
  check('the programmes with their days, competences and checks; only an instructor may copy them', pg.n >= 10 && pg.days >= 5 && !pg.edit && /nothing to remark|A-I\/12/.test(await text(st)), JSON.stringify(pg));
  await tab(st, 'today');

  // ---- the instructor makes a group
  const ins = await page('Instructor'); await ins.evaluate((p) => ers.net.setPin(p), PIN); await ins.evaluate(() => ers.ui.go('training')); await until(ins, () => document.querySelector('#tabs [data-tabgo="group"]'));
  await tab(ins, 'group'); await until(ins, () => document.querySelector('#gsave'));
  await ins.fill('#gt', 'Course <b>7</b>'); await ins.selectOption('#gp', 'boiler'); await ins.fill('#gi', 'Instructor X'); await ins.fill('#ga', 'Assessor Y');
  await ins.fill('#gn', 'Alpha One; SB 1\nBravo Two; SB 2\n<i>Charlie</i>'); await ins.click('#gsave');
  const made = await until(ins, () => document.querySelectorAll('#gone option').length === 3);
  const g0 = await ins.evaluate(() => ({ t: [...document.querySelectorAll('#gone option')].map((o) => o.textContent), act: !!document.querySelector('#body .tag.run'), html: !!document.querySelector('#body [data-grp] i, #body [data-grp] b b') }));
  check('group with three trainees stored; a name is a text, never a part of the page', made && g0.t.join() === 'Alpha One,Bravo Two,i Charlie /i' && g0.act && !g0.html, JSON.stringify(g0));
  await shot(ins, 'group');

  // ---- the station: names of the group, who is sitting here, briefing, assessment
  const got = await until(st, () => document.querySelectorAll('[data-who]').length === 3, null, 15000); check('the names and the plan of the group reach the station', got && /Course b 7/i.test(await text(st)), '');
  await st.evaluate(() => { const l = [...document.querySelectorAll('[data-who]')]; l[0].click(); }); await st.waitForTimeout(150); await st.evaluate(() => { [...document.querySelectorAll('[data-who]')][1].click(); }); await st.waitForTimeout(150);
  const wh = await st.evaluate(() => ers.net.who.w.map((w) => w.name).join()); check('two trainees marked at the station', wh === 'Alpha One,Bravo Two', wh);
  await ins.evaluate(() => ers.ui.go('class')); const cl = await until(ins, () => /Alpha One, Bravo Two/.test((document.querySelector('#tb') || {}).innerText || ''), null, 15000); check('classroom page: who is sitting at the station', cl, ''); await shot(ins, 'classroom'); await ins.evaluate(() => ers.ui.go('training'));
  await st.evaluate(() => { const b = [...document.querySelectorAll('[data-brief]')].pop(); b.click(); }); await st.waitForTimeout(200);
  const br = await st.evaluate(() => { const t = document.querySelector('#body').innerText; return { crit: /OBJECTIVES AND POINTS/i.test(t), pts: document.querySelectorAll('#body td .tbl tr, #body td table tr').length, hints: /FOR THE INSTRUCTOR/i.test(t) }; });
  check('briefing at the station: the situation and the objectives with their points, nothing of the instructor\'s part', br.crit && br.pts > 4 && !br.hints, JSON.stringify(br)); await shot(st, 'briefing');
  // the assessment on the last day of the programme
  for (let i = 0; i < 3; i++) { await st.click('[data-day="1"]'); await st.waitForTimeout(80); }
  const run = await st.evaluate(() => { const r = [...document.querySelectorAll('#body tr')].find((x) => /^Assessment/.test(x.innerText.trim()) && x.querySelector('[data-run]')); if (!r) return ''; r.querySelector('[data-run]').click(); return r.innerText.split('\n')[1] || 'row'; });
  await st.waitForTimeout(150); if (run) await st.click('#cy'); const on = !!run && await until(st, () => ers.scn.assessing() && document.querySelector('#body .tag.stby'), null, 20000);
  const as = await st.evaluate(() => { const o = { page: location.hash, hints: !!document.querySelector('details'), id: ers.scn.active && ers.scn.active.id, prog: ers.sim.s.scn && ers.sim.s.scn.prog }; ers.ui.go('help'); o.help = /Closed during the assessment/i.test(document.querySelector('#page').innerText); ers.ui.go('guide'); o.guide = /Closed during the assessment/i.test(document.querySelector('#page').innerText); ers.ui.replay(); o.replay = ers.rec.replaying; ers.ui.guideStart('power'); o.follow = ers.ui.guide.follow; ers.ui.go('assess'); return o; });
  check('assessment started from the plan: no hints in the page, help, guided procedures and replay closed', on && as.page === '#assess' && !as.hints && as.help && as.guide && !as.replay && !as.follow && as.prog === 'boiler', JSON.stringify(as)); await shot(st, 'assessment');
  await st.evaluate(() => { ers.sim.run(30); }); await st.evaluate(() => ers.ui.loadIC('power'));
  const left = await until(st, () => ers.net.localResults().some((r) => r.mode === 'assess')); const lr = await st.evaluate(() => { const r = ers.net.localResults().filter((x) => x.mode === 'assess'); return { n: r.length, left: r[0] && r[0].left, who: r[0] && (r[0].who || []).map((w) => w.name).join(), act: !!ers.scn.active, shut: /Closed during/.test(document.querySelector('#page').innerText) }; });
  check('another plant loaded during the assessment: ended, recorded for both people and marked as left', left && lr.n === 1 && lr.left === 1 && lr.who === 'Alpha One,Bravo Two' && !lr.act, JSON.stringify(lr));

  // ---- a malfunction is not given away while the exercise runs, neither in the log nor in the report; the debriefing names it
  await st.evaluate(() => { ers.scn.start('blackout'); ers.sim.run(2); ers.sim.fault('ac_leak', 0.4); ers.sim.run(2); ers.ui.go('log'); }); await st.waitForTimeout(400);
  const rep = async () => { const [w] = await Promise.all([st.waitForEvent('popup', { timeout: 10000 }), st.evaluate(() => { const o = window.open; window.open = (...a) => { const w1 = o(...a); w1.print = () => {}; window.open = o; return w1; }; ers.ui.go('assess'); document.querySelector('#prt').click(); })]); await w.waitForTimeout(200); const t = await w.evaluate(() => document.body.innerText); await w.close(); return t; };
  const lg1 = await text(st, '#lg'), rp1 = await rep(); await st.evaluate(() => { ers.sim.log('ACTION watch taken over', 'action'); ers.scn.finish(); ers.sim.run(2); ers.sim.fault('ac_leak', 0); ers.sim.fault('cond_leak', 0.4); ers.ui.go('log'); }); await st.waitForTimeout(400);
  const lg2 = await text(st, '#lg'), rp2 = await rep(); await st.evaluate(() => ers.ui.go('assess')); await st.waitForTimeout(400); const fl = await st.evaluate(() => (document.querySelector('#flt') || {}).innerText || '');
  check('malfunctions stay out of the log and of the report while the exercise runs', !/ac_leak/.test(lg1) && !/ac_leak/.test(rp1) && /still running/.test(rp1) && lg1.length > 20, '');
  check('after its end the log, the report and the page name those of the exercise, not one set later', /Fault ac_leak ON/.test(lg2) && !/cond_leak/.test(lg2) && /Malfunctions of this exercise/i.test(rp2) && /not reported/.test(fl) && !/still running/.test(rp2), fl.replace(/\s+/g, ' ').slice(0, 90));
  const seen = await st.evaluate(async () => (await (await fetch('api/stations')).json()).stations.map((x) => x.summary)); check('a trainee station does not get the scores and the number of malfunctions of the others', seen.length >= 2 && seen.every((x) => !('score' in x) && !('faults' in x)) && seen.some((x) => 'bus' in x), '');
  await st.evaluate(() => { ers.scn.stop(); ers.ui.go('training'); });

  // ---- progress, the sheet of the assessor, the record
  await until(ins, async () => (await ers.net.briefResults()).some((r) => r.mode === 'assess'), null, 15000); await tab(ins, 'progress'); await until(ins, () => [...document.querySelectorAll('[data-cell]')].some((b) => b.textContent.trim().startsWith('…')), null, 15000);
  const cell = await ins.evaluate(() => { const l = [...document.querySelectorAll('[data-cell]')].filter((b) => b.textContent.trim().startsWith('…')); if (l[0]) l[0].click(); return { n: l.length, k: l[0] ? l[0].dataset.cell : '' }; }); await ins.waitForTimeout(200);
  const sh = await ins.evaluate(() => ({ sheet: !!document.querySelector('[data-sheet]'), rem: /left before the end/.test(document.querySelector('#body').innerText), by: (document.querySelector('#sby') || {}).value }));
  check('progress: the assessment waits for the assessor for both trainees; the sheet shows how it ended', cell.n === 2 && sh.sheet && sh.rem && sh.by === 'Assessor Y', JSON.stringify({ cell, sh })); await shot(ins, 'sheet');
  await ins.selectOption('#sdec', 'met'); await ins.selectOption('[data-obs="com"]', '3'); await ins.fill('#srem', 'Clear reports <script>x</script>'); await ins.click('#ssave');
  const dn = await until(ins, () => [...document.querySelectorAll('[data-cell]')].filter((b) => b.textContent.trim().startsWith('✓')).length === 1); check('sheet of the assessor stored: the decision counts for this trainee only', dn, '');
  const att = await ins.evaluate(() => { const b = document.querySelector('[data-att]'); b.click(); return b.dataset.att; }); await until(ins, async () => (await ers.net.training()).groups[0].trainees[0].days[0] === 1);
  const pop = async (q) => { const [w] = await Promise.all([ins.waitForEvent('popup', { timeout: 10000 }), ins.evaluate((x) => { const o = window.open; window.open = (...a) => { const w1 = o(...a); w1.print = () => {}; window.open = o; return w1; }; document.querySelector(x).click(); }, q)]); await w.waitForTimeout(200); const r = await w.evaluate(() => ({ t: document.body.innerText, bad: !!document.querySelector('script'), sheets: document.querySelectorAll('h1').length })); if (shots) await w.screenshot({ path: path.join(shots, 'print' + q.replace(/\W/g, '') + '.png'), fullPage: true }); await w.close(); return r; };
  const rec = await pop('#prec'), all = await pop('#pall');
  check('printed course record: person, attendance, decision, remark as text, "not a certificate"', /Alpha One/.test(rec.t) && /1 of 4/.test(rec.t) && /not a certificate/.test(rec.t) && /Clear reports script x/.test(rec.t) && /objectives met to the satisfaction/.test(rec.t) && !rec.bad, att);
  check('the records of the whole group in one print', all.sheets === 3, `${all.sheets} sheets`);

  // ---- an own programme
  await tab(ins, 'prog'); await ins.click('[data-prog="fresh"]'); await ins.click('[data-copy]'); await until(ins, () => document.querySelector('[data-esave]'));
  await ins.fill('[data-t="title"]', 'Our refresher'); await ins.dispatchEvent('[data-t="title"]', 'change'); await ins.click('[data-newday]'); await ins.selectOption('[data-addsel="1"]', 'exercise:blackout'); await ins.click('[data-add="1"]');
  const ed = await ins.evaluate(() => ({ days: document.querySelectorAll('[data-dday]').length, guid: document.querySelectorAll('[data-f$=":guid"]').length, title: document.querySelector('[data-t="title"]').value })); await shot(ins, 'editor');
  await ins.click('[data-esave]'); const sv = await until(ins, () => [...document.querySelectorAll('[data-prog]')].some((b) => /Our refresher/.test(b.textContent) && /own/.test(b.textContent)));
  check('own programme: copied, a day and an exercise added, stored', ed.days === 2 && ed.title === 'Our refresher' && sv, JSON.stringify(ed));

  // ---- a person taken out
  await tab(ins, 'group'); await until(ins, () => document.querySelector('#gforget')); await ins.selectOption('#gone', { label: 'Alpha One' }); await ins.click('#gforget'); await ins.waitForTimeout(150); await ins.click('#cy');
  await until(ins, () => document.querySelectorAll('#gone option').length === 2); await ins.waitForTimeout(400);
  const fg = await ins.evaluate(async () => { const r = await ers.net.briefResults(), t = await ers.net.training(); return { res: r.filter((x) => x.mode === 'assess').map((x) => (x.who || []).map((w) => w.name).join('|')).join(), sheets: t.sheets.length, left: JSON.stringify([r, t]).includes('Alpha One') }; });
  check('a person taken out: no name left in the results, the group and the sheets; the result stays', !fg.left && fg.sheets === 0 && /Bravo Two/.test(fg.res), JSON.stringify(fg));
  await tab(ins, 'stats'); check('exercises in numbers', /FIRST ATTEMPT/i.test(await text(ins)), '');
  // leave no group behind for the tests that follow
  await ins.evaluate(async () => { const t = await ers.net.training(); t.active = ''; t.groups = []; t.programmes = []; await ers.net.saveTraining(t); });
  check('training part: no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await st.context().close(); await ins.context().close();
}
module.exports = { training };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8500 + Math.floor(Math.random() * 150), PIN = '2468', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), shots = process.argv[2] || ''; let fail = 0;
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', dir], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try { await training(browser, `http://localhost:${PORT}/`, PIN, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, shots); } catch (e) { console.log('FAIL ', e.message); fail++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} FAILED` : 'training pages in the browser: all checks passed'); process.exit(fail ? 1 : 0);
})();
