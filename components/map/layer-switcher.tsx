"use client";

import { Layers } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { BASE_LAYERS, type BaseLayer } from "@/components/map/layers";

export function LayerSwitcher({
  layer,
  onChange,
  depth,
  onDepthChange,
}: {
  layer: BaseLayer;
  onChange: (layer: BaseLayer) => void;
  depth: boolean;
  onDepthChange: (depth: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold shadow-panel"
        aria-expanded={open}
        aria-label={`Kartlag: ${BASE_LAYERS[layer].label}`}
      >
        <Layers className="size-4" aria-hidden />
        <span className="hidden sm:inline">{BASE_LAYERS[layer].label}</span>
      </button>
      {open ? (
        <div className="absolute right-0 mt-1 w-52 overflow-hidden rounded-lg border border-border bg-card py-1 shadow-float" role="menu">
          {(Object.keys(BASE_LAYERS) as BaseLayer[]).map((key) => (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={key === layer}
              onClick={() => {
                onChange(key);
                setOpen(false);
              }}
              className={cn("block w-full px-3 py-2 text-left text-sm hover:bg-muted", key === layer && "font-semibold text-link")}
            >
              {BASE_LAYERS[key].label}
            </button>
          ))}
          <label className="flex cursor-pointer items-start gap-2 border-t border-border px-3 py-2 text-sm hover:bg-muted">
            <input type="checkbox" checked={depth} onChange={(event) => onDepthChange(event.target.checked)} className="mt-0.5 size-4 accent-[oklch(var(--ink))]" />
            <span>
              Sjødybde
              <span className="block text-xs text-muted-foreground">Vises når du zoomer inn. Ikke for navigasjon.</span>
            </span>
          </label>
        </div>
      ) : null}
    </div>
  );
}
