# The logo and the tab icon

The owner's requests of 2026-12-05: the original logo, upscaled and redrawn rather than replaced; a tab icon made for small sizes; an arrow that does not waste the header's height; the logo may move; variations to choose from.

## Goal

The 2008 logo (`scripts/logo/original/Dykkepedia_logo.png`, 577 × 122 px) as clean vector files that stay the same logo: straight stems, true curves, one corner radius, the diver as he was. In the header the word «Dykkepedia» is as large as the 56 px row allows and sits in its middle. The browser tab has an icon that reads at 16 px.

## How the files are made

`bun scripts/logo/build.ts` writes every file from the geometry in `scripts/logo/parts.ts`:

| File | What | Used |
| --- | --- | --- |
| `public/dykkepedia-logo.svg`, `-logo-on-dark.svg` | the logo as drawn in 2008, original colours and for navy | not on the site yet |
| `public/dykkepedia-header.svg`, `-header-animated.svg` | short arrow, for navy | header from 480 px |
| `public/dykkepedia-mark-on-dark.svg`, `-mark-on-dark-animated.svg` | the diver holding the D | header below 480 px |
| `public/dykkepedia-logo-tagline.svg` | the 2010 picture: «…alt om dykking!» and the flag | not on the site |
| `app/icon.svg`, `app/favicon.ico` (16 + 32 px), `app/apple-icon.png` (180 px) | the tab icon | Next's file conventions |

`--variations <dir>` also writes the variations shown to the owner. Change a shape in `parts.ts` (coordinates are the original bitmap's, so a part can be laid over it), or a box, arrow length or colour in `build.ts`, and run it again.

## Checks

- Each letter outline covers its original to 99 % or better (intersection over union against the bitmap's alpha): D 0.996, y 0.995, k 0.993, e 0.991, p 0.994, d 0.996, i 0.993, a 0.991.
- The tagline's ink in the redraw and in the 2010 bitmap: x 287–535 against 288–535, y 143–175 in both, word gaps at the same columns.
- Chromium, the real `/om` page at 340, 360, 390, 480, 520, 560, 600, 768, 1024 and 1280 px: no sideways scroll, the menu on the logo's row, at least 16 px between logo and menu. From 560 px the word runs from 14.6 to 39.4 px of the 56 px row (middle 27.0), capitals 25 px high (20 with the original arrow); lowest ink (the diver's hands, the arrow's tip) at 52.4 px.
- With `prefers-reduced-motion: reduce` the header loads the still files; without it the animated ones, which run once.
- `/favicon.ico`, `/icon.svg` and `/apple-icon.png` answer 200 and are the three icon links in the page's head.
- `bun run typecheck`, `bun run lint`.

## Decisions

- 2026-12-05. The letters are built, not traced: for each letter a sharp-cornered outline 2 px inside the final edge, drawn with a round-joined 4 px stroke in the letter's own paint. That gives every outer corner the same radius, which is how the original looks, and keeps stems straight. Cap line, baseline, x-height and stem width are shared; «k» and «e» are drawn once and placed twice (the bitmap's own copies are 50.3 and 92.0 px apart). The tracer's output this replaces wobbled along every stem.
- 2026-12-05. No font is used. Each of the 731 installed faces was scored letter by letter against the bitmap; the best reached 0.875 (Hiragino W8, Gill Sans Bold, Arial Black), none close enough to be the face.
- 2026-12-05. The diver is traced, since he is a drawing: separated from the D by colour (he is black, the letters a known gradient), enlarged and traced smoothly. The D is whole under him. On navy a 1.5 px gap is cut out of the D around him, or the white diver melts into the pale top of the letter.
- 2026-12-05. The gradient is measured down the «k» stem, black at the cap line to #004bbe at the foot of the «p» (it is not quite linear: six stops). The arrow is flat #004bbe, as in the original. On navy: white to #6fa8ff.
- 2026-12-05. Header: the short arrow (variation 2 of five shown to the owner). The original arrow makes the picture twice the height of the word, so at 40 px the capitals were 20 px and the word sat in the top half of the row. Ending the arrow level with the diver's hands (head at 80 %) gives 25 px capitals in the same 40 px, and the picture is moved down 5.5 px so the word, cap line to baseline, is centred. It is still plainly the same logo. Two sizes (33 px from 480, 40 px from 560) keep it clear of the menu; below 480 px there is room only for the diver and the D.
- 2026-12-05. Movement: on load the diver glides in and the arrow drops out of the «p», once, in under a second, with CSS inside the SVG (transform and opacity only), so it works in an `<img>` and needs no script. The still and the moving picture are separate files and a `<picture>` source picks the still one under `prefers-reduced-motion: reduce`: the media query inside the SVG did not see the preference when the file was loaded through `<img>` (Chromium, preference emulated).
- 2026-12-05. Tab icon: the D with the arrow as its opening, white on a tile from the header's navy (#071c47) to a brighter blue (#0b5cdc), drawn on a 64 grid in steps of 4 so straight edges fall on pixel edges at 16 and 32 px. Tried and left: the D alone (clean, but any D), the «p» with its arrow (reads as P), the diver simplified (a diagonal smear at 16 px), the D with the arrow underneath (both too small), a D-shaped tile with a white arrow (a download button), the shrunken logo (unreadable). The home-screen icon is square and opaque; the phone rounds it.

## Discoveries

- The header's navy as the browser paints it is #071c47 (sampled from a screenshot), not the #13235a first assumed; the icon's tile starts from it.
- The 2010 picture (`scripts/logo/original/Dykkepedialogoupdate.png`) is the 2008 logo unchanged with the tagline in slanted Impact under the arrow and a small Norwegian flag on the diver's hip, its cross nearer the right edge (the hoist is on the right). The tagline file reproduces both.
- A D with a down arrow can also be read as «download». At tab size it reads as the D; the owner may still prefer the D alone.
- In the header, depth marks along the arrow come out under 1 px and the tagline 5 px high: both are variations for large sizes only.
- The fitting scripts (parametric letters, the optimiser, the font scan, the diver's separation) were throwaway and are not in the repository; `parts.ts` is the source from here on.
- The animation was checked in Chromium only; Safari and Firefox were not available.
- `sharp`, which the build script uses for the PNG and ICO files, comes with Next and is not a dependency of its own.
