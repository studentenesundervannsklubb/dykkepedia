# Collaborative editing and multiplayer: options and a plan (roadmap item 16)

Written 2026-12-05, from research only. Nothing in the product was changed. Every phase below falls outside the agreed batch, so each one needs the owner's go-ahead before work starts. Sources are numbered [n] at the end. All were read on 2026-12-05, and anything marked *unconfirmed* could not be checked that day.

## Summary

- **The need is small so far.** The newest backup of the visitor tables (`data/backups/edits-2026-12-05-before-feedback.sqlite`) holds 1 page revision and 0 comments. That covers the two days since editing opened. Two people saving the same page at once has probably not happened yet.
- **Turso is storage, not a realtime layer.** "Turbo" most likely means Turso, and Turso offers no live notifications and no CRDTs. Its sync gives every client database access (§1).
- **Correction to the brief: Vercel Functions can now hold WebSockets** [1]. They still don't solve "rooms": two editors of the same page can land on different instances, so the editors need Redis or another stateful host between them.
- **Recommendation:**
  - **Phase 1:** merge on save plus «noen andre redigerer», with no new service.
  - **Phase 2:** share a dive plan by link, with no new service.
  - **Phase 3:** live co-editing only after the visual editor (item 9) lands, and only if Phase 1's conflict count shows a need. If it comes to that, use Yjs with Tiptap's MIT Collaboration extension, relayed through Cloudflare Durable Objects pinned to the EU (free plan). The browser saves through today's save route, so `validate.ts` and the append-only revisions don't change.

## 1. "Turbo" and Turso

**"Turbo".** The only Turbo in the repository is Turbopack, Next's bundler (`next dev --turbopack` in `package.json`), and it has nothing to do with collaboration. Turborepo is a monorepo build tool, so it doesn't apply either. Hotwire Turbo Streams pushes server-rendered HTML to Rails-style apps over WebSocket or SSE. The idea ("the server tells the page it changed") is what Phase 1 does by polling, but the library doesn't fit a React/Next app.

**What Turso offers:**

- **Turso Sync** (`@tursodatabase/sync`; `@tursodatabase/sync-wasm` 0.8.4 for browsers) [5][6][7]:
  - Each client keeps a local copy of a database and syncs it with explicit `push()` and `pull()`.
  - A pull can long-poll until changes arrive.
  - Conflicts are settled by "the last push wins". There is no CRDT and no subscription API.
  - Partial sync is "still marked experimental" (blog, 2026-11-16 [7]). The 2025 launch was a beta in which clients could sign in only through Clerk or Auth0 [6].
  - Every client connects with a database token [5][7]. Anonymous visitors would then write straight into the production database, past `lib/doc/validate.ts`, `lib/guards.ts` and the append-only rule. That rules it out.
  - *Unconfirmed:* whether Sync works with the existing libSQL database.
- **Change data capture** is part of the new Turso engine. It records changes in a `turso_cdc` table, and the blog recommends "a polling loop with a watermark" to read them (2026-11-05 [8]).
- **Embedded replicas** are read copies for servers.

Turso is joining Supabase (announced 2026-10-02), with "deeper integration in the coming months" and nothing said about realtime [9]. The plan the brief calls "Starter" is named "Free" on Turso's pricing page: 5 GB and 10 M rows written a month [10]. The heartbeats and plans proposed below barely register against that.

## 2. Use cases, ranked for a small volunteer wiki

| # | Use case | Value here | Version that needs no new service |
|---|---|---|---|
| 1 | Two people save the same page and the second gets 409. Today the editor says to open the newest version in a new tab and type the change again | High when it happens, rare today | A three-way merge on the server, per section and per fact |
| 2 | Presence: «noen andre redigerer denne siden nå» | Medium, and it prevents case 1 | A heartbeat every 30 s while the editor is open |
| 3 | A group shares a dive plan for a dive | Medium to high for clubs and buddy pairs; the only truly multiplayer case | A «Del planen» link (a stored snapshot). Drawing together live adds little, because groups talk in chat while one person draws |
| 4 | Several people type in one page at once (Google Docs style) | Low now; perhaps a club «dugnad» | None; this needs a live service (Phase 3) |
| 5 | Comments, check-ins and «Siste endringer» update live | Low | Refetch when the tab gets focus, plus polling every 60 s |
| 6 | Live discussion or chat | Not worth it: discussion pages are wiki pages (item 4), and a chat needs moderation nobody has time for | None |

