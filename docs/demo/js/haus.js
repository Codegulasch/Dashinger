// Landschaft und Haus als SVG-Text. Nur Zahlen und eigene Farben, keine Eingaben von außen.
// Das Haus hat echte Maße in Metern und wird perspektivisch gerechnet: x längs, y in die Tiefe, z hoch.
const grenze = (n) => Math.max(0, Math.min(1, n));
export const mix = (a, b, k) => { const z = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map((i) => Math.round(z(a, i) + (z(b, i) - z(a, i)) * grenze(k)).toString(16).padStart(2, '0')).join(''); };

const TH = 0.5, F = 16.2, D = 36, AUGE = 4.6, X0 = 76, Y0 = 309;
const P = (x, y, z) => { const gx = x * Math.cos(TH) - y * Math.sin(TH), gz = x * Math.sin(TH) + y * Math.cos(TH), s = D / (D + gz); return [X0 + gx * F * s, Y0 - AUGE * F + (AUGE - z) * F * s]; };
const pf = (...p) => 'M' + p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') + 'Z';
const li = (a, b) => `M${a.map((n) => n.toFixed(1)).join(' ')}L${b.map((n) => n.toFixed(1)).join(' ')}`;
const front = (a, b, c, d, y = 0) => pf(P(a, y, c), P(b, y, c), P(b, y, d), P(a, y, d));
const giebel = (a, b, c, d, x = 0) => pf(P(x, a, c), P(x, b, c), P(x, b, d), P(x, a, d));
const huelle = (punkte) => {
  const p = [...punkte].sort((a, b) => a[0] - b[0] || a[1] - b[1]), k = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const halb = (l) => { const r = []; for (const q of l) { while (r.length > 1 && k(r.at(-2), r.at(-1), q) <= 0) r.pop(); r.push(q); } r.pop(); return r; };
  return pf(...halb(p), ...halb([...p].reverse()));
};
const B = 10.4, T = 7, E = 4.9, G = T / 2, S = 0.78, dach = (y) => E + (y <= G ? y : T - y) * S;
const d1 = (path, fill, extra = '') => `<path d="${path}" fill="${fill}" ${extra}/>`;

// Äste einmal gerechnet: Haupt-, Neben- und feine Zweige.
const AESTE = (() => { const l = ['', '', '']; let n = 11; const zufall = () => (n = (n * 73 + 19) % 997) / 997;
  const wachse = (x, y, w, lang, tiefe) => { if (tiefe > 4) return; const a = x + Math.cos(w) * lang, b = y - Math.sin(w) * lang; l[Math.min(2, tiefe >> 1)] += `M${x.toFixed(1)} ${y.toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}`; const g = tiefe < 1 ? 3 : 2; for (let i = 0; i < g; i++) wachse(a, b, w + (i - (g - 1) / 2) * (0.62 + zufall() * 0.25) + (zufall() - 0.5) * 0.25, lang * (0.68 + zufall() * 0.16), tiefe + 1); };
  wachse(0, -24, 1.9, 15, 0); wachse(0.5, -26, 1.2, 15, 0); wachse(0.3, -32, 1.57, 15, 0); return l; })();
const BLUETEN = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 4 + Math.sqrt(i) * 4.1; return `<circle cx="${(-1 + r * Math.cos(a) * 0.95).toFixed(1)}" cy="${(-50 + r * Math.sin(a) * 0.95).toFixed(1)}" r="${(1.5 + i % 3 * 0.5).toFixed(1)}"/>`; }).join('');
let wald = 'M0 282';
for (let x = 0, n = 7; x < 402;) { n = (n * 73 + 19) % 101; const b = 5 + n % 5, h = 7 + (n * 3) % 14; wald += `L${x} 272L${x + b / 2} ${272 - h}L${x + b} 272`; x += b; }
wald += 'V290H0Z';

