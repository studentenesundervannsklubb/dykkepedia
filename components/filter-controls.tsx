"use client";

import { Search, X } from "lucide-react";
import { CMAS_LEVELS, type CmasLevel } from "@/lib/cmas";
import type { EntryKind, Tag } from "@/lib/content/types";
import { type AccessFilter, EMPTY_FILTERS, ENTRY_KINDS, type Filters, activeFilterCount } from "@/lib/filters";
import { KIND_PLURAL, TAG_LABEL } from "@/lib/labels";
import { Chip, KIND_BG } from "@/components/ui";
import { cn } from "@/lib/utils";

const LEVEL_CHOICES: Array<{ value: CmasLevel | null; label: string }> = [
  { value: null, label: "Alle" },
  { value: "junior", label: "Junior" },
  { value: "1", label: "★" },
  { value: "2", label: "★★" },
  { value: "3", label: "★★★" },
  { value: "trimix", label: "Teknisk" },
];

const ACCESS_CHOICES: Array<{ value: AccessFilter | null; label: string }> = [
  { value: null, label: "Alle" },
  { value: "shore", label: "Fra land" },
  { value: "boat", label: "Med båt" },
];

const TAG_CHOICES: Tag[] = ["gas", "nitrox", "freshwater", "boat_ramp"];
const BUSINESS_TAG_CHOICES: Tag[] = ["gas", "nitrox", "trimix_gas", "boat_ramp", "lodging"];

export function SearchField({ value, onChange, className, placeholder = "Søk etter sted, vrak, kommune …" }: { value: string; onChange: (value: string) => void; className?: string; placeholder?: string }) {
  return (
    <label className={cn("flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30", className)}>
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label="Søk"
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none focus-visible:outline-none placeholder:text-muted-foreground/80 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button type="button" onClick={() => onChange("")} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Tøm søk">
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </label>
  );
}

export function KindChips({ filters, onChange, kinds = ENTRY_KINDS, className }: { filters: Filters; onChange: (filters: Filters) => void; kinds?: EntryKind[]; className?: string }) {
  const toggle = (kind: EntryKind) =>
    onChange({ ...filters, kinds: filters.kinds.includes(kind) ? filters.kinds.filter((k) => k !== kind) : [...filters.kinds, kind] });
  return (
    <div className={cn("no-scrollbar flex gap-1.5 overflow-x-auto", className)} role="group" aria-label="Type">
      {kinds.map((kind) => (
        <Chip key={kind} active={filters.kinds.includes(kind)} color={KIND_BG[kind]} onClick={() => toggle(kind)}>
          {KIND_PLURAL[kind]}
        </Chip>
      ))}
    </div>
  );
}

function Segmented<T extends string | null>({ label, value, choices, onChange }: { label: string; value: T; choices: Array<{ value: T; label: string }>; onChange: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((choice) => (
          <Chip key={choice.label} active={value === choice.value} onClick={() => onChange(choice.value)} aria-pressed={value === choice.value}>
            {choice.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function DetailedFilters({
  filters,
  onChange,
  counties,
  showKinds = false,
  businesses = false,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
  counties: Array<{ name: string; count: number }>;
  showKinds?: boolean;
  /** Clubs and shops: certification and access filters do not apply. */
  businesses?: boolean;
}) {
  const tagChoices = businesses ? BUSINESS_TAG_CHOICES : TAG_CHOICES;
  return (
    <div className="space-y-4">
      {showKinds ? (
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Type</legend>
          <KindChips filters={filters} onChange={onChange} className="flex-wrap" />
        </fieldset>
      ) : null}
      {businesses ? null : (
      <div>
        <Segmented label="Mitt sertifikat" value={filters.level} choices={LEVEL_CHOICES} onChange={(level) => onChange({ ...filters, level })} />
        {filters.level ? (
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            <strong className="font-semibold text-ink">{CMAS_LEVELS[filters.level].name}</strong> og lettere. Steder uten nivå er skjult.
          </p>
        ) : null}
      </div>
      )}
      {businesses ? null : <Segmented label="Adkomst" value={filters.access} choices={ACCESS_CHOICES} onChange={(access) => onChange({ ...filters, access })} />}
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Fylke</span>
        <select
          value={filters.county ?? ""}
          onChange={(event) => onChange({ ...filters, county: event.target.value || null })}
          className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
        >
          <option value="">Hele landet</option>
          {counties.map((county) => (
            <option key={county.name} value={county.name}>
              {county.name} ({county.count})
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Annet</legend>
        <div className="flex flex-wrap gap-1.5">
          {tagChoices.map((tag) => (
            <Chip
              key={tag}
              active={filters.tags.includes(tag)}
              onClick={() => onChange({ ...filters, tags: filters.tags.includes(tag) ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag] })}
            >
              {TAG_LABEL[tag]}
            </Chip>
          ))}
        </div>
      </fieldset>
      {filters.category ? (
        <p className="flex items-center gap-2 text-sm">
          Kategori: <strong>{filters.category}</strong>
          <button type="button" className="text-link underline" onClick={() => onChange({ ...filters, category: null })}>
            fjern
          </button>
        </p>
      ) : null}
      {activeFilterCount(filters) > 0 ? (
        <button type="button" onClick={() => onChange({ ...EMPTY_FILTERS })} className="text-sm font-semibold text-link underline underline-offset-2">
          Nullstill alle filtre
        </button>
      ) : null}
    </div>
  );
}
