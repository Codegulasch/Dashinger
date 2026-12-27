// Wetter, Prognose und Druck. Die Uhr im Browser steht fest, damit die Szene immer gleich aussieht.
export default async ({ ha, cdp, js, groesse, zu, bild, warte, ruf }) => {
  const pr = (n, x) => console.log(x ? 'ok  ' : 'FEHL', n), text = () => js('document.body.innerText');
  const klick = (t) => js(`(()=>{const e=[...document.querySelectorAll('button,a')].find(x=>x.textContent.trim()===${JSON.stringify(t)});if(!e)return 'FEHLT';e.click();return 'ok'})()`);
  const heute = new Date(), tag = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, '0')}-${String(heute.getDate()).padStart(2, '0')}`; let skript;
  const uhr = async (zeit) => { if (skript) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: skript }); skript = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{const D=Date,o=new D('${zeit}').getTime()-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+o)}static now(){return D.now()+o}}}` })).identifier; await cdp('Page.reload'); await warte(1500); };
  const ziehen = (t) => js(`(()=>{const e=document.querySelector('.zeit');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${t});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await groesse('handy'); await zu('#start'); await uhr(tag + 'T12:40:00'); await bild('w0-start', true);
  const t = await text(); pr('Temperatur im Kopf', t.includes('−2°')); pr('Aussicht mit kWh', t.includes('Aussicht') && t.includes('Morgen') && /Heute noch [\d,]+ kWh/.test(t)); pr('Druckkarte', t.includes('Lampenfuss') && t.includes('48 %'));
  pr('Schnee fällt', (await js(`document.querySelectorAll('.faellt').length`)) === 2); pr('nichts ragt seitlich hinaus', await js('document.documentElement.scrollWidth<=innerWidth'));
  await ziehen(15); await warte(400); await bild('w1-voraus'); pr('Vorausblick', /Um 15:00 Uhr\.\s+Erwartet: .*Sonne/.test(await text())); await klick('Zu jetzt');
  for (const [lage, temp] of [['rainy', 9], ['fog', 4], ['sunny', 22], ['lightning-rainy', 18]]) { ha.setz('weather.forecast_home', lage, { temperature: temp, cloud_coverage: lage === 'sunny' ? 5 : 95 }); await warte(500); await bild('w2-' + lage); }
  await zu('#energie'); await warte(400); await bild('w3-energie'); ha.setz('weather.forecast_home', 'snowy', { temperature: -2.4, cloud_coverage: 95 });
  await zu('#einstellungen/wetter'); await warte(500); await bild('w4-einstellungen', true); pr('Einstellungen', (await text()).includes('Prognose kommt an'));
  await zu('#druck'); await warte(900); await bild('w5-druck', true); pr('Modell geladen', (await klick('Modell')) === 'ok'); await warte(300); await bild('w6-modell');
  for (const g of ['klein', 'hoch', 'quer', 'pc', 'breit']) { await groesse(g); await zu('#start'); await warte(400); await bild('w7-start-' + g); pr(g + ': kein Überlauf', await js('document.documentElement.scrollWidth<=innerWidth')); await zu('#druck'); await warte(400); await bild('w8-druck-' + g); }
  await groesse('handy'); await uhr(tag + 'T21:30:00'); await zu('#start'); await warte(500); await bild('w9-nacht');
};
