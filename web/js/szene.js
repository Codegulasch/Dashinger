import { useState, useEffect, useRef, useMemo } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { kw, wattText } from './kern.js';
import { landschaft, haus, vorrat, mix } from './haus.js';
import { jahreszeit, KLAR, wolken, niederschlag, nebel, sichtbar } from './wetterbild.js';
export const VON = 0, BIS = 24;
export const xZeit = (t) => 24 + ((Math.max(VON, Math.min(BIS, t)) - VON) / (BIS - VON)) * 354;

const grenze = (n) => Math.max(0, Math.min(1, n));
const verlauf = (w, l) => { if (w <= l[0][0]) return l[0][1]; for (let k = 1; k < l.length; k++) if (w <= l[k][0]) return mix(l[k - 1][1], l[k][1], (w - l[k - 1][0]) / (l[k][0] - l[k - 1][0])); return l[l.length - 1][1]; };
export const istNacht = (hoehe) => grenze((hoehe + 6) / 13) < 0.3;

// Misst den Platz und gibt den Ausschnitt dazu: Himmel und Land wachsen mit, das Haus wird höchstens 2,1-fach groß.
function useBuehne(breite, hoch) {
  const ref = useRef(), [m, setM] = useState({ w: breite, h: hoch });
  useEffect(() => { const b = new ResizeObserver(([e]) => { const { width: w, height: h } = e.contentRect; if (w && h) setM({ w, h }); }); b.observe(ref.current); return () => b.disconnect(); }, []);
  const k = Math.min(m.w / breite, m.h / hoch, 2.1), w = m.w / k, h = m.h / k;
  return { ref, k, x: -(w - breite) / 2, y: hoch - h, w, h, schrift: (n) => n * Math.min(1, 1.2 / k) };
}
function farben(hoehe, vormittag, nacht) {
  const L = grenze((hoehe + 6) / 13), strahl = grenze(hoehe / 10);
  return { L, strahl, schein: grenze((hoehe + 3) / 5), sonne: mix('#FF9A4D', '#FFF6DC', strahl),
    unten: verlauf(hoehe, [[-10, '#22334A'], [0, vormittag ? '#F0C4A0' : '#F2BC92'], [9, '#F0F1E9']]), oben: verlauf(hoehe, [[-9, '#080F19'], [-1, vormittag ? '#8295AE' : '#8A96AC'], [9, '#8FB3CC']]), tx: L < 0.3 ? '#F1F4F7' : '#10161C',
    bg: nacht ? '#0C131C' : '#EDF0F2', li: nacht ? '#263241' : '#CBD2D6', ui: nacht ? '#F1F4F7' : '#10161C', mu: nacht ? '#9CA9B8' : '#59636D' };
}
const Himmel = ({ f, b, x, y }) => html`<rect x=${b.x} y=${b.y} width=${b.w} height=${320 - b.y} fill="url(#himmel)" />
  <g fill="#FFF" opacity=${Math.max(0, 0.8 - f.L * 4)}>${[[38, 176, 0.9], [92, 205, 0.7], [141, 168, 1.1], [203, 196, 0.7], [251, 162, 0.9], [318, 184, 1.1], [372, 158, 0.7], [68, 228, 0.7], [232, 214, 0.8]].map(([a, c, r]) => html`<circle cx=${b.x + a * b.w / 402} cy=${b.y + c * b.h / 432} r=${r} />`)}</g>
  <circle cx=${x} cy=${y} r="125" fill="url(#schein)" opacity=${f.schein} /><circle cx=${x} cy=${y} r="14" fill=${mix('#FFB36B', '#FFFFFF', f.strahl)} opacity=${f.schein} />`;
