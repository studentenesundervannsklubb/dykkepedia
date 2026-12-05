import type { EntryKind, PageKind, Tag } from "@/lib/content/types";

export const KIND_LABEL: Record<PageKind, string> = {
  dive_site: "Dykkested",
  wreck: "Vrak",
  club: "Dykkeklubb",
  shop: "Dykkebutikk",
  article: "Artikkel",
};

export const KIND_PLURAL: Record<EntryKind, string> = {
  dive_site: "Dykkesteder",
  wreck: "Vrak",
  club: "Klubber",
  shop: "Butikker",
};

export const TAG_LABEL: Record<Tag, string> = {
  gas: "Gassfylling",
  nitrox: "Nitrox",
  trimix_gas: "Trimix-fylling",
  lodging: "Overnatting",
  boat_ramp: "Båtrampe",
  freshwater: "Ferskvann",
  altitude: "Høydedykking",
  current: "Strømdykk",
  cave: "Grotte",
  diving_banned: "Dykkeforbud",
  not_found: "Ikke funnet",
  not_diveable: "Ikke dykkbart",
  closed: "Nedlagt",
  abroad: "Utlandet",
  kids: "Barnevennlig",
  webcam: "Webkamera",
  webshop: "Nettbutikk",
};

/**
 * Labels for infobox fields, copied from the archive's templates
 * (Mal:Infoboks dykkested / vrak / flyvrak / klubb / butikk).
 */
export const FIELD_LABEL: Record<string, string> = {
  // Any infobox: the name it was headed with on the old wiki, kept when it says more than the page's title
  navn: "Navn",
  fax: "Faks",
  // Dive site
  nivå: "Nivå",
  tilgjengelighet: "Tilgjengelighet",
  parkering: "Parkering",
  båtrampe: "Nærmeste båtrampe",
  gps: "GPS-posisjon",
  bunn: "Type bunn",
  strøm: "Strøm",
  liv: "Levende liv",
  merknader: "Merknader",
  dykkedybde: "Dykkedybde",
  // Wreck
  type: "Type",
  lengde: "Lengde (m)",
  bredde: "Bredde (m)",
  toppfart: "Toppfart (knop)",
  motor: "Motor",
  tonnasje: "Tonnasje",
  deplasement: "Deplasement",
  passasjerer: "Passasjerer",
  kjøretøy: "Kjøretøy",
  last: "Last",
  mannskap: "Mannskap",
  rederi: "Rederi",
  bygget: "Bygget",
  verft: "Verft",
  flaggstat: "Flaggstat",
  jomfrutur: "Jomfrutur",
  døpt: "Døpt",
  aka: "Andre navn",
  skjebne: "Skjebne",
  forlis: "Dato forlis",
  plassering: "Plassering på bunn",
  tilstand: "Generell tilstand",
  materiale: "Byggemateriale",
  vingespenn: "Vingespenn",
  styrt: "Dato styrt",
  flyselskap: "Flyselskap",
  marshøyde: "Marshøyde",
  nyttelast: "Nyttelast",
  vekt: "Vekt",
  // Club / shop
  www: "Hjemmeside",
  facebook: "Facebook",
  tlf: "Telefon",
  epost: "E-post",
  besokadresse: "Besøksadresse",
  postadresse: "Postadresse",
  orgnr: "Organisasjonsnummer",
  luft: "Luft",
  nitrox: "Nitrox",
  trimix: "Trimix",
  argon: "Argon",
  conti: "Continuous blending",
  luftbank: "Luftbank",
  nitroxbank: "Nitroxbank",
  gassmerknader: "Merknader til gassfylling",
  hverdager: "Hverdager",
  mandag: "Mandag",
  tirsdag: "Tirsdag",
  onsdag: "Onsdag",
  torsdag: "Torsdag",
  fredag: "Fredag",
  lordag: "Lørdag",
  sondag: "Søndag",
  // Person / organisation
  organisasjon: "Organisasjon",
};

/** Infobox `dybde` means water depth on dive sites but draught on wrecks. */
export function fieldLabel(key: string, kind: PageKind) {
  if (key === "dybde") return kind === "wreck" ? "Dypgående (m)" : "Dybdeforhold";
  return FIELD_LABEL[key] ?? key[0].toUpperCase() + key.slice(1);
}

/** Wreck facts shown under "Om skipet". */
export const VESSEL_FIELDS = [
  "type",
  "aka",
  "bygget",
  "verft",
  "rederi",
  "flaggstat",
  "døpt",
  "jomfrutur",
  "lengde",
  "bredde",
  "dybde",
  "tonnasje",
  "deplasement",
  "motor",
  "toppfart",
  "materiale",
  "vingespenn",
  "flyselskap",
  "marshøyde",
  "nyttelast",
  "vekt",
  "mannskap",
  "passasjerer",
  "kjøretøy",
  "last",
] as const;

/** Wreck facts shown under "Forliset". */
export const LOSS_FIELDS = ["forlis", "styrt", "skjebne"] as const;

/** Facts about the dive itself. */
export const DIVE_FIELDS = ["dykkedybde", "dybde", "bunn", "strøm", "plassering", "tilstand", "tilgjengelighet", "parkering", "båtrampe", "liv", "gps"] as const;

/** Facts the place page shows in its key facts or map column, not in the fact tables. */
export const SHOWN_ELSEWHERE = new Set(["dykkedybde", "tilgjengelighet", "parkering", "liv", "gps"]);

export const OPENING_HOURS_FIELDS = ["hverdager", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lordag", "sondag"] as const;

/** Fields rendered by dedicated components rather than the generic fact list. */
export const HANDLED_FIELDS = new Set([
  "bilde",
  "bildetekst",
  "posisjon",
  "merknader",
  "nivå",
  "www",
  "facebook",
  "tlf",
  "epost",
  "besokadresse",
  "postadresse",
  "orgnr",
  "twitter",
  "luft",
  "nitrox",
  "trimix",
  "argon",
  "conti",
  "luftbank",
  "nitroxbank",
  "gassmerknader",
  ...OPENING_HOURS_FIELDS,
]);

/** Norwegian counties (2024), ordered roughly south-east to north. */
export const COUNTY_ORDER = [
  "Oslo",
  "Akershus",
  "Østfold",
  "Buskerud",
  "Innlandet",
  "Vestfold",
  "Telemark",
  "Agder",
  "Rogaland",
  "Vestland",
  "Møre og Romsdal",
  "Trøndelag",
  "Nordland",
  "Troms",
  "Finnmark",
  "Svalbard",
  "Utlandet",
] as const;

/** Article themes on the overview, in display order (see scripts/build-content.ts). */
export const ARTICLE_THEMES = ["Dykketeori", "Dykketeknikk", "Utstyr", "Havet", "Vrak", "Regioner", "Reisemål", "Miljø og organisasjoner", "Annet"] as const;
