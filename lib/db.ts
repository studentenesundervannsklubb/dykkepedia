import Database from "better-sqlite3";
import path from "node:path";
import { cache } from "react";
import { titleFromSlug } from "@/lib/utils";

export type SiteSummary = {
  id: number;
  title: string;
  slug: string;
  kind: string;
  lat: number;
  lon: number;
  imagePath: string | null;
  excerpt: string | null;
  level: string | null;
  levelRank: number | null;
  depth: string | null;
  accessibility: string | null;
  hasGasFilling: boolean;
  categories: string[];
};

export type WikiPage = {
  id: number;
  title: string;
  slug: string;
  kind: string;
  rawText: string;
  infoboxType: string | null;
  infobox: Record<string, string>;
  categories: string[];
  content: unknown[];
  lat: number | null;
  lon: number | null;
  redirectTitle: string | null;
  updatedAt: string | null;
  images: Array<{ filename: string; path: string | null; thumbPath: string | null; caption: string | null }>;
};

const DB_PATH = process.env.DYKKEPEDIA_DB_PATH ?? path.join(process.cwd(), "data", "dykkepedia.sqlite");

let db: Database.Database | null = null;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH, { readonly: true, fileMustExist: true });
  }
  return db;
}

export const getSiteSummaries = cache((): SiteSummary[] => {
  const rows = getDb()
    .prepare(
      `select p.id, p.title, p.slug, p.kind, p.lat, p.lon,
              mf.path as imagePath,
              p.excerpt, p.level, p.level_rank as levelRank, p.depth, p.accessibility,
              p.has_gas_filling as hasGasFilling,
              p.categories_json as categoriesJson
       from pages p
       left join page_images pi on pi.page_id = p.id and pi.position = 0
       left join media_files mf on mf.filename_norm = pi.filename_norm
       where p.lat is not null
         and p.lon is not null
         and p.kind in ('dive_site', 'wreck', 'club', 'shop')
       order by p.title collate nocase`
    )
    .all() as Array<Omit<SiteSummary, "hasGasFilling" | "categories"> & { hasGasFilling: 0 | 1; categoriesJson: string }>;

  return rows.map(({ categoriesJson, ...row }) => ({
    ...row,
    hasGasFilling: Boolean(row.hasGasFilling),
    categories: JSON.parse(categoriesJson || "[]") as string[],
  }));
});

export const getPageBySlug = cache((slug: string): WikiPage | null => {
  const title = titleFromSlug(slug);
  const page = getDb()
    .prepare(
      `select id, title, slug, kind, raw_text as rawText, infobox_type as infoboxType,
              infobox_json as infoboxJson, categories_json as categoriesJson,
              content_json as contentJson, lat, lon, redirect_title as redirectTitle,
              updated_at as updatedAt
       from pages
       where slug = ? or title = ?
       limit 1`
    )
    .get(slug, title) as
    | (Omit<WikiPage, "infobox" | "categories" | "content" | "images"> & {
        infoboxJson: string;
        categoriesJson: string;
        contentJson: string;
      })
    | undefined;

  if (!page) return null;

  const images = getDb()
    .prepare(
      `select pi.filename, pi.caption, mf.path, mt.path as thumbPath
       from page_images pi
       left join media_files mf on mf.filename_norm = pi.filename_norm
       left join media_thumbs mt on mt.filename_norm = pi.filename_norm and mt.width = (
         select min(width) from media_thumbs where filename_norm = pi.filename_norm and width >= 600
       )
       where pi.page_id = ?
       order by pi.position`
    )
    .all(page.id) as WikiPage["images"];

  return {
    ...page,
    infobox: JSON.parse(page.infoboxJson || "{}"),
    categories: JSON.parse(page.categoriesJson || "[]"),
    content: JSON.parse(page.contentJson || "[]"),
    images,
  };
});
