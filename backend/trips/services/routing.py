"""Routing between geographic points.

Primary provider: OpenRouteService (HGV / driving-hgv profile, requires API key).
Fallback:        OSRM public demo (driving profile, no API key).

Both return route geometry (a list of [lat, lon] points) and total distance/
duration. The HOS planner uses distance — duration from the routing service is
ignored in favour of the configured average truck speed so daily-log math stays
consistent with the user's driver assumptions.
"""
from __future__ import annotations

from dataclasses import dataclass
import logging

import requests
from django.conf import settings

from .geocoding import GeoPoint

log = logging.getLogger(__name__)

ORS_URL = "https://api.openrouteservice.org/v2/directions/driving-hgv/geojson"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
TIMEOUT_SECONDS = 20

METERS_PER_MILE = 1609.344

DEFAULT_HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; eld-trip-planner/1.0; "
        "+https://github.com/your-org/eld-trip-planner)"
    ),
    "Accept": "application/json",
    "Accept-Language": "en",
}


class RoutingError(Exception):
    """Raised when no route can be computed between two points."""


@dataclass(frozen=True)
class Route:
    distance_miles: float
    duration_seconds: float
    # geometry is a list of [latitude, longitude] pairs forming a polyline.
    geometry: list[list[float]]
    provider: str

    @property
    def distance_meters(self) -> float:
        return self.distance_miles * METERS_PER_MILE


def route_between(origin: GeoPoint, destination: GeoPoint) -> Route:
    """Try OpenRouteService first; fall back to OSRM if it fails or is unconfigured."""
    if settings.OPENROUTESERVICE_API_KEY:
        try:
            return _route_via_ors(origin, destination)
        except RoutingError as exc:
            log.warning("ORS routing failed (%s); falling back to OSRM.", exc)

    return _route_via_osrm(origin, destination)


def _route_via_ors(origin: GeoPoint, destination: GeoPoint) -> Route:
    payload = {
        "coordinates": [list(origin.lonlat), list(destination.lonlat)],
        "units": "mi",
        "instructions": False,
    }
    headers = {
        **DEFAULT_HTTP_HEADERS,
        "Authorization": settings.OPENROUTESERVICE_API_KEY,
        "Content-Type": "application/json",
        # ORS is strict about Accept headers on the /geojson endpoint.
        "Accept": "application/geo+json, application/json",
    }
    try:
        response = requests.post(ORS_URL, json=payload, headers=headers, timeout=TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        raise RoutingError(f"OpenRouteService unreachable: {exc}") from exc

    if response.status_code != 200:
        snippet = (response.text or "")[:200]
        raise RoutingError(f"OpenRouteService HTTP {response.status_code}: {snippet}")

    data = response.json() or {}
    features = data.get("features") or []
    if not features:
        raise RoutingError("OpenRouteService returned no route features.")

    feature = features[0]
    geometry = feature.get("geometry", {}).get("coordinates") or []
    summary = feature.get("properties", {}).get("summary") or {}

    distance = float(summary.get("distance", 0.0))   # already in miles (units=mi)
    duration = float(summary.get("duration", 0.0))   # seconds

    return Route(
        distance_miles=distance,
        duration_seconds=duration,
        geometry=[[lat, lon] for lon, lat in geometry],
        provider="openrouteservice",
    )


def _route_via_osrm(origin: GeoPoint, destination: GeoPoint) -> Route:
    coords = f"{origin.longitude},{origin.latitude};{destination.longitude},{destination.latitude}"
    url = f"{OSRM_URL}/{coords}"
    try:
        response = requests.get(
            url,
            params={"overview": "full", "geometries": "geojson", "steps": "false"},
            headers=DEFAULT_HTTP_HEADERS,
            timeout=TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        raise RoutingError(f"OSRM unreachable: {exc}") from exc

    if response.status_code != 200:
        snippet = (response.text or "")[:200]
        raise RoutingError(f"OSRM HTTP {response.status_code}: {snippet}")

    data = response.json() or {}
    if data.get("code") != "Ok":
        raise RoutingError(f"OSRM error: {data.get('message') or data.get('code')}")

    routes = data.get("routes") or []
    if not routes:
        raise RoutingError("OSRM returned no routes.")

    route = routes[0]
    geometry = route.get("geometry", {}).get("coordinates") or []
    distance_meters = float(route.get("distance") or 0.0)
    duration_seconds = float(route.get("duration") or 0.0)

    return Route(
        distance_miles=distance_meters / METERS_PER_MILE,
        duration_seconds=duration_seconds,
        geometry=[[lat, lon] for lon, lat in geometry],
        provider="osrm",
    )


def interpolate_along_route(geometry: list[list[float]], fraction: float) -> list[float]:
    """Return [lat, lon] approximately `fraction` of the way along the polyline.

    Uses cumulative segment distances on the simple Euclidean approximation
    (good enough at trucking scales for marker placement on the map).
    """
    if not geometry:
        return [0.0, 0.0]
    if len(geometry) == 1 or fraction <= 0:
        return geometry[0]
    if fraction >= 1:
        return geometry[-1]

    segment_lengths: list[float] = []
    for i in range(len(geometry) - 1):
        lat1, lon1 = geometry[i]
        lat2, lon2 = geometry[i + 1]
        segment_lengths.append(((lat2 - lat1) ** 2 + (lon2 - lon1) ** 2) ** 0.5)

    total = sum(segment_lengths) or 1.0
    target = fraction * total
    travelled = 0.0

    for i, length in enumerate(segment_lengths):
        if travelled + length >= target:
            local = (target - travelled) / length if length else 0.0
            lat1, lon1 = geometry[i]
            lat2, lon2 = geometry[i + 1]
            return [lat1 + (lat2 - lat1) * local, lon1 + (lon2 - lon1) * local]
        travelled += length

    return geometry[-1]
