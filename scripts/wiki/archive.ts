/**
 * Convert the old wiki's discussion, user and project pages for the site
 * (docs/talk-and-profiles.md):
 *
 *   bun scripts/wiki/archive.ts            # writes content/archive/{talk,people,project}.json
 *   bun scripts/wiki/archive.ts --dry-run  # report only
 *
 * Reads the archive fetched by fetch.ts (data/dykkepedia-com/: revisions.jsonl
 * for the text of every revision, revisions.json, images.json) and the site's
 * content/ for links and pictures. Takes the newest revision of each page.
 *
 * - Discussions (namespace 1): one document per discussion, filed under the
 *   page it belongs to now (`Diskusjon:<main slug>`); old addresses redirect.
 * - People: everyone in the history with a name to show (scripts/wiki/lib/people.ts):
 *   their edits, uploads and user page (namespace 2). Spam accounts are left out.
 * - Project pages (namespace 4): Om, Dykkepedia Team, Nyhetsbrev 1, Tillatelser.
 *
 * Fails when any output would show an IP address.
 */
import fs from "node:fs";
import path from "node:path";
import { type ArchivedPage, type EditRow, type PeopleFile, type PersonRecord, type ProjectFile, type TalkFile, type UploadRow, indexArchive } from "@/lib/content/archive";
import { NO_TALK, importedSlug, resolveInNamespace } from "@/lib/content/namespaces";
import { buildFromDoc } from "@/lib/doc/page-doc";
import type { Inline } from "@/lib/doc/model";
import { fieldLabel } from "@/lib/labels";
import { slugifyTitle } from "@/lib/utils";
import { PREFIX, nameKey, splitNamespace, talkSlug, userKey } from "@/lib/wiki-namespaces";
import { IP_IN_TEXT, contentContext, convertWikitext, isIpAddress, redirectTarget } from "./lib/convert";
import { SPAM_ACCOUNTS, personFromWiki, profileSlug } from "./lib/people";
import { extractInfobox } from "./lib/wikitext/infobox";
import { parseInline } from "./lib/wikitext/inline";

const ROOT = process.cwd();
const ARCHIVE = path.join(ROOT, "data", "dykkepedia-com");
const OUT = path.join(ROOT, "content", "archive");
const dryRun = process.argv.includes("--dry-run");

/** The project pages shown, by their name after "Dykkepedia.com:" (owner, 2026-12-05). */
const PROJECT_PAGES = ["Om", "Dykkepedia Team", "Nyhetsbrev 1", "Tillatelser"];

type Revision = { revid: number; pageid: number; ns: number; title: string; timestamp: string; user: string; comment: string; text?: string };
type PageHistory = { pageid: number; ns: number; title: string; revisions: Revision[] };

/* Read the archive --------------------------------------------------------- */

/** revisions.json lists a page in several groups when its history was fetched in parts: merged by page id, oldest first. */
function readHistories(): PageHistory[] {
  const groups = JSON.parse(fs.readFileSync(path.join(ARCHIVE, "revisions.json"), "utf8")) as Array<{ pageid: number; ns: number; title: string; revisions: Revision[] }>;
  const byId = new Map<number, PageHistory>();
  for (const group of groups) {
    const page = byId.get(group.pageid) ?? { pageid: group.pageid, ns: group.ns, title: group.title, revisions: [] };
    page.revisions.push(...group.revisions.map((revision) => ({ ...revision, pageid: group.pageid, ns: group.ns, title: group.title })));
    byId.set(group.pageid, page);
  }
  for (const page of byId.values()) page.revisions.sort((a, b) => a.revid - b.revid);
  return [...byId.values()];
}

/** Newest revision with its text, for the namespaces converted here. */
function readNewest(namespaces: number[]): Map<number, Revision & { text: string }> {
  const newest = new Map<number, Revision & { text: string }>();
  for (const line of fs.readFileSync(path.join(ARCHIVE, "revisions.jsonl"), "utf8").split("\n")) {
    if (!line) continue;
    const revision = JSON.parse(line) as Revision & { text: string };
    if (!namespaces.includes(revision.ns)) continue;
    const current = newest.get(revision.pageid);
    if (!current || revision.revid > current.revid) newest.set(revision.pageid, revision);
  }
  return newest;
}

const histories = readHistories();
const newest = readNewest([0, 1, 2, 4]);
const newestOf = (ns: number) => [...newest.values()].filter((revision) => revision.ns === ns).sort((a, b) => a.title.localeCompare(b.title, "nb"));
const nameOf = (title: string) => title.replace(/^[^:]+:/, "");
const day = (timestamp: string) => timestamp.slice(0, 10);

