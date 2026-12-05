# Dykkepedia

Map and wiki of Norwegian dive sites, wrecks, clubs and shops, continuing the old dykkepedia.com. Next.js 16 (App Router), Turso (libSQL), deployed on Vercel. Everything readers see is in Norwegian (bokmål).

This site is Dykkepedia: the next version of the wiki at dykkepedia.com, not a copy or a successor of someone else's site (owner, 2026-12-05). It tells its own history the way the old Om page told how Dykkepedia continued DIN. So no page cites dykkepedia.com as a source of its content, and the earlier wiki is «forrige versjon av Dykkepedia» (or by year), never «den gamle Dykkepedia» or an outside source. Naming dykkepedia.com as the earlier address in history is fine.

## Working with the owner

- Ask the owner's questions up front, for a whole batch of work at once; then work through the batch on your own. The agreed batch, its decisions and what "done" means for each item are in `docs/roadmap-2026-12.md`: that file is the task list. Tick items off there as you finish them, and add work you discover.
- When a step doesn't need the owner's input, keep going. Put status notes in the same message as your next action; don't stop to report, offer to continue, or list choices that don't block the work.
- Stop and ask only when you can't continue without the owner, or before anything destructive or outside the batch: deleting data (files, tables, rows, backups), force-pushing, merging, changing anything outside this repository other than the deploys and database writes the batch needs, or a decision the answers did not settle that is costly to undo.
- Before each deploy, review your own diff and fix what you would block a merge for. Mark anything you couldn't confirm, and say where you looked.
- End every run with three headings: **Blocked on me**, **Changed**, **Found**.
- Deploys: within an agreed batch, deploy a finished feature once its checks pass (owner's go-ahead of 2026-12-05). The routine: `scripts/deploy.sh` (deploys a clean copy of the committed HEAD as one archive upload; plain `vercel deploy` uploads file by file and the free plan caps that at 5,000 a day), then smoke-test the live site. When a deploy adds or changes tables, copy the visitor tables (`revisions`, `votes`, `comments`, and newer ones) to `data/backups/` first. Turso is on the free plan (5 GB, overages off): a full database copy costs 1.4 GB, so don't make one without asking.
- Push commits on the working branch as you go; no merges into `develop` without asking.

## Code and commits

- Checks: `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run content:check` when `content/` changes.
- Commit by explicit path. `next-env.d.ts` often shows as modified; leave it out unless the change is meant.
- Text written for the site (labels, hints, notices) is listed in `docs/authored-content.md`; keep it current. Page text belongs to its writers and is not listed.
- The content licence (CC BY-NC-SA 3.0, as on dykkepedia.com) is in `lib/licence.ts`; reuse it, don't restate it.

## Data

- Imported pages: `content/docs.json` (structured documents, `lib/doc/page-doc.ts`). Edits made on the site: the `revisions` table, laid on top at render time (`lib/content/live.ts`).
- The repository is `studentenesundervannsklubb/dykkepedia` (`kluvin/dykkepedia` is a fork). The archive releases, which hold contributor names and IP addresses, are in the private `studentenesundervannsklubb/dykkepedia-arkiv`, for maintainers only; documents for outside readers (README, CONTRIBUTING) say the archive is available to maintainers on request.
- Pictures: bytes in the `media_files` table (production Turso `dykkepedia`; locally `data/dykkepedia.sqlite`, which is not in git: get it from the release `archive-db-<date>` in the archive repository, `gh release download archive-db-2026-12-05 -R studentenesundervannsklubb/dykkepedia-arkiv`, and unpack with `zstd -d --long=27`), index in `content/media.json`. Never commit a database or other large file; history was rewritten on 2026-12-05 to take the database out of Git LFS.
- Public data dump: `bun scripts/data/public-dump.ts` with a read-only Turso token (`turso db tokens create dykkepedia -r -e 1d`), published as the release `data-<date>` of the code repository (owner, 2026-12-05). It holds only what the site shows anyone: never visitor ids, feedback, hidden or unsaved items, or the pictures' camera metadata (findings 1 and 11 of `docs/publication-review.md`). Read the script's header before changing what it copies.
- `data/` and `scripts/` are not deployed (`.vercelignore`); whatever the site reads at run time lives in `content/` or the database.
- The old wiki is still online at dykkepedia.com. `bun scripts/wiki/fetch.ts` fetches what it has into `data/dykkepedia-com/`, which is not in git (personal data; owner, 2026-12-05); the full archive is a zip on the release `old-wiki-<date>` in the archive repository, and the six metadata files as they last were in git are beside it as `dykkepedia-com-metadata-6083776-2026-12-05.tar.zst` (`gh release download old-wiki-2026-12-05 -R studentenesundervannsklubb/dykkepedia-arkiv`). `data/.gitkeep` keeps the folder in fresh clones: libsql can't create `data/edits.sqlite` without it.

## Notes per feature

Multi-step work gets one short note in `docs/` (goal, checks that decide when it is done, dated decisions with reasons, discoveries with evidence). Progress lives in commits. The older `docs/execplan-*.md` files are records of finished work.
