/**
 * Where a link target leads, for the namespaces shown besides main pages
 * (lib/wiki-namespaces.ts). One function for the converter
 * (`scripts/wiki/archive.ts`), the save check (`findLiveSlug`) and
 * `bun run content:check`, so an archived page saved unchanged keeps its links.
 * Pages created on the site are added by `findLiveSlug`, which can ask the database.
 */
import { type ArchiveIndex, archiveIndex } from "@/lib/content/archive";
import { resolveSlug } from "@/lib/content/load";
import { nameKey, splitNamespace, talkSlug, userKey } from "@/lib/wiki-namespaces";

/** Slug of an imported main page, following redirects; null when missing. */
export function importedSlug(target: string): string | null {
  const found = resolveSlug(target);
  return found ? ("redirect" in found ? found.redirect : found.page.slug) : null;
}

/** The old front page is not shown (it redirects to /oversikt), so it has no discussion here. */
export const NO_TALK = new Set(["Forside"]);

/**
 * A namespaced target → slug of a page shown here, or null when there is none.
 * `undefined` when the target is not in one of these namespaces (a main page).
 *
 *   Diskusjon:X  an archived discussion (or an old address of one), else the discussion of main page X
 *   Bruker:X     the profile of contributor X
 *   Dykkepedia:X one of the project pages shown
 */
export function resolveInNamespace(target: string, index: ArchiveIndex = archiveIndex(), mainSlug: (name: string) => string | null = importedSlug): string | null | undefined {
  const split = splitNamespace(target);
  if (!split) return undefined;
  if (split.ns === "profile") return index.profile.get(userKey(split.rest)) ?? null;
  const key = nameKey(split.rest);
  if (split.ns === "project") return index.project.get(key) ?? null;
  const archived = index.talk.get(key);
  if (archived) return archived;
  const main = mainSlug(split.rest);
  return main && !NO_TALK.has(main) ? talkSlug(main) : null;
}

/** A page in a contributor's edit list (old-wiki title and namespace number) → its slug here, or null when it is not shown. */
export function oldPageSlug(title: string, ns: number): string | null {
  if (ns === 0) return importedSlug(title);
  if (ns === 1 || ns === 2 || ns === 4) return resolveInNamespace(title) ?? null;
  return null;
}

/** Any link target → slug of an imported or archived page, without the database. */
export function resolveKnownSlug(target: string, index?: ArchiveIndex): string | null {
  const namespaced = resolveInNamespace(target, index);
  return namespaced === undefined ? importedSlug(target) : namespaced;
}
