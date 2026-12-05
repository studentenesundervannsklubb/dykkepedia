/**
 * EXIF orientation (1–8): how the stored pixels must be turned or mirrored
 * to be upright. Browsers now turn pictures themselves when decoding, but
 * not all of them and not in every path, so the upload checks what it got
 * and turns only what is still sideways: never twice.
 */

type Size = { width: number; height: number };

/** 5–8 are quarter turns (with or without mirroring): width and height swap. */
export const swapsSides = (orientation: number) => orientation >= 5 && orientation <= 8;

/** The upright size of a picture stored as `width` × `height`. */
export function orientedSize(orientation: number, width: number, height: number): Size {
  return swapsSides(orientation) ? { width: height, height: width } : { width, height };
}

/**
 * The orientation still to apply to a decoded picture: 1 when the browser
 * already turned it. For quarter turns the decoded size tells (portrait
 * where the file is landscape); for half turns, mirrors and square pictures
 * it cannot, and `browserTurns` (found once with a test picture) decides.
 */
export function orientationToApply(orientation: number, stored: Size, decoded: Size, browserTurns: boolean): number {
  if (orientation < 2 || orientation > 8) return 1;
  if (swapsSides(orientation) && stored.width !== stored.height) {
    const turned = decoded.width === stored.height && decoded.height === stored.width;
    return turned ? 1 : orientation;
  }
  return browserTurns ? 1 : orientation;
}

/**
 * The canvas transform that draws a `width` × `height` picture (as stored)
 * upright into a canvas of its oriented size: [a, b, c, d, e, f] for
 * `setTransform`, before any scaling.
 */
export function orientationTransform(orientation: number, width: number, height: number): [number, number, number, number, number, number] {
  switch (orientation) {
    case 2:
      return [-1, 0, 0, 1, width, 0];
    case 3:
      return [-1, 0, 0, -1, width, height];
    case 4:
      return [1, 0, 0, -1, 0, height];
    case 5:
      return [0, 1, 1, 0, 0, 0];
    case 6:
      return [0, 1, -1, 0, height, 0];
    case 7:
      return [0, -1, -1, 0, height, width];
    case 8:
      return [0, -1, 1, 0, 0, width];
    default:
      return [1, 0, 0, 1, 0, 0];
  }
}
