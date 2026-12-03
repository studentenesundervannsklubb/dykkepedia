import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { OverviewView } from "@/components/overview/overview-view";
import { getArticles, getEntries } from "@/lib/content/load";

export const metadata: Metadata = {
  title: "Oversikt",
  description: "Dykkesteder, vrak, dykkeklubber, dykkebutikker og artikler om dykking i Norge, sortert etter fylke.",
};

export default function OverviewPage() {
  // The list never shows excerpts; leaving them out keeps the page payload small.
  const entries = getEntries().map((entry) => ({ ...entry, excerpt: null }));
  return (
    <>
      <main id="innhold" className="flex-1">
        <Suspense fallback={<div className="mx-auto h-[60vh] max-w-6xl" />}>
          <OverviewView entries={entries} articles={getArticles()} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
