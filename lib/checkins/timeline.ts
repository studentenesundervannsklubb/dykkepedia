/**
 * A place's photo timeline: its check-in photos, the pictures on its page,
 * and old wiki pictures that belong to it without being on the page («Fra
 * arkivet»), newest first, grouped by year; pictures without a date come
 * last. Pure functions, shared by the server (old pictures) and the
 * browser (check-in photos).
 */
import type { ImageInfo } from "@/lib/content/types";
import { inlineText, type Block, type Inline } from "@/lib/doc/model";
import { mediaUrl, pagePictureUrl } from "@/lib/media-url";
import { osloDay, photoUrl, type PublicComment } from "@/lib/checkins/rules";

export type PictureDateKind = "taken" | "uploaded" | "dived" | "posted";

export type TimelinePicture = {
  key: string;
  /** The picture itself, for the enlarged view and "Vis originalfilen". */
  src: string;
  /** Our own small copy (check-in photos), shown as it is; null: the image resizer makes one from `src`. */
  thumb: string | null;
  width: number;
  height: number;
  alt: string;
  /** The page's caption for the picture. */
  caption: string | null;
  /** The «Foto» name. */
  credit: string | null;
  /** "YYYY-MM-DD", or "YYYY-MM-DDTHH:MM" when the camera recorded a time (wall clock, no zone). */
  date: string | null;
  dateKind: PictureDateKind | null;
  origin: "checkin" | "page" | "archive";
  /** The check-in the photo belongs to. */
  commentId: number | null;
};

/** What the old wiki's file records say about a picture (content/archive/files.json). */
export type ArchiveDates = { taken: string | null; uploaded: string | null };

/**
 * A date as recorded → "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". Camera times
 * ("2009:07:18 13:36:10", "2009-07-18T13:36:10") are wall clock and kept as
 * they are; a time with a zone ("…Z", "+02:00") is a moment and becomes its
 * date in Norway.
 */
