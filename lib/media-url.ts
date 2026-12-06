import displayCopies from "@/content/display-copies.json";
import type { ImageInfo } from "@/lib/content/types";
import type { ImageRef } from "@/lib/doc/model";

/**
 * Pictures that have a display copy (scripts/wiki/display-copies.ts): stored
 * path of the original → the copy's size. Small enough for the browser.
 */
const DISPLAY_COPIES: Record<string, { width: number; height: number }> = displayCopies;

export function mediaUrl(filePath: string | null | undefined) {
  if (!filePath) return null;
  const normalized = filePath.startsWith("images/") ? filePath : `images/${filePath}`;
  return urlFor(normalized);
}

function urlFor(storedPath: string) {
  return `/media/${storedPath.split("/").map(encodeURIComponent).join("/")}`;
}

/** The stored path of a picture served from /media ("images/a/a2/Kongstind.jpg"), or null. */
export function mediaPathOf(src: string): string | null {
  if (!src.startsWith("/media/images/")) return null;
  try {
    return src.slice("/media/".length).split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}

/**
 * Where an original's display copy is stored: under display/, so never a
 * picture's own path (those are all under images/). ".jpg" is added to names
 * that do not already say JPEG, since the copy is one ("X.png" → "X.png.jpg").
 */
export function displayPath(original: string): string {
  return `display/${original}${/\.jpe?g$/i.test(original) ? "" : ".jpg"}`;
}

/**
 * The address to show a /media picture by: its display copy (at most 2560 px,
 * under 2 MB) when it has one; otherwise `src` unchanged.
 * Links, «Vis originalfilen» and the picture's facts keep the original.
 */
export function displaySrc(src: string): string {
  const original = mediaPathOf(src);
  if (original === null || !Object.hasOwn(DISPLAY_COPIES, original)) return src;
  return urlFor(displayPath(original));
}

/**
 * The stored path a /media request may read, or null: a picture under
 * images/ or a display copy under display/images/. Only whole "." and ".."
 * segments are refused: file names may hold two dots ("Tr50..jpg").
 */
export function servablePath(parts: string[]): string | null {
  const requested = parts.join("/");
  if (!requested.startsWith("images/") && !requested.startsWith("display/images/")) return null;
  // Split again: a decoded part may itself hold a "/" ("%2F..").
  if (requested.split("/").some((part) => part === ".." || part === ".")) return null;
  return requested;
}

export type PictureSize = "liten" | "stor";

/** Where a picture uploaded into a page is served (app/bilder/side). */
export function pagePictureUrl(id: number, size: PictureSize) {
  return `/bilder/side/${id}/${size}.jpg`;
}

/**
 * Where a picture in a page's text is shown from. An uploaded picture comes
 * as stored, never through the image resizer (`unoptimized`), so hiding it
 * in /moderering takes it away; an archive picture goes through /media.
 */
export function imageSource(image: Pick<ImageRef, "src" | "upload"> | ImageInfo, size: PictureSize = "stor"): { src: string; unoptimized: boolean } | null {
  if ("upload" in image && image.upload) return { src: pagePictureUrl(image.upload, size), unoptimized: true };
  const src = "src" in image ? mediaUrl(image.src) : null;
  return src ? { src, unoptimized: false } : null;
}

/** What tells two pictures apart: an archive picture's stored path, an upload's id. */
export function pictureKey(image: Pick<ImageRef, "src" | "upload"> | ImageInfo): string | null {
  if ("upload" in image && image.upload) return `upload:${image.upload}`;
  return "src" in image && image.src ? image.src : null;
}
