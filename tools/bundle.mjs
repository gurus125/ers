// Standalone build: the whole simulator in one HTML file that opens from disk without a web server.
//   node tools/bundle.mjs [--out dist/engine-room-simulator.html]     write the file
//   node tools/bundle.mjs --check                                     build in memory and verify only
//
// A browser does not load JavaScript modules or the initial conditions from a file:// address, so the
// simulator as it stands in this folder needs a web server. This tool joins the modules into one
// script, puts the style sheet and the initial conditions into the page and writes a single file
// that a trainee can copy to a laptop and open by double-click. No other software is used: the
// modules of the simulator all have the same simple form (imports by name or of a whole module, named exports, no cycles),
// and the tool stops if a module does not.
//
// Not available in the standalone file, because they need the relay of tools/serve.mjs: classroom
// network, watch teams, collected results. Everything else is the same code as the served simulator.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (p) => readFileSync(join(root, p), 'utf8');
const args = process.argv.slice(2), check = args.includes('--check');
const outAt = args.indexOf('--out');

const IMPORT = /^import (?:\{([^}]*)\}|\* as ([A-Za-z_$][\w$]*)) from '([^']+)';[ \t]*$/gm;
const names = (list) => list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [a, b] = x.split(/\s+as\s+/); return { from: a, to: b || a }; });

