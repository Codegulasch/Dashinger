export default async ({ ruf, js, groesse, zu, bild, warte, fehler }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n);
  const text = () => js('document.body.innerText');
  await groesse('handy'); await zu('#start'); await warte(500); pr('ohne Quelle kein Müll-Baustein', !(await js(`!!document.querySelector('.muell')`)));
  await zu('#einstellungen/muell'); await warte(400); await bild('m1-einstellungen', true);
  const c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, muell: { ...c.muell, quellen: ['calendar.abfall'] } });
  await zu('#start'); await warte(1200); await bild('m2-start', true);
  const t = await text(); pr('Morgen rausstellen', t.includes('Morgen rausstellen') && t.includes('Bio, Gelber Sack'));
  pr('weitere Termine', t.includes('Restmüll') && t.includes('Papier'));
  pr('drei Abholtage als Tonnen', (await js(`document.querySelectorAll('.muell .tage > div').length`)) === 3);
  await zu('#start//bearbeiten'); await warte(300); pr('Baustein in Startseite bearbeiten', (await text()).includes('Müll'));
  await groesse('pc'); await zu('#start'); await warte(800); await bild('m3-pc');
  await js(`document.documentElement.setAttribute('data-nacht','')`); await bild('m4-nacht');
};
