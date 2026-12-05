/**
 * Add county/municipality and drive times to content entries.
 *
 *   bun run content:enrich
 *
 * Reads the places in content/docs.json and writes content/enrichment.json,
 * keyed by slug. Places created or moved on the site get the same facts when
 * they are saved (lib/place-facts.ts, which this script shares).
 * Results are cached: an entry is only looked up again when its coordinates
 * change, so re-running is cheap and does not hammer the public services.
 *
 * Services (both free, no key), described in lib/place-facts.ts: Geonorge
 * kommuneinfo for county and municipality, and the OSRM table service for
 * drive time from the nearest towns and the distance from the site to the
 * nearest drivable road. The public OSRM demo server allows at most one
 * request per second; set ROUTING_URL to use another OSRM instance.
 */
import fs from "node:fs";
import path from "node:path";
import { getEntries } from "../lib/content/load";
import type { Enrichment, EntrySummary, Region, Travel } from "../lib/content/types";
import { TOWNS } from "../lib/towns";
import { haversineKm } from "../lib/geo";
import {
  ROUTING_URL,
  type TableResponse,
  canRoute,
  coordinateList,
  fasterTravel,
  kommuneinfoUrl,
  nearestTowns,
  regionFromKommuneinfo,
  travelFromTable,
} from "../lib/place-facts";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "content", "enrichment.json");
const USER_AGENT = process.env.CONTENT_USER_AGENT ?? "dykkepedia-content-build/0.2";

