# Dykkepedia

A map and wiki of Norwegian dive sites, wrecks, dive clubs and dive shops. Next.js 16 (App Router), Turso (libSQL), bun, deployed on Vercel at <https://scuba-smoky.vercel.app>. The repository is `studentenesundervannsklubb/dykkepedia` (public); `kluvin/dykkepedia` is the owner's fork.

Everything readers see is in Norwegian (bokmål). These instructions, the code, commit messages and the notes in `docs/` are in English.

## What the site is

Dykkepedia is the next version of the wiki that was at dykkepedia.com, not a copy or a successor of someone else's site (owner, 2026-12-05). It tells its own history the way the earlier Om page told how Dykkepedia continued DIN. So:

- No page cites dykkepedia.com as the source of its content.
- In text for readers, the earlier wiki is «forrige versjon av Dykkepedia» (or named by year), never «den gamle Dykkepedia» or an outside source.
- Naming dykkepedia.com as the earlier address, in the site's history, is fine.

## Working with the owner

- **Batches.** Ask the owner's questions up front, for a whole batch of work at once; then work through the batch on your own. The batch, its decisions and what "done" means for each item are in `docs/roadmap-2026-12.md`. That file is the task list: tick items off as you finish them, and add work you discover.
- **Keep going.** When a step doesn't need the owner, do it. Put status notes in the same message as your next action. Don't stop to report, offer to continue, or list choices that don't block the work.
- **Stop and ask** only when you can't continue without the owner, or before:
  - deleting data (files, tables, rows, backups);
  - force-pushing, or merging;
  - changing anything outside this repository, other than the deploys and database writes the batch needs;
  - a decision the owner's answers didn't settle that is costly to undo.
- **Review before deploying.** Read your own diff and fix what you would block a merge for. Mark anything you couldn't confirm, and say where you looked.
- **End every run** with three headings: **Blocked on me**, **Changed**, **Found**.

## Branches, checks and commits

- Work on `develop` and push it as you go (owner, 2026-12-05: no feature branch). Ask before merging any other branch into `develop`, a worktree agent's included.
- Checks: `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run content:check` when `content/` changes.
- Commit by explicit path, never `git add -A`. `next-env.d.ts` often shows as modified: leave it out unless the change is meant.
- Never commit a database, an archive or another large file. The history was rewritten on 2026-12-05 to take out the database (Git LFS), the earlier wiki's raw data and personal e-mail addresses. The remote `backup` (`kluvin/scuba`) still has the old history: never push from it to `origin`.
- Text written for the site (labels, hints, notices, tooltips) is listed in `docs/authored-content.md`; keep it current. Page text belongs to its writers and is not listed there.
- The content licence (CC BY-NC-SA 3.0, as on the earlier version) is in `lib/licence.ts`. Reuse it; don't restate it.

## Deploying

- Within an agreed batch, deploy a finished feature once its checks pass (owner's go-ahead of 2026-12-05). Outside a batch, ask first.
- Deploy with `scripts/deploy.sh` only. It uploads a clean copy of the committed `HEAD` as one archive. Plain `vercel deploy` uploads file by file, and the free plan allows 5,000 uploads a day.
- Then smoke-test the live site: the pages and APIs the change touches, at desktop and phone widths. Anyone may read the site, but it can only be edited from Norway (`proxy.ts`, owner 2026-12-06): test saving, comments and votes from Norway.
- When a deploy adds or changes tables, first copy the visitor tables (`revisions`, `votes`, `comments` and the newer ones in `lib/db.ts`) to `data/backups/`.
- Turso is on the free plan (5 GB, overages off). A full copy of the database costs 1.4 GB, so don't make one without asking. Use a read-only token for reading production: `turso db tokens create dykkepedia -r -e 1d`.

## Data

- **Pages.** The imported pages are `content/docs.json` (structured documents, `lib/doc/page-doc.ts`). Edits made on the site are rows of the `revisions` table, laid over those documents when a page is rendered (`lib/content/live.ts`). `content/archive/` holds what else the earlier version had: page histories, older versions, discussions, contributors.
- **Pictures.** The bytes are in the `media_files` table: in production the Turso database `dykkepedia`, locally `data/dykkepedia.sqlite` (not in git). `content/media.json` is the index.
- **What isn't deployed.** `data/` and `scripts/` (`.vercelignore`). Whatever the site reads at run time is in `content/` or the database.
- **The public data dump.** `bun scripts/data/public-dump.ts` (with a read-only token) writes the site's database without anything personal; it is published as the release `data-<date>` of this repository (owner, 2026-12-05). It holds only what the site shows anyone: never visitor ids, feedback, hidden or unsaved items, or the pictures' camera metadata (findings 1 and 11 of `docs/publication-review.md`). Read the script's header before changing what it copies. For running the site with pictures, it is all anyone needs: `gh release download data-2026-12-05 -R studentenesundervannsklubb/dykkepedia`, then `zstd -d dykkepedia-data-2026-12-05.sqlite.zst -o data/dykkepedia.sqlite`.
- **The private archive.** `studentenesundervannsklubb/dykkepedia-arkiv` is for maintainers only. Its releases hold contributor names, IP addresses and camera metadata, so nothing from it goes into this repository or its releases. Outside readers (README, CONTRIBUTING) are told it is available to maintainers on request.
  - `archive-db-<date>`: the archive database as imported, with the original pictures and the earlier wikitext. `gh release download archive-db-2026-12-05 -R studentenesundervannsklubb/dykkepedia-arkiv`, unpack with `zstd -d --long=27`. The tools in `scripts/wiki/` need it.
  - `old-wiki-<date>`: everything the earlier wiki still has (a zip, unpacked into `data/dykkepedia-com/`, which git ignores), with the six metadata files as they last were in git beside it (`dykkepedia-com-metadata-6083776-2026-12-05.tar.zst`). `bun scripts/wiki/fetch.ts` fetches the current state from dykkepedia.com, which is still online.
  - `history-before-noreply-2026-12-05`: a bundle of the code history before the 2026-12-05 rewrite.
- `data/.gitkeep` keeps `data/` in fresh clones: libsql can't create `data/edits.sqlite` without it.

## Notes per feature

Multi-step work gets one short note in `docs/`: the goal, the checks that decide when it is done, dated decisions with their reasons, and discoveries with evidence. Progress lives in commits, not in the note. The `docs/execplan-*.md` files are records of finished work.
