/**
 * Bring the old wiki's later edits into content/ (docs/old-wiki-sync.md).
 *
 *   bun scripts/wiki/sync.ts [--site-edited slugs.txt]
 *
 * Needs the `turso` CLI, logged in: it asks production (database
 * `dykkepedia`, with a read-only token that expires in a day) which pages have
 * a revision saved on this site. `--site-edited` gives that list from a file
 * instead (one slug per line).
 *
 * Reads the archive that scripts/wiki/fetch.ts wrote (data/dykkepedia-com/)
 * and the archive database (data/dykkepedia.sqlite, never changed). In a
 * scratch copy of the database it sets every main page to its newest text on
 * the old wiki, adds pages that are new there and the files we lacked, then
 * runs the restored converter (build-content.ts, migrate-to-docs.ts) on it.
 *
 * Into content/ it takes only what the old wiki changed:
 *   docs.json       the documents of pages whose text changed or that are new
 *   redirects.json  and media.json, whole, from the converter's output
 * A page with a revision saved on this site is reported and left alone: the
 * site lays its revisions over docs.json, so a changed baseline would be
 * invisible there and would only resurface on a restore.
 *
 * Re-running after a new fetch brings in only what changed since. The
 * pictures' bytes go into the databases with push-media.ts.
 */
import { Database } from "bun:sqlite";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mediaKey, slugifyTitle } from "@/lib/utils";

const ROOT = process.cwd();
const ARCHIVE = path.join(ROOT, "data", "dykkepedia-com");
const ARCHIVE_DB = path.join(ROOT, "data", "dykkepedia.sqlite");
const CONTENT = path.join(ROOT, "content");
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "wiki-sync-"));
// The scratch database is a full copy (1.4 GB unless the disk can clone): never leave it behind.
process.on("exit", () => fs.rmSync(WORK, { recursive: true, force: true }));

type RevisionLine = { revid: number; pageid: number; ns: number; title: string; timestamp: string; user: string; comment?: string; text: string | null };
type Image = { name: string; sha1: string; url: string };

const args = process.argv.slice(2);
const editedFile = args.includes("--site-edited") ? args[args.indexOf("--site-edited") + 1] : null;
const siteEdited = new Set(editedFile ? fs.readFileSync(editedFile, "utf8").split("\n").map((line) => line.trim()).filter(Boolean) : await editedInProduction());

/** Slugs with a revision in production. Fails loudly: syncing blind could bury an edit. */
async function editedInProduction(): Promise<string[]> {
  const { createClient } = await import("@libsql/client");
  const turso = (...cliArgs: string[]) => execFileSync("turso", cliArgs, { encoding: "utf8" }).trim();
  const client = createClient({ url: turso("db", "show", "dykkepedia", "--url"), authToken: turso("db", "tokens", "create", "dykkepedia", "--read-only", "--expiration", "1d") });
  const rows = await client.execute("select distinct slug from revisions");
  client.close();
  return rows.rows.map((row) => String(row.slug));
}

/* The newest text of every main page on the old wiki ---------------------- */

const newest = new Map<number, RevisionLine>();
for (const line of fs.readFileSync(path.join(ARCHIVE, "revisions.jsonl"), "utf8").split("\n")) {
  if (!line) continue;
  const revision = JSON.parse(line) as RevisionLine;
  if (revision.ns !== 0 || revision.text === null) continue;
  const current = newest.get(revision.pageid);
  if (!current || revision.timestamp > current.timestamp || (revision.timestamp === current.timestamp && revision.revid > current.revid)) newest.set(revision.pageid, revision);
}

/* A scratch copy of the archive database ------------------------------------ */

const scratchDb = path.join(WORK, "archive.sqlite");
// A copy-on-write clone on APFS (macOS): instant, and no extra disk until written.
try {
  execFileSync("cp", ["-c", ARCHIVE_DB, scratchDb], { stdio: "ignore" });
} catch {
  fs.copyFileSync(ARCHIVE_DB, scratchDb);
}
const db = new Database(scratchDb);

