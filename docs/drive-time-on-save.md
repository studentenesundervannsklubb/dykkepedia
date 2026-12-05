# Drive time and walk for places saved on the site

## Goal

Roadmap item 14 (owner asked 2026-12-03; answered 2026-12-05: compute on save). A place created at `/ny`, or moved in the editor, shows its county, drive time from the nearest town and walk from the road on its page, in `/oversikt` and on the map card, like the imported places, whose facts come from `bun run content:enrich` (`content/enrichment.json`).

## Checks

- `bun run typecheck`, `bun run lint`, `bun run test` (`tests/place-facts.test.ts`: nearest towns, the 3 km rule, reading an OSRM table answer, failures and the save hook, with answers recorded from OSRM and Geonorge in `tests/fixtures/`; no network).
- `bun run content:enrich` leaves `content/enrichment.json` byte-identical, also when entries are recomputed (remove some lines, run it, `git diff --exit-code content/enrichment.json`).
- In a browser at 1280 px and 390 px: a shore place created at `/ny` near Bergen and an imported place moved in the editor show Kjøretid and Gange on the page, the drive and walk in `/oversikt` and on the map card (`/?sted=`). With the routing server refused or hanging, saving still works (within about 5 s) and shows Kjøretid «Ukjent»; the next save fills it in.

## Decisions

- 2026-12-05. The pure parts of the enrich script (nearest towns, the 3 km rule, reading the table answer, the Geonorge county) moved to `lib/place-facts.ts`, which the script and the save path share; `lib/region.ts` went into it. The script keeps its batching (one town to 90 sites a request) and its retries.
- 2026-12-05. The facts are stored with the version's map entry (`entry_json`: `region`, `travel`, and `travelChecked`), filled in by `withPlaceFacts` as `prepare` in `saveRevision`. Not in the document or `detail_json`, so diffs, restores and `content:check` are unaffected, and no table changes. The page, `/oversikt` and the map all read the entry already (`enrichEntry` keeps a stored entry whose position `enrichment.json` does not cover).
- 2026-12-05. Only a position that `enrichment.json` does not cover is looked up; for a covered one the build's facts win at render time anyway. An unchanged position keeps the previous version's facts without a request.
- 2026-12-05. One OSRM table request per save, with the two nearest towns as sources and the site as the destination; the faster drive is kept (the nearer town on a tie). It gives the same numbers as the build (checked for Alverstraumen and Arisan).
- 2026-12-05. Each service gets 4 seconds, both at once. A failure or timeout saves the version without that fact and logs it (`Drive time lookup failed for …`). `travelChecked` says the lookup was made, so a null drive time means none (boat-only, no road within 3 km) rather than a failure; without it the next save looks again. Rows saved before this have no `travelChecked` and are looked up on their next save.
- 2026-12-05. At most one routing request a second per server instance (the demo server's limit): a second save within 1.1 s skips the lookup rather than wait, and the next save tries again.
- 2026-12-05. No retry on view. Pages are rendered once and kept until a save revalidates them; `revalidatePath` cannot run during a render, and writing a version on view would show in the history and give someone editing a conflict. Retrying on the next save covers it.

## Discoveries

- The cached `content:enrich` run makes no requests, so it proves nothing about the shared code on its own. With four entries (Alverstraumen, Arisan, Angeltveit, Bandak) removed from the cache it made 4 Geonorge and 7 OSRM requests and wrote the same file byte for byte.
- An imported place edited without moving keeps the build's drive time; nothing is looked up (its stored entry has none).
- If the old wiki sync moves an imported page and `content:enrich` is rerun, a version saved here at the old position is no longer covered by `enrichment.json` and shows no drive time until it is saved again.
- `next dev --turbopack` in an agent's worktree (inside the main checkout) picks the main checkout as its root and fails on `next/font`; `next dev --webpack -p 3337` works.