export function landschaft(L, j) {
  const c = (n, t) => mix(n, t, L), w = j.liegt, wei = (n, t) => mix(c(n, t), c('#33424F', '#EDF2F5'), w);
  return d1('M0 252C50 232 96 240 150 247S240 226 292 236S362 252 402 238V290H0Z', wei('#1A2838', mix('#BFD0D3', j.wiese[0], 0.18)))
    + d1('M0 266C60 252 110 260 170 263S300 246 402 260V290H0Z', mix(wei('#152230', mix('#9DB4B3', j.wiese[1], 0.25)), c('#152230', '#9DB4B3'), 0.35)) + d1(wald, mix(c('#0B141C', '#5E7C77'), c('#2A3947', '#D5DFE3'), w * 0.42))
    + d1('M0 274C100 270 300 270 402 274V318H0Z', 'url(#h-wiese)')
    + `<path d="M0 285C90 280 200 288 402 281M0 298C120 292 260 302 402 295" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="${(0.012 + 0.07 * L).toFixed(3)}"/>`;
}

// schraeg: wohin der Schatten fällt (-1 bis 1), sonnig: Stärke des Schattens, oben/unten: Licht je Stockwerk
export function haus({ L, j, schraeg, sonnig, oben, unten, offen }) {
  const c = (n, t) => mix(n, t, L), dunkel = L < 0.3;
  const kante = c('#1B232C', '#3A434B'), putz = c('#54657A', '#F6F3EC'), putzG = c('#3C4A5B', '#DAD8D2'), holz = c('#5C5047', '#C79F74'), holzG = c('#423A34', '#A9845F');
  const fenster = (seite, a, b, u, o, licht, n = 1) => {
    const w = seite === 'g' ? giebel : front, q = (t, z) => (seite === 'g' ? P(0, t, z) : P(t, 0, z));
    let s = d1(w(a - 0.1, b + 0.1, u - 0.1, o + 0.1), kante) + d1(w(a, b, u, o), `url(#h-${licht ? 'warm' : 'glas'})`);
    if (licht) s += d1(w(a, a + (b - a) * 0.16, u, o) + w(b - (b - a) * 0.16, b, u, o), '#FFFFFF', 'opacity=".28"');
    else s += d1(pf(q(a + (b - a) * 0.15, o), q(a + (b - a) * 0.5, o), q(a + (b - a) * 0.25, u), q(a, u), q(a, u + (o - u) * 0.5)), '#FFFFFF', `opacity="${(0.05 + 0.15 * L).toFixed(2)}"`);
    for (let i = 1; i < n; i++) s += `<path d="${li(q(a + (b - a) * i / n, u), q(a + (b - a) * i / n, o))}" stroke="${kante}" stroke-width="1.4"/>`;
    return s + d1(w(a, b, o - 0.14, o), '#0B141D', 'opacity=".28"') + d1(w(a - 0.16, b + 0.16, u - 0.2, u - 0.1), c('#72849A', '#FFFFFF'));
  };
  let module = '';
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const x = 0.35 + k * 1.4, y = 0.05 + r * 1.62, q = (a, b) => P(a, b, dach(b) + 0.34); module += pf(q(x, y), q(x + 1.33, y), q(x + 1.33, y + 1.55), q(x, y + 1.55)); }
  let latte = ''; for (let x = 0.25; x < B; x += 0.27) latte += li(P(x, 0, 2.72), P(x, 0, E));
  let latteG = ''; for (let y = 0.25; y < T; y += 0.27) latteG += li(P(0, y, 2.72), P(0, y, dach(y)));
  let dielen = ''; for (let y = -2.2; y < 0; y += 0.36) dielen += li(P(0.4, y, 0.14), P(5.8, y, 0.14));
  const sch = (x, y, z) => P(x + z * schraeg, y - z * 0.42, 0);
  const schatten = huelle([[0, 0, 0], [B, 0, 0], [B, T, 0], [0, T, 0], [-0.4, -0.5, E - 0.4], [B + 0.4, -0.5, E - 0.4], [B + 0.4, T, E], [-0.4, G, E + G * S], [B + 0.4, G, E + G * S]].map((q) => sch(...q)));
  const kreise = (l, t) => l.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${t}"/>`).join('');
  const weiss = c('#5A6B7A', '#FBFDFE'), nass = j.liegt, stamm = mix(c('#1D2226', '#6B5642'), '#59493C', 0.2 * L), laub = j.laub;
  const krone = (l, t, art) => (laub < 0.04 ? '' : `<g fill="${t}">${l.map(([x, y, r], i) => { const da = grenze(laub * 1.5 - ((i * 37 + art * 13) % 10) / 20); return da > 0.05 ? `<circle cx="${x}" cy="${y}" r="${(r * (0.55 + 0.45 * da)).toFixed(1)}" opacity="${grenze(da * 1.6).toFixed(2)}"/>` : ''; }).join('')}</g>`);
  const baum = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="1" rx="26" ry="4" fill="#0B141D" opacity="${(0.08 + 0.14 * Math.max(laub, 0.2)).toFixed(2)}" filter="url(#h-weich)"/>`
    + (j.fall > 0.05 ? `<g opacity="${j.fall.toFixed(2)}">${[[-24, 1], [-17, 4], [-11, 0], [-5, 5], [7, 3], [13, 6], [18, 1], [25, 4], [31, 0], [1, 8], [-30, 5]].map(([a, b], i) => `<ellipse cx="${a}" cy="${b}" rx="2.1" ry=".9" fill="${c('#2A2019', [j.krone[0], j.krone[1], j.krone[2]][i % 3])}"/>`).join('')}</g>` : '')
    + `<path d="M-2.4 1L-1 -34H2L3.4 1Z" fill="${stamm}"/><g fill="none" stroke="${stamm}" stroke-linecap="round">${AESTE.map((d, i) => `<path d="${d}" stroke-width="${[2.4, 1.3, 0.7][i]}" opacity="${i ? grenze((1 - laub) * 2.2).toFixed(2) : 1}"/>`).join('')}</g>`
    + krone([[-14, -42, 13], [12, -44, 14], [0, -34, 13], [-6, -60, 14], [9, -62, 12]], c('#13201F', j.krone[0]), 1) + krone([[-16, -46, 9], [7, -49, 10], [-8, -64, 10], [6, -66, 8]], c('#192826', j.krone[1]), 2) + krone([[-19, -50, 4.5], [-11, -69, 5], [3, -54, 5]], c('#1F302D', j.krone[2]), 3)
    + (j.bluete > 0.05 ? `<g fill="${c('#5F6570', '#FBEFF1')}" opacity="${j.bluete.toFixed(2)}">${BLUETEN}</g>` : '')
    + (nass > 0.05 ? (laub < 0.5 ? `<path d="${AESTE[0]}${AESTE[1]}" transform="translate(-.3 -1.1)" fill="none" stroke="${weiss}" stroke-width=".9" stroke-linecap="round" opacity="${nass}"/>` : '') + `<ellipse cx="0" cy="1.5" rx="7" ry="1.8" fill="${weiss}" opacity="${nass}"/>` : '') + '</g>';
  const busch = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${kreise([[-9, -5, 7], [0, -8, 9], [10, -5, 7]], c('#13201F', j.busch[0]))}${kreise([[-10, -7, 4], [-1, -12, 5], [9, -7, 4]], c('#1C2C29', j.busch[1]))}${nass > 0.05 ? `<path d="M-16 -7Q-13 -13 -8 -11.500Q-5 -18.500 1 -17Q7 -16 8 -11.500Q15 -13 17 -6Q13 -8.500 9 -7.500Q4 -12.500 -1 -11Q-6 -8 -9 -8Q-13 -9 -16 -7Z" fill="${weiss}" opacity="${nass}"/>` : ''}</g>`;
  const o = 0.42, a = -o, b = B + o, e = -0.55, v = (x, y) => P(x, y, dach(y) + 0.3), u = (x, y) => P(x, y, dach(y) + 0.02);
  const schein = dunkel && unten;
  return baum(28, 292, 0.95) + baum(209, 283, 0.52)
    + `<g clip-path="url(#h-boden)"><path d="${schatten}" fill="#0B141D" opacity="${(0.32 * sonnig).toFixed(2)}" filter="url(#h-weich)"/></g>`
    + (schein ? '<ellipse cx="135" cy="313" rx="86" ry="13" fill="url(#h-schein)"/>' : '')
    + d1(pf(P(7.2, 3.9, 6.5), P(8.1, 3.9, 6.5), P(8.1, 3.9, 8.7), P(7.2, 3.9, 8.7)), c('#4A596A', '#D9D3C8')) + d1(pf(P(7.2, 3.9, 6.5), P(7.2, 4.6, 6.5), P(7.2, 4.6, 8.7), P(7.2, 3.9, 8.7)), c('#28323D', '#B5AFA5')) + d1(pf(P(7.1, 3.8, 8.7), P(8.2, 3.8, 8.7), P(8.2, 3.8, 8.85), P(7.1, 3.8, 8.85)), kante)
    + d1(pf(P(0, 0, 0), P(0, T, 0), P(0, T, E), P(0, G, E + G * S), P(0, 0, E)), putzG) + d1(pf(P(0, 0, 2.7), P(0, T, 2.7), P(0, T, E), P(0, G, E + G * S), P(0, 0, E)), holzG) + `<path d="${latteG}" stroke="#2A1C10" stroke-width=".5" opacity=".3"/>`
    + d1(front(0, B, 0, 2.7), 'url(#h-putz)') + d1(front(0, B, 2.7, E), 'url(#h-holz)') + `<path d="${latte}" stroke="#2A1C10" stroke-width=".5" opacity=".28"/>` + d1(front(0, B, 2.62, 2.74) + giebel(0, T, 2.62, 2.74), kante)
    + d1(front(0, B, 0, 0.24), c('#1F2831', '#8E9599')) + d1(giebel(0, T, 0, 0.24), c('#1A222A', '#7B8286')) + d1(front(0, B, E - 0.75, E), '#0B141D', 'opacity=".26"')
    + fenster('g', 2.5, 4.5, 3.3, 4.6, oben, 2)
    + d1(giebel(4.1, 5.3, 0.1, 2.25), kante) + d1(giebel(4.2, 5.2, 0.1, 2.15), c('#4A3A2C', '#8A6242')) + d1(giebel(4.3, 4.5, 0.5, 1.9), `url(#h-${unten ? 'warm' : 'glas'})`)
    + d1(giebel(3.8, 5.6, 2.3, 2.42, -0.7), kante) + d1(pf(P(0, 3.8, 2.42), P(0, 5.6, 2.42), P(-0.7, 5.6, 2.42), P(-0.7, 3.8, 2.42)), kante)
    + fenster('g', 1, 2.6, 0.95, 2.15, unten, 2)
    + fenster('f', 0.8, 5, 0.16, 2.25, unten, 3) + fenster('f', 6.7, 9.3, 0.95, 2.2, unten, 2)
    + fenster('f', 0.9, 2.7, 3.1, 4.25, oben, 2) + fenster('f', 4.3, 6.1, 3.1, 4.25, oben, 2) + fenster('f', 7.7, 9.5, 3.1, 4.25, false, 2)
    + (offen ? `<path d="${pf(P(9.5, 0, 3.1), P(9.5, 0, 4.25), P(9.9, -0.75, 4.25), P(9.9, -0.75, 3.1))}" fill="${c('#33465A', '#C5D8E2')}" stroke="${kante}" stroke-width="1"/>` : '')
    + d1(pf(P(0.4, -2.2, 0.14), P(5.8, -2.2, 0.14), P(5.8, 0, 0.14), P(0.4, 0, 0.14)), c('#4C433B', '#B79673')) + `<path d="${dielen}" stroke="#2A1C10" stroke-width=".5" opacity=".35"/>` + d1(front(0.4, 5.8, 0, 0.14, -2.2), c('#26221F', '#8C7053'))
    + (schein ? d1(pf(P(0.9, 0, 0.15), P(5, 0, 0.15), P(5.6, -2.2, 0.15), P(0.5, -2.2, 0.15)), '#FFC46B', 'opacity=".34"') : '')
    + d1(pf(u(a, G), u(a, T + 0.55), u(0.05, T + 0.55), u(0.05, G)) + pf(u(a, G), u(a, e), u(0.05, e), u(0.05, G)), c('#10161C', '#6B5640'))
    + d1(pf(u(a, e), v(a, e), v(a, G), v(a, T + 0.55), u(a, T + 0.55), u(a, G)), c('#141B22', '#4A545C'))
    + d1(pf(v(a, e), v(b, e), v(b, G), v(a, G)), c('#303E4D', '#59636B')) + d1(pf(u(a, e), u(b, e), v(b, e), v(a, e)), c('#10161C', '#2F383F'))
    + (nass > 0.05 ? `<g opacity="${nass}">` + d1(pf(v(a, e), v(b, e), v(b, G), v(a, G)), c('#4C5C6A', '#F4F8FA')) + d1(pf(P(a, e, dach(e) + 0.3), P(b, e, dach(e) + 0.3), P(b, e, dach(e) + 0.5), P(a, e, dach(e) + 0.5)), weiss) + d1(pf(P(7.05, 3.8, 8.85), P(8.25, 3.8, 8.85), P(8.2, 3.8, 9.06), P(7.1, 3.8, 9.06)), weiss) + '</g>' : '')
    + d1(module, 'url(#h-modul)', `stroke="${c('#4A6079', '#8FA9C0')}" stroke-width=".5"`)
    + d1(pf(v(0.4, 0.1), v(3.6, 0.1), v(5.6, G - 0.1), v(3.4, G - 0.1)), '#FFFFFF', `opacity="${(0.02 + 0.08 * L).toFixed(2)}"`)
    + `<path d="${li(v(a, G), v(b, G))}" stroke="${c('#8698AA', '#7D878E')}" stroke-width="1.4"/>`
    + (nass > 0.05 ? `<g opacity="${nass}">` + `<path d="${li(v(a, G), v(b, G))}" stroke="${weiss}" stroke-width="3.4" stroke-linecap="round"/>` + d1(pf(P(0.4, -2.2, 0.18), P(5.8, -2.2, 0.18), P(5.8, -0.5, 0.18), P(0.4, -0.5, 0.18)), weiss, 'opacity=".9"') + '</g>' : '')
    + busch(188, 304, 0.8) + busch(204, 300, 0.9) + busch(26, 312, 0.75);
}

