"use client";

import { MessageSquare } from "lucide-react";
import Link from "@/components/hover-prefetch-link";
import { usePathname } from "next/navigation";
import { openFeedback } from "@/components/feedback-popover";

/**
 * «Gi tilbakemelding», carrying the page it was clicked on (`?fra=`). Opens the
 * form in a popover (`components/feedback-popover.tsx`); rendered on the server
 * too, so without script it goes to the form's page. On that page it is a plain link.
 */
export function FeedbackLink() {
  const pathname = usePathname();
  const page = pathname && pathname !== "/tilbakemelding" && pathname !== "/_not-found" ? pathname : null;
  const from = page ? `?fra=${encodeURIComponent(page)}` : "";
  return (
    <Link
      href={`/tilbakemelding${from}`}
      data-feedback
      onClick={pathname === "/tilbakemelding" ? undefined : (event) => openFeedback(event, page)}
      className="inline-flex items-center gap-2 font-semibold text-ink underline"
    >
      <MessageSquare className="size-4" aria-hidden />
      Gi tilbakemelding
    </Link>
  );
}

/** Pages where a floating button would be in the way: the form itself, moderation, and the editors with their save controls. */
function hideFloating(pathname: string) {
  return pathname === "/tilbakemelding" || pathname.startsWith("/moderering") || pathname === "/ny" || pathname.endsWith("/rediger");
}

/**
 * «Tilbakemelding» floating at the bottom right of every page, so it is easy
 * to find (owner, 2026-12-05). On the map it sits left of the zoom buttons.
 * Phones get the icon alone; the name is its accessible label. On phones it
 * steps aside while a place card is open on the map, which spans the bottom.
 * Opens the form in a popover, as the footer link does. Off the map it keeps
 * clear of the page's scrollbar, which classic scrollbars put inside the window
 * (`--scrollbar-w`, app/layout.tsx).
 */
export function FeedbackButton() {
  const pathname = usePathname() ?? "/";
  if (hideFloating(pathname)) return null;
  const onMap = pathname === "/";
  return (
    <Link
      href={`/tilbakemelding?fra=${encodeURIComponent(pathname)}`}
      data-feedback
      onClick={(event) => openFeedback(event, pathname)}
      aria-label="Gi tilbakemelding"
      title="Gi tilbakemelding"
      className={`fixed z-[900] inline-flex items-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground no-underline shadow-lg ring-1 ring-white/15 transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        onMap ? "bottom-2.5 right-14 size-10 justify-center max-sm:[body:has([data-place-card])_&]:hidden sm:size-auto sm:px-4 sm:py-2.5" : "bottom-4 right-[calc(1rem+var(--scrollbar-w,0px))] size-11 justify-center sm:size-auto sm:px-4 sm:py-2.5"
      }`}
    >
      <MessageSquare className="size-[18px] shrink-0" aria-hidden />
      <span className="hidden sm:inline">Tilbakemelding</span>
    </Link>
  );
}
