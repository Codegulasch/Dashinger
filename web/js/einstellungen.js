import { useState, useEffect } from '../lib/preact-htm.js';
import { html, LOCALE, t } from './sprache.js';
import { BAUFORMEN, bauform } from './druckerbild.js';
import { useStand, anfrage, speichern, melden, gerName, alleRaeume, mitSolasi, useEntwurf, useUngesichert, kurznamen, modul } from './kern.js';
import { Erweiterungen } from './erweiterungen.js';
import { MODULE } from './module.js';
import { Tonne } from './muell.js';
import { umrechnen } from './raster.js';
import { TelefonEinstellungen } from './telefon.js';
import { Unterwegs } from './unterwegs.js';
import { MedienEinstellungen, sichtbar } from './medien.js';
import { KachelEinstellungen } from './kacheln.js';
import { DiesesGeraet, KalenderSeite, HinweiseSeite } from './mehr.js';
import { Uhr, Schalter, Zugeordnet, Pfeile, Rueckfrage } from './teile.js';

export function Verbinden({ erst }) {
  const s = useStand(), [url, setUrl] = useState(s.config.ha.url), [token, setToken] = useState(''), [laeuft, setLaeuft] = useState(false), [fehler, setFehler] = useState('');
  useUngesichert(!erst && (url !== s.config.ha.url || Boolean(token)));
  const los = async (e) => { e.preventDefault(); setLaeuft(true); setFehler(''); try { const r = await anfrage('verbinden', 'POST', { url, token }); setToken(''); melden('Verbunden mit Home Assistant ' + r.version + '.'); } catch (x) { setFehler(x.message); } setLaeuft(false); };
  return html`<form onSubmit=${los}>
    <label class="feld">Adresse von Home Assistant<input type="url" required placeholder="http://192.168.1.20:8123" autocapitalize="off" autocorrect="off" value=${url} onInput=${(e) => setUrl(e.target.value)} /></label>
    <label class="feld">Langlebiger Zugangstoken<input type="password" autocomplete="off" required=${!s.config.ha.token} placeholder=${s.config.ha.token ? 'gespeichert' : ''} value=${token} onInput=${(e) => setToken(e.target.value)} /></label>
    <p class="still" style="font-size:14px;margin-top:8px">In Home Assistant unten links auf deinen Namen, dann „Sicherheit“ und ganz unten „Token erstellen“.</p>
    ${fehler && html`<p role="alert" style="color:var(--rot);margin-top:10px">${fehler}</p>`}
    <button class="knopf" style="width:100%;margin-top:14px" disabled=${laeuft}>${laeuft ? 'Wird geprüft …' : 'Verbinden'}</button></form>`;
}

