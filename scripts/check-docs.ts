/**
 * The round-trip gate for the move from wikitext to page documents.
 *
 * For every imported page: rendered page → document → the editor's own
 * schema (each section and field as Tiptap JSON, checked) → document →
 * rendered page. Every fact and every block of text must survive. Headings
 * may change: matched headings become the fixed section titles.
 *
 *   bun run scripts/check-docs.ts            # summary
 *   bun run scripts/check-docs.ts --verbose  # every difference
 */
import fs from "node:fs";
import path from "node:path";
import { getSchema } from "@tiptap/core";
import type { EntryDetail, EntrySummary, PageKind } from "../lib/content/types";
import type { Block, Inline } from "../lib/doc/model";
import { type PageDoc, buildFromDoc, docFromDetail } from "../lib/doc/page-doc";
import { NoteCollector, blocksToTiptap, bodyExtensions, inlineDoc, inlineExtensions, inlineFromDoc, tiptapToBlocks } from "../lib/doc/tiptap";

const ROOT = path.join(import.meta.dirname, "..");
const pages = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "pages.json"), "utf8")) as Record<string, EntryDetail>;
const entries = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "entries.json"), "utf8")) as EntrySummary[];
const entryBySlug = new Map(entries.map((entry) => [entry.slug, entry]));
const verbose = process.argv.includes("--verbose");

const schemas = new Map<string, ReturnType<typeof getSchema>>();
const bodySchema = (kind: PageKind) => {
  const key = kind === "article" ? "article" : "place";
  if (!schemas.has(key)) schemas.set(key, getSchema(bodyExtensions(kind)));
  return schemas.get(key)!;
};
const inlineSchema = getSchema(inlineExtensions());

/** What the editor does: load each part into its schema (which throws on anything invalid), then save. */
export function throughEditor(doc: PageDoc): PageDoc {
  const notes = new NoteCollector();
  const inline = (value: Inline[] | null) => {
    const json = inlineSchema.nodeFromJSON(inlineDoc(value, doc.notes));
    json.check();
    return inlineFromDoc(json.toJSON(), notes);
  };
  const fields = {
    ...doc.fields,
    imageCaption: inline(doc.fields.imageCaption),
    parking: inline(doc.fields.parking),
    notes: inline(doc.fields.notes),
    facts: doc.fields.facts.map((fact) => ({ ...fact, value: inline(fact.value) ?? [] })),
  };
  const schema = bodySchema(doc.kind);
  const sections = doc.sections.map((section) => {
    const node = schema.nodeFromJSON(blocksToTiptap(section.blocks, doc.notes));
    node.check();
    return { key: section.key, blocks: tiptapToBlocks(node.toJSON(), notes) };
  });
  return { ...doc, fields, sections, notes: notes.notes };
}

/* Comparison in meaning, not in tree shape or footnote numbers. */

type Run = { text?: string; br?: true; code?: string; note?: unknown; math?: string; marks: string };

