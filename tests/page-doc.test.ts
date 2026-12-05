import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import type { EntryDetail } from "@/lib/content/types";
import type { Block, Inline } from "@/lib/doc/model";
import { buildFromDoc, docFromDetail, newDoc } from "@/lib/doc/page-doc";
import { NoteCollector, blocksToTiptap, bodyExtensions, inlineDoc, inlineExtensions, inlineFromDoc, tiptapToBlocks } from "@/lib/doc/tiptap";

const body = getSchema(bodyExtensions("dive_site"));
const inline = getSchema(inlineExtensions());

function roundTrip(blocks: Block[], notes: Inline[][] = []) {
  const node = body.nodeFromJSON(blocksToTiptap(blocks, notes));
  node.check();
  const collector = new NoteCollector();
  return { blocks: tiptapToBlocks(node.toJSON(), collector), notes: collector.notes };
}

const text = (v: string): Inline => ({ t: "text", v });

function detail(partial: Partial<EntryDetail>): EntryDetail {
  const doc = newDoc("dive_site", "Prøvested");
  const built = buildFromDoc("Prøvested", doc, null).detail;
  return { ...built, ...partial };
}

describe("Tiptap conversion", () => {
  it("keeps nested formatting, links and code", () => {
    const content: Inline[] = [
      text("Se "),
      { t: "strong", c: [text("fet og "), { t: "em", c: [text("kursiv")] }] },
      text(" og "),
      { t: "link", kind: "page", href: "Gravdalsneset", c: [text("en side med "), { t: "code", v: "kode" }] },
      { t: "br" },
      { t: "sup", c: [text("2")] },
    ];
    expect(roundTrip([{ type: "paragraph", content }]).blocks).toEqual([{ type: "paragraph", content }]);
  });

  it("keeps nested lists and indents, and drops empty paragraphs", () => {
    const blocks: Block[] = [
      { type: "paragraph", content: [text("Innrykk")], indent: 2 },
      { type: "paragraph", content: [] },
      {
        type: "list",
        ordered: true,
        items: [{ content: [text("én")], children: [{ type: "list", ordered: false, items: [{ content: [text("under")], children: [] }] }] }],
      },
    ];
    expect(roundTrip(blocks).blocks).toEqual([blocks[0], blocks[2]]);
  });

  it("renumbers footnotes in reading order and numbers identical ones once", () => {
    const notes: Inline[][] = [[text("første")], [text("andre")]];
    const { blocks, notes: after } = roundTrip(
      [{ type: "paragraph", content: [text("a"), { t: "ref", n: 2 }, text("b"), { t: "ref", n: 1 }, text("c"), { t: "ref", n: 2 }] }],
      notes
    );
    expect(after).toEqual([[text("andre")], [text("første")]]);
    expect(blocks[0]).toEqual({ type: "paragraph", content: [text("a"), { t: "ref", n: 1 }, text("b"), { t: "ref", n: 2 }, text("c"), { t: "ref", n: 1 }] });
  });

  it("passes locked blocks through unchanged, with their footnotes", () => {
    const gallery: Block = {
      type: "gallery",
      images: [
        { file: "a.jpg", src: "images/a.jpg", width: 10, height: 10, caption: [text("Bilde"), { t: "ref", n: 1 }] },
        { file: "b.jpg", src: "images/b.jpg", width: 10, height: 10 },
      ],
    };
    const { blocks, notes } = roundTrip([gallery], [[text("kilde")]]);
    expect(blocks).toEqual([gallery]);
    expect(notes).toEqual([[text("kilde")]]);
  });

  it("edits one line of a fact with its link", () => {
    const value: Inline[] = [text("Parker ved "), { t: "link", kind: "external", href: "https://example.no", c: [text("butikken")] }];
    const node = inline.nodeFromJSON(inlineDoc(value, []));
    node.check();
    expect(inlineFromDoc(node.toJSON(), new NoteCollector())).toEqual(value);
  });
});

