"use client";

/**
 * The upload's controls, to place where a form needs them:
 * `AddPhotosButton` opens the file picker (on a phone it also offers the
 * camera), `PhotoDraftList` shows each picked photo with its «Foto» name,
 * the GPS choice (only when the photo has a position), progress and
 * errors, and the licence line. State lives in `usePhotoDrafts`.
 */
import { Camera, MapPin, X } from "lucide-react";
import { useId, useRef } from "react";
import { SITE_LICENCE } from "@/lib/licence";
import { formatCoordinate } from "@/lib/geo";
import { formatWhen, normalizeWhen } from "@/lib/checkins/timeline";
import { cn } from "@/lib/utils";
import type { PhotoDraft, PhotoDrafts } from "@/components/upload/use-photo-drafts";

export function AddPhotosButton({ photos, label = "Legg til bilder", disabled = false, className }: { photos: PhotoDrafts; label?: string; disabled?: boolean; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const full = photos.drafts.length >= photos.max;
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={disabled || full}
        className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink hover:bg-muted disabled:opacity-50", className)}
      >
        <Camera className="size-4" aria-hidden />
        {label}
      </button>
      {/* No `capture`: that would hide the photo library on phones. Phones offer the camera from this picker anyway. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) photos.add(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );
}

export function PhotoDraftList({ photos, defaultCredit, disabled = false }: { photos: PhotoDrafts; defaultCredit: string; disabled?: boolean }) {
  if (photos.drafts.length === 0 && !photos.notice) return null;
  return (
    <div className="grid gap-2">
      {photos.drafts.length > 0 ? (
        <ul className="grid gap-2">
          {photos.drafts.map((draft) => (
            <DraftRow key={draft.key} draft={draft} photos={photos} defaultCredit={defaultCredit} disabled={disabled} />
          ))}
        </ul>
      ) : null}
      {photos.notice ? <p className="text-sm text-danger-ink">{photos.notice}</p> : null}
      {photos.drafts.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Bildene publiseres med fotografens navn under{" "}
          <a href={SITE_LICENCE.url} target="_blank" rel="noopener noreferrer" className="underline">
            {SITE_LICENCE.short}
          </a>
          , som resten av Dykkepedia.
        </p>
      ) : null}
    </div>
  );
}

function DraftRow({ draft, photos, defaultCredit, disabled }: { draft: PhotoDraft; photos: PhotoDrafts; defaultCredit: string; disabled: boolean }) {
  const ids = { credit: useId(), gps: useId() };
  const facts = draft.photo?.facts;
  const credit = draft.credit ?? defaultCredit;
  const taken = normalizeWhen(facts?.takenAt);
  const locked = disabled || draft.status === "uploading" || draft.status === "uploaded";
  return (
    <li className="flex gap-3 rounded-lg border border-border bg-card p-2.5">
      <div className="size-20 shrink-0 overflow-hidden rounded-md bg-muted">
        {draft.photo ? (
          // A local object URL of the small copy: nothing for the image resizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.photo.previewUrl} alt="" className="size-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {draft.status === "preparing" ? "Gjør klar …" : taken ? `Tatt ${formatWhen(taken)}` : draft.fileName}
          </p>
          <button type="button" onClick={() => photos.remove(draft.key)} disabled={locked} aria-label="Fjern bildet" className="-m-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-ink disabled:opacity-40">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {draft.photo ? (
          <>
            <div className="flex items-center gap-2">
              <label htmlFor={ids.credit} className="shrink-0 text-xs font-semibold text-ink">
                Foto
              </label>
              <input
                id={ids.credit}
                value={credit}
                onChange={(event) => photos.update(draft.key, { credit: event.target.value, error: null })}
                disabled={locked}
                maxLength={60}
                required
                placeholder="Hvem tok bildet?"
                aria-invalid={draft.error !== null && !credit.trim()}
                className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm focus:border-ring focus:outline-none"
              />
            </div>
            {facts?.artist && facts.artist !== credit.trim() && !locked ? (
              <button type="button" onClick={() => photos.update(draft.key, { credit: facts.artist, error: null })} className="text-left text-xs text-link underline underline-offset-2">
                Kameraet sier «{facts.artist}». Bruk det
              </button>
            ) : null}
            {facts?.gps ? (
              <label htmlFor={ids.gps} className="flex items-start gap-2 text-xs leading-5 text-ink">
                <input id={ids.gps} type="checkbox" checked={draft.keepGps} disabled={locked} onChange={(event) => photos.update(draft.key, { keepGps: event.target.checked })} className="mt-0.5 size-4 shrink-0 accent-primary" />
                <span>
                  <MapPin className="mr-0.5 inline size-3.5 align-[-2px] text-muted-foreground" aria-hidden />
                  Behold GPS-posisjonen i bildefilen
                  <span className="block text-muted-foreground tabular">
                    {formatCoordinate(facts.gps.lat, "lat")}, {formatCoordinate(facts.gps.lon, "lon")}
                  </span>
                </span>
              </label>
            ) : null}
          </>
        ) : null}
        {draft.status === "uploading" || draft.status === "uploaded" ? (
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Lastes opp" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(draft.progress * 100)}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(draft.progress * 100)}%` }} />
          </div>
        ) : null}
        {draft.error ? (
          <p role="alert" className="text-xs text-danger-ink">
            {draft.error}
          </p>
        ) : null}
      </div>
    </li>
  );
}
