import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html, LOCALE } from './sprache.js';
import { useStand, geraete, an, da, hell, dimmbar, gerName, schalten } from './kern.js';

export const Schalter = ({ an: ein, name, aus, klasse = "", ...rest }) => html`<button type="button" class=${"schalter " + klasse} role="switch" aria-checked=${ein ? 'true' : 'false'} aria-label=${name} disabled=${aus} ...${rest}><i></i></button>`;

export function Regler({ wert, name, aus, fertig }) {
  const [zieht, setZieht] = useState(null), w = zieht ?? wert;
  useEffect(() => { if (zieht != null && zieht === wert) setZieht(null); }, [wert]);
  return html`<input type="range" class="regler" min="1" max="100" value=${w} disabled=${aus} aria-label=${name} style=${`--p:${w}%`}
    onInput=${(e) => setZieht(Number(e.target.value))} onChange=${(e) => { fertig(Number(e.target.value)); setTimeout(() => setZieht(null), 50); }} />`;
}

export const GeraetZeile = ({ id, name }) => {
  const ok = da(id), ein = an(id), d = dimmbar(id);
  return html`<div class="zeile"><span class="name" style=${d ? 'flex:0 1 auto;max-width:40%' : ''}>${name}${!ok && html`<span class="neben">nicht erreichbar</span>`}</span>
    ${d && ok && html`<${Regler} wert=${ein ? hell(id) : 1} name=${name + ' Helligkeit'} fertig=${(w) => schalten(id, true, w)} /><span class="neben" style="margin:0;width:42px;text-align:right">${ein ? hell(id) + ' %' : 'aus'}</span>`}
    <${Schalter} an=${ein} name=${name} aus=${!ok} onClick=${() => schalten(id, !ein)} /></div>`;
};

const BEREICHE = { licht: ['light', 'switch', 'input_boolean'], schalter: ['switch', 'input_boolean', 'light', 'fan'], heizung: ['climate'], fenster: ['binary_sensor'], temperatur: ['sensor'], feuchte: ['sensor'], leistung: ['sensor'], prozent: ['sensor', 'input_number', 'number'], energie: ['sensor', 'input_number', 'number'], wasser: ['sensor', 'input_number', 'number'], muell: ['calendar', 'sensor'], kalender: ['calendar'], medien: ['media_player'], alles: null };
const passend = {
  fenster: (g) => ['window', 'door', 'opening', 'garage_door'].includes(g.klasse), temperatur: (g) => g.klasse === 'temperature' || /°/.test(g.einheit), feuchte: (g) => g.klasse === 'humidity',
  muell: (g) => g.id.startsWith('calendar.') || /muell|müll|abfall|waste|tonne|leerung|abholung/i.test(g.id + ' ' + g.name),
  energie: (g) => g.klasse === 'energy' || /^(k|M)?Wh$/.test(g.einheit), wasser: (g) => g.klasse === 'water' || ['L', 'l', 'm³', 'gal'].includes(g.einheit),
  leistung: (g) => g.klasse === 'power' || /^(k|M)?W$/.test(g.einheit), prozent: (g) => g.einheit === '%'
};
const klein = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

