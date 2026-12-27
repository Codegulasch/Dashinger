# Dashinger

**English** · [Deutsch](README.de.md)

**The dashboard that shows your home.** Dashinger turns Home Assistant into a picture of your house: where the power comes from, which lights are on, which window is open, what is running. A Codegulasch project.

<img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/tag.webp" alt="Dashinger in time lapse: a June day from morning to night" width="800">

**[Try it in your browser](https://codegulasch.github.io/Dashinger/en.html#vorschau)** · [Install](#installation-in-home-assistant) · [Manual](https://github.com/Codegulasch/Dashinger/blob/main/DOCS.md) · [Changes](https://github.com/Codegulasch/Dashinger/blob/main/CHANGELOG.md)

> **Public testing.** Dashinger works but is still young. Download your setup now and then under “Settings > Backup”. [Bugs and wishes](https://github.com/Codegulasch/Dashinger/issues/new/choose) are welcome.

## What it does

| Rooms | Energy | Music | Own tiles |
| :-: | :-: | :-: | :-: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/raeume-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/raeume-hell.webp" alt="Floor plan with lights and temperatures" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/energie-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/energie-hell.webp" alt="Solar, battery, grid and consumption" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/musik-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/musik-hell.webp" alt="Cover, volume and devices" width="190"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/kacheln-dunkel.webp"><img src="https://raw.githubusercontent.com/Codegulasch/Dashinger/main/docs/bilder/kacheln-hell.webp" alt="Blinds, front door, scene, sensors" width="190"></picture> |

- **Rooms** as a floor plan with lights, switches, heating and windows, by floor and outdoor area
- **Energy and water** with daily curve, solar forecast and comparisons over week, month and year
- **Music** on every Home Assistant player. Browse Spotify, ask Alexa for music, make announcements
- **Your own tiles** for blinds, locks, scenes, cameras, vacuum robots and any sensor
- **Calendar** from Home Assistant and **alerts**: rain while a window is open, laundry done, bins out, optionally as a notification on your phone
- **Wall tablet mode** with full screen and dimming, plus a separate home page per device
- English and German
- **Own app on phone and tablet**, also away from home, through your existing Home Assistant address
- **Modules you can turn off:** energy, water, weather, calendar, music, waste, phone (FRITZ!Box), 3D printing (PrintDock), terrarium (Terrarion)
- Light and dark, optionally following the real sun. Everything is set in the interface, no YAML files

## Installation in Home Assistant

For Home Assistant OS. No token needed.

[![Add repository to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FCodegulasch%2FDashinger)

1. Add the repository with the button. By hand: **Settings > Apps > App store**, the three dots at the top right, **Repositories**, `https://github.com/Codegulasch/Dashinger`.
2. Install and start **Dashinger**.
3. Turn on “Show in sidebar” and open it. The assistant takes over your rooms.

How to get Dashinger onto your phone and connect Spotify and Alexa is described in the [manual](https://github.com/Codegulasch/Dashinger/blob/main/DOCS.md).

## Installation with Docker

You need Docker or something that accepts Docker Compose files (for example TrueNAS).

1. Create a folder and clone this repo into it:
   ```
   git clone https://github.com/Codegulasch/Dashinger dashinger
   ```
2. The container runs as user 568 and needs write access to the `daten` subfolder:
   ```
   sudo chown -R 568:568 dashinger/daten
   ```
3. Adjust the path `/pfad/zu/dashinger` in `compose.yaml` and start:
   ```
   docker compose up -d
   ```
4. Open `http://ADDRESS:8190` and enter the address and token of Home Assistant. You get the token in your Home Assistant profile under **Security > Long-lived access tokens**.

## Updating

As a Home Assistant app, updates come through Home Assistant. With Docker use **Settings > Update** in Dashinger. A password must be set, because whoever installs code can reach the token.

## Contributing

```
npm install
npm test
npm run spielhaus   # fake Home Assistant to try things out
npm run webseite    # build website and preview into docs/
```

The source code and comments are in German. UI texts are German in the source, English lives in `web/js/en.js`.

## Licence

[GNU AGPL 3.0](LICENSE). Includes [Preact, htm and qrcode-generator](web/lib) and the [Geist](web/schrift) font (OFL).