/** Read the modules reachable from the entry, in the order in which they have to be evaluated. */
function collect(entry) {
  const mods = new Map(), order = [], open = new Set();
  const visit = (id, via) => {
    if (mods.has(id)) { if (open.has(id)) throw new Error(`import cycle: ${via} -> ${id}`); return; }
    const src = read(id), m = { id, src, deps: [], exports: [] };
    mods.set(id, m); open.add(id);
    for (const x of src.matchAll(IMPORT)) m.deps.push({ id: posix.normalize(posix.join(posix.dirname(id), x[3])), names: names(x[1] || ''), all: x[2] });
    const rest = src.replace(IMPORT, '');
    if (/^\s*import[\s{*'"(]/m.test(rest) && /^import\b/m.test(rest)) throw new Error(`${id}: an import that this tool does not understand`);
    if (/^export\s+(default|let|var|\*)/m.test(rest)) throw new Error(`${id}: export default / let / var / * is not supported`);
    for (const x of rest.matchAll(/^export (?:async )?(?:const|function\*?|class)\s+([A-Za-z_$][\w$]*)/gm)) m.exports.push({ from: x[1], to: x[1] });
    for (const x of rest.matchAll(/^export \{([^}]*)\};[ \t]*$/gm)) m.exports.push(...names(x[1]));
    for (const d of m.deps) visit(d.id, id);
    open.delete(id); order.push(m);
  };
  visit(entry, '(entry)');
  return order;
}

/** One script from the modules: every module becomes a function scope that returns its exports. */
function join_(order) {
  const idx = new Map(order.map((m, i) => [m.id, i])), problems = [];
  const parts = order.map((m, i) => {
    const imports = m.deps.map((d) => {
      const dep = order[idx.get(d.id)], have = new Set(dep.exports.map((e) => e.to));
      if (d.all) {
        for (const x of new Set([...m.src.matchAll(new RegExp(`(?<![\\w$.])${d.all.replace(/\$/g, '\\$')}\\.([A-Za-z_$][\\w$]*)`, 'g'))].map((y) => y[1]))) if (!have.has(x)) problems.push(`${m.id}: "${d.all}.${x}" is not exported by ${d.id}`);
        return `const ${d.all} = M${idx.get(d.id)};`;
      }
      for (const n of d.names) if (!have.has(n.from)) problems.push(`${m.id}: "${n.from}" is not exported by ${d.id}`);
      return `const { ${d.names.map((n) => (n.from === n.to ? n.from : `${n.from}: ${n.to}`)).join(', ')} } = M${idx.get(d.id)};`;
    }).join('\n');
    const body = m.src.replace(IMPORT, '').replace(/^export \{[^}]*\};[ \t]*$/gm, '').replace(/^export (?=(?:async )?(?:const|function|class)\b)/gm, '');
    if (/^export\b/m.test(body)) problems.push(`${m.id}: an export that this tool does not understand`);
    return `// ---- ${m.id}\nconst M${i} = (function () {\n${imports}\n${body}\nreturn { ${m.exports.map((e) => (e.from === e.to ? e.to : `${e.to}: ${e.from}`)).join(', ')} };\n})();`;
  });
  if (problems.length) throw new Error(problems.join('\n'));
  return `(function () {\n'use strict';\n${parts.join('\n')}\n})();`;
}

/** Text that may stand inside a <script> or <style> element. */
const inScript = (t) => t.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function build() {
  const order = collect('js/ui/app.js');
  const script = join_(order);
  new vm.Script(script, { filename: 'bundle.js' });                 // syntax check
  const ics = {};
  for (const f of readdirSync(join(root, 'ics')).filter((x) => x.endsWith('.json')).sort()) { const t = read('ics/' + f); JSON.parse(t); ics[f.replace(/\.json$/, '')] = t; }
  const version = /version: '([^']+)'/.exec(read('js/core/version.js'))?.[1] || JSON.parse(read('package.json')).version;
  // The page asks for its initial conditions with fetch(); here they are answered from the page itself.
  // Requests to the classroom relay are answered "not found", as on any server without the relay.
  const prelude = `(function () {
  var ICS = ${JSON.stringify(ics)};
  var real = window.fetch ? window.fetch.bind(window) : null;
  window.ERS_STANDALONE = ${JSON.stringify(version)};
  window.fetch = function (url, opt) {
    var u = String(url && url.url ? url.url : url), m = /^ics\\/([\\w-]+)\\.json$/.exec(u);
    if (m && ICS[m[1]]) return Promise.resolve(new Response(ICS[m[1]], { status: 200, headers: { 'Content-Type': 'application/json' } }));
    if (/^api\\//.test(u)) return Promise.resolve(new Response('{"error":"standalone file: no classroom relay"}', { status: 404, headers: { 'Content-Type': 'application/json' } }));
    return real ? real(url, opt) : Promise.reject(new Error('no network'));
  };
})();`;
  let html = read('index.html');
  const css = '<link rel="stylesheet" href="css/style.css">', js = '<script type="module" src="js/ui/app.js"></script>';
  if (!html.includes(css) || !html.includes(js)) throw new Error('index.html: style sheet or script element not found');
  if (/url\(/.test(read('css/style.css'))) throw new Error('css/style.css refers to another file');
  html = html.replace(css, () => `<style>\n${read('css/style.css').replace(/<\/(style)/gi, '<\\/$1')}\n</style>`)
    .replace(js, () => `<script>\n${inScript(prelude)}\n</script>\n<script>\n${inScript(script)}\n</script>`)
    .replace('<head>', () => `<head>\n<!-- Engine Room Simulator ${version}: standalone file, generated by tools/bundle.mjs. Open it in a current browser; no server is needed. -->`);
  return { html, version, modules: order.length, ics: Object.keys(ics), script };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const b = build();
    const info = `${b.modules} modules, ${b.ics.length} initial conditions, ${(Buffer.byteLength(b.html) / 1e6).toFixed(2)} MB`;
    if (check) console.log(`ok   standalone build of release ${b.version}: ${info}; every import is exported, no cycles, script parses`);
    else {
      const out = resolve(root, outAt >= 0 ? args[outAt + 1] : 'dist/engine-room-simulator.html');
      mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, b.html);
      console.log(`${out}\nrelease ${b.version}: ${info}`);
    }
  } catch (e) { console.log('FAIL standalone build: ' + e.message); process.exit(1); }
}