export function vorrat(L, j) {
  const c = (n, t) => mix(n, t, L), w = (n, t, s) => mix(c(n, t), c(s[0], s[1]), j.liegt);
  const lin = (id, x2, y2, stufen) => `<linearGradient id="h-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stufen.map(([o, f]) => `<stop offset="${o}" stop-color="${f}"/>`).join('')}</linearGradient>`;
  return lin('wiese', 0, 1, [[0, w('#1C2D2B', j.wiese[0], ['#3A4957', '#F1F5F7'])], [1, w('#131F20', j.wiese[1], ['#2B3947', '#DDE6EB'])]]) + lin('putz', 1, 0, [[0, c('#54657A', '#F6F3EC')], [1, c('#435266', '#E4E0D8')]])
    + lin('holz', 1, 0, [[0, c('#5C5047', '#C79F74')], [1, c('#4A4139', '#B38C63')]]) + lin('modul', 1, 1, [[0, c('#22364F', '#5B82A8')], [0.45, c('#17273B', '#27466A')], [1, c('#101D2D', '#152C48')]])
    + lin('glas', 1, 1, [[0, c('#2C3F54', '#A5C0CE')], [1, c('#15202D', '#4C6675')]]) + lin('warm', 0, 1, [[0, '#FFE3A6'], [1, '#F6B35C']])
    + lin('kasten', 1, 1, [[0, c('#66788B', '#FBFAF7')], [1, c('#4A5A6B', '#DEDEDB')]])
    + '<radialGradient id="h-schein"><stop offset="0" stop-color="#FFC46B" stop-opacity=".7"/><stop offset="1" stop-color="#FFC46B" stop-opacity="0"/></radialGradient>'
    + '<filter id="h-weich" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter><clipPath id="h-boden"><path d="M-400 270H800V318H-400Z"/></clipPath>';
}
