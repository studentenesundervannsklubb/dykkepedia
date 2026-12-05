/**
 * A version of a page as lists show it (the changelog, the history page,
 * Siste endringer). Safe in the browser: the data comes from lib/history.ts.
 */

/** A contributor with a profile page (`/wiki/Bruker:…`). Edits without one show as «anonym». */
export type Person = { name: string; slug: string };

export type Version = {
  /** `<id>` for a version saved here, `import` for the imported one, `w<revid>` for an older one on the old wiki. */
  key: string;
  source: "site" | "wiki";
  at: string | null;
  by: Person | null;
  comment: string | null;
  /**
   * Change in size from the version before: bytes of wikitext between the
   * old wiki's versions, characters of the stored document between this
   * site's. Null where the two are not comparable.
   */
  delta: number | null;
  /** What «Gjenopprett» brings back; null for versions that cannot be restored. */
  restore: number | "import" | null;
  /** The version the page shows now. */
  current: boolean;
};

/** The link to a page, `:` kept readable (`/wiki/Bruker:Ola`). */
export function wikiHref(slug: string): string {
  return `/wiki/${encodeURIComponent(slug).replaceAll("%3A", ":")}`;
}

const when = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" });

/** "26. juli 2026, 12:26" in Norwegian time. */
export function formatWhen(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : when.format(date);
}

/** The history page, comparing version `til` with `fra` (by default the version before it). */
export function compareHref(slug: string, til: string, fra?: string): string {
  return `${wikiHref(slug)}/historikk?${fra ? `fra=${fra}&` : ""}til=${til}`;
}

/** Where a version's entry in a list leads: its changes against the version before, or the version itself when it is the first. */
export function versionHref(slug: string, versions: Version[], index: number): string {
  return index < versions.length - 1 ? compareHref(slug, versions[index].key) : `${wikiHref(slug)}/historikk?vis=${versions[index].key}`;
}