function runs(nodes: Inline[] | null | undefined, notes: Inline[][], marks: string[] = []): Run[] {
  const out: Run[] = [];
  const key = [...marks].sort().join("|");
  for (const node of nodes ?? []) {
    if (node.t === "text") {
      if (!node.v) continue;
      const last = out[out.length - 1];
      if (last?.text !== undefined && last.marks === key) last.text += node.v;
      else out.push({ text: node.v, marks: key });
    } else if (node.t === "code") out.push({ code: node.v, marks: key });
    else if (node.t === "br") out.push({ br: true, marks: key });
    else if (node.t === "ref") out.push({ note: runs(notes[node.n - 1], notes), marks: key });
    else if (node.t === "math") out.push({ math: node.tex, marks: key });
    else if (node.t === "link") out.push(...runs(node.c, notes, [...marks.filter((mark) => !mark.startsWith("link:")), `link:${node.kind}:${node.href}`]));
    else out.push(...runs(node.c, notes, [...marks, node.t]));
  }
  // Merge text runs split by tree shape.
  const merged: Run[] = [];
  for (const run of out) {
    const last = merged[merged.length - 1];
    if (run.text !== undefined && last?.text !== undefined && last.marks === run.marks) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

function blockKey(block: Block, notes: Inline[][]): string {
  const caption = (value: Inline[] | undefined) => (value ? runs(value, notes) : undefined);
  switch (block.type) {
    case "paragraph":
      return JSON.stringify({ p: runs(block.content, notes), indent: block.indent ?? 0 });
    case "list":
      return JSON.stringify(listKey(block, notes));
    case "image":
      return JSON.stringify({ ...block, image: { ...block.image, caption: caption(block.image.caption) } });
    case "gallery":
      return JSON.stringify({ ...block, caption: caption(block.caption), images: block.images.map((image) => ({ ...image, caption: caption(image.caption) })) });
    case "table":
      return JSON.stringify({ ...block, caption: caption(block.caption), rows: block.rows.map((row) => row.map((cell) => ({ ...cell, content: runs(cell.content, notes) }))) });
    default:
      return JSON.stringify(block);
  }
}

function listKey(list: Extract<Block, { type: "list" }>, notes: Inline[][]): unknown {
  return { ordered: list.ordered, items: list.items.map((item) => ({ c: runs(item.content, notes), k: item.children.map((child) => listKey(child, notes)) })) };
}

function notesOf(detail: EntryDetail): Inline[][] {
  return detail.blocks.find((block): block is Extract<Block, { type: "references" }> => block.type === "references")?.items ?? [];
}

function bodyKeys(detail: EntryDetail): string[] {
  const notes = notesOf(detail);
  return detail.blocks.filter((block) => block.type !== "heading" && block.type !== "references").map((block) => blockKey(block, notes)).sort();
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const problems = new Map<string, string[]>();
const counts = { pages: 0, excerptChanged: 0, headingsMerged: 0, notesReferenced: 0, orphanNotes: 0 };
const note = (slug: string, message: string) => problems.set(slug, [...(problems.get(slug) ?? []), message]);

for (const [slug, original] of Object.entries(pages)) {
  counts.pages += 1;
  let built;
  try {
    built = buildFromDoc(slug, throughEditor(docFromDetail(original)), original.updatedAt);
  } catch (error) {
    note(slug, `editor rejected the page: ${error instanceof Error ? error.message : String(error)}`);
    continue;
  }
  const after = built.detail;
  const before = original;
  const beforeNotes = notesOf(before);
  const afterNotes = notesOf(after);

  for (const key of ["title", "kind", "lat", "lon", "image", "level", "depth", "access", "life", "wreck", "gas", "contact", "openingHours", "categories", "infoboxType", "tags"] as const) {
    if (!same(before[key], after[key])) note(slug, `${key}: ${JSON.stringify(before[key])} → ${JSON.stringify(after[key])}`);
  }
  for (const key of ["imageCaption", "parking", "notes"] as const) {
    if (!same(runs(before[key], beforeNotes), runs(after[key], afterNotes))) note(slug, `${key} changed`);
  }
  if (!same(before.facts.map((fact) => [fact.key, fact.label, runs(fact.value, beforeNotes)]), after.facts.map((fact) => [fact.key, fact.label, runs(fact.value, afterNotes)]))) note(slug, "facts changed");

  // Footnotes nothing refers to (their marker sat in a heading) become a source list.
  const used = new Set((JSON.stringify(before).match(/"t":"ref","n":\d+/g) ?? []).map((match) => Number(match.split(":").pop())));
  const orphans = beforeNotes.filter((_, index) => !used.has(index + 1));
  counts.orphanNotes += orphans.length;
  const expectedExtra: Block[] = orphans.length ? [{ type: "list", ordered: false, items: orphans.map((content) => ({ content, children: [] })) }] : [];
  const beforeBody = [...bodyKeys(before), ...expectedExtra.map((block) => blockKey(block, beforeNotes))].sort();
  const afterBody = bodyKeys(after);
  if (!same(beforeBody, afterBody)) {
    const lost = beforeBody.filter((key) => !afterBody.includes(key));
    const gained = afterBody.filter((key) => !beforeBody.includes(key));
    note(slug, `text blocks changed: ${lost.length} lost, ${gained.length} new${verbose ? `\n      lost: ${lost.join("\n            ")}\n      new:  ${gained.join("\n            ")}` : ""}`);
  }

  // Headings: every subheading survives; a section heading survives or became a fixed title.
  const afterHeadings = new Set(after.blocks.flatMap((block) => (block.type === "heading" ? [block.text] : [])));
  for (const block of before.blocks) {
    if (block.type !== "heading" || afterHeadings.has(block.text)) continue;
    if (block.level === 2) counts.headingsMerged += 1;
    else note(slug, `subheading lost: ${block.text}`);
  }

  // Footnotes: the same set of texts is referenced.
  const referenced = (detail: EntryDetail, notes: Inline[][]) =>
    [...new Set(JSON.stringify(detail).match(/"t":"ref","n":\d+/g)?.map((match) => JSON.stringify(runs(notes[Number(match.split(":").pop()) - 1], notes))) ?? [])].sort();
  const beforeRefs = referenced(before, beforeNotes);
  const afterRefs = referenced(after, afterNotes);
  counts.notesReferenced += beforeRefs.length;
  if (!same(beforeRefs, afterRefs)) note(slug, `footnotes changed: ${beforeRefs.length} → ${afterRefs.length}`);

  const entry = entryBySlug.get(slug);
  if (entry && built.entry) {
    if (entry.excerpt !== built.entry.excerpt) counts.excerptChanged += 1;
    for (const key of ["level", "depth", "access", "tags", "lat", "lon", "image", "kind", "title"] as const) {
      if (!same(entry[key], built.entry[key])) note(slug, `summary ${key} changed`);
    }
  }
}

for (const [slug, list] of problems) console.log(`${slug}\n  ${list.join("\n  ")}`);
console.log(`\n${counts.pages} pages, ${problems.size} with differences. ${counts.headingsMerged} section headings became fixed titles; ${counts.excerptChanged} list excerpts changed; ${counts.notesReferenced} referenced footnotes checked; ${counts.orphanNotes} unreferenced footnotes moved to source lists.`);
process.exit(problems.size > 0 ? 1 : 0);
