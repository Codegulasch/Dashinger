import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, anfrage, melden, speichern, useEntwurf, alleRaeume, lichtAn, fensterOffen, feuchte, grad, kopie, an, da, gerName, haName, heizen, heizText, soll, zustand } from './kern.js';
import { Uhr, GeraetZeile, Zugeordnet, Schalter } from './teile.js';
import { SPALTEN, MIN_B, MIN_H, MAX_RAUM_H, rechtecke, mangel, geaendert, versuchen, freierPlatz, anbauPlatz, zeilen } from './raster.js';
import { Zeichnung, Beschriftung, beschreibung, lagestil } from './plan.js';
import { SYMBOLE, symbolVon } from './symbole.js';
import { MOEBEL, artNachName } from './moebel.js';
import { RaumMedien } from './medien.js';
import { Gruppen } from './kacheln.js';
import { MAX_GESCHOSSE, ziele, zuordnen } from './stockwerke.js';

const ARTEN = [['licht', 'Licht'], ['schalter', 'Schalter'], ['heizung', 'Heizung'], ['fenster', 'Fenster'], ['temperatur', 'Temperatur'], ['feuchte', 'Feuchte'], ['medien', 'Musik und Medien']];
const neueId = () => 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const leer = (lage) => ({ id: neueId(), name: 'Neuer Raum', ...lage, anbauten: [], seite: '', moebel: '', licht: [], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [], medien: [] });
const klemmen = (n, von, bis) => Math.max(von, Math.min(bis, n));
const GRIFFE = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function Raeume({ ziel, bearbeiten, nacht }) {
  const s = useStand(), entwurf = useEntwurf('haus'), namen = useEntwurf('namen'), symbole = useEntwurf('symbole'), haus = bearbeiten ? entwurf.d : s.config.haus, bau = bearbeiten;
  const wo = (h, id) => { for (let g = 0; g < h.length; g++) { const i = h[g].raeume.findIndex((r) => r.id === id); if (i >= 0) return { g, i, raum: h[g].raeume[i] }; } return null; };
  const [wahl, setWahl] = useState(ziel || haus[0].raeume[0].id), [teilWahl, setTeil] = useState(0), [laeuft, setLaeuft] = useState(false), [zieh, setZieh] = useState(null);
  const plan = useRef(), drag = useRef(null), ziehRef = useRef(null);
  useEffect(() => { if (ziel) setWahl(ziel); }, [ziel]);
  const o = wo(haus, wahl) || wo(haus, haus[0].raeume[0].id), geschoss = haus[o.g], raum = o.raum, raeume = alleRaeume(haus);
  const teil = Math.min(teilWahl, rechtecke(raum).length - 1);
  const waehlen = (id, i = 0) => { setWahl(id); setTeil(i); };
  const lichter = raeume.filter(lichtAn).length, offen = raeume.filter(fensterOffen);
  const aendern = (fn) => { const h = kopie(haus), ziel2 = fn(h); entwurf.setzen(h); if (ziel2) waehlen(ziel2); };
  const ersetzen = (neu) => aendern((h) => { const p = wo(h, neu.id); h[p.g].raeume[p.i] = neu; });
  const setz = (t) => ersetzen({ ...raum, ...t });
  const lage = (t) => { const neu = versuchen(geschoss.raeume, raum, teil, t); if (neu) ersetzen(neu); };
  const drafts = [entwurf, namen, symbole];
  const zu = () => { s.ungesichert = false; location.hash = '#raeume/' + (wo(s.config.haus, raum.id) ? raum.id : ''); };
  const verwerfen = () => { drafts.forEach((d) => d.verwerfen()); zu(); };
  const fertig = async () => {
    setLaeuft(true);
    try {
      if (drafts.some((d) => d.anders)) {
        drafts.forEach((d) => d.pruefen());
        await speichern({ ...(entwurf.anders && { haus: entwurf.d }), ...(namen.anders && { namen: namen.d }), ...(symbole.anders && { symbole: symbole.d }) });
        drafts.forEach((d) => d.verwerfen());
      }
      zu();
    } catch (e) { melden(e.message); }
    setLaeuft(false);
  };

  // ---------- Ziehen mit Maus und Finger ----------
  const start = (e) => {
    if (!bau || e.button > 0 || !plan.current) return;
    const griff = e.target.dataset?.griff, el = e.target.closest?.('.raum');
    if (!griff && !el) return;
    const id = griff ? raum.id : el.dataset.id, i = griff ? teil : Number(el.dataset.teil), r0 = geschoss.raeume.find((x) => x.id === id);
    // Mit dem Finger erst antippen, dann ziehen: so bleibt Wischen zum Blättern möglich.
    if (!r0 || (!griff && e.pointerType !== 'mouse' && id !== raum.id)) return;
    const rect = plan.current.getBoundingClientRect();
    drag.current = { art: griff || 'mitte', r0, i, px: e.clientX, py: e.clientY, k: rect.width / SPALTEN, bewegt: false };
    plan.current.setPointerCapture(e.pointerId);
    if (id !== raum.id || i !== teil) waehlen(id, i);
  };
  const bewegen = (e) => {
    const d = drag.current; if (!d) return;
    const dx = Math.round((e.clientX - d.px) / d.k), dy = Math.round((e.clientY - d.py) / d.k), { x, y, b, h } = rechtecke(d.r0)[d.i], a = d.art, n = { x, y, b, h };
    if (a === 'mitte') {
      // Der Hauptteil nimmt die Anbauten mit, ein Anbau lässt sich allein verschieben.
      const teile = d.i === 0 ? rechtecke(d.r0) : [{ x, y, b, h }];
      n.x = x + klemmen(dx, -Math.min(...teile.map((t) => t.x)), SPALTEN - Math.max(...teile.map((t) => t.x + t.b))); n.y = y + Math.max(dy, -Math.min(...teile.map((t) => t.y)));
    } else {
      if (a.includes('w')) { n.x = klemmen(x + dx, 0, x + b - MIN_B); n.b = x + b - n.x; }
      if (a.includes('e')) n.b = klemmen(b + dx, MIN_B, SPALTEN - x);
      if (a.includes('n')) { n.y = klemmen(y + dy, 0, y + h - MIN_H); n.h = y + h - n.y; }
      if (a.includes('s')) n.h = klemmen(h + dy, MIN_H, MAX_RAUM_H);
    }
    if (n.x !== x || n.y !== y || n.b !== b || n.h !== h) d.bewegt = true;
    // Beim Ändern der Größe bleiben die Anbauten stehen.
    const neu = a !== 'mitte' && d.i === 0 ? { ...d.r0, ...n } : geaendert(d.r0, d.i, n);
    ziehRef.current = { raum: neu, ok: !mangel(geschoss.raeume, neu) }; setZieh(ziehRef.current);
  };
  const loslassen = (abbruch) => {
    const d = drag.current, z = ziehRef.current; drag.current = null; ziehRef.current = null; setZieh(null);
    // Auf belegtem Platz springt der Raum zurück.
    if (!abbruch && d?.bewegt && z?.ok) ersetzen(z.raum);
  };
  const taste = (e) => {
    if (!bau || !e.key.startsWith('Arrow')) return;
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], t = rechtecke(raum)[teil];
    e.preventDefault(); lage(e.shiftKey ? { b: t.b + dx, h: t.h + dy } : { x: t.x + dx, y: t.y + dy });
  };

  const anzeige = zieh ? geschoss.raeume.map((r) => (r.id === zieh.raum.id ? zieh.raum : r)) : geschoss.raeume;
  // In der Ansicht fallen leere Zeilen oben weg. Beim Bearbeiten haben alle Geschosse dieselbe Höhe, damit sie übereinander passen.
  const y0 = bau ? 0 : Math.min(...anzeige.flatMap((r) => rechtecke(r).map((t) => t.y)));
  const zl = bau ? Math.max(12, zeilen(haus.flatMap((g) => g.raeume)), zeilen(anzeige)) + 6 : zeilen(anzeige) - y0;
  const kann = (t) => Boolean(versuchen(geschoss.raeume, raum, teil, t));
  const sel = rechtecke(anzeige.find((r) => r.id === raum.id))[teil];
  return html`<main class="seite himmel teilung"><div class="links">
    <div class="kopf">${bau ? html`<button class="taste" onClick=${verwerfen}>Verwerfen</button><button class="taste" disabled=${laeuft} onClick=${fertig}>Fertig</button>` : html`<${Uhr} /><a class="taste" href=${`#raeume/${raum.id}/bearbeiten`}>Bearbeiten</a>`}</div>
    <h1 class="titel">${bau ? 'Räume bearbeiten.' : lichter === 0 ? 'Alle Lichter sind aus.' : lichter === 1 ? 'In einem Raum ist Licht an.' : `In ${lichter} Räumen ist Licht an.`}<br />${bau ? 'Tippe einen Raum an.' : offen.length === 1 ? `Fenster offen: ${offen[0].name}.` : offen.length ? `Fenster offen in ${offen.length} Räumen.` : raeume.some((r) => r.fenster.length) ? 'Alle Fenster sind zu.' : ''}</h1>
    <div class="innen">
      <div class="pillen" role="group" aria-label="Geschoss" style="margin-top:14px">${haus.map((g, i) => html`<button key=${g.id} class="pille" aria-pressed=${i === o.g ? 'true' : 'false'} onClick=${() => waehlen(g.raeume[0].id)}>${g.name || 'Geschoss'}</button>`)}
        ${bau && haus.length < MAX_GESCHOSSE && html`<button class="pille neu" onClick=${() => aendern((h) => { const r = leer({ x: 0, y: 0, b: 10, h: 8 }); h.push({ id: neueId() + 'g', name: 'Neu', spalten: SPALTEN, raeume: [r] }); return r.id; })}>Geschoss dazu</button>`}</div>
      <div class="planrahmen"><div ref=${plan} class=${'plan' + (bau ? ' bau' : '')} style=${`aspect-ratio:${SPALTEN}/${zl};--zeilen:${zl}`} onPointerDown=${start} onPointerMove=${bewegen} onPointerUp=${() => loslassen(false)} onPointerCancel=${() => loslassen(true)}>
        <${Zeichnung} raeume=${anzeige} wahl=${raum.id} nacht=${nacht} y0=${y0} zeilen=${zl} aussen=${geschoss.aussen} schatten=${bau ? haus.filter((g) => g !== geschoss).map((g) => g.raeume) : []} nein=${zieh && !zieh.ok ? zieh.raum.id : null} />
        ${anzeige.flatMap((r) => rechtecke(r).map((t, i) => html`<button key=${r.id + ':' + i} class="raum" data-id=${r.id} data-teil=${i} aria-pressed=${r.id === raum.id ? 'true' : 'false'} aria-label=${i ? null : beschreibung(r)} aria-hidden=${i ? 'true' : null} tabindex=${i ? -1 : null}
          onClick=${() => waehlen(r.id, i)} onKeyDown=${taste} style=${lagestil(t, y0, zl)}></button>`))}
        ${anzeige.map((r) => html`<${Beschriftung} key=${'b' + r.id} raum=${r} nacht=${nacht} y0=${y0} zeilen=${zl} />`)}
        ${bau && html`<div class="rahmen" key="rahmen" style=${lagestil(sel, y0, zl)}>${GRIFFE.map((g) => html`<i key=${g} class=${'griff ' + g} data-griff=${g}></i>`)}</div>`}</div></div>
    </div></div>
    <div class="rechts">${bau ? html`<${Werkbank} ...${{ haus, o, raum, teil, setTeil, geschoss, aendern, ersetzen, setz, lage, kann, wo, namen, symbole }} />` : html`<${Raum} r=${raum} />
      <div class="innen" style="margin-top:auto;padding-top:24px"><button class="knopf" style="width:100%" disabled=${!lichter} onClick=${() => anfrage('alles-aus', 'POST', {}).catch((e) => melden(e.message))}>Alle Lichter aus</button></div>`}</div>
  </main>`;
}

