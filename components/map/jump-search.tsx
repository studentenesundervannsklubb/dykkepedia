"use client";

import { MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { EntrySummary } from "@/lib/content/types";
import { KIND_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { KindIcon } from "@/components/ui";
import type { PlaceName } from "@/app/api/steder/route";

type Item = { type: "entry"; entry: EntrySummary } | { type: "place"; place: PlaceName };

function normalize(value: string) {
  return value.toLocaleLowerCase("nb-NO").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * The map's search. Typing still filters the markers; the list below offers
 * dive sites, clubs and shops by name and place names from Kartverket, and
 * choosing one moves the map there.
 */
export function JumpSearch({
  value,
  onChange,
  entries,
  onPlace,
  onEntry,
  className,
  placeholder = "Søk etter sted, by eller dykkested …",
}: {
  value: string;
  onChange: (value: string) => void;
  entries: EntrySummary[];
  onPlace: (place: PlaceName) => void;
  onEntry: (entry: EntrySummary) => void;
  className?: string;
  placeholder?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [places, setPlaces] = useState<{ query: string; items: PlaceName[] }>({ query: "", items: [] });
  const box = useRef<HTMLDivElement>(null);
  const query = value.trim();

  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/steder?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((response) => (response.ok ? (response.json() as Promise<PlaceName[]>) : []))
        .then((items) => setPlaces({ query, items }))
        .catch(() => undefined);
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const items = useMemo<Item[]>(() => {
    if (query.length < 2) return [];
    const wanted = normalize(query);
    const starts: EntrySummary[] = [];
    const contains: EntrySummary[] = [];
    for (const entry of entries) {
      const title = normalize(entry.title);
      if (title.startsWith(wanted)) starts.push(entry);
      else if (title.includes(wanted)) contains.push(entry);
    }
    const sites = [...starts, ...contains].slice(0, 5).map((entry): Item => ({ type: "entry", entry }));
    // "Bergen kommune" adds nothing when the town "Bergen" is listed.
    const found = places.query === query ? places.items : [];
    const names = new Set(found.map((place) => normalize(place.name)));
    const named = found.filter((place) => !(place.type === "Kommune" && names.has(normalize(place.name.replace(/ kommune$/i, ""))))).slice(0, 5);
    // A town or area named exactly what was typed comes first, then places whose name starts with it.
    const exact = named.filter((place) => normalize(place.name) === wanted).map((place): Item => ({ type: "place", place }));
    const rest = named.filter((place) => normalize(place.name) !== wanted).map((place): Item => ({ type: "place", place }));
    return starts.length > 0 ? [...exact, ...sites, ...rest] : [...exact, ...rest, ...sites];
  }, [entries, places, query]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    setOpen(false);
    setActive(-1);
    if (item.type === "entry") onEntry(item.entry);
    else onPlace(item.place);
  };

  const showList = open && items.length > 0;

  return (
    <div ref={box} className={cn("relative", className)}>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          type="search"
          role="combobox"
          aria-label="Søk"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.min(items.length - 1, index + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(-1, index - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(items[active >= 0 ? active : 0]);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none focus-visible:outline-none placeholder:text-muted-foreground/80 [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button type="button" onClick={() => onChange("")} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Tøm søk">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </label>
      {showList ? (
        <ul id={listId} role="listbox" aria-label="Forslag" className="absolute inset-x-0 top-full z-[700] mt-1 max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-card py-1 shadow-float">
          {items.map((item, index) => (
            <li
              key={item.type === "entry" ? `e:${item.entry.slug}` : `p:${item.place.name}:${item.place.lat}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
              onPointerEnter={() => setActive(index)}
              className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", index === active && "bg-muted")}
            >
              {item.type === "entry" ? (
                <>
                  <KindIcon kind={item.entry.kind} className="size-4 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{item.entry.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[KIND_LABEL[item.entry.kind], item.entry.region.municipality].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{item.place.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[item.place.type, item.place.municipality].filter(Boolean).join(" · ")}</span>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
