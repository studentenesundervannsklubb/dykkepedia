import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugifyTitle(title: string) {
  return title.trim().replaceAll(" ", "_");
}

export function titleFromSlug(slug: string) {
  return decodeURIComponent(slug).replaceAll("_", " ");
}

export function normalizeFilename(name: string) {
  return decodeURIComponent(name)
    .replace(/^(:?Fil|File|Bilde|Image):/i, "")
    .trim()
    .replaceAll("_", " ");
}

export function mediaKey(name: string) {
  return normalizeFilename(name).toLocaleLowerCase("nb-NO");
}

export function normalizeCategory(value: string) {
  return value.toLocaleLowerCase("nb-NO").replaceAll("_", "").replace(/\s+/g, "").trim();
}

export function formatCoordinate(value: number, axis: "lat" | "lon") {
  const suffix = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
  return `${Math.abs(value).toFixed(5)}° ${suffix}`;
}
