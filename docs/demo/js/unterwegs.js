// Dashinger als eigene App auf Handy und Tablet, über die vorhandene Adresse von Home Assistant.
import { useState, useEffect } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import qrcode from '../lib/qrcode.js';
import { anfrage, melden } from './kern.js';

const HINZUFUEGEN = 'https://my.home-assistant.io/redirect/config_flow_start/?domain=dashinger';

export const zielAdresse = (basis) => { try { const u = new URL(basis); return /^https?:$/.test(u.protocol) ? u.origin + '/api/dashinger/' : ''; } catch { return ''; } };

function Code({ text }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return html`<svg role="img" aria-label="QR-Code mit der Adresse" viewBox=${`-4 -4 ${n + 8} ${n + 8}`} style="width:100%;max-width:240px;display:block;margin:16px auto 0;border-radius:12px;background:#fff" shape-rendering="crispEdges"><path d=${d} fill="#000" /></svg>`;
}

export function Unterwegs() {
  const [f, setF] = useState(null), [laeuft, setLaeuft] = useState(false), [eigene, setEigene] = useState('');
  const holen = () => anfrage('fern').then(setF, (e) => melden(e.message));
  useEffect(() => { holen(); }, []);
  if (!f) return html`<p class="still">Wird geladen …</p>`;
  const schalten = async (an) => { setLaeuft(true); try { setF(await anfrage('fern', 'POST', { an })); } catch (e) { melden(e.message); } setLaeuft(false); };
  const adresse = zielAdresse(eigene || f.aussen || location.origin);
  if (!f.moeglich) return html`<p class="still">Das geht, wenn Dashinger als App in Home Assistant läuft.</p>`;
  if (!f.an) return html`<p class="still">Dashinger bekommt ein eigenes Symbol auf Handy und Tablet, ohne die Oberfläche von Home Assistant. Es nutzt die Adresse, unter der du Home Assistant schon erreichst, zu Hause und unterwegs. Angemeldet wird mit dem Home-Assistant-Konto.</p>
    <p class="still" style="margin-top:10px">Dafür legt Dashinger eine kleine Integration im Konfigurationsordner von Home Assistant ab.</p>
    <button class="knopf voll" disabled=${laeuft} onClick=${() => schalten(true)}>Zugang einschalten</button>`;
  return html`${!f.geladen ? html`<p class="still">Noch zwei Schritte in Home Assistant:</p>
      <ol class="schritte"><li>Home Assistant neu starten, unter „Einstellungen > System“.</li><li>Danach die Integration „Dashinger“ hinzufügen.</li></ol>
      <a class="knopf voll" href=${HINZUFUEGEN} target="_blank" rel="noopener noreferrer">Integration hinzufügen</a>
      <button class="knopf leer voll" onClick=${holen}>Noch einmal prüfen</button>` : html`
      <p class="still">Mit der Kamera scannen oder die Adresse im Browser öffnen:</p>
      ${adresse && html`<${Code} text=${adresse} />`}
      <p style="margin-top:12px;word-break:break-all;text-align:center"><a href=${adresse} target="_blank" rel="noopener noreferrer">${adresse}</a></p>
      <h2 class="klein" style="margin-top:22px">Auf den Home-Bildschirm</h2>
      <ol class="schritte"><li>iPhone und iPad: in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“.</li><li>Android: in Chrome öffnen, Menü, „App installieren“ (dafür braucht es https).</li></ol>
      <label class="feld" style="margin-top:14px">Andere Adresse von Home Assistant<input type="url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder=${f.aussen || location.origin} value=${eigene} onInput=${(e) => setEigene(e.target.value)} /></label>`}
    <button class="knopf leer voll" style="margin-top:22px" disabled=${laeuft} onClick=${() => schalten(false)}>Zugang ausschalten</button>`;
}
