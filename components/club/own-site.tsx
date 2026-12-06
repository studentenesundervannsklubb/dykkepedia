/**
 * A club's own site, on its own host (lib/club-sites.ts, app/(klubbside)): the same tabs and text as its pages in
 * Dykkepedia, laid out as a site of its own, with the club's name at the top and no Dykkepedia header. The pages
 * are edited in Dykkepedia; the footer says so and links there.
 */
import { Globe, Phone } from "lucide-react";
import Link from "@/components/hover-prefetch-link";
import { PageScroll } from "@/components/page-scroll";
import { CLUB_TEXT, ClubContact, ClubTabContent } from "@/components/club/club-view";
import { type ClubLanguage, type ClubSite, DYKKEPEDIA_ORIGIN, ownSiteHref } from "@/lib/club-sites";
import { linksToDykkepedia } from "@/lib/club-tabs";
import type { ClubPage } from "@/lib/content/club-page";
import { SITE_LICENCE } from "@/lib/licence";
import { cn } from "@/lib/utils";

export const OWN_SITE_TEXT = {
  nb: {
    skip: "Til innholdet",
    madeIn: "Sidene lages og redigeres i",
    licence: "Innholdet er tilgjengelig under",
    licenceEnd: ", med mindre annet er angitt.",
    emergency: "Dykkerulykke? Ring",
    notFound: "Siden finnes ikke.",
    home: "Til forsiden",
  },
  en: {
    skip: "Skip to content",
    madeIn: "These pages are made and edited in",
    licence: "The content is available under",
    licenceEnd: ", unless otherwise noted.",
    emergency: "Diving accident? Call",
    notFound: "This page does not exist.",
    home: "To the front page",
  },
} as const;

/** The name the club goes by: its Dykkepedia page's title. */
export const ownSiteName = (site: ClubSite, page: ClubPage | null) => page?.club?.title ?? site.club.replaceAll("_", " ");

const dykkepedia = (slug: string) => `${DYKKEPEDIA_ORIGIN}/wiki/${encodeURIComponent(slug)}`;

export function OwnSite({ site, language, page }: { site: ClubSite; language: ClubLanguage; page: ClubPage }) {
  const text = CLUB_TEXT[language];
  const own = OWN_SITE_TEXT[language];
  const name = ownSiteName(site, page);
  const other: ClubLanguage = language === "en" ? "nb" : "en";
  const pageHref = dykkepedia(page.pageSlug);
  const content = page.content.kind === "page" ? { ...page.content, blocks: linksToDykkepedia(page.content.blocks, DYKKEPEDIA_ORIGIN) } : page.content;

  return (
    <div data-page lang={language === "en" ? "en" : undefined}>
      <a href="#innhold" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-ink">
        {own.skip}
      </a>
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-start justify-between gap-4 px-4 pt-6 sm:px-6">
          <Link href={ownSiteHref(language)} className="min-w-0 no-underline">
            <span className="block font-display text-2xl font-bold tracking-tight sm:text-3xl">{name}</span>
            <span className="mt-0.5 block text-sm text-primary-foreground/80 sm:text-base">{site.name[language]}</span>
          </Link>
          {page.hasOther ? (
            <Link
              href={ownSiteHref(other)}
              lang={text.other.lang}
              hrefLang={text.other.lang}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-primary-foreground/30 px-3 text-sm font-semibold no-underline hover:bg-primary-foreground/10"
            >
              <Globe className="size-4" aria-hidden />
              {text.other.label}
            </Link>
          ) : null}
        </div>
        <nav aria-label={text.tabs} className="mx-auto max-w-6xl sm:px-6">
          <ul className="no-scrollbar mt-5 flex overflow-x-auto px-2.5 sm:-mx-3 sm:px-0">
            {page.tabs.map((tab, index) => (
              <li key={tab.slug || index} className="shrink-0">
                <Link
                  href={ownSiteHref(language, index === 0 ? null : tab.slug)}
                  aria-current={tab.slug === page.current.slug ? "page" : undefined}
                  className={cn(
                    "inline-flex h-12 items-center border-b-[3px] px-2.5 text-sm font-semibold no-underline transition-colors sm:px-3 sm:text-base",
                    tab.slug === page.current.slug ? "border-accent text-primary-foreground" : "border-transparent text-primary-foreground/75 hover:text-primary-foreground"
                  )}
                >
                  {tab.title || name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="innhold" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0 max-w-3xl">
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{page.current.title || name}</h1>
            <ClubTabContent site={site} language={language} content={content} wiki={dykkepedia} />
          </div>
          {page.club?.contact ? <ClubContact club={page.club} language={language} className="lg:sticky lg:top-6" /> : null}
        </div>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 text-sm sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <p className="font-display text-base font-bold text-ink">{name}</p>
            <p className="text-muted-foreground">{site.name[language]}</p>
            <p className="inline-flex items-center gap-2 font-semibold text-danger-ink">
              <Phone className="size-4" aria-hidden />
              {own.emergency}{" "}
              <a href="tel:113" className="underline">
                113
              </a>
            </p>
          </div>
          <div className="max-w-sm space-y-2 leading-6 text-muted-foreground">
            <p>
              {own.madeIn}{" "}
              <a href={DYKKEPEDIA_ORIGIN} className="underline">
                Dykkepedia
              </a>
              :{" "}
              <a href={`${pageHref}/rediger`} className="underline">
                {text.edit}
              </a>
              {" · "}
              <a href={`${pageHref}/historikk`} className="underline">
                {text.history}
              </a>
              {" · "}
              <a href={dykkepedia(site.club)} className="underline">
                {text.clubPage}
              </a>
            </p>
            <p>
              {own.licence}{" "}
              <a href={SITE_LICENCE.url} className="underline">
                {SITE_LICENCE.short}
              </a>
              {own.licenceEnd}
            </p>
          </div>
        </div>
      </footer>
      <PageScroll />
    </div>
  );
}
