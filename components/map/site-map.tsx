"use client";

import dynamic from "next/dynamic";
import { Hand, Maximize2, Pencil, Trash2, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { formatLength, lineLength } from "@/lib/drawing";
import { cn } from "@/lib/utils";
import type { MapPoint } from "@/components/map/gl";
import type { BaseLayer } from "@/components/map/layers";
import { LayerSwitcher } from "@/components/map/layer-switcher";
import type { PlanLine } from "@/components/map/site-map-canvas";

const SiteMapCanvas = dynamic(() => import("@/components/map/site-map-canvas").then((mod) => mod.SiteMapCanvas), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Laster kart …</div>,
});

const COLORS = [
  { value: "#e0692b", label: "Oransje" },
  { value: "#7b3fe4", label: "Lilla" },
  { value: "#06183d", label: "Mørkeblå" },
];

/* Plans live only in this browser, one list of lines per page. */
const planKey = (slug: string) => `dykkepedia.plan.${slug}`;
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; lines: PlanLine[] }>();

function readPlan(slug: string): PlanLine[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(planKey(slug));
  } catch {
    raw = null;
  }
  const cached = cache.get(slug);
  if (cached && cached.raw === raw) return cached.lines;
  let lines: PlanLine[] = [];
  try {
    const parsed = JSON.parse(raw ?? "[]") as PlanLine[];
    if (Array.isArray(parsed)) lines = parsed.filter((line) => Array.isArray(line.coordinates) && line.coordinates.length > 1);
  } catch {
    lines = [];
  }
  cache.set(slug, { raw, lines });
  return lines;
}

function writePlan(slug: string, lines: PlanLine[]) {
  try {
    if (lines.length === 0) localStorage.removeItem(planKey(slug));
    else localStorage.setItem(planKey(slug), JSON.stringify(lines));
  } catch {
    // storage full or unavailable: the plan lasts until the page closes
  }
  listeners.forEach((listener) => listener());
}

const NO_LINES: PlanLine[] = [];

function usePlan(slug: string) {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => event.key === planKey(slug) && listener();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }, [slug]);
  return useSyncExternalStore(subscribe, () => readPlan(slug), () => NO_LINES);
}

/**
 * The map beside a place. It can grow to fill the screen, and in planning
 * mode the visitor can sketch routes on it with a finger or the mouse.
 */
export function SiteMap({ point, nearby }: { point: MapPoint; nearby: MapPoint[] }) {
  const [view, setView] = useState<"inline" | "large">("inline");
  const [tool, setTool] = useState<"pan" | "draw">("pan");
  const [color, setColor] = useState(COLORS[0].value);
  const [layer, setLayer] = useState<BaseLayer>("enkel");
  const [depth, setDepth] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const lines = usePlan(point.slug);
  const expanded = view === "large";
  const total = lines.reduce((sum, line) => sum + lineLength(line.coordinates), 0);

  const open = (drawing: boolean) => {
    setView("large");
    setTool(drawing ? "draw" : "pan");
  };
  const close = useCallback(() => {
    setView("inline");
    setTool("pan");
    setConfirmClear(false);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded, close]);

  return (
    <div
      className={cn(expanded ? "fixed inset-0 z-[1200] flex flex-col bg-background" : "relative")}
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? `Kart over ${point.title}` : undefined}
    >
      {expanded ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-3 py-2 sm:px-4">
          <button type="button" onClick={close} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-muted" aria-label="Lukk kartet">
            <X className="size-5" aria-hidden />
            <span className="hidden sm:inline">Lukk</span>
          </button>
          <p className="min-w-0 flex-1 truncate font-display text-base font-bold text-ink">{point.title}</p>
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Verktøy">
            <ToolButton active={tool === "pan"} onClick={() => setTool("pan")} icon={Hand} label="Flytt" />
            <ToolButton active={tool === "draw"} onClick={() => setTool("draw")} icon={Pencil} label="Tegn" />
          </div>
          {tool === "draw" ? (
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Farge">
              {COLORS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={color === option.value}
                  aria-label={option.label}
                  onClick={() => setColor(option.value)}
                  className={cn("size-7 rounded-full border-2 border-white shadow-[0_0_0_1px_oklch(var(--border))]", color === option.value && "shadow-[0_0_0_2px_oklch(var(--ink))]")}
                  style={{ backgroundColor: option.value }}
                />
              ))}
            </div>
          ) : null}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => writePlan(point.slug, lines.slice(0, -1))}
              disabled={lines.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
            >
              <Undo2 className="size-4" aria-hidden />
              Angre
            </button>
            {confirmClear ? (
              <button
                type="button"
                onClick={() => {
                  writePlan(point.slug, []);
                  setConfirmClear(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-danger px-2.5 text-sm font-semibold text-white"
              >
                Slett {lines.length} {lines.length === 1 ? "linje" : "linjer"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={lines.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              >
                <Trash2 className="size-4" aria-hidden />
                Slett alt
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div className={cn("relative", expanded ? "min-h-0 flex-1" : "aspect-[4/3] overflow-hidden rounded-xl border border-border bg-muted")}>
        <SiteMapCanvas
          point={point}
          nearby={nearby}
          expanded={expanded}
          drawing={expanded && tool === "draw"}
          color={color}
          lines={lines}
          onAddLine={(line) => writePlan(point.slug, [...lines, line])}
          layer={layer}
          depth={depth}
        />
        {expanded ? (
          <>
            <div className="absolute right-3 top-3 z-10">
              <LayerSwitcher layer={layer} onChange={setLayer} depth={depth} onDepthChange={setDepth} />
            </div>
            <p className="pointer-events-none absolute left-3 top-3 z-10 max-w-[16rem] rounded-lg bg-card/95 px-3 py-2 text-xs leading-5 text-muted-foreground shadow-panel">
              {lines.length > 0 ? (
                <>
                  <strong className="font-semibold text-ink tabular">
                    {lines.length} {lines.length === 1 ? "linje" : "linjer"}, {formatLength(total)}
                  </strong>
                  <br />
                </>
              ) : null}
              {tool === "draw" ? "Dra for å tegne. " : null}Tegningen lagres bare i denne nettleseren.
            </p>
          </>
        ) : (
          <div className="absolute right-2 top-2 z-10 flex gap-1.5">
            <button
              type="button"
              onClick={() => open(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-card px-2.5 text-xs font-semibold text-ink shadow-panel hover:bg-muted"
            >
              <Pencil className="size-3.5" aria-hidden />
              Planlegg{lines.length > 0 ? ` (${lines.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => open(false)}
              className="grid size-8 place-items-center rounded-lg bg-card text-ink shadow-panel hover:bg-muted"
              aria-label="Stort kart"
              title="Stort kart"
            >
              <Maximize2 className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ToolButton({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: typeof Hand; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold", active ? "bg-card text-ink shadow-sm" : "text-muted-foreground hover:text-ink")}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </button>
  );
}
