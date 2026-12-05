# Map: cards beside the points, names on the map, «Legg til» on a click

Owner, 2026-12-05: "map tooltip hover should appear near hovered point. names should appear without hover if point not cluttered. on mobile, clicking the tooltip should resolve to also open the page", and "also add a shortcut if single clicking a point on the map, "Legg til <one of options>" as list."

## Done when

- Desktop (1280×800): hovering a marker or its list row shows the place card within 40 px of the marker, inside the map, not covering it; the card stays while the mouse moves onto it; a click on the card or the marker opens the page; markers near every edge and corner keep the card inside.
- Names beside the markers where they fit, fewer where dense, more as you zoom in.
- Phone (390×844, touch): a tap on a marker shows the card without leaving the map; a tap on the card (or a second tap on the marker) opens the page; another marker switches the card; empty map closes it; the floating «Tilbakemelding» button steps aside while the card is open.
- A click or tap on empty map opens «Legg til dykkested / vrak / dykkeklubb / dykkebutikk» at the spot; an item opens `/ny` with that kind and the position chosen and pinned. A double click only zooms.
- `bun run typecheck`, `bun run lint`, `bun run test`; no console errors in the browser checks.

## Decisions

- 2026-12-05: one card, shown where it is needed. Hover (mouse) and tap (finger) show it beside the marker (`components/map/place-beside.ts`: right, left, below or above, the first with room, then pushed inside the map), on a map at least 640 px wide; narrower it lies across the bottom of the map, as before, and a tapped place low on the map is moved up above it. On a 360–430 px phone a 320 px card beside the marker would cover most of the map and jump with every tap; the bottom card stays in one place within thumb reach, and the feedback button's rule (`body:has([data-place-card])`) was made for it.
- 2026-12-05: mouse or finger is decided per interaction, from the pointer events on the map (`pointerType`), with `(hover: none)` before any is seen, not by screen width. A tap's compatibility mouse events are ignored, so a tap never counts as a hover.
- 2026-12-05: a tap is kept in the page, not in the address (`?sted=`): going back from the opened page should bring the map back as it was, not centred on the place. A `?sted=` link keeps its card at the corner, with its buttons, as before; hovering another place shows that one beside its marker for the moment.
- 2026-12-05: with a mouse only markers show the card on hover; a name is a link (click opens the page), since a card for it would land on the name, under the pointer. On a touch screen a tap on a name acts like a tap on its marker. The hidden name of the open place is not a target. Where no side has room for the whole card (a map 624–711 px wide, the marker mid-height), the card is shortened to the room above or below the marker and scrolls (at least 140 px).
- 2026-12-05: the whole card is a link to the page (the title link stretched over it); its buttons sit above that link.
- 2026-12-05: names are a text-only layer under the markers, Noto Sans Bold 12 px in the site's ink with a white halo. Regular weight read like OpenStreetMap's own names; bold sets the places apart. The markers take part in collision (`icon-ignore-placement: false`, `icon-padding: 0`) and MapLibre places the top layer first, so a name never covers a marker, its own included: names start 21 px from the point (half the 38 px marker image, plus padding). The large marker of the selected place does not move names aside (hovering would reshuffle them); its own name is hidden with feature state instead.
- 2026-12-05: glyphs are self-hosted in `public/glyphs/` (NOTICE.md, section 4), only the ranges the names need: every title in `content/docs.json` is within 0–255; 256–511 and 8192–8447 cover names written on the site with letters like Š or punctuation like – and ’. A name with any other character gets no label (`mapLabel` in `components/map/layers.ts`); its card still shows it.
- 2026-12-05: «Legg til» uses the kind names `/ny` shows (`KIND_LABEL`: «Legg til dykkeklubb», «Legg til dykkebutikk»), in `/ny`'s order, without «Artikkel». The menu waits 250 ms after a click and is cancelled by a double click or any map movement. A click while a card or the menu is open only closes it. Escape closes the menu. `/ny?type=vrak&lat=…&lon=…` uses the same kind words as the map's filters (`KIND_PARAM`); unknown kinds and positions outside ±90/±180 are ignored.
- 2026-12-05: the place pages' map also names the places around (same layer); its hover popup and direct navigation on a tap stay as they were.

## Discoveries

- A name with a character outside the hosted ranges, drawn anyway (tried with «Мурманск»), does not break the map: MapLibre 6 asks for the missing range (404 for `/glyphs/noto-sans-bold/1024-1279.pbf`, a console error), warns "Unable to load glyph range 4, 1024-1279. Rendering codepoint U+041C locally instead", and draws those letters in a system font. `mapLabel` leaves such a name out instead, to keep the console clean and the names in one font; if names in other scripts appear, host their ranges or drop that filter.
- A pointer moving from the canvas onto the card sends the card its pointer events before the map hears its mouse leave, so the card's keep-alive is a flag the hide timer checks, not a cancelled timer.
- In development the map is on `window.__dykkepediaMap`, for checks in a headless browser (`queryRenderedFeatures`); production builds leave it out.

## Checks run (2026-12-05, dev server, Chrome for Testing headless)

- Desktop: 26 of 26 (card 27.7 px from the marker, inside the map, at all four edges and four corners; stays on the card; card and marker clicks open the page; list hover; menu 12 px from the click with 40 px rows; Escape; double click zooms 12 → 13 with no menu; «Legg til vrak» → `/ny?type=vrak&lat=60.38652&lon=5.19022` with Vrak chosen and the pin).
- Phone: 16 of 16 (first tap stays on the map; card tappable; feedback button hidden, then back; card tap and second tap open the page; switching; a tap on a name; menu and `/ny` prefilled). Extra: 12 of 12 (low point moved above the card; narrow window with a mouse; tablet; `?sted=`; glyph ranges).
- Names (unclustered points in view → names drawn): Oslofjorden z9 8→8, z11 9→8, z12 12→6, z13 2→2; Bergen z9 15→14, z11 20→19, z12 29→23, z13 14→13; Hammerfest z9–13 all named.
