import type { ImageRef } from "@/lib/doc/model";

export function mediaUrl(filePath: string | null | undefined) {
  if (!filePath) return null;
  const normalized = filePath.startsWith("images/") ? filePath : `images/${filePath}`;
  return `/media/${normalized.split("/").map(encodeURIComponent).join("/")}`;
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
export function imageSource(image: Pick<ImageRef, "src" | "upload">, size: PictureSize = "stor"): { src: string; unoptimized: boolean } | null {
  if (image.upload) return { src: pagePictureUrl(image.upload, size), unoptimized: true };
  const src = mediaUrl(image.src);
  return src ? { src, unoptimized: false } : null;
}
