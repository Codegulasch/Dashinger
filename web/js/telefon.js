import { useState, useEffect, useRef } from '../lib/preact-htm.js';
import { html, LOCALE } from './sprache.js';
import { useStand, anfrage, melden, speichern } from './kern.js';
import { Uhr, Schalter, Rueckfrage } from './teile.js';

const PFEIL = { ein: ['M16 4 5 15M5 6.500V15h8.500', 'var(--gruen)', 'Angenommen'], aus: ['M4 16 15 5M15 13.500V5H6.500', 'var(--mu)', 'Gewählt'], weg: ['M3 6l7 7 7-7M3 11.500V6h5.500', 'var(--rot)', 'Verpasst'], ab: ['', 'var(--mu)', 'Anrufbeantworter'] };
const Richtung = ({ art }) => html`<svg class="richtung" role="img" aria-label=${PFEIL[art][2]} viewBox="0 0 20 20" width="20" height="20" fill="none" stroke=${PFEIL[art][1]} stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">${art === 'ab' ? html`<circle cx="5.500" cy="9.500" r="3.300" /><circle cx="14.500" cy="9.500" r="3.300" /><path d="M5.500 12.800h9" />` : html`<path d=${PFEIL[art][0]} />`}</svg>`;
const Hoerer = ({ g = 20 }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" width=${g} height=${g} fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round"><path d="M5 4h4l1.600 4.600-2.300 1.700a12 12 0 0 0 5.400 5.400l1.700-2.300L20 15v4a1.500 1.500 0 0 1-1.600 1.500A15.500 15.500 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4Z" /></svg>`;
const Dreieck = ({ g = 22 }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" width=${g} height=${g} fill="currentColor"><path d="M8 5v14l11-7z" /></svg>`;

const wer = (x) => x.name || x.nummer || 'Unbekannt';
const tagVon = (z) => z.slice(0, 10), heuteText = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function tagName(z, jetzt) {
  const t = tagVon(z);
  if (t === heuteText(jetzt)) return 'Heute';
  if (t === heuteText(new Date(jetzt).setDate(new Date(jetzt).getDate() - 1))) return 'Gestern';
  const d = new Date(z), alter = (jetzt - d) / 864e5;
  return d.toLocaleDateString(LOCALE, alter < 6 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
}
const dauer = (min) => (min > 0 ? min + ' Min.' : '');
// Verpasst und seitdem weder gesprochen noch zurückgerufen
export function offene(anrufe, jetzt) {
  const ab = heuteText(new Date(jetzt).setDate(new Date(jetzt).getDate() - 1));
  return anrufe.filter((a) => a.art === 'weg' && tagVon(a.zeit) >= ab && !anrufe.some((b) => (b.art === 'ein' || b.art === 'aus') && b.nummer === a.nummer && b.zeit >= a.zeit));
}
// Mehrere Versuche derselben Nummer hintereinander werden eine Zeile.
export function zusammen(anrufe) {
  const l = [];
  for (const a of anrufe) { const v = l.at(-1); if (v && v.art === a.art && v.nummer === a.nummer && a.nummer && tagVon(v.zeit) === tagVon(a.zeit)) v.mal++; else l.push({ ...a, mal: 1 }); }
  return l;
}
function Anruf({ x }) {
  const dazu = x.mal > 1 ? `${x.mal} Mal` : x.art === 'weg' || x.art === 'ab' ? (x.name ? '' : x.nummer ? '' : 'ohne Nummer') : dauer(x.minuten);
  return html`<div class="anruf"><${Richtung} art=${x.art} /><span class="nn"><b class=${x.art === 'weg' ? 'rot' : ''}>${wer(x)}</b><small>${[PFEIL[x.art][2], dazu].filter(Boolean).join(', ')}</small></span><time>${x.zeit.slice(11)}</time>
    ${x.nummer ? html`<a class="hoerer" href=${'tel:' + x.nummer} aria-label=${wer(x) + ' anrufen'}><${Hoerer} /></a>` : html`<span class="hoerer"></span>`}</div>`;
}

// Die Wellenform aus der Aufnahme selbst, 64 Balken
function spitzen(puffer) {
  const v = new DataView(puffer), n = Math.floor((v.byteLength - 44) / 2); if (n < 64) return null;
  const l = Array.from({ length: 64 }, (_, i) => { let m = 0; for (let k = Math.floor(i * n / 64); k < Math.floor((i + 1) * n / 64); k += 4) m = Math.max(m, Math.abs(v.getInt16(44 + k * 2, true))); return m; }), hoch = Math.max(1, ...l);
  return l.map((x) => Math.max(0.08, x / hoch));
}
const Welle = ({ l, bis }) => html`<svg class="welle" aria-hidden="true" viewBox="0 0 256 40" preserveAspectRatio="none">${l.map((p, i) => html`<rect x=${i * 4} y=${20 - 19 * p} width="2.400" height=${38 * p} rx="1.200" fill=${i / 64 < bis ? 'var(--tx)' : 'color-mix(in srgb, var(--tx) 30%, transparent)'} />`)}</svg>`;
const uhr = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
const schluessel = (n) => `${n.tam}/${n.nr}/${n.zeit}`;
const quelle = (n) => `api/telefon/ansage?tam=${n.tam}&nr=${n.nr}&z=${encodeURIComponent(n.zeit)}`;

function Nachrichten({ t, jetzt }) {
  const ton = useRef(), [auf, setAuf] = useState(''), [spielt, setSpielt] = useState(false), [lauf, setLauf] = useState([0, 0]), [welle, setWelle] = useState(null), [frage, setFrage] = useState(null);
  const offen = t.nachrichten.find((n) => schluessel(n) === auf);
  useEffect(() => { if (auf && !offen) { ton.current?.pause(); setAuf(''); } }, [auf, Boolean(offen)]);
  const tippen = (n) => {
    const a = ton.current, k = schluessel(n);
    if (k === auf) { if (a.paused) a.play().catch(() => melden('Die Aufnahme lässt sich nicht abspielen.')); else a.pause(); return; }
    setAuf(k); setWelle(null); setLauf([0, 0]); a.src = quelle(n);
    a.play().then(() => { if (n.neu) anfrage('telefon/gehoert', 'POST', { tam: n.tam, nr: n.nr }).catch(() => {}); }, () => melden('Die Aufnahme lässt sich nicht abspielen.'));
    fetch(quelle(n)).then((r) => (r.ok ? r.arrayBuffer() : null)).then((p) => p && setWelle(spitzen(p))).catch(() => {});
  };
  return html`<div class="karte nachrichten"><audio ref=${ton} onPlay=${() => setSpielt(true)} onPause=${() => setSpielt(false)} onEnded=${() => setSpielt(false)} onTimeUpdate=${(e) => setLauf([e.target.currentTime, e.target.duration])}></audio>
    ${!t.nachrichten.length && html`<p class="still" style="padding:16px 0">Keine Nachrichten.</p>`}
    ${t.nachrichten.map((n) => { const k = schluessel(n), da = k === auf, laeuft = da && spielt; return html`<div key=${k} class=${'nachricht' + (da ? ' auf' : '')}><div class="nz"><button class="spielen" aria-label=${(laeuft ? 'Pause, Nachricht von ' : 'Abspielen, Nachricht von ') + wer(n)} onClick=${() => tippen(n)}>${laeuft ? html`<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" /></svg>` : html`<${Dreieck} />`}</button><span class="nn"><b>${wer(n)}${n.neu && html`<em>neu</em>`}</b><small>${tagName(n.zeit, jetzt)}, ${n.zeit.slice(11)}</small></span><span class="nd">${da && lauf[1] ? uhr(lauf[1]) : n.minuten ? `${n.minuten} Min.` : ''}</span></div>
      ${da && html`<div>${welle && html`<${Welle} l=${welle} bis=${lauf[1] ? lauf[0] / lauf[1] : 0} />`}<input class="spur" type="range" min="0" max=${lauf[1] || 1} step="0.1" value=${lauf[0]} aria-label="Stelle in der Nachricht" onInput=${(e) => { ton.current.currentTime = Number(e.target.value); }} /><div class="nt"><span>${uhr(lauf[0])}</span><span>${uhr(lauf[1])}</span></div>
        <div class="nw">${n.nummer ? html`<a class="knopf" href=${'tel:' + n.nummer}><${Hoerer} g=${19} />Zurückrufen</a>` : html`<span class="still" style="flex:1">Ohne Nummer</span>`}<button class="rund" aria-label="Nachricht löschen" onClick=${() => setFrage(n)}><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500" /></svg></button></div></div>`}</div>`; })}
    ${frage && html`<${Rueckfrage} titel="Nachricht löschen?" text=${`Die Nachricht von ${wer(frage)} wird auf der FRITZ!Box gelöscht. Das lässt sich nicht zurückholen.`} tun="Löschen" gefahr=${true} ja=${() => { ton.current.pause(); setAuf(''); anfrage('telefon/loeschen', 'POST', { tam: frage.tam, nr: frage.nr, zeit: frage.zeit }).catch((e) => melden(e.message)); }} zu=${() => setFrage(null)} />`}</div>`;
}

function Box({ t }) {
  const [wartet, setWartet] = useState(false), mbit = (n) => n.toLocaleString(LOCALE, { maximumFractionDigits: n < 10 ? 1 : 0 });
  if (!t.internet && !t.gast) return null;
  const gast = async () => { setWartet(true); try { await anfrage('telefon/gast', 'POST', { an: !t.gast.an }); } catch (e) { melden(e.message); } setWartet(false); };
  return html`<section class="block"><div class="btitel"><h2>FRITZ!Box</h2></div><div class="karte liste">
    ${t.internet && html`<div class="zeile"><span class="name">Internet</span><span class="wert"><i class=${'punkt' + (t.internet.verbunden ? '' : ' aus')}></i>${t.internet.verbunden ? 'verbunden' : 'getrennt'}</span></div>`}
    ${t.internet?.verbunden && t.internet.max && html`<div class="zeile"><span class="name">Leitung<span class="neben">${t.internet.jetzt != null ? `gerade ${mbit(t.internet.jetzt)} von ` : ''}${mbit(t.internet.max)} Mbit/s</span></span></div>`}
    ${t.gast && html`<div class="zeile"><span class="name">Gäste-WLAN<span class="neben">${t.gast.name}</span></span><${Schalter} an=${t.gast.an} name="Gäste-WLAN" aus=${wartet} onClick=${gast} /></div>`}</div></section>`;
}

export function Telefon({ jetzt }) {
  const s = useStand(), t = s.telefon, c = s.config.telefon, [wahl, setWahl] = useState('alle');
  useEffect(() => { if (t) anfrage('telefon/neu', 'POST', {}).catch(() => {}); }, []);
  const offen = t ? offene(t.anrufe, jetzt).length : 0, neu = t ? t.nachrichten.filter((n) => n.neu).length : 0;
  const zahlwort = (n) => ['Ein', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun'][n - 1] || n;
  const eins = !t ? 'Das Telefon ist' : offen ? `${zahlwort(offen)} ${offen === 1 ? 'Anruf' : 'Anrufe'} verpasst.` : 'Kein Anruf verpasst.';
  const zwei = !t ? 'noch nicht verbunden.' : !c.tam ? '' : neu ? `${neu === 1 ? 'Eine neue Nachricht' : zahlwort(neu) + ' neue Nachrichten'}.` : 'Keine neue Nachricht.';
  const passt = { alle: () => true, weg: (a) => a.art === 'weg' || a.art === 'ab', ein: (a) => a.art === 'ein', aus: (a) => a.art === 'aus' };
  const tage = []; for (const a of zusammen((t?.anrufe || []).filter(passt[wahl])).slice(0, 40)) { const n = tagName(a.zeit, jetzt); if (tage.at(-1)?.[0] !== n) tage.push([n, []]); tage.at(-1)[1].push(a); }
  return html`<main class="seite himmel telefon"><div class="kopf"><${Uhr} /><a class="taste" href="#einstellungen/telefon">Bearbeiten</a></div><h1 class="titel">${eins}<br />${zwei}</h1>
    ${!t ? html`<div class="innen"><a class="knopf voll" href="#einstellungen/telefon">FRITZ!Box einrichten</a></div>` : html`<div class="telefonraster">
      ${t.fehler && html`<p class="hinweis" role="status">${t.fehler}</p>`}
      <div class="spalte">${c.tam && t.tam.length > 0 && html`<section class="block"><div class="btitel"><h2>Anrufbeantworter</h2>${t.tam.length === 1 && html`<span class="abschalter">${t.tam[0].an ? 'an' : 'aus'}<${Schalter} klasse="gruen" an=${t.tam[0].an} name="Anrufbeantworter" onClick=${() => anfrage('telefon/beantworter', 'POST', { tam: t.tam[0].nr, an: !t.tam[0].an }).catch((e) => melden(e.message))} /></span>`}</div>
        ${t.tam.length > 1 && html`<div class="karte liste" style="margin-bottom:10px">${t.tam.map((b) => html`<div class="zeile" key=${b.nr}><span class="name">${b.name}</span><${Schalter} klasse="gruen" an=${b.an} name=${b.name} onClick=${() => anfrage('telefon/beantworter', 'POST', { tam: b.nr, an: !b.an }).catch((e) => melden(e.message))} /></div>`)}</div>`}
        <${Nachrichten} t=${t} jetzt=${jetzt} /></section>`}</div>
      ${c.anrufe && html`<section class="block anrufblock"><div class="btitel"><h2>Anrufe</h2></div><div class="pillen anrufwahl">${[['alle', 'Alle'], ['weg', 'Verpasst'], ['ein', 'Angenommen'], ['aus', 'Gewählt']].map(([k, n]) => html`<button key=${k} class="pille" aria-pressed=${wahl === k ? 'true' : 'false'} onClick=${() => setWahl(k)}>${n}</button>`)}</div>
        <div class="karte anrufe">${tage.map(([n, l]) => html`<div key=${n}><h3>${n}</h3>${l.map((x) => html`<${Anruf} x=${x} />`)}</div>`)}${!tage.length && html`<p class="still" style="padding:14px 0">Keine Anrufe.</p>`}</div></section>`}
      <${Box} t=${t} />
      ${!t.monitor && c.einblenden && html`<p class="still innen klein-hinweis">Damit Anrufe beim Klingeln erscheinen, wähle an einem Telefon der FRITZ!Box einmal #96*5*.</p>`}</div>`}</main>`;
}

export function TelefonKachel({ jetzt }) {
  const t = useStand().telefon;
  if (!t) return null;
  const weg = zusammen(offene(t.anrufe, jetzt)).slice(0, 2), neu = t.nachrichten.filter((n) => n.neu).slice(0, 2), l = weg.length || neu.length ? [] : zusammen(t.anrufe).slice(0, 1);
  if (!weg.length && !neu.length && !l.length) return null;
  return html`<section class="block" key="telefon"><div class="btitel"><h2>Telefon</h2><a href="#telefon">Alle</a></div><div class="karte anrufe">${[...weg, ...l].map((x) => html`<${Anruf} x=${x} />`)}
    ${neu.map((n) => html`<a class="anruf" href="#telefon"><${Richtung} art="ab" /><span class="nn"><b>${wer(n)}</b><small>Neue Nachricht</small></span><time>${n.zeit.slice(11)}</time><span class="hoerer"><${Dreieck} g=${20} /></span></a>`)}</div></section>`;
}

export function Klingelt() {
  const k = useStand().telefon?.klingelt, [weg, setWeg] = useState(0);
  if (!k || weg === k.seit) return null;
  return html`<div class="klingelt" role="status"><span class="kreis"><${Hoerer} g=${24} /></span><span class="nn"><small>Anruf</small><b>${wer(k)}</b></span><button class="knopf leer" onClick=${() => setWeg(k.seit)}>Ausblenden</button></div>`;
}

export function TelefonEinstellungen() {
  const s = useStand(), c = s.config.telefon, t = s.telefon, [adresse, setAdresse] = useState(c.adresse), [benutzer, setBenutzer] = useState(c.benutzer), [passwort, setPasswort] = useState(''), [laeuft, setLaeuft] = useState(false), [fehler, setFehler] = useState('');
  const los = async (e) => { e.preventDefault(); setLaeuft(true); setFehler(''); try { await anfrage('telefon/verbinden', 'POST', { adresse, benutzer, passwort }); setPasswort(''); melden('Mit der FRITZ!Box verbunden.'); } catch (x) { setFehler(x.message); } setLaeuft(false); };
  const um = (k) => speichern({ telefon: { ...c, [k]: !c[k] } }).catch((e) => melden(e.message));
  const Z = (k, n, u) => html`<div class="zeile"><span class="name">${n}${u && html`<span class="neben unter">${u}</span>`}</span><${Schalter} an=${c[k]} name=${n} onClick=${() => um(k)} /></div>`;
  return html`${c.passwort && html`<p class="still">${t?.fehler || 'Die Verbindung steht.'}</p>`}
    <form onSubmit=${los}><label class="feld">Adresse der FRITZ!Box<input required autocapitalize="off" autocorrect="off" value=${adresse} onInput=${(e) => setAdresse(e.target.value)} /></label>
      <label class="feld">Benutzer<input required autocomplete="off" autocapitalize="off" autocorrect="off" value=${benutzer} onInput=${(e) => setBenutzer(e.target.value)} /></label>
      <label class="feld">Passwort<input type="password" autocomplete="new-password" required=${!c.passwort} placeholder=${c.passwort ? 'gespeichert' : ''} value=${passwort} onInput=${(e) => setPasswort(e.target.value)} /></label>
      ${fehler && html`<p role="alert" style="color:var(--rot);margin-top:10px">${fehler}</p>`}
      <button class="knopf voll" style="margin-top:14px" disabled=${laeuft}>${laeuft ? 'Wird geprüft …' : 'Verbinden'}</button></form>
    <h2 class="klein" style="margin-top:26px">In der FRITZ!Box</h2>
    <ol class="schritte"><li>Unter „System > FRITZ!Box-Benutzer“ einen eigenen Benutzer anlegen, mit dem Recht für Sprachnachrichten, Faxe und Anrufliste. Für das Gäste-WLAN zusätzlich „FRITZ!Box Einstellungen“.</li><li>Unter „Heimnetz > Netzwerk > Netzwerkeinstellungen“ den Zugriff für Anwendungen zulassen.</li><li>Damit Anrufe beim Klingeln erscheinen, an einem Telefon einmal #96*5* wählen.</li></ol>
    <p class="still" style="font-size:14px;margin-top:10px">Das Passwort bleibt auf deinem Server, in der Datei mit den Einstellungen.</p>
    ${c.passwort && html`<h2 class="klein" style="margin-top:26px">Anzeigen</h2><div class="liste-zeilen">${Z('anrufe', 'Anrufe')}${Z('tam', 'Anrufbeantworter')}${Z('einblenden', 'Eingehende Anrufe einblenden', 'Auf allen offenen Geräten')}${Z('box', 'Internet und Gäste-WLAN')}</div>
      <button class="knopf rot voll" style="margin-top:20px" onClick=${() => anfrage('telefon/trennen', 'POST', {}).catch((e) => melden(e.message))}>Verbindung entfernen</button>`}`;
}
