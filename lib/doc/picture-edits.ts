/**
 * What the picture cards in the editor do to a picture
 * (components/edit/picture-cards.tsx): its placement, its caption and
 * description, and another picture in its place. Pure, so the tests can
 * check them; the save check rebuilds the result anyway (lib/doc/validate.ts).
 */
import type { ImageRef, Inline } from "@/lib/doc/model";
import { inlineText } from "@/lib/doc/model";

/** The owner's three placements (docs/full-editing.md), as the pages store them. */
export const PLACEMENTS = [
  { key: "right", label: "Til høyre", float: "right", framed: true },
  { key: "left", label: "Til venstre", float: "left", framed: true },
  { key: "full", label: "Full bredde", float: "none", framed: false },
] as const;

export type Placement = (typeof PLACEMENTS)[number]["key"];

/** How the page shows a picture: framed ones float to their side; anything else stands across the text (components/wiki-content.tsx `Figure`). */
export function placementOf(block: { float: string; framed: boolean }): Placement {
  return block.framed && block.float === "right" ? "right" : block.framed && block.float === "left" ? "left" : "full";
}

/** A caption as one line of plain text, as a description holds it. */
export const plainCaption = (caption: Inline[] | undefined) => (caption ? inlineText(caption).replace(/\s+/g, " ").trim().slice(0, 300) : "");

/** A picture with a new caption. Its description follows the caption while it was the same (or empty); one written apart stays. */
export function withCaption(image: ImageRef, caption: Inline[] | undefined): ImageRef {
  const next: ImageRef = { ...image };
  if (caption) next.caption = caption;
  else delete next.caption;
  if (!image.alt || image.alt === plainCaption(image.caption)) {
    const alt = plainCaption(caption);
    if (alt) next.alt = alt;
    else delete next.alt;
  }
  return next;
}

/** A picture with a description of its own; empty gives none. */
export function withAlt(image: ImageRef, alt: string): ImageRef {
  const next: ImageRef = { ...image };
  if (alt) next.alt = alt;
  else delete next.alt;
  return next;
}

/** Another picture in the same place: the caption stays, and the description only as the caption's (a description written apart was of the old picture). */
export function replacedImage(old: ImageRef, image: ImageRef): ImageRef {
  const next: ImageRef = { ...image };
  if (old.caption) next.caption = old.caption;
  const alt = plainCaption(old.caption);
  if (alt) next.alt = alt;
  return next;
}
