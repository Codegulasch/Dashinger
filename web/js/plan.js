// Der Grundriss von oben: Farbton ist Temperatur, Helligkeit ist Licht.
import { html } from '../lib/preact-htm.js';
import { s, an, da, hell, dimmbar, gerName, soll, zustand, temperatur, feuchte, fensterOffen, lichtAn, grad } from './kern.js';
import { SPALTEN, rechtecke, waende, seite, fensterSeite } from './raster.js';
import { SYMBOLE, symbolVon } from './symbole.js';
import { moebel, gefliest } from './moebel.js';

const STUFEN = [[16, [150, 186, 214]], [18.5, [190, 207, 217]], [20.5, [222, 217, 205]], [22.5, [236, 196, 160]], [25, [226, 146, 112]]];
export function ton(t) {
  if (t == null) return [194, 201, 205];
  const w = Math.max(16, Math.min(25, t)); let i = 1; while (STUFEN[i][0] < w) i++;
  const [a, x] = STUFEN[i - 1], [b, y] = STUFEN[i], k = (w - a) / (b - a);
  return x.map((v, j) => v + (y[j] - v) * k);
}
const misch = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k))})`;
const AUSSEN = { o: [0, -1], u: [0, 1], l: [-1, 0], r: [1, 0] };
const flaeche = (t) => t.b * t.h;
export const groesstes = (raum) => rechtecke(raum).reduce((a, b) => (flaeche(b) > flaeche(a) ? b : a));
const helligkeit = (id) => (!an(id) ? 0 : dimmbar(id) ? hell(id) : 100);
const laufend = (raum) => [...new Set(raum.schalter.filter(an).map((id) => s.config.symbole?.[id] || symbolVon(gerName(id))).filter((n) => n !== 'keins'))].slice(0, 3);
const strecke = (liste) => liste.map((w) => (w.quer ? `M${w.von} ${w.l}H${w.bis}` : `M${w.l} ${w.von}V${w.bis}`)).join('');

// Ein Punkt auf der Wand: `u` läuft entlang, `v` von der Wand in den Raum hinein.
const amRand = (w, s, u, v = 0) => { const [ax, ay] = AUSSEN[s]; return w.quer ? [u - ax * v, w.l - ay * v] : [w.l - ax * v, u - ay * v]; };

function Fenster({ raum, wand, s: richtung, nacht, licht }) {
  const n = raum.fenster.length, lang = wand.bis - wand.von, breit = Math.min(3, lang / n * 0.7), aus = AUSSEN[richtung];
  return raum.fenster.map((id, k) => {
    const mitte = wand.von + (k + 0.5) * lang / n, a = amRand(wand, richtung, mitte - breit / 2), b = amRand(wand, richtung, mitte + breit / 2);
    const linie = (p, q, farbe, stark) => html`<line x1=${p[0]} y1=${p[1]} x2=${q[0]} y2=${q[1]} stroke=${farbe} stroke-width=${stark} vector-effect="non-scaling-stroke" />`;
    if (!an(id)) return html`<g key=${id}>${linie(a, b, nacht && licht ? '#FFD990' : '#9CC4DA', 6)}${linie(a, b, nacht ? '#22303D' : '#FFFFFF', 1)}</g>`;
    // Offen: die Wand ist unterbrochen, die Flügel stehen nach außen.
    const laengs = wand.quer ? [1, 0] : [0, 1], fluegel = (p, r) => [p[0] + (laengs[0] * r * 0.47 + aus[0] * 0.88) * breit * 0.48, p[1] + (laengs[1] * r * 0.47 + aus[1] * 0.88) * breit * 0.48];
    const blatt = nacht ? '#8FD0F5' : '#4E9CC9';
    return html`<g key=${id}>${linie(a, b, nacht ? '#1B2B3B' : '#D9E9F1', 7)}${linie(a, fluegel(a, 1), blatt, 3)}${linie(b, fluegel(b, -1), blatt, 3)}</g>`;
  });
}

function Heizkoerper({ wand, s: richtung, heizt, farbe }) {
  const lang = Math.min(2.4, wand.bis - wand.von - 0.6); if (lang < 0.8) return null;
  const ende = wand.bis - 0.3, rippen = Math.round(lang / 0.3);
  return html`<g stroke=${heizt ? '#E2562A' : farbe} stroke-width="3" vector-effect="non-scaling-stroke">${Array.from({ length: rippen }, (_, i) => { const u = ende - lang + (i + 0.5) * lang / rippen, a = amRand(wand, richtung, u, 0.25), b = amRand(wand, richtung, u, 0.65); return html`<line key=${i} x1=${a[0]} y1=${a[1]} x2=${b[0]} y2=${b[1]} vector-effect="non-scaling-stroke" />`; })}</g>`;
}

export function Zeichnung({ raeume, wahl, nacht, y0, zeilen, schatten = [], nein, aussen = false }) {
  const wand = nacht ? '#66747F' : '#FAFAF8', liste = waende(raeume), schein = [], rippen = [];
  const bild = raeume.map((r) => {
    const t = groesstes(r), lampen = r.licht.map((id, i) => {
      const n = r.licht.length;
      return { x: t.x + t.b * (n === 1 ? 0.62 : (i + 1) / (n + 1)), y: t.y + t.h * (n === 1 ? 0.38 : 0.4), p: helligkeit(id) };
    });
    const h = Math.max(0, ...lampen.map((l) => l.p)) / 100, c = ton(temperatur(r)), dunkel = nacht && !h;
    const boden = gefliest(r) ? 'url(#p-fliese)' : 'url(#p-holz)', farbton = `rgb(${c.map(Math.round)})`, abdunkeln = nacht ? (h ? ['#0B141D', 0.18] : ['#0B141D', 0.68]) : h ? null : ['#2A3A4A', 0.18];
    const richtung = fensterSeite(liste, r), rand = seite(liste, r.id, richtung)[0] || seite(liste, r.id, 'o')[0];
    const heizt = r.heizung.some((id) => da(id) && zustand(id).a.hvac_action === 'heating');
    if (rand && r.heizung.length) rippen.push(html`<g key=${r.id}><${Heizkoerper} wand=${rand} s=${richtung} heizt=${heizt} farbe=${dunkel ? 'rgba(255,255,255,.3)' : 'rgba(16,22,28,.3)'} /></g>`);
    const offen = rand ? r.fenster.map((id, k) => (an(id) ? amRand(rand, richtung, rand.von + (k + 0.5) * (rand.bis - rand.von) / r.fenster.length) : null)).filter(Boolean) : [];
    if (heizt && rand) { const p = amRand(rand, richtung, rand.bis - 1.5, 0.4); schein.push([r.id, p, 1.8, 'rgba(232,96,44,.45)']); }
    offen.forEach((p) => schein.push([r.id, p, 2.6, 'rgba(120,195,238,.8)']));
    return { r, lampen, boden, farbton, abdunkeln, dunkel };
  });
  return html`<svg class="zeichnung" viewBox=${`0 ${y0} ${SPALTEN} ${zeilen}`} preserveAspectRatio="none" aria-hidden="true">
    <defs>${bild.map(({ r }) => html`<clipPath key=${r.id} id=${'k-' + r.id}>${rechtecke(r).map((t, i) => html`<rect key=${i} x=${t.x} y=${t.y} width=${t.b} height=${t.h} />`)}</clipPath>`)}
      <pattern id="p-holz" width="34" height="14" patternUnits="userSpaceOnUse" patternTransform="scale(.0702)"><rect width="34" height="14" fill="#DCC6A6" /><rect width="12" height="7" fill="#C9AE88" opacity=".35" /><path d="M0 0H34M0 7H34M12 0V7M27 7V14" stroke="#B4966E" stroke-width=".6" opacity=".7" /></pattern>
      <pattern id="p-fliese" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="scale(.0702)"><rect width="13" height="13" fill="#DDE1E1" /><path d="M0 0H13M0 0V13" stroke="#B5BDC0" stroke-width=".8" /></pattern>
      <linearGradient id="p-hell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6F1E8" stop-opacity="0" /><stop offset=".55" stop-color="#F6F1E8" stop-opacity=".78" /><stop offset="1" stop-color="#F6F1E8" stop-opacity=".92" /></linearGradient>
      <linearGradient id="p-dunkel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0C131C" stop-opacity="0" /><stop offset=".55" stop-color="#0C131C" stop-opacity=".7" /><stop offset="1" stop-color="#0C131C" stop-opacity=".85" /></linearGradient>
      <filter id="p-moebel" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="1.5" dy="2" stdDeviation="1.6" flood-color="#0B141D" flood-opacity=".4" /></filter>
      <radialGradient id="g-licht"><stop offset="0" stop-color="#FFE8AA" stop-opacity=".95" /><stop offset=".45" stop-color="#FFD682" stop-opacity=".5" /><stop offset="1" stop-color="#FFD682" stop-opacity="0" /></radialGradient></defs>
    ${bild.map(({ r, lampen, boden, farbton, abdunkeln, dunkel }) => { const haupt = groesstes(r), schrift = Math.min(haupt.h, 5.2), decke = (fill, opacity) => rechtecke(r).map((t) => html`<rect x=${t.x} y=${t.y} width=${t.b} height=${t.h} fill=${fill} opacity=${opacity} />`); return html`<g key=${r.id} clip-path=${`url(#k-${r.id})`}>${decke(aussen ? '#AFC39A' : boden, 1)}${decke(farbton, 0.42)}
      <g dangerouslySetInnerHTML=${{ __html: aussen ? '' : moebel(r, haupt) }}></g>${abdunkeln && decke(abdunkeln[0], abdunkeln[1])}
      <rect x=${haupt.x} y=${haupt.y} width=${haupt.b} height=".28" fill="#0B141D" opacity=".18" /><rect x=${haupt.x} y=${haupt.y} width=".28" height=${haupt.h} fill="#0B141D" opacity=".14" />
      ${lampen.filter((l) => l.p).map((l, i) => { const t = groesstes(r); return html`<circle key=${i} cx=${l.x} cy=${l.y} r=${Math.max(t.b, t.h) * (0.45 + l.p * 0.005)} fill="url(#g-licht)" opacity=${0.5 + l.p / 200} />`; })}
      ${schein.filter((x) => x[0] === r.id).map(([, p, gross, farbe], i) => html`<g key=${'s' + i}><radialGradient id=${`s-${r.id}-${i}`}><stop offset="0" stop-color=${farbe} /><stop offset="1" stop-color=${farbe} stop-opacity="0" /></radialGradient><circle cx=${p[0]} cy=${p[1]} r=${gross} fill=${`url(#s-${r.id}-${i})`} /></g>`)}
      <rect x=${haupt.x} y=${haupt.y + haupt.h - schrift} width=${haupt.b} height=${schrift} fill=${dunkel ? 'url(#p-dunkel)' : 'url(#p-hell)'} />
      ${r.id === wahl && html`<path d=${strecke(waende([r]))} fill="none" stroke=${nein === r.id ? '#D4432F' : nacht ? '#FFFFFF' : '#10161C'} stroke-width="10" vector-effect="non-scaling-stroke" />`}
      ${r.id === nein && html`<g>${rechtecke(r).map((t, i) => html`<rect key=${i} x=${t.x} y=${t.y} width=${t.b} height=${t.h} fill="rgba(212,67,47,.35)" />`)}</g>`}</g>`; })}
    ${schatten.map((g, i) => html`<path key=${'sch' + i} d=${strecke(waende(g))} fill="none" stroke=${nacht ? '#FFFFFF' : '#10161C'} stroke-opacity=".28" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />`)}
    <path d=${strecke(liste)} fill="none" stroke=${wand} stroke-width=${aussen ? 2 : 5} stroke-dasharray=${aussen ? '7 5' : null} stroke-linecap="square" vector-effect="non-scaling-stroke" />
    ${bild.map(({ r, lampen, dunkel }) => { const richtung = fensterSeite(liste, r), rand = seite(liste, r.id, richtung)[0]; return html`<g key=${r.id}>${rand && r.fenster.length > 0 && html`<${Fenster} raum=${r} wand=${rand} s=${richtung} nacht=${nacht} licht=${lichtAn(r)} />`}
      ${lampen.map((l, i) => (l.p ? html`<circle key=${i} cx=${l.x} cy=${l.y} r=".32" fill="#FFF" stroke="#FFE296" stroke-width="3" vector-effect="non-scaling-stroke" />` : html`<circle key=${i} cx=${l.x} cy=${l.y} r=".3" fill="none" stroke=${dunkel ? 'rgba(241,244,247,.45)' : 'rgba(16,22,28,.4)'} stroke-width="1.5" vector-effect="non-scaling-stroke" />`))}</g>`; })}
    ${rippen}
  </svg>`;
}

export const lagestil = (t, y0, zeilen) => `left:${t.x / SPALTEN * 100}%;top:${(t.y - y0) / zeilen * 100}%;width:${t.b / SPALTEN * 100}%;height:${t.h / zeilen * 100}%`;

export function Beschriftung({ raum: r, nacht, y0, zeilen }) {
  const dunkel = nacht && !lichtAn(r), temp = temperatur(r), f = feuchte(r), id = r.heizung.find(da);
  const heizt = r.heizung.some((x) => da(x) && zustand(x).a.hvac_action === 'heating'), ziel = id && zustand(id).z !== 'off' ? soll(id) : null;
  return html`<span class=${'schild' + (dunkel ? ' dunkel' : '')} aria-hidden="true" style=${lagestil(groesstes(r), y0, zeilen)}>
    <span class="u"><span class="n">${r.name}</span>
    ${temp != null && html`<span class="t">${grad(temp)}</span><span class="z">${heizt && ziel != null ? html`<span class="heizt"><span class="lang">heizt </span>auf ${grad(ziel)}</span>` : ziel != null && html`<span class="ziel">Ziel ${grad(ziel)}</span>`}
      ${f != null && html`<span class="feuchte"><svg width="8" height="11" viewBox="0 0 8 11"><path d="M4 .6C5.6 3 7.4 4.9 7.4 7a3.4 3.4 0 0 1-6.8 0C.6 4.9 2.4 3 4 .6z" fill="currentColor" opacity=".65" /></svg> ${Math.round(f)} %</span>`}</span>`}</span>
    ${laufend(r).length > 0 && html`<span class="ger">${laufend(r).map((n) => html`<svg key=${n} data-symbol=${n} width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" dangerouslySetInnerHTML=${{ __html: SYMBOLE[n][1] }}></svg>`)}</span>`}
  </span>`;
}
export const beschreibung = (r) => [r.name, temperatur(r) != null && grad(temperatur(r)), lichtAn(r) && 'Licht an', fensterOffen(r) && 'Fenster offen'].filter(Boolean).join(', ');
