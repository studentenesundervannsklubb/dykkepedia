/**
 * Pictures uploaded into a page's text in the editor (`page_pictures`,
 * bytes in the row). Server only. The upload is the check-ins' upload
 * (lib/upload/, components/upload/), stored here instead.
 *
 * A picture is uploaded on its own request first and waits under the
 * uploader's cookie, seen only by them, until a saved version of the page
 * uses it; saving claims it in the same transaction as the version. Pictures
 * never saved are swept after a day. Claimed pictures are kept as long as
 * the versions that show them.
 *
 * A picture is served only while not hidden; a hidden one is left out of
 * the page as visitors and the editor get it (`withoutHiddenPictures`).
 */
import type { Transaction } from "@libsql/client";
import { db } from "@/lib/db";
import { PENDING_PHOTO_HOURS } from "@/lib/checkins/rules";
import type { NewPhoto } from "@/lib/checkins/store";
import type { ArchiveDates } from "@/lib/checkins/timeline";
import type { ArticleSummary, EntrySummary, ImageInfo } from "@/lib/content/types";
import type { Block } from "@/lib/doc/model";
import type { PageDoc } from "@/lib/doc/page-doc";
import { type UsablePicture, dropUploads, uploadsInBlocks, uploadsInDoc } from "@/lib/doc/uploads";
import type { PictureSize } from "@/lib/media-url";

/** A picture as the owner sees it in /moderering. */
export type ModeratedPagePicture = {
  id: number;
  slug: string;
  smallWidth: number;
  smallHeight: number;
  photographer: string;
  takenAt: string | null;
  gpsKept: boolean;
  hidden: boolean;
  /** In a saved version of the page; otherwise still waiting, seen only by the uploader. */
  saved: boolean;
  createdAt: string;
};

export class PicturesNotFound extends Error {
  constructor() {
    super("Fant ikke et av bildene du la inn. Last det opp igjen.");
  }
}

const marks = (ids: readonly unknown[]) => ids.map(() => "?").join(", ");

