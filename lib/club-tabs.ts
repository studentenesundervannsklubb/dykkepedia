/**
 * A club's pages in tabs (lib/club-sites.ts): each level-2 heading of the
 * article opens a tab, with everything up to the next one. Text before the
 * first heading opens the first tab. Pure, so it runs in tests.
 */
import type { Block } from "@/lib/doc/model";
import { wikiHref } from "@/lib/wiki-namespaces";

export type ClubTab = {
  /** The tab's part of the address: the heading in lower case, with plain letters («Støtt oss» → «stott-oss»). */
  slug: string;
  title: string;
  blocks: Block[];
};

const LETTERS: Record<string, string> = { æ: "ae", ø: "o", å: "a" };

/** A heading as part of an address: lower case, «æ», «ø» and «å» spelt out, accents dropped, anything else a hyphen. */
export function tabSlug(title: string): string {
  return (
    title
      .toLocaleLowerCase("nb-NO")
      .replace(/[æøå]/g, (letter) => LETTERS[letter])
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "fane"
  );
}

/** The article's tabs, in order; `reserved` are the slugs of tabs added after them (a second one of a slug gets «-2»). */
export function clubTabs(blocks: Block[], reserved: readonly string[] = []): ClubTab[] {
  const tabs: ClubTab[] = [];
  const lead: Block[] = [];
  const taken = new Set(reserved);
  for (const block of blocks) {
    if (block.type === "heading" && block.level === 2 && block.diff !== "del") {
      const base = tabSlug(block.text);
      let slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
      taken.add(slug);
      tabs.push({ slug, title: block.text, blocks: [] });
    } else if (tabs.length === 0) {
      lead.push(block);
    } else {
      tabs[tabs.length - 1].blocks.push(block);
    }
  }
  if (tabs.length === 0) return lead.length > 0 ? [{ slug: "", title: "", blocks: lead }] : [];
  tabs[0].blocks.unshift(...lead);
  return tabs;
}

/**
 * The blocks with their links to Dykkepedia's pages and categories made absolute, to `origin`: on a club's own
 * site (another host), `/wiki/…` would be one of the club's addresses. They become external links.
 */
export function linksToDykkepedia(blocks: Block[], origin: string): Block[] {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== "object") return value;
    const node = value as Record<string, unknown>;
    if (node.t === "link" && (node.kind === "page" || node.kind === "category")) {
      const target = String(node.href);
      const path = node.kind === "page" ? wikiHref(target) : `/oversikt?kategori=${encodeURIComponent(target)}`;
      return { ...node, kind: "external", href: `${origin}${path}`, c: walk(node.c) };
    }
    return Object.fromEntries(Object.entries(node).map(([key, item]) => [key, walk(item)]));
  };
  return walk(blocks) as Block[];
}
