"""POST /api/plan/ — the only application endpoint.

The handler:
  1. Validates inputs.
  2. Geocodes the three locations.
  3. Routes (current → pickup) and (pickup → dropoff).
  4. Runs the HOS planner over the resulting distances.
  5. Builds daily logs.
  6. Returns a single JSON document the frontend can render directly.
"""
from __future__ import annotations

import logging

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .serializers import TripPlanRequestSerializer
from .services.geocoding import GeoPoint, GeocodingError, geocode
from .services.hos_planner import DutyStatus, Event, plan_trip
from .services.log_builder import build_daily_logs
from .services.routing import Route, RoutingError, interpolate_along_route, route_between

log = logging.getLogger(__name__)


@api_view(["POST"])
def plan_trip_view(request):
    serializer = TripPlanRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    try:
        current = geocode(data["current_location"])
        pickup = geocode(data["pickup_location"])
        dropoff = geocode(data["dropoff_location"])
    except GeocodingError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    try:
        leg1 = route_between(current, pickup)
        leg2 = route_between(pickup, dropoff)
    except RoutingError as exc:
        log.exception("Routing failure")
        return Response(
            {"detail": f"Could not compute a route: {exc}"},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    plan = plan_trip(
        leg1_miles=leg1.distance_miles,
        leg2_miles=leg2.distance_miles,
        cycle_used_hours=data["cycle_used_hours"],
        start_hour=data["start_hour"],
    )
    daily_logs = build_daily_logs(plan.events)

    payload = {
        "inputs": {
            "current_location": data["current_location"],
            "pickup_location": data["pickup_location"],
            "dropoff_location": data["dropoff_location"],
            "cycle_used_hours": data["cycle_used_hours"],
            "start_hour": data["start_hour"],
        },
        "locations": {
            "current": _serialize_geopoint(current),
            "pickup": _serialize_geopoint(pickup),
            "dropoff": _serialize_geopoint(dropoff),
        },
        "route": {
            "legs": [
                _serialize_route(leg1, label="Current → Pickup"),
                _serialize_route(leg2, label="Pickup → Drop-off"),
            ],
            "total_distance_miles": round(leg1.distance_miles + leg2.distance_miles, 1),
            "provider": leg1.provider,
        },
        "summary": {
            "total_distance_miles": plan.total_distance_miles,
            "driving_minutes": plan.total_driving_minutes,
            "on_duty_minutes": plan.total_on_duty_minutes,
            "off_duty_minutes": plan.total_off_duty_minutes,
            "cycle_used_minutes_at_end": plan.cycle_used_minutes_at_end,
            "days_required": plan.days_required,
            "trip_duration_minutes": (plan.events[-1].end_minute - plan.events[0].start_minute) if plan.events else 0,
        },
        "stops": _build_stops(plan.events, leg1, leg2, current, pickup, dropoff),
        "daily_logs": [d.to_dict() for d in daily_logs],
    }
    return Response(payload)


def _serialize_geopoint(point: GeoPoint) -> dict:
    return {
        "label": point.label,
        "display_name": point.display_name,
        "latitude": point.latitude,
        "longitude": point.longitude,
    }


def _serialize_route(route: Route, *, label: str) -> dict:
    return {
        "label": label,
        "distance_miles": round(route.distance_miles, 1),
        "duration_seconds": route.duration_seconds,
        "geometry": route.geometry,
    }


def _build_stops(
    events: list[Event],
    leg1: Route,
    leg2: Route,
    current: GeoPoint,
    pickup: GeoPoint,
    dropoff: GeoPoint,
) -> list[dict]:
    """Surface only the non-driving events as map markers."""
    stops: list[dict] = []
    stops.append({
        "kind": "origin",
        "label": "Trip start",
        "subtitle": current.display_name,
        "minute": events[0].start_minute if events else 0,
        "duration_minutes": 0,
        "coordinates": [current.latitude, current.longitude],
    })

    for event in events:
        if event.status == DutyStatus.DRIVING:
            continue
        geom = leg1.geometry if event.leg == 1 else leg2.geometry
        coords = interpolate_along_route(geom, event.leg_position)
        stops.append({
            "kind": _stop_kind(event.label),
            "label": event.label,
            "subtitle": _stop_subtitle(event, current, pickup, dropoff),
            "minute": event.start_minute,
            "duration_minutes": event.duration_minutes,
            "coordinates": coords,
        })

    stops.append({
        "kind": "destination",
        "label": "Drop-off complete",
        "subtitle": dropoff.display_name,
        "minute": events[-1].end_minute if events else 0,
        "duration_minutes": 0,
        "coordinates": [dropoff.latitude, dropoff.longitude],
    })
    return stops


def _stop_kind(label: str) -> str:
    if "Pickup" in label:
        return "pickup"
    if "Drop-off" in label:
        return "dropoff"
    if "Fuel" in label:
        return "fuel"
    if "30-minute" in label:
        return "break"
    if "10-hour" in label:
        return "rest"
    if "34-hour" in label:
        return "restart"
    return "stop"


def _stop_subtitle(event: Event, current: GeoPoint, pickup: GeoPoint, dropoff: GeoPoint) -> str:
    if event.label == "Pickup":
        return pickup.display_name
    if event.label == "Drop-off":
        return dropoff.display_name
    return f"Leg {event.leg} · {int(event.leg_position * 100)}% along"
