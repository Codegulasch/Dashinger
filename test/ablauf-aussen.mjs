export default async function ({ ruf, js, groesse, zu, bild, warte }) {
  const pr = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'FEHL', n, m), klick = (t) => js(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='${t}').click()`);
  const waehle = (sel, wert) => js(`(()=>{const e=document.querySelector('${sel}'); e.value='${wert}'; e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  let c = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c.stand, eingerichtet: false });
  await groesse('handy'); await warte(900);
  await waehle('[aria-label="Stockwerk für Küche"]', 'neu:Außenbereich'); await warte(300); await bild('s1-assistent', true);
  await klick('Räume übernehmen'); await warte(800); await klick('Los geht’s'); await warte(800);
  c = (await ruf('alles')).config;
  pr('Assistent', c.haus.some((g) => g.aussen && g.raeume.some((r) => r.name === 'Küche')), c.haus.map((g) => g.name + ':' + g.raeume.length).join(' '));
  const id = c.haus.find((g) => !g.aussen).raeume[0].id;
  await zu('#raeume/' + id + '/bearbeiten'); await waehle('[data-ort]', 'neu:Keller'); await warte(500); await bild('s2-editor', true);
  await klick('Fertig'); await warte(800);
  c = (await ruf('alles')).config;
  pr('Editor', c.haus.some((g) => g.name === 'Keller' && g.raeume.some((r) => r.id === id)), c.haus.map((g) => g.name + ':' + g.raeume.length).join(' '));
  const k = c.haus.find((g) => g.aussen).raeume[0].id;
  await zu('#raeume/' + k); await warte(500); await bild('s3-aussen'); await zu('#start'); await warte(700); await bild('s4-start');
}
