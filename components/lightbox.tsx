"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

type Item = { src: string; width: number; height: number; alt: string; caption: string; thumb: string; unoptimized: boolean };

/**
 * Pictures in a page, in reading order: links marked `data-lightbox` around
 * an image, within the same `data-lightbox-group` as the one clicked (or
 * outside any group). `data-caption` overrides the figure's caption;
 * `data-unoptimized` shows the file as it is, without the image resizer.
 */
function collect(root: ParentNode, group: Element | null): Array<{ link: HTMLAnchorElement; item: Item }> {
  return [...root.querySelectorAll<HTMLAnchorElement>("a[data-lightbox]")]
    .filter((link) => link.closest("[data-lightbox-group]") === group)
    .map((link) => {
      const img = link.querySelector("img");
      return {
        link,
        item: {
          src: link.getAttribute("href") ?? "",
          width: Number(link.dataset.width) || 0,
          height: Number(link.dataset.height) || 0,
          alt: img?.alt ?? "",
          caption: link.dataset.caption ?? link.closest("figure")?.querySelector("figcaption")?.textContent?.trim() ?? "",
          thumb: img?.currentSrc ?? "",
          unoptimized: link.dataset.unoptimized !== undefined,
        },
      };
    });
}

/**
 * Opens a page's pictures enlarged over the page instead of as the bare file.
 * Mounted once; it listens for clicks on picture links, so the pages
 * themselves stay server-rendered and the links still work without script,
 * and in a new tab (ctrl/cmd-click, middle click).
 */
export function Lightbox() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const touchX = useRef<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const go = useCallback(
    (step: number) => {
      if (items.length < 2) return;
      setLoaded(false);
      setIndex((current) => (current + step + items.length) % items.length);
    },
    [items.length]
  );

  const close = useCallback(() => dialog.current?.close(), []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[data-lightbox]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const all = collect(link.closest("main") ?? document, link.closest("[data-lightbox-group]"));
      const at = all.findIndex((entry) => entry.link === link);
      if (at < 0) return;
      event.preventDefault();
      opener.current = link;
      setItems(all.map((entry) => entry.item));
      setIndex(at);
      setLoaded(false);
      dialog.current?.showModal();
      document.documentElement.style.overflow = "hidden";
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const onClose = () => {
      document.documentElement.style.overflow = "";
      opener.current?.focus();
    };
    element.addEventListener("close", onClose);
    return () => element.removeEventListener("close", onClose);
  }, []);

  const item = items[index];

  return (
    <dialog
      ref={dialog}
      aria-label={item?.alt || item?.caption || "Bilde"}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white backdrop:bg-black/60"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
      }}
      onClick={(event) => {
        // A click beside the picture closes, as on the backdrop.
        if (event.target === event.currentTarget || (event.target as HTMLElement).dataset.backdrop !== undefined) close();
      }}
      onTouchStart={(event) => {
        touchX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchX.current;
        const end = event.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < 50) return;
        go(end < start ? 1 : -1);
      }}
    >
      {item ? (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="tabular-nums text-white/70">{items.length > 1 ? `${index + 1} av ${items.length}` : ""}</span>
            <div className="flex items-center gap-1">
              <a href={item.src} target="_blank" rel="noopener" className="rounded-md px-2.5 py-1.5 text-white/80 no-underline hover:bg-white/10 hover:text-white">
                Vis originalfilen
              </a>
              <button type="button" onClick={close} aria-label="Lukk" className="grid size-10 place-items-center rounded-full hover:bg-white/10" autoFocus>
                <X className="size-6" aria-hidden />
              </button>
            </div>
          </div>
          <div data-backdrop className="relative min-h-0 flex-1">
            {item.thumb ? (
              // The thumbnail already on the page, shown at once while the large picture loads.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.thumb} alt="" aria-hidden data-backdrop className={`absolute inset-0 m-auto size-full object-contain blur-sm transition-opacity ${loaded ? "opacity-0" : "opacity-100"}`} />
            ) : null}
            <Image
              key={item.src}
              src={item.src}
              alt={item.alt}
              fill
              sizes="100vw"
              unoptimized={item.unoptimized}
              data-backdrop
              onLoad={() => setLoaded(true)}
              className={`object-contain transition-opacity duration-200 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
            {items.length > 1 ? (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Forrige bilde" className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 hover:bg-black/70">
                  <ChevronLeft className="size-7" aria-hidden />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Neste bilde" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 hover:bg-black/70">
                  <ChevronRight className="size-7" aria-hidden />
                </button>
              </>
            ) : null}
          </div>
          <p className="min-h-10 px-4 py-3 text-center text-sm leading-6 text-white/85">{item.caption}</p>
        </div>
      ) : null}
    </dialog>
  );
}