export function normalizeWhen(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = text.match(/^(\d{4})[-:](\d{2})[-:](\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/);
  if (!match) return null;
  const [, year, month, day, hour, minute, zone] = match;
  if (Number(year) < 1900 || Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > 31) return null;
  if (zone) return osloDay(`${year}-${month}-${day}T${hour ?? "12"}:${minute ?? "00"}:00${zone === "Z" ? "Z" : zone}`);
  return hour !== undefined ? `${year}-${month}-${day}T${hour}:${minute}` : `${year}-${month}-${day}`;
}

const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
const KIND_WORDS: Record<PictureDateKind, string> = { taken: "Tatt", uploaded: "Lastet opp", dived: "Dykket", posted: "Lagt ut" };

/** «12. mars 2024», or «12. mars 2024 kl. 10.42» with a time; read from the text, never converted. */
export function formatWhen(date: string): string {
  const [day, time] = date.split("T");
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  const text = `${dayOfMonth}. ${MONTHS[month - 1]} ${year}`;
  return time ? `${text} kl. ${time.slice(0, 5).replace(":", ".")}` : text;
}

/** «Tatt 12. mars 2024 kl. 10.42», «Lastet opp 3. mai 2010» … */
export function describeDate(picture: Pick<TimelinePicture, "date" | "dateKind">): string | null {
  if (!picture.date || !picture.dateKind) return null;
  return `${KIND_WORDS[picture.dateKind]} ${formatWhen(picture.date)}`;
}

function dated(dates: ArchiveDates | null): Pick<TimelinePicture, "date" | "dateKind"> {
  const taken = normalizeWhen(dates?.taken);
  if (taken) return { date: taken, dateKind: "taken" };
  const uploaded = normalizeWhen(dates?.uploaded);
  if (uploaded) return { date: uploaded, dateKind: "uploaded" };
  return { date: null, dateKind: null };
}

type ImageLike = { src?: string; width?: number; height?: number; alt?: string; caption?: Inline[] | null; upload?: number; credit?: string };

/**
 * The pictures on a page (its main picture first, then the text's), each
 * once, with dates when known: an archive picture's by its media path, one
 * uploaded in the editor by its id (taken, else uploaded).
 */
export function pagePictures(
  page: { image: ImageInfo | null; imageCaption: Inline[] | null; blocks: Block[] },
  datesOf: (path: string) => ArchiveDates | null = () => null,
  uploadDatesOf: (id: number) => ArchiveDates | null = () => null
): TimelinePicture[] {
  const found: ImageLike[] = [];
  if (page.image) found.push({ ...page.image, caption: page.imageCaption });
  for (const block of page.blocks) {
    if (block.type === "image") found.push(block.image);
    if (block.type === "gallery") found.push(...block.images);
  }
  const seen = new Set<string>();
  const pictures: TimelinePicture[] = [];
  for (const image of found) {
    if (image.upload) {
      // Uploaded in the editor: our own small copy, shown as it is (as check-in photos).
      const key = `page:upload:${image.upload}`;
      if (!image.width || !image.height || seen.has(key)) continue;
      seen.add(key);
      const caption = image.caption ? inlineText(image.caption) || null : null;
      pictures.push({
        key,
        src: pagePictureUrl(image.upload, "stor"),
        thumb: pagePictureUrl(image.upload, "liten"),
        width: image.width,
        height: image.height,
        alt: image.alt || caption || "",
        caption,
        credit: image.credit ?? null,
        ...dated(uploadDatesOf(image.upload)),
        origin: "page",
        commentId: null,
      });
      continue;
    }
    const src = mediaUrl(image.src);
    if (!image.src || !src || !image.width || !image.height || seen.has(image.src)) continue;
    seen.add(image.src);
    const caption = image.caption ? inlineText(image.caption) || null : null;
    pictures.push({
      key: `page:${image.src}`,
      src,
      thumb: null,
      width: image.width,
      height: image.height,
      alt: image.alt || caption || "",
      caption,
      credit: null,
      ...dated(datesOf(image.src)),
      origin: "page",
      commentId: null,
    });
  }
  return pictures;
}

/** One picture of the old wiki that belongs to a place without being on its page. */
export type ArchivePicture = { path: string; width: number; height: number; dates: ArchiveDates };

export function archivePictures(pictures: ArchivePicture[]): TimelinePicture[] {
  return pictures.flatMap((picture) => {
    const src = mediaUrl(picture.path);
    if (!src) return [];
    return [
      {
        key: `archive:${picture.path}`,
        src,
        thumb: null,
        width: picture.width,
        height: picture.height,
        alt: "",
        caption: null,
        credit: null,
        ...dated(picture.dates),
        origin: "archive" as const,
        commentId: null,
      },
    ];
  });
}

/** Every visible photo of the check-ins, dated by the camera, else the dive, else the post. */
export function checkinPictures(comments: PublicComment[]): TimelinePicture[] {
  return comments.flatMap((comment) =>
    comment.photos.map((photo): TimelinePicture => {
      const taken = normalizeWhen(photo.takenAt);
      const when: Pick<TimelinePicture, "date" | "dateKind"> = taken
        ? { date: taken, dateKind: "taken" }
        : comment.checkin
          ? { date: comment.checkin.divedOn, dateKind: "dived" }
          : { date: osloDay(comment.createdAt), dateKind: "posted" };
      return {
        key: `checkin:${photo.id}`,
        src: photoUrl(photo.id, "stor"),
        thumb: photoUrl(photo.id, "liten"),
        width: photo.width,
        height: photo.height,
        alt: comment.body ? comment.body.slice(0, 120) : "",
        caption: null,
        credit: photo.photographer,
        ...when,
        origin: "checkin",
        commentId: comment.id,
      };
    })
  );
}

export type TimelineGroup = { key: string; label: string; pictures: TimelinePicture[] };

/** Newest first, by year; undated pictures in a last group. Pictures with the same date keep their order. */
export function timelineGroups(pictures: TimelinePicture[]): TimelineGroup[] {
  const datedPictures = pictures.filter((picture) => picture.date).sort((a, b) => (a.date! < b.date! ? 1 : a.date! > b.date! ? -1 : 0));
  const groups: TimelineGroup[] = [];
  for (const picture of datedPictures) {
    const year = picture.date!.slice(0, 4);
    const last = groups.at(-1);
    if (last?.key === year) last.pictures.push(picture);
    else groups.push({ key: year, label: year, pictures: [picture] });
  }
  const undated = pictures.filter((picture) => !picture.date);
  if (undated.length > 0) groups.push({ key: "undated", label: "Uten dato", pictures: undated });
  return groups;
}
