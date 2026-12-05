"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";
import { displaySrc } from "@/lib/media-url";

/** Waits before asking again: by then the stored picture has been read once and comes quickly. */
const RETRY_AFTER_MS = [1500, 4000];

/**
 * next/image for pictures from the archive. Give it the picture's /media
 * address; it shows the picture's display copy when it has one (a ~2560 px
 * JPEG, lib/media-url.ts `displaySrc`), so the resizer never has to fetch a
 * large original. Links around it keep the original.
 *
 * Vercel's resizer gives up (400) when the stored file takes more than about
 * five seconds to arrive, which a large original read for the first time from
 * the database can; asking again a moment later works (docs/picture-facts.md),
 * so it asks again. After the retries, `fallbackToFile` shows the stored file
 * (the display copy, if any) unresized. Give it a `key` when its picture
 * changes, so a new picture starts afresh.
 */
export function MediaImage({ fallbackToFile = false, onError, ...props }: ImageProps & { fallbackToFile?: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const src = typeof props.src === "string" ? displaySrc(props.src) : props.src;

  useEffect(() => {
    if (!failed) return;
    const wait = RETRY_AFTER_MS[attempt];
    if (wait === undefined) return;
    const timer = window.setTimeout(() => {
      setFailed(false);
      setAttempt((current) => current + 1);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [failed, attempt]);

  const unresized = fallbackToFile && attempt >= RETRY_AFTER_MS.length;
  return (
    <Image
      key={`${typeof src === "string" ? src : ""}#${attempt}`}
      {...props}
      src={src}
      alt={props.alt}
      unoptimized={props.unoptimized || unresized}
      onError={(event) => {
        if (attempt < RETRY_AFTER_MS.length) setFailed(true);
        onError?.(event);
      }}
    />
  );
}
