/**
 * Certification levels used to label dive sites.
 *
 * Sites are graded "Nivå 1/2/3/Junior/Trimix". The level category pages
 * define those levels in CMAS terms, which this module keeps as the source of
 * truth:
 *
 *   Kategori:Nivå 1      – "Kun grunnkursutdanning (f.eks CMAS* og PADI OW) og
 *                           sertifisert ned til 20 meter."
 *   Kategori:Nivå 2      – "Videregående utdanning (f. eks CMAS** og PADI AOW)
 *                           og sertifisert ned til 30 meter."
 *   Kategori:Nivå 3      – "Videregående utdanning utover nivå 2."
 *   Kategori:Nivå Junior – "Dykkere med sertifisering til 12 m."
 *
 * Norges Dykkeforbund (NDF) is the Norwegian CMAS member federation and calls
 * the entry course "CMAS P1 (grunnkurs)". CMAS publishes the grades as
 * P1/P2/P3 (one, two and three star). Level 3 has no depth figure in the
 * archive, so none is shown for it.
 */

export const LEVEL_ORDER = ["junior", "1", "2", "3", "trimix", "cave"] as const;
export type CmasLevel = (typeof LEVEL_ORDER)[number];

export type CmasLevelInfo = {
  /** Badge text. */
  badge: string;
  /** The site's own name for the level. */
  name: string;
  /** The matching CMAS grade, when there is one. */
  cmas: string | null;
  /** Certified maximum depth in metres, when the definition gives one. */
  depthLimit: number | null;
  /** The definition from the level's category page, lightly tidied. */
  description: string | null;
};

export const CMAS_LEVELS: Record<CmasLevel, CmasLevelInfo> = {
  junior: {
    badge: "Junior",
    name: "Nivå Junior",
    cmas: null,
    depthLimit: 12,
    description: "Dykkere med sertifisering til 12 m. For eksempel unge juniordykkere.",
  },
  "1": {
    badge: "★",
    name: "Nivå 1",
    cmas: "CMAS ★ (P1)",
    depthLimit: 20,
    description: "Kun grunnkursutdanning (f.eks. CMAS* og PADI OW) og sertifisert ned til 20 meter.",
  },
  "2": {
    badge: "★★",
    name: "Nivå 2",
    cmas: "CMAS ★★ (P2)",
    depthLimit: 30,
    description: "Videregående utdanning (f.eks. CMAS** og PADI AOW) og sertifisert ned til 30 meter.",
  },
  "3": {
    badge: "★★★",
    name: "Nivå 3 og opp",
    cmas: "CMAS ★★★ (P3)",
    depthLimit: null,
    description: "Videregående utdanning utover nivå 2.",
  },
  trimix: {
    badge: "Trimix",
    name: "Trimix",
    cmas: null,
    depthLimit: null,
    description: "Dykkesteder der en med fordel kan benytte trimix som pustegass.",
  },
  cave: {
    badge: "Grotte",
    name: "Grottedykk",
    cmas: null,
    depthLimit: null,
    description: null,
  },
};

export function levelRank(level: CmasLevel) {
  return LEVEL_ORDER.indexOf(level);
}

export function sortLevels(levels: Iterable<CmasLevel>): CmasLevel[] {
  return [...new Set(levels)].sort((a, b) => levelRank(a) - levelRank(b));
}

/**
 * When the shallowest part of a site or wreck lies below the certified depth
 * of the lowest level it is graded for, the grade understates the dive. The
 * caller shows a warning in that case.
 */
export function depthExceedsLevel(minDepth: number | null, level: CmasLevel | null): number | null {
  if (minDepth === null || level === null) return null;
  const limit = CMAS_LEVELS[level].depthLimit;
  return limit !== null && minDepth > limit ? limit : null;
}
