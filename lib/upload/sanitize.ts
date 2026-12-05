/**
 * The server's check of an uploaded picture, whatever the browser claims.
 * The file must be a complete JPEG within the size limits and already
 * upright (the upload draws it upright and sets Orientation to 1). It is
 * rewritten with nothing but colour information and a rebuilt EXIF block
 * (lib/upload/exif.ts): GPS stays only when the uploader chose to keep it
 * and the file has a position; XMP, IPTC, comments and makers' blocks never
 * stay. The facts stored with the picture (size, date taken, author) are
 * read from the file itself.
 *
 * Storage-agnostic: check-ins use it, and so can any other upload.
 */
import { exifFacts, parseExif, rebuildExif, type ExifFacts } from "@/lib/upload/exif";
import { MAX_EXIF_BYTES, exifBlock, readJpeg, writeJpeg } from "@/lib/upload/jpeg";

export class UploadRejected extends Error {}

export type SanitizeOptions = {
  /** Keep the EXIF block (rebuilt). False drops all metadata, e.g. for a thumbnail. */
  keepExif: boolean;
  /** Keep the GPS position, when there is one. */
  keepGps: boolean;
  maxBytes: number;
  /** The longest side allowed, in pixels. */
  maxSide: number;
};

export type SanitizedJpeg = {
  bytes: Uint8Array;
  width: number;
  height: number;
  takenAt: string | null;
  artist: string | null;
  /** True when the stored file has a GPS position. */
  gpsKept: boolean;
};

export function sanitizeJpeg(input: Uint8Array, options: SanitizeOptions): SanitizedJpeg {
  if (input.length > options.maxBytes) throw new UploadRejected("Bildet er for stort.");
  const file = readJpeg(input);
  if (!file) throw new UploadRejected("Bildet kunne ikke leses. Det må være en JPEG-fil.");
  if (Math.max(file.width, file.height) > options.maxSide) throw new UploadRejected("Bildet er for stort.");
  const block = exifBlock(file);
  const data = block ? parseExif(block) : null;
  const facts: ExifFacts = exifFacts(data);
  if (facts.orientation !== 1) throw new UploadRejected("Bildet må være snudd riktig vei før det lastes opp.");
  const keepGps = options.keepExif && options.keepGps && facts.gps !== null;
  const exif = options.keepExif && data ? rebuildExif(data, { keepGps, width: file.width, height: file.height }) : null;
  if (exif && exif.length > MAX_EXIF_BYTES) throw new UploadRejected("Bildet har for mye metadata.");
  return {
    bytes: writeJpeg(file, exif),
    width: file.width,
    height: file.height,
    takenAt: facts.takenAt,
    artist: facts.artist,
    gpsKept: keepGps,
  };
}
