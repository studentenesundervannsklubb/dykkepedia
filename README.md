# Dykkepedia

Dykkepedia er et kart og en wiki over dykkesteder, vrak, dykkeklubber og
dykkebutikker i Norge. Dykkepedia ble startet i 2008, og dette er neste
versjon: sidene, bildene og historikken fra forrige versjon av Dykkepedia er
med videre, og alle kan redigere. Siden ligger på
<https://scuba-smoky.vercel.app> (adressen kan endre seg) og er bare
tilgjengelig i Norge.

Koden er fri programvare under AGPL-3.0. Innholdet, tekst og bilder, er under
CC BY-NC-SA 3.0, slik det har vært i tidligere versjoner av Dykkepedia. Navnet
og logoen er ikke en del av noen av lisensene. Se [NOTICE.md](NOTICE.md).

Vil du rette eller legge til et dykkested, gjør du det på siden selv. Bidrag
til koden er velkomne: se [CONTRIBUTING.md](CONTRIBUTING.md). Sikkerhetsfeil
meldes privat: se [SECURITY.md](SECURITY.md).

---

## What it is

Dykkepedia is a map and wiki of Norwegian dive sites, wrecks, dive clubs and
shops. It began in 2008; this repository is its next version, which carries
over the pages, pictures and edit history of the earlier version of Dykkepedia
(at dykkepedia.com) and lets anyone edit. Everything readers see is in
Norwegian (bokmål).

- A map of every place, with sea depth from Kartverket up close.
- Place pages with facts, pictures, conditions (weather and sea forecast,
  tides, recent sea temperature) and drive time from the nearest towns.
- Editing on the page itself, with every version kept, compared and
  restorable; discussions; profiles of everyone who has written or uploaded.
- Check-ins with photos, votes and comments, a feedback form, and a
  moderation page for the people who run the site.

The live site is <https://scuba-smoky.vercel.app> (the address may change).
Anyone may read it, but it can only be edited from Norway (`proxy.ts`); from
elsewhere the editing pages show a short notice. Running it locally has no
such limit.

## Stack

- [Next.js](https://nextjs.org) 16 (App Router), React 19, TypeScript, Tailwind CSS
- [Bun](https://bun.sh) for packages and scripts, Vitest for tests
- [Turso](https://turso.tech) (libSQL) in production; SQLite files locally
- [MapLibre GL JS](https://maplibre.org) for the map, [Tiptap](https://tiptap.dev) for the editor
- Hosted on Vercel

## Run it locally

You need Bun and Node.js 20.9 or newer.

```sh
bun install
bun run dev
```

Then open <http://localhost:3000>.

No environment variables are needed. Without them the site reads its pages
from `content/`, and keeps everything visitors write (edits, votes, comments,
check-ins, feedback) in `data/edits.sqlite`, created on first use. The
variables, all optional locally, are listed with their meaning in
[`.env.example`](.env.example); copy it to `.env.local` to set them. To use
`/moderering` locally, set `MODERATION_TOKEN` to at least 16 characters.

Picture bytes are not in the repository (see "Data"). To have them, download
the public data dump and put it where the site looks for pictures:

```sh
gh release download data-2026-12-05 -R studentenesundervannsklubb/dykkepedia
zstd -d dykkepedia-data-2026-12-05.sqlite.zst -o data/dykkepedia.sqlite
```

Without it the pages, map, search, history and editor work, but pictures don't
load: the `/media/...` route has no `media_files` table to read from.

## Data

- `content/docs.json`: every imported page as a structured document
  (`lib/doc/page-doc.ts`). Edits made on the site are stored in the
  database's `revisions` table and laid over these documents when a page is
  rendered (`lib/content/live.ts`).
- `content/archive/`: what the earlier version of Dykkepedia had besides its
  pages' current text: page histories, older versions, discussions,
  contributors and their user pages, project pages, and facts about every
  picture.
- `content/media.json`, `redirects.json`, `display-copies.json`: indexes of
  pictures, old page names and resized picture copies.
- `content/enrichment.json`: county, municipality and drive times for the
  imported places (`bun run content:enrich`, from Geonorge and OSRM).
- Pictures: their bytes are in the database's `media_files` table (Turso in
  production; locally `data/dykkepedia.sqlite`).
- `lib/db.ts` creates the tables for what visitors write on first use.

The public data dump (releases `data-<date>`, about 1.6 GB as one SQLite
file) holds what the site keeps in its database and shows to anyone: every
picture of the earlier version, with its camera metadata removed, and the
versions, votes, comments, check-ins and pictures saved on the site, without
visitor ids, feedback to the maintainers or anything hidden. Its `about`
table says when and from what it was made; `scripts/data/public-dump.ts`
makes it and lists what is left out. Licence: as the content (NOTICE.md).

The archive database as imported (the pictures with their original camera
metadata, and the earlier version's wikitext) and the raw archive of the
earlier version (every revision's text, as fetched by
`scripts/wiki/fetch.ts`) are not public: they hold IP addresses, details of
the earlier version's accounts and photographers' contact details that the
site never shows. They are kept in a private repository and are available to
maintainers on request
(maintainers with access: `gh release download old-wiki-2026-12-05 -R
studentenesundervannsklubb/dykkepedia-arkiv`, unpacked into
`data/dykkepedia-com/`, which git ignores). The same goes for that archive's
metadata files (revisions, accounts, the pictures' camera metadata), which
were in this repository until 2026-12-05. `scripts/wiki/`
holds the tools that brought the earlier version's content across
(`docs/old-wiki-sync.md`); they need that archive. Nothing in `data/` or
`scripts/` is deployed.

## Checks

```sh
bun run typecheck
bun run lint
bun run test
bun run content:check   # when content/ or the document model changes
```

`bun run build` makes a production build.

## Deploying

For maintainers with access to the Vercel project: `scripts/deploy.sh`
deploys a clean copy of the committed `HEAD` to production as one archive
upload, then smoke-test the live site. Before a deploy that adds or changes
tables, back up the tables visitors write to.

## Licence

- Code: [GNU Affero General Public License v3.0 only](LICENSE). If you run
  a modified version for others over a network, offer them its source.
- Content (`content/`, and the pictures and edits in the database):
  [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/deed.no),
  credited to its writers through each page's history.
- The Dykkepedia name and logo are not licensed for reuse.

[NOTICE.md](NOTICE.md) has the details, including the licences of the
software, fonts and data services the site uses.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately,
as described in [SECURITY.md](SECURITY.md).
