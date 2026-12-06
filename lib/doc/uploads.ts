/**
 * Pictures uploaded into a page (`ImageRef.upload` in its text, and its
 * main picture's `upload`), found in a document or left out of it. Pure;
 * storage is in lib/page-pictures.ts.
 */
import type { Block, ImageRef } from "@/lib/doc/model";
import type { PageDoc } from "@/lib/doc/page-doc";

/** What a saved page takes from a stored picture: never from the browser. */
export type UsablePicture = { width: number; height: number; credit: string };

const isObject =(value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The id of an uploaded picture, as a document refers to it. */
export const uploadId = (image: unknown): number | null => {
  const id = isObject(image) ? image.upload : undefined;
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
};

/** Every uploaded picture in these blocks, each once, in order. */
export function uploadsInBlocks(blocks: readonly Block[]): number[] {
  const ids = new Set<number>();
  for (const block of blocks) {
    const images: ImageRef[] = block.type === "image" ? [block.image] : block.type === "gallery" ? block.images : [];
    for (const image of images) if (image.upload) ids.add(image.upload);
  }
  return [...ids];
}

/** Every uploaded picture in a page: its main picture's and those in its text. */
export function uploadsInDoc(doc: PageDoc): number[] {
  const main = doc.fields.image && "upload" in doc.fields.image ? [doc.fields.image.upload] : [];
  return [...new Set([...main, ...doc.sections.flatMap((section) => uploadsInBlocks(section.blocks))])];
}

/**
 * The uploaded pictures a document sent by a browser refers to, before it
 * is checked: what the server must look up to check it.
 */
export function uploadIdsIn(input: unknown): number[] {
  const ids = new Set<number>();
  const main = isObject(input) && isObject(input.fields) ? uploadId(input.fields.image) : null;
  if (main !== null) ids.add(main);
  const sections = isObject(input) && Array.isArray(input.sections) ? input.sections : [];
  for (const section of sections) {
    const blocks = isObject(section) && Array.isArray(section.blocks) ? section.blocks : [];
    for (const block of blocks) {
      if (!isObject(block)) continue;
      const images = block.type === "image" ? [block.image] : block.type === "gallery" && Array.isArray(block.images) ? block.images : [];
      for (const image of images) {
        const id = uploadId(image);
        if (id !== null) ids.add(id);
      }
    }
  }
  return [...ids];
}

/** The blocks without these uploaded pictures; a gallery left empty goes too. */
export function dropUploads(blocks: Block[], drop: ReadonlySet<number>): Block[] {
  if (drop.size === 0) return blocks;
  return blocks.flatMap((block): Block[] => {
    if (block.type === "image") return block.image.upload && drop.has(block.image.upload) ? [] : [block];
    if (block.type !== "gallery") return [block];
    const images = block.images.filter((image) => !(image.upload && drop.has(image.upload)));
    if (images.length === block.images.length) return [block];
    return images.length ? [{ ...block, images }] : [];
  });
}
