// Written by scripts/logo/build.ts (docs/logo.md). Don't edit it: change the script or its parts and run it again.

/**
 * The header's pictures (in public/, each with its viewBox's width and height) and, as the inside of an <svg> with
 * BUBBLES.viewBox (the mark's), the bubbles laid over them. The bubbles are moved by site-logo.css.
 */
export const LOGO = { src: "/logo/dykkepedia-logo-short-on-dark.svg", width: 577, height: 91 };
export const MARK = { src: "/logo/dykkepedia-mark-on-dark.svg", width: 178, height: 91 };
export const BUBBLES = { viewBox: "2 5 178 91", inner: "<g class=\"dl-b\" fill=\"#fff\" fill-opacity=\".4\" stroke=\"#fff\" stroke-width=\"2.1\"><circle cx=\"108\" cy=\"35\" r=\"4.2\"/><circle cx=\"109.2\" cy=\"35\" r=\"3.2\"/><circle cx=\"107.4\" cy=\"35\" r=\"6\"/><circle cx=\"108.8\" cy=\"35\" r=\"3.8\"/><circle cx=\"107.8\" cy=\"35\" r=\"5\"/></g>" };
