import "./site-logo.css";
import { LOGO } from "./site-logo-markup";

/**
 * The header's logo, drawn into the page so the link around it can set it going: while the link is hovered or
 * focused the diver breathes out three puffs of bubbles (site-logo.css; nothing moves for a reader who asks for
 * less motion, and phones have no hover). A server component, handed to the header from app/layout.tsx, so the
 * drawing is in the page's HTML and not in its scripts. The drawing is written by scripts/logo/build.ts.
 *
 * It is the 2008 logo, redrawn, with a short arrow that ends level with the diver's hands, so the word is as
 * large as the row allows. The diver, the «y» and the arrow hang below the word, so from 480 px the picture is
 * moved down until the word itself, cap line to baseline, sits in the middle of the row (1 px above it): 4 px at
 * 33 px high, 5.5 px at 40. From 560 px there is room beside the menu for the larger size.
 * Below 480 px there is room only for the mark, the diver holding the D: the same drawing with the word and the
 * arrow (class dl-w) left out, in a span as wide as the mark (178 of the drawing's 577 units, plus the 8 px
 * below), 42 px high, 36 px under 360 px. The row's upper edge is nearer there, so the bubbles rise less far.
 *
 * The span is as high as the row and cuts off what leaves it, so the bubbles stay in the header. It reaches 8 px
 * past the drawing on both sides without taking room, and carries the link's focus ring, drawn inside its edge:
 * a ring around the link itself would be cut off by the top of the window. Expects `group` on the link.
 */
export function SiteLogo() {
  return (
    <span className="-mx-2 flex h-full w-[86.4px] items-center overflow-hidden rounded-lg px-2 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 group-focus-visible:outline-ring min-[360px]:w-[98.1px] min-[480px]:w-auto">
      <svg
        viewBox={LOGO.viewBox}
        aria-hidden="true"
        focusable="false"
        className="aspect-[577/91] h-9 w-auto flex-none overflow-visible [--dl-rise:.7] min-[360px]:h-[42px] min-[480px]:h-[33px] min-[480px]:translate-y-1 min-[480px]:[--dl-rise:1] min-[560px]:h-10 min-[560px]:translate-y-[5.5px] [&_.dl-w]:hidden min-[480px]:[&_.dl-w]:inline"
        dangerouslySetInnerHTML={{ __html: LOGO.inner }}
      />
    </span>
  );
}
