# Dashinger einrichten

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

## Sicherung

Unter **Einstellungen > Sicherung** lädst du deinen Aufbau herunter und spielst ihn wieder ein. Passwörter sind nicht enthalten.

## Hilfe

Fehler und Wünsche bitte auf [GitHub](https://github.com/Codegulasch/Dashinger/issues/new/choose) melden. Das Protokoll der App hilft dabei.