const entries = getEntries();
const normalizeKey = (value: string) => value.toLocaleLowerCase("nb-NO").replaceAll("_", " ").replace(/\s+/g, " ").trim();
const cache: Record<string, Enrichment> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const force = process.argv.includes("--force");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(url: string, attempt = 1): Promise<T | null> {
  try {
    const response = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    if (response.status === 404) return null;
    if (response.status === 429 || response.status >= 500) throw new Error(`HTTP ${response.status}`);
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch (error) {
    if (attempt >= 3) {
      console.warn(`  giving up on ${url.slice(0, 120)}: ${(error as Error).message}`);
      return null;
    }
    await sleep(2000 * attempt);
    return getJson<T>(url, attempt + 1);
  }
}

/* Regions ------------------------------------------------------------------ */

/** Pre-2020 and 2020–2023 county names mapped to the 2024 counties. */
const CATEGORY_COUNTY: Record<string, string> = {
  oslo: "Oslo",
  akershus: "Akershus",
  østfold: "Østfold",
  buskerud: "Buskerud",
  hedmark: "Innlandet",
  oppland: "Innlandet",
  innlandet: "Innlandet",
  vestfold: "Vestfold",
  telemark: "Telemark",
  "aust-agder": "Agder",
  "vest-agder": "Agder",
  agder: "Agder",
  risør: "Agder",
  rogaland: "Rogaland",
  stavanger: "Rogaland",
  kvitsøy: "Rogaland",
  hordaland: "Vestland",
  "sogn og fjordane": "Vestland",
  vestland: "Vestland",
  askøy: "Vestland",
  nordfjord: "Vestland",
  "møre og romsdal": "Møre og Romsdal",
  "sør-trøndelag": "Trøndelag",
  "nord-trøndelag": "Trøndelag",
  trøndelag: "Trøndelag",
  trondheimsfjorden: "Trøndelag",
  nordland: "Nordland",
  narvik: "Nordland",
  troms: "Troms",
  gratangen: "Troms",
  finnmark: "Finnmark",
  svalbard: "Svalbard",
};

function countyFromCategories(categories: string[]): string | null {
  for (const category of categories) {
    const county = CATEGORY_COUNTY[normalizeKey(category)];
    if (county) return county;
  }
  return null;
}

async function lookupRegion(lat: number, lon: number): Promise<Pick<Region, "county" | "municipality"> | null> {
  return regionFromKommuneinfo(await getJson<{ fylkesnavn?: string; kommunenavn?: string }>(kommuneinfoUrl(lat, lon)));
}

/* Travel ------------------------------------------------------------------- */

/** Drive times from one town to many sites, 90 sites per request. */
async function driveTimes(town: (typeof TOWNS)[number], sites: EntrySummary[]): Promise<Map<string, Travel>> {
  const result = new Map<string, Travel>();
  for (let offset = 0; offset < sites.length; offset += 90) {
    const chunk = sites.slice(offset, offset + 90);
    const coords = coordinateList([town, ...chunk.map((site) => ({ lat: site.lat!, lon: site.lon! }))]);
    const url = `${ROUTING_URL}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`;
    const data = await getJson<TableResponse>(url);
    await sleep(1100);
    if (data?.code !== "Ok" || !data.durations || !data.distances || !data.destinations) continue;
    chunk.forEach((site, index) => {
      const travel = travelFromTable(data, town, 0, index + 1);
      if (travel) result.set(site.slug, travel);
    });
  }
  return result;
}

/* Run ---------------------------------------------------------------------- */

const output: Record<string, Enrichment> = {};
const needsLookup = (entry: EntrySummary) => {
  const cached = cache[entry.slug];
  return force || !cached || cached.lat !== entry.lat || cached.lon !== entry.lon;
};

const stale = entries.filter(needsLookup);
console.log(`${entries.length} entries, ${stale.length} need lookup`);

// 1. Regions from Geonorge for positioned Norwegian entries.
let done = 0;
for (const entry of stale) {
  const abroad = entry.tags.includes("abroad");
  let region: Region = { county: null, municipality: null, source: null };
  if (abroad) region = { county: "Utlandet", municipality: null, source: "category" };
  else if (entry.lat !== null && entry.lon !== null && entry.lat > 74) region = { county: "Svalbard", municipality: null, source: "category" };
  else if (entry.lat !== null && entry.lon !== null) {
    const found = await lookupRegion(entry.lat, entry.lon);
    await sleep(120);
    if (found?.county) region = { ...found, source: "geonorge" };
  }
  if (!region.county) {
    const county = countyFromCategories(entry.categories);
    if (county) region = { county, municipality: null, source: "category" };
  }
  output[entry.slug] = { lat: entry.lat, lon: entry.lon, region, travel: cache[entry.slug]?.travel ?? null };
  done += 1;
  if (done % 100 === 0) console.log(`  regions ${done}/${stale.length}`);
}
for (const entry of entries) if (!output[entry.slug]) output[entry.slug] = cache[entry.slug];

// 2. Fill missing counties from the nearest entry with a known county.
const known = entries.filter((entry) => entry.lat !== null && output[entry.slug]?.region.source === "geonorge");
for (const entry of entries) {
  const record = output[entry.slug];
  if (record.region.county || entry.lat === null || entry.lon === null) continue;
  let best: { county: string; km: number } | null = null;
  for (const other of known) {
    const km = haversineKm(entry.lat, entry.lon, other.lat!, other.lon!);
    if (km < 40 && (!best || km < best.km)) best = { county: output[other.slug].region.county!, km };
  }
  if (best) record.region = { county: best.county, municipality: null, source: "nearby" };
}

// 3. Drive times from the two nearest towns; keep the faster.
const routable = stale.filter(canRoute);
const byTown = new Map<string, EntrySummary[]>();
for (const entry of routable) {
  for (const town of nearestTowns(entry.lat!, entry.lon!)) byTown.set(town.name, [...(byTown.get(town.name) ?? []), entry]);
}
console.log(`Routing ${routable.length} entries via ${byTown.size} towns (${ROUTING_URL})`);
const best = new Map<string, Travel>();
for (const [name, sites] of byTown) {
  const town = TOWNS.find((candidate) => candidate.name === name)!;
  const times = await driveTimes(town, sites);
  for (const [slug, travel] of times) best.set(slug, fasterTravel(best.get(slug) ?? null, travel)!);
}
for (const entry of routable) output[entry.slug].travel = best.get(entry.slug) ?? null;

const sorted = Object.fromEntries(Object.entries(output).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(OUT, `{\n${Object.entries(sorted).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n")}\n}\n`);

const values = Object.values(sorted);
const count = (predicate: (value: Enrichment) => boolean) => values.filter(predicate).length;
console.log(
  `Wrote ${path.relative(ROOT, OUT)}: county ${count((v) => Boolean(v.region.county))}/${values.length} ` +
    `(geonorge ${count((v) => v.region.source === "geonorge")}, category ${count((v) => v.region.source === "category")}, nearby ${count((v) => v.region.source === "nearby")}), ` +
    `travel ${count((v) => Boolean(v.travel))}`
);