const redirectTarget = (text: string) => text.match(/^#(?:REDIRECT|OMDIRIGERING)\s*\[\[([^\]|#]+)/i)?.[1]?.trim() ?? null;
const existing = new Map<number, { title: string; slug: string; raw: string }>();
for (const row of db.query("select id, title, slug, raw_text as raw from pages where namespace = 0").all() as Array<{ id: number; title: string; slug: string; raw: string }>) existing.set(row.id, row);

const changed: string[] = [];
const added: string[] = [];
const renamed: string[] = [];
const update = db.prepare("update pages set raw_text = ?, updated_at = ?, redirect_title = ? where id = ?");
const insert = db.prepare(
  "insert into pages (id, title, slug, namespace, kind, raw_text, infobox_json, categories_json, content_json, redirect_title, updated_at) values (?, ?, ?, 0, 'unknown', ?, '{}', '[]', '{}', ?, ?)"
);
for (const [pageid, revision] of newest) {
  const text = revision.text!;
  const row = existing.get(pageid);
  if (!row) {
    insert.run(pageid, revision.title, slugifyTitle(revision.title), text, redirectTarget(text), revision.timestamp);
    added.push(slugifyTitle(revision.title));
  } else if (row.title !== revision.title) {
    renamed.push(`${row.title} → ${revision.title}`);
  } else if (row.raw !== text) {
    update.run(text, revision.timestamp, redirectTarget(text), pageid);
    changed.push(row.slug);
  }
}
const gone = [...existing].filter(([pageid]) => !newest.has(pageid)).map(([, row]) => row.slug);

/* Files we lacked ------------------------------------------------------------ */

const images = JSON.parse(fs.readFileSync(path.join(ARCHIVE, "images.json"), "utf8")) as Image[];
const files = new Map(fs.existsSync(path.join(ARCHIVE, "files")) ? fs.readdirSync(path.join(ARCHIVE, "files")).map((name) => [name.replace(/\..*$/, ""), name]) : []);
const insertMedia = db.prepare("insert or ignore into media_files (filename_norm, filename, path, content) values (?, ?, ?, ?)");
const newMedia: string[] = [];
for (const image of images) {
  const file = files.get(image.sha1);
  if (!file) continue;
  // Stored decoded, as the importer did: the media route decodes the request path.
  const mediaPath = decodeURIComponent(image.url.split("/mediawiki/")[1] ?? "");
  if (!mediaPath?.startsWith("images/")) continue;
  const result = insertMedia.run(mediaKey(image.name), image.name, mediaPath, fs.readFileSync(path.join(ARCHIVE, "files", file)));
  if (result.changes > 0) newMedia.push(image.name);
}
db.close();

/* Convert --------------------------------------------------------------------- */

const out = path.join(WORK, "out");
const env = { ...process.env, ARCHIVE_DB: scratchDb, WIKI_OUT: out };
execFileSync("bun", [path.join(import.meta.dirname, "build-content.ts")], { env, stdio: "inherit" });
execFileSync("bun", [path.join(import.meta.dirname, "migrate-to-docs.ts")], { env, stdio: "inherit" });

/* Merge into content/ ------------------------------------------------------------ */

type DocRecord = { updatedAt: string | null; doc: unknown };
const current = JSON.parse(fs.readFileSync(path.join(CONTENT, "docs.json"), "utf8")) as Record<string, DocRecord>;
const fresh = JSON.parse(fs.readFileSync(path.join(out, "docs.json"), "utf8")) as Record<string, DocRecord>;
const applied: string[] = [];
const skipped: string[] = [];
const nowRedirects: string[] = [];
for (const slug of [...added, ...changed]) {
  if (siteEdited.has(slug)) {
    skipped.push(slug);
    continue;
  }
  if (fresh[slug]) {
    current[slug] = fresh[slug];
    applied.push(slug);
  } else if (current[slug]) {
    // The page became a redirect (or empty) on the old wiki.
    delete current[slug];
    nowRedirects.push(slug);
  }
}
// The same layout as migrate-to-docs.ts: sorted, one page per line.
const lines = Object.entries(current)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([slug, record]) => `${JSON.stringify(slug)}: ${JSON.stringify(record)}`);
fs.writeFileSync(path.join(CONTENT, "docs.json"), `{\n${lines.join(",\n")}\n}\n`);
for (const file of ["redirects.json", "media.json"]) fs.copyFileSync(path.join(out, file), path.join(CONTENT, file));

const report = { siteEdited: [...siteEdited], applied, skippedSiteEdited: skipped, nowRedirects, renamedOnOldWiki: renamed, goneFromOldWiki: gone, newMedia };
console.log(JSON.stringify(report, null, 2));
