// The figures quoted in the README and in the certification documents against the program itself: exercises, guided
// procedures, alarms, malfunctions (and those a maintenance job removes), jobs, pages, model files, functional tests.
// Identifiers must be unique - the second of two jobs with one identifier silently replaces the first.
import { readFileSync, readdirSync } from 'node:fs';
import { SCENARIOS } from '../js/core/scenarios.js';
import { GUIDES } from '../js/core/guided.js';
import { ALARMS } from '../js/core/alarms.js';
import { FAULTS, FAULT_BY_ID } from '../js/core/faults.js';
import { MAINT_JOBS } from '../js/models/maint.js';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let bad = 0; const T = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(74)} ${info}`); };
const pages = [...read('js/ui/pages.js').matchAll(/\bP\('(\w+)', '/g)].map((m) => m[1]), tests = [...read('tools/dnv.mjs').matchAll(/^\s*(?:test|T|add)\(\s*'([A-Z]-\d\d)'/gm)].map((m) => m[1]);
const lists = { exercises: SCENARIOS.map((x) => x.id), 'guided procedures': GUIDES.map((x) => x.id), alarms: ALARMS.map((x) => x.tag), malfunctions: FAULTS.map((x) => x.id), jobs: MAINT_JOBS.map((x) => x.id), pages, 'functional tests': tests };
for (const [k, l] of Object.entries(lists)) { const dup = l.filter((x, i) => l.indexOf(x) !== i); T(`${k}: ${l.length}, every identifier once`, l.length > 0 && !dup.length, dup.join(' ')); }
const cured = new Set(MAINT_JOBS.flatMap((j) => (j.fix || []).concat(j.half ? [j.half] : []))), ghost = [...cured].filter((f) => !FAULT_BY_ID[f]);
T('every malfunction that a job removes exists', !ghost.length, ghost.join(' '));

const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = (n) => (n < 20 ? SMALL[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + SMALL[n % 10] : '') : String(n));
const E = SCENARIOS.length, G = GUIDES.length, A = ALARMS.length, F = FAULTS.length, J = MAINT_JOBS.length, P = pages.length, N = tests.length, M = readdirSync(new URL('../js/models/', import.meta.url)).filter((f) => f.endsWith('.js')).length;
const chk = [...read('js/ui/pages/info.js').matchAll(/P\('(\d+) (?:·|\\u00b7) /g)].map((m) => +m[1]).sort((a, b) => a - b);
T('the operating check-lists are numbered without a gap', chk.length > 100 && chk.every((n, i) => n === i + 1), `${chk.length}`);
const D = 'docs/dnv-st-0033/', QUOTED = [
  ['README.md', /(\d+) jobs under a permit/g, J], ['README.md', /(\d+) of the \d+ malfunctions/g, cured.size], ['README.md', /\d+ of the (\d+) malfunctions/g, F], ['README.md', /\| Monitoring \| (\d+) alarms/g, A], ['README.md', /(\d+) guided procedures whose steps/g, G],
  ['README.md', /(\d+) scored exercises/g, E], ['README.md', /all (\d+) exercises twice/g, E], ['README.md', /all (\d+) guided procedures carried out/g, G], ['README.md', /(\d+) instructor/g, F], ['README.md', /the (\d+) functional tests of the certification/g, N],
  [D + 'compliance-matrix.md', /All (\d+) exercises are scored/g, E], [D + 'compliance-matrix.md', /(\d+) points in groups/g, A], [D + 'compliance-matrix.md', /([\w-]+) guided procedures \(routine/g, G], [D + 'compliance-matrix.md', /(\d+) malfunctions covering every system/g, F], [D + 'compliance-matrix.md', /`test-programme\.md` \((\d+) tests\)/g, N],
  [D + 'operation-manual.md', /the (\d+) functional tests/g, N], [D + 'README.md', /(\d+) functional tests with procedure/g, N],
  [D + 'performance-description.md', /- (\d+) malfunctions, with severity/g, F], [D + 'performance-description.md', /- (\d+) exercises with briefing/g, E], [D + 'performance-description.md', /(\d+) alarm points/g, A], [D + 'performance-description.md', /(\d+) operating pages/g, P],
  [D + 'software-description.md', /([\w-]+) model files/g, M], [D + 'software-description.md', /(\d+) alarm points/g, A], [D + 'software-description.md', /Library of (\d+) malfunctions/g, F], [D + 'software-description.md', /Mimic toolkit, (\d+) pages/g, P], [D + 'software-description.md', /the (\d+) tests of the functional test programme/g, N],
  [D + 'compliance-matrix.md', /on every station \((\d+) operating check-lists/g, chk.length],
  [D + 'equipment-list.md', /\((\d+) alarm points\)/g, A], [D + 'user-interface.md', /The (\d+) pages in/g, P],
];
for (const [f, re, want] of QUOTED) {
  const found = [...read(f).matchAll(re)].map((m) => m[1]);
  T(`${f.replace(D, '')}: ${String(re.source).replace(/\(\\d\+\)|\(\[\\w-\]\+\)/, 'N').replace(/\\/g, '')}`, found.length > 0 && found.every((x) => x === String(want) || x.toLowerCase() === words(want)), found.length ? (found.every((x) => x === String(want) || x.toLowerCase() === words(want)) ? found[0] : `says ${found.join(', ')}, the program has ${want}`) : 'statement not found');
}
const listed = [...read('README.md').matchAll(/^(\d+)\. /gm)].map((m) => +m[1]), numbers = SCENARIOS.map((x) => parseInt(x.title, 10));
T('README: the numbered list names every exercise', numbers.every((n) => listed.includes(n)) && Math.max(...listed) === Math.max(...numbers), numbers.filter((n) => !listed.includes(n)).join(' '));
console.log(bad ? `\n${bad} FAILED` : '\nall figures in the documents agree with the program'); process.exit(bad ? 1 : 0);
