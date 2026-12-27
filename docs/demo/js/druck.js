import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html, LOCALE } from './sprache.js';
import { useStand, anfrage, melden, energieJetzt, mitSolasi, vonHand } from './kern.js';
import { Uhr, Schalter, Rueckfrage } from './teile.js';
import { zeichneDrucker, zeichneModell, BEISPIEL, bauform } from './druckerbild.js';

// Ausgeblendete Drucker fehlen, eigene Namen gelten überall in Dashinger.
export const sichtbareDrucker = (s) => (s.druck || []).filter((p) => !s.config.druck.aus.includes(p.id)).map((p) => ({ ...p, name: s.config.druck.namen[p.id] || p.name }));

const kurz = (datei) => String(datei || '').split('/').pop().replace(/\.(gcode\.3mf|gcode|3mf|bgcode)$/i, '');
const dauer = (min) => (min == null ? '' : min >= 60 ? `noch ${Math.floor(min / 60)} Std.${Math.round(min % 60) ? ` ${Math.round(min % 60)} Min.` : ''}` : `noch ${Math.max(1, min)} Minuten`);
const uhr = (iso) => new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
export const druckt = (p) => p.zustand === 'printing' || p.zustand === 'preparing';

export function saetze(p) {
  const teil = kurz(p.datei);
  if (p.zustand === 'offline') return [`${p.name} ist aus.`, 'Sobald er eingeschaltet ist, erscheint er hier.'];
  if (p.zustand === 'error') return [`${p.name} hat eine Störung.`, p.meldung || 'Schau am Gerät nach.'];
  if (p.zustand === 'paused') return [`${p.name} macht Pause.`, p.meldung || 'Die Düse bleibt warm.'];
  if (p.zustand === 'preparing') return [`${p.name} bereitet vor.`, teil ? `Gleich kommt ${teil}.` : 'Gleich geht es los.'];
  if (p.zustand === 'printing') return [`${p.name} druckt${teil ? ` ${teil}` : ''}.`, p.fertigUm ? `Fertig um ${uhr(p.fertigUm)}.` : 'Die Restzeit ist noch offen.'];
  if (p.raeumen) return [p.zustand === 'cancelled' ? `${p.name} wurde abgebrochen.` : `${p.name} ist fertig.`, 'Die Platte ist noch voll.'];
  return [`${p.name} ist frei.`, p.danach ? 'Der nächste Auftrag wartet.' : 'Bereit für den nächsten Auftrag.'];
}

// Farbe je Werkzeug, sonst die des Filaments, das gerade läuft.
const spulenVon = (p) => p.filament.slice(0, 4).map((f) => ({ farbe: f.farbe || '#9AA5AD', aktiv: f.aktiv && p.filament.length > 1 }));
const farbeVon = (p, bahnen) => { const f = (p.filament.find((x) => x.aktiv) || p.filament[0])?.farbe || '#8C969F'; return (t) => (bahnen?.farben?.[t] || f); };
// Jedes Modell wird einmal geholt und bleibt, bis ein anderes gedruckt wird.
const lager = new Map();
export function useBahnen(p) {
  const [, neu] = useState(0), marke = p?.marke;
  useEffect(() => {
    if (!marke || lager.get(p.id)?.marke === marke) return undefined;
    let aus = false, uhr, mal = 0;
    const holen = async () => {
      try { const m = await anfrage(`modell?id=${encodeURIComponent(p.id)}&marke=${marke}`); if (m.vorschau) { m.bild = new Image(); m.bild.src = m.vorschau; await m.bild.decode(); } lager.set(p.id, m); if (!aus) neu((n) => n + 1); }
      catch { if (!aus && mal++ < 6) uhr = setTimeout(holen, 3000 * mal); }
    };
    holen(); return () => { aus = true; clearTimeout(uhr); };
  }, [p?.id, marke]);
  return marke && lager.get(p.id)?.marke === marke ? lager.get(p.id) : null;
}
export const mitTeil = (p) => druckt(p) || p.zustand === 'paused' || (p.raeumen && p.zustand !== 'offline');
const anteilVon = (p) => (p.raeumen && p.zustand === 'finished' ? 1 : (p.fortschritt ?? 0) / 100);

