"use client";

import { type MapGeoJSONFeature, Marker, Popup } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatLength, lineLength, tidyStroke, type XY } from "@/lib/drawing";
import { EMPTY, createMap, labelLayer, markerImageId, pointsToGeoJSON, type GeoJSONSource, type MapLibreMap, type MapPoint } from "@/components/map/gl";
import { hoverHit } from "@/components/map/hover-hit";

export type PlanLine = { id: string; color: string; coordinates: XY[] };

type Props = {
  point: MapPoint;
  nearby: MapPoint[];
  expanded: boolean;
  drawing: boolean;
  color: string;
  lines: PlanLine[];
  onAddLine: (line: PlanLine) => void;
};

/** Markers always show, and the names of the places around keep clear of them (`labelLayer` in gl.ts). */
const SYMBOL_LAYOUT = { "icon-allow-overlap": true, "icon-ignore-placement": false, "icon-padding": 0 } as const;

function lineFeatures(lines: PlanLine[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.map((line) => ({ type: "Feature", geometry: { type: "LineString", coordinates: line.coordinates }, properties: { id: line.id, color: line.color } })),
  };
}

/** The map on a place's page: the place, its neighbours, and the visitor's own planning lines. */
export function SiteMapCanvas({ point, nearby, expanded, drawing, color, lines, onAddLine }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const live = useRef({ color, onAddLine, router });
  live.current = { color, onAddLine, router };
  const start = useRef({ point, nearby });

  useEffect(() => {
    const { point: place, nearby: neighbours } = start.current;
    const map = createMap(container.current!, { center: [place.lat, place.lon], zoom: 13.5, cooperative: true });
    mapRef.current = map;
    const hover = new Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "dk-hover", maxWidth: "240px" });

    map.on("load", () => {
      map.addSource("nearby", { type: "geojson", data: pointsToGeoJSON(neighbours, "x") });
      // The small markers' images are 24 px across: names start 13 px from the point.
      map.addLayer(labelLayer("nearby-labels", "nearby", 13));
      map.addLayer({ id: "nearby", type: "symbol", source: "nearby", layout: { ...SYMBOL_LAYOUT, "icon-image": ["get", "icon"] } });
      map.addSource("plan", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "plan-casing", type: "line", source: "plan", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": 7, "line-opacity": 0.9 } });
      map.addLayer({ id: "plan", type: "line", source: "plan", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 3.5 } });
      map.addSource("draft", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "draft", type: "line", source: "draft", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 3.5, "line-opacity": 0.75 } });
      map.addSource("place", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [{ type: "Feature", geometry: { type: "Point", coordinates: [place.lon, place.lat] }, properties: { title: place.title, icon: markerImageId(place.kind, place.level, "l") } }],
        },
      });
      map.addLayer({ id: "place", type: "symbol", source: "place", layout: { ...SYMBOL_LAYOUT, "icon-image": ["get", "icon"] } });
      setReady(true);
    });

    map.on("click", "nearby", (event) => {
      const slug = event.features?.[0]?.properties.slug;
      if (slug) live.current.router.push(`/wiki/${encodeURIComponent(String(slug))}`);
    });
    // A marker's name in a small label on hover. The label lets the pointer through (app/globals.css `.dk-hover`), and
    // the hovered marker holds on while the pointer is near it (`hoverHit`): the label used to land under the pointer
    // or the pointer to cross the marker's edge, and the label closed and opened again and again.
    const keyOf = (feature: MapGeoJSONFeature) => (feature.layer.id === "place" ? "place" : String(feature.properties.slug));
    let hovered: string | null = null;
    map.on("mousemove", (event) => {
      const hit = hoverHit(map, event.point, ["nearby", "place"], hovered, keyOf);
      map.getCanvas().style.cursor = hit?.layer.id === "nearby" ? "pointer" : "";
      const key = hit ? keyOf(hit) : null;
      if (key === hovered) return;
      hovered = key;
      if (hit) hover.setLngLat((hit.geometry as GeoJSON.Point).coordinates as [number, number]).setText(String(hit.properties.title)).addTo(map);
      else hover.remove();
    });
    map.on("mouseout", () => {
      hovered = null;
      map.getCanvas().style.cursor = "";
      hover.remove();
    });

    return () => {
      hover.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Bigger view: let the map take every gesture, and fill its new size.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (expanded) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
    const frame = requestAnimationFrame(() => map.resize());
    return () => cancelAnimationFrame(frame);
  }, [expanded]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    (mapRef.current.getSource("plan") as GeoJSONSource).setData(lineFeatures(lines));
  }, [lines, ready]);

  // Length labels at the end of each line.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const markers = lines.map((line) => {
      const element = document.createElement("span");
      element.className = "dk-length";
      element.textContent = formatLength(lineLength(line.coordinates));
      return new Marker({ element, anchor: "left", offset: [8, 0] }).setLngLat(line.coordinates[line.coordinates.length - 1]).addTo(map);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [lines, ready]);


  // Freehand drawing: while active, a pointer drag draws instead of panning.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !drawing) return;
    const surface = map.getCanvasContainer();
    const canvas = map.getCanvas();
    const draft = map.getSource("draft") as GeoJSONSource;
    map.dragPan.disable();
    map.touchZoomRotate.disable();
    map.doubleClickZoom.disable();
    canvas.style.cursor = "crosshair";
    surface.style.touchAction = "none";

    let trace: XY[] = [];
    let pointer: number | null = null;
    let frame = 0;

    const local = (event: PointerEvent): XY => {
      const rect = canvas.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    };
    const toLngLat = (points: XY[]): XY[] => points.map(([x, y]) => map.unproject([x, y]).toArray() as XY);
    const showDraft = () => {
      frame = 0;
      draft.setData(
        trace.length > 1
          ? { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: toLngLat(trace) }, properties: { color: live.current.color } }] }
          : EMPTY
      );
    };

    const down = (event: PointerEvent) => {
      if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
      pointer = event.pointerId;
      trace = [local(event)];
      event.preventDefault();
      try {
        surface.setPointerCapture(event.pointerId);
      } catch {
        // the pointer is already gone; moves still arrive while it is over the map
      }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer || trace.length === 0) return;
      const next = local(event);
      const last = trace[trace.length - 1];
      if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 1.5) return;
      trace.push(next);
      if (!frame) frame = requestAnimationFrame(showDraft);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      draft.setData(EMPTY);
      const travelled = trace.reduce((sum, current, index) => (index === 0 ? 0 : sum + Math.hypot(current[0] - trace[index - 1][0], current[1] - trace[index - 1][1])), 0);
      if (trace.length > 1 && travelled > 8) {
        live.current.onAddLine({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, color: live.current.color, coordinates: toLngLat(tidyStroke(trace)) });
      }
      trace = [];
    };

    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    return () => {
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      if (frame) cancelAnimationFrame(frame);
      draft.setData(EMPTY);
      map.dragPan.enable();
      map.touchZoomRotate.enable();
      map.touchZoomRotate.disableRotation();
      map.doubleClickZoom.enable();
      canvas.style.cursor = "";
      surface.style.touchAction = "";
    };
  }, [drawing, ready]);

  return <div ref={container} className="h-full w-full" />;
}
