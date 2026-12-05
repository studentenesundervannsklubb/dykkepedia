/**
 * The old wiki's file records, for the photo timeline: when each picture
 * was taken or uploaded, and which places it belongs to. Read from
 * `content/archive/files.json` (made by the old-wiki sync, keyed by media
 * path, e.g. "images/4/4b/025.JPG") when that file exists; without it the
 * timeline shows the page's own pictures undated.
 *
 * Expected shape per picture (other fields are ignored):
 *   { taken?: string, uploaded?: string, places?: [{ slug, reason }] }
 * `reason` is "page" for a picture on the page now; any other reason
 * ("old-version", "description", "filename", "user-page", "talk",
 * "project") brings the picture into that place's timeline as «Fra arkivet».
 *
 * Server only (reads the file system).
 */
import fs from "node:fs";
import path from "node:path";
import { getMediaIndex } from "@/lib/content/load";
import type { EntryDetail } from "@/lib/content/types";
import { archivePictures, pagePictures, type ArchiveDates, type ArchivePicture, type TimelinePicture } from "@/lib/checkins/timeline";

export type ArchiveFile = ArchiveDates & { places: Array<{ slug: string; reason: string }>; width: number | null; height: number | null };

const FILE = path.join(process.cwd(), "content", "archive", "files.json");

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const size = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** The records from parsed JSON, keeping only what the timeline uses and skipping anything malformed. */
export function normalizeArchiveFiles(raw: unknown): Map<string, ArchiveFile> {
  const files = new Map<string, ArchiveFile>();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return files;
  for (const [mediaPath, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const record = value as Record<string, unknown>;
    const places = Array.isArray(record.places)
      ? record.places.flatMap((place) => {
          const slug = text((place as Record<string, unknown> | null)?.slug);
          const reason = text((place as Record<string, unknown> | null)?.reason);
          return slug && reason ? [{ slug, reason }] : [];
        })
      : [];
    files.set(mediaPath, { taken: text(record.taken), uploaded: text(record.uploaded), places, width: size(record.width), height: size(record.height) });
  }
  return files;
}

let cached: Map<string, ArchiveFile> | null = null;

export function getArchiveFiles(): Map<string, ArchiveFile> {
  if (cached) return cached;
  try {
    cached = fs.existsSync(FILE) ? normalizeArchiveFiles(JSON.parse(fs.readFileSync(FILE, "utf8"))) : new Map();
  } catch (error) {
    console.error("Reading content/archive/files.json failed", error);
    cached = new Map();
  }
  return cached;
}

let sizes: Map<string, { width: number; height: number }> | null = null;

/** Picture sizes by media path, from content/media.json. */
function mediaSize(mediaPath: string) {
  sizes ??= new Map(
    [...getMediaIndex().values()].flatMap(([file, width, height]) => (width && height ? [[file, { width, height }] as const] : []))
  );
  return sizes.get(mediaPath) ?? null;
}

const PICTURE = /\.(jpe?g|png|gif|webp)$/i;

/**
 * A place's pictures for its timeline: those on the page (dated from the
 * file records, or for pictures uploaded in the editor from `uploadDates`),
 * then the old wiki's pictures that belong to the place for another reason
 * and are not on the page.
 */
export function placePictures(
  page: Pick<EntryDetail, "slug" | "image" | "imageCaption" | "blocks">,
  files: Map<string, ArchiveFile> = getArchiveFiles(),
  uploadDates: ReadonlyMap<number, ArchiveDates> = new Map()
): TimelinePicture[] {
  const own = pagePictures(page, (mediaPath) => files.get(mediaPath) ?? null, (id) => uploadDates.get(id) ?? null);
  const onPage = new Set(own.map((picture) => picture.key.slice("page:".length)));
  const extra: ArchivePicture[] = [];
  for (const [mediaPath, file] of files) {
    if (onPage.has(mediaPath) || !PICTURE.test(mediaPath)) continue;
    if (!file.places.some((place) => place.slug === page.slug && place.reason !== "page")) continue;
    const known = file.width && file.height ? { width: file.width, height: file.height } : mediaSize(mediaPath);
    if (known) extra.push({ path: mediaPath, ...known, dates: file });
  }
  return [...own, ...archivePictures(extra)];
}
