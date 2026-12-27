// Terrarium aus dem Add-on Terrarion (app/engine.py, card_state): ein Sensor mit allen Details als Attribute.
// Befehle gehen als Ereignis „terrarion_command“ an Home Assistant, dafür braucht der Token Administratorrechte.
export const SENSOR = 'sensor.terrarion_status';
export const MODI = ['auto', 'on', 'off'];

const text = (w, max = 80) => (w == null ? '' : String(w).slice(0, max));
const zahl = (w) => (w == null || w === '' || !Number.isFinite(Number(w)) ? null : Number(w));
const reihe = (w) => (Array.isArray(w) ? w.slice(0, 500) : []).map((p) => [zahl(p?.[0]), zahl(p?.[1])]).filter((p) => p[0] != null && p[1] != null);
const uhr = (w) => (/^\d{1,2}:\d\d$/.test(w) ? w : null);

export function lesen(z) {
  const a = z?.attributes;
  if (!a || !Array.isArray(a.lamps) || ['unavailable', 'unknown'].includes(z.state)) return null;
  const t = a.temps || {};
  return {
    name: text(a.name, 40) || 'Terrarium', stand: zahl(a.now), tagAb: zahl(a.day_start), zustand: text(z.state, 12), phase: text(a.phase?.name, 16),
    sonne: zahl(t.sun), sonneOk: t.sun_state === 'ok', kuehl: zahl(t.cool), feuchte: zahl(t.hum), grenze: zahl(t.cut_temp), hoechst: zahl(t.max_today),
    lampen: a.lamps.slice(0, 8).filter((l) => typeof l?.id === 'string').map((l) => ({
      id: text(l.id, 40), name: text(l.name, 40) || 'Lampe', art: text(l.kind, 8), an: typeof l.actual === 'boolean' ? l.actual : null,
      modus: MODI.includes(l.mode) ? l.mode : 'auto', handBis: uhr(l.manual_until), quelle: text(l.source, 16), kuehltBis: uhr(l.cooldown_until),
      von: uhr(l.window?.[0]), bis: uhr(l.window?.[1]), naechste: text(l.next, 80)
    })),
    alarme: (Array.isArray(a.alerts) ? a.alerts : []).slice(0, 6).map((x) => ({ stufe: text(x?.level, 6), text: text(x?.message, 200) })),
    hinweise: (Array.isArray(a.hints) ? a.hints : []).slice(0, 6).map((x) => text(x, 160)),
    winterIn: zahl(a.winter?.days_until), verlauf: reihe(a.today), vorhersage: reihe(a.prediction)
  };
}
