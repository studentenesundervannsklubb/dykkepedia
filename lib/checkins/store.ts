/**
 * Check-in storage: the dive facts of a comment (`checkins`) and its photos
 * (`checkin_photos`, bytes in the row). Server only.
 *
 * A photo is uploaded on its own request first and waits, unattached, until
 * the comment is posted; posting attaches the waiting photos of the same
 * visitor in the same transaction as the comment. Photos never attached,
 * and those of deleted comments, are swept away.
 *
 * A photo is served only while neither it nor its comment is hidden.
 */
import type { Transaction } from "@libsql/client";
import { db } from "@/lib/db";
import { PENDING_PHOTO_HOURS, type CheckinFacts, type PhotoSize, type PublicPhoto } from "@/lib/checkins/rules";

export type NewPhoto = {
  slug: string;
  voter: string;
  photographer: string;
  takenAt: string | null;
  gpsKept: boolean;
  width: number;
  height: number;
  smallWidth: number;
  smallHeight: number;
  large: Uint8Array;
  small: Uint8Array;
};

/** A photo as the owner sees it in /moderering. */
export type ModeratedPhoto = PublicPhoto & { hidden: boolean; gpsKept: boolean };

export async function storePendingPhoto(photo: NewPhoto): Promise<number> {
  const result = await (await db()).execute({
    sql: `insert into checkin_photos (slug, voter, photographer, taken_at, gps_kept, mime, width, height, small_width, small_height, size, created_at, small, bytes)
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
 * Photos a visitor has uploaded since `since` (ISO), attached or not:
 * check-in photos and pictures uploaded into pages share the limits.
 */
export async function photosUploadedSince(voter: string, since: string): Promise<number> {
  const result = await (await db()).execute({
    sql: `select (select count(*) from checkin_photos where voter = ? and created_at >= ?)
               + (select count(*) from page_pictures where voter = ? and created_at >= ?) as n`,
    args: [voter, since, voter, since],
  });
  return Number(result.rows[0]?.n ?? 0);
}

/** Bytes of all photos uploaded since `since` (ISO), check-ins and pages together. */
export async function photoBytesSince(since: string): Promise<number> {
  const result = await (await db()).execute({
    sql: `select (select coalesce(sum(size), 0) from checkin_photos where created_at >= ?)
               + (select coalesce(sum(size), 0) from page_pictures where created_at >= ?) as n`,
    args: [since, since],
  });
  return Number(result.rows[0]?.n ?? 0);
}

/** Removes photos never posted within PENDING_PHOTO_HOURS, and check-in rows and photos whose comment is gone. */
export async function sweepPhotos(now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - PENDING_PHOTO_HOURS * 60 * 60 * 1000).toISOString();
  await (await db()).batch(
    [
      { sql: "delete from checkin_photos where comment_id is null and created_at < ?", args: [cutoff] },
      "delete from checkin_photos where comment_id is not null and comment_id not in (select id from comments)",
      "delete from checkins where comment_id not in (select id from comments)",
    ],
    "write"
  );
}

export class PhotosNotFound extends Error {
  constructor() {
    super("Fant ikke bildene. Last dem opp igjen.");
  }
}

/**
 * Within the comment's transaction: the dive facts, and the visitor's
 * waiting photos in the order given. Throws PhotosNotFound unless every
 * photo was theirs, for this place, and still waiting.
 */
export async function attachCheckin(tx: Transaction, commentId: number, slug: string, voter: string, facts: CheckinFacts | null, photoIds: number[]) {
  if (facts) {
    await tx.execute({
      sql: "insert into checkins (comment_id, dived_on, visibility_m, water_temp_c, depth_m) values (?, ?, ?, ?, ?)",
      args: [commentId, facts.divedOn, facts.visibility, facts.waterTemp, facts.depth],
    });
  }
  for (const [position, id] of photoIds.entries()) {
    const result = await tx.execute({
      sql: "update checkin_photos set comment_id = ?, position = ? where id = ? and slug = ? and voter = ? and comment_id is null",
      args: [commentId, position, id, slug, voter],
    });
    if (result.rowsAffected !== 1) throw new PhotosNotFound();
  }
}

/** Removes a comment's dive facts and photos (after the comment itself was deleted). */
export async function deleteCheckin(commentId: number) {
  await (await db()).batch(
    [
      { sql: "delete from checkin_photos where comment_id = ?", args: [commentId] },
      { sql: "delete from checkins where comment_id = ?", args: [commentId] },
    ],
    "write"
  );
}

const number = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/** Dive facts and photos for these comments; hidden photos only when `includeHidden`. */
export async function checkinDetails(commentIds: number[], includeHidden: boolean): Promise<{ checkins: Map<number, CheckinFacts>; photos: Map<number, ModeratedPhoto[]> }> {
  const checkins = new Map<number, CheckinFacts>();
  const photos = new Map<number, ModeratedPhoto[]>();
  if (commentIds.length === 0) return { checkins, photos };
  const client = await db();
  const marks = commentIds.map(() => "?").join(", ");
  const [facts, rows] = await Promise.all([
    client.execute({ sql: `select comment_id, dived_on, visibility_m, water_temp_c, depth_m from checkins where comment_id in (${marks})`, args: commentIds }),
    client.execute({
      sql: `select id, comment_id, width, height, small_width, small_height, photographer, taken_at, gps_kept, hidden from checkin_photos
            where comment_id in (${marks}) ${includeHidden ? "" : "and hidden = 0"} order by comment_id, position`,
      args: commentIds,
    }),
  ]);
  for (const row of facts.rows) {
    checkins.set(Number(row.comment_id), {
      divedOn: String(row.dived_on),
      visibility: number(row.visibility_m),
      waterTemp: number(row.water_temp_c),
      depth: number(row.depth_m),
    });
  }
  for (const row of rows.rows) {
    const commentId = Number(row.comment_id);
    const list = photos.get(commentId) ?? [];
    list.push({
      id: Number(row.id),
      width: Number(row.width),
      height: Number(row.height),
      smallWidth: Number(row.small_width),
      smallHeight: Number(row.small_height),
      photographer: String(row.photographer),
      takenAt: (row.taken_at as string | null) ?? null,
      gpsKept: Number(row.gps_kept) === 1,
      hidden: Number(row.hidden) === 1,
    });
    photos.set(commentId, list);
  }
  return { checkins, photos };
}

const COLUMN: Record<PhotoSize, string> = { liten: "small", stor: "bytes" };

function bytesOf(value: unknown): Uint8Array | null {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (value instanceof Uint8Array) return value;
  return null;
}

/**
 * The bytes visitors may see: the photo and its comment both shown, the
 * comment still there. With `bytes: false` only whether it may be seen
 * (true) or not (null), for answering a revalidation without reading the blob.
 */
export async function visiblePhoto(id: number, size: PhotoSize, bytes = true): Promise<Uint8Array | true | null> {
  const result = await (await db()).execute({
    sql: `select ${bytes ? `p.${COLUMN[size]} as data` : "1 as data"} from checkin_photos p join comments c on c.id = p.comment_id
          where p.id = ? and p.hidden = 0 and c.hidden = 0`,
    args: [id],
  });
  const row = result.rows[0];
  if (!row) return null;
  return bytes ? bytesOf(row.data) : true;
}

/** For /moderering: any attached photo, hidden or not. */
export async function moderatorPhoto(id: number, size: PhotoSize): Promise<Uint8Array | null> {
  const result = await (await db()).execute({ sql: `select ${COLUMN[size]} as data from checkin_photos where id = ? and comment_id is not null`, args: [id] });
  return bytesOf(result.rows[0]?.data);
}

export async function setPhotoHidden(id: number, hidden: boolean): Promise<boolean> {
  const result = await (await db()).execute({ sql: "update checkin_photos set hidden = ? where id = ? and comment_id is not null", args: [hidden ? 1 : 0, id] });
  return result.rowsAffected > 0;
}

/** The stored large file, for checks and tests. */
export async function storedPhoto(id: number): Promise<{ bytes: Uint8Array; small: Uint8Array; gpsKept: boolean; hidden: boolean; commentId: number | null } | null> {
  const result = await (await db()).execute({ sql: "select comment_id, gps_kept, hidden, small, bytes from checkin_photos where id = ?", args: [id] });
  const row = result.rows[0];
  if (!row) return null;
  return {
    bytes: bytesOf(row.bytes)!,
    small: bytesOf(row.small)!,
    gpsKept: Number(row.gps_kept) === 1,
    hidden: Number(row.hidden) === 1,
    commentId: row.comment_id === null ? null : Number(row.comment_id),
  };
}
