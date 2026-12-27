// Stockwerke, Außenbereiche und der Zugang über Home Assistant.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zuordnen, packen, ziele, klingtDraussen } from '../web/js/stockwerke.js';
import { grundriss } from '../server/einrichten.js';
import { pruefen, vorlage } from '../server/speicher.js';
import { Fern } from '../server/fern.js';

test('Raum direkt zuordnen, leeres Stockwerk fällt weg, Reihenfolge stimmt', () => {
  const haus = vorlage().haus;
  assert.ok(zuordnen(haus, 'bad-oben', 'neu:Keller', 'k1'));
  assert.ok(zuordnen(haus, 'kueche', 'neu:Außenbereich', 'a1'));
  assert.ok(zuordnen(haus, 'buero', 'neu:Dachgeschoss', 'd1'));
  assert.deepEqual(haus.map((g) => g.name), ['Dachgeschoss', 'Obergeschoss', 'Erdgeschoss', 'Keller', 'Außenbereich']);
  assert.equal(haus[4].aussen, true);
  assert.equal(pruefen.haus(haus)[4].aussen, true);
  assert.ok(zuordnen(haus, 'wohnzimmer', 'a1'));
  assert.ok(!haus.some((g) => g.name === 'Erdgeschoss'));
  pruefen.haus(haus);
  assert.ok(!zuordnen(haus, 'wohnzimmer', 'neu:Irgendwas', 'x'));
  assert.ok(ziele(haus).some((z) => z.wert === 'neu:Erdgeschoss'));
});

test('Vorschlag: Garten ohne Etage landet draußen, Zuordnung im Assistenten ist gültig', () => {
  const leer = { geraete: [], eintraege: [], zustaende: new Map() };
  const v = grundriss({ ...leer, etagen: [], bereiche: [{ area_id: 'flur', name: 'Flur' }, { area_id: 'garten', name: 'Garten' }] });
  assert.deepEqual(v.map((g) => [g.name, Boolean(g.aussen)]), [['Zuhause', false], ['Außenbereich', true]]);
  const haus = packen(v, { flur: 'neu:Obergeschoss' });
  assert.deepEqual(haus.map((g) => g.name), ['Obergeschoss', 'Außenbereich']);
  pruefen.haus(haus);
  assert.ok(klingtDraussen('Terrasse') && klingtDraussen('Hof') && !klingtDraussen('Bauernhofzimmer') && !klingtDraussen('Büro'));
});

test('Integration ablegen und entfernen, fremde Ordner bleiben stehen', () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'ha-'));
  const speicher = { daten: { fern: { an: false, schluessel: '' } }, aendern(t) { Object.assign(this.daten, t); } };
  const fern = Fern({ app: true, ordner, host: 'abc-dashinger', port: 8190, speicher });
  fern.schalten(true);
  const ziel = path.join(ordner, 'custom_components', 'dashinger'), v = JSON.parse(fs.readFileSync(path.join(ziel, 'verbindung.json')));
  assert.equal(v.host, 'abc-dashinger');
  assert.ok(fs.existsSync(path.join(ziel, 'translations', 'de.json')));
  const anfrage = (k) => ({ headers: { 'x-dashinger-schluessel': k } });
  assert.ok(fern.kommtVon(anfrage(v.schluessel)));
  assert.ok(!fern.kommtVon(anfrage('x'.repeat(64))) && !fern.kommtVon({ headers: {} }));
  fern.schalten(false);
  assert.ok(!fs.existsSync(ziel) && !fern.kommtVon(anfrage(v.schluessel)));
  fs.mkdirSync(ziel, { recursive: true }); fs.writeFileSync(path.join(ziel, 'fremd.py'), '');
  assert.throws(() => fern.schalten(true), /anderer Ordner/);
  fs.rmSync(ordner, { recursive: true, force: true });
});

test('Versionen von App und Integration passen zusammen', () => {
  const lies = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const v = JSON.parse(lies('package.json')).version;
  assert.equal(JSON.parse(lies('integration/dashinger/manifest.json')).version, v);
  assert.ok(lies('config.yaml').includes(`version: "${v}"`));
});
