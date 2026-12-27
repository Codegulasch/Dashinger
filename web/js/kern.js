import { useState, useEffect } from '../lib/preact-htm.js';
import { aktiv } from './module.js';
// ---------- gemeinsamer Zustand ----------
export const s = { geladen: false, gesperrt: false, strom: false, config: null, verbindung: null, zustaende: {}, vorgriff: {}, meldung: '', version: '', app: false, namen: {}, vorschau: null, solasi: null, solasiVerlauf: null, ungesichert: false, update: null, neuLaden: false, druck: null, terrarium: null, wetter: null, telefon: null, medien: [] };
const leser = new Set();
let fassung = 0;
export const neu = () => { fassung++; leser.forEach((f) => f()); };
export function useStand() { const [, f] = useState(0), gesehen = fassung; useEffect(() => { const g = () => f((n) => n + 1); leser.add(g); /* Änderung zwischen Zeichnen und Anmelden nicht verpassen */ if (fassung !== gesehen) g(); return () => leser.delete(g); }, []); return s; }
let uhr;
export function melden(text) { s.meldung = text; neu(); clearTimeout(uhr); uhr = setTimeout(() => { s.meldung = ''; neu(); }, 5000); }

export async function anfrage(weg, methode = 'GET', daten) {
  let r;
  const datei = typeof Blob !== 'undefined' && daten instanceof Blob;
  try { r = await fetch('api/' + weg, { method: methode, headers: methode === 'GET' ? {} : { 'Content-Type': datei ? 'application/zip' : 'application/json', 'X-Dashinger': '1' }, body: datei ? daten : daten && JSON.stringify(daten) }); } catch { throw new Error('Dashinger ist gerade nicht erreichbar.'); }
  let j; try { j = await r.json(); } catch { throw new Error('Unerwartete Antwort. Ist die Anmeldung davor abgelaufen?'); }
  // Über die Adresse von Home Assistant zeigt ein neues Laden dort die Anmeldung.
  if (r.status === 401 && j.anmelden) { location.reload(); throw new Error(j.fehler); }
  if (r.status === 401 && weg !== 'anmelden') { s.gesperrt = true; neu(); }
  if (!r.ok) throw new Error(j.fehler || 'Das hat nicht geklappt.');
  return j;
}
// Nach einem Versionswechsel lädt jedes offene Gerät neu, außer es liegen ungespeicherte Änderungen vor.
export function nachladen() { if (s.neuLaden && !s.ungesichert) location.reload(); }
function uebernehmen(d) {
  if (d.config) {
    if (s.version && d.version && d.version !== s.version) { s.neuLaden = true; if (s.ungesichert) setTimeout(() => melden('Dashinger wurde aktualisiert. Nach dem Speichern lädt die Seite neu.'), 0); else setTimeout(nachladen, 0); }
    s.config = d.config; s.version = d.version; s.app = d.app === true; s.geladen = true;
  }
  if (d.update) s.update = d.update;
  if (d.druck) s.druck = d.druck;
  if ('wetter' in d) s.wetter = d.wetter;
  if ('telefon' in d) s.telefon = d.telefon;
  if (d.medien) s.medien = d.medien;
  if ('terrarium' in d) s.terrarium = d.terrarium;
  if (d.verbindung) s.verbindung = d.verbindung;
  if ('solasi' in d) s.solasi = d.solasi;
  if (d.solasiVerlauf) s.solasiVerlauf = d.solasiVerlauf;
  if (d.zustaende) { s.zustaende = d.config ? d.zustaende : { ...s.zustaende, ...d.zustaende }; for (const id of Object.keys(d.zustaende)) if (s.vorgriff[id] && passt(s.vorgriff[id], d.zustaende[id])) delete s.vorgriff[id]; }
  neu();
}
let quelle = null, spaeter;
export async function verbinden() {
  clearTimeout(spaeter); quelle?.close();
  try { uebernehmen(await anfrage('alles')); s.gesperrt = false; } catch (e) { s.strom = false; neu(); if (!s.gesperrt) spaeter = setTimeout(verbinden, 3000); return; }
  const q = quelle = new EventSource('api/strom');
  q.onmessage = (m) => { s.strom = true; uebernehmen(JSON.parse(m.data)); };
  q.onerror = () => { if (quelle !== q) return; s.strom = false; neu(); q.close(); spaeter = setTimeout(verbinden, 2000); };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !s.gesperrt && (!s.strom || quelle?.readyState !== 1)) verbinden(); });

