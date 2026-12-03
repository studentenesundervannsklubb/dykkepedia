/**
 * Certification levels used to label dive sites.
 *
 * Dykkepedia graded sites "Nivå 1/2/3/Junior/Trimix". The archive's own
 * category pages define those levels in CMAS terms, which this module keeps as
 * the source of truth:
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
  /** Full name. */
  name: string;
  /** The archive's original label. */
  wikiLabel: string;
  /** Certified maximum depth in metres, when the source defines one. */
  depthLimit: number | null;
  description: string;
  /** Roughly equivalent certificates, as named by the archive. */
  equivalents: string | null;
};

export const CMAS_LEVELS: Record<CmasLevel, CmasLevelInfo> = {
  junior: {
    badge: "Junior",
    name: "CMAS Junior",
    wikiLabel: "Nivå Junior",
    depthLimit: 12,
    description: "Juniordykkere med sertifisering ned til 12 meter.",
    equivalents: null,
  },
  "1": {
    badge: "★",
    name: "CMAS ★ (P1)",
    wikiLabel: "Nivå 1",
    depthLimit: 20,
    description: "Grunnkurs. Sertifisert ned til 20 meter.",
    equivalents: "PADI Open Water",
  },
  "2": {
    badge: "★★",
    name: "CMAS ★★ (P2)",
    wikiLabel: "Nivå 2",
    depthLimit: 30,
    description: "Videregående utdanning. Sertifisert ned til 30 meter.",
    equivalents: "PADI Advanced Open Water",
  },
  "3": {
    badge: "★★★",
    name: "CMAS ★★★ (P3)",
    wikiLabel: "Nivå 3",
    depthLimit: null,
    description: "Videregående utdanning utover ★★. Erfarne dykkere.",
    equivalents: null,
  },
  trimix: {
    badge: "Trimix",
    name: "Teknisk / Trimix",
    wikiLabel: "Trimix",
    depthLimit: null,
    description: "Teknisk dykking med dekompresjon og trimix. Krever egen teknisk sertifisering, f.eks. CMAS Trimix.",
    equivalents: null,
  },
  cave: {
    badge: "Grotte",
    name: "Grottedykking",
    wikiLabel: "Grottedykk",
    depthLimit: null,
    description: "Dykking i overhead-miljø. Krever egen grottesertifisering.",
    equivalents: null,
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
