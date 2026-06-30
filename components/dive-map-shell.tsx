"use client";

import dynamic from "next/dynamic";
import { Anchor, Bed, FlaskConical, Flower2, Fuel, LocateFixed, Mountain, Search, Ship, Store, Users } from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteSummary } from "@/lib/db";
import { Button, Pill } from "@/components/ui";
import { normalizeCategory } from "@/lib/utils";

const DiveMap = dynamic(() => import("@/components/dive-map").then((mod) => mod.DiveMap), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[520px] items-center justify-center text-sm text-muted-foreground">Laster kart</div>,
});

const FILTERS = [
  { value: "all",       label: "Alle",          icon: null,     color: null },
  { value: "flower",    label: "Blomsterdykk",   icon: Flower2,  color: "oklch(0.52 0.18 196)" },
  { value: "wreck",     label: "Vrakdykk",       icon: Anchor,   color: "oklch(0.47 0.17 27)" },
  { value: "club",      label: "Dykkeklubber",   icon: Users,    color: "oklch(0.32 0.10 265)" },
  { value: "shop",      label: "Dykkebutikker",  icon: Store,    color: "oklch(0.23 0.06 265)" },
  { value: "lodging",   label: "Overnatting",    icon: Bed,      color: "oklch(0.50 0.07 240)" },
  { value: "boat_ramp", label: "Båtrampe",       icon: Ship,     color: "oklch(0.52 0.16 155)" },
  { value: "gas",       label: "Gassfylling",    icon: Fuel,     color: "oklch(0.54 0.21 29)" },
  { value: "cave",      label: "Grottedykking",  icon: Mountain,      color: "oklch(0.44 0.04 240)" },
  { value: "trimix",   label: "Trimix",          icon: FlaskConical,  color: "oklch(0.38 0.12 300)" },
] as const;

const LEVEL_CHIPS = [
  { rank: 1, label: "Nivå 1", color: "oklch(0.62 0.19 145)" },
  { rank: 2, label: "Nivå 2", color: "oklch(0.68 0.19 75)" },
  { rank: 3, label: "Nivå 3", color: "oklch(0.50 0.22 20)" },
] as const;

export function DiveMapShell({ sites }: { sites: SiteSummary[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [selectedLevels, setSelectedLevels] = useState<ReadonlySet<(typeof LEVEL_CHIPS)[number]["rank"]>>(new Set());
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);

  function toggleLevel(rank: (typeof LEVEL_CHIPS)[number]["rank"]) {
    setSelectedLevels((prev) => {
      const next = new Set(prev);
      if (next.has(rank)) {
        next.delete(rank);
      } else {
        next.add(rank);
      }
      return next;
    });
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sites
      .filter((site) => kind === "all" || matchesCategoryFilter(site, kind))
      .filter((site) => selectedLevels.size === 0 || (site.levelRank !== null && selectedLevels.has(site.levelRank as 1 | 2 | 3)))
      .filter((site) => !needle || `${site.title} ${site.excerpt ?? ""}`.toLowerCase().includes(needle))
      .map((site) => ({
        ...site,
        distance: userPosition ? haversineKm(userPosition, site.lat, site.lon) : null,
      }))
      .sort((a, b) => a.title.localeCompare(b.title, "nb"));
  }, [kind, selectedLevels, query, sites, userPosition]);

  return (
    <div className="absolute inset-0">
      <div className="absolute left-3 right-3 top-3 z-[500] space-y-2">
        <div className="flex gap-2">
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-border/60 bg-white/96 px-3 shadow-float backdrop-blur-md">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              aria-label="Søk etter sted, vrak, klubb eller gass"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Søk etter sted, vrak, klubb eller gass…"
            />
          </label>
          <Button
            type="button"
            className="size-11 shrink-0 rounded-xl px-0 shadow-float"
            onClick={() => {
              navigator.geolocation?.getCurrentPosition((pos) => {
                setUserPosition([pos.coords.latitude, pos.coords.longitude]);
              });
            }}
            aria-label="Bruk min posisjon"
          >
            <LocateFixed className="size-4" aria-hidden />
          </Button>
        </div>
        <div role="radiogroup" aria-label="Filtrer etter kategori" className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map(({ value, label, icon: Icon, color }) => {
            const isActive = kind === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setKind(value)}
                style={color ? {
                  borderColor: color,
                  ...(isActive ? { backgroundColor: color } : {}),
                } : undefined}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-150 ${
                  color
                    ? `border-2 ${isActive ? "text-white shadow-md" : "bg-white/95 text-foreground shadow-sm hover:shadow-md hover:-translate-y-px"}`
                    : isActive
                      ? "border border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border border-border/60 bg-white/95 text-foreground shadow-sm hover:bg-white hover:-translate-y-px"
                }`}
              >
                {Icon ? (
                  <Icon
                    className="size-3.5"
                    style={!isActive && color ? { color } : undefined}
                    aria-hidden
                  />
                ) : null}
                {label}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {LEVEL_CHIPS.map(({ rank, label, color }) => {
            const isActive = selectedLevels.has(rank);
            return (
              <button
                key={rank}
                type="button"
                aria-pressed={isActive}
                onClick={() => toggleLevel(rank)}
                style={{
                  borderColor: color,
                  ...(isActive ? { backgroundColor: color } : {}),
                }}
                className={`h-8 shrink-0 rounded-full border-2 px-3 text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? "text-white shadow-md"
                    : "bg-white/95 text-foreground shadow-sm hover:shadow-md hover:-translate-y-px"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <DiveMap sites={filtered} userPosition={userPosition} />
      <div className="absolute bottom-4 left-3 z-[500]">
        <Pill className="shadow-sm">{filtered.length} treff</Pill>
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
  if (filter === "trimix") return categories.has("trimix") || site.level?.toLowerCase().includes("trimix");
  return false;
}

function haversineKm([lat1, lon1]: [number, number], lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
