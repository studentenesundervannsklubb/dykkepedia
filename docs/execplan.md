# Reimplement Dykkepedia as a Mobile Map-First Archive

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. This plan follows the repository instructions in `PLANS.MD`.

## Purpose / Big Picture

This work replaces the existing MediaWiki presentation of Dykkepedia with a mobile-first read-only website for finding scuba diving places in Norway. A visitor should be able to open the front page, use the map as the primary interface, allow or deny location access, select nearby dive sites, and open preserved `/wiki/...` pages with structured facts, article content, images, and weather where coordinates exist. Admin views, edit mode, and MediaWiki-compatible editing are not part of this plan.

## Progress

- [x] (2026-05-25 00:00Z) Read `PLANS.MD`, inspected `wiki-pages.xml`, verified the MediaWiki namespaces and infobox families, and confirmed the image tarball expanded into hashed MediaWiki upload directories under `images/`.
- [x] (2026-05-25 00:00Z) Chose Bun for package management and scripts at the user's request.
- [x] (2026-05-25 00:00Z) Created the Next.js, Tailwind, shadcn-compatible, SQLite import, media-serving, and mobile UI scaffold.
- [x] (2026-05-25 12:00Z) Installed dependencies with Bun and generated `data/dykkepedia.sqlite` from `wiki-pages.xml`.
- [x] (2026-05-25 12:10Z) Ran tests, typecheck, lint, production build, started the app, and verified the map plus sample wiki pages over HTTP and Playwright screenshots.
- [x] (2026-05-25 12:15Z) Committed the first coherent milestone as `5f5c9ac feat: scaffold dykkepedia archive app`.
- [x] (2026-05-25 12:30Z) Added gas filling, level, old legend category filters, map clustering, marker category icons, map-position persistence, and improved internal category link normalization.
- [ ] Commit the map-filter and clustering follow-up.

## Surprises & Discoveries

- Observation: A shallow scan of `images/` looked empty, but the real MediaWiki uploads are nested under hexadecimal hash directories.
  Evidence: `find images -path 'images/thumb' -prune ... -type f` reported about 2,082 original media files, while `images/thumb` contains about 13,791 generated thumbnails.

- Observation: Bun cannot load `better-sqlite3`, while Next.js build workers run under Node and cannot load `bun:sqlite`.
  Evidence: `bun run import:wiki` failed with `'better-sqlite3' is not yet supported in Bun`; `next build` failed with `Cannot find module 'bun:sqlite'` when the app runtime imported Bun SQLite.

- Observation: Coordinate parsing must preserve comma separators between latitude and longitude.
  Evidence: the first import produced null coordinates for `Gravdalsneset`, `Anglevik`, and `SUB-BSI`; after fixing parsing, the regenerated database had 865 coordinate-bearing pages and those three sample pages had valid latitude and longitude.

- Observation: The old legend categories are present in the dump as categories, not only page kinds.
  Evidence: category counts include `Blomster` 349, `Vrak` 400, `Dykkeklubber` 141, `Dykkebutikker` 48, `Gassfylling` 144, `Overnatting` 30, `Båtrampe` 25, and `Grottedykking` 2.

- Observation: Some internal links point to targets that are not actual imported pages.
  Evidence: a raw-link audit found 3,866 imported pages and 407 unique missing internal targets; the largest is `skovheim.org`, linked internally by 284 pages, followed by category casing/alias variants and template/property pseudo-links.

## Decision Log

- Decision: Keep `images/` and `wiki-pages.xml` out of git and treat them as local import/runtime source data.
  Rationale: The image tree is about 2.3 GB and should not be added accidentally to a first code commit. The generated SQLite database can be recreated with `bun run import:wiki`.
  Date/Author: 2026-05-25 / Codex

- Decision: Preserve `/wiki/[slug]` as the first route surface.
  Rationale: The existing examples and search result URLs already use `/wiki/...`, so preserving that route reduces migration risk.
  Date/Author: 2026-05-25 / Codex

- Decision: Use Leaflet only in client components.
  Rationale: Leaflet depends on browser globals and would break Next.js server rendering if imported directly by server components.
  Date/Author: 2026-05-25 / Codex

