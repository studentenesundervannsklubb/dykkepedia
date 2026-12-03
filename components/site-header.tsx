"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Kart", match: (path: string) => path === "/" },
  { href: "/oversikt", label: "Oversikt", match: (path: string) => path.startsWith("/oversikt") || path.startsWith("/wiki/") },
  { href: "/ny", label: "Legg til", match: (path: string) => path.startsWith("/ny") },
  { href: "/om", label: "Om", match: (path: string) => path.startsWith("/om") },
];

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  return (
    <header className="sticky top-0 z-[1000] shrink-0 border-b border-white/10 bg-primary text-primary-foreground">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-primary-foreground no-underline" aria-label="Dykkepedia – til kartet">
          <Logo />
          <span className="font-display text-[17px] font-bold tracking-tight">Dykkepedia</span>
        </Link>
        <nav aria-label="Hovedmeny" className="ml-auto flex items-center gap-1">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-md px-3 py-2 text-sm font-semibold text-primary-foreground/75 no-underline transition-colors hover:bg-white/10 hover:text-primary-foreground",
                  active && "text-primary-foreground after:absolute after:inset-x-3 after:-bottom-[9px] after:h-[3px] after:rounded-full after:bg-accent"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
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
