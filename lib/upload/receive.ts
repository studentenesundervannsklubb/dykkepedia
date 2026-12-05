/**
 * Receiving one uploaded photo on the server, for check-ins
 * (app/api/pages/[slug]/bilder) and pictures in a page's text
 * (app/api/pages/[slug]/sidebilder): the size, the rate limits shared by
 * both, the honeypot, the «Foto» name, and both files checked and rewritten
 * (lib/upload/sanitize.ts). Server only.
 *
 * Multipart fields: large, small, credit, keepGps ("1"/"0"), website (empty).
 */
import type { NextRequest, NextResponse } from "next/server";
import { cleanText } from "@/lib/community";
import { MAX_CREDIT, MAX_PHOTO_BYTES_PER_DAY, MAX_PHOTOS_PER_HOUR, PHOTO_LIMITS } from "@/lib/checkins/rules";
import { type NewPhoto, photoBytesSince, photosUploadedSince } from "@/lib/checkins/store";
import { clientAddress, ensureVisitor, fail, rateLimited } from "@/lib/guards";
import { UploadRejected, sanitizeJpeg } from "@/lib/upload/sanitize";

const HOUR = 60 * 60 * 1000;

export type Received = { visitor: { id: string; isNew: boolean }; photo: NewPhoto };

/** The photo ready to store for `slug`, or the response refusing it. */
export async function receivePhoto(request: NextRequest, slug: string): Promise<Received | { refused: NextResponse }> {
  const refuse = (status: number, message: string) => ({ refused: fail(status, message) });
  if (Number(request.headers.get("content-length") ?? 0) > PHOTO_LIMITS.requestBytes) return refuse(413, "Bildet er for stort.");
  if (rateLimited("photo", clientAddress(request), 30, HOUR)) return refuse(429, "Du har lastet opp mange bilder på kort tid. Prøv igjen senere.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return refuse(400, "Ugyldig forespørsel.");
  }
  const website = form.get("website");
  if (typeof website === "string" && website !== "") return refuse(400, "Ugyldig forespørsel.");
  const large = form.get("large");
  const small = form.get("small");
  if (!(large instanceof Blob) || !(small instanceof Blob)) return refuse(400, "Bildet mangler.");
  const credit = cleanText(String(form.get("credit") ?? "").replace(/\s+/g, " "), MAX_CREDIT);
  if (!credit) return refuse(400, "Skriv hvem som tok bildet (Foto).");

  const visitor = ensureVisitor(request);
  const now = Date.now();
  if ((await photosUploadedSince(visitor.id, new Date(now - HOUR).toISOString())) >= MAX_PHOTOS_PER_HOUR) {
    return refuse(429, "Du har lastet opp mange bilder på kort tid. Prøv igjen senere.");
  }
  if ((await photoBytesSince(new Date(now - 24 * HOUR).toISOString())) >= MAX_PHOTO_BYTES_PER_DAY) {
    return refuse(503, "Bildeopplastingen er stengt resten av døgnet. Prøv igjen i morgen.");
  }

  let stored;
  let thumb;
  try {
    stored = sanitizeJpeg(new Uint8Array(await large.arrayBuffer()), { keepExif: true, keepGps: form.get("keepGps") === "1", maxBytes: PHOTO_LIMITS.largeBytes, maxSide: PHOTO_LIMITS.largeSide });
    thumb = sanitizeJpeg(new Uint8Array(await small.arrayBuffer()), { keepExif: false, keepGps: false, maxBytes: PHOTO_LIMITS.smallBytes, maxSide: PHOTO_LIMITS.smallSide });
  } catch (error) {
    if (error instanceof UploadRejected) return refuse(400, error.message);
    throw error;
  }
  // The small copy must be the same picture's shape.
  if (Math.abs(stored.width / stored.height - thumb.width / thumb.height) > 0.02 * (stored.width / stored.height)) return refuse(400, "Bildet kunne ikke leses.");

  return {
    visitor,
    photo: {
      slug,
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
    },
  };
}
