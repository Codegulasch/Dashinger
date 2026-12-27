import { useState, useEffect } from '../lib/preact-htm.js';
import { html, LOCALE } from './sprache.js';
import { useStand, anfrage, kwh, wattText } from './kern.js';
import { zeitraum, auswerten } from './rechnen.js';

const S = '#F0B429', G = '#3FC380', N = '#5B8FF0', W = '#2AA0BA';
const zahl = (n, k = 1) => (n == null ? '–' : n.toLocaleString(LOCALE, { minimumFractionDigits: k, maximumFractionDigits: k }));
const menge = (n) => zahl(n, n != null && n >= 100 ? 0 : 1);
const wasser = (l) => (l == null ? ['–', 'l'] : l < 10000 ? [zahl(l, 0), 'l'] : [zahl(l / 1000, 1), 'm³']);
const wtext = (l) => wasser(l).join(' ');
export const Zeitraum = ({ wahl }) => html`<div class="zeitraum" role="group" aria-label="Zeitraum">${[['heute', 'Heute'], ['woche', 'Woche'], ['monat', 'Monat'], ['jahr', 'Jahr']].map(([k, n]) => html`<a key=${k} href=${'#energie/' + k} aria-current=${wahl === k ? 'true' : null}>${n}</a>`)}</div>`;

// Statistik aus Home Assistant für den gewählten Zeitraum, alle fünf Minuten neu
export function useStatistik(art, jetzt) {
  const s = useStand(), r = zeitraum(art, jetzt), [d, setD] = useState(null), [fehler, setFehler] = useState(''), takt = Math.floor(jetzt / 3e5), konfig = JSON.stringify(s.config.verbrauch);
  useEffect(() => { let weg = false; anfrage(`statistik?von=${r.von}&schritt=${r.schritt}`).then((x) => { if (!weg) { setD({ ...x, art }); setFehler(''); } }, (e) => { if (!weg) setFehler(e.message); }); return () => { weg = true; }; }, [art, r.von, takt, konfig, s.verbindung.verbunden]);
  if (!d || d.art !== art) return { r, fehler };
  return { r, d, fehler, jetzt: auswerten(d.reihen, r.eimer), davor: auswerten(d.reihen, r.davor).ganz };
}

const Gegen = ({ jetzt, war, gut }) => {
  if (jetzt == null || !(war > 0)) return null;
  const p = Math.round((jetzt / war - 1) * 100), hoch = p > 0;
  return html`<span class=${'gegen' + (!gut || !p ? '' : (gut === 'mehr') === hoch ? ' gut' : ' schlecht')}><svg aria-hidden="true" viewBox="0 0 10 10" width="9" height="9"><path d=${hoch ? 'M5 1.500 9.500 8.500H.5Z' : 'M5 8.500 .5 1.500H9.500Z'} fill="currentColor" /></svg>${hoch ? '+' : p < 0 ? '−' : ''}${Math.abs(p)} %</span>`;
};
const Kopf = ({ name, rechts }) => html`<div class="btitel"><h2>${name}</h2>${rechts}</div>`;
const Kachel = ({ name, wert, einheit, unten, gegen }) => html`<div class="karte messwert"><span class="mn">${name}</span><b>${wert}<small>${einheit}</small></b><span class="mu">${unten}</span>${gegen}</div>`;
const rund = (w) => { const s = 10 ** Math.floor(Math.log10(w || 1)); return [1, 2, 2.5, 5, 10].map((f) => f * s).find((x) => x >= w); };