## 3. Options

| Option | Runs where | Tiptap 3 fit | Anonymous visitors, Norway-only | EU data | Cost at our scale | Lock-in | Verdict |
|---|---|---|---|---|---|---|---|
| 0. Do nothing | – | – | – | – | $0 | – | The comparison point (§5) |
| **A. Merge on save + polling** | Today's Vercel + Turso | Unchanged | Same guards and `proxy.ts` | Yes (dub1, aws-eu-west-1) | $0 | None | **Recommended first** |
| B. Turso Sync / CDC [5–8] | Browser ↔ Turso | Rows only, no text merging | Database token per client | Yes | Free plan | Turso | **Ruled out** |
| C. Vercel Functions WebSockets + Yjs [1–4] | Vercel (dub1), plus Redis between instances | Yjs, Hocuspocus as a library | Upgrade passes `proxy.ts` and carries the visitor cookie | Yes | See note 1 | Low | Not now |
| D. Hocuspocus, self-hosted [12] | A small always-on EU server | Tiptap's own (MIT, v4.9.0, 2026-11-20) | Token from a Next route | Yes | A small VM, a few €/month (*price not checked*), plus patching and monitoring | Low | Mature; upkeep is the cost for volunteers. `y-websocket` (MIT) is the bare-bones version of the same, with fewer hooks |
| **E. Cloudflare Durable Objects + `y-partyserver`** [13–15] | Cloudflare Workers, a new account | Yjs: `YProvider` + Collaboration extension | Token from a Next route | Yes, with `jurisdiction("eu")` [15] | See note 2 | Low | **Recommended for Phase 3** |
| F. Tiptap Collaboration Cloud [11] | Tiptap, US or EU region | Native | JWT from a Next route | Yes | Start $59/mo ($49 yearly), 500 cloud documents, 30-day trial, no free plan | Medium | Mature, but too costly; 1,232 pages > 500 documents unless rooms are deleted after each save |
| G. Liveblocks [16–18] | Liveblocks (Cloudflare + AWS us-east-1) | `@liveblocks/react-tiptap`, Yjs by default | `identifyUser` from a Next route (a random visitor id is *unconfirmed*) | EU lock is Enterprise only [17] | See note 3 | Medium | Mature. **Fallback** if the owner wants no Cloudflare account |

Notes to the table:

1. **Vercel WebSockets [1]–[4].**
   - Status: Vercel's docs say "all plans" [1], a Vercel KB guide says public beta [4], and a community post says GA, so *conflicting*.
   - Hobby: sockets close after 300 s [2], so clients reconnect constantly. Memory is billed while a socket is open; Hobby includes 360 GB-h at a fixed 2 GB, and going over pauses **the whole site** [3].
   - Pro: about $0.014/GB-h in Dublin [3].
2. **Cloudflare Durable Objects (Workers Free) [14].**
   - Limits: 100,000 requests a day (incoming WebSocket messages count 20 to 1), 13,000 GB-s a day and 5 GB of SQLite.
   - Over a limit, only live editing fails until 00:00 UTC; the site and normal saves are unaffected.
   - Idle sockets can hibernate and cost nothing, but whether `y-partyserver` uses hibernation is *unconfirmed*.
   - `y-partyserver` (Cloudflare, ISC, 2.2.0) gives `YServer extends DurableObject` with `onLoad` and `onSave` hooks [13]. Hocuspocus v4 also runs on Workers [12]; whether it runs inside a Durable Object is *unconfirmed*.
3. **Liveblocks Free [16].** 500 active rooms a month, 10 connections per room, Liveblocks branding required, blocked (not billed) over caps. Pro costs $30/mo.

Not shortlisted:

- **Y-Sweet:** Jamsocket joined Modal on 2025-07-10, jamsocket.com now redirects there, and Y-Sweet's last commit was 2025-12-04 [19].
- **Ably, Pusher and Supabase Realtime** do presence and pub/sub only, with no document merging. At this scale they would do what polling already does [20–22]. Free tiers:
  - Ably: up to 500 MAU (*other limits unconfirmed*).
  - Pusher: 200k messages a day and 100 connections (*EU cluster unconfirmed*).
  - Supabase: 200 connections and 2 M messages a month, EU regions, and projects pause after a week idle.
