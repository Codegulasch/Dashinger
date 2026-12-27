import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Speicher, pruefen } from '../server/speicher.js';
import { aktiv, IDS } from '../web/js/module.js';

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
