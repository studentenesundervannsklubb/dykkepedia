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

type Scored = { page: IndexedPage; inTitle: number; inHeadings: number; count: number; first: number };

/**
 * Pages that have every word of the query, anywhere in a word («vrak» finds
 * «skipsvraket»). Pages with more of the words in the title come first, then
 * in the headings, then those where the words appear most often in the text.
 */
export function search(pages: Iterable<IndexedPage>, query: string, limit = MAX_HITS): SearchResult {
  const words = queryWords(query);
  if (words.length === 0) return { words, total: 0, hits: [] };
  const firsts = new Array<number>(words.length);
  const scored: Scored[] = [];
  nextPage: for (const page of pages) {
    const { title, headings, folded } = page.text;
    let inTitle = 0;
    let inHeadings = 0;
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const t = title.includes(word);
      const h = headings.includes(word);
      firsts[i] = folded.indexOf(word);
      if (firsts[i] < 0 && !t && !h) continue nextPage;
      if (t) inTitle++;
      if (h) inHeadings++;
    }
    let count = 0;
    let first = -1;
    for (let i = 0; i < words.length; i++) {
      let at = firsts[i];
      if (at >= 0 && (first < 0 || at < first)) first = at;
      for (let n = 0; at >= 0 && n < COUNT_CAP; n++) {
        count++;
        at = folded.indexOf(words[i], at + words[i].length);
      }
    }
    scored.push({ page, inTitle, inHeadings, count, first });
  }
  scored.sort((a, b) => b.inTitle - a.inTitle || b.inHeadings - a.inHeadings || b.count - a.count || (a.page.text.title < b.page.text.title ? -1 : 1));
  return {
    words,
    total: scored.length,
    hits: scored.slice(0, limit).map(({ page, first }) => ({ slug: page.slug, title: page.title, kind: page.kind, place: page.place, snippet: snippet(page.text, words, first) })),
  };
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
