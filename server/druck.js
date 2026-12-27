import { gunzipSync } from 'node:zlib';
// Drucker aus PrintDock: Entitäten mit dem Attribut „printdock“ (PrintDock: lib/homeassistant.js, cardData).
// Befehle gehen per mqtt.publish an das cmd_topic des Druckers.
export const BEFEHLE = ['pause', 'resume', 'cancel', 'plate_clear', 'light_on', 'light_off'];

const text = (w, max = 80) => (w == null ? '' : String(w).slice(0, max));
const zahl = (w) => (w == null || w === '' || !Number.isFinite(Number(w)) ? null : Number(w));
const farbe = (w) => { const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(w || '')); return m ? '#' + m[1] : ''; };
export const istDrucker = (z) => typeof z?.attributes?.printdock === 'string' && typeof z.attributes.cmd_topic === 'string';
// Nur das eigene cmd-Topic des Druckers, sonst ließe sich über ein Attribut beliebig etwas senden.
export const topicOk = (topic, id) => /^[A-Za-z0-9_-]+$/.test(id) && !/[#+]/.test(topic) && topic.endsWith(`/printer/${id}/cmd`);

export function finden(zustaende) {
  const aus = new Map();
  for (const [entity, z] of zustaende) if (istDrucker(z) && !aus.has(z.attributes.printdock)) aus.set(z.attributes.printdock, { entity, z });
  return aus;
}

export function lesen(zustaende, kameras = new Map(), modelle = new Map()) {
  return [...finden(zustaende)].map(([id, { entity, z }]) => {
    const a = z.attributes, lebt = !['unavailable', 'unknown'].includes(z.state);
    return {
      id: text(id, 60), entity, name: text(a.printer_name, 40) || 'Drucker', modell: text(a.model, 40),
      zustand: !lebt || a.online === false ? 'offline' : text(a.printer_state ?? a.state, 20),
      raeumen: lebt && a.needs_clear === true, fortschritt: zahl(a.progress), restMin: zahl(a.remaining_min), fertigUm: a.finish_at ? text(a.finish_at, 40) : null,
      datei: text(a.file, 120), schicht: zahl(a.layer), schichten: zahl(a.total_layers), meldung: text(a.message, 160),
      temps: (Array.isArray(a.temps) ? a.temps : []).slice(0, 8).map((t) => ({ name: text(t?.label, 24), ist: zahl(t?.current), soll: zahl(t?.target) })),
      filament: (Array.isArray(a.filament) ? a.filament : []).slice(0, 24).map((f) => ({ material: text(f?.material, 24), farbe: farbe(f?.color), menge: text(f?.amount, 16), aktiv: f?.active === true })),
      danach: text(a.next_job, 120), wartend: zahl(a.queued) ?? 0, leistung: zahl(a.power),
      licht: a.can_light ? a.light === true : null, kamera: kameras.has(id), marke: modelle.has(id) && /^[a-z0-9]{6,40}$/.test(a.model_view || '') ? a.model_view : null
    };
  }).sort((x, y) => x.name.localeCompare(y.name, 'de'));
}

// Am Gerät des Druckers hängen zwei Bilder: die Kamera und (ab PrintDock 0.40) das Modell, erkennbar an der festen Kennung.
export function bilderAus(register, drucker) {
  const geraet = new Map(register.map((e) => [e.entity_id, e.device_id])), kameras = new Map(), modelle = new Map();
  for (const [id, { entity }] of drucker) {
    const g = geraet.get(entity), bilder = g ? register.filter((e) => e.device_id === g && e.entity_id.startsWith('image.')) : [], modell = bilder.find((e) => e.unique_id === `printdock_${id}_model_view`), kamera = bilder.find((e) => e !== modell);
    if (kamera) kameras.set(id, kamera.entity_id);
    if (modell) modelle.set(id, modell.entity_id);
  }
  return { kameras, modelle };
}

// Zahlen aus dem SVG holen und streng prüfen: nur Schichten mit Höhe und Wegen aus ganzen Zahlen.
export function modellAus(svg) {
  // Ohne lesbare Bahnen schickt PrintDock das Vorschaubild aus dem Slicer.
  const v = /<metadata id="vorschau">([a-z0-9]{6,40})<\/metadata><image [^>]*href="(data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+)"/.exec(svg); if (v) return { marke: v[1], vorschau: v[2] };
  const m = /<metadata id="bahnen">([A-Za-z0-9+/=]+)<\/metadata>/.exec(svg); if (!m) throw new Error('keine Bahnen');
  const j = JSON.parse(gunzipSync(Buffer.from(m[1], 'base64'), { maxOutputLength: 8e6 }).toString()), n = (w) => { if (!Number.isFinite(w)) throw new Error('keine Zahl'); return w; };
  if (j.v !== 1 || !Array.isArray(j.l) || !j.l.length || j.l.length > 400 || !/^[a-z0-9]{6,40}$/.test(j.marke)) throw new Error('Aufbau');
  const mass = [0, 1, 2].map((i) => { if (!(n(j.mass[i]) > 0 && j.mass[i] < 2000)) throw new Error('Maß'); return j.mass[i]; });
  return { marke: j.marke, mass, farben: (Array.isArray(j.farben) ? j.farben : []).slice(0, 32).map((f) => farbe(f)), l: j.l.map((s) => ({ z: n(s.z), v: s.v ? 1 : 0, w: s.w.map((w) => { if (w.length < 5 || w.length % 2 === 0) throw new Error('Weg'); return w.map(n); }) })) };
}