function Raum({ r }) {
  const stand = useStand().config, spieler = RaumMedien({ ids: r.medien || [] });
  const f = feuchte(r), mehrere = (l, text, id) => (l.length > 1 || gerName(id) !== haName(id) ? gerName(id) : text), nichts = !ARTEN.some(([a]) => r[a].length) && !stand.kacheln.some((g) => g.ort === r.id);
  const gruppe = (titel, zeilen) => zeilen.length > 0 && html`<div class="raumgruppe" key=${titel}><h3>${titel}</h3><div class="karte liste">${zeilen}</div></div>`;
  return html`<section class="raumkopf raumteil"><div class="btitel raumname"><h2>${r.name}</h2><span>${f != null && Math.round(f) + ' % Feuchte'}</span></div>
    ${gruppe('Licht', r.licht.map((id) => html`<${GeraetZeile} key=${id} id=${id} name=${mehrere(r.licht, 'Licht', id)} />`))}
    ${gruppe('Klima', [...r.heizung.map((id) => { const z = zustand(id), ok = da(id), w = soll(id); return html`<div class="zeile" key=${id} style="min-height:60px"><span class="name">${mehrere(r.heizung, 'Heizung', id)}<span class="neben">${heizText(id)}</span></span>
      <button class="rund" aria-label="Kälter" disabled=${!ok} onClick=${() => heizen(id, -1)}>−</button><span style="min-width:52px;text-align:center;font-size:20px">${ok && z.z === 'off' && w == null ? 'aus' : grad(w ?? null) || '–'}</span><button class="rund" aria-label="Wärmer" disabled=${!ok} onClick=${() => heizen(id, 1)}>+</button></div>`; }),
      ...r.fenster.map((id) => html`<div class="zeile" key=${id}><span class="name">${mehrere(r.fenster, 'Fenster', id)}</span><span class="wert" style="font-weight:400">${!da(id) ? 'nicht erreichbar' : an(id) ? 'offen' : 'zu'}</span></div>`)])}
    ${gruppe('Geräte', r.schalter.map((id) => html`<${GeraetZeile} key=${id} id=${id} name=${gerName(id)} />`))}
    ${spieler?.length > 0 && gruppe('Musik und Medien', spieler)}<div class="raumkacheln"><${Gruppen} ort=${r.id} /></div>
    ${nichts && html`<div class="karte liste"><p class="still zeile" style="font-size:16px;font-weight:400;padding:12px 0">Hier ist noch kein Gerät zugeordnet. Über „Bearbeiten“ holst du welche aus Home Assistant dazu.</p></div>`}</section>`;
}

