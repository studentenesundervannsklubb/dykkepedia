"use client";

import { Car, LocateFixed, Loader2 } from "lucide-react";
import { useState } from "react";
import { formatDuration, walkMinutes } from "@/lib/geo";
import { formatNumber } from "@/lib/format";

type State =
  | { status: "idle" }
  | { status: "working" }
  | { status: "done"; minutes: number; km: number; walk: number | null }
  | { status: "error"; message: string };

/**
 * Drive time from the visitor's own position, computed only when asked.
 * The position is rounded to two decimals (about 1 km) in the browser, so the
 * exact position never leaves the device.
 */
export function TravelFromMe({ slug, shore }: { slug: string; shore: boolean }) {
  const [state, setState] = useState<State>({ status: "idle" });

  const run = () => {
    if (!("geolocation" in navigator)) {
      setState({ status: "error", message: "Nettleseren din kan ikke dele posisjon." });
      return;
    }
    setState({ status: "working" });
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude.toFixed(2);
        const lon = position.coords.longitude.toFixed(2);
        try {
          const response = await fetch(`/api/travel?to=${encodeURIComponent(slug)}&lat=${lat}&lon=${lon}`);
          const data = (await response.json()) as { minutes?: number; km?: number; roadDistance?: number; error?: string };
          if (!response.ok || data.minutes === undefined || data.km === undefined) {
            setState({ status: "error", message: data.error ?? "Fant ingen kjørerute." });
            return;
          }
          setState({ status: "done", minutes: data.minutes, km: data.km, walk: walkMinutes(data.roadDistance, shore) });
        } catch {
          setState({ status: "error", message: "Rutetjenesten svarer ikke akkurat nå." });
        }
      },
      () => setState({ status: "error", message: "Fikk ikke tilgang til posisjonen din." }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  };

  if (state.status === "done") {
    return (
      <p className="flex items-start gap-2 text-sm" aria-live="polite">
        <Car className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          <strong className="font-semibold text-ink">{formatDuration(state.minutes)}</strong> med bil fra deg ({formatNumber(state.km, 0)} km)
          {state.walk !== null && state.walk > 1 ? <>, pluss omtrent {state.walk} min gange</> : null}
        </span>
      </p>
    );
  }

  return (
    <div aria-live="polite">
      <button
        type="button"
        onClick={run}
        disabled={state.status === "working"}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
      >
        {state.status === "working" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
        Kjøretid fra min posisjon
      </button>
      {state.status === "error" ? <p className="mt-2 text-xs text-danger-ink">{state.message}</p> : null}
    </div>
  );
}
