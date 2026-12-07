# Address search for a position

The owner asked (2026-12-07): "add support for reverse geocoding [an address] to coordinates", with Plura Valley AS's letterhead as the example (Plurdalsveien 1495, 8615 Skonseng). Strictly that is forward geocoding: an address in, a point out.

## Goal

Where a page's position is set (`/ny` and the editor's side column), an address can be typed or pasted, and choosing it moves the pin there. A whole pasted letterhead works: name, street, postcode, country and organisation number.

## Done when

- Pasting the owner's four lines on `/ny` and on `/wiki/Plura/rediger` gives 66.28217 N, 14.73153 Ø, at desktop and phone widths, in Chrome, with a real paste.
- Typing part of an address («Plurdalsv») lists addresses; one that doesn't exist says so.
- `tests/address.test.ts` passes without network (a recorded Geonorge answer); typecheck, lint and test pass.
- Geonorge's addresses are credited on `/om` and in `NOTICE.md`.

## Decisions

- 2026-12-07. Kartverket's address register through Geonorge (`ws.geonorge.no/adresser/v1/sok`): free, no key, CC BY 4.0, the same provider as the place names in the header search. Asked from our own route (`app/api/adresser`), as `/api/steder` does, so the visitor's browser talks only to the site and answers are cached a day.
- 2026-12-07. Only in the position field. The header search and the contact fields are left as they are.
- 2026-12-07. A paste that finds exactly one address chooses it at once; anything else waits for a choice. Enter never submits the page's form from this field.
- 2026-12-07 (owner). Plura's position is not set from this address: the point is the dive centre's building, and a dive site's position is where one enters the water. The owner places Plura.

## Discoveries

- Geonorge's `sok` finds nothing for a half-typed word («Plurdalsv»: 0 hits) unless the word ends in `*`; every word gets one (`addressSearch`), and the full address still gives exactly the one hit.
- The whole pasted block as one search gives 0 hits: the name, «Norway» and the organisation number have to go first (`addressQuery`). A one-line `<input>` joins pasted lines, so the field reads the paste event to keep them.
- The first page is `side=0` (the place-name API's is `side=1`), and the point is `representasjonspunkt.lat`/`.lon` with `utkoordsys=4258`.
- Places and municipalities come in capitals («SKONSENG», «RANA»); street names do not. æ, ø and å come back whatever `asciiKompatibel` is.
- The register's point for Plurdalsveien 1495 is marked `stedfestingverifisert: false`: it is the address's representation point, near the building, not a surveyed spot.
