// Sonnenhöhe in Grad für Zeitpunkt und Ort, auf etwa ein Zehntel Grad genau.
const R = Math.PI / 180;
export function sonnenhoehe(ms, breite, laenge) {
  const d = ms / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dek = Math.asin(Math.sin(e) * Math.sin(l));
  const stunde = (18.697374558 + 24.06570982441908 * d) * 15 * R + laenge * R - ra;
  return Math.asin(Math.sin(breite * R) * Math.sin(dek) + Math.cos(breite * R) * Math.cos(dek) * Math.cos(stunde)) / R;
}
