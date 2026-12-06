# Everything a page has, made and changed in the editor

Owner, 2026-12-06: "users should be able to create any article or edit any article like the ones we have". Until now the editor could only move or remove pictures, galleries, tables, formulas and videos (`docs/execplan-structured-editing.md`, decision of 2026-12-03: the server accepted such a block only if an identical one was already in the page, so it never had to check one). That rule goes; the save check rebuilds each part from known data instead.

## Goal

Anything the imported pages hold can be made on a new page and changed on an existing one:

- a picture in the text, from the archive or uploaded: placed to the right, to the left or across the text; its caption (with links and sources) and its description for screen readers;
- a gallery: pictures added from the archive or uploaded, removed, put in another order, each with its caption, and the gallery's own caption;
- a table: made, its cells written (links and formatting included), rows and columns added and removed, a header row;
- a formula: written in LaTeX, shown as the page will show it;
- a YouTube or Vimeo video and a Sketchfab model, from their address;
- superscript, subscript, a dividing line and an indented paragraph;
- the page's main picture: chosen from the archive or uploaded, changed or removed;
- pictures uploaded while making a new page.

## Checks (done means)

- `bun run typecheck`, `bun run lint`, `bun run test`, `bun run content:check`.
- The save check refuses what it cannot rebuild, with a test for each part: a picture's path, size and file name come from the archive index or the page, never from the browser; a formula's MathML comes from its LaTeX; table, gallery and text limits hold.
- Gate (`scripts/check-docs.ts`): every imported page's text and main picture, sent as new against an empty page, comes back from the save check unchanged but for pictures' `file`, which is the name the earlier wiki's text wrote ("oldenburg prop mattduke.jpg"), where a picture put in anew is named by its stored path ("Oldenburg prop mattduke.jpg"); nothing shown depends on it. That is the owner's sentence as a check: anything a page has can be made.
- In a browser (the dev server; Vercel's build is the build check): the 12 pages with tables open in the editor and Lagre stays off; a picture placed left, right and across, its caption edited with a link; a gallery reordered, a picture removed and one added from the archive; a table made and edited; a formula written; a new dive site made with an uploaded picture and an uploaded main picture; at 1280 and 390 px.
- Readers pay nothing: Spring's scripts and their size are unchanged.
- Live: the editor loads, and the save check accepts each kind of change (the preview call, which stores nothing).

## Decisions

- 2026-12-06 (owner). Placement: right, left and across the text, as the imported pages have them (framed right, framed left, unframed). No centred, smaller picture.
- 2026-12-06 (owner). The main picture may be an archive picture or a new upload.
- 2026-12-06 (owner). Deploy each finished part once the checks pass, and test it live.
- 2026-12-06. Only what the pages hold gets a tool: no merged table cells, table captions or preformatted text are made in the editor (none of the 1,236 documents has one); the save check still accepts them as stored.
- 2026-12-06. KaTeX 0.19.1, the version the import used, so a formula saved unchanged keeps the tree it was imported with. The server builds the tree; the editor loads KaTeX only when a formula is opened.

- 2026-12-06. A picture's caption is edited in a one-line editor of its own inside the picture's card, registered with the page's toolbar like any field, so links, bold, italic and sources work there. Its typing goes into the section's undo history like the card's other changes: the block is one value, so a change kept out of the history was lost when an earlier one was undone (placement, then a caption typed, then ⌘Z in the text took the caption back too). A caption changed from outside (an undo in the section) resets the caption's editor.
- 2026-12-06. A picture's description (`alt`) follows its caption while it was the caption's or empty, and can be written apart. «Bytt bilde» keeps the caption and takes its text as the description.
- 2026-12-06 (owner, on the first version: "no intuition for til høyre being on left. use arrows. full bredde in middle", "ideally i would like to see text flow around in the editor as well"). A picture in the editor stands as on the page: floated to its side from 640 px with the text around it (the placement is on the node's outer element, `data-place`, styled in app/globals.css as `Figure` is), its caption under it. Its tools sit on the picture: drag, the placement as arrows ← ↔ → in the order they stand on the page, «Bytt bilde» and remove. A section's text contains its floats (`flow-root`), so a picture never spills into the next section's box.
- 2026-12-06. Tables are real tables in the text (`@tiptap/extension-table` 3.35.1, the editor's version), edited cell by cell where they stand, with Tab to the next cell; not cards with fields. A cell holds paragraphs, stored as one line with breaks, as the model keeps one line per cell. The toolbar's «Tabell» puts in three by three with a header row; a second row of tools shows while writing in a table. A table with a caption stays a locked block (none of the pages has one). Checked in a browser: the 12 pages with tables open untouched with Lagre off; a cell changed and a row added on Sjøgang, rows and columns added and removed and a new table made on Scooter, saved and shown; at 390 px the table scrolls inside its frame and the page does not.
- 2026-12-06. A formula is written in LaTeX, with the formula under the field as the page will show it, built by the same code as the save check (lib/doc/math.ts, loaded into the editor when a formula is first opened: three scripts more, none on a reader's page). A new one comes from «Formel» in the toolbar, at the cursor; one in the text opens on a click, like a source. One KaTeX cannot read can't be put in, and KaTeX's reason is shown (in English; it names the place in the LaTeX). Superscript, subscript, an indented paragraph (one step; the pages' deeper indents stay as they are) and a dividing line got buttons; a Sketchfab model is put in from its address with the video button. A table's cells take text only, so the buttons for blocks are off while writing in one.
- 2026-12-06. A popover in the text (a formula's, a source's) is moved left when it would pass the screen's right edge, by its `left`: moved by a transform, Chrome still counted its first place in the page's width, and the page scrolled sideways on a phone.
- 2026-12-06. Pictures are uploaded while a page is being made, under the address its name gives (`POST /api/pages/<name>/sidebilder` takes any address no page has, if the name could be a page's). Creating the page takes this visitor's waiting pictures whatever address they went up under (`waitingPictures`), moves them to the page and claims them as a save does: the name is chosen before the editor opens, but going back to change it should not lose a picture. Another visitor's waiting picture is refused, as on an existing page. Checked end to end (tests/page-pictures.test.ts) and in a browser (an article made with an uploaded picture, shown with its «Foto»).
- 2026-12-06. The main picture is any archive picture or an upload, chosen from the picture panel on the picture itself («Bytt bilde»), or from a slot where it would stand on a page without one, a new page included («Legg til hovedbilde»). `ImageInfo` is an archive picture (`src`) or an upload (`upload`, `credit`); the upload has no `src`, so everything that shows a main picture goes through `imageSource` (lib/media-url.ts) and serves uploads unresized, as in the text, so hiding one in /moderering takes it away. The save check rebuilds it as it does a picture in the text (size from the archive's index or the stored upload, only the description from the browser) and passes the page's own unchanged. Claiming, moving to a new page, hiding and the public dump take the main picture with the pictures in the text; a hidden one also leaves the cards on the map and in the lists (`withoutHiddenMainPictures`). A picture chosen here is described (`alt`) by its caption. A removed one can be kept after all with its caption as typed.
- 2026-12-06. A picture put in from the panel goes in on the right, framed (175 of the 294 single pictures stand so); uploads went in across the text before. The card changes it at once.
- 2026-12-06. The archive picker lists what /bilder lists that has a size (2,093 pictures), from `GET /api/bildearkiv`, built at build time (138 KB, 34 KB compressed), fetched when the picker first opens. The page's own pictures, shown now or in an older version, come first.
- 2026-12-06. The picture panel is portalled to the body above the site header (`z-[1000]`) and the maps: as a tall sheet on a phone it slid under the header.

## Discoveries

- 2026-12-06. Tiptap's `useEditorState` (3.35.1) keeps the last editor's state when it is given another, until the new editor's next transaction (`EditorStateManager.watch` changes the editor without a new snapshot). The click that moves focus to another text has made its transaction before React renders the toolbar for it, so after a first click in a table cell the table tools stayed hidden, and a heading's or bold text's button was not shown pressed. The toolbar reads `editor.state` with `useSyncExternalStore` instead (components/edit/toolbar.tsx, `useToolState`). Found by the live check at 1280 px; the first local check had typed before looking.

- 2026-12-06. What the 1,236 documents (pages and discussions) hold: 1,553 pictures (294 alone, 295 galleries; every one with a path and a size), 14 tables on 12 pages (no merged cells, no captions; 6 with a header row; 13 columns at most), 8 formulas, 293 YouTube, 64 Vimeo and 36 Sketchfab blocks, 22 dividing lines, 12 indented paragraphs, 667 main pictures, 0 preformatted blocks.
