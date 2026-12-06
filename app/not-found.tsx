import type { Metadata } from "next";
import Link from "@/components/hover-prefetch-link";
import { Footer } from "@/components/footer";
import { SiteHeader } from "@/components/site-header";
import { SiteLogo } from "@/components/site-logo";

export const metadata: Metadata = { title: "Siden finnes ikke" };

/** Outside the route groups, so it draws Dykkepedia's header itself (app/(dykkepedia)/layout.tsx). */
export default function NotFound() {
  return (
    <>
      <SiteHeader logo={<SiteLogo />} />
      <div data-page>
        <main id="innhold" className="flex flex-1 items-center">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <h1 className="font-display text-4xl font-bold tracking-tight text-ink">Siden finnes ikke</h1>
            <p className="mt-3 max-w-xl text-muted-foreground">Den kan ha fått nytt navn. Søk etter den i oversikten.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/oversikt" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                Til oversikten
              </Link>
              <Link href="/" className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">
                Til kartet
              </Link>
              <Link href="/ny" className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">
                Legg til en side
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
}
