import { useState, useEffect, useMemo } from '../lib/preact-htm.js';
import { html } from './sprache.js';
import { useStand, neu, kw, anfrage, melden, modul, messen, energieJetzt, mitSolasi, vonHand, useEntwurf, alleRaeume, lichtAn, fensterOffen, temperatur, grad, schalten, an, da, gerName, zustand } from './kern.js';
import { Uhr, Schalter, Auswahl, Pfeile } from './teile.js';
import { Lampe, FensterBild } from './bilder.js';
import { Szene, VON, BIS } from './szene.js';
import { sonnenhoehe } from './sonne.js';
import { Muell } from './muell.js';
import { KalenderKachel } from './kalender.js';
import { useGeraet } from './geraet.js';
import { sichtbareDrucker, DruckKachel } from './druck.js';
import { Aussicht } from './aussicht.js';
import { szenenWetter, kopfwetter, tagImJahr, sollKurve, sollUm, stunde, wort, gradRund } from './wetter.js';
import { tagesfelder } from './energie.js';
import { mitTerrarium } from './terrarium.js';
import { TelefonKachel } from './telefon.js';
import { MedienKachel, mitMedien } from './medien.js';
import { Gruppen, zustandText } from './kacheln.js';

// Welcher Baustein gehört zu welchem Modul
const VON_MODUL = { kalender: 'kalender', medien: 'medien', telefon: 'telefon', druck: 'druck', muell: 'muell', aussicht: 'wetter' };
const mitternacht = () => new Date().setHours(0, 0, 0, 0);
const zweistellig = (n) => String(n).padStart(2, '0');

function saetze(m, lichter, offen) {
  const eins = m.solar == null && m.netz == null ? (lichter ? (lichter === 1 ? 'Ein Licht ist an.' : `${lichter} Lichter sind an.`) : 'Alle Lichter sind aus.')
    : m.solar > 20 && m.haus != null && m.solar >= m.haus ? 'Die Sonne trägt das Haus.'
    : m.netz != null && m.netz > 60 ? (m.solar > 20 ? 'Die Sonne hilft mit.' : 'Strom kommt aus dem Netz.')
    : m.netz != null && m.soc > 3 ? (m.solar > 20 ? 'Sonne und Speicher reichen.' : 'Der Speicher trägt das Haus.')
    : m.netz == null && m.haus > 0 && m.abgabe > m.haus * 0.8 ? 'Der Speicher trägt das Haus.'
    : m.solar > 20 ? 'Die Sonne liefert Strom.' : 'Gerade kommt keine Sonne.';
  const zwei = m.soc != null ? (m.soc >= 99.5 ? 'Der Speicher ist voll.' : `Speicher bei ${Math.round(m.soc)} %.`) : offen.length === 1 ? `Fenster offen: ${offen[0].name}.` : offen.length ? `${offen.length} Räume mit offenem Fenster.` : 'Alles ruhig.';
  return [eins, zwei];
}
export const wertText = zustandText;
// Der Server nennt nur, was los ist. Die Worte dazu stehen hier, damit jedes Gerät seine Sprache bekommt.
const hinweisText = (h) => (h.art === 'regen' ? ['Regen und Fenster offen', h.raeume.join(', ')] : h.art === 'fertig' ? [`${h.name} ist fertig`, 'Antippen, wenn ausgeräumt'] : ['Morgen rausstellen', h.sorten.join(', ')]);

