"use client";

import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Marker, MapContainer, TileLayer, ZoomControl, useMap } from "react-leaflet";
import type { SiteSummary } from "@/lib/db";
import { normalizeCategory } from "@/lib/utils";

type SiteWithDistance = SiteSummary & { distance?: number | null };
type StoredMapView = { center: [number, number]; zoom: number };
const iconCache = new Map<string, L.DivIcon>();

const DIVER_ICON = L.divIcon({
  className: "",
  html: `<span style="font-size:26px;line-height:1;filter:drop-shadow(0 2px 4px rgba(0,25,71,.45))">🤿</span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const LEVEL_COLORS = ["oklch(0.62 0.19 145)", "oklch(0.68 0.19 75)", "oklch(0.50 0.22 20)"] as const;

function parseLevelRanks(level: string | null, levelRank: number | null): number[] {
  if (!level) return levelRank ? [levelRank] : [];
  const lo = level.toLowerCase();
  if (lo.includes("alle") || lo.includes("all")) return [1, 2, 3];
  const ranks = new Set<number>();
  if (/\b1\b/.test(level) || lo === "owd") ranks.add(1);
  if (/\b2\b/.test(level) || lo === "avansert") ranks.add(2);
  if (/\b3\b/.test(level) || lo === "trimix") ranks.add(3);
  if (ranks.size === 0 && levelRank) ranks.add(levelRank);
  return [...ranks].sort((a, b) => a - b);
}

function levelBackground(ranks: number[]): string {
  if (ranks.length === 0) return LEVEL_COLORS[0];
  if (ranks.length === 1) return LEVEL_COLORS[ranks[0] - 1];
  const stops = ranks.map((r, i) => {
    const p1 = Math.round((i * 100) / ranks.length);
    const p2 = Math.round(((i + 1) * 100) / ranks.length);
    return `${LEVEL_COLORS[r - 1]} ${p1}% ${p2}%`;
  });
  return `linear-gradient(135deg, ${stops.join(", ")})`;
}

// Lucide SVG paths (24x24 viewBox) matching the filter chip icons
const CATEGORY_SVG: Record<string, string> = {
  flower: '<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/>',
  wreck: '<circle cx="12" cy="5" r="3"/><line x1="12" x2="12" y1="22" y2="8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/>',
  club: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  shop: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
  lodging: '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
  boat_ramp: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
  gas: '<line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  cave: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  trimix: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 17.8A2 2 0 0 0 6.52 21h10.96a2 2 0 0 0 1.8-3.2l-5.069-7.377A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
};

export function DiveMap({ sites, userPosition }: { sites: SiteWithDistance[]; userPosition: [number, number] | null }) {
  const [initialView] = useState<StoredMapView>(() => readStoredMapView() ?? { center: [63.7, 10.6], zoom: 5 });
  const center = userPosition ?? initialView.center;
  const zoom = userPosition ? 10 : initialView.zoom;

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom
      zoomControl={false}
      className="z-0"
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      <MapPersistence />
      <MapSync userPosition={userPosition} />
      {userPosition ? <Marker position={userPosition} icon={DIVER_ICON} /> : null}
      <ClusteredMarkers sites={sites} />
    </MapContainer>
  );
}

function ClusteredMarkers({ sites }: { sites: SiteWithDistance[] }) {
  const map = useMap();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  useEffect(() => {
    let markerGroup: L.MarkerClusterGroup | null = null;
    let cancelled = false;

    async function renderMarkers() {
      await import("leaflet.markercluster");
      if (cancelled) return;

      markerGroup = L.markerClusterGroup({
        chunkedLoading: true,
        chunkInterval: 120,
        chunkDelay: 30,
        showCoverageOnHover: false,
        animate: false,
        maxClusterRadius: 42,
        iconCreateFunction: (cluster) =>
          L.divIcon({
            className: "",
            html: `<span class="dykke-cluster">${cluster.getChildCount()}</span>`,
            iconSize: [42, 42],
            iconAnchor: [21, 21],
          }),
      });

      for (const site of sites) {
        const category = markerCategory(site);
        const levelRanks = site.kind === "dive_site" && category === "flower" ? parseLevelRanks(site.level, site.levelRank) : [];
        const icon = levelRanks.length > 0
          ? markerIconWithBackground(category, levelBackground(levelRanks))
          : markerIcon(category);
        const marker = L.marker([site.lat, site.lon], { icon });
        marker.on("click", () => {
          routerRef.current.push(`/wiki/${encodeURIComponent(site.slug)}`);
        });
        if (!isCoarsePointer()) marker.bindTooltip(site.title, { direction: "top", offset: [0, -16], opacity: 0.95 });
        markerGroup.addLayer(marker);
      }

      map.addLayer(markerGroup);
    }

    void renderMarkers();
    return () => {
      cancelled = true;
      if (markerGroup) map.removeLayer(markerGroup);
    };
  }, [map, sites]);

  return null;
}

function MapPersistence() {
  const map = useMap();

  useEffect(() => {
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 80);
    const save = () => {
      const center = map.getCenter();
      localStorage.setItem(
        "dykkepedia.mapView",
        JSON.stringify({ center: [center.lat, center.lng], zoom: map.getZoom() })
      );
    };

    save();
    map.on("moveend zoomend", save);
    return () => {
      window.clearTimeout(resizeTimer);
      map.off("moveend zoomend", save);
    };
  }, [map]);

  return null;
}

function MapSync({ userPosition }: { userPosition: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (userPosition) map.flyTo(userPosition, 10, { duration: 0.8 });
  }, [map, userPosition]);
  return null;
}

function readStoredMapView(): StoredMapView | null {
  try {
    const value = localStorage.getItem("dykkepedia.mapView");
    if (!value) return null;
    const parsed = JSON.parse(value) as StoredMapView;
    if (
      !Array.isArray(parsed.center) ||
      parsed.center.length !== 2 ||
      !Number.isFinite(parsed.center[0]) ||
      !Number.isFinite(parsed.center[1]) ||
      !Number.isFinite(parsed.zoom)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function markerSvg(category: string) {
  const paths = CATEGORY_SVG[category] ?? '<circle cx="12" cy="12" r="4"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

function markerIcon(category: string) {
  const cacheKey = `category:${category}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;
  const icon = L.divIcon({
    className: "",
    html: `<span class="dykke-marker dykke-marker--${category}">${markerSvg(category)}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
  iconCache.set(cacheKey, icon);
  return icon;
}

function markerIconWithBackground(category: string, background: string) {
  const cacheKey = `background:${category}:${background}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;
  const icon = L.divIcon({
    className: "",
    html: `<span class="dykke-marker" style="background:${background}">${markerSvg(category)}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
  iconCache.set(cacheKey, icon);
  return icon;
}

function isCoarsePointer() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

function markerCategory(site: SiteSummary) {
  const categories = new Set(site.categories.map(normalizeCategory));
  if (site.hasGasFilling) return "gas";
  if (categories.has("trimix") || site.level?.toLowerCase().includes("trimix")) return "trimix";
  if (categories.has("båtrampe") || site.accessibility?.toLocaleLowerCase("nb-NO").includes("båtrampe")) return "boat_ramp";
  if (categories.has("grottedykking")) return "cave";
  if (site.kind === "shop" || categories.has("dykkebutikker")) return "shop";
  if (site.kind === "club" || categories.has("dykkeklubber")) return "club";
  if (site.kind === "wreck" || categories.has("vrak")) return "wreck";
  if (categories.has("overnatting")) return "lodging";
  return "flower";
}

