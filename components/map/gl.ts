/**
 * MapLibre setup shared by the big map and the map on each place's page.
 * Import only from client components loaded with `ssr: false`.
 *
 * Markers are symbol layers drawn by the GPU, not DOM elements: their images
 * are painted once on a canvas when MapLibre first asks for them.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
  type SymbolLayerSpecification,
  type StyleSpecification,
} from "maplibre-gl";
import type { CmasLevel } from "@/lib/cmas";
import type { EntryKind } from "@/lib/content/types";
import { BASE_LAYER, DEPTH_LAYER, INK, KIND_COLOR, LABEL_FONT, LEVEL_COLOR, mapLabel } from "@/components/map/layers";

export type { GeoJSONSource, MapLibreMap };

export type MapPoint = { slug: string; title: string; kind: EntryKind; level: CmasLevel | null; lat: number; lon: number };

let workerReady = false;

export function createMap(container: HTMLElement, options: { center: [number, number]; zoom: number; cooperative?: boolean }) {
  if (!workerReady) {
    setWorkerUrl(`${window.location.origin}/vendor/maplibre-gl-worker.mjs`);
    workerReady = true;
  }
  const map = new MapLibreMap({
    container,
    style: baseStyle(),
    center: [options.center[1], options.center[0]],
    zoom: options.zoom,
    minZoom: 2,
    maxZoom: 18,
    maxPitch: 0,
    dragRotate: false,
    pitchWithRotate: false,
    attributionControl: false,
    cooperativeGestures: options.cooperative ?? false,
    fadeDuration: 0,
    locale: {
      "NavigationControl.ZoomIn": "Zoom inn",
      "NavigationControl.ZoomOut": "Zoom ut",
      "CooperativeGesturesHandler.WindowsHelpText": "Hold Ctrl og rull for å zoome",
      "CooperativeGesturesHandler.MacHelpText": "Hold ⌘ og rull for å zoome",
      "CooperativeGesturesHandler.MobileHelpText": "Bruk to fingre for å flytte kartet",
      "AttributionControl.ToggleAttribution": "Vis kilder",
    },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
  map.addControl(new ScaleControl({ unit: "metric", maxWidth: 90 }), "bottom-left");
  map.addControl(new AttributionControl({ compact: true }), "bottom-right");
  // Start with the credits folded away behind the ⓘ button; they cover the map on small screens.
  map.once("load", () => container.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
  map.setMissingStyleImageResolver((id) => paintImage(map, id));
  return map;
}

/** OpenStreetMap with sea depth on top: depth bands and contours from zoom 12, soundings from 15. */
function baseStyle(): StyleSpecification {
  const base = BASE_LAYER;
  return {
    version: 8,
    // Our own glyphs, for the place names (LABEL_FONT in layers.ts).
    glyphs: `${window.location.origin}/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      base: { type: "raster", tiles: [base.tiles], tileSize: 256, maxzoom: base.maxzoom, attribution: base.attribution },
      depth: { type: "raster", tiles: [DEPTH_LAYER.tiles], tileSize: 256, minzoom: DEPTH_LAYER.minzoom, maxzoom: 18, attribution: DEPTH_LAYER.attribution },
      soundings: { type: "raster", tiles: [DEPTH_LAYER.soundings], tileSize: 256, minzoom: DEPTH_LAYER.soundingsMinzoom, maxzoom: 18 },
    },
    layers: [
      { id: "base", type: "raster", source: "base" },
      { id: "depth", type: "raster", source: "depth", minzoom: DEPTH_LAYER.minzoom, paint: { "raster-opacity": 0.85 } },
      { id: "soundings", type: "raster", source: "soundings", minzoom: DEPTH_LAYER.soundingsMinzoom },
    ],
  };
}

/* Marker images ------------------------------------------------------------ */

/** Lucide icon paths (24 × 24), circles written as arcs so Path2D can draw them. */
const KIND_ICON: Record<EntryKind, string[]> = {
  dive_site: [
    "M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
    "M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
    "M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
  ],
  wreck: ["M12 22V8", "M5 12H2a10 10 0 0 0 20 0h-3", "M15 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0"],
  club: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
  shop: ["m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7", "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "M2 7h20"],
};

const LEVEL_LETTER: Record<CmasLevel, string> = { junior: "J", "1": "1", "2": "2", "3": "3", trimix: "T", cave: "G" };

/** Image id for a point: `m:<kind>:<level or ->:<size>` where size is "s" (normal), "l" (selected) or "x" (small, nearby). */
export function markerImageId(kind: EntryKind, level: CmasLevel | null, size: "s" | "l" | "x" = "s") {
  return `m:${kind}:${level ?? "-"}:${size}`;
}

function paintImage(map: MapLibreMap, id: string) {
  if (map.hasImage(id)) return;
  const ratio = Math.min(3, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
  const canvas = document.createElement("canvas");
  let size: number;

  if (id.startsWith("c:")) {
    const label = id.slice(2);
    const count = label.endsWith("k") ? parseFloat(label) * 1000 : Number(label) || 0;
    size = count >= 100 ? 44 : count >= 20 ? 38 : 32;
    canvas.width = canvas.height = size * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ratio, ratio);
    const r = size / 2;
    ctx.fillStyle = "rgba(6, 24, 61, 0.18)";
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r, r, r - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${count >= 100 ? 12 : 13}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, r, r + 0.5);
  } else if (id.startsWith("m:")) {
    const [, kind, level, variant] = id.split(":") as [string, EntryKind, CmasLevel | "-", "s" | "l" | "x"];
    const disc = variant === "l" ? 34 : variant === "x" ? 20 : 26;
    const pad = variant === "x" ? 2 : 6;
    size = disc + pad * 2;
    canvas.width = canvas.height = size * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ratio, ratio);
    const c = size / 2;
    const r = disc / 2;
    if (variant === "l") {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(c, c, r + 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === "s") {
      ctx.shadowColor = "rgba(6, 24, 61, 0.35)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
    }
    ctx.fillStyle = KIND_COLOR[kind] ?? INK;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = variant === "x" ? 1.5 : 2;
    ctx.beginPath();
    ctx.arc(c, c, r - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    if (variant !== "x") {
      const icon = r * 1.05;
      ctx.save();
      ctx.translate(c - icon / 2, c - icon / 2);
      ctx.scale(icon / 24, icon / 24);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const path of KIND_ICON[kind] ?? []) ctx.stroke(new Path2D(path));
      ctx.restore();
    }
    if (level !== "-" && variant !== "x") {
      const br = variant === "l" ? 8 : 7;
      const bx = c + r * 0.72;
      const by = c - r * 0.72;
      ctx.fillStyle = LEVEL_COLOR[level];
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${br + 2}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(LEVEL_LETTER[level], bx, by + 0.5);
    }
  } else {
    return;
  }

  const ctx = canvas.getContext("2d")!;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  map.addImage(id, { width: canvas.width, height: canvas.height, data: new Uint8Array(data.data.buffer) }, { pixelRatio: ratio });
}

export function pointsToGeoJSON(points: MapPoint[], size: "s" | "x" = "s"): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: points.map((point) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [point.lon, point.lat] },
      properties: { slug: point.slug, title: point.title, label: mapLabel(point.title), icon: markerImageId(point.kind, point.level, size) },
    })),
  };
}

export const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

const LABEL_SIZE = 12;

/**
 * Place names beside the markers, where there is room: a name that would
 * overlap another name or a marker is left out, so dense areas show fewer
 * names and more appear as you zoom in.
 *
 * A text-only layer, added below the marker layers. MapLibre places symbols
 * from the top layer down, so the markers (which must set
 * `icon-ignore-placement: false`) claim their space first and every name
 * avoids every marker. That includes its own: `offset` (pixels from the
 * point to the text) must clear half the marker image, 19 px for the normal
 * markers, or no name fits. The marker layers also set `icon-padding: 0`,
 * so their boxes are no larger than their images.
 *
 * A name with the feature state `hidden` is not drawn but keeps its room (the
 * big map hides the name of the place whose large marker and card are up).
 */
export function labelLayer(id: string, source: string, offset: number, filter?: SymbolLayerSpecification["filter"]): SymbolLayerSpecification {
  const em = offset / LABEL_SIZE;
  return {
    id,
    type: "symbol",
    source,
    ...(filter ? { filter } : {}),
    layout: {
      "text-field": ["get", "label"],
      "text-font": [LABEL_FONT],
      "text-size": LABEL_SIZE,
      "text-max-width": 9,
      "text-line-height": 1.15,
      "text-variable-anchor": ["left", "right", "top", "bottom"],
      "text-radial-offset": em,
      "text-justify": "auto",
      "text-padding": 1,
    },
    paint: {
      "text-color": INK,
      "text-halo-color": "rgba(255, 255, 255, 0.92)",
      "text-halo-width": 1.6,
      "text-halo-blur": 0.4,
      "text-opacity": ["case", ["boolean", ["feature-state", "hidden"], false], 0, 1],
    },
  };
}