export function Start({ jetzt, nacht, bearbeiten }) {
  const s = useStand(), g = useGeraet(), { haus, start } = s.config, startRaeume = g.raeume ?? start.raeume, ort = s.verbindung.ort || { breite: 50.5, laenge: 9 };
  const [wahl, setWahl] = useState(null), [verl, setVerl] = useState(null), [laedt, setLaedt] = useState(false);
  const tag = mitternacht(), tJetzt = (jetzt - tag) / 36e5, soll = modul('energie') ? sollKurve(tag) : [], voraus = soll.length > 0 || Boolean(s.wetter?.stunden.length);
  const t = wahl != null && (wahl < tJetzt - 0.04 || (voraus && wahl > tJetzt + 0.04)) ? Math.round(wahl * 12) / 12 : tJetzt, vor = t > tJetzt, rueck = t < tJetzt, woanders = vor || rueck;
  const zeit = tag + t * 36e5, hoehe = sonnenhoehe(zeit, ort.breite, ort.laenge);
  const hand = vonHand(), solasi = mitSolasi(), energieDa = modul('energie') && (hand || solasi);
  useEffect(() => { if (!hand || laedt || (verl && verl.von === tag && Date.now() - verl.um < 6e5)) return; setLaedt(true); anfrage('verlauf?von=' + tag).then((v) => setVerl({ ...v, um: Date.now() }), (x) => { setVerl({ von: tag, um: Date.now(), reihen: {}, schritt: 300 }); melden(x.message); }).finally(() => setLaedt(false)); }, [rueck, hand, Math.floor(jetzt / 6e5)]);
  // Ertrag bis jetzt, viertelstündlich, und dahinter die Prognose
  const kurve = useMemo(() => { const ist = energieDa ? tagesfelder(hand ? verl : null).map((f, i) => [(i + 0.5) / 4, f.solar]).filter((p) => p[1] != null) : []; return ist.some((p) => p[1] > 20) || soll.length ? { ist, soll, jetzt: tJetzt } : null; }, [verl, s.solasiVerlauf, s.wetter, Math.floor(jetzt / 6e4), energieDa]);
  // Beim Zurückziehen folgt auch der untere Teil dem Licht der gewählten Uhrzeit.
  useEffect(() => { const w = woanders ? hoehe : null; if (s.vorschau !== w) { s.vorschau = w; neu(); } }, [woanders, hoehe]);
  useEffect(() => () => { s.vorschau = null; neu(); }, []);
  const ausSolasi = () => { const v = s.solasiVerlauf, i = v ? v.t.findIndex((x) => Math.abs(x * 1000 - 150000 - zeit) < 3e5) : -1; return i < 0 ? { speicher: [] } : { solar: v.solar[i], haus: v.haus[i], abgabe: v.speicher[i], speicher: [] }; };
  const m = !modul('energie') ? { solar: null, haus: null, netz: null, soc: null, speicher: [] } : vor ? { solar: sollUm(soll, t), haus: null, netz: null, soc: null, speicher: [] } : !rueck ? energieJetzt() : hand ? messen((id) => (verl && verl.von === tag ? verl.reihen[id]?.[Math.floor(t * 3600 / verl.schritt)] ?? null : null)) : ausSolasi();
  const raeume = alleRaeume(), lichter = raeume.filter(lichtAn), offen = raeume.filter(fensterOffen);
  const um = `Um ${zweistellig(Math.floor(t + 0.001))}:${zweistellig(Math.floor((t % 1) * 60 + 0.1))} Uhr.`, dann = vor ? stunde(zeit) : null, kopf = kopfwetter();
  const [s1, s2] = vor ? [um, 'Erwartet: ' + ([m.solar != null && m.solar > 20 ? kw(m.solar) + ' Sonne' : dann ? wort(dann.art) : 'keine Sonne', dann?.temp != null && gradRund(dann.temp)].filter(Boolean).join(', ')) + '.'] : rueck ? [um, !energieDa ? 'So stand die Sonne.' : hand && (!verl || laedt) ? 'Verlauf wird geladen …' : !hand && m.solar == null && m.haus == null ? 'Dazu gibt es keine Werte.' : saetze(m, 0, [])[0]] : saetze(m, lichter.length, offen);
  // Draußen brennendes Licht erhellt keine Fenster im Haus.
  const innen = haus.filter((g) => !g.aussen), geschoss = (i) => (innen[i] ? innen[i].raeume.some(lichtAn) : false);
  const vormittag = useMemo(() => hoehe < sonnenhoehe(zeit + 6e5, ort.breite, ort.laenge), [Math.floor(zeit / 3e5)]);

  if (bearbeiten) return html`<${Bearbeiten} />`;
  // Beim Zurückblicken gibt es je Speicher nicht immer Werte, dann steht einer mit dem Gesamtstand da.
  const speicher = !energieDa ? [] : m.speicher.length ? m.speicher : m.soc != null ? [{ name: 'Speicher', soc: m.soc, watt: m.abgabe ?? null }] : woanders ? energieJetzt().speicher.map((x) => ({ ...x, soc: null, watt: null })) : [];
  const teil = {
    hinweise: () => (lichter.length || offen.length || s.hinweise.length) ? html`<section class="block hinweise" key="hinweise">
      ${s.hinweise.map((h) => { const [was, neben] = hinweisText(h); return html`<button class="karte hin wichtig" key=${h.id} onClick=${() => anfrage('hinweise/weg', 'POST', { id: h.id }).catch((x) => melden(x.message))}><span><b>${was}</b><small>${neben}</small></span><span class="weg" aria-label="Ausblenden">×</span></button>`; })}
      ${lichter.length > 0 && html`<button class="karte hin" onClick=${() => anfrage('alles-aus', 'POST', {}).catch((x) => melden(x.message))}><${Lampe} /><span><b>${lichter.length === 1 ? 'Ein Licht an' : `${lichter.length} Lichter an`}</b><small>Alle ausschalten</small></span></button>`}
      ${offen.length > 0 && html`<a class="karte hin" href=${'#raeume/' + offen[0].id}><${FensterBild} /><span><b>Fenster offen</b><small>${offen.map((r) => r.name).join(', ')}</small></span></a>`}</section>` : null,
    raeume: () => { const l = startRaeume.map((id) => raeume.find((r) => r.id === id)).filter(Boolean); return l.length ? html`<section class="block" key="raeume"><div class="btitel"><h2>Räume</h2><a href="#raeume">Alle</a></div><div class="kacheln">${l.map((r) => { const ok = r.licht.some(da), ein = lichtAn(r), t = temperatur(r); return html`<div class=${'karte raumkachel' + (ein ? ' an' : '')} key=${r.id}>
      <a href=${'#raeume/' + r.id}><span class="rn">${r.name}</span>${fensterOffen(r) && html`<small>Fenster offen</small>`}</a>
      <div class="ru"><a href=${'#raeume/' + r.id} class="rt" tabindex="-1" aria-hidden="true">${t != null ? grad(t) : ''}</a>${r.licht.length > 0 && html`<${Schalter} an=${ein} name=${'Licht ' + r.name} aus=${!ok} onClick=${() => r.licht.filter((id) => da(id) && an(id) === ein).forEach((id) => schalten(id, !ein))} />`}</div></div>`; })}</div></section>` : null; },
    kalender: () => html`<${KalenderKachel} key="kalender" jetzt=${jetzt} />`,
    medien: () => html`<${MedienKachel} key="medien" />`,
    kacheln: () => html`<${Gruppen} key="kacheln" />`,
    telefon: () => html`<${TelefonKachel} key="telefon" jetzt=${jetzt} />`,
    druck: () => html`<${DruckKachel} key="druck" nacht=${nacht} />`,
    aussicht: () => html`<${Aussicht} key="aussicht" jetzt=${jetzt} />`,
    muell: () => html`<${Muell} key="muell" jetzt=${jetzt} />`,
    werte: () => start.werte.length ? html`<section class="block" key="werte"><div class="btitel"><h2>Werte</h2></div><div class="karte liste">${start.werte.map((w) => html`<div class="zeile" key=${w.id}><span class="name">${w.name}</span><span class="wert">${wertText(w.id)}</span></div>`)}</div></section>` : null
  };
  return html`<main class="seite teilung">
    <div class=${"links szene" + (kurve ? " mitkurve" : "")} style=${`color:${istDunkel(hoehe) ? '#F1F4F7' : '#10161C'};background:${nacht ? '#0A121D' : '#A3C0D4'}`}>
      <${Szene} wetter=${szenenWetter(zeit, jetzt)} tag=${tagImJahr(jetzt)} kurve=${kurve} hoehe=${hoehe} t=${t} vormittag=${vormittag} nacht=${nacht} solar=${m.solar} haus=${m.haus} netz=${energieDa ? m.netz : null} speicher=${speicher} lichtOben=${!woanders && geschoss(0)} lichtUnten=${!woanders && innen.slice(1).some((_, i) => geschoss(i + 1))} fenster=${!woanders && offen.length > 0}
        regler=${(stil) => html`<input class="zeit" style=${stil} type="range" min=${VON} max=${BIS} step="0.0833" value=${t} aria-label="Durch den heutigen Tag gehen" aria-valuetext=${s1 + ' ' + s2} onInput=${(x) => { const w = Number(x.target.value); setWahl(w < tJetzt || voraus ? w : null); if (w >= tJetzt && !voraus) x.target.value = tJetzt; }} />`} />
      <div class="ueber"><div class="kopf"><span><${Uhr} />${kopf && !woanders && html`<span class="wetterwort">${kopf.grad}<span class="wort"> ${kopf.wort}</span></span>`}</span>${woanders ? html`<button class="taste" onClick=${() => setWahl(null)}>Zu jetzt</button>` : html`<span class="tasten"><a class="taste" href="#start//bearbeiten">Bearbeiten</a>${[modul('energie'), mitMedien(s), modul('druck') && sichtbareDrucker(s).length > 0, modul('terrarium') && mitTerrarium(s), modul('telefon') && s.telefon].filter(Boolean).length > 2 && html`<a class="taste zahnrad" href="#einstellungen" aria-label="Einstellungen"><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.400-2.300 1a7.6 7.6 0 0 0-2.600-1.500L14.200 2.600h-4.400l-.3 2.500A7.6 7.6 0 0 0 6.900 6.600l-2.300-1-2 3.400 2 1.500a7.6 7.6 0 0 0 0 3l-2 1.500 2 3.400 2.300-1a7.6 7.6 0 0 0 2.600 1.500l.3 2.500h4.4l.3-2.500a7.6 7.6 0 0 0 2.600-1.500l2.300 1 2-3.400z" /></svg></a>`}</span>`}</div><h1 class="titel">${s1}<br />${s2}</h1></div>
    </div>
    <div class="rechts start">${modul('energie') && !energieDa && html`<a class="hinweis" href="#einstellungen/energie">Energie ist noch nicht eingerichtet. Jetzt einrichten.</a>`}
    ${modul('energie') && solasi && !s.solasi.lebt && html`<a class="hinweis" href="#energie">SOLASI meldet sich nicht. Die Energiewerte fehlen, bis es wieder läuft.</a>`}
    ${start.bausteine.filter((b) => b.an && !g.ohne.includes(b.art) && modul(VON_MODUL[b.art])).map((b) => teil[b.art]?.())}</div>
  </main>`;
}
const istDunkel = (h) => (h + 6) / 13 < 0.3;