/* People ------------------------------------------------------------------- */

type Person = { name: string; edits: Array<{ revid: number; page: string; ns: number; timestamp: string; comment: string }>; uploads: Array<{ file: string; timestamp: string; comment: string }> };
const people = new Map<string, Person>();
const personOf = (raw: string) => {
  const found = personFromWiki(raw);
  if (!found) return null;
  let person = people.get(found.slug);
  if (!person) {
    person = { name: found.name, edits: [], uploads: [] };
    people.set(found.slug, person);
  }
  return person;
};

// Uploads. 2,051 of 2,097 files were re-uploaded by "Maintenance script" in
// 2023; the first revision of a file's description page is the original
// upload (its comment is the description given then), for those as for the rest.
const filePages = new Map(histories.filter((page) => page.ns === 6).map((page) => [nameKey(nameOf(page.title)), page]));
const images = JSON.parse(fs.readFileSync(path.join(ARCHIVE, "images.json"), "utf8")) as Array<{ name: string; title: string; user: string; timestamp: string }>;
const uploadRevisions = new Set<number>();
const uploadStats = { files: images.length, byPerson: 0, anonymous: 0, unknown: [] as string[] };
for (const image of images) {
  const page = filePages.get(nameKey(nameOf(image.title)));
  const first = page?.revisions[0];
  const uploader = first && first.user !== "Maintenance script" ? first.user : image.user !== "Maintenance script" ? image.user : null;
  if (!uploader) {
    uploadStats.unknown.push(image.title);
    continue;
  }
  const person = personOf(uploader);
  if (!person) {
    uploadStats.anonymous += 1;
    if (first) uploadRevisions.add(first.revid);
    continue;
  }
  uploadStats.byPerson += 1;
  if (first) uploadRevisions.add(first.revid);
  person.uploads.push({ file: nameOf(image.title), timestamp: first && first.user === uploader ? first.timestamp : image.timestamp, comment: first && first.user === uploader ? first.comment : "" });
}

// Edits: every revision by a person, the uploads above apart.
for (const page of histories) {
  for (const revision of page.revisions) {
    if (uploadRevisions.has(revision.revid)) continue;
    personOf(revision.user)?.edits.push({ revid: revision.revid, page: page.title, ns: page.ns, timestamp: revision.timestamp, comment: revision.comment });
  }
}

