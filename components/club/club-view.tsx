/**
 * A club's own pages in Dykkepedia (lib/club-sites.ts, docs/sub-bsi.md):
 * the club's name, its tabs, the open tab, and the club's contact facts from
 * its Dykkepedia page. Norwegian, or English behind a switch.
 *
 * The open tab (`ClubTabContent`) and the contact facts (`ClubContact`) are
 * also the club's own site's (components/club/own-site.tsx).
 */
import { CalendarDays, Globe, History, Mail, MapPin, Pencil, Phone } from "lucide-react";
import Link from "@/components/hover-prefetch-link";
import { TitleBand, PAGE_TITLE_CLASS } from "@/components/detail/parts";
import { WikiContent } from "@/components/wiki-content";
import type { CalendarEvent } from "@/lib/calendar";
import { type ClubLanguage, type ClubSite, clubHref } from "@/lib/club-sites";
import { type ClubContent, NEARBY_KM, type NearbySite } from "@/lib/content/club-page";
import type { EntryDetail } from "@/lib/content/types";
import { formatDistanceKm } from "@/lib/geo";
import { cn } from "@/lib/utils";

export const CLUB_TEXT = {
  nb: {
    other: { label: "English", lang: "en" },
    clubPage: "Klubben i Dykkepedia",
    edit: "Rediger klubbsidene",
    history: "Historikk",
    tabs: "Klubbsider",
    contact: "Kontakt",
    visit: "Besøksadresse",
    post: "Postadresse",
    orgNumber: "Org.nr.",
    calendarFrom: "Fra klubbens Google-kalender, de neste fire månedene.",
    calendarOpen: "Åpne kalenderen",
    calendarAdd: "Legg den til i din kalender (iCal)",
    calendarEmpty: "Ingen hendelser i kalenderen de neste fire månedene.",
    calendarError: "Kalenderen kunne ikke hentes nå. Prøv igjen senere.",
    allDay: "hele dagen",
    sitesIntro: `Dykkesteder og vrak i Dykkepedia innen ${NEARBY_KM} km fra klubben, nærmest først.`,
    sitesNone: "Ingen dykkesteder i nærheten ennå.",
    site: "Dykkested",
    wreck: "Vrak",
    noPosition: "Klubben har ingen posisjon i Dykkepedia ennå.",
  },
  en: {
    other: { label: "Norsk", lang: "nb" },
    clubPage: "The club in Dykkepedia",
    edit: "Edit these pages",
    history: "History",
    tabs: "Club pages",
    contact: "Contact",
    visit: "Visiting address",
    post: "Postal address",
    orgNumber: "Org. no.",
    calendarFrom: "From the club's Google Calendar, for the next four months.",
    calendarOpen: "Open the calendar",
    calendarAdd: "Add it to your calendar (iCal)",
    calendarEmpty: "No events in the calendar in the next four months.",
    calendarError: "The calendar could not be read just now. Please try again later.",
    allDay: "all day",
    sitesIntro: `Dive sites and wrecks in Dykkepedia within ${NEARBY_KM} km of the club, nearest first. The pages are in Norwegian.`,
    sitesNone: "No dive sites nearby yet.",
    site: "Dive site",
    wreck: "Wreck",
    noPosition: "The club has no position in Dykkepedia yet.",
  },
} as const;

type Props = {
  site: ClubSite;
  language: ClubLanguage;
  /** The club's Dykkepedia page, for its name and contact facts. */
  club: EntryDetail | null;
  /** The article with the tabs, for the edit and history links. */
  pageSlug: string;
  tabs: Array<{ slug: string; title: string }>;
  current: { slug: string; title: string };
  /** The other language's first tab, for the switch; null when there is none. */
  otherHref: string | null;
  content: ClubContent;
};

