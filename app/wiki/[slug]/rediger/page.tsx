import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Editor } from "@/components/edit/editor";
import { resolveSlug } from "@/lib/content/load";
import { editingAvailable, importedSource, latestRevision } from "@/lib/revisions";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = resolveSlug((await params).slug);
  return { title: resolved && "page" in resolved ? `Rediger ${resolved.page.title}` : "Rediger", robots: { index: false } };
}

export default async function EditPage({ params }: Props) {
  const resolved = resolveSlug((await params).slug);
  if (!resolved) notFound();
  if ("redirect" in resolved) permanentRedirect(`/wiki/${encodeURIComponent(resolved.redirect)}/rediger`);
  const { slug, title } = resolved.page;

  const latest = await latestRevision(slug);
  const text = latest?.raw ?? (await importedSource(slug))?.raw;
  if (text === undefined) notFound();

  return (
    <main id="innhold" className="flex-1">
      <Editor slug={slug} title={title} initialText={text} parentId={latest?.id ?? null} canSave={editingAvailable} />
    </main>
  );
}
