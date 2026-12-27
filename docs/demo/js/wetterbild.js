// Jahreszeit und Wetter für die Szene, als SVG-Text. Nur Zahlen und eigene Farben.
import { mix } from './haus.js';
const grenze = (n) => Math.max(0, Math.min(1, n));
export const KLAR = { wolken: 0, regen: 0, schnee: 0, nebel: 0, liegt: 0 };

// Tag im Jahr, Laub (0 kahl, 1 voll), Kronenfarben, Wiese oben und unten, Büsche, Blüte, Laub am Boden
const JAHR = [
  [15, 0, ['#8C7A64', '#9C8A72', '#AD9B82'], ['#B9BCA2', '#97997C'], ['#6E7A62', '#8A9478'], 0, 0],
  [75, 0.12, ['#8FA878', '#A5BC88', '#BBCF9C'], ['#B6C09E', '#93A279'], ['#6F8467', '#8EA27F'], 0, 0],
  [108, 0.72, ['#86AA6E', '#9DBE80', '#B8D398'], ['#AFC596', '#83A56F'], ['#66895F', '#88A97A'], 1, 0],
  [140, 1, ['#64905F', '#7BA672', '#98BE8A'], ['#A8C295', '#7BA06C'], ['#5C8059', '#7DA074'], 0, 0],
  [200, 1, ['#527A5A', '#68906B', '#84A881'], ['#AEBD98', '#839B72'], ['#567660', '#78987A'], 0, 0],
  [255, 1, ['#6B7F52', '#849562', '#A3AE78'], ['#B3BA94', '#8A9A70'], ['#5F775A', '#7F9672'], 0, 0],
  [288, 0.95, ['#A8622F', '#C98238', '#DDA24C'], ['#B5B38C', '#8F926A'], ['#7C6F48', '#9C8A58'], 0, 0.55],
  [315, 0.4, ['#8E5230', '#A96A38', '#C08748'], ['#B3AF8D', '#908E6C'], ['#75694C', '#938360'], 0, 1],
  [340, 0, ['#8C7A64', '#9C8A72', '#AD9B82'], ['#B7B79B', '#959575'], ['#6E7560', '#8A8F74'], 0, 0.3]
];
export function jahreszeit(tag) {
  const l = [[JAHR.at(-1)[0] - 365, ...JAHR.at(-1).slice(1)], ...JAHR, [JAHR[0][0] + 365, ...JAHR[0].slice(1)]], i = l.findIndex((x) => tag < x[0]), a = l[i - 1], b = l[i], k = (tag - a[0]) / (b[0] - a[0]);
  const z = (n) => a[n] + (b[n] - a[n]) * k, f = (n) => a[n].map((x, m) => mix(x, b[n][m], k));
  return { laub: z(1), krone: f(2), wiese: f(3), busch: f(4), bluete: grenze(z(5) * 1.4 - 0.4), fall: z(6) };
}

// Wolken dämpfen Himmel und Sonne.
export function sichtbar(f, w) {
  const g = grenze(w.wolken * 0.85 + w.nebel * 0.4), L = f.L, grau = (n, t) => mix(n, t, L), nass = grenze(w.regen + w.schnee * 0.2);
  return { ...f, oben: mix(f.oben, grau('#101820', mix('#A9B8C2', '#8C9BA7', nass)), g), unten: mix(f.unten, grau('#222D38', mix('#DDE4E7', '#C3CDD3', nass)), g), schein: f.schein * grenze(1.15 - w.wolken * 1.25) * (1 - w.nebel * 0.7) };
}

