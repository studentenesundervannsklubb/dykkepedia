"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { FeedbackForm } from "@/components/community/feedback-form";
import { besideAnchor } from "@/lib/anchor-position";

const OPEN = "dykkepedia:feedback";
type OpenRequest = { anchor: HTMLElement; page: string | null };

/**
 * For the «Gi tilbakemelding» links (`components/feedback-link.tsx`): opens the
 * form in the popover instead of going to `/tilbakemelding`. A click with
 * another button or a modifier key, or one no popover answers (a browser
 * without popovers), follows the link as before.
 */
export function openFeedback(event: MouseEvent<HTMLAnchorElement>, page: string | null) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const request = new CustomEvent<OpenRequest>(OPEN, { cancelable: true, detail: { anchor: event.currentTarget, page } });
  if (!window.dispatchEvent(request)) event.preventDefault();
}

const never = () => () => {};
const popoverSupported = () => typeof HTMLElement.prototype.showPopover === "function";

/**
 * The «Gi tilbakemelding» form in a popover beside the link that opened it,
 * so the reader stays on the page (owner, 2026-12-05). On phones it is a
 * panel from the bottom. Mounted once in the layout; the links keep their
 * href, so without script, or in a new tab, they go to `/tilbakemelding`.
 * Escape, a click outside and «Lukk» close it; focus goes into the form and
 * back to the link. A click outside only closes it, as with the map's own
 * card and menu: it doesn't also start «Legg til» on the map or follow a
 * link. The form is the page's: what has been written is kept when the
 * popover closes, until it is sent.
 */
export function FeedbackPopover({ maxLength }: { maxLength: number }) {
  // Rendered only where popovers work, so older browsers never show it open in the page.
  const supported = useSyncExternalStore(never, popoverSupported, () => false);
  const popover = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const sent = useRef(false);
  const [page, setPage] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const pathname = usePathname();

  const close = useCallback(() => {
    if (popover.current?.matches(":popover-open")) popover.current.hidePopover();
  }, []);

  useEffect(() => {
    const element = popover.current;
    if (!element) return;
    const wide = window.matchMedia("(min-width: 640px)");

    const place = () => {
      const anchor = opener.current;
      // Phones get the panel from the bottom (its classes); the rest sit beside the link.
      if (!anchor || !wide.matches) return element.removeAttribute("style");
      const height = element.scrollHeight + element.offsetHeight - element.clientHeight;
      const spot = besideAnchor(anchor.getBoundingClientRect(), { width: element.offsetWidth, height }, { width: document.documentElement.clientWidth, height: window.innerHeight });
      element.style.left = `${spot.left}px`;
      element.style.top = spot.top === undefined ? "auto" : `${spot.top}px`;
      element.style.bottom = spot.bottom === undefined ? "auto" : `${spot.bottom}px`;
      element.style.maxHeight = `${spot.maxHeight}px`;
    };

    // A press outside closes the popover (light dismiss) before its click, which is then dropped: it only closes,
    // also on the link that opened it, which would otherwise open it again. A drag that ends much later keeps its click.
    let pressedOutside = -Infinity;
    const onPress = (event: PointerEvent) => {
      const outside = event.button === 0 && element.matches(":popover-open") && !element.contains(event.target as Node | null);
      pressedOutside = outside ? event.timeStamp : -Infinity;
    };
    const onClick = (event: globalThis.MouseEvent) => {
      if (event.timeStamp - pressedOutside > 1000) return;
      pressedOutside = -Infinity;
      event.preventDefault();
      event.stopPropagation();
    };

    const onOpen = (event: Event) => {
      const { anchor, page: from } = (event as CustomEvent<OpenRequest>).detail;
      event.preventDefault();
      // From the keyboard, the link that opened it closes it again.
      if (element.matches(":popover-open") && opener.current === anchor) return close();
      opener.current = anchor;
      setPage(from);
      if (!element.matches(":popover-open")) {
        element.showPopover();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, { capture: true, passive: true });
      }
      place();
      element.querySelector("textarea")?.focus();
    };

    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "closed") return;
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, { capture: true });
      // Back to the link, unless the click that closed it put focus somewhere else. Where the reader has scrolled to stays.
      const active = document.activeElement;
      if (!active || active === document.body || element.contains(active)) opener.current?.focus({ preventScroll: true });
      if (sent.current) {
        sent.current = false;
        setRound((value) => value + 1);
      }
    };

    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener(OPEN, onOpen);
    element.addEventListener("toggle", onToggle);
    return () => {
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener(OPEN, onOpen);
      element.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, { capture: true });
    };
  }, [supported, close]);

  // Leaving the page leaves the popover behind.
  useEffect(() => close(), [pathname, close]);

  if (!supported) return null;
  return (
    <div
      ref={popover}
      popover="auto"
      role="dialog"
      aria-label="Gi tilbakemelding"
      className="m-0 w-[26rem] max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-5 text-foreground shadow-float sm:inset-auto max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[85dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:backdrop:bg-black/40"
    >
      <button type="button" onClick={close} aria-label="Lukk" className="absolute right-3 top-3 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-ink">
        <X className="size-5" aria-hidden />
      </button>
      <FeedbackForm key={round} page={page} maxLength={maxLength} onClose={close} onSent={() => (sent.current = true)} />
    </div>
  );
}