export function ClubView({ site, language, club, pageSlug, tabs, current, otherHref, content }: Props) {
  const text = CLUB_TEXT[language];
  const pageHref = `/wiki/${encodeURIComponent(pageSlug)}`;
  return (
    <article className="w-full pb-16" lang={language === "en" ? "en" : undefined}>
      <TitleBand>
        <h1 className={PAGE_TITLE_CLASS}>{club?.title ?? site.club.replaceAll("_", " ")}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{site.name[language]}</p>
        <p className="mt-5 flex flex-wrap gap-2">
          {otherHref ? (
            <Link href={otherHref} lang={text.other.lang} hrefLang={text.other.lang} className={BUTTON}>
              <Globe className="size-4" aria-hidden />
              {text.other.label}
            </Link>
          ) : null}
          <Link href={`/wiki/${encodeURIComponent(site.club)}`} className={BUTTON}>
            {text.clubPage}
          </Link>
          <Link href={`${pageHref}/rediger`} className={BUTTON}>
            <Pencil className="size-4" aria-hidden />
            {text.edit}
          </Link>
          <Link href={`${pageHref}/historikk`} className={BUTTON}>
            <History className="size-4" aria-hidden />
            {text.history}
          </Link>
        </p>
      </TitleBand>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <nav aria-label={text.tabs} className="no-scrollbar -mx-4 mt-4 flex gap-0.5 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:gap-1 sm:px-0">
          {tabs.map((tab, index) => (
            <Link
              key={tab.slug || index}
              href={clubHref(site, language, index === 0 ? null : tab.slug)}
              aria-current={tab.slug === current.slug ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-2.5 text-sm font-semibold no-underline transition-colors sm:px-3",
                tab.slug === current.slug ? "border-accent text-ink" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.title || site.club}
            </Link>
          ))}
        </nav>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0 max-w-3xl">
            {current.title ? <h2 className="font-display text-2xl font-bold text-ink">{current.title}</h2> : null}
            <ClubTabContent site={site} language={language} content={content} wiki={(slug) => `/wiki/${encodeURIComponent(slug)}`} />
          </div>
          {club?.contact ? <ClubContact club={club} language={language} className="lg:sticky lg:top-[calc(var(--sticky-top)+1.5rem)]" /> : null}
        </div>
      </div>
    </article>
  );
}

const BUTTON = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink no-underline hover:bg-muted";

/** The open tab, below its title: the club's own text, the calendar or the dive sites; `wiki` is the address of a Dykkepedia page. */
export function ClubTabContent({ site, language, content, wiki }: { site: ClubSite; language: ClubLanguage; content: ClubContent; wiki: (slug: string) => string }) {
  return (
    <div className="mt-4">
      {content.kind === "page" ? <WikiContent blocks={content.blocks} className="[&>*:first-child]:mt-0" /> : null}
      {content.kind === "calendar" ? <CalendarList site={site} language={language} events={content.events} /> : null}
      {content.kind === "sites" ? <SiteList language={language} sites={content.sites} wiki={wiki} /> : null}
    </div>
  );
}

