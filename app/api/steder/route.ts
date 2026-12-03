/**
 * Place names for the map's search, from Kartverket's place-name register
 * (Sentralt stedsnavnregister, via Geonorge).
 *
 *   GET /api/steder?q=berg  → [{ name, type, municipality, lat, lon }]
 *
 * Answers are cached for a day: place names hardly change.
 */
import { NextResponse, type NextRequest } from "next/server";

type Sted = {
  stedsnavn?: Array<{ skrivemåte?: string }>;
  navneobjekttype?: string;
  kommuner?: Array<{ kommunenavn?: string }>;
  representasjonspunkt?: { nord?: number; øst?: number };
};

export type PlaceName = { name: string; type: string; municipality: string | null; lat: number; lon: number };

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json([]);
  // Words as prefixes, so "kvits" finds Kvitsøy while typing.
  const search = q.replace(/[*?]/g, "").split(/\s+/).filter(Boolean).map((word) => `${word}*`).join(" ");
  const url = `https://ws.geonorge.no/stedsnavn/v1/sted?sok=${encodeURIComponent(search)}&fuzzy=false&utkoordsys=4258&treffPerSide=8&side=1`;
  try {
    const response = await fetch(url, { headers: { accept: "application/json" }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) return NextResponse.json([], { status: 502 });
    const data = (await response.json()) as { navn?: Sted[] };
    const places: PlaceName[] = (data.navn ?? []).flatMap((item) => {
      const name = item.stedsnavn?.[0]?.skrivemåte;
      const lat = item.representasjonspunkt?.nord;
      const lon = item.representasjonspunkt?.øst;
      if (!name || typeof lat !== "number" || typeof lon !== "number") return [];
      return [{ name, type: item.navneobjekttype ?? "Sted", municipality: item.kommuner?.[0]?.kommunenavn ?? null, lat, lon }];
    });
    return NextResponse.json(places, { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } });
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
