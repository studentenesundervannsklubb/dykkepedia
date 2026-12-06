import { describe, expect, it } from "vitest";
import { type DiffMark, type Block, type Inline, inlineText } from "@/lib/doc/model";
import { diffDocs, diffInline, diffSequence } from "@/lib/doc/diff";
import { type PageDoc, buildFromDoc, newDoc } from "@/lib/doc/page-doc";
import { validateDoc } from "@/lib/doc/validate";

const text = (v: string): Inline => ({ t: "text", v });
const para = (...content: Inline[]): Block => ({ type: "paragraph", content });

function page(blocks: Block[], change: (doc: PageDoc) => void = () => undefined): PageDoc {
  const doc = newDoc("dive_site", "Prøvested");
  doc.sections[0].blocks = blocks;
  change(doc);
  return doc;
}

/** One side of a comparison: the other side's marked text left out, marks dropped. */
function side(nodes: Inline[], drop: DiffMark): Inline[] {
  return nodes.flatMap((node): Inline[] => {
    if (node.diff === drop) return [];
    const rest = { ...node };
    delete rest.diff;
    return "c" in rest ? [{ ...rest, c: side(rest.c, drop) }] : [rest];
  });
}

const marks = (value: unknown) => JSON.stringify(value).match(/"diff":"(ins|del)"/g)?.length ?? 0;

describe("diffSequence", () => {
  it("finds the longest common part, removals before additions", () => {
    const a = "a b c d".split(" ");
    const b = "a x c d e".split(" ");
    const steps = diffSequence(a.length, b.length, (i, j) => a[i] === b[j]);
    expect(steps.map((step) => step.op)).toEqual(["eq", "del", "ins", "eq", "eq", "ins"]);
  });
});

describe("diffInline", () => {
  const cases: Array<[Inline[], Inline[]]> = [
    [[text("Fin sandbunn ned til 20 meter.")], [text("Fin sandbunn ned til 25 meter, med tare.")]],
    [[text("Parker ved butikken.")], [text("Parker ved "), { t: "strong", c: [text("kirken")] }, text(".")]],
    [[{ t: "link", kind: "page", href: "Gulen", c: [text("Gulen")] }, text(" er fint")], [{ t: "link", kind: "page", href: "Gulen", c: [text("Gulen dykkesenter")] }, text(" er fint")]],
    [[text("Med fotnote"), { t: "ref", n: 1 }, text(" her.")], [text("Uten fotnote her.")]],
    [[text("Helt annen tekst om noe")], [text("Ingenting felles i det hele tatt")]],
    [[], [text("Ny tekst")]],
  ];
  it("keeps the new text in what is kept and added, and the old in what is kept and removed", () => {
    for (const [older, newer] of cases) {
      const merged = diffInline(older, newer);
      expect(inlineText(side(merged, "del"))).toBe(inlineText(newer));
      expect(inlineText(side(merged, "ins"))).toBe(inlineText(older));
    }
  });

  it("marks only the changed words", () => {
    const merged = diffInline([text("Fin sandbunn ned til 20 meter.")], [text("Fin sandbunn ned til 25 meter.")]);
    expect(merged).toEqual([text("Fin sandbunn ned til "), { t: "text", v: "20", diff: "del" }, { t: "text", v: "25", diff: "ins" }, text(" meter.")]);
  });

  it("shows a rewritten text as replaced", () => {
    const merged = diffInline([text("Helt annen tekst om noe")], [text("Ingenting felles i det hele tatt")]);
    expect(merged).toEqual([
      { t: "text", v: "Helt annen tekst om noe", diff: "del" },
      { t: "text", v: "Ingenting felles i det hele tatt", diff: "ins" },
    ]);
  });

  it("keeps formatting around marked words", () => {
    const merged = diffInline([{ t: "strong", c: [text("Kald og klar")] }], [{ t: "strong", c: [text("Kald og grumsete")] }]);
    expect(merged).toEqual([{ t: "strong", c: [text("Kald og "), { t: "text", v: "klar", diff: "del" }, { t: "text", v: "grumsete", diff: "ins" }] }]);
  });
});

