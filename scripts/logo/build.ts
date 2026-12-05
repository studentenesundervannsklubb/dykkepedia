/**
 * Writes every logo file from the parts in scripts/logo/parts.ts (docs/logo.md says how those were made):
 *
 *   bun scripts/logo/build.ts                     public/dykkepedia-*.svg, app/icon.svg, app/apple-icon.png, app/favicon.ico
 *   bun scripts/logo/build.ts --variations <dir>  also the variations shown to the owner, as SVG files in <dir>
 *
 * The PNG and ICO files are rasterised with sharp, which Next brings along (it is not a dependency of its own here).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ARROW, CORNER, DIVER, FIRST_E_DX, LETTERS, SECOND_K_DX, STEM, TAGLINE, TAGLINE_STROKE } from "./parts";

const ROOT = path.resolve(import.meta.dirname, "../..");

/** Path data moved along x (the parts use absolute M, L, C and Z only, so every other number is an x). */
function shiftX(d: string, dx: number): string {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (m) => (i++ % 2 === 0 ? String(Math.round((Number(m) + dx) * 100) / 100) : m));
}
const YKKEPEDIA = [LETTERS.y, LETTERS.k, shiftX(LETTERS.k, SECOND_K_DX), shiftX(LETTERS.e, FIRST_E_DX), LETTERS.p, LETTERS.e, LETTERS.d, LETTERS.i, LETTERS.a].join("");

type Rgb = [number, number, number];
type Theme = { top: Rgb; bottom: Rgb; diver: string };
/** The original colours: black diver, letters black at the cap line to #004bbe at the foot of the «p» stem. */
const LIGHT: Theme = { top: [0, 0, 0], bottom: [0, 75, 190], diver: "#000" };
/** For the navy header: white diver, letters white to sky blue. */
const DARK: Theme = { top: [255, 255, 255], bottom: [111, 168, 255], diver: "#fff" };

const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
/**
 * The gradient of the letters as measured down the «k» stem of the bitmap: not quite linear (slow at the top),
 * so it has a stop for every twelve rows. It ends at y 70; below that the last colour goes on (the arrow).
 */
const RAMP: Array<[y: number, share: number]> = [[8, 0], [24, 0.232], [36, 0.453], [48, 0.679], [60, 0.879], [70, 1]];
const mix = (t: Theme, share: number) => hex(t.top.map((v, i) => v + (t.bottom[i] - v) * share));
const gradient = (t: Theme) =>
  `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="70">${RAMP.map(([y, s]) => `<stop offset="${Math.round(((y - 8) / 62) * 1000) / 1000}" stop-color="${mix(t, s)}"/>`).join("")}</linearGradient>`;

const n = (v: number) => String(Math.round(v * 100) / 100);
/** The arrow under the «p»: the stem from where the gradient ends, then a head `head` times the original's, down to `tip`. */
function arrow(tip: number, head = 1): string {
  const top = tip - (ARROW.tip - ARROW.headTop) * head, half = (ARROW.headWidth / 2) * head;
  const { left, right, mid, arrowFrom } = STEM;
  if (top <= arrowFrom) return `M${n(mid - half)} ${n(top)}H${n(mid + half)}L${n(mid)} ${n(tip)}Z`;
  return `M${left} ${arrowFrom}H${right}V${n(top)}H${n(mid + half)}L${n(mid)} ${n(tip)}L${n(mid - half)} ${n(top)}H${left}Z`;
}

type Logo = {
  theme: Theme;
  /** x, y, width, height in the parts' coordinates. */
  box: [number, number, number, number];
  /** Where the arrow ends and how large its head is; none for the mark. */
  arrow?: { tip: number; head?: number; ticks?: number[] };
  /** Only the diver and the D. */
  mark?: boolean;
  tagline?: boolean;
  /** The diver glides in and the arrow drops, once, when the picture loads. */
  animated?: boolean;
};

/**
 * The flag of the 2010 picture: 13.75 x 10 (the flag's 22:16), tilted 11 degrees, measured off the bitmap. The
 * bars have the flag's own widths, 6-1-2-1-6 down and 12-1-2-1-6 along: the bitmap has the hoist on the right.
 */
const FLAG = `<g transform="rotate(-11 98.5 62.2)"><path fill="#ef2b2d" d="M91.6 57.2h13.75v10h-13.75z"/><path fill="#fff" d="M99.1 57.2h2.5v10h-2.5zM91.6 60.95h13.75v2.5h-13.75z"/><path fill="#002868" d="M99.73 57.2h1.25v10h-1.25zM91.6 61.58h13.75v1.25h-13.75z"/></g>`;

