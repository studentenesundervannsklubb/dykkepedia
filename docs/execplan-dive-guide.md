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

## Surprises & Discoveries

- Observation: the wreck infobox field `dybde` is the ship's draught ("Dypgående (m)" in `Mal:Infoboks vrak`), not water depth; the old site showed it as depth.
  Evidence: the template's label table; Bonanza has `dybde = 1,57` and `dykkedybde = 17-22m`.
- Observation: infobox level and level categories disagree on 186 pages, usually because the categories add a higher level.
  Evidence: `content/report.md`. Resolved by showing the union as a range (★–★★) and a note on the page.
- Observation: one recovered coordinate (HMS Glowworm, "Ø63º") landed in Russia.
  Evidence: (64.5, 63). Non-abroad coordinates outside a Norway bounding box are now rejected and listed in the report.
- Observation: importing anything from `components/map/leaflet-map.tsx` into a server-rendered component pulled Leaflet into SSR.
  Evidence: "Switched to client rendering because the server rendering errored: window is not defined".
- Observation: the site's security headers forbid framing, so iframe-based mobile previews fail; `chrome-headless-shell --window-size=390,…` works for screenshots.

## Decision Log

- Decision: keep `data/dykkepedia.sqlite` immutable and derive committed JSON in `content/`.
  Rationale: the 1.4 GB database is a Git LFS object; diffable JSON makes data fixes reviewable and lets the app run without the database except for `/media`.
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

Remaining:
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
- Pages: `app/page.tsx` (Kart), `app/oversikt/page.tsx`, `app/om/page.tsx`, `app/wiki/[slug]/page.tsx`.

## Concrete Steps

From the repository root:

    bun install
    bun run content:build      # archive -> content/*.json (about 4 s)
    bun run content:enrich     # Geonorge + OSRM, cached by coordinates; --force to recompute (slow, 1 req/s)
    bun run lint && bun run typecheck && bun run test && bun run build

## Validation and Acceptance

- `bun run test`: 23 tests, including wikitext parsing, normalisation, tide XML parsing and MathML whitelisting.
- `bun run build`: 1238 routes, `/wiki/[slug]` statically generated for all 1232 pages; no KaTeX in `.next/static/chunks`.
- Manual: `/wiki/Gravdalsneset` shows the CMAS range ★–★★, "10 min fra Bergen", the tide chart and tables; `/wiki/Bonanza` shows "Dypgående 1,57" under "Om skipet" and "Dybde på vraket 17–22 m"; `/wiki/Kompressibilitetsfaktor` shows a typeset Z = PṼ/RT; `/wiki/Forside` redirects to `/oversikt`; `/wiki/gravdalsneset` redirects to `/wiki/Gravdalsneset`.

## Idempotence and Recovery

Both content scripts overwrite their outputs and can be rerun. The enrichment cache is keyed by coordinates, so changed positions are recomputed and unchanged ones are reused. Neither script writes to the archive database.

## Interfaces and Dependencies

- New dev dependencies: `image-size` (image dimensions at build), `katex` (MathML at build).
- Environment: `MET_USER_AGENT`, `ROUTING_URL`, `ROUTING_USER_AGENT`, `CONTENT_USER_AGENT`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (see `.env.example`).
