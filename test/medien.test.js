// Musik und eigene Kacheln gegen das Spielhaus.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spielhaus, TOKEN } from './spielhaus.js';
import { befehl } from '../server/kacheln.js';
const daten = fs.mkdtempSync(path.join(os.tmpdir(), 'dashinger-medien-')), B = 'http://127.0.0.1:18395/api/';
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const ruf = async (weg, methode = 'GET', d) => { const r = await fetch(B + weg, { method: methode, headers: { 'X-Dashinger': '1' }, body: d && JSON.stringify(d) }); return { code: r.status, typ: r.headers.get('content-type'), d: r.headers.get('content-type').includes('json') ? await r.json() : null }; };
const bis = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return true; await warte(40); } return false; };
const player = async (id) => (await ruf('alles')).d.medien.find((p) => p.id === id);
let ha, p;
before(async () => {
  ha = await spielhaus();
  p = spawn(process.execPath, ['server/haupt.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: 18395, DATEN: daten, SUPERVISOR_TOKEN: TOKEN, DASHINGER_HA: ha.url, DASHINGER_INGRESS_IP: '127.0.0.1' }, stdio: 'ignore' });
  await bis(async () => { try { return (await player('media_player.echo_kueche'))?.art === 'alexa'; } catch { return false; } });
});
after(async () => { p.kill(); ha.zu(); await warte(200); fs.rmSync(daten, { recursive: true, force: true }); });

test('Player: Art, Fähigkeiten, nichts Geheimes, Verstecktes fehlt', async () => {
  const { medien } = (await ruf('alles')).d, s = medien.find((x) => x.art === 'spotify');
  assert.deepEqual([s.titel, s.laut, s.quelle, s.zufall], ['Blaue Stunde', 35, 'Echo Küche', true]);
  assert.ok(!JSON.stringify(medien).includes('geheim') && !medien.some((x) => x.id === 'media_player.versteckt'));
  assert.deepEqual(medien.filter((x) => x.ansage).map((x) => x.name), ['Echo Büro', 'Echo Küche']);
  assert.equal((await ruf('medien/bild?id=media_player.spotify')).typ, 'image/png');
  assert.equal((await ruf('medien/bild?k=' + 'a'.repeat(16))).code, 404);
});
test('Bedienen nur, was der Player kann', async () => {
  const tun = (d) => ruf('medien', 'POST', d);
  assert.equal((await tun({ id: 'media_player.spotify', tun: 'laut', wert: 60 })).code, 200);
  assert.ok(await bis(async () => (await player('media_player.spotify')).laut === 60));
  assert.equal((await tun({ id: 'media_player.spotify', tun: 'laut', wert: 160 })).code, 400);
  assert.equal((await tun({ id: 'media_player.echo_kueche', tun: 'zufall', wert: true })).code, 409);
  assert.equal((await tun({ id: 'media_player.versteckt', tun: 'spielen' })).code, 403);
  assert.equal((await tun({ id: 'light.kueche', tun: 'an' })).code, 403);
  assert.equal((await tun({ id: 'media_player.spotify', tun: 'quelle', wert: 'Fremd' })).code, 400);
});
test('Mediathek, Suche und Start auf einem gewählten Gerät', async () => {
  const oben = (await ruf('medien/stoebern?id=media_player.spotify')).d; assert.deepEqual(oben.liste.map((x) => x.titel), ['Playlists', 'Künstler']);
  const l = (await ruf('medien/stoebern?id=media_player.spotify&typ=listen&inhalt=listen')).d.liste; assert.equal(l[0].start, true);
  assert.ok(!l[0].bild.includes('/')); assert.equal((await ruf('medien/bild?k=' + l[0].bild)).typ, 'image/png');
  assert.equal((await ruf('medien/stoebern?id=media_player.box&suche=Kies')).d.liste[0].titel, 'Treffer für Kies');
  ha.setz('media_player.spotify', 'idle', { supported_features: 2048 }); await warte(50);
  assert.equal((await ruf('medien/starten', 'POST', { id: 'media_player.spotify', typ: l[0].typ, inhalt: l[0].inhalt, quelle: 'Laptop' })).code, 200);
  assert.deepEqual(ha.rufe.filter((r) => r.type === 'call_service').slice(-2).map((r) => r.service), ['select_source', 'play_media']);
  assert.equal((await ruf('medien/starten', 'POST', { id: 'media_player.spotify', typ: 'playlist', inhalt: 'x', quelle: 'Schläft' })).code, 409);
});
test('Alexa: Wunsch mit Ausweg über den gesprochenen Satz, Durchsage an beide Integrationen', async () => {
  const w = (d) => ruf('medien/starten', 'POST', d); ha.rufe.length = 0;
  assert.equal((await w({ id: 'media_player.echo_kueche', wunsch: 'Blaue Stunde', anbieter: 'spotify' })).code, 200);
  assert.equal(ha.rufe.at(-1).service_data.text_command, 'Spiele Blaue Stunde auf Spotify'); assert.equal(ha.rufe.at(-1).service_data.device_id, 'e1');
  assert.equal((await w({ id: 'media_player.echo_buero', wunsch: 'Radio', anbieter: 'standard' })).code, 200); assert.equal(ha.rufe.at(-1).service_data.media_content_id, 'Spiele Radio');
  assert.equal((await w({ id: 'media_player.box', wunsch: 'Radio' })).code, 400);
  ha.rufe.length = 0; assert.equal((await ruf('medien/ansagen', 'POST', { ziele: ['media_player.echo_kueche', 'media_player.echo_buero'], text: 'Essen ist fertig' })).code, 200);
  assert.deepEqual(ha.rufe.map((r) => [r.domain, r.service]).sort(), [['notify', 'alexa_media'], ['notify', 'send_message']]);
  assert.equal((await ruf('medien/ansagen', 'POST', { ziele: ['media_player.fernseher'], text: 'x' })).code, 409);
});
test('Eigene Kacheln: nur zugeordnete Geräte, nur passende Befehle', async () => {
  const k = (d) => ruf('kachel', 'POST', d), alles = (await ruf('alles')).d.config;
  assert.equal((await k({ id: 'lock.haustuer', tun: 'auf' })).code, 403);
  assert.equal((await ruf('config', 'PUT', { stand: alles.stand, kacheln: [{ id: 'g1', titel: 'Haus', ort: '', geraete: ['cover.rollladen', 'lock.haustuer', 'input_number.pool', 'camera.einfahrt', 'fan.bad'] }] })).code, 200);
  assert.equal((await ruf('alles')).d.zustaende['cover.rollladen'].a.current_position, 60);
  assert.equal((await k({ id: 'cover.rollladen', tun: 'zu' })).code, 200); assert.ok(await bis(async () => (await ruf('alles')).d.zustaende['cover.rollladen'].z === 'closed'));
  assert.equal((await k({ id: 'input_number.pool', tun: 'wert', wert: 99 })).code, 400); assert.equal((await k({ id: 'lock.haustuer', tun: 'turn_off' })).code, 400);
  assert.equal((await ruf('schalten', 'POST', { id: 'fan.bad', an: false })).code, 200); assert.equal((await ruf('schalten', 'POST', { id: 'lock.haustuer', an: true })).code, 403);
  assert.equal((await ruf('kachel/bild?id=camera.einfahrt')).typ, 'image/png'); assert.equal((await ruf('kachel/bild?id=lock.haustuer')).code, 404);
  assert.equal(befehl({ entity_id: 'select.x', attributes: { options: ['a'] } }, 'wahl', 'b'), null); assert.equal(befehl({ entity_id: 'sensor.x' }, 'constructor'), null);
});
test('Modul aus: keine Player, keine Befehle', async () => {
  const c = (await ruf('alles')).d.config; await ruf('config', 'PUT', { stand: c.stand, module: { ...c.module, medien: false } });
  assert.deepEqual((await ruf('alles')).d.medien, []); assert.equal((await ruf('medien', 'POST', { id: 'media_player.spotify', tun: 'pause' })).code, 403);
});
test('Nach einem Update mischen sich keine alten Dateien ein', async () => {
  const W = 'http://127.0.0.1:18395/', r = await fetch(W), t = await r.text(), app = /src="(v\/[^"]+\/js\/app\.js)"/.exec(t)[1];
  assert.equal(r.headers.get('cache-control'), 'no-store'); assert.ok(!/(src|href)="(js|schrift|stil)/.test(t));
  assert.equal((await fetch(W + app)).status, 200); assert.equal((await fetch(W + app.replace(/v\/[^/]+/, 'v/0.0.1'))).status, 404);
  assert.equal((await fetch(W + app.replace('js/app.js', '..%2f..%2fpackage.json'))).status, 404); assert.equal((await fetch(W + 'stil.css')).status, 200);
});
