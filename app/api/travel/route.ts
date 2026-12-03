import { NextRequest, NextResponse } from "next/server";
import { getLivePage } from "@/lib/content/live";
import { validCoordinates } from "@/lib/content/normalize";

/**
 * Driving time from the visitor's position to a site, on request only.
 *
 * The visitor's position is rounded to two decimals (about 1 km) before it
 * leaves this server, which also lets nearby requests share a cache entry.
 * ROUTING_URL selects the OSRM instance; the public demo server is meant for
 * light use, so run your own instance if traffic grows.
 */
const ROUTING_URL = (process.env.ROUTING_URL ?? "https://router.project-osrm.org").replace(/\/$/, "");
// Deliberately not MET_USER_AGENT: that one carries the owner's contact address, which the routing server does not need.
const USER_AGENT = process.env.ROUTING_USER_AGENT ?? "dykkepedia/1.0";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("to") ?? "";
  const lat = Math.round(Number(request.nextUrl.searchParams.get("lat")) * 100) / 100;
  const lon = Math.round(Number(request.nextUrl.searchParams.get("lon")) * 100) / 100;
  const live = slug ? await getLivePage(slug) : null;
  const entry = live && "page" in live ? live.entry : null;
  if (!entry || entry.lat === null || entry.lon === null || !validCoordinates(lat, lon)) {
    return NextResponse.json({ error: "Ugyldig forespørsel" }, { status: 400 });
  }

  const url = `${ROUTING_URL}/route/v1/driving/${lon},${lat};${entry.lon.toFixed(6)},${entry.lat.toFixed(6)}?overview=false&alternatives=false`;
  try {
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    });
    const data = (await response.json()) as { code: string; routes?: Array<{ duration: number; distance: number }>; waypoints?: Array<{ distance: number }> };
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route) return NextResponse.json({ error: "Fant ingen kjørerute" }, { status: 404 });
    return NextResponse.json(
      {
        minutes: Math.max(1, Math.round(route.duration / 60)),
        km: Math.round(route.distance / 100) / 10,
        roadDistance: Math.round(data.waypoints?.[1]?.distance ?? 0),
      },
      { headers: { "cache-control": "private, max-age=3600" } }
    );
  } catch {
    return NextResponse.json({ error: "Rutetjenesten svarer ikke" }, { status: 502 });
  }
}