- **Convex `prosemirror-sync`** needs Convex as the backend [23]; **Liveblocks LiveText** is more Liveblocks lock-in [24].
- **`prosemirror-collab` over HTTP polling** would use a large share of Hobby's 1 M monthly invocations if it polled fast enough to feel live [3].

## 4. How a live session maps back to `PageDoc` (Phase 3 design)

1. **Room and fragments.** One room per page slug, holding one `Y.Doc`. Each Tiptap editor binds to its own fragment through the Collaboration extension's `field` option [11]. The fragment names are the keys `lib/doc/edit-state.ts` already uses: `section:<key>`, `imageCaption`, `parking`, `notes`, `fact:<id>`. StarterKit's `undoRedo` is turned off, and Yjs undo takes over [11].
2. **Facts sync too.** Otherwise the saver's local facts silently overwrite a co-editor's.
   - The `Draft` moves into a `Y.Map`, one whole value per field, with the last writer winning.
   - Fact rows get stable random ids. Today's `f0, f1…` come from list positions and would collide.
3. **The room is seeded once, from a signed seed.** If two clients each fill an empty document, the text appears twice. The token route builds the seed from the newest revision with `startEditing` and the schema in `lib/doc/tiptap.ts`. It returns the seed signed with a secret the room shares. The room applies the first correctly signed seed, and only while it is empty.
   - The room never calls the site. `proxy.ts` would refuse Cloudflare's addresses, as it once refused Vercel's image resizer, so that file stays as is.
   - `lib/doc` stays in the Next app; the Worker only relays bytes.
4. **The browser commits, not a server snapshot.**
   - On «Lagre», the browser assembles the document from the shared state with `finishEditing` and POSTs it to the existing `/api/pages/[slug]` with `parent` = the room's base revision. `validate.ts` runs and one append-only revision is written.
   - The saver writes the new id into the room (`meta.base`), so the next save by anyone gets no 409.
   - The server-snapshot alternative (the realtime host writes revisions itself) would need `validate.ts`, the media index and the page resolver outside the app. Item 9 requires that validation, the save API and the round-trip check stay, which this design keeps.
   - There are no automatic revisions. Unsaved work stays in Durable Object storage for 24 h, so Turso's 5 GB is not used for it.
5. **Access.** A host outside Vercel is not covered by `proxy.ts` (Norway-only) or by the rate limits in `lib/guards.ts`. A same-origin route behind both therefore issues a signed token for 10 minutes, holding slug, visitor id and an optional name.
   - Per room: at most 8 connections, a document size cap (`MAX_DOC_LENGTH`), and caps on message rate and size.
   - Per visitor: a cap on tokens per hour.
   - Kill switch: `LIVE_EDITING=0`.
6. **New risk: co-editors see each other's content before it is validated.** Reading `components/edit/node-views.tsx`, `lib/doc/tiptap.ts` and `lib/media-url.ts`, this is what a peer's content can make your browser do:
   - Show any text and marks. Links can't be followed while editing (`openOnClick: false`).
   - Show any picture or table as a fake locked block. Pictures only load from the site's own `/media/` paths.
   - Videos are shown in the editor as an address only, not as a player.
   - No path to running a script was found, since React renders everything.
   - Mitigation: the editor shows a remote locked block only if it is identical to one in the base revision, the same rule `validate.ts` applies. Anything else shows as «Denne blokken kan ikke vises, og fjernes når siden lagres». «Forlat økten» drops back to editing alone (Phase 1 merge).
7. **Offline and outside saves.** Yjs merges offline edits on reconnect. A save from outside the room (restore, an old tab) shows as a base mismatch, and the room offers to reload.

## 5. Recommended plan

**Baseline, do nothing.** It costs nothing. When a conflict happens, the second writer types the change again in a new tab. With 1 revision to date that is acceptable, but it gets worse as the site becomes known, and the one person it hits is a volunteer.

**Phase 1: merge on save, «noen andre redigerer», and counting conflicts.** About 3–4 days, no new service.

