// Einstellungen: eine JSON-Datei, geprüft beim Schreiben, mit Sicherungskopie.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { mangel, umrechnen, SPALTEN, MAX_ANBAUTEN } from '../web/js/raster.js';
import { SYMBOLE } from '../web/js/symbole.js';
import { ROLLEN } from './statistik.js';
import { MAX_GESCHOSSE } from '../web/js/stockwerke.js';
import { IDS as MODUL_IDS } from '../web/js/module.js';

export const ARTEN = {
  licht: ['light', 'switch', 'input_boolean'], schalter: ['switch', 'input_boolean', 'light', 'fan'],
  heizung: ['climate'], fenster: ['binary_sensor'], temperatur: ['sensor'], feuchte: ['sensor'], medien: ['media_player']
};
const raum = (id, name, breite) => ({ id, name, breite, licht: [], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [], medien: [] });

export const SORTEN = () => [['Bio', 'bio', '#34b36b'], ['Papier', 'papier, blau', '#3b8eea'], ['Gelber Sack', 'gelb, wertstoff, leichtverpackung', '#e8b800'], ['Restmüll', 'rest, schwarz, grau', '#8a919c'], ['Grünabfall', 'grün, gruen, garten', '#9468c9']].map(([name, suche, farbe]) => ({ name, suche, farbe }));
const START = ['hinweise', 'kalender', 'medien', 'telefon', 'druck', 'aussicht', 'raeume', 'kacheln', 'werte', 'muell'];
const SEITE = ['heute', 'wasser', 'speicher', 'phasen', 'verlauf', 'steuerung'];
const SEITE_ALT = 'verlauf,speicher,heute,phasen,steuerung';
export const vorlage = () => ({
  stand: 1,
  eingerichtet: false,
  ha: { url: '', token: '' },
  fern: { an: false, schluessel: '' },
  passwort: '', geheimnis: crypto.randomBytes(32).toString('hex'),
  haus: umrechnen([
    { id: 'oben', name: 'Obergeschoss', reihen: [[raum('schlafzimmer', 'Schlafzimmer', 6), raum('kinderzimmer', 'Kinderzimmer', 5), raum('bad-oben', 'Bad', 3)]] },
    { id: 'unten', name: 'Erdgeschoss', reihen: [[raum('wohnzimmer', 'Wohnzimmer', 6), raum('kueche', 'Küche', 4), raum('buero', 'Büro', 4)]] }
  ]),
  energie: { solasi: true, solar: [], haus: [], netz: [], netzUmkehren: false, speicher: [] },
  energieseite: { bausteine: SEITE.map((art) => ({ art, an: true })) },
  verbrauch: Object.fromEntries(ROLLEN.map((r) => [r, []])),
  telefon: { adresse: 'fritz.box', benutzer: '', passwort: '', anrufe: true, tam: true, einblenden: true, box: true },
  start: { bausteine: START.map((art) => ({ art, an: true })), raeume: ['wohnzimmer', 'buero'], werte: [] },
  darstellung: 'sonne',
  module: Object.fromEntries(MODUL_IDS.map((id) => [id, true])),
  namen: {},
  symbole: {},
  druck: { namen: {}, aus: [] },
  terrarium: { namen: {}, aus: false },
  speichernamen: {},
  medien: { aus: [], favoriten: [] },
  kacheln: [],
  muell: { quellen: [], tage: 14, sorten: SORTEN() },
  wetter: { quelle: '', szene: true },
  kalender: { quellen: [], tage: 7 },
  hinweise: { regen: true, muell: true, muellAb: 17, geraete: [], push: [], sprache: 'de' },
  update: { repo: 'Codegulasch/Dashinger', token: '' }
});

