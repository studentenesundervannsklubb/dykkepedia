import katex from "katex";
import { decodeEntities, texToText } from "@/lib/wikitext/scan";
import { MATHML_ATTRS, MATHML_TAGS } from "@/lib/wikitext/math-tags";
import type { Inline, MathNode } from "@/lib/wikitext/types";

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

/**
 * A formula from a <math> tag: MathML for the browser to typeset, plus a
 * plain-text version for excerpts, search and as a fallback.
 */
export function mathInline(tex: string): Inline {
  const text = texToText(tex);
  let tree: MathNode | null = null;
  try {
    tree = parseMathML(katex.renderToString(tex, { output: "mathml", throwOnError: true, strict: "ignore" }));
  } catch {
    tree = null;
  }
  return { t: "math", tex, text, tree };
}
