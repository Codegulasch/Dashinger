// Wetter und Solarprognose aus Home Assistant. Vorhersagen werden höchstens alle 30 Minuten geholt, der Zustand kommt über die bestehende Verbindung.
const zahl = (w) => (w == null || w === '' || !Number.isFinite(Number(w)) ? null : Number(w));
const ART = /^[a-z-]{1,24}$/;
const art = (w) => (typeof w === 'string' && ART.test(w) && !['unavailable', 'unknown'].includes(w) ? w : null);
const zeit = (w) => { const t = Date.parse(w); return Number.isFinite(t) ? t : null; };
export const FRIST = 18e5;

// Ohne Auswahl die erste Wetterquelle, stündliche Doppelgänger zuletzt.
export function quelle(zustaende, wahl) {
  if (wahl === 'keine') return null;
  if (wahl) return zustaende.has(wahl) ? wahl : null;
  return [...zustaende.keys()].filter((id) => id.startsWith('weather.')).sort((a, b) => /hourly|stuendlich/.test(a) - /hourly|stuendlich/.test(b) || a.localeCompare(b))[0] || null;
}
export function jetzt(z) {
  if (!z) return null;
  const a = z.attributes || {}, f = /F/.test(a.temperature_unit || ''), t = zahl(a.temperature);
  return { art: art(z.state), temp: t == null ? null : Math.round((f ? (t - 32) / 1.8 : t) * 10) / 10, wolken: zahl(a.cloud_coverage) };
}
export function vorhersage(antwort, id, einheit) {
  const f = /F/.test(einheit || ''), grad = (w) => { const n = zahl(w); return n == null ? null : Math.round((f ? (n - 32) / 1.8 : n) * 10) / 10; };
  return (antwort?.response?.[id]?.forecast || []).map((x) => ({ t: zeit(x.datetime), art: art(x.condition), temp: grad(x.temperature), min: grad(x.templow), wolken: zahl(x.cloud_coverage) })).filter((x) => x.t != null && x.art).slice(0, 60);
}
// Alle Prognosen des Energie-Dashboards zusammen: [Zeitpunkt, Wattstunden]. Gleiche Zeitpunkte werden addiert (mehrere Dachflächen).
export function solar(antwort, ab, bis) {
  const m = new Map();
  for (const p of Object.values(antwort || {})) for (const [k, w] of Object.entries(p?.wh_hours || {})) { const t = zeit(k), n = zahl(w); if (t != null && n != null && n >= 0 && t >= ab && t < bis) m.set(t, (m.get(t) || 0) + n); }
  return [...m].sort((a, b) => a[0] - b[0]).map(([t, w]) => [t, Math.round(w)]);
}

export function Wetter({ ha, wahl, melden }) {
  let ablage = { id: null, um: 0, tage: [], stunden: [], solar: [], gewesen: [] }, laeuft = null, alt = '';
  const finden = () => quelle(ha.zustaende, wahl());
  const lesen = () => {
    const id = finden(), gleich = ablage.id === id;
    if (!id && !ablage.solar.length) return null;
    return { quelle: id, name: ha.zustaende.get(id)?.attributes?.friendly_name || id, jetzt: jetzt(ha.zustaende.get(id)), tage: gleich ? ablage.tage : [], stunden: gleich ? ablage.stunden : [], gewesen: gleich ? ablage.gewesen : [], solar: ablage.solar };
  };
  const senden = () => { const w = lesen(), a = JSON.stringify(w); if (a !== alt) { alt = a; melden({ wetter: w }); } };
  const frage = (id, type) => ha.senden({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type }, target: { entity_id: id }, return_response: true }, 30000);
  async function holen() {
    const id = finden(), einheit = ha.zustaende.get(id)?.attributes?.temperature_unit, jetztMs = Date.now(), still = (was) => (e) => { console.error(`${was}: ${e.message}`); return null; };
    const neu = id !== ablage.id;
    const [tage, stunden, pv, verlauf] = await Promise.all([
      id ? frage(id, 'daily').catch(still('Wetter, Tage')) : null, id ? frage(id, 'hourly').catch(still('Wetter, Stunden')) : null,
      ha.senden({ type: 'energy/solar_forecast' }, 30000).catch(still('Solarprognose')),
      // Einmal je Quelle die letzten drei Tage: damit liegt Schnee auch nach einem Neustart noch, und der Rückblick zeigt das echte Wetter.
      id && neu ? ha.senden({ type: 'history/history_during_period', start_time: new Date(jetztMs - 3 * 864e5).toISOString(), end_time: new Date().toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false }, 30000).catch(still('Wetter, Verlauf')) : null]);
    const gewesen = neu ? (verlauf?.[id] || []).map((p) => [Math.round((p.lu ?? p.lc) * 1000), art(p.s)]).filter((p) => p[1]) : ablage.gewesen;
    // Schlägt eine Abfrage fehl, bleibt der letzte Stand stehen.
    ablage = { id, um: jetztMs, tage: tage ? vorhersage(tage, id, einheit) : neu ? [] : ablage.tage, stunden: stunden ? vorhersage(stunden, id, einheit) : neu ? [] : ablage.stunden, solar: pv ? solar(pv, jetztMs - 864e5, jetztMs + 5 * 864e5) : ablage.solar, gewesen: gewesen.filter((p, i, l) => !i || p[1] !== l[i - 1][1]) };
    senden();
  }
  const auffrischen = (sofort) => { if (!ha.verbunden || laeuft || (!sofort && ablage.id === finden() && Date.now() - ablage.um < FRIST)) return; laeuft = holen().catch((e) => console.error('Wetter: ' + e.message)).finally(() => { laeuft = null; }); };
  return { lesen, auffrischen, zustand(id) {
    if (id !== finden()) return;
    const a = art(ha.zustaende.get(id)?.state), l = ablage.gewesen;
    if (a && ablage.id === id && l.at(-1)?.[1] !== a) { l.push([Date.now(), a]); while (l.length && l[1] && l[1][0] < Date.now() - 3 * 864e5) l.shift(); }
    senden();
  } };
}
