/**
 * Build the structured content the app renders from the archived wikitext.
 *
 *   bun run content:build
 *
 * Reads `pages.raw_text` and the media index from the Dykkepedia archive
 * (data/dykkepedia.sqlite, read-only) and writes:
 *
 *   content/entries.json   – map/list summaries for sites, wrecks, clubs, shops
 *   content/articles.json  – knowledge-base article summaries
 *   content/pages.json     – full detail (typed blocks + structured facts) per slug
 *   content/redirects.json – old titles that redirect to another page
 *   content/report.md      – parse coverage, so regressions are visible in review
 *
 * The archive is never modified. Re-running is idempotent.
 */
import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import type { ArticleSummary, EntryDetail, EntryKind, EntrySummary, Fact, ImageInfo, PageKind } from "../lib/content/types";
import {
  classifyInfobox,
  deriveTags,
  makeExcerpt,
  normalizeKey,
  parseAccess,
  parseContact,
  parseCoordinates,
  parseDepth,
  parseGas,
  parseLevel,
  parseList,
  parseWreck,
  plainText,
} from "../lib/content/normalize";
import { HANDLED_FIELDS, OPENING_HOURS_FIELDS, fieldLabel } from "../lib/labels";
import { extractInfobox } from "../lib/wikitext/infobox";
import { inlineText, parseInline } from "../lib/wikitext/inline";
import { parseWikiText } from "../lib/wikitext/parse";
import type { Block, ImageRef, Inline } from "../lib/wikitext/types";

const ROOT = process.cwd();
const DB_PATH = process.env.ARCHIVE_DB ?? path.join(ROOT, "data", "dykkepedia.sqlite");
const OUT = path.join(ROOT, "content");

type PageRow = { id: number; title: string; slug: string; raw: string; redirect: string | null; updated: string | null };
type MediaRow = { norm: string; path: string };

const db = new Database(DB_PATH, { readonly: true });
const rows = db
  .query("select id, title, slug, raw_text as raw, redirect_title as redirect, updated_at as updated from pages where namespace = 0 order by title")
  .all() as PageRow[];
const mediaRows = db.query("select filename_norm as norm, path from media_files order by path").all() as MediaRow[];

/* Title and media resolution --------------------------------------------- */

const titleKey = (title: string) => title.replaceAll("_", " ").replace(/\s+/g, " ").trim();
const exact = new Map<string, PageRow>();
const loose = new Map<string, PageRow>();
for (const row of rows) {
  exact.set(titleKey(row.title), row);
  loose.set(titleKey(row.title).toLocaleLowerCase("nb-NO"), row);
}

function findPage(title: string): PageRow | null {
  const key = titleKey(title);
  if (!key) return null;
  // MediaWiki treats the first letter as case-insensitive.
  const capitalised = key[0].toLocaleUpperCase("nb-NO") + key.slice(1);
  return exact.get(key) ?? exact.get(capitalised) ?? loose.get(key.toLocaleLowerCase("nb-NO")) ?? null;
}

function resolvePage(title: string): string | null {
  let row = findPage(title);
  for (let hops = 0; row?.redirect && hops < 5; hops += 1) row = findPage(row.redirect);
  return row && !row.redirect ? row.slug : null;
}

const mediaByKey = new Map<string, string>();
for (const media of mediaRows) if (!mediaByKey.has(media.norm)) mediaByKey.set(media.norm, media.path);

function mediaKey(file: string) {
  let name = file;
  try {
    name = decodeURIComponent(file);
  } catch {
    // keep as is
  }
  return name.replace(/^(:?Fil|File|Bilde|Image):/i, "").trim().replaceAll("_", " ").toLocaleLowerCase("nb-NO");
}

function resolveMedia(file: string): string | null {
  return mediaByKey.get(mediaKey(file)) ?? null;
}

const dimensionQuery = db.query("select substr(content, 1, 524288) as head from media_files where path = ?");
const dimensions = new Map<string, { width: number; height: number } | null>();
function sizeOf(mediaPath: string) {
  if (dimensions.has(mediaPath)) return dimensions.get(mediaPath)!;
  const row = dimensionQuery.get(mediaPath) as { head: Uint8Array } | null;
  let size: { width: number; height: number } | null = null;
  try {
    if (row?.head) {
      const result = imageSize(row.head);
      if (result.width && result.height) {
        const rotated = (result.orientation ?? 1) >= 5;
        size = rotated ? { width: result.height, height: result.width } : { width: result.width, height: result.height };
      }
    }
  } catch {
    size = null;
  }
  dimensions.set(mediaPath, size);
  return size;
}

