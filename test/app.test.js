// Dashinger als Home-Assistant-App: Zugang vom Supervisor, Anmeldung über Ingress.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spielhaus, TOKEN } from './spielhaus.js';

const daten = fs.mkdtempSync(path.join(os.tmpdir(), 'dashinger-app-'));
let ha, p;
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const starten = async (port, ingress) => {
  const kind = spawn(process.execPath, ['server/haupt.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: port, DATEN: daten, SUPERVISOR_TOKEN: TOKEN, DASHINGER_HA: ha.url, DASHINGER_INGRESS_IP: ingress }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/api/gesund`)).ok) return kind; } catch { await warte(50); } }
  throw new Error('startet nicht');
};
const ruf = async (port, weg, methode = 'GET', d) => { const r = await fetch(`http://127.0.0.1:${port}/api/${weg}`, { method: methode, headers: { 'X-Dashinger': '1' }, body: d && JSON.stringify(d) }); return { code: r.status, d: await r.json() }; };
const ende = (k) => new Promise((r) => { k.on('exit', r); k.kill('SIGTERM'); });
before(async () => { ha = await spielhaus(); p = await starten(18390, '127.0.0.1'); });
after(async () => { await ende(p); ha.zu(); fs.rmSync(daten, { recursive: true }); });

test('Verbunden ohne Eingabe, der Token wird nicht gespeichert und nicht ausgeliefert', async () => {
  let a; for (let i = 0; i < 80; i++) { a = (await ruf(18390, 'alles')).d; if (a.verbindung.verbunden) break; await warte(50); }
  assert.equal(a.app, true); assert.equal(a.verbindung.verbunden, true);
  assert.ok(!JSON.stringify(a).includes(TOKEN));
  assert.ok(!fs.readFileSync(path.join(daten, 'dashinger.json'), 'utf8').includes(TOKEN));
  assert.equal((await ruf(18390, 'verbinden', 'POST', { url: ha.url, token: 'x' })).code, 409);
  assert.equal((await ruf(18390, 'update')).code, 409);
});

test('Direkter Zugriff nur mit Passwort, über Home Assistant ohne', async () => {
  const fremd = await starten(18391, '10.9.9.9');
  assert.equal((await ruf(18391, 'alles')).code, 403);
  await ende(fremd);
  assert.equal((await ruf(18390, 'passwort', 'POST', { neu: 'sehrgeheim' })).code, 200);
  assert.equal((await ruf(18390, 'alles')).code, 200);
  const direkt = await starten(18392, '10.9.9.9');
  assert.equal((await ruf(18392, 'alles')).code, 401);
  await ende(direkt);
});
