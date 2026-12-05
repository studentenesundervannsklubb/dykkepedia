/**
 * Pictures uploaded into pages: /bilder/side/:id/liten.jpg (the small copy)
 * and /bilder/side/:id/stor.jpg (the large copy, EXIF kept).
 *
 * As for check-in photos (app/bilder/innsjekk): every request checks that
 * the picture is not hidden, the cache is short (a browser one minute,
 * Vercel's CDN two), and the URLs never go through /_next/image. A picture
 * not yet in a saved version is served only to the visitor who uploaded it,
 * and never cached, so the editor can show it before the page is saved.
 */
import { NextResponse, type NextRequest } from "next/server";
import { visitorId } from "@/lib/guards";
import type { PictureSize } from "@/lib/media-url";
import { servedPicture } from "@/lib/page-pictures";
import { editingAvailable } from "@/lib/revisions";

type Params = { params: Promise<{ id: string; file: string }> };

const FILES: Record<string, PictureSize> = { "liten.jpg": "liten", "stor.jpg": "stor" };
const CACHE = "public, max-age=60, s-maxage=120";
const WAITING = "private, no-store";

const notFound = () => new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });

export async function GET(request: NextRequest, { params }: Params) {
  const { id: rawId, file } = await params;
  const id = Number(rawId);
  const size = FILES[file];
  if (!editingAvailable || !size || !Number.isInteger(id) || id < 1 || String(id) !== rawId) return notFound();
  const voter = visitorId(request);

  const etag = `"side-${id}-${size}"`;
  if (request.headers.get("if-none-match")?.split(",").some((tag) => tag.trim() === etag)) {
    // The bytes of an id never change; only whether they may be seen.
    const served = await servedPicture(id, size, voter, false);
    if (!served) return notFound();
    return new NextResponse(null, { status: 304, headers: { etag, "cache-control": served.waiting ? WAITING : CACHE } });
  }
  const served = await servedPicture(id, size, voter);
  if (!served?.data) return notFound();
  return new NextResponse(served.data as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "image/jpeg",
      "content-length": String(served.data.length),
      "cache-control": served.waiting ? WAITING : CACHE,
      etag,
    },
  });
}
