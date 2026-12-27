import test from 'node:test';
import assert from 'node:assert/strict';
import { energievorschlag } from '../server/einrichten.js';
import { app, ERWEITERUNGEN } from '../web/js/erweiterungsliste.js';
import { createHash } from 'node:crypto';

const z = (name, device_class, unit_of_measurement) => ({ state: '5', attributes: { friendly_name: name, device_class, unit_of_measurement } });

test('Vorschlag: nur erkennbare Leistungs- und Speichersensoren', () => {
  const v = energievorschlag(new Map([
    ['sensor.pv_leistung', z('PV Leistung', 'power', 'W')],
    ['sensor.hausverbrauch', z('Hausverbrauch', 'power', 'kW')],
    ['sensor.stromzaehler', z('Stromzähler', 'power', 'W')],
    ['sensor.netzteil_pc', z('Netzteil PC', 'power', 'W')],
    ['sensor.gewaechshaus', z('Gewächshaus', 'power', 'W')],
    ['sensor.solarertrag', z('Solarertrag', 'energy', 'kWh')],
    ['sensor.solarbank_soc', z('Solarbank Ladestand', 'battery', '%')],
    ['sensor.handy_battery', z('Handy Akku', 'battery', '%')],
    ['sensor.solasi_pv', z('SOLASI PV', 'power', 'W')]
  ]));
  assert.deepEqual(Object.fromEntries(Object.entries(v).map(([k, l]) => [k, l.map((x) => x.id)])), {
    solar: ['sensor.pv_leistung'], haus: ['sensor.hausverbrauch'], netz: ['sensor.stromzaehler'], speicher: ['sensor.solarbank_soc']
  });
});

test('Installationslinks nutzen die Kennung, die der Supervisor bildet', () => {
  for (const [repo, name] of [['solasi', 'solasi'], ['printdock', 'printdock'], ['hcalory', 'hcalory_ui']]) {
    const kennung = createHash('sha1').update(`https://github.com/codegulasch/${repo}`).digest('hex').slice(0, 8);
    assert.ok(ERWEITERUNGEN.flatMap((e) => e.links).some(([, ziel]) => ziel === app(kennung, name)), name);
  }
});
