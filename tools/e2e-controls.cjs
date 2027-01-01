// Every control of every page: pressed, moved or chosen in several conditions of the ship, with the windows that open from it. Whatever it does to the plant
// has to go through the command interface of the simulator (js/core/sim.js, COMMANDS). Only then is it kept in the recording, refused during a replay, and carried
// out at the station that runs the plant when it was pressed in a further window or by a member of a watch team.
// Part of tools/e2e.cjs; on its own: node tools/e2e-controls.cjs [page or -] [file for the list of the commands the pages can give, with what was answered in each condition of the ship]
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');

/** Before the page is loaded: remembers which elements listen for a click. */
const hearing = () => { window.heard = new Set(); const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t, ...a) { if (this instanceof Element && ['click', 'pointerdown', 'mousedown'].includes(t)) window.heard.add(this); return add.call(this, t, ...a); }; };

/** Runs in the page: presses everything, and returns what changed the plant past the commands, which commands the pages can give, and the script errors. */
async function press({ ics, only }) {
  const { sim, ui } = window.ers, out = { pages: 0, controls: 0, can: {}, found: [], errors: [] }, { pagesOf } = await import('./js/ui/pages.js'), { COMMANDS } = await import('./js/core/sim.js'), { plainAct } = await import('./js/core/actions.js');
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), host = document.querySelector('#page'), pop = document.querySelector('#pop');
  const plant = () => { const s = sim.s, log = s.log; s.log = []; try { return JSON.stringify(s); } finally { s.log = log; } };
  let base = '', here = '', label = '', ic = '';
  const look = () => {                                              // what is different since the last command: a change that nobody else can follow
    const now = plant(); if (now === base) return; const l = [], d = (x, y, p) => { if (l.length > 3) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) d(x[k], y[k], p ? `${p}.${k}` : k); } else if (x !== y) l.push(p); };
    d(JSON.parse(base), JSON.parse(now), ''); out.found.push(`${here}: "${label}": ${l.join(', ')}`); base = now;
  };
  const key = (n, a) => (n === 'set' ? `set ${a[0]}` : n === 'act' || n === 'motor' || n === 'gen' ? `${n} ${a[0]} ${a[1]}` : ['ack', 'burnerReset', 'telegraph', 'bridge'].includes(n) ? n : `${n} ${a[0]}`);
  // the form in which a command arrives at the station that runs the plant, when it was pressed in another window
  const arrives = (n, a) => { const b = JSON.parse(JSON.stringify(a)); return b.length <= 4 && (n !== 'act' || plainAct(...b)) && (n !== 'set' || (/^[A-Za-z0-9_.]+$/.test(b[0]) && b[0].split('.')[0] in sim.s)); };
  for (const n of COMMANDS) { const f = sim[n].bind(sim); sim[n] = (...a) => { look(); const k = key(n, a), c = out.can[k] = out.can[k] || {}; if (!arrives(n, a)) out.found.push(`${here}: "${label}": ${k} would not be accepted from a further window`); const r = f(...a), w = typeof r === 'string' && r ? r : 'carried out'; (c[ic] = c[ic] || {})[w] = (c[ic][w] || 0) + 1; base = plant(); return r; }; }
  window.addEventListener('error', (e) => out.errors.push(`${here}: "${label}": ${e.message} (${String(e.filename).split('/').pop()}:${e.lineno})`));
  ui.confirm = (t, yes) => yes(); window.open = () => null; window.print = () => {}; window.alert = () => {}; window.confirm = () => true; HTMLAnchorElement.prototype.click = () => {};
  const list = (h) => [...h.querySelectorAll('*')].filter((e) => !e.closest('[hidden]') && (e.matches('button, select, input:not([type=file]), summary') || e.onclick || e.onpointerdown || window.heard.has(e)));
  const fire = (e, ...t) => { for (const x of t) e.dispatchEvent(/^(pointer|mouse|click)/.test(x) ? new (x[0] === 'p' ? PointerEvent : MouseEvent)(x, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: 5, clientY: 5 }) : new Event(x, { bubbles: true })); };
  const hit = (e) => {
    label = (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 50); base = plant(); out.controls++;
    try {
      if (e.tagName === 'SELECT') { e.selectedIndex = (e.selectedIndex + 1) % Math.max(1, e.options.length); fire(e, 'input', 'change'); }
      else if (e.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(e.type)) { const lo = +(e.min || 0), hi = +(e.max || 100); if (e.type === 'range' || e.type === 'number') e.value = String(+e.value === hi ? (lo + hi) / 2 : hi); else e.value = e.value || 'x'; fire(e, 'input', 'change'); }
      else fire(e, 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click');
    } catch (err) { out.errors.push(`${here}: "${label}": ${err.message}`); }
    look();
  };
  for (ic of ics) {
    const text = await (await fetch(`ics/${ic}.json`)).text(); sim.restore(text);
    for (const p of pagesOf(sim.s).filter((x) => (only ? x.id === only : x.group !== 'Training' || x.id === 'bridge'))) {
      sim.restore(text); sim.s.log = []; sim.frozen = true; here = `${ic}, ${p.id}`; label = 'opening the page'; base = plant(); ui.go(p.id); await wait(30); look(); out.pages++;
      for (let i = 0; i < 400; i++) {
        if (location.hash !== '#' + p.id) { ui.go(p.id); await wait(20); } const e = list(host)[i]; if (!e) break; hit(e);
        // a window for a number, a motor or a controller: everything in it, opened again when it has closed
        for (let k = 0, m = pop.hidden ? 0 : list(pop).length; k < m; k++) { if (pop.hidden) { const b = list(host)[i]; if (b) hit(b); } const q = pop.hidden ? null : list(pop)[k]; if (!q) break; hit(q); }
        ui.closeDlg(); if (i % 40 === 39) await wait(0);
      }
    }
  }
  return out;
}

/** The check: what the controls of all pages do in the conditions given. */
async function controls(browser, URL, check, o = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(hearing);
  await p.goto(URL); await p.waitForFunction(() => window.ers && window.ers.ui); const t = Date.now(), r = await p.evaluate(press, { ics: o.ics || ['sea', 'inport', 'mssea'], only: o.only || '' });
  check('every control of every page goes through the command interface', r.found.length === 0 && r.controls > (o.only ? 0 : 3000), `${r.controls} presses on ${r.pages} pages in ${((Date.now() - t) / 1000).toFixed(0)} s, ${Object.keys(r.can).length} different commands${r.found.length ? '; ' + r.found.slice(0, o.all || 4).join(' | ') : ''}`);
  check('no control of a page fails', r.errors.length === 0 && errs.length === 0, [...new Set(r.errors.length ? r.errors : errs)].slice(0, o.all || 4).join(' | ')); await p.context().close(); return r;
}
module.exports = { controls };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8950 + Math.floor(Math.random() * 40), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--data', dir], { stdio: 'ignore' }); await new Promise((r) => { setTimeout(r, 1200); });
  const browser = await chromium.launch(), [only, file] = process.argv.slice(2); let fail = 0;
  try { const r = await controls(browser, `http://localhost:${PORT}/`, (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${info}`); if (!ok) fail++; }, { ics: ['sea', 'inport', 'cold', 'power', 'standby', 'dock', 'mssea', 'msinport', 'msstandby', 'mscold'], only: only === '-' ? '' : only, all: 60 }); if (file) fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(r.can).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)); } finally { await browser.close(); srv.kill(); }
  process.exit(fail ? 1 : 0);
})();
