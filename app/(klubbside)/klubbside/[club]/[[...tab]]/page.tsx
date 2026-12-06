/**
 * A club's own site, on its own host (lib/club-sites.ts): `next.config.ts` rewrites the host's pages here, so
 * sub-bsi.no/kurs is /klubbside/SUB-BSI/kurs. At Dykkepedia's address /klubbside/… goes to the same pages at /klubb/….
 * Its links to its own tabs are the host's own (/kurs, /en/courses), and everything else links to Dykkepedia.
 *
 * Rendered once and kept, like /klubb: a save renders it again (`revalidatePage`).
 */
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { OwnSite } from "@/components/club/own-site";
import { OWN_SITE_FRONT, OWN_SITE_ROUTE, ownSiteHref } from "@/lib/club-sites";
import { clubAddress, clubTabTitle, loadClubPage } from "@/lib/content/club-page";

type Props = { params: Promise<{ club: string; tab?: string[] }> };

/**
 * The address's parts. The host's front page is rewritten to `OWN_SITE_FRONT`; `next start` (16.2) then gives the
 * route the whole rewritten path as the tab, «klubbside/SUB-BSI/_», where any other page gets its own («en/courses»).
 */
async function addressOf(params: Props["params"]) {
  const { club, tab = [] } = await params;
  const path = tab.join("/");
  const front = path === OWN_SITE_FRONT || path === `${OWN_SITE_ROUTE.slice(1)}/${club}/${OWN_SITE_FRONT}`;
  return clubAddress(club, front ? [] : tab);
}

export const revalidate = 3600;

/** None ahead of time: each page is rendered on its first visit, then kept (without this, on every visit). */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const address = await addressOf(params);
  if (!address) return {};
  const { site, language, requested } = address;
  const title = await clubTabTitle(address);
  const name = `${site.club.replaceAll("_", " ")} – ${site.name[language]}`;
  // Not «· Dykkepedia» (the root layout's template): this is the club's site.
  return { title: { absolute: title && requested ? `${title} · ${site.club.replaceAll("_", " ")}` : name } };
}

export default async function OwnSitePage({ params }: Props) {
  const address = await addressOf(params);
  if (!address) notFound();
  const page = await loadClubPage(address);
  if (page === null) notFound();
  if (page === "first") permanentRedirect(ownSiteHref(address.language));
  return <OwnSite site={address.site} language={address.language} page={page} />;
}
