// Names of the modules: every name used in a file of js/ and tools/ is declared there, imported, or known to browser or Node.js;
// every imported name is used. A missing import shows otherwise only when the line is reached - in a page that is opened rarely,
// or in the last minutes of an exercise. And every malfunction, motor, valve, alarm, repair job, sample and setting that a page, an
// exercise or a test names exists: a test that sets a malfunction of a wrong name would pass without testing anything.
//   node tools/names.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Sim } from '../js/core/sim.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { MOTORS } from '../js/core/plant.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { ACTIONS } from '../js/core/actions.js';
import { JOB_BY_ID } from '../js/models/maint.js';
import { SAMPLES } from '../js/models/chem.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)); let fail = 0;
const ok = (n, c, v = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${v ? '   ' + v : ''}`); };
const KEY = new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof new return super switch this throw try typeof var void while with yield let static async await of get set null true false undefined NaN Infinity arguments as from target meta'.split(' '));
const KNOWN = new Set(('Object Array String Number Boolean Symbol Math JSON Date RegExp Map Set WeakMap WeakSet Promise Proxy Reflect Error TypeError RangeError BigInt Function Intl parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent escape unescape globalThis '
  + 'ArrayBuffer DataView Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array Int16Array Int32Array Float32Array Float64Array TextEncoder TextDecoder structuredClone queueMicrotask URL URLSearchParams console setTimeout clearTimeout setInterval clearInterval '
  + 'fetch Response Request Headers Blob performance crypto btoa atob CompressionStream DecompressionStream AbortController '
  + 'window document location history navigator screen sessionStorage localStorage requestAnimationFrame cancelAnimationFrame getComputedStyle alert confirm prompt open innerWidth innerHeight Event CustomEvent MouseEvent PointerEvent KeyboardEvent InputEvent EventTarget HTMLElement HTMLAnchorElement HTMLCanvasElement Element Node '
  + 'DOMPoint DOMParser XMLSerializer CSS Image ImageData AudioContext AudioWorkletNode AudioWorkletProcessor registerProcessor sampleRate currentTime Worker EventSource BroadcastChannel matchMedia SpeechSynthesisUtterance speechSynthesis FileReader MutationObserver ResizeObserver '
  + 'process Buffer require module exports __dirname __filename ers').split(' '));

/** Words, names and signs of a file; strings, regular expressions and comments left out, the expressions of a template kept. */
export function tokens(src) {
  const out = [], n = src.length; let i = src.startsWith('#!') ? src.indexOf('\n') : 0; const open = [];      // open: the braces of templates that are still open
  const word = /[A-Za-z_$\u00a0-\uffff][\w$\u00a0-\uffff]*/y, num = /(?:0[xXbBoO][\da-fA-F]+|(?:\d[\d_]*\.?[\d_]*|\.\d+)(?:[eE][-+]?\d+)?)n?/y, last = () => out[out.length - 1];
  const text = () => { while (i < n) { const c = src[i]; if (c === '\\') i += 2; else if (c === '`') { i++; out.push({ k: 's' }); return; } else if (c === '$' && src[i + 1] === '{') { i += 2; open.push(0); out.push({ k: 'p', v: '${' }); return; } else i++; } };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? n : e; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < n && src[j] !== c) j += src[j] === '\\' ? 2 : 1; i = j + 1; out.push({ k: 's' }); continue; }
    if (c === '`') { i++; text(); continue; }
    if (c === '/') {                                                 // a division after a value, a regular expression everywhere else
      const p = last(), value = p && (p.k === 's' || p.k === '0' || (p.k === 'w' && !/^(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield|instanceof)$/.test(p.v)) || (p.k === 'p' && /^(?:\)|\]|\})$/.test(p.v)));
      if (!value) { let j = i + 1, set = false; while (j < n && (set || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false; j++; } j++; while (/[a-z]/.test(src[j] || '')) j++; i = j; out.push({ k: 's' }); continue; }
    }
    num.lastIndex = i; if (/[\d.]/.test(c) && num.test(src) && num.lastIndex > i) { i = num.lastIndex; out.push({ k: '0' }); continue; }
    word.lastIndex = i; if (word.test(src)) { out.push({ k: 'w', v: src.slice(i, word.lastIndex), at: i }); i = word.lastIndex; continue; }
    if (c === '=' && d === '>') { out.push({ k: 'p', v: '=>' }); i += 2; continue; }
    if (c === '.' && src.startsWith('...', i)) { out.push({ k: 'p', v: '...' }); i += 3; continue; }
    if (c === '?' && d === '.' && !/\d/.test(src[i + 2])) { out.push({ k: 'p', v: '.' }); i += 2; continue; }
    if (open.length && c === '{') open[open.length - 1]++;
    if (open.length && c === '}') { if (!open[open.length - 1]) { open.pop(); i++; out.push({ k: 'p', v: '}$' }); text(); continue; } open[open.length - 1]--; }
    out.push({ k: 'p', v: c }); i++;
  }
  return out;
}

