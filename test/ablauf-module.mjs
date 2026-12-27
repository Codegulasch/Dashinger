// Module an und aus, Über-Seite, und läuft die Oberfläche auch unter einem Unterpfad (wie in Home Assistant)?
import http from 'node:http';
export default async function ({ ruf, cdp, js, groesse, zu, bild, warte, fehler }) {
  const pr = (n, ok) => console.log(ok ? 'ok  ' : 'FEHL', n), menue = () => js("[...document.querySelectorAll('.nav a')].map(a=>a.dataset.k).join()");
  await groesse('handy'); await zu('#einstellungen'); await bild('m1-einstellungen', true);
  await zu('#einstellungen/ueber'); await bild('m2-ueber'); pr('Über zeigt Link, Projekt, Version', (await js('document.body.innerText')).includes((await ruf('alles')).version) && await js("document.body.innerText.includes('Ein Codegulasch Projekt') && !!document.querySelector('a[href=\"https://github.com/Codegulasch/Dashinger\"]')"));
  await zu('#einstellungen/module'); await bild('m3-module', true); const vorher = await menue();
  await js("document.querySelector('[aria-label=\"Modul Energie\"]').click()"); await warte(700);
  await js("document.querySelector('[aria-label=\"Modul 3D-Druck\"]').click()"); await warte(700); await bild('m4-aus', true);
  pr('Menü ohne Energie und Druck: ' + vorher + ' > ' + await menue(), !/energie|druck/.test(await menue()));
  await zu('#energie'); pr('Gesperrte Seite zeigt den Start', await js("!!document.querySelector('.rechts.start:not(.energieblock)')"));
  await zu('#start'); await bild('m5-start', true); pr('Ohne Energie keine Solar- oder Speicherwerte', !(await js("/kW|Speicher|Haus[\\s\\n]*\\d/.test(document.querySelector('main').innerText)")));
  pr('Befehl an abgeschaltetes Modul wird abgelehnt', (await ruf('druck', 'POST', { id: 'x', befehl: 'pause' })).fehler === 'Dieses Modul ist ausgeschaltet.');
  const c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, module: {} }); await warte(700);
  pr('Alles wieder an', /energie/.test(await menue()));
  const proxy = http.createServer((q, r) => { if (!q.url.startsWith('/unter/pfad/')) { r.writeHead(404); return r.end(); } const z = http.request({ host: '127.0.0.1', port: 18290, path: q.url.slice(11), method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); q.pipe(z); r.on('close', () => z.destroy()); });
  await new Promise((ja) => proxy.listen(18291, ja));
  await cdp('Page.navigate', { url: 'http://127.0.0.1:18291/unter/pfad/' }); await warte(1800); await bild('m6-unterpfad');
  pr('Unterpfad: geladen, Schrift da, Verbindung live', await js("document.querySelectorAll('.nav a').length>2 && document.fonts.check('16px Geist') && !document.querySelector('.band')"));
  proxy.closeAllConnections(); proxy.close();
}
