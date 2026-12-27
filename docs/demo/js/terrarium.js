import { useState } from '../lib/preact-htm.js';
import { html, LOCALE, komma } from './sprache.js';
import { useStand, anfrage, melden } from './kern.js';
import { Uhr } from './teile.js';

export const mitTerrarium = (s) => Boolean(s.terrarium) && !s.config.terrarium.aus;
const grad = (w) => (w == null ? '–' : `${komma(w.toFixed(1))}°`);
const minuten = (u) => (u ? Number(u.split(':')[0]) * 60 + Number(u.split(':')[1]) : null);
const jetztMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const ALT = 600; // Sekunden ohne neuen Stand, dann gilt Terrarion als still

export function zeile(l) {
  if (l.an == null) return 'Schalter nicht erreichbar';
  if (l.modus !== 'auto') return `von Hand ${l.modus === 'on' ? 'an' : 'aus'}${l.handBis ? ` bis ${l.handBis}` : ', dauerhaft'}`;
  if (l.quelle === 'heat') return 'Hitzepause';
  if (l.quelle === 'overheat') return 'Hitzeschutz';
  if (l.quelle === 'cooldown') return l.kuehltBis ? `kühlt ab bis ${l.kuehltBis}` : 'kühlt ab';
  if (l.an && l.bis) return `an bis ${l.bis}`;
  return l.naechste.replace('an um', 'ab').replace(/ab 0(\d)/, 'ab $1') || (l.an ? 'an' : 'aus');
}

export function saetze(t, alt) {
  if (alt) return ['Terrarion meldet sich nicht.', t.stand ? `Die Werte sind von ${new Date(t.stand * 1000).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}.` : 'Die Werte sind alt.'];
  const fehler = t.alarme.find((a) => a.stufe === 'err');
  if (fehler) return ['Im Terrarium stimmt etwas nicht.', fehler.text];
  const pause = t.lampen.filter((l) => l.quelle === 'heat' && l.modus === 'auto');
  if (t.lampen.some((l) => l.quelle === 'overheat')) return ['Hitzeschutz ist aktiv.', 'Es ist viel zu heiß.'];
  if (pause.length) return [pause.length === 1 ? `${pause[0].name} pausiert.` : 'Die Lampen pausieren.', 'Es ist gerade zu heiß.'];
  const an = t.lampen.filter((l) => l.an);
  if (an.length) {
    const ende = an.filter((l) => l.modus === 'auto' && l.bis).map((l) => l.bis).sort((a, b) => minuten(a) - minuten(b)).at(-1);
    return [t.sonne != null && t.sonne >= 30 ? 'Der Sonnenplatz ist warm.' : 'Der Sonnenplatz wärmt auf.', ende ? `Licht noch bis ${ende}.` : an.length === 1 ? 'Eine Lampe ist an.' : `${an.length} Lampen sind an.`];
  }
  if (t.phase === 'ruhe') return ['Im Terrarium ist Winterruhe.', 'Die Lampen bleiben aus.'];
  const jetzt = jetztMin(), starts = t.lampen.map((l) => l.von).filter(Boolean).sort((a, b) => minuten(a) - minuten(b));
  const morgen = t.lampen.map((l) => /morgen an um (\d{1,2}:\d\d)/.exec(l.naechste)?.[1]).filter(Boolean).sort((a, b) => minuten(a) - minuten(b));
  const wieder = (starts.find((u) => minuten(u) > jetzt) || morgen[0] || '').replace(/^0/, '');
  return [jetzt < 420 || jetzt >= 1140 ? 'Im Terrarium ist Nacht.' : 'Die Lampen sind aus.', wieder ? `Licht wieder ab ${wieder}.` : 'Heute ist kein Licht mehr geplant.'];
}

