# Structured pages, a guided editor, new places, votes and comments

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. It is maintained in accordance with `PLANS.MD` at the repository root.

## Purpose / Big Picture

Dykkepedia pages are today written and stored as MediaWiki wikitext, a markup language that visitors edit in a bare text box. After this change there is no wikitext anywhere in the site. Every page is a structured document: typed facts (level, depth, access, position, contact, gas, wreck data and so on) plus text sections. Every place of the same kind has the same sections in the same order. A visitor edits facts in a form and text in a rich-text editor (Tiptap) whose section headings are fixed, so every dive site ends up with the same shape. Visitors can also add a new place, vote a place up or down, and comment on it.

How to see it working: run `bun run dev`, open `/wiki/Gravdalsneset/rediger`, change the depth and a sentence under "Dykket", save, and see both on `/wiki/Gravdalsneset`. Open `/ny`, add a dive site by clicking the map, save, and find it on the map and in Oversikt. On any place page, press the thumbs-up and write a comment; both remain after a reload.

## Progress

- [x] (2026-12-03 17:30Z) Round one (OpenStreetMap default, Om copy, one-click places) committed on branch `feat/structured-editing`.
- [x] (2026-12-03 17:30Z) Milestone 1: the page document model (`lib/doc/`), `content/docs.json` for all 1,232 pages, the site loading from it, and the round-trip gate (`bun run content:check`: 0 pages with differences).
- [x] (2026-12-03 18:00Z) Milestone 2: the Tiptap editor for existing pages (facts form, one editor per section, toolbar with links, sources and videos), the save check (`lib/doc/validate.ts`), preview, history and restore. The gate also saves every page unchanged through the save check, through the editor's own form code, and through copy and paste: 0 differences.
- [x] (2026-12-03 18:20Z) Owner requests during Milestone 2, committed separately: Norway-only access (`proxy.ts`), OpenStreetMap as the only map with depth always on, longer caching of weather and tide data, map search that jumps to places and place names.
- [x] (2026-12-03 18:05Z) Milestone 3: new pages (`/ny`, "Legg til" in the header): kind, name and position with checks for taken and similar names and places within 500 m, then the same editor; the first save creates the page (`POST /api/pages`), with the county from Geonorge. Verified on a production build: a name visited before it existed (404) shows after creation, and it is listed on Kart and Oversikt.
- [x] (2026-12-03 18:20Z) Milestone 4: thumbs up and down on places (one vote per browser, changeable), comments (the writer can delete their own), "Mest anbefalt" sort and counts in Oversikt, and `/moderering` for hiding comments behind `MODERATION_TOKEN`. Verified on a production build, including that place pages are still served from the cache.
- [x] (2026-12-03 18:35Z) Removed the wikitext parser (`lib/wikitext/`), `lib/content/build-page.ts` and `normalize.ts`, the import, build and migration scripts and their tests, `content/pages.json`, `entries.json`, `articles.json` and `report.md`, and the `katex` and `image-size` packages. `content/docs.json` is now the source for imported pages; `content:enrich` reads it (its output was byte-identical). The content check's first gate now starts from the stored documents: the rendered page must be the same after a pass through the editor. It found one real bug, fixed: `inlineText` trimmed the inside of bold and linked text, so "på **hjemmesiden**" lost its space in the list excerpt.

## Surprises & Discoveries

- Observation: the old "Kart" and "Været" sections are not empty after parsing; they often hold notes such as "OBS: Posisjonen er Årdalsvatnet, ikke vraket."
  Evidence: of 115 "Kart" sections, 99 contain paragraphs. So no section is dropped unless it is empty or holds only the footnote list.
- Observation: links inside fields are rare except in footnotes.
  Evidence: footnotes with links on 308 pages, fact values on 36, captions on 10, notes on 5, parking on 4. Every inline field therefore keeps its links (it is edited with the same inline editor as the body).
- Observation: the local edits database `data/edits.sqlite` has no revisions, and production had an empty `revisions` table at release.
- Observation: 350 footnotes exist but only 44 markers refer to them; the rest sat in headings ("Historie <ref>orginalt fra skovheim.org</ref>"), where the import kept the note and dropped the marker. A first gate that compared only referenced footnotes passed while ~300 would have been lost.
  Evidence: `references blocks 313 items 350`, 44 `{"t":"ref"}` nodes in `content/pages.json`. Unreferenced notes now become a bulleted source list under "Lenker og kilder"; the gate checks all of them ("304 unreferenced footnotes moved to source lists").
- Observation: the gate catches losses. Dropping the last block of pages whose title starts with A, flipping list types on B and dropping the notes field on C gave "90 with differences".
- Observation: building every page from documents at server start takes about 40 ms.
- Observation: the save check, written after the first gate, refused or changed 206 untouched pages: old values break today's rules (a 61-character phone field, an access note over 200 characters, an empty contact object, a level marked as conflicting).
  Evidence: second gate pass "1026 pages saved unchanged". Fixed by letting every value that is unchanged from the version being edited pass as it is; now 1232.
