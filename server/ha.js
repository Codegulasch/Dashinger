// Eine einzige WebSocket-Verbindung zu Home Assistant, die sich selbst wieder aufbaut.
import { EventEmitter } from 'node:events';

export function wsAdresse(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Die Adresse muss mit http:// oder https:// beginnen.');
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  // Innerhalb von Home Assistant reicht der Supervisor die Verbindung unter /core/websocket durch.
  u.pathname = u.pathname.replace(/\/+$/, '') + (u.hostname === 'supervisor' ? '/websocket' : '/api/websocket');
  u.search = ''; u.hash = '';
  return u.href;
}

// Kommt keine Verbindung zustande, nennt der WebSocket keinen Grund. Eine Datei ohne Anmeldung verrät, ob die Adresse gesperrt ist.
// Nie /api/ ohne Token abfragen: das zählt in Home Assistant als Fehlversuch und führt selbst zur Sperre.
async function absage(url, sonst) {
  try {
    const r = await fetch(url.replace(/\/+$/, '') + '/manifest.json', { redirect: 'manual', signal: AbortSignal.timeout(5000) }), text = r.status === 403 ? (await r.text()).slice(0, 200) : '';
    if (r.status !== 403) { await r.body?.cancel(); return sonst; }
    return /^403: Forbidden/.test(text.trim()) ? 'Home Assistant sperrt die Adresse dieses Servers. Den Eintrag in ip_bans.yaml löschen und Home Assistant neu starten.'
      : 'Der Zugriff auf Home Assistant wird abgelehnt (403). Bitte ip_bans.yaml und die Regeln der Domain prüfen.';
  } catch { return sonst; }
}

export class HomeAssistant extends EventEmitter {
  zustaende = new Map();
  verbunden = false;
  fehler = '';
  ort = null;
  #ws = null; #nr = 0; #offen = new Map(); #versuch = 0; #uhr = null; #puls = null; #gewollt = false; #zugang = null;

  starten(url, token) {
    this.stoppen();
    this.#zugang = { url, token };
    this.#gewollt = true;
    this.#versuch = 0;
    this.#verbinden();
  }

