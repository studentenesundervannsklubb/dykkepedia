/**
 * Fetch everything the old wiki at dykkepedia.com still has into
 * data/dykkepedia-com/, and only what is not there yet.
 *
 *   bun scripts/wiki/fetch.ts
 *
 * Writes, in data/dykkepedia-com/:
 *
 *   revisions.jsonl  one line per revision, every namespace, with its text
 *                    (appended; a revision already there is never fetched again)
 *   revisions.json   every revision's metadata, grouped by page, as the API gives it
 *   pages.json       every page in every namespace: pageid, ns, title
 *   images.json      every file: name, sha1, url, uploader, size, camera metadata
 *   uploadlog.json   the upload log
 *   users.json       the accounts the wiki has now: name, registration, edit count, groups
 *   files/<sha1>.<ext>  the bytes of every file whose SHA-1 is in neither the
 *                    archive database (data/dykkepedia.sqlite) nor files/
 *   runs.jsonl       one line per run: when, and what was new
 *
 * One request a second. Nothing here changes the archive database.
 *
 * None of it is in git (personal data: IP addresses, accounts, photographers' contacts; docs/old-wiki-sync.md).
 * Maintainers get the archive as it was fetched on 2026-12-05 with
 * `gh release download old-wiki-2026-12-05 -R studentenesundervannsklubb/dykkepedia-arkiv` and unpack it here.
 */
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const API = "https://dykkepedia.com/mediawiki/api.php";
const ROOT = process.cwd();
const OUT = path.join(ROOT, "data", "dykkepedia-com");
const FILES = path.join(OUT, "files");
const ARCHIVE_DB = process.env.ARCHIVE_DB ?? path.join(ROOT, "data", "dykkepedia.sqlite");
const HEADERS = { "user-agent": "archive-check/1.0" };

