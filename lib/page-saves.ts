/** Helpers shared by the routes that save pages. */
import { revalidatePath } from "next/cache";
import { findLiveSlug } from "@/lib/content/live";

/** Refresh the cached page and the lists that show it. */
export function revalidatePage(slug: string) {
  for (const path of new Set([`/wiki/${slug}`, `/wiki/${encodeURIComponent(slug)}`])) revalidatePath(path);
  revalidatePath("/");
  revalidatePath("/oversikt");
}

/**
 * Page links are checked against every page, created ones included. Those
 * lookups are async, so the targets in the document are resolved up front.
 */
export async function pageResolver(doc: unknown): Promise<(target: string) => string | null> {
  const targets = new Set<string>();
  JSON.stringify(doc ?? null, (_key, value) => {
    if (value && typeof value === "object" && value.t === "link" && value.kind === "page" && typeof value.href === "string" && targets.size < 300) targets.add(value.href.trim());
    return value;
  });
  const found = new Map<string, string | null>();
  await Promise.all([...targets].map(async (target) => found.set(target, await findLiveSlug(target))));
  return (target) => found.get(target) ?? null;
}
