// Stockwerke und Außenbereiche: Reihenfolge von oben nach unten, Zuordnung eines Raums. Gemeinsam für Server und Oberfläche.
import { SPALTEN, freieLage, lage } from './raster.js';

export const MAX_GESCHOSSE = 8;
export const STANDARD = ['Dachgeschoss', 'Obergeschoss', 'Erdgeschoss', 'Keller', 'Außenbereich'];
export const AUSSENBEREICH = 'Außenbereich';
const DRAUSSEN = /(^|[^a-zäöüß])(garten|vorgarten|terrasse|balkon|einfahrt|hof|außen|aussen|carport|veranda)/i;
export const klingtDraussen = (name) => DRAUSSEN.test(String(name));
const rang = (g) => (g.aussen ? 9 : /dach|speicher|spitzboden/i.test(g.name) ? 0 : /ober|^og\b|1\. ?stock/i.test(g.name) ? 1 : /keller|unter|^ug\b|^kg\b/i.test(g.name) ? 3 : 2);
export const neuesGeschoss = (id, name, raeume = []) => ({ id, name, ...(name === AUSSENBEREICH && { aussen: true }), spalten: SPALTEN, raeume });
// Neue Stockwerke kommen an ihren Platz: oben das Dach, unten der Keller, ganz am Ende draußen.
export function einsortieren(haus, neu) {
  const i = haus.findIndex((g) => rang(g) > rang(neu));
  haus.splice(i < 0 ? haus.length : i, 0, neu);
  return haus;
}
// Welche Ziele zur Wahl stehen: die vorhandenen, dazu die üblichen, die noch fehlen.
export function ziele(haus) {
  const da = haus.map((g) => ({ wert: g.id, name: g.name }));
  const fehlt = haus.length >= MAX_GESCHOSSE ? [] : STANDARD.filter((n) => !haus.some((g) => g.name === n || (n === AUSSENBEREICH && g.aussen)));
  return [...da, ...fehlt.map((n) => ({ wert: 'neu:' + n, name: n, neu: true }))];
}
// Verschiebt einen Raum im Haus. Ein dabei leer gewordenes Stockwerk fällt weg. Gibt false zurück, wenn kein Platz ist.
export function zuordnen(haus, raumId, wert, neueId) {
  const von = haus.find((g) => g.raeume.some((r) => r.id === raumId));
  if (!von || von.id === wert) return false;
  const raum = von.raeume.find((r) => r.id === raumId);
  let nach = haus.find((g) => g.id === wert);
  if (!nach && !(wert.startsWith('neu:') && STANDARD.includes(wert.slice(4)))) return false;
  const platz = nach ? freieLage(nach.raeume, raum) : raum;
  if (!platz) return false;
  von.raeume.splice(von.raeume.indexOf(raum), 1);
  if (!von.raeume.length) haus.splice(haus.indexOf(von), 1);
  if (nach) nach.raeume.push(platz); else einsortieren(haus, neuesGeschoss(neueId, wert.slice(4), [platz]));
  return true;
}
// Im Assistenten: Räume nach der gewählten Zuordnung in Stockwerke packen und anordnen.
export function packen(vorschlag, wahl) {
  const haus = [];
  for (const g of vorschlag) for (const r of g.raeume) {
    const wert = wahl[r.id] || g.id, name = wert.startsWith('neu:') ? wert.slice(4) : null;
    let ziel = haus.find((x) => x.id === wert);
    if (!ziel) {
      const vorlage = vorschlag.find((x) => x.id === wert);
      ziel = { ...(name ? neuesGeschoss(wert, name) : neuesGeschoss(vorlage.id, vorlage.name)), ...(vorlage?.aussen && { aussen: true }), raeume: [] };
      einsortieren(haus, ziel);
    }
    ziel.raeume.push({ ...r, ...lage(ziel.raeume.length), anbauten: [] });
  }
  // Die vorläufigen Kennungen der neuen Stockwerke werden gültige.
  return haus.map((g, i) => (g.id.startsWith('neu:') ? { ...g, id: `g-neu-${i}-${g.aussen ? 'aussen' : 'haus'}` } : g));
}
