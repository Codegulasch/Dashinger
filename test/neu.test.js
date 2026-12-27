// Kalender, Hinweise mit Mitteilungen, neue Einstellungen und die englischen Texte.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ausAntwort } from '../server/kalender.js';
import { Hinweise } from '../server/hinweise.js';
import { pruefen, vorlage } from '../server/speicher.js';
import { inRuhe } from '../web/js/geraet.js';
import EN from '../web/js/en.js';

test('Kalender: sortiert, Vergangenes fällt weg, ganztägig zählt nach Datum', () => {
  const jetzt = Date.parse('2026-05-10T12:00:00'), e = (start, end, summary) => ({ start, end, summary });
  const t = ausAntwort({ response: { 'calendar.a': { events: [e('2026-05-10T09:00:00', '2026-05-10T10:00:00', 'vorbei'), e('2026-05-11T09:00:00', '2026-05-11T10:00:00', 'Arzt'), e('2026-05-10', '2026-05-11', 'Geburtstag'), e('2026-05-09', '2026-05-10', 'gestern'), e('2026-05-10T18:00:00', '2026-05-10T19:00:00', 'Abend')] } } }, () => 'A', ['calendar.a'], jetzt);
  assert.deepEqual(t.map((x) => x.titel), ['Geburtstag', 'Abend', 'Arzt']);
});

function haus(config) {
  const zustaende = new Map(), rufe = [], gemeldet = [];
  const ha = { verbunden: true, zustaende, senden: async (n) => { rufe.push(n); } };
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'dh-'));
  const bauen = () => Hinweise({ ha, daten: { an: () => true }, ordner, config: () => config, wetterQuelle: () => 'weather.a', muell: async () => ({ termine: [] }), melden: (d) => gemeldet.push(d) });
  return { zustaende, rufe, gemeldet, bauen, ordner };
}
const setz = (z, id, state, attributes = {}) => z.set(id, { state: String(state), attributes });

test('Hinweise: Regen bei offenem Fenster, eine Mitteilung, Wegtippen bleibt auch nach Neustart', async () => {
  const c = vorlage(); c.haus[0].raeume[0].fenster = ['binary_sensor.f']; c.hinweise = { ...c.hinweise, push: ['mobile_app_x'], muell: false, sprache: 'en' };
  const h = haus(c); setz(h.zustaende, 'weather.a', 'rainy'); setz(h.zustaende, 'binary_sensor.f', 'on');
  let x = h.bauen(); await x.pruefen(1e12); await x.pruefen(1e12 + 15000);
  assert.equal(h.rufe.length, 1); assert.deepEqual(h.rufe[0].service_data, { title: 'Rain and a window is open', message: c.haus[0].raeume[0].name });
  x.weg('regen'); assert.deepEqual(x.lesen(), []);
  x = h.bauen(); await x.pruefen(1e12 + 30000); assert.deepEqual(x.lesen(), []); assert.equal(h.rufe.length, 1);
  fs.rmSync(h.ordner, { recursive: true });
});

test('Hinweise: fertig erst nach Laufzeit und Ruhe, kurzes Anziehen zählt nicht', async () => {
  const c = vorlage(); c.hinweise = { ...c.hinweise, muell: false, geraete: [{ id: 'w', name: 'Wäsche', sensor: 'sensor.w', watt: 5, ruhe: 5 }] };
  const h = haus(c), x = h.bauen(), min = 60000, um = async (m, watt) => { setz(h.zustaende, 'sensor.w', watt); await x.pruefen(1e12 + m * min); return x.lesen().length; };
  assert.equal(await um(0, 100), 0); assert.equal(await um(1, 0), 0); assert.equal(await um(7, 0), 0);
  assert.equal(await um(10, 2000), 0); assert.equal(await um(40, 2000), 0); assert.equal(await um(41, 1), 0); assert.equal(await um(43, 300), 0); assert.equal(await um(44, 1), 0); assert.equal(await um(48, 1), 0);
  assert.equal(await um(50, 1), 1); assert.equal(x.lesen()[0].name, 'Wäsche');
  assert.equal(await um(60, 2000), 1); assert.equal(await um(63, 2000), 0);
  fs.rmSync(h.ordner, { recursive: true });
});

test('Einstellungen: Grenzen für Kalender und Hinweise', () => {
  assert.deepEqual(pruefen.kalender({ quellen: ['calendar.a'], tage: 99 }), { quellen: ['calendar.a'], tage: 31 });
  assert.throws(() => pruefen.kalender({ quellen: ['sensor.a'] }));
  assert.throws(() => pruefen.hinweise({ push: ['a.b'] }));
  assert.throws(() => pruefen.hinweise({ geraete: [{ id: 'g', name: 'x', sensor: '' }] }));
  assert.equal(pruefen.hinweise({ muellAb: 0 }).muellAb, 0);
});

test('Wandtablet: Nachtzeit über Mitternacht', () => {
  assert.deepEqual([23, 0, 5, 6, 12].map((h) => inRuhe(h, 22, 6)), [true, true, true, false, false]);
  assert.equal(inRuhe(3, 3, 3), false);
});

test('Englisch: Lücken passen zusammen', () => {
  for (const [de, en] of Object.entries(EN)) assert.ok((en.match(/\{\d?\}/g) || []).length <= (de.match(/\{\}/g) || []).length, de);
});