/** What a file declares, imports and uses. Declared is looked at for the whole file, not for each function of it. */
export function names(src) {
  const t = tokens(src), is = (i, v) => t[i] && t[i].k === 'p' && t[i].v === v, w = (i, v) => t[i] && t[i].k === 'w' && (v === undefined || t[i].v === v), pair = new Array(t.length).fill(-1), st = [];
  t.forEach((x, i) => { if (x.k !== 'p') return; if ('([{'.includes(x.v) || x.v === '${') st.push(i); else if (')]}'.includes(x.v) || x.v === '}$') { const o = st.pop(); if (o !== undefined) { pair[o] = i; pair[i] = o; } } });
  const own = new Set(), imp = new Map(), use = new Map(), skip = new Set();
  const pattern = (a, b) => { for (let i = a; i < b; i++) if (w(i) && !is(i - 1, '.') && !KEY.has(t[i].v) && !(is(i + 1, ':') && !is(i - 1, '?'))) own.add(t[i].v); };      // names of a pattern; its default values count as declared too
  for (let i = 0; i < t.length; i++) {
    if (is(i, '=>')) { if (is(i - 1, ')')) pattern(pair[i - 1] + 1, i - 1); else if (w(i - 1)) own.add(t[i - 1].v); continue; }
    if (!w(i) || is(i - 1, '.')) continue; const v = t[i].v;
    if (v === 'import' && !is(i + 1, '(') && !is(i + 1, '.')) { let j = i + 1; while (j < t.length && t[j].k !== 's') { if (w(j) && !/^(?:as|from|default)$/.test(t[j].v) && !w(j + 1, 'as')) { imp.set(t[j].v, t[j].at); skip.add(j); } else if (w(j)) skip.add(j); j++; } i = j; continue; }
    if (v === 'export' && is(i + 1, '{')) { let j = i + 2; const from = w(pair[i + 1] + 1, 'from'); for (; j < pair[i + 1]; j++) if (w(j) && (from || w(j - 1, 'as') || t[j].v === 'as')) skip.add(j); continue; }
    if (v === 'function' || v === 'class') { let j = i + 1; if (is(j, '*')) j++; if (w(j) && !KEY.has(t[j].v)) { own.add(t[j].v); j++; } if (v === 'function' && is(j, '(')) pattern(j + 1, pair[j]); continue; }
    if (v === 'catch' && is(i + 1, '(')) { pattern(i + 2, pair[i + 1]); continue; }
    if (is(i + 1, '(') && is(pair[i + 1] + 1, '{') && !/^(?:if|for|while|switch|with|function|return|typeof)$/.test(v)) { pattern(i + 2, pair[i + 1]); skip.add(i); continue; }      // a method: name(parameters) { ... }
    if (v === 'const' || v === 'let' || v === 'var') {
      let j = i + 1; while (j < t.length) {
        if (is(j, '{') || is(j, '[')) { pattern(j + 1, pair[j]); j = pair[j] + 1; } else if (w(j)) { own.add(t[j].v); j++; } else break;
        if (w(j, 'of') || w(j, 'in')) break;
        while (j < t.length && !is(j, ',') && !is(j, ';') && !is(j, ')') && !is(j, '}') && !is(j, '}$')) { if (w(j) && !is(j - 1, '.') && /^(?:const|let|var|for|if|return|while)$/.test(t[j].v)) break; j = pair[j] > j ? pair[j] + 1 : j + 1; }
        if (is(j, ',')) { j++; continue; } break;
      }
    }
  }
  for (let i = 0; i < t.length; i++) if (w(i) && !skip.has(i) && !is(i - 1, '.') && !KEY.has(t[i].v) && !(is(i + 1, ':') && (is(i - 1, '{') || is(i - 1, ',')))) { if (!use.has(t[i].v)) use.set(t[i].v, t[i].at); }
  return { own, imp, use };
}

