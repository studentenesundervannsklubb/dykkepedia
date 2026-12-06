# SUB-BSI's website in Dykkepedia

## Goal

A proof of concept (owner, 2026-12-06): a club's own website made of Dykkepedia pages, with SUB-BSI's sub-bsi.no as the first. The owner asked to port the site, in tabs, translated to Norwegian, with the English kept behind a switch. It is merged with what Dykkepedia already has on the club. Anyone in Norway can edit it, like the wiki. «Bli medlem» goes to the Spond form, Subnett stays, and the broken intro-dive sign-up is fixed. The club's Google Calendar is the calendar.

Later the same day the owner asked for a subdomain per club, "rendered as a more standard site", for sub-bsi.no to be connected to.

What exists:

- Two articles hold the text: «SUB-BSI klubbsider» (Norwegian) and «SUB-BSI club pages» (English). Each level-2 heading opens a tab (`lib/club-tabs.ts`). They are edited, kept in the history and reverted like any page.
- `/klubb/SUB-BSI[/<tab>]`, and `/klubb/SUB-BSI/en[/<tab>]` in English, show the tabs inside Dykkepedia, under its header (`app/(dykkepedia)/klubb`). Two tabs are added after the club's own:
  - Kalender: the club's public Google Calendar for the next four months, read at most hourly;
  - Dykkesteder: the dive sites and wrecks within 20 km of the club's position on its Dykkepedia page.
  The contact box comes from that page too.
- The club's own hosts get the same pages as a site of its own, without Dykkepedia's header (`app/(klubbside)`, `components/club/own-site.tsx`):
  - which hosts: the names in `hosts` (sub-bsi.no, www.sub-bsi.no) and any host whose first label is the club's path (`sub-bsi.<domain>`, `sub-bsi.localhost`);
  - addresses: `/`, `/kurs`, `/en`, `/en/courses`;
  - its links to Dykkepedia (editing, history, dive sites, page links in the text) go to Dykkepedia's address (`DYKKEPEDIA_ORIGIN`).
- `/wiki/SUB-BSI` links to the club's pages («Klubbens egne sider»). Both articles stay out of `/oversikt` and the title search; the English one also stays out of the full-text search.

## Checks

- `bun run test`: `tests/club-site.test.ts` covers tabs and slugs, the calendar's recurrences, moved and cancelled dates and all-day events, the host rewrites, and the links to Dykkepedia.
- On a production build (`next start`):
  - `/klubb/SUB-BSI`, each tab, and `/en` answer 200; a first tab's own slug redirects to the site's address.
  - `http://sub-bsi.localhost:3000/`, `/kurs`, `/en/courses` and `/kalender` answer 200 with the club's own layout, and an unknown page answers 404 with the club's 404.
  - `/robots.txt`, the icons, `/_next/…` and `/media/…` on the club's host are Dykkepedia's own.
  - `/klubbside/…` at Dykkepedia's address redirects to `/klubb/…`.
  - Checked at 1280 px, at 390 px, and with classic scrollbars, where the page scrolls inside `[data-page]`.
- Live: the same on `scuba-smoky.vercel.app/klubb/SUB-BSI`. The club's own host is checked once a domain is added to the Vercel project.

## Decisions

- 2026-12-06: the tabs are an article's level-2 headings, so there is no new page kind and no change to the document format (`DOC_VERSION`). Editing, history, revert, moderation and the data dump work unchanged.
- 2026-12-06 (owner): Norwegian first, English behind a switch; editable by anyone in Norway; «Bli medlem» to Spond, Subnett kept, the intro-dive link fixed.
- 2026-12-06: the Norwegian text is the club's own, from its earlier site sub.w.uib.no (archived in the Wayback Machine up to mid-2025), updated with the facts of today's English site: address, prices, Spond and schedule. Only what is new since then is translated: the welcome, Spond membership, getting involved and support. The history is Dykkepedia's own text. Prices are kept as the club gives them. The safety rules are linked as the club's PDF, in English.
- 2026-12-06: a club's own host is routed in `next.config.ts` (`rewrites().beforeFiles` with a host condition), not in `proxy.ts`. Vercel resolves rewrites without running a function, and the pages stay cached (ISR) like `/klubb`. `beforeFiles` is needed so the host's `/` isn't Dykkepedia's front page. Dykkepedia's pages moved into the route group `app/(dykkepedia)` so the club's site has no Dykkepedia header; the root layout keeps only the document.
- 2026-12-06: no domain was added to the Vercel project. That is outside the repository, and the name is the owner's choice (see Blocked).

## Discoveries

- sub-bsi.no's «Norsk» was never published. The site is Squarespace with its multilingual feature (Weglot), set to English and Norwegian, but no Norwegian page exists: the language link points to `#`. Any translations there are in the club's Squarespace account. The club's own Norwegian text is on the archived sub.w.uib.no.
- The club's Google Calendar has a public iCal feed but is barely used: weekly club dives ended in mid-2024, SUBpub in February 2026, and only yearly days remain (7 in the coming year). Club dives are in a Google Sheet. The board must add events for the calendar tab to be useful.
- Spond has no open API and no feed for a group's events; it syncs only invited events into each member's own calendar.
- The CMAS P2 interest form answers 401 when not signed in. It may be limited to UiB accounts, as the club has it.
- `/wiki/SUB-BSI` was from 2021: website `sub.uib.no`, address Damsgårdsveien 113 with that position, «Styret» as the phone, four dives a week. The club is at Alvøveien 130, 5179 Godvik (Kartverket's address register: 60.35493, 5.18914).
- Next 16.2, `next start`: a rewrite of `/` to an optional catch-all gives the route the whole rewritten path as its parameter (`tab = "klubbside/SUB-BSI/_"`), where `/en` gets `"en"`. The front page is rewritten to the tab `_`, which no heading gives, and the route accepts both forms (`addressOf` in the route).
- Moving pages into a route group changes the patterns `revalidatePath` takes: a pattern names the route's file path, group included (`/(dykkepedia)/klubb/[club]/[[...tab]]`). Concrete paths (`/wiki/x`) are unchanged.
- A dynamic route without `generateStaticParams` was rendered on every visit (ƒ in the build); an empty list makes it render on the first visit and be kept (●).
