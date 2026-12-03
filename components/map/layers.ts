/**
 * Map settings shared by server-rendered code and the MapLibre components.
 * Nothing here imports MapLibre.
 */
import type { CmasLevel } from "@/lib/cmas";
import type { EntryKind } from "@/lib/content/types";

export type BaseLayer = "enkel" | "topo" | "osm";

const KARTVERKET = '© <a href="https://www.kartverket.no/">Kartverket</a>';

/** The layer every map opens with. Listed first in the switcher. */
export const DEFAULT_BASE_LAYER: BaseLayer = "osm";

export const BASE_LAYERS: Record<BaseLayer, { label: string; tiles: string; attribution: string; maxzoom: number }> = {
  osm: {
    label: "OpenStreetMap",
    tiles: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxzoom: 19,
  },
  enkel: {
    label: "Enkel",
    tiles: "https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png",
    attribution: KARTVERKET,
    maxzoom: 18,
  },
  topo: {
    label: "Topo",
    tiles: "https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png",
    attribution: KARTVERKET,
    maxzoom: 18,
  },
};

const depthTiles = (layers: string) =>
  `https://wms.geonorge.no/skwms1/wms.dybdedata2?service=WMS&version=1.3.0&request=GetMap&layers=${layers}&styles=&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true`;

/**
 * Sea depth from Kartverket's chart data, only drawn close up where it is
 * useful: depth bands and contours from zoom 12, sounding numbers from 15.
 */
export const DEPTH_LAYER = {
  tiles: depthTiles("Dybdelag,Dybdekontur,skjaer_punkt"),
  soundings: depthTiles("Dybdepunkt"),
  attribution: `${KARTVERKET} dybdedata, ikke for navigasjon`,
  minzoom: 12,
  soundingsMinzoom: 15,
};

/** Token colours as hex: map paint does not understand oklch() or CSS variables. */
export const KIND_COLOR: Record<EntryKind, string> = {
  dive_site: "#00838a",
  wreck: "#ac4a1e",
  club: "#40438d",
  shop: "#334a62",
};

export const LEVEL_COLOR: Record<CmasLevel, string> = {
  junior: "#32a88e",
  "1": "#2a904b",
  "2": "#cb7f00",
  "3": "#c93029",
  trimix: "#3a2659",
  cave: "#3a2659",
};

export const INK = "#06183d";
export const USER_COLOR = "#007df3";

/** Map position as stored: center is [lat, lon]. */
export type MapView = { center: [number, number]; zoom: number };
export type Bounds = { south: number; west: number; north: number; east: number };

const VIEW_KEY = "dykkepedia.mapView";

export function readStoredView(): MapView | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null") as MapView | null;
    if (!parsed || !Array.isArray(parsed.center) || !parsed.center.every(Number.isFinite) || !Number.isFinite(parsed.zoom)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function storeView(view: MapView) {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    // storage unavailable
  }
}
