// Einstellungen für Kalender, Hinweise und das Gerät, das man gerade in der Hand hat.
import { useState, useEffect } from '../lib/preact-htm.js';
import { html, SPRACHE, spracheSetzen, t } from './sprache.js';
import { useStand, anfrage, melden, useEntwurf, alleRaeume, modul } from './kern.js';
import { useGeraet, setzen as merke, vollbildMoeglich, wachMoeglich } from './geraet.js';
import { Schalter, Zugeordnet } from './teile.js';

const NAMEN = { hinweise: 'Hinweise', kalender: 'Kalender', medien: 'Musik', kacheln: 'Eigene Kacheln', telefon: 'Telefon', druck: 'Druck', aussicht: 'Aussicht', raeume: 'Räume', werte: 'Eigene Werte', muell: 'Müll' };
const STUNDEN = Array.from({ length: 24 }, (_, i) => i);
const Stunde = ({ name, wert, setzen }) => html`<label class="feld">${name}<select value=${wert} onChange=${(e) => setzen(Number(e.target.value))}>${STUNDEN.map((h) => html`<option key=${h} value=${h} selected=${h === wert}>${`${h} Uhr`}</option>`)}</select></label>`;
const Zeile = ({ name, neben, an, um }) => html`<div class="zeile"><span class="name">${name}${neben && html`<span class="neben unter">${neben}</span>`}</span><${Schalter} an=${an} name=${name} onClick=${um} /></div>`;

export function DiesesGeraet() {
  const s = useStand(), g = useGeraet(), raeume = alleRaeume(), gewaehlt = g.raeume ?? s.config.start.raeume;
  const ohne = (art) => merke({ ohne: g.ohne.includes(art) ? g.ohne.filter((x) => x !== art) : [...g.ohne, art] });
  return html`<p class="still">Gilt nur für diesen Browser. Andere Geräte bleiben, wie sie sind.</p>
    <label class="feld">Sprache<select value=${SPRACHE} onChange=${(e) => spracheSetzen(e.target.value)}><option value="de" selected=${SPRACHE === 'de'} data-eigen>Deutsch</option><option value="en" selected=${SPRACHE === 'en'} data-eigen>English</option></select></label>
    <h2 class="klein" style="margin-top:28px">Wandtablet</h2>
    <div class="liste-zeilen"><${Zeile} name="Als Wandtablet verwenden" an=${g.wand} um=${() => merke({ wand: !g.wand })} />
    ${g.wand && html`
      <${Zeile} name="Vollbild" neben=${vollbildMoeglich() ? 'Nach dem Öffnen einmal antippen' : 'Geht in diesem Browser nicht. Am iPad: Zum Home-Bildschirm.'} an=${g.vollbild} um=${() => merke({ vollbild: !g.vollbild })} />
      <${Zeile} name="Bildschirm anlassen" neben=${wachMoeglich() ? 'Solange Dashinger zu sehen ist' : 'Dafür braucht es https'} an=${g.wach} um=${() => merke({ wach: !g.wach })} />
      <label class="feld">Zurück zur Startseite<select value=${g.zurueck} onChange=${(e) => merke({ zurueck: Number(e.target.value) })}>${[[0, 'Nie'], [1, 'Nach 1 Minute'], [3, 'Nach 3 Minuten'], [10, 'Nach 10 Minuten']].map(([w, n]) => html`<option key=${w} value=${w} selected=${g.zurueck === w}>${n}</option>`)}</select></label>
      <${Zeile} name="Nachts abdunkeln" neben="Nach einer Minute Ruhe, Antippen weckt" an=${g.dunkel} um=${() => merke({ dunkel: !g.dunkel })} />
      ${g.dunkel && html`<div class="paar"><${Stunde} name="Von" wert=${g.dunkelVon} setzen=${(dunkelVon) => merke({ dunkelVon })} /><${Stunde} name="Bis" wert=${g.dunkelBis} setzen=${(dunkelBis) => merke({ dunkelBis })} /></div>`}`}</div>
    <h2 class="klein" style="margin-top:28px">Startseite auf diesem Gerät</h2>
    <div class="liste-zeilen">${s.config.start.bausteine.filter((b) => b.an).map((b) => html`<${Zeile} key=${b.art} name=${NAMEN[b.art]} an=${!g.ohne.includes(b.art)} um=${() => ohne(b.art)} />`)}</div>
    <h2 class="klein" style="margin-top:28px">Räume auf diesem Gerät</h2>
    <div class="liste-zeilen">${raeume.map((r) => html`<div class="zeile" key=${r.id}><span class="name" data-eigen>${r.name}</span><${Schalter} an=${gewaehlt.includes(r.id)} name=${r.name} onClick=${() => merke({ raeume: gewaehlt.includes(r.id) ? gewaehlt.filter((x) => x !== r.id) : [...gewaehlt, r.id] })} /></div>`)}</div>
    ${g.raeume && html`<button class="knopf leer voll" onClick=${() => merke({ raeume: null })}>Wie auf allen Geräten</button>`}`;
}