function Bearbeiten() {
  const { d, anders, setzen, verwerfen, sichern } = useEntwurf('start'), zu = () => { s.ungesichert = false; location.hash = '#start'; };
  const [auf, setAuf] = useState(false), [laeuft, setLaeuft] = useState(false), raeume = alleRaeume(), s = useStand();
  const NAMEN = { hinweise: 'Hinweise', kalender: 'Kalender', medien: 'Musik', kacheln: 'Eigene Kacheln', telefon: 'Telefon', druck: 'Druck', aussicht: 'Aussicht', raeume: 'Räume', werte: 'Eigene Werte', muell: 'Müll' }, geschoss = (id) => s.config.haus.find((g) => g.raeume.some((r) => r.id === id))?.name;
  const fertig = async () => { setLaeuft(true); try { if (anders) await sichern(); zu(); } catch (e) { melden(e.message); setLaeuft(false); } };
  return html`<main class="seite himmel schmal"><div class="kopf"><button class="taste" onClick=${() => { verwerfen(); zu(); }}>Verwerfen</button><button class="taste" disabled=${laeuft} onClick=${fertig}>Fertig</button></div>
    <h1 class="titel">Startseite bearbeiten.<br />Was soll unter die Szene?</h1>
    <section class="innen" style="margin-top:14px">${d.bausteine.map((b, i) => html`<div class="zeile" key=${b.art}><span class="name">${NAMEN[b.art]}${!modul(VON_MODUL[b.art]) && html`<span class="neben unter">Modul ist ausgeschaltet</span>`}</span><${Pfeile} liste=${d.bausteine} i=${i} name=${NAMEN[b.art]} setzen=${(l) => setzen({ ...d, bausteine: l })} /><${Schalter} an=${b.an} name=${NAMEN[b.art] + ' zeigen'} onClick=${() => setzen({ ...d, bausteine: d.bausteine.map((x, j) => (j === i ? { ...x, an: !x.an } : x)) })} /></div>`)}</section>
    <section class="innen abschnitt"><h2 style="margin-bottom:8px">Räume</h2>
      ${d.raeume.map((id, i) => { const r = raeume.find((x) => x.id === id); return r && html`<div class="zeile" key=${id}><span class="name">${r.name}<span class="neben">${geschoss(id)}</span></span><${Pfeile} liste=${d.raeume} i=${i} name=${r.name} setzen=${(l) => setzen({ ...d, raeume: l })} /><${Schalter} an=${true} name=${r.name + ' zeigen'} onClick=${() => setzen({ ...d, raeume: d.raeume.filter((x) => x !== id) })} /></div>`; })}
      ${raeume.filter((r) => !d.raeume.includes(r.id)).map((r) => html`<div class="zeile" key=${r.id}><span class="name still">${r.name}<span class="neben">${geschoss(r.id)}</span></span><${Schalter} an=${false} name=${r.name + ' zeigen'} onClick=${() => setzen({ ...d, raeume: [...d.raeume, r.id] })} /></div>`)}</section>
    <section class="innen abschnitt"><h2>Eigene Kacheln</h2><p class="still" style="margin:4px 0 0;font-size:15px">Rollläden, Szenen, Kameras und alles andere aus Home Assistant.</p><a class="knopf leer voll" href="#einstellungen/kacheln">Kacheln anlegen</a></section>
    <section class="innen abschnitt"><h2>Eigene Werte</h2><p class="still" style="margin:4px 0 8px;font-size:15px">Alles aus Home Assistant. Müllabfuhr und Wetter richtest du in den Einstellungen ein.</p>
      ${d.werte.map((w, i) => html`<div class="zeile" key=${w.id} style="padding:6px 0"><label class="name"><input class="suche" style="margin:0" aria-label="Name" maxlength="40" value=${w.name} onInput=${(e) => setzen({ ...d, werte: d.werte.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></label><${Pfeile} liste=${d.werte} i=${i} name=${w.name} setzen=${(l) => setzen({ ...d, werte: l })} /></div>`)}
      <button class="knopf leer" style="width:100%;margin-top:12px" onClick=${() => setAuf(true)}>Werte auswählen</button></section>
    ${auf && html`<${Auswahl} titel="Eigene Werte" art="alles" gewaehlt=${d.werte.map((w) => w.id)} zu=${() => setAuf(false)} fertig=${(ids) => { setzen({ ...d, werte: ids.map((id) => d.werte.find((w) => w.id === id) || { id, name: gerName(id).slice(0, 40) }) }); }} />`}
  </main>`;
}