// Mond mit echter Phase: 0 neu, 0,5 voll
const mondphase = (ms) => (((ms / 864e5 - 10962.76) % 29.530588) + 29.530588) % 29.530588 / 29.530588;
const Mond = ({ f, wetter, x, y }) => { const p = mondphase(Date.now()), r = 11, k = Math.cos(p * 2 * Math.PI), zu = p < 0.5, kraft = grenze(1 - f.L * 5) * (1 - wetter.wolken * 0.75); if (kraft < 0.03) return null;
  const d = `M0 ${-r}A${r} ${r} 0 0 ${zu ? 1 : 0} 0 ${r}A${Math.abs(k) * r} ${r} 0 0 ${(k > 0) === zu ? 0 : 1} 0 ${-r}Z`;
  return html`<g transform=${`translate(${x} ${y})`} opacity=${kraft}><circle r="70" fill="url(#mondschein)" opacity=${0.25 + 0.75 * (1 - k) / 2} /><circle r=${r} fill="#2A3A4D" /><g transform="rotate(18)"><path d=${d} fill="#E9EEF2" /><g fill="#C6CFD8" opacity=".7"><circle cx="-3" cy="-3.500" r="2.400" /><circle cx="2.500" cy="1.500" r="3" /><circle cx="-3.500" cy="4" r="1.500" /></g></g></g>`; };
const sonnenbogen = (hoehe) => (hoehe > 0 ? Math.sqrt(Math.min(1, hoehe / 62)) : hoehe / 14);

