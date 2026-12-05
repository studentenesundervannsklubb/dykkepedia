/**
 * The owner's key for `/moderering`: the `MODERATION_TOKEN` environment
 * variable, sent as `x-moderation-token`. Only wrong keys count towards the
 * limit, so the owner is never locked out while working through a wave of spam.
 *
 * The same check as in `app/api/moderering/route.ts`, sharing its limit
 * (`moderation-wrong-key`); that route can use this one.
 */
import { timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { clientAddress, fail, rateLimited, recentHits } from "@/lib/guards";

const WRONG_KEY_LIMIT = 10;
const WRONG_KEY_WINDOW = 10 * 60 * 1000;

/** Null when the request carries the right key, else the response to send. */
export function moderationRefused(request: NextRequest): NextResponse | null {
  const token = process.env.MODERATION_TOKEN;
  if (!token || token.length < 16) return fail(503, "Moderering er ikke satt opp (MODERATION_TOKEN mangler).");
  const address = clientAddress(request);
  if (recentHits("moderation-wrong-key", address, WRONG_KEY_WINDOW) >= WRONG_KEY_LIMIT) return fail(429, "For mange feil forsøk. Vent litt.");
  const given = Buffer.from(request.headers.get("x-moderation-token") ?? "");
  const wanted = Buffer.from(token);
  if (given.length === wanted.length && timingSafeEqual(given, wanted)) return null;
  rateLimited("moderation-wrong-key", address, WRONG_KEY_LIMIT, WRONG_KEY_WINDOW);
  return fail(401, "Feil nøkkel.");
}
