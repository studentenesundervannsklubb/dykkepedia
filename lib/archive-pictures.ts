/**
 * The picture archive as the editor's picker shows it
 * (components/edit/archive-picker.tsx, GET /api/bildearkiv): every picture
 * /bilder lists that a page can show (it has a size), newest first, with the
 * pages it belongs to and its «Foto» name for searching. The save check takes
 * the same pictures (lib/content/load.ts `getArchivePicture`).
 */
import { getMediaIndex } from "@/lib/content/load";
import { type PictureFacts, getPictureFacts } from "@/lib/pictures";

/** One picture: stored path, size, the slugs of the pages it belongs to (the page showing it first), its «Foto» name. */
export type ArchiveEntry = [path: string, width: number, height: number, places: string[], credit: string | null];

const REASON_ORDER = ["page", "old-version", "description", "filename", "talk", "user-page", "project"];

function dateOf(facts: PictureFacts) {
  return facts.taken ?? facts.uploaded ?? "";
}

export function archiveEntries(): ArchiveEntry[] {
  const facts = getPictureFacts();
  const entries: { entry: ArchiveEntry; date: string }[] = [];
  for (const [path, width, height] of getMediaIndex().values()) {
    if (!width || !height) continue;
    const known = facts[path];
    const places = [...(known?.places ?? [])].sort((a, b) => REASON_ORDER.indexOf(a.reason) - REASON_ORDER.indexOf(b.reason)).map((place) => place.slug);
    entries.push({ entry: [path, width, height, [...new Set(places)], known?.credit ?? known?.uploader?.name ?? null], date: known ? dateOf(known) : "" });
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.entry[0].localeCompare(b.entry[0])).map(({ entry }) => entry);
}
