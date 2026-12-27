// Nachgestellte FRITZ!Box: TR-064 mit Digest-Anmeldung, Listen, Aufnahme und Anrufmonitor.
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
export const BENUTZER = 'dashinger', PASSWORT = 'geheim-für-test';
const md5 = (t) => crypto.createHash('md5').update(t).digest('hex');
const zwei = (n) => String(n).padStart(2, '0');
const wann = (tage, uhr) => { const d = new Date(Date.now() - tage * 864e5); return `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)} ${uhr}`; };

// Zwei Sekunden Ton als A-law-WAV, wie ihn die Box speichert
function aufnahme() {
  const d = Buffer.alloc(16000); for (let i = 0; i < d.length; i++) d[i] = 0x55 ^ (Math.round(60 + 60 * Math.sin(i / 900)) * (i % 16 < 8 ? 1 : 0) + (i % 16 < 8 ? 0x80 : 0));
  const k = Buffer.alloc(44); k.write('RIFF', 0); k.writeUInt32LE(36 + d.length, 4); k.write('WAVEfmt ', 8); k.writeUInt32LE(16, 16); k.writeUInt16LE(6, 20); k.writeUInt16LE(1, 22); k.writeUInt32LE(8000, 24); k.writeUInt32LE(8000, 28); k.writeUInt16LE(1, 32); k.writeUInt16LE(8, 34); k.write('data', 36); k.writeUInt32LE(d.length, 40);
  return Buffer.concat([k, d]);
}
export async function spielbox() {
  const rufe = [], monitore = new Set(), lage = { ab: true, gast: false, falsch: 0 };
  let nachrichten = [{ nr: 1, name: 'Autohaus Lindner', nummer: '0661123456', datum: wann(0, '16:05'), dauer: '0:01', neu: 1 }, { nr: 0, name: 'Oma Gerda', nummer: '06648911', datum: wann(3, '09:31'), dauer: '0:02', neu: 0 }];
  const anruf = (Type, Name, nummer, Date, Duration = '0:00', Port = '') => `<Call><Id>1</Id><Type>${Type}</Type>${Type === 3 ? `<Called>${nummer}</Called><Caller>SIP: 1</Caller>` : `<Caller>${nummer}</Caller><Called>SIP: 1</Called>`}<Name>${Name}</Name><Port>${Port}</Port><Date>${Date}</Date><Duration>${Duration}</Duration></Call>`;
  const anrufe = () => `<?xml version="1.0"?><root>${[anruf(2, 'Mama', '+49151230001', wann(0, '19:42')), anruf(2, 'Mama', '+49151230001', wann(0, '19:40')), anruf(1, 'Autohaus Lindner', '0661123456', wann(0, '16:05'), '0:01', '40'), anruf(2, '', '03023125418', wann(0, '11:20')), anruf(1, 'Tobi', '0170555', wann(0, '10:03'), '0:12', '5'), anruf(3, 'Mama', '0151230001', wann(1, '18:30'), '0:34'), anruf(1, '', '06648911', wann(1, '14:12'), '0:21'), anruf(2, 'Tobi', '0170555', wann(1, '12:48')), anruf(3, 'Pizzeria Roma &amp; Söhne', '0664112', wann(3, '18:55'), '0:01')].join('')}</root>`;
  const DIENSTE = ['X_AVM-DE_OnTel:1', 'X_AVM-DE_TAM:1', 'WANCommonInterfaceConfig:1', 'WLANConfiguration:1', 'WLANConfiguration:2', 'WLANConfiguration:3'];
  let port;
  const srv = http.createServer((a, b) => {
    const url = new URL(a.url, 'http://box'), basis = `http://fritz.box:${port}`;
    const xml = (t) => { b.writeHead(200, { 'Content-Type': 'text/xml' }); b.end(t); };
    if (url.pathname === '/tr64desc.xml') return xml(`<root><device><serviceList>${DIENSTE.map((d, i) => `<service><serviceType>urn:dslforum-org:service:${d}</serviceType><controlURL>/upnp/control/d${i}</controlURL></service>`).join('')}</serviceList></device></root>`);
    if (url.searchParams.get('sid') === 'abc123') {
      if (url.pathname === '/calllist.lua') return xml(anrufe());
      if (url.pathname === '/tam.lua') return xml(`<Root>${nachrichten.map((n) => `<Message><Index>${n.nr}</Index><Tam>0</Tam><Date>${n.datum}</Date><Duration>${n.dauer}</Duration><Name>${n.name}</Name><New>${n.neu}</New><Number>${n.nummer}</Number><Path>/download.lua?path=/data/tam/rec/rec.0.00${n.nr}</Path></Message>`).join('')}</Root>`);
      if (url.pathname === '/phonebook.lua') return xml('<phonebooks><phonebook><contact><person><realName>Oma Gerda</realName></person><telephony><number type="home">06648911</number></telephony></contact></phonebook></phonebooks>');
      if (url.pathname === '/download.lua') { b.writeHead(200, { 'Content-Type': 'audio/x-wav' }); return b.end(aufnahme()); }
    }
    if (a.method !== 'POST') { b.writeHead(404); return b.end(); }
    let koerper = ''; a.on('data', (t) => { koerper += t; }); a.on('end', () => {
      const k = Object.fromEntries([...(a.headers.authorization || '').matchAll(/(\w+)=("([^"]*)"|[^,]*)/g)].map((m) => [m[1], m[3] ?? m[2]]));
      const soll = md5(`${md5(`${BENUTZER}:F!Box:${PASSWORT}`)}:n1:${k.nc}:${k.cnonce}:auth:${md5('POST:' + a.url)}`);
      if (k.username !== BENUTZER || k.response !== soll) { if (k.response) lage.falsch++; b.writeHead(401, { 'WWW-Authenticate': 'Digest realm="F!Box", nonce="n1", algorithm=MD5, qop="auth"' }); return b.end(); }
      const [, dienst, aktion] = /service:([^#]+)#(.+)$/.exec(a.headers.soapaction), wert = (n) => new RegExp(`<${n}>([^<]*)</${n}>`).exec(koerper)?.[1];
      rufe.push({ dienst, aktion });
      const gut = (w = {}) => xml(`<s:Envelope><s:Body><u:${aktion}Response>${Object.entries(w).map(([n, x]) => `<${n}>${String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</${n}>`).join('')}</u:${aktion}Response></s:Body></s:Envelope>`);
      if (aktion === 'GetCallList') return gut({ NewCallListURL: basis + '/calllist.lua?sid=abc123' });
      if (aktion === 'GetPhonebookList') return gut({ NewPhonebookList: '0' });
      if (aktion === 'GetPhonebook') return gut({ NewPhonebookURL: basis + '/phonebook.lua?sid=abc123' });
      if (aktion === 'GetList') return gut({ NewTAMList: `<List><Item><Index>0</Index><Display>1</Display><Enable>${lage.ab ? 1 : 0}</Enable><Name>Anrufbeantworter</Name></Item></List>` });
      if (aktion === 'GetMessageList') return gut({ NewURL: basis + '/tam.lua?sid=abc123' });
      if (aktion === 'DeleteMessage') { nachrichten = nachrichten.filter((n) => n.nr !== Number(wert('NewMessageIndex'))); return gut(); }
      if (aktion === 'MarkMessage') { for (const n of nachrichten) if (n.nr === Number(wert('NewMessageIndex'))) n.neu = 0; return gut(); }
      if (aktion === 'SetEnable') { if (dienst.startsWith('WLAN')) lage.gast = wert('NewEnable') === '1'; else lage.ab = wert('NewEnable') === '1'; return gut(); }
      if (aktion === 'GetInfo') return gut({ NewEnable: dienst === 'WLANConfiguration:3' && lage.gast ? 1 : 0, NewSSID: 'Gast' });
      if (aktion === 'GetCommonLinkProperties') return gut({ NewPhysicalLinkStatus: 'Up', NewLayer1DownstreamMaxBitRate: 100000000 });
      if (aktion === 'X_AVM-DE_GetOnlineMonitor') return gut({ Newds_current_bps: '375000,200000' });
      b.writeHead(500); return b.end('<errorCode>401</errorCode>');
    });
  });
  const monitor = net.createServer((s) => { monitore.add(s); s.on('close', () => monitore.delete(s)); s.on('error', () => {}); });
  await new Promise((ja) => srv.listen(0, '127.0.0.1', ja)); await new Promise((ja) => monitor.listen(0, '127.0.0.1', ja));
  port = srv.address().port;
  return { adresse: '127.0.0.1:' + port, monitorPort: monitor.address().port, rufe, lage,
    klingeln: (nummer) => monitore.forEach((s) => s.write(`${wann(0, '20:00')}:00;RING;0;${nummer};123;SIP0;\r\n`)),
    auflegen: () => monitore.forEach((s) => s.write(`${wann(0, '20:00')}:30;DISCONNECT;0;0;\r\n`)),
    zu: () => { for (const s of monitore) s.destroy(); monitor.close(); srv.close(); srv.closeAllConnections(); } };
}
