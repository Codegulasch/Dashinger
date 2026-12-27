// Schlägt aus den Bereichen und Etagen von Home Assistant einen Grundriss vor.
import { klingtDraussen, AUSSENBEREICH } from '../web/js/stockwerke.js';
import { ARTEN } from './speicher.js';
import { lage, SPALTEN } from '../web/js/raster.js';

const FENSTER = ['window', 'door', 'opening', 'garage_door'];
const art = (id, a) => {
  const b = id.split('.')[0];
  if (b === 'light') return 'licht';
  if (b === 'switch') return 'schalter';
  if (b === 'climate') return 'heizung';
  if (b === 'media_player') return 'medien';
  if (b === 'binary_sensor' && FENSTER.includes(a.device_class)) return 'fenster';
  if (b === 'sensor' && a.device_class === 'temperature') return 'temperatur';
  if (b === 'sensor' && a.device_class === 'humidity') return 'feuchte';
  return null;
};
export function grundriss({ bereiche, etagen, geraete, eintraege, zustaende }) {
  const vomGeraet = new Map(geraete.map((g) => [g.id, g.area_id]));
  const inhalt = new Map(bereiche.map((b) => [b.area_id, Object.fromEntries(Object.keys(ARTEN).map((k) => [k, []]))]));
  for (const e of eintraege) {
    if (e.disabled_by || e.hidden_by || e.entity_category) continue;
    const z = zustaende.get(e.entity_id), raum = inhalt.get(e.area_id || vomGeraet.get(e.device_id));
    const k = z && raum && art(e.entity_id, z.attributes || {});
    if (k && raum[k].length < 20) raum[k].push(e.entity_id);
  }
  const vergeben = new Set();
  const kennung = (s) => { const basis = String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'raum'; let id = basis, n = 2; while (vergeben.has(id)) id = `${basis}-${n++}`; vergeben.add(id); return id; };
  const stufen = [...etagen].sort((a, b) => (b.level ?? 0) - (a.level ?? 0)).slice(0, 6);
  const ohne = bereiche.filter((b) => !stufen.some((e) => e.floor_id === b.floor_id));
  // Garten, Terrasse und Co. ohne Etage gehören nach draußen.
  const gruppen = [...stufen.map((e) => ({ id: e.floor_id, name: e.name, aussen: klingtDraussen(e.name), liste: bereiche.filter((b) => b.floor_id === e.floor_id) })),
    { id: 'zuhause', name: stufen.length ? 'Weitere' : 'Zuhause', liste: ohne.filter((b) => !klingtDraussen(b.name)) },
    { id: 'aussenbereich', name: AUSSENBEREICH, aussen: true, liste: ohne.filter((b) => klingtDraussen(b.name)) }];
  return gruppen.filter((g) => g.liste.length).map((g) => ({
    id: kennung('g-' + g.id), name: String(g.name).trim().slice(0, 24) || 'Geschoss', ...(g.aussen && { aussen: true }), spalten: SPALTEN,
    raeume: g.liste.slice(0, 30).map((b, i) => ({ id: kennung(b.area_id), name: String(b.name).trim().slice(0, 30) || 'Raum', ...lage(i), anbauten: [], ...inhalt.get(b.area_id) }))
  }));
}

export async function vorschlag(ha) {
  const liste = (type) => ha.senden({ type });
  const [bereiche, geraete, eintraege] = await Promise.all(['config/area_registry/list', 'config/device_registry/list', 'config/entity_registry/list'].map(liste));
  // Ältere Versionen von Home Assistant kennen keine Etagen.
  const etagen = await liste('config/floor_registry/list').catch(() => []);
  return { haus: grundriss({ bereiche, etagen, geraete, eintraege, zustaende: ha.zustaende }) };
}
