/**
 * The old wiki's history of every page, for the changelog and the history
 * diff (docs/page-history.md).
 *
 *   bun scripts/wiki/history.ts
 *
 * Reads the archive scripts/wiki/fetch.ts wrote (data/dykkepedia-com/), the
 * archive database (only read) and content/, and writes:
 *
 *   content/archive/history.json    every old-wiki revision of each page:
 *                                   who, when, summary, size; newest first
 *   content/archive/old-versions.json  each old revision as a page document,
 *                                   except the one content/docs.json holds
 *
 * Main pages are keyed by slug, discussion pages by `Diskusjon:<main slug>`.
 * A page's revision whose time equals its `updatedAt` in content/docs.json is
 * the version the site imported (`base`); its document is docs.json's own.
 * Run again after every sync (scripts/wiki/sync.ts).
 */
import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { PageDoc } from "@/lib/doc/page-doc";
import { slugifyTitle } from "@/lib/utils";
import { cleanComment } from "./lib/edit-comment";
import { personFromWiki } from "./lib/people";
import { revisionDoc, siteContext } from "./lib/revision-doc";

const ROOT = process.cwd();
const ARCHIVE = path.join(ROOT, "data", "dykkepedia-com");
const ARCHIVE_DB = process.env.ARCHIVE_DB ?? path.join(ROOT, "data", "dykkepedia.sqlite");
const CONTENT = path.join(ROOT, "content");
const OUT = path.join(CONTENT, "archive");

type RevisionMeta = { revid: number; parentid: number; minor: boolean; user: string; timestamp: string; size: number; comment?: string };
type PageMeta = { pageid: number; ns: number; title: string; revisions: RevisionMeta[] };
type RevisionText = { revid: number; text: string | null };

/** One old-wiki revision as the site shows it. Fields without a value are left out. */
type Entry = { id: number; at: string; by?: { name: string; slug: string }; comment?: string; size: number; delta?: number; minor?: true };

// revisions.json lists a page once per page of the API's answer: merge by page id.
const pages = new Map<number, PageMeta>();
for (const chunk of JSON.parse(fs.readFileSync(path.join(ARCHIVE, "revisions.json"), "utf8")) as PageMeta[]) {
  const page = pages.get(chunk.pageid) ?? { ...chunk, revisions: [] };
  page.title = chunk.title;
  page.revisions.push(...chunk.revisions);
  pages.set(chunk.pageid, page);
}

const db = new Database(ARCHIVE_DB, { readonly: true });
const slugById = new Map((db.query("select id, slug from pages where namespace = 0").all() as Array<{ id: number; slug: string }>).map((row) => [row.id, row.slug]));
db.close();
const docs = JSON.parse(fs.readFileSync(path.join(CONTENT, "docs.json"), "utf8")) as Record<string, { updatedAt: string | null; doc: PageDoc }>;
const mainSlugByTitle = new Map<string, string>();
for (const page of pages.values()) if (page.ns === 0) mainSlugByTitle.set(page.title, slugById.get(page.pageid) ?? slugifyTitle(page.title));

/** The slug a page's history is kept under, or null for pages the site does not show (redirects, other namespaces). */
function historySlug(page: PageMeta): string | null {
  if (page.ns === 0) {
    const slug = slugById.get(page.pageid) ?? slugifyTitle(page.title);
    return docs[slug] ? slug : null;
  }
  if (page.ns === 1) {
    const mainTitle = page.title.replace(/^Diskusjon:/, "");
    return `Diskusjon:${mainSlugByTitle.get(mainTitle) ?? slugifyTitle(mainTitle)}`;
  }
  return null;
}