export class Eingabefehler extends Error {}
const falsch = (text) => { throw new Eingabefehler(text); };
const text = (w, max, was) => { if (typeof w !== 'string') falsch(`${was} fehlt.`); const t = w.trim(); if (!t || t.length > max) falsch(`${was} muss 1 bis ${max} Zeichen haben.`); return t; };
const liste = (w, max, was) => { if (!Array.isArray(w) || w.length > max) falsch(`${was}: höchstens ${max} Einträge.`); return w; };
const ENTITAET = /^[a-z_]+\.[a-z0-9_]+$/;
const entitaeten = (w, was, bereiche, max = 20) => [...new Set(liste(w ?? [], max, was))].map((id) => {
  if (typeof id !== 'string' || !ENTITAET.test(id) || (bereiche && !bereiche.includes(id.split('.')[0]))) falsch(`${was}: ${String(id).slice(0, 80)} passt hier nicht.`);
  return id;
});
const kennung = (w) => (typeof w === 'string' && /^[a-z0-9-]{1,40}$/.test(w) ? w : falsch('Ungültige Kennung.'));

// Wer an der alten Reihenfolge nichts geändert hat, bekommt die neue.
const seite = (b) => (b.map((x) => x.art).join() === SEITE_ALT ? SEITE.map((art) => ({ art, an: b.find((x) => x.art === art)?.an !== false })) : bausteine(b, SEITE, true));
const bausteine = (w, arten, ergaenzen = false) => {
  const l = liste(w, arten.length, 'Bausteine').map((b) => (arten.includes(b?.art) ? { art: b.art, an: b.an !== false } : falsch('Unbekannter Baustein.')));
  if (new Set(l.map((b) => b.art)).size !== l.length) falsch('Ein Baustein kommt doppelt vor.');
  // Neue Bausteine einer späteren Version kommen hinter ihren Vorgänger, ältere Sicherungen bleiben gültig.
  if (!ergaenzen && l.length !== arten.length) falsch('Bausteine unvollständig.');
  arten.forEach((art, i) => { if (l.some((b) => b.art === art)) return; const vor = l.findIndex((b) => b.art === arten[i - 1]); l.splice(i ? (vor < 0 ? l.length : vor + 1) : 0, 0, { art, an: true }); });
  return l;
};

