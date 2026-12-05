"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { CHECKIN_RANGES, type CheckinFacts } from "@/lib/checkins/rules";
import { formatWhen } from "@/lib/checkins/timeline";
import { formatNumber } from "@/lib/format";

export type DiveDraft = {
  /** Null: the default (the first photo's date taken, else today). */
  divedOn: string | null;
  visibility: string;
  waterTemp: string;
  depth: string;
};

export const EMPTY_DIVE: DiveDraft = { divedOn: null, visibility: "", waterTemp: "", depth: "" };

const input = "h-10 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm focus:border-ring focus:outline-none";

/** The dive facts of a check-in: date, visibility, water temperature and depth reached. */
export function CheckinFields({ value, defaultDate, today, onChange, onRemove, disabled }: { value: DiveDraft; defaultDate: string; today: string; onChange: (value: DiveDraft) => void; onRemove: () => void; disabled: boolean }) {
  const ids = { date: useId(), visibility: useId(), waterTemp: useId(), depth: useId() };
  const field = (key: "visibility" | "waterTemp" | "depth", id: string, label: string, unit: string) => (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {label} <span className="font-normal">({unit})</span>
      </label>
      <input
        id={id}
        inputMode="decimal"
        value={value[key]}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })}
        disabled={disabled}
        placeholder={`${CHECKIN_RANGES[key].min}–${CHECKIN_RANGES[key].max}`}
        className={input}
      />
    </div>
  );
  return (
    <fieldset className="rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <legend className="float-left text-sm font-semibold text-ink">Dykket</legend>
        <button type="button" onClick={onRemove} disabled={disabled} aria-label="Fjern dykkeinfo" className="-m-1 grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="grid gap-1">
          <label htmlFor={ids.date} className="text-xs font-semibold text-muted-foreground">
            Dato
          </label>
          <input id={ids.date} type="date" required value={value.divedOn ?? defaultDate} max={today} min="1950-01-01" onChange={(event) => onChange({ ...value, divedOn: event.target.value })} disabled={disabled} className={input} />
        </div>
        {field("visibility", ids.visibility, "Sikt", "m")}
        {field("waterTemp", ids.waterTemp, "Vanntemp.", "°C")}
        {field("depth", ids.depth, "Maks dybde", "m")}
      </div>
    </fieldset>
  );
}

/** «Dykket 3. juni 2021 · Sikt 8,5 m · 11 °C i vannet · 18 m dybde» */
export function CheckinSummary({ checkin }: { checkin: CheckinFacts }) {
  const parts = [
    `Dykket ${formatWhen(checkin.divedOn)}`,
    checkin.visibility !== null ? `Sikt ${formatNumber(checkin.visibility)} m` : null,
    checkin.waterTemp !== null ? `${formatNumber(checkin.waterTemp)} °C i vannet` : null,
    checkin.depth !== null ? `${formatNumber(checkin.depth)} m dybde` : null,
  ].filter(Boolean);
  return <p className="mt-1 text-sm font-semibold text-ink">{parts.join(" · ")}</p>;
}
