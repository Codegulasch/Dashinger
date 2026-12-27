// Übersetzt Wetterlage und Prognose für Szene, Kopfzeile und den Baustein „Aussicht“. Tage rechnet der Browser in Ortszeit.
import { LOCALE } from './sprache.js';
import { s, mitSolasi, modul } from './kern.js';
import { KLAR } from './wetterbild.js';

//           Wort, Wolken, Regen, Schnee, Nebel, Zeichen
const LAGE = {
  sunny: ['sonnig', 0.05, 0, 0, 0, 'sonne'], 'clear-night': ['klar', 0.05, 0, 0, 0, 'sonne'], partlycloudy: ['heiter', 0.4, 0, 0, 0, 'heiter'], cloudy: ['bewölkt', 0.95, 0, 0, 0, 'wolke'],
  fog: ['Nebel', 0.7, 0, 0, 1, 'nebel'], rainy: ['Regen', 1, 0.6, 0, 0, 'regen'], pouring: ['starker Regen', 1, 1, 0, 0, 'regen'], snowy: ['Schnee', 0.9, 0, 0.75, 0, 'schnee'], 'snowy-rainy': ['Schneeregen', 1, 0.35, 0.4, 0, 'schnee'],
  hail: ['Hagel', 1, 0.7, 0.2, 0, 'regen'], lightning: ['Gewitter', 1, 0, 0, 0, 'gewitter'], 'lightning-rainy': ['Gewitter', 1, 0.85, 0, 0, 'gewitter'], windy: ['windig', 0.3, 0, 0, 0, 'heiter'], 'windy-variant': ['windig', 0.6, 0, 0, 0, 'wolke']
};
const FEST = ['rainy', 'pouring', 'snowy', 'snowy-rainy', 'hail', 'lightning', 'lightning-rainy', 'fog'], SCHNEE = ['snowy', 'snowy-rainy'];
export const zeichen = (art) => LAGE[art]?.[5] || 'wolke';
export const wort = (art) => LAGE[art]?.[0] || '';
export const gradRund = (n) => String(Math.round(n)).replace('-', '−').replace(/^−0$/, '0') + '°';

// Schnee bleibt liegen, solange es kalt ist und in den letzten drei Tagen Schnee fiel.
function liegt(temp, wann) {
  const l = s.wetter?.gewesen || [], schnee = l.some(([t, a], i) => SCHNEE.includes(a) && t <= wann && (l[i + 1]?.[0] ?? Infinity) > wann - 3 * 864e5);
  return !schnee || temp == null ? 0 : Math.max(0, Math.min(1, (3 - temp) / 2));
}
export function szenenWetter(zeit, jetzt) {
  const w = s.wetter; if (!w?.quelle || s.config.wetter.szene === false) return KLAR;
  let x = w.jetzt, da = zeit;
  if (zeit < jetzt - 6e4) x = { art: w.gewesen.findLast(([t]) => t <= zeit)?.[1], temp: w.jetzt?.temp, wolken: null };
  else if (zeit > jetzt + 6e4) { x = stunde(zeit) || x; if (SCHNEE.includes(x?.art) && x.temp != null && x.temp <= 1) return { ...lage(x), liegt: 1 }; da = jetzt; }
  return x?.art ? { ...lage(x), liegt: Math.max(liegt(x.temp, da), SCHNEE.includes(x.art) && x.temp != null && x.temp <= 0.5 ? 1 : 0) } : KLAR;
}
const lage = (x) => { const [, wolken, regen, schnee, nebel] = LAGE[x.art] || LAGE.cloudy; return { wolken: x.wolken != null && !FEST.includes(x.art) ? x.wolken / 100 : wolken, regen, schnee, nebel, blitz: x.art.startsWith('lightning') }; };
export const stunde = (zeit) => (s.wetter?.stunden || []).findLast((x) => x.t <= zeit && zeit - x.t < 7 * 36e5) || null;
export const kopfwetter = () => { const j = s.wetter?.jetzt; return j?.temp != null || j?.art ? { grad: j.temp != null ? gradRund(j.temp) : '', wort: wort(j.art) } : null; };

export const tagImJahr = (zeit) => { const d = new Date(zeit); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5); };
const tagKey = (t) => new Date(t).toDateString();

// Erwartete Watt je Stunde des Tages, dazu Null an beiden Enden.
export function sollKurve(tagAb) {
  const f = new Map(); for (const [t, wh] of s.wetter?.solar || []) if (tagKey(t) === tagKey(tagAb)) { const h = new Date(t).getHours(); f.set(h, (f.get(h) || 0) + wh); }
  const l = [...f].filter(([, w]) => w > 0).sort((a, b) => a[0] - b[0]);
  return l.length ? [[l[0][0], 0], ...l.map(([h, w]) => [h + 0.5, w]), [l.at(-1)[0] + 1, 0]] : [];
}
export function sollUm(kurve, t) { const i = kurve.findIndex((p) => p[0] > t); if (i <= 0) return kurve.length ? 0 : null; const [a, x] = kurve[i - 1], [b, y] = kurve[i]; return Math.round(x + (y - x) * (t - a) / (b - a)); }

export function aussicht(jetzt) {
  const w = s.wetter; if (!w) return null;
  const d = new Date(jetzt), spaet = d.getHours() >= 20, kwh = new Map(); let rest = 0;
  for (const [t, wh] of modul('energie') ? w.solar : []) { kwh.set(tagKey(t), (kwh.get(tagKey(t)) || 0) + wh / 1000); if (tagKey(t) === tagKey(jetzt)) rest += wh / 1000 * Math.max(0, Math.min(1, (new Date(t).setMinutes(0, 0, 0) + 36e5 - jetzt) / 36e5)); }
  const tage = [];
  for (let i = spaet ? 1 : 0; i < 5 && tage.length < 3; i++) {
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12), x = w.tage.find((y) => tagKey(y.t) === tagKey(t)), e = kwh.get(tagKey(t));
    if (x || e != null) tage.push({ name: i === 0 ? 'Heute' : i === 1 ? 'Morgen' : t.toLocaleDateString(LOCALE, { weekday: 'long' }), art: x?.art, min: x?.min, max: x?.temp, kwh: e ?? null });
  }
  return tage.length ? { tage, rest: !spaet && kwh.has(tagKey(jetzt)) ? rest : null } : null;
}
