// Rechnet die Zählerzuwächse aus der Statistik zu dem um, was die Seite Energie zeigt. Ohne Browser testbar.
const tag = (ms, plus = 0) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime(); };
const monat = (ms, plus = 0, t = 1) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + plus, t).getTime(); };

// Zeitraum: ab wann gefragt wird, in welchen Schritten, die Eimer jetzt und die zum Vergleich
export function zeitraum(art, jetzt) {
  const heute = tag(jetzt), d = new Date(jetzt);
  if (art === 'woche') return { von: tag(heute, -13), schritt: 'day', eimer: Array.from({ length: 7 }, (_, i) => [tag(heute, i - 6), tag(heute, i - 5)]), davor: Array.from({ length: 7 }, (_, i) => [tag(heute, i - 13), tag(heute, i - 12)]) };
  if (art === 'monat') { const vorige = new Date(d.getFullYear(), d.getMonth(), 0).getDate(), bis = Math.min(d.getDate(), vorige);
    return { von: monat(jetzt, -1), schritt: 'day', eimer: Array.from({ length: d.getDate() }, (_, i) => [monat(jetzt, 0, i + 1), monat(jetzt, 0, i + 2)]), davor: Array.from({ length: bis }, (_, i) => [monat(jetzt, -1, i + 1), monat(jetzt, -1, i + 2)]) }; }
  if (art === 'jahr') { const j = d.getFullYear(); return { von: new Date(j - 1, 0, 1).getTime(), schritt: 'month', eimer: Array.from({ length: 12 }, (_, i) => [new Date(j, i, 1).getTime(), new Date(j, i + 1, 1).getTime()]), davor: Array.from({ length: 12 }, (_, i) => [new Date(j - 1, i, 1).getTime(), new Date(j - 1, i + 1, 1).getTime()]) }; }
  return { von: tag(heute, -1), schritt: '5minute', eimer: Array.from({ length: 24 }, (_, i) => [new Date(heute).setHours(i), i === 23 ? tag(heute, 1) : new Date(heute).setHours(i + 1)]),
    // Verglichen wird mit gestern bis zur selben Uhrzeit, stundenweise aufgeteilt
    davor: Array.from({ length: d.getHours() + 1 }, (_, i) => [new Date(tag(heute, -1)).setHours(i), i === d.getHours() ? new Date(tag(heute, -1)).setHours(i, d.getMinutes()) : new Date(tag(heute, -1)).setHours(i + 1)]) };
}

// Summen je Rolle zwischen von und bis, null ohne einen einzigen Wert
export function summen(reihen, von, bis) {
  return Object.fromEntries(Object.entries(reihen).map(([r, l]) => { let s = null; for (const [t, w] of l) if (t >= von && t < bis) s = (s ?? 0) + w; return [r, s]; }));
}
// Woher kam der Strom im Haus? Aus dem, was Zähler wissen: Bezug, Einspeisung, Solar, Speicher.
export function aufteilen(x) {
  if (x.bezug == null) return null;
  const n = (w) => w ?? 0, haus = Math.max(0, x.bezug - n(x.einspeisung) + n(x.solar) + n(x.entladen) - n(x.geladen));
  const direkt = Math.min(haus, Math.max(0, n(x.solar) - n(x.geladen) - n(x.einspeisung))), speicher = Math.min(haus - direkt, n(x.entladen));
  return { haus, direkt, speicher, netz: haus - direkt - speicher };
}
const dazu = (a, b) => (b == null ? a : a == null ? b : a + b);
// Mehrere Eimer zusammenzählen. Aufgeteilt wird je Eimer, sonst verrechnen sich Tag und Nacht.
export function auswerten(reihen, eimer) {
  const l = eimer.map(([von, bis]) => { const x = summen(reihen, von, bis), a = aufteilen(x); return { ...x, ...(a || { haus: null, direkt: null, speicher: null, netz: null }) }; });
  const ganz = {}; for (const e of l) for (const [k, w] of Object.entries(e)) ganz[k] = dazu(ganz[k] ?? null, w);
  ganz.selbst = ganz.haus > 0 ? Math.max(0, 1 - ganz.netz / ganz.haus) : null;
  return { eimer: l, ganz };
}