// Gestapelte Säulen. reihen: [[Werte, Farbe]], von unten nach oben
function Saeulen({ reihen, namen, einheit, niedrig, wahl, setWahl, ansage, teiler = 1 }) {
  const n = reihen[0][0].length, hoechst = Math.max(0, ...Array.from({ length: n }, (_, i) => reihen.reduce((a, [l]) => a + (l[i] ?? 0) / teiler, 0))), max = rund(hoechst) || 1;
  const unten = new Array(n).fill(0), pfade = reihen.map(([l, farbe]) => { let d = ''; l.forEach((w, i) => { if (!(w > 0)) return; const u = unten[i], o = u + w / teiler; unten[i] = o; d += `M${i + 0.16} ${100 - u / max * 100}V${100 - o / max * 100}h.68V${100 - u / max * 100}z`; }); return [d || 'M0 0', farbe]; });
  return html`<div><div class=${'feld-verlauf' + (niedrig ? ' niedrig' : '')}><span class="skala">${max.toLocaleString(LOCALE)} ${einheit}</span><svg aria-hidden="true" viewBox=${`0 0 ${n} 100`} preserveAspectRatio="none"><path d=${`M0 0H${n}M0 50H${n}M0 100H${n}`} stroke="var(--li)" vector-effect="non-scaling-stroke" />${pfade.map(([d, f]) => html`<path d=${d} fill=${f} />`)}</svg>
    ${setWahl && html`<i class="zeiger" style=${`left:${(wahl + 0.5) / n * 100}%`}></i><input type="range" min="0" max=${n - 1} value=${wahl} aria-label="Säule wählen" aria-valuetext=${ansage} onInput=${(e) => setWahl(Number(e.target.value))} />`}</div>
    ${namen.length === n ? html`<div class="saeulennamen" style=${`grid-template-columns:repeat(${n},1fr)`}>${namen.map((x, i) => html`<span class=${i === wahl ? 'dran' : ''}>${x}</span>`)}</div>` : html`<div class="stunden">${namen.map((x) => html`<span>${x}</span>`)}</div>`}</div>`;
}

const Anteile = ({ l }) => { const su = l.reduce((a, x) => a + x[1], 0); return html`<div>${su > 0 && html`<div class="anteile" role="img" aria-label=${l.map((x) => `${x[0]} ${zahl(x[1])} Kilowattstunden`).join(', ')}>${l.filter((x) => x[1] > 0).map((x) => html`<i style=${`flex:${x[1] / su};background:${x[2]}`}></i>`)}</div>`}
  <div class="legende">${l.map((x) => html`<div key=${x[0]}><span><i style=${'background:' + x[2]}></i>${x[0]}</span><b>${menge(x[1])} kWh</b></div>`)}</div></div>`; };
const Fehlt = ({ text }) => html`<p class="still">${text}</p><a class="knopf leer" style="display:flex;margin-top:12px" href="#einstellungen/energie">Zähler wählen</a>`;
const hat = (d, rolle) => d.quellen[rolle].length > 0;

