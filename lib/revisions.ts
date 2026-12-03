/**
 * Page edits made on the site.
 *
 * Every save is a new row in `revisions`; nothing is updated or deleted, so
 * any earlier version can be restored. The imported text in `pages.raw_text`
 * stays as it was and counts as the first version of each page.
 *
 * Storage: `EDITS_DATABASE_URL`, else `TURSO_DATABASE_URL` (production, the
 * same database as the media), else `data/edits.sqlite` for local work, so
 * running the site locally never writes to the imported database.
 */
import { createClient, type Client } from "@libsql/client";
import { buildPage, type BuiltPage, mediaKey } from "@/lib/content/build-page";
import { findSlug, getMediaIndex } from "@/lib/content/load";
import type { ArticleSummary, EntryDetail, EntrySummary } from "@/lib/content/types";

export const MAX_TEXT_LENGTH = 300_000;
export const MAX_COMMENT_LENGTH = 200;

export type Revision = {
  id: number;
  slug: string;
  parentId: number | null;
  comment: string | null;
  createdAt: string;
  length: number;
};

export type LatestRevision = Revision & { raw: string; detail: EntryDetail; entry: EntrySummary | null; article: ArticleSummary | null };

const editsUrl = process.env.EDITS_DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? "file:data/edits.sqlite";
const archiveUrl = process.env.TURSO_DATABASE_URL ?? "file:data/dykkepedia.sqlite";

/** Saving to a local file on a serverless host would silently lose every edit. */
export const editingAvailable = !(process.env.VERCEL && editsUrl.startsWith("file:"));

let edits: Client | null = null;
let archive: Client | null = null;
let ready: Promise<void> | null = null;

function editsDb() {
  edits ??= createClient({ url: editsUrl, authToken: process.env.EDITS_DATABASE_URL ? process.env.EDITS_AUTH_TOKEN : process.env.TURSO_AUTH_TOKEN });
  ready ??= edits
    .batch(
      [
        `create table if not exists revisions (
          id integer primary key autoincrement,
          slug text not null,
          parent_id integer,
          raw_text text not null,
          comment text,
          detail_json text not null,
          entry_json text,
          article_json text,
          created_at text not null
        )`,
        "create index if not exists revisions_slug_idx on revisions (slug, id)",
      ],
      "write"
    )
    .then(() => undefined)
    .catch((error) => {
      ready = null;
      throw error;
    });
  return { db: edits, ready };
}

function archiveDb() {
  archive ??= createClient({ url: archiveUrl, authToken: process.env.TURSO_AUTH_TOKEN });
  return archive;
}

const COLUMNS = "id, slug, parent_id, comment, created_at, length(raw_text) as text_length";

function toRevision(row: Record<string, unknown>): Revision {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    parentId: row.parent_id === null ? null : Number(row.parent_id),
    comment: (row.comment as string | null) ?? null,
    createdAt: String(row.created_at),
    length: Number(row.text_length),
  };
}

/** The newest saved version of a page, or null when it has never been edited here. */
export async function latestRevision(slug: string): Promise<LatestRevision | null> {
  const { db, ready } = editsDb();
  await ready;
  const result = await db.execute({
    sql: `select ${COLUMNS}, raw_text, detail_json, entry_json, article_json from revisions where slug = ? order by id desc limit 1`,
    args: [slug],
  });
  const row = result.rows[0];
  if (!row) return null;
  return {
    ...toRevision(row),
    raw: String(row.raw_text),
    detail: JSON.parse(String(row.detail_json)) as EntryDetail,
    entry: row.entry_json ? (JSON.parse(String(row.entry_json)) as EntrySummary) : null,
    article: row.article_json ? (JSON.parse(String(row.article_json)) as ArticleSummary) : null,
  };
}

