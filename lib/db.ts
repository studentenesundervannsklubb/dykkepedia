import { createClient } from "@libsql/client";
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

function getDb() {
  return createClient({
    url: process.env.TURSO_DATABASE_URL ?? "file:data/dykkepedia.sqlite",
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
}

export const getSiteSummaries = cache(async (): Promise<SiteSummary[]> => {
  const db = getDb();
  const result = await db.execute(
    `select p.id, p.title, p.slug, p.kind, p.lat, p.lon,
            (
              select mf.path
              from page_images pi
              join media_files mf on mf.filename_norm = pi.filename_norm
              where pi.page_id = p.id and pi.position = 0
              order by mf.filename = pi.filename desc, mf.path
              limit 1
            ) as imagePath,
            p.excerpt, p.level, p.level_rank as levelRank, p.depth, p.accessibility,
            p.has_gas_filling as hasGasFilling,
            p.categories_json as categoriesJson
     from pages p
     where p.lat is not null
       and p.lon is not null
       and p.kind in ('dive_site', 'wreck', 'club', 'shop')
     order by p.title collate nocase`
  );

  return result.rows.map((row) => ({
    id: row.id as number,
    title: row.title as string,
    slug: row.slug as string,
    kind: row.kind as string,
    lat: row.lat as number,
    lon: row.lon as number,
    imagePath: row.imagePath as string | null,
    excerpt: row.excerpt as string | null,
    level: row.level as string | null,
    levelRank: row.levelRank as number | null,
    depth: row.depth as string | null,
    accessibility: row.accessibility as string | null,
    hasGasFilling: Boolean(row.hasGasFilling),
    categories: JSON.parse((row.categoriesJson as string) || "[]") as string[],
  }));
});

export const getPageBySlug = cache(async (slug: string): Promise<WikiPage | null> => {
  const db = getDb();
  const title = titleFromSlug(slug);

  const pageResult = await db.execute({
    sql: `select id, title, slug, kind, raw_text as rawText, infobox_type as infoboxType,
                 infobox_json as infoboxJson, categories_json as categoriesJson,
                 content_json as contentJson, lat, lon, redirect_title as redirectTitle,
                 updated_at as updatedAt
          from pages
          where slug = ? or title = ?
          limit 1`,
    args: [slug, title],
  });

  const page = pageResult.rows[0];
  if (!page) return null;

  const imagesResult = await db.execute({
    sql: `select pi.filename, pi.caption,
                 (
                   select mf.path
                   from media_files mf
                   where mf.filename_norm = pi.filename_norm
                   order by mf.filename = pi.filename desc, mf.path
                   limit 1
                 ) as path,
                 (
                   select mt.path
                   from media_thumbs mt
                   where mt.filename_norm = pi.filename_norm
                     and mt.width = (
                       select min(width) from media_thumbs where filename_norm = pi.filename_norm and width >= 600
                     )
                   order by mt.path
                   limit 1
                 ) as thumbPath
          from page_images pi
          where pi.page_id = ?
          order by pi.position`,
    args: [page.id as number],
  });

  const images = imagesResult.rows.map((r) => ({
    filename: r.filename as string,
    caption: r.caption as string | null,
    path: r.path as string | null,
    thumbPath: r.thumbPath as string | null,
  }));

  return {
    id: page.id as number,
    title: page.title as string,
    slug: page.slug as string,
    kind: page.kind as string,
    rawText: page.rawText as string,
    infoboxType: page.infoboxType as string | null,
    infobox: JSON.parse((page.infoboxJson as string) || "{}"),
    categories: JSON.parse((page.categoriesJson as string) || "[]"),
    content: JSON.parse((page.contentJson as string) || "[]"),
    lat: page.lat as number | null,
    lon: page.lon as number | null,
    redirectTitle: page.redirectTitle as string | null,
    updatedAt: page.updatedAt as string | null,
    images,
  };
});
