/**
 * Content as visitors see it: the generated content with the newest edit of
 * each page laid over it. Server only (reads the edits database).
 */
import { cache } from "react";
import { enrichEntry, getArticles, getEntries, getEntry, resolveSlug } from "@/lib/content/load";
import type { ArticleSummary, EntryDetail, EntrySummary } from "@/lib/content/types";
import { editedSummaries, latestRevision } from "@/lib/revisions";

export type LivePage = { page: EntryDetail; entry: EntrySummary | null; revisionId: number | null };

/** A page by requested slug, edits included; `redirect` for old titles; null when missing. */
export const getLivePage = cache(async (requested: string): Promise<LivePage | { redirect: string } | null> => {
  const resolved = resolveSlug(requested);
  if (!resolved || "redirect" in resolved) return resolved;
  const slug = resolved.page.slug;
  const revision = await latestRevision(slug);
  if (!revision) return { page: resolved.page, entry: getEntry(slug), revisionId: null };
  return { page: revision.detail, entry: revision.entry ? enrichEntry(revision.entry) : null, revisionId: revision.id };
});

const overlays = cache(editedSummaries);

export async function getLiveEntries(): Promise<EntrySummary[]> {
  const edited = await overlays();
  if (edited.size === 0) return getEntries();
  const entries = getEntries().filter((entry) => !edited.has(entry.slug));
  for (const { entry } of edited.values()) if (entry) entries.push(enrichEntry(entry));
  return entries.sort((a, b) => a.title.localeCompare(b.title, "nb"));
}

export async function getLiveArticles(): Promise<ArticleSummary[]> {
  const edited = await overlays();
  if (edited.size === 0) return getArticles();
  const articles = getArticles().filter((article) => !edited.has(article.slug));
  for (const { article } of edited.values()) if (article) articles.push(article);
  return articles.sort((a, b) => a.title.localeCompare(b.title, "nb"));
}
