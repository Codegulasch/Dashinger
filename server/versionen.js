// Welche Version läuft, welche war vorher? Gemeinsam für Starter und Dashinger.
import fs from 'node:fs';
import path from 'node:path';

export const SEMVER = /^\d+\.\d+\.\d+$/;
export const zahlen = (v) => v.split('.').map(Number);
// positiv, wenn a neuer ist als b
export const vergleich = (a, b) => { const x = zahlen(a), y = zahlen(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

export const versionVon = (wurzel) => { try { const v = JSON.parse(fs.readFileSync(path.join(wurzel, 'package.json'), 'utf8')).version; return SEMVER.test(v) ? v : null; } catch { return null; } };
export const ordner = (daten) => path.join(daten, 'versionen');
export const wurzelVon = (daten, version, mitgeliefert) => (version ? path.join(ordner(daten), version) : mitgeliefert);

// aktiv.json: { version: '0.3.1' | null (= die mitgelieferte), vorher: dito, fehler: null | { version, text, zeit } }
export function aktivLesen(daten) {
  try {
    const a = JSON.parse(fs.readFileSync(path.join(daten, 'aktiv.json'), 'utf8')), ok = (v) => (typeof v === 'string' && SEMVER.test(v) ? v : null);
    return { version: ok(a.version), vorher: ok(a.vorher), fehler: a.fehler && typeof a.fehler === 'object' ? a.fehler : null, bestaetigt: a.bestaetigt === true };
  } catch { return { version: null, vorher: null, fehler: null, bestaetigt: true }; }
}
export function aktivSchreiben(daten, a) {
  fs.mkdirSync(daten, { recursive: true });
  const neu = path.join(daten, 'aktiv.json.neu');
  fs.writeFileSync(neu, JSON.stringify(a, null, 2)); fs.renameSync(neu, path.join(daten, 'aktiv.json'));
}
// Die Version, die jetzt starten soll. Gibt es die Dateien nicht mehr oder ist die mitgelieferte nicht älter, gilt die mitgelieferte.
export function waehlen(daten, mitgeliefert) {
  const a = aktivLesen(daten), eigene = versionVon(mitgeliefert);
  if (a.version) {
    const w = wurzelVon(daten, a.version, mitgeliefert), v = versionVon(w);
    if (v === a.version && fs.existsSync(path.join(w, 'server', 'haupt.js')) && (!eigene || vergleich(a.version, eigene) > 0)) return { version: a.version, wurzel: w, aktiv: a };
  }
  return { version: null, wurzel: mitgeliefert, aktiv: { ...a, version: null } };
}
