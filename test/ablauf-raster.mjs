// Freies Raster, Gerätenamen und Update-Seite in Chrome: Ziehen mit Maus und Finger, Größe, Zurückspringen, Namen.
export default async ({ ha, ruf, js, cdp, groesse, zu, bild, warte, fehler }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n);
  const klick = (t) => js(`(()=>{const e=[...document.querySelectorAll('dialog[open] button, button, a')].filter(x=>x.textContent.trim()===${JSON.stringify(t)}||x.getAttribute('aria-label')===${JSON.stringify(t)});const d=e.find(x=>x.closest('dialog'))||e[0];if(!d)return 'FEHLT';d.click();return 'ok'})()`);
  const mitte = (sel) => js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})()`);
  const lage = async (id) => (await ruf('alles')).config.haus.flatMap((g) => g.raeume).find((r) => r.id === id);
  const maus = (typ, x, y, extra = {}) => cdp('Input.dispatchMouseEvent', { type: typ, x, y, button: 'left', buttons: typ === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
  const ziehen = async (von, nach, schritte = 8) => { await maus('mousePressed', von.x, von.y); for (let i = 1; i <= schritte; i++) { await maus('mouseMoved', von.x + (nach.x - von.x) * i / schritte, von.y + (nach.y - von.y) * i / schritte); await warte(15); } await maus('mouseReleased', nach.x, nach.y); await warte(150); };
  const finger = async (von, nach, schritte = 8) => { const p = (x, y) => [{ x, y, id: 1 }]; await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(von.x, von.y) }); for (let i = 1; i <= schritte; i++) { await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(von.x + (nach.x - von.x) * i / schritte, von.y + (nach.y - von.y) * i / schritte) }); await warte(15); } await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await warte(150); };
  const raster = async () => js(`(()=>{const p=document.querySelector('.plan'),r=p.getBoundingClientRect();return {kx:r.width/24,ky:r.width/24,b:r.width,h:r.height,z:Number(p.style.getPropertyValue('--zeilen'))}})()`);

  // Unter der ersten Reihe Platz schaffen, damit sich ziehen lässt.
  { const c = (await ruf('alles')).config; c.haus[0].raeume = c.haus[0].raeume.slice(0, 3); await ruf('config', 'PUT', { stand: c.stand, haus: c.haus }); await warte(300); }
  await groesse('quer'); await zu('#raeume/wohnzimmer/bearbeiten'); await warte(400); await bild('r1-bearbeiten');
  const q = await raster(); pr('quadratische Felder', Math.abs(q.h / q.z - q.b / 24) < 0.6);
  pr('acht Griffe am gewählten Raum', (await js(`document.querySelectorAll('.griff').length`)) === 8);
  const k = await raster(), a = await lage('wohnzimmer');
  // Maus: Büro ist rechts daneben, Wohnzimmer verschieben auf belegten Platz springt zurück
  let m = await mitte('[data-id=wohnzimmer]'); await ziehen(m, { x: m.x + k.kx * 6, y: m.y }); let w = await lage('wohnzimmer'); pr('belegter Platz: springt zurück', w.x === a.x && w.y === a.y);
  // Nach unten ziehen in freie Zeilen
  m = await mitte('[data-id=wohnzimmer]'); await ziehen(m, { x: m.x, y: m.y + k.ky * 9 }); await warte(100); pr('noch nicht gespeichert', (await lage('wohnzimmer')).y === a.y);
  await klick('Fertig'); await warte(500); w = await lage('wohnzimmer'); pr('nach unten gezogen, Lücke bleibt', w.y === a.y + 9 && w.x === a.x); await bild('r2-luecke');
  // Größe an der Ecke rechts unten
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300); let g = await mitte('.griff.se'); await ziehen(g, { x: g.x + k.kx * 2, y: g.y + k.ky * 2 }); await klick('Fertig'); await warte(500); w = await lage('wohnzimmer'); pr('an Ecke größer gezogen', w.b === a.b + 2 && w.h === a.h + 2 && w.x === a.x);
  // Linke Kante schmaler ziehen verschiebt x
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300); g = await mitte('.griff.w'); await ziehen(g, { x: g.x + k.kx * 1, y: g.y }); await klick('Fertig'); await warte(500); const w2 = await lage('wohnzimmer'); pr('linke Kante: x+1, breite-1', w2.x === w.x + 1 && w2.b === w.b - 1);
  // Mindestgröße
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300); g = await mitte('.griff.e'); await ziehen(g, { x: g.x - k.kx * 40, y: g.y }); await klick('Fertig'); await warte(500); pr('Mindestbreite 2', (await lage('wohnzimmer')).b === 2);
  // Finger: ungewählter Raum wird nur angetippt, gewählter lässt sich ziehen
  await groesse('handy'); await zu('#raeume/wohnzimmer/bearbeiten'); await warte(400); const k2 = await raster(), wz = await lage('wohnzimmer');
  m = await mitte('[data-id=buero]'); await finger(m, { x: m.x, y: m.y + k2.ky * 8 }); pr('Finger: ungewählter Raum bleibt liegen', (await lage('buero')).y === 0); await warte(100);
  m = await mitte('[data-id=wohnzimmer]'); await finger(m, { x: m.x, y: m.y + k2.ky * 4 }); await klick('Fertig'); await warte(500); pr('Finger: gewählter Raum lässt sich ziehen', (await lage('wohnzimmer')).y === wz.y + 4);
  await bild('r3-handy', true);
  // Tasten als Alternative
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300); await klick('Nach oben'); await klick('Nach oben'); await klick('Höher'); await klick('Fertig'); await warte(500); const kk = await lage('wohnzimmer'); pr('Tasten: hoch und höher', kk.y === wz.y + 2 && kk.h === wz.h + 1);
  // Anbau, Fensterseite, Symbole, Schatten des anderen Geschosses
  await groesse('pc'); await zu('#raeume/kueche/bearbeiten'); await warte(400);
  pr('Schatten des anderen Geschosses', (await js(`document.querySelectorAll('.zeichnung path[stroke-dasharray]').length`)) === 1);
  await klick('Fläche anbauen'); await warte(200); pr('Anbau ist gewählt', (await js(`document.querySelectorAll('[data-id=kueche]').length`)) === 2 && (await js('document.body.innerText')).includes('Anbau entfernen'));
  await klick('Fertig'); await warte(500); let l = await lage('kueche'); pr('Anbau gespeichert, hängt am Raum', l.anbauten.length === 1);
  await zu('#raeume/kueche/bearbeiten'); await warte(300); const k3 = await raster(); await maus('mousePressed', ...Object.values(await mitte('[data-id=kueche][data-teil="1"]')).slice(0, 2)); await maus('mouseReleased', ...Object.values(await mitte('[data-id=kueche][data-teil="1"]')).slice(0, 2)); await warte(150);
  g = await mitte('.griff.s'); await ziehen(g, { x: g.x, y: g.y + k3.ky * 2 }); await bild('r9-anbau'); await klick('Fertig'); await warte(500); const l2 = await lage('kueche'); pr('Anbau allein vergrößert', l2.anbauten[0].h === l.anbauten[0].h + 2 && l2.h === l.h);
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300);
  await js(`(()=>{const e=[...document.querySelectorAll('.feld')].find(x=>x.textContent.startsWith('Fenster an der Wand')).querySelector('select');e.value='l';e.dispatchEvent(new Event('change',{bubbles:true}));const y=document.querySelector('[data-symbol-fuer="switch.fernseher"]');y.value='musik';y.dispatchEvent(new Event('change',{bubbles:true}))})()`); await warte(150); await klick('Fertig'); await warte(600);
  pr('Fensterseite gespeichert', (await lage('wohnzimmer')).seite === 'l'); pr('Symbol gespeichert', (await ruf('alles')).config.symbole['switch.fernseher'] === 'musik');
  pr('Symbol im Grundriss', await js(`!!document.querySelector('.schild .ger [data-symbol=musik]')`));
  await zu('#raeume/kueche/bearbeiten'); await warte(300); await maus('mousePressed', ...Object.values(await mitte('[data-id=kueche][data-teil="1"]')).slice(0, 2)); await maus('mouseReleased', ...Object.values(await mitte('[data-id=kueche][data-teil="1"]')).slice(0, 2)); await warte(150); await klick('Anbau entfernen'); await klick('Fertig'); await warte(500); pr('Anbau entfernt', (await lage('kueche')).anbauten.length === 0);
  // Gerätenamen
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300);
  await js(`(()=>{const e=[...document.querySelectorAll('.feld')].find(x=>x.textContent.includes('Wohnzimmer Decke')).querySelector('input');e.focus();e.value='Deckenlicht';e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await warte(100); await bild('r4-namen', true);
  await klick('Fertig'); await warte(500); pr('Gerätename gespeichert', (await ruf('alles')).config.namen['light.wohnzimmer'] === 'Deckenlicht');
  await zu('#raeume/wohnzimmer'); await warte(300); pr('Name gilt in der Raumansicht', (await js('document.body.innerText')).includes('Deckenlicht'));
  await zu('#raeume/wohnzimmer/bearbeiten'); await warte(300);
  await js(`(()=>{const e=[...document.querySelectorAll('.feld')].find(x=>x.textContent.includes('Wohnzimmer Decke')).querySelector('input');e.focus();e.value='';e.dispatchEvent(new Event('input',{bubbles:true}));e.blur()})()`); await warte(100); await klick('Fertig'); await warte(500);
  pr('Leeren stellt HA-Namen wieder her', !('light.wohnzimmer' in (await ruf('alles')).config.namen));
  // Update-Seite
  await zu('#einstellungen/update'); await warte(400); await bild('r5-update-ohne-passwort'); pr('Update ohne Passwort erklärt', (await js('document.body.innerText')).includes('nur mit Passwort'));
  await js(`fetch('/api/passwort',{method:'POST',headers:{'Content-Type':'application/json','X-Dashinger':'1'},body:JSON.stringify({neu:'langgenug1'})}).then(r=>r.status)`); await js('location.reload()'); await warte(1500);
  await zu('#einstellungen/update'); await warte(500); await bild('r6-update'); pr('Update-Seite mit Quelle', (await js('document.body.innerText')).includes('Quelle auf GitHub'));
  await groesse('pc'); await zu('#einstellungen/update'); await warte(400); await bild('r7-update-pc'); await zu('#raeume'); await warte(400); await bild('r8-raeume-pc');
};