/** An edit comment as plain text: links by their label, section markers as "→", IP addresses never. */
function cleanComment(comment: string): string {
  return comment
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, (_m, target: string, label: string) => (isIpAddress(nameOf(target).replace(/^.*\//, "")) ? "anonym" : label))
    .replace(/\[\[:?([^\]]*)\]\]/g, (_m, target: string) => (isIpAddress(nameOf(target).replace(/^.*\//, "")) ? "anonym" : target))
    .replace(/\/\*\s*(.*?)\s*\*\//g, "→$1:")
    .replace(/:\s*$/, "")
    .replace(/&#(\d+);/g, (_m, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "anonym");
}

/* Discussions --------------------------------------------------------------- */

type TalkRow = { title: string; outcome: string; slug: string | null };
const talkRows: TalkRow[] = [];
const talkContent: Array<{ revision: Revision & { text: string }; slug: string }> = [];
const talkRedirectSources: Array<{ revision: Revision; from: string; target: string }> = [];

for (const revision of newestOf(1)) {
  const name = nameOf(revision.title);
  const own = talkSlug(slugifyTitle(name));
  if (!revision.text.trim()) {
    talkRows.push({ title: revision.title, outcome: "tom, ikke tatt med", slug: null });
    continue;
  }
  const redirect = redirectTarget(revision.text);
  if (redirect) {
    talkRedirectSources.push({ revision, from: own, target: redirect });
    continue;
  }
  const main = importedSlug(name);
  if (main && NO_TALK.has(main)) throw new Error(`${revision.title}: a discussion of a page that is not shown`);
  const slug = main ? talkSlug(main) : own;
  if (talkContent.some((other) => other.slug === slug)) throw new Error(`${revision.title}: two discussions on ${slug}`);
  talkContent.push({ revision, slug });
  talkRows.push({
    title: revision.title,
    outcome: !main ? "siden finnes ikke her; vises på egen adresse" : slug === own ? "vises med siden" : `siden heter nå ${main}; vises med den`,
    slug,
  });
}

const talkRedirects: Record<string, string> = {};
for (const { content, slug } of talkContent.map((item) => ({ content: item, slug: item.slug }))) {
  const own = talkSlug(slugifyTitle(nameOf(content.revision.title)));
  if (own !== slug) talkRedirects[own] = slug;
}
for (const { revision, from, target } of talkRedirectSources) {
  const split = splitNamespace(target);
  const found =
    split?.ns === "talk"
      ? (talkContent.find((item) => nameKey(nameOf(item.revision.title)) === nameKey(split.rest))?.slug ??
        (importedSlug(split.rest) && !NO_TALK.has(importedSlug(split.rest)!) ? talkSlug(importedSlug(split.rest)!) : null))
      : null;
  if (found && found !== from) talkRedirects[from] = found;
  talkRows.push({ title: revision.title, outcome: found ? `omdirigering til ${found}` : `omdirigering til ${target}, som ikke vises`, slug: found });
}

/* Project pages and user pages: which exist ---------------------------------- */

const projectRevisions = newestOf(4).filter((revision) => PROJECT_PAGES.includes(nameOf(revision.title)));
if (projectRevisions.length !== PROJECT_PAGES.length) throw new Error(`Found ${projectRevisions.length} of the ${PROJECT_PAGES.length} project pages`);
const projectSlugOf = (title: string) => `${PREFIX.project}${slugifyTitle(nameOf(title))}`;

type UserPageOutcome = { revision: Revision & { text: string }; owner: string; reason: string | null };
const userPages: UserPageOutcome[] = newestOf(2).map((revision) => {
  const owner = nameOf(revision.title).split("/")[0];
  const reason = SPAM_ACCOUNTS.has(owner)
    ? "spam, bare i arkivet"
    : /\.(js|css)$/i.test(revision.title)
      ? "teknisk underside (.js/.css)"
      : !revision.text.trim()
        ? "tom side"
        : revision.title.includes("/")
          ? "underside"
          : null;
  return { revision, owner, reason };
});
// A user page whose owner has no edits still gets a profile, so nothing shown on the old wiki is lost.
for (const page of userPages) if (!page.reason) personOf(page.owner);

const slugs = [...people.keys()];
const keys = new Map<string, string>();
for (const slug of slugs) {
  const key = userKey(slug.slice(PREFIX.profile.length));
  if (keys.has(key)) throw new Error(`Two profiles with the same name: ${keys.get(key)} and ${slug}`);
  keys.set(key, slug);
}

const index = indexArchive({
  talkSlugs: talkContent.map((item) => item.slug),
  talkRedirects,
  profileSlugs: slugs,
  projectSlugs: projectRevisions.map((revision) => projectSlugOf(revision.title)),
});
const resolveNamespaced = (target: string) => resolveInNamespace(target, index);

// Main-page titles the old wiki redirected into a namespace shown here ([[Dykkepedia Team]] → Dykkepedia:Dykkepedia Team).
const mainRedirects = new Map<string, string>();
for (const revision of newestOf(0)) {
  const target = redirectTarget(revision.text);
  const slug = target ? resolveInNamespace(target, index) : null;
  if (slug) mainRedirects.set(nameKey(revision.title), slug);
}
const context = contentContext();
const archiveContext = { ...context, resolvePage: (title: string) => context.resolvePage(title) ?? mainRedirects.get(nameKey(title)) ?? null };

/* Convert --------------------------------------------------------------------- */

const losses: string[] = [];

/** Words of the source that the converted page does not show: a check that nothing was dropped. */
function checkLoss(title: string, source: string, page: ArchivedPage) {
  const words = (text: string) => new Set(text.toLocaleLowerCase("nb-NO").match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  const plain = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[\[(?:kategori|category)\s*:[^\]]*\]\]/gi, " ")
    .replace(/\[\[(?:fil|file|bilde|image)\s*:[^\]|]*\|?/gi, " ")
    .replace(/\[\[[^\]|]*\|/g, " ")
    .replace(/\[(?:https?:)?\/\/[^\s\]]*/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\{\{[^|}]*\|?/g, " ")
    .replace(/^\s*\|\s*[\p{L}\d_-]+\s*=/gmu, " ");
  const built = buildFromDoc("x", page.doc, null).detail;
  const shown = words(JSON.stringify(built));
  const missing = [...words(plain)].filter((word) => !shown.has(word));
  if (missing.length > 0) losses.push(`${title}: ${missing.slice(0, 12).join(", ")}${missing.length > 12 ? ` … (${missing.length})` : ""}`);
}

/** Infobox fields the article layout has no place for (name, contact, position) become facts, so a user page shows all it had. */
function withAllInfoboxFields(text: string, page: ArchivedPage): ArchivedPage {
  const infobox = extractInfobox(text);
  if (!infobox) return page;
  const existing = new Map(page.doc.fields.facts.map((fact) => [fact.key, fact]));
  const facts = Object.entries(infobox.fields)
    .filter(([key]) => key !== "bilde" && key !== "bildetekst")
    .map(([key, value]) => existing.get(key) ?? { key, label: fieldLabel(key, "article"), value: parseInline(value.replace(/<br\s*[\\/]?\s*>/gi, "\u0003"), { nowiki: [], resolvePage: archiveContext.resolvePage, resolveNamespaced }) as Inline[] })
    .filter((fact) => fact.value.length > 0);
  return { ...page, doc: { ...page.doc, fields: { ...page.doc.fields, facts } } };
}

function convert(revision: Revision & { text: string }, slug: string, text = revision.text): ArchivedPage {
  const doc = convertWikitext(text, revision.ns, revision.title, { context: archiveContext, resolveNamespaced, slug, updated: revision.timestamp, docTitle: revision.ns === 4 ? nameOf(revision.title) : revision.title });
  let page: ArchivedPage = { updatedAt: revision.timestamp, source: revision.title, doc };
  if (revision.ns === 2) page = withAllInfoboxFields(text, page);
  checkLoss(revision.title, text, page);
  return page;
}

const talk: TalkFile = { pages: {}, redirects: Object.fromEntries(Object.entries(talkRedirects).sort(([a], [b]) => a.localeCompare(b))) };
for (const { revision, slug } of talkContent.sort((a, b) => a.slug.localeCompare(b.slug))) talk.pages[slug] = convert(revision, slug);

/**
 * Om counted articles and files with {{NUMBEROFARTICLES}} and {{NUMBEROFFILES}}:
 * the old wiki's own numbers on the day it was read. Here they would be
 * blank, so the sentence goes (2026-12-05, docs/talk-and-profiles.md).
 */
const PROJECT_FIXES: Partial<Record<string, (text: string) => string>> = {
  Om: (text) => text.replace(/I skrivende stund er det lastet opp \{\{NUMBEROFARTICLES\}\} artikler og \{\{NUMBEROFFILES\}\} filer\. /, ""),
};
const project: ProjectFile = { pages: {} };
for (const revision of projectRevisions) {
  const slug = projectSlugOf(revision.title);
  const fix = PROJECT_FIXES[nameOf(revision.title)];
  const text = fix ? fix(revision.text) : revision.text;
  if (fix && text === revision.text) throw new Error(`${revision.title}: the fix no longer applies`);
  project.pages[slug] = convert(revision, slug, text);
}

const peopleFile: PeopleFile = { pages: [], people: {} };
const pageIndex = new Map<string, number>();
const pageRef = (title: string, ns: number) => {
  let at = pageIndex.get(title);
  if (at === undefined) {
    at = peopleFile.pages.length;
    peopleFile.pages.push([title, ns]);
    pageIndex.set(title, at);
  }
  return at;
};
const hiddenUserPages: string[] = [];
for (const [slug, person] of [...people.entries()].sort(([a], [b]) => a.localeCompare(b, "nb"))) {
  const record: PersonRecord = {
    name: person.name,
    edits: person.edits
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.revid - a.revid)
      .map((edit): EditRow => {
        const comment = cleanComment(edit.comment);
        return comment ? [pageRef(edit.page, edit.ns), day(edit.timestamp), comment] : [pageRef(edit.page, edit.ns), day(edit.timestamp)];
      }),
    uploads: person.uploads
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp) || a.file.localeCompare(b.file))
      .map((upload): UploadRow => {
        const comment = cleanComment(upload.comment);
        return comment ? [upload.file, day(upload.timestamp), comment] : [upload.file, day(upload.timestamp)];
      }),
    userPage: null,
  };
  for (const page of userPages.filter((item) => profileSlug(item.owner) === slug)) {
    if (page.reason) {
      (record.hidden ??= []).push({ title: page.revision.title, reason: page.reason });
      hiddenUserPages.push(`${page.revision.title}: ${page.reason}`);
      continue;
    }
    const converted = convert(page.revision, slug);
    record.userPage = { updatedAt: page.revision.timestamp, by: personFromWiki(page.revision.user)?.name ?? null, doc: converted.doc };
  }
  peopleFile.people[slug] = record;
}
for (const page of userPages.filter((item) => SPAM_ACCOUNTS.has(item.owner))) hiddenUserPages.push(`${page.revision.title}: ${page.reason}`);

/* Checks and output ----------------------------------------------------------- */

/** Every page link in a converted document leads where the site will send it. */
const brokenLinks: string[] = [];
const allDocs = [...Object.values(talk.pages), ...Object.values(project.pages), ...Object.values(peopleFile.people).flatMap((person) => (person.userPage ? [{ source: person.name, doc: person.userPage.doc }] : []))];
for (const page of allDocs) {
  JSON.stringify(page.doc, (_key, value) => {
    if (value && typeof value === "object" && value.t === "link" && value.kind === "page") {
      const href = value.href as string;
      const found = resolveInNamespace(href, index) ?? (splitNamespace(href) ? null : importedSlug(href));
      if (found !== href) brokenLinks.push(`${page.source}: ${href} → ${found}`);
    }
    return value;
  });
}
if (brokenLinks.length) throw new Error(`Links the site would not find:\n${brokenLinks.join("\n")}`);

function lines(value: Record<string, unknown>) {
  return `{\n${Object.entries(value)
    .map(([key, item]) => `${JSON.stringify(key)}: ${JSON.stringify(item)}`)
    .join(",\n")}\n}\n`;
}
const files: Record<string, string> = {
  "talk.json": `{\n"pages": ${lines(talk.pages).trimEnd()},\n"redirects": ${JSON.stringify(talk.redirects)}\n}\n`,
  "project.json": `{\n"pages": ${lines(project.pages).trimEnd()}\n}\n`,
  "people.json": `{\n"pages": ${JSON.stringify(peopleFile.pages)},\n"people": ${lines(peopleFile.people).trimEnd()}\n}\n`,
};
for (const [file, body] of Object.entries(files)) {
  JSON.parse(body);
  const ip = body.match(IP_IN_TEXT);
  if (ip) throw new Error(`${file} would show an IP address: …${body.slice(Math.max(0, ip.index! - 80), ip.index! + 40)}…`);
  for (const name of SPAM_ACCOUNTS) if (body.includes(name)) throw new Error(`${file} names the spam account ${name}`);
}

const talkTotal = newestOf(1).length;
console.log(`\nDiscussions (${talkRows.length} of ${talkTotal}):`);
for (const row of talkRows.sort((a, b) => a.title.localeCompare(b.title, "nb"))) console.log(`  ${row.title} — ${row.outcome}`);
if (talkRows.length !== talkTotal) throw new Error("Not every discussion is accounted for");
const counts = (match: (row: TalkRow) => boolean) => talkRows.filter(match).length;
console.log(
  `  = ${counts((row) => row.outcome === "vises med siden")} with their page, ${counts((row) => row.outcome.startsWith("siden heter nå"))} with a renamed page, ` +
    `${counts((row) => row.outcome.startsWith("siden finnes ikke"))} without a page here, ${counts((row) => row.outcome.startsWith("omdirigering") && !row.outcome.includes("som ikke vises"))} redirects, ` +
    `${counts((row) => row.outcome.includes("som ikke vises"))} redirects to pages not shown, ${counts((row) => row.outcome.startsWith("tom"))} empty`
);
console.log(`\nPeople: ${Object.keys(peopleFile.people).length} profiles, ${Object.values(peopleFile.people).filter((person) => person.userPage).length} with a user page shown.`);
console.log(`Uploads: ${uploadStats.byPerson} by a person, ${uploadStats.anonymous} anonymous, ${uploadStats.unknown.length} unknown (${uploadStats.unknown.join(", ")}).`);
console.log(`User pages not shown:\n${hiddenUserPages.map((line) => `  ${line}`).join("\n")}`);
console.log(`\nSource words not shown (check each):\n${losses.map((line) => `  ${line}`).join("\n") || "  none"}`);

if (!dryRun) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, body] of Object.entries(files)) fs.writeFileSync(path.join(OUT, file), body);
}
console.log(`\n${Object.entries(files).map(([file, body]) => `${file} ${(Buffer.byteLength(body) / 1024).toFixed(0)} KB`).join(", ")}${dryRun ? " (dry run, nothing written)" : ` written to ${path.relative(ROOT, OUT)}/`}`);
