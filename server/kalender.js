// Termine aus beliebigen Kalendern in Home Assistant.
import { tagText, plusTage } from './muell.js';

export function ausAntwort(antwort, namen, quellen, jetzt = Date.now()) {
  const termine = [];
  for (const [id, k] of Object.entries(antwort?.response || {})) for (const e of k?.events || []) {
    const start = String(e.start || ''), ende = String(e.end || ''), titel = String(e.summary || '').trim().slice(0, 80);
    const ganztag = /^\d{4}-\d{2}-\d{2}$/.test(start);
    // Ganztägige Termine enden am Folgetag um null Uhr, deshalb zählt hier das Datum.
    const vorbei = ganztag ? ende && ende <= tagText(new Date(jetzt)) : Date.parse(ende) <= jetzt;
    if (!titel || Number.isNaN(Date.parse(start)) || vorbei) continue;
    termine.push({ start, ende, ganztag, datum: ganztag ? start : tagText(new Date(start)), titel, ort: String(e.location || '').trim().slice(0, 80), quelle: quellen.indexOf(id), kalender: namen(id) });
  }
  return termine.sort((a, b) => a.datum.localeCompare(b.datum) || b.ganztag - a.ganztag || Date.parse(a.start) - Date.parse(b.start)).slice(0, 40);
}

export function Kalender({ ha, wahl }) {
  let ablage = null;
  return {
    vergessen() { ablage = null; },
    async lesen() {
      const k = wahl(), heute = tagText();
      if (!k.quellen.length) return { heute, tage: k.tage, termine: [] };
      const schluessel = JSON.stringify([k, heute]);
      if (!ablage || ablage.schluessel !== schluessel || Date.now() - ablage.um > 3e5) {
        const antwort = ha.senden({ type: 'call_service', domain: 'calendar', service: 'get_events', service_data: { start_date_time: heute + ' 00:00:00', end_date_time: plusTage(heute, k.tage + 1) + ' 00:00:00' }, target: { entity_id: k.quellen }, return_response: true }, 30000);
        ablage = { schluessel, um: Date.now(), antwort };
        antwort.catch(() => { if (ablage?.antwort === antwort) ablage = null; });
      }
      const namen = (id) => String(ha.zustaende.get(id)?.attributes?.friendly_name || id).slice(0, 60);
      return { heute, tage: k.tage, termine: ausAntwort(await ablage.antwort, namen, k.quellen) };
    }
  };
}
