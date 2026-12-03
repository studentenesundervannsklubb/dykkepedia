import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/detail/article-view";
import { EntryView } from "@/components/detail/entry-view";
import { Footer } from "@/components/footer";
import { getArticles, getEntry, getPageSlugs, resolveSlug } from "@/lib/content/load";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = true;

export function generateStaticParams() {
  return getPageSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolveSlug(slug);
  if (!resolved || !("page" in resolved)) return {};
  const { page } = resolved;
  return {
    title: page.title,
    description: page.excerpt ?? undefined,
    alternates: { canonical: `/wiki/${encodeURIComponent(page.slug)}` },
  };
}

export default async function WikiPage({ params }: Props) {
  const { slug } = await params;
  const resolved = resolveSlug(slug);
  if (!resolved) notFound();
  if ("redirect" in resolved) permanentRedirect(`/wiki/${encodeURIComponent(resolved.redirect)}`);

  const { page } = resolved;
  // The old wiki front page is replaced by the map and the overview.
  if (page.slug === "Forside") permanentRedirect("/oversikt");

  return (
    <>
      <main id="innhold" className="flex-1">
        {page.kind === "article" ? (
          <ArticleView page={page} summary={getArticles().find((article) => article.slug === page.slug) ?? null} />
        ) : (
          <EntryView page={page} summary={getEntry(page.slug)} />
        )}
      </main>
      <Footer />
    </>
  );
}

