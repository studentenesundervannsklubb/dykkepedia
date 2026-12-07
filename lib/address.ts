/**
 * A position from a Norwegian address: Kartverket's address register (Matrikkelen), searched through Geonorge's
 * open address API (`ws.geonorge.no/adresser`, CC BY 4.0). The pure parts are here: reading what was typed or
 * pasted, the search sent, and Geonorge's answer. The request is made by `app/api/adresser/route.ts`, and the
 * field is `components/edit/address-search.tsx` (docs/address-search.md).
 */

export type AddressHit = {
  /** Street and number, as the register writes it: "Plurdalsveien 1495". */
  address: string;
  postcode: string;
  /** The post office, in normal case: "Skonseng". */
  place: string;
  municipality: string;
  lat: number;
  lon: number;
};

/** One line of an address: a street, then a house number with or without a letter ("Strandkaien 2 B"). */
const STREET = /^\p{L}[\p{L}\p{M}.'\- ]*\s\d+\s?[A-Za-z]?$/u;
/** The postcode and post office ("8615 Skonseng"), or the postcode alone. */
const POSTCODE = /^\d{4}(\s+\p{L}.*)?$/u;
const COUNTRY = /^(norway|norge|noreg)$/i;
/** An organisation number, with or without its label: "Org nr 918 543 740", "NO 918 543 740 MVA". */
const ORG_NUMBER = /\borg\.?\s*n(r|o|ummer)\b|^(NO\s*)?\d{3}\s?\d{3}\s?\d{3}(\s*MVA)?$/i;

/**
 * What to search for in what was typed or pasted. A pasted letterhead ("Plura Valley AS / Plurdalsveien 1495 /
 * 8615 Skonseng, Norway / Org nr 918 543 740") becomes "Plurdalsveien 1495, 8615 Skonseng": the street line and the
 * postcode line are kept, the name, the country and the organisation number dropped. Anything else is kept as typed.
 */
export function addressQuery(text: string): string {
  const parts = text
    .split(/[\n\r,;]+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part && !COUNTRY.test(part) && !ORG_NUMBER.test(part));
  const street = parts.filter((part) => STREET.test(part)).at(-1);
  const post = parts.filter((part) => POSTCODE.test(part)).at(-1);
  const kept = street || post ? [street, post].filter((part): part is string => Boolean(part)) : parts;
  return kept.join(", ").slice(0, 100);
}

/** Geonorge's `sok`: every word as a prefix, so "Plurdalsv" finds Plurdalsveien while it is typed. */
export function addressSearch(query: string): string | null {
  const words = query.replace(/[*?,]/g, " ").split(/\s+/).filter(Boolean);
  if (words.join(" ").length < 3) return null;
  return words.map((word) => `${word}*`).join(" ");
}

const SMALL_WORDS = new Set(["i", "på", "og", "ved"]);
/** The register writes places in capitals: "MO I RANA" → "Mo i Rana", "NORD-AURDAL" → "Nord-Aurdal". */
export function nameCase(value: string): string {
  return value
    .toLocaleLowerCase("nb-NO")
    .replace(/\p{L}+/gu, (word, offset: number) => (offset > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toLocaleUpperCase("nb-NO") + word.slice(1)));
}

type GeonorgeAddress = {
  adressetekst?: string;
  postnummer?: string;
  poststed?: string;
  kommunenavn?: string;
  representasjonspunkt?: { lat?: number; lon?: number };
};

/** Five decimals, about a metre, as the map's pin gives. */
const round = (value: number) => Math.round(value * 1e5) / 1e5;

/** The hits in Geonorge's answer (`utkoordsys=4258`: latitude and longitude). */
export function hitsFromGeonorge(data: { adresser?: GeonorgeAddress[] }): AddressHit[] {
  return (data.adresser ?? []).flatMap((item) => {
    const lat = item.representasjonspunkt?.lat;
    const lon = item.representasjonspunkt?.lon;
    if (!item.adressetekst || typeof lat !== "number" || typeof lon !== "number") return [];
    return [
      {
        address: item.adressetekst,
        postcode: item.postnummer ?? "",
        place: nameCase(item.poststed ?? ""),
        municipality: nameCase(item.kommunenavn ?? ""),
        lat: round(lat),
        lon: round(lon),
      },
    ];
  });
}

/** "Plurdalsveien 1495, 8615 Skonseng" */
export const addressLabel = (hit: AddressHit) => [hit.address, [hit.postcode, hit.place].filter(Boolean).join(" ")].filter(Boolean).join(", ");
