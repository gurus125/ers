// Browser check of the watch drills: started by a trainee and by the instructor, the objectives about the malfunctions closed until
// the end, the debriefing with the measured signs, the solution for the instructor only, the drill in the exercise editor.
// Part of tools/e2e.cjs; on its own: node tools/e2e-drill.cjs [directory for screenshots]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');

async function drills(browser, URL, PIN, check, shots) {
  const errs = [], page = async (name, w = 1600, h = 1000) => {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
    await p.goto(URL + '#session'); await p.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    await p.evaluate((n) => { ers.net.setName(n); ers.net.beat(); }, name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.screenshot({ path: path.join(shots, f + '.png') }); };
  const until = (p, f, a, t = 15000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), text = (p, q) => p.$eval(q, (e) => e.innerText);
  const report = async (p) => { const [w] = await Promise.all([p.waitForEvent('popup', { timeout: 10000 }), p.evaluate(() => { const o = window.open; window.open = (...a) => { const w1 = o(...a); w1.print = () => {}; window.open = o; return w1; }; ers.ui.go('assess'); document.querySelector('#prt').click(); })]); await w.waitForTimeout(200); const t = await w.evaluate(() => document.body.innerText); await w.close(); return t; };

  // ---- a trainee starts a drill from the exercise page
  const st = await page('Watch 1', 1366, 768); await until(st, () => document.querySelector('#wd [data-wd="go"]')); await st.selectOption('#wd [data-wd="level"]', '1');
  const no = await st.evaluate(async () => { const D = await import('./js/core/drill.js'); for (let n = 4711; n < 4911; n++) if (D.drill({ n, level: 1, field: 'any', ic: 'sea' }).tasks.some((k) => k.cond === 'cured')) return n; return 4711; });      // one with something to repair
  await st.fill('#wd [data-wd="n"]', String(no)); await shot(st, 'drill-start');
  await st.click('#wd [data-wd="go"]'); const on = await until(st, () => ers.scn.active && ers.scn.active.def && ers.scn.active.def.drill && document.querySelector('#objs') && document.querySelector('#objs').children.length > 1, null, 25000); await st.waitForTimeout(400);
  const id = await st.evaluate(() => ers.scn.active.def.events[0].id), name = await st.evaluate(() => ers.scn.active.def.tasks[0].text);
  const a = await st.evaluate(() => ({ page: location.hash, objs: document.querySelector('#objs').innerText, score: document.querySelector('#sc').innerText, flt: getComputedStyle(document.querySelector('#fltc')).display, rate: ers.sim.s.mt.rate, t: ers.scn.active.title }));
  check('watch drill started from the exercise page: the visible objectives only, the score at the end', on && a.page === '#assess' && a.t.includes(`No. ${no}, level 1`) && /switchboard/.test(a.objs) && /when the exercise has ended/.test(a.objs) && !/Malfunction \d/.test(a.objs) && !a.objs.includes(name) && /at the end/.test(a.score) && a.flt === 'none' && a.rate === 30, JSON.stringify({ ...a, objs: a.objs.slice(0, 160) })); await shot(st, 'drill-run');
  await st.evaluate(() => ers.sim.run(ers.scn.active.def.events[0].at + 5)); const r1 = await report(st);
  const act = await st.evaluate((i) => !!ers.sim.s.f[i], id); check('the malfunction is there; the report printed meanwhile gives neither its name nor a score', act && !r1.includes(name) && !/Malfunction \d/.test(r1) && /still running/.test(r1) && !/Result[^\n]*%/.test(r1), r1.split('\n').find((l) => /Result/.test(l)) || '');
  await st.evaluate((i) => { ers.scn.report(i); ers.sim.run(2); ers.scn.finish(); ers.ui.go('assess'); }, id); await st.waitForTimeout(500);
  const b = await st.evaluate(() => ({ objs: document.querySelector('#objs').innerText, flt: document.querySelector('#flt').innerText, score: document.querySelector('#sc').innerText })), r2 = await report(st);
  check('after the end: the objectives with the name, the malfunction with its times, what there was to see and the repair', b.objs.includes(name) && /Left alone: /.test(b.flt) && /Repair: /.test(b.flt) && /%/.test(b.score) && r2.includes(name) && /Left alone: /.test(r2), b.flt.replace(/\s+/g, ' ').slice(0, 200)); await shot(st, 'drill-end');

  // ---- the classroom page: closed for the trainee, open for the instructor
  await st.evaluate(() => ers.ui.go('class')); await until(st, () => document.querySelector('#wd [data-wd="show"]')); const shut = await st.evaluate(() => { document.querySelector('#wd [data-wd="show"]').click(); return document.querySelector('#wd [data-wd="sol"]').innerText; });
  const st2 = await page('Watch 2', 1366, 768), ins = await page('Instructor D'); await ins.evaluate((p) => ers.net.setPin(p), PIN); await ins.evaluate(() => ers.ui.go('class')); await until(ins, () => document.querySelectorAll('#tb [data-sel]').length >= 2);
  await ins.selectOption('#wd [data-wd="level"]', '3'); await ins.selectOption('#wd [data-wd="field"]', 'aux'); await ins.fill('#wd [data-wd="n"]', '2024'); await ins.click('#wd [data-wd="show"]'); await ins.waitForTimeout(150);
  const sol = await text(ins, '#wd [data-wd="sol"]'); check('the solution of a drill: closed on a trainee station, on the instructor station with times, signs and repairs', shut === '' && (sol.match(/\d\d:\d\d/g) || []).length >= 3 && /alarm|moves|Limit|→|->/i.test(sol), sol.replace(/\s+/g, ' ').slice(0, 180)); await shot(ins, 'drill-solution');
  await ins.evaluate(() => { for (const s of ers.net.stations) { const c = document.querySelector(`#tb [data-sel="${s.id}"]`); if (c && /^Watch /.test(s.name)) c.click(); } document.querySelector('#wd [data-wd="as"]').checked = true; }); await ins.click('#wd [data-wd="each"]');
  const got = (await Promise.all([st, st2].map((p) => until(p, () => ers.scn.active && ers.scn.active.def && ers.scn.active.def.drill && ers.scn.active.def.drill.level === 3 && ers.scn.assessing(), null, 30000)))).every(Boolean), t2 = await Promise.all([st, st2].map((p) => p.evaluate(() => (ers.scn.active || {}).title || '')));
  check('the instructor gives each station a drill of its own, as an assessment', got && t2[0] !== t2[1] && t2.every((t) => /No\. 202[45], level 3/.test(t)), t2.join(' | '));
  await ins.click('#wd [data-wd="edit"]'); await until(ins, () => /Watch drill No\. 2024/.test((document.querySelector('#list') || {}).innerText || '')); const ed = await ins.evaluate(() => { document.querySelector('#list [data-edit]').click(); return { hid: document.querySelectorAll('[data-f="hid"]:checked').length, rate: (document.querySelector('#rate') || {}).value, sel: [...document.querySelectorAll('[data-t][data-f="v"]')].filter((x) => x.selectedOptions && x.selectedOptions[0]).length }; });
  check('the drill in the exercise editor: closed objectives, malfunctions and the pace of the repair work', ed.hid >= 6 && ed.rate === '30' && ed.sel >= 6, JSON.stringify(ed)); await shot(ins, 'drill-editor');

  // ---- the library of the instructor
  await ins.evaluate(() => ers.ui.go('instructor')); await until(ins, () => document.querySelector('#sgn') && /malfunctions/.test(document.querySelector('#sgn').innerText));
  const num = () => ins.evaluate(() => parseInt(document.querySelector('#sgn').innerText, 10)), n0 = await num(); await ins.selectOption('#sgk', 'trip'); const n1 = await num(); await ins.selectOption('#sgk', 'quiet'); const n2 = await num(); await ins.selectOption('#sgc', 'inport'); const n3 = await num();
  const row = await ins.evaluate(() => { const r = [...document.querySelectorAll('#lib tr')].find((x) => !x.hidden); return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
  check('library of malfunctions with the measured signs, chosen by what there is to see', n0 > 600 && n1 > 20 && n1 < n0 / 2 && n2 > 20 && n2 !== n3 && /In port|port/i.test(row), JSON.stringify({ n0, n1, n2, n3, row: row.slice(0, 160) })); await shot(ins, 'drill-library');
  // ---- the second ship: a drill from the exercise page, its solution, the library with the signs of that ship
  const ms = await page('Watch 3', 1366, 768); await until(ms, () => document.querySelector('#wd [data-wd="go"]')); await ms.selectOption('#wd [data-wd="field"]', 'round'); await ms.selectOption('#wd [data-wd="ic"]', 'mssea');
  const said = () => text(ms, '#wd [data-wd="txt"]'), say1 = await said(); await ms.selectOption('#wd [data-wd="field"]', 'engine'); await ms.selectOption('#wd [data-wd="ic"]', 'msinport'); const say2 = await said(); await ms.selectOption('#wd [data-wd="ic"]', 'mssea'); await ms.selectOption('#wd [data-wd="level"]', '2'); const say3 = await said(); await ms.fill('#wd [data-wd="n"]', '31'); await ms.click('#wd [data-wd="go"]');
  const run = await until(ms, () => ers.scn.active && ers.scn.active.def && ers.scn.active.def.drill && ers.sim.s.ms && document.querySelector('#objs') && document.querySelector('#objs').children.length > 1, null, 25000), m1 = await ms.evaluate(() => ({ t: ers.scn.active.title, objs: document.querySelector('#objs').innerText, ev: ers.scn.active.def.events.map((e) => e.id) }));
  check('a drill on the medium-speed ship: what is not offered is said, the title names the ship, the objective about its propulsion', run && /belongs to the two-stroke ship/.test(say1) && /too little shows itself/.test(say2) && !/takes the whole plant/.test(say3) && /on the medium-speed ship/.test(m1.t) && /at least one main engine/.test(m1.objs) && m1.ev.length === 2, JSON.stringify({ say1, say2, say3, ...m1, objs: m1.objs.slice(0, 120) })); await shot(ms, 'drill-ms-run');
  await ms.evaluate(() => { const E = ers.scn.active.def.events; ers.sim.run(E[1].at + 90); for (const e of E) ers.scn.report(e.id); ers.sim.run(2); ers.scn.finish(); ers.ui.go('assess'); }); await ms.waitForTimeout(500);
  const fl = await text(ms, '#flt'); check('its debriefing: what there was to see on this ship and the repair, nothing about a round', (fl.match(/Left alone: /g) || []).length === 2 && /Repair: /.test(fl) && !/On the round/.test(fl), fl.replace(/\s+/g, ' ').slice(0, 220)); await shot(ms, 'drill-ms-end');
  await ins.evaluate(() => ers.ui.loadIC('mssea')); await until(ins, () => !!ers.sim.s.ms, null, 25000); await ins.evaluate(() => { ers.ui.go('log'); ers.ui.go('instructor'); }); await until(ins, () => document.querySelector('#sgn') && /malfunctions/.test(document.querySelector('#sgn').innerText));
  const lib = await ins.evaluate(() => ({ n: parseInt(document.querySelector('#sgn').innerText, 10), c: [...document.querySelectorAll('#sgc option')].map((o) => o.value).join(), walk: !!document.querySelector('#sgk [value="walk"]'), t: document.querySelector('#lib').textContent })), own = (await ins.selectOption('#sgk', 'trip'), await num()), data = await ins.evaluate(async () => { const { signs } = await import('./js/core/signs.js'), { faultsOn } = await import('./js/core/faults.js'); return faultsOn(ers.sim.s).filter((f) => { const g = (signs(f.id) || {}).mssea; return g && (g.sld || g.sd || g.bo); }).length; });
  check('the library on the medium-speed ship: its malfunctions with the signs measured there', lib.n > 500 && lib.c === 'mssea,msinport' && !lib.walk && /ME1: /.test(lib.t) && !/On the round/.test(lib.t) && own > 0 && own === data, JSON.stringify({ n: lib.n, c: lib.c, walk: lib.walk, own, data })); await shot(ins, 'drill-ms-library');
  check('watch drills: no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  for (const p of [st, st2, ms, ins]) await p.context().close();
}
module.exports = { drills };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8650 + Math.floor(Math.random() * 150), PIN = '2468', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), shots = process.argv[2] || ''; let fail = 0;
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', dir], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try { await drills(browser, `http://localhost:${PORT}/`, PIN, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, shots); } catch (e) { console.log('FAIL ', e.message); fail++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} FAILED` : 'watch drills in the browser: all checks passed'); process.exit(fail ? 1 : 0);
})();
