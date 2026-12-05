import type { Access, DepthRange } from "@/lib/content/types";

const nf = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 1 });

export function formatNumber(value: number, digits = 1) {
  return new Intl.NumberFormat("nb-NO", { maximumFractionDigits: digits }).format(value);
}

export function formatDepth(depth: Pick<DepthRange, "min" | "max" | "open"> | null | undefined): string | null {
  if (!depth) return null;
  const plus = depth.open ? "+" : "";
  if (depth.min !== null && depth.max !== null && depth.min !== depth.max) return `${nf.format(depth.min)}–${nf.format(depth.max)}${plus} m`;
  if (depth.max !== null) return `${nf.format(depth.max)}${plus} m`;
  return depth.open ? "Dypt" : null;
}

export function formatAccess(access: Pick<Access, "shore" | "boat"> | null | undefined): string | null {
  if (!access) return null;
  if (access.shore && access.boat) return "Land eller båt";
  if (access.shore) return "Fra land";
  if (access.boat) return "Båt nødvendig";
  return null;
}

const dateFormat = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Oslo" });

export function formatDate(iso: string | null | undefined) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
}

/** What to call a path on this site: a wiki page by its name, the front page "Kartet", anything else by its path. */
export function formatPagePath(path: string): string {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // Keep it as given.
  }
  if (decoded === "/") return "Kartet";
  const wiki = /^\/wiki\/([^/?#]+)$/.exec(decoded);
  return wiki ? wiki[1].replaceAll("_", " ") : decoded;
}
