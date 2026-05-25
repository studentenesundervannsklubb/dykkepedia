import Link from "next/link";
import { AnchorHTMLAttributes, ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Button({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-125 active:brightness-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

type GhostLinkVariant = "light" | "ghost";

interface GhostLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  variant?: GhostLinkVariant;
}

export function GhostLink({ className, variant = "light", ...props }: GhostLinkProps) {
  return (
    <Link
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold transition",
        variant === "light" && "border border-border bg-white/80 text-foreground shadow-sm hover:bg-white",
        variant === "ghost" && "text-primary-foreground/75 hover:bg-white/10 hover:text-primary-foreground",
        className
      )}
      {...props}
    />
  );
}

export function Surface({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-border bg-card text-card-foreground shadow-panel", className)} {...props} />;
}

export function Pill({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground", className)} {...props} />;
}
