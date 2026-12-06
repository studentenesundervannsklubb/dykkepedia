import type { MetadataRoute } from "next";

/**
 * Search engines are asked to stay out, for now. Since 2026-12-06 anyone may
 * read the site (`proxy.ts`), but whether it should be in search results is
 * the owner's decision, still open, and indexing is slow to undo.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
