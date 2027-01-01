// A certificate for the classroom server, made on this computer: browsers give a page the microphone only over https or on the
// computer itself. X.509 version 3 (RFC 5280), key on the curve P-256, signed with itself; the names and addresses of the server
// stand in it. The browsers do not know who signed it and warn once at every station; nothing is sent to anybody.
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, X509Certificate } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hostname, networkInterfaces } from 'node:os';
import { join } from 'node:path';

const len = (n) => (n < 128 ? Buffer.from([n]) : n < 256 ? Buffer.from([0x81, n]) : Buffer.from([0x82, n >> 8, n & 255]));
const tlv = (tag, ...parts) => { const b = Buffer.concat(parts); return Buffer.concat([Buffer.from([tag]), len(b.length), b]); };
const seq = (...p) => tlv(0x30, ...p), set = (...p) => tlv(0x31, ...p), utf8 = (t) => tlv(0x0c, Buffer.from(t, 'utf8')), bool = (v) => tlv(0x01, Buffer.from([v ? 255 : 0]));
const oid = (t) => { const [a, b, ...r] = t.split('.').map(Number), o = [40 * a + b]; for (const n of r) { const q = [n & 127]; for (let v = n >> 7; v; v >>= 7) q.unshift((v & 127) | 128); o.push(...q); } return tlv(0x06, Buffer.from(o)); };
const time = (d) => { const p = (n, w = 2) => String(n).padStart(w, '0'), y = d.getUTCFullYear(), r = `${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`; return y < 2050 ? tlv(0x17, Buffer.from(p(y % 100) + r)) : tlv(0x18, Buffer.from(y + r)); };
const name = (cn) => seq(set(seq(oid('2.5.4.3'), utf8(cn)))), ext = (id, critical, value) => seq(oid(id), ...(critical ? [bool(1)] : []), tlv(0x04, value));
const pem = (der) => `-----BEGIN CERTIFICATE-----\n${der.toString('base64').replace(/(.{64})/g, '$1\n').trim()}\n-----END CERTIFICATE-----\n`;

/** Names and addresses under which this computer is reached in the classroom. */
export function names() { const ip = ['127.0.0.1']; for (const l of Object.values(networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) ip.push(a.address); return { dns: [...new Set(['localhost', hostname().replace(/[^A-Za-z0-9.-]/g, '').slice(0, 60)].filter(Boolean))], ip }; }
/** A new key and the certificate for it: { key, cert } in PEM. */
export function makeCert({ dns, ip } = names(), days = 730, now = new Date()) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), alg = seq(oid('1.2.840.10045.4.3.2')), who = name('Engine Room Simulator classroom');        // ecdsa-with-SHA256
  const serial = randomBytes(16); serial[0] = (serial[0] & 0x7f) | 0x40;
  const alt = seq(...dns.map((d) => tlv(0x82, Buffer.from(d, 'latin1'))), ...ip.map((a) => tlv(0x87, Buffer.from(a.split('.').map(Number)))));
  const tbs = seq(tlv(0xa0, tlv(0x02, Buffer.from([2]))), tlv(0x02, serial), alg, who, seq(time(new Date(now.getTime() - 864e5)), time(new Date(now.getTime() + days * 864e5))), who, publicKey.export({ type: 'spki', format: 'der' }),
    tlv(0xa3, seq(ext('2.5.29.19', 1, seq()), ext('2.5.29.15', 1, tlv(0x03, Buffer.from([7, 0x80]))), ext('2.5.29.37', 0, seq(oid('1.3.6.1.5.5.7.3.1'))), ext('2.5.29.17', 0, alt))));     // not an authority; digital signature; server; names
  const sig = sign('sha256', tbs, { key: privateKey, dsaEncoding: 'der' });
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: pem(seq(tbs, alg, tlv(0x03, Buffer.from([0]), sig))) };
}
/** Does a certificate serve these names for a week more, and belong to this key? */
export function fits(cert, key, want = names(), now = Date.now()) {
  try { const x = new X509Certificate(cert); return Date.parse(x.validTo) - now > 7 * 864e5 && Date.parse(x.validFrom) <= now && want.dns.every((d) => x.checkHost(d)) && want.ip.every((a) => x.checkIP(a)) && x.publicKey.equals(createPublicKey(createPrivateKey(key))); } catch (e) { return false; }
}
/** What a browser shows as the SHA-256 fingerprint of a certificate: to be compared before the warning is passed. */
export const fingerprint = (cert) => new X509Certificate(cert).fingerprint256;
/** The certificate kept in a directory; a new one when there is none, when it ends soon or when the addresses have changed. */
export function keptCert(dir) {
  const kf = join(dir, 'server-key.pem'), cf = join(dir, 'server-cert.pem');
  if (existsSync(kf) && existsSync(cf)) { const key = readFileSync(kf, 'utf8'), cert = readFileSync(cf, 'utf8'); if (fits(cert, key)) return { key, cert, made: false }; }
  const c = makeCert(); mkdirSync(dir, { recursive: true }); writeFileSync(kf, c.key, { mode: 0o600 }); writeFileSync(cf, c.cert); return { ...c, made: true };
}
