# Dashinger

Ein Dashboard für Home Assistant, das neben Home Assistant läuft: ein Haus, das zeigt, was gerade los ist. Ein Codegulasch Projekt.

> Stand 0.1.0: Dashinger entsteht gerade. Noch geplant sind die Installation als Home-Assistant-App, eine Multimedia-Zentrale und eigene Kacheln.

## Was es kann

- Räume als Grundriss mit Licht, Schaltern, Heizung und Fenstern
- Module, die sich einzeln abschalten lassen: Energie, Wasser, Wetter, Müll, Telefon (FRITZ!Box), 3D-Druck (PrintDock), Terrarium (Terrarion)
- Eine einzige Verbindung zu Home Assistant, der Token bleibt auf dem Server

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

In der App unter **Einstellungen > Update**. Dafür muss ein Passwort gesetzt sein, denn wer Code einspielt, kommt an den Token.

## Umstieg vom Vorgänger „Hauslicht“

`daten/hauslicht.json` in den neuen Ordner `daten` kopieren. Dashinger übernimmt die Einstellungen beim ersten Start.

## Entwickeln

```
npm install
npm test
npm run spielhaus   # nachgestelltes Home Assistant zum Ausprobieren
```

## Lizenz

[GNU AGPL 3.0](LICENSE). Enthält [Preact und htm](web/lib) (MIT) und die Schrift [Geist](web/schrift) (OFL).