- Observation: copy, cut, paste and dragging between section editors go through HTML, and the custom attributes (link kind, footnote text, formulas, locked blocks) were not written to HTML. Footnotes also came back as plain superscript because the superscript mark claimed `<sup>` first.
  Evidence: the HTML round trip in the gate failed on 92 pages, then 26, then 4 (line breaks inside text, which render as spaces). All attributes are now `data-*`, the footnote rule has priority, and text line breaks load as spaces.
- Observation: the typed wreck facts (`fields.wreck`) are never displayed; the page's "Skipet" table is built from the fact rows. The form therefore edits the fact rows and leaves `wreck` as stored.
- Observation: Chrome applies `stale-while-revalidate` to its own cache too, so the vote counts for the lists showed the old order for minutes after a vote. `/api/stemmer` now tells browsers not to keep it and leaves the one-minute cache to the CDN (`CDN-Cache-Control`).
- Observation: SQLite's `lower()` only folds A–Z, so a created page named "Øvre …" would not be found by its lower-cased key. `createdSlug` now compares names in JavaScript.
- Observation: the SQLITE_BUSY seen in the first build came from nine prerender workers each creating tables in `data/edits.sqlite`, not from another server. `lib/db.ts` now reads the schema first and waits on a busy file; the build passes.

## Decision Log

- Decision: drop wikitext completely; the structured document is the only stored format.
  Rationale: the owner asked to "replace current markup" and then "drop wikitext". This reverses the earlier recommendation to keep wikitext as storage. The imported pages are already parsed into the typed model in `content/pages.json`, so the conversion needs no wikitext parser, and old revisions carry their parsed copy in `detail_json`.
  Date/Author: 2026-12-03, owner and Claude.
- Decision: store text as the site's own block model (`Block`/`Inline`, previously in `lib/wikitext/types.ts`), not as Tiptap's JSON.
  Rationale: the renderer already understands this model, it is small and typed, and it keeps stored pages independent of the editor library. Tiptap JSON exists only in the browser while editing; `lib/doc/tiptap.ts` converts both ways.
- Decision: a heading that matches a section is replaced by the section's title, even when the section already has text; unmatched headings become subheadings under "Annet".
  Rationale: matched headings are synonyms of the title ("Dykking" under "Dykket"); keeping them repeated the title.
  Date/Author: 2026-12-03, Claude.
- Decision: one Tiptap editor per section, with the section titles outside the editors.
  Rationale: the structure is then guaranteed by construction; no keystroke can delete or rename a section. Undo is per section, which is acceptable.
- Decision: content the editor cannot edit (images, galleries, tables, videos, preformatted text, formulas) is kept as locked blocks that can be moved or deleted. The server accepts such a block only if an identical one exists in the version being edited.
  Rationale: no hand-written validation of arbitrary tables or MathML is needed, and nothing can be smuggled in.
  Superseded 2026-12-06 (owner: "users should be able to create any article or edit any article like the ones we have"): the save check rebuilds each part from the archive's index and the LaTeX instead (`docs/full-editing.md`).
- Decision: votes and comments are fetched by the browser, not rendered into the page.
  Rationale: place pages stay static; a vote does not regenerate pages.
- Decision: no accounts. Votes are one per browser (a random id in a cookie) plus a per-address rate limit; comments can be deleted by their writer (same cookie) or hidden by the owner with `MODERATION_TOKEN`.
  Rationale: matches open editing. Anyone clearing cookies can vote again; this is stated to the owner.

## Outcomes & Retrospective

Milestone 1: every imported page is now a page document in `content/docs.json`, and the site builds pages, map entries and lists from it. Text is grouped into fixed sections per kind; 916 old section headings were replaced by the section titles, and headings that matched nothing became subheadings under "Annet". 98 list excerpts changed because text moved between sections. The old files (`pages.json`, `entries.json`, `articles.json`) and the wikitext code are still in place until milestone 2 moves saving to documents.

## Context and Orientation

The site is a Next.js 16 App Router app (`app/`), written in TypeScript and styled with Tailwind. Data:

- `content/*.json` is generated content checked into git. `content/pages.json` maps each page slug (URL name, e.g. `Falck_Nutec`) to an `EntryDetail` (type in `lib/content/types.ts`): the page's typed facts and its body as `blocks: Block[]`. `content/entries.json` and `content/articles.json` are list summaries (`EntrySummary`, `ArticleSummary`). `content/enrichment.json` holds county and drive time per slug. `content/media.json` maps image file names to stored paths and sizes. `content/redirects.json` maps old titles to slugs.
- `lib/content/load.ts` reads those files once per server process. `lib/content/live.ts` lays the newest database edit of each page over them.
- `lib/revisions.ts` stores edits in a libSQL (SQLite) table `revisions`: one row per saved version, with the text (`raw_text`, today wikitext) and the parsed result (`detail_json`, `entry_json`, `article_json`). Locally the database is `data/edits.sqlite`; in production it is the Turso database.
- `lib/wikitext/` parses wikitext into `Block`/`Inline`; `lib/content/build-page.ts` and `lib/content/normalize.ts` turn a parsed page into `EntryDetail`. `scripts/import-mediawiki.ts` and `scripts/build-content.ts` produced `content/` from the archive database `data/dykkepedia.sqlite`.
- The editor today is `components/edit/editor.tsx`, a textarea of wikitext, served at `/wiki/[slug]/rediger` and saved through `app/api/pages/[slug]/route.ts`.
- Rendering: `components/detail/entry-view.tsx` (places), `components/detail/article-view.tsx` (articles), `components/wiki-content.tsx` (blocks).

