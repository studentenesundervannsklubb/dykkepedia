"use client";

import L from "leaflet";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap } from "react-leaflet";
import type { SiteSummary } from "@/lib/db";

type SiteWithDistance = SiteSummary & { distance?: number | null };
type StoredMapView = { center: [number, number]; zoom: number };

const CATEGORY_SYMBOLS: Record<string, string> = {
  flower: "✿",
  wreck: "⚓",
  club: "●●",
  shop: "$",
  lodging: "▰",
  boat_ramp: "▰",
  gas: "◆",
  cave: "◆",
};

export function DiveMap({ sites, userPosition }: { sites: SiteWithDistance[]; userPosition: [number, number] | null }) {
  const [selected, setSelected] = useState<SiteWithDistance | null>(null);
  const [initialView] = useState<StoredMapView>(() => readStoredMapView() ?? { center: [63.7, 10.6], zoom: 5 });
  const center = userPosition ?? initialView.center;
  const zoom = userPosition ? 10 : initialView.zoom;

  return (
    <>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapPersistence />
        <MapSync userPosition={userPosition} />
        {userPosition ? <CircleMarker center={userPosition} radius={7} pathOptions={{ color: "#0b6f9b", fillOpacity: 0.8 }} /> : null}
        <ClusteredMarkers sites={sites} onSelect={setSelected} />
      </MapContainer>
      {selected ? (
        <div className="absolute bottom-3 left-3 right-3 z-[600] rounded-lg border border-border bg-white p-4 shadow-panel sm:left-auto sm:w-96">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labelFor(selected.kind)}</p>
              <h2 className="mt-1 text-lg font-bold">{selected.title}</h2>
            </div>
            <button className="rounded-md px-2 py-1 text-sm font-semibold text-muted-foreground" onClick={() => setSelected(null)}>
              Lukk
            </button>
          </div>
          {selected.excerpt ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{selected.excerpt}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            {selected.distance !== null && selected.distance !== undefined ? <span>{selected.distance.toFixed(1)} km unna</span> : null}
            {selected.level ? <span>Nivå {selected.level}</span> : null}
            {selected.depth ? <span>{selected.depth}</span> : null}
          </div>
          <Link
            href={`/wiki/${encodeURIComponent(selected.slug)}`}
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Åpne
          </Link>
        </div>
      ) : null}
    </>
  );
}

function ClusteredMarkers({
  sites,
  onSelect,
}: {
  sites: SiteWithDistance[];
  onSelect: (site: SiteWithDistance) => void;
}) {
  const map = useMap();

  useEffect(() => {
    let markerGroup: L.MarkerClusterGroup | null = null;
    let cancelled = false;

    async function renderMarkers() {
      await import("leaflet.markercluster");
      if (cancelled) return;

      markerGroup = L.markerClusterGroup({
        chunkedLoading: true,
        showCoverageOnHover: false,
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
        const marker = L.marker([site.lat, site.lon], { icon: markerIcon(category), title: site.title });
        marker.on("click", () => onSelect(site));
        marker.bindPopup(`<strong>${escapeHtml(site.title)}</strong><br><a href="/wiki/${encodeURIComponent(site.slug)}">Åpne side</a>`);
        markerGroup.addLayer(marker);
      }

      map.addLayer(markerGroup);
    }

    void renderMarkers();
    return () => {
      cancelled = true;
      if (markerGroup) map.removeLayer(markerGroup);
    };
  }, [map, onSelect, sites]);

  return null;
}

function MapPersistence() {
  const map = useMap();

  useEffect(() => {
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

function labelFor(kind: string) {
  if (kind === "dive_site") return "Dykkeplass";
  if (kind === "wreck") return "Vrak";
  if (kind === "club") return "Klubb";
  if (kind === "shop") return "Butikk";
  return "Artikkel";
}

function markerIcon(category: string) {
  return L.divIcon({
    className: "",
    html: `<span class="dykke-marker dykke-marker--${category}">${CATEGORY_SYMBOLS[category] ?? "•"}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function markerCategory(site: SiteSummary) {
  const categories = new Set(site.categories.map(normalizeCategory));
  if (site.hasGasFilling) return "gas";
  if (categories.has("båtrampe") || site.accessibility?.toLocaleLowerCase("nb-NO").includes("båtrampe")) return "boat_ramp";
  if (categories.has("grottedykking")) return "cave";
  if (site.kind === "shop" || categories.has("dykkebutikker")) return "shop";
  if (site.kind === "club" || categories.has("dykkeklubber")) return "club";
  if (site.kind === "wreck" || categories.has("vrak")) return "wreck";
  if (categories.has("overnatting")) return "lodging";
  return "flower";
}

function normalizeCategory(value: string) {
  return value.toLocaleLowerCase("nb-NO").replaceAll("_", "").replace(/\s+/g, "").trim();
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
