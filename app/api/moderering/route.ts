/**
 * For the owner: the newest comments with their check-ins, and hiding or
 * showing a comment or a single photo. Needs the owner's key
 * (lib/moderation.ts).
 *
 *   GET  /api/moderering                    → { comments }
 *   POST /api/moderering { id, hidden }     → { ok }   a comment (its photos go with it)
 *   POST /api/moderering { photo, hidden }  → { ok }   one photo
 */
import { NextResponse, type NextRequest } from "next/server";
import { recentComments, setCommentHidden } from "@/lib/community";
import { setPhotoHidden } from "@/lib/checkins/store";
import { fail, readJson, sameOrigin } from "@/lib/guards";
import { moderatorRefusal } from "@/lib/moderation";

export async function GET(request: NextRequest) {
  const refused = moderatorRefusal(request);
  if (refused) return refused;
  return NextResponse.json({ comments: await recentComments() }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const refused = sameOrigin(request) ?? moderatorRefusal(request);
  if (refused) return refused;
  const body = await readJson<{ id?: unknown; photo?: unknown; hidden?: unknown }>(request, 1000);
  if (typeof body?.hidden !== "boolean") return fail(400, "Ugyldig forespørsel.");
  if (body.photo !== undefined) {
    const photo = Number(body.photo);
    if (!Number.isInteger(photo)) return fail(400, "Ugyldig forespørsel.");
    return (await setPhotoHidden(photo, body.hidden)) ? NextResponse.json({ ok: true }) : fail(404, "Fant ikke bildet.");
  }
  const id = Number(body.id);
  if (!Number.isInteger(id)) return fail(400, "Ugyldig forespørsel.");
  return (await setCommentHidden(id, body.hidden)) ? NextResponse.json({ ok: true }) : fail(404, "Fant ikke kommentaren.");
}
