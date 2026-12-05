"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PictureFactsResponse } from "@/app/api/bilde/route";
import { MediaImage } from "@/components/media-image";
import { InlineContent } from "@/components/wiki-content";
import { inlineText } from "@/lib/doc/model";
import { formatDate, formatLocalDateTime } from "@/lib/format";
import { SITE_LICENCE } from "@/lib/licence";

type Item = { src: string; width: number; height: number; alt: string; caption: string; thumb: string; unoptimized: boolean };

/** The stored path of a picture served from /media ("images/a/a2/Kongstind.jpg"), or null. */
function mediaPath(src: string): string | null {
  if (!src.startsWith("/media/images/")) return null;
  try {
    return src.slice("/media/".length).split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}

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
  const [facts, setFacts] = useState<{ src: string; facts: PictureFactsResponse | null } | null>(null);
  const factsCache = useRef(new Map<string, Promise<PictureFactsResponse | null>>());
  const pathname = usePathname();

  /** A picture's facts, asked for once per picture and kept while the page is open. */
  const loadFacts = useCallback((src: string) => {
    const path = mediaPath(src);
    if (!path) return Promise.resolve(null);
    let pending = factsCache.current.get(path);
    if (!pending) {
      pending = fetch(`/api/bilde?sti=${encodeURIComponent(path)}`)
        .then((response) => (response.ok ? (response.json() as Promise<PictureFactsResponse>) : null))
        .catch(() => {
          factsCache.current.delete(path);
          return null;
        });
      factsCache.current.set(path, pending);
    }
    return pending;
  }, []);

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

  // A link followed from the overlay (an uploader, a page) leaves it behind.
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  const item = items[index];
  const itemSrc = item?.src;

  useEffect(() => {
    if (!itemSrc) return;
    let current = true;
    void loadFacts(itemSrc).then((value) => {
      if (current) setFacts({ src: itemSrc, facts: value });
    });
    // The neighbours too, so stepping through shows their facts at once.
    if (items.length > 1) {
      void loadFacts(items[(index + 1) % items.length].src);
      void loadFacts(items[(index - 1 + items.length) % items.length].src);
    }
    return () => {
      current = false;
    };
  }, [itemSrc, index, items, loadFacts]);

  const shownFacts = facts && facts.src === itemSrc ? facts.facts : null;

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
        // So does following a link in this tab, also one to the page already open (an uploader's own profile).
        const link = (event.target as Element).closest?.("a[href]");
        if (link && link.getAttribute("target") !== "_blank" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) close();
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
            <MediaImage
              key={item.src}
              src={item.src}
              alt={item.alt}
              fill
              sizes="100vw"
              unoptimized={item.unoptimized}
              data-backdrop
              fallbackToOriginal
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
          <div className="mx-auto w-full max-w-3xl px-4 pb-3 pt-2 text-center">
            {item.caption ? <p className="text-sm leading-6 text-white/85">{item.caption}</p> : null}
            <PictureFacts facts={shownFacts} caption={item.caption} />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

const factLink = "underline underline-offset-2 hover:text-white";

const plain = (value: string) => value.replace(/\s+/g, " ").trim().toLocaleLowerCase("nb-NO");

/**
 * The picture's facts under its caption, small: its description as written
 * (left out when it only repeats the caption), when it was taken or uploaded
 * and by whom, and the licence. The uploader is never called the
 * photographer; they may not be.
 */
function PictureFacts({ facts, caption }: { facts: PictureFactsResponse | null; caption: string }) {
  const description = facts?.description?.filter((block) => block.type === "paragraph") ?? [];
  const repeatsCaption = description.length === 1 && plain(inlineText(description[0].content)) === plain(caption);
  const taken = formatLocalDateTime(facts?.taken);
  const uploaded = formatDate(facts?.uploaded);
  const uploader = facts?.uploader ? (
    <Link href={`/wiki/${encodeURIComponent(facts.uploader.slug)}`} className={`text-white/90 ${factLink}`}>
      {facts.uploader.name}
    </Link>
  ) : null;
  return (
    <div className="mt-1 space-y-1 text-xs leading-5 text-white/65">
      {description.length > 0 && !repeatsCaption ? (
        <div className="scroll-y max-h-[3.75rem] text-white/80 [&_a]:underline [&_a]:underline-offset-2" tabIndex={0}>
          {description.map((block, index) =>
            block.type === "paragraph" ? (
              <p key={index}>
                <InlineContent nodes={block.content} />
              </p>
            ) : null
          )}
        </div>
      ) : null}
      {taken || uploaded || uploader ? (
        <p>
          {taken ? (
            <>
              Tatt {taken}
              {uploader ? <> · Lastet opp av {uploader}</> : null}
            </>
          ) : (
            <>
              Lastet opp{uploaded ? ` ${uploaded}` : ""}
              {uploader ? <> av {uploader}</> : null}
            </>
          )}
        </p>
      ) : null}
      <p>
        <a href={SITE_LICENCE.url} className={factLink}>
          {SITE_LICENCE.short}
        </a>
        , med mindre annet er angitt
        {facts?.permission ? (
          <>
            {" · "}
            <Link href="/wiki/Dykkepedia:Tillatelser" className={factLink}>
              Brukt med tillatelse fra {facts.permission}
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}