const files = []; const walk = (d) => { for (const f of readdirSync(ROOT + d)) { const p = d + '/' + f; if (statSync(ROOT + p).isDirectory()) walk(p); else if (/\.(?:js|mjs|cjs)$/.test(f)) files.push(p); } }; walk('js'); walk('tools');
const lost = [], idle = []; let all = 0;
for (const f of files) {
  const src = readFileSync(ROOT + f, 'utf8'), { own, imp, use } = names(src), line = (at) => src.slice(0, at).split('\n').length; all += use.size;
  for (const [n, at] of use) if (!own.has(n) && !imp.has(n) && !KNOWN.has(n)) lost.push(`${f}:${line(at)} ${n}`);
  for (const [n, at] of imp) if (!use.has(n)) idle.push(`${f}:${line(at)} ${n}`);
}
{ // the check itself: it has to see what it is made for
  const a = names("import { one, two as deux } from './x.js';\nconst { p, q: r = 1 } = one, f = (x, { y }) => x + y / two / 2;\nexport function g(z) { return `${z} ${deux(r)} ${lost1}` + /lost2/.test(z) + p; }\nclass K { m(u) { return u.lost3 + f; } }\nconst o = { lost4: 1, v(w) { return w ? lost5 : o; } };"), b = [...a.use.keys()].filter((n) => !a.own.has(n) && !a.imp.has(n));
  ok('the check finds a name that is missing, and nothing in strings, patterns, members and keys', b.join() === 'two,lost1,lost5' && a.imp.has('deux') && a.own.has('r') && !a.own.has('q'), b.join(' '));
}
ok('every name used is declared, imported or known to browser or Node.js', !lost.length, lost.length ? lost.slice(0, 40).join(' | ') : `${files.length} files, ${all} names`);
ok('every imported name is used', !idle.length, idle.length ? `${idle.length}: ` + idle.slice(0, 200).join(' | ') : '');
// ---------------------------------------------------------------- what the files name on the ship
const states = ['cold', 'inport', 'sea', 'dock', 'mscold', 'mssea'].map((ic) => { const q = new Sim(); q.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); q.run(1); return q.s; });
const valve = Object.assign({}, ...states.map((s) => s.v)), at = (s, path) => { let o = s; for (const k of path) { if (o === null || typeof o !== 'object' || !(k in o)) return false; o = o[k]; } return true; }, WORD = /^(?:S\d-\d\d|PC-\d|ME-HPS|FO-PUR|(?:PRE|POST|STAND|BY|BACK|SLOW|SHUT|BLACK|BLOW|LOCK|MAKE|BOIL|DE|AUTO|FLOW|RUNNING|ENGINE)-[A-Z]+)$/;      // no alarms: detectors, stations, the beginning of a tag, words in capitals
const KINDS = [
  ['malfunction', /\.(?:fault|schedule|unschedule|report)\('(\w+)'\s*[,)]|\bs\.f\.(\w+)/g, (x) => x in FAULT_BY_ID],
  ['motor', /\.motor\('(\w+)'\s*,|\b[sxq]\.m\.(\w+)/g, (x) => x in MOTORS],
  ['valve', /\.valve\('(\w+)'\s*,|\b[sxq]\.v\.(\w+)/g, (x) => x in valve],
  ['alarm', /'([A-Z][A-Z0-9]{1,6}-[A-Z0-9][A-Z0-9-]*)'/g, (x) => x in ALARM_BY_TAG || 'M1-' + x in ALARM_BY_TAG || WORD.test(x)],
  ['operation', /\bsim\.act\('(\w+)'/g, (x) => x in ACTIONS],
  ['repair job', /'start:(\w+)'/g, (x) => x in JOB_BY_ID || ['ckrenew', 'no_such_job'].includes(x)],      // ckrenew1 to 6; the other is asked for on purpose
  ['oil and water sample', /'test:(\w+)'/g, (x) => x in SAMPLES || x === 'nowhere'],
  ['setting', /\.set\('([a-zA-Z]\w*(?:\.\w+)+)'\s*,/g, (x) => { const p = x.split('.'); return states.some((s) => at(s, p)) || (p.at(-1) === 'iso' && p[1] in MOTORS); }],
];
for (const [n, re, good] of KINDS) {
  let all = 0; const bad = []; for (const f of files) for (const m of readFileSync(ROOT + f, 'utf8').matchAll(re)) { const x = m[1] || m[2]; all++; if (!good(x)) bad.push(`${x} (${f})`); }
  ok(`every ${n} named in a file exists`, !bad.length, bad.length ? [...new Set(bad)].slice(0, 20).join(', ') : `${all} places`);
}
{ const q = new Sim(); ok('an unknown malfunction, motor or valve is refused', q.fault('no' + 'thing', 1) === 'no such malfunction' && q.schedule('no' + 'thing', 1, 5) === 'no such malfunction' && !('nothing' in q.s.f) && q.motor('no' + 'thing', 'start') === 'no such motor' && /no such valve/.test(q.valve('no' + 'thing', 1)) && !('nothing' in q.s.v)); }
console.log(fail ? `${fail} FAILED` : 'names of the modules: all checks passed'); process.exit(fail ? 1 : 0);
