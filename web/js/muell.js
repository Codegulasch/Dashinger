import { useState, useEffect } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, anfrage } from './kern.js';

const SONST = '#e8548a';
const klein = (t) => t.toLowerCase();
export const sorteFuer = (titel, sorten) => {
  const t = klein(titel);
  for (const x of sorten) if ([x.name, ...x.suche.split(',')].map((w) => klein(w.trim())).filter(Boolean).some((w) => t.includes(w))) return { name: x.name, farbe: x.farbe };
  return { name: titel, farbe: SONST };
};
const tagText = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tageBis = (datum, heute) => Math.round((new Date(datum + 'T12:00') - new Date(heute + 'T12:00')) / 864e5);
const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const tagName = (n, datum) => (n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === 2 ? 'Übermorgen' : `${WOCHENTAG[new Date(datum + 'T12:00').getDay()]} ${datum.slice(8)}.${datum.slice(5, 7)}.`);

// Gezeichnete Tonne auf Rädern, der Deckel trägt die Farbe der Sorte.
export const Tonne = ({ farbe, gross }) => html`<svg aria-hidden="true" viewBox="0 0 40 46" width=${gross ? 42 : 28} height=${gross ? 48 : 32}><ellipse cx="20" cy="43" rx="14" ry="2.5" fill="#0B141D" opacity=".18" /><path d="M8 13H32L29.5 41H10.5Z" fill="#4A545C" /><path d="M8 13H14L15 41H10.5Z" fill="#5E6971" /><path d="M5 8H35L33.5 14H6.5ZM8 5H32L35 8H5Z" fill=${farbe} /><path d="M8 5H32L35 8H5Z" fill="#FFF" opacity=".35" /><circle cx="29" cy="41" r="3.2" fill="#20282F" /><path d="M20 19V36M25.5 19L25 36" stroke="#20282F" opacity=".4" /></svg>`;
const kurzTag = (n, datum) => (n < 2 ? tagName(n, datum) : `${WOCHENTAG[new Date(datum + 'T12:00').getDay()]}, ${Number(datum.slice(8))}.`);

export function Muell({ jetzt }) {
  const s = useStand(), m = s.config.muell, [d, setD] = useState(null), [fehler, setFehler] = useState(''), schluessel = JSON.stringify(m);
  useEffect(() => {
    if (!m.quellen.length) return undefined;
    let aus = false; const holen = () => anfrage('muell').then((x) => { if (!aus) { setD(x); setFehler(''); } }, (e) => { if (!aus) setFehler(e.message); });
    holen(); const u = setInterval(holen, 18e5); return () => { aus = true; clearInterval(u); };
  }, [schluessel]);
  if (!m.quellen.length) return null;
  const heute = tagText(new Date(jetzt)), gruppen = [];
  for (const t of (d?.termine || []).filter((x) => x.datum >= heute && tageBis(x.datum, heute) <= m.tage)) {
    let g = gruppen.find((x) => x.datum === t.datum); if (!g) gruppen.push(g = { datum: t.datum, sorten: [] });
    const so = sorteFuer(t.titel, m.sorten); if (!g.sorten.some((x) => x.name === so.name)) g.sorten.push(so);
  }
  const naechste = gruppen.slice(0, 3), morgen = gruppen.find((g) => tageBis(g.datum, heute) === 1), jetztGleich = gruppen.find((g) => tageBis(g.datum, heute) === 0);
  return html`<section class="block muell" aria-label="Müll"><div class="btitel"><h2>Müll</h2>${morgen ? html`<b role="status">Morgen rausstellen</b>` : jetztGleich && html`<span>Heute Abholung</span>`}</div>
    ${naechste.length > 0 && html`<div class="karte tage" style=${`grid-template-columns:repeat(${naechste.length},minmax(0,1fr))`}>${naechste.map((g) => { const n = tageBis(g.datum, heute); return html`<div class=${n === 1 ? 'dran' : ''} key=${g.datum}><span class="tonnen">${g.sorten.map((x) => html`<${Tonne} key=${x.name} farbe=${x.farbe} gross=${g.sorten.length === 1} />`)}</span><b>${kurzTag(n, g.datum)}</b><span>${g.sorten.map((x) => x.name).join(', ')}</span></div>`; })}</div>`}
    ${d && !gruppen.length && html`<div class="karte liste"><div class="zeile"><span class="name still" style="font-weight:400">Keine Abholung in den nächsten ${m.tage} Tagen.</span></div></div>`}
    ${fehler && html`<p class="still" style="font-size:14px;padding-top:8px">Müll: ${fehler}</p>`}</section>`;
}
