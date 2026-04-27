import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";

import type { Stop, TripPlan } from "@/types";
import { formatClock, formatDuration, formatMiles } from "@/lib/format";

interface MapViewProps {
  plan: TripPlan;
}

const STOP_LABELS: Record<Stop["kind"], string> = {
  origin: "S",
  pickup: "P",
  dropoff: "D",
  fuel: "F",
  break: "B",
  rest: "R",
  restart: "RS",
  destination: "✓",
  stop: "·",
};

function makeIcon(stop: Stop): L.DivIcon {
  const html = `<div class="eld-marker kind-${stop.kind}">${STOP_LABELS[stop.kind] ?? "·"}</div>`;
  return L.divIcon({
    html,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    className: "",
  });
}

function FitToBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points.map((p) => L.latLng(p[0], p[1])));
    map.fitBounds(bounds, { padding: [60, 60], animate: true, duration: 1.2 });
  }, [map, points]);
  return null;
}

export function MapView({ plan }: MapViewProps) {
  const allPoints = useMemo<[number, number][]>(() => {
    return plan.route.legs.flatMap((leg) => leg.geometry as [number, number][]);
  }, [plan]);

  const center = useMemo<[number, number]>(() => {
    if (allPoints.length === 0) return [39.8283, -98.5795]; // US center
    const mid = allPoints[Math.floor(allPoints.length / 2)];
    return mid;
  }, [allPoints]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-card border border-white/5 bg-ink-900">
      <MapContainer
        center={center}
        zoom={5}
        scrollWheelZoom
        className="h-full w-full"
        zoomControl
      >
        <TileLayer
          attribution="© <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> · © <a href='https://carto.com/attributions'>CARTO</a>"
          url="https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png"
        />
        <TileLayer
          attribution=""
          url="https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png"
        />

        {plan.route.legs.map((leg, i) => (
          <Polyline
            key={i}
            positions={leg.geometry as [number, number][]}
            pathOptions={{
              color: i === 0 ? "#ffae45" : "#4dc9b8",
              weight: 4,
              opacity: 0.9,
              lineCap: "round",
              lineJoin: "round",
              dashArray: i === 0 ? undefined : "1 8",
            }}
          />
        ))}

        {plan.stops.map((stop, i) => (
          <Marker
            key={`${stop.minute}-${i}`}
            position={stop.coordinates as [number, number]}
            icon={makeIcon(stop)}
          >
            <Popup>
              <div className="min-w-[180px] space-y-1.5">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-ink-300">
                  <span>{stop.kind}</span>
                  <span>·</span>
                  <span>day {Math.floor(stop.minute / 1440) + 1}</span>
                  <span>·</span>
                  <span>{formatClock(stop.minute)}</span>
                </div>
                <div className="font-display text-base text-ink-100">{stop.label}</div>
                <div className="text-xs text-ink-300">{stop.subtitle}</div>
                {stop.duration_minutes > 0 ? (
                  <div className="font-mono text-[11px] uppercase tracking-widest text-amber-500">
                    duration · {formatDuration(stop.duration_minutes)}
                  </div>
                ) : null}
              </div>
            </Popup>
          </Marker>
        ))}

        <FitToBounds points={allPoints} />
      </MapContainer>

      <div className="pointer-events-none absolute left-4 top-4 z-[400] flex flex-col gap-1 rounded-xl border border-white/10 bg-ink-950/70 px-3 py-2 backdrop-blur">
        <div className="font-mono text-[10px] uppercase tracking-widest text-ink-400">
          Route · {plan.route.provider}
        </div>
        <div className="font-display text-lg text-ink-100">
          {formatMiles(plan.route.total_distance_miles)} mi
        </div>
      </div>
    </div>
  );
}
