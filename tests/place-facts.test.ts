/**
 * County and drive time for places saved on the site, shared with the
 * content build. No network: the routing and county services are replaced
 * by responses recorded from them (tests/fixtures).
 */
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Enrichment, EntrySummary } from "@/lib/content/types";
import { newDoc, buildFromDoc } from "@/lib/doc/page-doc";
import {
  MAX_ROAD_DISTANCE,
  type TableResponse,
  canRoute,
  fasterTravel,
  lookupTravel,
  nearestTowns,
  regionFromKommuneinfo,
  travelFromTable,
  withPlaceFacts,
} from "@/lib/place-facts";

const fixture = <T,>(name: string) => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")) as T;
/** Bergen and Voss → Alverstraumen, a shore site 95 m from a road (OSRM, 2026-12-05). */
const alverstraumen = fixture<TableResponse>("osrm-table-alverstraumen.json");
/** Ålesund and Ørsta → Arisan, a wreck 3.4 km from the nearest road. */
const arisan = fixture<TableResponse>("osrm-table-arisan.json");
const kommuneinfo = fixture<{ fylkesnavn: string; kommunenavn: string }>("geonorge-punkt-alverstraumen.json");
const enrichment = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "enrichment.json"), "utf8")) as Record<string, Enrichment>;

const ALVERSTRAUMEN = { lat: 60.576877, lon: 5.228931 };

describe("nearestTowns", () => {
  it("gives the two nearest towns, nearest first", () => {
    expect(nearestTowns(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon).map((town) => town.name)).toEqual(["Bergen", "Voss"]);
    expect(nearestTowns(62.398333, 5.525).map((town) => town.name)).toEqual(["Ålesund", "Ørsta"]);
  });
});

describe("canRoute", () => {
  const place = (lat: number | null, lon: number | null, tags: EntrySummary["tags"] = []) => ({ lat, lon, tags });
  it("routes positioned places on the mainland only", () => {
    expect(canRoute(place(60.5, 5.2))).toBe(true);
    expect(canRoute(place(null, null))).toBe(false);
    expect(canRoute(place(78.2, 15.6))).toBe(false);
    expect(canRoute(place(55.7, 12.6, ["abroad"]))).toBe(false);
  });
});

describe("travelFromTable", () => {
  it("reads the drive from each town, as the content build stored it", () => {
    expect(travelFromTable(alverstraumen, { name: "Bergen" }, 0, 0)).toEqual(enrichment.Alverstraumen.travel);
    expect(travelFromTable(alverstraumen, { name: "Voss" }, 1, 0)).toEqual({ city: "Voss", driveMinutes: 112, driveKm: 105.6, roadDistance: 95 });
  });

  it("gives no drive time to a site more than 3 km from a road", () => {
    expect(arisan.destinations?.[0].distance).toBeGreaterThan(MAX_ROAD_DISTANCE);
    expect(travelFromTable(arisan, { name: "Ålesund" }, 0, 0)).toBeNull();
    expect(travelFromTable(arisan, { name: "Ørsta" }, 1, 0)).toBeNull();
    expect(enrichment.Arisan.travel).toBeNull();
  });

  it("keeps a site exactly 3 km from a road", () => {
    const atLimit = { ...alverstraumen, destinations: [{ distance: MAX_ROAD_DISTANCE }] };
    expect(travelFromTable(atLimit, { name: "Bergen" }, 0, 0)?.roadDistance).toBe(MAX_ROAD_DISTANCE);
  });

  it("gives nothing when there is no route or no answer for the pair", () => {
    expect(travelFromTable({ ...alverstraumen, durations: [[null], [6731.8]] }, { name: "Bergen" }, 0, 0)).toBeNull();
    expect(travelFromTable({ code: "Ok" }, { name: "Bergen" }, 0, 0)).toBeNull();
  });
});

describe("fasterTravel", () => {
  const bergen = { city: "Bergen", driveMinutes: 40, driveKm: 33.4, roadDistance: 95 };
  const voss = { city: "Voss", driveMinutes: 112, driveKm: 105.6, roadDistance: 95 };
  it("keeps the faster drive, and the first on a tie", () => {
    expect(fasterTravel(voss, bergen)).toBe(bergen);
    expect(fasterTravel(bergen, voss)).toBe(bergen);
    expect(fasterTravel(bergen, { ...voss, driveMinutes: 40 })).toBe(bergen);
    expect(fasterTravel(null, null)).toBeNull();
    expect(fasterTravel(null, voss)).toBe(voss);
  });
});

describe("regionFromKommuneinfo", () => {
  it("takes county and municipality, the Norwegian name of bilingual ones", () => {
    expect(regionFromKommuneinfo(kommuneinfo)).toEqual({ county: "Vestland", municipality: "Alver" });
    expect(regionFromKommuneinfo({ fylkesnavn: "Troms - Romsa - Tromssa", kommunenavn: "Kåfjord - Gáivuotna - Kaivuono" })).toEqual({ county: "Troms", municipality: "Kåfjord" });
    expect(regionFromKommuneinfo({})).toBeNull();
    expect(regionFromKommuneinfo(null)).toBeNull();
  });
});

/* The services, replaced ---------------------------------------------------- */

type Service = "routing" | "county";
let calls: Service[];
let clock: number;
/** What each service does: answer with a recorded body, fail, or never answer. */
let behaviour: Record<Service, { status: number; body: unknown } | "refused" | "hangs">;

const serviceOf = (url: string): Service => (url.includes("/table/v1/driving/") ? "routing" : "county");

