/**
 * A club's own pages, in tabs: /klubb/<club>[/<tab>], in English under
 * /klubb/<club>/en[/<tab>] (lib/club-sites.ts, docs/sub-bsi.md). The same
 * pages, without Dykkepedia's header, are the club's own site on its own
 * host (app/(klubbside)).
 *
 * The page is rendered once and kept, like the wiki's pages; a save of the
 * club's pages or of its Dykkepedia page renders it again
 * (`revalidatePage`), and the calendar is read again at most every hour.
 */
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ClubView } from "@/components/club/club-view";
import { Footer } from "@/components/footer";
import { clubHref } from "@/lib/club-sites";
import { clubAddress, clubTabTitle, loadClubPage } from "@/lib/content/club-page";

type Props = { params: Promise<{ club: string; tab?: string[] }> };

export const revalidate = 3600;

/** None ahead of time: each page is rendered on its first visit, then kept (without this, on every visit). */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { club, tab } = await params;
  const address = clubAddress(club, tab);
  if (!address) return {};
  const { site, language, requested } = address;
  const title = await clubTabTitle(address);
  const name = `${site.club.replaceAll("_", " ")} – ${site.name[language]}`;
  return {
    title: title && requested ? `${title} · ${name}` : name,
    alternates: { languages: { nb: clubHref(site, "nb"), en: clubHref(site, "en") } },
  };
}

export default async function ClubPage({ params }: Props) {
  const { club, tab } = await params;
  const address = clubAddress(club, tab);
  if (!address) notFound();
  const { site, language } = address;
  const page = await loadClubPage(address);
  if (page === null) notFound();
  // The first tab's address is the club's own.
  if (page === "first") permanentRedirect(clubHref(site, language));
  const other = language === "en" ? "nb" : "en";

  return (
    <>
      <main id="innhold" className="flex-1">
        <ClubView
          site={site}
          language={language}
          club={page.club}
          pageSlug={page.pageSlug}
          tabs={page.tabs}
          current={page.current}
          otherHref={page.hasOther ? clubHref(site, other) : null}
          content={page.content}
        />
      </main>
      <Footer />
    </>
  );
}
