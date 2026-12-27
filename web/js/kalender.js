// Die nächsten Termine auf der Startseite.
import { useState, useEffect } from '../lib/preact-htm.js';
import { html, LOCALE, t } from './sprache.js';
import { useStand, anfrage, modul } from './kern.js';

const FARBEN = ['#3b8eea', '#34b36b', '#e8b800', '#e8548a', '#9468c9', '#e2703a'];
const tagText = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function tagTitel(datum, jetzt) {
  const n = Math.round((new Date(datum + 'T12:00') - new Date(tagText(new Date(jetzt)) + 'T12:00')) / 864e5);
  if (n <= 0) return t('Heute');
  if (n === 1) return t('Morgen');
  return new Date(datum + 'T12:00').toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'numeric' });
}
const uhr = (w) => new Date(w).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

export function KalenderKachel({ jetzt }) {
  const s = useStand(), k = s.config.kalender, [d, setD] = useState(null), [fehler, setFehler] = useState(''), schluessel = JSON.stringify(k);
  const da = modul('kalender') && k.quellen.length > 0;
  useEffect(() => {
    if (!da) return undefined;
    let aus = false; const holen = () => anfrage('kalender').then((x) => { if (!aus) { setD(x); setFehler(''); } }, (e) => { if (!aus) setFehler(e.message); });
    holen(); const u = setInterval(holen, 3e5); return () => { aus = true; clearInterval(u); };
  }, [schluessel, da, s.verbindung.verbunden]);
  if (!da) return null;
  const heute = tagText(new Date(jetzt)), tage = [];
  const offen = (d?.termine || []).filter((e) => (e.ganztag ? !e.ende || e.ende > heute : Date.parse(e.ende) > jetzt)).slice(0, 6);
  for (const e of offen) {
    const datum = e.datum < heute ? heute : e.datum;
    let tag = tage.find((x) => x.datum === datum); if (!tag) tage.push(tag = { datum, termine: [] });
    tag.termine.push(e);
  }
  return html`<section class="block kalender" aria-label="Kalender"><div class="btitel"><h2>Kalender</h2></div>
    ${tage.length > 0 && html`<div class="karte liste">${tage.map((tag) => html`<div key=${tag.datum}><p class="tagzeile">${tagTitel(tag.datum, jetzt)}</p>${tag.termine.map((e) => html`<div class="zeile termin" key=${e.kalender + e.start + e.titel}><i style=${`background:${FARBEN[e.quelle % FARBEN.length]}`} title=${e.kalender}></i><span class="name"><span data-eigen>${e.titel}</span>${e.ort && html`<span class="neben unter" data-eigen>${e.ort}</span>`}</span><span class="wert still">${e.ganztag ? 'ganztags' : uhr(e.start)}</span></div>`)}</div>`)}</div>`}
    ${d && !tage.length && html`<div class="karte liste"><div class="zeile"><span class="name still" style="font-weight:400">${`Keine Termine in den nächsten ${k.tage} Tagen.`}</span></div></div>`}
    ${fehler && html`<p class="still" style="font-size:14px;padding-top:8px">${`Kalender: ${fehler}`}</p>`}</section>`;
}
