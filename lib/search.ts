/**
 * Full-text search over the pages' text (docs/full-text-search.md): the text
 * of a page document, matching and ranking, and the snippet under each hit.
 *
 * Pure functions, so they run in tests. `lib/content/search-index.ts` keeps
 * the index of the live pages; `/sok` shows the hits.
 */
import type { PageKind } from "@/lib/content/types";
import { type Block, type Inline, inlineText } from "@/lib/doc/model";
import { type PageDoc, SECTION_OUTLINES } from "@/lib/doc/page-doc";

/** A page's text, folded for matching (`fold`). */
export type PageText = {
  title: string;
  /** The headings written in the text, one per line. The fixed section titles («Dykket», «Historie») are left out: every page of a kind has them. */
  headings: string;
  /** Everything else readers see as text, as written (NFC), for the snippet. */
  body: string;
  /** `body` folded. It has the same length, so a position in one is the same position in the other. */
  folded: string;
};

export type IndexedPage = { slug: string; title: string; kind: PageKind; place: string | null; text: PageText };

/** A piece of a snippet; `mark` for a query word. */
export type Segment = { text: string; mark?: true };

export type SearchHit = { slug: string; title: string; kind: PageKind; place: string | null; snippet: Segment[] };

export type SearchResult = {
  /** The query's words as matched, folded; empty when it has none of two letters or more. */
  words: string[];
  /** Pages that have every word. */
  total: number;
  /** The best of them, at most `limit`. */
  hits: SearchHit[];
  /**
   * Set when a word on few pages or none was also taken as a word of the
   * pages' vocabulary («kompresor» as «kompressor») and that found more pages:
   * the query as corrected, and how many of the `total` pages have the words
   * as typed. Those come first.
   */
  corrected?: { query: string; exact: number };
};

/* Folding ---------------------------------------------------------------------- */

const ACCENTS = /[̀-ͯ]/g;
const folds = new Map<string, string>();

function foldChar(char: string): string {
  let folded = folds.get(char);
  if (folded === undefined) {
    folded = char.toLocaleLowerCase("nb-NO").normalize("NFD").replace(ACCENTS, "");
    // One character for one: a lone accent or «İ» (which lower-cases to two) stays as it is.
    if (folded.length !== char.length) folded = char;
    folds.set(char, folded);
  }
  return folded;
}

/**
 * Lower case without accents, as the title search compares
 * (`app/api/sok/route.ts`): «Ålesund» → «alesund», «Café» → «cafe»; «æ» and
 * «ø» stay. Unlike there, NFC text keeps its length, character for character,
 * so a match found in the folded text is at the same place in the text as
 * written.
 */
export function fold(text: string): string {
  return text.replace(/[A-Z\u0080-￿]/g, foldChar);
}

/* A page's text ------------------------------------------------------------------ */

/** Text pieces joined; after one that ends without punctuation comes a middle dot, so list items and facts don't run together. */
function joinParts(parts: string[]): string {
  const out: string[] = [];
  parts.forEach((part, index) => {
    if (index > 0) out.push(/[.,!?:;…]$/.test(parts[index - 1]) ? " " : " · ");
    out.push(part);
  });
  return out.join("");
}

/**
 * The text of a page as readers see it: the title, the headings in the
 * text, and the body (the sections, then the facts that are text, captions
 * and footnotes). Link addresses and file names are left out.
 */
export function pageText(doc: PageDoc): PageText {
  const headings: string[] = [];
  const parts: string[] = [];
  const add = (text: string | null | undefined) => {
    const clean = text?.replace(/\s+/g, " ").trim();
    if (clean) parts.push(clean);
  };
  const addInline = (nodes: Inline[] | null | undefined) => {
    if (nodes) add(inlineText(nodes));
  };
  const addBlock = (block: Block) => {
    switch (block.type) {
      case "heading":
        headings.push(block.text);
        break;
      case "paragraph":
        addInline(block.content);
        break;
      case "list":
        for (const item of block.items) {
          addInline(item.content);
          item.children.forEach(addBlock);
        }
        break;
      case "table":
        addInline(block.caption);
        for (const row of block.rows) for (const cell of row) addInline(cell.content);
        break;
      case "image":
        addInline(block.image.caption);
        break;
      case "gallery":
        addInline(block.caption);
        for (const image of block.images) addInline(image.caption);
        break;
      case "pre":
        add(block.text);
        break;
      case "references":
        block.items.forEach(addInline);
        break;
      default:
        break;
    }
  };

  // The sections a page of its kind shows, in their order (as `buildFromDoc` renders them).
  for (const def of SECTION_OUTLINES[doc.kind]) doc.sections.find((section) => section.key === def.key)?.blocks.forEach(addBlock);
  const { fields } = doc;
  addInline(fields.imageCaption);
  for (const fact of fields.facts) addInline(fact.value);
  addInline(fields.parking);
  addInline(fields.notes);
  if (doc.kind === "club" || doc.kind === "shop") {
    add(fields.gas?.notes);
    add(fields.contact?.visitAddress);
  }
  doc.notes.forEach(addInline);

  const body = joinParts(parts).normalize("NFC");
  return { title: fold(doc.title.normalize("NFC")), headings: fold(headings.join("\n").normalize("NFC")), body, folded: fold(body) };
}

