// Unsere anderen Projekte für Home Assistant, mit den Links, über die man sie dort installiert.
const MY = 'https://my.home-assistant.io/redirect/';
// kennung: die ersten acht Stellen von SHA-1 über die Adresse des Repos in Kleinbuchstaben, so wie es der Supervisor bildet.
export const app = (kennung, name) => `${MY}supervisor_app/?app=${kennung}_${name}&repository_url=${encodeURIComponent('https://github.com/Codegulasch/' + name.replace('_ui', ''))}`;

export const ERWEITERUNGEN = [
  { id: 'solasi', name: 'SOLASI', text: 'Regelt Heimspeicher auf Nulleinspeisung. Noch Beta.', da: (s) => Boolean(s.solasi), links: [['Installieren', app('751952a4', 'solasi')]] },
  { id: 'printdock', name: 'PrintDock', text: '3D-Drucker verwalten. Für die Anzeige in Dashinger braucht es MQTT.', da: (s) => Boolean(s.druck?.length), links: [['Installieren', app('f64e6081', 'printdock')]] },
  { id: 'hcalory', name: 'Hcalory', text: 'Dieselheizung über Bluetooth. Zuerst die Integration (über HACS), dann die Bedienoberfläche.', links: [['Integration', MY + 'hacs_repository/?owner=Codegulasch&repository=hcalory&category=integration'], ['Oberfläche', app('ba761b2c', 'hcalory_ui')]] },
  { id: 'nullwatt', name: 'Nullwatt', text: 'Nulleinspeisung als einfache Automation, die schlanke Alternative zu SOLASI.', links: [['Importieren', MY + 'blueprint_import/?blueprint_url=' + encodeURIComponent('https://github.com/Codegulasch/nullwatt/blob/main/nullwatt.yml')]] }
];
