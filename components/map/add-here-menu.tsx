import Link from "next/link";
import type { Ref } from "react";
import type { EntryKind } from "@/lib/content/types";
import { NEW_KINDS, newPageHref } from "@/lib/doc/new-page";
import { KIND_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { KindIcon } from "@/components/ui";

/** The kinds /ny offers that have a place on the map, in its order (not «Artikkel»). */
const PLACE_KINDS = NEW_KINDS.filter((kind): kind is EntryKind => kind !== "article");

/**
 * The menu a click on an empty spot of the big map opens: «Legg til
 * dykkested», «Legg til vrak» … each a link to /ny with that kind and the
 * spot's position filled in. The map positions it (`ref`).
 */
export function AddHereMenu({ lat, lon, className, ref }: { lat: number; lon: number; className?: string; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={cn("w-56 rounded-xl border border-border bg-card p-1 shadow-float", className)}>
      <ul aria-label="Legg til her">
        {PLACE_KINDS.map((kind) => (
          <li key={kind}>
            <Link
              href={newPageHref(kind, lat, lon)}
              prefetch={false}
              className="flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-ink no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <KindIcon kind={kind} className="size-4 shrink-0" />
              Legg til {KIND_LABEL[kind].toLocaleLowerCase("nb-NO")}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
