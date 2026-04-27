"""Forward-geocoding with provider chain.

Order of attempts:
  1. OpenRouteService Pelias  (uses OPENROUTESERVICE_API_KEY — most reliable)
  2. Photon (Komoot)          (free, no key, OSM-backed)
  3. Nominatim                (last resort; rate-limited and 403s often)

Each provider raises GeocodingError on failure; we fall through to the next.
A `GeocodingError` only escapes if every provider fails or returns no result.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable
import logging

import requests
from django.conf import settings

log = logging.getLogger(__name__)

ORS_GEOCODE_URL = "https://api.openrouteservice.org/geocode/search"
PHOTON_URL = "https://photon.komoot.io/api"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
TIMEOUT_SECONDS = 10

# A realistic, polite User-Agent. Some upstream CDNs (Cloudflare, Akamai)
# automatically reject requests with the default `python-requests/x.y` UA.
DEFAULT_HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; eld-trip-planner/1.0; "
        "+https://github.com/your-org/eld-trip-planner)"
    ),
    "Accept": "application/json",
    "Accept-Language": "en",
}


class GeocodingError(Exception):
    """Raised when a location cannot be resolved to coordinates."""


@dataclass(frozen=True)
class GeoPoint:
    label: str
    display_name: str
    latitude: float
    longitude: float

    @property
    def lonlat(self) -> tuple[float, float]:
        return (self.longitude, self.latitude)


def geocode(query: str) -> GeoPoint:
    """Resolve a free-text location to coordinates by trying providers in order."""
    cleaned = (query or "").strip()
    if not cleaned:
        raise GeocodingError("Location is empty.")

    providers: list[tuple[str, Callable[[str], GeoPoint]]] = []
    if settings.OPENROUTESERVICE_API_KEY:
        providers.append(("openrouteservice", _geocode_via_ors))
    providers.append(("photon", _geocode_via_photon))
    providers.append(("nominatim", _geocode_via_nominatim))

    last_error: str | None = None
    for name, fn in providers:
        try:
            return fn(cleaned)
        except GeocodingError as exc:
            log.info("Geocoder %s failed for %r: %s", name, cleaned, exc)
            last_error = str(exc)

    raise GeocodingError(
        f"Could not resolve '{cleaned}'. {last_error or 'All geocoders failed.'} "
        "Try a more specific address (e.g. 'Chicago, IL, USA')."
    )


# ── Providers ────────────────────────────────────────────────────────────────
def _geocode_via_ors(query: str) -> GeoPoint:
    try:
        response = requests.get(
            ORS_GEOCODE_URL,
            params={
                "api_key": settings.OPENROUTESERVICE_API_KEY,
                "text": query,
                "size": 1,
            },
            headers=DEFAULT_HTTP_HEADERS,
            timeout=TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        raise GeocodingError(f"OpenRouteService geocoding unreachable: {exc}") from exc

    if response.status_code != 200:
        snippet = (response.text or "")[:120]
        raise GeocodingError(f"OpenRouteService geocoding HTTP {response.status_code}: {snippet}")

    data = response.json() or {}
    features = data.get("features") or []
    if not features:
        raise GeocodingError("OpenRouteService returned no result.")

    feature = features[0]
    coords = feature.get("geometry", {}).get("coordinates") or []
    if len(coords) < 2:
        raise GeocodingError("OpenRouteService returned malformed coordinates.")
    props = feature.get("properties") or {}
    label = props.get("label") or props.get("name") or query

    return GeoPoint(
        label=query,
        display_name=label,
        longitude=float(coords[0]),
        latitude=float(coords[1]),
    )


def _geocode_via_photon(query: str) -> GeoPoint:
    try:
        response = requests.get(
            PHOTON_URL,
            params={"q": query, "limit": 1},
            headers=DEFAULT_HTTP_HEADERS,
            timeout=TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        raise GeocodingError(f"Photon unreachable: {exc}") from exc

    if response.status_code != 200:
        raise GeocodingError(f"Photon HTTP {response.status_code}.")

    data = response.json() or {}
    features = data.get("features") or []
    if not features:
        raise GeocodingError("Photon returned no result.")

    feature = features[0]
    coords = feature.get("geometry", {}).get("coordinates") or []
    if len(coords) < 2:
        raise GeocodingError("Photon returned malformed coordinates.")
    props = feature.get("properties") or {}
    label = ", ".join(
        str(p) for p in (
            props.get("name"), props.get("city"), props.get("state"), props.get("country"),
        ) if p
    ) or query

    return GeoPoint(
        label=query,
        display_name=label,
        longitude=float(coords[0]),
        latitude=float(coords[1]),
    )


def _geocode_via_nominatim(query: str) -> GeoPoint:
    headers = {**DEFAULT_HTTP_HEADERS, "User-Agent": settings.NOMINATIM_USER_AGENT}
    try:
        response = requests.get(
            NOMINATIM_URL,
            params={"q": query, "format": "json", "limit": 1, "addressdetails": 0},
            headers=headers,
            timeout=TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        raise GeocodingError(f"Nominatim unreachable: {exc}") from exc

    if response.status_code != 200:
        raise GeocodingError(f"Nominatim HTTP {response.status_code}.")

    results = response.json() or []
    if not results:
        raise GeocodingError("Nominatim returned no result.")

    top = results[0]
    return GeoPoint(
        label=query,
        display_name=top.get("display_name", query),
        latitude=float(top["lat"]),
        longitude=float(top["lon"]),
    )