function imageInfo(file: string, alt: string): ImageInfo | null {
  const mediaPath = resolveMedia(file);
  if (!mediaPath) return null;
  const size = sizeOf(mediaPath);
  if (!size) return null;
  return { src: mediaPath, width: size.width, height: size.height, alt };
}

/** Attach archive paths and dimensions to every image; drop missing ones. */
function resolveImages(blocks: Block[]): Block[] {
  const fill = (ref: ImageRef): ImageRef | null => {
    const info = imageInfo(ref.file, ref.alt ?? "");
    if (!info) {
      stats.missingImages += 1;
      return null;
    }
    stats.resolvedImages += 1;
    return { ...ref, src: info.src, width: info.width, height: info.height };
  };
  return blocks.flatMap((block): Block[] => {
    if (block.type === "image") {
      const image = fill(block.image);
      return image ? [{ ...block, image }] : [];
    }
    if (block.type === "gallery") {
      const images = block.images.map(fill).filter((image): image is ImageRef => image !== null);
      if (images.length === 0) return [];
      if (images.length === 1) return [{ type: "image", image: images[0], float: "none", framed: Boolean(images[0].caption) }];
      return [{ ...block, images }];
    }
    return [block];
  });
}

/* Build -------------------------------------------------------------------- */

const stats = {
  pages: 0,
  redirects: 0,
  byKind: {} as Record<string, number>,
  withCoordinates: 0,
  resolvedImages: 0,
  missingImages: 0,
  level: { parsed: 0, rawOnly: 0, conflict: 0, total: 0 },
  depth: { range: 0, single: 0, rawOnly: 0, total: 0 },
  access: { shore: 0, boat: 0, both: 0, unknown: 0, total: 0 },
  coordinatesRecovered: [] as string[],
  coordinatesRejected: [] as string[],
  levelConflicts: [] as string[],
  depthRawOnly: new Map<string, number>(),
  accessUnknown: new Map<string, number>(),
};

const entries: EntrySummary[] = [];
const articles: ArticleSummary[] = [];
const pages: Record<string, EntryDetail> = {};
const redirects: Record<string, string> = {};

