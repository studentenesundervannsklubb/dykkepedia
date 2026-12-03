import { NextResponse } from "next/server";
import { getConditions } from "@/lib/conditions";
import { getLivePage } from "@/lib/content/live";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const live = await getLivePage(slug);
  const entry = live && "page" in live ? live.entry : null;
  if (!entry || entry.lat === null || entry.lon === null) {
    return NextResponse.json({ error: "Ukjent sted eller mangler posisjon" }, { status: 404 });
  }

  const conditions = await getConditions(entry.lat, entry.lon, {
    freshwater: entry.tags.includes("freshwater") || entry.tags.includes("altitude"),
    abroad: entry.tags.includes("abroad"),
  });

  return NextResponse.json(conditions, {
    headers: { "cache-control": "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
