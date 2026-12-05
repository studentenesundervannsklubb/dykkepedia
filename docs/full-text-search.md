# Full-text search

## Goal

The owner asked (2026-12-05): "Possible to add full text search?" The header search matches page titles (`/api/sok`) and Geonorge's place names (`/api/steder`). This adds a search over the pages' text, edits made on the site included:

- `/sok?q=…` lists the pages that have every word of the query, with a snippet around the first match and the words marked.
- The header search's list ends with a row "Søk etter «…» i all tekst" that opens it.

## Checks

- `bun run typecheck`, `bun run lint`, `bun run test`. `tests/search.test.ts` covers folding (the same as the title search's, and of the same length, over every page in `content/docs.json`), a page's text, the query's words, matching, ranking and the snippet.
- With the dev server, a word added to an imported page in the editor, and a page created at `/ny`, are found at once, without a restart. A word removed in a later version is no longer found.
- `/sok` at 1280 px and 390 px: hits, marks, the empty states, no sideways scrolling, `noindex`.
- The header list, by keyboard:
  - With nothing highlighted, Enter opens the first title or place hit, as before.
  - Arrowing down to the last row and pressing Enter opens `/sok`.
  - When neither search finds anything, Enter opens `/sok`.
  - Enter before the answers are in does nothing, as before.
  - The last row, highlighted before the answers arrive, stays highlighted when rows arrive above it.

## Decisions

- 2026-12-05: **No search engine or database index.** The whole text is about 1.5 M characters. A substring scan over a copy in memory is fast enough (below), sees edits right away, needs no new table or service, and adds no cost on the free plans.
- 2026-12-05: **One index per server instance.**
  - `lib/content/search-index.ts` indexes the imported pages once, like `lib/content/load.ts`.
  - Before each search it reads `max(id)` from `revisions`. Only when that is higher than the last id seen does it read the newest version of each page saved since (`savedPagesSince`) and replace those pages.
  - Versions are never changed or deleted, so a higher id is the only sign of a change.
  - If the database can't be read, the search goes on with what it has and logs the error.
- 2026-12-05: **The same pages as the title search.** It covers places, wrecks, clubs, shops and articles. Discussions and the old front page are left out.
- 2026-12-05: **What counts as text.**
  - The title.
  - The headings written in the text. The fixed section titles («Dykket», «Historie») are left out, since every page of a kind has them.
  - The body: the sections a page of its kind shows, the image caption, the facts' values, parking, notes, gas notes and visiting address for clubs and shops, and footnotes.
  - Link addresses and file names are left out.
- 2026-12-05: **Matching and ranking.**
  - Every word must match, anywhere in a word, so «vrak» finds «skipsvraket», which Norwegian compounds need.
  - Case and accents are folded the way `/api/sok` does it (`fold` in `lib/search.ts`). The folded text keeps the length of the text as written, so a match's position is the same in both and the snippet needs no offset table. Text is put in NFC first: 57 imported pages have decomposed letters.
  - Pages with more of the words in the title come first, then in the headings, then by how often the words appear in the body (at most 20 counted per word).
- 2026-12-05: **Limits.**
  - Words of one letter are dropped. At most 6 words (the longest) and 100 characters are used.
  - 50 hits are shown, with the total. Snippets are made only for the hits shown.
- 2026-12-05: **No API route.** `/sok` calls the search directly. It is rendered per request and not cached, like `/siste-endringer`.
- 2026-12-05: **Enter in the header list.**
  - With no row highlighted, Enter keeps its old meaning (the first title or place hit).
  - It opens `/sok` only once both searches have answered without a hit. Opening `/sok` earlier would take a fast typist to a list instead of the page they named.
  - The highlighted row is kept by key rather than by position. Otherwise the last row, highlighted while the answers are on the way, would turn into a page when they arrive.
  - On the map, where the text also filters the markers, this works the same way. A word with no title or place hit used to leave Enter doing nothing; now Enter leaves the map for `/sok`, which is the only place such a word can be found.
- 2026-12-05: **The last row is not prefetched** (`prefetch={false}`). Its address changes with every key, and every prefetch of `/sok` would run a search on the server. The page rows keep Next's default.

## Measured cost (2026-12-05)

Measured in the Next server (Node, `next dev --webpack`) with `SEARCH_TIMING=1 NODE_OPTIONS=--expose-gc`. This logs the index's size and each search's wall and CPU time.

- **Index:** 1,233 pages, 2.93 M characters (title, headings, the body as written and folded). It added 3.7 MiB of heap and took 34 ms to build, once per instance.
  - Whether `--expose-gc` reached the server process was not confirmed.
  - The strings alone come to 3.45 MiB, counting one byte a character for Latin-1 strings and two for the 231 that are not, as V8 stores them. The two figures agree.
- **One search, warm** (the search function alone, the first call excluded, before the local test page below added a 45th «kompressor»):

  | Query | Hits | Time |
  | --- | --- | --- |
  | «kompressor» | 44 | 0.8 ms |
  | «flaskebank» | 9 | 0.6 ms |
  | «ubåt» | 46 | 0.5 ms |
  | «torsk» | 92 | 1.3 ms |
  | «en» | 1,111 | 1.5 ms |
  | «er» | 1,174 | 1.4 ms |
  | «dykk vrak torsk bunn meter» | 7 | 1.4 ms |

  The first search on a fresh instance took 1 to 3 ms.
- **Whole request:** the database poll is one small query per search. The whole `/sok` request took 45–75 ms in dev mode, mostly React rendering in development. Production rendering, and Next's prefetching in production, were not observed.
- **Monthly cost:** at 5,000 searches a month, the search itself is under 10 s of the 4 hours of Active CPU.

## Discoveries

- Folding «å» to «a», as the title search does, makes a short word like «ål» also find «al» in «alle» and «skal»: 921 of 1,233 pages. Eel pages rank first only if «ål» is in their title. Longer words are hardly affected. Keeping «å» distinct would need its own folding for both searches.
- `tests/wiki-convert.test.ts` fails to load in a fresh install, and `bun run typecheck` reports two errors in `scripts/wiki/`: `katex` and `image-size` are imported there but not in `package.json`. This was so before this change.
