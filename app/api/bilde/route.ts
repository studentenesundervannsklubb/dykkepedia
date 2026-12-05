/**
 * What is known about one picture, for the picture overlay.
 *
 *   GET /api/bilde?sti=images/a/a2/Kongstind.jpg
 *     → { uploader?, uploaded?, taken?, description?, permission? }
 *
 * `sti` is the media path exactly as stored (as in content/media.json, some
 * with decomposed letters). The facts come from content/archive/files.json
 * (lib/pictures.ts); the overlay asks when a picture is shown, so pages carry
 * none of it. Pictures with nothing known answer with an empty object.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getPictureFacts, type PictureFacts } from "@/lib/pictures";

export type PictureFactsResponse = Omit<PictureFacts, "places" | "credit">;

export async function GET(request: NextRequest) {
  const sti = request.nextUrl.searchParams.get("sti") ?? "";
  const facts = sti.startsWith("images/") ? getPictureFacts()[sti] : undefined;
  const body: PictureFactsResponse = {};
  if (facts) {
    if (facts.uploader) body.uploader = facts.uploader;
    if (facts.uploaded) body.uploaded = facts.uploaded;
    if (facts.taken) body.taken = facts.taken;
    if (facts.description) body.description = facts.description;
    if (facts.permission) body.permission = facts.permission;
  }
  return NextResponse.json(body, {
    status: facts ? 200 : 404,
    headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
