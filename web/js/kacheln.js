// Eigene Kacheln: beliebige Geräte aus Home Assistant, in Gruppen auf der Startseite oder in einem Raum.
import { useState, useEffect } from '../lib/preact-htm.js';
import { html, LOCALE, t } from './sprache.js';
import { useStand, anfrage, melden, schalten, heizen, heizText, soll, grad, an, da, hell, dimmbar, gerName, haName, zustand, useEntwurf, alleRaeume, kopie, modul } from './kern.js';
import { Schalter, Regler, Zugeordnet, Pfeile, Rueckfrage } from './teile.js';
import { RaumMedien } from './medien.js';

const bereich = (id) => id.split('.')[0];
const SCHALTBAR = ['light', 'switch', 'input_boolean', 'fan', 'siren', 'humidifier', 'automation', 'remote'];
const KONTAKT = { window: ['offen', 'zu'], door: ['offen', 'zu'], opening: ['offen', 'zu'], garage_door: ['offen', 'zu'], motion: ['Bewegung', 'ruhig'], occupancy: ['belegt', 'frei'], presence: ['da', 'weg'], moisture: ['nass', 'trocken'], smoke: ['Rauch', 'kein Rauch'], gas: ['Gas', 'kein Gas'], battery: ['leer', 'in Ordnung'], battery_charging: ['lädt', 'lädt nicht'], connectivity: ['verbunden', 'getrennt'], lock: ['offen', 'verriegelt'], problem: ['Problem', 'in Ordnung'], safety: ['unsicher', 'sicher'], plug: ['eingesteckt', 'ausgesteckt'], running: ['läuft', 'steht'], vibration: ['Erschütterung', 'ruhig'] };
const WORT = { on: 'an', off: 'aus', open: 'offen', closed: 'zu', opening: 'öffnet', closing: 'schließt', stopped: 'angehalten', locked: 'verriegelt', unlocked: 'offen', locking: 'verriegelt gleich', unlocking: 'öffnet', jammed: 'klemmt', home: 'zu Hause', not_home: 'unterwegs', docked: 'an der Station', cleaning: 'saugt', mowing: 'mäht', returning: 'fährt heim', paused: 'pausiert', idle: 'bereit', error: 'Fehler', armed_away: 'scharf', armed_home: 'scharf (zu Hause)', armed_night: 'scharf (Nacht)', disarmed: 'unscharf', triggered: 'Alarm', active: 'aktiv', above_horizon: 'über dem Horizont', below_horizon: 'unter dem Horizont' };

export function zustandText(id) {
  const z = zustand(id); if (!da(id)) return 'nicht erreichbar';
  const b = bereich(id), k = z.a.device_class;
  if (b === 'binary_sensor') return (KONTAKT[k] || ['an', 'aus'])[z.z === 'on' ? 0 : 1];
  if (k === 'timestamp' || ['button', 'input_button', 'scene', 'event'].includes(b)) { const d = new Date(z.z); if (isNaN(d)) return 'noch nie'; return d.toDateString() === new Date().toDateString() ? t('{} Uhr', d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })) : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }); }
  const n = Number(z.z), e = z.a.unit_of_measurement;
  return z.z !== '' && Number.isFinite(n) ? n.toLocaleString(LOCALE, { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 2 }) + (e ? (e[0] === '°' ? '' : ' ') + (e === '°C' ? '°' : e) : '') : WORT[z.z] || z.z;
}
const tun = (id, was, wert) => anfrage('kachel', 'POST', { id, tun: was, wert }).catch((e) => melden(e.message));