export const pruefen = {
  haus(w) {
    const gesehen = new Set();
    const einmalig = (id) => { if (gesehen.has(id)) falsch('Eine Kennung kommt doppelt vor.'); gesehen.add(id); return id; };
    const haus = liste(umrechnen(liste(w, MAX_GESCHOSSE, 'Geschosse')), MAX_GESCHOSSE, 'Geschosse').map((g) => ({
      id: einmalig(kennung(g?.id)), name: text(g.name, 24, 'Der Name des Geschosses'),
      ...(g.aussen === true && { aussen: true }),
      spalten: SPALTEN,
      raeume: liste(g.raeume, 30, 'Räume je Geschoss').map((x) => {
        const lage = (t) => ({ x: Number(t?.x), y: Number(t?.y), b: Number(t?.b), h: Number(t?.h) });
        const neu = { id: einmalig(kennung(x?.id)), name: text(x.name, 30, 'Der Raumname'), ...lage(x), anbauten: liste(x.anbauten ?? [], MAX_ANBAUTEN, 'Anbauten je Raum').map(lage), moebel: ['keine', 'wohn', 'kueche', 'buero', 'schlaf', 'kind', 'bad', 'wc'].includes(x.moebel) ? x.moebel : '', seite: ['o', 'r', 'u', 'l'].includes(x.seite) ? x.seite : '' };
        for (const [art, bereiche] of Object.entries(ARTEN)) neu[art] = entitaeten(x[art], neu.name, bereiche);
        return neu;
      })
    }));
    if (!haus.length || haus.some((g) => !g.raeume.length)) falsch('Jedes Geschoss braucht mindestens einen Raum.');
    const WARUM = { raster: `Lage oder Größe passt nicht ins Raster (${SPALTEN} Spalten).`, doppelt: 'Die Teile des Raums überdecken sich.', getrennt: 'Ein Anbau hängt nicht am Raum.', belegt: 'Der Platz ist schon belegt.' };
    for (const g of haus) for (const r of g.raeume) { const m = mangel(g.raeume, r); if (m) falsch(`${r.name}: ${WARUM[m]}`); }
    return haus;
  },
  energie(w) {
    const messwert = ['sensor', 'input_number', 'number'];
    return {
      solasi: w?.solasi !== false,
      solar: entitaeten(w?.solar, 'Solar', messwert, 8), haus: entitaeten(w?.haus, 'Hausverbrauch', messwert, 8), netz: entitaeten(w?.netz, 'Netz', messwert, 3), netzUmkehren: w?.netzUmkehren === true,
      speicher: liste(w?.speicher ?? [], 6, 'Speicher').map((s) => ({ name: text(s?.name, 24, 'Der Name des Speichers'), stand: entitaeten(s.stand, 'Ladestand', messwert, 1), kwh: Math.max(0.1, Math.min(200, Number(s.kwh) || 5)) }))
    };
  },
  start(w) {
    return { bausteine: bausteine(w?.bausteine, START, true), raeume: liste(w.raeume ?? [], 30, 'Räume').map(kennung), werte: liste(w.werte ?? [], 20, 'Werte').map((x) => ({ id: entitaeten([x?.id], 'Wert')[0], name: text(x.name, 40, 'Der Name des Werts') })) };
  },
  // Sicherungen von vor 0.8.0 kennen den Baustein Wasser noch nicht.
  energieseite: (w) => ({ bausteine: bausteine(w?.bausteine, SEITE, Array.isArray(w?.bausteine) && !w.bausteine.some((b) => b?.art === 'wasser') && w.bausteine.length === SEITE.length - 1) }),
  verbrauch: (w) => Object.fromEntries(ROLLEN.map((r) => [r, entitaeten(w?.[r], 'Zähler', ['sensor', 'input_number', 'number'], 6)])),
  // Adresse, Benutzer und Passwort gehen nur über das Verbinden, hier nur, was gezeigt wird.
  telefon: (w) => ({ anrufe: w?.anrufe !== false, tam: w?.tam !== false, einblenden: w?.einblenden !== false, box: w?.box !== false }),
  muell(w) {
    return {
      quellen: entitaeten(w?.quellen, 'Müll-Quellen', ['calendar', 'sensor'], 10), tage: Math.max(1, Math.min(60, Math.round(Number(w?.tage)) || 14)),
      sorten: liste(w?.sorten ?? [], 12, 'Sorten').map((x) => ({ name: text(x?.name, 24, 'Der Name der Sorte'), suche: typeof x.suche === 'string' ? x.suche.trim().slice(0, 80) : '', farbe: /^#[0-9a-fA-F]{6}$/.test(x.farbe) ? x.farbe.toLowerCase() : falsch('Ungültige Farbe.') }))
    };
  },
  kalender(w) {
    return { quellen: entitaeten(w?.quellen, 'Kalender', ['calendar'], 10), tage: Math.max(1, Math.min(31, Math.round(Number(w?.tage)) || 7)) };
  },
  hinweise(w) {
    const zwischen = (n, von, bis, sonst) => Math.max(von, Math.min(bis, Number.isFinite(Number(n)) && n !== '' ? Number(n) : sonst));
    return {
      regen: w?.regen !== false, muell: w?.muell !== false, muellAb: Math.round(zwischen(w?.muellAb, 0, 23, 17)), sprache: w?.sprache === 'en' ? 'en' : 'de',
      push: [...new Set(liste(w?.push ?? [], 10, 'Mitteilungen').map((n) => (typeof n === 'string' && /^[a-z0-9_]{1,80}$/.test(n) ? n : falsch('Ungültiges Ziel für Mitteilungen.'))))],
      geraete: liste(w?.geraete ?? [], 12, 'Geräte mit Fertigmeldung').map((g) => ({ id: kennung(g?.id), name: text(g.name, 30, 'Der Name des Geräts'), sensor: entitaeten([g.sensor], 'Leistungssensor', ['sensor', 'input_number', 'number'], 1)[0], watt: zwischen(g.watt, 1, 5000, 5), ruhe: zwischen(g.ruhe, 1, 60, 5) }))
    };
  },
  wetter(w) {
    const q = w?.quelle ?? '';
    return { quelle: q === '' || q === 'keine' ? q : entitaeten([q], 'Wetterquelle', ['weather'], 1)[0], szene: w?.szene !== false };
  },
  namen(w) {
    const eintraege = Object.entries(w && typeof w === 'object' && !Array.isArray(w) ? w : falsch('Namen fehlen.'));
    if (eintraege.length > 500) falsch('Zu viele eigene Namen.');
    return Object.fromEntries(eintraege.filter(([, n]) => typeof n !== 'string' || n.trim()).map(([id, n]) => [ENTITAET.test(id) ? id : falsch('Ungültige Kennung bei den Namen.'), text(n, 40, 'Der Gerätename')]));
  },
  symbole(w) {
    const eintraege = Object.entries(w && typeof w === 'object' && !Array.isArray(w) ? w : falsch('Symbole fehlen.'));
    if (eintraege.length > 500) falsch('Zu viele Symbole.');
    return Object.fromEntries(eintraege.map(([id, n]) => [ENTITAET.test(id) ? id : falsch('Ungültige Kennung bei den Symbolen.'), n === 'keins' || Object.hasOwn(SYMBOLE, n) ? n : falsch('Unbekanntes Symbol.')]));
  },
  druck(w) {
    const id = (x) => (typeof x === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(x) ? x : falsch('Ungültige Kennung beim Drucker.'));
    const namen = w?.namen && typeof w.namen === 'object' && !Array.isArray(w.namen) ? Object.entries(w.namen) : falsch('Namen der Drucker fehlen.');
    if (namen.length > 40) falsch('Zu viele Drucker.');
    return { namen: Object.fromEntries(namen.filter(([, n]) => typeof n !== 'string' || n.trim()).map(([k, n]) => [id(k), text(n, 24, 'Der Druckername')])), aus: [...new Set(liste(w.aus ?? [], 40, 'Ausgeblendete Drucker').map(id))], bild: Object.fromEntries(Object.entries(w.bild || {}).slice(0, 40).map(([k, b]) => [id(k), ['u1', 'x2d', 's1', 'box'].includes(b) ? b : falsch('Unbekanntes Druckerbild.')])) };
  },
  terrarium(w) {
    const namen = w?.namen && typeof w.namen === 'object' && !Array.isArray(w.namen) ? Object.entries(w.namen) : falsch('Namen der Lampen fehlen.');
    if (namen.length > 20 || namen.some(([k]) => !k || k.length > 40)) falsch('Ungültige Lampennamen.');
    return { namen: Object.fromEntries(namen.filter(([, n]) => typeof n !== 'string' || n.trim()).map(([k, n]) => [k, text(n, 24, 'Der Lampenname')])), aus: w.aus === true };
  },
  speichernamen(w) {
    const namen = w && typeof w === 'object' && !Array.isArray(w) ? Object.entries(w) : falsch('Namen der Speicher fehlen.');
    if (namen.length > 20 || namen.some(([k]) => !k || k.length > 40)) falsch('Ungültige Speichernamen.');
    return Object.fromEntries(namen.filter(([, n]) => typeof n !== 'string' || n.trim()).map(([k, n]) => [k, text(n, 24, 'Der Name des Speichers')]));
  },
  medien(w) {
    const p = (id) => entitaeten([id], 'Medien', ['media_player'], 1)[0], frei = (t, max) => (typeof t === 'string' ? t.slice(0, max) : '');
    return {
      aus: entitaeten(w?.aus, 'Ausgeblendete Geräte', ['media_player'], 200),
      favoriten: liste(w?.favoriten ?? [], 40, 'Favoriten').map((f) => ({ id: kennung(f?.id), name: text(f.name, 60, 'Der Name des Favoriten'), player: p(f.player),
        ...(f.wunsch ? { wunsch: text(f.wunsch, 200, 'Der Wunsch'), anbieter: ['spotify', 'amazon', 'tunein', 'standard'].includes(f.anbieter) ? f.anbieter : 'standard' } : { typ: text(f.typ, 200, 'Die Art'), inhalt: text(f.inhalt, 2000, 'Der Inhalt'), quelle: frei(f.quelle, 200) }) }))
    };
  },
  kacheln(w) {
    const gesehen = new Set();
    return liste(w ?? [], 30, 'Gruppen').map((g) => {
      const id = kennung(g?.id); if (gesehen.has(id)) falsch('Eine Gruppe kommt doppelt vor.'); gesehen.add(id);
      return { id, titel: text(g.titel, 40, 'Der Titel der Gruppe'), ort: g.ort ? kennung(g.ort) : '', geraete: entitaeten(g.geraete, 'Geräte je Gruppe', null, 24) };
    });
  },
  eingerichtet: (w) => w === true,
  module: (w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(MODUL_IDS.map((id) => [id, w[id] !== false])) : falsch('Module fehlen.')),
  darstellung: (w) => (['sonne', 'hell', 'dunkel'].includes(w) ? w : falsch('Unbekannte Darstellung.'))
};

export class Speicher {
  constructor(ordner) {
    this.datei = path.join(ordner, 'dashinger.json');
    fs.mkdirSync(ordner, { recursive: true });
    // Einstellungen aus dem Vorgänger „hauslicht“ übernehmen
    const alt = path.join(ordner, 'hauslicht.json');
    if (!fs.existsSync(this.datei) && fs.existsSync(alt)) fs.writeFileSync(this.datei, fs.readFileSync(alt), { mode: 0o600 });
    this.daten = this.#laden();
  }
  #laden() {
    const da = [this.datei, this.datei + '.bak'].filter((d) => fs.existsSync(d));
    if (!da.length) { const neu = vorlage(); this.daten = neu; this.sichern(neu); return neu; }
    for (const d of da) { try { const roh = JSON.parse(fs.readFileSync(d, 'utf8')), x = { ...vorlage(), ...roh }; if (!('eingerichtet' in roh)) x.eingerichtet = Boolean(roh.ha?.token || roh.stand > 1); x.haus = umrechnen(x.haus).map((g) => ({ ...g, raeume: g.raeume.map((r) => ({ ...r, medien: r.medien || [] })) })); x.start = pruefen.start(x.start); x.energieseite = { bausteine: seite(x.energieseite.bausteine) }; x.verbrauch = { ...vorlage().verbrauch, ...x.verbrauch }; x.telefon = { ...vorlage().telefon, ...x.telefon }; x.module = { ...vorlage().module, ...x.module }; if (x.update?.repo === 'Codegulasch/HomeScreen') x.update = vorlage().update; return x; } catch (e) { console.error(`${d} ist nicht lesbar: ${e.message}`); } }
    // Nie still mit leeren Einstellungen überschreiben.
    throw new Error('Die Einstellungen sind beschädigt. Bitte dashinger.json im Datenordner prüfen oder umbenennen.');
  }
  sichern(daten) {
    const neu = this.datei + '.neu';
    fs.writeFileSync(neu, JSON.stringify(daten, null, 2), { mode: 0o600 });
    // Lesen und Schreiben statt copyFile: das scheitert auf TrueNAS-Freigaben mit ACL an fchmod.
    if (fs.existsSync(this.datei)) fs.writeFileSync(this.datei + '.bak', fs.readFileSync(this.datei), { mode: 0o600 });
    fs.renameSync(neu, this.datei);
    this.daten = daten;
  }
  aendern(teil) { this.sichern({ ...this.daten, ...teil, stand: this.daten.stand + 1 }); }
  oeffentlich() {
    const { ha, passwort, geheimnis, update, telefon, fern, ...rest } = this.daten;
    return { ...rest, ha: { url: ha.url, token: Boolean(ha.token) }, passwort: Boolean(passwort), telefon: { ...telefon, passwort: Boolean(telefon.passwort) }, update: { repo: update.repo, token: Boolean(update.token) } };
  }
  raeume() { return this.daten.haus.flatMap((g) => g.raeume); }
  zugeordnet(...arten) { return new Set(this.raeume().flatMap((r) => arten.flatMap((a) => r[a]))); }
  gekachelt() { return new Set(this.daten.kacheln.flatMap((g) => g.geraete)); }
  gebraucht() {
    const e = this.daten.energie;
    return new Set([...this.zugeordnet(...Object.keys(ARTEN).filter((a) => a !== 'medien')), ...this.gekachelt(), ...e.solar, ...e.haus, ...e.netz, ...e.speicher.flatMap((s) => s.stand), ...this.daten.start.werte.map((w) => w.id)]);
  }
}
