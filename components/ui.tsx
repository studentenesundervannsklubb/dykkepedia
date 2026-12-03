import { AlertTriangle, Anchor, Ban, BookOpen, Info, Store, Users, Waves, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { CMAS_LEVELS, type CmasLevel } from "@/lib/cmas";
import type { EntryKind, PageKind, Tag } from "@/lib/content/types";
import { KIND_LABEL, TAG_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const KIND_BG: Record<PageKind, string> = {
  dive_site: "bg-kind-site",
  wreck: "bg-kind-wreck",
  club: "bg-kind-club",
  shop: "bg-kind-shop",
  article: "bg-muted-foreground",
};

export const LEVEL_BG: Record<CmasLevel, string> = {
  junior: "bg-level-junior",
  "1": "bg-level-1",
  "2": "bg-level-2",
  "3": "bg-level-3",
  trimix: "bg-level-tech",
  cave: "bg-level-tech",
};

export function KindBadge({ kind, className }: { kind: PageKind; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground", className)}>
      <span className={cn("size-2 shrink-0", KIND_BG[kind], kind === "wreck" ? "rounded-[2px]" : "rounded-full")} aria-hidden />
      {KIND_LABEL[kind]}
    </span>
  );
}

/** The same icons the map markers carry, for places shown without a photo. */
const KIND_ICON: Record<PageKind, LucideIcon> = { dive_site: Waves, wreck: Anchor, club: Users, shop: Store, article: BookOpen };

export function KindIcon({ kind, className }: { kind: PageKind; className?: string }) {
  const Icon = KIND_ICON[kind];
  return <Icon className={cn("size-5 text-muted-foreground", className)} aria-hidden />;
}

export function LevelBadge({ level, size = "md", className }: { level: CmasLevel; size?: "sm" | "md"; className?: string }) {
  const info = CMAS_LEVELS[level];
  return (
    <span
      title={[info.name, info.cmas, info.description].filter(Boolean).join(" · ")}
      className={cn(
        "inline-flex shrink-0 items-center rounded font-bold leading-none text-white",
        size === "sm" ? "h-5 px-1.5 text-[11px]" : "h-6 px-2 text-xs",
        LEVEL_BG[level],
        level === "2" && "text-[oklch(0.25_0.05_60)]",
        className
      )}
    >
      <span className="sr-only">{info.name}</span>
      <span aria-hidden>{info.badge}</span>
    </span>
  );
}

/** Lowest level, plus a hint of the highest when a site spans several. */
export function LevelRange({ levels, size = "md" }: { levels: CmasLevel[]; size?: "sm" | "md" }) {
  if (levels.length === 0) return null;
  const first = levels[0];
  const last = levels[levels.length - 1];
  return (
    <span className="inline-flex items-center gap-1">
      <LevelBadge level={first} size={size} />
      {last !== first ? (
        <>
          <span className="text-xs text-muted-foreground" aria-label="til">
            –
          </span>
          <LevelBadge level={last} size={size} />
        </>
      ) : null}
    </span>
  );
}

const TAG_TONE: Partial<Record<Tag, string>> = {
  diving_banned: "bg-danger-soft text-danger-ink ring-danger/30",
  not_diveable: "bg-danger-soft text-danger-ink ring-danger/30",
  not_found: "bg-warn-soft text-warn-ink ring-warn/40",
  closed: "bg-warn-soft text-warn-ink ring-warn/40",
};

export function TagBadge({ tag, className }: { tag: Tag; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset",
        TAG_TONE[tag] ?? "bg-muted text-foreground ring-border",
        className
      )}
    >
      {TAG_LABEL[tag]}
    </span>
  );
}

export function Pill({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex h-6 items-center rounded-full bg-muted px-2.5 text-xs font-semibold text-muted-foreground", className)} {...props} />;
}

export function Surface({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-border bg-card shadow-panel", className)} {...props} />;
}

type CalloutTone = "info" | "warn" | "danger";

export function Callout({ tone = "info", title, children, className }: { tone?: CalloutTone; title?: string; children?: ReactNode; className?: string }) {
  const Icon = tone === "danger" ? Ban : tone === "warn" ? AlertTriangle : Info;
  return (
    <div
      role="note"
      className={cn(
        "flex gap-3 rounded-xl border px-4 py-3 text-sm leading-6",
        tone === "danger" && "border-danger/30 bg-danger-soft text-danger-ink",
        tone === "warn" && "border-warn/40 bg-warn-soft text-warn-ink",
        tone === "info" && "border-border bg-muted text-foreground",
        className
      )}
    >
      <Icon className="mt-1 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="[&_a]:font-semibold [&_a]:text-current [&_a]:underline">{children}</div> : null}
      </div>
    </div>
  );
}

export function Chip({
  active,
  className,
  color,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean; color?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors",
        active ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:border-foreground/30",
        className
      )}
      {...props}
    >
      {color ? <span className={cn("size-2 rounded-full", color)} aria-hidden /> : null}
      {props.children}
    </button>
  );
}

export function Button({ className, variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
        variant === "outline" && "border border-border bg-card text-foreground hover:bg-muted",
        variant === "ghost" && "text-foreground hover:bg-muted",
        className
      )}
      {...props}
    />
  );
}

export function kindDotClass(kind: EntryKind) {
  return KIND_BG[kind];
}
