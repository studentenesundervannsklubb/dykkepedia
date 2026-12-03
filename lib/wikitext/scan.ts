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

const SUBSCRIPT: Record<string, string> = Object.fromEntries(
  [..."0123456789+-=()aehijklmnoprstuvx"].map((char, index) => [char, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ"][index]])
);
const SUPERSCRIPT: Record<string, string> = Object.fromEntries([..."0123456789+-=()n"].map((char, index) => [char, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ"][index]]));
const TEX_SYMBOLS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", omega: "ω",
  cdot: "·", times: "×", approx: "≈", le: "≤", leq: "≤", ge: "≥", geq: "≥", neq: "≠", pm: "±", infty: "∞", ldots: "…", cdots: "⋯", degree: "°",
};

function toScript(value: string, map: Record<string, string>): string | null {
  const chars = [...value];
  return chars.every((char) => map[char]) ? chars.map((char) => map[char]).join("") : null;
}

/**
 * Render the simple TeX found in the archive's <math> tags as plain Unicode
 * ("Z=\frac{P \tilde{V}}{R T}" → "Z = PṼ/(RT)"), so no math library is needed.
 */
export function texToText(tex: string): string {
  let text = tex.trim();
  text = text.replace(/\\(?:text|mathrm|mathit|mathbf|operatorname)\{([^{}]*)\}/g, "$1");
  text = text.replace(/\\tilde\{(\w)\}/g, "$1̃").replace(/\\(?:bar|overline)\{(\w)\}/g, "$1̄").replace(/\\dot\{(\w)\}/g, "$1̇");
  text = text.replace(/_\{([^{}]*)\}|_(\w)/g, (match, group?: string, single?: string) => toScript(group ?? single ?? "", SUBSCRIPT) ?? `_${group ?? single}`);
  text = text.replace(/\^\{([^{}]*)\}|\^(\w)/g, (match, group?: string, single?: string) => toScript(group ?? single ?? "", SUPERSCRIPT) ?? `^${group ?? single}`);
  text = text.replace(/\\([A-Za-z]+)/g, (match, name: string) => (name === "frac" ? match : (TEX_SYMBOLS[name] ?? match)));
  // Products written with spaces ("R T") read better without them.
  const tidy = (part: string) => part.trim().replace(/(\p{L}\p{M}?) +(?=\p{L})/gu, "$1");
  text = text.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_match, top: string, bottom: string) => {
    const wrap = (part: string) => (/[+\-−\s]/.test(part) || [...part.replace(/\p{M}/gu, "")].length > 1 ? `(${part})` : part);
    const numerator = tidy(top);
    return `${/[+\-−\s]/.test(numerator) ? `(${numerator})` : numerator}/${wrap(tidy(bottom))}`;
  });
  return text.replace(/\\[,;! ]/g, " ").replace(/[{}]/g, "").replace(/\s*=\s*/g, " = ").replace(/\s+/g, " ").trim().normalize("NFC");
}
