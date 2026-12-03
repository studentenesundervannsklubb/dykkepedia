import { describe, expect, it } from "vitest";
import { extractInfobox } from "@/lib/wikitext/infobox";
import { inlineText } from "@/lib/wikitext/inline";
import { parseWikiText } from "@/lib/wikitext/parse";
import type { Block, Inline } from "@/lib/wikitext/types";

const existing = new Set(["Nemo Classic Diving", "Vrak", "Bergen"]);
const options = {
  title: "Testside",
  resolvePage: (title: string) => (existing.has(title) ? title.replaceAll(" ", "_") : null),
};

function types(blocks: Block[]) {
  return blocks.map((block) => block.type);
}

describe("parseWikiText", () => {
  it("parses a typical dive site page into clean blocks", () => {
    const doc = parseWikiText(
      `{{Infoboks dykkested
| navn = Gravdalsneset
| nivå = 1
| posisjon = 60.392691, 5.255070
}}

==Dykkplass==
'''VIKTIG''' Alle dykkere må rapportere til [[Nemo Classic Diving]] '''før''' dykking.

== Kart ==
{{kart}}

== Bilder ==

[[Bilde:Gravdalsneset1.jpg|500px]]
[[Bilde:gravdalsneset_2.jpg|500px]]

[[Kategori:Blomster]]
[[Kategori:nivå_1]]`,
      options
    );

    expect(doc.categories).toEqual(["Blomster", "nivå 1"]);
    // The empty "Kart" section is dropped and two images become a gallery.
    expect(types(doc.blocks)).toEqual(["heading", "paragraph", "heading", "gallery"]);
    const paragraph = doc.blocks[1];
    expect(paragraph.type === "paragraph" && paragraph.content).toEqual([
      { t: "strong", c: [{ t: "text", v: "VIKTIG" }] },
      { t: "text", v: " Alle dykkere må rapportere til " },
      { t: "link", kind: "page", href: "Nemo_Classic_Diving", c: [{ t: "text", v: "Nemo Classic Diving" }] },
      { t: "text", v: " " },
      { t: "strong", c: [{ t: "text", v: "før" }] },
      { t: "text", v: " dykking." },
    ]);
    expect(doc.imageFiles).toEqual(["Gravdalsneset1.jpg", "gravdalsneset 2.jpg"]);
  });

  it("drops placeholder sections and keeps galleries, video and 3D embeds", () => {
    const doc = parseWikiText(
      `== Vraket ==
Vraket ligger fra 17-22m dybde.

==Video==
{{#ev:youtube|https://www.youtube.com/watch?v=WLZapywiANo}}

==Bilder==
<gallery caption="Bonanza" widths="280px">
Fil:Bonanza1.jpg|Foto: David Gutteridge
bon.jpg|3 års nedbryting
</gallery>

==3D modell==
<sketchfab autospin="0.2">580a780d04d14f62a868fd355f1cf351</sketchfab>

== Dykking ==
Trenger info

== Film ==
Trenger film`,
      options
    );

    expect(types(doc.blocks)).toEqual(["heading", "paragraph", "heading", "youtube", "heading", "gallery", "heading", "sketchfab"]);
    const gallery = doc.blocks[5];
    expect(gallery.type === "gallery" && gallery.caption).toEqual([{ t: "text", v: "Bonanza" }]);
    expect(gallery.type === "gallery" && gallery.images.map((image) => [image.file, image.alt])).toEqual([
      ["Bonanza1.jpg", "Foto: David Gutteridge"],
      ["bon.jpg", "3 års nedbryting"],
    ]);
    expect(doc.blocks[3]).toEqual({ type: "youtube", id: "WLZapywiANo" });
  });

  it("renders missing internal links as text and category links as filters", () => {
    const doc = parseWikiText("Se [[:Kategori:Vrak|alle vrak]], [[Finnes ikke]] og [[Vrak]]ene i [[Bergen#Nord|nord]].", options);
    const block = doc.blocks[0];
    expect(block.type === "paragraph" && block.content).toEqual([
      { t: "text", v: "Se " },
      { t: "link", kind: "category", href: "Vrak", c: [{ t: "text", v: "alle vrak" }] },
      { t: "text", v: ", Finnes ikke og " },
      { t: "link", kind: "page", href: "Vrak", c: [{ t: "text", v: "Vrakene" }] },
      { t: "text", v: " i " },
      { t: "link", kind: "page", href: "Bergen", c: [{ t: "text", v: "nord" }] },
      { t: "text", v: "." },
    ]);
  });

  it("links bare and bracketed URLs and rejects unsafe schemes", () => {
    const doc = parseWikiText(
      'Les mer på http://www.example.no/side. Eller [https://dykking.no/a"b dykking.no] og [javascript:alert(1) klikk].',
      options
    );
    const block = doc.blocks[0];
    if (block.type !== "paragraph") throw new Error("expected paragraph");
    const links = block.content.filter((node) => node.t === "link");
    expect(links.map((link) => link.t === "link" && link.href)).toEqual(["http://www.example.no/side", "https://dykking.no/a%22b"]);
    expect(inlineText(block.content)).toBe("Les mer på example.no/side. Eller dykking.no og [javascript:alert(1) klikk].");
  });

  it("collects footnotes, including reused named references", () => {
    const doc = parseWikiText('Sank i 1940.<ref name="a">Kilde A</ref> Bekreftet.<ref name="a"/> Ny.<ref>Kilde B</ref>', options);
    expect(doc.blocks[0]).toEqual({
      type: "paragraph",
      content: [
        { t: "text", v: "Sank i 1940." },
        { t: "ref", n: 1 },
        { t: "text", v: " Bekreftet." },
        { t: "ref", n: 1 },
        { t: "text", v: " Ny." },
        { t: "ref", n: 2 },
      ],
    });
    expect(doc.blocks[1]).toEqual({ type: "references", items: [[{ t: "text", v: "Kilde A" }], [{ t: "text", v: "Kilde B" }]] });
  });

  it("builds nested and ordered lists", () => {
    const doc = parseWikiText("* Utstyr\n** Maske\n** Finner\n* Gass\n# Første\n# Andre", options);
    expect(doc.blocks).toEqual([
      {
        type: "list",
        ordered: false,
        items: [
          {
            content: [{ t: "text", v: "Utstyr" }],
            children: [
              {
                type: "list",
                ordered: false,
                items: [
                  { content: [{ t: "text", v: "Maske" }], children: [] },
                  { content: [{ t: "text", v: "Finner" }], children: [] },
                ],
              },
            ],
          },
          { content: [{ t: "text", v: "Gass" }], children: [] },
        ],
      },
      {
        type: "list",
        ordered: true,
        items: [
          { content: [{ t: "text", v: "Første" }], children: [] },
          { content: [{ t: "text", v: "Andre" }], children: [] },
        ],
      },
    ]);
  });

  it("parses wiki tables and drops tables left empty by removed templates", () => {
    const doc = parseWikiText(
      `{| class="wikitable"
|+ Gass
! Type !! Pris
|-
| Luft || 50 kr
|-
| style="color:red" | Nitrox || 80 kr
|}

{| border="0"
|-
! {{#dpl: | count = 10}}
|}`,
      options
    );
    expect(doc.blocks).toEqual([
      {
        type: "table",
        caption: [{ t: "text", v: "Gass" }],
        rows: [
          [
            { header: true, content: [{ t: "text", v: "Type" }] },
            { header: true, content: [{ t: "text", v: "Pris" }] },
          ],
          [
            { header: false, content: [{ t: "text", v: "Luft" }] },
            { header: false, content: [{ t: "text", v: "50 kr" }] },
          ],
          [
            { header: false, content: [{ t: "text", v: "Nitrox" }] },
            { header: false, content: [{ t: "text", v: "80 kr" }] },
          ],
        ],
      },
    ]);
  });

  it("lifts thumbnails with captions out of running text", () => {
    const doc = parseWikiText("[[Fil:Torsk.jpg|thumb|left|En [[Vrak|vraktorsk]] på 20 m]] Torsken står ofte i vraket.", options);
    expect(types(doc.blocks)).toEqual(["image", "paragraph"]);
    const image = doc.blocks[0];
    expect(image.type === "image" && image.float).toBe("left");
    expect(image.type === "image" && image.framed).toBe(true);
    expect(image.type === "image" && image.image.alt).toBe("En vraktorsk på 20 m");
  });

  it("handles nested bold and italic", () => {
    const doc = parseWikiText("'''Fet ''og kursiv'' tekst''' og '''''begge'''''", options);
    const block = doc.blocks[0];
    expect(block.type === "paragraph" && block.content).toEqual([
      { t: "strong", c: [{ t: "text", v: "Fet " }, { t: "em", c: [{ t: "text", v: "og kursiv" }] }, { t: "text", v: " tekst" }] },
      { t: "text", v: " og " },
      { t: "strong", c: [{ t: "em", c: [{ t: "text", v: "begge" }] }] },
    ]);
  });
});

