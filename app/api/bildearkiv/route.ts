/**
 * The picture archive for the editor's picker (lib/archive-pictures.ts).
 * Built once, at build time, and cached like a file: it changes only with
 * the archive, which changes with a deploy.
 */
import { archiveEntries } from "@/lib/archive-pictures";

export const dynamic = "force-static";

export function GET() {
  return Response.json(archiveEntries(), { headers: { "Cache-Control": "public, max-age=3600" } });
}
