// Vorschau ohne Server: ein erfundenes Haus antwortet anstelle von Dashinger und Home Assistant.
(() => {
  const wahl = new URLSearchParams(location.search), raffer = wahl.has('zeitraffer'), tempo = raffer ? 86400 / Number(wahl.get('zeitraffer') || 48) : 1;
  // Ein Junitag. Die Uhr läuft echt oder im Zeitraffer.
  const Echt = Date, start = wahl.get('um') || (raffer ? '05:10' : '10:24'), basis = new Echt(`2026-06-18T${/^\d\d:\d\d$/.test(start) ? start : '10:24'}:00`).getTime(), t0 = performance.now(), fest = wahl.has('steht');
  const jetzt = () => basis + (fest ? 0 : (performance.now() - t0) * tempo);
  class Uhr extends Echt { constructor(...a) { if (a.length) super(...a); else super(jetzt()); } static now() { return Math.floor(jetzt()); } }
  window.Date = Uhr;
  let zuSehen = true; const setI = window.setInterval.bind(window); window.setInterval = (f, ms, ...a) => (raffer && (ms === 5000 || ms === 30000) ? setI(() => { if (!document.hidden && zuSehen) f(...a); }, 100) : setI(f, ms, ...a));

  const std = (ms) => { const d = new Echt(ms); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }, mitternacht = (ms) => new Echt(ms).setHours(0, 0, 0, 0);
  const glocke = (h, m, b) => Math.exp(-(((h - m) / b) ** 2));
  const wolke = (h) => 1 - 0.55 * glocke(h, 15.6, 0.9) - 0.18 * glocke(h, 11.4, 0.35);
  const solar = (h) => (h > 5.3 && h < 21.4 ? 7200 * Math.sin(Math.PI * (h - 5.3) / 16.1) ** 1.6 * wolke(h) : 0);
  const last = (h) => 310 + 70 * Math.sin(h * 2.3) + 1500 * glocke(h, 7, 0.5) + 2300 * glocke(h, 12.4, 0.45) + 1500 * glocke(h, 19, 1.1) + 380 * glocke(h, 21.5, 1.4);
  // Ein Tag in Fünfminuten-Schritten: was in die Speicher geht, was herauskommt, was das Netz übernimmt.
  const TAG = (() => { let kwh = 3; const l = []; for (let runde = 0; runde < 2; runde++) for (let i = 0; i < 288; i++) { const h = i / 12, s = solar(h), v = last(h), rest = s - v; let akku = rest > 0 ? Math.min(rest, 2300, (15 - kwh) * 12000) : -Math.min(-rest, 3000, Math.max(0, kwh - 1.2) * 12000); kwh += akku / 12000; l[i] = { s, v, akku, netz: v + akku - s, kwh }; } return l; })();
  const um = (h) => { const x = h * 12, i = Math.floor(x) % 288, j = (i + 1) % 288, k = x % 1, a = TAG[i], b = TAG[j]; return Object.fromEntries(Object.keys(a).map((n) => [n, a[n] + (b[n] - a[n]) * k])); };

  const config = /*CONFIG*/{};
  if (['hell', 'dunkel'].includes(wahl.get('licht'))) config.darstellung = wahl.get('licht');
  if (wahl.get('ohne')) for (const m of wahl.get('ohne').split(',')) config.module[m] = false;
  const hand = new Map(); // Was jemand in der Vorschau selbst geschaltet hat
  const plan = { 'light.wohnzimmer': (h) => h > 20.6 && h < 23.2, 'light.stehlampe': (h) => h > 21 && h < 23.4, 'light.kueche': (h) => (h > 6.2 && h < 7) || (h > 20.8 && h < 21.8), 'light.schlafzimmer': (h) => (h > 5.9 && h < 6.4) || (h > 22.6 && h < 23.7), 'light.kinderzimmer': (h) => h > 20.4 && h < 21.3, 'light.bad': (h) => (h > 6.1 && h < 6.9) || (h > 22.2 && h < 22.7), 'light.terrasse': (h) => h > 21.2 && h < 22.9, 'light.buero': (h) => false, 'switch.fernseher': (h) => h > 20 && h < 22.6, 'switch.kaffee': (h) => h > 6.3 && h < 7.2, 'switch.waschmaschine': (h) => h > 10 && h < 12.2, 'switch.bewaesserung': (h) => h > 5.5 && h < 6.2 };
  const hell = { 'light.wohnzimmer': 70, 'light.stehlampe': 45, 'light.kueche': 90, 'light.schlafzimmer': 35, 'light.kinderzimmer': 50, 'light.bad': 80, 'light.terrasse': 60, 'light.buero': 80 };
  const NAMEN = { 'light.wohnzimmer': 'Deckenlicht', 'light.stehlampe': 'Stehlampe', 'light.kueche': 'Küche', 'light.schlafzimmer': 'Schlafzimmer', 'light.kinderzimmer': 'Kinderzimmer', 'light.bad': 'Bad', 'light.terrasse': 'Terrasse', 'light.buero': 'Büro', 'switch.fernseher': 'Fernseher', 'switch.kaffee': 'Kaffeemaschine', 'switch.waschmaschine': 'Waschmaschine', 'switch.bewaesserung': 'Bewässerung', 'cover.sued': 'Rollläden Süd', 'lock.haustuer': 'Haustür', 'scene.kino': 'Kinoabend', 'script.gute_nacht': 'Gute Nacht', 'sensor.co2': 'CO₂ Büro', 'vacuum.sauger': 'Saugroboter', 'sensor.regentonne': 'Regentonne', 'binary_sensor.fenster_buero': 'Fenster', 'binary_sensor.fenster_schlaf': 'Fenster' };
  const RAUM = { wohnzimmer: 22.1, kueche: 22.6, buero: 23.2, schlafzimmer: 20.4, kinderzimmer: 21.8, bad: 23 }, sollwert = { wohnzimmer: 21, kueche: 20, buero: 20.5, schlafzimmer: 18, kinderzimmer: 21, bad: 22 };
  function zustaende(h) {
    const z = {}, a = (id, state, attr = {}) => { z[id] = { z: String(state), a: { friendly_name: NAMEN[id] || id, ...attr } }; }, w = (id, sonst) => (hand.has(id) ? hand.get(id) : sonst);
    for (const [id, f] of Object.entries(plan)) { const an = w(id, f(h)); a(id, an ? 'on' : 'off', id.startsWith('light.') ? { supported_color_modes: ['brightness'], ...(an && { brightness: hell[id] * 2.55 }) } : {}); }
    for (const [r, t] of Object.entries(RAUM)) { a('climate.' + r, 'heat', { friendly_name: 'Heizung', current_temperature: Math.round((t + 1.3 * Math.sin((h - 10) / 24 * 6.28)) * 10) / 10, temperature: sollwert[r], min_temp: 5, max_temp: 28, target_temp_step: 0.5, hvac_modes: ['off', 'heat'], hvac_action: 'idle' }); a('sensor.feuchte_' + r, Math.round(48 + 6 * Math.sin(h / 3 + t)), { friendly_name: 'Feuchte', unit_of_measurement: '%', device_class: 'humidity' }); }
    a('binary_sensor.fenster_buero', w('fb', h > 8 && h < 14) ? 'on' : 'off', { device_class: 'window' }); a('binary_sensor.fenster_schlaf', h < 6.6 || h > 21.8 ? 'on' : 'off', { device_class: 'window' });
    const pos = w('cover.sued', h > 12.2 && h < 17 ? 40 : h > 6.3 && h < 22 ? 100 : 0); a('cover.sued', pos ? 'open' : 'closed', { current_position: pos }); a('lock.haustuer', w('lock.haustuer', h < 6.8 || h > 21.5) ? 'locked' : 'unlocked'); a('scene.kino', new Echt(basis - 9e7).toISOString()); a('script.gute_nacht', 'off');
    a('sensor.co2', Math.round(560 + 240 * glocke(h, 11, 2.4)), { unit_of_measurement: 'ppm' }); a('vacuum.sauger', w('vacuum.sauger', h > 9.6 && h < 11 ? 'cleaning' : 'docked')); a('sensor.regentonne', Math.round(h > 16 ? 82 : 61), { unit_of_measurement: '%' });
    return z;
  }
  const schalter = { regelung: true, notaus: false };
  function solasi(h) {
    const x = um(h), teil = (n, a, b, gross, pv) => { const soc = Math.min(100, x.kwh / 15 * 100 + b); return { name: n, soc: Math.round(soc), kwh: Math.round(soc * gross / 10) / 10, gross, watt: Math.round(-x.akku * a), lage: '' }; };
    return { lebt: true, zustand: x.akku > 40 ? 'Laden' : x.akku < -40 ? 'Entladen' : 'Bereit', betrieb: 'live', modus: 'Ausgewogen', grund: '', zaehler: true, solar: Math.round(x.s), haus: Math.round(x.v), netz: Math.round(x.netz), ueberschuss: Math.max(0, Math.round(x.s - x.v)), soc: Math.round(x.kwh / 15 * 1000) / 10, speicher: [teil('Keller', 0.67, 0, 10), teil('Garage', 0.33, 0, 5)],
      heute: { solar: 0, haus: 0, netz: 0, autarkie: 0.93 }, phasen: [{ name: 'L1', watt: Math.round(x.v * 0.45) }, { name: 'L2', watt: Math.round(x.v * 0.31) }, { name: 'L3', watt: Math.round(x.v * 0.24) }], schalter };
  }
  const verlauf = (t) => { const aus = { t: [], solar: [], haus: [], speicher: [] }, ende = Math.floor(t / 3e5) * 300; for (let i = 287; i >= 0; i--) { const z = ende - i * 300, x = um(std(z * 1000)); aus.t.push(z); aus.solar.push(Math.round(x.s)); aus.haus.push(Math.round(x.v)); aus.speicher.push(Math.round(Math.max(0, -x.akku))); } return aus; };
  const WETTER = [[0, 'clear-night'], [5, 'sunny'], [10.8, 'partlycloudy'], [14.7, 'rainy'], [16.3, 'partlycloudy'], [18, 'sunny'], [21.5, 'clear-night']], art = (h) => WETTER.findLast(([a]) => a <= h)[1], grad = (h) => Math.round((18.5 + 6.5 * Math.sin((h - 9.5) / 24 * 6.28) - 2.5 * glocke(h, 15.6, 1)) * 10) / 10;
  function wetter(t) {
    const tag = mitternacht(t), h = std(t), voll = Math.floor(t / 36e5) * 36e5;
    return { quelle: 'weather.demo', name: 'Wetter', jetzt: { art: art(h), temp: grad(h), wolken: art(h) === 'rainy' ? 90 : art(h) === 'partlycloudy' ? 45 : 8 }, tage: ['partlycloudy', 'sunny', 'partlycloudy', 'rainy'].map((x, i) => ({ t: tag + (i * 24 + 12) * 36e5, art: x, temp: [25, 27, 24, 19][i], min: [13, 14, 15, 12][i], wolken: null })),
      stunden: Array.from({ length: 30 }, (_, i) => { const z = voll + (i + 1) * 36e5; return { t: z, art: art(std(z)), temp: grad(std(z)), min: null, wolken: null }; }), gewesen: [-1, 0].flatMap((d) => WETTER.map(([a, x]) => [tag + (d * 24 + a) * 36e5, x])).filter(([z]) => z <= t), solar: [0, 1, 2].flatMap((d) => Array.from({ length: 24 }, (_, i) => [tag + (d * 24 + i) * 36e5, Math.round(solar(i + 0.5) * [1, 1.06, 0.8][d])]).filter((x) => x[1] > 0)) };
  }
  // ---------- Musik: Titel und Namen sind erfunden ----------
  const LIEDER = [['Blaue Stunde', 'Die Nachtfalter', 'Erste Runde', 214], ['Kiesweg', 'Lina Hartmut', 'Sommer 90', 187], ['Morgens um vier', 'Kollektiv Nord', 'Hafen', 243], ['Lichtschalter', 'Vier Ohm', 'Sicherung', 201]];
  const LISTEN = [['Sonntag', 'Playlist'], ['Beim Kochen', 'Playlist'], ['Konzentration', 'Playlist'], ['Grillabend', 'Playlist'], ['Ruhig werden', 'Playlist']];
  const ALLES = ['pause', 'spulen', 'laut', 'zurueck', 'weiter', 'starten', 'quelle', 'spielen', 'zufall', 'stoebern', 'wiederholen'], ECHO = ['pause', 'laut', 'stumm', 'zurueck', 'weiter', 'starten', 'schritt', 'stopp', 'spielen'];
  let nr = 0; const lied = (i = nr) => { const [titel, wer, album, dauer] = LIEDER[i % LIEDER.length]; return { titel, wer, album, dauer, bild: 'lied' + i % LIEDER.length }; };
  const leer = { titel: '', wer: '', album: '', bild: '', stumm: false, quelle: '', quellen: [], dauer: null, pos: null, um: null, zufall: false, wiederholen: 'off', gruppe: [], ansage: false, da: true };
  let medien = [
    { ...leer, id: 'media_player.spotify', name: 'Spotify', art: 'spotify', z: 'playing', kann: ALLES, laut: 35, quelle: 'Echo Küche', quellen: ['Echo Küche', 'Echo Büro', 'Laptop'], pos: 48, um: jetzt(), ...lied(0) },
    { ...leer, id: 'media_player.echo_kueche', name: 'Echo Küche', art: 'alexa', z: 'idle', kann: ECHO, laut: 35, ansage: true }, { ...leer, id: 'media_player.echo_buero', name: 'Echo Büro', art: 'alexa', z: 'idle', kann: ECHO, laut: 20, ansage: true },
    { ...leer, id: 'media_player.fernseher', name: 'Fernseher', art: '', z: 'off', kann: ['laut', 'stumm', 'an', 'aus', 'quelle', 'pause', 'spielen'], laut: 18, quellen: ['TV', 'HDMI 1'] }, { ...leer, id: 'media_player.box', name: 'Box Terrasse', art: '', z: 'idle', kann: ['laut', 'starten', 'gruppe', 'pause', 'spielen'], laut: 40, ansage: true }];
  const spieler = (id, teil) => { medien = medien.map((p) => (p.id === id ? { ...p, ...teil, um: Date.now() } : p)); };
  const pos = (p) => (p.pos == null ? 0 : p.pos + (p.z === 'playing' ? (Date.now() - p.um) / 1000 : 0));
  const drucker = (h) => { const q = Math.min(100, Math.max(1, Math.round((h - 7) / 9 * 100))), fertig = h < 7 || q >= 100; return [{ id: 'd1', entity: 'sensor.d1', name: 'Drucker', modell: '', zustand: fertig ? 'finished' : 'printing', raeumen: fertig, fortschritt: fertig ? 100 : q, restMin: fertig ? 0 : Math.round((16 - h) * 60), fertigUm: fertig ? null : new Echt(mitternacht(jetzt()) + 16 * 36e5).toISOString(), datei: 'Blumentopf.3mf', schicht: q * 4, schichten: 400, meldung: '', temps: [{ name: 'Düse', ist: fertig ? 31 : 220, soll: fertig ? 0 : 220 }, { name: 'Bett', ist: fertig ? 27 : 60, soll: fertig ? 0 : 60 }], filament: [{ material: 'PLA', farbe: '#2E9C64', menge: '620 g', aktiv: true }], danach: '', wartend: 0, leistung: fertig ? 8 : 132, licht: true, kamera: false, marke: null }]; };
  const zwei = (n) => String(n).padStart(2, '0'), zeit = (tage, uhr) => { const d = new Echt(mitternacht(basis) + tage * 864e5); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${uhr}`; };
  const telefon = { fehler: '', geholt: 1, monitor: true, klingelt: null, tam: [{ nr: 0, name: 'Anrufbeantworter', an: true }], internet: { verbunden: true, max: 250, jetzt: 18.4 }, gast: { an: false, name: 'Gäste' },
    // Rufnummern aus dem Bereich, den die Bundesnetzagentur für Film und Fernsehen freihält
    anrufe: [['weg', 'Hanna', '03023125014', 0, '09:41', 0], ['ein', 'Werkstatt', '03023125061', 0, '08:55', 4], ['aus', 'Opa Karl', '03023125027', -1, '18:20', 22], ['ein', '', '03023125088', -1, '14:02', 2], ['weg', 'Praxis Sommer', '03023125045', -2, '11:15', 0], ['aus', 'Praxis Sommer', '03023125045', -2, '11:40', 5]].map(([a, name, nummer, t, u, minuten]) => ({ art: a, name, nummer, zeit: zeit(t, u), minuten })), nachrichten: [{ tam: 0, nr: 1, name: 'Hanna', nummer: '03023125014', zeit: zeit(0, '09:42'), dauer: 21, neu: true }] };

  const senden = new Set(), alles = () => { const t = jetzt(), h = std(t); return { app: true, version: '/*VERSION*/', config, verbindung: { eingerichtet: true, verbunden: true, fehler: '', ort: { breite: 50.5, laenge: -new Echt(basis).getTimezoneOffset() / 4 - (new Echt(2026, 0, 1).getTimezoneOffset() > new Echt(basis).getTimezoneOffset() ? 15 : 0) } }, zustaende: zustaende(h), update: { verfuegbar: null, bereit: null, geprueft: 0, starter: false }, solasi: solasi(h), solasiVerlauf: verlauf(t), druck: config.module.druck ? drucker(h) : [], terrarium: null, wetter: config.module.wetter ? wetter(t) : null, telefon: config.module.telefon ? telefon : null, medien: config.module.medien ? medien : [] }; };
  let zuletzt = 0;
  const schub = (ganz) => {
    const t = jetzt(), h = std(t), p = medien[0];
    if (p.z === 'playing' && p.dauer && (raffer ? performance.now() - zuletzt > 9000 : pos(p) >= p.dauer)) { zuletzt = performance.now(); nr++; spieler(p.id, { ...lied(), pos: 0 }); }
    const d = ganz ? alles() : { zustaende: zustaende(h), solasi: solasi(h), solasiVerlauf: verlauf(t), medien: config.module.medien ? medien : [], ...(raffer && { wetter: wetter(t), druck: config.module.druck ? drucker(h) : [] }) };
    for (const q of senden) q.onmessage?.({ data: JSON.stringify(d) });
  };
  new IntersectionObserver((e) => { zuSehen = e[0].isIntersecting; }).observe(document.documentElement);
  setI(() => { if (!document.hidden && zuSehen) schub(); }, raffer ? 200 : 4000);
  window.EventSource = class { constructor() { this.readyState = 1; senden.add(this); setTimeout(() => this.onmessage?.({ data: JSON.stringify(alles()) }), 0); this.puls = setInterval(() => this.onmessage?.({ data: '{"puls":1}' }), 10000); } close() { clearInterval(this.puls); senden.delete(this); } };

  const menge = (rolle, ms, s) => { const h = std(ms), x = um(h), f = 1 + 0.12 * Math.sin(Math.floor(ms / 864e5) * 1.7); const w = { solar: x.s, bezug: Math.max(0, x.netz), einspeisung: Math.max(0, -x.netz), geladen: Math.max(0, x.akku), entladen: Math.max(0, -x.akku) }[rolle]; if (w != null) return w * s / 36e5 / 1000 * f; return (rolle === 'wasser' ? 1.5 + 34 * glocke(h, 7, 0.7) + 14 * glocke(h, 12.8, 0.8) + 26 * glocke(h, 19.4, 1.3) : 60 * glocke(h, 5.8, 0.4)) * s / 36e5 * f; };
  function statistik(von, schritt) {
    const reihen = {}, bis = jetzt();
    for (const r of ['bezug', 'einspeisung', 'solar', 'geladen', 'entladen', 'wasser', 'garten']) { const l = []; if (schritt === '5minute') for (let t = von; t < bis - 3e5; t += 3e5) l.push([t, menge(r, t, 3e5)]); else { let t = new Echt(von); while (t.getTime() < bis) { const a = t.getTime(), n = new Echt(a); if (schritt === 'day') n.setDate(n.getDate() + 1); else n.setMonth(n.getMonth() + 1); let s = 0; const tag = mitternacht(a), ganz = Math.min(n.getTime(), bis); for (let k = 0; k < 24; k++) s += menge(r, tag + (k + 0.5) * 36e5, 36e5); const m = new Echt(a).getMonth(), jahr = schritt === 'month' ? (r === 'solar' || r === 'einspeisung' ? 0.35 + 0.65 * Math.sin(Math.PI * (m + 0.5) / 12) : r === 'bezug' ? 2.6 - 2 * Math.sin(Math.PI * (m + 0.5) / 12) : 1) : 1; l.push([a, s * jahr * (ganz - a) / 864e5]); t = n; } } reihen[r] = l; }
    return { von, schritt, quellen: Object.fromEntries(Object.keys(reihen).map((r) => [r, ['sensor.' + r]])), reihen, zaehler: { bezug: [{ id: 'sensor.bezug', name: 'Stromzähler', wert: 8412.4, einheit: 'kWh' }], wasser: [{ id: 'sensor.wasser', name: 'Wasserzähler Haus', wert: 412.6, einheit: 'm³' }], garten: [{ id: 'sensor.garten', name: 'Wasserzähler Garten', wert: 38.1, einheit: 'm³' }] } };
  }
  const datum = (n) => zeit(n, '').slice(0, 10), NUR = 'Das geht in der Vorschau nicht.';
  const tun = {
    'GET alles': alles, 'GET entitaeten': () => Object.entries(zustaende(std(jetzt()))).map(([id, z]) => ({ id, name: z.a.friendly_name, klasse: z.a.device_class || '', einheit: z.a.unit_of_measurement || '', z: z.z })), 'GET fern': () => ({ moeglich: true, an: true, geladen: true, aussen: 'https://dein-home-assistant.example' }),
    'GET kalender': () => { const null0 = mitternacht(jetzt()), tag = (ms) => { const d = new Echt(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; return { heute: tag(null0), tage: 7, termine: [[0, 18.5, 'Elternabend', 'Schule', 0], [1, 9, 'Zahnarzt', '', 0], [3, 19, 'Spieleabend', 'bei uns', 1]].map(([n, h, titel, ort, quelle]) => { const ab = null0 + n * 864e5 + h * 36e5; return { start: new Echt(ab).toISOString(), ende: new Echt(ab + 54e5).toISOString(), ganztag: false, datum: tag(ab), titel, ort, quelle, kalender: 'Familie' }; }) }; },
    'GET muell': () => { const t = Math.round((mitternacht(jetzt()) - mitternacht(basis)) / 864e5); return { heute: datum(t), tage: 14, termine: [[1, 'Bio'], [1, 'Papier'], [4, 'Gelber Sack'], [8, 'Restmüll']].map(([n, titel]) => ({ datum: datum(t + n), titel })) }; },
    'GET statistik': (q) => statistik(Number(q.get('von')), q.get('schritt')), 'GET medien/stoebern': (q) => (q.get('typ') ? { titel: 'Playlists', liste: LISTEN.map(([titel], i) => ({ titel, klasse: 'playlist', typ: 'playlist', inhalt: titel, start: true, auf: false, bild: 'liste' + i })) } : { titel: 'Spotify', liste: ['Playlists', 'Alben', 'Zuletzt gehört'].map((titel, i) => ({ titel, klasse: 'directory', typ: 'x', inhalt: titel, start: false, auf: true, bild: 'ordner' + i })) }),
    'PUT config': ({ stand, ...teile }) => { Object.assign(config, teile, { stand: config.stand + 1 }); setTimeout(() => schub(true), 0); return { stand: config.stand }; },
    'POST schalten': ({ id, an, helligkeit }) => { hand.set(id, an); if (helligkeit) hell[id] = helligkeit; }, 'POST heizen': ({ id, soll }) => { sollwert[id.split('.')[1]] = soll; }, 'POST alles-aus': () => { for (const id of Object.keys(hell)) hand.set(id, false); }, 'POST solasi': ({ was, an }) => { schalter[was] = an; },
    'POST kachel': ({ id, tun: t }) => { if (id === 'cover.sued') hand.set(id, t === 'auf' ? 100 : t === 'zu' ? 0 : 50); if (id === 'lock.haustuer') hand.set(id, t === 'zu'); if (id === 'vacuum.sauger') hand.set(id, { los: 'cleaning', pause: 'paused', heim: 'returning' }[t]); },
    'POST medien': ({ id, tun: t, wert }) => { const p = medien.find((x) => x.id === id); if (t === 'weiter' || t === 'zurueck') { nr += t === 'weiter' ? 1 : LIEDER.length - 1; spieler(id, { ...lied(), pos: 0, z: 'playing' }); } else spieler(id, { spielen: { z: 'playing', ...(p.titel ? { pos: pos(p) } : { ...lied(1), pos: 0 }) }, pause: { z: 'paused', pos: pos(p) }, stopp: { z: 'idle' }, laut: { laut: wert, pos: pos(p) }, stumm: { stumm: wert, pos: pos(p) }, zufall: { zufall: wert, pos: pos(p) }, wiederholen: { wiederholen: wert, pos: pos(p) }, quelle: { quelle: wert, pos: pos(p) }, spulen: { pos: wert }, gruppe: { gruppe: wert } }[t] || {}); },
    'POST medien/starten': ({ id, wunsch, inhalt, quelle }) => { nr++; spieler(id, { ...lied(), ...(wunsch && { titel: wunsch, wer: '', album: '' }), ...(quelle && { quelle }), pos: 0, z: 'playing' }); }, 'POST medien/ansagen': () => {}, 'POST telefon/neu': () => {}, 'POST telefon/gast': ({ an }) => { telefon.gast.an = an; schub(true); }, 'POST telefon/beantworter': ({ an }) => { telefon.tam[0].an = an; schub(true); }
  };
  const echtesFetch = window.fetch.bind(window);
  window.fetch = async (u, o = {}) => {
    if (!String(u).startsWith('api/')) return echtesFetch(u, o);
    const [weg, q] = String(u).slice(4).split('?'), f = tun[`${o.method || 'GET'} ${weg}`], antwort = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });
    if (!f) return antwort({ fehler: NUR }, 400);
    const r = f(o.method && o.method !== 'GET' ? JSON.parse(o.body || '{}') : new URLSearchParams(q)); if (o.method === 'POST') setTimeout(schub, 0);
    return antwort(r || { ok: true });
  };
  // Erfundene Cover, aus dem Schlüssel gezeichnet
  const FARBEN = [['#1D3B5C', '#F0B429', '#E8EDEF'], ['#7A3E2B', '#F2C9A0', '#2B2320'], ['#21493F', '#C9E3C2', '#F0B429'], ['#3A2E55', '#E58A6B', '#F4E3D0'], ['#0F5C6E', '#F6D58A', '#0A2D36']];
  const cover = (k) => { const n = Number(k.replace(/\D/g, '')) || 0, [a, b, c] = FARBEN[(n + (k.startsWith('liste') ? 2 : k.startsWith('ordner') ? 4 : 0)) % 5], m = [`<circle cx="60" cy="66" r="30" fill="${b}"/><path d="M0 74h120v46H0z" fill="${c}" opacity=".9"/><path d="M0 74h120v7H0z" fill="${a}" opacity=".5"/>`, `<path d="M0 120 48 0h26L64 120z" fill="${b}"/><path d="M82 120 88 50h32v70z" fill="${c}"/>`, `<path d="M0 90q30-34 60 0t60 0v30H0z" fill="${b}"/><path d="M0 104q30-26 60 0t60 0v16H0z" fill="${c}"/><circle cx="90" cy="30" r="11" fill="${c}"/>`, `<rect x="34" y="26" width="52" height="68" rx="6" fill="${b}"/><rect x="50" y="38" width="20" height="30" rx="3" fill="${c}"/>`, `<path d="M10 60h20l12-34 18 68 16-50 10 16h24" fill="none" stroke="${b}" stroke-width="7" stroke-linejoin="round"/>`][(n + k.length) % 5]; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${a}"/>${m}</svg>`); };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(u) { const m = /^api\/medien\/bild\?(?:k=|id=[^&]+&v=)([\w]+)/.exec(u); src.set.call(this, m ? cover(m[1]) : u); } });
  addEventListener('message', (e) => { if (e.origin !== location.origin) return; if (e.data?.licht) { config.darstellung = e.data.licht; schub(true); } if (typeof e.data?.weg === 'string') location.hash = e.data.weg; });
})();
