import { describe, expect, it } from "vitest";
import { cleanText } from "@/lib/community";
import type { EntrySummary } from "@/lib/content/types";
import { sortEntries } from "@/lib/filters";

describe("cleanText", () => {
  it("keeps the text as written, line breaks included", () => {
    expect(cleanText("  God sikt i dag.\nMye sei.  ", 100)).toBe("God sikt i dag.\nMye sei.");
  });

  it("drops control characters and long runs of blank lines", () => {
    expect(cleanText("a\u0000b\r\n\r\n\r\n\r\nc\u0007", 100)).toBe("ab\n\nc");
  });

  it("cuts at the limit", () => {
    expect(cleanText("x".repeat(50), 10)).toHaveLength(10);
  });
});

describe("sortEntries by recommendations", () => {
  const entry = (slug: string, title: string) => ({ slug, title }) as EntrySummary;
  const list = [entry("a", "Alfa"), entry("b", "Bravo"), entry("c", "Charlie"), entry("d", "Delta")];

  it("puts the most recommended first, then by name", () => {
    const sorted = sortEntries(list, "anbefalt", null, { b: 3, c: 3, d: -2 });
    expect(sorted.map((item) => item.slug)).toEqual(["b", "c", "a", "d"]);
  });

  it("falls back to names when nothing has votes", () => {
    expect(sortEntries(list, "anbefalt", null).map((item) => item.slug)).toEqual(["a", "b", "c", "d"]);
  });
});
