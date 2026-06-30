import fs from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { contentTypeFor, resolveMediaPath } from "@/lib/media";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const filePath = await resolveMediaPath(path.map(decodeURIComponent));
  if (!filePath) return new NextResponse("Not found", { status: 404 });
  const file = await fs.readFile(filePath);
  return new NextResponse(file, {
    headers: {
      "content-type": contentTypeFor(filePath),
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
