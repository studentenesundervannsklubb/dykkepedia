/**
 * Save or preview an edit of a page.
 *
 *   POST /api/pages/:slug  { text, comment?, parent, preview? }  → { detail } | { id }
 *   POST /api/pages/:slug  { restore: id | "import" }             → { id }
 *
 * Editing is open to anyone (the owner accepted that). The guards here only
 * stop accidents and the crudest abuse: same-origin requests, a size cap, a
 * honeypot field and a per-address rate limit. Every version is kept.
 */
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { resolveSlug } from "@/lib/content/load";
import {
  MAX_COMMENT_LENGTH,
  MAX_TEXT_LENGTH,
  StaleEditError,
  buildFromText,
  editingAvailable,
  importedSource,
  latestRevision,
  revisionText,
  saveRevision,
} from "@/lib/revisions";

type Body = { text?: unknown; comment?: unknown; parent?: unknown; preview?: unknown; restore?: unknown; website?: unknown };

const WINDOW_MS = 10 * 60 * 1000;
const MAX_SAVES = 20;
const recent = new Map<string, number[]>();

function rateLimited(address: string) {
  const now = Date.now();
  const times = (recent.get(address) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= MAX_SAVES) return true;
  times.push(now);
  recent.set(address, times);
  return false;
}

const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return fail(403, "Endringer må sendes fra nettstedet.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_TEXT_LENGTH * 2) return fail(413, "Teksten er for lang.");

  const resolved = resolveSlug((await params).slug);
  if (!resolved || "redirect" in resolved) return fail(404, "Siden finnes ikke.");
  const { slug, title } = resolved.page;

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return fail(400, "Ugyldig forespørsel.");
  }
  if (typeof body.website === "string" && body.website !== "") return fail(400, "Ugyldig forespørsel.");

  if (body.preview === true) {
    if (typeof body.text !== "string" || body.text.length > MAX_TEXT_LENGTH) return fail(413, "Teksten er for lang.");
    return NextResponse.json({ detail: buildFromText(slug, title, body.text, new Date().toISOString()).detail });
  }

  if (!editingAvailable) return fail(503, "Lagring er ikke satt opp på denne serveren.");
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(address)) return fail(429, "Du har lagret mange ganger på kort tid. Vent noen minutter og prøv igjen.");

  let text: string;
  let comment: string | null;
  let parent: number | null;
  if (body.restore !== undefined) {
    const latest = await latestRevision(slug);
    parent = latest?.id ?? null;
    if (body.restore === "import") {
      const source = await importedSource(slug);
      if (!source) return fail(404, "Fant ikke den første versjonen.");
      text = source.raw;
      comment = "Tilbake til den første versjonen";
    } else {
      const id = Number(body.restore);
      const restored = Number.isInteger(id) ? await revisionText(slug, id) : null;
      if (restored === null) return fail(404, "Fant ikke versjonen.");
      text = restored;
      comment = `Tilbake til versjon ${id}`;
    }
  } else {
    if (typeof body.text !== "string" || body.text.trim() === "") return fail(400, "Teksten kan ikke være tom.");
    if (body.text.length > MAX_TEXT_LENGTH) return fail(413, "Teksten er for lang.");
    text = body.text.replace(/\r\n?/g, "\n");
    comment = typeof body.comment === "string" && body.comment.trim() ? body.comment.trim().slice(0, MAX_COMMENT_LENGTH) : null;
    parent = body.parent === null ? null : Number(body.parent);
    if (parent !== null && !Number.isInteger(parent)) return fail(400, "Ugyldig forespørsel.");
  }

  try {
    const { id } = await saveRevision({ slug, title, raw: text, comment, parentId: parent });
    for (const path of new Set([`/wiki/${slug}`, `/wiki/${encodeURIComponent(slug)}`])) revalidatePath(path);
    revalidatePath("/");
    revalidatePath("/oversikt");
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof StaleEditError) return fail(409, error.message, { latest: error.latestId });
    console.error("Saving page failed", slug, error);
    return fail(500, "Kunne ikke lagre. Prøv igjen om litt.");
  }
}