export async function geraete() { const l = await anfrage('entitaeten'); s.namen = Object.fromEntries(l.map((g) => [g.id, g.name])); return l; }
// Entwurf eines Einstellungsteils. Ändert ein anderes Gerät denselben Teil, wird nichts überschrieben.
export function useEntwurf(teil) {
  useStand();
  const [e, setE] = useState(null), jetzt = JSON.stringify(s.config[teil]), d = e ? e.d : s.config[teil], anders = Boolean(e) && JSON.stringify(e.d) !== jetzt;
  useUngesichert(anders);
  return { d, anders, pruefen: () => { if (e && e.von !== jetzt) throw new Error('Inzwischen wurde das auf einem anderen Gerät geändert. Bitte verwerfen und noch einmal bearbeiten.'); }, setzen: (neuer) => setE({ d: neuer, von: e ? e.von : jetzt }), verwerfen: () => setE(null), sichern: async (fertig = (x) => x) => {
    if (e && e.von !== jetzt) throw new Error('Inzwischen wurde das auf einem anderen Gerät geändert. Bitte verwerfen und noch einmal bearbeiten.');
    await speichern({ [teil]: fertig(d) }); setE(null);
  } };
}
export function useUngesichert(ja) { useEffect(() => { if (!ja) return undefined; s.ungesichert = true; return () => { s.ungesichert = false; setTimeout(nachladen, 300); }; }, [ja]); }
export const speichern = async (teile) => { const r = await anfrage('config', 'PUT', { stand: s.config.stand, ...teile }); if (r.stand > s.config.stand) { s.config = { ...s.config, ...JSON.parse(JSON.stringify(teile)), stand: r.stand }; neu(); } };

export const modul = (id) => aktiv(s.config, id);

// ---------- Geräte ----------
const tot = (z) => !z || z.z === 'unavailable' || z.z === 'unknown';
const passt = (v, z) => z && (v.z == null || v.z === z.z) && (v.soll == null || v.soll === z.a.temperature) && (v.hell == null || Math.abs(v.hell - (z.a.brightness || 0) / 2.55) < 2);
export const zustand = (id) => s.zustaende[id];
export const da = (id) => !tot(s.zustaende[id]);
export const an = (id) => (s.vorgriff[id]?.z ?? s.zustaende[id]?.z) === 'on';
export const hell = (id) => s.vorgriff[id]?.hell ?? Math.max(1, Math.round((s.zustaende[id]?.a.brightness || 0) / 2.55));
export const dimmbar = (id) => id.startsWith('light.') && (s.zustaende[id]?.a.supported_color_modes || []).some((m) => m !== 'onoff');
export const haName = (id) => s.zustaende[id]?.a.friendly_name || s.namen[id] || id;
export const gerName = (id) => s.config.namen?.[id] || haName(id);
export const soll = (id) => s.vorgriff[id]?.soll ?? s.zustaende[id]?.a.temperature;
export const zahl = (id) => { const z = s.zustaende[id]; if (tot(z)) return null; const n = parseFloat(z.z); return Number.isFinite(n) ? n : null; };
export const watt = (id, n = zahl(id)) => (n == null ? null : /^k/i.test(s.zustaende[id]?.a.unit_of_measurement || '') ? n * 1000 : /^MW/.test(s.zustaende[id]?.a.unit_of_measurement || '') ? n * 1e6 : n);

