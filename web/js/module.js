// Module: was sich einzeln abschalten lässt. Gemeinsam für Server und Oberfläche.
// Ein abgeschaltetes Modul verschwindet aus Menü, Startseite und Einstellungen, seine Befehle werden abgelehnt.
export const MODULE = [
  { id: 'energie', name: 'Energie', text: 'Solar, Speicher, Netz und Verbrauch' },
  { id: 'wasser', name: 'Wasser', text: 'Wasserzähler auf der Seite Energie' },
  { id: 'wetter', name: 'Wetter', text: 'Wetter in der Szene und Aussicht' },
  { id: 'kalender', name: 'Kalender', text: 'Die nächsten Termine auf der Startseite' },
  { id: 'muell', name: 'Müll', text: 'Abfuhrtermine auf der Startseite' },
  { id: 'telefon', name: 'Telefon', text: 'Anrufe und Anrufbeantworter der FRITZ!Box' },
  { id: 'medien', name: 'Musik und Medien', text: 'Lautsprecher, Spotify, Alexa und Fernseher' },
  { id: 'druck', name: '3D-Druck', text: 'Drucker aus PrintDock' },
  { id: 'terrarium', name: 'Terrarium', text: 'Lampen und Temperaturen aus Terrarion' }
];
export const IDS = MODULE.map((m) => m.id);
export const aktiv = (config, id) => config?.module?.[id] !== false;
