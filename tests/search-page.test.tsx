// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Block } from "@/lib/doc/model";
import { newDoc } from "@/lib/doc/page-doc";
import { PageIndex } from "@/lib/page-index";
import { type IndexedPage, pageText } from "@/lib/search";

const searchPages = vi.hoisted(() => vi.fn());
vi.mock("@/lib/content/search-index", () => ({ searchPages }));
vi.mock("@/components/footer", () => ({ Footer: () => null }));

const { default: SearchPage } = await import("@/app/(dykkepedia)/sok/page");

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

/** The text of `/sok?q=…`, with the marks in brackets. */
async function render(q: string, from = pages): Promise<string> {
  const index = new PageIndex(from);
  searchPages.mockImplementation((query: string) => index.search(query));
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

  it("shows exact hits as before, without the line", async () => {
    const text = await render("kompressor");
    expect(text).toContain("4 treff for «kompressor»");
    expect(text).not.toContain("Viser");
  });
});
