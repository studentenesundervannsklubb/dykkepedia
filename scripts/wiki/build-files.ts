/**
 * What is known about every picture from the old wiki, for the picture
 * overlay, the picture archive (/bilder) and check-ins' photo timeline
 * (docs/picture-facts.md).
 *
 *   bun scripts/wiki/build-files.ts          writes content/archive/files.json
 *   bun scripts/wiki/build-files.ts --report also prints every judgement to check by eye
 *
 * Reads, never writes: data/dykkepedia.sqlite (the first 256 KB of each
 * file, for its EXIF date), data/dykkepedia-com/images.json and
 * revisions.jsonl (the old wiki's file details and every revision), and
 * content/media.json, docs.json and redirects.json.
 *
 * Uploader and date: 2,051 files were re-uploaded by "Maintenance script" in
 * the old wiki's 2023 upgrade, which kept one pre-2023 revision of each file
 * description page. An upload's description is also its summary, so that
 * revision is the upload when summary and text are both empty, when the
 * text begins with the summary, or when the summary says a new version was
 * uploaded. Otherwise it is a later edit (an empty summary over a written
 * description, a typo fix) or a move, and no uploader or date is claimed.
 * Files uploaded since 2023 have their own uploader and date.
 */
import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { Block, Inline } from "@/lib/doc/model";
import { inlineText } from "@/lib/doc/model";
import { exifDateTaken } from "@/lib/exif";
import type { PictureFacts, PicturePlace, PlaceReason } from "@/lib/pictures";
import { slugifyTitle } from "@/lib/utils";
import { mediaKey } from "./lib/content/build-page";
import { personFromWiki, profileSlug } from "./lib/people";
import { extractInfobox } from "./lib/wikitext/infobox";
import { parseWikiText } from "./lib/wikitext/parse";

const ROOT = process.cwd();
const REPORT = process.argv.includes("--report");
const DB_PATH = process.env.ARCHIVE_DB ?? path.join(ROOT, "data", "dykkepedia.sqlite");
const WIKI = path.join(ROOT, "data", "dykkepedia-com");
const OUT = path.join(ROOT, "content", "archive", "files.json");
const HEAD_BYTES = 262144;
/** The 2023 upgrade's re-upload; anything before it is the original wiki. */
const UPGRADE = "2023-03-11";

type Revision = { revid: number; pageid: number; ns: number; title: string; timestamp: string; user?: string; comment?: string; text?: string };
type ImageInfo = { name: string; url: string; user: string; timestamp: string };
type DocRecord = { doc: { kind: string; title: string } };

const nfc = (value: string) => value.normalize("NFC");
const isRedirect = (text: string | undefined) => /^\s*#(?:omdiriger|redirect)/i.test(text ?? "");
const readJson = <T>(file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as T;

/* Inputs ------------------------------------------------------------------ */

const media = readJson<Record<string, [string, number?, number?]>>(path.join(ROOT, "content", "media.json"));
const docs = readJson<Record<string, DocRecord>>(path.join(ROOT, "content", "docs.json"));
const redirects = readJson<Record<string, string>>(path.join(ROOT, "content", "redirects.json"));
const images = readJson<ImageInfo[]>(path.join(WIKI, "images.json"));
const db = new Database(DB_PATH, { readonly: true });
const stored = db.query("select path from media_files where path like 'images/%' order by path").all() as Array<{ path: string }>;

const revisions: Revision[] = [];
for (const line of fs.readFileSync(path.join(WIKI, "revisions.jsonl"), "utf8").split("\n")) if (line.trim()) revisions.push(JSON.parse(line) as Revision);
revisions.sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.revid - b.revid);

/* Pictures: every stored file, by its stored path ------------------------- */

const pathByNfc = new Map(stored.map(({ path: stored }) => [nfc(stored), stored]));
const imageByPath = new Map<string, ImageInfo>();
for (const image of images) {
  const stored = pathByNfc.get(nfc(decodeURIComponent(image.url.split("/mediawiki/")[1] ?? "")));
  if (stored) imageByPath.set(stored, image);
}
/** File name as on the old wiki → stored path, for references in page text. */
const pathByKey = new Map<string, string>();
for (const [key, [stored]] of Object.entries(media)) pathByKey.set(nfc(key), stored);
const resolveMedia = (file: string) => pathByKey.get(nfc(mediaKey(file))) ?? null;

