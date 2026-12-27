// Die FRITZ!Box wird direkt über TR-064 gelesen: Anrufliste, Anrufbeantworter, Telefonbuch, Internet, Gäste-WLAN.
// Dass es gerade klingelt, meldet nur der Anrufmonitor auf Port 1012 (am Telefon einmal #96*5* wählen).
import crypto from 'node:crypto';
import net from 'node:net';
import { EventEmitter } from 'node:events';

const md5 = (t) => crypto.createHash('md5').update(t).digest('hex');
const ZEICHEN = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const klartext = (t) => t.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, x) => (x[0] === '#' ? String.fromCodePoint(Number(x[1].toLowerCase() === 'x' ? '0' + x.slice(1) : x.slice(1))) : ZEICHEN[x.toLowerCase()]));
export const bloecke = (xml, name) => [...String(xml).matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]);
export const feld = (xml, name) => klartext(bloecke(xml, name)[0]?.trim() ?? '');
const xmlText = (t) => String(t).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class FritzFehler extends Error { constructor(text, anmeldung = false) { super(text); this.anmeldung = anmeldung; } }

// Adresse wie „fritz.box“ oder „192.168.178.1“, für Tests auch mit Port.
export function adresseVon(text) {
  const t = String(text || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const m = /^([a-z0-9]([a-z0-9.-]{0,100}[a-z0-9])?)(?::(\d{2,5}))?$/i.exec(t);
  if (!m) throw new FritzFehler('Das ist keine gültige Adresse der FRITZ!Box.');
  return { host: m[1].toLowerCase(), port: m[3] ? Number(m[3]) : 49000, text: t.toLowerCase() };
}

// 27.12.26 19:42 wird zu 2026-12-27T19:42, ohne Zeitzone: die Box und die Geräte stehen im selben Haus.
export const zeitpunkt = (t) => { const m = /^(\d\d)\.(\d\d)\.(\d\d) (\d\d:\d\d)/.exec(t || ''); return m ? `20${m[3]}-${m[2]}-${m[1]}T${m[4]}` : ''; };
const sekunden = (t) => { const [h, m] = String(t || '0:00').split(':').map(Number); return (h * 60 + m) || 0; }; // „h:mm“ in Minuten
export const nummerKurz = (n) => String(n || '').replace(/[^\d+*#]/g, '').replace(/^\+49|^0049/, '0');

export function anrufeAus(xml, buch = new Map()) {
  return bloecke(xml, 'Call').map((c) => {
    const typ = Number(feld(c, 'Type')), aus = typ === 3 || typ === 11;
    if (![1, 2, 3, 10].includes(typ)) return null; // laufende Gespräche kommen erst danach
    const nummer = aus ? feld(c, 'Called') || feld(c, 'CalledNumber') : feld(c, 'Caller') || feld(c, 'CallerNumber');
    const port = Number(feld(c, 'Port')), ab = typ === 1 && port >= 40 && port < 50;
    return { art: ab ? 'ab' : typ === 1 ? 'ein' : typ === 3 ? 'aus' : 'weg', nummer: nummerKurz(nummer), name: (feld(c, 'Name') || buch.get(nummerKurz(nummer)) || '').slice(0, 60), zeit: zeitpunkt(feld(c, 'Date')), minuten: sekunden(feld(c, 'Duration')) };
  }).filter((a) => a && a.zeit);
}
export function nachrichtenAus(xml, tam, buch = new Map()) {
  return bloecke(xml, 'Message').map((x) => {
    const nummer = nummerKurz(feld(x, 'Number'));
    return { tam, nr: Number(feld(x, 'Index')), nummer, name: (feld(x, 'Name') || buch.get(nummer) || '').slice(0, 60), zeit: zeitpunkt(feld(x, 'Date')), minuten: sekunden(feld(x, 'Duration')), neu: feld(x, 'New') === '1', pfad: feld(x, 'Path') };
  }).filter((x) => Number.isInteger(x.nr) && x.zeit);
}
export function buchAus(xml, buch = new Map()) {
  for (const k of bloecke(xml, 'contact')) { const name = feld(k, 'realName'); if (name) for (const n of bloecke(k, 'number')) { const kurz = nummerKurz(klartext(n)); if (kurz.length > 2) buch.set(kurz, name); } }
  return buch;
}

// Sprachnachrichten kommen als WAV, oft mit A-law oder µ-law. Nicht jedes Handy spielt das, deshalb wird daraus PCM.
export function alsPcm(datei) {
  if (datei.length < 44 || datei.toString('ascii', 0, 4) !== 'RIFF' || datei.toString('ascii', 8, 12) !== 'WAVE') return datei;
  let p = 12, form = 0, rate = 8000, kanaele = 1, daten = null;
  while (p + 8 <= datei.length) {
    const art = datei.toString('ascii', p, p + 4), lang = datei.readUInt32LE(p + 4), inhalt = datei.subarray(p + 8, p + 8 + lang);
    if (art === 'fmt ' && inhalt.length >= 16) { form = inhalt.readUInt16LE(0); kanaele = inhalt.readUInt16LE(2); rate = inhalt.readUInt32LE(4); }
    if (art === 'data') daten = inhalt;
    p += 8 + lang + (lang & 1);
  }
  if (!daten || (form !== 6 && form !== 7)) return datei;
  const wert = form === 6
    ? (b) => { const a = b ^ 0x55, stufe = (a & 0x70) >> 4; let w = ((a & 0x0f) << 4) + 8; if (stufe) w = (w + 0x100) << (stufe - 1); return a & 0x80 ? w : -w; }
    : (b) => { const u = ~b & 0xff, w = (((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4); return u & 0x80 ? 0x84 - w : w - 0x84; };
  const aus = Buffer.alloc(44 + daten.length * 2);
  aus.write('RIFF', 0); aus.writeUInt32LE(36 + daten.length * 2, 4); aus.write('WAVEfmt ', 8); aus.writeUInt32LE(16, 16); aus.writeUInt16LE(1, 20); aus.writeUInt16LE(kanaele, 22); aus.writeUInt32LE(rate, 24); aus.writeUInt32LE(rate * kanaele * 2, 28); aus.writeUInt16LE(kanaele * 2, 32); aus.writeUInt16LE(16, 34); aus.write('data', 36); aus.writeUInt32LE(daten.length * 2, 40);
  for (let i = 0; i < daten.length; i++) aus.writeInt16LE(wert(daten[i]), 44 + i * 2);
  return aus;
}

export class FritzBox {
  #ziel; #benutzer; #passwort; #aufgabe = null; #dienste = null; #nc = 0;
  constructor({ adresse, benutzer, passwort }) { this.#ziel = adresseVon(adresse); this.#benutzer = benutzer; this.#passwort = passwort; }
  get host() { return this.#ziel.host; }
  get basis() { return `http://${this.#ziel.host}:${this.#ziel.port}`; }

  async #holen(url, optionen = {}) {
    try { return await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000), ...optionen }); }
    catch { throw new FritzFehler('Die FRITZ!Box antwortet nicht.'); }
  }
  async dienste() {
    if (this.#dienste) return this.#dienste;
    const r = await this.#holen(this.basis + '/tr64desc.xml');
    if (!r.ok) throw new FritzFehler('Unter dieser Adresse gibt es keine FRITZ!Box mit TR-064. In der Box „Zugriff für Anwendungen zulassen“ einschalten.');
    const l = new Map(bloecke(await r.text(), 'service').map((s) => [feld(s, 'serviceType').replace('urn:dslforum-org:service:', ''), feld(s, 'controlURL')]));
    if (!l.size) throw new FritzFehler('Unter dieser Adresse gibt es keine FRITZ!Box mit TR-064.');
    return (this.#dienste = l);
  }
  #ausweis(methode, pfad) {
    const a = this.#aufgabe, nc = (++this.#nc).toString(16).padStart(8, '0'), cnonce = crypto.randomBytes(8).toString('hex');
    const antwort = md5(`${md5(`${this.#benutzer}:${a.realm}:${this.#passwort}`)}:${a.nonce}:${nc}:${cnonce}:auth:${md5(`${methode}:${pfad}`)}`);
    return `Digest username="${this.#benutzer.replace(/["\\]/g, '')}", realm="${a.realm}", nonce="${a.nonce}", uri="${pfad}", algorithm=MD5, response="${antwort}", qop=auth, nc=${nc}, cnonce="${cnonce}"`;
  }
  async ruf(dienst, aktion, werte = {}) {
    const pfad = (await this.dienste()).get(dienst);
    if (!pfad?.startsWith('/')) throw new FritzFehler('Diese FRITZ!Box kann das nicht.');
    const art = 'urn:dslforum-org:service:' + dienst;
    const koerper = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${aktion} xmlns:u="${art}">${Object.entries(werte).map(([k, w]) => `<${k}>${xmlText(w)}</${k}>`).join('')}</u:${aktion}></s:Body></s:Envelope>`;
    const senden = () => this.#holen(this.basis + pfad, { method: 'POST', body: koerper, headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPAction: `${art}#${aktion}`, ...(this.#aufgabe ? { Authorization: this.#ausweis('POST', pfad) } : {}) } });
    let r = await senden();
    if (r.status === 401) {
      const kopf = r.headers.get('www-authenticate') || '', teil = (n) => new RegExp(`${n}="([^"]*)"`).exec(kopf)?.[1];
      await r.body?.cancel();
      if (!teil('nonce')) throw new FritzFehler('Die FRITZ!Box lehnt die Anmeldung ab.', true);
      this.#aufgabe = { realm: teil('realm'), nonce: teil('nonce') }; this.#nc = 0;
      r = await senden();
    }
    const text = await r.text();
    if (r.status === 401) throw new FritzFehler('Benutzer oder Passwort der FRITZ!Box stimmen nicht.', true);
    if (!r.ok) { const code = feld(text, 'errorCode'); throw new FritzFehler(code === '606' ? 'Diesem Benutzer fehlt in der FRITZ!Box das Recht dafür.' : `Die FRITZ!Box meldet einen Fehler${code ? ' (' + code + ')' : ''}.`); }
    return (name) => feld(text, name);
  }
  // Listen liefert die Box als Adresse mit Sitzungsnummer. Gefragt wird immer die eingestellte Box.
  async liste(url, zusatz = '') {
    let u; try { u = new URL(url); } catch { throw new FritzFehler('Die FRITZ!Box liefert keine Liste.'); }
    const r = await this.#holen(this.basis + u.pathname + u.search + zusatz);
    if (!r.ok) throw new FritzFehler('Die FRITZ!Box liefert keine Liste.');
    const t = await r.text();
    if (t.length > 4e6) throw new FritzFehler('Die Liste der FRITZ!Box ist zu groß.');
    return t;
  }
  async anrufe(buch) { const r = await this.ruf('X_AVM-DE_OnTel:1', 'GetCallList'); return anrufeAus(await this.liste(r('NewCallListURL'), '&days=30&max=80'), buch); }
  async buch() {
    const buch = new Map(), ids = (await this.ruf('X_AVM-DE_OnTel:1', 'GetPhonebookList'))('NewPhonebookList').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 8);
    for (const id of ids) { try { const r = await this.ruf('X_AVM-DE_OnTel:1', 'GetPhonebook', { NewPhonebookID: id }); buchAus(await this.liste(r('NewPhonebookURL')), buch); } catch (e) { if (e.anmeldung) throw e; } }
    return buch;
  }
  async anrufbeantworter(buch) {
    const liste = bloecke((await this.ruf('X_AVM-DE_TAM:1', 'GetList'))('NewTAMList'), 'Item');
    const da = liste.filter((x) => feld(x, 'Display') === '1' || feld(x, 'Enable') === '1').slice(0, 5);
    const geraete = [], nachrichten = [], quellen = new Map();
    for (const x of da) {
      const i = Number(feld(x, 'Index'));
      geraete.push({ nr: i, name: feld(x, 'Name') || 'Anrufbeantworter', an: feld(x, 'Enable') === '1' });
      const url = (await this.ruf('X_AVM-DE_TAM:1', 'GetMessageList', { NewIndex: i }))('NewURL');
      quellen.set(i, url);
      nachrichten.push(...nachrichtenAus(await this.liste(url), i, buch));
    }
    nachrichten.sort((a, b) => b.zeit.localeCompare(a.zeit));
    return { geraete, nachrichten: nachrichten.slice(0, 40), quellen };
  }
  async ansage(listenUrl, pfad) {
    if (!/^\/download\.lua\?path=\/data\/[\w./-]+$/.test(pfad) || pfad.includes('..')) throw new FritzFehler('Diese Nachricht lässt sich nicht laden.');
    const sid = /[?&]sid=([0-9a-fA-F]+)/.exec(listenUrl)?.[1];
    if (!sid) throw new FritzFehler('Diese Nachricht lässt sich nicht laden.');
    // Je nach Modell liefert der TR-064-Port oder die Weboberfläche die Datei.
    for (const basis of [this.basis, `http://${this.#ziel.host}`]) {
      let r; try { r = await this.#holen(`${basis}${pfad}&sid=${sid}`); } catch { continue; }
      if (!r.ok || Number(r.headers.get('content-length')) > 2e7) { await r.body?.cancel(); continue; }
      const d = Buffer.from(await r.arrayBuffer());
      if (d.toString('ascii', 0, 4) === 'RIFF') return alsPcm(d);
    }
    throw new FritzFehler('Die FRITZ!Box gibt die Aufnahme nicht heraus.');
  }
  loeschen(tam, nr) { return this.ruf('X_AVM-DE_TAM:1', 'DeleteMessage', { NewIndex: tam, NewMessageIndex: nr }); }
  gehoert(tam, nr) { return this.ruf('X_AVM-DE_TAM:1', 'MarkMessage', { NewIndex: tam, NewMessageIndex: nr, NewMarkedAsRead: 1 }); }
  abSchalten(tam, an) { return this.ruf('X_AVM-DE_TAM:1', 'SetEnable', { NewIndex: tam, NewEnable: an ? 1 : 0 }); }
  // Das Gäste-WLAN ist das letzte der WLAN-Netze (bei zwei Funkbändern das dritte, bei drei das vierte).
  async gastDienst() { const n = [...(await this.dienste()).keys()].filter((k) => k.startsWith('WLANConfiguration:')).map((k) => Number(k.split(':')[1])); const max = Math.max(0, ...n); return max >= 2 ? 'WLANConfiguration:' + max : null; }
  async gastSchalten(an) { const d = await this.gastDienst(); if (!d) throw new FritzFehler('Diese FRITZ!Box hat kein Gäste-WLAN.'); await this.ruf(d, 'SetEnable', { NewEnable: an ? 1 : 0 }); }
  async netz() {
    const still = async (fn) => { try { return await fn(); } catch (e) { if (e.anmeldung) throw e; return null; } };
    const [lage, rate, gast] = [
      await still(async () => { const r = await this.ruf('WANCommonInterfaceConfig:1', 'GetCommonLinkProperties'); return { verbunden: r('NewPhysicalLinkStatus') === 'Up', max: Number(r('NewLayer1DownstreamMaxBitRate')) / 1e6 || null }; }),
      await still(async () => { const r = await this.ruf('WANCommonInterfaceConfig:1', 'X_AVM-DE_GetOnlineMonitor', { NewSyncGroupIndex: 0 }); const w = Number(r('Newds_current_bps').split(',')[0]); return Number.isFinite(w) ? w * 8 / 1e6 : null; }),
      await still(async () => { const d = await this.gastDienst(); if (!d) return null; const r = await this.ruf(d, 'GetInfo'); return { an: r('NewEnable') === '1', name: r('NewSSID').slice(0, 40) }; })
    ];
    return { internet: lage ? { ...lage, jetzt: rate } : null, gast };
  }
}

// Zeile des Anrufmonitors: Datum;RING;Nr;Anrufer;Angerufene;Leitung;
export class Anrufmonitor extends EventEmitter {
  #sock = null; #uhr = null; #aus = false; #frist = null;
  constructor(host, port = 1012) { super(); this.host = host; this.port = port; this.da = false; this.#los(); }
  #los() {
    if (this.#aus) return;
    let rest = '';
    const s = this.#sock = net.connect({ host: this.host, port: this.port });
    s.setEncoding('utf8'); s.setKeepAlive(true, 30000);
    s.on('connect', () => { this.da = true; this.emit('lage'); });
    s.on('data', (t) => { const z = (rest + t).split('\n'); rest = z.pop().slice(-500); for (const x of z) this.zeile(x.trim()); });
    s.on('error', () => {});
    s.on('close', () => { if (this.da) { this.da = false; this.emit('lage'); } this.emit('ende', null); if (!this.#aus) { this.#uhr = setTimeout(() => this.#los(), 60000); this.#uhr.unref?.(); } });
  }
  zeile(x) {
    const [, was, nr, anrufer] = x.split(';');
    if (was === 'RING') { this.emit('klingelt', { id: nr, nummer: nummerKurz(anrufer) }); clearTimeout(this.#frist); this.#frist = setTimeout(() => this.emit('ende', nr), 90000); this.#frist.unref?.(); }
    else if (was === 'CONNECT' || was === 'DISCONNECT') this.emit('ende', nr, was === 'DISCONNECT');
  }
  zu() { this.#aus = true; clearTimeout(this.#uhr); clearTimeout(this.#frist); this.#sock?.destroy(); }
}
