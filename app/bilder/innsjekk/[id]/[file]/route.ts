/**
 * Check-in photos: /bilder/innsjekk/:id/liten.jpg (the small copy, about
 * 640 px) and /bilder/innsjekk/:id/stor.jpg (the large copy, EXIF kept).
 *
 * Every request checks that neither the photo nor its comment is hidden,
 * so hiding one in /moderering stops its bytes being served. The cache is
 * short for that reason: a browser keeps a copy one minute and Vercel's CDN
 * two, after which a hidden photo is gone everywhere. A browser asking
 * again with the ETag gets 304 without the bytes being read from the
 * database, but only while the photo may still be seen.
 *
 * These URLs never go through /_next/image, which would keep resized copies
 * for 30 days whatever happens to the photo: pages show them with
 * `unoptimized`, and next.config.ts lets the resizer fetch only /media/**.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { PhotoSize } from "@/lib/checkins/rules";
import { visiblePhoto } from "@/lib/checkins/store";
import { editingAvailable } from "@/lib/revisions";

type Params = { params: Promise<{ id: string; file: string }> };

const FILES: Record<string, PhotoSize> = { "liten.jpg": "liten", "stor.jpg": "stor" };
const CACHE = "public, max-age=60, s-maxage=120";

const notFound = () => new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });

export async function GET(request: NextRequest, { params }: Params) {
  const { id: rawId, file } = await params;
  const id = Number(rawId);
  const size = FILES[file];
  if (!editingAvailable || !size || !Number.isInteger(id) || id < 1 || String(id) !== rawId) return notFound();

  const etag = `"innsjekk-${id}-${size}"`;
  if (request.headers.get("if-none-match")?.split(",").some((tag) => tag.trim() === etag)) {
    // The bytes of an id never change; only whether they may be seen.
    return (await visiblePhoto(id, size, false)) ? new NextResponse(null, { status: 304, headers: { etag, "cache-control": CACHE } }) : notFound();
  }
  const bytes = await visiblePhoto(id, size);
  if (!(bytes instanceof Uint8Array)) return notFound();
  return new NextResponse(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "image/jpeg",
      "content-length": String(bytes.length),
      "cache-control": CACHE,
      etag,
    },
  });
}
