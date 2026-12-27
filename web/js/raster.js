// Grundriss eines Geschosses: 24 Spalten, quadratische Felder, beliebig viele Zeilen. Gemeinsam für Server und Oberfläche.
// Ein Raum ist ein Rechteck (x, y, b, h), dazu bei Bedarf angebaute Rechtecke (anbauten) für L-Formen und Ecken.
export const SPALTEN = 24, MAX_ZEILEN = 240, MAX_RAUM_H = 80, MIN_B = 2, MIN_H = 2, MAX_ANBAUTEN = 6;

export const ueberlappt = (a, b) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
// Teilen sich eine Kante (nur eine Ecke reicht nicht).
export const beruehrt = (a, b) => ((a.x + a.b === b.x || b.x + b.b === a.x) && a.y < b.y + b.h && b.y < a.y + a.h)
  || ((a.y + a.h === b.y || b.y + b.h === a.y) && a.x < b.x + b.b && b.x < a.x + a.b);
export const passt = (r) => [r.x, r.y, r.b, r.h].every(Number.isInteger)
  && r.b >= MIN_B && r.h >= MIN_H && r.x >= 0 && r.x + r.b <= SPALTEN && r.y >= 0 && r.y + r.h <= MAX_ZEILEN && r.h <= MAX_RAUM_H;
export const rechtecke = (r) => [{ x: r.x, y: r.y, b: r.b, h: r.h }, ...(r.anbauten || [])];
export const zusammen = (teile) => {
  const offen = teile.slice(1), da = [teile[0]];
  for (let i = 0; i < da.length; i++) for (let k = offen.length - 1; k >= 0; k--) if (beruehrt(da[i], offen[k])) da.push(...offen.splice(k, 1));
  return !offen.length;
};
// Was an diesem Raum nicht geht, sonst null.
export function mangel(raeume, raum) {
  const teile = rechtecke(raum);
  if (!teile.every(passt)) return 'raster';
  if (teile.some((a, i) => teile.slice(i + 1).some((b) => ueberlappt(a, b)))) return 'doppelt';
  if (!zusammen(teile)) return 'getrennt';
  return raeume.some((x) => x.id !== raum.id && rechtecke(x).some((a) => teile.some((b) => ueberlappt(a, b)))) ? 'belegt' : null;
}
export const zeilen = (raeume) => Math.max(0, ...raeume.flatMap((r) => rechtecke(r).map((t) => t.y + t.h)));
export const verschieben = (raum, dx, dy) => ({ ...raum, x: raum.x + dx, y: raum.y + dy, anbauten: (raum.anbauten || []).map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })) });

// Teil `i` bekommt die Lage `ziel`. Verschiebt sich nur der Hauptteil, wandert der ganze Raum mit.
export function geaendert(raum, i, ziel) {
  const alt = rechtecke(raum)[i], neu = { ...alt, ...ziel };
  if (i === 0 && neu.b === alt.b && neu.h === alt.h) return verschieben(raum, neu.x - alt.x, neu.y - alt.y);
  if (i === 0) return { ...raum, ...neu };
  return { ...raum, anbauten: raum.anbauten.map((t, k) => (k === i - 1 ? neu : t)) };
}
export const versuchen = (raeume, raum, i, ziel) => { const neu = geaendert(raum, i, ziel); return mangel(raeume, neu) ? null : neu; };

// Räume in Dreierreihen, für den Vorschlag aus Home Assistant
export const lage = (i) => ({ x: (i % 3) * 8, y: Math.floor(i / 3) * 8, b: 8, h: 8 });
// Erster freier Platz von oben links.
export function freierPlatz(raeume, b = 8, h = 8) {
  for (let y = 0; y + h <= MAX_ZEILEN; y++) for (let x = 0; x + b <= SPALTEN; x++) if (!mangel(raeume, { id: '', x, y, b, h })) return { x, y, b, h };
  return null;
}
// Ganzer Raum samt Anbauten auf den ersten freien Platz (für den Wechsel des Geschosses).
export function freieLage(raeume, raum) {
  if (!mangel(raeume, raum)) return raum;
  const teile = rechtecke(raum), x0 = Math.min(...teile.map((t) => t.x)), y0 = Math.min(...teile.map((t) => t.y)), breit = Math.max(...teile.map((t) => t.x + t.b)) - x0;
  for (let y = 0; y < MAX_ZEILEN; y++) for (let x = 0; x + breit <= SPALTEN; x++) { const neu = verschieben(raum, x - x0, y - y0); if (!mangel(raeume, neu)) return neu; }
  return null;
}
// Platz für einen Anbau: ein kleines Rechteck, das an den Raum grenzt (erst rechts, dann unten, links, oben).
export function anbauPlatz(raeume, raum) {
  if ((raum.anbauten || []).length >= MAX_ANBAUTEN) return null;
  for (const g of [4, MIN_B]) for (const t of rechtecke(raum)) for (const k of [{ x: t.x + t.b, y: t.y }, { x: t.x, y: t.y + t.h }, { x: t.x - g, y: t.y }, { x: t.x, y: t.y - g }, { x: t.x + t.b, y: t.y + t.h - g }, { x: t.x + t.b - g, y: t.y + t.h }]) {
    const teil = { ...k, b: g, h: g };
    if (!mangel(raeume, { ...raum, anbauten: [...(raum.anbauten || []), teil] })) return teil;
  }
  return null;
}