- Decision: Use Bun's built-in SQLite in the import script and `better-sqlite3` in the Next.js runtime.
  Rationale: This preserves Bun as the package/script runner while keeping the Next.js app compatible with Node-based build and server execution.
  Date/Author: 2026-05-25 / Codex

- Decision: Use local CSS-based Leaflet markers instead of Leaflet's default marker image URLs.
  Rationale: The app should not depend on unpkg-hosted marker images to render the primary map UI.
  Date/Author: 2026-05-25 / Codex

- Decision: Use `leaflet.markercluster` for grouped map markers.
  Rationale: The map has 865 positioned entries, and clustering keeps the mobile map readable without inventing custom map aggregation behavior.
  Date/Author: 2026-05-25 / Codex

## Outcomes & Retrospective

The first milestone now produces a working read-only archive application. The importer indexed 2,079 original media filenames after case-insensitive normalization, imported 3,866 pages, classified 392 dive sites, 470 wrecks, 145 clubs, 53 shops, and found 865 coordinate-bearing pages. `bun test`, `bun run typecheck`, `bun run lint`, and `bun run build` pass. HTTP checks returned 200 for `/`, `/wiki/Gravdalsneset`, `/wiki/Anglevik`, and `/wiki/SUB-BSI`. Playwright mobile screenshots confirmed that the map and the Gravdalsneset page render. The map now clusters dense marker regions, exposes the legacy category filters with modern icons, supports gas-filling and level filters, and remembers the last map center/zoom in browser local storage.

## Context and Orientation

The repository starts with `wiki-pages.xml`, a MediaWiki XML export of pages; `images/`, a MediaWiki upload directory containing original files under `images/[0-f]/[00-ff]/filename` plus generated thumbnails under `images/thumb`; `logo.png`; and `PLANS.MD`, which defines how living execution plans must be maintained. A MediaWiki infobox is a template at the top of a page, such as `{{Infoboks dykkested ...}}`, whose pipe-delimited fields contain structured facts. The importer stores both raw wikitext and parsed render data so the first delivery can preserve content while allowing later parser improvements.

## Plan of Work

The implementation creates a Bun-managed Next.js App Router project. The import script in `scripts/import-mediawiki.ts` reads the XML dump, extracts pages and common wikitext structures, indexes local media files by filename, and writes `data/dykkepedia.sqlite`. The app reads that SQLite database through `lib/db.ts`, serves media safely through `/media/...`, renders the front page as a mobile map UI, and renders individual pages at `/wiki/[slug]`.

The first delivery must not include edit mode, admin views, or in-app copy that announces unfinished work. Each iteration should behave like a delivery.

## Concrete Steps

From `/Users/kluvin/dev/kluvin/scuba`, run:

    bun install
    bun run import:wiki
    bun run test
    bun run typecheck
    bun run build
    bun run dev

After `bun run dev`, open `http://localhost:3000/` for the map and the sample pages `http://localhost:3000/wiki/Gravdalsneset`, `http://localhost:3000/wiki/Am-Mer-Mar`, `http://localhost:3000/wiki/Anglevik`, and `http://localhost:3000/wiki/SUB-BSI`.

## Validation and Acceptance

The import is accepted when `data/dykkepedia.sqlite` exists, the importer reports page and media counts, and SQL queries can return coordinate-bearing dive sites, wrecks, clubs, and shops. The app is accepted when the front page loads a mobile-first map, marker selection opens a compact detail surface, geolocation denial still leaves the map usable, and each sample wiki URL renders a title, structured facts, article content, resolved images when available, and weather for pages with coordinates.

## Idempotence and Recovery

The import step is idempotent: it deletes and recreates `data/dykkepedia.sqlite`. If dependencies or builds fail, rerun the failing Bun command after fixing the reported issue. Because raw source data is ignored by git, avoid `git add -A` unless checking the staged list first.

## Artifacts and Notes

The import source data is intentionally local and untracked:

    wiki-pages.xml
    images/

The generated database is also untracked:

    data/dykkepedia.sqlite

## Interfaces and Dependencies

Use Bun as the package manager and script runner. Use Next.js App Router, TypeScript, Tailwind, shadcn-compatible UI primitives, Leaflet for maps, SQLite for imported content, and MET Norway Locationforecast for weather. The weather route must identify the application with a `User-Agent`.

Revision note: Initial implementation plan committed into the repo so future agents can restart from this file and the working tree alone.