// Glaskasten mit Tiefe: rechts der Sonnenplatz auf Schiefer, links die kühle Seite mit Korkhöhle.
const RUECK = [['#B98B63', 'M48 92H342V228H48Z'], ['#AB7A54', 'M48 142C82 132 104 150 140 143S204 128 238 139 306 150 342 136V228H48Z'], ['#9A6A47', 'M48 176C90 166 122 184 160 175S236 162 270 173 318 180 342 171V228H48Z'], ['#86593B', 'M48 204C86 196 130 210 176 203S262 196 342 206V228H48Z']];
const halm = (x, y, l, n) => Array.from({ length: n }, (_, i) => { const w = (i - (n - 1) / 2) * 0.2; return `M${x + i * 1.4 - n * 0.7} ${y}q${(w * l * 0.25).toFixed(1)} ${(-l * 0.6).toFixed(1)} ${(w * l).toFixed(1)} ${(-l * (1 - Math.abs(w) * 0.45)).toFixed(1)}`; }).join('');
const blatt = (x, y, w, l) => { const a = w * Math.PI / 180, nx = Math.cos(a) * 3.6, ny = Math.sin(a) * 3.6, mx = x + Math.sin(a) * l * 0.4, my = y - Math.cos(a) * l * 0.4; return `M${x} ${y}L${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)}L${(x + Math.sin(a) * l).toFixed(1)} ${(y - Math.cos(a) * l).toFixed(1)}L${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)}Z`; };
function Szene({ t, nacht }) {
  const n = Math.min(t.lampen.length, 6), lampen = t.lampen.slice(0, n).map((l, i) => { const x = n === 1 ? 270 : 296 - (n - 1 - i) * Math.min(60, 200 / (n - 1)); return { ...l, x, ziel: x - 6, b: l.art === 'mh' ? 35 : 40, st: l.art === 'mh' ? 0.68 : 0.42 }; });
  const an = lampen.filter((l) => l.an), dunkel = an.length ? 0.42 * (1 - Math.min(1, 0.25 + an.length * 0.25)) : nacht ? 0.66 : 0.42, strich = nacht ? '#F1F4F7' : '#10161C';
  return html`<svg class="terrabild" viewBox="0 0 390 300" role="img" aria-label=${`Sonnenplatz ${grad(t.sonne)}, kühle Seite ${grad(t.kuehl)}`}>
    <defs><linearGradient id="tk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9B8" stop-opacity=".85" /><stop offset="1" stop-color="#FFD98C" stop-opacity=".12" /></linearGradient>
      <radialGradient id="tg"><stop offset="0" stop-color="#FFF3D2" stop-opacity=".95" /><stop offset="1" stop-color="#FFD98C" stop-opacity="0" /></radialGradient>
      <linearGradient id="ts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#C29A6C" /><stop offset=".75" stop-color="#E3BC86" /><stop offset="1" stop-color="#D8AE78" /></linearGradient>
      <linearGradient id="ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9A7350" /><stop offset="1" stop-color="#5E422C" /></linearGradient>
      <clipPath id="tc"><path d="M20 70H370V290H20Z" /></clipPath><filter id="tw" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5" /></filter></defs>
    <ellipse cx="195" cy="291" rx="186" ry="7" fill="#0B141D" opacity=".34" filter="url(#tw)" />
    <g clip-path="url(#tc)">
      ${RUECK.map(([f, d]) => html`<path d=${d} fill=${f} />`)}
      <path d="M48 118C110 110 160 124 214 115S306 112 342 120M48 158C98 150 142 166 192 157S292 152 342 158M48 191C104 183 150 198 206 189S300 188 342 192" fill="none" stroke="#6E452B" stroke-width=".8" opacity=".35" />
      <path d="M20 70L48 92V228L20 290Z" fill="#7E5639" /><path d="M370 70L342 92V228L370 290Z" fill="#A87A55" />
      <path d="M48 224C110 217 170 227 230 221S310 220 342 224L370 272V290H20V272Z" fill="url(#ts)" /><path d="M20 271C90 265 150 276 220 269S330 267 370 271V290H20Z" fill="#B98F61" />
      <path d=${halm(66, 230, 40, 9) + halm(330, 229, 30, 7)} fill="none" stroke="#A88A4E" stroke-width="1.1" stroke-linecap="round" />
      <ellipse cx="112" cy="257" rx="58" ry="6" fill="#3A2716" opacity=".42" filter="url(#tw)" />
      <path d="M66 256C64 222 84 205 112 205S162 222 160 256Z" fill="url(#ta)" /><path d="M160 256C162 222 146 205 112 205C134 200 168 206 176 246Z" fill="#6F4F36" /><path d="M80 256C80 233 93 220 113 220S146 233 146 256Z" fill="#22160E" />
      <path d="M71 240C74 222 88 211 104 209M69 250C70 240 71 234 74 229M152 236C150 226 143 217 134 213" fill="none" stroke="#C09A72" stroke-width="1" opacity=".5" />
      <ellipse cx="274" cy="256" rx="76" ry="7" fill="#3A2716" opacity=".45" filter="url(#tw)" />
      <path d="M206 238L338 236L346 246L340 258H204L198 248Z" fill="#59626A" /><path d="M206 238L338 236L346 246H198Z" fill="#7F8990" /><path d="M224 220L322 217L332 227L326 238H222L216 229Z" fill="#646E76" /><path d="M224 220L322 217L332 227L216 229Z" fill="#98A2A8" />
      <path d="M150 262C176 246 196 226 216 206C228 194 240 184 250 164L256 167C250 186 240 198 228 210C208 232 186 254 164 268Z" fill="#8A6A4C" /><path d="M212 211C206 198 206 188 198 172L203 170C211 184 214 194 219 204Z" fill="#7A5C41" />
      <path d="M160 262C186 244 204 226 222 206C234 194 244 184 252 166" fill="none" stroke="#C4A37E" stroke-width="1.2" opacity=".7" />
      ${[-66, -40, -16, 12, 36, 62].map((w, i) => html`<path d=${blatt(190, 270, w, [20, 27, 32, 32, 26, 19][i])} fill=${i % 2 ? '#6B806A' : '#8CA087'} />`)}
      <path d="M20 70H370V290H20Z" fill=${nacht && !an.length ? '#0B1A2C' : '#2A1C12'} opacity=${dunkel} />
      ${an.map((l) => html`<g opacity=${l.st}><path d=${`M${l.x - 9} 104H${l.x + 9}L${l.ziel + l.b} 240H${l.ziel - l.b}Z`} fill="url(#tk)" style="mix-blend-mode:screen" /><ellipse cx=${l.ziel} cy="228" rx=${l.b + 8} ry="14" fill="url(#tg)" /></g>`)}
      <path d="M20 70H370L342 92H48Z" fill="#1E262D" /><path d="M34 81H356M27 75.500H363M41 86.500H349" stroke="#55616B" stroke-width=".7" opacity=".7" />
      ${lampen.map((l) => html`<g key=${l.id}><path d=${`M${l.x} 80V93`} stroke="#0E1419" stroke-width="2.500" /><path d=${`M${l.x - 5} 91H${l.x + 5}L${l.x + 12} 105H${l.x - 12}Z`} fill="#2B343C" /><path d=${`M${l.x - 5} 91H${l.x - 1}L${l.x - 5} 105H${l.x - 12}Z`} fill="#4A565F" />
        <ellipse cx=${l.x} cy="105" rx="12" ry="2.600" fill=${l.an ? '#FFF6DE' : '#141A20'} />${l.an && html`<circle cx=${l.x} cy="107" r="22" fill="url(#tg)" opacity=".8" />`}</g>`)}
    </g>
    <path d="M20 70L48 92V228M370 70L342 92V228" fill="none" stroke="#fff" stroke-width=".7" opacity=".22" />
    <path d="M52 70H104L60 290H20V230Z" fill="#fff" opacity=${nacht ? 0.03 : 0.09} /><path d="M116 70H128L84 290H72Z" fill="#fff" opacity=${nacht ? 0.025 : 0.07} />
    <path d="M20 70H370V290H20Z" fill="none" stroke=${nacht ? '#05090D' : '#20282F'} stroke-width="4" /><path d="M195 72V288" stroke="#fff" stroke-width=".8" opacity=${nacht ? 0.12 : 0.35} />
    <path d="M300 66V46M52 66V46" stroke=${strich} />
    <g fill=${strich}><text x="370" y="36" text-anchor="end" font-size="15">Sonnenplatz <tspan font-size="30" font-weight="500" letter-spacing="-1" dx="3">${grad(t.sonne)}</tspan></text><text x="20" y="36" font-size="15">Kühl <tspan font-weight="600">${grad(t.kuehl)}</tspan></text></g>
  </svg>`;
}

