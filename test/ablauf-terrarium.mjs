export default async ({ ha, ruf, js, groesse, zu, bild, warte }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n);
  const text = () => js('document.body.innerText');
  const wahl = (lampe, wort) => js(`(()=>{const b=[...document.querySelectorAll('[role=group][aria-label=${JSON.stringify(lampe)}] button')].find(x=>x.textContent===${JSON.stringify(wort)});if(!b)return 'FEHLT';b.click();return 'ok'})()`);
  const passt = () => js(`(()=>{const a=[...document.querySelectorAll('.nav a')].filter(x=>getComputedStyle(x).display!=='none');return document.documentElement.scrollWidth<=innerWidth&&a.every(x=>x.scrollWidth<=x.clientWidth+1)})()`);
  await groesse('handy'); await zu('#terrarium'); await warte(600); await bild('t1-tag', true);
  pr('Satz, Werte, Menü', (await text()).includes('Der Sonnenplatz ist warm.') && (await text()).includes('Licht noch bis 17:40.') && (await text()).includes('Terrarium'));
  await wahl('Spot 35 W', 'Aus'); await warte(900); pr('von Hand aus', (await text()).includes('von Hand aus bis 17:40') && (await text()).includes('Alle auf Auto')); await bild('t2-hand', true);
  await js(`document.querySelector('.taste-text').click()`); await warte(900); pr('alle auf Auto', !(await text()).includes('von Hand'));
  await groesse('klein'); await warte(400); pr('320 px passt', await passt()); await bild('t3-klein');
  await zu('#start'); await warte(400); await bild('t4-start-klein');
  const c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, darstellung: 'dunkel' });
  await groesse('pc'); await zu('#terrarium'); await warte(700); await bild('t5-pc-nacht');
  await zu('#einstellungen/terrarium'); await warte(400); await bild('t6-einstellungen');
};
