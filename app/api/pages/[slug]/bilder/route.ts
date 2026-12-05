/**
 * Upload one check-in photo to a dive site or wreck. It waits, unseen,
 * until the comment that carries it is posted (POST …/kommentarer with
 * `photos: [id]`), and is swept away after a day if it never is.
 *
 *   POST /api/pages/:slug/bilder  multipart: large, small, credit, keepGps ("1"/"0"), website (empty)
 *        → { photo: { id, width, height, takenAt, gpsKept } }
 *
 * Both files are checked and rewritten on the server (lib/upload/sanitize.ts):
 * the large keeps its EXIF, without GPS unless `keepGps` is "1"; the small
 * keeps none. One photo per request keeps each under Vercel's 4.5 MB limit.
 */
import { NextResponse, type NextRequest } from "next/server";
import { cleanText } from "@/lib/community";
import { MAX_CREDIT, MAX_PHOTO_BYTES_PER_DAY, MAX_PHOTOS_PER_HOUR, PHOTO_LIMITS } from "@/lib/checkins/rules";
import { photoBytesSince, photosUploadedSince, storePendingPhoto, sweepPhotos } from "@/lib/checkins/store";
import { clientAddress, ensureVisitor, fail, rateLimited, rememberVisitor, sameOrigin } from "@/lib/guards";
import { checkinPlace } from "@/lib/page-saves";
import { editingAvailable } from "@/lib/revisions";
import { UploadRejected, sanitizeJpeg } from "@/lib/upload/sanitize";

type Params = { params: Promise<{ slug: string }> };

const HOUR = 60 * 60 * 1000;

export async function POST(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const place = await checkinPlace((await params).slug);
  if (!place) return fail(404, "Fant ikke stedet.");
  if (!place.checkins) return fail(400, "Bilder kan bare legges til på dykkesteder og vrak.");
  if (!editingAvailable) return fail(503, "Bilder er ikke satt opp på denne serveren.");
  if (Number(request.headers.get("content-length") ?? 0) > PHOTO_LIMITS.requestBytes) return fail(413, "Bildet er for stort.");
  if (rateLimited("photo", clientAddress(request), 30, HOUR)) return fail(429, "Du har lastet opp mange bilder på kort tid. Prøv igjen senere.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Ugyldig forespørsel.");
  }
  const website = form.get("website");
  if (typeof website === "string" && website !== "") return fail(400, "Ugyldig forespørsel.");
  const large = form.get("large");
  const small = form.get("small");
  if (!(large instanceof Blob) || !(small instanceof Blob)) return fail(400, "Bildet mangler.");
  const credit = cleanText(String(form.get("credit") ?? "").replace(/\s+/g, " "), MAX_CREDIT);
  if (!credit) return fail(400, "Skriv hvem som tok bildet (Foto).");

  const visitor = ensureVisitor(request);
  const now = Date.now();
  if ((await photosUploadedSince(visitor.id, new Date(now - HOUR).toISOString())) >= MAX_PHOTOS_PER_HOUR) {
    return fail(429, "Du har lastet opp mange bilder på kort tid. Prøv igjen senere.");
  }
  if ((await photoBytesSince(new Date(now - 24 * HOUR).toISOString())) >= MAX_PHOTO_BYTES_PER_DAY) {
    return fail(503, "Bildeopplastingen er stengt resten av døgnet. Prøv igjen i morgen.");
  }

  let stored;
  let thumb;
  try {
    stored = sanitizeJpeg(new Uint8Array(await large.arrayBuffer()), { keepExif: true, keepGps: form.get("keepGps") === "1", maxBytes: PHOTO_LIMITS.largeBytes, maxSide: PHOTO_LIMITS.largeSide });
    thumb = sanitizeJpeg(new Uint8Array(await small.arrayBuffer()), { keepExif: false, keepGps: false, maxBytes: PHOTO_LIMITS.smallBytes, maxSide: PHOTO_LIMITS.smallSide });
  } catch (error) {
    if (error instanceof UploadRejected) return fail(400, error.message);
    throw error;
  }
  // The small copy must be the same picture's shape.
  if (Math.abs(stored.width / stored.height - thumb.width / thumb.height) > 0.02 * (stored.width / stored.height)) return fail(400, "Bildet kunne ikke leses.");

  await sweepPhotos().catch((error) => console.error("Sweeping photos failed", error));
  const id = await storePendingPhoto({
    slug: place.slug,
    voter: visitor.id,
    photographer: credit,
    takenAt: stored.takenAt,
    gpsKept: stored.gpsKept,
    width: stored.width,
    height: stored.height,
    smallWidth: thumb.width,
    smallHeight: thumb.height,
    large: stored.bytes,
    small: thumb.bytes,
  });
  return rememberVisitor(NextResponse.json({ photo: { id, width: stored.width, height: stored.height, takenAt: stored.takenAt, gpsKept: stored.gpsKept } }), visitor);
}
