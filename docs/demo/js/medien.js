// Musik und Medien: alles, was Home Assistant als Player kennt.
import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, anfrage, melden, speichern, modul, neu, s as stand } from './kern.js';
import { Uhr, Schalter, Regler } from './teile.js';

const P = { spielen: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', weiter: 'M6 5v14l9-7zM16 5h2.500v14H16z', zurueck: 'M18 5v14l-9-7zM5.500 5H8v14H5.500z' };
const L = { zufall: 'M3 7h3.500c5 0 6 10 11 10H21M18.500 14.500 21 17l-2.500 2.500M3 17h3.500c1.700 0 2.900-1.200 3.900-2.700M13.600 9.700c1-1.500 2.200-2.700 3.900-2.700H21M18.500 4.500 21 7l-2.500 2.500', wiederholen: 'M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20M17 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4M7 21l-3-3 3-3', laut: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11', leise: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 10l4 4M20 10l-4 4', suche: 'M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.300 15.300 20 20', stern: 'M12 4l2.400 5 5.500.700-4 3.800 1 5.500-4.900-2.700L7.100 19l1-5.500-4-3.800 5.500-.700z' };
const Voll = ({ n, g = 24 }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" width=${g} height=${g} fill="currentColor"><path d=${P[n]} /></svg>`;
const Linie = ({ n, g = 22, voll }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" width=${g} height=${g} fill=${voll ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"><path d=${L[n]} /></svg>`;
const uhr = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
const kennung = () => 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

export const sichtbar = (s = stand) => (s.medien || []).filter((p) => !s.config.medien.aus.includes(p.id));
export const mitMedien = (s = stand) => modul('medien') && sichtbar(s).length > 0;
const laeuft = (p) => ['playing', 'buffering'].includes(p.z);
const RANG = (p) => (laeuft(p) ? 0 : p.z === 'paused' && p.titel ? 1 : p.da ? 2 : 3);
const sortiert = (l) => [...l].sort((a, b) => RANG(a) - RANG(b));
const LAGE = { playing: 'spielt', buffering: 'lädt', paused: 'pausiert', idle: 'bereit', on: 'an', off: 'aus', standby: 'Standby' };
const zeile = (p) => (!p.da ? 'nicht erreichbar' : laeuft(p) || p.z === 'paused' ? [p.titel, p.wer].filter(Boolean).join(' · ') || LAGE[p.z] : LAGE[p.z] || 'bereit');

// Die Anzeige springt sofort um, bis Home Assistant den neuen Stand meldet.
const tun = async (p, was, wert, vor) => {
  const alt = stand.medien;
  if (vor) { stand.medien = alt.map((x) => (x.id === p.id ? { ...x, ...vor } : x)); neu(); }
  try { await anfrage('medien', 'POST', { id: p.id, tun: was, wert }); } catch (e) { stand.medien = alt; neu(); melden(e.message); }
};
const kannSpielen = (p) => laeuft(p) ? p.kann.includes('pause') || p.kann.includes('stopp') : p.kann.includes('spielen');
const umschalten = (p) => (laeuft(p) ? tun(p, p.kann.includes('pause') ? 'pause' : 'stopp', undefined, { z: 'paused', pos: jetzigePos(p), um: Date.now() }) : tun(p, 'spielen', undefined, { z: 'playing', um: Date.now() }));
const jetzigePos = (p) => (p.pos == null ? null : Math.min(p.dauer || 1e9, p.pos + (laeuft(p) && p.um ? Math.max(0, (Date.now() - p.um) / 1000) : 0)));

export function Cover({ p, k, name, klasse = '' }) {
  const [weg, setWeg] = useState(''), quelle = p ? p.bild && `api/medien/bild?id=${encodeURIComponent(p.id)}&v=${p.bild}` : k && `api/medien/bild?k=${k}`;
  return html`<span class=${'cover ' + klasse}>${quelle && weg !== quelle ? html`<img src=${quelle} alt="" loading="lazy" onError=${() => setWeg(quelle)} />` : html`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 18V6l10-2v11.500" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="16.500" cy="15.500" r="2.500" /></svg>`}</span>`;
}
const Taste = ({ p, g = 24, klasse = 'rund' }) => html`<button class=${klasse} aria-label=${(laeuft(p) ? 'Pause ' : 'Abspielen ') + p.name} disabled=${!p.da || !kannSpielen(p)} onClick=${() => umschalten(p)}><${Voll} n=${laeuft(p) ? 'pause' : 'spielen'} g=${g} /></button>`;

function Lauf({ p }) {
  const [, tick] = useState(0), [zieht, setZieht] = useState(null);
  useEffect(() => { if (!laeuft(p)) return undefined; const u = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(u); }, [p.z]);
  if (!p.dauer || p.pos == null) return html`<div class="lauf leer"></div>`;
  const w = zieht ?? jetzigePos(p), q = Math.min(100, w / p.dauer * 100);
  return html`<div class="lauf"><input type="range" class="regler dunkel" min="0" max=${Math.round(p.dauer)} value=${Math.round(w)} disabled=${!p.kann.includes('spulen')} aria-label="Stelle im Titel" style=${`--p:${q}%`} onInput=${(e) => setZieht(Number(e.target.value))} onChange=${(e) => { const n = Number(e.target.value); setZieht(null); tun(p, 'spulen', n, { pos: n, um: Date.now() }); }} /><div><span>${uhr(w)}</span><span>${uhr(p.dauer)}</span></div></div>`;
}
const Laut = ({ p }) => p.kann.includes('laut') && p.laut != null && html`<div class="lautstaerke"><button class="rund ohne" aria-label=${p.stumm ? 'Ton an' : 'Stumm'} disabled=${!p.da || !p.kann.includes('stumm')} onClick=${() => tun(p, 'stumm', !p.stumm, { stumm: !p.stumm })}><${Linie} n=${p.stumm ? 'leise' : 'laut'} /></button><${Regler} wert=${p.stumm ? 0 : p.laut} name=${'Lautstärke ' + p.name} aus=${!p.da} fertig=${(w) => tun(p, 'laut', w, { laut: w, stumm: false })} /><span class="neben">${p.stumm ? 'stumm' : p.laut + ' %'}</span></div>`;

function Fenster({ titel, zu, kopf, children }) {
  const d = useRef(); useEffect(() => { d.current.showModal(); }, []);
  return html`<dialog ref=${d} aria-label=${titel} onCancel=${(e) => { e.preventDefault(); zu(); }} onClick=${(e) => { if (e.target === d.current) zu(); }}><div class="wahl"><div class="oben"><h2>${titel}</h2><button class="taste" style="height:44px;font-weight:600" onClick=${zu}>Schließen</button></div>${kopf && html`<div class="innen">${kopf}</div>`}<div class="liste">${children}</div></div></dialog>`;
}
const merken = async (f) => { const m = stand.config.medien; try { await speichern({ medien: { ...m, favoriten: [...m.favoriten, { id: kennung(), ...f }].slice(-40) } }); melden('Zu den Favoriten gelegt.'); } catch (e) { melden(e.message); } };

function Mediathek({ p, zu }) {
  const [weg, setWeg] = useState([{ titel: p.name }]), [seite, setSeite] = useState(null), [fehler, setFehler] = useState(''), [suche, setSuche] = useState(''), hier = weg.at(-1), nr = useRef(0);
  const laden = (u) => { const n = ++nr.current; setSeite(null); setFehler(''); anfrage('medien/stoebern?' + new URLSearchParams({ id: p.id, ...u })).then((r) => n === nr.current && setSeite(r), (e) => n === nr.current && setFehler(e.message)); };
  useEffect(() => { laden(hier.suche ? { suche: hier.suche, ...(hier.typ != null && { typ: hier.typ, inhalt: hier.inhalt }) } : hier.typ != null ? { typ: hier.typ, inhalt: hier.inhalt } : {}); }, [weg]);
  const start = async (x) => { try { await anfrage('medien/starten', 'POST', { id: p.id, typ: x.typ, inhalt: x.inhalt }); melden(`${x.titel} startet auf ${p.quelle || p.name}.`); zu(); } catch (e) { melden(e.message); } };
  const suchen = (e) => { e.preventDefault(); if (suche.trim()) setWeg([...weg.filter((w) => !w.suche), { titel: `„${suche.trim()}“`, suche: suche.trim(), typ: seite?.typ ?? hier.typ, inhalt: seite?.inhalt ?? hier.inhalt }]); };
  return html`<${Fenster} titel="Mediathek" zu=${zu} kopf=${html`${p.kann.includes('suchen') && html`<form onSubmit=${suchen}><input class="suche" type="search" placeholder=${'In ' + p.name + ' suchen'} aria-label="Musik suchen" value=${suche} onInput=${(e) => setSuche(e.target.value)} /></form>`}
      <div class="brot">${weg.map((w, i) => html`<button key=${i} disabled=${i === weg.length - 1} onClick=${() => setWeg(weg.slice(0, i + 1))}>${w.titel}</button>`)}</div>`}>
    ${fehler && html`<p class="still" role="alert" style="padding:16px 0">${fehler}</p>`}${!seite && !fehler && html`<p class="still" style="padding:16px 0">Wird geladen …</p>`}
    ${seite && !seite.liste.length && html`<p class="still" style="padding:16px 0">Hier ist nichts.</p>`}
    ${(seite?.liste || []).map((x, i) => html`<div class="medium" key=${weg.length + ':' + i}><button class="haupt" onClick=${() => (x.auf ? setWeg([...weg, x]) : x.start && start(x))} disabled=${!x.auf && !x.start}><${Cover} k=${x.bild} klasse="klein" /><span>${x.titel}</span></button>
      ${x.start && html`<button class="rund ohne" aria-label=${x.titel + ' merken'} onClick=${() => merken({ name: x.titel.slice(0, 60) || 'Favorit', player: p.id, typ: x.typ, inhalt: x.inhalt, quelle: p.quelle })}><${Linie} n="stern" /></button><button class="rund" aria-label=${x.titel + ' abspielen'} onClick=${() => start(x)}><${Voll} n="spielen" g="20" /></button>`}</div>`)}
  <//>`;
}
const ANBIETER = [['standard', 'Standard'], ['spotify', 'Spotify'], ['amazon', 'Amazon Music'], ['tunein', 'TuneIn Radio']];
function Wunsch({ p, zu }) {
  const [t, setT] = useState(''), [a, setA] = useState('standard'), [geht, setGeht] = useState(false);
  const los = async (e) => { e.preventDefault(); setGeht(true); try { await anfrage('medien/starten', 'POST', { id: p.id, wunsch: t, anbieter: a }); melden(`${p.name} sucht „${t.trim()}“.`); zu(); } catch (x) { melden(x.message); setGeht(false); } };
  return html`<${Fenster} titel="Musik wünschen" zu=${zu}><form onSubmit=${los}><p class="still">${p.name} spielt, was du schreibst, so als hättest du es gesagt.</p>
    <label class="feld">Was soll laufen?<input required maxlength="60" placeholder="Playlist, Interpret, Titel oder Sender" value=${t} onInput=${(e) => setT(e.target.value)} /></label>
    <p class="still" style="font-size:15px;margin:14px 0 8px">Von wo?</p><div class="pillen" role="group" aria-label="Musikdienst">${ANBIETER.map(([k, n]) => html`<button type="button" key=${k} class="pille" aria-pressed=${a === k ? 'true' : 'false'} onClick=${() => setA(k)}>${n}</button>`)}</div>
    <button class="knopf voll" disabled=${geht || !t.trim()}>Abspielen</button><button type="button" class="knopf leer voll" disabled=${!t.trim()} onClick=${() => { merken({ name: t.trim(), player: p.id, wunsch: t.trim(), anbieter: a }); }}>Als Favorit merken</button></form><//>`;
}
function Durchsage({ alle, erst, zu }) {
  const l = alle.filter((x) => x.ansage), [t, setT] = useState(''), [an, setAn] = useState(erst?.ansage ? [erst.id] : l.map((x) => x.id)), [geht, setGeht] = useState(false);
  const los = async (e) => { e.preventDefault(); setGeht(true); try { await anfrage('medien/ansagen', 'POST', { ziele: an, text: t }); melden('Durchsage ist raus.'); zu(); } catch (x) { melden(x.message); setGeht(false); } };
  return html`<${Fenster} titel="Durchsage" zu=${zu}><form onSubmit=${los}><label class="feld" style="margin-top:0">Text<input required maxlength="500" placeholder="Essen ist fertig" value=${t} onInput=${(e) => setT(e.target.value)} /></label>
    <div class="zeile" style="border:0;margin-top:10px"><span class="name still">${an.length === l.length ? 'Alle Geräte' : `${an.length} von ${l.length} Geräten`}</span><button type="button" class="taste-text" onClick=${() => setAn(an.length === l.length ? [] : l.map((x) => x.id))}>${an.length === l.length ? 'Keins' : 'Alle'}</button></div>
    ${l.map((x) => html`<button type="button" key=${x.id} class="geraet" aria-pressed=${an.includes(x.id) ? 'true' : 'false'} onClick=${() => setAn(an.includes(x.id) ? an.filter((i) => i !== x.id) : [...an, x.id])}><i class="haken"></i><span>${x.name}</span></button>`)}
    <button class="knopf voll" disabled=${geht || !t.trim() || !an.length}>Durchsagen</button></form><//>`;
}
function Quellen({ p, alle, zu }) {
  const gruppen = p.kann.includes('gruppe') ? alle.filter((x) => x.id !== p.id && x.kann.includes('gruppe')) : [];
  return html`<${Fenster} titel=${p.art === 'spotify' ? 'Gerät für Spotify' : 'Ausgabe'} zu=${zu}>
    ${p.quellen.map((q) => html`<button key=${q} class="geraet" aria-pressed=${q === p.quelle ? 'true' : 'false'} onClick=${() => { tun(p, 'quelle', q, { quelle: q }); zu(); }}><i class="haken"></i><span>${q}</span></button>`)}
    ${p.art === 'spotify' && html`<p class="still" style="font-size:14px;margin-top:14px">Fehlt ein Gerät? Spotify kennt nur, was vor Kurzem wach war. Einmal dort kurz etwas abspielen hilft.</p>`}
    ${gruppen.length > 0 && html`<h2 class="klein" style="margin:20px 0 4px">Zusammen spielen mit</h2>${gruppen.map((x) => { const mit = p.gruppe.includes(x.id); return html`<div class="zeile" key=${x.id}><span class="name">${x.name}</span><${Schalter} an=${mit} name=${x.name + ' dazu'} onClick=${() => (mit ? tun(x, 'allein') : tun(p, 'gruppe', [...p.gruppe, x.id], { gruppe: [...p.gruppe, x.id] }))} /></div>`; })}`}<//>`;
}

export const starten = async (f) => { try { await anfrage('medien/starten', 'POST', f.wunsch ? { id: f.player, wunsch: f.wunsch, anbieter: f.anbieter } : { id: f.player, typ: f.typ, inhalt: f.inhalt, ...(f.quelle && { quelle: f.quelle }) }); melden(`${f.name} startet.`); } catch (e) { melden(e.message); } };
export function Favoriten({ max, alle }) {
  const s = useStand(), [bau, setBau] = useState(false), da = new Map(alle.map((p) => [p.id, p])), l = s.config.medien.favoriten.filter((f) => da.has(f.player)).slice(0, max);
  const weg = (f) => speichern({ medien: { ...s.config.medien, favoriten: s.config.medien.favoriten.filter((x) => x.id !== f.id) } }).catch((e) => melden(e.message));
  if (!l.length) return null;
  return html`<section class="block"><div class="btitel"><h2>Favoriten</h2>${!max && html`<button class="taste-text" style="font-size:14px;min-height:0" onClick=${() => setBau(!bau)}>${bau ? 'Fertig' : 'Ändern'}</button>`}</div><div class="kacheln">${l.map((f) => html`<button key=${f.id} class="karte favorit" onClick=${() => (bau ? weg(f) : starten(f))} aria-label=${bau ? f.name + ' entfernen' : f.name + ' abspielen'}><b>${f.name}</b><small>${bau ? 'Entfernen' : f.quelle || da.get(f.player).name}</small></button>`)}</div></section>`;
}

export function Medien({ ziel }) {
  const s = useStand(), alle = sortiert(sichtbar(s)), [wahl, setWahl] = useState(ziel || alle[0].id), [auf, setAuf] = useState('');
  useEffect(() => { if (ziel) setWahl(ziel); }, [ziel]);
  const p = alle.find((x) => x.id === wahl) || alle[0], an = alle.filter(laeuft), aktiv = laeuft(p) || (p.z === 'paused' && p.titel);
  const zeigt = html`<div class="spieler"><${Cover} p=${p} klasse="gross" key=${p.id + p.bild} /><div class="was"><h2>${aktiv && p.titel ? p.titel : p.name}</h2><p class="still">${aktiv ? [p.wer, p.album].filter(Boolean).join(' · ') || p.name : zeile(p)}</p></div>
    <${Lauf} p=${p} key=${'l' + p.id} />
    <div class="knoepfe"><button class="rund ohne" aria-label="Zufällige Reihenfolge" aria-pressed=${p.zufall ? 'true' : 'false'} disabled=${!p.kann.includes('zufall')} onClick=${() => tun(p, 'zufall', !p.zufall, { zufall: !p.zufall })}><${Linie} n="zufall" /></button>
      <button class="rund ohne" aria-label="Zurück" disabled=${!p.kann.includes('zurueck')} onClick=${() => tun(p, 'zurueck')}><${Voll} n="zurueck" /></button><${Taste} p=${p} g="30" klasse="spieltaste" /><button class="rund ohne" aria-label="Weiter" disabled=${!p.kann.includes('weiter')} onClick=${() => tun(p, 'weiter')}><${Voll} n="weiter" /></button>
      <button class="rund ohne" aria-label="Wiederholen" aria-pressed=${p.wiederholen !== 'off' ? 'true' : 'false'} disabled=${!p.kann.includes('wiederholen')} onClick=${() => { const n = { off: 'all', all: 'one', one: 'off' }[p.wiederholen]; tun(p, 'wiederholen', n, { wiederholen: n }); }}><${Linie} n="wiederholen" />${p.wiederholen === 'one' && html`<sup>1</sup>`}</button></div>
    <${Laut} p=${p} /></div>`;
  const pille = (k, t) => html`<button class="pille" key=${k} disabled=${!p.da} onClick=${() => setAuf(k)}>${t}</button>`;
  return html`<main class="seite teilung"><div class="links medienraum"><div class="kopf"><${Uhr} /><a class="taste" href="#einstellungen/medien">Geräte</a></div>
    <h1 class="titel">${!an.length ? 'Gerade ist es still.' : an.length === 1 ? `${an[0].name} spielt.` : `${an.length} Geräte spielen.`}<br />${an.length === 1 ? (an[0].quelle ? `Auf ${an[0].quelle}.` : an[0].laut != null ? `Lautstärke bei ${an[0].laut} %.` : '') : an.length ? an.length === 2 ? `${an[0].name} und ${an[1].name}.` : `${an[0].name} und ${an.length - 1} weitere.` : 'Such dir etwas aus.'}</h1>${zeigt}</div>
    <div class="rechts start medienliste"><div class="pillen aktionen">${(p.quellen.length > 0 && p.kann.includes('quelle')) || p.kann.includes('gruppe') ? pille('quelle', p.quelle || 'Gerät wählen') : ''}${p.kann.includes('stoebern') && pille('mediathek', 'Mediathek')}${p.art === 'alexa' && pille('wunsch', 'Musik wünschen')}${alle.some((x) => x.ansage) && pille('durchsage', 'Durchsage')}</div>
      <${Favoriten} alle=${alle} />
      <section class="block"><div class="btitel"><h2>Geräte</h2><span>${alle.length}</span></div><div class="karte liste">${alle.map((x) => html`<div class=${'zeile player' + (x.id === p.id ? ' gewaehlt' : '')} key=${x.id}><button class="haupt" aria-pressed=${x.id === p.id ? 'true' : 'false'} onClick=${() => setWahl(x.id)}><${Cover} p=${laeuft(x) || x.z === 'paused' ? x : { id: x.id, bild: '' }} klasse="klein" /><span><b>${x.name}</b><small>${zeile(x)}</small></span></button><${Taste} p=${x} g="20" /></div>`)}</div></section></div>
    ${auf === 'mediathek' && html`<${Mediathek} p=${p} zu=${() => setAuf('')} />`}${auf === 'wunsch' && html`<${Wunsch} p=${p} zu=${() => setAuf('')} />`}${auf === 'durchsage' && html`<${Durchsage} alle=${alle} erst=${p} zu=${() => setAuf('')} />`}${auf === 'quelle' && html`<${Quellen} p=${p} alle=${alle} zu=${() => setAuf('')} />`}
  </main>`;
}

// Startseite: was gerade läuft, sonst die Favoriten.
export function MedienKachel() {
  const s = useStand(), alle = sortiert(sichtbar(s)), an = alle.filter((p) => laeuft(p) || (p.z === 'paused' && p.titel)).slice(0, 2);
  if (!mitMedien(s)) return null;
  if (!an.length) return html`<${Favoriten} alle=${alle} max=${4} />`;
  return html`<section class="block"><div class="btitel"><h2>Musik</h2><a href="#medien">Alle</a></div><div class="druckkarten">${an.map((p) => html`<div class="karte jetzt" key=${p.id}><a href=${'#medien/' + p.id}><${Cover} p=${p} klasse="mittel" /><span><b>${p.titel || p.name}</b><small>${[p.wer, p.name].filter(Boolean).join(' · ')}</small></span></a><${Taste} p=${p} g="22" />${p.kann.includes('weiter') && html`<button class="rund ohne" aria-label="Weiter" onClick=${() => tun(p, 'weiter')}><${Voll} n="weiter" g="22" /></button>`}</div>`)}</div></section>`;
}
// Im Raum: die Player, die dort stehen.
export const RaumMedien = ({ ids }) => { const s = useStand(); return !modul('medien') ? null : sichtbar(s).filter((p) => ids.includes(p.id)).map((p) => html`<div class="zeile player" key=${p.id} style="min-height:60px"><a class="haupt" href=${'#medien/' + p.id}><span><b>${p.name}</b><small>${zeile(p)}</small></span></a><${Taste} p=${p} g="20" /></div>`); };

const HINZU = (d) => `https://my.home-assistant.io/redirect/config_flow_start/?domain=${d}`;
export function MedienEinstellungen() {
  const s = useStand(), m = s.config.medien, [l, setL] = useState(false);
  const setzen = async (teil) => { setL(true); try { await speichern(teil); } catch (e) { melden(e.message); } setL(false); };
  const name = (p, w) => { const n = { ...s.config.namen }; if (w.trim()) n[p.id] = w.trim(); else delete n[p.id]; if (n[p.id] !== s.config.namen[p.id]) setzen({ namen: n }); };
  return html`<p class="still">Dashinger zeigt jeden Player, den Home Assistant kennt. Schalte aus, was du hier nicht brauchst, oder gib ihm einen eigenen Namen.</p>
    ${!s.medien?.length && html`<p style="margin-top:14px">Home Assistant kennt noch keinen Player.</p>`}
    <div class="liste-zeilen">${(s.medien || []).map((p) => { const an = !m.aus.includes(p.id); return html`<div class="zeile" key=${p.id} style="padding:6px 0"><label class="name"><input class="suche" style="margin:0" aria-label=${'Name von ' + p.name} maxlength="40" value=${p.name} disabled=${!an} onChange=${(e) => name(p, e.target.value)} /></label><${Schalter} an=${an} name=${p.name + ' zeigen'} aus=${l} onClick=${() => setzen({ medien: { ...m, aus: an ? [...m.aus, p.id] : m.aus.filter((x) => x !== p.id) } })} /></div>`; })}</div>
    <h2 style="margin-top:28px">Spotify</h2><p class="still" style="margin-top:6px">Braucht Spotify Premium und eine eigene, kostenlose Entwickler-App.</p>
    <ol class="schritte"><li>Auf <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">developer.spotify.com</a> anmelden und „Create app“ wählen.</li><li>Als Redirect URI <code>https://my.home-assistant.io/redirect/oauth</code> eintragen, als API „Web API“ ankreuzen und speichern.</li><li>In Home Assistant die Integration hinzufügen und Client ID und Client Secret aus der App eintragen.</li></ol>
    <a class="knopf leer voll" href=${HINZU('spotify')} target="_blank" rel="noopener noreferrer">Spotify in Home Assistant hinzufügen</a>
    <h2 style="margin-top:28px">Alexa</h2><p class="still" style="margin-top:6px">Mit der Integration „Alexa Devices“ kommen Echo-Geräte mit Lautstärke, Musikwünschen und Durchsagen. „Alexa Media Player“ aus HACS geht auch.</p>
    <a class="knopf leer voll" href=${HINZU('alexa_devices')} target="_blank" rel="noopener noreferrer">Alexa in Home Assistant hinzufügen</a>
    <p class="still" style="margin-top:22px;font-size:14px">Neue Geräte erscheinen hier von selbst. Zu welchem Raum sie gehören, legst du unter Räume fest.</p>`;
}
