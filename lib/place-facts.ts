/**
 * County, municipality and drive time for a place's position, from two free
 * public services:
 *   - Geonorge kommuneinfo "punkt" (Kartverket): county and municipality.
 *   - OSRM table service: driving time from the nearest towns, and the
 *     distance from the site to the nearest drivable road. The public demo
 *     server (router.project-osrm.org) allows at most one request per second;
 *     ROUTING_URL selects another OSRM instance.
 *
 * The content build (`scripts/enrich-content.ts`) uses the pure parts for
 * the imported places. Places created or moved on the site get theirs when
 * they are saved (`withPlaceFacts`), stored with the version's map entry
 * (`entry_json`), so the page, the lists and the map show them alike.
 */
import { enrichmentCovers } from "@/lib/content/load";
import type { EntrySummary, Region, Travel } from "@/lib/content/types";
import type { BuiltPage } from "@/lib/doc/page-doc";
import { haversineKm } from "@/lib/geo";
import { TOWNS } from "@/lib/towns";

export const ROUTING_URL = (process.env.ROUTING_URL ?? "https://router.project-osrm.org").replace(/\/$/, "");
// Deliberately not MET_USER_AGENT: that one carries the owner's contact address, which the routing server does not need.
export const ROUTING_USER_AGENT = process.env.ROUTING_USER_AGENT ?? "dykkepedia/1.0";

/** No drive time when the site is further than this (metres) from a drivable road, e.g. boat-only wrecks. */
export const MAX_ROAD_DISTANCE = 3000;

/** How long a save waits for each service before saving without its facts. */
const SAVE_TIMEOUT_MS = 4000;

type Town = (typeof TOWNS)[number];
type Position = { lat: number; lon: number };

/* Region ------------------------------------------------------------------- */

export function kommuneinfoUrl(lat: number, lon: number) {
  return `https://ws.geonorge.no/kommuneinfo/v1/punkt?nord=${lat.toFixed(6)}&ost=${lon.toFixed(6)}&koordsys=4258`;
}

/** "Troms - Romsa" → "Troms": keep the Norwegian name of bilingual counties. */
function firstName(value: string | undefined | null) {
  return value ? value.split(" - ")[0].trim() : null;
}

export function regionFromKommuneinfo(data: { fylkesnavn?: string; kommunenavn?: string } | null): Pick<Region, "county" | "municipality"> | null {
  if (!data?.fylkesnavn) return null;
  return { county: firstName(data.fylkesnavn), municipality: firstName(data.kommunenavn) };
}

/* Travel ------------------------------------------------------------------- */

export type TableResponse = {
  code: string;
  durations?: Array<Array<number | null>>;
  distances?: Array<Array<number | null>>;
  destinations?: Array<{ distance: number }>;
};

/** Drive times are measured on the Norwegian mainland road network: not abroad, not Svalbard. */
export function canRoute(entry: Pick<EntrySummary, "lat" | "lon" | "tags">): boolean {
  return entry.lat !== null && entry.lon !== null && entry.lat < 72 && !entry.tags.includes("abroad");
}

