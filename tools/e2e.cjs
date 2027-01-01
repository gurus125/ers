// Optional browser end-to-end check (needs Playwright with Chromium: `npm i -D playwright`).
// Starts its own relay, opens every page, looks for script errors and overlapping mimic labels,
// then exercises the classroom functions with an instructor and a trainee station, a second
// screen of one station, and a watch team with an engine room and a bridge station.
//   node tools/e2e.cjs
const { spawn } = require('node:child_process');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { training } = require('./e2e-training.cjs');
const { drills } = require('./e2e-drill.cjs');
const { calls, ARGS } = require('./e2e-comms.cjs');
const { rounds, GLARGS } = require('./e2e-walk.cjs');
const { exams } = require('./e2e-exam.cjs');
const { courses } = require('./e2e-course.cjs');
const { controls } = require('./e2e-controls.cjs');
const { recordings } = require('./e2e-recording.cjs');
const { fullClass } = require('./e2e-class.cjs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); process.exit(0); }

const PORT = 8700 + Math.floor(Math.random() * 200), PIN = '2468', URL = `http://localhost:${PORT}/`;
let fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) fail++; };

(async () => {
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-'));                      // the results of the tests do not go to the records of the centre
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--pin', PIN, '--data', DATA, '--https'], { stdio: 'ignore' });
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
        const ts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => { const b = t.getBoundingClientRect(); return { s: t.textContent.trim(), start: (t.getAttribute('text-anchor') || 'start') === 'start', l: b.left, r: b.right, t: b.top + b.height * 0.2, b: b.bottom - b.height * 0.2 }; }).filter((b) => b.r > b.l);
        const ovl = [];
        for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
          const a = ts[i], c = ts[j];
          if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 2 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 2) ovl.push(`"${a.s}" / "${c.s}"`);
        }
        // a text may not run out of the box it starts in (8 px of slack), nor out of the page
        const inv = svg.getScreenCTM().inverse(), at = (x, y) => new DOMPoint(x, y).matrixTransform(inv), W = svg.viewBox.baseVal.width, out = [];
        const bx = [...svg.querySelectorAll(':scope > rect.eq')].map((e) => ['x', 'y', 'width', 'height'].map((k) => +e.getAttribute(k)));
        for (const a of ts) { if (!a.start) continue; const p = at(a.l, (a.t + a.b) / 2), r = at(a.r, a.t).x, q = bx.filter((b) => p.x + 1 >= b[0] && p.x < b[0] + b[2] && p.y > b[1] && p.y < b[1] + b[3]).sort((u, v) => u[2] - v[2])[0]; if (r > (q ? q[0] + q[2] : W) + 8) out.push(`"${a.s.slice(0, 60)}"`); }
        return { n: ts.length, ovl, out };
      });
      check(`page ${id}`, r.n > 20 && r.ovl.length === 0 && !(r.out || []).length, r.ovl.length ? 'overlapping labels: ' + r.ovl.slice(0, 4).join(', ') : (r.out || []).length ? 'text out of its box: ' + r.out.slice(0, 4).join(', ') : '');
    }
    // voyage and energy efficiency: passage plan, report by button, report list
    await ins.evaluate(() => { ers.ui.go('voyage'); ers.sim.run(900); ers.sim.set('voy.toGo', 130, 'Distance to go'); ers.sim.set('voy.eta', ers.sim.s.t + 36000, 'Required arrival'); }); await ins.waitForTimeout(900);
    const vtxt = await ins.evaluate(() => document.querySelector('#page svg').textContent);
    check('voyage page: rating, required speed and early arrival shown', /min early/.test(vtxt) && /13\.0\d/.test(vtxt) && /Power for this speed/.test(vtxt), (vtxt.match(/At this speed[^.]*\./) || [''])[0]);
    await ins.evaluate(() => { const b = [...document.querySelectorAll('#page svg g.btn')].find((g) => g.textContent === 'NOON REPORT'); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await ins.waitForTimeout(500);
    await ins.evaluate(() => ers.ui.go('voyrep')); await ins.waitForTimeout(500);
    const vrep = await ins.evaluate(() => ({ rows: document.querySelectorAll('#page #tb tbody tr').length, txt: document.querySelector('#page #tb').textContent, n: ers.sim.s.voy.rep.length }));
    check('voyage reports: departure and noon report listed', vrep.n === 2 && vrep.rows === 2 && /Departure/.test(vrep.txt) && /Noon/.test(vrep.txt), `${vrep.rows} rows`);
    // maintenance: planned work list, permit with lock-off, work in progress
    await ins.evaluate(() => ers.ui.go('maint')); await ins.waitForTimeout(600);
    const mt1 = await ins.evaluate(() => ({ rows: document.querySelectorAll('#jobs tbody tr').length, txt: document.querySelector('#jobs').innerText }));
    check('maintenance page: overdue planned work listed', mt1.rows >= 4 && /OVERDUE/.test(mt1.txt) && /LO purifier/.test(mt1.txt), `${mt1.rows} jobs due`);
    await ins.click('button[data-job="valv_mac2"]'); await ins.waitForTimeout(500);
    const pBefore = await ins.evaluate(() => document.querySelector('#permit').innerText);
    await ins.click('button[data-lock="mac2"]'); await ins.waitForTimeout(500);
    await ins.click('button[data-start="valv_mac2"]'); await ins.waitForTimeout(900);
    const mt2 = await ins.evaluate(() => ({ jobs: ers.sim.s.mt.jobs.map((a) => a.id), iso: ers.sim.s.m.mac2.iso, prog: document.querySelector('#prog').innerText, st: document.querySelector('#jobs').innerText }));
    check('permit to work: starter locked off from the permit, work started', /✗/.test(pBefore) && mt2.iso === 1 && mt2.jobs[0] === 'valv_mac2' && /left/.test(mt2.prog) && /IN WORK/.test(mt2.st), mt2.prog.replace(/\s+/g, ' ').slice(0, 70));
    await ins.evaluate(() => { ers.sim.set('mt.rate', 30, null); ers.sim.run(400); ers.sim.set('m.mac2.iso', 0, 'lock removed'); }); await ins.waitForTimeout(600);
    const mt3 = await ins.evaluate(() => document.querySelector('#hist').innerText);
    check('work record shows the finished job and what was found', /No\.2 main air compressor/.test(mt3) && /completed/.test(mt3) && /nothing abnormal found/.test(mt3));
    // laboratory: sample, result against the limits, dosing and blow-down
    await ins.evaluate(() => ers.ui.go('lab')); await ins.waitForTimeout(600);
    await ins.click('button[data-test="blr"]'); await ins.waitForTimeout(700);
    const lb1 = await ins.evaluate(() => ({ id: ers.sim.s.chem.test.id, prog: document.querySelector('#prog').innerText }));
    await ins.evaluate(() => ers.sim.run(185)); await ins.waitForTimeout(600);
    const lb2 = await ins.evaluate(() => ({ last: document.querySelector('#last').innerText, log: document.querySelectorAll('#log tbody tr').length }));
    check('laboratory: boiler water sample tested, result shown against the recommended limits', lb1.id === 'blr' && /Testing/.test(lb1.prog) && /P-alkalinity/.test(lb2.last) && /100 – 300/.test(lb2.last) && /in range/.test(lb2.last) && lb2.log === 1, lb2.last.replace(/\s+/g, ' ').slice(60, 130));
    await ins.fill('#qalk', '2'); await ins.click('button[data-dose="alk"]'); await ins.waitForTimeout(500);
    await ins.click('#blow'); await ins.waitForTimeout(700);
    const lb3 = await ins.evaluate(() => ({ used: ers.sim.s.chem.used.alk, blow: ers.sim.s.v.blrBlow, bd: document.querySelector('#bd').innerText, info: document.querySelector('#binfo').innerText }));
    await ins.click('#blow'); await ins.waitForTimeout(300);
    check('laboratory: chemical dosed and blow-down valve operated from the page', lb3.used === 2 && lb3.blow === 1 && /kg\/h/.test(lb3.bd) && /Used: 2\.0 kg alkalinity/.test(lb3.info), lb3.bd);
    // Oil Record Book: entry form, the book, striking through, comparison with the plant record
    await ins.evaluate(() => ers.ui.go('orb')); await ins.waitForTimeout(600);
    await ins.selectOption('#kind', 'inv'); await ins.fill('#form input[data-f="ret"]', '2.05'); await ins.click('#sign'); await ins.waitForTimeout(700);
    const ob1 = await ins.evaluate(() => ({ n: ers.sim.s.orb.ent.length, book: document.querySelector('#book').innerText, snd: document.querySelector('#snd').innerText }));
    check('Oil Record Book: inventory entered from the soundings and shown in the book', ob1.n === 1 && /11\.1 Sludge tank · 11\.2 capacity 10 m³ · 11\.3 retained 2\.05 m³/.test(ob1.book) && /Bilge holding tank/.test(ob1.snd) && /Position/.test(ob1.snd), ob1.book.replace(/\s+/g, ' ').slice(70, 150));
    await ins.selectOption('#kind', 'ows'); await ins.fill('#form input[data-f="q"]', '1.2'); await ins.fill('#form input[data-f="t0"]', '25:10'); await ins.click('#sign'); await ins.waitForTimeout(400);
    const ob2 = await ins.evaluate(() => ers.sim.s.orb.ent.length);
    await ins.fill('#form input[data-f="t0"]', '10:10'); await ins.fill('#form input[data-f="t1"]', '10:40'); await ins.fill('#form input[data-f="ret"]', '5'); await ins.click('#sign'); await ins.waitForTimeout(600);
    await ins.click('#audBtn'); await ins.waitForTimeout(600);
    const ob3 = await ins.evaluate(() => ({ n: ers.sim.s.orb.ent.length, aud: document.querySelector('#aud').innerText }));
    await ins.click('button[data-strike="1"]'); await ins.waitForTimeout(600);
    const ob4 = await ins.evaluate(() => ({ x: !!ers.sim.s.orb.ent[1].x, deco: getComputedStyle(document.querySelectorAll('#book tbody tr')[1]).textDecorationLine, aud: document.querySelector('#aud').innerText }));
    check('Oil Record Book: impossible time refused, false entry found by the comparison, struck through and kept', ob2 === 1 && ob3.n === 2 && /NO SUCH OPERATION/.test(ob3.aud) && ob4.x && /line-through/.test(ob4.deco) && !/NO SUCH OPERATION/.test(ob4.aud));
    // humid air and the turbocharger bypass valve: instructor slider, turbocharger page, exercise 25
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.ui.go('instructor'); }); await ins.waitForTimeout(700);
    await ins.evaluate(() => { for (const [k, v] of [['rh', 85], ['tAir', 34], ['tSea', 30]]) { const r = document.querySelector(`[data-env="${k}"]`); r.value = v; r.dispatchEvent(new Event('input')); } ers.sim.run(2400); ers.sim.s.mec.fine = 8; ers.sim.run(1500); ers.ui.go('turbo'); }); await ins.waitForTimeout(900);
    const tb = await ins.evaluate(async () => ({ rh: ers.sim.s.env.rh, w: ers.sim.s.me.wCond * 86.4, egb: ers.sim.s.me.egb, txt: document.querySelector('#page svg.mimic').textContent, ex: (await import('/js/core/scenarios.js')).SCENARIOS.some((x) => x.id === 'tropics') }));
    check('humidity set from the instructor page; turbocharger page shows condensate and the bypass valve', tb.rh === 85 && tb.w > 5 && tb.egb > 0.2 && /Bypass valve \(EGB\)/.test(tb.txt) && /Cooler condensate/.test(tb.txt) && /Mist catcher level/.test(tb.txt) && /Intake air humidity/.test(tb.txt), `condensate ${tb.w.toFixed(1)} t/24h, bypass valve ${(tb.egb * 100).toFixed(0)} % open`);
    check('exercise 25 (tropical waters) is in the library', tb.ex);
    // cylinder lubrication: control panel and tanks on the lubricating oil page, drain oil sample in the laboratory, exercise 26
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.sim.run(300); ers.ui.go('lube'); }); await ins.waitForTimeout(800);
    const cy = await ins.evaluate(async () => ({ txt: document.querySelector('#page svg.mimic').textContent, ord: ers.sim.s.lo.cylOrd, ex: (await import('/js/core/scenarios.js')).SCENARIOS.some((x) => x.id === 'cyloil') }));
    await ins.evaluate(() => ers.ui.go('lab')); await ins.waitForTimeout(500);
    await ins.click('button[data-test="drain"]'); await ins.waitForTimeout(300);
    const cy2 = await ins.evaluate(() => { const on = ers.sim.s.chem.test.id; ers.sim.run(200); return { on, r: ers.sim.s.chem.res.filter((x) => x.id === 'drain').at(-1) }; }); await ins.waitForTimeout(700);
    const cy3 = await ins.evaluate(() => document.querySelector('#last').innerText);
    check('lubricating oil page: lubricator control with feed rate factor, sulphur entry and two service tanks', /CYLINDER LUBRICATOR CONTROL/.test(cy.txt) && /Feed rate factor/.test(cy.txt) && /Fuel sulphur entered/.test(cy.txt) && /BN 100/.test(cy.txt) && /BN 40/.test(cy.txt) && Math.abs(cy.ord - 0.81) < 0.005, `ordered ${cy.ord.toFixed(2)} g/kWh`);
    check('laboratory: scavenge drain oil sampled and reported with residual BN and iron', cy2.on === 'drain' && !!cy2.r && cy2.r.v.bn > 30 && cy2.r.v.fe < 100 && /Scavenge drain oil/.test(cy3) && /Residual base number/.test(cy3), cy2.r ? `BN ${cy2.r.v.bn}, iron ${cy2.r.v.fe} mg/kg` : '');
    check('exercise 26 (cylinder oil for the fuel in use) is in the library', cy.ex);
    // guided procedures: follow one, the bar shows the next step, steps are ticked by the plant, the bar leads to the page
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/inport.json')).text()); ers.ui.go('guide'); }); await ins.waitForTimeout(600);
    await ins.click('button[data-g="standby"]'); await ins.waitForTimeout(250); await ins.click('button[data-act="follow"]'); await ins.waitForTimeout(350);
    const g1 = await ins.evaluate(() => ({ bar: document.querySelector('#guidebar').innerText, hidden: document.querySelector('#guidebar').hidden, n: ers.ui.guide.prog.n, log: ers.sim.s.log.some((l) => /^GUIDE /.test(l.x)) }));
    await ins.evaluate(() => { ers.sim.set('el.pms.minGens', 2, 'PMS minimum generators'); ers.sim.motor('sgp1', 'start'); ers.sim.motor('sgp2', 'start'); ers.sim.run(180); }); await ins.waitForTimeout(500);
    const g2 = await ins.evaluate(() => ({ bar: document.querySelector('#guidebar').innerText, n: ers.ui.guide.prog.n, next: ers.ui.guide.prog.next, rows: document.querySelectorAll('#gsteps tbody tr').length }));
    await ins.click('#guidebar button[data-go]'); await ins.waitForTimeout(600);
    const g3 = await ins.evaluate(() => location.hash);
    await ins.click('#guidebar button[data-x]'); await ins.waitForTimeout(300);
    const g4 = await ins.evaluate(() => document.querySelector('#guidebar').hidden && !document.body.classList.contains('guiding'));
    check('guided procedure followed: bar under the top bar with the next step, use noted in the event log', !g1.hidden && /GUIDE/.test(g1.bar) && /Stand-by for departure/.test(g1.bar) && /Second generator/.test(g1.bar) && g1.n === 0 && g1.log, g1.bar.replace(/\s+/g, ' ').slice(0, 90));
    check('steps are ticked by the plant; the bar moves on and leads to the page of the next step', g2.n === 2 && g2.next === 2 && g2.rows === 9 && /Turning gear/.test(g2.bar) && g3 === '#ecr' && g4, `${g2.n} steps ticked, page ${g3}`);
    // an emergency procedure: the initial condition is loaded together with its situation
    await ins.evaluate(() => ers.ui.go('guide')); await ins.waitForTimeout(400);
    await ins.click('button[data-g="scavfire"]'); await ins.waitForTimeout(300);
    const g5 = await ins.evaluate(() => ({ txt: document.querySelector('#ghead').innerText, btn: document.querySelector('button[data-act="ic"]').innerText, n: document.querySelectorAll('#glist button').length }));
    await ins.click('button[data-act="ic"]'); await ins.waitForTimeout(300); await ins.click('#cy'); await ins.waitForTimeout(1500);
    const g6 = await ins.evaluate(() => ({ fire: !!ers.sim.s.f.scavfire4, follow: ers.ui.guide.follow, bar: document.querySelector('#guidebar').innerText, head: document.querySelector('#ghead').innerText, log: ers.sim.s.log.some((l) => /^GUIDE  Situation set/.test(l.x)), t4: ers.sim.s.me.cyl[3].tScav }));
    await ins.click('#guidebar button[data-x]'); await ins.waitForTimeout(200);
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/inport.json')).text()); }); await ins.waitForTimeout(300);
    check('guided procedures: all listed (forty or more), the emergency ones load their situation with the initial condition', g5.n >= 40 && /Situation set with the initial condition/.test(g5.txt) && /AND SET THE SITUATION/.test(g5.btn) && g6.fire && g6.follow === 'scavfire' && /scavenge fire/i.test(g6.bar) && /scavenge fire/i.test(g6.head) && g6.log && g6.t4 > 100, `unit 4 scavenge box ${g6.t4.toFixed(0)} °C; ${g6.bar.replace(/\s+/g, ' ').slice(0, 70)}`);
    // generator engines, local panels
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.ui.go('dglocal'); }); await ins.waitForTimeout(600);
    const d1 = await ins.evaluate(() => ({ txt: document.querySelector('#page').textContent, bars: document.querySelectorAll('#page svg rect').length }));
    const d2 = await ins.evaluate(() => { const s = ers.sim.s; ers.sim.set('el.gen.1.loc', 1, 'DG2 LOCAL'); const r = ers.sim.gen(1, 'start'); const l = ers.sim.gen(1, 'lstart'); return { r, l, ph: s.el.gen[1].phase }; });
    await ins.waitForTimeout(700);
    const d3 = await ins.evaluate(async () => { const s = ers.sim.s, ph = s.el.gen[1].phase; ers.sim.gen(1, 'estop'); await new Promise((r) => setTimeout(r, 400)); const tr = s.el.gen[1].trip, txt = document.querySelector('#page').innerText; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return { ph, tr, txt }; });
    await ins.waitForTimeout(300);
    check('generator engines (local): three panels with cylinder exhaust temperatures; switchboard start refused in LOCAL, local start and emergency stop work', /DIESEL GENERATOR 1/.test(d1.txt) && /DIESEL GENERATOR 3/.test(d1.txt) && /EMERGENCY/.test(d1.txt) && /CYL 7/.test(d1.txt) && d1.bars >= 21 && /LOCAL/.test(d2.r) && !d2.l && d3.ph !== 'stop' && /Emergency stop/.test(d3.tr), `"${d2.r}", after the local start: ${d3.ph}, trip "${d3.tr}"`);
    // air conditioning plant
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.ui.go('hvac'); }); await ins.waitForTimeout(700);
    const h1 = await ins.evaluate(() => ({ txt: document.querySelector('#page').textContent, pts: document.querySelectorAll('#page svg circle').length, room: ers.sim.s.ac.tRoom, comp: ers.sim.s.m.accp.on, fan: ers.sim.s.m.acf.on }));
    const h2 = await ins.evaluate(async () => { const s = ers.sim.s; ers.sim.motor('acf', 'stop'); ers.sim.run(15); const stopped = !s.m.accp.on; await new Promise((r) => setTimeout(r, 400)); const txt = document.querySelector('#page').textContent; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return { stopped, txt }; });
    await ins.waitForTimeout(300);
    check('air conditioning: air handling unit, refrigerating plant and chart of the states of the air; the compressor stops with the fan', /AIR HANDLING UNIT/.test(h1.txt) && /REFRIGERATING PLANT/.test(h1.txt) && /STATES OF THE AIR/.test(h1.txt) && /Cooling on \d of 4 steps|Restart delay|Stand-by/.test(h1.txt) && h1.pts >= 5 && h1.fan === 1 && h1.room > 21 && h1.room < 25 && h2.stopped && /supply fan stopped/.test(h2.txt), `accommodation ${h1.room.toFixed(1)} °C`);
    // domestic fresh water
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.ui.go('domestic'); }); await ins.waitForTimeout(700);
    const w1 = await ins.evaluate(() => ({ txt: document.querySelector('#page').textContent, p: ers.sim.s.fw.p, sel: ers.sim.s.dw.sel }));
    const w2 = await ins.evaluate(async () => { const s = ers.sim.s; s.dw.pV = 0.25; ers.sim.run(30); await new Promise((r) => setTimeout(r, 400)); const txt = document.querySelector('#page').textContent; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return { txt }; });
    await ins.waitForTimeout(300);
    check('domestic fresh water: hydrophore, steriliser, hot water and chart of the air cushion; a lost cushion is named', /HYDROPHORE/.test(w1.txt) && /UV STERILISER/.test(w1.txt) && /CALORIFIER/.test(w1.txt) && /AIR CUSHION OF THE HYDROPHORE/.test(w1.txt) && /Air cushion correct/.test(w1.txt) && w1.sel === 1 && w1.p > 3.9 && w1.p < 5.6 && /Air cushion too small/.test(w2.txt), `${w1.p.toFixed(2)} bar`);
    // provision refrigeration
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.ui.go('provision'); }); await ins.waitForTimeout(700);
    const v1 = await ins.evaluate(() => ({ txt: document.querySelector('#page').textContent, t: ers.sim.s.ref.tMeat, pts: (document.querySelector('#page polyline') || { getAttribute: () => '' }).getAttribute('points').split(' ').length }));
    const v2 = await ins.evaluate(async () => { const s = ers.sim.s; s.ref.pDis = 17; s.ref.tCd = 62; ers.sim.run(5); await new Promise((r) => setTimeout(r, 400)); const txt = document.querySelector('#page').textContent, trip = s.ref.hpTrip; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return { txt, trip }; });
    await ins.waitForTimeout(300);
    check('provision refrigeration: three rooms, compressors, chart of the last 24 hours; a high pressure trip is named', /Meat room/.test(v1.txt) && /Fish room/.test(v1.txt) && /Vegetable room/.test(v1.txt) && /COMPRESSORS AND CONDENSER/.test(v1.txt) && /ROOM TEMPERATURES OF THE LAST 24 HOURS/.test(v1.txt) && /DELIVERY OF STORES/.test(v1.txt) && v1.t < -16 && v1.t > -20 && v1.pts >= 10 && !!v2.trip && /Tripped: reset after finding the cause/.test(v2.txt), `meat room ${v1.t.toFixed(1)} °C, ${v1.pts} points`);
    // fuel separators
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); ers.sim.run(30); ers.ui.go('separator'); }); await ins.waitForTimeout(700);
    const z1 = await ins.evaluate(() => ({ txt: document.querySelector('#page').textContent, ri: ers.sim.s.fo.pur[0].ri, ok: ers.sim.s.fo.pur[0].ok }));
    const z2 = await ins.evaluate(async () => { const s = ers.sim.s; s.fo.sett.rho = 960; ers.sim.run(30); await new Promise((r) => setTimeout(r, 400)); const a = document.querySelector('#page').textContent; s.fo.sett.rho = 991; s.fo.pur[0].disc = 3; ers.sim.run(60); await new Promise((r) => setTimeout(r, 400)); const b = document.querySelector('#page').textContent, al = s.fo.pur[0].al; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return { a, b, al }; });
    await ins.waitForTimeout(300);
    check('fuel separators: bowl picture, control unit, chart of the interface; a boundary inside the disc stack and a lost seal are named', /HFO PURIFIER No\.1/.test(z1.txt) && /HFO PURIFIER No\.2/.test(z1.txt) && /WHERE THE INTERFACE LIES/.test(z1.txt) && /Separating/.test(z1.txt) && /Interface correct/.test(z1.txt) && /Gravity disc for this fuel: Ø 122 mm/.test(z1.txt) && z1.ok === 1 && z1.ri > 0.085 && z1.ri < 0.11 && /Interface inside the disc stack/.test(z2.a) && /Gravity disc for this fuel: Ø 125\.5 mm/.test(z2.a) && z2.al === 1 && /FEED SHUT OFF: oil leaking, no water seal/.test(z2.b), `interface ${(z1.ri * 1000).toFixed(1)} mm`);
    // starting air compressors
    await ins.evaluate(async () => { ers.sim.restore(await (await fetch('ics/sea.json')).text()); const a = ers.sim.s.air; a.auto1 = 0; a.auto2 = 0; a.m1 *= 0.9; a.m2 *= 0.9; ers.sim.motor('mac1', 'start'); ers.sim.run(200); ers.ui.go('compressor'); }); await ins.waitForTimeout(700);
    const y1 = await ins.evaluate(() => { const c = ers.sim.s.air.c[0], pg = document.querySelector('#page'); return { txt: pg.textContent, pI: c.pI, loops: [...pg.querySelectorAll('polygon')].filter((p) => (p.getAttribute('points') || '').split(' ').length > 40).length }; });
    const y2 = await ins.evaluate(async () => { ers.sim.fault('mac1_hpv', 1); ers.sim.run(120); await new Promise((r) => setTimeout(r, 400)); const c = ers.sim.s.air.c[0], r = { rv: c.rv, pI: c.pI }; ers.sim.valve('airRec1Drn', 1); ers.sim.run(2); await new Promise((q) => setTimeout(q, 400)); r.txt = document.querySelector('#page').textContent; ers.sim.restore(await (await fetch('ics/inport.json')).text()); return r; });
    await ins.waitForTimeout(300);
    check('starting air compressors: both machines with their stages, indicator diagrams with two loops; leaking second-stage valves lift the relief valve, the receiver drain gives water', /MAIN AIR COMPRESSOR No\.1/.test(y1.txt) && /MAIN AIR COMPRESSOR No\.2/.test(y1.txt) && /INDICATOR DIAGRAMS/.test(y1.txt) && y1.loops === 2 && y1.pI > 4 && y1.pI < 6 && y2.rv === 1 && y2.pI > 7 && /WATER is coming/.test(y2.txt), `${y1.pI.toFixed(2)} bar between the stages, ${y2.pI.toFixed(2)} bar with the fault`);
    // fresh water generator
    const fg1 = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.motor('fwej', 'start'); x.valve('fwgVac', 0); x.run(260); x.valve('fwgFeed', 1); x.valve('fwgJw', 0.5); x.run(60); x.motor('fwdp', 'start'); x.valve('fwgJw', 1); x.run(1500); ers.ui.go('fwg'); await new Promise((r) => setTimeout(r, 600)); const pg = document.querySelector('#page'), dot = [...pg.querySelectorAll('circle')].find((c) => c.getAttribute('fill') === '#ffd166' && c.getAttribute('r') === '6' && c.getAttribute('stroke')); return { txt: pg.textContent, prod: x.s.fwg.prod, tB: x.s.fwg.tB, cy: +dot.getAttribute('cy') }; });
    const fg2 = await ins.evaluate(async () => { const x = ers.sim; x.valve('fwgVac', 1); x.run(90); await new Promise((r) => setTimeout(r, 500)); const pg = document.querySelector('#page'), dot = [...pg.querySelectorAll('circle')].find((c) => c.getAttribute('fill') === '#ffd166' && c.getAttribute('r') === '6' && c.getAttribute('stroke')); const r = { txt: pg.textContent, prod: x.s.fwg.prod, cy: +dot.getAttribute('cy') }; x.restore(await (await fetch('ics/inport.json')).text()); return r; });
    await ins.waitForTimeout(300);
    check('fresh water generator: evaporator, boiling line and balance; in production the point of the shell lies low on the chart, with the vacuum breaker open it goes to the top and nothing is made', /EVAPORATOR/.test(fg1.txt) && /BOILING UNDER VACUUM/.test(fg1.txt) && /WHERE THE HEAT AND THE WATER GO/.test(fg1.txt) && /Each tonne of distillate takes \d+ kWh/.test(fg1.txt) && fg1.prod > 20 && fg1.tB > 38 && fg1.tB < 48 && fg1.cy > fg2.cy + 150 && fg2.prod < 1 && /No production\./.test(fg2.txt), `${fg1.prod.toFixed(1)} t/day at ${fg1.tB.toFixed(1)} °C`);
    const bc1 = await ins.evaluate(async () => { const x = ers.sim; x.set('fo.blrSel', 1, 'Boiler fuel selector HFO'); x.run(240); x.set('stm.brn.auto', 0, 'Burner AUTO'); x.set('stm.brn.manLoad', 1, 'Firing rate'); x.run(120); ers.ui.go('boiler'); await new Promise((r) => setTimeout(r, 600)); const c = x.s.stm.cmb; return { txt: document.querySelector('#page').textContent, o2: c.o2, sm: c.smoke, eff: c.eff }; });
    const bc2 = await ins.evaluate(async () => { const x = ers.sim; x.set('stm.cmb.trim', -0.2, 'Air trim'); x.run(90); await new Promise((r) => setTimeout(r, 500)); const c = x.s.stm.cmb, r = { txt: document.querySelector('#page').textContent, o2: c.o2, sm: c.smoke, al: !!(x.s.al.st['BLR-SMOKE'] && x.s.al.st['BLR-SMOKE'].a) }; x.restore(await (await fetch('ics/inport.json')).text()); return r; });
    await ins.waitForTimeout(300);
    check('boiler combustion: burner, diagram and heat account; a clean flame at full fire, black smoke and the alarm with the air taken away', /BURNER AND FURNACE/.test(bc1.txt) && /COMBUSTION DIAGRAM/.test(bc1.txt) && /WHERE THE FUEL HEAT GOES/.test(bc1.txt) && /Flame bright orange/.test(bc1.txt) && bc1.o2 > 3 && bc1.o2 < 5 && bc1.sm < 2.5 && bc1.eff > 0.83 && /smoke/.test(bc2.txt) && /Flame dark/.test(bc2.txt) && bc2.o2 < 1.5 && bc2.sm > 5 && bc2.al, `O2 ${bc1.o2.toFixed(1)} %, ${(bc1.eff * 100).toFixed(1)} %; air short: O2 ${bc2.o2.toFixed(1)} %, smoke ${bc2.sm.toFixed(1)}`);
    const st1 = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('sg.src', 'hand', 'Steering mode HAND'); x.set('sg.helm', 30, null); x.run(40); ers.ui.go('steering'); await new Promise((r) => setTimeout(r, 600)); const g = x.s.sg; return { txt: document.querySelector('#page').textContent, a: g.rudder, p: g.pA, pairs: g.pairs }; });
    const st2 = await ins.evaluate(async () => { const x = ers.sim; x.set('sg.helm', 0, null); x.run(20); x.set('sg.iso', 1, 'Divided'); x.motor('sgp1', 'stop'); x.motor('sgp2', 'start'); x.run(10); x.set('sg.helm', 35, null); x.run(60); await new Promise((r) => setTimeout(r, 500)); const g = x.s.sg, r = { txt: document.querySelector('#page').textContent, a: g.rudder, p: g.pA, pairs: g.pairs, ovl: g.ovl }; x.restore(await (await fetch('ics/inport.json')).text()); return r; });
    await ins.waitForTimeout(300);
    check('steering gear: rams, power units and torque chart; 30° held on four rams, on two rams at sea speed the rudder stops short at the relief pressure', /RAMS, POWER UNITS AND ISOLATING VALVES/.test(st1.txt) && /TORQUE ON THE RUDDER STOCK/.test(st1.txt) && /COMMON: all four rams/.test(st1.txt) && /The gear can put the rudder hard over/.test(st1.txt) && Math.abs(st1.a - 30) < 0.5 && st1.p > 80 && st1.pairs === 2 && /DIVIDED/.test(st2.txt) && /BY-PASSED/.test(st2.txt) && /Reach at this speed: about \d+°/.test(st2.txt) && st2.pairs === 1 && st2.a < 31 && st2.p > 195 && !!st2.ovl, `${st1.a.toFixed(1)}° at ${st1.p.toFixed(0)} bar; two rams: ${st2.a.toFixed(1)}° at ${st2.p.toFixed(0)} bar`);
    const loA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(60); ers.ui.go('losys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.querySelector('text').textContent.trim()));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const n0 = x.s.lo.af.n; click(/^BACK-FLUSH NOW$/); x.run(5); await new Promise((r) => setTimeout(r, 500)); const t1 = document.querySelector('#page').textContent, ph = x.s.lo.af.ph, n1 = x.s.lo.af.n;
      x.run(40); click(/^BY-PASS FILTER$/); x.run(20); await new Promise((r) => setTimeout(r, 500)); const t2 = document.querySelector('#page').textContent, byp = x.s.lo.af.byp, dpB = x.s.lo.dpFilt;
      click(/^AUTOMATIC FILTER$/); click(/^MANUAL$/); x.run(5); const man = x.s.lo.af.auto; click(/^AUTO$/); x.fault('xhd3', 0.3); x.run(120); await new Promise((r) => setTimeout(r, 500));
      return { a, t1, t2, ph, dn: n1 - n0, byp, dpB, man, auto: x.s.lo.af.auto, back: x.s.lo.af.byp, om: x.s.lo.om.slice(), lines: document.querySelectorAll('#page polyline').length };
    });
    check('main LO system: automatic filter, pump curve, sump and oil mist by compartment; a cycle is started and the by-pass filter put in service from the mimic', /Main LO: Automatic Filter, Pumps & Crankcase/.test(loA.a) && /AUTOMATIC BACK-FLUSHING FILTER/.test(loA.a) && /PUMPS AND OIL CHARGE/.test(loA.a) && /CRANKCASE: OIL MIST AND MAIN BEARINGS/.test(loA.a)
      && loA.dn === 1 && loA.ph > 0 && /Back-flushing \(by hand\)/.test(loA.t1) && loA.byp === 1 && /By-pass filter in service/.test(loA.t2) && loA.dpB < 0.4 && loA.man === 0 && loA.auto === 1 && loA.back === 0 && loA.om[2] > loA.om[0] + 0.2 && loA.lines >= 4, `by-pass filter ${loA.dpB.toFixed(2)} bar, mist ${loA.om.map((v) => v.toFixed(2)).join(' ')}`);
    const saA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/standby.json')).text()); x.run(5); ers.ui.go('sasys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const due = /SLOW TURNING DUE/.test(a) && x.s.sa.tStill > 1800;
      x.fault('sav_stuck3', 1); x.s.sa.phi = 177; x.s.sa.tStill = 600; x.bridge(5); x.telegraph(5); x.run(45); await new Promise((r) => setTimeout(r, 400));
      const fail = x.s.mec.startFail, phi = x.s.sa.phi, t1 = document.querySelector('#page').textContent;
      x.telegraph(4); x.bridge(4); x.run(3);
      btn(/TURNING GEAR\s*ENGAGED/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); const eng = x.s.mec.tgEngaged;
      btn(/TURNING GEAR\s*MOTOR/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(80); const phi2 = x.s.sa.phi;
      btn(/TURNING GEAR\s*MOTOR/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2);
      btn(/TURNING GEAR\s*ENGAGED/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(3);
      btn(/INDICATOR\s*COCKS OPEN/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); const cocks = x.s.sa.cocks;
      btn(/INDICATOR\s*COCKS OPEN/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1);
      btn(/SLOW TURNING\s*CANCELLED/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); const off = x.s.mec.slowOff;
      x.telegraph(5); x.bridge(5); x.run(15); await new Promise((r) => setTimeout(r, 300));
      return { a, t1, due, fail, phi, eng, phi2, cocks, off, state: x.s.mec.state, lines: document.querySelectorAll('#page polyline').length };
    });
    check('starting air at the engine: cylinder units, flywheel scale and start sequence; a start failure in a dead crank position is cleared with the turning gear from the mimic', /Starting Air at the Main Engine/.test(saA.a) && /CRANK POSITION ON THE FLYWHEEL SCALE/.test(saA.a) && /Cylinder 6/.test(saA.a) && saA.due
      && saA.fail === 1 && Math.abs(saA.phi - 177) < 1 && /ahead: cylinder 3/.test(saA.t1) && saA.eng === 1 && saA.phi2 > 215 && saA.cocks === 1 && saA.off === 1 && saA.state === 'run' && saA.lines >= 2, `crank ${saA.phi.toFixed(0)}° → ${saA.phi2.toFixed(0)}°, then ${saA.state}`);
    const inA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('incin'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.motor('incm', 'start'); click(/^START$/); x.run(40); const ph = x.s.wst.inc.ph, flame = x.s.wst.inc.flame;
      for (let k = 0; k < 40 && x.s.wst.inc.tFur < 660; k++) x.run(15);
      x.motor('incp', 'start'); x.run(600); const tF = x.s.wst.inc.tFur, o2 = x.s.wst.inc.o2, rate = x.s.wst.inc.rate;
      click(/^AUTO$/); x.run(1); const man = x.s.wst.inc.airAuto; click(/^AUTO$/); x.run(1);
      click(/^CHARGE 4 kg$/); x.run(2); const sol = x.s.wst.inc.sol; x.run(200);
      x.motor('incp', 'stop'); click(/^STOP$/); x.run(5); const ph2 = x.s.wst.inc.ph; await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, ph, flame, tF, o2, rate, man, auto: x.s.wst.inc.airAuto, sol, ph2, lines: document.querySelectorAll('#page polyline').length };
    });
    check('incinerator: waste oil tank, furnace, flue gas and record; start, burning in the working range, damper by hand, solid waste and stop from the mimic', /Incinerator/.test(inA.a) && /WASTE OIL TANK/.test(inA.a) && /FURNACE/.test(inA.a) && /PREPARING THE WASTE OIL/.test(inA.a) && /STOPPED/.test(inA.a)
      && inA.ph === 'fire' && inA.flame === 1 && inA.rate === 40 && inA.tF > 850 && inA.tF < 1150 && inA.o2 > 6 && inA.o2 < 12 && inA.man === 0 && inA.auto === 1 && inA.sol > 3.5 && inA.ph2 === 'cool' && /COOLING DOWN/.test(inA.t1) && inA.lines >= 2, `furnace ${inA.tF.toFixed(0)} °C, oxygen ${inA.o2.toFixed(1)} %`);
    const evA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('ervent'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const v = x.s.erv; click(/^No\.1: HIGH$/); const refused = v.spd[0];
      click(/^SPEED AUTO$/); click(/^No\.2: HIGH$/); click(/^STEAM AIR HEATERS$/); x.run(60); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, refused, auto: v.auto, spd: v.spd.slice(), htr: v.htr, dp: v.dp, sup: v.mSup };
    });
    check('engine room ventilation: fans, filters, air balance, heat and temperatures; speed by hand, AUTO and air heaters from the mimic', /Engine Room Ventilation/.test(evA.a) && /AIR BALANCE OF THE SPACE/.test(evA.a) && /HEAT GIVEN OFF/.test(evA.a) && /Main engine block/.test(evA.a)
      && evA.refused === 1 && evA.auto === 0 && evA.spd[0] === 1 && evA.spd[1] === 0.5 && evA.htr === 1 && evA.dp > 0 && /heaters|outside air above/.test(evA.t1), `${evA.sup.toFixed(1)} kg/s, ${evA.dp.toFixed(0)} Pa with one fan at LOW`);
    const blA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); const b = x.s.blg; b.wFwd = 0.02; b.wAftP = 1.0; b.prev = [0.02, 1.0, b.wAftS];
      ers.ui.go('bilge'); x.valve('blgFwd', 1); x.valve('blgAftP', 1); x.motor('blgp', 'start'); x.run(30); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent;
      const air = b.air, q0 = b.q; x.valve('blgFwd', 0); x.run(30); await new Promise((r) => setTimeout(r, 400));
      return { a, air, q0, q1: b.q, vac: b.vac };
    });
    check('bilge system: pump, vacuum, air in the suction and fill rates shown; an empty well left open spoils the suction', /BILGE PUMP/.test(blA.a) && /AIR IN THE SUCTION/.test(blA.a) && /FILL RATE/.test(blA.a)
      && blA.air === 1 && blA.q0 < 1 && blA.q1 > 4.9 && blA.vac > 0.3, `${blA.q0.toFixed(1)} → ${blA.q1.toFixed(1)} m³/h at ${blA.vac.toFixed(2)} bar`);
    const msA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('mstart');
      x.motor('chp2', 'start'); x.set('env.cargoRate', 1200, null); x.run(20); x.motor('chp1', 'start'); x.run(2); await new Promise((r) => setTimeout(r, 600));   // with one pack loaded by a discharge the second is held until the power management has the power for it
      const a = document.querySelector('#page').textContent, w = x.s.m.chp1.hcw;
      for (let i = 0; i < 90 && !x.s.m.chp1.on; i++) x.run(2);
      x.motor('firep', 'start'); x.run(5); await new Promise((r) => setTimeout(r, 600));
      const l = x.s.el.ms.last || {};
      return { a, w, b: document.querySelector('#page').textContent, on: x.s.m.chp1.on, sm: x.s.m.chp1.sm, id: l.id || '', i: l.iMax || 0 };
    });
    check('motor starting: starters of the large motors, a heavy consumer held for power and then started in star-delta, the last start recorded', /LARGE MOTORS/.test(msA.a) && /WAITING FOR POWER/.test(msA.a) && /HEAVY CONSUMER START REQUEST/.test(msA.a)
      && msA.w === 1 && msA.on === 1 && msA.sm === 1 && msA.id === 'firep' && msA.i > 5 && /LAST START/.test(msA.b), `fire pump ${msA.i.toFixed(1)} × In`);
    const btA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/standby.json')).text()); x.run(5); x.s.sg.src = 'hand'; x.s.sg.helm = 0; ers.ui.go('thruster');
      const r0 = x.motor('bt', 'start') || '';
      x.motor('btp', 'start'); x.run(10); x.motor('bt', 'start'); x.run(2); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, held = x.s.m.bt.hcw;
      for (let k = 0; k < 120 && !x.s.bt.ready; k++) x.run(1);
      ers.ui.go('bridge'); await new Promise((r) => setTimeout(r, 500));
      const b = document.querySelector('#page').textContent;
      const btn = [...document.querySelectorAll('#page g.btn')].find((g) => /^STBD\s*50$/.test(g.textContent.trim()));
      if (btn) btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(60); await new Promise((r) => setTimeout(r, 400));
      return { a, b, r0, held, ready: x.s.bt.ready, cmd: x.s.bt.cmd, ind: x.s.bt.ind, rot: x.s.ship.rot, gens: x.s.el.gen.filter((g) => g.cb).length };
    });
    check('bow thruster: start interlocks, held by the power management until a third set is on line, ordered from the bridge panel, the ship turns', /THRUSTER · PITCH CONTROL/.test(btA.a) && /START INTERLOCKS/.test(btA.a) && /LOAD LIMITATION/.test(btA.a) && /WAITING FOR POWER/.test(btA.a)
      && /BOW THRUSTER · BRIDGE PANEL/.test(btA.b) && btA.r0 === 'hydraulic pump not running' && btA.held === 1 && btA.ready === 1 && btA.gens === 3 && btA.cmd === 0.5 && btA.ind > 0.49 && btA.rot > 0.01, `pitch ${(btA.ind * 100).toFixed(0)} %, ${(btA.rot * 60).toFixed(1)} °/min, ${btA.gens} sets`);
    const wmA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('wmist'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      const rel = find('RELEASE'); if (rel) rel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(30); await new Promise((r) => setTimeout(r, 600));
      const b = document.querySelector('#page').textContent, auto = find('AUTOMATIC'); if (auto) auto.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return { a, b, rel: x.s.wm.rel.me, p: x.s.wm.p, q: x.s.wm.q.me, on: x.s.m.wmp.on, auto: x.s.wm.auto };
    });
    check('local water mist: the main engine section released by its button on the panel, main pump started, 120 bar; release put to AUTOMATIC', /PUMP UNIT/.test(wmA.a) && /SECTIONS · RELEASE PANEL/.test(wmA.a) && /RELEASED/.test(wmA.b)
      && wmA.rel === 1 && wmA.on === 1 && wmA.p > 119 && wmA.q > 50 && wmA.auto === 1, `${wmA.q.toFixed(1)} l/min at ${wmA.p.toFixed(0)} bar`);
    const bwA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('bwts'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      const on = find('UV LAMPS ON'); if (on) on.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(150); await new Promise((r) => setTimeout(r, 600));
      const b = document.querySelector('#page').textContent;
      ers.ui.go('ballast'); await new Promise((r) => setTimeout(r, 400));
      const c = document.querySelector('#page').textContent, go = find('TREATMENT PLANT ▸'); if (go) go.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 400));
      return { a, b, c, hash: location.hash, on: x.s.m.bwts.on, ready: x.s.bal.ready, uvi: x.s.bal.uvi };
    });
    check('ballast water treatment plant: lamps switched on from the panel, READY after the warm-up; the ballast page shows the eductor and its button opens the plant page', /UV REACTOR/.test(bwA.a) && /OPERATIONS OF THE PLANT/.test(bwA.a) && /CONTROL PANEL/.test(bwA.b)
      && /EDUCTOR/.test(bwA.c) && /STRIPPING EDUCTOR/.test(bwA.c) && bwA.on === 1 && bwA.ready === 1 && bwA.uvi > 50 && bwA.hash === '#bwts', `UV intensity ${bwA.uvi.toFixed(0)} % after 150 s`);
    const chA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('chyd'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      x.set('v.stmCargo', 1, null); const b = find('COIL OPEN'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.set('v.chCool', 1, null); x.motor('chp1', 'start'); x.run(120); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, coil: x.s.chy.coil['1p'], q: x.s.chy.qHeat, on: x.s.m.chp1.on, p: x.s.chy.p };
    });
    check('cargo hydraulic power and heating page: a coil opened from its button takes steam; No.1 pack started and the ring main at its pressure', /HYDRAULIC RING MAIN/.test(chA.a) && /CARGO HEATING/.test(chA.a) && /COT 2S/.test(chA.b)
      && chA.coil === 1 && chA.q > 50e3 && chA.on === 1 && chA.p > 240, `${(chA.q / 1000).toFixed(0)} kW to COT 1P, ring main ${chA.p.toFixed(0)} bar`);
    const dkA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/standby.json')).text()); x.run(5); ers.ui.go('deckm'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      x.motor('dhp1', 'start'); x.motor('dhp2', 'start'); const lg = find('LET GO 4 SHACKLES'); if (lg) lg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(100); const out = x.s.deck.wl.out; const hv = find('HEAVE UP'); if (hv) hv.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(60); await new Promise((r) => setTimeout(r, 600));
      const at = find('AUTOTENSION'); if (at) at.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2);
      return { a, b: document.querySelector('#page').textContent, out, out2: x.s.deck.wl.out, ord: x.s.deck.wl.ord, p: x.s.deck.p, mode: x.s.deck.mw.mode, fast: x.s.deck.mw.fast };
    });
    check('deck machinery page: the anchor let go from its button runs out four shackles, heaving brings it in with both pumps, the winches put in autotension', /WINDLASS/.test(dkA.a) && /MOORING WINCHES/.test(dkA.a) && /HEAVING UP/.test(dkA.b)
      && dkA.out > 100 && dkA.out2 < dkA.out - 5 && dkA.ord === 'heave' && dkA.p > 20 && dkA.mode === 'auto' && dkA.fast === 1, `${dkA.out.toFixed(0)} m out, ${dkA.out2.toFixed(0)} m after a minute of heaving`);
    const dfA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('foam'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      x.fault('fire_deck', 0.5); x.motor('firep', 'start'); x.run(20); x.set('v.foamMonM', 1, null); x.motor('foamp', 'start'); x.set('v.foamProp', 1, null);
      const esd = find('CARGO ESD'); if (esd) esd.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(150); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, esd: x.s.foam.esd, out: x.s.foam.fire.out, ratio: x.s.foam.ratio, q: x.s.fm.qMonM };
    });
    check('deck foam page: a manifold fire shown, ESD from its button, foam through the midships monitor at 3 % puts the fire out', /CARGO DECK/.test(dfA.a) && /PROPORTIONER/.test(dfA.a) && /Fire out/.test(dfA.b)
      && dfA.esd === 1 && dfA.out === 1 && dfA.ratio > 0.025 && dfA.q > 80, `${dfA.q.toFixed(0)} m³/h at ${(100 * dfA.ratio).toFixed(1)} %`);
    const gxA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('dgaux'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      x.fault('dg_lofilt1', 1); x.run(700); const dp = x.s.dga.g[0].dp, p1 = x.s.el.gen[0].pLo;
      const co = find('CHANGE OVER'); if (co) co.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30);
      const tu = find('TOP UP'); if (tu) tu.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(60); await new Promise((r) => setTimeout(r, 600));
      const b = document.querySelector('#page').textContent; const d2 = find('DG2'); if (d2) d2.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise((r) => setTimeout(r, 400));
      return { a, b, c: document.querySelector('#page').textContent, dp, p1, side: x.s.dga.g[0].side, p2: x.s.el.gen[0].pLo, fill: x.s.v.dgLoFill1, sump: x.s.dga.g[0].sump };
    });
    check('generator auxiliaries page: a clogging filter shown, changed over from its button, the sump topped up from its button, the second set chosen', /LUBRICATING OIL/.test(gxA.a) && /JACKET COOLING WATER/.test(gxA.a) && /THE THREE SETS/.test(gxA.a)
      && gxA.dp > 0.7 && gxA.side === 1 && gxA.p2 > gxA.p1 && gxA.fill === 1 && gxA.sump > 0.8 && /DG2 · LUBRICATING OIL/.test(gxA.c), `dp ${gxA.dp.toFixed(2)} bar, ${gxA.p1.toFixed(2)} -> ${gxA.p2.toFixed(2)} bar after the change-over`);
    const geA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('dgeng'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      x.fault('dg_ffilt1', 1); x.run(900); const dp = x.s.dgf.g[0].dp, p1 = x.s.dgf.g[0].pFo;
      const co = find('CHANGE OVER'); if (co) co.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30);
      const tx = find('TO SERVICE TANK'); if (tx) tx.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(5); await new Promise((r) => setTimeout(r, 600));
      const d2 = find('DG2'); if (d2) d2.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise((r) => setTimeout(r, 400));
      return { a, c: document.querySelector('#page').textContent, dp, p1, side: x.s.dgf.g[0].side, p2: x.s.dgf.g[0].pFo, xfer: x.s.v.dgLeakXfer };
    });
    check('generator engines page: a clogging fuel filter shown and changed over from its button, the leak fuel transfer from its button, the second set chosen', /FUEL AT THE ENGINE/.test(geA.a) && /NOZZLE COOLING OIL/.test(geA.a) && /MAIN BEARINGS/.test(geA.a)
      && geA.dp > 0.8 && geA.side === 1 && geA.p2 > geA.p1 && geA.xfer === 1 && /DG2 · FUEL AT THE ENGINE/.test(geA.c), `dp ${geA.dp.toFixed(2)} bar, ${geA.p1.toFixed(2)} -> ${geA.p2.toFixed(2)} bar after the change-over`);
    const mpA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('mop'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      const me = find('MEASURE'); if (me) me.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(70);
      const plus = find('+'); if (plus) plus.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, done: x.s.mop.pmi.done, mean: x.s.mop.pmi.mean, tim0: x.s.mop.tim[0], pmax0: x.s.me.cyl[0].pmax };
    });
    check('operating panel page: a cylinder pressure measurement from its button, the timing of cylinder 1 advanced from its button', /RUNNING MODE/.test(mpA.a) && /CYLINDER PRESSURE MEASUREMENT/.test(mpA.a) && /ENGINE ADJUSTMENTS/.test(mpA.a)
      && mpA.done === 1 && mpA.mean > 120 && mpA.tim0 === 0.5 && /measured at/.test(mpA.b), `mean ${mpA.mean} bar, cylinder 1 at ${mpA.pmax0.toFixed(1)} bar with +0.5°`);
    const ecA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('ecs'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, find = (t) => [...document.querySelectorAll('#page g.btn')].find((g) => g.textContent.trim() === t);
      const b = find('USE MOP-B'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const co = find('CHANGE-OVER BY HAND'); if (co) co.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const off = find('AC OFF'); if (off) off.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, mop: x.s.ecs.mopSel, act: x.s.ecs.act, onBatt: x.s.ecs.ps[0].onBatt, alive: x.s.ecs.alive };
    });
    check('engine control system page: panel B taken in use, the control unit changed over and supply A put on its batteries from the buttons', /CONTROLLERS/.test(ecA.a) && /POWER SUPPLIES/.test(ecA.a) && ecA.mop === 1 && ecA.act === 1 && ecA.onBatt === 1 && ecA.alive === 1 && /on battery for/.test(ecA.b), `panel ${ecA.mop}, unit ${ecA.act}, supply A on battery ${ecA.onBatt}`);
    const hpA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('hullprot'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btns = (t) => [...document.querySelectorAll('#page g.btn')].filter((g) => g.textContent.trim() === t);
      const rd = btns('TAKE DAILY READINGS')[0]; if (rd) rd.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const c2 = btns('CONTROL: REF 2')[1]; if (c2) c2.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const off = btns('MGPS OFF')[0]; if (off) off.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, log: x.s.hp.log.length, ctl: x.s.hp.z[1].ctl, mgps: x.s.hp.mgps.on, e: x.s.hp.z[0].e };
    });
    check('hull protection page: daily readings logged, the aft zone put on its auxiliary electrode and the growth prevention switched off from the buttons', /CATHODIC PROTECTION/.test(hpA.a) && /MARINE GROWTH/.test(hpA.a) && hpA.log === 1 && hpA.ctl === 1 && hpA.mgps === 0 && /1 reading\(s\) in the log/.test(hpA.b) && hpA.e < -0.8, `log ${hpA.log}, aft electrode ${hpA.ctl}, MGPS ${hpA.mgps}, fwd ${hpA.e.toFixed(3)} V`);
    const gdA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('gasdet'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btns = (t) => [...document.querySelectorAll('#page g.btn')].filter((g) => g.textContent.trim() === t);
      const bm = btns('MODE: BALLAST')[0]; if (bm) bm.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const up = btns('+5')[0]; if (up) up.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const fl = btns('FLUSH LINES')[0]; if (fl) fl.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(20); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, mode: x.s.gd.mode, set: x.s.gd.set, flushing: x.s.gd.flushing };
    });
    check('gas detection page: BALLAST mode taken, the set point held at 30 and the flushing started from the buttons', /SAMPLING POINTS/.test(gdA.a) && /No.2 WBT \(P\)/.test(gdA.a) && gdA.mode === 'ballast' && gdA.set === 30 && gdA.flushing === 1 && /flushing line/.test(gdA.b), `mode ${gdA.mode}, set ${gdA.set}, flushing ${gdA.flushing}`);
    const ddA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/dock.json')).text()); x.run(5); ers.ui.go('dock'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btns = (t) => [...document.querySelectorAll('#page g.btn')].filter((g) => g.textContent.trim() === t);
      for (const b of btns('FIT / REMOVE BLANK')) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const fl = btns('DOCK MASTER: FLOOD')[0]; if (fl) fl.dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(600); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, blanks: x.s.dock.blanks, fill: x.s.dock.fill, level: x.s.dock.level };
    });
    check('dry dock page: both blanks removed and the dock master flooding from the buttons, the level rising', /DOCKING LIST/.test(ddA.a) && /dry on the blocks/.test(ddA.a) && ddA.blanks.high === 0 && ddA.blanks.low === 0 && ddA.fill === 1 && ddA.level > 0.1 && /FLOODING/.test(ddA.b), `blanks ${JSON.stringify(ddA.blanks)}, fill ${ddA.fill}, level ${ddA.level.toFixed(2)}`);
    const gfA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('gasfuel'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btns = (t) => [...document.querySelectorAll('#page g.btn')].filter((g) => g.textContent.trim() === t);
      const click = (t) => { const b = btns(t)[0]; if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!b; };
      const c1 = click('DUAL FUEL'), c2 = click('GLYCOL PUMP'); x.run(600); const c3 = click('GAS START'); x.run(400); await new Promise((r) => setTimeout(r, 600));
      return { a, b: document.querySelector('#page').textContent, c1, c2, c3, mode: x.s.gf.mode, gly: x.s.gf.gly.on, st: x.s.gf.st, share: x.s.gf.share };
    });
    check('gas fuel page: dual fuel and the glycol pump taken from the buttons, the sequence started and the gas share rising', /LNG TANK/.test(gfA.a) && /gas-safe/.test(gfA.a) && gfA.c1 && gfA.c2 && gfA.c3 && gfA.mode === 'df' && gfA.gly === 1 && (gfA.st === 'running' || gfA.st === 'ready') && /dual fuel|gas standby/.test(gfA.b), JSON.stringify({ st: gfA.st, share: gfA.share, mode: gfA.mode }));
    const lbA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('lngbunker'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btns = (t) => [...document.querySelectorAll('#page g.btn')].filter((g) => g.textContent.trim() === t);
      const click = (t, i = 0) => { const b = btns(t)[i]; if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!b; };
      const n0 = btns('ATTEST').length; for (let i = 0; i < 5; i++) click('ATTEST', i); click('RADIO TEST'); click('SAFETY ZONE'); const cA = click('SIGN PART A'); const cC = click('CONNECT HOSE'); x.run(5); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, n0, cA, cC, signA: x.s.lb.agreed.signA, connected: x.s.lb.hose.connected, phase: x.s.lb.phase };
    });
    check('LNG bunkering page: part A attested, tested and signed from the buttons, the hose connected', /BUNKER SAFETY CHECKLIST/.test(lbA.a) && /ROAD TANKER/.test(lbA.a) && lbA.n0 >= 8 && lbA.cA && lbA.cC && lbA.signA === 1 && lbA.connected === 1 && lbA.phase === 'connected' && /tanker connected/.test(lbA.b), JSON.stringify({ phase: lbA.phase, signA: lbA.signA }));
    const tvA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(5); ers.ui.go('torsion'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, paths = document.querySelectorAll('#page path').length; x.telegraph(6); for (let i = 0; i < 60 && Math.abs(x.s.me.rpm) > 52; i++) x.run(5); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, paths, passes: x.s.tv.passes, dur: x.s.tv.hist[0] ? x.s.tv.hist[0].dur : -1, rpm: Math.abs(x.s.me.rpm) };
    });
    check('torsional vibration page: the curve and limits drawn, the passage down logged with its time', /VIBRATORY STRESS/.test(tvA.a) && /barred 52-60/.test(tvA.a) && tvA.paths >= 3 && tvA.passes >= 1 && tvA.dur > 0 && tvA.dur <= 60 && /last passage/.test(tvA.b), JSON.stringify({ passes: tvA.passes, dur: tvA.dur, rpm: tvA.rpm }));
    const ckA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.s.ck.wear[3] = 0.17; x.s.ck.hist = []; x.s.ck.n = 0; x.s.mt.rate = 60;
      x.set('v.meStartV', 0, null); x.motor('lop1', 'stop'); x.motor('lop2', 'stop'); x.s.mec.tgEngaged = 1; x.s.mec.tStop = 3000; x.run(5); ers.ui.go('crank'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^TAKE DEFLECTIONS$/); x.run(130); click(/^MEASURE CLEARANCES$/); x.run(100); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, n: x.s.ck.n, clr: x.s.ck.clr[3], unl: x.s.ck.hist[0] ? x.s.ck.hist[0].unl[3] : -1 };
    });
    check('crankshaft page: no record at first; deflections and clearances taken from the buttons, the record and the worn bearing shown', /no record yet/.test(ckA.a) && ckA.n === 1 && ckA.clr > 0.55 && ckA.unl === 1 && /taken at/.test(ckA.b) && /change against the baseline/.test(ckA.b) && !/no record yet/.test(ckA.b));
    const cxA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(5); ers.ui.go('crankcase'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      x.fault('omd_fail', 1); x.fault('xhd4', 1); x.s.lo.om[3] = 2.5; x.run(20); btn(/^MUSTER FIRE PARTY$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); await new Promise((r) => setTimeout(r, 500));
      const d = document.querySelector('#page path') ? document.querySelector('#page path').getAttribute('d') : '';
      return { a, b: document.querySelector('#page').textContent, n: x.s.cx.n, fp: x.s.cx.fireParty, sd: x.s.mec.sd, d: d.length };
    });
    check('crankcase page: no explosion at first; the explosion shown with its peak and curve, the fire party mustered from the button', /no explosion so far/.test(cxA.a) && cxA.n === 1 && cxA.sd === 1 && /primary explosion at unit 4/.test(cxA.b) && /peak 0\.\d+ bar/.test(cxA.b) && cxA.d > 200 && cxA.fp === 1);
    const esA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); x.fault('ese_o2cell', 1); ers.ui.go('ese'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^BUMP TEST 1$/); click(/^BUMP TEST 2$/); click(/^FAN ON$/); click(/^ATTENDANT$/); x.run(3); await new Promise((r) => setTimeout(r, 400));
      return { a, b: document.querySelector('#page').textContent, m1: x.s.ese.meters[0].fit, m2: x.s.ese.meters[1].fit, fan: x.s.ese.sp.w1p.fan, att: x.s.ese.permit.attendant };
    });
    check('enclosed space page: no bump test at first; both meters bump-tested from the buttons (meter 1 fails), the fan started and the attendant designated', /no bump test yet/.test(esA.a) && esA.m1 === 0 && esA.m2 === 1 && /FAILED/.test(esA.b) && /passed/.test(esA.b) && esA.fan === 1 && esA.att === 1);
    const flA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(5); ers.ui.go('flooding'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.fault('fld_swpipe', 0.5); x.run(120); click(/^OPEN$/); click(/^WTD SHUT$/); click(/^ISOLATE SW LINE/); x.run(130); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, emerg: x.s.v.blgEmerg, wtd: x.s.fld.wtd, iso: x.s.fld.isolated, z: x.s.fld.z, h: +document.querySelector('#page rect[fill="#1e5f9a"]').getAttribute('height') };
    });
    check('flooding page: no flooding at first; the water drawn, the emergency suction opened, the door shut and the line isolated from the buttons', /no flooding/.test(flA.a) && flA.emerg === 1 && flA.wtd === 0 && flA.iso === 1 && flA.z > 2.3 && flA.h > 2 && /isolated/.test(flA.b));
    const bsA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/standby.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('bess'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^CLOSE$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^PEAK SHAVING$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, cb: x.s.bs.cb, mode: x.s.bs.mode, p: x.s.bs.p };
    });
    check('battery page: on stand-by at first; CLOSE and PEAK SHAVING from the buttons put the pack on the board and charging in the quiet', /stand-by: on the board, carrying nothing|stand-by/.test(bsA.a) && bsA.cb === 1 && bsA.mode === 'peak' && bsA.p < -50 && /peak shaving: the sets kept/.test(bsA.b));
    const skA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); ers.ui.go('seakeeping'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^BEAM SEA$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); for (let i = 0; i < 10; i++) btn(/^\+$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); for (let i = 0; i < 10; i++) btn(/^\+$/)[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(240); await new Promise((r) => setTimeout(r, 500));
      btn(/^ADVISE THE BRIDGE/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 300));
      return { a, b: document.querySelector('#page').textContent, hs: x.s.env.hs, tw: x.s.env.tw, alpha: x.s.sk.alpha, roll: x.s.sk.rollAmp, advised: x.s.sk.advised };
    });
    check('heavy weather page: calm at first; the sea set on the beam from the buttons (5 m, 16 s), the roll built up, the bridge advised', /T\u1d07/.test(skA.a) && skA.hs === 5 && skA.tw === 16 && Math.abs(skA.alpha - 90) < 1 && skA.roll > 10 && skA.advised === 1 && /answering in/.test(skA.b));
    const bmA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.set('stm.brn.auto', 0, null); x.set('stm.brn.sw', 0, null); x.run(120); ers.ui.go('burner'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^PURGE BY HAND$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, state: x.s.stm.brn.state, postMan: x.s.bm.postMan, fan: x.s.m.bfd.cmd };
    });
    check('burner page: the standing boiler shown; PURGE BY HAND starts the fan and the purge count', /standing/.test(bmA.a) && bmA.state === 'off' && bmA.postMan === 1 && bmA.fan === 1 && /purge by hand/.test(bmA.b));
    const scA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/standby.json')).text()); x.set('mec.loc', 'ecr', null); x.s.sc.ii = [4, 4, 4]; x.run(2); ers.ui.go('shortcircuit'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const plus = btn(/^\+$/); for (let i = 0; i < 14; i++) for (const b of plus) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.run(1); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, ii: x.s.sc.ii.slice(), paths: document.querySelectorAll('#page path').length };
    });
    check('short-circuit page: the verdict NOT SELECTIVE at 4 x In; the + buttons raise the instantaneous elements to 11 and the verdicts turn selective; the curves drawn', /NOT SELECTIVE/.test(scA.a) && scA.ii.every((v) => v === 11) && !/NOT SELECTIVE/.test(scA.b) && /selective/.test(scA.b) && scA.paths >= 2);
    const slA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); Object.assign(x.s.stl, { x: 0, xSet: 0, p: 0, m: 0, tWall: 10, mCond: 0, drain: 0, warm: 0, hammers: 0, damaged: 0, events: [] }); x.run(5); ers.ui.go('steamline'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^OPEN$/); click(/^CRACK/); x.run(180); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, drain: x.s.stl.drain, xv: x.s.stl.x, tw: x.s.stl.tWall, hammers: x.s.stl.hammers };
    });
    check('deck steam line page: cold and shut at first; drains opened and the valve cracked from the buttons, the wall warming, no hammer', /cold line: open the drains/.test(slA.a) && slA.drain === 1 && Math.abs(slA.xv - 0.08) < 0.01 && slA.tw > 30 && slA.hammers === 0 && /cracked: warming/.test(slA.b));
    const vbA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.fault('vib_bear_swp1', 0.4); x.run(2); ers.ui.go('vibration'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^DE$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, v: x.s.vm.m.swp1.v, sp: x.s.vm.spectrum && x.s.vm.spectrum.id };
    });
    check('vibration page: no measurement at first; DE on the SW pump reads it into the record, the spectrum names the bearing', /no measurement yet/.test(vbA.a) && vbA.v > 2.8 && vbA.sp === 'swp1' && /a bearing defect/.test(vbA.b) && /zone C/.test(vbA.b), `${vbA.v} ${vbA.sp}`);
    const fqA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.fault('fq_incompat', 0.8); x.run(2); ers.ui.go('fuelq'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^BUNKER S$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^DELIVERY$/)[1].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^50:50$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      btn(/^START TEST$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(3700); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, on: x.s.fq.test.on, log: x.s.fq.test.log.length ? x.s.fq.test.log[0].rating : 0 };
    });
    check('fuel quality page: no spot test at first; samples, mix and START TEST from the buttons run the test to its rating after the hour', /no spot test yet/.test(fqA.a) && fqA.on === 0 && fqA.log >= 4 && /rating 4|rating 5/.test(fqA.b) && /incompatible/.test(fqA.b), JSON.stringify({ on: fqA.on, rating: fqA.log }));
    const ewA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.set('fo.sel', 0, null); x.valve('scrSea', 1); x.valve('scrOvb', 1); x.valve('scrRec', 0); if (!x.s.m.scrp2.on) x.motor('scrp2', 'start'); x.set('egc.mode', 'open', null); x.run(30); x.set('egc.damper', 1, null); x.run(900); ers.ui.go('egcwash'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^BAN ON$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(120); await new Promise((r) => setTimeout(r, 400)); const b = document.querySelector('#page').textContent, ban = x.s.ew.exceed.ban;
      btn(/^CLOSED LOOP$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.valve('scrRec', 1); x.valve('scrSea', 0); x.valve('scrOvb', 0); x.run(120); await new Promise((r) => setTimeout(r, 400));
      return { a, b, c: document.querySelector('#page').textContent, ban, mode: x.s.egc.mode, after: x.s.ew.exceed.ban, recs: x.s.ew.rec.length, pH: x.s.ew.pHout, lim: x.s.ew.pHlimit };
    });
    check('wash water page: open loop at sea with records; BAN ON from the button alarms the open-loop discharge, CLOSED LOOP clears it', ewA.recs >= 2 && ewA.pH > ewA.lim && /open/.test(ewA.a) && ewA.ban === 1 && /OPEN-LOOP DISCHARGE WHERE PROHIBITED/.test(ewA.b) && ewA.mode === 'closed' && ewA.after === 0 && /the mode suits the place/.test(ewA.c), JSON.stringify({ recs: ewA.recs, ban: ewA.ban, after: ewA.after }));
    const odA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('odme'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^OVERBOARD OPEN$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); const refused = x.s.od.ovb === 0;
      btn(/^SYSTEM START$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(100); btn(/^200$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(10); btn(/^OVERBOARD OPEN$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(120); await new Promise((r) => setTimeout(r, 500));
      return { a, b: document.querySelector('#page').textContent, refused, mode: x.s.od.mode, ovb: x.s.od.ovb, disch: x.s.od.discharging, rate: x.s.od.rate, recs: x.s.od.rec.length };
    });
    check('ODME page: the valve refused before the start; SYSTEM START, the pump and OVERBOARD OPEN from the buttons discharge through the monitor with records', /no records/.test(odA.a) && odA.refused && odA.mode === 'on' && odA.ovb === 1 && odA.disch === 1 && odA.rate > 0 && odA.rate < 5 && odA.recs >= 3 && /mode on/.test(odA.b), JSON.stringify({ refused: odA.refused, mode: odA.mode, rate: +odA.rate.toFixed(2), recs: odA.recs }));
    const stA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(5); ers.ui.go('strength'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const paths = [...document.querySelectorAll('#page path')].filter((p) => (p.getAttribute('d') || '').length > 100).length;
      btn(/^EMPTY$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^CHECK THE STEP$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 400));
      btn(/^FLOW-THROUGH$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 300));
      return { a, b: document.querySelector('#page').textContent, paths, whatif: x.s.str.whatif && x.s.str.whatif.id, method: x.s.str.bwe.method, sf: x.s.str.pctSF, bm: x.s.str.pctBM };
    });
    check('loading computer page: the two curves drawn; CHECK THE STEP for No.1 pair empty from the buttons, FLOW-THROUGH selected', /no check yet/.test(stA.a) && stA.paths >= 2 && stA.whatif === 'w1p+w1s' && /within the permissible values|marginal|NOT PERMISSIBLE/.test(stA.b) && stA.method === 'flow' && stA.sf > 0 && stA.bm > 0, JSON.stringify({ paths: stA.paths, whatif: stA.whatif, method: stA.method }));
    const cwA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('cow'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^COT 2P$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^ROTATION CHECK$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^BLANKS FITTED$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^START WASH$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 400));
      return { a, b: document.querySelector('#page').textContent, rot: x.s.cw.tanks['2p'].rotOk, blanks: x.s.cw.blanks, washing: x.s.cw.tanks['2p'].washing, toast: (document.querySelector('#toast') || { textContent: '' }).textContent };
    });
    check('crude oil washing page: the checks from the buttons; START WASH refused on a full tank (the toast says so)', /no record yet/.test(cwA.a) && cwA.rot === 1 && cwA.blanks === 1 && cwA.washing === 0 && /rotation checked/.test(cwA.b), JSON.stringify({ rot: cwA.rot, blanks: cwA.blanks, washing: cwA.washing }));
    const taA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('tankatm'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^COT 2S$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^PURGE PIPE$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^TANKSCOPE$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^BOTTOM$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 400));
      return { a, b: document.querySelector('#page').textContent, sel: x.s.ta.sel, out: x.s.ta.tanks['2s'].out, logged: x.s.ta.tanks['2s'].log.length, paths: document.querySelectorAll('#page path').length };
    });
    check('cargo tank atmosphere page: the tank selected, the outlet set and a tankscope reading logged from the buttons; the envelope drawn', /FLAMMABLE/.test(taA.a) && taA.sel === '2s' && taA.out === 'purge' && taA.logged === 1 && /tankscope bottom/.test(taA.b) && taA.paths >= 1, JSON.stringify({ sel: taA.sel, out: taA.out, logged: taA.logged, paths: taA.paths }));
    const fdsA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('firedet'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      x.fault('fd_galley', 1); x.run(30); await new Promise((r) => setTimeout(r, 300)); const b = document.querySelector('#page').textContent;
      btn(/^ACK$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); btn(/^05S$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^1 h$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 400));
      return { a, b, c: document.querySelector('#page').textContent, ack: x.s.fd.det['S4-02'].ack, iso: x.s.fd.det['S2-05'].iso, sel: x.s.fd.sel };
    });
    check('fire detection page: the galley alarm shown, ACK from the button, a detector selected and disconnected for an hour', /no fire signal/.test(fdsA.a) && /FIRE SIGNAL unacknowledged/.test(fdsA.b) && fdsA.ack === 1 && fdsA.sel === 'S2-05' && fdsA.iso === 1 && /disconnected for 1 h/.test(fdsA.c), JSON.stringify({ ack: fdsA.ack, iso: fdsA.iso, sel: fdsA.sel }));
    const ccsA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('cylcond'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^CALLIPER ZERO$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^\u00d710$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.set('mec.tgEngaged', 1, null); x.run(1); btn(/^SCAVENGE PORT INSPECTION$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 400));
      return { a, b: document.querySelector('#page').textContent, zeroed: x.s.cc.calliperZeroed, scale: x.s.cc.scale, insp: x.s.cc.inspections, paths: document.querySelectorAll('#page path').length };
    });
    check('cylinder condition page: the calliper zeroed, the scale set and the inspection made from the buttons', /not inspected/.test(ccsA.a) && ccsA.zeroed === 1 && ccsA.scale === 10 && ccsA.insp === 1 && /zero checked/.test(ccsA.b) && !/not inspected/.test(ccsA.b), JSON.stringify({ zeroed: ccsA.zeroed, scale: ccsA.scale, insp: ccsA.insp }));
    const epsA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('epl'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^ENGINEER$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^RELEASE THE LIMIT$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 300)); const toast = (document.querySelector('#toast') || { textContent: '' }).textContent;
      btn(/^MASTER$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^RESET THE LIMIT$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(1); await new Promise((r) => setTimeout(r, 300));
      return { a, b: document.querySelector('#page').textContent, override: x.s.ep.override, toast, paths: document.querySelectorAll('#page path').length };
    });
    check('power limitation page: the release refused to an engineer from the buttons, the limit still in force, the diagram drawn', /LIMITED POWER/.test(epsA.a) && epsA.override === 0 && /no entry/.test(epsA.b) && epsA.paths >= 1, JSON.stringify({ override: epsA.override, toast: epsA.toast.slice(0, 40) }));
    const hvsA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); ers.ui.go('hvsc'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/^CABLE$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^BOND$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^EARTHING SWITCH$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^PILOT TEST$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); btn(/^REQUEST ENERGISING$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(25); await new Promise((r) => setTimeout(r, 400));
      return { a, b: document.querySelector('#page').textContent, cable: x.s.hv.cable, earth: x.s.hv.earth, pilot: x.s.hv.pilot, live: x.s.hv.live };
    });
    check('shore connection page: the connection made in order from the buttons and the cable energised', /no log entry/.test(hvsA.a) && hvsA.cable === 1 && hvsA.earth === 0 && hvsA.pilot === 1 && hvsA.live === 1 && /cable live/.test(hvsA.b), JSON.stringify({ cable: hvsA.cable, earth: hvsA.earth, pilot: hvsA.pilot, live: hvsA.live }));
    const bvA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/dock.json')).text()); x.run(2); ers.ui.go('blrsurvey'); await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn')), click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^FILL 25/); await new Promise((r) => setTimeout(r, 200)); const refused = (document.querySelector('#toast') || { textContent: '' }).textContent, on0 = x.s.bv.hy.on; x.valve('blrFeedV', 0); click(/^SURVEYOR$/); click(/^FILL 25/); x.run(340); click(/^FILL 25/); click(/^GAG No.1$/); click(/^GAG No.2$/); x.valve('stmVent', 0); click(/^TEST PUMP$/); x.run(150); await new Promise((r) => setTimeout(r, 400));
      const h = x.s.bv.hy; return { a, b: document.querySelector('#page').textContent, refused, on0, full: h.full, p: h.p, gags: x.s.bv.sv.map((v) => v.gag).join(''), line: document.querySelector('#page polyline').getAttribute('points').split(' ').length };
    });
    check('boiler survey page: the filling refused with the feed valve open, then the boiler filled, both valves gagged and the pressure raised from the buttons, the trace drawn', /THE CALENDAR/.test(bvA.a) && /COLD/.test(bvA.a) && bvA.on0 === 0 && bvA.full === 1 && bvA.p > 2 && bvA.gags === '11' && /FULL OF WATER/.test(bvA.b) && /GAGGED/.test(bvA.b) && bvA.line > 10, JSON.stringify({ refused: bvA.refused.slice(0, 40), p: +bvA.p.toFixed(2), points: bvA.line }));
    const camA = await ins.evaluate(async () => {
      const x = ers.sim, wait = (ms) => new Promise((r) => setTimeout(r, ms)); x.restore(await (await fetch('ics/inport.json')).text()); x.s.env.smz = 1; x.s.clock = 36000; x.run(5); ers.ui.go('cctv'); await wait(3500);
      const mean = (c) => { if (!c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 0; for (let i = 0; i < d.length; i += 40) a += d[i]; return a / (d.length / 40); }, big = document.querySelector('#page #cm');
      const m0 = mean(big), tiles = [...document.querySelectorAll('.cam-tile canvas')].filter((c) => mean(c) > 12).length; document.querySelector('.cam-tile[data-id="blr"]').click(); await wait(700); const sel = x.s.cam.sel, inf = document.querySelector('#cinf').textContent; document.querySelector('[data-z="1.3"]').click(); await wait(500); const m1 = mean(big);
      x.fault('cam_net', 1); x.run(2); await wait(900); const dark = mean(big), txt = document.querySelector('#cinf').textContent; x.s.f.cam_net = 0; delete x.s.f.cam_net; x.fault('blr_damper', 0.8); x.run(90); ers.ui.go('funnel'); await wait(500);
      const btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn')), a = document.querySelector('#page').textContent; btn(/^ENTER THE SMOKE/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(400);
      return { m0, m1, tiles, sel, inf, dark, txt, a, over: x.s.fu.over, bars: [...document.querySelectorAll('#page path')].some((q) => q.getAttribute('fill') === '#ffb020' && (q.getAttribute('d') || '').length > 20), rec: x.s.fu.log.map((l) => l.text).join(' '), b: document.querySelector('#page').textContent };
    });
    check('camera monitors: ten pictures drawn, a camera chosen and zoomed, no picture with the switch failed; funnel page: the boiler named, the readings drawn, the smoke entered from the button', camA.m0 > 30 && camA.tiles === 9 && camA.sel === 'blr' && /Boiler front/.test(camA.inf) && camA.m1 > 20 && camA.dark < 20 && /network switch failed/.test(camA.txt) && /Auxiliary boiler/.test(camA.a) && camA.over > 0.9 && camA.bars && /smoke record/.test(camA.rec) && /smoke record/.test(camA.b), JSON.stringify({ m0: +camA.m0.toFixed(0), tiles: camA.tiles, m1: +camA.m1.toFixed(0), dark: +camA.dark.toFixed(0), over: camA.over }));
    const sgA = await ins.evaluate(async () => {
      const x = ers.sim, wait = (ms) => new Promise((r) => setTimeout(r, ms)), said = [], sig = document.querySelector('#sig');
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ name: 'test', lang: 'en-GB', localService: true }], speak: (u) => { said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }, cancel: () => {}, addEventListener: () => {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      x.restore(await (await fetch('ics/standby.json')).text()); x.set('mec.loc', 'ecr', null); x.run(2); await wait(400); const quiet = sig.hidden; document.querySelector('#btnVoice').click(); await wait(700); x.bridge(6); x.run(1); await wait(400); const on = sig.textContent; x.telegraph(6); x.run(1); await wait(400); const off = sig.hidden;
      x.log('BRIDGE Cargo control room: rate 2400 m\u00b3/h.', 'msg'); await wait(1300); x.fault('fire_er', 1); x.run(40); await wait(400); const fire = sig.textContent; document.querySelector('#btnVoice').click(); await wait(100); const n = said.length; x.log('BRIDGE Nothing more.', 'msg'); await wait(700);
      return { quiet, on, off, fire, said, n, dim: +document.querySelector('#dim').min };
    });
    check('audible signals and voice: the telegraph lamp until the order is answered, the fire bell; orders and messages spoken with a voice of the computer, silent when switched off', sgA.quiet && sgA.on === 'TELEGRAPH' && sgA.off && /^FIRE/.test(sgA.fire) && sgA.said.some((t) => /slow ahead/i.test(t)) && sgA.said.some((t) => /2400 cubic metres per hour/.test(t)) && sgA.said.length === sgA.n && sgA.dim === 20, JSON.stringify(sgA).slice(0, 300));
    const frA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('erfire'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const f = x.s.fire; click(/^VALVE 1/); const shut = f.pv1;
      click(/^FIRE DAMPERS: SHUT$/); click(/^FUNNEL FLAPS/); click(/^STOP BOTH FANS$/); click(/^BOUNDARY COOLING$/); click(/^ISOLATE$/); click(/^GENERAL ALARM/);
      const st = { damp: f.damp, flap: f.flap, bc: f.bc, iso: f.iso[0], evac: f.evac, fans: x.s.m.erf1.cmd + x.s.m.erf2.cmd };
      click(/^CABINET DOOR$/); click(/^VALVE 1/); click(/^VALVE 2/); x.run(40); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, shut, ...st, panel: x.s.fd.det['S1-01'].iso + 10 * x.s.fd.zone[0], cab: f.cab, used: f.used, cas: f.cas, mOut: f.mOut, co2: f.cco2 };
    });
    check('engine room fire: detection panel, boundary, persons, CO₂ cabinet; valves locked behind the cabinet door, release with time delay from the mimic', /FIRE DETECTION/i.test(frA.a) && /Purifier room/.test(frA.a) && /CABINET DOOR/.test(frA.a) && /BOUNDARY COOLING/.test(frA.a)
      && frA.shut === 0 && frA.damp === 1 && frA.flap === 1 && frA.bc === 1 && frA.iso === 1 && frA.panel === 31 && frA.evac === 1 && frA.fans === 0 && frA.cab === 1 && frA.used === 1 && frA.cas === 0 && frA.mOut > 100 && frA.co2 > 1, `${frA.mOut.toFixed(0)} kg of gas out after 40 s, ${frA.co2.toFixed(1)} % in the space, nobody in the space`);
    const swA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('sewage'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const p = x.s.wst.stp, set0 = p.set; click(/^TAKE A SAMPLE$/); click(/^\+$/); click(/^\+$/); p.clTank = 4; click(/^FILL DOSING TANK$/); click(/^PUMP AUTO$/); const auto = x.s.wst.sewAuto; click(/^PUMP AUTO$/);
      x.run(2); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, n: p.nSmp, bad: p.smp ? p.smp.bad.length : -1, dSet: p.set - set0, tank: p.clTank, auto, auto2: x.s.wst.sewAuto };
    });
    check('sewage treatment plant: chambers, dosing, discharge and sample; sample, stroke, dosing tank and pump AUTO from the mimic', /Sewage Treatment Plant/.test(swA.a) && /TREATMENT PLANT/.test(swA.a) && /HOLDING TANK/.test(swA.a) && /no sample taken yet/.test(swA.a)
      && swA.n === 1 && swA.bad === 0 && /sample No\.1/.test(swA.t1) && /20 mg\/l/.test(swA.t1) && Math.abs(swA.dSet - 0.04) < 1e-9 && swA.tank > 24.9 && swA.auto === 0 && swA.auto2 === 1, `stroke +${Math.round(100 * swA.dSet)} %, dosing tank ${swA.tank.toFixed(1)} l`);
    const emA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(5); ers.ui.go('emgen'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^TEST: SIMULATE BLACK-OUT$/); x.run(20); const src = x.s.el.esb.src, tc = x.s.el.edg.tConn;
      click(/^TEST: SIMULATE BLACK-OUT$/); x.run(90); const ph = x.s.el.edg.phase;
      click(/^AUTO STAND-BY$/); x.run(1); const auto = x.s.el.edg.auto;
      click(/^HYDRAULIC START$/); x.run(15); const hyd = x.s.el.edg.starts.slice(-1)[0].h, acc = x.s.el.edg.acc;
      click(/^HAND PUMP$/); x.run(35); const acc2 = x.s.el.edg.acc; click(/^STOP$/); x.run(5); click(/^AUTO STAND-BY$/); x.run(1); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, src, tc, ph, auto, hyd, acc, acc2, auto2: x.s.el.edg.auto, lines: document.querySelectorAll('#page polyline').length };
    });
    check('emergency generator: engine, starting, fuel, room, switchboard and record of starts; black-out test, hydraulic start and hand pump from the mimic', /Emergency Generator/.test(emA.a) && /STARTING/.test(emA.a) && /LAST STARTS/.test(emA.a) && /EMERGENCY SWITCHBOARD/.test(emA.a) && /STOPPED/.test(emA.a)
      && emA.src === 'edg' && emA.tc > 5 && emA.tc < 45 && emA.ph === 'stop' && emA.auto === 0 && emA.hyd === 'hyd' && emA.acc === 130 && Math.abs(emA.acc2 - 190) < 0.5 && emA.auto2 === 1 && /hydraulic/.test(emA.t1) && /battery/.test(emA.t1) && emA.lines >= 2, `on load ${emA.tc.toFixed(1)} s after the simulated black-out`);
    const caA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.s.air.ca.wet = 0.03; x.run(5); ers.ui.go('ctlair'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/DRAIN THE LOW POINTS/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); const n = x.s.air.ca.drainN, wet = x.s.air.ca.wet;
      x.fault('ca_rv1', 1); x.run(200); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, n, wet, rv: x.s.air.ca.rv, p: x.s.air.pCtl, lines: document.querySelectorAll('#page polyline').length };
    });
    check('control air: reducing station, filter, drier, receiver, record, water in the lines and the pneumatic valves; low points drained from the mimic', /Control Air/.test(caA.a) && /REDUCING STATION/.test(caA.a) && /PNEUMATIC CONTROL VALVES/.test(caA.a) && /WATER IN THE LINES/.test(caA.a) && /Supplied by No\.1 reducing valve/.test(caA.a) && /the valves stick and are slow/.test(caA.a)
      && caA.n === 1 && Math.abs(caA.wet - 0.0045) < 0.0003 && caA.rv === 2 && caA.p > 6.4 && caA.p < 6.6 && /Supplied by the STAND-BY reducing valve/.test(caA.t1) && /drained 1×/.test(caA.t1) && caA.lines >= 2, `${caA.p.toFixed(2)} bar on the stand-by valve`);
    const owA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.s.blg.hold = 14; x.run(5); ers.ui.go('owssys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      x.motor('owsp', 'start'); x.run(30); click(/^TEST$/); x.run(10); const tw = x.s.ows.tw, n = x.s.ows.testN; x.run(30);
      click(/OIL OUT BY HAND/); x.run(2); const man = x.s.ows.man; click(/OIL OUT BY HAND/); x.run(2); const man2 = x.s.ows.man;
      x.valve('owsOvb', 1, 'OWS overboard discharge valve'); x.run(120); const q = x.s.ows.qOvb, ppm = x.s.blg.ppm;
      click(/CLEAN THE CELL/); x.run(5); const st = x.s.ows.st; x.run(70); await new Promise((r) => setTimeout(r, 400));
      const t1 = document.querySelector('#page').textContent;
      return { a, t1, tw, n, man, man2, q, ppm, st, cell: x.s.ows.cell, rec: x.s.ows.rec.length, lines: document.querySelectorAll('#page polyline').length };
    });
    check('oily water separator: holding tank, both stages, 15 ppm alarm and recorder; test, oil discharge by hand and cell cleaning from the mimic', /Oily Water Separator & 15 ppm Alarm/.test(owA.a) && /BILGE HOLDING TANK/.test(owA.a) && /COALESCER/.test(owA.a) && /RECORDER OF THE 15 PPM ALARM/.test(owA.a) && /not tested yet/.test(owA.a)
      && owA.tw === 0 && owA.n === 1 && owA.man === 1 && owA.man2 === 0 && owA.q === 2.5 && owA.ppm > 3 && owA.ppm < 12 && owA.st === 2 && owA.cell < 0.001 && /tested 1×: valve moved/.test(owA.t1) && /OVERBOARD/.test(owA.t1) && /test/.test(owA.t1) && owA.rec >= 5 && owA.lines >= 2, `${owA.ppm.toFixed(1)} ppm overboard, ${owA.rec} recorder entries`);
    const egA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); const e = x.s.stm.ege; e.dry = 0.26; x.s.stm.egeSoot = e.dry + e.oily; x.run(60); ers.ui.go('egesys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, dp0 = e.dp, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.textContent.trim()) && g.classList.contains('btn'));
      btn(/SOOT BLOW/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(5); const on = x.s.stm.sootBlow > 0; x.run(100); const dp1 = e.dp, dry = e.dry;
      e.dry = 0.25; e.oily = 0.4; x.fault('ege_fire', 1); x.run(60); await new Promise((r) => setTimeout(r, 400));
      const hot = x.s.stm.tEgeOut - x.s.me.tTcOut;
      return { a, dp0, dp1, dry, on, hot, lit: e.lit, lines: document.querySelectorAll('#page polyline').length };
    });
    check('exhaust gas economiser: gas and water side with soot, ignition temperature and circulation; soot blown from the mimic, a soot fire shows as an outlet hotter than the inlet', /Exhaust Gas Economiser: Gas Side, Soot & Circulation/.test(egA.a) && /SOOT ON THE TUBES/.test(egA.a) && /Clean boiler at this flow/.test(egA.a) && /Circulation \/ steam/.test(egA.a) && /GAS OUTLET HOTTER THAN INLET/.test(egA.a)
      && egA.on && egA.dp0 > 250 && egA.dp1 < 0.5 * egA.dp0 && egA.dry < 0.02 && egA.lit === 1 && egA.hot > 100 && egA.lines >= 3, `pressure loss ${egA.dp0.toFixed(0)} → ${egA.dp1.toFixed(0)} mm WC; fire: outlet ${egA.hot.toFixed(0)} K above the inlet`);
    const foA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(60); ers.ui.go('fosys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.querySelector('text').textContent.trim()));
      const p0 = x.s.fo.sys.pBox; x.fault('fo_fm', 0.8); x.run(120); await new Promise((r) => setTimeout(r, 400)); const p1 = x.s.fo.sys.pBox, t1 = document.querySelector('#page').textContent;
      [...document.querySelectorAll('#page g.valve')].find((g) => /By-pass of the FO flow meter/.test(g.textContent)).dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(60); const byp = x.s.v.foFmByp, p2 = x.s.fo.sys.pBox;
      const no2 = btn(/^No\.2$/); no2[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); no2[1].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); const htr = x.s.fo.sys.htr, fine = x.s.fo.sys.fine;
      btn(/^COOLER$/)[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(2); const cool = x.s.fo.sys.cool; await new Promise((r) => setTimeout(r, 300));
      return { a, t1, p0, p1, p2, byp, htr, fine, cool, lines: document.querySelectorAll('#page polyline').length };
    });
    check('fuel oil module: pressures round the module, venting box and flows; a blocked flow meter is by-passed, heater, filter chamber and cooler are changed from the mimic', /Fuel Oil Module: Pressures, Venting Box & Circulation/.test(foA.a) && /SUPPLY AND CIRCULATION MODULE/.test(foA.a) && /PRESSURES AROUND THE MODULE/.test(foA.a)
      && foA.p0 > 3.4 && foA.p1 < 1 && /deaerating valve: blowing/.test(foA.t1) && foA.byp === 1 && foA.p2 > 3.4 && foA.htr === 2 && foA.fine === 2 && foA.cool === 1 && foA.lines >= 3, `venting box ${foA.p0.toFixed(2)} → ${foA.p1.toFixed(2)} → ${foA.p2.toFixed(2)} bar`);
    const jwA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(60); ers.ui.go('jwsys'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.querySelector('text').textContent.trim()));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const e0 = x.s.ht.exp; x.fault('jw_gas', 1); x.run(300); await new Promise((r) => setTimeout(r, 500)); const gas = x.s.ht.gasOut, e1 = x.s.ht.exp, al = !!(x.s.al.st['ME-JW-GAS'] && x.s.al.st['ME-JW-GAS'].a);
      click(/^CUT 5$/); x.run(5); const cut5 = x.s.me.cyl[4].cut; click(/^CUT 5$/); x.run(2); const back = x.s.me.cyl[4].cut;
      click(/^VENT COCKS$/); x.run(3); const vent = x.s.v.htVent; click(/^VENT COCKS$/); x.run(2); await new Promise((r) => setTimeout(r, 300));
      return { a, gas, de: e1 - e0, al, cut5, back, vent, shut: x.s.v.htVent, cuts: btn(/^CUT [1-6]$/).length, lines: document.querySelectorAll('#page polyline').length };
    });
    check('jacket water: expansion tank, pressures and boiling point, deaerating tank; gas shows, a cylinder is cut out and the vent cocks opened from the mimic', /Jacket Water: Expansion Tank, Pressure & Gas/.test(jwA.a) && /DEAERATING TANK/.test(jwA.a)
      && jwA.al && jwA.gas > 0.2e-3 && jwA.de > 0.02 && jwA.cut5 === 1 && !jwA.back && jwA.vent === 1 && !jwA.shut && jwA.cuts === 6 && jwA.lines >= 3, `gas ${(jwA.gas * 1000).toFixed(2)} l/s, level +${(jwA.de * 100).toFixed(1)} %`);
    const fdA = await ins.evaluate(async () => {
      const x = ers.sim; x.restore(await (await fetch('ics/inport.json')).text()); x.run(300); ers.ui.go('feed'); await new Promise((r) => setTimeout(r, 600));
      const a = document.querySelector('#page').textContent, btn = (re) => [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && re.test(g.querySelector('text').textContent.trim()));
      const click = (re) => btn(re)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(/^WATER COCK$/); click(/^DRAIN COCK$/); x.run(5); await new Promise((r) => setTimeout(r, 500)); const t1 = document.querySelector('#page').textContent, g1 = { ...x.s.stm.gg };
      click(/^STEAM COCK$/); click(/^WATER COCK$/); x.run(5); await new Promise((r) => setTimeout(r, 500)); const t2 = document.querySelector('#page').textContent;
      click(/^DRAIN COCK$/); click(/^STEAM COCK$/); click(/^SINGLE ELEMENT$/); x.run(10); await new Promise((r) => setTimeout(r, 500));
      return { a, t1, t2, g1, seen: x.s.stm.gg.seen, gl: x.s.stm.gg.lvl, lvl: x.s.stm.lvl, lc2: x.s.stm.lc2, d: x.s.stm.gg.d, lines: document.querySelectorAll('#page polyline').length };
    });
    check('boiler water level and feed: gauge glass with its cocks, record of level, steam and feed, pump curve and hotwell; the glass is blown down from the mimic', /Boiler Water Level & Feed/.test(fdA.a) && /GAUGE GLASS AND LEVEL INDICATION/.test(fdA.a) && /LEVEL CONTROL/.test(fdA.a) && /FEED PUMPS: CURVE AGAINST THE DRUM PRESSURE/.test(fdA.a) && /HOTWELL AND FEED PUMP SUCTION/.test(fdA.a)
      && fdA.g1.w === 0 && fdA.g1.d === 1 && /From the drain: steam/.test(fdA.t1) && /From the drain: water/.test(fdA.t2) && fdA.seen === 3 && fdA.d === 0 && Math.abs(fdA.gl - fdA.lvl) < 2 && fdA.lc2 === 0 && fdA.lines >= 6, `glass ${fdA.gl.toFixed(1)} %, drum ${fdA.lvl.toFixed(1)} %`);
    const ccA = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.s.env.tSea = 30; x.fault('cc1_plug', 0.8); x.run(600); ers.ui.go('coolers'); await new Promise((r) => setTimeout(r, 600)); const a = document.querySelector('#page').textContent, c = x.s.sw.c, q0 = c[0].q; const b = [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && /^BACK-FLUSH$/.test(g.querySelector('text').textContent.trim())); b[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(120); await new Promise((r) => setTimeout(r, 600)); const txt = document.querySelector('#page').textContent; return { a, txt, btn: b.length, q0, q1: c[0].q, q2: c[1].q, bf: x.s.sw.bf[0], plug: x.s.f.cc1_plug || 0, lines: document.querySelectorAll('#page polyline').length }; });
    check('central coolers: both coolers with temperatures, flows and pressure drops, pump curve and temperature profile; back-flushing from the mimic clears a blocked inlet', /Central Coolers & Sea Water System/.test(ccA.a) && /No\.1 CENTRAL COOLER/.test(ccA.a) && /No\.2 CENTRAL COOLER/.test(ccA.a) && /TEMPERATURES ALONG THE PLATES/.test(ccA.a) && /Of the clean value\s*100\s*%/.test(ccA.a) && ccA.btn === 2 && ccA.q0 < 0.4 * ccA.q2 && ccA.bf === 1 && ccA.plug === 0 && ccA.q1 > 2 * ccA.q0 && /SEA WATER REVERSED/.test(ccA.txt) && ccA.lines >= 7, `No.1 ${ccA.q0.toFixed(0)} -> ${ccA.q1.toFixed(0)} m3/h, No.2 ${ccA.q2.toFixed(0)} m3/h`);
    const fmA = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(5); ers.ui.go('firemain'); await new Promise((r) => setTimeout(r, 500)); const a = document.querySelector('#page').textContent; x.motor('firep', 'start'); x.run(30); const b = [...document.querySelectorAll('#page g')].filter((g) => g.querySelector('text') && /^NO HOSE$/.test(g.querySelector('text').textContent.trim())); for (let k = 0; k < 2; k++) b[b.length - 1].dispatchEvent(new MouseEvent('click', { bubbles: true })); x.run(30); await new Promise((r) => setTimeout(r, 600)); const f = x.s.fm; return { a, txt: document.querySelector('#page').textContent, btn: b.length, h: f.h.join(''), q: f.qHose, p: f.pDeck, lines: document.querySelectorAll('#page polyline, #page path').length }; });
    check('fire main: ship profile with six hydrant stations, pump curves and the suction of the emergency pump; hoses opened on the mimic take their water', /Fire Main & Emergency Fire Pump/.test(fmA.a) && /ISOLATING VALVE/.test(fmA.a) && /SECTION VALVE/.test(fmA.a) && /SHORE CONNECTION/.test(fmA.a) && fmA.btn === 6 && fmA.h.replace(/0/g, '') === '2' && fmA.q > 30 && fmA.p > 7 && /2 HOSES/.test(fmA.txt) && fmA.lines > 10, `${fmA.q.toFixed(0)} m3/h through two hoses, ${fmA.p.toFixed(1)} bar in the deck main`);
    const tm1 = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(20); ers.ui.go('tcmap'); await new Promise((r) => setTimeout(r, 600)); const me = x.s.me; return { txt: document.querySelector('#page').textContent, lines: document.querySelectorAll('#page polyline').length, x: me.tcX, xs: me.tcXs, surge: me.surge }; });
    const tm2 = await ins.evaluate(async () => { const x = ers.sim; x.fault('tc_comp_foul', 0.8); x.run(120); await new Promise((r) => setTimeout(r, 600)); const me = x.s.me; return { txt: document.querySelector('#page').textContent, surge: me.surge, n: me.nSurge, bar: document.querySelector('#alarmbar') ? document.querySelector('#alarmbar').textContent : document.body.textContent }; });
    check('turbocharger compressor map: speed lines, surge line and working point; a fouled compressor surges and the page counts the cycles', /COMPRESSOR MAP/.test(tm1.txt) && /SURGE LINE/.test(tm1.txt) && /Flow above the surge line1\d\.\d %/.test(tm1.txt) && /Pressure rise against the map-?0\.\d %/.test(tm1.txt) && tm1.lines >= 14 && !tm1.surge && tm1.x > tm1.xs + 0.1 && !!tm2.surge && tm2.n > 20 && /ME-TC-SURGE|Turbocharger surging/.test(tm2.bar) && /Surge cycles counted\d\d/.test(tm2.txt), `flow ${(100 * tm1.x).toFixed(0)} % of the design flow, surge line at ${(100 * tm1.xs).toFixed(0)} %; fouled: ${tm2.n.toFixed(0)} surge cycles in two minutes`);
    const sf1 = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(20); ers.ui.go('shaft'); await new Promise((r) => setTimeout(r, 600)); const q = x.s.sft; return { txt: document.querySelector('#page').textContent, dp: q.dp, t: q.tAft }; });
    const sf2 = await ins.evaluate(async () => { const x = ers.sim; x.fault('st_seal', 1); x.run(120); await new Promise((r) => setTimeout(r, 500)); const a = document.querySelector('#page').textContent; x.valve('stHigh', 0); x.run(3); x.valve('stLow', 1); x.run(300); await new Promise((r) => setTimeout(r, 500)); return { a, b: document.querySelector('#page').textContent, dp: x.s.sft.dp }; });
    check('shaft line: stern tube with gravity tanks, bearings and friction chart; a leaking aft seal sends oil to the sea on the HIGH tank and lets water in on the LOW tank', /SHAFT LINE \(SEEN FROM STARBOARD\)/.test(sf1.txt) && /HIGH TANK/.test(sf1.txt) && /INTERMEDIATE BEARING/.test(sf1.txt) && /aft seal tight/.test(sf1.txt) && /HIGH tank in use/.test(sf1.txt) && sf1.dp > 0.25 && sf1.dp < 0.4 && /OIL OUT \d+/.test(sf2.a) && /WATER IN \d+|SEA WATER INTO THE OIL/.test(sf2.b) && /LOW tank in use/.test(sf2.b) && sf2.dp < 0, `oil ${sf1.dp.toFixed(2)} bar above the sea, aft bearing ${sf1.t.toFixed(0)} °C; on the LOW tank ${sf2.dp.toFixed(2)} bar`);
    const hp1 = await ins.evaluate(async () => { const x = ers.sim; x.restore(await (await fetch('ics/sea.json')).text()); x.run(20); ers.ui.go('hps'); await new Promise((r) => setTimeout(r, 600)); const h = x.s.hps; return { txt: document.querySelector('#page').textContent, p: h.p, u: h.u[0] }; });
    const hp2 = await ins.evaluate(async () => { const x = ers.sim; x.fault('hps_pump', 1); x.run(600); await new Promise((r) => setTimeout(r, 500)); const h = x.s.hps, r = { txt: document.querySelector('#page').textContent, load: x.s.me.load, lim: h.limOn, u: h.u.slice() }; x.restore(await (await fetch('ics/inport.json')).text()); return r; });
    check('hydraulic power supply: pumps, accumulator block, cylinder units and oil balance; with a main pump out the page shows the load limit', /HYDRAULIC POWER SUPPLY UNIT/.test(hp1.txt) && /SAFETY AND ACCUMULATOR BLOCK/.test(hp1.txt) && /HCU 6/.test(hp1.txt) && /3 main pumps: the full load can be carried/.test(hp1.txt) && Math.abs(hp1.p - 300) < 2 && hp1.u > 0.5 && hp1.u < 0.9 && /FAILED/.test(hp2.txt) && /2 main pumps: about \d+ % load can be carried/.test(hp2.txt) && /Fuel index limited to/.test(hp2.txt) && !!hp2.lim && hp2.load > 58 && hp2.load < 72 && hp2.u[1] < 0.02, `${hp1.p.toFixed(0)} bar, stroke ${(hp1.u * 100).toFixed(0)} %; pump out: ${hp2.load.toFixed(0)} % load`);
    check('no script errors on the instructor station', errs.length === 0, errs.slice(0, 3).join(' | '));

    // ---------------- training programmes, groups, assessment, records ----------------
    await training(browser, URL, PIN, check);
    await drills(browser, URL, PIN, check);
    await controls(browser, URL, check);
    const talking = await chromium.launch({ args: ARGS }); try { await calls(talking, URL, PIN, check, '', PORT + 1); } finally { await talking.close(); }      // with the artificial microphone of the browser
    const walking = await chromium.launch({ args: GLARGS }); try { await rounds(walking, URL, PIN, check); await exams(walking, URL, PIN, check); await courses(walking, URL, PIN, check); await recordings(walking, URL, PIN, check); } finally { await walking.close(); }      // with the graphics computed by the processor
    await fullClass(browser, check);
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

    // ---------------- one plant on a second screen of the same station ----------------
    const lerr = [], watch = (pg, who) => pg.on('pageerror', (e) => lerr.push(who + ': ' + e.message));
    const ready = (pg) => pg.waitForFunction(() => window.ers && window.ers.net.available === true, null, { timeout: 15000 });
    const synced = (pg) => pg.waitForFunction(() => ers.link.synced, null, { timeout: 10000 }).catch(() => {});
    const hctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const host = await hctx.newPage(); watch(host, 'plant station');
    await host.goto(URL + '#overview'); await ready(host);
    await host.evaluate(() => ers.ui.loadIC('sea')); await host.waitForTimeout(500);
    const hid = await host.evaluate(() => ers.net.id);
    const scr = await hctx.newPage(); watch(scr, 'second screen');
    await scr.goto(URL + '?screen=' + hid + '#msb'); await synced(scr);
    check('second screen shows the plant of the first window', await scr.evaluate(() => ers.link.synced && ers.link.role === 'screen' && ers.sim.s.name === 'Full away at sea'), await scr.evaluate(() => ers.sim.s.name));
    const t1 = await scr.evaluate(() => ers.sim.s.t); await scr.waitForTimeout(2000); const t2 = await scr.evaluate(() => ers.sim.s.t);
    check('second screen follows in real time', t2 - t1 > 1.2 && t2 - t1 < 2.9, `${(t2 - t1).toFixed(2)} s of plant time in 2 s`);
    await scr.evaluate(() => ers.sim.motor('swp2', 'start')); await scr.waitForTimeout(700);
    check('pump started from the second screen', await host.evaluate(() => ers.sim.s.m.swp2.cmd === 1) && await scr.evaluate(() => ers.sim.s.m.swp2.cmd === 1));
    // the buttons of a page are pressed with the mouse: what they do must arrive at the plant, whichever window they are in
    const pushIn = async (pg, page, text) => { await pg.evaluate((p) => ers.ui.go(p), page); await pg.waitForTimeout(300); await pg.locator('#page').getByText(text, { exact: true }).first().click({ force: true }); await pg.waitForTimeout(700); };
    await pushIn(scr, 'gasdet', 'FLUSH LINES'); await pushIn(scr, 'logbook', 'TAKE READINGS NOW'); await pushIn(scr, 'sewage', '+'); await pushIn(scr, 'strength', 'DILUTION');
    check('buttons of the system pages work from the second screen and are in the recording', await host.evaluate(() => ers.sim.s.gd.flushing === 1 && ers.sim.s.readings.length === 1 && ers.sim.s.str.bwe.method === 'dilution' && ers.rec.cmds.filter((c) => c.m === 'act').length === 3 && ers.rec.cmds.some((c) => c.m === 'sewage')) && await scr.evaluate(() => ers.sim.s.readings.length === 1 && ers.sim.s.gd.flushing === 1), await host.evaluate(() => ers.rec.cmds.slice(-5).map((c) => `${c.m} ${c.a.slice(0, 2).join(' ')}`).join(', ')));
    await scr.evaluate(() => { ers.sim.frozen = true; }); await scr.waitForTimeout(600);
    check('freeze from the second screen', await host.evaluate(() => ers.sim.frozen === true) && await scr.evaluate(() => ers.sim.frozen === true));
    await scr.evaluate(() => { ers.sim.frozen = false; }); await scr.waitForTimeout(400);
    await scr.evaluate(() => ers.ui.loadIC('standby')); await scr.waitForTimeout(1800);
    check('initial condition loaded from the second screen', await host.evaluate(() => ers.sim.s.name) === 'Stand-by for departure' && await scr.evaluate(() => ers.sim.s.name) === 'Stand-by for departure');
    check('event log identical on both screens', await scr.evaluate(() => ers.sim.s.log.length) === await host.evaluate(() => ers.sim.s.log.length));

    // ---------------- watch team: engine room and bridge stations on the plant of the host ----------------
    await host.evaluate(() => ers.link.setCode('4711')); await host.waitForTimeout(2600);
    const mem = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); watch(mem, 'engine room station');
    await mem.goto(URL + '#overview'); await ready(mem); await mem.waitForTimeout(500);
    const bad = await mem.evaluate((h) => ers.link.join(h, { code: '0000' }, 'Engine room').then(() => 'joined', (e) => e.message), hid);
    check('wrong team code refused', bad !== 'joined', bad);
    const joined = await mem.evaluate((h) => ers.link.join(h, { code: '4711' }, 'Engine room').then(() => 'joined', (e) => e.message), hid);
    await synced(mem);
    check('station joins the watch team', joined === 'joined' && await mem.evaluate(() => ers.link.synced && ers.sim.s.name === 'Stand-by for departure'), joined);
    check('plant station lists the member', await host.evaluate(() => ers.link.team.members.length === 1 && ers.link.team.members[0].role === 'Engine room'));
    await mem.evaluate(() => ers.sim.motor('ltp2', 'start')); await mem.waitForTimeout(1000);
    check('team member operates the plant, the log names the station', await host.evaluate(() => ers.sim.s.m.ltp2.cmd === 1 && ers.sim.s.log.some((l) => l.w === 'Engine room')));
    const nrep = await host.evaluate(() => ers.sim.s.voy.rep.length);
    await mem.evaluate(() => ers.sim.set('voy.req', 'noon', 'Voyage report: Noon')); await mem.waitForTimeout(1200);
    check('voyage report taken by a team member is on file on all stations', await host.evaluate((n) => ers.sim.s.voy.rep.length === n + 1, nrep) && await mem.evaluate((n) => ers.sim.s.voy.rep.length === n + 1 && ers.sim.s.voy.rep.at(-1).k === 'noon', nrep));
    await pushIn(mem, 'gasdet', 'FLUSH LINES'); await pushIn(mem, 'seakeeping', 'HEAD SEA'); await mem.waitForTimeout(600);
    check('a button of a system page works at a station of the watch team, the sea is set by the instructor', await host.evaluate(() => ers.sim.s.gd.flushing === 1 && ers.sim.s.log.some((l) => l.w === 'Engine room' && /flushed with compressed air/.test(l.x)) && !ers.rec.cmds.some((c) => c.a[0] === 'seakeeping')));
    await mem.evaluate(() => { ers.sim.fault('lo_leak', 0.5); ers.sim.frozen = true; ers.sim.bridge(2); }); await mem.waitForTimeout(1000);
    check('malfunction, freeze and telegraph order refused from a trainee member', await host.evaluate(() => !ers.sim.s.f.lo_leak && !ers.sim.frozen && ers.sim.s.mec.bridgeOrder === 4));
    const brg = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage(); watch(brg, 'bridge station');
    await brg.goto(URL + '#overview'); await ready(brg); await brg.waitForTimeout(400);
    await brg.evaluate((h) => ers.link.join(h, { code: '4711' }, 'Bridge'), hid); await synced(brg); await brg.waitForTimeout(600);
    check('bridge station opens the navigation bridge page', await brg.evaluate(() => location.hash === '#bridge' && !!document.querySelector('#page svg.mimic') && !document.querySelector('#lpin')));
    await brg.evaluate(() => ers.sim.bridge(5)); let tgOk = false; for (let i = 0; i < 12 && !tgOk; i++) { await brg.waitForTimeout(500); tgOk = await mem.evaluate(() => ers.sim.s.mec.bridgeOrder === 5 && ers.sim.s.mec.tgMismatch === 1); }   // up to 6 s: the relay through the host under load
    check('telegraph order from the bridge station reaches the engine room station', tgOk);
    await mem.evaluate(() => ers.sim.telegraph(5)); await brg.waitForFunction(() => ers.sim.s.me.rpm > 8, null, { timeout: 30000 }).catch(() => {}); await brg.waitForTimeout(500);
    check('engine started by the team: running ahead on all stations', await brg.evaluate(() => ers.sim.s.me.rpm > 8 && !ers.sim.s.mec.tgMismatch) && await host.evaluate(() => ers.sim.s.me.rpm > 8), `${await brg.evaluate(() => ers.sim.s.me.rpm.toFixed(1))} rpm on the bridge station`);
    await brg.evaluate(() => ers.ui.go('instructor')); await brg.waitForTimeout(400);
    check('instructor page stays locked on the bridge station', await brg.evaluate(() => !!document.querySelector('#lpin')));
    // the instructor joins the plant live with the PIN
    const live = await ins.evaluate((h) => ers.link.join(h, {}, 'Instructor').then(() => 'joined', (e) => e.message), hid); await synced(ins);
    await ins.evaluate(() => ers.sim.fault('lo_leak', 0.5)); await ins.waitForTimeout(1000);
    check('instructor joins the plant live and inserts a malfunction', live === 'joined' && await host.evaluate(() => ers.sim.s.f.lo_leak === 0.5), live);
    await ins.evaluate(() => ers.link.leave()); await ins.waitForTimeout(700);
    check('instructor leaves: own plant again', await ins.evaluate(() => !ers.link.panel && ers.sim.s.name !== 'Stand-by for departure'));
    await host.evaluate(() => ers.link.setCode('')); await mem.waitForTimeout(4000);
    check('team closed: members back on their own plants', await mem.evaluate(() => !ers.link.panel) && await brg.evaluate(() => !ers.link.panel));
    check('no script errors on screens and team stations', lerr.length === 0, lerr.slice(0, 3).join(' | '));
  } catch (e) { check('browser run completed', false, e.message); }
  // ---------------- standalone file: built now, opened from disk without a server ----------------
  try {
    const os = require('node:os'), fs = require('node:fs'), { execFileSync } = require('node:child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-')), file = path.join(dir, 'engine-room-simulator.html');
    execFileSync(process.execPath, [path.join(__dirname, 'bundle.mjs'), '--out', file]);
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }), sa = await ctx.newPage(), serr = [];
    sa.on('pageerror', (e) => serr.push(e.message)); sa.on('requestfailed', (r) => serr.push('request ' + r.url().slice(-40)));
    await sa.goto('file://' + file); await sa.waitForFunction(() => window.ers && ers.sim.s.t > 1, null, { timeout: 15000 });
    await sa.evaluate(async () => { await ers.ui.loadIC('sea'); ers.ui.go('guide'); }); await sa.waitForTimeout(1500);
    const a = await sa.evaluate(() => ({ sa: window.ERS_STANDALONE, rel: document.title, name: ers.sim.s.name, rpm: ers.sim.s.me.rpm, t: ers.sim.s.t, guides: document.querySelectorAll('#glist button').length, pages: document.querySelectorAll('#nav [data-page], #nav a').length, net: ers.net.available }));
    await sa.evaluate(() => ers.ui.go('session')); await sa.waitForTimeout(400);
    const lead = await sa.evaluate(() => document.querySelector('#page').innerText);
    const [scr] = await Promise.all([ctx.waitForEvent('page'), sa.click('#btnScreen')]); let two = { tag: '', name: '' };
    for (let i = 0; i < 10; i++) { await scr.waitForTimeout(1500); two = await scr.evaluate(() => ({ tag: (document.querySelector('#linkTag') || { innerText: '' }).innerText, name: window.ers && ers.sim.s && ers.sim.s.name })).catch(() => two); if (/SCREEN/.test(two.tag) && two.name) break; }   // up to 15 s under load
    check('standalone file opened from disk: plant runs, initial condition loads from the file, all pages there', !!a.sa && a.name === 'Full away at sea' && a.rpm > 100 && a.t > 0.5 && a.guides >= 40 && a.net === false && /standalone file/i.test(lead), `release ${a.sa}, ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, ${a.rpm.toFixed(0)} r/min`);
    check('standalone file: a second screen of the same plant opens', /SCREEN/.test(two.tag) && two.name === 'Full away at sea', two.tag);
    // the training page without a server: the data stay in this browser, also after the file is opened again
    await scr.close(); await sa.evaluate(() => ers.ui.go('training')); await sa.waitForSelector('#tabs [data-tabgo="group"]', { timeout: 15000 }); await sa.click('#tabs [data-tabgo="group"]'); await sa.waitForSelector('#gsave');
    await sa.fill('#gt', 'Course 7'); await sa.fill('#gn', 'Alpha One\nBravo Two'); await sa.click('#gsave'); await sa.waitForFunction(() => document.querySelectorAll('#gone option').length === 2, null, { timeout: 10000 }).catch(() => {});
    await sa.reload(); await sa.waitForFunction(() => window.ers && ers.sim.s.t > 1, null, { timeout: 15000 }); await sa.evaluate(() => ers.ui.go('training')); const kept = await sa.waitForFunction(() => document.querySelectorAll('[data-who]').length === 2, null, { timeout: 15000 }).then(() => true, () => false);
    check('standalone file: programmes and a group of trainees, kept in this browser', kept, '');
    check('standalone file: no script errors, nothing requested from outside the file', serr.length === 0, serr.slice(0, 3).join(' | '));
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) { check('standalone file run completed', false, e.message); }
  await browser.close(); srv.kill(); fs.rmSync(DATA, { recursive: true, force: true });
  console.log(fail ? `${fail} check(s) failed` : 'browser checks passed');
  process.exit(fail ? 1 : 0);
})();
