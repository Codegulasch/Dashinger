import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { spielhaus, TOKEN } from './spielhaus.js';
import http from 'node:http';
import { HomeAssistant } from '../server/ha.js';
import { modellAus } from '../server/druck.js';
import { solar, jetzt as wetterJetzt } from '../server/wetter.js';
const PORT = 18190, B = `http://127.0.0.1:${PORT}`, daten = fs.mkdtempSync(path.join(os.tmpdir(), 'dashinger-'));
let ha, p, keks = '';
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bis = async (fn, was) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await warte(50); } assert.fail('Nicht eingetreten: ' + was); };
const ruf = async (weg, methode = 'GET', d, kopf = { 'X-Dashinger': '1' }) => { const r = await fetch(B + '/api/' + weg, { method: methode, headers: { 'Content-Type': 'application/json', cookie: keks, ...kopf }, body: d && JSON.stringify(d) }); const c = r.headers.get('set-cookie'); if (c) keks = c.split(';')[0]; return { code: r.status, d: await r.json() }; };
const starten = async () => { p = spawn(process.execPath, ['server/start.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT, DATEN: daten }, stdio: ['ignore', 'pipe', 'inherit'] }); await bis(async () => { try { return (await fetch(B + '/api/gesund')).ok; } catch { return false; } }, 'Start'); };
const stoppen = () => new Promise((r) => { p.on('exit', r); p.kill('SIGTERM'); });
before(async () => { ha = await spielhaus(); await starten(); });
after(async () => { await stoppen(); ha.zu(); fs.rmSync(daten, { recursive: true }); });

test('Einrichten: falscher Token wird abgelehnt, richtiger verbindet, Token bleibt geheim', async () => {
  assert.equal((await ruf('verbinden', 'POST', { url: ha.url, token: 'falsch' })).code, 400);
  assert.equal((await ruf('verbinden', 'POST', { url: 'quatsch', token: 'x' })).code, 400);
  assert.equal((await ruf('verbinden', 'POST', { url: ha.url + '/', token: TOKEN })).code, 200);
  await bis(async () => (await ruf('alles')).d.verbindung.verbunden, 'Verbindung');
  assert.ok(!JSON.stringify((await ruf('alles')).d).includes(TOKEN));
  assert.equal(fs.statSync(path.join(daten, 'dashinger.json')).mode & 0o777, 0o600);
  assert.equal((await ruf('verbinden', 'POST', { url: 'http://127.0.0.1:1', token: '' })).code, 400);
});
test('Räume zuordnen, nur Zugeordnetes lässt sich schalten', async () => {
  const c = (await ruf('alles')).d.config, w = c.haus[0].raeume[0], b = c.haus[0].raeume[2];
  w.licht = ['light.wohnzimmer']; w.heizung = ['climate.wohnzimmer']; b.licht = ['switch.shelly_buero']; c.haus[1].raeume[0].heizung = ['climate.gast'];
  assert.equal((await ruf('schalten', 'POST', { id: 'light.wohnzimmer', an: false })).code, 403);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, haus: c.haus })).code, 200);
  assert.equal((await ruf('schalten', 'POST', { id: 'light.wohnzimmer', an: true, helligkeit: 30 })).code, 200);
  await bis(() => ha.z.get('light.wohnzimmer').attributes.brightness === 77, 'gedimmt');
  assert.equal((await ruf('schalten', 'POST', { id: 'switch.shelly_buero', an: true })).code, 200);
  await bis(() => ha.z.get('switch.shelly_buero').state === 'on', 'Shelly an');
  assert.equal((await ruf('schalten', 'POST', { id: 'switch.nicht_zugeordnet', an: false })).code, 403);
  await ruf('alles-aus', 'POST', {});
  await bis(() => ha.z.get('switch.shelly_buero').state === 'off' && ha.z.get('light.wohnzimmer').state === 'off', 'alles aus');
  assert.equal(ha.z.get('switch.nicht_zugeordnet').state, 'on'); assert.equal(ha.z.get('light.kueche').state, 'on');
});
test('Heizung: Grenzen gelten, ausgeschaltete wird eingeschaltet', async () => {
  assert.equal((await ruf('heizen', 'POST', { id: 'climate.wohnzimmer', soll: 40 })).code, 400);
  assert.equal((await ruf('heizen', 'POST', { id: 'climate.gast', soll: 20.5 })).code, 200);
  await bis(() => ha.z.get('climate.gast').state === 'heat' && ha.z.get('climate.gast').attributes.temperature === 20.5, 'Gast heizt');
});
test('Zwei Geräte bearbeiten gleichzeitig: der Zweite überschreibt nichts', async () => {
  const c = (await ruf('alles')).d.config;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, darstellung: 'hell' })).code, 200);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, darstellung: 'dunkel' })).code, 409);
});
test('Unsinn wird nicht gespeichert', async () => {
  const c = (await ruf('alles')).d.config, k = (f) => { const h = structuredClone(c.haus); f(h); return ruf('config', 'PUT', { stand: c.stand, haus: h }); };
  assert.equal((await k((h) => { h[0].raeume[0].name = ' '; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume[0].licht = ['lock.haustuer']; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume[0].id = h[0].raeume[1].id; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume = []; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume[1].x = h[0].raeume[0].x + 1; h[0].raeume[1].y = h[0].raeume[0].y; })).code, 400, 'Überlappung');
  assert.equal((await k((h) => { h[0].raeume[0].x = 23; })).code, 400, 'ragt aus dem Raster');
  assert.equal((await k((h) => { h[0].raeume[0].b = 1; })).code, 400, 'zu schmal');
  assert.equal((await k((h) => { h[0].raeume[0].y = -1; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume[0].x = 1.5; })).code, 400);
  assert.equal((await k((h) => { h[0].raeume[0].anbauten = [{ x: 0, y: 60, b: 4, h: 4 }]; })).code, 400, 'Anbau hängt nicht am Raum');
  assert.equal((await k((h) => { h[0].raeume[0].anbauten = 5; })).code, 400);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, passwort: 'x' })).code, 400);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, haus: c.haus }, {})).code, 403);
});
test('Grundriss: Anbauten und Fensterseite bleiben erhalten, alte Aufbauten werden umgerechnet', async () => {
  let c = (await ruf('alles')).d.config, h = structuredClone(c.haus); const vorher = structuredClone(c.haus);
  assert.equal(c.haus[0].spalten, 24);
  assert.deepEqual(c.haus[0].raeume.slice(0, 3).map((r) => [r.x, r.y, r.b, r.h]), [[0, 0, 10, 8], [10, 0, 8, 8], [18, 0, 6, 8]]);
  h[0].raeume[0].anbauten = [{ x: 0, y: 16, b: 4, h: 4 }]; h[0].raeume[0].seite = 'l';
  h[0].raeume[0].h = 16; h[0].raeume = [h[0].raeume[0]];
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, haus: h })).code, 200);
  c = (await ruf('alles')).d.config; assert.deepEqual(c.haus[0].raeume[0].anbauten, [{ x: 0, y: 16, b: 4, h: 4 }]); assert.equal(c.haus[0].raeume[0].seite, 'l');
  const alt = [{ id: 'g', name: 'Alt', reihen: [[{ id: 'a', name: 'A', breite: 6 }, { id: 'b', name: 'B', breite: 3 }], [{ id: 'c', name: 'C', breite: 4 }]] }];
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, haus: alt })).code, 200);
  c = (await ruf('alles')).d.config; assert.deepEqual(c.haus[0].raeume.map((r) => [r.id, r.x, r.y, r.b, r.h]), [['a', 0, 0, 16, 8], ['b', 16, 0, 8, 8], ['c', 0, 8, 24, 8]]); assert.ok(!('reihen' in c.haus[0]));
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, symbole: { 'switch.fernseher': 'tv', 'switch.x': 'keins' } })).code, 200);
  c = (await ruf('alles')).d.config; assert.deepEqual(c.symbole, { 'switch.fernseher': 'tv', 'switch.x': 'keins' });
  for (const falsch of [{ 'switch.x': 'rakete' }, { 'kein id': 'tv' }, [], { 'switch.x': 'constructor' }]) assert.equal((await ruf('config', 'PUT', { stand: c.stand, symbole: falsch })).code, 400, JSON.stringify(falsch));
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, haus: vorher, symbole: {} })).code, 200);
});
test('Gerätenamen: eigene Namen speichern, Leeres entfernt, Unsinn wird abgelehnt', async () => {
  let c = (await ruf('alles')).d.config; assert.deepEqual(c.namen, {});
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, namen: { 'light.wohnzimmer': ' Decke ', 'light.kueche': '  ' } })).code, 200);
  c = (await ruf('alles')).d.config; assert.deepEqual(c.namen, { 'light.wohnzimmer': 'Decke' });
  for (const falsch of [{ 'kein id': 'x' }, { 'light.x': 'x'.repeat(41) }, { 'light.x': 5 }, [], 'x']) assert.equal((await ruf('config', 'PUT', { stand: c.stand, namen: falsch })).code, 400, JSON.stringify(falsch));
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, namen: {} })).code, 200); assert.deepEqual((await ruf('alles')).d.config.namen, {});
});
test('Müll: Kalender und Sensoren werden gelesen, nur das Fenster der nächsten Tage kommt an', async () => {
  let c = (await ruf('alles')).d.config; assert.deepEqual(c.muell.quellen, []); assert.equal(c.start.bausteine.at(-1).art, 'muell');
  assert.deepEqual((await ruf('muell')).d.termine, []);
  for (const falsch of [{ quellen: ['light.x'] }, { quellen: [], sorten: [{ name: 'A', suche: '', farbe: 'rot' }] }, { quellen: [], sorten: [{ name: ' ', suche: '', farbe: '#112233' }] }]) assert.equal((await ruf('config', 'PUT', { stand: c.stand, muell: falsch })).code, 400, JSON.stringify(falsch));
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, muell: { quellen: ['calendar.abfall', 'sensor.abfall_bio'], tage: 14, sorten: c.muell.sorten } })).code, 200);
  const r = (await ruf('muell')).d, titel = r.termine.map((t) => t.titel);
  assert.deepEqual(titel.sort(), ['Abfall Bio', 'Bio', 'Gelber Sack', 'Papiertonne', 'Restmüll', 'Sperrmüll']); assert.ok(!titel.includes('Zu spät'));
  assert.deepEqual(r.termine.map((t) => t.datum), [...r.termine.map((t) => t.datum)].sort()); assert.ok(r.termine.every((t) => t.datum >= r.heute));
  await ruf('muell'); assert.equal(ha.rufe.filter((x) => x.service === 'get_events').length, 1, 'Kalender nur einmal abgefragt');
  c = (await ruf('alles')).d.config; await ruf('config', 'PUT', { stand: c.stand, muell: { quellen: [], tage: 3, sorten: [] } });
  assert.deepEqual((await ruf('muell')).d.termine, []);
});
test('Druck: Drucker aus PrintDock, Befehle nur an ihr cmd_topic, Kamera ohne Token im Browser', async () => {
  await bis(async () => (await ruf('alles')).d.druck.some((p) => p.id === 'u1' && p.kamera), 'Drucker mit Kamera');
  const [u1, x2d] = (await ruf('alles')).d.druck;
  assert.deepEqual([u1.id, u1.name, u1.zustand, u1.fortschritt, u1.restMin, u1.licht, u1.filament[0].farbe], ['u1', 'U1', 'printing', 48, 240, false, '#2550B8']); assert.deepEqual([x2d.raeumen, x2d.licht, x2d.kamera], [true, null, false]);
  assert.ok(!('cmd_topic' in u1));
  const befehl = (id, b) => ruf('druck', 'POST', { id, befehl: b });
  assert.equal((await befehl('gibtsnicht', 'pause')).code, 403); assert.equal((await befehl('u1', 'speed_3')).code, 400); assert.equal((await ruf('druck', 'POST', { id: 'u1', befehl: 'pause' }, {})).code, 403);
  assert.equal((await befehl('u1', 'pause')).code, 200); await bis(async () => (await ruf('alles')).d.druck[0].zustand === 'paused', 'Pause');
  assert.deepEqual(ha.rufe.filter((r) => r.domain === 'mqtt').at(-1).service_data, { topic: 'printdock/printer/u1/cmd', payload: 'pause' });
  await befehl('u1', 'resume'); await befehl('x2d', 'plate_clear'); await bis(async () => { const d = (await ruf('alles')).d.druck; return d[0].zustand === 'printing' && !d[1].raeumen; }, 'weiter und geräumt');
  ha.drucker('boese', 'Böse', { cmd_topic: 'haus/tuer/auf' }); await bis(async () => (await ruf('alles')).d.druck.some((p) => p.id === 'boese'), 'neuer Drucker');
  assert.equal((await befehl('boese', 'pause')).code, 502, 'fremdes Topic');
  const bild = await fetch(B + '/api/kamera?id=u1', { headers: { cookie: keks } }); assert.equal(bild.status, 200); assert.equal(bild.headers.get('content-type'), 'image/png');
  assert.equal((await ruf('kamera?id=x2d')).code, 404); assert.equal((await ruf('kamera?id=../x')).code, 404);
  let c = (await ruf('alles')).d.config;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, druck: { namen: { u1: 'Snapmaker' }, aus: ['u1'] } })).code, 200);
  assert.equal((await befehl('u1', 'pause')).code, 403, 'ausgeblendet'); assert.equal((await ruf('kamera?id=u1')).code, 404);
  c = (await ruf('alles')).d.config; assert.equal((await ruf('config', 'PUT', { stand: c.stand, druck: { namen: { 'a b': 'x' }, aus: [] } })).code, 400);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, druck: { namen: {}, aus: [] } })).code, 200);
});
test('Modell: Bahnen aus PrintDock kommen geprüft an, fremde oder veraltete nicht', async () => {
  await bis(async () => (await ruf('alles')).d.druck.find((x) => x.id === 'u1').marke, 'Modell am Drucker');
  assert.equal((await ruf('alles')).d.druck.find((p) => p.id === 'u1').kamera, true, 'Kamera wird nicht mit dem Modell verwechselt');
  const r = await ruf('modell?id=u1&marke=a1b2c3d4e5f60718'); assert.equal(r.code, 200); assert.deepEqual([r.d.mass, r.d.l.length, r.d.l[0].w[0].length % 2], [[80, 80, 108], 90, 1]);
  assert.equal((await ruf('modell?id=u1&marke=ffffffffffff')).code, 409); assert.equal((await ruf('modell?id=x2d&marke=a1b2c3d4e5f60718')).code, 404); assert.equal((await ruf('modell?id=u1&marke=../x')).code, 404);
  const pack = (j) => `<metadata id="bahnen">${gzipSync(JSON.stringify(j)).toString('base64')}</metadata>`, gut = { v: 1, marke: 'abcdef12', mass: [1, 1, 1], l: [{ z: 1, v: 1, w: [[0, 1, 1, 2, 2]] }] };
  assert.equal(modellAus(pack(gut)).marke, 'abcdef12');
  for (const j of [{ ...gut, v: 2 }, { ...gut, l: [] }, { ...gut, mass: [0, 1, 1] }, { ...gut, l: [{ z: 1, w: [[0, 'x', 1, 2, 2]] }] }]) assert.throws(() => modellAus(pack(j)));
  assert.equal(modellAus('<metadata id="vorschau">abcdef12</metadata><image width="4" href="data:image/png;base64,AAAA"/>').vorschau, 'data:image/png;base64,AAAA'); assert.throws(() => modellAus('<svg onload="x"/>'));
});
test('Wetter: Zustand, Vorhersage und Solarprognose, Quelle ist wählbar', async () => {
  await bis(async () => (await ruf('alles')).d.wetter?.solar.length, 'Wetter und Prognose');
  let w = (await ruf('alles')).d.wetter; assert.deepEqual([w.quelle, w.jetzt.art, w.jetzt.temp, w.tage.length, w.gewesen.map((x) => x[1])], ['weather.forecast_home', 'snowy', -2.4, 4, ['cloudy', 'rainy', 'snowy']]); assert.ok(w.stunden.length > 20 && w.solar.length >= 27);
  const vorher = ha.rufe.filter((r) => r.service === 'get_forecasts').length; ha.setz('weather.forecast_home', 'rainy', { temperature: 3 }); await bis(async () => (await ruf('alles')).d.wetter.jetzt.art === 'rainy', 'neue Lage'); assert.equal(ha.rufe.filter((r) => r.service === 'get_forecasts').length, vorher, 'nicht bei jeder Änderung neu fragen');
  let c = (await ruf('alles')).d.config; assert.equal((await ruf('config', 'PUT', { stand: c.stand, wetter: { quelle: 'light.kueche' } })).code, 400);
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, wetter: { quelle: 'keine', szene: true } })).code, 200); await bis(async () => (await ruf('alles')).d.wetter?.quelle === null, 'ausgeschaltet');
  c = (await ruf('alles')).d.config; assert.equal((await ruf('config', 'PUT', { stand: c.stand, wetter: { quelle: '', szene: true } })).code, 200); await bis(async () => (await ruf('alles')).d.wetter?.tage.length === 4, 'wieder an');
  // Zwei Dachflächen werden addiert, Fahrenheit umgerechnet
  assert.deepEqual(solar({ a: { wh_hours: { '2026-06-01T10:00:00Z': 100 } }, b: { wh_hours: { '2026-06-01T10:00:00+00:00': 50, kaputt: 5 } } }, 0, Infinity), [[Date.parse('2026-06-01T10:00:00Z'), 150]]);
  assert.equal(wetterJetzt({ state: 'sunny', attributes: { temperature: 68, temperature_unit: '°F' } }).temp, 20);
});
test('Terrarium: Zustand von Terrarion, Befehle als Ereignis', async () => {
  await bis(async () => (await ruf('alles')).d.terrarium?.verwalter === true, 'Terrarium');
  const t = (await ruf('alles')).d.terrarium;
  assert.deepEqual([t.name, t.sonne, t.grenze, t.lampen.length, t.lampen[0].bis, t.hinweise[0]], ['Gecko', 39.4, 42, 3, '17:10', 'Wiegen fällig: Gecko']);
  const befehl = (d) => ruf('terrarium', 'POST', d);
  assert.equal((await befehl({ aktion: 'modus', lampe: 'gibtsnicht', modus: 'on' })).code, 400); assert.equal((await befehl({ aktion: 'modus', lampe: 'uvb', modus: 'blau' })).code, 400);
  assert.equal((await befehl({ aktion: 'modus', lampe: 'spot35', modus: 'off' })).code, 200);
  assert.deepEqual(ha.rufe.filter((r) => r.type === 'fire_event').at(-1).event_data, { action: 'mode', lamp: 'spot35', mode: 'off', until: 'edge' });
  await bis(async () => (await ruf('alles')).d.terrarium.lampen[1].modus === 'off', 'von Hand aus');
  await befehl({ aktion: 'alle_auto' }); await bis(async () => (await ruf('alles')).d.terrarium.lampen[1].modus === 'auto', 'alle auf Auto');
  let c = (await ruf('alles')).d.config;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, terrarium: { namen: { uvb: 'UV' }, aus: true } })).code, 200);
  assert.equal((await befehl({ aktion: 'alle_auto' })).code, 403);
  c = (await ruf('alles')).d.config; assert.equal((await ruf('config', 'PUT', { stand: c.stand, terrarium: { namen: {}, aus: false } })).code, 200);
});
test('Speicher aus SOLASI bekommen eigene Namen', async () => {
  let c = (await ruf('alles')).d.config;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, speichernamen: { DACH: 'Dach', leer: ' ' } })).code, 200);
  c = (await ruf('alles')).d.config; assert.deepEqual(c.speichernamen, { DACH: 'Dach' });
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, speichernamen: ['x'] })).code, 400);
});
test('Verlauf wird einmal geholt und in Schritte geteilt', async () => {
  const c = (await ruf('alles')).d.config, von = Date.now() - 6 * 36e5;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, energie: { solar: ['sensor.solar'], haus: ['sensor.haus'], netz: ['sensor.netz'], speicher: [{ name: 'Dach', kwh: 10, stand: ['sensor.dach_soc'] }] } })).code, 200);
  const [a] = await Promise.all([ruf('verlauf?von=' + von), ruf('verlauf?von=' + von)]);
  assert.equal(a.d.reihen['sensor.haus'].length, 73); assert.equal(a.d.reihen['sensor.haus'][10], 600);
  assert.equal(ha.rufe.filter((r) => r.type.startsWith('history') && !r.entity_ids[0].startsWith('weather.')).length, 1);
  assert.equal((await ruf('verlauf?von=5')).code, 400);
});
test('SOLASI: Werte, Verlauf und Schalter kommen über Home Assistant', async () => {
  const d = (await ruf('alles')).d;
  assert.equal(d.solasi.lebt, true); assert.equal(d.solasi.solar, 3042); assert.deepEqual(d.solasi.speicher.map((x) => [x.name, x.soc, x.watt, x.gross]), [['DACH', 71, -1420, 10], ['GARAGE', 64, -714, 5]]);
  assert.equal(d.solasiVerlauf.t.length, 288); assert.deepEqual(d.solasi.schalter, { regelung: true, notaus: false });
  assert.equal((await ruf('solasi', 'POST', { was: 'test', an: true })).code, 400); assert.equal((await ruf('solasi', 'POST', { was: 'constructor', an: true })).code, 400); assert.equal((await ruf('solasi', 'POST', { was: 'notaus' })).code, 400);
  assert.equal((await ruf('solasi', 'POST', { was: 'notaus', an: true })).code, 200);
  await bis(async () => { const s = (await ruf('alles')).d.solasi; return s.schalter.notaus && s.betrieb === 'stopped'; }, 'gestoppt');
  assert.equal((await ruf('solasi', 'POST', { was: 'notaus', an: false })).code, 200); await bis(() => ha.z.get('switch.solasi_not_aus').state === 'off', 'fortgesetzt');
});
test('SOLASI: leere, gesperrte und fehlende Speicher, Ausfall wird erkannt', async () => {
  ha.solasi({ empty_units: ['GARAGE'], locks: ['DACH'], units: [{ name: 'DACH', soc: 71, cap: 10 }, { name: 'GARAGE', soc: 12, cap: 5 }, { name: 'WEG', soc: -1, cap: 5, kwh: null }, { name: 'PAUSE', soc: 50, paused: true }] });
  await bis(async () => (await ruf('alles')).d.solasi.speicher.length === 4, 'neue Speicher');
  assert.deepEqual((await ruf('alles')).d.solasi.speicher.map((x) => x.lage), ['gesperrt', 'leer', 'weg', 'pause']);
  for (const tot of ['stopped', new Date(Date.now() - 4 * 60000).toISOString(), 'unavailable']) { ha.setz('sensor.solasi_heartbeat', tot); await bis(async () => (await ruf('alles')).d.solasi.lebt === false, 'Ausfall ' + tot); assert.equal((await ruf('solasi', 'POST', { was: 'regelung', an: false })).code, 502); }
  ha.setz('sensor.solasi_heartbeat', new Date().toISOString()); ha.setz('switch.solasi_regelung', 'unavailable');
  await bis(async () => { const s = (await ruf('alles')).d.solasi; return s.lebt && s.schalter.regelung === null; }, 'ohne MQTT'); assert.equal((await ruf('solasi', 'POST', { was: 'regelung', an: false })).code, 502);
  ha.setz('switch.solasi_regelung', 'on'); ha.solasi();
});
test('SOLASI abgeschaltet: nichts lässt sich schalten, Energie-Seite ist editierbar', async () => {
  let c = (await ruf('alles')).d.config;
  await ruf('config', 'PUT', { stand: c.stand, energie: { ...c.energie, solasi: false } }); assert.equal((await ruf('solasi', 'POST', { was: 'regelung', an: false })).code, 403);
  c = (await ruf('alles')).d.config; const b = [...c.energieseite.bausteine].reverse(); b[0].an = false;
  assert.equal((await ruf('config', 'PUT', { stand: c.stand, energie: { ...c.energie, solasi: true }, energieseite: { bausteine: b } })).code, 200); assert.deepEqual((await ruf('alles')).d.config.energieseite.bausteine, b);
  c = (await ruf('alles')).d.config; assert.equal((await ruf('config', 'PUT', { stand: c.stand, energieseite: { bausteine: b.slice(1) } })).code, 400);
});
test('Live-Meldungen kommen an, Ausfall von HA wird erkannt und überwunden', async () => {
  const st = await fetch(B + '/api/strom', { headers: { cookie: keks } }), leser = st.body.getReader(); let text = ''; (async () => { for (;;) { const { done, value } = await leser.read(); if (done) return; text += new TextDecoder().decode(value); } })().catch(() => {});
  await warte(100); ha.setz('light.wohnzimmer', 'on', { brightness: 200 }); ha.setz('switch.nicht_zugeordnet', 'off');
  await bis(() => text.includes('"brightness":200'), 'Meldung'); assert.ok(!text.includes('nicht_zugeordnet'));
  const vorher = text.length; ha.setz('sensor.solasi', 'Laden', { pv_w: 1234 }); await bis(() => text.slice(vorher).includes('"solar":1234'), 'SOLASI live'); assert.ok(!text.slice(vorher).includes('solasiVerlauf'), 'Verlauf nur bei neuem Punkt');
  ha.ausfallen(true); await bis(async () => !(await ruf('alles')).d.verbindung.verbunden, 'Ausfall');
  assert.equal((await ruf('schalten', 'POST', { id: 'light.wohnzimmer', an: false })).code, 502);
  ha.setz('light.wohnzimmer', 'off'); ha.ausfallen(false);
  await bis(async () => { const d = (await ruf('alles')).d; return d.verbindung.verbunden && d.zustaende['light.wohnzimmer'].z === 'off'; }, 'Wiederkehr mit frischem Stand');
  await leser.cancel();
});
test('Passwort sperrt, Anmelden öffnet, Neustart behält alles', async () => {
  assert.equal((await ruf('passwort', 'POST', { neu: 'kurz' })).code, 400);
  assert.equal((await ruf('passwort', 'POST', { neu: 'langgenug1' })).code, 200);
  assert.equal((await ruf('alles')).code, 200);
  const alt = keks; keks = '';
  for (const w of ['alles', 'strom', 'entitaeten']) assert.equal((await ruf(w)).code, 401);
  assert.equal((await ruf('anmelden', 'POST', { passwort: 'falsch' })).code, 401);
  assert.equal((await ruf('anmelden', 'POST', { passwort: 'langgenug1' })).code, 200);
  await stoppen(); await starten();
  await bis(async () => (await ruf('alles')).d.verbindung?.verbunden, 'nach Neustart verbunden');
  assert.deepEqual((await ruf('alles')).d.config.haus[0].raeume[0].licht, ['light.wohnzimmer']);
  assert.equal((await ruf('passwort', 'POST', { alt: 'langgenug1', neu: '' })).code, 200);
  keks = alt; assert.equal((await ruf('alles')).code, 200);
});
test('Dateien außerhalb der Oberfläche sind tabu', async () => {
  for (const w of ['/..%2fserver/start.js', '/%2e%2e/package.json', '/../daten/dashinger.json']) assert.equal((await fetch(B + w)).status, 404);
  assert.equal((await fetch(B + '/')).status, 200);
});

test('Gesperrte Adresse: die Meldung nennt den Grund, ohne /api/ ohne Token abzufragen', async () => {
  let antwort = '403: Forbidden'; const wege = [];
  const srv = http.createServer((a, b) => { wege.push(a.url); b.writeHead(403); b.end(antwort); });
  srv.on('upgrade', (a, k) => k.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n'));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}`;
  await assert.rejects(HomeAssistant.proben(url, 'x'), /sperrt die Adresse dieses Servers/);
  antwort = '<html>Access denied</html>'; await assert.rejects(HomeAssistant.proben(url, 'x'), /abgelehnt \(403\)/);
  const h = new HomeAssistant(); h.starten(url, 'x'); antwort = '403: Forbidden'; await bis(() => /ip_bans/.test(h.fehler), 'Meldung im Betrieb'); h.stoppen();
  assert.ok(wege.length && wege.every((w) => w === '/manifest.json')); srv.closeAllConnections(); srv.close();
});