describe("extractInfobox", () => {
  it("reads fields even when values contain links and nested templates", () => {
    const infobox = extractInfobox(`Tekst {{Stubb}}
{{Infoboks vrak
| navn = Bonanza
| liv = [[Torsk|torsk]], lyr
| dybde = 1,57
| bygget = {{Start}}1923
| tom =
}}`);
    expect(infobox).toEqual({
      type: "infoboks vrak",
      fields: { navn: "Bonanza", liv: "[[Torsk|torsk]], lyr", dybde: "1,57", bygget: "{{Start}}1923" },
    });
  });
});

describe("math", () => {
  it("renders the archive's simple TeX as text", async () => {
    const { texToText } = await import("@/lib/wikitext/scan");
    expect(texToText("Z=\\frac{P \\tilde{V}}{R T}")).toBe("Z = PṼ/(RT)");
    expect(texToText("\\text{O}_2")).toBe("O₂");
    expect(texToText("P = P_1 + ... + P_n")).toBe("P = P₁ + ... + Pₙ");
  });

  it("turns <math> into MathML with a text fallback", () => {
    const doc = parseWikiText("Oksygen (<math>\\text{O}_2</math>) er ''giftig''.");
    const content = (doc.blocks[0] as Extract<Block, { type: "paragraph" }>).content;
    expect(content[0]).toEqual({ t: "text", v: "Oksygen (" });
    const formula = content[1] as Extract<Inline, { t: "math" }>;
    expect(formula.t).toBe("math");
    expect(formula.text).toBe("O₂");
    expect(formula.tree?.tag).toBe("math");
    expect(JSON.stringify(formula.tree)).toContain('"msub"');
    expect(content.slice(2)).toEqual([{ t: "text", v: ") er " }, { t: "em", c: [{ t: "text", v: "giftig" }] }, { t: "text", v: "." }]);
    expect(inlineText(content)).toBe("Oksygen (O₂) er giftig.");
  });

  it("rejects MathML outside the whitelist", async () => {
    const { parseMathML } = await import("@/lib/wikitext/math");
    expect(parseMathML('<math><mi>x</mi></math>')).toEqual({ tag: "math", children: [{ tag: "mi", children: ["x"] }] });
    expect(parseMathML('<math><mi onclick="alert(1)">x</mi></math>')).toBeNull();
    expect(parseMathML("<math><script>alert(1)</script></math>")).toBeNull();
    expect(parseMathML('<math><mtext>a</mtext><img src="x"></math>')).toBeNull();
  });
});

