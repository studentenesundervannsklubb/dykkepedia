"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type Series = {
  key: string;
  label: string;
  color: string;
  points: Array<{ t: number; v: number | null }>;
};

export type Annotation = { t: number; v: number; label: string; placement: "above" | "below" | "right" };

type Props = {
  series: Series[];
  height?: number;
  unit: string;
  /** Accessible summary of what the chart shows. */
  summary: string;
  xTicks: Array<{ t: number; label: string }>;
  formatTime: (t: number) => string;
  formatValue: (v: number) => string;
  now?: number;
  annotations?: Annotation[];
};

const MARGIN = { top: 24, right: 12, bottom: 26, left: 40 };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || 1;
  const rough = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((candidate) => span / candidate <= count + 0.5) ?? magnitude * 10;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= max + step * 0.001; value += step) ticks.push(Math.round(value * 1000) / 1000);
  return ticks;
}

export function LineChart({ series, height = 180, unit, summary, xTicks, formatTime, formatValue, now, annotations = [] }: Props) {
  const [containerRef, width] = useWidth<HTMLDivElement>();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const times = useMemo(() => [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort((a, b) => a - b), [series]);
  const valuesAt = useMemo(() => series.map((s) => new Map(s.points.map((p) => [p.t, p.v]))), [series]);

  const values = series.flatMap((s) => s.points.map((p) => p.v)).filter((v): v is number => v !== null);
  if (times.length < 2 || values.length === 0) return null;

  const minT = times[0];
  const maxT = times[times.length - 1];
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = (rawMax - rawMin || 1) * 0.12;
  const yTicks = niceTicks(rawMin - pad, rawMax + pad);
  const minV = yTicks[0];
  const maxV = yTicks[yTicks.length - 1];

  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const x = (t: number) => MARGIN.left + ((t - minT) / (maxT - minT)) * plotWidth;
  const y = (v: number) => MARGIN.top + (1 - (v - minV) / (maxV - minV || 1)) * plotHeight;

  const path = (points: Series["points"]) => {
    let d = "";
    let pen = false;
    for (const point of points) {
      if (point.v === null) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${x(point.t).toFixed(1)},${y(point.v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  const nearestIndex = (clientX: number, rect: DOMRect) => {
    const t = minT + ((clientX - rect.left - MARGIN.left) / plotWidth) * (maxT - minT);
    let best = 0;
    for (let i = 1; i < times.length; i += 1) if (Math.abs(times[i] - t) < Math.abs(times[best] - t)) best = i;
    return best;
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => setHoverIndex(nearestIndex(event.clientX, event.currentTarget.getBoundingClientRect()));
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const start = hoverIndex ?? (now ? times.findIndex((t) => t >= now) : 0);
    setHoverIndex(Math.min(times.length - 1, Math.max(0, start + (event.key === "ArrowRight" ? 1 : -1))));
  };

  const hoverT = hoverIndex !== null ? times[hoverIndex] : null;
  const tooltipLeft = hoverT !== null ? Math.min(Math.max(x(hoverT) - 80, 0), Math.max(0, width - 160)) : 0;

  return (
    <div ref={containerRef} className="relative w-full select-none">
      {series.length > 1 ? (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
          {series.map((s) => (
            <li key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={summary}
          tabIndex={0}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHoverIndex(null)}
          onBlur={() => setHoverIndex(null)}
          onKeyDown={onKeyDown}
          className="block touch-pan-y overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {yTicks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="oklch(var(--border))" strokeWidth={1} />
              <text x={MARGIN.left - 6} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular">
                {formatValue(tick)}
              </text>
            </g>
          ))}
          <text x={MARGIN.left - 6} y={10} textAnchor="end" className="fill-muted-foreground text-[10px]">
            {unit}
          </text>
          {xTicks
            .filter((tick) => tick.t >= minT && tick.t <= maxT)
            .map((tick) => (
              <g key={tick.t}>
                <line x1={x(tick.t)} x2={x(tick.t)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke="oklch(var(--border) / 0.6)" strokeWidth={1} />
                <text x={x(tick.t)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                  {tick.label}
                </text>
              </g>
            ))}
          {now !== undefined && now >= minT && now <= maxT ? (
            <g>
              <line x1={x(now)} x2={x(now)} y1={MARGIN.top - 16} y2={height - MARGIN.bottom} stroke="oklch(var(--ink))" strokeWidth={1} />
              {/* Left of the line: annotated points are all in the future, to its right. */}
              <text x={x(now) - 4} y={MARGIN.top - 8} textAnchor="end" className="fill-ink text-[10px] font-semibold">
                nå
              </text>
            </g>
          ) : null}
          {series.map((s) => (
            <path key={s.key} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {annotations.map((annotation) => (
            <g key={`${annotation.t}-${annotation.label}`}>
              <circle cx={x(annotation.t)} cy={y(annotation.v)} r={4} fill={series[0].color} stroke="white" strokeWidth={2} />
              <text
                x={x(annotation.t) + (annotation.placement === "right" ? 8 : 0)}
                y={y(annotation.v) + (annotation.placement === "above" ? -9 : annotation.placement === "below" ? 16 : 3.5)}
                textAnchor={annotation.placement === "right" ? "start" : "middle"}
                className="fill-foreground text-[10px] font-semibold tabular"
              >
                {annotation.label}
              </text>
            </g>
          ))}
          {hoverT !== null ? (
            <g pointerEvents="none">
              <line x1={x(hoverT)} x2={x(hoverT)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke="oklch(var(--foreground) / 0.5)" strokeWidth={1} />
              {series.map((s, index) => {
                const value = valuesAt[index].get(hoverT);
                return value === null || value === undefined ? null : <circle key={s.key} cx={x(hoverT)} cy={y(value)} r={4} fill={s.color} stroke="white" strokeWidth={2} />;
              })}
            </g>
          ) : null}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {hoverT !== null ? (
        <div className="pointer-events-none absolute z-10 w-40 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-float" style={{ left: tooltipLeft, top: series.length > 1 ? 28 : 4 }} role="status">
          <p className="mb-1 text-muted-foreground">{formatTime(hoverT)}</p>
          {series.map((s, index) => {
            const value = valuesAt[index].get(hoverT);
            if (value === null || value === undefined) return null;
            return (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="font-semibold text-ink tabular">
                  {formatValue(value)} {unit}
                </span>
                <span className="truncate text-muted-foreground">{s.label}</span>
              </p>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
