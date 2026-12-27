// Zeichnet Drucker und Modell auf ein Canvas. Das Modell besteht aus den Außenkonturen der echten Druckbahnen:
// modell = { mass: [x, y, z] in mm, l: [{ z, v, w: [[werkzeug, dx, dy, dx, dy …]] }] }, Punkte in Zehntelmillimetern, je Schritt als Differenz.
const TAU = Math.PI * 2, grenze = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const misch = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((n, i) => Math.round(n + (y[i] - n) * grenze(k)).toString(16).padStart(2, '0')).join(''); };
const ton = (f, k) => (k >= 0 ? misch(f, '#FFFFFF', k) : misch(f, '#05080C', -k));

export function entpacken(m) {
  if (m.fertig) return m;
  const [bx, by] = m.mass;
  m.fertig = m.l.map((s, i) => ({ z: s.z, u: i ? m.l[i - 1].z : 0, voll: s.v, w: s.w.map((r) => { const p = new Float32Array(r.length - 1); let x = 0, y = 0; for (let k = 1; k < r.length; k += 2) { x += r[k]; y += r[k + 1]; p[k - 1] = x / 10 - bx / 2; p[k] = y / 10 - by / 2; } return { t: r[0], p, zu: Math.hypot(p[0] - p.at(-2), p[1] - p.at(-1)) < 1.6 }; }) }));
  return m;
}
// Kennt PrintDock die Datei nicht, steht ein schlichter Rundkörper auf dem Bett.
export const BEISPIEL = { mass: [60, 60, 52], farben: [], l: Array.from({ length: 52 }, (_, i) => { const w = [0]; let px = 0, py = 0; for (let k = 0; k < 40; k++) { const X = Math.round(300 + 300 * Math.cos(k / 40 * TAU)), Y = Math.round(300 + 300 * Math.sin(k / 40 * TAU)); w.push(X - px, Y - py); px = X; py = Y; } return { z: i + 1, v: 1, w: [w] }; }) };

// Blick von schräg oben: x nach rechts, y nach hinten, z nach oben. Rückgabe [x, y, Maßstab].
function blick({ dreh, neig, weit, mitte, k, cx, cy }) {
  const c = Math.cos(dreh), s = Math.sin(dreh), ce = Math.cos(neig), se = Math.sin(neig);
  return (x, y, z) => { x -= mitte[0]; y -= mitte[1]; z -= mitte[2]; const g = x * c + y * s, t = -x * s + y * c, v = weit / (weit + t * ce - z * se); return [cx + g * k * v, cy - (z * ce + t * se) * k * v, v]; };
}
const linie = (g, p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); };
const flaeche = (g, p, f) => { linie(g, p); g.closePath(); g.fillStyle = f; g.fill(); };

