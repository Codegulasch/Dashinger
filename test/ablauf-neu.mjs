// Kalender, Hinweise, Dieses Gerät, sofortiger Stand beim Öffnen, Wandtablet und Englisch.
export default async ({ ha, ruf, js, cdp, groesse, zu, bild, warte, fehler }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n), text = () => js('document.body.innerText');
  let c = (await ruf('alles')).config;
  await ruf('config', 'PUT', { stand: c.stand, kalender: { quellen: ['calendar.familie'], tage: 7 }, hinweise: { ...c.hinweise, push: ['mobile_app_handy'], geraete: [{ id: 'w', name: 'Waschmaschine', sensor: 'sensor.haus', watt: 5, ruhe: 5 }] } });
  ha.setz('weather.forecast_home', 'rainy'); await warte(17000);
  await groesse('handy'); await cdp('Page.reload'); await warte(1500);
  let t = await text();
  pr('Kalender auf der Startseite', t.includes('Elternabend') && t.includes('Zahnarzt')); pr('Regen-Hinweis', t.includes('Regen und Fenster offen'));
  pr('Mitteilung verschickt', ha.rufe.some((r) => r.domain === 'notify' && r.service === 'mobile_app_handy' && r.service_data.title === 'Regen und Fenster offen'));
  await bild('1-start', true);
  for (const [s, wort] of [['geraet', 'Wandtablet'], ['kalender', 'Tage voraus'], ['hinweise', 'Mitteilungen aufs Handy']]) { await zu('#einstellungen/' + s); await warte(300); pr('Seite ' + s, (await text()).includes(wort)); await bild('2-' + s, true); }

  pr('Dateien bleiben im Zwischenspeicher', await js(`fetch(document.querySelector('link[rel=modulepreload]').href).then(r=>r.headers.get('cache-control').includes('immutable'))`));
  await zu('#start'); await warte(2500);
  await cdp('Network.enable'); await cdp('Network.setBlockedURLs', { urls: ['*api/strom*', '*api/alles*'] }); await cdp('Page.reload'); await warte(900);
  t = await text(); pr('Stand sofort da', t.includes('Elternabend') && t.includes('wird aktualisiert')); await bild('3-sofort');
  await cdp('Network.setBlockedURLs', { urls: [] }); await warte(4000); pr('danach aktuell', !(await text()).includes('wird aktualisiert'));
  fehler.length = 0;

  await js(`localStorage.setItem('dashinger.geraet', JSON.stringify({ wand: true, vollbild: false, zurueck: 1, dunkel: true, dunkelVon: 0, dunkelBis: 23, ohne: ['kalender'] }))`);
  await cdp('Page.reload'); await warte(1200); pr('Kalender auf diesem Gerät aus', !(await text()).includes('Elternabend'));
  await zu('#raeume'); await warte(68000);
  pr('zurück zur Startseite', (await js('location.hash')) === '#start'); if (new Date().getHours() < 23) pr('abgedunkelt', await js(`!!document.querySelector('.abgedunkelt')`)); await bild('4-dunkel');
  await js(`document.querySelector('.abgedunkelt')?.click()`); await warte(300); pr('wieder hell', await js(`!document.querySelector('.abgedunkelt')`));

  await js(`localStorage.setItem('dashinger.geraet','{}'); localStorage.setItem('dashinger.sprache','en')`); await cdp('Page.reload'); await warte(1500);
  t = await text(); pr('Englisch', t.includes('Rain and a window is open') && t.includes('Calendar')); await bild('5-en-start', true);
  const deutsch = new Set();
  const suchen = async (seite) => {
    await zu(seite); await warte(500);
    const alles = await js(`[...document.querySelectorAll('body *')].filter(e=>!e.closest('[data-eigen]')).flatMap(e=>[...[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent), e.getAttribute('aria-label')||'', e.getAttribute('placeholder')||'']).map(x=>x.trim()).filter(Boolean)`);
    for (const z of alles) if (/[äöüÄÖÜß]|\b(und|der|die|das|den|nicht|kein|keine|ist|sind|für|mit|von|zu|auf|im|ein|eine)\b/i.test(z)) deutsch.add(seite + ' | ' + z);
  };
  const raum = (await ruf('alles')).config.haus[0].raeume[0].id;
  for (const s of ['#start', '#start//bearbeiten', '#raeume', '#raeume/' + raum, '#raeume//bearbeiten', '#energie', '#medien', '#druck', '#terrarium', '#telefon', '#einstellungen', ...['geraet', 'kalender', 'hinweise', 'homeassistant', 'solasi', 'telefon', 'startseite', 'kacheln', 'medien', 'muell', 'wetter', 'druck', 'terrarium', 'raeume', 'energie', 'module', 'geraete', 'darstellung', 'passwort', 'update', 'sicherung', 'ueber'].map((x) => '#einstellungen/' + x)]) await suchen(s);
  console.log('Noch deutsch:\n' + [...deutsch].join('\n'));
  await zu('#energie'); await bild('6-en-energie', true); await zu('#einstellungen/hinweise'); await bild('7-en-hinweise', true);
};
