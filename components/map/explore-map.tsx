"use client";

import { Popup } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { EntrySummary } from "@/lib/content/types";
import { EMPTY, createMap, markerImageId, pointsToGeoJSON, setBaseLayer, setDepthVisible, type GeoJSONSource, type MapLibreMap } from "@/components/map/gl";
import { USER_COLOR, storeView, type BaseLayer, type Bounds, type MapView } from "@/components/map/layers";

type Props = {
  entries: EntrySummary[];
  /** Drawn large: the hovered place, or the one a link named. */
  selected: string | null;
  /** A click on empty map. */
  onSelect: (slug: string | null) => void;
  onOpen: (slug: string) => void;
  onHover: (slug: string | null) => void;
  onBoundsChange: (bounds: Bounds) => void;
  initialView: MapView;
  focus: { lat: number; lon: number; zoom: number; key: number } | null;
  userPosition: [number, number] | null;
  layer: BaseLayer;
  depth: boolean;
};

const SYMBOL_LAYOUT = { "icon-allow-overlap": true, "icon-ignore-placement": true } as const;

/** The big map: every entry as a GPU-drawn marker, clustered when zoomed out. */
export function ExploreMap({ entries, selected, onSelect, onOpen, onHover, onBoundsChange, initialView, focus, userPosition, layer, depth }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const callbacks = useRef({ onSelect, onOpen, onHover, onBoundsChange });
  callbacks.current = { onSelect, onOpen, onHover, onBoundsChange };
  const settings = useRef({ initialView, layer, depth });

  useEffect(() => {
    const { initialView: view, layer: startLayer, depth: startDepth } = settings.current;
    const map = createMap(container.current!, { center: view.center, zoom: view.zoom, layer: startLayer, depth: startDepth });
    mapRef.current = map;
    const hover = new Popup({ closeButton: false, closeOnClick: false, offset: 18, className: "dk-hover", maxWidth: "260px" });

    const report = () => {
      const bounds = map.getBounds();
      callbacks.current.onBoundsChange({ south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() });
      const center = map.getCenter();
      storeView({ center: [center.lat, center.lng], zoom: map.getZoom() });
    };

    map.on("load", () => {
      map.addSource("points", { type: "geojson", data: EMPTY, cluster: true, clusterMaxZoom: 11, clusterRadius: 44 });
      map.addLayer({
        id: "clusters",
        type: "symbol",
        source: "points",
        filter: ["has", "point_count"],
        layout: { ...SYMBOL_LAYOUT, "icon-image": ["concat", "c:", ["get", "point_count_abbreviated"]] },
      });
      map.addLayer({ id: "points", type: "symbol", source: "points", filter: ["!", ["has", "point_count"]], layout: { ...SYMBOL_LAYOUT, "icon-image": ["get", "icon"] } });
      map.addSource("selected", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "selected", type: "symbol", source: "selected", layout: { ...SYMBOL_LAYOUT, "icon-image": ["get", "icon"] } });
      map.addSource("user", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "user-halo", type: "circle", source: "user", paint: { "circle-radius": 14, "circle-color": USER_COLOR, "circle-opacity": 0.18 } });
      map.addLayer({
        id: "user",
        type: "circle",
        source: "user",
        paint: { "circle-radius": 6, "circle-color": USER_COLOR, "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 },
      });
      setReady(true);
      report();
    });

    map.on("moveend", report);

    map.on("click", (event) => {
      const [hit] = map.queryRenderedFeatures(event.point, { layers: ["selected", "points", "clusters"] });
      if (!hit) {
        callbacks.current.onSelect(null);
        return;
      }
      const geometry = hit.geometry as GeoJSON.Point;
      if (hit.layer.id === "clusters") {
        const source = map.getSource("points") as GeoJSONSource;
        source
          .getClusterExpansionZoom(Number(hit.properties.cluster_id))
          .then((zoom) => map.easeTo({ center: geometry.coordinates as [number, number], zoom: zoom + 0.5, duration: 450 }))
          .catch(() => undefined);
        return;
      }
      callbacks.current.onOpen(String(hit.properties.slug));
    });

    for (const id of ["points", "selected", "clusters"]) {
      map.on("mouseenter", id, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", id, () => {
        map.getCanvas().style.cursor = "";
        hover.remove();
        callbacks.current.onHover(null);
      });
    }
    for (const id of ["points", "selected"]) {
      map.on("mousemove", id, (event) => {
        const feature = event.features?.[0];
        if (!feature) return;
        callbacks.current.onHover(String(feature.properties.slug));
        hover
          .setLngLat((feature.geometry as GeoJSON.Point).coordinates as [number, number])
          .setText(String(feature.properties.title))
          .addTo(map);
      });
    }

    return () => {
      hover.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const points = entries.flatMap((entry) =>
      entry.lat === null || entry.lon === null
        ? []
        : [{ slug: entry.slug, title: entry.title, kind: entry.kind, level: entry.level?.min ?? null, lat: entry.lat, lon: entry.lon }]
    );
    (mapRef.current?.getSource("points") as GeoJSONSource | undefined)?.setData(pointsToGeoJSON(points));
  }, [entries, ready]);

  useEffect(() => {
    if (!ready) return;
    const entry = selected ? entries.find((candidate) => candidate.slug === selected) : null;
    const data: GeoJSON.FeatureCollection =
      entry && entry.lat !== null && entry.lon !== null
        ? {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [entry.lon, entry.lat] },
                properties: { slug: entry.slug, title: entry.title, icon: markerImageId(entry.kind, entry.level?.min ?? null, "l") },
              },
            ],
          }
        : EMPTY;
    (mapRef.current?.getSource("selected") as GeoJSONSource | undefined)?.setData(data);
  }, [selected, entries, ready]);

  useEffect(() => {
    if (!ready) return;
    const data: GeoJSON.FeatureCollection = userPosition
      ? { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [userPosition[1], userPosition[0]] }, properties: {} }] }
      : EMPTY;
    (mapRef.current?.getSource("user") as GeoJSONSource | undefined)?.setData(data);
  }, [userPosition, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.flyTo({ center: [focus.lon, focus.lat], zoom: Math.max(map.getZoom(), focus.zoom), duration: 700, essential: true });
  }, [focus]);

  useEffect(() => {
    if (ready && mapRef.current && layer !== settings.current.layer) {
      setBaseLayer(mapRef.current, layer);
      settings.current.layer = layer;
    }
  }, [layer, ready]);

  useEffect(() => {
    if (ready && mapRef.current) setDepthVisible(mapRef.current, depth);
  }, [depth, ready]);

  return <div ref={container} className="h-full w-full" />;
}
