import type { MapGeoJSONFeature, Map as MapLibreMap } from "maplibre-gl";

/** How far, in pixels, the pointer may stray from the marker or name it hovers before the hover goes. */
export const HOVER_MARGIN = 6;

/**
 * What is under the pointer, holding on to what is already hovered while the
 * pointer is within `HOVER_MARGIN` of it. At the edge of a marker or a name a
 * pixel's movement used to drop the hover and take it again, and the card or
 * name it shows flickered (owner, 2026-12-06: "a hover area invisible behind").
 * `keyOf` names a feature (null: never held); `accept` leaves features out.
 */
export function hoverHit(
  map: MapLibreMap,
  point: { x: number; y: number },
  layers: string[],
  current: string | null,
  keyOf: (feature: MapGeoJSONFeature) => string | null,
  accept: (feature: MapGeoJSONFeature) => boolean = () => true
): MapGeoJSONFeature | null {
  if (current !== null) {
    const box: [[number, number], [number, number]] = [
      [point.x - HOVER_MARGIN, point.y - HOVER_MARGIN],
      [point.x + HOVER_MARGIN, point.y + HOVER_MARGIN],
    ];
    const near = map.queryRenderedFeatures(box, { layers }).find((feature) => accept(feature) && keyOf(feature) === current);
    if (near) return near;
  }
  return map.queryRenderedFeatures([point.x, point.y], { layers }).find(accept) ?? null;
}
