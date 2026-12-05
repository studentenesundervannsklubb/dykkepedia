/**
 * Where to put a box (the place card, the «Legg til» menu) beside a point on
 * the map: on the first side with room for it, never outside the map. Pure,
 * so it can be tested; nothing here imports MapLibre.
 */

export type Side = "right" | "left" | "below" | "above";
type Size = { width: number; height: number };
type Point = { x: number; y: number };

const ORDER: Side[] = ["right", "left", "below", "above"];

/**
 * `anchor` is the point in the map's own pixels, `box` the box's size, `area`
 * the map's size. `gap` is kept between the point and the box, so the box does
 * not cover the marker; `margin` between the box and the map's edges.
 *
 * Tries right, left, below and above, in that order. Across that side the
 * box is centred on the point and pushed inside the map. When no side has
 * room (a box larger than the map allows), it takes the side with the most
 * room and stays inside the map, even if it then covers the point.
 */
export function placeBeside(anchor: Point, box: Size, area: Size, { gap, margin }: { gap: number; margin: number }): Point & { side: Side; fits: boolean } {
  // Room left over on each side; a side also needs the box to fit across it.
  const across = { x: area.width - 2 * margin - box.width, y: area.height - 2 * margin - box.height };
  const spare: Record<Side, number> = {
    right: Math.min(area.width - margin - (anchor.x + gap + box.width), across.y),
    left: Math.min(anchor.x - gap - box.width - margin, across.y),
    below: Math.min(area.height - margin - (anchor.y + gap + box.height), across.x),
    above: Math.min(anchor.y - gap - box.height - margin, across.x),
  };
  const fitting = ORDER.find((side) => spare[side] >= 0);
  const side = fitting ?? ORDER.reduce((best, candidate) => (spare[candidate] > spare[best] ? candidate : best));

  let x: number;
  let y: number;
  if (side === "right" || side === "left") {
    x = side === "right" ? anchor.x + gap : anchor.x - gap - box.width;
    y = anchor.y - box.height / 2;
  } else {
    x = anchor.x - box.width / 2;
    y = side === "below" ? anchor.y + gap : anchor.y - gap - box.height;
  }
  return { x: clamp(x, margin, area.width - margin - box.width), y: clamp(y, margin, area.height - margin - box.height), side, fits: fitting !== undefined };
}

/** Within [low, high]; at `low` when the range is empty (the box is larger than the room). */
function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(value, high));
}
