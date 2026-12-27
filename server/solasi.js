// SOLASI wird über Home Assistant gelesen und geschaltet, ohne eigene Verbindung.
export const HAUPT = 'sensor.solasi', LEBEN = 'sensor.solasi_heartbeat';
export const SCHALTER = { regelung: 'switch.solasi_regelung', notaus: 'switch.solasi_not_aus' };
export const IDS = new Set([HAUPT, LEBEN, ...Object.values(SCHALTER)]);
const STILL = 180000; // Das Lebenszeichen kommt alle 30 s.

const zahl = (w) => (typeof w === 'number' && Number.isFinite(w) ? w : null);
const text = (w, max = 80) => (typeof w === 'string' ? w.slice(0, max) : '');
const liste = (w) => (Array.isArray(w) ? w : []);
const tot = (z) => !z || z.state === 'unavailable' || z.state === 'unknown';

// sensor.solasi bleibt nach einem Ausfall mit alten Werten stehen. Ob SOLASI läuft, sagt nur das Lebenszeichen.
export function lebt(zustaende, jetzt = Date.now()) {
  if (tot(zustaende.get(HAUPT))) return false;
  const l = zustaende.get(LEBEN);
  if (!l) return true;
  const t = Date.parse(l.state);
  return Number.isFinite(t) && jetzt - t < STILL;
}

export function lesen(zustaende, jetzt = Date.now()) {
  const z = zustaende.get(HAUPT);
  if (!z) return null;
  const a = z.attributes || {}, leer = new Set(liste(a.empty_units)), gesperrt = new Set(liste(a.locks));
  const schalter = (id) => { const s = zustaende.get(id); return tot(s) ? null : s.state === 'on'; };
  const p = a.phases?.enabled ? a.phases.phases : null, h = a.today;
  return {
    lebt: lebt(zustaende, jetzt), zustand: text(z.state, 40), betrieb: text(a.mode, 20), modus: text(a.mode_name, 40), grund: text(a.stop_reason, 200), zaehler: a.meter_ok !== false,
    solar: zahl(a.pv_w), haus: zahl(a.house_w), netz: zahl(a.grid_w), ueberschuss: zahl(a.surplus_w), soc: zahl(a.avg_soc),
    speicher: liste(a.units).slice(0, 12).map((u) => ({
      name: text(u?.name, 40) || 'Speicher', soc: u?.soc >= 0 ? zahl(u.soc) : null, kwh: zahl(u?.kwh), gross: zahl(u?.cap), watt: zahl(u?.bat),
      lage: u?.paused ? 'pause' : !(u?.soc >= 0) ? 'weg' : u.dis_lock || gesperrt.has(u.name) ? 'gesperrt' : leer.has(u.name) ? 'leer' : ''
    })),
    heute: h ? { solar: zahl(h.pv), haus: zahl(h.house), netz: zahl(h.imp), autarkie: zahl(h.autarky) } : null,
    phasen: p ? ['L1', 'L2', 'L3'].map((n) => ({ name: n, watt: zahl(p[n]?.w) })) : null,
    schalter: { regelung: schalter(SCHALTER.regelung), notaus: schalter(SCHALTER.notaus) }
  };
}

export function verlauf(zustaende) {
  const v = zustaende.get(HAUPT)?.attributes?.trend, t = liste(v?.t);
  const reihe = (r) => t.map((_, i) => zahl(liste(r)[i]));
  return { t, solar: reihe(v?.pv), haus: reihe(v?.house), speicher: reihe(v?.bat) };
}
