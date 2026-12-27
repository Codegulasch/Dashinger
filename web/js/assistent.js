// Erste Einrichtung: Räume aus Home Assistant übernehmen, Module wählen, fertig.
import { useState, useEffect } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, anfrage, speichern, melden, modul, vonHand } from './kern.js';
import { Energieschritt, hatVorschlag } from './energieschritt.js';
import { Module, Sicherung } from './einstellungen.js';
import { Schalter } from './teile.js';
import { packen, ziele } from './stockwerke.js';

const anzahl = (r) => ['licht', 'schalter', 'heizung', 'fenster', 'temperatur', 'feuchte', 'medien'].reduce((n, k) => n + r[k].length, 0);

export function Assistent() {
  const s = useStand(), [schritt, setSchritt] = useState(1), [haus, setHaus] = useState(null), [aus, setAus] = useState([]), [fehler, setFehler] = useState(''), [laeuft, setLaeuft] = useState(false), [wahl, setWahl] = useState({}), [energie, setEnergie] = useState(null);
  const laden = () => { setFehler(''); anfrage('bereiche').then((r) => { setHaus(r.haus); setEnergie(r.energie); setAus(r.haus.flatMap((g) => g.raeume).filter((x) => !anzahl(x)).map((x) => x.id)); }, (e) => setFehler(e.message)); };
  useEffect(() => { if (s.verbindung.verbunden) laden(); }, [s.verbindung.verbunden]);
  const gewaehlt = packen((haus || []).map((g) => ({ ...g, raeume: g.raeume.filter((r) => !aus.includes(r.id)) })), wahl);
  const moeglich = ziele(haus || []);
  const speichere = async (teile, weiter) => { setLaeuft(true); try { await speichern(teile); weiter(); } catch (e) { melden(e.message); } setLaeuft(false); };
  const uebernehmen = () => speichere({ haus: gewaehlt, start: { ...s.config.start, raeume: gewaehlt.flatMap((g) => g.raeume).slice(0, 4).map((r) => r.id) } }, () => setSchritt(2));
  const fertig = () => speichere({ eingerichtet: true }, () => { location.hash = '#start'; });

  // Ohne SOLASI schlägt ein dritter Schritt eigene Sensoren vor.
  const mitEnergie = modul('energie') && !s.solasi && !vonHand() && hatVorschlag(energie), schritte = mitEnergie || schritt === 3 ? 3 : 2;
  const titel = schritt === 3 ? html`Noch eins.<br />Dein Strom.` : schritt === 1 ? html`Willkommen bei Dashinger.<br />Deine Räume.` : html`Fast fertig.<br />Was brauchst du?`;
  return html`<main class="seite himmel schmal assistent"><div class="kopf"><span class="still">Schritt ${schritt} von ${schritte}</span></div><h1 class="titel">${titel}</h1><div class="innen" style="margin-top:16px">
    ${schritt === 3 ? html`<${Energieschritt} vorschlag=${energie} fertig=${fertig} />` : schritt === 2 ? html`<${Module} />${s.app && html`<p class="still">Aufs Handy bringst du Dashinger danach unter Einstellungen > Handy und Tablet.</p>`}<button class="knopf voll" disabled=${laeuft} onClick=${mitEnergie ? () => setSchritt(3) : fertig}>${mitEnergie ? 'Weiter' : 'Los geht’s'}</button>` : html`
      ${!s.verbindung.verbunden && html`<p class="still">${s.verbindung.fehler || 'Home Assistant wird verbunden …'}</p>`}
      ${fehler && html`<p role="alert" style="color:var(--rot)">${fehler}</p><button class="knopf leer voll" onClick=${laden}>Noch einmal</button>`}
      ${haus && !haus.length && html`<p class="still">In Home Assistant sind noch keine Bereiche angelegt. Du kannst die Räume später selbst anlegen.</p>`}
      ${haus?.length > 0 && html`<p class="still">Aus den Bereichen in Home Assistant. Wähle je Raum das Stockwerk oder den Außenbereich. Anordnen kannst du sie später unter Räume.</p>`}
      ${(haus || []).map((g) => html`<h2 class="klein" style="margin-top:18px" key=${g.id}>${g.name}</h2><div class="liste-zeilen">${g.raeume.map((r) => { const an = !aus.includes(r.id), n = anzahl(r); return html`<div class="zeile" key=${r.id}><span class="name">${r.name}<span class="neben unter">${n === 1 ? '1 Gerät' : `${n} Geräte`}</span><select class="ort" aria-label=${'Stockwerk für ' + r.name} disabled=${!an} onChange=${(e) => setWahl({ ...wahl, [r.id]: e.target.value })}>${moeglich.map((z) => html`<option key=${z.wert} value=${z.wert} selected=${(wahl[r.id] || g.id) === z.wert}>${z.name}</option>`)}</select></span><${Schalter} an=${an} name=${r.name + ' übernehmen'} onClick=${() => setAus(an ? [...aus, r.id] : aus.filter((x) => x !== r.id))} /></div>`; })}</div>`)}
      ${gewaehlt.length > 0 && html`<button class="knopf voll" disabled=${laeuft} onClick=${uebernehmen}>Räume übernehmen</button>`}
      <button class="knopf leer voll" onClick=${() => setSchritt(2)}>Ohne Übernahme weiter</button>
      <h2 class="klein" style="margin-top:28px">Umzug von einer anderen Installation</h2><${Sicherung} nurEinspielen danach=${() => { location.hash = '#start'; }} />`}
  </div></main>`;
}
