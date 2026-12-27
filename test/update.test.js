// Update in der App: Suche bei GitHub (nachgestellt), Zip-Upload, Installieren, Rückfall und Zurückgehen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { zipBauen, version } from './zip-bauen.js';

const R = new URL('..', import.meta.url).pathname, PORT = 18191, B = `http://127.0.0.1:${PORT}`, daten = fs.mkdtempSync(path.join(os.tmpdir(), 'dashinger-up-'));
const AKTUELL = JSON.parse(fs.readFileSync(R + 'package.json', 'utf8')).version;
let p, keks = '', github, GH, release = null, gesehen = [], zipAntwort;
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bis = async (fn, was, n = 200) => { for (let i = 0; i < n; i++) { try { if (await fn()) return; } catch { /* Neustart läuft */ } await warte(50); } assert.fail('Nicht eingetreten: ' + was); };
const ruf = async (weg, methode = 'GET', d, kopf = {}) => {
  const roh = Buffer.isBuffer(d); const r = await fetch(B + '/api/' + weg, { method: methode, headers: { 'Content-Type': roh ? 'application/zip' : 'application/json', cookie: keks, 'X-Dashinger': '1', ...kopf }, body: roh ? d : d && JSON.stringify(d) });
  const c = r.headers.get('set-cookie'); if (c) keks = c.split(';')[0]; return { code: r.status, d: await r.json() };
};
const laufend = async () => (await ruf('alles')).d.version;
const starten = async () => { p = spawn(process.execPath, ['server/start.js'], { cwd: R, env: { ...process.env, PORT, DATEN: daten, DASHINGER_GITHUB: GH }, stdio: ['ignore', 'ignore', 'ignore'] }); await bis(async () => (await fetch(B + '/api/gesund')).ok, 'Start'); };
const stoppen = () => new Promise((r) => { p.on('exit', r); p.kill('SIGTERM'); });
const aktiv = () => JSON.parse(fs.readFileSync(path.join(daten, 'aktiv.json'), 'utf8'));

before(async () => {
  github = http.createServer((a, b) => {
    gesehen.push({ url: a.url, auth: a.headers.authorization });
    if (a.url === '/repos/o/r/releases/latest') { if (!release) { b.writeHead(404); return b.end('{}'); } if (a.headers.authorization !== 'Bearer geheim') { b.writeHead(401); return b.end('{}'); } b.writeHead(200); return b.end(JSON.stringify(release(GH))); }
    if (a.url === '/assets/1') { b.writeHead(302, { Location: GH + '/cdn/1.zip' }); return b.end(); }
    if (a.url === '/cdn/1.zip') { b.writeHead(200); return b.end(zipAntwort); }
    b.writeHead(404); b.end();
  });
  await new Promise((r) => github.listen(0, '127.0.0.1', r)); GH = `http://127.0.0.1:${github.address().port}`;
  await starten();
});
after(async () => { await stoppen(); github.close(); fs.rmSync(daten, { recursive: true }); });

