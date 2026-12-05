"use client";

/**
 * New pictures in a page's text: the check-ins' upload (components/upload/)
 * in a panel, stored as page pictures (POST /api/pages/:slug/sidebilder,
 * lib/page-pictures.ts). One picture goes in where the cursor stands, more
 * as a gallery; or they join a gallery the page has. They show at once
 * (served to the uploader until the page is saved) and become part of the
 * page when it is saved; pictures never saved are swept after a day.
 */
import type { Editor } from "@tiptap/core";
import { X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { ImageRef } from "@/lib/doc/model";
import { MAX_PHOTOS_PER_CHECKIN } from "@/lib/checkins/rules";
import { photoForm, postForm } from "@/lib/upload/send";
import { AddPhotosButton, PhotoDraftList } from "@/components/upload/photo-picker";
import { type UploadOne, usePhotoDrafts } from "@/components/upload/use-photo-drafts";

/** Where the uploaded pictures go: into a text at its cursor, or onto the end of a gallery. */
export type PictureTarget = { kind: "insert"; editor: Editor } | { kind: "gallery"; append: (images: ImageRef[]) => void };

export type PictureUpload = { open: (target: PictureTarget) => void };

const PictureUploadContext = createContext<PictureUpload | null>(null);

/** The upload, where the page being edited can take pictures; null elsewhere (a new page, a discussion). */
export function usePictureUpload() {
  return useContext(PictureUploadContext);
}

/**
 * The upload for page `slug` (null: none, for a new page or a discussion):
 * `upload.open(target)` shows the panel, for the toolbar and for the
 * galleries in the text (through `usePictureUpload`).
 */
export function usePictureUploads(slug: string | null): { upload: PictureUpload | null; panel: ReactNode } {
  const [target, setTarget] = useState<PictureTarget | null>(null);
  const upload = useMemo<PictureUpload | null>(() => (slug ? { open: setTarget } : null), [slug]);
  return { upload, panel: slug && target ? <PicturePanel slug={slug} target={target} onClose={() => setTarget(null)} /> : null };
}

export function PictureUploadProvider({ upload, children }: { upload: PictureUpload | null; children: ReactNode }) {
  return <PictureUploadContext.Provider value={upload}>{children}</PictureUploadContext.Provider>;
}

function PicturePanel({ slug, target, onClose }: { slug: string; target: PictureTarget; onClose: () => void }) {
  const ids = { title: useId(), credit: useId() };
  const photos = usePhotoDrafts({ max: MAX_PHOTOS_PER_CHECKIN });
  const [credit, setCredit] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sizes = useRef(new Map<number, { width: number; height: number }>());
  const busy = sending || photos.busy;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const upload: UploadOne = async (draft, name, onProgress) => {
    let result;
    try {
      result = await postForm<{ photo?: { id: number; width: number; height: number } }>(
        `/api/pages/${encodeURIComponent(slug)}/sidebilder`,
        photoForm(draft.photo, name, draft.keepGps && draft.photo.facts.gps !== null),
        onProgress
      );
    } catch {
      throw new Error("Fikk ikke kontakt med serveren. Prøv igjen.");
    }
    const photo = result.data?.photo;
    if (!result.ok || !photo) throw new Error(result.data?.error ?? "Kunne ikke laste opp bildet.");
    sizes.current.set(photo.id, { width: photo.width, height: photo.height });
    return photo.id;
  };

  const insert = async () => {
    setError(null);
    if (photos.drafts.length === 0) return setError("Velg minst ett bilde.");
    setSending(true);
    const uploaded = await photos.uploadAll(upload, credit);
    setSending(false);
    if (!uploaded) return;
    // The ids come in the list's order. The «Foto» name and size are shown until saving, which takes them from the stored picture.
    const images: ImageRef[] = uploaded.map((id, index) => ({ file: `side-${id}.jpg`, upload: id, ...sizes.current.get(id), credit: (photos.drafts[index]?.credit ?? credit).trim() }));
    if (target.kind === "gallery") target.append(images);
    else {
      const block = images.length === 1 ? { type: "image", image: images[0], float: "none", framed: false } : { type: "gallery", images };
      target.editor.chain().focus().insertContent({ type: "locked", attrs: { block } }).run();
    }
    photos.reset();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 sm:items-center sm:p-6" onClick={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={ids.title} className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-card p-4 shadow-float sm:rounded-2xl sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={ids.title} className="font-display text-xl font-bold text-ink">
              {target.kind === "gallery" ? "Legg til bilder i galleriet" : "Legg inn bilder"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {target.kind === "gallery" ? "Bildene legges til sist i galleriet." : "Ett bilde settes inn der du skrev, flere som et galleri."} De blir en del av siden når du lagrer.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="-m-1 grid size-9 shrink-0 place-items-center rounded-lg hover:bg-muted disabled:opacity-40" aria-label="Lukk">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          <div className="grid gap-1">
            <label htmlFor={ids.credit} className="text-sm font-semibold text-ink">
              Foto
            </label>
            <input
              id={ids.credit}
              value={credit}
              onChange={(event) => setCredit(event.target.value)}
              maxLength={60}
              placeholder="Hvem tok bildene?"
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm focus:border-ring focus:outline-none"
            />
          </div>
          <div>
            <AddPhotosButton photos={photos} label="Velg bilder" disabled={sending} />
          </div>
          <PhotoDraftList photos={photos} defaultCredit={credit} disabled={sending} />
          {error ? (
            <p role="alert" className="text-sm text-danger-ink">
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="h-10 rounded-lg px-3 text-sm font-semibold text-ink hover:bg-muted disabled:opacity-40">
            Avbryt
          </button>
          <button type="button" onClick={() => void insert()} disabled={busy || photos.drafts.length === 0} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? "Laster opp …" : target.kind === "gallery" ? "Legg til" : "Sett inn"}
          </button>
        </div>
      </div>
    </div>
  );
}
