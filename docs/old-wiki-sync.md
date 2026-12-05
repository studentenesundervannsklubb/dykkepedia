# Old wiki sync

## Goal

Forget nothing from dykkepedia.com, and keep in step with it until it is switched off. The site was built from an export of about 19 April 2026 that held only each page's newest text; history, discussion, user, category and other pages were left out, and people kept editing the old wiki afterwards (56 edits by 2026-12-05: two new places, Møllesteinvraket and Vannledningen i Omsundet; 15 new pictures; changes to Kongstind, Radbod, Octopus Dykkerklubb, Veterandykk, Katja and the front page).

## Steps

1. Done (2026-12-05, ddc7bd9). `bun scripts/wiki/fetch.ts` fetches every page in every namespace, every revision with its text, every file's details and the bytes of files we lack, into `data/dykkepedia-com/`. Re-running fetches only what is new. Archive: release `old-wiki-2026-12-05` (56 MB zip, SHA-256 108c474d…53e6b1).
2. Restore the wikitext converter from `47b4830^` under `scripts/wiki/` and prove it regenerates `content/docs.json`.
3. Bring the changed and new main pages into `content/docs.json` and the new pictures into `content/media.json` and the database.
4. Convert the other namespaces (discussion, user, project, category, file description pages) into `content/archive/` for read-only pages.

## Checks

- Step 1: a second fetch reports "0 new revisions, 0 new files".
- Step 2: regenerating from an unchanged copy of `data/dykkepedia.sqlite` gives `content/docs.json` except the six lake sites hand-fixed in e158cdd. Every other difference is explained before going on.
- Step 3: `bun run content:check` passes; `/wiki/Møllesteinvraket` and `/wiki/Vannledningen_i_Omsundet` render; `/wiki/Kongstind` shows its new pictures.

## Decisions

- 2026-12-05. Archive raw, convert separately: the fetch stores what the API returns; conversion reads the archive and can be re-run without refetching.
- 2026-12-05. The converter lives under `scripts/wiki/`, not `lib/`: the site no longer reads wikitext (decided 2026-12-03), and `scripts/` is not deployed.
- 2026-12-05. A page edited on this site since import is not overwritten by a newer old-wiki version; the sync reports it for a person to merge. The site lays its own revisions over `docs.json`, so a baseline change there would be invisible. In production only `Helleneset` has a site revision.
- 2026-12-05. Files are matched by SHA-1, not by name or date.
- 2026-12-05. IP addresses stay in the raw archive but are never shown; such edits show as "anonym".
- 2026-12-05 (owner). The raw archive is not in git: `revisions.jsonl` and `files/` are gitignored, and the whole folder goes as a zip onto a release `old-wiki-<date>`. Git LFS would keep every re-run forever. The small metadata files stay committed.

## Discoveries

- dykkepedia.no is a parked domain now; the wiki runs at dykkepedia.com (MediaWiki 1.39.2), API at `https://dykkepedia.com/mediawiki/api.php`. File URLs come as http; https works.
- The old wiki itself kept only one version per page from before its 2023 upgrade (all 1,466 main pages have exactly one pre-2023 revision). Fuller history exists only in a pre-2023 database backup, if anyone has one.
- Revisions imported in that upgrade carry the original user name with a ">" prefix and are flagged anonymous; they are not. 227 people once the prefix, maintenance accounts, two spam accounts and six IP addresses are taken out.
- 2,051 of 2,097 files were re-uploaded by "Maintenance script" in 2023; the first editor of each file's description page is the original uploader (known for 2,056 of 2,061 pre-2023 files).
- The export held the newest text: for all 60 main pages with several revisions before it, `pages.updated_at` and the byte size match the newest revision.
- 15 of the 2,097 files were not among our stored bytes, all uploaded after the export.
- The licence dykkepedia.com stated (footer, 2021) was CC BY-NC-SA 3.0 "med mindre annet er spesifikt angitt"; the wiki running now states none.

## Reference

The removed pipeline (commit 47b4830): `scripts/build-content.ts` read `pages` and `media_files` from the archive database and, through `lib/content/build-page.ts`, `lib/content/normalize.ts` and `lib/wikitext/*`, wrote `content/pages.json`; `scripts/migrate-to-docs.ts` turned that into `content/docs.json` with `docFromDetail` (still in `lib/doc/page-doc.ts`). Namespaces: 0 main, 1 discussion, 2 user, 3 user discussion, 4 project, 6 file, 8 interface, 10 template, 14 category; the old importer stored 0–11 but never 12–15, 102 or 112.
