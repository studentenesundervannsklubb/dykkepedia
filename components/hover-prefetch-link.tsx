"use client";

import Link from "next/link";
import { type ComponentProps, useEffect, useRef, useState } from "react";

/** How long the mouse rests on a link before it prefetches: a pointer passing over a list on its way elsewhere fetches nothing. */
const REST_MS = 100;

/**
 * The site's link (the default export; imported as `Link` everywhere): it prefetches its page only once the mouse rests
 * on it or it gets keyboard focus, not when it scrolls into view. First made for the long, generated lists (the map's
 * side list and its hover card, Oversikt, Bilder, Siste endringer, search results); since 2026-12-06 for every link,
 * header, footer and page buttons included. Measured on a local production build with the same visit (map, three place
 * pages, /oversikt; empty cache): 636–656 requests to the site with plain links, 285 with this link in the lists only,
 * 154 with it everywhere (83 of them reaching the server, the rest from the browser cache): about 0.42 M a month at 5,000 visits.
 * Only links that never prefetch (`prefetch={false}`) use next/link directly.
 * A plain <Link> prefetches as soon as it is visible, about four requests each (the route tree and its segments),
 * and these lists made most of a visit's requests to Vercel, whose free plan allows a million a month.
 *
 * The pattern is Next.js's «Hover-triggered prefetch» (node_modules/next/dist/docs/01-app/02-guides/prefetching.md):
 * `prefetch={false}` never prefetches, `null` is the default, which prefetches a link in view, as this one now is.
 *
 * Touch screens have no hover, so a tap loads the page without a prefetch first. That is quick enough, because
 * the pages are prerendered and cached. A tap's emulated mouse events and focus are ignored on purpose: a prefetch
 * started by the tap itself only added requests beside the navigation's own.
 */
export function HoverPrefetchLink({ onPointerEnter, onPointerLeave, onFocus, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [active, setActive] = useState(false);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  return (
    <Link
      {...props}
      prefetch={active ? null : false}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && !active) rest.current = setTimeout(() => setActive(true), REST_MS);
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        clearTimeout(rest.current);
        onPointerLeave?.(event);
      }}
      onFocus={(event) => {
        // Keyboard focus only: a tap or click also focuses the link, but not :focus-visible.
        if (event.currentTarget.matches(":focus-visible")) setActive(true);
        onFocus?.(event);
      }}
    />
  );
}

export default HoverPrefetchLink;