const history: Record<string, { base: number | null; revisions: Entry[] }> = {};
const wanted = new Map<number, { slug: string; title: string }>();
const baseOf = new Map<number, string>();
for (const page of pages.values()) {
  const slug = historySlug(page);
  if (!slug) continue;
  const unique = [...new Map(page.revisions.map((revision) => [revision.revid, revision])).values()];
  const sizes = new Map(unique.map((revision) => [revision.revid, revision.size]));
  const revisions = unique.sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.revid - a.revid);
  // The imported version: for main pages the revision docs.json was made from; a discussion page's newest.
  const updatedAt = page.ns === 0 ? docs[slug].updatedAt : null;
  const base =
    page.ns === 0 ? (revisions.find((revision) => updatedAt !== null && Date.parse(revision.timestamp) === Date.parse(updatedAt))?.revid ?? null) : (revisions[0]?.revid ?? null);
  if (base !== null && page.ns === 0) baseOf.set(base, slug);
  history[slug] = {
    base,
    revisions: revisions.map((revision) => {
      const person = personFromWiki(revision.user);
      const comment = cleanComment(revision.comment);
      const parentSize = revision.parentid ? sizes.get(revision.parentid) : undefined;
      const entry: Entry = { id: revision.revid, at: revision.timestamp, size: revision.size };
      if (person) entry.by = person;
      if (comment) entry.comment = comment;
      if (parentSize !== undefined) entry.delta = revision.size - parentSize;
      if (revision.minor) entry.minor = true;
      return entry;
    }),
  };
  for (const revision of revisions) if (revision.revid !== base) wanted.set(revision.revid, { slug, title: page.title });
}

/* Old versions as documents --------------------------------------------------- */

const ctx = siteContext(ARCHIVE_DB, CONTENT);
const versions: Record<string, Record<string, PageDoc | null>> = {};
let mismatched: string[] = [];
let checked = 0;
for (const line of fs.readFileSync(path.join(ARCHIVE, "revisions.jsonl"), "utf8").split("\n")) {
  if (!line) continue;
  const revision = JSON.parse(line) as RevisionText & { title: string; ns: number; timestamp: string };
  if (revision.text === null || (revision.ns !== 0 && revision.ns !== 1)) continue;
  const target = wanted.get(revision.revid);
  if (target) {
    (versions[target.slug] ??= {})[revision.revid] = revisionDoc(ctx, { slug: target.slug, title: revision.title, text: revision.text, timestamp: revision.timestamp });
    continue;
  }
  // The imported revision converts to what docs.json holds; anything else is reported.
  const slug = baseOf.get(revision.revid);
  if (slug) {
    checked += 1;
    const doc = revisionDoc(ctx, { slug, title: revision.title, text: revision.text, timestamp: revision.timestamp });
    if (JSON.stringify(doc) !== JSON.stringify(docs[slug].doc)) mismatched.push(slug);
  }
}
mismatched = mismatched.sort();

/* Output ----------------------------------------------------------------------- */

fs.mkdirSync(OUT, { recursive: true });
/** One page per line keeps diffs reviewable. */
function writeLines(file: string, value: Record<string, unknown>) {
  const lines = Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}: ${JSON.stringify(item)}`);
  fs.writeFileSync(path.join(OUT, file), `{\n${lines.join(",\n")}\n}\n`);
}
writeLines("history.json", history);
writeLines("old-versions.json", versions);

const count = (record: Record<string, Record<string, unknown>>) => Object.values(record).reduce((sum, item) => sum + Object.keys(item).length, 0);
const size = (file: string) => `${(fs.statSync(path.join(OUT, file)).size / 1024).toFixed(0)} KB`;
console.log(
  JSON.stringify(
    {
      pages: Object.keys(history).length,
      revisions: Object.values(history).reduce((sum, page) => sum + page.revisions.length, 0),
      withoutBase: Object.entries(history)
        .filter(([, page]) => page.base === null)
        .map(([slug]) => slug),
      oldVersions: count(versions),
      importChecked: checked,
      importDiffers: mismatched,
      sizes: { "history.json": size("history.json"), "old-versions.json": size("old-versions.json") },
    },
    null,
    2
  )
);
