// Wandtablet: Vollbild, Bildschirm anlassen, zurück zur Startseite und nachts abdunkeln.
import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useGeraet, inRuhe } from './geraet.js';
import { useStand } from './kern.js';

const RUHIG = 60000;
export function Wandtablet() {
  const g = useGeraet(), s = useStand(), [dunkel, setDunkel] = useState(false), zuletzt = useRef(Date.now());
  const klingelt = Boolean(s.telefon?.klingelt?.length);

  // Vollbild verlangt der Browser nach einer Berührung, deshalb bei der nächsten.
  useEffect(() => {
    if (!g.wand || !g.vollbild) return undefined;
    const rein = () => { if (!document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); };
    addEventListener('click', rein, true);
    return () => removeEventListener('click', rein, true);
  }, [g.wand, g.vollbild]);

  useEffect(() => {
    if (!g.wand || !g.wach || !navigator.wakeLock) return undefined;
    let sperre = null, aus = false;
    const holen = () => { if (!document.hidden) navigator.wakeLock.request('screen').then((x) => { if (aus) x.release(); else sperre = x; }, () => {}); };
    holen(); document.addEventListener('visibilitychange', holen);
    return () => { aus = true; document.removeEventListener('visibilitychange', holen); sperre?.release().catch(() => {}); };
  }, [g.wand, g.wach]);

  useEffect(() => {
    if (!g.wand) { setDunkel(false); return undefined; }
    zuletzt.current = Date.now();
    const da = () => { zuletzt.current = Date.now(); };
    const arten = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'];
    arten.forEach((a) => addEventListener(a, da, { capture: true, passive: true }));
    const uhr = setInterval(() => {
      const still = Date.now() - zuletzt.current;
      if (g.zurueck && still >= g.zurueck * 60000 && !s.ungesichert && location.hash && location.hash !== '#start' && !document.querySelector('dialog[open]')) { location.hash = '#start'; scrollTo(0, 0); }
      setDunkel(Boolean(g.dunkel) && still >= RUHIG && inRuhe(new Date().getHours(), g.dunkelVon, g.dunkelBis));
    }, 5000);
    return () => { clearInterval(uhr); arten.forEach((a) => removeEventListener(a, da, { capture: true })); };
  }, [g.wand, g.zurueck, g.dunkel, g.dunkelVon, g.dunkelBis]);

  // Die erste Berührung weckt nur, sie schaltet nichts.
  return dunkel && !klingelt ? html`<button class="abgedunkelt" aria-label="Bildschirm aufwecken" onClick=${() => { zuletzt.current = Date.now(); setDunkel(false); }}></button>` : null;
}