describe("archive quirks", () => {
  it("drops widget extension tags and stray HTML", () => {
    const doc = parseWikiText("==Været==\n<yr>Norge/Vest-Agder/Flekkefjord/Flekkefjord/</yr>\n\n==Kart==\n<googlemap version=\"0.9\" lat=\"11.9\" lon=\"121.9\"></googlemap>\nSe <img src=http://example.com/a.jpg> Prinz Eugen <peugen.html> her.<br\\>Slutt");
    expect(doc.blocks).toEqual([
      { type: "heading", level: 2, text: "Kart", id: "kart" },
      { type: "paragraph", content: [{ t: "text", v: "Se Prinz Eugen her." }, { t: "br" }, { t: "text", v: "Slutt" }] },
    ]);
  });

  it("reads an unclosed gallery up to the first non-file line", () => {
    const doc = parseWikiText('<gallery caption="Pynt">\nFile:Pynte1.jpg|En\nFile:Pynte2.jpg|To\n\n\nTekst etterpå.');
    expect(doc.blocks[0]).toMatchObject({ type: "gallery", caption: [{ t: "text", v: "Pynt" }], images: [{ file: "Pynte1.jpg" }, { file: "Pynte2.jpg" }] });
    expect(doc.blocks[1]).toEqual({ type: "paragraph", content: [{ t: "text", v: "Tekst etterpå." }] });
  });

  it("keeps an external link that ends an image caption", () => {
    const doc = parseWikiText("[[Fil:ceang.gif|thumb|280px|Hentet fra [http://norwaydiving.net/ norwaydiving.net]]]");
    const image = doc.blocks[0] as Extract<Block, { type: "image" }>;
    expect(image.image.caption).toEqual([
      { t: "text", v: "Hentet fra " },
      { t: "link", kind: "external", href: "http://norwaydiving.net/", c: [{ t: "text", v: "norwaydiving.net" }] },
    ]);
  });

  it("decodes arrow entities", () => {
    const doc = parseWikiText("&uArr; Video");
    expect(doc.blocks[0]).toEqual({ type: "paragraph", content: [{ t: "text", v: "⇑ Video" }] });
  });
});