export function StromHeute({ st, solasi, jetzt }) {
  const [wahl, setWahl] = useState(null), { d, fehler } = st, heute = st.jetzt?.ganz, war = st.davor;
  const ersatz = solasi?.lebt ? solasi.heute : null, mit = d && hat(d, 'bezug') && heute.haus != null;
  if (!mit) return html`<section class="block"><${Kopf} name="Strom im Haus" /><div class="karte voll">${ersatz ? html`<div class="gross"><b>${zahl(ersatz.haus)}<small>kWh</small></b><span>heute, aus SOLASI</span></div>` : null}
      ${d ? html`<${Fehlt} text=${hat(d, 'bezug') ? 'Für heute liegen noch keine Zählerwerte vor.' : 'Für den Vergleich mit gestern und den Tagesverlauf braucht Dashinger die kWh-Zähler aus Home Assistant.'} />` : html`<p class="still">${fehler || 'Wird geladen …'}</p>`}</div></section>
    ${ersatz && html`<section class="block messwerte"><${Kachel} name="Netzbezug" wert=${zahl(ersatz.netz)} einheit="kWh" unten="heute" /><${Kachel} name="Solarertrag" wert=${zahl(ersatz.solar)} einheit="kWh" unten="heute" /><${Kachel} name="Selbst versorgt" wert=${ersatz.autarkie == null ? '–' : Math.round(ersatz.autarkie * 100)} einheit="%" unten="heute" /></section>`}`;
  const e = st.jetzt.eimer, nun = new Date(jetzt).getHours(), i = Math.min(wahl ?? nun, nun), x = e[i], wann = `${i} bis ${i + 1} Uhr`;
  const solar = hat(d, 'solar'), akku = hat(d, 'entladen') || hat(d, 'geladen'), pct = (w) => (w == null ? '–' : Math.round(w * 100));
  return html`<section class="block"><${Kopf} name="Strom im Haus" /><div class="karte voll"><div class="gross"><b>${zahl(heute.haus)}<small>kWh</small></b>${war.haus != null && html`<span>gestern bis jetzt ${zahl(war.haus)}<${Gegen} jetzt=${heute.haus} war=${war.haus} gut="weniger" /></span>`}</div>
      ${(solar || akku) && html`<${Anteile} l=${[solar && ['Direkt vom Dach', heute.direkt, S], akku && ['Aus Speichern', heute.speicher, G], ['Aus dem Netz', heute.netz, N]].filter(Boolean)} />`}
      ${war.haus != null && html`<p class="still vergleich">Die Vergleiche zeigen gestern bis zur selben Uhrzeit.</p>`}
      <div class="tagbild"><p class="ablesen"><b>${wann}</b><span>${x.haus == null ? 'noch keine Werte' : zahl(x.haus, 2) + ' kWh'}</span></p>
        <${Saeulen} reihen=${[[e.map((y) => y.direkt), S], [e.map((y) => y.speicher), G], [e.map((y) => y.netz), N]]} namen=${['0', '6', '12', '18', '24']} einheit="kWh" wahl=${i} setWahl=${(w) => setWahl(Math.min(w, nun))} ansage=${wann} /></div></div></section>
    <section class="block messwerte"><${Kachel} name="Netzbezug" wert=${zahl(heute.bezug)} einheit="kWh" unten=${war.bezug == null ? 'heute' : 'gestern ' + zahl(war.bezug)} gegen=${html`<${Gegen} jetzt=${heute.bezug} war=${war.bezug} gut="weniger" />`} />
      ${solar && html`<${Kachel} name="Solarertrag" wert=${zahl(heute.solar ?? 0)} einheit="kWh" unten=${war.solar == null ? 'heute' : 'gestern ' + zahl(war.solar)} gegen=${html`<${Gegen} jetzt=${heute.solar} war=${war.solar} gut="mehr" />`} />`}
      ${akku && html`<${Kachel} name="Speicher geladen" wert=${zahl(heute.geladen ?? 0)} einheit="kWh" unten=${'entladen ' + zahl(heute.entladen ?? 0)} />`}
      ${hat(d, 'einspeisung') && html`<${Kachel} name="Eingespeist" wert=${zahl(heute.einspeisung ?? 0)} einheit="kWh" unten=${war.einspeisung == null ? 'heute' : 'gestern ' + zahl(war.einspeisung)} />`}
      <${Kachel} name="Selbst versorgt" wert=${pct(heute.selbst)} einheit="%" unten=${war.selbst == null ? 'heute' : `gestern ${pct(war.selbst)} %`} /></section>`;
}

const zaehlerText = (z) => (z.wert == null ? '–' : z.einheit === 'm³' ? zahl(z.wert, 3) + ' m³' : `${zahl(z.wert, 1)} ${z.einheit}`);
export const Zaehler = ({ name, l }) => l.map((z, i) => html`<div class="zeile" key=${z.id}><span class="name">${l.length > 1 ? z.name : name}</span><span class="wert">${zaehlerText(z)}</span></div>`);

export function WasserHeute({ st, jetzt }) {
  const { d } = st, [wahl, setWahl] = useState(null);
  if (!d || !(hat(d, 'wasser') || hat(d, 'garten'))) return null;
  const heute = st.jetzt.ganz, war = st.davor, haupt = hat(d, 'wasser') ? 'wasser' : 'garten', nun = new Date(jetzt).getHours(), i = Math.min(wahl ?? nun, nun), x = st.jetzt.eimer[i], wann = `${i} bis ${i + 1} Uhr`;
  return html`<section class="block"><${Kopf} name="Wasser" /><div class="karte voll"><div class="gross"><b>${wasser(heute[haupt] ?? 0)[0]}<small>${haupt === 'wasser' ? (wasser(heute[haupt] ?? 0)[1] === 'l' ? 'Liter im Haus' : 'm³ im Haus') : 'Liter im Garten'}</small></b>${war[haupt] != null && html`<span>gestern bis jetzt ${wtext(war[haupt])}<${Gegen} jetzt=${heute[haupt] ?? 0} war=${war[haupt]} /></span>`}</div>
    <div class="tagbild"><p class="ablesen"><b>${wann}</b><span>${wtext(x[haupt] ?? 0)}</span></p><${Saeulen} niedrig reihen=${[[st.jetzt.eimer.map((y) => y[haupt]), W]]} namen=${['0', '6', '12', '18', '24']} einheit="l" wahl=${i} setWahl=${(w) => setWahl(Math.min(w, nun))} ansage=${wann} /></div>
    ${haupt === 'wasser' && hat(d, 'garten') && html`<div class="zeile"><span class="name">Garten<span class="neben">${war.garten != null ? 'gestern ' + wtext(war.garten) : ''}</span></span><span class="wert">${wtext(heute.garten ?? 0)}</span></div>`}
    <${Zaehler} name="Zähler Haus" l=${d.zaehler.wasser} /><${Zaehler} name="Zähler Garten" l=${d.zaehler.garten} /></div></section>`;
}

