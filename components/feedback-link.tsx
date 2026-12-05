"use client";

import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** «Gi tilbakemelding», carrying the page it was clicked on (`?fra=`). Rendered on the server too, so it works without script. */
export function FeedbackLink() {
  const pathname = usePathname();
  const from = pathname && pathname !== "/tilbakemelding" && pathname !== "/_not-found" ? `?fra=${encodeURIComponent(pathname)}` : "";
  return (
    <Link href={`/tilbakemelding${from}`} className="inline-flex items-center gap-2 font-semibold text-ink underline">
      <MessageSquare className="size-4" aria-hidden />
      Gi tilbakemelding
    </Link>
  );
}
