import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugifyTitle(title: string) {
  return title.trim().replaceAll(" ", "_");
}

function normalizeFilename(name: string) {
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
