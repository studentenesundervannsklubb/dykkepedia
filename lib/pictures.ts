/**
 * What is known about each picture from the old wiki: who uploaded it and
 * when, when it was taken, its description page, any permission it was used
 * under, and the places it belongs to. Built by `scripts/wiki/build-files.ts`
 * into `content/archive/files.json`, keyed by media path (as in
 * `content/media.json`). A field is present only when it is known.
 */
import fs from "node:fs";
import path from "node:path";
import type { Block } from "@/lib/doc/model";

export type PicturePerson = { name: string; slug: string };

/**
 * Why a picture belongs to a place:
 * - `page`: the page shows it now;
 * - `old-version`: an older old-wiki version of the page showed it;
 * - `description`: its old description page links to the page;
 * - `filename`: its file name names the place (only for pictures with no other place);
 * - `user-page`, `talk`, `project`: a user page, discussion page or project page
 *   showed it. `slug` is then the profile (`Bruker:Name`), the page the
 *   discussion belongs to (a main page or a profile) or the project page
 *   (`Dykkepedia:Tillatelser`).
 */
export type PlaceReason = "page" | "old-version" | "description" | "filename" | "user-page" | "talk" | "project";
export type PicturePlace = { slug: string; reason: PlaceReason };

export type PictureFacts = {
  uploader?: PicturePerson;
  /** When the shown version was uploaded: an instant, ISO 8601 in UTC. */
  uploaded?: string;
  /** When it was taken, from EXIF/XMP: the camera's local time without a zone ("2008-08-09T17:04:24"); never convert it. */
  taken?: string;
  /** The old file description page, converted to the document model. */
  description?: Block[];
  /** The photographer or rights holder as the description states it ("Foto: …", "© …"). */
  credit?: string;
  /** The source on the old wiki's Tillatelser page that covers the picture, e.g. "skovheim.org". */
  permission?: string;
  places: PicturePlace[];
};

/** The project page listing the permissions (`Dykkepedia.com:Tillatelser` on the old wiki). */
export const PERMISSIONS_PAGE = "Dykkepedia:Tillatelser";

let cache: Record<string, PictureFacts> | null = null;

/** Every picture's facts, read once per server process. */
export function getPictureFacts(): Record<string, PictureFacts> {
  if (cache) return cache;
  const file = path.join(process.cwd(), "content", "archive", "files.json");
  cache = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, PictureFacts>) : {};
  return cache;
}
