import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";
import { classifyInfobox, parseCoordinates, parseWikiText } from "../lib/wiki-parser";
import { mediaKey, slugifyTitle } from "../lib/utils";

type ImportedPage = {
  title: string;
  ns: number;
  id: number;
  redirectTitle: string | null;
  updatedAt: string | null;
  text: string;
};

const ROOT = process.cwd();
const XML_PATH = path.join(ROOT, "wiki-pages.xml");
const IMAGE_ROOT = path.join(ROOT, "images");
const DATA_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "dykkepedia.sqlite");

fs.mkdirSync(DATA_DIR, { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) {
  const candidate = `${DB_PATH}${suffix}`;
  if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
}

const db = new Database(DB_PATH);
db.exec("pragma journal_mode = WAL");
db.exec("pragma synchronous = NORMAL");

createSchema();
const mediaIndex = indexMediaFiles();
importPages(mediaIndex);
db.exec("vacuum");
db.close();

console.log(`Imported Dykkepedia into ${path.relative(ROOT, DB_PATH)}`);

function createSchema() {
  db.exec(`
    create table pages (
      id integer primary key,
      title text not null,
      slug text not null unique,
      namespace integer not null,
      kind text not null,
      raw_text text not null,
      infobox_type text,
      infobox_json text not null,
      categories_json text not null,
      content_json text not null,
      redirect_title text,
      lat real,
      lon real,
      level text,
      level_rank integer,
      depth text,
      accessibility text,
      has_gas_filling integer not null default 0,
      excerpt text,
      updated_at text
    );

    create table categories (
      page_id integer not null,
      category text not null,
      primary key (page_id, category)
    );

    create table page_images (
      page_id integer not null,
      position integer not null,
      filename text not null,
      filename_norm text not null,
      caption text,
      primary key (page_id, position)
    );

    create table media_files (
      id integer primary key autoincrement,
      filename_norm text not null,
      filename text not null,
      path text not null unique
    );

    create table media_thumbs (
      filename_norm text not null,
      width integer not null,
      path text not null,
      primary key (filename_norm, width, path)
    );

    create index pages_kind_idx on pages(kind);
    create index pages_coordinates_idx on pages(lat, lon);
    create index categories_category_idx on categories(category);
    create index page_images_filename_idx on page_images(filename_norm);
    create index media_files_filename_norm_idx on media_files(filename_norm);
  `);
}

function indexMediaFiles() {
  const originals = new Map<string, { filename: string; path: string }>();
  let originalFileCount = 0;
  const insertMedia = db.prepare("insert or ignore into media_files (filename_norm, filename, path) values (?, ?, ?)");
  const insertThumb = db.prepare("insert or ignore into media_thumbs (filename_norm, width, path) values (?, ?, ?)");
  const mediaTx = db.transaction(() => {
    for (const filePath of walk(IMAGE_ROOT)) {
      const relative = path.relative(ROOT, filePath);
      if (shouldIgnoreMedia(relative)) continue;
      const parts = relative.split(path.sep);
      const filename = parts.at(-1);
      if (!filename || !isSupportedMedia(filename)) continue;

      if (parts[1] === "thumb") {
        const originalName = parts.at(-2);
        const rendered = filename.match(/^(\d+)px-/);
        if (!originalName || !rendered) continue;
        insertThumb.run(mediaKey(originalName), Number(rendered[1]), relative.split(path.sep).join("/"));
        continue;
      }

      if (["archive", "deleted", "temp"].includes(parts[1] ?? "")) continue;
      const normalized = mediaKey(filename);
      originalFileCount += 1;
      originals.set(normalized, { filename, path: relative.split(path.sep).join("/") });
      insertMedia.run(normalized, filename, relative.split(path.sep).join("/"));
    }
  });
  mediaTx();
  console.log(`Indexed ${originalFileCount} original media files (${originals.size} lookup keys)`);
  return originals;
}

function importPages(mediaIndex: Map<string, { filename: string; path: string }>) {
  const insertPage = db.prepare(`
    insert into pages (
      id, title, slug, namespace, kind, raw_text, infobox_type, infobox_json,
      categories_json, content_json, redirect_title, lat, lon, level, level_rank, depth,
      accessibility, has_gas_filling, excerpt, updated_at
    ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertCategory = db.prepare("insert or ignore into categories (page_id, category) values (?, ?)");
  const insertImage = db.prepare(`
    insert or replace into page_images (page_id, position, filename, filename_norm, caption)
    values (?, ?, ?, ?, ?)
  `);

  let count = 0;
  const pageTx = db.transaction((pages: ImportedPage[]) => {
    for (const page of pages) {
      const parsed = parseWikiText(page.text);
      const coordinates = parseCoordinates(parsed.infobox.posisjon) ?? parseCoordinates(parsed.infobox.gps);
      const kind = classifyInfobox(parsed.infoboxType);
      const excerpt = makeExcerpt(page.text);
      const levelRank = parseLevelRank(parsed.infobox["nivå"], parsed.categories);
      const hasGasFilling = parsed.categories.some((category) => normalizeCategory(category) === "gassfylling");

      insertPage.run(
        page.id,
        page.title,
        slugifyTitle(page.title),
        page.ns,
        kind,
        page.text,
        parsed.infoboxType,
        JSON.stringify(parsed.infobox),
        JSON.stringify(parsed.categories),
        JSON.stringify(parsed.blocks),
        page.redirectTitle,
        coordinates?.lat ?? null,
        coordinates?.lon ?? null,
        parsed.infobox["nivå"] || null,
        levelRank,
        parsed.infobox["dybde"] || parsed.infobox["dykkedybde"] || null,
        parsed.infobox["tilgjengelighet"] || null,
        hasGasFilling ? 1 : 0,
        excerpt,
        page.updatedAt
      );

      for (const category of parsed.categories) insertCategory.run(page.id, category);
      parsed.imageRefs.forEach((filename, position) => {
        const normalized = mediaKey(filename);
        const resolved = mediaIndex.get(normalized);
        insertImage.run(page.id, position, resolved?.filename ?? filename, normalized, null);
      });
      count += 1;
    }
  });

  const pending: ImportedPage[] = [];
  for (const pageXml of streamPages(XML_PATH)) {
    const page = parsePage(pageXml);
    if (!page) continue;
    pending.push(page);
    if (pending.length >= 100) {
      pageTx(pending.splice(0));
      process.stdout.write(".");
    }
  }
  if (pending.length > 0) pageTx(pending);
  process.stdout.write("\n");
  console.log(`Imported ${count} pages`);
}

function* streamPages(filePath: string) {
  const text = fs.readFileSync(filePath, "utf8");
  const pageRe = /<page>([\s\S]*?)<\/page>/g;
  let match: RegExpExecArray | null;
  while ((match = pageRe.exec(text))) yield match[0];
}

function parsePage(xml: string): ImportedPage | null {
  const title = decodeXml(first(xml, /<title>([\s\S]*?)<\/title>/));
  const ns = Number(first(xml, /<ns>(\d+)<\/ns>/));
  const id = Number(first(xml, /<id>(\d+)<\/id>/));
  const redirectTitle = decodeXml(first(xml, /<redirect title="([^"]+)"/)) || null;
  const updatedAt = first(xml, /<timestamp>([^<]+)<\/timestamp>/) || null;
  const textMatch = xml.match(/<text\b[^>]*>([\s\S]*?)<\/text>/);
  const text = decodeXml(textMatch?.[1] ?? "");
  if (!title || Number.isNaN(ns) || Number.isNaN(id)) return null;
  return { title, ns, id, redirectTitle, updatedAt, text };
}

function first(value: string, re: RegExp) {
  return value.match(re)?.[1] ?? "";
}

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function* walk(dir: string): Generator<string> {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(fullPath);
    } else {
      yield fullPath;
    }
  }
}

function shouldIgnoreMedia(relativePath: string) {
  const parts = relativePath.split(path.sep);
  const name = parts.at(-1) ?? "";
  return name === ".DS_Store" || name === ".htaccess" || name === "index.html" || parts.includes("lockdir");
}

function isSupportedMedia(filename: string) {
  return /\.(jpe?g|png|gif|pdf|mp4)$/i.test(filename);
}

function parseLevelRank(level: string | undefined, categories: string[]) {
  const sources = [level ?? "", ...categories].map(normalizeCategory);
  if (sources.some((source) => /\btrimix\b|\bcave\b|nivå3|nivå_3|\b3\b/.test(source))) return 3;
  if (sources.some((source) => /nivå2|nivå_2|\b2\b|avansert/.test(source))) return 2;
  if (sources.some((source) => /nivå1|nivå_1|\b1\b|owd|alle/.test(source))) return 1;
  return null;
}

function normalizeCategory(value: string) {
  return value
    .toLocaleLowerCase("nb-NO")
    .replaceAll("_", "")
    .replace(/\s+/g, "")
    .trim();
}

function makeExcerpt(text: string) {
  return text
    .replace(/\{\{[\s\S]*?\}\}/g, " ")
    .replace(/\[\[Kategori:[^\]]+\]\]/gi, " ")
    .replace(/\[\[(?:Fil|File|Bilde|Image):[^\]]+\]\]/gi, " ")
    .replace(/={2,6}[^=]+={2,6}/g, " ")
    .replace(/'{2,3}/g, "")
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, "$2")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}
