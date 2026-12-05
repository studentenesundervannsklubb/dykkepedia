import { describe, expect, it } from "vitest";
import { type PageContext, buildPage } from "../scripts/wiki/lib/content/build-page";
import { inlineText } from "../scripts/wiki/lib/wikitext/inline";
import { parseWikiText } from "../scripts/wiki/lib/wikitext/parse";
import type { Block } from "../scripts/wiki/lib/wikitext/types";

const listTexts = (blocks: Block[]) => blocks.flatMap((block) => (block.type === "list" ? block.items.map((item) => inlineText(item.content)) : []));

describe("the old wiki's maps", () => {
  it("keep their markers as a list, with names, descriptions and positions", () => {
    const { blocks } = parseWikiText(
      "== Kart ==\n<googlemap version=\"0.9\" lat=\"60.4\" lon=\"5.0\">\n(V) 60.435542, 5.052552\nD/S Spring\n(P) 60.436686, 5.052209\nParkering\n(F) 63.431378, 10.402637, Havsport\n<img src=http://example.no/b.jpg>\n- Luftfylling\n</googlemap>",
      { title: "Spring" }
    );
    expect(blocks[0]).toMatchObject({ type: "heading", text: "Kart" });
    expect(listTexts(blocks)).toEqual(["D/S Spring (60.435542, 5.052552)", "Parkering (60.436686, 5.052209)", "Havsport – - Luftfylling (63.431378, 10.402637)"]);
  });

  it("read Semantic Maps points too", () => {
    const { blocks } = parseWikiText("{{#display_points: 66.93647, 15.13260~Utløp (kilde);66.93796, 15.11539~Nedløp (sluk)}}", { title: "Jarbrugrotta" });
    expect(listTexts(blocks)).toEqual(["Utløp (kilde) (66.93647, 15.13260)", "Nedløp (sluk) (66.93796, 15.11539)"]);
  });

  it("leave a map of only the page's own position to the site's map", () => {
    expect(parseWikiText("== Kart ==\n<googlemap>\n59.732047, 5.699329\nVegar\n</googlemap>", { title: "Vegar" }).blocks).toEqual([]);
  });
});

describe("headings", () => {
  it("keep a first-level heading whose text is under second-level ones", () => {
    const { blocks } = parseWikiText("=Bruk=\n==Fordeler==\nMindre nitrogen.", { title: "Nitrox" });
    expect(blocks.filter((block) => block.type === "heading").map((block) => (block.type === "heading" ? block.text : ""))).toEqual(["Bruk", "Fordeler"]);
  });

  it("still drop a heading with nothing under it", () => {
    const { blocks } = parseWikiText("==Film==\n\n==Dykket==\nTekst.", { title: "Sted" });
    expect(blocks.map((block) => block.type)).toEqual(["heading", "paragraph"]);
  });
});

describe("pages built from the old wiki", () => {
  const ctx: PageContext = {
    resolvePage: () => null,
    resolveMedia: (file) => (file.startsWith("Har") ? `images/${file}` : null),
    sizeOf: () => ({ width: 800, height: 600 }),
  };
  const build = (raw: string) => buildPage({ slug: "Sted", title: "Sted", raw, updated: null }, ctx).detail;
  const lines = (blocks: Block[]) => blocks.flatMap((block) => (block.type === "paragraph" ? [inlineText(block.content)] : []));
  const intro = "Et langt avsnitt om stedet, lengre enn førti tegn, som blir sidens sammendrag.";

  it("keep the captions of pictures the archive lacks, once per page, below the summary", () => {
    const detail = build(
      `{{Infoboks dykkested\n|bilde=Mangler.jpg\n|bildetekst=Bratt vegg. Foto: Kari\n}}\n${intro}\n<gallery>\nMangler1.jpg|Foto: Ola\nMangler2.jpg|Foto: Ola\nHar.jpg|Torsk\n</gallery>\n== Dykking ==\n[[Fil:Mangler3.jpg|thumb|Foto: Ola]]\n[[Fil:Mangler4.jpg|thumb]]`
    );
    expect(lines(detail.blocks)).toEqual([intro, "Bildet mangler: Foto: Ola", "Bildet mangler: Bratt vegg. Foto: Kari"]);
    expect(detail.excerpt).toContain("Et langt avsnitt");
    // The picture shown at the top is the gallery's, with its own caption, not the missing one's.
    expect(detail.image?.src).toBe("images/Har.jpg");
    expect(detail.imageCaption && inlineText(detail.imageCaption)).toBe("Torsk");
  });

  it("keep the infobox's name when it says more than the title, and what a gas field says besides yes", () => {
    const facts = (raw: string) => build(raw).facts.map((fact) => [fact.key, inlineText(fact.value)]);
    expect(facts("{{Infoboks vrak\n|navn=D/S Sted\n|fax=12 34 56 78\n}}")).toEqual([
      ["navn", "D/S Sted"],
      ["fax", "12 34 56 78"],
    ]);
    expect(facts("{{Infoboks vrak\n|navn=sted\n}}")).toEqual([]);
    expect(build("{{Infoboks klubb\n|luft=60kr pr fylling\n|nitrox=ja\n|luftbank=30.000\n}}").gas).toMatchObject({ air: true, nitrox: true, notes: "Luft: 60kr pr fylling. Luftbank: 30.000" });
  });

  it("join a picture's two captions when the infobox and the text both have one", () => {
    const detail = build(`{{Infoboks dykkested\n|bilde=Har.jpg\n|bildetekst=Torsk\n}}\n${intro}\n[[Fil:Har.jpg|thumb|Foto: Ola]]`);
    expect(detail.imageCaption?.map((node) => (node.t === "text" ? node.v : node.t))).toEqual(["Torsk", "br", "Foto: Ola"]);
  });
});
