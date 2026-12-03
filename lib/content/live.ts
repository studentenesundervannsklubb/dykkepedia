/**
 * Content as visitors see it: the imported pages with the newest saved
 * version of each page laid over them, plus pages created on the site.
 * Server only (reads the edits database).
 */
import { cache } from "react";
import { enrichEntry, getArticles, getEntries, getEntry, getImportedDoc, getMediaIndex, resolveSlug } from "@/lib/content/load";
import type { ArticleSummary, EntryDetail, EntrySummary } from "@/lib/content/types";
import type { PageDoc } from "@/lib/doc/page-doc";
import { createdSlug, editedSummaries, latestRevision } from "@/lib/revisions";

export type LivePage = {
  page: EntryDetail;
  entry: EntrySummary | null;
  /** The current version as a document, for the editor. */
  doc: PageDoc;
  /** The newest saved version, or null when the page is as imported. */
  revisionId: number | null;
  /** False for pages created on the site: they have no imported first version. */
  imported: boolean;
};

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** A page by requested slug, edits included; `redirect` for other spellings; null when missing. */
export const getLivePage = cache(async (requested: string): Promise<LivePage | { redirect: string } | null> => {
  const resolved = resolveSlug(requested);
  if (resolved && "redirect" in resolved) return resolved;
  if (resolved) {
    const slug = resolved.page.slug;
    const revision = await latestRevision(slug);
    if (!revision) return { page: resolved.page, entry: getEntry(slug), doc: getImportedDoc(slug)!.doc, revisionId: null, imported: true };
    return { page: revision.detail, entry: revision.entry ? enrichEntry(revision.entry) : null, doc: revision.doc, revisionId: revision.id, imported: true };
  }
  const slug = await createdSlug(requested);
  if (!slug) return null;
  if (slug !== decode(requested)) return { redirect: slug };
  const revision = (await latestRevision(slug))!;
  return { page: revision.detail, entry: revision.entry ? enrichEntry(revision.entry) : null, doc: revision.doc, revisionId: revision.id, imported: false };
});

/** A page link target → slug of a page that exists, imported or created here. */
export async function findLiveSlug(target: string): Promise<string | null> {
  const resolved = resolveSlug(target);
  if (resolved) return "redirect" in resolved ? resolved.redirect : resolved.page.slug;
  return createdSlug(target);
}

/** Stored media paths, for checking links and images in submitted pages. */
let mediaPaths: Set<string> | null = null;
export function getMediaPaths(): Set<string> {
  mediaPaths ??= new Set([...getMediaIndex().values()].map((value) => value[0]));
  return mediaPaths;
}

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
