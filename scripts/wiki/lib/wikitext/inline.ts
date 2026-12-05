import { decodeEntities, findClosing, splitTopLevel } from "./scan";
import type { Inline, ParseOptions } from "./types";

/** Placeholder characters inserted by the preprocessor. */
export const MARK = {
  /** `\u0001R{n}\u0001` – footnote reference number n. */
  ref: "\u0001",
  /** `\u0003` – line break from <br>. */
  br: "\u0003",
  /** `\u0004N{n}\u0004` – protected <nowiki> text n. */
  nowiki: "\u0004",
  /** `\u0005M{n}\u0005` – formula n from a <math> tag. */
  math: "\u0005",
} as const;

export type InlineContext = ParseOptions & {
  nowiki: string[];
  math?: Inline[];
};

const CATEGORY_NS = /^(kategori|category)\s*:/i;
const FILE_NS = /^(fil|file|bilde|image)\s*:/i;
const MEDIA_NS = /^media\s*:/i;
const WIKIPEDIA_NS = /^(w|wikipedia|wp)\s*:/i;
const LANGUAGE_WIKIPEDIA_NS = /^(en|no|nb|nn|sv|da|de)\s*:/i;
const HIDDEN_NS = /^(bruker|user|brukerdiskusjon|user talk|diskusjon|talk|mal|template|maldiskusjon|hjelp|help|spesial|special|mediawiki|dykkepedia|project|kategoridiskusjon|fildiskusjon)\s*:/i;
const USER_NS = /^(bruker|user)\s*:/i;
const URL_START = /^(https?:\/\/|mailto:|\/\/)/i;
const BARE_URL = /^https?:\/\/[^\s<>[\]"{}|\\^`\u0001-\u0005]+/i;
const LINK_TRAIL = /^[a-zæøåäöüéA-ZÆØÅÄÖÜÉ]+/;

type Frame = { kind: "root" | "strong" | "em"; children: Inline[] };

/** Parse a run of inline wikitext into typed inline nodes. */
export function parseInline(source: string, ctx: InlineContext): Inline[] {
  const stack: Frame[] = [{ kind: "root", children: [] }];
  let text = "";

  const top = () => stack[stack.length - 1];
  const flushText = () => {
    if (!text) return;
    pushNode(top().children, { t: "text", v: decodeEntities(text) });
    text = "";
  };
  const emit = (node: Inline) => {
    flushText();
    pushNode(top().children, node);
  };
  const closeFrame = () => {
    const frame = stack.pop()!;
    const node: Inline = frame.kind === "strong" ? { t: "strong", c: frame.children } : { t: "em", c: frame.children };
    if (frame.children.length > 0) pushNode(top().children, node);
  };
  const toggle = (kind: "strong" | "em") => {
    flushText();
    const index = stack.findIndex((frame) => frame.kind === kind);
    if (index < 0) {
      stack.push({ kind, children: [] });
      return;
    }
    const reopen: Array<"strong" | "em"> = [];
    while (stack.length - 1 > index) {
      reopen.push(top().kind as "strong" | "em");
      closeFrame();
    }
    closeFrame();
    for (const k of reopen.reverse()) stack.push({ kind: k, children: [] });
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];

    if (ch === MARK.br) {
      emit({ t: "br" });
      i += 1;
      continue;
    }

    if (ch === MARK.ref) {
      const end = source.indexOf(MARK.ref, i + 1);
      const n = Number(source.slice(i + 2, end));
      if (end > i && Number.isFinite(n)) emit({ t: "ref", n });
      i = end > i ? end + 1 : i + 1;
      continue;
    }

    if (ch === MARK.math) {
      const end = source.indexOf(MARK.math, i + 1);
      const node = ctx.math?.[Number(source.slice(i + 2, end))];
      if (end > i && node) emit(node);
      i = end > i ? end + 1 : i + 1;
      continue;
    }

    if (ch === MARK.nowiki) {
      const end = source.indexOf(MARK.nowiki, i + 1);
      const n = Number(source.slice(i + 2, end));
      if (end > i) text += ctx.nowiki[n] ?? "";
      i = end > i ? end + 1 : i + 1;
      continue;
    }

    if (ch === "'" && source[i + 1] === "'") {
      let run = 0;
      while (source[i + run] === "'") run += 1;
      i += run;
      if (run === 2) toggle("em");
      else if (run === 3) toggle("strong");
      else if (run === 4) {
        text += "'";
        toggle("strong");
      } else {
        if (run > 5) text += "'".repeat(run - 5);
        const emOnTop = top().kind === "em";
        if (emOnTop) {
          toggle("em");
          toggle("strong");
        } else {
          toggle("strong");
          toggle("em");
        }
      }
      continue;
    }

    if (ch === "[" && source[i + 1] === "[") {
      const end = findClosing(source, i, "[[", "]]");
      if (end > 0) {
        const inner = source.slice(i + 2, end);
        i = end + 2;
        const trail = source.slice(i).match(LINK_TRAIL)?.[0] ?? "";
        const node = parseWikiLink(inner, trail, ctx);
        if (node.consumedTrail) i += trail.length;
        for (const n of node.nodes) emit(n);
        continue;
      }
    }

    if (ch === "[" && URL_START.test(source.slice(i + 1, i + 10))) {
      const end = source.indexOf("]", i + 1);
      const newline = source.indexOf("\n", i + 1);
      if (end > 0 && (newline < 0 || newline > end)) {
        const inner = source.slice(i + 1, end);
        const space = inner.search(/\s/);
        const url = normalizeUrl(space < 0 ? inner : inner.slice(0, space));
        const label = space < 0 ? "" : inner.slice(space + 1).trim();
        i = end + 1;
        if (url) {
          const children = label ? parseInline(label, ctx) : [{ t: "text" as const, v: displayUrl(url) }];
          emit({ t: "link", kind: "external", href: url, c: stripLinks(children) });
        } else if (label) {
          text += label;
        }
        continue;
      }
    }

    if ((ch === "h" || ch === "H") && (i === 0 || /[\s(«"']/.test(source[i - 1]))) {
      const match = source.slice(i).match(BARE_URL);
      if (match) {
        let url = match[0];
        const trailing = url.match(/[.,;:!?)»"']+$/)?.[0] ?? "";
        if (trailing && !(trailing.startsWith(")") && url.includes("("))) url = url.slice(0, url.length - trailing.length);
        const href = normalizeUrl(url);
        if (href) {
          emit({ t: "link", kind: "external", href, c: [{ t: "text", v: displayUrl(href) }] });
          i += url.length;
          continue;
        }
      }
    }

    text += ch;
    i += 1;
  }

  flushText();
  while (stack.length > 1) closeFrame();
  return trimInline(stack[0].children);
}

type LinkResult = { nodes: Inline[]; consumedTrail: boolean };

function parseWikiLink(inner: string, trail: string, ctx: InlineContext): LinkResult {
  const parts = splitTopLevel(inner, "|");
  const rawTarget = (parts[0] ?? "").trim();
  const labelSource = parts.length > 1 ? parts.slice(1).join("|").trim() : null;
  const leadingColon = rawTarget.startsWith(":");
  const target = rawTarget.replace(/^:\s*/, "");
  const text = (value: string): LinkResult => ({ nodes: value ? [{ t: "text", v: decodeEntities(value) }] : [], consumedTrail: false });

  if (CATEGORY_NS.test(target)) {
    if (!leadingColon) return { nodes: [], consumedTrail: false };
    const category = cleanTitle(target.replace(CATEGORY_NS, ""));
    const label = labelSource ? parseInline(labelSource, ctx) : [{ t: "text" as const, v: category }];
    return { nodes: [{ t: "link", kind: "category", href: category, c: stripLinks(label) }], consumedTrail: false };
  }

  if (FILE_NS.test(target) || MEDIA_NS.test(target)) {
    // Embedded images are lifted to blocks by the block parser; any left here
    // (inside tables or list items) are dropped. Explicit file links survive.
    if (!leadingColon && !MEDIA_NS.test(target)) return { nodes: [], consumedTrail: false };
    const file = cleanTitle(target.replace(FILE_NS, "").replace(MEDIA_NS, ""));
    const path = ctx.resolveMedia?.(file) ?? null;
    const label = labelSource ? parseInline(labelSource, ctx) : [{ t: "text" as const, v: file }];
    if (!path) return { nodes: label, consumedTrail: false };
    return { nodes: [{ t: "link", kind: "media", href: path, c: stripLinks(label) }], consumedTrail: false };
  }

  if (WIKIPEDIA_NS.test(target) || LANGUAGE_WIKIPEDIA_NS.test(target)) {
    const lang = LANGUAGE_WIKIPEDIA_NS.test(target) ? target.split(":")[0].trim().toLowerCase().replace("nb", "no") : "no";
    const page = target.replace(WIKIPEDIA_NS, "").replace(LANGUAGE_WIKIPEDIA_NS, "").trim();
    if (!page) return text(labelSource ?? "");
    const href = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.replaceAll(" ", "_"))}`;
    const label = parseInline((labelSource || page) + trail, ctx);
    return { nodes: [{ t: "link", kind: "external", href, c: stripLinks(label) }], consumedTrail: Boolean(trail) };
  }

  const namespaced = ctx.resolveNamespaced?.(cleanTitle(target.split("#")[0] ?? ""));
  if (typeof namespaced === "string") {
    const labelNodes = parseInline((labelSource || cleanTitle(target)) + trail, ctx);
    return { nodes: [{ t: "link", kind: "page", href: namespaced, c: stripLinks(labelNodes) }], consumedTrail: Boolean(trail) };
  }

  if (HIDDEN_NS.test(target)) {
    const fallback = labelSource ?? target.replace(HIDDEN_NS, "");
    // A user link becomes a profile link when the caller resolves user titles; build-content does not.
    const profile = USER_NS.test(target) ? (ctx.resolvePage?.(target) ?? null) : null;
    if (profile) return { nodes: [{ t: "link", kind: "page", href: profile, c: stripLinks(parseInline(fallback, ctx)) }], consumedTrail: false };
    return { nodes: parseInline(fallback, ctx), consumedTrail: false };
  }

  const [pagePart, fragment = ""] = target.split("#");
  const page = cleanTitle(pagePart ?? "");
  const display = labelSource ? labelSource : page || cleanTitle(fragment);
  const labelNodes = parseInline(display + trail, ctx);
  const consumedTrail = Boolean(trail);

  if (!page) return { nodes: labelNodes, consumedTrail };
  const slug = ctx.resolvePage?.(page) ?? null;
  if (!slug) return { nodes: labelNodes, consumedTrail };
  return { nodes: [{ t: "link", kind: "page", href: slug, c: stripLinks(labelNodes) }], consumedTrail };
}

/** A page or file title as MediaWiki reads it: entities decoded, `_` as space, and direction marks (an invisible U+200E after a pasted file name) dropped. */
export function cleanTitle(value: string) {
  return decodeEntities(value)
    .replace(/[‎‏‪-‮]/g, "")
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(value: string): string | null {
  const url = value.trim().replace(/^\/\//, "https://");
  if (/^mailto:[^\s]+@[^\s]+$/i.test(url)) return url;
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function displayUrl(url: string) {
  if (url.startsWith("mailto:")) return url.slice(7);
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const display = `${parsed.hostname.replace(/^www\./, "")}${path}`;
    return display.length > 48 ? `${display.slice(0, 45)}…` : display;
  } catch {
    return url;
  }
}

/** Links cannot nest; flatten any links inside a link label to their text. */
function stripLinks(nodes: Inline[]): Inline[] {
  return nodes.flatMap((node): Inline[] => {
    if (node.t === "link") return stripLinks(node.c);
    if (node.t === "strong" || node.t === "em" || node.t === "sup" || node.t === "sub") return [{ ...node, c: stripLinks(node.c) }];
    return [node];
  });
}

function pushNode(children: Inline[], node: Inline) {
  const last = children[children.length - 1];
  if (node.t === "text" && last?.t === "text") {
    last.v += node.v;
    return;
  }
  children.push(node);
}

/** Collapse whitespace and trim the edges of an inline run. */
function trimInline(nodes: Inline[]): Inline[] {
  const result = nodes
    .map((node) => (node.t === "text" ? { ...node, v: node.v.replace(/[ \t\n\r]+/g, " ") } : node))
    .filter((node) => !(node.t === "text" && node.v === ""));
  while (result[0]?.t === "br") result.shift();
  while (result[result.length - 1]?.t === "br") result.pop();
  const first = result[0];
  if (first?.t === "text") first.v = first.v.replace(/^\s+/, "");
  const last = result[result.length - 1];
  if (last?.t === "text") last.v = last.v.replace(/\s+$/, "");
  return result.filter((node) => !(node.t === "text" && node.v === ""));
}

/** Plain text of an inline run (for headings, alt text and excerpts). */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      if (node.t === "text" || node.t === "code") return node.v;
      if (node.t === "math") return node.text;
      if (node.t === "br") return " ";
      if (node.t === "ref") return "";
      return inlineText(node.c);
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