/* Pages ------------------------------------------------------------------- */

const slugByTitle = new Map<string, string>();
const slugByLowerTitle = new Map<string, string>();
for (const [slug, { doc }] of Object.entries(docs)) {
  for (const title of [doc.title, slug.replaceAll("_", " ")]) {
    slugByTitle.set(nfc(title), slug);
    slugByLowerTitle.set(nfc(title).toLocaleLowerCase("nb-NO"), slug);
  }
}
for (const [from, to] of Object.entries(redirects)) {
  const title = nfc(from.replaceAll("_", " "));
  if (!slugByTitle.has(title) && docs[to]) slugByTitle.set(title, to);
  if (!slugByLowerTitle.has(title.toLocaleLowerCase("nb-NO")) && docs[to]) slugByLowerTitle.set(title.toLocaleLowerCase("nb-NO"), to);
}

/** A main-namespace title → the slug of the page shown for it now, or null. */
function mainSlug(title: string): string | null {
  const key = nfc(title.replaceAll("_", " ").replace(/\s+/g, " ").trim());
  if (!key) return null;
  const capitalised = key[0].toLocaleUpperCase("nb-NO") + key.slice(1);
  return slugByTitle.get(key) ?? slugByTitle.get(capitalised) ?? slugByLowerTitle.get(key.toLocaleLowerCase("nb-NO")) ?? null;
}

/** Links in descriptions: main pages, and user pages as profiles. */
function resolvePage(title: string): string | null {
  const user = title.match(/^(?:bruker|user)\s*:\s*(.+)$/i);
  if (user) return personFromWiki(user[1].split("/")[0])?.slug ?? null;
  return mainSlug(title);
}

const pageSlugById = new Map<number, string>();
for (const row of db.query("select id, slug from pages where namespace = 0").all() as Array<{ id: number; slug: string }>) {
  const slug = docs[row.slug] ? row.slug : redirects[row.slug];
  if (slug && docs[slug]) pageSlugById.set(row.id, slug);
}

/** The place a revision's page stands for, and why a picture on it belongs there. */
function placeOf(revision: Revision): { slug: string; reason: PlaceReason } | null {
  const [prefix, ...rest] = revision.title.split(":");
  const name = rest.join(":");
  switch (revision.ns) {
    case 0: {
      const slug = pageSlugById.get(revision.pageid) ?? mainSlug(revision.title);
      return slug ? { slug, reason: "old-version" } : null;
    }
    case 1: {
      const slug = mainSlug(name);
      return slug ? { slug, reason: "talk" } : null;
    }
    case 2:
    case 3: {
      const person = personFromWiki(name.split("/")[0]);
      return person ? { slug: profileSlug(person.name), reason: revision.ns === 2 ? "user-page" : "talk" } : null;
    }
    case 4:
    case 5:
      return prefix ? { slug: `Dykkepedia:${slugifyTitle(name)}`, reason: revision.ns === 4 ? "project" : "talk" } : null;
    default:
      return null;
  }
}

/* Pictures a page's text shows --------------------------------------------- */

