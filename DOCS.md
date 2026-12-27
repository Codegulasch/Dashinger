# Dashinger einrichten · Setting up Dashinger

[Deutsch](#erster-start) · [English](#english)

## Erster Start

App starten, „In der Seitenleiste anzeigen“ einschalten und Dashinger öffnen. Der Assistent übernimmt die Bereiche aus Home Assistant als Räume. Wähle je Raum das Stockwerk oder den Außenbereich und danach die Module, die du brauchst.

## Auf Handy und Tablet

1. In Dashinger **Einstellungen > Handy und Tablet > Zugang einschalten**.
2. Home Assistant neu starten.
3. [Integration „Dashinger“ hinzufügen](https://my.home-assistant.io/redirect/config_flow_start/?domain=dashinger).
4. QR-Code scannen, anmelden und die Seite zum Home-Bildschirm hinzufügen.

Dashinger liegt dann unter `https://DEIN-HOME-ASSISTANT/api/dashinger/`. Jedes Home-Assistant-Konto kann sich dort anmelden. Für das Installieren am Android-Handy muss die Adresse mit https beginnen.

Beim Einschalten legt die App den Ordner `custom_components/dashinger` an. Nur dafür braucht sie Schreibzugriff auf den Konfigurationsordner. Beim Ausschalten wird der Ordner wieder entfernt.

## Musik

Jeder Player aus Home Assistant erscheint von selbst. Welche du sehen willst und wie sie heißen, stellst du unter **Einstellungen > Musik und Medien** ein.

**Spotify** braucht Premium und eine eigene, kostenlose Entwickler-App:

1. Auf [developer.spotify.com](https://developer.spotify.com/dashboard) eine App anlegen.
2. Als Redirect URI `https://my.home-assistant.io/redirect/oauth` eintragen, als API „Web API“.
3. [Spotify in Home Assistant hinzufügen](https://my.home-assistant.io/redirect/config_flow_start/?domain=spotify) und Client ID und Client Secret eintragen.

Spotify kennt nur Geräte, die vor Kurzem wach waren. Fehlt eins, dort kurz etwas abspielen.

**Alexa:** [„Alexa Devices“ hinzufügen](https://my.home-assistant.io/redirect/config_flow_start/?domain=alexa_devices). Danach gibt es Lautstärke, Musikwünsche und Durchsagen. „Alexa Media Player“ aus HACS geht auch. Bei Echo-Gruppen zeigt Home Assistant manchmal den falschen Titel.

Durchsagen auf anderen Lautsprechern gehen, wenn in Home Assistant eine Sprachausgabe (TTS) eingerichtet ist.

## Eigene Kacheln

Unter **Einstellungen > Eigene Kacheln** eine Gruppe anlegen, einen Ort wählen und Geräte auswählen. Dashinger zeigt je nach Gerät einen Schalter, Knöpfe, eine Auswahl, ein Kamerabild oder den Wert.

## Energie

SOLASI ist nicht nötig. Jeder Leistungssensor aus Home Assistant reicht. Findet der Assistent passende Sensoren, schlägt er sie gleich vor. Ist SOLASI installiert, übernimmt Dashinger dessen Werte von selbst.

Leistungen ordnest du unter **Einstellungen > Energie** zu. Tageswerte und Vergleiche kommen aus den Zählern im Energie-Dashboard von Home Assistant.

## Dazu installieren

Unter **Einstellungen > Module** führen Knöpfe zu SOLASI, PrintDock, Hcalory und Nullwatt. Installiert wird in Home Assistant selbst, dafür braucht es Home Assistant OS.

## Wandtablet

Auf dem Tablet unter **Einstellungen > Dieses Gerät > Als Wandtablet verwenden**. Vollbild startet nach der ersten Berührung. „Bildschirm anlassen“ geht nur über https.

- **Android:** Am zuverlässigsten läuft ein fest montiertes Tablet mit dem Fully Kiosk Browser.
- **iPad:** Dashinger zum Home-Bildschirm hinzufügen und den „Geführten Zugriff“ einschalten.

Dort stellst du auch die Sprache ein und was auf diesem Gerät auf der Startseite steht.

## Kalender

Unter **Einstellungen > Kalender** einen oder mehrere Kalender aus Home Assistant wählen.

## Hinweise

Unter **Einstellungen > Hinweise**:

- **Regen bei offenem Fenster** braucht eine Wetterquelle und Fensterkontakte, die Räumen zugeordnet sind.
- **Geräte mit Fertigmeldung** brauchen eine Steckdose mit Leistungsmessung. Meldet die Maschine zu früh „fertig“, die Ruhezeit erhöhen.
- **Tonne rausstellen** nutzt die Quellen aus dem Modul Müll.
- **Mitteilungen aufs Handy** gehen über die Home-Assistant-App.

## Sicherung

Unter **Einstellungen > Sicherung** lädst du deinen Aufbau herunter und spielst ihn wieder ein. Passwörter sind nicht enthalten.

## Hilfe

Fehler und Wünsche bitte auf [GitHub](https://github.com/Codegulasch/Dashinger/issues/new/choose) melden. Das Protokoll der App hilft dabei.

---

## English

### First start

Start the app, turn on “Show in sidebar” and open Dashinger. The assistant takes over the areas from Home Assistant as rooms. Choose floor or outdoor area for each room, then the modules you need.

The interface follows the browser language. Change it under **Settings > This device**.

### On phone and tablet

1. In Dashinger **Settings > Phone and tablet > Enable access**.
2. Restart Home Assistant.
3. [Add the “Dashinger” integration](https://my.home-assistant.io/redirect/config_flow_start/?domain=dashinger).
4. Scan the QR code, sign in and add the page to your home screen.

Dashinger is then at `https://YOUR-HOME-ASSISTANT/api/dashinger/`. Every Home Assistant account can sign in there. Installing on Android needs an https address.

Enabling creates the folder `custom_components/dashinger`; only for that the app needs write access to the configuration folder. Disabling removes it.

### Music

Every Home Assistant player appears by itself. Choose which ones to see and their names under **Settings > Music and media**.

**Spotify** needs Premium and your own free developer app: create it on [developer.spotify.com](https://developer.spotify.com/dashboard), use `https://my.home-assistant.io/redirect/oauth` as redirect URI and “Web API” as API, then [add Spotify to Home Assistant](https://my.home-assistant.io/redirect/config_flow_start/?domain=spotify).

**Alexa:** [add “Alexa Devices”](https://my.home-assistant.io/redirect/config_flow_start/?domain=alexa_devices) for volume, music requests and announcements. “Alexa Media Player” from HACS works too. Announcements on other speakers need text-to-speech in Home Assistant.

### Own tiles

Under **Settings > Own tiles** create a group, choose a place and pick devices.

### Energy

SOLASI is not required; any power sensor from Home Assistant will do. Assign them under **Settings > Energy**. Daily values and comparisons come from the meters in the Home Assistant energy dashboard.

### Wall tablet

On the tablet go to **Settings > This device > Use as wall tablet**. Full screen starts after the first tap. “Keep screen on” needs https.

- **Android:** a permanently mounted tablet runs most reliably with Fully Kiosk Browser.
- **iPad:** add Dashinger to the home screen and turn on Guided Access.

### Calendar

Choose one or more Home Assistant calendars under **Settings > Calendar**.

### Alerts

Under **Settings > Alerts**: rain while a window is open (needs weather and window contacts assigned to rooms), appliances that report when done (needs a plug with power metering; raise the idle time if it reports too early), bins out (uses the Waste module) and phone notifications through the Home Assistant app.

### Add-ons, backup, help

**Settings > Modules** has buttons for SOLASI, PrintDock, Hcalory and Nullwatt (needs Home Assistant OS). **Settings > Backup** downloads and restores your setup, without passwords. Report bugs and wishes on [GitHub](https://github.com/Codegulasch/Dashinger/issues/new/choose).
