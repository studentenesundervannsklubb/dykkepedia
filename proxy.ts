/**
 * Only visitors in Norway may use the site (the owner's decision).
 *
 * Vercel sets `x-vercel-ip-country` on every request from the address it
 * sees; a visitor cannot set it themselves. Requests without the header
 * (local development, other hosts) are let through. `ALLOWED_COUNTRIES`
 * overrides the list, comma-separated ISO codes; SJ is Svalbard and Jan Mayen.
 *
 * Search engines crawl mostly from abroad, so they are blocked too.
 *
 * Pictures under /media/ are let through: Vercel's image resizer
 * (/_next/image) fetches them from its own servers, which are not in
 * Norway, so blocking them broke every picture on the site. They are the
 * old wiki's public photos; the pages that show them stay blocked.
 */
import { NextResponse, type NextRequest } from "next/server";

const ALLOWED = new Set((process.env.ALLOWED_COUNTRIES ?? "NO,SJ").split(",").map((code) => code.trim().toUpperCase()));

const BLOCKED_PAGE = `<!DOCTYPE html>
<html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Dykkepedia</title>
<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#06183d;line-height:1.6}h1{font-size:1.5rem}</style></head>
<body><h1>Dykkepedia er bare tilgjengelig i Norge.</h1><p lang="en">Dykkepedia is only available in Norway.</p></body></html>`;

export function proxy(request: NextRequest) {
  const country = request.headers.get("x-vercel-ip-country");
  if (!country || ALLOWED.has(country.toUpperCase())) return NextResponse.next();
  return new NextResponse(BLOCKED_PAGE, { status: 403, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export const config = {
  // Everything except Next's own build files and the pictures (see above).
  matcher: ["/((?!_next/static|_next/image|media/).*)"],
};