function logo(o: Logo): string {
  const t = o.theme, dark = t === DARK;
  const [x, y, w, h] = o.box;
  const defs: string[] = [gradient(t)];
  const anim = (cls: string) => (o.animated ? ` class="${cls}"` : "");
  // On navy the white diver would melt into the pale top of the D: cut a thin gap around him out of the letter.
  if (dark) defs.push(`<path id="d" d="${DIVER}"/>`, `<mask id="k" maskUnits="userSpaceOnUse" x="100" y="0" width="90" height="80"><path fill="#fff" d="M100 0h90v80h-90z"/><use href="#d"${anim("dv")} stroke="#000" stroke-width="3" stroke-linejoin="round"/></mask>`);
  const tip = o.arrow?.tip ?? 0;
  if (o.animated && o.arrow) defs.push(`<clipPath id="c"><path d="M350 ${STEM.arrowFrom}h56v${n(tip - STEM.arrowFrom + 2)}h-56z"/></clipPath>`);
  const style = o.animated
    ? `<style>@media (prefers-reduced-motion:no-preference){.dv{animation:dv .8s cubic-bezier(.2,.8,.3,1) both}.ar{animation:ar .65s .3s cubic-bezier(.3,.9,.4,1) both}}@keyframes dv{from{transform:translate(-22px,-7px);opacity:0}45%{opacity:1}}@keyframes ar{from{transform:translateY(${n(STEM.arrowFrom - tip - 1)}px)}}</style>\n`
    : "";
  const letters = `<g fill="url(#g)" stroke="url(#g)" stroke-width="${2 * CORNER}" stroke-linejoin="round" fill-rule="evenodd"><path${dark ? ' mask="url(#k)"' : ""} d="${LETTERS.D}"/>${o.mark ? "" : `<path d="${YKKEPEDIA}"/>`}</g>`;
  const arrowFill = hex(t.bottom);
  let arrowPart = "";
  if (o.arrow) {
    const ticks = (o.arrow.ticks ?? []).map((ty) => `M${STEM.right} ${ty}h7v2.4h-7z`).join("");
    const shape = `<path${anim("ar")} fill="${arrowFill}" d="${arrow(tip, o.arrow.head)}${ticks}"/>`;
    arrowPart = o.animated ? `<g clip-path="url(#c)">${shape}</g>\n` : `${shape}\n`;
  }
  const diver = dark ? `<use href="#d"${anim("dv")} fill="${t.diver}"/>` : `<path${anim("dv")} fill="${t.diver}" d="${DIVER}"/>`;
  const tagline = o.tagline ? `<path fill="${dark ? "#fff" : "#000"}" stroke="${dark ? "#fff" : "#000"}" stroke-width="${TAGLINE_STROKE}" d="${TAGLINE}"/>\n` : "";
  // The 2010 picture also put a small Norwegian flag on the diver's hip.
  const flag = o.tagline ? `\n${FLAG}` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="Dykkepedia">
<defs>${defs.join("")}</defs>
${style}${letters}
${arrowPart}${tagline}${diver}${flag}
</svg>
`;
}

// ---------------------------------------------------------------------------------------------------------------
// The tab icon: the D with the arrow as its opening, white on a tile that runs from the header's navy (as the
// browser paints it) to a brighter cut of the logo's blue. Drawn on a 64 grid in steps of 4, so every straight
// edge falls on a pixel edge at 16 and at 32 px.
// ---------------------------------------------------------------------------------------------------------------
const ICON_D = "M15 12H30C42.15 12 52 20.95 52 32C52 43.05 42.15 52 30 52H15a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z";
const ICON_ARROW = "M28 20h8v12h4L32 44 24 32h4Z";
const TILE_TOP = "#071c47", TILE_BOTTOM = "#0b5cdc";
/** `corner`: 14 for the browser tab; 0 for the home-screen icon, which the phone rounds itself. */
const icon = (corner: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient></defs>
<rect width="64" height="64"${corner ? ` rx="${corner}"` : ""} fill="url(#t)"/>
<path fill="#fff" fill-rule="evenodd" d="${ICON_D}${ICON_ARROW}"/>
</svg>
`;
const png = (svg: string, size: number) => sharp(Buffer.from(svg), { density: (72 * size) / 64 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
/** An .ico file holding PNG pictures (every browser that still asks for /favicon.ico reads those). */
function ico(pictures: Array<{ size: number; data: Buffer }>): Buffer {
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  pictures.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at); header.writeUInt8(size, at + 1); // width, height
    header.writeUInt16LE(1, at + 4); header.writeUInt16LE(32, at + 6); // colour planes, bits per pixel
    header.writeUInt32LE(data.length, at + 8); header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pictures.map((p) => p.data)]);
}

