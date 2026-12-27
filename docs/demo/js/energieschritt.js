// Dritter Schritt im Assistenten, wenn SOLASI fehlt: gefundene Sensoren für die Energieseite anbieten.
import { useState } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, speichern, melden } from './kern.js';
import { Schalter } from './teile.js';

const ROLLEN = [['solar', 'Solarleistung'], ['haus', 'Hausverbrauch'], ['netz', 'Netz']];
export const hatVorschlag = (v) => Boolean(v) && Object.values(v).some((l) => l.length);

export function Energieschritt({ vorschlag, fertig }) {
  const s = useStand(), [laeuft, setLaeuft] = useState(false), [minus, setMinus] = useState(false);
  // Vorausgewählt ist nur, was eindeutig ist.
  const [wahl, setWahl] = useState(() => Object.fromEntries(ROLLEN.map(([r]) => [r, vorschlag[r].length === 1 ? vorschlag[r][0].id : ''])));
  const [akkus, setAkkus] = useState(() => vorschlag.speicher.map((x) => ({ ...x, an: true, kwh: '' })));
  const akku = (i, teil) => setAkkus(akkus.map((x, j) => (j === i ? { ...x, ...teil } : x)));
  const los = async () => {
    setLaeuft(true);
    const speicher = akkus.filter((x) => x.an).map((x) => ({ name: x.name.slice(0, 24), stand: [x.id], kwh: parseFloat(x.kwh.replace(',', '.')) || 5 }));
    try {
      await speichern({ energie: { ...s.config.energie, ...Object.fromEntries(ROLLEN.map(([r]) => [r, wahl[r] ? [wahl[r]] : []])), netzUmkehren: Boolean(wahl.netz) && minus, speicher } });
      await fertig();
    } catch (e) { melden(e.message); }
    setLaeuft(false);
  };
  return html`<p class="still">Diese Sensoren passen dem Namen nach. Prüfe sie kurz. Ändern kannst du alles unter Einstellungen > Energie.</p>
    ${ROLLEN.filter(([r]) => vorschlag[r].length).map(([r, name]) => html`<label key=${r} class="feld">${name}<select data-rolle=${r} onChange=${(e) => setWahl({ ...wahl, [r]: e.target.value })}><option value="" selected=${!wahl[r]}>Nicht zuordnen</option>${vorschlag[r].map((x) => html`<option key=${x.id} value=${x.id} selected=${wahl[r] === x.id}>${x.name} · ${x.wert} ${x.einheit}</option>`)}</select></label>`)}
    ${wahl.netz && html`<div class="liste-zeilen"><div class="zeile"><span class="name">Bezug ist negativ<span class="neben unter">Nur einschalten, wenn dein Zähler beim Strombezug Minus zeigt</span></span><${Schalter} an=${minus} name="Bezug ist negativ" onClick=${() => setMinus(!minus)} /></div></div>`}
    ${akkus.map((x, i) => html`<div key=${x.id} class="liste-zeilen"><div class="zeile"><span class="name">${x.name}<span class="neben unter">Speicher · ${x.wert} ${x.einheit}</span></span><${Schalter} an=${x.an} name=${x.name + ' übernehmen'} onClick=${() => akku(i, { an: !x.an })} /></div>${x.an && html`<label class="feld">Größe in kWh<input inputmode="decimal" placeholder="5" value=${x.kwh} onInput=${(e) => akku(i, { kwh: e.target.value })} /></label>`}</div>`)}
    <button class="knopf voll" disabled=${laeuft} onClick=${los}>Übernehmen und los</button>
    <button class="knopf leer voll" disabled=${laeuft} onClick=${fertig}>Überspringen</button>`;
}