const zufall = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
export function wolken(w, L, b) {
  if (w.wolken < 0.05) return '';
  const c = (n, t) => mix(n, t, L), dunkel = grenze(w.regen * 0.9 + w.wolken * 0.25 + (w.blitz ? 0.6 : 0)), licht = c('#33414E', mix('#FFFFFF', '#CBD4DA', dunkel)), schatten = c('#1B2630', mix('#CBD6DD', '#8796A2', dunkel)), z = zufall(41), n = Math.round(2 + w.wolken * 9);
  let decke = '';
  if (w.wolken > 0.6) for (let i = 0; i < 9; i++) decke += `<ellipse cx="${(b.x + (i + 0.2 + z() * 0.6) / 9 * b.w).toFixed(0)}" cy="${(126 + z() * 34).toFixed(0)}" rx="${(60 + z() * 40).toFixed(0)}" ry="${(18 + z() * 12).toFixed(0)}" fill="${i % 2 ? licht : schatten}" opacity=".5"/>`;
  const eine = (x, y, k, d) => { let m = ''; const l = 5 + Math.floor(z() * 3); for (let i = 0; i < l; i++) { const q = (i + 0.5) / l, r = 7 + Math.sin(q * Math.PI) * 13 * (0.75 + z() * 0.5); m += `<circle cx="${(-44 + q * 88).toFixed(1)}" cy="${(-r * 0.55).toFixed(1)}" r="${r.toFixed(1)}"/>`; } return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})" opacity="${d.toFixed(2)}"><g fill="url(#w-wolke)" filter="url(#w-weich)"><path d="M-48 2Q-50 -8 -38 -8H38Q50 -8 48 2Q0 7 -48 2Z"/>${m}</g></g>`; };
  let nah = ''; for (let i = 0; i < n; i++) { const q = (i * 0.618 + 0.13) % 1, tief = z(); nah += eine(b.x + (q * 1.16 - 0.08) * b.w, 168 + tief * 58 - (b.h > 460 ? z() * (b.h - 460) * 0.5 : 0), 1.15 - tief * 0.6, 0.62 + 0.3 * w.wolken); }
  return `<defs><linearGradient id="w-wolke" gradientUnits="userSpaceOnUse" x1="0" y1="-32" x2="0" y2="6"><stop offset="0" stop-color="${licht}"/><stop offset="1" stop-color="${schatten}"/></linearGradient><filter id="w-weich" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.500"/></filter><filter id="w-decke" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="12"/></filter></defs><g filter="url(#w-decke)">${decke}</g>${nah}${w.blitz ? `<path d="M${(b.x + b.w * 0.7).toFixed(1)} 200l-5 13 6 3 -7 17 4 2 -6 19M${(b.x + b.w * 0.7 + 1).toFixed(1)} 216l7 9 -1 8" fill="none" stroke="${c('#DCE6F2', '#FFFFFF')}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>` : ''}`;
}
// Je Ebene zweimal dasselbe Bild übereinander, damit die Bewegung ohne Sprung durchläuft.
export function niederschlag(w, L, b) {
  const z = zufall(97), hoehe = 317 - b.y, aus = [], doppelt = (art, m) => aus.push({ art, bild: `${m}<g transform="translate(0 ${hoehe.toFixed(1)})">${m}</g>` }), dicht = b.w / 402 * Math.max(1, hoehe / 320);
  if (w.regen > 0.03) for (const [art, lang, dick, d, n] of [['r1', 9, 0.7, 0.42, 170], ['r2', 15, 1, 0.55, 90]]) { let p = ''; for (let i = 0; i < w.regen * n * dicht; i++) p += `M${(b.x + z() * (b.w + 40)).toFixed(1)} ${(z() * hoehe).toFixed(1)}l${(-lang * 0.2).toFixed(1)} ${lang}`; doppelt(art, `<path d="${p}" fill="none" stroke="${mix('#7F93A5', '#F4F9FC', L)}" stroke-width="${dick}" stroke-linecap="round" opacity="${d}"/>`); }
  if (w.schnee > 0.03) for (const [art, r, d, n] of [['f1', 0.7, 0.75, 150], ['f2', 1.3, 0.92, 60]]) { let p = ''; for (let i = 0; i < w.schnee * n * dicht; i++) p += `<circle cx="${(b.x + z() * b.w).toFixed(1)}" cy="${(z() * hoehe).toFixed(1)}" r="${(r * (1 + z() * 0.7)).toFixed(1)}"/>`; doppelt(art, `<g fill="${mix('#C5D2DD', '#FFFFFF', L)}" opacity="${d}">${p}</g>`); }
  return aus;
}
export function nebel(w, L, b) {
  if (w.nebel < 0.05) return '';
  const f = mix('#3A4753', '#EEF2F4', L), z = zufall(7); let s = ''; for (let i = 0; i < 10; i++) s += `<ellipse cx="${(b.x + z() * b.w).toFixed(0)}" cy="${(234 + i * 8.5).toFixed(0)}" rx="${(110 + z() * 90).toFixed(0)}" ry="${(9 + z() * 9).toFixed(0)}" fill="${f}" opacity="${(0.55 * w.nebel).toFixed(2)}"/>`;
  return `<defs><filter id="w-dunst" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="8"/></filter></defs><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${317 - b.y}" fill="${f}" opacity="${(0.26 * w.nebel).toFixed(2)}"/><g filter="url(#w-dunst)">${s}</g>`;
}
