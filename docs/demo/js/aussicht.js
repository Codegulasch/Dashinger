import { html } from '../lib/preact-htm.js';
import { useStand, kwh } from './kern.js';
import { aussicht, zeichen, gradRund } from './wetter.js';
// Wetterzeichen in derselben Machart wie Lampe, Fenster und Tonne: Flächen mit Licht und Schatten, keine Linien.
const WOLKE = 'M12 34a8 8 0 0 1 1-15.900A11 11 0 0 1 34 15.500 9.500 9.500 0 0 1 36 34Z';
export function Zeichen({ art }) {
  const sonne = ['sonne', 'heiter'].includes(art), wolke = art !== 'sonne', dunkel = ['regen', 'gewitter'].includes(art);
  return html`<svg aria-hidden="true" viewBox="0 0 48 46" width="50" height="48">
    ${sonne && html`<g><circle cx=${wolke ? 31 : 24} cy=${wolke ? 15 : 22} r=${wolke ? 14 : 19} fill="#F6B73C" opacity=".2" /><circle cx=${wolke ? 31 : 24} cy=${wolke ? 15 : 22} r=${wolke ? 9 : 12} fill="#F6B73C" /></g>`}
    ${wolke && html`<g><path d=${WOLKE} fill=${dunkel ? '#7F8F9C' : '#A9B8C3'} /><path d="M12 30a8 8 0 0 1 1-11.900A11 11 0 0 1 34 15.500 9.500 9.500 0 0 1 42 21Q30 30 12 30Z" fill=${dunkel ? '#A3B0BA' : '#D3DCE2'} /></g>`}
    ${art === 'regen' && html`<path d="M16 37l-2 6M24 37l-2 6M32 37l-2 6" stroke="#3F86B5" stroke-width="2.4" stroke-linecap="round" />`}
    ${art === 'gewitter' && html`<path d="M25 32l-6 8h5l-2 6 8-9h-5l3-5z" fill="#E9A21B" />`}
    ${art === 'nebel' && html`<path d="M10 38h26M14 43h24" stroke="#A9B8C3" stroke-width="2.6" stroke-linecap="round" />`}
    ${art === 'schnee' && html`<g fill="#7FB2D0"><circle cx="15" cy="39" r="2" /><circle cx="24" cy="42" r="2" /><circle cx="33" cy="39" r="2" /></g>`}</svg>`;
}
export function Aussicht({ jetzt }) {
  useStand();
  const a = aussicht(jetzt); if (!a) return null;
  return html`<section class="block" aria-label="Aussicht"><div class="btitel"><h2>Aussicht</h2>${a.rest != null && html`<span>Heute noch ${kwh(a.rest)} kWh Sonne</span>`}</div>
    <div class="karte tage aussicht" style=${`grid-template-columns:repeat(${a.tage.length},minmax(0,1fr))`}>${a.tage.map((t) => html`<div key=${t.name}>${t.art && html`<${Zeichen} art=${zeichen(t.art)} />`}<b>${t.name}</b>${t.max != null && html`<span>${t.min != null && `${gradRund(t.min)} bis `}${gradRund(t.max)}</span>`}${t.kwh != null && html`<span class="kwh"><i></i>${kwh(t.kwh)} kWh</span>`}</div>`)}</div></section>`;
}
