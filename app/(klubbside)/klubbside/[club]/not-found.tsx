import type { Metadata } from "next";
import Link from "@/components/hover-prefetch-link";
import { OWN_SITE_TEXT } from "@/components/club/own-site";

export const metadata: Metadata = { title: { absolute: "Siden finnes ikke" } };

/** An address on a club's own host that is none of its pages. The club isn't known here, so both languages. */
export default function OwnSiteNotFound() {
  return (
    <div data-page>
      <main id="innhold" className="flex flex-1 items-center">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <h1 className="font-display text-4xl font-bold tracking-tight text-ink">{OWN_SITE_TEXT.nb.notFound}</h1>
          <p className="mt-2 text-lg text-muted-foreground" lang="en">
            {OWN_SITE_TEXT.en.notFound}
          </p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90">
              {OWN_SITE_TEXT.nb.home}
            </Link>
            <Link href="/en" lang="en" className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold no-underline hover:bg-muted">
              {OWN_SITE_TEXT.en.home}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
