// Browser check of the internal communication: the telephone bar and the page with the people of the simulator, then a watch team of
// three stations: a call from the control room to a person on the bridge with voice in both directions (the artificial microphone of the
// browser), the third station hears nothing, the report confirmed by the person who was told, hanging up; the microphone over https.
// Part of tools/e2e.cjs; on its own: node tools/e2e-comms.cjs [directory for screenshots]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const ARGS = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];

async function calls(browser, URL, PIN, check, shots, tls = 0) {
  const errs = [], page = async (name, w = 1600, h = 1000, url = URL, opt = {}) => {
    const p = await (await browser.newContext({ viewport: { width: w, height: h }, ...opt })).newPage(); p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
    await p.goto(url + '#session'); await p.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    await p.evaluate((n) => { ers.net.setName(n); ers.net.beat(); }, name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.screenshot({ path: path.join(shots, f + '.png') }); };
  const until = (p, f, a, t = 15000) => p.waitForFunction(f, a, { timeout: t }).then(() => true, () => false), text = (p, q) => p.$eval(q, (e) => e.innerText).catch(() => '');

  // ---- one trainee and the people of the simulator
  const h = await page('Control room K'); await h.evaluate(async () => { await ers.ui.loadIC('sea'); ers.ui.go('comms'); }); await until(h, () => document.querySelectorAll('#cNoise tr').length > 10);
  await h.click('[data-dial="brd:px"]'); const a1 = await until(h, () => /Bridge\./.test((document.querySelector('#telLast') || {}).innerText || ''), null, 20000);
  await h.selectOption('#telSay', 'qw'); await h.click('#tel [data-t="say"]'); const a2 = await until(h, () => /depth is 40 metres/.test((document.querySelector('#cTr') || {}).innerText || ''));
  const low = await h.evaluate(() => { const b = document.querySelector('#shell').getBoundingClientRect(); return { fits: Math.abs(b.bottom - innerHeight) < 2, bar: document.querySelector('#tel').offsetHeight, noise: document.querySelectorAll('#cNoise tr').length, stn: document.querySelectorAll('#cStn tr').length }; });
  check('telephone: the bridge answers and gives depth, wind and sea; the page gives way to the bar', a1 && a2 && low.fits && low.bar > 40 && low.noise === 15 && low.stn === 12, JSON.stringify(low)); await shot(h, 'comms-page');
  await h.selectOption('#cPhr', 'bo'); await h.waitForTimeout(400); await h.click('[data-c="say"]'); const f1 = await until(h, () => /lights and power/.test(document.querySelector('#cTr').innerText)); await h.click('[data-c="end"]'); const closed = await until(h, () => document.querySelector('#tel').hidden);
  check('... a black-out that is none is not believed; hung up, the bar goes', f1 && closed);
  await h.click('[data-dial="loc:tb"]'); await until(h, () => ers.sim.s.com.calls.some((c) => c.st === 'talk'), null, 40000).catch(() => {}); await h.evaluate(() => { const c = ers.sim.s.com.calls[0]; if (c && c.st === 'ring') ers.sim.run(45); }); await h.selectOption('#cPhr', 'ck'); await h.waitForTimeout(300); await h.click('[data-c="say"]');
  const f2 = await until(h, () => /not understood|cannot understand|Say again/.test(document.querySelector('#cTr').innerText)); await h.click('[data-c="end"]'); check('... the talk-back beside the running main engine is not understood', f2);
  await h.evaluate(() => ers.sim.log('BRIDGE Reduce to half ahead in ten minutes', 'msg')); await h.keyboard.press('t'); const m1 = await until(h, () => /UNDERSTOOD/.test(document.querySelector('#tel').innerText)); await h.click('#tel [data-t="ack"]'); const m2 = await h.evaluate(() => ers.sim.s.com.last.ack); await h.keyboard.press('t');
  await h.selectOption('#cPa', 'pm'); await h.click('#cSpeak'); await h.evaluate(() => ers.sim.run(40)); const r1 = await until(h, () => document.querySelector('#btnTel').className === 'ring' && /ANSWER/.test(document.querySelector('#tel').innerText));
  await h.click('#btnTel'); const r2 = await until(h, () => /You have called me/.test(document.querySelector('#cTr').innerText)); await h.click('#tel [data-t="end"]');
  check('message over the talk-back acknowledged; the motorman called by the public address rings, the button in the top bar answers', m1 && m2 === 1 && r1 && r2, JSON.stringify({ m1, m2, r1, r2 }));
  const log = await h.evaluate(() => { ers.ui.go('log'); return new Promise((r) => setTimeout(() => r({ kinds: !!document.querySelector('[data-k="tel"]'), n: document.querySelectorAll('#lg .tel').length }), 500)); }); check('the calls are in the event log', log.kinds && log.n >= 6, JSON.stringify(log));

  // ---- a watch team: control room, bridge, engine room
  await h.evaluate(() => { ers.link.setCode('4711'); }); await until(h, () => ers.link.team.code === '4711'); await h.waitForTimeout(2500); const id = await h.evaluate(() => ers.net.id);
  const b = await page('Bridge K', 1366, 768), e = await page('Engine room K', 1366, 768); for (const [p, role] of [[b, 'Bridge'], [e, 'Engine room']]) await p.evaluate(([x, r]) => ers.link.join(x, { code: '4711' }, r, true), [id, role]);
  const j = await until(b, () => ers.link.synced && ers.sim.s.com) && await until(e, () => ers.link.synced) && await until(h, () => ers.sim.s.com.man.brd > ers.sim.s.t && ers.sim.s.com.man.loc > ers.sim.s.t); check('bridge and engine room join: the simulator knows that persons are there', j);
  await h.evaluate(() => { ers.tel.com('dial', { to: 'brd', line: 'px' }); }); const ring = await until(b, () => document.querySelector('#btnTel').className === 'ring'); await h.waitForTimeout(1500); const quiet = await h.evaluate(() => ers.sim.s.com.calls[0].st);
  await b.click('#tel [data-t="take"]'); const up = await until(b, () => document.querySelector('#telPtt')) && await until(h, () => document.querySelector('#telPtt')); check('the telephone rings at the bridge station, nobody answers for the person; answered, both ends may speak', ring && quiet === 'ring' && up, `${ring} ${quiet} ${up}`);
  const H = (p) => p.evaluate(async () => { const { handset: x } = await import('./js/ui/handset.js'); return { call: x.call, sent: x.sent, got: x.jit[0].got + x.jit[1].got, ends: x.jit.map((y) => y.got), late: x.jit[0].late + x.jit[1].late, ear: x.ear, heard: x.heard, mic: !!x.mic, err: x.err, level: x.level }; });
  const speakFor = async (p, q) => { const box = await p.locator('#telPtt').boundingBox(); await p.mouse.move(box.x + 10, box.y + 10); await p.mouse.down(); let best = 0; for (let i = 0; i < 14; i++) { await p.waitForTimeout(200); best = Math.max(best, (await H(q)).heard); } if (shots) await q.screenshot({ path: path.join(shots, `comms-voice-${q === h ? 'ecr' : 'bridge'}.png`) }); await p.mouse.up(); return best; };
  const v1 = await speakFor(h, b), s1 = [await H(h), await H(b)]; check('voice from the control room to the bridge while the button is held', s1[0].sent >= 8 && s1[1].got >= 8 && v1 > 0.002 && !s1[0].err, JSON.stringify([v1, ...s1]));
  await h.waitForTimeout(700); const s2 = await H(h); await h.waitForTimeout(500); const s3 = await H(h); check('... the button released: nothing more is sent', s3.sent === s2.sent && s3.sent > 0, `${s2.sent} ${s3.sent}`);
  const v2 = await speakFor(b, h), s4 = [await H(b), await H(h)]; check('... and back', s4[0].sent >= 8 && s4[1].got >= 8 && v2 > 0.002, JSON.stringify([v2, ...s4])); const s5 = await H(e); check('the third station of the team hears nothing', !s5.call && s5.got === 0 && !(await e.$('#telPtt')), JSON.stringify(s5));
  // the instructor joins the plant and listens to the two; both are told, a trainee has no such button
  const i = await page('Instructor K', 1366, 768); await i.evaluate(async ([x, p]) => { ers.net.pin = p; await ers.link.join(x, { pin: p }, 'Instructor', true); }, [id, PIN]); const l1 = await until(i, () => /LISTEN/.test(document.querySelector('#tel').innerText)); if (l1) await i.click('#tel [data-t="ear"]');
  const l2 = await until(h, () => /THE INSTRUCTOR LISTENS/.test(document.querySelector('#tel').innerText)) && await until(b, () => /THE INSTRUCTOR LISTENS/.test(document.querySelector('#tel').innerText)) && await until(i, () => /LISTENING/.test(document.querySelector('#tel').innerText)); await h.waitForTimeout(600); const v3 = await speakFor(h, i), v4 = await speakFor(b, i), s7 = await H(i); await shot(i, 'comms-listen'); const no = [!!(await i.$('#telPtt')), await e.evaluate(() => (document.querySelector('#tel').hidden ? '' : document.querySelector('#tel').innerText))];
  check('the instructor listens to the call: hears both, has no button to speak, both are told; the engine room has no such button', l1 && l2 && v3 > 0.002 && v4 > 0.002 && s7.ear && !s7.mic && s7.ends.every((n) => n > 3) && !no[0] && !/LISTEN/.test(no[1]), JSON.stringify([l1, l2, v3, v4, s7, no]));
  await i.evaluate(() => ers.link.leave()); const l3 = await until(h, () => !/INSTRUCTOR LISTENS/.test(document.querySelector('#tel').innerText)); check('... leaves the plant: nobody listens any more', l3); await i.context().close();
  await h.fill('#telText', 'Steering gear test in ten minutes'); await h.press('#telText', 'Enter'); const t1 = await until(b, () => /Steering gear test in ten minutes/.test(document.querySelector('#telLast').innerText)); check('what is written instead of spoken arrives', t1);
  await h.evaluate(() => { for (const g of [1, 2, 3]) ers.sim.fault('dg_trip' + g, 1); ers.sim.run(6); }); const t2 = await until(b, () => /TOLD: Black-out/.test(document.querySelector('#tel').innerText)); if (t2) await b.click('#tel [data-t="got"]'); const t3 = await until(h, () => ers.sim.s.com.owed.some((o) => o.id === 'bo' && o.dk > 0)); await shot(b, 'comms-told');
  check('black-out reported by voice: the person on the bridge confirms it, the time is noted', t2 && t3, await h.evaluate(() => { const o = ers.sim.s.com.owed.find((x) => x.id === 'bo'); return o ? `${Math.round(o.dk - o.t0)} s` : ''; }));
  await b.click('#tel [data-t="end"]'); await until(h, () => !ers.sim.s.com.calls.some((c) => c.st === 'talk')); await h.waitForTimeout(600); const s6 = [await H(h), await H(b)]; check('hung up: no call, the microphones are given back', s6.every((x) => !x.call && !x.mic), JSON.stringify(s6));
  const talks = await fetch(`${URL}api/voice?host=${id}&id=${id}&call=1-1&n=0`, { method: 'POST', body: 'x' }).then((r) => r.status); check('the relay does not take speech from outside', talks === 403, String(talks));
  await b.evaluate(() => ers.link.leave()); const g1 = await until(h, () => !(ers.sim.s.com.man.brd > ers.sim.s.t), null, 60000); check('the bridge station leaves: the officer of the watch of the simulator answers again', g1);

  // ---- where a microphone is to be had
  if (tls) {
    const s = await page('Secure K', 1366, 768, `https://localhost:${tls}/`, { ignoreHTTPSErrors: true }), w1 = await s.evaluate(async () => { const { handset: x } = await import('./js/ui/handset.js'); return [window.isSecureContext, x.why()]; }); check('over https the microphone can be asked for', w1[0] && w1[1] === '', JSON.stringify(w1)); await s.context().close();
    const ip = Object.values(os.networkInterfaces()).flat().find((x) => x && x.family === 'IPv4' && !x.internal); if (ip) { const u = await page('Open K', 1366, 768, `http://${ip.address}:${new (require('node:url').URL)(URL).port}/`), w2 = await u.evaluate(async () => { const { handset: x } = await import('./js/ui/handset.js'); return [window.isSecureContext, x.why()]; }); check('over http from another computer the station says what is missing', !w2[0] && /--https/.test(w2[1]), JSON.stringify(w2)); await u.context().close(); }
  }
  check('internal communication: no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  for (const p of [h, b, e]) await p.context().close();
}
module.exports = { calls, ARGS };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8950 + 2 * Math.floor(Math.random() * 100), PIN = '2468', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), shots = process.argv[2] || ''; let fail = 0; if (shots) fs.mkdirSync(shots, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', dir, '--https'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch({ args: ARGS });
  try { await calls(browser, `http://localhost:${PORT}/`, PIN, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, shots, PORT + 1); } catch (e) { console.log('FAIL ', e.message); fail++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} FAILED` : 'internal communication in the browser: all checks passed'); process.exit(fail ? 1 : 0);
})();
