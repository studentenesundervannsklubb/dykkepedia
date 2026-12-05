/**
 * For the owner: a check-in photo whether hidden or not, so /moderering can
 * show what it hides. Needs the owner's key; never cached.
 *
 *   GET /api/moderering/bilder/:id          → the small copy
 *   GET /api/moderering/bilder/:id?stor=1   → the large copy
 */
import { NextResponse, type NextRequest } from "next/server";
import { moderatorPhoto } from "@/lib/checkins/store";
import { fail } from "@/lib/guards";
import { moderatorRefusal } from "@/lib/moderation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refused = moderatorRefusal(request);
  if (refused) return refused;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return fail(404, "Fant ikke bildet.");
  const bytes = await moderatorPhoto(id, request.nextUrl.searchParams.get("stor") === "1" ? "stor" : "liten");
  if (!bytes) return fail(404, "Fant ikke bildet.");
  return new NextResponse(bytes as Uint8Array<ArrayBuffer>, { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store" } });
}
