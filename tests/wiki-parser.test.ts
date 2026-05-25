import { describe, expect, it } from "vitest";
import { classifyInfobox, parseCoordinates, parseWikiText } from "@/lib/wiki-parser";

describe("wiki parser", () => {
  it("extracts dive site metadata and page structure", () => {
    const parsed = parseWikiText(`{{Infoboks dykkested
| navn = Gravdalsneset
| nivå = 1
| dybde = 0-30+
| posisjon = 60.392691, 5.255070
}}

==Dykkplass==
'''VIKTIG''' Alle dykkere må rapportere til [[Nemo Classic Diving]].

[[Bilde:Gravdalsneset1.jpg|500px]]

[[Kategori:Vestlandet]]`);

    expect(classifyInfobox(parsed.infoboxType)).toBe("dive_site");
    expect(parsed.infobox.navn).toBe("Gravdalsneset");
    expect(parseCoordinates(parsed.infobox.posisjon)).toEqual({ lat: 60.392691, lon: 5.25507 });
    expect(parsed.categories).toEqual(["Vestlandet"]);
    expect(parsed.imageRefs).toEqual(["Gravdalsneset1.jpg"]);
    expect(parsed.blocks.map((block) => block.type)).toContain("heading");
  });

  it("classifies club and wreck infoboxes", () => {
    expect(classifyInfobox("infoboks klubb")).toBe("club");
    expect(classifyInfobox("infoboks vrak")).toBe("wreck");
    expect(classifyInfobox("infoboks butikk")).toBe("shop");
    expect(classifyInfobox(null)).toBe("article");
  });

  it("normalizes internal category links to preserved wiki routes", () => {
    const parsed = parseWikiText("Se [[:Category:Trimix|Trimix]] og [[Nemo Classic Diving]].");

    expect(parsed.blocks).toEqual([
      {
        type: "paragraph",
        html: 'Se <a href="/wiki/Kategori%3ATrimix">Trimix</a> og <a href="/wiki/Nemo_Classic_Diving">Nemo Classic Diving</a>.',
      },
    ]);
  });
});
