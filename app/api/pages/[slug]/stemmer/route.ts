/**
 * Votes on a place: one per visitor (cookie), up or down.
 *
 *   GET  /api/pages/:slug/stemmer             → { up, down, mine }
 *   POST /api/pages/:slug/stemmer { value }   → { up, down, mine }   value: 1, -1 or 0 (take back)
 */
import { NextResponse, type NextRequest } from "next/server";
import { setVote, voteCounts } from "@/lib/community";
import { clientAddress, ensureVisitor, fail, rateLimited, readJson, rememberVisitor, sameOrigin, visitorId } from "@/lib/guards";
import { placeSlug } from "@/lib/page-saves";
import { editingAvailable } from "@/lib/revisions";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return NextResponse.json({ up: 0, down: 0, mine: 0 });
  return NextResponse.json(await voteCounts(slug, visitorId(request)), { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return fail(503, "Stemmer er ikke satt opp på denne serveren.");
  const body = await readJson<{ value?: unknown }>(request, 1000);
  const value = body?.value;
  if (value !== 1 && value !== -1 && value !== 0) return fail(400, "Ugyldig stemme.");
  if (rateLimited("vote", clientAddress(request), 60, 10 * 60 * 1000)) return fail(429, "For mange stemmer på kort tid. Vent litt.");
  const visitor = ensureVisitor(request);
  await setVote(slug, visitor.id, value);
  return rememberVisitor(NextResponse.json(await voteCounts(slug, visitor.id)), visitor);
}