// Neu gezeichnet wird nur, wenn sich am Bild etwas ändert (stand) oder an der Größe.
function Leinwand({ zeichnen, stand, klasse, name, ...rest }) {
  const ref = useRef(), [m, setM] = useState(null);
  useEffect(() => { const b = new ResizeObserver(([e]) => setM({ w: e.contentRect.width, h: e.contentRect.height })); b.observe(ref.current); return () => b.disconnect(); }, []);
  useEffect(() => { let aus = false; document.fonts?.load('600 20px Geist').then(() => { if (!aus) setM((x) => x && { ...x }); }, () => {}); return () => { aus = true; }; }, []);
  useEffect(() => { if (!m?.w || !m.h) return; const c = ref.current, d = Math.min(3, devicePixelRatio || 1); c.width = m.w * d; c.height = m.h * d; const g = c.getContext('2d'); g.scale(d, d); zeichnen(g, m.w, m.h); }, [stand, m]);
  return html`<canvas ref=${ref} class=${klasse} role="img" aria-label=${name} ...${rest}></canvas>`;
}
export function DruckerBild({ p, nacht, klasse = 'druckerbild' }) {
  const bahnen = useBahnen(p), da = mitTeil(p), aktiv = druckt(p) || p.zustand === 'paused', spulen = spulenVon(p), licht = p.zustand !== 'offline' && p.licht !== false, art = bauform(p, useStand().config.druck.bild?.[p.id]), text = p.zustand === 'offline' ? '' : aktiv ? `${p.fortschritt ?? 0} %` : p.zustand === 'error' ? 'Störung' : p.raeumen ? (p.zustand === 'cancelled' ? 'Abbruch' : 'Fertig') : 'Frei';
  return html`<${Leinwand} klasse=${klasse} name=${`${p.name}, ${text}`} stand=${JSON.stringify([art, bahnen?.marke, p.zustand, p.fortschritt, spulen, licht, nacht, text, da])} zeichnen=${(g, w, h) => zeichneDrucker(g, w, h, { art, modell: da ? bahnen || BEISPIEL : null, anteil: anteilVon(p), farbe: farbeVon(p, bahnen), spulen, nacht, licht, zustand: aktiv ? 'druckt' : da ? 'fertig' : 'frei', lauf: 0.08, prozent: text })} />`;
}
export function ModellBild({ p, bahnen, nacht, klasse = 'druckerbild', fest }) {
  const [dreh, setDreh] = useState(0.5), zug = useRef(null);
  const hand = fest ? {} : { style: 'touch-action:pan-y;cursor:grab', onPointerDown: (e) => { zug.current = { x: e.clientX, d: dreh }; e.currentTarget.setPointerCapture(e.pointerId); }, onPointerMove: (e) => { if (zug.current) setDreh(zug.current.d + (e.clientX - zug.current.x) * 0.012); }, onPointerUp: () => { zug.current = null; }, onPointerCancel: () => { zug.current = null; } };
  return html`<${Leinwand} klasse=${klasse} name=${'Modell ' + kurz(p.datei)} ...${hand} stand=${JSON.stringify([bahnen.marke, p.fortschritt, p.zustand, p.filament, dreh, nacht])} zeichnen=${(g, w, h) => zeichneModell(g, w, h, { modell: bahnen, anteil: anteilVon(p), farbe: farbeVon(p, bahnen), dreh, nacht, platte: !fest })} />`;
}

const Mini = ({ p, nacht }) => { const bahnen = useBahnen(p); return bahnen && mitTeil(p) ? html`<${ModellBild} p=${p} bahnen=${bahnen} nacht=${nacht} fest klasse="mini" />` : html`<${DruckerBild} p=${p} nacht=${nacht} klasse="mini" />`; };

// Startseite: nur Drucker, die gerade etwas tun oder auf jemanden warten.
export function DruckKachel({ nacht }) {
  const s = useStand(), l = sichtbareDrucker(s).filter((p) => mitTeil(p) || p.zustand === 'error');
  if (!l.length) return null;
  return html`<section class="block" key="druck"><div class="btitel"><h2>Druck</h2><a href="#druck">Alle</a></div><div class="druckkarten">${l.map((p) => { const aktiv = druckt(p) || p.zustand === 'paused'; return html`<a class="karte druckkarte" key=${p.id} href=${'#druck/' + p.id}>
    <${Mini} p=${p} nacht=${nacht} />
    <span class="dk"><b>${kurz(p.datei) || p.name}</b><small>${p.name}${aktiv && p.fertigUm ? `, fertig um ${uhr(p.fertigUm)}` : p.raeumen ? ', Platte räumen' : ''}</small>${aktiv ? html`<span class="balken blau"><i style=${`width:${p.fortschritt ?? 0}%`}></i></span>` : ''}</span>
    <span class="dp">${aktiv ? `${p.fortschritt ?? 0} %` : p.zustand === 'error' ? 'Störung' : p.zustand === 'cancelled' ? 'Abbruch' : 'Fertig'}</span></a>`; })}</div></section>`;
}

