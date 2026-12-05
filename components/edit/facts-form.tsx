"use client";

import type { JSONContent } from "@tiptap/core";
import dynamic from "next/dynamic";
import { MediaImage } from "@/components/media-image";
import { MapPin, Plus, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { CMAS_LEVELS, LEVEL_ORDER, type CmasLevel } from "@/lib/cmas";
import type { Contact, GasInfo, ImageInfo, PageKind, Tag } from "@/lib/content/types";
import { type Draft, type FactRow, factHidden, factSuggestions, parseNumber } from "@/lib/doc/edit-state";
import { TAG_LABEL } from "@/lib/labels";
import { mediaUrl } from "@/lib/media-url";
import { cn } from "@/lib/utils";
import { Chip } from "@/components/ui";
import { type Registry, TextEditor } from "@/components/edit/text-editor";

const PositionMap = dynamic(() => import("@/components/edit/position-map"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-lg bg-muted" />,
});

const PLACE_TAGS: Record<Exclude<PageKind, "article">, Tag[]> = {
  dive_site: ["boat_ramp", "freshwater", "altitude", "current", "cave", "kids", "lodging", "webcam", "diving_banned", "not_diveable", "abroad"],
  wreck: ["freshwater", "altitude", "current", "cave", "diving_banned", "not_found", "not_diveable", "abroad"],
  club: ["lodging", "kids", "closed", "abroad"],
  shop: ["webshop", "lodging", "closed", "abroad"],
};
/** Set from the gas fields when saving, so not offered as tags. */
const GAS_TAGS = new Set<Tag>(["gas", "nitrox", "trimix_gas"]);

const inputClass = "h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-ring focus:outline-none aria-[invalid=true]:border-danger";

function Group({ title, hint, children, className }: { title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("min-w-0 border-t border-border pt-4", className)}>
      <legend className="sr-only">{title}</legend>
      <p className="text-sm font-semibold text-ink" aria-hidden>
        {title}
      </p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-2">{children}</div>
    </fieldset>
  );
}

function TextField({ label, value, onChange, placeholder, type = "text", className }: { label: string; value: string | null; onChange: (value: string | null) => void; placeholder?: string; type?: string; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold text-muted-foreground">
        {label}
      </label>
      <input id={id} type={type} value={value ?? ""} placeholder={placeholder} onChange={(event) => onChange(event.target.value === "" ? null : event.target.value)} className={cn(inputClass, "mt-1")} />
    </div>
  );
}

/** A number box that accepts "12,5" and says so when what is typed is not a number. */
function NumberField({
  label,
  value,
  onChange,
  onValidity,
  unit,
  className,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  onValidity: (valid: boolean) => void;
  unit?: string;
  className?: string;
}) {
  const id = useId();
  const [text, setText] = useState(value === null ? "" : String(value));
  const [shown, setShown] = useState(value);
  // A value set from elsewhere (the map) replaces what is typed.
  if (value !== shown) {
    setShown(value);
    if (parseNumber(text) !== value) setText(value === null ? "" : String(value));
  }
  const invalid = Number.isNaN(parseNumber(text));
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-semibold text-muted-foreground">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          inputMode="decimal"
          value={text}
          aria-invalid={invalid}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            const parsed = parseNumber(next);
            onValidity(!Number.isNaN(parsed));
            if (!Number.isNaN(parsed)) {
              setShown(parsed);
              onChange(parsed);
            }
          }}
          className={cn(inputClass, unit && "pr-9", "tabular")}
        />
        {unit ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unit}</span> : null}
      </div>
      {invalid ? <p className="mt-1 text-xs text-danger-ink">Skriv et tall.</p> : null}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-[oklch(var(--ink))]" />
      {label}
    </label>
  );
}

/** A one-line formatted field. `showLabel` is off when the group's title already names it. */
function LineField({ id, label, hint, kind, initial, registry, showLabel = true }: { id: string; label: string; hint: string; kind: PageKind; initial: Map<string, JSONContent>; registry: Registry; showLabel?: boolean }) {
  return (
    <div>
      {showLabel ? <p className="mb-1 text-xs font-semibold text-muted-foreground">{label}</p> : null}
      <div className="rounded-lg border border-border bg-card focus-within:border-ring">
        <TextEditor id={id} kind={kind} variant="line" content={initial.get(id)} placeholder={hint} label={label} registry={registry} />
      </div>
    </div>
  );
}

const POSITION_HINT: Record<Exclude<PageKind, "article">, string> = {
  dive_site: "Der man går i vannet.",
  wreck: "Der vraket ligger.",
  club: "Der klubben holder til.",
  shop: "Der butikken holder til.",
};

