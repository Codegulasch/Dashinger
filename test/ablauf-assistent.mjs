// Erste Einrichtung: Räume aus Home Assistant, Module, fertig.
export default async function ({ ruf, js, groesse, zu, bild, warte }) {
  const pr = (n, ok) => console.log(ok ? 'ok  ' : 'FEHL', n), klick = (t) => js(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='${t}').click()`), text = () => js('document.body.innerText');
  const c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, eingerichtet: false });
  await groesse('handy'); await warte(900); await bild('a1-raeume', true);
  pr('Räume aus den Bereichen, ohne Geräte abgewählt', (await text()).includes('Erdgeschoss') && await js("document.querySelector('[aria-label=\"Keller übernehmen\"]').getAttribute('aria-checked')!=='true' && document.querySelector('[aria-label=\"Keller übernehmen\"]').getAttribute('aria-pressed')!=='true'"));
  await klick('Räume übernehmen'); await warte(700); await bild('a2-module', true);
  pr('Schritt 2', (await text()).includes('Schritt 2 von 2'));
  await klick('Los geht’s'); await warte(900); await bild('a3-start', true);
  const d = (await ruf('alles')).config;
  pr('Übernommen: ' + d.haus.map((g) => g.name + ':' + g.raeume.length).join(' '), d.eingerichtet && d.haus.length === 2 && d.haus[1].raeume[0].licht.length > 0);
  await zu('#raeume'); await bild('a4-raeume');
}
