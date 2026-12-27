// Bilder vom Grundriss mit L-Form, offenem Fenster, Licht und Heizung: Handy, Nacht, PC.
export default async ({ ha, ruf, js, groesse, zu, bild, warte }) => {
  const c = (await ruf('alles')).config, r = c.haus.flatMap((g) => g.raeume), h = [{ ...c.haus[0], raeume: r }];
  Object.assign(r[0], { b: 10, h: 12, fenster: ['binary_sensor.fenster_wohnzimmer'] });
  Object.assign(r[1], { x: 10, b: 8, h: 8 }); Object.assign(r[2], { x: 18, b: 6, h: 8, schalter: ['switch.shelly_flur'] });
  Object.assign(r[3], { y: 12, b: 10, h: 8, fenster: ['binary_sensor.fenster_wohnzimmer'] });
  Object.assign(r[4], { x: 10, y: 12, b: 4, h: 8 }); Object.assign(r[5], { x: 14, y: 12, b: 10, h: 8 });
  r[1].anbauten = [{ x: 14, y: 8, b: 4, h: 4 }];
  await ruf('config', 'PUT', { stand: c.stand, haus: h }); ha.setz('switch.shelly_flur', 'on');
  await groesse('handy'); await zu('#raeume/wohnzimmer'); await warte(700); await bild('g1-handy');
  await groesse('pc'); await warte(500); await bild('g2-pc');
  const c2 = (await ruf('alles')).config; await ruf('config', 'PUT', { stand: c2.stand, darstellung: 'dunkel' }); await groesse('handy'); await warte(700); await bild('g3-nacht');
  await zu('#raeume/kueche/bearbeiten'); await warte(400); await bild('g4-bearbeiten');
};