// Wände: überall, wo zwei Felder verschiedenen Räumen (oder keinem) gehören. Gleiche Strecken werden zusammengefasst.
export function waende(raeume) {
  const hoch = zeilen(raeume), feld = Array.from({ length: hoch }, () => Array(SPALTEN).fill(null));
  for (const r of raeume) for (const t of rechtecke(r)) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.b; x++) if (feld[y]) feld[y][x] = r.id;
  const von = (x, y) => feld[y]?.[x] ?? null, aus = [];
  const laufen = (quer, linien, laenge, paar) => {
    for (let l = 0; l <= linien; l++) {
      let lauf = null;
      for (let i = 0; i <= laenge; i++) {
        const [a, b] = i < laenge ? paar(l, i) : [null, null];
        if (lauf && lauf.a === a && lauf.b === b) { lauf.bis = i + 1; continue; }
        if (lauf) aus.push(lauf);
        lauf = a !== b ? { quer, l, von: i, bis: i + 1, a, b } : null;
      }
    }
  };
  // quer: waagrechte Wand auf Höhe l, a liegt darüber, b darunter. Sonst senkrecht auf Spalte l, a links, b rechts.
  laufen(true, hoch, SPALTEN, (y, x) => [von(x, y - 1), von(x, y)]);
  laufen(false, SPALTEN, hoch, (x, y) => [von(x - 1, y), von(x, y)]);
  return aus;
}
// Die Wandstrecken eines Raums auf einer Seite (o, r, u, l), Außenwände zuerst, lange vor kurzen.
export function seite(liste, id, s) {
  const quer = s === 'o' || s === 'u', innen = s === 'o' || s === 'l' ? 'b' : 'a', aussen = innen === 'a' ? 'b' : 'a';
  return liste.filter((w) => w.quer === quer && w[innen] === id).sort((x, y) => (x[aussen] === null ? 0 : 1) - (y[aussen] === null ? 0 : 1) || (y.bis - y.von) - (x.bis - x.von));
}
// Fensterseite: die eingestellte, sonst die erste mit Außenwand.
export const fensterSeite = (liste, raum) => (raum.seite && seite(liste, raum.id, raum.seite).length ? raum.seite
  : ['o', 'u', 'l', 'r'].find((s) => { const w = seite(liste, raum.id, s)[0]; return w && (s === 'o' || s === 'l' ? w.a : w.b) === null; }) || 'o');

// ---------- ältere Aufbauten ----------
// 0.2.0: Reihen mit Breiten, verteilt auf 12 Spalten, zwei Zeilen hoch.
export function ausReihen(reihen) {
  const raeume = [];
  reihen.forEach((reihe, z) => {
    const breiten = reihe.map((r) => Math.max(1, Number(r.breite) || 5)), summe = breiten.reduce((a, b) => a + b, 0);
    const teil = breiten.map((b) => Math.max(2, Math.floor(b / summe * 12)));
    let rest = 12 - teil.reduce((a, b) => a + b, 0);
    const bruch = breiten.map((b, i) => [b / summe * 12 - Math.floor(b / summe * 12), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; rest > 0; k++, rest--) teil[bruch[k % bruch.length][1]]++;
    while (rest < 0) { const i = teil.indexOf(Math.max(...teil)); teil[i]--; rest++; }
    let x = 0;
    reihe.forEach((r, i) => { const { breite, ...ohne } = r; raeume.push({ ...ohne, x, y: z * 2, b: teil[i], h: 2 }); x += teil[i]; });
  });
  return raeume;
}
const zahl = (w, mal) => (Number.isFinite(Number(w)) ? Number(w) * mal : w);
const objekt = (x) => x && typeof x === 'object';
// Ohne „spalten“ stammt ein Geschoss aus 0.2 oder 0.3 (12 Spalten, flache Zeilen) und wird auf das feine Raster gebracht.
export const umrechnen = (haus) => (Array.isArray(haus) ? haus : []).map((g) => {
  if (!objekt(g) || g.spalten === SPALTEN) return g;
  const { reihen, ...rest } = g;
  let raeume = g.raeume;
  if (!raeume && Array.isArray(reihen) && reihen.every((r) => Array.isArray(r) && r.every(objekt))) raeume = ausReihen(reihen);
  if (!Array.isArray(raeume) || !raeume.every(objekt)) return g;
  return { ...rest, spalten: SPALTEN, raeume: raeume.map((r) => ({ ...r, x: zahl(r.x, 2), y: zahl(r.y, 4), b: zahl(r.b, 2), h: zahl(r.h, 4) })) };
});
