/** Vote counts for every place, for sorting and showing them in the lists. GET /api/stemmer → { slug: { up, down } } */
import { NextResponse } from "next/server";
import { allVoteCounts } from "@/lib/community";
import { editingAvailable } from "@/lib/revisions";

export const dynamic = "force-dynamic";

export async function GET() {
  const counts = editingAvailable ? await allVoteCounts() : {};
  // Browsers do not keep it; Vercel's CDN answers for a minute at a time, so a new vote shows in the lists within a minute.
  return NextResponse.json(counts, {
    headers: { "cache-control": "public, max-age=0, must-revalidate", "cdn-cache-control": "max-age=60, stale-while-revalidate=300" },
  });
}
