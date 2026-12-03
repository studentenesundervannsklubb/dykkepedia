/**
 * County and municipality for a position saved on the site, from Geonorge's
 * kommuneinfo service (Kartverket). The content build does the same for the
 * imported pages (`scripts/enrich-content.ts`); this covers new places and
 * places someone has moved, so they are listed under their county.
 */
import { enrichEntry } from "@/lib/content/load";
import type { Region } from "@/lib/content/types";
import type { BuiltPage } from "@/lib/doc/page-doc";

const firstName = (value: string | undefined | null) => (value ? value.split(" - ")[0].trim() : null);

async function lookupRegion(lat: number, lon: number): Promise<Pick<Region, "county" | "municipality"> | null> {
  try {
    const url = `https://ws.geonorge.no/kommuneinfo/v1/punkt?nord=${lat.toFixed(6)}&ost=${lon.toFixed(6)}&koordsys=4258`;
    const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const data = (await response.json()) as { fylkesnavn?: string; kommunenavn?: string };
    return data.fylkesnavn ? { county: firstName(data.fylkesnavn), municipality: firstName(data.kommunenavn) } : null;
  } catch {
    return null;
  }
}

/** Fill in the region of a page's map entry when the content build has none for its position. */
export async function withRegion(built: BuiltPage): Promise<BuiltPage> {
  const entry = built.entry;
  if (!entry || entry.lat === null || entry.lon === null) return built;
  if (enrichEntry(entry).region.county) return built;
  const found = await lookupRegion(entry.lat, entry.lon);
  return found ? { ...built, entry: { ...entry, region: { ...found, source: "geonorge" } } } : built;
}