function Kamera({ id, name }) {
  const [n, setN] = useState(0), [weg, setWeg] = useState(false);
  useEffect(() => { const u = setInterval(() => { if (!document.hidden) { setWeg(false); setN((x) => x + 1); } }, 10000); return () => clearInterval(u); }, []);
  return html`<div class="karte gkachel breit bildkachel"><span class="rn">${name}</span>${weg ? html`<p class="still">Gerade kein Bild.</p>` : html`<img src=${`api/kachel/bild?id=${id}&n=${n}`} alt=${'Bild von ' + name} onError=${() => setWeg(true)} />`}</div>`;
}
export function Kachel({ id }) {
  useStand(); const [frage, setFrage] = useState(false), b = bereich(id), name = gerName(id), ok = da(id), z = zustand(id), text = zustandText(id);
  const kasten = (unten, klasse = '') => html`<div class=${'karte raumkachel gkachel ' + klasse}><span class="rn">${name}</span>${unten}</div>`;
  const rund = (zeichen, was, tu, aus) => html`<button class="rund" aria-label=${name + ' ' + was} disabled=${!ok || aus} onClick=${tu}>${zeichen}</button>`;
  if (['camera', 'image'].includes(b)) return html`<${Kamera} id=${id} name=${name} />`;
  if (b === 'media_player') return modul('medien') ? html`<div class="karte liste breit">${html`<${RaumMedien} ids=${[id]} />`}</div>` : null;
  if (SCHALTBAR.includes(b)) { const ein = an(id), d = dimmbar(id); return kasten(html`${d && ein && html`<${Regler} wert=${hell(id)} name=${name + ' Helligkeit'} aus=${!ok} fertig=${(w) => schalten(id, true, w)} />`}<div class="ru"><span class="gz">${!ok ? text : d && ein ? hell(id) + ' %' : ein ? 'an' : 'aus'}</span><${Schalter} an=${ein} name=${name} aus=${!ok} onClick=${() => schalten(id, !ein)} /></div>`, ein ? 'an' : ''); }
  if (b === 'climate') { const w = soll(id); return kasten(html`<div class="ru"><span class="gz">${ok ? grad(z.a.current_temperature ?? null) || heizText(id) : text}<small>${ok && heizText(id)}</small></span><span class="pm">${rund('−', 'kälter', () => heizen(id, -1))}<b>${ok ? grad(w ?? null) || 'aus' : ''}</b>${rund('+', 'wärmer', () => heizen(id, 1))}</span></div>`, 'breit'); }
  if (['number', 'input_number'].includes(b)) { const n = Number(z?.z), st = z?.a.step || 1, r = (x) => Math.round(x / st) * st, g = (x) => Math.round(Math.max(z.a.min ?? -1e9, Math.min(z.a.max ?? 1e9, r(x))) * 1e4) / 1e4; return kasten(html`<div class="ru"><span class="gz">${text}</span><span class="pm">${rund('−', 'weniger', () => tun(id, 'wert', g(n - st)), n <= z?.a.min)}${rund('+', 'mehr', () => tun(id, 'wert', g(n + st)), n >= z?.a.max)}</span></div>`, 'breit'); }
  if (['select', 'input_select'].includes(b)) return kasten(html`<select class="ort" aria-label=${name} disabled=${!ok} onChange=${(e) => tun(id, 'wahl', e.target.value)}>${(z?.a.options || []).map((x) => html`<option key=${x} value=${x} selected=${x === z.z}>${x}</option>`)}</select>`, 'breit');
  if (['cover', 'valve'].includes(b)) { const pos = z?.a.current_position; return kasten(html`<div class="ru"><span class="gz">${text}${pos > 0 && pos < 100 ? html`<small>${pos} %</small>` : ''}</span><span class="pm">${rund('↑', 'öffnen', () => tun(id, 'auf'), pos === 100)}${rund('■', 'anhalten', () => tun(id, 'stopp'))}${rund('↓', 'schließen', () => tun(id, 'zu'), pos === 0 || (pos == null && z?.z === 'closed'))}</span></div>`, 'breit'); }
  if (b === 'lock') { const zu = z?.z === 'locked'; return html`${kasten(html`<div class="ru"><span class="gz">${text}</span><button class="taste-text" disabled=${!ok} onClick=${() => (zu ? setFrage(true) : tun(id, 'zu'))}>${zu ? 'Öffnen' : 'Verriegeln'}</button></div>`, zu ? '' : 'an')}${frage && html`<${Rueckfrage} titel=${name + ' öffnen?'} text="Das Schloss wird sofort entriegelt." tun="Öffnen" gefahr ja=${() => tun(id, 'auf')} zu=${() => setFrage(false)} />`}`; }
  if (['scene', 'script', 'button', 'input_button'].includes(b)) return html`<button class="karte raumkachel gkachel ausloeser" disabled=${!ok && b !== 'button' && b !== 'input_button' && b !== 'scene'} onClick=${() => tun(id, 'los').then((r) => r && melden(name + ' ausgelöst.'))}><span class="rn">${name}</span><span class="gz still">${b === 'script' && z?.z === 'on' ? 'läuft' : 'Auslösen'}</span></button>`;
  if (['vacuum', 'lawn_mower'].includes(b)) { const los = ['cleaning', 'mowing'].includes(z?.z); return kasten(html`<div class="ru"><span class="gz">${text}</span><span class="pm"><button class="taste-text" disabled=${!ok} onClick=${() => tun(id, los ? 'pause' : 'los')}>${los ? 'Pause' : 'Start'}</button><button class="taste-text" disabled=${!ok || z?.z === 'docked'} onClick=${() => tun(id, 'heim')}>Zur Station</button></span></div>`, 'breit'); }
  return kasten(html`<div class="ru"><span class=${'gz' + (text.length < 9 ? ' gross' : '')}>${text}</span></div>`);
}
// Alle Gruppen eines Orts: '' ist die Startseite, sonst die Kennung eines Raums.
export function Gruppen({ ort = '' }) {
  const s = useStand();
  return s.config.kacheln.filter((g) => g.ort === ort && g.geraete.length).map((g) => html`<section class="block gruppenblock" key=${g.id}><div class="btitel"><h2>${g.titel}</h2></div><div class="kacheln">${g.geraete.map((id) => html`<${Kachel} key=${id} id=${id} />`)}</div></section>`);
}

