// Eigene Kacheln: was sich mit einem Gerät aus Home Assistant tun lässt, je nach Art. Nur zugeordnete Geräte, nur diese Befehle.
export const SCHALTBAR = ['light', 'switch', 'input_boolean', 'fan', 'siren', 'humidifier', 'automation', 'remote'];
const TUN = {
  cover: { auf: 'open_cover', zu: 'close_cover', stopp: 'stop_cover', stelle: ['set_cover_position', 'position', 0, 100] },
  valve: { auf: 'open_valve', zu: 'close_valve', stopp: 'stop_valve' },
  lock: { auf: 'unlock', zu: 'lock' },
  scene: { los: 'turn_on' }, script: { los: 'turn_on' }, button: { los: 'press' }, input_button: { los: 'press' },
  vacuum: { los: 'start', pause: 'pause', heim: 'return_to_base' }, lawn_mower: { los: 'start_mowing', pause: 'pause', heim: 'dock' },
  number: { wert: ['set_value', 'value'] }, input_number: { wert: ['set_value', 'value'] },
  select: { wahl: 'select_option' }, input_select: { wahl: 'select_option' }
};
// Gibt [Bereich, Dienst, Daten] zurück oder null, wenn das nicht geht.
export function befehl(z, tun, wert) {
  const b = z.entity_id.split('.')[0], t = Object.hasOwn(TUN, b) && Object.hasOwn(TUN[b], String(tun)) && TUN[b][tun], a = z.attributes || {};
  if (!t) return null;
  if (tun === 'wahl') return Array.isArray(a.options) && a.options.includes(wert) ? [b, t, { option: wert }] : null;
  if (Array.isArray(t)) { const [dienst, feld, min = a.min ?? -Infinity, max = a.max ?? Infinity] = t; return typeof wert === 'number' && Number.isFinite(wert) && wert >= min && wert <= max ? [b, dienst, { [feld]: wert }] : null; }
  return [b, t, {}];
}
