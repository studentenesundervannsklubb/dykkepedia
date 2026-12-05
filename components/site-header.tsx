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
          <Logo />
          <span className="hidden font-display text-[17px] font-bold tracking-tight min-[420px]:inline">Dykkepedia</span>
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

/** Dive flag (alpha flag, white and blue) – the international signal for divers down. */
function Logo() {
  return (
    <svg viewBox="0 0 32 24" width="28" height="21" aria-hidden className="shrink-0 rounded-[3px]">
      <path d="M0 0h14v24H0z" fill="#fff" />
      <path d="M14 0h18l-7 12 7 12H14z" fill="#2f64b5" />
    </svg>
  );
}
