// Möbel für den Grundriss, als SVG-Text in Bildpunkten (ein Rasterfeld = 14,25). w ist die nutzbare Breite.
export const FELD = 14.25;
const m = (x, y, w, h, f, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const HOLZ = '#B58E63', STEIN = '#E9E4DA', GRAU = '#8E9AA1', WEISS = '#FBFAF7';

// [Name, nötige Breite, nötige Höhe, Zeichnung]
export const MOEBEL = {
  wohn: ['Wohnzimmer', 142, 88, (w) => m(34, 26, 70, 40, '#CFC6B6', 3) + m(w - 34, 14, 26, 62, GRAU, 5) + m(w - 14, 14, 6, 62, '#77848B', 3) + m(w - 32, 17, 17, 27, '#A3AEB4', 3) + m(w - 32, 46, 17, 27, '#A3AEB4', 3) + m(54, 34, 26, 22, HOLZ, 3) + m(4, 24, 8, 44, HOLZ, 1.5) + m(6, 30, 2.5, 32, '#20282F', 1)],
  kueche: ['Küche', 100, 90, (w) => m(4, 4, w - 8, 17, STEIN) + m(4, 4, 17, 52, STEIN) + m(34, 7, 16, 11, '#3A434B', 1.5) + '<g fill="none" stroke="#9AA4AA" stroke-width=".9"><circle cx="38.5" cy="12.5" r="2.5"/><circle cx="45.5" cy="12.5" r="2.5"/></g>' + m(62, 7, 18, 10, '#BFC8CC') + `<circle cx="68" cy="58" r="16" fill="${HOLZ}"/>` + m(62, 35, 12, 6, GRAU, 3) + m(62, 75, 12, 6, GRAU, 3) + m(45, 52, 6, 12, GRAU, 3) + m(85, 52, 6, 12, GRAU, 3)],
  buero: ['Büro', 84, 80, (w) => m(w - 24, 22, 18, 52, HOLZ) + m(w - 13, 36, 3, 22, '#20282F', 1) + `<circle cx="${w - 34}" cy="48" r="8" fill="${GRAU}"/>` + m(w - 44, 43, 4, 10, '#77848B') + m(4, 26, 9, 46, STEIN, 1)],
  schlaf: ['Schlafzimmer', 112, 74, (w) => `<g transform="translate(${(w - 112) / 2} 0)">` + m(24, 5, 64, 62, HOLZ, 3) + m(26, 9, 60, 56, WEISS, 3) + m(30, 12, 24, 14, '#E3E7E9', 4) + m(58, 12, 24, 14, '#E3E7E9', 4) + m(26, 31, 60, 34, '#8FA4B4', 3) + m(26, 31, 60, 6, '#A9BAC7') + m(9, 6, 12, 12, HOLZ) + m(91, 6, 12, 12, HOLZ) + '</g>'],
  kind: ['Kinderzimmer', 82, 72, (w) => '<circle cx="30" cy="54" r="17" fill="#A9BDB0"/>' + m(w - 35, 5, 30, 60, HOLZ, 3) + m(w - 33, 8, 26, 55, WEISS, 3) + m(w - 29, 11, 18, 11, '#E3E7E9', 4) + m(w - 33, 27, 26, 36, '#D6A15C', 3) + m(5, 8, 20, 11, STEIN, 1)],
  bad: ['Bad', 62, 62, (w) => m(5, 5, w - 10, 25, WEISS, 6) + m(9, 9, w - 18, 17, '#D3E2E8', 8) + m(w - 19, 38, 14, 22, WEISS, 4) + `<ellipse cx="${w - 12}" cy="49" rx="4" ry="7" fill="#D3E2E8"/>`],
  wc: ['WC', 36, 60, (w) => m(w / 2 - 8, 4, 16, 8, WEISS) + `<ellipse cx="${w / 2}" cy="20" rx="7.5" ry="10" fill="${WEISS}"/><ellipse cx="${w / 2}" cy="20" rx="4.5" ry="6.5" fill="#D3DCE0"/>` + m(4, 40, 11, 17, WEISS, 3)]
};
const NACH_NAME = [['wc', /\bwc\b|toilette|klo\b/], ['bad', /bad|dusche/], ['schlaf', /schlaf/], ['kueche', /küche|kueche/], ['wohn', /wohn|stube/], ['buero', /büro|buero|arbeit|office/], ['kind', /kind|kind|baby|jugend/]];
export const artNachName = (name) => NACH_NAME.find(([, re]) => re.test(String(name).toLowerCase()))?.[0] || '';
export const moebelArt = (raum) => (raum.moebel === 'keine' ? '' : MOEBEL[raum.moebel] ? raum.moebel : artNachName(raum.name));
export const gefliest = (raum) => ['bad', 'wc', 'kueche'].includes(moebelArt(raum));

// Möbel oben in den Hauptteil des Raums, passend verkleinert. Zu kleine Räume bleiben leer.
export function moebel(raum, t) {
  const art = moebelArt(raum); if (!art) return '';
  const [, nw, nh, zeichne] = MOEBEL[art], B = t.b * FELD, H = t.h * FELD, k = Math.min(1.4, B / nw, H / nh);
  if (k < 0.55) return '';
  return `<g transform="translate(${t.x} ${t.y}) scale(${(k / FELD).toFixed(5)})" filter="url(#p-moebel)">${zeichne(B / k)}</g>`;
}
