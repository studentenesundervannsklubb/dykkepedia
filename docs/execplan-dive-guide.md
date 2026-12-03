# Turn the Dykkepedia archive into a dive guide: Kart, Oversikt, Om

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. This plan follows the repository instructions in `PLANS.MD`.

## Purpose / Big Picture

The archive site rendered MediaWiki text badly and hid the useful facts inside it. After this work a diver can open the map (`/`), filter by their CMAS certification, shore or boat access, county and gas filling, open a site and see: its CMAS level, depth, access, drive time from the nearest town, an estimated walk from the road, live weather and sea forecast, tide curve and times, the last seven days of rain and wind, and 30 days of sea temperature. `/oversikt` lists every site, wreck, club, shop and article, grouped by county or theme. `/om` explains the levels, how the numbers are computed, and the data sources. The original wiki text renders cleanly: headings, lists, tables, images, galleries, footnotes, video embeds and formulas.

Try it: `bun run dev`, open `http://localhost:3000/wiki/Gravdalsneset`, scroll to "Forhold nå" and see the tide curve with a "nå" marker; open `/oversikt?vis=klubber&merke=nitrox` to list nitrox fillers by county.

## Progress

- [x] (2026-12-03 09:00Z) Repaired the interrupted checkout (missing `.git/index`) with `git reset` and a targeted `git checkout HEAD -- <paths>`; created branch `feat/dive-guide` from `develop`.
- [x] (2026-12-03 09:20Z) Replaced the regex wiki renderer with a typed wikitext AST (`lib/wikitext/*`) rendered by React (`components/wiki-content.tsx`). No `dangerouslySetInnerHTML`.
- [x] (2026-12-03 09:40Z) Added `scripts/build-content.ts`, which derives `content/*.json` (entries, articles, pages, redirects, coverage report) from the read-only archive database.
- [x] (2026-12-03 10:00Z) Added `scripts/enrich-content.ts` (Geonorge county and municipality, OSRM drive time from the nearest of 48 towns, road distance) and ran it: county for 1046 of 1054 entries, travel for 782.
- [x] (2026-12-03 10:05Z) Mapped the archive's "Nivå" grades to CMAS (`lib/cmas.ts`) from the archive's own category definitions.
- [x] (2026-12-03 10:10Z) Added live conditions (`lib/conditions.ts`, `/api/conditions/[slug]`) and on-demand drive time from the visitor (`/api/travel`).
- [x] (2026-12-03 10:20Z) Rebuilt the map page (Leaflet, clustering, Kartverket base layers, URL filters). Fixed SSR "window is not defined" by moving shared constants to `components/map/layers.ts`.
- [x] (2026-12-03 10:30Z) Built the detail page (`app/wiki/[slug]`), `/oversikt`, `/om`, footer and 404.
- [x] (2026-12-03 10:45Z) Rendered `<math>` as MathML via KaTeX at content-build time, stored as a whitelisted tree (user's choice). Kept only NDF's contact on `/om` (user's choice).
- [x] (2026-12-03 10:46Z) Lint, typecheck, 23 tests, and `next build` (1238 routes, all wiki pages static) pass. Checked desktop in Chrome and 390 px mobile with headless Chromium.
- [x] (2026-12-03 11:00Z) Second round (user request): the site is now the wiki itself, not a view of an archive. Removed or recorded every piece of authored copy (`docs/authored-content.md`); no UI text refers to an archive or an original site.
- [x] (2026-12-03 11:05Z) Editing: `lib/content/build-page.ts` (one page builder shared by the content build and the edit API), `lib/revisions.ts` (append-only `revisions` table), `lib/content/live.ts` (newest edit laid over the static JSON), `POST /api/pages/[slug]` (preview, save, restore), `/wiki/[slug]/rediger` and `/wiki/[slug]/historikk`.
- [x] (2026-12-03 11:10Z) Replaced Leaflet with MapLibre GL 6: GPU symbol layers for markers and clusters, Kartverket raster bases, sea depth from Kartverket's `dybdedata2` WMS from zoom 12 (soundings from 15), worker served from `/vendor/maplibre-gl-worker.mjs`.
- [x] (2026-12-03 11:15Z) A map beside every place with a position (`components/map/site-map.tsx`), with nearby places and a full-screen planning mode: freehand lines, simplified (RDP) and smoothed (Chaikin), with lengths, colours, undo and clear, stored only in the browser (`lib/drawing.ts`).
- [x] (2026-12-03 11:20Z) Place page reordered: key facts, then Fakta, then conditions, then the description; position, map, photo and contact in a side column. `/om` rewritten as short definitions and the contact email.
- [x] (2026-12-03 11:35Z) Verified in Chrome and headless 390 px. Edit, preview, save, stale-save 409, history and restore were checked on `next start`, where a save revalidates the static page at once. Lint, typecheck, 34 tests and `next build` (1239 routes) pass. The test edits database was deleted afterwards.

## Surprises & Discoveries

- Observation: the wreck infobox field `dybde` is the ship's draught ("Dypgående (m)" in `Mal:Infoboks vrak`), not water depth; the old site showed it as depth.
  Evidence: the template's label table; Bonanza has `dybde = 1,57` and `dykkedybde = 17-22m`.
- Observation: infobox level and level categories disagree on 186 pages, usually because the categories add a higher level.
  Evidence: `content/report.md`. Resolved by showing the union as a range (★–★★) and a note on the page.
- Observation: one recovered coordinate (HMS Glowworm, "Ø63º") landed in Russia.
  Evidence: (64.5, 63). Non-abroad coordinates outside a Norway bounding box are now rejected and listed in the report.
- Observation: importing anything from `components/map/leaflet-map.tsx` into a server-rendered component pulled Leaflet into SSR.
  Evidence: "Switched to client rendering because the server rendering errored: window is not defined".
- Observation: libsql result rows are array-like, so a column aliased `length` is shadowed by the row's own `length` (the column count).
  Evidence: the history page showed "6 tegn" for every version; renamed the alias to `text_length`.
- Observation: MapLibre derives its worker URL from `import.meta.url`, which breaks once Turbopack bundles it.
  Evidence: blank map, worker 404. Fixed by serving the worker from a static route and calling `setWorkerUrl`.
- Observation: MapLibre's `styleimagemissing` event fires after the warning "Image could not be loaded"; `map.setMissingStyleImageResolver` paints marker images synchronously without the warning.
- Observation: Kartverket's depth soundings (`Dybdepunkt`) cover the map in numbers at zoom 12–14; depth bands and contours alone read well there.
- Observation: the site's security headers forbid framing, so iframe-based mobile previews fail; `chrome-headless-shell --window-size=390,…` works for screenshots.

## Decision Log

- Decision: keep `data/dykkepedia.sqlite` immutable and derive committed JSON in `content/`.
  Rationale: the 1.4 GB database is a Git LFS object; diffable JSON makes data fixes reviewable and lets the app run without the database except for `/media`.
  Date/Author: 2026-12-03 / Claude
- Decision (reverses "immutable" for page text): pages are editable by anyone. Edits go to an append-only `revisions` table (`EDITS_DATABASE_URL`, else `TURSO_DATABASE_URL`, else `file:data/edits.sqlite`); the imported `pages.raw_text` stays untouched and counts as the first version. A save must name the version it started from, or it is rejected with 409. Restoring writes a new version. The static JSON stays the build-time baseline; `lib/content/live.ts` lays the newest edit on top and a save revalidates the affected pages.
  Rationale: the user accepted the risk of open editing; append-only history makes every change reversible without a moderation system. Light guards only: same-origin check, size limits, a honeypot field, 20 saves per 10 minutes per IP (in memory).
  Date/Author: 2026-12-03 / user and Claude
- Decision: map drawings are stored only in the visitor's browser (`localStorage`, key `dykkepedia.plan.<slug>`), not shared.
  Rationale: user's choice; collaborative editing may come later.
  Date/Author: 2026-12-03 / user
- Decision: the public contact on `/om` is the email address only.
  Date/Author: 2026-12-03 / user
- Decision: depth is always "grunnest–dypest". A single number is shown with the caption that it is unknown whether it is the shallowest or deepest point, rather than guessing.
  Rationale: the templates define only "Dybdeforhold" (sites) and "Dykkedybde" (wrecks), without saying which end a single value is.
  Date/Author: 2026-12-03 / Claude
- Decision: CMAS mapping comes from the archive's category pages (Nivå 1 = CMAS★/PADI OW, 20 m; Nivå 2 = CMAS★★/PADI AOW, 30 m; Nivå 3 = beyond ★★, no depth; Junior = 12 m); trimix and cave are separate tracks.
  Rationale: the archive defines these itself; NDF names the entry course "CMAS P1".
  Date/Author: 2026-12-03 / Claude
- Decision: every live source is fetched and fails independently, with a reader-facing note; freshwater and altitude sites skip ocean and tide, abroad sites skip tide.
  Rationale: one slow API must not blank the panel.
  Date/Author: 2026-12-03 / Claude
- Decision: drive times are precomputed from the nearest town; "from my position" is computed on request with the position rounded to two decimals in the browser.
  Rationale: privacy and the OSRM demo server's 1 request/second limit.
  Date/Author: 2026-12-03 / Claude
- Decision: walk time is an estimate (straight line to nearest road × 1.3, 50 m/min), shown only for shore dives within 1.5 km.
  Rationale: no footpath routing is available; the page labels it as an estimate.
  Date/Author: 2026-12-03 / Claude
- Decision: formulas render as browser-native MathML produced by KaTeX during the content build, stored as a whitelisted element tree, with a Unicode text fallback.
  Rationale: user chose MathML; KaTeX stays out of the client bundle and no HTML strings reach the page.
  Date/Author: 2026-12-03 / user and Claude
- Decision: tide chart colours #0089a8 (predicted) and #e0692b (observed), checked with the dataviz palette validator (all checks pass, CVD ΔE 16.9).
  Date/Author: 2026-12-03 / Claude

## Outcomes & Retrospective

All three requested pages exist. The wiki formatting is fixed by construction (typed AST). Structured data covers level (86 % parsed), depth, access, wreck facts, gas filling, contacts and opening hours. Tides, weather forecast and history, drive time and walk time are live on every dive site and wreck with a position.

Second round: the site is now the editable wiki. Every place with a position has a map with nearby places and a personal planning mode, the maps render on the GPU, and the authored copy is cut to definitions and recorded in `docs/authored-content.md`.

Released 2026-12-03: `develop` at `a19a453`, deployed to the Vercel project `scuba` (https://scuba-smoky.vercel.app). Before the deploy the production Turso database `dykkepedia` was copied to `dykkepedia-pre-launch-20261203`; the copy, production and the local archive all have 3,866 pages and 2,082 media files (1,421,852,927 bytes). After the deploy every route answered, and the site created the empty `revisions` table in production, so its token can write.

Remaining:
- The rate limit is per server process; on several instances it should move to the database or the edge.
- Collaborative editing (shared drawings, live editing) is possible later.
- Production needs `MET_USER_AGENT` with real contact details (MET terms).
- The public OSRM demo server should be replaced (`ROUTING_URL`) if traffic grows.
- 94 referenced images are missing from the archive.
- Drive times ignore ferries and traffic.

## Context and Orientation

- `data/dykkepedia.sqlite`: the archive (pages, categories, media BLOBs). Read by `scripts/build-content.ts` and by `/media/[...path]` (`lib/media.ts`, Turso in production).
- `content/*.json`: generated. `entries.json` (map and list), `pages.json` (one record per page, AST included), `articles.json`, `redirects.json`, `enrichment.json` (region and travel), `report.md` (coverage).
- `lib/wikitext/`: `scan.ts` (template-aware scanning, entities, TeX to text), `inline.ts`, `parse.ts`, `infobox.ts`, `math.ts` (KaTeX to MathML tree, build-time only), `math-tags.ts` (whitelist shared with the renderer).
- `lib/content/`: `normalize.ts` (coordinates, levels, depth, access, gas, contact, tags), `load.ts` (fs loader used by pages and API routes).
- `lib/conditions.ts`: MET Locationforecast/Oceanforecast, Kartverket tide API, Open-Meteo history.
- `lib/content/build-page.ts`: one page from wikitext to detail, entry and article; used by `scripts/build-content.ts` and by saves.
- `lib/revisions.ts`, `lib/content/live.ts`, `app/api/pages/[slug]/route.ts`, `app/wiki/[slug]/rediger`, `app/wiki/[slug]/historikk`, `components/edit/*`: editing and history.
- `components/map/gl.ts` (MapLibre setup and marker images), `explore-map.tsx` (big map), `site-map.tsx` and `site-map-canvas.tsx` (map on each place, planning mode), `layers.ts` (tiles and colours), `lib/drawing.ts` (stroke simplify, smooth, length).
- Pages: `app/page.tsx` (Kart), `app/oversikt/page.tsx`, `app/om/page.tsx`, `app/wiki/[slug]/page.tsx`.

## Concrete Steps

From the repository root:

    bun install
    bun run content:build      # archive -> content/*.json (about 4 s)
    bun run content:enrich     # Geonorge + OSRM, cached by coordinates; --force to recompute (slow, 1 req/s)
    bun run lint && bun run typecheck && bun run test && bun run build

## Validation and Acceptance

- `bun run test`: 34 tests, including wikitext parsing, normalisation, tide XML parsing, MathML whitelisting and stroke smoothing.
- Editing: open `/wiki/Lysefjord/rediger`, change `| dybde = 75` to `| dybde = 70-75`, check Forhåndsvisning, save; the page shows "70–75 m" and "Grunnest – dypest", Historikk lists the version, and Gjenopprett on "Første versjon" brings back "75 m".
- Planning: on `/wiki/Gravdalsneset`, press Planlegg, drag on the map: a smoothed line with its length appears and survives a reload.
- `bun run build`: 1239 routes, `/wiki/[slug]` statically generated for all 1232 pages; no KaTeX in `.next/static/chunks`.
- Manual: `/wiki/Gravdalsneset` shows the CMAS range ★–★★, "10 min fra Bergen", the tide chart and tables; `/wiki/Bonanza` shows "Dypgående 1,57" under "Om skipet" and "Dybde på vraket 17–22 m"; `/wiki/Kompressibilitetsfaktor` shows a typeset Z = PṼ/RT; `/wiki/Forside` redirects to `/oversikt`; `/wiki/gravdalsneset` redirects to `/wiki/Gravdalsneset`.

## Idempotence and Recovery

Both content scripts overwrite their outputs and can be rerun. The enrichment cache is keyed by coordinates, so changed positions are recomputed and unchanged ones are reused. Neither script writes to the archive database. Saves never change the `pages` table; to undo every edit to a page, restore "Første versjon" in its history.

## Interfaces and Dependencies

- Dependencies: `maplibre-gl` (replaces `leaflet`, `react-leaflet`, `leaflet.markercluster`), `katex` (MathML at build and when a save is built), `image-size` (image dimensions at build).
- Environment: `MET_USER_AGENT`, `ROUTING_URL`, `ROUTING_USER_AGENT`, `CONTENT_USER_AGENT`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, optional `EDITS_DATABASE_URL` and `EDITS_AUTH_TOKEN` (see `.env.example`).
