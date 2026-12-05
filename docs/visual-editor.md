# Editing on the page itself

Roadmap item 9 (`docs/roadmap-2026-12.md`). The owner's decision of 2026-12-03: "edit on the page itself".

## Goal

Rediger shows the page in its own layout, and everything is edited where it stands: the text of each section under its heading, the key facts in their cells, the warning inside its callout, the tags as chips, the position, picture and contact in the side column, and the fact rows in their tables. This replaces the separate facts form and the preview. Every kind of page: places (dive site, wreck, club, shop), articles and discussions (text only). What stays: the page document (`lib/doc/page-doc.ts`), the check before saving (`lib/doc/validate.ts`), the save API (append-only versions, 409 on a stale parent), the round-trip check, the section editors (Tiptap) with footnotes, tables, galleries and formulas, the position map, «Hva endret du?», the honeypot and the guards.

## Checks

- `bun run typecheck`, `bun run lint`, `bun run test` (`tests/edit-state.test.ts`: fact row ids are stable and unique, and the round trip is unchanged), `bun run content:check` (1287 pages, 0 differences through the save check).
- In a browser (2026-12-05, Chromium via Playwright, dev server, `data/edits.sqlite`):
  - Untouched, Lagre stays off on Kongstind, ABC-utstyr, Bergen dykkeklubb and Diskusjon:Afrika at 1280 and 390 px. The real editors (not only the pure round trip) give back the page they were given.
  - Kongstind (wreck, 1280): text added in «Dykket», Dybde changed to 36–45 m in its panel, a new row «Sikt» in Annet, saved with a summary; after reload all three show, and Historikk has the entry.
  - Bergen dykkeklubb (club, 390): text in «Om klubben», Telefon, Trimix ticked; saved, shown after reload, in Historikk.
  - ABC-utstyr (article, 1280) and Diskusjon:Afrika (discussion, 390): text added, saved, shown after reload, in Historikk.
  - Two tabs open on the same version: the second save gets "Siden er endret etter at du begynte å redigere." and stays in the editor, also when the dev server refreshes the page data in that tab.
  - A link clicked with unsaved changes asks "Endringene dine er ikke lagret. Vil du forlate siden likevel?"; dismissing stays.
  - A new dive site from `/ny` (390): name and position, then the page layout; text written, «Lag siden», the page exists.
  - Screenshots in the scratchpad, `shots/agent-i/` (`edit2-*` untouched editors, `flow-*` the edits above, `new-*` a new page).

## Decisions

- 2026-12-05. Rediger stays its own route, `/wiki/<side>/rediger`, showing the page's layout in edit mode, rather than switching the page itself into edit mode. Page views are static and cached, and the editor needs the newest version, its id and every page's title for links; the existing links and the history's restore point there too. Readers never load the editor.
- 2026-12-05. The layouts are shared, not copied: `components/detail/entry-layout.tsx` and `article-layout.tsx` hold the page frame (title, breadcrumbs, the two columns), the key-fact cells, the warnings and the fact groups. The reading views and the editor fill the same slots, so a change to the page's layout changes both. These modules stay free of editor code and of server-only imports.
- 2026-12-05. Level, depth and access open a panel under their row (full width, on a phone too) instead of editing inside the cell: their choices (seven level chips, two numbers and a box, two boxes) do not fit a cell 170 px wide. Parking and «Merknader» are edited in place as formatted text. Drive time and walk are not typed: they are worked out from the position on save, and say so when the position has moved.
- 2026-12-05. Fact rows keep their place: a row stays in its table while edited, and a row added under a table gets that table's usual names offered (`datalist`); it goes where its name belongs when saved. Rows have ids that do not change when others are added or removed (`k:<key>`, `n:<uuid>`), so each row's editor keeps its text.
- 2026-12-05. On a phone the page's order is kept: key facts, then the map, picture and contact, then the text and the fact tables, as the page itself shows them at 390 px.
- 2026-12-05. The edit bar sits under the site header and stays there: «Redigerer», Avbryt, Lagre, and the formatting tools for the text being written in (on a phone only while writing). Lagre opens «Hva endret du?» with the licence line; ⌘S / Ctrl+S opens it too. Lagre is off until something changed: any edit lights it at once, and a comparison of the whole document when typing pauses turns it off again if the page is back as it was.
- 2026-12-05. Leaving with unsaved changes asks first: closing or reloading the tab (the browser's own question), and a click on a link on the page. The browser's back button is not caught.
- 2026-12-05. The document and version being edited are kept from when editing started. The dev server refreshed the page data in an open editor after another tab saved, which would have sent the newer version's id with the older text, overwriting instead of getting the 409.
- 2026-12-05. Facts the page does not show keep their stored values: the typed wreck facts, hidden fact rows, an article's fact rows and notes. `json` falls back to the value the page was opened with (`lib/doc/edit-state.ts`).
- 2026-12-05. No preview: the page being edited is the preview. The API's preview branch is kept but not used by the editor.

## Discoveries

- 2026-12-05. Tailwind's `prose` does not apply again inside `not-prose`, so the section headings in the editor are styled like the page's `SectionHeading` explicitly.
- 2026-12-05. A placeholder drawn with `float` and `height: 0` spilled out of its box when it wrapped (narrow fact cells, phones); drawn after the empty line and pulled up by one line, the box grows with it.
- 2026-12-05. A Playwright run with a second tab open saw no question from the leave guard; with one tab it asks. Most likely Chrome holds back `confirm()` in a tab that is not in front (not confirmed further).
