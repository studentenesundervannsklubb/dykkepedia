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
          {/*
            The 2008 logo, redrawn (scripts/logo/build.ts writes the files in public/). The header's has a short arrow,
            ending level with the diver's hands, so the word is as large as the row allows. The diver, the «y» and the
            arrow hang below the word, so the picture is moved down until the word itself, cap line to baseline, sits
            in the middle of the row (1 px above it): 4 px at 33 px high, 5.5 px at 40. From 560 px there is room
            beside the menu for the larger size; below 480 px only for the diver holding the D.
            On load the diver glides in and the arrow drops out of the «p», once (CSS inside the -animated files).
            The still file is chosen here for readers who ask for less motion, since a browser need not pass that
            wish on to a picture in an <img> (in Chromium, tested with the preference emulated, it did not arrive).
          */}
          <picture className="hidden min-[480px]:block">
            <source media="(prefers-reduced-motion: reduce)" srcSet="/dykkepedia-header.svg" />
            <img src="/dykkepedia-header-animated.svg" alt="" width={254} height={40} className="block h-[33px] w-auto translate-y-1 min-[560px]:h-10 min-[560px]:translate-y-[5.5px]" />
          </picture>
          <picture className="min-[480px]:hidden">
            <source media="(prefers-reduced-motion: reduce)" srcSet="/dykkepedia-mark-on-dark.svg" />
            <img src="/dykkepedia-mark-on-dark-animated.svg" alt="" width={82} height={42} className="block h-9 w-auto min-[360px]:h-[42px]" />
          </picture>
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

