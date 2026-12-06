/**
 * What a club site's page shows (lib/club-sites.ts): read once for both the
 * pages in Dykkepedia (/klubb/<club>/…) and the club's own site on its own
 * host (app/(klubbside)).
 */
import { type CalendarEvent, fetchUpcomingEvents } from "@/lib/calendar";
import { type ClubLanguage, type ClubSite, clubSite } from "@/lib/club-sites";
import { type ClubTab, clubTabs } from "@/lib/club-tabs";
import { getLiveEntries, getLivePage } from "@/lib/content/live";
import type { EntryDetail } from "@/lib/content/types";
import { haversineKm } from "@/lib/geo";

/** The tabs added after the club's own: the calendar and the dive sites nearby. */
export const ADDED_TABS = {
  calendar: { nb: { slug: "kalender", title: "Kalender" }, en: { slug: "calendar", title: "Calendar" } },
  sites: { nb: { slug: "dykkesteder", title: "Dykkesteder" }, en: { slug: "dive-sites", title: "Dive sites" } },
} as const;

/** How far from the club the dive sites tab looks. */
export const NEARBY_KM = 20;

export type NearbySite = { slug: string; title: string; kind: "dive_site" | "wreck"; km: number };

export type ClubContent =
  | { kind: "page"; blocks: ClubTab["blocks"] }
  | { kind: "calendar"; events: CalendarEvent[] | null }
  | { kind: "sites"; sites: NearbySite[] | null };

/** What an address asks for: the site, the language and the tab (null for the first). */
export type ClubAddress = { site: ClubSite; language: ClubLanguage; requested: string | null };

/** The address's parts, as the routes get them: the club, then "en" for English, then the tab. */
export function clubAddress(club: string, tab: string[] = []): ClubAddress | null {
  const site = clubSite(decodeURIComponent(club));
  if (!site) return null;
  const language: ClubLanguage = tab[0] === "en" ? "en" : "nb";
  const rest = language === "en" ? tab.slice(1) : tab;
  if (rest.length > 1) return null;
  return { site, language, requested: rest[0] ? decodeURIComponent(rest[0]) : null };
}

async function livePage(slug: string): Promise<EntryDetail | null> {
  const live = await getLivePage(slug);
  return live && !("redirect" in live) ? live.page : null;
}

/** The tabs of a language: the club's own, then the calendar (if the club has one) and the dive sites. */
async function tabsOf(site: ClubSite, language: ClubLanguage) {
  const page = await livePage(site.pages[language]);
  if (!page) return null;
  const added = [...(site.calendar ? [ADDED_TABS.calendar[language]] : []), ADDED_TABS.sites[language]];
  const own = clubTabs(page.blocks, added.map((tab) => tab.slug));
  return { page, own, all: [...own.map(({ slug, title }) => ({ slug, title })), ...added] };
}

/** The tab an address asks for, for the page's title; null when there is none. */
export async function clubTabTitle({ site, language, requested }: ClubAddress): Promise<string | null> {
  const tabs = await tabsOf(site, language);
  const tab = tabs ? (requested ? tabs.all.find((item) => item.slug === requested) : tabs.all[0]) : null;
  return tab?.title ?? null;
}

async function nearbySites(club: EntryDetail | null): Promise<NearbySite[] | null> {
  if (!club || club.lat === null || club.lon === null) return null;
  const { lat, lon } = club;
  return (await getLiveEntries())
    .flatMap((entry): NearbySite[] => {
      if ((entry.kind !== "dive_site" && entry.kind !== "wreck") || entry.lat === null || entry.lon === null) return [];
      const km = haversineKm(lat, lon, entry.lat, entry.lon);
      return km <= NEARBY_KM ? [{ slug: entry.slug, title: entry.title, kind: entry.kind, km }] : [];
    })
    .sort((a, b) => a.km - b.km);
}

export type ClubPage = {
  tabs: Array<{ slug: string; title: string }>;
  current: { slug: string; title: string };
  /** The club's Dykkepedia page, for its name and contact facts. */
  club: EntryDetail | null;
  /** The article with the tabs, for the edit and history links. */
  pageSlug: string;
  /** Whether the other language has pages. */
  hasOther: boolean;
  content: ClubContent;
};

/**
 * The page at an address. "first" when the address names the first tab, whose address is the site's own (the route
 * redirects there); null when there is no such page.
 */
export async function loadClubPage({ site, language, requested }: ClubAddress): Promise<ClubPage | "first" | null> {
  const tabs = await tabsOf(site, language);
  if (!tabs || tabs.all.length === 0) return null;
  const current = requested ? tabs.all.find((tab) => tab.slug === requested) : tabs.all[0];
  if (!current) return null;
  if (requested && current === tabs.all[0]) return "first";

  const club = await livePage(site.club);
  const hasOther = (await livePage(site.pages[language === "en" ? "nb" : "en"])) !== null;
  let content: ClubContent;
  const own = tabs.own.find((tab) => tab.slug === current.slug);
  if (own) content = { kind: "page", blocks: own.blocks };
  else if (site.calendar && current.slug === ADDED_TABS.calendar[language].slug) content = { kind: "calendar", events: await fetchUpcomingEvents(site.calendar.ics) };
  else content = { kind: "sites", sites: await nearbySites(club) };
  return { tabs: tabs.all, current, club, pageSlug: tabs.page.slug, hasOther, content };
}
