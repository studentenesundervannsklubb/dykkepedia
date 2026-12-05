/**
 * When a photo was taken, as the camera recorded it: the EXIF tag
 * DateTimeOriginal, read straight from the file's bytes.
 *
 * The tag lives in a TIFF structure: in a JPEG's APP1 "Exif" segment, in a
 * PNG's eXIf chunk, or at the start of a TIFF file. Pictures exported from
 * Lightroom and the like may carry the date only in their XMP packet
 * (exif:DateTimeOriginal or photoshop:DateCreated, the fields MediaWiki also
 * read as the date taken), which is used when the EXIF tag is missing.
 * Only the first part of a file is needed (metadata comes before the picture
 * data), so callers may pass a truncated copy; every read is bounds-checked
 * and a damaged file gives null, never an error.
 *
 * The camera stores local time without a zone, so the result is local time
 * too ("2008-08-09T17:04:24"): show it as recorded, never convert it. A zone
 * in an XMP date is dropped for the same reason.
 */

const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TYPE_ASCII = 2;
const TYPE_LONG = 4;

/** DateTimeOriginal as ISO local time without a zone, or null when the file has none. */
export function exifDateTaken(bytes: Uint8Array): string | null {
  const { tiff, xmp } = metadataBlocks(bytes);
  const raw = tiff ? readDateTimeOriginal(tiff) : null;
  const fromExif = raw === null ? null : parseExifDate(raw);
  if (fromExif) return fromExif;
  return xmp ? xmpDateTaken(xmp) : null;
}

type Blocks = { tiff: DataView | null; xmp: string | null };

/** The TIFF structure holding a file's EXIF data and its XMP packet, wherever the format keeps them. */
function metadataBlocks(bytes: Uint8Array): Blocks {
  if (bytes.length < 8) return { tiff: null, xmp: null };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegBlocks(bytes, view);
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) return { tiff: pngExif(bytes, view), xmp: null };
  if (isTiffHeader(bytes, 0)) return { tiff: view, xmp: null };
  return { tiff: null, xmp: null };
}

function isTiffHeader(bytes: Uint8Array, at: number) {
  const a = bytes[at], b = bytes[at + 1], c = bytes[at + 2], d = bytes[at + 3];
  return (a === 0x49 && b === 0x49 && c === 0x2a && d === 0x00) || (a === 0x4d && b === 0x4d && c === 0x00 && d === 0x2a);
}

const XMP_ID = "http://ns.adobe.com/xap/1.0/\0";

/** Walk the JPEG segments up to the picture data, collecting APP1 "Exif\0\0" and the XMP packet. */
function jpegBlocks(bytes: Uint8Array, view: DataView): Blocks {
  const found: Blocks = { tiff: null, xmp: null };
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return found;
    const marker = bytes[at + 1];
    // Fill bytes before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // Markers without a length: TEM and RST0–RST7.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    // Start of scan or end of image: the metadata is behind us.
    if (marker === 0xda || marker === 0xd9) return found;
    const length = view.getUint16(at + 2);
    if (length < 2) return found;
    const start = at + 4;
    const end = Math.min(at + 2 + length, bytes.length);
    if (marker === 0xe1 && !found.tiff && end - start >= 14 && ascii(bytes, start, 6) === "Exif\0\0" && isTiffHeader(bytes, start + 6)) {
      found.tiff = new DataView(bytes.buffer, bytes.byteOffset + start + 6, end - start - 6);
    } else if (marker === 0xe1 && found.xmp === null && ascii(bytes, start, XMP_ID.length) === XMP_ID) {
      found.xmp = new TextDecoder().decode(bytes.subarray(start + XMP_ID.length, end));
    }
    at += 2 + length;
  }
  return found;
}

