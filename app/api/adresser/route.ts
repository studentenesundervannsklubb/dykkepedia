/**
 * Addresses for the editor's position, from Kartverket's address register (Matrikkelen, via Geonorge;
 * lib/address.ts reads the question and the answer).
 *
 *   GET /api/adresser?q=Plurdalsveien 1495, 8615 Skonseng  → [{ address, postcode, place, municipality, lat, lon }]
 *
 * Answers are cached for a day: addresses hardly move.
 */
import { NextResponse, type NextRequest } from "next/server";
import { type AddressHit, addressQuery, addressSearch, hitsFromGeonorge } from "@/lib/address";

export async function GET(request: NextRequest) {
  const search = addressSearch(addressQuery((request.nextUrl.searchParams.get("q") ?? "").slice(0, 300)));
  if (!search) return NextResponse.json([]);
  const url = `https://ws.geonorge.no/adresser/v1/sok?sok=${encodeURIComponent(search)}&utkoordsys=4258&treffPerSide=6&side=0`;
  try {
    const response = await fetch(url, { headers: { accept: "application/json" }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) return NextResponse.json([], { status: 502 });
    const hits: AddressHit[] = hitsFromGeonorge(await response.json());
    return NextResponse.json(hits, { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } });
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
