import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PageEditor } from "@/components/edit/page-editor";
import { getLiveArticles, getLiveEntries, getLivePage } from "@/lib/content/live";
import { editingAvailable } from "@/lib/revisions";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const live = await getLivePage((await params).slug);
  return { title: live && "page" in live ? `Rediger ${live.page.title}` : "Rediger", robots: { index: false } };
}

export default async function EditPage({ params }: Props) {
  const live = await getLivePage((await params).slug);
  if (!live) notFound();
  if ("redirect" in live) permanentRedirect(`/wiki/${encodeURIComponent(live.redirect)}/rediger`);

  const [entries, articles] = await Promise.all([getLiveEntries(), getLiveArticles()]);
  const titles = [...entries, ...articles].map(({ slug, title }) => ({ slug, title }));

  return (
    <main id="innhold" className="flex-1">
      <PageEditor slug={live.page.slug} doc={live.doc} parentId={live.revisionId} canSave={editingAvailable} titles={titles} />
    </main>
  );
}
