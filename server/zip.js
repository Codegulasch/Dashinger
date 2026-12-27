// Minimaler Zip-Leser ohne Fremdpakete. Prüft Aufbau, Größe, Pfade und Prüfsummen.
import zlib from 'node:zlib';

export class ZipFehler extends Error {}
const nein = (t) => { throw new ZipFehler(t); };

const TABELLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export const crc32 = (buf) => { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = TABELLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

// Liefert alle Einträge mit Pfad und, bei Dateien, einer Funktion zum Entpacken (begrenzt auf die angegebene Größe).
export function lesen(buf, { maxEintraege = 5000, maxGroesse = 30e6 } = {}) {
  let ende = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) if (buf.readUInt32LE(i) === 0x06054b50) { ende = i; break; }
  if (ende < 0) nein('Das ist keine gültige Zip-Datei (oder sie ist abgebrochen).');
  const anzahl = buf.readUInt16LE(ende + 10), start = buf.readUInt32LE(ende + 16);
  if (anzahl === 0xFFFF || start === 0xFFFFFFFF) nein('Zip64 wird nicht unterstützt.');
  if (anzahl > maxEintraege) nein('Die Zip-Datei hat zu viele Einträge.');
  const eintraege = []; let p = start;
  for (let i = 0; i < anzahl; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) nein('Die Zip-Datei ist beschädigt.');
    const flags = buf.readUInt16LE(p + 8), verfahren = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), gepackt = buf.readUInt32LE(p + 20), groesse = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), kl = buf.readUInt16LE(p + 32), attr = buf.readUInt32LE(p + 38), ort = buf.readUInt32LE(p + 42);
    if (p + 46 + nl + el + kl > buf.length) nein('Die Zip-Datei ist beschädigt.');
    const name = buf.toString('utf8', p + 46, p + 46 + nl); p += 46 + nl + el + kl;
    if (flags & 1) nein('Verschlüsselte Zip-Dateien gehen nicht.');
    const art = (attr >>> 16) & 0o170000, ordner = name.endsWith('/');
    if (art === 0o120000) nein('Die Zip-Datei enthält Verknüpfungen.');
    eintraege.push({ name, ordner, groesse, entpacken: () => {
      if (ordner) return null;
      if (groesse > maxGroesse) nein('Eine Datei in der Zip-Datei ist zu groß.');
      if (ort + 30 > buf.length || buf.readUInt32LE(ort) !== 0x04034b50) nein('Die Zip-Datei ist beschädigt.');
      const von = ort + 30 + buf.readUInt16LE(ort + 26) + buf.readUInt16LE(ort + 28);
      if (von + gepackt > buf.length) nein('Die Zip-Datei ist abgebrochen.');
      const roh = buf.subarray(von, von + gepackt); let aus;
      if (verfahren === 0) aus = Buffer.from(roh);
      else if (verfahren === 8) { try { aus = zlib.inflateRawSync(roh, { maxOutputLength: groesse + 1 }); } catch { nein('Die Zip-Datei ist beschädigt.'); } }
      else nein('Unbekanntes Packverfahren in der Zip-Datei.');
      if (aus.length !== groesse || crc32(aus) !== crc) nein('Die Zip-Datei ist beschädigt (Prüfsumme stimmt nicht).');
      return aus;
    } });
  }
  return eintraege;
}

// Pfad aus der Zip-Datei prüfen: relativ, ohne „..“, ohne Laufwerk, ohne Sonderzeichen.
export function sauber(name) {
  if (name.includes('\0') || name.includes('\\') || name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return null;
  const teile = name.split('/').filter((t) => t !== '');
  if (!teile.length || teile.some((t) => t === '..' || t === '.')) return null;
  return teile;
}
