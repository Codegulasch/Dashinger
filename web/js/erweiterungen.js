// Unsere anderen Projekte für Home Assistant. Installiert wird in Home Assistant selbst, Dashinger verlinkt nur dorthin:
// so braucht die App keine Rechte über den Supervisor.
import { html } from '../lib/preact-htm.js';
import { useStand } from './kern.js';
import { ERWEITERUNGEN } from './erweiterungsliste.js';

export function Erweiterungen() {
  const s = useStand();
  return html`<h2 class="klein" style="margin-top:28px">Dazu installieren</h2><p class="still" style="font-size:14px">Alles freiwillig. Die Knöpfe öffnen dein Home Assistant, dafür braucht es Home Assistant OS.</p>
    <div class="liste-zeilen">${ERWEITERUNGEN.map((e) => html`<div class="zeile" key=${e.id}><span class="name">${e.name}<span class="neben unter">${e.text}</span></span>${e.da?.(s) ? html`<span class="wert">gefunden</span>` : html`<span class="dazu">${e.links.map(([tun, ziel]) => html`<a key=${tun} class="knopf leer" href=${ziel} target="_blank" rel="noopener" aria-label=${e.name + ': ' + tun}>${tun}</a>`)}</span>`}</div>`)}</div>`;
}