/* Matching ------------------------------------------------------------------------ */

const MAX_QUERY = 100;
const MAX_WORDS = 6;
/** Occurrences counted per word and page; more says no more about the page. */
const COUNT_CAP = 20;
export const MAX_HITS = 50;

/** The query's words, folded: letters and digits, two or more, the longest (likely rarest) first. */
export function queryWords(query: string): string[] {
  const words = fold(query.slice(0, MAX_QUERY).normalize("NFC"))
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 2);
  return [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, MAX_WORDS);
}

/** The words a page was found by: the query's, or for a corrected page, some of them replaced by their corrections. */
type Scored = { page: IndexedPage; words: string[]; exact: boolean; inTitle: number; inHeadings: number; count: number; first: number };

/**
 * The pages that have every word, each as typed or, failing that, as its
 * correction in `corrections`. Scored for `search`; a page that needed a
 * correction is not `exact`.
 */
function match(pages: readonly IndexedPage[], words: string[], corrections?: ReadonlyMap<string, string>): Scored[] {
  const firsts = new Array<number>(words.length);
  const scored: Scored[] = [];
  nextPage: for (const page of pages) {
    const { title, headings, folded } = page.text;
    let inTitle = 0;
    let inHeadings = 0;
    let used = words;
    for (let i = 0; i < words.length; i++) {
      let word = words[i];
      let t = title.includes(word);
      let h = headings.includes(word);
      firsts[i] = folded.indexOf(word);
      if (firsts[i] < 0 && !t && !h) {
        const correction = corrections?.get(word);
        if (correction === undefined) continue nextPage;
        word = correction;
        t = title.includes(word);
        h = headings.includes(word);
        firsts[i] = folded.indexOf(word);
        if (firsts[i] < 0 && !t && !h) continue nextPage;
        if (used === words) used = [...words];
        used[i] = word;
      }
      if (t) inTitle++;
      if (h) inHeadings++;
    }
    let count = 0;
    let first = -1;
    for (let i = 0; i < used.length; i++) {
      let at = firsts[i];
      if (at >= 0 && (first < 0 || at < first)) first = at;
      for (let n = 0; at >= 0 && n < COUNT_CAP; n++) {
        count++;
        at = folded.indexOf(used[i], at + used[i].length);
      }
    }
    scored.push({ page, words: used, exact: used === words, inTitle, inHeadings, count, first });
  }
  return scored;
}

/** How many pages have `word` (in the title, the headings or the text), counted up to `enough`. */
function pagesWith(pages: readonly IndexedPage[], word: string, enough: number): number {
  let n = 0;
  for (const { text } of pages) {
    if ((text.folded.includes(word) || text.title.includes(word) || text.headings.includes(word)) && ++n >= enough) break;
  }
  return n;
}

/**
 * Pages that have every word of the query, anywhere in a word («vrak» finds
 * «skipsvraket»). Pages with more of the words in the title come first, then
 * in the headings, then those where the words appear most often in the text.
 *
 * With a `vocabulary`, a word on fewer than `FEW_PAGES` pages is also taken
 * as the nearest word of the pages, at most `maxEdits` away
 * (`Vocabulary.nearest`), so «kompresor» finds «kompressor». The pages with
 * the words as typed come first, ranked as without corrections. The
 * vocabulary is asked for only then, so it can be built when first needed.
 */