// Die Anzeige springt sofort um. Bestätigt HA das nicht in 5 s, gilt wieder der echte Zustand.
async function mitVorgriff(id, wert, fn) {
  const v = s.vorgriff[id] = wert; neu();
  const weg = () => { if (s.vorgriff[id] === v) { delete s.vorgriff[id]; neu(); } };
  try { await fn(); setTimeout(weg, 5000); } catch (e) { weg(); melden(e.message); }
}
export const schalten = (id, ein, helligkeit) => mitVorgriff(id, { z: ein ? 'on' : 'off', ...(helligkeit ? { hell: helligkeit } : {}) }, () => anfrage('schalten', 'POST', { id, an: ein, ...(helligkeit ? { helligkeit } : {}) }));
const heizUhr = {};
export function heizen(id, richtung) {
  const a = s.zustaende[id].a, schritt = a.target_temp_step || 0.5, wert = Math.max(a.min_temp ?? 5, Math.min(a.max_temp ?? 30, Math.round(((soll(id) ?? a.current_temperature ?? 20) + richtung * schritt) / schritt) * schritt));
  const rund = Math.round(wert * 10) / 10;
  s.vorgriff[id] = { soll: rund }; neu();
  clearTimeout(heizUhr[id]);
  heizUhr[id] = setTimeout(() => mitVorgriff(id, { soll: rund }, () => anfrage('heizen', 'POST', { id, soll: rund })), 700);
}
// ---------- Räume ----------
export const alleRaeume = (haus = s.config.haus) => haus.flatMap((g) => g.raeume);
export const lichtAn = (r) => r.licht.some(an);
export const fensterOffen = (r) => r.fenster.some(an);
export const temperatur = (r) => { const w = r.temperatur.map(zahl).concat(r.heizung.map((id) => (da(id) ? s.zustaende[id].a.current_temperature : null))).filter((x) => x != null); return w.length ? w[0] : null; };
export const feuchte = (r) => r.feuchte.map(zahl).find((x) => x != null) ?? null;
export const grad = (n) => (n == null ? '' : n.toFixed(1).replace('.', ',') + '°');
export const wattText = (w) => (w == null ? '–' : Math.round(w).toLocaleString('de-DE').replace('-', '−') + ' W');
export const kwh = (n) => (n == null ? '–' : n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
export const kw = (w) => (w == null ? '–' : (Math.abs(w) < 950 ? Math.round(w) + ' W' : (w / 1000).toFixed(1).replace('.', ',') + ' kW'));
export const heizText = (id) => { const z = s.zustaende[id]; if (tot(z)) return 'nicht erreichbar'; if (z.z === 'off') return 'aus'; const x = { heating: 'heizt', preheating: 'heizt vor', idle: 'hält', off: 'hält', cooling: 'kühlt', drying: 'entfeuchtet', fan: 'lüftet' }[z.a.hvac_action]; return x || ''; };
export const kopie = (x) => JSON.parse(JSON.stringify(x));

// ---------- Energie: aus SOLASI oder aus einzeln zugeordneten Sensoren ----------
export const summe = (l) => (l.length && l.some((x) => x != null) ? l.reduce((a, b) => a + (b ?? 0), 0) : null);
export const mitSolasi = () => Boolean(s.solasi) && s.config.energie.solasi !== false;
export const vonHand = () => { const e = s.config.energie; return e.solar.length + e.haus.length + e.netz.length + e.speicher.length > 0; };
export function messen(lesen = zahl) {
  const e = s.config.energie, roh = summe(e.netz.map((id) => watt(id, lesen(id))));
  const speicher = e.speicher.map((sp) => { const soc = sp.stand[0] ? lesen(sp.stand[0]) : null; return { name: sp.name, soc, gross: sp.kwh, kwh: soc == null ? null : soc * sp.kwh / 100, watt: null, lage: soc == null ? 'weg' : '' }; }), st = speicher.filter((x) => x.soc != null);
  return { solar: summe(e.solar.map((id) => watt(id, lesen(id)))), haus: summe(e.haus.map((id) => watt(id, lesen(id)))), netz: roh == null ? null : e.netzUmkehren ? -roh : roh, speicher,
    soc: st.length ? st.reduce((a, x) => a + x.soc * x.gross, 0) / st.reduce((a, x) => a + x.gross, 0) : null };
}
// Gleiche Anfangswörter fallen weg: aus „Solarbank Dach“ und „Solarbank Garage“ werden „Dach“ und „Garage“.
export function kurznamen(namen) {
  const worte = namen.map((n) => n.trim().split(/[\s_]+/));
  let gleich = 0; while (namen.length > 1 && worte.every((w) => w.length > gleich + 1 && w[gleich] === worte[0][gleich])) gleich++;
  return worte.map((w, i) => (gleich ? w.slice(gleich).join(' ') : namen[i]));
}
export function energieJetzt() {
  if (!mitSolasi()) return messen();
  const { solar, haus, netz, soc, lebt } = s.solasi;
  // SOLASI liefert seine eigenen Bezeichnungen, angezeigt wird der Name aus Dashinger.
  const kurz = kurznamen(s.solasi.speicher.map((x) => x.name)), speicher = s.solasi.speicher.map((x, i) => ({ ...x, id: x.name, name: s.config.speichernamen[x.name] || kurz[i] }));
  // Alte Werte nicht als aktuelle ausgeben.
  return lebt ? { solar, haus, netz, soc, speicher } : { solar: null, haus: null, netz: null, soc: null, speicher: speicher.map((x) => ({ ...x, soc: null, kwh: null, watt: null, lage: 'weg' })) };
}
