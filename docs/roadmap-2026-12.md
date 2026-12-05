# Batch of work agreed on 2026-12-05

From the owner's review feedback and answers. This is the task list: done in this order, ticked off as each item is finished and deployed; work found on the way is added at the end. Every item is done only when the checks in CLAUDE.md pass, the live site has been smoke-tested, and the authored text is listed in `docs/authored-content.md`.

- [x] 1. Search in the site header, opening pages directly, "Finn i kart" (5bdb1b4).
- [x] 2. Licence notice, CC BY-NC-SA 3.0 (68c92be).
- [x] 3. Old wiki sync (`docs/old-wiki-sync.md`): the old wiki's later edits and new pictures come in, applied and then reported; pages edited on this site are never overwritten, only listed.
  Done means: every main page's text equals its newest text on the old wiki (or is listed as edited here); the new pages and pictures show on the live site.
- [x] 4. What the old wiki had besides main pages:
  - Discussion pages: shown with their page, and **editable** (wiki-style talk pages), beside the comments.
  - User pages: a profile for every contributor (229 names in the history; 41 have a user page), with their edits and uploads, and the old user page's own text as the old wiki showed it (owner, 2026-12-05: "same info as before, lose nothing"). The two spam accounts are never shown. Logins and e-mails cannot be reconstructed (the old wiki lost the pre-2023 accounts in its 2023 reinstall); the site has no accounts.
  - Project pages: only Om, Dykkepedia Team and Nyhetsbrev 1, as a «Historie» section linked from /om, and Tillatelser, linked from /om's licence section and from the pictures it covers. The other 34 stay in the archive.
  - Category pages: not shown.
  Done means: each of the 68 discussion pages opens from its page and can be edited and saved; each contributor name has a profile page; the four project pages open from /om; nothing in the archive is lost (the archive holds every page of every namespace).
