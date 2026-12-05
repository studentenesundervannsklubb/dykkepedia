/**
 * An old-wiki edit summary as plain text for the page history.
 *
 * MediaWiki summaries hold wikitext: section markers (`/* Dykket *\/`), links
 * (`[[Side|tekst]]`, `[http://… tekst]`), HTML entities and signatures. Links
 * become their text. IP addresses (in reverts, "Tilbakestilte endring av
 * 1.2.3.4") become "anonym", as the editors themselves do. The automatic
 * "Ny side: …" summary, which quotes the start of the new page, is kept only
 * when that start is plain text (a first question on a discussion page), not
 * templates or pictures.
 */
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
// Colon groups that are an IPv6 address ("2001:db8::1"), not a time of day ("10:30:00").
const IPV6 = /(?<![\w:])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?![\w:])/gi;
const isIpv6 = (match: string) => match.includes("::") || match.split(":").length >= 6;
const MARKUP = /\{\{|\}\}|\{\||<[a-z]|\bthumb\||\[\[(?:Fil|File|Bilde|Image|Kategori|Category):|^\s*[*#=]/i;

export function cleanComment(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const newPage = raw.match(/^Ny side:\s*(.*)$/s);
  if (newPage && MARKUP.test(newPage[1])) return "Ny side";
  const text = raw
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match)
    // A section marker names the section that was edited.
    .replace(/\/\*\s*(.*?)\s*\*\/\s*/g, (match: string, section: string, offset: number, all: string) => {
      const rest = all.slice(offset + match.length).trim();
      return rest ? `${section}: ` : section;
    })
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/\[\[:?([^\]]*)\]\]/g, "$1")
    .replace(/\[(?:https?:)?\/\/[^\s\]]+\s+([^\]]+)\]/g, "$1")
    .replace(/\[(?:https?:)?\/\/[^\s\]]+\]/g, "lenke")
    .replace(/<\/?nowiki>/gi, "")
    .replace(/-*~{3,5}/g, "")
    .replace(IPV4, "anonym")
    .replace(IPV6, (match) => (isIpv6(match) ? "anonym" : match))
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}
