# Bring everything from the old dykkepedia.com across, and keep it in step until the switch

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. It is maintained in accordance with `PLANS.MD` at the repository root.


## Purpose / Big Picture

The site was built from a one-off export of the old wiki at dykkepedia.com, taken around 19 April 2026. That export held only the newest text of each page, and the importer read only that: who wrote what and when, the edit summaries, the discussion pages, user pages, category pages and other namespaces were left behind. The old wiki is also still in use: 56 edits were made there after the export, including two new places (Møllesteinvraket, Vannledningen i Omsundet), 26 new pictures and changes to Kongstind, Radbod, Octopus Dykkerklubb, Veterandykk, Katja and the front page. The owner's words: "we want to forget nothing. edits must also come in."

After this work, a single command fetches everything the old wiki still has (every page in every namespace, every revision with its text, every file's details and any file we do not hold) into a dated archive in the repository, and brings the main-namespace pages that changed there into this site's content. It can be run again until the old wiki is switched off; each run only adds what is new. The archive is what later work builds on: the per-page changelog, the picture pages with uploader and date, and the read-only discussion and user pages.

You can see it working by running the sync twice: the first run reports what it fetched and which pages changed; the second reports nothing new. After the first run, `/wiki/Møllesteinvraket` renders on the local site, and `/wiki/Kongstind` shows the pictures added on the old wiki in June and July 2026.


## Progress

- [x] (2026-12-05 15:19Z) Fetched every revision's metadata, every file's details, the upload log and the list of main pages from the old wiki's API into `data/dykkepedia-com-2026-12-05/` (committed in 61134fe).
- [x] (2026-12-05 15:59Z) Milestone 1: `scripts/wiki/fetch.ts` fetched the text of all 6,508 revisions in every namespace and the 15 files we lacked (53 MB); the whole archive is a zip on the private GitHub release `old-wiki-2026-12-05`.
- [ ] Next, waiting for the owner's go-ahead. Milestone 2: restore the wikitext converter under `scripts/wiki/` and prove it regenerates `content/docs.json`.
- [ ] Milestone 3: bring the changed and new main pages into `content/docs.json`, and the new pictures into the media index and database.
- [ ] Milestone 4: build `content/archive/` for the namespaces the site does not show yet (discussion, user, project, category, file description pages), for the later pages that render them.


## Surprises & Discoveries

- Observation: dykkepedia.no now shows a hosting company's parked-domain page; the wiki runs at dykkepedia.com (MediaWiki 1.39.2), API at `https://dykkepedia.com/mediawiki/api.php`.
- Observation: the old wiki's own history before 2023 was cut to one version per page when it was upgraded in 2023. Every one of its 1,466 main pages has exactly one revision dated before 2023; only edits from 2023 on are complete.
  Evidence: counting pre-2023 revisions per main page in `revisions.json` gives {0: 31, 1: 1435}.
- Observation: revisions imported in that upgrade carry the original user name with a ">" prefix and MediaWiki marks them as anonymous (`anon: true`); they are not anonymous. 242 distinct names, 227 people once the prefix, "Maintenance script", "MediaWiki default", two spam accounts and six IP addresses are taken out.
- Observation: 2,051 of the 2,097 files were re-uploaded by "Maintenance script" in 2023, so the file list no longer says who first uploaded a picture. The first editor of each file's description page does (2,056 of 2,061 files created before 2023).
- Observation: the export held the newest text: for all 60 main pages with more than one revision before the export date, `pages.updated_at` equals the newest such revision's timestamp and the byte sizes match.
- Observation: of the 2,097 files on the old wiki, 15 are not among our stored bytes (compared by SHA-1), all uploaded after the export: pictures for Kongstind, Radbod, Møllesteinvraket and Vannledningen i Omsundet. Every other file, including the 2024–2025 uploads, is already held. The file URLs the API gives are http; https works.
- Observation: `.vercelignore` excludes `data/` and `scripts/` from deploys. Anything the site reads at run time must be in `content/` (or the database).


## Decision Log

- Decision: archive raw, convert separately. The fetch writes what the API returns, unchanged, under `data/dykkepedia-com-<date>/`; conversion to page documents is a separate step that reads the archive.
  Rationale: "forget nothing" is met by the raw archive even where conversion is imperfect, and conversion can be re-run without refetching.
  Date/Author: 2026-12-05 / Claude
- Decision: restore the wikitext converter from git (`47b4830^`) under `scripts/wiki/`, not `lib/`.
  Rationale: the site itself no longer reads wikitext (decided 2026-12-03); the converter is a tool for bringing old content in, and `scripts/` is not deployed.
  Date/Author: 2026-12-05 / Claude
- Decision: a page that has been edited on this site since import is not overwritten by a newer version from the old wiki; the sync reports it for a person to merge.
  Rationale: `content/docs.json` is the baseline under the site's own revisions (`lib/content/live.ts` lays the newest site revision on top), so a baseline change on such a page would be invisible and confusing. In production only `Helleneset` has a site revision (backup of 2026-12-05).
  Date/Author: 2026-12-05 / Claude
- Decision: files are compared by SHA-1 (the API's `sha1` against the stored bytes), not by name or date.
  Rationale: names are normalised differently in places, and a file can be re-uploaded under the same name.
  Date/Author: 2026-12-05 / Claude
- Decision: the raw archive is not kept in git. The loose files (`data/dykkepedia-com/revisions.jsonl`, `files/`) are gitignored; the whole `data/dykkepedia-com/` folder is zipped onto a GitHub release named `old-wiki-<date>` on the private repository (first: `old-wiki-2026-12-05`, 56 MB, SHA-256 108c474d…53e6b1). The small metadata files (`revisions.json`, `pages.json`, `images.json`, `uploadlog.json`, `runs.jsonl`) stay committed.
  Rationale: the archive is a dated snapshot, not code; in Git LFS every re-run would add another copy forever. The owner chose the release asset on my recommendation.
  Date/Author: 2026-12-05 / owner and Claude
- Decision: work on this plan goes one step at a time, with the owner's go-ahead before each step that writes outside the scratchpad (content, database, git, GitHub).
  Rationale: the owner asked to be checked in with before anything is done.
  Date/Author: 2026-12-05 / owner
- Decision: IP addresses in the history are kept in the raw archive but never shown; they appear as "anonym".
  Date/Author: 2026-12-05 / Claude


## Outcomes & Retrospective

(To be written at the end of each milestone.)


## Context and Orientation

The site is a Next.js 16 app (App Router) in this repository. Pages ("places" such as dive sites, wrecks, clubs and shops, and "articles") are stored as structured documents, defined in `lib/doc/page-doc.ts` (type `PageDoc`: a title, a kind, typed `fields` such as position, depth and contacts, and `sections` of blocks). The imported documents live in `content/docs.json`, keyed by slug (the title with spaces as underscores), each `{ updatedAt, doc }`. Edits made on this site are rows in the `revisions` table (`lib/revisions.ts`), laid on top of `docs.json` at render time (`lib/content/live.ts`). `content/media.json` maps a normalised file name (`mediaKey` in `lib/utils.ts`: decoded, without a `Fil:` prefix, underscores as spaces, lower case) to `[path, width, height]`; the bytes are in the `media_files` table of the archive database, served by `app/media/[...path]/route.ts`. Locally the archive database is `data/dykkepedia.sqlite` (Git LFS); in production it is the Turso database `dykkepedia`, which also holds the visitor tables.

Wikitext is MediaWiki's markup. A namespace is MediaWiki's prefix class for titles: 0 main pages, 1 their discussion pages ("Diskusjon:"), 2 user pages ("Bruker:"), 3 user discussion, 4 project pages ("Dykkepedia.com:"), 6 file description pages ("Fil:"), 8 interface messages, 10 templates ("Mal:"), 14 category pages ("Kategori:"), and 12, 13, 15, 102, 112 for help, its discussion, category discussion and two extensions. The old importer (`git show 47b4830^:scripts/import-mediawiki.ts`) stored namespaces 0–11 in `pages` but never 12–15, 102 or 112, and kept only the first `<revision>` of each page.

The conversion pipeline that produced `content/docs.json`, removed in commit 47b4830, was: `scripts/build-content.ts` read `pages` and `media_files` from the archive database and, through `lib/content/build-page.ts`, `lib/content/normalize.ts` and `lib/wikitext/*`, wrote `content/pages.json` (one `EntryDetail` per slug); `scripts/migrate-to-docs.ts` turned those into `content/docs.json` with `docFromDetail` (still in `lib/doc/page-doc.ts`). Since then `content/docs.json` changed once by hand (e158cdd, six lake sites marked as fresh water).

The old wiki's API is `https://dykkepedia.com/mediawiki/api.php` (JSON, `formatversion=2`). Useful queries: `list=allrevisions` (all revisions, metadata), `prop=revisions&revids=…&rvprop=content|…&rvslots=main` (text of up to 50 revisions per request), `list=allimages` (files with `sha1` and `url`), `list=allpages&apnamespace=N`.


## Plan of Work

Milestone 1 extends the fetch (`data/dykkepedia-com-2026-12-05/fetch.py`, to be replaced by `scripts/wiki/fetch.ts`) so that it also writes `revisions-text.jsonl` (one JSON object per revision: `revid`, `pageid`, `ns`, `title`, `timestamp`, `user`, `comment`, `sha1`, `text`) and downloads into `files/` every file whose SHA-1 is not among the stored media. It reads the previous archive first and fetches only revisions and files it does not have. It writes a short `summary.json` (counts, new revisions since the last archive, new files).

Milestone 2 restores `lib/wikitext/*`, `lib/content/build-page.ts`, `lib/content/normalize.ts`, `scripts/build-content.ts` and `scripts/migrate-to-docs.ts` from `47b4830^` under `scripts/wiki/`, adjusts their imports, and runs them against an unchanged copy of `data/dykkepedia.sqlite`. The result must equal `content/docs.json` except for the six lake sites of e158cdd; any other difference is explained here before going on.

Milestone 3 makes a scratch copy of the archive database, writes the newest text of every main page from the archive into its `pages` rows (inserting new pages), adds the new files to `media_files`, runs the converter, and takes from its output only the slugs whose wikitext changed. Slugs with a site revision in production are reported, not changed. New pictures are added to `content/media.json`; their bytes go to the production database only at deploy time, with the owner's go-ahead.

Milestone 4 writes `content/archive/` with the converted text of every page outside the main namespace, keyed by namespace and title, for later pages to render read-only.


## Concrete Steps

To get the archive on a fresh checkout, from the repository root:

    gh release download old-wiki-2026-12-05 --dir /tmp
    unzip -o /tmp/dykkepedia-com-2026-12-05.zip -d data/

To bring it up to date with the old wiki (fetches only what is new):

    bun scripts/wiki/fetch.ts

The first run on 2026-12-05 ended with:

      15 files we do not hold
      + AkterskipX_Kongstind.jpg (3579 KB)
      …
    6508 new revisions, 15 new files

After a run that found something new, zip `data/dykkepedia-com/` and attach it to a new release `old-wiki-<date>`.


## Validation and Acceptance

Milestone 1: running the fetch twice prints, on the second run, "0 new revisions, 0 new files". Milestone 2: the regeneration diff lists only the six lake sites. Milestone 3: `bun run content:check` passes; `/wiki/Møllesteinvraket` and `/wiki/Vannledningen_i_Omsundet` render locally; `/wiki/Kongstind` shows its new pictures. `bun run test`, `bun run typecheck` and `bun run lint` pass.


## Idempotence and Recovery

The fetch only adds files under a dated folder and never changes the archive database. The conversion writes only `content/` and a scratch database copy. Re-running either is safe; `git checkout content/` undoes a conversion.


## Artifacts and Notes

(Evidence goes here as it is produced.)


## Interfaces and Dependencies

No new packages. The scripts run with Bun (`bun scripts/wiki/<name>.ts`), use `bun:sqlite` for the archive database and `fetch` for the API, one request a second with the User-Agent "archive-check/1.0".
