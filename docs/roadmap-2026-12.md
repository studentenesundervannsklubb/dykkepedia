# Batch of work agreed on 2026-12-05

From the owner's review feedback and answers. Done in this order; each item is deployed when finished.

1. Search in the site header, opening pages directly, "Finn i kart" (done, 5bdb1b4).
2. Licence notice, CC BY-NC-SA 3.0 (done, 68c92be).
3. Old wiki sync (`docs/old-wiki-sync.md`): the old wiki's later edits and new pictures come in, applied and then reported; pages edited on this site are never overwritten, only listed.
4. What the old wiki had besides main pages:
   - Discussion pages: shown with their page, and **editable** (wiki-style talk pages), beside the comments.
   - User pages: a profile for every contributor (229 names in the history; 41 have a user page), with their edits and uploads. The two spam accounts are never shown. Logins and e-mails cannot be reconstructed (the old wiki lost the pre-2023 accounts in its 2023 reinstall); the site has no accounts.
   - Project pages: only Om, Dykkepedia Team and Nyhetsbrev 1, as a «Historie» section linked from /om, and Tillatelser, linked from /om's licence section and from the pictures it covers. The other 34 stay in the archive.
   - Category pages: not shown.
5. Picture pages: credit, date taken («tatt», from EXIF) or uploaded («lastet opp», from the file page history), uploader, the old description verbatim, licence. Contributor names link to their profile pages. IP addresses are never shown.
6. Changelog on every page, expandable: the old wiki's edits (no restore) and this site's.
7. History diff: inline on the rendered page (added text green, removed red and struck through, changed facts marked in the sidebar). Documents are diffed, not HTML.
8. Check-ins: a comment on a place with optional photos, dive date (defaults to the photo's date taken, else today), visibility (m), water temperature (°C) and depth reached (m); needs text or a photo. Photos publish at once and are hidden afterwards in /moderering (hiding stops the bytes being served). Each photo needs a «Foto» name (required; pre-filled from the check-in's name, the camera's author only as a suggestion). EXIF is kept in the stored file; when the photo has a GPS position the uploader chooses whether to keep it. Same licence as the site (`lib/licence.ts`). A photo timeline per place, old pictures included by date.
9. Visual editor: edit on the page itself (the reading layout becomes the editor: text in place, facts edited where they stand in the sidebar), replacing the facts form. Adding new pictures into a page's text and gallery uses the same upload as check-ins. The document model, `lib/doc/validate.ts`, the save API and the round-trip check stay.
