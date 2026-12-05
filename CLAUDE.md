# Dykkepedia

Map and wiki of Norwegian dive sites, wrecks, clubs and shops, continuing the old dykkepedia.com. Next.js 16 (App Router), Turso (libSQL), deployed on Vercel. Everything readers see is in Norwegian (bokmål).

## Working with the owner

- Check in before any step that writes outside the scratchpad (`content/`, the database, git, GitHub, Vercel), unless the owner has already said go for that step. One step at a time; say what the next step is and wait.
- Ask before every deploy. The routine: `vercel deploy --prod --yes` from the working tree; when a deploy adds or changes tables, copy the visitor tables (`revisions`, `votes`, `comments`, and newer ones) to `data/backups/` first. Turso is on the free plan (5 GB, overages off): a full database copy costs 1.4 GB, so don't make one without asking.
- Big features (the visual editor, photo uploads): agree the approach in plan mode before writing code.

## Code and commits

- Checks: `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run content:check` when `content/` changes.
- Commit by explicit path. `data/dykkepedia.sqlite` and `next-env.d.ts` often show as modified; leave them out unless the change is meant.
- Text written for the site (labels, hints, notices) is listed in `docs/authored-content.md`; keep it current. Page text belongs to its writers and is not listed.
- The content licence (CC BY-NC-SA 3.0, as on dykkepedia.com) is in `lib/licence.ts`; reuse it, don't restate it.

## Data

- Imported pages: `content/docs.json` (structured documents, `lib/doc/page-doc.ts`). Edits made on the site: the `revisions` table, laid on top at render time (`lib/content/live.ts`).
- Pictures: bytes in the `media_files` table (local `data/dykkepedia.sqlite`, production Turso `dykkepedia`), index in `content/media.json`.
- `data/` and `scripts/` are not deployed (`.vercelignore`); whatever the site reads at run time lives in `content/` or the database.
- The old wiki is still online at dykkepedia.com. `bun scripts/wiki/fetch.ts` fetches what it has into `data/dykkepedia-com/`; the full archive is a zip on the private GitHub release `old-wiki-<date>` (`gh release download old-wiki-2026-12-05`).

## Notes per feature

Multi-step work gets one short note in `docs/` (goal, checks that decide when it is done, dated decisions with reasons, discoveries with evidence). Progress lives in commits. The older `docs/execplan-*.md` files are records of finished work.
