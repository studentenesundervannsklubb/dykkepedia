"use client";

import { Marker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { createMap, type MapLibreMap } from "@/components/map/gl";
import { MapBoundary } from "@/components/map/map-boundary";

const NORWAY: [number, number] = [64.5, 12];

type Props = { lat: number | null; lon: number | null; onChange: (lat: number, lon: number) => void };

/** Click or drag the pin to set a place's position. Load with `ssr: false`. */
export default function PositionMap(props: Props) {
  return (
    <MapBoundary className="h-72 rounded-lg border border-dashed border-border">
      <PinMap {...props} />
    </MapBoundary>
  );
}

function PinMap({ lat, lon, onChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });
  const start = useRef({ lat, lon });

  useEffect(() => {
    const { lat: startLat, lon: startLon } = start.current;
    const placed = startLat !== null && startLon !== null;
    const map = createMap(container.current!, { center: placed ? [startLat, startLon] : NORWAY, zoom: placed ? 13 : 4, cooperative: true });
    mapRef.current = map;
    const pin = new Marker({ color: "#0b1f4d", draggable: true });
    if (placed) pin.setLngLat([startLon, startLat]).addTo(map);
    pin.on("dragend", () => {
      const { lat: next, lng } = pin.getLngLat();
      report.current(round(next), round(lng));
    });
    map.on("click", (event) => {
      pin.setLngLat(event.lngLat).addTo(map);
      report.current(round(event.lngLat.lat), round(event.lngLat.lng));
    });
    marker.current = pin;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Typed coordinates move the pin.
  useEffect(() => {
    const map = mapRef.current;
    const pin = marker.current;
    if (!map || !pin || lat === null || lon === null) return;
    const current = pin.getLngLat?.();
    if (current && Math.abs(current.lat - lat) < 1e-7 && Math.abs(current.lng - lon) < 1e-7) return;
    pin.setLngLat([lon, lat]).addTo(map);
    map.easeTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), 12), duration: 400 });
  }, [lat, lon]);

  return <div ref={container} className="h-72 w-full overflow-hidden rounded-lg border border-border" role="application" aria-label="Kart: klikk for å sette posisjonen" />;
}

/** Five decimals: about a metre. */
const round = (value: number) => Math.round(value * 1e5) / 1e5;
