import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Speicher, pruefen } from '../server/speicher.js';
import { aktiv, IDS } from '../web/js/module.js';
import { grundriss } from '../server/einrichten.js';
import { wsAdresse } from '../server/ha.js';

const ordner = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dm-'));

test('Module sind an, bis man sie abschaltet', () => {
  const s = new Speicher(ordner());
  for (const id of IDS) assert.equal(aktiv(s.daten, id), true);
  s.aendern({ module: pruefen.module({ terrarium: false, unsinn: false }) });
  assert.equal(aktiv(s.daten, 'terrarium'), false);
  assert.equal(aktiv(s.daten, 'druck'), true);
  assert.equal('unsinn' in s.daten.module, false);
});

test('Einstellungen aus hauslicht.json werden übernommen', () => {
  const d = ordner(), alt = new Speicher(ordner()).daten;
  fs.writeFileSync(path.join(d, 'hauslicht.json'), JSON.stringify({ ...alt, module: undefined, darstellung: 'dunkel', update: { repo: 'Codegulasch/HomeScreen', token: 'x' } }));
  const s = new Speicher(d);
  assert.equal(s.daten.darstellung, 'dunkel');
  assert.equal(s.daten.update.repo, 'Codegulasch/Dashinger');
  assert.equal(s.daten.update.token, '');
  assert.ok(fs.existsSync(path.join(d, 'dashinger.json')));
});

test('Neue Installation startet mit dem Assistenten, alte Einstellungen nicht', () => {
  const d = ordner();
  assert.equal(new Speicher(d).daten.eingerichtet, false);
  const alt = { ...new Speicher(ordner()).daten, ha: { url: 'http://x', token: 't' } };
  delete alt.eingerichtet;
  const d2 = ordner(); fs.writeFileSync(path.join(d2, 'dashinger.json'), JSON.stringify(alt));
  assert.equal(new Speicher(d2).daten.eingerichtet, true);
});

test('Grundriss aus den Bereichen von Home Assistant', () => {
  const haus = grundriss({
    etagen: [{ floor_id: 'eg', name: 'Erdgeschoss', level: 0 }, { floor_id: 'og', name: 'Obergeschoss', level: 1 }],
    bereiche: [{ area_id: 'wohn_zimmer', name: 'Wohnzimmer', floor_id: 'eg' }, { area_id: 'bad', name: 'Bad', floor_id: 'og' }, { area_id: 'hof', name: 'Hof' }],
    geraete: [{ id: 'g1', area_id: 'wohn_zimmer' }],
    eintraege: [{ entity_id: 'light.decke', device_id: 'g1' }, { entity_id: 'switch.led', device_id: 'g1', entity_category: 'config' }, { entity_id: 'sensor.t', area_id: 'bad' }, { entity_id: 'binary_sensor.fenster', area_id: 'bad' }, { entity_id: 'light.weg', area_id: 'bad', disabled_by: 'user' }],
    zustaende: new Map([['light.decke', {}], ['switch.led', {}], ['light.weg', {}], ['sensor.t', { attributes: { device_class: 'temperature' } }], ['binary_sensor.fenster', { attributes: { device_class: 'window' } }]])
  });
  assert.deepEqual(haus.map((g) => g.name), ['Obergeschoss', 'Erdgeschoss', 'Außenbereich']);
  const [bad, wohn] = [haus[0].raeume[0], haus[1].raeume[0]];
  assert.deepEqual([bad.temperatur, bad.fenster, bad.licht], [['sensor.t'], ['binary_sensor.fenster'], []]);
  assert.deepEqual([wohn.id, wohn.licht, wohn.schalter], ['wohn-zimmer', ['light.decke'], []]);
  assert.deepEqual(pruefen.haus(haus).map((g) => g.raeume.map((r) => [r.x, r.y, r.b, r.h])), haus.map((g) => g.raeume.map((r) => [r.x, r.y, r.b, r.h])));
});

test('Versionen und Adresse der App passen', () => {
  const lies = (d) => fs.readFileSync(new URL('../' + d, import.meta.url), 'utf8');
  const v = JSON.parse(lies('package.json')).version;
  assert.match(lies('config.yaml'), new RegExp(`version: "${v}"`));
  assert.match(lies('Dockerfile'), new RegExp(`io.hass.version="${v}"`));
  assert.equal(wsAdresse('http://supervisor/core'), 'ws://supervisor/core/websocket');
  assert.equal(wsAdresse('http://ha:8123'), 'ws://ha:8123/api/websocket');
});