for (const row of rows) {
  if (row.redirect) {
    const target = resolvePage(row.redirect);
    if (target && target !== row.slug) {
      redirects[row.slug] = target;
      stats.redirects += 1;
    }
    continue;
  }
  if (/^#(redirect|omdiriger)/i.test(row.raw.trim())) continue;

  const infobox = extractInfobox(row.raw);
  const fields = infobox?.fields ?? {};
  const kind: PageKind = classifyInfobox(infobox?.type ?? null);
  const doc = parseWikiText(row.raw, { title: row.title, resolvePage, resolveMedia });
  const blocks = resolveImages(doc.blocks);
  const categories = doc.categories;

  let coordinates = parseCoordinates(fields.posisjon);
  if (!coordinates && fields.gps) {
    coordinates = parseCoordinates(fields.gps);
    if (coordinates) stats.coordinatesRecovered.push(row.title);
  }
  const abroad = deriveTags(classifyInfobox(infobox?.type ?? null), doc.categories, null).includes("abroad");
  if (coordinates && !abroad && !insideNorway(coordinates.lat, coordinates.lon)) {
    stats.coordinatesRejected.push(`${row.title} (${coordinates.lat}, ${coordinates.lon})`);
    coordinates = null;
  }

  const heroFile = fields.bilde ? plainText(fields.bilde).replace(/^(fil|file|bilde|image):/i, "") : null;
  /** Infobox values are inline wikitext with the odd <br> or <code> wrapper. */
  const fieldInline = (value: string) => parseInline(value.replace(/<br\s*[\\/]?\s*>/gi, "\u0003").replace(/<\/?code>/gi, ""), { nowiki: [], resolvePage });
  const caption = fields.bildetekst ? fieldInline(fields.bildetekst) : null;
  const firstBodyImage = blocks.flatMap((block) => (block.type === "image" ? [block.image] : block.type === "gallery" ? block.images : []))[0];
  const image =
    (heroFile ? imageInfo(heroFile, caption ? inlineText(caption) : row.title) : null) ??
    (firstBodyImage?.src && firstBodyImage.width && firstBodyImage.height
      ? { src: firstBodyImage.src, width: firstBodyImage.width, height: firstBodyImage.height, alt: firstBodyImage.alt ?? row.title }
      : null);

  const isSite = kind === "dive_site" || kind === "wreck";
  const level = isSite ? parseLevel(fields["nivå"], categories) : null;
  const depthSource = kind === "wreck" ? fields.dykkedybde : (fields.dybde ?? fields.dykkedybde);
  const depth = isSite ? parseDepth(depthSource, kind) : null;
  const access = isSite ? parseAccess(fields.tilgjengelighet, categories) : null;
  const gas = kind === "club" || kind === "shop" ? parseGas(fields, categories) : null;
  const tags = deriveTags(kind, categories, gas, [fields.tilgjengelighet, fields.merknader, fields.parkering]);
  const paragraphs = blocks.flatMap((block) => (block.type === "paragraph" ? [inlineText(block.content)] : []));
  const excerpt = makeExcerpt(paragraphs);

  const facts: Fact[] = Object.entries(fields)
    .filter(([key]) => !HANDLED_FIELDS.has(key))
    .map(([key, value]) => ({ key, label: fieldLabel(key, kind), value: fieldInline(value) }))
    .filter((fact) => fact.value.length > 0 && !/^(ukjent|\?|-|n\/a)$/i.test(inlineText(fact.value)));

  const inlineField = (key: string): Inline[] | null => {
    if (!fields[key]) return null;
    const value = fieldInline(fields[key]);
    return value.length > 0 ? value : null;
  };

  const detail: EntryDetail = {
    slug: row.slug,
    title: row.title,
    kind,
    infoboxType: infobox?.type ?? null,
    image,
    imageCaption: caption && caption.length > 0 ? caption : null,
    level,
    depth,
    access,
    parking: inlineField("parkering"),
    notes: inlineField("merknader"),
    life: parseList(fields.liv),
    wreck: kind === "wreck" ? parseWreck(fields) : null,
    gas,
    contact: kind === "club" || kind === "shop" ? parseContact(fields) : null,
    openingHours: OPENING_HOURS_FIELDS.filter((key) => fields[key]).map((key) => ({ label: fieldLabel(key, kind), value: plainText(fields[key]) })),
    facts,
    blocks,
    categories,
    tags,
    lat: coordinates?.lat ?? null,
    lon: coordinates?.lon ?? null,
    updatedAt: row.updated,
    excerpt,
  };
  pages[row.slug] = detail;
  stats.pages += 1;
  stats.byKind[kind] = (stats.byKind[kind] ?? 0) + 1;
  if (coordinates) stats.withCoordinates += 1;

  if (isSite) {
    stats.level.total += 1;
    if (level?.min) stats.level.parsed += 1;
    else if (level?.raw) stats.level.rawOnly += 1;
    if (level?.conflict) {
      stats.level.conflict += 1;
      stats.levelConflicts.push(`${row.title}: infoboks «${level.raw}», kategorier ${categories.filter((c) => /nivå|trimix|grotte/i.test(c)).join(", ")}`);
    }
    if (depth) {
      stats.depth.total += 1;
      if (depth.min !== null && depth.max !== null && depth.min !== depth.max) stats.depth.range += 1;
      else if (depth.max !== null) stats.depth.single += 1;
      else {
        stats.depth.rawOnly += 1;
        stats.depthRawOnly.set(depth.raw, (stats.depthRawOnly.get(depth.raw) ?? 0) + 1);
      }
    }
    if (access) {
      stats.access.total += 1;
      if (access.shore && access.boat) stats.access.both += 1;
      else if (access.shore) stats.access.shore += 1;
      else if (access.boat) stats.access.boat += 1;
      else {
        stats.access.unknown += 1;
        stats.accessUnknown.set(access.raw, (stats.accessUnknown.get(access.raw) ?? 0) + 1);
      }
    }
  }

  if (kind === "article") {
    if (row.title === "Forside") continue;
    articles.push({
      slug: row.slug,
      title: row.title,
      excerpt,
      theme: articleTheme(row.title, categories, tags),
      categories,
      updatedAt: row.updated,
      image,
    });
    continue;
  }

  entries.push({
    slug: row.slug,
    title: row.title,
    kind: kind as EntryKind,
    lat: detail.lat,
    lon: detail.lon,
    image,
    excerpt,
    level: level ? { levels: level.levels, min: level.min } : null,
    depth: depth ? { min: depth.min, max: depth.max, open: depth.open } : null,
    access: access ? { shore: access.shore, boat: access.boat } : null,
    tags,
    categories,
    updatedAt: row.updated,
    region: { county: null, municipality: null, source: null },
    travel: null,
  });
}

/** Mainland Norway, Svalbard and Jan Mayen, with some margin. */
function insideNorway(lat: number, lon: number) {
  return lat >= 57.5 && lat <= 81.5 && lon >= -9.5 && lon <= 35;
}

function articleTheme(title: string, categories: string[], tags: string[]): string {
  const keys = new Set(categories.map(normalizeKey));
  if (/^(vestlandet|østlandet|sørlandet|trøndelag|nord-norge|svalbard)$/i.test(title)) return "Regioner";
  if (keys.has("dykketeori")) return "Dykketeori";
  if (keys.has("dykketeknikk") || keys.has("grottedykk") || keys.has("trimix")) return "Dykketeknikk";
  if (keys.has("dykkeutstyr")) return "Utstyr";
  if (keys.has("oseanografi")) return "Havet";
  if (["dykkekurs", "organisasjon", "personer", "dykkefora", "dykkeblader", "dykkeguider"].some((key) => keys.has(key))) return "Miljø og organisasjoner";
  if (tags.includes("abroad")) return "Reisemål";
  if (keys.has("vrak")) return "Vrak";
  return "Annet";
}

/* Output ------------------------------------------------------------------- */

fs.mkdirSync(OUT, { recursive: true });
const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, "nb");
entries.sort(byTitle);
articles.sort(byTitle);

