/**
 * Freehand drawing on the map: turn a jittery pointer trace into a smooth
 * line, and measure it. Pure functions, so they are easy to test.
 */

export type XY = [number, number];

/** Ramer–Douglas–Peucker: drop points closer than `tolerance` to the line between their neighbours. */
export function simplify(points: XY[], tolerance: number): XY[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  const squared = tolerance * tolerance;
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let farthest = -1;
    let farthestDistance = squared;
    for (let i = first + 1; i < last; i += 1) {
      const distance = segmentDistanceSquared(points[i], points[first], points[last]);
      if (distance > farthestDistance) {
        farthest = i;
        farthestDistance = distance;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = 1;
      stack.push([first, farthest], [farthest, last]);
    }
  }
  return points.filter((_, index) => keep[index] === 1);
}

function segmentDistanceSquared([px, py]: XY, [ax, ay]: XY, [bx, by]: XY) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  const x = ax + t * dx - px;
  const y = ay + t * dy - py;
  return x * x + y * y;
}

/** Chaikin corner cutting: rounds corners while keeping both end points. */
export function smooth(points: XY[], iterations = 2): XY[] {
  let current = points;
  for (let round = 0; round < iterations && current.length > 2; round += 1) {
    const next: XY[] = [current[0]];
    for (let i = 0; i < current.length - 1; i += 1) {
      const [ax, ay] = current[i];
      const [bx, by] = current[i + 1];
      next.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by], [0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

/** Simplify then smooth a trace in screen pixels. */
export function tidyStroke(points: XY[], tolerancePx = 2): XY[] {
  return smooth(simplify(points, tolerancePx), 2);
}

const EARTH_RADIUS_M = 6_371_008.8;

/** Length in metres of a line of [lon, lat] points. */
export function lineLength(coordinates: XY[]): number {
  let total = 0;
  for (let i = 1; i < coordinates.length; i += 1) {
    const [lon1, lat1] = coordinates[i - 1];
    const [lon2, lat2] = coordinates[i];
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = φ2 - φ1;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    total += 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  return total;
}

export function formatLength(metres: number): string {
  if (metres < 1000) return `${Math.round(metres / 5) * 5} m`;
  return `${(metres / 1000).toLocaleString("nb-NO", { maximumFractionDigits: 1 })} km`;
}
