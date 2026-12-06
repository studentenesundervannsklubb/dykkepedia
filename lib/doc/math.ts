/**
 * Formulas: LaTeX (as the pages store it, `{ t: "math", tex }`) to the
 * whitelisted MathML tree the renderer outputs, and to a plain-text version
 * for excerpts and search. Used by the save check, which never takes a tree
 * from the browser (lib/doc/validate.ts), by the editor's formula preview
 * (loaded only when a formula is opened, components/edit/node-views.tsx),
 * and by the import (scripts/wiki/lib/wikitext/math.ts).
 *
 * KaTeX is pinned to 0.19.1, the version the pages were imported with, so a
 * formula built again gives the tree it already has.
 */
import katex from "katex";
import { type Inline, MATHML_ATTRS, MATHML_TAGS, type MathNode } from "@/lib/doc/model";

/** The longest formula the editor takes. */
export const MAX_TEX_LENGTH = 2000;

/** KaTeX escapes only these in its MathML (its escape()), plus numeric references. */
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u{a0}" };

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Parse KaTeX's MathML output into a whitelisted tree, or null if it holds anything unexpected. */
export function parseMathML(markup: string): MathNode | null {
  const start = markup.indexOf("<math");
  const end = markup.lastIndexOf("</math>");
  if (start < 0 || end < 0) return null;
  const source = markup.slice(start, end + "</math>".length);

  const root: MathNode = { tag: "#root", children: [] };
  const stack: MathNode[] = [root];
  const token = /<(\/?)([a-z]+)((?:\s+[a-z-]+="[^"]*")*)\s*(\/?)>|([^<]+)/gy;
  let match: RegExpExecArray | null;
  let consumed = 0;
  while ((match = token.exec(source))) {
    consumed = token.lastIndex;
    const [, closing, tag, attrText, selfClosing, text] = match;
    if (text !== undefined) {
      stack[stack.length - 1].children.push(decodeEntities(text));
      continue;
    }
    if (!MATHML_TAGS.has(tag)) return null;
    if (closing) {
      if (stack.pop()?.tag !== tag) return null;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const [, name, value] of attrText.matchAll(/([a-z-]+)="([^"]*)"/g)) {
      if (name === "xmlns") continue;
      if (!MATHML_ATTRS.has(name)) return null;
      attrs[name] = decodeEntities(value);
    }
    const node: MathNode = { tag, ...(Object.keys(attrs).length > 0 ? { attrs } : {}), children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  if (consumed !== source.length || stack.length !== 1) return null;
  const math = root.children[0];
  return typeof math === "object" && math.tag === "math" ? math : null;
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
 * Simple TeX as plain Unicode ("Z=\frac{P \tilde{V}}{R T}" → "Z = PṼ/(RT)"),
 * for excerpts, search and a formula whose MathML could not be built.
 */
export function texToText(tex: string): string {
  let text = tex.trim();
  text = text.replace(/\\(?:text|mathrm|mathit|mathbf|operatorname)\{([^{}]*)\}/g, "$1");
  text = text.replace(/\\tilde\{(\w)\}/g, "$1̃").replace(/\\(?:bar|overline)\{(\w)\}/g, "$1̄").replace(/\\dot\{(\w)\}/g, "$1̇");
  text = text.replace(/_\{([^{}]*)\}|_(\w)/g, (match, group?: string, single?: string) => toScript(group ?? single ?? "", SUBSCRIPT) ?? "_" + (group ?? single));
  text = text.replace(/\^\{([^{}]*)\}|\^(\w)/g, (match, group?: string, single?: string) => toScript(group ?? single ?? "", SUPERSCRIPT) ?? "^" + (group ?? single));
  text = text.replace(/\\([A-Za-z]+)/g, (match, name: string) => (name === "frac" ? match : (TEX_SYMBOLS[name] ?? match)));
  // Products written with spaces ("R T") read better without them.
  const tidy = (part: string) => part.trim().replace(/(\p{L}\p{M}?) +(?=\p{L})/gu, "$1");
  text = text.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_match, top: string, bottom: string) => {
    const wrap = (part: string) => (/[+\-−\s]/.test(part) || [...part.replace(/\p{M}/gu, "")].length > 1 ? "(" + part + ")" : part);
    const numerator = tidy(top);
    return (/[+\-−\s]/.test(numerator) ? "(" + numerator + ")" : numerator) + "/" + wrap(tidy(bottom));
  });
  return text.replace(/\\[,;! ]/g, " ").replace(/[{}]/g, "").replace(/\s*=\s*/g, " = ").replace(/\s+/g, " ").trim().normalize("NFC");
}

const render = (tex: string) => katex.renderToString(tex, { output: "mathml", throwOnError: true, strict: "ignore" });

/** The MathML tree for a formula, or null when KaTeX cannot read it (or makes something the whitelist refuses). */
export function texToTree(tex: string): MathNode | null {
  try {
    return parseMathML(render(tex));
  } catch {
    return null;
  }
}

/** Why KaTeX cannot read a formula, in its words; null when it can. */
export function texProblem(tex: string): string | null {
  try {
    render(tex);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message.replace(/^KaTeX parse error:\s*/, "") : "Formelen kan ikke leses.";
  }
}

/** A formula as stored: its LaTeX, a plain-text version and the MathML the browser typesets. */
export function mathInline(tex: string): Extract<Inline, { t: "math" }> {
  return { t: "math", tex, text: texToText(tex), tree: texToTree(tex) };
}
