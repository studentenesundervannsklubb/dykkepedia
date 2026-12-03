/**
 * Comments on a place.
 *
 *   GET    /api/pages/:slug/kommentarer                       → { comments }
 *   POST   /api/pages/:slug/kommentarer { author?, body }      → { comment }
 *   DELETE /api/pages/:slug/kommentarer?id=12                  → { ok }   (only the writer, by cookie)
 */
import { NextResponse, type NextRequest } from "next/server";
import { MAX_COMMENT_AUTHOR, MAX_COMMENT_BODY, addComment, cleanText, deleteOwnComment, listComments } from "@/lib/community";
import { clientAddress, ensureVisitor, fail, rateLimited, readJson, rememberVisitor, sameOrigin, visitorId } from "@/lib/guards";
import { placeSlug } from "@/lib/page-saves";
import { editingAvailable } from "@/lib/revisions";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return NextResponse.json({ comments: [] });
  return NextResponse.json({ comments: await listComments(slug, visitorId(request)) }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return fail(503, "Kommentarer er ikke satt opp på denne serveren.");
  const body = await readJson<{ author?: unknown; body?: unknown; website?: unknown }>(request, 20_000);
  if (!body || typeof body.body !== "string") return fail(400, "Skriv en kommentar.");
  if (typeof body.website === "string" && body.website !== "") return fail(400, "Ugyldig forespørsel.");
  const text = cleanText(body.body, MAX_COMMENT_BODY + 1);
  if (text.length < 2) return fail(400, "Skriv en kommentar.");
  if (text.length > MAX_COMMENT_BODY) return fail(400, `Kommentaren er for lang (høyst ${MAX_COMMENT_BODY} tegn).`);
  const author = typeof body.author === "string" ? cleanText(body.author.replace(/\s+/g, " "), MAX_COMMENT_AUTHOR) || null : null;
  if (rateLimited("comment", clientAddress(request), 5, 10 * 60 * 1000)) return fail(429, "Du har skrevet mange kommentarer på kort tid. Vent litt.");
  const visitor = ensureVisitor(request);
  const comment = await addComment(slug, visitor.id, author, text);
  return rememberVisitor(NextResponse.json({ comment }), visitor);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return fail(503, "Kommentarer er ikke satt opp på denne serveren.");
  const id = Number(request.nextUrl.searchParams.get("id"));
  const visitor = visitorId(request);
  if (!Number.isInteger(id) || !visitor) return fail(403, "Du kan bare slette dine egne kommentarer.");
  return (await deleteOwnComment(slug, id, visitor)) ? NextResponse.json({ ok: true }) : fail(403, "Du kan bare slette dine egne kommentarer.");
}
