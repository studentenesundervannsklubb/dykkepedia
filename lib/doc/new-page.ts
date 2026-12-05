/** Rules for the name of a new page, shared by the form (`/ny`) and the server. */
import type { EntryKind, PageKind } from "@/lib/content/types";
import { KIND_PARAM, kindFromParam } from "@/lib/filters";

export const NEW_KINDS: PageKind[] = ["dive_site", "wreck", "club", "shop", "article"];

/** Kinds that must have a position: they are only useful on the map. */
export const NEEDS_POSITION = new Set<PageKind>(["dive_site", "wreck"]);

/** What is wrong with a name, or null when it can be used. */
export function titleProblem(title: string): string | null {
  const name = title.trim();
  if (name.length < 2) return "Skriv et navn.";
  if (name.length > 100) return "Navnet er for langt (høyst 100 tegn).";
  if (/[/#?%[\]{}|<>\\:"]/.test(name)) return "Navnet kan ikke inneholde / # ? % : \" eller klammer.";
  if (/[\u0000-\u001f\u007f]/.test(name)) return "Navnet inneholder ugyldige tegn.";
  return null;
}

/** The page's address: the name with spaces as underscores, as on the old wiki. */
export function slugForTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").replaceAll(" ", "_");
}

/** The name as stored: trimmed, single spaces. */
export function cleanTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ");
}

/** What /ny starts with when a link names a kind and a position (the map's «Legg til» menu). */
export type NewPageStart = { kind: EntryKind | null; position: { lat: number; lon: number } | null };

type SearchParams = Record<string, string | string[] | undefined>;

/** /ny for a place of this kind at this position: `/ny?type=vrak&lat=60.39249&lon=5.25331`. */
export function newPageHref(kind: EntryKind, lat: number, lon: number): string {
  return `/ny?${new URLSearchParams({ type: KIND_PARAM[kind], lat: lat.toFixed(5), lon: lon.toFixed(5) })}`;
}

/** Reads `type`, `lat` and `lon` from /ny's address. Anything unknown or out of range is left out. */
export function newPageStart(params: SearchParams): NewPageStart {
  const lat = coordinate(first(params.lat), 90);
  const lon = coordinate(first(params.lon), 180);
  return { kind: kindFromParam(first(params.type)), position: lat !== null && lon !== null ? { lat, lon } : null };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** A decimal number within ±limit, rounded to five decimals (about a metre). */
function coordinate(value: string | undefined, limit: number): number | null {
  if (!value || !/^-?\d{1,3}(\.\d+)?$/.test(value.trim())) return null;
  const number = Number(value);
  return Math.abs(number) <= limit ? Math.round(number * 1e5) / 1e5 : null;
}