test('Ohne Passwort gibt es kein Update und keinen Upload', async () => {
  assert.equal((await ruf('update')).d.passwort, false);
  for (const [w, d] of [['update/suchen', {}], ['update/installieren', {}], ['update/zurueck', {}], ['update/einstellen', { repo: 'o/r', token: 'x' }], ['update/hochladen', zipBauen([{ name: 'x', data: 'x' }])]]) assert.equal((await ruf(w, 'POST', d)).code, 403, w);
  assert.equal((await ruf('passwort', 'POST', { neu: 'langgenug1' })).code, 200);
});
test('Quelle einstellen: Token bleibt auf dem Server, falsches Repo wird abgelehnt', async () => {
  assert.equal((await ruf('update/einstellen', 'POST', { repo: 'kein repo', token: '' })).code, 400);
  assert.equal((await ruf('update/einstellen', 'POST', { repo: '../x/y', token: '' })).code, 400);
  assert.equal((await ruf('update/einstellen', 'POST', { repo: 'o/r', token: 'geheim' })).code, 200);
  for (const w of ['alles', 'update']) { const t = JSON.stringify((await ruf(w)).d); assert.ok(!t.includes('geheim'), w); }
  assert.equal((await ruf('update')).d.token, true); assert.equal((await ruf('alles')).d.config.update.token, true);
  // Einstellen ohne neuen Token behält den alten
  assert.equal((await ruf('update/einstellen', 'POST', { repo: 'o/r', token: '' })).code, 200); assert.equal((await ruf('update')).d.token, true);
  assert.equal((await ruf('update/einstellen', 'POST', { repo: 'o/r', token: 'geheim' }, { 'X-Dashinger': '' })).code, 403);
});
test('Suche: kein Release, falscher Token, neues Release, nichts Neues', async () => {
  let r = await ruf('update/suchen', 'POST', {}); assert.equal(r.code, 502); assert.match(r.d.fehler, /nicht gefunden/);
  release = () => ({ tag_name: 'v99.1.0', name: 'Neu', body: 'Notizen', assets: [{ name: 'dashinger-99.1.0.zip', url: GH + '/assets/1' }] });
  await ruf('update/einstellen', 'POST', { repo: 'o/r', token: 'falsch' }); r = await ruf('update/suchen', 'POST', {}); assert.equal(r.code, 502); assert.match(r.d.fehler, /Token/);
  await ruf('update/einstellen', 'POST', { repo: 'o/r', token: 'geheim' });
  r = await ruf('update/suchen', 'POST', {}); assert.equal(r.code, 200); assert.equal(r.d.gefunden.version, '99.1.0'); assert.equal((await ruf('alles')).d.update.verfuegbar, '99.1.0');
  release = () => ({ tag_name: 'v' + AKTUELL, assets: [] }); r = await ruf('update/suchen', 'POST', {}); assert.equal(r.d.gefunden, null);
  release = () => ({ tag_name: 'nightly', assets: [] }); r = await ruf('update/suchen', 'POST', {}); assert.equal(r.code, 502); assert.match(r.d.fehler, /Versionsnummer/);
  assert.equal((await ruf('update/installieren', 'POST', {})).code, 409, 'nichts gefunden');
});
test('Installieren von GitHub: Token geht nur an GitHub, Einstellungen werden gesichert, Rückweg geht', async () => {
  const c = (await ruf('alles')).d.config; await ruf('config', 'PUT', { stand: c.stand, darstellung: 'dunkel' });
  zipAntwort = zipBauen(version(R, '99.1.0', { vorne: 'o-r-abc123/' }));
  release = () => ({ tag_name: 'v99.1.0', name: 'Neu', body: 'Notizen', assets: [{ name: 'dashinger-99.1.0.zip', url: GH + '/assets/1' }] });
  await ruf('update/suchen', 'POST', {}); gesehen = [];
  assert.equal((await ruf('update/installieren', 'POST', {})).code, 200);
  await bis(async () => (await laufend()) === '99.1.0', 'neue Version läuft');
  assert.deepEqual(gesehen.map((g) => [g.url, g.auth]), [['/assets/1', 'Bearer geheim'], ['/cdn/1.zip', undefined]]);
  assert.equal((await ruf('alles')).d.config.darstellung, 'dunkel'); assert.equal((await ruf('update')).d.zurueck, 'mitgeliefert');
  assert.equal(aktiv().version, '99.1.0'); assert.equal(aktiv().vorher, null);
  assert.equal(fs.readdirSync(path.join(daten, 'sicherungen')).length, 1); assert.equal(fs.statSync(path.join(daten, 'sicherungen', fs.readdirSync(path.join(daten, 'sicherungen'))[0])).mode & 0o777, 0o600);
  assert.equal((await ruf('update')).d.verfuegbar, null);
  assert.equal((await ruf('update/zurueck', 'POST', {})).code, 200);
  await bis(async () => (await laufend()) === AKTUELL, 'zurück auf die mitgelieferte'); assert.equal((await ruf('update')).d.zurueck, null);
  assert.equal((await ruf('update/zurueck', 'POST', {})).code, 409);
});
test('Zip-Upload: kaputte, fremde und gefährliche Dateien werden abgelehnt', async () => {
  const gut = zipBauen(version(R, '99.2.0')), ablehnen = async (buf, muster, was) => { const r = await ruf('update/hochladen', 'POST', buf); assert.equal(r.code, 400, was); assert.match(r.d.fehler, muster, was); assert.equal((await ruf('update')).d.bereit, null, was); };
  await ablehnen(Buffer.from('kein zip'), /Zip/, 'kein Zip');
  await ablehnen(gut.subarray(0, gut.length - 40), /Zip/, 'abgeschnitten');
  const beschaedigt = Buffer.from(gut); beschaedigt[200] ^= 0xff; beschaedigt[3000] ^= 0xff; await ablehnen(beschaedigt, /beschädigt|Zip/, 'Bytes verdreht');
  await ablehnen(zipBauen(version(R, '99.2.0', { name: 'anderes' })), /keine Zip-Datei von Dashinger/, 'fremdes Paket');
  await ablehnen(zipBauen(version(R, '99.2.0', { aendern: { 'server/haupt.js': null } })), /unvollständig/, 'unvollständig');
  await ablehnen(zipBauen(version(R, AKTUELL)), /nicht neuer/, 'gleiche Version');
  await ablehnen(zipBauen(version(R, '0.0.1')), /nicht neuer/, 'ältere Version');
  await ablehnen(zipBauen([...version(R, '99.2.0'), { name: '../draussen.txt', data: 'x' }]), /unzulässigen Pfad/, 'Pfad nach außen');
  await ablehnen(zipBauen([...version(R, '99.2.0'), { name: '/etc/passwd', data: 'x' }]), /unzulässigen Pfad/, 'absoluter Pfad');
  await ablehnen(zipBauen([...version(R, '99.2.0'), { name: 'server/../../x', data: 'x' }]), /unzulässigen Pfad/, 'Pfad mit ..');
  await ablehnen(zipBauen([...version(R, '99.2.0'), { name: 'web/link', data: '/etc/passwd' }], { symlink: ['web/link'] }), /Verknüpfungen/, 'Symlink');
  await ablehnen(zipBauen(version(R, '99.2.0', { aendern: { 'web/gross.bin': Buffer.alloc(31e6) } })), /zu groß/, 'zu groß ausgepackt');
  assert.ok(!fs.existsSync(path.join(daten, '..', 'draussen.txt')));
  assert.equal((await ruf('update/bereit-installieren', 'POST', {})).code, 409);
  assert.ok(!fs.existsSync(path.join(daten, 'versionen', '99.2.0')) && !fs.existsSync(path.join(daten, 'bereit', '99.2.0'))); assert.equal(await laufend(), AKTUELL);
});
test('Zip-Upload: Prüfung ohne Installieren, Verwerfen, Installieren nur auf Bestätigung', async () => {
  assert.equal((await ruf('update/hochladen', 'POST', zipBauen(version(R, '99.2.0')))).d.version, '99.2.0');
  assert.equal((await ruf('update')).d.bereit, '99.2.0'); assert.equal(await laufend(), AKTUELL);
  await ruf('update/verwerfen', 'POST', {}); assert.equal((await ruf('update')).d.bereit, null);
  await ruf('update/hochladen', 'POST', zipBauen(version(R, '99.2.0')));
  assert.equal((await ruf('update/bereit-installieren', 'POST', {})).code, 200);
  await bis(async () => (await laufend()) === '99.2.0', '99.2.0 läuft');
  // Zweites Update: die vorige Version bleibt als Rückweg
  assert.equal((await ruf('update/hochladen', 'POST', zipBauen(version(R, '99.3.0')))).code, 200); assert.equal((await ruf('update/bereit-installieren', 'POST', {})).code, 200);
  await bis(async () => (await laufend()) === '99.3.0', '99.3.0 läuft'); assert.equal(aktiv().vorher, '99.2.0'); assert.deepEqual(fs.readdirSync(path.join(daten, 'versionen')).sort(), ['99.2.0', '99.3.0']);
  assert.equal((await ruf('update/zurueck', 'POST', {})).code, 200); await bis(async () => (await laufend()) === '99.2.0', 'zurück auf 99.2.0');
});
test('Startet die neue Version nicht, läuft wieder die alte', async () => {
  const kaputt = zipBauen(version(R, '99.4.0', { aendern: { 'server/haupt.js': 'console.error("kaputt"); process.exit(3);' } }));
  assert.equal((await ruf('update/hochladen', 'POST', kaputt)).code, 200); assert.equal((await ruf('update/bereit-installieren', 'POST', {})).code, 200);
  await bis(async () => (await ruf('update')).d.misslungen?.version === '99.4.0', 'Rückfall gemeldet', 400);
  assert.equal(await laufend(), '99.2.0'); assert.equal(aktiv().version, '99.2.0'); assert.equal(aktiv().fehler.version, '99.4.0');
  // Syntaxfehler gilt genauso
  assert.equal((await ruf('update/hochladen', 'POST', zipBauen(version(R, '99.5.0', { aendern: { 'server/haupt.js': 'import {{' } })))).code, 200); await ruf('update/bereit-installieren', 'POST', {});
  await bis(async () => (await ruf('update')).d.misslungen?.version === '99.5.0', 'zweiter Rückfall', 400); assert.equal(await laufend(), '99.2.0');
});
test('Neuer mitgelieferter Stand gewinnt gegen eine ältere heruntergeladene Version', async () => {
  await stoppen(); const a = aktiv(); fs.writeFileSync(path.join(daten, 'aktiv.json'), JSON.stringify({ ...a, version: '0.0.1' })); fs.mkdirSync(path.join(daten, 'versionen', '0.0.1'), { recursive: true });
  await starten(); assert.equal(await laufend(), AKTUELL);
});
