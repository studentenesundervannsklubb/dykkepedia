import type { Metadata } from "next";
import { NewPage } from "@/components/edit/new-page";
import { getLiveArticles, getLiveEntries } from "@/lib/content/live";
import { editingAvailable } from "@/lib/revisions";

export const metadata: Metadata = { title: "Legg til en side", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function NewPageRoute() {
  const [entries, articles] = await Promise.all([getLiveEntries(), getLiveArticles()]);
  const places = entries.map(({ slug, title, kind, lat, lon }) => ({ slug, title, kind, lat, lon }));
  const titles = [...entries, ...articles].map(({ slug, title }) => ({ slug, title }));
  return (
    <main id="innhold" className="flex-1">
      <NewPage places={places} titles={titles} canSave={editingAvailable} />
    </main>
  );
}
