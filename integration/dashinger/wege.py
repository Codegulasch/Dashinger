"""Anmeldung mit dem Home-Assistant-Konto und Durchreichen an die App."""

import asyncio
import hashlib
import hmac
import time

from aiohttp import ClientError, ClientTimeout, web

from homeassistant.components.http import KEY_HASS, KEY_HASS_USER, HomeAssistantView
from homeassistant.components.http.auth import async_user_not_allowed_do_auth
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import DAUER, DOMAIN, KEKS, PFAD

# Diese Dateien brauchen Handys schon vor der Anmeldung, sie verraten nichts.
OFFEN = {"dashinger.webmanifest", "symbol-180.png", "symbol-192.png", "symbol-512.png", "symbol.svg", "stil.css"}
ANFRAGE = ("Content-Type", "Accept", "If-None-Match", "X-Dashinger")
ANTWORT = ("Content-Type", "Cache-Control", "ETag", "Content-Security-Policy", "Content-Disposition", "X-Content-Type-Options", "Referrer-Policy")
RICHTLINIE = "default-src 'self'; style-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"

VORLAGE = """<!doctype html>
<html lang="{sprache}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Dashinger">
<link rel="manifest" href="dashinger.webmanifest">
<link rel="apple-touch-icon" href="symbol-180.png">
<link rel="stylesheet" href="stil.css">
<title>Dashinger</title></head>
<body><main class="seite himmel schmal anmeldung"><h1 class="titel">Dashinger.</h1>
<p class="still" id="text">{text}</p>
<button class="knopf voll" id="los">{knopf}</button></main>
<script src="anmeldung.js"></script></body></html>"""


def _seite(request: web.Request) -> str:
    """Die Anmeldeseite in der Sprache des Browsers."""
    if request.headers.get("Accept-Language", "de").lower().startswith("de"):
        return VORLAGE.format(sprache="de", text="Melde dich mit deinem Home-Assistant-Konto an.", knopf="Anmelden")
    return VORLAGE.format(sprache="en", text="Sign in with your Home Assistant account.", knopf="Sign in")


# Der übliche Anmeldeweg von Home Assistant. Die Schlüssel werden nur kurz gebraucht und gleich widerrufen.
SKRIPT = """'use strict';
(async () => {
  const basis = location.origin + '/api/dashinger/', kunde = location.origin + '/';
  const text = document.getElementById('text'), los = document.getElementById('los');
  const frage = new URLSearchParams(location.search);
  const de = document.documentElement.lang === 'de';
  los.onclick = () => {
    const stand = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('dashinger-stand', stand);
    location.href = '/auth/authorize?' + new URLSearchParams({ response_type: 'code', client_id: kunde, redirect_uri: basis, state: stand });
  };
  const code = frage.get('code');
  if (!code) return;
  history.replaceState(null, '', basis);
  if (frage.get('state') !== localStorage.getItem('dashinger-stand')) return;
  localStorage.removeItem('dashinger-stand');
  los.hidden = true; text.textContent = de ? 'Einen Moment …' : 'One moment …';
  try {
    const a = await fetch('/auth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: kunde }) });
    if (!a.ok) throw new Error();
    const t = await a.json();
    const b = await fetch(basis + 'anmelden', { method: 'POST', headers: { Authorization: 'Bearer ' + t.access_token } });
    await fetch('/auth/token', { method: 'POST', body: new URLSearchParams({ action: 'revoke', token: t.refresh_token }) });
    if (!b.ok) throw new Error();
    location.replace(basis);
  } catch {
    los.hidden = false; text.textContent = de ? 'Das hat nicht geklappt. Bitte noch einmal anmelden.' : 'That did not work. Please sign in again.';
  }
})();
"""


def _zeichen(geheimnis: str, inhalt: str) -> str:
    return hmac.new(geheimnis.encode(), inhalt.encode(), hashlib.sha256).hexdigest()


def _setzen(antwort: web.StreamResponse, request: web.Request, geheimnis: str, nutzer: str) -> None:
    inhalt = f"{nutzer}.{int(time.time()) + DAUER}"
    antwort.set_cookie(KEKS, f"{inhalt}.{_zeichen(geheimnis, inhalt)}", max_age=DAUER, path=PFAD, httponly=True, samesite="Lax", secure=request.secure)


async def _nutzer(request: web.Request, geheimnis: str):
    """Der angemeldete Nutzer. Gesperrte und gelöschte Konten fallen sofort raus."""
    teile = request.cookies.get(KEKS, "").split(".")
    if len(teile) != 3 or not hmac.compare_digest(teile[2].encode(), _zeichen(geheimnis, f"{teile[0]}.{teile[1]}").encode()):
        return None
    if not teile[1].isdigit() or int(teile[1]) < time.time():
        return None
    hass = request.app[KEY_HASS]
    nutzer = await hass.auth.async_get_user(teile[0])
    if nutzer is None or async_user_not_allowed_do_auth(hass, nutzer, request):
        return None
    return nutzer


