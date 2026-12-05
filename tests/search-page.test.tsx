import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Block } from "@/lib/doc/model";
import { newDoc } from "@/lib/doc/page-doc";
import { type IndexedPage, MAX_HITS, Vocabulary, pageText, search } from "@/lib/search";

const searchPages = vi.hoisted(() => vi.fn());
vi.mock("@/lib/content/search-index", () => ({ searchPages }));
vi.mock("@/components/footer", () => ({ Footer: () => null }));

const { default: SearchPage } = await import("@/app/sok/page");

const paragraph = (text: string): Block => ({ type: "paragraph", content: [{ t: "text", v: text }] });

function site(slug: string, title: string, text: string): IndexedPage {
  const made = newDoc("dive_site", title);
  for (const section of made.sections) section.blocks = section.key === "dykket" ? [paragraph(text)] : [];
  return { slug, title, kind: "dive_site", place: null, text: pageText(made) };
}

const pages = [
  site("lerøy", "Lerøy", "Klubben har kompressor og flaskebank."),
  site("askøy", "Askøy", "En kompressor på kaia."),
  site("hjelmås", "Hjelmås", "Ta med kompressor."),
  site("fedje", "Fedje", "Nærmeste kompressor er i Bergen."),
];
const vocabulary = new Vocabulary(pages);

/** The text of `/sok?q=…`, with the marks in brackets. */
async function render(q: string, from = pages): Promise<string> {
  searchPages.mockImplementation(async (query: string) => search(from, query, MAX_HITS, () => vocabulary));
  const html = renderToStaticMarkup(await SearchPage({ searchParams: Promise.resolve({ q }) }));
  return html
    .replace(/<mark[^>]*>(.*?)<\/mark>/g, "[$1]")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

describe("/sok", () => {
  it("says which word it searched for when it corrected one", async () => {
    const text = await render("kompresor");
    expect(text).toContain("Viser treff for «kompressor». 4 treff");
    expect(text).not.toContain("treff for «kompresor»");
    expect(text).toContain("Klubben har [kompressor] og flaskebank.");
  });

  it("says it shows more when some pages have the word as typed", async () => {
    const text = await render("kompresor", [...pages, site("typo", "Typo", "Her står kompresor.")]);
    expect(text).toContain("Viser også treff for «kompressor». 5 treff");
    expect(text).toContain("Her står [kompresor].");
  });

  it("shows exact hits as before, without the line", async () => {
    const text = await render("kompressor");
    expect(text).toContain("4 treff for «kompressor»");
    expect(text).not.toContain("Viser");
  });
});