Terms: a "page document" (`PageDoc`) is the new stored form of a page. A "section" is one fixed part of a page's text, such as "Dykket". A "locked block" is a block the editor shows but cannot change.

## Plan of Work

Milestone 1, the model. Create `lib/doc/model.ts` with the block types (moved from `lib/wikitext/types.ts`) and the MathML whitelist (moved from `lib/wikitext/math-tags.ts`). Create `lib/doc/page-doc.ts` with `PageDoc`, the section outlines per kind (`SECTION_OUTLINES`), `docFromDetail(detail)` (used once for the import and for old revisions) and `buildFromDoc(slug, doc, updatedAt)`, which returns the same `{ detail, entry, article }` the site renders today. Footnotes are stored page-wide in `doc.notes` and referenced from text by number. Write `scripts/migrate-to-docs.ts`, which writes `content/docs.json` from `content/pages.json`. Write `tests/page-doc.test.ts` and `scripts/check-docs.ts`: for every page, `detail → doc → Tiptap JSON (checked against the editor schema) → doc → detail` must keep every fact and every non-heading block. Then make `lib/content/load.ts` read `content/docs.json` and build entries, articles and details from it.

Milestone 2, the editor. Add Tiptap. `lib/doc/tiptap.ts` holds the extension list (shared by the editor and the tests) and the converters. `components/edit/page-editor.tsx` is the new editor: a facts form per kind, then one rich-text editor per section with a shared toolbar, a preview tab and the save bar. `lib/doc/validate.ts` checks a submitted document. The save API takes `{ doc }`; revisions store the document JSON in `raw_text`. A row whose `raw_text` is not a page document is an old wikitext save and is read through its `detail_json`.

Milestone 3, new places. `/ny` uses the same editor with kind, name and position fields. `POST /api/pages` creates the first revision of a new slug. `getLivePage`, the edit page and the history page also find slugs that exist only in the database. The county comes from Geonorge when a place is saved with a new position.

Milestone 4, votes and comments. Tables `votes` and `comments` in the edits database (`lib/community.ts`); routes `app/api/pages/[slug]/stemmer` and `app/api/pages/[slug]/kommentarer`, counts for the lists at `app/api/stemmer`; `components/community/` on the place page, fetched by the browser so the page stays static; vote counts and a sort option in Oversikt; `/moderering` and `app/api/moderering` for the owner.

Last, delete `lib/wikitext/`, `lib/content/build-page.ts`, `lib/content/normalize.ts` (keeping what is still used), the import scripts, their tests, and the derived `content/pages.json`, `content/entries.json` and `content/articles.json`.

## Concrete Steps

From the repository root:

    bun run scripts/migrate-to-docs.ts      # writes content/docs.json
    bun run scripts/check-docs.ts           # the round-trip gate; expect "0 pages with differences"
    bun run typecheck && bun run lint && bun run test
    bun run build && bun run start          # production check of new pages and caching

## Validation and Acceptance

- The gate reports zero pages with lost facts or blocks.
- Every page renders as before apart from section headings.
- Editing and saving a page shows the change, and history can restore any version.
- A new place created at `/ny` shows on `/wiki/<slug>`, on the map and in Oversikt under its county, also under `next start`.
- Votes and comments persist across reloads; one vote per browser; own comments can be deleted; `/moderering` hides any comment with the token.

## Idempotence and Recovery

`content/docs.json` is the source for imported pages; the wikitext importer that produced it is gone (it is in git history before the commit that removed it). The database changes only add tables, so old code keeps working against a migrated database. Before deploying, copy the production Turso database (as was done at launch).

## Artifacts and Notes

(Gate output and screenshots are added here as milestones complete.)

## Interfaces and Dependencies

New dependencies: `@tiptap/core`, `@tiptap/pm`, `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-subscript`, `@tiptap/extension-superscript`, `@tiptap/extensions` (all MIT).

In `lib/doc/page-doc.ts`:

    export type PageDoc = {
      v: 1;
      kind: PageKind;
      title: string;
      fields: DocFields;          // typed facts, see the file
      sections: DocSection[];     // { key, blocks: Block[] }, in outline order
      notes: Inline[][];          // footnotes; text refers to them as { t: "ref", n }
    };
    export function docFromDetail(detail: EntryDetail): PageDoc;
    export function buildFromDoc(slug: string, doc: PageDoc, updatedAt: string | null): BuiltPage;

In `lib/doc/tiptap.ts`:

    export function bodyExtensions(kind: PageKind): Extensions;
    export function inlineExtensions(): Extensions;
    export function blocksToTiptap(blocks: Block[], notes: Inline[][]): JSONContent;
    export function tiptapToBlocks(json: JSONContent, notes: Inline[][]): Block[];   // appends to notes
