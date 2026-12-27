import { html, useState, useEffect } from '../lib/preact-htm.js';
import { s as s0, useStand, anfrage, melden, energieJetzt, messen, mitSolasi, vonHand, modul, wattText, kw, kwh, alleRaeume, lichtAn, fensterOffen } from './kern.js';
import { Uhr, Schalter, Rueckfrage } from './teile.js';
import { Szene } from './szene.js';
import { szenenWetter, tagImJahr } from './wetter.js';
import { Zeitraum, useStatistik, StromHeute, WasserHeute, SpeicherKarte, NetzKarte, Zeitblick } from './verbrauch.js';
import { sonnenhoehe } from './sonne.js';

const FELDER = 96, mitternacht = () => new Date().setHours(0, 0, 0, 0);
const uhrzeit = (i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String(i % 4 * 15).padStart(2, '0')}`;

export function Energie({ jetzt, nacht, ziel }) {
  const art = ['woche', 'monat', 'jahr'].includes(ziel) ? ziel : 'heute';
  const s = useStand(), m = energieJetzt(), ort = s.verbindung.ort || { breite: 50.5, laenge: 9 }, solasi = mitSolasi() ? s.solasi : null, da = solasi || vonHand();
  const st = useStatistik(art, jetzt), an = (k) => (k !== 'wasser' || modul('wasser')) && s.config.energieseite.bausteine.find((b) => b.art === k)?.an !== false;
  const hoehe = sonnenhoehe(jetzt, ort.breite, ort.laenge), vormittag = hoehe < sonnenhoehe(jetzt + 6e5, ort.breite, ort.laenge), t = (jetzt - mitternacht()) / 36e5;
  const eins = !da ? 'Hier fehlt noch' : m.solar == null ? 'Energie im Haus.' : m.solar > 20 ? `${wattText(m.solar)} vom Dach.` : 'Gerade kommt keine Sonne.';
  const zwei = !da ? 'die Solaranlage.' : solasi && !solasi.lebt ? 'SOLASI meldet sich nicht.' : m.netz == null ? '' : m.netz < -20 ? `${wattText(-m.netz)} ins Netz.` : `${wattText(Math.max(0, m.netz))} aus dem Netz.`;
  const teil = {
    heute: () => html`<${StromHeute} key="h" st=${st} solasi=${solasi} jetzt=${jetzt} />`,
    wasser: () => html`<${WasserHeute} key="w" st=${st} jetzt=${jetzt} />`,
    speicher: () => html`<${SpeicherKarte} key="s" speicher=${m.speicher} />`,
    phasen: () => html`<${NetzKarte} key="p" st=${st} solasi=${solasi} />`,
    verlauf: () => da && html`<section class="block" key="v"><div class="btitel"><h2>Leistung heute</h2></div><div class="karte regel"><${Verlauf} jetzt=${jetzt} /></div></section>`,
    steuerung: () => solasi && html`<section class="block" key="r"><div class="btitel"><h2>SOLASI</h2></div><div class="karte regel"><${Steuerung} x=${solasi} /></div></section>`
  };
  return html`<main class="seite teilung">
    <div class="links szene energie" style=${`color:${(hoehe + 6) / 13 < 0.3 ? '#F1F4F7' : '#10161C'}`}><${Szene} ...${m} wetter=${szenenWetter(jetzt, jetzt)} tag=${tagImJahr(jetzt)} hoehe=${hoehe} t=${t} vormittag=${vormittag} nacht=${nacht} lichtOben=${s.config.haus.filter((g) => !g.aussen)[0]?.raeume.some(lichtAn)} lichtUnten=${s.config.haus.filter((g) => !g.aussen).slice(1).some((g) => g.raeume.some(lichtAn))} fenster=${alleRaeume().some(fensterOffen)} />
      <div class="ueber"><div class="kopf"><${Uhr} /><a class="taste" href="#einstellungen/energie">Bearbeiten</a></div><h1 class="titel">${eins}<br />${zwei}</h1></div></div>
    <div class="rechts start energieblock"><${Zeitraum} wahl=${art} />
      ${!da && (s.config.energie.solasi === false ? html`<a class="hinweis" href="#einstellungen/energie">Noch sind keine Sensoren zugeordnet. Jetzt zuordnen.</a>` : html`<a class="hinweis" href="#einstellungen/solasi">SOLASI ist in Home Assistant nicht zu finden. Verbindung ansehen.</a>`)}
      ${solasi && !solasi.lebt && html`<p class="hinweis" role="status">SOLASI meldet sich nicht. Aktuelle Werte fehlen, bis es wieder läuft. Prüfe in Home Assistant, ob das Add-on gestartet ist.</p>`}
      ${solasi?.lebt && !solasi.zaehler && html`<p class="hinweis" role="status">Der Netzzähler liefert keine Werte. SOLASI kann gerade nicht richtig regeln.</p>`}
      ${art === 'heute' ? s.config.energieseite.bausteine.filter((b) => an(b.art)).map((b) => teil[b.art]()) : html`<${Zeitblick} art=${art} st=${st} jetzt=${jetzt} mitWasser=${an('wasser')} />`}
    </div></main>`;
}

function Steuerung({ x }) {
  const [frage, setFrage] = useState(null), [wartet, setWartet] = useState(null), { regelung, notaus } = x.schalter, steht = x.betrieb === 'stopped' || notaus === true;
  useEffect(() => { if (!wartet) return undefined; if (x.schalter[wartet.was] === wartet.an) { setWartet(null); return undefined; } const u = setTimeout(() => { setWartet(null); melden('SOLASI hat das noch nicht bestätigt. Bitte den Zustand prüfen.'); }, wartet.bis - Date.now()); return () => clearTimeout(u); }, [wartet, x.schalter.regelung, x.schalter.notaus]);
  const los = async (was, an) => { setWartet({ was, an, bis: Date.now() + 12000 }); try { await anfrage('solasi', 'POST', { was, an }); } catch (e) { setWartet(null); melden(e.message); } };
  const FRAGEN = {
    an: { titel: 'Regelung einschalten?', text: 'SOLASI steuert die Speicher dann wieder selbst.', tun: 'Einschalten', ja: () => los('regelung', true) },
    aus: { titel: 'Regelung ausschalten?', text: 'SOLASI zeigt dann nur noch Werte und steuert die Speicher nicht mehr.', tun: 'Ausschalten', ja: () => los('regelung', false) },
    halt: { titel: 'Not-Aus auslösen?', text: 'SOLASI hört sofort auf zu steuern und bleibt aus, bis du es hier wieder fortsetzt.', tun: 'Not-Aus', gefahr: true, ja: () => los('notaus', true) },
    weiter: { titel: 'SOLASI fortsetzen?', text: 'Der Not-Aus wird aufgehoben. Ist die Regelung an, steuert SOLASI die Speicher wieder.', tun: 'Fortsetzen', ja: () => los('notaus', false) }
  };
  const text = { live: 'steuert die Speicher', test: 'Testmodus, steuert nicht', observe: 'zeigt nur an', stopped: 'gestoppt' }[x.betrieb] || '', aus = !x.lebt || Boolean(wartet);
  return html`<section class="innen block"><h2 class="klein">SOLASI</h2>
    ${steht && html`<p class="halt" role="status"><b>SOLASI ist gestoppt.</b>${x.grund && html`<br />${x.grund}`}</p>`}
    ${x.modus && html`<div class="zeile"><span class="name">Modus</span><span class="wert">${x.modus}</span></div>`}
    <div class="zeile"><span class="name">Regelung<span class="neben">${wartet ? 'wird geschaltet …' : text}</span></span>${regelung != null && html`<${Schalter} klasse="gruen" an=${regelung} name="Regelung" aus=${aus || steht} onClick=${() => setFrage(regelung ? 'aus' : 'an')} />`}</div>
    ${notaus != null ? html`<button class=${'knopf ' + (steht ? '' : 'rot')} style="width:100%;margin-top:8px" disabled=${aus} onClick=${() => setFrage(steht ? 'weiter' : 'halt')}>${steht ? 'SOLASI fortsetzen' : 'Not-Aus'}</button>` : html`<p class="still" style="font-size:15px">Schalten geht nur, wenn SOLASI in Home Assistant mit MQTT verbunden ist.</p>`}
    ${frage && html`<${Rueckfrage} ...${FRAGEN[frage]} zu=${() => setFrage(null)} />`}</section>`;
}

// Viertelstunden des heutigen Tages, aus dem Verlauf von SOLASI oder aus Home Assistant
function felder(t, solar, haus, abgabe) {
  const von = mitternacht() / 1000, l = Array.from({ length: FELDER }, () => ({ solar: [], haus: [], abgabe: [] }));
  t.forEach((x, k) => { const f = l[Math.floor((x - von) / 900)]; if (!f || x < von) return; for (const [n, r] of [['solar', solar], ['haus', haus], ['abgabe', abgabe]]) if (r?.[k] != null) f[n].push(r[k]); });
  return l.map((f) => Object.fromEntries(Object.entries(f).map(([n, w]) => [n, w.length ? w.reduce((a, b) => a + b, 0) / w.length : null])));
}
// verlauf: Antwort von /api/verlauf, ohne SOLASI. Mit SOLASI liegt der Tag schon vor.
export function tagesfelder(verlauf) {
  if (mitSolasi()) { const v = s0.solasiVerlauf; return v ? felder(v.t.map((x) => x - 150), v.solar, v.haus, v.speicher) : []; }
  if (!verlauf) return [];
  const n = Math.max(0, ...Object.values(verlauf.reihen).map((r) => r.length)), w = Array.from({ length: n }, (_, i) => messen((id) => verlauf.reihen[id]?.[i] ?? null));
  return felder(w.map((_, i) => verlauf.von / 1000 + i * verlauf.schritt), w.map((x) => x.solar), w.map((x) => x.haus));
}
function Verlauf({ jetzt }) {
  const s = useStand(), [hand, setHand] = useState(null), [fehler, setFehler] = useState(''), [wahl, setWahl] = useState(null), aus = mitSolasi(), tag = mitternacht(), takt = Math.floor(jetzt / 3e5);
  useEffect(() => { if (aus) return; anfrage('verlauf?von=' + tag).then((v) => { setHand(v); setFehler(''); }, (e) => setFehler(e.message)); }, [aus, tag, takt]);
  const l = aus || hand ? tagesfelder(hand) : null;
  if (!l) return html`<section class="innen block"><p class="still">${fehler || 'Verlauf wird geladen …'}</p></section>`;
  const max = Math.ceil(Math.max(1000, ...l.flatMap((f) => [f.solar || 0, f.haus || 0])) / 1000) * 1000, y = (w) => (100 - Math.max(0, w) / max * 100).toFixed(2);
  const letzte = l.findLastIndex((f) => f.solar != null || f.haus != null), i = Math.min(wahl ?? letzte, Math.max(0, letzte)), f = l[i] || {};
  let balken = '', linie = '', offen = false;
  l.forEach((x, k) => { if (x.solar > 0) balken += `M${k + 0.12} 100V${y(x.solar)}h.76V100z`; if (x.haus == null) offen = false; else { linie += `${offen ? 'V' : `M${k} `}${y(x.haus)}H${k + 1}`; offen = true; } });
  if (letzte < 0) return html`<section class="innen block"><h2 class="klein">Verlauf heute</h2><p class="still">Für heute gibt es noch keine Werte.</p></section>`;
  return html`<section class="innen block verlauf"><h2 class="klein">Verlauf heute</h2>
    <p class="ablesen"><b>${uhrzeit(i)}</b><span><i style="background:#F0B429"></i>Solar ${kw(f.solar)}</span><span><i class="strich"></i>Haus ${kw(f.haus)}</span>${f.abgabe != null && html`<span>Speicher ${kw(f.abgabe)}</span>`}</p>
    <div class="feld-verlauf"><span class="skala">${max / 1000} kW</span><svg aria-hidden="true" viewBox="0 0 96 100" preserveAspectRatio="none"><path d="M0 0H96M0 50H96M0 100H96" stroke="var(--li)" vector-effect="non-scaling-stroke" /><path d=${balken || 'M0 0'} fill="#F0B429" /><path d=${linie || 'M0 0'} fill="none" stroke="var(--tx)" stroke-width="1.5" vector-effect="non-scaling-stroke" /></svg>
      <i class="zeiger" style=${`left:${(i + 0.5) / FELDER * 100}%`}></i><input type="range" min="0" max=${FELDER - 1} value=${i} aria-label="Uhrzeit im Verlauf wählen" aria-valuetext=${`${uhrzeit(i)}, Solar ${wattText(f.solar)}, Haus ${wattText(f.haus)}`} onInput=${(e) => { const w = Math.min(Number(e.target.value), letzte); e.target.value = w; setWahl(w === letzte ? null : w); }} /></div>
    <div class="stunden">${[0, 6, 12, 18, 24].map((n) => html`<span>${n}</span>`)}</div></section>`;
}
