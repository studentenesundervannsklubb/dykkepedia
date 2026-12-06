// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PageKind } from "@/lib/content/types";
import type { Block } from "@/lib/doc/model";
import { type PageDoc, newDoc } from "@/lib/doc/page-doc";
import { PageIndex } from "@/lib/page-index";
import { type IndexedPage, type Segment, correctedQuery, editDistance, fold, maxEdits, pageText, queryWords, snippet } from "@/lib/search";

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

describe("PageIndex", () => {
  const pages = [
    page("a", doc("dive_site", "Torskeskjæret", { dykket: [paragraph("Fin bunn for alle.")] })),
    page("b", doc("article", "Fisk", { tekst: [{ type: "heading", level: 2, text: "Torsk og lyr", id: "" }, paragraph("Om fisken.")] })),
    page("c", doc("dive_site", "Brattholmen", { dykket: [paragraph("Torsk, torsk og mer torsk ved vraket.")] })),
    page("d", doc("dive_site", "Kvitsøy", { dykket: [paragraph("En torsk under vraket.")] })),
    page("e", doc("dive_site", "Café-vraket", { dykket: [paragraph("Ingen fisk her. Ål og annet.")] })),
  ];
  const index = new PageIndex(pages);
  const slugs = async (query: string) => (await index.search(query)).hits.map((hit) => hit.slug);

  it("ranks a word in the title first, then in a heading, then by how often it is in the text", async () => {
    const result = await index.search("torsk");
    expect(result.total).toBe(4);
    expect(result.hits.map((hit) => hit.slug)).toEqual(["a", "b", "c", "d"]);
  });

  it("needs every word, anywhere in a word, without case or accents", async () => {
    expect(await slugs("TORSK vrak")).toEqual(["c", "d"]);
    expect(await slugs("cafe")).toEqual(["e"]);
    expect((await index.search("kompressor")).total).toBe(0);
    expect((await index.search("x")).words).toEqual([]);
  });

  it("takes a two-letter word as a whole word", async () => {
    // «ål» is folded to «al», which is in «alle» on a; as a whole word it is only on e.
    expect(await slugs("ål")).toEqual(["e"]);
    expect(await slugs("ål fisk")).toEqual(["e"]);
    expect(show((await index.search("ål")).hits[0].snippet)).toBe("Ingen fisk her. [Ål] og annet.");
    expect(show(snippet({ body: "Det skal være ål her, al.", folded: fold("Det skal være ål her, al.") }, ["al"]))).toBe("Det skal være [ål] her, [al].");
  });

  it("reads the query as words, never as FTS5 operators", async () => {
    for (const query of ['torsk"', "torsk*", "torsk AND", "title:torsk", "NOT torsk", "torsk OR fisk"]) {
      const result = await index.search(query);
      expect(result.words.every((word) => /^[\p{L}\p{N}]+$/u.test(word))).toBe(true);
    }
    expect((await index.search("torsk*")).total).toBe(4);
    expect((await index.search("title:torsk")).total).toBe(0);
  });

  it("caps the hits but counts them all", async () => {
    const result = await index.search("torsk", 2);
    expect(result.total).toBe(4);
    expect(result.hits).toHaveLength(2);
  });

  it("marks the words in the snippet", async () => {
    expect(show((await index.search("vrak torsk")).hits[0].snippet)).toBe("[Torsk], [torsk] og mer [torsk] ved [vrak]et.");
  });

  it("replaces a saved page, and takes out a removed one", async () => {
    const edited = new PageIndex(pages);
    await edited.update([["d", page("d", doc("dive_site", "Kvitsøy", { dykket: [paragraph("Nå står det steinbit her.")] }))], ["e", null]]);
    expect((await edited.search("torsk")).hits.map((hit) => hit.slug)).toEqual(["a", "b", "c"]);
    expect((await edited.search("steinbit")).hits.map((hit) => hit.slug)).toEqual(["d"]);
    expect((await edited.search("cafe")).total).toBe(0);
    // The pages' words follow the edit: «steinbt» is corrected only once a page has «steinbit».
    expect((await index.search("steinbt")).corrected).toBeUndefined();
    expect((await edited.search("steinbt")).corrected?.query).toBe("steinbit");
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

describe("editDistance", () => {
  /** The whole table, for comparison. */
  function reference(a: string, b: string): number {
    const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }

  it("counts an inserted, deleted or replaced letter, or two neighbours swapped, as one edit", () => {
    expect(editDistance("vrak", "vrak")).toBe(0);
    expect(editDistance("kompresor", "kompressor")).toBe(1);
    expect(editDistance("flaskbank", "flaskebank")).toBe(1);
    expect(editDistance("vrka", "vrak")).toBe(1);
    expect(editDistance("vrak", "brak")).toBe(1);
    expect(editDistance("vrak", "vika")).toBe(2);
    expect(editDistance("", "abc")).toBe(3);
    // The restricted form: a swapped pair is not edited again.
    expect(editDistance("ca", "abc")).toBe(3);
  });

  it("stops past max and returns max + 1", () => {
    expect(editDistance("kompresor", "kompressor", 2)).toBe(1);
    expect(editDistance("vrak", "vika", 1)).toBe(2);
    expect(editDistance("vrak", "skipsvraket", 2)).toBe(3);
    expect(editDistance("abcdefgh", "hgfedcba", 2)).toBe(3);
  });

  it("agrees with the whole table, with and without max", () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const word = () => Array.from({ length: Math.floor(random() * 10) }, () => "abkr"[Math.floor(random() * 4)]).join("");
    for (let n = 0; n < 2000; n++) {
      const [a, b] = [word(), word()];
      const exact = reference(a, b);
      expect(editDistance(a, b)).toBe(exact);
      expect(editDistance(b, a)).toBe(exact);
      for (const max of [0, 1, 2, 3]) expect(editDistance(a, b, max)).toBe(Math.min(exact, max + 1));
    }
  });
});

describe("maxEdits", () => {
  it("allows none under 4 letters, 1 for 4 to 7, 2 from 8, and none for words with digits", () => {
    expect(maxEdits("vrk")).toBe(0);
    expect(maxEdits("vrka")).toBe(1);
    expect(maxEdits("dykkere")).toBe(1);
    expect(maxEdits("kompresor")).toBe(2);
    expect(maxEdits("1940")).toBe(0);
    expect(maxEdits("m1940")).toBe(0);
  });
});

describe("PageIndex with typos", () => {
  const site = (slug: string, title: string, text: string) => page(slug, doc("dive_site", title, { dykket: [paragraph(text)] }));
  const pages = [
    site("k1", "Lerøy", "Klubben fyller med kompressor fra flaskebank."),
    site("k2", "Kompressorhuset", "Huset står ved kaia."),
    page("k3", doc("article", "Fylling", { tekst: [{ type: "heading", level: 2, text: "Kompressor", id: "" }, paragraph("Om luft.")] })),
    site("k4", "Askøy", "En kompressor, en kompressor og en kompressor."),
    site("k5", "Hjelmås", "Ta med kompressor."),
    site("v1", "Vraket", "Et vrak ved kaia, og torsken står tett."),
    site("v2", "Bratten", "Et vrak på 30 meter."),
    site("v3", "Holmen", "Et lite vrak."),
    site("v4", "Sandvika", "Inne i vika."),
  ];
  const index = new PageIndex(pages);

  it("takes a word that is on no page as the nearest word of the pages", async () => {
    const result = await index.search("kompresor");
    expect(result.corrected).toEqual({ query: "kompressor" });
    expect(result.total).toBe(5);
    expect(show(result.hits.find((hit) => hit.slug === "k1")!.snippet)).toBe("Klubben fyller med [kompressor] fra flaskebank.");
    expect((await index.search("flaskbank")).corrected?.query).toBe("flaskebank");
  });

  it("takes the word on most pages when several are as near", async () => {
    // «vrak» (3 pages) and «vika» (1) are both one edit from «vrka».
    const result = await index.search("vrka");
    expect(result.corrected?.query).toBe("vrak");
    expect(result.hits.map((hit) => hit.slug).sort()).toEqual(["v1", "v2", "v3"]);
  });

  it("allows 1 edit up to 7 letters and 2 from 8, and corrects no word under 4", async () => {
    expect((await index.search("trosken")).corrected?.query).toBe("torsken");
    expect((await index.search("trosked")).corrected).toBeUndefined();
    expect((await index.search("flaskbnk")).corrected?.query).toBe("flaskebank");
    const short = await index.search("vrk");
    expect(short.total).toBe(0);
    expect(short.corrected).toBeUndefined();
  });

  it("corrects only the words that are on no page, and keeps the rest of the query as typed", async () => {
    const result = await index.search("Kompresor flaskebank");
    expect(result.corrected?.query).toBe("kompressor flaskebank");
    expect(show(result.hits[0].snippet)).toBe("Klubben fyller med [kompressor] fra [flaskebank].");
    expect(correctedQuery("Kompresor  Flaskebank!", new Map([["kompresor", "kompressor"]]))).toBe("kompressor  Flaskebank!");
  });

  it("leaves a word that is on some page, even a typo there, as typed", async () => {
    const withTypo = new PageIndex([...pages, site("t", "Typo", "Her står kompresor, feilstavet.")]);
    const result = await withTypo.search("kompresor");
    expect(result.corrected).toBeUndefined();
    expect(result.hits.map((hit) => hit.slug)).toEqual(["t"]);
  });

  it("says nothing of a correction that finds no pages", async () => {
    // «kompressor» and «vika» are on no page together.
    const result = await index.search("kompresor vika");
    expect(result.total).toBe(0);
    expect(result.corrected).toBeUndefined();
  });
});
