// Baut Zip-Dateien für die Tests (ohne Fremdpakete).
import zlib from 'node:zlib';
import fs from 'node:fs'; import path from 'node:path';
import { crc32 } from '../server/zip.js';

export function zipBauen(dateien, { verfahren = 8, symlink = [] } = {}) {
  const teile = [], zentral = []; let pos = 0;
  for (const { name, data } of dateien) {
    const roh = Buffer.isBuffer(data) ? data : Buffer.from(data ?? ''), gepackt = verfahren === 8 ? zlib.deflateRawSync(roh) : roh, n = Buffer.from(name), c = crc32(roh);
    const lokal = Buffer.alloc(30); lokal.writeUInt32LE(0x04034b50, 0); lokal.writeUInt16LE(20, 4); lokal.writeUInt16LE(verfahren, 8); lokal.writeUInt32LE(c, 14); lokal.writeUInt32LE(gepackt.length, 18); lokal.writeUInt32LE(roh.length, 22); lokal.writeUInt16LE(n.length, 26);
    const z = Buffer.alloc(46); z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(verfahren, 10); z.writeUInt32LE(c, 16); z.writeUInt32LE(gepackt.length, 20); z.writeUInt32LE(roh.length, 24); z.writeUInt16LE(n.length, 28);
    z.writeUInt32LE((symlink.includes(name) ? 0o120777 : name.endsWith('/') ? 0o040755 : 0o100644) << 16 >>> 0, 38); z.writeUInt32LE(pos, 42);
    teile.push(lokal, n, gepackt); zentral.push(z, n); pos += 30 + n.length + gepackt.length;
  }
  const z = Buffer.concat(zentral), ende = Buffer.alloc(22); ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(dateien.length, 8); ende.writeUInt16LE(dateien.length, 10); ende.writeUInt32LE(z.length, 12); ende.writeUInt32LE(pos, 16);
  return Buffer.concat([...teile, z, ende]);
}

const gehen = (ordner, vor = '') => fs.readdirSync(ordner, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? gehen(path.join(ordner, e.name), vor + e.name + '/') : [{ name: vor + e.name, data: fs.readFileSync(path.join(ordner, e.name)) }]));
// Eine Version von Dashinger aus dem Quellbaum, mit neuer Versionsnummer. `aendern` darf Dateien ersetzen.
export function version(wurzel, nummer, { aendern = {}, vorne = '', name = 'dashinger' } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(wurzel, 'package.json'), 'utf8')); pkg.version = nummer; pkg.name = name;
  const d = [...gehen(path.join(wurzel, 'server'), 'server/'), ...gehen(path.join(wurzel, 'web'), 'web/'), { name: 'package.json', data: JSON.stringify(pkg) }];
  for (const [n, inhalt] of Object.entries(aendern)) { const i = d.findIndex((x) => x.name === n); if (inhalt === null) d.splice(i, 1); else if (i >= 0) d[i].data = inhalt; else d.push({ name: n, data: inhalt }); }
  return d.map((x) => ({ ...x, name: vorne + x.name }));
}
