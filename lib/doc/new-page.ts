/** Rules for the name of a new page, shared by the form (`/ny`) and the server. */
import type { PageKind } from "@/lib/content/types";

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
