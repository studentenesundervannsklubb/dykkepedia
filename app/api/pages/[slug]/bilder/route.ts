/**
 * Upload one check-in photo to a dive site or wreck. It waits, unseen,
 * until the comment that carries it is posted (POST …/kommentarer with
 * `photos: [id]`), and is swept away after a day if it never is.
 *
 *   POST /api/pages/:slug/bilder  multipart: large, small, credit, keepGps ("1"/"0"), website (empty)
 *        → { photo: { id, width, height, takenAt, gpsKept } }
 *
 * Both files are checked and rewritten on the server (lib/upload/receive.ts,
 * sanitize.ts): the large keeps its EXIF, without GPS unless `keepGps` is
 * "1"; the small keeps none. One photo per request keeps each under
 * Vercel's 4.5 MB limit.
 */
import { NextResponse, type NextRequest } from "next/server";
import { storePendingPhoto, sweepPhotos } from "@/lib/checkins/store";
import { fail, rememberVisitor, sameOrigin } from "@/lib/guards";
import { checkinPlace } from "@/lib/page-saves";
import { editingAvailable } from "@/lib/revisions";
import { receivePhoto } from "@/lib/upload/receive";

type Params = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  const place = await checkinPlace((await params).slug);
  if (!place) return fail(404, "Fant ikke stedet.");
  if (!place.checkins) return fail(400, "Bilder kan bare legges til på dykkesteder og vrak.");
  if (!editingAvailable) return fail(503, "Bilder er ikke satt opp på denne serveren.");

  const received = await receivePhoto(request, place.slug);
  if ("refused" in received) return received.refused;
  const { visitor, photo } = received;

  await sweepPhotos().catch((error) => console.error("Sweeping photos failed", error));
  const id = await storePendingPhoto(photo);
  return rememberVisitor(NextResponse.json({ photo: { id, width: photo.width, height: photo.height, takenAt: photo.takenAt, gpsKept: photo.gpsKept } }), visitor);
}
