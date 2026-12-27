"""Wo die App zu finden ist. Die Datei schreibt die App selbst neben die Integration."""

import json
from pathlib import Path

DATEI = Path(__file__).with_name("verbindung.json")


def lesen() -> dict | None:
    """Adresse und Schlüssel der App, oder None."""
    try:
        daten = json.loads(DATEI.read_text(encoding="utf-8"))
        return {"host": str(daten["host"]), "port": int(daten["port"]), "schluessel": str(daten["schluessel"])}
    except (OSError, ValueError, KeyError, TypeError):
        return None
