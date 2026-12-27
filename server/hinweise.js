// Hinweise, die sich aus dem Zustand des Hauses ergeben: Regen bei offenem Fenster, fertige Geräte, Tonne rausstellen.
// Sie stehen auf der Startseite und gehen auf Wunsch als Mitteilung an die Home-Assistant-App.
import fs from 'node:fs';
import path from 'node:path';
import { tagText, plusTage } from './muell.js';

const NASS = ['rainy', 'pouring', 'lightning-rainy', 'snowy-rainy', 'hail'];
const MINUTE = 6e4, LAUFZEIT = 2 * MINUTE, ANSTEHEN = 12 * 60 * MINUTE, RUHE_REGEN = 30 * MINUTE;

export const TEXTE = {
  de: { regen: (h) => ['Regen und Fenster offen', h.raeume.join(', ')], fertig: (h) => [`${h.name} ist fertig`, 'Kann ausgeräumt werden.'], muell: (h) => ['Morgen rausstellen', h.sorten.join(', ')], probe: ['Dashinger', 'So sehen die Hinweise aus.'] },
  en: { regen: (h) => ['Rain and a window is open', h.raeume.join(', ')], fertig: (h) => [`${h.name} is done`, 'Ready to be emptied.'], muell: (h) => ['Put the bins out', h.sorten.join(', ')], probe: ['Dashinger', 'This is what notifications look like.'] }
};

export function Hinweise({ ha, daten, ordner, config, wetterQuelle, muell, melden }) {
  const datei = path.join(ordner, 'hinweise.json');
  // Was schon gemeldet oder weggetippt ist, überlebt einen Neustart.
  let merk = { gesendet: {}, weg: {} };
  try { merk = { ...merk, ...JSON.parse(fs.readFileSync(datei, 'utf8')) }; } catch { /* noch nichts */ }
  const sichern = () => { try { fs.writeFileSync(datei, JSON.stringify(merk)); } catch (e) { console.error('hinweise.json: ' + e.message); } };
  const geraete = new Map();
  let aktuell = [], alt = '[]', muellStand = { um: 0, tag: '', sorten: [] }, laeuft = false;

  function regen(c) {
    if (!c.regen) return null;
    const q = wetterQuelle();
    if (!q || !NASS.includes(ha.zustaende.get(q)?.state)) return null;
    const raeume = config().haus.filter((g) => !g.aussen).flatMap((g) => g.raeume).filter((r) => r.fenster.some((id) => ha.zustaende.get(id)?.state === 'on')).map((r) => r.name);
    return raeume.length ? { id: 'regen', art: 'regen', raeume } : null;
  }
  // Läuft, sobald die Leistung über der Schwelle liegt. Fertig, wenn sie danach lange genug darunter bleibt.
  function fertige(c, jetzt) {
    const aus = [];
    for (const id of geraete.keys()) if (!c.geraete.some((g) => g.id === id)) geraete.delete(id);
    for (const g of c.geraete) {
      const z = geraete.get(g.id) || { seit: 0, ruhig: 0, fertig: 0 }, roh = ha.zustaende.get(g.sensor), n = parseFloat(roh?.state);
      geraete.set(g.id, z);
      if (Number.isFinite(n)) {
        const w = /^k/i.test(roh.attributes?.unit_of_measurement || '') ? n * 1000 : n;
        if (w >= g.watt) { z.seit ||= jetzt; z.ruhig = 0; if (jetzt - z.seit >= LAUFZEIT) z.fertig = 0; }
        else if (z.seit) {
          z.ruhig ||= jetzt;
          if (jetzt - z.ruhig >= g.ruhe * MINUTE) { if (z.ruhig - z.seit >= LAUFZEIT) z.fertig = jetzt; z.seit = 0; z.ruhig = 0; }
        }
      }
      if (z.fertig && jetzt - z.fertig < ANSTEHEN) aus.push({ id: 'fertig-' + g.id, art: 'fertig', name: g.name, um: z.fertig });
    }
    return aus;
  }
  async function tonne(c, jetzt) {
    if (!c.muell || !daten.an('muell') || new Date(jetzt).getHours() < c.muellAb) return null;
    const morgen = plusTage(tagText(new Date(jetzt)), 1);
    if (muellStand.tag !== morgen || jetzt - muellStand.um > 30 * MINUTE) {
      try { muellStand = { um: jetzt, tag: morgen, sorten: (await muell()).termine.filter((t) => t.datum === morgen).map((t) => t.titel) }; } catch { return null; }
    }
    return muellStand.sorten.length ? { id: 'muell-' + morgen, art: 'muell', sorten: muellStand.sorten } : null;
  }

  async function mitteilen(c, h) {
    const [title, message] = TEXTE[c.sprache][h.art](h);
    const ergebnisse = await Promise.allSettled(c.push.map((dienst) => ha.senden({ type: 'call_service', domain: 'notify', service: dienst, service_data: { title, message } })));
    for (const e of ergebnisse) if (e.status === 'rejected') console.error('Mitteilung: ' + e.reason.message);
    return ergebnisse.filter((e) => e.status === 'fulfilled').length;
  }

  async function pruefen(jetzt = Date.now()) {
    if (laeuft || !ha.verbunden) return;
    laeuft = true;
    try {
      const c = config().hinweise, alle = [regen(c), ...fertige(c, jetzt), await tonne(c, jetzt)].filter(Boolean);
      let neu = false;
      for (const h of alle) {
        const schon = merk.gesendet[h.id], marke = h.um || 0;
        // Ein fertiges Gerät meldet jeden Lauf einmal, Regen frühestens nach einer Pause wieder.
        const erneut = !schon || (h.art === 'fertig' && schon.marke !== marke) || (h.art === 'regen' && jetzt - schon.zuletzt > RUHE_REGEN);
        if (erneut) { merk.gesendet[h.id] = { marke, zuletzt: jetzt }; delete merk.weg[h.id]; neu = true; if (c.push.length) await mitteilen(c, h); }
        else if (h.art === 'regen') schon.zuletzt = jetzt;
      }
      for (const [id, v] of Object.entries(merk.gesendet)) if (jetzt - v.zuletzt > 2 * 24 * 60 * MINUTE) { delete merk.gesendet[id]; delete merk.weg[id]; neu = true; }
      if (neu) sichern();
      aktuell = alle.filter((h) => !merk.weg[h.id]);
      const text = JSON.stringify(aktuell);
      if (text !== alt) { alt = text; melden({ hinweise: aktuell }); }
    } finally { laeuft = false; }
  }

  return {
    pruefen,
    lesen: () => aktuell,
    vergessen() { muellStand.um = 0; },
    weg(id) { if (!aktuell.some((h) => h.id === id)) return; merk.weg[id] = true; sichern(); aktuell = aktuell.filter((h) => h.id !== id); alt = JSON.stringify(aktuell); melden({ hinweise: aktuell }); },
    async probe() { const c = config().hinweise, [title, message] = TEXTE[c.sprache].probe; const r = await Promise.allSettled(c.push.map((dienst) => ha.senden({ type: 'call_service', domain: 'notify', service: dienst, service_data: { title, message } }))); const fehler = r.find((e) => e.status === 'rejected'); if (fehler) throw new Error(fehler.reason.message); return r.length; }
  };
}