  stoppen() {
    this.#gewollt = false;
    clearTimeout(this.#uhr);
    this.#trennen();
  }

  #trennen() {
    clearInterval(this.#puls);
    const ws = this.#ws;
    this.#ws = null;
    if (ws) { try { ws.close(); } catch { /* schon zu */ } }
    for (const { nein, uhr } of this.#offen.values()) { clearTimeout(uhr); nein(new Error('Verbindung zu Home Assistant getrennt.')); }
    this.#offen.clear();
    if (this.verbunden) { this.verbunden = false; this.emit('verbindung'); }
  }

  #neuVersuchen(grund) {
    this.fehler = grund;
    this.#trennen();
    this.emit('verbindung');
    if (!this.#gewollt) return;
    const warten = Math.min(30000, 1000 * 2 ** this.#versuch++);
    clearTimeout(this.#uhr);
    this.#uhr = setTimeout(() => this.#verbinden(), warten);
  }

  #verbinden() {
    let ws;
    try { ws = new WebSocket(wsAdresse(this.#zugang.url)); } catch (e) { this.#neuVersuchen(e.message); return; }
    this.#ws = ws;
    const zuLange = setTimeout(() => { if (this.#ws === ws && !this.verbunden) this.#neuVersuchen('Home Assistant antwortet nicht.'); }, 15000);
    ws.onmessage = (m) => {
      if (this.#ws !== ws) return;
      let n; try { n = JSON.parse(m.data); } catch { return; }
      if (n.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: this.#zugang.token }));
      else if (n.type === 'auth_invalid') {
        // Ein falscher Token wird nicht von allein richtig. Weiter anklopfen würde HA die Adresse sperren lassen.
        clearTimeout(zuLange);
        this.#gewollt = false;
        this.fehler = 'Home Assistant lehnt den Token ab.';
        this.#trennen();
        this.emit('verbindung');
      } else if (n.type === 'auth_ok') this.#bereit(ws).then(() => clearTimeout(zuLange), (e) => { clearTimeout(zuLange); if (this.#ws === ws) this.#neuVersuchen(e.message); });
      else if (n.type === 'event') this.#ereignis(n.event);
      else if (this.#offen.has(n.id)) {
        const { ja, nein, uhr } = this.#offen.get(n.id);
        this.#offen.delete(n.id); clearTimeout(uhr);
        if (n.type === 'pong' || n.success) ja(n.result); else nein(new Error(n.error?.message || 'Home Assistant meldet einen Fehler.'));
      }
    };
    ws.onclose = async () => {
      clearTimeout(zuLange); if (this.#ws !== ws) return;
      const sonst = 'Home Assistant ist nicht erreichbar.', grund = this.verbunden ? sonst : await absage(this.#zugang.url, sonst);
      if (this.#ws === ws) this.#neuVersuchen(grund);
    };
    ws.onerror = () => { /* onclose folgt */ };
  }

  async #bereit(ws) {
    await this.senden({ type: 'subscribe_events', event_type: 'state_changed' });
    const [alle, konfig] = await Promise.all([this.senden({ type: 'get_states' }), this.senden({ type: 'get_config' })]);
    if (this.#ws !== ws) return;
    this.zustaende = new Map(alle.map((z) => [z.entity_id, z]));
    this.ort = { breite: konfig.latitude, laenge: konfig.longitude };
    this.verbunden = true; this.fehler = ''; this.#versuch = 0;
    this.#puls = setInterval(() => this.senden({ type: 'ping' }, 10000).catch(() => { if (this.#ws === ws) this.#neuVersuchen('Home Assistant antwortet nicht mehr.'); }), 30000);
    this.emit('verbindung');
  }

  #ereignis(e) {
    if (e?.event_type !== 'state_changed') return;
    const { entity_id: id, new_state: neu } = e.data;
    if (neu) this.zustaende.set(id, neu); else this.zustaende.delete(id);
    this.emit('zustand', id);
  }

  senden(nachricht, frist = 15000) {
    const ws = this.#ws;
    if (!ws || ws.readyState !== 1) return Promise.reject(new Error('Keine Verbindung zu Home Assistant.'));
    const id = ++this.#nr;
    return new Promise((ja, nein) => {
      const uhr = setTimeout(() => { this.#offen.delete(id); nein(new Error('Home Assistant hat nicht rechtzeitig geantwortet.')); }, frist);
      this.#offen.set(id, { ja, nein, uhr });
      ws.send(JSON.stringify({ ...nachricht, id }));
    });
  }

  dienst(bereich, dienst, entity_id, daten = {}) {
    return this.senden({ type: 'call_service', domain: bereich, service: dienst, service_data: daten, target: { entity_id } });
  }

  // Einmalige Probe vor dem Speichern: stimmen Adresse und Token?
  static proben(url, token, frist = 10000) {
    return new Promise((ja, nein) => {
      let ws; try { ws = new WebSocket(wsAdresse(url)); } catch (e) { nein(new Error(e.code === 'ERR_INVALID_URL' ? 'Das ist keine gültige Adresse.' : e.message)); return; }
      const ende = (fn, wert) => { clearTimeout(uhr); ws.onclose = null; try { ws.close(); } catch { /* egal */ } fn(wert); };
      const uhr = setTimeout(() => ende(nein, new Error('Unter dieser Adresse antwortet kein Home Assistant.')), frist);
      ws.onerror = () => {};
      ws.onclose = async () => { clearTimeout(uhr); ende(nein, new Error(await absage(url, 'Unter dieser Adresse antwortet kein Home Assistant.'))); };
      ws.onmessage = (m) => {
        let n; try { n = JSON.parse(m.data); } catch { return; }
        if (n.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
        if (n.type === 'auth_ok') ende(ja, n.ha_version);
        if (n.type === 'auth_invalid') ende(nein, new Error('Home Assistant lehnt den Token ab.'));
      };
    });
  }
}