function Kamera({ p }) {
  const [auf, setAuf] = useState(false), [zeit, setZeit] = useState(Date.now()), [weg, setWeg] = useState(false);
  useEffect(() => { setWeg(false); if (!auf) return undefined; setZeit(Date.now()); const u = setInterval(() => { if (!document.hidden) { setZeit(Date.now()); setWeg(false); } }, 10000); return () => clearInterval(u); }, [auf, p.id]);
  return html`<div class="kamera"><button class="knopf leer voll" aria-expanded=${auf ? 'true' : 'false'} onClick=${() => setAuf(!auf)}>${auf ? 'Kamera schließen' : 'Kamera zeigen'}</button>
    ${auf && (weg ? html`<p class="still" style="margin-top:12px">Gerade kommt kein Bild.</p>` : html`<img alt=${'Kamera von ' + p.name} src=${`api/kamera?id=${encodeURIComponent(p.id)}&t=${zeit}`} onError=${() => setWeg(true)} />`)}</div>`;
}

export function Druck({ nacht, ziel }) {
  const s = useStand(), alle = sichtbareDrucker(s), [wahl, setWahl] = useState(ziel || null), [frage, setFrage] = useState(null), [gesperrt, setGesperrt] = useState({}), [modell, setModell] = useState(false);
  const p = alle.find((x) => x.id === wahl) || alle.find(druckt) || alle.find((x) => x.zustand === 'paused' || x.raeumen) || alle[0];
  const bahnen = useBahnen(p), reihe = useRef(null);
  // Der gewählte Drucker bleibt in der Zeile sichtbar, ohne die Seite zu verschieben.
  useEffect(() => { const r = reihe.current, t = r?.querySelector('[aria-pressed=true]'); if (t) r.scrollLeft = t.offsetLeft - r.offsetLeft - (r.clientWidth - t.offsetWidth) / 2; }, [p?.id, alle.length]);
  useEffect(() => { if (p && !wahl) setWahl(p.id); }, [p?.id]);
  if (!p) return html`<main class="seite himmel schmal"><div class="kopf"><${Uhr} /></div><h1 class="titel">Kein Drucker gefunden.<br />PrintDock meldet sich nicht.</h1></main>`;
  const [eins, zwei] = saetze(p), aktiv = druckt(p) || p.zustand === 'paused';
  // Nach einem Befehl diesen Drucker kurz sperren, bis PrintDock einen neuen Stand meldet (höchstens 4 s).
  const stand = `${p.zustand}|${p.raeumen}|${p.licht}`, laeuft = gesperrt[p.id] === stand;
  const sperren = (id, wert) => setGesperrt((g) => ({ ...g, [id]: wert }));
  const senden = (befehl) => async () => { const id = p.id; sperren(id, stand); try { await anfrage('druck', 'POST', { id, befehl }); setTimeout(() => sperren(id, null), 4000); } catch (e) { sperren(id, null); melden(e.message); } };
  const taste = (text, befehl, leer, rueckfrage) => html`<button class=${'knopf' + (leer ? ' leer' : '')} disabled=${laeuft} onClick=${rueckfrage ? () => setFrage({ ...rueckfrage, tun: text, ja: senden(befehl) }) : senden(befehl)}>${text}</button>`;
  const tasten = [
    p.zustand === 'printing' && taste('Pause', 'pause'), p.zustand === 'paused' && taste('Weiterdrucken', 'resume'),
    aktiv && taste('Abbrechen', 'cancel', true, { titel: `Druck auf ${p.name} abbrechen?`, text: 'Der Druck lässt sich danach nicht fortsetzen.', gefahr: true }),
    !aktiv && p.raeumen && p.zustand !== 'offline' && taste('Platte ist frei', 'plate_clear', false, { titel: `Ist die Platte von ${p.name} leer?`, text: 'PrintDock darf danach den nächsten Druck starten.' })
  ].filter(Boolean);
  const e = mitSolasi() || vonHand() ? energieJetzt() : null, sonne = e && e.netz != null && e.netz <= 20 && e.solar != null && e.haus != null && e.solar >= e.haus;
  const mess = (re, name) => { const t = p.temps.find((x) => re.test(x.name) && x.ist != null); return t && [name, `${Math.round(t.ist)}°`, t.soll && Math.abs(t.soll - t.ist) > 3 ? `auf ${Math.round(t.soll)}°` : '']; };
  const werte = [p.schichten && ['Schicht', p.schicht ?? 0, `von ${p.schichten}`], mess(/düse|nozzle/i, 'Düse'), mess(/bett|bed/i, 'Bett'), mess(/kammer|chamber|bauraum/i, 'Kammer')].filter(Boolean);
  const zeilen = [...p.filament.filter((f) => f.aktiv || p.filament.length === 1).slice(0, 1).map((f) => ['Filament', html`${f.farbe && html`<i class="spule" style=${`background:${f.farbe}`}></i>`}${f.material || 'unbekannt'}${f.menge && `, ${f.menge} übrig`}`]),
    p.leistung != null && ['Leistung', `${Math.round(p.leistung)} W${sonne && p.leistung > 5 ? ', alles von der Sonne' : ''}`], p.danach && ['Danach', kurz(p.danach)], p.wartend > 0 && ['Warteschlange', p.wartend === 1 ? '1 Druck' : `${p.wartend} Drucke`]].filter(Boolean);
  return html`<main class="seite teilung druck">
    <div class="links druckraum">
      <div class="kopf"><${Uhr} /></div><h1 class="titel">${eins}<br />${zwei}</h1>
      <div class="druckwahl">${alle.length > 1 && html`<div class="pillen" ref=${reihe} role="group" aria-label="Drucker">${alle.map((x) => html`<button key=${x.id} class="pille" aria-pressed=${x.id === p.id ? 'true' : 'false'} onClick=${() => setWahl(x.id)}>${x.name}</button>`)}</div>`}
        </div>
      ${modell && bahnen && mitTeil(p) ? html`<${ModellBild} key=${'m' + p.id} p=${p} bahnen=${bahnen} nacht=${nacht} />` : html`<${DruckerBild} key=${'d' + p.id} p=${p} nacht=${nacht} />`}
      ${bahnen && mitTeil(p) && html`<div class="ansichtwahl" role="group" aria-label="Ansicht">${[[false, 'Drucker'], [true, 'Modell']].map(([w, t]) => html`<button key=${t} aria-pressed=${modell === w ? 'true' : 'false'} onClick=${() => setModell(w)}>${t}</button>`)}</div>`}
    </div>
    <div class="rechts"><section class="innen">
      <div class="druckstand"><span>${aktiv ? `${p.fortschritt ?? 0} %` : p.zustand === 'offline' ? 'Aus' : p.zustand === 'error' ? 'Störung' : p.raeumen ? 'Fertig' : 'Frei'}</span><span class="still">${aktiv ? dauer(p.restMin) : ''}</span></div>
      ${aktiv && html`<div class="balken blau" role="progressbar" aria-valuenow=${p.fortschritt ?? 0} aria-valuemin="0" aria-valuemax="100"><i style=${`width:${p.fortschritt ?? 0}%`}></i></div>`}
      ${aktiv && werte.length > 0 && html`<div class="messung">${werte.map(([a, b, c]) => html`<div key=${a}><span>${a}</span><b>${b}</b>${c && html`<small>${c}</small>`}</div>`)}</div>`}
      ${tasten.length > 0 && html`<div class="paar" style="margin-top:14px">${tasten}</div>`}
      <div class="liste-zeilen">${p.licht != null && p.zustand !== 'offline' && html`<div class="zeile"><span class="name">Licht</span><${Schalter} an=${p.licht} name=${'Licht ' + p.name} aus=${laeuft} onClick=${senden(p.licht ? 'light_off' : 'light_on')} /></div>`}
        ${zeilen.map(([a, b]) => html`<div class="zeile" key=${a}><span class="name still" style="flex:none;font-weight:400">${a}</span><span class="wert" style="flex:1">${b}</span></div>`)}</div>
      ${p.kamera && p.zustand !== 'offline' && html`<${Kamera} key=${p.id} p=${p} />`}
    </section></div>
    ${frage && html`<${Rueckfrage} titel=${frage.titel} text=${frage.text} tun=${frage.tun} gefahr=${frage.gefahr} ja=${frage.ja} zu=${() => setFrage(null)} />`}
  </main>`;
}