// Auswahl der Geräte aus Home Assistant. „hinweis“ (z. B. der Raumname) zieht Passendes nach oben.
export function Auswahl({ titel, art, gewaehlt, einzeln, hinweis = '', fertig, zu }) {
  const [alle, setAlle] = useState(null), [fehler, setFehler] = useState(''), [suche, setSuche] = useState(''), [mehr, setMehr] = useState(false), [wahl, setWahl] = useState(gewaehlt), d = useRef(), start = useRef(gewaehlt);
  useEffect(() => { d.current.showModal(); geraete().then(setAlle, (e) => setFehler(e.message)); }, []);
  const b = BEREICHE[art], h = klein(hinweis).slice(0, 5), worte = klein(suche).split(/\s+/).filter(Boolean);
  let liste = (alle || []).filter((g) => (!b || b.includes(g.id.split('.')[0])) && (mehr || !passend[art] || passend[art](g) || start.current.includes(g.id)) && worte.every((w) => klein(g.name + ' ' + g.id).includes(w)));
  const rang = (g) => (start.current.includes(g.id) ? 0 : h && klein(g.name + ' ' + g.id).includes(h) ? 1 : 2);
  liste = liste.map((g) => [rang(g), g]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const gibts = new Set((alle || []).map((g) => g.id)), fort = alle ? wahl.filter((id) => !gibts.has(id)) : [];
  const tippen = (id) => { if (einzeln) setWahl(wahl.includes(id) ? [] : [id]); else setWahl(wahl.includes(id) ? wahl.filter((x) => x !== id) : [...wahl, id]); };
  return html`<dialog ref=${d} aria-label=${titel} onCancel=${(e) => { e.preventDefault(); zu(); }} onClick=${(e) => { if (e.target === d.current) zu(); }}><div class="wahl">
    <div class="oben"><h2>${titel}</h2><button class="taste" style="height:44px;font-weight:600" onClick=${() => { fertig(wahl); zu(); }}>Übernehmen</button></div>
    <div class="innen"><input class="suche" type="search" placeholder="Suchen" aria-label="Geräte suchen" value=${suche} onInput=${(e) => setSuche(e.target.value)} /></div>
    <div class="liste">
      ${fehler && html`<p class="still" style="padding:16px 0">${fehler}</p>`}
      ${!alle && !fehler && html`<p class="still" style="padding:16px 0">Geräte werden geladen …</p>`}
      ${fort.map((id) => html`<button key=${id} class="geraet" aria-pressed="true" onClick=${() => tippen(id)}><i class="haken"></i><span>${id}<small>Gibt es in Home Assistant nicht mehr</small></span></button>`)}
      ${liste.slice(0, 200).map((g) => html`<button key=${g.id} class="geraet" aria-pressed=${wahl.includes(g.id) ? 'true' : 'false'} onClick=${() => tippen(g.id)}><i class="haken"></i><span>${g.name}<small>${g.id}, ${g.z}${g.einheit && ' ' + g.einheit}</small></span></button>`)}
      ${alle && !liste.length && html`<p class="still" style="padding:16px 0">Nichts Passendes gefunden.</p>`}
      ${liste.length > 200 && html`<p class="still" style="padding:16px 0">${liste.length - 200} weitere, bitte oben suchen.</p>`}
      ${alle && passend[art] && !mehr && html`<button class="knopf leer" style="margin-top:16px;width:100%" onClick=${() => setMehr(true)}>Alle ${art === 'fenster' ? 'Kontakte' : 'Sensoren'} zeigen</button>`}
    </div></div></dialog>`;
}

export function Uhr() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const u = setInterval(() => setT(new Date()), 5000); return () => clearInterval(u); }, []);
  return html`<span><b>${t.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}</b> ${t.toLocaleDateString(LOCALE, { weekday: 'long' })}</span>`;
}
export const Zugeordnet = ({ name, ids, art, einzeln, hinweis, setzen, leer = 'nichts' }) => {
  const [auf, setAuf] = useState(false); useStand();
  const text = !ids.length ? leer : ids.length === 1 ? gerName(ids[0]) : ids.length + ' Geräte';
  return html`<button class="zeile" style="width:100%;text-align:left" onClick=${() => setAuf(true)}><span class="name" style="flex:none">${name}</span><span class="wert still" style="flex:1;font-weight:400;overflow-wrap:anywhere">${text}</span></button>
    ${auf && html`<${Auswahl} titel=${name} art=${art} einzeln=${einzeln} hinweis=${hinweis} gewaehlt=${ids} fertig=${setzen} zu=${() => setAuf(false)} />`}`;
};
export const tauschen = (l, i, d) => { const n = [...l], j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n; };
export const Pfeile = ({ liste, i, name, setzen, aus }) => html`<button class="rund" aria-label=${name + ' nach oben'} disabled=${aus || i === 0} onClick=${() => setzen(tauschen(liste, i, -1))}>↑</button><button class="rund" style="margin-left:-6px" aria-label=${name + ' nach unten'} disabled=${aus || i === liste.length - 1} onClick=${() => setzen(tauschen(liste, i, 1))}>↓</button>`;
export function Rueckfrage({ titel, text, tun, gefahr, ja, zu }) {
  const d = useRef(); useEffect(() => { d.current.showModal(); }, []);
  return html`<dialog ref=${d} class="frage" aria-label=${titel} onCancel=${(e) => { e.preventDefault(); zu(); }} onClick=${(e) => { if (e.target === d.current) zu(); }}><div><h2>${titel}</h2><p class="still">${text}</p><div class="paar"><button class="knopf leer" onClick=${zu}>Abbrechen</button><button class=${'knopf' + (gefahr ? ' gefahr' : '')} onClick=${() => { zu(); ja(); }}>${tun}</button></div></div></dialog>`;
}
