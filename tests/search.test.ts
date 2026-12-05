import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PageKind } from "@/lib/content/types";
import type { Block } from "@/lib/doc/model";
import { type PageDoc, newDoc } from "@/lib/doc/page-doc";
import { type IndexedPage, type Segment, fold, pageText, queryWords, search, snippet } from "@/lib/search";

/** As the title search compares (app/api/sok/route.ts). */
const normalize = (value: string) => value.toLocaleLowerCase("nb-NO").normalize("NFD").replace(/[̀-ͯ]/g, "");

const paragraph = (text: string): Block => ({ type: "paragraph", content: [{ t: "text", v: text }] });

function doc(kind: PageKind, title: string, sections: Record<string, Block[]>): PageDoc {
  const made = newDoc(kind, title);
  for (const section of made.sections) section.blocks = sections[section.key] ?? [];
  return made;
}

const page = (slug: string, made: PageDoc): IndexedPage => ({ slug, title: made.title, kind: made.kind, place: null, text: pageText(made) });

/** The snippet as text, with marks in brackets. */
const show = (segments: Segment[]) => segments.map((segment) => (segment.mark ? `[${segment.text}]` : segment.text)).join("");

describe("fold", () => {
  it("compares as the title search does", () => {
    for (const text of ["Ålesund", "Café Øst", "ÆRØ", "Skipsvraket «Bjørn»", "Hallo İstanbul", "Müller – 30 m"]) {
      expect(fold(text)).toBe(normalize(text));
      expect(fold(text).length).toBe(text.length);
    }
    expect(fold("Ålesund")).toBe("alesund");
    expect(fold("CAFÉ")).toBe("cafe");
    expect(fold("Ærø")).toBe("ærø");
  });

  it("keeps the length of every imported page's text, so snippets line up", () => {
    const docs = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content/docs.json"), "utf8")) as Record<string, { doc: PageDoc }>;
    let differ = 0;
    for (const { doc: made } of Object.values(docs)) {
      const text = pageText(made);
      expect(text.folded.length).toBe(text.body.length);
      if (text.folded !== normalize(text.body)) differ++;
    }
    expect(differ).toBe(0);
  });
});

describe("pageText", () => {
  it("has the text's own headings but not the fixed section titles", () => {
    const made = doc("wreck", "Skovheim", {
      historie: [paragraph("Skipet sank i 1940."), { type: "heading", level: 3, text: "Mannskapet", id: "" }],
      dykket: [paragraph("Vraket ligger på 30 meter.")],
    });
    const text = pageText(made);
    expect(text.title).toBe("skovheim");
    expect(text.headings).toBe("mannskapet");
    expect(text.body).toBe("Skipet sank i 1940. Vraket ligger på 30 meter.");
  });

  it("reads facts, lists and captions, but not link addresses", () => {
    const made = doc("dive_site", "Steinestø", {
      dykket: [
        { type: "list", ordered: false, items: [{ content: [{ t: "text", v: "Torsk" }], children: [] }, { content: [{ t: "text", v: "Lyr" }], children: [] }] },
        { type: "paragraph", content: [{ t: "link", kind: "external", href: "https://example.org/kompressor", c: [{ t: "text", v: "klubbens side" }] }] },
      ],
    });
    made.fields.facts = [{ key: "bunn", label: "Type bunn", value: [{ t: "text", v: "Sand og stein" }] }];
    const text = pageText(made);
    expect(text.body).toBe("Torsk · Lyr · klubbens side · Sand og stein");
    expect(text.folded).not.toContain("kompressor");
  });
});

describe("queryWords", () => {
  it("keeps words of two letters or more, once, longest first", () => {
    expect(queryWords("  Vrak i  Oslofjorden, vrak! ")).toEqual(["oslofjorden", "vrak"]);
    expect(queryWords("a")).toEqual([]);
    expect(queryWords("nitrox-kurs")).toEqual(["nitrox", "kurs"]);
  });
});

describe("search", () => {
  const pages = [
    page("a", doc("dive_site", "Torskeskjæret", { dykket: [paragraph("Fin bunn.")] })),
    page("b", doc("article", "Fisk", { tekst: [{ type: "heading", level: 2, text: "Torsk og lyr", id: "" }, paragraph("Om fisken.")] })),
    page("c", doc("dive_site", "Brattholmen", { dykket: [paragraph("Torsk, torsk og mer torsk ved vraket.")] })),
    page("d", doc("dive_site", "Kvitsøy", { dykket: [paragraph("En torsk under vraket.")] })),
    page("e", doc("dive_site", "Café-vraket", { dykket: [paragraph("Ingen fisk her.")] })),
  ];

  it("ranks title hits, then headings, then how often the words appear", () => {
    const result = search(pages, "torsk");
    expect(result.total).toBe(4);
    expect(result.hits.map((hit) => hit.slug)).toEqual(["a", "b", "c", "d"]);
  });

  it("needs every word, anywhere in a word, without case or accents", () => {
    expect(search(pages, "TORSK vrak").hits.map((hit) => hit.slug)).toEqual(["c", "d"]);
    expect(search(pages, "cafe").hits.map((hit) => hit.slug)).toEqual(["e"]);
    expect(search(pages, "kompressor").total).toBe(0);
    expect(search(pages, "x").words).toEqual([]);
  });

  it("caps the hits but counts them all", () => {
    const result = search(pages, "torsk", 2);
    expect(result.total).toBe(4);
    expect(result.hits).toHaveLength(2);
  });

  it("marks the words in the snippet", () => {
    expect(show(search(pages, "vrak torsk").hits[0].snippet)).toBe("[Torsk], [torsk] og mer [torsk] ved [vrak]et.");
  });
});

describe("snippet", () => {
  const body = `${"Lang innledning om alt mulig annet enn fisk. ".repeat(4)}Her står ordet flaskebank midt i en setning, og så kommer det mye mer tekst etterpå. ${"Mer tekst om ingenting. ".repeat(8)}`.trim();
  const text = { body, folded: fold(body) };

  it("cuts at spaces around the first match", () => {
    const shown = show(snippet(text, ["flaskebank"], text.folded.indexOf("flaskebank")));
    expect(shown.startsWith("…")).toBe(true);
    expect(shown.endsWith("…")).toBe(true);
    expect(shown).toContain("ordet [flaskebank] midt");
    expect(shown.length).toBeLessThan(200);
    // Whole words at both ends.
    expect(body).toContain(shown.slice(1, -1).replace(/[[\]]/g, ""));
    expect(shown[1]).not.toBe(" ");
  });

  it("starts at the beginning without a match, and is empty without text", () => {
    expect(show(snippet({ body: "Kort tekst.", folded: "kort tekst." }, ["vrak"]))).toBe("Kort tekst.");
    expect(snippet({ body: "", folded: "" }, ["vrak"])).toEqual([]);
  });

  it("merges overlapping words into one mark", () => {
    expect(show(snippet({ body: "Skipsvraket ligger dypt.", folded: "skipsvraket ligger dypt." }, ["vraket", "vrak"], 5))).toBe("Skips[vraket] ligger dypt.");
  });
});