// Tagesverlauf am Sonnenplatz: gefüllt gemessen, gestrichelt die Vorhersage von Terrarion.
function Kurve({ t }) {
  if (t.tagAb == null || (t.verlauf.length < 2 && t.vorhersage.length < 2)) return null;
  const von = t.tagAb + 6 * 3600, bis = t.tagAb + 22 * 3600, im = (r) => r.filter(([ts]) => ts >= von && ts <= bis);
  const ist = im(t.verlauf), soll = im(t.vorhersage).filter(([ts]) => !ist.length || ts >= ist.at(-1)[0]);
  if (ist.length && soll.length) soll.unshift(ist.at(-1));
  const werte = [...ist, ...soll].map((p) => p[1]), min = Math.min(16, ...werte), max = Math.max((t.grenze ?? 40) + 3, ...werte);
  const X = (ts) => (ts - von) / (bis - von) * 342, Y = (v) => 112 - (v - min) / (max - min) * 104;
  const linie = (r) => r.map(([ts, v], i) => `${i ? 'L' : 'M'}${X(ts).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), flaeche = (r) => `${linie(r)}L${X(r.at(-1)[0]).toFixed(1)} 112L${X(r[0][0]).toFixed(1)} 112Z`;
  const jetzt = t.stand != null && t.stand >= von && t.stand <= bis ? X(t.stand) : null;
  return html`<svg class="terrakurve" viewBox="0 0 342 136" role="img" aria-label="Temperatur am Sonnenplatz heute">
    ${ist.length > 1 && html`<path d=${flaeche(ist)} fill="var(--warm)" opacity=".28" /><path d=${linie(ist)} fill="none" stroke="var(--warm)" stroke-width="2.200" />`}
    ${soll.length > 1 && html`<path d=${flaeche(soll)} fill="var(--warm)" opacity=".1" /><path d=${linie(soll)} fill="none" stroke="var(--warm)" stroke-width="1.600" stroke-dasharray="3 4" />`}
    ${t.grenze != null && html`<path d=${`M0 ${Y(t.grenze)}H342`} stroke="var(--mu)" stroke-dasharray="2 4" /><text x="0" y=${Y(t.grenze) - 5} font-size="12.500" fill="var(--mu)">Pause ab ${Math.round(t.grenze)}°</text>`}
    <path d="M0 112H342" stroke="var(--li)" />
    ${jetzt != null && html`<path d=${`M${jetzt} 4V112`} stroke="var(--tx)" />${t.sonne != null && html`<circle cx=${jetzt} cy=${Y(Math.min(max, Math.max(min, t.sonne)))} r="4.500" fill="var(--tx)" />`}`}
    ${[6, 10, 14, 18, 22].map((h, i) => html`<text x=${X(t.tagAb + h * 3600)} y="131" text-anchor=${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} font-size="13" fill="var(--mu)">${h}</text>`)}
  </svg>`;
}

const WAHL = [['auto', 'Auto'], ['on', 'An'], ['off', 'Aus']];
export function Terrarium({ nacht }) {
  const s = useStand(), roh = s.terrarium, [gesperrt, setGesperrt] = useState({});
  if (!mitTerrarium(s)) return html`<main class="seite himmel schmal"><div class="kopf"><${Uhr} /></div><h1 class="titel">Kein Terrarium gefunden.<br />Terrarion meldet sich nicht.</h1></main>`;
  const t = { ...roh, lampen: roh.lampen.map((l) => ({ ...l, name: s.config.terrarium.namen[l.id] || l.name })) };
  const alt = t.stand == null || Date.now() / 1000 - t.stand > ALT, darf = t.verwalter !== false && !alt, [eins, zwei] = saetze(t, alt), hand = t.lampen.filter((l) => l.modus !== 'auto').length;
  // Bis Terrarion den neuen Stand meldet, steht die Wahl schon um und die Lampe ist kurz gesperrt.
  const sperren = (id, wert) => setGesperrt((g) => ({ ...g, [id]: wert }));
  const senden = async (daten, lampen, modus) => {
    for (const l of lampen) sperren(l.id, { alt: l.modus, neu: modus });
    try { await anfrage('terrarium', 'POST', daten); setTimeout(() => lampen.forEach((l) => sperren(l.id, null)), 6000); }
    catch (e) { lampen.forEach((l) => sperren(l.id, null)); melden(e.message); }
  };
  const zeilen = [...t.alarme.filter((a) => a.stufe !== 'err' && !a.text.startsWith('Zu warm')).map((a) => [a.text, '']), ...t.hinweise.map((h) => { const i = h.indexOf(': '); return i > 0 ? [h.slice(0, i), h.slice(i + 2)] : [h, '']; }),
    t.feuchte != null && ['Feuchte', `${Math.round(t.feuchte)} %`], t.hoechst != null && ['Höchstwert heute', grad(t.hoechst)], t.winterIn > 0 && t.winterIn <= 60 && ['Winterruhe', t.winterIn === 1 ? 'ab morgen' : `in ${t.winterIn} Tagen`]].filter(Boolean);
  return html`<main class="seite teilung terra">
    <div class="links terraraum"><div class="kopf"><${Uhr} /></div><h1 class="titel">${eins}<br />${zwei}</h1><${Szene} t=${t} nacht=${nacht} /></div>
    <div class="rechts"><section class="innen">
      <${Kurve} t=${t} />
      ${t.lampen.map((l) => { const p = gesperrt[l.id], laeuft = p && p.alt === l.modus && p.neu !== l.modus, gewaehlt = laeuft ? p.neu : l.modus;
        return html`<div class="zeile" key=${l.id}><span class="name">${l.name}<small>${zeile(l)}</small></span><span class="stufen" role="group" aria-label=${l.name}>${WAHL.map(([m, wort]) => html`<button key=${m} aria-pressed=${gewaehlt === m ? 'true' : 'false'} disabled=${!darf || laeuft} onClick=${() => m !== l.modus && senden({ aktion: 'modus', lampe: l.id, modus: m }, [l], m)}>${wort}</button>`)}</span></div>`; })}
      ${hand > 0 && darf && html`<div class="zeile"><span class="name" style="font-weight:400;font-size:15px">${hand === 1 ? 'Eine Lampe steht auf Hand' : `${hand} Lampen stehen auf Hand`}</span><button class="taste-text" onClick=${() => senden({ aktion: 'alle_auto' }, t.lampen.filter((l) => l.modus !== 'auto'), 'auto')}>Alle auf Auto</button></div>`}
      ${zeilen.map(([a, b]) => html`<div class="zeile" key=${a}><span class="name" style="font-weight:400;font-size:15px">${a}</span><span class="wert">${b}</span></div>`)}
      ${t.verwalter === false && html`<p class="still" style="margin-top:14px">Zum Schalten braucht der Token in Dashinger Administratorrechte.</p>`}
    </section></div>
  </main>`;
}
