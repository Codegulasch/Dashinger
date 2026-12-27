// Symbole für laufende Geräte: automatisch nach dem Namen, von Hand änderbar.
export const SYMBOLE = {
  tv: ['Fernseher', '<rect x="2" y="4" width="14" height="9" rx="1"/><path d="M6 16h6"/>'],
  musik: ['Musik', '<path d="M7 14V4l8-1.5v10"/><circle cx="5" cy="14" r="2"/><circle cx="13" cy="12.5" r="2"/>'],
  computer: ['Computer', '<rect x="2" y="3" width="14" height="9" rx="1"/><path d="M9 12v4M5.5 16h7"/>'],
  wasche: ['Waschen', '<rect x="3" y="2" width="12" height="14" rx="1.5"/><circle cx="9" cy="10" r="3.4"/><path d="M5.5 4.6h2"/>'],
  spuelen: ['Spülen', '<rect x="3" y="2" width="12" height="14" rx="1.5"/><path d="M3 6h12M6 9.5v3M9 9.5v3M12 9.5v3"/>'],
  kaffee: ['Kaffee', '<path d="M3 7h9v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM12 8h1.5a2 2 0 0 1 0 4H12M6 2v2M9 2v2"/>'],
  luefter: ['Lüfter', '<circle cx="9" cy="9" r="1.6"/><path d="M9 7.4C8 3 11 1.5 12.5 3s0 4-2 5M10.400 9.8c4.300 1.4 4.500 4.800 2.500 5.500s-3.800-1.300-4.100-3.700M7.600 9.800C4.300 12.800 1.300 11.300 1.800 9.200S5 6.800 7.500 8.300"/>'],
  stecker: ['Stecker', '<path d="M6 2v4M12 2v4M4 6h10v3a5 5 0 0 1-10 0zM9 14v3"/>']
};
const REGELN = [['tv', /fernseh|\btv\b|beamer/], ['musik', /musik|radio|lautsprecher|speaker|anlage|sonos/], ['computer', /computer|\bpc\b|rechner|monitor|server|drucker/], ['wasche', /wasch|trockner/], ['spuelen', /spül|spuel|geschirr/], ['kaffee', /kaffee|espresso/], ['luefter', /lüfter|luefter|ventilator|\bfan\b/]];
export const symbolVon = (name) => REGELN.find(([, r]) => r.test(String(name).toLowerCase()))?.[0] || 'stecker';
