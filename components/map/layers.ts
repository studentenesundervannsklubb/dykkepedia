/** Map settings shared by server-rendered and Leaflet-only components (no Leaflet import here). */

export type BaseLayer = "enkel" | "topo" | "sjokart" | "osm";

export const BASE_LAYERS: Record<BaseLayer, { label: string; url: string; attribution: string; maxZoom: number }> = {
  enkel: {
    label: "Enkel",
    url: "https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png",
    attribution: '&copy; <a href="https://www.kartverket.no/">Kartverket</a>',
    maxZoom: 18,
  },
  topo: {
    label: "Topo",
    url: "https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png",
    attribution: '&copy; <a href="https://www.kartverket.no/">Kartverket</a>',
    maxZoom: 18,
  },
  sjokart: {
    label: "Sjøkart",
    url: "https://cache.kartverket.no/v1/wmts/1.0.0/sjokartraster/default/webmercator/{z}/{y}/{x}.png",
    attribution: '&copy; <a href="https://www.kartverket.no/">Kartverket</a> – ikke for navigasjon',
    maxZoom: 18,
  },
  osm: {
    label: "OSM",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  },
};

export type MapView = { center: [number, number]; zoom: number };
export type Bounds = { south: number; west: number; north: number; east: number };

export function readStoredView(): MapView | null {
  try {
    const parsed = JSON.parse(localStorage.getItem("dykkepedia.mapView") ?? "null") as MapView | null;
    if (!parsed || !Array.isArray(parsed.center) || !parsed.center.every(Number.isFinite) || !Number.isFinite(parsed.zoom)) return null;
    return parsed;
  } catch {
    return null;
  }
}