/** exif:DateTimeOriginal, else photoshop:DateCreated, as attribute or element. */
function xmpDateTaken(xmp: string): string | null {
  for (const name of ["exif:DateTimeOriginal", "photoshop:DateCreated"]) {
    const match = xmp.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']|<${name}>\\s*([^<]+?)\\s*</${name}>`));
    const value = match?.[1] ?? match?.[2];
    const parsed = value ? parseExifDate(value) : null;
    if (parsed) return parsed;
  }
  return null;
}

/** Walk the PNG chunks for eXIf, which holds a bare TIFF structure. */
function pngExif(bytes: Uint8Array, view: DataView): DataView | null {
  let at = 8;
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at);
    const type = ascii(bytes, at + 4, 4);
    const start = at + 8;
    if (type === "eXIf") {
      const end = Math.min(start + length, bytes.length);
      return end - start >= 8 && isTiffHeader(bytes, start) ? new DataView(bytes.buffer, bytes.byteOffset + start, end - start) : null;
    }
    if (type === "IDAT" || type === "IEND") return null;
    at = start + length + 4;
  }
  return null;
}

/** IFD0 → Exif sub-IFD → DateTimeOriginal, as the stored text. */
function readDateTimeOriginal(tiff: DataView): string | null {
  if (tiff.byteLength < 8) return null;
  const little = tiff.getUint8(0) === 0x49;
  const u16 = (at: number) => (at + 2 <= tiff.byteLength ? tiff.getUint16(at, little) : null);
  const u32 = (at: number) => (at + 4 <= tiff.byteLength ? tiff.getUint32(at, little) : null);

  /** The 12-byte entry for a tag in the IFD at `ifd`, or null. */
  const findEntry = (ifd: number, tag: number) => {
    const count = u16(ifd);
    if (count === null) return null;
    for (let index = 0; index < count; index += 1) {
      const entry = ifd + 2 + index * 12;
      const entryTag = u16(entry);
      if (entryTag === null) return null;
      if (entryTag === tag) return entry;
    }
    return null;
  };

  const ifd0 = u32(4);
  if (ifd0 === null) return null;
  const pointer = findEntry(ifd0, TAG_EXIF_IFD);
  if (pointer === null || u16(pointer + 2) !== TYPE_LONG) return null;
  const exifIfd = u32(pointer + 8);
  if (exifIfd === null) return null;
  const entry = findEntry(exifIfd, TAG_DATE_TIME_ORIGINAL);
  if (entry === null || u16(entry + 2) !== TYPE_ASCII) return null;
  const count = u32(entry + 4);
  if (count === null || count === 0) return null;
  // Up to four bytes sit in the entry itself; longer values elsewhere.
  const offset = count <= 4 ? entry + 8 : u32(entry + 8);
  if (offset === null || offset + count > tiff.byteLength) return null;
  let text = "";
  for (let index = 0; index < count; index += 1) {
    const code = tiff.getUint8(offset + index);
    if (code === 0) break;
    text += String.fromCharCode(code);
  }
  return text;
}

/**
 * "2008:08:09 17:04:24" → "2008-08-09T17:04:24". Cameras without a set clock
 * write zeros or blanks; those, and anything that is not a real date, give null.
 */
export function parseExifDate(raw: string): string | null {
  // Some cameras pad with spaces instead of zeros: "2011: 3:13 12:36:54".
  const match = raw.trim().match(/^(\d{4})[:\-/.] ?(\d{1,2})[:\-/.] ?(\d{1,2})(?:[ T]+ ?(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const year = Number(y), month = Number(mo), day = Number(d);
  if (year < 1826 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  const date = `${y}-${pad(month)}-${pad(day)}`;
  if (h === undefined) return date;
  if (Number(h) > 23 || Number(mi) > 59 || Number(s ?? 0) > 59) return date;
  return `${date}T${pad(Number(h))}:${mi}:${s ?? "00"}`;
}

const pad = (value: number) => String(value).padStart(2, "0");

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function ascii(bytes: Uint8Array, at: number, length: number) {
  let text = "";
  for (let index = at; index < at + length && index < bytes.length; index += 1) text += String.fromCharCode(bytes[index]);
  return text;
}
