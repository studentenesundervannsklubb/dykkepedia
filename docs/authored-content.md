# Authored content

Everything a reader sees on the site is either page text from the wiki (the imported pages and every edit since) or text written for the site itself. This file lists the second kind, so it can be reviewed, rewritten or removed. Page text is not listed; it belongs to whoever wrote and edits the pages.

Last reviewed: 2026-12-03.

## Still on the site

### Safety

- `/om` and the footer: "Ved dykkerulykke: ring 113" and "Dykkerulykke? Ring 113". Kept on purpose; this is the only advice the site gives in its own voice.

### `/om` (`app/om/page.tsx`)

- Intro: what the site is, that anyone can edit, and that every version is kept under Historikk.
- Nivåer: one sentence on ranges (★–★★), then one row per level. The level names, depth limits and descriptions come from the wiki's own level category pages. Two parts are authored: the CMAS equivalents "CMAS ★ (P1)", "CMAS ★★ (P2)" and "CMAS ★★★ (P3)" (NDF's course names), and the name "Nivå 3 og opp" (the owner's choice).
- Dybde: the definition "grunnest–dypest", what "30+ m" means, and what a single number means.
- Beregnede tall: one definition each for Kjøretid, Kjøretid fra deg, Gange and Forhold nå.
- Data og lisenser: the source, use and licence table.
- Kontakt: the contact email and "Feil på en side? Trykk Rediger og rett den selv."

### Place pages (`components/detail/entry-view.tsx`)

- Field labels: Nivå, Dybde, Adkomst, Kjøretid, Gange, Parkering, and the fact groups Fakta, Skipet, Forliset, Dykket/Stedet, Annet and Liv.
- Captions under computed values:
  - Depth: "Grunnest – dypest", "Grunnest – dypest, og dypere", "Uklart om grunnest eller dypest", "Og dypere".
  - Walk: "Rett ved veien", "ca. n min", "Anslått fra avstand til vei".
  - Drive: "Fra {by} sentrum, n km".
  - Level: "{nivå} · CMAS … Om nivåene".
- Warning titles from page tags: Dykkeforbud, Ikke dykkbart, Ikke funnet / Vraket er ikke funnet, Nedlagt.
- The depth warning "Dypere enn {nivå}", with one fact sentence: the shallowest part against the level's limit.
- "Merknader": the title is authored, the body is the page's own notes.
- Editor preview: "Kartet vises etter lagring".
- Pages without a position: "Ingen posisjon. Legg den til" where the map would be, linking to Rediger.
- Contact links: a "facebook" link is labelled "Facebook" only when it goes to Facebook; otherwise it shows its host.
- `components/detail/travel-from-me.tsx`: the "Kjøretid fra min posisjon" button and its four error messages.
- `components/wiki-content.tsx`: "Kilder og fotnoter", "Tilbake til teksten", and the video and footnote titles for screen readers.

### Forhold nå (`components/conditions/conditions-panel.tsx`)

- Labels, table headings and chart legends.
- Source line, which includes "Modellverdier for nærmeste beregningspunkt – lokale forhold kan avvike."
- Rain fact: "{n} mm nedbør siste tre døgn."
- The fetch error message.

### Maps (`components/map/*`)

- `map-view.tsx` (big map): Søk og filtre, Filtre, I kartutsnittet, "Ingen treff her. Zoom ut eller endre filtrene.", "Laster kart …", Vis min posisjon.
- `site-map.tsx` (map on each place): Planlegg, and the planning toolbar (Lukk, Flytt, Tegn, the colour names, Angre, Slett alt).
- The drawing note "Lagres bare i denne nettleseren." and the hint "Dra for å tegne.".
- The depth layer label "Sjødybde: Vises når du zoomer inn. Ikke for navigasjon.", and the depth credit "ikke for navigasjon".

### Labels and groupings (`lib/labels.ts`, `lib/weather-symbols.ts`)

- Fact labels. Infobox fields use the label from the template's own label table where it has one, for example "Dypgående (m)" and "Dato forlis".
- Tag labels such as Barnevennlig, Ferskvann, Dykkeforbud, Ikke dykkbart, Nedlagt, Gassfylling, Nitrox and Luftbank.
- County names and their order.
- Article themes on `/oversikt`: Dykketeori, Dykketeknikk, Utstyr, Havet, Vrak, Regioner, Reisemål, Miljø og organisasjoner, Annet. Both the grouping and the names are authored; `articleTheme()` in `lib/content/build-page.ts` assigns them from title and categories.
- Weather descriptions for MET's symbol codes.

### Lists and filters

- `components/filter-controls.tsx`: "{nivå} og lettere. Steder uten nivå er skjult."
- Search placeholders and empty states in `components/overview/overview-view.tsx`.
- Short tab names on phones: Steder, Vrak, Klubber, Kunnskap (`lib/filters.ts`).

### Editing

- `components/edit/editor.tsx`: the "Slik skriver du" help list, the save bar and its error messages.
- `app/wiki/[slug]/historikk/page.tsx`: "Nyeste først. Gjenopprett lager en ny versjon, så ingenting slettes."
  - Row labels: "Første versjon" and "Importert" for the imported text, "Uten kommentar", "Nå".
  - Automatic restore comments: "Tilbake til den første versjonen" and "Tilbake til versjon n".
- `components/edit/restore-button.tsx`: "Ja, gjenopprett", "Gjenoppretter …", and its error message.
- `app/api/pages/[slug]/route.ts`: the save errors (too long, empty, not from the site, too many saves, stale version, not set up).

### Other

- `components/site-header.tsx`: the brand and the nav (Kart, Oversikt, Om).
- `app/not-found.tsx`: "Siden finnes ikke" and one sentence.
- Page titles and descriptions for search engines: `app/layout.tsx`, `/om`, `/oversikt`. Place pages use their own excerpt.
- Data, not prose:
  - `lib/towns.ts` holds the 48 towns that drive times start from.
  - `lib/cmas.ts` maps the wiki's levels to CMAS.

## Removed in this round

- `/om`:
  - Where the content came from and how facts were extracted.
  - "sist endret i arkivet" and the link to the original.
  - How to use Kart and Oversikt.
  - The long levels explanation (NDF, CMAS P1, why warnings appear, how the filter works).
  - The long definitions of Dybde, Adkomst, Kjøretid, Gange and Forhold, now shortened to the definitions above.
  - The general safety advice paragraph ("Alt her er veiledende …").
  - The NDF contact line.
- Place and article pages:
  - The provenance line "Fra Dykkepedia-arkivet, sist endret …" and the "Originalsiden" link. "Sist endret" now comes from the page history.
  - The note explaining a level mismatch between the infobox and the categories.
  - The advice sentences under Dykkeforbud, Ikke dykkbart and the unknown-position warning.
  - "Planlegg etter din egen …" under the depth warning.
  - The conditions intro ("Vær, sjø og tidevann for posisjonen.").
  - The run-off advice about fresh water and visibility. Only the rainfall fact remains.
  - The walk caption "Ingen gange fra land".
- `lib/cmas.ts`: the authored level descriptions, replaced by the category-page wording. The PADI equivalents and wiki labels were also removed.
- `/oversikt`: the intro paragraph.
- Filters: "Viser steder der den letteste delen passer for …", rewritten as the fact above.
- 404 and the editor help: two mentions of "arkivet".

## Removed in the distill pass (2026-12-03)

- The "Stort kart" button on each place's map. "Planlegg" opens the same full-screen view, and Flytt/Tegn switch inside it.
- The "Norgeskart" link beside the coordinates. The map beside each place already shows Kartverket's map and sea depth. "Rute" stays.
- The category chips at the bottom of place and article pages. They repeated the region, kind and tags. Category links inside the page text still work.
- The second "Rediger siden" link at the bottom of each page. The Rediger button at the top stays, as do "Sist endret" and Historikk.
- The Kart, Oversikt and Om links in the site footer, which repeated the header.
- Shortened wording: the 404 sentence, the history intro, the level filter note, the editor help, the save rate-limit error, and on `/om` the Nivåer, Dybde, Beregnede tall and Kontakt sentences.
