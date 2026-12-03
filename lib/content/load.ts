/**
 * Server-side access to the generated content in /content.
 *
 * Files are read once per server process. They are produced by
 * `bun run content:build` and `bun run content:enrich`; see scripts/.
 */
import fs from "node:fs";
import path from "node:path";
import type { ArticleSummary, Enrichment, EntryDetail, EntrySummary } from "@/lib/content/types";

const CONTENT_DIR = path.join(process.cwd(), "content");

function readJson<T>(file: string, fallback: T): T {
  const full = path.join(CONTENT_DIR, file);
  if (!fs.existsSync(full)) return fallback;
  return JSON.parse(fs.readFileSync(full, "utf8")) as T;
}

type Store = {
  enrichment: Record<string, Enrichment>;
  entries: EntrySummary[];
  entryBySlug: Map<string, EntrySummary>;
  articles: ArticleSummary[];
  pages: Record<string, EntryDetail>;
  redirects: Record<string, string>;
  /** Lower-cased, space-normalised title or slug → canonical slug. */
  lookup: Map<string, string>;
};

let store: Store | null = null;

function load(): Store {
  if (store) return store;
  const enrichment = readJson<Record<string, Enrichment>>("enrichment.json", {});
  const entries = readJson<EntrySummary[]>("entries.json", []).map((entry) => withEnrichment(entry, enrichment));
  const pages = readJson<Record<string, EntryDetail>>("pages.json", {});
  const redirects = readJson<Record<string, string>>("redirects.json", {});
  const lookup = new Map<string, string>();
  for (const [slug, page] of Object.entries(pages)) {
    lookup.set(lookupKey(slug), slug);
    lookup.set(lookupKey(page.title), slug);
  }
  for (const [from, to] of Object.entries(redirects)) if (!lookup.has(lookupKey(from))) lookup.set(lookupKey(from), to);

  store = {
    enrichment,
    entries,
    entryBySlug: new Map(entries.map((entry) => [entry.slug, entry])),
    articles: readJson<ArticleSummary[]>("articles.json", []),
    pages,
    redirects,
    lookup,
  };
  return store;
}

function withEnrichment(entry: EntrySummary, enrichment: Record<string, Enrichment>): EntrySummary {
  const extra = enrichment[entry.slug];
  // Enrichment computed for other coordinates is stale; ignore it.
  if (!extra || extra.lat !== entry.lat || extra.lon !== entry.lon) return entry;
  return { ...entry, region: extra.region, travel: extra.travel };
}

/** Add county and drive time to an entry built after the content build (an edit). */
export function enrichEntry(entry: EntrySummary): EntrySummary {
  return withEnrichment(entry, load().enrichment);
}

/** Slug for a page title or link target, following redirects; null for missing pages. */
export function findSlug(title: string): string | null {
  return load().lookup.get(lookupKey(title)) ?? null;
}

let mediaIndex: Map<string, [string, number, number] | [string]> | null = null;

/** Normalised file name → stored path and pixel size, from content/media.json. */
export function getMediaIndex() {
  mediaIndex ??= new Map(Object.entries(readJson<Record<string, [string, number, number] | [string]>>("media.json", {})));
  return mediaIndex;
}

function lookupKey(value: string) {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // keep as is
  }
  return decoded.replaceAll("_", " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("nb-NO");
}

export function getEntries(): EntrySummary[] {
  return load().entries;
}

export function getEntry(slug: string): EntrySummary | null {
  return load().entryBySlug.get(slug) ?? null;
}

export function getArticles(): ArticleSummary[] {
  return load().articles;
}

export function getPage(slug: string): EntryDetail | null {
  return load().pages[slug] ?? null;
}

export function getPageSlugs(): string[] {
  return Object.keys(load().pages);
}

/**
 * Resolve a requested slug to a page. Returns `{ page }` for an exact match,
 * `{ redirect }` when the request should go to another slug (old titles,
 * different case or spaces), or null when nothing matches.
 */
export function resolveSlug(requested: string): { page: EntryDetail } | { redirect: string } | null {
  const { pages, redirects, lookup } = load();
  let slug = requested;
  try {
    slug = decodeURIComponent(requested);
  } catch {
    // keep as is
  }
  if (pages[slug]) return { page: pages[slug] };
  if (redirects[slug]) return { redirect: redirects[slug] };
  const match = lookup.get(lookupKey(slug));
  return match ? { redirect: match } : null;
}

/** Map of existing slugs, for rendering links in client components. */
export function pageTitle(slug: string): string | null {
  return load().pages[slug]?.title ?? null;
}
