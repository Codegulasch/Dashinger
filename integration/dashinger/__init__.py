"""Macht Dashinger unter der Adresse von Home Assistant erreichbar."""

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady

from .const import DOMAIN
from .verbindung import lesen
from .wege import WEGE


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Wege einmal anmelden, Verbindungsdaten bei jedem Laden neu holen."""
    verbindung = await hass.async_add_executor_job(lesen)
    if verbindung is None:
        raise ConfigEntryNotReady("Die Dashinger-App hat noch keine Verbindungsdaten hinterlegt.")
    erstmals = DOMAIN not in hass.data
    hass.data[DOMAIN] = {**verbindung, "geheimnis": entry.data["geheimnis"]}
    if erstmals:
        for weg in WEGE:
            hass.http.register_view(weg())
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Wege lassen sich nicht abmelden, ohne Daten antworten sie nicht mehr."""
    hass.data[DOMAIN] = None
    return True
