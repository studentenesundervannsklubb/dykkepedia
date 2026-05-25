"use client";

import dynamic from "next/dynamic";
import { Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteSummary } from "@/lib/db";
import { Button, Pill } from "@/components/ui";

const DiveMap = dynamic(() => import("@/components/dive-map").then((mod) => mod.DiveMap), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[520px] items-center justify-center text-sm text-muted-foreground">Laster kart</div>,
});

const FILTERS = [
  ["all", "Alle"],
  ["dive_site", "Dykkeplass"],
  ["wreck", "Vrak"],
  ["club", "Klubb"],
  ["shop", "Butikk"],
] as const;

export function DiveMapShell({ sites }: { sites: SiteSummary[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sites
      .filter((site) => kind === "all" || site.kind === kind)
      .filter((site) => !needle || `${site.title} ${site.excerpt ?? ""}`.toLowerCase().includes(needle))
      .map((site) => ({
        ...site,
        distance: userPosition ? distanceKm(userPosition[0], userPosition[1], site.lat, site.lon) : null,
      }))
      .sort((a, b) => {
        if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
        return a.title.localeCompare(b.title, "nb");
      });
  }, [kind, query, sites, userPosition]);

  return (
    <div className="relative h-full min-h-[calc(100dvh-112px)]">
      <div className="absolute left-3 right-3 top-3 z-[500] space-y-2">
        <div className="flex gap-2 rounded-lg border border-border bg-white/95 p-2 shadow-panel backdrop-blur">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md bg-muted px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Søk etter sted, vrak eller klubb"
            />
          </label>
          <Button
            type="button"
            className="h-10 shrink-0 px-3"
            onClick={() => {
              navigator.geolocation?.getCurrentPosition((position) => {
                setUserPosition([position.coords.latitude, position.coords.longitude]);
              });
            }}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <span className="hidden sm:inline">Posisjon</span>
          </Button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              className={`h-9 shrink-0 rounded-full border px-3 text-sm font-semibold shadow-sm ${
                kind === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white/95 text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <DiveMap sites={filtered} userPosition={userPosition} />
      <div className="absolute bottom-3 left-3 z-[500]">
        <Pill>{filtered.length} treff</Pill>
      </div>
    </div>
  );
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radius = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(value: number) {
  return (value * Math.PI) / 180;
}
