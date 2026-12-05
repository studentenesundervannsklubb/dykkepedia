/**
 * The database for everything visitors write: page versions, votes and
 * comments.
 *
 * `EDITS_DATABASE_URL`, else `TURSO_DATABASE_URL` (production, the same
 * database as the media), else `data/edits.sqlite` for local work, so
 * running the site locally never writes to the imported database.
 *
 * Tables are created on first use. The schema is read first and only missing
 * tables are created: a build renders pages in several processes at once,
 * and a write from each would lock a local SQLite file.
 */
import { createClient, type Client } from "@libsql/client";

const editsUrl = process.env.EDITS_DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? "file:data/edits.sqlite";

/** Saving to a local file on a serverless host would silently lose every write. */
export const writingAvailable = !(process.env.VERCEL && editsUrl.startsWith("file:"));

const TABLES: Record<string, string[]> = {
  revisions: [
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
  votes: [
    `create table if not exists votes (
      slug text not null,
      voter text not null,
      value integer not null,
      updated_at text not null,
      primary key (slug, voter)
    )`,
  ],
  comments: [
    `create table if not exists comments (
      id integer primary key autoincrement,
      slug text not null,
      author text,
      body text not null,
      voter text not null,
      created_at text not null,
      hidden integer not null default 0
    )`,
    "create index if not exists comments_slug_idx on comments (slug, id)",
  ],
  feedback: [
    `create table if not exists feedback (
      id integer primary key autoincrement,
      body text not null,
      email text,
      page text,
      voter text not null,
      created_at text not null,
      handled integer not null default 0
    )`,
  ],
};

let client: Client | null = null;
let ready: Promise<void> | null = null;

async function ensureSchema(db: Client) {
  if (editsUrl.startsWith("file:")) await db.execute("pragma busy_timeout = 5000");
  const existing = new Set((await db.execute("select name from sqlite_master where type = 'table'")).rows.map((row) => String(row.name)));
  const missing = Object.entries(TABLES).filter(([name]) => !existing.has(name));
  if (missing.length > 0) await db.batch(missing.flatMap(([, statements]) => statements), "write");
}

/** The database, with its tables in place. */
export async function db(): Promise<Client> {
  client ??= createClient({ url: editsUrl, authToken: process.env.EDITS_DATABASE_URL ? process.env.EDITS_AUTH_TOKEN : process.env.TURSO_AUTH_TOKEN });
  ready ??= ensureSchema(client).catch((error) => {
    ready = null;
    throw error;
  });
  await ready;
  return client;
}
