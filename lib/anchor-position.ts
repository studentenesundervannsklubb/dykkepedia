type Box = { top: number; bottom: number; left: number; right: number };
type Size = { width: number; height: number };

/** Where a fixed box goes beside its anchor: above or below it, `top` or `bottom` set, and the height there is room for. */
export type AnchorSpot = { left: number; top?: number; bottom?: number; maxHeight: number };

/**
 * A floating panel beside the element that opened it. Above the anchor when
 * it fits there, or when there is more room above than below; else below.
 * Lined up with the anchor's right edge when the anchor is in the right half
 * of the screen, else with its left edge, and kept `margin` from the edges.
 * An anchor scrolled out of view leaves the panel at that edge of the screen.
 */
export function besideAnchor(anchor: Box, size: Size, viewport: Size, gap = 8, margin = 8): AnchorSpot {
  const lineUp = (anchor.left + anchor.right) / 2 > viewport.width / 2 ? anchor.right - size.width : anchor.left;
  const left = Math.max(margin, Math.min(lineUp, viewport.width - size.width - margin));
  const top = Math.min(Math.max(anchor.top, 0), viewport.height);
  const bottom = Math.min(Math.max(anchor.bottom, 0), viewport.height);
  const above = top - gap - margin;
  const below = viewport.height - bottom - gap - margin;
  return above >= size.height || above > below
    ? { left, bottom: viewport.height - top + gap, maxHeight: above }
    : { left, top: bottom + gap, maxHeight: below };
}