- **Merge.** When `parent` ≠ newest, the route loads three versions: the base (`revisionDoc`, or the imported document when `parent` is null), the newest, and the submitted one. It runs each through `startEditing` and compares them key by key in the editor's key space.
  - Footnote text sits on the footnote node and gets its number only on save (`NoteCollector`). A section nobody touched therefore compares equal even when the other side added notes elsewhere (checked in `lib/doc/tiptap.ts` and `edit-state.ts`).
  - Fact rows are matched by `key`: no page in `content/docs.json` repeats a key (checked, 1,234 pages). The form can create a repeat, and then the whole fact list counts as one key.
  - If only one side changed a key, that side is taken. The merged document is checked with `validateDoc` (`base` = the newest version, so the first writer's values pass unchanged) and saved with `parentId` = newest.
  - If both sides changed the same key differently, the route still answers 409, names those keys and keeps the writer's text. The editor shows the other change marked, reusing `lib/doc/diff.ts` from item 7.
  - The same route saves discussion pages, so they are covered too.
  - Touches: new `lib/doc/merge.ts`, `app/api/pages/[slug]/route.ts`, `components/edit/page-editor.tsx`.
- **Presence.** A table `editing_now (slug, visitor, started_at, seen_at)` and a route `POST /api/pages/[slug]/redigerer`.
  - The editor sends a heartbeat every 30 s and a `sendBeacon` on leaving. Rows older than 2 minutes are ignored.
  - The answer gives the number of other editors and the newest revision id, so the warning comes before saving, not after.
  - Rate-limited with `lib/guards.ts`.
- **Count conflicts.** Record merged and refused saves, so Phase 3 is decided by numbers.
- **Proposed text** (to be listed in `docs/authored-content.md`):
  - «Noen andre redigerer denne siden nå.»
  - «Siden ble lagret av noen andre mens du redigerte. Endringene dine blir slått sammen når du lagrer.»
  - «Lagret. Endringene til den andre er tatt med.» with «Se hva som ble slått sammen» (the item 7 comparison).
  - «Noen andre har endret {seksjon} mens du redigerte. Teksten din står under, så du kan kopiere den inn.»
- **Risks:**
  - A clean merge saves a page that neither writer previewed. The message above links to the comparison.
  - A merge can be right key by key and wrong in meaning, for example a new depth next to text describing the old one. Wikis live with this.
  - The merged version shows as one save, with the second writer's comment plus «(slått sammen med versjon N)».
- **Tests:**
  - Merge on fixtures: different sections, the same section, fact rows reordered, footnotes on both sides.
  - Extend `content:check`: every page merged with itself as all three versions gives 0 differences.
  - A two-tab save on a preview deploy.
- **Routine:** back up the visitor tables before adding `editing_now` (AGENTS.md), and write a feature note in `docs/`.

**Phase 2: «Del planen».** About 2 days, no new service.

- A table `plans (id, slug, lines_json, visitor, created_at, hidden)`, with `POST /api/planer` and `GET /api/planer/[id]`. The page reads `?plan=` in the browser, so pages stay static.
- Checks: at most 50 lines and 2,000 points, coordinates within 20 km of the place, and only the three colours in `site-map.tsx`. Lines only, no free text. Plans can be hidden in `/moderering`. The link is unlisted, and `proxy.ts` still limits it to Norway.
- A visitor's own plan stays in `localStorage`, as the owner chose on 2026-12-03, and works offline at the dive site. A shared plan shows read-only, with «Kopier til min plan».
- Touches: `components/map/site-map.tsx`, `site-map-canvas.tsx`, a new `lib/plans.ts`, `lib/db.ts` and `/moderering`.
- Text: «Del planen», «Lenken er kopiert. Alle med lenken kan se planen.», «Delt plan», «Kopier til min plan».

**Phase 3: live co-editing.** About 6–10 days, only after item 9 and only if Phase 1's count or the owner calls for it.

- Start with a 1-day trial: `y-partyserver` (or Hocuspocus v4) on Workers in the EU jurisdiction, two browsers, one page.
- Then build §4: a Worker in its own folder deployed with `wrangler`, the token and seed route, the editor binding, and facts in a `Y.Map`.
- New `content:check` gate: every page goes into a `Y.Doc` and back to `PageDoc` with 0 differences.
- A two-client test: edits in different sections and in the same paragraph converge, and nothing is lost across a save.
- What stays: `PageDoc`, `validate.ts`, the save API, append-only `revisions`, and Turso as the only record.
- Risks:
  - Building before item 9 means building twice.
  - A second platform to deploy and watch.
  - The free plan's limits, which fail closed.
- Live drawing of plans could reuse these rooms later, as a `Y.Array` of lines.

**Plan for Phase 3 while building item 9.** Keep the editor's state addressed by the `edit-state.ts` keys, one editor per section, and give fact rows stable ids. Phase 3 then becomes an add-on instead of a rewrite.

## 6. Decisions for the owner

1. **Do Phase 1 (merge on save + «noen andre redigerer») with no new service?** Recommended: yes, as a new item after the current batch.
2. **Should presence show names?** There are no accounts, so «Kari redigerer» needs a typed name. Recommended: anonymous («en annen besøkende»), with an optional name remembered in the browser, as comments do.
3. **Share dive plans by link (a snapshot, read-only for others, lines only, unlisted)?** Recommended: yes.
4. **Live co-editing: when?** Recommended: not now. Decide after item 9, from Phase 1's conflict count (for example, more than a few a month) or a club's request.
5. **If Phase 3, where should the live service run?** Recommended: Cloudflare Durable Objects, EU-pinned, free plan (a new Cloudflare account). The alternatives:
   - Liveblocks Free: no infrastructure, but US data and its branding.
   - Vercel WebSockets: the same platform, but it needs Redis and, on Hobby, risks pausing the site.
6. **Is the Vercel project on Hobby or Pro?** *Unconfirmed*, and it matters only for option C.

## Sources (all read 2026-12-05)

1. Vercel, WebSockets (updated 2026-08-10): https://vercel.com/docs/functions/websockets
2. Vercel, Functions limits: https://vercel.com/docs/functions/limitations
3. Vercel, Fluid compute pricing: https://vercel.com/docs/functions/usage-and-pricing
4. Vercel KB, WebSocket support (says "public beta"; from search results only): https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections
5. Turso Sync docs: https://docs.turso.tech/sync and https://docs.turso.tech/sync/usage
6. Turso, "Introducing Databases Anywhere with Turso Sync" (2025-10-08): https://turso.tech/blog/introducing-databases-anywhere-with-turso-sync
7. Turso, "Turso Sync: Local-First SQLite with Push and Pull" (2026-11-16): https://turso.tech/blog/turso-sync-local-first-sqlite-with-push-and-pull
8. Turso, "Change Data Capture in SQLite, Without the Triggers" (2026-11-05): https://turso.tech/blog/change-data-capture-in-sqlite-without-the-triggers
9. Turso, "Turso is joining Supabase" (2026-10-02): https://turso.tech/blog/turso-is-joining-supabase
10. Turso pricing: https://turso.tech/pricing
11. Tiptap pricing: https://tiptap.dev/pricing. Collaboration extension: https://tiptap.dev/docs/editor/extensions/functionality/collaboration. On npm on 2026-12-05: `@tiptap/extension-collaboration` and `-collaboration-caret` 3.35.1 (MIT), `@tiptap/y-tiptap` 3.3.1, `yjs` 13.6.33.
12. Hocuspocus: https://tiptap.dev/docs/hocuspocus/getting-started/overview ("Runs on Node.js, Bun, Deno, and Cloudflare Workers (since v4)") and https://github.com/ueberdosis/hocuspocus (MIT, v4.9.0 on 2026-11-20; extensions database, sqlite, redis, s3, throttle, webhook)
13. `y-partyserver` README: https://github.com/cloudflare/partykit/blob/main/packages/y-partyserver/README.md
14. Cloudflare Durable Objects pricing: https://developers.cloudflare.com/durable-objects/platform/pricing/
15. Cloudflare Durable Objects data location: https://developers.cloudflare.com/durable-objects/reference/data-location/
16. Liveblocks pricing: https://liveblocks.io/pricing
17. Liveblocks data storage: https://liveblocks.io/docs/platform/data-storage
18. Liveblocks authentication: https://liveblocks.io/docs/authentication. Tiptap guide: https://liveblocks.io/docs/get-started/yjs-tiptap-react
19. Modal, "Jamsocket is joining Modal" (2025-07-10): https://modal.com/blog/jamsocket-is-joining-modal. Repository: https://github.com/jamsocket/y-sweet
20. Ably pricing: https://ably.com/pricing
21. Pusher Channels pricing: https://pusher.com/channels/pricing/
22. Supabase pricing: https://supabase.com/pricing. Regions: https://supabase.com/docs/guides/platform/regions
23. Convex ProseMirror Sync (from search results only): https://github.com/get-convex/prosemirror-sync
24. Liveblocks, LiveText (from search results only): https://liveblocks.io/blog/livetext-a-new-data-type-for-collaborative-text-editing
