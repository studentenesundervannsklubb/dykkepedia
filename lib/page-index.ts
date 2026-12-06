/**
 * The full-text search's index: SQLite's FTS5 in memory, one per server
 * instance (docs/full-text-search.md). Server only.
 *
 * - `pages` (trigram tokenizer) finds a word anywhere in a word, so «vrak»
 *   finds «skipsvraket». Case and accents are folded as `fold` does: «å» and
 *   «é» as «a» and «e», «æ» and «ø» kept.
 * - A trigram needs three letters, so a two-letter word is looked up as a
 *   whole word in `words` («ål» does not find «alle»).
 * - Hits are ranked by FTS5's BM25, a word in the title weighing most, then
 *   one in the headings, then one in the text (`WEIGHTS`).
 * - A query that finds nothing has each word that is on no page replaced by
 *   the nearest word of the pages, at most `maxEdits` away (`editDistance`).
 *   FTS5 keeps the list of the pages' words with how many pages each is on
 *   (`vocab`); the nearest wins, then the one on most pages.
 *
 * A page saved on the site replaces its old text in place (`update`).
 */
import { type Client, type InStatement, createClient } from "@libsql/client";
import { type IndexedPage, MAX_HITS, type SearchHit, type SearchResult, correctedQuery, editDistance, findWord, maxEdits, queryWords, snippet } from "@/lib/search";

/** How much a word counts in the ranking, by column: title, headings, text. */
const WEIGHTS = [10, 5, 1];

const SCHEMA = [
  "create virtual table pages using fts5(title, headings, body, tokenize = 'trigram remove_diacritics 1')",
  "create virtual table words using fts5(text, tokenize = 'unicode61 remove_diacritics 2')",
  "create virtual table vocab using fts5vocab(words, row)",
];

/** A word as an FTS5 string: looked for as written, never read as an operator, a column or a prefix. */
const phrase = (word: string) => `"${word.replaceAll('"', '""')}"`;

export class PageIndex {
  private readonly db: Client = createClient({ url: ":memory:" });
  private readonly byRow = new Map<number, IndexedPage>();
  private readonly rowOf = new Map<string, number>();
  private lastRow = 0;
  private readonly ready: Promise<void>;

  constructor(pages: Iterable<IndexedPage>) {
    const initial = [...pages].map((page): [string, IndexedPage] => [page.slug, page]);
    this.ready = this.db.batch(SCHEMA, "write").then(() => this.write(initial));
  }

  /** Pages saved since: each replaces the page of that slug; null takes the page out. The last of a slug counts. */
  async update(changes: Iterable<[string, IndexedPage | null]>): Promise<void> {
    await this.ready;
    await this.write([...new Map(changes)]);
  }

  /** The pages that have every word of the query, best first; the snippets of the first `limit`. */
  async search(query: string, limit = MAX_HITS): Promise<SearchResult> {
    const words = queryWords(query);
    if (words.length === 0) return { words, total: 0, hits: [] };
    await this.ready;
    let rows = await this.match(words);
    let found = words;
    let corrected: SearchResult["corrected"];
    if (rows.length === 0) {
      const corrections = await this.corrections(words);
      if (corrections.size > 0) {
        const retry = words.map((word) => corrections.get(word) ?? word);
        const more = await this.match(retry);
        if (more.length > 0) {
          rows = more;
          found = retry;
          corrected = { query: correctedQuery(query, corrections) };
        }
      }
    }
    const hits = rows.slice(0, limit).flatMap((row): SearchHit[] => {
      const page = this.byRow.get(row);
      return page ? [{ slug: page.slug, title: page.title, kind: page.kind, place: page.place, snippet: snippet(page.text, found, firstMatch(page, found)) }] : [];
    });
    return corrected ? { words, total: rows.length, hits, corrected } : { words, total: rows.length, hits };
  }

  private async write(changes: Array<[string, IndexedPage | null]>) {
    const statements: InStatement[] = [];
    const added: Array<[number, IndexedPage]> = [];
    for (const [slug, page] of changes) {
      const old = this.rowOf.get(slug);
      if (old !== undefined) statements.push({ sql: "delete from pages where rowid = ?", args: [old] }, { sql: "delete from words where rowid = ?", args: [old] });
      if (!page) continue;
      const row = this.lastRow + added.length + 1;
      const { title, headings, body } = page.text;
      statements.push(
        { sql: "insert into pages (rowid, title, headings, body) values (?, ?, ?, ?)", args: [row, title, headings, body] },
        { sql: "insert into words (rowid, text) values (?, ?)", args: [row, `${title}\n${headings}\n${body}`] }
      );
      added.push([row, page]);
    }
    await this.db.batch(statements, "write");
    // Only once the database has them, so a failed write leaves the index as it was.
    for (const [slug] of changes) {
      const old = this.rowOf.get(slug);
      if (old !== undefined) this.byRow.delete(old);
      this.rowOf.delete(slug);
    }
    for (const [row, page] of added) {
      this.byRow.set(row, page);
      this.rowOf.set(page.slug, row);
    }
    this.lastRow += added.length;
  }

  /** The rows that have every word, best first. */
  private async match(words: string[]): Promise<number[]> {
    const long = words.filter((word) => word.length >= 3).map(phrase).join(" ");
    const short = words.filter((word) => word.length < 3).map(phrase).join(" ");
    const { rows } = long
      ? await this.db.execute({
          sql: `select rowid from pages where pages match ?${short ? " and rowid in (select rowid from words where words match ?)" : ""} order by bm25(pages, ${WEIGHTS.join(", ")}), rowid`,
          args: short ? [long, short] : [long],
        })
      : await this.db.execute({ sql: "select rowid from words where words match ? order by rank, rowid", args: [short] });
    return rows.map((row) => Number(row.rowid));
  }

  /** For each word that is on no page, the nearest word of the pages, if one is near enough. */
  private async corrections(words: string[]): Promise<Map<string, string>> {
    const corrections = new Map<string, string>();
    for (const word of words) {
      const max = maxEdits(word);
      if (max === 0) continue;
      const { rows: on } = await this.db.execute({ sql: "select 1 from pages where pages match ? limit 1", args: [phrase(word)] });
      if (on.length > 0) continue;
      const { rows } = await this.db.execute({ sql: "select term, doc from vocab where length(term) between ? and ?", args: [word.length - max, word.length + max] });
      let best: { term: string; distance: number; pages: number } | null = null;
      for (const row of rows) {
        const term = String(row.term);
        const pages = Number(row.doc);
        const distance = editDistance(word, term, max);
        if (distance > max) continue;
        if (!best || distance < best.distance || (distance === best.distance && (pages > best.pages || (pages === best.pages && term < best.term)))) best = { term, distance, pages };
      }
      if (best) corrections.set(word, best.term);
    }
    return corrections;
  }
}

/** Where in the text the snippet starts: the first of the words there, or -1 (the start) when they are only in the title or headings. */
function firstMatch(page: IndexedPage, words: string[]): number {
  let first = -1;
  for (const word of words) {
    const at = findWord(page.text.folded, word);
    if (at >= 0 && (first < 0 || at < first)) first = at;
  }
  return first;
}
