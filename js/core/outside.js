// What comes from another station or from a file: plant states, recordings, commands, reports.
//
// The instructor opens plant states and recordings that were made at the stations of trainees, and a station shows the
// plant of another one. Such data can hold any words, also some that nobody has typed on a page of the simulator. The pages
// write words as words; this gate is there for the page that forgets it: behind it no word can open a tag or end an
// attribute. Ordinary words stay as they are, also JW temperature < 90 and "stop".
const TAG = /<(?=[A-Za-z/!?])/g, QUOTE = /"(?=[\s/]*[A-Za-z_:@][\w:.@-]*\s*=)/g, ODD = /<[A-Za-z/!?]|"/;
const word = (t) => t.replace(QUOTE, '\u201d').replace(TAG, '\u2039');

/** Makes all words of a value harmless, in place, and takes out parts whose name is not one of a plant. Returns the value. */
export function harmless(x) {
  if (typeof x === 'string') return ODD.test(x) ? word(x) : x;
  if (x === null || typeof x !== 'object') return x;
  const list = Array.isArray(x);
  for (const k of Object.keys(x)) {
    if (!list && (/[<"]/.test(k) || k === '__proto__')) { delete x[k]; continue; }
    const v = x[k]; if (typeof v === 'string') { if (ODD.test(v)) x[k] = word(v); } else if (v !== null && typeof v === 'object') harmless(v);
  }
  return x;
}
/** The same for a plant state that arrives as a text. */
export const harmlessState = (json) => JSON.stringify(harmless(JSON.parse(json)));
