// Every page of a ship opened once: is it drawn, does a label lie on another one, does a text run out of its box or across its edge,
// is a text hidden by a button, a display or a lamp, does a pipe run through a text, a button or a display?
// Part of tools/e2e.cjs; on its own: node tools/e2e-pages.cjs [initial condition]...   (without one: full away at sea on both ships)
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');

/** Runs in the page: the texts of the drawing shown, those that overlap, those that leave their box and those that something else covers. */
const look = () => {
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
  // the same in the units of the drawing: what lies on a text, what a pipe runs through
  const inside = (e) => { const b = e.getBoundingClientRect(), p = at(b.left, b.top), q = at(b.right, b.bottom); return { e, l: p.x, t: p.y, r: q.x, b: q.y }; }, all = (sel) => [...svg.querySelectorAll(sel)].map(inside).filter((b) => b.r > b.l && b.b > b.t);
  const words = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => { const b = inside(t), h = b.b - b.t; return { ...b, s: t.textContent.trim().slice(0, 50), t: b.t + h * 0.22, b: b.b - h * 0.24 }; }).filter((t) => t.r > t.l);
  const meet = (a, b, x, y) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > x && Math.min(a.b, b.b) - Math.max(a.t, b.t) > y, after = (a, b) => !!(a.compareDocumentPosition(b) & 4), over = new Set();
  const solid = all('rect.btnbody, rect.vbox').filter((b) => b.b - b.t < 60), lamps = all('circle.lamp'), boxes = all('rect.eq'), cover = all('rect, circle').filter((b) => { const f = getComputedStyle(b.e).fill; return f !== 'none' && !/, 0\)$/.test(f); });
  for (const t of words) {
    const own = (b) => t.l >= b.l && t.r <= b.r && t.t >= b.t && t.b <= b.b && after(b.e, t.e);                          // a label written on its button afterwards
    for (const b of solid) if (b.e.parentNode !== t.e.parentNode && !own(b) && meet(t, b, 2, 1.5)) over.add(`"${t.s}" under a ${b.e.classList.contains('vbox') ? 'display' : 'button'}`);
    for (const b of lamps) if (b.e.parentNode !== t.e.parentNode && meet(t, b, 2, 2)) over.add(`"${t.s}" under a lamp`);
    for (const b of boxes) if (meet(t, b, 2, 1.5) && ((t.t < b.t - 1 && t.b > b.t + 1) || (t.t < b.b - 1 && t.b > b.b + 1) || (t.l < b.l - 2 && t.r > b.l + 2) || (t.l < b.r - 2 && t.r > b.r + 2))) over.add(`"${t.s}" across the edge of a box`);
  }
  for (const e of svg.querySelectorAll('path.pipe')) {
    if (!e.getClientRects().length) continue;
    const d = (e.getAttribute('d') || '').match(/-?[\d.]+/g) || [], K = svg.getScreenCTM().inverse().multiply(e.getScreenCTM()), pts = []; for (let i = 0; i + 1 < d.length; i += 2) pts.push(new DOMPoint(+d[i], +d[i + 1]).matrixTransform(K)); if (pts.length > 12) continue;       // a curve of a diagram
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], c = pts[i + 1], run = { l: Math.min(a.x, c.x) - 1.5, r: Math.max(a.x, c.x) + 1.5, t: Math.min(a.y, c.y) - 1.5, b: Math.max(a.y, c.y) + 1.5 };
      for (const b of solid) if (after(b.e, e) && meet(b, run, 3, 3)) over.add(`a pipe over a ${b.e.classList.contains('vbox') ? 'display' : 'button'} at ${Math.round(b.l)}, ${Math.round(b.t)}`);
      for (const t of words) if (!t.e.classList.contains('pbadge') && meet(t, run, 2, 2) && !cover.some((k) => k.l <= t.l + 3 && k.r >= t.r - 3 && k.t <= t.t + 2 && k.b >= t.b - 2 && after(e, k.e))) over.add(`a pipe through "${t.s}" at ${Math.round(t.l)}, ${Math.round(t.b)}`);
    }
  }
  return { n: ts.length, ovl, out, over: [...over] };
};

/** All pages in the navigation of the ship of a condition, one after the other. page: a station that may open every page. */
async function pages(page, ic, check, prefix = '') {
  await page.evaluate((x) => window.ers.ui.loadIC(x), ic); await page.waitForTimeout(700);
  const ids = await page.evaluate(() => [...document.querySelectorAll('#nav a')].map((a) => a.dataset.id)); check(`${prefix}navigation built`, ids.length >= 25, `${ids.length} pages`);
  for (const id of ids) {
    await page.evaluate((x) => window.ers.ui.go(x), id); await page.waitForTimeout(350); const r = await page.evaluate(look), out = r.out || [], over = r.over || [];
    check(`${prefix}page ${id}`, r.n > 20 && !r.ovl.length && !out.length && !over.length, r.ovl.length ? 'overlapping labels: ' + r.ovl.slice(0, 4).join(', ') : out.length ? 'text out of its box: ' + out.slice(0, 4).join(', ') : over.slice(0, 4).join(', '));
  }
}
module.exports = { pages };

if (require.main === module) (async () => {
  const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright is not installed - browser check skipped.'); return; }
  const PORT = 8990 + Math.floor(Math.random() * 9), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-e2e-')), srv = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), String(PORT), '--data', dir], { stdio: 'ignore' }); await new Promise((r) => { setTimeout(r, 1200); });
  const browser = await chromium.launch(), ics = process.argv.slice(2); let fail = 0, n = 0; const check = (name, ok, info = '') => { n++; if (!ok) { fail++; console.log(`FAIL  ${name}  ${info}`); } };
  try {
    const p = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.ers && window.ers.ui);
    for (const ic of ics.length ? ics : ['sea', 'mssea']) await pages(p, ic, check, `${ic}: `); check('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  console.log(fail ? `${fail} of ${n} FAILED` : `all ${n} checks passed`); process.exit(fail ? 1 : 0);
})();
