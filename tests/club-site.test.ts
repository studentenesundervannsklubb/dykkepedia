// @vitest-environment node
import { getRedirectUrl, getRewrittenUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { upcomingEvents } from "@/lib/calendar";
import { CLUB_SITES, clubHref, clubSite, clubSiteOfClub, clubSiteOfPage, isEnglishClubPage, ownSiteHref } from "@/lib/club-sites";
import { clubTabs, linksToDykkepedia, tabSlug } from "@/lib/club-tabs";
import type { Block } from "@/lib/doc/model";

const heading = (text: string, level: 2 | 3 = 2): Block => ({ type: "heading", level, text, id: text.toLowerCase() });
const paragraph = (text: string): Block => ({ type: "paragraph", content: [{ t: "text", v: text }] });

describe("club tabs", () => {
  it("opens a tab at each level-2 heading, with what follows it, and the lead text in the first", () => {
    const tabs = clubTabs([paragraph("Velkommen."), heading("Klubbdykk"), paragraph("Tirsdag."), heading("Om bunnen", 3), paragraph("Sand."), heading("Støtt oss"), paragraph("Vipps.")]);
    expect(tabs.map((tab) => [tab.slug, tab.title, tab.blocks.length])).toEqual([
      ["klubbdykk", "Klubbdykk", 4],
      ["stott-oss", "Støtt oss", 1],
    ]);
    expect(tabs[0].blocks[0]).toEqual(paragraph("Velkommen."));
  });

  it("gives a page without headings one tab, and an empty page none", () => {
    expect(clubTabs([paragraph("Bare tekst.")])).toEqual([{ slug: "", title: "", blocks: [paragraph("Bare tekst.")] }]);
    expect(clubTabs([])).toEqual([]);
  });

  it("keeps the slugs of the added tabs, and numbers a second heading of a slug", () => {
    const tabs = clubTabs([heading("Kalender"), heading("Medlemskap"), heading("Medlemskap")], ["kalender"]);
    expect(tabs.map((tab) => tab.slug)).toEqual(["kalender-2", "medlemskap", "medlemskap-2"]);
  });

  it("spells headings out as plain letters", () => {
    expect(tabSlug("Bli med & støtt klubben!")).toBe("bli-med-stott-klubben");
    expect(tabSlug("Utstyr og gass – Ærø")).toBe("utstyr-og-gass-aero");
    expect(tabSlug("Café")).toBe("cafe");
    expect(tabSlug("!!")).toBe("fane");
  });
});

describe("club sites", () => {
  it("finds a site by address, page and club, and makes its addresses", () => {
    const site = clubSite("sub-bsi")!;
    expect(site).toBe(CLUB_SITES[0]);
    expect(clubSiteOfPage("SUB-BSI_club_pages")).toBe(site);
    expect(clubSiteOfClub("SUB-BSI")).toBe(site);
    expect(clubSiteOfPage("Spring")).toBeNull();
    expect(isEnglishClubPage("SUB-BSI_club_pages")).toBe(true);
    expect(isEnglishClubPage("SUB-BSI_klubbsider")).toBe(false);
    expect(clubHref(site, "nb")).toBe("/klubb/SUB-BSI");
    expect(clubHref(site, "nb", "kurs")).toBe("/klubb/SUB-BSI/kurs");
    expect(clubHref(site, "en", "courses")).toBe("/klubb/SUB-BSI/en/courses");
    expect(ownSiteHref("nb")).toBe("/");
    expect(ownSiteHref("nb", "kurs")).toBe("/kurs");
    expect(ownSiteHref("en")).toBe("/en");
    expect(ownSiteHref("en", "courses")).toBe("/en/courses");
  });

  it("points links to Dykkepedia's pages and categories at its address, and leaves the rest", () => {
    const blocks: Block[] = [
      {
        type: "list",
        ordered: false,
        items: [
          {
            content: [
              { t: "link", kind: "page", href: "D/S Afrika", c: [{ t: "strong", c: [{ t: "text", v: "Afrika" }] }] },
              { t: "link", kind: "category", href: "Vrak i Hordaland", c: [{ t: "text", v: "vrak" }] },
              { t: "link", kind: "external", href: "https://spond.com/", c: [{ t: "text", v: "Spond" }] },
            ],
            children: [],
          },
        ],
      },
    ];
    const [list] = linksToDykkepedia(blocks, "https://dykkepedia.example") as Extract<Block, { type: "list" }>[];
    expect(list.items[0].content).toEqual([
      { t: "link", kind: "external", href: "https://dykkepedia.example/wiki/D%2FS%20Afrika", c: [{ t: "strong", c: [{ t: "text", v: "Afrika" }] }] },
      { t: "link", kind: "external", href: "https://dykkepedia.example/oversikt?kategori=Vrak%20i%20Hordaland", c: [{ t: "text", v: "vrak" }] },
      { t: "link", kind: "external", href: "https://spond.com/", c: [{ t: "text", v: "Spond" }] },
    ]);
  });
});

describe("a club's own host", () => {
  const visit = (host: string, path: string) => unstable_getResponseFromNextConfig({ url: `https://${host}${path}`, nextConfig, headers: { host } });

  it("is served the club's own site: its own hosts, and <club>.<any domain> with or without a port", async () => {
    expect(getRewrittenUrl(await visit("sub-bsi.no", "/"))).toBe("https://sub-bsi.no/klubbside/SUB-BSI/_");
    expect(getRewrittenUrl(await visit("www.sub-bsi.no", "/kurs"))).toBe("https://www.sub-bsi.no/klubbside/SUB-BSI/kurs");
    expect(getRewrittenUrl(await visit("SUB-BSI.example.no", "/en/courses"))).toBe("https://sub-bsi.example.no/klubbside/SUB-BSI/en/courses");
    expect(getRewrittenUrl(await visit("sub-bsi.localhost:3000", "/en"))).toBe("https://sub-bsi.localhost:3000/klubbside/SUB-BSI/en");
  });

  it("keeps Next's files, the API, pictures and files with an extension (robots.txt)", async () => {
    for (const path of ["/_next/static/chunks/a.js", "/_next/image", "/api/pages", "/media/a/b.jpg", "/bilder/side/1/a.jpg", "/robots.txt", "/icon.svg", "/favicon.ico"])
      expect(getRewrittenUrl(await visit("sub-bsi.no", path)), path).toBeNull();
  });

  it("leaves other hosts alone, and sends /klubbside at Dykkepedia's address to /klubb", async () => {
    expect(getRewrittenUrl(await visit("scuba-smoky.vercel.app", "/kurs"))).toBeNull();
    expect(getRewrittenUrl(await visit("ikke-sub-bsi.no", "/"))).toBeNull();
    expect(getRewrittenUrl(await visit("sub-bsi.no.example", "/"))).toBe("https://sub-bsi.no.example/klubbside/SUB-BSI/_");
    expect(getRedirectUrl(await visit("scuba-smoky.vercel.app", "/klubbside/SUB-BSI/en/courses"))).toBe("https://scuba-smoky.vercel.app/klubb/SUB-BSI/en/courses");
  });
});

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//EN
BEGIN:VTIMEZONE
TZID:Europe/Oslo
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:tirsdag@test
DTSTART;TZID=Europe/Oslo:20261201T170000
DTEND;TZID=Europe/Oslo:20261201T200000
RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261222T225959Z
SUMMARY:Tirsdagsdykk
LOCATION:Alvøveien 130
END:VEVENT
BEGIN:VEVENT
UID:tirsdag@test
RECURRENCE-ID;TZID=Europe/Oslo:20261215T170000
DTSTART;TZID=Europe/Oslo:20261215T180000
DTEND;TZID=Europe/Oslo:20261215T210000
SUMMARY:Tirsdagsdykk (senere)
END:VEVENT
BEGIN:VEVENT
UID:tirsdag@test
RECURRENCE-ID;TZID=Europe/Oslo:20261222T170000
DTSTART;TZID=Europe/Oslo:20261222T170000
DTEND;TZID=Europe/Oslo:20261222T200000
STATUS:CANCELLED
SUMMARY:Tirsdagsdykk
END:VEVENT
BEGIN:VEVENT
UID:stiftet@test
DTSTART;VALUE=DATE:20230315
DTEND;VALUE=DATE:20230316
RRULE:FREQ=YEARLY
SUMMARY:Grunnleggingsdagen
END:VEVENT
BEGIN:VEVENT
UID:pub@test
DTSTART:20261202T190200Z
DTEND:20261202T220000Z
SUMMARY:SUBpub
END:VEVENT
BEGIN:VEVENT
UID:tur@test
DTSTART;VALUE=DATE:20270312
DTEND;VALUE=DATE:20270315
SUMMARY:Helgetur
END:VEVENT
END:VCALENDAR`;

describe("upcomingEvents", () => {
  const from = new Date("2026-12-06T12:00:00Z");

  it("expands recurring events in their time zone, with changed and cancelled dates, and skips what is over", () => {
    const events = upcomingEvents(ICS, from, 120);
    expect(events.map((event) => [event.title, event.start, event.allDay])).toEqual([
      ["Tirsdagsdykk", "2026-12-08T16:00:00.000Z", false],
      ["Tirsdagsdykk (senere)", "2026-12-15T17:00:00.000Z", false],
      ["Helgetur", "2027-03-12", true],
      ["Grunnleggingsdagen", "2027-03-15", true],
    ]);
    expect(events[0]).toMatchObject({ end: "2026-12-08T19:00:00.000Z", location: "Alvøveien 130" });
  });

  it("gives an all-day event its last day, not the day after", () => {
    const events = upcomingEvents(ICS, from, 120);
    expect(events.find((event) => event.title === "Helgetur")).toMatchObject({ start: "2027-03-12", end: "2027-03-14" });
    expect(events.find((event) => event.title === "Grunnleggingsdagen")).toMatchObject({ end: null });
  });

  it("stops at the end of the period, and at max", () => {
    expect(upcomingEvents(ICS, from, 30).map((event) => event.title)).toEqual(["Tirsdagsdykk", "Tirsdagsdykk (senere)"]);
    expect(upcomingEvents(ICS, from, 120, 1)).toHaveLength(1);
  });
});