// Schichten von unten nach oben: erst die Wände, dann die Deckfläche. Von oben gesehen verdeckt so immer die höhere Schicht die tiefere.
function schichten(g, P, modell, bis, farbe, dreh, licht = 1) {
  // Bei kleiner Darstellung reichen weniger Schichten: höchstens eine je halbem Bildpunkt.
  const alle = entpacken(modell).fertig, hoch = Math.abs(P(0, 0, alle.at(-1).z)[1] - P(0, 0, 0)[1]), jede = Math.max(1, Math.floor(alle.length / Math.max(20, hoch * 2))), l = jede < 2 ? alle : alle.filter((_, i) => i % jede === jede - 1 || i === alle.length - 1).map((s, i, a) => ({ ...s, u: i ? a[i - 1].z : 0 }));
  const n = Math.round(bis * l.length), lx = Math.cos(dreh + 2.3), ly = -Math.sin(dreh + 2.3), bx = Math.sin(dreh), by = -Math.cos(dreh), stufen = new Map();
  const fuer = (f) => { if (!stufen.has(f)) stufen.set(f, Array.from({ length: 24 }, (_, i) => ton(f, (i / 23 * 0.95 - 0.6) * licht))); return stufen.get(f); };
  for (let i = 0; i < n; i++) {
    const s = l[i], oben = i === n - 1;
    for (const w of s.w) {
      const f = farbe(w.t), st = fuer(f), p = w.p, m = p.length / 2, a = [], b = [];
      for (let k = 0; k < m; k++) { a.push(P(p[k * 2], p[k * 2 + 1], s.z)); b.push(P(p[k * 2], p[k * 2 + 1], s.u)); }
      for (let k = 0; k < (w.zu ? m : m - 1); k++) { const j = (k + 1) % m; let nx = p[j * 2 + 1] - p[k * 2 + 1], ny = p[k * 2] - p[j * 2]; const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; if (nx * bx + ny * by < 0) { nx = -nx; ny = -ny; }
        const h = grenze(0.5 + 0.5 * (nx * lx + ny * ly)); g.fillStyle = g.strokeStyle = st[Math.round(h * 23 * (i % 2 ? 1 : 0.95))]; g.lineWidth = 0.5; g.beginPath(); g.moveTo(a[k][0], a[k][1]); g.lineTo(a[j][0], a[j][1]); g.lineTo(b[j][0], b[j][1]); g.lineTo(b[k][0], b[k][1]); g.closePath(); g.fill(); g.stroke(); }
      w.o = a;
    }
    // Deckfläche nur, wo sie zu sehen ist: ganz oben oder wenn sich die Form nach oben ändert.
    const f = farbe(s.w[0].t); g.beginPath(); for (const w of s.w) { if (!w.zu || !s.voll) continue; w.o.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); }
    g.fillStyle = ton(f, (oben ? 0.3 : 0.16) * licht); g.fill('evenodd');
    if (oben) { g.strokeStyle = ton(f, 0.55); g.lineWidth = 1; for (const w of s.w) { linie(g, w.o); if (w.zu) g.closePath(); g.stroke(); } }
  }
  return n ? l[n - 1] : null;
}

// Das Modell allein, drehbar. Was noch fehlt, erscheint als feine Kontur.
// Vorschaubild aus dem Slicer: unten deckend, darüber blass, so weit wie der Druck ist.
function vorschau(g, bild, x, y, b, anteil) {
  const h = b * bild.naturalHeight / bild.naturalWidth, voll = h * anteil;
  g.save(); g.globalAlpha = 0.28; g.drawImage(bild, x - b / 2, y - h, b, h); g.beginPath(); g.rect(x - b / 2, y - voll, b, voll); g.clip(); g.globalAlpha = 1; g.drawImage(bild, x - b / 2, y - h, b, h); g.restore();
}
export function zeichneModell(g, w, h, { modell, anteil, farbe, dreh = 0.5, nacht, platte = true }) {
  if (modell.bild) { const b = Math.min(w, h * modell.bild.naturalWidth / modell.bild.naturalHeight) * 0.94; vorschau(g, modell.bild, w / 2, (h + b * modell.bild.naturalHeight / modell.bild.naturalWidth) / 2, b, anteil); return; }
  const [x, y, z] = modell.mass, r = Math.hypot(x, y), neig = 0.36, k = Math.min(w * 0.9 / r, h * 0.88 / (z * Math.cos(neig) + r * Math.sin(neig)));
  const P = blick({ dreh, neig, weit: Math.max(r, z) * 5, mitte: [0, 0, z / 2], k, cx: w / 2, cy: h / 2 });
  if (platte) { const e = r * 0.56, t = Array.from({ length: 48 }, (_, i) => P(e * Math.cos(i / 48 * TAU), e * Math.sin(i / 48 * TAU), 0)); flaeche(g, t, nacht ? '#1D2833' : '#DCE2E6'); }
  schichten(g, P, modell, anteil, farbe, dreh);
  const l = entpacken(modell).fertig, n = Math.round(anteil * l.length), schritt = Math.max(1, Math.round(l.length / 26));
  g.lineWidth = 0.8; g.strokeStyle = nacht ? 'rgba(190,205,220,.34)' : 'rgba(60,75,88,.3)';
  for (let i = l.length - 1; i >= n; i -= schritt) for (const q of l[i].w) { if (q.p.length < 8) continue; linie(g, Array.from({ length: q.p.length / 2 }, (_, j) => P(q.p[j * 2], q.p[j * 2 + 1], l[i].z))); if (q.zu) g.closePath(); g.stroke(); }
}

