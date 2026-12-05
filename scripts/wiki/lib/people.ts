/**
 * Who did something on the old wiki, as the site may show it.
 *
 * The old wiki's 2023 upgrade imported earlier edits under the original name
 * with a ">" prefix and flagged them anonymous; they are not, and ">MD" and
 * "MD" are the same person. Edits by IP address, maintenance accounts and the
 * spam accounts below have no person to show: they come back as null, and the
 * site shows them as "anonym" (IP addresses are never shown).
 */
import { slugifyTitle } from "@/lib/utils";

/** Accounts that only ever posted spam (checked 2026-12-05). Their pages are never shown. */
export const SPAM_ACCOUNTS = new Set(["Amalie95", "OwenLatimer", "YeriAIStudio", "Velidhoo"]);

const SYSTEM_ACCOUNTS = new Set(["Maintenance script", "MediaWiki default"]);
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
// Any IPv6 form, compressed or not; usernames cannot contain ":".
const IPV6 = /^[0-9a-f:.]*:[0-9a-f:.]*$/i;

export type Person = { name: string; slug: string };

/** The person behind a raw old-wiki user name, or null when there is none to show. */
export function personFromWiki(raw: string | null | undefined): Person | null {
  const name = (raw ?? "").replace(/^>/, "").replace(/_/g, " ").trim();
  if (!name || IPV4.test(name) || IPV6.test(name) || SYSTEM_ACCOUNTS.has(name) || SPAM_ACCOUNTS.has(name)) return null;
  return { name, slug: profileSlug(name) };
}

/** A person's profile page slug, `Bruker:Ola_Nordmann` (shown at /wiki/Bruker:Ola_Nordmann). */
export function profileSlug(name: string): string {
  return `Bruker:${slugifyTitle(name)}`;
}
