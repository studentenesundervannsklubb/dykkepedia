"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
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
 * ones it has a row of its own; the height of both is `--header-h` (app/globals.css). The line under it is an inset
 * shadow, not a border, so the header is exactly that high: the map page fills the window below it to the pixel.
 *
 * `logo` is the picture inside the link to the map (components/site-logo.tsx). It comes from the layout, so it
 * stays out of this file's script; it shows the link's focus ring itself. Hovered with a mouse or focused from the
 * keyboard, the link gets `data-dl`, which sets the diver breathing out (components/site-logo.css); it stays until
 * the last bubble has risen and faded, so leaving early doesn't make the bubbles vanish.
 */
export function SiteHeader({ logo }: { logo: ReactNode }) {
  const pathname = usePathname() ?? "/";
  return (
    <header className="sticky top-0 z-[1000] shrink-0 bg-primary text-primary-foreground shadow-[inset_0_-1px_0_rgb(255_255_255/0.1)]">
      <div className="flex h-[var(--header-h)] flex-wrap items-center gap-x-4 px-4 lg:flex-nowrap">
        <Link
          href="/"
          onPointerEnter={(event) => event.pointerType !== "touch" && event.currentTarget.setAttribute("data-dl", "")}
          onFocus={(event) => event.currentTarget.matches(":focus-visible") && event.currentTarget.setAttribute("data-dl", "")}
          onAnimationEnd={(event) => event.animationName === "dl-rise" && (event.target as Element).matches(".dl-b circle:last-child") && event.currentTarget.removeAttribute("data-dl")}
          className="group flex h-14 items-center gap-2.5 text-primary-foreground no-underline focus-visible:outline-none lg:w-[calc(400px-2rem)]" aria-label="Dykkepedia – til kartet">
          {logo}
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

