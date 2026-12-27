// Deutsch ist die Sprache im Quelltext, Englisch liegt in en.js. Übersetzt wird beim Zeichnen:
// jede Vorlage läuft durch `html`, so bleibt jede Ansicht wie sie ist. Eigene Namen stehen in Elementen mit data-eigen.
import { html as vorlage } from '../lib/preact-htm.js';
import EN from './en.js';

const ABLAGE = 'dashinger.sprache';
// Die Webseite gibt der Vorschau ihre Sprache in der Adresse mit.
const wahl = () => { try { return new URLSearchParams(globalThis.location?.search).get('sprache') || localStorage.getItem(ABLAGE); } catch { return null; } };
export const SPRACHE = ['de', 'en'].includes(wahl()) ? wahl() : /^de\b/i.test(globalThis.navigator?.language || 'de') ? 'de' : 'en';
export const LOCALE = SPRACHE === 'de' ? 'de-DE' : 'en-GB';
export const komma = (text) => (SPRACHE === 'de' ? text.replace('.', ',') : text);
export function spracheSetzen(s) { try { localStorage.setItem(ABLAGE, s); } catch { return; } location.reload(); }
if (globalThis.document) document.documentElement.lang = SPRACHE;

// Sätze mit Lücken: je mehr fester Text, desto früher wird geprüft.
const fest = (k) => k.replaceAll('{}', '').length;
const MUSTER = Object.keys(EN).filter((k) => k.includes('{}')).sort((a, b) => fest(b) - fest(a)).map((k) => [new RegExp('^' + k.split('{}').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]*?)') + '$'), EN[k]]);
const gemerkt = new Map();
export function englisch(text) {
  let aus = gemerkt.get(text); if (aus !== undefined) return aus;
  const [, vor, mitte, nach] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text), kern = mitte.replace(/\s+/g, ' ');
  aus = text;
  if (Object.hasOwn(EN, kern)) aus = vor + EN[kern] + nach;
  else if (/\p{L}/u.test(kern)) {
    for (const [regel, ziel] of MUSTER) { const m = regel.exec(kern); if (!m) continue; let i = 0; aus = vor + ziel.replace(/\{(\d?)\}/g, (_, n) => englisch(m[n ? Number(n) : ++i] ?? '')) + nach; break; }
  }
  if (gemerkt.size > 4000) gemerkt.clear();
  gemerkt.set(text, aus); return aus;
}
// Für Texte, die nicht durch eine Vorlage laufen: Meldungen, Rückfragen, Fehler vom Server.
export function t(text, ...werte) {
  let i = 0; const ganz = werte.length ? text.replace(/\{\}/g, () => werte[i++]) : text;
  return SPRACHE === 'de' || typeof ganz !== 'string' ? ganz : englisch(ganz);
}

const MERKMALE = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt', 'name', 'titel', 'text', 'tun', 'leer'];
const einfach = (x) => x == null || x === false || typeof x === 'string' || typeof x === 'number';
function gehen(n) {
  if (typeof n === 'string') return englisch(n);
  if (Array.isArray(n)) return n.map(gehen);
  const p = n?.props; if (!p || typeof p !== 'object') return n;
  for (const k of MERKMALE) if (typeof p[k] === 'string') p[k] = englisch(p[k]);
  const c = p.children;
  if (p['data-eigen'] !== undefined || c === undefined) return n;
  // „Noch {} Tage“ kommt in Teilen an und wird als ein Satz übersetzt.
  if (Array.isArray(c) && c.length > 1 && c.every(einfach)) {
    const satz = c.filter((x) => x != null && x !== false).join(''), neu = englisch(satz);
    if (neu !== satz) { p.children = neu; return n; }
  }
  p.children = gehen(c);
  return n;
}
export const html = SPRACHE === 'de' ? vorlage : (teile, ...werte) => gehen(vorlage(teile, ...werte));