describe("diffDocs", () => {
  const base = page([para(text("Første avsnitt om dykket.")), { type: "heading", level: 3, text: "Bunnen", id: "" }, para(text("Sand og stein ned til 30 meter."))], (doc) => {
    doc.fields.life = ["Torsk", "Sei"];
    doc.fields.depth = { min: 5, max: 30, open: false, raw: "5-30" };
  });

  it("finds nothing between a version and itself", () => {
    const result = diffDocs(base, structuredClone(base));
    expect(result.fields).toEqual([]);
    expect(result.textChanged).toBe(false);
    expect(marks(result.doc)).toBe(0);
    expect(buildFromDoc("Prøvested", result.doc, null).detail.blocks).toEqual(buildFromDoc("Prøvested", base, null).detail.blocks);
  });

  it("marks an added, a removed and a changed block, and leaves the rest", () => {
    const newer = page([para(text("Første avsnitt om dykket.")), { type: "heading", level: 3, text: "Bunnen nå", id: "" }, para(text("Sand og stein ned til 35 meter.")), para(text("Et nytt avsnitt."))]);
    const older = page([...base.sections[0].blocks, para(text("Gammel omtale av vraket som ble fjernet."))]);
    const blocks = diffDocs(older, newer).doc.sections[0].blocks;
    expect(blocks[0]).toEqual(newer.sections[0].blocks[0]);
    expect(blocks[1]).toMatchObject({ type: "heading", text: "Bunnen nå", diffText: [text("Bunnen"), { t: "text", v: " nå", diff: "ins" }] });
    expect(blocks[2].type === "paragraph" && blocks[2].diff).toBeUndefined();
    expect(marks(blocks[2])).toBe(2);
    expect(blocks.slice(3).map((block) => block.diff).sort()).toEqual(["del", "ins"]);
  });

  it("compares footnotes by their text, not their number", () => {
    const noteA: Inline[] = [text("Kilde A")];
    const noteB: Inline[] = [text("Kilde B")];
    const older = page([para(text("En"), { t: "ref", n: 1 }), para(text("To"), { t: "ref", n: 2 })], (doc) => (doc.notes = [noteA, noteB]));
    const newer = page([para(text("En"), { t: "ref", n: 2 }), para(text("To"), { t: "ref", n: 1 })], (doc) => (doc.notes = [noteB, noteA]));
    const result = diffDocs(older, newer);
    expect(result.textChanged).toBe(false);
  });

  it("lists changed facts and keeps removed ones to strike out", () => {
    const newer = structuredClone(base);
    newer.fields.life = ["Torsk", "Lyr"];
    newer.fields.depth = { min: 5, max: 40, open: false, raw: "5-40" };
    newer.fields.facts = [{ key: "bunn", label: "Type bunn", value: [text("Sand")] }];
    const result = diffDocs(base, newer);
    expect(result.textChanged).toBe(false);
    expect(result.fields.find((change) => change.key === "depth")).toMatchObject({ before: "5–30 m", after: "5–40 m" });
    expect(result.fields.find((change) => change.key === "life")).toMatchObject({ added: ["Lyr"], removed: ["Sei"] });
    expect(result.fields.find((change) => change.key === "fact:bunn")).toMatchObject({ before: null, after: "Sand" });
    expect(result.doc.fields.life).toEqual(["Torsk", "Lyr", "Sei"]);
    expect(result.doc.fields.facts[0].value).toEqual([{ t: "text", v: "Sand", diff: "ins" }]);
  });

  it("marks pictures added to a gallery", () => {
    const image = (file: string) => ({ file, src: `images/a/ab/${file}`, width: 4, height: 3 });
    const older = page([{ type: "gallery", images: [image("a.jpg"), image("b.jpg")] }]);
    const newer = page([{ type: "gallery", images: [image("a.jpg"), image("c.jpg"), image("b.jpg")] }]);
    const [gallery] = diffDocs(older, newer).doc.sections[0].blocks;
    expect(gallery.type === "gallery" && gallery.images.map((item) => item.diff)).toEqual([undefined, "ins", undefined]);
  });

  it("keeps text from a section the newer kind of page lacks, struck out", () => {
    const older = newDoc("article", "Prøvested");
    older.sections[0].blocks = [para(text("Gammel artikkeltekst."))];
    const newer = page([para(text("Ny tekst om stedet."))]);
    const result = diffDocs(older, newer);
    expect(result.fields[0]).toMatchObject({ key: "kind", before: "Artikkel", after: "Dykkested" });
    expect(result.doc.sections.find((section) => section.key === "annet")?.blocks).toEqual([{ type: "paragraph", content: [{ t: "text", v: "Gammel artikkeltekst.", diff: "del" }], diff: "del" }]);
  });

  it("never lets marks into a saved document", () => {
    const newer = page([para(text("Sand og stein ned til 35 meter."))]);
    const merged = diffDocs(base, newer).doc;
    expect(marks(merged)).toBeGreaterThan(0);
    const saved = validateDoc(JSON.parse(JSON.stringify(merged)), { base: newer, resolvePage: () => null, mediaPaths: new Set(), uploads: new Map(), archivePicture: () => null });
    expect(JSON.stringify(saved)).not.toMatch(/"diff/);
  });
});