// Der ganze Drucker. Das Bett sinkt mit dem Fortschritt, die Düse bleibt auf ihrer Höhe, wie am echten Gerät.
// Die Geräte, die eine eigene Form haben. „box“ ist das neutrale Gehäuse für alle anderen.
export const BAUFORMEN = { u1: 'Snapmaker U1', x2d: 'Bambu Lab X2D', s1: 'Anycubic Kobra S1', box: 'Neutral' };
export const bauform = (p, wahl) => wahl || [['u1', /\bu ?1\b/i], ['x2d', /x2d/i], ['s1', /kobra ?s1|anycubic.*\bs1\b/i]].find(([, r]) => r.test(p.modell) || r.test(p.name))?.[0] || 'box';
// h: Höhe des Gehäuses, hoch: höchster Punkt, auf: Fenster [links, rechts, unten, oben], dz: Düsenhöhe, schirm: Anzeige [links, rechts, unten, oben]
const BAU = {
  box: { h: 1.04, hoch: 1.04, breit: 1.56, auf: [0.085, 0.915, 0.09, 0.85], dz: 0.625, rund: 0.012, schirm: [0.62, 0.9, 0.89, 1.005], farben: ['#FBFBFA', '#E7EAEC', '#C5CCD1', '#FFFFFF', '#98A3AB', '#2B343B'], glas: 0 },
  u1: { h: 1.0, hoch: 1.45, breit: 1.66, auf: [0.14, 0.86, 0.085, 0.67], dz: 0.49, rund: 0.075, schirm: [0.6, 0.88, 0.74, 0.91], farben: ['#F1F2F2', '#DADDDF', '#BFC4C8', '#FBFBFB', '#8E979E', '#14181C'], glas: 0.06 },
  x2d: { h: 1.08, hoch: 1.44, breit: 1.56, auf: [0.075, 0.925, 0.07, 0.9], dz: 0.66, rund: 0.035, schirm: [0.085, 0.4, 1.085, 1.245], farben: ['#4B5157', '#373C42', '#292D32', '#565D64', '#1A1D21', '#0D1013'], glas: 0.24 },
  s1: { h: 1.12, hoch: 1.49, breit: 1.56, auf: [0.055, 0.945, 0.055, 1.055], dz: 0.71, rund: 0.075, schirm: [0.6, 0.9, 1.125, 1.29], farben: ['#8D9299', '#6C727A', '#575D64', '#9EA3A9', '#41464C', '#0B0E11'], glas: 0.26 }
};
const ECKEN = [[1, 0, -90], [1, 1, 0], [0, 1, 90], [0, 0, 180]];
// Rechteck mit runden Ecken in einer senkrechten Ebene, parallel zur Front
const rund = (P, x0, x1, z0, z1, r, y = 0) => ECKEN.flatMap(([rechts, oben, ab]) => Array.from({ length: 6 }, (_, i) => { const w = (ab + i * 18) * Math.PI / 180; return P((rechts ? x1 - r : x0 + r) + r * Math.cos(w), y, (oben ? z1 - r : z0 + r) + r * Math.sin(w)); }));
function quader(g, P, x0, x1, y0, y1, z0, z1, [vorn, seite, oben]) {
  const q = (...p) => p.map((a) => P(...a));
  flaeche(g, q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), seite); flaeche(g, q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]), oben); flaeche(g, q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]), vorn);
}
// Schrift liegt auf der Front und läuft mit ihr in die Tiefe.
function schrift(g, P, k, text, x, z, groesse, farbe, gewicht = 600, y = 0) {
  const a = P(x, y, z), l = P(x - 0.15, y, z), r = P(x + 0.15, y, z);
  g.save(); g.transform(1, (r[1] - l[1]) / (r[0] - l[0]), 0, 1, a[0], a[1]); g.fillStyle = farbe; g.font = `${gewicht} ${(k * groesse).toFixed(1)}px Geist, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0); g.restore();
}
// Filamentbox auf dem Drucker (AMS, ACE): Unterteil, rauchiger Deckel, darin die Spulen.
function filamentbox(g, P, h, spulen, nacht) {
  const d = (f) => (nacht ? ton(f, -0.3) : f), x0 = 0.13, x1 = 0.93, y0 = 0.3, y1 = 0.82, z0 = h + 0.012, zm = z0 + 0.115, z1 = z0 + 0.33;
  const q = (...p) => p.map((a) => P(...a));
  quader(g, P, x0, x1, y0, y1, z0, zm, [d('#454B52'), d('#30353A'), d('#555C63')]);
  quader(g, P, x0, x1, y0, y1, zm, z1, [d('#22272C'), d('#1B1F23'), d('#59616A')]);
  const n = Math.min(4, spulen.length), breit = (x1 - x0 - 0.08) / 4;
  spulen.slice(0, 4).forEach((s, i) => {
    const a = x0 + 0.04 + (i + (4 - n) / 2) * breit, b = a + breit - 0.028, f = s.farbe || '#9AA5AD';
    flaeche(g, rund(P, a - 0.008, b + 0.008, zm + 0.008, z1 - 0.022, 0.05, y0), d('#7C858D')); flaeche(g, rund(P, a, b, zm + 0.02, z1 - 0.034, 0.045, y0), f);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.7; for (let j = 1; j < 4; j++) { linie(g, q([a + j * (b - a) / 4, y0, zm + 0.03], [a + j * (b - a) / 4, y0, z1 - 0.045])); g.stroke(); }
    if (s.aktiv) { g.strokeStyle = '#2F6BEB'; g.lineWidth = 2; linie(g, rund(P, a - 0.012, b + 0.012, zm + 0.004, z1 - 0.018, 0.052, y0)); g.closePath(); g.stroke(); }
  });
  g.globalAlpha = 0.16; flaeche(g, q([x0 + 0.05, y0, zm], [x0 + 0.17, y0, zm], [x0 + 0.29, y0, z1], [x0 + 0.17, y0, z1]), '#FFF'); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 0.9; linie(g, q([x0, y0, zm], [x0, y0, z1], [x1, y0, z1], [x1, y0, zm])); g.stroke();
}
export function zeichneDrucker(g, w, h, { art = 'box', modell, anteil, farbe, spulen = [], nacht, licht = true, zustand = 'druckt', lauf = 0, prozent = '' }) {
  const B = BAU[art] || BAU.box, T = 0.92, H = B.h, dreh = 0.33, neig = 0.19, box = (art === 'x2d' || art === 's1') && spulen.length > 2, spitze = box || art === 'u1' || art === 'box' ? B.hoch : B.schirm[3];
  const k = Math.min(w / B.breit, h / (spitze + 0.56)), P = blick({ dreh, neig, weit: 5.2, mitte: [0.5, T / 2, spitze / 2], k, cx: w * 0.47, cy: h * 0.535 });
  const namen = ['vorn', 'vorn2', 'seite', 'oben', 'kante', 'rahmen'], c = Object.fromEntries(namen.map((n, i) => [n, nacht ? ton(B.farben[i], art === 'u1' || art === 'box' ? -0.62 : -0.35) : B.farben[i]]));
  if (nacht && !(art === 'u1' || art === 'box')) c.kante = '#66737F';
  const q = (...p) => p.map((a) => P(...a)), verl = (a, b, ...st) => { const v = g.createLinearGradient(a[0], a[1], b[0], b[1]); st.forEach((f, i) => v.addColorStop(i / (st.length - 1), f)); return v; };
  const [x0, x1, u, o] = B.auf, r = B.rund, hi = T - 0.08, offen = art === 'u1';
  const fenster = () => rund(P, x0, x1, u, o, Math.min(r, 0.045)), front = () => rund(P, 0, 1, 0, H, r);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  // Schatten am Boden
  g.save(); g.filter = 'blur(9px)'; g.globalAlpha = nacht ? 0.6 : 0.26; flaeche(g, q([-0.04, -0.06, 0], [1.1, -0.06, 0], [1.24, T + 0.02, 0], [0, T, 0]), '#0B141D'); g.restore();
  if (art === 'box') {
    const n = Math.max(1, Math.min(4, spulen.length || 1));
    for (let i = 0; i < n; i++) { const a = P(0.3 + i * 0.15, T * 0.72, H), b = P(1.02, T * (0.3 + 0.45 * (i % 2)), H * 0.9), bogen = k * (0.2 + 0.02 * i); g.strokeStyle = nacht ? '#8796A3' : '#7E8A93'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(a[0], a[1]); g.bezierCurveTo(a[0], a[1] - bogen, b[0] + 2, b[1] - bogen * 1.1, b[0], b[1]); g.stroke(); }
  }
  // U1: je zwei Spulen links und rechts übereinander
  const u1spulen = (links) => spulen.slice(0, 4).forEach((s, i) => { if ((i < 2) === links) spule(g, P, links ? 0.22 : 0.45, i % 2 ? 0.27 : 0.66, s, nacht, links); });
  if (offen) u1spulen(true);
  // Innenraum durch das Fenster
  g.save(); linie(g, fenster()); g.closePath(); g.clip();
  const hell = licht ? (nacht ? ['#6E7F8D', '#4A5864', '#36424C'] : ['#AEBAC2', '#8996A0', '#6B7882']) : ['#313C46', '#27313A', '#1D252C'], ih = Math.max(o + 0.1, 0.9);
  flaeche(g, q([0, hi, 0], [1, hi, 0], [1, hi, ih], [0, hi, ih]), verl(P(0.5, hi, o), P(0.5, hi, u), hell[0], hell[1]));
  flaeche(g, q([0.02, 0, 0], [0.02, hi, 0], [0.02, hi, ih], [0.02, 0, ih]), hell[2]);
  flaeche(g, q([0, 0, u - 0.02], [1, 0, u - 0.02], [1, hi, u - 0.02], [0, hi, u - 0.02]), ton(hell[2], -0.25));
  if (licht) { const m = P(0.5, hi * 0.5, o), s = g.createRadialGradient(m[0], m[1], 0, m[0], m[1], k * 0.62); s.addColorStop(0, 'rgba(255,250,236,.62)'); s.addColorStop(1, 'rgba(255,250,236,0)'); g.fillStyle = s; g.fillRect(0, 0, w, h); }
  g.strokeStyle = ton(hell[2], -0.35); g.lineWidth = k * 0.016; for (const x of [0.17, 0.83]) { linie(g, q([x, hi - 0.03, u], [x, hi - 0.03, ih])); g.stroke(); }
  // Maßstab: kleine Teile werden vergrößert, damit man sie erkennt.
  const [mx, my, mz] = modell?.mass || [80, 80, 80], frei = B.dz - 0.155, ms = Math.min(0.46 / Math.max(mx, my), frei / mz), dz = B.dz, da = zustand !== 'frei' && modell, hoehe = da && modell.bild ? frei * anteil : da ? entpacken(modell).fertig[Math.max(0, Math.round(anteil * modell.l.length) - 1)].z * ms : 0;
  const bett = zustand === 'druckt' ? dz - hoehe : 0.15, bx = 0.47, by = hi * 0.45, bh = 0.34, platte = art === 'u1' ? ['#A88F5E', '#8B7449'] : ['#59656E', '#3F4A53'];
  const bp = (z) => q([bx - bh, by - bh, z], [bx + bh, by - bh, z], [bx + bh, by + bh, z], [bx - bh, by + bh, z]);
  flaeche(g, q([bx - bh, by - bh, bett], [bx + bh, by - bh, bett], [bx + bh, by - bh, bett - 0.035], [bx - bh, by - bh, bett - 0.035]), '#1D242A'); flaeche(g, bp(bett), verl(P(bx - bh, by, bett), P(bx + bh, by, bett), ...platte));
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 0.8; for (let i = 1; i < 6; i++) { const t = -bh + i * bh / 3; linie(g, q([bx + t, by - bh, bett], [bx + t, by + bh, bett])); g.stroke(); linie(g, q([bx - bh, by + t, bett], [bx + bh, by + t, bett])); g.stroke(); }
  if (da) {
    g.save(); g.filter = 'blur(4px)'; g.globalAlpha = 0.4; flaeche(g, Array.from({ length: 24 }, (_, i) => P(bx + mx * ms * 0.54 * Math.cos(i / 24 * TAU) + 0.015, by + my * ms * 0.54 * Math.sin(i / 24 * TAU), bett)), '#0B1118'); g.restore();
    if (modell.bild) { const m = P(bx, by - bh * 0.35, bett); vorschau(g, modell.bild, m[0], m[1], Math.min(0.5, frei * 1.1) * k, anteil); if (zustand === 'druckt') kopf(g, P, k, bx, by - bh * 0.35, dz, art); }
    const M = (x, y, z) => P(bx + x * ms, by + y * ms, bett + z * ms), s = modell.bild ? null : schichten(g, M, modell, anteil, farbe, dreh);
    if (zustand === 'druckt' && s) {
      const w0 = s.w.reduce((a, b) => (b.p.length > a.p.length ? b : a)), i = Math.floor(lauf % 1 * w0.p.length / 2) * 2;
      kopf(g, P, k, bx + w0.p[i] * ms, by + w0.p[i + 1] * ms, dz, art);
    }
  }
  if (zustand !== 'druckt' || (modell && !modell.bild && Math.round(anteil * modell.l.length) < 1)) kopf(g, P, k, 0.74, hi * 0.8, dz, art);
  // Scheibe: getönt bei den geschlossenen Geräten, dazu zwei Spiegelungen
  if (B.glas) { g.globalAlpha = B.glas; flaeche(g, q([0, 0, 0], [1, 0, 0], [1, 0, ih], [0, 0, ih]), '#05080B'); }
  g.globalAlpha = nacht ? 0.05 : B.glas > 0.1 ? 0.09 : 0.13; flaeche(g, q([0.16, 0, u], [0.36, 0, u], [0.62, 0, o], [0.42, 0, o]), '#FFF'); flaeche(g, q([0.41, 0, u], [0.45, 0, u], [0.71, 0, o], [0.67, 0, o]), '#FFF'); g.globalAlpha = 1;
  g.restore();
  g.strokeStyle = c.rahmen; g.lineWidth = k * (art === 'box' ? 0.02 : 0.026); linie(g, fenster()); g.closePath(); g.stroke();
  // Rechte Seite, Deckel, Front
  const e = r * 0.4;
  flaeche(g, q([1 - e, 0, 0], [1, T, 0], [1, T, H], [1 - e, 0, H]), verl(P(1, 0, 0.5), P(1, T, 0.5), c.seite, ton(c.seite, -0.12)));
  flaeche(g, q([e, 0, H], [1 - e, 0, H], [1, T, H], [0, T, H]), c.oben);
  flaeche(g, q([0.09, 0.1, H], [0.91, 0.1, H], [0.91, T - 0.1, H], [0.09, T - 0.1, H]), offen ? '#1A2026' : art === 'box' ? (nacht ? '#2C3741' : '#AEBBC4') : ton(c.oben, -0.3));
  g.beginPath(); for (const l of [front(), fenster()]) { l.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); } g.fillStyle = verl(P(0, 0, H), P(1, 0, 0), c.vorn, c.vorn2); g.fill('evenodd');
  g.strokeStyle = c.kante; g.lineWidth = 0.9; linie(g, front()); g.closePath(); g.stroke(); linie(g, q([1, e, H], [1, T, H], [1, T, 0], [1 - e, 0, 0])); g.stroke(); linie(g, q([e, 0, H], [0, T, H], [1, T, H])); g.stroke();
  for (const x of [0.09, 0.85]) flaeche(g, q([x, 0, 0], [x + 0.07, 0, 0], [x + 0.06, 0, -0.022], [x + 0.01, 0, -0.022]), nacht ? '#10151A' : '#2B343B');
  const [s0, s1, su, so] = B.schirm, anzeige = () => { flaeche(g, rund(P, s0, s1, su, so, 0.02, art === 'x2d' || art === 's1' ? -0.02 : 0), '#10161C'); if (art === 'x2d' || art === 's1') flaeche(g, rund(P, s0 + 0.018, s1 - 0.018, su + 0.018, so - 0.018, 0.012, -0.02), '#1D2830'); if (prozent) schrift(g, P, k, prozent, (s0 + s1) / 2, (su + so) / 2, 0.066, '#EAF1F5', 600, art === 'x2d' || art === 's1' ? -0.02 : 0); };
  if (art === 'u1') {
    schrift(g, P, k, 'snapmaker', 0.25, 0.83, 0.062, nacht ? '#AEB8C0' : '#2B3238', 500); anzeige();
    // Oben offen: hinten die vier geparkten Druckköpfe mit ihren Schläuchen, davor die Querschiene
    const n = 4;
    for (let i = 0; i < n; i++) {
      const x = 0.2 + i * 0.17, y = T * 0.76, f = spulen[i]?.farbe || '#C9CFD4';
      quader(g, P, x, x + 0.11, y, y + 0.08, H, H + 0.13, ['#232A30', '#161B20', '#3A444C']);
      g.strokeStyle = '#E8A33D'; g.lineWidth = k * 0.008; for (const xx of [x + 0.008, x + 0.102]) { linie(g, q([xx, y, H + 0.01], [xx, y, H + 0.12])); g.stroke(); }
      const a = P(x + 0.04, y, H + 0.13), b = P(x + 0.07, y, H + 0.13), t = P(x + 0.055, y, H + 0.44);
      g.strokeStyle = nacht ? '#8796A3' : '#7E8A93'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0], t[1] + 4); g.quadraticCurveTo(t[0], t[1] - 3, b[0], t[1] + 4); g.lineTo(b[0], b[1]); g.stroke();
      g.strokeStyle = f; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0], t[1] + k * 0.12); g.stroke();
    }
    g.strokeStyle = nacht ? '#66737E' : '#B9C1C7'; g.lineWidth = k * 0.022; linie(g, q([0.1, T * 0.4, H + 0.02], [0.9, T * 0.4, H + 0.02])); g.stroke();
    u1spulen(false);
  }
  if (art === 'x2d') {
    if (box) filamentbox(g, P, H, spulen, nacht);
    schrift(g, P, k, 'X2D', 0.83, 0.99, 0.055, '#C9D0D6', 700);
    quader(g, P, 0.19, 0.3, 0.0, 0.04, H, su + 0.02, ['#22272C', '#171B1F', '#333A40']); anzeige();
  }
  if (art === 's1') {
    if (box) filamentbox(g, P, H, spulen, nacht);
    flaeche(g, rund(P, 0.855, 0.885, 0.46, 0.66, 0.014), nacht ? '#77828C' : '#C9CFD4');
    schrift(g, P, k, 'ANYCUBIC KOBRA S1', 0.5, 0.135, 0.047, 'rgba(240,244,247,.85)', 600);
    quader(g, P, 0.7, 0.8, 0.0, 0.04, H, su + 0.02, ['#9BA1A7', '#7C838A', '#B4BABF']); anzeige();
  }
  if (art === 'box') { anzeige(); }
  // Spulen an der Seite, wenn keine eigene Box oben sitzt
  if (art === 'box') [[0.68, 0.72], [0.27, 0.72], [0.68, 0.3], [0.27, 0.3]].forEach((p, i) => spulen[i] && spule(g, P, ...p, spulen[i], nacht));
  else if (!offen && !box) spulen.slice(0, 2).forEach((s, i) => spule(g, P, i ? 0.27 : 0.68, H * 0.68, s, nacht));
  g.restore();
}
function kopf(g, P, k, x, y, z, art) {
  const q = (...p) => p.map((a) => P(...a)), balken = z + 0.085, f = art === 'u1' ? ['#E9ECEE', '#AEB5BB', '#FBFBFB'] : art === 's1' ? ['#B7C6C6', '#7F8E90', '#D3DEDE'] : art === 'x2d' ? ['#3A4148', '#22272C', '#59626A'] : ['#333D45', '#1C2329', '#5A666F'];
  flaeche(g, q([0.04, y - 0.018, balken], [0.96, y - 0.018, balken], [0.96, y - 0.018, balken + 0.038], [0.04, y - 0.018, balken + 0.038]), '#D3DADF'); flaeche(g, q([0.04, y - 0.018, balken + 0.038], [0.96, y - 0.018, balken + 0.038], [0.96, y + 0.02, balken + 0.038], [0.04, y + 0.02, balken + 0.038]), '#F2F5F6');
  const v = y - 0.075, r = y - 0.01, a = x - 0.052, b = x + 0.052, u = z + 0.042, o = z + 0.17;
  flaeche(g, q([x - 0.02, y, u], [x + 0.02, y, u], [x + 0.006, y, z + 0.004], [x - 0.006, y, z + 0.004]), '#C89B55');
  flaeche(g, q([b, v, u], [b, r, u], [b, r, o], [b, v, o]), f[1]); flaeche(g, q([a, v, o], [b, v, o], [b, r, o], [a, r, o]), f[2]); flaeche(g, q([a, v, u], [b, v, u], [b, v, o], [a, v, o]), f[0]);
  if (art === 's1') flaeche(g, q([a, v, u], [b, v, u], [b, v, u + 0.016], [a, v, u + 0.016]), '#E8702A');
  const m = P(x, v, (u + o) / 2 + 0.008); g.beginPath(); g.arc(m[0], m[1], k * 0.032, 0, TAU); g.fillStyle = art === 'u1' ? '#E08A2E' : '#1C2329'; g.fill(); g.beginPath(); g.arc(m[0], m[1], k * 0.014, 0, TAU); g.fillStyle = art === 'u1' ? '#FFD9A0' : '#5A666F'; g.fill();
}
function spule(g, P, y, z, { farbe = '#9AA5AD', aktiv }, nacht, links) {
  const kreis = (x, r) => Array.from({ length: 56 }, (_, i) => P(links ? 1 - x : x, y + r * Math.cos(i / 56 * TAU), z + r * Math.sin(i / 56 * TAU)));
  const rolle = (xa, xb, r, f) => { for (let i = 0; i <= 10; i++) flaeche(g, kreis(xa + (xb - xa) * i / 10, r), f); };
  const rand = nacht ? '#7C8A96' : '#E4E8EA';
  rolle(1.005, 1.02, 0.185, ton(rand, -0.25)); rolle(1.02, 1.1, 0.165, ton(farbe, -0.22));
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 0.7; for (let i = 1; i < 6; i++) { linie(g, kreis(1.02 + i * 0.0135, 0.165)); g.stroke(); }
  rolle(1.1, 1.115, 0.185, ton(rand, -0.2)); flaeche(g, kreis(1.115, 0.185), rand); flaeche(g, kreis(1.115, 0.15), farbe); g.strokeStyle = 'rgba(0,0,0,.10)'; for (const r of [0.13, 0.11, 0.09]) { linie(g, kreis(1.115, r)); g.closePath(); g.stroke(); }
  flaeche(g, kreis(1.115, 0.065), rand); flaeche(g, kreis(1.115, 0.034), nacht ? '#1B242C' : '#59646C');
  if (aktiv) { g.strokeStyle = '#2F6BEB'; g.lineWidth = 2.2; linie(g, kreis(1.115, 0.185)); g.closePath(); g.stroke(); }
}
