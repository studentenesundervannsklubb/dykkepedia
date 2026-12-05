import { describe, expect, it } from "vitest";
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