/** The towns a drive time is measured from: the two nearest in a straight line. */
export function nearestTowns(lat: number, lon: number, count = 2): Town[] {
  return [...TOWNS]
    .map((town) => ({ town, km: haversineKm(lat, lon, town.lat, town.lon) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
    .map(({ town }) => town);
}

/** OSRM's "lon,lat;lon,lat" list. */
export function coordinateList(points: Position[]) {
  return points.map(({ lat, lon }) => `${lon.toFixed(6)},${lat.toFixed(6)}`).join(";");
}

/**
 * The drive from `town` (row `source` of the table) to the site (column
 * `destination`), or null when there is no route or the site is more than
 * MAX_ROAD_DISTANCE from a drivable road.
 */
export function travelFromTable(data: TableResponse, town: Pick<Town, "name">, source: number, destination: number): Travel | null {
  const duration = data.durations?.[source]?.[destination];
  const distance = data.distances?.[source]?.[destination];
  const roadDistance = data.destinations?.[destination]?.distance;
  if (duration == null || distance == null || roadDistance === undefined || roadDistance > MAX_ROAD_DISTANCE) return null;
  return {
    city: town.name,
    driveMinutes: Math.max(1, Math.round(duration / 60)),
    driveKm: Math.round(distance / 100) / 10,
    roadDistance: Math.round(roadDistance),
  };
}

/** Keep the faster drive; on a tie, the one found first. */
export function fasterTravel(current: Travel | null, next: Travel | null): Travel | null {
  return next && (!current || next.driveMinutes < current.driveMinutes) ? next : current;
}

/* Lookups for one place, made when it is saved ----------------------------- */

export type Lookup<T> = { ok: true; value: T } | { ok: false; reason: string };

const failed = (error: unknown) => ({ ok: false as const, reason: error instanceof Error ? error.message : String(error) });

export async function lookupRegion(lat: number, lon: number, timeoutMs = SAVE_TIMEOUT_MS): Promise<Lookup<Pick<Region, "county" | "municipality"> | null>> {
  try {
    const response = await fetch(kommuneinfoUrl(lat, lon), { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    // 404: no municipality at this point (at sea far out, or abroad).
    if (response.status === 404) return { ok: true, value: null };
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}` };
    return { ok: true, value: regionFromKommuneinfo(await response.json()) };
  } catch (error) {
    return failed(error);
  }
}

/** When this server last asked the routing server, to keep under its one request per second. */
let lastRouting = 0;

/**
 * Drive time to one site from its two nearest towns, the faster kept: one
 * table request with both towns as sources. `value` null: looked up, but no
 * route, or too far from a road.
 */
export async function lookupTravel(lat: number, lon: number, timeoutMs = SAVE_TIMEOUT_MS): Promise<Lookup<Travel | null>> {
  const now = Date.now();
  if (now - lastRouting < 1100) return { ok: false, reason: "another lookup less than a second ago" };
  lastRouting = now;
  const towns = nearestTowns(lat, lon);
  const sources = towns.map((_, index) => index).join(";");
  const url = `${ROUTING_URL}/table/v1/driving/${coordinateList([...towns, { lat, lon }])}?sources=${sources}&destinations=${towns.length}&annotations=duration,distance`;
  try {
    const response = await fetch(url, { headers: { "user-agent": ROUTING_USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    const data = (await response.json().catch(() => null)) as TableResponse | null;
    // NoSegment: no road anywhere near the site to start from.
    if (data?.code === "NoSegment") return { ok: true, value: null };
    if (!response.ok || data?.code !== "Ok") return { ok: false, reason: `HTTP ${response.status} ${data?.code ?? ""}`.trim() };
    return { ok: true, value: towns.reduce<Travel | null>((best, town, index) => fasterTravel(best, travelFromTable(data, town, index, 0)), null) };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Fill in the county and drive time of a place before it is saved, for use
 * as `prepare` in `saveRevision`. `previous` is the place as it is now (null
 * for a new page).
 *
 * - A position the content build has covered keeps getting its facts from
 *   content/enrichment.json when the page is shown; nothing is looked up.
 * - An unchanged position keeps the facts of the previous version.
 * - A new or moved position, or one whose lookup failed last time, is
 *   looked up. A lookup that fails or is slow does not stop the save: the
 *   version is saved without that fact, it is logged, and the next save of
 *   the page tries again.
 */
export function withPlaceFacts(previous: EntrySummary | null) {
  return async (built: BuiltPage): Promise<BuiltPage> => {
    const entry = built.entry;
    if (!entry || entry.lat === null || entry.lon === null || enrichmentCovers(entry)) return built;
    const { slug, lat, lon } = entry;
    const same = previous && previous.lat === lat && previous.lon === lon ? previous : null;

    const region = async (): Promise<Region | null> => {
      if (same?.region.county) return same.region;
      const found = await lookupRegion(lat, lon);
      if (!found.ok) console.warn(`County lookup failed for ${slug}; saved without it: ${found.reason}`);
      return found.ok && found.value?.county ? { ...found.value, source: "geonorge" } : null;
    };
    const travel = async (): Promise<Lookup<Travel | null>> => {
      if (same?.travelChecked) return { ok: true, value: same.travel };
      if (!canRoute(entry)) return { ok: true, value: null };
      const found = await lookupTravel(lat, lon);
      if (!found.ok) console.warn(`Drive time lookup failed for ${slug}; saved without it, the next save tries again: ${found.reason}`);
      return found;
    };

    const [foundRegion, foundTravel] = await Promise.all([region(), travel()]);
    return {
      ...built,
      entry: {
        ...entry,
        ...(foundRegion ? { region: foundRegion } : {}),
        ...(foundTravel.ok ? { travel: foundTravel.value, travelChecked: true } : {}),
      },
    };
  };
}
