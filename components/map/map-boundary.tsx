"use client";

import { Component, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = { children: ReactNode; className?: string; note?: ReactNode; onFail?: () => void };

/**
 * A map that cannot start (no WebGL2, or the graphics card refuses) throws
 * while it is created. This keeps that from taking the whole page down: the
 * map's place shows a short note and the rest of the page works.
 */
export class MapBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail?.();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="note" className={cn("grid h-full place-items-center px-6 text-center text-sm text-muted-foreground", this.props.className)}>
        <p>
          Kartet kan ikke vises i denne nettleseren.
          {this.props.note ? <span className="mt-1 block">{this.props.note}</span> : null}
        </p>
      </div>
    );
  }
}
