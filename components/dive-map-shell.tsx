"use client";

import dynamic from "next/dynamic";
import { Anchor, Bed, Flower2, Fuel, LocateFixed, Mountain, Search, Ship, Store, Users } from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteSummary } from "@/lib/db";
import { Button, Pill } from "@/components/ui";

const DiveMap = dynamic(() => import("@/components/dive-map").then((mod) => mod.DiveMap), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[520px] items-center justify-center text-sm text-muted-foreground">Laster kart</div>,
});

const FILTERS = [
  { value: "all", label: "Alle", icon: null },
  { value: "flower", label: "Blomsterdykk", icon: Flower2 },
  { value: "wreck", label: "Vrakdykk", icon: Anchor },
  { value: "club", label: "Dykkeklubber", icon: Users },
  { value: "shop", label: "Dykkebutikker", icon: Store },
  { value: "lodging", label: "Overnatting", icon: Bed },
  { value: "boat_ramp", label: "Båtrampe", icon: Ship },
  { value: "gas", label: "Gassfylling", icon: Fuel },
  { value: "cave", label: "Grottedykking", icon: Mountain },
] as const;

const LEVEL_FILTERS = [
  [null, "Alle nivå"],
  [1, "Nivå 1+"],
  [2, "Nivå 2+"],
  [3, "Nivå 3+"],
] as const;

export function DiveMapShell({ sites }: { sites: SiteSummary[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [minimumLevel, setMinimumLevel] = useState<number | null>(null);
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sites
      .filter((site) => kind === "all" || matchesCategoryFilter(site, kind))
      .filter((site) => minimumLevel === null || (site.levelRank !== null && site.levelRank >= minimumLevel))
      .filter((site) => !needle || `${site.title} ${site.excerpt ?? ""}`.toLowerCase().includes(needle))
      .map((site) => ({
        ...site,
        distance: userPosition ? distanceKm(userPosition[0], userPosition[1], site.lat, site.lon) : null,
      }))
      .sort((a, b) => {
        if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
        return a.title.localeCompare(b.title, "nb");
      });
  }, [kind, minimumLevel, query, sites, userPosition]);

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
              placeholder="Søk etter sted, vrak, klubb eller gass"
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
            aria-label="Bruk min posisjon"
          >
            <LocateFixed className="size-4" aria-hidden />
            <span className="hidden sm:inline">Posisjon</span>
          </Button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-semibold shadow-sm ${
                kind === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white/95 text-foreground"
              }`}
            >
              {Icon ? <Icon className="size-4" aria-hidden /> : null}
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {LEVEL_FILTERS.map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setMinimumLevel(value)}
              className={`h-9 shrink-0 rounded-full border px-3 text-sm font-semibold shadow-sm ${
                minimumLevel === value ? "border-accent bg-accent text-accent-foreground" : "border-border bg-white/95 text-foreground"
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

function matchesCategoryFilter(site: SiteSummary, filter: string) {
  if (filter === "all") return true;
  const categories = new Set(site.categories.map(normalizeCategory));
  if (filter === "flower") return categories.has("blomster") || site.kind === "dive_site";
  if (filter === "wreck") return categories.has("vrak") || site.kind === "wreck";
  if (filter === "club") return categories.has("dykkeklubber") || site.kind === "club";
  if (filter === "shop") return categories.has("dykkebutikker") || site.kind === "shop";
  if (filter === "lodging") return categories.has("overnatting");
  if (filter === "boat_ramp") return categories.has("båtrampe") || Boolean(site.accessibility?.toLocaleLowerCase("nb-NO").includes("båtrampe"));
  if (filter === "gas") return site.hasGasFilling;
  if (filter === "cave") return categories.has("grottedykking");
  return false;
}

function normalizeCategory(value: string) {
  return value.toLocaleLowerCase("nb-NO").replaceAll("_", "").replace(/\s+/g, "").trim();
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