// ---------------------------------------------------------------------------------------------------------------
// What gets written
// ---------------------------------------------------------------------------------------------------------------
/** The whole original: x 0–577, y 4–118. */
const FULL: Logo["box"] = [0, 4, 577, 114];
/** The diver's hands are the lowest point of everything but the arrow (y 93.6): the short arrow ends there too. */
const SHORT_TIP = 93.6;
const SHORT: Logo["box"] = [2, 5, 577, 91];
const MARK: Logo["box"] = [2, 5, 178, 91];

const files: Record<string, string> = {
  // The logo as it was, for light backgrounds, and the same on dark.
  "public/dykkepedia-logo.svg": logo({ theme: LIGHT, box: FULL, arrow: { tip: ARROW.tip } }),
  "public/dykkepedia-logo-on-dark.svg": logo({ theme: DARK, box: FULL, arrow: { tip: ARROW.tip } }),
  // With the tagline of 2010 under the arrow.
  "public/dykkepedia-logo-tagline.svg": logo({ theme: LIGHT, box: [0, 4, 577, 147], arrow: { tip: ARROW.tip }, tagline: true }),
  // The site header's: the arrow ends level with the diver's hands, so the word can be larger in the same height.
  // Each header picture comes still and animated. The page picks (components/site-header.tsx), because a browser
  // need not tell a picture in an <img> that the reader wants less motion (in Chromium, emulated, it did not).
  "public/dykkepedia-header.svg": logo({ theme: DARK, box: SHORT, arrow: { tip: SHORT_TIP, head: 0.8 } }),
  "public/dykkepedia-header-animated.svg": logo({ theme: DARK, box: SHORT, arrow: { tip: SHORT_TIP, head: 0.8 }, animated: true }),
  // The diver holding the D: the header's logo where the whole word doesn't fit.
  "public/dykkepedia-mark-on-dark.svg": logo({ theme: DARK, box: MARK, mark: true }),
  "public/dykkepedia-mark-on-dark-animated.svg": logo({ theme: DARK, box: MARK, mark: true, animated: true }),
  "app/icon.svg": icon(14),
};

// The variations the owner chose between on 2026-12-05 (docs/logo.md); number 2 is the header's.
const variations: Record<string, string> = {};
for (const [name, theme] of [["dark", DARK], ["light", LIGHT]] as const) {
  Object.assign(variations, {
    [`1-original-${name}.svg`]: logo({ theme, box: FULL, arrow: { tip: ARROW.tip } }),
    [`2-short-arrow-${name}.svg`]: logo({ theme, box: SHORT, arrow: { tip: SHORT_TIP, head: 0.8 } }),
    // At the header's size (40 px for 91 units, the word in the middle of the 56 px row) y 101.8 is the row's lower edge.
    [`3-arrow-to-the-edge-${name}.svg`]: logo({ theme, box: [2, 5, 577, 96.8], arrow: { tip: 101.8 } }),
    // The whole length of the original arrow, a smaller head, and depth marks along the stem.
    [`4-depth-gauge-${name}.svg`]: logo({ theme, box: FULL, arrow: { tip: ARROW.tip, head: 0.7, ticks: [73.4, 79.4, 85.4, 91.4] } }),
    [`5-tagline-${name}.svg`]: logo({ theme, box: [0, 4, 577, 147], arrow: { tip: ARROW.tip }, tagline: true }),
    [`mark-${name}.svg`]: logo({ theme, box: MARK, mark: true }),
  });
}
variations["icon.svg"] = icon(14);

for (const [file, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(ROOT, file), svg);
  console.log(file.padEnd(40), `${svg.length} bytes`);
}
const appleIcon = await sharp(await png(icon(0), 180)).flatten({ background: TILE_TOP }).png({ compressionLevel: 9 }).toBuffer();
fs.writeFileSync(path.join(ROOT, "app/apple-icon.png"), appleIcon);
const favicon = ico([{ size: 16, data: await png(icon(14), 16) }, { size: 32, data: await png(icon(14), 32) }]);
fs.writeFileSync(path.join(ROOT, "app/favicon.ico"), favicon);
console.log("app/apple-icon.png".padEnd(40), `${appleIcon.length} bytes`);
console.log("app/favicon.ico".padEnd(40), `${favicon.length} bytes`);

const at = process.argv.indexOf("--variations");
if (at > 0) {
  const dir = process.argv[at + 1];
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, svg] of Object.entries(variations)) fs.writeFileSync(path.join(dir, file), svg);
  console.log(`${Object.keys(variations).length} variations in ${dir}`);
}
