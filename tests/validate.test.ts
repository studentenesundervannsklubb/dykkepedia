/**
 * The save check (lib/doc/validate.ts) rebuilds pictures, galleries, tables
 * and formulas from known data: what the browser sends never decides what a
 * reader's browser loads (docs/full-editing.md).
 */
import { describe, expect, it } from "vitest";
import type { Block, Inline } from "@/lib/doc/model";
import { mathInline } from "@/lib/doc/math";
import { type PageDoc, newDoc } from "@/lib/doc/page-doc";
import { type ArchivePicture, InvalidDoc, validateDoc } from "@/lib/doc/validate";

const ARCHIVE: Record<string, ArchivePicture> = {
  "images/a/a2/Kongstind.jpg": { file: "Kongstind.jpg", width: 1600, height: 1200 },
  "images/b/b1/Vrak_1.jpg": { file: "Vrak 1.jpg", width: 800, height: 600 },
};

function check(blocks: unknown[], base: PageDoc = newDoc("article", "Prøve"), notes: Inline[][] = []): Block[] {
  const doc = { ...base, sections: [{ key: "tekst", blocks }], notes };
  return validateDoc(JSON.parse(JSON.stringify(doc)), {
    base,
    resolvePage: () => null,
    mediaPaths: new Set(),
    uploads: new Map(),
    archivePicture: (path) => ARCHIVE[path] ?? null,
  }).sections[0].blocks;
}

const refused = (blocks: unknown[]) => expect(() => check(blocks)).toThrow(InvalidDoc);

/** The main picture a document sent with `image` is saved with, against `base`. */
function mainPicture(image: unknown, base: PageDoc = newDoc("dive_site", "Prøve"), uploads = new Map([[7, { width: 2000, height: 1500, credit: "Kari Nordmann" }]])) {
  const doc = { ...base, fields: { ...base.fields, image, imageCaption: [{ t: "text", v: "Fra land" }] } };
  return validateDoc(JSON.parse(JSON.stringify(doc)), { base, resolvePage: () => null, mediaPaths: new Set(), uploads, archivePicture: (path) => ARCHIVE[path] ?? null }).fields;
}

describe("the main picture", () => {
  it("is any archive picture, its size the archive's, or an upload, its size and photographer the stored picture's", () => {
    expect(mainPicture({ src: "images/a/a2/Kongstind.jpg", width: 1, height: 1, alt: " Kongstind fra land " }).image).toEqual({ src: "images/a/a2/Kongstind.jpg", width: 1600, height: 1200, alt: "Kongstind fra land" });
    expect(mainPicture({ upload: 7, src: "images/a/a2/Kongstind.jpg", width: 1, height: 1, credit: "Noen andre", alt: "" }).image).toEqual({ upload: 7, credit: "Kari Nordmann", width: 2000, height: 1500, alt: "" });
    expect(mainPicture(null)).toMatchObject({ image: null, imageCaption: null });
  });

  it("refuses a picture the archive doesn't have and an upload this save may not use", () => {
    expect(() => mainPicture({ src: "images/0/00/Finnes_ikke.jpg", width: 10, height: 10, alt: "" })).toThrow(InvalidDoc);
    expect(() => mainPicture({ upload: 8, width: 10, height: 10, credit: "", alt: "" })).toThrow(/Fant ikke et av bildene/);
    expect(() => mainPicture("images/a/a2/Kongstind.jpg")).toThrow(InvalidDoc);
  });

  it("keeps the page's own as it is, even where the archive no longer has it", () => {
    const base = newDoc("dive_site", "Prøve");
    base.fields.image = { src: "images/9/99/Borte.jpg", width: 640, height: 480, alt: "Gammel" };
    expect(mainPicture({ ...base.fields.image }, base).image).toEqual(base.fields.image);
  });
});