/** One record per line keeps diffs reviewable. */
function writeLines(file: string, value: unknown[] | Record<string, unknown>) {
  const body = Array.isArray(value)
    ? `[\n${value.map((item) => JSON.stringify(item)).join(",\n")}\n]\n`
    : `{\n${Object.entries(value)
        .map(([key, item]) => `${JSON.stringify(key)}: ${JSON.stringify(item)}`)
        .join(",\n")}\n}\n`;
  fs.writeFileSync(path.join(OUT, file), body);
}

writeLines("entries.json", entries);
writeLines("articles.json", articles);
writeLines("pages.json", Object.fromEntries(Object.entries(pages).sort(([a], [b]) => a.localeCompare(b))));
writeLines("redirects.json", Object.fromEntries(Object.entries(redirects).sort(([a], [b]) => a.localeCompare(b))));

const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)} %` : "–");
const top = (map: Map<string, number>, n = 15) =>
  [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([value, count]) => `- «${value}» × ${count}`)
    .join("\n");

const report = `# Innholdsbygg – dekning

Generert av \`scripts/build-content.ts\` fra \`${path.relative(ROOT, DB_PATH)}\`.

| Mål | Antall |
| --- | --- |
| Sider | ${stats.pages} |
| Omdirigeringer | ${stats.redirects} |
${Object.entries(stats.byKind)
  .map(([kind, count]) => `| ${kind} | ${count} |`)
  .join("\n")}
| Med koordinater | ${stats.withCoordinates} |
| Bilder funnet / mangler | ${stats.resolvedImages} / ${stats.missingImages} |

## Nivå (dykkesteder og vrak: ${stats.level.total})

- Tolket til CMAS-nivå: ${stats.level.parsed} (${pct(stats.level.parsed, stats.level.total)})
- Kun råtekst: ${stats.level.rawOnly}
- Infoboks og kategorier uenige: ${stats.level.conflict} (vises som spenn, laveste nivå først)

## Dybde (${stats.depth.total} med verdi)

- Spenn: ${stats.depth.range}, én verdi: ${stats.depth.single}, kun råtekst: ${stats.depth.rawOnly}

${top(stats.depthRawOnly)}

## Adkomst (${stats.access.total} med verdi)

- Fra land: ${stats.access.shore}, båt: ${stats.access.boat}, begge: ${stats.access.both}, ukjent: ${stats.access.unknown}

${top(stats.accessUnknown)}

## Koordinater hentet fra GPS-feltet

${stats.coordinatesRecovered.map((title) => `- ${title}`).join("\n") || "- ingen"}

## Koordinater avvist (utenfor Norge uten utlandskategori)

${stats.coordinatesRejected.map((title) => `- ${title}`).join("\n") || "- ingen"}

## Nivåkonflikter (første 40)

${stats.levelConflicts.slice(0, 40).map((line) => `- ${line}`).join("\n")}
`;
fs.writeFileSync(path.join(OUT, "report.md"), report);

console.log(`Wrote ${entries.length} entries, ${articles.length} articles, ${stats.pages} pages, ${stats.redirects} redirects to ${path.relative(ROOT, OUT)}/`);
console.log(`Images resolved ${stats.resolvedImages}, missing ${stats.missingImages}. Level parsed ${pct(stats.level.parsed, stats.level.total)}.`);
db.close();
