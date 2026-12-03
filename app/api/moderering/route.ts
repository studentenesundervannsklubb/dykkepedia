/**
 * For the owner: the newest comments, and hiding or showing one.
 * Needs the `MODERATION_TOKEN` environment variable, sent as `x-moderation-token`.
 *
 *   GET  /api/moderering                 → { comments }
 *   POST /api/moderering { id, hidden }  → { ok }
 */
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { recentComments, setCommentHidden } from "@/lib/community";
import { clientAddress, fail, rateLimited, readJson, sameOrigin } from "@/lib/guards";

function allowed(request: NextRequest): NextResponse | null {
  const token = process.env.MODERATION_TOKEN;
  if (!token || token.length < 16) return fail(503, "Moderering er ikke satt opp (MODERATION_TOKEN mangler).");
  if (rateLimited("moderation", clientAddress(request), 30, 10 * 60 * 1000)) return fail(429, "For mange forsøk. Vent litt.");
  const given = Buffer.from(request.headers.get("x-moderation-token") ?? "");
  const wanted = Buffer.from(token);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return fail(401, "Feil nøkkel.");
  return null;
}

export async function GET(request: NextRequest) {
  const refused = allowed(request);
  if (refused) return refused;
  return NextResponse.json({ comments: await recentComments() }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const refused = sameOrigin(request) ?? allowed(request);
  if (refused) return refused;
  const body = await readJson<{ id?: unknown; hidden?: unknown }>(request, 1000);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || typeof body?.hidden !== "boolean") return fail(400, "Ugyldig forespørsel.");
  return (await setCommentHidden(id, body.hidden)) ? NextResponse.json({ ok: true }) : fail(404, "Fant ikke kommentaren.");
}
