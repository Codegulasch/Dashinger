// Musik und Medien: jeder media_player aus Home Assistant, egal von welchem Hersteller. Angeboten wird nur, was der Player kann.
import crypto from 'node:crypto';

const KANN = { pause: 1, spulen: 2, laut: 4, stumm: 8, zurueck: 16, weiter: 32, an: 128, aus: 256, starten: 512, schritt: 1024, quelle: 2048, stopp: 4096, spielen: 16384, zufall: 32768, stoebern: 131072, wiederholen: 262144, gruppe: 524288, suchen: 4194304 };
const ALEXA = ['alexa_devices', 'alexa_media'];
const ANBIETER = { spotify: ['SPOTIFY', ' auf Spotify'], amazon: ['AMAZON_MUSIC', ' auf Amazon Music'], tunein: ['TUNEIN', ' auf TuneIn'], standard: [null, ''] };
const WIEDERHOLEN = ['off', 'all', 'one'];
const marke = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 16);
const zahl = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);
const wort = (t) => (typeof t === 'string' ? t.slice(0, 200) : '');
export const kann = (z) => { const f = Number(z?.attributes?.supported_features) || 0; return Object.keys(KANN).filter((k) => f & KANN[k]); };

export function Medien({ ha, heim, config, melden, Fehler, warte = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let register = new Map(), register_fuer = null, alt = '', uhr = null;
  // Bilder aus der Mediathek: der Browser bekommt nur eine Marke, die Adresse bleibt auf dem Server.
  const bilder = new Map();
  const merken = (url) => { if (!url) return ''; const k = marke(url); bilder.delete(k); bilder.set(k, url); if (bilder.size > 1500) bilder.delete(bilder.keys().next().value); return k; };

  const alle = () => [...ha.zustaende.keys()].filter((id) => id.startsWith('media_player.') && !register.get(id)?.versteckt);
  const art = (id) => { const p = register.get(id)?.plattform; return p === 'spotify' ? 'spotify' : ALEXA.includes(p) ? 'alexa' : ''; };
  const sprecher = () => [...ha.zustaende.keys()].find((id) => id.startsWith('tts.'));
  const kannAnsagen = (id, f) => { const r = register.get(id); return r?.plattform === 'alexa_media' || (r?.plattform === 'alexa_devices' ? Boolean(r.ansage) : r?.plattform !== 'spotify' && f.includes('starten') && Boolean(sprecher())); };
  function einer(id) {
    const z = ha.zustaende.get(id), a = z.attributes || {}, f = kann(z), da = !['unavailable', 'unknown'].includes(z.state);
    return {
      id, name: config().namen[id] || wort(a.friendly_name) || id, art: art(id), z: z.state, da, kann: f,
      titel: wort(a.media_title), wer: wort(a.media_artist || a.media_series_title || a.media_channel || a.app_name), album: wort(a.media_album_name),
      bild: a.entity_picture ? marke(a.entity_picture) : '', laut: zahl(a.volume_level) == null ? null : Math.round(a.volume_level * 100), stumm: a.is_volume_muted === true,
      quelle: wort(a.source), quellen: Array.isArray(a.source_list) ? a.source_list.filter((q) => typeof q === 'string').slice(0, 40) : [],
      dauer: zahl(a.media_duration), pos: zahl(a.media_position), um: Date.parse(a.media_position_updated_at) || null,
      zufall: a.shuffle === true, wiederholen: WIEDERHOLEN.includes(a.repeat) ? a.repeat : 'off', gruppe: Array.isArray(a.group_members) ? a.group_members.filter((x) => x !== id && ha.zustaende.has(x)) : [],
      ansage: da && kannAnsagen(id, f)
    };
  }
  const lesen = () => alle().map(einer).sort((a, b) => a.name.localeCompare(b.name, 'de'));

  // Wer gehört zu welcher Integration? Steht im Register, gefragt wird nur, wenn sich die Player ändern.
  async function nachsehen() {
    uhr = null;
    const wer = [...ha.zustaende.keys()].filter((id) => id.startsWith('media_player.')).sort().join();
    if (ha.verbunden && wer !== register_fuer) {
      register_fuer = wer;
      try {
        const l = wer ? await ha.senden({ type: 'config/entity_registry/list' }) : [];
        const ansagen = new Map(l.filter((e) => e.platform === 'alexa_devices' && e.entity_id.startsWith('notify.') && !e.disabled_by && /announce$/.test(e.unique_id || e.entity_id)).map((e) => [e.device_id, e.entity_id]));
        register = new Map(l.filter((e) => e.entity_id.startsWith('media_player.')).map((e) => [e.entity_id, { plattform: e.platform, geraet: e.device_id, versteckt: Boolean(e.hidden_by), ansage: ansagen.get(e.device_id) }]));
      } catch (e) { register_fuer = null; console.error('Medien: ' + e.message); }
    }
    const stand = lesen(), a = JSON.stringify(stand);
    if (a !== alt) { alt = a; melden({ medien: stand }); }
  }
  const planen = () => { uhr ??= setTimeout(nachsehen, 250); };

  const holen = (id) => { if (!alle().includes(id) || config().medien.aus.includes(id)) throw new Fehler(403, 'Dieses Gerät gibt es hier nicht.'); const p = einer(id); if (!p.da) throw new Fehler(502, `${p.name} ist gerade nicht erreichbar.`); return p; };
  const braucht = (p, was) => { if (!p.kann.includes(was)) throw new Fehler(409, `Das kann ${p.name} gerade nicht.`); };
  const text = (t, max, was) => { if (typeof t !== 'string' || !t.trim() || t.length > max) throw new Fehler(400, `${was} fehlt oder ist zu lang.`); return t.trim(); };
  const los = async (fn) => { try { await fn(); return { ok: true }; } catch (e) { throw e instanceof Fehler ? e : new Fehler(502, e.message); } };
  const mp = (dienst, id, daten) => ha.dienst('media_player', dienst, id, daten);
  const frei = (domain, service, service_data) => ha.senden({ type: 'call_service', domain, service, service_data }, 20000);

  const TUN = {
    spielen: ['spielen', 'media_play'], pause: ['pause', 'media_pause'], stopp: ['stopp', 'media_stop'], weiter: ['weiter', 'media_next_track'], zurueck: ['zurueck', 'media_previous_track'], an: ['an', 'turn_on'], aus: ['aus', 'turn_off'],
    laut: ['laut', 'volume_set', (w) => typeof w === 'number' && w >= 0 && w <= 100 && { volume_level: Math.round(w) / 100 }],
    stumm: ['stumm', 'volume_mute', (w) => typeof w === 'boolean' && { is_volume_muted: w }],
    spulen: ['spulen', 'media_seek', (w) => typeof w === 'number' && w >= 0 && w < 1e6 && { seek_position: w }],
    zufall: ['zufall', 'shuffle_set', (w) => typeof w === 'boolean' && { shuffle: w }],
    wiederholen: ['wiederholen', 'repeat_set', (w) => WIEDERHOLEN.includes(w) && { repeat: w }],
    quelle: ['quelle', 'select_source', (w, p) => p.quellen.includes(w) && { source: w }],
    gruppe: ['gruppe', 'join', (w) => Array.isArray(w) && w.length > 0 && w.length < 30 && w.every((x) => kann(ha.zustaende.get(x)).includes('gruppe')) && { group_members: w }],
    allein: ['gruppe', 'unjoin']
  };
  // Spotify kann erst starten, wenn ein Gerät gewählt ist. Danach dauert es einen Moment, bis Home Assistant das merkt.
  async function bereit(p, quelle) {
    if (quelle && quelle !== p.quelle) {
      if (!p.quellen.includes(quelle)) throw new Fehler(409, `${p.name} findet „${quelle}“ gerade nicht. Weck das Gerät kurz auf und versuch es noch einmal.`);
      await mp('select_source', p.id, { source: quelle });
    }
    for (let i = 0; i < 12 && !kann(ha.zustaende.get(p.id)).includes('starten'); i++) await warte(400);
    if (!kann(ha.zustaende.get(p.id)).includes('starten')) throw new Fehler(409, p.art === 'spotify' ? 'Wähle zuerst ein Gerät für Spotify.' : `Auf ${p.name} lässt sich gerade nichts starten.`);
  }
  async function wuenschen(p, wunsch, anbieter) {
    const [kennung, zusatz] = ANBIETER[anbieter] || ANBIETER.standard, geraet = register.get(p.id);
    const sagen = () => (geraet.plattform === 'alexa_devices' ? frei('alexa_devices', 'send_text_command', { device_id: geraet.geraet, text_command: `Spiele ${wunsch}${zusatz}` }) : mp('play_media', p.id, { media_content_type: 'custom', media_content_id: `Spiele ${wunsch}${zusatz}` }));
    if (!kennung || !p.kann.includes('starten')) return sagen();
    // Kennt Amazon den Dienst unter diesem Namen nicht, hilft der gesprochene Satz.
    try { return await mp('play_media', p.id, { media_content_type: kennung, media_content_id: wunsch }); } catch (e) { if (/provider|anbieter/i.test(e.message)) return sagen(); throw e; }
  }
  const eintrag = (x) => ({ titel: wort(x.title), klasse: wort(x.media_class), typ: wort(x.media_content_type), inhalt: String(x.media_content_id ?? '').slice(0, 2000), start: x.can_play === true, auf: x.can_expand === true, bild: merken(x.thumbnail) });

  return {
    lesen, planen, nachsehen,
    getrennt() { register_fuer = null; },
    tun: ({ id, tun, wert }) => {
      const p = holen(id), t = Object.hasOwn(TUN, String(tun)) && TUN[tun]; if (!t) throw new Fehler(400, 'Unbekannter Befehl.');
      braucht(p, t[0]);
      const daten = t[2] ? t[2](wert, p) : {}; if (!daten) throw new Fehler(400, 'Dieser Wert geht hier nicht.');
      return los(() => mp(t[1], id, daten));
    },
    starten: ({ id, typ, inhalt, quelle, wunsch, anbieter }) => {
      const p = holen(id);
      if (wunsch != null) { if (p.art !== 'alexa') throw new Fehler(400, 'Musikwünsche gehen nur mit Alexa.'); const w = text(wunsch, 200, 'Der Wunsch'); return los(() => wuenschen(p, w, String(anbieter))); }
      const t = text(typ, 200, 'Die Art'), i = text(inhalt, 2000, 'Der Inhalt');
      return los(async () => { await bereit(p, quelle && text(quelle, 200, 'Das Gerät')); await mp('play_media', id, { media_content_type: t, media_content_id: i }); });
    },
    async stoebern(url) {
      const p = holen(url.searchParams.get('id')), typ = url.searchParams.get('typ'), inhalt = url.searchParams.get('inhalt'), q = url.searchParams.get('suche');
      try {
        if (q) { braucht(p, 'suchen'); const r = await ha.senden({ type: 'media_player/search_media', entity_id: p.id, search_query: text(q, 200, 'Der Suchtext'), ...(typ && inhalt != null ? { media_content_type: typ, media_content_id: inhalt } : {}) }, 20000); return { titel: '', liste: (r.result || []).slice(0, 300).map(eintrag) }; }
        braucht(p, 'stoebern');
        const r = await ha.senden({ type: 'media_player/browse_media', entity_id: p.id, ...(typ && inhalt != null ? { media_content_type: typ, media_content_id: inhalt } : {}) }, 20000);
        return { ...eintrag(r), liste: (r.children || []).slice(0, 500).map(eintrag) };
      } catch (e) { throw e instanceof Fehler ? e : new Fehler(502, q && /not supported/i.test(e.message) ? 'An dieser Stelle geht die Suche nicht. Öffne zuerst einen Ordner.' : e.message); }
    },
    ansagen: ({ ziele, text: t }) => {
      const satz = text(t, 500, 'Der Text'); if (!Array.isArray(ziele) || !ziele.length || ziele.length > 30) throw new Fehler(400, 'Wähle mindestens ein Gerät.');
      const p = [...new Set(ziele)].map(holen); for (const x of p) if (!x.ansage) throw new Fehler(409, `${x.name} kann keine Durchsagen.`);
      return los(async () => {
        const nach = Object.groupBy(p, (x) => { const pl = register.get(x.id)?.plattform; return ALEXA.includes(pl) ? pl : 'tts'; }), auf = [];
        if (nach.alexa_devices) auf.push(ha.dienst('notify', 'send_message', nach.alexa_devices.map((x) => register.get(x.id).ansage), { message: satz }));
        if (nach.alexa_media) auf.push(frei('notify', 'alexa_media', { message: satz, target: nach.alexa_media.map((x) => x.id), data: { type: 'announce', method: 'all' } }));
        if (nach.tts) auf.push(ha.dienst('tts', 'speak', sprecher(), { media_player_entity_id: nach.tts.map((x) => x.id), message: satz }));
        const r = (await Promise.allSettled(auf)).find((x) => x.status === 'rejected'); if (r) throw r.reason;
      });
    },
    // Cover und Vorschaubilder laufen über Dashinger. Der Token geht nur an Home Assistant selbst.
    async bild(url, antwort) {
      const k = url.searchParams.get('k'), id = url.searchParams.get('id'), ziel = k ? bilder.get(k) : alle().includes(id) ? ha.zustaende.get(id)?.attributes?.entity_picture : null;
      if (!ziel) throw new Fehler(404, 'Kein Bild.');
      let r, daten; const basis = heim().url.replace(/\/+$/, ''), eigen = ziel.startsWith('/');
      if (!eigen && !/^https?:\/\//.test(ziel)) throw new Fehler(404, 'Kein Bild.');
      try { r = await fetch(eigen ? basis + ziel : ziel, { headers: eigen ? { Authorization: `Bearer ${heim().token}` } : {}, redirect: eigen ? 'error' : 'follow', signal: AbortSignal.timeout(10000) }); if (r.ok && Number(r.headers.get('content-length') || 0) < 6e6) daten = Buffer.from(await r.arrayBuffer()); } catch { throw new Fehler(502, 'Das Bild ist nicht erreichbar.'); }
      const typ = (r.headers.get('content-type') || '').split(';')[0].replace('image/jpg', 'image/jpeg');
      if (!daten || daten.length > 6e6 || !/^image\/(jpeg|png|webp|gif|avif)$/.test(typ)) throw new Fehler(502, 'Das Bild ist nicht lesbar.');
      antwort.writeHead(200, { 'Content-Type': typ, 'Content-Length': daten.length, 'Cache-Control': 'private, max-age=86400' }); antwort.end(daten);
    }
  };
}