describe("page documents", () => {
  it("moves imported headings into the fixed sections", () => {
    const doc = docFromDetail(
      detail({
        blocks: [
          { type: "paragraph", content: [text("Innledning")] },
          { type: "heading", level: 2, text: "Adkomst", id: "adkomst" },
          { type: "paragraph", content: [text("Vei")] },
          { type: "heading", level: 2, text: "Kart", id: "kart" },
          { type: "paragraph", content: [text("Posisjonen er omtrentlig")] },
          { type: "heading", level: 3, text: "Merk", id: "merk" },
          { type: "paragraph", content: [text("Mer")] },
        ],
      })
    );
    const section = (key: string) => doc.sections.find((candidate) => candidate.key === key)!.blocks;
    expect(section("dykket")).toEqual([{ type: "paragraph", content: [text("Innledning")] }]);
    expect(section("adkomst")).toEqual([{ type: "paragraph", content: [text("Vei")] }]);
    expect(section("annet")).toEqual([
      { type: "heading", level: 3, text: "Kart", id: "kart" },
      { type: "paragraph", content: [text("Posisjonen er omtrentlig")] },
      { type: "heading", level: 4, text: "Merk", id: "merk" },
      { type: "paragraph", content: [text("Mer")] },
    ]);
  });

  it("keeps, on import from the old wiki, a section heading that says more than the section's name", () => {
    const blocks: Block[] = [
      { type: "heading", level: 2, text: "Dykking", id: "dykking" },
      { type: "paragraph", content: [text("Bratt vegg")] },
      { type: "heading", level: 2, text: "Bilder af René B. Andersen", id: "bilder" },
      { type: "paragraph", content: [text("Galleri")] },
      { type: "heading", level: 3, text: "Under vann", id: "under-vann" },
    ];
    const section = (doc: ReturnType<typeof docFromDetail>, key: string) => doc.sections.find((candidate) => candidate.key === key)!.blocks;
    const imported = docFromDetail(detail({ blocks }), { keepNamedHeadings: true });
    expect(section(imported, "dykket")).toEqual([{ type: "paragraph", content: [text("Bratt vegg")] }]);
    expect(section(imported, "media")).toEqual([
      { type: "heading", level: 3, text: "Bilder af René B. Andersen", id: "bilder" },
      { type: "paragraph", content: [text("Galleri")] },
      { type: "heading", level: 4, text: "Under vann", id: "under-vann" },
    ]);
    // Without the option (old revisions read through their rendered page) the section title stands alone.
    expect(section(docFromDetail(detail({ blocks })), "media")[0]).toEqual({ type: "paragraph", content: [text("Galleri")] });
  });

  it("keeps footnotes nothing refers to as a list of sources", () => {
    const doc = docFromDetail(detail({ blocks: [{ type: "paragraph", content: [text("Tekst")] }, { type: "references", items: [[text("Fra Skovheim")]] }] }));
    expect(doc.sections.find((section) => section.key === "kilder")!.blocks).toEqual([
      { type: "list", ordered: false, items: [{ content: [text("Fra Skovheim")], children: [] }] },
    ]);
  });

  it("renders only sections with text, with their titles and footnotes last", () => {
    const doc = newDoc("dive_site", "Prøvested");
    doc.sections.find((section) => section.key === "dyreliv")!.blocks = [{ type: "paragraph", content: [text("Torsk"), { t: "ref", n: 1 }] }];
    doc.notes = [[text("Egen observasjon")]];
    const { detail: page, entry } = buildFromDoc("Prøvested", doc, "2026-12-03T12:00:00Z");
    expect(page.blocks).toEqual([
      { type: "heading", level: 2, text: "Dyreliv", id: "dyreliv" },
      { type: "paragraph", content: [text("Torsk"), { t: "ref", n: 1 }] },
      { type: "references", items: [[text("Egen observasjon")]] },
    ]);
    expect(entry?.excerpt).toBe("Torsk");
  });
});

describe("inlineText", () => {
  it("keeps the space at the edge of bold or linked text", async () => {
    const { inlineText } = await import("@/lib/doc/model");
    expect(
      inlineText([
        { t: "strong", c: [{ t: "text", v: "Mer info på " }] },
        { t: "link", kind: "external", href: "https://example.no/", c: [{ t: "strong", c: [{ t: "text", v: "hjemmesiden" }] }] },
        { t: "text", v: ".  " },
      ]),
    ).toBe("Mer info på hjemmesiden.");
  });
});