// Name eines Geräts in Dashinger. Leeren stellt den Namen aus Home Assistant wieder her.
function NameFeld({ id, namen }) {
  const [text, setText] = useState(null), eigen = namen.d[id], anzeige = eigen || haName(id);
  const setzen = (w) => { const n = { ...namen.d }; if (w.trim() && w.trim() !== haName(id)) n[id] = w; else delete n[id]; namen.setzen(n); };
  return html`<label class="feld">${haName(id)}<input maxlength="40" value=${text ?? anzeige} onFocus=${() => setText(anzeige)} onBlur=${() => { setText(null); if (eigen && eigen !== eigen.trim()) setzen(eigen.trim()); }} onInput=${(e) => { setText(e.target.value); setzen(e.target.value); }} /></label>`;
}

const SEITEN = [['', 'Automatisch'], ['o', 'Oben'], ['r', 'Rechts'], ['u', 'Unten'], ['l', 'Links']];

function Werkbank({ haus, o, raum, teil, setTeil, geschoss, aendern, ersetzen, setz, lage, kann, wo, namen, symbole }) {
  const anzahl = geschoss.raeume.length, geraete = ARTEN.flatMap(([a]) => raum[a]).filter((id, i, l) => l.indexOf(id) === i);
  const nehmen = (h) => { const p = wo(h, raum.id); h[p.g].raeume.splice(p.i, 1); return p; };
  const neuerPlatz = freierPlatz(geschoss.raeume), anbau = anbauPlatz(geschoss.raeume, raum), t = rechtecke(raum)[teil];
  const tasten = (liste) => liste.map(([text, name, ziel]) => html`<button class="kachel" aria-label=${name} disabled=${!kann(ziel)} onClick=${() => lage(ziel)}>${text}</button>`);
  const ohne = () => ({ ...raum, anbauten: raum.anbauten.filter((_, i) => i !== teil - 1) });
  return html`<section class="innen" style="margin-top:4px">
    <label class="feld">Raum<input maxlength="30" value=${raum.name} onInput=${(e) => setz({ name: e.target.value })} /></label>
    <p class="still" style="font-size:15px;margin-top:14px">Zieh den Raum, wohin du willst, und zieh an Kanten und Ecken für die Größe. Für Ecken und L-Formen: „Fläche anbauen“, dann den Anbau antippen und ziehen. Statt Ziehen gehen auch die Tasten (am Raum auch die Pfeiltasten, mit Umschalt für die Größe).</p>
    <div class="vier" style="margin-top:10px">${tasten([['←', 'Nach links', { x: t.x - 1 }], ['→', 'Nach rechts', { x: t.x + 1 }], ['↑', 'Nach oben', { y: t.y - 1 }], ['↓', 'Nach unten', { y: t.y + 1 }]])}</div>
    <div class="vier worte" style="margin-top:8px">${tasten([['Schmaler', 'Schmaler', { b: t.b - 1 }], ['Breiter', 'Breiter', { b: t.b + 1 }], ['Niedriger', 'Niedriger', { h: t.h - 1 }], ['Höher', 'Höher', { h: t.h + 1 }]])}</div>
    <div class="paar" style="margin-top:8px"><button class="kachel" disabled=${!anbau} onClick=${() => { ersetzen({ ...raum, anbauten: [...(raum.anbauten || []), anbau] }); setTeil((raum.anbauten || []).length + 1); }}>Fläche anbauen</button>
      ${teil > 0 && html`<button class="kachel" disabled=${Boolean(mangel(geschoss.raeume, ohne()))} onClick=${() => { ersetzen(ohne()); setTeil(0); }}>Anbau entfernen</button>`}</div>
    <label class="feld">Stockwerk oder Außenbereich<select data-ort value=${geschoss.id} onChange=${(e) => { const wert = e.target.value; aendern((h) => { if (!zuordnen(h, raum.id, wert, neueId() + 'g')) { melden('Dort ist kein Platz mehr.'); return null; } return raum.id; }); }}>${ziele(haus).map((z) => html`<option key=${z.wert} value=${z.wert} selected=${z.wert === geschoss.id}>${z.neu ? z.name + ' (neu)' : z.name}</option>`)}</select></label>
    <div class="abschnitt" style="margin-top:20px"><p class="still" style="font-size:15px;margin-bottom:8px">Geräte aus Home Assistant</p>${ARTEN.map(([art, name]) => html`<${Zugeordnet} key=${raum.id + art} name=${name} art=${art} ids=${raum[art]} hinweis=${raum.name} setzen=${(ids) => setz({ [art]: ids })} />`)}</div>
    <label class="feld">Möbel im Grundriss<select data-moebel value=${raum.moebel || ''} onChange=${(e) => setz({ moebel: e.target.value })}><option value="">Automatisch nach Raumname (${artNachName(raum.name) ? MOEBEL[artNachName(raum.name)][0] : 'keine'})</option>${Object.entries(MOEBEL).map(([k, [n]]) => html`<option key=${k} value=${k}>${n}</option>`)}<option value="keine">Keine</option></select></label>
    ${raum.fenster.length > 0 && html`<label class="feld">Fenster an der Wand<select value=${raum.seite || ''} onChange=${(e) => setz({ seite: e.target.value })}>${SEITEN.map(([w, n]) => html`<option key=${w} value=${w}>${n}</option>`)}</select></label>`}
    ${geraete.length > 0 && html`<div class="abschnitt" style="margin-top:20px"><p class="still" style="font-size:15px">Namen in Dashinger</p><p class="still" style="font-size:14px">Gilt überall in Dashinger, nicht in Home Assistant. Leeren stellt den Namen von dort wieder her.</p>${geraete.map((id) => html`<${NameFeld} key=${raum.id + id} id=${id} namen=${namen} />`)}</div>`}
    ${raum.schalter.length > 0 && html`<div class="abschnitt" style="margin-top:20px"><p class="still" style="font-size:15px">Symbole im Grundriss, solange das Gerät läuft</p>${raum.schalter.map((id) => html`<label key=${raum.id + id} class="feld">${namen.d[id] || haName(id)}<select data-symbol-fuer=${id} value=${symbole.d[id] || ''} onChange=${(e) => { const n = { ...symbole.d }; if (e.target.value) n[id] = e.target.value; else delete n[id]; symbole.setzen(n); }}>
      <option value="">Automatisch (${SYMBOLE[symbolVon(namen.d[id] || haName(id))][0]})</option>${Object.entries(SYMBOLE).map(([k, [n]]) => html`<option key=${k} value=${k}>${n}</option>`)}<option value="keins">Keins</option></select></label>`)}</div>`}
    <div class="paar" style="margin-top:16px"><button class="knopf" disabled=${!neuerPlatz || anzahl >= 30} onClick=${() => aendern((h) => { const r = leer(neuerPlatz); h[o.g].raeume.push(r); return r.id; })}>Raum dazu</button><button class="knopf rot" disabled=${anzahl < 2} onClick=${() => aendern((h) => { nehmen(h); return h[o.g].raeume[0].id; })}>Raum löschen</button></div>
    <label class="feld" style="margin-top:28px">Geschoss<input maxlength="24" value=${geschoss.name} onInput=${(e) => aendern((h) => { h[o.g].name = e.target.value; })} /></label>
    <div class="zeile" style="margin-top:8px"><span class="name">Außenbereich<span class="neben unter">Ohne Wände und Möbel, zählt nicht zur Hausfassade</span></span><${Schalter} an=${Boolean(geschoss.aussen)} name="Außenbereich" onClick=${() => aendern((h) => { if (h[o.g].aussen) delete h[o.g].aussen; else h[o.g].aussen = true; })} /></div>
    <div class="paar" style="margin-top:12px"><button class="knopf leer" disabled=${o.g === 0} onClick=${() => aendern((h) => { [h[o.g - 1], h[o.g]] = [h[o.g], h[o.g - 1]]; })}>Weiter nach vorn</button><button class="knopf rot" disabled=${haus.length < 2} onClick=${() => aendern((h) => { h.splice(o.g, 1); return h[0].raeume[0].id; })}>Geschoss löschen</button></div>
  </section>`;
}
