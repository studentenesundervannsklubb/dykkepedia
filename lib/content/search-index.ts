/**
 * The full-text search's index of the pages as visitors see them
 * (docs/full-text-search.md). Server only.
 *
 * The imported pages are indexed once per server instance, like the store in
 * `lib/content/load.ts`. Versions saved on the site are laid over them: each
 * search asks for the newest version's id, and only when it is higher than
 * the last one seen reads the pages saved since. Versions are never changed
 * or deleted, so nothing else can make the index stale. Like the title
 * search, it holds the places, clubs, shops and articles; discussions and
 * the old front page are left out. The pages' vocabulary, for correcting a
 * typo, is gathered from the same pages when a search first needs it, and
 * gathered again after they change.
 */
import { enrichEntry, getArticles, getEntry, getImportedDoc, getPageSlugs } from "@/lib/content/load";
import type { EntrySummary } from "@/lib/content/types";
import type { PageDoc } from "@/lib/doc/page-doc";
import { latestRevisionId, savedPagesSince } from "@/lib/revisions";
import { type IndexedPage, MAX_HITS, type SearchResult, Vocabulary, pageText, queryWords, search } from "@/lib/search";

/** `SEARCH_TIMING=1` logs the index's size and each search's time (docs/full-text-search.md). */
const TIMING = Boolean(process.env.SEARCH_TIMING);

/** Heap in use, after a collection when Node runs with --expose-gc. */
function heapUsed() {
  (globalThis as { gc?: () => void }).gc?.();
  return process.memoryUsage().heapUsed;
}

let imported: Map<string, IndexedPage> | null = null;
/** Pages saved here, by slug; null for one that is no longer listed (the old front page). */
const edited = new Map<string, IndexedPage | null>();
/** The newest version laid over. */
let seen = 0;
let pages: IndexedPage[] | null = null;
/** The words of `pages`, for correcting typos; built from them on the first search that needs it, and again after they change. */
let vocabulary: Vocabulary | null = null;
let refreshing: Promise<void> | null = null;

/** Kind and place as `/oversikt` shows them. */
function indexed(slug: string, doc: PageDoc, entry: EntrySummary | null, article: boolean): IndexedPage | null {
  if (entry) return { slug, title: entry.title, kind: entry.kind, place: entry.region.municipality ?? entry.region.county, text: pageText(doc) };
  if (article) return { slug, title: doc.title, kind: "article", place: null, text: pageText(doc) };
  return null;
}

function importedPages(): Map<string, IndexedPage> {
  if (imported) return imported;
  const articles = new Set(getArticles().map((article) => article.slug));
  const slugs = getPageSlugs();
  const heap = TIMING ? heapUsed() : 0;
  const started = performance.now();
  imported = new Map();
  for (const slug of slugs) {
    const doc = getImportedDoc(slug)?.doc;
    const page = doc ? indexed(slug, doc, getEntry(slug), articles.has(slug)) : null;
    if (page) imported.set(slug, page);
  }
  if (TIMING) {
    const ms = performance.now() - started;
    const chars = [...imported.values()].reduce((sum, page) => sum + page.text.title.length + page.text.headings.length + 2 * page.text.body.length, 0);
    console.info(`[sok] index: ${imported.size} pages, ${(chars / 1e6).toFixed(2)} M characters, heap +${((heapUsed() - heap) / 2 ** 20).toFixed(1)} MiB, built in ${ms.toFixed(0)} ms`);
  }
  return imported;
}

async function refresh() {
  const latest = await latestRevisionId();
  if (latest <= seen) return;
  const saved = await savedPagesSince(seen);
  for (const row of saved) edited.set(row.slug, indexed(row.slug, row.doc, row.entry ? enrichEntry(row.entry) : null, row.article !== null));
  seen = Math.max(latest, ...saved.map((row) => row.id));
  pages = null;
  vocabulary = null;
}

function vocabularyOf(of: IndexedPage[]): Vocabulary {
  if (vocabulary) return vocabulary;
  const heap = TIMING ? heapUsed() : 0;
  const started = performance.now();
  vocabulary = new Vocabulary(of);
  if (TIMING) console.info(`[sok] vocabulary: ${vocabulary.size} words, heap +${((heapUsed() - heap) / 2 ** 20).toFixed(2)} MiB, built in ${(performance.now() - started).toFixed(0)} ms`);
  return vocabulary;
}

/** The live pages that have every word of the query, best first (`lib/search.ts`). */
export async function searchPages(query: string): Promise<SearchResult> {
  // An empty /sok, or a query of single letters, needs neither the database nor the index.
  if (queryWords(query).length === 0) return { words: [], total: 0, hits: [] };
  try {
    await (refreshing ??= refresh().finally(() => (refreshing = null)));
  } catch (error) {
    // The imported pages, and the edits read before, can still be searched.
    console.error("Full-text search: could not read the saved versions", error);
  }
  const live = (pages ??= [...[...importedPages().values()].filter((page) => !edited.has(page.slug)), ...[...edited.values()].filter((page) => page !== null)]);
  const vocabularyNow = () => vocabularyOf(live);
  if (!TIMING) return search(live, query, MAX_HITS, vocabularyNow);
  const started = performance.now();
  const cpu = process.cpuUsage();
  const result = search(live, query, MAX_HITS, vocabularyNow);
  const used = process.cpuUsage(cpu);
  const corrected = result.corrected ? ` as «${result.corrected.query}» (${result.corrected.exact} as typed)` : "";
  console.info(`[sok] «${query}»: ${result.total} hits${corrected}, ${(performance.now() - started).toFixed(2)} ms (${((used.user + used.system) / 1000).toFixed(2)} ms CPU)`);
  return result;
}
