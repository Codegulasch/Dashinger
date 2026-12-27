import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { HomeAssistant, wsAdresse } from './ha.js';
import { Speicher, pruefen, Eingabefehler } from './speicher.js';
import * as solasi from './solasi.js';
import { verschluesseln, stimmt, ausweis, gueltig, keks } from './zugang.js';
import { Aktualisierung } from './update.js';
import * as muellKunde from './muell.js';
import { Kalender } from './kalender.js';
import { Hinweise } from './hinweise.js';
import * as druck from './druck.js';
import * as terrarium from './terrarium.js';
import { Wetter, quelle as wetterQuelle } from './wetter.js';
import { Statistik, SCHRITTE } from './statistik.js';
import { Telefon } from './telefon.js';
import { FritzFehler, adresseVon } from './fritz.js';

import { aktiv as modulAktiv } from '../web/js/module.js';

import { vorschlag } from './einrichten.js';
import { Fern } from './fern.js';
import { Medien } from './medien.js';
import { befehl, SCHALTBAR } from './kacheln.js';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(HIER, '..', 'web');
const VERSION = JSON.parse(fs.readFileSync(path.join(HIER, '..', 'package.json'), 'utf8')).version;
const PORT = Number(process.env.PORT || 8190);
const DATEN = process.env.DATEN || path.join(HIER, '..', 'daten');
let speicher;
try { speicher = new Speicher(DATEN); } catch (e) {
  console.error(['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? `Dashinger darf im Ordner ${DATEN} nicht schreiben. Auf TrueNAS braucht der Benutzer „apps“ (568) dort Schreibrechte.` : e.message);
  process.exit(1);
}
// Als Home-Assistant-App: Zugang und Anmeldung kommen vom Supervisor, nichts davon wird gespeichert.
const APP = Boolean(process.env.SUPERVISOR_TOKEN);
const INGRESS = process.env.DASHINGER_INGRESS_IP || '172.30.32.2';
const heim = () => (APP ? { url: process.env.DASHINGER_HA || 'http://supervisor/core', token: process.env.SUPERVISOR_TOKEN } : speicher.daten.ha);
const vonHomeAssistant = (anfrage) => APP && anfrage.socket.remoteAddress?.replace(/^::ffff:/, '') === INGRESS;
const ha = new HomeAssistant();
const fern = Fern({ app: APP, port: PORT, speicher });
const zuhoerer = new Set();

class Fehler extends Error { constructor(code, text) { super(text); this.code = code; } }
const an = (modul) => modulAktiv(speicher.daten, modul);
const brauche = (modul) => { if (!an(modul)) throw new Fehler(403, 'Dieses Modul ist ausgeschaltet.'); };

// ---------- Update ----------
const WURZEL = process.env.DASHINGER_WURZEL || path.join(HIER, '..');
const NEUSTART = 42;
const neustarten = () => setTimeout(() => { melden({ neustart: true }); ha.stoppen(); telefon.stoppen(); setTimeout(() => process.exit(NEUSTART), 300); }, 500);
const update = Aktualisierung({ daten: DATEN, wurzel: WURZEL, version: VERSION, speicher, Fehler, melden: (d) => melden(d), neustarten });

// ---------- Zustände ----------
const MERKMALE = ['friendly_name', 'brightness', 'supported_color_modes', 'current_temperature', 'temperature', 'min_temp', 'max_temp', 'target_temp_step', 'hvac_action', 'hvac_modes', 'unit_of_measurement', 'device_class', 'options', 'min', 'max', 'step', 'current_position'];
const knapp = (id) => {
  const z = ha.zustaende.get(id);
  return z ? { z: z.state, a: Object.fromEntries(MERKMALE.filter((m) => z.attributes?.[m] != null).map((m) => [m, z.attributes[m]])) } : null;
};
let gebraucht = speicher.gebraucht();
const alleZustaende = () => Object.fromEntries([...gebraucht].map((id) => [id, knapp(id)]));
const verbindung = () => ({ eingerichtet: Boolean(heim().token), verbunden: ha.verbunden, fehler: ha.fehler, ort: ha.ort });
const solasiTeil = () => ({ solasi: solasi.lesen(ha.zustaende), solasiVerlauf: solasi.verlauf(ha.zustaende) });
const gesamt = () => ({ app: APP, version: VERSION, config: speicher.oeffentlich(), verbindung: verbindung(), zustaende: alleZustaende(), update: update.kurz(), druck: druckTeil(), terrarium: terrariumTeil(), wetter: wetterTeil(), telefon: an('telefon') ? telefon.lesen() : null, medien: an('medien') ? medien.lesen() : [], hinweise: hinweise.lesen(), ...solasiTeil() });

const melden = (daten) => { const s = `data: ${JSON.stringify(daten)}\n\n`; for (const r of zuhoerer) if (!r.writableEnded) r.write(s); };
let geaendert = new Set(), sammeln = null;
// SOLASI meldet sich alle paar Sekunden. Der lange Verlauf geht nur mit, wenn ein neuer Punkt dazukam.
let solasiAlt = '', verlaufAlt = '', solasiUhr = null;
const solasiMelden = () => {
  solasiUhr = null;
  const { solasi: stand, solasiVerlauf } = solasiTeil(), a = JSON.stringify(stand), b = JSON.stringify(solasiVerlauf), teil = {};
  if (a !== solasiAlt) teil.solasi = stand;
  if (b !== verlaufAlt) teil.solasiVerlauf = solasiVerlauf;
  solasiAlt = a; verlaufAlt = b;
  if (Object.keys(teil).length) melden(teil);
};
setInterval(solasiMelden, 30000).unref();

// ---------- Wetter ----------
const wetter = Wetter({ ha, wahl: () => speicher.daten.wetter.quelle, melden: (d) => melden('wetter' in d && !an('wetter') ? { ...d, wetter: null } : d) });
const wetterTeil = () => (an('wetter') ? wetter.lesen() : null);
setInterval(() => { if (zuhoerer.size) wetter.auffrischen(); }, 60000).unref();

// ---------- Verbrauch und Wasser ----------
const statistik = Statistik({ ha, wahl: () => speicher.daten.verbrauch });
const statistikLesen = async (_, url) => {
  const von = Number(url.searchParams.get('von')), schritt = url.searchParams.get('schritt');
  if (!SCHRITTE.includes(schritt) || !(von <= Date.now() && von > Date.now() - (schritt === '5minute' ? 4 : 800) * 864e5)) throw new Fehler(400, 'Dieser Zeitraum ist nicht abrufbar.');
  try { return await statistik.lesen(von, schritt); } catch (e) { throw new Fehler(502, e.message); }
};

// ---------- Telefon ----------
const telefon = Telefon({ wahl: () => (an('telefon') ? speicher.daten.telefon : { ...speicher.daten.telefon, passwort: '' }), melden: (d) => melden(d) });
setInterval(() => { if (zuhoerer.size) telefon.auffrischen(); }, 60000).unref();
const fritz = async (fn) => { try { await fn(); return { ok: true }; } catch (e) { throw e instanceof FritzFehler ? new Fehler(502, e.message) : e; } };
const ganz = (w) => (Number.isInteger(w) && w >= 0 && w < 10000 ? w : -1);
const telefonVerbinden = async ({ adresse: a, benutzer, passwort }) => {
  const alt = speicher.daten.telefon, b = String(benutzer || '').trim();
  let ziel; try { ziel = adresseVon(a).text; } catch (e) { throw new Fehler(400, e.message); }
  // Das gespeicherte Passwort geht nie an eine andere Adresse.
  const p = String(passwort || '') || (ziel === alt.adresse && b === alt.benutzer ? alt.passwort : '');
  if (!b || b.length > 64 || !p || p.length > 128) throw new Fehler(400, 'Benutzer und Passwort der FRITZ!Box fehlen.');
  const neu = { ...alt, adresse: ziel, benutzer: b, passwort: p };
  try { await telefon.proben(neu); } catch (e) { throw new Fehler(400, e.message); }
  speichern({ telefon: neu }); telefon.starten(); await telefon.auffrischen(true); melden(gesamt());
  return { ok: true };
};
const telefonTrennen = () => { speichern({ telefon: { ...speicher.daten.telefon, passwort: '' } }); telefon.starten(); melden(gesamt()); return { ok: true }; };

// Mit Teilstücken, sonst spielt Safari keinen Ton.
async function ansage(anfrage, url, antwort) {
  let d; try { d = await telefon.ansage(Number(url.searchParams.get('tam')), Number(url.searchParams.get('nr'))); } catch (e) { throw e instanceof FritzFehler ? new Fehler(502, e.message) : e; }
  const m = /^bytes=(\d*)-(\d*)$/.exec(anfrage.headers.range || '');
  let von = 0, bis = d.length - 1;
  if (m && (m[1] || m[2])) { if (m[1]) { von = Number(m[1]); if (m[2]) bis = Math.min(bis, Number(m[2])); } else von = Math.max(0, d.length - Number(m[2])); if (von > bis) { antwort.writeHead(416, { 'Content-Range': `bytes */${d.length}` }); return antwort.end(); } }
  antwort.writeHead(m ? 206 : 200, { 'Content-Type': 'audio/wav', 'Content-Length': bis - von + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', ...(m ? { 'Content-Range': `bytes ${von}-${bis}/${d.length}` } : {}) });
  antwort.end(d.subarray(von, bis + 1));
}

// ---------- Medien ----------
const medien = Medien({ ha, heim, config: () => speicher.daten, melden: (d) => { if (an('medien')) melden(d); }, Fehler });

// ---------- Terrarium ----------
let verwalter = null; // Darf der Token Ereignisse senden? Einmal je Verbindung gefragt.
const terrariumTeil = () => { const t = an('terrarium') && terrarium.lesen(ha.zustaende.get(terrarium.SENSOR)); return t && { ...t, verwalter }; };
const verwalterFragen = async () => {
  if (verwalter !== null || !ha.verbunden || !ha.zustaende.has(terrarium.SENSOR)) return;
  try { verwalter = (await ha.senden({ type: 'auth/current_user' })).is_admin === true; } catch { return; }
  melden({ terrarium: terrariumTeil() });
};
const terrariumBefehl = async ({ aktion, lampe, modus }) => {
  const t = terrariumTeil();
  if (!t || speicher.daten.terrarium.aus) throw new Fehler(403, 'Das Terrarium ist nicht verfügbar.');
  let daten;
  if (aktion === 'alle_auto') daten = { action: 'all_auto' };
  else if (aktion === 'modus' && t.lampen.some((l) => l.id === lampe) && terrarium.MODI.includes(modus)) daten = { action: 'mode', lamp: lampe, mode: modus, until: 'edge' };
  else throw new Fehler(400, 'Unbekannter Befehl.');
  try { await ha.senden({ type: 'fire_event', event_type: 'terrarion_command', event_data: daten }); }
  catch (e) { throw new Fehler(502, /unauthor/i.test(e.message) ? 'Zum Schalten braucht der Token Administratorrechte.' : e.message); }
  return { ok: true };
};

// ---------- Druck ----------
let kameras = new Map(), modelle = new Map(), kameraFuer = '', druckAlt = '', druckUhr = null;
const druckTeil = () => (an('druck') ? druck.lesen(ha.zustaende, kameras, modelle) : []);
const druckMelden = async () => {
  druckUhr = null;
  // Welche image-Entität zu welchem Drucker gehört, steht im Register. Nur fragen, wenn sich die Drucker ändern.
  // Die Modell-Entität kommt erst mit einem neueren PrintDock dazu, deshalb zählt auch die Angabe zum Modell.
  const gefunden = druck.finden(ha.zustaende), wer = [...gefunden].map(([id, d]) => id + (d.z.attributes.model_view != null ? '+' : '')).sort().join();
  if (wer !== kameraFuer && ha.verbunden) {
    kameraFuer = wer;
    try { const r = wer ? druck.bilderAus(await ha.senden({ type: 'config/entity_registry/list' }), gefunden) : null; kameras = r?.kameras || new Map(); modelle = r?.modelle || new Map(); } catch (e) { kameraFuer = ''; console.error('Kameras: ' + e.message); }
  }
  const stand = druckTeil(), a = JSON.stringify(stand);
  if (a !== druckAlt) { druckAlt = a; melden({ druck: stand }); }
};
const druckPlanen = () => { druckUhr ??= setTimeout(druckMelden, 300); };
ha.on('zustand', (id) => {
  if (solasi.IDS.has(id)) solasiUhr ??= setTimeout(solasiMelden, 200);
  if (id.startsWith('weather.')) wetter.zustand(id);
  if (id.startsWith('media_player.')) medien.planen();
  if (id === terrarium.SENSOR) { melden({ terrarium: terrariumTeil() }); verwalterFragen(); }
  if (druck.istDrucker(ha.zustaende.get(id)) || druckAlt.includes(`"entity":"${id}"`)) druckPlanen();
  if (!gebraucht.has(id) || !zuhoerer.size) return;
  geaendert.add(id);
  sammeln ??= setTimeout(() => { melden({ zustaende: Object.fromEntries([...geaendert].map((x) => [x, knapp(x)])) }); geaendert = new Set(); sammeln = null; }, 200);
});
ha.on('verbindung', () => { verwalter = null; medien.getrennt(); if (ha.verbunden) { medien.planen(); kameraFuer = ''; druckPlanen(); verwalterFragen(); wetter.auffrischen(); } console.log(ha.verbunden ? 'Mit Home Assistant verbunden.' : `Home Assistant: ${ha.fehler || 'getrennt'}`); melden({ verbindung: verbindung(), zustaende: alleZustaende(), druck: druckTeil(), terrarium: terrariumTeil(), wetter: wetterTeil(), medien: an('medien') ? medien.lesen() : [], ...solasiTeil() }); });

const speichern = (teil) => { speicher.aendern(teil); gebraucht = speicher.gebraucht(); verlaufAblage = null; muellAblage = null; kalender.vergessen(); hinweise.vergessen(); if (teil.verbrauch) statistik.vergessen(); if (teil.wetter) wetter.auffrischen(true); melden(gesamt()); return { stand: speicher.daten.stand }; };

// ---------- Aktionen ----------
const bereich = (id) => id.split('.')[0];
async function ausfuehren(fn) { try { await fn(); return { ok: true }; } catch (e) { throw new Fehler(502, e.message); } }

const schalten = ({ id, an, helligkeit }) => {
  if (!speicher.zugeordnet('licht', 'schalter').has(id) && !(speicher.gekachelt().has(id) && SCHALTBAR.includes(bereich(id)))) throw new Fehler(403, 'Dieses Gerät ist keinem Raum zugeordnet.');
  if (typeof an !== 'boolean') throw new Fehler(400, 'An oder aus fehlt.');
  const daten = {};
  if (an && helligkeit != null) {
    if (bereich(id) !== 'light' || !(helligkeit >= 1 && helligkeit <= 100)) throw new Fehler(400, 'Ungültige Helligkeit.');
    daten.brightness_pct = Math.round(helligkeit);
  }
  return ausfuehren(() => ha.dienst(bereich(id), an ? 'turn_on' : 'turn_off', id, daten));
};
const heizen = ({ id, soll }) => {
  if (!speicher.zugeordnet('heizung').has(id) && !(speicher.gekachelt().has(id) && bereich(id) === 'climate')) throw new Fehler(403, 'Diese Heizung ist keinem Raum zugeordnet.');
  const z = ha.zustaende.get(id), a = z?.attributes || {};
  if (!z) throw new Fehler(502, 'Diese Heizung meldet sich nicht.');
  if (typeof soll !== 'number' || soll < (a.min_temp ?? 5) || soll > (a.max_temp ?? 30)) throw new Fehler(400, 'Diese Temperatur geht hier nicht.');
  return ausfuehren(async () => {
    if (z.state === 'off' && a.hvac_modes?.includes('heat')) await ha.dienst('climate', 'set_hvac_mode', id, { hvac_mode: 'heat' });
    await ha.dienst('climate', 'set_temperature', id, { temperature: soll });
  });
};
const kachel = ({ id, tun, wert }) => {
  if (!speicher.gekachelt().has(id)) throw new Fehler(403, 'Dieses Gerät liegt auf keiner Kachel.');
  const z = ha.zustaende.get(id); if (!z || z.state === 'unavailable') throw new Fehler(502, 'Dieses Gerät meldet sich nicht.');
  const b = befehl(z, tun, wert); if (!b) throw new Fehler(400, 'Das geht mit diesem Gerät nicht.');
  return ausfuehren(() => ha.dienst(b[0], b[1], id, b[2]));
};
const allesAus = () => ausfuehren(async () => {
  const nachBereich = Object.groupBy([...speicher.zugeordnet('licht')].filter((id) => ha.zustaende.get(id)?.state === 'on'), bereich);
  await Promise.all(Object.entries(nachBereich).map(([b, ids]) => ha.dienst(b, 'turn_off', ids)));
});

const solasiSchalten = ({ was, an }) => {
  if (speicher.daten.energie.solasi === false) throw new Fehler(403, 'SOLASI ist in den Einstellungen ausgeschaltet.');
  if (!Object.hasOwn(solasi.SCHALTER, String(was))) throw new Fehler(400, 'Unbekannter Schalter.');
  if (typeof an !== 'boolean') throw new Fehler(400, 'An oder aus fehlt.');
  const id = solasi.SCHALTER[was], stand = solasi.lesen(ha.zustaende);
  if (!stand?.lebt) throw new Fehler(502, 'SOLASI meldet sich nicht.');
  if (stand.schalter[was] == null) throw new Fehler(502, 'SOLASI bietet diesen Schalter gerade nicht an. Läuft MQTT?');
  return ausfuehren(() => ha.dienst('switch', an ? 'turn_on' : 'turn_off', id));
};

const druckBefehl = ({ id, befehl }) => {
  const d = druck.finden(ha.zustaende).get(id);
  if (!d || !speicherSichtbar(id)) throw new Fehler(403, 'Diesen Drucker gibt es nicht.');
  if (!druck.BEFEHLE.includes(befehl)) throw new Fehler(400, 'Unbekannter Befehl.');
  const topic = d.z.attributes.cmd_topic;
  if (!druck.topicOk(topic, id)) throw new Fehler(502, 'Der Drucker meldet keine brauchbare Befehlsadresse.');
  if (['unavailable', 'unknown'].includes(d.z.state)) throw new Fehler(502, 'PrintDock meldet sich nicht.');
  return ausfuehren(() => ha.senden({ type: 'call_service', domain: 'mqtt', service: 'publish', service_data: { topic, payload: befehl } }));
};
const speicherSichtbar = (id) => !speicher.daten.druck.aus.includes(id);

// Kamerabild über Dashinger: der Token bleibt auf dem Server.
async function ausHA(weg, antwort) {
  let r; try { r = await fetch(`${heim().url}${weg}`, { headers: { Authorization: `Bearer ${heim().token}` }, redirect: 'error', signal: AbortSignal.timeout(10000) }); } catch { throw new Fehler(502, 'Home Assistant liefert kein Bild.'); }
  const typ = r.headers.get('content-type') || '';
  if (!r.ok || !/^image\/(jpe?g|png|webp)/.test(typ) || Number(r.headers.get('content-length')) > 8e6) throw new Fehler(502, 'Home Assistant liefert kein Bild.');
  const daten = Buffer.from(await r.arrayBuffer());
  antwort.writeHead(200, { 'Content-Type': typ.replace('image/jpg', 'image/jpeg'), 'Content-Length': daten.length, 'Cache-Control': 'no-store' }); antwort.end(daten);
}
async function kamera(id, antwort) {
  const bild = kameras.get(id);
  if (!bild || !speicherSichtbar(id)) throw new Fehler(404, 'Keine Kamera.');
  return ausHA(`/api/image_proxy/${bild}`, antwort);
}
async function kachelBild(id, antwort) {
  const b = bereich(String(id));
  if (!speicher.gekachelt().has(id) || !['camera', 'image'].includes(b)) throw new Fehler(404, 'Keine Kamera.');
  return ausHA(`/api/${b}_proxy/${id}`, antwort);
}

// Das Modell steckt als Zahlen in einem SVG, das PrintDock als Bild an Home Assistant gibt.
const modellAblage = new Map();
async function modell(id, marke) {
  const bild = modelle.get(id);
  if (!bild || !speicherSichtbar(id) || !/^[a-z0-9]{6,40}$/.test(marke || '')) throw new Fehler(404, 'Kein Modell.');
  const da = modellAblage.get(id); if (da?.marke === marke) return da;
  let r, svg; try { r = await fetch(`${heim().url}/api/image_proxy/${bild}`, { headers: { Authorization: `Bearer ${heim().token}` }, redirect: 'error', signal: AbortSignal.timeout(10000) }); svg = r.ok && Number(r.headers.get('content-length') || 0) < 2e6 ? await r.text() : ''; } catch { throw new Fehler(502, 'Home Assistant liefert kein Modell.'); }
  let m; try { m = druck.modellAus(svg); } catch { throw new Fehler(502, 'Das Modell ist nicht lesbar.'); }
  // Der Zustand kann kurz vor dem Bild ankommen, dann fragt der Browser noch einmal.
  if (m.marke !== marke) throw new Fehler(409, 'Das Modell ist noch unterwegs.');
  modellAblage.set(id, m); return m;
}

// ---------- Tagesverlauf ----------
const SCHRITT = 300;
let verlaufAblage = null;
async function verlauf(von) {
  if (!(von > Date.now() - 27 * 36e5 && von <= Date.now())) throw new Fehler(400, 'Nur der heutige Tag ist abrufbar.');
  if (verlaufAblage && verlaufAblage.von === von && Date.now() - verlaufAblage.um < 60000) return verlaufAblage.antwort;
  const e = speicher.daten.energie, ids = [...new Set([...e.solar, ...e.haus, ...e.netz, ...e.speicher.flatMap((s) => s.stand)])];
  const antwort = (async () => {
    if (!ids.length) return { von, schritt: SCHRITT, reihen: {} };
    let roh;
    try { roh = await ha.senden({ type: 'history/history_during_period', start_time: new Date(von).toISOString(), end_time: new Date().toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }, 30000); } catch (x) { throw new Fehler(502, x.message); }
    const anzahl = Math.floor((Date.now() - von) / 1000 / SCHRITT) + 1, reihen = {};
    for (const id of ids) {
      const punkte = roh[id] || []; let k = 0, wert = null; const r = [];
      for (let i = 0; i < anzahl; i++) {
        const bis = von / 1000 + (i + 1) * SCHRITT;
        while (k < punkte.length && (punkte[k].lu ?? punkte[k].lc) < bis) { const n = parseFloat(punkte[k].s); wert = Number.isFinite(n) ? n : null; k++; }
        r.push(wert);
      }
      reihen[id] = r;
    }
    return { von, schritt: SCHRITT, reihen };
  })();
  verlaufAblage = { von, um: Date.now(), antwort };
  antwort.catch(() => { verlaufAblage = null; });
  return antwort;
}

// ---------- Müll ----------
// Kalender werden höchstens alle 30 Minuten abgefragt, Sensoren sind schon im Speicher.
let muellAblage = null;
async function muell() {
  const m = speicher.daten.muell, heute = muellKunde.tagText(), bis = muellKunde.plusTage(heute, m.tage);
  if (!m.quellen.length) return { heute, tage: m.tage, termine: [] };
  const kalender = m.quellen.filter((id) => bereich(id) === 'calendar'), schluessel = JSON.stringify([kalender, heute, m.tage]);
  let aus = [];
  if (kalender.length) {
    if (!muellAblage || muellAblage.schluessel !== schluessel || Date.now() - muellAblage.um > 18e5) {
      const abfrage = ha.senden({ type: 'call_service', domain: 'calendar', service: 'get_events', service_data: { start_date_time: heute + ' 00:00:00', end_date_time: muellKunde.plusTage(bis, 1) + ' 00:00:00' }, target: { entity_id: kalender }, return_response: true }, 30000)
        .then((r) => muellKunde.ausKalendern(r, heute, bis));
      muellAblage = { schluessel, um: Date.now(), antwort: abfrage };
      abfrage.catch(() => { if (muellAblage?.antwort === abfrage) muellAblage = null; });
    }
    try { aus = await muellAblage.antwort; } catch (e) { throw new Fehler(502, e.message); }
  }
  const sensoren = m.quellen.filter((id) => bereich(id) === 'sensor').flatMap((id) => muellKunde.ausSensor(ha.zustaende.get(id), heute)).filter((t) => t.datum <= bis);
  return { heute, tage: m.tage, termine: muellKunde.zusammenfassen([...aus, ...sensoren]) };
}

// ---------- Kalender und Hinweise ----------
const kalender = Kalender({ ha, wahl: () => speicher.daten.kalender });
const hinweise = Hinweise({ ha, daten: { an }, ordner: DATEN, config: () => speicher.daten, muell, melden: (d) => melden(d), wetterQuelle: () => wetterQuelle(ha.zustaende, speicher.daten.wetter.quelle) });
setInterval(() => { hinweise.pruefen().catch((e) => console.error('Hinweise: ' + e.message)); }, 15000).unref();
// Die Dienste der Art notify, die eine Nachricht annehmen: vor allem die Handys mit der Home-Assistant-App.
const mitteilungsziele = async () => { try { const alle = await ha.senden({ type: 'get_services' }); return Object.keys(alle?.notify || {}).filter((n) => !['send_message', 'persistent_notification'].includes(n)).sort(); } catch (e) { throw new Fehler(502, e.message); } };

// ---------- Handy und Tablet ----------
const fernStand = async () => {
  const k = ha.verbunden ? await ha.senden({ type: 'get_config' }).catch(() => null) : null;
  return { moeglich: fern.moeglich(), an: speicher.daten.fern.an, geladen: Boolean(k?.components?.includes('dashinger')), aussen: k?.external_url || '' };
};

// ---------- Schnittstelle ----------
const adresse = (url) => { try { wsAdresse(url); return new URL(url).href.replace(/\/+$/, ''); } catch (e) { throw new Fehler(400, e.code === 'ERR_INVALID_URL' ? 'Das ist keine gültige Adresse.' : e.message); } };
let fehlversuche = [];
const TEILE = { medien: pruefen.medien, kacheln: pruefen.kacheln, eingerichtet: pruefen.eingerichtet, module: pruefen.module, haus: pruefen.haus, namen: pruefen.namen, symbole: pruefen.symbole, muell: pruefen.muell, druck: pruefen.druck, terrarium: pruefen.terrarium, verbrauch: pruefen.verbrauch, telefon: pruefen.telefon, speichernamen: pruefen.speichernamen, energie: pruefen.energie, start: pruefen.start, energieseite: pruefen.energieseite, kalender: pruefen.kalender, hinweise: pruefen.hinweise, darstellung: pruefen.darstellung, wetter: pruefen.wetter };

const wege = {
  'GET /api/alles': () => gesamt(),
  'GET /api/fern': () => fernStand(),
  'POST /api/fern': async ({ an: ein }, _url, _antwort, _sicher, drinnen) => {
    if (!drinnen) throw new Fehler(403, 'Das geht nur, wenn du Dashinger in Home Assistant öffnest.');
    if (typeof ein !== 'boolean') throw new Fehler(400, 'An oder aus fehlt.');
    try { fern.schalten(ein); } catch (e) { throw new Fehler(409, e.message); }
    return fernStand();
  },
  'GET /api/entitaeten': () => [...ha.zustaende.values()].map((z) => ({ id: z.entity_id, name: z.attributes?.friendly_name || z.entity_id, klasse: z.attributes?.device_class || '', einheit: z.attributes?.unit_of_measurement || '', z: z.state })).sort((a, b) => a.name.localeCompare(b.name, 'de')),
  'GET /api/verlauf': (_, url) => verlauf(Number(url.searchParams.get('von'))),
  'GET /api/muell': () => muell(),
  'GET /api/kalender': async () => { brauche('kalender'); try { return await kalender.lesen(); } catch (e) { throw e instanceof Fehler ? e : new Fehler(502, e.message); } },
  'GET /api/hinweise/ziele': mitteilungsziele,
  'POST /api/hinweise/weg': ({ id }) => { hinweise.weg(String(id)); return { ok: true }; },
  'POST /api/hinweise/probe': async () => { if (!speicher.daten.hinweise.push.length) throw new Fehler(400, 'Zuerst ein Gerät für Mitteilungen wählen und speichern.'); try { return { anzahl: await hinweise.probe() }; } catch (e) { throw new Fehler(502, e.message); } },
  'GET /api/bereiche': async () => { try { return await vorschlag(ha); } catch (e) { throw new Fehler(502, e.message); } },
  'GET /api/statistik': statistikLesen,
  'POST /api/telefon/verbinden': telefonVerbinden,
  'POST /api/telefon/trennen': telefonTrennen,
  'POST /api/telefon/neu': () => fritz(() => telefon.auffrischen(true)),
  'POST /api/telefon/gehoert': ({ tam, nr }) => fritz(() => telefon.gehoert(ganz(tam), ganz(nr))),
  'POST /api/telefon/loeschen': ({ tam, nr, zeit }) => fritz(() => telefon.loeschen(ganz(tam), ganz(nr), zeit)),
  'POST /api/telefon/beantworter': ({ tam, an }) => { if (typeof an !== 'boolean') throw new Fehler(400, 'An oder aus fehlt.'); return fritz(() => telefon.abSchalten(ganz(tam), an)); },
  'POST /api/telefon/gast': ({ an }) => { if (typeof an !== 'boolean') throw new Fehler(400, 'An oder aus fehlt.'); return fritz(() => telefon.gast(an)); },
  'GET /api/modell': (_, url) => modell(url.searchParams.get('id'), url.searchParams.get('marke')),
  'POST /api/druck': druckBefehl,
  'POST /api/terrarium': terrariumBefehl,
  'POST /api/schalten': schalten,
  'POST /api/kachel': kachel,
  'POST /api/medien': medien.tun,
  'POST /api/medien/starten': medien.starten,
  'POST /api/medien/ansagen': medien.ansagen,
  'GET /api/medien/stoebern': (_, url) => medien.stoebern(url),
  'POST /api/heizen': heizen,
  'POST /api/alles-aus': allesAus,
  'POST /api/solasi': solasiSchalten,
  'PUT /api/config': ({ stand, ...teile }) => {
    if (stand !== speicher.daten.stand) throw new Fehler(409, 'Inzwischen wurde auf einem anderen Gerät etwas geändert. Bitte noch einmal bearbeiten.');
    const neu = {};
    for (const [k, w] of Object.entries(teile)) { if (!Object.hasOwn(TEILE, k)) throw new Fehler(400, 'Unbekannte Einstellung.'); neu[k] = TEILE[k](w); }
    if (neu.telefon) neu.telefon = { ...speicher.daten.telefon, ...neu.telefon };
    const r = speichern(neu);
    if (neu.module) telefon.starten();
    if (neu.telefon || neu.module) { telefon.auffrischen(true); if (neu.module) melden(gesamt()); }
    return r;
  },
  'POST /api/verbinden': async ({ url, token }) => {
    if (APP) throw new Fehler(409, 'Als App ist Dashinger schon mit Home Assistant verbunden.');
    const neu = adresse(String(url || '')), alt = speicher.daten.ha;
    const t = String(token || '').trim();
    // Der gespeicherte Token geht nie an eine andere Adresse.
    if (!t && (neu !== alt.url || !alt.token)) throw new Fehler(400, 'Zu dieser Adresse fehlt der Token.');
    let version; try { version = await HomeAssistant.proben(neu, t || alt.token); } catch (e) { throw new Fehler(400, e.message); }
    speichern({ ha: { url: neu, token: t || alt.token } });
    ha.starten(neu, t || alt.token);
    return { version };
  },
  'GET /api/update': () => update.status(),
  'POST /api/update/einstellen': (d) => { update.einstellen(d); melden(gesamt()); return update.status(); },
  'POST /api/update/suchen': async () => { await update.suchen(); return update.status(); },
  'POST /api/update/installieren': () => update.installieren(),
  'POST /api/update/bereit-installieren': () => update.bereitInstallieren(),
  'POST /api/update/verwerfen': () => { update.verwerfen(); melden({ update: update.kurz() }); return update.status(); },
  'POST /api/update/zurueck': () => update.zurueck(),
  'POST /api/passwort': ({ alt, neu }, _url, antwort, sicher) => {
    if (speicher.daten.passwort && !stimmt(alt ?? '', speicher.daten.passwort)) throw new Fehler(403, 'Das bisherige Passwort stimmt nicht.');
    if (neu && (typeof neu !== 'string' || neu.length < 8 || neu.length > 200)) throw new Fehler(400, 'Das Passwort braucht mindestens 8 Zeichen.');
    const geheimnis = crypto.randomBytes(32).toString('hex');
    for (const r of zuhoerer) r.end();
    zuhoerer.clear();
    antwort.setHeader('Set-Cookie', keks(neu ? ausweis(geheimnis) : '', sicher));
    return speichern({ passwort: neu ? verschluesseln(neu) : '', geheimnis });
  }
};

const koerper = (anfrage) => new Promise((ja, nein) => {
  let laenge = 0; const teile = [];
  anfrage.on('data', (t) => { laenge += t.length; if (laenge > 5e5) { nein(new Fehler(413, 'Zu groß.')); anfrage.destroy(); } else teile.push(t); });
  anfrage.on('end', () => { try { const o = JSON.parse(Buffer.concat(teile).toString() || '{}'); if (!o || typeof o !== 'object' || Array.isArray(o)) throw 0; ja(o); } catch { nein(new Fehler(400, 'Unlesbare Anfrage.')); } });
  anfrage.on('error', nein);
});
const roh = (anfrage, max) => new Promise((ja, nein) => {
  let laenge = 0; const teile = [];
  anfrage.on('data', (t) => { laenge += t.length; if (laenge > max) { nein(new Fehler(413, 'Die Datei ist zu groß.')); anfrage.destroy(); } else teile.push(t); });
  anfrage.on('end', () => ja(Buffer.concat(teile))); anfrage.on('error', nein);
});
const json = (antwort, code, daten) => { antwort.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); antwort.end(JSON.stringify(daten)); };

const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
// Die Startseite nennt ihre Dateien mit der Version im Pfad. So kann nach einem Update kein Zwischenspeicher alte und neue mischen,
// und der Browser darf sie behalten, ohne nachzufragen. Alle Module stehen gleich vorne, sonst lädt er sie nacheinander.
const VORAB = [...fs.readdirSync(path.join(WEB, 'js')).filter((n) => n.endsWith('.js') && n !== 'app.js').map((n) => 'js/' + n), 'lib/preact-htm.js'].map((n) => `<link rel="modulepreload" href="v/${VERSION}/${n}">`).join('\n');
const STARTSEITE = Buffer.from(fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').replace(/(src|href)="(js|schrift|stil\.css)/g, `$1="v/${VERSION}/$2`).replace('</head>', VORAB + '\n</head>'));
function datei(anfrage, antwort, pfad) {
  if (pfad === '/' || pfad === '/index.html') { antwort.writeHead(200, { 'Content-Type': TYPEN['.html'], 'Content-Length': STARTSEITE.length, 'Cache-Control': 'no-store' }); return antwort.end(anfrage.method === 'HEAD' ? undefined : STARTSEITE); }
  const v = /^\/v\/([^/]+)(\/.+)$/.exec(pfad), fest = Boolean(v);
  if (v) { if (v[1] !== VERSION) return json(antwort, 404, { fehler: 'Diese Version läuft nicht mehr.' }); pfad = v[2]; }
  let voll; try { voll = path.join(WEB, path.normalize('/' + decodeURIComponent(pfad === '/' ? 'index.html' : pfad))); } catch { return json(antwort, 400, { fehler: 'Ungültiger Pfad.' }); }
  const typ = TYPEN[path.extname(voll)];
  if (!voll.startsWith(WEB + path.sep) || !typ || !fs.existsSync(voll)) return json(antwort, 404, { fehler: 'Nicht gefunden.' });
  const s = fs.statSync(voll), marke = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`;
  antwort.setHeader('ETag', marke); antwort.setHeader('Cache-Control', fest ? 'private, max-age=31536000, immutable' : 'no-cache');
  if (anfrage.headers['if-none-match'] === marke) { antwort.writeHead(304); return antwort.end(); }
  antwort.writeHead(200, { 'Content-Type': typ, 'Content-Length': s.size });
  return fs.createReadStream(voll).pipe(antwort);
}

const server = http.createServer(async (anfrage, antwort) => {
  antwort.setHeader('X-Content-Type-Options', 'nosniff');
  antwort.setHeader('Referrer-Policy', 'same-origin');
  antwort.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
  const url = new URL(anfrage.url, 'http://dashinger'), sicher = anfrage.headers['x-forwarded-proto'] === 'https';
  try {
    if (!url.pathname.startsWith('/api/')) { if (!['GET', 'HEAD'].includes(anfrage.method)) throw new Fehler(405, 'Nicht erlaubt.'); return datei(anfrage, antwort, url.pathname); }
    if (url.pathname === '/api/gesund') return json(antwort, 200, { ok: true });
    // Nach dem Ausschalten ist auch die noch geladene Integration draußen.
    if (anfrage.headers['x-dashinger-schluessel'] && !fern.kommtVon(anfrage)) throw new Fehler(403, 'Der Zugang über Home Assistant ist ausgeschaltet.');
    // Eigener Kopf: fremde Webseiten können ihn nicht mitschicken und damit nichts schalten.
    if (anfrage.method !== 'GET' && anfrage.headers['x-dashinger'] !== '1') throw new Fehler(403, 'Anfrage abgelehnt.');
    const d = speicher.daten, ingress = vonHomeAssistant(anfrage), drinnen = ingress || fern.kommtVon(anfrage);
    if (APP && url.pathname.startsWith('/api/update')) throw new Fehler(409, 'Updates kommen hier über Home Assistant.');
    // Der direkte Port der App ist nur mit Passwort offen, über Home Assistant ist man schon angemeldet.
    if (APP && !drinnen && !d.passwort) throw new Fehler(403, 'Für den direkten Zugriff zuerst in Dashinger (über Home Assistant) ein Passwort setzen.');
    if (url.pathname === '/api/anmelden' && anfrage.method === 'POST') {
      fehlversuche = fehlversuche.filter((t) => t > Date.now() - 3e5);
      if (fehlversuche.length >= 8) throw new Fehler(429, 'Zu viele Versuche. Bitte in fünf Minuten noch einmal.');
      const { passwort } = await koerper(anfrage);
      if (!d.passwort || !stimmt(passwort ?? '', d.passwort)) { fehlversuche.push(Date.now()); throw new Fehler(401, 'Das Passwort stimmt nicht.'); }
      antwort.setHeader('Set-Cookie', keks(ausweis(d.geheimnis), sicher));
      return json(antwort, 200, { ok: true });
    }
    if (d.passwort && !drinnen && !gueltig(anfrage.headers.cookie, d.geheimnis)) throw new Fehler(401, 'Bitte anmelden.');
    const modul = /^\/api\/(telefon|druck|terrarium|muell|modell|kamera|medien)(\/|$)/.exec(url.pathname)?.[1];
    if (modul) brauche({ modell: 'druck', kamera: 'druck' }[modul] || modul);
    if (url.pathname === '/api/strom' && anfrage.method === 'GET') {
      antwort.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      antwort.write(`retry: 2000\ndata: ${JSON.stringify(gesamt())}\n\n`);
      zuhoerer.add(antwort); wetter.auffrischen(); telefon.auffrischen();
      anfrage.on('close', () => zuhoerer.delete(antwort));
      return undefined;
    }
    if (url.pathname === '/api/update/hochladen' && anfrage.method === 'POST') { const r = await update.hochladen(await roh(anfrage, 40e6)); melden({ update: update.kurz() }); return json(antwort, 200, r); }
    if (url.pathname === '/api/kamera' && anfrage.method === 'GET') return await kamera(url.searchParams.get('id'), antwort);
    if (url.pathname === '/api/medien/bild' && anfrage.method === 'GET') return await medien.bild(url, antwort);
    if (url.pathname === '/api/kachel/bild' && anfrage.method === 'GET') return await kachelBild(url.searchParams.get('id'), antwort);
    if (url.pathname === '/api/telefon/ansage' && anfrage.method === 'GET') return await ansage(anfrage, url, antwort);
    const weg = wege[`${anfrage.method} ${url.pathname}`];
    if (!weg) throw new Fehler(404, 'Nicht gefunden.');
    return json(antwort, 200, await weg(anfrage.method === 'GET' ? {} : await koerper(anfrage), url, antwort, sicher, ingress));
  } catch (e) {
    const code = e instanceof Fehler ? e.code : e instanceof Eingabefehler ? 400 : 500;
    if (code === 500) console.error(e);
    if (antwort.headersSent) return antwort.end();
    return json(antwort, code, { fehler: code === 500 ? 'Da ist etwas schiefgegangen. Details stehen im Protokoll.' : e.message });
  }
});

server.listen(PORT, () => console.log(`Dashinger ${VERSION} läuft auf Port ${PORT}.`));
if (!APP) update.taeglich();
fern.auffrischen();
// Ein Lebenszeichen, damit Tunnel und Proxys den ruhenden Datenstrom nicht kappen.
// Als echte Nachricht, nicht als Kommentar: daran merkt auch die Seite, ob die Verbindung noch lebt.
setInterval(() => melden({ puls: Date.now() }), 10000).unref();
telefon.starten();
if (heim().token) ha.starten(heim().url, heim().token);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { ha.stoppen(); telefon.stoppen(); for (const r of zuhoerer) r.end(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 2000).unref(); });