const Sichern = ({ anders, laeuft, verwerfen, los }) => anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`;
function useSichern(teil, fertig) {
  const e = useEntwurf(teil), [laeuft, setLaeuft] = useState(false);
  return { ...e, laeuft, los: async () => { setLaeuft(true); try { await e.sichern(fertig); melden('Gespeichert.'); } catch (x) { melden(x.message); } setLaeuft(false); } };
}

export function KalenderSeite() {
  const k = useSichern('kalender'), { d, setzen } = k;
  return html`<p class="still">Jeder Kalender aus Home Assistant, zum Beispiel Google, CalDAV oder der lokale Kalender. Die Termine stehen auf der Startseite.</p>
    <div class="liste-zeilen"><${Zugeordnet} name="Kalender" art="kalender" ids=${d.quellen} setzen=${(quellen) => setzen({ ...d, quellen })} />
    <label class="feld">Tage voraus<input inputmode="numeric" value=${d.tage} onInput=${(e) => setzen({ ...d, tage: e.target.value })} /></label></div>
    <${Sichern} ...${k} />`;
}

const neueKennung = () => 'g-' + Math.random().toString(36).slice(2, 10);
export function HinweiseSeite() {
  // Die Sprache der Mitteilungen folgt dem Gerät, auf dem gespeichert wird.
  const h = useSichern('hinweise', (x) => ({ ...x, sprache: SPRACHE })), { d, setzen } = h, [ziele, setZiele] = useState(null);
  useEffect(() => { anfrage('hinweise/ziele').then(setZiele, (e) => { setZiele([]); melden(e.message); }); }, []);
  const g = (i, teil) => setzen({ ...d, geraete: d.geraete.map((x, j) => (j === i ? { ...x, ...teil } : x)) });
  const ziel = (z) => setzen({ ...d, push: d.push.includes(z) ? d.push.filter((x) => x !== z) : [...d.push, z] });
  const probe = async () => { try { await anfrage('hinweise/probe', 'POST', {}); melden('Probe verschickt.'); } catch (e) { melden(e.message); } };
  return html`<p class="still">Hinweise stehen auf der Startseite und kommen auf Wunsch als Mitteilung aufs Handy.</p>
    <div class="liste-zeilen"><${Zeile} name="Regen bei offenem Fenster" neben="Braucht Wetter und Fensterkontakte in den Räumen" an=${d.regen} um=${() => setzen({ ...d, regen: !d.regen })} />
    ${modul('muell') && html`<${Zeile} name="Tonne rausstellen" neben="Am Abend vor der Abholung" an=${d.muell} um=${() => setzen({ ...d, muell: !d.muell })} />`}
    ${modul('muell') && d.muell && html`<${Stunde} name="Ab wann" wert=${d.muellAb} setzen=${(muellAb) => setzen({ ...d, muellAb })} />`}</div>
    <h2 class="klein" style="margin-top:28px">Geräte mit Fertigmeldung</h2><p class="still" style="font-size:14px">Waschmaschine, Trockner oder Spülmaschine an einer Steckdose mit Leistungsmessung. Fertig ist, was nach dem Laufen eine Weile unter der Schwelle bleibt.</p>
    ${d.geraete.map((x, i) => html`<div key=${x.id} class="liste-zeilen"><label class="feld">Name<input maxlength="30" value=${x.name} onInput=${(e) => g(i, { name: e.target.value })} /></label>
      <${Zugeordnet} name="Leistungssensor" art="leistung" einzeln hinweis=${x.name} ids=${x.sensor ? [x.sensor] : []} setzen=${(ids) => g(i, { sensor: ids[0] || '' })} />
      <div class="paar"><label class="feld">Läuft ab (Watt)<input inputmode="numeric" value=${x.watt} onInput=${(e) => g(i, { watt: e.target.value })} /></label><label class="feld">Ruhe (Minuten)<input inputmode="numeric" value=${x.ruhe} onInput=${(e) => g(i, { ruhe: e.target.value })} /></label></div>
      <button style="height:44px;color:var(--rot);font-weight:500" onClick=${() => setzen({ ...d, geraete: d.geraete.filter((_, j) => j !== i) })}>Entfernen</button></div>`)}
    <button class="knopf leer voll" disabled=${d.geraete.length >= 12} onClick=${() => setzen({ ...d, geraete: [...d.geraete, { id: neueKennung(), name: t('Waschmaschine'), sensor: '', watt: 5, ruhe: 5 }] })}>Gerät dazu</button>
    <h2 class="klein" style="margin-top:28px">Mitteilungen aufs Handy</h2><p class="still" style="font-size:14px">Dafür braucht es die Home-Assistant-App auf dem Handy.</p>
    <div class="liste-zeilen">${(ziele || []).map((z) => html`<div class="zeile" key=${z}>${z === 'notify' ? html`<span class="name">Alle Handys auf einmal</span>` : html`<span class="name" data-eigen>${z.replace(/^mobile_app_/, '').replace(/_/g, ' ')}</span>`}<${Schalter} an=${d.push.includes(z)} name=${z} onClick=${() => ziel(z)} /></div>`)}
    ${ziele && !ziele.length && html`<div class="zeile"><span class="name still" style="font-weight:400">Home Assistant kennt noch kein Ziel für Mitteilungen.</span></div>`}</div>
    ${d.push.length > 0 && !h.anders && html`<button class="knopf leer voll" onClick=${probe}>Probe schicken</button>`}
    <${Sichern} ...${h} />`;
}
