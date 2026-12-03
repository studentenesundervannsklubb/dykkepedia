"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Make an earlier version the newest one again. Nothing is deleted. */
export function RestoreButton({ slug, target, label }: { slug: string; target: number | "import"; label: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "confirm" | "busy" | "error">("idle");
  const [message, setMessage] = useState("");

  const restore = async () => {
    setState("busy");
    const response = await fetch(`/api/pages/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ restore: target }),
    });
    if (response.ok) {
      setState("idle");
      router.refresh();
      return;
    }
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setMessage(data.error ?? "Kunne ikke gjenopprette.");
    setState("error");
  };

  if (state === "confirm" || state === "busy") {
    return (
      <span className="inline-flex items-center gap-2">
        <button type="button" onClick={restore} disabled={state === "busy"} className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          {state === "busy" ? "Gjenoppretter …" : "Ja, gjenopprett"}
        </button>
        <button type="button" onClick={() => setState("idle")} className="h-8 rounded-lg px-2 text-xs font-semibold hover:bg-muted">
          Avbryt
        </button>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={() => setState("confirm")} className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-ink hover:bg-muted">
        {label}
      </button>
      {state === "error" ? (
        <span role="alert" className="text-xs text-danger-ink">
          {message}
        </span>
      ) : null}
    </span>
  );
}
