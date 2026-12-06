/** Low-level helpers for scanning nested MediaWiki markup. */

/**
 * Replace every top-level `{{…}}` template with the replacer's result.
 * Nested templates are passed to the replacer as part of the outer template's
 * inner text. Unbalanced openers are dropped.
 */
export function replaceTemplates(text: string, replacer: (inner: string) => string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf("{{", i);
    if (start < 0) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, start);
    const end = findClosing(text, start, "{{", "}}");
    if (end < 0) {
      i = start + 2;
      continue;
    }
    out += replacer(text.slice(start + 2, end));
    i = end + 2;
  }
  return out;
}

/**
 * Given `text[start]` begins with `open`, return the index of the matching
 * `close` (accounting for nesting), or -1 when unbalanced.
 */
export function findClosing(text: string, start: number, open: string, close: string): number {
  let depth = 0;
  // Inside [[…]], an external link "[http://… label]" can end right before
  // the closing brackets ("…label]]]"); its "]" must not count towards "]]".
  let external = 0;
  let j = start;
  while (j < text.length) {
    if (open === "[[" && text[j] === "[" && text[j + 1] !== "[" && /^\[(?:https?:)?\/\/|^\[mailto:/i.test(text.slice(j, j + 9))) {
      external += 1;
      j += 1;
      continue;
    }
    if (external > 0 && text[j] === "]") {
      external -= 1;
      j += 1;
      continue;
    }
    if (text.startsWith(open, j)) {
      depth += 1;
      j += open.length;
      continue;
    }
    if (text.startsWith(close, j)) {
      depth -= 1;
      if (depth === 0) return j;
      j += close.length;
      continue;
    }
    j += 1;
  }
  return -1;
}

/**
 * Split on a separator only where it is not nested inside `[[…]]` or `{{…}}`.
 */
export function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depthLink = 0;
  let depthTemplate = 0;
  let current = "";
  let i = 0;
  while (i < text.length) {
    if (text.startsWith("[[", i)) {
      depthLink += 1;
      current += "[[";
      i += 2;
      continue;
    }
    if (text.startsWith("]]", i) && depthLink > 0) {
      depthLink -= 1;
      current += "]]";
      i += 2;
      continue;
    }
    if (text.startsWith("{{", i)) {
      depthTemplate += 1;
      current += "{{";
      i += 2;
      continue;
    }
    if (text.startsWith("}}", i) && depthTemplate > 0) {
      depthTemplate -= 1;
      current += "}}";
      i += 2;
      continue;
    }
    if (depthLink === 0 && depthTemplate === 0 && text.startsWith(separator, i)) {
      parts.push(current);
      current = "";
      i += separator.length;
      continue;
    }
    current += text[i];
    i += 1;
  }
  parts.push(current);
  return parts;
}

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  deg: "°",
  middot: "·",
  laquo: "«",
  raquo: "»",
  times: "×",
  minus: "−",
  plusmn: "±",
  frac12: "½",
  sup2: "²",
  sup3: "³",
  copy: "©",
  reg: "®",
  euro: "€",
  aring: "å",
  Aring: "Å",
  oslash: "ø",
  Oslash: "Ø",
  aelig: "æ",
  AElig: "Æ",
  eacute: "é",
  Eacute: "É",
  egrave: "è",
  auml: "ä",
  Auml: "Ä",
  ouml: "ö",
  Ouml: "Ö",
  uuml: "ü",
  Uuml: "Ü",
  shy: "",
  zwj: "",
  zwnj: "",
  thinsp: " ",
  ensp: " ",
  emsp: " ",
  rarr: "→",
  larr: "←",
  harr: "↔",
  uarr: "↑",
  darr: "↓",
  rArr: "⇒",
  lArr: "⇐",
  hArr: "⇔",
  uArr: "⇑",
  dArr: "⇓",
  bull: "•",
  trade: "™",
  sect: "§",
  para: "¶",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  prime: "′",
  Prime: "″",
  frac14: "¼",
  frac34: "¾",
  divide: "÷",
  micro: "µ",
  sup1: "¹",
  ordm: "º",
  ordf: "ª",
  iexcl: "¡",
  iquest: "¿",
  oacute: "ó",
  aacute: "á",
  iacute: "í",
  uacute: "ú",
  ntilde: "ñ",
  ccedil: "ç",
  szlig: "ß",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity] ?? NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLocaleLowerCase("nb-NO")
      .normalize("NFC")
      .replace(/[^a-z0-9æøåäöüé]+/g, "-")
      .replace(/^-+|-+$/g, "") || "seksjon"
  );
}
