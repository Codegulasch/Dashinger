import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ausReihen, umrechnen, mangel, freierPlatz, freieLage, anbauPlatz, versuchen, geaendert, ueberlappt, beruehrt, waende, seite, fensterSeite, rechtecke, SPALTEN } from '../web/js/raster.js';
import { symbolVon } from '../web/js/symbole.js';
import { Speicher } from '../server/speicher.js';

test('Reihen aus 0.2 werden verteilt, ohne Lücke und ohne Überlappung', () => {
  for (const breiten of [[6, 5, 4], [7, 3, 4, 4], [6, 4], [6], [3, 3, 3, 3, 3, 3], [10, 3]]) {
    const r = ausReihen([breiten.map((b, i) => ({ id: 'r' + i, name: 'R', breite: b }))]);
    assert.equal(r.reduce((a, x) => a + x.b, 0), 12, JSON.stringify(breiten));
    assert.ok(r.every((x, i) => x.b >= 2 && x.x === (i ? r[i - 1].x + r[i - 1].b : 0) && x.y === 0 && x.h === 2));
  }
});
test('Aufbau aus 0.3 kommt auf das feine Raster, aber nur einmal', () => {
  const alt = [{ id: 'g', name: 'G', raeume: [{ id: 'a', name: 'A', x: 2, y: 1, b: 4, h: 2 }] }], neu = umrechnen(alt);
  assert.equal(neu[0].spalten, SPALTEN); assert.deepEqual(neu[0].raeume[0], { id: 'a', name: 'A', x: 4, y: 4, b: 8, h: 8 });
  assert.deepEqual(umrechnen(neu), neu);
});
const R = (id, x, y, b, h, anbauten = []) => ({ id, x, y, b, h, anbauten });
test('L-Formen: angebaute Flächen hängen am Raum, überdecken nichts', () => {
  const a = R('a', 0, 0, 8, 8), b = R('b', 8, 0, 8, 8);
  assert.ok(!ueberlappt(a, b) && beruehrt(a, b) && !beruehrt(a, R('c', 8, 8, 4, 4)), 'nur die Ecke reicht nicht');
  assert.equal(mangel([a, b], { ...a, anbauten: [{ x: 0, y: 8, b: 4, h: 4 }] }), null);
  assert.equal(mangel([a, b], { ...a, anbauten: [{ x: 0, y: 9, b: 4, h: 4 }] }), 'getrennt');
  assert.equal(mangel([a, b], { ...a, anbauten: [{ x: 4, y: 4, b: 4, h: 4 }] }), 'doppelt');
  assert.equal(mangel([a, b], { ...a, anbauten: [{ x: 8, y: 0, b: 4, h: 4 }] }), 'belegt');
  assert.equal(mangel([a, b], R('c', 22, 0, 4, 4)), 'raster');
});
test('Verschieben nimmt Anbauten mit, Größe ändern nicht', () => {
  const l = R('l', 0, 0, 8, 8, [{ x: 0, y: 8, b: 4, h: 4 }]);
  assert.deepEqual(rechtecke(geaendert(l, 0, { x: 2 })).map((t) => [t.x, t.y]), [[2, 0], [2, 8]]);
  assert.deepEqual(rechtecke(geaendert(l, 0, { b: 10 }))[1], { x: 0, y: 8, b: 4, h: 4 });
  assert.equal(versuchen([l], l, 0, { h: 6 }), null, 'Anbau würde abreißen');
  assert.deepEqual(versuchen([l], l, 1, { x: 4 }).anbauten[0], { x: 4, y: 8, b: 4, h: 4 });
});
test('Platzsuche, Anbau und Wechsel des Geschosses', () => {
  const a = R('a', 0, 0, 8, 8), l = R('l', 0, 0, 8, 8, [{ x: 0, y: 8, b: 4, h: 4 }]);
  assert.deepEqual(freierPlatz([a]), { x: 8, y: 0, b: 8, h: 8 });
  assert.deepEqual(anbauPlatz([a], a), { x: 8, y: 0, b: 4, h: 4 });
  const neu = freieLage([a], { ...l, id: 'n' }); assert.equal(mangel([a], neu), null); assert.deepEqual(rechtecke(neu).map((t) => [t.x, t.y]), [[8, 0], [8, 8]]);
});
test('Wände stehen zwischen Räumen, nicht zwischen den Teilen eines Raums; Fenster gehen nach außen', () => {
  const l = R('l', 0, 0, 4, 4, [{ x: 0, y: 4, b: 4, h: 4 }]), n = R('n', 4, 0, 4, 4);
  const w = waende([l, n]);
  assert.ok(!w.some((x) => x.quer && x.l === 4 && x.a === 'l' && x.b === 'l'), 'keine Wand im Raum');
  assert.deepEqual(w.filter((x) => !x.quer && x.l === 4).map((x) => [x.von, x.bis, x.a, x.b]), [[0, 4, 'l', 'n'], [4, 8, 'l', null]]);
  assert.equal(seite(w, 'l', 'r')[0].b, null, 'Außenwand zuerst');
  assert.equal(fensterSeite(w, l), 'o'); assert.equal(fensterSeite(w, { ...l, seite: 'r' }), 'r');
  assert.equal(fensterSeite(waende([R('a', 0, 4, 4, 4), R('b', 0, 0, 4, 4)]), R('a', 0, 4, 4, 4)), 'u');
});
test('Gerätesymbole nach dem Namen', () => {
  assert.deepEqual(['Fernseher', 'Waschmaschine', 'PC Büro', 'Kaffeemaschine', 'Shelly Flur'].map(symbolVon), ['tv', 'wasche', 'computer', 'kaffee', 'stecker']);
});
test('Alte Einstellungen mit Reihen werden beim Laden umgerechnet, schon vorhandene bleiben unberührt', () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'hl-alt-')), alt = { stand: 7, haus: [{ id: 'oben', name: 'Oben', reihen: [[{ id: 'a', name: 'A', breite: 6, licht: ['light.a'], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [] }, { id: 'b', name: 'B', breite: 6, licht: [], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [] }], [{ id: 'c', name: 'C', breite: 5, licht: [], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [] }]] }] };
  fs.writeFileSync(path.join(ordner, 'dashinger.json'), JSON.stringify(alt));
  const s = new Speicher(ordner); assert.equal(s.daten.stand, 7);
  assert.deepEqual(s.daten.haus[0].raeume.map((r) => [r.id, r.x, r.y, r.b, r.h]), [['a', 0, 0, 12, 8], ['b', 12, 0, 12, 8], ['c', 0, 8, 24, 8]]); assert.deepEqual(s.daten.haus[0].raeume[0].licht, ['light.a']);
  assert.deepEqual(s.zugeordnet('licht'), new Set(['light.a'])); assert.deepEqual(s.daten.namen, {}); assert.deepEqual(s.daten.start.bausteine.map((b) => b.art), ['hinweise', 'kalender', 'medien', 'telefon', 'druck', 'aussicht', 'raeume', 'kacheln', 'werte', 'muell']); assert.deepEqual(s.daten.muell.quellen, []); assert.equal(s.oeffentlich().update.token, false);
  s.aendern({}); assert.equal(new Speicher(ordner).daten.haus[0].raeume.length, 3);
  fs.rmSync(ordner, { recursive: true });
});