export function ClubContact({ club, language, className }: { club: EntryDetail; language: ClubLanguage; className?: string }) {
  const text = CLUB_TEXT[language];
  const contact = club.contact!;
  const rows = [
    contact.website ? { icon: Globe, href: contact.website, label: contact.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") } : null,
    // Some pages have words in the phone field («Styret»): no number, no row.
    contact.phone && /\d/.test(contact.phone) ? { icon: Phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}`, label: contact.phone } : null,
    contact.email ? { icon: Mail, href: `mailto:${contact.email}`, label: contact.email } : null,
  ].filter((row) => row !== null);
  return (
    <aside aria-labelledby="klubb-kontakt" className={cn("h-fit rounded-xl border border-border bg-card p-4 text-sm", className)}>
      <h2 id="klubb-kontakt" className="font-semibold text-ink">
        {text.contact}
      </h2>
      <ul className="mt-2 space-y-2">
        {rows.map((row) => (
          <li key={row.href} className="flex items-center gap-2">
            <row.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <a href={row.href} className="truncate text-link underline">
              {row.label}
            </a>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-2">
        {contact.visitAddress ? (
          <div>
            <dt className="text-xs text-muted-foreground">{text.visit}</dt>
            <dd className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              {contact.visitAddress}
            </dd>
          </div>
        ) : null}
        {contact.postAddress && contact.postAddress !== contact.visitAddress ? (
          <div>
            <dt className="text-xs text-muted-foreground">{text.post}</dt>
            <dd>{contact.postAddress}</dd>
          </div>
        ) : null}
        {contact.orgNumber ? (
          <div>
            <dt className="text-xs text-muted-foreground">{text.orgNumber}</dt>
            <dd className="tabular">{contact.orgNumber}</dd>
          </div>
        ) : null}
      </dl>
    </aside>
  );
}

const ZONE = "Europe/Oslo";

function CalendarList({ site, language, events }: { site: ClubSite; language: ClubLanguage; events: CalendarEvent[] | null }) {
  const text = CLUB_TEXT[language];
  const locale = language === "en" ? "en-GB" : "nb-NO";
  const day = new Intl.DateTimeFormat(locale, { timeZone: ZONE, weekday: "short", day: "numeric", month: "long" });
  const allDay = new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" });
  const time = new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
  const month = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" });
  const monthOf = (event: CalendarEvent) => {
    const date = event.allDay ? new Date(`${event.start}T00:00:00Z`) : new Date(event.start);
    // The month where the club is: an event at 00:30 on the 1st in Oslo is in the new month.
    const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: event.allDay ? "UTC" : ZONE, year: "numeric", month: "2-digit" }).format(date).split("-");
    return `${y}-${m}`;
  };
  const months = new Map<string, CalendarEvent[]>();
  for (const event of events ?? []) months.set(monthOf(event), [...(months.get(monthOf(event)) ?? []), event]);

  return (
    <section>
      <p className="text-muted-foreground">{text.calendarFrom}</p>
      {site.calendar ? (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a href={site.calendar.page} className="text-link underline" target="_blank" rel="noopener noreferrer">
            {text.calendarOpen}
          </a>
          <a href={site.calendar.ics} className="text-link underline">
            {text.calendarAdd}
          </a>
        </p>
      ) : null}
      {events === null ? (
        <p className="mt-6 rounded-lg border border-border bg-card p-4">{text.calendarError}</p>
      ) : events.length === 0 ? (
        <p className="mt-6 rounded-lg border border-border bg-card p-4">{text.calendarEmpty}</p>
      ) : (
        [...months].map(([key, list]) => (
          <div key={key} className="mt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{month.format(new Date(`${key}-01T00:00:00Z`))}</h3>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {list.map((event, index) => (
                <li key={`${event.start}-${index}`} className="flex gap-4 py-3">
                  <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {event.allDay
                        ? `${allDay.format(new Date(`${event.start}T00:00:00Z`))}${event.end ? ` – ${allDay.format(new Date(`${event.end}T00:00:00Z`))}` : ""}, ${text.allDay}`
                        : `${day.format(new Date(event.start))}, ${time.format(new Date(event.start))}${event.end ? `–${time.format(new Date(event.end))}` : ""}`}
                      {event.location ? ` · ${event.location}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function SiteList({ language, sites, wiki }: { language: ClubLanguage; sites: NearbySite[] | null; wiki: (slug: string) => string }) {
  const text = CLUB_TEXT[language];
  return (
    <section>
      <p className="text-muted-foreground">{sites === null ? text.noPosition : text.sitesIntro}</p>
      {sites && sites.length === 0 ? <p className="mt-6">{text.sitesNone}</p> : null}
      {sites && sites.length > 0 ? (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {sites.map((place) => (
            <li key={place.slug} className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <Link href={wiki(place.slug)} className="font-semibold text-ink hover:underline" lang="nb">
                  {place.title}
                </Link>
                <span className="ml-2 text-xs text-muted-foreground">{place.kind === "wreck" ? text.wreck : text.site}</span>
              </span>
              <span className="shrink-0 text-sm tabular text-muted-foreground">{language === "en" ? `${place.km.toFixed(1)} km` : formatDistanceKm(place.km)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
