import { findClosing, splitTopLevel } from "@/lib/wikitext/scan";

export type Infobox = {
  /** Lower-cased template name, e.g. "infoboks dykkested". */
  type: string;
  /** Field name (lower-cased) to raw wikitext value. Empty values are dropped. */
  fields: Record<string, string>;
};

/**
 * Find the first `{{Infoboks …}}` template on a page and return its fields.
 * Values keep their wikitext so links inside them can still be rendered.
 */
export function extractInfobox(source: string): Infobox | null {
  const text = source.replace(/<!--[\s\S]*?-->/g, "");
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf("{{", i);
    if (start < 0) return null;
    const end = findClosing(text, start, "{{", "}}");
    if (end < 0) return null;
    const inner = text.slice(start + 2, end);
    const [name, ...params] = splitTopLevel(inner, "|");
    const type = name.trim().replace(/\s+/g, " ").toLowerCase();
    if (/^info(?:boks|box)\b/.test(type)) {
      const fields: Record<string, string> = {};
      for (const param of params) {
        const eq = param.indexOf("=");
        if (eq < 0) continue;
        const key = param.slice(0, eq).trim().toLowerCase();
        const value = param.slice(eq + 1).trim();
        if (key && value) fields[key] = value;
      }
      return { type, fields };
    }
    i = end + 2;
  }
  return null;
}
