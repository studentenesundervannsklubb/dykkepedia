/**
 * Tables in the editor are real tables (lib/doc/tiptap.ts): stored rows go in
 * and come back unchanged, a cell's paragraphs are stored as one line with
 * breaks, and a table with a caption stays a locked block.
 */
import { describe, expect, it } from "vitest";
import type { Block } from "@/lib/doc/model";
import { NoteCollector, blocksToTiptap, tiptapToBlocks } from "@/lib/doc/tiptap";

const table: Block = {
  type: "table",
  rows: [
    [{ header: true, content: [{ t: "text", v: "Dybde" }] }, { header: true, content: [{ t: "text", v: "Sikt" }] }],
    [{ header: false, content: [{ t: "strong", c: [{ t: "text", v: "30 m" }] }] }, { header: false, content: [{ t: "text", v: "8 m" }, { t: "ref", n: 1 }] }],
    [{ header: false, content: [], colspan: 2 }],
  ],
};

const roundTrip = (blocks: Block[], notes = [[{ t: "text" as const, v: "Kilde" }]]) => {
  const collector = new NoteCollector();
  return { blocks: tiptapToBlocks(blocksToTiptap(blocks, notes), collector), notes: collector.notes };
};

describe("tables in the editor", () => {
  it("come back as they went in, footnotes and spans included", () => {
    const doc = blocksToTiptap([table], [[{ t: "text", v: "Kilde" }]]);
    expect(doc.content?.[0].type).toBe("table");
    expect(roundTrip([table])).toEqual({ blocks: [table], notes: [[{ t: "text", v: "Kilde" }]] });
  });

  it("store a cell's paragraphs as one line with breaks, and drop a table with no cells", () => {
    const blocks = tiptapToBlocks(
      {
        type: "doc",
        content: [
          {
            type: "table",
            content: [
              { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "En" }] }, { type: "paragraph", content: [{ type: "text", text: "To" }] }] }] },
            ],
          },
          { type: "table", content: [] },
        ],
      },
      new NoteCollector()
    );
    expect(blocks).toEqual([{ type: "table", rows: [[{ header: false, content: [{ t: "text", v: "En" }, { t: "br" }, { t: "text", v: "To" }] }]] }]);
  });

  it("keep a table with a caption locked", () => {
    const captioned: Block = { ...(table as Extract<Block, { type: "table" }>), caption: [{ t: "text", v: "Sikt etter dybde" }] };
    expect(blocksToTiptap([captioned], [[{ t: "text", v: "Kilde" }]]).content?.[0].type).toBe("locked");
    expect(roundTrip([captioned]).blocks).toEqual([captioned]);
  });
});