describe("pictures", () => {
  it("takes an archive picture's name and size from the archive, and its placement as one of three", () => {
    const [block] = check([
      { type: "image", image: { file: "evil.svg", src: "images/a/a2/Kongstind.jpg", width: 1, height: 99999, caption: [{ t: "text", v: "Baugen" }], alt: " Baugen ", extra: "x" }, float: "center", framed: true },
    ]);
    expect(block).toEqual({
      type: "image",
      image: { file: "Kongstind.jpg", caption: [{ t: "text", v: "Baugen" }], alt: "Baugen", src: "images/a/a2/Kongstind.jpg", width: 1600, height: 1200 },
      float: "none",
      framed: true,
    });
  });

  it("refuses a picture the archive doesn't have, or one without a path", () => {
    refused([{ type: "image", image: { file: "x.jpg", src: "images/0/00/Finnes_ikke.jpg", width: 10, height: 10 }, float: "right", framed: true }]);
    refused([{ type: "image", image: { file: "x.jpg", src: "https://example.com/x.jpg" }, float: "none", framed: false }]);
    refused([{ type: "image", image: { file: "x.jpg" }, float: "none", framed: false }]);
  });

  it("rebuilds a gallery: each picture from the archive, captions as text, never empty", () => {
    const [block] = check([
      {
        type: "gallery",
        images: [
          { file: "a", src: "images/b/b1/Vrak_1.jpg", caption: [{ t: "strong", c: [{ t: "text", v: "Vraket" }] }] },
          { file: "b", src: "images/a/a2/Kongstind.jpg" },
        ],
        caption: [{ t: "text", v: "Fra 2009" }],
      },
    ]);
    expect(block).toEqual({
      type: "gallery",
      images: [
        { file: "Vrak 1.jpg", caption: [{ t: "strong", c: [{ t: "text", v: "Vraket" }] }], src: "images/b/b1/Vrak_1.jpg", width: 800, height: 600 },
        { file: "Kongstind.jpg", src: "images/a/a2/Kongstind.jpg", width: 1600, height: 1200 },
      ],
      caption: [{ t: "text", v: "Fra 2009" }],
    });
    refused([{ type: "gallery", images: [] }]);
    refused([{ type: "gallery", images: [{ file: "a", src: "images/a/a2/Kongstind.jpg", caption: [{ t: "script", v: "x" }] }] }]);
  });

  it("keeps a picture the page has by its own name and size", () => {
    const base = newDoc("article", "Prøve");
    const stored = { type: "image", image: { file: "kongstind.jpg", src: "images/a/a2/Kongstind.jpg", width: 1599, height: 1199 }, float: "right", framed: true } as const;
    base.sections[0].blocks = [stored];
    // Unchanged: passes as stored. Moved to the left: still the page's own name and size.
    expect(check([stored], base)).toEqual([stored]);
    expect(check([{ ...stored, float: "left" }], base)).toEqual([{ ...stored, float: "left" }]);
  });
});

describe("tables", () => {
  it("rebuilds cells as text, with header cells and whole-number spans", () => {
    const [block] = check([
      {
        type: "table",
        rows: [
          [{ header: true, content: [{ t: "text", v: "Dybde" }], style: "x" }, { header: "yes", content: [] }],
          [{ header: false, content: [{ t: "text", v: "30 m" }], colspan: 2, rowspan: 1 }],
        ],
      },
    ]);
    expect(block).toEqual({
      type: "table",
      rows: [
        [{ header: true, content: [{ t: "text", v: "Dybde" }] }, { header: false, content: [] }],
        [{ header: false, content: [{ t: "text", v: "30 m" }], colspan: 2 }],
      ],
    });
  });

  it("refuses an empty table, a broken cell and a span out of range", () => {
    refused([{ type: "table", rows: [] }]);
    refused([{ type: "table", rows: [["x"]] }]);
    refused([{ type: "table", rows: [[{ header: false, content: [], colspan: 1.5 }]] }]);
    refused([{ type: "table", rows: [[{ header: false, content: [], colspan: 51 }]] }]);
  });
});

describe("formulas", () => {
  const paragraph = (math: unknown) => [{ type: "paragraph", content: [{ t: "text", v: "Der " }, math] }];

  it("builds the MathML from the LaTeX, never from the browser", () => {
    const tex = "Z=\\frac{P \\tilde{V}}{R T}";
    const sent = { t: "math", tex, text: "løgn", tree: { tag: "script", children: ["alert(1)"] } };
    const [block] = check(paragraph(sent));
    expect(block).toEqual({ type: "paragraph", content: [{ t: "text", v: "Der " }, mathInline(tex)] });
    expect(mathInline(tex).tree?.tag).toBe("math");
  });

  it("refuses a formula KaTeX can't read, and one that is too long", () => {
    refused(paragraph({ t: "math", tex: "\\frac{1}{" }));
    refused(paragraph({ t: "math", tex: `x${"+x".repeat(1200)}` }));
  });

  it("leaves out an empty formula", () => {
    expect(check(paragraph({ t: "math", tex: "  " }))).toEqual([{ type: "paragraph", content: [{ t: "text", v: "Der " }] }]);
  });
});
