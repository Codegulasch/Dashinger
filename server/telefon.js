// Hält den Stand der FRITZ!Box im Speicher und fragt nur, solange jemand zuschaut.
import { FritzBox, Anrufmonitor, FritzFehler } from './fritz.js';

export function Telefon({ wahl, melden, monitorPort = Number(process.env.DASHINGER_FRITZ_MONITOR) || 1012 }) {
  let box = null, monitor = null, buch = new Map(), buchUm = 0, laeuft = null, um = 0, gesperrt = false, klingelt = null, stand = null, quellen = new Map(), aus = new Map();
  const ablage = new Map();
  const leer = () => ({ anrufe: [], tam: [], nachrichten: [], internet: null, gast: null, fehler: '', geholt: 0 });
  const lesen = () => {
    const c = wahl();
    if (!c.passwort) return null;
    const s = stand || leer();
    return { ...s, anrufe: c.anrufe ? s.anrufe : [], tam: c.tam ? s.tam : [], nachrichten: c.tam ? s.nachrichten.map(({ pfad, ...n }) => n) : [], internet: c.box ? s.internet : null, gast: c.box ? s.gast : null, monitor: Boolean(monitor?.da), klingelt: c.einblenden ? klingelt : null };
  };
  const sagen = () => melden({ telefon: lesen() });

  async function holen(b) {
    const c = wahl(), neu = { ...leer(), ...stand, fehler: '' };
    const teil = async (fn) => { try { await fn(); } catch (e) { if (e.anmeldung) throw e; neu.fehler ||= e.message; } };
    try {
      if (Date.now() - buchUm > 6 * 36e5) await teil(async () => { buch = await b.buch(); buchUm = Date.now(); });
      if (c.anrufe) await teil(async () => { neu.anrufe = await b.anrufe(buch); });
      if (c.tam) await teil(async () => { const r = await b.anrufbeantworter(buch); neu.tam = r.geraete; neu.nachrichten = r.nachrichten; quellen = r.quellen; });
      if (c.box) await teil(async () => Object.assign(neu, await b.netz()));
    } catch (e) {
      // Nach falscher Anmeldung nicht weiter anklopfen, die Box sperrt sonst.
      gesperrt = Boolean(e.anmeldung); neu.fehler = e.message;
    }
    if (b !== box) return;
    neu.geholt = Date.now();
    const vorher = JSON.stringify({ ...stand, geholt: 0 });
    stand = neu;
    if (JSON.stringify({ ...neu, geholt: 0 }) !== vorher) sagen();
  }
  const auffrischen = (sofort) => {
    if (!box || gesperrt) return Promise.resolve();
    if (laeuft) return sofort ? laeuft.then(() => auffrischen(true)) : laeuft;
    if (!sofort && Date.now() - um < 55000) return Promise.resolve();
    um = Date.now();
    return (laeuft = holen(box).finally(() => { laeuft = null; }));
  };

  function starten() {
    monitor?.zu(); monitor = null; box = null; stand = null; buch = new Map(); buchUm = 0; um = 0; gesperrt = false; klingelt = null; quellen = new Map(); ablage.clear();
    const c = wahl();
    if (!c.passwort) return;
    try { box = new FritzBox(c); } catch (e) { stand = { ...leer(), fehler: e.message }; return; }
    monitor = new Anrufmonitor(box.host, monitorPort);
    monitor.on('lage', sagen);
    monitor.on('klingelt', ({ id, nummer }) => { klingelt = { id, nummer, name: buch.get(nummer) || '', seit: Date.now() }; sagen(); });
    monitor.on('ende', (id, vorbei) => {
      if (klingelt && (id == null || id === klingelt.id)) { klingelt = null; sagen(); }
      // Die Box trägt Anruf und Nachricht erst kurz danach ein.
      if (vorbei) for (const t of [3000, 20000]) setTimeout(() => auffrischen(true), t).unref?.();
    });
  }

  const noetig = () => { if (!box) throw new FritzFehler('Die FRITZ!Box ist nicht eingerichtet.'); if (gesperrt) throw new FritzFehler(stand?.fehler || 'Die FRITZ!Box lehnt die Anmeldung ab.'); return box; };
  const nachricht = (tam, nr) => { const n = stand?.nachrichten.find((x) => x.tam === tam && x.nr === nr); if (!n || !wahl().tam) throw new FritzFehler('Diese Nachricht gibt es nicht mehr.'); return n; };

  return {
    starten, lesen, auffrischen,
    stoppen: () => monitor?.zu(),
    // Vor dem Speichern prüfen, ob Adresse und Anmeldung stimmen.
    async proben(c) { const b = new FritzBox(c); await b.ruf('X_AVM-DE_OnTel:1', 'GetPhonebookList'); },
    async ansage(tam, nr) {
      const b = noetig(), n = nachricht(tam, nr), schluessel = `${tam}/${n.pfad}/${n.zeit}`;
      if (!ablage.has(schluessel)) {
        const p = b.ansage(quellen.get(tam) || '', n.pfad).catch(async () => { await auffrischen(true); return b.ansage(quellen.get(tam) || '', n.pfad); });
        ablage.set(schluessel, p); p.catch(() => ablage.delete(schluessel));
        while (ablage.size > 8) ablage.delete(ablage.keys().next().value);
      }
      return ablage.get(schluessel);
    },
    async gehoert(tam, nr) { const b = noetig(), n = nachricht(tam, nr); if (!n.neu) return; await b.gehoert(tam, nr); await auffrischen(true); },
    async loeschen(tam, nr, zeit) { const b = noetig(), n = nachricht(tam, nr); if (n.zeit !== zeit) throw new FritzFehler('Die Liste hat sich geändert. Bitte noch einmal.'); await b.loeschen(tam, nr); ablage.clear(); await auffrischen(true); },
    async abSchalten(tam, an) { const b = noetig(); if (!wahl().tam || !stand?.tam.some((x) => x.nr === tam)) throw new FritzFehler('Diesen Anrufbeantworter gibt es nicht.'); await b.abSchalten(tam, an); await auffrischen(true); },
    async gast(an) { const b = noetig(); if (!wahl().box) throw new FritzFehler('Das Gäste-WLAN ist in den Einstellungen ausgeblendet.'); await b.gastSchalten(an); await auffrischen(true); }
  };
}