def _daten(request: web.Request) -> dict:
    daten = request.app[KEY_HASS].data.get(DOMAIN)
    if not daten:
        raise web.HTTPNotFound
    return daten


class Anmelden(HomeAssistantView):
    """Tauscht eine gültige Anmeldung von Home Assistant gegen den Keks."""

    url = f"{PFAD}/anmelden"
    name = "api:dashinger:anmelden"

    async def post(self, request: web.Request) -> web.Response:
        """Die Prüfung samt Zwei-Faktor hat Home Assistant schon gemacht."""
        daten = _daten(request)
        antwort = web.json_response({"ok": True})
        _setzen(antwort, request, daten["geheimnis"], request[KEY_HASS_USER].id)
        return antwort


class Kurz(HomeAssistantView):
    """Kurze Adressen führen zur richtigen."""

    url = PFAD
    extra_urls = ["/dashinger", "/dashinger/"]
    name = "dashinger:kurz"
    requires_auth = False

    async def get(self, request: web.Request) -> web.Response:
        """Weiterleiten."""
        _daten(request)
        raise web.HTTPFound(f"{PFAD}/")


class Durchreichen(HomeAssistantView):
    """Alles Weitere kommt aus der App, aber nur für Angemeldete."""

    url = PFAD + "/{path:.*}"
    name = "api:dashinger:app"
    requires_auth = False

    async def get(self, request: web.Request, path: str) -> web.StreamResponse:
        """Seiten, Dateien und der Datenstrom."""
        return await self._weiter(request, path)

    async def post(self, request: web.Request, path: str) -> web.StreamResponse:
        """Schalten."""
        return await self._weiter(request, path)

    async def put(self, request: web.Request, path: str) -> web.StreamResponse:
        """Einstellungen."""
        return await self._weiter(request, path)

    async def _weiter(self, request: web.Request, path: str) -> web.StreamResponse:
        daten = _daten(request)
        if ".." in path.split("/"):
            raise web.HTTPNotFound
        nutzer = await _nutzer(request, daten["geheimnis"])
        if nutzer is None:
            if request.method == "GET" and path == "":
                return web.Response(text=_seite(request), content_type="text/html", headers={"Content-Security-Policy": RICHTLINIE, "Cache-Control": "no-store"})
            if request.method == "GET" and path == "anmeldung.js":
                return web.Response(text=SKRIPT, content_type="text/javascript", headers={"Cache-Control": "no-store"})
            if not (request.method == "GET" and (path in OFFEN or path.startswith("schrift/"))):
                return web.json_response({"fehler": "Bitte anmelden.", "anmelden": True}, status=401)

        kopf = {name: request.headers[name] for name in ANFRAGE if name in request.headers}
        kopf["X-Dashinger-Schluessel"] = daten["schluessel"]
        kopf["X-Forwarded-Proto"] = "https" if request.secure else "http"
        ziel = f"http://{daten['host']}:{daten['port']}/{path}"
        sitzung = async_get_clientsession(request.app[KEY_HASS])
        antwort = None
        try:
            async with sitzung.request(
                request.method, ziel, params=request.query, headers=kopf,
                data=await request.read() if request.method != "GET" else None,
                timeout=ClientTimeout(total=None, sock_connect=10, sock_read=90), allow_redirects=False,
            ) as quelle:
                antwort = web.StreamResponse(status=quelle.status, headers={name: quelle.headers[name] for name in ANTWORT if name in quelle.headers})
                if quelle.headers.get("Content-Type", "").startswith("text/event-stream"):
                    antwort.headers["X-Accel-Buffering"] = "no"
                if nutzer is not None and path == "":
                    _setzen(antwort, request, daten["geheimnis"], nutzer.id)
                await antwort.prepare(request)
                async for stueck in quelle.content.iter_any():
                    # Beim Datenstrom endet auch eine laufende Verbindung, wenn das Konto gesperrt wird.
                    if path == "api/strom" and await _nutzer(request, daten["geheimnis"]) is None:
                        break
                    await antwort.write(stueck)
        except (ClientError, TimeoutError, ConnectionResetError, asyncio.CancelledError) as fehler:
            if isinstance(fehler, asyncio.CancelledError):
                raise
            if antwort is None or not antwort.prepared:
                return web.json_response({"fehler": "Die Dashinger-App antwortet nicht."}, status=502)
        return antwort


WEGE = (Anmelden, Kurz, Durchreichen)
