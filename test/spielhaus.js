// Nachgestelltes Home Assistant für Tests und zum Ausprobieren ohne echtes Haus.
import { WebSocketServer } from 'ws';
import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { medien, REGISTER } from './spielmedien.js';
// Eine gerippte Vase, so wie PrintDock sie aus den Druckbahnen liest
export const modellSvg = (marke) => {
  const l = Array.from({ length: 90 }, (_, i) => { const q = i / 89, r = 260 + 110 * Math.sin(q * 2.9 + 0.5), weg = (rr) => { const w = [0]; let px = 0, py = 0; for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2, R = rr + (k % 4 < 2 ? 8 : -8), X = Math.round(400 + R * Math.cos(a)), Y = Math.round(400 + R * Math.sin(a)); w.push(X - px, Y - py); px = X; py = Y; } return w; }; return { z: (i + 1) * 1.2, v: 1, w: i < 3 ? [weg(r)] : [weg(r), weg(r - 22)] }; });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><metadata id="bahnen">${gzipSync(JSON.stringify({ v: 1, marke, mass: [80, 80, 108], farben: [], l })).toString('base64')}</metadata></svg>`;
};
export const TOKEN = 'spielhaus';
export function spielhaus(port = 0) {
  const z = new Map(), rufe = [], kunden = new Set(); let ausfall = false;
  const setz = (id, state, attributes = {}) => { const alt = z.get(id); z.set(id, { entity_id: id, state: String(state), attributes: { ...alt?.attributes, ...attributes } }); for (const k of kunden) if (k.abo && !stumm) k.ws.send(JSON.stringify({ id: k.abo, type: 'event', event: { event_type: 'state_changed', data: { entity_id: id, new_state: z.get(id) } } })); };
  let stumm = false;
  const licht = (id, n, an, b) => setz('light.' + id, an ? 'on' : 'off', { friendly_name: n, supported_color_modes: ['brightness'], brightness: an ? Math.round(b * 2.55) : null });
  licht('wohnzimmer', 'Wohnzimmer Decke', true, 70); licht('kueche', 'Küche', true, 100); licht('kind', 'Kind Lampe', true, 40); licht('bad', 'Bad oben', false, 0);
  setz('light.stehlampe', 'off', { friendly_name: 'Wohnzimmer Stehlampe', supported_color_modes: ['onoff'] });
  setz('switch.shelly_buero', 'off', { friendly_name: 'Shelly Büro' }); setz('switch.shelly_flur', 'off', { friendly_name: 'Shelly Toilette' }); setz('switch.fernseher', 'on', { friendly_name: 'Fernseher' }); setz('switch.nicht_zugeordnet', 'on', { friendly_name: 'Gefriertruhe' });
  const heiz = (id, n, ist, soll, akt) => setz('climate.' + id, akt === 'off' ? 'off' : 'heat', { friendly_name: n, current_temperature: ist, temperature: soll, min_temp: 5, max_temp: 25, target_temp_step: 0.5, hvac_modes: ['off', 'heat', 'auto'], hvac_action: akt });
  heiz('wohnzimmer', 'Wohnzimmer Heizung', 21.5, 21.5, 'idle'); heiz('buero', 'Büro Heizung', 18.9, 20, 'heating'); heiz('kueche', 'Küche Heizung', 20.8, 20, 'idle'); heiz('schlafzimmer', 'Schlafzimmer Heizung', 18.2, 18, 'idle'); heiz('kind', 'Kind Heizung', 21, 21, 'idle'); heiz('bad', 'Bad oben Heizung', 22.4, 22, 'idle'); heiz('gast', 'Gast Heizung', 20.5, 21, 'off');
  setz('binary_sensor.fenster_buero', 'on', { friendly_name: 'Büro Fenster', device_class: 'window' }); setz('binary_sensor.fenster_wohnzimmer', 'off', { friendly_name: 'Wohnzimmer Fenster', device_class: 'window' });
  setz('sensor.wohnzimmer_feuchte', 46, { friendly_name: 'Wohnzimmer Feuchte', device_class: 'humidity', unit_of_measurement: '%' });
  setz('sensor.solar', 3.042, { friendly_name: 'Solarleistung', device_class: 'power', unit_of_measurement: 'kW' }); setz('sensor.haus', 912, { friendly_name: 'Hausverbrauch', device_class: 'power', unit_of_measurement: 'W' }); setz('sensor.netz', 4, { friendly_name: 'Netzleistung', device_class: 'power', unit_of_measurement: 'W' });
  setz('sensor.dach_soc', 71, { friendly_name: 'Dach Ladestand', device_class: 'battery', unit_of_measurement: '%' }); setz('sensor.garage_soc', 64, { friendly_name: 'Garage Ladestand', device_class: 'battery', unit_of_measurement: '%' });
  setz('weather.forecast_home', 'snowy', { friendly_name: 'Forecast Home', temperature: -2.4, temperature_unit: '°C', cloud_coverage: 96.1 });
  setz('calendar.abfall', 'off', { friendly_name: 'Abfallkalender' }); setz('sensor.abfall_bio', 'in 2 Tagen', { friendly_name: 'Abfall Bio', days: 2 });
  setz('sensor.muell', 'Gelber Sack morgen', { friendly_name: 'Nächste Abholung' });
  // SOLASI, wie es Version 2.12 in Home Assistant anlegt
  const solasi = (teil = {}) => {
    const jetzt = Math.floor(Date.now() / 1000), t = Array.from({ length: 288 }, (_, i) => jetzt - (287 - i) * 300), std = (x) => { const d = new Date(x * 1000); return d.getHours() + d.getMinutes() / 60; };
    const sonne = (h) => (h > 8 && h < 16.5 ? Math.round(3100 * Math.sin(Math.PI * (h - 8) / 8.5) ** 1.3) : 0), last = (h) => Math.round(420 + 160 * Math.sin(h * 2.1) + (h > 17 && h < 21 ? 700 : 0) + (h > 6.5 && h < 7.5 ? 900 : 0));
    setz('sensor.solasi', 'Laden', { friendly_name: 'SOLASI', mode: 'live', enabled: true, dry_run: false, pv_w: 3042, house_w: 912, grid_w: 4, battery_w: -2134, surplus_w: 2130, avg_soc: 68.7, kwh: 10.3, cap_kwh: 15, meter_ok: true, stop_reason: '', mode_name: 'Ausgewogen', mode_icon: '⚖️', empty_units: [], locks: [],
      units: [{ name: 'DACH', soc: 71, bat: -1420, pv: 2100, cap: 10, kwh: 7.1, paused: false, dis_lock: false }, { name: 'GARAGE', soc: 64, bat: -714, pv: 942, cap: 5, kwh: 3.2, paused: false, dis_lock: false }],
      today: { pv: 9.4, house: 7.2, imp: 0.6, autarky: 0.917 }, phases: { enabled: true, phases: { L1: { w: 112, v: 231, a: 0.5 }, L2: { w: -86, v: 230, a: 0.4 }, L3: { w: -22, v: 232, a: 0.1 } } },
      trend: { t, pv: t.map((x) => sonne(std(x))), house: t.map((x) => last(std(x))), bat: t.map((x) => Math.max(0, last(std(x)) - sonne(std(x)))) }, ...teil });
  };
  const leben = () => setz('sensor.solasi_heartbeat', new Date().toISOString(), { friendly_name: 'SOLASI Lebenszeichen' });
  solasi(); leben(); const puls = setInterval(leben, 30000); puls.unref();
  setz('switch.solasi_regelung', 'on', { friendly_name: 'SOLASI Regelung' }); setz('switch.solasi_not_aus', 'off', { friendly_name: 'SOLASI Not-Aus' });
  // Zähler, wie sie im Energie-Dashboard stehen
  for (const [id, name, wert] of [['netzbezug', 'Netzbezug', 13863.166], ['solarertrag', 'Solarertrag', 2210.4], ['speicher_laden', 'Speicher geladen', 812], ['speicher_entladen', 'Speicher entladen', 741]]) setz('sensor.' + id, wert, { friendly_name: name, device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing' });
  setz('sensor.wasser_haus', 571.392, { friendly_name: 'Wasserzähler Haus', device_class: 'water', unit_of_measurement: 'm³', state_class: 'total_increasing' });
  setz('sensor.wasser_garten', 55.808, { friendly_name: 'Wasserzähler Garten', device_class: 'water', unit_of_measurement: 'm³', state_class: 'total_increasing' });
  // Menge je Stunde des Tages, für jeden Tag gleich bis auf eine Schwankung
  const PROFIL = { netzbezug: (h) => 0.33 + (h > 17 && h < 21 ? 0.6 : 0) + (h > 6 && h < 8 ? 0.4 : 0) - (h > 10 && h < 15 ? 0.15 : 0), solarertrag: (h) => (h > 8 && h < 16 ? 0.33 * Math.sin(Math.PI * (h - 8) / 8) : 0), speicher_laden: (h) => (h > 10 && h < 14 ? 0.12 : 0), speicher_entladen: (h) => (h === 17 ? 0.3 : 0), wasser_haus: (h) => [6, 0, 0, 0, 0, 4, 28, 41, 22, 12, 18, 9, 26, 14, 8, 6, 11, 19, 34, 29, 16, 24, 13, 4][h], wasser_garten: () => 0 };
  const statistik = ({ start_time, period, statistic_ids }) => {
    const aus = {}, ab = Date.parse(start_time);
    for (const id of statistic_ids) {
      const f = PROFIL[id.split('.')[1]]; if (!f) continue;
      const summe = new Map(), schritt = period === '5minute' ? 3e5 : 36e5;
      for (let t = ab; t < Date.now() - schritt; t += schritt) { const d = new Date(t), schluessel = period === '5minute' ? t : period === 'day' ? new Date(t).setHours(0, 0, 0, 0) : new Date(d.getFullYear(), d.getMonth(), 1).getTime(), je = period === '5minute' ? 1 / 12 : 1, w = f(d.getHours()) * je * (1 + 0.2 * Math.sin(Math.floor(t / 864e5) * 1.7)); summe.set(schluessel, (summe.get(schluessel) || 0) + w); }
      aus[id] = [...summe].map(([start, change]) => ({ start, end: start, change }));
    }
    return aus;
  };
  // PrintDock, wie es seine Drucker in Home Assistant anlegt
  const drucker = (id, name, teil = {}) => setz(`sensor.${id}_status`, teil.state_text || 'Druckt', {
    printdock: id, printer_name: name, model: 'Test', printer_state: 'printing', online: true, needs_clear: false, progress: 48, remaining_min: 240, finish_at: new Date(Date.now() + 144e5).toISOString(),
    file: 'Lampenfuss.gcode.3mf', layer: 210, total_layers: 441, temps: [{ label: 'Düse', current: 220, target: 220 }, { label: 'Bett', current: 60, target: 60 }],
    filament: [{ material: 'PLA', color: '#2550B8', amount: '412 g', active: true }], model_view: 'a1b2c3d4e5f60718', next_job: 'Kopfhoererhalter.gcode', queued: 1, power: 148, can_light: true, light: false, cmd_topic: `printdock/printer/${id}/cmd`, ...teil });
  drucker('u1', 'U1');
  drucker('x2d', 'X2D', { state_text: 'Fertig', printer_state: 'finished', needs_clear: true, model_view: null, progress: 100, remaining_min: 0, finish_at: null, can_light: false, filament: [{ material: 'PETG', color: '#EDE8DC', amount: '630 g', active: true }] });
  // Terrarion, wie es seinen Zustand in Home Assistant schreibt
  const tagAb = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000), jetzt = Math.floor(Date.now() / 1000);
  const lampe = (id, name, kind, bis) => ({ id, name, kind, actual: true, desired: true, mode: 'auto', manual_until: null, source: 'plan', cooldown_until: null, window: ['00:00', bis], next: 'aus um ' + bis, why: '' });
  const punkte = (von, bis, f) => Array.from({ length: Math.floor((bis - von) * 4) + 1 }, (_, i) => [tagAb + Math.round((von + i / 4) * 3600), f(von + i / 4)]);
  const temp = (h) => Math.round((h < 8.2 ? 20 : h < 17.7 ? 20 + 20 * (1 - Math.exp(-(h - 8.2) / 1.5)) : 20 + 20 * Math.exp(-(h - 17.7) / 1.1)) * 10) / 10;
  const terra = { name: 'Gecko', version: '0.7.0', now: jetzt, day_start: tagAb, phase: { name: 'normal' }, temps: { sun: 39.4, sun_state: 'ok', cool: 27.1, cool_state: 'ok', hum: 34, cut_temp: 42, hard_max: 48, max_today: 41.2 },
    lamps: [lampe('uvb', 'UVB-Birne', 'bulb', '17:10'), lampe('spot35', 'Spot 35 W', 'mh', '17:40'), lampe('spot50', 'Spot 50 W', 'mh', '16:30')], alerts: [], hints: ['Wiegen fällig: Gecko'], winter: { days_until: 21 }, today: punkte(6, 12.5, temp), prediction: punkte(12.5, 22, temp) };
  setz('sensor.terrarion_status', 'ok', terra);
  const bild = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const spiel = medien(setz, z);
  const srv = http.createServer((a, b) => {
    if (/^\/api\/(media_player_proxy|camera_proxy|bild)\//.test(a.url) && a.headers.authorization === 'Bearer ' + TOKEN) { b.writeHead(200, { 'Content-Type': 'image/png' }); return b.end(bild); }
    if (a.url === '/api/image_proxy/image.u1_kamera' && a.headers.authorization === 'Bearer ' + TOKEN) { b.writeHead(200, { 'Content-Type': 'image/png' }); return b.end(bild); }
    if (a.url === '/api/image_proxy/image.u1_modell' && a.headers.authorization === 'Bearer ' + TOKEN) { b.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return b.end(modellSvg('a1b2c3d4e5f60718')); }
    b.writeHead(401); return b.end();
  });
  const wss = new WebSocketServer({ server: srv });
  wss.on('connection', (ws) => {
    if (ausfall) return ws.terminate();
    const k = { ws, abo: 0, ok: false }; kunden.add(k); ws.on('close', () => kunden.delete(k));
    ws.send(JSON.stringify({ type: 'auth_required', ha_version: '2026.12.3' }));
    ws.on('message', (m) => {
      const n = JSON.parse(m), gut = (result = null) => ws.send(JSON.stringify({ id: n.id, type: 'result', success: true, result }));
      if (n.type === 'auth') { k.ok = n.access_token === TOKEN; ws.send(JSON.stringify(k.ok ? { type: 'auth_ok', ha_version: '2026.12.3' } : { type: 'auth_invalid', message: 'nein' })); if (!k.ok) ws.close(); return; }
      if (!k.ok) return ws.close();
      if (n.type === 'ping') return ws.send(JSON.stringify({ id: n.id, type: 'pong' }));
      if (n.type === 'subscribe_events') { k.abo = n.id; return gut(); }
      if (n.type === 'get_states') return gut([...z.values()]);
      if (n.type === 'get_config') return gut({ latitude: 50.5, longitude: 9.0, time_zone: 'Europe/Berlin' });
      if (n.type === 'history/history_during_period') { rufe.push(n); if (n.entity_ids[0].startsWith('weather.')) { const t = Date.now() / 1000; return gut({ [n.entity_ids[0]]: [{ s: 'cloudy', lu: t - 2e5 }, { s: 'rainy', lu: t - 6e4 }, { s: 'snowy', lu: t - 3600 }] }); } const von = Date.parse(n.start_time) / 1000, bis = Date.parse(n.end_time) / 1000, r = {}; for (const id of n.entity_ids) { r[id] = []; for (let t = von; t < bis; t += 600) { const s = (t - von) / 3600, sonne = s > 8.3 && s < 16.4 ? Math.sin(Math.PI * (s - 8.3) / 8.1) : 0; r[id].push({ s: String(id === 'sensor.solar' ? (3 * sonne).toFixed(2) : id === 'sensor.haus' ? 600 : id === 'sensor.netz' ? 3 : 40), lu: t }); } } return gut(r); }
      if (n.type === 'energy/get_prefs') return gut({ energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.netzbezug' }], flow_to: [] }, { type: 'solar', stat_energy_from: 'sensor.solarertrag' }, { type: 'battery', stat_energy_from: 'sensor.speicher_entladen', stat_energy_to: 'sensor.speicher_laden' }, { type: 'water', stat_energy_from: 'sensor.wasser_haus' }, { type: 'water', stat_energy_from: 'sensor.wasser_garten' }] });
      if (n.type === 'recorder/statistics_during_period') { rufe.push(n); return gut(statistik(n)); }
      if (n.type === 'auth/current_user') return gut({ is_admin: true });
      if (n.type === 'fire_event') {
        rufe.push(n); gut({});
        const d = n.event_data;
        setTimeout(() => {
          terra.lamps = terra.lamps.map((l) => (d.action === 'all_auto' || d.lamp === l.id ? { ...l, mode: d.action === 'all_auto' ? 'auto' : d.mode, actual: d.action === 'all_auto' || d.mode !== 'off', manual_until: d.action === 'all_auto' || d.mode === 'auto' ? null : '17:40' } : l));
          setz('sensor.terrarion_status', 'ok', terra);
        }, 60); return undefined;
      }
      if (n.type === 'config/entity_registry/list') return gut([...REGISTER, { entity_id: 'sensor.u1_status', device_id: 'g1' }, { entity_id: 'image.u1_modell', device_id: 'g1', unique_id: 'printdock_u1_model_view' }, { entity_id: 'image.u1_kamera', device_id: 'g1', unique_id: 'printdock_u1_camera' }, { entity_id: 'sensor.x2d_status', device_id: 'g2' }, ...[['wohnzimmer', ['light.wohnzimmer', 'light.stehlampe', 'climate.wohnzimmer', 'sensor.wohnzimmer_feuchte', 'binary_sensor.fenster_wohnzimmer', 'switch.fernseher']], ['kueche', ['light.kueche', 'climate.kueche']], ['buero', ['switch.shelly_buero', 'climate.buero', 'binary_sensor.fenster_buero']], ['schlafzimmer', ['climate.schlafzimmer']], ['kinderzimmer', ['light.kind', 'climate.kind']]].flatMap(([area_id, ids]) => ids.map((entity_id) => ({ entity_id, area_id })))]);
      if (n.type === 'config/area_registry/list') return gut([['wohnzimmer', 'Wohnzimmer', 'eg'], ['kueche', 'Küche', 'eg'], ['buero', 'Büro', 'eg'], ['schlafzimmer', 'Schlafzimmer', 'og'], ['kinderzimmer', 'Kinderzimmer', 'og'], ['keller', 'Keller', null]].map(([area_id, name, floor_id]) => ({ area_id, name, floor_id })));
      if (n.type === 'config/device_registry/list') return gut([]);
      if (n.type === 'config/floor_registry/list') return gut([{ floor_id: 'eg', name: 'Erdgeschoss', level: 0 }, { floor_id: 'og', name: 'Obergeschoss', level: 1 }]);
      if (n.type.startsWith('media_player/')) { rufe.push(n); return gut(spiel.nachricht(n)); }
      if (n.type === 'call_service' && (['notify', 'alexa_devices', 'tts'].includes(n.domain) || (n.domain === 'media_player' && n.service_data.media_content_type === 'SPOTIFY'))) { rufe.push(n); if (n.domain === 'media_player') return ws.send(JSON.stringify({ id: n.id, type: 'result', success: false, error: { message: 'SPOTIFY is not available as a music provider' } })); return gut({}); }
      if (n.type === 'call_service' && /^(media_player|cover|lock|scene|script|input_number|input_select|vacuum)$/.test(n.domain)) { rufe.push(n); gut({}); setTimeout(() => spiel.dienst(n), 60); return undefined; }
      if (n.type === 'call_service' && n.domain === 'mqtt') {
        rufe.push(n); gut({});
        const { topic, payload } = n.service_data, id = topic.split('/')[2], sensor = `sensor.${id}_status`;
        setTimeout(() => {
          if (payload === 'pause' || payload === 'resume') setz(sensor, payload === 'pause' ? 'Pause' : 'Druckt', { printer_state: payload === 'pause' ? 'paused' : 'printing' });
          if (payload === 'cancel') setz(sensor, 'Abgebrochen', { printer_state: 'cancelled', needs_clear: true });
          if (payload === 'plate_clear') setz(sensor, 'Bereit', { printer_state: 'idle', needs_clear: false, file: null, progress: 0 });
          if (payload.startsWith('light_')) setz(sensor, z.get(sensor).state, { light: payload === 'light_on' });
        }, 60); return undefined;
      }
      if (n.type === 'energy/solar_forecast') { rufe.push(n); const ab = new Date().setHours(0, 0, 0, 0), wh_hours = {}; for (let d = 0; d < 3; d++) for (let h = 8; h < 17; h++) wh_hours[new Date(ab + (d * 24 + h) * 36e5).toISOString()] = Math.round([2200, 3100, 900][d] * Math.sin(Math.PI * (h - 7.5) / 9.5)); return gut({ eintrag: { wh_hours } }); }
      if (n.type === 'call_service' && n.service === 'get_forecasts') {
        rufe.push(n); const ab = new Date().setHours(0, 0, 0, 0), std = Math.floor(Date.now() / 36e5) * 36e5;
        const forecast = n.service_data.type === 'daily' ? ['snowy', 'partlycloudy', 'sunny', 'rainy'].map((condition, i) => ({ datetime: new Date(ab + (i * 24 + 12) * 36e5).toISOString(), condition, temperature: [-1, 1, 3, 6][i], templow: [-4, -6, -3, 1][i] })) : Array.from({ length: 30 }, (_, i) => ({ datetime: new Date(std + (i + 1) * 36e5).toISOString(), condition: i < 3 ? 'snowy' : 'partlycloudy', temperature: -2 + i / 10, cloud_coverage: i < 3 ? 95 : 40 }));
        return gut({ response: { [n.target.entity_id]: { forecast } } });
      }
      if (n.type === 'get_services') return gut({ notify: { notify: {}, mobile_app_handy: {}, send_message: {} } });
      if (n.type === 'call_service' && n.service === 'get_events' && [].concat(n.target.entity_id).includes('calendar.familie')) {
        rufe.push(n); const bei = (d, h) => new Date(new Date().setHours(0, 0, 0, 0) + d * 864e5 + h * 36e5).toISOString();
        const events = [{ start: bei(0, 23), end: bei(0, 23.9), summary: 'Elternabend', location: 'Schule' }, { start: bei(1, 9), end: bei(1, 10), summary: 'Zahnarzt' }, { start: bei(3, 19), end: bei(3, 22), summary: 'Spieleabend' }];
        return ws.send(JSON.stringify({ id: n.id, type: 'result', success: true, result: { response: { 'calendar.familie': { events } } } }));
      }
      if (n.type === 'call_service' && n.service === 'get_events') {
        rufe.push(n); const tag = (d) => { const x = new Date(Date.now() + d * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
        const events = [{ start: tag(1), end: tag(2), summary: 'Gelber Sack' }, { start: tag(1), end: tag(2), summary: 'Bio' }, { start: tag(3), end: tag(4), summary: 'Restmüll' }, { start: tag(9), end: tag(10), summary: 'Papiertonne' }, { start: tag(11), end: tag(12), summary: 'Sperrmüll' }, { start: tag(40), end: tag(41), summary: 'Zu spät' }];
        return ws.send(JSON.stringify({ id: n.id, type: 'result', success: true, result: { response: Object.fromEntries([].concat(n.target.entity_id).map((id) => [id, { events }])) } }));
      }
      if (n.type === 'call_service') {
        rufe.push(n); const ids = [].concat(n.target.entity_id), d = n.service_data; gut({});
        setTimeout(() => { for (const id of ids) {
          if (n.service === 'turn_on') setz(id, 'on', id.startsWith('light.') && z.get(id).attributes.supported_color_modes[0] === 'brightness' ? { brightness: Math.round((d.brightness_pct ?? 80) * 2.55) } : {});
          if (n.service === 'turn_off') setz(id, 'off', id.startsWith('light.') ? { brightness: null } : {});
          if (id === 'switch.solasi_not_aus' || id === 'switch.solasi_regelung') { const halt = z.get('switch.solasi_not_aus').state === 'on', an = z.get('switch.solasi_regelung').state === 'on'; setz('sensor.solasi', halt ? 'Gestoppt' : an ? 'Laden' : 'Beobachten', { mode: halt ? 'stopped' : an ? 'live' : 'observe', stop_reason: halt ? 'Über Home Assistant gestoppt' : '' }); }
          if (n.service === 'set_temperature') setz(id, z.get(id).state, { temperature: d.temperature });
          if (n.service === 'set_hvac_mode') setz(id, d.hvac_mode, { hvac_action: 'idle' });
        } }, 60); return undefined;
      }
      ws.send(JSON.stringify({ id: n.id, type: 'result', success: false, error: { message: 'Unbekannt: ' + n.type } }));
    });
  });
  return new Promise((ja) => srv.listen(port, '127.0.0.1', () => ja({ url: `http://127.0.0.1:${srv.address().port}`, z, rufe, setz, solasi, stille: () => clearInterval(puls), ausfallen: (a) => { ausfall = a; if (a) for (const k of kunden) k.ws.terminate(); }, drucker, zu: () => { for (const k of kunden) k.ws.terminate(); wss.close(); srv.close(); srv.closeAllConnections(); } })));
}
if (process.argv[1] === new URL(import.meta.url).pathname) console.log('Spielhaus:', (await spielhaus(8124)).url, 'Token:', TOKEN);
