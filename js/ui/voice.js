// Spoken messages: what the bridge, the cargo control room and other persons say is also heard, as over a talk-back, by the speech
// synthesis of the browser. Only voices installed on the computer itself are used (localService): no text leaves the station.
// The words come from the text of the message; units and abbreviations are written out, as they would be spoken.
const WORDS = [
  [/\bNo\.\s?(\d)/g, 'number $1'], [/\bDG\s?(\d)\b/g, 'generator $1'], [/\bME\b/g, 'main engine'], [/\bHFO\b/g, 'heavy fuel oil'], [/\bMDO\b/g, 'diesel oil'], [/\bLO\b/g, 'lubricating oil'], [/\bFO\b/g, 'fuel oil'], [/\bFW\b/g, 'fresh water'], [/\bSW\b/g, 'sea water'],
  [/\bECA\b/g, 'emission control area'], [/\bNAV\.?\s?F(?:ULL)?\b\.?/g, 'navigation full'], [/\bWBT\s?(\d)\b/g, 'ballast tank $1'], [/\bCOT\s?(\d)\s?([PSC])\b/g, 'cargo tank $1 $2'], [/\bPMS\b/g, 'power management'], [/\bAC\b/g, 'air conditioning'], [/\bCO(?:2|\u2082)\b/g, 'C O 2'], [/\bODME\b/g, 'oil discharge monitor'],
  [/\s?kg\/m(?:3|\u00b3)/g, ' kilograms per cubic metre'], [/\s?m(?:3|\u00b3)\/h\b/g, ' cubic metres per hour'], [/\s?m(?:3|\u00b3)(?![\w/])/g, ' cubic metres'], [/\s?mg\/kg\b/g, ' milligrams per kilogram'], [/\s?(?:rev\/min|r\/min|rpm)\b/g, ' revolutions'],
  [/(\d)\s?mg\/l\b/g, '$1 milligrams per litre'], [/(\d)\s?kW\b/g, '$1 kilowatts'], [/(\d)\s?kn\b/g, '$1 knots'], [/(\d)\s?nm\b/g, '$1 miles'], [/(\d)\s?min\b\.?/g, '$1 minutes'], [/(\d)\s?mm\b/g, '$1 millimetres'], [/(\d)\s?m\b/g, '$1 metres'], [/(\d)\s?h\b/g, '$1 hours'], [/(\d)\s?t\b/g, '$1 tonnes'], [/(\d)\s?l\b/g, '$1 litres'], [/(\d)\s?s\b/g, '$1 seconds'],
  [/\s?\u00b0\s?C\b/g, ' degrees'], [/\s?\u00b0/g, ' degrees'], [/\s?%/g, ' per cent'], [/(\d)\s?[-\u2013]\s?(\d)/g, '$1 to $2'], [/\s[-\u2013]\s/g, ', '], [/\s?\u00b7\s?/g, ', '], [/\s?\u2192\s?/g, ' to '], [/["\u201c\u201d]/g, ''], [/\u2019/g, "'"], [/\s\/\s/g, ' or '], [/\+/g, ' plus '],
];
/** The text of a message as it is spoken. */
export function speakable(text) {
  let t = String(text || '').replace(/^(BRIDGE|INSTR|SHIP)\s+/, '');
  for (const [a, b] of WORDS) t = t.replace(a, b);
  // words in capitals are read out letter by letter by some voices
  t = t.replace(/\b(?:[A-Z]{4,}|TO|ON|OFF|OUT|AND|OR|IN|BY|THE|NOT|ALL|FOR|NOW)\b/g, (w) => w.toLowerCase()).replace(/\s+([,.!?;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return t.slice(0, 260);
}
/** Who speaks: a message that begins with a name and a colon belongs to that person or place, any other to the bridge. */
export function speaker(text) { const m = /^(?:BRIDGE\s+)?([A-Z][A-Za-z ]{2,28}):\s/.exec(String(text || '')); return m ? m[1] : 'Bridge'; }
/** Every speaker has a pitch and a pace of his own, always the same ones. */
export function tone(name) { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 997; return name === 'Bridge' ? { pitch: 1, rate: 1 } : { pitch: 0.8 + 0.4 * ((h % 11) / 10), rate: 0.94 + 0.12 * ((h % 7) / 6) }; }

export const voice = {
  on: false, queue: [], busy: false, max: 3,
  synth() { return typeof window !== 'undefined' ? window.speechSynthesis : null; },
  /** The English voice installed on this computer, British if there is one. */
  pick() { const y = this.synth(), v = (y ? y.getVoices() : []).filter((x) => x.localService && /^en/i.test(x.lang)); return v.find((x) => /^en[-_]GB/i.test(x.lang)) || v[0] || null; },
  load() { try { return localStorage.getItem('ers.voice') === '1'; } catch (e) { return false; } },
  save() { try { localStorage.setItem('ers.voice', this.on ? '1' : ''); } catch (e) { /* storage unavailable */ } },
  /** On or off; resolves to '' or to the reason why nothing can be spoken. The list of voices may arrive late. */
  async set(on) {
    if (!on) { this.on = false; this.queue = []; this.busy = false; const y = this.synth(); if (y) y.cancel(); this.save(); return ''; }
    const y = this.synth(); if (!y) return 'this browser cannot speak';
    if (!this.pick()) await new Promise((r) => { const t = setTimeout(r, 1200); y.addEventListener && y.addEventListener('voiceschanged', () => { clearTimeout(t); r(); }, { once: true }); });
    if (!this.pick()) return 'no English voice is installed on this computer';
    this.on = true; this.save(); return '';
  },
  /** A message to be spoken. While one is spoken at most three wait, the oldest gives way. chime: called before the words. */
  say(text, chime) { if (!this.on) return false; this.queue.push({ text, chime }); while (this.queue.length > this.max) this.queue.shift(); this.next(); return true; },
  next() {
    if (this.busy || !this.queue.length || !this.on) return; const { text, chime } = this.queue.shift(), y = this.synth(), v = this.pick(); if (!y || !v) return;
    const u = new window.SpeechSynthesisUtterance(speakable(text)), q = tone(speaker(text)); u.voice = v; u.lang = v.lang; u.pitch = q.pitch; u.rate = q.rate; u.volume = this.level;
    // a browser that never reports the end must not silence the talk-back for good
    const end = () => { if (!this.busy) return; clearTimeout(guard); this.busy = false; this.next(); }, guard = setTimeout(end, 4000 + 110 * u.text.length); u.onend = end; u.onerror = end; this.busy = true;
    if (chime) chime(); setTimeout(() => (this.on ? y.speak(u) : end()), chime ? 450 : 0);
  },
  level: 1,
};
