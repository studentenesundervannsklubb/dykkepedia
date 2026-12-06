/**
 * Build the structured content the app renders from the archived wikitext.
 * Restored from commit 47b4830^ to bring the old wiki's later edits across.
 *
 *   WIKI_OUT=/some/folder bun scripts/wiki/build-content.ts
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
import fs from "node:fs";
import path from "node:path";
import type { ArticleSummary, EntryDetail, EntrySummary } from "@/lib/content/types";
import { buildPage, isRedirect } from "./lib/content/build-page";
import { archiveDbContext } from "./lib/convert";

const ROOT = process.cwd();
const DB_PATH = process.env.ARCHIVE_DB ?? path.join(ROOT, "data", "dykkepedia.sqlite");
// Never content/ directly: the result is compared and merged by hand (docs/old-wiki-sync.md).
const OUT = process.env.WIKI_OUT ?? "";
if (!OUT) throw new Error("Set WIKI_OUT to the folder to write to.");

/* Title and media resolution: the archive database (lib/convert.ts) ------- */

const archive = archiveDbContext(DB_PATH);
const { rows, mediaByKey } = archive;
const { resolvePage, resolveMedia, sizeOf } = archive.context;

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

/**
 * Lists the old wiki made by a query (DPL), which cannot run here: the
 * import made them empty pages. Not imported (owner, 2026-12-06): the
 * overview's filters do their work. Their histories stay in content/archive/.
 */
const NOT_IMPORTED = new Set(["Vrak tabell", "Vrak tabell fylke", "Blomster tabell", "Trimix vrak"]);

for (const row of rows) {
  if (NOT_IMPORTED.has(row.title)) continue;
  if (row.redirect) {
    const target = resolvePage(row.redirect);
    if (target && target !== row.slug) {
      redirects[row.slug] = target;
      stats.redirects += 1;
    }
    continue;
  }
  if (isRedirect(row.raw)) continue;

  const built = buildPage({ slug: row.slug, title: row.title, raw: row.raw, updated: row.updated }, { resolvePage, resolveMedia, sizeOf });
  const { detail, entry, article } = built;
  const { kind, level, depth, access, categories } = detail;
  pages[row.slug] = detail;
  stats.pages += 1;
  stats.byKind[kind] = (stats.byKind[kind] ?? 0) + 1;
  stats.resolvedImages += built.images.resolved;
  stats.missingImages += built.images.missing;
  if (detail.lat !== null) stats.withCoordinates += 1;
  if (built.fromGps) stats.coordinatesRecovered.push(row.title);
  if (built.rejected) stats.coordinatesRejected.push(`${row.title} (${built.rejected.lat}, ${built.rejected.lon})`);

  if (kind === "dive_site" || kind === "wreck") {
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
  if (article) articles.push(article);
  if (entry) entries.push(entry);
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
// Every stored image with its size, so pages edited on the site resolve images
// the same way without opening the database: normalised name → [path, w, h].
const mediaIndex: Record<string, [string, number, number] | [string]> = {};
for (const [key, mediaPath] of [...mediaByKey.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const size = sizeOf(mediaPath);
  mediaIndex[key] = size ? [mediaPath, size.width, size.height] : [mediaPath];
}
writeLines("media.json", mediaIndex);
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
archive.close();
