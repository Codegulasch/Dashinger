# Dashinger

Ein Dashboard für Home Assistant, das neben Home Assistant läuft: ein Haus, das zeigt, was gerade los ist. Ein Codegulasch Projekt.

> Dashinger entsteht gerade. Noch geplant sind eine Multimedia-Zentrale und eigene Kacheln.

## Was es kann

- Räume als Grundriss mit Licht, Schaltern, Heizung und Fenstern, nach Stockwerken und Außenbereichen
- Als eigene App auf Handy und Tablet, auch unterwegs
- Module, die sich einzeln abschalten lassen: Energie, Wasser, Wetter, Müll, Telefon (FRITZ!Box), 3D-Druck (PrintDock), Terrarium (Terrarion)
- Eine einzige Verbindung zu Home Assistant, der Token bleibt auf dem Server

## Installation in Home Assistant

Für Home Assistant OS. Kein Token, kein Abtippen.

**[Dashinger-Repository in Home Assistant hinzufügen](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FCodegulasch%2FDashinger)**, dann bei Schritt 3 weitermachen. Oder von Hand:

1. **Einstellungen > Apps > App-Store**, oben rechts die drei Punkte > **Repositories**.
2. `https://github.com/Codegulasch/Dashinger` eintragen.
3. **Dashinger** installieren, starten und „In der Seitenleiste anzeigen“ einschalten.

Dashinger ist dann überall erreichbar, wo dein Home Assistant erreichbar ist, mit dessen Anmeldung. Alle Benutzer von Home Assistant sehen den Eintrag.

## Auf Handy und Tablet

Dashinger nutzt die Adresse, unter der du Home Assistant schon erreichst (Cloudflare, Nabu Casa, VPN, eigener Proxy), und öffnet ohne dessen Oberfläche. Angemeldet wird mit dem Home-Assistant-Konto.

1. Dashinger in Home Assistant öffnen, **Einstellungen > Handy und Tablet > Zugang einschalten**.
2. Home Assistant neu starten.
3. [Integration „Dashinger“ hinzufügen](https://my.home-assistant.io/redirect/config_flow_start/?domain=dashinger).
4. QR-Code scannen und die Seite zum Home-Bildschirm hinzufügen.

Die Adresse ist `https://DEIN-HOME-ASSISTANT/api/dashinger/`. Dafür legt die App die Integration unter `custom_components/dashinger` ab; beim Ausschalten wird der Ordner entfernt. Nach einem Update der App gilt eine geänderte Integration erst nach dem nächsten Neustart von Home Assistant.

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
