/**
 * One-time move from the wikitext import to page documents: writes
 * content/docs.json from the rendered pages in content/pages.json.
 * Check the result with `bun run scripts/check-docs.ts` before deleting
 * the old files.
 */
import fs from "node:fs";
import path from "node:path";
import type { EntryDetail } from "../lib/content/types";
import { type PageDoc, docFromDetail } from "../lib/doc/page-doc";

const CONTENT = path.join(import.meta.dirname, "..", "content");
const pages = JSON.parse(fs.readFileSync(path.join(CONTENT, "pages.json"), "utf8")) as Record<string, EntryDetail>;
const docs: Record<string, { updatedAt: string | null; doc: PageDoc }> = {};
for (const [slug, detail] of Object.entries(pages).sort(([a], [b]) => a.localeCompare(b))) docs[slug] = { updatedAt: detail.updatedAt, doc: docFromDetail(detail) };
// One page per line keeps diffs reviewable.
const lines = Object.entries(docs).map(([slug, record]) => `${JSON.stringify(slug)}: ${JSON.stringify(record)}`);
fs.writeFileSync(path.join(CONTENT, "docs.json"), `{\n${lines.join(",\n")}\n}\n`);
console.log(`${Object.keys(docs).length} pages written to content/docs.json`);
