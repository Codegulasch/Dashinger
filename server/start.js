// Starter: bleibt immer gleich und startet die gewählte Version von Dashinger als Unterprozess.
// So kann die App unter /app schreibgeschützt bleiben und trotzdem aktualisiert werden (neue Versionen liegen unter daten/versionen).
// Startet eine neue Version nicht oder stürzt sie in der ersten Minute ab, läuft wieder die vorherige.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { waehlen, aktivSchreiben } from './versionen.js';

const MITGELIEFERT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATEN = process.env.DATEN || path.join(MITGELIEFERT, 'daten');
const PORT = Number(process.env.PORT || 8190);
const NEUSTART = 42, PROBEZEIT = 60000, STARTFRIST = 30000;
let kind = null, beenden = false;

function laufen() {
  const w = waehlen(DATEN, MITGELIEFERT), t0 = Date.now();
  console.log(`Starter: Dashinger ${w.version ?? 'mitgeliefert'} wird gestartet.`);
  kind = spawn(process.execPath, [path.join(w.wurzel, 'server', 'haupt.js')], { stdio: 'inherit', env: { ...process.env, DASHINGER_STARTER: '1', DASHINGER_WURZEL: w.wurzel, DATEN, PORT: String(PORT) } });
  let gesund = false, abgebrochen = false;
  const pruefer = setInterval(async () => {
    if (!gesund) { try { gesund = (await fetch(`http://127.0.0.1:${PORT}/api/gesund`, { signal: AbortSignal.timeout(800) })).ok; } catch { /* noch nicht da */ } }
    if (gesund && Date.now() - t0 > PROBEZEIT) { clearInterval(pruefer); if (w.version && !w.aktiv.bestaetigt) aktivSchreiben(DATEN, { ...w.aktiv, bestaetigt: true }); }
    if (!gesund && Date.now() - t0 > STARTFRIST && !abgebrochen) { abgebrochen = true; console.error(`Starter: Version ${w.version} meldet sich nicht.`); kind.kill('SIGKILL'); }
  }, 1000);
  kind.on('exit', (code, signal) => {
    clearInterval(pruefer); kind = null;
    if (beenden) process.exit(code ?? 0);
    if (code === NEUSTART) return laufen();
    const frueh = Date.now() - t0 < PROBEZEIT;
    if (w.version && (frueh || abgebrochen)) {
      const text = abgebrochen ? 'Sie hat sich nach dem Start nicht gemeldet.' : `Sie ist nach dem Start beendet worden (${signal || 'Code ' + code}).`;
      console.error(`Starter: Version ${w.version} läuft nicht. ${w.aktiv.vorher ? `Zurück zu ${w.aktiv.vorher}.` : 'Zurück zur mitgelieferten Version.'}`);
      aktivSchreiben(DATEN, { version: w.aktiv.vorher, vorher: null, fehler: { version: w.version, text, zeit: Date.now() }, bestaetigt: true });
      return laufen();
    }
    // Sonst beendet sich der Starter mit demselben Ergebnis, den Neustart übernimmt der Container.
    process.exit(code ?? 1);
  });
}
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { beenden = true; if (kind) { kind.kill(s); setTimeout(() => process.exit(0), 4000).unref(); } else process.exit(0); });
laufen();