// Die Szene für Start (mit Zeitleiste) und Energie: Haus, Speicher und Netz an einer gemeinsamen Leitung.
// speicher: [{ name, soc, gross, watt }], Watt positiv = gibt ab. netz: Watt, positiv = Bezug.
export function Szene({ hoehe, t, vormittag, nacht, solar, haus: verbrauch, netz, speicher, lichtOben, lichtUnten, fenster, regler, wetter = KLAR, tag = 200, kurve }) {
  const zu = kurve ? 40 : 0, hoch = regler ? 444 + zu : 392, b = useBuehne(402, hoch), f = sichtbar(farben(hoehe, vormittag, nacht), wetter), j = { ...jahreszeit(tag), liegt: wetter.liegt || 0 }, L = f.L, s = b.schrift, tx = f.tx;
  // Draußen dunkel, Oberfläche hell: der Boden bleibt dunkel, erst darunter beginnt die helle Seite mit runder Kante.
  const abend = !nacht && L < 0.45;
  const x = xZeit(t), y = 300 - 140 * sonnenbogen(hoehe), c = (n, z) => mix(n, z, L);
  // Mehr als drei Speicher passen nicht nebeneinander, dann steht einer für alle.
  const alle = speicher.length <= 3 ? speicher : [speicher.reduce((a, sp) => ({ name: 'Speicher', gross: a.gross + (sp.gross || 0), kwh: a.kwh + (sp.kwh || 0), watt: sp.watt == null ? a.watt : (a.watt || 0) + sp.watt }), { gross: 0, kwh: 0, watt: null })].map((sp) => ({ ...sp, soc: sp.gross ? sp.kwh / sp.gross * 100 : null }));
  const orte = [[], [276], [238, 308], [228, 278, 328]][alle.length], groesste = Math.max(1, ...alle.map((sp) => sp.gross || 0));
  const sp = alle.map((e, i) => ({ ...e, x: orte[i], h: 28 + 14 * Math.sqrt((e.gross || groesste) / groesste) }));
  // Bei drei Speichern ist je Spalte nur Platz für die kurze Schreibweise.
  const zahl = alle.length > 2 ? kw : wattText;
  const kurz = (name) => { const platz = alle.length > 2 ? 6 : 8; return name.length > platz + 1 ? name.slice(0, platz) + '…' : name; };
  const stromnetz = netz != null, knoten = [{ x: 112, w: solar != null && verbrauch != null ? solar - verbrauch : null }, ...sp.map((e) => ({ x: e.x, w: e.watt })), ...(stromnetz ? [{ x: 376, w: netz }] : [])];
  const leitung = knoten.length > 1, laeuft = (w) => w != null && Math.abs(w) > 15, farbe = (w) => (netz > 60 && w ? '#5B97F7' : '#4FD592');
  const Fluss = ({ d, w, netzstrom }) => laeuft(w) && html`<g><path d=${d} stroke=${farbe(netzstrom)} stroke-width="8" opacity=${0.75 - 0.5 * L} filter="url(#glut)" /><path d=${d} stroke=${farbe(netzstrom)} stroke-width="3.400" opacity=".55" /><path class=${w > 0 ? 'vor' : 'rueck'} d=${d} stroke=${mix(farbe(netzstrom), '#FFFFFF', 0.72)} stroke-width="2.200" stroke-dasharray="5 15" /></g>`;
  // Was links von einem Stück eingespeist wird, fließt hindurch nach rechts.
  let summe = 0, bekannt = true; const stuecke = knoten.slice(0, -1).map((k, i) => { if (k.w == null) bekannt = false; else summe += k.w; const ende = stromnetz && i === knoten.length - 2; return { von: k.x, bis: knoten[i + 1].x, w: ende ? -netz : bekannt ? summe : null }; });
  const breit = `translate(${b.x} 0) scale(${b.w / 402} 1)`, kante = c('#1B232C', '#3A434B');
  const bild = landschaft(L, j), wohnen = haus({ L, j, schraeg: Math.max(-0.8, Math.min(0.8, (201 - x) / 170)), sonnig: grenze(hoehe / 8) * (1 - wetter.wolken * 0.9), oben: lichtOben, unten: lichtUnten, offen: fenster });
  // Himmel, Wolken, Haus und Niederschlag liegen übereinander. Wolken und Niederschlag werden nur einmal gezeichnet und dann als Ganzes bewegt.
  const lage = [wetter.wolken, wetter.regen, wetter.schnee, wetter.nebel, wetter.blitz, L.toFixed(2), b.x, b.y, b.w, b.h], himmelbild = useMemo(() => wolken(wetter, L, b), lage), dunst = useMemo(() => nebel(wetter, L, b), lage), faellt = useMemo(() => niederschlag(wetter, L, b), lage);
  const ausschnitt = `${b.x} ${b.y} ${b.w} ${b.h}`, luft = 317 - b.y;
  return html`<div class="bild" ref=${b.ref}><svg aria-hidden="true" viewBox=${ausschnitt}>
    <defs><linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${f.oben} /><stop offset="1" stop-color=${f.unten} /></linearGradient>
      <radialGradient id="schein"><stop offset="0" stop-color=${f.sonne} stop-opacity=".95" /><stop offset=".16" stop-color=${f.sonne} stop-opacity=".6" /><stop offset=".45" stop-color=${f.sonne} stop-opacity=".2" /><stop offset="1" stop-color=${f.sonne} stop-opacity="0" /></radialGradient><radialGradient id="mondschein"><stop offset="0" stop-color="#C9D8E8" stop-opacity=".34" /><stop offset=".4" stop-color="#A9C0D8" stop-opacity=".1" /><stop offset="1" stop-color="#A9C0D8" stop-opacity="0" /></radialGradient></defs>
    <${Himmel} f=${f} b=${b} x=${x} y=${y} /><${Mond} f=${f} wetter=${wetter} x=${b.x + b.w * 0.8} y=${Math.max(b.y + 150, 158)} /></svg>
    ${himmelbild && html`<svg class="wolken" aria-hidden="true" viewBox=${ausschnitt} dangerouslySetInnerHTML=${{ __html: himmelbild }}></svg>`}
    <svg aria-hidden="true" viewBox=${ausschnitt}>
    <defs dangerouslySetInnerHTML=${{ __html: vorrat(L, j) }}></defs>
    <defs><filter id="glut" filterUnits="userSpaceOnUse" x="60" y="300" width="342" height="70"><feGaussianBlur stdDeviation="3.600" /></filter><linearGradient id="erde" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${c('#1F2A36', nacht ? '#242322' : '#8E7F70')} /><stop offset=".45" stop-color=${c('#16202B', nacht ? '#161B21' : '#B9B1A6')} /><stop offset="1" stop-color=${abend ? '#121922' : f.bg} /></linearGradient></defs>
    <g transform=${breit} dangerouslySetInnerHTML=${{ __html: bild }}></g>
    <g dangerouslySetInnerHTML=${{ __html: wohnen }}></g>
    ${sp.map((e, i) => { const o = 317 - e.h, voll = e.h - 13; return html`<g key=${'sp' + i}><ellipse cx=${e.x + 8} cy="318" rx="24" ry="4" fill="#0B141D" opacity=".3" filter="url(#h-weich)" />
      <path d=${`M${e.x + 15} 317V${o - 1}L${e.x + 23} ${o - 5}V311Z`} fill=${c('#354353', '#C3C6C6')} /><path d=${`M${e.x - 15} ${o - 1}L${e.x - 6} ${o - 5}H${e.x + 23}L${e.x + 15} ${o - 1}Z`} fill=${c('#8FA2B5', '#FFFFFF')} /><path d=${`M${e.x - 15} ${o - 1}H${e.x + 15}V317H${e.x - 15}Z`} fill="url(#h-kasten)" />
      <rect x=${e.x - 10} y=${o + 6} width="5" height=${voll} rx="2.5" fill=${c('#0B1219', '#3A434B')} />${e.soc != null && html`<rect x=${e.x - 10} y=${o + 6 + voll - Math.max(5, voll * grenze(e.soc / 100))} width="5" height=${Math.max(5, voll * grenze(e.soc / 100))} rx="2.5" fill=${e.soc <= 10 ? '#F0A02E' : '#3FC380'} />`}
      </g>`; })}
    ${stromnetz && html`<g><g stroke=${c('#93A5B7', '#4A565F')} fill="none" stroke-linecap="round"><path d="M376 317V214" stroke-width="3.2" /><path d="M363 224H389M366 236H386" stroke-width="2.4" /><path d="M365 224V219M387 224V219M368 236V231M384 236V231" stroke-width="2" /><path d="M365 219Q383 226 402 221M387 219Q394 222 402 221M368 231Q385 238 402 233" stroke-width=".8" /></g></g>`}
    ${dunst && html`<g dangerouslySetInnerHTML=${{ __html: dunst }}></g>`}
    ${sp.map((e, i) => e.soc != null && html`<text key=${'st' + i} x=${e.x + 3} y=${306 - e.h} text-anchor="middle" font-size=${s(14)} font-weight="600" fill=${L < 0.62 ? '#F1F4F7' : '#10161C'} stroke=${L < 0.62 ? '#16202B' : '#F1F4F7'} stroke-opacity=".6" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${Math.round(e.soc)} %</text>`)}
    <rect x=${b.x} y="317" width=${b.w} height="76" fill="url(#erde)" />${hoch > 392 && html`<g>${abend && html`<rect x=${b.x} y="391" width=${b.w} height="24" fill="#121922" />`}<path d=${abend ? `M${b.x} ${hoch}V412a20 20 0 0 1 20 -20H${b.x + b.w - 20}a20 20 0 0 1 20 20V${hoch}Z` : `M${b.x} 392h${b.w}V${hoch}h${-b.w}Z`} fill=${f.bg} /></g>`}<path d=${`M${b.x} 317.5h${b.w}`} stroke=${mix(c('#22332C', mix('#5F7D5E', j.wiese[1], 0.5)), c('#4A5A68', '#F4F8FA'), j.liegt)} stroke-width=${3 + j.liegt * 1.5} />
    ${leitung && html`<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d=${`M112 319V334Q112 343 121 343H${stromnetz ? 367 : sp.at(-1).x}${stromnetz ? 'Q376 343 376 334V319' : ''}` + sp.map((e) => `M${e.x} 319V343`).join('')} stroke=${c('#5A6C7F', '#4C545A')} stroke-width="7" /><path d=${`M112 319V334Q112 343 121 343H${stromnetz ? 367 : sp.at(-1).x}${stromnetz ? 'Q376 343 376 334V319' : ''}` + sp.map((e) => `M${e.x} 319V343`).join('')} stroke=${c('#1B2733', '#3C444A')} stroke-width="4.800" />
      <${Fluss} d="M112 320V343" w=${knoten[0].w} netzstrom=${knoten[0].w < 0} />${sp.map((e) => html`<${Fluss} d=${`M${e.x} 320V343`} w=${e.watt} netzstrom=${e.watt < 0} />`)}${stromnetz && html`<${Fluss} d="M376 320V343" w=${netz} netzstrom=${netz > 0} />`}
      ${stuecke.map((e) => html`<${Fluss} d=${`M${e.von} 343H${e.bis}`} w=${e.w} netzstrom=${e.w < 0} />`)}</g>`}
    <g fill=${abend ? '#F1F4F7' : f.ui} text-anchor="middle">${[verbrauch != null && { x: 112, name: 'Haus', wert: wattText(verbrauch) }, ...sp.map((e) => ({ x: e.x, name: kurz(e.name), wert: e.watt == null ? '' : laeuft(e.watt) ? zahl(Math.abs(e.watt)) : 'ruht', still: !laeuft(e.watt) })), stromnetz && { x: 370, name: 'Netz', wert: laeuft(netz) ? zahl(Math.abs(netz)) : 'ruht', still: !laeuft(netz) }].filter(Boolean).map((k, i) => html`<g key=${i}><text x=${k.x} y="363" font-size=${s(13)} opacity=".78">${k.name}</text><text x=${k.x} y="381" font-size=${s(14)} font-weight=${k.still ? 400 : 600} opacity=${k.still ? 0.78 : 1}>${k.wert}</text></g>`)}</g>
    ${regler && solar != null && hoehe > -1 && html`<text x="306" y=${kurve ? 216 : y < 172 ? y + 44 : Math.min(188, y - 22)} text-anchor="middle" font-size=${s(30)} font-weight="500" letter-spacing="-.8" fill=${tx}>${kw(solar)}</text>`}
    ${regler && html`<g>${kurve && html`<${Kurve} k=${kurve} t=${kurve.jetzt} />`}<path d=${`M24 ${412 + zu}H378`} stroke=${f.li} stroke-width="3" stroke-linecap="round" /><circle cx=${x} cy=${412 + zu} r="6" fill=${f.ui} />
      <g font-size=${s(13)} fill=${f.mu} text-anchor="middle">${[0, 6, 12, 18, 24].map((n) => html`<text x=${xZeit(n)} y=${420 + zu + s(14)}>${n}</text>`)}</g></g>`}
  </svg>${faellt.length > 0 && html`<div class="luft" aria-hidden="true" style=${`height:${luft * b.k}px`}>${faellt.map((l) => html`<svg key=${l.art} class=${'faellt ' + l.art} viewBox=${`${b.x} 0 ${b.w} ${luft * 2}`} style=${`height:${luft * 2 * b.k}px`} dangerouslySetInnerHTML=${{ __html: l.bild }}></svg>`)}</div>`}${regler && regler(`left:calc(50% - ${189 * b.k}px);width:${378 * b.k}px;height:${Math.min(b.h, 272 + zu) * b.k}px`)}</div>`;
}

// Solarertrag über den Tag: links von jetzt gemessen, rechts erwartet. k = { ist: [[Stunde, Watt]], soll: [[Stunde, Watt]] }
function Kurve({ k, t }) {
  const max = Math.max(500, ...k.ist.map((p) => p[1]), ...k.soll.map((p) => p[1])), y = (w) => 449 - w / max * 40, X = (h) => xZeit(h).toFixed(1);
  const roh = k.ist.filter((p) => p[0] <= t), ist = roh.length && t - roh.at(-1)[0] < 0.6 ? [...roh, [t, roh.at(-1)[1]]] : roh, soll = [ist.length ? [t, ist.at(-1)[1]] : null, ...k.soll.filter((p) => p[0] > t)].filter(Boolean), weg = (l) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${y(p[1]).toFixed(1)}`).join(''), zu = (l) => (l.length > 1 ? `${weg(l)}L${X(l.at(-1)[0])} 449L${X(l[0][0])} 449Z` : '');
  return html`<g><path d=${zu(soll)} fill="#F0B429" opacity=".18" /><path d=${zu(ist)} fill="#F0B429" opacity=".85" /><path d=${weg(soll)} fill="none" stroke="#D9950F" stroke-width="1.8" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round" /></g>`;
}
