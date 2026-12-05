/**
 * Comments on a place. On dive sites and wrecks a comment can be a check-in:
 * dive facts and photos uploaded first through …/bilder.
 *
 *   GET    /api/pages/:slug/kommentarer                                 → { comments }
 *   POST   /api/pages/:slug/kommentarer { author?, body, checkin?, photos? } → { comment }
 *          checkin: { divedOn: "YYYY-MM-DD", visibility?, waterTemp?, depth? }; photos: [id, …]
 *   DELETE /api/pages/:slug/kommentarer?id=12                            → { ok }   (only the writer, by cookie)
 *
 * A comment needs text, unless it has photos.
 */
import { NextResponse, type NextRequest } from "next/server";
import { MAX_COMMENT_AUTHOR, MAX_COMMENT_BODY, addComment, cleanText, deleteOwnComment, listComments } from "@/lib/community";
import { MAX_PHOTOS_PER_CHECKIN, parseCheckin, type CheckinFacts } from "@/lib/checkins/rules";
import { PhotosNotFound } from "@/lib/checkins/store";
import { clientAddress, ensureVisitor, fail, rateLimited, readJson, rememberVisitor, sameOrigin, visitorId } from "@/lib/guards";
import { checkinPlace, placeSlug } from "@/lib/page-saves";
import { editingAvailable } from "@/lib/revisions";

type Params = { params: Promise<{ slug: string }> };
type Body = { author?: unknown; body?: unknown; website?: unknown; checkin?: unknown; photos?: unknown };

export async function GET(request: NextRequest, { params }: Params) {
  const slug = await placeSlug((await params).slug);
  if (!slug) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return NextResponse.json({ comments: [] });
  return NextResponse.json({ comments: await listComments(slug, visitorId(request)) }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const place = await checkinPlace((await params).slug);
  if (!place) return fail(404, "Fant ikke stedet.");
  if (!editingAvailable) return fail(503, "Kommentarer er ikke satt opp på denne serveren.");
  const body = await readJson<Body>(request, 20_000);
  if (!body || (body.body !== undefined && typeof body.body !== "string")) return fail(400, "Skriv en kommentar.");
  if (typeof body.website === "string" && body.website !== "") return fail(400, "Ugyldig forespørsel.");

  const photos = body.photos ?? [];
  if (!Array.isArray(photos) || !photos.every((id) => Number.isInteger(id) && id > 0) || new Set(photos).size !== photos.length) return fail(400, "Ugyldig forespørsel.");
  if (photos.length > MAX_PHOTOS_PER_CHECKIN) return fail(400, `Høyst ${MAX_PHOTOS_PER_CHECKIN} bilder per innsjekk.`);
  let checkin: CheckinFacts | null = null;
  if (body.checkin !== undefined && body.checkin !== null) {
    const parsed = parseCheckin(body.checkin);
    if (typeof parsed === "string") return fail(400, parsed);
    checkin = parsed;
  }
  if ((checkin || photos.length > 0) && !place.checkins) return fail(400, "Innsjekk kan bare gjøres på dykkesteder og vrak.");

  const text = cleanText(typeof body.body === "string" ? body.body : "", MAX_COMMENT_BODY + 1);
  if (text.length < 2 && photos.length === 0) return fail(400, "Skriv en kommentar.");
  if (text.length > MAX_COMMENT_BODY) return fail(400, `Kommentaren er for lang (høyst ${MAX_COMMENT_BODY} tegn).`);
  const author = typeof body.author === "string" ? cleanText(body.author.replace(/\s+/g, " "), MAX_COMMENT_AUTHOR) || null : null;
  if (rateLimited("comment", clientAddress(request), 5, 10 * 60 * 1000)) return fail(429, "Du har skrevet mange kommentarer på kort tid. Vent litt.");
  const visitor = ensureVisitor(request);
  // Photos wait under the visitor who uploaded them; a new visitor has none.
  if (photos.length > 0 && visitor.isNew) return fail(400, new PhotosNotFound().message);
  try {
    const comment = await addComment(place.slug, visitor.id, author, text, { checkin, photos: photos as number[] });
    return rememberVisitor(NextResponse.json({ comment }), visitor);
  } catch (error) {
    if (error instanceof PhotosNotFound) return fail(400, error.message);
    throw error;
  }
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