/** The newest summary of every edited page, for the map and the lists. */
export async function editedSummaries(): Promise<Map<string, { entry: EntrySummary | null; article: ArticleSummary | null }>> {
  const { db, ready } = editsDb();
  await ready;
  const result = await db.execute(
    "select slug, entry_json, article_json from revisions where id in (select max(id) from revisions group by slug)"
  );
  return new Map(
    result.rows.map((row) => [
      String(row.slug),
      {
        entry: row.entry_json ? (JSON.parse(String(row.entry_json)) as EntrySummary) : null,
        article: row.article_json ? (JSON.parse(String(row.article_json)) as ArticleSummary) : null,
      },
    ])
  );
}

export async function listRevisions(slug: string): Promise<Revision[]> {
  const { db, ready } = editsDb();
  await ready;
  const result = await db.execute({ sql: `select ${COLUMNS} from revisions where slug = ? order by id desc limit 500`, args: [slug] });
  return result.rows.map(toRevision);
}

export async function revisionText(slug: string, id: number): Promise<string | null> {
  const { db, ready } = editsDb();
  await ready;
  const result = await db.execute({ sql: "select raw_text from revisions where slug = ? and id = ?", args: [slug, id] });
  return result.rows[0] ? String(result.rows[0].raw_text) : null;
}

/** The imported text of a page: its first version. */
export async function importedSource(slug: string): Promise<{ title: string; raw: string; updated: string | null } | null> {
  const result = await archiveDb().execute({
    sql: "select title, raw_text, updated_at from pages where slug = ? and namespace = 0 limit 1",
    args: [slug],
  });
  const row = result.rows[0];
  return row ? { title: String(row.title), raw: String(row.raw_text), updated: (row.updated_at as string | null) ?? null } : null;
}

/** Build a page from wikitext with the same rules as the content build. */
export function buildFromText(slug: string, title: string, raw: string, updated: string | null): BuiltPage {
  const media = getMediaIndex();
  sizes ??= new Map([...media.values()].map((value) => [value[0], value.length === 3 ? { width: value[1], height: value[2] } : null]));
  const byPath = sizes;
  return buildPage(
    { slug, title, raw, updated },
    {
      resolvePage: findSlug,
      resolveMedia: (file) => media.get(mediaKey(file))?.[0] ?? null,
      sizeOf: (mediaPath) => byPath.get(mediaPath) ?? null,
    }
  );
}

let sizes: Map<string, { width: number; height: number } | null> | null = null;

export class StaleEditError extends Error {
  constructor(readonly latestId: number | null) {
    super("Siden er endret etter at du begynte å redigere.");
  }
}

/**
 * Save a new version. `parentId` is the version the editor started from
 * (null for the imported text); if someone saved in between, nothing is
 * written and StaleEditError says which version is newest.
 */
export async function saveRevision(input: { slug: string; title: string; raw: string; comment: string | null; parentId: number | null }) {
  const createdAt = new Date().toISOString();
  const built = buildFromText(input.slug, input.title, input.raw, createdAt);
  const { db, ready } = editsDb();
  await ready;
  const tx = await db.transaction("write");
  try {
    const latest = await tx.execute({ sql: "select max(id) as id from revisions where slug = ?", args: [input.slug] });
    const latestId = latest.rows[0]?.id == null ? null : Number(latest.rows[0].id);
    if (latestId !== input.parentId) throw new StaleEditError(latestId);
    const inserted = await tx.execute({
      sql: `insert into revisions (slug, parent_id, raw_text, comment, detail_json, entry_json, article_json, created_at)
            values (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        input.slug,
        input.parentId,
        input.raw,
        input.comment,
        JSON.stringify(built.detail),
        built.entry ? JSON.stringify(built.entry) : null,
        built.article ? JSON.stringify(built.article) : null,
        createdAt,
      ],
    });
    await tx.commit();
    return { id: Number(inserted.lastInsertRowid), built };
  } catch (error) {
    await tx.rollback().catch(() => undefined);
    throw error;
  } finally {
    tx.close();
  }
}
