/**
 * Sending a prepared photo, with progress (fetch cannot report upload
 * progress, XMLHttpRequest can). Browser only.
 */
import { largeJpeg, type PreparedPhoto } from "@/lib/upload/prepare";

export type SendResult<T> = { ok: boolean; status: number; data: (T & { error?: string }) | null };

/** POSTs a form; `onProgress` gets 0–1 as the body goes out. Resolves for any HTTP answer, rejects only when the network fails. */
export function postForm<T>(url: string, form: FormData, onProgress?: (fraction: number) => void): Promise<SendResult<T>> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    request.onload = () => resolve({ ok: request.status >= 200 && request.status < 300, status: request.status, data: request.response ?? null });
    request.onerror = () => reject(new Error("Nettverksfeil"));
    request.send(form);
  });
}

/**
 * The form fields a photo upload sends: `large` (JPEG with EXIF, GPS only
 * when kept), `small` (JPEG without metadata), `credit` (the «Foto» name),
 * `keepGps` ("1" or "0") and the empty honeypot `website`.
 */
export function photoForm(photo: PreparedPhoto, credit: string, keepGps: boolean): FormData {
  const form = new FormData();
  form.set("large", largeJpeg(photo, keepGps), "stor.jpg");
  form.set("small", photo.small, "liten.jpg");
  form.set("credit", credit);
  form.set("keepGps", keepGps ? "1" : "0");
  form.set("website", "");
  return form;
}
