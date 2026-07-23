import { NextRequest, NextResponse } from "next/server";
import { getMedia } from "@/lib/media";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const media = await getMedia(path.map(decodeURIComponent));
  if (!media) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(media.content, {
    headers: {
      "content-type": media.contentType,
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