const FILE_WORD = /(?:^|[[|:=\n\s])(?:(?:fil|file|bilde|image)\s*:\s*)?([^[\]|=\n{}<>]+?\.(?:jpe?g|png|gif|tiff?|bmp|webp))\b/gi;

/** Every stored picture a revision's text refers to: embedded, in galleries, in the infobox or named in a template. */
function picturesIn(text: string, title: string): Set<string> {
  const found = new Set<string>();
  const add = (file: string | null | undefined) => {
    const resolved = file ? resolveMedia(file) : null;
    if (resolved) found.add(resolved);
  };
  try {
    const parsed = parseWikiText(text, { title, resolveMedia });
    for (const file of parsed.imageFiles) add(file);
    walkInline(parsed.blocks, (node) => {
      if (node.t === "link" && node.kind === "media") found.add(node.href);
    });
  } catch {
    // An unparsable old revision still yields its file names below.
  }
  const infobox = extractInfobox(text);
  for (const value of Object.values(infobox?.fields ?? {})) add(value.replace(/^\s*(?:fil|file|bilde|image)\s*:/i, "").trim());
  for (const match of text.matchAll(FILE_WORD)) add(match[1].trim());
  return found;
}

function walkInline(blocks: Block[], visit: (node: Inline) => void) {
  const inline = (nodes: Inline[] | undefined) => {
    for (const node of nodes ?? []) {
      visit(node);
      if ("c" in node) inline(node.c);
    }
  };
  for (const block of blocks) {
    if (block.type === "paragraph") inline(block.content);
    else if (block.type === "list") for (const item of block.items) {
      inline(item.content);
      walkInline(item.children, visit);
    }
    else if (block.type === "table") for (const row of block.rows) for (const cell of row) inline(cell.content);
    else if (block.type === "image") inline(block.image.caption);
    else if (block.type === "gallery") {
      inline(block.caption);
      for (const image of block.images) inline(image.caption);
    } else if (block.type === "references") for (const item of block.items) inline(item);
  }
}

/* Places -------------------------------------------------------------------- */

const places = new Map<string, PicturePlace[]>();
function addPlace(picture: string, slug: string, reason: PlaceReason) {
  const list = places.get(picture) ?? [];
  if (list.some((place) => place.slug === slug && (place.reason === reason || place.reason === "page"))) return;
  list.push({ slug, reason });
  places.set(picture, list);
}

// Shown on a page now: every picture in the page's document.
const onPage = new Map<string, Set<string>>();
for (const [slug, record] of Object.entries(docs)) {
  const found = new Set<string>();
  JSON.stringify(record, (key, value) => {
    if (key === "src" && typeof value === "string") found.add(value);
    return value;
  });
  onPage.set(slug, found);
  for (const picture of found) addPlace(picture, slug, "page");
}

// Shown by any version of a page on the old wiki.
const newestMain = new Map<string, Revision>();
for (const revision of revisions) {
  if (![0, 1, 2, 3, 4, 5].includes(revision.ns) || !revision.text) continue;
  const place = placeOf(revision);
  if (!place) continue;
  if (revision.ns === 0 && !isRedirect(revision.text)) newestMain.set(place.slug, revision);
  for (const picture of picturesIn(revision.text, revision.title)) addPlace(picture, place.slug, place.reason);
}

// Check: the newest old-wiki text of each page should name what the page shows,
// and the other way round (pictures the page lacks; they count as "old-version").
const scanMisses: string[] = [];
const newestNotShown: string[] = [];
for (const [slug, shown] of onPage) {
  const newest = newestMain.get(slug);
  if (!newest?.text) continue;
  const scanned = picturesIn(newest.text, newest.title);
  for (const picture of shown) if (!scanned.has(picture)) scanMisses.push(`${slug}: ${picture}`);
  for (const picture of scanned) if (!shown.has(picture)) newestNotShown.push(`${slug}: ${picture}`);
}

/* File description pages ----------------------------------------------------- */

const filePages = new Map<string, Revision[]>();
for (const revision of revisions) {
  if (revision.ns !== 6) continue;
  const key = nfc(revision.title.replace(/^[^:]+:/, "").replaceAll("_", " "));
  filePages.set(key, [...(filePages.get(key) ?? []), revision]);
}

function descriptionSource(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/^\s*==\s*Beskrivelse\s*==\s*\n?/i, "")
    .replace(/^\s*Importing file\s*$/im, "")
    .trim();
}

/** Bare addresses are shown shortened by the converter; a description shows them as written. */
function showAddressesAsWritten(blocks: Block[], source: string) {
  walkInline(blocks, (node) => {
    if (node.t !== "link" || node.kind !== "external" || node.c.length !== 1 || node.c[0].t !== "text") return;
    const written = [node.href, node.href.replace(/^https:/, "http:"), node.href.replace(/\/$/, "")].find((form) => source.includes(form));
    if (written && !source.includes(`[${written}`)) node.c = [{ t: "text", v: written }];
  });
}

