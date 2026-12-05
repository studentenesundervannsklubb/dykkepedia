import displayCopies from "@/content/display-copies.json";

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
 * The address to show a /media picture by: its display copy, about 2560 px
 * and a few hundred kilobytes, when it has one; otherwise `src` unchanged.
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