const EMPTY_GAS: GasInfo = { air: false, nitrox: false, trimix: false, argon: false, continuous: false, notes: null };
const EMPTY_CONTACT: Contact = { website: null, facebook: null, phone: null, email: null, visitAddress: null, postAddress: null, orgNumber: null };

/** The facts above the text, per kind of page: position, level, depth, contact and so on. */
export function FactsForm({
  kind,
  draft,
  update,
  image,
  initial,
  registry,
  onValidity,
  newFactId,
}: {
  kind: PageKind;
  draft: Draft;
  update: (change: Partial<Draft>) => void;
  image: ImageInfo | null;
  initial: Map<string, JSONContent>;
  registry: Registry;
  onValidity: (field: string, valid: boolean) => void;
  newFactId: () => string;
}) {
  const [mapOpen, setMapOpen] = useState(draft.lat === null);
  const [species, setSpecies] = useState("");
  const place = kind !== "article";
  const dive = kind === "dive_site" || kind === "wreck";
  const business = kind === "club" || kind === "shop";
  const validity = (field: string) => (valid: boolean) => onValidity(field, valid);

  const gas = draft.gas ?? EMPTY_GAS;
  const setGas = (change: Partial<GasInfo>) => update({ gas: { ...gas, ...change } });
  const contact = draft.contact ?? EMPTY_CONTACT;
  const setContact = (change: Partial<Contact>) => update({ contact: { ...contact, ...change } });

  const toggleLevel = (level: CmasLevel) => {
    const current = draft.level?.levels ?? [];
    const levels = LEVEL_ORDER.filter((item) => (item === level ? !current.includes(item) : current.includes(item)));
    update({ level: levels.length ? { levels, min: levels[0], raw: null, conflict: false } : null });
  };
  const setDepth = (change: { min?: number | null; max?: number | null; open?: boolean }) => {
    const next = { min: draft.depth?.min ?? null, max: draft.depth?.max ?? null, open: draft.depth?.open ?? false, raw: "", ...change };
    update({ depth: next.min === null && next.max === null && !next.open ? null : next });
  };
  const setAccess = (change: { shore?: boolean; boat?: boolean }) => {
    const next = { shore: draft.access?.shore ?? false, boat: draft.access?.boat ?? false, raw: "", ...change };
    update({ access: next.shore || next.boat ? next : null });
  };
  const addSpecies = () => {
    const names = species
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name && !draft.life.includes(name));
    if (names.length) update({ life: [...draft.life, ...names] });
    setSpecies("");
  };
  const suggestionsId = useId();
  const suggestions = factSuggestions(kind);
  const shownFacts = draft.facts.filter((fact) => fact.key === "" || !factHidden(fact.key, kind));
  const tagChoices = place ? [...PLACE_TAGS[kind], ...draft.tags.filter((tag) => !PLACE_TAGS[kind].includes(tag) && !GAS_TAGS.has(tag))] : [];
  const toggleTag = (tag: Tag) => update({ tags: draft.tags.includes(tag) ? draft.tags.filter((item) => item !== tag) : [...draft.tags, tag].sort() });

  return (
    <div className="grid gap-5">
      {place ? (
        <Group title="Posisjon" hint={POSITION_HINT[kind]}>
          <div className="flex flex-wrap items-end gap-3">
            <NumberField label="Breddegrad (nord)" value={draft.lat} onChange={(lat) => update({ lat })} onValidity={validity("lat")} className="w-40" />
            <NumberField label="Lengdegrad (øst)" value={draft.lon} onChange={(lon) => update({ lon })} onValidity={validity("lon")} className="w-40" />
            <button type="button" onClick={() => setMapOpen((value) => !value)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold hover:bg-muted" aria-expanded={mapOpen}>
              <MapPin className="size-4" aria-hidden />
              {mapOpen ? "Skjul kartet" : "Velg i kartet"}
            </button>
          </div>
          {(draft.lat === null) !== (draft.lon === null) ? <p className="mt-1 text-xs text-danger-ink">Fyll inn både bredde- og lengdegrad, eller ingen av dem.</p> : null}
          {mapOpen ? (
            <div className="mt-3">
              <PositionMap lat={draft.lat} lon={draft.lon} onChange={(lat, lon) => update({ lat, lon })} />
            </div>
          ) : null}
        </Group>
      ) : null}

      {image ? (
        <Group title="Bilde">
          <div className="flex flex-wrap items-start gap-4">
            <div className={cn("relative h-28 w-44 shrink-0 overflow-hidden rounded-lg border border-border bg-muted", !draft.keepImage && "opacity-40 grayscale")}>
              <MediaImage src={mediaUrl(image.src) ?? ""} alt={image.alt} fill sizes="176px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              {draft.keepImage ? (
                <LineField id="imageCaption" label="Bildetekst" hint="Hva viser bildet? Hvem tok det?" kind={kind} initial={initial} registry={registry} />
              ) : (
                <p className="text-sm text-muted-foreground">Bildet fjernes når du lagrer.</p>
              )}
              <button type="button" onClick={() => update({ keepImage: !draft.keepImage })} className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:bg-muted">
                {draft.keepImage ? "Fjern bildet" : "Behold bildet"}
              </button>
            </div>
          </div>
        </Group>
      ) : null}

      {dive ? (
        <>
          <Group title="Nivå" hint="Velg flere hvis deler av stedet er for andre nivåer.">
            <div className="flex flex-wrap gap-1.5">
              {LEVEL_ORDER.map((level) => (
                <Chip key={level} active={draft.level?.levels.includes(level) ?? false} onClick={() => toggleLevel(level)} title={CMAS_LEVELS[level].description ?? undefined}>
                  {CMAS_LEVELS[level].name}
                </Chip>
              ))}
            </div>
            {draft.level?.raw && draft.level.levels.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Står nå: «{draft.level.raw}»</p> : null}
          </Group>

          <Group title="Dybde">
            <div className="flex flex-wrap items-end gap-3">
              <NumberField label="Grunnest" unit="m" value={draft.depth?.min ?? null} onChange={(min) => setDepth({ min })} onValidity={validity("depthMin")} className="w-28" />
              <NumberField label="Dypest" unit="m" value={draft.depth?.max ?? null} onChange={(max) => setDepth({ max })} onValidity={validity("depthMax")} className="w-28" />
              <div className="pb-2.5">
                <Check label="Og dypere" checked={draft.depth?.open ?? false} onChange={(open) => setDepth({ open })} />
              </div>
            </div>
            {draft.depth && draft.depth.min !== null && draft.depth.max !== null && draft.depth.min > draft.depth.max ? (
              <p className="mt-1 text-xs text-danger-ink">Grunnest kan ikke være dypere enn dypest.</p>
            ) : null}
            {draft.depth?.raw && draft.depth.min === null && draft.depth.max === null ? <p className="mt-1 text-xs text-muted-foreground">Står nå: «{draft.depth.raw}»</p> : null}
          </Group>

          <Group title="Adkomst">
            <div className="flex flex-wrap gap-5">
              <Check label="Fra land" checked={draft.access?.shore ?? false} onChange={(shore) => setAccess({ shore })} />
              <Check label="Fra båt" checked={draft.access?.boat ?? false} onChange={(boat) => setAccess({ boat })} />
            </div>
            {draft.access?.raw && !draft.access.shore && !draft.access.boat ? <p className="mt-1 text-xs text-muted-foreground">Står nå: «{draft.access.raw}»</p> : null}
            <div className="mt-3">
              <LineField id="parking" label="Parkering" hint="Hvor parkerer man, og hvor mange plasser er det?" kind={kind} initial={initial} registry={registry} />
            </div>
          </Group>

          <Group title="Merknader">
            <LineField id="notes" label="Merknader" showLabel={false} hint="Viktig å vite før dykket: båttrafikk, strøm, forbud." kind={kind} initial={initial} registry={registry} />
          </Group>

          <Group title="Liv" hint="Skill flere med komma.">
            <div className="flex flex-wrap gap-1.5">
              {draft.life.map((name) => (
                <span key={name} className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card pl-3 pr-1 text-[13px]">
                  {name}
                  <button type="button" onClick={() => update({ life: draft.life.filter((item) => item !== name) })} className="grid size-6 place-items-center rounded-full hover:bg-muted" aria-label={`Fjern ${name}`}>
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              ))}
              <input
                value={species}
                onChange={(event) => setSpecies(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    addSpecies();
                  }
                }}
                onBlur={addSpecies}
                placeholder="Legg til art …"
                aria-label="Legg til art"
                className="h-8 w-40 rounded-full border border-dashed border-border bg-transparent px-3 text-[13px] focus:border-ring focus:outline-none"
              />
            </div>
          </Group>
        </>
      ) : null}

      {business ? (
        <>
          <Group title="Kontakt">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nettside" type="url" value={contact.website} onChange={(website) => setContact({ website })} placeholder="https://" />
              <TextField label="Facebook" type="url" value={contact.facebook} onChange={(facebook) => setContact({ facebook })} placeholder="https://facebook.com/…" />
              <TextField label="Telefon" type="tel" value={contact.phone} onChange={(phone) => setContact({ phone })} />
              <TextField label="E-post" type="email" value={contact.email} onChange={(email) => setContact({ email })} />
              <TextField label="Besøksadresse" value={contact.visitAddress} onChange={(visitAddress) => setContact({ visitAddress })} />
              <TextField label="Postadresse" value={contact.postAddress} onChange={(postAddress) => setContact({ postAddress })} />
              <TextField label="Organisasjonsnummer" value={contact.orgNumber} onChange={(orgNumber) => setContact({ orgNumber })} />
            </div>
          </Group>

          <Group title="Gassfylling">
            <div className="flex flex-wrap gap-5">
              <Check label="Luft" checked={gas.air} onChange={(air) => setGas({ air })} />
              <Check label="Nitrox" checked={gas.nitrox} onChange={(nitrox) => setGas({ nitrox })} />
              <Check label="Trimix" checked={gas.trimix} onChange={(trimix) => setGas({ trimix })} />
              <Check label="Argon" checked={gas.argon} onChange={(argon) => setGas({ argon })} />
              <Check label="Kontinuerlig blanding" checked={gas.continuous} onChange={(continuous) => setGas({ continuous })} />
            </div>
            <TextField className="mt-3" label="Merknad om fylling" value={gas.notes} onChange={(notes) => setGas({ notes })} placeholder="Ring først. Fylling torsdager 18–20." />
          </Group>

          <Group title="Åpningstider">
            <div className="grid gap-2">
              {draft.openingHours.map((row, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    value={row.label}
                    onChange={(event) => update({ openingHours: draft.openingHours.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)) })}
                    placeholder="Mandag–fredag"
                    aria-label="Dager"
                    className={cn(inputClass, "w-44")}
                  />
                  <input
                    value={row.value}
                    onChange={(event) => update({ openingHours: draft.openingHours.map((item, i) => (i === index ? { ...item, value: event.target.value } : item)) })}
                    placeholder="10–17"
                    aria-label="Tid"
                    className={cn(inputClass, "flex-1")}
                  />
                  <button type="button" onClick={() => update({ openingHours: draft.openingHours.filter((_, i) => i !== index) })} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted" aria-label="Fjern raden">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => update({ openingHours: [...draft.openingHours, { label: "", value: "" }] })} className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-link hover:bg-muted">
                <Plus className="size-4" aria-hidden />
                Legg til åpningstid
              </button>
            </div>
          </Group>
        </>
      ) : null}

      {place || shownFacts.length > 0 ? (
        <Group title={kind === "wreck" ? "Skipet, forliset og dykket" : "Andre fakta"} hint={kind === "dive_site" ? "Korte opplysninger, som bunnforhold eller strøm." : undefined}>
          <datalist id={suggestionsId}>
            {suggestions.map((item) => (
              <option key={item.key} value={item.label} />
            ))}
          </datalist>
          <div className="grid gap-2">
            {shownFacts.map((fact: FactRow) => (
              <div key={fact.id} className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_2.5rem]">
                <input
                  value={fact.label}
                  onChange={(event) => update({ facts: draft.facts.map((item) => (item.id === fact.id ? { ...item, label: event.target.value } : item)) })}
                  placeholder={kind === "wreck" ? "Lengde (m)" : "Type bunn"}
                  list={suggestionsId}
                  aria-label="Hva"
                  className={cn(inputClass, "-ml-[9px] border-transparent bg-transparent px-2 font-semibold text-ink hover:border-border focus:bg-card")}
                />
                <div className="rounded-lg border border-border bg-card focus-within:border-ring">
                  <TextEditor id={`fact:${fact.id}`} kind={kind} variant="line" content={initial.get(`fact:${fact.id}`)} placeholder="Sand og stein" label={fact.label || "Verdi"} registry={registry} />
                </div>
                <button type="button" onClick={() => update({ facts: draft.facts.filter((item) => item.id !== fact.id) })} className="grid size-10 place-items-center rounded-lg hover:bg-muted" aria-label="Fjern raden">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => update({ facts: [...draft.facts, { id: newFactId(), key: "", label: "" }] })} className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-link hover:bg-muted">
              <Plus className="size-4" aria-hidden />
              Legg til faktum
            </button>
          </div>
        </Group>
      ) : null}

      {place ? (
        <Group title="Merker">
          <div className="flex flex-wrap gap-1.5">
            {tagChoices.map((tag) => (
              <Chip key={tag} active={draft.tags.includes(tag)} onClick={() => toggleTag(tag)}>
                {TAG_LABEL[tag] ?? tag}
              </Chip>
            ))}
          </div>
        </Group>
      ) : null}
    </div>
  );
}