const ansicht = { sonne: 'Wie draußen', hell: 'Hell', dunkel: 'Dunkel' };
function gruppen(s) {
  const e = s.config.energie, so = s.solasi, anzahl = e.solar.length + e.haus.length + e.netz.length + e.speicher.length;
  const liste = [
    ['Verbindungen', [
      ['homeassistant', 'Home Assistant', s.verbindung.verbunden ? 'verbunden' : 'getrennt', !s.verbindung.verbunden],
      ...(so ? [['solasi', 'SOLASI', e.solasi === false ? 'ausgeschaltet' : so.lebt ? 'verbunden' : 'meldet sich nicht', e.solasi !== false && !so.lebt]] : []),
      ['telefon', 'Telefon', !s.config.telefon.passwort ? 'nicht eingerichtet' : s.telefon?.fehler ? 'Fehler' : 'verbunden', Boolean(s.telefon?.fehler)]]],
    ['Zuhause', [
      ['startseite', 'Startseite', `${s.config.start.raeume.length} Räume, ${s.config.start.werte.length} ${s.config.start.werte.length === 1 ? 'eigener Wert' : 'eigene Werte'}`],
      ['kacheln', 'Eigene Kacheln', s.config.kacheln.length ? `${s.config.kacheln.length} ${s.config.kacheln.length === 1 ? 'Gruppe' : 'Gruppen'}` : 'beliebige Geräte'],
      ['medien', 'Musik und Medien', s.medien.length ? `${sichtbar(s).length} ${sichtbar(s).length === 1 ? 'Gerät' : 'Geräte'}` : 'nichts gefunden'],
      ['muell', 'Müll', s.config.muell.quellen.length ? `${s.config.muell.quellen.length} ${s.config.muell.quellen.length === 1 ? 'Quelle' : 'Quellen'}` : 'nicht eingerichtet'],
      ['kalender', 'Kalender', s.config.kalender.quellen.length ? `${s.config.kalender.quellen.length} Kalender` : 'nicht eingerichtet'],
      ['hinweise', 'Hinweise', s.config.hinweise.push.length ? 'mit Mitteilungen' : 'auf der Startseite'],
      ['wetter', 'Wetter', s.config.wetter.quelle === 'keine' ? 'ausgeschaltet' : s.wetter?.quelle ? s.wetter.name : 'nicht gefunden'],
      ...((s.druck || []).length ? [['druck', 'Druck', `${s.druck.length - s.druck.filter((x) => s.config.druck.aus.includes(x.id)).length} Drucker`]] : []),
      ...(s.terrarium ? [['terrarium', 'Terrarium', s.config.terrarium.aus ? 'ausgeblendet' : s.terrarium.name]] : []),
      ['raeume', 'Räume', `${alleRaeume().length} Räume, ${s.config.haus.length} ${s.config.haus.length === 1 ? 'Geschoss' : 'Geschosse'}`],
      ['energie', 'Energie', mitSolasi() ? 'Werte aus SOLASI' : anzahl ? 'eigene Sensoren' : 'nicht eingerichtet']]],
    ['Dashinger', [
      ['geraet', 'Dieses Gerät', 'Sprache, Wandtablet, Startseite'],
      ['module', 'Module', `${MODULE.filter((m) => modul(m.id)).length} von ${MODULE.length} an`],
      ...(s.app ? [['geraete', 'Handy und Tablet', 'eigene App, auch unterwegs']] : []),
      ['darstellung', 'Darstellung', ansicht[s.config.darstellung]],
      ['passwort', 'Passwort', s.config.passwort ? 'gesetzt' : 'keins gesetzt'],
      ['update', 'Update', s.update?.verfuegbar ? `Version ${s.update.verfuegbar} verfügbar` : s.update?.bereit ? `Version ${s.update.bereit} liegt bereit` : `Version ${s.version}`, Boolean(s.update?.verfuegbar || s.update?.bereit)],
      ['sicherung', 'Sicherung', 'Herunterladen, einspielen'],
      ['ueber', 'Über Dashinger', 'Ein Codegulasch Projekt']]]
  ];
  // Einstellungen abgeschalteter Module verschwinden
  const gehoert = { kalender: 'kalender', medien: 'medien', solasi: 'energie', energie: 'energie', telefon: 'telefon', muell: 'muell', wetter: 'wetter', druck: 'druck', terrarium: 'terrarium' };
  return liste.map(([name, punkte]) => [name, punkte.filter(([id]) => modul(gehoert[id]) && !(s.app && id === 'update'))]).filter(([, punkte]) => punkte.length);
}
export function Module() {
  const s = useStand(), [laeuft, setLaeuft] = useState(false);
  const gefunden = { kalender: s.config.kalender.quellen.length, medien: s.medien.length, energie: s.solasi || Object.values(s.config.energie).some((w) => Array.isArray(w) && w.length), wetter: s.wetter?.quelle, muell: s.config.muell.quellen.length, telefon: s.config.telefon.passwort, druck: s.druck?.length, terrarium: s.terrarium };
  const setzen = async (id) => { setLaeuft(true); try { await speichern({ module: { ...s.config.module, [id]: !modul(id) } }); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<p class="still">Schalte ab, was du nicht brauchst. Zuordnungen bleiben erhalten.</p>
    <div class="liste-zeilen">${MODULE.map((m) => html`<div class="zeile" key=${m.id}><span class="name">${m.name}<span class="neben unter">${m.text}${modul(m.id) && m.id in gefunden && !gefunden[m.id] ? ' · noch nichts gefunden' : ''}</span></span><${Schalter} an=${modul(m.id)} name=${'Modul ' + m.name} aus=${laeuft} onClick=${() => setzen(m.id)} /></div>`)}</div><${Erweiterungen} />`;
}
const GITHUB = 'https://github.com/Codegulasch/Dashinger';
function Ueber() {
  const s = useStand();
  return html`<p><b>Dashinger</b> ${s.version}<br /><span class="still">Ein Codegulasch Projekt</span></p>
    <a class="knopf voll" href=${GITHUB} target="_blank" rel="noopener noreferrer">Auf GitHub ansehen</a>
    <p class="still" style="margin-top:16px;font-size:14px">Freie Software unter der AGPL 3.0. Verwendet Preact und htm (MIT) und die Schrift Geist (OFL).</p>`;
}
const SEITEN = { geraet: ['Dieses Gerät', DiesesGeraet], kalender: ['Kalender', KalenderSeite], hinweise: ['Hinweise', HinweiseSeite], medien: ['Musik und Medien', MedienEinstellungen], kacheln: ['Eigene Kacheln', KachelEinstellungen], geraete: ['Handy und Tablet', Unterwegs], telefon: ['Telefon', TelefonEinstellungen], homeassistant: ['Home Assistant', Heimverbindung], solasi: ['SOLASI', Solasi], startseite: ['Startseite', () => html`<${Verweis} text="Wähle, was auf der Startseite unter der Szene steht: Hinweise, Druck, Aussicht, Räume und eigene Werte." ziel="#start//bearbeiten" tun="Startseite bearbeiten" />`], raeume: ['Räume', () => html`<${Verweis} text="Räume und Geschosse anlegen, verschieben und ihnen Geräte aus Home Assistant zuordnen." ziel="#raeume//bearbeiten" tun="Räume bearbeiten" />`], energie: ['Energie', Energie], muell: ['Müll', Muell], wetter: ['Wetter', WetterSeite], druck: ['Druck', Drucker], terrarium: ['Terrarium', TerrariumSeite], darstellung: ['Darstellung', Darstellung], passwort: ['Passwort', Passwort], update: ['Update', Update], sicherung: ['Sicherung', Sicherung], module: ['Module', Module], ueber: ['Über Dashinger', Ueber] };
const Verweis = ({ text, ziel, tun }) => html`<p class="still">${text}</p><a class="knopf voll" href=${ziel}>${tun}</a>`;

export function Einstellungen({ punkt }) {
  const s = useStand(), breit = useBreit(), wahl = Object.hasOwn(SEITEN, punkt || '') ? punkt : breit ? 'homeassistant' : null, [titel, Seite] = SEITEN[wahl] || [];
  const uebersicht = html`<nav class="uebersicht" aria-label="Einstellungen">${gruppen(s).map(([name, punkte]) => html`<section key=${name}><h2 class="klein">${name}</h2><div class="gruppe">${punkte.map(([id, n, stand, warnung]) => html`<a key=${id} href=${'#einstellungen/' + id} aria-current=${breit && id === wahl ? 'page' : null}><span class="name">${n}</span><span class=${'stand' + (warnung ? ' warnung' : '')}>${stand}</span><${Winkel} /></a>`)}</div></section>`)}<p class="still version">Dashinger ${s.version} · Ein Codegulasch Projekt</p></nav>`;
  const seite = wahl && html`<div class="einzeln" key=${wahl}><h1 class=${breit ? 'untertitel' : 'titel'}>${titel}</h1><div class="innen"><${Seite} /></div></div>`;
  if (!breit && wahl) return html`<main class="seite himmel schmal"><div class="kopf"><a class="taste zurueck" href="#einstellungen"><${Winkel} />Einstellungen</a></div>${seite}</main>`;
  return html`<main class="seite himmel einstellungen"><div class="kopf"><${Uhr} /></div><h1 class="titel">Einstellungen</h1><div class="haelften">${uebersicht}${breit && seite}</div></main>`;
}
const Winkel = () => html`<svg class="winkel" aria-hidden="true" viewBox="0 0 8 14" width="8" height="14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
function useBreit() { const q = matchMedia('(min-width: 960px)'), [b, setB] = useState(q.matches); useEffect(() => { const f = () => setB(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []); return b; }

function WetterSeite() {
  const s = useStand(), c = s.config.wetter, w = s.wetter, [l, setL] = useState([]);
  useEffect(() => { anfrage('entitaeten').then((x) => setL(x.filter((e) => e.id.startsWith('weather.'))), (e) => melden(e.message)); }, []);
  const setzen = (teil) => speichern({ wetter: { ...c, ...teil } }).catch((e) => melden(e.message));
  return html`<p class="still">Dashinger liest Wetter und Prognose über Home Assistant.</p>
    <label class="feld">Quelle<select value=${c.quelle} onChange=${(e) => setzen({ quelle: e.target.value })}><option value="" selected=${!c.quelle}>Automatisch</option>${l.map((e) => html`<option key=${e.id} value=${e.id} selected=${c.quelle === e.id}>${e.name}</option>`)}${c.quelle && c.quelle !== 'keine' && !l.some((e) => e.id === c.quelle) && html`<option value=${c.quelle} selected>${c.quelle}</option>`}<option value="keine" selected=${c.quelle === 'keine'}>Kein Wetter</option></select></label>
    <div class="zeile" style="margin-top:14px"><span class="name">Wetter in der Szene<span class="neben unter">Wolken, Regen, Schnee und Nebel</span></span><${Schalter} an=${c.szene} name="Wetter in der Szene" onClick=${() => setzen({ szene: !c.szene })} /></div>
    <h2 style="margin-top:28px">Solarprognose</h2>
    ${w?.solar.length ? html`<p class="still" style="margin-top:6px">Die Prognose kommt an und steht auf der Zeitleiste und unter Aussicht.</p>` : html`<p class="still" style="margin-top:6px">Es kommt noch keine Prognose an. So richtest du sie in Home Assistant ein:</p>
      <ol class="schritte"><li>Unter „Einstellungen > Geräte & Dienste“ die Integration „Forecast.Solar“ hinzufügen, mit Ausrichtung, Neigung und Leistung deiner Module.</li><li>Unter „Einstellungen > Dashboards > Energie“ deine Solaranlage öffnen, „Prognose“ einschalten und Forecast.Solar ankreuzen.</li><li>Hier erscheint sie nach spätestens 30 Minuten.</li></ol>`}`;
}
function Heimverbindung() {
  const s = useStand(), v = s.verbindung;
  if (s.app) return html`<p class="still">${v.verbunden ? 'Dashinger läuft als App in Home Assistant und ist direkt verbunden. Ein Token ist nicht nötig.' : v.fehler || 'Keine Verbindung.'}</p>`;
  return html`<p class="still">${v.verbunden ? 'Die Verbindung steht.' : v.fehler || 'Keine Verbindung.'}</p><${Verbinden} />`;
}
function Solasi() {
  const s = useStand(), [laeuft, setLaeuft] = useState(false), an = s.config.energie.solasi !== false, so = s.solasi;
  const los = async () => { setLaeuft(true); try { await speichern({ energie: { ...s.config.energie, solasi: !an } }); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<p class="still">Dashinger liest SOLASI über Home Assistant. Eine eigene Anmeldung ist nicht nötig.</p>
    <div class="liste-zeilen"><div class="zeile"><span class="name">SOLASI verwenden<span class="neben unter">Ausgeschaltet gelten die Sensoren unter „Energie“</span></span><${Schalter} an=${an} name="SOLASI verwenden" aus=${laeuft} onClick=${los} /></div>
    <div class="zeile"><span class="name">Verbindung</span><span class="wert">${!so ? 'nicht gefunden' : so.lebt ? 'steht' : 'SOLASI meldet sich nicht'}</span></div>
    ${so && html`<div class="zeile"><span class="name">Speicher</span><span class="wert">${so.speicher.map((x) => x.name).join(', ') || 'keine'}</span></div><div class="zeile"><span class="name">Schalten über MQTT</span><span class="wert">${so.schalter.regelung != null && so.schalter.notaus != null ? 'möglich' : 'nicht möglich'}</span></div>`}</div>
    ${!so && html`<p class="still">SOLASI ist nicht installiert oder läuft nicht. Du brauchst es nicht: eigene Sensoren trägst du unter <a href="#einstellungen/energie">Energie</a> ein.</p><a class="knopf voll" href="#einstellungen/module">SOLASI installieren</a>`}`;
}

// Kurze Namen für die Speicher aus SOLASI, so wie sie in Dashinger stehen sollen.
function Speichernamen() {
  const s = useStand(), { d, anders, setzen, verwerfen, sichern } = useEntwurf('speichernamen'), [laeuft, setLaeuft] = useState(false), kurz = kurznamen((s.solasi?.speicher || []).map((x) => x.name));
  const los = async () => { setLaeuft(true); try { await sichern(); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  if (!s.solasi?.speicher.length) return null;
  return html`<h2 class="klein" style="margin-top:20px">Namen der Speicher</h2>${s.solasi.speicher.map((x, i) => html`<label key=${x.name} class="feld">${x.name}<input data-speicher=${x.name} maxlength="24" placeholder=${kurz[i]} value=${d[x.name] || ''} onInput=${(e) => { const n = { ...d }; if (e.target.value.trim()) n[x.name] = e.target.value; else delete n[x.name]; setzen(n); }} /></label>`)}
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
const TEILE = { heute: 'Strom im Haus', wasser: 'Wasser', speicher: 'Speicher', phasen: 'Netz, Zähler und Phasen', verlauf: 'Leistung heute', steuerung: 'Steuerung' };
const ZAEHLER = [['bezug', 'Netzbezug', 'energie'], ['einspeisung', 'Einspeisung', 'energie'], ['solar', 'Solarertrag', 'energie'], ['geladen', 'Speicher geladen', 'energie'], ['entladen', 'Speicher entladen', 'energie'], ['wasser', 'Wasser Haus', 'wasser'], ['garten', 'Wasser Garten', 'wasser']];
// Ohne Auswahl gilt, was im Energie-Dashboard von Home Assistant steht.
function Zaehlerwahl() {
  const s = useStand(), v = s.config.verbrauch, [q, setQ] = useState(null);
  useEffect(() => { anfrage(`statistik?von=${new Date().setHours(0, 0, 0, 0)}&schritt=5minute`).then((x) => setQ(x.quellen), () => {}); }, [JSON.stringify(v)]);
  return html`<h2 class="klein" style="margin-top:28px">Zähler für Tageswerte und Wasser</h2><p class="still" style="font-size:14px">Ohne eigene Auswahl nimmt Dashinger, was im Energie-Dashboard von Home Assistant eingetragen ist.</p>
    <div class="liste-zeilen">${ZAEHLER.map(([r, n, art]) => html`<div key=${r}><${Zugeordnet} name=${n} art=${art} ids=${v[r]} leer=${!q ? 'automatisch' : q[r].length ? 'automatisch: ' + q[r].map(gerName).join(', ') : 'nichts'} setzen=${(ids) => speichern({ verbrauch: { ...v, [r]: ids } }).catch((e) => melden(e.message))} /></div>`)}</div>`;
}
function Energie() {
  const s = useStand(), [laeuft, setLaeuft] = useState(false), b = s.config.energieseite.bausteine, aktiv = mitSolasi();
  const setz = async (bausteine) => { setLaeuft(true); try { await speichern({ energieseite: { bausteine } }); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<h2 class="klein">Auf der Seite Energie</h2><div class="liste-zeilen">${b.map((x, i) => html`<div class="zeile" key=${x.art}><span class="name">${TEILE[x.art]}</span><${Pfeile} liste=${b} i=${i} name=${TEILE[x.art]} setzen=${setz} aus=${laeuft} /><${Schalter} an=${x.an} name=${TEILE[x.art] + ' zeigen'} aus=${laeuft} onClick=${() => setz(b.map((y, j) => (j === i ? { ...y, an: !y.an } : y)))} /></div>`)}</div>
    <${Zaehlerwahl} />
    ${aktiv ? html`<p class="still" style="margin-top:28px">Leistungen und Speicher kommen aus SOLASI. Größen änderst du dort.</p><${Speichernamen} /><details><summary><${Winkel} />Eigene Sensoren (ohne SOLASI)</summary><${Sensoren} /></details>` : html`<h2 class="klein" style="margin-top:32px">Eigene Sensoren</h2><${Sensoren} />`}`;
}
function Sensoren() {
  const { d, anders, setzen: setD, verwerfen, sichern } = useEntwurf('energie'), [laeuft, setLaeuft] = useState(false);
  const sp = (i, teil) => setD({ ...d, speicher: d.speicher.map((x, j) => (j === i ? { ...x, ...teil } : x)) });
  const los = async () => { setLaeuft(true); try { await sichern((x) => ({ ...x, speicher: x.speicher.map((y) => ({ ...y, kwh: parseFloat(String(y.kwh).replace(',', '.')) })) })); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<div class="liste-zeilen">
    <${Zugeordnet} name="Solarleistung" art="leistung" ids=${d.solar} setzen=${(solar) => setD({ ...d, solar })} />
    <${Zugeordnet} name="Hausverbrauch" art="leistung" ids=${d.haus} setzen=${(haus) => setD({ ...d, haus })} />
    <${Zugeordnet} name="Netz" art="leistung" ids=${d.netz} setzen=${(netz) => setD({ ...d, netz })} />
    ${d.netz.length > 0 && html`<div class="zeile"><span class="name">Bezug ist negativ<span class="neben unter">Nur einschalten, wenn dein Zähler beim Strombezug Minus zeigt</span></span><${Schalter} an=${d.netzUmkehren} name="Bezug ist negativ" onClick=${() => setD({ ...d, netzUmkehren: !d.netzUmkehren })} /></div>`}</div>
    ${d.speicher.map((x, i) => html`<div key=${i} class="liste-zeilen" style="padding-bottom:4px"><div class="paar"><label class="feld" style="flex:2">Speicher<input maxlength="24" value=${x.name} onInput=${(e) => sp(i, { name: e.target.value })} /></label><label class="feld">kWh<input inputmode="decimal" value=${x.kwh} onInput=${(e) => sp(i, { kwh: e.target.value })} /></label></div>
      <div style="margin-top:12px"><${Zugeordnet} name="Ladestand" art="prozent" einzeln hinweis=${x.name} ids=${x.stand} setzen=${(stand) => sp(i, { stand })} /></div><button style="height:44px;color:var(--rot);font-weight:500" onClick=${() => setD({ ...d, speicher: d.speicher.filter((_, j) => j !== i) })}>Speicher entfernen</button></div>`)}
    <button class="knopf leer voll" disabled=${d.speicher.length >= 6} onClick=${() => setD({ ...d, speicher: [...d.speicher, { name: ['Dach', 'Garage'][d.speicher.length] || 'Speicher', kwh: [10, 5][d.speicher.length] || 5, stand: [] }] })}>Speicher dazu</button>
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
function Darstellung() {
  const s = useStand();
  return html`<p class="still" style="margin-bottom:16px">„Wie draußen“ wechselt mit dem echten Sonnenstand zwischen hell und dunkel.</p><div class="pillen" role="group" aria-label="Darstellung">${[['sonne', 'Wie draußen'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([k, t]) => html`<button class="pille" style=${s.config.darstellung === k ? '' : 'border:1px solid var(--li)'} aria-pressed=${s.config.darstellung === k ? 'true' : 'false'} onClick=${() => speichern({ darstellung: k }).catch((e) => melden(e.message))}>${t}</button>`)}</div>`;
}
function Passwort() {
  const s = useStand(), [alt, setAlt] = useState(''), [neu, setNeu] = useState(''), hat = s.config.passwort; useUngesichert(Boolean(alt || neu));
  const los = async (wert) => { try { await anfrage('passwort', 'POST', { alt, neu: wert }); setAlt(''); setNeu(''); melden(wert ? 'Passwort gespeichert. Andere Geräte müssen sich neu anmelden.' : 'Passwort entfernt.'); } catch (e) { melden(e.message); } };
  return html`<p class="still">${s.app ? 'Über Home Assistant bist du schon angemeldet. Das Passwort gilt nur für den direkten Port, der ohne Passwort gesperrt ist.' : hat ? 'Dashinger ist mit einem Passwort geschützt.' : 'Ohne Passwort kann jeder in deinem Heimnetz schalten.'}</p>
    <form onSubmit=${(e) => { e.preventDefault(); los(neu); }}>${hat && html`<label class="feld">Bisheriges Passwort<input type="password" autocomplete="current-password" value=${alt} onInput=${(e) => setAlt(e.target.value)} /></label>`}
    <label class="feld">Neues Passwort<input type="password" autocomplete="new-password" minlength="8" required value=${neu} onInput=${(e) => setNeu(e.target.value)} /></label>
    <div class="paar" style="margin-top:14px"><button class="knopf leer">Passwort setzen</button>${hat && html`<button type="button" class="knopf rot" onClick=${() => los('')}>Entfernen</button>`}</div></form>`;
}
export function Sicherung({ nurEinspielen, danach }) {
  const s = useStand();
  const laden = () => { const { module, haus, energie, start, energieseite, darstellung, namen, symbole, muell, druck, terrarium, speichernamen, verbrauch, telefon, kalender, hinweise } = s.config, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ dashinger: 1, module, haus, energie, start, energieseite, darstellung, namen, symbole, muell, druck, terrarium, speichernamen, verbrauch, kalender, hinweise, telefon: { anrufe: telefon.anrufe, tam: telefon.tam, einblenden: telefon.einblenden, box: telefon.box } }, null, 2)], { type: 'application/json' })); a.download = 'dashinger-sicherung.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const lesen = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { let d; try { d = JSON.parse(await f.text()); } catch { throw new Error(t('Das ist keine Sicherung von Dashinger.')); } if (d?.dashinger !== 1 && d?.hauslicht !== 1) throw new Error(t('Das ist keine Sicherung von Dashinger.')); const { medien, kacheln, module, energie, start, energieseite, darstellung, namen, symbole, muell, druck, terrarium, speichernamen, verbrauch, telefon, kalender, hinweise } = d, haus = d.haus && umrechnen(d.haus); if (!confirm(t('Sicherung mit {} Räumen einspielen? Der jetzige Aufbau wird ersetzt.', haus ? alleRaeume(haus).length : 0))) return; await speichern(Object.fromEntries(Object.entries({ medien, kacheln, eingerichtet: true, module, haus, energie, start, energieseite, darstellung, namen, symbole, muell, druck, terrarium, speichernamen, verbrauch, telefon, kalender, hinweise }).filter(([, w]) => w !== undefined))); melden('Sicherung eingespielt.'); danach?.(); } catch (x) { melden(x.message); } };
  return html`<p class="still" style="margin-bottom:16px">Räume, Startseite, Zuordnungen und Gerätenamen, ohne Token und Passwort.</p><div class="paar">${!nurEinspielen && html`<button class="knopf leer" onClick=${laden}>Herunterladen</button>`}<button class="knopf leer" onClick=${(e) => e.currentTarget.nextElementSibling.click()}>Einspielen</button><input type="file" accept="application/json,.json" hidden onChange=${lesen} /></div>`;
}

function Muell() {
  const { d, anders, setzen, verwerfen, sichern } = useEntwurf('muell'), [laeuft, setLaeuft] = useState(false);
  const so = (i, teil) => setzen({ ...d, sorten: d.sorten.map((x, j) => (j === i ? { ...x, ...teil } : x)) });
  const los = async () => { setLaeuft(true); try { await sichern(); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<p class="still">Quelle ist die Integration „Waste Collection Schedule“ in Home Assistant: ein Kalender (calendar.…) oder Sensoren. Gezeigt wird der Baustein „Müll“ auf der Startseite, sobald eine Quelle gewählt ist.</p>
    <div class="liste-zeilen"><${Zugeordnet} name="Quellen" art="muell" hinweis="abfall" ids=${d.quellen} setzen=${(quellen) => setzen({ ...d, quellen })} />
    <label class="feld">Tage voraus<input inputmode="numeric" value=${d.tage} onInput=${(e) => setzen({ ...d, tage: e.target.value })} /></label></div>
    <h2 class="klein" style="margin-top:28px">Sorten</h2><p class="still" style="font-size:14px">Ein Termin bekommt die erste Sorte, deren Name oder Suchbegriff (mit Komma getrennt) im Titel vorkommt. Alles andere ist rosa.</p>
    ${d.sorten.map((x, i) => html`<div key=${i} class="liste-zeilen"><div class="paar"><label class="feld" style="flex:2">Name<input maxlength="24" value=${x.name} onInput=${(e) => so(i, { name: e.target.value })} /></label><label class="feld" style="flex:none;width:64px">Farbe<input type="color" style="padding:4px" value=${x.farbe} onInput=${(e) => so(i, { farbe: e.target.value })} /></label></div>
      <label class="feld">Suchbegriffe<input maxlength="80" value=${x.suche} onInput=${(e) => so(i, { suche: e.target.value })} /></label>
      <div class="zeile" style="border:0"><${Tonne} farbe=${x.farbe} /><span class="name still" style="font-weight:400">${x.name}</span><button style="height:44px;color:var(--rot);font-weight:500" onClick=${() => setzen({ ...d, sorten: d.sorten.filter((_, j) => j !== i) })}>Entfernen</button></div></div>`)}
    <button class="knopf leer voll" disabled=${d.sorten.length >= 12} onClick=${() => setzen({ ...d, sorten: [...d.sorten, { name: 'Neue Sorte', suche: '', farbe: '#e8548a' }] })}>Sorte dazu</button>
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
function Drucker() {
  const s = useStand(), { d, anders, setzen, verwerfen, sichern } = useEntwurf('druck'), [laeuft, setLaeuft] = useState(false);
  const los = async () => { setLaeuft(true); try { await sichern(); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<p class="still">Die Drucker kommen aus PrintDock über Home Assistant. Hier blendest du welche aus oder gibst ihnen in Dashinger einen eigenen Namen.</p>
    ${(s.druck || []).map((x) => { const an = !d.aus.includes(x.id); return html`<div key=${x.id} class="liste-zeilen"><div class="zeile"><span class="name">${x.name}<span class="neben">${x.modell}</span></span><${Schalter} an=${an} name=${x.name + ' zeigen'} onClick=${() => setzen({ ...d, aus: an ? [...d.aus, x.id] : d.aus.filter((i) => i !== x.id) })} /></div>
      <label class="feld" style="margin-top:0">Name in Dashinger<input maxlength="24" placeholder=${x.name} value=${d.namen[x.id] || ''} onInput=${(e) => { const namen = { ...d.namen }; if (e.target.value.trim()) namen[x.id] = e.target.value; else delete namen[x.id]; setzen({ ...d, namen }); }} /></label>
      <label class="feld">Bild<select value=${d.bild?.[x.id] || ''} onChange=${(e) => { const bild = { ...d.bild }; if (e.target.value) bild[x.id] = e.target.value; else delete bild[x.id]; setzen({ ...d, bild }); }}><option value="">Automatisch (${BAUFORMEN[bauform(x)]})</option>${Object.entries(BAUFORMEN).map(([w, n]) => html`<option key=${w} value=${w} selected=${d.bild?.[x.id] === w}>${n}</option>`)}</select></label></div>`; })}
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
function TerrariumSeite() {
  const s = useStand(), { d, anders, setzen, verwerfen, sichern } = useEntwurf('terrarium'), [laeuft, setLaeuft] = useState(false);
  const los = async () => { setLaeuft(true); try { await sichern(); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  return html`<p class="still">Das Terrarium kommt aus dem Add-on Terrarion. Zeiten, Grenzen und Lampen stellst du dort ein, hier nur, wie Dashinger sie zeigt.</p>
    <div class="liste-zeilen"><div class="zeile"><span class="name">Seite zeigen</span><${Schalter} an=${!d.aus} name="Terrarium zeigen" onClick=${() => setzen({ ...d, aus: !d.aus })} /></div></div>
    ${(s.terrarium?.lampen || []).map((l) => html`<label key=${l.id} class="feld">${l.name}<input maxlength="24" placeholder=${l.name} value=${d.namen[l.id] || ''} onInput=${(e) => { const namen = { ...d.namen }; if (e.target.value.trim()) namen[l.id] = e.target.value; else delete namen[l.id]; setzen({ ...d, namen }); }} /></label>`)}
    ${s.terrarium?.verwalter === false && html`<p class="still" style="margin-top:14px">Zum Schalten braucht der Zugriffstoken Administratorrechte. Ohne sie zeigt die Seite nur an.</p>`}
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
const datum = (t) => (t ? new Date(t).toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'noch nie');
function Update() {
  const s = useStand(), [st, setSt] = useState(null), [laeuft, setLaeuft] = useState(''), [frage, setFrage] = useState(null), [repo, setRepo] = useState(null), [token, setToken] = useState(''), [neustart, setNeustart] = useState('');
  useUngesichert(Boolean(token) || (repo != null && st && repo !== st.repo));
  const laden = () => anfrage('update').then((x) => { setSt(x); return x; }, (e) => melden(e.message));
  useEffect(() => { laden(); }, [s.update?.verfuegbar, s.update?.bereit, s.config.update.token]);
  const tun = (name, fn) => async () => { setLaeuft(name); try { await fn(); } catch (e) { melden(e.message); } setLaeuft(''); };
  const zeigen = (x) => { setSt(x); };
  if (!st) return html`<p class="still">Wird geladen …</p>`;
  if (!st.passwort) return html`<p class="still">Dashinger ${st.version}</p><div class="update-karte warn"><p>Updates gibt es nur mit Passwort. Wer Code einspielen darf, kommt an den Zugangstoken zu Home Assistant.</p></div><a class="knopf voll" href="#einstellungen/passwort">Passwort setzen</a>`;
  const gesperrt = Boolean(laeuft) || Boolean(neustart), repoWert = repo ?? st.repo;
  const installiert = (r) => { setNeustart(`Version ${r.version} wird installiert. Dashinger startet gleich neu.`); };
  const einstellen = tun('einstellen', async () => { zeigen(await anfrage('update/einstellen', 'POST', { repo: repoWert, token })); setRepo(null); setToken(''); melden('Gespeichert.'); });
  const waehlen = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; await tun('hochladen', async () => { await anfrage('update/hochladen', 'POST', f); await laden(); })(); };
  return html`<p class="still">Dashinger ${st.version}. Geprüft: ${datum(st.geprueft)}.</p>
    ${!st.starter && html`<div class="update-karte warn"><p>Dashinger läuft hier ohne Starter. Aktualisieren geht nur im Container oder mit „npm start“.</p></div>`}
    ${neustart && html`<div class="update-karte" role="status"><p>${neustart}</p></div>`}
    ${st.misslungen && html`<div class="update-karte warn" role="alert"><h3>Version ${st.misslungen.version} hat nicht funktioniert</h3><p class="still">${st.misslungen.text} Es läuft wieder ${st.version}.</p></div>`}
    ${st.gefunden && html`<div class="update-karte"><h3>Version ${st.gefunden.version} ist da</h3>${st.gefunden.name && html`<p class="still">${st.gefunden.name}</p>`}${st.gefunden.notizen && html`<pre>${st.gefunden.notizen}</pre>`}
      <button class="knopf voll" disabled=${gesperrt || !st.starter} onClick=${() => setFrage({ version: st.gefunden.version, ja: tun('installieren', async () => { installiert(await anfrage('update/installieren', 'POST', {})); }) })}>${laeuft === 'installieren' ? 'Wird geladen …' : 'Installieren'}</button></div>`}
    ${st.bereit && html`<div class="update-karte"><h3>Version ${st.bereit} liegt bereit</h3><p class="still">Die Zip-Datei ist geprüft. Installiert wird erst, wenn du es bestätigst.</p>
      <div class="paar" style="margin-top:12px"><button class="knopf leer" disabled=${gesperrt} onClick=${tun('verwerfen', async () => { zeigen(await anfrage('update/verwerfen', 'POST', {})); })}>Verwerfen</button><button class="knopf" disabled=${gesperrt || !st.starter} onClick=${() => setFrage({ version: st.bereit, ja: tun('installieren', async () => { installiert(await anfrage('update/bereit-installieren', 'POST', {})); }) })}>Installieren</button></div></div>`}
    ${!st.gefunden && !st.bereit && html`<p class="still" style="margin-top:12px">${st.fehler || 'Du hast die neueste Version.'}</p>`}
    <div class="paar" style="margin-top:16px"><button class="knopf leer" disabled=${gesperrt} onClick=${tun('suchen', async () => { zeigen(await anfrage('update/suchen', 'POST', {})); })}>${laeuft === 'suchen' ? 'Sucht …' : 'Jetzt suchen'}</button>
      <button class="knopf leer" disabled=${gesperrt} onClick=${(e) => e.currentTarget.nextElementSibling.click()}>${laeuft === 'hochladen' ? 'Wird geprüft …' : 'Zip-Datei wählen'}</button><input type="file" accept=".zip,application/zip" hidden onChange=${waehlen} /></div>
    <p class="still" style="font-size:14px;margin-top:8px">Dashinger sucht einmal am Tag nach einem neuen Release und installiert nie von selbst.</p>
    <h2 class="klein" style="margin-top:28px">Quelle auf GitHub</h2>
    <form onSubmit=${(e) => { e.preventDefault(); einstellen(); }}>
      <label class="feld">Repo<input autocapitalize="off" autocorrect="off" placeholder="name/Dashinger" value=${repoWert} onInput=${(e) => setRepo(e.target.value)} /></label>
      <label class="feld">Zugangstoken, nur lesen<input type="password" autocomplete="off" placeholder=${st.token ? 'gespeichert' : 'bei privaten Repos nötig'} value=${token} onInput=${(e) => setToken(e.target.value)} /></label>
      <p class="still" style="font-size:14px;margin-top:8px">Bei GitHub unter Settings, Developer settings, Fine-grained tokens, nur für dieses Repo mit „Contents: Read-only“. Der Token bleibt auf dem Server und geht nur an GitHub.</p>
      <div class="paar" style="margin-top:12px"><button class="knopf leer" disabled=${gesperrt || (repoWert === st.repo && !token)}>Speichern</button>${st.token && html`<button type="button" class="knopf rot" disabled=${gesperrt} onClick=${tun('einstellen', async () => { const r = await anfrage('update/einstellen', 'POST', { repo: repoWert, token: null }); zeigen(r); setToken(''); })}>Token entfernen</button>`}</div></form>
    ${st.zurueck != null && html`<h2 class="klein" style="margin-top:28px">Zurück</h2><p class="still">Läuft etwas nicht, geht es zur vorherigen Version zurück. Die Einstellungen von vor dem Update liegen im Datenordner unter „sicherungen“.</p>
      <button class="knopf leer voll" disabled=${gesperrt} onClick=${() => setFrage({ zurueck: true, ja: tun('zurueck', async () => { const r = await anfrage('update/zurueck', 'POST', {}); setNeustart(`Zurück zu ${r.version}. Dashinger startet gleich neu.`); }) })}>Zurück zu ${st.zurueck === 'mitgeliefert' ? 'der mitgelieferten Version' : 'Version ' + st.zurueck}</button>`}
    ${frage && html`<${Rueckfrage} titel=${frage.zurueck ? 'Zur vorherigen Version zurück?' : `Version ${frage.version} installieren?`} text=${frage.zurueck ? 'Dashinger startet kurz neu. Offene Geräte laden danach selbst neu.' : 'Die Einstellungen werden vorher gesichert, Dashinger startet kurz neu. Startet die neue Version nicht, läuft wieder die jetzige.'} tun=${frage.zurueck ? 'Zurück' : 'Installieren'} ja=${frage.ja} zu=${() => setFrage(null)} />`}`;
}
