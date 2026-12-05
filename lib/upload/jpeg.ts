/**
 * The structure of a JPEG file: its marker segments, the picture's size
 * (from the frame header, SOF) and the compressed data. Enough to swap the
 * metadata of a file without decoding it. Runs in the browser and on the
 * server (plain Uint8Array, no Node APIs).
 */

export type JpegSegment = {
  /** The byte after 0xFF, e.g. 0xE1 for APP1. */
  marker: number;
  /** The whole segment, marker and length included. */
  bytes: Uint8Array;
  /** The payload after the two length bytes. */
  payload: Uint8Array;
};

export type JpegFile = {
  width: number;
  height: number;
  /** Every segment before the first scan, in file order (SOI not included). */
  header: JpegSegment[];
  /** From the first scan (SOS) up to and including the end marker (EOI). */
  body: Uint8Array;
};

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const APP0 = 0xe0;
const APP1 = 0xe1;
const APP2 = 0xe2;
const APP14 = 0xee;
const COM = 0xfe;

/** Frame headers that carry the picture size: all SOFn except DHT (C4), JPG (C8) and DAC (CC). */
function isFrameHeader(marker: number) {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
}

const startsWith = (bytes: Uint8Array, text: string) => text.length <= bytes.length && [...text].every((char, index) => bytes[index] === char.charCodeAt(0));

export const EXIF_HEADER = "Exif\0\0";
const isExif = (segment: JpegSegment) => segment.marker === APP1 && startsWith(segment.payload, EXIF_HEADER);
const isMetadata = (segment: JpegSegment) => segment.marker === COM || (segment.marker >= APP0 && segment.marker <= 0xef);

/**
 * Segments that say how to decode the colours and carry nothing about the
 * photographer or the place: the JFIF header, an ICC colour profile and
 * Adobe's colour-transform flag. Every other APPn segment (EXIF, XMP,
 * Photoshop/IPTC, makers' own) and comments are left out when a file is
 * rewritten.
 */
function isColourSegment(segment: JpegSegment) {
  if (segment.marker === APP0) return startsWith(segment.payload, "JFIF\0");
  if (segment.marker === APP2) return startsWith(segment.payload, "ICC_PROFILE\0");
  if (segment.marker === APP14) return startsWith(segment.payload, "Adobe");
  return false;
}

/** The file split into segments, or null when it is not a complete JPEG with one frame. */
export function readJpeg(bytes: Uint8Array): JpegFile | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) return null;
  const header: JpegSegment[] = [];
  let width = 0;
  let height = 0;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    // Any number of 0xFF fill bytes may come before a marker.
    let markerAt = at + 1;
    while (markerAt < bytes.length && bytes[markerAt] === 0xff) markerAt++;
    const marker = bytes[markerAt];
    if (marker === undefined || marker === SOI || marker === EOI || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x00 || marker === 0x01) return null;
    if (markerAt + 3 > bytes.length) return null;
    const length = (bytes[markerAt + 1] << 8) | bytes[markerAt + 2];
    const end = markerAt + 1 + length;
    if (length < 2 || end > bytes.length) return null;
    if (marker === SOS) {
      if (width === 0 || height === 0) return null;
      const stop = endOfImage(bytes, end);
      return stop === null ? null : { width, height, header, body: bytes.subarray(at, stop) };
    }
    const segment = { marker, bytes: bytes.subarray(at, end), payload: bytes.subarray(markerAt + 3, end) };
    if (isFrameHeader(marker)) {
      // Precision (1), height (2), width (2). One frame per file.
      if (width !== 0 || length < 8) return null;
      height = (segment.payload[1] << 8) | segment.payload[2];
      width = (segment.payload[3] << 8) | segment.payload[4];
      if (width === 0 || height === 0) return null;
    }
    header.push(segment);
    at = end;
  }
  return null;
}

/**
 * Just after EOI. In compressed data 0xFF appears only as 0xFF00 (stuffing),
 * as fill or as a restart marker; any other marker starts a segment (more
 * tables and scans in a progressive file), which is walked over by its
 * length. Whatever follows EOI is dropped.
 */
function endOfImage(bytes: Uint8Array, from: number): number | null {
  let at = from;
  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) {
      at++;
      continue;
    }
    const next = bytes[at + 1];
    if (next === 0xff) {
      at++;
      continue;
    }
    if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
      at += 2;
      continue;
    }
    if (next === EOI) return at + 2;
    if (next === SOI || at + 3 >= bytes.length) return null;
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}

/** The TIFF block of the file's EXIF segment (after "Exif\0\0"), or null. */
export function exifBlock(file: JpegFile): Uint8Array | null {
  const segment = file.header.find(isExif);
  return segment ? segment.payload.subarray(EXIF_HEADER.length) : null;
}

/** The largest TIFF block one APP1 segment can hold. */
export const MAX_EXIF_BYTES = 0xffff - 2 - EXIF_HEADER.length;

/**
 * The same picture with the given EXIF block as its only metadata (none
 * when null): SOI, JFIF, the EXIF segment, then the colour segments,
 * tables, frame header and compressed data as they were. Bytes after EOI
 * are cut.
 */
export function writeJpeg(file: JpegFile, exif: Uint8Array | null): Uint8Array {
  if (exif && exif.length > MAX_EXIF_BYTES) throw new RangeError("The EXIF block does not fit in one segment.");
  const kept = file.header.filter((segment) => !isMetadata(segment) || isColourSegment(segment));
  const parts: Uint8Array[] = [new Uint8Array([0xff, SOI]), ...kept.filter((segment) => segment.marker === APP0).map((segment) => segment.bytes)];
  if (exif) {
    const length = 2 + EXIF_HEADER.length + exif.length;
    parts.push(new Uint8Array([0xff, APP1, length >> 8, length & 0xff, ...[...EXIF_HEADER].map((char) => char.charCodeAt(0))]), exif);
  }
  parts.push(...kept.filter((segment) => segment.marker !== APP0).map((segment) => segment.bytes), file.body);
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** What metadata a file carries besides colour information. */
export function metadataIn(file: JpegFile): { exif: boolean; other: boolean } {
  return {
    exif: file.header.some(isExif),
    other: file.header.some((segment) => isMetadata(segment) && !isExif(segment) && !isColourSegment(segment)),
  };
}