export function search(pages: readonly IndexedPage[], query: string, limit = MAX_HITS, vocabulary?: () => Vocabulary): SearchResult {
  const words = queryWords(query);
  if (words.length === 0) return { words, total: 0, hits: [] };
  let scored = match(pages, words);
  let corrected: SearchResult["corrected"];

  if (vocabulary && scored.length < FEW_PAGES) {
    const corrections = new Map<string, string>();
    for (const word of words) {
      if (maxEdits(word) === 0) continue;
      const on = words.length === 1 ? scored.length : pagesWith(pages, word, FEW_PAGES);
      const max = on < FEW_PAGES ? maxEdits(word, on) : 0;
      if (max === 0) continue;
      const nearest = vocabulary().nearest(word, max, on);
      if (nearest) corrections.set(word, nearest);
    }
    const more = corrections.size > 0 ? match(pages, words, corrections) : scored;
    if (more.length > scored.length) {
      // Only the corrections that found a page are named.
      const applied = new Map<string, string>();
      for (const page of more) for (let i = 0; i < words.length; i++) if (page.words[i] !== words[i]) applied.set(words[i], page.words[i]);
      corrected = { query: correctedQuery(query, applied), exact: scored.length };
      scored = more;
    }
  }

  scored.sort(
    (a, b) =>
      Number(b.exact) - Number(a.exact) ||
      b.inTitle - a.inTitle ||
      b.inHeadings - a.inHeadings ||
      b.count - a.count ||
      (a.page.text.title < b.page.text.title ? -1 : 1)
  );
  const hits = scored.slice(0, limit).map(({ page, words: found, first }) => ({ slug: page.slug, title: page.title, kind: page.kind, place: page.place, snippet: snippet(page.text, found, first) }));
  return corrected ? { words, total: scored.length, hits, corrected } : { words, total: scored.length, hits };
}

/** The query as typed, with each corrected word (`fold`ed, as in `queryWords`) replaced by its correction. */
export function correctedQuery(query: string, corrections: ReadonlyMap<string, string>): string {
  return query
    .slice(0, MAX_QUERY)
    .normalize("NFC")
    .replace(/[\p{L}\p{N}]+/gu, (word) => corrections.get(fold(word)) ?? word);
}

/* Correcting a word ------------------------------------------------------------------ */

/** A query word on fewer pages than this is also looked for as its nearest word in the pages' vocabulary. */
export const FEW_PAGES = 3;
/** Words shorter than this are not corrected, nor offered as corrections: short words already match a lot. */
const MIN_CORRECTED = 4;
/** A correction must be on more than this many times the pages the word as typed is on: a rare name in the text is likely spelt as meant. */
const MORE_PAGES = 3;

const VOCABULARY_WORD = new RegExp(`\\p{L}{${MIN_CORRECTED},}`, "gu");

/**
 * How many edits a query word may be corrected by: 1 for words of 4 to 7
 * letters, 2 for longer ones, none for shorter ones or words with digits.
 * A word that is on some pages (`on`) is likely spelt as meant, unless it is
 * long: only words of 8 letters or more are then corrected, by 1.
 */
export function maxEdits(word: string, on = 0): number {
  if (word.length < MIN_CORRECTED || !/^\p{L}+$/u.test(word)) return 0;
  if (on > 0) return word.length < 8 ? 0 : 1;
  return word.length < 8 ? 1 : 2;
}

/** Rows of the distance table, reused from call to call. */
let rows = [new Int32Array(32), new Int32Array(32), new Int32Array(32)];

/**
 * The Damerau–Levenshtein distance of `a` and `b`: how many letters must be
 * inserted, deleted, replaced, or swapped with the next one, to turn one into
 * the other. It is the restricted form (optimal string alignment), where a
 * swapped pair is not edited again, as is usual for spelling.
 *
 * With `max`, it stops as soon as the distance is known to be more than that,
 * and returns `max + 1`: only the cells within `max` of the diagonal are
 * computed, and a row with none at `max` or less ends it.
 */
export function editDistance(a: string, b: string, max = Math.max(a.length, b.length)): number {
  if (a === b) return 0;
  const over = max + 1;
  if (Math.abs(a.length - b.length) > max) return over;
  if (rows[0].length <= b.length) rows = rows.map(() => new Int32Array(b.length + 1));
  let [twoBack, previous, current] = rows;
  for (let j = 0; j <= b.length; j++) previous[j] = Math.min(j, over);
  for (let i = 1; i <= a.length; i++) {
    const from = Math.max(1, i - max);
    const to = Math.min(b.length, i + max);
    current[from - 1] = from === 1 ? Math.min(i, over) : over;
    let rowMin = current[from - 1];
    const ca = a.charCodeAt(i - 1);
    for (let j = from; j <= to; j++) {
      const cb = b.charCodeAt(j - 1);
      let d = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (ca === cb ? 0 : 1));
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && cb === a.charCodeAt(i - 2) && twoBack[j - 2] + 1 < d) d = twoBack[j - 2] + 1;
      current[j] = d;
      if (d < rowMin) rowMin = d;
    }
    // The next row reads one cell past this row's band.
    if (to < b.length) current[to + 1] = over;
    if (rowMin > max) return over;
    const spare = twoBack;
    twoBack = previous;
    previous = current;
    current = spare;
  }
  return Math.min(previous[b.length], over);
}

