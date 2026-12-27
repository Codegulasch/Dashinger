# Dashinger

[English](README.md) · **Deutsch**

**Das Dashboard, das dein Haus zeigt.** Dashinger macht aus Home Assistant ein Bild vom Haus: Woher kommt der Strom, wo brennt Licht, welches Fenster steht offen, was läuft gerade. Ein Codegulasch Projekt.

<img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/tag.webp" alt="Dashinger im Zeitraffer: ein Junitag vom Morgen bis zur Nacht" width="800">

**[Im Browser ausprobieren](https://codegulasch.github.io/Dashinger/#vorschau)** · [Installieren](#installation-in-home-assistant) · [Anleitung](https://github.com/Codegulasch/Dashinger/blob/main/DOCS.md) · [Änderungen](https://github.com/Codegulasch/Dashinger/blob/main/CHANGELOG.md)

> **Öffentliche Testphase.** Dashinger läuft, ist aber noch jung. Lade dir ab und zu unter „Einstellungen > Sicherung“ deinen Aufbau herunter. [Fehler und Wünsche](https://github.com/Codegulasch/Dashinger/issues/new/choose) sind willkommen.

## Was es kann

| Räume | Energie | Musik | Eigene Kacheln |
| :-: | :-: | :-: | :-: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/raeume-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/raeume-hell.webp" alt="Grundriss mit Licht und Temperaturen" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/energie-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/energie-hell.webp" alt="Solar, Speicher, Netz und Verbrauch" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/musik-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/musik-hell.webp" alt="Cover, Lautstärke und Geräte" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/kacheln-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/kacheln-hell.webp" alt="Rollläden, Haustür, Szene, Sensoren" width="190"></picture> |

- **Räume** als Grundriss mit Licht, Schaltern, Heizung und Fenstern, nach Stockwerken und Außenbereichen
- **Energie und Wasser** mit Tagesverlauf, Solarprognose und Vergleich über Woche, Monat und Jahr
- **Musik** auf jedem Player aus Home Assistant. Spotify durchstöbern, Alexa Musik wünschen, Durchsagen machen
- **Eigene Kacheln** für Rollläden, Schlösser, Szenen, Kameras, Saugroboter und beliebige Sensoren
- **Kalender** aus Home Assistant und **Hinweise**: Regen bei offenem Fenster, Wäsche fertig, Tonne rausstellen, auf Wunsch als Mitteilung aufs Handy
- **Wandtablet-Modus** mit Vollbild und Abdunkeln, dazu je Gerät eine eigene Startseite
- Deutsch und Englisch
- **Eigene App auf Handy und Tablet**, auch unterwegs, über die vorhandene Adresse von Home Assistant
- **Module zum Abschalten:** Energie, Wasser, Wetter, Musik, Müll, Telefon (FRITZ!Box), 3D-Druck (PrintDock), Terrarium (Terrarion)
- Hell und dunkel, auf Wunsch mit dem echten Sonnenstand. Alles in der Oberfläche einstellbar, keine YAML-Dateien

## Installation in Home Assistant

Für Home Assistant OS. Ein Token ist nicht nötig.

[![Repository zu Home Assistant hinzufügen](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FCodegulasch%2FDashinger)

1. Repository mit dem Knopf hinzufügen. Von Hand: **Einstellungen > Apps > App-Store**, oben rechts die drei Punkte, **Repositories**, `https://github.com/Codegulasch/Dashinger`.
2. **Dashinger** installieren und starten.
3. „In der Seitenleiste anzeigen“ einschalten und öffnen. Der Assistent übernimmt deine Räume.

Wie Dashinger aufs Handy kommt und wie du Spotify und Alexa verbindest, steht in der [Anleitung](https://github.com/Codegulasch/Dashinger/blob/main/DOCS.md).

## Installation mit Docker

Gebraucht wird Docker oder etwas, das Docker-Compose-Dateien annimmt (zum Beispiel TrueNAS).

1. Ordner für Dashinger anlegen und dieses Repo hineinkopieren:
   ```
   git clone https://github.com/Codegulasch/Dashinger dashinger
   ```
2. Der Container läuft als Benutzer 568. Er braucht Schreibrechte im Unterordner `daten`:
   ```
   sudo chown -R 568:568 dashinger/daten
   ```
3. In `compose.yaml` den Pfad `/pfad/zu/dashinger` anpassen und starten:
   ```
   docker compose up -d
   ```
4. `http://ADRESSE:8190` öffnen, Adresse und Token von Home Assistant eintragen. Den Token gibt es in Home Assistant im eigenen Profil unter **Sicherheit > Langlebige Zugangstoken**.

## Aktualisieren

Als Home-Assistant-App kommen Updates über Home Assistant. Mit Docker in Dashinger unter **Einstellungen > Update**. Dafür muss ein Passwort gesetzt sein, denn wer Code einspielt, kommt an den Token.


## Mitmachen

```
npm install
npm test
npm run spielhaus   # nachgestelltes Home Assistant zum Ausprobieren
npm run webseite    # Webseite und Vorschau nach docs/ bauen
```

## Lizenz

[GNU AGPL 3.0](LICENSE). Enthält [Preact, htm und qrcode-generator](web/lib) und die Schrift [Geist](web/schrift) (OFL).
