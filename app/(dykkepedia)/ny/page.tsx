import type { Metadata } from "next";
import { NewPage } from "@/components/edit/new-page";
import { getLiveArticles, getLiveEntries } from "@/lib/content/live";
import { newPageStart } from "@/lib/doc/new-page";
import { editingAvailable } from "@/lib/revisions";

export const metadata: Metadata = { title: "Legg til en side", robots: { index: false } };

export const dynamic = "force-dynamic";

/** `?type=vrak&lat=…&lon=…` (from the map's «Legg til» menu) chooses the kind and the position. */
export default async function NewPageRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [entries, articles, start] = await Promise.all([getLiveEntries(), getLiveArticles(), searchParams.then(newPageStart)]);
  const places = entries.map(({ slug, title, kind, lat, lon }) => ({ slug, title, kind, lat, lon }));
  const titles = [...entries, ...articles].map(({ slug, title }) => ({ slug, title }));
  return (
    <main id="innhold" className="flex-1">
      <NewPage places={places} titles={titles} canSave={editingAvailable} initial={start} />
    </main>
  );
}
