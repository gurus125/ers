// Recordings are long texts: an hour is about 8 MB. They are compressed (gzip) before they go to a file or to the server.
// The compression streams of the platform are used (browsers since 2023, Node since release 18); they work piece by piece,
// so that the simulation goes on meanwhile.
export const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
export const MOST = 160e6;                // no recording is longer than this, unpacked

/** A text given in pieces as one compressed blob. */
export async function zip(pieces) { return new Response(new Blob(pieces).stream().pipeThrough(new CompressionStream('gzip'))).blob(); }

/** The text of a blob, whether it is compressed or not. */
export async function unzip(blob, most = MOST) {
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer()); if (head[0] !== 0x1f || head[1] !== 0x8b) { if (blob.size > most) throw new Error('The file is too large'); return blob.text(); }
  if (!canZip()) throw new Error('This browser cannot open compressed recordings');
  const r = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader(), d = new TextDecoder(), out = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel(); throw new Error('The file is too large'); } out.push(d.decode(value, { stream: true })); }
  return out.join('') + d.decode();
}