const neueId = () => 'k' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
export function KachelEinstellungen() {
  const { d, anders, setzen, verwerfen, sichern } = useEntwurf('kacheln'), [laeuft, setLaeuft] = useState(false);
  const orte = alleRaeume(), los = async () => { setLaeuft(true); try { await sichern(); melden('Gespeichert.'); } catch (e) { melden(e.message); } setLaeuft(false); };
  const g = (i, teil) => setzen(d.map((x, j) => (j === i ? { ...x, ...teil } : x)));
  return html`<p class="still">Hol dir alles aus Home Assistant dazu, was Dashinger nicht von Haus aus kennt: Rollläden, Schlösser, Szenen, Skripte, Kameras, Saugroboter, beliebige Sensoren. Dashinger wählt für jedes Gerät die passende Kachel.</p>
    ${d.map((x, i) => html`<section class="karte gruppe-bau" key=${x.id}>
      <label class="feld" style="margin-top:0">Titel<input maxlength="40" value=${x.titel} onInput=${(e) => g(i, { titel: e.target.value })} /></label>
      <label class="feld">Wo<select value=${x.ort} onChange=${(e) => g(i, { ort: e.target.value })}><option value="" selected=${!x.ort}>Startseite</option>${orte.map((r) => html`<option key=${r.id} value=${r.id} selected=${x.ort === r.id}>${r.name}</option>`)}${x.ort && !orte.some((r) => r.id === x.ort) && html`<option value=${x.ort} selected>Raum gelöscht</option>`}</select></label>
      <div style="margin-top:12px"><${Zugeordnet} name="Geräte" art="alles" ids=${x.geraete} hinweis=${orte.find((r) => r.id === x.ort)?.name || ''} setzen=${(ids) => g(i, { geraete: ids.slice(0, 24) })} leer="auswählen" /></div>
      ${x.geraete.map((id, k) => html`<div class="zeile" key=${id}><span class="name">${gerName(id)}${gerName(id) !== haName(id) && html`<span class="neben unter">${haName(id)}</span>`}</span><${Pfeile} liste=${x.geraete} i=${k} name=${gerName(id)} setzen=${(l) => g(i, { geraete: l })} /></div>`)}
      <div class="paar" style="margin-top:10px"><button class="knopf leer" disabled=${i === 0} onClick=${() => setzen([...d.slice(0, i - 1), d[i], d[i - 1], ...d.slice(i + 1)])}>Weiter nach oben</button><button class="knopf rot" onClick=${() => setzen(d.filter((_, j) => j !== i))}>Gruppe löschen</button></div></section>`)}
    <button class="knopf leer voll" disabled=${d.length >= 30} onClick=${() => setzen([...kopie(d), { id: neueId(), titel: 'Neue Gruppe', ort: '', geraete: [] }])}>Gruppe dazu</button>
    ${anders && html`<div class="sichern"><button class="knopf leer" onClick=${verwerfen}>Verwerfen</button><button class="knopf" disabled=${laeuft} onClick=${los}>Speichern</button></div>`}`;
}
