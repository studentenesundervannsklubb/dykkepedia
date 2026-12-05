"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";

/** Waits before asking again: by then the stored picture has been read once and comes quickly. */
const RETRY_AFTER_MS = [1500, 4000];

/**
 * next/image for pictures from the archive, asking again when resizing fails.
 *
 * Vercel's resizer gives up (400) when the original takes more than about
 * five seconds to arrive; a large picture read for the first time from the
 * database can take longer, and one over 10 MB is never cached on the way.
 * Asking again a moment later works (docs/picture-facts.md). After the
 * retries, `fallbackToOriginal` shows the original file unresized. Give it a
 * `key` when its picture changes, so a new picture starts afresh.
 */
export function MediaImage({ fallbackToOriginal = false, onError, ...props }: ImageProps & { fallbackToOriginal?: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const src = typeof props.src === "string" ? props.src : "";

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

  const original = fallbackToOriginal && attempt >= RETRY_AFTER_MS.length;
  return (
    <Image
      key={`${src}#${attempt}`}
      {...props}
      alt={props.alt}
      unoptimized={props.unoptimized || original}
      onError={(event) => {
        if (attempt < RETRY_AFTER_MS.length) setFailed(true);
        onError?.(event);
      }}
    />
  );
}
