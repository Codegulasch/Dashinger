// Update in der App: Suche bei GitHub Releases, Zip-Upload, Installieren, Zurückgehen.
// Neue Versionen landen unter daten/versionen/<version>. Der Starter (server/start.js) startet die gewählte.
import fs from 'node:fs';
import path from 'node:path';
import { lesen as zipLesen, sauber, ZipFehler } from './zip.js';
import { SEMVER, vergleich, versionVon, ordner, aktivLesen, aktivSchreiben } from './versionen.js';

const GITHUB = (process.env.DASHINGER_GITHUB || 'https://api.github.com').replace(/\/+$/, '');
const REPO = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const MAX_ZIP = 40e6, MAX_ENTPACKT = 30e6, ERLAUBT = new Set(['server', 'web', 'package.json']), TAG = 24 * 36e5;
const VERFAHREN = 'Dashinger-Update';

export function Aktualisierung({ daten, wurzel, version, speicher, Fehler, melden, neustarten }) {
  const datei = path.join(daten, 'update.json'), bereit = path.join(daten, 'bereit'), sicherungen = path.join(daten, 'sicherungen');
  const eigene = path.resolve(wurzel).startsWith(path.resolve(ordner(daten)) + path.sep), starter = process.env.DASHINGER_STARTER === '1';
  let stand = { geprueft: 0, gefunden: null, fehler: '' }, laeuft = false;
  try { stand = { ...stand, ...JSON.parse(fs.readFileSync(datei, 'utf8')) }; } catch { /* noch nie gesucht */ }
  if (stand.gefunden && vergleich(stand.gefunden.version, version) <= 0) stand.gefunden = null;
  const merken = () => { try { fs.writeFileSync(datei, JSON.stringify(stand)); } catch (e) { console.error('update.json: ' + e.message); } };
  const mitPasswort = () => { if (!speicher.daten.passwort) throw new Fehler(403, 'Updates gibt es nur mit Passwort. Wer Code einspielt, kommt an den Zugangstoken. Bitte unter „Passwort“ eines setzen.'); };
  const bereitVersion = () => { try { const v = fs.readdirSync(bereit).find((n) => SEMVER.test(n)); return v && versionVon(path.join(bereit, v)) === v ? v : null; } catch { return null; } };
  const kurz = () => ({ verfuegbar: stand.gefunden?.version ?? null, bereit: bereitVersion(), geprueft: stand.geprueft, starter });

  // ---------- GitHub ----------
  async function holen(url, { token, accept, max = 2e6 }) {
    const ziel = new URL(url), basis = new URL(GITHUB);
    if (ziel.origin !== basis.origin) throw new Fehler(502, 'Das Release zeigt auf eine fremde Adresse.');
    let aktuell = url, auth = true;
    for (let hop = 0; hop < 5; hop++) {
      let r;
      try { r = await fetch(aktuell, { redirect: 'manual', signal: AbortSignal.timeout(60000), headers: { Accept: accept, 'User-Agent': VERFAHREN, 'X-GitHub-Api-Version': '2022-11-28', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) } }); } catch { throw new Fehler(502, 'GitHub ist nicht erreichbar.'); }
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { aktuell = new URL(r.headers.get('location'), aktuell).href; auth = false; continue; }
      if (r.status === 401) throw new Fehler(502, 'GitHub lehnt den Token ab.');
      if (r.status === 404) throw new Fehler(502, 'Repo oder Release nicht gefunden. Bei privaten Repos braucht es einen Token mit Lesezugriff.');
      if (r.status === 403 || r.status === 429) throw new Fehler(502, 'GitHub verweigert die Anfrage (Zugriff oder Limit). Später noch einmal versuchen.');
      if (!r.ok) throw new Fehler(502, `GitHub antwortet mit ${r.status}.`);
      if (Number(r.headers.get('content-length')) > max) throw new Fehler(413, 'Die Datei ist zu groß.');
      const teile = []; let n = 0;
      try { for await (const t of r.body) { n += t.length; if (n > max) { throw new Fehler(413, 'Die Datei ist zu groß.'); } teile.push(t); } } catch (e) { if (e instanceof Fehler) throw e; throw new Fehler(502, 'Die Übertragung von GitHub ist abgebrochen.'); }
      return Buffer.concat(teile);
    }
    throw new Fehler(502, 'Zu viele Weiterleitungen bei GitHub.');
  }
  const einstellung = () => { const u = speicher.daten.update; if (!REPO.test(u.repo || '')) throw new Fehler(400, 'Unter „Update“ fehlt das GitHub-Repo, zum Beispiel name/Dashinger.'); return u; };

  async function suchen(still = false) {
    if (laeuft) throw new Fehler(409, 'Es läuft gerade ein Update.');
    mitPasswort();
    const u = einstellung();
    try {
      const roh = await holen(`${GITHUB}/repos/${u.repo}/releases/latest`, { token: u.token, accept: 'application/vnd.github+json' });
      let r; try { r = JSON.parse(roh.toString()); } catch { throw new Fehler(502, 'Unerwartete Antwort von GitHub.'); }
      const v = String(r.tag_name || '').replace(/^v/i, '');
      if (!SEMVER.test(v)) throw new Fehler(502, `Das neueste Release („${String(r.tag_name).slice(0, 30)}“) hat keine Versionsnummer wie 0.3.1.`);
      let gefunden = null;
      if (vergleich(v, version) > 0) {
        const asset = (r.assets || []).find((a) => /\.zip$/i.test(a?.name || '') && typeof a.url === 'string'), adresse = asset ? asset.url : r.zipball_url;
        if (typeof adresse !== 'string') throw new Fehler(502, 'Das Release enthält keine Zip-Datei.');
        gefunden = { version: v, name: String(r.name || '').slice(0, 80), notizen: String(r.body || '').slice(0, 2000), adresse, asset: Boolean(asset) };
      }
      stand = { geprueft: Date.now(), fehler: '', gefunden };
    } catch (e) { stand = { ...stand, geprueft: Date.now(), fehler: e.message }; merken(); melden({ update: kurz() }); if (still) return; throw e; }
    merken(); melden({ update: kurz() });
  }

  // ---------- Zip prüfen und auspacken ----------
  function auspacken(buf, ziel) {
    let eintraege;
    try { eintraege = zipLesen(buf, { maxGroesse: MAX_ENTPACKT }); } catch (e) { if (e instanceof ZipFehler) throw new Fehler(400, e.message); throw e; }
    const liste = [];
    for (const e of eintraege) { if (/(^|\/)(__MACOSX|\.DS_Store)(\/|$)/.test(e.name)) continue; const teile = sauber(e.name); if (!teile) { throw new Fehler(400, `Die Zip-Datei enthält einen unzulässigen Pfad: ${e.name.slice(0, 60)}`); } liste.push({ e, teile }); }
    // GitHub packt alles in einen Ordner. Dann beginnt der Inhalt eine Ebene tiefer.
    const dateien = liste.filter((x) => !x.e.ordner), tief = !dateien.some((x) => x.teile.length === 1 && x.teile[0] === 'package.json');
    if (tief && !(dateien.length && dateien.every((x) => x.teile.length > 1 && x.teile[0] === dateien[0].teile[0]))) throw new Fehler(400, 'Das ist keine Zip-Datei von Dashinger (package.json fehlt).');
    let gesamt = 0; fs.rmSync(ziel, { recursive: true, force: true }); fs.mkdirSync(ziel, { recursive: true });
    try {
      for (const { e, teile } of dateien) {
        const rel = tief ? teile.slice(1) : teile;
        if (!ERLAUBT.has(rel[0])) continue;
        gesamt += e.groesse; if (gesamt > MAX_ENTPACKT) throw new Fehler(400, 'Die Zip-Datei ist ausgepackt zu groß.');
        const voll = path.join(ziel, ...rel);
        if (!voll.startsWith(ziel + path.sep)) throw new Fehler(400, 'Die Zip-Datei enthält einen Pfad nach außen.');
        let inhalt; try { inhalt = e.entpacken(); } catch (x) { if (x instanceof ZipFehler) throw new Fehler(400, x.message); throw x; }
        fs.mkdirSync(path.dirname(voll), { recursive: true }); fs.writeFileSync(voll, inhalt);
      }
      let pkg; try { pkg = JSON.parse(fs.readFileSync(path.join(ziel, 'package.json'), 'utf8')); } catch { throw new Fehler(400, 'Das ist keine Zip-Datei von Dashinger (package.json fehlt).'); }
      if (pkg?.name !== 'dashinger') throw new Fehler(400, 'Das ist keine Zip-Datei von Dashinger.');
      if (!SEMVER.test(pkg.version || '')) throw new Fehler(400, 'Die Version in der Zip-Datei ist unlesbar.');
      for (const pflicht of ['server/haupt.js', 'server/zip.js', 'server/versionen.js', 'web/index.html', 'web/js/app.js', 'web/js/raster.js']) if (!fs.existsSync(path.join(ziel, pflicht))) throw new Fehler(400, `Die Zip-Datei ist unvollständig (${pflicht} fehlt).`);
      if (vergleich(pkg.version, version) <= 0) throw new Fehler(400, `Version ${pkg.version} ist nicht neuer als die laufende ${version}.`);
      return pkg.version;
    } catch (e) { fs.rmSync(ziel, { recursive: true, force: true }); throw e; }
  }
  const stagen = (buf) => {
    fs.rmSync(bereit, { recursive: true, force: true }); fs.mkdirSync(bereit, { recursive: true });
    const tmp = path.join(bereit, '.neu'), v = auspacken(buf, tmp);
    fs.renameSync(tmp, path.join(bereit, v)); return v;
  };

  // ---------- Installieren ----------
  function sichern() {
    const quelle = speicher.datei; if (!fs.existsSync(quelle)) return;
    fs.mkdirSync(sicherungen, { recursive: true, mode: 0o700 });
    const zeit = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
    fs.writeFileSync(path.join(sicherungen, `dashinger-${version}-${zeit}.json`), fs.readFileSync(quelle), { mode: 0o600 });
    for (const alt of fs.readdirSync(sicherungen).filter((n) => n.startsWith('dashinger-')).sort().reverse().slice(5)) fs.rmSync(path.join(sicherungen, alt), { force: true });
  }
  function einsetzen(v) {
    if (!starter) throw new Fehler(409, 'Dashinger läuft ohne Starter. Updates gehen nur im Container oder mit „npm start“.');
    const quelle = path.join(bereit, v);
    if (versionVon(quelle) !== v) throw new Fehler(409, 'Die vorbereitete Version ist weg. Bitte noch einmal suchen oder hochladen.');
    sichern();
    const ziel = path.join(ordner(daten), v); fs.mkdirSync(ordner(daten), { recursive: true });
    fs.rmSync(ziel, { recursive: true, force: true }); fs.renameSync(quelle, ziel); fs.rmSync(bereit, { recursive: true, force: true });
    const vorher = eigene ? version : null;
    aktivSchreiben(daten, { version: v, vorher, fehler: null, bestaetigt: false });
    for (const n of fs.readdirSync(ordner(daten))) if (n !== v && n !== vorher) fs.rmSync(path.join(ordner(daten), n), { recursive: true, force: true });
    stand.gefunden = null; merken();
    neustarten();
  }
  const sperren = async (fn) => { if (laeuft) throw new Fehler(409, 'Es läuft gerade ein Update.'); mitPasswort(); laeuft = true; try { return await fn(); } finally { laeuft = false; } };

  return {
    kurz,
    status: () => {
      const a = aktivLesen(daten), u = speicher.daten.update;
      return { ...kurz(), version, passwort: Boolean(speicher.daten.passwort), repo: u.repo, token: Boolean(u.token), gefunden: stand.gefunden && { version: stand.gefunden.version, name: stand.gefunden.name, notizen: stand.gefunden.notizen }, fehler: stand.fehler,
        zurueck: eigene ? (a.vorher ?? 'mitgeliefert') : null, misslungen: a.fehler && vergleich(a.fehler.version, version) !== 0 ? a.fehler : null };
    },
    einstellen: ({ repo, token }) => {
      mitPasswort();
      if (typeof repo !== 'string' || !REPO.test(repo.trim())) throw new Fehler(400, 'Das Repo muss so aussehen: name/Dashinger.');
      const t = typeof token === 'string' ? token.trim() : '', alt = speicher.daten.update;
      if (t.length > 400 || /\s/.test(t)) throw new Fehler(400, 'Der Token sieht nicht richtig aus.');
      speicher.aendern({ update: { repo: repo.trim(), token: token === null ? '' : t || alt.token } });
      stand = { ...stand, gefunden: null, fehler: '', geprueft: 0 }; merken();
    },
    suchen: () => suchen(false),
    installieren: () => sperren(async () => {
      const g = stand.gefunden; if (!g) throw new Fehler(409, 'Es ist keine neue Version gefunden worden. Bitte erst suchen.');
      const u = einstellung(), buf = await holen(g.adresse, { token: u.token, accept: g.asset ? 'application/octet-stream' : 'application/vnd.github+json', max: MAX_ZIP });
      const v = stagen(buf); einsetzen(v); return { version: v };
    }),
    hochladen: (buf) => sperren(async () => ({ version: stagen(buf) })),
    bereitInstallieren: () => sperren(async () => { const v = bereitVersion(); if (!v) throw new Fehler(409, 'Es ist nichts vorbereitet. Bitte die Zip-Datei hochladen.'); einsetzen(v); return { version: v }; }),
    verwerfen: () => { fs.rmSync(bereit, { recursive: true, force: true }); },
    zurueck: () => sperren(async () => {
      if (!starter) throw new Fehler(409, 'Dashinger läuft ohne Starter.');
      if (!eigene) throw new Fehler(409, 'Es läuft die mitgelieferte Version, davor gibt es keine.');
      const a = aktivLesen(daten);
      if (a.vorher && versionVon(path.join(ordner(daten), a.vorher)) !== a.vorher) throw new Fehler(409, 'Die vorherige Version ist nicht mehr da. Es geht nur zur mitgelieferten.');
      sichern(); aktivSchreiben(daten, { version: a.vorher, vorher: null, fehler: null, bestaetigt: true }); neustarten();
      return { version: a.vorher ?? 'mitgeliefert' };
    }),
    taeglich: () => {
      const pruefen = () => { if (speicher.daten.passwort && REPO.test(speicher.daten.update.repo || '') && Date.now() - stand.geprueft > TAG && !laeuft) suchen(true).catch(() => {}); };
      setTimeout(pruefen, 120000).unref(); setInterval(pruefen, 36e5).unref();
    }
  };
}
