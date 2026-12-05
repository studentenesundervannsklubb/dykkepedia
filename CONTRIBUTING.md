# Contributing to Dykkepedia

Thank you for helping. Dykkepedia is a Norwegian site: everything readers see
is in Norwegian (bokmål). Code, comments, commit messages and the documents in
this repository are in English.

## Pages are edited on the site

To correct or add a dive site, wreck, club or shop, edit it on the site
itself: anyone can, and every version is kept. Pull requests are for the code.
`content/docs.json` is the imported starting point; edits made on the site are
stored in the database, not in git.

## Getting started

See [README.md](README.md) for running the site locally. No secrets are
needed. The pictures are in the public data dump (README.md, "Data"). The
archive database as imported, and the raw archive of the earlier version of
Dykkepedia (with its metadata, `data/dykkepedia-com/`, which git ignores), are
not public; maintainers can share what a change needs on request. Maintainers with access to the archive repository get it with
`gh release download old-wiki-2026-12-05 -R studentenesundervannsklubb/dykkepedia-arkiv`.

## Branches and pull requests

- Branch from `develop` and open your pull request against it. Keep one
  feature or fix per branch.
- Maintainers review and merge. Don't force-push a branch others are working
  on.

## Checks

Run these before you open a pull request; they must pass:

```sh
bun run typecheck
bun run lint
bun run test
bun run content:check   # when you change content/ or the document model (lib/doc/)
```

Tests live in `tests/` (Vitest).

## Commits

- Small commits, each about one thing. Stage files by explicit path
  (`git add path/to/file`), not `git add -A`. Leave `next-env.d.ts` out unless
  you mean to change it.
- Subject: a lower-case type, a colon, and what the change does in plain
  words, as in the history: `feat:`, `fix:`, `docs:`, `refactor:`, `style:`,
  `perf:`, `test:`, `chore:`. For example
  `fix: the feedback button steps aside on phones while a place card is open`.
  Use the body to say why, when that isn't obvious.

## Text on the site

- Write it in Norwegian bokmål.
- Every text written for the site (labels, hints, notices, error messages) is
  listed in [`docs/authored-content.md`](docs/authored-content.md). Add or
  update its entry in the same pull request. Text on the wiki's pages belongs
  to its writers and is not listed.
- This site is Dykkepedia, the next version of it. The earlier wiki is
  «forrige versjon av Dykkepedia» (or named by year), never «den gamle
  Dykkepedia» or an outside source.
- The content licence lives in `lib/licence.ts`. Use it; don't write it out
  again elsewhere.

## Larger changes

A change that takes several steps gets one short note in `docs/`: the goal,
the checks that decide when it is done, dated decisions with their reasons,
and what you found, with evidence. The commits record the progress. The
`docs/execplan-*.md` files are records of finished work.

## Data and privacy

- Never commit a database, an `.env` file, or a large file. Pictures belong in
  the database, not in git.
- Don't add personal data to the repository: no IP addresses (the site never
  shows them), and no visitor data from the database. If you find personal
  data here that shouldn't be public, report it privately as described in
  [SECURITY.md](SECURITY.md).
- `data/` and `scripts/` are not deployed; whatever the site reads while it
  runs lives in `content/` or the database.

## Licence of contributions

By contributing, you agree that your code is licensed under the
[GNU Affero General Public License v3.0 only](LICENSE), and any text or
pictures under CC BY-NC-SA 3.0, as described in [NOTICE.md](NOTICE.md).
