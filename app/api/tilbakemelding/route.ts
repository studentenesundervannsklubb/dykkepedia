/**
 * Feedback from the «Gi tilbakemelding» form. Stored for the owner (`/moderering`); nothing is sent on.
 *
 *   POST /api/tilbakemelding { body, email?, page?, website? }  → { ok }
 */
import { NextResponse, type NextRequest } from "next/server";
import { writingAvailable } from "@/lib/db";
import { addFeedback, parseFeedback } from "@/lib/feedback";
import { clientAddress, ensureVisitor, fail, rateLimited, readJson, rememberVisitor, sameOrigin } from "@/lib/guards";

export async function POST(request: NextRequest) {
  const refused = sameOrigin(request);
  if (refused) return refused;
  if (!writingAvailable) return fail(503, "Tilbakemeldinger er ikke satt opp på denne serveren.");
  const parsed = parseFeedback(await readJson(request, 20_000));
  if ("error" in parsed) return fail(400, parsed.error);
  if (rateLimited("feedback", clientAddress(request), 5, 10 * 60 * 1000)) return fail(429, "Du har sendt mange tilbakemeldinger på kort tid. Vent litt.");
  const visitor = ensureVisitor(request);
  await addFeedback(visitor.id, parsed.feedback);
  return rememberVisitor(NextResponse.json({ ok: true }), visitor);
}