- [x] 5. Picture pages: credit, date taken («tatt», from EXIF) or uploaded («lastet opp», from the file page history), uploader, the old description verbatim, licence. Contributor names link to their profile pages. IP addresses are never shown.
  Done means: clicking any picture opens it enlarged over the page (done 2026-12-05 at the owner's request, instead of a separate picture page), and the overlay shows whichever of these facts exist for it.
- [x] 6. Changelog on every page, expandable: the old wiki's edits (no restore) and this site's.
  Done means: a page's changelog lists every revision the old wiki has for it and every revision saved here, newest first, with who and when.
- [x] 7. History diff: inline on the rendered page (added text green, removed red and struck through, changed facts marked in the sidebar). Documents are diffed, not HTML.
  Done means: any two versions of a page, old wiki or this site, can be compared that way.
- [x] 8. Check-ins: a comment on a place with optional photos, dive date (defaults to the photo's date taken, else today), visibility (m), water temperature (°C) and depth reached (m); needs text or a photo. Photos publish at once and are hidden afterwards in /moderering (hiding stops the bytes being served). Each photo needs a «Foto» name (required; pre-filled from the check-in's name, the camera's author only as a suggestion). EXIF is kept in the stored file; when the photo has a GPS position the uploader chooses whether to keep it. Same licence as the site (`lib/licence.ts`). A photo timeline per place, old pictures included by date.
  Done means: a phone photo can be checked in on the live site, shows upright in the timeline with its date, and disappears (bytes included) when hidden.
- [x] 9. Visual editor: edit on the page itself (the reading layout becomes the editor: text in place, facts edited where they stand in the sidebar), replacing the facts form. Adding new pictures into a page's text and gallery uses the same upload as check-ins. The document model, `lib/doc/validate.ts`, the save API and the round-trip check stay.
  Done means: every page can be edited in place and saved; `bun run content:check` still passes for all pages.
  Status 2026-12-05: merged (24826d0; `docs/visual-editor.md`): `/wiki/<side>/rediger` is the page's own layout; new pictures go into text and galleries through the check-ins' upload (`page_pictures` table, hidden in /moderering). Visitor tables backed up first (`data/backups/edits-2026-12-05-before-editor.sqlite`).
- [x] 10. Feedback form (owner's yes, 2026-12-05): «Gi tilbakemelding» in the footer of every page; message, optional e-mail for a reply, the page it came from; stored in a `feedback` table and read in /moderering; same spam guards as comments; the site sends no e-mail.
  Done means: feedback sent from any page on the live site shows up in /moderering and can be marked handled.
- [x] 11. «Siste endringer» (owner, 2026-12-05): a public page of every change across the site, newest first, this site's saves and then the old wiki's edits, each linked to its diff.
  Done means: an edit saved on the live site appears at the top within a minute, and the old wiki's edits can be paged through.
- [x] 12. Recover text the converter dropped from imported pages (owner: "lose nothing"). About 130 pages kept under 90% of their old text and 18 under 70%; some dropped headings carried photo credits.
  Done means: every dropped fragment is either recovered into the page or listed as markup with no content; `bun run content:check` passes.
  Status 2026-12-05: merged and live (map markers, headings, missing-picture captions, navn/fax/gas notes; `docs/wiki-coverage.md`). Second round (live, ed199bc): 112 of the 113 pictures lost to decomposed (NFD) file names and stray direction marks are back on 71 pages; the last was a link, not a picture, on the old wiki too. Left: 9 «Bildet mangler» lines on 5 pages whose files the archive doesn't have under any spelling (`docs/wiki-coverage.md`).
- [x] 13. A home for every picture (229 of 2,094 are used on no page): shown on the page an older version used it on, on the place its description or filename names (in the photo timeline, «Fra arkivet»), on user/discussion/project pages that use it, on the uploader's profile, and in a «Bildearkiv» of all pictures.
  Done means: every picture in `content/media.json` can be reached from the site.
- [x] 14. Drive time and walk from the road for places created or moved on the site (owner asked 2026-12-03; answered 2026-12-05: compute on save).
  Done means: a place created on the live site shows drive time from the nearest towns like imported places do.
- [x] 15. Housekeeping (owner, 2026-12-05): Turso delete protection on `dykkepedia` (done); functions in Vercel's Dublin region next to Turso (done, 2eed80c); «Sist oppdatert» everywhere instead of «Sist endret» (done with the merges); delete the old empty Vercel project `dykkepedia` (done). Keep «Dykkerulykke? Ring 113» in the footer.
- [x] 16. Plan for collaborative editing / multiplayer (owner, 2026-12-05): research and a spec only, no product change. Spec: `docs/collaboration-plan.md` (phases 1–3 and six decisions for the owner).
- [x] 17. «Tilbakemelding» easier to find (owner, 2026-12-05): a button floating at the bottom right of every page (icon only on phones), besides the footer link; it steps aside on phones while a place card is open on the map, and is not on the form, /moderering or the editors.
- [x] 18. /oversikt cheap to render (owner, 2026-12-05). Measured: interactions are cheap (≤ 290 ms at a 4× slower CPU), but the list was built in the browser after ~850 kB of data, so on slow 4G it showed after 2.9 s. The unfiltered list is now in the HTML (shows after 0.2 s; interactive at 3.2 s instead of 2.9 s; 256 kB compressed instead of 185 kB); thumbnails list two sizes instead of 16.
- [x] 19. Discussions findable on /oversikt (owner, 2026-12-05): a «Diskusjoner» tab, newest first, searchable.
- [ ] 20. Logo and favicon (owner, 2026-12-05): the 2008 logo redrawn as SVG is live (e2c736a). Next: a favicon designed for small sizes ("the small svg icon looks off"), the logo's arrow not wasting space in the header, an animated logo, and several variations to choose from (agent on Fable 5.2).
  Done means: the owner has picked a variation; it and the favicon are live.
  Status 2026-12-05: merged and live: the logo rebuilt from fitted letter shapes (`docs/logo.md`, `bun scripts/logo/build.ts`), variation 2 (short arrow, word 25 px instead of 20 and centred) in the header, gliding in once (still for reduced motion), and a tab icon drawn for 16–32 px (the D with the arrow as its opening) with favicon.ico and an apple icon. Five variations side by side: `scratchpad/shots/agent-logo/variations.png`. Waiting on the owner's pick, and whether the icon reads too much like «download».
- [x] 21. Page design (owner, 2026-12-05, with the impeccable design skill): a better design for place, article, discussion and profile pages; the main picture as a hero at the top instead of at the bottom of the side column; no visible scrollbars (strips scroll with hidden bars and an edge cue); no sideways page scroll at 360–1440 px.
  Done means: screenshots at 1280, 768 and 390 px of the pages listed in the task show the new design, in the reader and in the editor alike.
  Status 2026-12-05: merged and live: every page opens with a pale sea-tint title band with depth contours; the main picture is a hero there (wide photos across the band, small or portrait ones framed beside the title, never upscaled), in the editor too; wide tables, formulas and the forecast scroll without scrollbars, with an edge fade; no sideways page scroll at 360–1440 px (66 checks).
- [ ] 22. The official repository moves to the student diving club (owner, 2026-12-05): rename to `dykkepedia`, transfer to `studentenesundervannsklubb/dykkepedia` (the org's old `scuba` repo, an older copy of develop with nothing else, is deleted), allow private forks in the org, and fork it back as `kluvin/dykkepedia`. Before that, the 159 commits get a GitHub noreply address instead of the owner's personal e-mail (history rewrite and force-push, owner's go-ahead; backup bundle first). The two releases (contributor names, IP addresses) are copied to the private `studentenesundervannsklubb/dykkepedia-arkiv`.
  Done means: the org repo has all branches and history, the fork exists, the local checkout pushes to the org, and the archive releases download from `dykkepedia-arkiv` with the same checksums.
- [ ] 23. Open source (owner, 2026-12-05): code under AGPL-3.0; content/ stays CC BY-NC-SA 3.0; name and logo outside the code licence. LICENSE, NOTICE, README, CONTRIBUTING, SECURITY and a publication review (`docs/publication-review.md`) first; the repo goes public only after the owner has looked at the result.
  Done means: the owner has approved the review and the repository is public, with no private releases left in it.

## Decided 2026-12-05 (not to do now)

- Edits stay open without review in /moderering for now; every version is kept and can be restored.
- Syncing with the old wiki stays manual (`fetch.ts`, `sync.ts`, `push-media.ts`) until it is switched off.
- Project Baseline and the Dykketreff app were inspiration (photo dates, conditions); no link to or export to them.
- Category pages and the namespaces not shown stay in the archive release only.
- Collaborative editing (live, several people at once) was put off by the owner on 2026-12-03 ("later").
- Old pictures whose description says «hentet fra …» another website are kept, with that source shown.

## Found on the way

- [x] `scripts/wiki/sync.ts` reads the pages edited on this site from production itself instead of from a hand-made list.
- [x] Take `data/dykkepedia.sqlite` out of git and free the LFS storage (owner: rewrite history, delete and recreate both GitHub repositories, 2026-12-05). Done: history rewritten (5d35060), `kluvin/scuba` recreated with its branches, releases `old-wiki-2026-12-05` and `archive-db-2026-12-05` (database + pre-rewrite history bundle). Database upload checked by SHA-256; `studentenesundervannsklubb/scuba` recreated with develop = 58ff228 (the rewritten f5bac35) and benaaro as admin. Every old clone must be cloned fresh.
- [x] `/_next/image` answers 400 for very large source pictures (seen with a 27 MB file). Cause (item 5): the resizer gives up after ~5 s and a cold read of a 4–10 MB original from Turso takes 5.6–7.3 s; pictures now retry, then fall back to the original. Lasting fix: store ~2560 px copies of the 65 originals over 5 MB and the 3 over 67 MP, or move picture bytes to R2.
  Status 2026-12-05: display copies made for the 219 originals over 2 MB or 25 MP (113.9 MB; `docs/picture-facts.md`), in Turso and listed in `content/display-copies.json`; pages show them, links keep the original. Live since 0c0a736: the Torp copy resizes on the first request (200, 1.8 s), copies are CDN hits, and the 150 MP Hågjel picture now resizes (17 kB at w=384). Monitor_thor2.png (transparent, 3.7 MB) keeps its original and the retry. New pictures over 2 MB from a sync need the script again.
- [ ] Open question for the owner, not blocking: when to switch off the old wiki.
- [x] A deploy uploaded the local production build (`.next-check/`, 12,958 files) and hit Vercel's free-plan cap of 5,000 file uploads a day (2026-12-05). `.vercelignore` now excludes it; `scripts/deploy.sh` deploys a clean copy of HEAD as one archive, which the cap doesn't count.
- [x] Places created on the live site before item 14 would show «Ukjent» drive time until their next save; checked: none exist (production has 1 revision).
- [ ] A filtered /oversikt link opened directly (e.g. `?vis=vrak` from outside) shows the unfiltered list for the moment before scripts run, then the filtered one (since item 18). Links within the site don't. Hiding it needs a small inline script; not done.
