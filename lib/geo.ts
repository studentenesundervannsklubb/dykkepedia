/** A position that can be on the earth; 0,0 is a missing one written as numbers. */
export function validCoordinates(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 && !(lat === 0 && lon === 0);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Walking speed with dive gear, metres per minute (about 3 km/h). */
const WALK_M_PER_MIN = 50;
/** Paths are rarely straight; scale the straight-line distance. */
const PATH_FACTOR = 1.3;
/** Above this, "walk from the road" is no longer a sensible estimate. */
export const MAX_WALK_DISTANCE = 1500;

/**
 * Estimated walk from the nearest drivable road to the site, in minutes.
 * Only meaningful for shore dives; returns null otherwise.
 */
export function walkMinutes(roadDistance: number | null | undefined, shore: boolean): number | null {
  if (!shore || roadDistance === null || roadDistance === undefined || roadDistance > MAX_WALK_DISTANCE) return null;
  return Math.max(1, Math.round((roadDistance * PATH_FACTOR) / WALK_M_PER_MIN));
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} t` : `${hours} t ${rest} min`;
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

export function formatCoordinate(value: number, axis: "lat" | "lon") {
  const suffix = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "Ø" : "V";
  return `${Math.abs(value).toFixed(5).replace(".", ",")}° ${suffix}`;
}

/** Degrees and decimal minutes, the format most dive computers and GPS units show. */
export function formatDegreesMinutes(value: number, axis: "lat" | "lon") {
  const suffix = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "Ø" : "V";
  const abs = Math.abs(value);
  const degrees = Math.floor(abs);
  const minutes = (abs - degrees) * 60;
  return `${suffix} ${degrees}° ${minutes.toFixed(3).replace(".", ",")}′`;
}

const COMPASS = ["N", "NNØ", "NØ", "ØNØ", "Ø", "ØSØ", "SØ", "SSØ", "S", "SSV", "SV", "VSV", "V", "VNV", "NV", "NNV"];

/** Compass point (Norwegian) for a bearing in degrees. */
export function compassPoint(degrees: number): string {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16];
}

export function directionsUrl(lat: number, lon: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`;
}