import { ausSensor, ausKalendern, datumVon } from '../server/muell.js';
test('Müll: Sensorformate und Kalenderdaten', () => {
  const z = (state, a = {}) => ({ entity_id: 'sensor.x', state, attributes: { friendly_name: 'Abfall Bio', ...a } });
  assert.deepEqual(ausSensor(z('2026-12-30'), '2026-12-26'), [{ datum: '2026-12-30', titel: 'Abfall Bio' }]);
  assert.deepEqual(ausSensor(z('3'), '2026-12-26')[0].datum, '2026-12-29'); assert.deepEqual(ausSensor(z('x', { days: 5 }), '2026-12-26')[0].datum, '2026-12-31');
  assert.deepEqual(ausSensor(z('Bio in 2 Tagen'), '2026-12-26')[0].datum, '2026-12-28'); assert.deepEqual(ausSensor(z('Morgen'), '2026-12-31')[0].datum, '2027-01-01');
  assert.deepEqual(ausSensor(z('x', { next_date: '31.12.2026', types: ['Bio', 'Papier'] }), '2026-12-26').map((t) => t.titel), ['Bio', 'Papier']);
  assert.deepEqual(ausSensor(z('unavailable'), '2026-12-26'), []); assert.deepEqual(ausSensor(z('2026-12-01'), '2026-12-26'), []); assert.deepEqual(ausSensor(z('nix'), '2026-12-26'), []);
  assert.equal(datumVon('2026-12-27T06:00:00+01:00') === null, false); assert.equal(datumVon('quatsch'), null);
  assert.deepEqual(ausKalendern({ response: { 'calendar.a': { events: [{ start: '2026-12-27', summary: ' Bio ' }, { start: '2027-03-01', summary: 'Fern' }, { summary: 'ohne' }] } } }, '2026-12-26', '2027-01-09'), [{ datum: '2026-12-27', titel: 'Bio' }]);
});