/** The description's text with wiki markup taken out, to check nothing was lost. */
function plainSource(source: string): string {
  return source
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, (_m, label: string) => label.replace(/^(?:bruker|user)\s*:/i, ""))
    .replace(/\[(?:https?:\/\/|mailto:)\S+\s+([^\]]+)\]/g, "$1")
    .replace(/\[((?:https?:\/\/|mailto:)[^\]\s]+)\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function blocksText(blocks: Block[]): string {
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.type === "paragraph") parts.push(inlineText(block.content));
    else if (block.type === "heading") parts.push(block.text);
    else if (block.type === "list") for (const item of block.items) parts.push(inlineText(item.content));
    else if (block.type === "pre") parts.push(block.text);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

const CREDIT_PATTERNS = [
  /©\s*([^\n(]+?)\s*(?:\(|$)/m,
  /\bkopirettigheter\s*:\s*([^\n(]+?)\s*(?:\(|$)/im,
  /\bkopirettigheter eid av ([^\n.]+?)\s*\./i,
  /\b(?:foto(?:graf)?|photo(?:graph)?|tatt av)\s*:\s*([^\n(]+?)\s*(?:\(|$)/im,
];

/** The photographer or rights holder a description names, as written. */
function creditIn(text: string): string | null {
  for (const pattern of CREDIT_PATTERNS) {
    const credit = text
      .match(pattern)?.[1]
      ?.replace(/\[\[(?:bruker|user)\s*:/gi, "")
      .replace(/[[\]]/g, "")
      .replace(/\s+(?:hentet fra|fra)\s.*$/i, "")
      .replace(/^\d{4},\s*/, "")
      .replace(/[\s©.,;:]+$/, "")
      .trim();
    if (credit && credit.length >= 2 && credit.length <= 80) return credit;
  }
  return null;
}

/** The sources named on the old wiki's Tillatelser page (Dykkepedia.com:Tillatelser, 2010). */
const PERMISSIONS: Array<[RegExp, string]> = [
  [/\bskovheim\b/i, "skovheim.org"],
  [/\bsteinsund\.no\b|\bSteinsund Marinesenter\b/i, "steinsund.no"],
  [/\baustrheim\.kommune\.no\b/i, "austrheim.kommune.no"],
  [/\broygm\.com\b|\bRoy Gordon Middleton\b/i, "roygm.com"],
];

/**
 * A file's description page history. The 2023 upgrade shortened a few long
 * names with a hash ("…_20-088bc46083cc0c84427d112f39523c37.jpg"); their
 * earlier page is the one whose title starts with what the name kept.
 */
function historyOf(name: string): Revision[] {
  const own = (filePages.get(name) ?? []).filter((revision) => !isRedirect(revision.text));
  const hashed = name.match(/^(.+)-[0-9a-f]{32}(\.[a-z0-9]+)$/i);
  if (!hashed || own.some((revision) => revision.timestamp < UPGRADE)) return own;
  const earlier = [...filePages].filter(([title]) => title !== name && title.startsWith(hashed[1]) && title.endsWith(hashed[2]));
  if (earlier.length !== 1) return own;
  return [...earlier[0][1].filter((revision) => !isRedirect(revision.text)), ...own].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/* Place names in file names, for pictures with no other place ----------------- */

const MAP_KINDS = new Set(["dive_site", "wreck", "club", "shop"]);
/** Titles too common to identify a place from a file name alone. */
const GENERIC_TITLES = ["video", "anker", "lekteren", "vraket", "kaia", "kaien", "molo", "moloen", "bryggen", "brygga", "fyret", "broa", "brua", "hulen", "grotten", "steinen", "skjæret", "holmen", "neset", "sundet", "straumen", "vika", "bukta", "test", "kart", "logo", "bilde"];

/** Lower-case words of a name, split at camel case and digits, letters without accents ("Tråsåvika" = "Trasavika"). */
const words = (value: string) =>
  nfc(value)
    .replace(/\.[a-z0-9]{2,4}$/i, "")
    .replace(/([a-zæøåäöüé])([A-ZÆØÅÄÖÜÉ])/g, "$1 $2")
    .replace(/([A-Za-zæøåÆØÅäöüé])(\d)/g, "$1 $2")
    .toLocaleLowerCase("nb-NO")
    .replaceAll("æ", "ae")
    .replaceAll("ø", "o")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9ß]+/)
    .filter(Boolean);

const GENERIC = new Set(GENERIC_TITLES.flatMap(words));
const mapTitles = Object.entries(docs)
  .filter(([, { doc }]) => MAP_KINDS.has(doc.kind))
  .map(([slug, { doc }]) => ({ slug, words: words(doc.title) }))
  .filter(({ words: title }) => title.length > 0 && title.join(" ").length >= 4 && !(title.length === 1 && GENERIC.has(title[0])));

function placesNamedBy(file: string): string[] {
  const name = words(path.basename(file));
  const found: Array<{ slug: string; length: number }> = [];
  for (const title of mapTitles) {
    for (let start = 0; start + title.words.length <= name.length; start += 1) {
      if (title.words.every((word, offset) => name[start + offset] === word)) {
        found.push({ slug: title.slug, length: title.words.join(" ").length });
        break;
      }
    }
  }
  // The longest title wins: "Cap Clara", not a place called "Clara".
  const longest = Math.max(0, ...found.map((match) => match.length));
  return found.filter((match) => match.length === longest).map((match) => match.slug);
}

/* Build ------------------------------------------------------------------------ */

const headQuery = db.query("select substr(content, 1, ?) as head from media_files where path = ?");
const files: Record<string, PictureFacts> = {};
const report = {
  pictures: 0,
  uploader: 0,
  uploaded: 0,
  taken: 0,
  description: 0,
  credit: 0,
  permission: 0,
  noUploadRevision: [] as string[],
  notVerbatim: [] as string[],
  blockTypes: {} as Record<string, number>,
  credits: [] as string[],
  permissions: [] as string[],
  filenameMatches: [] as string[],
  reasons: {} as Record<string, number>,
  unusedWithoutPlace: [] as string[],
  unused: 0,
};

for (const { path: picture } of stored) {
  report.pictures += 1;
  const facts: PictureFacts = { places: [] };
  const image = imageByPath.get(picture);
  const name = image ? nfc(image.name.replaceAll("_", " ")) : nfc(path.basename(picture).replaceAll("_", " "));
  const history = historyOf(name);

  // Uploader and date.
  if (image && image.user !== "Maintenance script") {
    const person = personFromWiki(image.user);
    if (person) facts.uploader = person;
    facts.uploaded = image.timestamp;
  } else {
    const original = history.find((revision) => revision.timestamp < UPGRADE);
    if (original) {
      // Long summaries were cut to 255 bytes with "...".
      const squash = (value: string) => value.replace(/\s+/g, " ").trim();
      const comment = squash(original.comment ?? "").replace(/(?:\.\.\.|…)$/, "");
      const text = squash(original.text ?? "");
      const isUpload =
        (comment === "" && text === "") || /(?:last|lastet) opp en ny versjon|uploaded a new version/i.test(comment) || (comment !== "" && text.startsWith(comment));
      if (isUpload) {
        const person = personFromWiki(original.user);
        if (person) facts.uploader = person;
        facts.uploaded = original.timestamp;
      } else report.noUploadRevision.push(`${picture} — «${comment || "(uten kommentar)"}» ${original.user} ${original.timestamp}`);
    }
  }

  // Date taken.
  const head = (headQuery.get(HEAD_BYTES, picture) as { head: Uint8Array } | null)?.head;
  const taken = head ? exifDateTaken(head) : null;
  if (taken) facts.taken = taken;

  // Description, credit, permission.
  // The newest text; the 2023 upgrade's "Importing file" does not count.
  const newest = [...history].reverse().find((revision) => descriptionSource(revision.text ?? ""));
  const source = descriptionSource(newest?.text ?? "");
  if (source) {
    // A description that shows the picture itself keeps only the caption.
    const blocks = (parseWikiText(source, { title: name, resolvePage, resolveMedia }).blocks as Block[]).flatMap((block): Block[] =>
      block.type === "image" ? (block.image.caption?.length ? [{ type: "paragraph", content: block.image.caption }] : []) : [block],
    );
    showAddressesAsWritten(blocks, source);
    if (blocks.length === 0) report.notVerbatim.push(`${picture}\n    source: ${plainSource(source)}\n    shown:  (nothing)`);
    if (blocks.length > 0) {
      facts.description = blocks;
      for (const block of blocks) report.blockTypes[block.type] = (report.blockTypes[block.type] ?? 0) + 1;
      const shown = blocksText(blocks);
      if (shown !== plainSource(source)) report.notVerbatim.push(`${picture}\n    source: ${plainSource(source)}\n    shown:  ${shown}`);
      walkInline(blocks, (node) => {
        if (node.t === "link" && node.kind === "page" && !node.href.startsWith("Bruker:")) addPlace(picture, node.href, "description");
      });
      const credit = creditIn(shown);
      if (credit) {
        facts.credit = credit;
        report.credits.push(`${credit}  ⟵  ${shown.slice(0, 120)}`);
      }
      const permission = PERMISSIONS.find(([pattern]) => pattern.test(shown))?.[1];
      if (permission) {
        facts.permission = permission;
        report.permissions.push(`${permission}  ⟵  ${path.basename(picture)}: ${shown.slice(0, 100)}`);
      }
    }
  }

  // Places; a file name only names one when nothing else does.
  const known = places.get(picture) ?? [];
  if (!known.some((place) => ["page", "old-version", "description"].includes(place.reason))) {
    for (const slug of placesNamedBy(picture)) {
      known.push({ slug, reason: "filename" });
      report.filenameMatches.push(`${path.basename(picture)} → ${slug}`);
    }
  }
  const order: PlaceReason[] = ["page", "old-version", "description", "filename", "user-page", "talk", "project"];
  facts.places = known.sort((a, b) => order.indexOf(a.reason) - order.indexOf(b.reason) || a.slug.localeCompare(b.slug));
  for (const reason of new Set(facts.places.map((place) => place.reason))) report.reasons[reason] = (report.reasons[reason] ?? 0) + 1;
  if (!facts.places.some((place) => place.reason === "page")) {
    report.unused += 1;
    if (facts.places.length === 0) report.unusedWithoutPlace.push(picture);
  }

  for (const key of ["uploader", "uploaded", "taken", "description", "credit", "permission"] as const) if (facts[key]) report[key] += 1;
  files[picture] = facts;
}

// One picture per line keeps diffs reviewable.
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const ordered = ({ places: placeList, ...rest }: PictureFacts) => ({ ...rest, places: placeList });
const lines = Object.entries(files).map(([key, facts]) => `${JSON.stringify(key)}: ${JSON.stringify(ordered(facts))}`);
fs.writeFileSync(OUT, `{\n${lines.join(",\n")}\n}\n`);

const { noUploadRevision, notVerbatim, credits, permissions, filenameMatches, unusedWithoutPlace, ...counts } = report;
console.log(`${Object.keys(files).length} pictures written to ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
console.log(JSON.stringify({ ...counts, unusedWithoutPlace: unusedWithoutPlace.length, scanMisses: scanMisses.length, newestNotShown: newestNotShown.length, noUploadRevision: noUploadRevision.length, notVerbatim: notVerbatim.length }, null, 2));
if (REPORT) {
  const section = (title: string, list: string[]) => console.log(`\n## ${title} (${list.length})\n${list.map((line) => `  ${line}`).join("\n")}`);
  section("Shown on a page but not found in its newest old-wiki text", scanMisses);
  section("Named by the newest old-wiki text but not shown on the page", newestNotShown);
  section("Pre-2023 revision is an edit or move, not the upload", noUploadRevision);
  section("Description differs from its source text", notVerbatim);
  section("Credits", credits);
  section("Tillatelser", permissions);
  section("Places from file names", filenameMatches);
  section("Not on any page and without a place", unusedWithoutPlace);
}
