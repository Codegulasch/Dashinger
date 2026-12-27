// Musikseite, Mediathek, Durchsage und eigene Kacheln in allen Größen, hell und dunkel.
export default async function ({ ruf, js, G, groesse, zu, bild, warte }) {
  const pr = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'FEHL', n, m), klick = (t) => js(`[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='${t}').at(-1).click()`), text = () => js('document.body.innerText');
  let c = (await ruf('alles')).config;
  await ruf('config', 'PUT', { stand: c.stand, medien: { aus: [], favoriten: [{ id: 'f1', name: 'Sonntag', player: 'media_player.spotify', typ: 'playlist', inhalt: 'x', quelle: 'Echo Küche' }, { id: 'f2', name: 'Radio zum Frühstück', player: 'media_player.echo_kueche', wunsch: 'Radio', anbieter: 'tunein' }] }, kacheln: [{ id: 'g1', titel: 'Haus', ort: '', geraete: ['cover.rollladen', 'lock.haustuer', 'scene.kino', 'fan.bad', 'sensor.co2', 'input_number.pool', 'input_select.modus', 'vacuum.robbi', 'climate.gast', 'camera.einfahrt'] }] });
  await groesse('handy'); await zu('#start'); await warte(700); await bild('m1-start', true);
  pr('Startseite zeigt Musik und Kacheln', (await text()).includes('Blaue Stunde') && (await text()).includes('Rollladen Süd'));
  await zu('#medien'); await warte(400); await bild('m2-medien', true); pr('Musikseite', (await text()).includes('Spotify spielt.'));
  await js(`document.querySelector('[aria-label="Pause Spotify"]').click()`); await warte(400); pr('Pause', (await text()).includes('Gerade ist es still.'));
  await klick('Mediathek'); await warte(500); await klick('Playlists'); await warte(500); await bild('m3-mediathek'); pr('Mediathek', (await text()).includes('Beim Kochen'));
  await js(`document.querySelector('[aria-label="Beim Kochen abspielen"]').click()`); await warte(900); pr('Start aus der Mediathek', (await text()).includes('Spotify spielt.'));
  await klick('Durchsage'); await warte(400); await bild('m4-durchsage'); pr('Durchsage', (await text()).includes('Alle Geräte')); await klick('Schließen');
  await js(`[...document.querySelectorAll('.player .haupt')].find(b=>b.textContent.includes('Echo Küche')).click()`); await warte(300); await klick('Musik wünschen'); await warte(400); await bild('m5-wunsch'); await klick('Schließen');
  await js(`document.querySelector('.mehr button')?.click()`); await warte(300); await bild('m6-mehr');
  await zu('#einstellungen/kacheln'); await bild('m7-editor', true); await zu('#einstellungen/medien'); await bild('m8-einst', true);
  for (const k of Object.keys(G)) { await groesse(k); for (const h of ['start', 'medien', 'einstellungen/kacheln']) { await zu('#' + h); await warte(200); const u = await js('document.documentElement.scrollWidth-innerWidth'); if (u > 0) console.log('FEHL Überlauf', k, h, u); if (['pc', 'klein'].includes(k)) await bild(`m-${k}-${h.replace(/\W/g, '_')}`); } }
  c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, darstellung: 'dunkel' }); await groesse('handy'); await zu('#medien'); await warte(400); await bild('m9-dunkel', true); await zu('#start'); await warte(500); await bild('m10-dunkel', true);
}
