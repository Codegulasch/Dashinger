import { render, useState, useEffect, useRef, useErrorBoundary } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, verbinden, anfrage, modul } from './kern.js';
import { sonnenhoehe } from './sonne.js';
import { istNacht } from './szene.js';
import { Start } from './start.js';
import { Raeume } from './raeume.js';
import { Energie } from './energie.js';
import { Druck, sichtbareDrucker } from './druck.js';
import { Terrarium, mitTerrarium } from './terrarium.js';
import { Telefon, Klingelt } from './telefon.js';
import { Medien, mitMedien } from './medien.js';
import { Einstellungen, Verbinden } from './einstellungen.js';
import { Assistent } from './assistent.js';
import { Wandtablet } from './wand.js';
import { LOCALE, t } from './sprache.js';

// Gezeichnet wie kleine Ansichten vom Haus. Auf der offenen Seite brennt Licht: die Flächen mit „l“ werden warm.
const SYMBOLE = {
  start: html`<path d="M3 11.2 12 4l9 7.2M5.5 9.4V20h13V9.4" /><rect class="l" x="9.5" y="12.5" width="5" height="4.5" />`,
  raeume: html`<rect class="l" x="4" y="4" width="9" height="8.5" /><path d="M4 4h16v16H4zM13 4v5M13 12.5H4M13 12.5V20M16.5 12.5H20" />`,
  energie: html`<rect x="6" y="5" width="12" height="16" rx="1.5" /><path d="M10 5V3h4v2" /><path class="l" d="M13 8.2 9.2 13.6h2.6L11 18l3.9-5.6h-2.7z" />`,
  medien: html`<path d="M9 18V6l10-2v11.500" /><circle class="l" cx="6.500" cy="18" r="2.500" /><circle class="l" cx="16.500" cy="15.500" r="2.500" />`,
  druck: html`<path d="M5 4h14M7 4v16M17 4v16M4 20h16M10 4v5h4V4M12 9v2" /><path class="l" d="M9.5 20l.8-4.500h3.400l.8 4.500z" />`,
  telefon: html`<path class="l" d="M5 4h4l1.600 4.600-2.300 1.700a12 12 0 0 0 5.400 5.400l1.700-2.300L20 15v4a1.500 1.500 0 0 1-1.600 1.500A15.500 15.500 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4Z" />`,
  terrarium: html`<path d="M3 7h18v13H3zM3 7l2-3h14l2 3M12 7v2" /><path class="l" d="M10 9h4l1.500 3h-7z" /><path d="M6 17h5M14 17h4" />`,
  einstellungen: html`<path d="M4 8h7M17 8h3M4 16h3M13 16h7" /><circle class="l" cx="14" cy="8" r="2.7" /><circle class="l" cx="10" cy="16" r="2.7" />`
};
const Symbol = ({ name }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">${SYMBOLE[name]}</svg>`;

function Mehr({ punkte, seite }) {
  const [auf, setAuf] = useState(false), hier = punkte.some(([k]) => k === seite);
  return html`<div class="mehr"><button aria-expanded=${auf ? 'true' : 'false'} aria-current=${hier ? 'page' : null} onClick=${() => setAuf(!auf)}><span class="symbol"><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24"><circle class="l" cx="6" cy="12" r="1.700" /><circle class="l" cx="12" cy="12" r="1.700" /><circle class="l" cx="18" cy="12" r="1.700" /></svg></span><span>Mehr</span></button>
    ${auf && html`<div class="mehrblatt" onClick=${() => setAuf(false)}>${punkte.map(([k, t]) => html`<a key=${k} href=${'#' + k} aria-current=${seite === k ? 'page' : null}><span class="symbol"><${Symbol} name=${k} /></span><span>${t}</span></a>`)}</div>`}</div>`;
}
function Anmelden() {
  const [pw, setPw] = useState(''), [fehler, setFehler] = useState('');
  const los = async (e) => { e.preventDefault(); try { await anfrage('anmelden', 'POST', { passwort: pw }); verbinden(); } catch (x) { setFehler(x.message); setPw(''); } };
  return html`<form class="anmelden" onSubmit=${los}><h1 style="min-height:0">Dashinger</h1><label class="feld">Passwort<input type="password" autocomplete="current-password" required autofocus value=${pw} onInput=${(e) => setPw(e.target.value)} /></label>${fehler && html`<p role="alert" style="color:var(--rot);margin-top:10px">${fehler}</p>`}<button class="knopf" style="margin-top:14px">Anmelden</button></form>`;
}
function App() {
  const s = useStand(), [weg, setWeg] = useState(location.hash.slice(1)), [jetzt, setJetzt] = useState(Date.now()), [panne] = useErrorBoundary((e) => console.error(e));
  const offen = useRef(weg);
  useEffect(() => { const f = () => { const neu = location.hash.slice(1); if (neu === offen.current) return; if (s.ungesichert && !confirm(t('Deine Änderungen sind noch nicht gespeichert. Trotzdem verlassen?'))) { history.replaceState(null, '', '#' + offen.current); return; } s.ungesichert = false; offen.current = neu; setWeg(neu); scrollTo(0, 0); };
    addEventListener('beforeunload', (e) => { if (s.ungesichert) e.preventDefault(); }); addEventListener('hashchange', f); const u = setInterval(() => setJetzt(Date.now()), 30000); return () => { removeEventListener('hashchange', f); clearInterval(u); }; }, []);
  const ort = s.verbindung?.ort || { breite: 50.5, laenge: 9 }, art = s.config?.darstellung || 'sonne', nacht = art === 'dunkel' || (art === 'sonne' && istNacht(s.vorschau ?? sonnenhoehe(jetzt, ort.breite, ort.laenge)));
  useEffect(() => { document.documentElement.toggleAttribute('data-nacht', nacht); document.querySelector('meta[name=theme-color]').content = nacht ? '#0A121D' : '#A3C0D4'; }, [nacht]);
  if (panne) return html`<div class="app"><div class="anmelden"><h2>Da ist etwas schiefgegangen.</h2><p class="still" style="margin-top:8px;font-size:14px;overflow-wrap:anywhere">${String(panne?.message || panne).slice(0, 200)} (Version ${s.version})</p><button class="knopf" style="margin-top:14px" onClick=${() => location.reload()}>Neu laden</button></div></div>`;
  if (s.gesperrt) return html`<div class="app"><${Anmelden} /></div>`;
  if (!s.geladen) return html`<div class="app"><div class="anmelden still">Dashinger wird geladen …</div></div>`;
  const [roh, ziel, modus] = weg.split('/'), gesucht = roh === 'mehr' ? 'einstellungen' : Object.hasOwn(SYMBOLE, roh) ? roh : 'start', seite = modul(gesucht) ? gesucht : 'start', bau = modus === 'bearbeiten', v = s.verbindung;
  if (!v.eingerichtet) return html`<div class="app"><main class="seite himmel schmal"><div class="kopf"></div><h1 class="titel">Willkommen bei Dashinger.<br />Wo läuft Home Assistant?</h1><div class="innen" style="margin-top:20px"><${Verbinden} erst /></div></main></div>`;
  if (!s.config.eingerichtet) return html`<div class="app"><${Assistent} />${s.meldung && html`<div class="meldung" role="status">${s.meldung}</div>`}</div>`;
  const band = s.alt ? t('Stand von {}, wird aktualisiert …', new Date(s.alt).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })) : !s.strom ? 'Verbindung wird wieder aufgebaut …' : !v.verbunden ? (v.fehler || 'Home Assistant wird verbunden …') : '';
  const drucker = modul('druck') && sichtbareDrucker(s).length > 0, terra = modul('terrarium') && mitTerrarium(s), tel = modul('telefon') && Boolean(s.telefon), ene = modul('energie'), med = mitMedien(s);
  const wege = [['start', 'Start'], ['raeume', 'Räume'], ene && ['energie', 'Energie'], med && ['medien', 'Musik'], drucker && ['druck', 'Druck'], terra && ['terrarium', 'Terrarium'], tel && ['telefon', 'Telefon']].filter(Boolean);
  // Am Handy passen sechs Punkte nebeneinander, der Rest liegt hinter „Mehr“.
  const eng = wege.length > 6;
  const link = ([k, t], i) => html`<a href=${'#' + k} data-k=${k} class=${eng && i >= 5 ? 'weiter' : ''} aria-current=${seite === k ? 'page' : null}><span class="symbol"><${Symbol} name=${k} /></span><span>${t}</span></a>`;
  return html`<div class=${'app mit-nav' + (wege.length > 4 ? ' mit-extra' : '')}>${band && html`<p class="hinweis band" role="status">${band}</p>`}
    ${seite === 'raeume' ? html`<${Raeume} key=${'r' + bau} ziel=${ziel} bearbeiten=${bau} nacht=${nacht} />` : seite === 'energie' ? html`<${Energie} jetzt=${jetzt} nacht=${nacht} ziel=${ziel} />` : seite === 'telefon' ? html`<${Telefon} jetzt=${jetzt} />` : seite === 'medien' && med ? html`<${Medien} ziel=${ziel} />` : seite === 'druck' ? html`<${Druck} nacht=${nacht} ziel=${ziel} />` : seite === 'terrarium' ? html`<${Terrarium} nacht=${nacht} />` : seite === 'einstellungen' ? html`<${Einstellungen} punkt=${ziel} />` : html`<${Start} key=${'s' + bau} jetzt=${jetzt} nacht=${nacht} bearbeiten=${bau} />`}
    <nav class="nav" aria-label="Bereiche">${wege.map(link)}${eng && html`<${Mehr} punkte=${[...wege.slice(5), ['einstellungen', 'Einstellungen']]} seite=${seite} />`}${link(['einstellungen', 'Einstellungen'], 0)}</nav>
    ${tel && html`<${Klingelt} />`}
    <${Wandtablet} />
    ${s.meldung && html`<div class="meldung" role="status">${s.meldung}</div>`}</div>`;
}
render(html`<${App} />`, document.getElementById('app'));
verbinden();
