import { type CmasLevel, LEVEL_ORDER, levelRank } from "@/lib/cmas";
import type { EntryKind, EntrySummary, Tag } from "@/lib/content/types";
import { haversineKm } from "@/lib/geo";

export const ENTRY_KINDS: EntryKind[] = ["dive_site", "wreck", "club", "shop"];

export type AccessFilter = "shore" | "boat";

/**
 * Filters shared by the map and the overview. Serialised to the URL so a
 * filtered view can be linked to.
 */
export type Filters = {
  q: string;
  kinds: EntryKind[];
  /** The visitor's certification: show places whose easiest part they may dive. */
  level: CmasLevel | null;
  access: AccessFilter | null;
  county: string | null;
  tags: Tag[];
  category: string | null;
};

export const EMPTY_FILTERS: Filters = { q: "", kinds: [], level: null, access: null, county: null, tags: [], category: null };

/** A place kind as written in addresses (`?type=vrak`), on the map, in Oversikt and on /ny. */
export const KIND_PARAM: Record<EntryKind, string> = { dive_site: "dykkested", wreck: "vrak", club: "klubb", shop: "butikk" };
const PARAM_KIND = new Map(Object.entries(KIND_PARAM).map(([kind, param]) => [param, kind as EntryKind]));

/** The kind an address names, or null. */
export function kindFromParam(value: string | null | undefined): EntryKind | null {
  return (value && PARAM_KIND.get(value)) || null;
}
const ACCESS_PARAM: Record<AccessFilter, string> = { shore: "land", boat: "bat" };

type Params = { get(name: string): string | null };

export function filtersFromParams(params: Params): Filters {
  const level = params.get("niva");
  const access = params.get("adkomst");
  return {
    q: params.get("q") ?? "",
    kinds: (params.get("type") ?? "")
      .split(",")
      .map(kindFromParam)
      .filter((kind) => kind !== null),
    level: level && (LEVEL_ORDER as readonly string[]).includes(level) ? (level as CmasLevel) : null,
    access: access === "land" ? "shore" : access === "bat" ? "boat" : null,
    county: params.get("fylke"),
    tags: (params.get("merke") ?? "").split(",").filter(Boolean) as Tag[],
    category: params.get("kategori"),
  };
}

export function filtersToParams(filters: Filters, extra: Record<string, string | null> = {}): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.kinds.length > 0) params.set("type", filters.kinds.map((kind) => KIND_PARAM[kind]).join(","));
  if (filters.level) params.set("niva", filters.level);
  if (filters.access) params.set("adkomst", ACCESS_PARAM[filters.access]);
  if (filters.county) params.set("fylke", filters.county);
  if (filters.tags.length > 0) params.set("merke", filters.tags.join(","));
  if (filters.category) params.set("kategori", filters.category);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return params;
}

export function activeFilterCount(filters: Filters) {
  return (
    (filters.q ? 1 : 0) +
    filters.kinds.length +
    (filters.level ? 1 : 0) +
    (filters.access ? 1 : 0) +
    (filters.county ? 1 : 0) +
    filters.tags.length +
    (filters.category ? 1 : 0)
  );
}

function normalize(value: string) {
  return value
    .toLocaleLowerCase("nb-NO")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replaceAll("_", " ");
}

/** Whether a site's easiest part is within the given certification. */
export function withinLevel(entry: EntrySummary, level: CmasLevel): boolean {
  if (!entry.level?.min) return false;
  // Technical and cave grades are separate tracks: match them exactly.
  if (level === "trimix" || level === "cave") return entry.level.levels.includes(level) || levelRank(entry.level.min) <= levelRank("3");
  if (entry.level.min === "trimix" || entry.level.min === "cave") return false;
  return levelRank(entry.level.min) <= levelRank(level);
}

export function matchesFilters(entry: EntrySummary, filters: Filters): boolean {
  if (filters.kinds.length > 0 && !filters.kinds.includes(entry.kind)) return false;
  if (filters.level && (entry.kind === "dive_site" || entry.kind === "wreck") && !withinLevel(entry, filters.level)) return false;
  if (filters.level && (entry.kind === "club" || entry.kind === "shop") && filters.kinds.length === 0) return false;
  if (filters.access === "shore" && !entry.access?.shore) return false;
  if (filters.access === "boat" && !entry.access?.boat) return false;
  if (filters.county && entry.region.county !== filters.county) return false;
  if (filters.tags.some((tag) => !entry.tags.includes(tag))) return false;
  if (filters.category) {
    const wanted = normalize(filters.category);
    if (!entry.categories.some((category) => normalize(category) === wanted)) return false;
  }
  if (filters.q) {
    const haystack = normalize(`${entry.title} ${entry.region.municipality ?? ""} ${entry.region.county ?? ""} ${entry.categories.join(" ")}`);
    if (!normalize(filters.q).split(/\s+/).every((word) => haystack.includes(word))) return false;
  }
  return true;
}

export type SortKey = "fylke" | "navn" | "avstand" | "kjoretid" | "anbefalt";

/** `votes`: thumbs up minus down per slug, for "anbefalt". */
export function sortEntries<T extends EntrySummary>(entries: T[], sort: SortKey, position: [number, number] | null, votes: Record<string, number> = {}): T[] {
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title, "nb");
  const list = [...entries];
  if (sort === "anbefalt") return list.sort((a, b) => (votes[b.slug] ?? 0) - (votes[a.slug] ?? 0) || byTitle(a, b));
  if (sort === "avstand" && position) {
    const distance = (entry: T) => (entry.lat === null || entry.lon === null ? Infinity : haversineKm(position[0], position[1], entry.lat, entry.lon));
    return list.sort((a, b) => distance(a) - distance(b) || byTitle(a, b));
  }
  if (sort === "kjoretid") {
    return list.sort((a, b) => (a.travel?.driveMinutes ?? Infinity) - (b.travel?.driveMinutes ?? Infinity) || byTitle(a, b));
  }
  return list.sort(byTitle);
}

/** Tabs on /oversikt, selected with `?vis=`. */
export type OverviewTab = "steder" | "vrak" | "klubber" | "kunnskap" | "diskusjoner";

/** `short` is the tab label on phones, where the tabs sit side by side (the row scrolls when they don't fit). */
export const OVERVIEW_TABS: Array<{ id: OverviewTab; label: string; short: string; kinds: EntryKind[] }> = [
  { id: "steder", label: "Dykkesteder", short: "Steder", kinds: ["dive_site"] },
  { id: "vrak", label: "Vrak", short: "Vrak", kinds: ["wreck"] },
  { id: "klubber", label: "Klubber og butikker", short: "Klubber", kinds: ["club", "shop"] },
  { id: "kunnskap", label: "Kunnskap", short: "Kunnskap", kinds: [] },
  { id: "diskusjoner", label: "Diskusjoner", short: "Diskusjon", kinds: [] },
];

export function tabForKind(kind: EntryKind | "article"): OverviewTab {
  if (kind === "article") return "kunnskap";
  return OVERVIEW_TABS.find((tab) => tab.kinds.includes(kind))?.id ?? "steder";
}
