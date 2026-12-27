// Startet Dashinger gegen das Spielhaus und führt einen Ablauf in Chrome aus (macOS):
// node test/browser.mjs ZIELORDNER [test/ablauf-bedienung.mjs]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const R=new URL('..',import.meta.url).pathname, OUT=path.resolve(process.argv[2]); fs.mkdirSync(OUT,{recursive:true});
const { default: WS } = await import(R+'node_modules/ws/wrapper.mjs'); const { spielhaus, TOKEN } = await import(R+'test/spielhaus.js');
const ha = await spielhaus(), daten=fs.mkdtempSync(path.join(os.tmpdir(),'hl-')), PORT=18290, B=`http://127.0.0.1:${PORT}`;
const p=spawn(process.execPath,['server/start.js'],{cwd:R,env:{...process.env,PORT,DATEN:daten},stdio:'inherit'}); const warte=(ms)=>new Promise(r=>setTimeout(r,ms)); await warte(700);
const ruf=async(w,m='GET',d)=>(await fetch(B+'/api/'+w,{method:m,headers:{'X-Dashinger':'1'},body:d&&JSON.stringify(d)})).json();
await ruf('verbinden','POST',{url:ha.url,token:TOKEN}); await warte(500);
let c=(await ruf('alles')).config; const g=(id,o)=>Object.assign(c.haus.flatMap(x=>x.raeume).find(r=>r.id===id),o);
g('wohnzimmer',{licht:['light.wohnzimmer','light.stehlampe'],heizung:['climate.wohnzimmer'],fenster:['binary_sensor.fenster_wohnzimmer'],feuchte:['sensor.wohnzimmer_feuchte'],schalter:['switch.fernseher']}); g('kueche',{licht:['light.kueche'],heizung:['climate.kueche']}); g('buero',{licht:['switch.shelly_buero'],heizung:['climate.buero'],fenster:['binary_sensor.fenster_buero']}); g('schlafzimmer',{heizung:['climate.schlafzimmer']}); g('kinderzimmer',{licht:['light.kind'],heizung:['climate.kind']});
await ruf('config','PUT',{stand:c.stand,eingerichtet:true,haus:c.haus,start:{...c.start,werte:[{id:'sensor.muell',name:'Müll'}]}});
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'hlc-')); const ch=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',...(process.getuid?.()===0?['--no-sandbox']:[]),'--remote-debugging-port=9377','--user-data-dir='+prof,'--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'});
let t; for(let i=0;i<60;i++){try{t=(await(await fetch('http://127.0.0.1:9377/json')).json()).find(x=>x.type==='page');if(t)break}catch{}await warte(200)}
const ws=new WS(t.webSocketDebuggerUrl); await new Promise(r=>ws.on('open',r)); let n=0; const off=new Map(), fehler=[]; let dialog=false;
ws.on('message',m=>{const d=JSON.parse(m); if(off.has(d.id)){off.get(d.id)(d.result??d);off.delete(d.id)} if(d.method==='Runtime.exceptionThrown')fehler.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text); if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')fehler.push(JSON.stringify(d.params.args.map(a=>a.description||a.value))); if(d.method==='Log.entryAdded'&&d.params.entry.level==='error')fehler.push(d.params.entry.text+' '+d.params.entry.url); if(d.method==='Page.javascriptDialogOpening'){fehler.push('DIALOG '+d.params.message); cdp('Page.handleJavaScriptDialog',{accept:dialog})}});
const cdp=(method,params={})=>new Promise(r=>{const id=++n;off.set(id,r);ws.send(JSON.stringify({id,method,params}))});
for(const x of ['Page','Runtime','Log'])await cdp(x+'.enable');
// Die Abläufe prüfen deutsche Texte, auch wenn Chrome englisch eingestellt ist.
await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"if(!localStorage.getItem('dashinger.sprache'))localStorage.setItem('dashinger.sprache','de')"});
const js=async(e)=>(await cdp('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result?.value;
const G={handy:[390,844,3],klein:[320,640,2],hoch:[820,1180,1.5],quer:[1024,768,1.5],pc:[1440,900,1.5],breit:[1920,1080,1]};
const groesse=async(k)=>{const[w,h,s]=G[k];await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:s/1.5,mobile:w<900})};
const zu=async(h)=>{await js(`location.hash='${h}'`);await warte(500)};
const bild=async(name,ganz)=>{const r=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:!!ganz}); fs.writeFileSync(`${OUT}/${name}.png`,Buffer.from(r.data,'base64'))};
await cdp('Page.navigate',{url:B}); await warte(1200);
try { await (await import(path.resolve(process.argv[3]||R+'test/ablauf-ansichten.mjs'))).default({ha,ruf,cdp,js,G,groesse,zu,bild,warte,fehler,dialogAntwort:(x)=>{dialog=x}}); } catch(e){console.error(e)}
console.log('Fehler:',[...new Set(fehler)]); ws.close(); ch.kill(); p.kill(); ha.zu(); await warte(500); fs.rmSync(daten,{recursive:true,force:true}); try{fs.rmSync(prof,{recursive:true,force:true})}catch{} process.exit(0);