type Json = Record<string, unknown>;
type RevisionMeta = { revid: number; parentid: number; timestamp: string; user: string; comment?: string; size: number; anon?: boolean; minor?: boolean };
type PageRevisions = { pageid: number; ns: number; title: string; revisions: RevisionMeta[] };
type ImageInfo = { name: string; sha1: string; url: string; timestamp: string; user: string; size: number; mime?: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let last = 0;

async function api(params: Record<string, string>): Promise<Json> {
  const wait = last + 1000 - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const url = `${API}?${new URLSearchParams({ ...params, format: "json", formatversion: "2" })}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as Json;
      if (data.error) throw new Error(JSON.stringify(data.error));
      return data;
    } catch (error) {
      if (attempt >= 4) throw error;
      console.warn(`  retry ${attempt} after ${String(error)}`);
      await sleep(3000 * attempt);
    }
  }
}

/** Every item of a list query, following `continue`. */
async function walk<T>(params: Record<string, string>, key: string, label: string): Promise<T[]> {
  const items: T[] = [];
  let next: Record<string, string> = {};
  for (;;) {
    const data = await api({ ...params, ...next });
    items.push(...(((data.query as Json)[key] as T[]) ?? []));
    process.stdout.write(`\r  ${label}: ${items.length}`);
    if (!data.continue) break;
    next = data.continue as Record<string, string>;
  }
  process.stdout.write("\n");
  return items;
}

function writeJson(name: string, value: unknown) {
  fs.writeFileSync(path.join(OUT, name), `${JSON.stringify(value, null, 1)}\n`);
}

function readRevisionTexts(): Set<number> {
  const file = path.join(OUT, "revisions.jsonl");
  if (!fs.existsSync(file)) return new Set();
  return new Set(
    fs
      .readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => (JSON.parse(line) as { revid: number }).revid)
  );
}

function storedSha1s(): Set<string> {
  const known = new Set<string>();
  if (fs.existsSync(ARCHIVE_DB)) {
    const db = new Database(ARCHIVE_DB, { readonly: true });
    for (const row of db.query("select content from media_files where path like 'images/%'").iterate() as Iterable<{ content: Uint8Array }>) {
      known.add(createHash("sha1").update(row.content).digest("hex"));
    }
    db.close();
  }
  if (fs.existsSync(FILES)) for (const name of fs.readdirSync(FILES)) known.add(name.replace(/\..*$/, ""));
  return known;
}

async function main() {
  fs.mkdirSync(FILES, { recursive: true });
  const started = new Date().toISOString();

  console.log("Pages in every namespace");
  const namespaces = (((await api({ action: "query", meta: "siteinfo", siprop: "namespaces" })).query as Json).namespaces ?? {}) as Record<string, { id: number }>;
  const ids = Object.values(namespaces)
    .map((namespace) => namespace.id)
    .filter((id) => id >= 0)
    .sort((a, b) => a - b);
  const pages: Array<{ pageid: number; ns: number; title: string }> = [];
  for (const ns of ids) pages.push(...(await walk<{ pageid: number; ns: number; title: string }>({ action: "query", list: "allpages", apnamespace: String(ns), aplimit: "500" }, "allpages", `namespace ${ns}`)));
  writeJson("pages.json", pages);

  console.log("Revision metadata");
  const grouped = await walk<PageRevisions>(
    { action: "query", list: "allrevisions", arvprop: "ids|timestamp|user|userid|comment|size|flags", arvlimit: "500", arvdir: "newer" },
    "allrevisions",
    "revisions"
  );
  writeJson("revisions.json", grouped);
  const byRevid = new Map<number, { pageid: number; ns: number; title: string }>();
  for (const page of grouped) for (const revision of page.revisions) byRevid.set(revision.revid, { pageid: page.pageid, ns: page.ns, title: page.title });

  const have = readRevisionTexts();
  const missing = [...byRevid.keys()].filter((revid) => !have.has(revid)).sort((a, b) => a - b);
  console.log(`Revision text: ${missing.length} to fetch (${have.size} already archived)`);
  const out = fs.openSync(path.join(OUT, "revisions.jsonl"), "a");
  let fetched = 0;
  for (let index = 0; index < missing.length; index += 50) {
    const batch = missing.slice(index, index + 50);
    const data = await api({
      action: "query",
      prop: "revisions",
      revids: batch.join("|"),
      rvprop: "ids|timestamp|user|userid|comment|size|sha1|flags|content",
      rvslots: "main",
    });
    const found = ((data.query as Json).pages ?? []) as Array<{ pageid: number; ns: number; title: string; revisions?: Array<Json & { slots?: { main?: { content?: string; texthidden?: boolean } } }> }>;
    for (const page of found) {
      for (const revision of page.revisions ?? []) {
        const { slots, ...meta } = revision;
        const line = { ...meta, pageid: page.pageid, ns: page.ns, title: page.title, text: slots?.main?.content ?? null, textHidden: slots?.main?.texthidden ?? false };
        fs.writeSync(out, `${JSON.stringify(line)}\n`);
        fetched++;
      }
    }
    process.stdout.write(`\r  text: ${fetched}/${missing.length}`);
  }
  fs.closeSync(out);
  if (missing.length > 0) process.stdout.write("\n");

  console.log("Files");
  const images = await walk<ImageInfo>({ action: "query", list: "allimages", aiprop: "timestamp|user|userid|comment|url|size|mime|sha1|commonmetadata", ailimit: "500" }, "allimages", "files");
  writeJson("images.json", images);
  const uploads = await walk<Json>({ action: "query", list: "logevents", letype: "upload", leprop: "title|user|userid|timestamp|comment|details", lelimit: "500" }, "logevents", "upload log");
  writeJson("uploadlog.json", uploads);
  const users = await walk<Json>({ action: "query", list: "allusers", auprop: "editcount|registration|groups", aulimit: "500" }, "allusers", "accounts");
  writeJson("users.json", users);

  const known = storedSha1s();
  const lacking = images.filter((image) => !known.has(image.sha1));
  console.log(`  ${lacking.length} files we do not hold`);
  const downloaded: string[] = [];
  for (const image of lacking) {
    const wait = last + 1000 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const response = await fetch(image.url.replace(/^http:/, "https:"), { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
    if (!response.ok) {
      console.warn(`  ${image.name}: HTTP ${response.status}`);
      continue;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const sha1 = createHash("sha1").update(bytes).digest("hex");
    if (sha1 !== image.sha1) {
      console.warn(`  ${image.name}: SHA-1 differs (${sha1}), skipped`);
      continue;
    }
    const ext = path.extname(image.name).toLowerCase() || ".bin";
    fs.writeFileSync(path.join(FILES, `${sha1}${ext}`), bytes);
    downloaded.push(image.name);
    console.log(`  + ${image.name} (${(bytes.length / 1024).toFixed(0)} KB)`);
  }

  const run = { started, finished: new Date().toISOString(), pages: pages.length, revisions: byRevid.size, newRevisionTexts: fetched, files: images.length, newFiles: downloaded };
  fs.appendFileSync(path.join(OUT, "runs.jsonl"), `${JSON.stringify(run)}\n`);
  console.log(`${fetched} new revisions, ${downloaded.length} new files`);
}

await main();