beforeEach(() => {
  calls = [];
  // lookupTravel keeps to one routing request a second; each test starts well after the last.
  clock = (clock ?? Date.now()) + 60_000;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
  behaviour = { routing: { status: 200, body: alverstraumen }, county: { status: 200, body: kommuneinfo } };
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const service = serviceOf(String(input));
    calls.push(service);
    const how = behaviour[service];
    if (how === "refused") return Promise.reject(new TypeError("fetch failed"));
    if (how === "hangs") {
      return new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    }
    return Promise.resolve(new Response(JSON.stringify(how.body), { status: how.status, headers: { "content-type": "application/json" } }));
  });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("lookupTravel", () => {
  it("asks for both nearest towns at once and keeps the faster", async () => {
    expect(await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon)).toEqual({ ok: true, value: enrichment.Alverstraumen.travel });
    expect(calls).toEqual(["routing"]);
  });

  it("finds no drive time for a site far from roads, and says it looked", async () => {
    behaviour.routing = { status: 200, body: arisan };
    expect(await lookupTravel(62.398333, 5.525)).toEqual({ ok: true, value: null });
  });

  it("fails without throwing when the routing server is down, slow or refuses", async () => {
    behaviour.routing = "refused";
    expect(await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon)).toMatchObject({ ok: false });
    clock += 2000;
    behaviour.routing = "hangs";
    const started = performance.now();
    expect(await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon, 50)).toMatchObject({ ok: false });
    expect(performance.now() - started).toBeLessThan(2000);
    clock += 2000;
    behaviour.routing = { status: 429, body: { code: "TooBig" } };
    expect(await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon)).toEqual({ ok: false, reason: "HTTP 429 TooBig" });
  });

  it("makes at most one request a second", async () => {
    expect((await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon)).ok).toBe(true);
    clock += 500;
    expect(await lookupTravel(ALVERSTRAUMEN.lat, ALVERSTRAUMEN.lon)).toMatchObject({ ok: false });
    expect(calls).toEqual(["routing"]);
  });
});

describe("withPlaceFacts", () => {
  /** A dive site saved at a position, built the way a save builds it. */
  const built = (slug: string, position: { lat: number; lon: number }, tags: string[] = []) => {
    const doc = newDoc("dive_site", slug);
    doc.fields.lat = position.lat;
    doc.fields.lon = position.lon;
    const page = buildFromDoc(slug, doc, "2026-12-05T12:00:00.000Z");
    return { ...page, entry: { ...page.entry!, tags: [...page.entry!.tags, ...tags] as EntrySummary["tags"] } };
  };

  it("looks up county and drive time for a new place", async () => {
    const { entry } = await withPlaceFacts(null)(built("Ny_plass", ALVERSTRAUMEN));
    expect(entry?.region).toEqual({ county: "Vestland", municipality: "Alver", source: "geonorge" });
    expect(entry?.travel).toEqual(enrichment.Alverstraumen.travel);
    expect(entry?.travelChecked).toBe(true);
    expect(calls.sort()).toEqual(["county", "routing"]);
  });

  it("keeps the facts of the previous version when the place has not moved", async () => {
    const before = (await withPlaceFacts(null)(built("Ny_plass", ALVERSTRAUMEN))).entry!;
    calls = [];
    const { entry } = await withPlaceFacts(before)(built("Ny_plass", ALVERSTRAUMEN));
    expect(calls).toEqual([]);
    expect(entry).toMatchObject({ region: before.region, travel: before.travel, travelChecked: true });
  });

  it("looks up again when the place has moved", async () => {
    const before = (await withPlaceFacts(null)(built("Ny_plass", ALVERSTRAUMEN))).entry!;
    calls = [];
    clock += 2000;
    behaviour.routing = { status: 200, body: arisan };
    const { entry } = await withPlaceFacts(before)(built("Ny_plass", { lat: 62.398333, lon: 5.525 }));
    expect(calls.sort()).toEqual(["county", "routing"]);
    expect(entry).toMatchObject({ travel: null, travelChecked: true });
  });

  it("saves without drive time when routing fails, and tries again on the next save", async () => {
    behaviour.routing = "refused";
    const first = (await withPlaceFacts(null)(built("Ny_plass", ALVERSTRAUMEN))).entry!;
    expect(first.region.county).toBe("Vestland");
    expect(first.travel).toBeNull();
    expect(first.travelChecked).toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Drive time lookup failed for Ny_plass"));

    calls = [];
    clock += 2000;
    behaviour.routing = { status: 200, body: alverstraumen };
    const second = (await withPlaceFacts(first)(built("Ny_plass", ALVERSTRAUMEN))).entry!;
    expect(calls).toEqual(["routing"]);
    expect(second.travel).toEqual(enrichment.Alverstraumen.travel);
  });

  it("saves without county when the county service is down", async () => {
    behaviour.county = "refused";
    const { entry } = await withPlaceFacts(null)(built("Ny_plass", ALVERSTRAUMEN));
    expect(entry?.region.county).toBeNull();
    expect(entry?.travel).toEqual(enrichment.Alverstraumen.travel);
  });

  it("asks nothing for an imported place where the content build has it", async () => {
    const page = built("Alverstraumen", ALVERSTRAUMEN);
    expect(await withPlaceFacts(null)(page)).toBe(page);
    expect(calls).toEqual([]);
  });

  it("routes no place abroad", async () => {
    behaviour.county = { status: 404, body: { message: "Ingen kommune funnet" } };
    const { entry } = await withPlaceFacts(null)(built("Utenlands", { lat: 55.7, lon: 12.6 }, ["abroad"]));
    expect(calls).toEqual(["county"]);
    expect(entry).toMatchObject({ travel: null, travelChecked: true });
  });
});
