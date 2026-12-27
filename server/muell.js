// Müllabfuhr aus Home Assistant (Integration „Waste Collection Schedule“ oder jeder Kalender):
// Kalender liefern Ereignisse, Sensoren das nächste Datum. Heraus kommen Termine mit Datum und Titel.
const TAG = 864e5;
export const tagText = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ausTagText = (t) => { const [j, m, d] = t.split('-').map(Number); return new Date(j, m - 1, d); };
export const plusTage = (t, n) => { const d = ausTagText(t); d.setDate(d.getDate() + n); return tagText(d); };

// „2026-12-27“ bleibt, „2026-12-27T06:00:00+01:00“ wird zum örtlichen Datum, „27.12.2026“ wird gedreht.
export function datumVon(w) {
  if (typeof w !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w;
  if (/^\d{4}-\d{2}-\d{2}[T ]/.test(w)) { const d = new Date(w); return Number.isNaN(d.getTime()) ? null : tagText(d); }
  const m = w.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

export function ausKalendern(antwort, von, bis) {
  const termine = [];
  for (const k of Object.values(antwort?.response || {})) for (const e of k?.events || []) {
    const start = datumVon(e.start), titel = String(e.summary || '').trim().slice(0, 60);
    if (start && titel && start >= von && start <= bis) termine.push({ datum: start, titel });
  }
  return termine;
}

// Sensoren der Integration: Datum im Zustand oder in einem Attribut, sonst Tage bis zur Leerung oder ein Satz wie „Bio in 3 Tagen“.
export function ausSensor(z, heute) {
  if (!z || ['unavailable', 'unknown', ''].includes(z.state)) return [];
  const a = z.attributes || {}, name = String(a.friendly_name || z.entity_id).slice(0, 60);
  let datum = datumVon(a.next_date) || datumVon(a.date) || datumVon(z.state);
  if (!datum) {
    const tage = [a.days, a.daysTo, a.days_to, z.state].map(Number).find((n) => Number.isInteger(n) && n >= 0 && n < 400);
    const satz = String(z.state).toLowerCase();
    if (tage != null && z.state !== '') datum = plusTage(heute, tage);
    else if (/\b(heute|today)\b/.test(satz)) datum = heute;
    else if (/\b(morgen|tomorrow)\b/.test(satz)) datum = plusTage(heute, 1);
    else if (/\b(übermorgen|uebermorgen)\b/.test(satz)) datum = plusTage(heute, 2);
    else { const m = satz.match(/in (\d+) tag/); if (m) datum = plusTage(heute, Number(m[1])); }
  }
  if (!datum || datum < heute) return [];
  // Manche Sensoren nennen die Sorten im Attribut „types“, sonst gilt der Name des Sensors.
  const arten = Array.isArray(a.types) && a.types.length ? a.types.map(String) : [name];
  return arten.map((titel) => ({ datum, titel: titel.slice(0, 60) }));
}

export const zusammenfassen = (termine) => { const gesehen = new Set(); return termine.filter((t) => { const k = t.datum + '|' + t.titel; if (gesehen.has(k)) return false; gesehen.add(k); return true; }).sort((x, y) => (x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : x.titel.localeCompare(y.titel, 'de'))); };
export { TAG };
