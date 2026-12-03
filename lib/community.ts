/**
 * Votes and comments on places. There are no accounts: a visitor is a
 * random id in a cookie (lib/guards.ts). One vote per visitor and place,
 * up (+1) or down (−1), which can be changed or taken back. Comments are
 * plain text; the writer can delete their own, and the owner can hide any
 * (`/moderering`). Nothing is rendered into the static pages; the browser
 * fetches it.
 */
import { db } from "@/lib/db";

export const MAX_COMMENT_BODY = 2000;
export const MAX_COMMENT_AUTHOR = 60;

export type VoteCounts = { up: number; down: number };
export type PublicComment = { id: number; author: string | null; body: string; createdAt: string; mine: boolean };
export type ModeratedComment = { id: number; slug: string; author: string | null; body: string; createdAt: string; hidden: boolean };

export async function voteCounts(slug: string, voter: string | null): Promise<VoteCounts & { mine: -1 | 0 | 1 }> {
  const client = await db();
  const [counts, mine] = await Promise.all([
    client.execute({ sql: "select sum(value = 1) as up, sum(value = -1) as down from votes where slug = ?", args: [slug] }),
    voter ? client.execute({ sql: "select value from votes where slug = ? and voter = ?", args: [slug, voter] }) : null,
  ]);
  const row = counts.rows[0];
  const value = Number(mine?.rows[0]?.value ?? 0);
  return { up: Number(row?.up ?? 0), down: Number(row?.down ?? 0), mine: value === 1 ? 1 : value === -1 ? -1 : 0 };
}

/** Up, down, or 0 to take the vote back. */
export async function setVote(slug: string, voter: string, value: -1 | 0 | 1) {
  const client = await db();
  if (value === 0) await client.execute({ sql: "delete from votes where slug = ? and voter = ?", args: [slug, voter] });
  else {
    await client.execute({
      sql: "insert into votes (slug, voter, value, updated_at) values (?, ?, ?, ?) on conflict (slug, voter) do update set value = excluded.value, updated_at = excluded.updated_at",
      args: [slug, voter, value, new Date().toISOString()],
    });
  }
}

/** Counts for every place that has votes, for the lists. */
export async function allVoteCounts(): Promise<Record<string, VoteCounts>> {
  const result = await (await db()).execute("select slug, sum(value = 1) as up, sum(value = -1) as down from votes group by slug");
  return Object.fromEntries(result.rows.map((row) => [String(row.slug), { up: Number(row.up ?? 0), down: Number(row.down ?? 0) }]));
}

export async function listComments(slug: string, voter: string | null): Promise<PublicComment[]> {
  const result = await (await db()).execute({
    sql: "select id, author, body, voter, created_at from comments where slug = ? and hidden = 0 order by id limit 500",
    args: [slug],
  });
  return result.rows.map((row) => ({
    id: Number(row.id),
    author: (row.author as string | null) ?? null,
    body: String(row.body),
    createdAt: String(row.created_at),
    mine: voter !== null && row.voter === voter,
  }));
}

export async function addComment(slug: string, voter: string, author: string | null, body: string): Promise<PublicComment> {
  const createdAt = new Date().toISOString();
  const result = await (await db()).execute({
    sql: "insert into comments (slug, author, body, voter, created_at) values (?, ?, ?, ?, ?)",
    args: [slug, author, body, voter, createdAt],
  });
  return { id: Number(result.lastInsertRowid), author, body, createdAt, mine: true };
}

/** Deletes a comment only for the visitor who wrote it. True when one was deleted. */
export async function deleteOwnComment(slug: string, id: number, voter: string): Promise<boolean> {
  const result = await (await db()).execute({ sql: "delete from comments where id = ? and slug = ? and voter = ?", args: [id, slug, voter] });
  return result.rowsAffected > 0;
}

export async function recentComments(limit = 200): Promise<ModeratedComment[]> {
  const result = await (await db()).execute({ sql: "select id, slug, author, body, created_at, hidden from comments order by id desc limit ?", args: [limit] });
  return result.rows.map((row) => ({
    id: Number(row.id),
    slug: String(row.slug),
    author: (row.author as string | null) ?? null,
    body: String(row.body),
    createdAt: String(row.created_at),
    hidden: Number(row.hidden) === 1,
  }));
}

export async function setCommentHidden(id: number, hidden: boolean): Promise<boolean> {
  const result = await (await db()).execute({ sql: "update comments set hidden = ? where id = ?", args: [hidden ? 1 : 0, id] });
  return result.rowsAffected > 0;
}

/** Plain text as written, without control characters and with at most two blank lines in a row. */
export function cleanText(value: string, max: number): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}