/**
 * The words of the pages (runs of letters, folded, of `MIN_CORRECTED` or
 * more), each with the number of pages it is on, kept by length so a word's
 * look-alikes are found among those of about its length.
 */
export class Vocabulary {
  private readonly byLength: Array<Map<string, number> | undefined> = [];
  /** How many words. */
  size = 0;

  constructor(pages: readonly IndexedPage[]) {
    for (const { text } of pages) {
      const on = new Set<string>();
      for (const part of [text.title, text.headings, text.folded]) for (const word of part.match(VOCABULARY_WORD) ?? []) on.add(word);
      for (const word of on) {
        const sized = (this.byLength[word.length] ??= new Map());
        const n = sized.get(word) ?? 0;
        if (n === 0) this.size++;
        sized.set(word, n + 1);
      }
    }
  }

  /**
   * The word nearest to `word`, at most `max` edits away (`editDistance`),
   * that is on more than `MORE_PAGES` times the `on` pages `word` is on;
   * the one on most pages when several are as near. Words that contain
   * `word` are skipped: they find no page it doesn't. Null when none is near.
   */
  nearest(word: string, max: number, on: number): string | null {
    let best: string | null = null;
    let bestDistance = max;
    let bestPages = 0;
    for (let length = Math.max(MIN_CORRECTED, word.length - max); length <= word.length + max; length++) {
      const sized = this.byLength[length];
      if (!sized) continue;
      for (const [candidate, pages] of sized) {
        if (pages <= MORE_PAGES * on) continue;
        // Once a word is found, only those as near or nearer are measured to the end.
        const distance = editDistance(word, candidate, bestDistance);
        if (distance > bestDistance || candidate.includes(word)) continue;
        if (best === null || distance < bestDistance || pages > bestPages || (pages === bestPages && candidate < best)) {
          best = candidate;
          bestDistance = distance;
          bestPages = pages;
        }
      }
    }
    return best;
  }
}

/* Snippet ------------------------------------------------------------------------- */

const BEFORE = 50;
const LENGTH = 180;

/**
 * A short piece of the text around `first` (the first match; the start of
 * the text when there is none), cut at spaces, with every query word in it
 * marked. Empty when the page has no text.
 */
export function snippet(text: Pick<PageText, "body" | "folded">, words: string[], first = -1): Segment[] {
  const { body, folded } = text;
  if (!body) return [];
  const at = Math.max(0, first);
  let from = 0;
  if (at > BEFORE) {
    const space = body.indexOf(" ", at - BEFORE);
    from = space >= 0 && space < at ? space + 1 : at - BEFORE;
  }
  let to = Math.min(body.length, from + LENGTH);
  if (to < body.length) {
    const space = body.lastIndexOf(" ", to);
    // A query word has no spaces, so a space after the match's start is after its end.
    if (space > at) to = space;
  }

  const window = folded.slice(from, to);
  const ranges: Array<[number, number]> = [];
  for (const word of words) for (let i = window.indexOf(word); i >= 0; i = window.indexOf(word, i + word.length)) ranges.push([i, i + word.length]);
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const segments: Segment[] = [];
  const push = (start: number, end: number, mark: boolean) => {
    if (end <= start) return;
    const piece = body.slice(from + start, from + end);
    const last = segments[segments.length - 1];
    if (last && Boolean(last.mark) === mark) last.text += piece;
    else segments.push(mark ? { text: piece, mark: true } : { text: piece });
  };
  let pos = 0;
  for (const [start, end] of ranges) {
    if (end <= pos) continue;
    push(pos, start, false);
    push(Math.max(start, pos), end, true);
    pos = end;
  }
  push(pos, window.length, false);
  if (from > 0) segments.unshift({ text: "…" });
  if (to < body.length) segments.push({ text: "…" });
  return segments;
}
