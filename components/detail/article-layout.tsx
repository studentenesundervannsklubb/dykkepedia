/**
 * The layout of an article, shared by the reading view
 * (components/detail/article-view.tsx) and the editor
 * (components/edit/page-editor.tsx). No state, nothing from the server.
 */
import type { ReactNode } from "react";
import type { ArticleSummary } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/components/detail/parts";

export function articleBreadcrumbs(summary: ArticleSummary | null): Array<{ href: string; label: string }> {
  const theme = summary?.theme;
  return [
    { href: "/oversikt", label: "Oversikt" },
    { href: "/oversikt?vis=kunnskap", label: "Kunnskap" },
    ...(theme ? [{ href: `/oversikt?vis=kunnskap#${encodeURIComponent(theme)}`, label: theme }] : []),
  ];
}

/** Title and text in a reading column, with the table of contents beside it on wide screens when there is one. */
export function ArticleShell({
  title,
  summary,
  actions,
  toc,
  children,
  className,
}: {
  title: string;
  summary: ArticleSummary | null;
  actions?: ReactNode;
  toc?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6", className)}>
      <Breadcrumbs items={articleBreadcrumbs(summary)} />
      <div className={toc ? "mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]" : "mt-4"}>
        <div className="min-w-0 max-w-3xl">
          <header>
            <h1 className="text-balance font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{title}</h1>
            {actions ? <p className="mt-3 flex flex-wrap gap-2">{actions}</p> : null}
          </header>
          {children}
        </div>
        {toc}
      </div>
    </article>
  );
}
