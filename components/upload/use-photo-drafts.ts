"use client";

/**
 * The photos a visitor is about to upload: picked, prepared in the browser
 * (lib/upload/prepare.ts), given a «Foto» name and a GPS choice, then sent
 * one at a time. Storage-agnostic: the caller says where each photo goes.
 *
 *   const photos = usePhotoDrafts({ max: 6 });
 *   <AddPhotosButton photos={photos} />            // file picker, phone camera included
 *   <PhotoDraftList photos={photos} defaultCredit={name} />
 *   const ids = await photos.uploadAll((draft, credit, onProgress) =>
 *     sendPhoto(`/api/pages/${slug}/bilder`, draft, credit, onProgress));  // → id, or throws
 *
 * Sending one at a time keeps each request small, shows progress per photo,
 * and lets a new visitor's first upload set the cookie the next ones carry.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { PhotoError, disposePhoto, preparePhoto, type PrepareOptions, type PreparedPhoto } from "@/lib/upload/prepare";
import { photoForm, postForm } from "@/lib/upload/send";

export type PhotoDraft = {
  key: string;
  fileName: string;
  status: "preparing" | "ready" | "uploading" | "uploaded" | "failed";
  photo: PreparedPhoto | null;
  /** The «Foto» name typed for this photo; null follows the default given to the list. */
  credit: string | null;
  /** Keep the GPS position in the stored file. Offered only when the photo has one. */
  keepGps: boolean;
  /** 0–1 while uploading. */
  progress: number;
  error: string | null;
  /** What the upload returned, once uploaded (kept, so a retry does not send it again). */
  uploadedId: number | null;
};

export type UploadOne = (draft: PhotoDraft & { photo: PreparedPhoto }, credit: string, onProgress: (fraction: number) => void) => Promise<number>;

export type PhotoDrafts = ReturnType<typeof usePhotoDrafts>;

let counter = 0;

export function usePhotoDrafts({ max, prepare }: { max: number; prepare?: PrepareOptions }) {
  const [drafts, setDrafts] = useState<PhotoDraft[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const current = useRef<PhotoDraft[]>([]);
  current.current = drafts;

  const update = useCallback((key: string, patch: Partial<PhotoDraft>) => {
    setDrafts((list) => list.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }, []);

  /** Adds picked files, up to `max` in all; each is prepared in the background. */
  const add = useCallback(
    (files: FileList | File[]) => {
      const room = max - current.current.length;
      const picked = [...files].slice(0, Math.max(0, room));
      setNotice(files.length > picked.length ? `Høyst ${max} bilder.` : null);
      const added = picked.map((file): PhotoDraft => ({ key: `photo-${++counter}`, fileName: file.name, status: "preparing", photo: null, credit: null, keepGps: false, progress: 0, error: null, uploadedId: null }));
      setDrafts((list) => [...list, ...added]);
      // One at a time: decoding several large photos at once can run a phone out of memory.
      void (async () => {
        for (const [index, file] of picked.entries()) {
          const key = added[index].key;
          try {
            const photo = await preparePhoto(file, prepare);
            if (!current.current.some((draft) => draft.key === key)) disposePhoto(photo);
            else update(key, { status: "ready", photo });
          } catch (error) {
            update(key, { status: "failed", error: error instanceof PhotoError ? error.message : "Kunne ikke åpne bildet." });
          }
        }
      })();
    },
    [max, prepare, update]
  );

  const remove = useCallback((key: string) => {
    disposePhoto(current.current.find((draft) => draft.key === key)?.photo ?? null);
    setDrafts((list) => list.filter((draft) => draft.key !== key));
    setNotice(null);
  }, []);

  const reset = useCallback(() => {
    for (const draft of current.current) disposePhoto(draft.photo);
    setDrafts([]);
    setNotice(null);
  }, []);

  useEffect(() => () => current.current.forEach((draft) => disposePhoto(draft.photo)), []);

  /**
   * Sends every photo not yet sent, in order, and returns their ids in the
   * list's order; null (with the error shown on the photo) when one fails
   * or a photo is not ready. `defaultCredit` fills the «Foto» names left to follow it.
   */
  const uploadAll = useCallback(async (upload: UploadOne, defaultCredit: string): Promise<number[] | null> => {
    const ids: number[] = [];
    for (const draft of current.current) {
      if (draft.uploadedId !== null) {
        ids.push(draft.uploadedId);
        continue;
      }
      if (!draft.photo || draft.status === "preparing" || (draft.status === "failed" && !draft.photo)) return null;
      const credit = (draft.credit ?? defaultCredit).trim();
      if (!credit) {
        update(draft.key, { error: "Skriv hvem som tok bildet." });
        return null;
      }
      update(draft.key, { status: "uploading", progress: 0, error: null });
      try {
        const id = await upload({ ...draft, photo: draft.photo }, credit, (progress) => update(draft.key, { progress }));
        update(draft.key, { status: "uploaded", progress: 1, uploadedId: id });
        ids.push(id);
      } catch (error) {
        update(draft.key, { status: "failed", error: error instanceof Error ? error.message : "Kunne ikke laste opp bildet." });
        return null;
      }
    }
    return ids;
  }, [update]);

  const busy = drafts.some((draft) => draft.status === "preparing" || draft.status === "uploading");

  return { drafts, max, notice, busy, add, remove, update, reset, uploadAll };
}

/** Sends one prepared photo as a form (lib/upload/send.ts) to `url`, which answers `{ photo: { id } }` or `{ error }`. */
export async function sendPhoto(url: string, draft: PhotoDraft & { photo: PreparedPhoto }, credit: string, onProgress: (fraction: number) => void): Promise<number> {
  let result;
  try {
    result = await postForm<{ photo?: { id: number } }>(url, photoForm(draft.photo, credit, draft.keepGps && draft.photo.facts.gps !== null), onProgress);
  } catch {
    throw new Error("Fikk ikke kontakt med serveren. Prøv igjen.");
  }
  if (!result.ok || !result.data?.photo) throw new Error(result.data?.error ?? "Kunne ikke laste opp bildet.");
  return result.data.photo.id;
}