export async function storePendingPicture(photo: NewPhoto): Promise<number> {
  const result = await (await db()).execute({
    sql: `insert into page_pictures (slug, voter, photographer, taken_at, gps_kept, mime, width, height, small_width, small_height, size, created_at, small, bytes)
          values (?, ?, ?, ?, ?, 'image/jpeg', ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      photo.slug,
      photo.voter,
      photo.photographer,
      photo.takenAt,
      photo.gpsKept ? 1 : 0,
      photo.width,
      photo.height,
      photo.smallWidth,
      photo.smallHeight,
      photo.large.length + photo.small.length,
      new Date().toISOString(),
      photo.small,
      photo.large,
    ],
  });
  return Number(result.lastInsertRowid);
}

/**
 * Of these pictures, those this visitor may put into this page: uploaded
 * for this page, not hidden, and either in a saved version already or
 * uploaded by this visitor and still waiting.
 */
export async function usablePictures(slug: string, voter: string | null, ids: readonly number[]): Promise<Map<number, UsablePicture>> {
  const usable = new Map<number, UsablePicture>();
  if (ids.length === 0) return usable;
  const result = await (await db()).execute({
    sql: `select id, width, height, photographer from page_pictures
          where slug = ? and hidden = 0 and id in (${marks(ids)}) and (revision_id is not null or voter = ?)`,
    args: [slug, ...ids, voter ?? ""],
  });
  for (const row of result.rows) usable.set(Number(row.id), { width: Number(row.width), height: Number(row.height), credit: String(row.photographer) });
  return usable;
}

/**
 * For a page being made: of these pictures, those this visitor uploaded and
 * has not saved into a page yet, under whatever address they went up (the
 * editor uploads under the name the page will have; a name changed before
 * saving leaves them under the old one).
 */
export async function waitingPictures(voter: string | null, ids: readonly number[]): Promise<Map<number, UsablePicture>> {
  const usable = new Map<number, UsablePicture>();
  if (ids.length === 0 || !voter) return usable;
  const result = await (await db()).execute({
    sql: `select id, width, height, photographer from page_pictures
          where hidden = 0 and revision_id is null and voter = ? and id in (${marks(ids)})`,
    args: [voter, ...ids],
  });
  for (const row of result.rows) usable.set(Number(row.id), { width: Number(row.width), height: Number(row.height), credit: String(row.photographer) });
  return usable;
}

/** Puts this visitor's waiting pictures under the page being made, so that saving it claims them (`claimPictures`). */
export async function movePictures(slug: string, voter: string, ids: readonly number[]) {
  if (ids.length === 0) return;
  await (await db()).execute({
    sql: `update page_pictures set slug = ? where revision_id is null and voter = ? and id in (${marks(ids)})`,
    args: [slug, voter, ...ids],
  });
}

/**
 * Within the transaction saving version `revisionId` of `slug`: the waiting
 * pictures the document uses become saved ones. Throws PicturesNotFound
 * unless every picture the document uses is this page's and still there.
 */
export async function claimPictures(tx: Transaction, revisionId: number, slug: string, doc: PageDoc) {
  const ids = uploadsInDoc(doc);
  if (ids.length === 0) return;
  await tx.execute({ sql: `update page_pictures set revision_id = ? where slug = ? and revision_id is null and id in (${marks(ids)})`, args: [revisionId, slug, ...ids] });
  const found = await tx.execute({ sql: `select count(*) as n from page_pictures where slug = ? and revision_id is not null and id in (${marks(ids)})`, args: [slug, ...ids] });
  if (Number(found.rows[0]?.n ?? 0) !== ids.length) throw new PicturesNotFound();
}

/** Removes pictures never saved into a page within PENDING_PHOTO_HOURS. */
export async function sweepPagePictures(now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - PENDING_PHOTO_HOURS * 60 * 60 * 1000).toISOString();
  await (await db()).execute({ sql: "delete from page_pictures where revision_id is null and created_at < ?", args: [cutoff] });
}

const COLUMN: Record<PictureSize, string> = { liten: "small", stor: "bytes" };

function bytesOf(value: unknown): Uint8Array | null {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (value instanceof Uint8Array) return value;
  return null;
}

/**
 * A picture as it may be served: not hidden, and saved into the page or
 * asked for by the visitor who uploaded it (`waiting`: not for any cache).
 * With `bytes: false` only whether it may be served, for answering a
 * revalidation without reading the blob.
 */
export async function servedPicture(id: number, size: PictureSize, voter: string | null, bytes = true): Promise<{ data: Uint8Array | null; waiting: boolean } | null> {
  const result = await (await db()).execute({
    sql: `select revision_id, voter, ${bytes ? `${COLUMN[size]} as data` : "null as data"} from page_pictures where id = ? and hidden = 0`,
    args: [id],
  });
  const row = result.rows[0];
  if (!row) return null;
  const waiting = row.revision_id === null;
  if (waiting && (!voter || row.voter !== voter)) return null;
  return { data: bytes ? bytesOf(row.data) : null, waiting };
}

/** When these pictures were taken (by the camera, if it said) and uploaded, for the photo timeline. */
export async function pictureDates(ids: readonly number[]): Promise<Map<number, ArchiveDates>> {
  if (ids.length === 0) return new Map();
  const result = await (await db()).execute({ sql: `select id, taken_at, created_at from page_pictures where id in (${marks(ids)})`, args: [...ids] });
  return new Map(result.rows.map((row) => [Number(row.id), { taken: row.taken_at === null ? null : String(row.taken_at), uploaded: String(row.created_at) }]));
}

/** Of these pictures, the hidden ones. */
export async function hiddenPictures(ids: readonly number[]): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const result = await (await db()).execute({ sql: `select id from page_pictures where hidden = 1 and id in (${marks(ids)})`, args: [...ids] });
  return new Set(result.rows.map((row) => Number(row.id)));
}

const uploadOf = (image: ImageInfo | null | undefined) => (image && "upload" in image ? image.upload : null);
const unlessHidden = (image: ImageInfo | null, hidden: ReadonlySet<number>) => (hidden.has(uploadOf(image) ?? 0) ? null : image);

/**
 * A page without its hidden pictures, in both its document (what the
 * editor starts from, and what a save is checked against) and its built
 * form (what visitors see); a hidden main picture goes too. A page without
 * uploads costs no query.
 */
export async function withoutHiddenPictures<T extends { doc: PageDoc; page: { blocks: Block[]; image: ImageInfo | null } }>(live: T): Promise<T> {
  const ids = uploadsInDoc(live.doc);
  for (const id of [...uploadsInBlocks(live.page.blocks), uploadOf(live.page.image)]) if (id !== null && !ids.includes(id)) ids.push(id);
  const hidden = await hiddenPictures(ids);
  if (hidden.size === 0) return live;
  return {
    ...live,
    doc: {
      ...live.doc,
      fields: { ...live.doc.fields, image: unlessHidden(live.doc.fields.image, hidden) },
      sections: live.doc.sections.map((section) => ({ ...section, blocks: dropUploads(section.blocks, hidden) })),
    },
    page: { ...live.page, blocks: dropUploads(live.page.blocks, hidden), image: unlessHidden(live.page.image, hidden) },
  };
}

/**
 * The places and articles saved here (their cards on the map and in the
 * lists), without a main picture that is hidden: hidden, it is no longer
 * served, and the card would show a broken picture.
 */
export async function withoutHiddenMainPictures<T extends { entry: EntrySummary | null; article: ArticleSummary | null }>(summaries: Map<string, T>): Promise<Map<string, T>> {
  const ids = [...summaries.values()].flatMap(({ entry, article }) => [uploadOf(entry?.image), uploadOf(article?.image)]).filter((id): id is number => id !== null);
  const hidden = await hiddenPictures(ids);
  if (hidden.size === 0) return summaries;
  return new Map(
    [...summaries].map(([slug, { entry, article, ...rest }]) => [
      slug,
      { ...rest, entry: entry && { ...entry, image: unlessHidden(entry.image, hidden) }, article: article && { ...article, image: unlessHidden(article.image, hidden) } } as T,
    ])
  );
}

/* For /moderering ------------------------------------------------------------------ */

export async function recentPagePictures(limit = 100): Promise<ModeratedPagePicture[]> {
  const result = await (await db()).execute({
    sql: `select id, slug, small_width, small_height, photographer, taken_at, gps_kept, hidden, revision_id, created_at
          from page_pictures order by id desc limit ?`,
    args: [limit],
  });
  return result.rows.map((row) => ({
    id: Number(row.id),
    slug: String(row.slug),
    smallWidth: Number(row.small_width),
    smallHeight: Number(row.small_height),
    photographer: String(row.photographer),
    takenAt: (row.taken_at as string | null) ?? null,
    gpsKept: Number(row.gps_kept) === 1,
    hidden: Number(row.hidden) === 1,
    saved: row.revision_id !== null,
    createdAt: String(row.created_at),
  }));
}

/** Hides or shows a picture; the page it belongs to, or null when there is no such picture. */
export async function setPagePictureHidden(id: number, hidden: boolean): Promise<string | null> {
  const result = await (await db()).execute({ sql: "update page_pictures set hidden = ? where id = ? returning slug", args: [hidden ? 1 : 0, id] });
  const row = result.rows[0];
  return row ? String(row.slug) : null;
}

/** For /moderering: any picture, hidden or not. */
export async function moderatorPagePicture(id: number, size: PictureSize): Promise<Uint8Array | null> {
  const result = await (await db()).execute({ sql: `select ${COLUMN[size]} as data from page_pictures where id = ?`, args: [id] });
  return bytesOf(result.rows[0]?.data);
}

/** The stored picture, for checks and tests. */
export async function storedPagePicture(id: number): Promise<{ bytes: Uint8Array; small: Uint8Array; gpsKept: boolean; hidden: boolean; revisionId: number | null } | null> {
  const result = await (await db()).execute({ sql: "select revision_id, gps_kept, hidden, small, bytes from page_pictures where id = ?", args: [id] });
  const row = result.rows[0];
  if (!row) return null;
  return {
    bytes: bytesOf(row.bytes)!,
    small: bytesOf(row.small)!,
    gpsKept: Number(row.gps_kept) === 1,
    hidden: Number(row.hidden) === 1,
    revisionId: row.revision_id === null ? null : Number(row.revision_id),
  };
}
