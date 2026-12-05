"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { SiteSearch } from "@/components/site-search";

const NAV = [
  { href: "/", label: "Kart", match: (path: string) => path === "/" },
  { href: "/oversikt", label: "Oversikt", match: (path: string) => path.startsWith("/oversikt") || path.startsWith("/wiki/") },
  { href: "/ny", label: "Legg til", match: (path: string) => path.startsWith("/ny") },
  { href: "/om", label: "Om", match: (path: string) => path.startsWith("/om") },
];

/**
 * Full width, so the logo lines up with the map's side panel. On wide screens
 * the search starts where the map does, right of the 400px panel; on narrow
 * ones it has a row of its own; the height of both is `--header-h` (app/globals.css).
 */
export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  return (
    <header className="sticky top-0 z-[1000] shrink-0 border-b border-white/10 bg-primary text-primary-foreground">
      <div className="flex h-[var(--header-h)] flex-wrap items-center gap-x-4 px-4 lg:flex-nowrap">
        <Link href="/" className="flex h-14 items-center gap-2.5 text-primary-foreground no-underline lg:w-[calc(400px-2rem)]" aria-label="Dykkepedia – til kartet">
          {/* The 2008 logo, redrawn as SVG (public/); the diver holding the D where the whole word doesn't fit beside the menu. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVGs, nothing for the image resizer to do */}
          <img src="/dykkepedia-logo-on-dark.svg" alt="" width={203} height={40} className="hidden h-10 w-auto min-[480px]:block" />
          {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
          <img src="/dykkepedia-mark-on-dark.svg" alt="" width={74} height={36} className="h-9 w-auto min-[480px]:hidden" />
        </Link>
        <nav aria-label="Hovedmeny" className="ml-auto flex h-14 items-center gap-0.5 sm:gap-1 lg:order-3">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative whitespace-nowrap rounded-md px-2 py-2 text-sm font-semibold text-primary-foreground/75 no-underline transition-colors hover:bg-white/10 hover:text-primary-foreground sm:px-3",
                  active && "text-primary-foreground after:absolute after:inset-x-2 after:-bottom-[9px] sm:after:inset-x-3 after:h-[3px] after:rounded-full after:bg-accent"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <Suspense fallback={<div className="mb-2 h-10 basis-full lg:order-2 lg:mb-0 lg:w-[26rem] lg:basis-auto" />}>
          <SiteSearch className="mb-2 basis-full lg:order-2 lg:mb-0 lg:w-[26rem] lg:basis-auto" />
        </Suspense>
      </div>
    </header>
  );
}

