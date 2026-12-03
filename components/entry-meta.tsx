import { Car, Footprints, Ruler, Sailboat } from "lucide-react";
import type { EntrySummary } from "@/lib/content/types";
import { formatAccess, formatDepth } from "@/lib/format";
import { formatDuration, walkMinutes } from "@/lib/geo";
import { LevelRange } from "@/components/ui";
import { cn } from "@/lib/utils";

/** One line of key facts for a site or wreck: level, depth, access, travel. */
export function EntryMeta({ entry, className, showTravel = true }: { entry: EntrySummary; className?: string; showTravel?: boolean }) {
  const depth = formatDepth(entry.depth);
  const access = formatAccess(entry.access);
  const walk = walkMinutes(entry.travel?.roadDistance, Boolean(entry.access?.shore));
  const isDive = entry.kind === "dive_site" || entry.kind === "wreck";

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted-foreground", className)}>
      {isDive && entry.level && entry.level.levels.length > 0 ? <LevelRange levels={entry.level.levels} size="sm" /> : null}
      {depth ? (
        <span className="inline-flex items-center gap-1 tabular">
          <Ruler className="size-3.5" aria-hidden />
          <span className="sr-only">Dybde</span>
          {depth}
        </span>
      ) : null}
      {access ? (
        <span className="inline-flex items-center gap-1">
          {entry.access?.shore ? <Footprints className="size-3.5" aria-hidden /> : <Sailboat className="size-3.5" aria-hidden />}
          {access}
        </span>
      ) : null}
      {showTravel && entry.travel ? (
        <span className="inline-flex items-center gap-1 tabular" title={`${entry.travel.driveKm} km med bil fra ${entry.travel.city} sentrum`}>
          <Car className="size-3.5" aria-hidden />
          {formatDuration(entry.travel.driveMinutes)} fra {entry.travel.city}
          {walk !== null && walk > 1 ? <span>+ {walk} min gange</span> : null}
        </span>
      ) : null}
    </div>
  );
}
