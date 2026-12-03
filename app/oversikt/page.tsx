import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { OverviewView } from "@/components/overview/overview-view";
import { getLiveArticles, getLiveEntries } from "@/lib/content/live";

export const metadata: Metadata = {
  title: "Oversikt",
  description: "Dykkesteder, vrak, dykkeklubber, dykkebutikker og artikler om dykking i Norge, sortert etter fylke.",
};

export default async function OverviewPage() {
  // Each row shows its excerpt; together they add about 160 kB before compression.
  const entries = await getLiveEntries();
  return (
    <>
      <main id="innhold" className="flex-1">
        <Suspense fallback={<div className="mx-auto h-[60vh] max-w-6xl" />}>
          <OverviewView entries={entries} articles={await getLiveArticles()} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
