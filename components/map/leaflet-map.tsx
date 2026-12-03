"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, ZoomControl, useMap } from "react-leaflet";
import type { CmasLevel } from "@/lib/cmas";
import type { EntryKind, EntrySummary } from "@/lib/content/types";
import { BASE_LAYERS, type BaseLayer, type Bounds, type MapView } from "@/components/map/layers";

type Props = {
  entries: EntrySummary[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
  onBoundsChange: (bounds: Bounds) => void;
  initialView: MapView;
  focus: { lat: number; lon: number; zoom: number; key: number } | null;
  userPosition: [number, number] | null;
  layer: BaseLayer;
};

// Lucide icon paths (24×24) for each kind.
const KIND_ICON: Record<EntryKind, string> = {
  dive_site:
    '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  wreck: '<path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/>',
  club: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  shop: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/>',
};

const LEVEL_COLOR: Record<CmasLevel, string> = {
  junior: "oklch(var(--level-junior))",
  "1": "oklch(var(--level-1))",
  "2": "oklch(var(--level-2))",
  "3": "oklch(var(--level-3))",
  trimix: "oklch(var(--level-tech))",
  cave: "oklch(var(--level-tech))",
};
const LEVEL_TEXT: Record<CmasLevel, string> = { junior: "J", "1": "1", "2": "2", "3": "3", trimix: "T", cave: "G" };

const iconCache = new Map<string, L.DivIcon>();

function markerIcon(entry: EntrySummary, selected: boolean) {
  const level = entry.level?.min ?? null;
  const key = `${entry.kind}:${level}:${selected}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const badge = level
    ? `<span class="dk-marker__level" style="background:${LEVEL_COLOR[level]}">${LEVEL_TEXT[level]}</span>`
    : "";
  const icon = L.divIcon({
    className: "",
    html: `<span class="dk-marker dk-marker--${entry.kind}" data-selected="${selected}" style="position:relative"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${KIND_ICON[entry.kind]}</svg>${badge}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
  iconCache.set(key, icon);
  return icon;
}

export function LeafletMap({ entries, selected, onSelect, onBoundsChange, initialView, focus, userPosition, layer }: Props) {
  const base = BASE_LAYERS[layer];
  return (
    <MapContainer center={initialView.center} zoom={initialView.zoom} zoomControl={false} className="z-0 h-full w-full" worldCopyJump>
      <TileLayer key={layer} url={base.url} attribution={base.attribution} maxZoom={base.maxZoom} />
      <ZoomControl position="bottomright" />
      <Markers entries={entries} selected={selected} onSelect={onSelect} />
      <ViewEvents onBoundsChange={onBoundsChange} onBackgroundClick={() => onSelect(null)} />
      <Focus focus={focus} />
      <UserMarker position={userPosition} />
    </MapContainer>
  );
}

function Markers({ entries, selected, onSelect }: { entries: EntrySummary[]; selected: string | null; onSelect: (slug: string) => void }) {
  const map = useMap();
  const markers = useRef(new Map<string, { marker: L.Marker; entry: EntrySummary }>());
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  useEffect(() => {
    let group: L.MarkerClusterGroup | null = null;
    let cancelled = false;
    const registry = markers.current;

    (async () => {
      await import("leaflet.markercluster");
      if (cancelled) return;
      group = L.markerClusterGroup({
        chunkedLoading: true,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: (zoom) => (zoom >= 11 ? 28 : 46),
        iconCreateFunction: (cluster) =>
          L.divIcon({ className: "", html: `<span class="dk-cluster">${cluster.getChildCount()}</span>`, iconSize: [38, 38], iconAnchor: [19, 19] }),
      });
      registry.clear();
      for (const entry of entries) {
        if (entry.lat === null || entry.lon === null) continue;
        const marker = L.marker([entry.lat, entry.lon], {
          icon: markerIcon(entry, entry.slug === selectedRef.current),
          title: entry.title,
          alt: entry.title,
          keyboard: true,
          riseOnHover: true,
        });
        marker.on("click", (event) => {
          L.DomEvent.stopPropagation(event);
          selectRef.current(entry.slug);
        });
        marker.on("keypress", (event: L.LeafletKeyboardEvent) => {
          if (event.originalEvent.key === "Enter") selectRef.current(entry.slug);
        });
        registry.set(entry.slug, { marker, entry });
        group.addLayer(marker);
      }
      map.addLayer(group);
    })();

    return () => {
      cancelled = true;
      if (group) map.removeLayer(group);
    };
  }, [entries, map]);

  // Restyle only the markers whose selection state changed.
  const previous = useRef<string | null>(null);
  useEffect(() => {
    for (const slug of [previous.current, selected]) {
      if (!slug) continue;
      const item = markers.current.get(slug);
      if (item) {
        item.marker.setIcon(markerIcon(item.entry, slug === selected));
        if (slug === selected) item.marker.setZIndexOffset(1000);
        else item.marker.setZIndexOffset(0);
      }
    }
    previous.current = selected;
  }, [selected]);

  return null;
}

function ViewEvents({ onBoundsChange, onBackgroundClick }: { onBoundsChange: (bounds: Bounds) => void; onBackgroundClick: () => void }) {
  const map = useMap();
  const boundsRef = useRef(onBoundsChange);
  boundsRef.current = onBoundsChange;
  const clickRef = useRef(onBackgroundClick);
  clickRef.current = onBackgroundClick;

  useEffect(() => {
    const report = () => {
      const bounds = map.getBounds();
      boundsRef.current({ south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() });
      const center = map.getCenter();
      try {
        localStorage.setItem("dykkepedia.mapView", JSON.stringify({ center: [center.lat, center.lng], zoom: map.getZoom() }));
      } catch {
        // storage unavailable
      }
    };
    const click = () => clickRef.current();
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      report();
    }, 60);
    map.on("moveend", report);
    map.on("click", click);
    return () => {
      window.clearTimeout(timer);
      map.off("moveend", report);
      map.off("click", click);
    };
  }, [map]);
  return null;
}

function Focus({ focus }: { focus: Props["focus"] }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    map.flyTo([focus.lat, focus.lon], Math.max(map.getZoom(), focus.zoom), { duration: 0.6 });
  }, [focus, map]);
  return null;
}

function UserMarker({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (!position) return;
    const marker = L.marker(position, {
      icon: L.divIcon({ className: "", html: '<span class="dk-user" aria-label="Din posisjon"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }),
      interactive: false,
      zIndexOffset: 2000,
    }).addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, position]);
  return null;
}
