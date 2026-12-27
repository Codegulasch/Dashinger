export default async ({ ha, ruf, js, groesse, zu, bild, warte }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n);
  const text = () => js('document.body.innerText');
  const klick = (t) => js(`(()=>{const e=[...document.querySelectorAll('dialog[open] button, button, a')].filter(x=>x.textContent.trim()===${JSON.stringify(t)}||x.getAttribute('aria-label')===${JSON.stringify(t)});const d=e.find(x=>x.closest('dialog'))||e[0];if(!d)return 'FEHLT';d.click();return 'ok'})()`);
  const sichtbar = (sel) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});return !!e&&getComputedStyle(e).display!=='none'})()`);
  await groesse('handy'); await zu('#start'); await warte(400);
  pr('Druck im Menü', await sichtbar('.nav a[data-k=druck]')); pr('Einstellungen am Handy als Zahnrad', !(await sichtbar('.nav a[data-k=einstellungen]')) && await sichtbar('.zahnrad')); await bild('d0-start');
  await zu('#druck'); await warte(600); await bild('d1-druckt', true);
  pr('Satz und Fortschritt', (await text()).includes('U1 druckt Lampenfuss.') && (await text()).includes('48 %') && (await text()).includes('noch 4 Stunden'));
  await klick('Abbrechen'); await warte(200); await bild('d2-rueckfrage'); await klick('Abbrechen'); await warte(200);
  pr('Rückfrage, noch nichts gesendet', !ha.rufe.some((r) => r.service_data?.payload === 'cancel'));
  await klick('Pause'); await warte(900); pr('Pause', (await text()).includes('U1 macht Pause.') && (await text()).includes('Weiterdrucken'));
  await klick('Kamera zeigen'); await warte(700); pr('Kamerabild geladen', await js(`(()=>{const i=document.querySelector('.kamera img');return !!i&&i.complete&&i.naturalWidth>0})()`));
  await klick('X2D'); await warte(300); await bild('d3-fertig', true); await klick('Platte ist frei'); await warte(200); await js(`document.querySelector('dialog .paar .knopf:last-child').click()`); await warte(900); pr('Platte frei', (await text()).includes('X2D ist frei.'));
  const c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, darstellung: 'dunkel' });
  await groesse('pc'); await klick('U1'); await warte(700); await bild('d4-pc-nacht'); pr('am PC bleibt Einstellungen im Menü', await sichtbar('.nav a[data-k=einstellungen]') && !(await sichtbar('.zahnrad')));
  await zu('#einstellungen/druck'); await warte(400); await bild('d5-einstellungen');
};
