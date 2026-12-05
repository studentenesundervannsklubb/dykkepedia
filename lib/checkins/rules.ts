/**
 * Check-ins: a comment on a dive site or wreck with optional photos and dive
 * facts (date, visibility, water temperature, depth reached). The rules and
 * shapes here are shared by the browser and the server; storage is in
 * lib/checkins/store.ts.
 */

/** Places that take check-ins. Other places keep plain comments. */
export const CHECKIN_KINDS = new Set(["dive_site", "wreck"]);

export const MAX_PHOTOS_PER_CHECKIN = 6;
/** Per visitor (cookie) per hour, pending uploads included. */
export const MAX_PHOTOS_PER_HOUR = 20;
/** For the whole site per 24 hours, so a flood cannot fill the database (Turso's free plan is 5 GB). */
export const MAX_PHOTO_BYTES_PER_DAY = 300 * 1024 * 1024;
/** Uploaded but never posted with a check-in: removed after this long. */
export const PENDING_PHOTO_HOURS = 24;

export const PHOTO_LIMITS = {
  largeBytes: 2 * 1024 * 1024,
  largeSide: 2560,
  smallBytes: 400 * 1024,
  smallSide: 1024,
  /** Under Vercel's 4.5 MB request limit. */
  requestBytes: 4_400_000,
} as const;

export const MAX_CREDIT = 60;

export type CheckinFacts = {
  /** YYYY-MM-DD. */
  divedOn: string;
  /** Metres. */
  visibility: number | null;
  /** °C. */
  waterTemp: number | null;
  /** Deepest point reached, metres. */
  depth: number | null;
};

export const CHECKIN_RANGES = {
  visibility: { min: 0, max: 60 },
  waterTemp: { min: -2, max: 35 },
  depth: { min: 0, max: 330 },
} as const;

/** A photo as visitors get it. */
export type PublicPhoto = {
  id: number;
  width: number;
  height: number;
  smallWidth: number;
  smallHeight: number;
  /** The «Foto» name. */
  photographer: string;
  /** Wall-clock time from the camera, "YYYY-MM-DDTHH:MM:SS". */
  takenAt: string | null;
};

export type PublicComment = {
  id: number;
  author: string | null;
  /** May be empty when the check-in has photos. */
  body: string;
  createdAt: string;
  mine: boolean;
  checkin: CheckinFacts | null;
  photos: PublicPhoto[];
};

export type PhotoSize = "liten" | "stor";

/** Where a check-in photo is served (app/bilder/innsjekk). */
export function photoUrl(id: number, size: PhotoSize) {
  return `/bilder/innsjekk/${id}/${size}.jpg`;
}

const osloDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" });

/** Today's date in Norway, YYYY-MM-DD. */
export function osloToday(now: Date = new Date()): string {
  return osloDate.format(now);
}

/** The Norwegian date of an instant, YYYY-MM-DD. */
export function osloDay(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : osloDate.format(date);
}

/** True for a real calendar date YYYY-MM-DD. */
export function isDate(value: string): boolean {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The day after `date` (YYYY-MM-DD). */
function nextDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/** A typed number: comma or point, at most one decimal kept. Null when blank; NaN when not a number. */
export function parseMeasure(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim().replace(",", ".")) : NaN;
  return Number.isFinite(number) ? Math.round(number * 10) / 10 : NaN;
}

const MEASURE_NAMES = { visibility: "Sikt", waterTemp: "Vanntemperatur", depth: "Dybde" } as const;

/**
 * The dive facts from a request, or the reason they are refused. The date
 * may be at most a day ahead of Norway's today (a phone in another time
 * zone) and not before 1950.
 */
export function parseCheckin(input: unknown, today: string = osloToday()): CheckinFacts | string {
  if (!input || typeof input !== "object") return "Ugyldig dykkeinfo.";
  const raw = input as Record<string, unknown>;
  const divedOn = typeof raw.divedOn === "string" ? raw.divedOn.trim() : "";
  if (!isDate(divedOn)) return "Velg datoen for dykket.";
  if (divedOn < "1950-01-01" || divedOn > nextDay(today)) return "Datoen for dykket kan ikke være fram i tid.";
  const facts: CheckinFacts = { divedOn, visibility: null, waterTemp: null, depth: null };
  for (const key of ["visibility", "waterTemp", "depth"] as const) {
    const value = parseMeasure(raw[key]);
    const range = CHECKIN_RANGES[key];
    if (value !== null && (Number.isNaN(value) || value < range.min || value > range.max)) return `${MEASURE_NAMES[key]} må være et tall mellom ${range.min} og ${range.max}.`;
    facts[key] = value;
  }
  return facts;
}
