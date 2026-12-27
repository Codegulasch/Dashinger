// Baut die Webseite nach docs/: dort läuft das echte Dashinger mit einem erfundenen Haus.
import fs from 'node:fs'; import path from 'node:path';
import { vorlage, pruefen } from '../server/speicher.js';
const R = new URL('..', import.meta.url).pathname, Z = path.join(R, 'docs'), D = path.join(Z, 'demo'), version = JSON.parse(fs.readFileSync(R + 'package.json')).version;
const v = vorlage(), leer = { anbauten: [], licht: [], schalter: [], heizung: [], fenster: [], temperatur: [], feuchte: [], medien: [], moebel: '', seite: '' };
const r = (id, name, x, y, b, h, teil = {}) => ({ ...leer, id, name, x, y, b, h, heizung: id in { wohnzimmer: 1, kueche: 1, buero: 1, schlafzimmer: 1, kinderzimmer: 1, bad: 1 } ? ['climate.' + id] : [], feuchte: id === 'garten' || id === 'terrasse' || id === 'flur' ? [] : ['sensor.feuchte_' + id], ...teil });
const config = { ...v, stand: 1, eingerichtet: true,
  haus: pruefen.haus([
    { id: 'og', name: 'Obergeschoss', spalten: 24, raeume: [r('schlafzimmer', 'Schlafzimmer', 0, 0, 10, 10, { licht: ['light.schlafzimmer'], fenster: ['binary_sensor.fenster_schlaf'] }), r('kinderzimmer', 'Kinderzimmer', 10, 0, 8, 10, { licht: ['light.kinderzimmer'] }), r('bad', 'Bad', 18, 0, 6, 10, { licht: ['light.bad'] })] },
    { id: 'eg', name: 'Erdgeschoss', spalten: 24, raeume: [r('wohnzimmer', 'Wohnzimmer', 0, 0, 14, 11, { licht: ['light.wohnzimmer', 'light.stehlampe'], schalter: ['switch.fernseher'], medien: ['media_player.fernseher'] }), r('kueche', 'Küche', 14, 0, 10, 8, { licht: ['light.kueche'], schalter: ['switch.kaffee', 'switch.waschmaschine'], medien: ['media_player.echo_kueche'] }), r('buero', 'Büro', 14, 8, 10, 9, { licht: ['light.buero'], fenster: ['binary_sensor.fenster_buero'], medien: ['media_player.echo_buero'] }), r('flur', 'Flur', 0, 11, 14, 6)] },
    { id: 'aussen', name: 'Außenbereich', aussen: true, spalten: 24, raeume: [r('terrasse', 'Terrasse', 0, 0, 12, 8, { licht: ['light.terrasse'], medien: ['media_player.box'] }), r('garten', 'Garten', 12, 0, 12, 14, { schalter: ['switch.bewaesserung'] })] }]),
  start: { bausteine: ['hinweise', 'kalender', 'medien', 'aussicht', 'raeume', 'kacheln', 'telefon', 'druck', 'werte', 'muell'].map((art) => ({ art, an: true })), raeume: ['wohnzimmer', 'kueche', 'buero', 'schlafzimmer'], werte: [] },
  module: { ...v.module, terrarium: false }, muell: { ...v.muell, quellen: ['calendar.abfall'] }, kalender: { quellen: ['calendar.familie'], tage: 7 }, druck: { namen: {}, aus: [], bild: { d1: 'box' } },
  medien: { aus: [], favoriten: [{ id: 'f1', name: 'Beim Kochen', player: 'media_player.spotify', typ: 'playlist', inhalt: 'Beim Kochen', quelle: 'Echo Küche' }, { id: 'f2', name: 'Radio am Morgen', player: 'media_player.echo_kueche', wunsch: 'Radio am Morgen', anbieter: 'tunein' }] },
  kacheln: [{ id: 'k1', titel: 'Haus', ort: '', geraete: ['cover.sued', 'lock.haustuer', 'scene.kino', 'sensor.regentonne', 'sensor.co2', 'vacuum.sauger'] }],
  ha: { url: '', token: false }, passwort: false, telefon: { ...v.telefon, passwort: true }, update: { repo: v.update.repo, token: false } };
delete config.geheimnis; delete config.fern;
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true }); fs.cpSync(R + 'web', D, { recursive: true });
fs.writeFileSync(D + '/demo.js', fs.readFileSync(R + 'webseite/demo.js', 'utf8').replace('/*CONFIG*/{}', JSON.stringify(config)).replace('/*VERSION*/', version));
fs.writeFileSync(D + '/index.html', fs.readFileSync(D + '/index.html', 'utf8').replace(/<link rel="manifest"[^>]*>\n/, '<meta name="robots" content="noindex">\n').replace('<script type="module"', '<script src="demo.js"></script><script type="module"').replace('<title>Dashinger<', '<title>Dashinger, Vorschau<'));
for (const seite of ['index.html', 'en.html']) fs.writeFileSync(path.join(Z, seite), fs.readFileSync(R + 'webseite/' + seite, 'utf8').replaceAll('{{VERSION}}', version));
fs.writeFileSync(Z + '/.nojekyll', '');
console.log('docs/ gebaut, Version', version);
