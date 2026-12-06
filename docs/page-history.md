# Page history: changelog, comparing versions, Siste endringer

Items 6 and 7 of `docs/roadmap-2026-12.md`, and «Siste endringer» (owner, 2026-12-05).

## Goal

Every page shows its changes: the versions saved on this site and those from the previous version of Dykkepedia (the MediaWiki at dykkepedia.com), newest first, with who and when. Any two versions can be compared on the page itself: added text green, removed text red and struck through, changed facts listed in the sidebar and marked where they stand. `/siste-endringer` lists every change on the site.

## Checks that decide when it is done

- A page's changelog lists every old-wiki revision `data/dykkepedia-com/revisions.json` has for it and every row in `revisions`, newest first, each with who and when (Kongstind: 9, one from 2015 and Magto's eight from 2026, the newest of them the imported version).
- Any two versions compare on `/wiki/<slug>/historikk?fra=<a>&til=<b>`; `?til=<b>` alone compares with the version before. Keys: `<id>` (saved here), `import` (the imported version), `w<revid>` (older old-wiki versions).
- `bun scripts/wiki/history.ts` reports `importDiffers` = the six lake sites only: the converter turns each page's imported revision into exactly its document in `content/docs.json`.
- `tests/diff.test.ts`: a version against itself has no marks; kept + added text is the new text and kept + removed text the old; marks never survive `validateDoc`.
- Screenshots at 1280 and 390 px: changelog closed and open, an old-wiki diff, a diff between two site versions, Siste endringer.

## How it works

- `scripts/wiki/history.ts` writes `content/archive/history.json` (every revision of each main page with a document in `docs.json`, and of each discussion page as `Diskusjon:<main slug>`: id, time, person from `personFromWiki`, cleaned summary, size and size change; 230 KB, 48 KB gzipped) and `content/archive/old-versions.json` (the 202 old revisions that are not the imported one, as page documents; 603 KB, 68 KB gzipped). Run it after every sync.
- `scripts/wiki/lib/revision-doc.ts` converts one revision (wikitext → `buildPage` → `docFromDetail`), resolving links and pictures against the archive database plus `content/docs.json`, `redirects.json` and `media.json` (pages and pictures the sync added are only there).
- `lib/doc/diff.ts` compares two documents and returns the newer one with optional `diff` marks (`lib/doc/model.ts`); `buildFromDoc` and the page views render it (`components/wiki-content.tsx`, `entry-view.tsx`, `article-view.tsx`).
- `lib/history.ts` lists a page's versions and loads a version's document; `old-versions.json` is read only on the history page.

## Decisions

- 2026-12-05. Old versions are converted ahead of time into `content/archive/`, not at build or run time: `scripts/` and `data/` are not deployed, and the site no longer reads wikitext. The normal page reads only `history.json` (once per server process), and only queries `revisions` when the page has saved versions.
- 2026-12-05. The old wiki's version that was imported is the site's first version («import»): one row, with the old wiki's author and summary, restorable as before. It is found by time (`docs.json` `updatedAt` equals the revision's timestamp), not by being newest, so a page the sync skipped still lines up.
- 2026-12-05. Older old-wiki versions can be compared, not restored (owner).
- 2026-12-05. Diff marks are optional fields on the stored model (`diff` on inline nodes, blocks, list items, table cells and gallery pictures; `diffText` on headings) rather than new node types: every existing switch stays exhaustive and `validateDoc` rebuilds saved documents from known fields, so marks cannot be stored.
- 2026-12-05. Text is aligned per section: identical blocks first, then the rest paired by kind when at least 40 % of their words are shared; inside a pair, words. A stretch with under a quarter of its words in common shows as replaced; a lone space, punctuation or one short word between two changes joins them. Footnotes are compared by their text. Fact rows that mirror a structured field (dykkedybde, tilgjengelighet, parkering, liv) are listed once.
- 2026-12-05. Size change: wikitext bytes between old-wiki versions (as MediaWiki showed it), characters of the stored document between this site's versions (and from the imported document to the first one saved here). The two are not compared with each other.
- 2026-12-05. A version saved here shows as «anonym»: the site has no accounts. IP addresses become «anonym», in the author and in summaries.
- 2026-12-05 (owner). The earlier wiki is «forrige versjon av Dykkepedia», never an outside source; pages say «Sist oppdatert».
- 2026-12-05 (owner). `/siste-endringer`: every change, this site's and the old wiki's by date, 100 per page, linked from the footer and each changelog, not indexed. Check-ins and comments are not page changes and are left out.

## Discoveries

- `revisions.json` lists a page once per page of the API's answer: Forside appears in four pieces, Kongstind in two. Merge by page id.
- The archive database lacks the pages the sync added (Møllesteinvraket, Vannledningen i Omsundet) and still holds the export's text for the pages it changed; the sync worked on a scratch copy. Converting from it alone would miss those links.
- 67 of 1,234 imported pages have more than one old-wiki revision (Forside 29, Texacobrygga 16, Askøy Sportsdykkerklubb 14, Møllesteinvraket 13, Blomster tabell 13); all 68 discussion pages have one each.
- Blomster tabell and Vrak tabell were DynamicPageList pages, rendered empty; since 2026-12-06 they are not imported (docs/wiki-coverage.md), so their histories are no longer shown.
- Several old summaries are MediaWiki's automatic «Ny side: …» with the first 200 characters of wikitext; those quoting templates or pictures now read «Ny side».
