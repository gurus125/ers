// Browser check of the recordings at the desk of the instructor: the recording of a finished exercise arrives by itself, is replayed
// in place of the own plant and gives it back, from the results, from the records and from a moment of the course; the exercise goes on
// from a replay position; a look back at a station that is still working; files; and words from outside that try to become a part of the page.
// Part of tools/e2e.cjs; on its own: node tools/e2e-recording.cjs [directory for screenshots]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), zlib = require('node:zlib');

async function recordings(browser, URL, PIN, check, shots) {
  const errs = [], page = async (name, w = 1500, h = 1000) => {
    const p = await (await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
    await p.goto(URL + '#session'); await p.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 20000 }); await p.evaluate((n) => { ers.net.setName(n); ers.net.beat(); }, name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.evaluate(() => document.querySelectorAll('#toast > div').forEach((e) => e.remove())), await p.screenshot({ path: path.join(shots, f + '.png') }); }, until = (p, f, a, t = 20000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), text = (p, q) => p.$eval(q, (e) => e.innerText);
  const plant = (p) => p.evaluate(() => { const { log, ...s } = ers.sim.s; return JSON.stringify([s, log]); }), still = (p) => until(p, () => ers.rec.goal === null);
  const row = (p, name) => p.evaluate((n) => [...document.querySelectorAll('#res tr')].some((r) => r.textContent.includes(n) && r.querySelector('[data-rec]')), name);

  // ---- an exercise at the station of a trainee
  const T = await page('Station R'), I = await page('Desk R'); await I.evaluate((p) => ers.net.setPin(p), PIN);
  await T.evaluate(async () => {
    await ers.ui.loadIC('sea'); ers.net.setWho([{ id: 'r1', name: 'Robin Replay' }]); const { drill } = await import('./js/core/drill.js'), { sim, scn } = ers; sim.frozen = true; scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 }));
    const run = window.run4 = (n) => { for (let k = 0; k < n * 20; k++) sim.step(); }; window.at = {};
    run(120); sim.telegraph(7); sim.motor('swp2', 'start'); run(95); sim.fault('sc_lop1', 1); run(45); sim.ack(); run(50); sim.bridge(5); sim.telegraph(5); run(200); const { log, ...s } = sim.s; window.at = { t: s.t, x: JSON.stringify([s, log]) }; run(240); scn.report('sc_lop1'); run(30); scn.finish();
  });
  const end = await plant(T), mid = await T.evaluate(() => window.at);
  await I.evaluate(async () => { await ers.ui.loadIC('inport'); ers.sim.frozen = true; for (let k = 0; k < 600; k++) ers.sim.step(); ers.sim.motor('swp2', 'start'); for (let k = 0; k < 600; k++) ers.sim.step(); ers.ui.go('class'); }); const mine = await plant(I);
  const came = await until(I, () => [...document.querySelectorAll('#res tr')].some((r) => /Robin Replay/.test(r.textContent) && r.querySelector('[data-rec]')), null, 30000); await shot(I, 'rec-results');
  check('the recording of the finished exercise arrives at the desk by itself', came && await row(I, 'Robin Replay'));
  if (!came) { check('recordings: stopped here', false, errs.join(' | ')); return; }
  const press = (p, sel) => p.evaluate((q) => [...document.querySelectorAll('#res tr')].find((r) => /Robin Replay/.test(r.textContent)).querySelector(q).click(), sel);
  await press(I, '[data-rec]'); const open = await until(I, () => ers.rec.replaying && !document.querySelector('#replay').hidden), who = await text(I, '#rpWho');
  const same = await I.evaluate((e) => { const f = ers.rec.final(), { log, ...s } = f.s; return JSON.stringify([s, f.log]) === e; }, end);
  check('it opens in place of the own plant and says whose it is: the same plant at the end, value by value, and the same event log', open && same && /Robin Replay/.test(who) && await I.evaluate(() => ers.sim.s.t < 1 || ers.rec.place === ers.rec.t0), who);

  // ---- the slider: a stored state while it is moved, the exact place when it is let go
  const f = await I.evaluate((t) => (1000 * (t - ers.rec.t0)) / ers.rec.duration, mid.t), slide = (v, ev) => I.evaluate(([x, n]) => { const e = document.querySelector('#rpPos'); e.value = x; for (const k of n) e.dispatchEvent(new Event(k, { bubbles: true })); return [ers.sim.s.t - ers.rec.t0, ers.rec.goal, document.querySelector('#rpTime').textContent]; }, [v, ev]);
  const d1 = await slide(Math.round(f), ['input']); await I.waitForTimeout(250); const lab = await text(I, '#rpTime'), stays = await I.evaluate(() => ers.sim.s.t - ers.rec.t0); await slide(Math.round(f), ['input', 'change']); await still(I); const d2 = await I.evaluate(() => ers.sim.s.t - ers.rec.t0), want = (Math.round(f) / 1000) * await I.evaluate(() => ers.rec.duration);
  check('the slider shows a stored state while it is moved and computes the place when it is let go', d1[0] <= want && want - d1[0] < 61 && stays === d1[0] && Math.abs(d2 - want) < 0.06 && lab.startsWith([want / 3600, (want % 3600) / 60, want % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':')), `wanted ${want.toFixed(1)}, moved ${d1[0].toFixed(1)}, let go ${d2.toFixed(1)}, label ${lab}`);
  await I.evaluate((t) => ers.rec.go(t), mid.t); await still(I); check('in between the plant is the one the trainee had, value by value, with its event log', await plant(I) === mid.x); await I.evaluate(() => ers.ui.go('ecr')); await I.waitForTimeout(300); await shot(I, 'rec-replay');
  check('commands are refused, the plant belongs to the recording', await I.evaluate(() => ers.sim.motor('swp1', 'stop')) === 'replay: plant is read-only');
  await I.click('#rpExit'); await I.waitForTimeout(150); check('left: the own plant is back as it was', await plant(I) === mine && await I.evaluate(() => !ers.rec.replaying && document.querySelector('#replay').hidden && ers.rec.home === null));

  // ---- from a moment of the course, and back to the course
  await I.evaluate(() => ers.ui.go('class')); await until(I, () => [...document.querySelectorAll('#res tr')].some((r) => /Robin Replay/.test(r.textContent) && r.querySelector('[data-course]'))); await press(I, '[data-course]'); await until(I, () => document.querySelector('#cfSvg svg') && /Robin Replay/.test(document.querySelector('#cfl').textContent));
  const b = await I.locator('#cfSvg').boundingBox(), g = Math.min(216, Math.round(b.width * 0.27)); await I.mouse.click(b.x + g + (b.width - g - 12) * 0.5, b.y + 320); const rep = await text(I, '#cfRep'), sec = rep.split(' ').pop().split(':').map(Number).reduce((a, x) => a * 60 + x, 0);
  await I.click('#cfRep'); await until(I, () => ers.rec.replaying); await still(I); await I.waitForTimeout(300); const p1 = await I.evaluate(() => ers.sim.s.t - ers.rec.final().s.scn.t0), h1 = await text(I, '#cfl'), pin1 = await text(I, '#cfPin'); await shot(I, 'rec-course');
  check('the replay from a marked moment of the kept course; the mark stays', /^REPLAY FROM \d+:\d\d$/.test(rep) && Math.abs(p1 - sec) < 1.1 && /ended with/.test(h1) && pin1.includes(rep.split(' ').pop()), `${rep}, shown ${p1.toFixed(1)} s, ${pin1}`);
  await I.click('#rpExit'); await I.waitForTimeout(200); check('left: the kept course is here again, the own plant behind it', /Robin Replay/.test(await text(I, '#cfl')) && await plant(I) === mine && !await I.$eval('#cfBack', (e) => e.hidden)); await I.click('#cfBack');

  // ---- a look back at a station that is working
  await T.evaluate(async () => { await ers.ui.loadIC('sea'); ers.scn.start('arrival'); ers.sim.frozen = true; window.run4(100); ers.sim.telegraph(7); window.run4(60); ers.ui.go('ecr'); }); const t0 = await plant(T);
  await I.evaluate(() => ers.ui.go('class')); await until(I, () => [...document.querySelectorAll('#tb tr')].some((r) => /Station R/.test(r.textContent) && r.querySelector('[data-back]'))); await shot(I, 'rec-stations'); await I.evaluate(() => [...document.querySelectorAll('#tb tr')].find((r) => /Station R/.test(r.textContent)).querySelector('[data-back]').click());
  const back = await until(I, () => ers.rec.replaying && !document.querySelector('#replay').hidden, null, 30000), lb = back ? await I.evaluate(() => { const { log, ...s } = ers.rec.final().s; return [JSON.stringify([s, ers.rec.final().log]), document.querySelector('#rpWho').textContent, ers.sim.s.scn.ended || 0]; }) : ['', '', 1];
  check('a look back at a station that is still working: everything until now, and the station is not disturbed', back && lb[0] === t0 && /^Station R · until now$/.test(lb[1]) && !lb[2] && await plant(T) === t0 && await T.evaluate(() => !ers.rec.replaying), lb[1]);

  // ---- the exercise goes on from a replay position, at the desk
  const n0 = await I.evaluate(() => ers.net.localResults().length); await I.evaluate(() => ers.rec.go(ers.rec.t0 + 90)); await still(I); await I.click('#rpResume'); const ask = await text(I, '#pop'); await I.click('#cy'); await I.waitForTimeout(150); const on = await I.evaluate(() => { const r = [!ers.rec.replaying, ers.sim.s.t - ers.sim.s.scn.t0, ers.sim.s.scn.copy, ers.rec.home]; for (let k = 0; k < 200; k++) ers.sim.step(); ers.scn.finish(); return [...r, ers.sim.s.scn.ended > 0]; }); await I.waitForTimeout(400);
  check('the exercise goes on from a replay position at the desk; what comes of it is no result of the class', /is given up/.test(ask) && on[0] && Math.abs(on[1] - 90) < 0.1 && on[2] === 1 && on[3] === null && on[4] && await I.evaluate(() => ers.net.localResults().length) === n0, `${on.slice(0, 2)}`);

  // ---- files: compressed, as plain text, damaged, and with words that want to be a part of the page
  await T.evaluate(() => { ers.ui.replay(); }); const [dl] = await Promise.all([T.waitForEvent('download'), T.click('#rpSave')]), file = path.join(os.tmpdir(), `ers-rec-${process.pid}.json.gz`); await dl.saveAs(file); const raw = fs.readFileSync(file), o = JSON.parse(zlib.gunzipSync(raw).toString());
  check('SAVE writes a compressed file', /\.json\.gz$/.test(dl.suggestedFilename()) && raw[0] === 0x1f && o.kind === 'ers-recording' && o.meta.station === 'Station R', `${(raw.length / 1e3).toFixed(0)} kB`); await T.click('#rpExit');
  await I.evaluate(async () => { await ers.ui.loadIC('sea'); ers.sim.frozen = true; for (let k = 0; k < 400; k++) ers.sim.step(); ers.ui.replay(); }); const give = (name, buf) => I.setInputFiles('#rpFile', { name, mimeType: 'application/octet-stream', buffer: buf });
  await give('a.json.gz', raw); const z1 = await until(I, () => /Station R/.test(document.querySelector('#rpWho').textContent)); await give('b.json', zlib.gunzipSync(raw)); await I.waitForTimeout(400); const z2 = await I.evaluate(() => ers.rec.replaying && /Station R/.test(document.querySelector('#rpWho').textContent));
  await give('c.json', Buffer.from('{"kind":"ers-recording","format":2,"frames":[{"t":0,"s":{}}],"final":{"me":1},"t0":0,"tEnd":5}')); await I.waitForTimeout(300); const z3 = await I.evaluate(() => ({ r: ers.rec.replaying, home: !!ers.rec.home, name: ers.sim.s.name }));
  check('files are opened compressed or not; a damaged one changes nothing', z1 && z2 && z3.r && z3.home, JSON.stringify(z3));
  const EVIL = 'Q"\'><img src=x onerror="window.pwned=1"><b id=evil>', ID = /^(id|ver|st|pl|at|to|from|by|k|kind|ph|mode|lk|zone|req)$/, bad = (v, k) => (typeof v === 'string' ? (ID.test(k) || !v ? v : v + EVIL) : Array.isArray(v) ? v.map((x) => bad(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, bad(x, n)])) : v);
  const e = JSON.parse(JSON.stringify(o)); e.meta = bad(e.meta); for (const l of e.log) { l.x += EVIL; l.w = EVIL; l.k += EVIL; } for (const s of [e.final, ...e.frames.map((x) => x.s)]) { s.name += EVIL; s.com = bad(s.com); s.orb = bad(s.orb); s.rnd = bad(s.rnd); s.voy = bad(s.voy); s.al.st['X' + EVIL] = { a: 1, k: 0, t: 0, c: 0 }; }
  await give('d.json', Buffer.from(JSON.stringify(e))); await until(I, () => /img/.test(document.querySelector('#rpWho').textContent)); const ids = await I.evaluate(async () => (await import('./js/ui/pages.js')).pagesOf(ers.sim.s).map((p) => p.id));
  const tour = async () => { const hit = []; for (const id of ids) { const r = await I.evaluate(async (x) => { ers.ui.go(x); await new Promise((ok) => setTimeout(ok, 130)); return [document.querySelectorAll('img[src="x"],#evil').length, window.pwned || 0]; }, id); if (r[0] || r[1]) hit.push(`${id} ${r}`); } return hit; };
  const seen = () => I.evaluate(async () => { ers.ui.go('log'); await new Promise((ok) => setTimeout(ok, 200)); return document.querySelector('#page').textContent.includes('img src=x'); });
  const h2 = await tour(), s2 = await seen(); check('words in a recording stay words on every page', !h2.length && ids.length > 100 && s2, `${ids.length} pages ${h2.join('; ')}${s2 ? '' : ' the event log did not show them'}`);
  // the same words without the gate at the entrance: the pages themselves write words as words
  await I.click('#rpExit'); await I.evaluate(([x, src]) => { const ID1 = new RegExp(src), put = (v) => { for (const k of Object.keys(v)) { if (typeof v[k] === 'string') { if (v[k] && !ID1.test(k)) v[k] += x; } else if (v[k] && typeof v[k] === 'object') put(v[k]); } }, s = ers.sim.s; s.name += x; for (const l of s.log) { l.x += x; l.w = x; l.k += x; } for (const k of ['com', 'orb', 'rnd', 'voy', 'scn']) if (s[k]) put(s[k]); ers.net.who.w = [{ id: x, name: x }]; }, [EVIL, ID.source]);
  const h3 = await tour(), s3 = await I.evaluate(async () => { ers.ui.go('log'); await new Promise((ok) => setTimeout(ok, 200)); return document.querySelector('#page').textContent.includes('<img src=x'); }); check('and the pages write words as words also without the gate', !h3.length && s3, h3.join('; ')); await I.evaluate(() => { ers.net.who.w = []; ers.ui.replay(); });
  const csp = await I.evaluate(async () => { const d = document.createElement('div'); d.innerHTML = '<img src="data:image/png,x" onerror="window.pwned=2">'; document.body.append(d); await new Promise((ok) => setTimeout(ok, 300)); d.remove(); return [window.pwned || 0, (await fetch('index.html')).headers.get('content-security-policy') || '']; });
  check('and the page takes scripts from the server only, should one of them fail to do so', csp[0] === 0 && /script-src 'self'/.test(csp[1]) && !/script-src[^;]*unsafe/.test(csp[1]), csp[1].slice(0, 60));
  await I.evaluate(() => { const x = document.querySelector('#rpExit'); if (x) x.click(); });

  // ---- the records of the trainee, on a narrow screen
  check('recordings: no script errors', errs.length === 0, errs.slice(0, 3).join(' | ')); fs.rmSync(file, { force: true }); for (const p of [T, I]) await p.context().close();
}
module.exports = { recordings };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8950 + Math.floor(Math.random() * 40), PIN = '2468', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), shots = process.argv[2] || ''; let fail = 0; if (shots) fs.mkdirSync(shots, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', dir], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try { await recordings(browser, `http://localhost:${PORT}/`, PIN, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, shots); } catch (e) { console.log('FAIL ', e.stack.split('\n').slice(0, 4).join(' ')); fail++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} FAILED` : 'recordings in the browser: all checks passed'); process.exit(fail ? 1 : 0);
})();
