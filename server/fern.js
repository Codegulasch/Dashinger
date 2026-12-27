// Zugang über die Adresse von Home Assistant: die App legt dafür eine kleine Integration in dessen Ordner.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const QUELLE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'integration', 'dashinger');

export function Fern({ app, ordner = process.env.DASHINGER_HACONFIG || '/homeassistant', host = process.env.DASHINGER_HOST || os.hostname(), port, speicher }) {
  const ziel = path.join(ordner, 'custom_components', 'dashinger');
  const moeglich = () => app && fs.existsSync(ordner);
  // Ein fremder Ordner gleichen Namens wird nie angefasst.
  const unserer = () => { try { return JSON.parse(fs.readFileSync(path.join(ziel, 'manifest.json'), 'utf8')).domain === 'dashinger'; } catch { return false; } };
  const frei = () => !fs.existsSync(ziel) || unserer() || !fs.readdirSync(ziel).length;
  const kopieren = (von, nach) => {
    fs.mkdirSync(nach, { recursive: true });
    for (const e of fs.readdirSync(von, { withFileTypes: true })) {
      if (e.name === '__pycache__') continue;
      if (e.isDirectory()) kopieren(path.join(von, e.name), path.join(nach, e.name));
      else fs.writeFileSync(path.join(nach, e.name), fs.readFileSync(path.join(von, e.name)));
    }
  };
  const hinlegen = (schluessel) => {
    if (!frei()) throw new Error('In custom_components liegt schon ein anderer Ordner „dashinger“.');
    // Das Manifest zuerst: bricht das Kopieren ab, gilt der Ordner trotzdem als unserer.
    fs.mkdirSync(ziel, { recursive: true });
    fs.writeFileSync(path.join(ziel, 'manifest.json'), fs.readFileSync(path.join(QUELLE, 'manifest.json')));
    kopieren(QUELLE, ziel);
    fs.writeFileSync(path.join(ziel, 'verbindung.json'), JSON.stringify({ host, port, schluessel }), { mode: 0o600 });
  };
  return {
    moeglich,
    schalten(an) {
      if (!moeglich()) throw new Error('Das geht nur, wenn Dashinger als App in Home Assistant läuft.');
      if (an) {
        const schluessel = speicher.daten.fern.schluessel || crypto.randomBytes(32).toString('hex');
        hinlegen(schluessel);
        speicher.aendern({ fern: { an: true, schluessel } });
      } else {
        if (unserer()) fs.rmSync(ziel, { recursive: true, force: true });
        speicher.aendern({ fern: { an: false, schluessel: '' } });
      }
    },
    // Nach einem Update der App kommt auch die Integration auf den neuen Stand.
    auffrischen() { const f = speicher.daten.fern; if (moeglich() && f.an) try { hinlegen(f.schluessel); } catch (e) { console.error('Integration nicht geschrieben: ' + e.message); } },
    // Anfragen, die die Integration durchreicht, sind schon in Home Assistant angemeldet.
    kommtVon(anfrage) {
      const f = speicher.daten.fern, k = String(anfrage.headers['x-dashinger-schluessel'] || '');
      return app && f.an && Boolean(f.schluessel) && k.length === f.schluessel.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(f.schluessel));
    }
  };
}
