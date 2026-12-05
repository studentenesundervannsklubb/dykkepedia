import { describe, expect, it } from "vitest";
import { parseInline } from "../scripts/wiki/lib/wikitext/inline";

describe("user links in old wikitext", () => {
  const ctx = { nowiki: [] as string[] };

  it("stay plain text unless the caller resolves user titles", () => {
    expect(parseInline("Foto: [[Bruker:HenningS]]", ctx)).toEqual([{ t: "text", v: "Foto: HenningS" }]);
    expect(parseInline("Foto: [[Bruker:HenningS]]", { ...ctx, resolvePage: () => null })).toEqual([{ t: "text", v: "Foto: HenningS" }]);
  });

  it("become profile links when the caller resolves them", () => {
    const resolvePage = (title: string) => (title.startsWith("Bruker:") ? "Bruker:HenningS" : null);
    expect(parseInline("Bømlo, foto: [[Bruker:HenningS|Henning]]", { ...ctx, resolvePage })).toEqual([
      { t: "text", v: "Bømlo, foto: " },
      { t: "link", kind: "page", href: "Bruker:HenningS", c: [{ t: "text", v: "Henning" }] },
    ]);
    // Discussion and project links are not users and stay text.
    expect(parseInline("[[Diskusjon:Kongstind]]", { ...ctx, resolvePage })).toEqual([{ t: "text", v: "Kongstind" }]);
  });
});
