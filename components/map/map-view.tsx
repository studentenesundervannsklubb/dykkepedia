"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Layers, LocateFixed, Navigation, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { EntrySummary } from "@/lib/content/types";
import { activeFilterCount, matchesFilters } from "@/lib/filters";
import { formatDistanceKm, haversineKm } from "@/lib/geo";
import { mediaUrl } from "@/lib/media-url";
import { COUNTY_ORDER } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { EntryMeta } from "@/components/entry-meta";
import { DetailedFilters, KindChips, SearchField } from "@/components/filter-controls";
import { KindBadge, TagBadge } from "@/components/ui";
import { useUrlFilters } from "@/components/use-url-filters";
import { BASE_LAYERS, type BaseLayer, type Bounds, type MapView as View, readStoredView } from "@/components/map/layers";

const LeafletMap = dynamic(() => import("@/components/map/leaflet-map").then((mod) => mod.LeafletMap), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Laster kart …</div>,
});

const NORWAY: View = { center: [64.6, 13.5], zoom: 5 };
const WARNING_TAGS = ["diving_banned", "not_diveable", "not_found", "closed"] as const;

export function MapView({ entries }: { entries: EntrySummary[] }) {
  const { filters, setFilters, setParam, params } = useUrlFilters();
  const selected = params.get("sted");
  const [layer, setLayer] = useState<BaseLayer>("enkel");
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [focus, setFocus] = useState<{ lat: number; lon: number; zoom: number; key: number } | null>(null);

  const bySlug = useMemo(() => new Map(entries.map((entry) => [entry.slug, entry])), [entries]);
  const selectedEntry = selected ? (bySlug.get(selected) ?? null) : null;

  const [initialView] = useState<View>(() => {
    if (typeof window === "undefined") return NORWAY;
    const linked = new URLSearchParams(window.location.search).get("sted");
    const entry = linked ? entries.find((candidate) => candidate.slug === linked) : null;
    if (entry?.lat != null && entry.lon != null) return { center: [entry.lat, entry.lon], zoom: 12 };
    return readStoredView() ?? (window.innerWidth < 640 ? { center: [64.6, 13.5], zoom: 4 } : NORWAY);
  });

  const filtered = useMemo(() => entries.filter((entry) => matchesFilters(entry, filters)), [entries, filters]);

  const counties = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) if (entry.region.county) counts.set(entry.region.county, (counts.get(entry.region.county) ?? 0) + 1);
    return COUNTY_ORDER.filter((name) => counts.has(name)).map((name) => ({ name, count: counts.get(name)! }));
  }, [entries]);

  const inView = useMemo(() => {
    if (!bounds) return [];
    const centerLat = (bounds.north + bounds.south) / 2;
    const centerLon = (bounds.east + bounds.west) / 2;
    return filtered
      .filter((entry) => entry.lat! >= bounds.south && entry.lat! <= bounds.north && entry.lon! >= bounds.west && entry.lon! <= bounds.east)
      .map((entry) => ({ entry, km: haversineKm(centerLat, centerLon, entry.lat!, entry.lon!) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 120)
      .map(({ entry }) => entry);
  }, [filtered, bounds]);

  const select = useCallback((slug: string | null) => setParam("sted", slug), [setParam]);

  const selectAndFocus = (entry: EntrySummary) => {
    select(entry.slug);
    if (entry.lat !== null && entry.lon !== null) setFocus({ lat: entry.lat, lon: entry.lon, zoom: 11, key: Date.now() });
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: [number, number] = [position.coords.latitude, position.coords.longitude];
        setUserPosition(point);
        setFocus({ lat: point[0], lon: point[1], zoom: 10, key: Date.now() });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const filterCount = activeFilterCount({ ...filters, q: "", kinds: [] });

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem)] min-h-[480px]">
      {/* Desktop side panel */}
      <aside className="hidden w-[380px] shrink-0 flex-col border-r border-border bg-background lg:flex" aria-label="Søk og filtre">
        <div className="space-y-3 border-b border-border p-4">
          <SearchField value={filters.q} onChange={(q) => setFilters({ ...filters, q })} />
          <KindChips filters={filters} onChange={setFilters} className="flex-wrap" />
          <details className="group" open={filterCount > 0}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground">
              <SlidersHorizontal className="size-4" aria-hidden />
              Flere filtre
              {filterCount > 0 ? <span className="rounded-full bg-ink px-1.5 text-xs text-white">{filterCount}</span> : null}
            </summary>
            <div className="pt-3">
              <DetailedFilters filters={filters} onChange={setFilters} counties={counties} />
            </div>
          </details>
        </div>
        <div className="flex items-baseline justify-between px-4 pb-2 pt-3">
          <h2 className="text-sm font-semibold">I kartutsnittet</h2>
          <span className="text-xs text-muted-foreground tabular">
            {inView.length === 120 ? "120+" : inView.length} av {filtered.length} treff
          </span>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {inView.map((entry) => (
            <li key={entry.slug}>
              <button
                type="button"
                onClick={() => selectAndFocus(entry)}
                className={cn("w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted", entry.slug === selected && "bg-muted")}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-ink">{entry.title}</span>
                  <KindBadge kind={entry.kind} className="shrink-0 text-[10px]" />
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[entry.region.municipality, entry.region.county].filter(Boolean).join(", ")}
                </span>
                <EntryMeta entry={entry} className="mt-1 text-xs" showTravel={false} />
              </button>
            </li>
          ))}
          {bounds && inView.length === 0 ? <li className="px-2 py-6 text-sm text-muted-foreground">Ingen treff her. Zoom ut eller endre filtrene.</li> : null}
        </ul>
      </aside>

      <div className="relative min-w-0 flex-1">
        <LeafletMap
          entries={filtered}
          selected={selected}
          onSelect={select}
          onBoundsChange={setBounds}
          initialView={initialView}
          focus={focus}
          userPosition={userPosition}
          layer={layer}
        />

        {/* Mobile search and chips */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] space-y-2 p-3 lg:hidden">
          <div className="pointer-events-auto flex gap-2">
            <SearchField value={filters.q} onChange={(q) => setFilters({ ...filters, q })} className="flex-1 shadow-float" placeholder="Søk …" />
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-card shadow-float"
              aria-label="Filtre"
            >
              <SlidersHorizontal className="size-5" aria-hidden />
              {filterCount > 0 ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">{filterCount}</span> : null}
            </button>
          </div>
          <KindChips filters={filters} onChange={setFilters} className="pointer-events-auto [&>button]:shadow-sm" />
        </div>

        {/* Map tools */}
        <div className="absolute right-3 top-[7.5rem] z-[500] flex flex-col items-end gap-2 lg:top-3">
          <LayerSwitcher layer={layer} onChange={setLayer} />
          <button
            type="button"
            onClick={locate}
            className="grid size-10 place-items-center rounded-lg border border-border bg-card shadow-panel"
            aria-label="Vis min posisjon"
            title="Vis min posisjon"
          >
            <LocateFixed className={cn("size-5", locating && "animate-pulse text-accent")} aria-hidden />
          </button>
        </div>

        <span className="absolute bottom-6 left-3 z-[400] rounded-full bg-card/95 px-3 py-1 text-xs font-semibold shadow-panel tabular lg:hidden">
          {filtered.length} treff
        </span>

        {selectedEntry ? <Preview entry={selectedEntry} userPosition={userPosition} onClose={() => select(null)} /> : null}
      </div>

      {sheetOpen ? (
        <div className="fixed inset-0 z-[1100] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtre">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Lukk filtre" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-background p-5 shadow-float">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Filtre</h2>
              <button type="button" onClick={() => setSheetOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-muted" aria-label="Lukk">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <DetailedFilters filters={filters} onChange={setFilters} counties={counties} showKinds />
            <button type="button" onClick={() => setSheetOpen(false)} className="mt-6 h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground">
              Vis {filtered.length} treff
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function LayerSwitcher({ layer, onChange }: { layer: BaseLayer; onChange: (layer: BaseLayer) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold shadow-panel"
        aria-expanded={open}
        aria-label={`Kartlag: ${BASE_LAYERS[layer].label}`}
      >
        <Layers className="size-4" aria-hidden />
        <span className="hidden sm:inline">{BASE_LAYERS[layer].label}</span>
      </button>
      {open ? (
        <div className="absolute right-0 mt-1 w-40 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-float" role="menu">
          {(Object.keys(BASE_LAYERS) as BaseLayer[]).map((key) => (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={key === layer}
              onClick={() => {
                onChange(key);
                setOpen(false);
              }}
              className={cn("block w-full px-3 py-2 text-left text-sm hover:bg-muted", key === layer && "font-semibold text-link")}
            >
              {BASE_LAYERS[key].label}
              {key === "sjokart" ? <span className="block text-xs font-normal text-muted-foreground">Dybdekurver, ikke for navigasjon</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Preview({ entry, userPosition, onClose }: { entry: EntrySummary; userPosition: [number, number] | null; onClose: () => void }) {
  const warnings = entry.tags.filter((tag) => (WARNING_TAGS as readonly string[]).includes(tag));
  const distance = userPosition && entry.lat !== null && entry.lon !== null ? haversineKm(userPosition[0], userPosition[1], entry.lat, entry.lon) : null;
  const href = `/wiki/${encodeURIComponent(entry.slug)}`;
  const image = entry.image ? mediaUrl(entry.image.src) : null;

  return (
    <article
      className="absolute inset-x-2 bottom-2 z-[600] max-h-[60%] overflow-y-auto rounded-2xl border border-border bg-card shadow-float sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-[360px] sm:max-h-[calc(100%-2rem)]"
      aria-label={entry.title}
    >
      <div className="flex gap-3 p-3 sm:block sm:p-0">
        {image ? (
          <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-muted sm:aspect-[16/9] sm:size-auto sm:w-full sm:rounded-none sm:rounded-t-2xl">
            <Image src={image} alt={entry.image!.alt || entry.title} fill sizes="(min-width: 640px) 360px, 96px" className="object-cover" />
          </div>
        ) : null}
        <div className="min-w-0 flex-1 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <KindBadge kind={entry.kind} />
            <button type="button" onClick={onClose} className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full hover:bg-muted" aria-label="Lukk">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <h2 className="mt-0.5 font-display text-xl font-bold leading-tight text-ink">
            <Link href={href} className="text-ink no-underline hover:underline">
              {entry.title}
            </Link>
          </h2>
          <p className="text-sm text-muted-foreground">
            {[entry.region.municipality, entry.region.county].filter(Boolean).join(", ")}
            {distance !== null ? ` · ${formatDistanceKm(distance)} unna` : null}
          </p>
          <EntryMeta entry={entry} className="mt-2" />
          {warnings.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {warnings.map((tag) => (
                <TagBadge key={tag} tag={tag} />
              ))}
            </div>
          ) : null}
          {entry.excerpt ? <p className="mt-2 line-clamp-3 hidden text-sm leading-6 text-foreground/85 sm:block">{entry.excerpt}</p> : null}
          <div className="mt-3 flex gap-2">
            <Link href={href} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground no-underline hover:bg-primary/90">
              Se stedet <ArrowRight className="size-4" aria-hidden />
            </Link>
            {entry.lat !== null && entry.lon !== null ? (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${entry.lat},${entry.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground no-underline hover:bg-muted"
              >
                <Navigation className="size-4" aria-hidden />
                Rute
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
