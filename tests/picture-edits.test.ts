/**
 * The editor's picture cards (components/edit/picture-cards.tsx): placement,
 * captions that keep their sources, descriptions that follow the caption,
 * and another picture in the same place.
 */
import { describe, expect, it } from "vitest";
import type { ImageRef, Inline } from "@/lib/doc/model";
import { placementOf, replacedImage, withAlt, withCaption } from "@/lib/doc/picture-edits";
import { captionFromTiptap, captionToTiptap } from "@/lib/doc/tiptap";

const picture: ImageRef = { file: "Spring 5286e.jpg", caption: [{ t: "text", v: "Baugen" }], alt: "Baugen", src: "images/6/65/Spring_5286e.jpg", width: 800, height: 600 };

describe("placement", () => {
  it("reads the stored combinations as the page shows them", () => {
    expect(placementOf({ float: "right", framed: true })).toBe("right");
    expect(placementOf({ float: "left", framed: true })).toBe("left");
    expect(placementOf({ float: "none", framed: false })).toBe("full");
    // Unframed pictures never float on the page, and a framed one with no side stands across.
    expect(placementOf({ float: "right", framed: false })).toBe("full");
    expect(placementOf({ float: "none", framed: true })).toBe("full");
  });
});

describe("captions", () => {
  it("survive their own editor, sources and formatting included", () => {
    const caption: Inline[] = [
      { t: "text", v: "Foto: " },
      { t: "link", kind: "external", href: "https://example.no", c: [{ t: "strong", c: [{ t: "text", v: "Kari" }] }] },
      { t: "ref", n: 0, note: [{ t: "text", v: "Fra boka" }] } as Inline,
    ];
    expect(captionFromTiptap(captionToTiptap(caption))).toEqual(caption);
    expect(captionFromTiptap(captionToTiptap(undefined))).toBeUndefined();
  });

  it("take the description along while it was the caption's", () => {
    const next = withCaption(picture, [{ t: "text", v: "Baugen  i 2009" }]);
    expect(next.alt).toBe("Baugen i 2009");
    expect(withCaption(picture, undefined)).toEqual({ file: picture.file, src: picture.src, width: 800, height: 600 });
    // A description written apart stays.
    const own = withAlt(picture, "Rusten baug med sjøanemoner");
    expect(withCaption(own, [{ t: "text", v: "Ny tekst" }]).alt).toBe("Rusten baug med sjøanemoner");
    expect(withAlt(picture, "")).not.toHaveProperty("alt");
  });

  it("stay when the picture is changed; a description written apart goes", () => {
    const other: ImageRef = { file: "Spring1.jpg", src: "images/a/a1/Spring1.jpg", width: 400, height: 300 };
    expect(replacedImage(withAlt(picture, "Rusten baug"), other)).toEqual({ ...other, caption: picture.caption, alt: "Baugen" });
    expect(replacedImage({ file: "x", src: "images/x.jpg" }, other)).toEqual(other);
  });
});
