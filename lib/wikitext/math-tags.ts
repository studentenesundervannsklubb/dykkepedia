/**
 * MathML that KaTeX may produce and the renderer may output. Anything else
 * makes the formula fall back to plain text, so the stored tree can never
 * carry arbitrary markup.
 */
export const MATHML_TAGS = new Set([
  "math", "semantics", "annotation", "mrow", "mi", "mn", "mo", "ms", "mtext", "mspace", "mfrac", "msqrt", "mroot",
  "msub", "msup", "msubsup", "munder", "mover", "munderover", "mtable", "mtr", "mtd", "mstyle", "mpadded", "mphantom", "menclose",
]);

export const MATHML_ATTRS = new Set([
  "mathvariant", "accent", "accentunder", "stretchy", "fence", "separator", "lspace", "rspace", "minsize", "maxsize", "movablelimits",
  "linethickness", "displaystyle", "scriptlevel", "encoding", "columnalign", "rowspacing", "columnspacing", "width", "height", "depth",
  "notation", "form", "largeop", "symmetric",
]);