export function SpeicherKarte({ speicher }) {
  if (!speicher.length) return null;
  const LAGE = { pause: 'pausiert', weg: 'nicht erreichbar', gesperrt: 'Entladen gesperrt', leer: 'nur Solar' };
  const da = speicher.filter((x) => x.kwh != null), su = (k) => da.reduce((a, x) => a + (x[k] ?? 0), 0);
  return html`<section class="block"><${Kopf} name="Speicher" rechts=${da.length > 0 && html`<span>${kwh(su('kwh'))} von ${su('gross').toLocaleString(LOCALE)} kWh</span>`} /><div class="karte voll speicherpaar">${speicher.map((x) => {
    const tut = x.watt == null ? '' : x.watt > 15 ? `gibt ${wattText(x.watt)}` : x.watt < -15 ? `lädt ${wattText(-x.watt)}` : 'ruht';
    return html`<div key=${x.name}><div class="sz"><b>${x.name}</b><span>${[LAGE[x.lage], x.lage !== 'weg' && tut].filter(Boolean).join(', ')}</span><b>${x.soc == null ? '–' : Math.round(x.soc) + ' %'}</b></div>
      <div class="balken" role="img" aria-label=${x.soc == null ? 'Ladestand unbekannt' : Math.round(x.soc) + ' Prozent geladen'}><i style=${`width:${x.soc ?? 0}%${x.soc <= 10 ? ';background:#F0A02E' : ''}`}></i></div><small>${x.kwh == null ? '–' : kwh(x.kwh)} von ${x.gross == null ? '–' : x.gross.toLocaleString(LOCALE)} kWh</small></div>`; })}</div></section>`;
}

export function NetzKarte({ st, solasi }) {
  const z = st.d?.zaehler.bezug || [], p = solasi?.lebt ? solasi.phasen : null, ueber = solasi?.lebt ? solasi.ueberschuss : null;
  if (!z.length && !p && ueber == null) return null;
  return html`<section class="block"><${Kopf} name="Netz" /><div class="karte liste"><${Zaehler} name="Zählerstand" l=${z} />
    ${p && html`<div class="phasen">${p.map((x) => html`<div key=${x.name}><span>${x.name}</span><b>${wattText(x.watt)}</b></div>`)}<div><span>Zusammen</span><b>${wattText(p.reduce((a, x) => a + (x.watt ?? 0), 0))}</b></div></div>`}
    ${ueber != null && html`<div class="zeile"><span class="name">Überschuss</span><span class="wert">${wattText(ueber)}</span></div>`}</div></section>`;
}

