// Tageswerte und Wasser kommen aus der Langzeitstatistik von Home Assistant.
export const ROLLEN = ['bezug', 'einspeisung', 'solar', 'geladen', 'entladen', 'wasser', 'garten'];
export const SCHRITTE = ['5minute', 'day', 'month'];
const ENTITAET = /^[a-z_]+[.:][a-z0-9_]+$/;

// Was im Energie-Dashboard von Home Assistant eingetragen ist
export function ausPrefs(p) {
  const l = Object.fromEntries(ROLLEN.map((r) => [r, []])), dazu = (r, id) => { if (typeof id === 'string' && ENTITAET.test(id) && !l[r].includes(id)) l[r].push(id); };
  for (const q of p?.energy_sources || []) {
    if (q.type === 'grid') { for (const f of [q, ...(q.flow_from || [])]) dazu('bezug', f.stat_energy_from); for (const f of [q, ...(q.flow_to || [])]) dazu('einspeisung', f.stat_energy_to); }
    if (q.type === 'solar') dazu('solar', q.stat_energy_from);
    if (q.type === 'battery') { dazu('entladen', q.stat_energy_from); dazu('geladen', q.stat_energy_to); }
    if (q.type === 'water') dazu(/garten/i.test(q.stat_energy_from) ? 'garten' : 'wasser', q.stat_energy_from);
  }
  return l;
}
const zaehlerArt = (z) => z.attributes?.device_class === 'water' && /^total/.test(z.attributes?.state_class || '');

export function Statistik({ ha, wahl }) {
  let prefs = null, prefsUm = 0;
  const ablage = new Map();
  async function quellen() {
    if (!prefs || Date.now() - prefsUm > 36e5) {
      // Ohne eingerichtetes Energie-Dashboard antwortet Home Assistant mit einem Fehler.
      try { prefs = ausPrefs(await ha.senden({ type: 'energy/get_prefs' })); } catch { prefs = ausPrefs(null); }
      prefsUm = Date.now();
    }
    const auto = { ...prefs };
    if (!auto.wasser.length && !auto.garten.length) for (const z of ha.zustaende.values()) if (zaehlerArt(z)) auto[/garten/i.test(z.entity_id + ' ' + z.attributes.friendly_name) ? 'garten' : 'wasser'].push(z.entity_id);
    const c = wahl();
    return Object.fromEntries(ROLLEN.map((r) => [r, c[r]?.length ? c[r] : auto[r]]));
  }
  const staende = (ids) => ids.map((id) => { const z = ha.zustaende.get(id), n = parseFloat(z?.state); return { id, name: z?.attributes?.friendly_name || id, wert: Number.isFinite(n) ? n : null, einheit: z?.attributes?.unit_of_measurement || '', zuletzt: z?.last_changed || null }; });

  async function abfragen(von, schritt, ids) {
    if (!ids.length) return {};
    const roh = await ha.senden({ type: 'recorder/statistics_during_period', start_time: new Date(von).toISOString(), statistic_ids: ids, period: schritt, types: ['change'], units: { energy: 'kWh', volume: 'L' } }, 30000);
    return roh || {};
  }
  return {
    vergessen() { prefs = null; ablage.clear(); },
    async lesen(von, schritt) {
      const q = await quellen(), ids = [...new Set(ROLLEN.flatMap((r) => q[r]))], schluessel = `${von}/${schritt}/${ids.join()}`;
      let a = ablage.get(schluessel);
      if (!a || Date.now() - a.um > (schritt === '5minute' ? 3e5 : 18e5)) {
        a = { um: Date.now(), antwort: abfragen(von, schritt, ids) };
        ablage.set(schluessel, a); a.antwort.catch(() => ablage.delete(schluessel));
        while (ablage.size > 8) ablage.delete(ablage.keys().next().value);
      }
      const roh = await a.antwort, reihen = {};
      for (const r of ROLLEN) {
        const summe = new Map();
        for (const id of q[r]) for (const p of roh[id] || []) { const t = typeof p.start === 'number' ? p.start : Date.parse(p.start); if (Number.isFinite(t) && Number.isFinite(p.change)) summe.set(t, (summe.get(t) || 0) + Math.max(0, p.change)); }
        reihen[r] = [...summe].sort((x, y) => x[0] - y[0]);
      }
      return { von, schritt, quellen: q, reihen, zaehler: { bezug: staende(q.bezug), wasser: staende(q.wasser), garten: staende(q.garten) } };
    }
  };
}
