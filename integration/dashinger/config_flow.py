"""Einrichtung mit einem Klick, ohne Eingaben."""

import secrets

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN
from .verbindung import lesen


class DashingerFlow(ConfigFlow, domain=DOMAIN):
    """Legt den einen Eintrag an."""

    VERSION = 1

    async def async_step_user(self, user_input=None) -> ConfigFlowResult:
        """Bestätigen reicht."""
        if await self.hass.async_add_executor_job(lesen) is None:
            return self.async_abort(reason="keine_app")
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Dashinger", data={"geheimnis": secrets.token_hex(32)})