const MONATE = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const TITEL = { woche: ['Die letzten sieben Tage', 'Vorwoche', 'Tag'], monat: ['Dieser Monat', 'Vormonat bis hierhin', 'Tag'], jahr: ['Dieses Jahr', 'letztes Jahr', 'Monat'] };
export function Zeitblick({ art, st, mitWasser, jetzt }) {
  const [wahl, setWahl] = useState(null), { d, fehler, r } = st, [titel, davor, je] = TITEL[art];
  useEffect(() => setWahl(null), [art]);
  if (!d) return html`<section class="block"><p class="still innen">${fehler || 'Wird geladen …'}</p></section>`;
  const e = st.jetzt.eimer, g = st.jetzt.ganz, war = st.davor, n = e.length, letzte = art === 'jahr' ? new Date(jetzt).getMonth() : n - 1, i = Math.min(wahl ?? letzte, letzte);
  const namen = art === 'jahr' ? MONATE : art === 'woche' ? r.eimer.map(([v]) => TAGE[new Date(v).getDay()]) : ['1.', ...[0.25, 0.5, 0.75].map((f) => Math.round(1 + (n - 1) * f) + '.'), n + '.'].slice(0, n < 5 ? 1 : 5);
  const um = new Date(r.eimer[i][0]), wann = um.toLocaleDateString(LOCALE, art === 'jahr' ? { month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
  // Im Jahr wird das laufende Jahr nicht mit dem ganzen letzten verglichen, nur daneben genannt.
  const gegen = (k, gut) => art !== 'jahr' && html`<${Gegen} jetzt=${g[k]} war=${war[k]} gut=${gut} />`;
  const solar = hat(d, 'solar'), strom = hat(d, 'bezug') && g.haus != null, anzahl = art === 'jahr' ? letzte + 1 : n;
  const haupt = hat(d, 'wasser') ? 'wasser' : hat(d, 'garten') ? 'garten' : null, inM3 = art === 'jahr';
  return html`<section class="block"><${Kopf} name="Strom im Haus" rechts=${html`<span>${titel}</span>`} /><div class="karte voll">${!strom ? html`<${Fehlt} text=${hat(d, 'bezug') ? 'Home Assistant hat für diesen Zeitraum noch keine Werte.' : 'Dafür braucht Dashinger die kWh-Zähler aus Home Assistant.'} />` : html`<div class="gross"><b>${menge(g.haus)}<small>kWh</small></b>${war.haus != null && html`<span>${menge(war.haus)} ${davor}${gegen('haus', 'weniger')}</span>`}</div>
      <div class="tagbild"><p class="ablesen"><b>${wann}</b><span>${e[i].haus == null ? 'keine Werte' : menge(e[i].haus) + ' kWh'}</span></p><${Saeulen} reihen=${[[e.map((x) => (x.haus == null ? null : x.direkt + x.speicher)), S], [e.map((x) => x.netz), N]]} namen=${namen} einheit="kWh" wahl=${i} setWahl=${(w) => setWahl(Math.min(w, letzte))} ansage=${wann} /></div>
      <div class="legende zwei">${(solar || hat(d, 'entladen')) && html`<div><span><i style=${'background:' + S}></i>Solar und Speicher</span><b>${menge(g.direkt + g.speicher)} kWh</b></div>`}<div><span><i style=${'background:' + N}></i>Aus dem Netz</span><b>${menge(g.netz)} kWh</b></div></div>`}</div></section>
    ${strom && html`<section class="block messwerte">${solar && html`<${Kachel} name="Solarertrag" wert=${menge(g.solar ?? 0)} einheit="kWh" unten=${war.solar == null ? titel : `${menge(war.solar)} ${davor}`} gegen=${gegen('solar', 'mehr')} />`}<${Kachel} name="Selbst versorgt" wert=${g.selbst == null ? '–' : Math.round(g.selbst * 100)} einheit="%" unten="vom Verbrauch" /></section>`}
    ${mitWasser && haupt && html`<section class="block"><${Kopf} name="Wasser" rechts=${html`<span>${titel}</span>`} /><div class="karte voll"><div class="gross"><b>${wasser(g[haupt])[0]}<small>${wasser(g[haupt])[1] === 'l' ? 'Liter' : 'm³'} ${haupt === 'wasser' ? 'im Haus' : 'im Garten'}</small></b>${war[haupt] != null && html`<span>${wtext(war[haupt])} ${davor}${gegen(haupt)}</span>`}</div>
      <div class="tagbild"><p class="ablesen"><b>${wann}</b><span>${wtext(e[i][haupt])}</span></p><${Saeulen} niedrig reihen=${[[e.map((x) => x[haupt]), W]]} namen=${namen} einheit=${inM3 ? 'm³' : 'l'} teiler=${inM3 ? 1000 : 1} wahl=${i} setWahl=${(w) => setWahl(Math.min(w, letzte))} ansage=${wann} /></div>
      <div class="zeile"><span class="name">Im Schnitt je ${je}</span><span class="wert">${wtext(g[haupt] == null ? null : g[haupt] / anzahl)}</span></div>
      ${haupt === 'wasser' && hat(d, 'garten') && html`<div class="zeile"><span class="name">Garten</span><span class="wert">${wtext(g.garten ?? 0)}</span></div>`}</div></section>`}`;
}
